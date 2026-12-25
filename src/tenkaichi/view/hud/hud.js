// The 2D layer over the 3D view: each fighter's health, energy, guard and heal, what is on them for a
// while, the time,
// combos and their damage, the call of a signature or super, the card of a super, the meter of a clash, the way to an opponent
// out of sight and a small note on quality and frame rate; in training a read-out in place of the time;
// during the entrance, only the names and what they say; what the winner says; and a mark on a replay. In a team fight
// there are small plates for the rest of each side and a name over everyone but you. Every reading is
// also written out, so none depends on colour, and it can be read against
// any sky: on a slab, or in an ink outline. It is drawn with the shared helpers, which paint on whatever
// context is set.

import { W, H } from '../../../shared/constants/screen.js';
import { RES, ctx, mainCtx, setContext } from '../../../shared/utils/context.js';
import { HAZE, HOT, INK, MINT, PAPER, RED, SKY, TAPE } from '../../../shared/constants/palette.js';
import { slab } from '../../../shared/utils/slab.js';
import { inkText, lettering, measureLettering, plainText } from '../../../shared/utils/text.js';
import { MAX_ENERGY, MAX_GUARD, MAX_HEALTH } from '../../sim/tuning.js';
import {
  HEALTH_SEGMENTS, TRAINING_LINE_GAP, boxTrainingPanel, fillSegments, placeAnnouncement,
} from './hudReadouts.js';
import { paintBubble, paintCard, paintDim } from './comic.js';

const TRACK = INK, SHADE = 'rgba(42,10,58,0.82)', QUIET = HAZE, READY = MINT;
const HEALTH = RED, HEALTH_LOW = HOT, ENERGY = SKY, GUARD = PAPER, GUARD_LOW = HOT;
const TEXT = PAPER, ALLY = SKY, FOE = '#ffa8c4';

// from the outer edge of a fighter's own side, mirrored for the opponent
const BAR_X = 34, BAR_WIDTH = 312, SEGMENT_GAP = 9, NUMBER_X = BAR_X + BAR_WIDTH + 14;
const PLATE_X = 18, PLATE_WIDTH = 470;
const NAME_Y = 36, NAME_SIZE = 36, NAME_HEIGHT = 40, NAME_PAD = 16;
const HEALTH_Y = 65, HEALTH_HEIGHT = 22;
const ENERGY_Y = 100, ENERGY_HEIGHT = 12, ENERGY_MARKS = [50, 100], MARK_Y = 124;
const STATUS_Y = 145, GUARD_BAR_X = BAR_X + 100, GUARD_BAR_WIDTH = 90, HEAL_X = BAR_X + 204;
const VALUE_SIZE = 24, STATUS_SIZE = 21, MARK_SIZE = 17;
const LOW_HEALTH = 50, LOW_GUARD = 35;

const CLOCK_Y = 43, CLOCK_SIZE = 48, CLOCK_WIDTH = 132, CLOCK_HEIGHT = 56;
const TRAINING_SIZE = 34, TRAINING_WIDTH = 180;
const LINE_SIZE = 16, LINES_WIDTH = 340;
// the rest of each side in a team fight: two columns under the clock
const SMALL_X = 496, SMALL_Y = 80, SMALL_WIDTH = 140, SMALL_HEIGHT = 42, SMALL_GAP = 4, SMALL_SIZE = 17, SMALL_BAR = 78;
const TAG_SIZE = 21, TARGET_TAG_SIZE = 24, MARKER = 11;
const WATCHING_Y = H - 84;
const BADGE_Y = 178, BADGE_WIDTH = 240;    // one badge; more of them share the width of the plate
const COMBO_Y = 220, COMBO_SIZE = 46;
const DAMAGE_Y = 258, DAMAGE_SIZE = 30;
const CALL_Y = 296, CALL_SIZE = 36;
// the banner moves up out of the way of a winner shown close up
const BANNER_Y = 220, CLOSE_UP_BANNER_Y = 135, BANNER_SIZE = 130;
const ENTRANT_Y = H - 112, ENTRANT_SIZE = 76, ENTRANTS_SIZE = 52;    // of one, and of several
const HINT_Y = H - 48, HINT_SIZE = 19, HINT_WIDTH = 320;
const WAIT_Y = 360, WAIT_WIDTH = 560;
const NOTE_SIZE = 15, NOTE_GAP = 19;
const ARROW_SIZE = 22, ARROW_LABEL_GAP = 52, ARROW_LABEL_SIZE = 23;
const ANNOUNCE_SIZE = 72;
const SLOPE = -0.05;    // radians a sound word stands off level
const CLASH_BAR_WIDTH = 340, CLASH_BAR_HEIGHT = 18, KNOB_WIDTH = 10;
const CLASH_TITLE_SIZE = 32, CLASH_COUNT_SIZE = 28, CLASH_WORD_SIZE = 22;
// down from the top of the clash meter
const CLASH_TITLE_DROP = 24, CLASH_NAMES_DROP = 52, CLASH_BAR_DROP = 80, CLASH_WORD_DROP = 110, CLASH_TIME_RISE = 12;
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

