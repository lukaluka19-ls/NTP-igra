// VS screen before a match.

import { W, H } from '../../shared/constants/screen.js';
import { rnd, pickRandom } from '../../shared/utils/math.js';
import { ctx } from '../../shared/utils/context.js';
import { circlePath, outline, fillDot, roundedBox } from '../../shared/utils/canvas.js';
import { G } from '../state/gameState.js';
import { pressed } from '../../shared/engine/InputHandler.js';
import { sfx } from '../../shared/engine/soundHandler.js';
import { voice } from '../../shared/engine/voiceHandler.js';
import { CHARS } from '../../shared/state/roster.js';
import { drawFaceCircle } from '../entities/fighters/portraits.js';
import { signatureOf } from '../entities/fighters/signatures/registry.js';
import { updateEmbers, drawEmbers, updateFire, drawFire } from '../entities/stage/ambience.js';
import { mkText, plainText, wrapLines, inkText, inkFont } from '../../shared/utils/text.js';
import { registerScene, changeScene } from '../../shared/scenes/registry.js';
import { SEL } from '../state/selectionState.js';
import { banterOf } from '../../shared/state/banter.js';

const VS = { t: 0, lines: [] };
const SILENT_LENGTH = 170;                                     // frames, when nobody has anything to say
const FIRST_LINE = 48, LINE_FRAMES = 135, POP_FRAMES = 9;      // the second line comes LINE_FRAMES after the first
const PITCH = [0.75, 0.35];                                    // so the two computer voices differ
const PORTRAIT = { x: 330, y: 320, radius: 185 };
const BUBBLE = { w: 480, y: 16, h: 96, size: 25, line: 31 };

const length = () => (VS.lines.length ? FIRST_LINE + LINE_FRAMES * VS.lines.length : SILENT_LENGTH);
// online, both screens have to show the same talk: the arena is the one thing already picked for both
const chooser = () => (SEL.online ? list => list[SEL.online.arena.length % list.length] : pickRandom);
const startOf = i => FIRST_LINE + LINE_FRAMES * i;

function enterVersus() {
  VS.t = 0;
  VS.lines = banterOf([CHARS[SEL.p1].key, CHARS[SEL.cpu].key], chooser());
  sfx('gong');
  voice('vs', '');
}

function speak({ side, text, clip }) {
  sfx('tick');
  voice(clip, text, 1.05, PITCH[side], 'sr-RS');
}

function vsStep() {
  G.frame++;
  VS.t++;
  updateFire(7);
  updateEmbers(0.6);
  if (VS.t === 24) sfx('blast');
  VS.lines.forEach((line, i) => { if (VS.t === startOf(i)) speak(line); });
  const skipped = VS.t > 40 && (pressed.Enter || pressed.Space || pressed.Mouse0);
  if (VS.t > length() || skipped) changeScene('fight');
}

function fillHalf(x0, x1, from, to, points) {
  const gradient = ctx.createLinearGradient(x0, 0, x1, 0);
  gradient.addColorStop(0, from);
  gradient.addColorStop(1, to);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.fill();
}

function drawVersusBackground() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  fillHalf(0, W / 2, '#2a0303', '#7a1208', [[0, 0], [W / 2 + 90, 0], [W / 2 - 90, H], [0, H]]);
  fillHalf(W / 2, W, '#08143a', '#020410', [[W / 2 + 90, 0], [W, 0], [W, H], [W / 2 - 90, H]]);
}

function drawLightning() {
  ctx.save();
  ctx.strokeStyle = '#fff';
  ctx.shadowColor = '#9ad8ff';
  ctx.shadowBlur = 25;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(W / 2 + 90, 0);
  for (let y = 0; y <= H; y += 40) ctx.lineTo(W / 2 + 90 - 180 * (y / H) + rnd(-12, 12), y);
  ctx.stroke();
  ctx.restore();
}

// how far (0 to 1) the line of the fighter on that side has popped up; the first stays while the other answers
function popOf(side) {
  const i = VS.lines.findIndex(line => line.side === side);
  return i < 0 ? 0 : Math.min(1, Math.max(0, (VS.t - startOf(i)) / POP_FRAMES));
}

