export type PassKey = 'z' | 'r';

export interface GameActionKeys {
  passPressed: boolean;
  shootPressed: boolean;
  shootHeld: boolean;
  shootReleased: boolean;
}

/** Keep the original Z binding by default; preserve a valid saved R selection. */
export function normalizePassKey(value: string | null | undefined): PassKey {
  return value === 'r' ? 'r' : 'z';
}

/**
 * Maps keyboard and virtual touch edges to gameplay actions.
 * The selected key controls passing/stealing only; X and Space always remain shoot/block.
 * Virtual touch actions remain separate from keyboard bindings.
 */
export function mapGameActionKeys(
  passKey: PassKey,
  pressed: ReadonlySet<string>,
  isHeld: (key: string) => boolean,
  released: ReadonlySet<string>
): GameActionKeys {
  const shootKeys = ['x', ' '];
  return {
    passPressed: pressed.has(passKey) || pressed.has('touch-pass'),
    shootPressed: shootKeys.some((key) => pressed.has(key)) || pressed.has('touch-shoot'),
    shootHeld: shootKeys.some((key) => isHeld(key)) || isHeld('touch-shoot'),
    shootReleased: shootKeys.some((key) => released.has(key)) || released.has('touch-shoot')
  };
}

export function getShootKeyLabel(): string {
  return 'X / SPACE';
}
