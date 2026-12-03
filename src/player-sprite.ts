import { SKIN_COLORS, TEAM_COLORS, type TeamId } from './constants';
import type { PlayerProfile } from './players';

export type PlayerSpriteView = 'front' | 'side-left' | 'side-right' | 'back';
export type PlayerSpritePose = 'idle' | 'run' | 'dribble' | 'shoot' | 'dunk' | 'jump' | 'block' | 'pass';

export interface PlayerSpriteOptions {
  centerX: number;
  feetY: number;
  heightPx: number;
  teamIndex: TeamId;
  view?: PlayerSpriteView;
  pose?: PlayerSpritePose;
  time?: number;
  carryBall?: boolean;
}

const INK = '#17151a';
const INK_SOFT = '#342522';
const SOCK_WHITE = '#f4f0e8';

const PIXEL_DIGITS: Record<string, string[]> = {
  '0': ['01110','11011','11011','11011','11011','11011','01110'],
  '1': ['00100','01100','00100','00100','00100','00100','01110'],
  '2': ['01110','11011','00011','00110','01100','11000','11111'],
  '3': ['11110','00011','00011','01110','00011','00011','11110'],
  '4': ['00011','00111','01011','10011','11111','00011','00011'],
  '5': ['11111','11000','11000','11110','00011','00011','11110'],
  '6': ['00111','01100','11000','11110','11011','11011','01110'],
  '7': ['11111','00011','00110','00100','01100','01100','01100'],
  '8': ['01110','11011','11011','01110','11011','11011','01110'],
  '9': ['01110','11011','11011','01111','00011','00110','11100']
};

function shoeAccent(number: number, glow: string): string {
  const accents = [glow, '#d94349', '#e3bd46', '#4c8ee8', '#f1eee8'];
  return accents[number % accents.length] ?? glow;
}

function drawPixelNumber(
  paint: (x: number, y: number, w: number, h: number, color: string) => void,
  value: number,
  x: number,
  y: number,
  color: string,
  shadow: string
): void {
  const digits = String(Math.abs(value)).slice(-2);
  const glyphWidth = 5;
  const gap = 1;
  const width = digits.length * glyphWidth + (digits.length - 1) * gap;
  const start = x - Math.floor(width / 2);
  for (let d = 0; d < digits.length; d += 1) {
    const rows = PIXEL_DIGITS[digits[d]] ?? PIXEL_DIGITS['0'];
    for (let row = 0; row < rows.length; row += 1) {
      for (let col = 0; col < glyphWidth; col += 1) {
        if (rows[row][col] === '1') {
          paint(start + d * (glyphWidth + gap) + col, y + row, 1, 1, shadow);
          paint(start + d * (glyphWidth + gap) + col, y + row - 0.5, 1, 1, color);
        }
      }
    }
  }
}

/**
 * Shared 64x96 sprite model.
 * A single front portrait is used in roster selection; direction changes are
 * reserved for live movement in the match, using this same character design.
 */