// a slanted bar that empties towards its own side of the screen
function paintBar(side, x, y, width, height, share, fill, shadow = 4) {
  slab(side.box(x, width), y, width, height, TRACK, { shadow });
  if (share > 0) slab(side.box(x, width * share), y, width * share, height, fill, { shadow: 0 });
}

const writeOn = (side, text, x, y, size, fill = TEXT) => lettering(text, side.at(x), y, size, { fill, align: side.align });

// a light slab with ink words on it, centred
function paintLabel(words, x, y, width, height, size) {
  slab(x - width / 2, y - height / 2, width, height, PAPER, { lean: 0.15 });
  inkText(words, x, y, size);
}

function paintName(side, name) {
  const width = measureLettering(name, NAME_SIZE) + NAME_PAD * 2;
  const left = side.box(BAR_X, width);
  slab(left, NAME_Y - NAME_HEIGHT / 2, width, NAME_HEIGHT, side === SIDES[0] ? TAPE : HOT, { lean: 0.15 });
  inkText(name, left + width / 2, NAME_Y + 1, NAME_SIZE);
}

function paintHealth(side, health) {
  const width = (BAR_WIDTH - SEGMENT_GAP * (HEALTH_SEGMENTS - 1)) / HEALTH_SEGMENTS;
  const fill = health > LOW_HEALTH ? HEALTH : HEALTH_LOW;
  fillSegments(health).forEach((share, i) =>
    paintBar(side, BAR_X + i * (width + SEGMENT_GAP), HEALTH_Y, width, HEALTH_HEIGHT, share, fill));
  writeOn(side, `Health ${health}`, NUMBER_X, HEALTH_Y + HEALTH_HEIGHT / 2, VALUE_SIZE);
}

// the marks are what the two biggest abilities will cost
function paintEnergy(side, energy) {
  paintBar(side, BAR_X, ENERGY_Y, BAR_WIDTH, ENERGY_HEIGHT, energy / MAX_ENERGY, ENERGY);
  ENERGY_MARKS.forEach(mark => {
    const x = BAR_X + BAR_WIDTH * mark / MAX_ENERGY - 3;
    slab(side.box(x, 3), ENERGY_Y - 3, 3, ENERGY_HEIGHT + 6, PAPER, { shadow: 0, edge: 1 });
    lettering(String(mark), side.at(x), MARK_Y, MARK_SIZE, { fill: QUIET });
  });
  writeOn(side, `Energy ${energy}`, NUMBER_X, ENERGY_Y + ENERGY_HEIGHT / 2, VALUE_SIZE, ENERGY);
}

// only shown once some of it is gone
function paintGuard(side, guard) {
  if (guard >= MAX_GUARD) return;
  writeOn(side, `Guard ${guard}`, BAR_X, STATUS_Y, STATUS_SIZE);
  paintBar(side, GUARD_BAR_X, STATUS_Y - 5, GUARD_BAR_WIDTH, 10, guard / MAX_GUARD, guard < LOW_GUARD ? GUARD_LOW : GUARD, 2);
}

// healKey: how the player asks for it, nothing on the opponent's side
function paintHeal(side, healUsed, healKey) {
  if (healUsed) writeOn(side, 'Corba used', HEAL_X, STATUS_Y, STATUS_SIZE, QUIET);
  else writeOn(side, `Corba ready${healKey}`, HEAL_X, STATUS_Y, STATUS_SIZE, READY);
}

