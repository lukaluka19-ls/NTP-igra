// The wardrobe on the select screen: one row per slot (head, face, top, hands, bottom, feet, stance) with
// arrows for the item and a swatch for its colour, plus RANDOM and READY.

import { W } from '../../../shared/constants/screen.js';
import { KEYMAP } from '../../config/controls.js';
import { PALETTE, SLOTS } from '../../config/wardrobe.js';
import { roundedBox, outline } from '../../../shared/utils/canvas.js';
import { app } from '../../../shared/state/appState.js';
import { itemOf, cycleItem, cycleColor, randomOutfit } from '../../state/outfitState.js';
import { pressed, isPressed, hitBox, clicked } from '../../../shared/engine/InputHandler.js';
import { sfx } from '../../../shared/engine/soundHandler.js';
import { mkText, plainText } from '../../../shared/utils/text.js';
import { goldFrame, drawButton } from './widgets.js';

const PANEL = { x: W / 2 - 250, y: 428, w: 500, h: 204 };
const ROW_TOP = PANEL.y + 51, ROW_GAP = 22;
const LABELS = { head: 'HEAD', face: 'FACE', top: 'TOP', hands: 'HANDS', bottom: 'BOTTOM', feet: 'FEET', stance: 'STANCE' };
const BUTTONS = {
  random: { x: PANEL.x + 382, y: PANEL.y + 60, w: 102, h: 40 },
  ready: { x: PANEL.x + 382, y: PANEL.y + 116, w: 102, h: 52 },
};

function rowRects(i) {
  const y = ROW_TOP + i * ROW_GAP - 10;
  return {
    row: { x: PANEL.x + 12, y, w: 362, h: 20 },
    back: { x: PANEL.x + 98, y, w: 28, h: 20 },
    next: { x: PANEL.x + 274, y, w: 28, h: 20 },
    swatch: { x: PANEL.x + 316, y: y + 2, w: 46, h: 16 },
  };
}

function useKeys(outfit, wardrobe) {
  const slot = SLOTS[wardrobe.slot];
  if (isPressed(KEYMAP.up)) { wardrobe.slot = (wardrobe.slot + SLOTS.length - 1) % SLOTS.length; sfx('tick'); }
  if (isPressed(KEYMAP.down)) { wardrobe.slot = (wardrobe.slot + 1) % SLOTS.length; sfx('tick'); }
  if (isPressed(KEYMAP.left)) { cycleItem(outfit, slot, -1); sfx('tick'); }
  if (isPressed(KEYMAP.right)) { cycleItem(outfit, slot, 1); sfx('tick'); }
  if (pressed.KeyK || pressed.KeyC) { cycleColor(outfit, slot, 1); sfx('tick'); }
}

function useMouse(outfit, wardrobe) {
  SLOTS.forEach((slot, i) => {
    const rects = rowRects(i);
    if (!clicked(rects.row)) return;
    wardrobe.slot = i;
    if (hitBox(rects.back)) cycleItem(outfit, slot, -1);
    else if (hitBox(rects.next)) cycleItem(outfit, slot, 1);
    else if (hitBox(rects.swatch)) cycleColor(outfit, slot, 1);
    sfx('tick');
  });
}

// returns true once the player is dressed
export function updateWardrobe(outfit, wardrobe) {
  useKeys(outfit, wardrobe);
  useMouse(outfit, wardrobe);
  if (clicked(BUTTONS.random) || pressed.KeyR) { Object.assign(outfit, randomOutfit()); sfx('tick'); }
  return clicked(BUTTONS.ready) || pressed.Enter || pressed.Space || pressed.KeyJ;
}

function drawArrow(box, pointsRight) {
  const hovered = hitBox(box);
  if (hovered) app.hover = true;
  plainText(pointsRight ? '▶' : '◀', box.x + box.w / 2, box.y + box.h / 2, 18, hovered ? '#ff6b5a' : '#ffcc00');
}

function drawRow(outfit, slot, i, selected) {
  const rects = rowRects(i), piece = outfit[slot], item = itemOf(slot, piece.item);
  if (selected) roundedBox(rects.row.x, rects.row.y, rects.row.w, rects.row.h, 5, 'rgba(255,204,0,0.16)');
  const y = rects.row.y + rects.row.h / 2;
  plainText(LABELS[slot], PANEL.x + 54, y, 13, selected ? '#ffcc00' : '#bbb');
  drawArrow(rects.back, false);
  plainText(item.name, PANEL.x + 200, y, 15, '#fff');
  drawArrow(rects.next, true);
  if (item.color === undefined) return;
  const swatch = rects.swatch;
  roundedBox(swatch.x, swatch.y, swatch.w, swatch.h, 4, PALETTE[piece.color]);
  outline(hitBox(swatch) ? '#ff6b5a' : '#ffcc00', 2);
  if (hitBox(swatch)) app.hover = true;
}

export function drawWardrobe(outfit, wardrobe) {
  roundedBox(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 6, 'rgba(0,0,0,0.7)');
  goldFrame(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 6, 2.5);
  mkText('WARDROBE', W / 2, PANEL.y + 24, 30, 'gold');
  SLOTS.forEach((slot, i) => drawRow(outfit, slot, i, i === wardrobe.slot));
  drawButton(BUTTONS.random, 'RANDOM', 18);
  drawButton(BUTTONS.ready, 'READY', 24, true);
}

export const WARDROBE_HINT = 'W S: part   ·   A D: item   ·   K: colour   ·   R: random   ·   ENTER: ready   ·   ESC: back';
