export interface RandomState { value: number }

let activeRandom: (() => number) | null = null;

export function gameRandom(): number {
  return activeRandom ? activeRandom() : Math.random();
}

/** Gives all peers the same simulation random stream while a game step runs. */
export function withSeededRandom<T>(state: RandomState, run: () => T): T {
  const previous = activeRandom;
  activeRandom = () => {
    let value = state.value >>> 0;
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    state.value = value >>> 0 || 0x6d2b79f5;
    return state.value / 0x1_0000_0000;
  };
  try {
    return run();
  } finally {
    activeRandom = previous;
  }
}
