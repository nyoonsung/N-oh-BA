import { GRAVITY, HOOPS, RIM_RADIUS, WORLD_HEIGHT, WORLD_WIDTH, clamp, distance2D } from './constants';
import type { PlayerProfile } from './players';
import type { TeamId } from './constants';

export interface BoxScore {
  points: number;
  rebounds: number;
  assists: number;
  steals: number;
  blocks: number;
}

export interface Actor {
  id: string;
  profile: PlayerProfile;
  team: TeamId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  stamina: number;
  hasBall: boolean;
  facing: number;
  animTime: number;
  action: 'idle' | 'run' | 'dribble' | 'shoot' | 'dunk' | 'jump' | 'block' | 'pass';
  actionTimer: number;
  cooldown: number;
  aiTimer: number;
  box: BoxScore;
}

export type BallMode = 'held' | 'pass' | 'shot' | 'loose' | 'inbound';

export interface Ball {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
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
}

export interface HoopTarget {
  x: number;
  y: number;
  z: number;
  facing: number;
}

export interface BallEvents {
  scored: boolean;
  rim: boolean;
  board: boolean;
  caught: Actor | null;
  ground: boolean;
}

export function createActor(profile: PlayerProfile, team: TeamId, x: number, y: number): Actor {
  return {
    id: profile.id + '-team' + team,
    profile, team, x, y, z: 0, vx: 0, vy: 0, vz: 0,
    stamina: 100, hasBall: false, facing: team === 0 ? 1 : -1,
    animTime: Math.random() * 5, action: 'idle', actionTimer: 0, cooldown: 0, aiTimer: 0,
    box: { points: 0, rebounds: 0, assists: 0, steals: 0, blocks: 0 }
  };
}

export function createBall(owner: Actor): Ball {
  owner.hasBall = true;
  return {
    x: owner.x, y: owner.y, z: 26, vx: 0, vy: 0, vz: 0,
    mode: 'held', ownerId: owner.id, shooterId: null, passerId: null, targetId: null,
    targetX: null, targetY: null, shotTeam: null, shotValue: 2, isDunk: false, isAlleyOop: false,
    age: 0, lastTouchTeam: owner.team, trailTimer: 0
  };
}

export function releaseOwner(ball: Ball, actors: Actor[]): void {
  if (ball.ownerId) {
    const old = actors.find((actor) => actor.id === ball.ownerId);
    if (old) old.hasBall = false;
  }
  ball.ownerId = null;
}

export function attachBall(ball: Ball, actor: Actor): void {
  actor.hasBall = true;
  ball.ownerId = actor.id;
  ball.mode = 'held';
  ball.x = actor.x + actor.facing * 12;
  ball.y = actor.y;
  ball.z = 25 + Math.abs(Math.sin(actor.animTime * 8)) * 9;
  ball.vx = 0; ball.vy = 0; ball.vz = 0;
  ball.targetId = null;
  ball.targetX = null;
  ball.targetY = null;
  ball.age = 0;
}

export function updateHeldBall(ball: Ball, owner: Actor): void {
  const bounce = Math.abs(Math.sin(owner.animTime * (owner.action === 'run' ? 9 : 6)));
  ball.x = owner.x + owner.facing * 13;
  ball.y = owner.y + 2;
  ball.z = owner.action === 'shoot' || owner.action === 'dunk' ? 47 : 18 + bounce * 15;
  ball.vx = owner.vx;
  ball.vy = owner.vy;
}

export function solveArc(startX: number, startY: number, startZ: number, targetX: number, targetY: number, targetZ: number, travelTime: number): { vx: number; vy: number; vz: number } {
  const t = Math.max(0.18, travelTime);
  return {
    vx: (targetX - startX) / t,
    vy: (targetY - startY) / t,
    vz: (targetZ - startZ + 0.5 * GRAVITY * t * t) / t
  };
}

export function shootBall(
  ball: Ball,
  actor: Actor,
  hoop: HoopTarget,
  dunk: boolean,
  passerId: string | null = null,
  shotValue?: 2 | 3
): void {
  const startX = actor.x + actor.facing * 15;
  const startY = actor.y;
  const startZ = dunk ? 72 : 62;
  const targetX = hoop.x;
  const targetY = hoop.y + (actor.y - hoop.y) * 0.025;
  const time = dunk ? 0.48 : clamp(0.83 + Math.abs(targetX - startX) / 1550, 0.9, 1.32);
  const velocity = solveArc(startX, startY, startZ, targetX, targetY, hoop.z + 2, time);
  ball.x = startX; ball.y = startY; ball.z = startZ;
  ball.vx = velocity.vx; ball.vy = velocity.vy; ball.vz = velocity.vz;
  ball.mode = 'shot';
  ball.ownerId = null;
  actor.hasBall = false;
  ball.shooterId = actor.id;
  ball.passerId = passerId;
  ball.targetId = null;
  ball.targetX = targetX;
  ball.targetY = targetY;
  ball.shotTeam = actor.team;
  ball.shotValue = dunk ? 2 : shotValue ?? (Math.abs(targetX - actor.x) > 390 ? 3 : 2);
  ball.isDunk = dunk;
  ball.isAlleyOop = passerId !== null && dunk;
  ball.age = 0;
  ball.lastTouchTeam = actor.team;
}

