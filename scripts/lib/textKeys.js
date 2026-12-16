// R133 TextCache translates CSV identifiers; maintained dictionaries use English.
// Keep this conversion scoped to each CSV, never the global mod dictionaries.
export function textKeyRows(rows, textFile = false) {
    const content = rows.filter(row => row.some(value => value.trim()));
    if (!content.length || !content.every(row => row.length >= 2 &&
        (textFile || row.slice(2).every(value => !value.trim())))) return null;
    // TextCache uses the first two columns and the last occurrence of a key.
    return [...new Map(content.map(([key, english]) => [key, english]))];
}

export function withTextKeys(pairs, rows = []) {
    const translations = new Map(pairs);
    const keyed = rows.flatMap(([key, english]) => {
        const value = translations.get(english.trim());
        return value ? [[key, value]] : [];
    });
    const keys = new Set(keyed.map(([key]) => key));
    return [...keyed, ...pairs.filter(([key]) => !keys.has(key))];
}

/**
 * Per-identifier overrides for the few keys whose English collides with a different meaning elsewhere
 * (the dictionary is keyed by English, so `In` for a hat's back-hair option would otherwise reuse `In` -> vagina).
 * `overrides` is `{ identifier: { CN, TW } }` for one CSV scope; `pairs` is the output of `withTextKeys`.
 * An override only applies to identifiers that exist in that scope's `rows`, so a stale entry never leaks into
 * another game version, and it wins over the English-keyed translation.
 */
export function applyKeyOverrides(pairs, overrides, language, rows = []) {
    if (!overrides) return pairs;
    const known = new Set(rows.map(([key]) => key));
    const out = pairs.map(pair => [...pair]);
    for (const [key, values] of Object.entries(overrides)) {
        const value = values?.[language];
        if (!value || !known.has(key)) continue;
        const hit = out.find(pair => pair[0] === key);
        if (hit) hit[1] = value;
        else out.unshift([key, value]);
    }
    return out;
}
