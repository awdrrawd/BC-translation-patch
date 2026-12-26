import test from "node:test";
import assert from "node:assert/strict";
import { generateDict } from "./gen-dict.js";
import { translateSurface, translateCraftShare, SURFACES, setupSurfaceObserver } from "../src/mods/surfaces.js";
import { parseHTML } from "linkedom";

test("surface mutation batches scan each highest added subtree once, never the whole mutation target", t => {
    const { document } = parseHTML('<html><body><div id="layering"><div><legend>ArmMask</legend></div></div></body></html>');
    const root = document.getElementById("layering"), child = root.firstElementChild;
    let notify, scans = 0;
    const work = [], cleanups = [];
    const globals = { document,
        MutationObserver: class { constructor(fn) { notify = fn; } observe() {} disconnect() {} },
        requestIdleCallback: fn => { work.push(fn); return 1; }, cancelIdleCallback() {}, cancelAnimationFrame() {} };
    const previous = Object.fromEntries(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    Object.assign(globalThis, globals);
    t.after(() => { for (const [key, descriptor] of Object.entries(previous)) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key];
    } });
    setupSurfaceObserver(dictionaries, () => "TW", fn => cleanups.push(fn));
    const original = child.querySelectorAll.bind(child);
    t.mock.method(root, "querySelectorAll", () => assert.fail("a mutation target's subtree must not be scanned"));
    t.mock.method(child, "querySelectorAll", selector => { scans++; return original(selector); });
    notify(Array.from({ length: 100 }, () => ({ target: root, addedNodes: [child] })));
    assert.equal(scans, 1);
    while (work.length) work.shift()({ didTimeout: true });
    assert.equal(root.querySelector("legend").textContent, "手臂遮罩");
    cleanups.forEach(fn => fn());
});

const dictionaries = generateDict().surfaces;
const element = (text, tagName="SPAN") => ({tagName, childNodes:[{nodeType:3,data:text}]});
test("layering display labels translate while identifiers and numeric values remain untouched",()=>{
    const node=element("ArmMask","LEGEND");
    node.dataset={layeringGroup:"ArmMask"};
    translateSurface(node,"layering",dictionaries,"TW");
    assert.equal(node.childNodes[0].data,"手臂遮罩");
    assert.equal(node.dataset.layeringGroup,"ArmMask");
    for (const [source,expected] of [["Layer","圖層"],["Move","移動"],["Resize","縮放"],["Rotate","旋轉"]]) {
        const tab=element(source,"BUTTON");tab.id="layering-tab-"+source;
        translateSurface(tab,"layering",dictionaries,"TW");
        assert.equal(tab.childNodes[0].data,expected);
        assert.equal(tab.id,"layering-tab-"+source);
    }
});
test("search placeholder and share option label change without changing input values",()=>{
    const input={tagName:"INPUT",placeholder:"Filter items",value:"AV端子"};
    translateSurface(input,"search",dictionaries,"TW");
    assert.equal(input.placeholder,"搜尋道具");
    assert.equal(input.value,"AV端子");
    translateSurface(input,"search",dictionaries,"EN");
    assert.equal(input.placeholder,"Filter items");
    const option={tagName:"OPTION",label:"Share",value:"LSCGShare",selected:true};
    translateSurface(option,"craft",dictionaries,"CN");
    assert.equal(option.label,"分享");
    assert.equal(option.value,"LSCGShare");
    assert.equal(option.selected,true);
});
test("LSCG explanations translate on replacement; all functional vocabulary stays English",()=>{
    const labels=["Chaotic","Evolving","Slow","Quick","Tamperproof","Electrifying","Self-Tightening",
        "Subduing","Cursed","Magic","Net Gun","Soulbinding","Sedative","Aphrodisiac","Mind control","Antidote","_none_"];
    for(const label of labels){
        const node=element(label);
        translateSurface(node,"lscg",dictionaries,"TW");
        assert.equal(node.childNodes[0].data,label);
    }
    const descriptions=Object.keys(dictionaries.CN.lscg).filter(s=>s!=="LSCG Effects");
    assert.ok(descriptions.length);
    const tooltip=element(descriptions[0]);
    for(const source of descriptions){
        tooltip.childNodes[0].data=source;
        translateSurface(tooltip,"lscg",dictionaries,"TW");
        assert.equal(tooltip.childNodes[0].data,dictionaries.TW.lscg[source]);
    }
    assert.equal(SURFACES.find(([,scope])=>scope==="lscg")[0],
        "#lscg-effect-main-title, #lscg-effect-tooltip, #crafting-lscg-effects-menu-label > span");
});
test("share translation preserves user names, craft name, description and literal replacement characters",()=>{
    assert.equal(translateCraftShare("(LikoBot holds up her AV端子 to the room)","TW"),
        "(LikoBot 向房間裡的大家展示了自己的 AV端子)");
    const text="A$& holds up their AV$1 to the room: magic cursed <b>custom</b>\nSecond line";
    assert.equal(translateCraftShare(text,"CN"),
        "A$& 向房间里的大家展示了自己的 AV$1: magic cursed <b>custom</b>\nSecond line");
    assert.equal(translateCraftShare(text,"EN"),undefined);
    assert.equal(translateCraftShare("ordinary chat","TW"),undefined);
});

