// Title screen.

import { version } from '../../package.json';
import { W, H } from '../constants/game.js';
import { ctx, setContext } from '../utils/context.js';
import { makeLayer } from '../utils/cache.js';
import { settings, saveSettings, G } from '../state/gameState.js';
import { pressed, clicked } from '../engine/InputHandler.js';
import { sfx } from '../engine/soundHandler.js';
import { Music, toggleMusic } from '../engine/musicHandler.js';
import { LAYERS } from '../entities/stage/layers.js';
import { mkText, plainText } from '../entities/overlays/text.js';
import { drawButton } from '../entities/overlays/widgets.js';
import { isTouchDevice } from '../engine/TouchControls.js';
import { openHelp, closeHelp } from '../entities/overlays/HelpOverlay.js';
import { SEL } from '../state/selectionState.js';
import { registerScene, changeScene } from './registry.js';

const TB = { play: { x: W / 2 - 130, y: 590, w: 260, h: 70 }, training: { x: W / 2 - 360, y: 599, w: 200, h: 52 } };

// drawn once into a cached image (redrawn only when the layers are), so it costs nothing per frame
const TITLE = { img: null, backdrop: null };

// the title-screen keys that have no button; phones have no keys to press
function paintOptionKeys() {
  if (isTouchDevice()) return;
  plainText('P  Help and controls   ·   M  Music on / off   ·   V  Voice on / off', W / 2, 692, 20, '#fff');
}

function paintTitleImage() {
  return makeLayer(W, H, context => {
    const previous = ctx;
    setContext(context);
    ctx.drawImage(LAYERS.title, 0, 0, W, H);
    ctx.save();
    ctx.shadowColor = '#ff3a00';
    ctx.shadowBlur = 45;
    mkText('NTP', W / 2, 262, 200, 'gold');
    ctx.restore();
    mkText('FIGHTING CHAMPIONSHIP', W / 2, 395, 70, 'red');
    paintOptionKeys();
    plainText(`v${version}`, W - 16, 692, 16, '#fff', 'right');
    setContext(previous);
  });
}

function enterTitle() {
  G.fighters = [];
  if (G.audioOn) Music.start('title');
}

function toggleVoice() {
  settings.voice = !settings.voice;
  saveSettings();
}

function openSelect(training) {
  SEL.training = training;
  sfx('gong');
  changeScene('select');
}

function titleStep() {
  G.frame++;
  if (G.helpOpen) { if (pressed.Escape || pressed.KeyP) closeHelp(); return; }
  if (pressed.Enter || pressed.Space || clicked(TB.play)) { openSelect(false); return; }
  if (pressed.KeyT || clicked(TB.training)) { openSelect(true); return; }
  // no buttons for these, so paintOptionKeys() lists them
  if (pressed.KeyP) openHelp();
  if (pressed.KeyM) toggleMusic();
  if (pressed.KeyV) toggleVoice();
}

function renderTitle() {
  if (!TITLE.img || TITLE.backdrop !== LAYERS.title) {
    TITLE.img = paintTitleImage();
    TITLE.backdrop = LAYERS.title;
  }
  ctx.drawImage(TITLE.img, 0, 0, W, H);
  drawButton(TB.play, 'PLAY', 52, true);
  drawButton(TB.training, 'TRAINING', 30);
}

registerScene('title', { enter: enterTitle, update: titleStep, render: renderTitle });
