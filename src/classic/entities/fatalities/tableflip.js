// Fatality: Rajs plays a round of foosball, then flips the table over onto the opponent.

import { GROUND, STAGE_W } from '../../constants/stage.js';
import { POSES } from '../../constants/poses.js';
import { rnd, clamp } from '../../../shared/utils/math.js';
import { G } from '../../state/gameState.js';
import { sfx } from '../../../shared/engine/soundHandler.js';
import { voice } from '../../../shared/engine/voiceHandler.js';
import { posed } from '../fighters/fighterAnimation.js';
import { registerFatality } from './registry.js';
import { popText, bleed, puffDust } from '../effects/particles.js';
import { drawFoosTable } from '../props/staticProps.js';

// the table turns over in an arc and lands one table width further on, upside down
const HALF_WIDTH = 130, HALF_HEIGHT = 100, ARC = 170, BEHIND = 200, SET_UP = 24, PLAY_END = 92, FLIP_FRAMES = 22;

function setUpTable(fatality, facing) {
  const x = fatality.l.x - facing * HALF_WIDTH * 2;
  fatality.obj = { x, facing, grow: 0, turn: 0, landed: false, bounce: 0 };
  fatality.standAt = clamp(x - facing * BEHIND, 60, STAGE_W - 60);
  voice(fatality.w.char.key + '_special', 'One more game?', 0.9, 0.5);
  popText(x, GROUND - 380, 'ONE MORE GAME?', 44, 'gold', 80);
  puffDust(20, x, 160);
  sfx('thud');
}

function playFoosball(fatality) {
  if (fatality.t % 6 === 0) { sfx('tick'); G.shake = Math.max(G.shake, 3); }
  if (fatality.t === 70) popText(fatality.obj.x, GROUND - 330, 'GOOOL!', 46, 'white', 50);
}

function land(fatality) {
  const table = fatality.obj, loser = fatality.l;
  Object.assign(table, { landed: true, bounce: 10 });
  fatality.hit = true;
  loser.squashT = 0.08;
  loser.ko = true;
  Object.assign(G, { shake: 36, flash: 0.6, flashColor: '#fff', hitstop: 8 });
  sfx('crash');
  sfx('heavy');
  sfx('squish');
  puffDust(34, loser.x, 220);
  bleed([loser.x, GROUND - 20], 26, 1);
  bleed([loser.x, GROUND - 20], 26, -1);
  for (let i = 0; i < 12; i++) G.effects.push({ type: 'plate', x: loser.x + rnd(-100, 100), y: GROUND - 60, vx: rnd(-8, 8), vy: rnd(-13, -4), rot: 0, vr: rnd(-0.4, 0.4), w: 8, h: 16, life: 100, max: 100, color: i % 2 ? '#d32f2f' : '#1565c0' });
  popText(loser.x, GROUND - 420, 'FOOSBALL KILLS!', 56, 'blood', 110);
}

function tableFlip(fatality, facing) {
  const { t, w: winner } = fatality;
  if (t === 1) setUpTable(fatality, facing);
  const table = fatality.obj;
  table.grow = Math.min(1, t / SET_UP);
  if (t < SET_UP) winner.x += (fatality.standAt - winner.x) * 0.25;
  if (t >= SET_UP && t < PLAY_END) playFoosball(fatality);
  if (t === PLAY_END) {
    popText(winner.x, GROUND - 400, 'TABLE FLIP!', 56, 'red', 80);
    sfx('bigwhoosh');
  }
  if (t > PLAY_END && !table.landed) {
    table.turn = Math.min(1, ((t - PLAY_END) / FLIP_FRAMES) ** 1.6);
    if (table.turn === 1) land(fatality);
  }
  if (table.bounce > 0) table.bounce--;
}

// turned about its middle, which travels in an arc; the prop is drawn from the floor under it
function drawTable(table) {
  const angle = table.facing * Math.PI * table.turn;
  const middleX = table.x + table.facing * HALF_WIDTH * 2 * table.turn;
  const middleY = GROUND - HALF_HEIGHT * table.grow - Math.sin(Math.PI * table.turn) * ARC - Math.sin(table.bounce / 10 * Math.PI) * 10;
  const down = HALF_HEIGHT * table.grow;
  drawFoosTable(middleX - Math.sin(angle) * down, middleY + Math.cos(angle) * down, angle, table.grow, table.facing);
}

registerFatality('tableflip', {
  update: tableFlip,
  pose(fatality) {
    if (fatality.t < PLAY_END) return POSES.foos;
    if (!fatality.hit) return POSES.throwOver;
    return posed('win', { bob: -Math.abs(Math.sin(G.frame * 0.12)) * 8 });
  },
  draw: drawTable,
  announceAt: 170,
  length: 340,
});
