// How several product photos are laid out in the one picture that is stored.
import test from "node:test";
import assert from "node:assert/strict";
import { COLLAGE_HEIGHT, COLLAGE_WIDTH, collageTiles, groupPhotos, type Tile } from "@/lib/products/collage";

const overlap = (a: Tile, b: Tile) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const area = (t: Tile) => t.width * t.height;

for (const count of [2, 3, 4, 5, 6]) {
  test(`${count} photos fill the picture without overlapping`, () => {
    const tiles = collageTiles(count);
    assert.equal(tiles.length, count);
    for (const [i, t] of tiles.entries()) {
      assert.ok(t.x >= 0 && t.y >= 0 && t.x + t.width <= COLLAGE_WIDTH && t.y + t.height <= COLLAGE_HEIGHT);
      for (const other of tiles.slice(i + 1)) assert.ok(!overlap(t, other));
    }
    // Only the thin white lines are left uncovered.
    assert.ok(tiles.reduce((sum, t) => sum + area(t), 0) > 0.97 * COLLAGE_WIDTH * COLLAGE_HEIGHT);
  });

  test(`with ${count} photos the first is the biggest`, () => {
    const [first, ...others] = collageTiles(count);
    for (const other of others) assert.ok(area(first) >= area(other) - COLLAGE_HEIGHT);
  });
}

test("one photo is not combined", () => {
  assert.throws(() => collageTiles(1));
});

test("plain photos share an item and each mixed photo has its own", () => {
  assert.deepEqual(groupPhotos([false, false, true, true]), [[0, 1], [2], [3]]);
  assert.deepEqual(groupPhotos([true, false, false]), [[0], [1, 2]]);
  assert.deepEqual(groupPhotos([false]), [[0]]);
  assert.deepEqual(groupPhotos([]), []);
});