import { roomAdminText, isRoomTemplateName, translateRoomTemplateName } from "../src/mods/roomAdmin.js";
test("BCX room admin labels support CN/TW only on the room settings screen",()=>{
    assert.equal(roomAdminText("Create a theme room",dictionaries,"TW","ChatAdmin"),"建立主題房間");
    assert.equal(roomAdminText("    Save",dictionaries,"CN","ChatAdmin"),"    保存");
    assert.equal(roomAdminText("Load",dictionaries,"TW","ChatAdmin"),"載入");
    assert.equal(roomAdminText("Load",dictionaries,"TW","ChatRoom"),undefined);
    assert.equal(roomAdminText("Load",dictionaries,"EN","ChatAdmin"),undefined);
    assert.equal(roomAdminText("My own room description",dictionaries,"CN","ChatAdmin"),undefined);
    for(const [en,cn] of Object.entries(dictionaries.CN.roomAdmin)){
        assert.ok(cn);
        assert.ok(dictionaries.TW.roomAdmin[en]);
    }
});
test("room template names bypass menu translation, including names identical to buttons",()=>{
    for(const x of [294,749,1204,1659]){
        const args=["Load",x,734,325,"Black","Gray"];
        assert.ok(isRoomTemplateName("DrawTextFit",args,"ChatAdmin"));
        assert.equal(translateRoomTemplateName("DrawTextFit",args,dictionaries,"TW","ChatAdmin"),undefined);
        args[0]="- empty template slot -";
        assert.equal(translateRoomTemplateName("DrawTextFit",args,dictionaries,"CN","ChatAdmin"),"- 空模板栏位 -");
    }
});

