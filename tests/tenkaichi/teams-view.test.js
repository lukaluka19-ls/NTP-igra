// What the player sees and hears of a fight of two or three a side.

import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import {
  END_TICKS, TURN_TICKS, advanceFlight, createFlight, measureLowestShare, openFlight, pickFighters, readEntrance, watchEnding,
} from '../../src/tenkaichi/scenes/flight.js';
import { describeResult } from '../../src/tenkaichi/scenes/matchScreens.js';
import { stepFromTape } from '../../src/tenkaichi/scenes/replay.js';
import { pickTalk, pickWinLine } from '../../src/tenkaichi/scenes/talk.js';
import { createWatch } from '../../src/tenkaichi/scenes/watching.js';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';
import { createMatch } from '../../src/tenkaichi/sim/match.js';
import { pickChampion } from '../../src/tenkaichi/sim/teams.js';
import { MAX_HEALTH } from '../../src/tenkaichi/sim/tuning.js';
import { createChaseCamera } from '../../src/tenkaichi/view/camera/chaseCamera.js';
import { createStagedCamera } from '../../src/tenkaichi/view/camera/stagedCamera.js';
import { createHitStop } from '../../src/tenkaichi/view/effects/hitStop.js';
import { pickPart } from '../../src/tenkaichi/view/fighter/restAfterResult.js';
import { LINES, createAnnouncer } from '../../src/tenkaichi/view/hud/announcer.js';
import { createCutInBoard } from '../../src/tenkaichi/view/hud/cutIn.js';
import { describeClash, pickBubbleWay, readClash } from '../../src/tenkaichi/view/hud/hudReadouts.js';

const SIX = Object.freeze(['djox', 'gari', 'mare', 'rajs', 'kofi', 'neven']);
const NAMES = Object.freeze(['Djox', 'Gari', 'Mare', 'Rajs', 'Kofi', 'Neven']);
const startMatch = (keys = SIX) => createMatch({ keys, seed: 3 });
const at = (x, y, z) => ({ x, y, z });

// out, and lying there for so long
const knockOut = (fighter, stateTicks = 1000) => Object.assign(fighter, { health: 0, state: 'ko', stateTicks });

// THE FLIGHT

test('a team fight with places left open fills them with fighters who are not in it yet', () => {
  const roster = ['a', 'djox', 'rajs', 'b', 'c'].map(key => ({ key }));
  const keysOf = asked => pickFighters(asked, roster).map(({ key }) => key);
  assert.deepStrictEqual(keysOf([null, null, null, null]), ['djox', 'a', 'rajs', 'b']);
  assert.deepStrictEqual(keysOf(['b', null, 'a', 'c']), ['b', 'djox', 'a', 'c']);
});

test('one side after the other steps up, all of it at once, and the first of it speaks', () => {
  const flight = openFlight(SIX, () => 1, {});
  const turns = [0, 1].map(turn => {
    flight.introTicks = 2 * TURN_TICKS - turn * TURN_TICKS;
    const { index, entrants, line } = readEntrance(flight);
    return { index, entrants, fighter: line.fighter };
  });
  const byIndex = turns.sort((a, b) => a.index - b.index);
  assert.deepStrictEqual(byIndex, [
    { index: 0, entrants: [0, 1, 2], fighter: 0 }, { index: 3, entrants: [3, 4, 5], fighter: 3 },
  ]);
  assert.deepStrictEqual(pickTalk(SIX, 1).map(({ fighter }) => fighter).sort(), [0, 3]);
});

test('the player drives the first fighter, computers all the others', () => {
  const flight = createFlight(SIX, () => 5);
  const starts = flight.match.fighters.map(({ pos }) => ({ ...pos }));
  for (let i = 0; i < 240; i++) advanceFlight(flight, IDLE_INPUT);
  const hasMoved = flight.match.fighters.map(({ pos, health }, i) =>
    Math.hypot(pos.x - starts[i].x, pos.z - starts[i].z) > 1 || health < MAX_HEALTH);
  assert.deepStrictEqual(hasMoved.slice(1), [true, true, true, true, true]);
});

test('the music goes by the health of a side in all, not by one who is out', () => {
  const match = startMatch();
  knockOut(match.fighters[1]);
  assert.strictEqual(measureLowestShare(match), 2 / 3);
});

