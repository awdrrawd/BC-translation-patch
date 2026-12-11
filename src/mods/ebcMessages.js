import { translateLscgMessage } from "./lscgMessages.js";

// EBC (EmeryBC) puts "<name> <sentence>" in Action `Content` and a fixed poison tag in the Dictionary, so the
// game shows the Content as-is. Emotes carry no sender name. Only whole-sentence matches are translated, and the
// message is copied: what was sent never changes.
const EBC_TAG = 'MISSING TEXT IN "Interface.csv": ';

/**
 * @param {any} data incoming ChatRoomMessage payload
 * @param {any} surfaces generated surfaces for the active language
 * @param {string} lang
 * @returns {any|undefined} a translated copy, or undefined when the message is not an EBC line we know
 */
export function translateEbcMessage(data, surfaces, lang) {
    if (!data || typeof data.Content !== "string" || !surfaces) return undefined;
    let text;
    if (data.Type === "Action" && data.Content !== "Beep" && Array.isArray(data.Dictionary)
        && data.Dictionary.some(entry => entry && entry.Tag === EBC_TAG)) {
        text = translateLscgMessage(data.Content, surfaces.ebcActions, lang);
    } else if (data.Type === "Emote") {
        text = translateLscgMessage(data.Content, surfaces.ebcEmotes, lang);
    }
    return text ? { ...data, Content: text } : undefined;
}
