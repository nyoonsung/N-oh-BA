import type { TeamId } from './constants';
import type { PlayerProfile } from './players';
import { ANCHOR_X, ANCHOR_Y, BALL_ANCHOR, getBallSprite, getPlayerSprite } from './pixel-sprite';

const bboxCache = new WeakMap<HTMLCanvasElement, { top: number; bottom: number; left: number; right: number }>();

function spriteBounds(sprite: HTMLCanvasElement): { top: number; bottom: number; left: number; right: number } {
  let b = bboxCache.get(sprite);
  if (b) return b;
  const data = sprite.getContext('2d')!.getImageData(0, 0, sprite.width, sprite.height).data;
  let top = sprite.height, bottom = 0, left = sprite.width, right = 0;
  for (let y = 0; y < sprite.height; y += 1) {
    for (let x = 0; x < sprite.width; x += 1) {
      if (data[(y * sprite.width + x) * 4 + 3] > 0) {
        top = Math.min(top, y); bottom = Math.max(bottom, y);
        left = Math.min(left, x); right = Math.max(right, x);
      }
    }
  }
  b = { top, bottom, left, right };
  bboxCache.set(sprite, b);
  return b;
}

/**
 * Draws a roster portrait using the in-game sprite at an integer scale so the
 * pixels stay crisp. 'full' shows the whole body, 'bust' crops to head and
 * torso for small roster cards.
 */
export function drawPlayerPortrait(
  target: HTMLCanvasElement,
  player: PlayerProfile,
  teamIndex: TeamId = 0,
  options: { background?: string; framing?: 'full' | 'bust'; withBall?: boolean } = {}
): void {
  const ctx = target.getContext('2d');
  if (!ctx) return;
  const { background, framing = 'full', withBall = framing === 'full' } = options;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, target.width, target.height);
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, target.width, target.height);
  }
  const sprite = getPlayerSprite(player, teamIndex, 'front', withBall ? 'hold' : 'idle', 0);
  const bounds = spriteBounds(sprite);
  const bodyHeight = bounds.bottom - bounds.top + 1;
  let scale: number;
  let originX: number;
  let originY: number;
  if (framing === 'bust') {
    scale = Math.max(1, Math.floor(target.width / 22));
    originX = Math.round(target.width / 2 - ANCHOR_X * scale);
    originY = Math.round(4 - bounds.top * scale);
  } else {
    scale = Math.max(1, Math.floor(Math.min((target.height - 6) / bodyHeight, target.width / 34)));
    originX = Math.round(target.width / 2 - ANCHOR_X * scale);
    originY = Math.round(target.height - 4 - (bounds.bottom + 1) * scale);
    const feetY = originY + ANCHOR_Y * scale;
    ctx.fillStyle = 'rgba(20,14,12,0.28)';
    ctx.beginPath();
    ctx.ellipse(target.width / 2, feetY, 15 * scale, 3.4 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (withBall) {
    const ball = getBallSprite(1);
    const bx = originX + (ANCHOR_X + 13) * scale;
    const by = originY + (ANCHOR_Y - 22) * scale;
    ctx.drawImage(ball, bx - BALL_ANCHOR * scale, by - BALL_ANCHOR * scale, ball.width * scale, ball.height * scale);
  }
  ctx.drawImage(sprite, originX, originY, sprite.width * scale, sprite.height * scale);
  ctx.restore();
}
