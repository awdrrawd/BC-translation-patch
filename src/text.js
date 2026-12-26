// String helpers shared by the runtime adapters and the generator.

/** Make a literal safe to embed in a RegExp. */
export const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Trim and collapse whitespace runs: how on-screen text is compared with dictionary keys. */
export const collapseSpaces = text => text.replace(/\s+/g, " ").trim();

/** Swap `trimmed` (the trimmed form of `text`) for `next`, keeping the surrounding whitespace. */
export function replaceTrimmed(text, trimmed, next) {
    const start = text.indexOf(trimmed);
    return text.slice(0, start) + next + text.slice(start + trimmed.length);
}
