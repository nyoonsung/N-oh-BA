import { gameRandom } from './random';
import {
  BACKBOARD_HALF_WIDTH, BACKBOARD_OFFSET, BACKBOARD_Z_MAX, BACKBOARD_Z_MIN, BALL_RADIUS, COURT_SCREEN_WIDTH, GRAVITY, HOOPS,
  PLAYER_RADIUS, RIM_RADIUS, RIM_TUBE, WORLD_HEIGHT, WORLD_WIDTH, Z_SCALE, clamp, distance2D, type TeamId
} from './constants';
import type { PlayerProfile } from './players';
import type { DunkStyle } from './dunking';
import { getDunkAnimationFrame } from './dunking';
import { getDunkBallHandOffset, getShotBallHandOffset, type SpriteView } from './pixel-sprite';
import { PUMP_FAKE_STEP_LENGTH } from './pump-fake';
import { getShotMechanics, getShotProgress, getShotSpriteFrame } from './shooting';

// Static court geometry: do not allocate a hoop array inside the ball substep loop.
const PHYSICS_HOOPS = [HOOPS.left, HOOPS.right] as const;

// Sprint lasts substantially longer; ordinary movement is intentionally light.
export const STAMINA_TURBO_DRAIN_PER_SECOND = 12;
export const STAMINA_NORMAL_MOVE_DRAIN_PER_SECOND = 1;
export const STAMINA_IDLE_RECOVERY_PER_SECOND = 18;
export const STAMINA_TURBO_MINIMUM = 10;

interface MovementProfileCache {
  bodyMass: number;
  collisionMass: number;
  stride: number;
  massSpeed: number;
  maxSpeedBase: number;
  accelRate: number;
  brakeRate: number;
}

const movementProfileCache = new WeakMap<PlayerProfile, MovementProfileCache>();

function getMovementProfile(profile: PlayerProfile): MovementProfileCache {
  const cached = movementProfileCache.get(profile);
  if (cached) return cached;
  const height = clamp(profile.appearance.heightScale, 0.88, 1.3);
  const width = clamp(profile.appearance.bodyWidth, 0.86, 1.4);
  const bodyMass = clamp(height * width * width, 0.76, 1.48);
  const agility = clamp(profile.stats.speed / 10, 0.3, 1);
  const result: MovementProfileCache = {
    bodyMass,
    collisionMass: clamp(profile.appearance.heightScale * profile.appearance.bodyWidth ** 2, 0.76, 1.48),
    stride: clamp(0.97 + (height - 1) * 0.16, 0.94, 1.04),
    massSpeed: clamp(1.04 - (bodyMass - 1) * 0.12, 0.91, 1.08),
    maxSpeedBase: 150 + profile.stats.speed * 15,
    accelRate: (1050 + agility * 280) / Math.pow(bodyMass, 0.72),
    brakeRate: (1450 + agility * 420) / Math.pow(bodyMass, 0.38)
  };
  movementProfileCache.set(profile, result);
  return result;
}

export function getShotStaminaCost(kind: 'jumper' | 'layup' | 'dunk'): number {
  return kind === 'dunk' ? 10 : kind === 'layup' ? 6 : 4;
}

export interface BoxScore {
  points: number;
  rebounds: number;
  assists: number;
  steals: number;
  blocks: number;
}

export type ActorAction = 'idle' | 'run' | 'dribble' | 'shoot' | 'dunk' | 'jump' | 'block' | 'pass';

export interface ShotPlan {
  kind: 'jumper' | 'layup' | 'dunk';
  elapsed: number;
  dunkStyle: DunkStyle | null;
  /** Seconds until the ball leaves the hands (jumpers / layups). */
  releaseAt: number;
  /** Player-controlled release: wait for the button instead of releaseAt. */
  manual: boolean;
  chanceBase: number;
  value: 2 | 3;
  hoopX: number;
  /** Dunk travel. */
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
}

