import { createFrameBatchProcessor } from "./idleBatch.js";
import { updateDisplay } from "./displayText.js";
import { translateModText, allowPartialLists } from "./modSurfaces.js";
import { SYNAPSE_LIST_SEPARATORS } from "./synapse.js";

// Code and anything the player edits never has its text replaced (attributes such as placeholder still can be).
const NEVER = "script, style, code, pre";
const EDITABLE = "textarea, input, [contenteditable]:not([contenteditable='false'])";
const ATTRIBUTES = ["title", "placeholder", "aria-label"];

/** True while the BC mod SDK lists a mod under this registered name. */
export function isModLoaded(name, env = globalThis) {
    try {
        return !!env.bcModSdk?.getModsInfo?.().some(info => info.name === name);
    } catch { return false; }
}

/** Name the BC mod SDK registers ECHS under. */
export const isEchsLoaded = (env = globalThis) => isModLoaded("ECHS", env);
/** SYNAPSE (Behavioral Compliance Initiative) registers as "SYNAPSE". */
export const isSynapseLoaded = (env = globalThis) => isModLoaded("SYNAPSE", env);
/** Galia's Gambling Club registers as "ClubGaming". */
export const isGaliaLoaded = (env = globalThis) => isModLoaded("ClubGaming", env);

// GALIA's phone texts and the names of its group chats are what players wrote; they keep their wording.
const GALIA_PLAYER_TEXT = [
    '[aria-label="Text message"]',
    '[aria-label="Phone messages"] button > div > div + div', // last message shown under each conversation
    '[data-ggc-chat-id]:not([data-ggc-chat-id="__club__"])',   // group chat tabs are named by players
].join(", ");

// A few SYNAPSE prompts (Intuition, Leash, flag offers) are plain fixed-position divs with neither id nor class;
// only their inline z-index marks them. Browsers serialise the style as "z-index: 99996", so both spacings are listed.
const SYNAPSE_UNMARKED_PROMPTS = ["99996", "99999"].flatMap(z => [`body > div[style*="z-index:${z}"]`, `body > div[style*="z-index: ${z}"]`]);

// Every top-level element SYNAPSE creates: ids of its panels and the classes of its shared windows.
const SYNAPSE_ROOTS = [
    "#synapse-consent", "#synapse-hub", "#synapse-launcher", "#synapse-fault", "#synapse-sleep", "#synapse-solo",
    "#synapse-solo-run", "#synapse-integ-panel", "#synapse-arch-view", "#synapse-journal", "#synapse-guide",
    ".synapse-modal", ".synapse-sysw", ".synapse-choice", ".synapse-cmd", ".synapse-cmdwarn", ".synapse-stats", ".synapse-blood",
    ...SYNAPSE_UNMARKED_PROMPTS,
].join(", ");

/**
 * Each adapter names the dictionary scope it uses and the DOM roots it owns.
 * Roots are only ever mod-owned containers, never the chat log or arbitrary game DOM.
 */