export function passBall(ball: Ball, from: Actor, target: Actor, alleyOop = false): void {
  const startZ = alleyOop ? 76 : 42;
  const targetZ = alleyOop ? 92 : 25;
  const travelTime = Math.max(0.22, distance2D(from.x, from.y, target.x, target.y) / (alleyOop ? 610 : 850));
  const velocity = solveArc(from.x + from.facing * 12, from.y, startZ, target.x, target.y, targetZ, travelTime);
  from.hasBall = false;
  from.action = 'pass';
  from.actionTimer = 0.2;
  ball.x = from.x + from.facing * 12;
  ball.y = from.y;
  ball.z = startZ;
  ball.vx = velocity.vx; ball.vy = velocity.vy; ball.vz = velocity.vz;
  ball.mode = 'pass';
  ball.ownerId = null;
  ball.shooterId = null;
  ball.passerId = from.id;
  ball.targetId = target.id;
  ball.targetX = target.x;
  ball.targetY = target.y;
  ball.shotTeam = null;
  ball.isDunk = false;
  ball.isAlleyOop = alleyOop;
  ball.age = 0;
  ball.lastTouchTeam = from.team;
}

export function makeLooseBall(ball: Ball, x: number, y: number, vx: number, vy: number, vz = 180): void {
  ball.mode = 'loose';
  ball.ownerId = null;
  ball.targetId = null;
  ball.vx = vx; ball.vy = vy; ball.vz = vz;
  ball.x = x; ball.y = y; ball.z = Math.max(15, ball.z);
  ball.age = 0;
}

export function stepBall(ball: Ball, actors: Actor[], dt: number): BallEvents {
  const events: BallEvents = { scored: false, rim: false, board: false, caught: null, ground: false };
  if (ball.mode === 'held' || ball.mode === 'inbound') return events;

  const previousZ = ball.z;
  const previousX = ball.x;
  ball.age += dt;
  ball.trailTimer += dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt - 0.5 * GRAVITY * dt * dt;
  ball.vz -= GRAVITY * dt;
  if (ball.mode === 'loose') {
    ball.vx *= Math.pow(0.985, dt * 60);
    ball.vy *= Math.pow(0.985, dt * 60);
  }

  if (ball.mode === 'shot' && ball.targetX !== null && ball.targetY !== null && previousZ >= ball.z && previousZ > 0) {
    const hoop = ball.targetX < WORLD_WIDTH / 2 ? HOOPS.left : HOOPS.right;
    if (previousZ >= hoop.z && ball.z <= hoop.z && ball.vz < 0) {
      const rimDistance = distance2D(ball.x, ball.y, hoop.x, hoop.y);
      if (rimDistance <= RIM_RADIUS - 1) {
        events.scored = true;
        return events;
      }
      if (rimDistance <= RIM_RADIUS + 19) {
        events.rim = true;
        const awayX = ball.x - hoop.x;
        const awayY = ball.y - hoop.y;
        const length = Math.max(1, Math.hypot(awayX, awayY));
        ball.vx += awayX / length * 170;
        ball.vy += awayY / length * 150;
        ball.vz = Math.abs(ball.vz) * 0.52 + 85;
      }
    }
    const boardDirection = hoop.x > WORLD_WIDTH / 2 ? 1 : -1;
    const backboardX = hoop.x + boardDirection * 31;
    const crossedBackboard = (previousX - backboardX) * (ball.x - backboardX) <= 0;
    if (ball.vx * boardDirection > 0 && crossedBackboard && Math.abs(ball.y - hoop.y) < 47 && ball.z > 75 && ball.z < 166) {
      events.board = true;
      ball.vx *= -0.54;
      ball.vz = Math.max(90, Math.abs(ball.vz) * 0.28);
    }
  }

  if (ball.z <= 8) {
    ball.z = 8;
    if (Math.abs(ball.vz) > 48) {
      ball.vz = Math.abs(ball.vz) * 0.42;
      ball.vx *= 0.78;
      ball.vy *= 0.78;
      events.ground = true;
    } else {
      ball.vz = 0;
      ball.vx *= 0.86;
      ball.vy *= 0.86;
    }
  }

  if (ball.mode === 'pass') {
    const target = actors.find((actor) => actor.id === ball.targetId);
    let interceptor: Actor | null = null;
    let interceptionDistance = 18;
    for (const actor of actors) {
      if (actor.team === ball.lastTouchTeam || actor.id === ball.passerId || actor.id === ball.targetId) continue;
      const distance = distance2D(ball.x, ball.y, actor.x, actor.y);
      if (distance < interceptionDistance && ball.z < 92 && ball.age > 0.08) {
        interceptionDistance = distance;
        interceptor = actor;
      }
    }
    if (interceptor) {
      events.caught = interceptor;
    } else if (target && distance2D(ball.x, ball.y, target.x, target.y) < 25 && ball.z < 115 && ball.age > 0.08) {
      events.caught = target;
    } else if (!target && ball.age > 1.2) {
      ball.mode = 'loose';
    } else if (ball.age > 2.4) {
      ball.mode = 'loose';
      ball.targetId = null;
    }
  }

  if (ball.mode === 'shot' && ball.age > 1.7) ball.mode = 'loose';
  if (ball.mode === 'loose') {
    let nearest: Actor | null = null;
    let best = 100000;
    for (const actor of actors) {
      const d = distance2D(ball.x, ball.y, actor.x, actor.y);
      if (d < best) { best = d; nearest = actor; }
    }
    const reboundReach = nearest
      ? 16 + nearest.profile.stats.defense * 0.55 + nearest.profile.appearance.heightScale * 2
      : 16;
    if (nearest && best < reboundReach && ball.z < 34 && nearest.action !== 'shoot' && nearest.action !== 'dunk') {
      events.caught = nearest;
    }
  }

  if (ball.x < -30 || ball.x > WORLD_WIDTH + 30 || ball.y < -24 || ball.y > WORLD_HEIGHT + 24) {
    ball.age = 10;
  }
  return events;
}

