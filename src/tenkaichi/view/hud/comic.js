// What the HUD paints in the manner of a comic: speech bubbles, the card of a super and the dimming
// behind it. Painted on whatever context is set, as the shared helpers do.

import { W, H } from '../../../shared/constants/screen.js';
import { cachedSprite, makeLayer } from '../../../shared/utils/cache.js';
import { ctx } from '../../../shared/utils/context.js';
import { roundedBox } from '../../../shared/utils/canvas.js';
import { inkFont, inkText, mkText, wrapLines } from '../../../shared/utils/text.js';
import { CARD_HEIGHT, CARD_WIDTH } from './cutIn.js';
import { pickBubbleWay } from './hudReadouts.js';

const PAPER = '#fff6e0', INK = '#1a0a05', BURST = '#e01b00';
const OUTLINE = 5;

const BUBBLE_WIDTH = 380, BUBBLE_SIZE = 25, BUBBLE_LINE = 31, BUBBLE_PADDING = 22;
const BUBBLE_CLEAR = 92;    // across from the middle of the head, so that the face stays clear
const BUBBLE_TOP = 196;     // below the plates
const BUBBLE_RISE = 48;     // above the middle of a head
const TAIL_TIP = 40, TAIL_DROP = 12, TAIL_HALF = 16, POP_TICKS = 8;    // the tip is by the mouth

const FACE_BOX = 112, FACE_INSET = 6, BURST_RAYS = 14;
const TAG_SIZE = 32, CALL_SIZE = 30, CALL_LINE = 33;

// Where a bubble goes for a head at this point of the picture: to the left of the player's and the
// right of the opponent's, or to the other side of a head too near the edge for that. head: { x, y };
// isRaised: above the heads, as others stand beside this one
export function placeBubble(text, head, side, isRaised = false) {
  const lines = wrapLines(text, BUBBLE_WIDTH - 2 * BUBBLE_PADDING, BUBBLE_SIZE, inkFont(BUBBLE_SIZE));
  const height = lines.length * BUBBLE_LINE + BUBBLE_PADDING;
  const way = pickBubbleWay(head.x, side, BUBBLE_CLEAR + BUBBLE_WIDTH + 12);
  const wanted = way < 0 ? head.x - BUBBLE_CLEAR - BUBBLE_WIDTH : head.x + BUBBLE_CLEAR;
  const x = Math.min(Math.max(wanted, 12), W - 12 - BUBBLE_WIDTH);
  const y = isRaised ? Math.max(head.y - height - BUBBLE_RISE, 12) : Math.min(Math.max(head.y - height / 2, BUBBLE_TOP), H - 160 - height);
  const edge = way < 0 ? x + BUBBLE_WIDTH : x;
  return { lines, x, y, width: BUBBLE_WIDTH, height, edge, tip: { x: head.x + way * TAIL_TIP, y: head.y + TAIL_DROP } };
}

function outline(width = OUTLINE) {
  ctx.lineWidth = width;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function paintTail({ y, height, edge, tip }) {
  const root = y + height / 2;
  ctx.beginPath();
  ctx.moveTo(edge, root - TAIL_HALF);
  ctx.lineTo(tip.x, tip.y);
  ctx.lineTo(edge, root + TAIL_HALF);
  ctx.fillStyle = PAPER;
  ctx.fill();
  outline();
}

// age: ticks since it was said; still: reduced motion is asked for, so it does not pop up
export function paintBubble(bubble, age, still) {
  const pop = still ? 1 : Math.min(1, (age + 1) / POP_TICKS);
  const { lines, x, y, width, height, tip } = bubble;
  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.scale(pop, pop);
  ctx.translate(-tip.x, -tip.y);
  paintTail(bubble);
  roundedBox(x, y, width, height, 16, PAPER);
  outline();
  ctx.fillStyle = PAPER;    // over the outline where the tail leaves the box
  ctx.fillRect(Math.min(Math.max(bubble.edge - 4, x), x + width - 8), y + height / 2 - TAIL_HALF + 4, 8, 2 * TAIL_HALF - 8);
  lines.forEach((line, i) => inkText(line, x + width / 2, y + height / 2 + (i - (lines.length - 1) / 2) * BUBBLE_LINE, BUBBLE_SIZE));
  ctx.restore();
}

// rays behind the head
function paintBurst(x, y, radius) {
  ctx.beginPath();
  for (let i = 0; i < 2 * BURST_RAYS; i++) {
    const angle = i * Math.PI / BURST_RAYS, reach = i % 2 ? radius * 0.68 : radius;
    ctx.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
  }
  ctx.closePath();
  ctx.fillStyle = BURST;
  ctx.fill();
  outline(3);
}

function paintFace(picture, x, y) {
  const fit = (FACE_BOX - FACE_INSET) / Math.max(picture.width, picture.height);
  const width = picture.width * fit, height = picture.height * fit;
  ctx.drawImage(picture, x - width / 2, y - height / 2, width, height);
}

// card: { words, x, y }; picture: the caster's head, or null
export function paintCard({ words, x, y }, picture) {
  const face = { x: x + 6 + FACE_BOX / 2, y: y + CARD_HEIGHT / 2 };
  const textLeft = picture ? x + FACE_BOX + 8 : x;
  const textMiddle = (textLeft + x + CARD_WIDTH) / 2;
  const lines = wrapLines(words, x + CARD_WIDTH - textLeft - 16, CALL_SIZE, inkFont(CALL_SIZE));
  ctx.fillStyle = INK;
  ctx.fillRect(x + 7, y + 7, CARD_WIDTH, CARD_HEIGHT);
  ctx.fillStyle = PAPER;
  ctx.fillRect(x, y, CARD_WIDTH, CARD_HEIGHT);
  ctx.beginPath();
  ctx.rect(x, y, CARD_WIDTH, CARD_HEIGHT);
  outline();
  if (picture) {
    paintBurst(face.x, face.y, FACE_BOX / 2);
    paintFace(picture, face.x, face.y);
  }
  mkText('SUPER!', textMiddle, y + 29, TAG_SIZE, 'red');
  lines.forEach((line, i) => inkText(line, textMiddle, y + 80 + (i - (lines.length - 1) / 2) * CALL_LINE, CALL_SIZE));
}

// full in the middle and gone at the edge, to lift the dimming off a fighter
const spotlight = () => cachedSprite('3d|spotlight', () => makeLayer(128, 128, context => {
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(0,0,0,1)');
  gradient.addColorStop(0.7, 'rgba(0,0,0,0.85)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
}, 1));

const SPOT_SPREAD = 1.45;    // of a fighter's box

function liftSpot({ left, top, right, bottom }) {
  const width = (right - left) * SPOT_SPREAD, height = (bottom - top) * SPOT_SPREAD;
  ctx.drawImage(spotlight(), (left + right - width) / 2, (top + bottom - height) / 2, width, height);
}

// Darkens the arena and leaves the fighters lit. Must be the first thing painted.
// opacity: how dark; lit: the boxes about the fighters
export function paintDim(opacity, lit) {
  ctx.fillStyle = `rgba(8,4,14,${opacity})`;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  lit.forEach(liftSpot);
  ctx.restore();
}
