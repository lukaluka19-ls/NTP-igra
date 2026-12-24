// The 2D layer over the 3D view: the two names, the quality and the frame rate. It is drawn with
// the text helpers of the 2D game, which paint on whatever context is set.

import { W, H } from '../../constants/game.js';
import { RES, mainCtx, setContext } from '../../utils/context.js';
import { mkText, plainText } from '../../entities/overlays/text.js';

const MARGIN = 32, NAME_Y = 44, NAME_SIZE = 40, NOTE_Y = 36, NOTE_SIZE = 20;
const VITAL_Y = 86, VITAL_SIZE = 22, VITAL_GAP = 170;

export function createHud(canvas) {
  const context = canvas.getContext('2d');

  // as sharp as the 2D canvas
  function fitCanvas() {
    const width = Math.round(W * RES);
    if (canvas.width === width) return;
    canvas.width = width;
    canvas.height = Math.round(H * RES);
  }

  // one piece of text each, so that the cache of drawn text stays small
  function paintVitals({ health, energy }, x, align, step) {
    plainText(`Health ${health}`, x, VITAL_Y, VITAL_SIZE, '#fff', align);
    plainText(`Energy ${energy}`, x + step, VITAL_Y, VITAL_SIZE, '#fff', align);
  }

  function paint({ names: [player, opponent], vitals: [own, theirs], notes }) {
    mkText(player, MARGIN, NAME_Y, NAME_SIZE, 'gold', 'left');
    mkText(opponent, W - MARGIN, NAME_Y, NAME_SIZE, 'red', 'right');
    paintVitals(own, MARGIN, 'left', VITAL_GAP);
    paintVitals(theirs, W - MARGIN, 'right', -VITAL_GAP);
    notes.forEach((note, i) => plainText(note, W / 2, NOTE_Y + i * NOTE_SIZE * 1.4, NOTE_SIZE, '#fff'));
  }

  // names and vitals ({ health, energy }): the player's and the opponent's; notes: lines shown between them
  function draw(shown) {
    fitCanvas();
    context.setTransform(RES, 0, 0, RES, 0, 0);
    context.clearRect(0, 0, W, H);
    setContext(context);
    try {
      paint(shown);
    } finally {
      setContext(mainCtx);
    }
  }
  return { draw };
}
