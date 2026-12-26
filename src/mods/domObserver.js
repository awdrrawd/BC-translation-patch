import { createFrameBatchProcessor, createIdleBatchProcessor } from "./idleBatch.js";

import { translateValue, updateDisplay } from "./displayText.js";

// Inventory text is processed in idle batches; dfn waits until BC has read its lookup key.
const NON_DISPLAY = "style, script, noscript, textarea, dfn";

// Preserve markup and leave dfn lookup keys untouched until BC has read them.
function translateTextNodes(root, translate) {
    if (!root.isConnected) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
        const node = walker.currentNode;
        if (!node.data.trim() || node.parentElement?.closest(NON_DISPLAY)) continue;
        translateValue(node, "data", translate);
    }
}

/**
 * 製作畫面的道具／鎖格子：按鈕帶有 name + data-group，直接取遊戲（已翻譯的）資產描述，
 * 不用英文反查（避免撞名），晚載入或切換語言時也能更新已畫好的格子。
 * 模組自訂道具的描述仍是英文時才查字庫。
 */
function translateCraftingLabel(label, translate) {
    const button = label.closest(".crafting-grid button[name][data-group]");
    if (!button || !label.matches(".button-label")) return false;
    const asset = globalThis.AssetGet?.("Female3DCG", button.getAttribute("data-group"), button.getAttribute("name"));
    if (!asset?.Description) return false;
    updateDisplay(label, "textContent", () => label.textContent, value => { label.textContent = value; },
        () => translate(asset.Description) || asset.Description);
    return true;
}

/** @param {(s: string) => (string | undefined)} translate */
// <dfn> = 製作屬性名。BC 會先讀其 textContent 組 Description<n> key 並附上描述，
// 所以延遲翻譯：等 BC 讀完英文名之後，再把顯示的名字翻成中文（key 已用英文組好，不受影響）。
function setupDfnObserver(translate, addCleanup) {
    let disposed = false, frame;
    const timers = new Set();
    addCleanup(() => {
        disposed = true;
        cancelAnimationFrame(frame);
        for (const timer of timers) clearTimeout(timer);
    });
    const handleDfns = (dfns) => {
        const timer = setTimeout(() => {
            timers.delete(timer);
            if (disposed) return;
            for (const d of dfns) {
                if (!d.isConnected) continue;
                translateValue(d, "textContent", translate);
            }
        }, 300);
        timers.add(timer);
    };
    const obs = new MutationObserver((muts) => {
        for (const m of muts) {
            m.addedNodes.forEach((node) => {
                if (!node || node.nodeType !== 1) return;
                const el = /** @type {Element} */ (node);
                const dfns = [];
                if (el.tagName === "DFN") dfns.push(el);
                el.querySelectorAll?.("dfn").forEach((d) => dfns.push(d));
                if (dfns.length) handleDfns(dfns);
            });
        }
    });
    addCleanup(() => obs.disconnect());
    const start = () => {
        if (disposed) return;
        if (!document.body) { frame = requestAnimationFrame(start); return; }
        obs.observe(document.body, { childList: true, subtree: true });
        // 補掃：我們可能晚於既有 dfn 出現（Electron 載入較晚），observer 只收未來的 addedNodes。
        const existing = document.body.querySelectorAll("dfn");
        if (existing.length) handleDfns([...existing]);
    };
    const refresh = () => {
        if (document.body) handleDfns([...document.body.querySelectorAll("dfn")]);
    };
    document.addEventListener("bctp-language-change", refresh);
    addCleanup(() => document.removeEventListener("bctp-language-change", refresh));
    start();
}

// LSCG settings use frame-priority scheduling below; general inventory text stays idle-batched.
const ATTRIBUTES = ['title', 'aria-label', 'placeholder', 'label', 'alt'];
const ATTRIBUTE_SELECTOR = ATTRIBUTES.map(attribute => `[${attribute}]`).join(', ');

