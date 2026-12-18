import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { parseCsv, missingStrings, isOnlineCsv } from "./diff-upstream.js";
import { parseTxtPairs } from "./lib/parseTxt.js";
import { walk } from "./lib/fsutil.js";
import { generateDict } from "./gen-dict.js";
import { withTextKeys, textKeyRows, applyKeyOverrides } from "./lib/textKeys.js";

test("text CSV keys tolerate empty rows and trailing columns without treating assets as text", () => {
 assert.deepEqual(textKeyRows(parseCsv('ColorChangeDisabled,No permission,,\n\nMenuDress,Dress\nMenuDress,Change clothes,'), true),
  [["ColorChangeDisabled", "No permission"], ["MenuDress", "Change clothes"]]);
 assert.equal(textKeyRows([["Group", "Asset", "Description"]]), null);
});

test("R134 chat-room-menu and Appearance identifiers resolve in both languages", () => {
 const keys = JSON.parse(fs.readFileSync("translations/text-keys.json", "utf8"));
 const { paths } = generateDict();
 for (const base of ["Screens/Online/ChatRoom/Text_ChatRoom", "Screens/Character/Appearance/Text_Appearance"]) {
  const rows = keys[base].filter(([key]) => base.includes("Appearance") || key.startsWith("Menu"));
  assert.equal(rows.length, base.includes("Appearance") ? 33 : 22);
  for (const lang of ["CN", "TW"]) {
   const flat = paths[`${base}_${lang}.txt`];
   for (const [key] of rows) {
    const i = flat.indexOf(key);
    assert.ok(i >= 0 && /[\u3400-\u9fff]/.test(flat[i + 1]), `${lang} ${key}`);
   }
   if (base.includes("Appearance")) assert.match(flat[flat.indexOf("SelectSomeoneAppearance") + 1], /TargetCharacterName/);
  }
 }
 for (const lang of ["CN", "TW"]) {
  assert.deepEqual(paths[`Assets/Female3DCG_${lang}.txt`], paths[`Assets/Female3DCG/Female3DCG_${lang}.txt`]);
  assert.ok(paths[`Assets/LayerNames_${lang}.txt`].length > 0);
 }
});

test("MainHall trailing CSV fields and duplicate tips follow TextCache semantics", () => {
 assert.deepEqual(textKeyRows(parseCsv('Tip25,Old tip,\nTip25,New tip,\nExit,Leave,')), [["Tip25", "New tip"], ["Exit", "Leave"]]);
 assert.equal(textKeyRows([["Group", "Item", "Description"]]), null);
 const keys = JSON.parse(fs.readFileSync("translations/text-keys.json", "utf8"));
 const base = "Screens/Room/MainHall/Text_MainHall";
 const rows = keys[base];
 assert.ok(rows?.length);
 const { paths } = generateDict();
 for (const lang of ["CN", "TW"]) {
  const flat = paths[`${base}_${lang}.txt`];
  for (const [key] of rows) {
   const index = flat.indexOf(key);
   assert.ok(index >= 0 && /[\u3400-\u9fff]/.test(flat[index + 1]), `${lang}: ${key}`);
  }
  assert.match(flat[flat.indexOf("Tip25") + 1], /女[仆僕]/);
 }
});

test("R135 InformationSheet identifiers resolve in the generated CN and TW dictionaries", () => {
 const { paths } = generateDict();
 for (const lang of ["CN", "TW"]) {
  const flat = paths[`Screens/Character/InformationSheet/Text_InformationSheet_${lang}.txt`];
  // R133 TranslationString searches the flat array, including translated values.
  const translate = key => flat[flat.indexOf(key) + 1];
  for (const [key, english] of [["MemberNumber", "Member Number:"], ["SkillSelfBondage", "Self-bondage:"]]) {
   assert.ok(flat.includes(key), key);
   assert.equal(translate(key), translate(english));
   assert.match(translate(key), /[\u3400-\u9fff]/);
  }
  // R135 renders these with TextSubstitute({ $name }): a translation without `$name` silently drops the name.
  for (const [key, english] of [["TrialBy", "On trial by $name"], ["CollaredBy", "Collared by $name"], ["DatingWith", "Dating $name"],
   ["EngagedWith", "Engaged to $name"], ["MarriedWith", "Married to $name"]]) {
   assert.ok(flat.includes(key), key);
   assert.equal(translate(key), translate(english));
   assert.match(translate(key), /[\u3400-\u9fff]/);
   assert.ok(translate(key).includes("$name"), `${lang} ${key} must keep $name`);
  }
 }
});

