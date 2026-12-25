// Title screen.

import { version } from '../package.json';
import { W, H } from './shared/constants/screen.js';
import { ctx, setContext } from './shared/utils/context.js';
import { makeLayer } from './shared/utils/cache.js';
import { app } from './shared/state/appState.js';
import { G } from './classic/state/gameState.js';
import { settings, saveSettings } from './shared/state/savedState.js';
import { ACTIVATION_KEYS, pressed } from './shared/engine/InputHandler.js';
import { sfx } from './shared/engine/soundHandler.js';
import { Music, toggleMusic, unlockMusic } from './shared/engine/musicHandler.js';
import { LAYERS } from './classic/entities/stage/layers.js';
import { HOT, PAPER } from './shared/constants/palette.js';
import { slab } from './shared/utils/slab.js';
import { lettering, mkText, plainText } from './shared/utils/text.js';
import { drawButton } from './classic/entities/overlays/widgets.js';
import { isTouchDevice } from './classic/engine/TouchControls.js';
import { openHelp, closeHelp } from './classic/entities/overlays/HelpOverlay.js';
import { SEL } from './classic/state/selectionState.js';
import { createFreshPress, findGamepad, wantsToPlay } from './tenkaichi/input/readInput.js';
import { canPlay3d } from './tenkaichi/scenes/canPlay3d.js';
import { state3d } from './tenkaichi/state3d.js';
import { registerScene, changeScene } from './shared/scenes/registry.js';

const TB = { play: { x: W / 2 - 130, y: 590, w: 260, h: 70 }, training: { x: W / 2 - 360, y: 599, w: 200, h: 52 }, edition: { x: W / 2 - 580, y: 599, w: 200, h: 52 } };

// the 3D game loads files, so it needs a web address
let offers3d = null;
const can3d = () => (offers3d ??= location.protocol !== 'file:' && canPlay3d());

// where both can run, the 2D classic game is a switch away, and stays chosen while the page is open
let prefersClassic = false;
const opens3d = () => can3d() && !prefersClassic;
const nameOtherEdition = () => (prefersClassic ? '3D GAME' : '2D CLASSIC');

const HELP_BESIDE_3D = 'These are the controls of the 2D classic game. The 3D game lists its own on its pause screen: press P or Esc during a fight.';

const byId = id => document.getElementById(id);
const menu = byId('titleButtons'), onlineDialog = byId('online');
const playButton = byId('titlePlay'), trainingButton = byId('titleTraining'), editionButton = byId('titleEdition');
const editionState = byId('titleEditionState');

// drawn once into a cached image (redrawn only when the layers are), so it costs nothing per frame
const TITLE = { img: null, backdrop: null };

// the title-screen keys that have no button; phones have no keys to press
function paintOptionKeys() {
  if (isTouchDevice()) return;
  const edition = can3d() ? `2  ${prefersClassic ? '3D game' : '2D classic'}   ·   ` : '';
  plainText(`${edition}P  Help and controls   ·   M  Music on / off   ·   V  Voice on / off`, W / 2, 692, 22, PAPER);
}

function paintTitleImage() {
  return makeLayer(W, H, context => {
    const previous = ctx;
    setContext(context);
    ctx.drawImage(LAYERS.title, 0, 0, W, H);
    mkText('NTP', W / 2, 262, 230, 'gold');
    slab(W / 2 - 340, 372, 680, 86, HOT, { lean: 0.25, shadow: 9, edge: 5 });
    lettering('FIGHTING CHAMPIONSHIP', W / 2, 418, 70);
    if (prefersClassic) mkText('2D CLASSIC', W / 2, 540, 40, 'gold');
    paintOptionKeys();
    plainText(`v${version}`, W - 16, 692, 18, PAPER, 'right');
    setContext(previous);
  });
}

// made anew on every visit, so that a button still held on the way in presses nothing
let readPadPlay = createFreshPress(wantsToPlay);

function enterTitle() {
  G.fighters = [];
  readPadPlay = createFreshPress(wantsToPlay);
  if (app.audioOn) Music.start('title');
}

function leaveTitle() { menu.hidden = true; }

function toggleVoice() {
  settings.voice = !settings.voice;
  saveSettings();
}

function openSelect(training) {
  const is3d = opens3d();
  if (is3d) state3d.isTraining = training;
  else SEL.training = training;
  sfx('gong');
  changeScene(is3d ? 'select3d' : 'select');
}

function switchEdition() {
  prefersClassic = !prefersClassic;
  TITLE.img = null;
  sfx('tick');
}

function titleStep() {
  G.frame++;
  const isPadPlay = readPadPlay(findGamepad());    // asked on every tick, so that it knows when the button was up
  if (app.helpOpen) { if (pressed.Escape || pressed.KeyP) closeHelp(); return; }
  // a gamepad must not press PLAY under the online dialog, which keys and the mouse cannot reach past
  if (pressed.Enter || pressed.Space || (isPadPlay && onlineDialog.open !== true)) { openSelect(false); return; }
  if (pressed.KeyT) { openSelect(true); return; }
  if (can3d() && pressed.Digit2) { switchEdition(); return; }
  // no buttons for these, so paintOptionKeys() lists them
  if (pressed.KeyP) openHelp(opens3d() ? HELP_BESIDE_3D : '');
  if (pressed.KeyM) toggleMusic();
  if (pressed.KeyV) toggleVoice();
}

const describeEdition = () => `PLAY and TRAINING open the ${prefersClassic ? '2D classic' : '3D'} game.`;

// writes only what has changed, or a screen reader would hear it again on every frame
function writeText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function showButtons() {
  menu.hidden = app.helpOpen;
  editionButton.hidden = !can3d();
  if (!can3d()) return;
  writeText(editionButton, nameOtherEdition());
  writeText(editionState, describeEdition());
}

function renderTitle() {
  if (!TITLE.img || TITLE.backdrop !== LAYERS.title) {
    TITLE.img = paintTitleImage();
    TITLE.backdrop = LAYERS.title;
  }
  ctx.drawImage(TITLE.img, 0, 0, W, H);
  drawButton(TB.play, 'PLAY', 52, true);
  drawButton(TB.training, 'TRAINING', 30);
  if (can3d()) drawButton(TB.edition, nameOtherEdition(), 26);
  showButtons();
}

function placeButton(button, { x, y, w, h }) {
  Object.assign(button.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
}

function bindButton(button, box, action) {
  placeButton(button, box);
  button.addEventListener('click', event => {
    unlockMusic();
    // after a click by mouse or finger, Enter is PLAY again, and not this button once more
    if (event.detail > 0) event.currentTarget.blur();
    action();
  });
}

bindButton(playButton, TB.play, () => openSelect(false));
bindButton(trainingButton, TB.training, () => openSelect(true));
bindButton(editionButton, TB.edition, switchEdition);
// a key held since the screen before must not press the button that has the focus
menu.addEventListener('keydown', event => {
  if (event.repeat && ACTIVATION_KEYS.includes(event.code)) event.preventDefault();
});

registerScene('title', { enter: enterTitle, update: titleStep, render: renderTitle, leave: leaveTitle });
