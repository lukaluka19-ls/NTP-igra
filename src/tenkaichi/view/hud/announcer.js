// What the announcer makes of the fight: a line across the middle of the screen, and for most of
// them a word to be spoken (see scenes/soundCues.js). Read from the match and its cues only.

import { isOut, listTeams } from '../../sim/teams.js';
import { MATCH_TICKS, MAX_HEALTH } from '../../sim/tuning.js';

const SECOND = 60;
const LINE_TICKS = 90;
const DANGER_HEALTH = MAX_HEALTH / 4;
const CLOSING_TICKS = 30 * SECOND;
const GREAT_HITS = 6, BRUTAL_HITS = 10;
const SHOUT_QUIET = 2 * SECOND;    // after the call of a move, so that the announcer does not cut it short
const COUNTER_GAP = 3 * SECOND;    // between two calls of a counter, which come often

// voice: the key of a recording (shared/config/voices.js), words: what is spoken without one; a line without
// words is only shown
const line = (text, voice = null, words = null) => Object.freeze({ text, voice, words });

export const LINES = Object.freeze({
  fight: line('FIGHT!', 'fight', 'Fight!'),
  firstHit: line('FIRST HIT!', 'first_hit', 'First hit'),
  counter: line('COUNTER!', 'counter', 'Counter'),
  perfect: line('PERFECT BLOCK!'),
  guardBroken: line('GUARD BREAK!', 'guard_break', 'Guard break'),
  clash: line('CLASH!', 'clash', 'Clash'),
  down: line('ONE DOWN!', 'one_down', 'One down'),
  danger: line('LAST CHANCE!', 'danger', 'Danger'),
  closing: line('30 SECONDS', 'thirty_seconds', 'Thirty seconds'),
  great: line('GREAT COMBO!', 'great_combo', 'Great combo'),
  brutal: line('BRUTAL!', 'brutal_combo', 'Brutal'),
});

const isShout = ({ type, state }) => type === 'began' && (state === 'signature' || state === 'super');

function praise(hits) {
  if (hits >= BRUTAL_HITS) return LINES.brutal;
  return hits >= GREAT_HITS ? LINES.great : null;
}

export function createAnnouncer() {
  let match = null, age = LINE_TICKS, quiet = 0, counterWait = 0;
  let hasStarted = false, hasHit = false, wasClosing = false, inDanger = [], combos = [];    // by fighter
  const shown = { line: null, age: 0, left: 0 }, result = { shown: null, spoken: null };

  function startAfresh(next) {
    match = next;
    age = LINE_TICKS;
    quiet = 0;
    counterWait = 0;
    hasStarted = hasHit = wasClosing = false;
    inDanger = [];
    combos = [];
    shown.line = null;
  }

  function say(next) {
    shown.line = next;
    age = 0;
    if (next.words && quiet <= 0) result.spoken = next;
  }

  // the combo of each is over once the sim forgets it
  function hearCombos(fighters) {
    fighters.forEach(({ combo }, i) => {
      const earned = combo.hits === 0 ? praise(combos[i] ?? 0) : null;
      if (earned) say(earned);
      combos[i] = combo.hits;
    });
  }

  function hearHit({ isCounter }) {
    if (!hasHit) {
      hasHit = true;
      say(LINES.firstHit);
    } else if (isCounter && counterWait <= 0) {
      counterWait = COUNTER_GAP;
      say(LINES.counter);
    }
  }

  function hearCue(cue) {
    const { type } = cue;
    if (type === 'hit') hearHit(cue);
    if (type === 'perfect') say(LINES.perfect);
    if (type === 'guardBroken') say(LINES.guardBroken);
    if (type === 'clash') say(LINES.clash);
    if (type === 'ko') say(LINES.down);
  }

  // of the last one a side has left
  function watchHealth({ fighters }) {
    listTeams(match).map(side => side.filter(fighter => !isOut(fighter))).forEach(standing => {
      const [last] = standing, i = fighters.indexOf(last);
      if (standing.length !== 1 || last.health > DANGER_HEALTH || inDanger[i]) return;
      inDanger[i] = true;
      say(LINES.danger);
    });
  }

  function watchClock({ timeLeft }) {
    if (wasClosing || timeLeft > CLOSING_TICKS || MATCH_TICKS <= CLOSING_TICKS) return;
    wasClosing = true;
    say(LINES.closing);
  }

  // the later of two that come at once is the one that stands
  function listen(cues) {
    if (!hasStarted) {
      hasStarted = true;
      say(LINES.fight);
    }
    // nothing is at stake in training, so only the blocking is remarked on
    if (match.isTraining) {
      cues.filter(({ type }) => type === 'perfect' || type === 'guardBroken' || type === 'clash').forEach(hearCue);
      return;
    }
    watchClock(match);
    cues.forEach(hearCue);
    hearCombos(match.fighters);
    watchHealth(match);
  }

  // Returns { shown, spoken }: the line on screen, as { line, age, left } in ticks, or null, and the
  // one to speak now, or null. ticks: sim ticks since the last call
  function follow(next, cues, ticks) {
    if (next !== match) startAfresh(next);
    result.spoken = null;
    age += ticks;
    quiet -= ticks;
    counterWait -= ticks;
    if (cues.some(isShout)) quiet = SHOUT_QUIET;
    // the end has words of its own
    if (match.result) shown.line = null;
    else if (match.tick > 0) listen(cues);
    shown.age = age;
    shown.left = LINE_TICKS - age;
    result.shown = shown.line && shown.left > 0 ? shown : null;
    return result;
  }
  return { follow };
}
