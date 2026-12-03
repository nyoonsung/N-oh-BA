import { HOOPS, PALETTE, SKIN_COLORS, TEAM_COLORS, VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH, formatClock } from './constants';
import type { GameEngine, Particle } from './game';
import type { Actor } from './physics';
import { localizePlayerName } from './localization';
import { getShotMeterZones, getShotTiming } from './shot-meter';

const CROWD_COLORS = ['#f05a66', '#e9c46a', '#62b8b0', '#668fe1', '#d7dbe5', '#d987bd', '#f4efe0'];
const spectators = Array.from({ length: 175 }, (_, index) => ({
  x: 22 + (index % 35) * 27 + Math.sin(index * 12.3) * 5,
  y: 48 + Math.floor(index / 35) * 13,
  color: CROWD_COLORS[(index * 7 + 3) % CROWD_COLORS.length],
  skin: ['#f5d0b1', '#c68b59', '#8d5524', '#523218'][(index * 3) % 4],
  wave: (index % 5) * 0.35
}));

function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
}

function worldX(x: number): number {
  return 48 + x * 0.72;
}

function worldY(y: number, z = 0): number {
  return 143 + y * 0.42 - z * 0.42;
}

function drawCrowd(ctx: CanvasRenderingContext2D, time: number): void {
  rect(ctx, 0, 0, VIEW_WIDTH, VIEW_HEIGHT, '#111625');
  rect(ctx, 0, 25, VIEW_WIDTH, 100, '#1b263c');
  rect(ctx, 0, 113, VIEW_WIDTH, 17, '#26324a');
  rect(ctx, 0, 126, VIEW_WIDTH, 5, '#50607b');
  for (let row = 0; row < 4; row += 1) {
    for (let x = 0; x < VIEW_WIDTH; x += 42) {
      rect(ctx, x, 35 + row * 19, 26, 2, '#293750');
    }
  }
  for (const person of spectators) {
    const bob = Math.sin(time * 2.1 + person.wave) > 0.84 ? -2 : 0;
    rect(ctx, person.x - 4, person.y + bob, 9, 8, person.skin);
    rect(ctx, person.x - 6, person.y + 8 + bob, 13, 8, person.color);
    rect(ctx, person.x - 7, person.y + 15 + bob, 4, 5, '#313d55');
    rect(ctx, person.x + 3, person.y + 15 + bob, 4, 5, '#313d55');
    // Tiny face, hair and sleeve pixels make the crowd read as individual spectators.
    rect(ctx, person.x - 4, person.y - 1 + bob, 8, 2, '#292531');
    rect(ctx, person.x - 2, person.y + 3 + bob, 1, 1, '#292531');
    rect(ctx, person.x + 2, person.y + 3 + bob, 1, 1, '#292531');
    rect(ctx, person.x - 5, person.y + 9 + bob, 2, 3, '#f1d4a8');
    rect(ctx, person.x + 3, person.y + 9 + bob, 2, 3, '#f1d4a8');
    rect(ctx, person.x - 3, person.y + 9 + bob, 2, 1, 'rgba(255,255,255,.2)');
  }
  rect(ctx, 18, 31, 170, 5, '#f0c76d');
  rect(ctx, 772, 31, 170, 5, '#f0c76d');
  ctx.fillStyle = '#e9e3d3';
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('3대3 아케이드 리그', VIEW_WIDTH / 2, 24);
}

