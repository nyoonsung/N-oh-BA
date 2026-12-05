export interface RandomState { value: number }

let activeRandomState: RandomState | null = null;

/** Swap the deterministic stream without allocating a callback in the PVP frame loop. */
export function swapGameRandomState(state: RandomState | null): RandomState | null {
  const previous = activeRandomState;
  activeRandomState = state;
  return previous;
}

export function gameRandom(): number {
  const state = activeRandomState;
  if (!state) return Math.random();
  let value = state.value >>> 0;
  value ^= value << 13;
  value ^= value >>> 17;
  value ^= value << 5;
  state.value = value >>> 0 || 0x6d2b79f5;
  return state.value / 0x1_0000_0000;
}

/** Gives all peers the same simulation random stream while a game step runs. */
export function withSeededRandom<T>(state: RandomState, run: () => T): T {
  // Swap a state reference rather than allocating a new random callback for every
  // deterministic frame. Nested calls still restore the previous stream.
  const previous = swapGameRandomState(state);
  try {
    return run();
  } finally {
    swapGameRandomState(previous);
  }
}
