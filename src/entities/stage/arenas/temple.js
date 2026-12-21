// The temple courtyard at dusk.

import { registerArena } from './registry.js';
import { paintSky, paintMoonlessSky, paintMountains } from '../paintSky.js';
import { paintWall, TORCHES } from '../paintWall.js';
import { paintFloorBase } from '../paintFloor.js';

registerArena('temple', {
  name: 'THE TEMPLE',
  sky: (b, w, h, moonAlpha) => (moonAlpha ? paintSky : paintMoonlessSky)(b, w, h),
  far: paintMountains,
  near: paintWall,
  floor: paintFloorBase,
  torches: () => TORCHES,
  fog: '60,20,15', floorLines: 'rgba(0,0,0,0.45)', embers: 0.3,
});
