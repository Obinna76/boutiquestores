import assert from "node:assert/strict";
import { test } from "node:test";
import { fitName, fontFor, HEADLINE_NAME, LINE_HEIGHT, NAME_PLACES, shopCardUrl } from "@/lib/sellers/share-card";

test("a short name is as large as allowed and on one line", () => {
  assert.deepEqual(fitName("Ada", HEADLINE_NAME), { fontSize: HEADLINE_NAME.maxFont, lines: ["Ada"] });
});

test("a longer name is smaller, and no words are lost", () => {
  const name = "Chidinma Luxury Fashion & Styles";
  const { fontSize, lines } = fitName(name, HEADLINE_NAME);
  assert.ok(fontSize < HEADLINE_NAME.maxFont);
  assert.equal(lines.join(" "), name);
});

test("any allowed name stays inside every space on the card", () => {
  const names = ["Jo", "W".repeat(120), "Ada Styles ".repeat(11).slice(0, 120), "Supercalifragilisticexpialidocious Fashion House Lagos"];
  for (const space of [HEADLINE_NAME, ...Object.values(NAME_PLACES)]) {
    for (const name of names) {
      const { fontSize, lines } = fitName(name, space);
      assert.ok(lines.length <= space.maxLines);
      assert.ok(lines.length * fontSize * LINE_HEIGHT <= space.height);
      assert.ok(lines.some((line) => line.endsWith("…")) || lines.join(" ") === name.trim());
    }
  }
});

test("Nigerian letters stay, and only a second mark on one letter is dropped", () => {
  assert.equal(fitName("Ṣadé Ẹlẹ\u0301gbẹ\u0301 Ɗan", HEADLINE_NAME).lines.join(" "), "Ṣadé Ẹlẹgbẹ Ɗan");
});

test("a single word is not left alone on the last line", () => {
  assert.deepEqual(fitName("Chidinma Luxury Fashion & Styles", NAME_PLACES.sign).lines, ["Chidinma Luxury", "Fashion & Styles"]);
});

test("names with letters the sign font lacks use the main font", () => {
  assert.equal(fontFor("Ada’s Ọlá & Co.", "Playfair"), "Playfair");
  assert.equal(fontFor("Ƙasuwar Ɗan", "Playfair"), "Jakarta");
  assert.equal(fontFor("Ṣadé", "Playfair"), "Jakarta");
});

test("the image address changes when the shop's name changes", () => {
  const before = shopCardUrl({ slug: "ada", name: "Ada" });
  assert.match(before, /^\/shop-card\/ada\?v=[0-9a-f]{10}$/);
  assert.equal(before, shopCardUrl({ slug: "ada", name: "Ada" }));
  assert.notEqual(before, shopCardUrl({ slug: "ada", name: "ADA" }));
});