test("LSCG quick access preserves toggle arrows, click handlers and state while translating labels",()=>{
    const click=()=>{};
    const button=element("▼ Key Necklace","BUTTON");
    button.onclick=click;
    button.value="NecklaceKey";
    button.dataset={typed:"0"};
    translateSurface(button,"quickAccess",dictionaries,"TW");
    assert.equal(button.childNodes[0].data,"▼ 鑰匙項鍊");
    button.childNodes[0].data="▶ Key Necklace";
    translateSurface(button,"quickAccess",dictionaries,"TW");
    assert.equal(button.childNodes[0].data,"▶ 鑰匙項鍊");
    translateSurface(button,"quickAccess",dictionaries,"EN");
    assert.equal(button.childNodes[0].data,"▶ Key Necklace");
    assert.equal(button.onclick,click);
    assert.equal(button.value,"NecklaceKey");
    assert.deepEqual(button.dataset,{typed:"0"});
    for(const [en,zh] of [["Tuck In","藏入衣內"],["Pull Out","拉出衣外"]]){
        button.childNodes[0].data=en;
        translateSurface(button,"quickAccess",dictionaries,"TW");
        assert.equal(button.childNodes[0].data,zh);
    }
    button.childNodes[0].data="▼ Custom mod item";
    translateSurface(button,"quickAccess",dictionaries,"TW");
    assert.equal(button.childNodes[0].data,"▼ Custom mod item");
    assert.equal(SURFACES.find(([,scope])=>scope==="quickAccess")[0],"#lscg-quick-access > button");
});


 test("LSCG necklace actions support CN/TW, self and other names, without broad matching", async()=>{
    const {translateNecklaceAction:t}=await import("../src/mods/necklaceActions.js");
    assert.equal(t("莉柯莉絲 tucks 火龙果's key necklace under her clothing. ","TW"),"莉柯莉絲 將火龙果的鑰匙項鍊藏入衣服內。 ");
    assert.equal(t("(Alice pulls Bob's key necklace out.)","CN"),"(Alice 将Bob的钥匙项链拉出衣服外。)");
    assert.equal(t("Alice tucks his own lock necklace under his clothing.","TW"),"Alice 將自己的鎖頭項鍊藏入衣服內。");
    assert.equal(t("Alice pulls O'Neil's lock necklace out.","TW"),"Alice 將O'Neil的鎖頭項鍊拉出衣服外。");
    assert.equal(t("Alice pulls Bob's key necklace out.","EN"),undefined);
    assert.equal(t("I said Alice pulls Bob's key necklace out. Really?","TW"),undefined);
 });


test("LSCG substituted messages cover every added template and blank departure targets", async()=>{
 const {translateLscgMessage:t}=await import("../src/mods/lscgMessages.js");
 const all=generateDict().surfaces;
 for(const lang of ["CN","TW"]) {
  const dict=all[lang].lscgMessages;
  for(const source of Object.keys(dict)) {
   const input=source.replace(/%NAME%/g,()=>"Gaia$&").replace(/%OPP_NAME_POSSESSIVE%/g,"O'Neil's").replace(/%OPP_NAME%/g,"火龙果").replace(/%OPP_POSSESSIVE%/g,"her").replace(/%OPP_INTENSIVE%/g,"her");
   const result=t(input,dict,lang);
   assert.ok(result?.includes("Gaia$&"),source);
   assert.ok(!/%[A-Z_]+%/.test(result),source);
  }
 }
 assert.equal(t("Gaia leads  out of the room by the hand.",all.TW.lscgMessages),"Gaia 拉著對方的手離開了房間。");
 assert.equal(t("Gaia leads  out of the room by the hand.",all.CN.lscgMessages,"CN"),"Gaia 拉着对方的手离开了房间。");
 assert.equal(t("Gaia leads Bob out of the room by the hand. extra",all.TW.lscgMessages),undefined);
 assert.equal(t("Gaia leads Bob out of the room by the hand.",all.TW.lscgMessages,"EN"),undefined);
});
import { setupDomObserver } from "../src/mods/domObserver.js";

