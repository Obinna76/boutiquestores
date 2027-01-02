// Telling a photo that is already several photos joined from a single one.
import test from "node:test";
import assert from "node:assert/strict";
import { isMixed } from "@/lib/products/detect-mixed";

const SIZE = 100;

/** A made-up grey picture. `paint` gives the shade at each point. */
function picture(paint: (x: number, y: number) => number) {
  const data: number[] = [];
  for (let y = 0; y < SIZE; y += 1) for (let x = 0; x < SIZE; x += 1) data.push(...Array(3).fill(paint(x, y)));
  return { data, width: SIZE, height: SIZE, channels: 3 };
}

test("photos joined with a white line, across or down, are mixed", () => {
  assert.equal(isMixed(picture((x) => (x >= 49 && x <= 50 ? 255 : x < 49 ? 60 : 120))), true);
  assert.equal(isMixed(picture((_, y) => (y >= 59 && y <= 60 ? 255 : y < 59 ? 60 : 120))), true);
});

test("photos joined edge to edge are mixed", () => {
  assert.equal(isMixed(picture((x) => (x < 50 ? 40 : 220))), true);
});

test("one item on a plain background is not mixed", () => {
  assert.equal(isMixed(picture((x, y) => (x > 30 && x < 70 && y > 20 && y < 80 ? 40 : 230))), false);
});

test("a frame around a photo is not a join", () => {
  assert.equal(isMixed(picture((x, y) => (x < 5 || x > 94 || y < 5 || y > 94 ? 255 : 90))), false);
});
