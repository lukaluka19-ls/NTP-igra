// The keys and mouse of this computer as the 2D game's input packet.

import { keys, pressed, isPressed, typedQ } from '../../../shared/engine/InputHandler.js';
import { KEYMAP } from '../../config/controls.js';

const isHeld = codes => codes.some(code => keys[code]);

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
