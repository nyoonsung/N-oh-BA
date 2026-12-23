import { gameRandom } from './random';
import {
  getLayupChanceBase, getPaintShotBonus, getThreePointSkillBonus, getTwoPointSkillBonus, getTwoPointCloseRangeBonus
} from './shooting';
import {
  aiBlockReactionDelay, aiBlockTriggerChance, aiBlockTriggerReach,
  aiStealTriggerChance, aiStealTriggerReach
} from './defense';
import { COURT_CENTER_Y, COURT_SCALE, HOOPS, PLAYER_RADIUS, WORLD_HEIGHT, WORLD_WIDTH, applyShotChanceBalance, clamp, distance2D, getShotDistanceMultiplier, isBackcourtShot, isThreePointSpot } from './constants';
import type { Actor, Ball } from './physics';

export interface AIIntent {
  moveX: number;
  moveY: number;
  turbo: boolean;
  action: 'none' | 'shoot' | 'pass' | 'steal' | 'block' | 'rebound';
}

export interface AIContext {
  actors: Actor[];
  ball: Ball;
  quarter: number;
  shotClock: number;
  onFire: boolean;
  /** 0 (easy) … 1 (hard) */
  skill: number;
  /** Designated inbound receiver and the spot they come back to. */
  inbound?: { receiverId: string; x: number; y: number } | null;
  /** Reused team partitions supplied by the match loop to avoid filtering every actor on every AI call. */
  teammates?: Actor[];
  opponents?: Actor[];
  /** Shared owner reference computed once by the match simulation step. */
  ballCarrier?: Actor | null;
}

function goalFor(team: number, quarter: number): number {
  const teamAttacksRight = (team === 0) !== (quarter >= 2);
  return teamAttacksRight ? HOOPS.right.x : HOOPS.left.x;
}

export function goalXForTeam(team: 0 | 1, quarter: number): number {
  return goalFor(team, quarter);
}

