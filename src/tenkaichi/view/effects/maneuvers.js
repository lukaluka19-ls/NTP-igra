// What the shove, overtime and the clash put on screen, filled anew for each drawing: a ring round the
// one who shoves, steam off one in overtime and the two shots pushing against each other. With
// reduced motion each holds still.

import { SHAPES } from './billboards.js';
import { readClash } from '../hud/hudReadouts.js';
import { SHOVE } from '../../sim/tuning.js';

const RING_TICKS = 16;          // how long the ring of a shove is seen
const RING_FROM = 1, RING_HEIGHT = 1;
const RING_COLOUR = Object.freeze([0.55, 1, 0.75]);
const RING_BAND = 0.22;

const STEAM = Object.freeze([0.93, 0.95, 1]);
const PUFFS = 9, PUFF_TICKS = 50;

const BEADS = 14;               // of one beam
const PUSH = 0.4;               // of the way from the middle to a fighter that the meeting point can go
const CHEST = 1.2;

export function drawShoveRing(quads, fighter, still) {
  const { state, attack, pos } = fighter;
  if (state !== 'shove' || !attack) return;
  const age = attack.tick - SHOVE.startup;
  if (age < 0 || age >= RING_TICKS) return;
  const share = still ? 1 : Math.min(1, age / (RING_TICKS / 2));
  const across = 2 * (RING_FROM + (SHOVE.reach + 0.5 - RING_FROM) * share);
  const opacity = still ? 0.8 : 1 - age / RING_TICKS;
  quads.add(SHAPES.groundRing, pos.x, pos.y + RING_HEIGHT, pos.z, across, across, RING_COLOUR, opacity, 0, RING_BAND);
}

export function drawSteam(quads, { pos }, time, still) {
  const clock = still ? 0 : time;
  for (let k = 0; k < PUFFS; k++) {
    const rise = (clock + k * PUFF_TICKS / PUFFS) % PUFF_TICKS / PUFF_TICKS;
    const angle = k * 2.4, out = 0.35 + rise * 0.35, size = 0.35 + rise * 0.6;
    quads.add(SHAPES.puff, pos.x + Math.cos(angle) * out, pos.y + 0.8 + rise * 1.5, pos.z + Math.sin(angle) * out,
      size, size, STEAM, 0.55 * (1 - rise), angle, k / PUFFS);
  }
}

// the point where the two shots meet, driven towards the one who is behind
function findContact(clash, fighters, still) {
  const { pos } = clash;
  const { lean } = readClash(clash, false, clash.between[0]);
  const loser = fighters[clash.between[lean > 0 ? 1 : 0]].pos;
  const share = still ? 0 : Math.abs(lean) * PUSH;
  return {
    x: pos.x + (loser.x - pos.x) * share,
    y: pos.y + (loser.y + CHEST - pos.y) * share,
    z: pos.z + (loser.z - pos.z) * share,
  };
}

function drawBeam(glows, { pos }, contact, colour, pulse) {
  const from = { x: pos.x, y: pos.y + CHEST, z: pos.z };
  for (let k = 1; k <= BEADS; k++) {
    const share = k / BEADS;
    const size = 0.5 + 0.5 * share + (k % 2 === pulse ? 0.15 : 0);
    glows.add(from.x + (contact.x - from.x) * share, from.y + (contact.y - from.y) * share,
      from.z + (contact.z - from.z) * share, colour, size, 0.8);
  }
}

// colours: of the side of each fighter
export function drawClash(glows, clash, fighters, time, still, colours = [[0.15, 0.5, 1], [1, 0.3, 0.08]]) {
  const contact = findContact(clash, fighters, still);
  const pulse = still ? 0 : Math.floor(time / 6) % 2;
  clash.between.forEach(i => drawBeam(glows, fighters[i], contact, colours[i], pulse));
  glows.add(contact.x, contact.y, contact.z, [1, 1, 1], 2.4 + pulse * 0.3, 1);
}
