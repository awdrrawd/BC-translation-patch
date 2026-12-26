import assert from "node:assert/strict";
import test from "node:test";
import { generateDict } from "./gen-dict.js";
import { createLookup } from "../src/mods/lookup.js";
import { translateLscgText } from "../src/mods/lscgText.js";
import { translateValue } from "../src/mods/displayText.js";
import { createMissingCollector } from "../src/mods/missing.js";
import { setupBcxHelp } from "../src/mods/bcxHelp.js";
import dictionary from "../src/dictionary.js";

const generated = generateDict();

test("lookup preserves compatibility scope and priority, with CN/TW and inactive languages", () => {
    let lang = "CN";
    const env = { CurrentScreen: "InformationSheet", BCX_Loaded: true, Player: { LSCG: true } };
    const lookup = createLookup(generated, () => lang, env);
    assert.equal(lookup.menu("None"), "无");
    lang = "TW";
    assert.equal(lookup.menu("None"), "無");
    assert.equal(lookup.menu("- Miscellaneous: Configuration for Alice -"), "- 雜項: Alice 的配置 -");
    assert.equal(lookup.activity("Alice spoke openly in a room."), "Alice嘗試在房間說話.");
    env.BCX_Loaded = false;
    assert.equal(lookup.menu("- Miscellaneous: Configuration for Alice -"), undefined);
    assert.equal(lookup.activity("Alice spoke openly in a room."), undefined);
    lang = null;
    for (const fn of Object.values(lookup)) assert.equal(fn("None"), undefined);
});



test("LSCG DOM text translation handles lines, dynamic prefixes and status suffixes", () => {
    const values = {
        "Missing key": "缺少键值",
        "Custom item": "自定义物品",
        "Required": "必填",
    };
    const lookup = key => values[key];
    const affixes = { prefixes: generated.surfaces.CN.lscgPrefixes, suffixes: generated.surfaces.CN.lscgSuffixes };
    const text = (source, find = lookup, exact = find) => translateLscgText(source, find, exact, affixes);
    assert.equal(text("Save item set:\nMissing key", lookup), "保存物品套装：\n缺少键值");
    assert.equal(text("Added by extension: Example Pack", lookup), "由扩展程序添加：Example Pack");
    assert.equal(text("Custom item (blocked)", lookup), "自定义物品（已屏蔽）");
    assert.equal(text("Remote access: Owner only", key => key === "Remote access: Owner only" ? "远程访问: Owner only" : values[key], () => undefined), "远程访问：仅限主人");
    assert.equal(text("  Required  ", lookup), "  必填  ");
    assert.equal(text("a user-entered note", lookup), undefined, "unknown user text is never guessed");
    // Without a CN/TW dictionary nothing is rewritten, and TW gets Traditional characters.
    assert.equal(translateLscgText("Says: hello", () => undefined), undefined);
    assert.equal(translateLscgText("Says: hello", () => undefined, () => undefined,
        { prefixes: generated.surfaces.TW.lscgPrefixes }), "說：hello");
});

test("LSCG legacy menu lookup tolerates unique capitalization changes only", () => {
    const data = {
        base: { CN: {} },
        crafting: { CN: {} },
        activity: { CN: {} },
        surfaces: { CN: {} },
        modMenu: { CN: {} },
        modRegex: { CN: [] },
        compat: { CN: {
            supplement: { menu: {}, activity: {}, html: {} },
            LSCG: { menu: { text: {
                "LSCG Settings": "LSCG 设置",
                "General": "通用设置",
                "Config": "配置甲",
                "CONFIG": "配置乙",
            }, regex: [] } },
        } },
    };
    const lookup = createLookup(data, () => "CN", { Player: { LSCG: true }, CurrentScreen: "InformationSheet" });
    assert.equal(lookup.menu("LSCG SETTINGS"), "LSCG 设置");
    assert.equal(lookup.menu("general"), "通用设置");
    assert.equal(lookup.menu("Suggestion No. 12"), "暗示第 12");
    assert.equal(lookup.menu("Config"), "配置甲", "exact matches retain priority");
    assert.equal(lookup.menu("config"), undefined, "ambiguous case-fold collisions are not guessed");
});

test("compatibility migration preserves regex patterns, flags and replacement references in TW", () => {
    for (const id of ["BCX", "LSCG"]) for (const scope of ["menu", "activities"]) {
        const cn = generated.compat.CN[id][scope], tw = generated.compat.TW[id][scope];
        assert.deepEqual(Object.keys(tw.text), Object.keys(cn.text));
        assert.equal(tw.regex.length, cn.regex.length);
        cn.regex.forEach((rule, i) => {
            assert.equal(tw.regex[i].p, rule.p);
            assert.equal(tw.regex[i].f, rule.f);
            assert.deepEqual(tw.regex[i].r.match(/\$\d+/g), rule.r.match(/\$\d+/g));
            assert.doesNotThrow(() => new RegExp(rule.p, rule.f));
        });
    }
    assert.ok(!("activityRegex" in generated));
    assert.ok(!("assetName" in generated));
});

