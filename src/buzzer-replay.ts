export type BuzzerReplayPhase = 'flight' | 'result' | 'return';
export type BuzzerOutcome = 'pending' | 'made' | 'missed';

export interface BuzzerReplay {
  phase: BuzzerReplayPhase;
  outcome: BuzzerOutcome;
  elapsed: number;
  impactTimer: number;
}

export const BUZZER_RESULT_SECONDS = 0.9;
export const BUZZER_RETURN_SECONDS = 0.68;
/** A buzzer shot cannot stay airborne indefinitely; force a miss after its physical flight window. */
export const BUZZER_MAX_FLIGHT_SECONDS = 3.2;
export const BUZZER_ZOOM = 1.42;
export const BUZZER_FLIGHT_ZOOM_SECONDS = 0.46;

const smoothStep = (value: number): number => {
  const t = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
  return t * t * (3 - 2 * t);
};

/** Advances the replay deterministically and carries leftover frame time across phases. */
export function advanceBuzzerReplay(replay: BuzzerReplay | null, delta: number): BuzzerReplay | null {
  if (!replay) return null;
  if (!Number.isFinite(delta) || delta <= 0) return replay;

  const next: BuzzerReplay = {
    ...replay,
    elapsed: Math.max(0, Number.isFinite(replay.elapsed) ? replay.elapsed : 0),
    impactTimer: Math.max(0, (Number.isFinite(replay.impactTimer) ? replay.impactTimer : 0) - delta)
  };
  let remaining = delta;

  while (remaining > 0) {
    if (next.phase === 'flight') {
      const flightRemaining = Math.max(0, BUZZER_MAX_FLIGHT_SECONDS - next.elapsed);
      if (remaining < flightRemaining) {
        next.elapsed += remaining;
        break;
      }
      // A stale/missing shot event must not trap the match in an endless buzzer replay.
      remaining -= flightRemaining;
      next.phase = 'result';
      next.outcome = 'missed';
      next.elapsed = 0;
      next.impactTimer = Math.max(next.impactTimer, 0.32);
      continue;
    }

    const duration = next.phase === 'result' ? BUZZER_RESULT_SECONDS : BUZZER_RETURN_SECONDS;
    const phaseRemaining = Math.max(0, duration - next.elapsed);
    if (remaining < phaseRemaining) {
      next.elapsed += remaining;
      break;
    }

    remaining -= phaseRemaining;
    if (next.phase === 'result') {
      next.phase = 'return';
      next.elapsed = 0;
    } else {
      return null;
    }
  }

  return next;
}

/** A replay can be resolved only once, while its ball is still in flight. */
export function resolveBuzzerReplayState(replay: BuzzerReplay | null, outcome: Exclude<BuzzerOutcome, 'pending'>): BuzzerReplay | null {
  if (!replay || replay.phase !== 'flight') return replay;
  return { phase: 'result', outcome, elapsed: 0, impactTimer: 0.32 };
}

/** Shared camera zoom curve, so the visual sequence can be tested independently. */
export function getBuzzerZoom(replay: BuzzerReplay | null): number {
  if (!replay) return 1;
  if (replay.phase === 'flight') {
    return 1 + (BUZZER_ZOOM - 1) * smoothStep(replay.elapsed / BUZZER_FLIGHT_ZOOM_SECONDS);
  }
  if (replay.phase === 'result') return BUZZER_ZOOM;
  return 1 + (BUZZER_ZOOM - 1) * (1 - smoothStep(replay.elapsed / BUZZER_RETURN_SECONDS));
}