export const MOD_DOM_ADAPTERS = [
    {
        scope: "echs",
        enabled: isEchsLoaded,
        roots: document => [
            document.getElementById("echs-popup"),
            document.getElementById("echs-popup-launcher"),
            ...document.querySelectorAll("select[id^='HypnosisAddon']"),
        ].filter(Boolean),
        // Chat-box chat log and the player's own text must stay as typed.
        skip: "#TextAreaChatLog, #InputChat",
    },
    {
        // SYNAPSE draws everything as its own DOM panels: consent page, hub, journal, guide, challenge/fault prompts,
        // the stat boxes and the system window. Roots are only those panels, never the chat log or the game DOM.
        scope: "synapse",
        // Trait effects, requirements and designations are drawn as "a; b" or "a · b" in one text node.
        partialLists: SYNAPSE_LIST_SEPARATORS,
        // No entry contains markup, and templates like "{stat}: {value}" would swallow "<b>Raised by: </b>…".
        plainText: true,
        enabled: isSynapseLoaded,
        roots: document => {
            const found = [...document.querySelectorAll(SYNAPSE_ROOTS)];
            // Nested panels are covered by their outer root.
            return found.filter(root => !found.some(other => other !== root && other.contains(root)));
        },
        // Member numbers and messages typed into SYNAPSE inputs, and the chat box, keep what the player wrote.
        skip: "#TextAreaChatLog, #InputChat, #ChatRoomChatLog",
    },
    {
        scope: "littlish",
        // zois-core builds its subscreens straight into the page, so the whole body is the root,
        // but only while a Littlish Club subscreen is open.
        roots: (document, env) => env.LITTLISH_CLUB?.inModSubscreen?.() ? [document.body] : [],
        skip: "#TextAreaChatLog, #chat-room-div, #InputChat, #ChatRoomChatLog",
    },
    {
        // Galia's Gambling Club: the phone's call and message windows, the radial menu tooltip, the group
        // chat tabs, its fixed inputs (bank amount/ID, chat name) and the chat box placeholder it sets.
        // Everything else it shows is canvas (galia.js) or chat notices (galia.js).
        scope: "galia",
        enabled: isGaliaLoaded,
        roots: document => [
            document.getElementById("clubgaming-phone-calls"),
            document.getElementById("clubgaming-radial-menu-tooltip"),
            document.getElementById("clubgaming-group-chat-tabs"),
            document.getElementById("InputChat"),
            ...document.querySelectorAll('body > div[aria-label="Phone messages"], body > input[style*="z-index: 100003"]'),
        ].filter(Boolean),
        skip: GALIA_PLAYER_TEXT,
    },
    {
        // Labels GALIA gives its activities in BC's own activity dialog (Skirmish, Steal, Give Item).
        scope: "galiaDialog",
        enabled: isGaliaLoaded,
        // BC gives these buttons an auto-generated id (e.g. "a2i1"); the activity name GGC registered
        // ("GGCStand_choose", "GGCSkirmish", "GGCStealPhone", "GGCLookPhone", "GGCPanties_raise" ...) is the
        // button's `name` attribute, so match on that. The id match is kept for older BC builds.
        roots: document => [...document.querySelectorAll('button[name^="GGC"], [id*="GGCSkirmish"], [id*="GGCSteal"], [id*="GGCGivePhone"]')],
    },
];

function translateText(text, adapter, dictionaries, lang) {
    const map = dictionaries[lang]?.[adapter.scope];
    return translateModText(text, adapter.partialLists ? allowPartialLists(map, adapter.partialLists) : map);
}

function update(node, property, read, write, adapter, dictionaries, lang) {
    updateDisplay(node, property, read, write, source => {
        if (source === null || source === undefined) return source;
        return translateText(source, adapter, dictionaries, lang) ?? source;
    });
}

/**
 * Translate one element's own displayed text. Never touches values the player typed.
 * `vetted` means the caller already checked that no ancestor is code or a skipped container.
 */
export function translateModElement(element, adapter, dictionaries, lang, vetted = false) {
    if (!vetted && (element.closest(NEVER) || (adapter.skip && element.closest(adapter.skip)))) return;

    for (const attribute of ATTRIBUTES) {
        update(element, attribute, () => element.getAttribute(attribute), value => {
            if (value === null) element.removeAttribute(attribute);
            else element.setAttribute(attribute, value);
        }, adapter, dictionaries, lang);
    }

    if (element.tagName === "OPTION") {
        // The option's machine value may come from its text; only the label is replaced.
        updateDisplay(element, "option", () => element.getAttribute("label"), next => {
            if (next === null) element.removeAttribute("label");
            else element.setAttribute("label", next);
        }, original => {
            const source = original ?? element.textContent;
            const translated = translateText(source, adapter, dictionaries, lang);
            return translated === undefined || translated === source ? original : translated;
        });
        return;
    }
    if (element.tagName === "SELECT" || element.closest(EDITABLE)) return;

    // Rich text such as "<b>Creator:</b> name" is split across nodes, so match the whole markup of
    // elements that mix their own text with child elements.
    if (!adapter.plainText && element.firstElementChild && [...element.childNodes].some(node => node.nodeType === 3 && node.data.trim())) {
        let matched = false;
        updateDisplay(element, "innerHTML", () => element.innerHTML, value => { element.innerHTML = value; }, source => {
            const translated = translateText(source, adapter, dictionaries, lang);
            matched = translated !== undefined;
            return matched ? translated : source;
        });
        if (matched) return;
    }
    for (const node of element.childNodes) {
        if (node.nodeType === 3) update(node, "data", () => node.data, value => { node.data = value; }, adapter, dictionaries, lang);
    }
}

/**
 * Translate a freshly added subtree in one walk. Code and skipped containers (the chat box ...) are cut off whole
 * instead of being re-checked with closest() for every single element, which is what a rebuilt panel used to cost.
 */
