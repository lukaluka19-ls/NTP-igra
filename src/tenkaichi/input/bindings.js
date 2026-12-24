// Keys, mouse buttons and gamepad controls of the 3D fight. Edit here to rebind.

export const KEYS = Object.freeze({
  forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  up: ['Space'], down: ['KeyC'], dash: ['ShiftLeft', 'ShiftRight'],
  melee: ['Mouse0', 'KeyJ'], shot: ['Mouse2', 'KeyK'], charge: ['KeyE'], block: ['KeyF'], heal: ['KeyH'],
  resume: ['Enter', 'NumpadEnter', 'Mouse0'],
});

export const TAP_DIRECTIONS = Object.freeze(['forward', 'back', 'left', 'right']);
export const DOUBLE_TAP_TICKS = 14;

// button numbers of the standard gamepad layout: A, B, RB, X, Y, LT, LB, D-pad up
export const PAD_BUTTONS = Object.freeze({
  up: 0, down: 1, dash: 5, melee: 2, shot: 3, charge: 6, block: 4, heal: 12,
  leave: 8, resume: [0, 9],    // resume: A or Start
});
export const STICK_DEAD_ZONE = 0.25;
