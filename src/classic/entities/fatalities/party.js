// Fatality: Kumara phones Thailand, and 30 friends come running from both sides and jump on the loser,
// one dogpile that splats him flat.

import { TAU } from '../../../shared/constants/screen.js';
import { GROUND } from '../../constants/stage.js';
import { POSES } from '../../constants/poses.js';
import { ctx } from '../../../shared/utils/context.js';
import { G } from '../../state/gameState.js';
import { sfx } from '../../../shared/engine/soundHandler.js';
import { voice } from '../../../shared/engine/voiceHandler.js';
import { posed } from '../fighters/fighterAnimation.js';
import { registerFatality } from './registry.js';
import { popText, puffDust, ring } from '../effects/particles.js';

const CROWD = 30, CALL = 10, RUSH = 55, LEAP = 20, STAGGER = 2;
// the pile: how many lie in each layer, bottom first, and how far apart
const LAYERS = [9, 8, 6, 4, 3], SPACING = 30, LAYER_HEIGHT = 30;
const FIRST_LANDING = RUSH + 28 + LEAP, LAST_LANDING = FIRST_LANDING + (CROWD - 1) * STAGGER;

const SKINS = ['#e3b78f', '#d4a373', '#c68b59', '#eac39b', '#b9825a'];
const HAIR = ['#141010', '#24170f', '#0b0b0b', '#3a2416'];
const CLOTHES = ['#ff4f9a', '#ffd23f', '#22c1c3', '#8bc34a', '#ff7a1a', '#9c27b0', '#e53935', '#ffffff', '#3f51b5'];
const STYLES = ['long', 'bob', 'bun', 'short', 'ponytail'];

const pick = (list, i, step) => list[(i * step) % list.length];

function placeInPile(i) {
  let layer = 0, index = i;
  while (index >= LAYERS[layer]) index -= LAYERS[layer++];
  return { offset: (index - (LAYERS[layer] - 1) / 2) * SPACING + (layer % 2) * 12, height: 14 + layer * LAYER_HEIGHT };
}

function makePerson(i, loser) {
  const side = i % 2 ? 1 : -1, slot = placeInPile(i);
  return {
    side, slot,
    startX: loser.x + side * (720 + ((i * 53) % 320)),
    launchX: loser.x + side * (190 + ((i * 29) % 70)),
    launch: RUSH + 28 + i * STAGGER - LEAP,
    lie: (i % 3 === 0 ? -1 : 1) * (Math.PI / 2 + (((i * 7) % 5) - 2) * 0.12),
    skin: pick(SKINS, i, 3), hair: pick(HAIR, i, 1), cloth: pick(CLOTHES, i, 4), style: pick(STYLES, i, 2),
    skirt: i % 2 === 0, garland: i % 3 === 1, size: 1 + ((i * 11) % 5) * 0.04,
  };
}

function splat(fatality, loser) {
  loser.squashT = 0.08;
  loser.ko = true;
  Object.assign(G, { shake: 36, flash: 0.5, flashColor: '#fff', hitstop: 8 });
  sfx('crash');
  sfx('heavy');
  puffDust(30, loser.x, 260);
  for (let i = 0; i < 3; i++) ring([loser.x, GROUND - 10], 30, 10 + i * 6, 26, '#fff2b0');
  popText(loser.x, GROUND - 330, 'SPLAT!', 64, 'red', 80);
}

function partyFatality(fatality, facing) {
  const { t, w: kumara, l: loser } = fatality;
  if (t === CALL) {
    voice(kumara.char.key + '_fatality', 'Hello, Bangkok? Send everybody.', 0.8, 0.3);
    popText(kumara.x, GROUND - 400, 'CALLING BANGKOK...', 44, 'gold', 80);
    sfx('bell');
  }
  if (t === RUSH) {
    fatality.obj = { t, crowd: Array.from({ length: CROWD }, (_, i) => makePerson(i, loser)), loserX: loser.x };
    popText(loser.x, GROUND - 420, '30 FRIENDS FROM THAILAND!', 40, 'gold', 90);
  }
  if (fatality.obj) fatality.obj.t = t;
  if (t > RUSH && t < FIRST_LANDING && t % 6 === 0) sfx('step');
  if (t === FIRST_LANDING) splat(fatality, loser);
  if (t > FIRST_LANDING && t <= LAST_LANDING && t % 4 === 0) { sfx('thud'); G.shake = Math.max(G.shake, 10); }
  kumara.facing = facing;
}

// ---------- drawing ----------
function drawHairBack(p) {
  if (p.style !== 'long' && p.style !== 'ponytail') return;
  ctx.fillStyle = p.hair;
  if (p.style === 'long') ctx.fillRect(-15, -118, 30, 40);
  else {
    ctx.beginPath();
    ctx.ellipse(-16, -100, 7, 18, 0.4, 0, TAU);
    ctx.fill();
  }
}

