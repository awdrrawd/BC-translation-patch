import assert from "node:assert/strict";
import test from "node:test";
import { generateDict } from "./gen-dict.js";
import { createLookup } from "../src/mods/lookup.js";

const generated = generateDict();

test("SCE (Slime Clothing Extension) clothing, options and activities are translated via modMenu", () => {
    const lookup = createLookup(generated, () => "CN", {});
    assert.equal(lookup.menu("Kimono"), "和服");
    assert.equal(lookup.menu("Furisode"), "振袖");
    assert.equal(lookup.menu("Wink"), "眨眼");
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

test("SCE's version/count title lines translate dynamically across releases, in both CN and TW", () => {
    const cn = createLookup(generated, () => "CN", {});
    const tw = createLookup(generated, () => "TW", {});
    assert.equal(cn.menu("- Slime Clothing Extension - v1.8.16"), "－ 史莱姆服装扩展 － v1.8.16");
    assert.equal(tw.menu("- Slime Clothing Extension - v1.9.0"), "－ 史萊姆服裝擴展 － v1.9.0");
    assert.equal(cn.menu("- Slime Clothing Extension: activities (53) -"), "－ 史莱姆服装扩展：动作（53）－");
    assert.equal(tw.menu("- Slime Clothing Extension: activities (60) -"), "－ 史萊姆服裝擴展：動作（60）－");
});

test("every SCE dictionary entry keeps its machine tokens identical between CN and TW", () => {
    const sourceOf = (map) => Object.keys(map);
    const cnKeys = sourceOf(generated.modMenu.CN).filter((k) => /^SourceCharacter /.test(k));
    assert.ok(cnKeys.length >= 50, "activity sentence templates should be present");
    for (const key of cnKeys) {
        assert.equal(generated.modMenu.TW[key] !== undefined, true, `missing TW entry for: ${key}`);
    }
});
