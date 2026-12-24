import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import MODEL_BY_FIGHTER from '../tools/models/roster.json' with { type: 'json' };
import { CHARACTERS } from '../src/config/characters.js';

const ASSETS = path.join(import.meta.dirname, '..', 'public', 'tenkaichi');
const FIGHTERS = path.join(ASSETS, 'fighters');
const PELVIS = 'Bip01 Pelvis';
const MAX_TEXTURE = 1024;
const MAX_BYTES = 12 * 1024 * 1024;
const CLIPS = [
  'block', 'charge', 'chase', 'cross', 'dazed', 'down', 'drink', 'fly', 'getUp', 'hitGut', 'hitHead', 'hook',
  'hover', 'idle', 'jab', 'kick', 'ko', 'launched', 'run', 'shoot', 'smash', 'smashCharge',
];

// roster.js loads pictures and saved wins as soon as it is imported, and Node has neither
globalThis.Image = class {};
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => null } });
const { CHARS } = await import('../src/entities/fighters/roster.js');

function readGlb(file) {
  const data = fs.readFileSync(file);
  const length = data.readUInt32LE(12);
  const document = JSON.parse(data.subarray(20, 20 + length));
  return { document, binary: data.subarray(28 + length) };
}

const readModels = () => fs.readdirSync(FIGHTERS).map(file => ({ file, ...readGlb(path.join(FIGHTERS, file)) }));
const readAnimations = () => readGlb(path.join(ASSETS, 'anims.glb')).document;

function measureWebp(data) {
  const kind = data.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1];
  if (kind === 'VP8 ') return [data.readUInt16LE(26) & 0x3fff, data.readUInt16LE(28) & 0x3fff];
  const bits = data.readUInt32LE(21);
  return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
}

function readImage({ document, binary }, image) {
  const view = document.bufferViews[image.bufferView];
  return binary.subarray(view.byteOffset, view.byteOffset + view.byteLength);
}

function listOversizedImages(model) {
  return model.document.images.filter(image => {
    const isSmall = image.mimeType === 'image/webp' && Math.max(...measureWebp(readImage(model, image))) <= MAX_TEXTURE;
    return !isSmall;
  }).map(image => `${model.file}: ${image.name}`);
}

function listUnboundTracks(animations, model) {
  const names = new Set(model.document.nodes.map(node => node.name));
  return animations.animations.flatMap(clip => clip.channels
    .map(channel => animations.nodes[channel.target.node].name)
    .filter(name => !names.has(name))
    .map(name => `${model.file} has no ${name} for ${clip.name}`));
}

function listStrayTracks(animations) {
  return animations.animations.flatMap(clip => clip.channels
    .map(({ target }) => ({ path: target.path, name: animations.nodes[target.node].name }))
    .filter(track => track.path !== 'rotation' && !(track.path === 'translation' && track.name === PELVIS))
    .map(track => `${clip.name} moves ${track.name} ${track.path}`));
}

const sumBytes = folder => fs.readdirSync(folder, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile())
  .reduce((total, entry) => total + fs.statSync(path.join(entry.parentPath, entry.name)).size, 0);

test('each fighter model has one skin and no animations', () => {
  const models = readModels();
  assert.notStrictEqual(models.length, 0);
  for (const { file, document } of models) {
    assert.strictEqual(document.skins.length, 1, file);
    assert.strictEqual(document.animations, undefined, file);
  }
});

test('hair is cut out, never blended, so bodies do not look see-through', () => {
  for (const { file, document } of readModels()) {
    for (const material of document.materials) {
      const wanted = material.name.includes('opacity') ? 'MASK' : 'OPAQUE';
      assert.strictEqual(material.alphaMode ?? 'OPAQUE', wanted, `${file}: ${material.name}`);
    }
  }
});

test('model textures are WebP of at most 1024 px', () => {
  assert.deepStrictEqual(readModels().flatMap(listOversizedImages), []);
});

test('the shared animation file holds every clip and no meshes', () => {
  const { animations, meshes } = readAnimations();
  assert.deepStrictEqual(animations.map(clip => clip.name).sort(), CLIPS);
  assert.strictEqual(meshes, undefined);
});

test('clips only turn bones and move the pelvis, so every body keeps its own proportions', () => {
  assert.deepStrictEqual(listStrayTracks(readAnimations()), []);
});

test('every animated bone exists by name in all fighter models', () => {
  const animations = readAnimations();
  assert.deepStrictEqual(readModels().flatMap(model => listUnboundTracks(animations, model)), []);
});

test('the roster gives every fighter a model that exists', () => {
  assert.strictEqual(CHARS.length, CHARACTERS.length);
  for (const { key } of CHARS) {
    assert.ok(MODEL_BY_FIGHTER[key], `${key} has no model`);
    assert.ok(fs.existsSync(path.join(FIGHTERS, `${MODEL_BY_FIGHTER[key]}.glb`)), `${key}: ${MODEL_BY_FIGHTER[key]} is not built`);
  }
});

test('the 3D files stay under 12 MB', () => {
  const bytes = sumBytes(ASSETS);
  assert.ok(bytes < MAX_BYTES, `${bytes} bytes`);
});
