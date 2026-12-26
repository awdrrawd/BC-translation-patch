// Shallow checkout of one branch of the BC code mirror into .upstream/, shared by the mod fetchers.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { repoRoot } from "./upstream.js";

const repository = "https://github.com/awdrrawd/Bondage-College-Mirror.git";

/** @param {string} label used in messages @param {string} branch @param {string[]} required files the branch must hold */
export function fetchMirrorBranch(label, branch, required) {
    const directory = path.join(repoRoot, ".upstream", branch);
    // core.symlinks=false：上游若含符號連結，只會落地成純文字檔，後續讀檔不會跟隨到倉庫之外。
    const git = args => execFileSync("git", ["-c", "core.symlinks=false", "-C", directory, ...args], { encoding: "utf8", timeout: 300000 }).trim();
    if (!fs.existsSync(directory)) {
        fs.mkdirSync(path.dirname(directory), { recursive: true });
        execFileSync("git", ["clone", "--depth=1", "--single-branch", "--no-recurse-submodules", "--config", "core.symlinks=false", "--branch", branch, repository, directory], { stdio: "inherit", timeout: 300000 });
    } else {
        if (git(["remote", "get-url", "origin"]) !== repository) throw new Error(`Unexpected ${label} origin`);
        if (git(["status", "--porcelain"])) throw new Error(`${label} checkout has local edits; preserve them before fetching`);
        git(["fetch", "--depth=1", "origin", branch]);
        git(["checkout", "--detach", "FETCH_HEAD"]);
    }
    const missing = required.filter(file => !fs.existsSync(path.join(directory, file)));
    if (missing.length) throw new Error(`${label} source missing: ${missing.join(", ")}`);
    const commit = git(["rev-parse", "HEAD"]);
    fs.writeFileSync(path.join(repoRoot, ".upstream", `${branch}-source.json`), JSON.stringify({ repository, branch, commit, fetchedAt: new Date().toISOString() }, null, 2) + "\n");
    console.log(`${label} mirror: ${commit}`);
}
