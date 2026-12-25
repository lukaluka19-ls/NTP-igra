// Fatality: Mirta hurls a giant walking stick. It spins over the opponent, drops on him tip first and
// splits him from head to toe; the two halves fall apart on either side of it (fighter.slice).

import { GROUND } from '../../constants/stage.js';
import { POSES } from '../../constants/poses.js';
import { G } from '../../state/gameState.js';
import { sfx } from '../../../shared/engine/soundHandler.js';
import { voice } from '../../../shared/engine/voiceHandler.js';
import { posed } from '../fighters/fighterAnimation.js';
import { registerFatality } from './registry.js';
import { popText, bleed, sparks, puffDust } from '../effects/particles.js';
import { drawCane } from '../props/staticProps.js';

const THROW = 32, FLIGHT = 30, ARC = 70, SPIN = 0.55, CLEARANCE = 30;
const DROP_GRAVITY = 7, DROP_MAX = 48, SIZE = 1.15, LENGTH = 340 * SIZE, GRIP = 70 * SIZE;
const PAUSE = 22, TOPPLE = 0.006, LIE = 1.47, HALF_FOOT = 34;

// the cane's rubber tip, for a cane at angle rot (0 = upright) gripped GRIP above it
const tipBelow = ([x, y], rot, along) => [x - Math.sin(rot) * along, y + Math.cos(rot) * along];

function grabCane(fatality, facing) {
  fatality.obj = { facing, rot: -0.9 * facing, tip: [0, 0], flying: false, planted: false, scale: fatality.w.scale };
  voice(fatality.w.char.key + '_special', 'Back in my day...', 0.9, 0.5);
  popText(fatality.w.x, GROUND - 380, "GRANDPA'S CANE!", 46, 'gold', 80);
}

function holdCane(fatality, facing) {
  const cane = fatality.obj;
  cane.rot = (fatality.t < THROW - 6 ? -0.9 : 0.5) * facing;
  cane.tip = tipBelow(fatality.w.limbWorld('fHand'), cane.rot, GRIP);
}

function throwCane(fatality) {
  const cane = fatality.obj, loser = fatality.l;
  const middle = tipBelow(cane.tip, cane.rot, -LENGTH / 2);
  Object.assign(cane, { flying: true, from: middle, to: [loser.x, loser.hurtbox().y0 - CLEARANCE - LENGTH / 2], since: 0 });
  sfx('bigwhoosh');
}

// spinning end over end along an arc, to stop upright over the opponent's head
function flyCane(fatality) {
  const cane = fatality.obj, share = ++cane.since / FLIGHT;
  const x = cane.from[0] + (cane.to[0] - cane.from[0]) * share;
  const y = cane.from[1] + (cane.to[1] - cane.from[1]) * share - Math.sin(share * Math.PI) * ARC;
  if (cane.since % 9 === 0) sfx('whoosh');
  if (share < 1) {
    cane.rot += SPIN * cane.facing;
    cane.tip = tipBelow([x, y], cane.rot, LENGTH / 2);
    return;
  }
  Object.assign(cane, { flying: false, dropping: true, rot: 0, vy: 0 });
  cane.tip = [x, y + LENGTH / 2];
}

function dropCane(fatality) {
  const cane = fatality.obj;
  cane.vy = Math.min(DROP_MAX, cane.vy + DROP_GRAVITY);
  cane.tip[1] += cane.vy;
  if (cane.tip[1] < GROUND - 4) return;
  cane.tip[1] = GROUND + 6;
  Object.assign(cane, { dropping: false, planted: true });
  split(fatality);
}

function split(fatality) {
  const loser = fatality.l, box = loser.hurtbox(), middle = (box.y0 + GROUND) / 2, foot = HALF_FOOT * loser.scale;
  const half = (side) => ({ dx: 0, dy: 0, rot: 0, turn: 0, side, px: loser.x + side * foot, py: GROUND });
  fatality.hit = true;
  fatality.cutAt = fatality.t;
  loser.ko = true;
  loser.slice = { x: loser.x, y: middle, angle: -Math.PI / 2, length: (GROUND - box.y0) / 2, halves: [half(1), half(-1)], landed: false };
  Object.assign(G, { shake: 30, flash: 0.8, flashColor: '#fff', hitstop: 12, slowmo: 50 });
  sfx('crash');
  sfx('squish');
  sparks([loser.x, box.y0], '#ffffff', 30, 12);
  puffDust(20, loser.x, 120);
  for (let y = box.y0; y < GROUND; y += 60) bleed([loser.x, y], 8, y % 120 ? 1 : -1);
  popText(loser.x, GROUND - 420, 'SPLIT!', 76, 'blood', 110);
}

// after a beat, each half topples away from the cane and lands on its side
function toppleHalves(fatality) {
  const cut = fatality.l.slice;
  if (cut.landed || fatality.t - fatality.cutAt < PAUSE) return;
  for (const half of cut.halves) {
    if (Math.abs(half.rot) >= LIE) continue;
    half.turn += TOPPLE;
    half.rot = Math.min(LIE, Math.abs(half.rot) + half.turn) * half.side;
    if (Math.abs(half.rot) < LIE) continue;
    sfx('thud');
    G.shake = 12;
    bleed([fatality.l.x + half.side * 120, GROUND - 20], 12, half.side);
  }
  cut.landed = cut.halves.every(half => Math.abs(half.rot) >= LIE);
}

function throwAndSplit(fatality, facing) {
  const t = fatality.t, stick = fatality.obj;
  if (t === 1) grabCane(fatality, facing);
  if (!stick) return;
  if (t < THROW) holdCane(fatality, facing);
  if (t === THROW) throwCane(fatality);
  if (stick.flying) flyCane(fatality);
  else if (stick.dropping) dropCane(fatality);
  if (fatality.hit) toppleHalves(fatality);
}

function drawThrownCane({ tip, rot, facing, scale }) {
  drawCane(tip[0], tip[1], rot, SIZE * (scale || 1), facing);
}

registerFatality('cane', {
  update: throwAndSplit,
  pose(fatality) {
    if (fatality.t < THROW - 6) return POSES.windBack;
    if (fatality.t < THROW + 24) return POSES.throwFwd;
    return posed('win', { bob: -Math.abs(Math.sin(G.frame * 0.12)) * 8 });
  },
  draw: drawThrownCane,
  announceAt: 150,
});
