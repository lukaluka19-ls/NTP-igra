// CPU opponent: produces the same input object a player does.

import { GROUND, STAGE_W, WALL_MARGIN } from '../../constants/stage.js';
import { SIGNATURE_COST, SUPER_COST, BURST_COST } from '../../constants/fighter.js';
import { BLANK } from '../../config/controls.js';
import { G } from '../../state/gameState.js';
import { signatureOf, superOf } from '../../entities/fighters/signatures/registry.js';

// hold = keys held for `duration` frames; taps = buttons pressed one after another
function plan(ai, hold, duration, taps = [], firstGap = 1, tapGap = 5) {
  ai.hold = hold;
  ai.t = duration;
  ai.taps = taps;
  ai.gap = firstGap;
  ai.tapGap = tapGap;
}

function likesSignature(f, distance) {
  if (f.meter < SIGNATURE_COST) return false;
  if (f.meter >= 80 && f.meter < SUPER_COST) return false;     // almost full: save for the super
  const signature = (f.meter >= SUPER_COST ? superOf : signatureOf)(f.char);
  if (signature.ranged) return distance > 280;
  if (signature.reach) return distance > signature.reach[0] && distance < signature.reach[1];
  return signature === signatureOf(f.char) && signature.boosts && f.buff === 0 && distance > 330;
}

function planFinish(ai, distance, toward) {
  if (G.cpuType) plan(ai, {}, 10);
  else if (distance > 140) plan(ai, { [toward]: true }, 8);
  else plan(ai, {}, 10, ['lp']);
}

// each entry: [upper bound of the dice roll, what to do]
const CLOSE_RANGE = [
  [0.1,  ai => plan(ai, {}, 6 + (Math.random() * 10 | 0))],
  [0.3,  ai => plan(ai, {}, 6, ['lp'])],
  [0.44, ai => plan(ai, {}, 8, ['lp', 'rp'], 1, 7)],
  [0.54, ai => plan(ai, {}, 10, ['lp', 'lp', 'rp'], 1, 7)],
  [0.62, ai => plan(ai, {}, 10, ['rp', 'rp'], 1, 8)],
  [0.69, ai => plan(ai, { down: true }, 14, ['rp'])],
  [0.75, ai => plan(ai, { down: true }, 14, ['lp'])],
  [0.81, (ai, toward) => plan(ai, { [toward]: true }, 6, ['rp'], 2)],
  [0.9,  (ai, toward, away) => plan(ai, { [away]: true }, 12)],
  [1,    (ai, toward, away) => plan(ai, { [away]: true }, 18)],
];

function planCloseRange(ai, toward, away) {
  const roll = Math.random();
  CLOSE_RANGE.find(([limit]) => roll < limit)[1](ai, toward, away);
}

function planApproach(ai, roll, toward) {
  if (roll < 0.04) plan(ai, { up: true, [toward]: true }, 4, ['rp'], 14);
  else if (roll < 0.14) plan(ai, {}, 8 + (Math.random() * 10 | 0));
  else plan(ai, { [toward]: true }, 8 + (Math.random() * 14 | 0));
}

const isCornered = f => f.x < WALL_MARGIN + 80 || f.x > STAGE_W - WALL_MARGIN - 80;

function incomingProjectile(f, o) {
  return G.projectiles.some(p => p.owner === o && Math.abs(p.x - f.x) < 340);
}

function choosePlan(ai, f, o) {
  const distance = Math.abs(o.x - f.x);
  const toward = o.x > f.x ? 'right' : 'left', away = toward === 'right' ? 'left' : 'right';
  const roll = Math.random();
  const incomingAttack = o.state === 'attack' && o.attack;
  const wantsSignature = likesSignature(f, distance);
  if (G.phase === 'finish') planFinish(ai, distance, toward);
  else if (f.isSpinning()) plan(ai, { [toward]: true }, 8);
  else if (o.invuln()) plan(ai, { [away]: roll < 0.3 }, 12);
  else if (o.state === 'heal' && distance < 520) plan(ai, { [toward]: true }, 10, distance < 170 ? ['lp', 'rp'] : [], 1, 6);
  else if (incomingProjectile(f, o) && roll < 0.6) plan(ai, roll < 0.3 ? { up: true, [toward]: true } : { [away]: true }, 18);
  else if (incomingAttack && distance < 240 && roll < 0.45) plan(ai, { [away]: true, down: o.attack.type === 'low' }, 16);
  else if (o.y < GROUND - 60 && distance < 200 && roll < 0.35) plan(ai, { down: true }, 8, ['lp']);
  else if (wantsSignature && roll < 0.05) plan(ai, {}, 4, f.meter >= SUPER_COST ? ['rp', 'lp', 'lp', 'rp'] : ['lp', 'rp', 'rp', 'lp'], 1, 4);
  else if (!f.healUsed && f.hp < 45 && distance > 300 && roll < 0.06) plan(ai, {}, 10, ['heal']);
  else if (isCornered(f) && distance < 240 && roll < 0.08) plan(ai, { up: true, [away]: true }, 10);
  else if (distance > 190) planApproach(ai, roll, toward);
  else planCloseRange(ai, toward, away);
}

function tapNext(ai, input) {
  if (--ai.gap > 0) return;
  input[ai.taps.shift()] = true;
  ai.gap = ai.tapGap;
}

// while being hit it sometimes breaks away
function wantsBurst(f) {
  return f.is('stunned') && f.meter >= BURST_COST && Math.random() < 0.03;
}

// now and then it breaks a throw, and it does not always get up the same way
function defend(ai, f, o, input) {
  if (f.state === 'held' && f.t === 4 && Math.random() < 0.3) input.rp = true;
  if (f.state !== 'down') return;
  if (f.t <= 1) ai.rise = Math.random();
  if (ai.rise < 0.3) input[o.x > f.x ? 'left' : 'right'] = true;
  else if (ai.rise < 0.45) input.down = f.t < 75;
}

// jumps a trap in its way, most of the time; decided once for each trap
function avoidTrap(ai, f, o, input) {
  const inTheWay = trap => !trap.sprung && Math.abs(trap.x - f.x) < 110 && (trap.x > f.x ? input.right : input.left);
  const trap = o.traps.find(inTheWay);
  if (!trap) return;
  if (!ai.jumps.has(trap)) ai.jumps.set(trap, Math.random() < 0.6);
  if (ai.jumps.get(trap)) input.up = true;
}

// jumping into a wall with the opponent close: usually kicks off it, over them
function kickOffWall(f, o, input) {
  if (f.state !== 'jump' || f.wallJumped || !f.wallKick(o) || Math.abs(o.x - f.x) > 320) return;
  if (Math.random() < 0.3) input.tUp = true;
}

function aiThink(ai, f, o) {
  const input = Object.assign({}, BLANK, ai.hold);
  if (wantsBurst(f)) input.burst = true;
  defend(ai, f, o, input);
  if (ai.taps.length) tapNext(ai, input);
  else if (ai.t > 0) ai.t--;
  else choosePlan(ai, f, o);
  avoidTrap(ai, f, o, input);
  kickOffWall(f, o, input);
  return input;
}

export function createCpuController() {
  const ai = { t: 0, hold: {}, taps: [], gap: 0, tapGap: 5, jumps: new WeakMap() };
  return { isHuman: false, read: (fighter, opponent) => aiThink(ai, fighter, opponent) };
}
