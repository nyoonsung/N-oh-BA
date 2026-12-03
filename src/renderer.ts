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

function depthFactor(y: number): number {
  return y / WORLD_HEIGHT;
}

function worldX(x: number, y = WORLD_HEIGHT / 2): number {
  const depth = depthFactor(y);
  const left = 60 - 45 * depth;
  const right = 900 + 45 * depth;
  return left + (x / WORLD_WIDTH) * (right - left);
}

function worldY(y: number, z = 0): number {
  return 110 + depthFactor(y) * 328 - z * 0.44;
}

function courtPoint(x: number, y: number, z = 0): { x: number; y: number } {
  return { x: worldX(x, y), y: worldY(y, z) };
}

function traceWorldPolygon(ctx: CanvasRenderingContext2D, points: Array<[number, number]>): void {
  if (!points.length) return;
  const first = courtPoint(points[0][0], points[0][1]);
  ctx.beginPath();
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < points.length; i += 1) {
    const p = courtPoint(points[i][0], points[i][1]);
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
}

function traceWorldLine(ctx: CanvasRenderingContext2D, points: Array<[number, number]>): void {
  if (!points.length) return;
  const first = courtPoint(points[0][0], points[0][1]);
  ctx.beginPath();
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < points.length; i += 1) {
    const p = courtPoint(points[i][0], points[i][1]);
    ctx.lineTo(p.x, p.y);
  }
}

function traceWorldArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  start: number,
  end: number,
  steps = 42
): void {
  const points: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i += 1) {
    const angle = start + (end - start) * i / steps;
    points.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius]);
  }
  traceWorldLine(ctx, points);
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