export interface Actor {
  id: string;
  profile: PlayerProfile;
  team: TeamId;
  index: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  stamina: number;
  hasBall: boolean;
  /** The dribble has been gathered by a pump fake; no new dribble is allowed. */
  dribbleGathered: boolean;
  shootInputPending: boolean;
  shootInputElapsed: number;
  pumpFakeTimer: number;
  pumpFakeSucceeded: boolean;
  pumpFakeStepsRemaining: number;
  pumpFakeStepDistanceRemaining: number;
  pumpFakeOriginX: number;
  pumpFakeOriginY: number;
  pumpFakeBlockShield: number;
  pumpFakeStealShield: number;
  facing: 1 | -1;
  view: SpriteView;
  viewHold: number;
  animTime: number;
  dribblePhase: number;
  action: ActorAction;
  actionTimer: number;
  cooldown: number;
  aiTimer: number;
  aiTargetX: number;
  aiTargetY: number;
  aiMode: string;
  shot: ShotPlan | null;
  dunkStyle: DunkStyle | null;
  lastDunkStyle: DunkStyle | null;
  stunned: number;
  box: BoxScore;
}

export type BallMode = 'held' | 'pass' | 'shot' | 'loose' | 'inbound' | 'dead';

export interface Ball {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  mode: BallMode;
  ownerId: string | null;
  shooterId: string | null;
  passerId: string | null;
  targetId: string | null;
  targetX: number | null;
  targetY: number | null;
  shotTeam: TeamId | null;
  shotValue: 2 | 3;
  isDunk: boolean;
  isAlleyOop: boolean;
  age: number;
  lastTouchTeam: TeamId;
  trailTimer: number;
  rimHits: number;
  scoredHoop: number | null;
  /** Planned flight time of the current pass. */
  passTime: number;
  /** How strongly a pass steers toward its receiver (0 = plain arc). */
  homing: number;
}

export interface BallEvents {
  scored: boolean;
  rim: boolean;
  board: boolean;
  caught: Actor | null;
  ground: boolean;
  out: boolean;
}

export function createActor(profile: PlayerProfile, team: TeamId, index: number, x: number, y: number): Actor {
  return {
    id: profile.id + '-team' + team,
    profile, team, index, x, y, z: 0, vx: 0, vy: 0, vz: 0,
    stamina: 100, hasBall: false, dribbleGathered: false, shootInputPending: false, shootInputElapsed: 0,
    pumpFakeTimer: 0, pumpFakeSucceeded: false, pumpFakeStepsRemaining: 0, pumpFakeStepDistanceRemaining: 0,
    pumpFakeOriginX: x, pumpFakeOriginY: y, pumpFakeBlockShield: 0, pumpFakeStealShield: 0,
    facing: team === 0 ? 1 : -1, view: 'side', viewHold: 0,
    animTime: gameRandom() * 5, dribblePhase: 0, action: 'idle', actionTimer: 0, cooldown: 0, aiTimer: gameRandom() * 0.3,
    aiTargetX: x, aiTargetY: y, aiMode: '', shot: null, dunkStyle: null, lastDunkStyle: null, stunned: 0,
    box: { points: 0, rebounds: 0, assists: 0, steals: 0, blocks: 0 }
  };
}

export function createBall(owner: Actor): Ball {
  owner.hasBall = true;
  return {
    x: owner.x, y: owner.y, z: 26, vx: 0, vy: 0, vz: 0, spin: 0,
    mode: 'held', ownerId: owner.id, shooterId: null, passerId: null, targetId: null,
    targetX: null, targetY: null, shotTeam: null, shotValue: 2, isDunk: false, isAlleyOop: false,
    age: 0, lastTouchTeam: owner.team, trailTimer: 0, rimHits: 0, scoredHoop: null, passTime: 0, homing: 0
  };
}

export function releaseOwner(ball: Ball, actors: Actor[]): void {
  if (ball.ownerId) {
    const old = actors.find((actor) => actor.id === ball.ownerId);
    if (old) {
      old.hasBall = false;
      old.dribbleGathered = false;
      old.shootInputPending = false;
      old.shootInputElapsed = 0;
      old.pumpFakeTimer = 0;
      old.pumpFakeSucceeded = false;
      old.pumpFakeStepsRemaining = 0;
      old.pumpFakeStepDistanceRemaining = 0;
      old.pumpFakeBlockShield = 0;
      old.pumpFakeStealShield = 0;
    }
  }
  ball.ownerId = null;
}

