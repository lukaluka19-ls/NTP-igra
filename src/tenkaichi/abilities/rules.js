// What every signature and super does, by the key shared/config/characters.js gives it: the sim's side of
// them. looks.js is the view's. A key without rules of its own gets the stand-in for its slot.
// How to add one: "3D abilities" in ARCHITECTURE.md.

import { barbell } from './barbell.rules.js';
import { beer } from './beer.rules.js';
import { bench } from './bench.rules.js';
import { book } from './book.rules.js';
import { centaur } from './centaur.rules.js';
import { chair } from './chair.rules.js';
import { context } from './context.rules.js';
import { corner } from './corner.rules.js';
import { egg } from './egg.rules.js';
import { elephant } from './elephant.rules.js';
import { flood } from './flood.rules.js';
import { foosball } from './foosball.rules.js';
import { football } from './football.rules.js';
import { guitar } from './guitar.rules.js';
import { headbutt } from './headbutt.rules.js';
import { levitation } from './levitation.rules.js';
import { lift } from './lift.rules.js';
import { overflow } from './overflow.rules.js';
import { penalty } from './penalty.rules.js';
import { pills } from './pills.rules.js';
import { prava } from './prava.rules.js';
import { probaj } from './probaj.rules.js';
import { psychic } from './psychic.rules.js';
import { pumpkin } from './pumpkin.rules.js';
import { pumpkinhead } from './pumpkinhead.rules.js';
import { rage } from './rage.rules.js';
import { skewer } from './skewer.rules.js';
import { sniff } from './sniff.rules.js';
import { STAND_INS } from './standIn.rules.js';
import { superglue } from './superglue.rules.js';
import { tackle } from './tackle.rules.js';
import { tickets } from './tickets.rules.js';
import { tiger } from './tiger.rules.js';
import { timesheet } from './timesheet.rules.js';
import { tokens } from './tokens.rules.js';
import { trovanje } from './trovanje.rules.js';

export const ABILITY_RULES = Object.freeze({
  barbell, beer, bench, book, centaur, chair, context, corner, egg, elephant, flood, foosball, football, guitar, headbutt, levitation,
  lift, overflow, penalty, pills, prava, probaj, psychic, pumpkin, pumpkinhead, rage, skewer, sniff, superglue, tackle, tickets, tiger,
  timesheet, tokens, trovanje,
});

export const findRules = (key, slot) => ABILITY_RULES[key] ?? STAND_INS[slot];

// what a shot of a move has where its rules do not say otherwise
const SHOT = { radius: 0.5, life: 150, stun: 24, push: 0.1, blockstun: 20, guardDamage: 25, rockDamage: 100 };

const listShots = rules => Object.entries(rules.shots ?? {})
  .map(([name, shot]) => [name, Object.freeze({ ...SHOT, ...shot, isAbility: true })]);

// every shot of every move, by its name, which no two may share
export const ABILITY_SHOTS = Object.freeze(Object.fromEntries(
  [...Object.values(ABILITY_RULES), ...Object.values(STAND_INS)].flatMap(listShots)));
