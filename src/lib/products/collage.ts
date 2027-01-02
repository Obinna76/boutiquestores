/**
 * Joins several product photos into one picture, so each product stores only one.
 * The layout is plain numbers, used both by the browser form and by `scripts/combine-product-photos.ts`.
 */

/** 4:5, the shape of the product cards, so a card cuts nothing off. */
export const COLLAGE_WIDTH = 1200;
export const COLLAGE_HEIGHT = 1500;
export const COLLAGE_QUALITY = 0.85;
/** The white line between photos. */
const GAP = 8;
const MAX_FILE_BYTES = 8 * 1024 * 1024;

/**
 * Which photos make which item, by their position in the list. Plain photos share one item;
 * each already-mixed photo is an item of its own. Items come in the order of their first photo.
 */
export function groupPhotos(mixed: boolean[]): number[][] {
  const plain = mixed.flatMap((isMixed, index) => (isMixed ? [] : [index]));
  const alone = mixed.flatMap((isMixed, index) => (isMixed ? [[index]] : []));
  return [...(plain.length > 0 ? [plain] : []), ...alone].sort((a, b) => a[0] - b[0]);
}

export interface Tile {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** [column, row, columns wide, rows tall] on a grid of `columns` by `rows`. The first cell is the first photo. */
type Cell = [number, number, number, number];
const LAYOUTS: Record<number, { columns: number; rows: number; cells: Cell[] }> = {
  2: { columns: 2, rows: 1, cells: [[0, 0, 1, 1], [1, 0, 1, 1]] },
  3: { columns: 3, rows: 2, cells: [[0, 0, 2, 2], [2, 0, 1, 1], [2, 1, 1, 1]] },
  4: { columns: 3, rows: 3, cells: [[0, 0, 2, 3], [2, 0, 1, 1], [2, 1, 1, 1], [2, 2, 1, 1]] },
  5: { columns: 6, rows: 3, cells: [[0, 0, 4, 2], [4, 0, 2, 1], [4, 1, 2, 1], [0, 2, 3, 1], [3, 2, 3, 1]] },
  6: { columns: 3, rows: 3, cells: [[0, 0, 2, 2], [2, 0, 1, 1], [2, 1, 1, 1], [0, 2, 1, 1], [1, 2, 1, 1], [2, 2, 1, 1]] },
};

/** Where each of `count` photos goes. The first is the big one (two photos share the space equally). */
export function collageTiles(count: number): Tile[] {
  const layout = LAYOUTS[count];
  if (!layout) throw new Error("A combined picture takes 2 to 6 photos.");
  const { columns, rows, cells } = layout;
  const edge = (line: number, lines: number, size: number) => Math.round((line * (size + GAP)) / lines);
  return cells.map(([column, row, wide, tall]) => {
    const x = edge(column, columns, COLLAGE_WIDTH);
    const y = edge(row, rows, COLLAGE_HEIGHT);
    return { x, y, width: edge(column + wide, columns, COLLAGE_WIDTH) - GAP - x, height: edge(row + tall, rows, COLLAGE_HEIGHT) - GAP - y };
  });
}

/** The middle part of a photo that has the same shape as its tile, so the tile is filled without stretching. */
function centreCrop(width: number, height: number, tile: Tile) {
  const scale = Math.max(tile.width / width, tile.height / height);
  const sw = tile.width / scale;
  const sh = tile.height / scale;
  return { sx: (width - sw) / 2, sy: (height - sh) / 2, sw, sh };
}

/** Draws 2 to 6 photos into one JPEG. Runs in the browser. */
export async function makeCollage(files: File[]): Promise<File> {
  const tiles = collageTiles(files.length);
  const canvas = document.createElement("canvas");
  canvas.width = COLLAGE_WIDTH;
  canvas.height = COLLAGE_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This phone could not join the photos. Please post one photo.");
  context.fillStyle = "#FFFFFF";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";

  for (const [index, file] of files.entries()) {
    if (!file.type.startsWith("image/")) throw new Error(`${file.name} is not an image.`);
    if (file.size > MAX_FILE_BYTES) throw new Error(`${file.name} is larger than 8 MB.`);
    // Phone photos are often stored sideways with a note saying which way is up.
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => {
      throw new Error(`${file.name} could not be opened. Choose a JPG or PNG photo.`);
    });
    const tile = tiles[index];
    const { sx, sy, sw, sh } = centreCrop(bitmap.width, bitmap.height, tile);
    context.drawImage(bitmap, sx, sy, sw, sh, tile.x, tile.y, tile.width, tile.height);
    bitmap.close();
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", COLLAGE_QUALITY));
  if (!blob) throw new Error("The photos could not be joined. Please try again.");
  return new File([blob], "photos.jpg", { type: "image/jpeg" });
}

/** Puts a whole photo on a white 4:5 background when its shape differs, so a card cuts none of it off. */
export async function fitOnWhite(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!bitmap) return file;
  const wanted = COLLAGE_WIDTH / COLLAGE_HEIGHT;
  if (Math.abs(bitmap.width / bitmap.height - wanted) < wanted * 0.05) {
    bitmap.close();
    return file;
  }
  const canvas = document.createElement("canvas");
  canvas.width = COLLAGE_WIDTH;
  canvas.height = COLLAGE_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    return file;
  }
  context.fillStyle = "#FFFFFF";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  const scale = Math.min(canvas.width / bitmap.width, canvas.height / bitmap.height);
  const width = bitmap.width * scale;
  const height = bitmap.height * scale;
  context.drawImage(bitmap, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", COLLAGE_QUALITY));
  return blob ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : file;
}
