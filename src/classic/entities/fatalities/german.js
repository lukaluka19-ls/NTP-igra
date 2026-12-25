// Fatality: Djox says one very long German word, and it lands on the opponent.

import { W } from '../../../shared/constants/screen.js';
import { GROUND } from '../../constants/stage.js';
import { POSES } from '../../constants/poses.js';
import { sfx } from '../../../shared/engine/soundHandler.js';
import { voice } from '../../../shared/engine/voiceHandler.js';
import { G } from '../../state/gameState.js';
import { clamp } from '../../../shared/utils/math.js';
import { popText, puffDust, bleed } from '../effects/particles.js';
import { mkText } from '../../../shared/utils/text.js';
import { registerFatality } from './registry.js';

const WORDS = ['VERSICHERUNG', 'HAFTPFLICHT', 'KRAFTFAHRZEUG'];    // bottom word first, so the stack reads top down
const SQUASHES = [0.7, 0.45, 0.2];        // how flat the opponent is after each word
const FIRST_DROP = 80, DROP_GAP = 30, LAST_DROP = FIRST_DROP + DROP_GAP * (WORDS.length - 1);

const restHeight = (loser, index) => GROUND - 235 * loser.squashT - 35 - index * 58;

function dropWord(fatality, index) {
  const x = clamp(fatality.l.x, G.cam - W / 2 + 230, G.cam + W / 2 - 230);
  fatality.obj.words.push({ text: WORDS[index], x, y: -80, speed: 6, landed: false });
}

function crush(loser, index) {
  const isLast = index === WORDS.length - 1;
  loser.squashT = SQUASHES[index];
  G.shake = 22;
  sfx('thud');
  puffDust(14, loser.x, 120);
  if (!isLast) return;
  loser.ko = true;
  G.hitstop = 8;
  sfx('crash');
  sfx('squish');
  bleed([loser.x, GROUND - 20], 25, 1);
  bleed([loser.x, GROUND - 20], 25, -1);
}

function fallWord(word, index, loser) {
  if (word.landed) {
    word.y = restHeight(loser, index);
    return;
  }
  word.speed += 2.2;
  word.y += word.speed;
  if (word.y < restHeight(loser, index)) return;
  word.landed = true;
  crush(loser, index);
}

function germanFatality(fatality) {
  const { t, w: speaker, l: loser } = fatality;
  fatality.obj = fatality.obj || { words: [] };
  if (t === 10) {
    popText(speaker.x, GROUND - 380, 'ACHTUNG!', 54, 'red');
    voice(speaker.char.key + '_fatality', 'Achtung! Kraftfahrzeughaftpflichtversicherung!', 0.95, 0.3, 'de-DE');
  }
  for (let index = 0; index < WORDS.length; index++) if (t === FIRST_DROP + index * DROP_GAP) dropWord(fatality, index);
  fatality.obj.words.forEach((word, index) => fallWord(word, index, loser));
}

registerFatality('german', {
  update: germanFatality,
  pose: fatality => fatality.t < LAST_DROP + 30 ? POSES.point : POSES.win,
  draw: ({ words }) => words.forEach(word => mkText(word.text, word.x, word.y, 58, 'gold')),
  announceAt: LAST_DROP + 80,
  length: LAST_DROP + 240,
});
