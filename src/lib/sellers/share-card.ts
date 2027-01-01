import { createHash } from "node:crypto";

/** The picture behind every seller's name, assets/share/seller-card.jpg, has its sample names erased. */
export const CARD = { width: 1200, height: 630 };

/** Raise this when the picture or a place in NAME_PLACES changes, so social apps fetch the new design. */
const DESIGN_VERSION = 1;

export const LINE_HEIGHT = 1.12;
/** Space kept for tails and dots that hang below the last line, as a share of the font size. */
const MARKS_ROOM = 0.2;

/** A space for the name, in pixels on the card. `x` and `y` are its middle. */
export interface NamePlace {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Tilt in degrees, to match the surface the name is on. */
  tilt: number;
  maxFont: number;
  minFont: number;
  maxLines: number;
  font: "Jakarta" | "Playfair";
  align: "center" | "flex-start";
  color: string;
}

/** The headline, "Shop from {name} on BoutiqueStores.ng", is drawn as one block so it stays balanced with one line or two. */
export const HEADLINE = { left: 440, top: 207, width: 440, height: 180 };
export const HEADLINE_NAME = { width: 440, height: 100, maxFont: 68, minFont: 32, maxLines: 2 };

/** Every other spot that carries the shop's name. They move together with the picture. */
export const NAME_PLACES: Record<"sign" | "bag" | "phoneBanner" | "phoneLogo" | "phoneTitle", NamePlace> = {
  sign: { x: 737, y: 68, width: 370, height: 62, tilt: -4.9, maxFont: 56, minFont: 22, maxLines: 2, font: "Playfair", align: "center", color: "#F2C66D" },
  bag: { x: 99, y: 449, width: 108, height: 72, tilt: 4, maxFont: 30, minFont: 13, maxLines: 3, font: "Playfair", align: "center", color: "#FFFFFF" },
  phoneBanner: { x: 1079, y: 319, width: 156, height: 32, tilt: 6.2, maxFont: 25, minFont: 11, maxLines: 2, font: "Playfair", align: "center", color: "#F5D27E" },
  phoneLogo: { x: 956, y: 333, width: 52, height: 26, tilt: 5, maxFont: 14, minFont: 7, maxLines: 2, font: "Playfair", align: "center", color: "#F2C66D" },
  phoneTitle: { x: 1006, y: 384, width: 176, height: 24, tilt: 6.6, maxFont: 18, minFont: 9, maxLines: 1, font: "Jakarta", align: "flex-start", color: "#111111" },
};

/** Letter widths in Plus Jakarta Sans ExtraBold, as a share of the font size. Anything not listed counts as wide. */
const LETTER_WIDTHS: Array<[letters: string, width: number]> = [
  [" ", 0.22],
  ["ijl", 0.3],
  ["I'’", 0.36],
  [",`r!J().1:ft{};|[]", 0.45],
  ["zs\"/\\LT*7Z", 0.58],
  ["avxEFk269hnuy35?ce", 0.61],
  ["8-$PSgo4RYbdpq+<=>^_~", 0.68],
  ["BK0VUAHDN", 0.74],
  ["CG&…OQ", 0.88],
];
const WIDE = 1.03;
const WIDTH_OF = new Map(LETTER_WIDTHS.flatMap(([letters, width]) => [...letters].map((letter) => [letter, width] as const)));

/** About how wide `text` is at font size 1. Accents do not change a letter's width. */
function widthOf(text: string): number {
  return [...text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")].reduce((sum, letter) => sum + (WIDTH_OF.get(letter) ?? WIDE), 0);
}

/** Splits `text` into lines no wider than `maxWidth` (at font size 1). A single word can still be wider. */
function wrap(text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const joined = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
    if (lines.length && widthOf(joined) <= maxWidth) lines[lines.length - 1] = joined;
    else lines.push(word);
  }
  return lines;
}

/** Evens out the lines without adding one, so a single word is not left alone at the end. */
function balance(text: string, maxWidth: number, lineCount: number): string[] {
  let lines = wrap(text, maxWidth);
  for (let width = maxWidth; width > 0; width -= maxWidth / 40) {
    const next = wrap(text, width);
    if (next.length > lineCount || next.some((line) => widthOf(line) > width)) break;
    lines = next;
  }
  return lines;
}

/** Shortens `text` with "…" until it fits. */
function shorten(text: string, maxWidth: number): string {
  const letters = [...text];
  while (letters.length > 1 && widthOf(`${letters.join("")}…`) > maxWidth) letters.pop();
  return `${letters.join("").trimEnd()}…`;
}

/** The largest text size at which a shop name fits a space, and its lines. Names that are still too long end with "…". */
export function fitName(
  name: string,
  space: Pick<NamePlace, "width" | "height" | "maxFont" | "minFont" | "maxLines">,
): { fontSize: number; lines: string[] } {
  // The fonts cannot place a second mark on one letter, so "ẹ" with a tone mark keeps only its dot.
  const text = name.normalize("NFC").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
  for (let fontSize = space.maxFont; fontSize >= space.minFont; fontSize--) {
    const maxWidth = space.width / fontSize;
    const lines = wrap(text, maxWidth);
    const fits = lines.length <= space.maxLines && (lines.length * LINE_HEIGHT + MARKS_ROOM) * fontSize <= space.height;
    if (fits && lines.every((line) => widthOf(line) <= maxWidth)) return { fontSize, lines: balance(text, maxWidth, lines.length) };
  }
  const maxWidth = space.width / space.minFont;
  const lines = wrap(text, maxWidth);
  const last = Math.min(lines.length, space.maxLines) - 1;
  const kept = lines.slice(0, last + 1).map((line) => (widthOf(line) > maxWidth ? shorten(line, maxWidth) : line));
  if (lines.length > space.maxLines && !kept[last].endsWith("…")) kept[last] = shorten(kept[last], maxWidth);
  return { fontSize: space.minFont, lines: kept };
}

/** The sign font lacks some Nigerian letters, such as ṣ, ƙ and ɗ. Names with those use the main font throughout. */
export function fontFor(name: string, font: NamePlace["font"]): NamePlace["font"] {
  return /^[\u0020-\u00ff‘’“”–ẸẹỌọỊịỤụẠạ\u0300-\u036f]*$/.test(name.normalize("NFC")) ? font : "Jakarta";
}

/**
 * The link preview image for a shop. The address changes with the name, because social apps keep an image for as long
 * as its address stays the same. Not under /api/, which robots.txt closes to the apps that fetch previews.
 */
export function shopCardUrl(shop: { slug: string; name: string }): string {
  const version = createHash("sha256").update(`${DESIGN_VERSION}:${shop.name}`).digest("hex").slice(0, 10);
  return `/shop-card/${shop.slug}?v=${version}`;
}
