import { HOOPS, QUARTER_SECONDS, RIM_RADIUS, SHOT_CLOCK_SECONDS, WORLD_HEIGHT, WORLD_WIDTH, clamp, distance2D, type TeamId } from './constants';
import type { PlayerProfile } from './players';
import { goalXForTeam, getAIIntent, choosePassTarget } from './ai';
import {
  attachBall, createActor, createBall, moveActor, passBall, releaseOwner, shootBall, stepBall, updateHeldBall,
  type Actor, type Ball, type BoxScore
} from './physics';
import { playSfx } from './audio';
import { localizePlayerName } from './localization';
import { getShotMeterPosition, getShotTiming, type ShotTiming } from './shot-meter';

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

const RIM_MISS_MARGIN = RIM_RADIUS + 14;

const EMPTY_INPUT: GameInput = {
  moveX: 0, moveY: 0, turbo: false, passPressed: false, shootPressed: false,
  shootHeld: false, shootReleased: false, switchPressed: false
};

export class GameEngine {
  actors: Actor[] = [];
  ball: Ball | null = null;
  score: [number, number] = [0, 0];
  quarter = 1;
  timeLeft = QUARTER_SECONDS;
  shotClock = SHOT_CLOCK_SECONDS;
  state: 'playing' | 'result' = 'playing';
  controlledId = '';
  possession: TeamId = 0;
  onFireTeam: TeamId | null = null;
  private onFireTimer = 0;
  fireStreak: [number, number] = [0, 0];
  particles: Particle[] = [];
  cameraShake = 0;
  cameraZoomPulse = 0;
  shotCharge: { actorId: string; elapsed: number; position: number } | null = null;
  hitStop = 0;
  gameTime = 0;
  announcement = '경기 시작!';
  announcementTimer = 1.8;
  scoreFlash = 0;
  inboundTimer = 0;
  inboundActorId: string | null = null;
  result: MatchResult | null = null;
  private dribbleTimer = 0;
  private lastShotTeam: TeamId | null = null;
  private assistLinks: Record<string, { passerId: string; time: number }> = {};
  private pendingQuarterEnd = false;
  private userRoster: PlayerProfile[] = [];
  private opponentRoster: PlayerProfile[] = [];
  private recentScore = 0;

  start(userRoster: PlayerProfile[], opponentRoster: PlayerProfile[]): void {
    if (userRoster.length !== 3 || opponentRoster.length !== 3) {
      throw new Error('A 3v3 game requires exactly three players on each team.');
    }
    this.userRoster = [...userRoster];
    this.opponentRoster = [...opponentRoster];
    this.actors = [];
    this.score = [0, 0];
    this.quarter = 1;
    this.timeLeft = QUARTER_SECONDS;
    this.shotClock = SHOT_CLOCK_SECONDS;
    this.state = 'playing';
    this.onFireTeam = null;
    this.onFireTimer = 0;
    this.fireStreak = [0, 0];
    this.particles = [];
    this.cameraShake = 0;
    this.cameraZoomPulse = 0;
    this.shotCharge = null;
    this.hitStop = 0;
    this.gameTime = 0;
    this.announcement = '경기 시작!';
    this.announcementTimer = 1.8;
    this.inboundTimer = 0;
    this.pendingQuarterEnd = false;
    this.assistLinks = {};
    this.recentScore = 0;

    for (const profile of userRoster) this.actors.push(createActor(profile, 0, 320, 300));
    for (const profile of opponentRoster) this.actors.push(createActor(profile, 1, 830, 300));
    this.controlledId = this.actors[0].id;
    this.setFormation(0);
    const starter = this.actors.find((actor) => actor.team === 0)!;
    this.ball = createBall(starter);
    this.possession = 0;
  }

  get controlledActor(): Actor | undefined {
    return this.actors.find((actor) => actor.id === this.controlledId);
  }

  get teamActors(): [Actor[], Actor[]] {
    return [this.actors.filter((actor) => actor.team === 0), this.actors.filter((actor) => actor.team === 1)];
  }

