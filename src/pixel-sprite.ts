import { TEAM_COLORS, type TeamId } from './constants';
import type { PlayerProfile } from './players';
import {
  BALL_RAMP, SKIN_RAMPS, SOLE_RAMP, WHITE_RAMP, hairRamp, hexToRgb, makeRamp, mix,
  type RGB, type Ramp
} from './pixel-color';
import type { ShotMechanics, ShotStyle } from './shooting';
import { getShotMechanics, SHOT_SPRITE_FRAMES } from './shooting';
import type { DunkStyle } from './dunking';
import { DUNK_SPRITE_FRAMES } from './dunking';

/**
 * Procedural pixel-sprite generator.
 *
 * Every body part is described with simple analytic shapes (ellipses, capsules
 * and rounded boxes). Each shape knows its own surface normal, so the sprite is
 * lit like a rounded 3D form: four hue-shifted tones per material, a soft
 * contact shadow wherever one part overlaps another, colored inner contour
 * lines between parts and a 1px colored ("sel-out") outer outline. The result
 * is a chunky, rounded look instead of flat rectangles.
 */

export type SpriteView = 'front' | 'back' | 'side';
export type SpritePose =
  | 'idle' | 'run' | 'dribble' | 'dribbleIdle' | 'hold' | 'shoot' | 'shootRelease'
  | 'dunk' | 'jump' | 'block' | 'pass' | 'defend';

export const SPRITE_W = 48;
export const SPRITE_H = 80;
export const ANCHOR_X = 24;
export const ANCHOR_Y = 77;

export const POSE_FRAMES: Record<SpritePose, number> = {
  idle: 2, run: 4, dribble: 4, dribbleIdle: 2, hold: 1, shoot: SHOT_SPRITE_FRAMES, shootRelease: 1,
  dunk: DUNK_SPRITE_FRAMES, jump: 1, block: 1, pass: 1, defend: 2
};

type Vec = { x: number; y: number };
type Normal = [number, number];

interface Prim {
  test(px: number, py: number): Normal | null;
  bounds: [number, number, number, number];
}

function ellipse(cx: number, cy: number, rx: number, ry: number): Prim {
  return {
    bounds: [cx - rx, cy - ry, cx + rx, cy + ry],
    test(px, py) {
      const u = (px - cx) / rx;
      const v = (py - cy) / ry;
      return u * u + v * v <= 1 ? [u, v] : null;
    }
  };
}

function capsule(a: Vec, b: Vec, r: number, r2 = r): Prim {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = Math.max(1e-6, dx * dx + dy * dy);
  return {
    bounds: [Math.min(a.x, b.x) - Math.max(r, r2), Math.min(a.y, b.y) - Math.max(r, r2), Math.max(a.x, b.x) + Math.max(r, r2), Math.max(a.y, b.y) + Math.max(r, r2)],
    test(px, py) {
      const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / len2));
      const qx = a.x + dx * t;
      const qy = a.y + dy * t;
      const rr = r + (r2 - r) * t;
      const ox = px - qx;
      const oy = py - qy;
      return ox * ox + oy * oy <= rr * rr ? [ox / rr, oy / rr] : null;
    }
  };
}

function rbox(x0: number, y0: number, x1: number, y1: number, r: number): Prim {
  return {
    bounds: [x0, y0, x1, y1],
    test(px, py) {
      if (px < x0 || px > x1 || py < y0 || py > y1) return null;
      const qx = Math.max(x0 + r, Math.min(x1 - r, px));
      const qy = Math.max(y0 + r, Math.min(y1 - r, py));
      const ox = px - qx;
      const oy = py - qy;
      return ox * ox + oy * oy <= r * r ? [ox / r, oy / r] : null;
    }
  };
}

interface PartOptions {
  clip?: (x: number, y: number) => boolean;
  far?: boolean;
  merge?: string;
  light?: [number, number, number];
  thresholds?: [number, number, number];
  noOutline?: boolean;
}

interface Part extends PartOptions {
  name: string;
  group: number;
  ramp: Ramp;
  prims: Prim[];
}

const DEFAULT_LIGHT = normalize3([-0.5, -0.68, 0.62]);
const DEFAULT_THRESHOLDS: [number, number, number] = [0.06, 0.46, 0.86];

function normalize3(v: [number, number, number]): [number, number, number] {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
}

class PixelCanvas {
  readonly w = SPRITE_W;
  readonly h = SPRITE_H;
  parts: Part[] = [];
  partIdx = new Int16Array(SPRITE_W * SPRITE_H).fill(-1);
  nx = new Float32Array(SPRITE_W * SPRITE_H);
  ny = new Float32Array(SPRITE_W * SPRITE_H);
  color = new Uint8ClampedArray(SPRITE_W * SPRITE_H * 4);
  private groupCounter = 0;

  add(name: string, ramp: Ramp, prims: Prim[], options: PartOptions = {}, sameGroupAs?: string): void {
    let group: number;
    if (sameGroupAs) {
      const existing = this.parts.find((part) => part.name === sameGroupAs);
      group = existing ? existing.group : ++this.groupCounter;
    } else {
      group = ++this.groupCounter;
    }
    this.parts.push({ name, group, ramp, prims, ...options });
  }

  rasterize(): void {
    for (let i = 0; i < this.parts.length; i += 1) {
      const part = this.parts[i];
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const prim of part.prims) {
        x0 = Math.min(x0, prim.bounds[0]); y0 = Math.min(y0, prim.bounds[1]);
        x1 = Math.max(x1, prim.bounds[2]); y1 = Math.max(y1, prim.bounds[3]);
      }
      const sx = Math.max(0, Math.floor(x0) - 1), ex = Math.min(this.w - 1, Math.ceil(x1) + 1);
      const sy = Math.max(0, Math.floor(y0) - 1), ey = Math.min(this.h - 1, Math.ceil(y1) + 1);
      for (let y = sy; y <= ey; y += 1) {
        for (let x = sx; x <= ex; x += 1) {
          const px = x + 0.5, py = y + 0.5;
          if (part.clip && !part.clip(px, py)) continue;
          let best: Normal | null = null;
          let bestMag = Infinity;
          for (const prim of part.prims) {
            const n = prim.test(px, py);
            if (n) {
              const mag = n[0] * n[0] + n[1] * n[1];
              if (mag < bestMag) { bestMag = mag; best = n; }
            }
          }
          if (!best) continue;
          const k = y * this.w + x;
          this.partIdx[k] = i;
          this.nx[k] = best[0];
          this.ny[k] = best[1];
        }
      }
    }
  }

  part(x: number, y: number): Part | null {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    const i = this.partIdx[y * this.w + x];
    return i >= 0 ? this.parts[i] : null;
  }

  shade(): void {
    const groupAt = (x: number, y: number): number => {
      const p = this.part(x, y);
      return p ? p.group : -1;
    };
    for (let y = 0; y < this.h; y += 1) {
      for (let x = 0; x < this.w; x += 1) {
        const k = y * this.w + x;
        const pi = this.partIdx[k];
        if (pi < 0) continue;
        const part = this.parts[pi];
        const nx = this.nx[k];
        const ny = this.ny[k];
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        const L = part.light ?? DEFAULT_LIGHT;
        const th = part.thresholds ?? DEFAULT_THRESHOLDS;
        const I = nx * L[0] + ny * L[1] + nz * L[2];
        let tone = I < th[0] ? 0 : I < th[1] ? 1 : I < th[2] ? 2 : 3;
        if (part.far) tone = Math.max(0, tone - 1);
        // Contact shadow: anything in front of this pixel, just above/left, darkens it.
        const g = part.group;
        if (groupAt(x, y - 1) > g || groupAt(x - 1, y - 1) > g || groupAt(x, y - 2) > g || groupAt(x - 1, y) > g) {
          tone = Math.min(tone, 1);
        }
        let rgb: RGB = tone === 0 ? part.ramp.deep : tone === 1 ? part.ramp.shade : tone === 2 ? part.ramp.base : part.ramp.light;
        // Inner contour where a part sits behind a different part.
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const other = this.part(x + dx, y + dy);
          if (other && other.group > g && !(part.merge && part.merge === other.merge)) {
            rgb = other.ramp === part.ramp ? part.ramp.deep : part.ramp.line;
            break;
          }
        }
        this.put(x, y, rgb);
      }
    }
  }

  put(x: number, y: number, rgb: RGB, alpha = 255): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const k = (y * this.w + x) * 4;
    this.color[k] = rgb[0]; this.color[k + 1] = rgb[1]; this.color[k + 2] = rgb[2]; this.color[k + 3] = alpha;
  }

  opaque(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return false;
    return this.color[(y * this.w + x) * 4 + 3] > 0;
  }

  /** Paint only over existing sprite pixels. */
  paint(x: number, y: number, rgb: RGB): void {
    const rx = Math.round(x), ry = Math.round(y);
    if (this.opaque(rx, ry)) this.put(rx, ry, rgb);
  }

  isPart(x: number, y: number, ...names: string[]): boolean {
    const p = this.part(Math.round(x), Math.round(y));
    return !!p && names.includes(p.name);
  }

  outline(): void {
    const src = new Uint8ClampedArray(this.color);
    const opaque = (x: number, y: number): boolean =>
      x >= 0 && y >= 0 && x < this.w && y < this.h && src[(y * this.w + x) * 4 + 3] > 0;
    for (let y = 0; y < this.h; y += 1) {
      for (let x = 0; x < this.w; x += 1) {
        if (opaque(x, y)) continue;
        for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
          if (!opaque(x + dx, y + dy)) continue;
          const p = this.part(x + dx, y + dy);
          if (p?.noOutline) continue;
          this.put(x, y, p ? p.ramp.line : [24, 18, 22]);
          break;
        }
      }
    }
  }

  toCanvas(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = this.w;
    canvas.height = this.h;
    const ctx = canvas.getContext('2d')!;
    const image = ctx.createImageData(this.w, this.h);
    image.data.set(this.color);
    ctx.putImageData(image, 0, 0);
    return canvas;
  }
}

const LETTERS: Record<string, string[]> = {
  A:['010','101','111','101','101'], B:['110','101','110','101','110'], C:['011','100','100','100','011'],
  D:['110','101','101','101','110'], E:['111','100','110','100','111'], F:['111','100','110','100','100'],
  G:['011','100','101','101','011'], H:['101','101','111','101','101'], I:['111','010','010','010','111'],
  J:['001','001','001','101','010'], K:['101','101','110','101','101'], L:['100','100','100','100','111'],
  M:['101','111','111','101','101'], N:['101','111','111','111','101'], O:['010','101','101','101','010'],
  P:['110','101','110','100','100'], Q:['010','101','101','111','011'], R:['110','101','110','101','101'],
  S:['011','100','010','001','110'], T:['111','010','010','010','010'], U:['101','101','101','101','111'],
  V:['101','101','101','101','010'], W:['101','101','111','111','101'], X:['101','101','010','101','101'],
  Y:['101','101','010','010','010'], Z:['111','001','010','100','111']
};

