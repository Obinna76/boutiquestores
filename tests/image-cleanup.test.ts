import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { failing, read, reset, seed } from "./fake-firebase";
import { cleanUpImages, setImageDeleting, weeklyImageCleanup, type ImageStore, type StoredImage } from "@/lib/cloudinary/cleanup";

const DAY = 24 * 60 * 60 * 1000;
const START = Date.parse("2027-01-03T08:30:00Z"); // A Sunday.
const link = (id: string) => `https://res.cloudinary.com/shop/image/upload/v1/${id}.jpg`;

let files: StoredImage[];
let removed: string[];
const add = (id: string, type: StoredImage["type"] = "upload", createdAt = "2026-11-01T00:00:00Z") => void files.push({ id, type, createdAt });
const store = (account = "shop"): ImageStore => ({
  account,
  // Gives back everything, so the test proves the clean-up itself stays inside the shop's folder.
  list: async () => [...files],
  remove: async (images) => {
    const ids = images.map((image) => image.id);
    removed.push(...ids);
    files = files.filter((file) => !ids.includes(file.id));
    return ids;
  },
});
const run = (day: number, options: Parameters<typeof cleanUpImages>[0] = {}) => cleanUpImages({ images: store(), now: START + day * DAY, ...options });

beforeEach(() => {
  reset();
  files = [];
  removed = [];
  seed("products", "p1", { images: [{ publicId: "ogobest/products/used", url: link("ogobest/products/used") }] });
  add("ogobest/products/used");
});

test("every kind of picture in use is kept", async () => {
  seed("orders", "o1", { items: [{ imageUrl: link("ogobest/products/old-order") }] });
  seed("promotions", "m1", { status: "sent", heroImageUrl: link("ogobest/promotions/sent") });
  seed("storeSettings", "homeBanner", { images: [link("ogobest/banners/home")] });
  seed("sellers", "s1", { shopFrontImage: { publicId: "ogobest/sellers/front" }, selfie: { frames: ["ogobest/selfies/n-0"] } });
  seed("promotions/m1/recipients", "u1", { picture: link("ogobest/promotions/nested") });
  seed("products", "p2", { images: [{ url: link(encodeURI("ogobest/products/red gown é")) }] });
  for (const id of ["products/old-order", "promotions/sent", "banners/home", "sellers/front", "promotions/nested", "products/red gown é"]) add(`ogobest/${id}`);
  add("ogobest/selfies/n-0", "authenticated");
  await run(0);
  await setImageDeleting(true);
  assert.deepEqual((await run(30)).unused, []);
  assert.deepEqual(removed, []);
});

test("an unused picture is kept on day 14 and deleted on day 15", async () => {
  add("ogobest/products/old");
  add("ogobest/selfies/left-0", "authenticated");
  await run(0);
  await setImageDeleting(true);
  await run(14);
  assert.deepEqual(removed, []);
  assert.deepEqual((await run(15)).deleted, ["ogobest/products/old", "ogobest/selfies/left-0"]);
  const state = read("imageCleanup", "state");
  assert.deepEqual(state.unused, []);
  assert.deepEqual(state.deleted.map((entry: { id: string }) => entry.id), ["ogobest/products/old", "ogobest/selfies/left-0"]);
});

test("using a picture again starts its 15 days over", async () => {
  add("ogobest/products/back");
  await run(0);
  await setImageDeleting(true);
  seed("products", "p2", { images: [{ publicId: "ogobest/products/back" }] });
  await run(7);
  seed("products", "p2", { images: [] });
  await run(14);
  await run(28);
  assert.deepEqual(removed, []);
  await run(29);
  assert.deepEqual(removed, ["ogobest/products/back"]);
});

test("nothing is deleted until deleting is switched on, or by looking at the list", async () => {
  add("ogobest/products/old");
  await run(0, { save: false });
  assert.equal(read("imageCleanup", "state"), undefined);
  await run(0);
  assert.equal((await run(40)).unused[0].due, true);
  await setImageDeleting(true);
  await run(41, { save: false });
  assert.deepEqual(removed, []);
});

test("a failed read, an empty shop or another account stops the clean-up", async () => {
  add("ogobest/products/old");
  await run(0);
  await setImageDeleting(true);
  seed("orders", "o1", { items: [] });
  failing.add("query:orders");
  await assert.rejects(run(20), /RESOURCE_EXHAUSTED/);
  failing.clear();
  await assert.rejects(run(20, { images: store("other") }), /not the one/);
  seed("products", "p1", { images: [] });
  await assert.rejects(run(20), /wrong database/);
  assert.deepEqual(removed, []);
});

test("more than 50 at once is refused, unless the owner approved that list", async () => {
  for (let i = 0; i < 51; i += 1) add(`ogobest/products/old-${i}`);
  await run(0);
  await setImageDeleting(true);
  await assert.rejects(run(20), /51 pictures/);
  assert.deepEqual(removed, []);
  assert.equal((await run(20, { maxDeletes: 51 })).deleted.length, 51);
});

test("pictures outside the shop's folders are never touched", async () => {
  add("samples/shoe");
  add("logo_abc");
  await run(0);
  await setImageDeleting(true);
  assert.equal((await run(30)).total, 1);
  assert.deepEqual(removed, []);
});

test("the daily job only cleans on Sundays", async () => {
  add("ogobest/products/old");
  assert.equal(await weeklyImageCleanup(START + DAY, store()), 0);
  assert.equal(read("imageCleanup", "state"), undefined);
  await weeklyImageCleanup(START, store());
  await setImageDeleting(true);
  assert.equal(await weeklyImageCleanup(START + 21 * DAY, store()), 1);
});