function paintFighter(side, name, vitals, healKey) {
  paintName(side, name);
  paintHealth(side, vitals.health);
  paintEnergy(side, vitals.energy);
  paintGuard(side, vitals.guard);
  paintHeal(side, vitals.healUsed, healKey);
  paintBadges(side, vitals.badges);
}

function paintBadges(side, badges) {
  if (badges.length === 0) return;
  const width = badges.length > 1 ? PLATE_WIDTH : BADGE_WIDTH;
  slab(side.box(PLATE_X, width), BADGE_Y - 15, width, 30, PAPER, { lean: 0.15 });
  inkText(badges.join(' · '), side.at(BAR_X), BADGE_Y + 1, badges.length > 1 ? STATUS_SIZE : VALUE_SIZE, INK, side.align);
}

// of one of the rest of a side: the name, and the health as a bar and a number
function paintSmallPlate(side, row, { name, health }) {
  const y = SMALL_Y + row * (SMALL_HEIGHT + SMALL_GAP), isOut = health <= 0;
  slab(side.box(SMALL_X, SMALL_WIDTH), y, SMALL_WIDTH, SMALL_HEIGHT, SHADE, { lean: 0.15, shadow: 0 });
  writeOn(side, name, SMALL_X + 8, y + 13, SMALL_SIZE, isOut ? QUIET : side === SIDES[0] ? ALLY : FOE);
  paintBar(side, SMALL_X + 10, y + 26, SMALL_BAR, 8, health / MAX_HEALTH, health > LOW_HEALTH ? HEALTH : HEALTH_LOW, 0);
  writeOn(side, isOut ? 'Out' : String(health), SMALL_X + SMALL_BAR + 18, y + 30, SMALL_SIZE, isOut ? QUIET : TEXT);
}

// over the head of the one you are locked on to: a mark that points down at them
function paintMarker(x, y) {
  ctx.beginPath();
  ctx.moveTo(x - MARKER, y);
  ctx.lineTo(x + MARKER, y);
  ctx.lineTo(x, y + MARKER * 1.4);
  ctx.closePath();
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = TAPE;
  ctx.fill();
}

function paintTag({ x, y, name, isAlly, isTarget }) {
  if (isTarget) paintMarker(x, y - MARKER);
  const words = isAlly ? `${name} (ally)` : name;
  lettering(words, x, isTarget ? y - MARKER - 15 : y, isTarget ? TARGET_TAG_SIZE : TAG_SIZE, { fill: isAlly ? ALLY : FOE });
}

function paintClock(clock, size = CLOCK_SIZE, width = CLOCK_WIDTH) {
  paintLabel(clock, W / 2, CLOCK_Y, width, CLOCK_HEIGHT, size);
}

// training has no time to show, but lines on the dummy and the combos under its name
function paintTraining(lines) {
  paintClock('TRAINING', TRAINING_SIZE, TRAINING_WIDTH);
  const { top, height, firstLine } = boxTrainingPanel(lines.length);
  slab((W - LINES_WIDTH) / 2, top, LINES_WIDTH, height, PAPER, { lean: 0 });
  lines.forEach((line, i) => inkText(line, W / 2, firstLine + TRAINING_LINE_GAP * (i + 0.5), LINE_SIZE));
}

// a sound word: set a little off level, printed twice
function paintWord(text, x, y, size, { fill = TAPE, drop = RED, align = 'center' } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(SLOPE);
  lettering(text, 0, 0, size, { fill, drop, align });
  ctx.restore();
}

function paintCombo(side, combo) {
  if (!combo) return;
  paintWord(`${combo.hits} HIT COMBO`, side.at(BAR_X), COMBO_Y, COMBO_SIZE, { align: side.align });
  writeOn(side, `${combo.damage} DAMAGE`, BAR_X, DAMAGE_Y, DAMAGE_SIZE);
}

function paintCall(side, call) {
  if (call) paintWord(call, side.at(BAR_X), CALL_Y, CALL_SIZE, { align: side.align });
}

