// The shape of each body part, as data: outline, muscles and the lines between them.
//
// A part lies along its bone: t runs from the first joint (0) to the second (length), and x points to the front of
// the limb (the belly, the shin, the biceps) when it hangs straight down. The foot lies along its sole: t runs from
// the ankle to the toes and x points up.
//
// profile  [t, front half-width, back half-width]; rows past the joints round the ends off
// muscles  [x, t, radius across, radius along, height in px, tilt in degrees]
// grooves  { line: [[x, t], ...], width, depth }; a negative depth is a ridge, as for a vein or the shin bone
// fade     [from, to] at an end that melts into the part under it: opaque at the first, gone at the second

import { L } from '../../constants/poses.js';

export const PARTS = {
  torso: {
    length: L.TORSO, flip: true, topLight: 0.26,
    // where a shirt ends at the top: up the back to the base of the neck, lower in front
    neckline: { back: 98, front: 87 },
    profile: [[-18, 14, 16], [-10, 19, 24], [0, 20, 25.5], [12, 18.5, 23], [26, 18.5, 22.5], [40, 21.5, 25], [54, 27, 27.5], [66, 30, 28], [76, 28, 28], [84, 20, 25], [89, 14.5, 20], [94, 11.5, 14.5], [103, 10.5, 11.5], [112, 9, 9]],
    fades: [],
    shorts: [-20, 16], waistband: [9, 16],
    chinShade: [90, 104],
    muscles: [
      [11, 67, 17, 13, 4.2, -14], [26, 68, 8, 11, 2.6, 8],                                     // chest
      [9.5, 47, 6.2, 5.2, 1.9], [9.2, 36.5, 6.2, 5.2, 1.9], [8.6, 26, 6, 5.4, 1.6],            // abs, the near row
      [18.5, 47, 4.6, 5, 1.4], [17, 36.5, 4.4, 5, 1.4], [16, 26, 4.2, 5, 1.2],                 // and the far one
      [-4, 27, 9, 14, 1.8, 12], [-3, 53, 7, 3.6, 0.8, 28], [-1.5, 46, 6.5, 3.4, 0.75, 28], [0, 39.5, 6, 3.2, 0.6, 28],   // side, ribs
      [-15, 54, 11, 25, 3.4, 8], [-13, 74, 11, 10, 2.4, 20], [-12, 90, 9, 11, 1.8, 35],        // back, shoulder blade, neck
      [5, 100, 3, 13, 1.6, -16],
    ],
    grooves: [
      { line: [[-3, 59], [5, 55], [14, 54.5], [21, 57]], width: 2.2, depth: 1.5 },              // under the chest
      { line: [[21, 57], [21.5, 66], [19, 77]], width: 1.8, depth: 1.1 },                      // breastbone
      { line: [[14, 53], [13.4, 40], [12.4, 18]], width: 1.5, depth: 1.1 },                    // middle of the belly
      { line: [[3, 52], [2.6, 36], [4, 20], [9, 10]], width: 2, depth: 0.9 },                  // side of the abs
      { line: [[0, 83], [9, 81], [19, 82.5]], width: 1.4, depth: -1.1 },                       // collarbone
      { line: [[-6, 70], [-7, 52], [-3, 36]], width: 2.4, depth: 0.9 },
      { line: [[-21, 76], [-22, 50], [-20, 16]], width: 2.4, depth: 1 },                       // spine
    ],
    marks: [[14.5, 62, 2.1, 0.34], [12.6, 22, 1.3, 0.55]],                                     // nipple, navel
  },
  upperArm: {
    length: L.UA,
    profile: [[-13, 9, 9], [-7, 14, 13.5], [2, 15.5, 14.5], [10, 14, 13.5], [20, 13.4, 13], [30, 11.8, 11.4], [38, 9.4, 9.8], [45, 8.8, 9.2], [52, 7.5, 7.5]],
    fades: [[-6, -13], [40, 51]],
    muscles: [
      [1, 1, 14.5, 16, 3.4], [6.5, 23, 8, 14, 3, -5], [-7.5, 19, 7, 15, 2.6, 6], [-5, 33, 4.5, 8, 1.2],
    ],
    grooves: [
      { line: [[13, 9], [5, 15], [0, 19]], width: 1.8, depth: 1.3 }, { line: [[-12, 9], [-5, 14], [0, 19]], width: 1.8, depth: 1.1 },
      { line: [[0, 19], [0.6, 29], [2, 39]], width: 1.8, depth: 1.3 }, { line: [[7, 14], [9, 24], [6, 36]], width: 0.9, depth: -0.45 },
    ],
  },
  foreArm: {
    length: L.FA,
    profile: [[-9, 6, 7], [-3, 8.8, 9.6], [6, 11, 10.4], [15, 10.4, 9.8], [26, 8, 8], [36, 6.3, 6.3], [43, 6, 6], [48, 5, 5]],
    fades: [],
    muscles: [[4, 10, 7, 15, 2.4, -6], [-5, 11, 5.5, 14, 1.9, 6], [-7, -1, 4, 4, 1.2]],
    grooves: [
      { line: [[-1, 1], [-1.5, 14], [0, 30]], width: 1.5, depth: 1 }, { line: [[3, 22], [2, 32], [1.5, 42]], width: 1, depth: -0.5 },
      { line: [[7, 8], [4, 18], [5, 28], [3, 38]], width: 0.8, depth: -0.42 },
    ],
  },
  thigh: {
    length: L.TH,
    profile: [[-18, 10, 11], [-8, 17, 18], [4, 18.5, 18.5], [18, 18.4, 17], [32, 16.8, 15], [44, 14, 12.6], [53, 11.8, 11], [60, 11, 10.4], [67, 8, 8]],
    fades: [[3, -9], [57, 67]],
    shorts: [-20, L.TH * 0.78],
    muscles: [[8, 22, 9, 25, 3, -4], [-1, 34, 6, 17, 1.8, 5], [8.5, 45, 5.5, 8.5, 2, -10], [-9, 26, 7.5, 24, 2.6, 4], [5.5, 58, 6, 6, 2.2]],
    grooves: [
      { line: [[-4, 6], [-4.5, 28], [-3, 48]], width: 2, depth: 1.3 }, { line: [[3, 16], [3.5, 32], [2, 46]], width: 1.6, depth: 0.8 },
      { line: [[-1, 55], [2, 51], [9, 51.5]], width: 1.5, depth: 0.9 },
    ],
  },
  shin: {
    length: L.SH,
    profile: [[-10, 8, 8], [-3, 10.6, 10], [6, 9.6, 12], [15, 8.6, 14], [25, 7.8, 12.6], [36, 6.6, 8.8], [47, 5.6, 6.4], [55, 6, 6.8], [62, 5.5, 6]],
    fades: [[55, 62]],
    muscles: [[-7, 15, 7, 15, 3, 4], [2, 17, 5, 17, 1.5, -3], [5, -1, 5, 5, 1.6], [0, 54, 4, 4.4, 1]],
    grooves: [
      { line: [[-2, 6], [-1.6, 22], [-3, 36]], width: 1.7, depth: 1.1 }, { line: [[7, 6], [6.2, 26], [4.4, 46]], width: 1.5, depth: -0.5 },
      { line: [[-5, 36], [-4, 46], [-4.4, 56]], width: 1.5, depth: -0.7 },
    ],
  },
  foot: {
    length: 26, lying: true, topLight: 0,
    profile: [[-12, 1, 6], [-10, 5, 10.5], [-5, 8, 12], [2, 8, 12], [8, 4.6, 11.2], [14, 0.8, 11.2], [19, -2.4, 12], [24, -4.6, 12], [28, -7, 11.2]],
    fades: [],
    muscles: [[0, 1, 5, 5, 0.9], [-6, -7, 6, 5, 1.4], [-5, 17, 6, 6, 1.4], [-8.5, 24.5, 3.4, 3, 1.2]],
    grooves: [
      { line: [[-5, 21], [-10, 21.6]], width: 0.9, depth: 0.9 }, { line: [[-7, 24.4], [-11, 24.8]], width: 0.8, depth: 0.7 },
      { line: [[3, 7], [-1, 13], [-3, 19]], width: 0.9, depth: -0.5 }, { line: [[-9, -4], [-9.5, 6], [-9, 13]], width: 1.8, depth: 0.7 },
    ],
  },
};

// a smooth curve through the profile rows: [front, back] at t
export function widthsAt(part, t) {
  const rows = part.profile, last = rows.length - 1;
  if (t <= rows[0][0]) return [rows[0][1], rows[0][2]];
  if (t >= rows[last][0]) return [rows[last][1], rows[last][2]];
  const i = rows.findIndex(([row]) => row > t) - 1;
  const [a, b, c, d] = [rows[Math.max(0, i - 1)], rows[i], rows[i + 1], rows[Math.min(last, i + 2)]];
  const s = (t - b[0]) / (c[0] - b[0]);
  return [1, 2].map(k => {
    const inward = (c[k] - a[k]) / 2, outward = (d[k] - b[k]) / 2, step = c[k] - b[k];
    return b[k] + s * (inward + s * (3 * step - 2 * inward - outward + s * (inward + outward - 2 * step)));
  });
}
