// Music files or procedural tracks.

import { MAX_HP } from '../constants/fighter.js';
import { app } from '../state/appState.js';
import { G } from '../state/gameState.js';
import { settings, saveSettings } from '../state/savedState.js';
import { AC, MASTER, audio, noiseAt, toneAt } from './soundHandler.js';
import { VO, warnPlayback } from './voiceHandler.js';

// ---------- music: optional files, otherwise original procedural tracks ----------
const midi = note => 440 * Math.pow(2, (note - 69) / 12);

function synthNote(time, note, out, { cutoff, q, attack, volume, release, stop }) {
  const oscillator = AC.createOscillator();
  oscillator.type = 'sawtooth';
  oscillator.frequency.value = midi(note);
  const filter = AC.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  filter.Q.value = q;
  const gain = AC.createGain();
  if (attack) {
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(volume, time + attack);
  } else gain.gain.setValueAtTime(volume, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + release);
  oscillator.connect(filter).connect(gain).connect(out);
  oscillator.start(time);
  oscillator.stop(time + stop);
}
const PAD = { cutoff: 380, q: 1, attack: 0.4, volume: 0.25, release: 2.6, stop: 2.7 };
const BASS = { cutoff: 520, q: 6, attack: 0, volume: 0.32, release: 0.17, stop: 0.2 };

function playTitleStep(step, time, out) {
  const beat = step % 16, bar = (step >> 4) % 4, root = [45, 41, 43, 40][bar];
  if (beat === 0) for (const note of [root - 24, root - 12]) synthNote(time, note, out, PAD);
  if (beat === 0 || beat === 8) toneAt(time, 'sine', 95, 38, 0.45, 1, out);
  if (beat === 12 && bar % 2) toneAt(time, 'sine', 120, 45, 0.3, 0.6, out);
  if (beat % 4 === 2) {
    const frequency = midi(root + 12 + [0, 3, 7, 10][(step >> 2) % 4]);
    toneAt(time, 'triangle', frequency, frequency, 0.6, 0.05, out);
  }
}

function playDrums(beat, time, out) {
  if (beat % 4 === 0 || beat === 10) toneAt(time, 'sine', 140, 38, 0.18, 0.9, out);
  if (beat === 4 || beat === 12) {
    noiseAt(time, 0.14, 'highpass', 1400, 0.45, out);
    toneAt(time, 'triangle', 220, 120, 0.08, 0.25, out);
  }
  if (beat % 2 === 1) noiseAt(time, 0.03, 'highpass', 8000, 0.1, out);
}

function playFightStep(step, time, out) {
  const beat = step % 16, bar = (step >> 4) % 8, root = [45, 45, 41, 43, 45, 45, 48, 40][bar];
  playDrums(beat, time, out);
  if ([0, 3, 6, 8, 11, 14].includes(beat)) synthNote(time, root - 12 + (beat === 6 || beat === 14 ? 12 : 0), out, BASS);
  if (bar >= 4 && beat % 2 === 0) {
    const frequency = midi(root + 12 + [0, 3, 7, 12, 7, 3, 0, 7][(beat / 2) % 8]);
    toneAt(time, 'square', frequency, frequency, 0.1, 0.045, out);
  }
  if (bar < 4 && beat === 0) toneAt(time, 'triangle', midi(root + 24), midi(root + 24), 0.9, 0.05, out);
}

const TENSE_TEMPO = 1.15, LOW_HEALTH = MAX_HP * 0.25;

function isTense() {
  // the 3D fight has one round, and notes itself how low the worse off is
  if (app.scene === 'fight3d') return G.lowestShare3d <= LOW_HEALTH / MAX_HP;
  if (app.scene !== 'fight' || (G.phase !== 'fight' && G.phase !== 'finish')) return false;
  const decidingRound = G.wins[0] === 1 && G.wins[1] === 1;
  return decidingRound || G.fighters.some(fighter => fighter.hp <= LOW_HEALTH);
}
const musicTempo = () => isTense() ? TENSE_TEMPO : 1;

export const Music = {
  playing: false, mode: null, timer: null, step: 0, nextT: 0, out: null, file: null,
  start(mode) {
    if (!settings.music || !audio()) return;
    if (this.playing && this.mode === mode) return;
    this.stop();
    this.mode = mode;
    this.playing = true;
    const clip = VO[mode === 'title' ? 'title_music' : 'music'];
    if (clip) this.startFile(clip);
    else this.startSynth(mode);
  },
  startFile(clip) {
    this.file = clip;
    clip.loop = true;
    clip.volume = 0.5;
    clip.currentTime = 0;
    clip.play().catch(warnPlayback);
    this.timer = setInterval(() => { clip.playbackRate = musicTempo(); }, 250);
  },
  startSynth(mode) {
    this.out = AC.createGain();
    this.out.gain.value = mode === 'title' ? 0.18 : 0.2;
    this.out.connect(MASTER);
    this.step = 0;
    this.nextT = AC.currentTime + 0.08;
    this.timer = setInterval(() => this.schedule(), 25);
  },
  stop() {
    if (!this.playing) return;
    this.playing = false;
    clearInterval(this.timer);
    this.timer = null;
    if (this.file) {
      this.file.pause();
      this.file = null;
    }
    if (this.out) this.fadeSynth();
  },
  fadeSynth() {
    const out = this.out;
    out.gain.setTargetAtTime(0, AC.currentTime, 0.1);
    setTimeout(() => out.disconnect(), 700);
    this.out = null;
  },
  schedule() {
    const secondsPerStep = 60 / (this.mode === 'title' ? 92 : 144) / 4 / musicTempo();
    const playStep = this.mode === 'title' ? playTitleStep : playFightStep;
    while (this.nextT < AC.currentTime + 0.15) {
      if (this.out) playStep(this.step, this.nextT, this.out);
      this.nextT += secondsPerStep;
      this.step++;
    }
  },
};
const FIGHT_SCENES = ['fight', 'fight3d'];
export const musicMode = () => FIGHT_SCENES.includes(app.scene) ? 'fight' : 'title';

// sound may start only after a key press or a click
export function unlockMusic() {
  if (app.audioOn) return;
  app.audioOn = true;
  audio();
  Music.start(musicMode());
}

export function toggleMusic() {
  settings.music = !settings.music;
  saveSettings();
  if (settings.music) Music.start(musicMode());
  else Music.stop();
}
