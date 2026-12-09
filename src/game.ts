import {
  BALL_RADIUS, COURT_CENTER_X, COURT_CENTER_Y, COURT_SCALE, HOOPS, QUARTER_SECONDS, RIM_RADIUS, RIM_Z, SHOT_CLOCK_SECONDS, WORLD_HEIGHT, WORLD_WIDTH,
  applyShotChanceBalance, BACKCOURT_THREE_POINT_CHANCE_CAP, SHOT_CHANCE_MULTIPLIER, clamp, distance2D, getShotDistanceMultiplier, isBackcourtShot, isThreePointSpot, type TeamId
} from './constants';
import type { PlayerProfile } from './players';
import { choosePassTarget, estimateShotChance, getAIIntent, goalXForTeam, passIsSafe, type AIContext, type AIIntent } from './ai';
import {
  attachBall, createActor, createBall, getShotStaminaCost, launchShot, makeLooseBall, moveActor, passBall, releaseOwner, solveArc,
  separateActors, stepBall, updateHeldBall, type Actor, type Ball, type BallEvents, type BoxScore
} from './physics';
import { playSfx } from './audio';
import { gameRandom } from './random';
import { localizePlayerName } from './localization';
import {
  blockFlightChance, blockFlightReach, blockGatherChance, blockGatherReach, blockReachHeightBonus,
  boostAiDifficulty, getShooterBlockChanceMultiplier, stealAttemptChance, stealAttemptCooldown, stealAttemptReach, stealFailureStun
} from './defense';
import { getShotMeterPosition, getShotTiming, timingBonus, type ShotTiming } from './shot-meter';
import {
  getDunkCloseRangeBonus, getLayupChanceBase, getMissShotAim, getPaintShotBonus,
  getShotAutoReleaseTime, getShotMechanics, getThreePointSkillBonus,
  getTwoPointCloseRangeBonus
} from './shooting';
import { chooseDunkStyle } from './dunking';
import { advanceBuzzerReplay, resolveBuzzerReplayState, type BuzzerReplay } from './buzzer-replay';
import { PUMP_FAKE_ANIMATION_SECONDS, PUMP_FAKE_DEFENSE_WINDOW_SECONDS, PUMP_FAKE_STEP_LENGTH, PUMP_FAKE_TAP_THRESHOLD_SECONDS, getPumpFakeSuccessChance } from './pump-fake';

export interface GameInput {
  moveX: number;
  moveY: number;
  turbo: boolean;
  passPressed: boolean;
  shootPressed: boolean;
  shootHeld: boolean;
  shootReleased: boolean;
  switchPressed: boolean;
}

export interface Particle {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  life: number; maxLife: number; size: number;
  color: string; square: boolean;
}

export interface FloatingText {
  x: number; y: number; z: number;
  text: string; color: string; life: number; maxLife: number;
}

export interface PlayerResult {
  name: string;
  number: number;
  position: string;
  team: TeamId;
  box: BoxScore;
  rating: number;
}

export interface MatchResult {
  winner: TeamId | 'draw';
  score: [number, number];
  mvp: PlayerResult;
  players: PlayerResult[];
}

export interface ShotMeterState {
  actorId: string;
  position: number;
  distance: number;
  skill: number;
  threePoint: boolean;
  result: ShotTiming | null;
  resultTimer: number;
  releaseAt: number;
  center: number;
}

const EMPTY_INPUT: GameInput = {
  moveX: 0, moveY: 0, turbo: false, passPressed: false, shootPressed: false,
  shootHeld: false, shootReleased: false, switchPressed: false
};

const CPU_SKILL = 0.38;
const TEAMMATE_SKILL = 0.7;
/** Hard safety release for a quarter-end state that stops receiving a ball/shot event. */
const QUARTER_END_FAILSAFE_SECONDS = 5.5;
/** Recover a pass/shot/loose ball that remains in a transient state far beyond a normal play. */
const BALL_STALLED_STATE_SECONDS = 8;
const HOOP_X_COORDINATES = [HOOPS.left.x, HOOPS.right.x] as const;

export class GameEngine {
  actors: Actor[] = [];
  /** Stable match roster index: avoids repeated linear ID searches in frame updates. */
  private readonly actorById = new Map<string, Actor>();
  /** One reusable event record for the fixed-step ball simulation. */
  private readonly ballEvents: BallEvents = {
    scored: false, rim: false, board: false, caught: null, ground: false, out: false
  };
  /** Reused team partitions; the roster remains fixed during a match. */
  private readonly aiTeamActors: [Actor[], Actor[]] = [[], []];
  private homeAiContext: AIContext | null = null;
  private awayAiContext: AIContext | null = null;
  /** One reusable AI result object per roster slot, allocated once per match. */
  private readonly aiIntentBuffers: AIIntent[] = Array.from({ length: 6 }, () => ({
    moveX: 0, moveY: 0, turbo: false, action: 'none' as const
  }));
  ball: Ball | null = null;
  score: [number, number] = [0, 0];
  quarter = 1;
  timeLeft = QUARTER_SECONDS;
  shotClock = SHOT_CLOCK_SECONDS;
  state: 'playing' | 'result' = 'playing';
  /** Pauses the game at the end of Q1 until every required player confirms. */
  quarterBreak = false;
  controlledId = '';
  remoteControlledId = '';
  networkMode = false;
  networkLocalTeam: TeamId = 0;
  possession: TeamId = 0;
  onFireTeam: TeamId | null = null;
  private onFireTimer = 0;
  fireStreak: [number, number] = [0, 0];
  particles: Particle[] = [];
  texts: FloatingText[] = [];
  cameraShake = 0;
  cameraZoomPulse = 0;
  buzzerReplay: BuzzerReplay | null = null;
  shotMeter: ShotMeterState | null = null;
  hitStop = 0;
  gameTime = 0;
  announcement = '경기 시작!';
  announcementTimer = 1.8;
  scoreFlash = 0;
  netSway: Record<number, number> = { [HOOPS.left.x]: 0, [HOOPS.right.x]: 0 };
  rimShake: Record<number, number> = { [HOOPS.left.x]: 0, [HOOPS.right.x]: 0 };
  result: MatchResult | null = null;
  /** Running counters, useful for tuning and the result screen. */
  stats = { jumper: [0, 0], three: [0, 0], layup: [0, 0], dunk: [0, 0], steals: 0, intercepts: 0, blocks: 0, rebounds: 0, outs: 0, violations: 0 };
  /** When true the CPU also drives the user's team (attract mode / testing). */
  demoMode = false;
  private cpuSkill = CPU_SKILL;
  trainingMode: 'shoot' | 'block' | 'steal' | null = null;
  trainingStats = { shots: 0, makes: 0, blocks: 0, steals: 0, stealAttempts: 0, reps: 1, opponentMakes: 0 };
  private trainingShotInFlight = false;
  private trainingResetTimer = 0;
  private trainingResetAction: 'return' | 'rep' | null = null;
  lastScoreTeam: TeamId | null = null;
  private deadTimer = 0;
  private deadNext: { team: TeamId; hoopX: number | null } | null = null;
  /** Tracks transient ball modes so a lost catch/collision event cannot strand play. */
  private watchedBallMode: 'inbound' | 'pass' | 'shot' | 'loose' | null = null;
  private watchedBallElapsed = 0;
  private inboundTimer = 0;
  /** Brief no-steal window after an inbound throw, including the first catch. */
  private inboundProtectionTimer = 0;
  /** Extra time spent waiting for the inbound receiver to get open. */
  private inboundWait = 0;
  private inboundPlan: { receiverId: string; x: number; y: number } | null = null;
  /** Prevents the defensive auto-switch from flickering between players. */
  private autoSwitchCooldown = 0;
  private remoteAutoSwitchCooldown = 0;
  private lastShotTeam: TeamId | null = null;
  private assistLinks: Record<string, { passerId: string; time: number }> = {};
  private pendingQuarterEnd = false;
  private quarterEndElapsed = 0;
  private dribbleSoundPhase = 0;
  private lastShotKind: 'jumper' | 'three' | 'layup' | 'dunk' = 'jumper';

  start(userRoster: PlayerProfile[], opponentRoster: PlayerProfile[], cpuSkill = CPU_SKILL): void {
    if (userRoster.length !== 3 || opponentRoster.length !== 3) {
      throw new Error('A 3v3 game requires exactly three players on each team.');
    }
    this.cpuSkill = boostAiDifficulty(Math.max(0.08, Math.min(1, Number.isFinite(cpuSkill) ? cpuSkill : CPU_SKILL)));
    this.trainingMode = null;
    this.trainingShotInFlight = false;
    this.trainingResetAction = null;
    this.trainingResetTimer = 0;
    this.actors = [];
    this.actorById.clear();
    this.score = [0, 0];
    this.quarter = 1;
    this.timeLeft = QUARTER_SECONDS;
    this.shotClock = SHOT_CLOCK_SECONDS;
    this.quarterBreak = false;
    this.state = 'playing';
    this.onFireTeam = null;
    this.onFireTimer = 0;
    this.fireStreak = [0, 0];
    this.particles = [];
    this.texts = [];
    this.cameraShake = 0;
    this.cameraZoomPulse = 0;
    this.buzzerReplay = null;
    this.shotMeter = null;
    this.hitStop = 0;
    this.gameTime = 0;
    this.announcement = '경기 시작!';
    this.announcementTimer = 1.8;
    this.pendingQuarterEnd = false;
    this.quarterEndElapsed = 0;
    this.quarterBreak = false;
    this.assistLinks = {};
    this.result = null;
    this.deadTimer = 0;
    this.deadNext = null;
    this.watchedBallMode = null;
    this.watchedBallElapsed = 0;
    this.inboundPlan = null;
    this.inboundWait = 0;
    this.inboundProtectionTimer = 0;
    this.autoSwitchCooldown = 0;
    this.remoteAutoSwitchCooldown = 0;

    userRoster.forEach((profile, i) => this.actors.push(createActor(profile, 0, i, COURT_CENTER_X - 280 * COURT_SCALE, COURT_CENTER_Y)));
    opponentRoster.forEach((profile, i) => this.actors.push(createActor(profile, 1, i, COURT_CENTER_X + 230 * COURT_SCALE, COURT_CENTER_Y)));
    this.rebuildActorIndex();
    this.controlledId = this.actors[0].id;
    this.ball = createBall(this.actors[0]);
    this.startInbound(0, null, true);
  }

