// Turns the 3D model into one flat picture per body part: node tools/renderBody.js
//
// The atlas has one row per part and one column per layer in LAYERS. All layers except
// the outlines are gray shading, which the game tints with each fighter's colors.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { L } from '../src/constants/poses.js';
import { readModel } from './readModel.js';
import { writePng } from './writePng.js';

const ROOT = join(import.meta.dirname, '..');
const MODEL = join(ROOT, 'tools/models/superhero_male.glb');
const ATLAS = 'public/images/bodies/male.png';
const TABLE = 'src/constants/bodySprites.js';

const LAYERS = ['outline', 'skin', 'shorts', 'trim', 'armorOutline', 'steel', 'band'];
const PIXELS = 3;              // atlas pixels per game pixel
const SAMPLES = 3;             // supersampling
const SCALE = PIXELS * SAMPLES;
const OUTLINE = 2.6;           // game pixels
const GIRTH = 168;             // game pixels per metre across a bone
const ARMOR_SWELL = 0.018;     // metres the armour stands off the skin
const BAND = 0.035;            // width of the coloured edge on armour, as a share of the bone
const PADDING = 2;

// roundStart / roundEnd cut a joint into a circle, so two parts stay closed at any angle
// armor: the stretch of the bone it covers, 0 = first joint, 1 = second
const PARTS = {
  torso: { bones: ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'clavicle_l', 'clavicle_r'], from: 'pelvis', to: 'neck_01', length: L.TORSO, yaw: 38, upright: true, girth: 1.04, threshold: 0.45, armor: [0.42, 0.9] },
  upperArm: { bones: ['upperarm_r'], from: 'upperarm_r', to: 'lowerarm_r', length: L.UA, yaw: 15, girth: 1.12, threshold: 0.15, roundStart: true, roundEnd: true, softStart: true, armor: [-0.4, 0.36] },
  foreArm: { bones: ['lowerarm_r'], from: 'lowerarm_r', to: 'hand_r', length: L.FA, yaw: 15, girth: 1.15, threshold: 0.15, roundStart: true, roundEnd: true, armor: [0.24, 0.84] },
  thigh: { bones: ['thigh_r'], from: 'thigh_r', to: 'calf_r', length: L.TH, yaw: 25, girth: 1.02, threshold: 0.15, roundEnd: true, softStart: true },
  shin: { bones: ['calf_r'], from: 'calf_r', to: 'foot_r', length: L.SH, yaw: 20, girth: 1.02, threshold: 0.15, roundStart: true, roundEnd: true, armor: [0.02, 0.82] },
  foot: { bones: ['foot_r', 'ball_r', 'ball_leaf_r'], from: 'foot_r', axis: ['calf_r', 'foot_r'], yaw: 12, girth: 1, threshold: 0.35 },
};