test("BCAR+ action messages translate from their own dictionary, apart from lscgMessages", async()=>{
 const {translateLscgMessage:t}=await import("../src/mods/lscgMessages.js");
 const {translateNecklaceAction}=await import("../src/mods/necklaceActions.js");
 const all=generateDict().surfaces;
 // Player IDs are runtime values: never hardcode them. Use arbitrary IDs, including a simplified-Chinese one
 // to prove captured names are inserted as-is and never pass through OpenCC.
 const self="Alice", other="爱丽丝";
 // BCAR+ only has three gender presets, so these are the only pronoun sets that can ever reach the chat.
 const sets={her:{PRONOUN:"she",INTENSIVE:"her"},his:{PRONOUN:"he",INTENSIVE:"him"},their:{PRONOUN:"they",INTENSIVE:"them"}};
 const fill=(text,pronoun="her")=>text.replace(/%NAME%/g,self).replace(/%OPP_NAME%/g,other).replace(/%POSSESSIVE%/g,pronoun)
  .replace(/%PRONOUN%/g,sets[pronoun].PRONOUN).replace(/%INTENSIVE%/g,sets[pronoun].INTENSIVE).replace(/%ITEM%/g,"Long Chain");
 const sourceTokens=new Set(["%NAME%","%OPP_NAME%","%POSSESSIVE%","%PRONOUN%","%INTENSIVE%","%ITEM%"]);
 const cnDict=all.CN.bcarActions;
 assert.ok(Object.keys(cnDict).length,"BCAR+ dictionary should be present");
 for(const lang of ["CN","TW"]) {
  const dict=all[lang].bcarActions;
  assert.deepEqual(Object.keys(dict),Object.keys(cnDict));
  for(const [source,target] of Object.entries(dict)) {
   // Dictionaries must stay template-only: no filled-in player IDs, no pronouns hardcoded into the translation.
   assert.ok(/%NAME%/.test(source)&&/%NAME%/.test(target),source);
   const srcTokens=source.match(/%[A-Z_]+%/g), dstTokens=target.match(/%[A-Z_]+%/g)??[];
   assert.ok(srcTokens.every(token=>sourceTokens.has(token)),`unexpected placeholder: ${source}`);
   assert.ok(dstTokens.every(token=>srcTokens.includes(token)),`target uses a placeholder the source lacks: ${source}`);
   assert.ok(!dstTokens.some(token=>["%POSSESSIVE%","%PRONOUN%","%INTENSIVE%"].includes(token)),`gendered pronouns are match-only: ${source}`);
   assert.equal(all[lang].lscgMessages[source],undefined,source);
   assert.ok(/[\u4e00-\u9fff]/.test(target),`untranslated: ${source}`);
  }
  for(const source of Object.keys(dict)) {
   for(const pronoun of Object.keys(sets)) {
    const english=fill(source,pronoun);
    // Round trip through the first matching rule: also catches a template shadowed by an earlier, looser one.
    const result=t(english,dict,lang);
    assert.equal(result,fill(dict[source],pronoun),`${lang}: ${source} (${pronoun})`);
    assert.ok(result.includes(self)&&(!/%OPP_NAME%/.test(source)||result.includes(other)||!/%OPP_NAME%/.test(dict[source])),source);
    assert.ok(!/%[A-Z_]+%/.test(result),source);
    // The enclosing Action parentheses and surrounding whitespace survive.
    assert.equal(t(`(${english})`,dict,lang),`(${result})`,source);
    // Nothing that is checked before bcarActions may swallow a BCAR+ line.
    assert.equal(t(english,all[lang].lscgMessages,lang),undefined,`lscgMessages shadows: ${source}`);
    assert.equal(translateNecklaceAction(english,lang),undefined,`necklaceActions shadows: ${source}`);
    assert.equal(translateCraftShare(english,lang),undefined,`craft share shadows: ${source}`);
   }
   assert.ok(cnDict[source],source);
  }
 }
 assert.equal(t(fill("%NAME%'s ear twitches with delight as %OPP_NAME% licks %POSSESSIVE% ear."),all.TW.bcarActions,"EN"),undefined);
 // Real chat lines (wrapped in the Action parentheses): any player ID works, names are inserted as-is.
 for(const other of ["HimeKamiHane","莉柯莉絲"]) {
  assert.equal(t(`(Lucy twitches her ears in delight as ${other} smooths out tangles in her hair.)`,all.TW.bcarActions,"TW"),`(${other}理順著Lucy頭髮上的纏結，Lucy開心地抖動著耳朵。)`);
  assert.equal(t(`(Lucy leans into ${other}'s hand, enjoying the gentle petting on her head.)`,all.TW.bcarActions,"TW"),`(Lucy朝${other}的手靠了過去，享受著頭頂被輕柔撫摸的感覺。)`);
  // %INTENSIVE% is the touched player's own pronoun ("pets them"), so the translation names both players instead.
  assert.equal(t(`(火龙果's ears flop adorably as ${other} pets them.)`,all.CN.bcarActions,"CN"),`(${other}摸着火龙果，火龙果的耳朵可爱地垂了下来。)`);
  assert.equal(t(`(火龍果's ears flop adorably as ${other} pets him.)`,all.TW.bcarActions,"TW"),`(${other}摸著火龍果，火龍果的耳朵可愛地垂了下來。)`);
 }
 assert.equal(t("(Lucy leans into 莉柯莉絲's hand, enjoying the gentle petting on her head.)",all.CN.bcarActions,"CN"),"(Lucy朝莉柯莉絲的手靠了过去，享受着头顶被轻柔抚摸的感觉。)");
 // Fixed notices; the item description is a runtime value that stays as written.
 assert.equal(t("(Lucy tried to fly while she is held down by a Chain Collar.)",all.TW.bcarActions,"TW"),"(Lucy試圖飛行，卻被Chain Collar束縛著無法離地。)");
 assert.equal(t("(Lucy was stopped from leaving by her own orgasm.)",all.CN.bcarActions,"CN"),"(Lucy因自己的高潮而没能离开。)");
 assert.equal(t("(Lucy flutters their wings.)",all.TW.bcarActions,"TW"),"(Lucy輕輕撲扇著翅膀。)");
});