  /** Starts a focused practice drill without match clocks, teammates or match rewards. */
  startTraining(mode: 'shoot' | 'block' | 'steal', player: PlayerProfile, opponent?: PlayerProfile): void {
    this.trainingMode = mode;
    this.trainingStats = { shots: 0, makes: 0, blocks: 0, steals: 0, stealAttempts: 0, reps: 1, opponentMakes: 0 };
    this.trainingShotInFlight = false;
    this.trainingResetTimer = 0;
    this.trainingResetAction = null;
    this.cpuSkill = boostAiDifficulty(0.52);
    this.actors = [];
    this.score = [0, 0];
    this.quarter = 1;
    this.timeLeft = 999999;
    this.shotClock = 999999;
    this.state = 'playing';
    this.onFireTeam = null;
    this.onFireTimer = 0;
    this.fireStreak = [0, 0];
    this.particles = [];
    this.texts = [];
    this.cameraShake = 0;
    this.cameraZoomPulse = 0;
    this.buzzerReplay = null;
    this.shotMeter = null;
    this.hitStop = 0;
    this.gameTime = 0;
    this.pendingQuarterEnd = false;
    this.quarterEndElapsed = 0;
    this.quarterBreak = false;
    this.assistLinks = {};
    this.result = null;
    this.deadTimer = 0;
    this.deadNext = null;
    this.watchedBallMode = null;
    this.watchedBallElapsed = 0;
    this.inboundTimer = 0;
    this.inboundWait = 0;
    this.inboundPlan = null;
    this.inboundProtectionTimer = 0;
    this.autoSwitchCooldown = 0;
    this.lastShotTeam = null;
    this.lastScoreTeam = null;

    const playerX = COURT_CENTER_X + (mode === 'shoot' ? -100 : mode === 'block' ? -250 : 120) * COURT_SCALE;
    const trainee = createActor(player, 0, 0, playerX, COURT_CENTER_Y);
    this.actors.push(trainee);
    this.controlledId = trainee.id;

    if (mode === 'shoot') {
      this.possession = 0;
      this.ball = createBall(trainee);
      this.announcement = '슛 연습 시작! 자유롭게 움직이며 슛을 쏘세요.';
    } else {
      if (!opponent) throw new Error('수비 훈련에는 상대 선수가 필요합니다.');
      const attacker = createActor(opponent, 1, 0, COURT_CENTER_X + 350 * COURT_SCALE, COURT_CENTER_Y);
      this.actors.push(attacker);
      this.possession = 1;
      this.ball = createBall(attacker);
      this.announcement = mode === 'block'
        ? '블록 연습 시작! 돌파해 오는 상대의 슛을 막으세요.'
        : '스틸 연습 시작! 상대에게 접근해 Z로 공을 빼앗으세요.';
      attacker.aiTimer = 0;
    }
    this.rebuildActorIndex();
    this.announcementTimer = 2.4;
  }

  private rebuildActorIndex(): void {
    this.actorById.clear();
    const homeActors = this.aiTeamActors[0];
    const awayActors = this.aiTeamActors[1];
    homeActors.length = 0;
    awayActors.length = 0;
    for (const actor of this.actors) {
      this.actorById.set(actor.id, actor);
      (actor.team === 0 ? homeActors : awayActors).push(actor);
    }
  }

  private findBallCarrier(): Actor | null {
    const ownerId = this.ball?.ownerId;
    return (ownerId ? this.actorById.get(ownerId) : undefined)
      ?? this.actors.find((actor) => actor.hasBall)
      ?? null;
  }

  /** Renderer-facing indexed lookup; avoids rescanning six actors per display frame. */
  get ballCarrier(): Actor | null {
    return this.findBallCarrier();
  }

  enableNetworkControls(localTeam: TeamId = 0): void {
    this.networkMode = true;
    this.networkLocalTeam = localTeam;
    this.remoteControlledId = this.actors.find((actor) => actor.team === 1)?.id ?? '';
    this.autoSwitchCooldown = 0;
    this.remoteAutoSwitchCooldown = 0;
  }

  get localControlledId(): string {
    return this.networkMode && this.networkLocalTeam === 1 ? this.remoteControlledId : this.controlledId;
  }

  get controlledActor(): Actor | undefined {
    return this.actorById.get(this.localControlledId);
  }

  get teamActors(): [Actor[], Actor[]] {
    return [this.actors.filter((actor) => actor.team === 0), this.actors.filter((actor) => actor.team === 1)];
  }

  hoopFor(team: TeamId): typeof HOOPS.left | typeof HOOPS.right {
    return goalXForTeam(team, this.quarter) < WORLD_WIDTH / 2 ? HOOPS.left : HOOPS.right;
  }

  /** Repair impossible possession states before they can strand the match indefinitely. */
  private recoverPossessionState(): void {
    const ball = this.ball;
    if (!ball || this.state !== 'playing' || this.pendingQuarterEnd || this.quarterBreak || this.trainingMode) return;

    if (ball.mode === 'held' || ball.mode === 'inbound') {
      const carrier = this.findBallCarrier();
      if (!carrier) {
        this.startInbound(this.possession, null, false);
        return;
      }
      if (ball.ownerId !== carrier.id || !carrier.hasBall) {
        const wasInbound = ball.mode === 'inbound';
        attachBall(ball, carrier);
        if (wasInbound) ball.mode = 'inbound';
      }
      return;
    }

    if (ball.mode === 'dead') {
      if (!this.deadNext) this.deadNext = { team: this.possession, hoopX: null };
      if (this.deadTimer <= 0) {
        const next = this.deadNext;
        this.deadNext = null;
        this.startInbound(next.team, next.hoopX, false);
      }
    }
  }

  /** Repairs impossible ball physics before it can stop a live match or training drill. */
  private recoverStalledBallState(dt: number): void {
    const ball = this.ball;
    if (!ball || this.state !== 'playing' || this.pendingQuarterEnd || this.quarterBreak) {
      this.watchedBallMode = null;
      this.watchedBallElapsed = 0;
      return;
    }

    // Non-finite physics values can poison every later collision and renderer calculation.
    const invalidPhysics =
      !Number.isFinite(ball.x) || !Number.isFinite(ball.y) || !Number.isFinite(ball.z) ||
      !Number.isFinite(ball.vx) || !Number.isFinite(ball.vy) || !Number.isFinite(ball.vz) ||
      !Number.isFinite(ball.age) || !Number.isFinite(ball.spin);
    const watchedMode: 'inbound' | 'pass' | 'shot' | 'loose' | null =
      ball.mode === 'inbound' || ball.mode === 'pass' || ball.mode === 'shot' || ball.mode === 'loose'
        ? ball.mode : null;
    if (!invalidPhysics && watchedMode === null) {
      this.watchedBallMode = null;
      this.watchedBallElapsed = 0;
      return;
    }

    if (!invalidPhysics) {
      if (this.watchedBallMode !== watchedMode) {
        this.watchedBallMode = watchedMode;
        this.watchedBallElapsed = 0;
      } else {
        this.watchedBallElapsed += dt;
      }
      if (this.watchedBallElapsed < BALL_STALLED_STATE_SECONDS) return;
    }

    this.watchedBallMode = null;
    this.watchedBallElapsed = 0;
    if (this.trainingMode) {
      this.scheduleTrainingReset(this.trainingMode === 'shoot' ? 'return' : 'rep', 0.05);
      return;
    }

    this.announce('공 흐름을 복구했습니다. 경기를 계속합니다.', 1.2);
    this.startInbound(this.possession, null, false);
  }

