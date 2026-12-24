// The 3D fight. So far you fight an opponent who only stands there, in the river arena, with a panel
// while it loads, is paused or something is wrong. M turns the music on or off. The frames are timed
// to pick the quality, and with &bench in the address the minute is flown by script and measured.

import * as THREE from 'three';
import { W, H } from '../../constants/game.js';
import { G } from '../../state/gameState.js';
import { keys, pressed } from '../../engine/InputHandler.js';
import { Music, musicMode, toggleMusic } from '../../engine/musicHandler.js';
import { registerScene, changeScene } from '../../scenes/registry.js';
import { CHARS } from '../../entities/fighters/roster.js';
import { createFreshPress, createInputReader, findGamepad, wantsPadResume, wantsToLeave, wantsToResume } from '../input/readInput.js';
import { openRenderer, isContextLost, dropGpuCopies, drawView, setDrawHeight, readDrawStats, waitForDrawing } from '../view/renderer.js';
import { loadAssets } from '../view/assets.js';
import { RIVER_FILES, buildRiver } from '../view/arenas/river.js';
import { createFighterView, listFighterFiles } from '../view/fighterView.js';
import { createChaseCamera } from '../view/chaseCamera.js';
import { createEffects } from '../view/effects.js';
import { QUALITY_LEVELS, createQuality, readFixedLevel } from '../view/quality.js';
import { createFrameClock } from '../view/frameClock.js';
import { createHud } from '../view/hud.js';
import { BENCH_TICKS, createBenchLog, describeReport, isEffectOn, scriptInput } from '../view/bench.js';
import { createBenchEffect } from '../view/benchEffect.js';
import { startLoad } from './loadAttempt.js';
import { REMATCH_TICKS, advanceFlight, createFlight, pickFighters } from './flight.js';
import { playCues } from './soundCues.js';

const byId = id => document.getElementById(id);
const flatCanvas = byId('game'), view = byId('view3d'), hudCanvas = byId('hud3d');
const panel = byId('load3d'), statusLine = byId('load3dStatus'), errorLine = byId('load3dError');
const resumeButton = byId('load3dResume'), retryButton = byId('load3dRetry'), backButton = byId('load3dBack');
const ANNOUNCE_DELAY_MS = 100;
const BENCH_SEED = 1;

const camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 1500);
const focus = new THREE.Vector3();
const hud = createHud(hudCanvas);
const clock = createFrameClock();

// phase: loading, ready or error
const stage = {
  phase: 'loading', attempt: null, arrived: 0, total: 0, problem: '',
  characters: [], files: {}, flight: null, readInput: null,
  padPresses: null,     // { leave, resume }: each true on the tick its button goes down
  arena: null, views: [], effects: null, chase: null, drawnTick: 0,
  quality: null,        // kept until the page reloads, with the levels that failed
  bench: null,          // { log, report } with &bench in the address
  benchEffect: null, updateMs: 0,
};

function describeTrouble() {
  if (stage.phase === 'error') return { error: `The fight could not load: ${stage.problem}.` };
  if (isContextLost()) return { status: 'The graphics stopped. Waiting for them to come back...' };
  if (stage.phase === 'loading') return { status: `Loading the fight... ${stage.arrived} of ${stage.total}` };
  if (stage.bench?.report) return { status: describeReport(stage.bench.report) };
  if (stage.flight.paused) return { status: 'Paused. Click or press Enter to resume.', canResume: true };
  return null;
}

function writeStatus() { statusLine.textContent = describeTrouble()?.status ?? ''; }

// a screen reader speaks a live region when its text changes, not when it comes on screen with it
function announceStatus(panelAppears) {
  if (!panelAppears) {
    writeStatus();
    return;
  }
  statusLine.textContent = '';
  setTimeout(writeStatus, ANNOUNCE_DELAY_MS);
}

