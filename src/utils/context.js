'use strict';
// The canvas and the context currently being drawn to.

const cv = document.getElementById('game');
const mainCtx = cv.getContext('2d', { alpha: false });
let ctx = mainCtx, RES = 1;
