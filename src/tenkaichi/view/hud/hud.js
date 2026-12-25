// The 2D layer over the 3D view: each fighter's health, energy, guard and heal, what is on them for a
// while, the time,
// combos and their damage, the call of a signature or super, the card of a super, the meter of a clash, the way to an opponent
// out of sight and a small note on quality and frame rate; in training a read-out in place of the time;
// during the entrance, only the names and what they say; what the winner says; and a mark on a replay. In a team fight
// there are small plates for the rest of each side and a name over everyone but you. Every reading is
// also written out, so none depends on colour, and sits on a dark plate, so it can be read against
// any sky. It is drawn with the shared helpers, which paint on whatever context is set.

import { W, H } from '../../../shared/constants/screen.js';
import { RES, ctx, mainCtx, setContext } from '../../../shared/utils/context.js';
import { roundedBox } from '../../../shared/utils/canvas.js';
import { mkText, plainText } from '../../../shared/utils/text.js';
import { MAX_ENERGY, MAX_GUARD, MAX_HEALTH } from '../../sim/tuning.js';
import {
  HEALTH_SEGMENTS, TRAINING_LINE_GAP, boxTrainingPanel, fillSegments, placeAnnouncement,
} from './hudReadouts.js';
import { paintBubble, paintCard, paintDim } from './comic.js';

const PLATE = 'rgba(12,7,6,0.8)', TRACK = '#1c1212', FRAME = '#9a8a7a';
const HEALTH = '#3ddc5a', HEALTH_LOW = '#ff7043', ENERGY = '#ffd21f', GUARD = '#4fc3f7', GUARD_LOW = '#ff6a5a';
const TEXT = '#ffffff', QUIET = '#d0d0d0', READY = '#9dffb0';

// from the outer edge of a fighter's own side, mirrored for the opponent
const PLATE_X = 18, PLATE_Y = 12, PLATE_WIDTH = 470, PLATE_HEIGHT = 146;
const BAR_X = 34, BAR_WIDTH = 312, SEGMENT_GAP = 6, NUMBER_X = BAR_X + BAR_WIDTH + 12;
const NAME_Y = 36, NAME_SIZE = 34;
const HEALTH_Y = 58, HEALTH_HEIGHT = 20;
const ENERGY_Y = 90, ENERGY_HEIGHT = 14, ENERGY_MARKS = [50, 100], MARK_Y = 116;
const STATUS_Y = 140, GUARD_BAR_X = BAR_X + 100, GUARD_BAR_WIDTH = 90, HEAL_X = BAR_X + 204;
const VALUE_SIZE = 22, STATUS_SIZE = 20, MARK_SIZE = 16;
const LOW_HEALTH = 50, LOW_GUARD = 35;

const CLOCK_Y = 45, CLOCK_SIZE = 40, CLOCK_WIDTH = 132;
const TRAINING_SIZE = 30, TRAINING_WIDTH = 190;
const LINE_SIZE = 18, LINES_WIDTH = 318;
// the rest of each side in a team fight: two columns under the clock
const SMALL_X = 496, SMALL_Y = 80, SMALL_WIDTH = 140, SMALL_HEIGHT = 42, SMALL_GAP = 4, SMALL_SIZE = 15, SMALL_BAR = 78;
const TAG_SIZE = 18, TARGET_TAG_SIZE = 21, MARKER = 11;
const ALLY = '#9fd6ff', FOE = '#ffb0a0';
const WATCHING_Y = H - 84;
const BADGE_Y = 176, BADGE_WIDTH = 240;    // one badge; more of them share the width of the plate
const COMBO_Y = 220, COMBO_SIZE = 38;
const DAMAGE_Y = 255, DAMAGE_SIZE = 26;
const CALL_Y = 292, CALL_SIZE = 30;
// the banner moves up out of the way of a winner shown close up
const BANNER_Y = 220, CLOSE_UP_BANNER_Y = 135, BANNER_SIZE = 90;
const ENTRANT_Y = H - 112, ENTRANT_SIZE = 64, ENTRANTS_SIZE = 44;    // of one, and of several
const HINT_Y = H - 48, HINT_SIZE = 22, HINT_WIDTH = 320;
const WAIT_Y = 360, WAIT_WIDTH = 560;
const NOTE_SIZE = 16, NOTE_GAP = 20, NOTE_WIDTH = 270;
const ARROW_SIZE = 22, ARROW_LABEL_GAP = 52, ARROW_LABEL_SIZE = 20;
const ANNOUNCE_SIZE = 56;
const CLASH_BAR_WIDTH = 340, CLASH_BAR_HEIGHT = 18, KNOB_WIDTH = 10;
const CLASH_TITLE_SIZE = 26, CLASH_COUNT_SIZE = 22, CLASH_WORD_SIZE = 18;
// down from the top of the clash meter
const CLASH_TITLE_DROP = 22, CLASH_NAMES_DROP = 50, CLASH_BAR_DROP = 80, CLASH_WORD_DROP = 110, CLASH_TIME_RISE = 10;
const POP_TICKS = 9, POP_FROM = 1.8, FADE_TICKS = 16;    // the announcer's line comes in large and fades out

