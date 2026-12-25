// Runs the real bundle in a sandbox with a fake canvas, audio and speech.
import path from 'node:path';
import assert from 'node:assert';
import vm from 'node:vm';
import { build } from 'vite';

const ROOT = path.join(import.meta.dirname, '..');
const { output } = await build({ root: ROOT, logLevel: 'silent', build: { write: false, minify: false } });
const BUNDLE = output.find(item => item.type === 'chunk').code;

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

// address: the page's address, which decides whether online play is possible
// webgl2: whether the browser offers it, which decides whether a ?3d address opens the 3D mode
export function loadGame({ seed, wins = 3, address = { protocol: 'file:', host: '', search: '', pathname: '/index.html' }, globals = {}, webgl2 = true } = {}) {
  const stored = {};
  const spoken = [];
  const listeners = {};
  const frames = [];
  const context2d = blankObject({
    measureText: () => ({ width: 10 }),
    drawImage: image => assert.ok(image, 'drawImage was called without an image'),
  });
  const element = () => {
    const handlers = {};
    return blankObject({ handlers, addEventListener: (type, handler) => { handlers[type] = handler; }, getContext: kind => (kind === 'webgl2' && !webgl2 ? null : context2d), width: 0, height: 0, style: {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }) });
  };
  // same starting size as the canvas in index.html
  const elements = { game: Object.assign(element(), { width: 1280, height: 720 }) };
  const music = { context: null, tick: null, noteTimes: [] };
  const soundSource = () => blankObject({ start: time => music.noteTimes.push(time) });
  const sandbox = {
    console,
    innerWidth: 1280,
    innerHeight: 720,
    performance: { now: () => 0 },
    location: address,
    history: { replaceState: () => {} },
    navigator: {},
    WebSocket,
    URLSearchParams,
    crypto,
    // three wins already by default, so the locked fighter can be picked
    localStorage: { getItem: key => (key === 'ntp_wins' ? String(wins) : stored[key] ?? null), setItem: (key, value) => { stored[key] = value; } },
    speechSynthesis: { getVoices: () => [], speak: utterance => spoken.push(utterance), cancel: () => {} },
    SpeechSynthesisUtterance: class { constructor(words) { this.text = words; } },
    document: { getElementById: id => (elements[id] ||= element()), createElement: element, fonts: { load: () => Promise.resolve([]) } },
    Image: class {},
    Audio: class {},
    AudioContext: function AudioContext() {
      music.context = blankObject({ state: 'suspended', currentTime: 0, sampleRate: 1, createBuffer: () => ({ getChannelData: () => [] }), createOscillator: soundSource, createBufferSource: soundSource });
      return music.context;
    },
    addEventListener: (type, listener) => { (listeners[type] ||= []).push(listener); },
    removeEventListener: (type, listener) => { listeners[type] = (listeners[type] ?? []).filter(each => each !== listener); },
    requestAnimationFrame: callback => { frames.push(callback); },
    setTimeout: () => {},
    setInterval: callback => { music.tick = callback; },
    clearInterval: () => {},
  };
  Object.assign(sandbox, globals, { document: { ...sandbox.document, ...globals.document } });
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  if (seed) vm.runInContext(`{ let s = ${seed}; Math.random = () => (s = (s * 48271) % 2147483647) / 2147483647; }`, sandbox);
  vm.runInContext(BUNDLE, sandbox, { filename: 'bundle.js' });
  const emit = (type, event) => (listeners[type] || []).forEach(listener => listener({ preventDefault() {}, ...event }));
  const byId = id => sandbox.document.getElementById(id);
  const fire = (id, type) => byId(id).handlers[type]({ preventDefault() {} });
  return { sandbox, emit, byId, fire, frames, music, spoken, stored };
}

// prepare(G) runs before the match starts, to set up what was there before it
// online: controllers for two people, in place of the keyboard and the CPU
export function startFight({ p1 = 0, cpu = 1, seed, wins, prepare, online } = {}) {
  const game = loadGame({ seed, wins });
  const { sandbox, emit } = game;
  sandbox.__sel.p1 = p1;
  sandbox.__sel.cpu = cpu;
  const G = sandbox.__game;
  if (prepare) prepare(G);
  if (online) sandbox.__sel.online = online;
  sandbox.__go('fight');
  const [player, opponent] = G.fighters;
  if (!online) opponent.controller = { isHuman: false, read: () => ({}) };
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
  return { ...game, G, player, opponent, step, down, up, tap, stepUntil, attackName };
}
