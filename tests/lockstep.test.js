// Online play sends only inputs, so two copies fed the same inputs have to stay identical.
import test from 'node:test';
import assert from 'node:assert';
import { startFight } from './harness.js';

const MATCHUPS = [[0, 1], [2, 3], [4, 5], [6, 0], [7, 8], [9, 10], [8, 9], [10, 7]];
const FRAMES = 2400, CHECK_EVERY = 60;
const SIGNATURE_TAPS = { 0: 'lp', 6: 'rp', 12: 'rp', 18: 'lp' };

// a repeatable brawl: mostly walking into each other, punching, sometimes the signature
function inputsAt(frame, seat) {
  const roll = ((frame + 1) * 7919 + seat * 104729) % 101;
  const phase = Math.floor(frame / 16) % 8;
  const forward = phase < 5, back = phase === 5;
  const signature = SIGNATURE_TAPS[(frame + seat * 90) % 180];
  const left = seat === 0 ? back : forward, right = seat === 0 ? forward : back;
  return {
    left, right, up: phase === 6 && roll < 30, down: phase === 7,
    tLeft: left && frame % 16 === 0, tRight: right && frame % 16 === 0, tDown: phase === 7 && frame % 16 === 0, tUp: false,
    lp: signature === 'lp' || roll < 6, rp: signature === 'rp' || (roll >= 6 && roll < 10), heal: roll === 50, burst: roll === 77,
  };
}

function startCopy([p1, cpu], options) {
  const game = startFight({ p1, cpu, ...options });
  const { G } = game;
  const firstFrame = G.frame;
  G.fighters.forEach((fighter, seat) => {
    fighter.controller = { isHuman: true, isLocal: seat === 0, read: () => inputsAt(G.frame - firstFrame, seat), typed: () => '', wantsRematch: () => false };
  });
  return game;
}

const snapshot = ({ G }) => JSON.stringify([
  G.phase, G.round, G.wins, G.time, G.cam, G.projectiles.length,
  G.fighters.map(f => [f.state, f.x, f.y, f.hp, f.armor, f.facing, f.hurtbox()]),
]);

// `chunk` steps run between two drawn frames, like a slower screen
function record(game, chunk) {
  const snapshots = [];
  for (let frame = chunk; frame <= FRAMES; frame += chunk) {
    game.step(chunk);
    if (frame % CHECK_EVERY === 0) snapshots.push(snapshot(game));
  }
  return snapshots;
}

function assertInStep(first, second, matchup) {
  const at = first.findIndex((value, i) => value !== second[i]);
  assert.strictEqual(at, -1, `matchup ${matchup} drifted by frame ${(at + 1) * CHECK_EVERY}:\n${first[at]}\n${second[at]}`);
}

test('two copies with different random numbers and screen speeds stay identical', () => {
  for (const matchup of MATCHUPS) {
    const first = record(startCopy(matchup, { seed: 1 }), 1);
    const second = record(startCopy(matchup, { seed: 999 }), 6);
    assert.notStrictEqual(first[0], first.at(-1), 'nothing happened in the fight');
    assertInStep(first, second, matchup);
  }
});

test('leftovers from an earlier match do not change the next one', () => {
  const used = G => Object.assign(G, { hitstop: 7, slowmo: 40, shake: 12, flash: 0.9, frame: 5000 });
  const fresh = record(startCopy(MATCHUPS[0]), 1);
  const rematched = record(startCopy(MATCHUPS[0], { prepare: used }), 1);
  assertInStep(fresh, rematched, MATCHUPS[0]);
});
