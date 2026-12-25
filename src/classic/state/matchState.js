// Rounds, match phases and the fight update.

import { STAGE_W } from '../constants/stage.js';
import { MAX_HP } from '../constants/fighter.js';
import { BLANK } from '../config/controls.js';
import { store } from '../../shared/utils/storage.js';
import { app } from '../../shared/state/appState.js';
import { G } from './gameState.js';
import { totalWins, countWin } from '../../shared/state/savedState.js';
import { pressed } from '../../shared/engine/InputHandler.js';
import { sfx } from '../../shared/engine/soundHandler.js';
import { voice, voiceWins } from '../../shared/engine/voiceHandler.js';
import { Music, toggleMusic } from '../../shared/engine/musicHandler.js';
import { updateCamera } from '../engine/Camera.js';
import { separate, limitSeparation } from '../engine/combat.js';
import { localController } from '../engine/controllers/localController.js';
import { createCpuController } from '../engine/controllers/cpuController.js';
import { CHARS, isLocked, playable } from '../../shared/state/roster.js';
import { Fighter } from '../entities/fighters/Fighter.js';
import { matchProgress, startFatality, updateFatality, holdsFinalPose } from '../entities/fatalities/registry.js';
import { updateProjectiles } from '../entities/projectiles/projectiles.js';
import { updateEffects } from '../entities/effects/particles.js';
import { openHelp, closeHelp } from '../entities/overlays/HelpOverlay.js';
import { changeScene } from '../../shared/scenes/registry.js';
import { SEL } from './selectionState.js';
import { roundOver } from './roundState.js';
import { arenaOf, pickArena } from '../entities/stage/arenas/registry.js';
import { showArena } from '../entities/stage/layers.js';
import { createDummyController } from '../engine/controllers/dummyController.js';
import { resetTraining, updateTraining } from './trainingState.js';

const LOW_HEALTH = MAX_HP * 0.25;

// SEL.online is set when two people play over the network; otherwise the opponent is the CPU
function createControllers() {
  if (SEL.online) return SEL.online.controllers;
  return [localController, G.training ? createDummyController() : createCpuController()];
}

export function startMatch() {
  const player = CHARS[SEL.p1], opponent = CHARS[SEL.cpu];
  // the other person picks from what they have unlocked, not from what is unlocked here
  if (!SEL.online && (!playable(player) || !playable(opponent))) return false;
  G.training = SEL.training && !SEL.online;
  const [first, second] = createControllers();
  G.fighters = [new Fighter(player, 0, first), new Fighter(opponent, 1, second)];
  G.fighters.forEach((f, side) => { f.outfit = SEL.outfits[side]; });   // drawing only
  if (player === opponent) Object.assign(G.fighters[1].colors, { shorts: '#455a64', trim: '#ffeb3b', gloves: '#f5f5f5' });
  newMatch();
  return true;
}

function rematch() {
  newMatch();
}

function newMatch() {
  G.wins = [0, 0];
  G.round = 1;
  G.newUnlock = null;
  // left over from menus or an abandoned match; frame also times the breathing pose, which moves hit boxes
  Object.assign(G, { frame: 0, hitstop: 0, slowmo: 0, shake: 0, flash: 0, punch: 0 });
  G.fighters.forEach(f => Object.assign(f, { healUsed: false, meter: 0, askedRematch: false }));
  Music.start('fight');
  // drawing only; online, both show the one seat 0 picked
  G.arena = SEL.online ? SEL.online.arena : SEL.arena || pickArena(G.arena);
  showArena(G.arena);
  startRound();
  if (G.training) startPractice();
}

// training has no announcements: straight to fighting
function startPractice() {
  resetTraining();
  Object.assign(G, { phase: 'fight', banner: null });
}

function announceRound() {
  const final = G.wins[0] === 1 && G.wins[1] === 1;
  const place = G.round === 1 && arenaOf(G.arena).name;
  G.banner = { text: final ? 'FINAL ROUND' : 'ROUND ' + G.round, sub: place || null, t: 0 };
  sfx('bell');
  voice(final ? 'final_round' : 'round' + G.round, final ? 'Final round' : 'Round ' + G.round, 0.8, 0.2);
}

