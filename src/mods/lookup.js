// Lookup policy lives here; rendering adapters only supply text and scope.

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
    const memo = (scope, translate) => key => {
        const lang = getLanguage();
        const current = [lang, env.CurrentScreen === "InformationSheet", !!env.BCX_Loaded, !!env.Player?.LSCG,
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
    }
    function menu(key) {
        const lang = getLanguage();
        if (!lang) return undefined;
        const direct = exactMenu(key, lang);
        if (direct) return direct;
        const combo = /^(.+?) \((.+)\)$/.exec(key);
        if (combo) {
            const a = exactMenu(combo[1], lang), b = exactMenu(combo[2], lang);
            if (a || b) return `${a || combo[1]}（${b || combo[2]}）`;
        }
        const pair = /^(.+?)([:：]\s*)(.+)$/.exec(key);
        if (pair) {
            const a = exactMenu(pair[1], lang), b = exactMenu(pair[3], lang);
            if (a || b) return `${a || pair[1]}${pair[2]}${b || pair[3]}`;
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
        // SCE (Slime Clothing Extension) settings: the title carries its own version number, and the
        // activities list carries how many it loaded. Both change every SCE release, so an exact
        // dictionary key would break on the next update; the fixed text around the number is stable.
        dynamic = /^- Slime Clothing Extension - v([\d.]+)$/.exec(key);
        if (dynamic) return `${lang === "CN" ? "－ 史莱姆服装扩展 －" : "－ 史萊姆服裝擴展 －"} v${dynamic[1]}`;
        dynamic = /^- Slime Clothing Extension: activities \((\d+)\) -$/.exec(key);
        if (dynamic) return lang === "CN" ? `－ 史莱姆服装扩展：动作（${dynamic[1]}）－` : `－ 史萊姆服裝擴展：動作（${dynamic[1]}）－`;
    }
    function activity(key) {
        const lang = getLanguage();
        if (!lang) return undefined;
        const extra = dictionary.compat[lang]?.supplement;
        return extra?.activity[key] || dictionary.activity[lang]?.[key] || dictionary.modMenu[lang]?.[key] ||
            legacy("activities", key, lang) || extra?.menu[key];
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
