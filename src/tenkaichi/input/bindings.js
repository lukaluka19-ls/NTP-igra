// Keys and gamepad controls of the 3D fight. Edit here to rebind.

export const KEYS = Object.freeze({
  forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  up: ['Space'], down: ['KeyC'], dash: ['ShiftLeft', 'ShiftRight'],
  resume: ['Enter', 'NumpadEnter', 'Mouse0'],
});

export const TAP_DIRECTIONS = Object.freeze(['forward', 'back', 'left', 'right']);
export const DOUBLE_TAP_TICKS = 14;

// button numbers of the standard gamepad layout
export const PAD_BUTTONS = Object.freeze({ up: 0, down: 1, dash: 5, leave: 8, resume: [0, 9] });    // resume: A or Start
export const STICK_DEAD_ZONE = 0.25;
