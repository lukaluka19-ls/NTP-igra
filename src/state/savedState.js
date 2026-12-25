// What is kept from one visit to the next: the fights won and the settings.

import { store } from '../utils/storage.js';

export let totalWins = store.get('ntp_wins', 0);
export function countWin() { totalWins++; }
export const settings = Object.assign({ music: true, voice: true }, store.get('ntp_settings', {}));
export const saveSettings = () => store.set('ntp_settings', settings);