function drawUniformMark(pc: PixelCanvas, value: string, centerX: number, top: number, fill: RGB, shadow: RGB): void {
  const text = value.replace(/[^A-Z]/g, '').slice(0, 3);
  if (!text) return;
  const width = text.length * 3 + (text.length - 1);
  let x0 = Math.round(centerX - width / 2);
  for (const ch of text) {
    const rows = LETTERS[ch] ?? LETTERS.N;
    for (let row = 0; row < 5; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        if (rows[row][col] !== '1') continue;
        pc.paint(x0 + col + 1, top + row + 1, shadow);
        pc.paint(x0 + col, top + row, fill);
      }
    }
    x0 += 4;
  }
}

const DIGITS: Record<string, string[]> = {
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '011', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '010', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111']
};

function drawNumber(pc: PixelCanvas, value: number, centerX: number, top: number, fill: RGB, shadow: RGB): void {
  const text = String(Math.abs(value)).slice(-2);
  const width = text.length * 3 + (text.length - 1);
  let x0 = Math.round(centerX - width / 2);
  for (const ch of text) {
    const rows = DIGITS[ch] ?? DIGITS['0'];
    for (let r = 0; r < 5; r += 1) {
      for (let c = 0; c < 3; c += 1) {
        if (rows[r][c] === '1') {
          pc.paint(x0 + c + 1, top + r + 1, shadow);
          pc.paint(x0 + c, top + r, fill);
        }
      }
    }
    x0 += 4;
  }
}

// ---------------------------------------------------------------------------
// Pose description

interface ArmPose { upper: number; fore: number }
interface LegPose { thigh: number; calf: number }
interface FrontLeg { lift: number; spread: number }

interface PoseSpec {
  armA: ArmPose; // front/back: screen-left arm (angle + = outward). side: near arm (angle + = forward)
  armB: ArmPose; // front/back: screen-right arm (ball hand). side: far arm
  legA: LegPose; legB: LegPose; // side view legs (near, far)
  frontA: FrontLeg; frontB: FrontLeg; // front/back legs (left, right)
  torsoDrop: number;
  lean: number;
}

const rest = (): PoseSpec => ({
  armA: { upper: 9, fore: 4 }, armB: { upper: 9, fore: 4 },
  legA: { thigh: 6, calf: 2 }, legB: { thigh: -7, calf: -4 },
  frontA: { lift: 0, spread: 0.4 }, frontB: { lift: 0, spread: 0.4 },
  torsoDrop: 0, lean: 0
});

interface ShotArmPair { a: ArmPose; b: ArmPose }
interface ShotForm {
  side: [ShotArmPair, ShotArmPair, ShotArmPair];
  front: [ShotArmPair, ShotArmPair, ShotArmPair];
  raiseDelay: number;
}
const SHOT_FORMS: Record<ShotStyle, ShotForm> = {
  'one-motion': {
    side: [
      { a: { upper: 24, fore: 112 }, b: { upper: 20, fore: 106 } },
      { a: { upper: 52, fore: 154 }, b: { upper: 42, fore: 146 } },
      { a: { upper: 168, fore: 178 }, b: { upper: 150, fore: 174 } }
    ],
    front: [
      { a: { upper: 22, fore: -98 }, b: { upper: 22, fore: -98 } },
      { a: { upper: 42, fore: -124 }, b: { upper: 42, fore: -124 } },
      { a: { upper: 162, fore: 178 }, b: { upper: 174, fore: 184 } }
    ],
    raiseDelay: 0.04
  },
  'high-release': {
    side: [
      { a: { upper: 24, fore: 112 }, b: { upper: 20, fore: 106 } },
      { a: { upper: 72, fore: 158 }, b: { upper: 58, fore: 150 } },
      { a: { upper: 178, fore: 184 }, b: { upper: 164, fore: 178 } }
    ],
    front: [
      { a: { upper: 22, fore: -98 }, b: { upper: 22, fore: -98 } },
      { a: { upper: 48, fore: -136 }, b: { upper: 48, fore: -136 } },
      { a: { upper: 174, fore: 186 }, b: { upper: 180, fore: 186 } }
    ],
    raiseDelay: 0.34
  },
  'two-motion': {
    side: [
      { a: { upper: 24, fore: 112 }, b: { upper: 20, fore: 106 } },
      { a: { upper: 88, fore: 154 }, b: { upper: 74, fore: 146 } },
      { a: { upper: 172, fore: 180 }, b: { upper: 162, fore: 178 } }
    ],
    front: [
      { a: { upper: 22, fore: -98 }, b: { upper: 22, fore: -98 } },
      { a: { upper: 70, fore: -138 }, b: { upper: 70, fore: -138 } },
      { a: { upper: 172, fore: 184 }, b: { upper: 178, fore: 184 } }
    ],
    raiseDelay: 0.78
  },
  'push-release': {
    side: [
      { a: { upper: 42, fore: 118 }, b: { upper: 34, fore: 114 } },
      { a: { upper: 48, fore: 128 }, b: { upper: 40, fore: 122 } },
      { a: { upper: 132, fore: 160 }, b: { upper: 118, fore: 148 } }
    ],
    front: [
      { a: { upper: 38, fore: -92 }, b: { upper: 38, fore: -92 } },
      { a: { upper: 55, fore: -100 }, b: { upper: 55, fore: -100 } },
      { a: { upper: 116, fore: 158 }, b: { upper: 132, fore: 164 } }
    ],
    raiseDelay: 0.12
  },
  'compact-set': {
    side: [
      { a: { upper: 24, fore: 112 }, b: { upper: 20, fore: 106 } },
      { a: { upper: 62, fore: 148 }, b: { upper: 50, fore: 140 } },
      { a: { upper: 158, fore: 172 }, b: { upper: 146, fore: 166 } }
    ],
    front: [
      { a: { upper: 22, fore: -98 }, b: { upper: 22, fore: -98 } },
      { a: { upper: 58, fore: -126 }, b: { upper: 58, fore: -126 } },
      { a: { upper: 154, fore: 174 }, b: { upper: 168, fore: 178 } }
    ],
    raiseDelay: 0.68
  },
  fadeaway: {
    side: [
      { a: { upper: 24, fore: 112 }, b: { upper: 20, fore: 106 } },
      { a: { upper: 78, fore: 158 }, b: { upper: 68, fore: 150 } },
      { a: { upper: 178, fore: 184 }, b: { upper: 166, fore: 180 } }
    ],
    front: [
      { a: { upper: 22, fore: -98 }, b: { upper: 22, fore: -98 } },
      { a: { upper: 84, fore: -140 }, b: { upper: 84, fore: -140 } },
      { a: { upper: 176, fore: 184 }, b: { upper: 180, fore: 184 } }
    ],
    raiseDelay: 0.42
  },
  hook: {
    side: [
      { a: { upper: 52, fore: 124 }, b: { upper: 28, fore: 112 } },
      { a: { upper: 104, fore: 166 }, b: { upper: 42, fore: 126 } },
      { a: { upper: 178, fore: 188 }, b: { upper: 72, fore: 128 } }
    ],
    front: [
      { a: { upper: 42, fore: -98 }, b: { upper: 18, fore: -112 } },
      { a: { upper: 98, fore: -148 }, b: { upper: 34, fore: -110 } },
      { a: { upper: 180, fore: 188 }, b: { upper: 74, fore: 118 } }
    ],
    raiseDelay: 0.74
  }
};

interface DunkPoseKey {
  ball: ArmPose;
  off: ArmPose;
  legA: LegPose;
  legB: LegPose;
  frontA: FrontLeg;
  frontB: FrontLeg;
  torsoDrop: number;
  lean: number;
}

type DunkForm = [DunkPoseKey, DunkPoseKey, DunkPoseKey, DunkPoseKey];
const dk = (
  ball: ArmPose, off: ArmPose,
  legA: LegPose, legB: LegPose,
  torsoDrop: number, lean: number,
  frontA: FrontLeg = { lift: 3, spread: 1 },
  frontB: FrontLeg = { lift: 2, spread: 1 }
): DunkPoseKey => ({ ball, off, legA, legB, frontA, frontB, torsoDrop, lean });

/** Four motion keys are eased across twelve frames for each signature finish. */
const DUNK_FORMS: Record<DunkStyle, DunkForm> = {
  'one-hand': [
    dk({ upper: 18, fore: 35 }, { upper: 24, fore: 62 }, { thigh: 34, calf: -12 }, { thigh: -24, calf: -44 }, 2, 0),
    dk({ upper: 82, fore: 112 }, { upper: 8, fore: 96 }, { thigh: 48, calf: -26 }, { thigh: -36, calf: -66 }, 1, 0),
    dk({ upper: 158, fore: 174 }, { upper: 12, fore: 84 }, { thigh: 58, calf: -38 }, { thigh: -28, calf: -76 }, 0, 0),
    dk({ upper: 176, fore: 184 }, { upper: 8, fore: 78 }, { thigh: 40, calf: -22 }, { thigh: -18, calf: -52 }, 0, 0)
  ],
  'two-hand': [
    dk({ upper: 22, fore: 46 }, { upper: 18, fore: 42 }, { thigh: 30, calf: -10 }, { thigh: -24, calf: -42 }, 2, 0),
    dk({ upper: 88, fore: 122 }, { upper: 82, fore: 118 }, { thigh: 52, calf: -30 }, { thigh: -35, calf: -68 }, 1, 0),
    dk({ upper: 174, fore: 184 }, { upper: 168, fore: 180 }, { thigh: 60, calf: -42 }, { thigh: -32, calf: -76 }, 0, 0),
    dk({ upper: 178, fore: 188 }, { upper: 174, fore: 184 }, { thigh: 42, calf: -22 }, { thigh: -20, calf: -48 }, 0, 0)
  ],
  tomahawk: [
    dk({ upper: 62, fore: -48 }, { upper: 24, fore: 70 }, { thigh: 28, calf: -4 }, { thigh: -24, calf: -40 }, 1, 0),
    dk({ upper: 118, fore: 28 }, { upper: 8, fore: 98 }, { thigh: 54, calf: -32 }, { thigh: -38, calf: -70 }, 0, -1),
    dk({ upper: 172, fore: 154 }, { upper: 12, fore: 84 }, { thigh: 62, calf: -40 }, { thigh: -30, calf: -78 }, 0, -1),
    dk({ upper: 180, fore: 188 }, { upper: 8, fore: 78 }, { thigh: 42, calf: -20 }, { thigh: -18, calf: -46 }, 0, 0)
  ],
  windmill: [
    dk({ upper: -42, fore: 12 }, { upper: 30, fore: 82 }, { thigh: 25, calf: -6 }, { thigh: -28, calf: -42 }, 2, 1),
    dk({ upper: 38, fore: 62 }, { upper: 58, fore: 120 }, { thigh: 48, calf: -28 }, { thigh: -40, calf: -72 }, 1, 1),
    dk({ upper: 122, fore: 146 }, { upper: 30, fore: 92 }, { thigh: 62, calf: -42 }, { thigh: -34, calf: -78 }, 0, 0),
    dk({ upper: 178, fore: 184 }, { upper: 8, fore: 80 }, { thigh: 42, calf: -22 }, { thigh: -18, calf: -48 }, 0, 0)
  ],
  cradle: [
    dk({ upper: 30, fore: 136 }, { upper: 52, fore: 118 }, { thigh: 36, calf: -18 }, { thigh: -22, calf: -42 }, 2, 0),
    dk({ upper: 72, fore: 158 }, { upper: 22, fore: 96 }, { thigh: 68, calf: -50 }, { thigh: -32, calf: -72 }, 1, 0),
    dk({ upper: 154, fore: 178 }, { upper: 18, fore: 82 }, { thigh: 74, calf: -54 }, { thigh: -26, calf: -78 }, 0, 0),
    dk({ upper: 178, fore: 186 }, { upper: 14, fore: 78 }, { thigh: 46, calf: -24 }, { thigh: -16, calf: -46 }, 0, 0)
  ],
  reverse: [
    dk({ upper: 26, fore: 72 }, { upper: 54, fore: 132 }, { thigh: 38, calf: -22 }, { thigh: -18, calf: -34 }, 2, -1),
    dk({ upper: 92, fore: 136 }, { upper: 18, fore: 40 }, { thigh: 62, calf: -48 }, { thigh: -32, calf: -70 }, 1, -3),
    dk({ upper: 164, fore: 180 }, { upper: 28, fore: 28 }, { thigh: 72, calf: -54 }, { thigh: -24, calf: -76 }, 0, -4),
    dk({ upper: 178, fore: 184 }, { upper: 44, fore: 32 }, { thigh: 42, calf: -18 }, { thigh: -14, calf: -42 }, 0, -2)
  ],
  'double-clutch': [
    dk({ upper: 34, fore: 94 }, { upper: 28, fore: 76 }, { thigh: 28, calf: -10 }, { thigh: -24, calf: -38 }, 2, 0),
    dk({ upper: 152, fore: 178 }, { upper: 18, fore: 104 }, { thigh: 56, calf: -36 }, { thigh: -36, calf: -68 }, 0, 0),
    dk({ upper: 82, fore: 142 }, { upper: 12, fore: 86 }, { thigh: 72, calf: -54 }, { thigh: -28, calf: -78 }, 1, 1),
    dk({ upper: 178, fore: 186 }, { upper: 10, fore: 80 }, { thigh: 46, calf: -24 }, { thigh: -16, calf: -46 }, 0, 0)
  ]
};

