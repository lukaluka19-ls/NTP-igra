// The arena picker on the select screen: a big picture of the arena under the cursor and a row of small ones.

import { W } from '../../../shared/constants/screen.js';
import { KEYMAP } from '../../config/controls.js';
import { roundedBox } from '../../../shared/utils/canvas.js';
import { ctx } from '../../../shared/utils/context.js';
import { pressed, mouse, isPressed, hitBox, clicked } from '../../../shared/engine/InputHandler.js';
import { sfx } from '../../../shared/engine/soundHandler.js';
import { app } from '../../../shared/state/appState.js';
import { ARENAS } from '../stage/arenas/registry.js';
import { arenaPicture } from '../stage/layers.js';
import { mkText, plainText } from '../../../shared/utils/text.js';
import { inkFrame } from './widgets.js';
import { HOT, INK, TAPE } from '../../../shared/constants/palette.js';

const BIG = { x: W / 2 - 256, y: 138, w: 512, h: 288 };
const ROW_Y = 500, GAP = 8, MAX_TILE = 80, ROW_WIDTH = 608;

const choices = () => [null, ...Object.keys(ARENAS)];              // null: a random one
const nameOf = key => (key ? ARENAS[key].name : 'RANDOM');

function tileRect(i) {
  const count = choices().length, w = Math.min(MAX_TILE, (ROW_WIDTH + GAP) / count - GAP);
  return { x: W / 2 - (count * (w + GAP) - GAP) / 2 + i * (w + GAP), y: ROW_Y, w, h: w * 9 / 16 };
}

function moveTo(picker, i) {
  if (picker.cur === i) return;
  picker.cur = i;
  sfx('tick');
}

// returns true once an arena is picked; pickedArena says which
export function updateArenaPicker(picker) {
  const count = choices().length;
  if (isPressed(KEYMAP.left)) moveTo(picker, (picker.cur + count - 1) % count);
  if (isPressed(KEYMAP.right)) moveTo(picker, (picker.cur + 1) % count);
  const rects = choices().map((key, i) => tileRect(i));
  if (mouse.moved) rects.forEach((rect, i) => { if (hitBox(rect)) moveTo(picker, i); });
  mouse.moved = false;
  const tile = rects.findIndex(rect => clicked(rect));
  if (tile >= 0) moveTo(picker, tile);
  return tile >= 0 || clicked(BIG) || pressed.Enter || pressed.Space || pressed.KeyJ;
}

export const pickedArena = picker => choices()[picker.cur];

function drawPicture(key, { x, y, w, h }, questionSize) {
  if (key) { ctx.drawImage(arenaPicture(key), x, y, w, h); return; }
  ctx.fillStyle = INK;
  ctx.fillRect(x, y, w, h);
  mkText('?', x + w / 2, y + h / 2, questionSize, 'gold');
}

export function drawArenaPicker(picker) {
  const chosen = pickedArena(picker);
  drawPicture(chosen, BIG, 200);
  inkFrame(BIG.x - 4, BIG.y - 4, BIG.w + 8, BIG.h + 8, 8);
  mkText(nameOf(chosen), W / 2, 462, 38, 'gold');
  choices().forEach((key, i) => {
    const rect = tileRect(i);
    if (hitBox(rect)) app.hover = true;
    drawPicture(key, rect, 32);
    const selected = i === picker.cur;
    roundedBox(rect.x - 2, rect.y - 2, rect.w + 4, rect.h + 4, 3);
    ctx.lineWidth = selected ? 6 : 3;
    ctx.strokeStyle = selected ? HOT : INK;
    ctx.stroke();
  });
  if (hitBox(BIG)) app.hover = true;
  plainText('Click an arena, or press ENTER, to continue', W / 2, 582, 21, TAPE);
}

export const ARENA_HINT = 'A D: arena   ·   ENTER: pick   ·   ESC: back';
