import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import { build } from "esbuild";
import { walk } from "./lib/fsutil.js";

test("every runtime source belongs to the entry import graph", async () => {
    const output = await build({ entryPoints: ["src/index.js"], bundle: true, write: false, metafile: true });
    const inputs = new Set(Object.keys(output.metafile.inputs).map(file => path.resolve(file)));
    for (const file of walk("src", file => file.endsWith(".js"))) assert.ok(inputs.has(path.resolve(file)), `unreachable runtime source: ${file}`);
});