function isTalking(side) {
  const i = VS.lines.findIndex(line => line.side === side), t = VS.t - startOf(i);
  return i >= 0 && t >= 0 && t < Math.min(LINE_FRAMES, VS.lines[i].text.length * 3);
}

// a speech bubble over the portrait, its tail pointing at the face
function drawBubble(side, x) {
  const pop = popOf(side);
  if (!pop) return;
  const { w, y, h, size, line } = BUBBLE, foot = y + h;
  ctx.save();
  ctx.translate(x, foot + 26);
  ctx.scale(pop, pop);
  ctx.translate(-x, -foot - 26);
  roundedBox(x - w / 2, y, w, h, 16, '#fff6e0');
  outline('#1a0a05', 5);
  ctx.beginPath();
  ctx.moveTo(x - 20, foot - 1);
  ctx.lineTo(x + (side ? -8 : 8), foot + 26);
  ctx.lineTo(x + 20, foot - 1);
  ctx.fillStyle = '#fff6e0';
  ctx.fill();
  outline('#1a0a05', 5);
  ctx.fillRect(x - 17, foot - 6, 34, 8);
  const lines = wrapLines(VS.lines.find(entry => entry.side === side).text, w - 44, size, inkFont(size));
  lines.forEach((text, i) => inkText(text, x, y + h / 2 + (i - (lines.length - 1) / 2) * line, size));
  ctx.restore();
}

function drawPortrait(character, x, side) {
  const { radius } = PORTRAIT, y = PORTRAIT.y + (isTalking(side) ? Math.abs(Math.sin(VS.t * 0.35)) * -7 : 0);
  ctx.save();
  ctx.shadowColor = '#000';
  ctx.shadowBlur = 30;
  fillDot(x, y, radius + 10, '#000');
  ctx.restore();
  drawFaceCircle(character, x, y, radius);
  const gold = ctx.createLinearGradient(x - radius, y - radius, x + radius, y + radius);
  gold.addColorStop(0, '#ffe58a');
  gold.addColorStop(0.5, '#8a5a08');
  gold.addColorStop(1, '#ffd24a');
  circlePath(x, y, radius + 4);
  outline(gold, 12);
}

function drawVersusBadge(t) {
  if (t <= 20) return;
  const zoom = t < 30 ? 2.5 - 1.5 * ((t - 20) / 10) : 1 + Math.sin(t * 0.2) * 0.03;
  ctx.save();
  ctx.translate(W / 2 + rnd(-2, 2), 330 + rnd(-2, 2));
  ctx.scale(zoom, zoom);
  ctx.shadowColor = '#ff3a00';
  ctx.shadowBlur = 50;
  mkText('VS', 0, 0, 190, 'red');
  ctx.restore();
}

function renderVS() {
  const t = VS.t, player = CHARS[SEL.p1], opponent = CHARS[SEL.cpu];
  const slide = Math.pow(1 - Math.min(1, t / 22), 3);
  const leftX = PORTRAIT.x - slide * 600, rightX = W - PORTRAIT.x + slide * 600;
  drawVersusBackground();
  drawFire();
  drawLightning();
  drawPortrait(player, leftX, 0);
  drawPortrait(opponent, rightX, 1);
  mkText(player.name.toUpperCase(), leftX, 580, 64, 'gold');
  mkText(opponent.name.toUpperCase(), rightX, 580, 64, 'red');
  plainText('★ ' + signatureOf(player).name, leftX, 630, 16, '#ffcc00');
  plainText('★ ' + signatureOf(opponent).name, rightX, 630, 16, '#ff8a65');
  drawVersusBadge(t);
  drawEmbers();
  drawBubble(0, leftX);
  drawBubble(1, rightX);
  if (t > 40) plainText('click to skip', W / 2, 700, 12, 'rgba(255,255,255,0.4)');
}

registerScene('vs', { enter: enterVersus, update: vsStep, render: renderVS });
