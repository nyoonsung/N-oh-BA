export interface AnimationFrameScheduler {
  request(callback: (timestamp: number) => void): number;
  cancel(handle: number): void;
}

export interface AnimationFrameLoop {
  start(): void;
  stop(): void;
  readonly running: boolean;
}

/**
 * Owns exactly one pending animation callback. Generation checks make already-
 * queued callbacks harmless after stop/restart (including tab visibility changes).
 */
export function createFrameLoop(
  onFrame: (timestamp: number) => void,
  scheduler: AnimationFrameScheduler
): AnimationFrameLoop {
  let running = false;
  let generation = 0;
  let pendingHandle: number | null = null;

  const schedule = (token: number): void => {
    if (!running || token !== generation || pendingHandle !== null) return;
    pendingHandle = scheduler.request((timestamp) => {
      if (!running || token !== generation) return;
      pendingHandle = null;
      schedule(token);
      onFrame(timestamp);
    });
  };

  return {
    start(): void {
      if (running) return;
      running = true;
      generation += 1;
      schedule(generation);
    },
    stop(): void {
      if (!running && pendingHandle === null) return;
      running = false;
      generation += 1;
      const handle = pendingHandle;
      pendingHandle = null;
      if (handle !== null) scheduler.cancel(handle);
    },
    get running(): boolean {
      return running;
    }
  };
}
