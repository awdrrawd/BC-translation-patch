import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parseHTML } from "linkedom";
import { generateDict } from "./gen-dict.js";
import { translateModText, allowPartialLists } from "../src/mods/modSurfaces.js";
import { setupModDomObserver, isEchsLoaded, isSynapseLoaded } from "../src/mods/modDom.js";
import { translateSynapseNotice, translateSynapseEmote, SYNAPSE_LIST_SEPARATORS } from "../src/mods/synapse.js";

const generated = generateDict();
const dictionaries = generated.surfaces;
const read = mod => JSON.parse(fs.readFileSync(new URL(`../translations/mods/${mod}/ui.json`, import.meta.url), "utf8"));
const placeholders = text => [...text.matchAll(/\{#?\w+\}/g)].map(match => match[0]).sort();

test("ECHS, Littlish and SYNAPSE dictionaries have unique keys, matching placeholders and a TW rendering", () => {
    for (const mod of ["echs", "littlish", "synapse"]) {
        const file = fs.readFileSync(new URL(`../translations/mods/${mod}/ui.json`, import.meta.url), "utf8");
        const keys = [...file.matchAll(/^  ("(?:[^"\\]|\\.)*"):/gm)].map(match => JSON.parse(match[1]));
        assert.equal(new Set(keys).size, keys.length, `${mod}: duplicate JSON keys`);
        for (const [source, target] of Object.entries(read(mod))) {
            assert.ok(source.trim() && target.trim(), source);
            assert.deepEqual(placeholders(target), placeholders(source), `${mod}: ${source}`);
            // A repeated name keeps only the last captured value ("99/99 notes collected").
            assert.equal(new Set(placeholders(source)).size, placeholders(source).length, `${mod}: repeated placeholder in ${source}`);
            assert.ok(dictionaries.TW[mod][source], `${mod}: no TW for ${source}`);
            assert.notEqual(dictionaries.CN[mod][source], source, `${mod}: untranslated ${source}`);
        }
    }
});

test("mod text lookup: exact, numeric templates, captured labels, list captures and drawn prefixes", () => {
    const cn = dictionaries.CN.echs, tw = dictionaries.TW.echs;
    assert.equal(translateModText("Hypnosis Enabled", cn), "启用催眠");
    assert.equal(translateModText("Hypnosis Enabled", tw), "啟用催眠");
    assert.equal(translateModText("  Hypnosis Enabled  ", cn), "  启用催眠  ");
    assert.equal(translateModText("Attempts before they must wait: 5", cn), "需要等待前的尝试次数：5");
    assert.equal(translateModText("Induction time: 2.5 seconds", cn), "引导时间：2.5 秒");
    // A number placeholder must not swallow text.
    assert.equal(translateModText("Induction time: many seconds", cn), undefined);
    // Captured values are translated when the dictionary knows them.
    assert.equal(translateModText("Toy mode: On", cn), "玩具模式：开");
    assert.equal(translateModText("Pulse colour: Pink", tw), "脈動顏色：粉色");
    assert.equal(translateModText("Allowed: poses and being held still; the clothing illusion.", cn), "已允许：姿势和保持静止；衣物幻象。");
    // Checkbox / disclosure marks stay in front of the label.
    assert.equal(translateModText("✓  Always ask me first", cn), "✓ 总是先询问我");
    assert.equal(translateModText("+  Body & pose", cn), "+ 身体与姿势");
    // The most specific template wins and unknown text is left alone.
    assert.equal(translateModText("Click Reset again within 5 seconds to erase all trust, experience and settings.", cn)?.startsWith("请在 5 秒内"), true);
    assert.equal(translateModText("Something the add-on never says", cn), undefined);
    assert.equal(translateModText("Hypnosis Enabled", undefined), undefined);
});

test("ECHS phrases that are typed into chat stay English so the add-on keeps recognising them", () => {
    const keys = new Set(Object.keys(read("echs")));
    for (const phrase of ["sink deeper", "wake up", "kiss me", "touch yourself", "you cannot touch yourself", "come back to me", "walk with me"]) {
        assert.ok(!keys.has(phrase), `${phrase} must not be translated`);
    }
});

function harness(extra = {}) {
    const { window } = parseHTML("<html><body></body></html>");
    let lang = "CN", poll;
    const work = new Map(); let id = 0;
    const cleanups = [];
    const env = {
        document: window.document, MutationObserver: window.MutationObserver,
        setInterval(fn) { poll = fn; return 1; }, clearInterval() { poll = null; },
        requestIdleCallback(fn) { work.set(++id, fn); return id; }, cancelIdleCallback(key) { work.delete(key); },
        requestAnimationFrame(fn) { work.set(++id, fn); return id; }, cancelAnimationFrame(key) { work.delete(key); },
        ...extra,
    };
    const flush = async () => {
        for (let i = 0; i < 10; i++) {
            await Promise.resolve();
            for (const [key, fn] of [...work]) { work.delete(key); fn({ didTimeout: true }); }
        }
        assert.equal(work.size, 0, "observer must settle, not loop on its translations");
    };
    // One animation frame: what the browser would run before its next paint.
    const frame = async () => {
        await Promise.resolve();
        const jobs = [...work];
        for (const [key, fn] of jobs) { work.delete(key); fn({ didTimeout: false, timeRemaining: () => 10 }); }
        return jobs.length;
    };
    return { window, env, flush, frame, pending: () => work.size, cleanups, setLang: value => { lang = value; }, getLang: () => lang, poll: () => poll() };
}

test("Littlish Club DOM translates only while its subscreen is open and leaves typed text and chat alone", async () => {
    let open = false;
    const h = harness({ LITTLISH_CLUB: { inModSubscreen: () => open } });
    const body = h.window.document.body;
    body.innerHTML = `<div id="TextAreaChatLog"><div>Rules</div></div>
        <div id="screen"><button>Save Changes</button><span>Rules</span>
        <input placeholder="Search rule" value="Save Changes"><textarea>Save Changes</textarea>
        <p id="rich"><b>Creator:</b> Zoi</p><p id="title">Notes &gt; #3</p>
        <div id="rule">Rules &gt; Force title</div></div>`;
    setupModDomObserver(dictionaries, h.getLang, fn => h.cleanups.push(fn), h.env);
    await h.flush();
    assert.equal(body.querySelector("#screen button").textContent, "Save Changes", "closed subscreen: untouched");
    open = true; h.poll(); await h.flush();
    assert.equal(body.querySelector("#screen button").textContent, "保存更改");
    assert.equal(body.querySelector("#screen span").textContent, "规则");
    assert.equal(body.querySelector("input").getAttribute("placeholder"), "搜索规则");
    assert.equal(body.querySelector("input").value, "Save Changes");
    assert.equal(body.querySelector("textarea").textContent, "Save Changes");
    assert.equal(body.querySelector("#TextAreaChatLog div").textContent, "Rules");
    assert.equal(body.querySelector("#rich").innerHTML, "<b>作者：</b>Zoi");
    assert.equal(body.querySelector("#title").textContent, "便签 > #3");
    assert.equal(body.querySelector("#rule").textContent, "规则 > 强制头衔");
    // BC code rewrites text after the screen is built (textContent = ...).
    body.querySelector("#screen button").textContent = "Add note"; await h.flush();
    assert.equal(body.querySelector("#screen button").textContent, "添加便签");
    h.setLang("TW");
    h.window.document.dispatchEvent(new h.window.Event("bctp-language-change")); await h.flush();
    assert.equal(body.querySelector("#screen button").textContent, "新增便籤");
    h.cleanups.forEach(fn => fn());
    assert.equal(body.querySelector("#screen button").textContent, "Add note");
    assert.equal(body.querySelector("#rich").innerHTML, "<b>Creator:</b> Zoi");
});

test("ECHS popup is translated, but only for the real ECHS add-on and without touching the chat box", async () => {
    const h = harness({ bcModSdk: { getModsInfo: () => [{ name: "SomethingElse" }] } });
    const body = h.window.document.body;
    body.innerHTML = `<div id="echs-popup"><button title="Close (the spiral button opens it again)">x</button>
        <button class="echs-pop-say" title="Ends any trance and releases every effect, at once. Always works.">Safeword — stop everything</button>
        <span>Nobody is under you right now.</span><span>Speaking to Rei. Click a line to type it with their name. ↺ gives something back.</span></div>
        <select id="HypnosisAddonScreenEffect"><option>Grey fade</option><option value="blank">Blank</option></select>
        <input id="InputChat" placeholder="Nobody is under you right now.">`;
    setupModDomObserver(dictionaries, h.getLang, fn => h.cleanups.push(fn), h.env);
    await h.flush();
    assert.equal(isEchsLoaded(h.env), false);
    assert.equal(body.querySelector("#echs-popup span").textContent, "Nobody is under you right now.");
    h.env.bcModSdk.getModsInfo = () => [{ name: "ECHS" }];
    h.poll(); await h.flush();
    const spans = body.querySelectorAll("#echs-popup span");
    assert.equal(spans[0].textContent, "目前没有人被你催眠。");
    assert.equal(spans[1].textContent, "正在对 Rei 说话。点击一行即可连同其名字一起输入。↺ 表示解除某项效果。");
    assert.equal(body.querySelector("#echs-popup button").getAttribute("title"), "关闭（可通过螺旋按钮再次打开）");
    assert.equal(body.querySelector(".echs-pop-say").textContent, "安全词——停止一切");
    const options = body.querySelectorAll("option");
    assert.equal(options[0].getAttribute("label"), "灰色渐隐");
    assert.equal(options[0].textContent, "Grey fade", "option text (and so its value) is untouched");
    assert.equal(options[1].getAttribute("value"), "blank");
    assert.equal(body.querySelector("#InputChat").getAttribute("placeholder"), "Nobody is under you right now.");
    h.cleanups.forEach(fn => fn());
    assert.equal(spans[0].textContent, "Nobody is under you right now.");
    assert.equal(options[0].getAttribute("label"), null);
});

test("ECHS popup descriptions and chip rows are translated; the /echs command line stays as typed", async () => {
    const h = harness({ bcModSdk: { getModsInfo: () => [{ name: "ECHS" }] } });
    const body = h.window.document.body;
    body.innerHTML = `<div id="echs-popup">` +
        `<button class="echs-pop-item"><div class="echs-pop-cmd">/echs agree</div><div class="echs-pop-desc">Accept a hypnosis attempt — cooperative, improves their roll. Under: stop resisting</div></button>` +
        `<div class="echs-pop-entry"><div class="echs-pop-desc">by Rei (#12345), 45/65 — reaches Entranced  ** HOLDING YOU NOW **</div>` +
        `<div class="echs-pop-buttons"><button class="echs-pop-chip" title="/echs triggers 1">details</button><button class="echs-pop-chip">forget</button></div></div>` +
        `<div class="echs-pop-desc">full strength, works once · you cannot move</div>` +
        `<div class="echs-pop-desc">Rei turned off Cannot Move</div>` +
        `<div class="echs-pop-buttons"><button class="echs-pop-chip">Wake</button><button class="echs-pop-chip">make grant</button></div></div>`;
    setupModDomObserver(dictionaries, h.getLang, fn => h.cleanups.push(fn), h.env);
    await h.flush();
    const cn = dictionaries.CN.echs;
    assert.equal(body.querySelector(".echs-pop-cmd").textContent, "/echs agree", "the command line is what COMMANDER needs");
    const descs = body.querySelectorAll(".echs-pop-desc");
    assert.ok(/[\u3400-\u9fff]/.test(descs[0].textContent), descs[0].textContent);
    assert.ok(descs[1].textContent.includes("Rei") && descs[1].textContent.includes(translateModText("Entranced", cn)), descs[1].textContent);
    assert.ok(/[\u3400-\u9fff]/.test(descs[2].textContent) && descs[2].textContent.endsWith("you cannot move"), "what a trigger does stays as spoken");
    assert.ok(descs[3].textContent.includes("Rei") && descs[3].textContent.includes(translateModText("Cannot Move", cn)), descs[3].textContent);
    const chips = [...body.querySelectorAll(".echs-pop-chip")];
    assert.deepEqual(chips.map(chip => chip.textContent), ["详情", "忘记", "醒来", "改为 grant"]);
    assert.equal(chips[0].getAttribute("title"), "/echs triggers 1");
    h.cleanups.forEach(fn => fn());
    assert.equal(chips[0].textContent, "details");
    assert.equal(descs[3].textContent, "Rei turned off Cannot Move");
});

test("SYNAPSE panels are translated only for the real add-on; typed text, inputs and the chat stay as written", async () => {
    const h = harness({ bcModSdk: { getModsInfo: () => [{ name: "SomethingElse" }] } });
    const body = h.window.document.body;
    body.innerHTML = `<div id="TextAreaChatLog"><div>Safeword (Ctrl+Alt+S)</div></div>
        <div id="synapse-hub"><h3>BEHAVIORAL COMPLIANCE UNIT</h3>
            <button title="Choose what the unit may do to you"></button>
            <div class="synapse-modal" id="synapse-guide"><dt>Willpower</dt><dd>Your resistance. 0–100, starts at 20.</dd></div>
            <span>Connection to Rei dissolved. They won't be told.</span>
            <span>3 min left</span><input id="member" placeholder="member number" value="Safeword"></div>
        <div id="other"><button>Safeword (Ctrl+Alt+S)</button></div>`;
    // Built with textContent (one text node, as in a browser): linkedom splits parsed text at "&amp;".
    body.querySelector("#synapse-hub button").textContent = "⚙ Limits & settings";
    setupModDomObserver(dictionaries, h.getLang, fn => h.cleanups.push(fn), h.env);
    await h.flush();
    assert.equal(isSynapseLoaded(h.env), false);
    assert.equal(body.querySelector("#synapse-hub h3").textContent, "BEHAVIORAL COMPLIANCE UNIT", "other add-ons only: untouched");
    h.env.bcModSdk.getModsInfo = () => [{ name: "SYNAPSE" }];
    h.poll(); await h.flush();
    assert.equal(isSynapseLoaded(h.env), true);
    assert.equal(body.querySelector("#synapse-hub h3").textContent, "行为合规单元");
    assert.equal(body.querySelector("#synapse-hub button").textContent, "⚙ 限制与设置");
    assert.equal(body.querySelector("#synapse-hub button").getAttribute("title"), "选择单元可以对你做什么");
    assert.equal(body.querySelector("dt").textContent, "意志力");
    assert.equal(body.querySelector("dd").textContent, "你的抵抗力。0–100，初始为 20。");
    const spans = body.querySelectorAll("#synapse-hub > span");
    assert.equal(spans[0].textContent, "与 Rei 的连接已解除。对方不会收到通知。", "player names are captured, not translated");
    assert.equal(spans[1].textContent, "剩余 3 分钟");
    assert.equal(body.querySelector("#member").getAttribute("placeholder"), "member number", "no entry: left as is");
    assert.equal(body.querySelector("#member").value, "Safeword", "typed values never change");
    assert.equal(body.querySelector("#TextAreaChatLog div").textContent, "Safeword (Ctrl+Alt+S)");
    assert.equal(body.querySelector("#other button").textContent, "Safeword (Ctrl+Alt+S)", "only SYNAPSE-owned panels are scanned");
    // Guide opens later (nested modal is covered by the hub root; a standalone one is found on the next poll).
    body.insertAdjacentHTML("beforeend", `<div class="synapse-modal" id="synapse-journal"><h3>JOURNAL</h3><p>Nothing yet. Spend some time in a chat room.</p></div>`);
    h.poll(); await h.flush();
    assert.equal(body.querySelector("#synapse-journal p").textContent, "暂无记录。请在聊天室里待一会儿。");
    h.setLang("TW");
    h.window.document.dispatchEvent(new h.window.Event("bctp-language-change")); await h.flush();
    assert.equal(body.querySelector("#synapse-hub h3").textContent, "行為合規單元");
    h.cleanups.forEach(fn => fn());
    assert.equal(body.querySelector("#synapse-hub h3").textContent, "BEHAVIORAL COMPLIANCE UNIT");
    assert.equal(body.querySelector("dt").textContent, "Willpower");
});

test("SYNAPSE hub re-renders are translated in the next frame (before paint) and never queue a second pass", async () => {
    const h = harness({ bcModSdk: { getModsInfo: () => [{ name: "SYNAPSE" }] } });
    const doc = h.window.document, body = doc.body;
    body.innerHTML = `<div id=\"synapse-hub\"><div class=\"tabs\"></div><div class=\"body\"></div></div>`;
    setupModDomObserver(dictionaries, h.getLang, fn => h.cleanups.push(fn), h.env);
    await h.flush();
    const rebuild = () => {
        const hub = doc.getElementById("synapse-hub");
        const tabs = hub.querySelector(".tabs"), content = hub.querySelector(".body");
        tabs.replaceChildren(); content.replaceChildren();
        const tab = doc.createElement("button"); tab.textContent = "Connections"; tabs.append(tab);
        const h4 = doc.createElement("h4"); h4.textContent = "JOURNAL";
        const row = doc.createElement("span"); row.textContent = "3 min left";
        const field = doc.createElement("input"); field.setAttribute("placeholder", "member number");
        content.append(h4, row, field);
    };
    for (let round = 0; round < 3; round++) {
        rebuild();
        // The browser's next step after the script that rebuilt the panel: exactly one frame job, no idle wait.
        assert.equal(await h.frame(), 1, "one frame job covers the whole rebuilt panel");
        const hub = doc.getElementById("synapse-hub");
        assert.equal(hub.querySelector("button").textContent, "连接");
        assert.equal(hub.querySelector("span").textContent, "剩余 3 分钟");
        assert.equal(hub.querySelector("h4").textContent, "日志");
        assert.equal(hub.querySelector("input").getAttribute("placeholder"), "member number");
        await Promise.resolve();
        assert.equal(h.pending(), 0, "our own writes must not schedule another pass");
    }
    h.cleanups.forEach(fn => fn());
});

test("SYNAPSE panels without an id or class (Intuition, Leash) and new top-level panels are found at once, not on the next poll", async () => {
    const h = harness({ bcModSdk: { getModsInfo: () => [{ name: "SYNAPSE" }] } });
    const doc = h.window.document, body = doc.body;
    setupModDomObserver(dictionaries, h.getLang, fn => h.cleanups.push(fn), h.env);
    await h.flush();
    const prompt = doc.createElement("div");
    prompt.setAttribute("style", "position: fixed; right: 16px; bottom: 16px; z-index: 99996; width: min(340px, calc(100vw - 32px))");
    const title = doc.createElement("div"); title.textContent = "Intuition"; prompt.append(title);
    const leash = doc.createElement("div");
    leash.setAttribute("style", "position:fixed;left:50%;bottom:12%;z-index:99999");
    const label = doc.createElement("div"); label.textContent = "BCU // LEASH"; leash.append(label);
    const stranger = doc.createElement("div");
    stranger.setAttribute("style", "position:fixed;z-index:5");
    const other = doc.createElement("div"); other.textContent = "Intuition"; stranger.append(other);
    body.append(prompt, leash, stranger);
    await h.frame(); // no h.poll(): the <body> observer found them
    assert.equal(title.textContent, translateModText("Intuition", dictionaries.CN.synapse));
    assert.equal(label.textContent, translateModText("BCU // LEASH", dictionaries.CN.synapse));
    assert.equal(other.textContent, "Intuition", "unrelated fixed elements are not SYNAPSE's");
    prompt.remove();
    await h.frame(); // closing a panel releases its observer
    title.textContent = "Intuition";
    await h.flush();
    assert.equal(title.textContent, "Intuition", "a closed panel is no longer watched");
    h.cleanups.forEach(fn => fn());
    assert.equal(label.textContent, "BCU // LEASH");
});

test("SYNAPSE chat notices keep their wrapper, are re-escaped and only translate known text", () => {
    const cn = dictionaries.CN.synapse, tw = dictionaries.TW.synapse;
    const notice = text => `<span style="color:#7fdcb4;font-family:monospace;white-space:pre-wrap">[BCI] ${text}</span>`;
    assert.equal(translateSynapseNotice(notice("Limits updated."), cn), notice("限制已更新。"));
    assert.equal(translateSynapseNotice(notice("Limits updated."), tw), notice("限制已更新。"));
    assert.equal(translateSynapseNotice(notice("Connection to Rei &amp; Co dissolved. They won&#39;t be told."), cn), notice("与 Rei &amp; Co 的连接已解除。对方不会收到通知。"));
    assert.equal(translateSynapseNotice(notice("Something SYNAPSE never says."), cn), undefined);
    assert.equal(translateSynapseNotice("<span>[BCI] Limits updated.</span> <b>x</b>", cn), undefined);
    assert.equal(translateSynapseNotice("Limits updated.", cn), undefined, "plain chat text is not a notice");
    assert.equal(translateSynapseNotice(notice("Limits updated."), undefined), undefined);
});

test("SYNAPSE composed text: marks, lists and whole guide paragraphs", () => {
    const map = allowPartialLists({ ...dictionaries.CN.synapse }, SYNAPSE_LIST_SEPARATORS);
    const cn = text => translateModText(text, map);
    assert.equal(cn("🔒 Break hold"), "🔒 挣脱控制");
    assert.equal(cn("🔒 Willpower · 5% risk"), "🔒 意志力 · 风险 5%");
    assert.equal(cn("Your trait: +1% attack in challenges; +1% defense in challenges."),
        "你的特质：挑战中攻击 +1%；挑战中防御 +1%。");
    assert.equal(cn("Integration 8 · In ≥ 50 · gen ≤ 5"), "融合度 8 · 影响力 ≥ 50 · 世代 ≤ 5");
    assert.equal(cn("Unit active. Integration 1."), "单元已启用。融合度 1。");
    assert.equal(cn("Standard Issue (Gray)"), "标准配发（灰）");
    assert.equal(cn("TS-07 Warden (standard)"), "TS-07 典狱长（标准）");
});


test("SYNAPSE journal counts, typed lines, multi-line notices and forced emotes", () => {
    const tw = allowPartialLists(dictionaries.TW.synapse, SYNAPSE_LIST_SEPARATORS);
    assert.match(translateModText("1 of 99 notes collected. Notes arrive every so often while you play; everyone's journal is different, so compare with others.", tw), /^已收集 1\/99 /);
    assert.equal(translateModText("FRAGMENT · 1/44", tw), "碎片 · 1/44");
    assert.equal(translateModText("“I am listening.”", tw), "“I am listening.”（我在聆聽。）", "the English to type stays");
    assert.equal(translateModText("Your new limits take effect: 2 items removed, 1 cyberlock opened.", tw), "你的新限制已生效：已移除 2 件道具，已開啟 1 個賽博鎖。");
    const list = translateSynapseNotice("<span style=\"a\">[BCI] Identified signals:\n  Rei (123) — 5m ago — signal faded</span>", tw);
    assert.match(list, /已識別的訊號：\n\s+Rei（123）— 5 分鐘前 — 訊號已淡去/);
    const sent = { Type: "Emote", Content: "bites their lip and goes quiet." };
    assert.equal(translateSynapseEmote(sent, dictionaries.TW.synapseEmotes).Content, "咬著嘴唇安靜了下來。");
    assert.equal(sent.Content, "bites their lip and goes quiet.");
    assert.equal(translateSynapseEmote({ ...sent, Type: "Chat" }, dictionaries.TW.synapseEmotes), undefined);
});
