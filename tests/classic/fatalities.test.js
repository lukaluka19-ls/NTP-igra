import test from 'node:test';
import assert from 'node:assert';
import { startFight } from '../harness.js';

const ROSTER = ['Zebi', 'Slavko', 'Djox', 'Gari', 'Luka', 'Saki', 'Dragan', 'Ludaja', 'Zoki', 'Kosmajac', 'Kare', 'Mare', 'Kumara', 'Neven', 'Mirta', 'Kofi', 'Rajs', 'Vladimir'];

// puts the named fighter at FINISH HIM and types the opponent's name
function startFatalityAs(name) {
  const p1 = ROSTER.indexOf(name);
  const game = startFight({ p1, cpu: (p1 + 1) % ROSTER.length });
  const { G, opponent, sandbox } = game;
  Object.assign(G, { wins: [1, 0], phase: 'finish', finisher: 0, finishT: 600, typed: '' });
  opponent.setState('dizzy');
  sandbox.__step(1, [], opponent.char.key);
  assert.strictEqual(G.phase, 'fatality');
  return game;
}

function finishFatalityAs(name) {
  const game = startFatalityAs(name);
  game.stepUntil(() => game.G.phase === 'over', 900);
  return game;
}

test('every fighter has a fatality of their own', () => {
  const kinds = ROSTER.map(name => startFatalityAs(name).G.fat.kind);
  assert.strictEqual(new Set(kinds).size, ROSTER.length, kinds.join(' '));
  assert.ok(!kinds.includes('launch'), kinds.join(' '));
});

test('every fatality ends the match with its owner winning', () => {
  for (const name of ROSTER) {
    const { G } = finishFatalityAs(name);
    assert.strictEqual(G.lastHow, 'fatality', name);
    assert.deepStrictEqual([...G.wins], [2, 0], name);
  }
});

test('Dragan stays on the floor after passing out', () => {
  const { player, step } = finishFatalityAs('Dragan');
  step(200);
  assert.ok(Math.abs(player.rot) > 1.4, `rot is ${player.rot}`);
});

test('whatever a fatality removes is back for the rematch', () => {
  for (const [name, isRemoved] of [['Saki', game => game.opponent.headless], ['Luka', game => game.player.hidden], ['Gari', game => game.G.moonBroken]]) {
    const game = finishFatalityAs(name);
    assert.strictEqual(isRemoved(game), true, name);
    game.step(40);
    game.tap('Enter');
    assert.strictEqual(game.G.phase, 'intro', name);
    assert.strictEqual(isRemoved(game), false, name);
  }
});

test('Djox speaks German', () => {
  const { spoken, step } = startFatalityAs('Djox');
  step(60);
  assert.ok(spoken.some(utterance => utterance.lang === 'de-DE'));
});

test('Saki picks the joke when the fatality is used', () => {
  const tellJokeAt = frame => {
    const { G, spoken, step } = startFatalityAs('Saki');
    G.frame = frame;
    step(60);
    return spoken.at(-1).text;
  };
  assert.notStrictEqual(tellJokeAt(100), tellJokeAt(101));
});

test('the loser lies still once a fatality is over', () => {
  for (const name of ROSTER) {
    const { opponent, step } = finishFatalityAs(name);
    const where = () => [...Object.values(opponent.pose), opponent.x, opponent.y, opponent.rot].map(v => (Math.round(v * 100) / 100 + 0).toFixed(2)).join(' ');   // + 0 turns -0 into 0
    const before = where();
    step(60);
    assert.strictEqual(where(), before, name);
  }
});

test("Neven's serve cuts the opponent in half", () => {
  const { opponent } = finishFatalityAs('Neven');
  assert.ok(opponent.slice && opponent.slice.landed, 'the top half fell off');
});

test("Mirta's cane splits the opponent from head to toe", () => {
  const { opponent } = finishFatalityAs('Mirta');
  const cut = opponent.slice;
  assert.ok(cut && cut.landed, 'both halves fell');
  assert.ok(Math.abs(Math.cos(cut.angle)) < 0.01, 'the cut is upright');
  assert.ok(cut.halves[0].rot > 1.4 && cut.halves[1].rot < -1.4, 'the halves fell apart');
});
