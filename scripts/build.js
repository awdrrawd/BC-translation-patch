// 建置流程：
//   1. 產生字典 src/generated/dict.json
//   2. 字庫輸出為獨立 JSON，esbuild 打包不含大字庫的入口 IIFE
//   3. 產生 Tampermonkey 載入器 dist/<loader>.user.js（指向 Pages 上的 bundle）
import fs from "node:fs";
import path from "node:path";
import esbuild from "esbuild";
import { createHash } from "node:crypto";
import { repoRoot } from "./lib/upstream.js";
import { ensureDir } from "./lib/fsutil.js";
import { generateDict, runtimeDictionary } from "./gen-dict.js";

const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));
const cfg = pkg.bctp;
// Independent from the app version; bump when the loader code or its metadata changes, otherwise userscript
// managers never pick the new file up.
const loaderVersion = "1.2";
const distDir = path.join(repoRoot, "dist");

// 1) 字典
const generated = generateDict();
const { paths, stats } = generated;
const dictOut = path.join(repoRoot, "src", "generated", "dict.json");
ensureDir(dictOut);
fs.writeFileSync(dictOut, JSON.stringify(runtimeDictionary(generated)), "utf8");
console.log(`字典：CN 覆寫 ${stats.cnFiles} 檔、TW 補充 ${stats.twFiles} 檔（路徑鍵 ${Object.keys(paths).length}）`);

// 2) 打包
ensureDir(path.join(distDir, "x"));

// 清理旧的字典文件
for (const file of fs.readdirSync(distDir)) {
    if (/^translations-.*\.json$/.test(file)) {
        fs.rmSync(path.join(distDir, file));
    }
}

// 分别生成远程 JSON URL 和内嵌 Data URL
const dictionaryUrls = {};
const inlineDictionaryUrls = {};

for (const language of ["CN", "TW"]) {
    const text = JSON.stringify(runtimeDictionary(generated, language));

    // 原有 Pages 字典文件
    const name = `translations-${language}-${createHash("sha256")
        .update(text)
        .digest("hex")
        .slice(0, 16)}.json`;

    fs.writeFileSync(path.join(distDir, name), text, "utf8");

    dictionaryUrls[language] = new URL(name, cfg.pagesBaseUrl).href;

    // 新增：将 JSON 转成 Base64 Data URL，直接内嵌到 JS
    inlineDictionaryUrls[language] =
        `data:application/json;base64,${Buffer.from(text, "utf8").toString("base64")}`;
}

// 公共打包配置
const buildOptions = {
    entryPoints: [path.join(repoRoot, "src", "index.js")],
    bundle: true,
    minify: true,
    format: "iife",
    target: "es2020",
    charset: "utf8",
    legalComments: "none",

    define: {
        __BCTP_VERSION__: JSON.stringify(pkg.version),
        __BCTP_NAME__: JSON.stringify(cfg.modName),
        __BCTP_FULLNAME__: JSON.stringify(cfg.modFullName),
        __BCTP_REPO__: JSON.stringify(cfg.repository),
    },

    banner: {
        js: `/* ${cfg.modFullName} v${pkg.version} | ${cfg.repository} | build ${new Date().toISOString()} */`,
    },
};

// 2.1 原有 Pages 版本：继续使用远程 JSON
await esbuild.build({
    ...buildOptions,
    outfile: path.join(distDir, cfg.bundleName),
    define: {
        ...buildOptions.define,
        __BCTP_DATA_URLS__: JSON.stringify(dictionaryUrls),
    },
});

console.log(`已打包 Pages 版本：dist/${cfg.bundleName}`);

// 2.2 新增 Console 版本：字典直接内嵌到 JS
const consoleBundleName = `${path.parse(cfg.bundleName).name}.console.js`;

await esbuild.build({
    ...buildOptions,
    outfile: path.join(distDir, consoleBundleName),
    define: {
        ...buildOptions.define,
        __BCTP_DATA_URLS__: JSON.stringify(inlineDictionaryUrls),
    },
});

console.log(`已打包 Console 版本：dist/${consoleBundleName}`);

// 3) Tampermonkey 載入器
const bundleUrl = cfg.pagesBaseUrl + cfg.bundleName;
const loaderUrl = cfg.pagesBaseUrl + cfg.loaderName;
// The header is also published alone as .meta.js, so update checks do not download the whole script.
const metaName = cfg.loaderName.replace(/\.user\.js$/, ".meta.js");
const metaUrl = cfg.pagesBaseUrl + metaName;
const headerFor = (downloadUrl, updateUrl) => `// ==UserScript==
// @name         ${cfg.modFullName}
// @name:zh-TW   ${cfg.modFullName}
// @namespace    ${cfg.repository}
// @version      ${loaderVersion}
// @description  Bondage Club 補完翻譯（簡中/繁中），補上官方尚未翻譯的字串
// @author       ${pkg.author}
// @homepageURL  ${cfg.repository}
// @supportURL   ${cfg.repository}/issues
// @downloadURL  ${downloadUrl}
// @updateURL    ${updateUrl}
// @match        https://*.bondageprojects.elementfx.com/R*/BondageClub/
// @match        https://*.bondage-europe.com/R*/BondageClub/
// @match        https://*.bondageeurope.com/R*/BondageClub/
// @match        https://*.bondage-asia.com/club/R*/
// @exclude      *://*/*changelog.html*
// @run-at       document-end
// @grant        none
// ==/UserScript==
`;
const header = headerFor(loaderUrl, metaUrl);
// loader.user.js is the same loader under the name shared by the other plugins; the original file name stays
// published so existing installs keep updating.
const aliasHeader = headerFor(`${cfg.pagesBaseUrl}loader.user.js`, `${cfg.pagesBaseUrl}loader.meta.js`);
const body = `
(function () {
    "use strict";
    const s = document.createElement("script");
    s.type = "text/javascript";
    s.src = ${JSON.stringify(bundleUrl)} + "?t=" + Date.now();
    s.onload = function () { s.remove(); };
    document.head.appendChild(s);
})();
`;
const loader = header + body;
const alias = aliasHeader + body;
// 同時輸出到 dist（供 Pages）與 repo 根目錄（方便在 repo 直接看到/連結）
fs.writeFileSync(path.join(distDir, cfg.loaderName), loader, "utf8");
fs.writeFileSync(path.join(distDir, metaName), header, "utf8");
fs.writeFileSync(path.join(repoRoot, cfg.loaderName), loader, "utf8");
fs.writeFileSync(path.join(distDir, "loader.user.js"), alias, "utf8");
fs.writeFileSync(path.join(distDir, "loader.meta.js"), aliasHeader, "utf8");
fs.writeFileSync(path.join(repoRoot, "loader.user.js"), alias, "utf8");
console.log(`已產生載入器：dist/${cfg.loaderName} 與根目錄 ${cfg.loaderName}`);
