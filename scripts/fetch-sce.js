import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { repoRoot } from "./lib/upstream.js";

const repository = "https://github.com/awdrrawd/Bondage-College-Mirror.git";
const branch = "sce";
const directory = path.join(repoRoot, ".upstream/sce");
// core.symlinks=false：上游若含符號連結，只會落地成純文字檔，後續讀檔不會跟隨到倉庫之外。
const git = args => execFileSync("git", ["-c", "core.symlinks=false", "-C", directory, ...args], { encoding: "utf8", timeout: 300000 });
if (!fs.existsSync(directory)) {
    fs.mkdirSync(path.dirname(directory), { recursive: true });
    execFileSync("git", ["clone", "--depth=1", "--single-branch", "--no-recurse-submodules", "--config", "core.symlinks=false", "--branch", branch, repository, directory], { stdio: "inherit", timeout: 300000 });
} else {
    if (git(["remote", "get-url", "origin"]).trim() !== repository) throw new Error("Unexpected SCE origin");
    if (git(["status", "--porcelain"]).trim()) throw new Error("SCE checkout has local edits; preserve them before fetching");
    git(["fetch", "--depth=1", "origin", branch]);
    git(["checkout", "--detach", "FETCH_HEAD"]);
}
if (!fs.existsSync(path.join(directory, "sce.js")) || !fs.existsSync(path.join(directory, "clothes/clothes.json"))) {
    throw new Error("SCE source missing (sce.js or clothes/clothes.json)");
}
const commit = git(["rev-parse", "HEAD"]).trim();
fs.writeFileSync(path.join(repoRoot, ".upstream/sce-source.json"), JSON.stringify({ repository, branch, commit, fetchedAt: new Date().toISOString() }, null, 2) + "\n");
console.log(`SCE mirror: ${commit}`);
