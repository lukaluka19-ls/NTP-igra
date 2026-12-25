// Keyboard and mouse. keys = held, pressed = went down since the last step.

import { W, H } from '../constants/game.js';
import { KEYMAP } from '../config/controls.js';
import { cv } from '../utils/context.js';
import { app } from '../state/appState.js';

// ============================================================
//  INPUT  (mouse: left = left punch, right = right punch)
//  keys    = currently held
//  pressed = went down since the last simulation step
// ============================================================
export const keys = {}, pressed = {}, mouse = { x: -1, y: -1, moved: false };
export let typedQ = [];
export function typeLetters(text) { typedQ = text.split(''); }

// for on-screen buttons: the same as pressing and releasing a key or mouse button
export function holdCode(code) {
  if (!keys[code]) pressed[code] = true;
  keys[code] = true;
}
export function releaseCode(code) { keys[code] = false; }
export function typeLetter(letter) { if (/^[a-z]$/.test(letter)) typedQ.push(letter); }
const isHeld = codes => codes.some(code => keys[code]);
export const isPressed = codes => codes.some(code => pressed[code]);

// presses on the page's own buttons and dialog are theirs, not the game's
const isForPage = event => Boolean(event.target?.closest?.('#playOnline, #titleButtons, dialog, #touch, #load3d'));
// except the 3D mode's keys that work also while its panel has focus: leave, and music on or off
const PANEL_KEYS = ['Escape', 'KeyM'];
const passesPanel = event => PANEL_KEYS.includes(event.code) && Boolean(event.target?.closest?.('#load3d'));
// a title button presses itself with these; every other key is still the game's while it has focus
export const ACTIVATION_KEYS = ['Enter', 'NumpadEnter', 'Space'];
const passesTitle = event => !ACTIVATION_KEYS.includes(event.code) && Boolean(event.target?.closest?.('#titleButtons'));

function pressKey(event) {
  if (isForPage(event) && !passesPanel(event) && !passesTitle(event)) return;
  if (!event.repeat) {
    pressed[event.code] = true;
    if (/^[a-z]$/i.test(event.key)) typedQ.push(event.key.toLowerCase());
  }
  keys[event.code] = true;
  if (/Arrow|Space/.test(event.code)) event.preventDefault();
}
function releaseKey(event) { keys[event.code] = false; }

function releaseAll() {
  for (const code in keys) keys[code] = false;
  clearPressed();
}

function toGamePoint(event) {
  const rect = cv.getBoundingClientRect();
  return [(event.clientX - rect.left) / rect.width * W, (event.clientY - rect.top) / rect.height * H];
}

// listens on the whole window, so clicks in the black bars still punch
function pressMouse(event) {
  if (app.helpOpen || isForPage(event)) return;
  if (event.type === 'mousedown' && event.timeStamp - lastTouch < 1000) return;   // Android repeats a tap as a click
  [mouse.x, mouse.y] = toGamePoint(event);
  pressed['Mouse' + event.button] = true;
  keys['Mouse' + event.button] = true;
  event.preventDefault();
}
function releaseMouse(event) { keys['Mouse' + event.button] = false; }

// iPhones send no mouse events for taps on a page like this one, so a tap is read as a left click here
let lastTouch = -Infinity;
function pressTouch(event) {
  if (event.pointerType === 'mouse') return;
  lastTouch = event.timeStamp;
  pressMouse(event);
}
function releaseTouch(event) { if (event.pointerType !== 'mouse') releaseMouse(event); }

function moveMouse(event) {
  [mouse.x, mouse.y] = toGamePoint(event);
  mouse.moved = true;
}
// iPhones zoom on two quick taps despite the CSS; cancelling touchend stops that, but also the tap's click
const needsClick = event => Boolean(event.target?.closest?.('#playOnline, #titleButtons, dialog, #help, #load3d'));
function blockTapZoom(event) { if (!needsClick(event)) event.preventDefault(); }

addEventListener('touchend', blockTapZoom, { passive: false });
addEventListener('keydown', pressKey);
addEventListener('keyup', releaseKey);
addEventListener('blur', releaseAll);
addEventListener('mouseup', releaseMouse);
addEventListener('mousedown', pressMouse);
addEventListener('mousemove', moveMouse);
addEventListener('pointerdown', pressTouch);
addEventListener('pointerup', releaseTouch);
addEventListener('pointercancel', releaseTouch);
addEventListener('contextmenu', event => { if (!isForPage(event)) event.preventDefault(); });   // right-click can paste a party code
export const hitBox = box => mouse.x >= box.x && mouse.x <= box.x + box.w && mouse.y >= box.y && mouse.y <= box.y + box.h;
export const clicked = box => pressed.Mouse0 && hitBox(box);

export function clearPressed() {
  for (const code in pressed) delete pressed[code];
  typedQ = [];
}

// everything the player at this computer did since the last step, small enough to send over a network
export function sampleFrame() {
  const click = codes => Boolean(pressed[codes[0]]);
  const punchKey = codes => isPressed(codes.slice(1));
  return {
    left: isHeld(KEYMAP.left), right: isHeld(KEYMAP.right), up: isHeld(KEYMAP.up), down: isHeld(KEYMAP.down),
    tLeft: isPressed(KEYMAP.left), tRight: isPressed(KEYMAP.right), tDown: isPressed(KEYMAP.down), tUp: isPressed(KEYMAP.up),
    lp: click(KEYMAP.lp), rp: click(KEYMAP.rp), keyLp: punchKey(KEYMAP.lp), keyRp: punchKey(KEYMAP.rp),
    heal: isPressed(KEYMAP.heal), burst: isPressed(KEYMAP.burst), typed: typedQ.join(''),
    rematch: Boolean(pressed.Enter || pressed.Space || pressed.Mouse0),
  };
}
