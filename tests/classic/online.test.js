// Two copies of the built game, joined through the local room server.
import test, { before, after } from 'node:test';
import assert from 'node:assert';
import { loadGame } from '../harness.js';
import { startRoomServer } from '../roomServer.js';

let server;
before(async () => { server = await startRoomServer(); });
after(() => server.stop());

const pause = () => new Promise(resolve => setTimeout(resolve, 1));

function open(room) {
  const address = { protocol: 'http:', host: `${server.address}:${server.port}`, search: room ? '?room=' + room : '', pathname: '/' };
  const game = loadGame({ address });
  const { sandbox, emit } = game;
  return {
    ...game,
    G: sandbox.__game,
    app: sandbox.__app,
    online: sandbox.__online,
    step: (typed = '') => sandbox.__step(1, [], typed),
    down: code => emit('keydown', { code, key: code.replace('Key', '').toLowerCase(), repeat: false }),
    up: code => emit('keyup', { code }),
  };
}

async function runUntil(games, condition, limit = 3000) {
  for (let i = 0; i < limit && !condition(); i++) {
    games.forEach(game => game.step());
    await pause();
  }
  assert.ok(condition(), 'condition was never reached');
}

async function tap(games, game, code) {
  game.down(code);
  games.forEach(each => each.step());
  game.up(code);
  await pause();
}

async function startOnlineFight(room) {
  const host = open(room);
  await runUntil([host], () => host.online.seat === 0);
  for (let i = 0; i < 400; i++) host.step();       // time spent waiting on the title screen
  const guest = open(room);
  const games = [host, guest];
  await runUntil(games, () => games.every(game => game.app.scene === 'select'));
  await tap(games, guest, 'KeyD');
  await tap(games, guest, 'Enter');
  await tap(games, guest, 'KeyD');          // the wardrobe: a cap
  await tap(games, guest, 'Enter');
  await tap(games, guest, 'KeyA');          // the last arena; the host leaves it to chance
  await tap(games, guest, 'Enter');
  await tap(games, host, 'Enter');
  await tap(games, host, 'Enter');
  await tap(games, host, 'Enter');
  await runUntil(games, () => games.every(game => game.app.scene === 'fight' && game.G.phase === 'fight'));
  return { games, host, guest };
}

const snapshot = ({ G }) => JSON.stringify([G.phase, G.time, G.fighters.map(f => [f.state, f.x, f.y, f.hp, f.facing, f.hurtbox()])]);

test('two players pick their fighters and fight the same fight', async () => {
  const { games, host, guest } = await startOnlineFight('samefight');
  const names = game => game.G.fighters.map(f => f.char.name).join(' v ');
  assert.strictEqual(names(host), 'Zebi v Slavko');
  assert.strictEqual(names(guest), 'Zebi v Slavko');
  const hats = game => game.G.fighters.map(f => f.outfit.head.item).join(' v ');
  assert.strictEqual(hats(host), 'none v cap', 'each game shows the clothes the other player picked');
  assert.strictEqual(hats(guest), 'none v cap');

  const asked = guest.sandbox.__sel.arena;
  assert.ok(asked, 'the guest picked an arena');
  assert.strictEqual(host.G.arena, asked, 'the arena the guest asked for');
  assert.strictEqual(guest.G.arena, asked);

  const seen = games.map(() => new Map());
  host.down('KeyD');
  guest.down('KeyA');
  for (let i = 0; i < 500; i++) {
    if (i % 25 === 0) host.down('KeyJ');
    if (i % 31 === 0) guest.down('KeyK');
    games.forEach((game, side) => {
      // the guest draws and steps less often for a while, like a slower machine
      if (side === 1 && i < 200 && i % 3 === 0) return;
      game.step();
      seen[side].set(game.online.tick, snapshot(game));
    });
    host.up('KeyJ');
    guest.up('KeyK');
    await pause();
  }
  const shared = [...seen[0].keys()].filter(tick => seen[1].has(tick));
  assert.ok(shared.length > 250, `only ${shared.length} ticks to compare`);
  for (const tick of shared) assert.strictEqual(seen[1].get(tick), seen[0].get(tick), 'tick ' + tick);
  assert.ok(host.G.fighters.some(f => f.hp < 100), 'nobody was hit');
  host.online.leave();
});

