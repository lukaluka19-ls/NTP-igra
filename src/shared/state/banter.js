// Which two lines the fighters trade before a match. The lines themselves are in shared/config/rivalries.js.

import { RIVALRIES, TAUNTS } from '../config/rivalries.js';

const NAMES = Object.keys(RIVALRIES).map(pair => [pair, ...pair.split(' vs ')]);

// keys: the fighters, left and right. choose(list) picks one entry.
// Returns [{ side, text, clip }] in speaking order; clip is the name a recording would have.
export function banterOf(keys, choose) {
  const rivals = NAMES.find(([, a, b]) => keys.includes(a) && keys.includes(b) && keys[0] !== keys[1]);
  return rivals ? rivalTalk(keys, rivals, choose) : plainTalk(keys, choose);
}

function rivalTalk(keys, [pair, first], choose) {
  const talks = RIVALRIES[pair], talk = choose(talks), side = keys.indexOf(first);
  const clip = `${pair.replaceAll(' ', '_')}_${talks.indexOf(talk) + 1}`;
  return talk.map((text, i) => ({ side: i ? 1 - side : side, text, clip: clip + 'ab'[i] }));
}

function plainTalk([left, right], choose) {
  if (!TAUNTS[left] || !TAUNTS[right]) return [];
  return [{ side: 0, text: choose(TAUNTS[left].opens), clip: left + '_opens' }, { side: 1, text: choose(TAUNTS[right].answers), clip: right + '_answers' }];
}