export function attachBall(ball: Ball, actor: Actor): void {
  actor.hasBall = true;
  ball.ownerId = actor.id;
  ball.mode = 'held';
  ball.vx = 0; ball.vy = 0; ball.vz = 0;
  ball.targetId = null;
  ball.targetX = null;
  ball.targetY = null;
  ball.age = 0;
  ball.rimHits = 0;
  ball.scoredHoop = null;
  actor.dribblePhase = 0;
  actor.dribbleGathered = false;
  actor.shootInputPending = false;
  actor.shootInputElapsed = 0;
  actor.pumpFakeTimer = 0;
  actor.pumpFakeSucceeded = false;
  actor.pumpFakeStepsRemaining = 0;
  actor.pumpFakeStepDistanceRemaining = 0;
  actor.pumpFakeBlockShield = 0;
  actor.pumpFakeStealShield = 0;
  updateHeldBall(ball, actor);
}

/** World offsets that keep a carried ball glued to the sprite's hand. */
const X_PER_PX = WORLD_WIDTH / COURT_SCREEN_WIDTH;
const Z_PER_PX = 1 / Z_SCALE;

export function updateHeldBall(ball: Ball, owner: Actor): void {
  const side = owner.view === 'side';
  const dir = side ? owner.facing : 1;
  if (owner.shot) {
    if (owner.shot.kind === 'dunk') {
      const frame = getDunkAnimationFrame(owner.shot.elapsed, owner.shot.releaseAt);
      const hand = getDunkBallHandOffset(owner.profile, owner.view, frame, owner.shot.dunkStyle);
      const handX = side ? hand.x * dir : hand.x;
      ball.x = owner.x + handX * X_PER_PX;
      ball.y = owner.y + (owner.view === 'back' ? -2 : 2);
      ball.z = owner.z + hand.y * Z_PER_PX;
    } else {
      const mechanics = getShotMechanics(owner.profile);
      const progress = getShotProgress(owner.shot.elapsed, owner.shot.releaseAt, mechanics.meterCenter);
      const frame = getShotSpriteFrame(progress);
      const hand = getShotBallHandOffset(owner.profile, owner.view, frame);
      const handX = side ? hand.x * dir : hand.x;
      ball.x = owner.x + handX * X_PER_PX;
      ball.y = owner.y + (owner.view === 'back' ? -2 : 2);
      ball.z = owner.z + hand.y * Z_PER_PX;
    }
  } else if (owner.dribbleGathered) {
    if (owner.pumpFakeTimer > 0) {
      const hand = getShotBallHandOffset(owner.profile, owner.view, getShotSpriteFrame(1));
      const handX = side ? hand.x * dir : hand.x;
      ball.x = owner.x + handX * X_PER_PX;
      ball.y = owner.y + (owner.view === 'back' ? -2 : 2);
      ball.z = owner.z + hand.y * Z_PER_PX;
    } else {
      const handX = (side ? 12 : 13) * X_PER_PX;
      ball.x = owner.x + dir * handX;
      ball.y = owner.y + (owner.view === 'back' ? -3 : 3);
      ball.z = owner.z + BALL_RADIUS + 15 * Z_PER_PX;
    }
  } else {
    const handX = (side ? 10 : 13) * X_PER_PX;
    const handZ = 21 * Z_PER_PX;
    const bounce = Math.abs(Math.cos(owner.dribblePhase));
    ball.x = owner.x + dir * handX;
    ball.y = owner.y + (owner.view === 'back' ? -3 : 3);
    ball.z = owner.z + BALL_RADIUS + (handZ - BALL_RADIUS) * bounce;
  }
  ball.vx = owner.vx;
  ball.vy = owner.vy;
}

export function solveArc(startX: number, startY: number, startZ: number, targetX: number, targetY: number, targetZ: number, travelTime: number): { vx: number; vy: number; vz: number } {
  const t = Math.max(0.12, travelTime);
  return {
    vx: (targetX - startX) / t,
    vy: (targetY - startY) / t,
    vz: (targetZ - startZ + 0.5 * GRAVITY * t * t) / t
  };
}

