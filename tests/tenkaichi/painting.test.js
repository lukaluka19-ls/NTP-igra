// The pictures painted in code: kept between fights, and painted in slices before the first one.
import test from 'node:test';
import assert from 'node:assert';
import { ARENAS } from '../../src/tenkaichi/view/arenas/arenaTable.js';
import { paintTexture } from '../../src/tenkaichi/view/arenas/painting.js';

// first in this file: nothing has been painted yet
test('the rooftop is painted a slice at a time, so that the page goes on meanwhile', async () => {
  let isPainted = false, turns = 0;
  function takeTurn() {
    if (isPainted) return;
    turns++;
    setImmediate(takeTurn);
  }
  setImmediate(takeTurn);
  try {
    await ARENAS.rooftop.prepare();
  } finally {
    isPainted = true;
  }
  assert.ok(turns > 3, `only ${turns} turns while painting`);
});

test('a picture is painted once, and every fight gets a new texture of the same texels', () => {
  let painted = 0;
  const picture = { width: 4, height: 2, paint: () => { painted++; return [10, 20, 30]; } };
  const first = paintTexture(picture), second = paintTexture(picture);
  assert.strictEqual(painted, 8);
  assert.notStrictEqual(first, second);
  assert.strictEqual(first.image.data, second.image.data);
  assert.deepStrictEqual([...second.image.data.slice(-4)], [10, 20, 30, 255]);
});

test('a second rooftop paints no sky and no roof again', () => {
  const [first, second] = [ARENAS.rooftop.build(), ARENAS.rooftop.build()];
  const findRoof = ({ scene }) => scene.children.find(mesh => mesh.name === 'ground').material;
  assert.strictEqual(second.scene.background.image.data, first.scene.background.image.data);
  for (const map of ['map', 'normalMap', 'roughnessMap']) {
    assert.strictEqual(findRoof(second)[map].image.data, findRoof(first)[map].image.data, map);
  }
  first.dispose();
  second.dispose();
});