// ---------- vectors ----------
const subtract = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const blend = (...terms) => [0, 1, 2].map(i => terms.reduce((sum, [vector, factor]) => sum + vector[i] * factor, 0));
const normalize = a => blend([a, 1 / (Math.hypot(...a) || 1)]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const mix = (weights, values) => weights[0] * values[0] + weights[1] * values[1] + weights[2] * values[2];
const smooth = (from, to, value) => { const k = clamp((value - from) / (to - from), 0, 1); return k * k * (3 - 2 * k); };

const model = readModel(MODEL, 'SuperHero_Male');

// ---------- grooves and ridges, so muscles read at game size ----------
function findNeighbours() {
  const neighbours = new Map(model.weldKeys.map(key => [key, new Map()]));
  for (const triangle of model.triangles)
    for (const a of triangle)
      for (const b of triangle)
        if (model.weldKeys[a] !== model.weldKeys[b]) neighbours.get(model.weldKeys[a]).set(model.weldKeys[b], b);
  return model.weldKeys.map(key => [...neighbours.get(key).values()]);
}

function measureRelief() {
  const neighbours = findNeighbours();
  const average = (list, valueOf) => list.reduce((sum, i) => sum + valueOf(i), 0) / (list.length || 1);
  const raw = model.vertices.map((vertex, i) =>
    average(neighbours[i], n => -dot(normalize(subtract(model.vertices[n].position, vertex.position)), vertex.normal)));
  return raw.map((value, i) => (value * 2 + average(neighbours[i], n => raw[n]) * neighbours[i].length) / (neighbours[i].length + 2));
}

const relief = measureRelief();

// ---------- clothing, by height on the standing body ----------
const WAIST = model.jointPosition('pelvis')[1] + 0.075;
const WAISTBAND = WAIST - 0.04;
const HEM = model.jointPosition('thigh_r')[1] - 0.23;

function clothingAt(name, height) {
  const covered = (name === 'torso' || name === 'thigh') && height <= WAIST && height >= HEM;
  if (!covered) return 'skin';
  return height > WAISTBAND ? 'trim' : 'shorts';
}

function armorAt([start, end], along) {
  if (along < start || along > end) return null;
  return along < start + BAND || along > end - BAND ? 'band' : 'steel';
}

// ---------- projection: x across the bone, y along it ----------
function aimCamera(part) {
  const [axisFrom, axisTo] = part.axis || [part.from, part.to];
  const axis = subtract(model.jointPosition(axisTo), model.jointPosition(axisFrom));
  const along = normalize(axis);
  const up = part.upright ? along : blend([along, -1]);
  const forward = normalize(blend([[0, 0, 1], 1], [along, -along[2]]));
  const side = normalize(cross(forward, up));
  const yaw = part.yaw * Math.PI / 180;
  const right = blend([forward, Math.cos(yaw)], [side, -Math.sin(yaw)]);
  const toward = blend([side, Math.cos(yaw)], [forward, Math.sin(yaw)]);
  const light = normalize(blend([toward, 0.6], [right, 0.55], [up, 0.55]));
  const boneLength = Math.hypot(...axis);
  const girth = GIRTH * part.girth;
  const stretch = part.length ? part.length / boneLength : girth;
  const mirror = part.upright ? -1 : 1;
  const origin = model.jointPosition(part.from);

  const project = position => {
    const offset = subtract(position, origin);
    return [dot(offset, right) * girth * mirror, dot(offset, along) * stretch, dot(offset, toward)];
  };
  const measureAlong = position => dot(subtract(position, origin), along) / boneLength;
  return { project, measureAlong, light, toward };
}

function shadeSkin(vertex, camera) {
  const { normal } = model.vertices[vertex];
  const lambert = dot(normal, camera.light);
  const banded = 0.52 + 0.24 * smooth(0.28, 0.46, lambert) + 0.24 * smooth(0.66, 0.84, lambert);
  const edge = 0.74 + 0.26 * clamp(dot(normal, camera.toward) * 1.8, 0, 1);
  return clamp(banded * edge + clamp(relief[vertex] * 1.6, -0.32, 0.14), 0.25, 1);
}

function shadeSteel(vertex, camera) {
  const { normal } = model.vertices[vertex];
  const lambert = Math.max(0, dot(normal, camera.light));
  const glint = Math.pow(lambert, 9) * 0.45;
  const edge = 0.6 + 0.4 * clamp(dot(normal, camera.toward) * 1.6, 0, 1);
  return clamp((0.34 + 0.5 * lambert) * edge + glint + clamp(relief[vertex] * 2, -0.3, 0.2), 0.18, 1);
}

// ---------- rasterizer ----------
function measureFrame(points) {
  const margin = OUTLINE + PADDING;
  const minX = Math.floor(Math.min(...points.map(p => p[0])) - margin);
  const minY = Math.floor(Math.min(...points.map(p => p[1])) - margin);
  const width = Math.ceil(Math.max(...points.map(p => p[0])) + margin) - minX;
  const height = Math.ceil(Math.max(...points.map(p => p[1])) + margin) - minY;
  return { width, height, pivot: [-minX, -minY] };
}

const createCanvas = ({ width, height }) => ({
  w: width * SCALE,
  h: height * SCALE,
  depth: new Float32Array(width * height * SCALE * SCALE).fill(-Infinity),
  light: new Float32Array(width * height * SCALE * SCALE),
  layer: new Array(width * height * SCALE * SCALE).fill(null),
});

function rasterize(canvas, corners, paint) {
  const [a, b, c] = corners;
  const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (!area) return;
  const left = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
  const right = Math.min(canvas.w - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
  const top = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
  const bottom = Math.min(canvas.h - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++) {
      const px = x + 0.5, py = y + 0.5;
      const u = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / area;
      const v = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area;
      const weights = [u, v, 1 - u - v];
      if (weights.some(weight => weight < -1e-6)) continue;
      const depth = mix(weights, [a[2], b[2], c[2]]);
      const i = y * canvas.w + x;
      if (depth <= canvas.depth[i]) continue;
      const painted = paint(weights);
      if (!painted) continue;
      canvas.depth[i] = depth;
      canvas.layer[i] = painted.layer;
      canvas.light[i] = painted.light;
    }
}

function paintPass(name, part, camera, triangles, frame, isArmor) {
  const canvas = createCanvas(frame);
  const swell = isArmor ? ARMOR_SWELL : 0;
  const toCanvas = vertex => {
    const { position, normal } = model.vertices[vertex];
    const [x, y, depth] = camera.project(blend([position, 1], [normal, swell]));
    return [(x + frame.pivot[0]) * SCALE, (y + frame.pivot[1]) * SCALE, depth];
  };
  const shade = isArmor ? shadeSteel : shadeSkin;
  for (const triangle of triangles) {
    const owned = triangle.map(vertex => model.weightFor(vertex, part.bones));
    const lights = triangle.map(vertex => shade(vertex, camera));
    const heights = triangle.map(vertex => model.vertices[vertex].position[1]);
    const alongs = triangle.map(vertex => camera.measureAlong(model.vertices[vertex].position));
    rasterize(canvas, triangle.map(toCanvas), weights => {
      if (mix(weights, owned) < part.threshold) return null;
      const layer = isArmor ? armorAt(part.armor, mix(weights, alongs)) : clothingAt(name, mix(weights, heights));
      return layer && { layer, light: mix(weights, lights) };
    });
  }
  return canvas;
}

// ---------- joints ----------
function measureRow(canvas, row) {
  const covered = [];
  for (let x = 0; x < canvas.w; x++) if (canvas.layer[row * canvas.w + x]) covered.push(x);
  if (!covered.length) return null;
  const first = covered[0], last = covered[covered.length - 1];
  return { centre: (first + last + 1) / 2, radius: (last - first + 1) / 2 };
}

// direction: -1 trims what sticks out before the joint, +1 what sticks out past it
function findCap(canvas, jointY, direction) {
  const row = measureRow(canvas, Math.round(jointY));
  return row && { ...row, jointY, direction };
}

function cutOutside(canvas, caps) {
  for (let y = 0; y < canvas.h; y++)
    for (let x = 0; x < canvas.w; x++) {
      const outside = caps.some(cap => (y - cap.jointY) * cap.direction > 0 && Math.hypot(x + 0.5 - cap.centre, y - cap.jointY) > cap.radius);
      if (outside) canvas.layer[y * canvas.w + x] = null;
    }
}

function findCaps(canvas, part, frame) {
  const start = frame.pivot[1] * SCALE;
  const end = start + (part.length || 0) * SCALE;
  return [part.roundStart && findCap(canvas, start, -1), part.roundEnd && findCap(canvas, end, 1)].filter(Boolean);
}

// ---------- layers ----------
function downsample(canvas, sample) {
  const width = canvas.w / SAMPLES, height = canvas.h / SAMPLES;
  const pixels = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      let total = 0, count = 0;
      for (let j = 0; j < SAMPLES; j++)
        for (let i = 0; i < SAMPLES; i++) {
          const value = sample((y * SAMPLES + j) * canvas.w + x * SAMPLES + i);
          if (value === null) continue;
          total += value;
          count++;
        }
      const gray = count ? Math.round(total / count * 255) : 0;
      pixels.set([gray, gray, gray, Math.round(count / (SAMPLES * SAMPLES) * 255)], (y * width + x) * 4);
    }
  return { pixels, width, height };
}

function reachAlpha({ pixels, width, height }, x, y, radius) {
  const reach = Math.ceil(radius);
  let alpha = 0;
  for (let dy = -reach; dy <= reach; dy++)
    for (let dx = -reach; dx <= reach; dx++) {
      const nx = x + dx, ny = y + dy;
      if (dx * dx + dy * dy > radius * radius || nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      alpha = Math.max(alpha, pixels[(ny * width + nx) * 4 + 3]);
    }
  return alpha;
}

function traceOutline(canvas) {
  const silhouette = downsample(canvas, i => (canvas.layer[i] ? 1 : null));
  const { width, height } = silhouette;
  const pixels = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) pixels.set([0x1e, 0x12, 0x0b, reachAlpha(silhouette, x, y, OUTLINE * PIXELS)], (y * width + x) * 4);
  return { pixels, width, height };
}

// the shoulder and hip blend into the torso instead of ending in an outlined stump
function fadeAround({ pixels, width, height }, [jointX, jointY], inner, outer) {
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const distance = Math.hypot(x / PIXELS - jointX, y / PIXELS - jointY);
      const alpha = (y * width + x) * 4 + 3;
      pixels[alpha] = Math.round(pixels[alpha] * clamp((distance - inner) / (outer - inner), 0, 1));
    }
}