// takes the focus when it comes up, but not again while it stays
function offerResume(canResume) {
  const appears = canResume && resumeButton.hidden;
  resumeButton.hidden = !canResume;
  if (appears) resumeButton.focus();
}

function showPanel() {
  const trouble = describeTrouble();
  const panelAppears = Boolean(trouble) && panel.hidden;
  panel.hidden = !trouble;
  announceStatus(panelAppears);
  errorLine.textContent = trouble?.error ?? '';
  retryButton.hidden = stage.phase !== 'error';
  offerResume(Boolean(trouble?.canResume));
  // a button that is gone must not keep the keyboard
  if (!trouble) document.activeElement?.blur?.();
}

// the graphics context can also go while another screen is up, where the panel has no place
function reportContext() {
  if (isContextLost() && stage.arena) dropGpuCopies(stage.arena.scene);
  if (G.scene === 'fight3d') showPanel();
}

function showLayers(in3d) {
  flatCanvas.hidden = in3d;
  view.hidden = !in3d;
  hudCanvas.hidden = !in3d;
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

function applyQuality() {
  const { height, ...detail } = QUALITY_LEVELS[stage.quality.level()];
  setDrawHeight(height);
  stage.arena.setDetail(detail);
}

function buildStage(files) {
  stage.arena = buildRiver(files);
  stage.views = stage.characters.map(character => createFighterView(files, character));
  stage.effects = createEffects(files);
  stage.arena.scene.add(...stage.views.map(fighterView => fighterView.object), stage.effects.object);
  stage.chase = createChaseCamera(camera, stage.arena.floorAt);
  if (stage.bench) {
    stage.benchEffect = createBenchEffect();
    stage.arena.scene.add(stage.benchEffect.object);
  }
  applyQuality();
  stage.drawnTick = stage.flight.tick;
  stage.phase = 'ready';
  showPanel();
}

// the views go first, so the arena does not free what they share with the loaded models
function dropStage() {
  stage.views.forEach(fighterView => fighterView.dispose());
  stage.views = [];
  stage.benchEffect?.dispose();
  stage.benchEffect = null;
  stage.effects?.dispose();
  stage.effects = null;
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
  // not a button: a held Enter would press it over and over
  statusLine.focus();
}

function leaveStage() {
  dropStage();
  stage.attempt.leave();
  showLayers(false);
  panel.hidden = true;
  document.activeElement?.blur?.();
  changeScene('title');
}

// a new one for every match, except where two runs are to be compared
const createSeedPicker = isBench => (isBench ? () => BENCH_SEED : () => Math.floor(Math.random() * 2 ** 31));

function prepareFlight() {
  const query = new URLSearchParams(location.search);
  const characters = pickFighters(query.get('3d'), CHARS);
  stage.quality ??= createQuality(readFixedLevel(query.get('quality')));
  if (query.has('bench')) window.__bench = { done: false };
  Object.assign(stage, {
    bench: query.has('bench') ? { log: createBenchLog(), report: null } : null,
    characters,
    files: { ...RIVER_FILES, ...listFighterFiles(characters) },
    flight: createFlight(characters.map(character => character.key), createSeedPicker(query.has('bench'))),
    readInput: createInputReader(),
    padPresses: { leave: createFreshPress(wantsToLeave), resume: createFreshPress(wantsPadResume) },
  });
}

function enterFight3d() {
  showLayers(true);
  prepareFlight();
  loadStage();
  if (G.audioOn) Music.start(musicMode());
}

function advance(pad) {
  const start = performance.now();
  const input = stage.bench ? scriptInput(stage.flight.match.tick) : stage.readInput(keys, pressed, pad);
  advanceFlight(stage.flight, input);
  stage.updateMs += performance.now() - start;
}

function updateFight3d() {
  const pad = findGamepad();
  // both are asked on every tick, so that a button already down is not taken for a new press
  const isLeaving = stage.padPresses.leave(pad), isResuming = stage.padPresses.resume(pad);
  if (pressed.Escape || isLeaving) {
    leaveStage();
    return;
  }
  if (pressed.KeyM) toggleMusic();
  if (stage.bench?.report) return;
  if (stage.flight.paused) {
    if (wantsToResume(pressed) || isResuming) setPaused(false);
    return;
  }
  if (stage.phase === 'ready' && !isContextLost()) advance(pad);
}

const wantsStillness = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

function drawFight() {
  const { match, tick: time, cues } = stage.flight;
  const [player, opponent] = match.fighters;
  const ticks = time - stage.drawnTick, still = wantsStillness();
  const news = cues.take();
  stage.drawnTick = time;
  playCues(news, stage.characters);
  stage.views.forEach((fighterView, i) => fighterView.show(match.fighters[i], ticks));
  stage.benchEffect?.show(player.pos, opponent.pos, match.tick, isEffectOn(match.tick));
  news.forEach(stage.chase.react);
  stage.chase.follow(player, opponent, ticks, still);
  stage.effects.show({ match, cues: news, ticks, time, camera });
  if (!still) stage.arena.ripple(time / 60);
  stage.arena.follow(focus.copy(player.pos));      // shadows are sharp around the player
  drawView(stage.arena.scene, camera);
}

function listNotes() {
  const rate = clock.rate();
  const notes = [`Quality ${stage.quality.level()} · ${readDrawStats().height}p${rate ? ` · ${rate} fps` : ''}`];
  if (stage.bench) notes.push(`Benchmark ${Math.floor(stage.flight.match.tick / 60)} of ${BENCH_TICKS / 60} s`);
  if (stage.flight.match.result) notes.push(describeResult());
  return notes;
}

function describeResult() {
  const { match: { result }, overTicks } = stage.flight;
  const outcome = result.winner === null ? 'Draw' : `${stage.characters[result.winner].name} wins`;
  return `${outcome}. New match in ${Math.ceil((REMATCH_TICKS - overTicks) / 60)}`;
}

// rounded so that no one still standing shows no health
const readVitals = ({ health, energy }) => ({ health: Math.ceil(health), energy: Math.floor(energy) });

function drawHud() {
  const names = stage.characters.map(character => character.name);
  hud.draw({ names, vitals: stage.flight.match.fighters.map(readVitals), notes: listNotes() });
}

// forgets the frame before, so that a gap without drawing is not taken for a slow frame
function restTiming() {
  clock.rest();
  stage.quality.rest();
  stage.updateMs = 0;
}

function finishBench() {
  stage.bench.report = stage.bench.log.report();
  window.__bench = { done: true, ...stage.bench.report };
  showPanel();
  backButton.focus();
}

function recordFrame(start, interval) {
  waitForDrawing();
  const work = performance.now() - start + stage.updateMs;
  stage.bench.log.record({ work, interval, level: stage.quality.level(), focused: document.hasFocus(), ...readDrawStats() });
  if (stage.flight.match.tick >= BENCH_TICKS) finishBench();
}

function timeFrame(start) {
  const interval = clock.measure(start);
  if (stage.bench) recordFrame(start, interval);
  stage.updateMs = 0;
  if (interval !== null && stage.quality.note(interval)) applyQuality();
}

function renderFight3d() {
  if (stage.phase !== 'ready' || isContextLost()) {
    restTiming();
    return;
  }
  const start = performance.now();
  drawFight();
  drawHud();
  if (stage.flight.paused || stage.bench?.report) restTiming();
  else timeFrame(start);
}

retryButton.addEventListener('click', retry);
backButton.addEventListener('click', leaveStage);
// the panel covers the view while paused, and the game is not told about clicks on it, those on
// its Resume button included
panel.addEventListener('click', () => setPaused(false));
addEventListener('blur', () => setPaused(true));
registerScene('fight3d', { enter: enterFight3d, update: updateFight3d, render: renderFight3d });
