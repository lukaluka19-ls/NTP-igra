// Hits, blocks, damage and keeping bodies apart.

import { GROUND, STAGE_W, WALL_MARGIN, MAX_SEPARATION } from '../constants/game.js';
import { BODY_WIDTH } from '../constants/fighter.js';
import { METER_MAX, METER_PER_DAMAGE_DEALT, METER_PER_DAMAGE_TAKEN } from '../constants/fighter.js';
import { GUARD_MAX, GUARD_PER_DAMAGE, GUARD_REGEN_DELAY, GUARD_BREAK_STUN, GUARD_BREAK_HITS } from '../constants/fighter.js';
import { PERFECT_STUN, PERFECT_METER, PERFECT_PUSH } from '../constants/fighter.js';
import { COMBO_LIMIT, MAX_JUGGLES, SPIN_DAMAGE_TAKEN } from '../constants/moves.js';
import { rnd, clamp } from '../utils/math.js';
import { capsulesTouch } from '../utils/collisions.js';
import { G } from '../state/gameState.js';
import { sfx } from './soundHandler.js';
import { VO, voice } from './voiceHandler.js';
import { popText, ring, sparks, bleed, sweat } from '../entities/effects/particles.js';
import { roundOver, startFinishHim } from '../state/roundState.js';

// the attack is a circle at point, or a capsule from `from` to it
export function tryHit(attacker, defender, move, point, radius, from = point) {
  if (defender.invuln()) return false;
  const strike = { a: from, b: point, r: radius };
  if (!defender.hurtShapes().some(shape => capsulesTouch(strike, shape))) return false;
  if (defender.isBlocking(move.type) && defender.isPerfect()) perfectBlock(attacker, defender, move, point);
  else if (defender.isBlocking(move.type)) blockHit(attacker, defender, move, point);
  else hitReact(attacker, defender, move, point);
  return true;
}

// a signature does not refill its own user's meter
function chargeMeters(attacker, defender, move, damage) {
  const charge = (fighter, amount) => { fighter.meter = Math.min(METER_MAX, fighter.meter + amount); };
  charge(defender, damage * METER_PER_DAMAGE_TAKEN);
  if (!move.special) charge(attacker, damage * METER_PER_DAMAGE_DEALT);
}

const blocksLow = f => f.state === 'crouchblock' || f.state === 'crouch' || (f.state === 'blockstun' && f.wasCrouch);

// blocked just in time: no damage, the meter fills, and the attacker is thrown off their string
function perfectBlock(attacker, defender, move, point) {
  defender.wasCrouch = blocksLow(defender);
  defender.setState('blockstun');
  Object.assign(defender, { stun: PERFECT_STUN, vx: 0, meter: Math.min(METER_MAX, defender.meter + PERFECT_METER) });
  if (attacker.state === 'attack') {
    attacker.attack.parried = true;
    attacker.vx = -attacker.facing * PERFECT_PUSH;
  }
  G.hitstop = 10;
  ring(point, 10, 9, 18, '#ffffff');
  sparks(point, '#ffffff', 16, 9);
  popText(defender.x, GROUND - 330, 'PERFECT!', 36, 'white');
  sfx('clank');
}

function drainGuard(attacker, defender, move) {
  defender.guardMeter -= move.dmg * GUARD_PER_DAMAGE;
  defender.guardWait = GUARD_REGEN_DELAY;
  if (defender.guardMeter > 0) return;
  defender.guardMeter = GUARD_MAX;
  daze(defender, { daze: GUARD_BREAK_STUN, dazeHits: GUARD_BREAK_HITS }, attacker.facing * 4, 'GUARD BROKEN!');
  sfx('shatter');
}

function blockHit(attacker, defender, move, point) {
  defender.wasCrouch = blocksLow(defender);
  const chip = move.dmg * (move.big ? 0.25 : 0.1);
  defender.hp = Math.max(1, defender.hp - chip);
  chargeMeters(attacker, defender, move, move.dmg * 0.4);
  defender.setState('blockstun');
  defender.stun = move.blockstun ?? (move.big ? 20 : 10);
  defender.vx = (move.dirX || attacker.facing) * (move.kb * 0.7 + 2);
  defender.lastHit = G.frame;
  sparks(point, '#9fd8ff', 10, 6);
  sfx('block');
  G.hitstop = move.blockstop ?? 3;
  G.shake = Math.max(G.shake, move.heavy ? 5 : 2);
  ring(point, 8, 4, 10, '#9fd8ff');
  drainGuard(attacker, defender, move);
}

