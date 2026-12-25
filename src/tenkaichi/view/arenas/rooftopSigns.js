// The lettering of the rooftop city: a small dot-matrix alphabet, the neon boards made with it and the
// atlas they are painted into.

import { mixColours, paintTexture } from './painting.js';

const GLYPH_WIDTH = 5, GLYPH_HEIGHT = 7;

// rows from the top, one character a dot
const GLYPHS = Object.freeze({
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  N: ['#...#', '##..#', '###.#', '#.#.#', '#.###', '#..##', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  0: ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
});

const measureWords = words => words.length * (GLYPH_WIDTH + 1) - 1;

// whether the dot at column x and row y, counted from the top left of the words, is lit
function isLit(words, x, y) {
  if (x < 0 || y < 0 || y >= GLYPH_HEIGHT || x >= measureWords(words)) return false;
  const glyph = GLYPHS[words[Math.floor(x / (GLYPH_WIDTH + 1))]];
  return glyph[y][x % (GLYPH_WIDTH + 1)] === '#';
}

// the words on the boards round the roof, each in its own neon
export const BOARDS = Object.freeze([
  { words: 'ARENA FC', colour: [255, 64, 172] },
  { words: 'BUREK 0-24', colour: [255, 190, 52] },
  { words: 'KAFANA', colour: [64, 232, 255] },
  { words: 'PIVO', colour: [255, 140, 40] },
  { words: 'HOTEL', colour: [150, 110, 255] },
  { words: 'RAKIJA', colour: [96, 255, 140] },
]);

const ROW = 48, ATLAS_WIDTH = 256, DOT = 4, FRAME = 3, BOARD = [18, 10, 30], HALO = 7;

// how near the texel is to a lit dot, 1 on it and 0 from HALO texels away
function measureGlow(words, x, y) {
  const reach = Math.ceil(HALO / DOT);
  const column = Math.floor(x / DOT), row = Math.floor(y / DOT);
  let glow = 0;
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      if (!isLit(words, column + dx, row + dy)) continue;
      const away = Math.hypot(x + 0.5 - (column + dx + 0.5) * DOT, y + 0.5 - (row + dy + 0.5) * DOT);
      glow = Math.max(glow, 1 - Math.max(0, away - DOT / 2) / HALO);
    }
  }
  return glow;
}

function paintBoardTexel({ words, colour }, x, y) {
  const fromTop = ROW - 1 - y;
  const edge = Math.min(x, ATLAS_WIDTH - 1 - x, y, ROW - 1 - y);
  if (edge >= 2 && edge < 2 + FRAME) return colour;
  const textX = x - Math.floor((ATLAS_WIDTH - measureWords(words) * DOT) / 2);
  const textY = fromTop - Math.floor((ROW - GLYPH_HEIGHT * DOT) / 2);
  const glow = measureGlow(words, textX, textY);
  if (glow === 1) return mixColours(colour, [255, 255, 255], 0.45);
  return mixColours(BOARD, colour, glow * glow * 0.7);
}

const ATLAS = Object.freeze({
  width: ATLAS_WIDTH, height: ROW * BOARDS.length,
  paint: (x, y) => paintBoardTexel(BOARDS[Math.floor(y / ROW)], x, y % ROW),
});
export const paintBoards = () => paintTexture(ATLAS);

// the corners of the atlas that the board of this row covers
export function locateBoard(row) {
  const low = row / BOARDS.length, high = (row + 1) / BOARDS.length;
  return [[0, low], [1, low], [1, high], [0, high]];
}

export const BOARD_SHAPE = ROW / ATLAS_WIDTH;    // height of a board for each metre of width
