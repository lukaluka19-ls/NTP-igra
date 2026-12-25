// Whether this device can play the 3D fight, for the title screen and for a ?3d address alike. The
// fight has no touch controls: a phone or tablet has no fine pointer, while a laptop with a touch
// screen has its mouse or pad as well.

import { isForcedTouch } from '../../shared/engine/forcedTouch.js';
import { supportsWebGL2 } from '../view/rendering/renderer.js';

const hasFinePointer = () => globalThis.matchMedia?.('(any-pointer: fine)').matches ?? true;

export const canPlay3d = () => !isForcedTouch() && hasFinePointer() && supportsWebGL2();