/** Launches the ball from the shooter's hands toward an aim point at rim height. */
export function launchShot(ball: Ball, actor: Actor, aimX: number, aimY: number, aimZ: number, value: 2 | 3, layup: boolean): void {
  const startX = ball.x;
  const startY = ball.y;
  const startZ = ball.z;
  const dist = Math.hypot(aimX - startX, aimY - startY);
  const time = layup ? clamp(0.42 + dist / 900, 0.42, 0.6) : clamp(0.78 + dist / 1100, 0.85, 1.28);
  const v = solveArc(startX, startY, startZ, aimX, aimY, aimZ, time);
  ball.vx = v.vx; ball.vy = v.vy; ball.vz = v.vz;
  ball.mode = 'shot';
  ball.ownerId = null;
  actor.hasBall = false;
  actor.dribbleGathered = false;
  actor.shootInputPending = false;
  actor.shootInputElapsed = 0;
  actor.pumpFakeTimer = 0;
  actor.pumpFakeSucceeded = false;
  actor.pumpFakeStepsRemaining = 0;
  actor.pumpFakeStepDistanceRemaining = 0;
  ball.shooterId = actor.id;
  ball.targetId = null;
  ball.targetX = aimX;
  ball.targetY = aimY;
  ball.shotTeam = actor.team;
  ball.shotValue = value;
  ball.isDunk = false;
  ball.age = 0;
  ball.rimHits = 0;
  ball.scoredHoop = null;
  ball.lastTouchTeam = actor.team;
  ball.spin = -8 * Math.sign(v.vx || 1);
}

export function passBall(ball: Ball, from: Actor, target: Actor, alleyOop = false, lead = 0.0, lob = false, homing = 0): void {
  const startZ = alleyOop ? 70 : lob ? 44 : 36;
  const targetZ = alleyOop ? 96 : lob ? 40 : 28;
  const dist = distance2D(from.x, from.y, target.x, target.y);
  const travelTime = lob ? Math.max(0.62, dist / 460) : Math.max(0.2, dist / (alleyOop ? 560 : 820));
  // Homing passes chase the receiver themselves, so they aim at where the receiver is now.
  const leadTime = homing > 0 ? 0 : Math.min(0.35, lead || travelTime);
  const tx = clamp(target.x + target.vx * leadTime * 0.85, 30, WORLD_WIDTH - 30);
  const ty = clamp(target.y + target.vy * leadTime * 0.85, 40, WORLD_HEIGHT - 40);
  const sx = from.x + from.facing * 10;
  const velocity = solveArc(sx, from.y, startZ, tx, ty, targetZ, travelTime);
  from.hasBall = false;
  from.dribbleGathered = false;
  from.shootInputPending = false;
  from.shootInputElapsed = 0;
  from.pumpFakeTimer = 0;
  from.pumpFakeSucceeded = false;
  from.pumpFakeStepsRemaining = 0;
  from.pumpFakeStepDistanceRemaining = 0;
  from.pumpFakeBlockShield = 0;
  from.pumpFakeStealShield = 0;
  from.action = 'pass';
  from.actionTimer = 0.22;
  ball.x = sx;
  ball.y = from.y;
  ball.z = startZ;
  ball.vx = velocity.vx; ball.vy = velocity.vy; ball.vz = velocity.vz;
  ball.mode = 'pass';
  ball.ownerId = null;
  ball.shooterId = null;
  ball.passerId = from.id;
  ball.targetId = target.id;
  ball.targetX = tx;
  ball.targetY = ty;
  ball.shotTeam = null;
  ball.isDunk = false;
  ball.isAlleyOop = alleyOop;
  ball.age = 0;
  ball.rimHits = 0;
  ball.lastTouchTeam = from.team;
  ball.spin = 6;
  ball.passTime = travelTime;
  ball.homing = homing;
}

export function makeLooseBall(ball: Ball, vx: number, vy: number, vz = 180): void {
  ball.mode = 'loose';
  ball.ownerId = null;
  ball.targetId = null;
  ball.vx = vx; ball.vy = vy; ball.vz = vz;
  ball.z = Math.max(BALL_RADIUS + 4, ball.z);
  ball.age = 0;
}

