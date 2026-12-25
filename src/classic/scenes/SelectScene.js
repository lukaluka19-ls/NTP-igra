// Fighter select (MK3 style grid).

import { W, H } from '../../shared/constants/screen.js';
import { KEYMAP } from '../config/controls.js';
import { clamp, pickRandom } from '../../shared/utils/math.js';
import { ctx } from '../../shared/utils/context.js';
import { drawGlow } from '../../shared/utils/cache.js';
import { circlePath, outline, roundedBox, verticalGradient } from '../../shared/utils/canvas.js';
import { app } from '../../shared/state/appState.js';
import { G } from '../state/gameState.js';
import { totalWins } from '../../shared/state/savedState.js';
import { pressed, mouse, isPressed, hitBox, clicked } from '../../shared/engine/InputHandler.js';
import { sfx } from '../../shared/engine/soundHandler.js';
import { voice } from '../../shared/engine/voiceHandler.js';
import { Music } from '../../shared/engine/musicHandler.js';
import { localController } from '../engine/controllers/localController.js';
import { CHARS, isLocked, playable } from '../../shared/state/roster.js';
import { Fighter } from '../entities/fighters/Fighter.js';
import { drawFighter } from '../entities/fighters/fighterRenderer.js';
import { moveBody } from '../entities/fighters/bodyMotion.js';
import { drawFaceRect } from '../entities/fighters/portraits.js';
import { signatureOf } from '../entities/fighters/signatures/registry.js';
import { stoneBackdrop } from '../../shared/utils/stoneBackdrop.js';
import { updateEmbers, drawEmbers } from '../entities/stage/ambience.js';
import { mkText, plainText, wrapText } from '../../shared/utils/text.js';
import { goldFrame, drawButton } from '../entities/overlays/widgets.js';
import { openHelp, closeHelp } from '../entities/overlays/HelpOverlay.js';
import { updateWardrobe, drawWardrobe, WARDROBE_HINT } from '../entities/overlays/WardrobePanel.js';
import { updateArenaPicker, drawArenaPicker, pickedArena, ARENA_HINT } from '../entities/overlays/ArenaPanel.js';
import { PLAIN_OUTFIT } from '../config/wardrobe.js';
import { cleanOutfit, randomOutfit } from '../state/outfitState.js';
import { registerScene, changeScene } from '../../shared/scenes/registry.js';
import { SEL } from '../state/selectionState.js';
import { online, pickFighter, quitOnline } from '../engine/online/session.js';

const TW = 78, TH = 92, TG = 8, PER_ROW = 7;   // three rows fit above the info box and between the two fighters
const SB = { back: { x: 24, y: 20, w: 130, h: 46 } };

function tileRect(i) {
  const row = Math.floor(i / PER_ROW), inRow = Math.min(PER_ROW, CHARS.length - row * PER_ROW), column = i % PER_ROW;
  const rowWidth = inRow * TW + (inRow - 1) * TG;
  return { x: W / 2 - rowWidth / 2 + column * (TW + TG), y: 140 + row * (TH + TG), w: TW, h: TH };
}

function buildPreview(character, side) {
  const left = side === 'L';
  const f = new Fighter(character, left ? 0 : 1, localController);
  Object.assign(f, { scale: 1.45, y: 640, floorY: 640, x: left ? 205 : W - 205, facing: left ? 1 : -1 });
  return f;
}

function previewOf(character, side) {
  const key = character.key + side;
  if (!SEL.cache[key]) SEL.cache[key] = buildPreview(character, side);
  return SEL.cache[key];
}

function enterSelect() {
  G.fighters = [];
  G.projectiles = [];
  Object.assign(SEL, { phase: 'p1', p1: -1, cpu: -1, t: 0, outfits: [PLAIN_OUTFIT, PLAIN_OUTFIT] });
  if (!playable(CHARS[SEL.cur])) SEL.cur = Math.max(0, CHARS.findIndex(playable));
  if (app.audioOn) Music.start('title');
  if (window.speechSynthesis) speechSynthesis.cancel();
  voice('choose', 'Choose your fighter');
}

const training = () => SEL.training && !online.active;
// the two phases in which the player is picking
const picking = () => SEL.phase === 'p1' || SEL.phase === 'dummy';

