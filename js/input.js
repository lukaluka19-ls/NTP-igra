'use strict';
// ============================================================
//  INPUT  (mouse: left = left punch, right = right punch)
//  keys    = currently held
//  pressed = went down since the last simulation step
// ============================================================
const keys = {}, pressed = {}, mouse = { x: -1, y: -1, moved: false };
let typedQ = [];
const KEYMAP = {
  left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'],
  lp: ['Mouse0', 'KeyJ'], rp: ['Mouse2', 'KeyK'], heal: ['KeyE'],
};
const BLANK = Object.freeze({ left: false, right: false, up: false, down: false, lp: false, rp: false, heal: false, tLeft: false, tRight: false, tDown: false, tUp: false });

const isHeld = codes => codes.some(code => keys[code]);
const isPressed = codes => codes.some(code => pressed[code]);

function pressKey(event) {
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
  if (helpOpen) return;
  [mouse.x, mouse.y] = toGamePoint(event);
  pressed['Mouse' + event.button] = true;
  keys['Mouse' + event.button] = true;
  event.preventDefault();
}
function releaseMouse(event) { keys['Mouse' + event.button] = false; }
function moveMouse(event) {
  [mouse.x, mouse.y] = toGamePoint(event);
  mouse.moved = true;
}

addEventListener('keydown', pressKey);
addEventListener('keyup', releaseKey);
addEventListener('blur', releaseAll);
addEventListener('mouseup', releaseMouse);
addEventListener('mousedown', pressMouse);
addEventListener('mousemove', moveMouse);
addEventListener('contextmenu', event => event.preventDefault());

const hitBox = box => mouse.x >= box.x && mouse.x <= box.x + box.w && mouse.y >= box.y && mouse.y <= box.y + box.h;
const clicked = box => pressed.Mouse0 && hitBox(box);

function clearPressed() {
  for (const code in pressed) delete pressed[code];
  typedQ = [];
}

// mouseOnly: during FINISH HIM the J / K keys are letters for typing the name
function readLocal(mouseOnly) {
  const isPunch = codes => mouseOnly ? Boolean(pressed[codes[0]]) : isPressed(codes);
  return {
    left: isHeld(KEYMAP.left), right: isHeld(KEYMAP.right), up: isHeld(KEYMAP.up), down: isHeld(KEYMAP.down),
    lp: isPunch(KEYMAP.lp), rp: isPunch(KEYMAP.rp), heal: isPressed(KEYMAP.heal),
    tLeft: isPressed(KEYMAP.left), tRight: isPressed(KEYMAP.right), tDown: isPressed(KEYMAP.down), tUp: isPressed(KEYMAP.up),
  };
}
