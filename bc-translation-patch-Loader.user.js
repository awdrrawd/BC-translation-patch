// ==UserScript==
// @name         BC 補完翻譯 (CN/TW)
// @name:zh-TW   BC 補完翻譯 (CN/TW)
// @namespace    https://github.com/awdrrawd/BC-translation-patch
// @version      1.1
// @description  Bondage Club 補完翻譯（簡中/繁中），補上官方尚未翻譯的字串
// @author       awdrrawd
// @match        https://*.bondageprojects.elementfx.com/R*/*
// @match        https://*.bondage-europe.com/R*/*
// @match        https://*.bondageeurope.com/R*/*
// @match        https://*.bondageprojects.com/R*/*
// @match        https://*.bondage-asia.com/club/R*
// @run-at       document-end
// @grant        none
// @homepageURL  https://github.com/awdrrawd/BC-translation-patch
// @supportURL   https://github.com/awdrrawd/BC-translation-patch/issues
// @downloadURL  https://awdrrawd.github.io/BC-translation-patch/bc-translation-patch-Loader.user.js
// @updateURL    https://awdrrawd.github.io/BC-translation-patch/bc-translation-patch-Loader.meta.js
// ==/UserScript==

(function () {
    "use strict";
    const s = document.createElement("script");
    s.type = "text/javascript";
    s.src = "https://awdrrawd.github.io/BC-translation-patch/bc-translation-patch.js" + "?t=" + Date.now();
    s.onload = function () { s.remove(); };
    document.head.appendChild(s);
})();
