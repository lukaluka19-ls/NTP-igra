'use strict';
// ============================================================
//  NTP FIGHTING CHAMPIONSHIP - core: constants, data, input, poses
//  Scenes: title -> select (MK3 style) -> vs -> fight
//  Every fighter is driven by an INPUT object each frame (see BLANK).
//  The local player (mouse + keyboard) and the CPU both produce that object;
//  for LAN / online play a network peer only has to send the same object.
// ============================================================
const W = 1280, H = 720, GROUND = 632, FLOOR_Y = 566, GRAV = 0.95, JUMPV = -19.5;
const STAGE_W = 2000, MAX_SEP = W - 160;
const cv = document.getElementById('game');
const mainCtx = cv.getContext('2d');
let ctx = mainCtx, RES = 1;
const D2R = Math.PI / 180;
const L = { TH: 58, SH: 56, TORSO: 84, NECK: 8, UA: 44, FA: 42, HRX: 34, HRY: 41, FOOT: 24 };
const OUT = '#1e120b';
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerpP = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
let SEED = 1;
function srnd() { let t = (SEED += 0x6D2B79F5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const sr = (a, b) => a + srnd() * (b - a);

// ---------- save data ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
};
let totalWins = store.get('ntp_wins', 0);
const settings = Object.assign({ music: true, voice: true }, store.get('ntp_settings', {}));
const saveSettings = () => store.set('ntp_settings', settings);

// ---------- characters ----------
function baseName(p) {
  const n = p.split(/[\\/]/).pop().replace(/\.[^.]+$/, '').replace(/\(.*?\)/g, '').replace(/[_-]+/g, ' ').trim();
  return n.charAt(0).toUpperCase() + n.slice(1);
}
const CHARS = [];
function addChar(def) {
  const c = Object.assign({ signature: 'barbell', skin: '#e0ac80', gloves: '#151515', shorts: '#1e3a8a', trim: '#f5c518', locked: 0 }, def);
  c.name = def.name || baseName(def.file || 'Fighter');
  c.key = c.name.toLowerCase().replace(/[^a-z0-9]/g, '');
  c.enabled = def.enabled !== false;
  c.img = new Image(); c.ok = false;
  c.img.onload = () => { c.ok = true; };
  c.img.src = def.src || def.file;
  CHARS.push(c);
  return c;
}
(window.CHARACTERS || []).forEach(addChar);
const isLocked = c => c.locked && totalWins < c.locked;
const playable = c => c && c.enabled && !isLocked(c);

const SIGNATURES = {
  chair:    { name: 'HERMAN MILLER CHAIR', shout: 'HERMAN MILLER!', voice: 'Herman Miller!', fatal: 'A giant Herman Miller chair falls from the sky',
              desc: 'Lifts a GIANT Herman Miller chair over his head and hurls it. Huge hit, knocks down.' },
  foosball: { name: 'FOOSBALL TABLE', shout: 'FOOSBALL!', voice: 'Foosball!', fatal: 'A giant foosball shot - GOOOAL!',
              desc: 'Rips a whole foosball table off the floor and throws it. Balls fly everywhere.' },
  barbell:  { name: '200 KG BARBELL', shout: '200 KG!', voice: 'Two hundred kilos!', fatal: 'Rocket uppercut', desc: 'Lifts a 200 kg barbell and throws it.' },
  probaj:   { name: 'PROOOBAJJ KICK', shout: 'PROOOBAJJ!', voice: 'Prooooobaj!', fatal: 'Rocket uppercut', desc: 'Ronaldo stance, run-up and a power kick. SIUUU!' },
  tokens:   { name: 'AI AMATERASU', shout: 'AMATERASU.AI', voice: 'Amaterasu', fatal: 'Rocket uppercut', desc: 'A swarm of Claude tokens. Unblockable, burns.' },
  book:     { name: 'HISTORY BOOK', shout: 'HISTORY LESSON!', voice: 'History lesson!', fatal: 'Rocket uppercut', desc: 'Throws the HISTORY book.' },
  beer:     { name: 'BARREL OF BEER', shout: 'GLUG GLUG GLUG', voice: 'Cheers!', fatal: 'Rocket uppercut', desc: 'Drinks a barrel of beer: bigger and stronger for 10 s.' },
};
const sigOf = c => SIGNATURES[c.signature] || SIGNATURES.barbell;
const SIG_CD = 300;      // frames between signature moves
const MAX_HP = 100;
const CORBA_TIME = 60;   // frames spent drinking (a hit interrupts it)
const CORBA_HEAL = 25;   // 25% of max HP, once per match

// ============================================================
//  INPUT  (mouse: left = left punch, right = right punch)
// ============================================================
const keys = {}, pressed = {}, mouse = { x: -1, y: -1, moved: false };
let typedQ = [];
const KEYMAP = {
  left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'],
  lp: ['Mouse0', 'KeyJ'], rp: ['Mouse2', 'KeyK'], heal: ['KeyE'],
};
const BLANK = Object.freeze({ left: false, right: false, up: false, down: false, lp: false, rp: false, heal: false, tLeft: false, tRight: false, tDown: false, tUp: false });
addEventListener('keydown', e => {
  if (!e.repeat) { pressed[e.code] = true; if (/^[a-z]$/i.test(e.key)) typedQ.push(e.key.toLowerCase()); }
  keys[e.code] = true;
  if (/Arrow|Space/.test(e.code)) e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
function toGame(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }
cv.addEventListener('mousedown', e => { [mouse.x, mouse.y] = toGame(e); pressed['Mouse' + e.button] = true; keys['Mouse' + e.button] = true; e.preventDefault(); });
addEventListener('mouseup', e => { keys['Mouse' + e.button] = false; });
cv.addEventListener('mousemove', e => { [mouse.x, mouse.y] = toGame(e); mouse.moved = true; });
cv.addEventListener('contextmenu', e => e.preventDefault());
const hitBox = b => mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h;
const clicked = b => pressed.Mouse0 && hitBox(b);
// mouseOnly: during FINISH HIM the J / K keys are letters for typing the name
function readLocal(mouseOnly) {
  const h = a => a.some(k => keys[k]), p = a => a.some(k => pressed[k]);
  const pp = mouseOnly ? (a => !!pressed[a[0]]) : p;
  return { left: h(KEYMAP.left), right: h(KEYMAP.right), up: h(KEYMAP.up), down: h(KEYMAP.down),
           lp: pp(KEYMAP.lp), rp: pp(KEYMAP.rp), heal: p(KEYMAP.heal),
           tLeft: p(KEYMAP.left), tRight: p(KEYMAP.right), tDown: p(KEYMAP.down), tUp: p(KEYMAP.up) };
}

// ============================================================
//  POSES  (degrees; limb angle 0 = straight down, +90 = forward)
// ============================================================
const POSES = {
  idle:       { tA: 8,   fSh: 55,  fEl: 115, rSh: 40,  rEl: 135, fTh: 22,  fKn: -28,  rTh: -18, rKn: -12 },
  crouch:     { tA: 45,  fSh: 70,  fEl: 105, rSh: 55,  rEl: 120, fTh: 85,  fKn: -125, rTh: 30,  rKn: -125 },
  land:       { tA: 20,  fSh: 60,  fEl: 110, rSh: 45,  rEl: 125, fTh: 45,  fKn: -70,  rTh: -2,  rKn: -55 },
  cblock:     { tA: 35,  fSh: 75,  fEl: 105, rSh: 65,  rEl: 115, fTh: 85,  fKn: -125, rTh: 30,  rKn: -125 },
  block:      { tA: 2,   fSh: 70,  fEl: 110, rSh: 60,  rEl: 120, fTh: 22,  fKn: -28,  rTh: -18, rKn: -12 },
  jab:        { tA: 14,  fSh: 95,  fEl: -3,  rSh: 40,  rEl: 135, fTh: 26,  fKn: -26,  rTh: -22, rKn: -8 },
  cross:      { tA: 22,  fSh: 45,  fEl: 125, rSh: 94,  rEl: 0,   fTh: 32,  fKn: -32,  rTh: -26, rKn: -4 },
  hook:       { tA: 24,  fSh: 80,  fEl: 50,  rSh: 40,  rEl: 135, fTh: 30,  fKn: -30,  rTh: -28, rKn: -4 },
  kick:       { tA: -18, fSh: 45,  fEl: 115, rSh: -10, rEl: 100, fTh: 98,  fKn: -6,   rTh: -8,  rKn: -4 },
  roundhouse: { tA: -28, fSh: 45,  fEl: 115, rSh: -20, rEl: 100, fTh: 125, fKn: -8,   rTh: -12, rKn: -4 },
  uppercut:   { tA: 4,   fSh: 150, fEl: 15,  rSh: 40,  rEl: 130, fTh: 50,  fKn: -60,  rTh: -12, rKn: -50 },
  sweep:      { tA: 50,  fSh: 60,  fEl: 60,  rSh: 20,  rEl: 90,  fTh: 95,  fKn: 0,    rTh: 20,  rKn: -140 },
  jump:       { tA: 10,  fSh: 55,  fEl: 115, rSh: 40,  rEl: 130, fTh: 70,  fKn: -110, rTh: 20,  rKn: -110 },
  jpunch:     { tA: 20,  fSh: 60,  fEl: 0,   rSh: 30,  rEl: 130, fTh: 70,  fKn: -110, rTh: 20,  rKn: -110 },
  jkick:      { tA: -10, fSh: 50,  fEl: 100, rSh: 0,   rEl: 120, fTh: 55,  fKn: -5,   rTh: 10,  rKn: -100 },
  hit:        { tA: -22, fSh: -10, fEl: 60,  rSh: -25, rEl: 40,  fTh: 10,  fKn: -20,  rTh: -25, rKn: -10 },
  fall:       { tA: -30, fSh: -60, fEl: 20,  rSh: -80, rEl: 20,  fTh: 40,  fKn: -40,  rTh: 20,  rKn: -30 },
  down:       { tA: 0,   fSh: 170, fEl: 10,  rSh: 160, rEl: 15,  fTh: 8,   fKn: -10,  rTh: -4,  rKn: -8 },
  sip:        { tA: -14, fSh: 105, fEl: 75,  rSh: 95,  rEl: 85,  fTh: 22,  fKn: -28,  rTh: -18, rKn: -12 },
  dashR:      { tA: 35,  fSh: 88,  fEl: 0,   rSh: -40, rEl: 20,  fTh: 70,  fKn: -60,  rTh: -50, rKn: -40 },
  win:        { tA: -5,  fSh: 175, fEl: 0,   rSh: 50,  rEl: 120, fTh: 10,  fKn: -5,   rTh: -10, rKn: -5 },
  point:      { tA: -4,  fSh: 172, fEl: 0,   rSh: 30,  rEl: 110, fTh: 22,  fKn: -24,  rTh: -18, rKn: -10 },
  grab:       { tA: 15,  fSh: 85,  fEl: 10,  rSh: 80,  rEl: 15,  fTh: 30,  fKn: -30,  rTh: -25, rKn: -8 },
  liftUp:     { tA: -6,  fSh: 165, fEl: 15,  rSh: 160, rEl: 20,  fTh: 25,  fKn: -20,  rTh: -25, rKn: -10 },
  throwOver:  { tA: 28,  fSh: 100, fEl: 5,   rSh: 95,  rEl: 10,  fTh: 35,  fKn: -30,  rTh: -30, rKn: -5 },
  windBack:   { tA: -12, fSh: -50, fEl: 70,  rSh: 60,  rEl: 110, fTh: 20,  fKn: -20,  rTh: -25, rKn: -10 },
  throwFwd:   { tA: 22,  fSh: 100, fEl: 0,   rSh: 20,  rEl: 120, fTh: 32,  fKn: -32,  rTh: -26, rKn: -4 },
  foos:       { tA: 10,  fSh: 80,  fEl: 15,  rSh: 75,  rEl: 20,  fTh: 22,  fKn: -28,  rTh: -18, rKn: -12 },
  cr7:        { tA: -8,  fSh: 12,  fEl: 5,   rSh: -12, rEl: 5,   fTh: 28,  fKn: -2,   rTh: -28, rKn: -2 },
  bigKick:    { tA: -32, fSh: -30, fEl: 40,  rSh: 60,  rEl: 40,  fTh: 130, fKn: -5,   rTh: -15, rKn: -8 },
  siu:        { tA: -12, fSh: -45, fEl: 0,   rSh: -40, rEl: 0,   fTh: 25,  fKn: -5,   rTh: -25, rKn: -5 },
  drink:      { tA: -25, fSh: 160, fEl: 40,  rSh: 150, rEl: 50,  fTh: 22,  fKn: -28,  rTh: -18, rKn: -12 },
  flex:       { tA: 0,   fSh: 90,  fEl: 90,  rSh: 85,  rEl: 95,  fTh: 30,  fKn: -15,  rTh: -30, rKn: -10 },
  cast:       { tA: 5,   fSh: 95,  fEl: -5,  rSh: 165, rEl: 5,   fTh: 25,  fKn: -25,  rTh: -20, rKn: -10 },
  dizzy:      { tA: 10,  fSh: 5,   fEl: 20,  rSh: -5,  rEl: 15,  fTh: 15,  fKn: -20,  rTh: -15, rKn: -15 },
};
const PKEYS = Object.keys(POSES.idle);

// ============================================================
//  MOVES
//  Mouse strings: L = left punch, R = right punch
//    L jab · R cross · L R L hook · R R body kick · L L R roundhouse · L R R L signature
//    S + L uppercut · S + R sweep · in the air L / R · forward + R up close = throw
// ============================================================
const ATTACKS = {
  jab:        { pose: 'jab',        startup: 4,  active: 3, recover: 9,  dmg: 4,  limb: 'fHand', kb: 2,  stun: 14, type: 'high' },
  cross:      { pose: 'cross',      startup: 6,  active: 3, recover: 12, dmg: 7,  limb: 'rHand', kb: 3,  stun: 17, type: 'high' },
  hook:       { pose: 'hook',       startup: 7,  active: 4, recover: 15, dmg: 9,  limb: 'fHand', kb: 7,  stun: 20, type: 'high', heavy: true },
  bodykick:   { pose: 'kick',       startup: 8,  active: 4, recover: 15, dmg: 9,  limb: 'fToe',  kb: 8,  stun: 20, type: 'mid', heavy: true },
  roundhouse: { pose: 'roundhouse', startup: 10, active: 5, recover: 20, dmg: 13, limb: 'fToe',  kb: 12, launch: -10, knockdown: true, type: 'high', heavy: true },
  uppercut:   { pose: 'uppercut',   startup: 7,  active: 5, recover: 20, dmg: 11, limb: 'fHand', kb: 5,  launch: -15, knockdown: true, type: 'mid', heavy: true },
  sweep:      { pose: 'sweep',      startup: 8,  active: 5, recover: 18, dmg: 8,  limb: 'fToe',  kb: 3,  launch: -6, knockdown: true, type: 'low' },
  jpunch:     { pose: 'jpunch',     startup: 4,  active: 10, recover: 6, dmg: 7,  limb: 'fHand', kb: 5,  stun: 16, type: 'overhead', air: true },
  jkick:      { pose: 'jkick',      startup: 5,  active: 12, recover: 6, dmg: 10, limb: 'fToe',  kb: 7,  stun: 18, type: 'overhead', air: true, heavy: true },
};
const THROW = { dmg: 12, kb: -9, launch: -12, knockdown: true, type: 'throw', heavy: true };
const PROBAJ = { dmg: 18, kb: 24, launch: -16, knockdown: true, spin: true, heavy: true, big: true, type: 'mid' };
const PROJ = {
  chair:   { dmg: 15, kb: 11, launch: -10, knockdown: true, r: 58, vx: 11, vy: -4,  g: 0.35, vr: 0.2,  heavy: true, big: true, type: 'mid' },
  table:   { dmg: 18, kb: 12, launch: -11, knockdown: true, r: 72, vx: 10.5, vy: -9.5, g: 0.5, vr: 0.12, heavy: true, big: true, type: 'mid' },
  book:    { dmg: 10, kb: 7,  stun: 24,   r: 22, vx: 17, vy: -1.5, g: 0.05, vr: 0.35, type: 'mid' },
  barbell: { dmg: 18, kb: 12, launch: -9, knockdown: true, r: 40, vx: 10, vy: -9,  g: 0.55, vr: 0.2,  heavy: true, big: true, type: 'mid' },
  swarm:   { dmg: 4,  kb: 2,  stun: 14,   r: 42, vx: 8.5, vy: 0,   g: 0,    vr: 0,    type: 'unblockable', burn: 210 },
};

// ============================================================
//  GAME STATE
// ============================================================
const G = {
  scene: 'title', phase: 'intro', phaseT: 0, frame: 0, round: 1, wins: [0, 0], time: 0,
  fighters: [], effects: [], projectiles: [], decals: [], hitstop: 0, slowmo: 0, shake: 0, flash: 0, flashColor: '#fff',
  banner: null, combos: [null, null], winner: -1, newUnlock: null, finishT: 0, finisher: -1, lastHow: '',
  cam: STAGE_W / 2, dark: 0, darkT: 0, fat: null, typed: '', cpuType: false, audioOn: false, hover: false,
};

// ============================================================
//  SKELETON (forward kinematics)
// ============================================================
function dir(a) { a *= D2R; return [Math.sin(a), Math.cos(a)]; }
function add(p, d, len) { return [p[0] + d[0] * len, p[1] + d[1] * len]; }
function skeleton(p) {
  const fk = dir(p.fTh), fs = dir(p.fTh + p.fKn), rk = dir(p.rTh), rs = dir(p.rTh + p.rKn);
  const fKneeY = L.TH * fk[1], fFootY = fKneeY + L.SH * fs[1];
  const rKneeY = L.TH * rk[1], rFootY = rKneeY + L.SH * rs[1];
  const low = Math.max(fKneeY, fFootY, rKneeY, rFootY);
  const hip = [0, -low + (p.bob || 0)];
  const ta = p.tA * D2R, u = [Math.sin(ta), -Math.cos(ta)];
  const sh = add(hip, u, L.TORSO);
  const rSh = [sh[0] - 6, sh[1] + 2];
  const head = add(sh, u, L.NECK + L.HRY - 4);
  const fElb = add(sh, dir(p.fSh), L.UA), fHand = add(fElb, dir(p.fSh + p.fEl), L.FA);
  const rElb = add(rSh, dir(p.rSh), L.UA), rHand = add(rElb, dir(p.rSh + p.rEl), L.FA);
  const fKnee = add(hip, fk, L.TH), fAnk = add(fKnee, fs, L.SH), fToe = add(fAnk, dir(p.fTh + p.fKn + 90), L.FOOT);
  const rKnee = add(hip, rk, L.TH), rAnk = add(rKnee, rs, L.SH), rToe = add(rAnk, dir(p.rTh + p.rKn + 90), L.FOOT);
  return { hip, sh, rSh, head, fElb, fHand, rElb, rHand, fKnee, fAnk, fToe, rKnee, rAnk, rToe,
           tA: p.tA, fUA: p.fSh, rUA: p.rSh, fFA: p.fSh + p.fEl, rFA: p.rSh + p.rEl, fShin: p.fTh + p.fKn, rShin: p.rTh + p.rKn };
}
