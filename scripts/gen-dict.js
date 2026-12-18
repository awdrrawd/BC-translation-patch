// 產生外掛用的翻譯資料 src/generated/dict.json
//
// 完全依賴 repo 內檔案，**不需要 clone 官方原始碼**。分層設計：
//   - translations/cn/**/*.txt         官方 CN 鏡像（由 `npm run seed` 覆蓋生成，勿手改）
//   - translations/cn-extra/**/*.txt    你的補充/覆寫（seed 不會動它，手改都放這）
//   - translations/official-tw.json      官方已有 _TW.txt 的路徑（避免覆蓋官方手工繁中）
//
// 合併規則（分檔、分作用域，避免全域字典英文撞名污染）：
//   - 每個路徑：merged = 官方 cn 基底 + cn-extra 疊加（同英文則 extra 覆寫，新英文則追加）。
//   - CN：只在「有 cn-extra 補充」或「官方根本沒有此檔」時輸出覆寫；否則交給官方（不會過期）。
//   - TW：官方沒有 _TW.txt、或你有補充時輸出，值由 merged 逐行 OpenCC(s2twp) 轉換 + tw-terms/overrides。
//   - 輸出為遊戲 TranslationParseTXT 的攤平陣列：[en0, zh0, en1, zh1, ...]。
import fs from "node:fs";
import path from "node:path";
import * as OpenCC from "opencc-js";
import { repoRoot } from "./lib/upstream.js";
import { walk } from "./lib/fsutil.js";
import { parseTxtPairs } from "./lib/parseTxt.js";
import { withTextKeys, applyKeyOverrides } from "./lib/textKeys.js";

import { DICTIONARY_KEYS } from "../src/schema.js";

const trRoot = path.join(repoRoot, "translations");
const cnRoot = path.join(trRoot, "cn");
const cnExtraRoot = path.join(trRoot, "cn-extra");

function readJsonOptional(file, fallback) {
    return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : fallback;
}
function readPairsFile(file) {
    return fs.existsSync(file) ? parseTxtPairs(fs.readFileSync(file, "utf8")) : [];
}
/** [[en,zh]] -> [en,zh,en,zh,...] */
function flat(pairs) {
    const arr = [];
    for (const [en, zh] of pairs) arr.push(en, zh);
    return arr;
}
/** 以 base 為底，套上 extra：同英文覆寫、新英文追加，保留順序 */
function mergePairs(base, extra) {
    const out = base.map(([en, zh]) => [en, zh]);
    const idx = new Map();
    out.forEach(([en], i) => {
        const k = en.trim();
        if (!idx.has(k)) idx.set(k, i);
    });
    for (const [en, zh] of extra) {
        const k = en.trim();
        if (idx.has(k)) out[idx.get(k)][1] = zh;
        else {
            idx.set(k, out.length);
            out.push([en, zh]);
        }
    }
    return out;
}

// 這些「資料/名稱」檔即使官方有 TW 也用完整的 CN 轉出來覆蓋：
// 官方 TW 常是舊快照、缺新道具/動作，官方 CN 較完整。
const TW_FORCE_PREFIXES = [
    "Assets/Female3DCG/", // Female3DCG, AssetStrings, LayerNames, ColorGroups
    "Screens/Character/Preference/ActivityDictionary",
    "Screens/Interface",
];
const twForced = (base) => TW_FORCE_PREFIXES.some((p) => base === p || base.startsWith(p));