test("LSCG DomSettingsHost and outfit overlays translate before paint; non-display text stays intact", t => {
    const { document } = parseHTML(`<html><body>
        <section id="lscg-test-settings"><div><span>Label</span></div><script>Label</script><textarea>Label</textarea><dfn>Label</dfn></section>
        <div id="lscg-outfit-chrome" class="lscg-overlay lscg-screen lscg-kit"><span>Label</span></div>
        <div id="lscg-apply-outfit" class="lscg-overlay"><div class="lscg-apply" role="dialog" aria-label="Label"><span>Label</span><select><optgroup label="Label"><option>Label</option></optgroup></select></div></div>
        <aside>Label</aside>
    </body></html>`);
    const callbacks = [], frames = [], idle = [], cleanups = [];
    const globals = { document, NodeFilter: { SHOW_TEXT: 4 },
        MutationObserver: class { constructor(fn) { callbacks.push(fn); } observe() {} disconnect() {} },
        requestAnimationFrame: fn => { frames.push(fn); return frames.length; },
        cancelAnimationFrame() {},
        requestIdleCallback: fn => { idle.push(fn); return idle.length; }, cancelIdleCallback() {},
        setTimeout: () => 1, clearTimeout() {} };
    const previous = Object.fromEntries(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    Object.assign(globalThis, globals);
    t.after(() => {
        cleanups.forEach(fn => fn());
        for (const [key, descriptor] of Object.entries(previous)) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key];
        }
    });
    let active = true;
    setupDomObserver(text => active && text === "Label" ? "Translated" : undefined, undefined, fn => cleanups.push(fn));
    assert.equal(frames.length, 1, "settings roots are scheduled for the next animation frame");
    assert.equal(idle.length, 0, "settings translation must not wait for requestIdleCallback");
    const flushFrame = () => { while (frames.length) frames.shift()(); };
    flushFrame();

    const root = document.querySelector("section"), span = root.querySelector("span");
    const chrome = document.querySelector("#lscg-outfit-chrome");
    const dialog = document.querySelector("#lscg-apply-outfit");
    assert.equal(span.textContent, "Translated");
    assert.equal(chrome.textContent, "Translated", "DomSettingsHost roots are found by .lscg-screen");
    const applyRoot = dialog.querySelector(".lscg-apply");
    assert.equal(applyRoot.querySelector("span").textContent, "Translated", "the standalone apply-outfit overlay is included");
    assert.equal(applyRoot.getAttribute("aria-label"), "Translated");
    assert.equal(applyRoot.querySelector("optgroup").getAttribute("label"), "Translated", "native optgroup label attributes are translated");
    assert.equal(applyRoot.querySelector("option").textContent, "Translated");
    for (const tag of ["script", "textarea", "dfn"]) assert.equal(root.querySelector(tag).textContent, "Label");
    assert.equal(document.querySelector("aside").textContent, "Label");

    const notify = callbacks[1];
    let scans = 0;
    const query = root.querySelectorAll.bind(root);
    t.mock.method(root, "querySelectorAll", selector => { scans++; return query(selector); });
    span.firstChild.data = "Label";
    notify([{ type: "characterData", target: span.firstChild }]);
    assert.equal(frames.length, 1);
    flushFrame();
    assert.equal(span.textContent, "Translated");
    span.setAttribute("title", "Label");
    notify([{ type: "attributes", target: span }]);
    flushFrame();
    assert.equal(span.getAttribute("title"), "Translated");
    const optionGroup = dialog.querySelector("optgroup");
    optionGroup.setAttribute("label", "Label");
    notify([{ type: "attributes", target: optionGroup }]);
    flushFrame();
    assert.equal(optionGroup.getAttribute("label"), "Translated", "label attribute mutations are observed");
    const child = document.createElement("button");
    child.textContent = "Label";
    span.parentElement.append(child);
    notify([{ type: "childList", target: span.parentElement, addedNodes: [child] }]);
    flushFrame();
    assert.equal(child.textContent, "Translated");
    child.textContent = "Label";
    notify([{ type: "childList", target: child, addedNodes: [child.firstChild] }]);
    flushFrame();
    assert.equal(child.textContent, "Translated");
    assert.equal(scans, 0, "descendant edits must not rescan the settings root");
    active = false;
    document.dispatchEvent(new document.defaultView.Event("bctp-language-change"));
    flushFrame();
    assert.equal(span.textContent, "Label");
    assert.equal(span.getAttribute("title"), "Label");
    assert.equal(dialog.querySelector(".lscg-apply").getAttribute("aria-label"), "Label");
    assert.equal(optionGroup.getAttribute("label"), "Label");
    assert.equal(child.textContent, "Label");
});