function distanceSquared2D(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function setIntentToward(actor: Actor, intent: AIIntent, x: number, y: number, deadZone = 10): number {
  const dx = x - actor.x;
  const dy = y - actor.y;
  const dist = Math.hypot(dx, dy);
  if (dist < deadZone) {
    intent.moveX = 0;
    intent.moveY = 0;
    return dist;
  }
  // Ease off when arriving so players settle instead of jittering on the spot.
  const strength = clamp(dist / 60, 0.35, 1);
  intent.moveX = dx / dist * strength;
  intent.moveY = dy / dist * strength;
  return dist;
}

/** Rough shot probability used by AI decisions (mirrors the engine's formula). */
export function estimateShotChance(shooter: Actor, opponents: Actor[], hoopX: number, onFire: boolean, applyBackcourtPenalty = true): { chance: number; value: 2 | 3; distance: number; nearestDefender: number } {
  const distance = distance2D(shooter.x, shooter.y, hoopX, COURT_CENTER_Y);
  const value: 2 | 3 = isThreePointSpot(shooter.x, shooter.y, hoopX) ? 3 : 2;
  const stats = shooter.profile.stats;
  const fire = onFire ? 2 : 0;
  const threePointSkill = Math.min(10, stats.threePoint + fire);
  const twoPointSkill = Math.min(10, stats.twoPoint + fire);
  let chance: number;
  if (distance < 100 * COURT_SCALE) {
    chance = getLayupChanceBase(distance, Math.min(10, stats.dunk + fire));
  } else {
    const skill = value === 3 ? threePointSkill : twoPointSkill;
    const skillImpact = value === 3 ? 0.04 : 0.025;
    chance = 0.62 - (distance / COURT_SCALE) * 0.0011 + (skill - 5) * skillImpact;
  }
  let nearestDefenderSquared = 999 * 999;
  for (const opponent of opponents) {
    const distanceSquared = distanceSquared2D(shooter.x, shooter.y, opponent.x, opponent.y);
    if (distanceSquared < nearestDefenderSquared) nearestDefenderSquared = distanceSquared;
  }
  const contest = Math.sqrt(nearestDefenderSquared);
  if (contest < 80) chance -= (80 - contest) * 0.004;
  const inBackcourt = isBackcourtShot(shooter.x, hoopX);
  if (applyBackcourtPenalty) {
    chance *= getShotDistanceMultiplier(distance);
    if (value === 3) chance = chance * 0.65 + getThreePointSkillBonus(threePointSkill);
    else if (distance >= 100 * COURT_SCALE) {
      chance += getTwoPointSkillBonus(twoPointSkill);
      chance += getTwoPointCloseRangeBonus(distance);
    }
    chance = applyShotChanceBalance(chance, shooter.x, hoopX, value);
    if (value === 2 && !inBackcourt) {
      chance += getPaintShotBonus(distance);
      chance += distance < 100 * COURT_SCALE ? 0.06 : 0.055;
    }
  }
  return { chance: clamp(chance, applyBackcourtPenalty && inBackcourt ? 0.000001 : 0.04, 0.95), value, distance, nearestDefender: contest };
}

export function choosePassTarget(actor: Actor, teammates: Actor[], opponents: Actor[], goalX: number, preferX = 0, preferY = 0): Actor | null {
  let best: Actor | null = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate.id === actor.id) continue;
    const mateDistanceSquared = distanceSquared2D(actor.x, actor.y, mate.x, mate.y);
    if (mateDistanceSquared > 720 * 720 || mateDistanceSquared < 30 * 30) continue;
    const distance = Math.sqrt(mateDistanceSquared);
    let opennessSquared = 9999 * 9999;
    for (const foe of opponents) {
      const foeDistanceSquared = distanceSquared2D(mate.x, mate.y, foe.x, foe.y);
      if (foeDistanceSquared < opennessSquared) opennessSquared = foeDistanceSquared;
    }
    const openness = Math.sqrt(opennessSquared);
    // Penalize passes whose lane runs right past a defender.
    let laneRisk = 0;
    for (const foe of opponents) {
      const t = clamp(((foe.x - actor.x) * (mate.x - actor.x) + (foe.y - actor.y) * (mate.y - actor.y)) / Math.max(1, distance * distance), 0, 1);
      const px = actor.x + (mate.x - actor.x) * t;
      const py = actor.y + (mate.y - actor.y) * t;
      const gapSquared = distanceSquared2D(foe.x, foe.y, px, py);
      if (t > 0.05 && t < 0.95 && gapSquared < 42 * 42) {
        laneRisk += (42 - Math.sqrt(gapSquared)) * 3.2;
      }
    }
    const progress = Math.abs(actor.x - goalX) - Math.abs(mate.x - goalX);
    let score = Math.min(openness, 160) * 0.7 + progress * 0.2 - distance * 0.08 - laneRisk;
    // Reward intentional off-ball movement so cuts and rolls become real passing options.
    if (mate.aiMode === 'cut') score += 150;
    else if (mate.aiMode === 'roll') score += 105;
    // Prefer kick-out targets who can punish a collapsed paint defense.
    if (distance > 210 * COURT_SCALE &&
        (mate.profile.position === 'PG' || mate.profile.position === 'SG' || mate.profile.position === 'SF')) {
      score += (mate.profile.stats.threePoint - 5) * 16;
    }
    if (preferX || preferY) {
      const dirLen = Math.hypot(preferX, preferY) || 1;
      const cos = ((mate.x - actor.x) * preferX + (mate.y - actor.y) * preferY) / (dirLen * Math.max(1, distance));
      score += cos * 90;
    }
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

export function passIsSafe(from: Actor, to: Actor, opponents: Actor[]): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lengthSquared = Math.max(1, dx * dx + dy * dy);
  for (const foe of opponents) {
    const t = ((foe.x - from.x) * dx + (foe.y - from.y) * dy) / lengthSquared;
    if (t < 0.05 || t > 1) continue;
    const px = from.x + dx * t, py = from.y + dy * t;
    if (distanceSquared2D(foe.x, foe.y, px, py) < 30 * 30) return false;
  }
  return true;
}

