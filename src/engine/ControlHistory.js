// Remembers recent taps and clicks, so double taps and combo strings can be read.

import { DASH_BUFFER, DOUBLE_TAP } from '../constants/fighter.js';

const COMBO_GAP = 26, COMBO_SPAN = 90;
export class ControlHistory {
  constructor() {
    this.clock = 0;          // only advances while the fighter is simulated, so hit-stop does not age input
    this.directions = [];
    this.clicks = [];
  }
  tick() { this.clock++; }
  addDirection(key) {
    this.directions.push({ key, at: this.clock });
    while (this.directions.length > 8) this.directions.shift();
  }
  // true when the latest taps are this sequence, e.g. 'FF' for a dash
  endsWithTaps(sequence) {
    if (this.directions.length < sequence.length) return false;
    const tail = this.directions.slice(-sequence.length);
    if (tail.some((entry, i) => entry.key !== sequence[i])) return false;
    const last = tail[tail.length - 1].at;
    return this.clock - last <= DASH_BUFFER && last - tail[0].at <= DOUBLE_TAP;
  }
  clearDirections() { this.directions.length = 0; }
  addClick(key) {
    this.clicks.push({ key, at: this.clock });
    while (this.clicks.length > 6) this.clicks.shift();
  }
  // the clicks that belong to the current string, e.g. 'LRRL'
  clickString() {
    let string = '', previous = this.clock;
    for (let i = this.clicks.length - 1; i >= 0; i--) {
      const click = this.clicks[i];
      if (previous - click.at > COMBO_GAP || this.clock - click.at > COMBO_SPAN) break;
      string = click.key + string;
      previous = click.at;
    }
    return string;
  }
  clearClicks() { this.clicks.length = 0; }
}