function drawHead(p) {
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.arc(0, -112, 15, 0, TAU);
  ctx.fill();
  ctx.fillStyle = p.hair;
  ctx.beginPath();
  ctx.arc(0, -114, 16, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();
  if (p.style === 'bob') {
    ctx.fillRect(-16, -118, 6, 18);
    ctx.fillRect(10, -118, 6, 18);
  }
  if (p.style === 'bun') {
    ctx.beginPath();
    ctx.arc(-2, -132, 8, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#1b1b1b';
  ctx.fillRect(4, -115, 3, 3);
  ctx.fillStyle = '#c2185b';
  ctx.fillRect(5, -104, 6, 2);
}

function drawLimb(color, width, from, to) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(...from);
  ctx.lineTo(...to);
  ctx.stroke();
}

// standing on the floor at the origin, facing right; swing runs the arms and legs
function drawPerson(p, swing, cheer) {
  ctx.lineCap = 'round';
  drawHairBack(p);
  drawLimb(p.skin, 9, [-4, -50], [-4 - swing * 16, -2]);
  drawLimb(p.skin, 9, [4, -50], [4 + swing * 16, -2]);
  ctx.fillStyle = p.cloth;
  ctx.beginPath();
  ctx.moveTo(-13, -96);
  ctx.lineTo(13, -96);
  ctx.lineTo(p.skirt ? 20 : 13, p.skirt ? -36 : -48);
  ctx.lineTo(p.skirt ? -20 : -13, p.skirt ? -36 : -48);
  ctx.closePath();
  ctx.fill();
  if (p.garland) {
    ctx.fillStyle = '#ffeb3b';
    for (let a = 0.3; a < Math.PI - 0.2; a += 0.45) {
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 12, -96 + Math.sin(a) * 9, 3.5, 0, TAU);
      ctx.fill();
    }
  }
  const arm = cheer ? -60 : 30;
  drawLimb(p.skin, 7, [-10, -92], [-18 + swing * 10, -92 + arm + swing * 6]);
  drawLimb(p.skin, 7, [10, -92], [18 - swing * 10, -92 + arm - swing * 6]);
  drawHead(p);
}

// where one of them is: running in, in the air, or lying on the pile
function placePerson(p, t, loserX) {
  const pile = [loserX + p.slot.offset, GROUND - p.slot.height];
  if (t < p.launch) {
    const run = Math.max(0, (t - RUSH) / Math.max(1, p.launch - RUSH));
    return { x: p.startX + (p.launchX - p.startX) * run, y: GROUND, rot: 0, facing: -p.side, swing: Math.sin(t * 0.7 + p.size * 9), cheer: false };
  }
  if (t < p.launch + LEAP) {
    const k = (t - p.launch) / LEAP;
    return {
      x: p.launchX + (pile[0] - p.launchX) * k, y: GROUND + (pile[1] - GROUND) * k - Math.sin(k * Math.PI) * 170,
      rot: p.lie * k * -p.side, facing: -p.side, swing: 0.8, cheer: true,
    };
  }
  const wiggle = Math.sin(t * 0.5 + p.size * 20);
  return { x: pile[0], y: pile[1] + wiggle * 2, rot: p.lie * -p.side, facing: -p.side, swing: wiggle, cheer: true };
}

function drawParty(party) {
  const people = party.crowd.map(p => ({ p, at: placePerson(p, party.t, party.loserX) }));
  // the ones still running are drawn behind the pile, the pile bottom layer first
  people.sort((a, b) => (a.at.rot !== 0) - (b.at.rot !== 0) || a.p.slot.height - b.p.slot.height);
  for (const { p, at } of people) {
    ctx.save();
    ctx.translate(at.x, at.y);
    if (at.rot) {
      ctx.translate(0, -60);
      ctx.rotate(at.rot);
      ctx.translate(0, 60);
    }
    ctx.scale(at.facing * p.size * 1.25, p.size * 1.25);
    drawPerson(p, at.swing, at.cheer);
    ctx.restore();
  }
}

function partyPose({ t }) {
  if (t < CALL) return POSES.idle;
  if (t < RUSH) return posed('idle', { fSh: 150, fEl: 160, tA: -4 });
  if (t < FIRST_LANDING) return POSES.point;
  return POSES.win;
}

registerFatality('party', {
  update: partyFatality,
  pose: partyPose,
  draw: drawParty,
  holdsPose: true,
  announceAt: LAST_LANDING + 30,
  length: LAST_LANDING + 190,
});