// still: reduced motion is asked for, so it neither shrinks into place nor grows
function paintAnnouncement({ line, age, left }, y, still) {
  const early = still ? 0 : Math.max(0, 1 - age / POP_TICKS);
  const scale = 1 + (POP_FROM - 1) * early * early;
  ctx.save();
  ctx.globalAlpha = Math.min(1, left / FADE_TICKS);
  ctx.translate(W / 2, y);
  ctx.scale(scale, scale);
  paintWord(line.text, 0, 0, ANNOUNCE_SIZE, { drop: HOT });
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
  ctx.lineWidth = 7;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = TAPE;
  ctx.fill();
  ctx.restore();
  lettering(label, x - Math.cos(angle) * ARROW_LABEL_GAP, y - Math.sin(angle) * ARROW_LABEL_GAP, ARROW_LABEL_SIZE);
}

// The tug-of-war of two charged shots: each side's name over its end of a bar and its presses beside it,
// a mark that moves towards the one who is losing, who is ahead in words and a thin line for the time left
function paintClash({ presses: [own, rival], names, isOwn, lean, left, leader, title, box }) {
  const barLeft = (W - CLASH_BAR_WIDTH) / 2, barRight = barLeft + CLASH_BAR_WIDTH;
  const barY = box.top + CLASH_BAR_DROP, namesY = box.top + CLASH_NAMES_DROP;
  const knob = W / 2 + lean * (CLASH_BAR_WIDTH - KNOB_WIDTH) / 2 - KNOB_WIDTH / 2;
  const ahead = leader === null ? 'Even' : leader === 0 && isOwn ? 'You are ahead' : `${names[leader]} is ahead`;
  slab(box.left, box.top, box.right - box.left, box.bottom - box.top, PAPER, { lean: 0 });
  inkText(title, W / 2, box.top + CLASH_TITLE_DROP, CLASH_TITLE_SIZE);
  inkText(isOwn ? 'You' : names[0], barLeft, namesY, CLASH_WORD_SIZE, INK, 'left');
  inkText(names[1], barRight, namesY, CLASH_WORD_SIZE, INK, 'right');
  fillBox(barLeft, barY - CLASH_BAR_HEIGHT / 2, CLASH_BAR_WIDTH, CLASH_BAR_HEIGHT, TRACK);
  fillBox(barLeft, barY - CLASH_BAR_HEIGHT / 2, knob - barLeft, CLASH_BAR_HEIGHT, ENERGY);
  slab(knob, barY - CLASH_BAR_HEIGHT, KNOB_WIDTH, CLASH_BAR_HEIGHT * 2, TAPE, { lean: 0, shadow: 0 });
  inkText(String(own), barLeft - 8, barY, CLASH_COUNT_SIZE, INK, 'right');
  inkText(String(rival), barRight + 8, barY, CLASH_COUNT_SIZE, INK, 'left');
  inkText(ahead, W / 2, box.top + CLASH_WORD_DROP, CLASH_WORD_SIZE);
  fillBox(barLeft, box.bottom - CLASH_TIME_RISE, CLASH_BAR_WIDTH * left, 4, INK);
}

// in the bottom right corner, out of the way
function paintNotes(notes) {
  const top = H - notes.length * NOTE_GAP - 8;
  notes.forEach((note, i) => plainText(note, W - 14, top + NOTE_GAP * (i + 0.5), NOTE_SIZE, TEXT, 'right'));
}

function paintHint(words, y = HINT_Y, width = HINT_WIDTH) {
  paintLabel(words, W / 2, y, width, 34, HINT_SIZE);
}

const paintSkipHint = () => paintHint('Press any button to skip');

// said: { bubble, age } of who is speaking, or null
function paintSaid(said, still) {
  if (said) paintBubble(said.bubble, said.age, still);
}

function paintEntrance({ names, isOwn, notes, said, still, canSkip }) {
  paintWord(names.join(' · '), W / 2, ENTRANT_Y, names.length > 1 ? ENTRANTS_SIZE : ENTRANT_SIZE,
    isOwn ? { drop: RED } : { fill: HOT, drop: PAPER });
  paintSaid(said, still);
  if (canSkip) paintSkipHint();
  paintNotes(notes);
}

function paintReplayMark() {
  lettering('REPLAY', W / 2, ENTRANT_Y + 8, CALL_SIZE);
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
    if (banner) paintWord(banner, W / 2, isCloseUp ? CLOSE_UP_BANNER_Y : BANNER_Y, BANNER_SIZE, { drop: HOT });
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
