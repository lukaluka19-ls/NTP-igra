// The title screen's background: the dusk of the menus, with the sun behind the name.

import { paintDusk } from '../../../shared/utils/duskBackdrop.js';

export function paintTitle(b, w, h) {
  paintDusk(b, w, h, { sun: { x: w / 2, y: 340, radius: 270 } });
}
