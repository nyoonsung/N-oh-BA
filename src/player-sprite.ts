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

const OUTLINE = '#211b1c';
const SHOE_BASE = '#f4f0e8';

function shoeAccent(number: number, teamGlow: string, teamTrim: string): string {
  const colors = [teamGlow, '#df4d4f', '#e3c54f', '#58a3e8', '#252a38'];
  return colors[number % colors.length] ?? teamTrim;
}

/**
 * Shared 64x96 pixel-art basketball player.
 * The same sprite renderer is used in the roster UI and the live match.
 */
export function drawPlayerSprite(
  ctx: CanvasRenderingContext2D,
  player: PlayerProfile,
  options: PlayerSpriteOptions
): void {
  const {
    centerX, feetY, heightPx, teamIndex, view = 'front',
    pose = 'idle', time = 0, carryBall = false
  } = options;
  const app = player.appearance;
  const team = TEAM_COLORS[teamIndex];
  const scaleY = heightPx / 96;
  const viewScale = view === 'side-left' || view === 'side-right' ? 0.76 : 1;
  const scaleX = scaleY * app.bodyWidth * viewScale;
  const left = centerX - 32 * scaleX;
  const top = feetY - heightPx;
  const mirror = view === 'side-left' ? -1 : 1;
  const skin = SKIN_COLORS[app.skinTone];
  const skinHi = app.skinTone === 'dark' ? '#9b6943' : app.skinTone === 'brown' ? '#c68a54' : '#ffe0bd';
  const skinShadow = app.skinTone === 'dark' ? '#321f1a' : app.skinTone === 'brown' ? '#68402a' : '#a96f55';
  const hair = app.hairColor;
  const hairHi = app.hairAccentColor;
  const beard = app.facialHairColor;
  const accent = shoeAccent(player.number, team.glow, team.trim);
  const run = pose === 'run' || pose === 'dribble';
  const stride = run ? Math.round(Math.sin(time * 13) * 2) : 0;
  const bounce = run ? Math.abs(Math.sin(time * 13)) * 1.2 : 0;
  const raising = pose === 'shoot' || pose === 'dunk' || pose === 'block' || pose === 'jump';
  const isSide = view === 'side-left' || view === 'side-right';
  const isFront = view === 'front';
  const sideForward = view === 'side-left' ? -1 : 1;

  const p = (x: number, y: number, w: number, h: number, color: string): void => {
    const px = mirror < 0 ? 64 - x - w : x;
    const rx = Math.round(left + px * scaleX);
    const ry = Math.round(top + (y + bounce) * scaleY);
    const rw = Math.max(1, Math.round(w * scaleX));
    const rh = Math.max(1, Math.round(h * scaleY));
    ctx.fillStyle = color;
    ctx.fillRect(rx, ry, rw, rh);
  };

  const limb = (x: number, y: number, w: number, h: number, lightX: number): void => {
    p(x - 1, y - 1, w + 2, h + 2, OUTLINE);
    p(x, y, w, h, skinShadow);
    p(x + lightX, y + 1, Math.max(2, w - lightX - 1), Math.max(2, h - 2), skin);
    p(x + lightX, y + 2, 1, Math.max(2, h - 5), skinHi);
  };

  const ball = (bx: number, by: number): void => {
    p(bx - 7, by - 7, 14, 14, '#261c19');
    p(bx - 6, by - 6, 12, 12, '#a84a20');
    p(bx - 5, by - 5, 10, 10, '#e97627');
    p(bx - 3, by - 4, 4, 2, '#ffb65d');
    p(bx - 1, by - 1, 2, 9, '#633621');
    p(bx - 6, by, 12, 1, '#633621');
    p(bx + 3, by - 4, 1, 8, '#633621');
    p(bx - 4, by + 4, 2, 1, '#ffad50');
  };

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Rear arm first, so the torso naturally overlaps its shoulder.
  const armSwing = run ? Math.round(Math.sin(time * 13 + Math.PI) * 4) : 0;
  if (pose === 'block' || pose === 'jump') {
    limb(4, 27, 8, 19, 3);
    limb(52, 27, 8, 19, 3);
    p(3, 24, 9, 7, skin);
    p(52, 24, 9, 7, skin);
  } else if (pose === 'shoot' || pose === 'dunk') {
    limb(5, 39, 9, 20, 3);
    limb(49, 17, 9, 18, 3);
    p(50, 12, 8, 8, skin);
  } else if (pose === 'pass') {
    limb(5, 41, 9, 19, 3);
    limb(49, 36, 10, 15, 3);
    p(56, 32, 7, 7, skin);
  } else {
    limb(5, 40 + armSwing, 9, 19, 3);
    limb(50, 40 - armSwing, 9, 19, 3);
    p(4, 57 + armSwing, 10, 7, skin);
    p(49, 57 - armSwing, 10, 7, skin);
  }

  // Arms have player-specific tattoos, compression sleeves and wrist tape.
  if (app.accessories.armSleeve) {
    p(5, 42, 9, 7, team.dark);
    p(50, 42, 9, 7, team.dark);
    p(6, 43, 7, 1, team.trim);
    p(51, 43, 7, 1, team.trim);
  }
  if (app.accessories.armTattoos) {
    for (let i = 0; i < 4; i += 1) {
      p(7 + (i % 2), 51 + i * 2, 3, 1, '#28232a');
      p(53 - (i % 2), 51 + i * 2, 3, 1, '#28232a');
    }
  }
  if (app.accessories.wristbands) {
    p(4, 58, 11, 3, '#f4efe7');
    p(49, 58, 11, 3, '#f4efe7');
    p(5, 59, 9, 1, '#aeb8c4');
    p(50, 59, 9, 1, '#aeb8c4');
  }

  // Legs: short athletic proportions, visible knees, calves and sock layers.
  p(19 + stride, 72, 12, 16, OUTLINE);
  p(20 + stride, 73, 9, 13, skinShadow);
  p(22 + stride, 74, 5, 11, skin);
  p(24 + stride, 75, 2, 8, skinHi);
  p(34 - stride, 72, 12, 16, OUTLINE);
  p(35 - stride, 73, 9, 13, skinShadow);
  p(36 - stride, 74, 5, 11, skin);
  p(38 - stride, 75, 2, 8, skinHi);
  p(21 + stride, 79, 8, 8, '#f3f0e8');
  p(35 - stride, 79, 8, 8, '#f3f0e8');
  p(21 + stride, 80, 8, 1, '#b9c4d0');
  p(35 - stride, 80, 8, 1, '#b9c4d0');
  p(21 + stride, 84, 8, 2, team.trim);
  p(35 - stride, 84, 8, 2, team.trim);
  p(17 + stride, 86, 17, 8, OUTLINE);
  p(18 + stride, 86, 14, 6, SHOE_BASE);
  p(19 + stride, 86, 9, 2, accent);
  p(20 + stride, 89, 10, 1, '#a9b6c4');
  p(31 - stride, 86, 17, 8, OUTLINE);
  p(32 - stride, 86, 14, 6, SHOE_BASE);
  p(33 - stride, 86, 9, 2, accent);
  p(34 - stride, 89, 10, 1, '#a9b6c4');
  p(17 + stride, 93, 17, 1, '#111722');
  p(31 - stride, 93, 17, 1, '#111722');
  // Toe caps and lace pixels.
  for (let lace = 0; lace < 4; lace += 1) {
    p(24 + stride + lace, 87 + (lace % 2), 2, 1, '#687487');
    p(38 - stride + lace, 87 + (lace % 2), 2, 1, '#687487');
  }

  // Shorts and waistband sit over the hips.
  p(15, 62, 34, 16, OUTLINE);
  p(17, 63, 30, 13, team.shorts);
  p(17, 63, 30, 2, team.dark);
  p(18, 65, 28, 1, team.trim);
  p(18, 67, 2, 7, team.trim);
  p(44, 67, 2, 7, team.trim);
  p(30, 67, 2, 7, 'rgba(255,255,255,0.16)');
  p(21, 70, 1, 5, 'rgba(255,255,255,0.20)');
  p(41, 70, 1, 5, 'rgba(0,0,0,0.20)');

  // Jersey: broad shoulder silhouette, V-neck, piping and breathable fabric.
  p(12, 34, 40, 32, OUTLINE);
  p(14, 35, 36, 29, team.jersey);
  p(12, 38, 4, 23, team.dark);
  p(48, 38, 4, 23, team.dark);
  p(15, 36, 34, 3, team.trim);
  p(16, 39, 3, 22, team.trim);
  p(45, 39, 3, 22, team.trim);
  p(20, 38, 24, 2, actorTeamHighlight(teamIndex));
  // V-neck rim and center stitching.
  p(27, 35, 10, 3, team.dark);
  p(29, 36, 6, 4, skinShadow);
  p(30, 37, 4, 3, skin);
  p(18, 43, 2, 16, 'rgba(255,255,255,0.18)');
  p(44, 43, 2, 16, 'rgba(0,0,0,0.14)');
  for (let row = 0; row < 7; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      p(21 + col * 4, 43 + row * 2, 1, 1, 'rgba(255,255,255,0.11)');
    }
  }

  // The chest / back number is an actual jersey mark, not an arbitrary stripe.
  ctx.fillStyle = team.trim;
  ctx.font = '900 11px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const numberY = view === 'back' ? 55 : 52;
  if (view !== 'side-left' && view !== 'side-right') {
    p(25, numberY - 6, 14, 14, team.dark);
    ctx.lineWidth = 2;
    ctx.strokeStyle = team.dark;
    ctx.strokeText(String(player.number), left + 32 * scaleX, top + (numberY + 0.2) * scaleY);
    ctx.fillStyle = team.trim;
    ctx.fillText(String(player.number), left + 32 * scaleX, top + numberY * scaleY, 15 * scaleX);
  } else {
    p(30, 49, 12, 9, team.dark);
    ctx.fillStyle = team.trim;
    ctx.font = '900 8px monospace';
    ctx.fillText(String(player.number), left + 32 * scaleX, top + 54 * scaleY, 9 * scaleX);
  }
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  // Small crest, position mark, mesh seams and trim badges.
  p(19, 41, 6, 6, team.dark);
  p(20, 42, 4, 2, team.glow);
  p(21, 45, 2, 1, team.trim);
  p(41, 42, 5, 4, team.dark);
  p(42, 43, 3, 1, accent);

  // Front-view head is large and square with an individually shaped jaw.
  p(25, 28, 14, 9, skinShadow);
  p(27, 29, 10, 7, skin);
  if (view === 'front') {
    const headHalf = app.headShape === 'square' ? 20 : app.headShape === 'long' ? 16 : 18;
    const headW = headHalf * 2;
    p(32 - headHalf - 2, 7, headW + 4, 29, OUTLINE);
    p(32 - headHalf, 8, headW, 27, skinShadow);
    p(32 - headHalf + 2, 9, headW - 4, 24, skin);
    p(32 - headHalf + 4, 10, headW - 9, 3, skinHi);
    p(32 - headHalf + 1, 16, 2, 13, skinShadow);
    p(32 + headHalf - 3, 16, 2, 13, skinShadow);
    p(32 - headHalf + 4, 31, headW - 8, 4, skinShadow);
    p(32 - headHalf + 5, 30, headW - 10, 3, skin);
    p(12, 19, 6, 9, OUTLINE);
    p(13, 20, 4, 7, skinShadow);
    p(14, 21, 2, 5, skinHi);
    p(46, 19, 6, 9, OUTLINE);
    p(47, 20, 4, 7, skinShadow);
    p(48, 21, 2, 5, skin);
    // Brow and eye style are distinct per player profile.
    if (app.browStyle === 'unibrow') p(19, 18, 26, 3, beard);
    else if (app.browStyle === 'heavy') {
      p(19, 18, 10, 3, beard);
      p(35, 18, 10, 3, beard);
    } else {
      p(20, 19, 8, 2, hair);
      p(36, 19, 8, 2, hair);
    }
    p(20, 21, 9, 7, '#fff1d8');
    p(35, 21, 9, 7, '#fff1d8');
    p(22, 22, 4, 5, '#191a22');
    p(37, 22, 4, 5, '#191a22');
    p(23, 22, 1, 1, '#ffffff');
    p(38, 22, 1, 1, '#ffffff');
    p(31, 24, 3, 6, skinShadow);
    p(32, 25, 2, 3, skinHi);
    p(28, 30, 8, 2, '#77443b');
    p(29, 30, 6, 1, '#d88d72');
  } else if (isSide) {
    // A true side profile: one eye, brow ridge, nose projection and rear skull.
    p(15, 9, 26, 27, hair);
    p(25, 10, 19, 24, skinShadow);
    p(28, 11, 16, 21, skin);
    p(30, 12, 9, 2, skinHi);
    p(37, 20, 7, 2, beard);
    p(39, 22, 5, 6, '#fff1d8');
    p(41, 23, 2, 4, '#191a22');
    p(44, 25, 4, 4, skinHi);
    p(39, 30, 8, 2, beard);
    p(37, 33, 8, 2, skinShadow);
  } else {
    // Rear view uses the hair mass, neck and upper-back silhouette, no face.
    p(14, 8, 36, 29, OUTLINE);
    p(16, 9, 32, 25, hair);
    p(19, 11, 26, 21, hair);
    p(18, 11, 2, 18, hairHi);
    p(26, 10, 2, 20, 'rgba(255,255,255,0.12)');
    p(36, 10, 2, 20, 'rgba(0,0,0,0.16)');
    p(44, 12, 2, 16, hairHi);
  }

  // Hair shape, color and texture are taken from each player's signature profile.
  switch (app.hairStyle) {
    case 'bald':
      if (view === 'front') {
        p(15, 7, 34, 3, skinShadow);
        p(21, 6, 22, 1, skinHi);
      }
      break;
    case 'afro':
      p(9, 2, 46, 13, OUTLINE);
      p(11, 1, 42, 12, hair);
      p(14, 0, 34, 4, hairHi);
      for (let i = 0; i < 10; i += 1) p(11 + i * 4, 2 + (i % 3), 2, 2, i % 2 ? hairHi : hair);
      p(9, 7, 4, 8, hair);
      p(51, 7, 4, 8, hair);
      break;
    case 'braids':
      p(13, 3, 38, 10, OUTLINE);
      p(15, 3, 34, 8, hair);
      for (let i = 0; i < 6; i += 1) {
        p(14 + i * 6, 9, 3, 17 + (i % 2) * 3, hair);
        p(15 + i * 6, 12, 1, 8, hairHi);
      }
      break;
    case 'dreads':
      p(13, 3, 38, 9, hair);
      for (let i = 0; i < 7; i += 1) {
        p(12 + i * 6, 6, 4, 17 + (i % 3) * 2, OUTLINE);
        p(13 + i * 6, 7, 2, 15 + (i % 3) * 2, hair);
        p(13 + i * 6, 10, 1, 7, hairHi);
      }
      break;
    case 'long':
      p(13, 3, 38, 10, hair);
      p(12, 9, 6, 28, OUTLINE);
      p(14, 10, 4, 26, hair);
      p(46, 10, 6, 28, OUTLINE);
      p(46, 11, 4, 25, hair);
      p(19, 4, 17, 2, hairHi);
      break;
    case 'fade':
      p(14, 4, 36, 9, OUTLINE);
      p(16, 4, 32, 6, hair);
      p(17, 10, 5, 3, skinShadow);
      p(42, 10, 5, 3, skinShadow);
      p(23, 3, 17, 2, hairHi);
      break;
    default:
      p(13, 4, 38, 10, OUTLINE);
      p(15, 3, 34, 9, hair);
      p(18, 3, 22, 3, hairHi);
      p(14, 10, 5, 4, hair);
      p(45, 10, 5, 4, hair);
  }

  if (app.accessories.headband) {
    p(13, 13, 38, 4, OUTLINE);
    p(14, 13, 36, 3, app.headbandColor);
    p(14, 15, 36, 1, team.jersey);
  }
  if (app.accessories.goggles && view !== 'back') {
    p(18, 21, 12, 7, '#172337');
    p(34, 21, 12, 7, '#172337');
    p(20, 22, 8, 2, '#a9e8ef');
    p(36, 22, 8, 2, '#a9e8ef');
  }

  // Facial hair is applied after the muzzle so it remains unmistakable at sprite scale.
  if (view !== 'back') {
    switch (app.beardStyle) {
      case 'full_beard':
        p(19, 29, 26, 7, OUTLINE);
        p(21, 30, 22, 5, beard);
        p(24, 31, 16, 3, hairHi);
        break;
      case 'goatee':
        p(28, 31, 9, 5, beard);
        p(30, 31, 5, 2, hairHi);
        break;
      case 'mustache':
        p(23, 28, 8, 3, beard);
        p(34, 28, 8, 3, beard);
        break;
      case 'stubble':
        for (let i = 0; i < 8; i += 1) p(22 + i * 3, 32 + (i % 2), 1, 1, beard);
        break;
    }
  }

  // Jerseys and shorts remain identical within the same team.
  // The back view gets a proper centered number rather than a front-only badge.
  if (view === 'back') {
    p(23, 45, 18, 1, team.trim);
    p(24, 48, 16, 17, team.dark);
    ctx.fillStyle = team.trim;
    ctx.font = '900 13px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), left + 32 * scaleX, top + 57 * scaleY);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  // Ball is shown only in portrait / turnaround previews. Live ball is rendered by physics.
  if (carryBall) {
    const ballX = view === 'side-left' ? 8 : view === 'back' ? 54 : 55;
    ball(ballX, 67);
    if (view !== 'back') {
      p(ballX - 10, 65, 8, 5, skinShadow);
      p(ballX - 9, 65, 6, 4, skin);
      p(ballX - 11, 63, 5, 3, skinHi);
    }
  }

  // Small sock badges and side-panel details add a clear team-kit silhouette.
  p(19, 65, 2, 6, team.trim);
  p(44, 65, 2, 6, team.trim);
  p(18, 73, 2, 7, team.glow);
  p(44, 73, 2, 7, team.glow);

  ctx.restore();
}