// where things go on one side of the screen
function createSide(isRight) {
  return {
    align: isRight ? 'right' : 'left',
    at: x => (isRight ? W - x : x),
    // the left edge of a box that starts x in from this side and is `width` wide
    box: (x, width) => (isRight ? W - x - width : x),
  };
}
const SIDES = [createSide(false), createSide(true)];

function fillBox(x, y, width, height, style) {
  ctx.fillStyle = style;
  ctx.fillRect(x, y, width, height);
}

// a bar that empties towards its own side of the screen
function paintBar(side, x, y, width, height, share, style) {
  fillBox(side.box(x, width), y, width, height, TRACK);
  fillBox(side.box(x, width * share), y, width * share, height, style);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = FRAME;
  ctx.strokeRect(side.box(x, width), y, width, height);
}

const writeOn = (side, text, x, y, size, color = TEXT) => plainText(text, side.at(x), y, size, color, side.align);

function paintHealth(side, health) {
  const width = (BAR_WIDTH - SEGMENT_GAP * (HEALTH_SEGMENTS - 1)) / HEALTH_SEGMENTS;
  const style = health > LOW_HEALTH ? HEALTH : HEALTH_LOW;
  fillSegments(health).forEach((share, i) =>
    paintBar(side, BAR_X + i * (width + SEGMENT_GAP), HEALTH_Y, width, HEALTH_HEIGHT, share, style));
  writeOn(side, `Health ${health}`, NUMBER_X, HEALTH_Y + HEALTH_HEIGHT / 2, VALUE_SIZE);
}

// the marks are what the two biggest abilities will cost
function paintEnergy(side, energy) {
  paintBar(side, BAR_X, ENERGY_Y, BAR_WIDTH, ENERGY_HEIGHT, energy / MAX_ENERGY, ENERGY);
  ENERGY_MARKS.forEach(mark => {
    const x = BAR_X + BAR_WIDTH * mark / MAX_ENERGY - 2;
    fillBox(side.box(x, 2), ENERGY_Y - 4, 2, ENERGY_HEIGHT + 8, TEXT);
    plainText(String(mark), side.at(x), MARK_Y, MARK_SIZE, QUIET);
  });
  writeOn(side, `Energy ${energy}`, NUMBER_X, ENERGY_Y + ENERGY_HEIGHT / 2, VALUE_SIZE);
}

// only shown once some of it is gone
function paintGuard(side, guard) {
  if (guard >= MAX_GUARD) return;
  writeOn(side, `Guard ${guard}`, BAR_X, STATUS_Y, STATUS_SIZE);
  paintBar(side, GUARD_BAR_X, STATUS_Y - 5, GUARD_BAR_WIDTH, 10, guard / MAX_GUARD, guard < LOW_GUARD ? GUARD_LOW : GUARD);
}

// healKey: how the player asks for it, nothing on the opponent's side
function paintHeal(side, healUsed, healKey) {
  if (healUsed) writeOn(side, 'Corba used', HEAL_X, STATUS_Y, STATUS_SIZE, QUIET);
  else writeOn(side, `Corba ready${healKey}`, HEAL_X, STATUS_Y, STATUS_SIZE, READY);
}

