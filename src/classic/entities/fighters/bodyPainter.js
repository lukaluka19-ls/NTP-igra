// Paints one body part, pixel by pixel: its shape (bodyShape.js) becomes a height map, the slopes of that map are
// lit, and skin or cloth is coloured by the light. The slow half (formOf: shape and light) is the same for every fighter
// in the same clothes and is kept; the quick half (paintPart) only puts the colours on.

import { makeLayer } from '../../../shared/utils/cache.js';
import { clamp, seedRandom, seededRandom } from '../../../shared/utils/math.js';
import { D2R } from '../../../shared/constants/screen.js';
import { PARTS, widthsAt } from './bodyShape.js';

const SHARP = 3;                          // picture pixels per game pixel
const MARGIN = 5, ROUND = 0.8;            // how deep a limb is for its width
const CLOTH_RELIEF = 0.16;                // how much of the muscle shows through cloth
const REAR_LIGHT = 0.7;                   // the far arm and leg sit in shadow
const HEM_SHADE = 5;                      // px of shadow a hem throws on the skin beside it

// ---------- frames ----------
function frameOf(part) {
  const front = Math.max(...part.profile.map(row => row[1])) * 1.2, back = Math.max(...part.profile.map(row => row[2])) * 1.2;
  const top = part.profile[0][0], bottom = part.profile.at(-1)[0];
  return { left: -Math.ceil(back) - MARGIN, right: Math.ceil(front) + MARGIN, top: Math.floor(top) - MARGIN, bottom: Math.ceil(bottom) + MARGIN };
}
export const FRAMES = Object.fromEntries(Object.entries(PARTS).map(([name, part]) => [name, frameOf(part)]));

// ---------- noise ----------
const smooth = s => s * s * (3 - 2 * s);
const ramp = (from, to, value) => smooth(clamp((value - from) / (to - from), 0, 1));
const GRID = 64, NOISE = new Float32Array(GRID * GRID);
seedRandom(4242);
for (let i = 0; i < NOISE.length; i++) NOISE[i] = seededRandom();

function noise(x, y) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = smooth(x - x0), fy = smooth(y - y0);
  const at = (i, j) => NOISE[((y0 + j) & (GRID - 1)) * GRID + ((x0 + i) & (GRID - 1))];
  const upper = at(0, 0) + (at(1, 0) - at(0, 0)) * fx, lower = at(0, 1) + (at(1, 1) - at(0, 1)) * fx;
  return upper + (lower - upper) * fy;
}

// ---------- muscles ----------
function distanceTo(line, x, t) {
  let nearest = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, at] = line[i - 1], dx = line[i][0] - ax, dt = line[i][1] - at;
    const s = clamp(((x - ax) * dx + (t - at) * dt) / (dx * dx + dt * dt), 0, 1);
    nearest = Math.min(nearest, Math.hypot(x - ax - dx * s, t - at - dt * s));
  }
  return nearest;
}

// the height of muscles and lines over the bare round limb, one number per pixel; painted once per part
const RELIEFS = new Map();
function reliefOf(name) {
  if (RELIEFS.has(name)) return RELIEFS.get(name);
  const part = PARTS[name], frame = FRAMES[name], { width, height } = sizeOf(frame);
  const relief = new Float32Array(width * height);
  const raise = (left, top, right, bottom, heightAt) => {
    const c0 = Math.max(0, Math.floor((left - frame.left) * SHARP)), c1 = Math.min(width, Math.ceil((right - frame.left) * SHARP));
    const r0 = Math.max(0, Math.floor((top - frame.top) * SHARP)), r1 = Math.min(height, Math.ceil((bottom - frame.top) * SHARP));
    for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) relief[r * width + c] += heightAt(frame.left + c / SHARP, frame.top + r / SHARP);
  };
  for (const [mx, mt, rx, rt, high, tilt = 0] of part.muscles) {
    const reach = Math.max(rx, rt), cos = Math.cos(tilt * D2R), sin = Math.sin(tilt * D2R);
    raise(mx - reach, mt - reach, mx + reach, mt + reach, (x, t) => {
      const dx = x - mx, dt = t - mt, u = (dx * cos + dt * sin) / rx, v = (dt * cos - dx * sin) / rt, inside = 1 - u * u - v * v;
      return inside > 0 ? high * inside * Math.sqrt(inside) : 0;
    });
  }
  for (const { line, width: wide, depth } of part.grooves) {
    const xs = line.map(p => p[0]), ts = line.map(p => p[1]), reach = wide * 2.5;
    raise(Math.min(...xs) - reach, Math.min(...ts) - reach, Math.max(...xs) + reach, Math.max(...ts) + reach,
      (x, t) => { const d = distanceTo(line, x, t) / wide; return d < 2.5 ? -depth * Math.exp(-d * d) : 0; });
  }
  RELIEFS.set(name, relief);
  return relief;
}

