// On-screen controls for phones and tablets. They press the same keys and mouse
// buttons as a keyboard and mouse would, so combos, online play and tests are unchanged.

import { app } from '../state/appState.js';
import { G } from '../state/gameState.js';
import { holdCode, releaseCode, typeLetter } from './InputHandler.js';

const byId = id => document.getElementById(id);
const panel = byId('touch'), pad = byId('touchPad'), typeButton = byId('touchType'), nameInput = byId('touchName');

// keep getting this finger's moves even when it slides off the control
function capture(element, event) {
  try { element.setPointerCapture(event.pointerId); } catch { /* the pointer is already gone */ }
}

const BUTTONS = { touchLeft: 'Mouse0', touchRight: 'Mouse2', touchHeal: 'KeyE', touchBreak: 'KeyQ', touchPause: 'KeyP', touchExit: 'Escape', touchDummy: 'KeyT', touchReset: 'Backspace' };
const SPECIAL = ['Mouse0', 'Mouse2', 'Mouse2', 'Mouse0'];
const SUPER = ['Mouse2', 'Mouse0', 'Mouse0', 'Mouse2'];
const SPECIAL_GAP_MS = 70;                 // about 4 frames between the clicks of L R R L
const PAD = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const DEAD_ZONE = 0.3, AXIS = 0.38;        // fractions of the pad's radius

// add ?touch to the address to try the on-screen controls with a mouse
export const isForcedTouch = () => new URLSearchParams(globalThis.location?.search).has('touch');
export const isTouchDevice = () => Boolean(isForcedTouch() || globalThis.matchMedia?.('(pointer: coarse)').matches || globalThis.navigator?.maxTouchPoints > 0);

function bindButton(id, code) {
  const button = byId(id);
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    capture(button, event);
    holdCode(code);
  });
  for (const type of ['pointerup', 'pointercancel']) button.addEventListener(type, () => releaseCode(code));
}

function tapCode(code) {
  holdCode(code);
  setTimeout(() => releaseCode(code), SPECIAL_GAP_MS / 2);
}

function bindSequence(id, codes) {
  byId(id).addEventListener('pointerdown', event => {
    event.preventDefault();
    codes.forEach((code, i) => setTimeout(() => tapCode(code), i * SPECIAL_GAP_MS));
  });
}

// ---------- joystick: slide a thumb anywhere on the pad, 8 directions ----------
let knob = null;

function directionsAt(event) {
  const box = pad.getBoundingClientRect(), radius = box.width / 2;
  const dx = (event.clientX - box.left - radius) / radius, dy = (event.clientY - box.top - radius) / radius;
  const active = Math.hypot(dx, dy) > DEAD_ZONE;
  placeKnob(dx, dy);
  return { up: active && dy < -AXIS, down: active && dy > AXIS, left: active && dx < -AXIS, right: active && dx > AXIS };
}

function placeKnob(dx, dy) {
  if (!knob) {
    knob = document.createElement('div');
    knob.className = 'knob';
    pad.append(knob);
  }
  const length = Math.max(1, Math.hypot(dx, dy)), size = pad.offsetWidth / 2;
  knob.style.left = `${size + dx / length * size * 0.6}px`;
  knob.style.top = `${size + dy / length * size * 0.6}px`;
  knob.hidden = false;
}

function steer(directions) {
  for (const [direction, code] of Object.entries(PAD)) {
    if (directions[direction]) holdCode(code);
    else releaseCode(code);
  }
}

function bindPad() {
  pad.addEventListener('pointerdown', event => {
    event.preventDefault();
    capture(pad, event);
    steer(directionsAt(event));
  });
  pad.addEventListener('pointermove', event => { if (event.buttons || event.pointerType === 'touch') steer(directionsAt(event)); });
  for (const type of ['pointerup', 'pointercancel']) {
    pad.addEventListener(type, () => {
      steer({});
      if (knob) knob.hidden = true;
    });
  }
}

// ---------- FINISH HIM: the phone keyboard types the opponent's name ----------
function bindNameInput() {
  typeButton.addEventListener('pointerdown', event => {
    event.preventDefault();
    nameInput.focus();
  });
  nameInput.addEventListener('input', () => {
    for (const letter of nameInput.value.toLowerCase()) typeLetter(letter);
    nameInput.value = '';
  });
}

// landscape fullscreen, where the phone allows it (Android; iPhones ignore it)
async function enterFullscreen() {
  const page = document.documentElement;
  if (!page.requestFullscreen || document.fullscreenElement) return;
  await page.requestFullscreen({ navigationUI: 'hide' });
  await globalThis.screen?.orientation?.lock?.('landscape');
}

// a browser may refuse fullscreen or the lock; the game then stays as it is
const stayAsIs = () => {};

// pointerup, because a finger going down does not count as the gesture browsers require
function goFullscreenOnFirstTap() {
  const enter = () => enterFullscreen().then(() => removeEventListener('pointerup', enter), stayAsIs);
  addEventListener('pointerup', enter);
}

// turning the phone counts as that gesture too
function goFullscreenOnRotation() {
  const orientation = globalThis.screen?.orientation;
  orientation?.addEventListener('change', () => {
    if (orientation.type.startsWith('landscape')) enterFullscreen().catch(stayAsIs);
  });
}

export function setUpTouchControls() {
  if (!isTouchDevice()) return;
  for (const [id, code] of Object.entries(BUTTONS)) bindButton(id, code);
  bindSequence('touchSpecial', SPECIAL);
  bindSequence('touchSuper', SUPER);
  bindPad();
  bindNameInput();
  goFullscreenOnFirstTap();
  goFullscreenOnRotation();
}

const typingHere = () => G.phase === 'finish' && G.fighters[G.finisher]?.controller.isLocal;

export function showTouchControls(inFight) {
  if (!isTouchDevice()) return;
  const visible = inFight && !app.helpOpen;
  if (panel.hidden === visible) panel.hidden = !visible;
  for (const id of ['touchDummy', 'touchReset']) byId(id).hidden = !G.training;
  const typing = visible && typingHere();
  if (typeButton.hidden === typing) typeButton.hidden = !typing;
  if (!typing && document.activeElement === nameInput) nameInput.blur();
}
