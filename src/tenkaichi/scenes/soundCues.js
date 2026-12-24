// What the 3D fight sounds like: the 2D game's sounds and voices, one entry for each cue.

import { sfx } from '../../engine/soundHandler.js';
import { voice } from '../../engine/voiceHandler.js';

// states that are heard as they begin
const BEGUN = Object.freeze({
  attack: 'whoosh', smash: 'bigwhoosh', smashCharge: 'lock', chase: 'bigwhoosh', dash: 'whoosh',
  block: 'jump', charge: 'lock', shotAim: 'tick', shotCharge: 'lock', drink: 'slurp', down: 'thud',
});

function playBegun({ state }, character) {
  if (BEGUN[state]) sfx(BEGUN[state]);
  if (state === 'drink') voice(`${character.key}_heal`, 'Chorba!', 0.9, 0.5);
}

function playKnockOut() {
  sfx('ko');
  voice('ko', 'K O!');
}

const isBig = ({ name }) => name === 'bigShot';

// the character is the one the cue is about, where it is about one
const PLAYERS = Object.freeze({
  began: playBegun,
  charging: () => sfx('bigwhoosh'),
  healed: () => sfx('heal'),
  hit: () => sfx('hit'),
  blocked: () => sfx('block'),
  perfect: () => sfx('clank'),
  launched: () => sfx('heavy'),
  guardBroken: () => sfx('shatter'),
  ko: playKnockOut,
  shot: cue => sfx(isBig(cue) ? 'blast' : 'whoosh'),
  fizzle: cue => sfx(isBig(cue) ? 'crash' : 'thud'),
  rockBroken: () => sfx('crash'),
});

// characters: in the order of the match's fighters
export function playCues(cues, characters) {
  cues.forEach(cue => PLAYERS[cue.type]?.(cue, characters[cue.fighter]));
}
