// The canvas and the context currently being drawn to.

export const cv = document.getElementById('game');
export const mainCtx = cv.getContext('2d', { alpha: false });
export let ctx = mainCtx, RES = 1;
export function setContext(next) { ctx = next; }
export function setResolution(next) { RES = next; }
