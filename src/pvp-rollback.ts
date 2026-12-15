/**
 * Rollback netcode for online PVP.
 *
 * The previous model waited for the room to pair both players' inputs before a frame
 * could run, so every action was delayed by a full network round trip and any late
 * packet froze the whole match. Here the local player's input is simulated at once,
 * the opponent's input is predicted (their last confirmed input, held), and when the
 * room's paired frames arrive the engine rewinds to the last confirmed state and
 * replays. Both peers still advance only on room-confirmed inputs, so the confirmed
 * state stays identical on both screens.
 */

export interface RollbackInput {
  moveX: number;
  moveY: number;
  turbo: boolean;
  passPressed: boolean;
  shootPressed: boolean;
  shootHeld: boolean;
  shootReleased: boolean;
  switchPressed: boolean;
}

export const EMPTY_ROLLBACK_INPUT: Readonly<RollbackInput> = Object.freeze({
  moveX: 0, moveY: 0, turbo: false, passPressed: false, shootPressed: false,
  shootHeld: false, shootReleased: false, switchPressed: false
});

/** Keys whose values are shared, immutable data (player profiles are never mutated by the simulation). */
const SHARED_KEYS = new Set(['profile']);

/** Graph-preserving deep clone of plain simulation data (objects, arrays, Maps, Sets). */
function cloneValue(value: unknown, memo: Map<object, unknown>): unknown {
  if (value === null || typeof value !== 'object') return value;
  const seen = memo.get(value);
  if (seen !== undefined) return seen;
  if (Array.isArray(value)) {
    const copy: unknown[] = new Array(value.length);
    memo.set(value, copy);
    for (let i = 0; i < value.length; i += 1) copy[i] = cloneValue(value[i], memo);
    return copy;
  }
  if (value instanceof Map) {
    const copy = new Map();
    memo.set(value, copy);
    for (const [key, entry] of value) copy.set(cloneValue(key, memo), cloneValue(entry, memo));
    return copy;
  }
  if (value instanceof Set) {
    const copy = new Set();
    memo.set(value, copy);
    for (const entry of value) copy.add(cloneValue(entry, memo));
    return copy;
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return value; // foreign class instance: share it
  const source = value as Record<string, unknown>;
  const copy: Record<string, unknown> = {};
  memo.set(value, copy);
  for (const key in source) {
    const entry = source[key];
    copy[key] = SHARED_KEYS.has(key) ? entry : cloneValue(entry, memo);
  }
  return copy;
}

export type EngineSnapshot = Record<string, unknown>;

/** Copies every own field of a simulation object (private fields included). */
export function captureSimulation(target: object): EngineSnapshot {
  const memo = new Map<object, unknown>();
  const source = target as Record<string, unknown>;
  const snapshot: EngineSnapshot = {};
  for (const key of Object.keys(source)) snapshot[key] = cloneValue(source[key], memo);
  return snapshot;
}

/** Writes a snapshot back. The snapshot itself is cloned again so it can be restored repeatedly. */
export function restoreSimulation(target: object, snapshot: EngineSnapshot): void {
  const memo = new Map<object, unknown>();
  const destination = target as Record<string, unknown>;
  for (const key of Object.keys(snapshot)) destination[key] = cloneValue(snapshot[key], memo);
}

export interface RollbackCallbacks<S> {
  /** Runs one fixed step. `replay` is true for a frame that has already been shown once. */
  step(frame: number, home: RollbackInput, away: RollbackInput, replay: boolean): void;
  capture(): S;
  restore(snapshot: S): void;
  /** False once the match result is reached. */
  isPlaying(): boolean;
}

export interface RollbackHooks {
  /** Called just before the live (predicted) state is discarded. */
  beforeRollback?(): void;
  /** Called once the replay has caught back up to the frame that was on screen. */
  afterReplay?(): void;
}

export interface RollbackAdvanceResult {
  rolledBack: boolean;
  confirmedFrames: number;
  predictedFrames: number;
}

function copyInput(target: RollbackInput, source: RollbackInput): void {
  target.moveX = source.moveX; target.moveY = source.moveY; target.turbo = source.turbo;
  target.passPressed = source.passPressed; target.shootPressed = source.shootPressed;
  target.shootHeld = source.shootHeld; target.shootReleased = source.shootReleased;
  target.switchPressed = source.switchPressed;
}

function sameInput(a: RollbackInput, b: RollbackInput): boolean {
  return a.moveX === b.moveX && a.moveY === b.moveY && a.turbo === b.turbo &&
    a.passPressed === b.passPressed && a.shootPressed === b.shootPressed &&
    a.shootHeld === b.shootHeld && a.shootReleased === b.shootReleased &&
    a.switchPressed === b.switchPressed;
}

interface FrameSlot { frame: number; home: RollbackInput; away: RollbackInput }
interface InputSlot { frame: number; input: RollbackInput }

export interface RollbackOptions {
  /** Most frames the local simulation may run ahead of the last confirmed frame. */
  maxPredictionFrames?: number;
  capacity?: number;
}

export class RollbackSession<S> {
  readonly localTeam: 0 | 1;
  readonly maxPredictionFrames: number;
  private readonly capacity: number;
  private readonly confirmedQueue: FrameSlot[];
  private readonly localInputs: InputSlot[];
  private readonly predictedRemote: InputSlot[];
  private readonly lastRemote: RollbackInput = { ...EMPTY_ROLLBACK_INPUT };
  private readonly remoteGuess: RollbackInput = { ...EMPTY_ROLLBACK_INPUT };
  private snapshot: S;
  /** Number of room-confirmed frames applied to `snapshot`. */
  confirmedFrame = 0;
  /** Number of frames simulated in the live (possibly predicted) state. */
  simFrame = 0;
  /** Number of local input frames recorded. */
  localFrame = 0;
  private highestSimulated = 0;
  /** True once a confirmed remote input differs from the guess used to simulate it. */
  private mispredicted = false;
  rollbacks = 0;
  mispredictedRollbacks = 0;

  constructor(private readonly callbacks: RollbackCallbacks<S>, localTeam: 0 | 1, options: RollbackOptions = {}) {
    this.localTeam = localTeam;
    this.maxPredictionFrames = Math.max(1, Math.floor(options.maxPredictionFrames ?? 20));
    this.capacity = Math.max(this.maxPredictionFrames * 4, Math.floor(options.capacity ?? 600));
    this.confirmedQueue = Array.from({ length: this.capacity }, () => ({
      frame: -1, home: { ...EMPTY_ROLLBACK_INPUT }, away: { ...EMPTY_ROLLBACK_INPUT }
    }));
    this.localInputs = Array.from({ length: this.capacity }, () => ({ frame: -1, input: { ...EMPTY_ROLLBACK_INPUT } }));
    this.predictedRemote = Array.from({ length: this.capacity }, () => ({ frame: -1, input: { ...EMPTY_ROLLBACK_INPUT } }));
    this.snapshot = callbacks.capture();
  }

  /** Local frames may only be produced this far ahead of the confirmed state. */
  canAddLocalInput(): boolean {
    return this.localFrame < this.confirmedFrame + this.maxPredictionFrames;
  }

  addLocalInput(input: RollbackInput): number {
    const frame = this.localFrame;
    const slot = this.localInputs[frame % this.capacity];
    slot.frame = frame;
    copyInput(slot.input, input);
    this.localFrame += 1;
    return frame;
  }

  addConfirmedFrame(frame: number, home: RollbackInput, away: RollbackInput): boolean {
    if (!Number.isSafeInteger(frame) || frame < this.confirmedFrame || frame >= this.confirmedFrame + this.capacity) return false;
    const slot = this.confirmedQueue[frame % this.capacity];
    if (slot.frame !== -1 && slot.frame !== frame && slot.frame >= this.confirmedFrame) return false;
    slot.frame = frame;
    copyInput(slot.home, home);
    copyInput(slot.away, away);
    return true;
  }

  hasConfirmedFrame(frame: number): boolean {
    return this.confirmedQueue[frame % this.capacity].frame === frame;
  }

  private localInputFor(frame: number): RollbackInput {
    const slot = this.localInputs[frame % this.capacity];
    return slot.frame === frame ? slot.input : EMPTY_ROLLBACK_INPUT;
  }

  private guessRemote(frame: number): RollbackInput {
    // Hold the last confirmed stick and shot-button state; one-shot button edges are never repeated.
    const guess = this.remoteGuess;
    copyInput(guess, this.lastRemote);
    guess.passPressed = false; guess.shootPressed = false; guess.shootReleased = false; guess.switchPressed = false;
    const record = this.predictedRemote[frame % this.capacity];
    record.frame = frame;
    copyInput(record.input, guess);
    return guess;
  }

  private runStep(frame: number, home: RollbackInput, away: RollbackInput): void {
    const replay = frame < this.highestSimulated;
    this.callbacks.step(frame, home, away, replay);
    if (frame + 1 > this.highestSimulated) this.highestSimulated = frame + 1;
  }

  /**
   * Applies newly confirmed frames (rewinding if the screen was ahead of them) and then
   * predicts forward to `targetFrame`, never past the local inputs that exist.
   */
  advance(targetFrame: number, hooks: RollbackHooks = {}, maxPredictedSteps = Infinity): RollbackAdvanceResult {
    const result: RollbackAdvanceResult = { rolledBack: false, confirmedFrames: 0, predictedFrames: 0 };
    const shownFrame = this.simFrame;
    if (this.hasConfirmedFrame(this.confirmedFrame) && this.callbacks.isPlaying()) {
      // Check whether every guess used for the frames now being confirmed was right.
      let frame = this.confirmedFrame;
      let guessesHeld = !this.mispredicted;
      while (guessesHeld && frame < this.simFrame && this.hasConfirmedFrame(frame)) {
        const slot = this.confirmedQueue[frame % this.capacity];
        const remote = this.localTeam === 0 ? slot.away : slot.home;
        const guess = this.predictedRemote[frame % this.capacity];
        if (guess.frame !== frame || !sameInput(guess.input, remote)) guessesHeld = false;
        frame += 1;
      }
      if (this.simFrame !== this.confirmedFrame) {
        hooks.beforeRollback?.();
        this.callbacks.restore(this.snapshot);
        this.simFrame = this.confirmedFrame;
        result.rolledBack = true;
        this.rollbacks += 1;
        if (!guessesHeld) this.mispredictedRollbacks += 1;
      }
      this.mispredicted = false;
      while (this.hasConfirmedFrame(this.simFrame) && this.callbacks.isPlaying()) {
        const slot = this.confirmedQueue[this.simFrame % this.capacity];
        this.runStep(this.simFrame, slot.home, slot.away);
        copyInput(this.lastRemote, this.localTeam === 0 ? slot.away : slot.home);
        slot.frame = -1;
        this.simFrame += 1;
        this.confirmedFrame = this.simFrame;
        result.confirmedFrames += 1;
      }
      this.snapshot = this.callbacks.capture();
    }

    const limit = Math.min(targetFrame, this.localFrame, this.confirmedFrame + this.maxPredictionFrames);
    let replayHookPending = result.rolledBack;
    let steps = 0;
    while (this.simFrame < limit && this.callbacks.isPlaying() && steps < maxPredictedSteps) {
      if (replayHookPending && this.simFrame >= shownFrame) { hooks.afterReplay?.(); replayHookPending = false; }
      const frame = this.simFrame;
      const local = this.localInputFor(frame);
      const remote = this.guessRemote(frame);
      if (this.localTeam === 0) this.runStep(frame, local, remote);
      else this.runStep(frame, remote, local);
      this.simFrame += 1;
      result.predictedFrames += 1;
      steps += 1;
      if (!this.callbacks.isPlaying()) {
        // Never show a final result the room has not confirmed (a late buzzer shot could change it).
        this.callbacks.restore(this.snapshot);
        this.simFrame = this.confirmedFrame;
        break;
      }
    }
    if (replayHookPending) hooks.afterReplay?.();
    return result;
  }

  /** Frames the screen is currently ahead of the room. */
  get predictionDepth(): number {
    return this.simFrame - this.confirmedFrame;
  }
}