function actorTeamHighlight(team: TeamId): string {
  return team === 0 ? '#f27b7b' : '#8ec7ff';
}

export function drawPlayerTurnaround(
  ctx: CanvasRenderingContext2D,
  player: PlayerProfile,
  teamIndex: TeamId = 0
): void {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#cfa271';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(255,245,221,0.20)';
  for (let y = 0; y < height; y += 8) ctx.fillRect(0, y, width, 1);
  ctx.fillStyle = 'rgba(55,37,29,0.24)';
  ctx.fillRect(0, height - 16, width, 2);
  const views: Array<{ x: number; view: PlayerSpriteView; label: string }> = [
    { x: width * 0.125, view: 'front', label: '정면' },
    { x: width * 0.375, view: 'side-left', label: '좌측' },
    { x: width * 0.625, view: 'side-right', label: '우측' },
    { x: width * 0.875, view: 'back', label: '후면' }
  ];
  for (const item of views) {
    drawPlayerSprite(ctx, player, {
      centerX: item.x,
      feetY: height - 17,
      heightPx: Math.min(88, height - 28),
      teamIndex,
      view: item.view,
      pose: 'idle',
      time: 0,
      carryBall: true
    });
    ctx.fillStyle = '#2b211f';
    ctx.font = 'bold 9px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(item.label, item.x, height - 3);
  }
  ctx.restore();
}