function drawHoop(ctx: CanvasRenderingContext2D, hoopX: number, facing: 1 | -1, game: GameEngine): void {
  const boardX = hoopX - facing * 34;
  const floor = courtPoint(boardX, 300, 0);
  const supportTop = courtPoint(boardX, 300, 126);
  const boardTopNear = courtPoint(boardX, 248, 188);
  const boardTopFar = courtPoint(boardX, 352, 188);
  const boardBottomFar = courtPoint(boardX, 352, 112);
  const boardBottomNear = courtPoint(boardX, 248, 112);

  // Heavy padded stanchion and braces sit behind the transparent backboard.
  ctx.save();
  ctx.lineCap = 'square';
  ctx.strokeStyle = '#253344';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(floor.x, floor.y);
  ctx.lineTo(supportTop.x, supportTop.y);
  ctx.stroke();
  ctx.strokeStyle = '#a7b5c3';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(floor.x - facing * 2, floor.y - 2);
  ctx.lineTo(supportTop.x - facing * 2, supportTop.y + 1);
  ctx.stroke();
  ctx.strokeStyle = '#dce5e8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(supportTop.x, supportTop.y + 2);
  ctx.lineTo(supportTop.x + facing * 17, supportTop.y + 18);
  ctx.stroke();
  rect(ctx, floor.x - 12, floor.y - 3, 24, 6, '#243349');
  rect(ctx, floor.x - 10, floor.y - 2, 20, 2, '#9ba9b8');

  // Backboard has a visible rim, inset target square, glass tint and side thickness.
  ctx.beginPath();
  ctx.moveTo(boardTopNear.x, boardTopNear.y);
  ctx.lineTo(boardTopFar.x, boardTopFar.y);
  ctx.lineTo(boardBottomFar.x, boardBottomFar.y);
  ctx.lineTo(boardBottomNear.x, boardBottomNear.y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(232,246,247,0.88)';
  ctx.fill();
  ctx.strokeStyle = '#182a3e';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
  const targetA = courtPoint(boardX, 272, 163);
  const targetB = courtPoint(boardX, 328, 163);
  const targetC = courtPoint(boardX, 328, 126);
  const targetD = courtPoint(boardX, 272, 126);
  ctx.beginPath();
  ctx.moveTo(targetA.x, targetA.y);
  ctx.lineTo(targetB.x, targetB.y);
  ctx.lineTo(targetC.x, targetC.y);
  ctx.lineTo(targetD.x, targetD.y);
  ctx.closePath();
  ctx.strokeStyle = '#d75a48';
  ctx.lineWidth = 2;
  ctx.stroke();

  const rim = courtPoint(hoopX, 300, 104);
  const rimBack = courtPoint(hoopX - facing * 5, 300, 104);
  const rimFront = courtPoint(hoopX + facing * 12, 300, 104);
  const bracket = courtPoint(boardX + facing * 9, 300, 126);

  // A rigid metal arm visibly joins the rim to the backboard frame.
  ctx.lineCap = 'square';
  ctx.strokeStyle = '#1b2a3a';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(bracket.x, bracket.y);
  ctx.lineTo(rimBack.x, rimBack.y);
  ctx.stroke();
  ctx.strokeStyle = '#b7c6d3';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(bracket.x, bracket.y - 1);
  ctx.lineTo(rimBack.x, rimBack.y - 1);
  ctx.stroke();

  // Net strands are drawn behind the near half of the rim.
  ctx.strokeStyle = 'rgba(247,248,238,0.92)';
  ctx.lineWidth = 1.35;
  for (let i = -3; i <= 3; i += 1) {
    const spread = i * 3.2;
    ctx.beginPath();
    ctx.moveTo(rim.x + spread, rim.y + 2);
    ctx.lineTo(rim.x + spread * 0.68 + Math.sin(game.gameTime * 15 + i) * game.scoreFlash * 3, rim.y + 19 + (Math.abs(i) % 2) * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = '#7d332e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(rim.x + facing * 1.5, rim.y, 15, 5.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#f16b4f';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(rim.x + facing * 1.5, rim.y - 1, 15, 4.3, 0, 0, Math.PI * 2);
  ctx.stroke();
  rect(ctx, rimBack.x - 2, rimBack.y - 2, 4, 3, '#f8ba70');
  rect(ctx, rimFront.x - 2, rimFront.y - 1, 4, 3, '#b93e3d');
  ctx.restore();
}

function drawCourt(ctx: CanvasRenderingContext2D, game: GameEngine): void {
  // Arena apron, raised golden trim and a light maple floor.
  traceWorldPolygon(ctx, [[-30, -20], [1230, -20], [1230, 620], [-30, 620]]);
  ctx.fillStyle = '#101827';
  ctx.fill();
  ctx.strokeStyle = '#b68a4c';
  ctx.lineWidth = 8;
  ctx.stroke();

  traceWorldPolygon(ctx, [[0, 0], [1200, 0], [1200, 600], [0, 600]]);
  ctx.fillStyle = '#e9d9b0';
  ctx.fill();
  ctx.strokeStyle = '#f4e7c9';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Alternating hardwood boards follow the same perspective projection as players.
  for (let row = 0; row < 20; row += 1) {
    const y0 = row * 30;
    const y1 = y0 + 30;
    traceWorldPolygon(ctx, [[0, y0], [1200, y0], [1200, y1], [0, y1]]);
    ctx.fillStyle = row % 2 === 0 ? 'rgba(255,249,222,0.18)' : 'rgba(148,102,54,0.055)';
    ctx.fill();
  }

  // Plank seams and fine wood grain: dense enough to read as polished maple.
  ctx.lineWidth = 1;
  for (let x = 48; x < 1200; x += 72) {
    traceWorldLine(ctx, [[x, 0], [x, 600]]);
    ctx.strokeStyle = 'rgba(113,78,46,0.20)';
    ctx.stroke();
  }
  for (let y = 12; y < 600; y += 17) {
    traceWorldLine(ctx, [[0, y], [1200, y]]);
    ctx.strokeStyle = y % 34 === 12 ? 'rgba(255,255,240,0.20)' : 'rgba(134,94,54,0.11)';
    ctx.stroke();
  }
  for (let grain = 0; grain < 160; grain += 1) {
    const gx = 18 + (grain * 97) % 1160;
    const gy = 10 + (grain * 53) % 580;
    const p1 = courtPoint(gx, gy);
    const p2 = courtPoint(Math.min(1195, gx + 9 + grain % 16), gy + ((grain % 5) - 2) * 0.25);
    ctx.strokeStyle = grain % 3 === 0 ? 'rgba(255,255,238,0.30)' : 'rgba(125,82,42,0.17)';
    ctx.lineWidth = grain % 6 === 0 ? 1.4 : 0.8;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }

  // Team-colored lane paint, with dark inner bevels and lane markings.
  for (const side of [0, 1] as const) {
    const isLeft = side === 0;
    const x1 = isLeft ? 0 : 950;
    const x2 = isLeft ? 250 : 1200;
    const paint = isLeft ? '#29496c' : '#244f7b';
    traceWorldPolygon(ctx, [[x1, 178], [x2, 178], [x2, 422], [x1, 422]]);
    ctx.fillStyle = paint;
    ctx.fill();
    traceWorldPolygon(ctx, [[x1 + (isLeft ? 0 : 10), 188], [x2 - (isLeft ? 10 : 0), 188], [x2 - (isLeft ? 10 : 0), 412], [x1 + (isLeft ? 0 : 10), 412]]);
    ctx.fillStyle = 'rgba(8,20,37,0.16)';
    ctx.fill();
    ctx.strokeStyle = '#2a3140';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = '#f8e8c8';
    ctx.lineWidth = 1.8;
    traceWorldLine(ctx, [[x2, 178], [x2, 422]]);
    ctx.stroke();
    traceWorldArc(ctx, x2, 300, 66, -Math.PI / 2, Math.PI / 2, 24);
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = 'rgba(255,244,220,0.82)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.setLineDash([]);
    traceWorldArc(ctx, x2, 300, 66, Math.PI / 2, Math.PI * 1.5, 24);
    ctx.strokeStyle = 'rgba(255,244,220,0.82)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Restricted area / no-charge semicircle and basket position.
    traceWorldArc(ctx, isLeft ? 54 : 1146, 300, 31, -Math.PI / 2, Math.PI / 2, 20);
    ctx.strokeStyle = 'rgba(255,243,215,0.88)';
    ctx.lineWidth = 1.35;
    ctx.stroke();
  }

  // The three-point line is a true court-plane arc rather than a flat screen oval.
  for (const isLeft of [true, false]) {
    const hoop = isLeft ? 54 : 1146;
    const facing = isLeft ? 1 : -1;
    const arcPoints: Array<[number, number]> = [];
    for (let i = 0; i <= 52; i += 1) {
      const angle = -1.12 + 2.24 * i / 52;
      arcPoints.push([hoop + facing * 315 * Math.cos(angle), 300 + 315 * Math.sin(angle)]);
    }
    traceWorldLine(ctx, arcPoints);
    ctx.strokeStyle = '#252c35';
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.strokeStyle = '#fff2d1';
    ctx.lineWidth = 1;
    ctx.stroke();
    const cornerX = isLeft ? 190 : 1010;
    traceWorldLine(ctx, [[cornerX, 0], [cornerX, 62]]);
    ctx.strokeStyle = '#252c35';
    ctx.lineWidth = 2;
    ctx.stroke();
    traceWorldLine(ctx, [[cornerX, 538], [cornerX, 600]]);
    ctx.stroke();
  }

  // Center stripe, center circle and an original N-OH-BA floor emblem.
  traceWorldLine(ctx, [[600, 0], [600, 600]]);
  ctx.strokeStyle = '#262f3d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = '#fff0d0';
  ctx.lineWidth = 1;
  ctx.stroke();
  traceWorldArc(ctx, 600, 300, 72, 0, Math.PI * 2, 64);
  ctx.strokeStyle = '#263342';
  ctx.lineWidth = 2.8;
  ctx.stroke();
  ctx.strokeStyle = '#fff2d6';
  ctx.lineWidth = 1;
  ctx.stroke();
  const center = courtPoint(600, 300);
  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.fillStyle = 'rgba(19,38,54,0.20)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 27, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,247,222,0.88)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 27, 17, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#263c56';
  ctx.font = '900 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('NB', 0, 4);
  ctx.restore();

  // Championship-style apron marks and side branding.
  const leftBase = courtPoint(0, 300);
  const rightBase = courtPoint(1200, 300);
  ctx.fillStyle = '#f0e0bc';
  ctx.font = '900 9px monospace';
  ctx.textAlign = 'center';
  ctx.save();
  ctx.translate(leftBase.x - 22, leftBase.y);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('N-OH-BA  •  HOME COURT', 0, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(rightBase.x + 22, rightBase.y);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('N-OH-BA  •  FULL COURT', 0, 0);
  ctx.restore();

  // Upright supports, transparent backboards, rims and nets.
  drawHoop(ctx, 76, 1, game);
  drawHoop(ctx, 1124, -1, game);

  // Dark lower broadcast apron keeps controller tips readable.
  rect(ctx, 0, 442, VIEW_WIDTH, 98, '#101725');
  rect(ctx, 0, 442, VIEW_WIDTH, 4, '#c49b5a');
  ctx.fillStyle = 'rgba(255,221,157,0.13)';
  ctx.font = 'bold 23px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('N-OH-BA', VIEW_WIDTH / 2, 486);
  ctx.fillStyle = 'rgba(255,233,194,0.62)';
  ctx.font = '9px "Malgun Gothic", sans-serif';
  ctx.fillText('2.5D 픽셀 코트  •  3대3 아케이드', VIEW_WIDTH / 2, 506);
}

function drawShadow(ctx: CanvasRenderingContext2D, actor: Actor): void {
  const x = worldX(actor.x, actor.y);
  const y = worldY(actor.y) + 1;
  const depthScale = 0.78 + depthFactor(actor.y) * 0.28;
  const scale = depthScale;
  ctx.fillStyle = 'rgba(30,23,27,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y, 27 * actor.profile.appearance.bodyWidth * scale, 6 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawHair(ctx: CanvasRenderingContext2D, style: string, x: number, top: number, width: number, skin: string, hairColor = '#1c1c25', scale = 1): void {
  const dark = hairColor;
  const shade = '#151923';
  const light = hairColor === '#201e26' ? '#51434a' : '#b18b65';
  const w = Math.max(8, width);
  switch (style) {
    case 'bald':
      rect(ctx, x - w * 0.43, top + 2 * scale, w * 0.86, 2 * scale, skin);
      rect(ctx, x - w * 0.25, top + 1 * scale, w * 0.5, 1 * scale, 'rgba(255,245,220,0.28)');
      break;
    case 'afro':
      rect(ctx, x - w * 0.62, top - 3 * scale, w * 1.24, 7 * scale, shade);
      rect(ctx, x - w * 0.58, top - 4 * scale, w * 1.16, 6 * scale, dark);
      for (let i = -4; i <= 4; i += 1) {
        rect(ctx, x + i * w * 0.12, top - 4 * scale + (Math.abs(i) % 2) * scale, 2 * scale, 2 * scale, i % 2 ? light : dark);
      }
      rect(ctx, x - w * 0.68, top, 3 * scale, 6 * scale, dark);
      rect(ctx, x + w * 0.56, top, 3 * scale, 6 * scale, dark);
      break;
    case 'braids':
      rect(ctx, x - w * 0.54, top - 3 * scale, w * 1.08, 5 * scale, shade);
      rect(ctx, x - w * 0.5, top - 3 * scale, w, 3 * scale, dark);
      for (let i = -3; i <= 3; i += 1) {
        const bx = x + i * w * 0.14;
        rect(ctx, bx, top, 2.3 * scale, (i % 2 === 0 ? 13 : 10) * scale, dark);
        rect(ctx, bx + 1 * scale, top + 2 * scale, 1 * scale, 5 * scale, light);
      }
      break;
    case 'dreads':
      rect(ctx, x - w * 0.54, top - 3 * scale, w * 1.08, 5 * scale, dark);
      for (let i = -3; i <= 3; i += 1) {
        const bx = x + i * w * 0.14;
        rect(ctx, bx, top - scale, 2.6 * scale, (10 + (Math.abs(i) % 3) * 2) * scale, dark);
        rect(ctx, bx + scale, top + 1 * scale, 1 * scale, 4 * scale, light);
      }
      break;
    case 'long':
      rect(ctx, x - w * 0.52, top - 3 * scale, w * 1.04, 5 * scale, dark);
      rect(ctx, x - w * 0.55, top, 3.5 * scale, 14 * scale, dark);
      rect(ctx, x + w * 0.42, top, 3.5 * scale, 14 * scale, dark);
      rect(ctx, x - w * 0.42, top - 2 * scale, w * 0.7, 2 * scale, light);
      break;
    case 'fade':
      rect(ctx, x - w * 0.48, top - 2 * scale, w * 0.96, 4 * scale, dark);
      rect(ctx, x - w * 0.5, top + 2 * scale, 2 * scale, 3 * scale, shade);
      rect(ctx, x + w * 0.46, top + 2 * scale, 2 * scale, 3 * scale, shade);
      rect(ctx, x - w * 0.28, top - 2 * scale, w * 0.56, 1 * scale, light);
      break;
    default:
      rect(ctx, x - w * 0.5, top - 3 * scale, w, 5 * scale, shade);
      rect(ctx, x - w * 0.46, top - 4 * scale, w * 0.92, 4 * scale, dark);
      rect(ctx, x - w * 0.31, top - 5 * scale, w * 0.56, 2 * scale, light);
      rect(ctx, x - w * 0.44, top, 2 * scale, 3 * scale, dark);
      rect(ctx, x + w * 0.35, top, 2 * scale, 3 * scale, dark);
  }
}

function drawPlayerNameTag(ctx: CanvasRenderingContext2D, actor: Actor, selected: boolean): void {
  const x = worldX(actor.x, actor.y);
  const y = worldY(actor.y) + 7;
  const name = localizePlayerName(actor.profile.name);
  ctx.save();
  ctx.font = 'bold 8px "Malgun Gothic", sans-serif';
  const width = Math.max(42, Math.min(86, Math.ceil(ctx.measureText(name).width + 12)));
  const left = Math.round(x - width / 2);
  const top = Math.round(y);
  ctx.fillStyle = 'rgba(6,13,23,0.93)';
  ctx.fillRect(left, top, width, 14);
  ctx.fillStyle = TEAM_COLORS[actor.team].jersey;
  ctx.fillRect(left, top, 4, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(left + 4, top + 1, width - 5, 1);
  if (selected) {
    ctx.strokeStyle = '#ffe45c';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(left - 1, top - 1, width + 2, 16);
  }
  ctx.fillStyle = '#fff4d8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(name, x + 2, top + 10, width - 9);
  ctx.restore();
}

function playerShoeAccent(number: number, glow: string, trim: string): string {
  return number % 3 === 0 ? glow : number % 3 === 1 ? trim : '#e8d89f';
}

function drawActor(ctx: CanvasRenderingContext2D, actor: Actor, game: GameEngine): void {
  const profile = actor.profile;
  const app = profile.appearance;
  const team = TEAM_COLORS[actor.team];
  const depth = depthFactor(actor.y);
  const perspective = 0.60 + depth * 0.35;
  const x = worldX(actor.x, actor.y);
  const ground = worldY(actor.y, actor.z);
  const height = 76 * app.heightScale * perspective;
  const unit = height / 64;
  const widthFactor = app.bodyWidth;
  const top = ground - height;
  const skin = SKIN_COLORS[app.skinTone];
  const skinLight = app.skinTone === 'dark' ? '#85552f' : app.skinTone === 'brown' ? '#b97843' : '#f6dfbd';
  const skinShadow = app.skinTone === 'dark' ? '#321d17' : app.skinTone === 'brown' ? '#63391f' : '#a96e4e';
  const hair = app.hairColor;
  const hairLight = app.hairAccentColor;
  const facialHair = app.facialHairColor;
  const orientation: 'front' | 'side' | 'back' = Math.abs(actor.vx) > Math.max(15, Math.abs(actor.vy) * 1.15)
    ? 'side' : actor.vy < -24 ? 'back' : 'front';
  const mirrorX = orientation === 'side' && actor.vx < 0 ? -1 : 1;
  const jerseyHighlight = actor.team === 0 ? '#f47779' : '#82b8ff';
  const ballSide = actor.facing >= 0 ? 1 : -1;
  const hasBall = actor.hasBall && game.ball?.mode === 'held';
  const running = actor.action === 'run' || actor.action === 'dribble';
  const shooting = actor.action === 'shoot';
  const dunking = actor.action === 'dunk';
  const blocking = actor.action === 'block' || actor.action === 'jump';
  const passing = actor.action === 'pass';
  const stride = running ? Math.sin(actor.animTime * 14) * 2.6 : 0;
  const bob = running ? Math.abs(Math.sin(actor.animTime * 14)) * 0.8 : 0;

  // Every piece is placed on a 64-unit pixel grid, then scaled with court depth.
  const px = (left: number, y: number, w: number, h: number, color: string): void => {
    const projectedLeft = mirrorX === 1 ? left : -left - w;
    rect(ctx, x + projectedLeft * unit * widthFactor, top + (y + bob) * unit, w * unit * widthFactor, h * unit, color);
  };
  const line = (x1: number, y1: number, x2: number, y2: number, color: string, thickness: number): void => {
    const sx = x + x1 * mirrorX * unit * widthFactor;
    const sy = top + (y1 + bob) * unit;
    const ex = x + x2 * mirrorX * unit * widthFactor;
    const ey = top + (y2 + bob) * unit;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, thickness * unit);
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.lineCap = 'butt';
  };

  // Feet shadow and On-Fire sparks sit underneath the chunky sprite.
  ctx.fillStyle = 'rgba(30,23,27,0.30)';
  ctx.beginPath();
  ctx.ellipse(x, ground + 1, 17 * unit * widthFactor, 3.2 * unit, 0, 0, Math.PI * 2);
  ctx.fill();
  if (game.onFireTeam === actor.team) {
    px(-17, 45, 3, 7, '#ff8b35');
    px(14, 42, 3, 8, '#ffd34f');
    px(-12, 33, 2, 3, '#ffb34f');
  }

  // Rear arm: stepped shoulder, elbow and wrist blocks.
  const backArmRaise = blocking || dunking ? -14 : shooting ? -11 : passing ? -4 : 0;
  line(-10, 29 + backArmRaise * 0.15, -15, 36 + backArmRaise * 0.6, skinShadow, 7);
  line(-10, 29 + backArmRaise * 0.15, -15, 36 + backArmRaise * 0.6, skin, 5);
  px(-17, 34 + backArmRaise * 0.6, 4, 5, skin);
  px(-18, 37 + backArmRaise * 0.6, 3, 4, skinLight);
  px(-15, 32 + backArmRaise * 0.6, 2, 2, skinShadow);

  // Both legs are short and sturdy, with blocky knees and team socks.
  const leftStride = stride;
  const rightStride = -stride;
  px(-9 + leftStride, 47, 7, 9, skinShadow);
  px(-8 + leftStride, 48, 4, 7, skin);
  px(-7 + leftStride, 50, 2, 4, skinLight);
  px(2 + rightStride, 47, 7, 9, skinShadow);
  px(3 + rightStride, 48, 4, 7, skin);
  px(3 + rightStride, 50, 2, 4, skinLight);
  px(-10 + leftStride, 55, 8, 4, '#f4f0e6');
  px(2 + rightStride, 55, 8, 4, '#f4f0e6');
  px(-10 + leftStride, 56, 8, 1, '#d6dce2');
  px(2 + rightStride, 56, 8, 1, '#d6dce2');
  px(-10 + leftStride, 58, 8, 1, team.trim);
  px(2 + rightStride, 58, 8, 1, team.trim);
  px(-12 + leftStride, 60, 12, 4, '#171d2a');
  px(-11 + leftStride, 59, 10, 3, '#f6f3e9');
  px(-10 + leftStride, 59, 5, 1, playerShoeAccent(profile.number, team.glow, team.trim));
  px(0 + rightStride, 60, 12, 4, '#171d2a');
  px(1 + rightStride, 59, 10, 3, '#f6f3e9');
  px(3 + rightStride, 59, 5, 1, playerShoeAccent(profile.number, team.glow, team.trim));
  px(-12 + leftStride, 63, 12, 1, '#080e19');
  px(0 + rightStride, 63, 12, 1, '#080e19');

  // Shorts are visibly separated from the jersey with a waistband and hems.
  px(-12, 42, 24, 9, team.shorts);
  px(-12, 42, 24, 2, team.dark);
  px(-11, 44, 22, 1, team.trim);
  px(-10, 46, 2, 4, team.trim);
  px(9, 46, 2, 4, team.trim);
  px(-7, 47, 1, 3, 'rgba(255,255,255,0.22)');
  px(5, 47, 1, 3, 'rgba(0,0,0,0.18)');
  px(-12, 50, 10, 1, team.dark);
  px(2, 50, 10, 1, team.dark);
  for (let seam = 0; seam < 5; seam += 1) {
    px(-8 + seam * 4, 45 + (seam % 2), 1, 2, 'rgba(255,255,255,0.12)');
  }

  // Compact jersey body: broad shoulders, arm holes, neck trim and fabric panels.
  px(-12, 27, 24, 17, team.dark);
  px(-11, 27, 22, 16, team.jersey);
  px(-10, 28, 20, 2, team.trim);
  px(-12, 29, 3, 11, team.trim);
  px(9, 29, 3, 11, team.trim);
  px(-8, 30, 16, 1, jerseyHighlight);
  px(-8, 31, 16, 11, team.jersey);
  px(-8, 42, 16, 2, team.dark);
  px(-6, 33, 2, 8, 'rgba(255,255,255,0.14)');
  px(5, 33, 2, 8, 'rgba(0,0,0,0.14)');
  // Chest number has a dark pixel outline so it remains legible at game scale.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 ' + Math.max(8, 11 * perspective) + 'px monospace';
  ctx.fillStyle = team.dark;
  ctx.fillText(String(profile.number), x + 0.8 * unit, top + 37 * unit, 15 * unit);
  ctx.fillStyle = team.trim;
  ctx.fillText(String(profile.number), x, top + 36.6 * unit, 15 * unit);
  if (orientation === 'back') {
    ctx.fillStyle = team.dark;
    ctx.fillText(String(profile.number), x + 0.7 * unit, top + 36.6 * unit, 15 * unit);
    ctx.fillStyle = team.trim;
    ctx.fillText(String(profile.number), x, top + 36.0 * unit, 15 * unit);
  }
  ctx.textBaseline = 'alphabetic';
  // Team patch, small position initials and two tiny jersey stitching lines.
  px(-8, 31, 3, 3, team.dark);
  px(-7, 32, 2, 1, profile.number % 2 ? team.glow : team.trim);
  px(-6, 33, 1, 1, team.trim);
  ctx.fillStyle = team.trim;
  ctx.font = 'bold ' + Math.max(4, 5 * perspective) + 'px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(profile.position, x + 7 * unit * widthFactor, top + 34 * unit, 7 * unit);
  ctx.textBaseline = 'alphabetic';
  px(-9, 40, 1, 2, 'rgba(255,255,255,0.22)');
  px(8, 40, 1, 2, 'rgba(0,0,0,0.15)');

  // Front arm changes pose: hold, dribble, pass, shot or defensive contest.
  const frontShoulderX = ballSide * 10;
  const shoulderY = shooting || blocking || dunking ? 28 : 30;
  let elbowX = ballSide * 14;
  let elbowY = 38;
  let handX = ballSide * 18;
  let handY = 41;
  if (hasBall || actor.action === 'dribble') {
    elbowX = ballSide * 17;
    elbowY = 37;
    handX = ballSide * 22;
    handY = 41;
  } else if (shooting || blocking || dunking) {
    elbowX = ballSide * 13;
    elbowY = 19;
    handX = ballSide * 11;
    handY = 11;
  } else if (passing) {
    elbowX = ballSide * 17;
    elbowY = 34;
    handX = ballSide * 23;
    handY = 31;
  }
  line(frontShoulderX, shoulderY, elbowX, elbowY, skinShadow, 7);
  line(frontShoulderX, shoulderY, elbowX, elbowY, skin, 5);
  line(elbowX, elbowY, handX, handY, skinShadow, 6);
  line(elbowX, elbowY, handX, handY, skinLight, 3);
  px(elbowX - ballSide * 2, elbowY - 2, 4, 4, skin);
  px(handX - 2, handY - 2, 5, 5, skin);
  px(handX - 1, handY + 2, 2, 3, skinLight);
  px(handX + ballSide * 2, handY, 2, 3, skinShadow);
  if (app.accessories.armSleeve) {
    px(frontShoulderX - 2, shoulderY + 1, 4, 4, team.trim);
    px(frontShoulderX - 2, shoulderY + 4, 4, 1, team.glow);
  }
  if (app.accessories.wristbands) {
    px(frontShoulderX > 0 ? 16 : -20, 39, 5, 2, '#f3eee5');
    px(frontShoulderX > 0 ? 16 : -20, 40, 5, 1, '#9ca8b7');
  }
  if (app.accessories.armTattoos) {
    px(-17, 35, 2, 1, '#27242a');
    px(-16, 37, 3, 1, '#27242a');
    px(-15, 39, 2, 1, '#27242a');
    px(14, 34, 2, 1, '#27242a');
    px(14, 36, 3, 1, '#27242a');
    px(15, 38, 2, 1, '#27242a');
    px(-16, 41, 1, 2, '#27242a');
    px(16, 41, 1, 2, '#27242a');
  }

  // Neck and ears bridge the small torso and oversized square head.
  px(-4, 22, 8, 7, skinShadow);
  px(-3, 22, 6, 5, skin);
  px(-17, 11, 4, 7, skinShadow);
  px(-16, 12, 3, 5, skin);
  px(13, 11, 4, 7, skinShadow);
  px(14, 12, 3, 5, skin);
  
  // Oversized face silhouette varies by player: round cheeks, square jaw or long profile.
  const headHalf = app.headShape === 'square' ? 17 : app.headShape === 'long' ? 14 : 16;
  const headWidth = headHalf * 2;
  px(-headHalf, 3, headWidth, 21, skinShadow);
  px(-headHalf + 1, 4, headWidth - 2, 19, skin);
  if (app.headShape === 'round') {
    px(-headHalf + 2, 3, headWidth - 4, 1, skin);
    px(-headHalf + 2, 22, headWidth - 4, 1, skinShadow);
    px(-headHalf, 7, 1, 12, skinShadow);
    px(headHalf - 1, 7, 1, 12, skinShadow);
  } else if (app.headShape === 'square') {
    px(-headHalf, 17, 3, 5, skinShadow);
    px(headHalf - 3, 17, 3, 5, skinShadow);
  } else {
    px(-headHalf + 2, 2, headWidth - 4, 1, skinShadow);
    px(-headHalf + 2, 21, headWidth - 4, 2, skinShadow);
  }
  px(-headHalf + 3, 5, headWidth - 8, 2, skinLight);
  px(-headHalf + 1, 7, 2, 12, skinShadow);
  px(headHalf - 3, 7, 2, 12, skinShadow);
  px(-headHalf + 3, 19, headWidth - 6, 3, skinShadow);
  px(-headHalf + 4, 18, headWidth - 8, 3, skin);
  px(-headHalf + 5, 6, headWidth - 10, 1, 'rgba(255,244,223,0.22)');
  px(-13, 12, 3, 4, skinLight);
  px(10, 12, 3, 4, skinShadow);
  
  // Eyes, eyelids, eyebrows, nose, mouth and individual expression pixels.
  px(-10, 10, 6, 2, hair);
  px(4, 10, 6, 2, hair);
  px(-10, 12, 5, 5, '#fff4dc');
  px(5, 12, 5, 5, '#fff4dc');
  px(-9, 13, 3, 4, '#171b26');
  px(6, 13, 3, 4, '#171b26');
  px(-8, 13, 1, 1, '#ffffff');
  px(7, 13, 1, 1, '#ffffff');
  px(-2, 15, 4, 3, skinShadow);
  px(-1, 15, 2, 2, skinLight);
  px(-3, 18, 6, 2, '#854b42');
  px(-2, 18, 4, 1, '#d78c72');
  px(-11, 18, 3, 1, 'rgba(255,233,200,0.24)');
  px(8, 18, 3, 1, 'rgba(44,24,18,0.18)');
  if (app.browStyle === 'heavy') {
    px(-10, 9, 7, 2, facialHair);
    px(3, 9, 7, 2, facialHair);
  } else if (app.browStyle === 'unibrow') {
    px(-10, 9, 20, 2, facialHair);
  }

  // Hair caps vary by player's actual roster hairstyle.
  switch (app.hairStyle) {
    case 'bald':
      px(-14, 3, 28, 2, skinShadow);
      px(-9, 3, 18, 1, skinLight);
      break;
    case 'afro':
      px(-18, 0, 36, 7, '#171820');
      px(-17, 0, 34, 5, hair);
      px(-14, -1, 28, 2, hairLight);
      for (let curl = 0; curl < 8; curl += 1) {
        px(-16 + curl * 4, 1 + (curl % 2), 2, 2, curl % 2 ? hairLight : hair);
      }
      break;
    case 'braids':
      px(-16, 1, 32, 5, '#171820');
      px(-15, 1, 30, 3, hair);
      for (let braid = -3; braid <= 3; braid += 1) {
        px(braid * 4 - 1, 5, 3, 12 + (Math.abs(braid) % 2) * 2, hair);
        px(braid * 4, 7, 1, 5, hairLight);
      }
      break;
    case 'dreads':
      px(-16, 1, 32, 5, hair);
      for (let lock = -3; lock <= 3; lock += 1) {
        px(lock * 4 - 1, 4, 3, 10 + (Math.abs(lock) % 3) * 2, hair);
        px(lock * 4, 5, 1, 5, hairLight);
      }
      break;
    case 'long':
      px(-16, 1, 32, 5, hair);
      px(-17, 4, 4, 18, hair);
      px(13, 4, 4, 18, hair);
      px(-13, 1, 12, 2, hairLight);
      break;
    case 'fade':
      px(-15, 2, 30, 4, hair);
      px(-15, 5, 3, 3, skinShadow);
      px(12, 5, 3, 3, skinShadow);
      px(-11, 1, 22, 1, hairLight);
      break;
    default:
      px(-16, 1, 32, 5, '#171820');
      px(-15, 0, 30, 5, hair);
      px(-12, 0, 18, 2, hairLight);
      px(-15, 5, 3, 3, hair);
      px(12, 5, 3, 3, hair);
  }

  // Headband, goggles and beard are separate signature features.
  if (app.accessories.headband) {
    px(-15, 7, 30, 3, app.headbandColor);
    px(-15, 9, 30, 1, actor.team === 0 ? '#d94652' : '#397bd2');
    px(-15, 7, 3, 3, '#fffdf0');
    px(12, 7, 3, 3, '#fffdf0');
  }
  if (app.beardStyle === 'full_beard') {
    px(-10, 18, 20, 5, facialHair);
    px(-8, 19, 16, 3, app.hairAccentColor);
    for (let beard = -3; beard <= 3; beard += 1) px(beard * 2 - 1, 21, 1, 1, hairLight);
  } else if (app.beardStyle === 'goatee') {
    px(-3, 19, 6, 4, facialHair);
    px(-2, 19, 4, 1, '#80553b');
  } else if (app.beardStyle === 'mustache') {
    px(-7, 17, 6, 2, facialHair);
    px(1, 17, 6, 2, facialHair);
  } else if (app.beardStyle === 'stubble') {
    for (let dot = -4; dot <= 4; dot += 1) px(dot * 2, 21, 1, 1, facialHair);
  }
  if (app.accessories.goggles) {
    px(-11, 11, 9, 6, '#152231');
    px(2, 11, 9, 6, '#152231');
    px(-10, 12, 6, 1, '#9ee8f0');
    px(3, 12, 6, 1, '#9ee8f0');
  }

  if (orientation === 'side') {
    // Hide the far half of the face; retain one visible eye, a projecting nose and jaw.
    px(-15, 7, 15, 14, hair);
    px(1, 8, 12, 13, skin);
    px(5, 12, 4, 2, facialHair);
    px(6, 14, 3, 4, '#fff0d8');
    px(7, 15, 1, 2, '#171b26');
    px(11, 17, 3, 2, skinLight);
    px(5, 19, 7, 2, facialHair);
    px(4, 21, 8, 1, skinShadow);
    if (app.accessories.headband) {
      px(-15, 7, 30, 3, app.headbandColor);
      px(-15, 9, 30, 1, actor.team === 0 ? '#d94652' : '#397bd2');
    }
  } else if (orientation === 'back') {
    // Rear-facing sprite: back of hair and neck, no front-facing facial features.
    px(-15, 5, 30, 18, hair);
    px(-13, 7, 26, 14, hair);
    px(-11, 8, 2, 10, hairLight);
    px(-6, 6, 2, 13, 'rgba(255,255,255,0.12)');
    px(2, 6, 2, 14, 'rgba(0,0,0,0.18)');
    px(7, 8, 2, 10, hairLight);
    if (app.accessories.headband) {
      px(-15, 7, 30, 3, app.headbandColor);
      px(-15, 9, 30, 1, actor.team === 0 ? '#d94652' : '#397bd2');
    }
  }

  // A few shoulder and jersey highlights keep each roster member distinctive.
  px(-12, 27, 4, 3, team.trim);
  px(8, 27, 4, 3, team.trim);
  px(-10, 29, 2, 5, jerseyHighlight);
  px(8, 29, 2, 5, team.dark);
  if (app.accessories.headband) {
    px(-15, 8, 30, 1, '#ffffff');
  }

  // Controlled-player marker and stamina bar remain below the sprite.
  if (actor.id === game.controlledId) {
    const markerY = ground + 3;
    ctx.fillStyle = 'rgba(255,228,92,0.18)';
    ctx.beginPath();
    ctx.ellipse(x, markerY, 20 * unit * widthFactor, 4 * unit, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe45c';
    ctx.beginPath();
    ctx.moveTo(x, markerY - 7 * unit);
    ctx.lineTo(x - 6 * unit, markerY + 2 * unit);
    ctx.lineTo(x + 6 * unit, markerY + 2 * unit);
    ctx.closePath();
    ctx.fill();
    rect(ctx, x - 17 * unit, top - 5 * unit, 34 * unit, 2 * unit, '#182033');
    rect(ctx, x - 16 * unit, top - 4.5 * unit, 32 * unit * (actor.stamina / 100), 1 * unit, '#9be56c');
  }

  drawPlayerNameTag(ctx, actor, actor.id === game.controlledId);
}

function drawBall(ctx: CanvasRenderingContext2D, ball: NonNullable<GameEngine['ball']>, time: number, game: GameEngine): void {
  const depth = depthFactor(ball.y);
  const scale = 0.82 + depth * 0.28;
  const owner = ball.ownerId ? game.actors.find((actor) => actor.id === ball.ownerId) : undefined;
  const x = owner
    ? worldX(owner.x + owner.facing * 42, owner.y)
    : worldX(ball.x, ball.y);
  const y = owner
    ? worldY(owner.y) - 29 * (0.60 + depthFactor(owner.y) * 0.35)
    : worldY(ball.y, ball.z);
  const radius = 8.5 * scale;
  const diameter = radius * 2;
  const bounce = ball.mode === 'held' ? Math.sin(time * 11) * 1.5 * scale : 0;
  const drawY = y + bounce;

  // A shaded, larger basketball with bright grain and curved seam detail.
  ctx.save();
  ctx.fillStyle = 'rgba(37,21,16,0.26)';
  ctx.beginPath();
  ctx.ellipse(x + 1 * scale, drawY + radius * 0.7, radius * 0.8, radius * 0.27, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#b9572b';
  ctx.beginPath();
  ctx.arc(x, drawY, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ed7b2e';
  ctx.beginPath();
  ctx.arc(x - radius * 0.12, drawY - radius * 0.12, radius * 0.87, -Math.PI * 0.2, Math.PI * 1.55);
  ctx.fill();
  ctx.fillStyle = '#ffbd62';
  ctx.beginPath();
  ctx.ellipse(x - radius * 0.3, drawY - radius * 0.45, radius * 0.38, radius * 0.17, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#623526';
  ctx.lineWidth = 1.35 * scale;
  ctx.beginPath();
  ctx.moveTo(x - radius * 0.94, drawY - radius * 0.08);
  ctx.bezierCurveTo(x - radius * 0.24, drawY - radius * 0.42, x + radius * 0.26, drawY + radius * 0.42, x + radius * 0.94, drawY + radius * 0.08);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - radius * 0.08, drawY - radius * 0.98);
  ctx.bezierCurveTo(x - radius * 0.48, drawY - radius * 0.25, x + radius * 0.48, drawY + radius * 0.25, x + radius * 0.08, drawY + radius * 0.98);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - radius * 0.68, drawY + radius * 0.68);
  ctx.lineTo(x - radius * 0.36, drawY + radius * 0.36);
  ctx.moveTo(x + radius * 0.68, drawY - radius * 0.68);
  ctx.lineTo(x + radius * 0.36, drawY - radius * 0.36);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,228,178,0.28)';
  for (let grain = 0; grain < 6; grain += 1) {
    const gx = x - radius * 0.54 + (grain % 3) * radius * 0.42;
    const gy = drawY - radius * 0.12 + Math.floor(grain / 3) * radius * 0.36;
    rect(ctx, gx, gy, 1 * scale, 1 * scale, 'rgba(255,228,178,0.30)');
  }
  ctx.restore();

  if (owner && game.onFireTeam === owner.team) {
    const flicker = Math.sin(time * 26) > 0;
    rect(ctx, x - radius - 4 * scale, drawY + radius * 0.45, 3 * scale, flicker ? 6 * scale : 4 * scale, '#ff7542');
    rect(ctx, x + radius + 1 * scale, drawY - radius * 0.7, 3 * scale, flicker ? 6 * scale : 4 * scale, '#ffd45b');
    rect(ctx, x - 2 * scale, drawY - radius - 4 * scale, 3 * scale, 3 * scale, '#ff9b43');
  }
  if (ball.mode === 'shot' && ball.age < 0.75) {
    rect(ctx, x - radius * 1.35, drawY + radius * 0.75, 2 * scale, 2 * scale, 'rgba(255,220,139,0.8)');
    rect(ctx, x - radius * 1.7, drawY + radius * 1.05, 2 * scale, 2 * scale, 'rgba(255,220,139,0.45)');
  }
}


function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (const particle of particles) {
    const alpha = Math.max(0, particle.life / particle.maxLife);
    ctx.globalAlpha = alpha;
    const x = worldX(particle.x, particle.y);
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
  const left = Math.max(9, Math.min(VIEW_WIDTH - width - 9, worldX(shooter.x, shooter.y) - width / 2));
  const top = Math.max(112, Math.min(380, worldY(shooter.y) - 67));
  // Sweet spot sits right of center to make the release timing more deliberate.
  const center = left + width * 0.72;
  const greenWidth = zones.greenHalf * width;
  const orangeWidth = zones.orangeHalf * width;
  const orangeStart = Math.max(left, center - orangeWidth);
  const orangeEnd = Math.min(left + width, center + orangeWidth);
  const greenStart = Math.max(left, center - greenWidth);
  const greenEnd = Math.min(left + width, center + greenWidth);
  ctx.save();
  ctx.fillStyle = 'rgba(7,12,21,0.94)';
  ctx.fillRect(left - 4, top - 17, width + 8, height + 24);
  ctx.strokeStyle = '#f4dfac';
  ctx.lineWidth = 1;
  ctx.strokeRect(left - 4, top - 17, width + 8, height + 24);
  // Gray outer zone, orange medium zone, green sweet spot in the middle-right.
  ctx.fillStyle = '#777d86';
  ctx.fillRect(left, top, width, height);
  ctx.fillStyle = '#e18b36';
  ctx.fillRect(orangeStart, top, Math.max(0, greenStart - orangeStart), height);
  ctx.fillRect(greenEnd, top, Math.max(0, orangeEnd - greenEnd), height);
  ctx.fillStyle = '#63d66c';
  ctx.fillRect(greenStart, top, Math.max(0, greenEnd - greenStart), height);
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