const sizeOf = frame => ({ width: Math.ceil((frame.right - frame.left) * SHARP), height: Math.ceil((frame.bottom - frame.top) * SHARP) });

// ---------- cloth ----------
// folds: drape runs down the cloth, bunch runs across it, as on a sleeve
const FOLDS = {
  drape: (x, t) => ridge(noise(x * 0.13 + t * 0.025 + 7, t * 0.035)) * 2.1,
  bunch: (x, t) => ridge(noise(x * 0.045 + 3, t * 0.1 + x * 0.05)) * 1.9,
  smooth: () => 0,
};
const ridge = n => (1 - Math.abs(2 * n - 1)) ** 2;

// prints on cloth: the colour at a point, or nothing where the cloth shows
const WHITE = [245, 245, 245], YELLOW = [255, 235, 59];
export const mixed = (a, b, share) => a.map((v, i) => v + (b[i] - v) * share);
export const PATTERNS = {
  stripes: x => ((x > -3.5 && x < -1.5) || (x > 1 && x < 3) ? WHITE : null),                                 // down the outer side
  hoops: (x, t, color, from) => ((t - from + 150) % 15 > 5 && (t - from + 150) % 15 < 11 ? mixed(color, WHITE, 0.8) : null),
  tartan(x, t, color) {
    const across = (x + 90) % 9 < 3, along = (t + 90) % 9 < 3;
    if ((t + 90) % 18 > 5 && (t + 90) % 18 < 6) return mixed(color, YELLOW, 0.5);
    return across || along ? mixed(color, [0, 0, 0], across && along ? 0.5 : 0.28) : null;
  },
  dots(x, t, color) {
    const row = Math.floor((t + 80) / 8), dx = (x + 80 + (row % 2) * 4) % 8 - 4, dt = (t + 80) % 8 - 4;
    return dx * dx + dt * dt < 3.4 ? mixed(color, WHITE, 0.75) : null;
  },
};

export const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

// ---------- light ----------
// a surface lit by s (1 = its own colour): shadows on skin go red, on cloth just darker
function lit(color, s, isSkin, out) {
  if (s >= 1) {
    const share = Math.min(0.75, (s - 1) * (isSkin ? 0.85 : 0.9));
    out[0] = color[0] + (255 - color[0]) * share;
    out[1] = color[1] + ((isSkin ? 238 : 255) - color[1]) * share;
    out[2] = color[2] + ((isSkin ? 218 : 255) - color[2]) * share;
    return;
  }
  const dark = 1 - Math.max(0, s);
  out[0] = color[0] * (1 - dark * (isSkin ? 0.82 : 0.9));
  out[1] = color[1] * (1 - dark * (isSkin ? 0.96 : 0.9));
  out[2] = color[2] * (1 - dark * (isSkin ? 1 : 0.86));
}

// ---------- one part ----------
// garments, inner to outer: { from, to, swell, color, folds, sheen, print(x, t, color, from), neck, back }
function garmentAt(garments, x, t, front, back, part) {
  for (let i = garments.length - 1; i >= 0; i--) {
    const g = garments[i];
    if (t < g.from || t > topOf(g, x, part)) continue;
    if (x <= front * g.swell && x >= -back * g.swell && (!g.shows || g.shows(x, t, back))) return g;
  }
  return null;
}