test('the ending of a team fight comes out the same in its replay, and is shown on the last one to fall', () => {
  const flight = createFlight(SIX, () => 9);
  while (flight.overTicks < END_TICKS) advanceFlight(flight, IDLE_INPUT);
  const { winner } = flight.match.result;
  const [first, second] = flight.finale;
  const fallen = flight.match.fighters[winner === 0 ? second : first], other = flight.match.fighters[winner === 0 ? first : second];
  assert.deepStrictEqual([fallen.health, fallen.team, other.team], [0, 1 - winner, winner]);
  watchEnding(flight);
  const { match, tape } = flight.replay;
  while (!match.result) stepFromTape(match, tape);
  assert.deepStrictEqual(match.fighters.map(({ health }) => health), flight.match.fighters.map(({ health }) => health));
});

// THE END

test('the one with the most health left stands for the side that won, and says its line', () => {
  const match = startMatch();
  match.fighters[3].health = 20;
  knockOut(match.fighters[4]);
  match.result = { winner: 1, by: 'ko' };
  assert.strictEqual(pickChampion(match), 5);
  const line = pickWinLine(SIX, 5, 1);
  assert.deepStrictEqual([line.fighter, line.side], [5, 1]);
  match.result = { winner: null, by: 'time' };
  assert.strictEqual(pickChampion(match), null);
});

test('a team is told whether it was theirs that won, and who was on the side that did', () => {
  const won = { winner: 1, by: 'ko' };
  assert.deepStrictEqual(describeResult(won, NAMES, 4), { title: 'Your team wins', detail: 'Rajs, Kofi and Neven, by knockout.' });
  assert.strictEqual(describeResult(won, NAMES, 0).title, 'The other team wins');
});

test('all of a side rejoice or slump together', () => {
  const roles = { entrants: null, result: { winner: 1 } };
  assert.deepStrictEqual([[2, 0], [3, 1], [5, 1]].map(([index, team]) => pickPart(index, team, roles)), ['defeat', 'victory', 'victory']);
});

// WHOSE FIGHT IS ON SCREEN

test('once you are out the camera goes on to a teammate, after a while, and the target buttons go round them', () => {
  const watch = createWatch(), match = startMatch();
  const own = 1;
  assert.strictEqual(watch.pick(match, own), own);
  knockOut(match.fighters[own], 0);
  assert.strictEqual(watch.pick(match, own), own, 'your own fall is seen out');
  match.fighters[own].stateTicks = 1000;
  const first = watch.pick(match, own);
  watch.ask({ nextTarget: true });
  const second = watch.pick(match, own);
  assert.deepStrictEqual([first, second, watch.pick(match, own)], [0, 2, 2]);
  knockOut(match.fighters[2]);
  assert.strictEqual(watch.pick(match, own), 0);
});

test('a target button pressed while you still fight is not kept for later', () => {
  const watch = createWatch(), match = startMatch();
  watch.ask({ nextTarget: true });
  watch.pick(match, 0);
  knockOut(match.fighters[0]);
  assert.strictEqual(watch.pick(match, 0), 1);
});

test('the camera comes round to a new opponent smoothly, with your fighter in the picture all the way', () => {
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 1500), chase = createChaseCamera(camera);
  const stand = pos => ({ pos, vel: at(0, 0, 0), yaw: 0, state: 'idle' });
  const me = stand(at(0, 5, 0)), before = stand(at(0, 5, 12)), after = stand(at(4, 9, -30));
  for (let i = 0; i < 60; i++) chase.follow(me, before, 1, false);
  const isSeen = ({ pos }) => {
    const seen = new THREE.Vector3(pos.x, pos.y + 1, pos.z).project(camera);
    return seen.z < 1 && Math.abs(seen.x) <= 1 && Math.abs(seen.y) <= 1;
  };
  chase.turnTo();
  let last = camera.position.clone(), farthest = 0;
  for (let i = 0; i < 90; i++) {
    chase.follow(me, after, 1, false);
    assert.ok(isSeen(me), `tick ${i}`);
    farthest = Math.max(farthest, camera.position.distanceTo(last));
    last = camera.position.clone();
  }
  assert.ok(farthest < 3, `it hopped ${farthest.toFixed(1)} m`);
  assert.ok(isSeen(after));
});

