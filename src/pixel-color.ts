export type RGB = [number, number, number];

export interface Ramp {
  deep: RGB;
  shade: RGB;
  base: RGB;
  light: RGB;
  line: RGB;
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const value = parseInt(full.slice(0, 6), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function rgbToCss(rgb: RGB, alpha = 1): string {
  return alpha >= 1 ? `rgb(${rgb[0]},${rgb[1]},${rgb[2]})` : `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
}

function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(h: number, s: number, l: number): RGB {
  const hh = ((h % 360) + 360) % 360 / 360;
  const sc = Math.max(0, Math.min(1, s));
  const lc = Math.max(0, Math.min(1, l));
  if (sc === 0) {
    const v = Math.round(lc * 255);
    return [v, v, v];
  }
  const q = lc < 0.5 ? lc * (1 + sc) : lc + sc - lc * sc;
  const p = 2 * lc - q;
  const hue = (t: number): number => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [Math.round(hue(hh + 1 / 3) * 255), Math.round(hue(hh) * 255), Math.round(hue(hh - 1 / 3) * 255)];
}

/** Move a hue a fraction of the way toward a target hue along the short arc. */
function shiftHue(h: number, target: number, amount: number): number {
  let diff = ((target - h + 540) % 360) - 180;
  return h + diff * amount;
}

export function mix(a: RGB, b: RGB, t: number): RGB {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t)
  ];
}

/**
 * Builds a five-step pixel-art ramp with hue shifting: shadows lean toward
 * violet, highlights lean toward warm yellow, which keeps volumes lively.
 */
export function makeRamp(hex: string, lightBoost = 0.13): Ramp {
  const rgb = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(rgb);
  const sat = s < 0.08 ? s : s;
  return {
    light: hslToRgb(shiftHue(h, 55, 0.12), sat * 0.92, Math.min(0.96, l + lightBoost)),
    base: rgb,
    shade: hslToRgb(shiftHue(h, 265, 0.12), Math.min(1, sat * 1.04 + 0.03), l * 0.74),
    deep: hslToRgb(shiftHue(h, 265, 0.22), Math.min(1, sat * 1.06 + 0.05), l * 0.52),
    line: hslToRgb(shiftHue(h, 265, 0.3), Math.min(1, sat * 0.95 + 0.05), Math.max(0.06, l * 0.3))
  };
}

export function explicitRamp(light: string, base: string, shade: string, deep: string, line: string): Ramp {
  return { light: hexToRgb(light), base: hexToRgb(base), shade: hexToRgb(shade), deep: hexToRgb(deep), line: hexToRgb(line) };
}

export const SKIN_RAMPS = {
  light: explicitRamp('#ffe2c6', '#f1c5a0', '#d49978', '#a96b56', '#6a3a31'),
  tan: explicitRamp('#f6cb95', '#dea672', '#b97c51', '#8a5438', '#573223'),
  medium: explicitRamp('#e3ab7a', '#c68a58', '#9c613c', '#714129', '#482616'),
  brown: explicitRamp('#bd8152', '#9a6137', '#784527', '#55301b', '#33190e'),
  dark: explicitRamp('#8c5e3a', '#6c4429', '#50301c', '#381f12', '#1e100a')
} as const;

export const WHITE_RAMP = explicitRamp('#ffffff', '#eceff5', '#c3c9d8', '#8f97ad', '#4f566b');
export const SOLE_RAMP = explicitRamp('#ffffff', '#dfe3ea', '#aab0bf', '#737a8c', '#3e4352');
export const BALL_RAMP = explicitRamp('#ffb569', '#ee7f2e', '#bd561b', '#86370d', '#4a1d06');

export function hairRamp(hairColor: string, accent: string): Ramp {
  const base = hexToRgb(hairColor);
  const acc = hexToRgb(accent);
  // Very dark hair reads as a black hole at small sizes; lift the base slightly.
  const lifted = mix(base, acc, 0.28);
  return {
    light: mix(acc, [255, 240, 220], 0.12),
    base: lifted,
    shade: mix(base, lifted, 0.35),
    deep: mix(base, [0, 0, 0], 0.25),
    line: mix(base, [0, 0, 0], 0.55)
  };
}