export function generateDict() {
    const textKeys = readJsonOptional(path.join(trRoot, "text-keys.json"), {});
    // 少數識別鍵的英文與別處撞名但語意不同，需逐鍵指定譯文（見 translations/key-overrides.json）。
    const keyOverrides = readJsonOptional(path.join(trRoot, "key-overrides.json"), {});
    const keyed = (pairs, base, language) =>
        applyKeyOverrides(withTextKeys(pairs, textKeys[base]), keyOverrides[base], language, textKeys[base]);
    const officialTW = new Set(readJsonOptional(path.join(trRoot, "official-tw.json"), []));

    const converter = OpenCC.Converter({ from: "cn", to: "twp" });
    const terms = readJsonOptional(path.join(trRoot, "tw-terms.json"), {});
    const termEntries = Object.entries(terms);
    const applyTerms = (s) => {
        for (const [from, to] of termEntries) s = s.split(from).join(to);
        return s;
    };
    const overrideMap = new Map(readPairsFile(path.join(trRoot, "tw-overrides.txt")).map(([en, tw]) => [en.trim(), tw]));

    // 收集所有路徑的 base / extra 配對
    /** @type {Map<string, { base: [string,string][], extra: [string,string][] }>} */
    const bases = new Map();
    for (const file of walk(cnRoot, (f) => f.endsWith(".txt"))) {
        const base = path.relative(cnRoot, file).split(path.sep).join("/").replace(/\.txt$/, "");
        bases.set(base, { base: parseTxtPairs(fs.readFileSync(file, "utf8")), extra: [] });
    }
    for (const file of walk(cnExtraRoot, (f) => f.endsWith(".txt"))) {
        const base = path.relative(cnExtraRoot, file).split(path.sep).join("/").replace(/\.txt$/, "");
        const e = bases.get(base) || { base: [], extra: [] };
        e.extra = parseTxtPairs(fs.readFileSync(file, "utf8"));
        bases.set(base, e);
    }

    /** @type {Record<string, string[]>} */
    const paths = {};
    /** @type {Record<string, string>} */
    const cnMap = {};
    // 動作字典（英文→中文），供 runtime hook ActivityDictionaryText 用，繞過時序
    const activity = { CN: /** @type {Record<string,string>} */ ({}), TW: /** @type {Record<string,string>} */ ({}) };
    const crafting = { CN: /** @type {Record<string,string>} */ ({}), TW: /** @type {Record<string,string>} */ ({}) };
    let cnFiles = 0;
    let twFiles = 0;

    for (const [base, { base: basePairs, extra: extraPairs }] of bases) {
        // KinkyDungeon 是內嵌小遊戲、有自己的 i18n，整個排除（避免污染 base 字典、也省體積）
        if (base.includes("KinkyDungeon")) continue;
        const merged = extraPairs.length ? mergePairs(basePairs, extraPairs) : basePairs;
        if (!merged.length) continue;

        for (const [en, zh] of merged) {
            const k = en.trim();
            if (k && zh && cnMap[k] === undefined) cnMap[k] = zh;
        }

        if (base === "Screens/Character/Preference/ActivityDictionary") {
            for (const [en, zh] of merged) {
                const k = en.trim();
                if (k && zh) {
                    activity.CN[k] = zh;
                    activity.TW[k] = overrideMap.has(k) ? overrideMap.get(k) : applyTerms(converter(zh));
                }
            }
        }

        // 製作屬性名（Text_Crafting）→ 供 dfn 用，避開 base 扁平字典撞名（Loose→松 vs 松弛）
        if (base === "Screens/Room/Crafting/Text_Crafting") {
            for (const [en, zh] of merged) {
                const k = en.trim();
                if (k && zh) {
                    crafting.CN[k] = zh;
                    crafting.TW[k] = overrideMap.has(k) ? overrideMap.get(k) : applyTerms(converter(zh));
                }
            }
        }

        const hasExtra = extraPairs.length > 0;
        const officialHasBase = basePairs.length > 0; // 官方 cn 鏡像有此檔

        // CN：有補充、或官方沒有此檔 → 輸出覆寫；否則交給官方
        if (hasExtra || !officialHasBase) {
            paths[base + "_CN.txt"] = flat(keyed(merged, base, "CN"));
            cnFiles++;
        }

        // TW：官方沒有 _TW.txt、有補充、或屬於需強制完整覆蓋的資料檔 → 輸出（轉換）
        if (!officialTW.has(base) || hasExtra || twForced(base)) {
            const twPairs = merged.map(([en, zh]) => {
                const k = en.trim();
                if (overrideMap.has(k)) return [en, overrideMap.get(k)];
                return [en, applyTerms(converter(zh))];
            });
            paths[base + "_TW.txt"] = flat(keyed(twPairs, base, "TW"));
            twFiles++;
        }
    }

    // R133 moved these text files out of Assets/Female3DCG/.
    // Keep legacy paths for older clients; translate identifiers only on the new scope.
    for (const [file, values] of Object.entries(paths)) {
        const match = /^Assets\/Female3DCG\/(Female3DCG|AssetStrings|LayerNames|ColorGroups)_(CN|TW)\.txt$/.exec(file);
        if (!match) continue;
        const base = `Assets/${match[1]}`;
        const target = `${base}_${match[2]}.txt`;
        if (paths[target]) continue;
        const pairs = [];
        for (let i = 0; i < values.length; i += 2) pairs.push([values[i], values[i + 1]]);
        paths[target] = flat(keyed(pairs, base, match[2]));
    }

    // Chat sentence templates of SCE activities all start with one of the game's name tokens.
    const SCE_SENTENCE = /^(?:SourceCharacter|DestinationCharacter|TargetCharacter) /;
    const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // BCX / LSCG 補充字典（translations/mods/*.txt，英文→中文），TW 由 OpenCC 轉
    const modMenu = { CN: /** @type {Record<string,string>} */ ({}), TW: /** @type {Record<string,string>} */ ({}) };
    // SCE's labels (clothes, options, settings page...) are NOT merged into the global modMenu: they only apply while
    // SCE is loaded, and below every other dictionary (see `surfaces.sce` and lookup.js). Only its chat sentence
    // templates (SourceCharacter ...), which are unique and harmless, stay global like LSCG's.
    const sceRaw = /** @type {Record<string,string>} */ ({});
    for (const f of walk(path.join(trRoot, "mods"), (p) => p.endsWith(".txt"))) {
        const isSce = path.basename(path.dirname(f)) === "sce";
        for (const [en, zh] of parseTxtPairs(fs.readFileSync(f, "utf8"))) {
            const k = en.trim();
            if (isSce && !SCE_SENTENCE.test(k)) {
                if (k && zh) sceRaw[k] = zh;
                continue;
            }
            if (k && zh) {
                modMenu.CN[k] = zh;
                modMenu.TW[k] = overrideMap.has(k) ? overrideMap.get(k) : applyTerms(converter(zh));
            }
        }
    }

    // base 字典供 DOM observer 用（BC 越來越多選單是 DOM）。DOM 標籤都短，
    // 只收 <= 50 字元的（道具/動作/快捷鍵/頭銜名），長句訊息交給注入/ChatRoomMessage，省體積。
    const base = { CN: /** @type {Record<string,string>} */ ({}), TW: /** @type {Record<string,string>} */ ({}) };
    for (const [en, zh] of Object.entries(cnMap)) {
        if (en.length > 50) continue;
        base.CN[en] = zh;
        base.TW[en] = overrideMap.has(en) ? overrideMap.get(en) : applyTerms(converter(zh));
    }

    // BCX 用 textarea.value 顯示的說明（含 \n、無 PLAYER_NAME）→ runtime 定時輪詢替換
    const helpRaw = readJsonOptional(path.join(trRoot, "mods", "bcx-help.json"), {});
    const bcxHelp = { CN: /** @type {Record<string,string>} */ ({}), TW: /** @type {Record<string,string>} */ ({}) };
    for (const [en, zh] of Object.entries(helpRaw)) {
        bcxHelp.CN[en] = zh;
        bcxHelp.TW[en] = applyTerms(converter(zh));
    }

    // BCX 帶 PLAYER_NAME 的字串：畫之前已把 PLAYER_NAME 換成角色名，所以要 regex（PLAYER_NAME→捕獲組）。
    function buildPNRegex(en, zh) {
        if (!en.includes("PLAYER_NAME")) return null;
        const e = en.split("PLAYER_NAME").join("\0PLAYER_NAME\0");
        const z = zh.split("PLAYER_NAME").join("$1"); // 同一名字，全部用 $1
        let pat = escRe(e);
        let seen = false;
        pat = pat.replaceAll("\0PLAYER_NAME\0", () => (seen ? "\\1" : ((seen = true), "(.+?)")));
        return { p: `^${pat}$`, r: z };
    }
    const modRegex = { CN: /** @type {any[]} */ ([]), TW: /** @type {any[]} */ ([]) };
    for (const [en, zh] of Object.entries(modMenu.CN)) {
        const rc = buildPNRegex(en, zh);
        if (rc) modRegex.CN.push(rc);
        const rt = buildPNRegex(en, overrideMap.has(en) ? overrideMap.get(en) : applyTerms(converter(zh)));
        if (rt) modRegex.TW.push(rt);
    }

    // Dedicated DOM dictionaries never enter the global menu/keyword lookup.
    const surfaceRaw = readJsonOptional(path.join(trRoot, "ui", "surfaces.json"), {});
    surfaceRaw.bcplus = readJsonOptional(path.join(trRoot, "mods", "bcplus", "ui.json"), {});
    // Mods that draw their own UI: exact strings plus {name}/{#n} templates (see src/mods/modSurfaces.js).
    for (const mod of ["echs", "littlish", "synapse"]) surfaceRaw[mod] = readJsonOptional(path.join(trRoot, "mods", mod, "ui.json"), {});
    // Galia's Gambling Club: its own UI, what it draws/sends into the room, and its BC dialog labels (src/mods/galia.js).
    surfaceRaw.galia = readJsonOptional(path.join(trRoot, "mods", "galia", "ui.json"), {});
    surfaceRaw.galiaRoom = readJsonOptional(path.join(trRoot, "mods", "galia", "room.json"), {});
    surfaceRaw.galiaDialog = readJsonOptional(path.join(trRoot, "mods", "galia", "dialog.json"), {});
    // SCE (Slime Clothing Extension): exact keys plus {name}/{list}/{#n} templates, used only while SCE is loaded.
    surfaceRaw.sce = sceRaw;
    // BCAR+ (Bondage Club Auto React +) chat-room Action/Beep lines: auto reactions to ear/head/back/butt touches and fly/wing notices (translations/mods/bcar/README.md).
    surfaceRaw.bcarActions = readJsonOptional(path.join(trRoot, "mods", "bcar", "actions.json"), {});
    // EmeryBC chat-room interactions: Action lines (name inside Content) and Emote lines (translations/mods/ebc/README.md).
    surfaceRaw.ebcActions = readJsonOptional(path.join(trRoot, "mods", "ebc", "actions.json"), {});
    surfaceRaw.ebcEmotes = readJsonOptional(path.join(trRoot, "mods", "ebc", "emotes.json"), {});
    // SYNAPSE fixed emotes, sent as the player (translated on display only).
    surfaceRaw.synapseEmotes = readJsonOptional(path.join(trRoot, "mods", "synapse", "emotes.json"), {});
    const surfaces = { CN: surfaceRaw, TW: {} };
    for (const [scope, entries] of Object.entries(surfaceRaw)) {
        surfaces.TW[scope] = Object.fromEntries(Object.entries(entries).map(([en, zh]) =>
            [en, scope === "sce" && overrideMap.has(en) ? overrideMap.get(en) : applyTerms(converter(zh))]));
    }
    Object.assign(surfaces.TW.bcplus, readJsonOptional(path.join(trRoot, "mods", "bcplus", "tw.json"), {}));
    const compatCN = readJsonOptional(path.join(trRoot, "compat.json"), {});
    const convertCompat = value => typeof value === "string" ? applyTerms(converter(value)) :
        Array.isArray(value) ? value.map(rule => ({ ...rule, r: applyTerms(converter(rule.r)) })) :
        Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, convertCompat(entry)]));
    const compat = { CN: compatCN, TW: convertCompat(compatCN) };
    return { compat, surfaces, paths, cnMap, activity, modRegex, bcxHelp, crafting, base, modMenu, stats: { cnFiles, twFiles, mod: Object.keys(modMenu.CN).length } };
}

// Both CLI and release build serialize the same runtime schema.
export function runtimeDictionary(generated, language) {
    return Object.fromEntries(DICTIONARY_KEYS.map(key => [key, !language ? generated[key] :
        key === "paths" ? Object.fromEntries(Object.entries(generated.paths).filter(([path]) => path.endsWith(`_${language}.txt`))) :
            { [language]: generated[key][language] }]));
}

// 允許 `npm run gen` 直接執行
if (process.argv[1]?.endsWith("gen-dict.js")) {
    const generated = generateDict();
    const { paths, stats } = generated;
    const out = path.join(repoRoot, "src", "generated", "dict.json");
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(runtimeDictionary(generated)), "utf8");
    console.log(`已產生字典：CN 覆寫 ${stats.cnFiles} 檔、TW 補充 ${stats.twFiles} 檔（路徑鍵 ${Object.keys(paths).length}）`);
}
