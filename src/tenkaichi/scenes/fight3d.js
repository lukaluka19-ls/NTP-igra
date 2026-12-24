// The 3D fight. So far you fly round a drifting opponent in the river arena, with a panel while
// it loads, is paused or something is wrong.

import * as THREE from 'three';
import { W, H } from '../../constants/game.js';
import { G } from '../../state/gameState.js';
import { keys, pressed } from '../../engine/InputHandler.js';
import { Music, musicMode } from '../../engine/musicHandler.js';
import { registerScene, changeScene } from '../../scenes/registry.js';
import { CHARS } from '../../entities/fighters/roster.js';
import { createInputReader, findGamepad, wantsToLeave, wantsToResume } from '../input/readInput.js';
import { openRenderer, isContextLost, drawView } from '../view/renderer.js';
import { loadAssets } from '../view/assets.js';
import { RIVER_FILES, buildRiver } from '../view/arenas/river.js';
import { createFighterView, listFighterFiles } from '../view/fighterView.js';
import { createChaseCamera } from '../view/chaseCamera.js';
import { startLoad } from './loadAttempt.js';
import { advanceFlight, createFlight, pickFighters } from './flight.js';

const byId = id => document.getElementById(id);
const flatCanvas = byId('game'), view = byId('view3d'), hud = byId('hud3d');
const panel = byId('load3d'), statusLine = byId('load3dStatus'), errorLine = byId('load3dError');
const retryButton = byId('load3dRetry'), backButton = byId('load3dBack');

const camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 1500);
const focus = new THREE.Vector3();

// phase: loading, ready or error
const stage = {
  phase: 'loading', attempt: null, arrived: 0, total: 0, problem: '',
  characters: [], files: {}, flight: null, readInput: null,
  arena: null, views: [], chase: null, drawnTick: 0,
};

function describeTrouble() {
  if (stage.phase === 'error') return { error: `The fight could not load: ${stage.problem}.` };
  if (isContextLost()) return { status: 'The graphics stopped. Waiting for them to come back...' };
  if (stage.phase === 'loading') return { status: `Loading the fight... ${stage.arrived} of ${stage.total}` };
  if (stage.flight.paused) return { status: 'Paused. Click or press Enter to resume.' };
  return null;
}

function showPanel() {
  const trouble = describeTrouble();
  panel.hidden = !trouble;
  statusLine.textContent = trouble?.status ?? '';
  errorLine.textContent = trouble?.error ?? '';
  retryButton.hidden = stage.phase !== 'error';
  // a button that is gone must not keep the keyboard
  if (!trouble) document.activeElement?.blur?.();
}

// the graphics context can also go while another screen is up, where the panel has no place
function reportContext() {
  if (G.scene === 'fight3d') showPanel();
}

function showLayers(in3d) {
  flatCanvas.hidden = in3d;
  view.hidden = !in3d;
  hud.hidden = !in3d;
}

function showProgress(arrived, total) {
  Object.assign(stage, { arrived, total });
  showPanel();
}

// does nothing once another screen is up, as after a click on Back bubbles to the panel
function setPaused(paused) {
  if (G.scene !== 'fight3d') return;
  stage.flight.paused = paused;
  showPanel();
}

function fetchStage() {
  openRenderer(view, reportContext);  // throws when the graphics card refuses
  return loadAssets(stage.files, showProgress);
}

function buildStage(files) {
  stage.arena = buildRiver(files);
  stage.views = stage.characters.map(character => createFighterView(files, character));
  stage.arena.scene.add(...stage.views.map(fighterView => fighterView.object));
  stage.chase = createChaseCamera(camera, stage.arena.floorAt);
  stage.drawnTick = stage.flight.match.tick;
  stage.phase = 'ready';
  showPanel();
}

// the views go first, so the arena does not free what they share with the loaded models
function dropStage() {
  stage.views.forEach(fighterView => fighterView.dispose());
  stage.views = [];
  stage.arena?.dispose();
  stage.arena = null;
}

function showFailure(error) {
  console.error(error);
  Object.assign(stage, { phase: 'error', problem: error.message });
  showPanel();
  retryButton.focus();
}

function loadStage() {
  dropStage();
  Object.assign(stage, { phase: 'loading', arrived: 0, total: Object.keys(stage.files).length, problem: '' });
  showPanel();
  stage.attempt = startLoad(fetchStage, { ready: buildStage, failed: showFailure });
}

function retry() {
  loadStage();
  backButton.focus();
}

function leaveStage() {
  dropStage();
  stage.attempt.leave();
  showLayers(false);
  panel.hidden = true;
  document.activeElement?.blur?.();
  changeScene('title');
}

function prepareFlight() {
  const characters = pickFighters(new URLSearchParams(location.search).get('3d'), CHARS);
  Object.assign(stage, {
    characters,
    files: { ...RIVER_FILES, ...listFighterFiles(characters) },
    flight: createFlight(characters.map(character => character.key)),
    readInput: createInputReader(),
  });
}

function enterFight3d() {
  showLayers(true);
  prepareFlight();
  loadStage();
  if (G.audioOn) Music.start(musicMode());
}

function updateFight3d() {
  const pad = findGamepad();
  if (pressed.Escape || wantsToLeave(pad)) {
    leaveStage();
    return;
  }
  if (stage.flight.paused) {
    if (wantsToResume(pressed)) setPaused(false);
    return;
  }
  if (stage.phase === 'ready' && !isContextLost()) advanceFlight(stage.flight, stage.readInput(keys, pressed, pad));
}

const wantsStillness = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

function renderFight3d() {
  if (stage.phase !== 'ready' || isContextLost()) return;
  const { tick, fighters } = stage.flight.match;
  const [player, opponent] = fighters;
  const ticks = tick - stage.drawnTick, still = wantsStillness();
  stage.drawnTick = tick;
  stage.views.forEach((fighterView, i) => fighterView.show(fighters[i], ticks));
  stage.chase.follow(player, opponent, ticks, still);
  if (!still) stage.arena.ripple(tick / 60);
  stage.arena.follow(focus.copy(player.pos));      // shadows are sharp around the player
  drawView(stage.arena.scene, camera);
}

retryButton.addEventListener('click', retry);
backButton.addEventListener('click', leaveStage);
// the panel covers the view while paused, and the game is not told about clicks on it
panel.addEventListener('click', () => setPaused(false));
addEventListener('blur', () => setPaused(true));
registerScene('fight3d', { enter: enterFight3d, update: updateFight3d, render: renderFight3d });
