// The fighter body on show, drawn by the game's own code. Dev only: /fighter-look.html

import { cv, mainCtx, setResolution } from '../../src/shared/utils/context.js';
import { G } from '../../src/classic/state/gameState.js';
import { POSES } from '../../src/classic/constants/poses.js';
import { CHARS } from '../../src/shared/state/roster.js';
import { Fighter } from '../../src/classic/entities/fighters/Fighter.js';
import { drawFighter } from '../../src/classic/entities/fighters/fighterRenderer.js';
import { moveBody } from '../../src/classic/entities/fighters/bodyMotion.js';
import { localController } from '../../src/classic/engine/controllers/localController.js';

const WIDTH = 1600, HEIGHT = 2275, SHARP = 2, ROW = 365, TOP = 70, GAP = 300;
const NONE = { item: 'none', color: 0 };
const wear = (head, top, bottom, feet, face = NONE, hands = NONE) => ({ head, face, top, hands, bottom, feet });
const holding = item => wear(NONE, NONE, NONE, NONE, NONE, item);
const piece = (item, color) => ({ item, color });
const PLAIN = wear(NONE, NONE, NONE, NONE);

// [fighter, outfit, caption, pose or null to breathe]
const ROWS = [
  ['The new fighter: boxing trunks and gloves', [
    ['luka', PLAIN, 'Luka'], ['zebi', PLAIN, 'Zebi'], ['djox', PLAIN, 'Djox'], ['gari', PLAIN, 'Gari'], ['kare', PLAIN, 'Kare'],
  ]],
  ['Fighting', [
    ['slavko', PLAIN, 'jab', 'jab'], ['saki', PLAIN, 'cross', 'cross'], ['kosmajac', PLAIN, 'kick', 'kick'],
    ['ludaja', PLAIN, 'uppercut', 'uppercut'], ['dragan', PLAIN, 'roundhouse', 'roundhouse'],
  ]],
  ['Regular guys: the wardrobe on the new body', [
    ['djox', wear(piece('beanie', 1), piece('hoodie', 10), piece('joggers', 1), piece('sneakers', 0)), 'hoodie, joggers'],
    ['saki', wear(piece('cap', 3), piece('tshirt', 0), piece('jeans', 11), piece('sneakers', 2)), 't-shirt, jeans'],
    ['zoki', wear(NONE, piece('tank', 1), piece('trousers', 10), piece('boots', 9)), 'tank top, trousers'],
    ['luka', wear(piece('headband', 2), piece('gi', 0), piece('trousers', 0), NONE), 'karate gi'],
    ['gari', wear(piece('cowboy', 9), piece('longsleeve', 2), piece('jeans', 11), piece('boots', 9)), 'cowboy'],
  ]],
  ['New: hats, faces and characters', [
    ['zebi', wear(piece('tophat', 1), piece('suit', 15), piece('trousers', 15), piece('dress', 1), piece('sunglasses', 1)), 'top hat, suit and tie'],
    ['kare', wear(piece('santa', 2), piece('cape', 2), NONE, piece('hightops', 2), piece('clown', 2)), 'santa, cape, clown nose'],
    ['kosmajac', wear(piece('wizard', 6), piece('longsleeve', 6), piece('kilt', 4), piece('sandals', 9), piece('glasses', 9)), 'wizard, kilt, sandals'],
    ['djox', wear(piece('chef', 0), piece('polo', 0), piece('cargo', 14), piece('socks', 0), piece('mustache', 9)), 'chef, polo, moustache'],
    ['ludaja', wear(piece('mohawk', 8), piece('leather', 1), piece('jeans', 11), piece('boots', 1), piece('eyepatch', 1)), 'mohawk, leather jacket'],
  ]],
  ['New: sport and street', [
    ['luka', wear(NONE, piece('jersey', 2), piece('cargo', 0), piece('hightops', 0)), 'football shirt'],
    ['saki', wear(piece('bandana', 3), piece('tracktop', 11), piece('trackpants', 11), piece('sneakers', 0)), 'tracksuit'],
    ['gari', wear(piece('beret', 1), piece('vest', 9), piece('trousers', 1), piece('dress', 1), piece('mustache', 1)), 'waistcoat, beret'],
    ['zoki', wear(piece('bucket', 14), NONE, piece('board', 12), piece('sandals', 9), piece('sunglasses', 1)), 'beach day'],
    ['slavko', wear(piece('hardhat', 13), piece('tank', 0), piece('jeans', 11), piece('boots', 9), piece('mouthguard', 3)), 'hard hat, mouthguard'],
  ]],
  ['Hands: gloves, fists and weapons', [
    ['djox', holding(piece('mma', 1)), 'MMA gloves', 'jab'], ['luka', holding(piece('bare', 0)), 'bare knuckles', 'cross'],
    ['gari', holding(piece('knuckles', 5)), 'brass knuckles', 'hook'], ['zoki', holding(piece('bat', 14)), 'baseball bat'],
    ['saki', holding(piece('sword', 9)), 'sword', 'jab'],
  ]],
];