test("dialog item buttons are found by class: BC auto-generates their ids (ax8), so dialog-inventory no longer exists", t => {
    // Real markup of an SCE item in the item dialog (id \"ax8\" is generated; the asset name lives in `name`).
    const { document } = parseHTML(`<html><body>
        <button id="ax8" name="SlimeGohei" type="button" class="blank-button button button-styling HideOnPopup dialog-grid-button">
            <div id="ax8-tooltip" role="tooltip"><span>Status:</span><ul><li id="ax8-icon-li-SCE" class="button-icon-tooltip-li">Slime Clothing Extension</li></ul></div>
            <span id="ax8-label" class="button-label button-label-bottom">Gohei</span>
        </button>
        <span id="other-label" class="button-label">Gohei</span>
    </body></html>`);
    const idle = [], cleanups = [];
    const globals = { document, NodeFilter: { SHOW_TEXT: 4 },
        MutationObserver: class { constructor() {} observe() {} disconnect() {} },
        requestAnimationFrame: () => 1, cancelAnimationFrame() {},
        requestIdleCallback: fn => { idle.push(fn); return idle.length; }, cancelIdleCallback() {},
        setTimeout: () => 1, clearTimeout() {} };
    const previous = Object.fromEntries(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    Object.assign(globalThis, globals);
    t.after(() => {
        cleanups.forEach(fn => fn());
        for (const [key, descriptor] of Object.entries(previous)) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key];
        }
    });
    const map = { Gohei: "御币", "Slime Clothing Extension": "史莱姆服装扩展" };
    setupDomObserver(text => map[text], undefined, fn => cleanups.push(fn));
    while (idle.length) idle.shift()({ didTimeout: true, timeRemaining: () => 0 });
    assert.equal(document.querySelector("#ax8-label").textContent, "御币");
    assert.equal(document.querySelector("#ax8-icon-li-SCE").textContent, "史莱姆服装扩展");
    assert.equal(document.querySelector("#other-label").textContent, "Gohei", "labels outside the item grid stay untouched");
});

