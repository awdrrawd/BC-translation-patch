// One source/last record per node AND property; external edits become the new source.
const originals = new WeakMap();
export function updateDisplay(node, property, read, write, translate) {
    let records = originals.get(node);
    if (!records) { records = new Map(); originals.set(node, records); }
    const current = read();
    let record = records.get(property);
    if (!record || current !== record.last) record = { source: current, last: current };
    const next = translate(record.source);
    if (next !== current) write(next);
    record.last = next;
    records.set(property, record);
}

export function translateValue(node, property, translate) {
    updateDisplay(node, property, () => node[property], value => { node[property] = value; }, source => {
        if (typeof source !== "string") return source;
        const key = source.trim();
        const translated = key && translate(key);
        return translated ? source.replace(key, () => translated) : source;
    });
}

/** updateDisplay for an HTML attribute; a missing attribute stays missing (and is removed again on restore). */
export function updateAttribute(element, attribute, translate, record = attribute) {
    updateDisplay(element, record, () => element.getAttribute(attribute), value => {
        if (value === null) element.removeAttribute(attribute);
        else element.setAttribute(attribute, value);
    }, translate);
}

/**
 * An OPTION without value= takes its machine value from its text, so only label= is written.
 * `translate` gets the displayed source and returns the translation (or the same text / undefined when unknown).
 */
export function updateOptionLabel(element, translate) {
    updateAttribute(element, "label", original => {
        const source = original ?? element.textContent;
        const translated = translate(source);
        return translated === undefined || translated === source ? original : translated;
    }, "option");
}