export function moveActor(actor: Actor, moveX: number, moveY: number, dt: number, turbo: boolean, onFire = false, movementMultiplier = 1): void {
  const stats = actor.profile.stats;
  const slowFactor = clamp(movementMultiplier, 0.25, 1);
  const maxSpeed = (172 + stats.speed * 17) * (onFire ? 1.1 : 1) * (turbo && actor.stamina > 2 ? 1.34 : 1) * slowFactor;
  let dx = moveX;
  let dy = moveY;
  const magnitude = Math.hypot(dx, dy);
  if (magnitude > 1) { dx /= magnitude; dy /= magnitude; }
  const targetVX = dx * maxSpeed;
  const targetVY = dy * maxSpeed;
  const acceleration = 1040 * dt * slowFactor;
  actor.vx += Math.max(-acceleration, Math.min(acceleration, targetVX - actor.vx));
  actor.vy += Math.max(-acceleration, Math.min(acceleration, targetVY - actor.vy));
  if (Math.abs(dx) < 0.01) actor.vx *= Math.pow(0.84, dt * 60);
  if (Math.abs(dy) < 0.01) actor.vy *= Math.pow(0.84, dt * 60);
  actor.x = clamp(actor.x + actor.vx * dt, COURT_LIMIT_X_MIN, COURT_LIMIT_X_MAX);
  actor.y = clamp(actor.y + actor.vy * dt, 34, WORLD_HEIGHT - 34);
  actor.animTime += dt;
  const moving = Math.hypot(actor.vx, actor.vy) > 18;
  if (actor.z > 0) {
    actor.z += actor.vz * dt - 0.5 * GRAVITY * dt * dt;
    actor.vz -= GRAVITY * dt;
    if (actor.z <= 0) { actor.z = 0; actor.vz = 0; if (actor.action === 'jump' || actor.action === 'block') actor.action = 'idle'; }
  } else if (actor.action !== 'shoot' && actor.action !== 'dunk' && actor.action !== 'pass') {
    actor.action = moving ? (actor.hasBall ? 'dribble' : 'run') : 'idle';
  }
  if (Math.abs(actor.vx) > 3) actor.facing = actor.vx > 0 ? 1 : -1;
  actor.cooldown = Math.max(0, actor.cooldown - dt);
  actor.actionTimer = Math.max(0, actor.actionTimer - dt);
  if (actor.actionTimer === 0 && ['shoot', 'dunk', 'pass', 'block'].includes(actor.action)) actor.action = moving ? 'run' : 'idle';
  actor.stamina = clamp(actor.stamina + (turbo && moving ? -21 : 8) * dt, 0, 100);
}

export const COURT_LIMIT_X_MIN = 26;
export const COURT_LIMIT_X_MAX = WORLD_WIDTH - 26;
