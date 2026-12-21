'use strict';
// ============================================================
//  SOUND: synth effects, voice-over files (sounds/voices.js), music
// ============================================================
let AC = null, NOISE = null, MASTER = null;

function createAudio() {
  const context = new (window.AudioContext || window.webkitAudioContext)();
  const master = context.createGain();
  master.gain.value = 0.55;
  master.connect(context.destination);
  const noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const samples = noiseBuffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  AC = context;
  MASTER = master;
  NOISE = noiseBuffer;
}
function audio() {
  if (!AC) {
    try {
      createAudio();
    } catch (error) {
      console.warn('Audio is not available', error);
    }
  }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}

// ---------- synth building blocks ----------
function fadeOut(node, time, duration, volume) {
  node.gain.setValueAtTime(volume, time);
  node.gain.exponentialRampToValueAtTime(0.001, time + duration);
}
function noiseAt(time, duration, type, frequency, volume, destination, q = 1) {
  const source = AC.createBufferSource();
  source.buffer = NOISE;
  source.loop = true;
  const filter = AC.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  const gain = AC.createGain();
  fadeOut(gain, time, duration, volume);
  source.connect(filter).connect(gain).connect(destination || MASTER);
  source.start(time);
  source.stop(time + duration + 0.05);
  return { filter, time };
}
function toneAt(time, type, from, to, duration, volume, destination) {
  const oscillator = AC.createOscillator();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, time);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), time + duration);
  const gain = AC.createGain();
  fadeOut(gain, time, duration, volume);
  oscillator.connect(gain).connect(destination || MASTER);
  oscillator.start(time);
  oscillator.stop(time + duration + 0.05);
}
const noise = (duration, type, frequency, volume, q, delay = 0) => noiseAt(AC.currentTime + delay, duration, type, frequency, volume, MASTER, q);
const tone = (type, from, to, duration, volume, delay = 0) => toneAt(AC.currentTime + delay, type, from, to, duration, volume, MASTER);
function sweep(duration, from, to, sweepTime, volume, q) {
  const burst = noise(duration, 'bandpass', from, volume, q);
  burst.filter.frequency.exponentialRampToValueAtTime(to, burst.time + sweepTime);
}
function repeat(count, play) { for (let i = 0; i < count; i++) play(i); }

const SOUNDS = {
  whoosh: () => sweep(0.14, 700, 2600, 0.12, 0.22, 1.5),
  bigwhoosh: () => sweep(0.35, 300, 1800, 0.3, 0.4, 1.2),
  slurp: () => sweep(0.5, 400, 1600, 0.45, 0.35, 3),
  hit: () => { noise(0.09, 'lowpass', 2200, 0.7); tone('sine', 170, 45, 0.16, 0.8); },
  heavy: () => { noise(0.22, 'lowpass', 1600, 0.9); tone('sine', 120, 30, 0.3, 1); tone('square', 90, 40, 0.1, 0.15); },
  block: () => { tone('square', 900, 500, 0.06, 0.12); noise(0.06, 'highpass', 3000, 0.3); },
  clank: () => { tone('square', 1400, 900, 0.08, 0.1); tone('triangle', 2200, 1800, 0.15, 0.1); },
  jump: () => noise(0.08, 'bandpass', 500, 0.12),
  step: () => noise(0.05, 'lowpass', 300, 0.12),
  thud: () => { tone('sine', 90, 35, 0.25, 0.9); noise(0.15, 'lowpass', 400, 0.6); },
  bell: () => { tone('triangle', 880, 870, 1.2, 0.3); tone('sine', 1320, 1300, 1.0, 0.15); },
  ko: () => { tone('sine', 70, 25, 1.5, 1); noise(1.0, 'lowpass', 800, 0.6); },
  blast: () => { noise(0.6, 'lowpass', 3000, 0.9); tone('sine', 100, 25, 0.6, 1); },
  stinger: () => { tone('sawtooth', 55, 40, 1.4, 0.35); tone('sine', 110, 30, 1.2, 0.8); noise(0.9, 'lowpass', 900, 0.5); },
  shatter: () => { repeat(6, i => tone('square', rnd(1500, 3500), rnd(800, 2000), 0.07, 0.06, i * 0.03)); noise(0.3, 'highpass', 2500, 0.5); },
  tick: () => tone('square', 1200, 1100, 0.04, 0.06),
  type: () => tone('square', 1800, 1700, 0.03, 0.05),
  nope: () => tone('square', 160, 120, 0.15, 0.15),
  lock: () => { tone('square', 600, 1200, 0.12, 0.12); tone('triangle', 900, 1800, 0.2, 0.1, 0.05); },
  gong: () => { tone('sine', 98, 96, 3, 0.7); tone('sine', 196, 190, 2.4, 0.3); tone('triangle', 294, 290, 1.8, 0.15); noise(0.4, 'lowpass', 600, 0.4); },
  fatal: () => { tone('sawtooth', 40, 30, 2.5, 0.4); tone('sine', 80, 20, 2, 1); noise(1.6, 'lowpass', 500, 0.6); },
  crash: () => {
    noise(0.6, 'lowpass', 2600, 1);
    tone('sine', 90, 30, 0.5, 1);
    repeat(5, i => noise(0.08, 'bandpass', rnd(300, 1200), 0.6, 2, i * 0.06));
    repeat(4, i => tone('square', rnd(900, 1600), rnd(500, 900), 0.06, 0.08, 0.05 + i * 0.05));
  },
  squish: () => { tone('sine', 300, 60, 0.3, 0.6); noise(0.3, 'lowpass', 700, 0.7); },
  goal: () => { noise(1.6, 'bandpass', 900, 0.45, 0.6); tone('square', 2400, 2350, 0.25, 0.08); tone('square', 2400, 2350, 0.45, 0.08, 0.3); },
  glug: () => tone('sine', 220, 120, 0.12, 0.35),
  burp: () => { tone('sawtooth', 95, 70, 0.6, 0.35); noise(0.5, 'lowpass', 300, 0.4); },
  kickball: () => { noise(0.12, 'lowpass', 3000, 1); tone('sine', 220, 60, 0.25, 1); },
  swarm: () => repeat(18, i => tone('square', rnd(400, 1600), rnd(300, 1200), 0.05, 0.04, i * 0.05)),
  heal: () => repeat(4, i => tone('triangle', 660 * Math.pow(1.26, i), 660 * Math.pow(1.26, i), 0.35, 0.12, i * 0.09)),
};
function sfx(name) {
  if (!AC || AC.state !== 'running') return;
  try {
    SOUNDS[name]();
  } catch (error) {
    console.warn('Sound failed', name, error);
  }
}

