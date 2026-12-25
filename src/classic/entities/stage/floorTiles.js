// A tiled floor that scrolls with the camera, for arenas with a `tile`.

import { W, H } from '../../../shared/constants/screen.js';
import { FLOOR_Y } from '../../constants/stage.js';
import { fillPolygon } from '../../../shared/utils/canvas.js';

export const TILE = 120;                          // stage pixels
export const FAR_SCALE = 0.62, NEAR_SCALE = 1.6;  // how much the floor scrolls at the wall and at the bottom of the screen
const ROWS = 7;

const yAt = scale => FLOOR_Y + (H - FLOOR_Y) * (scale - FAR_SCALE) / (NEAR_SCALE - FAR_SCALE);
// rows of the same depth, so they look taller the nearer they are
const EDGES = Array.from({ length: ROWS + 1 }, (_, i) => 1 / (1 / FAR_SCALE + (1 / NEAR_SCALE - 1 / FAR_SCALE) * i / ROWS));

// colorAt(column, row): row 0 is at the wall
export function paintFloorTiles(b, cam, colorAt) {
  const xAt = (column, scale) => W / 2 + (column * TILE - cam) * scale;
  for (let row = 0; row < ROWS; row++) {
    const far = EDGES[row], near = EDGES[row + 1], reach = W / 2 / far + TILE;
    for (let column = Math.floor((cam - reach) / TILE); column * TILE < cam + reach; column++) {
      fillPolygon(b, colorAt(column, row), [[xAt(column, far), yAt(far)], [xAt(column + 1, far), yAt(far)], [xAt(column + 1, near), yAt(near) + 0.5], [xAt(column, near), yAt(near) + 0.5]]);
    }
  }
}