/** Offensive spacing spots around the attacked hoop, by role. */
function spacingSpot(actor: Actor, goalX: number, carrier: Actor | null, time: number): { x: number; y: number } {
  const dir = goalX > WORLD_WIDTH / 2 ? -1 : 1; // pointing from hoop to midcourt
  const pos = actor.profile.position;
  const cut = Math.sin(time * 0.7 + actor.index * 2.1) > 0.82;
  let spot: { x: number; y: number };
  if (pos === 'C' || pos === 'PF') spot = { x: goalX + dir * 95 * COURT_SCALE, y: COURT_CENTER_Y + (actor.index % 2 ? 72 : -72) * COURT_SCALE };
  else if (pos === 'PG') spot = { x: goalX + dir * 330 * COURT_SCALE, y: COURT_CENTER_Y + (actor.index % 2 ? 40 : -40) * COURT_SCALE };
  else spot = { x: goalX + dir * 210 * COURT_SCALE, y: COURT_CENTER_Y + (actor.index % 2 ? 220 : -220) * COURT_SCALE };
  if (cut) spot = { x: goalX + dir * 60 * COURT_SCALE, y: COURT_CENTER_Y + (actor.index % 2 ? 30 : -30) * COURT_SCALE };
  if (carrier) {
    // Don't crowd the ball handler: slide away along the perimeter.
    const d = distance2D(spot.x, spot.y, carrier.x, carrier.y);
    if (d < 130 * COURT_SCALE) {
      spot.y += (spot.y >= carrier.y ? 1 : -1) * (130 * COURT_SCALE - d);
      spot.x += dir * 30 * COURT_SCALE;
    }
  }
  return { x: clamp(spot.x, 40, WORLD_WIDTH - 40), y: clamp(spot.y, 50, WORLD_HEIGHT - 50) };
}

