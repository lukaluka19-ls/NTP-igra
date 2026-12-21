'use strict';
// ============================================================
//  SOUND: synth effects, voice-over files (sounds/voices.js), music
// ============================================================
let AC = null, NOISE = null, MASTER = null;
function audio() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      MASTER = AC.createGain(); MASTER.gain.value = 0.55; MASTER.connect(AC.destination);
      NOISE = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
      const d = NOISE.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { AC = null; }
  }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function noiseAt(t, dur, type, freq, gain, dest, q = 1) {
  const s = AC.createBufferSource(); s.buffer = NOISE; s.loop = true;
  const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = AC.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(dest || MASTER); s.start(t); s.stop(t + dur + 0.05);
  return { s, f, g, t };
}
function toneAt(t, type, f0, f1, dur, gain, dest) {
  const o = AC.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  const g = AC.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(dest || MASTER); o.start(t); o.stop(t + dur + 0.05);
  return { o, g, t };
}
const noise = (dur, type, freq, gain, q, t0 = 0) => noiseAt(AC.currentTime + t0, dur, type, freq, gain, MASTER, q);
const tone = (type, f0, f1, dur, gain, t0 = 0) => toneAt(AC.currentTime + t0, type, f0, f1, dur, gain, MASTER);
function sfx(name) {
  if (!AC || AC.state !== 'running') return;
  try {
    switch (name) {
      case 'whoosh': { const n = noise(0.14, 'bandpass', 700, 0.22, 1.5); n.f.frequency.exponentialRampToValueAtTime(2600, n.t + 0.12); break; }
      case 'bigwhoosh': { const n = noise(0.35, 'bandpass', 300, 0.4, 1.2); n.f.frequency.exponentialRampToValueAtTime(1800, n.t + 0.3); break; }
      case 'hit': noise(0.09, 'lowpass', 2200, 0.7); tone('sine', 170, 45, 0.16, 0.8); break;
      case 'heavy': noise(0.22, 'lowpass', 1600, 0.9); tone('sine', 120, 30, 0.3, 1); tone('square', 90, 40, 0.1, 0.15); break;
      case 'block': tone('square', 900, 500, 0.06, 0.12); noise(0.06, 'highpass', 3000, 0.3); break;
      case 'clank': tone('square', 1400, 900, 0.08, 0.1); tone('triangle', 2200, 1800, 0.15, 0.1); break;
      case 'jump': noise(0.08, 'bandpass', 500, 0.12); break;
      case 'step': noise(0.05, 'lowpass', 300, 0.12); break;
      case 'thud': tone('sine', 90, 35, 0.25, 0.9); noise(0.15, 'lowpass', 400, 0.6); break;
      case 'bell': tone('triangle', 880, 870, 1.2, 0.3); tone('sine', 1320, 1300, 1.0, 0.15); break;
      case 'ko': tone('sine', 70, 25, 1.5, 1); noise(1.0, 'lowpass', 800, 0.6); break;
      case 'blast': noise(0.6, 'lowpass', 3000, 0.9); tone('sine', 100, 25, 0.6, 1); break;
      case 'stinger': tone('sawtooth', 55, 40, 1.4, 0.35); tone('sine', 110, 30, 1.2, 0.8); noise(0.9, 'lowpass', 900, 0.5); break;
      case 'shatter': for (let i = 0; i < 6; i++) tone('square', rnd(1500, 3500), rnd(800, 2000), 0.07, 0.06, i * 0.03); noise(0.3, 'highpass', 2500, 0.5); break;
      case 'tick': tone('square', 1200, 1100, 0.04, 0.06); break;
      case 'type': tone('square', 1800, 1700, 0.03, 0.05); break;
      case 'nope': tone('square', 160, 120, 0.15, 0.15); break;
      case 'lock': tone('square', 600, 1200, 0.12, 0.12); tone('triangle', 900, 1800, 0.2, 0.1, 0.05); break;
      case 'gong': tone('sine', 98, 96, 3, 0.7); tone('sine', 196, 190, 2.4, 0.3); tone('triangle', 294, 290, 1.8, 0.15); noise(0.4, 'lowpass', 600, 0.4); break;
      case 'fatal': tone('sawtooth', 40, 30, 2.5, 0.4); tone('sine', 80, 20, 2, 1); noise(1.6, 'lowpass', 500, 0.6); break;
      case 'crash': noise(0.6, 'lowpass', 2600, 1); tone('sine', 90, 30, 0.5, 1);
        for (let i = 0; i < 5; i++) noise(0.08, 'bandpass', rnd(300, 1200), 0.6, 2, i * 0.06);
        for (let i = 0; i < 4; i++) tone('square', rnd(900, 1600), rnd(500, 900), 0.06, 0.08, 0.05 + i * 0.05); break;
      case 'squish': tone('sine', 300, 60, 0.3, 0.6); noise(0.3, 'lowpass', 700, 0.7); break;
      case 'goal': noise(1.6, 'bandpass', 900, 0.45, 0.6); tone('square', 2400, 2350, 0.25, 0.08); tone('square', 2400, 2350, 0.45, 0.08, 0.3); break;
      case 'glug': tone('sine', 220, 120, 0.12, 0.35); break;
      case 'burp': tone('sawtooth', 95, 70, 0.6, 0.35); noise(0.5, 'lowpass', 300, 0.4); break;
      case 'kickball': noise(0.12, 'lowpass', 3000, 1); tone('sine', 220, 60, 0.25, 1); break;
      case 'swarm': for (let i = 0; i < 18; i++) tone('square', rnd(400, 1600), rnd(300, 1200), 0.05, 0.04, i * 0.05); break;
      case 'slurp': { const n = noise(0.5, 'bandpass', 400, 0.35, 3); n.f.frequency.exponentialRampToValueAtTime(1600, n.t + 0.45); break; }
      case 'heal': for (let i = 0; i < 4; i++) tone('triangle', 660 * Math.pow(1.26, i), 660 * Math.pow(1.26, i), 0.35, 0.12, i * 0.09); break;
    }
  } catch (e) { }
}