// ---------- a clean hit ----------
// FINISH HIM: a normal finishing blow (typing the name gives a FATALITY instead)
function finishingBlow(attacker, defender, point, dirX) {
  defender.ko = true;
  defender.setState('fall');
  Object.assign(defender, { vy: -21, vx: dirX * 20, spin: true, juggles: 9 });
  for (let i = 0; i < 5; i++) ring(point, 10, 8 + i * 5, 30, i % 2 ? '#ffcc00' : '#ff3d00');
  sparks(point, '#ffcc00', 50, 16);
  bleed(point, 20, dirX);
  if (defender.armor > 0) { defender.armor = 0; breakArmor(defender); }
  Object.assign(G, { hitstop: 16, shake: 28, flash: 0.9, flashColor: '#fff', slowmo: 120 });
  sfx('blast');
  sfx('heavy');
  roundOver(attacker.idx, defender.idx, 'finish');
}

function absorbWithArmor(defender, move, damage, point) {
  if (defender.armor <= 0 || move.type === 'throw' || move.type === 'unblockable') return damage;
  const absorbed = damage * 0.4;
  defender.armor -= absorbed * 2;
  if (defender.armor <= 0) {
    defender.armor = 0;
    breakArmor(defender);
  } else {
    sparks(point, '#e8eef4', 5, 6);
    sfx('clank');
  }
  return damage - absorbed;
}

function dealDamage(attacker, defender, move, point, counter) {
  const comboScale = Math.max(0.4, 1 - defender.combo * 0.12);
  const raw = move.dmg * comboScale * (attacker.buff > 0 ? 1.5 : 1) * (counter ? 1.25 : 1);
  const damage = absorbWithArmor(defender, move, raw, point) * (defender.isSpinning() ? SPIN_DAMAGE_TAKEN : 1);
  defender.hp = Math.max(G.training ? 1 : 0, defender.hp - damage);   // nobody drops in training
  chargeMeters(attacker, defender, move, damage);
  defender.combo++;
  if (move.burn && !defender.isSpinning()) defender.burn = move.burn;
  if (move.reverse) defender.reversed = move.reverse;
  if (move.heavyHead && !defender.isSpinning()) weighHead(defender, move);
  defender.lastHit = G.frame;
  if (defender.combo >= 2) G.combos[attacker.idx] = { n: defender.combo, t: 90 };
  if (counter) popText(defender.x, GROUND - 300, 'COUNTER', 34, 'red');
}

function weighHead(defender, move) {
  defender.heavyHead = move.heavyHead;
  popText(defender.x, GROUND - 330, 'HEAVY HEAD!', 36, 'gold');
}

function dropGrab(fighter) {
  const victim = fighter.grab;
  if (!victim) return;
  fighter.grab = null;
  victim.heldBy = null;
  victim.setState('fall');
  victim.vy = -3;
}

function interrupt(defender, move) {
  defender.attack = null;
  defender.queue = null;
  if (defender.state === 'heal') popText(defender.x, GROUND - 330, 'CORBA SPILLED!', 32, 'red');
  dropGrab(defender);
  defender.headSnap = (move.type === 'high' ? 0.45 : 0.2) * -1;
  if (VO[defender.char.key + '_hit'] && (move.heavy || move.big)) voice(defender.char.key + '_hit');
}

// a hit that only costs health: it never staggers, or the defender goes on through it
function isShrugged(defender, move) {
  if (defender.hp <= 0) return false;
  if (move.graze || defender.isSpinning()) return true;
  return defender.isBracing() && !move.knockdown && !move.daze;
}

function knockDown(defender, move, dirX) {
  defender.setState('fall');
  defender.vy = move.launch || -9;
  defender.vx = dirX * (move.kb || 6);
  defender.juggles++;
  if (move.spin) defender.spin = true;
}

function breakCombo(defender, move, dirX) {
  knockDown(defender, move, dirX);
  defender.juggles = MAX_JUGGLES;
}

// head snaps back, body folds, or legs give way
const HIT_POSES = { mid: 'hitMid', low: 'hitLow' };

function launchOrStun(defender, move, dirX) {
  const airborne = !defender.grounded || defender.state === 'fall' || defender.state === 'held';
  if (move.knockdown || airborne || defender.hp <= 0) knockDown(defender, move, dirX);
  else if (move.daze) daze(defender, move, dirX * move.kb);
  else if (defender.state === 'dazed') hitWhileDazed(defender, move, dirX);
  else if (defender.combo >= COMBO_LIMIT) breakCombo(defender, move, dirX);
  else {
    defender.setState('hit');
    defender.hitPose = HIT_POSES[move.type] || 'hit';
    defender.stun = move.stun || 16;
    defender.vx = dirX * move.kb;
  }
}

// free hits, up to the number the stunning move allows
function hitWhileDazed(defender, move, dirX) {
  if (--defender.dazeHits <= 0) breakCombo(defender, move, dirX);
  else defender.vx = dirX * move.kb;
}

function daze(defender, move, vx, shout = 'STUNNED!') {
  defender.setState('dazed');
  Object.assign(defender, { stun: move.daze, dazeHits: move.dazeHits || Infinity, vx });
  popText(defender.x, GROUND - 330, shout, 36, 'gold');
}