function collideRim(ball: Ball, hoop: { x: number; y: number; z: number }, events: BallEvents): void {
  const hx = ball.x - hoop.x;
  const hy = ball.y - hoop.y;
  const hd = Math.hypot(hx, hy);
  if (Math.abs(ball.z - hoop.z) > BALL_RADIUS + RIM_TUBE + 2 || hd > RIM_RADIUS + BALL_RADIUS + 4) return;
  const ux = hd > 0.001 ? hx / hd : 1;
  const uy = hd > 0.001 ? hy / hd : 0;
  const qx = hoop.x + ux * RIM_RADIUS;
  const qy = hoop.y + uy * RIM_RADIUS;
  const dx = ball.x - qx, dy = ball.y - qy, dz = ball.z - hoop.z;
  const d = Math.hypot(dx, dy, dz);
  const minD = BALL_RADIUS + RIM_TUBE;
  if (d >= minD || d < 0.0001) return;
  const nx = dx / d, ny = dy / d, nz = dz / d;
  const push = minD - d;
  ball.x += nx * push; ball.y += ny * push; ball.z += nz * push;
  const vn = ball.vx * nx + ball.vy * ny + ball.vz * nz;
  if (vn < 0) {
    const restitution = 0.5;
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
    ball.vz -= (1 + restitution) * vn * nz;
    ball.vx *= 0.9; ball.vy *= 0.9;
    if (-vn > 60) { events.rim = true; ball.rimHits += 1; }
  }
}

function collideBackboard(ball: Ball, hoop: { x: number; y: number; facing: number }, previousX: number, events: BallEvents): void {
  const boardX = hoop.x - hoop.facing * BACKBOARD_OFFSET;
  if (Math.abs(ball.y - hoop.y) > BACKBOARD_HALF_WIDTH + BALL_RADIUS * 0.5) return;
  if (ball.z < BACKBOARD_Z_MIN - BALL_RADIUS * 0.5 || ball.z > BACKBOARD_Z_MAX + BALL_RADIUS * 0.5) return;
  // Court-side face of the board.
  const faceX = boardX + hoop.facing * BALL_RADIUS;
  const before = (previousX - faceX) * hoop.facing;
  const after = (ball.x - faceX) * hoop.facing;
  if (before >= -2 && after < 0) {
    ball.x = faceX;
    if (ball.vx * hoop.facing < 0) {
      ball.vx = -ball.vx * 0.58;
      ball.vy *= 0.85;
      ball.vz *= 0.85;
      events.board = true;
    }
  }
}