// ---------- voice-over files (sounds/voices.js) ----------
const VO = {};
for (const [k, file] of Object.entries(window.VOICES || {})) {
  const a = new Audio(); a.preload = 'auto';
  a.addEventListener('error', () => { delete VO[k]; });
  a.src = 'sounds/' + file;
  VO[k] = a;
}
let VOICE = null;
function pickVoice() {
  if (!window.speechSynthesis) return;
  const vs = speechSynthesis.getVoices();
  VOICE = vs.find(v => /David|Male|Daniel|Guy|George/i.test(v.name) && /^en/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null;
}
if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function say(text, rate = 0.85, pitch = 0.3) {
  if (!settings.voice || !window.speechSynthesis || !text) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    if (VOICE) u.voice = VOICE;
    u.rate = rate; u.pitch = pitch; u.volume = 1;
    speechSynthesis.speak(u);
  } catch (e) { }
}
// play the voice file for `key` if there is one, otherwise speak `text` (if given)
function voice(key, text, rate = 0.75, pitch = 0.15) {
  if (!settings.voice) return;
  const a = VO[key];
  if (a) { try { const c = a.cloneNode(); c.play().catch(() => { }); return; } catch (e) { } }
  say(text, rate, pitch);
}
function voiceWins(c) {
  if (!settings.voice) return;
  if (VO[c.key] && VO.wins) { voice(c.key); setTimeout(() => voice('wins'), 750); }
  else say(c.name + ' wins', 0.8, 0.2);
}

