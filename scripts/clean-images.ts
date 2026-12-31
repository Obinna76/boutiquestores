/**
 * Pictures in Cloudinary that nothing in the shop uses.
 *   npm run clean:images                        lists them and changes nothing
 *   npm run clean:images -- --watch             remembers today as the day they were first seen unused
 *   npm run clean:images -- --enable <number>   after the owner approved a list of <number> pictures: switches
 *                                               deleting on and deletes the ones unused for 15 days
 *   npm run clean:images -- --disable           switches deleting off
 *   npm run clean:images -- --samples [--apply] lists Cloudinary's own sample pictures, or deletes them
 */
import { loadEnvConfig } from "@next/env";
import { cleanUpImages, cloudinaryImages, setImageDeleting, type CleanupReport } from "../src/lib/cloudinary/cleanup";

function show(report: CleanupReport) {
  const due = report.unused.filter((image) => image.due).length;
  for (const image of report.unused) {
    console.log(`  ${image.due ? "READY " : "      "}${image.id}  uploaded ${image.createdAt.slice(0, 10)}, unused since ${image.since.slice(0, 10)}`);
  }
  console.log(`${report.total} pictures, ${report.total - report.unused.length} in use, ${report.unused.length} not used, ${due} ready to delete.`);
  console.log(`Automatic deleting is ${report.deleting ? "ON" : "OFF"}. Deleted now: ${report.deleted.length}.`);
}

async function main() {
  loadEnvConfig(process.cwd(), true);
  const [option, value] = process.argv.slice(2);
  console.log(`Database: ${process.env.FIREBASE_PROJECT_ID}, pictures: ${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}`);

  if (!option) return show(await cleanUpImages({ save: false }));
  if (option === "--watch") return show(await cleanUpImages());
  if (option === "--disable") {
    await setImageDeleting(false);
    return console.log("Automatic deleting is OFF.");
  }
  if (option === "--enable") {
    const approved = Number(value);
    if (!Number.isInteger(approved) || approved < 0) throw new Error("Give the number of pictures in the approved list.");
    const { unused } = await cleanUpImages({ save: false });
    const due = unused.filter((image) => image.due).length;
    if (due !== approved) throw new Error(`${due} pictures are ready to delete, not ${approved}. Check the list again.`);
    await setImageDeleting(true);
    return show(await cleanUpImages({ maxDeletes: approved }));
  }
  if (option === "--samples") {
    const store = cloudinaryImages();
    const samples = (await store.list("samples/")).filter((image) => image.id.startsWith("samples/"));
    samples.forEach((image) => console.log(`  ${image.id}  uploaded ${image.createdAt.slice(0, 10)}`));
    console.log(`${samples.length} sample pictures.`);
    if (value === "--apply") console.log(`Deleted ${(await store.remove(samples)).length}.`);
    return;
  }
  throw new Error(`Unknown option ${option}.`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