function nextPhase() {
  if (online.active) return 'waiting';
  return training() ? 'dummy' : 'cpu';
}

// takes the fighter under the cursor: yours first, then in training the dummy's
function lockPick() {
  const character = CHARS[SEL.cur];
  if (!picking()) return;
  if (!playable(character)) { sfx('nope'); return; }
  if (SEL.phase === 'dummy') {
    SEL.cpu = SEL.cpuCur = SEL.cur;
    SEL.phase = 'done';
  } else {
    SEL.p1 = SEL.cur;
    SEL.outfits[0] = cleanOutfit(PLAIN_OUTFIT);   // every fighter comes to the wardrobe with nothing on
    SEL.phase = 'dress';
  }
  SEL.t = 0;
  sfx('lock');
  voice(character.key, character.name, 0.85, 0.3);
}

function finishDressing() {
  SEL.phase = 'arena';
  SEL.t = 0;
  sfx('lock');
}

// the arena is picked: on to the opponent
function finishArena() {
  SEL.arena = pickedArena(SEL.arenaPicker);
  SEL.phase = nextPhase();
  SEL.t = 0;
  sfx('lock');
  if (online.active) pickFighter(SEL.p1, SEL.outfits[0], SEL.arena);
}

function goBack() {
  if (SEL.phase === 'arena') { SEL.phase = 'dress'; sfx('tick'); return; }
  if (SEL.phase === 'dress') { SEL.phase = 'p1'; SEL.p1 = -1; SEL.outfits[0] = PLAIN_OUTFIT; sfx('tick'); return; }
  if (online.active) { quitOnline(); return; }
  if (SEL.phase === 'p1') { changeScene('title'); return; }
  Object.assign(SEL, { phase: 'p1', p1: -1, cpu: -1 });
  sfx('tick');
}

function moveCursor(step) {
  SEL.cur = clamp(SEL.cur + step, 0, CHARS.length - 1);
  sfx('tick');
}

function moveWithKeys() {
  if (isPressed(KEYMAP.left)) moveCursor(-1);
  if (isPressed(KEYMAP.right)) moveCursor(1);
  if (isPressed(KEYMAP.up) && SEL.cur - PER_ROW >= 0) moveCursor(-PER_ROW);
  if (isPressed(KEYMAP.down) && SEL.cur + PER_ROW < CHARS.length) moveCursor(PER_ROW);
}

function hoverTile(i) {
  if (!hitBox(tileRect(i)) || SEL.cur === i) return;
  SEL.cur = i;
  sfx('tick');
}

function clickTile(i) {
  if (!clicked(tileRect(i))) return;
  SEL.cur = i;
  lockPick();
}

function choosePlayer() {
  moveWithKeys();
  if (mouse.moved) CHARS.forEach((c, i) => hoverTile(i));
  mouse.moved = false;
  CHARS.forEach((c, i) => clickTile(i));
  if (pressed.Enter || pressed.Space || pressed.KeyJ) lockPick();
}

function chooseOpponent() {
  const options = CHARS.map((c, i) => i).filter(i => playable(CHARS[i]));
  if (SEL.t % 5 === 0) {
    SEL.cpuCur = pickRandom(options);
    sfx('tick');
  }
  if (SEL.t < 55) return;
  const others = options.filter(i => i !== SEL.p1);
  SEL.cpu = SEL.cpuCur = pickRandom(others.length ? others : options);
  SEL.outfits[1] = randomOutfit();
  SEL.phase = 'done';
  SEL.t = 0;
  sfx('lock');
  setTimeout(() => voice(CHARS[SEL.cpu].key, CHARS[SEL.cpu].name, 0.85, 0.3), 500);
}

function posePreview(f, locked, outfit) {
  if (!f) return;
  f.outfit = outfit;
  const wanted = locked ? 'win' : 'idle';
  if (f.state !== wanted) f.setState(wanted);
  f.animate();
  f.computeSkeleton();
  moveBody(f);
}

// roster index shown on the right, or null while nobody is known
function rivalIndex() {
  if (online.active) return online.picks[1 - online.seat];
  if (SEL.phase === 'dummy') return SEL.cur;
  return ['p1', 'dress', 'arena'].includes(SEL.phase) ? null : SEL.cpuCur;
}