export function translateModTree(root, adapter, dictionaries, lang) {
    if (root.closest(NEVER) || (adapter.skip && root.closest(adapter.skip))) return;
    const visit = element => {
        translateModElement(element, adapter, dictionaries, lang, true);
        // A snapshot: matching a whole rich-text block replaces its children.
        for (const child of [...element.children]) {
            if (child.matches(NEVER) || (adapter.skip && child.matches(adapter.skip))) continue;
            visit(child);
        }
    };
    visit(root);
}

/**
 * Mod-owned panels that rebuild themselves (SYNAPSE's hub re-renders every 30 s and after each change) must never
 * show a frame of English: new nodes are translated in the next animation frame, before the browser paints,
 * and the records our own writes cause are dropped so a translation never queues another pass over itself.
 * New top-level panels are found the moment they are added to <body> instead of on the next poll.
 */
export function setupModDomObserver(dictionaries, getLang, addCleanup, env = globalThis) {
    const document = env.document;
    const roots = new Map(); // root element -> { observer, adapter }
    const whole = new Set(); // queued elements whose entire subtree is new
    let disposed = false;

    const adapterOf = element => {
        for (const [root, { adapter }] of roots) if (root === element || root.contains(element)) return adapter;
    };
    const processor = createFrameBatchProcessor(element => {
        const deep = whole.delete(element);
        const adapter = element.isConnected && adapterOf(element);
        if (!adapter) return;
        if (deep) translateModTree(element, adapter, dictionaries, getLang());
        else translateModElement(element, adapter, dictionaries, getLang());
    }, env, {
        // Changes other frame callbacks made earlier in this frame are real; ours are not.
        before: () => roots.forEach(({ observer }) => onRecords(observer.takeRecords())),
        after: () => roots.forEach(({ observer }) => observer.takeRecords()),
    });
    const queue = (element, subtree) => {
        if (subtree) whole.add(element);
        processor.push(element);
    };
    const queueNode = node => {
        if (node?.nodeType === 3) { if (node.parentElement) queue(node.parentElement, false); }
        else if (node?.nodeType === 1) queue(node, true);
    };
    function onRecords(records) {
        for (const record of records) {
            if (record.type === "childList") {
                if (record.target.nodeType === 1) queue(record.target, false);
                record.addedNodes.forEach(queueNode);
            } else if (record.type === "attributes") queue(record.target, false);
            else queueNode(record.target);
        }
    }
    const watch = (root, adapter) => {
        const observer = new env.MutationObserver(onRecords);
        observer.observe(root, { subtree: true, childList: true, characterData: true,
            attributes: true, attributeFilter: [...ATTRIBUTES, "label"] });
        roots.set(root, { observer, adapter });
        queue(root, true);
    };
    const discover = () => {
        if (disposed || document.hidden || !getLang()) return;
        const wanted = new Map();
        for (const adapter of MOD_DOM_ADAPTERS) {
            if (!dictionaries[getLang()]?.[adapter.scope]) continue;
            if (adapter.enabled && !adapter.enabled(env)) continue;
            for (const root of adapter.roots(document, env)) wanted.set(root, adapter);
        }
        for (const [root, { observer }] of roots) {
            if (!wanted.has(root)) { observer.disconnect(); roots.delete(root); }
        }
        for (const [root, adapter] of wanted) if (!roots.has(root)) watch(root, adapter);
    };
    const refresh = () => { discover(); roots.forEach((_, root) => queue(root, true)); };

    // Mod panels are appended straight to <body>: watching only its direct children is nearly free and finds a new
    // panel (or notices a closed one) at once. The slow poll stays for roots that appear deeper or by state alone.
    const bodyObserver = document.body ? new env.MutationObserver(discover) : null;
    bodyObserver?.observe(document.body, { childList: true });
    const timer = env.setInterval(discover, 500);
    document.addEventListener("bctp-language-change", refresh);
    addCleanup(() => {
        disposed = true;
        env.clearInterval(timer);
        bodyObserver?.disconnect();
        const restore = [...roots.entries()];
        roots.forEach(({ observer }) => observer.disconnect());
        processor.dispose();
        document.removeEventListener("bctp-language-change", refresh);
        for (const [root, { adapter }] of restore) {
            root.querySelectorAll("*").forEach(element => translateModElement(element, adapter, dictionaries, null));
        }
        roots.clear();
    });
    discover();
}
