// The 3D fight, one, two or three a side. You fight the computer, or practise with &training in the address or from the pause
// dialog, with a panel while it loads or something is wrong, a dialog while it is paused and another
// when it is over. Who fights is in state3d.keys and where in state3d.arena (see select3d.js). Before the
// first match each side steps up for the camera and says a line, which any button skips; after it,
// the camera closes in on the winner, who says another, and the ending can be seen again, which any button
// skips too. M turns the music on or off. The frames are timed to pick the quality, and with &bench
// in the address the minute is flown and fought by script and measured.

import * as THREE from 'three';
import { W, H } from '../../shared/constants/screen.js';
import { app } from '../../shared/state/appState.js';
import { keys, pressed } from '../../shared/engine/InputHandler.js';
import { Music, musicMode, toggleMusic } from '../../shared/engine/musicHandler.js';
import { registerScene, changeScene } from '../../shared/scenes/registry.js';
import { CHARS, playable } from '../../shared/state/roster.js';
import { signatureTextsOf, superTextsOf } from '../../shared/config/moveTexts.js';
import { state3d } from '../state3d.js';
import { isOut, pickChampion } from '../sim/teams.js';
import {
  createFreshPress, createInputReader, createSkipPress, findGamepad, hasReplaySkipPress, hasSkipPress, wantsToLeave,
} from '../input/readInput.js';
import {
  openRenderer, isContextLost, dropGpuCopies, drawView, compileView, setDrawHeight, readDrawStats, waitForDrawing,
} from '../view/rendering/renderer.js';
import { loadAssets } from '../view/rendering/assets.js';
import { ARENAS, pickArena } from '../view/arenas/arenaTable.js';
import { createFighterView, listFighterFiles, pickPortrait } from '../view/fighter/fighterView.js';
import { createChaseCamera } from '../view/camera/chaseCamera.js';
import { createStagedCamera } from '../view/camera/stagedCamera.js';
import { findLook } from '../abilities/looks.js';
import { pickPart, restAfterResult } from '../view/fighter/restAfterResult.js';
import { findMount, findTilt } from '../view/fighter/clips.js';
import { createAbilityViews } from '../view/effects/abilityViews.js';
import { createEffects } from '../view/effects/effects.js';
import { createHitStop } from '../view/effects/hitStop.js';
import { createAnnouncer } from '../view/hud/announcer.js';
import { QUALITY_LEVELS, createQuality, readFixedLevel } from '../view/rendering/quality.js';
import { createFrameClock } from '../view/rendering/frameClock.js';
import { createHud } from '../view/hud/hud.js';
import { placeBubble } from '../view/hud/comic.js';
import { createCutInBoard } from '../view/hud/cutIn.js';
import { boxFighter, locatePoint } from '../view/hud/screenBoxes.js';
import {
  REPLAY_MARK_BOX, createComboBoard, createFlashBoard, createShoutBoard, createTrainingBoard, describeClash,
  formatClock, listBadges, locateArrow, readClash,
} from '../view/hud/hudReadouts.js';
import { BENCH_TICKS, createBenchLog, describeReport, isEffectOn, scriptInputs } from '../view/rendering/bench.js';
import { createBenchEffect } from '../view/rendering/benchEffect.js';
import { startLoad } from './loadAttempt.js';
import {
  TURN_TICKS, hasEnded, listAbilities, measureLowestShare, openFlight, pickFighters, pilotFlight, readEntrance,
  restartFlight,
} from './flight.js';
import { createMatchScreens } from './matchScreens.js';
import { createMoveLines } from './moveList.js';
import { askAgain, describeRematch, leaveParty, nameSeats, returnToParty } from '../online/party.js';
import { announceTeam, announceWinner, playCues, playRetarget, speakLine, speakTaunt, speakWinLine } from './soundCues.js';
import { pickWinLine } from './talk.js';
import { createWatch } from './watching.js';