function paintFighter(side, name, vitals, healKey) {
  roundedBox(side.box(PLATE_X, PLATE_WIDTH), PLATE_Y, PLATE_WIDTH, PLATE_HEIGHT, 10, PLATE);
  mkText(name, side.at(BAR_X), NAME_Y, NAME_SIZE, side === SIDES[0] ? 'gold' : 'red', side.align);
  paintHealth(side, vitals.health);
  paintEnergy(side, vitals.energy);
  paintGuard(side, vitals.guard);
  paintHeal(side, vitals.healUsed, healKey);
  paintBadges(side, vitals.badges);
}

function paintBadges(side, badges) {
  if (badges.length === 0) return;
  const width = badges.length > 1 ? PLATE_WIDTH : BADGE_WIDTH;
  roundedBox(side.box(PLATE_X, width), BADGE_Y - 16, width, 32, 8, PLATE);
  writeOn(side, badges.join(' · '), BAR_X, BADGE_Y, badges.length > 1 ? STATUS_SIZE : VALUE_SIZE, ENERGY);
}

// of one of the rest of a side: the name, and the health as a bar and a number
function paintSmallPlate(side, row, { name, health }) {
  const y = SMALL_Y + row * (SMALL_HEIGHT + SMALL_GAP), isOut = health <= 0;
  roundedBox(side.box(SMALL_X, SMALL_WIDTH), y, SMALL_WIDTH, SMALL_HEIGHT, 6, PLATE);
  writeOn(side, name, SMALL_X + 8, y + 13, SMALL_SIZE, isOut ? QUIET : side === SIDES[0] ? ALLY : FOE);
  paintBar(side, SMALL_X + 8, y + 26, SMALL_BAR, 8, health / MAX_HEALTH, health > LOW_HEALTH ? HEALTH : HEALTH_LOW);
  writeOn(side, isOut ? 'Out' : String(health), SMALL_X + SMALL_BAR + 16, y + 30, SMALL_SIZE, isOut ? QUIET : TEXT);
}

// over the head of the one you are locked on to: a mark that points down at them
function paintMarker(x, y) {
  ctx.beginPath();
  ctx.moveTo(x - MARKER, y);
  ctx.lineTo(x + MARKER, y);
  ctx.lineTo(x, y + MARKER * 1.4);
  ctx.closePath();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#000';
  ctx.stroke();
  ctx.fillStyle = ENERGY;
  ctx.fill();
}

function paintTag({ x, y, name, isAlly, isTarget }) {
  if (isTarget) paintMarker(x, y - MARKER);
  const words = isAlly ? `${name} (ally)` : name;
  plainText(words, x, isTarget ? y - MARKER - 14 : y, isTarget ? TARGET_TAG_SIZE : TAG_SIZE, isAlly ? ALLY : FOE);
}

function paintClock(clock, size = CLOCK_SIZE, width = CLOCK_WIDTH) {
  roundedBox((W - width) / 2, PLATE_Y, width, 62, 10, PLATE);
  mkText(clock, W / 2, CLOCK_Y, size, 'gold');
}

// training has no time to show, but lines on the dummy and the combos under its name
function paintTraining(lines) {
  paintClock('TRAINING', TRAINING_SIZE, TRAINING_WIDTH);
  const { top, height, firstLine } = boxTrainingPanel(lines.length);
  roundedBox((W - LINES_WIDTH) / 2, top, LINES_WIDTH, height, 8, PLATE);
  lines.forEach((line, i) => plainText(line, W / 2, firstLine + TRAINING_LINE_GAP * (i + 0.5), LINE_SIZE, TEXT));
}

function paintCombo(side, combo) {
  if (!combo) return;
  mkText(`${combo.hits} HIT COMBO`, side.at(BAR_X), COMBO_Y, COMBO_SIZE, 'gold', side.align);
  mkText(`${combo.damage} DAMAGE`, side.at(BAR_X), DAMAGE_Y, DAMAGE_SIZE, 'white', side.align);
}

function paintCall(side, call) {
  if (call) mkText(call, side.at(BAR_X), CALL_Y, CALL_SIZE, 'gold', side.align);
}

// still: reduced motion is asked for, so it neither shrinks into place nor grows
function paintAnnouncement({ line, age, left }, y, still) {
  const early = still ? 0 : Math.max(0, 1 - age / POP_TICKS);
  const scale = 1 + (POP_FROM - 1) * early * early;
  ctx.save();
  ctx.globalAlpha = Math.min(1, left / FADE_TICKS);
  ctx.translate(W / 2, y);
  ctx.scale(scale, scale);
  mkText(line.text, 0, 0, ANNOUNCE_SIZE, 'gold');
  ctx.restore();
}

