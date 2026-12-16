export type PassKey = 'r' | 'x';

export interface GameActionKeys {
  passPressed: boolean;
  shootPressed: boolean;
  shootHeld: boolean;
  shootReleased: boolean;
}

/** Invalid or missing stored values safely fall back to the non-conflicting R binding. */
export function normalizePassKey(value: string | null | undefined): PassKey {
  return value === 'x' ? 'x' : 'r';
}

/**
 * Maps keyboard and virtual touch edges to the same gameplay actions.
 * When X is the pass key, Space becomes the keyboard shoot/block key.
 * Virtual touch actions stay separate, so the on-screen pad never inherits keyboard conflicts.
 */
export function mapGameActionKeys(
  passKey: PassKey,
  pressed: ReadonlySet<string>,
  isHeld: (key: string) => boolean,
  released: ReadonlySet<string>
): GameActionKeys {
  const shootKey = passKey === 'x' ? ' ' : 'x';
  return {
    passPressed: pressed.has(passKey) || pressed.has('touch-pass'),
    shootPressed: pressed.has(shootKey) || pressed.has('touch-shoot'),
    shootHeld: isHeld(shootKey) || isHeld('touch-shoot'),
    shootReleased: released.has(shootKey) || released.has('touch-shoot')
  };
}

export function getShootKeyLabel(passKey: PassKey): string {
  return passKey === 'x' ? 'SPACE' : 'X / SPACE';
}
