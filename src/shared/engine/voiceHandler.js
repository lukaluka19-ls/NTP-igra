// Voice-over files with speech synthesis as fallback.

import { VOICES } from '../config/voices.js';
import { settings } from '../state/savedState.js';

// ---------- voice-over files (src/shared/config/voices.js) ----------
export const VO = {};

function loadVoiceFile([key, file]) {
  const clip = new Audio();
  clip.preload = 'auto';
  clip.addEventListener('error', () => { delete VO[key]; });
  clip.src = 'sounds/' + file;
  VO[key] = clip;
}
Object.entries(VOICES).forEach(loadVoiceFile);
export const warnPlayback = error => console.warn('Audio playback was blocked', error);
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

// languages close enough to read each other's text
const SIMILAR = { sr: ['sr', 'hr', 'bs'] };

function speakerFor(lang) {
  const code = lang.slice(0, 2), voices = speechSynthesis.getVoices();
  return (SIMILAR[code] || [code]).map(near => voices.find(voice => voice.lang.startsWith(near))).find(Boolean);
}

const canSpeak = text => Boolean(settings.voice && window.speechSynthesis && text);

// lang, e.g. 'de-DE', picks a matching voice when the computer has one, otherwise the usual voice reads it
function createUtterance(text, rate, pitch, lang) {
  const utterance = new SpeechSynthesisUtterance(text);
  const speaker = (lang && speakerFor(lang)) || VOICE;
  if (lang) utterance.lang = speaker?.lang || lang;
  if (speaker) utterance.voice = speaker;
  utterance.rate = rate;
  utterance.pitch = pitch;
  utterance.volume = 1;
  return utterance;
}

export function say(text, rate = 0.85, pitch = 0.3, lang) {
  if (!canSpeak(text)) return;
  speechSynthesis.cancel();
  speechSynthesis.speak(createUtterance(text, rate, pitch, lang));
}

// after whatever is being said, without cutting it off
export function sayNext(text, rate = 0.85, pitch = 0.3, lang) {
  if (canSpeak(text)) speechSynthesis.speak(createUtterance(text, rate, pitch, lang));
}

// play the voice file for `key` if there is one, otherwise speak `text` (if given)
export function voice(key, text, rate = 0.75, pitch = 0.15, lang) {
  if (!settings.voice) return;
  const clip = VO[key];
  if (clip) clip.cloneNode().play().catch(warnPlayback);
  else say(text, rate, pitch, lang);
}

export function voiceWins(character) {
  if (!settings.voice) return;
  if (VO[character.key] && VO.wins) {
    voice(character.key);
    setTimeout(() => voice('wins'), 750);
  } else say(character.name + ' wins', 0.8, 0.2);
}