function paintArrow({ x, y, angle, label }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(ARROW_SIZE, 0);
  ctx.lineTo(-ARROW_SIZE, -ARROW_SIZE);
  ctx.lineTo(-ARROW_SIZE / 3, 0);
  ctx.lineTo(-ARROW_SIZE, ARROW_SIZE);
  ctx.closePath();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#000';
  ctx.stroke();
  ctx.fillStyle = TEXT;
  ctx.fill();
  ctx.restore();
  plainText(label, x - Math.cos(angle) * ARROW_LABEL_GAP, y - Math.sin(angle) * ARROW_LABEL_GAP, ARROW_LABEL_SIZE, TEXT);
}

// The tug-of-war of two charged shots: each side's name over its end of a bar and its presses beside it,
// a mark that moves towards the one who is losing, who is ahead in words and a thin line for the time left
function paintClash({ presses: [own, rival], names, isOwn, lean, left, leader, title, box }) {
  const barLeft = (W - CLASH_BAR_WIDTH) / 2, barRight = barLeft + CLASH_BAR_WIDTH;
  const barY = box.top + CLASH_BAR_DROP, namesY = box.top + CLASH_NAMES_DROP;
  const knob = W / 2 + lean * (CLASH_BAR_WIDTH - KNOB_WIDTH) / 2 - KNOB_WIDTH / 2;
  const ahead = leader === null ? 'Even' : leader === 0 && isOwn ? 'You are ahead' : `${names[leader]} is ahead`;
  roundedBox(box.left, box.top, box.right - box.left, box.bottom - box.top, 10, PLATE);
  plainText(title, W / 2, box.top + CLASH_TITLE_DROP, CLASH_TITLE_SIZE, TEXT);
  plainText(isOwn ? 'You' : names[0], barLeft, namesY, CLASH_WORD_SIZE, TEXT, 'left');
  plainText(names[1], barRight, namesY, CLASH_WORD_SIZE, TEXT, 'right');
  fillBox(barLeft, barY - CLASH_BAR_HEIGHT / 2, CLASH_BAR_WIDTH, CLASH_BAR_HEIGHT, TRACK);
  fillBox(barLeft, barY - CLASH_BAR_HEIGHT / 2, knob - barLeft, CLASH_BAR_HEIGHT, GUARD);
  fillBox(knob, barY - CLASH_BAR_HEIGHT, KNOB_WIDTH, CLASH_BAR_HEIGHT * 2, TEXT);
  plainText(String(own), barLeft - 8, barY, CLASH_COUNT_SIZE, TEXT, 'right');
  plainText(String(rival), barRight + 8, barY, CLASH_COUNT_SIZE, TEXT, 'left');
  plainText(ahead, W / 2, box.top + CLASH_WORD_DROP, CLASH_WORD_SIZE, ENERGY);
  fillBox(barLeft, box.bottom - CLASH_TIME_RISE, CLASH_BAR_WIDTH * left, 4, QUIET);
}

// in the bottom right corner, out of the way
function paintNotes(notes) {
  const height = notes.length * NOTE_GAP + 8, top = H - height - 8;
  roundedBox(W - NOTE_WIDTH - 8, top, NOTE_WIDTH, height, 6, PLATE);
  notes.forEach((note, i) => plainText(note, W - 18, top + 4 + NOTE_GAP * (i + 0.5), NOTE_SIZE, TEXT, 'right'));
}

function paintHint(words, y = HINT_Y, width = HINT_WIDTH) {
  roundedBox((W - width) / 2, y - 18, width, 36, 8, PLATE);
  plainText(words, W / 2, y, HINT_SIZE, TEXT);
}

const paintSkipHint = () => paintHint('Press any button to skip');

// said: { bubble, age } of who is speaking, or null
function paintSaid(said, still) {
  if (said) paintBubble(said.bubble, said.age, still);
}

