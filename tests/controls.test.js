'use strict';
// Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

// accepts any property access or call, so drawing code runs without a real canvas
function blankObject(values = {}) {
  const target = function () {};
  Object.assign(target, values);
  return new Proxy(target, {
    get: (object, key) => (key in values ? object[key] : blankObject()),
    set: (object, key, value) => { object[key] = values[key] = value; return true; },
    apply: () => blankObject(),
  });
}

function loadGame() {
  const listeners = {};
  const frames = [];
  const context2d = blankObject({ measureText: () => ({ width: 10 }) });
  const element = () => blankObject({ getContext: () => context2d, width: 0, height: 0, style: {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) });
  const elements = {};
  const music = { context: null, tick: null, noteTimes: [] };
  const soundSource = () => blankObject({ start: time => music.noteTimes.push(time) });
  const sandbox = {
    console,
    innerWidth: 1280,
    innerHeight: 720,
    performance: { now: () => 0 },
    localStorage: { getItem: () => null, setItem: () => {} },
    document: { getElementById: id => (elements[id] ||= element()), createElement: element },
    Image: class {},
    Audio: class {},
    AudioContext: function AudioContext() {
      music.context = blankObject({ state: 'suspended', currentTime: 0, sampleRate: 1, createBuffer: () => ({ getChannelData: () => [] }), createOscillator: soundSource, createBufferSource: soundSource });
      return music.context;
    },
    addEventListener: (type, listener) => { (listeners[type] ||= []).push(listener); },
    requestAnimationFrame: callback => { frames.push(callback); },
    setTimeout: () => {},
    setInterval: callback => { music.tick = callback; },
    clearInterval: () => {},
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  const scripts = [...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<script src="([^"]+)"/g)].map(match => match[1]);
  for (const script of scripts) vm.runInContext(fs.readFileSync(path.join(ROOT, script), 'utf8'), sandbox, { filename: script });
  const read = expression => vm.runInContext(expression, sandbox);
  const emit = (type, event) => (listeners[type] || []).forEach(listener => listener({ preventDefault() {}, ...event }));
  return { sandbox, read, emit, frames, music };
}

function startFight() {
  const game = loadGame();
  const { sandbox, read, emit } = game;
  sandbox.__sel.p1 = 0;
  sandbox.__sel.cpu = 1;
  sandbox.__go('fight');
  const G = sandbox.__game;
  const [player, opponent] = G.fighters;
  opponent.controller = { isHuman: false, read: () => read('BLANK') };
  const step = (frames = 1) => sandbox.__step(frames);
  step(120);
  assert.strictEqual(G.phase, 'fight');
  const down = code => emit('keydown', { code, key: code.replace('Key', '').toLowerCase(), repeat: false });
  const up = code => emit('keyup', { code });
  const tap = code => { down(code); step(); up(code); };
  const stepUntil = (condition, limit = 90) => {
    for (let i = 0; i < limit && !condition(); i++) step();
    assert.ok(condition(), 'condition was never reached');
  };
  const attackName = () => player.attack && player.attack.name;
  return { ...game, G, player, opponent, step, down, up, tap, stepUntil, attackName, read };
}

test('a punch pressed during hit-stop is not lost', () => {
  const { G, player, step, tap, stepUntil, attackName } = startFight();
  tap('KeyJ');
  player.attack.hit = true;
  G.hitstop = 8;
  tap('KeyK');
  step(10);
  stepUntil(() => attackName() === 'cross', 10);
});

test('S held when clicking gives an uppercut even if released before it starts', () => {
  const { down, up, tap, stepUntil, attackName } = startFight();
  tap('KeyK');
  down('KeyS');
  tap('KeyJ');
  up('KeyS');
  stepUntil(() => attackName() === 'uppercut');
});

test('a jump tapped during recovery happens as soon as the move ends', () => {
  const { player, step, tap, stepUntil } = startFight();
  tap('KeyK');
  stepUntil(() => player.attack.f >= player.attack.startup + player.attack.active + player.attack.recover - 4);
  tap('KeyW');
  step(6);
  assert.strictEqual(player.state, 'jump');
});

test('a double tap made during recovery still dashes', () => {
  const { player, step, tap, stepUntil } = startFight();
  tap('KeyK');
  stepUntil(() => player.attack.f >= player.attack.startup + player.attack.active + player.attack.recover - 5);
  tap('KeyD');
  step();
  tap('KeyD');
  stepUntil(() => player.state === 'run', 6);
});

test('a direction pressed just after jumping still steers the jump', () => {
  const { player, step, down, tap } = startFight();
  tap('KeyW');
  step();
  down('KeyD');
  step(2);
  assert.ok(player.vx > 0);
});

test('a press that waited too long is dropped instead of firing late', () => {
  const { player, step, tap } = startFight();
  player.setState('hit');
  player.stun = 40;
  tap('KeyJ');
  step(60);
  assert.strictEqual(player.attack, null);
  assert.strictEqual(player.state, 'idle');
});

test('a click in the black bars around the canvas still punches', () => {
  const { emit, step, attackName } = startFight();
  emit('mousedown', { button: 0, clientX: -50, clientY: 300 });
  step();
  assert.strictEqual(attackName(), 'jab');
});

test('slightly uneven display frames still run exactly one game step each', () => {
  const { G, frames } = startFight();
  let now = 1000;
  const present = elapsed => {
    now += elapsed;
    frames.shift()(now);
  };
  present(16.67);
  for (const elapsed of [...Array(40).fill(16.2), ...Array(40).fill(17.1)]) {
    const before = G.frame;
    present(elapsed);
    assert.strictEqual(G.frame - before, 1);
  }
});

// the shortest gap between scheduled notes is the length of one music step
function measureMusicStep({ music }) {
  music.noteTimes.length = 0;
  music.context.currentTime += 2;
  music.tick();
  const times = [...new Set(music.noteTimes)].sort((a, b) => a - b);
  return Math.min(...times.slice(1).map((time, i) => time - times[i]));
}
const assertStep = (game, beatsPerMinute) => assert.ok(Math.abs(measureMusicStep(game) - 60 / beatsPerMinute / 4) < 1e-6);

test('fight music speeds up while a fighter is low on health', () => {
  const game = startFight();
  assertStep(game, 144);
  game.opponent.hp = 25;
  assertStep(game, 144 * 1.15);
});

test('fight music speeds up in the deciding round', () => {
  const game = startFight();
  game.G.wins = [1, 1];
  assertStep(game, 144 * 1.15);
});