export function stepBall(
  ball: Ball,
  actors: Actor[],
  dt: number,
  actorIndex?: ReadonlyMap<string, Actor>,
  reusableEvents?: BallEvents
): BallEvents {
  const events = reusableEvents ?? { scored: false, rim: false, board: false, caught: null, ground: false, out: false };
  events.scored = false;
  events.rim = false;
  events.board = false;
  events.caught = null;
  events.ground = false;
  events.out = false;
  if (ball.mode === 'held' || ball.mode === 'inbound') return events;

  ball.age += dt;
  ball.trailTimer += dt;
  const substeps = 4;
  const h = dt / substeps;
  for (let s = 0; s < substeps; s += 1) {
    const previousX = ball.x;
    const previousZ = ball.z;
    ball.x += ball.vx * h;
    ball.y += ball.vy * h;
    ball.z += ball.vz * h - 0.5 * GRAVITY * h * h;
    ball.vz -= GRAVITY * h;

    for (const hoop of PHYSICS_HOOPS) {
      if (Math.abs(ball.x - hoop.x) > 80) continue;
      collideBackboard(ball, hoop, previousX, events);
      collideRim(ball, hoop, events);
      // A make: the ball's center drops through the ring plane inside the rim.
      if (previousZ >= hoop.z && ball.z < hoop.z && ball.vz < 0 && ball.scoredHoop === null) {
        const d = Math.hypot(ball.x - hoop.x, ball.y - hoop.y);
        if (d < RIM_RADIUS - 2.5) {
          ball.scoredHoop = hoop.x;
          if (ball.mode === 'shot' || (ball.mode === 'loose' && ball.shotTeam !== null)) events.scored = true;
          // The net catches the ball and drops it straight down.
          ball.vx *= 0.25; ball.vy *= 0.25; ball.vz = Math.min(ball.vz, -120);
        }
      }
    }

    if (ball.z <= BALL_RADIUS) {
      ball.z = BALL_RADIUS;
      if (ball.vz < -45) {
        ball.vz = -ball.vz * 0.64;
        ball.vx *= 0.8;
        ball.vy *= 0.8;
        events.ground = true;
      } else {
        ball.vz = 0;
        ball.vx *= Math.pow(0.12, h);
        ball.vy *= Math.pow(0.12, h);
      }
    }
  }
  ball.spin *= Math.pow(0.6, dt);

  if (ball.mode === 'shot' && (events.rim || events.board || events.ground || ball.age > 2.2)) {
    if (!events.scored) ball.mode = events.ground || ball.age > 2.2 ? 'loose' : ball.mode;
  }
  if (ball.mode === 'shot' && ball.z < 60 && ball.vz < 0 && !events.scored) ball.mode = 'loose';

  const passTargetId = ball.targetId;
  const passTarget = ball.mode === 'pass' && passTargetId
    ? actorIndex?.get(passTargetId) ?? actors.find((actor) => actor.id === passTargetId)
    : undefined;

  if (ball.mode === 'pass' && ball.homing > 0) {
    const target = passTarget;
    if (target) {
      // Steer the flight toward the receiver's current spot so it arrives on time.
      const remain = Math.max(0.12, ball.passTime - ball.age);
      let dvx = (target.x - ball.x) / remain;
      let dvy = (target.y - ball.y) / remain;
      const sp = Math.hypot(dvx, dvy);
      if (sp > 900) { dvx *= 900 / sp; dvy *= 900 / sp; }
      const k = Math.min(1, ball.homing * dt);
      ball.vx += (dvx - ball.vx) * k;
      ball.vy += (dvy - ball.vy) * k;
      ball.targetX = target.x;
      ball.targetY = target.y;
      // Keep the ball catchable instead of letting it hit the floor short of the receiver.
      const targetDx = ball.x - target.x;
      const targetDy = ball.y - target.y;
      if (ball.z < 26 && targetDx * targetDx + targetDy * targetDy > 24 * 24 && ball.age < ball.passTime + 0.5) {
        ball.z = 26;
        ball.vz = Math.max(0, ball.vz);
      }
    }
  }

  if (ball.mode === 'pass') {
    const target = passTarget;
    const catchRadius = ball.homing > 0 ? 36 : 28;
    const timeout = Math.max(1.6, ball.passTime + (ball.homing > 0 ? 0.7 : 0.25));
    let interceptor: Actor | null = null;
    let bestDistanceSquared = Infinity;
    for (const actor of actors) {
      if (actor.team === ball.lastTouchTeam || actor.stunned > 0) continue;
      const reachZ = actor.z + 60 + actor.profile.appearance.heightScale * 6;
      const radius = 8 + actor.profile.stats.defense * 0.55;
      const dx = ball.x - actor.x;
      const dy = ball.y - actor.y;
      const distanceSquared = dx * dx + dy * dy;
      if (distanceSquared < radius * radius && distanceSquared < bestDistanceSquared && ball.z < reachZ && ball.age > 0.1) {
        bestDistanceSquared = distanceSquared;
        interceptor = actor;
      }
    }
    if (interceptor) {
      events.caught = interceptor;
    } else if (target && (ball.x - target.x) ** 2 + (ball.y - target.y) ** 2 < catchRadius * catchRadius && ball.z < target.z + 84 && ball.age > 0.06) {
      events.caught = target;
    } else if (ball.age > timeout || (ball.z <= BALL_RADIUS + 1 && ball.age > 0.3)) {
      ball.mode = 'loose';
      ball.targetId = null;
    }
  }

  if (ball.mode === 'loose') {
    let nearest: Actor | null = null;
    let bestScore = Infinity;
    for (const actor of actors) {
      if (actor.stunned > 0 || actor.shot) continue;
      const dx = ball.x - actor.x;
      const dy = ball.y - actor.y;
      const distanceSquared = dx * dx + dy * dy;
      const reachZ = actor.z + 58 + actor.profile.appearance.heightScale * 8;
      const reach = 18 + actor.profile.appearance.heightScale * 5;
      if (distanceSquared < reach * reach && ball.z < reachZ && ball.age > 0.12) {
        const d = Math.sqrt(distanceSquared);
        const score = d - actor.profile.stats.defense * 0.6 - actor.z * 0.08;
        if (score < bestScore) { bestScore = score; nearest = actor; }
      }
    }
    if (nearest) events.caught = nearest;
  }

  if (ball.mode !== 'shot' && ball.z < 40 && (ball.x < -6 || ball.x > WORLD_WIDTH + 6 || ball.y < -6 || ball.y > WORLD_HEIGHT + 6)) {
    events.out = true;
  }
  return events;
}