function rivalOutfit() {
  if (online.active) return online.outfits[1 - online.seat];
  return SEL.phase === 'done' ? SEL.outfits[1] : PLAIN_OUTFIT;
}

function updatePreviews() {
  const choosing = SEL.phase === 'p1';
  const rival = rivalIndex();
  SEL.left = previewOf(CHARS[choosing ? SEL.cur : SEL.p1], 'L');
  SEL.right = rival === null ? null : previewOf(CHARS[rival], 'R');
  posePreview(SEL.left, !choosing && SEL.phase !== 'dress', SEL.outfits[0]);
  posePreview(SEL.right, SEL.phase === 'done' || online.active, rivalOutfit());
}

function selectStep() {
  G.frame++;
  SEL.t++;
  if (app.helpOpen) { if (pressed.Escape || pressed.KeyP) closeHelp(); return; }
  if (pressed.KeyP) openHelp();
  if (pressed.Escape || clicked(SB.back)) { goBack(); return; }
  if (picking()) choosePlayer();
  else if (SEL.phase === 'dress') { if (updateWardrobe(SEL.outfits[0], SEL.wardrobe)) finishDressing(); }
  else if (SEL.phase === 'arena') { if (updateArenaPicker(SEL.arenaPicker)) finishArena(); }
  else if (SEL.phase === 'cpu') chooseOpponent();
  else if (SEL.phase === 'done' && SEL.t >= 70) { changeScene(training() ? 'fight' : 'vs'); return; }
  updatePreviews();
  updateEmbers(0.4);
}

// ---------- drawing the select screen ----------
function pedestal(x, glow) {
  ctx.save();
  ctx.translate(x, 642);
  ctx.scale(1, 0.25);
  drawGlow(0, 0, 170, 170, glow, 'rgba(0,0,0,0)');
  circlePath(0, 8, 120);
  ctx.fillStyle = '#2a1812';
  ctx.fill();
  outline('#b8860b', 8);
  ctx.restore();
}

function drawPreview(f, side) {
  const character = f.char, x = f.x;
  pedestal(x, side === 'L' ? 'rgba(255,200,40,0.45)' : 'rgba(255,40,20,0.45)');
  // the other player may bring a fighter that is still locked here
  const unavailable = !playable(character) && !(online.active && side === 'R');
  if (unavailable) ctx.filter = 'grayscale(1) brightness(0.3)';
  drawFighter(f);
  ctx.filter = 'none';
  if (!character.enabled) mkText('COMING SOON', x, 420, 40, 'gray');
  else if (unavailable && isLocked(character)) mkText('LOCKED', x, 420, 44, 'gray');
  mkText(character.name.toUpperCase(), x, 688, 46, side === 'L' ? 'gold' : 'red');
}

const rivalName = () => online.active ? 'OPPONENT' : training() ? 'DUMMY' : 'CPU';
const playerName = () => online.active ? 'YOU' : 'PLAYER 1';

function selectStatus() {
  if (SEL.phase === 'p1') return playerName();
  if (SEL.phase === 'dress') return 'PICK YOUR CLOTHES';
  if (SEL.phase === 'arena') return online.active ? 'IF YOU TWO DISAGREE, ONE IS DRAWN' : 'WHERE DO YOU WANT TO FIGHT?';
  if (SEL.phase === 'dummy') return 'CHOOSE YOUR DUMMY';
  if (SEL.phase === 'waiting') return 'WAITING FOR YOUR OPPONENT...';
  return SEL.phase === 'cpu' ? 'CPU IS CHOOSING...' : 'GET READY!';
}

function drawUnknownOpponent() {
  pedestal(W - 205, 'rgba(255,40,20,0.3)');
  mkText('?', W - 205, 440, 260, 'gray');
  mkText(rivalName(), W - 205, 688, 46, 'gray');
}