// Read/write real HTML attributes instead of reflected DOM properties (el.ariaLabel, el.label ...).
// Reflected properties are not implemented everywhere (e.g. linkedom, older browsers), which made
// aria-label silently untranslated. A cached per-element/attribute view keeps translateValue's
// "remember the original text" behaviour stable across calls.
const attributeViews = new WeakMap();
function attributeView(el, attribute) {
    let views = attributeViews.get(el);
    if (!views) attributeViews.set(el, views = {});
    return views[attribute] ??= {
        get value() { return el.getAttribute(attribute) ?? ""; },
        set value(next) { el.setAttribute(attribute, next); },
    };
}
function translateAttributes(el, translate) {
    for (const attribute of ATTRIBUTES) {
        if (el.hasAttribute(attribute)) translateValue(attributeView(el, attribute), "value", translate);
    }
}
function setupLscgSettingsObserver(translate, addCleanup) {
    let disposed = false, frame;
    // DomSettingsHost marks every settings root with .lscg-screen. Prefer that
    // contract over IDs ending in "-settings": LSCG 0.9.18 also mounts
    // lscg-outfit-chrome, whose ID does not have that suffix. The outfit dialog
    // is a standalone DomOverlayHost whose visible panel is marked .lscg-apply.
    const selector = [
        '.lscg-screen',
        '.lscg-apply',
        '[id^="lscg-"][id$="-settings"]',
        '#lscg-outfit-edit',
        '#lscg-outfits',
    ].join(', ');
    // Settings are small, user-facing surfaces. Translate in rAF (before paint),
    // not requestIdleCallback (which permits a visible English frame).
    const processor = createFrameBatchProcessor(root => {
        if (!root.isConnected) return;
        translateTextNodes(root, translate);
        // Labels/tooltips belong to the settings UI. Never translate input values.
        // Only elements that actually carry one of these reflected label attributes are queued.
        for (const el of root.querySelectorAll(ATTRIBUTE_SELECTOR)) translateAttributes(el, translate);
        translateAttributes(root, translate);
    });
    addCleanup(() => { disposed = true; processor.dispose(); cancelAnimationFrame(frame); });
    const collect = node => {
        if (!node || node.nodeType !== 1) return;
        const el = /** @type {Element} */ (node);
        if (el.closest(selector)) processor.push(el);
        else el.querySelectorAll(selector).forEach(root => processor.push(root));
    };
    // Only look at what changed. Scanning m.target's whole subtree (e.g. the chat log, or <body>) on every mutation
    // is what made busy rooms stutter; new roots always arrive through addedNodes.
    const obs = new MutationObserver(muts => {
        for (const m of muts) {
            if (m.type !== "childList") {
                const el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
                if (el?.closest(selector)) processor.push(el);
                continue;
            }
            for (const node of m.addedNodes) {
                if (node.nodeType === 3) {
                    if (node.parentElement?.closest(selector)) processor.push(node.parentElement);
                } else collect(node);
            }
        }
    });
    addCleanup(() => obs.disconnect());
    const start = () => {
        if (disposed) return;
        if (!document.body) { frame = requestAnimationFrame(start); return; }
        obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
        collect(document.body);
    };
    const refresh = () => collect(document.body);
    document.addEventListener('bctp-language-change', refresh);
    addCleanup(() => document.removeEventListener('bctp-language-change', refresh));
    start();
}

export function setupDomObserver(translate, translateDfn, addCleanup, translateLscg = translate) {
    setupDfnObserver(translateDfn || translate, addCleanup);
    setupLscgSettingsObserver(translateLscg || translate, addCleanup);
    let disposed = false, frame;
    addCleanup(() => { disposed = true; cancelAnimationFrame(frame); });

    // 只翻道具名(dialog-inventory)與快捷鍵。動作選單改由 ActivityDictionaryText hook 處理，
    // 不再用寬鬆的 [id^="dialog-"]（會誤傷製作/詛咒等 BC 會讀回 textContent 的 UI）。
    // 新版 BC 的 ElementButton 會自動產生 id（如 "ax8"、"ax8-label"），道具名在 .dialog-grid-button 內的
    // .button-label、圖示提示在 .button-icon-tooltip-li，舊的 dialog-inventory id 已不存在，所以改認 class。
    const SEL = '[id^="dialog-inventory"], .dialog-grid-button .button-label, .dialog-grid-button .button-icon-tooltip-li, [id^="key-name-"], .keybind-name, .keybind-action, .crafting-grid .button-label, .crafting-grid .button-icon-tooltip-li';
    const match = (el) => el.matches?.(SEL);

    const processor = createIdleBatchProcessor((el) => {
        if (!translateCraftingLabel(el, translate)) translateTextNodes(el, translate);
    });
    addCleanup(() => processor.dispose());

    const handle = (node) => {
        if (!node || node.nodeType !== 1) return;
        const el = /** @type {Element} */ (node);
        // 這裡只做便宜的比對/收集，真正的 TreeWalker 翻譯工作交給 processor 延後分批處理，
        // 讓道具選單重繪能先完成繪製，不被翻譯工作卡在同一個畫面更新裡。
        if (match(el)) processor.push(el);
        el.querySelectorAll?.(SEL).forEach((b) => processor.push(b));
    };
    const obs = new MutationObserver((muts) => {
        for (const m of muts) m.addedNodes.forEach(handle);
    });
    addCleanup(() => obs.disconnect());
    const start = () => {
        if (disposed) return;
        if (!document.body) { frame = requestAnimationFrame(start); return; }
        obs.observe(document.body, { childList: true, subtree: true });
        // 補掃既有節點：observer 只收未來 addedNodes，晚載入時已開的 dialog-inventory/快捷鍵會被漏掉。
        handle(document.body);
    };
    const refresh = () => { if (document.body) handle(document.body); };
    document.addEventListener("bctp-language-change", refresh);
    addCleanup(() => document.removeEventListener("bctp-language-change", refresh));
    start();
}