  update(delta: number, input: GameInput = EMPTY_INPUT, remoteInput: GameInput = EMPTY_INPUT): void {
    if (this.state !== 'playing' || !this.ball || this.quarterBreak) return;
    if (!Number.isFinite(delta) || delta <= 0) return;
    const dt = Math.min(delta, 0.05);
    this.recoverPossessionState();
    this.recoverStalledBallState(dt);
    this.gameTime += dt;
    this.inboundProtectionTimer = Math.max(0, this.inboundProtectionTimer - dt);
    this.announcementTimer = Math.max(0, this.announcementTimer - dt);
    this.scoreFlash = Math.max(0, this.scoreFlash - dt);
    this.cameraShake = Math.max(0, this.cameraShake - dt);
    this.cameraZoomPulse = Math.max(0, this.cameraZoomPulse - dt * 0.7);
    this.tickBuzzerReplay(dt);
    if (this.pendingQuarterEnd) {
      this.quarterEndElapsed += dt;
      if (this.quarterEndElapsed >= QUARTER_END_FAILSAFE_SECONDS) {
        this.forceFinishPendingQuarter();
        return;
      }
    }
    for (const hoopX of HOOP_X_COORDINATES) {
      this.netSway[hoopX] = Math.max(0, this.netSway[hoopX] - dt * 1.6);
      this.rimShake[hoopX] = Math.max(0, this.rimShake[hoopX] - dt * 3);
    }
    if (this.shotMeter && this.shotMeter.result) {
      this.shotMeter.resultTimer -= dt;
      if (this.shotMeter.resultTimer <= 0) this.shotMeter = null;
    }
    if (this.onFireTeam !== null) {
      this.onFireTimer = Math.max(0, this.onFireTimer - dt);
      if (this.onFireTimer === 0) {
        this.fireStreak[this.onFireTeam] = 0;
        this.onFireTeam = null;
      }
    }
    this.updateParticles(dt);

    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - dt);
      return;
    }

    const ball = this.ball;
    const live = ball.mode === 'held' || ball.mode === 'pass' || ball.mode === 'shot' || ball.mode === 'loose';

    // ---------------- clocks ----------------
    if (live && !this.pendingQuarterEnd && !this.trainingMode) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        this.pendingQuarterEnd = true;
        playSfx('buzzer', 0.9);
        if ((ball.mode === 'shot' && ball.shotTeam !== null) || this.anyShotInProgress()) {
          this.buzzerReplay = { phase: 'flight', outcome: 'pending', elapsed: 0, impactTimer: 0 };
          this.announce('버저비터!', 1.5);
          this.cameraShake = Math.max(this.cameraShake, 0.1);
          this.emit(ball.x, ball.y, ball.z, '#ffe18a', 10, 130);
        } else {
          this.announce('버저!', 1.3);
          if (!this.anyShotInProgress()) this.finishQuarter();
        }
      }
      if (!this.pendingQuarterEnd) {
        // The 24-second clock keeps running during flight; a released shot is
        // allowed to finish before an expired clock can trigger a turnover.
        this.shotClock = Math.max(0, this.shotClock - dt);
        if (this.shotClock <= 0 && ball.mode !== 'shot' && !this.anyShotInProgress()) {
          this.announce('공격 제한 시간 위반!', 1.2);
          this.stats.violations += 1;
          playSfx('buzzer', 0.5);
          this.killBall((1 - this.possession) as TeamId, null, 0.7);
        }
      }
    }
    if (this.state !== 'playing' || this.quarterBreak) return;

    // ---------------- user input ----------------
    if (!this.pendingQuarterEnd && input.switchPressed && !this.demoMode) this.switchControlledPlayer(0);
    if (!this.pendingQuarterEnd && this.networkMode && remoteInput.switchPressed) this.switchControlledPlayer(1);
    const me = this.demoMode ? undefined : this.actorById.get(this.controlledId);
    const remote = this.networkMode ? this.actorById.get(this.remoteControlledId) : undefined;
    if (me) this.applyHumanInput(me, input, ball, dt);
    if (remote) this.applyHumanInput(remote, remoteInput, ball, dt);

    // ---------------- movement & AI ----------------
    // Team partitions are stable for the lifetime of a match.
    const homeActors = this.aiTeamActors[0], awayActors = this.aiTeamActors[1];
    const inboundPlan = ball.mode === 'inbound' ? this.inboundPlan : null;
    let ballCarrier = this.findBallCarrier();
    const homeAiContext = this.homeAiContext ?? (this.homeAiContext = {
      actors: this.actors, teammates: homeActors, opponents: awayActors,
      ball, ballCarrier, quarter: this.quarter, shotClock: this.shotClock,
      onFire: this.onFireTeam === 0, skill: TEAMMATE_SKILL,
      inbound: inboundPlan
    });
    homeAiContext.actors = this.actors;
    homeAiContext.teammates = homeActors;
    homeAiContext.opponents = awayActors;
    homeAiContext.ball = ball;
    homeAiContext.ballCarrier = ballCarrier;
    homeAiContext.quarter = this.quarter;
    homeAiContext.shotClock = this.shotClock;
    homeAiContext.onFire = this.onFireTeam === 0;
    homeAiContext.inbound = inboundPlan;

    const awayAiContext = this.awayAiContext ?? (this.awayAiContext = {
      actors: this.actors, teammates: awayActors, opponents: homeActors,
      ball, ballCarrier, quarter: this.quarter, shotClock: this.shotClock,
      onFire: this.onFireTeam === 1, skill: this.networkMode ? TEAMMATE_SKILL : this.cpuSkill,
      inbound: inboundPlan
    });
    awayAiContext.actors = this.actors;
    awayAiContext.teammates = awayActors;
    awayAiContext.opponents = homeActors;
    awayAiContext.ball = ball;
    awayAiContext.ballCarrier = ballCarrier;
    awayAiContext.quarter = this.quarter;
    awayAiContext.shotClock = this.shotClock;
    awayAiContext.onFire = this.onFireTeam === 1;
    awayAiContext.skill = this.networkMode ? TEAMMATE_SKILL : this.cpuSkill;
    awayAiContext.inbound = inboundPlan;
    for (let actorIndex = 0; actorIndex < this.actors.length; actorIndex += 1) {
      const actor = this.actors[actorIndex];
      actor.aiTimer = Math.max(0, actor.aiTimer - dt);
      actor.pumpFakeTimer = Math.max(0, actor.pumpFakeTimer - dt);
      actor.pumpFakeBlockShield = Math.max(0, actor.pumpFakeBlockShield - dt);
      actor.pumpFakeStealShield = Math.max(0, actor.pumpFakeStealShield - dt);
      if (actor.pumpFakeTimer === 0) actor.pumpFakeSucceeded = false;
      let moveX = 0;
      let moveY = 0;
      let turbo = false;
      const frozen = this.pendingQuarterEnd || (ball.mode === 'inbound' && actor.hasBall) || actor.shot !== null;
      if (actor.id === this.controlledId && !this.demoMode) {
        moveX = input.moveX; moveY = input.moveY; turbo = input.turbo;
      } else if (this.networkMode && actor.id === this.remoteControlledId) {
        moveX = remoteInput.moveX; moveY = remoteInput.moveY; turbo = remoteInput.turbo;
      } else {
        const intent = getAIIntent(
          actor, actor.team === 0 ? homeAiContext : awayAiContext, this.gameTime, this.aiIntentBuffers[actorIndex]
        );
        moveX = intent.moveX; moveY = intent.moveY; turbo = intent.turbo;
        if (intent.action !== 'none' && actor.cooldown <= 0 && this.inboundTimer <= 0 && this.deadTimer <= 0 && !this.pendingQuarterEnd) {
          this.executeAIAction(actor, intent.action);
          ballCarrier = this.findBallCarrier();
          homeAiContext.ballCarrier = ballCarrier;
          awayAiContext.ballCarrier = ballCarrier;
        }
      }
      if (frozen) { moveX = 0; moveY = 0; turbo = false; }
      if (actor.shot?.kind === 'dunk') this.driveDunk(actor, dt);
      else {
        // Opponent movement scales with its selected AI skill in every mode.
        const movementMultiplier = actor.team === 1 && !this.networkMode ? 0.88 + this.cpuSkill * 0.12 : 1;
        const moveStartX = actor.x;
        const moveStartY = actor.y;
        moveActor(actor, moveX, moveY, dt, turbo, this.onFireTeam === actor.team, movementMultiplier);
        if (actor.dribbleGathered) {
          const movedX = actor.x - moveStartX;
          const movedY = actor.y - moveStartY;
          const movedDistance = Math.hypot(movedX, movedY);
          const allowedDistance = Math.min(movedDistance, actor.pumpFakeStepDistanceRemaining);
          if (movedDistance > allowedDistance && movedDistance > 0) {
            const ratio = allowedDistance / movedDistance;
            actor.x = moveStartX + movedX * ratio;
            actor.y = moveStartY + movedY * ratio;
          }
          actor.pumpFakeStepDistanceRemaining = Math.max(0, actor.pumpFakeStepDistanceRemaining - allowedDistance);
          actor.pumpFakeStepsRemaining = Math.min(2, Math.ceil(actor.pumpFakeStepDistanceRemaining / PUMP_FAKE_STEP_LENGTH - 1e-8));
          if (actor.pumpFakeStepDistanceRemaining <= 1e-6) {
            actor.pumpFakeStepDistanceRemaining = 0;
            actor.pumpFakeStepsRemaining = 0;
            actor.vx = 0;
            actor.vy = 0;
          }
        }
      }
    }
    separateActors(this.actors);
    // Body separation must not push a gathered ball-handler beyond their two-step radius.
    for (const actor of this.actors) {
      if (!actor.dribbleGathered) continue;
      const dx = actor.x - actor.pumpFakeOriginX;
      const dy = actor.y - actor.pumpFakeOriginY;
      const radius = Math.hypot(dx, dy);
      const maximumRadius = PUMP_FAKE_STEP_LENGTH * 2;
      if (radius > maximumRadius && radius > 0) {
        const ratio = maximumRadius / radius;
        actor.x = actor.pumpFakeOriginX + dx * ratio;
        actor.y = actor.pumpFakeOriginY + dy * ratio;
        actor.vx = 0;
        actor.vy = 0;
      }
    }
    for (const actor of this.actors) this.updateView(actor, dt, ballCarrier ?? undefined);
    if (!this.pendingQuarterEnd) {
      this.autoSwitchDefender(dt, 0, ballCarrier);
      if (this.networkMode) this.autoSwitchDefender(dt, 1, ballCarrier);
    }

    // ---------------- shots in progress ----------------
    for (const actor of this.actors) {
      if (!actor.shot) continue;
      actor.shot.elapsed += dt;
      if (actor.shot.kind === 'jumper' && actor.shot.manual && this.shotMeter?.actorId === actor.id && !this.shotMeter.result) {
        this.shotMeter.position = getShotMeterPosition(actor.shot.elapsed, this.shotMeter.releaseAt, this.shotMeter.center);
        if (actor.shot.elapsed >= getShotAutoReleaseTime(this.shotMeter.releaseAt, this.shotMeter.center)) this.releaseShot(actor);
      } else if (actor.shot.kind !== 'dunk' && actor.shot.elapsed >= actor.shot.releaseAt) {
        this.releaseShot(actor);
      }
    }
    this.checkBlocks();

    // ---------------- ball ----------------
    const owner = ball.ownerId ? this.actorById.get(ball.ownerId) : undefined;
    if ((ball.mode === 'held' || ball.mode === 'inbound') && owner) {
      updateHeldBall(ball, owner);
      if (!owner.shot && !owner.dribbleGathered && ball.mode === 'held') {
        const phase = Math.floor(owner.dribblePhase / Math.PI);
        if (phase !== this.dribbleSoundPhase) {
          this.dribbleSoundPhase = phase;
          playSfx('dribble', 0.45 + owner.profile.stats.speed * 0.03);
        }
      }
    }
    if (ball.mode === 'inbound' && owner) {
      this.inboundTimer = Math.max(0, this.inboundTimer - dt);
      if (this.inboundTimer === 0) {
        // Wait (briefly) for the receiver to come back so the pass is short and clean.
        this.inboundWait += dt;
        const plan = this.inboundPlan;
        const receiver = plan ? this.actorById.get(plan.receiverId) : undefined;
        const ready = !plan || !receiver || distance2D(receiver.x, receiver.y, plan.x, plan.y) < 45;
        if (ready || this.inboundWait > 1.1) this.throwInbound(owner);
      }
    }

    if (ball.mode === 'pass' || ball.mode === 'shot' || ball.mode === 'loose' || ball.mode === 'dead') {
      const previousMode = ball.mode;
      const events = stepBall(ball, this.actors, dt, this.actorById, this.ballEvents);
      if (events.rim) {
        playSfx('rim', 0.72);
        if (this.buzzerReplay?.phase === 'flight') {
          this.buzzerReplay.impactTimer = 0.32;
          this.cameraShake = Math.max(this.cameraShake, 0.12);
          this.emit(ball.x, ball.y, ball.z, '#fff0ad', 12, 190);
        }
        this.emit(ball.x, ball.y, ball.z, '#ffd18a', 5, 120);
        const hoop = ball.x < WORLD_WIDTH / 2 ? HOOPS.left : HOOPS.right;
        this.rimShake[hoop.x] = 1;
      }
      if (events.board) {
        playSfx('board', 0.75);
        if (this.buzzerReplay?.phase === 'flight') {
          this.buzzerReplay.impactTimer = 0.32;
          this.cameraShake = Math.max(this.cameraShake, 0.08);
          this.emit(ball.x, ball.y, ball.z, '#e9fbff', 10, 140);
        }
        this.emit(ball.x, ball.y, ball.z, '#e9fbff', 4, 90);
      }
      if (events.ground && previousMode !== 'dead' && Math.abs(ball.vz) > 120) playSfx('dribble', 0.5);
      if (events.scored && previousMode !== 'dead') {
        this.handleScore();
        this.resolveBuzzerReplay('made');
      } else if (previousMode !== 'dead') {
        if (this.buzzerReplay?.phase === 'flight' && previousMode === 'shot' && ball.mode !== 'shot') {
          this.resolveBuzzerReplay('missed');
        }
        // A short inbound grace window prevents a restart from being picked off
        // instantly while the inbound pass is still reaching its receiver.
        if (events.caught && previousMode === 'pass' && this.inboundProtectionTimer > 0 && events.caught.team !== this.possession) {
          events.caught = null;
        }
        if (events.caught) this.handleCatch(events.caught, previousMode);
        else if (events.out) {
          this.announce('아웃 오브 바운드', 0.9);
          this.stats.outs += 1;
          if (this.trainingMode === 'shoot') this.scheduleTrainingReset('return', 0.2);
          else if (this.trainingMode) this.scheduleTrainingReset('rep', 0.65);
          else this.killBall((1 - ball.lastTouchTeam) as TeamId, null, 0.6);
        }
      }
    }

    if (this.trainingMode && this.trainingShotInFlight && ball.mode === 'loose') {
      this.scheduleTrainingReset(this.trainingMode === 'shoot' ? 'return' : 'rep', 0.85);
    }
    this.updateTrainingFlow(dt);

    if (this.deadTimer > 0) {
      this.deadTimer = Math.max(0, this.deadTimer - dt);
      if (this.deadTimer === 0 && this.deadNext) {
        const next = this.deadNext;
        this.deadNext = null;
        if (this.pendingQuarterEnd) {
          if (!this.buzzerReplay) this.finishQuarter();
        } else this.startInbound(next.team, next.hoopX, false);
      }
    }

    if (this.pendingQuarterEnd && !this.buzzerReplay) {
      // The buzzer sequence is over: do not wait for a stale shot/ball state to clear itself.
      if (this.deadTimer > 0 || ball.mode === 'shot' || this.anyShotInProgress()) {
        this.forceFinishPendingQuarter();
      } else {
        this.finishQuarter();
      }
      return;
    }
    if (this.quarterBreak) return;

    if (this.onFireTeam !== null && Math.floor(this.gameTime / 0.08) !== Math.floor((this.gameTime - dt) / 0.08)) {
      const carrier = this.findBallCarrier();
      if (carrier?.team === this.onFireTeam) {
        for (let i = 0; i < 2; i += 1) this.emit(ball.x + (gameRandom() - 0.5) * 10, ball.y, ball.z + gameRandom() * 8, i ? '#ffb437' : '#ff6d45', 0.4, 60);
      }
    }
  }

  // ===================================================================
  // helpers

  private applyHumanInput(actor: Actor, input: GameInput, ball: Ball, dt: number): void {
    if (this.pendingQuarterEnd) return;
    if (input.passPressed && ball.mode === 'inbound' && actor.hasBall && this.inboundTimer <= 0) {
      this.throwInbound(actor);
    }
    if (this.inboundTimer <= 0 && this.deadTimer <= 0) {
      if (input.passPressed) this.handlePassOrSteal(actor, input.moveX, input.moveY);
      if (input.shootPressed) {
        if (actor.hasBall && ball.mode === 'held' && !actor.shot && actor.z <= 0 && actor.cooldown <= 0) {
          actor.shootInputPending = true;
          actor.shootInputElapsed = 0;
        } else if (!actor.hasBall) {
          actor.shootInputPending = false;
          actor.shootInputElapsed = 0;
          this.jumpToBlock(actor);
        }
      }

      if (actor.shootInputPending) {
        if (!actor.hasBall || ball.mode !== 'held' || actor.shot || actor.z > 0) {
          actor.shootInputPending = false;
          actor.shootInputElapsed = 0;
        } else if (input.shootHeld && !input.shootReleased) {
          actor.shootInputElapsed += dt;
          if (actor.shootInputElapsed >= PUMP_FAKE_TAP_THRESHOLD_SECONDS) {
            actor.shootInputPending = false;
            actor.shootInputElapsed = 0;
            this.beginShot(actor, true);
          }
        } else if (input.shootReleased) {
          const wasShortTap = actor.shootInputElapsed < PUMP_FAKE_TAP_THRESHOLD_SECONDS;
          actor.shootInputPending = false;
          actor.shootInputElapsed = 0;
          if (wasShortTap) this.beginPumpFake(actor);
        } else if (!input.shootHeld) {
          // A lost focus / cleared input is not interpreted as an intentional tap.
          actor.shootInputPending = false;
          actor.shootInputElapsed = 0;
        }
      }
      if (actor.shot && actor.shot.manual && input.shootReleased && actor.shot.kind === 'jumper') this.releaseShot(actor);
    } else {
      actor.shootInputPending = false;
      actor.shootInputElapsed = 0;
    }
  }

  private beginPumpFake(actor: Actor): void {
    const ball = this.ball;
    if (!ball || !actor.hasBall || ball.mode !== 'held' || actor.shot || actor.z > 0 ||
        actor.dribbleGathered || actor.cooldown > 0) return;

    const defenders = this.aiTeamActors[1 - actor.team];
    let nearestDefender: Actor | null = null;
    let nearestDistance = Infinity;
    for (const defender of defenders) {
      const distance = distance2D(actor.x, actor.y, defender.x, defender.y);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestDefender = defender;
      }
    }
    const contestRange = PUMP_FAKE_STEP_LENGTH * 4;
    const hasDefenderToFool = nearestDefender !== null && nearestDistance <= contestRange;
    const defenderDefense = nearestDefender?.profile.stats.defense ?? 5;
    const successChance = getPumpFakeSuccessChance(actor.profile.stats.threePoint, defenderDefense);
    const succeeded = hasDefenderToFool && gameRandom() < successChance;

    actor.dribbleGathered = true;
    actor.shootInputPending = false;
    actor.shootInputElapsed = 0;
    actor.pumpFakeTimer = PUMP_FAKE_ANIMATION_SECONDS;
    actor.pumpFakeSucceeded = succeeded;
    actor.pumpFakeStepsRemaining = 2;
    actor.pumpFakeStepDistanceRemaining = PUMP_FAKE_STEP_LENGTH * 2;
    actor.pumpFakeOriginX = actor.x;
    actor.pumpFakeOriginY = actor.y;
    actor.pumpFakeBlockShield = succeeded ? PUMP_FAKE_DEFENSE_WINDOW_SECONDS : 0;
    actor.pumpFakeStealShield = succeeded ? PUMP_FAKE_DEFENSE_WINDOW_SECONDS : 0;
    actor.action = 'shoot';
    actor.actionTimer = PUMP_FAKE_ANIMATION_SECONDS;
    playSfx('dribble', 0.62);
    this.announce(succeeded ? '슛 페이크 성공!' : '슛 페이크!', 0.55);
    this.popText(actor, succeeded ? 'FAKE OUT!' : 'PUMP FAKE', '#ffe18a', 92);
    this.emit(actor.x, actor.y, 28, '#ffe18a', succeeded ? 7 : 4, 85);
  }

  private scheduleTrainingReset(action: 'return' | 'rep', delay: number): void {
    if (!this.trainingMode || this.trainingResetAction) return;
    this.trainingResetAction = action;
    this.trainingResetTimer = delay;
  }

  private updateTrainingFlow(dt: number): void {
    if (!this.trainingMode || !this.trainingResetAction) return;
    this.trainingResetTimer = Math.max(0, this.trainingResetTimer - dt);
    if (this.trainingResetTimer > 0) return;
    const action = this.trainingResetAction;
    this.trainingResetAction = null;
    if (action === 'return') this.returnTrainingBall();
    else this.resetTrainingRep();
  }

  /** A missed or made practice shot returns on a short, catchable pass arc. */
  private returnTrainingBall(): void {
    const ball = this.ball;
    const trainee = this.actors.find((actor) => actor.team === 0);
    if (!ball || !trainee) return;
    releaseOwner(ball, this.actors);
    for (const actor of this.actors) {
      actor.shot = null;
      actor.dribbleGathered = false;
      actor.shootInputPending = false;
      actor.shootInputElapsed = 0;
      actor.pumpFakeTimer = 0;
      actor.pumpFakeSucceeded = false;
      actor.pumpFakeStepsRemaining = 0;
      actor.pumpFakeStepDistanceRemaining = 0;
      actor.pumpFakeBlockShield = 0;
      actor.pumpFakeStealShield = 0;
      if (actor.action === 'shoot' || actor.action === 'dunk') actor.action = 'idle';
    }
    const sx = clamp(Number.isFinite(ball.x) ? ball.x : trainee.x, 24, WORLD_WIDTH - 24);
    const sy = clamp(Number.isFinite(ball.y) ? ball.y : trainee.y, 24, WORLD_HEIGHT - 24);
    const sz = Math.max(36, Math.min(140, Number.isFinite(ball.z) ? ball.z : 36));
    const travel = clamp(distance2D(sx, sy, trainee.x, trainee.y) / 720, 0.22, 0.72);
    const velocity = solveArc(sx, sy, sz, trainee.x, trainee.y, 28, travel);
    ball.x = sx; ball.y = sy; ball.z = sz;
    ball.vx = velocity.vx; ball.vy = velocity.vy; ball.vz = velocity.vz;
    ball.mode = 'pass';
    ball.ownerId = null;
    ball.shooterId = null;
    ball.passerId = null;
    ball.targetId = trainee.id;
    ball.targetX = trainee.x;
    ball.targetY = trainee.y;
    ball.shotTeam = null;
    ball.isDunk = false;
    ball.isAlleyOop = false;
    ball.lastTouchTeam = 0;
    ball.age = 0;
    ball.rimHits = 0;
    ball.scoredHoop = null;
    ball.passTime = travel;
    ball.homing = 5;
    this.trainingShotInFlight = false;
    this.possession = 0;
    this.announce('공이 돌아옵니다!', 0.7);
    playSfx('pass', 0.65);
  }

  /** Resets only the one-on-one defensive rep; cumulative training counts stay. */
  private resetTrainingRep(): void {
    if (!this.trainingMode || this.trainingMode === 'shoot' || !this.ball) return;
    const trainee = this.actors.find((actor) => actor.team === 0);
    const attacker = this.actors.find((actor) => actor.team === 1);
    if (!trainee || !attacker) return;
    const playerX = COURT_CENTER_X + (this.trainingMode === 'block' ? -250 : 120) * COURT_SCALE;
    for (const actor of this.actors) {
      actor.x = actor.team === 0 ? playerX : COURT_CENTER_X + 350 * COURT_SCALE;
      actor.y = COURT_CENTER_Y;
      actor.vx = 0; actor.vy = 0; actor.vz = 0; actor.z = 0;
      actor.stamina = 100;
      actor.hasBall = false;
      actor.dribbleGathered = false;
      actor.shootInputPending = false; actor.shootInputElapsed = 0;
      actor.pumpFakeTimer = 0; actor.pumpFakeSucceeded = false;
      actor.pumpFakeStepsRemaining = 0; actor.pumpFakeStepDistanceRemaining = 0;
      actor.pumpFakeBlockShield = 0; actor.pumpFakeStealShield = 0;
      actor.shot = null;
      actor.action = 'idle'; actor.actionTimer = 0; actor.cooldown = 0;
      actor.stunned = 0; actor.aiTimer = 0;
      actor.aiTargetX = actor.x; actor.aiTargetY = actor.y;
      actor.facing = actor.team === 0 ? 1 : -1;
      actor.view = 'side';
    }
    attachBall(this.ball, attacker);
    this.ball.lastTouchTeam = 1;
    this.ball.shotTeam = null;
    this.ball.shooterId = null;
    this.ball.isDunk = false;
    this.ball.isAlleyOop = false;
    this.possession = 1;
    this.controlledId = trainee.id;
    this.inboundTimer = 0;
    this.deadTimer = 0;
    this.deadNext = null;
    this.shotMeter = null;
    this.lastShotTeam = null;
    this.trainingShotInFlight = false;
    this.trainingResetTimer = 0;
    this.trainingStats.reps += 1;
    this.announce(this.trainingMode === 'block' ? '다시 돌파합니다! 이번에는 블록에 도전하세요.' : '다시 공격합니다! 이번에는 스틸에 도전하세요.', 1.0);
  }

  private recordTrainingShot(actor: Actor): void {
    if (!this.trainingMode) return;
    if ((this.trainingMode === 'shoot' && actor.team === 0) || (this.trainingMode !== 'shoot' && actor.team === 1)) {
      this.trainingStats.shots += 1;
      this.trainingShotInFlight = true;
    }
  }

  private announce(text: string, time: number): void {
    this.announcement = text;
    this.announcementTimer = time;
  }

  private tickBuzzerReplay(dt: number): void {
    this.buzzerReplay = advanceBuzzerReplay(this.buzzerReplay, dt);
  }

  private resolveBuzzerReplay(outcome: 'made' | 'missed'): void {
    const next = resolveBuzzerReplayState(this.buzzerReplay, outcome);
    if (next === this.buzzerReplay || !next) return;
    this.buzzerReplay = next;
    this.cameraShake = Math.max(this.cameraShake, outcome === 'made' ? 0.28 : 0.18);
    this.hitStop = Math.max(this.hitStop, outcome === 'made' ? 0.1 : 0.06);
    if (outcome === 'made') {
      this.announce('버저비터 성공!', 1.7);
      this.emit(this.ball?.x ?? HOOPS.left.x, this.ball?.y ?? COURT_CENTER_Y, this.ball?.z ?? RIM_Z, '#ffe28a', 30, 250);
      this.emit(this.ball?.x ?? HOOPS.left.x, this.ball?.y ?? COURT_CENTER_Y, this.ball?.z ?? RIM_Z, '#ffffff', 14, 180);
    } else {
      this.announce('버저비터 실패!', 1.7);
      this.emit(this.ball?.x ?? HOOPS.left.x, this.ball?.y ?? COURT_CENTER_Y, this.ball?.z ?? RIM_Z, '#ffad75', 18, 170);
    }
  }

  private anyShotInProgress(): boolean {
    return this.actors.some((actor) => actor.shot !== null);
  }

  private popText(actor: Actor | { x: number; y: number }, text: string, color: string, z = 95): void {
    this.texts.push({ x: actor.x, y: actor.y, z, text, color, life: 1.1, maxLife: 1.1 });
  }

  private updateView(actor: Actor, dt: number, carrier?: Actor): void {
    const speed = Math.hypot(actor.vx, actor.vy);
    let desired = actor.view;
    let facing = actor.facing;
    const ball = this.ball!;
    if (actor.shot || actor.action === 'shoot' || actor.action === 'dunk') {
      const hoop = this.hoopFor(actor.team);
      desired = 'side';
      facing = hoop.x > actor.x ? 1 : -1;
      actor.viewHold = 1;
    } else if (speed > 45) {
      if (Math.abs(actor.vy) > Math.abs(actor.vx) * 1.3) desired = actor.vy > 0 ? 'front' : 'back';
      else { desired = 'side'; facing = actor.vx > 0 ? 1 : -1; }
    } else {
      const onDefense = carrier ? carrier.team !== actor.team : false;
      if (onDefense && carrier) {
        desired = Math.abs(carrier.x - actor.x) < 30 ? (carrier.y > actor.y ? 'front' : 'back') : 'side';
        if (desired === 'side') facing = carrier.x > actor.x ? 1 : -1;
      } else if (actor.hasBall || ball.mode === 'held') {
        desired = 'side';
        facing = this.hoopFor(actor.team).x > actor.x ? 1 : -1;
      } else {
        desired = 'side';
        facing = ball.x > actor.x ? 1 : -1;
      }
    }
    if (desired !== actor.view || facing !== actor.facing) {
      actor.viewHold += dt;
      if (actor.viewHold > 0.09 || actor.shot) {
        actor.view = desired;
        actor.facing = facing;
        actor.viewHold = 0;
      }
    } else {
      actor.viewHold = 0;
    }
  }

  private switchControlledPlayer(teamId: TeamId = 0): void {
    const team = this.actors.filter((actor) => actor.team === teamId);
    const controlledId = teamId === 0 ? this.controlledId : this.remoteControlledId;
    const me = team.find((actor) => actor.id === controlledId);
    if (me?.hasBall || me?.shot) return;
    const ball = this.ball!;
    const carrier = this.actors.find((actor) => actor.hasBall);
    let next: Actor | undefined;
    if (!carrier || carrier.team !== teamId) {
      next = team.filter((actor) => actor.id !== controlledId)
        .sort((a, b) => distance2D(a.x, a.y, ball.x, ball.y) - distance2D(b.x, b.y, ball.x, ball.y))[0];
    } else {
      const current = team.findIndex((actor) => actor.id === controlledId);
      next = team[(current + 1) % team.length];
    }
    if (next) {
      if (teamId === 0) {
        this.controlledId = next.id;
        this.autoSwitchCooldown = 1.2;
      } else {
        this.remoteControlledId = next.id;
        this.remoteAutoSwitchCooldown = 1.2;
      }
      this.announce('조작: ' + localizePlayerName(next.profile.name), 0.5);
    }
  }

  /** Each human-controlled team auto-switches to its nearest defender. */
  private autoSwitchDefender(dt: number, teamId: TeamId, carrier: Actor | null): void {
    if (teamId === 1 && !this.networkMode) return;
    let cooldown = teamId === 0 ? this.autoSwitchCooldown : this.remoteAutoSwitchCooldown;
    cooldown = Math.max(0, cooldown - dt);
    if (teamId === 0) this.autoSwitchCooldown = cooldown;
    else this.remoteAutoSwitchCooldown = cooldown;
    if ((teamId === 0 && this.demoMode) || cooldown > 0) return;
    const controlledId = teamId === 0 ? this.controlledId : this.remoteControlledId;
    const me = this.actorById.get(controlledId);
    if (!me || me.hasBall || me.shot) return;
    if (me.z > 0 || me.action === 'block' || me.action === 'jump' || me.action === 'pass') return;
    const ball = this.ball!;
    const defending = (carrier !== null && carrier.team !== teamId && (ball.mode === 'held' || ball.mode === 'inbound'))
      || (ball.mode === 'pass' && ball.lastTouchTeam !== teamId);
    if (!defending) return;
    const px = ball.mode === 'pass' && ball.targetX !== null ? ball.targetX : ball.x;
    const py = ball.mode === 'pass' && ball.targetY !== null ? ball.targetY : ball.y;
    // Team actor partitions are already populated for this simulation step.
    // Reuse them rather than allocating a filtered array for each auto-switch check.
    const mine = this.aiTeamActors[teamId];
    let best = me;
    let bestD = distance2D(me.x, me.y, px, py);
    const myD = bestD;
    for (const actor of mine) {
      if (actor.shot) continue;
      const distance = distance2D(actor.x, actor.y, px, py);
      if (distance < bestD) { best = actor; bestD = distance; }
    }
    if (best !== me && bestD + 30 < myD) {
      if (teamId === 0) {
        this.controlledId = best.id;
        this.autoSwitchCooldown = 0.45;
      } else {
        this.remoteControlledId = best.id;
        this.remoteAutoSwitchCooldown = 0.45;
      }
    }
  }

  // ===================================================================
  // shooting

  beginShot(actor: Actor, manual: boolean): void {
    if (this.pendingQuarterEnd) return;
    const ball = this.ball;
    if (!ball || !actor.hasBall || actor.shot) return;
    const hoop = this.hoopFor(actor.team);
    const dist = distance2D(actor.x, actor.y, hoop.x, hoop.y);
    const mechanics = getShotMechanics(actor.profile);
    const fire = this.onFireTeam === actor.team ? 2 : 0;
    const dunkRating = Math.min(10, actor.profile.stats.dunk + fire);
    const opponents = this.actors.filter((a) => a.team !== actor.team);
    const est = estimateShotChance(actor, opponents, hoop.x, fire > 0, false);
    const nearestFoe = opponents.reduce((best, foe) =>
      Math.min(best, distance2D(actor.x, actor.y, foe.x, foe.y)), 999);
    const onFrontSide = (actor.x - hoop.x) * hoop.facing > -6 * COURT_SCALE;
    // Human-controlled players retain the existing dunk window. Automatic AI
    // finishers need elite dunk skill, more space and a lower stamina floor.
    const dunkRange = (manual ? 38 + dunkRating * 6.5 : 50 + Math.max(0, dunkRating - 8) * 4) * COURT_SCALE;
    const canDunk = manual
      ? dunkRating >= 5 && actor.stamina >= 22
      : dunkRating >= 8 && actor.stamina >= 35 && nearestFoe >= 58 * COURT_SCALE && dist <= dunkRange;
    let kind: 'jumper' | 'layup' | 'dunk' = 'jumper';
    if (onFrontSide && dist < dunkRange && canDunk) kind = 'dunk';
    else if (dist < 100 * COURT_SCALE) kind = 'layup';
    const value: 2 | 3 = kind === 'jumper' && isThreePointSpot(actor.x, actor.y, hoop.x) ? 3 : 2;
    const dunkStyle = kind === 'dunk' && actor.profile.stats.dunk >= 7
      ? chooseDunkStyle(actor.profile.stats.dunk, gameRandom, actor.lastDunkStyle)
      : null;
    let chanceBase = est.chance;
    if (kind === 'dunk') {
      chanceBase = clamp(
        0.92 + dunkRating * 0.006 + getDunkCloseRangeBonus(dist) * 0.5
          - Math.max(0, 52 - nearestFoe) * 0.0025,
        0.78,
        0.985
      );
    }
    if (kind === 'layup') chanceBase = getLayupChanceBase(dist, dunkRating);
    // A shot itself costs energy; calculate its quality using the stamina left after that effort.
    actor.stamina = Math.max(0, actor.stamina - getShotStaminaCost(kind));
    chanceBase += (actor.stamina - 60) * 0.0017 + (fire ? 0.08 : 0);
    // CPU finishing is less reliable at lower skill levels in practice and league alike.
    if (actor.team === 1 && !this.networkMode) chanceBase -= (1 - this.cpuSkill) * 0.18;

    actor.shot = {
      kind, elapsed: 0, dunkStyle, manual: manual && kind === 'jumper',
      releaseAt: kind === 'layup' ? 0.26 : kind === 'jumper' ? mechanics.releaseAt : 0,
      chanceBase, value, hoopX: hoop.x,
      startX: actor.x, startY: actor.y,
      targetX: hoop.x + hoop.facing * 15,
      targetY: COURT_CENTER_Y + clamp(actor.y - COURT_CENTER_Y, -18 * COURT_SCALE, 18 * COURT_SCALE)
    };
    actor.dunkStyle = dunkStyle;
    actor.action = kind === 'dunk' ? 'dunk' : 'shoot';
    actor.actionTimer = 0;
    actor.cooldown = 0.6;
    if (kind === 'jumper') {
      actor.vx *= 0.15; actor.vy *= 0.15;
      actor.vz = mechanics.jumpVelocity + actor.profile.appearance.heightScale * 10;
      actor.z = 0.01;
    } else if (kind === 'layup') {
      const towardX = hoop.x + hoop.facing * 18 - actor.x;
      const towardY = COURT_CENTER_Y - actor.y;
      const l = Math.max(1, Math.hypot(towardX, towardY));
      actor.vx = towardX / l * 170; actor.vy = towardY / l * 120;
      actor.vz = 360;
      actor.z = 0.01;
    } else {
      const travel = clamp(dist / 430, 0.34, 0.62);
      actor.shot.releaseAt = travel;
      actor.vz = (58 + 0.5 * 980 * travel * travel) / travel;
      actor.z = 0.01;
      this.cameraZoomPulse = Math.max(this.cameraZoomPulse, 0.06);
      if (actor.team === 0) this.announce('덩크 시도!', 0.6);
    }
    if (manual && kind === 'jumper') {
      this.shotMeter = {
        actorId: actor.id, position: 0, distance: dist,
        skill: value === 3 ? Math.min(10, actor.profile.stats.threePoint + fire) : (actor.profile.stats.threePoint + actor.profile.stats.dunk) / 2 + 1,
        threePoint: value === 3,
        result: null, resultTimer: 0, releaseAt: mechanics.releaseAt, center: mechanics.meterCenter
      };
    }
    playSfx('pass', 0.35);
  }

  private driveDunk(actor: Actor, dt: number): void {
    const plan = actor.shot!;
    const t = clamp(plan.elapsed / Math.max(0.01, plan.releaseAt), 0, 1);
    const ease = 1 - (1 - t) * (1 - t);
    actor.x = plan.startX + (plan.targetX - plan.startX) * ease;
    actor.y = plan.startY + (plan.targetY - plan.startY) * ease;
    actor.vx = (plan.targetX - plan.startX) / plan.releaseAt;
    actor.vy = 0;
    actor.z += actor.vz * dt - 0.5 * 980 * dt * dt;
    actor.vz -= 980 * dt;
    actor.animTime += dt;
    if (plan.elapsed >= plan.releaseAt) this.finishDunk(actor);
  }

  private finishDunk(actor: Actor): void {
    const ball = this.ball!;
    const plan = actor.shot!;
    this.recordTrainingShot(actor);
    actor.dunkStyle = plan.dunkStyle;
    if (plan.dunkStyle) actor.lastDunkStyle = plan.dunkStyle;
    actor.shot = null;
    actor.action = 'dunk';
    actor.actionTimer = 0.35;
    actor.vz = 60;
    actor.z = Math.max(actor.z, 30);
    const hoop = plan.hoopX < WORLD_WIDTH / 2 ? HOOPS.left : HOOPS.right;
    const made = gameRandom() < clamp(plan.chanceBase * SHOT_CHANCE_MULTIPLIER + 0.09, 0.05, 0.995);
    releaseOwner(ball, this.actors);
    ball.shooterId = actor.id;
    ball.shotTeam = actor.team;
    ball.shotValue = 2;
    ball.isDunk = true;
    ball.lastTouchTeam = actor.team;
    ball.age = 0;
    ball.rimHits = 0;
    ball.scoredHoop = null;
    this.lastShotTeam = actor.team;
    this.stats.dunk[0] += 1;
    this.lastShotKind = 'dunk';
    if (made) {
      if (this.buzzerReplay?.phase === 'flight') this.resolveBuzzerReplay('made');
      ball.mode = 'shot';
      ball.x = hoop.x + (gameRandom() - 0.5) * 3;
      ball.y = hoop.y + (gameRandom() - 0.5) * 3;
      ball.z = RIM_Z + BALL_RADIUS + 4;
      ball.vx = 0; ball.vy = 0; ball.vz = -420;
      this.cameraShake = 0.22;
      this.hitStop = 0.07;
      this.rimShake[hoop.x] = 1.4;
      playSfx('dunk', 1);
    } else {
      if (this.buzzerReplay?.phase === 'flight') this.resolveBuzzerReplay('missed');
      // Rattled out: slam the front rim and bounce away.
      ball.mode = 'loose';
      ball.x = hoop.x + hoop.facing * (RIM_RADIUS + 2);
      ball.y = hoop.y;
      ball.z = RIM_Z + 6;
      ball.vx = hoop.facing * (140 + gameRandom() * 90);
      ball.vy = (gameRandom() - 0.5) * 220;
      ball.vz = 260;
      this.rimShake[hoop.x] = 1.6;
      this.cameraShake = 0.14;
      playSfx('rim', 1);
      this.announce('덩크 실패!', 0.8);
    }
  }

  releaseShot(actor: Actor): void {
    const ball = this.ball!;
    const plan = actor.shot;
    if (!plan || !actor.hasBall) { actor.shot = null; return; }
    // Advance the ball to the exact current pose before detaching it. This
    // keeps manual and automatic releases aligned with the rendered hand frame.
    updateHeldBall(ball, actor);
    actor.shot = null;
    const hoop = plan.hoopX < WORLD_WIDTH / 2 ? HOOPS.left : HOOPS.right;
    const threePointSkill = Math.min(10, actor.profile.stats.threePoint + (this.onFireTeam === actor.team ? 2 : 0));
    let timing: ShotTiming;
    if (plan.manual && this.shotMeter?.actorId === actor.id) {
      timing = getShotTiming(this.shotMeter.distance, getShotMeterPosition(plan.elapsed, this.shotMeter.releaseAt, this.shotMeter.center), this.shotMeter.skill, this.shotMeter.threePoint, this.shotMeter.center);
      this.shotMeter.result = timing;
      this.shotMeter.resultTimer = 0.7;
      this.shotMeter.position = getShotMeterPosition(plan.elapsed, this.shotMeter.releaseAt, this.shotMeter.center);
    } else if (plan.kind === 'layup') {
      timing = 'green';
    } else {
      const skill = this.networkMode ? TEAMMATE_SKILL : actor.team === 1 ? this.cpuSkill : TEAMMATE_SKILL;
      const r = gameRandom();
      timing = r < 0.04 ? 'perfect' : r < 0.3 + skill * 0.15 ? 'green' : r < 0.88 ? 'orange' : 'gray';
    }
    let chance = plan.chanceBase + (plan.kind === 'layup' ? 0 : timingBonus(timing));
    // Late contest: a defender in the air right in front lowers the odds.
    for (const foe of this.actors) {
      if (foe.team === actor.team) continue;
      const d = distance2D(foe.x, foe.y, actor.x, actor.y);
      if (d < 70 && foe.z > 8) chance -= (70 - d) * 0.004;
    }
    if (timing === 'perfect' && plan.manual) {
      if (plan.value === 3) {
        // Great shooters keep a higher perfect-release floor; weaker shooters
        // still benefit from perfect timing without sharing the same fixed floor.
        chance = Math.max(chance, 0.58 + threePointSkill * 0.033);
      } else {
        chance = Math.max(chance, 0.86);
      }
    }
    // Long shots lose accuracy after all release-timing bonuses, so a perfect
    // meter cannot turn a half-court heave into a routine scoring option.
    const shotDistance = distance2D(plan.startX, plan.startY, hoop.x, hoop.y);
    chance *= getShotDistanceMultiplier(shotDistance);
    // Three-pointers are intentionally harder; the player's rating then sharply
    // separates specialist shooters from players who rarely make shots at this range.
    if (plan.value === 3) {
      chance *= 0.65;
      chance += getThreePointSkillBonus(threePointSkill);
    } else if (plan.kind === 'jumper') {
      // Mid-range two-pointers become progressively more reliable nearer the rim.
      chance += getTwoPointCloseRangeBonus(shotDistance);
    }
    // A shot from the team's own half is an extremely low-percentage desperation attempt.
    const inBackcourt = isBackcourtShot(plan.startX, plan.hoopX);
    chance = applyShotChanceBalance(chance, plan.startX, plan.hoopX, plan.value);
    if (plan.value === 2 && !inBackcourt) {
      chance += getPaintShotBonus(shotDistance);
      // A clean two-point finish should not be punished as harshly as a long jumper.
      chance += plan.kind === 'layup' ? 0.06 : 0.055;
    }
    // Keep the defensive-half three-point attempt virtually impossible even if
    // future timing/stat bonuses change the ordinary shot formula.
    if (plan.value === 3 && inBackcourt) chance = Math.min(chance, BACKCOURT_THREE_POINT_CHANCE_CAP);
    chance = clamp(chance, inBackcourt ? 0.000001 : 0.03, 0.97);
    const made = gameRandom() < chance;
    // Aim: makes go through the middle; misses target a point outside the scoring cylinder.
    let aimX = hoop.x, aimY = hoop.y;
    if (made) {
      const err = gameRandom() * 2.5;
      const a = gameRandom() * Math.PI * 2;
      aimX += Math.cos(a) * err; aimY += Math.sin(a) * err;
    } else {
      // A miss must clear the scoring cylinder; the previous 9–16px target
      // offset often remained inside the rim and turned "misses" into baskets.
      const missDistance = (plan.kind === 'layup' ? RIM_RADIUS + 1 : RIM_RADIUS + 4)
        + gameRandom() * (plan.kind === 'layup' ? 4 : 6)
        + (timing === 'gray' ? 3 : 0);
      const along = gameRandom() < 0.55 ? 1 : -1;
      const lateral = (gameRandom() - 0.5) * 0.8;
      const missAim = getMissShotAim(actor.x, actor.y, hoop.x, hoop.y, missDistance, along, lateral);
      aimX = missAim.x;
      aimY = missAim.y;
    }
    launchShot(ball, actor, aimX, aimY, RIM_Z, plan.value, plan.kind === 'layup');
    this.recordTrainingShot(actor);
    const bucket = plan.kind === 'layup' ? this.stats.layup : plan.value === 3 ? this.stats.three : this.stats.jumper;
    bucket[0] += 1;
    this.lastShotKind = plan.kind === 'layup' ? 'layup' : plan.value === 3 ? 'three' : 'jumper';
    ball.passerId = null;
    this.lastShotTeam = actor.team;
    actor.action = 'shoot';
    actor.actionTimer = 0.32;
    actor.cooldown = 0.5;
    if ((actor.team === 0 || (this.networkMode && actor.team === 1)) && plan.manual) {
      const label = timing === 'perfect' ? '퍼펙트!' : timing === 'green' ? '굿 릴리스' : timing === 'orange' ? '살짝 아쉬움' : '타이밍 실패';
      this.popText(actor, label, timing === 'perfect' ? '#7dffa0' : timing === 'green' ? '#b6f29b' : timing === 'orange' ? '#ffbe6a' : '#c8ccd2');
    }
    playSfx('pass', 0.5);
  }

  private jumpToBlock(actor: Actor): void {
    if (actor.z > 0 || actor.cooldown > 0) return;
    const userControlled = !this.demoMode && (actor.id === this.controlledId || (this.networkMode && actor.id === this.remoteControlledId));
    actor.z = 0.01;
    actor.vz = (userControlled ? 390 : 360) + actor.profile.stats.defense * 10;
    actor.action = 'block';
    actor.actionTimer = 0.5;
    actor.cooldown = userControlled ? 0.65 : 0.75;
  }

  private checkBlocks(): void {
    const ball = this.ball!;
    const carrier = this.findBallCarrier();
    const shooter = carrier?.shot ? carrier : null;
    for (const def of this.actors) {
      if (def.z < 12 || def.action !== 'block') continue;
      // Block a shooter still gathering / rising with the ball.
      const activeShooter = shooter && shooter.team !== def.team ? shooter : null;
      const userControlled = !this.demoMode && (def.id === this.controlledId || (this.networkMode && def.id === this.remoteControlledId));
      const reachTop = def.z + 88 + def.profile.appearance.heightScale * 10 + blockReachHeightBonus(userControlled);
      const shotPlan = activeShooter?.shot;
      if (activeShooter && shotPlan) {
        const shooter = activeShooter;
        const d = distance2D(def.x, def.y, shooter.x, shooter.y);
        if (d < blockGatherReach(userControlled) && def.z > 18 && reachTop > ball.z - 4) {
          const heightDifference = def.profile.appearance.heightScale - shooter.profile.appearance.heightScale;
          const blockResistance = getShooterBlockChanceMultiplier(shooter.profile.appearance.heightScale, shooter.profile.stats.speed);
          const chance = blockGatherChance(def.profile.stats.defense, heightDifference, shotPlan.kind === 'dunk', userControlled) * blockResistance;
          def.action = 'jump';
          if (shooter.pumpFakeBlockShield > 0) {
            shooter.pumpFakeBlockShield = 0;
            this.popText(shooter, 'FAKE OUT!', '#ffe18a');
            this.announce('슛 페이크로 블록을 피했습니다!', 0.65);
            return;
          }
          if (gameRandom() < chance) {
            this.blockShot(def, shooter);
          } else {
            // Tall, agile finishers also keep more of their touch through body contact.
            shotPlan.chanceBase -= 0.12 * blockResistance;
          }
          return;
        }
      }
      // Block a ball that just left the hands.
      if (ball.mode === 'shot' && ball.age < (userControlled ? 0.42 : 0.3) && ball.shotTeam !== def.team && !ball.isDunk) {
        const d = distance2D(def.x, def.y, ball.x, ball.y);
        if (d < blockFlightReach(userControlled) && ball.z < reachTop && ball.z > def.z + 40) {
          def.action = 'jump';
          const flightShooter = ball.shooterId ? this.actorById.get(ball.shooterId) : undefined;
          if (flightShooter && flightShooter.pumpFakeBlockShield > 0) {
            flightShooter.pumpFakeBlockShield = 0;
            def.action = 'jump';
            this.popText(flightShooter, 'FAKE OUT!', '#ffe18a');
            this.announce('슛 페이크로 블록을 피했습니다!', 0.65);
            return;
          }
          const blockResistance = flightShooter
            ? getShooterBlockChanceMultiplier(flightShooter.profile.appearance.heightScale, flightShooter.profile.stats.speed)
            : 1;
          if (gameRandom() < blockFlightChance(def.profile.stats.defense, userControlled) * blockResistance) this.blockShot(def, null);
          return;
        }
      }
    }
  }

  private blockShot(def: Actor, shooter: Actor | null): void {
    const ball = this.ball!;
    if (this.buzzerReplay?.phase === 'flight') this.resolveBuzzerReplay('missed');
    if (shooter) {
      shooter.shot = null;
      shooter.action = 'jump';
      shooter.actionTimer = 0.3;
      releaseOwner(ball, this.actors);
      if (this.shotMeter?.actorId === shooter.id) this.shotMeter = null;
    }
    const away = def.x < ball.x ? 1 : -1;
    makeLooseBall(ball, away * (150 + gameRandom() * 120), (gameRandom() - 0.5) * 260, 200 + gameRandom() * 80);
    ball.lastTouchTeam = def.team;
    ball.shotTeam = null;
    this.lastShotTeam = null;
    def.box.blocks += 1;
    this.stats.blocks += 1;
    if (this.trainingMode === 'block' && def.team === 0) {
      this.trainingStats.blocks += 1;
      this.scheduleTrainingReset('rep', 0.82);
    }
    this.announce('슛 블록!', 0.9);
    this.popText(def, 'BLOCK!', '#a8e6ff');
    this.cameraShake = 0.16;
    this.hitStop = 0.08;
    playSfx('block', 1.2);
    this.emit(ball.x, ball.y, ball.z, '#d6f4ff', 12, 200);
  }

  // ===================================================================
  // passing / stealing

  private handlePassOrSteal(actor: Actor, dirX = 0, dirY = 0): void {
    const ball = this.ball!;
    if (actor.cooldown > 0 || actor.shot) return;
    // An inbounder must be allowed to complete the restart; do not let either
    // human or AI defenders reach in while the ball is still out of play.
    if (ball.mode === 'inbound' || this.inboundProtectionTimer > 0) return;
    if (actor.hasBall && ball.mode === 'held') {
      const teammates = this.aiTeamActors[actor.team];
      const opponents = this.aiTeamActors[1 - actor.team];
      const goalX = goalXForTeam(actor.team, this.quarter);
      const target = choosePassTarget(actor, teammates, opponents, goalX, dirX, dirY);
      if (!target) return;
      this.passTo(actor, target);
      return;
    }
    if (actor.hasBall) return;
    // Steal attempt (reach-in). Only spend the action when an opponent actually has the ball.
    const carrier = this.findBallCarrier();
    if (!carrier || carrier.team === actor.team || carrier.shot) return;
    const userControlled = !this.demoMode && (actor.id === this.controlledId || (this.networkMode && actor.id === this.remoteControlledId));
    if (this.trainingMode === 'steal' && userControlled) this.trainingStats.stealAttempts += 1;
    const d = distance2D(actor.x, actor.y, carrier.x, carrier.y);
    const reach = stealAttemptReach(userControlled);
    if (d > reach) {
      actor.cooldown = userControlled ? 0.12 : 0.6;
      return;
    }
    actor.cooldown = stealAttemptCooldown(userControlled);
    actor.action = 'pass';
    actor.actionTimer = 0.18;
    if (carrier.pumpFakeStealShield > 0) {
      carrier.pumpFakeStealShield = 0;
      actor.stunned = Math.max(actor.stunned, userControlled ? 0.22 : 0.28);
      this.popText(carrier, 'FAKE OUT!', '#ffe18a');
      this.announce('슛 페이크로 스틸을 피했습니다!', 0.65);
      playSfx('dribble', 0.75);
      return;
    }
    const ballSide = distance2D(actor.x, actor.y, ball.x, ball.y) < d + 4;
    const fire = this.onFireTeam === actor.team;
    const chance = stealAttemptChance(actor.profile.stats.defense, carrier.profile.stats.speed, ballSide, fire, userControlled, d);
    if (gameRandom() < chance) {
      releaseOwner(ball, this.actors);
      const ux = (actor.x - carrier.x) / Math.max(1, d);
      const uy = (actor.y - carrier.y) / Math.max(1, d);
      ball.z = 22;
      makeLooseBall(ball, ux * 140 + carrier.vx * 0.2, uy * 140, 120);
      ball.lastTouchTeam = actor.team;
      ball.shotTeam = null;
      this.lastShotTeam = null;
      carrier.stunned = userControlled ? 0.28 : 0.35;
      actor.box.steals += 1;
      this.stats.steals += 1;
      if (this.trainingMode === 'steal' && userControlled) {
        this.trainingStats.steals += 1;
        this.scheduleTrainingReset('rep', 0.8);
      }
      this.popText(actor, 'STEAL!', '#ffe36e');
      this.announce('스틸!', 0.7);
      playSfx('steal', 1.1);
      this.emit(ball.x, ball.y, 30, '#ffe36e', 8, 150);
    } else {
      actor.stunned = stealFailureStun(userControlled);
    }
  }

  private passTo(actor: Actor, target: Actor): void {
    const ball = this.ball!;
    const goalX = goalXForTeam(actor.team, this.quarter);
    const nearRim = Math.abs(goalX - target.x) < 200 && target.profile.stats.dunk >= 7;
    const runningToRim = (target.vx * Math.sign(goalX - target.x)) > 80;
    const alley = nearRim && runningToRim && gameRandom() < 0.85;
    passBall(ball, actor, target, alley);
    actor.cooldown = 0.35;
    playSfx('pass', 0.9);
  }

  private throwInbound(inbounder: Actor): void {
    const ball = this.ball!;
    const teammates = this.actors.filter((c) => c.team === inbounder.team);
    const opponents = this.actors.filter((c) => c.team !== inbounder.team);
    const plan = this.inboundPlan;
    const designated = plan ? teammates.find((t) => t.id === plan.receiverId) : undefined;
    let target: Actor | undefined;
    if (designated && passIsSafe(inbounder, designated, opponents)) {
      target = designated;
    } else {
      // Best open teammate, favouring short throws with a clear lane.
      target = teammates.filter((t) => t.id !== inbounder.id)
        .map((t) => {
          const open = opponents.reduce((m, o) => Math.min(m, distance2D(t.x, t.y, o.x, o.y)), 999);
          const d = distance2D(t.x, t.y, inbounder.x, inbounder.y);
          const safe = passIsSafe(inbounder, t, opponents) ? 120 : 0;
          return { t, score: Math.min(open, 200) * 1.2 - d * 0.6 + safe };
        })
        .sort((a, b) => b.score - a.score)[0]?.t
        ?? choosePassTarget(inbounder, teammates, opponents, goalXForTeam(inbounder.team, this.quarter)) ?? undefined;
    }
    if (!target) return;
    const dist = distance2D(inbounder.x, inbounder.y, target.x, target.y);
    // Short, clear lanes get a crisp chest pass; anything else is lobbed over the defense.
    const lob = dist > 260 * COURT_SCALE || !passIsSafe(inbounder, target, opponents);
    ball.mode = 'held';
    passBall(ball, inbounder, target, false, 0, lob, 9);
    this.inboundProtectionTimer = 0.65;
    inbounder.cooldown = 0.3;
    this.inboundPlan = null;
    this.inboundWait = 0;
    playSfx('pass', 0.6);
    if (inbounder.team === 0) this.controlledId = target.id;
    else if (this.networkMode) this.remoteControlledId = target.id;
  }

  private executeAIAction(actor: Actor, action: 'shoot' | 'pass' | 'steal' | 'block' | 'rebound'): void {
    if (this.pendingQuarterEnd) return;
    const ball = this.ball!;
    if (action === 'shoot' && actor.hasBall && ball.mode === 'held' && actor.z <= 0) {
      this.beginShot(actor, false);
      return;
    }
    if (action === 'pass' && actor.hasBall && ball.mode === 'held') {
      const teammates = this.aiTeamActors[actor.team];
      const opponents = this.aiTeamActors[1 - actor.team];
      const target = choosePassTarget(actor, teammates, opponents, goalXForTeam(actor.team, this.quarter));
      if (target) this.passTo(actor, target);
      actor.cooldown = 0.45;
      return;
    }
    if (action === 'steal') { this.handlePassOrSteal(actor); return; }
    if (action === 'block' || action === 'rebound') {
      if (actor.z > 0) return;
      actor.z = 0.01;
      actor.vz = action === 'rebound' ? 330 : 360 + actor.profile.stats.defense * 9;
      actor.action = action === 'rebound' ? 'jump' : 'block';
      actor.actionTimer = 0.5;
      actor.cooldown = action === 'rebound' ? 0.9 : 1.1;
    }
  }

  // ===================================================================
  // possessions

  private handleCatch(actor: Actor, previousMode: string): void {
    const ball = this.ball!;
    if (this.trainingMode === 'shoot' && actor.team === 0) {
      this.trainingShotInFlight = false;
      if (this.trainingResetAction === 'return') {
        this.trainingResetAction = null;
        this.trainingResetTimer = 0;
      }
    } else if (this.trainingMode && this.trainingMode !== 'shoot' && this.trainingShotInFlight) {
      // A missed offensive attempt has ended once either side secures the rebound.
      this.trainingShotInFlight = false;
      this.scheduleTrainingReset('rep', 0.65);
    }
    const previousTouchTeam = ball.lastTouchTeam;
    const passer = ball.passerId;
    const wasPassToTarget = previousMode === 'pass' && ball.targetId === actor.id;
    const wasAlleyOop = ball.isAlleyOop && wasPassToTarget;
    const wasShotRebound = this.lastShotTeam !== null && (previousMode === 'shot' || previousMode === 'loose');

    if (wasShotRebound) {
      actor.box.rebounds += 1;
      this.stats.rebounds += 1;
      const offensive = this.lastShotTeam === actor.team;
      this.shotClock = offensive ? Math.max(this.shotClock, 14) : SHOT_CLOCK_SECONDS;
      this.popText(actor, offensive ? '공격 리바운드' : '리바운드', '#fff1b6', 80);
      this.lastShotTeam = null;
    } else if (previousMode === 'pass' && actor.team !== previousTouchTeam) {
      actor.box.steals += 1;
      this.stats.intercepts += 1;
      this.shotClock = SHOT_CLOCK_SECONDS;
      this.breakFire(previousTouchTeam);
      this.announce('패스 차단!', 0.9);
      this.popText(actor, 'STEAL!', '#ffe36e');
      playSfx('steal', 0.9);
      this.emit(actor.x, actor.y, 28, '#ffe36e', 8, 155);
    } else if (actor.team !== this.possession) {
      this.shotClock = SHOT_CLOCK_SECONDS;
    }

    if (passer && wasPassToTarget) this.assistLinks[actor.id] = { passerId: passer, time: this.gameTime };
    const changed = actor.team !== this.possession;
    ball.shotTeam = null;
    ball.isDunk = false;
    attachBall(ball, actor);
    this.possession = actor.team;
    ball.lastTouchTeam = actor.team;
    if (actor.team === 0) this.controlledId = actor.id;
    else if (this.networkMode) this.remoteControlledId = actor.id;
    if (changed) this.pickDefender((1 - actor.team) as TeamId);
    if (wasAlleyOop && actor.z <= 40) {
      actor.cooldown = 0;
      this.beginShot(actor, false);
      if (actor.shot?.kind === 'dunk') {
        actor.shot.chanceBase = Math.max(actor.shot.chanceBase, 0.9);
        this.announce('앨리웁!', 1.0);
      }
    } else if (previousMode === 'pass') {
      playSfx('pass', 0.35);
    }
  }

  /** On a turnover, select the nearest defender for the newly defending team. */
  private pickDefender(teamId: TeamId = 0): void {
    const ball = this.ball!;
    const mine = this.actors.filter((actor) => actor.team === teamId);
    const best = mine.sort((a, b) =>
      distance2D(a.x, a.y, ball.x, ball.y) - distance2D(b.x, b.y, ball.x, ball.y)
    )[0];
    if (!best) return;
    if (teamId === 0) this.controlledId = best.id;
    else if (this.networkMode) this.remoteControlledId = best.id;
  }

  private breakFire(team: TeamId): void {
    this.fireStreak[team] = 0;
    if (this.onFireTeam === team) { this.onFireTeam = null; this.onFireTimer = 0; }
  }

  private handleScore(): void {
    const ball = this.ball!;
    if (ball.shotTeam === null) return;
    const team = ball.shotTeam;
    const shooter = this.actors.find((actor) => actor.id === ball.shooterId);
    const value = ball.shotValue;
    this.score[team] += value;
    this.stats[this.lastShotKind][1] += 1;
    if (shooter) shooter.box.points += value;
    const link = shooter ? this.assistLinks[shooter.id] : undefined;
    if (link && this.gameTime - link.time < 7) {
      const assister = this.actors.find((actor) => actor.id === link.passerId);
      if (assister) assister.box.assists += 1;
    }
    if (shooter) delete this.assistLinks[shooter.id];
    this.lastScoreTeam = team;
    this.fireStreak[team] += 1;
    this.breakFire((1 - team) as TeamId);
    const hoopX = ball.scoredHoop ?? this.hoopFor(team).x;
    this.netSway[hoopX] = 1;
    const swish = ball.rimHits === 0 && !ball.isDunk;
    if (this.fireStreak[team] >= 3 && this.onFireTeam !== team) {
      this.onFireTeam = team;
      this.onFireTimer = 14;
      this.announce('🔥 불타오른다! 🔥', 1.6);
      this.emit(ball.x, ball.y, RIM_Z, '#ff6c43', 24, 240);
      this.emit(ball.x, ball.y, RIM_Z, '#ffc34f', 16, 200);
    } else {
      this.announce(ball.isDunk ? '파워 덩크! +2' : value === 3 ? '3점슛! +3' : swish ? '스위시! +2' : '득점! +2', 1.1);
    }
    if (shooter) this.popText({ x: hoopX, y: COURT_CENTER_Y }, '+' + value, team === 0 ? '#ff9a8f' : '#9cc8ff', RIM_Z + 30);
    this.scoreFlash = 0.3;
    this.cameraShake = ball.isDunk ? 0.26 : 0.1;
    this.cameraZoomPulse = Math.max(this.cameraZoomPulse, ball.isDunk ? 0.14 : value === 3 ? 0.08 : 0.04);
    this.hitStop = Math.max(this.hitStop, ball.isDunk ? 0.08 : 0.03);
    this.emit(hoopX, COURT_CENTER_Y, RIM_Z - 8, '#fff1b6', 16, 170);
    playSfx(ball.isDunk ? 'dunk' : value === 3 ? 'score' : 'swish', value === 3 ? 1.25 : 1);
    if (this.trainingMode) {
      if (this.trainingMode === 'shoot' && team === 0) this.trainingStats.makes += 1;
      if (this.trainingMode !== 'shoot' && team === 1) this.trainingStats.opponentMakes += 1;
      releaseOwner(ball, this.actors);
      for (const actor of this.actors) {
        actor.shot = null;
        if (actor.action === 'shoot' || actor.action === 'dunk') actor.action = 'idle';
      }
      ball.mode = 'dead';
      ball.vx = 0; ball.vy = 0; ball.vz = 0;
      this.trainingShotInFlight = false;
      this.scheduleTrainingReset(this.trainingMode === 'shoot' ? 'return' : 'rep', 0.72);
      return;
    }
    this.killBall((1 - team) as TeamId, hoopX, 0.95);
    ball.mode = 'dead';
  }

  /** Ends the live ball; the next possession starts after a short pause. */
  private killBall(nextTeam: TeamId, hoopX: number | null, delay: number): void {
    const ball = this.ball!;
    releaseOwner(ball, this.actors);
    for (const actor of this.actors) {
      if (actor.shot) { actor.shot = null; actor.action = 'idle'; }
    }
    if (this.shotMeter && !this.shotMeter.result) this.shotMeter = null;
    if (ball.mode !== 'shot') {
      ball.mode = 'dead';
      if (ball.z < BALL_RADIUS + 1 && Math.hypot(ball.vx, ball.vy) < 5) ball.vz = 160;
    }
    ball.lastTouchTeam = nextTeam;
    this.possession = nextTeam;
    this.lastShotTeam = null;
    this.deadTimer = delay;
    this.deadNext = { team: nextTeam, hoopX };
  }

  private setFormation(offenseTeam: TeamId): void {
    const attackX = goalXForTeam(offenseTeam, this.quarter);
    const dir = attackX > WORLD_WIDTH / 2 ? 1 : -1;
    const ySlots = [COURT_CENTER_Y, COURT_CENTER_Y - 110 * COURT_SCALE, COURT_CENTER_Y + 110 * COURT_SCALE];
    for (const actor of this.actors) {
      const isOffense = actor.team === offenseTeam;
      actor.x = COURT_CENTER_X + dir * (isOffense ? -110 - actor.index * 50 : 110 + actor.index * 40) * COURT_SCALE;
      actor.y = ySlots[actor.index];
      actor.z = 0; actor.vx = 0; actor.vy = 0; actor.vz = 0;
      actor.hasBall = false; actor.shot = null;
      actor.action = 'idle'; actor.actionTimer = 0; actor.cooldown = 0;
      actor.facing = (isOffense ? dir : -dir) as 1 | -1;
      actor.view = 'side';
    }
  }

  private startInbound(team: TeamId, scoredHoopX: number | null, formation: boolean): void {
    const ball = this.ball!;
    releaseOwner(ball, this.actors);
    for (const actor of this.actors) { actor.shot = null; actor.hasBall = false; }
    this.possession = team;
    this.shotClock = SHOT_CLOCK_SECONDS;
    this.lastShotTeam = null;
    if (formation) this.setFormation(team);
    const ownHoop = this.hoopFor((1 - team) as TeamId); // the basket this team defends
    const baseHoop = scoredHoopX !== null ? (scoredHoopX < WORLD_WIDTH / 2 ? HOOPS.left : HOOPS.right) : ownHoop;
    const teamActors = this.actors.filter((a) => a.team === team);
    const inbounder = teamActors.slice().sort((a, b) => distance2D(a.x, a.y, baseHoop.x, COURT_CENTER_Y) - distance2D(b.x, b.y, baseHoop.x, COURT_CENTER_Y))[0];
    inbounder.x = baseHoop.x - baseHoop.facing * 48 * COURT_SCALE;
    inbounder.y = COURT_CENTER_Y + (inbounder.index - 1) * 50 * COURT_SCALE + 40 * COURT_SCALE;
    inbounder.vx = 0; inbounder.vy = 0; inbounder.z = 0;
    inbounder.facing = baseHoop.facing as 1 | -1;
    inbounder.view = 'side';
    inbounder.action = 'idle';
    attachBall(ball, inbounder);
    // The closest teammate comes back to a spot just inside the floor to take the throw.
    const helper = teamActors.filter((a) => a.id !== inbounder.id)
      .sort((a, b) => distance2D(a.x, a.y, inbounder.x, inbounder.y) - distance2D(b.x, b.y, inbounder.x, inbounder.y))[0];
    this.inboundWait = 0;
    this.inboundProtectionTimer = 0;
    this.inboundPlan = helper ? {
      receiverId: helper.id,
      x: clamp(inbounder.x + baseHoop.facing * 150 * COURT_SCALE, 60 * COURT_SCALE, WORLD_WIDTH - 60 * COURT_SCALE),
      y: clamp(inbounder.y + (inbounder.y >= COURT_CENTER_Y ? 80 : -80) * COURT_SCALE, 90 * COURT_SCALE, WORLD_HEIGHT - 90 * COURT_SCALE)
    } : null;
    ball.mode = 'inbound';
    ball.shotTeam = null;
    ball.isDunk = false;
    ball.isAlleyOop = false;
    ball.passerId = null;
    ball.lastTouchTeam = team;
    this.inboundTimer = formation ? 1.1 : 0.75;
    if (team === 0) this.controlledId = inbounder.id;
    else if (this.networkMode) this.remoteControlledId = inbounder.id;
    this.pickDefender((1 - team) as TeamId);
  }

  /** Resume the second quarter after the Q1 intermission is confirmed. */
  continueQuarter(): void {
    if (!this.quarterBreak || this.quarter !== 1 || this.state !== 'playing') return;
    this.quarterBreak = false;
    this.quarter = 2;
    this.timeLeft = QUARTER_SECONDS;
    this.announce('2쿼터 시작 — 코트 교대', 1.8);
    this.startInbound(1, null, true);
  }

  /**
   * Last-resort recovery if a buzzer shot, rebound, or inbound event never settles.
   * Clears any orphaned ball/shot state before applying the normal quarter transition.
   */
  private forceFinishPendingQuarter(): void {
    if (!this.pendingQuarterEnd) return;
    this.buzzerReplay = null;
    this.shotMeter = null;
    for (const actor of this.actors) {
      actor.shot = null;
      if (actor.action === 'shoot' || actor.action === 'dunk') {
        actor.action = 'idle';
        actor.actionTimer = 0;
      }
    }
    if (this.ball) {
      releaseOwner(this.ball, this.actors);
      this.ball.mode = 'dead';
      this.ball.vx = 0; this.ball.vy = 0; this.ball.vz = 0;
      this.ball.shooterId = null; this.ball.shotTeam = null; this.ball.passerId = null;
      this.ball.targetId = null; this.ball.targetX = null; this.ball.targetY = null;
      this.ball.isDunk = false; this.ball.isAlleyOop = false;
    }
    this.deadTimer = 0;
    this.deadNext = null;
    this.inboundTimer = 0;
    this.inboundPlan = null;
    this.finishQuarter();
  }

  private finishQuarter(): void {
    if (!this.pendingQuarterEnd) return;
    this.pendingQuarterEnd = false;
    this.quarterEndElapsed = 0;
    this.deadNext = null;
    this.deadTimer = 0;
    if (this.quarter === 1) {
      this.quarterBreak = true;
      this.announce('1쿼터 종료 · 선수 휴식 시간', 2.5);
      return;
    }
    if (this.score[0] === this.score[1]) {
      this.quarter += 1;
      this.timeLeft = 60;
      this.announce('동점! 1분 연장전', 1.8);
      playSfx('buzzer', 0.6);
      this.startInbound((this.quarter % 2) as TeamId, null, true);
      return;
    }
    this.state = 'result';
    const players = this.actors.map((actor): PlayerResult => ({
      name: actor.profile.name,
      number: actor.profile.number,
      position: actor.profile.position,
      team: actor.team,
      box: { ...actor.box },
      rating: actor.box.points * 1.25 + actor.box.rebounds * 1.1 + actor.box.assists * 1.45 + actor.box.steals * 1.4 + actor.box.blocks * 1.55
    })).sort((a, b) => b.rating - a.rating);
    this.result = {
      winner: this.score[0] === this.score[1] ? 'draw' : this.score[0] > this.score[1] ? 0 : 1,
      score: [this.score[0], this.score[1]],
      mvp: players[0],
      players
    };
    this.announce(this.result.winner === 'draw' ? '경기 종료 — 무승부' : this.result.winner === 0 ? '경기 종료 — 승리!' : '경기 종료 — 패배', 3);
  }

  private emit(x: number, y: number, z: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i += 1) {
      const angle = gameRandom() * Math.PI * 2;
      const velocity = speed * (0.25 + gameRandom() * 0.85);
      const life = 0.3 + gameRandom() * 0.55;
      this.particles.push({
        x, y, z,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity * 0.68,
        vz: 60 + gameRandom() * speed * 0.6,
        life, maxLife: life, size: 2 + Math.floor(gameRandom() * 3),
        color, square: true
      });
    }
    const particleLimit = this.networkMode ? 120 : 320;
    if (this.particles.length > particleLimit) this.particles.splice(0, this.particles.length - particleLimit);
  }

  private updateParticles(dt: number): void {
    // The decay factor is identical for every particle in this fixed simulation step.
    const drag = Math.pow(0.91, dt * 60);
    let particleWrite = 0;
    for (let i = 0; i < this.particles.length; i += 1) {
      const particle = this.particles[i];
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.z = Math.max(0, particle.z + particle.vz * dt);
      particle.vz -= 440 * dt;
      particle.vx *= drag;
      particle.vy *= drag;
      particle.life -= dt;
      if (particle.life > 0) this.particles[particleWrite++] = particle;
    }
    // Compact in place to avoid allocating a new array on every simulation tick.
    this.particles.length = particleWrite;

    let textWrite = 0;
    for (let i = 0; i < this.texts.length; i += 1) {
      const floatingText = this.texts[i];
      floatingText.life -= dt;
      floatingText.z += 28 * dt;
      if (floatingText.life > 0) this.texts[textWrite++] = floatingText;
    }
    this.texts.length = textWrite;
  }
}

