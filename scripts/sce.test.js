import assert from "node:assert/strict";
import test from "node:test";
import { generateDict } from "./gen-dict.js";
import { createLookup } from "../src/mods/lookup.js";

const generated = generateDict();
const LOADED = { SCELoaded: "1.8.16" };
const cn = (env = LOADED) => createLookup(generated, () => "CN", env);
const tw = (env = LOADED) => createLookup(generated, () => "TW", env);
const placeholders = text => [...text.matchAll(/\{#?\w+\}/g)].map(match => match[0]).sort();

test("SCE (Slime Clothing Extension) clothing, options and activities are translated while SCE is loaded", () => {
    const lookup = cn();
    assert.equal(lookup.menu("Kimono"), "和服");
    assert.equal(lookup.menu("Furisode"), "振袖");
    assert.equal(lookup.menu("Wink"), "眨眼");
    // Activity labels reach the game through ActivityDictionaryText.
    assert.equal(lookup.activity("Wink"), "眨眼");
    assert.equal(
        lookup.menu("SourceCharacter winks at TargetCharacter."),
        "SourceCharacter朝TargetCharacter眨了眨眼。",
    );
    // activity() is the fallback path the game's chat Dictionary actually goes through.
    assert.equal(
        lookup.activity("SourceCharacter winks at TargetCharacter."),
        "SourceCharacter朝TargetCharacter眨了眨眼。",
    );
    // "Clothes" itself has an entry (LSCG's dictionary already translates it), so a made-up group
    // name is used here to keep testing the actually-untranslated half of the combo split.
    assert.equal(lookup.menu("Kimono (ZzNoSuchGroupZz)"), "和服（ZzNoSuchGroupZz）", "combo split still runs when the group name has no entry");
});

test("without SCE the clothing words are left alone, so they cannot collide with anyone else's text", () => {
    const lookup = cn({});
    for (const word of ["Kimono", "Short", "Style", "Pattern", "Wink", "Put on", "Add the SCE activities to the activity menu"]) {
        assert.equal(lookup.menu(word), undefined, word);
        assert.equal(lookup.activity(word), undefined, word);
    }
    // The chat sentence templates are unique, so they keep working for people who only read SCE messages.
    assert.equal(lookup.activity("SourceCharacter winks."), "SourceCharacter眨了眨眼。");
});

test("SCE's \"Collar\" and \"Body\" do not replace LSCG's, and win only where they can only mean SCE", () => {
    const lscg = { Player: { LSCG: true } };
    // LSCG alone: its own wording (this used to be overwritten by SCE's 领子 / 机身 for every LSCG user).
    assert.equal(cn({ ...lscg }).menu("Collar"), "项圈");
    assert.equal(cn({ ...lscg }).menu("Body"), "身体");
    // Another add-on's settings page while SCE is also loaded: still LSCG's.
    const other = { ...LOADED, ...lscg, CurrentScreen: "Preference", PreferenceExtensionsCurrent: {}, PreferenceExtensionsSettings: { SCE: {} } };
    assert.equal(cn(other).menu("Collar"), "项圈");
    // SCE's own settings page, and screens outside Preference: SCE's wording.
    const page = {}, own = { ...other, PreferenceExtensionsCurrent: page, PreferenceExtensionsSettings: { SCE: page } };
    assert.equal(cn(own).menu("Collar"), "领子");
    assert.equal(cn({ ...LOADED, ...lscg, CurrentScreen: "ChatRoom" }).menu("Collar"), "领子");
    assert.equal(cn({ ...LOADED, ...lscg, CurrentScreen: "Appearance" }).menu("Body"), "机身");
});

test("SCE settings page: every checkbox, button and live status line is translated (the middle of the page)", () => {
    const lookup = cn(), traditional = tw();
    const labels = [
        ["Add the SCE activities to the activity menu", "把 SCE 动作加入动作菜单"],
        ["Put dropped SCE crafts back by themselves (off: SCE asks first)", "自动放回被游戏丢掉的 SCE 制作物（关闭：由 SCE 先询问）"],
        ["Tell me when an update is ready", "有更新可用时通知我"],
        ["Show what is new after an update", "更新后显示新内容"],
        ["Add the extra clothing slots (from the next reload)", "加入额外的服装栏位（下次重新加载后生效）"],
        ["With other add-ons' items in them too (from the next reload)", "其他插件的道具也可放入（下次重新加载后生效）"],
        ["📺 Players: TVs and boomboxes", "📺 播放器：电视与音响"],
        ["📺 Players: TVs and boomboxes (off)", "📺 播放器：电视与音响（关闭）"],
        ["Slime Clothing Extension", "史莱姆服装扩展"],
        ["Everything is working.", "一切运作正常。"],
    ];
    for (const [english, chinese] of labels) {
        assert.equal(lookup.menu(english), chinese, english);
        assert.ok(traditional.menu(english) && traditional.menu(english) !== english, `TW: ${english}`);
    }
    // Live values: counts on the reset buttons, the "done" line after a reset, the list of switched-off features.
    assert.equal(lookup.menu("Forget my Always / Never choices (3)"), "忘记我的「总是／永不」选择（3）");
    assert.equal(lookup.menu("Forget my Always / Never choices: done."), "忘记我的「总是／永不」选择：已完成。");
    assert.equal(lookup.menu("Switched off this session: Glowing eyes"), "本次已关闭：发光眼睛");
    assert.equal(lookup.menu("Switched off this session: Glowing eyes, Restore crafts and 3 more"), "本次已关闭：发光眼睛、恢复制作物，以及另外 3 项");
    assert.equal(lookup.menu("Put back: Kimono, Gohei"), "已放回：和服、御币");
});

test("SCE clothing / activity list pages: the comma-separated option values are translated one by one", () => {
    const lookup = cn(), traditional = tw();
    assert.equal(lookup.menu("Sleeves: Long sleeves, Detached sleeves, Sleeveless"), "袖子：长袖、分离式袖子、无袖");
    assert.equal(lookup.menu("Pattern: Plain, Sakura, Seigaiha waves, Asanoha, Akatsuki clouds, Dragon"), "花纹：素色、樱花、青海波纹、麻叶纹、晓组织云纹、龙纹");
    assert.equal(traditional.menu("Pattern: Plain, Sakura"), "花紋：素色、櫻花");
    // An item the dictionary does not know (here a fallback key like "s1") stays as drawn; the rest is translated.
    assert.equal(lookup.menu("Collar: With collar, s1"), "领子：有领子、s1");
    // Nothing known at all: untouched, and ordinary lists elsewhere are never rewritten.
    assert.equal(lookup.menu("ZzNoSuchModuleZz: zz1, zz2"), undefined);
    assert.equal(cn({}).menu("Sleeves: Long sleeves, Sleeveless"), undefined);
    // A piece heading keeps working next to the list lines.
    assert.equal(lookup.menu("Kimono (Clothes)"), "和服（衣物）");
});

test("SCE wardrobe row and its result line", () => {
    const lookup = cn(), traditional = tw();
    assert.equal(lookup.menu("Put on"), "穿上");
    assert.equal(lookup.menu("Slime Clothing Extension: Default (full outfit)"), "史莱姆服装扩展：Default（完整套装）");
    assert.equal(lookup.menu("Put on: Kimono, Gohei."), "已穿上：和服、御币。");
    assert.equal(lookup.menu("Nothing put on."), "没有穿上任何东西。");
    assert.equal(
        lookup.menu("Put on: Kimono. Took off 2 other clothes. Left: Hat (not in this game), Gohei (that slot is blocked), Top (Jacket is locked on), Scarf (not in the wardrobe)."),
        "已穿上：和服。脱下了另外 2 件衣服。未处理：Hat（本游戏中没有）、御币（该栏位被挡住了）、上衣（Jacket被锁住了）、领巾（衣柜里没有）。",
    );
    assert.equal(traditional.menu("Put on: Kimono. Left: Hat (not in the wardrobe)."), "已穿上：和服。未處理：Hat（衣櫃裡沒有）。");
});

test("SCE's version/count title lines translate dynamically across releases, in both CN and TW", () => {
    assert.equal(cn().menu("- Slime Clothing Extension - v1.8.16"), "－ 史莱姆服装扩展 － v1.8.16");
    assert.equal(tw().menu("- Slime Clothing Extension - v1.9.0"), "－ 史萊姆服裝擴展 － v1.9.0");
    assert.equal(cn().menu("- Slime Clothing Extension: activities (53) -"), "－ 史莱姆服装扩展：动作（53）－");
    assert.equal(tw().menu("- Slime Clothing Extension: activities (60) -"), "－ 史萊姆服裝擴展：動作（60）－");
});

test("every SCE dictionary entry keeps its machine tokens identical between CN and TW", () => {
    const cnKeys = Object.keys(generated.modMenu.CN).filter((k) => /^SourceCharacter /.test(k));
    assert.ok(cnKeys.length >= 50, "activity sentence templates should be present");
    for (const key of cnKeys) {
        assert.equal(generated.modMenu.TW[key] !== undefined, true, `missing TW entry for: ${key}`);
    }
    const keys = Object.keys(generated.surfaces.CN.sce);
    assert.ok(keys.length >= 200, "SCE label dictionary should be present");
    for (const key of keys) {
        const zh = generated.surfaces.CN.sce[key], zt = generated.surfaces.TW.sce[key];
        assert.ok(zt, `missing TW entry for: ${key}`);
        assert.deepEqual(placeholders(zh), placeholders(key), `CN placeholders: ${key}`);
        assert.deepEqual(placeholders(zt), placeholders(key), `TW placeholders: ${key}`);
    }
    // SCE labels never leak into the global dictionary (that is how they overwrote LSCG's wording before).
    assert.equal(generated.modMenu.CN.Kimono, undefined);
    assert.equal(generated.modMenu.CN.Collar, "项圈");
    assert.equal(generated.modMenu.CN.Body, "身体");
});