export function drawPlayerSprite(
  ctx: CanvasRenderingContext2D,
  player: PlayerProfile,
  options: PlayerSpriteOptions
): void {
  const {
    centerX,
    feetY,
    heightPx,
    teamIndex,
    view = 'front',
    pose = 'idle',
    time = 0,
    carryBall = false
  } = options;

  const app = player.appearance;
  const team = TEAM_COLORS[teamIndex];
  const depthScale = Math.max(0.35, heightPx / 96);
  const scaleY = depthScale;
  const scaleX = depthScale * app.bodyWidth * 0.84 * (
    view === 'side-left' || view === 'side-right' ? 0.74 : 1
  );
  const left = centerX - 32 * scaleX;
  const top = feetY - heightPx;
  const mirror = view === 'side-left' ? -1 : 1;
  const sideView = view === 'side-left' || view === 'side-right';
  const rearView = view === 'back';
  const skin = SKIN_COLORS[app.skinTone];
  const skinHi = app.skinTone === 'dark' ? '#a97851'
    : app.skinTone === 'brown' ? '#d49a65' : '#ffe2c1';
  const skinMid = app.skinTone === 'dark' ? '#72462c'
    : app.skinTone === 'brown' ? '#a66a40' : '#d99d75';
  const skinShade = app.skinTone === 'dark' ? '#30201c'
    : app.skinTone === 'brown' ? '#603923' : '#996249';
  const hair = app.hairColor;
  const hairHi = app.hairAccentColor;
  const beard = app.facialHairColor;
  const accent = shoeAccent(player.number, team.glow);
  const running = pose === 'run' || pose === 'dribble';
  const stride = running ? Math.round(Math.sin(time * 12.5) * 2.3) : 0;
  const bounce = running ? Math.abs(Math.sin(time * 12.5)) * 1.1 : 0;
  const raised = pose === 'shoot' || pose === 'dunk' || pose === 'jump' || pose === 'block';
  const toward = view === 'side-left' ? -1 : 1;

  const p = (sourceX: number, sourceY: number, w: number, h: number, color: string): void => {
    const x = mirror < 0 ? 64 - sourceX - w : sourceX;
    const rx = Math.round(left + x * scaleX);
    const ry = Math.round(top + (sourceY + bounce) * scaleY);
    const rw = Math.max(1, Math.round(w * scaleX));
    const rh = Math.max(1, Math.round(h * scaleY));
    ctx.fillStyle = color;
    ctx.fillRect(rx, ry, rw, rh);
  };

  const outlineShape = (x: number, y: number, w: number, h: number, fill: string, shade = skinShade): void => {
    p(x - 1, y - 1, w + 2, h + 2, INK);
    p(x, y, w, h, shade);
    p(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2), fill);
    if (w > 5) p(x + 2, y + 2, Math.max(1, Math.floor(w * 0.22)), Math.max(1, h - 4), skinHi);
  };

  const arm = (x: number, y: number, w: number, h: number, bend: number, front: boolean): void => {
    const elbowX = x + bend;
    const elbowY = y + Math.floor(h * 0.48);
    const forearmW = Math.max(6, w - 1);
    // Upper arm with a shoulder cap, biceps highlight and elbow contour.
    outlineShape(x, y, w, Math.ceil(h * 0.54), skin, skinShade);
    p(x + 2, y + 2, Math.max(2, w - 4), Math.max(2, Math.floor(h * 0.22)), skinHi);
    p(elbowX - 1, elbowY - 1, w + 2, 4, INK);
    p(elbowX, elbowY, w, 3, skinMid);
    // Forearm tapers slightly toward the wrist.
    p(elbowX - 1, elbowY + 2, forearmW + 2, h - (elbowY - y) - 3, INK);
    p(elbowX, elbowY + 3, forearmW, h - (elbowY - y) - 5, skin);
    p(elbowX + 1, elbowY + 4, 2, Math.max(2, h - (elbowY - y) - 8), skinHi);
    p(elbowX + forearmW - 2, elbowY + 4, 1, Math.max(2, h - (elbowY - y) - 8), skinShade);
    // Player accessories sit at consistent arm landmarks.
    if (app.accessories.armSleeve && y < 46) {
      p(x - 1, y + 2, w + 2, Math.max(5, Math.floor(h * 0.27)), team.dark);
      p(x, y + 3, w, 1, team.trim);
    }
    if (app.accessories.armTattoos) {
      for (let t = 0; t < 4; t += 1) {
        p(elbowX + (t % 2), elbowY + 5 + t * 2, Math.max(2, w - 4), 1, '#30252a');
      }
    }
    if (app.accessories.wristbands && front) {
      p(elbowX - 1, y + h - 5, w + 2, 4, '#f4f0e8');
      p(elbowX, y + h - 4, w, 1, '#9aa8b7');
    }
  };

  const drawBall = (bx: number, by: number): void => {
    p(bx - 9, by - 9, 18, 18, INK);
    p(bx - 8, by - 8, 16, 16, '#a94a21');
    p(bx - 7, by - 7, 14, 14, '#e87527');
    p(bx - 5, by - 6, 7, 3, '#ffb65c');
    p(bx - 2, by - 3, 4, 2, '#f99736');
    p(bx - 1, by - 1, 2, 11, '#5e3324');
    p(bx - 8, by, 16, 2, '#5e3324');
    p(bx + 4, by - 6, 1, 12, '#5e3324');
    p(bx - 5, by + 5, 3, 1, '#ffae50');
  };

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Ground shadow is always locked to the projected feet position.
  ctx.fillStyle = 'rgba(24,20,24,0.28)';
  ctx.beginPath();
  ctx.ellipse(centerX, feetY + 1, 19 * scaleX, 4 * scaleY, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rear arm is drawn first so the body overlaps the shoulder naturally.
  if (raised) {
    arm(4, 34, 10, 25, -1, false);
    arm(50, pose === 'shoot' || pose === 'dunk' ? 14 : 31, 10, 28, 1, false);
    p(51, pose === 'shoot' || pose === 'dunk' ? 10 : 28, 8, 8, skin);
  } else if (pose === 'pass') {
    arm(4, 39, 10, 23, -1, false);
    arm(49, 31, 11, 19, 2, true);
  } else {
    arm(4, 39 + Math.max(0, stride), 10, 24, -1, false);
    arm(50, 39 + Math.max(0, -stride), 10, 24, 1, true);
  }

  // Upper legs, knees and calves use three distinct skin tones.
  p(18 + stride, 70, 13, 18, INK);
  p(20 + stride, 72, 9, 14, skinShade);
  p(21 + stride, 73, 6, 11, skin);
  p(23 + stride, 74, 2, 8, skinHi);
  p(33 - stride, 70, 13, 18, INK);
  p(35 - stride, 72, 9, 14, skinShade);
  p(36 - stride, 73, 6, 11, skin);
  p(38 - stride, 74, 2, 8, skinHi);
  p(19 + stride, 79, 10, 3, skinMid);
  p(34 - stride, 79, 10, 3, skinMid);

  // White socks with ribbing and two-tone high-top basketball shoes.
  p(18 + stride, 81, 13, 9, INK);
  p(20 + stride, 82, 9, 7, SOCK_WHITE);
  p(20 + stride, 83, 9, 1, '#adb8c5');
  p(20 + stride, 86, 9, 2, team.trim);
  p(33 - stride, 81, 13, 9, INK);
  p(35 - stride, 82, 9, 7, SOCK_WHITE);
  p(35 - stride, 83, 9, 1, '#adb8c5');
  p(35 - stride, 86, 9, 2, team.trim);
  p(15 + stride, 88, 20, 7, INK);
  p(17 + stride, 88, 16, 5, '#f3f0e9');
  p(18 + stride, 88, 11, 2, accent);
  p(18 + stride, 91, 14, 1, '#8e9aa8');
  p(15 + stride, 94, 20, 1, '#111722');
  p(30 - stride, 88, 20, 7, INK);
  p(32 - stride, 88, 16, 5, '#f3f0e9');
  p(33 - stride, 88, 11, 2, accent);
  p(33 - stride, 91, 14, 1, '#8e9aa8');
  p(30 - stride, 94, 20, 1, '#111722');
  for (let lace = 0; lace < 4; lace += 1) {
    p(22 + stride + lace, 89 + (lace % 2), 2, 1, '#657387');
    p(37 - stride + lace, 89 + (lace % 2), 2, 1, '#657387');
  }

  // Shorts: separate waistband, side stripe, fold shadows and hem piping.
  p(13, 61, 38, 18, INK);
  p(15, 63, 34, 14, team.shorts);
  p(16, 64, 32, 2, team.dark);
  p(17, 66, 30, 1, team.trim);
  p(17, 68, 3, 7, team.trim);
  p(44, 68, 3, 7, team.trim);
  p(20, 69, 2, 6, 'rgba(255,255,255,0.18)');
  p(40, 69, 2, 6, 'rgba(0,0,0,0.18)');
  p(29, 68, 2, 8, team.dark);
  p(30, 69, 1, 6, 'rgba(255,255,255,0.16)');
  p(15, 76, 19, 2, team.dark);
  p(31, 76, 19, 2, team.dark);

  // Jersey silhouette: broad shoulders, white V-neck, armholes and red/blue body.
  p(9, 33, 46, 34, INK);
  p(12, 35, 40, 30, team.jersey);
  p(14, 36, 36, 2, team.glow);
  p(12, 39, 4, 24, team.dark);
  p(48, 39, 4, 24, team.dark);
  p(15, 38, 3, 23, team.trim);
  p(46, 38, 3, 23, team.trim);
  p(18, 36, 28, 2, team.trim);
  p(25, 34, 14, 5, INK);
  p(28, 35, 8, 4, skinShade);
  p(29, 36, 6, 2, skin);
  p(19, 42, 2, 18, 'rgba(255,255,255,0.17)');
  p(43, 42, 2, 18, 'rgba(0,0,0,0.13)');
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      p(21 + col * 4, 44 + row * 2, 1, 1, 'rgba(255,255,255,0.12)');
    }
  }

  // Front arm changes from resting to ball-handling and shooting poses.
  if (pose === 'shoot' || pose === 'dunk' || pose === 'jump' || pose === 'block') {
    arm(49, 14, 10, 30, 1, true);
    p(49, 9, 10, 9, skin);
  } else if (pose === 'pass') {
    arm(49, 32, 11, 20, 2, true);
  } else if (carryBall || pose === 'dribble') {
    arm(50, 40, 10, 23, 1, true);
    p(50, 59, 9, 5, skinHi);
  } else {
    arm(50, 41, 10, 22, 1, true);
  }

  if (app.accessories.armTattoos) {
    for (let t = 0; t < 5; t += 1) {
      p(6 + (t % 2), 48 + t * 2, 3, 1, '#35262b');
      p(53 - (t % 2), 47 + t * 2, 3, 1, '#35262b');
    }
  }
  if (app.accessories.wristbands) {
    p(49, 58, 11, 3, '#f4f0e8');
    p(50, 59, 9, 1, '#aab4c0');
  }

  // Player-specific head silhouette. The head is deliberately large and sculpted.
  p(24, 27, 16, 10, skinShade);
  p(26, 28, 12, 8, skin);
  p(12, 12, 7, 14, INK);
  p(13, 14, 5, 10, skinShade);
  p(15, 15, 2, 7, skinHi);
  p(45, 12, 7, 14, INK);
  p(46, 14, 5, 10, skinShade);
  p(47, 15, 2, 7, skinHi);

  if (view === 'front') {
    const headHalf = app.headShape === 'square' ? 20 : app.headShape === 'long' ? 17 : 18;
    const headWidth = headHalf * 2;
    p(32 - headHalf - 2, 6, headWidth + 4, 32, INK);
    p(32 - headHalf, 8, headWidth, 28, skinShade);
    p(32 - headHalf + 2, 9, headWidth - 4, 25, skin);
    p(32 - headHalf + 4, 10, headWidth - 9, 4, skinHi);
    p(32 - headHalf + 1, 16, 2, 13, skinShade);
    p(32 + headHalf - 3, 16, 2, 13, skinShade);
    p(32 - headHalf + 4, 31, headWidth - 8, 4, skinShade);
    p(32 - headHalf + 6, 30, headWidth - 12, 3, skin);
    // Cheeks, ears, jaw and subtle highlights.
    p(14, 18, 5, 7, skinMid);
    p(45, 18, 5, 7, skinMid);
    p(15, 18, 2, 4, skinHi);
    p(47, 18, 2, 4, skinHi);
    // Thick expressive brows and large, readable eyes.
    if (app.browStyle === 'unibrow') p(18, 18, 28, 3, beard);
    else if (app.browStyle === 'heavy') {
      p(18, 18, 11, 3, beard);
      p(35, 18, 11, 3, beard);
    } else {
      p(19, 19, 10, 2, hair);
      p(35, 19, 10, 2, hair);
    }
    p(19, 21, 10, 7, '#fff3df');
    p(35, 21, 10, 7, '#fff3df');
    p(21, 22, 5, 5, '#171923');
    p(37, 22, 5, 5, '#171923');
    p(22, 22, 1, 1, '#ffffff');
    p(38, 22, 1, 1, '#ffffff');
    p(30, 24, 4, 6, skinShade);
    p(31, 25, 2, 4, skinHi);
    p(28, 30, 8, 2, '#6f3d34');
    p(29, 30, 6, 1, '#d88970');
    p(17, 28, 4, 2, 'rgba(255,231,203,0.24)');
    p(43, 28, 4, 2, 'rgba(53,31,24,0.18)');
  } else if (sideView) {
    // Actual profile: visible near eye, protruding nose, cheek plane and rear skull.
    p(13, 7, 30, 31, INK);
    p(15, 9, 26, 27, hair);
    p(26, 10, 19, 25, skinShade);
    p(29, 11, 15, 22, skin);
    p(30, 13, 9, 3, skinHi);
    p(36, 19, 9, 3, beard);
    p(38, 22, 8, 7, '#fff3df');
    p(41, 23, 3, 5, '#171923');
    p(44, 25, 5, 4, skinHi);
    p(38, 30, 9, 3, beard);
    p(35, 33, 10, 2, skinShade);
  } else {
    // Back of the head is a true hair silhouette, not a mirrored face.
    p(12, 7, 40, 31, INK);
    p(14, 9, 36, 27, hair);
    p(17, 11, 30, 22, hair);
    p(16, 12, 3, 17, hairHi);
    p(25, 10, 2, 21, 'rgba(255,255,255,0.16)');
    p(36, 11, 2, 21, 'rgba(0,0,0,0.18)');
    p(45, 13, 3, 15, hairHi);
    p(19, 31, 26, 5, skinShade);
    p(21, 32, 22, 3, skin);
  }

  // Hair profiles follow each player's hairstyle and colors.
  switch (app.hairStyle) {
    case 'bald':
      if (view === 'front') {
        p(16, 7, 32, 2, skinShade);
        p(21, 6, 22, 1, skinHi);
      }
      break;
    case 'afro':
      p(8, 1, 48, 16, INK);
      p(10, 1, 44, 13, hair);
      p(13, 0, 35, 5, hairHi);
      for (let c = 0; c < 11; c += 1) {
        p(10 + c * 4, 3 + (c % 3), 2, 3, c % 2 ? hairHi : hair);
      }
      p(8, 9, 4, 8, hair);
      p(52, 9, 4, 8, hair);
      break;
    case 'braids':
      p(12, 3, 40, 12, INK);
      p(14, 3, 36, 9, hair);
      for (let b = 0; b < 6; b += 1) {
        p(14 + b * 6, 9, 3, 18 + (b % 2) * 2, hair);
        p(15 + b * 6, 12, 1, 10, hairHi);
      }
      break;
    case 'dreads':
      p(12, 3, 40, 12, hair);
      for (let d = 0; d < 7; d += 1) {
        p(12 + d * 6, 7, 4, 19 + (d % 3) * 2, INK);
        p(13 + d * 6, 7, 2, 17 + (d % 3) * 2, hair);
        p(13 + d * 6, 11, 1, 8, hairHi);
      }
      break;
    case 'long':
      p(12, 3, 40, 12, INK);
      p(14, 3, 36, 10, hair);
      p(11, 10, 7, 28, INK);
      p(13, 11, 4, 25, hair);
      p(46, 10, 7, 28, INK);
      p(47, 11, 4, 25, hair);
      p(19, 4, 18, 2, hairHi);
      break;
    case 'fade':
      p(13, 4, 38, 10, INK);
      p(15, 4, 34, 7, hair);
      p(16, 10, 5, 4, skinShade);
      p(43, 10, 5, 4, skinShade);
      p(23, 3, 18, 2, hairHi);
      break;
    default:
      p(12, 4, 40, 11, INK);
      p(14, 4, 36, 9, hair);
      p(17, 3, 27, 3, hairHi);
      p(13, 10, 5, 5, hair);
      p(46, 10, 5, 5, hair);
      p(22, 4, 12, 2, hairHi);
  }

  // Headband uses the real fabric colors and an accent stripe.
  if (app.accessories.headband) {
    p(12, 13, 40, 5, INK);
    p(13, 13, 38, 3, app.headbandColor);
    p(13, 15, 38, 1, team.jersey);
    p(14, 13, 2, 3, '#fffdf4');
    p(48, 13, 2, 3, '#fffdf4');
  }

  // Signature facial hair: color, width and shape are individualized.
  if (!rearView) {
    switch (app.beardStyle) {
      case 'full_beard':
        p(17, 28, 30, 9, INK);
        p(19, 29, 26, 7, beard);
        p(22, 30, 20, 4, hairHi);
        p(25, 34, 14, 2, beard);
        break;
      case 'goatee':
        p(28, 31, 9, 6, beard);
        p(30, 31, 5, 2, hairHi);
        break;
      case 'mustache':
        p(22, 28, 9, 3, beard);
        p(34, 28, 9, 3, beard);
        break;
      case 'stubble':
        for (let dot = 0; dot < 10; dot += 1) {
          p(20 + (dot % 5) * 5, 32 + Math.floor(dot / 5) * 2, 2, 1, beard);
        }
        break;
    }
  }

  if (app.accessories.goggles && !rearView) {
    p(17, 20, 13, 8, INK);
    p(34, 20, 13, 8, INK);
    p(19, 22, 9, 3, '#142332');
    p(36, 22, 9, 3, '#142332');
    p(20, 22, 5, 1, '#a9e7ef');
    p(37, 22, 5, 1, '#a9e7ef');
  }

  // Jersey number sits on the chest from the front and the upper back from behind.
  if (view === 'front' || view === 'back') {
    drawPixelNumber(p, player.number, 32, view === 'back' ? 49 : 47, team.trim, team.dark);
  } else {
    p(42, 49, 4, 8, team.trim);
  }
  if (rearView) {
    p(15, 37, 34, 3, team.dark);
    p(17, 39, 30, 1, team.trim);
  }

  // Ball is attached to the near hand for previews; in-game physics draws its own ball.
  if (carryBall) {
    const ballX = view === 'side-left' ? 8 : 55;
    const ballY = 70;
    drawBall(ballX, ballY);
    if (view === 'front' || sideView) {
      p(ballX - (view === 'side-left' ? -5 : 11), 64, 7, 8, skinShade);
      p(ballX - (view === 'side-left' ? -4 : 10), 65, 5, 6, skin);
      p(ballX - (view === 'side-left' ? -3 : 9), 65, 2, 3, skinHi);
    }
  }

  // Small jersey crests, mesh stitches and leg/ankle detail finish the sprite.
  p(17, 41, 5, 5, team.dark);
  p(18, 42, 3, 2, accent);
  p(19, 44, 2, 1, team.trim);
  p(46, 41, 4, 4, team.dark);
  p(47, 42, 2, 1, team.glow);
  p(21, 59, 1, 2, 'rgba(255,255,255,0.22)');
  p(42, 59, 1, 2, 'rgba(0,0,0,0.18)');

  ctx.restore();
}

export function choosePlayerView(vx: number, vy: number, facing: number): PlayerSpriteView {
  if (Math.abs(vy) > Math.max(26, Math.abs(vx) * 1.12)) {
    return vy < 0 ? 'back' : 'front';
  }
  if (Math.abs(vx) > 12) return vx < 0 ? 'side-left' : 'side-right';
  return facing < 0 ? 'side-left' : 'side-right';
}
