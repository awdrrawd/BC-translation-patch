// Which Preference > Extensions page is on screen.
//
// BC declares these with `let` (Drawing.js: `let MainCanvas`, Extensions.js: `let PreferenceExtensionsCurrent`,
// Preference.js: `let PreferenceExtensionsSettings`). A top-level `let` is a global *lexical* binding, NOT a
// property of window, so `globalThis.MainCanvas` is undefined (or, for MainCanvas, the <canvas id="MainCanvas">
// element, which has no 2D methods) and `globalThis.PreferenceExtensionsCurrent` is always undefined.
// A bare identifier does see them, so read through `typeof`, which never throws when the name is missing.
// `env` is consulted first so tests (and any build that does expose them on window) keep working.

export const lexical = {
    mainCanvas: () => typeof MainCanvas !== "undefined" ? MainCanvas : undefined,
    current: () => typeof PreferenceExtensionsCurrent !== "undefined" ? PreferenceExtensionsCurrent : undefined,
    settings: () => typeof PreferenceExtensionsSettings !== "undefined" ? PreferenceExtensionsSettings : undefined,
};

/**
 * True only while the Preference > Extensions page registered under `id` (the identifier the add-on passed to
 * PreferenceRegisterExtensionSetting, e.g. "HypnosisAddon", "SCE") is the one being drawn.
 * BC's screen name is "Preference" (Preference.js: CommonSetScreen("Character", "Preference")).
 */
export function isExtensionPage(id, env = globalThis) {
    if (env.CurrentScreen !== "Preference") return false;
    const current = env.PreferenceExtensionsCurrent ?? lexical.current();
    const settings = env.PreferenceExtensionsSettings ?? lexical.settings();
    return !!current && current === settings?.[id];
}
