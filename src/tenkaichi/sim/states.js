// What each state of a fighter allows, as data. control: share of the stick that still steers.
// motion: how the body moves. turns: swings round to face the opponent. free: may start anything.
// canParry: a fresh block tap counts. blocks: stops blows from the front. casts: performs a move of abilities/. helpless: a combo on them
// goes on. flying: out of reach of all but a blow that catches flying bodies. untouchable: of all.
// breaks: thrown hard enough to smash a rock.

import {
  CHARGE_CONTROL, KO_DRAG, KO_GRAVITY, LAUNCH_DRAG, LAUNCH_GRAVITY, TUMBLE_DRAG, TUMBLE_GRAVITY,
} from './tuning.js';

const MOVING = { control: 1, motion: 'pilot', turns: true, free: true, canParry: true };
const BUSY = { control: 0, motion: 'pilot', turns: true };
const HELPLESS = { control: 0, motion: 'pilot', helpless: true };
const THROWN = { control: 0, motion: 'thrown', helpless: true };
// what else a move does while it lasts is in fighter.ability
const CASTING = { control: 0, motion: 'cast', turns: true, casts: true };

export const STATES = Object.freeze({
  idle: MOVING, run: MOVING, hover: MOVING, fly: MOVING, dash: MOVING,
  block: { ...BUSY, blocks: true, canParry: true },
  attack: { ...BUSY, motion: 'strike' },
  smashCharge: { ...BUSY, control: CHARGE_CONTROL },
  smash: { ...BUSY, motion: 'strike' },
  chase: { ...BUSY, motion: 'chase' },
  charge: BUSY,
  shotAim: { ...BUSY, control: CHARGE_CONTROL },
  shotCharge: { ...BUSY, control: CHARGE_CONTROL },
  shoot: BUSY,
  drink: BUSY,
  signature: CASTING, super: CASTING,
  held: { control: 0, motion: 'held', helpless: true },    // carried by the other one's move
  stunned: HELPLESS,
  dazed: HELPLESS,
  launched: { ...THROWN, flying: true, breaks: true, drag: LAUNCH_DRAG, gravity: LAUNCH_GRAVITY },
  tumble: { ...THROWN, flying: true, drag: TUMBLE_DRAG, gravity: TUMBLE_GRAVITY },
  down: { ...HELPLESS, untouchable: true },
  getUp: { ...HELPLESS, untouchable: true },
  ko: { ...THROWN, untouchable: true, breaks: true, drag: KO_DRAG, gravity: KO_GRAVITY },
});
