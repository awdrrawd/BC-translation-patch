// ==UserScript==
// @name         BC 補完翻譯 (CN/TW)
// @name:zh-TW   BC 補完翻譯 (CN/TW)
// @namespace    https://github.com/awdrrawd/BC-translation-patch
// @version      1.2
// @description  Bondage Club 補完翻譯（簡中/繁中），補上官方尚未翻譯的字串
// @author       awdrrawd
// @homepageURL  https://github.com/awdrrawd/BC-translation-patch
// @supportURL   https://github.com/awdrrawd/BC-translation-patch/issues
// @downloadURL  https://awdrrawd.github.io/BC-translation-patch/bc-translation-patch-Loader.user.js
// @updateURL    https://awdrrawd.github.io/BC-translation-patch/bc-translation-patch-Loader.meta.js
// @match        https://*.bondageprojects.elementfx.com/R*/BondageClub/
// @match        https://*.bondage-europe.com/R*/BondageClub/
// @match        https://*.bondageeurope.com/R*/BondageClub/
// @match        https://*.bondage-asia.com/club/R*/
// @exclude      *://*/*changelog.html*
// @run-at       document-end
// @grant        none
// ==/UserScript==

(function () {
    "use strict";
    const s = document.createElement("script");
    s.type = "text/javascript";
    s.src = "https://awdrrawd.github.io/BC-translation-patch/bc-translation-patch.js" + "?t=" + Date.now();
    s.onload = function () { s.remove(); };
    document.head.appendChild(s);
})();
