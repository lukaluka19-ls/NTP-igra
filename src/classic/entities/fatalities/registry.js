// Fatalities. Each file in this folder registers one.

import { POSES } from '../../constants/poses.js';
import { G } from '../../state/gameState.js';
import { sfx } from '../../../shared/engine/soundHandler.js';
import { voice } from '../../../shared/engine/voiceHandler.js';
import { signatureOf } from '../fighters/signatures/registry.js';
import { roundOver } from '../../state/roundState.js';
import { sparks, bleed } from '../effects/particles.js';

// { update(fatality, facing), pose(fatality),
//   rotation?(fatality), draw?(object) in stage space, drawScreen?(fatality) over everything,
//   holdsPose?, announceAt? and length? in frames }
const FATALITIES = {};
export function registerFatality(kind, fatality) { FATALITIES[kind] = fatality; }
export function matchProgress(typed, target) {
  for (let length = target.length; length > 0; length--) if (typed.endsWith(target.slice(0, length))) return length;
  return 0;
}

export function startFatality(winnerIndex) {
  const winner = G.fighters[winnerIndex], loser = G.fighters[1 - winnerIndex];
  G.phase = 'fatality';
  G.phaseT = 0;
  const kind = signatureOf(winner.char).fatality || 'launch';
  G.fat = { t: 0, wi: winnerIndex, w: winner, l: loser, kind, obj: null, hit: false };
  winner.setState('fat');
  Object.assign(winner, { vx: 0, attack: null, queue: null });
  loser.setState('victim');
  Object.assign(loser, { vx: 0, dizzyNext: false, attack: null });
  Object.assign(G, { projectiles: [], banner: null, darkT: 0.72 });
  sfx('fatal');
}

export function launchLoser(loser, vy, vx) {
  loser.setState('fall');
  Object.assign(loser, { vy, vx, spin: true, ko: true, juggles: 9 });
}

export function popHead(loser, facing) {
  const head = loser.toWorld(loser.sk.head);
  loser.headless = true;
  loser.ko = true;
  Object.assign(G, { shake: 30, flash: 0.8, flashColor: '#fff', hitstop: 8 });
  sfx('blast');
  sfx('squish');
  sparks(head, '#ffcc00', 60, 16);
  bleed(head, 25, facing);
  bleed(head, 25, -facing);
}

export function updateFatality() {
  const fatality = G.fat, t = ++fatality.t;
  const facing = fatality.l.x > fatality.w.x ? 1 : -1;
  fatality.w.facing = facing;
  const { update, announceAt = 150, length = 330 } = FATALITIES[fatality.kind];
  update(fatality, facing);
  if (t === announceAt) {
    G.banner = { text: 'FATALITY', t: 0, big: true, style: 'blood', stay: true };
    voice('fatality', 'Fatality', 0.6, 0.1);
    sfx('stinger');
  }
  if (t === length) roundOver(fatality.wi, 1 - fatality.wi, 'fatality');
}

export function fatalityPose() {
  return G.fat ? FATALITIES[G.fat.kind].pose(G.fat) : POSES.win;
}
export function drawFatalityProps() {
  const fatality = G.fat;
  if (!fatality || !fatality.obj) return;
  const { draw } = FATALITIES[fatality.kind];
  if (draw) draw(fatality.obj);
}
export function fatalityRotation() {
  const rotation = G.fat && FATALITIES[G.fat.kind].rotation;
  return rotation ? rotation(G.fat) : 0;
}
// true when the winner should not switch to the usual win pose
export function holdsFinalPose() { return Boolean(G.fat && FATALITIES[G.fat.kind].holdsPose); }
export function drawFatalityScreen() {
  const drawScreen = G.fat && FATALITIES[G.fat.kind].drawScreen;
  if (drawScreen) drawScreen(G.fat);
}
