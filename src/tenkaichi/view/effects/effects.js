// What the fight shows besides the bodies and the arena: shots, sparks, shock rings, dust, trails,
// auras, shields and rocks. What the signatures and supers draw comes from their looks. It reads the
// sim's match and the cues of what happened since the last drawing.

import * as THREE from 'three';
import { findLook } from '../../abilities/looks.js';
import { aheadOf } from '../../sim/body.js';
import { isInOvertime } from '../../sim/fighter.js';
import { findShot } from '../../sim/shots.js';
import { STATES } from '../../sim/states.js';
import { BIG_CHARGE_TICKS, BODY_RADIUS, SMASH_CHARGE_TICKS } from '../../sim/tuning.js';
import { createAbilityViews } from './abilityViews.js';
import { drawAuraFlames } from './aura.js';
import { createBillboards } from './billboards.js';
import { createGlows } from './glows.js';
import { createImpacts } from './impacts.js';
import { createSparks, pickBurst } from './sparks.js';
import { createRockViews } from '../arenas/rockViews.js';
import { restAfterResult } from '../fighter/restAfterResult.js';
import { drawClash, drawShoveRing, drawSteam } from './maneuvers.js';
import { createTrails } from './trails.js';
import { createWake } from './wake.js';

const SIDE_COLOURS = [[0.15, 0.5, 1], [1, 0.3, 0.08]];     // the player's side and the other
const SMASH_COLOUR = [1, 0.55, 0.1], HEAL_COLOUR = [0.25, 1, 0.4], STAR_COLOUR = [1, 0.85, 0.15];
const TRAIL_DOTS = 6, TRAIL_SPACING = 1.2;                  // dots, ticks of flight between two
const MOTES = 16, STARS = 3, EMBERS = 9;
const BLAST_ORB = 1.3;    // metres across
const HAND = { ahead: 0.75, height: 1.35 }, FIST = { ahead: 0.4, height: 1.35 };     // metres from the feet
const BOOST_FLAMES = 0.6, DRINK_FLAMES = 0.45, SMASH_FLAMES = 0.55;                // of the full strength
const ON_A_BODY = new Set(['hit', 'blocked', 'perfect', 'launched', 'guardBroken', 'ko', 'replied', 'blasted', 'throwBroke']);
const FLOURISHES = new Set(['replied', 'overtime', 'clash', 'vanished', 'throwBroke', 'blasted']);    // left out with reduced motion

// dots back along the way a thing came
function drawTrail(glows, pos, vel, colour, metres, count) {
  for (let k = 1; k <= count; k++) {
    const left = 1 - k / (TRAIL_DOTS + 1), back = k * TRAIL_SPACING;
    glows.add(pos.x - vel.x * back, pos.y - vel.y * back, pos.z - vel.z * back, colour, metres * left, left * 0.7);
  }
}

// one with a shape of its own gets only a faint glow, which still says whose it is
function drawShot(glows, { name, pos, vel, age }, colour, hasShape) {
  const metres = findShot(name).radius * 3.4;
  glows.add(pos.x, pos.y, pos.z, colour, metres, hasShape ? 0.3 : 1);
  // no longer than it has flown
  drawTrail(glows, pos, vel, colour, metres * 0.8, Math.min(TRAIL_DOTS, Math.floor(age / TRAIL_SPACING)));
}

// a wide faint glow with motes rising round the body, smaller round one who has shrunk
function drawAura(glows, { pos, boost }, colour, time) {
  const size = Math.min(1, boost?.size ?? 1);
  glows.add(pos.x, pos.y + size, pos.z, colour, 2.8 * size, 0.4);
  for (let k = 0; k < MOTES; k++) {
    const rise = (time * 1.6 + k * 23) % 100 / 100, angle = k * 2.4 + time * 0.04;
    const out = 0.65 * size;
    glows.add(pos.x + Math.cos(angle) * out, pos.y + rise * 2.3 * size, pos.z + Math.sin(angle) * out, colour, (0.4 - rise * 0.25) * size, 1 - rise);
  }
}