// pushback when the defender is against a wall
function pushBackAttacker(attacker, defender, move) {
  const cornered = defender.x < 100 || defender.x > STAGE_W - 100 || Math.abs(defender.x - attacker.x) > MAX_SEPARATION - 20;
  if (cornered) attacker.vx = -attacker.facing * Math.abs(move.kb) * 0.6;
}

// the camera jumps towards a hard hit; drawing only
function punchIn(point, strength) {
  if (strength > G.punch) Object.assign(G, { punch: strength, punchX: point[0], punchY: point[1] });
}

function bigImpact(move, point, dirX) {
  sparks(point, '#ffd54a', 30, 13);
  bleed(point, 10, dirX);
  for (let i = 0; i < 2; i++) ring(point, 8, 8 + i * 5, 18, '#fff2b0');
  sfx('heavy');
  sfx('blast');
  G.hitstop = move.hitstop ?? 10;
  G.shake = 18;
  punchIn(point, 0.08);
}

function normalImpact(move, point, dirX) {
  sparks(point, '#ffd54a', move.heavy ? 18 : 11, move.heavy ? 9 : 7);
  if (move.heavy) bleed(point, 5, dirX);
  if (move.type === 'high') sweat(point, dirX);
  ring(point, 6, 5, 10, '#fff2b0');
  sfx(move.heavy ? 'heavy' : 'hit');
  G.hitstop = move.hitstop ?? (move.heavy ? 7 : 4);
  if (move.heavy) punchIn(point, move.hitstop >= 11 ? 0.06 : 0.035);
  G.shake = Math.max(G.shake, move.heavy ? 10 : 5);
}

function checkKnockout(attacker, defender) {
  if (defender.hp > 0 || G.phase !== 'fight') return;
  const matchPoint = G.wins[attacker.idx] + 1 >= 2;
  if (matchPoint) startFinishHim(attacker, defender);
  else roundOver(attacker.idx, defender.idx, 'ko');
}

export function hitReact(attacker, defender, move, point) {
  const dirX = move.dirX || attacker.facing;
  if (defender.state === 'dizzy') { finishingBlow(attacker, defender, point, dirX); return; }
  const counter = defender.state === 'attack' && defender.attack && defender.attack.f <= defender.attack.startup;
  dealDamage(attacker, defender, move, point, counter);
  if (!isShrugged(defender, move)) {
    interrupt(defender, move);
    launchOrStun(defender, move, dirX);
  }
  pushBackAttacker(attacker, defender, move);
  if (move.big) bigImpact(move, point, dirX);
  else normalImpact(move, point, dirX);
  checkKnockout(attacker, defender);
}

export function breakArmor(fighter) {
  sfx('shatter');
  const chest = fighter.toWorld(fighter.sk.sh);
  for (let i = 0; i < 14; i++) {
    G.effects.push({ type: 'plate', x: chest[0] + rnd(-25, 25), y: chest[1] + rnd(0, 60), vx: rnd(-7, 7), vy: rnd(-11, -3), rot: rnd(0, 6), vr: rnd(-0.4, 0.4), w: rnd(8, 18), h: rnd(6, 14), life: 70, max: 70, color: i % 4 ? '#b9c2ca' : fighter.colors.trim });
  }
  popText(fighter.x, GROUND - 300, 'ARMOR BROKEN', 32, 'white');
}

// ---------- keeping bodies apart and on screen ----------
export function separate(a, b) {
  if (a.gone || b.gone || Math.abs(a.y - b.y) > 130) return;
  if (a.is('passable') || b.is('passable')) return;
  const distance = b.x - a.x;
  if (Math.abs(distance) >= BODY_WIDTH) return;
  const overlap = BODY_WIDTH - Math.abs(distance), side = distance === 0 ? a.facing : Math.sign(distance);
  // a spinning fighter is not pushed: the other one gives way
  const shareA = a.isSpinning() === b.isSpinning() ? 0.5 : a.isSpinning() ? 0 : 1;
  a.x = clamp(a.x - side * overlap * shareA, WALL_MARGIN, STAGE_W - WALL_MARGIN);
  b.x = clamp(b.x + side * overlap * (1 - shareA), WALL_MARGIN, STAGE_W - WALL_MARGIN);
}

// keep both fighters on one screen: whoever walks away gets stopped
export function limitSeparation(a, b) {
  if (a.gone || b.gone || a.ko || b.ko) return;
  const distance = b.x - a.x, excess = Math.abs(distance) - MAX_SEPARATION;
  if (excess <= 0) return;
  const side = Math.sign(distance), aLeaving = -side * a.vx, bLeaving = side * b.vx;
  if (aLeaving > 0 && bLeaving > 0) {
    a.x += side * excess / 2;
    b.x -= side * excess / 2;
  } else if (aLeaving >= bLeaving) a.x += side * excess;
  else b.x -= side * excess;
}