// ---------- music: optional files, otherwise original procedural tracks ----------
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
const Music = {
  playing: false, mode: null, timer: null, step: 0, nextT: 0, out: null, file: null,
  start(mode) {
    if (!settings.music || !audio()) return;
    if (this.playing && this.mode === mode) return;
    this.stop(); this.mode = mode; this.playing = true;
    const f = VO[mode === 'title' ? 'title_music' : 'music'];
    if (f) { this.file = f; f.loop = true; f.volume = 0.5; f.currentTime = 0; f.play().catch(() => { }); return; }
    this.out = AC.createGain(); this.out.gain.value = mode === 'title' ? 0.18 : 0.2; this.out.connect(MASTER);
    this.step = 0; this.nextT = AC.currentTime + 0.08;
    this.timer = setInterval(() => this.sched(), 25);
  },
  stop() {
    if (!this.playing) return;
    this.playing = false; clearInterval(this.timer); this.timer = null;
    if (this.file) { this.file.pause(); this.file = null; }
    if (this.out) { const o = this.out; o.gain.setTargetAtTime(0, AC.currentTime, 0.1); setTimeout(() => o.disconnect(), 700); this.out = null; }
  },
  sched() {
    const spb = 60 / (this.mode === 'title' ? 92 : 144) / 4;
    while (this.nextT < AC.currentTime + 0.15) { this.note(this.step, this.nextT); this.nextT += spb; this.step++; }
  },
  note(s, t) {
    const o = this.out; if (!o) return;
    const i = s % 16;
    if (this.mode === 'title') {
      const bar = (s >> 4) % 4, r = [45, 41, 43, 40][bar];
      if (i === 0) for (const n of [r - 24, r - 12]) {
        const os = AC.createOscillator(); os.type = 'sawtooth'; os.frequency.value = midi(n);
        const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
        const g = AC.createGain(); g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.25, t + 0.4); g.gain.exponentialRampToValueAtTime(0.001, t + 2.6);
        os.connect(lp).connect(g).connect(o); os.start(t); os.stop(t + 2.7);
      }
      if (i === 0 || i === 8) toneAt(t, 'sine', 95, 38, 0.45, 1, o);
      if (i === 12 && bar % 2) toneAt(t, 'sine', 120, 45, 0.3, 0.6, o);
      if (i % 4 === 2) { const n = r + 12 + [0, 3, 7, 10][(s >> 2) % 4]; toneAt(t, 'triangle', midi(n), midi(n), 0.6, 0.05, o); }
      return;
    }
    const bar = (s >> 4) % 8;
    if (i % 4 === 0 || i === 10) toneAt(t, 'sine', 140, 38, 0.18, 0.9, o);
    if (i === 4 || i === 12) { noiseAt(t, 0.14, 'highpass', 1400, 0.45, o); toneAt(t, 'triangle', 220, 120, 0.08, 0.25, o); }
    if (i % 2 === 1) noiseAt(t, 0.03, 'highpass', 8000, 0.1, o);
    const r = [45, 45, 41, 43, 45, 45, 48, 40][bar];
    if ([0, 3, 6, 8, 11, 14].includes(i)) {
      const os = AC.createOscillator(); os.type = 'sawtooth'; os.frequency.value = midi(r - 12 + (i === 6 || i === 14 ? 12 : 0));
      const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 6;
      const g = AC.createGain(); g.gain.setValueAtTime(0.32, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
      os.connect(lp).connect(g).connect(o); os.start(t); os.stop(t + 0.2);
    }
    if (bar >= 4 && i % 2 === 0) { const n = r + 12 + [0, 3, 7, 12, 7, 3, 0, 7][(i / 2) % 8]; toneAt(t, 'square', midi(n), midi(n), 0.1, 0.045, o); }
    if (bar < 4 && i === 0) toneAt(t, 'triangle', midi(r + 24), midi(r + 24), 0.9, 0.05, o);
  }
};
const musicMode = () => G.scene === 'fight' ? 'fight' : 'title';
function toggleMusic() { settings.music = !settings.music; saveSettings(); if (settings.music) Music.start(musicMode()); else Music.stop(); }
