// Runs every tests/*.test.ts file. The real code runs, with a pretend database and no internet.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const out = mkdtempSync(path.join(tmpdir(), "boutique-tests-"));

const pretend = {
  name: "pretend",
  setup(b) {
    b.onResolve({ filter: /^server-only$/ }, () => ({ path: "server-only", namespace: "empty" }));
    b.onLoad({ filter: /.*/, namespace: "empty" }, () => ({ contents: "" }));
    b.onResolve({ filter: /^@\/lib\/firebase\/(admin|client)$/ }, () => ({ path: path.join(here, "fake-firebase.ts") }));
  },
};

let status = 1;
try {
  const files = readdirSync(here).filter((name) => name.endsWith(".test.ts"));
  await build({
    entryPoints: files.map((name) => path.join(here, name)),
    outdir: out,
    outExtension: { ".js": ".cjs" },
    bundle: true,
    platform: "node",
    logLevel: "error",
    absWorkingDir: root,
    tsconfig: path.join(root, "tsconfig.json"),
    plugins: [pretend],
  });
  const compiled = files.map((name) => path.join(out, name.replace(/\.ts$/, ".cjs")));
  status = spawnSync(process.execPath, ["--test", ...compiled], { stdio: "inherit" }).status ?? 1;
} finally {
  rmSync(out, { recursive: true, force: true });
}
process.exit(status);