test("shared display state isolates properties, preserves literal replacement text and adopts external edits", () => {
    const node = { title: " A ", placeholder: "B" };
    translateValue(node, "title", () => "$& $1");
    translateValue(node, "placeholder", () => "乙");
    assert.equal(node.title, " $& $1 ");
    translateValue(node, "title", () => undefined);
    assert.equal(node.title, " A ");
    assert.equal(node.placeholder, "乙");
    node.placeholder = "user edit";
    translateValue(node, "placeholder", () => undefined);
    assert.equal(node.placeholder, "user edit");
});

test("BCX textarea help switches CN/TW/EN without overwriting export codes or user edits", () => {
    const source = "Known help";
    Object.assign(dictionary.bcxHelp, { CN: { [source]: "说明" }, TW: { [source]: "說明" } });
    const text = { value: source, isConnected: true }, code = { value: "BCX:abc", isConnected: true }, cleanups = [];
    const saved = { document: globalThis.document, setInterval: globalThis.setInterval,
        clearInterval: globalThis.clearInterval, TranslationLanguage: globalThis.TranslationLanguage,
        BCX_Loaded: globalThis.BCX_Loaded, CurrentScreen: globalThis.CurrentScreen };
    let tick, cleared = false, scans = 0;
    Object.assign(globalThis, { BCX_Loaded: true, CurrentScreen: "InformationSheet", document: { querySelectorAll: () => { scans++; return [text, code]; } },
        setInterval: fn => { tick = fn; return 123; }, clearInterval: id => { cleared = id === 123; } });
    try {
        setupBcxHelp(fn => cleanups.push(fn));
        for (const [lang, expected] of [["CN", "说明"], ["TW", "說明"], ["EN", source]]) {
            globalThis.TranslationLanguage = lang; tick(); assert.equal(text.value, expected);
            assert.equal(code.value, "BCX:abc");
        }
        globalThis.TranslationLanguage = "TW"; tick(); text.value = "my import code"; tick();
        globalThis.TranslationLanguage = "EN"; tick(); assert.equal(text.value, "my import code");
        const before = scans;
        globalThis.CurrentScreen = "ChatRoom"; tick(); assert.equal(scans, before);
        globalThis.CurrentScreen = "InformationSheet";
        globalThis.document.hidden = true; tick(); assert.equal(scans, before);
        cleanups.forEach(fn => fn()); assert.ok(cleared);
    } finally { Object.assign(globalThis, saved); }
});

test("lookup memoizes misses and hits, invalidates on data/context change and bounds retention", () => {
    let attempts = 0, language = "CN";
    const map = new Proxy({}, { get() { attempts++; return undefined; } });
    const data = { base: {}, crafting: {}, activity: {}, surfaces: {}, compat: {}, modRegex: {}, modMenu: { CN: map } };
    const env = { CurrentScreen: "ChatRoom" };
    const lookup = createLookup(data, () => language, env);
    lookup.menu("unknown"); const first = attempts;
    for (let i = 0; i < 1000; i++) lookup.menu("unknown");
    assert.equal(attempts, first);
    env.CurrentScreen = "InformationSheet"; lookup.menu("unknown"); assert.ok(attempts > first);
    data.modMenu.CN = { unknown: "已載入" }; assert.equal(lookup.menu("unknown"), "已載入");
    data.modMenu.CN = map;
    for (let i = 0; i < 520; i++) lookup.menu(`name ${i}`);
    const after = attempts; lookup.menu("name 0"); assert.ok(attempts > after);
    language = null; assert.equal(lookup.menu("unknown"), undefined);
});

test("missing diagnostic collection has a fixed bound and can be cleared", () => {
    const collector = createMissingCollector(2);
    for (const text of ["B", "B", "A", "C"]) collector.add(text);
    assert.deepEqual(collector.list(), ["A", "B"]);
    collector.clear(); collector.add("C"); assert.deepEqual(collector.list(), ["C"]);
});

test("regex literal prefilter never rejects a string the regex would match", async () => {
    const { requiredLiteral } = await import("../src/mods/lookup.js");
    const dict = generateDict();
    const patterns = [];
    for (const lang of Object.keys(dict.compat)) {
        for (const id of ["BCX", "LSCG"]) for (const scope of ["menu", "activities"]) patterns.push(...(dict.compat[lang][id]?.[scope]?.regex || []));
        patterns.push(...(dict.modRegex[lang] || []));
    }
    assert.ok(patterns.length > 500);
    let filtered = 0;
    for (const { p, f } of patterns) {
        const literal = requiredLiteral(p, f), regex = new RegExp(p, f);
        if (literal) filtered++;
        // Build a string the rule matches: every capture group becomes a filler, every escape its literal.
        const sample = p.replace(/^\^|\$$/g, "").replace(/\((?:[^()\\]|\\.)*\)/g, "Zed").replace(/\\n/g, "\n").replace(/\\(.)/g, "$1");
        if (regex.test(sample)) assert.ok(!literal || sample.includes(literal), `${p} -> ${JSON.stringify(literal)}`);
    }
    assert.ok(filtered / patterns.length > 0.95, "almost every dictionary rule should have a prefilter");
    assert.equal(requiredLiteral("a|b"), "");
    assert.equal(requiredLiteral("[ab]c"), "");
    assert.equal(requiredLiteral("ab?c"), "");
    assert.equal(requiredLiteral("(.+) gags (.+?)'s mouth"), "'s mouth");
});