// ?big=<fighter>&pose=<pose>&top=<item>&topColor=<n>: one fighter, four times the size, to check the painting up close
// ?all&head=<item>...: every fighter in the same clothes, twice the size, to check the fit on each head
const search = new URLSearchParams(location.search), closeUp = search.get('big'), everyone = search.has('all');
const chosenOutfit = () => Object.fromEntries(Object.keys(PLAIN).map(slot => [slot, search.has(slot) ? piece(search.get(slot), +(search.get(slot + 'Color') || 1)) : NONE]));

const allFighters = () => CHARS.map((char, i) => {
  const f = new Fighter(char, 0, localController), row = Math.floor(i / 6), column = i % 6;
  Object.assign(f, { outfit: chosenOutfit(), caption: char.name, still: search.get('pose'), scale: 2, x: 150 + column * 260 + row * 130, y: 1000 + row * 1000, facing: 1 });
  f.floorY = f.y;
  return f;
});

const lineups = closeUp || everyone ? [] : ROWS.flatMap(([, lineup], row) => lineup.map(([key, outfit, caption, pose], column) => {
  const f = new Fighter(CHARS.find(c => c.key === key) || CHARS[0], column % 2, localController);
  Object.assign(f, { outfit, caption, still: pose, scale: 1.08, x: 200 + column * GAP, y: TOP + 340 + row * ROW, facing: 1 });
  f.floorY = f.y;
  return f;
}));

function bigFighter(key) {
  const f = new Fighter(CHARS.find(c => c.key === key) || CHARS[0], 0, localController);
  Object.assign(f, { outfit: chosenOutfit(), caption: '', still: search.get('pose'), scale: 4, x: WIDTH / 2, y: 1500, floorY: 1500, facing: 1 });
  return f;
}

const fighters = closeUp ? [bigFighter(closeUp)] : everyone ? allFighters() : lineups;

cv.width = WIDTH * SHARP;
cv.height = HEIGHT * SHARP;
setResolution(SHARP);

function drawBackdrop() {
  const light = mainCtx.createRadialGradient(WIDTH / 2, HEIGHT * 0.45, 120, WIDTH / 2, HEIGHT / 2, WIDTH * 0.8);
  light.addColorStop(0, '#fdfdfd');
  light.addColorStop(1, '#c9c9c9');
  mainCtx.fillStyle = light;
  mainCtx.fillRect(0, 0, WIDTH, HEIGHT);
  mainCtx.fillStyle = '#1d1d1d';
  mainCtx.font = 'bold 32px Segoe UI, sans-serif';
  mainCtx.textAlign = 'center';
  mainCtx.fillText('NTP Fighting Championship - the new fighter', WIDTH / 2, 42);
}

function drawLabels() {
  if (closeUp) return;
  if (!everyone) ROWS.forEach(([title], row) => {
    mainCtx.textAlign = 'left';
    mainCtx.fillStyle = '#b71c1c';
    mainCtx.font = 'bold 21px Segoe UI, sans-serif';
    mainCtx.fillText(title, 28, TOP + 12 + row * ROW);
  });
  mainCtx.textAlign = 'center';
  mainCtx.fillStyle = '#444';
  mainCtx.font = '15px Segoe UI, sans-serif';
  for (const f of fighters) mainCtx.fillText(f.caption, f.x, f.y + 26);
}

function poseFighter(f) {
  if (f.still) {
    f.pose = Object.assign({ bob: 0 }, POSES[f.still]);
  } else {
    if (f.state !== 'idle') f.setState('idle');
    f.animate();
  }
  f.computeSkeleton();
  if (f.still) f.look = f.sk;
  else moveBody(f);
}

function frame() {
  G.frame++;
  mainCtx.setTransform(SHARP, 0, 0, SHARP, 0, 0);
  drawBackdrop();
  drawLabels();
  for (const f of fighters) {
    poseFighter(f);
    drawFighter(f);
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