test('a fatality typed on one side plays on both, and a rematch needs both', async () => {
  const { games, host, guest } = await startOnlineFight('matchpoint');
  const both = condition => () => games.every(condition);
  // the same head start on both sides: host is a round up and the guest is nearly out
  for (const game of games) {
    game.G.wins[0] = 1;
    Object.assign(game.G.fighters[1], { hp: 1 });
  }
  host.down('KeyD');
  await runUntil(games, () => host.G.fighters[1].x - host.G.fighters[0].x < 110);
  host.up('KeyD');
  for (let i = 0; i < 20 && host.G.phase === 'fight'; i++) {
    await tap(games, host, 'KeyJ');
    for (let k = 0; k < 30; k++) { games.forEach(game => game.step()); await pause(); }
  }
  await runUntil(games, both(game => game.G.phase === 'finish' && game.G.fighters[1].state === 'dizzy'));
  for (const letter of 'slavko') {
    host.step(letter);
    guest.step();
    await pause();
  }
  await runUntil(games, both(game => game.G.phase === 'over' && game.G.phaseT > 40));
  assert.deepStrictEqual(games.map(game => game.G.lastHow), ['fatality', 'fatality']);

  await tap(games, guest, 'Enter');
  for (let i = 0; i < 40; i++) { games.forEach(game => game.step()); await pause(); }
  assert.deepStrictEqual(games.map(game => game.G.phase), ['over', 'over']);
  await tap(games, host, 'Enter');
  await runUntil(games, both(game => game.G.phase === 'fight' && game.G.wins[0] === 0));
  assert.deepStrictEqual(games.map(game => game.online.active), [true, true]);
  host.online.leave();
});

function joinWith(game, typed) {
  game.byId('onlineJoinCode').value = typed;
  game.fire('onlineJoin', 'submit');
}

test('a friend joins a party by typing its code', async () => {
  const host = open();
  host.fire('onlineCreate', 'click');
  await runUntil([host], () => host.online.seat === 0);
  const code = host.byId('onlineCode').value;
  const guest = open();
  joinWith(guest, ` ${code.slice(0, 4)} ${code.slice(4)} `.toUpperCase());
  const games = [host, guest];
  await runUntil(games, () => games.every(game => game.app.scene === 'select'));
  assert.deepStrictEqual(games.map(game => game.online.seat), [0, 1]);
  host.online.leave();
});

test('a code that no party has is reported instead of opening a new one', async () => {
  const guest = open();
  joinWith(guest, 'nobodyhere');
  await runUntil([guest], () => !guest.online.active);
  assert.strictEqual(guest.app.scene, 'title');
  assert.match(guest.byId('onlineError').textContent, /\S/);
});

test('text that cannot be a party code is rejected without connecting', () => {
  const guest = open();
  joinWith(guest, 'hi!');
  assert.strictEqual(guest.online.active, false);
  assert.match(guest.byId('onlineError').textContent, /\S/);
});

test('when one player leaves, the other is sent back to the title', async () => {
  const { games, host, guest } = await startOnlineFight('leaver');
  await tap(games, host, 'Escape');
  await runUntil(games, () => guest.app.scene === 'title');
  assert.deepStrictEqual(games.map(game => [game.app.scene, game.online.active]), [['title', false], ['title', false]]);
});

test('a match whose two games disagree is stopped', async () => {
  const { games } = await startOnlineFight('drifting');
  games[0].G.fighters[0].hp -= 1;
  await runUntil(games, () => games.every(game => !game.online.active));
});