// what rises from one whose health drains away
function drawEmbers(glows, { pos }, colour, time) {
  for (let k = 0; k < EMBERS; k++) {
    const rise = (time * 2.2 + k * 37) % 100 / 100, angle = k * 2.4;
    glows.add(pos.x + Math.cos(angle) * 0.35, pos.y + 0.4 + rise * 1.7, pos.z + Math.sin(angle) * 0.35, colour, 0.34 - rise * 0.18, 1 - rise * 0.7);
  }
}

// an orb that grows while it is held in front of the body
function drawGathering(glows, { pos, yaw, boost }, place, colour, metres) {
  const ahead = aheadOf(yaw), size = boost?.size ?? 1;    // lower on one who has shrunk
  glows.add(pos.x + ahead.x * place.ahead, pos.y + place.height * size, pos.z + ahead.z * place.ahead, colour, metres, 0.95);
}

function drawStars(glows, { pos, boost }, colour, time) {
  const height = 1.95 * (boost?.size ?? 1);
  for (let k = 0; k < STARS; k++) {
    const angle = time * 0.12 + k * Math.PI * 2 / STARS;
    glows.add(pos.x + Math.cos(angle) * 0.4, pos.y + height, pos.z + Math.sin(angle) * 0.4, STAR_COLOUR, 0.22, 1);
  }
}

const share = (ticks, full) => Math.min(1, ticks / full);

// what each state glows with: (glows, fighter, colour of its side, time in ticks)
const STATE_GLOWS = Object.freeze({
  charge: drawAura,
  drink: (glows, fighter, colour, time) => drawAura(glows, fighter, HEAL_COLOUR, time),
  shotAim: (glows, fighter, colour) => drawGathering(glows, fighter, HAND, colour, 0.5),
  shotCharge: (glows, fighter, colour) => drawGathering(glows, fighter, HAND, colour, 0.6 + 1.6 * share(fighter.stateTicks, BIG_CHARGE_TICKS)),
  smashCharge: (glows, fighter) => drawGathering(glows, fighter, FIST, SMASH_COLOUR, 0.5 + share(fighter.stateTicks, SMASH_CHARGE_TICKS)),
  chase: (glows, { pos, vel }, colour) => drawTrail(glows, { x: pos.x, y: pos.y + 1, z: pos.z }, vel, colour, 0.6, TRAIL_DOTS),
  stunned: drawStars,
  dazed: drawStars,
  // the orb of a point-blank blast, in the hands while it comes
  attack: (glows, fighter, colour) => {
    if (fighter.attack?.name === 'blast') drawGathering(glows, fighter, HAND, colour, BLAST_ORB);
  },
});

