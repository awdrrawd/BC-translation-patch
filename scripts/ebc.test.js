import test from "node:test";
import assert from "node:assert/strict";
import { generateDict } from "./gen-dict.js";
import { translateEbcMessage } from "../src/mods/ebcMessages.js";

const TAG = 'MISSING TEXT IN "Interface.csv": ';
const action = content => ({ Type: "Action", Content: content, Dictionary: [{ Tag: TAG, Text: "\u200C" }, { SourceCharacter: 1 }] });
const all = generateDict().surfaces;

test("EBC dictionaries keep every placeholder and never leak one", () => {
    for (const lang of ["CN", "TW"]) for (const scope of ["ebcActions", "ebcEmotes"]) {
        const dict = all[lang][scope];
        assert.ok(Object.keys(dict).length > 0);
        for (const [source, target] of Object.entries(dict)) {
            const tokens = [...source.matchAll(/%[A-Z_]+%/g)].map(m => m[0]);
            for (const token of tokens) assert.ok(target.includes(token), `${lang} ${source}: ${token}`);
            if (scope === "ebcActions") assert.ok(source.startsWith("%NAME% "), source);
        }
    }
});

test("every EBC line translates with arbitrary player IDs and keeps names as-is", () => {
    const fill = text => text.replace(/%NAME%/g, "Lucy").replace(/%OPP_NAME%/g, "莉柯莉絲").replace(/%ITEM%/g, "Cuffs").replace(/%MODE%/g, "Low").replace(/%MINUTES%/g, "5");
    for (const lang of ["CN", "TW"]) {
        for (const [source, target] of Object.entries(all[lang].ebcActions)) {
            const out = translateEbcMessage(action(fill(source)), all[lang], lang);
            assert.equal(out?.Content, fill(target), `${lang} ${source}`);
            assert.ok(!/%[A-Z_]+%/.test(out.Content), source);
        }
        for (const [source, target] of Object.entries(all[lang].ebcEmotes)) {
            const out = translateEbcMessage({ Type: "Emote", Content: fill(source), Dictionary: [] }, all[lang], lang);
            assert.equal(out?.Content, fill(target), `${lang} ${source}`);
        }
    }
});

test("EBC translation is local-only, scoped and exact", () => {
    const spank = action("Lucy gives 莉柯莉絲 a firm spank.");
    const copy = JSON.stringify(spank);
    assert.equal(translateEbcMessage(spank, all.TW, "TW").Content, "Lucy用力打了莉柯莉絲一下屁股。");
    assert.equal(JSON.stringify(spank), copy, "the incoming message is not mutated");
    assert.equal(translateEbcMessage(spank, all.TW, "EN"), undefined);
    assert.equal(translateEbcMessage(spank, undefined, "TW"), undefined);
    // Without EBC's poison tag an Action is some other source's message.
    assert.equal(translateEbcMessage({ Type: "Action", Content: "Lucy gives Bob a firm spank.", Dictionary: [] }, all.TW, "TW"), undefined);
    assert.equal(translateEbcMessage({ Type: "Action", Content: "Beep", Dictionary: [{ Tag: TAG, Text: "" }] }, all.TW, "TW"), undefined);
    // User-written text and near misses stay untouched.
    assert.equal(translateEbcMessage(action("Lucy gives Bob a firm spank. extra"), all.TW, "TW"), undefined);
    assert.equal(translateEbcMessage({ Type: "Chat", Content: "eeep~" }, all.TW, "TW"), undefined);
    assert.equal(translateEbcMessage({ Type: "Emote", Content: "dances around the room~" }, all.TW, "TW"), undefined);
    assert.equal(translateEbcMessage({ Type: "Emote", Content: "gently pats Emery on the head~ 🐾" }, all.TW, "TW").Content, "輕輕拍了拍Emery的頭~ 🐾");
});