  update(delta: number, input: GameInput = EMPTY_INPUT): void {
    if (this.state !== 'playing' || !this.ball) return;
    const dt = Math.min(delta, 0.05);
    this.gameTime += dt;
    this.announcementTimer = Math.max(0, this.announcementTimer - dt);
    this.scoreFlash = Math.max(0, this.scoreFlash - dt);
    this.cameraShake = Math.max(0, this.cameraShake - dt);
    this.cameraZoomPulse = Math.max(0, this.cameraZoomPulse - dt * 0.7);
    if (this.onFireTeam !== null) {
      this.onFireTimer = Math.max(0, this.onFireTimer - dt);
      if (this.onFireTimer === 0) {
        const expiredTeam = this.onFireTeam;
        this.onFireTeam = null;
        if (expiredTeam !== null) this.fireStreak[expiredTeam] = 0;
      }
    }
    this.updateParticles(dt);

    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - dt);
      return;
    }

    if (this.inboundTimer > 0) {
      this.inboundTimer = Math.max(0, this.inboundTimer - dt);
      if (this.inboundTimer === 0 && this.inboundActorId) {
        const inbounder = this.actors.find((actor) => actor.id === this.inboundActorId);
        if (inbounder && this.ball) {
          inbounder.x = goalXForTeam(this.possession, this.quarter) > WORLD_WIDTH / 2 ? 145 : WORLD_WIDTH - 145;
          inbounder.y = 300;
          attachBall(this.ball, inbounder);
          this.announcement = '플레이 볼!';
          this.announcementTimer = 0.85;
        }
        this.inboundActorId = null;
      }
    }

    if (!this.pendingQuarterEnd) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        this.pendingQuarterEnd = true;
        playSfx('buzzer', 0.9);
        this.announcement = '버저!';
        this.announcementTimer = 1.5;
        if (this.ball.mode !== 'shot') this.finishQuarter();
      }
    }

    if (this.ball.mode !== 'inbound' && !this.pendingQuarterEnd) {
      this.shotClock = Math.max(0, this.shotClock - dt);
      if (this.shotClock <= 0) {
        this.announcement = '공격 제한 시간 위반!';
        this.announcementTimer = 1.15;
        this.startInbound((1 - this.possession) as TeamId);
      }
    }

    if (input.switchPressed) {
      this.shotCharge = null;
      this.switchControlledPlayer();
    }
    if (input.passPressed && this.shotCharge) this.shotCharge = null;

    if (!this.shotCharge && input.shootPressed) {
      const shooter = this.controlledActor;
      if (shooter?.hasBall && this.ball.mode === 'held' && shooter.cooldown <= 0) {
        this.shotCharge = { actorId: shooter.id, elapsed: 0, position: 0 };
        this.announcement = '슛 게이지를 맞춰라! X를 놓으면 슛!';
        this.announcementTimer = 0.9;
      } else {
        this.handleShootOrBlock(shooter);
      }
    }

    if (this.shotCharge) {
      const shooter = this.actors.find((actor) => actor.id === this.shotCharge!.actorId);
      if (!shooter?.hasBall || this.ball.mode !== 'held' || this.inboundTimer > 0 || this.pendingQuarterEnd) {
        this.shotCharge = null;
      } else if (input.shootReleased) {
        const hoop = goalXForTeam(shooter.team, this.quarter) < WORLD_WIDTH / 2 ? HOOPS.left : HOOPS.right;
        const distance = distance2D(shooter.x, shooter.y, hoop.x, hoop.y);
        const timing = getShotTiming(distance, this.shotCharge.position);
        this.shotCharge = null;
        this.handleShootOrBlock(shooter, timing);
      } else if (input.shootHeld) {
        this.shotCharge.elapsed += dt;
        this.shotCharge.position = getShotMeterPosition(this.shotCharge.elapsed);
      }
    }

    const owner = this.ball.ownerId ? this.actors.find((actor) => actor.id === this.ball!.ownerId) : null;
    for (const actor of this.actors) {
      let moveX = 0;
      let moveY = 0;
      let turbo = false;
      const userControlled = actor.id === this.controlledId;
      if (userControlled) {
        moveX = input.moveX;
        moveY = input.moveY;
        turbo = input.turbo;
      } else {
        const intent = getAIIntent(actor, this.actors, this.ball, this.controlledId, this.quarter, this.shotClock, this.onFireTeam === actor.team);
        moveX = intent.moveX;
        moveY = intent.moveY;
        turbo = intent.turbo;
        if (intent.action !== 'none' && actor.cooldown <= 0 && this.inboundTimer <= 0 && !this.pendingQuarterEnd) {
          this.executeAIAction(actor, intent.action);
          actor.cooldown = intent.action === 'shoot' ? 1.2 : 0.85;
        }
      }
      const shotMovement = this.shotCharge?.actorId === actor.id ? 0.42 : 1;
      moveActor(actor, moveX, moveY, dt, turbo && shotMovement === 1, this.onFireTeam === actor.team, shotMovement);
      if (actor.z === 0 && Math.hypot(actor.vx, actor.vy) < 9 && !actor.hasBall && actor.action === 'run') actor.action = 'idle';
    }

    if (this.ball.mode === 'held' && owner) {
      updateHeldBall(this.ball, owner);
      if (owner.hasBall && Math.hypot(owner.vx, owner.vy) > 40) {
        this.dribbleTimer -= dt;
        if (this.dribbleTimer <= 0) {
          playSfx('dribble', 0.56 + owner.profile.stats.speed * 0.035);
          this.dribbleTimer = 0.43;
        }
      }
    }

    if (this.inboundTimer <= 0 && !this.pendingQuarterEnd && input.passPressed) this.handlePassOrSteal(this.controlledActor);

    if (this.ball.mode !== 'held' && this.ball.mode !== 'inbound') {
      const previousMode = this.ball.mode;
      const events = stepBall(this.ball, this.actors, dt);
      if (events.scored) {
        this.handleScore();
      } else {
        if (events.rim) {
          playSfx('rim', 0.72);
          this.emit(this.ball.x, this.ball.y, this.ball.z, '#ffd18a', 5, 135);
        }
        if (events.board) {
          playSfx('board', 0.75);
          this.emit(this.ball.x, this.ball.y, this.ball.z, '#fff0bc', 5, 110);
        }
        if (events.ground && previousMode === 'loose') {
          this.emit(this.ball.x, this.ball.y, 7, '#d9b17a', 3, 65);
        }
        if (events.caught) this.handleCatch(events.caught, previousMode);
        if (this.ball.age >= 10 || this.ball.x < -28 || this.ball.x > WORLD_WIDTH + 28 || this.ball.y < -25 || this.ball.y > WORLD_HEIGHT + 25) {
          this.startInbound((1 - this.ball.lastTouchTeam) as TeamId);
        }
      }
    }

    if (this.pendingQuarterEnd && this.ball.mode !== 'shot' && this.inboundTimer <= 0) this.finishQuarter();

    if (this.onFireTeam !== null && this.gameTime % 0.09 < dt) {
      const carrier = this.actors.find((actor) => actor.hasBall && actor.team === this.onFireTeam);
      if (carrier) {
        for (let i = 0; i < 2; i += 1) this.emit(carrier.x + (Math.random() - 0.5) * 22, carrier.y, 3 + Math.random() * 22, i ? '#ffb437' : '#ff6d45', 0.62, 120);
      }
    }
  }

  private setFormation(offenseTeam: TeamId): void {
    const offenseRight = goalXForTeam(offenseTeam, this.quarter) > WORLD_WIDTH / 2;
    const offenseX = offenseRight ? 340 : 860;
    const defenseX = offenseRight ? 790 : 410;
    const ySlots = [300, 205, 395];
    for (const actor of this.actors) {
      const teamIndex = this.actors.filter((candidate) => candidate.team === actor.team).findIndex((candidate) => candidate.id === actor.id);
      const isOffense = actor.team === offenseTeam;
      actor.x = isOffense ? offenseX - (offenseRight ? -1 : 1) * (teamIndex * 62) : defenseX + (offenseRight ? -1 : 1) * (teamIndex * 62);
      actor.y = ySlots[teamIndex];
      actor.z = 0; actor.vx = 0; actor.vy = 0; actor.vz = 0;
      actor.stamina = 100; actor.hasBall = false;
      actor.action = 'idle'; actor.actionTimer = 0; actor.cooldown = 0;
    }
  }

  private switchControlledPlayer(): void {
    const team = this.actors.filter((actor) => actor.team === 0);
    const current = team.findIndex((actor) => actor.id === this.controlledId);
    const next = team[(current + 1) % team.length];
    if (next) {
      this.controlledId = next.id;
      this.announcement = '조작 선수: ' + localizePlayerName(next.profile.name);
      this.announcementTimer = 0.55;
    }
  }

  private handlePassOrSteal(actor?: Actor): void {
    if (!actor || !this.ball || actor.cooldown > 0) return;
    if (actor.hasBall) {
      const teammates = this.actors.filter((candidate) => candidate.team === actor.team);
      const opponents = this.actors.filter((candidate) => candidate.team !== actor.team);
      const goalX = goalXForTeam(actor.team, this.quarter);
      const target = choosePassTarget(actor, teammates, opponents, goalX);
      if (!target) return;
      const nearRim = Math.abs(goalX - target.x) < 240 && target.profile.stats.dunk >= 6;
      const alley = nearRim && Math.hypot(target.vx, target.vy) > 25;
      passBall(this.ball, actor, target, alley);
      this.ball.lastTouchTeam = actor.team;
      actor.cooldown = 0.55;
      playSfx('pass', 0.9);
      return;
    }
    const carrier = this.actors.find((candidate) => candidate.hasBall && candidate.team !== actor.team);
    if (!carrier || distance2D(actor.x, actor.y, carrier.x, carrier.y) > 62) return;
    const defenseRating = Math.min(10, actor.profile.stats.defense + (this.onFireTeam === actor.team ? 2 : 0));
    const chance = 0.17 + defenseRating * 0.038 - carrier.profile.stats.speed * 0.006;
    actor.cooldown = 0.72;
    if (Math.random() < chance) {
      releaseOwner(this.ball, this.actors);
      attachBall(this.ball, actor);
      this.ball.lastTouchTeam = actor.team;
      this.possession = actor.team;
      this.shotClock = SHOT_CLOCK_SECONDS;
      this.fireStreak[carrier.team] = 0;
      if (this.onFireTeam === carrier.team) {
        this.onFireTeam = null;
        this.onFireTimer = 0;
      }
      if (actor.team === 0) this.controlledId = actor.id;
      actor.box.steals += 1;
      this.announcement = '공을 빼앗았다!';
      this.announcementTimer = 0.85;
      playSfx('steal', 1.1);
      this.emit(carrier.x, carrier.y, 35, '#ffe36e', 8, 180);
    } else {
      actor.action = 'block';
      actor.actionTimer = 0.2;
      actor.vz = 230;
      actor.z = 1;
    }
  }

  private handleShootOrBlock(actor?: Actor, timing: ShotTiming = 'orange'): void {
    if (!actor || !this.ball || actor.cooldown > 0) return;
    if (!actor.hasBall && this.ball.mode === 'shot' && this.ball.shotTeam !== actor.team) {
      const ballDistance = distance2D(actor.x, actor.y, this.ball.x, this.ball.y);
      if (ballDistance < 138) {
        actor.z = 1; actor.vz = 430; actor.action = 'block'; actor.actionTimer = 0.38;
        actor.cooldown = 0.62;
        if (ballDistance < 78 && Math.random() < 0.27 + Math.min(10, actor.profile.stats.defense + (this.onFireTeam === actor.team ? 2 : 0)) * 0.045) this.blockShot(actor);
        return;
      }
    }
    if (actor.hasBall) {
      const hoop = goalXForTeam(actor.team, this.quarter) < WORLD_WIDTH / 2 ? HOOPS.left : HOOPS.right;
      const basketDistance = distance2D(actor.x, actor.y, hoop.x, hoop.y);
      const fireBonus = this.onFireTeam === actor.team ? 2 : 0;
      const dunkRating = Math.min(10, actor.profile.stats.dunk + fireBonus);
      const dunk = basketDistance < 96 + dunkRating * 5 && dunkRating >= 6;
      const defenders = this.actors.filter((candidate) => candidate.team !== actor.team);
      const contest = defenders.reduce((nearest, defender) => Math.min(nearest, distance2D(actor.x, actor.y, defender.x, defender.y)), 999);
      const threeRating = Math.min(10, actor.profile.stats.threePoint + fireBonus);
      const isThree = basketDistance > 390;
      let chance = dunk
        ? 0.73 + dunkRating * 0.025
        : 0.24 + threeRating * 0.045 - Math.max(0, basketDistance - 250) * 0.00055;
      chance += (actor.stamina - 65) * 0.001;
      if (contest < 90) chance -= (90 - contest) * (dunk ? 0.0016 : 0.0027);
      if (this.onFireTeam === actor.team) chance += 0.10;
      chance += timing === 'green' ? 0.18 : timing === 'orange' ? -0.045 : -0.25;
      chance = clamp(chance, 0.05, dunk ? 0.97 : 0.88);
      const madeAim = Math.random() < chance;
      const previousPossession = this.possession;
      const backboardMiss = !madeAim && Math.random() < 0.28;
      const shotTarget = madeAim ? hoop : backboardMiss ? {
        ...hoop,
        x: hoop.x - hoop.facing * (RIM_MISS_MARGIN + 34 + Math.random() * 25),
        y: hoop.y + (Math.random() - 0.5) * 38
      } : {
        ...hoop,
        y: hoop.y + (Math.random() < 0.5 ? -1 : 1) * (RIM_MISS_MARGIN + Math.random() * 38),
        x: hoop.x + (Math.random() - 0.5) * 22
      };
      shootBall(this.ball, actor, shotTarget, dunk, null, isThree ? 3 : 2);
      if (!madeAim) this.ball.vx += (Math.random() - 0.5) * 12;
      if (this.ball.shotValue === 3 && isThree) this.ball.shotValue = 3;
      this.lastShotTeam = actor.team;
      actor.cooldown = dunk ? 1.0 : 0.82;
      actor.action = dunk ? 'dunk' : 'shoot';
      actor.actionTimer = dunk ? 0.65 : 0.46;
      actor.z = 1;
      actor.vz = dunk ? 390 + dunkRating * 12 : 210;
      actor.stamina = Math.max(0, actor.stamina - (dunk ? 12 : 5));
      if (dunk) {
        this.cameraShake = 0.18;
        this.cameraZoomPulse = Math.max(this.cameraZoomPulse, 0.12);
        this.hitStop = 0.035;
      }
      if (previousPossession !== actor.team) this.possession = actor.team;
      return;
    }

    const shooter = this.actors.find((candidate) => candidate.hasBall && candidate.team !== actor.team);
    if (!shooter) {
      actor.z = 1; actor.vz = 360; actor.action = 'block'; actor.actionTimer = 0.35;
      actor.cooldown = 0.48;
      return;
    }
    const distance = distance2D(actor.x, actor.y, shooter.x, shooter.y);
    if (distance < 115) {
      actor.z = 1; actor.vz = 390; actor.action = 'block'; actor.actionTimer = 0.35;
      actor.cooldown = 0.65;
      if (this.ball.mode === 'shot' && distance2D(actor.x, actor.y, this.ball.x, this.ball.y) < 90 && Math.random() < 0.52 + (this.onFireTeam === actor.team ? 0.08 : 0)) this.blockShot(actor);
    }
  }

  private executeAIAction(actor: Actor, action: 'shoot' | 'pass' | 'steal' | 'block'): void {
    if (action === 'shoot' && actor.hasBall) {
      this.handleShootOrBlock(actor);
      return;
    }
    if (action === 'pass' && actor.hasBall) {
      const teammates = this.actors.filter((candidate) => candidate.team === actor.team);
      const opponents = this.actors.filter((candidate) => candidate.team !== actor.team);
      const target = choosePassTarget(actor, teammates, opponents, goalXForTeam(actor.team, this.quarter));
      if (target && this.ball) {
        const hoopX = goalXForTeam(actor.team, this.quarter);
        const alley = Math.abs(hoopX - target.x) < 220 && target.profile.stats.dunk > 7 && Math.hypot(target.vx, target.vy) > 45;
        passBall(this.ball, actor, target, alley);
        playSfx('pass', 0.65);
      }
      return;
    }
    if (action === 'steal') {
      const carrier = this.actors.find((candidate) => candidate.hasBall && candidate.team !== actor.team);
      if (carrier && distance2D(actor.x, actor.y, carrier.x, carrier.y) < 60) this.handlePassOrSteal(actor);
      return;
    }
    if (action === 'block') {
      actor.z = 1; actor.vz = 370; actor.action = 'block'; actor.actionTimer = 0.38;
      if (this.ball && this.ball.mode === 'shot' && distance2D(actor.x, actor.y, this.ball.x, this.ball.y) < 78 && Math.random() < 0.18 + actor.profile.stats.defense * 0.04) this.blockShot(actor);
    }
  }

  private blockShot(actor: Actor): void {
    if (!this.ball || this.ball.mode !== 'shot') return;
    this.ball.mode = 'loose';
    this.ball.vx = (Math.random() - 0.5) * 270;
    this.ball.vy = (Math.random() - 0.5) * 330;
    this.ball.vz = 260;
    this.ball.age = 0;
    this.ball.targetId = null;
    actor.box.blocks += 1;
    this.announcement = '슛 블록!';
    this.announcementTimer = 0.9;
    this.cameraShake = 0.16;
    this.cameraZoomPulse = Math.max(this.cameraZoomPulse, 0.08);
    this.hitStop = 0.08;
    playSfx('block', 1.2);
    this.emit(this.ball.x, this.ball.y, this.ball.z, '#d6f4ff', 12, 230);
  }

  private handleCatch(actor: Actor, previousMode: string): void {
    if (!this.ball) return;
    const previousTouchTeam = this.ball.lastTouchTeam;
    const passer = this.ball.passerId;
    const wasPassToTarget = previousMode === 'pass' && this.ball.targetId === actor.id;
    const wasAlleyOop = this.ball.isAlleyOop && wasPassToTarget;
    const wasShotRebound = previousMode === 'shot' || (previousMode === 'loose' && this.lastShotTeam !== null);

    if (wasShotRebound) {
      actor.box.rebounds += 1;
      this.shotClock = this.lastShotTeam === actor.team ? 14 : SHOT_CLOCK_SECONDS;
      this.lastShotTeam = null;
    } else if (previousMode === 'pass' && actor.team !== previousTouchTeam) {
      actor.box.steals += 1;
      this.shotClock = SHOT_CLOCK_SECONDS;
      this.fireStreak[previousTouchTeam] = 0;
      if (this.onFireTeam === previousTouchTeam) {
        this.onFireTeam = null;
        this.onFireTimer = 0;
      }
      this.announcement = '패스 차단!';
      this.announcementTimer = 0.9;
      playSfx('steal', 0.9);
      this.emit(actor.x, actor.y, 28, '#ffe36e', 8, 155);
    } else if (previousMode === 'loose' && actor.team !== this.possession) {
      this.shotClock = SHOT_CLOCK_SECONDS;
    }

    if (passer && wasPassToTarget) {
      this.assistLinks[actor.id] = { passerId: passer, time: this.gameTime };
    }
    attachBall(this.ball, actor);
    this.possession = actor.team;
    this.ball.lastTouchTeam = actor.team;
    if (actor.team === 0) this.controlledId = actor.id;
    if (wasAlleyOop) {
      const hoop = goalXForTeam(actor.team, this.quarter) < WORLD_WIDTH / 2 ? HOOPS.left : HOOPS.right;
      actor.action = 'dunk';
      actor.actionTimer = 0.62;
      actor.z = 1;
      actor.vz = 390 + actor.profile.stats.dunk * 12;
      shootBall(this.ball, actor, hoop, true, passer);
      this.ball.vy += (Math.random() - 0.5) * 8;
      actor.cooldown = 0.95;
      this.announcement = '앨리웁!';
      this.announcementTimer = 1.0;
      this.cameraShake = 0.12;
      playSfx('dunk', 0.8);
      return;
    }
    if (previousMode === 'pass') {
      playSfx('pass', 0.4);
    }
  }

  private handleScore(): void {
    if (!this.ball || this.ball.shotTeam === null) return;
    const team = this.ball.shotTeam;
    const shooter = this.actors.find((actor) => actor.id === this.ball!.shooterId);
    const passer = this.ball.passerId;
    const value = this.ball.shotValue;
    this.score[team] += value;
    if (shooter) shooter.box.points += value;
    const assistLink = shooter ? this.assistLinks[shooter.id] : undefined;
    if (assistLink && this.gameTime - assistLink.time < 8) {
      const assister = this.actors.find((actor) => actor.id === assistLink.passerId);
      if (assister) assister.box.assists += 1;
    }
    if (shooter) delete this.assistLinks[shooter.id];
    this.recentScore = value;
    this.fireStreak[team] += 1;
    this.fireStreak[(1 - team) as TeamId] = 0;
    if (this.fireStreak[team] >= 3) {
      this.onFireTeam = team;
      this.onFireTimer = 12;
      this.announcement = '🔥 불타오른다! 🔥';
      this.announcementTimer = 1.6;
      this.emit(this.ball.x, this.ball.y, 30, '#ff6c43', 28, 280);
      this.emit(this.ball.x, this.ball.y, 20, '#ffc34f', 20, 240);
    } else {
      if (this.onFireTeam !== null && this.onFireTeam !== team) {
        this.onFireTeam = null;
        this.onFireTimer = 0;
      }
      this.announcement = (value === 3 ? '장거리 3점슛! +' : (this.ball.isDunk ? '파워 덩크! +' : '득점! +')) + value;
      this.announcementTimer = 1.15;
    }
    this.scoreFlash = 0.42;
    this.cameraShake = this.ball.isDunk ? 0.28 : 0.12;
    this.cameraZoomPulse = Math.max(this.cameraZoomPulse, this.ball.isDunk ? 0.16 : value === 3 ? 0.1 : 0.06);
    this.hitStop = this.ball.isDunk ? 0.08 : 0.035;
    this.emit(this.ball.x, this.ball.y, 42, '#fff1b6', 20, 220);
    this.emit(this.ball.x, this.ball.y, 24, '#ff9b55', 14, 150);
    playSfx(this.ball.isDunk ? 'dunk' : value === 3 ? 'score' : 'swish', value === 3 ? 1.25 : 1);
    const nextTeam = (1 - team) as TeamId;
    this.startInbound(nextTeam);
  }

  private startInbound(team: TeamId): void {
    if (!this.ball) return;
    releaseOwner(this.ball, this.actors);
    this.lastShotTeam = null;
    this.possession = team;
    this.shotClock = SHOT_CLOCK_SECONDS;
    this.setFormation(team);
    const receiver = this.actors.find((actor) => actor.team === team)!;
    const attackRight = goalXForTeam(team, this.quarter) > WORLD_WIDTH / 2;
    const baselineX = attackRight ? 34 : WORLD_WIDTH - 34;
    receiver.x = baselineX;
    receiver.y = 300;
    receiver.action = 'pass';
    receiver.actionTimer = 0.7;
    this.ball.x = baselineX;
    this.ball.y = 300;
    this.ball.z = 20;
    this.ball.vx = 0; this.ball.vy = 0; this.ball.vz = 0;
    this.ball.mode = 'inbound';
    this.ball.ownerId = null;
    this.ball.targetId = receiver.id;
    this.ball.targetX = null; this.ball.targetY = null;
    this.ball.shooterId = null;
    this.ball.shotTeam = null;
    this.ball.passerId = null;
    this.ball.lastTouchTeam = team;
    this.ball.age = 0;
    this.ball.isDunk = false;
    this.ball.isAlleyOop = false;
    this.inboundActorId = receiver.id;
    if (team === 0) this.controlledId = receiver.id;
    this.inboundTimer = 0.72;
  }

  private finishQuarter(): void {
    if (!this.pendingQuarterEnd) return;
    this.pendingQuarterEnd = false;
    if (this.quarter === 1) {
      this.quarter = 2;
      this.timeLeft = QUARTER_SECONDS;
      this.announcement = '2쿼터 시작 — 코트 교대';
      this.announcementTimer = 1.8;
      this.startInbound((1 - this.possession) as TeamId);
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
    this.announcement = this.result.winner === 'draw' ? '경기 종료 — 무승부' : this.result.winner === 0 ? '경기 종료 — 승리!' : '경기 종료 — 패배';
    this.announcementTimer = 3;
  }

  private emit(x: number, y: number, z: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = speed * (0.25 + Math.random() * 0.85);
      const life = 0.3 + Math.random() * 0.62;
      this.particles.push({
        x, y, z,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity * 0.68,
        vz: 60 + Math.random() * speed * 0.6,
        life, maxLife: life, size: 2 + Math.random() * 4,
        color, square: Math.random() > 0.34
      });
    }
    if (this.particles.length > 320) this.particles.splice(0, this.particles.length - 320);
  }

  private updateParticles(dt: number): void {
    for (const particle of this.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.z += particle.vz * dt;
      particle.vz -= 440 * dt;
      particle.vx *= Math.pow(0.91, dt * 60);
      particle.vy *= Math.pow(0.91, dt * 60);
      particle.life -= dt;
    }
    this.particles = this.particles.filter((particle) => particle.life > 0);
  }
}