function smoothStep(t: number): number {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
}
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
function lerpAngle(a: number, b: number, t: number): number {
  const delta = ((b - a + 540) % 360) - 180;
  return a + delta * t;
}
function lerpArm(a: ArmPose, b: ArmPose, t: number): ArmPose {
  return { upper: lerpAngle(a.upper, b.upper, t), fore: lerpAngle(a.fore, b.fore, t) };
}

function poseSpec(view: SpriteView, pose: SpritePose, frame: number, mechanics?: ShotMechanics, dunkStyle?: DunkStyle | null): PoseSpec {
  const s = rest();
  const side = view === 'side';
  const shotStyle = mechanics?.style ?? 'one-motion';
  const runLegs = (k: number): void => {
    const cycle: Array<[LegPose, LegPose]> = [
      [{ thigh: 34, calf: 8 }, { thigh: -28, calf: -78 }],
      [{ thigh: 4, calf: -14 }, { thigh: 42, calf: -6 }],
      [{ thigh: -28, calf: -78 }, { thigh: 34, calf: 8 }],
      [{ thigh: 42, calf: -6 }, { thigh: 4, calf: -14 }]
    ];
    [s.legA, s.legB] = cycle[k % 4];
    const lifts: Array<[number, number]> = [[4, 0], [1, 1], [0, 4], [1, 1]];
    s.frontA = { lift: lifts[k % 4][0], spread: 0.6 };
    s.frontB = { lift: lifts[k % 4][1], spread: 0.6 };
    s.lean = side ? 1 : 0;
  };
  const runArms = (k: number): void => {
    if (side) {
      const swing = [[-38, -6], [-4, 34], [48, 104], [6, 48]];
      const near = swing[k % 4];
      const far = swing[(k + 2) % 4];
      s.armA = { upper: near[0], fore: near[1] };
      s.armB = { upper: far[0], fore: far[1] };
    } else {
      const bend = [[10, 44], [12, 24], [10, 6], [12, 24]];
      s.armA = { upper: bend[k % 4][0], fore: bend[k % 4][1] };
      s.armB = { upper: bend[(k + 2) % 4][0], fore: bend[(k + 2) % 4][1] };
    }
  };

  switch (pose) {
    case 'idle':
      s.torsoDrop = frame % 2;
      s.armA = { upper: 10, fore: 6 + frame };
      s.armB = { upper: 10, fore: 6 + frame };
      break;
    case 'run':
      runLegs(frame); runArms(frame);
      break;
    case 'dribble':
    case 'dribbleIdle':
      if (pose === 'dribble') { runLegs(frame); runArms(frame); }
      else {
        s.torsoDrop = 1;
        s.legA = { thigh: 18, calf: -4 }; s.legB = { thigh: -14, calf: -14 };
        s.frontA = { lift: 1, spread: 1.2 }; s.frontB = { lift: 1, spread: 1.2 };
      }
      if (side) {
        s.armA = { upper: 26, fore: 58 + (frame % 2) * 8 };
        if (pose === 'dribbleIdle') s.armB = { upper: 50, fore: 95 };
      } else {
        s.armB = { upper: 28, fore: 14 + (frame % 2) * 10 };
        if (pose === 'dribbleIdle') s.armA = { upper: 26, fore: 60 };
      }
      break;
    case 'hold':
      if (side) { s.armA = { upper: 24, fore: 70 }; }
      else { s.armB = { upper: 26, fore: 12 }; }
      break;
    case 'shoot': {
      const form = SHOT_FORMS[shotStyle];
      const arms = side ? form.side : form.front;
      const dipEnd = mechanics?.dipEnd ?? 0.16;
      const setEnd = mechanics?.setEnd ?? 0.57;
      const meterCenter = mechanics?.meterCenter ?? 0.64;
      const raiseStart = lerp(dipEnd, setEnd, form.raiseDelay);
      const times = [0, dipEnd, raiseStart, setEnd, meterCenter];
      const keys = [arms[0], arms[0], arms[1], arms[1], arms[2]];
      const progress = Math.max(0, Math.min(1, frame / (POSE_FRAMES.shoot - 1)));
      let segment = 0;
      while (segment < times.length - 2 && progress > times[segment + 1]) segment += 1;
      const span = Math.max(0.0001, times[segment + 1] - times[segment]);
      const t = smoothStep((progress - times[segment]) / span);
      s.armA = lerpArm(keys[segment].a, keys[segment + 1].a, t);
      s.armB = lerpArm(keys[segment].b, keys[segment + 1].b, t);

      const gatherTorso = shotStyle === 'fadeaway' ? 2 : 4;
      const setTorso = shotStyle === 'fadeaway' ? 0 : 1;
      const bodyValues = [gatherTorso, gatherTorso, setTorso, setTorso, 0];
      const sampleBody = (): number => lerp(bodyValues[segment], bodyValues[segment + 1], t);
      s.torsoDrop = sampleBody();
      const leanValues = shotStyle === 'fadeaway' ? [0, 0, -2, -2, -3] : shotStyle === 'hook' ? [0, 0, -1, -1, -1] : [0, 0, 0, 0, 0];
      s.lean = lerp(leanValues[segment], leanValues[segment + 1], t);

      const gatherLegA = { thigh: 22, calf: -8 }, setLegA = { thigh: 16, calf: -6 }, releaseLegA = shotStyle === 'fadeaway' ? { thigh: 30, calf: -20 } : { thigh: 8, calf: 2 };
      const gatherLegB = { thigh: -16, calf: -15 }, setLegB = { thigh: -8, calf: -14 }, releaseLegB = shotStyle === 'fadeaway' ? { thigh: -7, calf: -30 } : { thigh: -4, calf: -10 };
      const gatherFrontA = { lift: 1, spread: 1.1 }, setFrontA = { lift: 1, spread: 0.8 }, releaseFrontA = shotStyle === 'fadeaway' ? { lift: 3, spread: 1.4 } : { lift: 0, spread: 0.4 };
      const gatherFrontB = { lift: 1, spread: 1.1 }, setFrontB = { lift: 1, spread: 0.8 }, releaseFrontB = shotStyle === 'fadeaway' ? { lift: 1, spread: 1.0 } : { lift: 0, spread: 0.4 };
      const legAKeys = [gatherLegA, gatherLegA, setLegA, setLegA, releaseLegA];
      const legBKeys = [gatherLegB, gatherLegB, setLegB, setLegB, releaseLegB];
      const frontAKeys = [gatherFrontA, gatherFrontA, setFrontA, setFrontA, releaseFrontA];
      const frontBKeys = [gatherFrontB, gatherFrontB, setFrontB, setFrontB, releaseFrontB];
      s.legA = { thigh: lerp(legAKeys[segment].thigh, legAKeys[segment + 1].thigh, t), calf: lerp(legAKeys[segment].calf, legAKeys[segment + 1].calf, t) };
      s.legB = { thigh: lerp(legBKeys[segment].thigh, legBKeys[segment + 1].thigh, t), calf: lerp(legBKeys[segment].calf, legBKeys[segment + 1].calf, t) };
      s.frontA = { lift: lerp(frontAKeys[segment].lift, frontAKeys[segment + 1].lift, t), spread: lerp(frontAKeys[segment].spread, frontAKeys[segment + 1].spread, t) };
      s.frontB = { lift: lerp(frontBKeys[segment].lift, frontBKeys[segment + 1].lift, t), spread: lerp(frontBKeys[segment].spread, frontBKeys[segment + 1].spread, t) };
      break;
    }
    case 'shootRelease':
      s.legA = { thigh: 8, calf: 2 }; s.legB = { thigh: -4, calf: -10 };
      if (side) { s.armA = { upper: 160, fore: 174 }; s.armB = { upper: 142, fore: 168 }; }
      else { s.armA = { upper: 150, fore: 176 }; s.armB = { upper: 168, fore: 182 }; }
      switch (shotStyle) {
        case 'one-motion':
          if (side) { s.armA = { upper: 168, fore: 178 }; s.armB = { upper: 150, fore: 174 }; }
          else { s.armA = { upper: 162, fore: 178 }; s.armB = { upper: 174, fore: 184 }; }
          break;
        case 'high-release':
          if (side) { s.armA = { upper: 178, fore: 184 }; s.armB = { upper: 164, fore: 178 }; }
          else { s.armA = { upper: 174, fore: 186 }; s.armB = { upper: 180, fore: 186 }; }
          break;
        case 'two-motion':
          if (side) { s.armA = { upper: 172, fore: 180 }; s.armB = { upper: 162, fore: 178 }; }
          else { s.armA = { upper: 172, fore: 184 }; s.armB = { upper: 178, fore: 184 }; }
          break;
        case 'push-release':
          if (side) { s.armA = { upper: 132, fore: 160 }; s.armB = { upper: 118, fore: 148 }; }
          else { s.armA = { upper: 116, fore: 158 }; s.armB = { upper: 132, fore: 164 }; }
          break;
        case 'compact-set':
          if (side) { s.armA = { upper: 158, fore: 172 }; s.armB = { upper: 146, fore: 166 }; }
          else { s.armA = { upper: 154, fore: 174 }; s.armB = { upper: 168, fore: 178 }; }
          break;
        case 'fadeaway':
          s.lean = -3;
          s.legA = { thigh: 30, calf: -20 }; s.legB = { thigh: -7, calf: -30 };
          s.frontA = { lift: 3, spread: 1.4 }; s.frontB = { lift: 1, spread: 1.0 };
          if (side) { s.armA = { upper: 178, fore: 184 }; s.armB = { upper: 166, fore: 180 }; }
          else { s.armA = { upper: 176, fore: 184 }; s.armB = { upper: 180, fore: 184 }; }
          break;
        case 'hook':
          s.lean = -1;
          if (side) { s.armA = { upper: 178, fore: 188 }; s.armB = { upper: 72, fore: 128 }; }
          else { s.armA = { upper: 180, fore: 188 }; s.armB = { upper: 74, fore: 118 }; }
          break;
      }
      break;
    case 'dunk': {
      if (!dunkStyle) {
        // Keep the original, restrained dunk for players at 7.5 dunk rating or lower.
        s.legA = { thigh: 64, calf: -18 }; s.legB = { thigh: -22, calf: -70 };
        s.frontA = { lift: 5, spread: 1 }; s.frontB = { lift: 2, spread: 1 };
        if (side) { s.armA = { upper: 168, fore: 176 }; s.armB = { upper: -58, fore: -30 }; }
        else { s.armA = { upper: 64, fore: 40 }; s.armB = { upper: 172, fore: 180 }; }
        break;
      }
      const form = DUNK_FORMS[dunkStyle];
      const progress = Math.max(0, Math.min(1, frame / (POSE_FRAMES.dunk - 1)));
      const scaled = progress * (form.length - 1);
      const segment = Math.min(form.length - 2, Math.floor(scaled));
      const t = smoothStep(scaled - segment);
      const from = form[segment], to = form[segment + 1];
      const ball = lerpArm(from.ball, to.ball, t);
      const off = lerpArm(from.off, to.off, t);
      if (side) { s.armA = ball; s.armB = off; }
      else { s.armB = ball; s.armA = off; }
      s.legA = { thigh: lerp(from.legA.thigh, to.legA.thigh, t), calf: lerp(from.legA.calf, to.legA.calf, t) };
      s.legB = { thigh: lerp(from.legB.thigh, to.legB.thigh, t), calf: lerp(from.legB.calf, to.legB.calf, t) };
      s.frontA = { lift: lerp(from.frontA.lift, to.frontA.lift, t), spread: lerp(from.frontA.spread, to.frontA.spread, t) };
      s.frontB = { lift: lerp(from.frontB.lift, to.frontB.lift, t), spread: lerp(from.frontB.spread, to.frontB.spread, t) };
      s.torsoDrop = lerp(from.torsoDrop, to.torsoDrop, t);
      s.lean = lerp(from.lean, to.lean, t);
      break;
    }
    case 'jump':
    case 'block':
      s.legA = { thigh: 22, calf: -16 }; s.legB = { thigh: -8, calf: -36 };
      s.frontA = { lift: 3, spread: 1 }; s.frontB = { lift: 3, spread: 1 };
      if (side) { s.armA = { upper: 174, fore: 180 }; s.armB = { upper: 162, fore: 176 }; }
      else { s.armA = { upper: 154, fore: 168 }; s.armB = { upper: 154, fore: 168 }; }
      break;
    case 'pass':
      s.legA = { thigh: 22, calf: 4 }; s.legB = { thigh: -16, calf: -6 };
      if (side) { s.armA = { upper: 78, fore: 88 }; s.armB = { upper: 66, fore: 84 }; }
      else { s.armA = { upper: 44, fore: -92 }; s.armB = { upper: 44, fore: -92 }; }
      break;
    case 'defend':
      s.torsoDrop = 2 + (frame % 2);
      s.legA = { thigh: 30, calf: 2 }; s.legB = { thigh: -26, calf: -4 };
      s.frontA = { lift: 2, spread: 3 + (frame % 2) }; s.frontB = { lift: 2, spread: 3 + (frame % 2) };
      if (side) { s.armA = { upper: 64, fore: 104 }; s.armB = { upper: 40, fore: 150 }; }
      else { s.armA = { upper: 74, fore: 112 }; s.armB = { upper: 74, fore: 112 + (frame % 2) * 10 }; }
      break;
  }
  return s;
}