export function moveActor(actor: Actor, moveX: number, moveY: number, dt: number, turbo: boolean, onFire = false, movementMultiplier = 1): void {
  const startX = actor.x;
  const startY = actor.y;
  const profile = getMovementProfile(actor.profile);
  const slowFactor = clamp(movementMultiplier, 0, 1);
  const carryPenalty = actor.hasBall ? 0.93 : 1;

  // Appearance and rating-derived movement coefficients are immutable for a match.
  // Cache them once per roster profile instead of recalculating powers every tick.
  // Fatigue gradually reduces top speed instead of applying one abrupt low-stamina penalty.
  const staminaRatio = clamp(actor.stamina / 100, 0, 1);
  const fatigueScale = 0.84 + staminaRatio * 0.16;
  const usingTurbo = turbo && actor.stamina >= STAMINA_TURBO_MINIMUM;
  const maxSpeed = profile.maxSpeedBase * profile.stride * profile.massSpeed
    * (onFire ? 1.1 : 1) * (usingTurbo ? 1.36 : 1) * slowFactor * carryPenalty * fatigueScale;
  let dx = moveX;
  let dy = moveY;
  const magnitude = Math.hypot(dx, dy);
  if (magnitude > 1) { dx /= magnitude; dy /= magnitude; }
  const grounded = actor.z <= 0;
  if (grounded && actor.stunned <= 0) {
    const targetVX = dx * maxSpeed;
    const targetVY = dy * maxSpeed * 0.92;
    // Agile guards accelerate and cut sharply; tall/heavy builds need more time to redirect.
    const accelRate = profile.accelRate;
    const brakeRate = profile.brakeRate;
    const stepX = targetVX - actor.vx;
    const stepY = targetVY - actor.vy;
    const len = Math.hypot(stepX, stepY);
    const reversing = actor.vx * targetVX + actor.vy * targetVY < 0 || magnitude < 0.05;
    const limit = (reversing ? brakeRate : accelRate) * dt;
    if (len > limit) {
      actor.vx += stepX / len * limit;
      actor.vy += stepY / len * limit;
    } else {
      actor.vx = targetVX;
      actor.vy = targetVY;
    }
  } else if (grounded) {
    actor.vx *= Math.pow(0.02, dt);
    actor.vy *= Math.pow(0.02, dt);
  }
  actor.x = clamp(actor.x + actor.vx * dt, 10, WORLD_WIDTH - 10);
  actor.y = clamp(actor.y + actor.vy * dt, 12, WORLD_HEIGHT - 12);
  // Keep the gathered two-step movement in shared physics so server simulation
  // and the PVP client's local movement prediction use the exact same limit.
  if (actor.dribbleGathered) {
    const movedX = actor.x - startX;
    const movedY = actor.y - startY;
    const movedDistance = Math.hypot(movedX, movedY);
    const allowedDistance = Math.min(movedDistance, actor.pumpFakeStepDistanceRemaining);
    if (movedDistance > allowedDistance && movedDistance > 0) {
      const ratio = allowedDistance / movedDistance;
      actor.x = startX + movedX * ratio;
      actor.y = startY + movedY * ratio;
    }
    actor.pumpFakeStepDistanceRemaining = Math.max(0, actor.pumpFakeStepDistanceRemaining - allowedDistance);
    actor.pumpFakeStepsRemaining = Math.min(2, Math.ceil(actor.pumpFakeStepDistanceRemaining / PUMP_FAKE_STEP_LENGTH - 1e-8));
    const fromOriginX = actor.x - actor.pumpFakeOriginX;
    const fromOriginY = actor.y - actor.pumpFakeOriginY;
    const radius = Math.hypot(fromOriginX, fromOriginY);
    const maximumRadius = PUMP_FAKE_STEP_LENGTH * 2;
    if (radius > maximumRadius && radius > 0) {
      const ratio = maximumRadius / radius;
      actor.x = actor.pumpFakeOriginX + fromOriginX * ratio;
      actor.y = actor.pumpFakeOriginY + fromOriginY * ratio;
    }
    if (actor.pumpFakeStepDistanceRemaining <= 1e-6) {
      actor.pumpFakeStepDistanceRemaining = 0;
      actor.pumpFakeStepsRemaining = 0;
      actor.vx = 0;
      actor.vy = 0;
    }
  }
  const speed = Math.hypot(actor.vx, actor.vy);
  actor.animTime += dt * (speed > 20 ? clamp(speed / 220, 0.7, 1.5) : 1);
  if (actor.hasBall && !actor.dribbleGathered) actor.dribblePhase += dt * (speed > 40 ? 9.5 : 7.2);
  const moving = speed > 22;
  if (actor.z > 0 || actor.vz > 0) {
    actor.z += actor.vz * dt - 0.5 * GRAVITY * dt * dt;
    actor.vz -= GRAVITY * dt;
    if (actor.z <= 0) {
      actor.z = 0; actor.vz = 0;
      if (actor.action === 'jump' || actor.action === 'block') { actor.action = 'idle'; actor.actionTimer = 0; }
    }
  } else if (actor.action !== 'shoot' && actor.action !== 'dunk' && actor.action !== 'pass') {
    actor.action = moving ? (actor.hasBall ? 'dribble' : 'run') : 'idle';
  }
  actor.cooldown = Math.max(0, actor.cooldown - dt);
  actor.stunned = Math.max(0, actor.stunned - dt);
  actor.actionTimer = Math.max(0, actor.actionTimer - dt);
  const actionInProgress = actor.action === 'shoot' || actor.action === 'dunk' || actor.action === 'pass'
    || actor.action === 'block' || actor.action === 'jump';
  if (actor.actionTimer === 0 && !actor.shot && actor.z <= 0 && actionInProgress) {
    const completedDunk = actor.action === 'dunk';
    actor.action = moving ? 'run' : 'idle';
    if (completedDunk) actor.dunkStyle = null;
  }
  // Sprinting is expensive, ordinary running still costs a little, and only a grounded
  // player outside a shot/action animation can recover stamina.
  const actionStillInProgress = actor.action === 'shoot' || actor.action === 'dunk' || actor.action === 'pass'
    || actor.action === 'block' || actor.action === 'jump';
  const canRecover = !actor.shot && actor.z <= 0 && !actionStillInProgress;
  // Keep the established stamina economy identical; body mass changes handling,
  // while endurance remains governed by the shared sprint/movement rules.
  const drain = usingTurbo && moving ? -STAMINA_TURBO_DRAIN_PER_SECOND
    : moving ? -STAMINA_NORMAL_MOVE_DRAIN_PER_SECOND
    : canRecover ? STAMINA_IDLE_RECOVERY_PER_SECOND : 0;
  actor.stamina = clamp(actor.stamina + drain * dt, 0, 100);
}

