/**
 * Tells whether a photo is already several photos joined together, by looking for a join: a hard,
 * straight edge running almost the whole width or height, away from the sides of the picture.
 * It is a good guess and not a certainty, so the form lets the poster change the answer.
 */

export interface Pixels {
  data: ArrayLike<number>;
  width: number;
  height: number;
  /** 3 for RGB, 4 for RGBA. */
  channels: number;
}

/** How much a colour must change across an edge, on a scale of 255. */
const CHANGE = 30;
/** Share of the line that must be edge. Less than all, as a label may sit on the join. */
const COVERAGE = 0.82;
/** Joins are looked for this far in from each side, so frames and borders do not count. */
const MARGIN = 0.15;

export function isMixed({ data, width, height, channels }: Pixels): boolean {
  // Once for joins across the picture, once for joins down it.
  return [false, true].some((down) => {
    const lines = down ? width : height;
    const length = down ? height : width;
    const start = (line: number, i: number) => (down ? i * width + line : line * width + i) * channels;
    for (let line = Math.ceil(lines * MARGIN); line < lines * (1 - MARGIN); line += 1) {
      let edges = 0;
      for (let i = 0; i < length; i += 1) {
        const a = start(line - 1, i);
        const b = start(line + 1, i);
        if ([0, 1, 2].some((c) => Math.abs(data[a + c] - data[b + c]) > CHANGE)) edges += 1;
      }
      if (edges >= length * COVERAGE) return true;
    }
    return false;
  });
}

/** Longest side of the copy that is checked. Smaller would blur thin lines away. */
const CHECK_SIZE = 400;

/** Checks a photo in the browser. Answers false when it cannot be read. */
export async function detectMixed(file: File): Promise<boolean> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, CHECK_SIZE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    if (!context) return false;
    return isMixed({ data: context.getImageData(0, 0, canvas.width, canvas.height).data, width: canvas.width, height: canvas.height, channels: 4 });
  } catch {
    return false;
  }
}