// a shirt's top edge follows the shoulders: high at the back, curving down to the neckline in front
const topOf = (g, x, part) => (g.neck ? part.neckline.back + (part.neckline.front - part.neckline.back) * ramp(-9, 14, x) : g.to);

function heights(name, garments) {
  const part = PARTS[name], frame = FRAMES[name], { width, height } = sizeOf(frame), relief = reliefOf(name);
  const high = new Float32Array(width * height), worn = new Uint8Array(width * height), cover = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    const t = frame.top + r / SHARP, [front, back] = widthsAt(part, t);
    const ends = Math.min(t - part.profile[0][0], part.profile.at(-1)[0] - t), cap = ends >= 6 ? 1 : ends <= 0 ? 0 : Math.sqrt(1 - (1 - ends / 6) ** 2);
    for (let c = 0; c < width; c++) {
      const x = frame.left + c / SHARP, i = r * width + c;
      const g = garmentAt(garments, x, t, front, back, part), swell = (g ? g.swell : 1);
      const half = (front + back) / 2 * swell * cap, middle = (front - back) / 2 * swell, off = x - middle;
      cover[i] = clamp((half - Math.abs(off)) * SHARP + 0.5, 0, 1);
      if (!cap) cover[i] = 0;
      if (!cover[i]) continue;
      worn[i] = g ? garments.indexOf(g) + 1 : 0;
      const round = ROUND * Math.sqrt(Math.max(0, half * half - off * off));
      high[i] = round + (g ? relief[i] * CLOTH_RELIEF + 0.8 + FOLDS[g.folds](x, t) : relief[i]);
    }
  }
  return { high, worn, cover, width, height };
}

const shadeOfFades = (part, t) => part.fades.reduce((alpha, [solid, gone]) => alpha * (1 - ramp(0, 1, (t - solid) / (gone - solid))), 1);

function hemShade(garments, x, t, part) {
  let shade = 1;
  for (const g of garments) {
    if (g.shows) continue;
    const gap = Math.max(g.from - t, t - topOf(g, x, part));
    if (gap > 0 && gap < HEM_SHADE) shade = Math.min(shade, 0.62 + 0.38 * gap / HEM_SHADE);
  }
  return shade;
}

// { bright: how lit each pixel is, alpha, worn: which garment (0 = skin) } and two pictures of what light from
// either side adds, laid over the part as the limb turns
function sculpt(name, garments) {
  const part = PARTS[name], frame = FRAMES[name];
  const { high, worn, cover, width, height } = heights(name, garments);
  const bright = new Float32Array(width * height), alpha = new Uint8Array(width * height);
  const front = new Uint8ClampedArray(width * height * 4), back = new Uint8ClampedArray(width * height * 4);
  for (let r = 1; r < height - 1; r++) {
    const t = frame.top + r / SHARP, fade = shadeOfFades(part, t);
    const chin = part.chinShade ? 1 - 0.5 * ramp(...part.chinShade, t) : 1;
    for (let c = 1; c < width - 1; c++) {
      const i = r * width + c;
      if (!cover[i]) continue;
      const x = frame.left + c / SHARP, g = garments[worn[i] - 1];
      const dx = clamp(slope(high, cover, i, 1), -6, 6), dt = clamp(slope(high, cover, i, width), -3, 3), size = Math.sqrt(1 + dx * dx + dt * dt);
      const nx = -dx / size, nt = -dt / size, nz = 1 / size;
      const s = 0.36 + 0.76 * nz + nt * (part.topLight || 0);
      bright[i] = chin * (g ? s + g.sheen * Math.max(0, nz * 0.93 + nx * 0.36) ** 14 : skinLight(part, garments, x, t, s, nx, nz));
      alpha[i] = 255 * cover[i] * fade;
      sideLight(front, i * 4, nx, alpha[i]);
      sideLight(back, i * 4, -nx, alpha[i]);
    }
  }
  return { bright, alpha, worn, width, height, front: toPicture(front, frame, width, height), back: toPicture(back, frame, width, height) };
}

