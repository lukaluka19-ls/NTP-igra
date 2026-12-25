// Keys, mouse buttons and gamepad controls of the 3D fight. Edit here to rebind, and in the table of
// the pause dialog in index.html and in README.md.
// Eight things have no binding of their own (the rules are in sim/):
//   an aimed smash:              up, down, left or right held as a smash is let go
//   the point-blank blast:       shot once a blow of a combo has landed
//   the vanish:                  a fresh tap of block, left or right held, just before a blow
//   the throw, and its break:    melee and kick together
//   PERSONAL SPACE, the shove:   melee while block is held
//   REPLY ALL:                   a fresh tap of block as a chase blow lands on you
//   overtime:                    charge held on with a full bar
//   the clash of two big shots:  melee, again and again

export const KEYS = Object.freeze({
  forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  up: ['Space'], down: ['KeyC'], dash: ['ShiftLeft', 'ShiftRight'],
  melee: ['Mouse0', 'KeyJ'], kick: ['Mouse2', 'KeyK'], shot: ['KeyE'], charge: ['KeyI'], block: ['KeyL'], heal: ['KeyH'],
  signature: ['KeyU'], super: ['KeyO'], nextTarget: ['Tab'], prevTarget: ['KeyQ'],
  pause: ['KeyP', 'Escape'],
});

export const TAP_DIRECTIONS = Object.freeze(['forward', 'back', 'left', 'right']);
export const DOUBLE_TAP_TICKS = 14;

// button numbers of the standard gamepad layout: A, B, RB, X, Y, LT, LB, D-pad up, left and right, RT, Back and
// Start, and R3, the right stick pressed in.
// super: both of LT and RT, which asks for the signature too, for when there is too little energy
export const PAD_BUTTONS = Object.freeze({
  up: 0, down: 1, dash: 5, melee: 2, kick: 3, shot: 11, charge: 6, block: 4, heal: 12, signature: 7, super: Object.freeze([6, 7]),
  prevTarget: 14, nextTarget: 15,
  leave: 8, pause: [8, 9],     // leave: while there is no fight to pause
});
// on the title screen: A and Start press PLAY
export const TITLE_BUTTONS = Object.freeze({ play: [0, 9] });
// in the pause and end dialogs: A, and the D-pad
export const MENU_BUTTONS = Object.freeze({ confirm: [0], previous: [12, 14], next: [13, 15] });
// keys that do not skip the entrance, having a use of their own; of a gamepad it is the pause buttons
export const KEPT_KEYS = Object.freeze([...KEYS.pause, 'KeyM']);
// the replay of an ending, with nothing to pause, is skipped by those too
export const REPLAY_KEPT_KEYS = Object.freeze(['KeyM']);
// nor do those of the browser and the system: Alt, Ctrl, Meta, Tab, the F-keys and the media keys
export const SYSTEM_KEYS = /^((Alt|Control|Meta|OS)(Left|Right)|Tab|F\d+|(Audio)?Volume\w+|(Media|Browser|Launch)\w+)$/;
// on the select screen: A picks, B steps back, X changes how many fight, Y the arena, Back leaves, and the D-pad moves
// through the grid
export const GRID_BUTTONS = Object.freeze({
  confirm: [0], back: [1], size: [2], arena: [3], leave: [8], up: [12], down: [13], left: [14], right: [15],
});
export const MENU_SCROLL_AXIS = 3;    // the right stick, up and down, scrolls a dialog that does not fit
export const MENU_STICK_PUSH = 0.6;    // how far the left stick has to go to move in a menu or the grid
export const STICK_DEAD_ZONE = 0.25;
