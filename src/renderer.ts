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
  const left = 140 - 110 * depth;
  const right = 820 + 110 * depth;
  return left + (x / WORLD_WIDTH) * (right - left);
}

function worldY(y: number, z = 0): number {
  return 128 + depthFactor(y) * 294 - z * 0.42;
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

function drawActor(ctx: CanvasRenderingContext2D, actor: Actor, game: GameEngine): void {
  const profile = actor.profile;
  const app = profile.appearance;
  const team = TEAM_COLORS[actor.team];
  const depth = depthFactor(actor.y);
  // Detailed source sprite stays dense, while its in-game footprint remains court-proportional.
  const scale = 0.60 + depth * 0.35;
  const x = worldX(actor.x, actor.y);
  const ground = worldY(actor.y, actor.z);
  const height = 76 * app.heightScale * scale;
  const bodyW = 25.5 * app.bodyWidth * scale;
  const skin = SKIN_COLORS[app.skinTone];
  const skinLight = app.skinTone === 'dark' ? '#85552f' : app.skinTone === 'brown' ? '#b97843' : '#f6dfbd';
  const skinShadow = app.skinTone === 'dark' ? '#321d17' : app.skinTone === 'brown' ? '#63391f' : '#a96e4e';
  const playerAccent = profile.number % 3 === 0 ? team.glow : profile.number % 3 === 1 ? team.trim : '#e8d89f';
  const hairHighlight = app.hairColor === '#201e26' ? '#51434a' : '#c69a68';
  const running = actor.action === 'run' || actor.action === 'dribble';
  const stride = running ? Math.sin(actor.animTime * 14) * 4.2 * scale : 0;
  const bob = running ? Math.abs(Math.sin(actor.animTime * 14)) * 1.8 * scale : 0;
  const shooting = actor.action === 'shoot';
  const dunking = actor.action === 'dunk';
  const blocking = actor.action === 'block' || actor.action === 'jump';
  const passing = actor.action === 'pass';
  const crouch = shooting || dunking ? 2.5 * scale : 0;
  const torsoTop = ground - height * 0.75 + crouch + bob;
  const hipY = ground - height * 0.31 + bob;
  const headY = ground - height * 0.99 + crouch + bob;
  const headW = bodyW * 0.88;
  const headH = height * 0.205;
  const legWidth = bodyW * 0.34;
  const legTop = hipY + height * 0.11;
  const shoeY = ground - 5 * scale;

  // Court shadow stays attached to the player's feet even when jumping.
  if (game.onFireTeam === actor.team) {
    rect(ctx, x - bodyW * 0.88, ground + 1, 4 * scale, 7 * scale, '#ff8b35');
    rect(ctx, x + bodyW * 0.56, ground - 2, 4 * scale, 9 * scale, '#ffd34f');
  }

  // Rear leg and front leg use separate highlights, knee caps and sock bands.
  const backX = x - bodyW * 0.29 - stride * 0.32;
  const frontX = x + bodyW * 0.12 + stride * 0.32;
  rect(ctx, backX, legTop, legWidth, Math.max(5, shoeY - legTop), skinShadow);
  rect(ctx, backX + 1.4 * scale, legTop + 2 * scale, legWidth * 0.55, shoeY - legTop - 5 * scale, skin);
  rect(ctx, backX + legWidth * 0.62, legTop + 4 * scale, 2 * scale, shoeY - legTop - 8 * scale, skinLight);
  rect(ctx, frontX, legTop - stride * 0.05, legWidth, Math.max(5, shoeY - legTop), skin);
  rect(ctx, frontX + legWidth * 0.64, legTop + 2 * scale, 2 * scale, shoeY - legTop - 5 * scale, skinShadow);
  rect(ctx, frontX + 2 * scale, legTop + 3 * scale, 2 * scale, shoeY - legTop - 7 * scale, skinLight);
  // Kneecaps, calf contours and subtle muscle highlights.
  rect(ctx, backX + 1 * scale, legTop + height * 0.095, legWidth - 2 * scale, 3 * scale, skinShadow);
  rect(ctx, backX + 2 * scale, legTop + height * 0.10, legWidth * 0.42, 2 * scale, skinLight);
  rect(ctx, frontX + 1 * scale, legTop + height * 0.095, legWidth - 2 * scale, 3 * scale, skinLight);
  rect(ctx, frontX + legWidth * 0.58, legTop + height * 0.11, 2 * scale, 4 * scale, skinShadow);
  rect(ctx, backX + legWidth * 0.18, legTop + height * 0.26, 1.3 * scale, height * 0.13, 'rgba(255,229,195,0.22)');
  rect(ctx, frontX + legWidth * 0.62, legTop + height * 0.24, 1.3 * scale, height * 0.14, 'rgba(45,24,18,0.18)');
  for (let muscle = 0; muscle < 3; muscle += 1) {
    rect(ctx, frontX + (2 + muscle * 2) * scale, legTop + height * (0.31 + muscle * 0.025), 1.2 * scale, 1.2 * scale, skinLight);
  }

  // High socks, ankle ribbing and shoes with layered panels and tiny laces.
  rect(ctx, backX, shoeY - 8 * scale, legWidth, 8 * scale, '#f2eee4');
  rect(ctx, frontX, shoeY - 8 * scale, legWidth, 8 * scale, '#f7f2e8');
  rect(ctx, backX + 1 * scale, shoeY - 7 * scale, legWidth - 2 * scale, 1.4 * scale, '#aab7c4');
  rect(ctx, frontX + 1 * scale, shoeY - 7 * scale, legWidth - 2 * scale, 1.4 * scale, '#aab7c4');
  rect(ctx, backX - 2 * scale, ground - 6 * scale, legWidth + 5 * scale, 5 * scale, team.dark);
  rect(ctx, backX - 1 * scale, ground - 9 * scale, legWidth + 4 * scale, 4 * scale, '#e7e8e5');
  rect(ctx, backX + 1 * scale, ground - 8 * scale, 3 * scale, 1 * scale, team.glow);
  rect(ctx, frontX - 2 * scale, ground - 6 * scale, legWidth + 6 * scale, 5 * scale, team.dark);
  rect(ctx, frontX - 1 * scale, ground - 9 * scale, legWidth + 5 * scale, 4 * scale, '#fff4df');
  rect(ctx, frontX + 1 * scale, ground - 8 * scale, 3 * scale, 1 * scale, team.glow);
  for (let stripe = 0; stripe < 3; stripe += 1) {
    rect(ctx, backX + 2 * scale, shoeY - (5 - stripe * 2) * scale, legWidth - 4 * scale, 1 * scale, stripe === 1 ? '#c5d2dc' : '#e2e4df');
    rect(ctx, frontX + 2 * scale, shoeY - (5 - stripe * 2) * scale, legWidth - 4 * scale, 1 * scale, stripe === 1 ? '#bccbd7' : '#e5e6e2');
  }
  for (let lace = 0; lace < 5; lace += 1) {
    const laceY = ground - (8 - lace * 0.7) * scale;
    rect(ctx, frontX + (3 + lace * 1.7) * scale, laceY, 2.2 * scale, 1 * scale, '#59687d');
    rect(ctx, frontX + (4 + lace * 1.7) * scale, laceY + 1 * scale, 1.4 * scale, 1 * scale, '#f8f2e7');
  }
  // Player-specific shoe stripe and reinforced sole layers.
  rect(ctx, backX - 1 * scale, ground - 4 * scale, legWidth + 4 * scale, 1.2 * scale, playerAccent);
  rect(ctx, frontX - 1 * scale, ground - 4 * scale, legWidth + 5 * scale, 1.2 * scale, playerAccent);
  rect(ctx, backX - 2 * scale, ground - 1 * scale, legWidth + 6 * scale, 1.5 * scale, '#263044');
  rect(ctx, frontX - 2 * scale, ground - 1 * scale, legWidth + 7 * scale, 1.5 * scale, '#263044');
  rect(ctx, frontX + legWidth * 0.42, ground - 7 * scale, 4 * scale, 1.2 * scale, playerAccent);

  // Shorts: waistband, side piping, hem folds and fabric highlights.
  const shortsTop = hipY - 2 * scale;
  const shortsH = height * 0.205;
  rect(ctx, x - bodyW * 0.61, shortsTop, bodyW * 1.22, shortsH, team.shorts);
  rect(ctx, x - bodyW * 0.61, shortsTop, bodyW * 1.22, 2 * scale, team.dark);
  rect(ctx, x - bodyW * 0.57, shortsTop + 2 * scale, bodyW * 1.14, 1 * scale, team.trim);
  rect(ctx, x - bodyW * 0.57, shortsTop + 4 * scale, 1.6 * scale, shortsH - 5 * scale, team.trim);
  rect(ctx, x + bodyW * 0.48, shortsTop + 4 * scale, 1.6 * scale, shortsH - 5 * scale, team.trim);
  rect(ctx, x - bodyW * 0.1, shortsTop + 6 * scale, 2 * scale, shortsH * 0.45, 'rgba(255,255,255,0.18)');
  rect(ctx, x + bodyW * 0.08, shortsTop + shortsH - 2 * scale, bodyW * 0.42, 1 * scale, team.glow);
  rect(ctx, x - bodyW * 0.59, shortsTop + shortsH - 2 * scale, bodyW * 0.4, 1 * scale, team.dark);
  rect(ctx, x - bodyW * 0.53, shortsTop + 5 * scale, bodyW * 0.18, shortsH - 8 * scale, 'rgba(255,255,255,0.12)');
  rect(ctx, x + bodyW * 0.31, shortsTop + 5 * scale, bodyW * 0.17, shortsH - 8 * scale, 'rgba(0,0,0,0.12)');
  for (let fold = 0; fold < 5; fold += 1) {
    const fx = x - bodyW * 0.4 + fold * bodyW * 0.2;
    rect(ctx, fx, shortsTop + shortsH * 0.47, 1.2 * scale, 3 * scale, fold % 2 ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.10)');
  }
  rect(ctx, x - bodyW * 0.12, shortsTop - 2 * scale, bodyW * 0.24, 1.3 * scale, '#fff0d2');
  rect(ctx, x - bodyW * 0.1, shortsTop - 1 * scale, bodyW * 0.2, 1 * scale, team.glow);

  // Jersey torso is slightly tapered with a neck opening and separated shoulder straps.
  const torsoH = height * 0.365;
  const leftShoulder = x - bodyW * 0.83;
  const rightShoulder = x + bodyW * 0.83;
  ctx.beginPath();
  ctx.moveTo(leftShoulder + 2 * scale, torsoTop + 5 * scale);
  ctx.lineTo(x - bodyW * 0.5, torsoTop);
  ctx.lineTo(x + bodyW * 0.5, torsoTop);
  ctx.lineTo(rightShoulder - 2 * scale, torsoTop + 5 * scale);
  ctx.lineTo(x + bodyW * 0.64, torsoTop + torsoH);
  ctx.lineTo(x - bodyW * 0.64, torsoTop + torsoH);
  ctx.closePath();
  ctx.fillStyle = team.jersey;
  ctx.fill();
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2 * scale;
  ctx.stroke();
  rect(ctx, x - bodyW * 0.75, torsoTop + 4 * scale, 2.2 * scale, torsoH - 5 * scale, team.dark);
  rect(ctx, x + bodyW * 0.63, torsoTop + 4 * scale, 2.2 * scale, torsoH - 5 * scale, team.dark);
  rect(ctx, x - bodyW * 0.63, torsoTop + 5 * scale, bodyW * 1.26, 2 * scale, team.trim);
  rect(ctx, x - bodyW * 0.5, torsoTop + 9 * scale, 1.2 * scale, torsoH - 13 * scale, 'rgba(255,255,255,0.34)');
  rect(ctx, x + bodyW * 0.43, torsoTop + 9 * scale, 1.2 * scale, torsoH - 13 * scale, 'rgba(15,20,34,0.25)');
  rect(ctx, x - bodyW * 0.28, torsoTop + torsoH - 4 * scale, bodyW * 0.56, 1.4 * scale, team.glow);

  // Shoulder stripes, jersey arm holes and a clean V-neck.
  rect(ctx, x - bodyW * 0.64, torsoTop + 2 * scale, 3 * scale, 8 * scale, team.trim);
  rect(ctx, x + bodyW * 0.49, torsoTop + 2 * scale, 3 * scale, 8 * scale, team.trim);
  rect(ctx, x - 4 * scale, torsoTop, 8 * scale, 2 * scale, team.dark);
  rect(ctx, x - 2 * scale, torsoTop + 1 * scale, 4 * scale, 3 * scale, team.trim);
  rect(ctx, x - bodyW * 0.28, torsoTop + 11 * scale, 1 * scale, torsoH * 0.43, 'rgba(255,255,255,0.19)');
  rect(ctx, x + bodyW * 0.26, torsoTop + 11 * scale, 1 * scale, torsoH * 0.43, 'rgba(0,0,0,0.12)');
  // Fine mesh perforations are deliberately kept away from the chest number.
  for (let row = 0; row < 6; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      const px = x - bodyW * 0.49 + column * 3.2 * scale;
      const py = torsoTop + 13 * scale + row * 4.1 * scale;
      rect(ctx, px, py, 1.1 * scale, 1.1 * scale, 'rgba(255,255,255,0.16)');
      rect(ctx, x + bodyW * 0.23 + column * 3.1 * scale, py + 1 * scale, 1 * scale, 1 * scale, 'rgba(0,0,0,0.10)');
    }
  }
  // Side gussets, reinforced seams and tiny stitched trim.
  rect(ctx, x - bodyW * 0.63, torsoTop + 8 * scale, 2 * scale, torsoH * 0.68, team.trim);
  rect(ctx, x + bodyW * 0.58, torsoTop + 8 * scale, 2 * scale, torsoH * 0.68, team.trim);
  for (let stitch = 0; stitch < 7; stitch += 1) {
    rect(ctx, x - bodyW * 0.58, torsoTop + (12 + stitch * 4) * scale, 1 * scale, 1.4 * scale, 'rgba(255,255,255,0.48)');
    rect(ctx, x + bodyW * 0.53, torsoTop + (12 + stitch * 4) * scale, 1 * scale, 1.4 * scale, 'rgba(10,15,24,0.23)');
  }
  rect(ctx, x - bodyW * 0.31, torsoTop + torsoH * 0.30, 2 * scale, 5 * scale, team.dark);
  rect(ctx, x + bodyW * 0.24, torsoTop + torsoH * 0.30, 2 * scale, 5 * scale, team.dark);

  // Chest number and a tiny original chest crest.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 ' + Math.max(12, 16 * scale) + 'px monospace';
  ctx.fillStyle = 'rgba(5,18,35,0.65)';
  ctx.fillText(String(profile.number), x + 0.8 * scale, torsoTop + torsoH * 0.58 + 1 * scale);
  ctx.fillStyle = team.trim;
  ctx.fillText(String(profile.number), x, torsoTop + torsoH * 0.56);
  ctx.textBaseline = 'alphabetic';
  rect(ctx, x - 2 * scale, torsoTop + torsoH * 0.16, 4 * scale, 1.2 * scale, team.glow);
  rect(ctx, x - 1 * scale, torsoTop + torsoH * 0.16, 2 * scale, 1.2 * scale, team.trim);
  rect(ctx, x - bodyW * 0.43, torsoTop + torsoH * 0.17, 7 * scale, 6 * scale, team.dark);
  rect(ctx, x - bodyW * 0.41, torsoTop + torsoH * 0.19, 5 * scale, 2 * scale, playerAccent);
  rect(ctx, x - bodyW * 0.39, torsoTop + torsoH * 0.24, 3 * scale, 1 * scale, team.trim);
  ctx.fillStyle = team.trim;
  ctx.font = '900 ' + Math.max(5, 6 * scale) + 'px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(profile.position, x + bodyW * 0.39, torsoTop + torsoH * 0.25);
  ctx.textBaseline = 'alphabetic';

  // Arms are built in upper-arm, elbow, forearm, wrist and hand segments.
  const armLen = height * 0.255;
  const armY = torsoTop + 5 * scale;
  const raise = blocking || dunking;
  const runSwing = running ? Math.sin(actor.animTime * 14) * 5 * scale : 0;
  const leftRaise = raise ? -12 * scale : shooting ? -1 * scale : passing ? -4 * scale : runSwing;
  const rightRaise = raise ? -12 * scale : shooting ? -15 * scale : passing ? -7 * scale : -runSwing;
  const upperL = { x: x - bodyW * 0.79, y: armY + leftRaise };
  const elbowL = { x: x - bodyW * 1.04 - runSwing * 0.25, y: armY + armLen * 0.48 + leftRaise * 0.4 };
  const handL = { x: elbowL.x - 1 * scale, y: armY + armLen + leftRaise };
  const upperR = { x: x + bodyW * 0.79, y: armY + rightRaise };
  const elbowR = { x: x + bodyW * 1.04 + runSwing * 0.25, y: armY + armLen * 0.48 + rightRaise * 0.4 };
  const handR = { x: elbowR.x + 1 * scale, y: armY + armLen + rightRaise };

  const drawArm = (shoulder: { x: number; y: number }, elbow: { x: number; y: number }, hand: { x: number; y: number }, sleeve: boolean): void => {
    ctx.lineCap = 'square';
    ctx.strokeStyle = skinShadow;
    ctx.lineWidth = 7 * scale;
    ctx.beginPath(); ctx.moveTo(shoulder.x, shoulder.y); ctx.lineTo(elbow.x, elbow.y); ctx.lineTo(hand.x, hand.y); ctx.stroke();
    ctx.strokeStyle = sleeve ? team.jersey : skin;
    ctx.lineWidth = 5 * scale;
    ctx.beginPath(); ctx.moveTo(shoulder.x, shoulder.y); ctx.lineTo(elbow.x, elbow.y); ctx.lineTo(hand.x, hand.y); ctx.stroke();
    ctx.strokeStyle = sleeve ? team.trim : skinLight;
    ctx.lineWidth = 1.5 * scale;
    ctx.beginPath(); ctx.moveTo(shoulder.x - scale, shoulder.y); ctx.lineTo(elbow.x - scale, elbow.y); ctx.stroke();
    rect(ctx, elbow.x - 2 * scale, elbow.y - 2 * scale, 4 * scale, 4 * scale, sleeve ? team.dark : skin);
    rect(ctx, hand.x - 3 * scale, hand.y - 2 * scale, 6 * scale, 5 * scale, skin);
    for (let finger = 0; finger < 3; finger += 1) {
      rect(ctx, hand.x - 2 * scale + finger * 2 * scale, hand.y + 2 * scale, 1 * scale, 2 * scale, skinLight);
    }
    rect(ctx, hand.x - 2 * scale, elbow.y + 2 * scale, 4 * scale, 1.5 * scale, team.trim);
    rect(ctx, shoulder.x - 1.8 * scale, shoulder.y + 3 * scale, 2.3 * scale, 5 * scale, sleeve ? team.glow : skinLight);
    rect(ctx, elbow.x - 1 * scale, elbow.y - 3 * scale, 2 * scale, 2 * scale, sleeve ? team.trim : skinShadow);
    rect(ctx, elbow.x + 1 * scale, elbow.y + 1 * scale, 1.4 * scale, 3 * scale, sleeve ? team.dark : skinLight);
    rect(ctx, hand.x - 4 * scale, hand.y - 3 * scale, 2 * scale, 2 * scale, skinLight);
    rect(ctx, hand.x + 2 * scale, hand.y - 2 * scale, 2 * scale, 2 * scale, skinShadow);
    for (let finger = 0; finger < 5; finger += 1) {
      const fx = hand.x - 4 * scale + finger * 1.8 * scale;
      rect(ctx, fx, hand.y + 1.5 * scale, 1.1 * scale, 3.4 * scale, skin);
      rect(ctx, fx, hand.y + 1.5 * scale, 1 * scale, 1 * scale, skinLight);
    }
    rect(ctx, hand.x - 5 * scale, hand.y - 0.5 * scale, 2 * scale, 3 * scale, skinShadow);
    rect(ctx, hand.x + 4 * scale, hand.y - 0.5 * scale, 2 * scale, 3 * scale, skinShadow);
  };
  drawArm(upperL, elbowL, handL, Boolean(app.accessories.armSleeve));
  drawArm(upperR, elbowR, handR, Boolean(app.accessories.armSleeve));
  ctx.lineCap = 'butt';

  // Neck, ears, jaw, cheek shade and face expression are independently shaded.
  const neckY = headY + headH * 0.76;
  rect(ctx, x - 4 * scale, neckY, 8 * scale, 8 * scale, skinShadow);
  rect(ctx, x - 3 * scale, neckY, 6 * scale, 6 * scale, skin);
  rect(ctx, x - headW * 0.57, headY + headH * 0.42, 3 * scale, 5 * scale, skinShadow);
  rect(ctx, x + headW * 0.38, headY + headH * 0.42, 3 * scale, 5 * scale, skinShadow);
  rect(ctx, x - headW * 0.48, headY + headH * 0.04, headW * 0.96, headH * 0.78, skinShadow);
  rect(ctx, x - headW * 0.42, headY + headH * 0.06, headW * 0.84, headH * 0.72, skin);
  rect(ctx, x - headW * 0.35, headY + headH * 0.08, headW * 0.54, 2 * scale, skinLight);
  rect(ctx, x - headW * 0.42, headY + headH * 0.55, 2 * scale, headH * 0.15, skinShadow);
  rect(ctx, x + headW * 0.3, headY + headH * 0.55, 2 * scale, headH * 0.15, skinShadow);
  rect(ctx, x - headW * 0.58, headY + headH * 0.43, 3 * scale, 4 * scale, skin);
  rect(ctx, x + headW * 0.48, headY + headH * 0.43, 3 * scale, 4 * scale, skin);
  rect(ctx, x - headW * 0.56, headY + headH * 0.46, 1 * scale, 2 * scale, skinLight);
  rect(ctx, x + headW * 0.57, headY + headH * 0.46, 1 * scale, 2 * scale, skinShadow);
  rect(ctx, x - headW * 0.35, headY + headH * 0.21, headW * 0.7, 1.5 * scale, 'rgba(255,242,214,0.22)');
  rect(ctx, x - headW * 0.37, headY + headH * 0.59, 2.5 * scale, 2 * scale, 'rgba(255,224,188,0.19)');
  rect(ctx, x + headW * 0.24, headY + headH * 0.59, 2.5 * scale, 2 * scale, 'rgba(255,224,188,0.16)');

  // Eyebrows, eyes, nose bridge, nostril, cheek highlight and mouth.
  rect(ctx, x - headW * 0.28, headY + headH * 0.39, 4 * scale, 1.4 * scale, '#34252a');
  rect(ctx, x + headW * 0.08, headY + headH * 0.39, 4 * scale, 1.4 * scale, '#34252a');
  rect(ctx, x - headW * 0.25, headY + headH * 0.47, 2.5 * scale, 2 * scale, '#fff4dc');
  rect(ctx, x + headW * 0.11, headY + headH * 0.47, 2.5 * scale, 2 * scale, '#fff4dc');
  rect(ctx, x - headW * 0.21, headY + headH * 0.48, 1.4 * scale, 1.6 * scale, '#1a1c25');
  rect(ctx, x + headW * 0.15, headY + headH * 0.48, 1.4 * scale, 1.6 * scale, '#1a1c25');
  rect(ctx, x - headW * 0.25, headY + headH * 0.46, 1 * scale, 1 * scale, '#ffffff');
  rect(ctx, x + headW * 0.13, headY + headH * 0.46, 1 * scale, 1 * scale, '#ffffff');
  rect(ctx, x - headW * 0.29, headY + headH * 0.55, 4 * scale, 1 * scale, 'rgba(30,22,23,0.24)');
  rect(ctx, x + headW * 0.1, headY + headH * 0.55, 4 * scale, 1 * scale, 'rgba(30,22,23,0.24)');
  rect(ctx, x - 2 * scale, headY + headH * 0.73, 4 * scale, 1 * scale, '#d8a18b');
  rect(ctx, x - 0.5 * scale, headY + headH * 0.5, 1.3 * scale, 3 * scale, skinLight);
  rect(ctx, x - 1.5 * scale, headY + headH * 0.67, 3 * scale, 1 * scale, skinShadow);
  rect(ctx, x - 3 * scale, headY + headH * 0.76, 6 * scale, 1.2 * scale, '#532b28');
  rect(ctx, x - headW * 0.28, headY + headH * 0.71, 2 * scale, 1 * scale, 'rgba(255,231,190,0.42)');
  rect(ctx, x + headW * 0.23, headY + headH * 0.71, 2 * scale, 1 * scale, 'rgba(255,231,190,0.35)');

  if (app.beardStyle === 'full_beard') {
    rect(ctx, x - headW * 0.4, headY + headH * 0.68, headW * 0.8, headH * 0.28, '#2a1e1b');
    rect(ctx, x - headW * 0.33, headY + headH * 0.72, headW * 0.66, 1.5 * scale, '#50372f');
    for (let i = -2; i <= 2; i += 1) rect(ctx, x + i * 2.2 * scale, headY + headH * 0.79, 1 * scale, 1 * scale, '#8b5f44');
  } else if (app.beardStyle === 'goatee') {
    rect(ctx, x - 2.2 * scale, headY + headH * 0.77, 4.4 * scale, 3 * scale, '#2a1e1b');
    rect(ctx, x - 1 * scale, headY + headH * 0.76, 2 * scale, 1 * scale, '#80553b');
  } else if (app.beardStyle === 'mustache') {
    rect(ctx, x - 4 * scale, headY + headH * 0.62, 3.5 * scale, 1.5 * scale, '#2a1e1b');
    rect(ctx, x + 0.5 * scale, headY + headH * 0.62, 3.5 * scale, 1.5 * scale, '#2a1e1b');
  } else if (app.beardStyle === 'stubble') {
    for (let i = -3; i <= 3; i += 1) rect(ctx, x + i * 1.5 * scale, headY + headH * 0.78, 1 * scale, 1 * scale, '#51403b');
  }

  drawHair(ctx, app.hairStyle, x, headY + 1, headW, skin, app.hairColor, scale);
  if (app.hairStyle !== 'bald') {
    for (let strand = -3; strand <= 3; strand += 1) {
      const hx = x + strand * headW * 0.105;
      rect(ctx, hx, headY - 1 * scale + (Math.abs(strand) % 2) * scale, 1.15 * scale, 2.2 * scale, hairHighlight);
    }
  }
  if (app.hairStyle === 'fade' || app.hairStyle === 'short') {
    for (let line = 0; line < 4; line += 1) {
      rect(ctx, x - headW * 0.42 + line * 2.4 * scale, headY + 5 * scale, 1 * scale, 1.2 * scale, 'rgba(255,255,255,0.18)');
    }
  }
  if (app.accessories.headband) {
    rect(ctx, x - headW * 0.55, headY + headH * 0.22, headW * 1.1, 2.5 * scale, '#f2f0e7');
    rect(ctx, x - headW * 0.5, headY + headH * 0.22, headW, 1 * scale, '#ffffff');
    rect(ctx, x + headW * 0.42, headY + headH * 0.18, 3 * scale, 4 * scale, team.jersey);
  }
  if (app.accessories.armSleeve) {
    rect(ctx, x - bodyW * 1.10, armY + armLen * 0.25 + leftRaise, bodyW * 0.4, 2 * scale, team.trim);
    rect(ctx, x + bodyW * 0.70, armY + armLen * 0.25 + rightRaise, bodyW * 0.4, 2 * scale, team.trim);
    for (let seam = 0; seam < 4; seam += 1) {
      rect(ctx, x - bodyW * 1.08, armY + (8 + seam * 4) * scale + leftRaise, bodyW * 0.34, 1 * scale, 'rgba(255,255,255,0.18)');
      rect(ctx, x + bodyW * 0.72, armY + (8 + seam * 4) * scale + rightRaise, bodyW * 0.34, 1 * scale, 'rgba(255,255,255,0.18)');
    }
  }
  if (app.accessories.goggles) {
    rect(ctx, x - headW * 0.5, headY + headH * 0.42, headW * 0.44, 4 * scale, '#101c2b');
    rect(ctx, x + headW * 0.06, headY + headH * 0.42, headW * 0.44, 4 * scale, '#101c2b');
    rect(ctx, x - headW * 0.43, headY + headH * 0.47, headW * 0.27, 1 * scale, '#a7e5f1');
    rect(ctx, x + headW * 0.12, headY + headH * 0.47, headW * 0.27, 1 * scale, '#a7e5f1');
  }

  // Controlled player marker, stamina strip and a subtle light rim around the sprite.
  if (actor.id === game.controlledId) {
    const markerY = worldY(actor.y) + 3;
    ctx.fillStyle = 'rgba(255,228,92,0.18)';
    ctx.beginPath();
    ctx.ellipse(x, markerY, bodyW * 1.2, 5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe45c';
    ctx.beginPath();
    ctx.moveTo(x, markerY - 7);
    ctx.lineTo(x - 7, markerY + 3);
    ctx.lineTo(x + 7, markerY + 3);
    ctx.closePath();
    ctx.fill();
    rect(ctx, x - 22 * scale, headY - 13 * scale, 44 * scale, 4 * scale, '#182033');
    rect(ctx, x - 21 * scale, headY - 12 * scale, 42 * scale * (actor.stamina / 100), 2 * scale, '#9be56c');
  }

  if (game.onFireTeam === actor.team) {
    const flicker = Math.sin(game.gameTime * 23 + actor.x) > 0;
    for (let i = 0; i < 4; i += 1) {
      const offset = (i - 1.5) * 4 * scale;
      rect(ctx, x - bodyW * 0.78 + offset, torsoTop + torsoH - 5 * scale, 2.5 * scale, flicker ? 7 * scale : 4 * scale, i % 2 ? '#ff8b35' : '#ffd34f');
    }
  }
  drawPlayerNameTag(ctx, actor, actor.id === game.controlledId);
}

function drawBall(ctx: CanvasRenderingContext2D, ball: NonNullable<GameEngine['ball']>, time: number, game: GameEngine): void {
  const depth = depthFactor(ball.y);
  const scale = 0.82 + depth * 0.28;
  const x = worldX(ball.x, ball.y);
  const y = worldY(ball.y, ball.z);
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

  const owner = ball.ownerId ? game.actors.find((actor) => actor.id === ball.ownerId) : undefined;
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
