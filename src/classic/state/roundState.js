// How a round ends.

import { MAX_HP } from '../constants/fighter.js';
import { sfx } from '../../shared/engine/soundHandler.js';
import { voice } from '../../shared/engine/voiceHandler.js';
import { G } from './gameState.js';

function announceKnockout(winnerIndex) {
  G.slowmo = 70;
  const perfect = winnerIndex >= 0 && G.fighters[winnerIndex].hp >= MAX_HP;
  G.banner = { text: 'K.O.', sub: perfect ? 'PERFECT' : null, t: 0, big: true };
  sfx('ko');
  if (perfect) voice('perfect', 'Perfect');
  else voice('ko', 'K O');
}

function announceFinished() {
  G.banner = { text: 'FINISHED!', t: 0, big: true, style: 'red' };
  sfx('stinger');
}

function announceTimeUp(winnerIndex) {
  G.banner = { text: winnerIndex < 0 ? 'DRAW' : 'TIME!', t: 0, big: true };
  voice('time', 'Time', 0.8, 0.2);
}

export function roundOver(winnerIndex, loserIndex, how) {
  Object.assign(G, { phase: 'ko', phaseT: 0, winner: winnerIndex, lastHow: how });
  if (winnerIndex >= 0) G.wins[winnerIndex]++;
  if (how === 'ko' || how === 'fatality') G.fighters[loserIndex].ko = true;
  if (how === 'ko') announceKnockout(winnerIndex);
  else if (how === 'finish') announceFinished();
  else if (how !== 'fatality') announceTimeUp(winnerIndex);
}

export function startFinishHim(attacker, defender) {
  defender.dizzyNext = true;
  Object.assign(G, { phase: 'finish', phaseT: 0, finishT: 600, finisher: attacker.idx, typed: '' });
  G.cpuType = attacker.cpu && Math.random() < 0.8;
  G.banner = { text: 'FINISH HIM!', t: 0, big: true, style: 'red' };
  sfx('stinger');
  voice('finish_him', 'Finish him!');
}
