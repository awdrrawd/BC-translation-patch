# BC 補完翻譯 (CN / TW)

為 [Bondage Club](https://gitlab.com/BondageProjects/Bondage-College) 補上官方尚未翻譯的字串，支援**簡體中文 (CN)** 與**繁體中文 (TW)**。以外掛（userscript）方式疊在官方遊戲上，不需修改遊戲檔案。

- **CN 為單一維護來源**，**TW 由 [OpenCC](https://github.com/BYVoid/OpenCC)（`s2twp`）自動生成** + 詞彙/逐句覆寫。
- 翻譯**按原始檔路徑餵回遊戲自己的翻譯管線**（`TranslationCache` + `TranslationAvailable`），因此原生文字保留檔案作用域；補譯與指定資產資料會依生成規則覆寫。


## 支援的插件

| 插件 | 原始碼 | 翻譯範圍 |
|------|--------|----------|
| Bondage Club（遊戲本體） | [awdrrawd/Bondage-College-Mirror](https://github.com/awdrrawd/Bondage-College-Mirror/tree/bondageclub)（`bondageclub` 分支） | 官方尚未翻譯的 CSV/TXT 字串、道具、動作 |
| BCX | [Jomshir98/bondage-club-extended](https://github.com/Jomshir98/bondage-club-extended) | 選單、規則、指令說明、日誌 |
| BC-plus | [Seles84/bc-plus](https://github.com/Seles84/bc-plus) | 主視窗與確認框（Shadow DOM） |
| LSCG | [littlesera/LSCG](https://github.com/littlesera/LSCG) | 設定頁、效果說明、動作訊息 |
| Littlish Club | [FurryZoi/Littlish-Club](https://github.com/FurryZoi/Littlish-Club) | 子畫面 DOM 選單 |
| ECHS（Erotic Chat Hypnosis Suite） | [Dwfreegethub/HypnosisAddon](https://github.com/Dwfreegethub/HypnosisAddon) | 設定頁、設定精靈、彈窗、私人旁白、說明頁 |
| Galia's Gambling Club（GGC） | [galia-bc/galia.github.io](https://github.com/galia-bc/galia.github.io) | 偏好設定頁、手機、遊戲、銀行、契約、群聊、對決、聊天通知與房間動作訊息 |
| SYNAPSE（Behavioral Compliance Initiative） | [sm-studios-group/synapse-bc](https://gitlab.com/sm-studios-group/synapse-bc) | 同意頁、主面板（單元／房間／連接／入侵／信號）、日誌、指南、調教與模擬器、挑戰與故障提示、世系與整合面板、聊天室本機通知。固定的強制表情訊息（僅顯示端）。要照打的台詞保留英文並附中文；指令、預填字詞、代替玩家說出的發言與架構師專用面板不翻 |
| EBC（EmeryBC） | [NekoEmery/EmeryBC](https://github.com/NekoEmery/EmeryBC) | 送進聊天室的固定互動訊息（快速動作、站位、玩具控制、安全詞、Kitty 互動與反應）。玩家自訂文字不翻 |
| BCAR+（Bondage Club Auto React +） | [DrBranestawm/BCAR](https://github.com/DrBranestawm/BCAR) | 送進聊天室的固定動作訊息：被摸耳朵／頭／背／屁股、被輕咬、舔、親吻、梳頭時的自動反應句（貓／狗／狐狸，共 208 句），以及晃耳朵、搖尾巴、扇翅膀、飛行與落地、被鍊子拖回地面、慢速離開被高潮打斷等固定訊息。設定畫面與 `/bcar` 指令說明尚未翻譯 |
| SCE（Slime Clothing Extension） | [awdrrawd/Bondage-College-Mirror](https://github.com/awdrrawd/Bondage-College-Mirror/tree/sce)（`sce` 分支） | 服裝名稱、選項（款式／花紋／領子／腰帶等）、染色圖層名、動作選單與聊天動作訊息、設定頁（勾選項、按鈕、狀態列、服裝／動作列表、衣櫃列）。字典只在 SCE 載入時生效，優先序低於其他 mod |

更新紀錄見 [CHANGELOG.md](CHANGELOG.md)。

---

## 設計原則

BC 的翻譯是**分檔、分作用域**的：每個畫面/資料檔各有自己的 `.txt`，同一個英文在不同檔可以翻成不同中文（例如 `Loose` 的譯法依製作屬性或其他畫面而異）。原生文字會把翻譯**依原始路徑塞回遊戲的 `TranslationCache`**，讓遊戲原生的 `TranslationString` 去分檔查用 —— 作用域天然正確。

只有**不走 CSV 管線的東西**（mod 自己畫的 canvas / DOM、動作字典、聊天訊息）才另外用 hook / observer 攔截翻譯。

---

## 架構總覽

詳細流程與限制見 [架構檢視](docs/architecture-review.md) 和 [互動架構導覽](docs/architecture.html)。

### 建置期：資料 → 獨立 JSON 字庫 + 輕量 bundle

`npm run build` 會跑 [`scripts/gen-dict.js`](scripts/gen-dict.js) 把翻譯來源合併成 [`src/generated/dict.json`](src/generated)，輸出 `dist/translations-<CN|TW>-<hash>.json`，再由 esbuild 打包不含字庫的 `dist/bc-translation-patch.js`；同時另產生字庫以 data URL 內嵌的單檔版 `dist/bc-translation-patch.console.js`（體積大，目前約 15 MB，不需另外下載字庫 JSON）。

翻譯來源（依優先序，後者覆寫前者）：

| 來源 | 內容 | 誰維護 |
|------|------|--------|
| `translations/cn/**` | 官方 CN 鏡像，`npm run seed` 從官方原始碼生成 | **勿手改**（會被 seed 沖掉） |
| `translations/cn-extra/**` | 你的補充/覆寫，路徑鏡像官方 | ✍️ 手改這裡 |
| `translations/mods/**` | BCX / LSCG 等 mod 的字典（不在官方 CSV 內） | ✍️ 手改這裡 |

合併規則（每個路徑）：`merged = 官方 cn 基底 + cn-extra 疊加`（同英文覆寫、新英文追加）。之後：

- **CN**：只在「有 cn-extra 補充」或「官方根本沒有此檔」時輸出覆寫；否則交給官方（永不過期）。
- **TW**：官方沒有 `_TW.txt`、或你有補充、或屬於強制完整覆蓋的資料檔時輸出，值由 merged 逐行 `OpenCC(s2twp)` 轉換，再套 `tw-terms.json` / `tw-overrides.txt`。

`dict.json` 的欄位與用途：

| 欄位 | 用途 | 執行期消費者 |
|------|------|--------------|
| `paths` | 路徑 → 攤平陣列 `[en,zh,...]`，塞進 `TranslationCache` | `inject.js` |
| `base` | 全部 CSV 字典攤平（≤50 字），DOM 選單通用翻譯 | `mods/index.js` |
| `activity` | 動作字典 英文→中文 | `ActivityDictionaryText` hook |
| `surfaces` | 限定畫面／BC+ 字庫 | surface 和 BC+ adapter |
| `compat` | 資料化的相容字典與補充項，CN/TW 共用生成流程 | `mods/lookup.js` |
| `crafting` | 製作屬性名（Text_Crafting 作用域） | dfn observer |
| `modMenu` | BCX/LSCG 選單字典 | DrawText hooks |
| `modRegex` | BCX 帶 `PLAYER_NAME` 的動態字串 regex | `mods/lookup.js`（限 InformationSheet） |
| `bcxHelp` | BCX 塞進 `textarea.value` 的長說明 | `bcxHelp.js` 輪詢 |

### 執行期：翻譯分層

[`src/index.js`](src/index.js) 載入後依序啟動下列各層（各層只翻自己負責的表面）：

1. **`TranslationCache` 注入** — [`inject.js`](src/inject.js)：把 `paths` 塞進 `TranslationCache`，並 hook `TranslationAvailable` 讓遊戲對我方路徑回報「可翻」。**這一層涵蓋所有走 CSV/txt 的字串**（畫面文字、道具描述、InformationSheet、Interface 等），是覆蓋面最大的一層。
2. **資產與快取重建** — [`reapply.js`](src/reapply.js)：依遊戲保留的英文 CSV，以資產 ID 重建名稱，避免對已翻譯文字反查。監聽官方資產翻譯完成，並每 250 ms 檢查語言、資產與文字快取是否改變；只有變動時才重建，涵蓋 Electron 晚載入、資產晚到與簡繁中切換。
3. **canvas 選單文字** — `DrawText` / `DrawTextFit` / `DrawTextWrap` / `DynamicDrawText` hooks（[`mods/index.js`](src/mods/index.js)）：翻 mod 自己畫在畫布上的 BCX/LSCG 選單文字。
4. **動作字典與聊天動作** — `ActivityDictionaryText` hook 翻動作名；`ChatRoomMessage` hook 翻聊天室裡的動作/活動訊息模板（替換名字前），再交給遊戲 `CommonStringSubstitute` 填名字。
5. **DOM 選單** — [`domObserver.js`](src/mods/domObserver.js)：`MutationObserver` 翻 `dialog-inventory` 道具名、快捷鍵、製作屬性 `<dfn>`。**啟動時會補掃既有節點**（同樣為了 Electron 晚載入的情境）。
6. **BCX 特殊表面** — [`bcxHelp.js`](src/mods/bcxHelp.js) 輪詢替換 `textarea.value` 的說明；`chatObserver` 翻聊天記錄輸出的 HTML 說明。
7. **ECHS canvas 直繪文字** — [`echsCanvas.js`](src/mods/echsCanvas.js)：ECHS 設定頁的多數文字由 `MainCanvas.fillText` / `measureText` 直接繪製、不經 `DrawText` 系列 hook，這一層只在 ECHS 自己的畫面開啟時包住這兩個方法，查 `echs` 字庫翻譯（見下方「ECHS 設定頁補譯」）。
8. **Galia's Gambling Club** — [`galia.js`](src/mods/galia.js)：GGC 幾乎都畫在自己的 canvas（`canvas[id^="clubgaming-"]`）上，沿用 `echsCanvas.js` 的文字層（含 `strokeText` 描邊）；聊天室中畫在 `MainCanvas` 上的對決、物品文字與骰子動畫用另一份只含 GGC 句子的字庫；寫進聊天記錄的 GGC 通知由專屬 observer 只翻 GGC 自己的行。偏好設定頁走既有 `DrawText` hook，手機通話／簡訊視窗與群聊分頁走 `modDom.js`。

載入分為兩階段：原本網址的 `bc-translation-patch.js` 先建立 `BCTP` 狀態，再依遊戲目前語言，於背景下載 `translations-CN-<內容雜湊>.json` 或 `translations-TW-<內容雜湊>.json`。非 CN/TW 不下載字庫；首次切換至另一語言才下載另一份，同一頁面切回時重用記憶體快取。大型字庫不再包含於入口 JS，因此下載不受 PCM 主程式載入的 30 秒限制；不需修改 PCM 或插件網址。JSON 使用建置時的絕對 Pages 網址，支援 PCM 的內嵌執行與快取重放。

載入狀態由 `src/lifecycle.js` 管理：`BCTP.status` 為 `loading → ready / failed`，`BCTP.phase` 為 `starting → downloading → initializing → ready`，失敗時保留出錯階段與 `BCTP.error`。PCM 顯示已載入表示入口已執行；`BCTP.status === "ready"` 才代表翻譯已就緒。字庫下載（含回應本文）有獨立的 180 秒逾時。下載失敗時遊戲繼續使用原翻譯，可執行 `BCTP.retry().catch(console.error)` 或重新執行載入器重試。同時重複載入共用初始化 Promise，成功下載的字庫在本次頁面中沿用。

初始所選語言的字庫完成後才注入快取、初始化翻譯 hooks，並重建既有畫面及資產名稱。非中文也會初始化接口，以便日後切換語言。執行期間切換語言時，`BCTP.loadingLanguage` 表示正在下載的語言；失敗保存在 `BCTP.languageError`，可呼叫 `BCTP.retryLanguage().catch(console.error)` 重試。較晚完成的舊語言請求只保留資料快取，不重畫目前語言。`app.init()` 會等待遊戲函式就緒（最多 30 秒），並使用遊戲內建的 SDK（R128 起的 `Scripts/lib/bcmodsdk.min.js`），不另外下載。若中途失敗，已建立的 hook、observer、計時器與待處理 DOM 工作會清除；已注入的字庫仍保留。

`dist/` **不提交**（已列入 `.gitignore`）：入口 JS 與 `dist/translations-*.json` 由 CI 在 `main` 推送後自行建置並整份部署到 Pages，因此 commit 只需包含原始碼與翻譯來源，不會再因雜湊檔名或建置時間造成合併衝突。字庫檔名含內容雜湊以避免新舊資料混用；Pages 每次整份替換，入口與字庫永遠成對。本機要測試時才跑 `npm run build`。

查表結果與未命中結果各使用有界快取（menu/activity 各最多 512 筆），在語言、畫面、模組啟用狀態或字庫改變時失效。BCX 指令詳情快取上一幀的翻譯排版；內容、樣式、語言或 context 改變才重新計算。背景頁面跳過 readiness、BC+ 視窗偵測、聊天容器偵測與 BCX 說明輪詢中的工作，並未宣稱遊戲本身停止繪圖。

DOM 分批翻譯會持續排程到佇列清空，去除同一批重複節點，每批最多 24 個；閒置回呼逾時也會處理有限數量，避免忙碌時永遠不翻譯。已處理節點保留修改前文字，切換語言時可從來源重譯或還原。

> **語系開關**：`activeLang()`（[`lang.js`](src/lang.js)）非 `CN`/`TW` 時所有 hook 皆為 no-op，遊戲內切語言即時生效。

---

## 目錄結構

```
translations/
  cn/                官方 CN 鏡像（seed 生成，勿手改）
  cn-extra/          ★ 補官方缺口/覆寫（鏡像官方路徑）
  mods/              ★ mod 字典：bcx/ lscg/ sce/（txt）、bcplus/ echs/ littlish/ galia/ synapse/（json）、bcx-help.json、ebc/（actions／emotes，EBC 互動訊息）、bcar/（actions，BCAR+ 自動反應與固定動作訊息）
  ui/surfaces.json   ★ 不經 CSV 的介面文字（分層、搜尋、製作分享、LSCG、房間管理等）
  compat.json        舊 ECHO 相容資料與 supplement（建置時產生 CN/TW）
  official-tw.json   官方已有 _TW.txt 的路徑清單（seed 生成，避免機翻蓋官方繁中）
  text-keys.json     逐檔 CSV 識別鍵對照（`npm run upstream:keys` 生成，需提交；見 docs/r133-translation.md）
  tw-terms.json      ★ TW 全域詞彙替換（"信息":"訊息"）
  tw-overrides.txt   ★ TW 個別字串覆寫（英文一行、繁中一行）
src/
  index.js           輕量進入點：建立狀態並背景啟動
  app.js             初始化流程：等待遊戲就緒、用遊戲內建的 ModSDK 註冊、啟動各層
  text.js / log.js   共用字串工具；主控台訊息前綴
  lifecycle.js       BCTP 狀態（status / phase / error）與清理
  schema.js          字庫欄位契約（gen 與執行期共用）
  dictionary.js      各語言字庫下載、驗證、逾時與快取
  languageLoader.js  語言切換、延遲載入與過時回應防護
  inject.js          TranslationCache 注入 + TranslationAvailable hook
  data.js / assetDescriptions.js  原生路徑資料與資產描述
  reapply.js         注入後重建動作字典 / 螢幕文字快取（解時序）
  lang.js            語系判斷
  mods/
    index.js         DrawText/動作/聊天 hooks 註冊
    lookup.js        統一查表優先序與相容規則
    displayText.js   共用原文保存與語言還原
    idleBatch.js     DOM 工作的有界分批排程
    missing.js       BCTP.missing() 的有界收集
    bcxCanvas.js     BCX 指令詳情與日誌
    bcxHelp.js       BCX textarea 說明輪詢替換
    bcplus.js        BC+ 視窗／確認框 adapter（bcplusRooms.js：房間模板通知）
    domObserver.js   dialog-inventory / 快捷鍵 / dfn 的 DOM 翻譯
    surfaces.js      分層、搜尋、製作分享、LSCG 的限定 DOM 翻譯
    roomAdmin.js     BCX 房間設定字典（只在 ChatAdmin 畫面）
    lscgText.js / lscgMessages.js / necklaceActions.js  LSCG 文字與動作訊息
    html/            聊天記錄 HTML 翻譯
    modSurfaces.js   ECHS / Littlish Club / GGC 字庫查表（精確鍵 + {name}/{#n} 模板）
    preferenceScreen.js  判斷目前開啟的是哪個擴充設定頁
    echsCanvas.js    ECHS 設定頁 fillText / measureText 翻譯（整句、自動換行文字、畫面限定）
    modDom.js        ECHS 彈窗、Littlish Club 子畫面與 GGC 手機視窗的 DOM 翻譯
    galia.js         Galia's Gambling Club：自有 canvas、房間 MainCanvas 文字、聊天通知、偏好設定頁
scripts/
  seed-from-upstream.js  從官方原始碼種入 cn/ 與 official-tw.json
  gen-dict.js            合併翻譯來源 → dict.json
  build.js               gen-dict + esbuild 打包 + 產生載入器
  diff-upstream.js       列出官方有英文、我方還沒翻的字串
  validate-translations.js  TXT 品質檢查（對照 translation-quality-baseline.json）
  check-generated.js     gen / build 產物一致性檢查
  check-bc-compat.js     BC 函式掛鉤相容性檢查（見 D2）
  fetch-*.js / extract-*.js  取得上游原始碼、抽取候選字串
  sync-text-keys.js      更新 text-keys.json
  *.test.js              測試（`npm test`）
.github/workflows/       build.yml（CI & Pages）、bc-compat.yml、fetch-upstream.yml
docs/                    架構檢視、自動化設定、各 mod 維護說明
```

★ = 平常維護會動到的檔。

---

## 安裝（給玩家）

> 部署後，檔案會在 `https://awdrrawd.github.io/BC-translation-patch/` 下。

**方式 A：Tampermonkey 載入器**
安裝 [Tampermonkey](https://www.tampermonkey.net/) 後，開啟 [`bc-translation-patch-Loader.user.js`](https://awdrrawd.github.io/BC-translation-patch/bc-translation-patch-Loader.user.js) 安裝即可（會自動更新；更新檢查只讀同目錄的 `.meta.js`，問題回報走 `@supportURL` 指向的 GitHub Issues）。

**方式 B：主控台 / FUSAM 貼上**
```javascript
(function () {
  const n = document.createElement('script');
  n.src = 'https://awdrrawd.github.io/BC-translation-patch/bc-translation-patch.js?t=' + Date.now();
  n.onload = function () { n.remove(); };
  document.head.appendChild(n);
})();
```

**方式 C：書籤**
新增一個書籤，把下面整行貼到「網址」欄位；進入 BC 後點一下該書籤即可載入（重新整理後需再點一次）。
```javascript
javascript:(function(){var s=document.createElement('script');s.src='https://awdrrawd.github.io/BC-translation-patch/bc-translation-patch.js?t='+Date.now();s.onload=function(){s.remove();};document.head.appendChild(s);})();
```

安裝後把遊戲語言切到**中文**或**繁體中文**即生效。載入成功時 console 會顯示 `[BCTP] ... 已載入`。

> **Electron-BC 玩家**：本外掛在 Electron 載入時機較晚，靠上面第 2 層「快取重建」補正；若仍見到零星英文，切一次語言再切回來即可強制遊戲重建快取。

---

## 維護指南

R133 已改用 CSV 識別鍵查詢 TextCache 翻譯；本專案在建置時產生逐檔識別鍵對照。
抓取新版上游後請執行 `npm run upstream:keys`，再檢查缺漏。詳見 [R133 相容性修正](docs/r133-translation.md)。

日常維護只會動到上面標 ★ 的檔，改完執行 `npm run check` 驗證、push 後由 GitHub Actions 自動部署。

### A. 補官方缺口翻譯（最常見）

> **重要**：`translations/cn/` 是官方鏡像，由 `npm run seed` 覆蓋生成，**不要手改**。你的補充/覆寫一律放 `translations/cn-extra/`。

1. 在 `translations/cn-extra/` 下**用相同的官方路徑**建立 `.txt`（例：`Screens/Character/Creation/Text_Creation.txt`），格式為**英文一行、中文一行**，`###` 開頭為註解。
2. 只需寫「要補或要蓋」的行；建置時會疊到官方 `cn/` 之上（同英文覆寫、新英文追加）。
3. 含變數的字串（`$value$`、`{Expression}`、`\n` 等）**請原樣保留變數**。

例（`translations/cn-extra/Screens/Interface.txt`）：
```
$value$ year(s)
$value$ 年
$value$ month(s)
$value$ 个月
```

### B. 補 BCX / LSCG 等 mod 翻譯

**BC+ 主視窗翻譯**已接入獨立 Shadow DOM 翻譯層，簡中來源為
`translations/mods/bcplus/ui.json`，繁中由建置流程生成。
執行 `npm run upstream:bcplus` 從鏡像取得原始碼，再用 `npm run extract:bcplus`
產生候選缺漏報告。此字庫不混入 BCX／LSCG 的全域字典。
支援範圍、版本與測試限制見 [BC+ 翻譯維護](docs/bcplus-translation.md)。

mod 自己畫 canvas/DOM，不走官方 CSV，字典放 `translations/mods/`：

- **有明確英文原文的**：加到對應的 `translations/mods/bcx/*.txt` 或 `lscg/*.txt`（英文一行、中文一行）。
- **零星補譯**：優先放對應 `translations/mods` 字典；既有 ECHO 相容資料與優先覆寫位於 [`translations/compat.json`](translations/compat.json)，由同一建置流程產生 CN/TW。
- **BCX 匯出/匯入等長說明**（塞進 `textarea`）：加到 `translations/mods/bcx-help.json`（`"英文": "中文"`）。

**ECHS（Erotic Chat Hypnosis Suite）與 Littlish Club** 各有獨立字庫，簡中來源為
`translations/mods/echs/ui.json` 與 `translations/mods/littlish/ui.json`（`"英文": "中文"`），繁中由建置流程生成。

- 鍵可含佔位符：`{name}` 為任意文字（字庫已有的詞會被一併翻譯，例如 `Toy mode: {value}` 的 `On`/`Off`）、`{#n}` 只比對數字。精確鍵優先，其次是固定文字最長的模板。譯文必須原樣保留相同的佔位符（`npm test` 會檢查）。
- **ECHS**：設定頁、設定精靈與提示框是 canvas。按鈕與置中文字（分頁、`Hide advanced` 等）經現有 `DrawText` 系列 hook 翻譯；**勾選項、分組標題、說明列、提示框等用 `fillText` 直繪的文字改由 `src/mods/echsCanvas.js` 翻譯**。`[…]` 私人提示經 `ChatRoomSendLocal`；彈窗（`#echs-popup`）與下拉選單由 `src/mods/modDom.js` 翻譯。只在 ModSDK 登錄了 `ECHS` 時才啟用。點擊後會打進聊天框的催眠語句（`sink deeper`、`wake up` 等）**刻意不翻**，因為 ECHS 靠英文原文比對。
- **Littlish Club**：用 zois-core 建立 DOM 選單，只在 `window.LITTLISH_CLUB.inModSubscreen()` 為真（子畫面開啟）時掃描，並跳過聊天記錄、輸入框與 textarea。含標記的段落（如 `<b>Creator:</b> …`）以整段 HTML 比對。
- **SYNAPSE**：簡中來源為 `translations/mods/synapse/ui.json`（約 1,400 條，`surfaces.<語言>.synapse`），原始碼為 TypeScript，字串由 `src/` 以 AST 抽出後逐條對照翻譯，詳見該目錄的 `README.md`。SYNAPSE 全部以 DOM 面板呈現，`modDom.js` 的 `synapse` 配接器只掃它自己建立的容器（`#synapse-hub`、`.synapse-modal`、`#synapse-consent`、`.synapse-choice` 等），跳過聊天記錄與輸入框；聊天室的 `[BCI] …` 本機通知由 `src/mods/synapse.js` 辨識外層 `<span>` 後翻譯內文並重新跳脫。只在 ModSDK 登錄了 `SYNAPSE` 時啟用。**刻意不翻**：玩家必須照打的注意力檢測短語、服從／意志台詞與命令詞；SYNAPSE 送進聊天室的動作旁白（`faults.ts` 的 emote 與強制短語，屬於玩家對外內容）；架構師（Architect）專用面板與指令；簽章驗證的內部錯誤原因。含多段組合（如已識別信號清單的各欄位）的句子只有整段完全吻合才會翻。
- **Galia's Gambling Club（GGC）**：作者未公開原始碼，字串由 `club-gaming.js` 逐段抽出。字庫分三份，簡中來源在 `translations/mods/galia/`，繁中由建置流程生成：
  - `ui.json`（`galia`）：GGC 自己的 canvas（手機、遊戲、銀行、契約、群聊 App、環形選單）、DOM（通話／簡訊視窗、群聊分頁、輸入框提示）、偏好設定頁、聊天記錄通知與 `ChatRoomSendLocal` 提示。
  - `room.json`（`galiaRoom`）：聊天室 `MainCanvas` 上的對決、物品文字與音效字、骰子／硬幣，以及 GGC 玩家送出的 `Action` 訊息（擲骰、拿出手機、站位移動、對決結果、契約執行）。**只在收到時翻成本機顯示**，送出的內容不變，沒裝本插件的人看到的仍是原文，作法與 LSCG 動作訊息相同。代名詞（her/his/their）與 `Name's` 以逐一列舉的句型處理。
  - `dialog.json`（`galiaDialog`）：GGC 放進 BC 道具／動作對話框的選項（站位、內衣動作、Skirmish / Steal / Give Item）。
  - 只在 ModSDK 登錄了 `ClubGaming` 時啟用（房間動作訊息例外：不論本機是否安裝 GGC 都會翻）。房間內角色的名字與暱稱即使剛好等於字庫鍵也不翻；玩家寫的簡訊、對話預覽與群聊名稱保持原文。
  - **刻意不翻**：GGC 套在角色身上的製作道具名稱與描述（Trade Collar、BJ Ballgag…，屬於 BC 道具資料）、奴隸契約道具的內容、除錯用的預覽與指令、`TIC TAC TOE` 等畫在暫存 canvas 上的標題美術字，以及催眠面罩上玩家自訂的幻覺文字。
- **SCE**：標籤類詞條在 `translations/mods/sce/sce.txt`，建置後輸出到 `surfaces.<語言>.sce`，不進全域 `modMenu`；只有 `SourceCharacter ...` 聊天句型留在 `modMenu`。鍵可含 `{name}`／`{list}`／`{#n}` 範本（`{list}` 可逐項翻譯逗號清單）。只在 `window.SCELoaded` 存在時啟用，優先序低於其他 mod 字典；僅在 SCE 自己的設定頁與 Preference 以外的畫面，精確詞才優先（避免 `Collar`、`Body` 蓋過 LSCG）。`ToastManager` 通知、tooltip 與 `tv.js` 尚未涵蓋。
- **BCAR+**：來源為 `script/bcar.js` 的 `typeAction`（貓／狗／狐狸三組，去重後 208 句）與幾條寫死的 `Action` 訊息，簡中來源為 `translations/mods/bcar/actions.json`（`surfaces.<語言>.bcarActions`），鍵是帶 `%NAME%`／`%OPP_NAME%` 等佔位符的英文模板，詳見該目錄的 `README.md`。這些訊息由**被碰的那一方**的 BCAR 送出，且句子直接放在 `Tag: "Beep"` 底下（不像多數 mod 放在 `msg`），所以 `ChatRoomMessage` hook 在找不到 `msg` 時會退而找 `Tag: "Beep"`。只在收到時翻成本機顯示，送出內容不變，對方有沒有裝本插件都不影響；必須整句完全相符才翻。`%POSSESSIVE%`／`%PRONOUN%`／`%INTENSIVE%` 只用來比對，譯文改用名字，不出現他／她。模板依檔案順序比對，較具體的要排在寬鬆的前面（測試會檢查）。尚未涵蓋：設定畫面、`/bcar` 指令說明與本機提示。尚未在實際連線遊戲中驗證。
- 尚未涵蓋：ECHS「幫助」分頁中夾有口說範例或動態值的段落（只翻能整段對應的純說明）、「已植入」分頁的觸發詞詳情（含玩家輸入的詞與名字的動態句）、聊天室中送給別人的旁白與指令回覆（含玩家名的動態長句）、`flavor.ts` 氛圍句庫與嘗試結果提示、Littlish Club 寫入記錄與聊天室的動作訊息。這些要等實際遊戲內用 `BCTP.missing()` 收集後再補。

### B2. DOM 補譯：分層、搜尋、製作分享、LSCG 與 BCX 房間設定

`translations/ui/surfaces.json` 存放不經 CSV 的介面文字，依用途分為 layering、search、craft、lscg 等，繁中於建置時產生。LSCG 設定文字的固定前後綴在 `lscgPrefixes`／`lscgSuffixes`（依順序比對，較長的放前面）。`src/mods/surfaces.js` 僅處理指定節點的顯示文字、搜尋提示及分享選項的 label；不修改分層 ID／data 屬性、數值、搜尋輸入或製作描述。

LSCG 保留 Chaotic、Evolving、Magic 等效果名稱、詛咒選項與所有功能關鍵字，只翻標題及 17 條說明。Quick 的英文說明誤寫「與 Quick 不相容」，譯文依上游 condition 判斷修正為「與 Slow 不相容」。

製作分享只在收到 Action/Beep 的 msg 時翻譯固定句型。人物名、道具名、使用者描述保持原樣，並複製訊息物件後交給本機顯示，不改動傳送或分享資料。一般 Chat 訊息不受此規則影響。

測試涵蓋分層識別值、搜尋輸入、LSCGShare 選項值、英文效果名稱保留，以及分享文字與原始訊息不被改寫。尚未在實際連線遊戲中驗證。

BCX 房間設定的「更多」與主題房間頁面使用獨立的 roomAdmin 字典，只在 ChatAdmin 畫面翻譯繪製文字（含按鈕與提示）。目前四個範本名稱的繪製位置會略過通用查表，只翻譯 BCX 固定的空白／未命名／自動套用提示，保留自訂名稱。房間分類、限制標籤的儲存值、介紹、歡迎詞與範本資料不變。

### C. 繁中用語修正

TW 由 CN 機轉，出現不順的詞時：

- **全域詞彙**：改 [`translations/tw-terms.json`](translations/tw-terms.json)（例：`"信息":"訊息"`）— 對所有字串生效。
- **個別字串**：加到 [`translations/tw-overrides.txt`](translations/tw-overrides.txt)（英文一行、繁中一行）— 只覆寫該句，優先於機轉。

### D. 找出還沒翻的字串

- **官方缺口**：`npm run diff`（需官方原始碼）→ 產生 `reports/missing-cn.md` 與 JSON。預設檢查連線、角色、道具、背景、製作及共用介面；依檔案作用域比對，不再跨檔去重。道具名稱讀取 CSV 第三欄，對話讀取選項及回應兩欄。
- **繁中缺口**：`npm run diff -- --tw` → 產生 `reports/missing-tw.md` 與 JSON，檢查實際產出的 TW 字典；未覆寫的檔案則檢查上游官方 TW。
- **包含單機範圍**：`npm run diff -- --all`（仍排除 KinkyDungeon 目錄）。只產生報告，不會自動翻譯。
- **執行期缺口**：遊戲內 console 執行 `BCTP.missing()` 匯出「畫面上出現、但翻不到的英文」清單，逐條補進 A/B。最多保留 500 筆，`BCTP.clearMissing()` 清除後可重新收集。

### D2. BC 函式掛鉤相容性檢查

本插件透過 ModSDK 掛鉤 10 個 BC 函式：`TranslationAvailable`、`TranslationAssetProcess`、`InformationSheetRun`、`DrawText`、`DrawTextFit`、`DrawTextWrap`、`DynamicDrawText`、`ActivityDictionaryText`、`ChatRoomMessage`、`ChatRoomSendLocal`。其中前兩個屬於 BC 的翻譯模組（`Scripts/Translation.js`），BC 改動翻譯流程時最容易讓掛鉤悄悄失效，因此每週由 `.github/workflows/bc-compat.yml` 比對一次：

- 函式是否還存在、本體雜湊（與 ModSDK 的 `originalHash` 同一算法）是否與 `scripts/bc-compat-baseline.json` 相同。
- 有差異時開一則 `bc-compat` issue；差異內容改變時更新內文並留言，差異全部消失後自動關閉（`scripts/bc-compat-issue.js`）。不阻擋 PR 與部署。
- 本機：`npm run check:bc -- --bc-dir <BC 原始碼>`；確認掛鉤仍正確後加上 `--update` 重寫基準。基準目前為 R135（鏡像 `bondageclub` 分支 `R135` 正式版；R135 之後若再改動 hook 目標，需重新比對並 `--update`）。
- 測試：`scripts/bc-compat.test.js`、`scripts/bc-compat-issue.test.js`（含「基準恰好涵蓋程式實際掛鉤的函式」的檢查）。

這與下方的「Fetch upstream texts」不同：後者比對的是翻譯文本缺漏，這裡檢查的是掛鉤的程式碼。

### D3. BCX 指令字典檢查

執行 `node scripts/audit-bcx-commands.js`，以 `BCX_SRC` 或本機 BCX 原始碼比對指令名稱、簡述與長說明各行，輸出 `reports/bcx-command-audit.json`。目前本機 17 個指令的這些字典項目無缺漏；指令語法與動態執行回覆不在此統計內。BCX 詳細說明使用內部 `BCXDrawTextWrap` 直接呼叫 canvas，仍未接入現有文字 hook，因此字典完整不代表詳細頁已顯示中文。

### E. 官方更新後刷新

在 GitHub 倉庫開啟 **Actions → Fetch upstream texts → Run workflow** 即可抓取，不必在本機執行。預設會抓取 GitHub 鏡像 `bondageclub` 分支的文本，比對目前簡中／繁中缺漏，並在執行摘要顯示來源 commit 與缺漏數量。

- 下載執行結果的 **upstream-texts-and-reports** artifact，取得原始 CSV／TXT、來源記錄及簡繁中缺漏報告。
- 勾選 **refresh_cn**，會另外產生 **refreshed-official-translations** artifact，包含更新後的 `translations/cn/` 及 `official-tw.json`。
- 勾選 **all_texts** 可比對全部文本；預設只比對連線及共用介面。

此 Action 不直接提交翻譯或部署網站；排程（每週二）執行時，若有缺漏會更新一則 `upstream-texts` issue（只改內文），缺漏歸零後自動關閉。工作流程檔需先推送到預設分支，才會顯示 **Run workflow** 按鈕。

以下指令是本機維護的替代方式，也是 Action 使用的相同步驟：

官方改版後先執行 `npm run upstream:fetch`，從 [GitHub 鏡像的 bondageclub 分支](https://github.com/awdrrawd/Bondage-College-Mirror/tree/bondageclub) 更新文本。需要 Git 與網路連線；採用淺層、稀疏抓取，只取 CSV、TXT 和翻譯辨識用的 `Translation.js`，不下載圖片與音訊。來源與 commit 記錄在 `.upstream/source.json`，不會隨插件發布，也不會執行抓回的程式碼。

抓取不會修改現有翻譯。先用 `npm run diff` 檢查缺漏，再視需要執行 `npm run seed`，刷新 `translations/cn/` 與 `official-tw.json`。**未被 cn-extra 覆寫的檔會自動跟上官方**，你的 cn-extra 補充不受影響。這是手動維護指令，遊戲載入與一般建置不會連線抓取上游。

### F. 建置與部署

```bash
npm install
npm run upstream:fetch # 從 GitHub 鏡像抓取／更新文本
npm run seed     # 從官方原始碼種入 CN 翻譯（首次 / 官方改版後）
npm run build    # gen-dict + esbuild 打包 → dist/
npm run diff     # 列出官方尚未翻譯的字串 → reports/missing-cn.md
```

`seed` / `diff` 優先使用環境變數 `BC_UPSTREAM_DIR`，其次使用 `upstream:fetch` 的 checkout。也可自行從 [GitGud 官方倉庫](https://gitgud.io/BondageProjects/Bondage-College) 取得原始碼，再將 `BC_UPSTREAM_DIR` 指向其中含 `Scripts/Translation.js` 的 `BondageClub` 目錄。既有 `.upstream/BondageClub` 與本機舊目錄仍可使用。`build` / `gen` 只讀 `translations/`，不需要上游原始碼。

push 到 `main` 後，GitHub Actions 會自動 `build` 並部署 `dist/` 到 Pages。首次啟用：repo **Settings → Pages → Source** 選 **GitHub Actions**，再手動跑一次 **CI & Pages** workflow。

### G. 自動化與 CI

PR 會執行字庫品質檢查、測試與建置；`main` 驗證成功後才部署 Pages。每週由 Dependabot 提出依賴更新 PR，並有 BC 掛鉤相容性（D2）與上游文本比對（E）兩個排程。本機可執行 `npm run check`。GitHub 必要設定、既有問題基準與檢查範圍見 [docs/automation.md](docs/automation.md)。

---

## 注意事項 / 疑難排解

- **載入時序**：字庫在背景下載，瀏覽器與 Electron 都可能晚於遊戲完成翻譯，靠 `reapply.js` 的快取重建補正。若新增了會在啟動前就被烤進快取的畫面，記得該畫面的翻譯也依賴這步。
- **別手改 `translations/cn/`**：那是 seed 的產物，會被沖掉。所有手改放 `cn-extra/` 或 `mods/`。
- **`<dfn>` 陷阱**：BC 會讀製作屬性 `<dfn>` 的 `textContent` 去組查表 key，所以 dfn 是**延遲翻譯**（等 BC 讀完英文名再翻顯示），且用 `Text_Crafting` 作用域字典避免撞名。動 domObserver 時勿破壞這點。
- **保留變數**：翻譯含 `$value$`、`SourceCharacter`、`{Expression}`、`\n` 等一律原樣保留，否則遊戲填值會壞。
- **KinkyDungeon** 有自己的 i18n，`gen-dict.js` 整個排除，不要往裡補。

---

## 授權與致謝

翻譯內容衍生自 Bondage Club 官方原始碼（含其社群中文翻譯）；BCX / LSCG 動作字典移植自 [Echo 的动作拓展](https://github.com/SugarChain-Studio/echo-activity-ext)。本專案程式碼採 MIT。