test("text-keys.json English matches the R135 game CSV for every identifier that carries a placeholder", () => {
 const keys = JSON.parse(fs.readFileSync("translations/text-keys.json", "utf8"));
 const sheet = Object.fromEntries(keys["Screens/Character/InformationSheet/Text_InformationSheet"]);
 for (const key of ["TrialBy", "CollaredBy", "DatingWith", "EngagedWith", "MarriedWith"]) {
  assert.ok(sheet[key].endsWith(" $name"), `${key}: ${sheet[key]}`);
 }
 assert.equal(sheet.SkillModifierDuration, "Effect ends in $duration");
});

test("key overrides win over the English-keyed translation, only for identifiers present in that scope", () => {
 const rows = [["A", "In"], ["B", "Out"]];
 const pairs = withTextKeys([["In", "阴道"], ["Out", "露出"]], rows);
 assert.deepEqual(applyKeyOverrides(pairs, { A: { CN: "收入" }, Gone: { CN: "不應出現" } }, "CN", rows)
  .filter(([k]) => ["A", "B", "Gone"].includes(k)), [["A", "收入"], ["B", "露出"]]);
 assert.deepEqual(applyKeyOverrides(pairs, { A: { CN: "收入" } }, "TW", rows), pairs, "no TW value: unchanged");
 assert.equal(applyKeyOverrides(pairs, undefined, "CN", rows), pairs);
});

test("R135 CommandHelp is plain text (the <strong> now comes from the DOM), so the translation carries no literal tag", () => {
 const keys = JSON.parse(fs.readFileSync("translations/text-keys.json", "utf8"));
 assert.equal(Object.fromEntries(keys["Screens/Online/ChatRoom/Text_ChatRoom"]).CommandHelp, "Help: KeyWord");
 const { paths } = generateDict();
 for (const lang of ["CN", "TW"]) {
  const flat = paths[`Screens/Online/ChatRoom/Text_ChatRoom_${lang}.txt`];
  const translated = flat[flat.indexOf("CommandHelp") + 1];
  assert.match(translated, /[\u3400-\u9fff]/, lang);
  assert.ok(!/[<>]/.test(translated), `${lang} CommandHelp must not show literal tags: ${translated}`);
 }
});

test("R135 Sallet hat 'In' (back hair tucked in) is not the anatomical 'In' of the shared English dictionary", () => {
 const { paths } = generateDict();
 for (const lang of ["CN", "TW"]) {
  const flat = paths[`Assets/AssetStrings_${lang}.txt`];
  const translate = key => flat[flat.indexOf(key) + 1];
  assert.equal(translate("HatSalletOptionh0"), "收入");
  assert.equal(translate("HatSalletOptionh1"), "露出");
  assert.notEqual(translate("HatSalletOptionh0"), translate("In"), "the generic English `In` stays unchanged elsewhere");
 }
});

test("key conversion respects scopes, repeated English, and keyed coverage", () => {
 const rows = [["First", "Same"], ["Second", "Same"], ["Missing", "New text"]];
 const pairs = withTextKeys([["Same", "相同"]], rows);
 assert.deepEqual(missingStrings("Screens/Interface", rows, new Map(pairs), true), ["New text"]);
 assert.deepEqual(missingStrings("Screens/Interface", rows, new Map([["Same", "相同"]]), true), ["Same", "New text"]);
 assert.deepEqual(withTextKeys([["Same", "不同"]], [["First", "Same"]])[0], ["First", "不同"]);
});

test("CSV handles quoted commas, escaped quotes, CRLF and multiline fields", () => {
 assert.deepEqual(parseCsv('key,"Hello, ""world"""\r\nnext,"line 1\r\nline 2"\r\n'), [
  ["key", 'Hello, "world"'], ["next", "line 1\nline 2"],
 ]);
});
test("coverage reads asset descriptions and both dialog display columns", () => {
 assert.deepEqual(missingStrings("Assets/Female3DCG", [["Hat","InternalName","New hat"]], new Map()), ["New hat"]);
 assert.deepEqual(missingStrings("Assets/Female3DCG/Female3DCG", [["Hat","InternalName","New hat"]], new Map()), ["New hat"]);
 assert.deepEqual(missingStrings("Screens/Online/ChatRoom/Dialog_Online", [["0","1","Option","Result","Function()"]], new Map()), ["Option","Result"]);
 assert.deepEqual(missingStrings("Screens/Interface", [["A","Same"],["B","Same"],["C","Empty"]], new Map([["Empty",""]])), ["Same","Empty"]);
 assert.deepEqual(missingStrings("Screens/Interface", [["A","Same"]], new Map([["Same","相同"]])), []);
});
test("default scope includes online shared assets, excludes story and minigames", () => {
 for (const file of ["Assets/Female3DCG.csv", "Assets/AssetStrings.csv", "Assets/ColorGroups.csv", "Assets/LayerNames.csv", "Assets/Female3DCG/AssetStrings.csv", "Backgrounds/Backgrounds.csv", "Screens/Character/Wardrobe/Text_Wardrobe.csv", "Screens/Online/Game/OnlineGameDictionary.csv", "Screens/Room/Crafting/Text_Crafting.csv"]) assert.ok(isOnlineCsv(file), file);
 for (const file of ["Screens/Room/Private/Text_Private.csv", "Screens/Cutscene/Intro/Text_Intro.csv", "Screens/MiniGame/KinkyDungeon/Text_KinkyDungeon.csv"]) assert.ok(!isOnlineCsv(file), file);
});

