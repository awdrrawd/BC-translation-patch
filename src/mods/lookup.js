// Lookup policy lives here; rendering adapters only supply text and scope.

import { translateModText, allowPartialLists } from "./modSurfaces.js";
import { isExtensionPage } from "./preferenceScreen.js";

const collapse = text => text.replace(/\s+/g, " ").trim();

/** Longest literal run every match must contain ("" when unsure). The dictionary regexes are unanchored
 *  (`(.+) moans ...`), so a miss otherwise costs O(n^2) backtracking per rule; `includes` rejects it in O(n). */
export function requiredLiteral(pattern, flags = "") {
    if (flags.includes("i")) return "";
    let best = "", run = "";
    const flush = () => { if (run.length > best.length) best = run; run = ""; };
    for (let i = 0; i < pattern.length; i++) {
        const c = pattern[i], next = pattern[i + 1];
        if (c === "\\") {
            if (next === undefined || /[kpPuxc]/.test(next)) return "";
            if (/[dDwWsSbB0-9]/.test(next)) { flush(); i++; continue; } // class, boundary or backreference
            if (/[?*{]/.test(pattern[i + 2] ?? "")) return "";
            run += next === "n" ? "\n" : next === "t" ? "\t" : next; i++;
        } else if (c === "(") {
            if (next === "?" && !/^\(\?:/.test(pattern.slice(i))) return "";
            flush();
            for (let depth = 1; depth && ++i < pattern.length;) {
                if (pattern[i] === "\\") i++;
                else if (pattern[i] === "(") depth++;
                else if (pattern[i] === ")") depth--;
            }
        } else if (c === ".") { flush(); }
        else if (c === "[" || c === "|" || c === "{" || c === "*" || c === "?" || c === "+") {
            // Quantifiers after `.`/groups are harmless (we already flushed); anything else is out of our depth.
            if (c === "+" || c === "?" || c === "*") { if (run) return ""; continue; }
            return "";
        } else if (c === "^" || c === "$") { flush(); }
        else {
            if (/[?*{]/.test(pattern[i + 1] ?? "")) return "";
            run += c;
        }
    }
    flush();
    return best;
}

export function createLookup(dictionary, getLanguage, env = globalThis) {
    let context = [];
    const results = { menu: new Map(), activity: new Map() };
    // SCE (Slime Clothing Extension) words live in their own dictionary (surfaces.sce). They only apply while SCE is
    // loaded (it sets window.SCELoaded), so they cannot touch anyone else's English text, and they rank below every
    // other mod dictionary: SCE's "Collar" / "Body" must not replace LSCG's.
    const sceLoaded = () => !!env.SCELoaded;
    // The one exception: on SCE's own pages and anywhere outside Preference (where LSCG/BCX/ECHS draw their
    // settings) an exact SCE word wins, because there it can only mean SCE's clothes ("Collar" is a kimono part).
    const sceLeads = () => sceLoaded() && (env.CurrentScreen !== "Preference" || isExtensionPage("SCE", env));
    const sceMap = lang => allowPartialLists(dictionary.surfaces?.[lang]?.sce);
    const sceText = (key, lang) => sceLoaded() ? translateModText(key, sceMap(lang)) : undefined;
    const sceExact = (key, lang) => {
        const map = sceLoaded() && sceMap(lang);
        return map && Object.hasOwn(map, collapse(key)) ? translateModText(key, map) : undefined;
    };
    const memo = (scope, translate) => key => {
        const lang = getLanguage();
        const current = [lang, env.CurrentScreen === "InformationSheet", !!env.BCX_Loaded, !!env.Player?.LSCG, sceLoaded(), sceLeads(),
            dictionary.modMenu[lang], dictionary.compat[lang], dictionary.surfaces[lang], dictionary.activity[lang], dictionary.modRegex[lang]];
        if (current.some((value, i) => value !== context[i])) {
            Object.values(results).forEach(map => map.clear()); context = current;
        }
        const map = results[scope];
        if (map.has(key)) return map.get(key);
        const value = translate(key);
        if (key.length > 400) return value; // Long one-off text (CSS, pasted notes) would only evict useful entries.
        if (map.size >= 512) map.delete(map.keys().next().value);
        map.set(key, value); // Cache misses too: dynamic screens repeatedly draw identical labels.
        return value;
    };
    const cache = new WeakMap();
    const foldedTextCache = new WeakMap();
    const foldedText = (text, key) => {
        if (!text || typeof key !== "string") return undefined;
        let index = foldedTextCache.get(text);
        if (!index) {
            index = new Map();
            for (const [source, value] of Object.entries(text)) {
                const folded = source.toLowerCase();
                // Do not guess when two source keys differ only by case.
                if (index.has(folded)) index.set(folded, null);
                else index.set(folded, value);
            }
            foldedTextCache.set(text, index);
        }
        return index.get(key.toLowerCase()) ?? undefined;
    };
    const rules = entries => {
        if (!entries) return [];
        if (!cache.has(entries)) cache.set(entries, entries.map(entry => ({ ...entry, regex: new RegExp(entry.p, entry.f), literal: requiredLiteral(entry.p, entry.f) })));
        return cache.get(entries);
    };
    const legacy = (scope, key, lang) => {
        for (const id of ["BCX", "LSCG"]) {
            if (id === "BCX" ? !env.BCX_Loaded || (scope === "menu" && env.CurrentScreen !== "InformationSheet") : !env.Player?.LSCG) continue;
            const data = dictionary.compat[lang]?.[id]?.[scope];
            if (data?.text[key] !== undefined) return data.text[key];
            // LSCG has historically changed capitalization between releases
            // (e.g. settings labels). Apply a conservative case-fold fallback
            // only to its own legacy table, and only when the folded key is unique.
            if (id === "LSCG" && scope === "menu") {
                const folded = foldedText(data?.text, key);
                if (folded !== undefined) return folded;
            }
            for (const { regex, r, literal } of rules(data?.regex)) {
                if (literal && !key.includes(literal)) continue;
                const match = regex.exec(key);
                if (!match) continue;
                // The original LSCG activity rules replace the whole message and translate pronoun captures.
                if (id === "LSCG" && scope === "activities") {
                    const pronouns = { herself: "她自己", hers: "她的", she: "她", her: "她" };
                    return r.replace(/\$(\d+)/g, (_, index) => pronouns[match[index]] ?? match[index]);
                }
                return key.replace(regex, r);
            }
        }
    };
    function exactMenu(key, lang) {
        const own = sceLeads() ? sceExact(key, lang) : undefined;
        if (own) return own;
        const surface = dictionary.surfaces[lang];
        const explicit = surface?.search?.[key] || surface?.craft?.[key] ||
            (key === "LSCG Effects" ? surface?.lscg?.[key] : undefined);
        const exact = explicit || dictionary.compat[lang]?.supplement.menu[key] ||
            dictionary.modMenu[lang]?.[key] || legacy("menu", key, lang);
        if (exact) return exact;
        if (env.CurrentScreen === "InformationSheet") for (const { regex, r, literal } of rules(dictionary.modRegex[lang])) {
            if (literal && !key.includes(literal)) continue;
            if (regex.test(key)) return key.replace(regex, r);
        }
        return sceText(key, lang);
    }
    // One side of a "a (b)" / "a: b" split. With SCE loaded the side may itself be a composite ("Slime Clothing
    // Extension: Outfit (full outfit)"), so it is translated recursively (two levels at most).
    const part = (text, lang, depth) => exactMenu(text, lang) ||
        (depth < 2 && sceLoaded() ? translateMenu(text, lang, depth + 1) : undefined);
    // "Furisode, Long sleeves, Sakura": SCE's list pages draw every option of a module on one line. Items the
    // dictionary does not know stay as they are; one known item is enough to translate the rest.
    function listText(text, lang, depth) {
        if (!sceLoaded() || !text.includes(", ")) return undefined;
        const items = text.split(", ");
        if (items.some(item => item.length > 40)) return undefined;
        let known = false;
        const out = items.map(item => {
            const t = part(item, lang, depth);
            if (t) known = true;
            return t || item;
        });
        return known ? out.join("、") : undefined;
    }
    function menu(key) {
        const lang = getLanguage();
        return lang ? translateMenu(key, lang, 0) : undefined;
    }
    function translateMenu(key, lang, depth) {
        const direct = exactMenu(key, lang);
        if (direct) return direct;
        const combo = /^(.+?) \((.+)\)$/.exec(key);
        if (combo) {
            const a = part(combo[1], lang, depth) || listText(combo[1], lang, depth);
            const b = part(combo[2], lang, depth) || listText(combo[2], lang, depth);
            if (a || b) return `${a || combo[1]}（${b || combo[2]}）`;
        }
        const pair = /^(.+?)([:：]\s*)(.+)$/.exec(key);
        if (pair) {
            const a = part(pair[1], lang, depth);
            let b = part(pair[3], lang, depth), listed = false;
            if (!b) { b = listText(pair[3], lang, depth); listed = !!b; }
            if (a || b) {
                // SCE's own labels use the full-width colon of the translated text.
                const separator = listed || sceExact(pair[1], lang) ? "：" : pair[2];
                return `${a || pair[1]}${separator}${b || pair[3]}`;
            }
        }
        // A few LSCG settings labels contain live values, so they cannot be exact dictionary keys.
        let dynamic = /^Page (\d+\/\d+)$/.exec(key);
        if (dynamic) return `${lang === "CN" ? "页面" : "頁面"} ${dynamic[1]}`;
        dynamic = /^Purchase - (\$[\d,]+)$/.exec(key);
        if (dynamic) return `${lang === "CN" ? "购买" : "購買"} - ${dynamic[1]}`;
        dynamic = /^Instruction #(\d+)$/.exec(key);
        if (dynamic) return `${lang === "CN" ? "指令" : "指令"} #${dynamic[1]}`;
        dynamic = /^Cursed Item No\. (\d+)$/.exec(key);
        if (dynamic) return `${lang === "CN" ? "诅咒物品" : "詛咒物品"} No. ${dynamic[1]}`;
        dynamic = /^Suggestion No\. (\d+)$/.exec(key);
        if (dynamic) return `暗示第 ${dynamic[1]}`;
        // (SCE's settings titles with a version / activity count are templates in the sce dictionary.)
    }
    function activity(key) {
        const lang = getLanguage();
        if (!lang) return undefined;
        const extra = dictionary.compat[lang]?.supplement;
        return extra?.activity[key] || dictionary.activity[lang]?.[key] || dictionary.modMenu[lang]?.[key] ||
            legacy("activities", key, lang) || extra?.menu[key] || sceText(key, lang);
    }
    const cachedMenu = memo("menu", menu), cachedActivity = memo("activity", activity);
    const any = key => dictionary.base[getLanguage()]?.[key] || cachedMenu(key) || cachedActivity(key);
    // Exact, non-composite lookup for LSCG's DOM adapter. It lets LSCG-specific
    // prefix/suffix handling run before the generic "label: live value" fallback.
    const exactAny = key => {
        const lang = getLanguage();
        if (!lang) return undefined;
        return dictionary.base[lang]?.[key] || exactMenu(key, lang) || activity(key);
    };
    const crafting = key => dictionary.crafting[getLanguage()]?.[key] || any(key);
    const html = key => {
        const data = dictionary.compat[getLanguage()];
        return data?.supplement.html[key] || data?.html[key];
    };
    return { menu: cachedMenu, activity: cachedActivity, any, exactAny, crafting, html };
}