test('in a team fight an opponent high up is kept under the readings across the top', () => {
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 1500), ceiling = 0.55;
  const chase = createChaseCamera(camera, () => 0, ceiling);
  const stand = pos => ({ pos, vel: at(0, 0, 0), yaw: 0, state: 'idle' });
  for (const height of [0, 6, 14, 24]) {
    chase.follow(stand(at(0, 0, 0)), stand(at(0, height, 9)), 1, true);
    const top = new THREE.Vector3(0, height + 1.85, 9).project(camera).y;
    assert.ok(top <= ceiling, `${height} m: ${top}`);
  }
});

test('a bubble goes to the other side of a head too near the edge for its own', () => {
  const ways = [150, 640, 1130].map(x => [0, 1].map(side => pickBubbleWay(x, side, 480)));
  assert.deepStrictEqual(ways, [[1, 1], [-1, 1], [-1, -1]]);
});

test('the entrance has all of a side in the picture', () => {
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 1500), staged = createStagedCamera(camera);
  const { fighters } = startMatch();
  for (const entrants of [[0, 1, 2], [3, 4, 5]]) {
    for (const share of [0, 0.5, 1]) {
      staged.takeShot({ fighters, entrance: { index: entrants[0], entrants, share }, champion: null, rocks: [], overTicks: 0, still: false });
      const across = entrants.map(i => new THREE.Vector3(fighters[i].pos.x, 1, fighters[i].pos.z).project(camera).x);
      assert.ok(across.every(x => Math.abs(x) < 0.95), `${entrants} at ${share}: ${across}`);
    }
  }
});

// WHAT IS SAID AND SHOWN

test('the announcer warns of the last one of a side only, and tells when one goes down', () => {
  const match = startMatch(['djox', 'gari', 'rajs', 'kofi']), announcer = createAnnouncer();
  match.tick = 1;
  announcer.follow(match, [], 1);
  match.fighters[0].health = MAX_HEALTH / 5;
  assert.strictEqual(announcer.follow(match, [], 1).spoken, null);
  knockOut(match.fighters[1]);
  announcer.follow(match, [{ type: 'ko', fighter: 1 }], 1);
  assert.strictEqual(announcer.follow(match, [], 1).spoken, null, 'told once');
  const heard = startMatch(['djox', 'gari', 'rajs', 'kofi']);
  heard.tick = 1;
  announcer.follow(heard, [], 1);
  assert.strictEqual(announcer.follow(heard, [{ type: 'ko', fighter: 1 }], 1).spoken, LINES.down);
});

test('a blow holds the pose of whoever is on the one hit, not of a bystander', () => {
  const hitStop = createHitStop();
  const stand = (team, target) => ({ team, target, pos: at(0, 0, target) });
  hitStop.note({ type: 'hit', fighter: 2 }, [stand(0, 2), stand(0, 3), stand(1, 0), stand(1, 1)]);
  [0, 1, 2, 3].forEach(i => hitStop.take(i, 1, false));
  assert.deepStrictEqual([0, 1, 2, 3].map(i => hitStop.take(i, 1, false).ticks), [0, 1, 0, 1]);
});

test('the clash meter has your side first, asks only those in it to press, and names the others', () => {
  const clash = { between: [1, 5], ticks: 0, presses: [2, 6] };
  const isMine = team => index => Number(index > 2) === team;
  const own = readClash(clash, false, 5, isMine(1));
  assert.deepStrictEqual([own.between, own.isOwn, own.presses, own.leader], [[5, 1], true, [6, 2], 0]);
  const mate = readClash(clash, false, 0, isMine(0));
  assert.deepStrictEqual([mate.between, mate.isOwn, mate.leader], [[1, 5], false, 1]);
  assert.doesNotMatch(mate.title, /press/i);
  assert.strictEqual(describeClash({ type: 'clash', between: [1, 5] }, NAMES, false, 0), 'Gari and Neven clash.');
});

test('the supers of all six get a card each, none over another', () => {
  const board = createCutInBoard();
  const calls = NAMES.map(name => ({ super: { shout: name } }));
  const cues = NAMES.map((_, fighter) => ({ type: 'began', state: 'super', fighter }));
  const { cards } = board.show(cues, { ticks: 20, calls, taken: [], still: true, sides: [0, 0, 0, 1, 1, 1] });
  assert.deepStrictEqual(cards.map(({ words }) => words), NAMES);
  assert.strictEqual(new Set(cards.map(({ x, y }) => `${x} ${y}`)).size, 6);
});
