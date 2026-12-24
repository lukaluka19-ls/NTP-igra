// The 3D fight. So far it shows the river arena, with a panel while it loads or when something
// is wrong.

import * as THREE from 'three';
import { W, H } from '../../constants/game.js';
import { G } from '../../state/gameState.js';
import { pressed } from '../../engine/InputHandler.js';
import { Music, musicMode } from '../../engine/musicHandler.js';
import { registerScene, changeScene } from '../../scenes/registry.js';
import { openRenderer, isContextLost, drawView } from '../view/renderer.js';
import { loadAssets } from '../view/assets.js';
import { RIVER_FILES, buildRiver } from '../view/arenas/river.js';
import { startLoad } from './loadAttempt.js';

const byId = id => document.getElementById(id);
const flatCanvas = byId('game'), view = byId('view3d'), hud = byId('hud3d');
const panel = byId('load3d'), statusLine = byId('load3dStatus'), errorLine = byId('load3dError');
const retryButton = byId('load3dRetry'), backButton = byId('load3dBack');

const FOCUS = new THREE.Vector3(-13, 0, 74);    // where shadows are sharp: the splav, later the player
const camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 1500);
camera.position.set(8, 9, 20);
camera.lookAt(-10, 1, 74);

// phase: loading, ready or error
const stage = { phase: 'loading', attempt: null, arena: null, arrived: 0, total: 0, problem: '', ticks: 0 };

function describeTrouble() {
  if (stage.phase === 'error') return { error: `The arena could not load: ${stage.problem}.` };
  if (isContextLost()) return { status: 'The graphics stopped. Waiting for them to come back...' };
  if (stage.phase === 'loading') return { status: `Loading the river arena... ${stage.arrived} of ${stage.total}` };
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

function fetchStage() {
  openRenderer(view, reportContext);  // throws when the graphics card refuses
  return loadAssets(RIVER_FILES, showProgress);
}

function buildStage(files) {
  stage.arena = buildRiver(files);
  stage.phase = 'ready';
  showPanel();
}

function showFailure(error) {
  console.error(error);
  Object.assign(stage, { phase: 'error', problem: error.message });
  showPanel();
  retryButton.focus();
}

function loadStage() {
  Object.assign(stage, { phase: 'loading', arrived: 0, total: Object.keys(RIVER_FILES).length, problem: '' });
  showPanel();
  stage.attempt = startLoad(fetchStage, { ready: buildStage, failed: showFailure });
}

function retry() {
  loadStage();
  backButton.focus();
}

function leaveStage() {
  stage.attempt.leave();
  stage.arena?.dispose();
  stage.arena = null;
  showLayers(false);
  panel.hidden = true;
  document.activeElement?.blur?.();
  changeScene('title');
}

function enterFight3d() {
  showLayers(true);
  loadStage();
  if (G.audioOn) Music.start(musicMode());
}

function updateFight3d() {
  if (pressed.Escape) {
    leaveStage();
    return;
  }
  stage.ticks++;
}

const wantsStillness = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

function renderFight3d() {
  if (stage.phase !== 'ready' || isContextLost()) return;
  if (!wantsStillness()) stage.arena.ripple(stage.ticks / 60);
  stage.arena.follow(FOCUS);
  drawView(stage.arena.scene, camera);
}

retryButton.addEventListener('click', retry);
backButton.addEventListener('click', leaveStage);
registerScene('fight3d', { enter: enterFight3d, update: updateFight3d, render: renderFight3d });
