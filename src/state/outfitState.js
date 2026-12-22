// Outfits: what each fighter wears. Only drawing reads them, so they never touch the fight.

import { WARDROBE, PALETTE, SLOTS, PLAIN_OUTFIT } from '../config/wardrobe.js';
import { store } from '../utils/storage.js';

const SAVE_KEY = 'ntp-outfit';

export const itemOf = (slot, key) => WARDROBE[slot].find(item => item.key === key) || WARDROBE[slot][0];

const validColor = color => Number.isInteger(color) && color >= 0 && color < PALETTE.length;

// anything from storage or the network, made safe to draw
export function cleanOutfit(raw) {
  const outfit = {};
  for (const slot of SLOTS) {
    const piece = raw?.[slot];
    const item = itemOf(slot, piece?.item).key;
    outfit[slot] = { item, color: validColor(piece?.color) ? piece.color : itemOf(slot, item).color ?? 0 };
  }
  return outfit;
}

export const savedOutfit = () => cleanOutfit(store.get(SAVE_KEY, PLAIN_OUTFIT));
export const saveOutfit = outfit => store.set(SAVE_KEY, outfit);

const wrap = (value, count) => (value + count) % count;

export function cycleItem(outfit, slot, step) {
  const items = WARDROBE[slot];
  const next = items[wrap(items.findIndex(item => item.key === outfit[slot].item) + step, items.length)];
  outfit[slot] = { item: next.key, color: next.color ?? 0 };
}

export function cycleColor(outfit, slot, step) {
  outfit[slot] = { ...outfit[slot], color: wrap(outfit[slot].color + step, PALETTE.length) };
}

// for the CPU: each slot has an even chance of staying empty (cosmetic, so Math.random is fine)
export function randomOutfit() {
  const outfit = {};
  for (const slot of SLOTS) {
    const items = WARDROBE[slot];
    const item = Math.random() < 0.5 ? items[0] : items[1 + Math.floor(Math.random() * (items.length - 1))];
    outfit[slot] = { item: item.key, color: Math.random() < 0.5 ? item.color ?? 0 : Math.floor(Math.random() * PALETTE.length) };
  }
  return outfit;
}

// the pieces of cloth tinted onto the body sprites, with their colours
export function outfitPieces(outfit) {
  return SLOTS.map(slot => {
    const piece = outfit?.[slot] || PLAIN_OUTFIT[slot];
    return { slot, ...itemOf(slot, piece.item), paint: PALETTE[piece.color] || PALETTE[0] };
  }).filter(piece => piece.key !== 'none');
}

export const outfitKey = outfit => SLOTS.map(slot => `${outfit?.[slot]?.item || 'none'}${outfit?.[slot]?.color ?? 0}`).join('.');