// a see-through cap held out in front of a blocking body
function createShield() {
  const shape = new THREE.SphereGeometry(0.85, 20, 12, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.2, Math.PI * 0.6);
  const material = new THREE.MeshBasicMaterial({ color: '#8fd0ff', opacity: 0.3, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(shape, material);

  function follow({ state, pos, yaw }) {
    mesh.visible = Boolean(STATES[state].blocks);
    mesh.position.set(pos.x, pos.y + 1.05, pos.z);
    mesh.rotation.y = yaw;
  }

  function dispose() {
    shape.dispose();
    material.dispose();
  }
  return { mesh, follow, dispose };
}

// the flames of each state: (fighter, colour of its side) to their colour and strength
const STATE_FLAMES = Object.freeze({
  charge: (fighter, colour) => [colour, 1],
  drink: () => [HEAL_COLOUR, DRINK_FLAMES],
  smashCharge: fighter => [SMASH_COLOUR, SMASH_FLAMES * share(fighter.stateTicks, SMASH_CHARGE_TICKS)],
});

// cover: how the arena's rocks look; abilities: the views of the fighters' moves; dust: the colour of
// what the arena's ground throws up; count: how many fighters there are
export function createEffects(cover, abilities = createAbilityViews(), { dust, count = 2 } = {}) {
  const glows = createGlows(), sparks = createSparks(), rocks = createRockViews(cover);
  const quads = createBillboards(), trails = createTrails(count);
  const impacts = createImpacts({ dust }), wake = createWake(impacts);
  const shields = Array.from({ length: count }, createShield);
  const object = new THREE.Group(), flats = new THREE.Group();
  flats.add(quads.object, trails.object);
  object.add(rocks.object, ...shields.map(shield => shield.mesh), abilities.object, glows.object, flats);
  const spot = new THREE.Vector3(), towardsEye = new THREE.Vector3();

  // what happens on a body is moved to the near side of it, where the camera sees it
  function burstFor(cue, eye) {
    if (!cue.pos) return;    // how the match ended happens nowhere in particular
    spot.copy(cue.pos);
    if (ON_A_BODY.has(cue.type)) spot.addScaledVector(towardsEye.copy(eye).sub(spot).normalize(), BODY_RADIUS + 0.15);
    // an arena's cover may burst in its own colours
    const style = (cue.type === 'rockBroken' && cover.burst) || pickBurst(cue);
    if (style) sparks.burstAt(spot, style);
    impacts.react(cue, spot);
  }

  function startAfresh() {
    sparks.clear();
    rocks.clear();
    impacts.clear();
    trails.clear();
  }

  function react(cue, match, eye, still) {
    if (still && FLOURISHES.has(cue.type)) return;
    if (cue.type === 'newMatch') {
      startAfresh();
      return;
    }
    if (cue.type === 'rockBroken') {
      const rock = match.arena.rocks[cue.rock];
      rocks.burst(rock);
      impacts.shatter(rock);
    }
    burstFor(cue, eye);
    // where the one who replied got away from
    if (cue.from) burstFor({ ...cue, pos: { x: cue.from.x, y: cue.from.y + 1, z: cue.from.z } }, eye);
  }

  // the flames of what they are doing, and of a power-up on top of that
  function showFlames(fighter, sideColour, eye, time, still) {
    const [colour, strength] = STATE_FLAMES[fighter.state]?.(fighter, sideColour) ?? [null, 0];
    if (colour) drawAuraFlames(quads, fighter, colour, strength, eye, time, still);
    if (fighter.boost) drawAuraFlames(quads, fighter, findLook(fighter.boost.key).glow, BOOST_FLAMES, eye, time, still);
  }

  // overtime steams where another power-up burns
  function showPower(fighter, sideColour, eye, time, still) {
    if (isInOvertime(fighter)) {
      drawSteam(quads, fighter, time, still);
      return;
    }
    if (fighter.boost) drawAura(glows, fighter, findLook(fighter.boost.key).glow, time);
    showFlames(fighter, sideColour, eye, time, still);
  }

  function showFighter(fighter, i, { time, ticks, eye, still, colours }) {
    STATE_GLOWS[fighter.state]?.(glows, fighter, colours[i], time);
    if (fighter.burn) drawEmbers(glows, fighter, findLook(fighter.burn.key).burnColour, time);
    showPower(fighter, colours[i], eye, time, still);
    drawShoveRing(quads, fighter, still);
    wake.stir(fighter, time, ticks, still);
    trails.follow(i, fighter, colours[i], ticks, eye);
    shields[i].follow(fighter);
  }

  // ticks: sim ticks since the last drawing; time: all of them so far; camera: already in its place;
  // heads: where each fighter's head is; still: reduced motion is asked for; sides: 0 for each fighter on the
  // player's side, 1 for one on the other
  function show({ match, cues, ticks, time, camera, heads, still, sides = [0, 1] }) {
    const colours = sides.map(side => SIDE_COLOURS[side]);
    cues.forEach(cue => react(cue, match, camera.position, still));
    glows.begin();
    quads.begin(still ? 0 : time / 60);
    match.shots.forEach(shot => drawShot(glows, shot, colours[shot.owner], abilities.shapes.has(shot.name)));
    const fighters = match.fighters.map(fighter => restAfterResult(fighter, match.result));
    const scene = { time, ticks, eye: camera.position, still, colours };
    fighters.forEach((fighter, i) => showFighter(fighter, i, scene));
    if (match.clash) drawClash(glows, match.clash, fighters, time, still, colours);
    abilities.show({ match, fighters, heads, glows, camera, time, still });
    sparks.draw(glows, ticks);
    impacts.draw(quads, ticks);
    glows.end();
    quads.end();
    rocks.show(match.arena.rocks, camera.position, match.fighters, ticks);
  }

  function dispose() {
    object.removeFromParent();
    [glows, quads, trails, rocks, abilities, ...shields].forEach(owned => owned.dispose());
  }
  return { object, show, dispose };
}