function paintEntrance({ names, isOwn, notes, said, still, canSkip }) {
  mkText(names.join(' · '), W / 2, ENTRANT_Y, names.length > 1 ? ENTRANTS_SIZE : ENTRANT_SIZE, isOwn ? 'gold' : 'red');
  paintSaid(said, still);
  if (canSkip) paintSkipHint();
  paintNotes(notes);
}

function paintReplayMark() {
  mkText('REPLAY', W / 2, ENTRANT_Y + 8, CALL_SIZE, 'white');
  paintSkipHint();
}

export function createHud(canvas) {
  const context = canvas.getContext('2d');

  // as sharp as the 2D canvas
  function fitCanvas() {
    const width = Math.round(W * RES);
    if (canvas.width === width) return;
    canvas.width = width;
    canvas.height = Math.round(H * RES);
  }

  // under the readings, so that they stay clear
  function paintFlash({ colour, opacity }) {
    ctx.globalAlpha = opacity;
    fillBox(0, 0, W, H, colour);
    ctx.globalAlpha = 1;
  }

  function paintFight({
    names, vitals, healKey, clock, training, combos, calls, banner, isCloseUp, arrow, notes, flash, announced, still,
    cutIn, portraits, lit, said, isReplay, clash, waiting, rest = [[], []], tags = [], watching = null,
  }) {
    if (cutIn.dim > 0) paintDim(cutIn.dim, lit);
    if (flash) paintFlash(flash);
    tags.forEach(paintTag);    // under the plates
    paintFighter(SIDES[0], names[0], vitals[0], healKey);
    paintFighter(SIDES[1], names[1], vitals[1], '');
    if (training) paintTraining(training);
    else paintClock(clock);
    if (!isCloseUp) rest.forEach((plates, i) => plates.forEach((plate, row) => paintSmallPlate(SIDES[i], row, plate)));
    combos.forEach((hits, i) => paintCombo(SIDES[i], hits));
    calls.forEach((call, i) => paintCall(SIDES[i], call));
    if (arrow) paintArrow(arrow);
    if (announced && !isCloseUp) paintAnnouncement(announced, placeAnnouncement(training?.length ?? 0), still);
    cutIn.cards.forEach(card => paintCard(card, portraits[card.fighter]));
    paintSaid(said, still);
    if (clash) paintClash(clash);
    if (banner) mkText(banner, W / 2, isCloseUp ? CLOSE_UP_BANNER_Y : BANNER_Y, BANNER_SIZE, 'gold');
    if (isReplay) paintReplayMark();
    if (watching && !isReplay) paintHint(watching, WATCHING_Y, WAIT_WIDTH);
    if (waiting) paintHint(waiting, WAIT_Y, WAIT_WIDTH);
    paintNotes(notes);
  }

  // paints over a cleared canvas with the shared helpers
  function paintAfresh(paint, shown) {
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

  // names, vitals ({ health, energy, guard, healUsed, badges }), combos ({ hits, damage } or null) and calls (words
  // or null): of the player, or the teammate they are watching, and of the one that one is locked on to; healKey: how the player
  // drinks, as words to go after the reading, or none; clock: the time left as text; training: the lines shown instead of it, or null;
  // banner: a word on how it ended, or null; isCloseUp: the winner fills the middle;
  // arrow ({ x, y, angle, label }) to the opponent, or null; notes: the small lines in the corner;
  // flash ({ colour, opacity }) over the whole screen, or null; announced ({ line, age, left }): the
  // announcer's, or null; still: reduced motion is asked for; cutIn ({ cards, dim }): the supers' cards,
  // with portraits (the head picture of each, or null) and lit (the boxes about the fighters) for them;
  // said ({ bubble, age }): the winner's words, or null; isReplay: the ending is being seen again;
  // rest: [the player's side, the other], each the plates ({ name, health }) of those not shown large;
  // tags ({ x, y, name, isAlly, isTarget }): the names over their heads; watching: whom the player watches
  // once they are out, in words, or null;
  // clash: as readClash has it, with the names of the two, or null; waiting: who an online match waits for, in words, or null
  const draw = shown => paintAfresh(paintFight, shown);
  // names: of who has stepped up; isOwn: whether that is the player's side; said: their words, or null;
  // canSkip: whether a press skips it
  const drawEntrance = shown => paintAfresh(paintEntrance, shown);
  return { draw, drawEntrance };
}
