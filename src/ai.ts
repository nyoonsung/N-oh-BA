import { WORLD_HEIGHT, WORLD_WIDTH, clamp, distance2D } from './constants';
import type { Actor, Ball } from './physics';

export interface AIIntent {
  moveX: number;
  moveY: number;
  turbo: boolean;
  action: 'none' | 'shoot' | 'pass' | 'steal' | 'block';
}

function goalFor(team: number, quarter: number): number {
  const teamAttacksRight = (team === 0) !== (quarter === 2);
  return teamAttacksRight ? WORLD_WIDTH - 76 : 76;
}

export function choosePassTarget(actor: Actor, teammates: Actor[], opponents: Actor[], goalX: number): Actor | null {
  let best: Actor | null = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate.id === actor.id) continue;
    const distance = distance2D(actor.x, actor.y, mate.x, mate.y);
    if (distance > 650 || distance < 35) continue;
    const defender = opponents.reduce((nearest, foe) => Math.min(nearest, distance2D(mate.x, mate.y, foe.x, foe.y)), 9999);
    const progress = Math.abs(actor.x - goalX) - Math.abs(mate.x - goalX);
    const score = defender * 0.65 + progress * 0.18 - distance * 0.13;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

export function getAIIntent(actor: Actor, allActors: Actor[], ball: Ball, controlledId: string, quarter: number, shotClock: number, onFire = false): AIIntent {
  const teammates = allActors.filter((candidate) => candidate.team === actor.team);
  const opponents = allActors.filter((candidate) => candidate.team !== actor.team);
  const goalX = goalFor(actor.team, quarter);
  const direction = goalX > WORLD_WIDTH / 2 ? 1 : -1;
  const intent: AIIntent = { moveX: 0, moveY: 0, turbo: false, action: 'none' };

  if (ball.mode === 'loose' || ball.mode === 'pass') {
    const distanceToBall = distance2D(actor.x, actor.y, ball.x, ball.y);
    const receiver = ball.mode === 'pass' ? allActors.find((candidate) => candidate.id === ball.targetId) : undefined;
    const receiverDistance = receiver ? distance2D(receiver.x, receiver.y, ball.x, ball.y) : Infinity;
    const canIntercept = ball.mode === 'pass' && actor.team !== ball.lastTouchTeam &&
      distanceToBall < 150 && distanceToBall < receiverDistance + 12;
    if (ball.mode === 'loose' || ball.targetId === actor.id || canIntercept) {
      const dx = ball.x - actor.x;
      const dy = ball.y - actor.y;
      intent.moveX = Math.sign(dx);
      intent.moveY = Math.sign(dy);
      intent.turbo = distanceToBall > 90;
    }
    return intent;
  }

  if (actor.hasBall) {
    const basketDistance = Math.abs(goalX - actor.x);
    const nearestDefender = opponents.reduce((near, foe) => Math.min(near, distance2D(actor.x, actor.y, foe.x, foe.y)), 999);
    const threeReady = basketDistance > 335 && basketDistance < 560;
    if (basketDistance < 225 || (shotClock < 4 && basketDistance < 540)) {
      intent.action = 'shoot';
      return intent;
    }
    if (nearestDefender < 54) {
      const target = choosePassTarget(actor, teammates, opponents, goalX);
      if (target && actor.cooldown <= 0) { intent.action = 'pass'; return intent; }
    }
    const threePointRating = Math.min(10, actor.profile.stats.threePoint + (onFire ? 2 : 0));
    if (threeReady && nearestDefender > 92 && threePointRating >= 8 && Math.random() < 0.003) {
      intent.action = 'shoot';
      return intent;
    }
    intent.moveX = direction;
    const lane = actor.y < 300 ? 1 : -1;
    intent.moveY = Math.abs(actor.y - 300) < 60 ? lane * 0.45 : Math.sign(300 - actor.y) * 0.35;
    intent.turbo = basketDistance > 130;
    return intent;
  }

  const offense = actor.team === ball.lastTouchTeam && ball.mode === 'held';
  if (offense) {
    const nearestMate = teammates.filter((mate) => mate.hasBall);
    if (nearestMate.length) {
      const carrier = nearestMate[0];
      const slot = actor.profile.position === 'C' || actor.profile.position === 'PF' ? 0 : actor.profile.position === 'SG' ? 155 : -155;
      const targetX = clamp(carrier.x - direction * (actor.profile.position === 'C' ? 100 : 170), 95, WORLD_WIDTH - 95);
      const targetY = clamp(300 + slot + (actor.id.charCodeAt(0) % 3 - 1) * 22, 80, WORLD_HEIGHT - 80);
      intent.moveX = Math.abs(targetX - actor.x) > 24 ? Math.sign(targetX - actor.x) : 0;
      intent.moveY = Math.abs(targetY - actor.y) > 24 ? Math.sign(targetY - actor.y) : 0;
      intent.turbo = Math.hypot(targetX - actor.x, targetY - actor.y) > 190;
    }
    return intent;
  }

  const mark = opponents.reduce((nearest, candidate) => {
    const distance = distance2D(actor.x, actor.y, candidate.x, candidate.y);
    return distance < nearest.distance ? { actor: candidate, distance } : nearest;
  }, { actor: opponents[0], distance: Infinity }).actor;
  if (mark) {
    const carrier = mark.hasBall;
    let targetX = mark.x - direction * (carrier ? 34 : 50);
    let targetY = mark.y + (actor.id.length % 2 ? 24 : -24);
    if (ball.mode === 'shot') {
      targetX = ball.x;
      targetY = ball.y;
    }
    const distance = distance2D(actor.x, actor.y, targetX, targetY);
    if (distance > 20) {
      intent.moveX = Math.sign(targetX - actor.x);
      intent.moveY = Math.sign(targetY - actor.y);
      intent.turbo = distance > 95;
    }
    if (ball.mode === 'shot' && ball.shotTeam !== actor.team && distance2D(actor.x, actor.y, ball.x, ball.y) < 145) {
      intent.action = 'block';
    } else if (carrier && distance2D(actor.x, actor.y, mark.x, mark.y) < 62) {
      intent.action = Math.random() < 0.5 ? 'steal' : 'block';
    }
  }
  return intent;
}

export function goalXForTeam(team: 0 | 1, quarter: number): number {
  return goalFor(team, quarter);
}