export function getAIIntent(actor: Actor, ctx: AIContext, time: number, output?: AIIntent): AIIntent {
  const { actors, ball } = ctx;
  const teammates = ctx.teammates ?? actors.filter((candidate) => candidate.team === actor.team);
  const opponents = ctx.opponents ?? actors.filter((candidate) => candidate.team !== actor.team);
  const goalX = goalFor(actor.team, ctx.quarter);
  const ownGoalX = goalFor(1 - actor.team, ctx.quarter);
  const intent = output ?? { moveX: 0, moveY: 0, turbo: false, action: 'none' as const };
  intent.moveX = 0;
  intent.moveY = 0;
  intent.turbo = false;
  intent.action = 'none';

  if (actor.shot) return intent;

  // ---------------- live ball in the air ----------------
  if (ball.mode === 'loose' || ball.mode === 'pass' || ball.mode === 'shot') {
    if (ball.mode === 'pass' && ball.targetId === actor.id) {
      setIntentToward(actor, intent, ball.targetX ?? ball.x, ball.targetY ?? ball.y, 4);
      return intent;
    }
    if (ball.mode === 'pass') {
      // Jump the passing lane if it's close.
      const dx = actor.x - ball.x;
      const dy = actor.y - ball.y;
      const interceptReach = 70 + ctx.skill * 65;
      if (actor.team !== ball.lastTouchTeam && dx * dx + dy * dy < interceptReach * interceptReach) {
        setIntentToward(actor, intent, ball.x + ball.vx * 0.12, ball.y + ball.vy * 0.12, 2);
        intent.turbo = true;
        return intent;
      }
    }
    if (ball.mode === 'shot' || ball.mode === 'loose') {
      const hoopX = ball.mode === 'shot' && ball.targetX !== null ? ball.targetX : ball.x;
      // Predict where the ball comes down (rebound area or loose-ball landing).
      const fallT = ball.vz > 0 ? (ball.vz / 980) * 1.6 : 0.25;
      const px = clamp(ball.mode === 'shot' ? hoopX + (WORLD_WIDTH / 2 - hoopX) * 0.12 : ball.x + ball.vx * fallT, 20, WORLD_WIDTH - 20);
      const py = clamp(ball.mode === 'shot' ? COURT_CENTER_Y + (actor.index - 1) * 50 * COURT_SCALE : ball.y + ball.vy * fallT, 30, WORLD_HEIGHT - 30);
      const ownDistanceSquared = distanceSquared2D(actor.x, actor.y, px, py);
      // Team rosters stay in home-then-away order; actor.index is stable within a team.
      const actorOrder = actor.team === 0 ? actor.index : actors.length - teammates.length + actor.index;
      let rank = 0;
      // Count actors ahead of this one in the distance order without allocating and sorting a new array.
      for (let i = 0; i < actors.length; i += 1) {
        if (i === actorOrder) continue;
        const candidate = actors[i];
        const candidateDistanceSquared = distanceSquared2D(candidate.x, candidate.y, px, py);
        if (candidateDistanceSquared < ownDistanceSquared || (candidateDistanceSquared === ownDistanceSquared && i < actorOrder)) rank += 1;
      }
      const big = actor.profile.position === 'C' || actor.profile.position === 'PF';
      if (rank <= 2 || big) {
        const d = setIntentToward(actor, intent, px, py, 3);
        intent.turbo = d > 60 && gameRandom() < 0.30 + ctx.skill * 0.60;
        if (ball.mode === 'loose' && d < 40 && ball.z > 30 && ball.z < 120 && ball.vz < 80) intent.action = 'rebound';
      } else {
        // Get back on defense / spacing.
        setIntentToward(actor, intent, ownGoalX + (goalX > ownGoalX ? 1 : -1) * 260 * COURT_SCALE, COURT_CENTER_Y + (actor.index - 1) * 110 * COURT_SCALE, 20);
      }
      return intent;
    }
    return intent;
  }

  if (ball.mode === 'inbound' || ball.mode === 'dead') {
    // Settle into the half court of the next possession.
    const offenseTeam = ball.lastTouchTeam;
    const attackX = goalFor(offenseTeam, ctx.quarter);
    const dir = attackX > WORLD_WIDTH / 2 ? -1 : 1;
    if (ball.mode === 'inbound' && ctx.inbound && ctx.inbound.receiverId === actor.id) {
      // Come back to the inbounder for a short, safe pass.
      const d = setIntentToward(actor, intent, ctx.inbound.x, ctx.inbound.y, 6);
      intent.turbo = d > 40 && gameRandom() < 0.30 + ctx.skill * 0.58;
      return intent;
    }
    if (actor.team === offenseTeam) setIntentToward(actor, intent, attackX + dir * (320 + actor.index * 40) * COURT_SCALE, COURT_CENTER_Y + (actor.index - 1) * 140 * COURT_SCALE, 20);
    else setIntentToward(actor, intent, attackX + dir * (180 + actor.index * 30) * COURT_SCALE, COURT_CENTER_Y + (actor.index - 1) * 120 * COURT_SCALE, 20);
    return intent;
  }

  const carrier = ctx.ballCarrier !== undefined ? ctx.ballCarrier : actors.find((a) => a.hasBall) ?? null;

  // ---------------- ball handler ----------------
  if (actor.hasBall) {
    const est = estimateShotChance(actor, opponents, goalX, ctx.onFire);
    const ev = est.chance * est.value;
    const nearestDefender = est.nearestDefender;
    const shooterSkill = est.distance < 100 * COURT_SCALE
      ? actor.profile.stats.dunk
      : est.value === 3 ? actor.profile.stats.threePoint : actor.profile.stats.twoPoint;
    const attackDirection = goalX > WORLD_WIDTH / 2 ? -1 : 1;

    // Use a high screen instead of repeatedly driving straight into a set defender.
    if (actor.aiMode === 'use-screen') {
      const screenRun = setIntentToward(actor, intent, actor.aiTargetX, actor.aiTargetY, 8);
      if (screenRun > 42 && actor.aiTimer > 0) {
        intent.turbo = screenRun > 58 && actor.stamina > 28;
        return intent;
      }
      actor.aiMode = '';
    }
    if (actor.aiTimer <= 0 && est.distance > 125 * COURT_SCALE &&
        est.distance < 420 * COURT_SCALE && nearestDefender > 65 * COURT_SCALE &&
        nearestDefender < 190 * COURT_SCALE && gameRandom() < 0.13 + ctx.skill * 0.20) {
      let screener: Actor | null = null;
      let bestScreenDistance = Infinity;
      for (const mate of teammates) {
        if (mate.id === actor.id || mate.hasBall || mate.shot ||
            (mate.profile.position !== 'C' && mate.profile.position !== 'PF')) continue;
        const d2 = distanceSquared2D(actor.x, actor.y, mate.x, mate.y);
        if (d2 < bestScreenDistance) { bestScreenDistance = d2; screener = mate; }
      }
      if (screener && bestScreenDistance < (270 * COURT_SCALE) ** 2) {
        let nearestMark: Actor | null = null;
        let nearestMarkSquared = Infinity;
        for (const foe of opponents) {
          const d2 = distanceSquared2D(actor.x, actor.y, foe.x, foe.y);
          if (d2 < nearestMarkSquared) { nearestMarkSquared = d2; nearestMark = foe; }
        }
        const screenSide = nearestMark && nearestMark.y >= actor.y ? -1 : 1;
        screener.aiMode = 'screen';
        screener.aiTargetX = clamp(actor.x + attackDirection * 68 * COURT_SCALE, 40, WORLD_WIDTH - 40);
        screener.aiTargetY = clamp(actor.y, 50, WORLD_HEIGHT - 50);
        screener.aiTimer = 0.68 + ctx.skill * 0.12;
        actor.aiMode = 'use-screen';
        actor.aiTargetX = clamp(goalX + attackDirection * 92 * COURT_SCALE, 40, WORLD_WIDTH - 40);
        actor.aiTargetY = clamp(actor.y + screenSide * 105 * COURT_SCALE, 50, WORLD_HEIGHT - 50);
        actor.aiTimer = 0.95 + ctx.skill * 0.2;
        const run = setIntentToward(actor, intent, actor.aiTargetX, actor.aiTargetY, 8);
        intent.turbo = run > 45 && actor.stamina > 28;
        return intent;
      }
    }

    // A rolling big or a back-door cutter is a higher-value option than a forced shot.
    if (actor.aiTimer <= 0 && ctx.shotClock > 3) {
      const receiver = choosePassTarget(actor, teammates, opponents, goalX);
      if (receiver && (receiver.aiMode === 'cut' || receiver.aiMode === 'roll') &&
          passIsSafe(actor, receiver, opponents) && gameRandom() < 0.30 + ctx.skill * 0.30) {
        actor.aiTimer = 0.42;
        intent.action = 'pass';
        return intent;
      }
    }

    // Read help defense: when two defenders collapse toward the ball, kick the ball out.
    let helpDefenders = 0;
    for (const foe of opponents) {
      if (distanceSquared2D(actor.x, actor.y, foe.x, foe.y) < (128 * COURT_SCALE) ** 2) helpDefenders += 1;
    }
    if (helpDefenders >= 2 && est.distance > 110 * COURT_SCALE &&
        nearestDefender < 150 * COURT_SCALE && actor.aiTimer <= 0 && ctx.shotClock > 4) {
      actor.aiTimer = 0.48;
      const outlet = choosePassTarget(actor, teammates, opponents, goalX);
      if (outlet && passIsSafe(actor, outlet, opponents) && gameRandom() < 0.34 + ctx.skill * 0.28) {
        intent.action = 'pass';
        return intent;
      }
    }

    if (est.distance < 75 * COURT_SCALE && actor.cooldown <= 0) { intent.action = 'shoot'; return intent; }
    if (ctx.shotClock < 2.6) { intent.action = 'shoot'; return intent; }
    const threshold = 0.94 - ctx.skill * 0.12 - (ctx.shotClock < 8 ? 0.2 : 0);
    if (ev > threshold && nearestDefender > 49 && actor.aiTimer <= 0 && (est.value === 3 ? shooterSkill >= 6 : true)) {
      actor.aiTimer = 0.35;
      if (gameRandom() < 0.48 + ctx.skill * 0.42) { intent.action = 'shoot'; return intent; }
    }
    // Pressure: pass out to an open teammate.
    if (nearestDefender < 46 && actor.cooldown <= 0 && actor.aiTimer <= 0) {
      actor.aiTimer = 0.45;
      const target = choosePassTarget(actor, teammates, opponents, goalX);
      if (target && passIsSafe(actor, target, opponents) && gameRandom() < 0.32 + ctx.skill * 0.30) { intent.action = 'pass'; return intent; }
    }
    // Swing the ball occasionally to keep the offense moving.
    if (actor.aiTimer <= 0 && gameRandom() < 0.0035 + ctx.skill * 0.0065 && ctx.shotClock > 6) {
      const target = choosePassTarget(actor, teammates, opponents, goalX);
      if (target && passIsSafe(actor, target, opponents)) { intent.action = 'pass'; return intent; }
    }
    // Drive: aim at the rim, steering around the defender in front.
    let tx = goalX + (goalX > WORLD_WIDTH / 2 ? -40 : 40) * COURT_SCALE;
    let ty = COURT_CENTER_Y;
    const blocker = opponents.find((foe) => {
      const ahead = (foe.x - actor.x) * Math.sign(goalX - actor.x);
      return ahead > 0 && ahead < 90 * COURT_SCALE && Math.abs(foe.y - actor.y) < 40 * COURT_SCALE;
    });
    if (blocker) {
      ty = actor.y + (actor.y >= blocker.y ? 1 : -1) * 120 * COURT_SCALE;
      // Walled off: pull up if it's a decent look, otherwise kick it out.
      if (actor.aiTimer <= 0 && est.distance < 330 * COURT_SCALE) {
        actor.aiTimer = 0.5;
        if (est.chance > 0.33 && gameRandom() < 0.16 + ctx.skill * 0.24) { intent.action = 'shoot'; return intent; }
        const target = choosePassTarget(actor, teammates, opponents, goalX);
        if (target && passIsSafe(actor, target, opponents) && gameRandom() < 0.24 + ctx.skill * 0.30) { intent.action = 'pass'; return intent; }
      }
    }
    const d = setIntentToward(actor, intent, tx, clamp(ty, 80 * COURT_SCALE, WORLD_HEIGHT - 80 * COURT_SCALE), 4);
    intent.turbo = d > 140 * COURT_SCALE && actor.stamina > 30 && !blocker && gameRandom() < 0.30 + ctx.skill * 0.60;
    return intent;
  }

  const offense = carrier !== null && carrier.team === actor.team;

  // ---------------- off-ball offense ----------------
  if (offense) {
    // Hold the screen briefly, then roll hard toward the front of the rim.
    if (actor.aiMode === 'screen') {
      if (actor.aiTimer <= 0) {
        const dir = goalX > WORLD_WIDTH / 2 ? -1 : 1;
        actor.aiMode = 'roll';
        actor.aiTargetX = clamp(goalX + dir * 66 * COURT_SCALE, 40, WORLD_WIDTH - 40);
        actor.aiTargetY = clamp(COURT_CENTER_Y + (actor.index % 2 ? 24 : -24) * COURT_SCALE, 50, WORLD_HEIGHT - 50);
        actor.aiTimer = 0.95 + ctx.skill * 0.3;
      } else {
        const d = setIntentToward(actor, intent, actor.aiTargetX, actor.aiTargetY, 10);
        intent.turbo = d > 65 && actor.stamina > 28;
        return intent;
      }
    }
    if (actor.aiMode === 'roll') {
      if (actor.aiTimer > 0) {
        const d = setIntentToward(actor, intent, actor.aiTargetX, actor.aiTargetY, 10);
        intent.turbo = d > 60 && actor.stamina > 28;
        return intent;
      }
      actor.aiMode = '';
    }
    if (actor.aiMode === 'cut') {
      if (actor.aiTimer > 0) {
        const d = setIntentToward(actor, intent, actor.aiTargetX, actor.aiTargetY, 10);
        intent.turbo = d > 55 && actor.stamina > 28;
        return intent;
      }
      actor.aiMode = '';
    }
    if (actor.aiTimer <= 0) {
      let nearestCutDefender = Infinity;
      for (const foe of opponents) {
        const d2 = distanceSquared2D(actor.x, actor.y, foe.x, foe.y);
        if (d2 < nearestCutDefender) nearestCutDefender = d2;
      }
      const canBackdoorCut = actor.profile.position !== 'C' && actor.profile.position !== 'PF' &&
        distance2D(actor.x, actor.y, carrier!.x, carrier!.y) < 350 * COURT_SCALE &&
        nearestCutDefender > (72 * COURT_SCALE) ** 2;
      if (canBackdoorCut && gameRandom() < 0.07 + ctx.skill * 0.16) {
        const dir = goalX > WORLD_WIDTH / 2 ? -1 : 1;
        const side = actor.y < COURT_CENTER_Y ? -1 : 1;
        actor.aiMode = 'cut';
        actor.aiTargetX = clamp(goalX + dir * 76 * COURT_SCALE, 40, WORLD_WIDTH - 40);
        actor.aiTargetY = clamp(COURT_CENTER_Y + side * 30 * COURT_SCALE, 50, WORLD_HEIGHT - 50);
        actor.aiTimer = 0.88 + ctx.skill * 0.42;
      } else {
        const spot = spacingSpot(actor, goalX, carrier, time);
        actor.aiMode = 'spot';
        actor.aiTargetX = spot.x; actor.aiTargetY = spot.y;
        actor.aiTimer = 0.5 + gameRandom() * 0.4;
      }
    }
    const d = setIntentToward(actor, intent, actor.aiTargetX, actor.aiTargetY, 14);
    intent.turbo = d > 140 * COURT_SCALE && actor.stamina > 28 && gameRandom() < 0.30 + ctx.skill * 0.58;
    return intent;
  }

  // ---------------- defense ----------------
  // Team partitions preserve each roster's player-index order.
  let mark = opponents[actor.index] ?? opponents[0];
  // Switch onto the ball if our man is far and the carrier is unguarded.
  if (carrier && carrier.team !== actor.team) {
    const onBall = teammates.some((t) => t.id !== actor.id &&
      distanceSquared2D(t.x, t.y, carrier.x, carrier.y) < 70 * 70);
    const carrierDistanceSquared = distanceSquared2D(actor.x, actor.y, carrier.x, carrier.y);
    const markDistanceSquared = distanceSquared2D(actor.x, actor.y, mark.x, mark.y);
    if (!onBall && carrierDistanceSquared < markDistanceSquared * 0.49) mark = carrier;
  }
  if (!mark) return intent;
  const guardingBall = mark.hasBall;
  // A successful pump fake can bait the on-ball defender into a mistimed contest.
  if (guardingBall && mark.pumpFakeTimer > 0 && mark.pumpFakeSucceeded &&
      distanceSquared2D(actor.x, actor.y, mark.x, mark.y) < (145 * COURT_SCALE) ** 2 && actor.cooldown <= 0) {
    if (gameRandom() < 0.34 + ctx.skill * 0.28) {
      intent.action = 'block';
      return intent;
    }
  }
  // Low-skill defenders leave more breathing room instead of shadowing perfectly.
  const sag = guardingBall ? 0.13 + (1 - ctx.skill) * 0.06 : 0.38;
  const offset = (guardingBall ? 31 + (1 - ctx.skill) * 16 : 42 + (1 - ctx.skill) * 14) * COURT_SCALE;
  const hx = ownGoalX, hy = COURT_CENTER_Y;
  const toHoopX = hx - mark.x, toHoopY = hy - mark.y;
  const len = Math.max(1, Math.hypot(toHoopX, toHoopY));
  let tx = mark.x + toHoopX / len * offset + toHoopX * sag * 0.3;
  let ty = mark.y + toHoopY / len * offset * 0.6 + toHoopY * sag * 0.3;
  if (!guardingBall && carrier) {
    // Help-side: drift a little toward the ball.
    const helpStrength = 0.10 + ctx.skill * 0.10;
    tx += (carrier.x - tx) * helpStrength;
    ty += (carrier.y - ty) * helpStrength;
  }
  const d = setIntentToward(actor, intent, tx, ty, 6);
  const needsTurbo = d > 150 || (guardingBall && d > 40 && actor.stamina > 25);
  intent.turbo = needsTurbo && gameRandom() < 0.28 + ctx.skill * 0.65;
  if (carrier && carrier.shot && carrier.team !== actor.team) {
    const dcSquared = distanceSquared2D(actor.x, actor.y, carrier.x, carrier.y);
    const blockReach = aiBlockTriggerReach(ctx.skill);
    const reaction = aiBlockReactionDelay(ctx.skill);
    if (dcSquared < blockReach * blockReach && carrier.shot.elapsed > reaction &&
        actor.cooldown <= 0 && actor.z <= 0 && gameRandom() < aiBlockTriggerChance(ctx.skill)) {
      intent.action = 'block';
    }
  } else if (guardingBall &&
      distanceSquared2D(actor.x, actor.y, mark.x, mark.y) < aiStealTriggerReach(ctx.skill) ** 2 &&
      actor.cooldown <= 0) {
    // More active ball pressure at every difficulty, with stronger timing and reach at higher levels.
    if (gameRandom() < aiStealTriggerChance(ctx.skill, actor.profile.stats.defense)) intent.action = 'steal';
  }
  return intent;
}