function startRound() {
  G.fighters.forEach(f => f.reset());
  Object.assign(G, {
    effects: [], projectiles: [], decals: [], combos: [null, null],
    phase: 'intro', phaseT: 0, time: 60 * 60, winner: -1, finisher: -1,
    cam: STAGE_W / 2, zoom: 1, dark: 0, darkT: 0, fat: null, typed: '', moonBroken: false,
  });
  announceRound();
}

// ---------- end of a round ----------

function recordWin() {
  const lockedBefore = CHARS.filter(isLocked);
  countWin();
  store.set('ntp_wins', totalWins);
  const unlocked = lockedBefore.filter(c => !isLocked(c));
  if (unlocked.length) G.newUnlock = unlocked.map(c => c.name).join(', ');
}

function endMatch() {
  const winner = G.fighters[G.wins[0] >= 2 ? 0 : 1];
  G.phase = 'over';
  G.phaseT = 0;
  const sub = G.lastHow === 'fatality' ? 'FATALITY' : G.lastHow === 'finish' ? 'FINISHED' : null;
  G.banner = { text: winner.char.name.toUpperCase() + ' WINS', sub, t: 0, big: true, stay: true, style: G.lastHow === 'fatality' ? 'blood' : 'gold' };
  voiceWins(winner.char);
  if (winner.local) recordWin();
}

function declareDraw() {
  G.phase = 'over';
  G.phaseT = 0;
  G.banner = { text: 'DRAW GAME', t: 0, big: true, stay: true };
}

// ---------- one update per phase ----------
function updateIntro() {
  if (G.phaseT === 75) {
    G.banner = { text: 'FIGHT!', t: 0, big: true };
    sfx('stinger');
    voice('fight', 'Fight!');
  }
  if (G.phaseT >= 110) G.phase = 'fight';
}

function callTimeUp() {
  const [a, b] = G.fighters;
  const winner = a.hp === b.hp ? -1 : (a.hp > b.hp ? 0 : 1);
  roundOver(winner, winner < 0 ? -1 : 1 - winner, 'time');
}

function updateClock() {
  if (G.phaseT > 40 && G.banner && G.banner.text === 'FIGHT!') G.banner = null;
  if (--G.time <= 0) callTimeUp();
}

function typeName(finisher, target) {
  if (!finisher.cpu) {
    for (const letter of finisher.controller.typed()) {
      G.typed = (G.typed + letter).slice(-24);
      sfx('type');
    }
  } else if (G.cpuType && G.phaseT > 45 && G.phaseT % 10 === 0 && !G.typed.endsWith(target)) {
    G.typed += target[matchProgress(G.typed, target)];
    sfx('type');
  }
}

function spareLoser(loser) {
  loser.dizzyNext = false;
  loser.setState('fall');
  loser.vy = -3;
  loser.vx = 0;
  roundOver(G.finisher, loser.idx, 'ko');
}

function updateFinishHim() {
  const finisher = G.fighters[G.finisher], loser = G.fighters[1 - G.finisher], target = loser.char.key;
  typeName(finisher, target);
  if (G.typed.endsWith(target) && loser.state === 'dizzy' && finisher.grounded) startFatality(G.finisher);
  else if (--G.finishT <= 0) spareLoser(loser);
}

function strikeWinPose() {
  if (holdsFinalPose()) return;
  const winner = G.fighters[G.winner];
  if (winner.grounded && winner.is('winReady')) winner.setState('win');
}

function updateAftermath() {
  if (G.phaseT > 60 && G.winner >= 0) strikeWinPose();
  const wait = G.lastHow === 'fatality' ? 70 : G.lastHow === 'finish' ? 200 : 190;
  if (G.phaseT !== wait) return;
  if (G.wins[0] >= 2 || G.wins[1] >= 2) endMatch();
  else if (G.round >= 9) declareDraw();
  else {
    G.round++;
    startRound();
  }
}
const PHASE_UPDATES = { intro: updateIntro, fight: updateClock, finish: updateFinishHim, fatality: updateFatality, ko: updateAftermath, over: () => {} };