function drawTile(character, i) {
  const r = tileRect(i), available = playable(character);
  ctx.fillStyle = '#0a0505';
  ctx.fillRect(r.x - 6, r.y - 6, r.w + 12, r.h + 12);
  drawFaceRect(character, r.x, r.y, r.w, r.h, !available);
  ctx.fillStyle = verticalGradient(r.y, r.y + r.h, [[0.6, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.75)']]);
  ctx.fillRect(r.x, r.y, r.w, r.h);
  const unavailable = character.enabled ? '🔒 LOCKED' : 'SOON';
  plainText(available ? character.name.toUpperCase() : unavailable, r.x + r.w / 2, r.y + r.h - 12, 13, available ? '#fff' : '#999');
  goldFrame(r.x - 3, r.y - 3, r.w + 6, r.h + 6, 2, 3);
}

function drawCursor(i, color, label) {
  const r = tileRect(i), blink = (G.frame >> 3) % 2;
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.strokeStyle = blink ? color : '#fff';
  ctx.lineWidth = 5;
  ctx.strokeRect(r.x - 7, r.y - 7, r.w + 14, r.h + 14);
  ctx.restore();
  ctx.fillStyle = color;
  ctx.fillRect(r.x - 7, r.y - 26, 44, 20);
  plainText(label, r.x + 15, r.y - 16, 13, '#000');
}

function drawCharacterDetails(character, y) {
  const signature = signatureOf(character);
  plainText('★ ' + signature.name + '   ( L R R L )', W / 2, y + 60, 17, '#ffcc00');
  wrapText(signature.desc, W / 2, y + 86, 460, 19, 14, '#ddd');
  plainText('FATALITY: during FINISH HIM type the opponent\'s name', W / 2, y + 132, 13, '#ff6b5a');
  plainText(signature.fatal, W / 2, y + 152, 13, '#ffab91');
}

function drawInfoPanel(character) {
  const x = W / 2 - 250, y = 444;
  roundedBox(x, y, 500, 178, 6, 'rgba(0,0,0,0.65)');
  goldFrame(x, y, 500, 178, 6, 2.5);
  mkText(character.name.toUpperCase(), W / 2, y + 26, 34, 'gold');
  if (!character.enabled) {
    mkText('COMING SOON', W / 2, y + 80, 36, 'gray');
    plainText('Back after the 2-fighter test.', W / 2, y + 120, 15, '#aaa');
  } else if (isLocked(character)) plainText('Win ' + (character.locked - totalWins) + ' more fights to unlock', W / 2, y + 80, 18, '#ff8a80');
  else drawCharacterDetails(character, y);
}

// what is in the middle while a fighter is being picked, dressed or matched up
function drawFighterGrid(choosing) {
  CHARS.forEach(drawTile);
  drawCursor(choosing ? SEL.cur : SEL.p1, '#3dff5a', online.active ? 'YOU' : 'P1');
  if (SEL.phase === 'dummy') drawCursor(SEL.cur, '#ff2a2a', 'DUMMY');
  else if (!choosing && SEL.phase !== 'dress' && !online.active) drawCursor(SEL.cpuCur, '#ff2a2a', rivalName());
  if (SEL.phase === 'dress') drawWardrobe(SEL.outfits[0], SEL.wardrobe);
  else drawInfoPanel(CHARS[picking() ? SEL.cur : SEL.p1]);
}

const HINTS = { dress: WARDROBE_HINT, arena: ARENA_HINT };
const PICK_HINT = 'Mouse: click a fighter   ·   Keys: A D W S / arrows + ENTER   ·   ESC: back';

function renderSelect() {
  const choosing = SEL.phase === 'p1';
  ctx.drawImage(stoneBackdrop, 0, 0, W, H);
  mkText(SEL.phase === 'arena' ? 'CHOOSE YOUR ARENA' : 'CHOOSE YOUR FIGHTER', W / 2, 70, 66, 'gold');
  mkText(selectStatus(), W / 2, 116, 24, choosing ? 'green' : 'red');
  if (SEL.left) drawPreview(SEL.left, 'L');
  if (SEL.right) drawPreview(SEL.right, 'R');
  else drawUnknownOpponent();
  plainText(playerName(), 205, 160, 18, '#7dff9a');
  plainText(rivalName(), W - 205, 160, 18, '#ff6b5a');
  if (SEL.phase === 'arena') drawArenaPicker(SEL.arenaPicker);
  else drawFighterGrid(choosing);
  drawButton(SB.back, 'BACK', 24);
  plainText(HINTS[SEL.phase] || PICK_HINT, W / 2, 640, 13, 'rgba(255,220,180,0.75)');
  drawEmbers();
}

registerScene('select', { enter: enterSelect, update: selectStep, render: renderSelect });