// ---------- voice-over files (sounds/voices.js) ----------
const VO = {};
function loadVoiceFile([key, file]) {
  const clip = new Audio();
  clip.preload = 'auto';
  clip.addEventListener('error', () => { delete VO[key]; });
  clip.src = 'sounds/' + file;
  VO[key] = clip;
}
Object.entries(window.VOICES || {}).forEach(loadVoiceFile);

const warnPlayback = error => console.warn('Audio playback was blocked', error);
let VOICE = null;
function pickVoice() {
  if (!window.speechSynthesis) return;
  const english = speechSynthesis.getVoices().filter(voice => /^en/i.test(voice.lang));
  VOICE = english.find(voice => /David|Male|Daniel|Guy|George/i.test(voice.name)) || english[0] || null;
}
if (window.speechSynthesis) {
  pickVoice();
  speechSynthesis.onvoiceschanged = pickVoice;
}
function say(text, rate = 0.85, pitch = 0.3) {
  if (!settings.voice || !window.speechSynthesis || !text) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  if (VOICE) utterance.voice = VOICE;
  utterance.rate = rate;
  utterance.pitch = pitch;
  utterance.volume = 1;
  speechSynthesis.speak(utterance);
}
// play the voice file for `key` if there is one, otherwise speak `text` (if given)
function voice(key, text, rate = 0.75, pitch = 0.15) {
  if (!settings.voice) return;
  const clip = VO[key];
  if (clip) clip.cloneNode().play().catch(warnPlayback);
  else say(text, rate, pitch);
}
function voiceWins(character) {
  if (!settings.voice) return;
  if (VO[character.key] && VO.wins) {
    voice(character.key);
    setTimeout(() => voice('wins'), 750);
  } else say(character.name + ' wins', 0.8, 0.2);
}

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

const Music = {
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
    const secondsPerStep = 60 / (this.mode === 'title' ? 92 : 144) / 4;
    const playStep = this.mode === 'title' ? playTitleStep : playFightStep;
    while (this.nextT < AC.currentTime + 0.15) {
      if (this.out) playStep(this.step, this.nextT, this.out);
      this.nextT += secondsPerStep;
      this.step++;
    }
  },
};
const musicMode = () => G.scene === 'fight' ? 'fight' : 'title';
function toggleMusic() {
  settings.music = !settings.music;
  saveSettings();
  if (settings.music) Music.start(musicMode());
  else Music.stop();
}