/** Keeps players from stacking on top of each other. */
export function separateActors(actors: Actor[]): void {
  for (let i = 0; i < actors.length; i += 1) {
    for (let j = i + 1; j < actors.length; j += 1) {
      const a = actors[i], b = actors[j];
      if (a.z > 30 || b.z > 30) continue;
      const dx = b.x - a.x;
      const dy = (b.y - a.y) * 1.25;
      const distanceSquared = dx * dx + dy * dy;
      const min = PLAYER_RADIUS * 2 * (0.5 * (a.profile.appearance.bodyWidth + b.profile.appearance.bodyWidth)) * 0.92;
      // Most player pairs are far apart; reject them without calculating a square root.
      if (distanceSquared >= min * min || distanceSquared < 1e-8) continue;
      const d = Math.sqrt(distanceSquared);
      const overlap = (min - d) / 2;
      const ux = dx / d, uy = dy / d;
      // Use the same height/width mass estimate as movement inertia for body contact.
      const massA = getMovementProfile(a.profile).collisionMass;
      const massB = getMovementProfile(b.profile).collisionMass;
      // The heavier body gives less ground in a shoulder-to-shoulder collision.
      let wa = massA > massB ? 0.4 : 0.6;
      if (a.hasBall) wa = 0.68;
      if (b.hasBall) wa = 0.32;
      const wb = 1 - wa;
      a.x -= ux * overlap * 2 * wa; a.y -= uy * overlap * 2 * wa / 1.25;
      b.x += ux * overlap * 2 * wb; b.y += uy * overlap * 2 * wb / 1.25;
    }
  }
}