// how steep the height map is at i, towards the next pixel (step 1) or the next row (step = the row's width)
function slope(high, cover, i, step) {
  const before = i - step, after = i + step;
  if (cover[before] && cover[after]) return (high[after] - high[before]) * SHARP / 2;
  if (cover[before]) return (high[i] - high[before]) * SHARP;
  return cover[after] ? (high[after] - high[i]) * SHARP : 0;
}

// a little shine, blotches and pores, the shadow of a hem, and the marks
function skinLight(part, garments, x, t, s, nx, nz) {
  const blotch = noise(x * 0.16 + 11, t * 0.16) - 0.5, pore = noise(x * 1.9, t * 1.9 + 30) - 0.5;
  let light = s + 0.16 * Math.max(0, nz * 0.94 + nx * 0.3) ** 18 + blotch * 0.07 + pore * 0.035;
  light *= hemShade(garments, x, t, part);
  for (const [mx, mt, radius, k] of part.marks || []) light *= 1 - k * (1 - ramp(radius * 0.5, radius * 1.2, Math.hypot(x - mx, t - mt)));
  return light;
}

// key names the cut of the clothes, whatever their colours
const FORMS = new Map(), MAX_FORMS = 80;
export const forgetForms = () => FORMS.clear();

export function formOf(name, garmentsOf, key) {
  let form = FORMS.get(key);
  if (form) return form;
  if (FORMS.size >= MAX_FORMS) FORMS.clear();
  FORMS.set(key, form = sculpt(name, garmentsOf()));
  return form;
}

// every brightness of one colour, so a pixel is only looked up
const STEPS = 256, BRIGHTEST = 1.8, TONES = new Map();
function tonesOf(color, isSkin) {
  const key = color.join() + isSkin;
  let tones = TONES.get(key);
  if (tones) return tones;
  if (TONES.size > 300) TONES.clear();
  tones = new Uint8ClampedArray(STEPS * 3);
  const out = [0, 0, 0];
  for (let i = 0; i < STEPS; i++) {
    lit(color, i / (STEPS - 1) * BRIGHTEST, isSkin, out);
    tones.set(out, i * 3);
  }
  TONES.set(key, tones);
  return tones;
}

// the picture of a part in one fighter's colours
export function paintPart(name, skinHex, garments, form, isRear) {
  const frame = FRAMES[name], { bright, alpha, worn, width, height } = form;
  const pixels = new Uint8ClampedArray(width * height * 4), scale = (isRear ? REAR_LIGHT : 1) / BRIGHTEST * (STEPS - 1);
  const skin = tonesOf(rgb(skinHex), true), cloth = garments.map(g => tonesOf(g.color, false));
  for (let i = 0; i < alpha.length; i++) {
    if (!alpha[i]) continue;
    const g = garments[worn[i] - 1];
    const print = g?.print?.(frame.left + (i % width) / SHARP, frame.top + Math.floor(i / width) / SHARP, g.color, g.from);
    const tones = print ? tonesOf(print, false) : g ? cloth[worn[i] - 1] : skin;
    const tone = Math.min(STEPS - 1, Math.max(0, Math.round(bright[i] * scale))) * 3, at = i * 4;
    pixels[at] = tones[tone];
    pixels[at + 1] = tones[tone + 1];
    pixels[at + 2] = tones[tone + 2];
    pixels[at + 3] = alpha[i];
  }
  return toPicture(pixels, frame, width, height);
}

// warm light on the side turned to it, a dark brown on the side turned away
function sideLight(pixels, at, amount, alpha) {
  const bright = amount > 0;
  pixels[at] = bright ? 255 : 26;
  pixels[at + 1] = bright ? 236 : 8;
  pixels[at + 2] = bright ? 208 : 14;
  pixels[at + 3] = alpha * Math.abs(amount) * (bright ? 0.32 : 0.62);
}

function toPicture(pixels, frame, width, height) {
  return makeLayer(frame.right - frame.left, frame.bottom - frame.top, context => {
    const image = context.createImageData(width, height);
    image.data.set(pixels);
    context.putImageData(image, 0, 0);
  }, SHARP);
}