function drawCourt(ctx: CanvasRenderingContext2D, game: GameEngine): void {
  ctx.beginPath();
  ctx.moveTo(48, 143);
  ctx.lineTo(912, 143);
  ctx.lineTo(958, 410);
  ctx.lineTo(2, 410);
  ctx.closePath();
  ctx.fillStyle = '#b66d3f';
  ctx.fill();
  ctx.strokeStyle = '#f3c681';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(63, 151);
  ctx.lineTo(897, 151);
  ctx.lineTo(938, 398);
  ctx.lineTo(22, 398);
  ctx.closePath();
  ctx.fillStyle = '#d08a4d';
  ctx.fill();

  for (let i = 0; i < 16; i += 1) {
    const y = 160 + i * 15;
    ctx.strokeStyle = i % 2 ? 'rgba(105,54,35,0.12)' : 'rgba(255,222,164,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(45 - i * 1.6, y);
    ctx.lineTo(915 + i * 1.6, y);
    ctx.stroke();
  }

  // Perspective plank seams and short grain flecks give the floor a finer pixel-art texture.
  ctx.strokeStyle = 'rgba(103,55,34,0.2)';
  ctx.lineWidth = 1;
  for (let column = 1; column < 15; column += 1) {
    const t = column / 15;
    const topX = 63 + 834 * t;
    const bottomX = 22 + 916 * t;
    ctx.beginPath();
    ctx.moveTo(topX, 151);
    ctx.lineTo(bottomX, 398);
    ctx.stroke();
  }
  for (let fleck = 0; fleck < 54; fleck += 1) {
    const x = 35 + (fleck * 79) % 885;
    const y = 162 + (fleck * 43) % 220;
    rect(ctx, x, y, 2 + (fleck % 3), 1, fleck % 2 ? 'rgba(255,226,175,0.18)' : 'rgba(104,57,37,0.16)');
  }

  // Painted keys and free-throw lanes, like a broadcast-style hardwood court.
  const keyTop = worldY(190);
  const keyBottom = worldY(410);
  const keyHeight = keyBottom - keyTop;
  const paint = 'rgba(57,119,157,0.78)';
  for (const hoopX of [76, 1124]) {
    const leftSide = hoopX < 600;
    const rimX = worldX(hoopX);
    const farX = worldX(leftSide ? 260 : 940);
    const nearX = worldX(leftSide ? 24 : 1176);
    const x = Math.min(nearX, farX);
    const width = Math.abs(farX - nearX);
    ctx.fillStyle = paint;
    ctx.fillRect(x, keyTop, width, keyHeight);
    ctx.fillStyle = 'rgba(198,226,232,0.12)';
    ctx.fillRect(x + 3, keyTop + 3, Math.max(1, width - 6), keyHeight - 6);
    ctx.strokeStyle = 'rgba(255,239,210,0.92)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, keyTop, width, keyHeight);
    const freeThrowX = worldX(leftSide ? 260 : 940);
    ctx.beginPath();
    ctx.moveTo(freeThrowX, keyTop);
    ctx.lineTo(freeThrowX, keyBottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(freeThrowX, (keyTop + keyBottom) / 2, 31, 25, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(rimX, worldY(300), 42, 23, 0, leftSide ? -Math.PI / 2 : Math.PI / 2, leftSide ? Math.PI / 2 : Math.PI * 1.5);
    ctx.stroke();
    // Corner marks and a curved three-point boundary complete both half-courts.
    ctx.beginPath();
    ctx.ellipse(rimX, worldY(300), 194 * 0.72, 172 * 0.42, 0, leftSide ? -Math.PI / 2 : Math.PI / 2, leftSide ? Math.PI / 2 : Math.PI * 1.5);
    ctx.stroke();
    const cornerX = worldX(leftSide ? 205 : 995);
    ctx.beginPath();
    ctx.moveTo(cornerX, keyTop - 31);
    ctx.lineTo(cornerX, keyTop);
    ctx.moveTo(cornerX, keyBottom);
    ctx.lineTo(cornerX, keyBottom + 31);
    ctx.stroke();
  }

  ctx.strokeStyle = '#ffe8b6';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(48, 143);
  ctx.lineTo(912, 143);
  ctx.lineTo(958, 410);
  ctx.lineTo(2, 410);
  ctx.closePath();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(worldX(600), 145);
  ctx.lineTo(worldX(600), 405);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(worldX(600), 276, 56, 43, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(14,29,43,0.3)';
  ctx.beginPath();
  ctx.ellipse(worldX(600), 276, 24, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,236,192,0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(worldX(600), 276, 24, 18, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,245,216,0.82)';
  ctx.font = 'bold 8px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('NB', worldX(600), 279);
  ctx.save();
  ctx.translate(18, 278);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = 'rgba(255,240,208,0.9)';
  ctx.font = 'bold 10px monospace';
  ctx.fillText('N-OH-BA ARENA', 0, 0);
  ctx.restore();

  for (const hoopX of [76, 1124]) {
    const sx = worldX(hoopX);
    const sy = worldY(300);
    const side = hoopX < 600 ? 1 : -1;
    ctx.strokeStyle = 'rgba(255,239,206,0.95)';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx - side * 100, sy - 44, 100, 88);
    ctx.beginPath();
    ctx.ellipse(sx + side * 24, sy, 75, 57, 0, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(sx - side * 8, sy, 31, 23, 0, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
  }

  for (const hoopX of [76, 1124]) {
    const sx = worldX(hoopX);
    const sy = worldY(300);
    const side = hoopX < 600 ? 1 : -1;
    ctx.strokeStyle = '#f4f3ee';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(sx + side * 37, sy - 32);
    ctx.lineTo(sx + side * 37, sy + 32);
    ctx.stroke();
    rect(ctx, sx + side * 36 - 3, sy - 3, 7, 7, '#f8f6e9');
    rect(ctx, sx + side * 34, sy - 27, 3, 2, '#dce4ea');
    rect(ctx, sx + side * 34, sy + 25, 3, 2, '#dce4ea');
    rect(ctx, sx + side * 39, sy - 2, 1, 1, '#8795a8');
    ctx.strokeStyle = '#ed594b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(sx, sy - 1, 14, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,244,214,0.8)';
    ctx.lineWidth = 1;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(sx + i * 5, sy + 1);
      const netSnap = game.scoreFlash > 0 ? Math.sin(game.gameTime * 42 + i * 1.7) * game.scoreFlash * 13 : 0;
      ctx.lineTo(sx + i * 3 + netSnap * 0.22, sy + 20 + netSnap);
      ctx.stroke();
    }
  }

  rect(ctx, 0, 410, VIEW_WIDTH, 130, '#101725');
  rect(ctx, 0, 410, VIEW_WIDTH, 5, '#e3b36c');
  ctx.fillStyle = 'rgba(255,221,157,0.15)';
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('N-OH-BA', VIEW_WIDTH / 2, 488);
  ctx.fillStyle = 'rgba(255,233,194,0.65)';
  ctx.font = '9px monospace';
  ctx.fillText('픽셀 코트 • 3대3 • 쉬운 득점은 없다', VIEW_WIDTH / 2, 507);
}

function drawShadow(ctx: CanvasRenderingContext2D, actor: Actor): void {
  const x = worldX(actor.x);
  const y = worldY(actor.y) + 1;
  const scale = 0.75 + actor.y / WORLD_HEIGHT * 0.15;
  ctx.fillStyle = 'rgba(30,23,27,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y, 10 * actor.profile.appearance.bodyWidth * scale, 3.4 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawHair(ctx: CanvasRenderingContext2D, style: string, x: number, top: number, width: number, skin: string, hairColor = '#1c1c25'): void {
  const dark = hairColor;
  const w = Math.max(7, width);
  switch (style) {
    case 'bald':
      rect(ctx, x - w * 0.42, top + 1, w * 0.84, 2, skin);
      break;
    case 'afro':
      rect(ctx, x - w * 0.58, top - 3, w * 1.16, 7, dark);
      rect(ctx, x - w * 0.68, top, 3, 5, dark);
      rect(ctx, x + w * 0.56, top, 3, 5, dark);
      break;
    case 'braids':
      rect(ctx, x - w * 0.52, top - 2, w * 1.04, 4, dark);
      for (let i = -2; i <= 2; i += 1) rect(ctx, x + i * 3, top + 1, 2, 11 + (i % 2) * 3, dark);
      break;
    case 'dreads':
      rect(ctx, x - w * 0.5, top - 3, w, 5, dark);
      for (let i = -2; i <= 2; i += 1) rect(ctx, x + i * 3, top, 2, 8 + (Math.abs(i) % 2) * 3, dark);
      break;
    case 'long':
      rect(ctx, x - w * 0.5, top - 2, w, 5, '#47352f');
      rect(ctx, x - w * 0.55, top, 3, 13, '#47352f');
      rect(ctx, x + w * 0.43, top, 3, 13, '#47352f');
      break;
    case 'fade':
      rect(ctx, x - w * 0.46, top - 1, w * 0.92, 4, dark);
      rect(ctx, x - w * 0.48, top + 2, 2, 3, dark);
      rect(ctx, x + w * 0.46, top + 2, 2, 3, dark);
      break;
    default:
      rect(ctx, x - w * 0.48, top - 2, w * 0.96, 4, dark);
      rect(ctx, x - w * 0.4, top - 4, w * 0.75, 3, dark);
  }
}

function drawPlayerNameTag(ctx: CanvasRenderingContext2D, actor: Actor, selected: boolean): void {
  const x = worldX(actor.x);
  const y = worldY(actor.y) + 5;
  const name = localizePlayerName(actor.profile.name);
  ctx.save();
  ctx.font = 'bold 7px "Malgun Gothic", sans-serif';
  const width = Math.max(34, Math.min(78, Math.ceil(ctx.measureText(name).width + 10)));
  const left = Math.round(x - width / 2);
  const top = Math.round(y);
  ctx.fillStyle = 'rgba(9,15,25,0.88)';
  ctx.fillRect(left, top, width, 12);
  ctx.fillStyle = TEAM_COLORS[actor.team].jersey;
  ctx.fillRect(left, top, 3, 12);
  if (selected) {
    ctx.strokeStyle = '#ffe45c';
    ctx.lineWidth = 1;
    ctx.strokeRect(left - 1, top - 1, width + 2, 14);
  }
  ctx.fillStyle = '#fff4d8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(name, x + 1, top + 9, width - 7);
  ctx.restore();
}

function drawActor(ctx: CanvasRenderingContext2D, actor: Actor, game: GameEngine): void {
  const profile = actor.profile;
  const app = profile.appearance;
  const team = TEAM_COLORS[actor.team];
  const x = worldX(actor.x);
  const ground = worldY(actor.y, actor.z);
  const scale = 0.73 + actor.y / WORLD_HEIGHT * 0.18;
  const height = 39 * app.heightScale * scale;
  const bodyW = 13.2 * app.bodyWidth * scale;
  const skin = SKIN_COLORS[app.skinTone];
  const running = actor.action === 'run' || actor.action === 'dribble';
  const stride = running ? Math.sin(actor.animTime * 14) * 3.1 * scale : 0;
  const crouch = actor.action === 'shoot' || actor.action === 'dunk' ? 2 * scale : 0;
  const torsoTop = ground - height * 0.73 + crouch;
  const hipY = ground - height * 0.32;
  const headY = ground - height * 0.96 + crouch;
  const headW = bodyW * 0.82;
  const headH = height * 0.2;

  if (game.onFireTeam === actor.team) {
    rect(ctx, x - bodyW, ground + 1, 4, 6, '#ff8b35');
    rect(ctx, x + bodyW - 3, ground - 1, 4, 8, '#ffd34f');
  }

  const shortsH = height * 0.21;
  rect(ctx, x - bodyW * 0.6 - stride * 0.25, hipY, bodyW * 0.48, height * 0.27, skin);
  rect(ctx, x + bodyW * 0.13 + stride * 0.25, hipY, bodyW * 0.48, height * 0.27, skin);
  rect(ctx, x - bodyW * 0.74 - stride * 0.25, ground - 4 * scale, bodyW * 0.66, 4 * scale, '#f1f0e9');
  rect(ctx, x + bodyW * 0.05 + stride * 0.25, ground - 4 * scale, bodyW * 0.66, 4 * scale, '#f1f0e9');
  // Shoe soles, toe caps and sock bands are rendered as separate one-pixel accents.
  rect(ctx, x - bodyW * 0.76 - stride * 0.25, ground - 1 * scale, bodyW * 0.68, 1 * scale, '#aebbd0');
  rect(ctx, x + bodyW * 0.04 + stride * 0.25, ground - 1 * scale, bodyW * 0.68, 1 * scale, '#aebbd0');
  rect(ctx, x - bodyW * 0.68 - stride * 0.25, ground - 3 * scale, 2 * scale, 1 * scale, '#d7e3ed');
  rect(ctx, x + bodyW * 0.48 + stride * 0.25, ground - 3 * scale, 2 * scale, 1 * scale, '#d7e3ed');
  rect(ctx, x - bodyW * 0.38, hipY + height * 0.19, 2 * scale, 2 * scale, '#f5f0df');
  rect(ctx, x + bodyW * 0.27, hipY + height * 0.19, 2 * scale, 2 * scale, '#f5f0df');
  rect(ctx, x - bodyW * 0.72, hipY - 1, bodyW * 1.45, shortsH, team.shorts);
  rect(ctx, x - bodyW * 0.7, hipY + shortsH - 2, bodyW * 1.4, 2, team.trim);
  rect(ctx, x - bodyW * 0.65, hipY + 1, 1 * scale, Math.max(2, shortsH - 3), team.trim);
  rect(ctx, x + bodyW * 0.51, hipY + 1, 1 * scale, Math.max(2, shortsH - 3), team.trim);
  rect(ctx, x - bodyW * 0.18, hipY + 2, 2 * scale, 1 * scale, team.glow);

  const torsoH = height * 0.36;
  rect(ctx, x - bodyW * 0.78, torsoTop, bodyW * 1.56, torsoH, team.jersey);
  rect(ctx, x - bodyW * 0.78, torsoTop, 3 * scale, torsoH, team.dark);
  rect(ctx, x + bodyW * 0.58, torsoTop, 3 * scale, torsoH, team.dark);
  rect(ctx, x - bodyW * 0.68, torsoTop + 2, bodyW * 1.36, 2 * scale, team.trim);
  rect(ctx, x - 2 * scale, torsoTop + 2 * scale, 4 * scale, 4 * scale, team.trim);
  // Collar, piping and tiny fabric highlights add layered uniform construction.
  rect(ctx, x - 2.5 * scale, torsoTop + 1 * scale, 5 * scale, 1 * scale, team.dark);
  rect(ctx, x - bodyW * 0.57, torsoTop + 7 * scale, 1 * scale, torsoH - 11 * scale, 'rgba(255,255,255,0.32)');
  rect(ctx, x + bodyW * 0.48, torsoTop + 7 * scale, 1 * scale, torsoH - 11 * scale, 'rgba(20,25,38,0.2)');
  rect(ctx, x - bodyW * 0.28, torsoTop + torsoH - 3 * scale, 2 * scale, 1 * scale, team.glow);
  ctx.fillStyle = team.dark;
  ctx.font = 'bold ' + Math.max(6, 7 * scale) + 'px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(profile.number), x + 1, torsoTop + torsoH * 0.68 + 1);
  ctx.fillStyle = '#fff5d8';
  ctx.font = 'bold ' + Math.max(6, 7 * scale) + 'px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(profile.number), x, torsoTop + torsoH * 0.68);

  const armY = torsoTop + 4 * scale;
  const armLen = height * 0.29;
  const raisingBoth = actor.action === 'dunk' || actor.action === 'block' || actor.action === 'jump';
  const shooting = actor.action === 'shoot';
  const passing = actor.action === 'pass';
  const runSwing = running ? Math.sin(actor.animTime * 14) * 4 * scale : 0;
  const leftRaise = raisingBoth ? -8 * scale : shooting ? 0 : passing ? -2 * scale : runSwing;
  const rightRaise = raisingBoth ? -8 * scale : shooting ? -10 * scale : passing ? -5 * scale : -runSwing;
  const leftColor = app.accessories.armSleeve ? team.dark : skin;
  const rightColor = app.accessories.armSleeve ? team.dark : skin;
  rect(ctx, x - bodyW * 1.08, armY + leftRaise, bodyW * 0.38, armLen, leftColor);
  rect(ctx, x + bodyW * 0.7, armY + rightRaise, bodyW * 0.38, armLen, rightColor);
  rect(ctx, x - bodyW * 1.08, armY + armLen + leftRaise - 2, bodyW * 0.4, 5 * scale, skin);
  rect(ctx, x + bodyW * 0.7, armY + armLen + rightRaise - 2, bodyW * 0.4, 5 * scale, skin);
  // Matching wrist tape keeps the same-team kit language consistent across both arms.
  rect(ctx, x - bodyW * 1.1, armY + armLen * 0.68 + leftRaise, bodyW * 0.43, 1.5 * scale, team.trim);
  rect(ctx, x + bodyW * 0.68, armY + armLen * 0.68 + rightRaise, bodyW * 0.43, 1.5 * scale, team.trim);
  rect(ctx, x - bodyW * 1.08, armY + armLen * 0.36 + leftRaise, 1 * scale, 2 * scale, 'rgba(255,255,255,0.25)');
  rect(ctx, x + bodyW * 1.02, armY + armLen * 0.36 + rightRaise, 1 * scale, 2 * scale, 'rgba(255,255,255,0.25)');
  if (app.accessories.armSleeve) {
    rect(ctx, x - bodyW * 1.11, armY + armLen * 0.22 + leftRaise, bodyW * 0.44, armLen * 0.55, '#f3eee6');
    rect(ctx, x + bodyW * 0.67, armY + armLen * 0.22 + rightRaise, bodyW * 0.44, armLen * 0.55, '#f3eee6');
  }

  rect(ctx, x - headW * 0.52, headY, headW * 1.04, headH, skin);
  rect(ctx, x - headW * 0.58, headY + headH * 0.35, headW * 1.16, headH * 0.43, skin);
  // Face pixels separate forehead, cheek, nose and expression without changing the silhouette.
  rect(ctx, x - headW * 0.3, headY + headH * 0.12, headW * 0.6, 1 * scale, 'rgba(255,245,220,0.28)');
  rect(ctx, x - headW * 0.58, headY + headH * 0.42, 1 * scale, 2 * scale, 'rgba(48,31,28,0.18)');
  rect(ctx, x + headW * 0.48, headY + headH * 0.42, 1 * scale, 2 * scale, 'rgba(48,31,28,0.18)');
  if (app.beardStyle === 'full_beard') {
    rect(ctx, x - headW * 0.43, headY + headH * 0.68, headW * 0.86, headH * 0.3, '#2a1e1b');
  } else if (app.beardStyle === 'goatee') {
    rect(ctx, x - 2 * scale, headY + headH * 0.75, 4 * scale, 3 * scale, '#2a1e1b');
  } else if (app.beardStyle === 'mustache') {
    rect(ctx, x - 4 * scale, headY + headH * 0.57, 8 * scale, 2 * scale, '#2a1e1b');
  } else if (app.beardStyle === 'stubble') {
    rect(ctx, x - 3 * scale, headY + headH * 0.75, 6 * scale, 1 * scale, '#51403b');
  }
  rect(ctx, x - headW * 0.22, headY + headH * 0.48, 1.5 * scale, 1.5 * scale, '#26212a');
  rect(ctx, x + headW * 0.15, headY + headH * 0.48, 1.5 * scale, 1.5 * scale, '#26212a');
  rect(ctx, x - headW * 0.28, headY + headH * 0.39, 2 * scale, 1 * scale, '#30262a');
  rect(ctx, x + headW * 0.1, headY + headH * 0.39, 2 * scale, 1 * scale, '#30262a');
  rect(ctx, x - 0.5 * scale, headY + headH * 0.58, 1 * scale, 1.5 * scale, '#a66e54');
  drawHair(ctx, app.hairStyle, x, headY + 1, headW, skin, app.hairColor);
  if (app.hairStyle !== 'bald') {
    rect(ctx, x - headW * 0.18, headY - 1, 2 * scale, 1 * scale, '#514047');
    rect(ctx, x + headW * 0.18, headY, 1 * scale, 1 * scale, '#514047');
  }
  if (app.accessories.headband) {
    rect(ctx, x - headW * 0.57, headY + headH * 0.23, headW * 1.14, 3 * scale, '#f2f0e7');
    rect(ctx, x + headW * 0.42, headY + headH * 0.2, 3 * scale, 4 * scale, team.jersey);
  }
  if (app.accessories.goggles) {
    rect(ctx, x - headW * 0.5, headY + headH * 0.38, headW * 0.43, 4 * scale, '#161d2b');
    rect(ctx, x + headW * 0.08, headY + headH * 0.38, headW * 0.43, 4 * scale, '#161d2b');
    rect(ctx, x - headW * 0.08, headY + headH * 0.48, headW * 0.16, 1.5 * scale, '#a6e1ef');
  }

  if (actor.id === game.controlledId) {
    const markerY = worldY(actor.y) + 9;
    ctx.fillStyle = '#ffe45c';
    ctx.beginPath();
    ctx.moveTo(x, markerY - 5);
    ctx.lineTo(x - 6, markerY + 3);
    ctx.lineTo(x + 6, markerY + 3);
    ctx.closePath();
    ctx.fill();
    rect(ctx, x - 18, headY - 17, 36, 4, '#182033');
    rect(ctx, x - 17, headY - 16, 34 * (actor.stamina / 100), 2, '#9be56c');
    ctx.fillStyle = '#fff5d8';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(localizePlayerName(profile.name), x, headY - 22);
  }

  if (game.onFireTeam === actor.team) {
    const flicker = Math.sin(game.gameTime * 23 + actor.x) > 0;
    rect(ctx, x - bodyW - 2, torsoTop + torsoH - 5, 3, flicker ? 7 : 4, '#ff8b35');
  }
  drawPlayerNameTag(ctx, actor, actor.id === game.controlledId);
}

function drawBall(ctx: CanvasRenderingContext2D, ball: NonNullable<GameEngine['ball']>, time: number, game: GameEngine): void {
  const x = worldX(ball.x);
  const y = worldY(ball.y, ball.z);
  const bounce = ball.mode === 'held' ? Math.sin(time * 11) * 1.5 : 0;
  rect(ctx, x - 5, y - 5 + bounce, 10, 10, '#f18a35');
  rect(ctx, x - 4, y - 4 + bounce, 8, 2, '#ffb35b');
  rect(ctx, x - 3, y - 3 + bounce, 2, 1, '#ffd08a');
  rect(ctx, x - 1, y - 5 + bounce, 2, 10, '#653728');
  rect(ctx, x - 5, y - 1 + bounce, 10, 2, '#653728');
  rect(ctx, x + 3, y - 3 + bounce, 2, 2, '#d76b2c');
  rect(ctx, x + 1, y + 2 + bounce, 2, 1, '#b9572b');
  rect(ctx, x - 3, y + 3 + bounce, 1, 1, '#ffd08a');
  const owner = ball.ownerId ? game.actors.find((actor) => actor.id === ball.ownerId) : undefined;
  if (owner && game.onFireTeam === owner.team) {
    const flicker = Math.sin(time * 26) > 0;
    rect(ctx, x - 9, y + 3, 3, flicker ? 5 : 3, '#ff7542');
    rect(ctx, x + 6, y - 6, 3, flicker ? 5 : 3, '#ffd45b');
    rect(ctx, x - 2, y - 9, 3, 3, '#ff9b43');
  }
  if (ball.mode === 'shot' && ball.age < 0.75) {
    rect(ctx, x - 8, y + 4, 2, 2, 'rgba(255,220,139,0.8)');
    rect(ctx, x - 11, y + 7, 2, 2, 'rgba(255,220,139,0.45)');
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (const particle of particles) {
    const alpha = Math.max(0, particle.life / particle.maxLife);
    ctx.globalAlpha = alpha;
    const x = worldX(particle.x);
    const y = worldY(particle.y, particle.z);
    rect(ctx, x - particle.size / 2, y - particle.size / 2, particle.size, particle.size, particle.color);
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx: CanvasRenderingContext2D, game: GameEngine): void {
  ctx.fillStyle = 'rgba(10,15,26,0.94)';
  ctx.fillRect(285, 9, 390, 75);
  ctx.strokeStyle = '#f0c66f';
  ctx.lineWidth = 2;
  ctx.strokeRect(285, 9, 390, 75);
  rect(ctx, 296, 18, 4, 54, TEAM_COLORS[0].jersey);
  rect(ctx, 660, 18, 4, 54, TEAM_COLORS[1].jersey);

  ctx.textAlign = 'left';
  ctx.fillStyle = TEAM_COLORS[0].glow;
  ctx.font = 'bold 10px monospace';
  ctx.fillText('홈팀', 310, 28);
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 29px monospace';
  ctx.fillText(String(game.score[0]).padStart(2, '0'), 310, 62);

  ctx.textAlign = 'right';
  ctx.fillStyle = TEAM_COLORS[1].glow;
  ctx.font = 'bold 10px monospace';
  ctx.fillText('원정팀', 650, 28);
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 29px monospace';
  ctx.fillText(String(game.score[1]).padStart(2, '0'), 650, 62);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f1c66f';
  ctx.font = 'bold 9px monospace';
  ctx.fillText(game.quarter + '쿼터', 480, 25);
  ctx.fillStyle = '#fff4d8';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(formatClock(game.timeLeft), 480, 52);
  ctx.fillStyle = game.shotClock <= 5 ? '#ff6a64' : '#9be56c';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('공격 ' + String(Math.ceil(game.shotClock)).padStart(2, '0'), 480, 72);

  if (game.onFireTeam !== null) {
    ctx.fillStyle = '#ff9145';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('🔥 불타오른다!', 480, 98);
  }
}

function drawShotMeter(ctx: CanvasRenderingContext2D, game: GameEngine): void {
  if (!game.shotCharge) return;
  const shooter = game.actors.find((actor) => actor.id === game.shotCharge!.actorId);
  if (!shooter) return;
  const attacksRight = (shooter.team === 0) !== (game.quarter === 2);
  const hoop = attacksRight ? HOOPS.right : HOOPS.left;
  const distance = Math.hypot(shooter.x - hoop.x, shooter.y - hoop.y);
  const zones = getShotMeterZones(distance);
  const timing = getShotTiming(distance, game.shotCharge.position);
  const width = 142;
  const height = 13;
  const left = Math.max(9, Math.min(VIEW_WIDTH - width - 9, worldX(shooter.x) - width / 2));
  const top = Math.max(112, Math.min(380, worldY(shooter.y) - 67));
  const center = left + width / 2;
  const greenWidth = zones.greenHalf * width;
  const orangeWidth = zones.orangeHalf * width;
  ctx.save();
  ctx.fillStyle = 'rgba(7,12,21,0.94)';
  ctx.fillRect(left - 4, top - 17, width + 8, height + 24);
  ctx.strokeStyle = '#f4dfac';
  ctx.lineWidth = 1;
  ctx.strokeRect(left - 4, top - 17, width + 8, height + 24);
  ctx.fillStyle = '#777d86';
  ctx.fillRect(left, top, width, height);
  ctx.fillStyle = '#e18b36';
  ctx.fillRect(center - orangeWidth, top, orangeWidth - greenWidth, height);
  ctx.fillRect(center + greenWidth, top, orangeWidth - greenWidth, height);
  ctx.fillStyle = '#63d66c';
  ctx.fillRect(center - greenWidth, top, greenWidth * 2, height);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(left, top, width, 2);
  const needleX = left + game.shotCharge.position * width;
  ctx.fillStyle = '#fff5df';
  ctx.fillRect(Math.round(needleX) - 2, top - 4, 4, height + 8);
  ctx.fillStyle = timing === 'green' ? '#79f38a' : timing === 'orange' ? '#ffb04e' : '#c4c8cc';
  ctx.fillRect(Math.round(needleX) - 1, top - 3, 2, height + 6);
  ctx.fillStyle = '#fff1cf';
  ctx.textAlign = 'center';
  ctx.font = 'bold 9px "Malgun Gothic", sans-serif';
  ctx.fillText('슛 타이밍  ·  X를 놓으세요', left + width / 2, top - 6);
  ctx.restore();
}

export function renderGame(ctx: CanvasRenderingContext2D, game: GameEngine): void {
  ctx.save();
  if (game.cameraShake > 0) {
    const shake = game.cameraShake * 24;
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  }
  drawCrowd(ctx, game.gameTime);
  drawCourt(ctx, game);

  ctx.save();
  const zoom = 1 + game.cameraZoomPulse;
  if (zoom > 1.001) {
    ctx.translate(VIEW_WIDTH / 2, VIEW_HEIGHT / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-VIEW_WIDTH / 2, -VIEW_HEIGHT / 2);
  }

  for (const actor of game.actors) drawShadow(ctx, actor);

  const drawables: Array<{ y: number; draw: () => void }> = game.actors.map((actor) => ({
    y: actor.y,
    draw: () => drawActor(ctx, actor, game)
  }));
  if (game.ball) drawables.push({ y: game.ball.y + 0.1, draw: () => drawBall(ctx, game.ball!, game.gameTime, game) });
  drawables.sort((a, b) => a.y - b.y);
  for (const drawable of drawables) drawable.draw();

  drawParticles(ctx, game.particles);
  ctx.restore();
  drawScoreboard(ctx, game);
  drawShotMeter(ctx, game);

  if (game.announcementTimer > 0 && game.announcement) {
    const intensity = Math.min(1, game.announcementTimer * 2);
    ctx.globalAlpha = intensity;
    ctx.fillStyle = 'rgba(14,20,34,0.84)';
    ctx.fillRect(250, 116, 460, 42);
    ctx.strokeStyle = game.announcement.includes('🔥') ? '#ff8a45' : '#f3d17d';
    ctx.lineWidth = 2;
    ctx.strokeRect(250, 116, 460, 42);
    ctx.fillStyle = game.announcement.includes('🔥') ? '#ffb052' : '#fff1ca';
    ctx.textAlign = 'center';
    ctx.font = 'bold 17px monospace';
    ctx.fillText(game.announcement, 480, 143);
    ctx.globalAlpha = 1;
  }

  if (game.state === 'playing') {
    ctx.fillStyle = 'rgba(13,19,32,0.82)';
    ctx.fillRect(24, 424, 340, 38);
    ctx.fillStyle = '#f4e7c8';
    ctx.font = 'bold 9px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('방향키 이동   SHIFT 질주', 36, 439);
    ctx.fillText('Z 패스/스틸   X 슛/블록   C 선수 교체', 36, 453);
  }

  if (game.scoreFlash > 0) {
    ctx.globalAlpha = game.scoreFlash * 1.8;
    ctx.fillStyle = '#fff4cc';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function clearCanvas(ctx: CanvasRenderingContext2D): void {
  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
}

export function getCanvasSize(): { width: number; height: number } {
  return { width: VIEW_WIDTH, height: VIEW_HEIGHT };
}