const byId = id => document.getElementById(id);
const flatCanvas = byId('game'), view = byId('view3d'), hudCanvas = byId('hud3d');
const panel = byId('load3d'), statusLine = byId('load3dStatus'), errorLine = byId('load3dError');
const retryButton = byId('load3dRetry'), backButton = byId('load3dBack');
const spokenLine = byId('say3d');
const ANNOUNCE_DELAY_MS = 100;
const BENCH_SEED = 1;
const CHEST = 1.2;                                    // metres above the feet, where the arrow points
const TAG_RISE = 0.45;                                // and above the head bone, where a name stands
const ARROW_BOX = Object.freeze({ left: 50, right: W - 50, top: 250, bottom: H - 70 });    // clear of the readings
const TEAM_CEILING = 0.55;    // of the upper half of the picture: under the small plates and with room for a name
const SCREEN = Object.freeze({ width: W, height: H });
const ARROW_ROOM = Object.freeze({ across: 110, upright: 62 });    // about the arrow and its label
const WIN_LINE_AFTER = 90;    // ticks after the result, when the camera is nearly in
const LOW_HEALTH_SHARE = 0.25;    // the music speeds up while the worse off has no more than this left
const REPLAY_WORDS = 'Replay of the ending, at half speed. Press any button to skip.';
const TRAINING_TIPS = Object.freeze([
  'L+J shove · hold I overtime', 'Tap L to reply to a chase', 'J+K throw · A or D+tap L vanish',
]);

const camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 1500);
const focus = new THREE.Vector3();
const comboBoard = createComboBoard();
const shoutBoard = createShoutBoard(ability => findLook(ability).cheer?.words);
const trainingBoard = createTrainingBoard();
const flashBoard = createFlashBoard(ability => findLook(ability).flash);
const hitStop = createHitStop();
const announcer = createAnnouncer();
const hud = createHud(hudCanvas);
const clock = createFrameClock();
const cutInBoard = createCutInBoard();
const watch = createWatch();

// phase: loading, ready or error
const stage = {
  phase: 'loading', attempt: null, arrived: 0, total: 0, problem: '',
  characters: [], names: [], calls: [], arenaKey: null, files: {}, flight: null, readInput: null,
  padLeave: null,       // true on the tick the gamepad's Back goes down
  padSkip: null,        // true on the tick a button of the gamepad that skips goes down
  padReplaySkip: null,  // and one that skips the replay
  portraits: [],        // the head picture of each, or null
  watched: 0,           // the index of the fighter whose fight is on screen: yours, or a teammate's once you are out
  target: null,         // and of the one they were locked on to in the last drawing
  late: null,           // who the match waits for, as last shown
  said: null,           // what was last told to a screen reader: a line of the entrance, a replay or null
  arena: null, views: [], effects: null, chase: null, staged: null, drawnTick: 0,
  quality: null,        // kept until the page reloads, with the levels that failed
  trouble: undefined,   // the status on the panel
  bench: null,          // { log, report } with &bench in the address
  showsRate: false,     // quality and frame rate in the corner: with &bench or ?quality=
  benchEffect: null, updateMs: 0,
};

const screens = createMatchScreens({
  pause: {
    dialog: byId('pause3d'), resume: byId('pause3dResume'), restart: byId('pause3dRestart'),
    select: byId('pause3dSelect'), quit: byId('pause3dQuit'),
    training: byId('pause3dTraining'), dummy: byId('pause3dDummy'),
    practice: byId('pause3dPractice'), online: byId('pause3dOnline'),
    modes: ['pause3dStand', 'pause3dBlock', 'pause3dAttack', 'pause3dFight'].map(byId),
  },
  end: {
    dialog: byId('end3d'), heading: byId('end3dHeading'), detail: byId('end3dDetail'), line: byId('end3dLine'),
    party: byId('end3dParty'),
    rematch: byId('end3dRematch'), watch: byId('end3dWatch'), select: byId('end3dSelect'), quit: byId('end3dQuit'),
  },
}, {
  quit: backToTitle,
  chooseFighters,
  askRematch: askAgain,
  describeRematch,
  toggleMusic,
  useUpKeys: () => {
    delete pressed.Escape;
    delete pressed.KeyP;
  },
  showMoves,
  announce: (match, line) => {
    const { winner } = match.result;
    if (winner === null || !isTeamFight()) announceWinner(stage.characters[winner]);
    else announceTeam(winner === match.fighters[stage.flight.own].team);
    if (line) speakWinLine(line);
  },
});