export interface SpriteHandOffset {
  /** Horizontal sprite pixels from the player anchor; positive is screen-right. */
  x: number;
  /** Vertical sprite pixels above the player anchor. */
  y: number;
}

/** Calculates the exact hand coordinate used by the rendered shot pose. */
function calculateBallHandOffset(player: PlayerProfile, view: SpriteView, spec: PoseSpec, ballArm: 'A' | 'B'): SpriteHandOffset {
  const { heightScale, bodyWidth } = player.appearance;
  const legLen = Math.round(15 + (heightScale - 1) * 22);
  const torsoLen = Math.round(16 + (heightScale - 1) * 12);
  const thighLen = legLen * 0.52;
  const calfLen = legLen * 0.5;
  const upperLen = 7.2 + (heightScale - 1) * 6;
  const foreLen = 6.8 + (heightScale - 1) * 5;
  const upperRadius = 2.3 + (bodyWidth - 1) * 1.8;
  const sw = 7.6 + (bodyWidth - 1) * 7;
  const cx = ANCHOR_X;
  const side = view === 'side';

  const sideAnkleY = (leg: LegPose): number =>
    Math.cos(rad(leg.thigh)) * thighLen + Math.cos(rad(leg.calf)) * calfLen;
  const lowest = side
    ? Math.max(sideAnkleY(spec.legA), sideAnkleY(spec.legB))
    : Math.max(legLen - spec.frontA.lift * 1.6, legLen - spec.frontB.lift * 1.6);
  const shift = (ANCHOR_Y - 4) - lowest;
  const hipY = shift;
  const waistY = hipY - 3 + spec.torsoDrop * 0.5;
  const shY = waistY - torsoLen + spec.torsoDrop;

  let shoulder: Vec;
  let arm: ArmPose;
  let sign: number;
  if (side) {
    shoulder = { x: cx + 0.5 + spec.lean, y: shY + 1.5 };
    arm = ballArm === 'A' ? spec.armA : spec.armB;
    sign = 1;
  } else if (ballArm === 'A') {
    shoulder = { x: cx - sw + upperRadius * 0.55, y: shY + 1.6 };
    arm = spec.armA;
    sign = -1;
  } else {
    shoulder = { x: cx + sw - upperRadius * 0.55, y: shY + 1.6 };
    arm = spec.armB;
    sign = 1;
  }

  const elbow = {
    x: shoulder.x + sign * Math.sin(rad(arm.upper)) * upperLen,
    y: shoulder.y + Math.cos(rad(arm.upper)) * upperLen
  };
  const hand = {
    x: elbow.x + sign * Math.sin(rad(arm.fore)) * foreLen,
    y: elbow.y + Math.cos(rad(arm.fore)) * foreLen
  };
  return { x: hand.x - ANCHOR_X, y: ANCHOR_Y - hand.y };
}

/** Calculates the exact ball hand coordinate used by the rendered shot pose. */
export function getShotBallHandOffset(player: PlayerProfile, view: SpriteView, frame: number): SpriteHandOffset {
  const normalizedFrame = Math.max(0, Math.min(POSE_FRAMES.shoot - 1, Math.floor(frame)));
  const key = player.id + '|' + view + '|' + normalizedFrame;
  const cached = shotHandOffsetCache.get(key);
  if (cached) return cached;

  const mechanics = getShotMechanics(player);
  const spec = poseSpec(view, 'shoot', normalizedFrame, mechanics);
  const ballArm = view === 'side' || mechanics.style === 'hook' ? 'A' : 'B';
  const result = calculateBallHandOffset(player, view, spec, ballArm);
  shotHandOffsetCache.set(key, result);
  if (shotHandOffsetCache.size > 2048) {
    const oldest = shotHandOffsetCache.keys().next().value;
    if (oldest) shotHandOffsetCache.delete(oldest);
  }
  return result;
}

/** Calculates the exact hand coordinate for each animated dunk finish. */
export function getDunkBallHandOffset(
  player: PlayerProfile,
  view: SpriteView,
  frame: number,
  dunkStyle: DunkStyle | null
): SpriteHandOffset {
  const normalizedFrame = Math.max(0, Math.min(POSE_FRAMES.dunk - 1, Math.floor(frame)));
  const styleKey = dunkStyle ?? 'classic';
  const key = player.id + '|' + view + '|' + normalizedFrame + '|' + styleKey;
  const cached = dunkHandOffsetCache.get(key);
  if (cached) return cached;

  const spec = poseSpec(view, 'dunk', normalizedFrame, undefined, dunkStyle);
  const result = calculateBallHandOffset(player, view, spec, view === 'side' ? 'A' : 'B');
  dunkHandOffsetCache.set(key, result);
  if (dunkHandOffsetCache.size > 2048) {
    const oldest = dunkHandOffsetCache.keys().next().value;
    if (oldest) dunkHandOffsetCache.delete(oldest);
  }
  return result;
}

function rad(deg: number): number { return deg * Math.PI / 180; }

// ---------------------------------------------------------------------------
// Sprite construction

const FACE_DARK: RGB = hexToRgb('#1d1316');
const WHITE: RGB = [255, 255, 255];

function shoeAccent(number: number, teamGlow: string): string {
  const accents = [teamGlow, '#e2443d', '#f1c232', '#3f86ea', '#2b2f3a', '#8a52d8'];
  return accents[number % accents.length] ?? teamGlow;
}