// ---------- one frame of the fight ----------
function inputFor(f) {
  const active = G.phase === 'fight' || G.phase === 'finish';
  if (!active || (G.phase === 'finish' && f.idx !== G.finisher)) return BLANK;
  return f.controller.read(f, G.fighters[1 - f.idx]);
}

function updateFighters() {
  const [a, b] = G.fighters;
  for (const f of G.fighters) f.setInput(inputFor(f));
  a.update(b);
  b.update(a);
  separate(a, b);
  limitSeparation(a, b);
}

function drainHealthBars() {
  for (const f of G.fighters) {
    if (G.frame - f.lastHit > 40 && f.combo === 0) f.dispHp = Math.max(f.hp, f.dispHp - 0.7);
    if (f.dispHp < f.hp) f.dispHp = f.hp;
  }
}

function updateScreenEffects() {
  updateEffects();
  G.shake *= 0.85;
  if (G.shake < 0.4) G.shake = 0;
  G.flash *= 0.88;
  G.punch = G.punch < 0.004 ? 0 : G.punch * 0.86;
  G.dark += (G.darkT - G.dark) * 0.05;
  if (G.banner) G.banner.t++;
  for (const combo of G.combos) if (combo) combo.t--;
}

// true while the simulation is frozen (hit-stop) or skipping a frame (slow motion)
function consumeFreezeFrame() {
  if (G.hitstop > 0) { G.hitstop--; return true; }
  if (G.slowmo > 0) {
    G.slowmo--;
    if (G.slowmo % 2) return true;
  }
  return false;
}

// presses made during a frozen frame are remembered and come out when the game resumes
function bufferPlayerInput() {
  if (G.phase !== 'fight' && G.phase !== 'finish') return;
  for (const f of G.fighters) {
    if (f.cpu || (G.phase === 'finish' && f.idx !== G.finisher)) continue;
    f.setInput(inputFor(f));
    f.recordInput();
  }
}

// every person has to ask, in any order; against the CPU that is just the one player
function wantsRematch() {
  if (G.phase !== 'over' || G.phaseT <= 30) return false;
  const people = G.fighters.filter(f => !f.cpu);
  for (const f of people) f.askedRematch ||= f.controller.wantsRematch();
  return people.every(f => f.askedRematch);
}

// opens or closes the help panel; true when the key press was spent on it
function toggleHelp(typing) {
  if (app.helpOpen) {
    if (!pressed.Escape && !pressed.KeyP) return false;
    closeHelp();
    return true;
  }
  if (!pressed.KeyP || typing) return false;
  openHelp();
  return true;
}

// for the music: a round being fought that is the deciding one, or has someone low
export function isTense() {
  if (G.phase !== 'fight' && G.phase !== 'finish') return false;
  const decidingRound = G.wins[0] === 1 && G.wins[1] === 1;
  return decidingRound || G.fighters.some(fighter => fighter.hp <= LOW_HEALTH);
}

function leaveFight() {
  if (SEL.online) SEL.online.leave();
  else changeScene('select');
}

export function updateFight() {
  const typing = G.phase === 'finish';
  const spentOnHelp = toggleHelp(typing);
  // help pauses a match against the CPU, but the other person online cannot be frozen
  if (!SEL.online && (spentOnHelp || app.helpOpen)) return;
  G.frame++;
  if (pressed.Escape && !spentOnHelp) { leaveFight(); return; }
  if (pressed.KeyM && !typing) toggleMusic();
  updateScreenEffects();
  if (wantsRematch()) { rematch(); return; }
  if (consumeFreezeFrame()) { bufferPlayerInput(); return; }
  G.phaseT++;
  if (G.training) updateTraining();
  PHASE_UPDATES[G.phase]();
  updateFighters();
  updateProjectiles();
  updateCamera();
  drainHealthBars();
}