const extractLayer = (canvas, name) => downsample(canvas, i => (canvas.layer[i] === name ? canvas.light[i] : null));

function renderPart(name, part) {
  const camera = aimCamera(part);
  const triangles = model.triangles.filter(triangle => triangle.some(vertex => model.weightFor(vertex, part.bones) >= part.threshold));
  const frame = measureFrame(triangles.flat().map(vertex => camera.project(model.vertices[vertex].position)));
  const body = paintPass(name, part, camera, triangles, frame, false);
  const caps = findCaps(body, part, frame);
  cutOutside(body, caps);
  const armor = part.armor ? paintPass(name, part, camera, triangles, frame, true) : createCanvas(frame);
  cutOutside(armor, caps);

  const layers = {
    outline: traceOutline(body),
    skin: extractLayer(body, 'skin'),
    shorts: extractLayer(body, 'shorts'),
    trim: extractLayer(body, 'trim'),
    armorOutline: traceOutline(armor),
    steel: extractLayer(armor, 'steel'),
    band: extractLayer(armor, 'band'),
  };
  if (part.softStart) fadeAround(layers.outline, frame.pivot, 9, 20);
  return { name, frame, layers };
}

// ---------- atlas ----------
function packAtlas(parts) {
  const width = Math.max(...parts.map(part => part.frame.width)) * PIXELS * LAYERS.length;
  const height = parts.reduce((sum, part) => sum + part.frame.height * PIXELS, 0);
  const pixels = Buffer.alloc(width * height * 4);
  const rows = [];
  let top = 0;
  for (const { name, frame, layers } of parts) {
    LAYERS.forEach((layer, column) => {
      const picture = layers[layer];
      for (let y = 0; y < picture.height; y++)
        picture.pixels.copy(pixels, ((top + y) * width + column * picture.width) * 4, y * picture.width * 4, (y + 1) * picture.width * 4);
    });
    rows.push(`  ${name}: { y: ${top}, width: ${frame.width}, height: ${frame.height}, pivotX: ${frame.pivot[0]}, pivotY: ${frame.pivot[1]} },`);
    top += frame.height * PIXELS;
  }
  return { picture: { pixels, width, height }, rows };
}

function writeTable(rows) {
  const columns = LAYERS.map((layer, i) => `${layer}: ${i}`).join(', ');
  writeFileSync(join(ROOT, TABLE), `// Where each part sits in images/bodies/male.png. Generated by tools/renderBody.js; sizes in game pixels.

export const BODY_PIXELS = ${PIXELS};

export const BODY_COLUMNS = { ${columns} };

export const BODY_PARTS = {
${rows.join('\n')}
};
`);
}

const { picture, rows } = packAtlas(Object.entries(PARTS).map(([name, part]) => renderPart(name, part)));
mkdirSync(join(ROOT, 'public/images/bodies'), { recursive: true });
writePng(join(ROOT, ATLAS), picture);
writeTable(rows);
console.log(`${ATLAS} ${picture.width}x${picture.height}`);