function describeTrouble() {
  if (stage.phase === 'error') return { error: `The fight could not load: ${stage.problem}.` };
  if (isContextLost()) return { status: 'The graphics stopped. Waiting for them to come back...' };
  if (stage.phase === 'loading') return { status: `Loading the fight... ${stage.arrived} of ${stage.total}` };
  const loading = stage.flight.link?.listLoading() ?? [];
  if (loading.length) return { status: `Waiting for ${nameSeats(loading)} to load the fight...` };
  if (stage.bench?.report) return { status: describeReport(stage.bench.report) };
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

function showPanel() {
  const trouble = describeTrouble();
  stage.trouble = trouble?.status;
  const panelAppears = Boolean(trouble) && panel.hidden;
  panel.hidden = !trouble;
  announceStatus(panelAppears);
  errorLine.textContent = trouble?.error ?? '';
  retryButton.hidden = stage.phase !== 'error';
  // a button that is gone must not keep the keyboard
  if (!trouble) document.activeElement?.blur?.();
  screens.setBlocked(Boolean(trouble));    // after the blur, which would take the focus off a dialog
}

// the graphics context can also go while another screen is up, where the panel has no place
function reportContext() {
  if (isContextLost() && stage.arena) dropGpuCopies(stage.arena.scene);
  if (app.scene === 'fight3d') showPanel();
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

function fetchStage() {
  openRenderer(view, reportContext);  // throws when the graphics card refuses
  const files = loadAssets(stage.files, showProgress);
  const prepared = ARENAS[stage.arenaKey].prepare?.();
  return { ready: Promise.all([files.ready, prepared]).then(([assets]) => assets), dispose: files.dispose };
}

function applyQuality() {
  const { height, ...detail } = QUALITY_LEVELS[stage.quality.level()];
  setDrawHeight(height);
  stage.arena.setDetail(detail);
}

// the head picture of the one whose signature or super has this key
function findPortrait(files, key) {
  const owner = stage.characters.find(({ signature, superAbility }) => signature === key || superAbility === key);
  return pickPortrait(files, owner);
}

function buildStage(files) {
  const { label, build, cover, dust } = ARENAS[stage.arenaKey];
  stage.arena = build(files);
  view.setAttribute('aria-label', `3D fight: ${label}`);
  stage.views = stage.characters.map(character => createFighterView(files, character));
  stage.portraits = stage.characters.map(character => pickPortrait(files, character));
  const abilityKeys = listAbilities(stage.characters).flatMap(({ signature, super: full }) => [signature, full]);
  const abilityViews = createAbilityViews(abilityKeys, key => findPortrait(files, key));
  stage.effects = createEffects(cover(files), abilityViews, { dust, count: stage.characters.length });
  stage.arena.scene.add(...stage.views.map(fighterView => fighterView.object), stage.effects.object);
  stage.chase = createChaseCamera(camera, stage.arena.floorAt, isTeamFight() ? TEAM_CEILING : 1);
  stage.staged = createStagedCamera(camera, stage.arena.floorAt);
  if (stage.bench) {
    stage.benchEffect = createBenchEffect();
    stage.arena.scene.add(stage.benchEffect.object);
  }
  applyQuality();
  compileView(stage.arena.scene, camera);
  stage.drawnTick = stage.flight.tick;
  stage.phase = 'ready';
  stage.flight.link?.sayLoaded();
  showPanel();
}

// the views go first, so the arena does not free what they share with the loaded models
function dropStage() {
  stage.views.forEach(fighterView => fighterView.dispose());
  stage.views = [];
  stage.portraits = [];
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

function backToTitle() {
  if (stage.flight.link) leaveParty();
  else changeScene('title');
}

// the second click of a double click that picked the opponent lands on this panel
function pressBack(event) {
  if (event?.detail > 1) return;
  backToTitle();
}

// training may have been switched on or off since the select screen
function chooseFighters() {
  if (stage.flight.link) {
    returnToParty();
    return;
  }
  state3d.isTraining = stage.flight.match.isTraining;
  changeScene('select3d');
}

function leaveFight3d() {
  screens.close();
  dropStage();
  stage.attempt.leave();
  state3d.flight = null;
  showLayers(false);
  panel.hidden = true;
  spokenLine.textContent = '';
  document.activeElement?.blur?.();
}

// a new one for every match, except where two runs are to be compared
const createSeedPicker = isBench => (isBench ? () => BENCH_SEED : () => Math.floor(Math.random() * 2 ** 31));

// the address asks for one benchmark, not for one on every fight after it
function takeBench() {
  const isAsked = state3d.isBench;
  state3d.isBench = false;
  return isAsked;
}

function prepareFlight() {
  const query = new URLSearchParams(location.search);
  const isBench = takeBench();
  const link = state3d.online;
  const characters = link ? link.start.keys.map(key => CHARS.find(character => character.key === key))
    : pickFighters(state3d.keys, CHARS.filter(playable));
  stage.quality ??= createQuality(readFixedLevel(query.get('quality')));
  stage.showsRate = isBench || readFixedLevel(query.get('quality')) !== null;
  if (isBench) window.__bench = { done: false };
  const arenaKey = pickArena(link ? link.start.arena : state3d.arena);    // drawn anew for every flight, kept over its rematches
  Object.assign(stage, {
    arenaKey,
    bench: isBench ? { log: createBenchLog(), report: null } : null,
    characters,
    names: nameFighters(characters, link),
    calls: characters.map(character => ({ signature: signatureTextsOf(character), super: superTextsOf(character) })),
    files: { ...ARENAS[arenaKey].files, ...listFighterFiles(characters) },
    flight: openFlight(characters.map(character => character.key), link ? () => link.start.seed : createSeedPicker(isBench),
      { isTraining: state3d.isTraining && !isBench && !link, isBench, abilities: listAbilities(characters), link }),
    readInput: createInputReader(),
    padLeave: createFreshPress(wantsToLeave),
    padSkip: createSkipPress(),
    padReplaySkip: createSkipPress([]),
    said: null,
  });
  state3d.flight = stage.flight;
  clearBoards();
  screens.open(stage.flight, stage.names);
}

// The same fighter may be there more than once, so online each is named with who plays them, and in a team
// fight the computer's are numbered from the second on
const nameFighters = (characters, link) => characters.map(({ name }, i) => {
  const driver = link?.start.drivers[i] ?? null;
  if (driver !== null) return `${name} · P${driver + 1}`;
  const before = characters.slice(0, i).filter(character => character.name === name).length;
  return before > 0 && characters.length > 2 ? `${name} ${before + 1}` : name;
});

const isTeamFight = () => stage.characters.length > 2;

function createMoveSection(index) {
  const section = document.createElement('section');
  const heading = document.createElement('h3');
  heading.textContent = index === stage.flight.own ? `${stage.names[index]} (you)` : stage.names[index];
  section.append(heading, ...createMoveLines(stage.characters[index]));
  return section;
}

// the player's moves and those of the one they are locked on to, for the pause dialog
function showMoves() {
  const { match: { fighters }, own } = stage.flight;
  byId('pause3dMoves').replaceChildren(...[own, fighters[own].target].map(createMoveSection));
}

function clearBoards() {
  comboBoard.clear();
  shoutBoard.clear();
  trainingBoard.clear();
  flashBoard.clear();
  cutInBoard.clear();
  hitStop.clear();
  watch.clear();
  Object.assign(stage, { watched: stage.flight.own, target: null });
}

function enterFight3d() {
  showLayers(true);
  prepareFlight();
  loadStage();
  if (app.audioOn) Music.start(musicMode());
}

// the match on screen: the replay of the ending while there is one
const pickShown = () => stage.flight.replay ?? stage.flight;

const isAlly = index => {
  const { fighters } = stage.flight.match;
  return fighters[index].team === fighters[stage.flight.own].team;
};

// which side of the screen what is said of each fighter is on: 0 for the player's
const listSides = () => stage.characters.map((_, i) => (isAlly(i) ? 0 : 1));

// the indexes of the fighter on screen, the player's as a rule, and of the one they are locked on to
const pickPair = () => [stage.watched, pickShown().match.fighters[stage.watched].target];

// a list with an entry for each fighter, as the HUD wants it: theirs and the opponent's
const forPair = list => pickPair().map(i => list[i]);

function advance(pad, isSkipAsked) {
  const start = performance.now();
  const isWaiting = Boolean(stage.flight.link?.listLoading().length);
  if (isWaiting && stage.phase !== 'error') stage.flight.link.awaitLoads();
  const isStalled = stage.phase !== 'ready' || isContextLost() || isWaiting;
  if (stage.bench) {
    const [own, rival] = scriptInputs(stage.flight.tick);
    pilotFlight(stage.flight, () => own, isStalled, { rivalInput: rival });
    if (hasEnded(stage.flight)) restartFlight(stage.flight);    // the script fights to the end of the minute
  } else {
    const input = stage.readInput(keys, pressed, pad);
    watch.ask(input);
    pilotFlight(stage.flight, () => input, isStalled, { isSkipAsked });
  }
  state3d.lowestShare = measureLowestShare(stage.flight.match);    // for the music
  stage.updateMs += performance.now() - start;
}

function updateFight3d() {
  const pad = findGamepad();
  const isLeaving = stage.padLeave(pad);    // asked on every tick, so that a button already down is not taken for new
  const isPadSkip = stage.padSkip(pad), isPadReplaySkip = stage.padReplaySkip(pad);
  const wasPaused = stage.flight.paused;    // the press that resumes does not skip as well
  const wasReplaying = Boolean(stage.flight.replay);    // nor does the press that asked for the replay
  // with no fight to pause, Escape and Back leave
  if (describeTrouble() && (pressed.Escape || isLeaving)) {
    backToTitle();
    return;
  }
  // whoever is still loading may have come, or left
  if (stage.flight.link && describeTrouble()?.status !== stage.trouble) showPanel();
  screens.handle(pressed, pad);
  if (app.scene !== 'fight3d') return;    // left by a button of a dialog
  if (pressed.KeyM) toggleMusic();
  if (stage.bench?.report) return;
  const isEntranceSkip = !wasPaused && (isPadSkip || hasSkipPress(pressed));
  const isReplaySkip = wasReplaying && (isPadReplaySkip || hasReplaySkipPress(pressed));
  advance(pad, stage.flight.replay ? isReplaySkip : isEntranceSkip);
  screens.show();                       // the end screen comes up by itself
}

const wantsStillness = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

// for the camera, which is to keep a rider's head in the picture too
const withLift = (fighter, result) => ({ ...fighter, lift: findMount(restAfterResult(fighter, result)).lift });

// radians a move has the view rolled by: one way for your own, the other way for the opponent's
const measureTilt = (player, opponent, result) => (result ? 0 : findTilt(player) - findTilt(opponent));

// entrance: as readEntrance has it. Returns what a staged shot shows, or null while the chase has the camera
function aimCamera(entrance, ticks, still) {
  const { match, overTicks, finale } = pickShown(), { fighters, result, arena } = match;
  const isReplay = Boolean(stage.flight.replay);
  const shown = stage.staged.takeShot({
    fighters, entrance, champion: pickChampion(match), rocks: arena.rocks, overTicks, still, isReplay,
    finale, ticks,
  });
  if (!shown) {
    const [me, them] = forPair(fighters);
    stage.chase.follow(withLift(me, result), withLift(them, result), ticks, still, measureTilt(me, them, result));
  }
  return shown;
}

function showFighters(entrance, ticks, still) {
  const { fighters, result } = pickShown().match;
  const roles = { entrants: entrance?.entrants ?? null, result };
  stage.views.forEach((fighterView, i) => {
    const fighter = fighters[i], holder = fighters[fighter.heldBy] ?? null;
    fighterView.show(fighter, ticks, result, pickPart(i, fighter.team, roles), holder, still, hitStop.take(i, ticks, still));
  });
}

// the camera comes round to another opponent, and begins afresh on another fighter
function followWatched(match) {
  const before = { watched: stage.watched, target: stage.target };
  stage.watched = watch.pick(match, stage.flight.own);
  stage.target = match.fighters[stage.watched].target;
  if (stage.watched !== before.watched) stage.chase.cut();
  else if (before.target !== null && stage.target !== before.target && !stage.flight.replay) {
    stage.chase.turnTo();
    playRetarget();
    tellScreenReader(`Against ${stage.names[stage.target]}.`, 'en');
  }
}

function tellScreenReader(words, language) {
  spokenLine.lang = language;
  spokenLine.textContent = words;
}

// once as each is shown: a line of the entrance, aloud too, or that the ending is being seen again
function tellNews(entrance) {
  const replay = stage.flight.replay;
  const news = replay ?? entrance?.line ?? null;
  if (news === stage.said) return;
  stage.said = news;
  if (replay) tellScreenReader(REPLAY_WORDS, 'en');
  else if (news) {
    speakTaunt(news);
    tellScreenReader(`${stage.names[news.fighter]}: ${news.text}`, 'sr-Latn');
  } else tellScreenReader('', 'en');
}

// how a clash begins and ends is drawn on the canvas, so it is told as well
function tellClash(news) {
  const isReplay = Boolean(stage.flight.replay);
  const words = news.map(cue => describeClash(cue, stage.names, isReplay, stage.flight.own)).find(Boolean);
  if (words) tellScreenReader(words, 'en');
}

// what was drawn, for the HUD: the sim ticks since the last time, the entrance and whether close up
function drawFight() {
  const { match, tick: time, cues } = pickShown();
  const entrance = readEntrance(pickShown());
  const ticks = time - stage.drawnTick, still = wantsStillness();
  const news = cues.take();
  stage.drawnTick = time;
  if (news.some(cue => cue.type === 'newMatch')) clearBoards();
  followWatched(match);
  const [player, opponent] = forPair(match.fighters);
  playCues(news, stage.characters, stage.calls);
  news.forEach(cue => hitStop.note(cue, match.fighters));
  // the replay is left to speak for itself
  const { shown: announced, spoken } = stage.flight.replay ? {} : announcer.follow(match, news, ticks);
  if (spoken) speakLine(spoken);
  tellNews(entrance);
  tellClash(news);
  showFighters(entrance, ticks, still);
  stage.benchEffect?.show(player.pos, opponent.pos, match.tick, isEffectOn(match.tick));
  news.forEach(stage.chase.react);
  const shown = aimCamera(entrance, ticks, still);
  stage.effects.show({ match, cues: news, ticks, time, camera, heads: stage.views.map(fighterView => fighterView.head), still, sides: listSides() });
  if (!still) stage.arena.animate(time / 60);
  stage.arena.follow(focus.copy((shown ?? player).pos));    // shadows are sharp around whoever is looked at
  drawView(stage.arena.scene, camera);
  return { news, ticks, entrance, announced, still, isCloseUp: Boolean(shown), flash: flashBoard.show(news, ticks, still) };
}

// the corner is empty unless the address asks about speed
function listNotes() {
  if (!stage.showsRate) return [];
  const rate = clock.rate();
  const notes = [`Quality ${stage.quality.level()} · ${readDrawStats().height}p${rate ? ` · ${rate} fps` : ''}`];
  if (stage.bench) notes.push(`Benchmark ${Math.floor(stage.flight.tick / 60)} of ${BENCH_TICKS / 60} s`);
  return notes;
}

// draining leaves health a hair above or below the number it stands for
const DRAIN_ERROR = 1e-6;

// rounded so that no one still standing shows no health
const readHealth = health => Math.ceil(health - DRAIN_ERROR);
const readVitals = fighter => ({
  health: readHealth(fighter.health), energy: Math.floor(fighter.energy), guard: Math.ceil(fighter.guard),
  healUsed: fighter.healUsed, badges: listBadges(fighter),
});

function findArrow(player, opponent) {
  const [, them] = pickPair();
  const chest = focus.copy(opponent.pos).setY(opponent.pos.y + CHEST);
  const arrow = locateArrow(chest, camera, { width: W, height: H }, ARROW_BOX);
  if (!arrow) return null;
  const apart = Math.hypot(opponent.pos.x - player.pos.x, opponent.pos.y - player.pos.y, opponent.pos.z - player.pos.z);
  return { ...arrow, label: `${stage.names[them]} ${Math.round(apart)} m` };
}

function pickBanner({ result }) {
  if (!result) return null;
  return result.by === 'ko' ? 'K.O.' : 'TIME!';
}

// the banner, the calls and the combos make way for the end screen, which says it in full
function listShouts(match, { news, ticks, isCloseUp }) {
  if (!stage.flight.replay && hasEnded(stage.flight)) return { banner: null, combos: [], calls: [] };
  const combos = comboBoard.show(match.fighters, ticks);
  const calls = shoutBoard.show(news, stage.calls, ticks);
  return { banner: pickBanner(match), combos: isCloseUp ? [] : forPair(combos), calls: isCloseUp ? [] : forPair(calls) };
}

// what training shows in place of the time, or null
const listTraining = ({ isTraining, fighters }) =>
  (isTraining ? [...trainingBoard.show(stage.flight.dummy, fighters[0]), ...TRAINING_TIPS] : null);

// the plates of those not shown large, one side after the other, in a team fight
function listRest({ fighters }) {
  const large = pickPair();
  const plates = fighters.map(({ health }, i) => ({ name: stage.names[i], health: readHealth(health), isAlly: isAlly(i), i }))
    .filter(({ i }) => !large.includes(i));
  return [plates.filter(plate => plate.isAlly), plates.filter(plate => !plate.isAlly)];
}

// the name over the head of everyone still standing but the one on screen, in a team fight
function listTags({ fighters }) {
  const [watched, target] = pickPair();
  return fighters.flatMap((fighter, i) => {
    const at = i === watched || isOut(fighter) ? null : locatePoint(focus.copy(stage.views[i].head).setY(stage.views[i].head.y + TAG_RISE), camera, SCREEN);
    return at ? [{ ...at, name: stage.names[i], isAlly: isAlly(i), isTarget: i === target }] : [];
  });
}

const describeWatching = () => (stage.watched === stage.flight.own ? null
  : `You are out. Watching ${stage.names[stage.watched]}.`);

// { bubble, age } of a line, or null when the head of the fighter who says it is not to be seen
function voiceBubble({ text, side, fighter }, age, isRaised = false) {
  const head = locatePoint(stage.views[fighter].head, camera, SCREEN);
  return head ? { bubble: placeBubble(text, head, side, isRaised), age } : null;
}

// the winner's words, once the camera has come round to them
function findWinnerWords(match, isCloseUp) {
  const { overTicks, keys: everyone, tape, replay } = stage.flight;
  if (replay || !isCloseUp || !match.result || overTicks < WIN_LINE_AFTER) return null;
  const line = pickWinLine(everyone, pickChampion(match), tape.seed);
  return line ? voiceBubble(line, overTicks - WIN_LINE_AFTER) : null;
}

const boxFighters = ({ fighters }) => fighters.map((fighter, i) =>
  boxFighter(fighter, stage.views[i].head, camera, SCREEN, findMount(fighter).lift)).filter(Boolean);

const boxArrow = ({ x, y }) => ({
  left: x - ARROW_ROOM.across, right: x + ARROW_ROOM.across, top: y - ARROW_ROOM.upright, bottom: y + ARROW_ROOM.upright,
});

// the cards of the supers, clear of the fighters, the arrow, the clash meter and the replay's mark
function showCutIn({ news, ticks, still }, { fighterBoxes, arrow, clash }) {
  const taken = [
    ...fighterBoxes, ...(arrow ? [boxArrow(arrow)] : []), ...(clash ? [clash.box] : []),
    ...(stage.flight.replay ? [REPLAY_MARK_BOX] : []),
  ];
  const shown = cutInBoard.show(news, { ticks, calls: stage.calls, taken, still, sides: listSides() });
  // once it is over, no card is left over the end of it
  return pickShown().match.result ? { cards: [], dim: 0 } : shown;
}

// who an online match has been waiting for, in words, or null; a screen reader is told once
function describeLate() {
  const late = stage.flight.replay ? [] : stage.flight.link?.listLate() ?? [];
  const words = late.length ? `Waiting for ${nameSeats(late)}...` : null;
  if (words && words !== stage.late) tellScreenReader(words, 'en');
  stage.late = words;
  return words;
}

// the meter of a clash, the player's side of it first
function showClash({ clash }) {
  const read = readClash(clash, Boolean(stage.flight.replay), stage.flight.own, isAlly);
  return read && { ...read, names: read.between.map(i => stage.names[i]) };
}

// during the entrance there are only the names of who has stepped up, and what they say
function drawHud(drawn) {
  const { entrance, isCloseUp, flash, announced, still } = drawn;
  const { match } = pickShown();
  const { names } = stage;
  if (entrance) {
    const age = entrance.share * TURN_TICKS;
    hud.drawEntrance({
      names: entrance.entrants.map(i => names[i]), isOwn: isAlly(entrance.index), notes: listNotes(), still,
      canSkip: !stage.flight.link,
      said: entrance.line ? voiceBubble(entrance.line, age, isTeamFight()) : null,
    });
    return;
  }
  const arrow = isCloseUp ? null : findArrow(...forPair(match.fighters));
  const fighterBoxes = boxFighters(match);
  const clash = showClash(match);
  hud.draw({
    names: forPair(names),
    vitals: forPair(match.fighters).map(readVitals),
    healKey: stage.watched === stage.flight.own ? ' · H' : '',
    clock: formatClock(match.timeLeft),
    training: listTraining(match),
    ...listShouts(match, drawn),
    isCloseUp,
    flash,
    announced,
    still,
    arrow,
    cutIn: showCutIn(drawn, { fighterBoxes, arrow, clash }),
    portraits: stage.portraits,
    lit: fighterBoxes,
    said: findWinnerWords(match, isCloseUp),
    rest: listRest(match),
    tags: isTeamFight() && !isCloseUp ? listTags(match) : [],
    watching: match.result ? null : describeWatching(),
    isReplay: Boolean(stage.flight.replay),
    clash,
    waiting: describeLate(),
    notes: listNotes(),
  });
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
  if (stage.flight.tick >= BENCH_TICKS) finishBench();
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
  drawHud(drawFight());
  if ((stage.flight.paused && !stage.flight.link) || stage.bench?.report) restTiming();
  else timeFrame(start);
}

retryButton.addEventListener('click', retry);
backButton.addEventListener('click', pressBack);
// Tab goes to the next opponent; the browser is not to move the focus out of the page with it
addEventListener('keydown', event => {
  if (event.code === 'Tab' && app.scene === 'fight3d' && panel.hidden && !document.querySelector('dialog[open]')) event.preventDefault();
});
addEventListener('blur', () => { if (app.scene === 'fight3d' && !stage.flight.link) screens.pause(); });
registerScene('fight3d', {
  enter: enterFight3d, update: updateFight3d, render: renderFight3d, leave: leaveFight3d,
  music: 'fight', isTense: () => state3d.lowestShare <= LOW_HEALTH_SHARE,
});