export function buildPlayerSprite(
  player: PlayerProfile,
  teamIndex: TeamId,
  view: SpriteView,
  pose: SpritePose,
  frame: number,
  shotStyle?: ShotStyle,
  dunkStyle?: DunkStyle | null
): HTMLCanvasElement {
  const app = player.appearance;
  const team = TEAM_COLORS[teamIndex];
  const uniform = player.uniform;
  const side = view === 'side';
  const back = view === 'back';
  const mechanics = pose === 'shoot' || pose === 'shootRelease' ? getShotMechanics(player) : undefined;
  const spec = poseSpec(view, pose, frame, mechanics, dunkStyle);

  const skin = SKIN_RAMPS[app.skinTone];
  const hair = hairRamp(app.hairColor, app.hairAccentColor);
  const beardRamp = hairRamp(app.facialHairColor, app.hairAccentColor);
  const jersey = makeRamp(uniform?.base ?? team.jersey);
  const shorts = makeRamp(uniform?.shorts ?? team.shorts);
  const trim = makeRamp(uniform?.trim ?? team.trim, 0.04);
  const dark = makeRamp(uniform?.dark ?? team.dark, 0.1);
  const patternRgb = hexToRgb(uniform?.patternColor ?? team.trim);
  const numberRgb = hexToRgb(uniform?.number ?? uniform?.trim ?? team.trim);
  const shoe = makeRamp(shoeAccent(player.number, team.glow));
  const band = makeRamp(app.headbandColor || '#f2eee6', 0.05);

  const hs = app.heightScale;
  const bw = app.bodyWidth;
  const legLen = Math.round(15 + (hs - 1) * 22);
  const torsoLen = Math.round(16 + (hs - 1) * 12);
  const thighLen = legLen * 0.52;
  const calfLen = legLen * 0.5;
  const sw = 7.6 + (bw - 1) * 7;
  const hipHalf = 3.3 + (bw - 1) * 3;
  const upperLen = 7.2 + (hs - 1) * 6;
  const foreLen = 6.8 + (hs - 1) * 5;
  const ua = 2.3 + (bw - 1) * 1.8;
  const fa = ua - 0.35;
  const thighR = 3.2 + (bw - 1) * 1.6;
  const calfR = 2.5 + (bw - 1) * 1.0;
  const headRx = app.headShape === 'long' ? 7.5 : app.headShape === 'square' ? 8.4 : 8.1;
  const headRy = app.headShape === 'long' ? 9.6 : 9.0;
  const cx = ANCHOR_X;

  // --- skeleton in local coordinates: hip line at y = 0 ---
  const legPoints = (hipX: number, leg: LegPose): { hip: Vec; knee: Vec; ankle: Vec } => {
    const hip = { x: hipX, y: 0 };
    const knee = { x: hip.x + Math.sin(rad(leg.thigh)) * thighLen, y: hip.y + Math.cos(rad(leg.thigh)) * thighLen };
    const ankle = { x: knee.x + Math.sin(rad(leg.calf)) * calfLen, y: knee.y + Math.cos(rad(leg.calf)) * calfLen };
    return { hip, knee, ankle };
  };
  const frontLeg = (sign: number, leg: FrontLeg): { hip: Vec; knee: Vec; ankle: Vec } => {
    const hip = { x: cx + sign * hipHalf, y: 0 };
    const ankle = { x: hip.x + sign * leg.spread, y: legLen - leg.lift * 1.6 };
    const knee = { x: (hip.x + ankle.x) / 2 + sign * 0.6, y: (hip.y + ankle.y) / 2 - leg.lift * 0.2 };
    return { hip, knee, ankle };
  };

  const legsA = side ? legPoints(cx + 1, spec.legA) : frontLeg(-1, spec.frontA);
  const legsB = side ? legPoints(cx - 1, spec.legB) : frontLeg(1, spec.frontB);
  const lowest = Math.max(legsA.ankle.y, legsB.ankle.y);
  const groundAnkle = ANCHOR_Y - 4;
  const shift = groundAnkle - lowest;
  const off = (p: Vec): Vec => ({ x: p.x, y: p.y + shift });
  const lA = { hip: off(legsA.hip), knee: off(legsA.knee), ankle: off(legsA.ankle) };
  const lB = { hip: off(legsB.hip), knee: off(legsB.knee), ankle: off(legsB.ankle) };
  const hipY = shift;
  const waistY = hipY - 3 + spec.torsoDrop * 0.5;
  const shY = waistY - torsoLen + spec.torsoDrop;
  const lean = spec.lean;
  const headCy = shY - headRy + 0.5;
  const headCx = cx + lean + (side ? 0.5 : 0);

  const armPoints = (shoulder: Vec, arm: ArmPose, sign: number): { sh: Vec; el: Vec; hand: Vec } => {
    const el = { x: shoulder.x + sign * Math.sin(rad(arm.upper)) * upperLen, y: shoulder.y + Math.cos(rad(arm.upper)) * upperLen };
    const hand = { x: el.x + sign * Math.sin(rad(arm.fore)) * foreLen, y: el.y + Math.cos(rad(arm.fore)) * foreLen };
    return { sh: shoulder, el, hand };
  };

  const pc = new PixelCanvas();
  const headLight: [number, number, number] = side ? normalize3([0.35, -0.5, 0.8]) : normalize3([-0.32, -0.45, 0.84]);
  const headThresholds: [number, number, number] = [-0.25, 0.3, 0.9];

  // ---------------- limbs ----------------
  const addLeg = (name: string, legs: { hip: Vec; knee: Vec; ankle: Vec }, far: boolean, sign: number): void => {
    const sockTop = legs.ankle.y - Math.max(4, calfLen * 0.42);
    pc.add(name + 'Calf', skin, [capsule(legs.knee, legs.ankle, calfR + 0.3, calfR - 0.2)], { far, merge: name, clip: (_x, y) => y < sockTop });
    pc.add(name + 'Sock', WHITE_RAMP, [capsule(legs.knee, legs.ankle, calfR + 0.3, calfR - 0.2)], { far, merge: name, clip: (_x, y) => y >= sockTop }, name + 'Calf');
    const toe = side ? 2.2 : sign * 0.4;
    const shoePrims = side
      ? [ellipse(legs.ankle.x + toe, legs.ankle.y + 2, 5, 2.4), ellipse(legs.ankle.x, legs.ankle.y + 1, 3.2, 2.6)]
      : [ellipse(legs.ankle.x + toe, legs.ankle.y + 2.1, 3.8, 2.4), ellipse(legs.ankle.x, legs.ankle.y + 1, 3, 2.6)];
    const soleY = legs.ankle.y + 3.4;
    pc.add(name + 'Shoe', shoe, shoePrims, { far, merge: name + 'shoe', clip: (_x, y) => y < soleY });
    pc.add(name + 'Sole', SOLE_RAMP, shoePrims, { far, merge: name + 'shoe', clip: (_x, y) => y >= soleY }, name + 'Shoe');
  };

  const addArm = (name: string, arm: { sh: Vec; el: Vec; hand: Vec }, far: boolean, sleeve: boolean): void => {
    const ramp = sleeve ? dark : skin;
    pc.add(name + 'Upper', ramp, [capsule(arm.sh, arm.el, ua + 0.2, ua - 0.1)], { far, merge: name });
    const wristBand = app.accessories.wristbands;
    const bracelet = app.accessories.bracelet;
    const braceletRamp = makeRamp(app.accessories.braceletColor || '#c08b54', 0.04);
    const bandStart = 0.62, bandEnd = 0.86;
    const dx = arm.hand.x - arm.el.x, dy = arm.hand.y - arm.el.y;
    const len2 = Math.max(1e-6, dx * dx + dy * dy);
    const along = (x: number, y: number): number => ((x - arm.el.x) * dx + (y - arm.el.y) * dy) / len2;
    pc.add(name + 'Fore', ramp, [capsule(arm.el, arm.hand, fa + 0.1, fa - 0.3)], {
      far, merge: name,
      clip: wristBand ? (x, y) => { const t = along(x, y); return t < bandStart || t > bandEnd; } : undefined
    });
    if (wristBand) {
      pc.add(name + 'Band', WHITE_RAMP, [capsule(arm.el, arm.hand, fa + 0.35, fa)], {
        far, merge: name, clip: (x, y) => { const t = along(x, y); return t >= bandStart && t <= bandEnd; }
      }, name + 'Fore');
    }
    if (bracelet) {
      pc.add(name + 'Bracelet', braceletRamp, [capsule(arm.el, arm.hand, fa + 0.38, fa + 0.08)], {
        far, merge: name, clip: (x, y) => { const t = along(x, y); return t >= 0.88 && t <= 0.96; }
      }, name + 'Fore');
    }
    const hx = arm.hand.x + (arm.hand.x - arm.el.x) * 0.18;
    const hy = arm.hand.y + (arm.hand.y - arm.el.y) * 0.18;
    pc.add(name + 'Hand', skin, [ellipse(hx, hy, 2.5 + (bw - 1), 2.4)], { far, merge: name });
  };

  // ---------------- body parts ----------------
  const addShorts = (): void => {
    const hw = hipHalf + 4.2;
    const shortsBottom = hipY + thighLen * 0.62;
    if (side) {
      const prims = [
        rbox(cx - 5.4 * bw, waistY - 1, cx + 5 * bw, hipY + 4, 3.5),
        capsule(lA.hip, lA.knee, thighR + 1.8, thighR + 1.4),
        capsule(lB.hip, lB.knee, thighR + 1.8, thighR + 1.4)
      ];
      const kneeA = lA.hip.y + (lA.knee.y - lA.hip.y) * 0.68;
      const kneeB = lB.hip.y + (lB.knee.y - lB.hip.y) * 0.68;
      pc.add('shorts', shorts, prims, { clip: (_x, y) => y <= Math.max(kneeA, kneeB, hipY + 4) });
    } else {
      const prims = [
        rbox(cx - hw, waistY - 1, cx + hw, hipY + 4, 3),
        capsule(lA.hip, lA.knee, thighR + 1.9, thighR + 1.4),
        capsule(lB.hip, lB.knee, thighR + 1.9, thighR + 1.4)
      ];
      pc.add('shorts', shorts, prims, {
        clip: (x, y) => y <= shortsBottom + 1 && !(y > hipY + 2 && Math.abs(x - cx) < (y - hipY - 2) * 0.55)
      });
    }
  };

  const addTorso = (): void => {
    if (side) {
      const front = cx + 4.6 * bw + lean;
      const rear = cx - 5.4 * bw + lean * 0.5;
      pc.add('jersey', jersey, [rbox(rear, shY - 1, front, waistY + 2, 4.2)], {
        clip: (x, y) => !(((x - (front - 1.2)) / 2.4) ** 2 + ((y - (shY - 1)) / 3.2) ** 2 <= 1)
      });
    } else {
      const neckV = (x: number, y: number): boolean =>
        back ? ((x - cx) / 3.3) ** 2 + ((y - (shY - 1.5)) / 2.4) ** 2 <= 1 : Math.abs(x - cx) <= (shY + 4.2 - y) * 0.72 && y <= shY + 4.2;
      pc.add('jersey', jersey, [
        rbox(cx - sw, shY - 1, cx + sw, shY + 8, 4),
        rbox(cx - sw + 1.4, shY + 2, cx + sw - 1.4, waistY + 2, 3.2)
      ], { clip: (x, y) => !neckV(x, y) });
    }
  };

  const addNeck = (): void => {
    pc.add('neck', skin, [rbox(headCx - 2.9, shY - 5, headCx + 2.9, shY + 4, 2)], { far: true, thresholds: [0.3, 0.75, 0.95] });
  };

  const headPrims = (): Prim[] => {
    if (side) {
      return [
        ellipse(headCx - 0.4, headCy, headRx - 0.3, headRy),
        ellipse(headCx + 2.6, headCy + 3.4, 5, 4.9),
        ellipse(headCx + headRx + 0.1, headCy + 1.3, 1.4, 1.5)
      ];
    }
    const prims = [ellipse(headCx, headCy, headRx, headRy)];
    if (app.headShape === 'square') prims.push(rbox(headCx - headRx + 0.5, headCy - 1, headCx + headRx - 0.5, headCy + headRy - 0.4, 4.5));
    return prims;
  };

  const addHead = (): void => {
    if (!side) {
      const earY = headCy + 1.2;
      pc.add('earL', skin, [ellipse(headCx - headRx - 0.1, earY, 1.8, 2.4)], { light: headLight, thresholds: headThresholds });
      pc.add('earR', skin, [ellipse(headCx + headRx + 0.1, earY, 1.8, 2.4)], { light: headLight, thresholds: headThresholds }, 'earL');
    }
    pc.add('head', skin, headPrims(), { light: headLight, thresholds: headThresholds });
  };

  const inHead = (x: number, y: number, grow = 0): boolean =>
    ((x - headCx) / (headRx + grow)) ** 2 + ((y - headCy) / (headRy + grow)) ** 2 <= 1;

  const addHair = (): void => {
    const top = headCy - headRy;
    const style = app.hairStyle;
    const capLine = headCy - (style === 'fade' ? 4.6 : 3.4);
    // A buzz cut is painted onto the scalp as texture (see below), not built as volume.
    if (style === 'bald' || style === 'buzz') return;
    const big = style === 'afro';
    const dandy = style === 'dandy';
    const bowl = style === 'bowl';
    const middlePart = style === 'middle_part';
    const capPrims = big
      ? [ellipse(headCx - (side ? 1 : 0), headCy - 3.2, headRx + 3.6, headRy - 0.2)]
      : bowl
        ? [ellipse(headCx - (side ? 0.4 : 0), headCy - 0.4, headRx + 1.2, headRy + 1.1)]
        : middlePart
          ? [ellipse(headCx - (side ? 0.3 : 0), headCy - 0.5, headRx + 1.0, headRy + 0.8)]
          : dandy
            ? [ellipse(headCx - (side ? 0.3 : 0), headCy - 0.6, headRx + 0.9, headRy + 0.8)]
            : [ellipse(headCx - (side ? 0.5 : 0), headCy - 0.4, headRx + 0.7, headRy + 0.5)];
    // See-through dandy cut: a light fringe falls to just above the brows with
    // thin gaps that let the forehead show through.
    const fringeBottom = Math.round(headCy + 1.5) - 3;
    let clip: (x: number, y: number) => boolean;
    if (back) {
      const nape = headCy + (style === 'long' || style === 'dreads' ? 9 : bowl ? 5.8 : 4.8);
      clip = (_x, y) => y <= nape;
    } else if (side) {
      clip = (x, y) => y <= capLine + (big ? 2 : 0) || (x <= headCx - 2 && y <= headCy + (big ? 5 : bowl ? 5.5 : 4.6)) || (x <= headCx + 0.5 && y <= headCy - 1.5)
        || (dandy && y <= fringeBottom && (x - Math.round(headCx)) % 3 !== 2)
        || (bowl && x <= headCx + 1 && y <= headCy + 3.4)
        || (middlePart && x <= headCx + 0.5 && y <= headCy + 2.8);
    } else {
      clip = (x, y) => {
        if (big) return y <= headCy - 2.5 || Math.abs(x - headCx) >= headRx - 0.8 && y <= headCy + 2;
        if (bowl) {
          const offset = Math.abs(x - headCx);
          const fringe = Math.round(headCy + 4.0 - Math.min(1.5, offset * 0.22));
          return y <= capLine || y <= fringe;
        }
        if (middlePart) {
          const offset = Math.abs(x - headCx);
          if (y <= capLine && !(offset < 1.1 && y > headCy - 1.1)) return true;
          if (offset < 1.1) return y <= headCy - 1.1;
          const wave = Math.round(Math.sin((x - headCx) * 0.9) * 0.7);
          return y <= headCy + 2.2 + wave;
        }
        if (dandy) {
          const offset = Math.abs(x - headCx);
          if (y <= capLine) return true;
          if (offset >= headRx - 2.2) return y <= headCy + 1.2;
          const strand = ((Math.round(x - headCx) % 3) + 3) % 3;
          // Gap column every third pixel, uneven strand tips.
          return strand !== 1 && y <= fringeBottom - (strand === 2 ? 1 : 0);
        }
        const temple = Math.abs(x - headCx) >= headRx - 2.2;
        const hairline = capLine + (Math.abs(x - headCx) < 2 ? -0.6 : 0);
        return y <= hairline || (temple && y <= headCy + (style === 'fade' ? -1.5 : 0.8));
      };
    }
    pc.add('hair', hair, capPrims, { clip, light: headLight, thresholds: [-0.1, 0.4, 0.88] });

    // Long styles hang down past the head.
    if (style === 'long') {
      const lower = headCy + headRy + 2;
      if (side) pc.add('hairLong', hair, [rbox(headCx - headRx - 0.8, headCy - 2, headCx - 1, lower, 3)], { light: headLight }, 'hair');
      else {
        pc.add('hairLongL', hair, [rbox(headCx - headRx - 1.2, headCy - 3, headCx - headRx + 2.6, lower, 2.6)], { light: headLight }, 'hair');
        pc.add('hairLongR', hair, [rbox(headCx + headRx - 2.6, headCy - 3, headCx + headRx + 1.2, lower, 2.6)], { light: headLight }, 'hair');
        if (back) pc.add('hairLongB', hair, [rbox(headCx - headRx + 1, headCy, headCx + headRx - 1, lower, 3)], { light: headLight }, 'hair');
      }
    }
    if (style === 'dreads') {
      const locks: Prim[] = [];
      const count = back ? 7 : side ? 4 : 2;
      for (let i = 0; i < count; i += 1) {
        let x: number;
        if (back) x = headCx - headRx + 1.5 + i * ((headRx * 2 - 3) / (count - 1));
        else if (side) x = headCx - headRx + 1 + i * 2.2;
        else x = i === 0 ? headCx - headRx - 0.2 : headCx + headRx + 0.2;
        const len = 8 + (i % 2) * 2;
        locks.push(capsule({ x, y: headCy - 2 }, { x: x + (side ? -1 : 0), y: headCy + len }, 1.5, 1.2));
      }
      pc.add('locks', hair, locks, { light: headLight, thresholds: [0, 0.4, 0.85] }, 'hair');
    }
    if (style === 'braids' && (back || side)) {
      const braids: Prim[] = [];
      const count = back ? 5 : 3;
      for (let i = 0; i < count; i += 1) {
        const x = back ? headCx - 5 + i * 2.5 : headCx - headRx + 1.2 + i * 1.8;
        braids.push(capsule({ x, y: headCy + 2 }, { x, y: headCy + 8 + (i % 2) }, 1.1, 0.9));
      }
      pc.add('braids', hair, braids, {}, 'hair');
    }
    void top;
  };

  const addBeard = (): void => {
    if (back || app.beardStyle === 'none' || app.beardStyle === 'stubble') return;
    const ey = headCy + 1.5;
    let clip: (x: number, y: number) => boolean;
    if (side) {
      if (app.beardStyle === 'full_beard') clip = (x, y) => y >= ey + 2 && x >= headCx - 2.5 && !(y < ey + 5.5 && y > ey + 3.6 && x > headCx + 4.2);
      else if (app.beardStyle === 'goatee') clip = (x, y) => y >= ey + 5.5 && x >= headCx + 3.4;
      else clip = (x, y) => y >= ey + 3 && y <= ey + 4.2 && x >= headCx + 4.2;
    } else {
      const dx = (x: number): number => Math.abs(x - headCx);
      if (app.beardStyle === 'full_beard') clip = (x, y) => y >= ey + 2.6 && !(y >= ey + 3.6 && y <= ey + 5.4 && dx(x) <= 2.2 && y > ey + 4.4) && (dx(x) >= 3.6 || y >= ey + 3.4);
      else if (app.beardStyle === 'goatee') clip = (x, y) => (y >= ey + 6.2 && dx(x - 0.5) <= 1.7) || (y >= ey + 3.6 && y <= ey + 4.4 && dx(x - 0.5) <= 2.2);
      else clip = (x, y) => y >= ey + 3.3 && y <= ey + 4.6 && dx(x) <= 3.2;
    }
    pc.add('beard', beardRamp, headPrims(), { clip, light: headLight, thresholds: [-0.1, 0.4, 0.9] });
  };

  const addHeadband = (): void => {
    if (!app.accessories.headband) return;
    const y0 = headCy - 4.3;
    pc.add('headband', band, [ellipse(headCx - (side ? 0.4 : 0), headCy, headRx + 0.9, headRy + 0.6)], {
      clip: (x, y) => y >= y0 && y <= y0 + 2.2 && (side ? x < headCx + headRx - 0.4 : true),
      light: headLight
    });
  };

  // ---------------- assemble in depth order ----------------
  if (side) {
    const shoulderNear = { x: cx + 0.5 + lean, y: shY + 1.5 };
    const shoulderFar = { x: cx - 1.5 + lean, y: shY + 1.5 };
    const near = armPoints(shoulderNear, spec.armA, 1);
    const farArm = armPoints(shoulderFar, spec.armB, 1);
    addArm('armFar', farArm, true, false);
    addLeg('legFar', lB, true, 1);
    addLeg('legNear', lA, false, 1);
    addShorts();
    addTorso();
    addNeck();
    addHead();
    addBeard();
    addHair();
    addHeadband();
    addArm('armNear', near, false, !!app.accessories.armSleeve);
  } else {
    const shL = { x: cx - sw + ua * 0.55, y: shY + 1.6 };
    const shR = { x: cx + sw - ua * 0.55, y: shY + 1.6 };
    // In the back view the screen-left arm is the player's left arm.
    const armL = armPoints(shL, spec.armA, -1);
    const armR = armPoints(shR, spec.armB, 1);
    addLeg('legL', lA, false, -1);
    addLeg('legR', lB, false, 1);
    addShorts();
    addTorso();
    addNeck();
    addHead();
    addBeard();
    addHair();
    addHeadband();
    const armsUp = spec.armA.upper > 100 || spec.armB.upper > 100;
    void armsUp;
    addArm('armL', armL, false, !!app.accessories.armSleeve && !back);
    addArm('armR', armR, false, !!app.accessories.armSleeve && back);
  }

  pc.rasterize();
  pc.shade();

  // ---------------- details painted over the shaded sprite ----------------
  const trimRgb = trim.base;
  const trimShade = trim.shade;
  // Jersey trims: neckline and armholes.
  for (let y = 0; y < pc.h; y += 1) {
    for (let x = 0; x < pc.w; x += 1) {
      if (!pc.isPart(x, y, 'jersey')) continue;
      const touchesNeck = pc.isPart(x, y - 1, 'neck', 'head') || pc.isPart(x - 1, y, 'neck') || pc.isPart(x + 1, y, 'neck');
      const touchesArm = y < shY + 7 && ['armL', 'armR', 'armNear'].some((n) =>
        pc.isPart(x - 1, y, n + 'Upper') || pc.isPart(x + 1, y, n + 'Upper') || pc.isPart(x, y - 1, n + 'Upper'));
      if (touchesNeck || touchesArm) pc.paint(x, y, y > shY + 2 ? trimShade : trimRgb);
    }
  }
  // Shorts waistband + side stripe.
  for (let x = 0; x < pc.w; x += 1) {
    for (const y of [Math.round(waistY - 1), Math.round(waistY)]) {
      if (pc.isPart(x, y, 'shorts')) pc.paint(x, y, y === Math.round(waistY) ? dark.shade : dark.base);
    }
  }
  for (let y = Math.round(waistY + 1); y < pc.h; y += 1) {
    if (side) {
      const sx = Math.round(cx - 0.2);
      if (pc.isPart(sx, y, 'shorts')) pc.paint(sx, y, trimShade);
    } else {
      const hw = hipHalf + 4.2;
      for (const sx of [Math.round(cx - hw + 1), Math.round(cx + hw - 2)]) {
        if (pc.isPart(sx, y, 'shorts')) pc.paint(sx, y, sx < cx ? trimRgb : trimShade);
      }
    }
  }
  // Franchise-specific jersey construction: palette, side panels and edition identity.
  if (uniform) {
    const top = Math.round(shY + 2);
    const bottom = Math.round(waistY + 1);
    const left = Math.round(cx - sw + 2);
    const right = Math.round(cx + sw - 2);
    for (let y = top; y <= bottom; y += 1) {
      for (let x = left; x <= right; x += 1) {
        if (!pc.isPart(x, y, 'jersey')) continue;
        const fromCenter = Math.abs(x - cx);
        const progress = (y - top) / Math.max(1, bottom - top);
        let paint: RGB | null = null;
        switch (uniform.pattern) {
          case 'pinstripe':
          case 'vertical-stripe':
            if (Math.abs(x - cx) % (uniform.pattern === 'pinstripe' ? 4 : 6) === 0) paint = patternRgb;
            break;
          case 'side-panel':
            if (fromCenter >= sw * 0.66) paint = patternRgb;
            break;
          case 'diagonal':
            if ((Math.round(x + y) % 7 + 7) % 7 <= 1) paint = patternRgb;
            break;
          case 'double-stripe':
            if (y === top + 2 || y === bottom - 2) paint = patternRgb;
            break;
          case 'chevron':
            if (fromCenter <= (1 - progress) * 5 + 1) paint = patternRgb;
            break;
          case 'color-block':
            if (progress > 0.58) paint = patternRgb;
            break;
          case 'gradient-band':
            if (y === top + 3 || y === bottom - 3) paint = patternRgb;
            break;
          case 'minimal':
            if (fromCenter >= sw * 0.82) paint = patternRgb;
            break;
          case 'classic':
          default:
            if (fromCenter >= sw * 0.78 || y === bottom - 1) paint = patternRgb;
            break;
        }
        if (paint) pc.paint(x, y, paint);
      }
    }
    // The shorts receive matching team piping, keeping the whole kit coherent.
    for (let y = Math.round(waistY + 2); y < Math.round(hipY + thighLen * 0.55); y += 1) {
      if (side) {
        const sx = Math.round(cx - 0.2);
        if (pc.isPart(sx, y, 'shorts')) pc.paint(sx, y, patternRgb);
      } else {
        const hw = hipHalf + 4.2;
        for (const sx of [Math.round(cx - hw + 1), Math.round(cx + hw - 2)]) {
          if (pc.isPart(sx, y, 'shorts')) pc.paint(sx, y, patternRgb);
        }
      }
    }
  }

  // Team wordmark and player number are part of the uniform, not separate UI labels.
  if (!side) {
    const mark = back
      ? (player.name.trim().split(/\s+/).pop() ?? player.name).replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase()
      : (uniform?.mark ?? '');
    if (mark) drawUniformMark(pc, mark, cx, Math.round(shY + 1), numberRgb, jersey.deep);
    drawNumber(pc, player.number, cx, Math.round(shY + 8), numberRgb, jersey.deep);
  } else {
    for (let y = Math.round(shY + 3); y <= Math.round(waistY); y += 1) {
      const sx = Math.round(cx - 1.4 * bw);
      if (pc.isPart(sx, y, 'jersey')) pc.paint(sx, y, jersey.shade);
    }
  }

  // Face.
  const ey = Math.round(headCy + 1.5);
  if (!back && !side) {
    const lx = Math.round(headCx - 4), rx = Math.round(headCx + 2);
    const brow = hair.deep;
    if (app.accessories.goggles) {
      for (let x = lx - 2; x <= rx + 3; x += 1) { pc.paint(x, ey - 1, [30, 34, 44]); pc.paint(x, ey + 2, [30, 34, 44]); }
      for (const ex of [lx, rx]) for (let x = ex - 1; x <= ex + 2; x += 1) for (let y = ey; y <= ey + 1; y += 1) pc.paint(x, y, [64, 132, 160]);
      pc.paint(lx - 1, ey, [190, 240, 250]); pc.paint(rx - 1, ey, [190, 240, 250]);
    } else {
      for (const ex of [lx, rx]) {
        pc.paint(ex, ey, FACE_DARK); pc.paint(ex + 1, ey, FACE_DARK);
        pc.paint(ex, ey + 1, FACE_DARK); pc.paint(ex + 1, ey + 1, FACE_DARK);
        pc.paint(ex, ey - 0, WHITE);
        pc.paint(ex + 1, ey + 2, skin.shade);
      }
    }
    if (app.accessories.glasses) {
      const frame: [number, number, number] = [29, 25, 24];
      for (const left of [lx - 1, rx]) {
        for (let x = left; x <= left + 3; x += 1) { pc.paint(x, ey - 2, frame); pc.paint(x, ey + 2, frame); }
        for (let y = ey - 1; y <= ey + 1; y += 1) { pc.paint(left, y, frame); pc.paint(left + 3, y, frame); }
      }
      for (let x = lx + 2; x <= rx; x += 1) pc.paint(x, ey - 1, frame);
      pc.paint(lx - 2, ey - 1, frame); pc.paint(rx + 4, ey - 1, frame);
    }
    // Brows.
    const heavy = app.browStyle === 'heavy' || app.browStyle === 'unibrow';
    for (let x = lx - 1; x <= lx + 1; x += 1) pc.paint(x, ey - 2, brow);
    for (let x = rx; x <= rx + 2; x += 1) pc.paint(x, ey - 2, brow);
    if (heavy) { pc.paint(lx + 1, ey - 3, brow); pc.paint(rx, ey - 3, brow); pc.paint(lx - 1, ey - 3, brow); pc.paint(rx + 2, ey - 3, brow); }
    if (app.browStyle === 'unibrow') for (let x = lx + 2; x < rx; x += 1) pc.paint(x, ey - 2, brow);
    // Nose and mouth.
    pc.paint(headCx - 1, ey + 2, skin.shade);
    pc.paint(headCx, ey + 3, skin.deep);
    pc.paint(headCx - 1, ey + 3, skin.shade);
    const my = ey + 5;
    pc.paint(headCx - 2, my - 1, skin.line); pc.paint(headCx - 1, my, skin.line); pc.paint(headCx, my, skin.line); pc.paint(headCx + 1, my - 1, skin.line);
    pc.paint(headCx - 1, my + 1, skin.light);
    // Cheek warmth.
    const blush = mix(skin.base, [230, 110, 90], 0.25);
    if (!pc.isPart(lx - 1, ey + 3, 'beard')) pc.paint(lx - 1, ey + 3, blush);
    if (!pc.isPart(rx + 2, ey + 3, 'beard')) pc.paint(rx + 2, ey + 3, mix(blush, skin.shade, 0.4));
    if (app.beardStyle === 'stubble') {
      for (let y = ey + 3; y <= Math.round(headCy + headRy); y += 1) {
        for (let x = Math.round(headCx - headRx); x <= Math.round(headCx + headRx); x += 1) {
          if ((x + y) % 2 === 0 && pc.isPart(x, y, 'head') && !(y === my || y === my - 1)) pc.paint(x, y, mix(skin.shade, beardRamp.base, 0.45));
        }
      }
    }
    if (pc.isPart(headCx - 1, my, 'beard')) {
      pc.paint(headCx - 1, my, skin.line); pc.paint(headCx, my, skin.line);
    }
    // Ear inner shadows.
    pc.paint(headCx - headRx - 0.6, headCy + 1.4, skin.deep);
    pc.paint(headCx + headRx + 0.4, headCy + 1.4, skin.deep);
  } else if (side) {
    const ex = Math.round(headCx + 4.2);
    if (app.accessories.goggles) {
      for (let x = ex - 6; x <= ex + 2; x += 1) pc.paint(x, ey - 1, [30, 34, 44]);
      pc.paint(ex, ey, [64, 132, 160]); pc.paint(ex + 1, ey, [64, 132, 160]); pc.paint(ex, ey + 1, [190, 240, 250]);
    } else if (app.accessories.glasses) {
      const frame: [number, number, number] = [29, 25, 24];
      for (let x = ex - 3; x <= ex + 2; x += 1) { pc.paint(x, ey - 2, frame); pc.paint(x, ey + 2, frame); }
      pc.paint(ex - 3, ey - 1, frame); pc.paint(ex - 3, ey, frame);
      pc.paint(ex + 2, ey - 1, frame); pc.paint(ex + 2, ey, frame);
      pc.paint(ex + 3, ey - 1, frame); pc.paint(ex + 4, ey - 1, frame);
    } else {
      pc.paint(ex, ey, FACE_DARK); pc.paint(ex, ey + 1, FACE_DARK); pc.paint(ex + 1, ey + 1, FACE_DARK);
      pc.paint(ex, ey, WHITE);
    }
    for (let x = ex - 1; x <= ex + 1; x += 1) pc.paint(x, ey - 2, hair.deep);
    if (app.browStyle !== 'normal') pc.paint(ex - 1, ey - 3, hair.deep);
    pc.paint(ex + 2, ey + 5, skin.line); pc.paint(ex + 1, ey + 5, skin.line);
    // Ear.
    const earX = Math.round(headCx - 1.6), earY = Math.round(headCy + 1);
    for (const [dx, dy] of [[0, -1], [1, -1], [-1, 0], [-1, 1], [0, 2], [1, 2]]) pc.paint(earX + dx, earY + dy, skin.deep);
    pc.paint(earX, earY, skin.base); pc.paint(earX, earY + 1, skin.shade); pc.paint(earX + 1, earY, skin.light);
    if (app.beardStyle === 'stubble') {
      for (let y = ey + 3; y <= Math.round(headCy + headRy + 1); y += 1) {
        for (let x = Math.round(headCx - 1); x <= Math.round(headCx + headRx + 1); x += 1) {
          if ((x + y) % 2 === 0 && pc.isPart(x, y, 'head')) pc.paint(x, y, mix(skin.shade, beardRamp.base, 0.45));
        }
      }
    }
  } else {
    // Back of the head: the hair silhouette carries the read; no face details.
  }
  // Hair texture: cornrows / fade dithering / bald shine.
  if (app.hairStyle === 'braids' && !side) {
    for (let x = Math.round(headCx - 6); x <= Math.round(headCx + 6); x += 3) {
      for (let y = Math.round(headCy - headRy); y <= Math.round(headCy + 3); y += 1) {
        if (pc.isPart(x, y, 'hair')) pc.paint(x, y, hair.light);
      }
    }
  }
  if (app.hairStyle === 'fade' && !back) {
    for (let y = Math.round(headCy - 4); y <= Math.round(headCy + 1); y += 1) {
      for (let x = Math.round(headCx - headRx); x <= Math.round(headCx + headRx); x += 1) {
        const temple = side ? x < headCx - 0.5 : Math.abs(x - headCx) > headRx - 2.4;
        if (temple && (x + y) % 2 === 0 && pc.isPart(x, y, 'head')) pc.paint(x, y, mix(skin.shade, hair.base, 0.55));
      }
    }
  }
  if (app.hairStyle === 'buzz') {
    // Very short hair: a dithered dark tint over the scalp area.
    const capLine = headCy - 3.4;
    for (let y = Math.round(headCy - headRy - 1); y <= Math.round(headCy + 5); y += 1) {
      for (let x = Math.round(headCx - headRx - 1); x <= Math.round(headCx + headRx + 1); x += 1) {
        if (!pc.isPart(x, y, 'head')) continue;
        const scalp = back
          ? y <= headCy + 4.6
          : side
            ? y <= capLine || (x <= headCx - 2 && y <= headCy + 3.6) || (x <= headCx + 0.5 && y <= headCy - 2)
            : y <= capLine || (Math.abs(x - headCx) >= headRx - 1.8 && y <= headCy - 0.5);
        if (!scalp) continue;
        pc.paint(x, y, (x + y) % 2 === 0 ? mix(skin.shade, hair.base, 0.62) : mix(skin.shade, hair.base, 0.46));
      }
    }
  }
  if ((app.hairStyle === 'dandy' || app.hairStyle === 'bowl' || app.hairStyle === 'middle_part') && !back && !side) {
    // Subtle pixel highlights keep the custom fringe cuts distinct at game scale.
    for (let x = Math.round(headCx - headRx + 2); x <= Math.round(headCx + headRx - 2); x += 2) {
      const y = Math.round(headCy - headRy + 2);
      if (pc.isPart(x, y, 'hair')) pc.paint(x, y, hair.light);
    }
    if (app.hairStyle === 'middle_part') {
      for (const offset of [-4, -2, 2, 4]) {
        const x = Math.round(headCx + offset), y = Math.round(headCy + 1 + Math.sin(offset) * 0.5);
        if (pc.isPart(x, y, 'hair')) pc.paint(x, y, hair.light);
      }
    }
  }
  if (app.hairStyle === 'bald') {
    const sx = Math.round(headCx - 3), sy = Math.round(headCy - headRy + 2);
    pc.paint(sx, sy, skin.light); pc.paint(sx + 1, sy, mix(skin.light, WHITE, 0.4)); pc.paint(sx, sy + 1, skin.light);
  }
  if (app.hairStyle === 'afro') {
    for (let i = 0; i < 14; i += 1) {
      const x = Math.round(headCx - headRx - 2 + ((i * 7) % 20));
      const y = Math.round(headCy - headRy - 1 + ((i * 5) % 9));
      if (pc.isPart(x, y, 'hair')) pc.paint(x, y, i % 3 === 0 ? hair.light : hair.shade);
    }
  }
  if (app.accessories.headband) {
    const y = Math.round(headCy - 3.3);
    for (let x = 0; x < pc.w; x += 1) if (pc.isPart(x, y, 'headband')) pc.paint(x, y, mix(band.base, hexToRgb(team.jersey), 0.75));
    if (back) {
      const kx = Math.round(headCx + 1), ky = Math.round(headCy - 2.5);
      pc.put(kx, ky + 1, band.base); pc.put(kx + 1, ky + 2, band.shade); pc.put(kx, ky + 2, band.base); pc.put(kx + 1, ky + 3, band.shade);
    }
  }
  if (app.accessories.armTattoos) {
    const arms = side ? ['armNear'] : ['armL', 'armR'];
    for (const arm of arms) {
      const pts: Array<[number, number]> = [];
      for (let y = 0; y < pc.h; y += 1) for (let x = 0; x < pc.w; x += 1) if (pc.isPart(x, y, arm + 'Upper')) pts.push([x, y]);
      if (pts.length < 6) continue;
      const [mx, my] = pts[Math.floor(pts.length * 0.55)];
      const ink = mix(skin.deep, [40, 50, 70], 0.35);
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [-1, 1], [0, 2]]) if (pc.isPart(mx + dx, my + dy, arm + 'Upper')) pc.paint(mx + dx, my + dy, ink);
    }
  }
  if (app.accessories.armSleeve) {
    const sleeveArm = side ? 'armNear' : back ? 'armR' : 'armL';
    for (let y = 0; y < pc.h; y += 1) {
      for (let x = 0; x < pc.w; x += 1) {
        if (pc.isPart(x, y, sleeveArm + 'Upper') && pc.isPart(x, y - 1, 'jersey')) pc.paint(x, y, trimShade);
      }
    }
  }
  // Shoe laces / swoosh-free accent stripe.
  for (const leg of side ? ['legNear'] : ['legL', 'legR']) {
    for (let y = 0; y < pc.h; y += 1) {
      for (let x = 0; x < pc.w; x += 1) {
        if (pc.isPart(x, y, leg + 'Shoe') && pc.isPart(x, y + 1, leg + 'Sole') && (x % 2 === 0)) pc.paint(x, y, WHITE_RAMP.base);
      }
    }
  }

  pc.outline();
  return pc.toCanvas();
}

