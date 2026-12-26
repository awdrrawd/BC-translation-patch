import { injectTranslationCache, setupInjection } from "./inject.js";
import { reapply, setupReapply } from "./reapply.js";
import { setupMods, getMissing, clearMissing } from "./mods/index.js";
import { activeLang } from "./lang.js";
import { createScope } from "./lifecycle.js";
import { createLanguageLoader } from "./languageLoader.js";
import { info, warn as logWarn } from "./log.js";

/* global __BCTP_VERSION__, __BCTP_NAME__, __BCTP_FULLNAME__, __BCTP_REPO__, __BCTP_DATA_URLS__ */

async function waitForGame() {
    const required = ["TranslationAvailable", "TranslationAssetProcess", "DrawText",
        "DrawTextFit", "DrawTextWrap", "DynamicDrawText", "ActivityDictionaryText",
        "ChatRoomMessage", "ChatRoomSendLocal", "InformationSheetRun"];
    const until = Date.now() + 30000;
    while (!required.every(name => typeof globalThis[name] === "function")) {
        if (Date.now() >= until) throw new Error("Game functions were not ready within 30 seconds");
        await new Promise(resolve => setTimeout(resolve, 50));
    }
}

export async function init(namespace) {
    const g = globalThis;
    const scope = createScope();
    namespace.version = __BCTP_VERSION__;
    namespace.phase = "downloading";
    let initialized = false;
    const languages = createLanguageLoader(__BCTP_DATA_URLS__, activeLang, namespace, () => {
        if (!initialized) return;
        namespace.pathCount = reapply().count;
        document.dispatchEvent(new Event("bctp-language-change"));
    });
    scope.add(languages.dispose);
    namespace.retryLanguage = languages.ensure;
    try {
        let requested;
        do {
            requested = activeLang();
            try { await languages.ensure(); }
            catch (error) { if (requested === activeLang()) throw error; }
        } while (requested !== activeLang());
    } catch (error) { scope.dispose(); throw error; }
    namespace.phase = "initializing";
    // Cache injection remains useful even if SDK initialization fails.
    const { count } = injectTranslationCache();
    try {
        // Since R128 the game ships the SDK itself (Scripts/lib/bcmodsdk.min.js), loaded before its own scripts.
        await waitForGame();
        if (!g.bcModSdk) throw new Error("bcModSdk is missing: Bondage Club R128 or newer is required");
        const mod = g.bcModSdk.registerMod({
            name: __BCTP_NAME__, fullName: __BCTP_FULLNAME__,
            version: __BCTP_VERSION__, repository: __BCTP_REPO__,
        });
        scope.add(() => mod.unload());
        setupInjection(mod);
        setupMods(mod, scope.add);
        initialized = true;
        setupReapply(mod, scope.add, () => languages.ensure().catch(error => logWarn("Language download failed; the UI stays untranslated", error)));
        info(`v${__BCTP_VERSION__} ready (${activeLang() ?? "inactive"})`);
        return {
            version: __BCTP_VERSION__, lang: activeLang, pathCount: count,
            reapply, missing: getMissing, clearMissing, loadTime: Date.now(),
        };
    } catch (error) {
        scope.dispose();
        throw error;
    }
}