test("decorative image markup is not prose, but labels and accessible images remain in coverage", () => {
 const icon = "<img src='Icons/FocusEnabledWarning.png' aria-hidden='true'>";
 assert.deepEqual(missingStrings("Screens/Online/ChatRoom/Text_ChatRoom", [
  ["Icon", icon], ["Label", icon + " Warning"], ["Accessible", '<img alt="Warning" src="warning.png">'],
 ], new Map()), [icon + " Warning", '<img alt="Warning" src="warning.png">']);
});

test("online supplements reach CN/TW paths and preserve queue and character placeholders", () => {
 const { paths } = generateDict();
 for (const lang of ["CN", "TW"]) {
  const translated = (base, source) => {
   const flat = paths[`${base}_${lang}.txt`];
   const index = flat?.findIndex((value, i) => i % 2 === 0 && value === source) ?? -1;
   assert.ok(index >= 0, `${base}: ${source}`);
   return flat[index + 1];
  };
  assert.match(translated("Screens/Character/Relog/Text_Relog", "Waiting in queue in position: QUEUE_POS"), /QUEUE_POS/);
  assert.equal(translated("Screens/Online/ChatRoom/Text_ChatRoom", "Back"), "返回");
  assert.match(translated("Screens/Character/Player/Dialog_Player", "(Boot Kinky Dungeon)"), /地城/);
  const source = "SourceCharacter shackles DestinationCharacter wrists behind TargetPronounPossessive back.";
  const target = translated("Assets/Female3DCG/AssetStrings", source);
  for (const token of ["SourceCharacter", "DestinationCharacter", "TargetPronounPossessive"]) assert.ok(target.includes(token));
 }
});
test("new translations preserve substitution tokens and reach both language bundles", () => {
 const { paths } = generateDict();
 const root = path.resolve("translations/cn-extra");
 const marker = /^### 2026-09：[^\n]*\n/m;
 const tokens = s => (s.match(/\{[^{}]+\}|\$[^$\s]+\$|\b(?:SourceCharacter|DestinationCharacterName|DestinationCharacter|TargetCharacter|(?:Source|Target)?Pronoun(?:Possessive|Subject|Object|Self)|ActivityAsset|ActivityGroup|FocusAssetGroup|AssetName|SourceName|SourceNumber|TargetName|TargetNumber|OptionOdds|ActionOdds|ActionRNG|ItemDesc|TIMEREMAINING|QUEUE_POS)\b|\\n/g) || []).sort();
 let count = 0;
 for (const file of walk(root, f=>f.endsWith(".txt"))) {
  const body = fs.readFileSync(file, "utf8").replace(/\r\n/g,"\n");
  const match = marker.exec(body);
  if (!match) continue;
  const part = body.slice(match.index+match[0].length);
  const lines = part.trimEnd().split("\n").filter(s=>!s.startsWith("###"));
  assert.equal(lines.length % 2, 0, file);
  const pairs = parseTxtPairs(part);
  assert.equal(new Set(pairs.map(([en])=>en)).size, pairs.length, "duplicate keys: " + file);
  const base = path.relative(root,file).split(path.sep).join("/").replace(/\.txt$/,"");
  for (const [en,zh] of pairs) {
   assert.ok(zh, en);
   assert.deepEqual(tokens(zh),tokens(en), en);
   for (const lang of ["CN","TW"]) {
    const flat = paths[base+"_"+lang+".txt"];
    assert.ok(flat, base+" "+lang);
    const index = flat.findIndex((s,i)=>i%2===0 && s===en);
    assert.ok(index>=0 && flat[index+1], base+": "+en);
   }
   count++;
  }
 }
 assert.ok(count >= 1503);
});