// ---------------------------------------------------------------------------
// Ball sprite

const BALL_SIZE = 15;
export const BALL_ANCHOR = 7;

export function buildBallSprite(frame: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = BALL_SIZE;
  canvas.height = BALL_SIZE;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(BALL_SIZE, BALL_SIZE);
  const c = 7.5, r = 6.2;
  const L = normalize3([-0.5, -0.65, 0.6]);
  const spin = frame * Math.PI / 4;
  const inside = (x: number, y: number): boolean => (x + 0.5 - c) ** 2 + (y + 0.5 - c) ** 2 <= r * r;
  for (let y = 0; y < BALL_SIZE; y += 1) {
    for (let x = 0; x < BALL_SIZE; x += 1) {
      const k = (y * BALL_SIZE + x) * 4;
      if (inside(x, y)) {
        const nx = (x + 0.5 - c) / r, ny = (y + 0.5 - c) / r;
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        const I = nx * L[0] + ny * L[1] + nz * L[2];
        let rgb = I < 0.1 ? BALL_RAMP.deep : I < 0.5 ? BALL_RAMP.shade : I < 0.9 ? BALL_RAMP.base : BALL_RAMP.light;
        // Rotating seams on a sphere: one meridian + equator + curved side seam.
        const px = nx, py = ny, pz = nz;
        const rx = px * Math.cos(spin) + pz * Math.sin(spin);
        const rz = -px * Math.sin(spin) + pz * Math.cos(spin);
        const seam = Math.abs(rx) < 0.11 || Math.abs(py) < 0.1 || Math.abs(Math.hypot(rx - 0.95, py) - 0.75) < 0.1 && rz > -0.2;
        if (seam && nz > 0.15) rgb = BALL_RAMP.line;
        img.data[k] = rgb[0]; img.data[k + 1] = rgb[1]; img.data[k + 2] = rgb[2]; img.data[k + 3] = 255;
      } else {
        const touching = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inside(x + dx, y + dy));
        if (touching) {
          img.data[k] = BALL_RAMP.line[0]; img.data[k + 1] = BALL_RAMP.line[1]; img.data[k + 2] = BALL_RAMP.line[2]; img.data[k + 3] = 255;
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// ---------------------------------------------------------------------------
// Caches

const playerCache = new Map<string, HTMLCanvasElement>();
const shotHandOffsetCache = new Map<string, SpriteHandOffset>();
const dunkHandOffsetCache = new Map<string, SpriteHandOffset>();
const ballCache: HTMLCanvasElement[] = [];

export function getPlayerSprite(player: PlayerProfile, team: TeamId, view: SpriteView, pose: SpritePose, frame: number, shotStyle?: ShotStyle, dunkStyle?: DunkStyle | null): HTMLCanvasElement {
  const frames = POSE_FRAMES[pose];
  const f = ((Math.floor(frame) % frames) + frames) % frames;
  const styleKey = pose === 'shoot' || pose === 'shootRelease' ? (shotStyle ?? 'one-motion') : pose === 'dunk' ? (dunkStyle ?? 'classic') : '';
  const key = player.id + '|' + team + '|' + view + '|' + pose + '|' + f + '|' + styleKey + '|' + (player.uniform?.id ?? 'default');
  let sprite = playerCache.get(key);
  if (!sprite) {
    sprite = buildPlayerSprite(player, team, view, pose, f, shotStyle, dunkStyle);
    playerCache.set(key, sprite);
  }
  return sprite;
}

export function getBallSprite(frame: number): HTMLCanvasElement {
  const f = ((Math.floor(frame) % 8) + 8) % 8;
  if (!ballCache[f]) ballCache[f] = buildBallSprite(f);
  return ballCache[f];
}

/** Hand position (relative to the sprite anchor) used to place a carried ball. */
export function ballHandOffset(view: SpriteView, pose: SpritePose): { x: number; y: number } {
  if (pose === 'shoot') return view === 'side' ? { x: 7, y: -44 } : { x: 0, y: -40 };
  if (pose === 'shootRelease' || pose === 'dunk') return view === 'side' ? { x: 8, y: -68 } : { x: 6, y: -70 };
  if (pose === 'pass') return view === 'side' ? { x: 15, y: -40 } : { x: 0, y: -38 };
  return view === 'side' ? { x: 10, y: -20 } : { x: 13, y: -20 };
}

/**
 * Drops cached in-game sprites of players who are not in the current match.
 * Roster portraits (front idle / hold) are kept because the lobby reuses them.
 * Mobile Safari caps total canvas memory, so a long session that cycles through
 * many players would otherwise keep growing until canvases fail to allocate.
 */
export function trimPlayerSpriteCache(keep: Array<{ player: PlayerProfile; team: TeamId }>): void {
  const keepPrefixes = new Set(keep.map(({ player, team }) => player.id + '|' + team + '|'));
  for (const [key, sprite] of playerCache) {
    const [id, team, view, pose] = key.split('|');
    if (keepPrefixes.has(id + '|' + team + '|')) continue;
    if (view === 'front' && (pose === 'idle' || pose === 'hold')) continue;
    playerCache.delete(key);
    // Shrinking the backing store lets WebKit release the memory right away.
    sprite.width = 0;
    sprite.height = 0;
  }
}

/** Builds every pose of a player ahead of time so the first frames never hitch. */
export function prewarmPlayerSprites(player: PlayerProfile, team: TeamId): void {
  const shotStyle = getShotMechanics(player).style;
  for (const view of ['front', 'back', 'side'] as SpriteView[]) {
    for (const pose of Object.keys(POSE_FRAMES) as SpritePose[]) {
      const style = pose === 'shoot' || pose === 'shootRelease' ? shotStyle : undefined;
      const frames = pose === 'dunk' ? 1 : POSE_FRAMES[pose];
      for (let f = 0; f < frames; f += 1) getPlayerSprite(player, team, view, pose, f, style);
    }
  }
}
