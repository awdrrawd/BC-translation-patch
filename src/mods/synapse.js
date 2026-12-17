import { translateModText, allowPartialLists } from "./modSurfaces.js";

// SYNAPSE's local chat notices (notify.ts) are `<span style="…">[BCI] text</span>` with the text HTML-escaped;
// its whisper lines (faults.ts) are the same span without the prefix. Only that wrapper is recognised.
// The text goes through the SYNAPSE dictionary and is escaped again; anything else is left untouched.
// SYNAPSE writes whole sentences with commas, so only these two mark a list.
export const SYNAPSE_LIST_SEPARATORS = ["; ", " · "];
const NOTICE = /^(<span style="[^"]*">)(\[BCI\] )?([^<]*)(<\/span>)$/;
const ENTITIES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };
const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };

/** `/synapse` lists (signals, help) are one notice with a line per item; unknown lines stay as written. */
function translateLines(plain, map) {
    if (!plain.includes("\n")) return undefined;
    let hit = false;
    const lines = plain.split("\n").map(line => {
        const translated = translateModText(line, map);
        if (translated === undefined) return line;
        hit = true;
        return translated;
    });
    return hit ? lines.join("\n") : undefined;
}

/**
 * SYNAPSE's forced emotes are ordinary Emote messages. Only an exact whole line is translated, on a copy:
 * what was sent never changes.
 * @param {any} data incoming ChatRoomMessage payload
 * @param {Record<string,string>|undefined} dictionary surfaces.<lang>.synapseEmotes
 * @returns {any|undefined}
 */
export function translateSynapseEmote(data, dictionary) {
    if (data?.Type !== "Emote" || !dictionary || !Object.hasOwn(dictionary, data.Content)) return undefined;
    return { ...data, Content: dictionary[data.Content] };
}

/**
 * @param {string} html text passed to ChatRoomSendLocal
 * @param {Record<string,string>|undefined} dictionary surfaces.<lang>.synapse
 * @returns {string|undefined} the translated markup, or undefined when it is not a SYNAPSE notice or has no entry
 */
export function translateSynapseNotice(html, dictionary) {
    const match = NOTICE.exec(html);
    if (!match || !dictionary) return undefined;
    const plain = match[3].replace(/&(?:amp|lt|gt|quot|#39);/g, entity => ENTITIES[entity]);
    const map = allowPartialLists(dictionary, SYNAPSE_LIST_SEPARATORS);
    // Lines first: a whole-text template would join them and swallow the list.
    const translated = translateLines(plain, map) ?? translateModText(plain, map);
    if (!translated) return undefined;
    return `${match[1]}${match[2] || ""}${translated.replace(/[&<>]/g, character => ESCAPES[character])}${match[4]}`;
}