test("Crafting item and lock grids take their names from the game's asset descriptions", t => {
    const { document } = parseHTML(`<html><body>
        <div class="crafting-grid">
            <button name="BallGag" data-group="ItemMouth"><span id="a" class="button-label">Ball Gag</span></button>
            <button name="ModGag" data-group="ItemMouth"><span id="b" class="button-label">Mod Gag</span></button>
        </div>
        <span id="c" class="button-label">Ball Gag</span>
    </body></html>`);
    const idle = [], cleanups = [];
    const assets = { BallGag: { Description: "口球" }, ModGag: { Description: "Mod Gag" } };
    const globals = { document, NodeFilter: { SHOW_TEXT: 4 }, AssetGet: (family, group, name) => assets[name],
        MutationObserver: class { constructor() {} observe() {} disconnect() {} },
        requestAnimationFrame: () => 1, cancelAnimationFrame() {},
        requestIdleCallback: fn => { idle.push(fn); return idle.length; }, cancelIdleCallback() {},
        setTimeout: () => 1, clearTimeout() {} };
    const previous = Object.fromEntries(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    Object.assign(globalThis, globals);
    t.after(() => {
        cleanups.forEach(fn => fn());
        for (const [key, descriptor] of Object.entries(previous)) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key];
        }
    });
    const drain = () => { while (idle.length) idle.shift()({ didTimeout: true, timeRemaining: () => 0 }); };
    setupDomObserver(text => ({ "Mod Gag": "模组口塞" })[text], undefined, fn => cleanups.push(fn));
    drain();
    assert.equal(document.querySelector("#a").textContent, "口球");
    assert.equal(document.querySelector("#b").textContent, "模组口塞");
    assert.equal(document.querySelector("#c").textContent, "Ball Gag");
    assets.BallGag.Description = "Ball Gag"; // language switched back to English
    document.dispatchEvent(new document.defaultView.Event("bctp-language-change"));
    drain();
    assert.equal(document.querySelector("#a").textContent, "Ball Gag");
});

test("layer names use the game's LayerNames table and only the Private row of a craft tooltip is translated", t => {
    const { document } = parseHTML(`<html><body>
        <div id="layering-layer-outer-grid"><label class="layering-pair-text">Bin\u00ADder</label></div>
        <ul class="button-tooltip-craft"><li id="p">私有：<q>False</q></li><li id="d">描述：<q>False</q></li></ul>
    </body></html>`);
    const globals = { Layering: { Asset: { DynamicGroupName: "ItemArms", Name: "LeatherArmbinder", Description: "皮革單手套" } },
        TranslationLanguage: "TW",
        TextGetInScope: (path, key) => key === "ItemArmsLeatherArmbinderBinder" ? "束縛" : `MISSING TEXT IN "LayerNames.csv": ${key}`,
        InterfaceTextGet: () => "私有：CraftPrivate" };
    const previous = Object.fromEntries(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    Object.assign(globalThis, globals);
    t.after(() => {
        for (const [key, descriptor] of Object.entries(previous)) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key];
        }
    });
    const dictionaries = { TW: { craft: { False: "否" } } };
    const layer = document.querySelector("label");
    translateSurface(layer, "layering", dictionaries, "TW");
    assert.equal(layer.textContent, "束縛");
    for (const li of document.querySelectorAll("li")) translateSurface(li, "craftPrivate", dictionaries, "TW");
    assert.equal(document.querySelector("#p q").textContent, "否");
    assert.equal(document.querySelector("#d q").textContent, "False", "player-written text stays verbatim");
});
