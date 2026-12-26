// Small, LSCG-only adapters for strings whose source includes live values or
// multiple lines. Exact dictionary entries always win; the fallbacks below only
// translate known labels/status fragments and preserve user-generated values.
// The fragments live in translations/ui/surfaces.json (lscgPrefixes / lscgSuffixes), so TW is generated like
// every other dictionary and nothing is replaced outside CN/TW. Prefix order matters: longer ones come first.
import { replaceTrimmed } from "../text.js";

/**
 * Translate LSCG DOM text without changing dynamic names, IDs, or entered values.
 * `lookup` is the normal BCTP exact/base/mod lookup; this function adds only
 * line-, prefix-, and suffix-aware behaviour used by LSCG's DOM settings.
 * @param {string} source
 * @param {(key: string) => string | undefined} lookup Normal BCTP lookup, including composite labels.
 * @param {(key: string) => string | undefined} exactLookup Exact dictionary lookup without composite fallbacks.
 * @param {{ prefixes?: Record<string,string>, suffixes?: Record<string,string> }} affixes of the active language
 * @returns {string | undefined}
 */
export function translateLscgText(source, lookup, exactLookup = lookup, affixes = {}) {
    if (typeof source !== "string" || !source) return undefined;

    const exact = exactLookup(source);
    if (exact !== undefined && exact !== source) return exact;

    const trimmed = source.trim();
    if (trimmed && trimmed !== source) {
        const translated = exactLookup(trimmed);
        if (translated !== undefined && translated !== trimmed) {
            return replaceTrimmed(source, trimmed, translated);
        }
    }

    // The longer, fixed prefixes must precede generic labels such as "Remote access:".
    for (const [from, to] of Object.entries(affixes.prefixes || {})) {
        if (!source.startsWith(from)) continue;
        const tail = source.slice(from.length);
        const translatedTail = tail ? lookup(tail) : undefined;
        return to + (translatedTail ?? tail);
    }

    for (const [from, to] of Object.entries(affixes.suffixes || {})) {
        if (!source.endsWith(from)) continue;
        const head = source.slice(0, -from.length);
        const translatedHead = head ? lookup(head) : undefined;
        return (translatedHead ?? head) + to;
    }

    // Some LSCG notices/tooltips are a title line followed by a separate message.
    if (source.includes("\n")) {
        const lines = source.split("\n");
        const translated = lines.map(line => translateLscgText(line, lookup, exactLookup, affixes) ?? line);
        if (translated.some((line, i) => line !== lines[i])) return translated.join("\n");
    }

    const composite = lookup(source);
    return composite !== undefined && composite !== source ? composite : undefined;
}
