// What the 3D fight sounds like: the shared sounds and voices, one entry for each cue.

import { sfx } from '../../shared/engine/soundHandler.js';
import { sayNext, voice, voiceWins } from '../../shared/engine/voiceHandler.js';
import { findLook } from '../abilities/looks.js';
import { isBigShot } from '../sim/shots.js';

// states that are heard as they begin
const BEGUN = Object.freeze({
  attack: 'whoosh', smash: 'bigwhoosh', smashCharge: 'lock', chase: 'bigwhoosh', dash: 'whoosh',
  block: 'jump', charge: 'lock', shotAim: 'tick', shotCharge: 'lock', drink: 'slurp', down: 'thud', throw: 'whoosh',
});

const playLook = ({ type, ability }) => {
  const sound = findLook(ability).sounds?.[type];
  if (sound) sfx(sound);
};

function playCheer({ ability }) {
  const { cheer } = findLook(ability);
  if (cheer) voice(`${ability}_cheer`, cheer.voice, cheer.rate, cheer.pitch);
}

// call: the texts of the signature or super, for its shout
function shout({ key }, call) {
  voice(`${key}_special`, call.voice, call.voiceRate || 0.95, call.voicePitch || 0.6);
  sfx('bigwhoosh');
}

function playBegun(cue, character, calls) {
  const { state, ability } = cue;
  if (BEGUN[state]) sfx(BEGUN[state]);
  if (state === 'drink') voice(`${character.key}_heal`, 'Chorba!', 0.9, 0.5);
  if (!ability || (state !== 'signature' && state !== 'super')) return;
  shout(character, calls[state]);
  playLook(cue);
}

// the announcer's word on how it ended, as in the 2D game
function playResult({ by, perfect }) {
  if (by === 'time') voice('time', 'Time', 0.8, 0.2);
  else if (perfect) voice('perfect', 'Perfect');
  else voice('ko', 'K O');
}

// the character, and the calls of their moves, are of the one the cue is about, where it is about one
const PLAYERS = Object.freeze({
  began: playBegun,
  charging: () => sfx('bigwhoosh'),
  healed: () => sfx('heal'),
  hit: () => sfx('hit'),
  blocked: () => sfx('block'),
  perfect: () => sfx('clank'),
  launched: () => sfx('heavy'),
  guardBroken: () => sfx('shatter'),
  ko: () => sfx('ko'),
  over: playResult,
  shoved: () => { sfx('bigwhoosh'); voice('personal_space', 'Personal space!', 1, 0.5); },
  replied: () => { sfx('clank'); voice('reply_all', 'Reply all!', 1, 0.7); },
  vanished: () => { sfx('whoosh'); sfx('tick'); },
  blasted: () => sfx('blast'),
  grabbed: () => sfx('lock'),
  throwBroke: () => sfx('clank'),
  crashed: ({ isSlam }) => { if (isSlam) sfx('crash'); },
  overtime: () => { sfx('heal'); voice('overtime', 'Overtime!', 0.95, 0.4); },
  clash: () => { sfx('lock'); sfx('blast'); },
  clashWon: () => sfx('heavy'),
  clashTied: () => sfx('crash'),
  powerUp: playLook,
  kicked: playLook,
  cheer: playCheer,
  trapSet: playLook,
  trapSprung: playLook,
  butted: playLook,
  leapt: playLook,
  swung: playLook,
  sniffed: playLook,
  swallowed: playLook,
  seized: playLook,
  pressed: playLook,
  rodDown: playLook,
  rodSpun: playLook,
  slammed: playLook,
  juggled: playLook,
  arrived: playLook,
  galloped: playLook,
  squeezed: playLook,
  typed: playLook,
  dropped: playLook,
  splatted: playLook,
  stomped: playLook,
  windowShut: playLook,
  windowMissed: playLook,
  tokensRained: playLook,
  thumped: playLook,
  poured: playLook,
  heaved: playLook,
  doomTick: () => sfx('tick'),
  overdose: () => sfx('heavy'),
  shot: ({ name }) => sfx(isBigShot(name) ? 'blast' : 'whoosh'),
  punted: () => sfx('kickball'),
  bounced: () => sfx('step'),
  fizzle: ({ name }) => sfx(isBigShot(name) ? 'crash' : 'thud'),
  rockBroken: () => sfx('crash'),
});

// the announcer's word, as announcer.js has it
export const speakLine = ({ voice: key, words }) => voice(key, words, 0.85, 0.2);

const LINE_LANGUAGE = 'sr-RS';
const PITCHES = Object.freeze([0.75, 0.35]);    // so that the two computer voices differ, as on the VS screen

// a line of the entrance, as shared/config/rivalries.js has it
export const speakTaunt = ({ clip, text, side }) => voice(clip, text, 1.05, PITCHES[side], LINE_LANGUAGE);

// the winner's line, after the announcer has named them
export const speakWinLine = ({ text, side }) => sayNext(text, 1.05, PITCHES[side], LINE_LANGUAGE);

// with the end screen; a draw has been told by the word on how it ended
export function announceWinner(winner) {
  if (winner) voiceWins(winner);
}

// the same for a side of several
export function announceTeam(isOwn) {
  if (isOwn) voice('team_wins', 'Your team wins', 0.85, 0.2);
  else voice('team_loses', 'Your team loses', 0.85, 0.2);
}

export const playRetarget = () => sfx('tick');

// characters, calls ({ signature, super }): in the order of the match's fighters
export function playCues(cues, characters, calls) {
  cues.forEach(cue => PLAYERS[cue.type]?.(cue, characters[cue.fighter], calls[cue.fighter]));
}
