# CHANGELOG

本專案的更新紀錄。README 只描述目前的設計與維護方式，歷次修改內容記在這裡。

## 2026-12 R135 製作（Crafting）畫面補譯與 MISSING TEXT 修正

**修正**
- 載入本插件後，製作畫面可能整頁顯示 `MISSING TEXT IN "Text_Crafting.csv"`：`reapply()` 在 TextCache 第一次建置尚未完成時又呼叫 `buildCache()`，使遊戲正在等待的那次建置作廢。現在未載入完成的快取會等它結束後才重建。

**補譯**
- 製作畫面的道具／鎖格子：插件晚於畫面載入或切換語言時，已畫好的道具名現在會跟著更新（直接取遊戲資產描述）。
- 圖層調整畫面的圖層名：遊戲直接印內部代號，改查 `LayerNames` 表（表中沒有的圖層仍保留代號）。
- 製作提示框「私有」欄的 `True`／`False`。
- R135 新增的 `Unblacklist`、`Unghost`，並更新 `text-keys.json`。

## 2026-12 統一 UserScript 標頭與安裝方式

- 載入器 1.2：`@match` 改為四個遊戲網址，並排除 changelog 頁面。
- 根目錄與 Pages 新增 `loader.user.js`（原檔名保留，既有安裝照常更新）。
- README 補上書籤安裝。

## 2026-12 修正 LSCG 前後綴語言、查表誤中內建屬性；改用遊戲內建 ModSDK

**修正**
- LSCG 設定文字的前後綴替換先前不判斷語言：非中文介面會出現中文，繁中介面出現簡中。字串移到 `translations/ui/surfaces.json`，只在 CN／TW 套用。
- 畫面文字剛好是 `constructor`、`toString` 等名稱時，查表會拿到 JavaScript 內建函式。字庫載入時移除表格原型。
- ECHS／GGC 卸除 canvas 包裝時，不再一併刪掉其他插件包在上層的函式。
- BCX 日誌的簡中「身分」改為「身份」。

**變更**
- 移除從 jsDelivr 下載 ModSDK 的後備路徑，改用遊戲內建版本（R128 起）。
- 載入器 1.1：新增 `@homepageURL`、`@supportURL`，`@updateURL` 改指向 Pages 上的 `.meta.js`。
- 收攏重複的字串、DOM、log 與鏡像抓取工具。
- 測試移除只核對上游文案、固定數量與設定檔字串的斷言；`npm test` 改為執行 `scripts/*.test.js`。

## 2026-12 確認「來源不明動作」為 BCAR+，補齊 208 句自動反應與固定訊息翻譯

**來源確認**：`translations/mods/unknown/actions.json` 原有的 4 句（舔耳、梳頭、摸頭反應）逐句出現在 [DrBranestawm/BCAR](https://github.com/DrBranestawm/BCAR) 的 `script/bcar.js`（`typeAction`，貓／狗／狐狸三組），正式版與 `bcarBeta.js` 的句庫完全相同。BCAR+ 的 `ActivityBeeper()` 在被碰時以 `Content: "Beep"`、`Tag: "Beep"` 送出已替換好名字與代名詞的句子。

**補齊翻譯**：
- `translations/mods/unknown/` 改名為 `translations/mods/bcar/`（`actions.json`、`README.md`），建置期的字庫鍵由 `surfaces.unknownActions` 改為 `surfaces.bcarActions`，`gen-dict.js`、`src/mods/index.js`、測試與 README 同步改名。
- `actions.json` 由 4 條補到 219 條：BCAR 全部 208 個不重複的自動反應模板（3 種動物 × 9 種觸碰，貓 73／狗 56／狐狸 103 句去重），加上 11 條固定訊息（晃耳朵、搖尾巴、扇／扑扇翅膀、`/fly`／`/land`、無翅膀飛行、被道具壓住無法飛行、被鍊子拖回地面、因自己的／被破壞的高潮而沒能離開）。
- 代名詞處理：`%POSSESSIVE%`／`%PRONOUN%`／`%INTENSIVE%`（BCAR 只有 his／her／their 三組）只作比對，譯文改用名字，不出現他／她。例如 `%NAME%'s ears flop adorably as %OPP_NAME% pets %INTENSIVE%.` 譯為「%OPP_NAME%摸著%NAME%，%NAME%的耳朵可愛地垂了下來。」。`%ITEM%`（道具英文描述）原樣保留。
- 既有 4 條的調整：舔耳那條的鍵由 `%OPP_POSSESSIVE%` 改為 BCAR 原文的 `%POSSESSIVE%`（被舔的是 `%NAME%` 自己的耳朵，本來就不是對方的）；`%NAME% 朝…` 去掉名字後的多餘空格，與其他條目一致。其餘譯文不變。
- README：「支援的插件」表新增 BCAR+ 並連到 `DrBranestawm/BCAR`，目錄結構說明與 mod 說明同步更新。

**修正：`Tag: "Beep"` 的訊息先前不會被翻譯**：`ChatRoomMessage` hook 對 `Content: "Beep"` 只找 `Tag: "msg"`。多數 mod 的 Beep 訊息是 `[{Tag:"Beep",Text:"msg"}, …, {Tag:"msg",Text:<句子>}]`，所以沒問題；但 BCAR+ 的自動反應與飛行警告只送 `[{Tag:"Beep",Text:<句子>}]`，找不到 `msg` 就整則略過。現在找不到 `msg` 時會退而求其次找 `Tag: "Beep"` 且 `Text` 不是 `"msg"` 的那一筆。行為不變的部分：有 `msg` 的訊息照舊；`Beep`／`Biep`／`Sonner` → `"msg"` 的本地化佔位項不會被動到；翻譯仍作用在複製出來的訊息，不改動收到的原物件。

**注意事項**：`%OPP_NAME%` 比對任意文字，而模板依檔案順序「先符合者勝」。`… as %OPP_NAME% delicately licks %POSSESSIVE% ear.` 會被較寬鬆的 `… as %OPP_NAME% licks %POSSESSIVE% ear.` 搶先比對成 `%OPP_NAME% = "爱丽丝 delicately"`，因此前者排在前面；新增模板若只是另一句多了副詞，也要排在前面（README 已註明）。

**測試**：`scripts/surfaces.test.js` 的 BCAR 測試改為逐條驗證——佔位符合法、譯文不含代名詞佔位符、`her`／`his`／`their` 三組各自能還原、括號與前後空白保留、中文名字不經 OpenCC，且不被 `lscgMessages`／`necklaceActions`／製作分享搶先比對，也不被 `bcarActions` 內較前面的模板遮蔽。`scripts/runtime.test.js` 新增 `Tag: "Beep"` 訊息被翻譯、原物件不被改寫、`msg` 本地化佔位項不被動到、未知文字原樣放行。`npm run check` 通過（157 項測試）。

**尚未涵蓋**：BCAR+ 的設定畫面、`/bcar` 指令說明與 `ChatRoomSendLocal` 本機提示；移除道具時送給對方的悄悄話通知。**未在實際連線遊戲中驗證畫面**（尤其是 `Tag: "Beep"` 的接收路徑，目前僅以單元測試與 BC 的 Beep 訊息格式推定）。

## 2026-12 對齊 R135 正式版：掛鉤基準改為 R135、修正 `/help` 標題殘留 `<strong>` 標籤

**背景**：鏡像 `bondageclub` 分支已由 `R135Beta2` 更新為 `GameVersion = "R135"` 正式版，逐項對照 R135 `CHANGELOG.md` 與原始碼。

**掛鉤（hook）檢查**：`npm run check:bc` 對 R135 正式版回報 10 個 hook 目標全部存在，雜湊與 R135Beta2 基準完全一致（`DrawText`、`InformationSheetRun` 等 beta 期間的變動在正式版未再變）；`scripts/bc-compat-baseline.json` 的 `gameVersion` 由 `R135Beta2` 更新為 `R135`，函式雜湊不變，不需改任何 hook 程式。

**CHANGELOG 影響評估**：
- 有影響：「Rama - Get rid of all remaining `innerHTML` usage where possible」（#7113）。`/help` 標題改以 `<strong>` 元素包住 `TextGet("CommandHelp")`，因此 `CommandHelp` 的英文由 `<strong>Help: KeyWord</strong>` 變成純文字 `Help: KeyWord`。官方 CN 檔仍是舊鍵 `<strong>帮助: 关键词</strong>`，新英文對不上而顯示英文；若硬套舊譯文則會把字面 `<strong>` 印在聊天室。
- 無影響：`DrawCharacter` 目標 canvas 一致化（#7068）——外掛不 hook `DrawCharacter`，`bcxCanvas.js` 只包 `InformationSheetRun`；`ChatRoomGetCharacter` 名稱解析、`Fix missing-text warnings after names in translated chat actions`（#6995）——`ChatRoomMessage`／`ActivityDictionaryText` 雜湊未變；資訊頁排版調整（#6996、#7011）——`InformationSheetRun` 雜湊未變；`Refined and completed Bondage Club Chinese translation`（#7014）——`npm run diff`／`npm run diff -- --tw` 皆 0 缺漏。

**修正**：
- `translations/text-keys.json`：重新執行 `npm run upstream:keys`。除 `CommandHelp` 外，`FriendRequestMessage`、`TileTypeNameFloorExterior` 僅是移除尾端空白，既有譯文以 trim 後的英文比對，不受影響。
- `translations/cn-extra/Screens/Online/ChatRoom/Text_ChatRoom.txt`：新增 `Help: KeyWord` → `帮助: 关键词`（TW 由 OpenCC 轉出）。舊的 `<strong>…</strong>` 條目留在官方 CN 鏡像中，下次 `npm run seed` 後由官方自行清掉。
- 測試：`scripts/coverage.test.js` 新增「`CommandHelp` 為純文字且 CN／TW 譯文不含字面標籤」。`npm run check` 通過（157 項測試），`npm run diff` CN／TW 皆 0 缺漏。

**注意**：僅支援 R135；未在實際連線遊戲中驗證畫面。

## 2026-12 對齊 R135：識別鍵英文、掛鉤基準與頭盔選項逐鍵覆寫

**背景**：以鏡像 `bondageclub` 分支（`GameVersion = "R135Beta2"`）對照 R134 逐項檢查外掛依賴的遊戲內部。上一輪（upstream-texts #50）刻意讓 12 個英文被改動的識別鍵維持 R134 的英文，等 R135 正式版再轉換；本次即為該轉換，並處理當時記下的已知限制。

**掛鉤（hook）檢查**：10 個 hook 目標在 R135 全部存在、簽名相容，`npm run check:bc` 回報 2 項雜湊變動，逐一比對 R134 原始碼後皆不需改程式：
- `DrawText`：新增第 6 個參數 `canvas = MainCanvas`（可畫到其他 canvas），行為對 `MainCanvas` 不變。外掛只改 `args[0]` 並把整個 `args` 原樣交給 `next`，第 6 個參數會被保留；`scripts/runtime.test.js` 新增斷言鎖住這點。`DrawTextFit`／`DrawTextWrap`／`DynamicDrawText` 雜湊未變。
- `InformationSheetRun`：R134 起就是 DOM 版畫面，這次只有內部 `DrawCharacter(C, 0, 0, 1, true, ctx)` 改成 options 物件。`bcxCanvas.js` 以最外層（優先序 1000）包住它、只在 BCX 子畫面時暫換 `MainCanvas.fillText`，語意不變。
- 另外比對外掛直接讀取的其他 BC 全域（`AssetLoadDescription` 等 17 個），只有 `AssetLoadDescription` 的 `CommonFetch` 呼叫換行，無影響。
- `scripts/bc-compat-baseline.json` 由 R134 更新為 R135Beta2。

**修正**：
- `translations/text-keys.json`：重新執行 `npm run upstream:keys`。12 個鍵轉為 R135 英文——資訊頁稱謂 5 個（`TrialBy`／`CollaredBy`／`DatingWith`／`EngagedWith`／`MarriedWith` 變成帶 `$name`）、蛾翅選項 6 個、筆記型電腦選單 1 個。**不同步的後果**：R135 以 `TextSubstitute("TrialBy", { $name })` 顯示，舊快照會讓這些鍵對到不含 `$name` 的舊譯文（`试用期，主人是`），畫面上主人／對象的名字會直接消失；官方 TW 的 `試用由`／`頸圈由` 也有同樣缺陷，本外掛的 `cn-extra`（`正在被$name试用` 等）才是正確的。
- 新增 `translations/key-overrides.json` 與 `applyKeyOverrides()`（`scripts/lib/textKeys.js`、`scripts/gen-dict.js`）：逐識別鍵指定 CN／TW 譯文，只作用於該 CSV 範圍內存在的鍵，優先於以英文查表的結果。首條：`HatSalletOptionh0`（頭盔「後方頭髮」選項 `In`，與 `Out`＝露出成對）譯為「收入」，不再套用共用英文 `In` → 「阴道／陰道」。這解決了上一輪「已知限制」的第一項；DOM 全域字典（`base`）的 `In` 仍維持原樣。
- 測試：`scripts/coverage.test.js` 的稱謂預期改為含 `$name` 的新英文並斷言譯文保留 `$name`（上一輪已預告）；新增「text-keys 與 R135 CSV 佔位符一致」「逐鍵覆寫」「Sallet 選項」三項。`npm run check` 通過（149 項測試）。

**結果**：`npm run diff`／`npm run diff -- --tw` 皆為 0 缺漏（上一輪殘留的 `Dust & Spiral` 隨識別鍵轉換消失）。

**注意**：此轉換之後，**R134 客戶端**會對到帶 `$name` 的稱謂譯文而顯示字面 `$name`，且蛾翅選項會錯位；僅在線上版本已是 R135 時合併。若仍需同時支援 R134，需要依 `GameVersion` 分流的字典（本次未做）。以上皆未在實際連線遊戲中驗證畫面。
## 2026-12 修正 SYNAPSE 面板重繪時的英文閃爍

核對版本 0.2.42。

**問題**：SYNAPSE 主面板每 30 秒、以及每次紀錄變動後都會 `replaceChildren()` 整個重建；新節點先以英文畫出，翻譯排在 `requestIdleCallback`（最長等 200 ms），所以每次重繪都閃一下英文。新開的獨立面板則要等 500 ms 輪詢才被發現。

**修正**（`src/mods/modDom.js`、`src/mods/idleBatch.js`）：
- 改用 `requestAnimationFrame` 批次翻譯（與 LSCG 設定頁相同），在瀏覽器下一次繪製前完成，不再出現英文畫面。
- 新增節點整棵子樹一次走訪，程式碼與略過區（聊天室、輸入框）整塊跳過；以往每個元素各排一個佇列項目，每次重繪約 13 個排程縮為 1 個，屬性讀取約減為 38%。
- 翻譯自己寫入造成的 mutation 紀錄於批次結束後丟棄，不再為自己的寫入再跑一輪；批次開頭先收下其他 frame callback 留下的真實變動，不漏翻。
- 以 `<body>` 直屬子節點的 childList 觀察即時發現／釋放面板（500 ms 輪詢保留作後備），新面板開啟當下就翻譯。
- 補漏：`Intuition`、`BCU // LEASH`、旗標提案等沒有 id／class 的浮動提示（僅 inline `z-index: 99996/99999`），以往不在掃描範圍，現已納入。
- `createFrameBatchProcessor` 新增選用的 `hooks.before / hooks.after`。

**測試**：新增 hub 重繪（單一 frame、翻完不再排程）、無標記提示與即時發現／釋放的測試，以及 hooks 測試；測試用的 env 補上 `requestAnimationFrame`。

## 2026-12 修正 SYNAPSE 日誌、補聊天訊息翻譯

核對版本 0.2.42。

**修正**：
- 日誌收集數顯示「99/99」：模板內同名佔位符 `{length}` 後者覆蓋前者；共 7 條詞條改用不同名稱，並新增測試防止再犯。
- 日誌分類標題（`CLASSIFIED · 0/10` 等）與收到筆記的 `JOURNAL · …` 標頭未翻。
- `/synapse` 多行輸出被寬鬆模板併成一行：改為先逐行翻譯。
- 繁中用詞：「真即時間」「映象」「賬號」「對不上賬」。

**新增**：
- 注意力檢測、調教抄寫與指令台詞：保留要照打的英文原句，後面附中文。
- 強制表情訊息（`translations/mods/synapse/emotes.json`）：整句相符才在顯示端翻譯，送出內容不變。
- 故障指令字詞、解除限制／入侵到期／架構師修復等動態通知。

**不翻**：`/synapse` 指令本身、輸入框預填字詞（判定依賴該英文字）、接管與改寫後代替玩家送出的發言。

**限制**：以單元測試與模擬環境驗證，未在實際連線遊戲中驗證。

## 2026-12 完善 SYNAPSE 翻譯（指南、數值說明、組合字串）

**背景**：實機畫面仍有大量英文：指南與數值說明整段未翻、特質效果只翻到前綴、上鎖按鈕（🔒）與按鈕／標題缺詞。核對版本仍為 0.2.42。

**原因**：
- 指南與數值說明把「是什麼／提升／降低／作用」串成單一文字節點，字典只有分句。
- `{stat}: {value}` 之類的寬鬆模板比對到整段 innerHTML，吞掉 `<b>Raised by: </b>…`。
- 模板先於前綴標記比對，`🔒 …`、`▸ …` 被當成擷取值的一部分。
- `a; b`、`a · b` 清單沒有逐項翻譯。

**修正**：
- `translations/mods/synapse/ui.json`：補按鈕、全大寫標題、等級／層級／測試信號名稱、稱號、特質名稱（顏色）、指南整段與組合字串；特質效果模板改用 `{#n}`。
- `src/mods/modSurfaces.js`：`🔒` 列為前綴標記；帶標記且其餘部分是完整詞條時優先於模板；`allowPartialLists` 可指定分隔符；全為已知詞條的清單優先於模板。
- `src/mods/modDom.js`、`src/mods/synapse.js`：SYNAPSE 只以 `; `、` · ` 拆清單（避免拆壞含逗號的長句），且不做 innerHTML 整段比對。
- `scripts/modSurfaces.test.js`：新增組合字串回歸測試。

**限制**：以模擬遊戲環境渲染面板驗證，未在實際連線遊戲中驗證；調教程式執行中視窗、接觸（Reach）選單與挑戰流程未逐一渲染。刻意不翻的項目不變。

## 2026-12 新增 SYNAPSE（Behavioral Compliance Initiative）翻譯

**來源**：[sm-studios-group/synapse-bc](https://gitlab.com/sm-studios-group/synapse-bc)（核對版本 0.2.42，ModSDK 登錄名稱 `SYNAPSE`）。SYNAPSE 是以 TypeScript 寫成的 RPG 插件，介面全是自建 DOM 面板，聊天室內只有 `[BCI] …` 本機通知。

**新增**：
- `translations/mods/synapse/ui.json`：1,400 餘條簡中來源（同意頁、主面板各分頁、指南、日誌與傳訊、調教程式與模擬器、挑戰／入侵／世系／整合流程、故障提示、固件、指令說明），繁中由 OpenCC 與既有詞彙表生成。含 `{name}` 佔位符的模板；英文複數後綴（`signal{x1}`）展開為單／複數兩條鍵。
- `scripts/gen-dict.js`：`synapse` 併入專屬字庫 `surfaces.<語言>.synapse`，不進全域 `modMenu`。
- `src/mods/modDom.js`：新增 `isSynapseLoaded` 與 `synapse` DOM 配接器，只觀察 SYNAPSE 自己建立的面板，跳過聊天記錄與輸入框。
- `src/mods/synapse.js`、`src/mods/index.js`：`ChatRoomSendLocal` 的 `[BCI]` 通知與耳語行，保留外層標記並重新跳脫。
- `scripts/modSurfaces.test.js`：字庫唯一鍵／佔位符／TW 檢查納入 synapse；新增面板僅在 SYNAPSE 載入時翻譯、輸入值與聊天不動、語言切換與還原、通知包裝測試。

**刻意不翻**：需要玩家照打的檢測短語與台詞、送進聊天室的動作旁白與強制短語、架構師專用面板、證書驗證錯誤原因。

**限制**：未在實際連線遊戲中驗證畫面。部分句子由多個片段組成（例如已識別信號清單），整段不吻合時保持原文；SYNAPSE 的 Toast 通知（非聊天室畫面）尚未涵蓋。上游改版後需重新抽取並比對。

## 2026-12 補兩句來源不明動作、新增 EBC（EmeryBC）互動訊息翻譯

**來源不明動作**：`translations/mods/unknown/actions.json` 新增兩句梳理頭髮／摸頭的反應訊息，玩家 ID 一律以佔位符表示（`Lucy` → `%NAME%`、對象 → `%OPP_NAME%`、`her` → `%POSSESSIVE%`），來源確認前不歸入任何 mod：

- `%NAME% twitches %POSSESSIVE% ears in delight as %OPP_NAME% smooths out tangles in %POSSESSIVE% hair.`
- `%NAME% leans into %OPP_NAME%'s hand, enjoying the gentle petting on %POSSESSIVE% head.`

聊天記錄中的外層括號是遊戲替 Action 加的，不屬於字串，字典鍵不含括號。`scripts/surfaces.test.js` 的 `fill` 補上 `%POSSESSIVE%`，並新增含括號原句、不同玩家 ID（含繁中 ID）的斷言。

**EBC 互動訊息**：
- EBC 的 `Action` 把「玩家名＋句子」整串放在 `Content`，Dictionary 只有固定的 `MISSING TEXT IN "Interface.csv": ` tag，現有 `ChatRoomMessage` 路徑（以 tag＋`Content` 找模板）對不上，因此新增 `src/mods/ebcMessages.js`：只在收到時複製訊息並翻成本機顯示，送出內容不變；整句完全相符才翻，沒有 EBC tag 的 Action 與一般 Chat 不處理。
- 新增 `translations/mods/ebc/actions.json`（26 條：快速動作 Spank／Pat／Kiss…、站位、玩具控制、黃／紅安全詞、防束縛預設句、預設按鈕）與 `emotes.json`（75 條：Kitty 互動、姿勢、懲罰、反應、牽繩、抗拒與預設離場）；EBC 寫死的對象名 `Emery` 以 `%OPP_NAME%` 比對。`gen-dict` 併入 `surfaces.ebcActions`／`ebcEmotes`，TW 由 OpenCC 產生。
- 新增 `scripts/ebc.test.js`（併入 `npm test`）：佔位符保留、任意玩家 ID、不修改原訊息、語言與 tag 限定、近似句不翻。
- **刻意不翻**：玩家自訂的按鈕 emote、announce、場景／姿勢組合文字、含動態姿勢名的 `guides … .`、本機 `[EBC]` 記錄與 UI。
- 尚未在實際連線遊戲中驗證畫面；Emote 的內容格式依 EBC 原始碼註解判斷（BC 自行加上送出者名字）。

## 2026-12 新增「來源不明動作」專區，補上舔耳反應訊息兩句

**背景**：聊天室出現 `%NAME% nuzzles closer to %OPP_NAME%, savoring the ear lick.` 與 `%NAME%'s ear twitches with delight as %OPP_NAME% licks %OPP_POSSESSIVE% ear.` 兩句未翻譯（`%NAME%`／`%OPP_NAME%` 為執行期才填入的玩家 ID，`%OPP_POSSESSIVE%` 為 her／his／their／its）。

**查證**：
- 兩句不在 R134 原始碼（`ActivityDictionary.csv` 只有 `ChatOther-ItemEars-Lick` = `SourceCharacter licks TargetCharacter's ear.`，CN／TW 皆已有譯文；`diff-upstream --all` 對 ActivityDictionary 回報 0 缺漏），也不在 LSCG、SCE 或本專案任何字庫，所以不是遊戲改版沒抓到，而是來源 mod 的反應訊息一直沒被收錄。
- 訊息內的玩家 ID 已被替換成實際名稱（對應 `%NAME%`／`%OPP_NAME%`，每場聊天都不同，不可寫死），無法走 `SourceCharacter`／`TargetCharacter` 模板查表；現有 `ChatRoomMessage` hook 對這類已填名訊息只有 `%NAME%`／`%OPP_NAME%` 轉正規式一條路。
- 結論：**漏收錄字串**，不是翻譯管線的做法錯誤。

**修正**：
- 新增 `translations/mods/unknown/actions.json`（附 `README.md`）專放來源未確認的動作訊息，不與 LSCG／BCX 等已確認來源的字典混雜；`gen-dict` 併入字庫的 `surfaces.unknownActions`，TW 由 OpenCC 產生。
- `src/mods/index.js` 的 `Action`／`Beep` 路徑在 `lscgMessages` 之後查 `unknownActions`。
- 查出來源後，把條目搬到該 mod 的字典並從 `unknown/actions.json` 刪除即可。
- `scripts/surfaces.test.js` 新增專區測試（用任意玩家 ID（含簡體字 ID，確認名稱不經 OpenCC）與四種代名詞逐條驗證，確認字典只含佔位符、未混入 `lscgMessages`）。

## 2026-12 補齊 R135 上游文本缺漏（upstream-texts #50）

**背景**：每週的 `Fetch upstream texts` 以鏡像 `bondageclub` 分支（`GameVersion = "R135Alpha3"`）比對，回報 CN／TW 各缺 452 筆、分布在 9 個檔案；目前線上遊戲為 R134，需要確認補入不會讓 R134 顯示錯誤。

**判斷**：翻譯字串以「CSV 識別鍵」查表（R133 起），而 `text-keys.json` 保存的是識別鍵對應的英文。R134 與 R135 之間有 12 個識別鍵的英文被改動（蛾翅選項 6 個、筆記型電腦選單 1 個、資訊頁稱謂 5 個，後者新增 `$name`）。若直接把 `text-keys.json` 整份換成 R135，這些鍵在 R134 會套到別的選項或出現多餘的 `$name`。因此：

- `translations/text-keys.json`：以 R135Alpha3 為基礎補入新增的識別鍵（AssetStrings、LayerNames、ColorGroups、ChatRoom 等共 639 個），同時移除上一輪預覽版殘留、R134／R135 皆不存在的 41 個 LayerNames 鍵；**英文有改動的 12 個鍵維持 R134 的英文**，待 R135 正式版後重新執行 `npm run upstream:keys` 即可轉換。
- `translations/cn-extra/**`：補入 370 筆新譯文（AssetStrings、LayerNames、Female3DCG、ColorGroups、Text_ChatRoom、Text_InformationSheet、Text_Preference、Text_Title、Text_ChatAdmin、Text_Crafting）。資訊頁的 `$name` 版本稱謂沿用官方 R135 CN，目前不會被 R134 使用，只是預先放好。
- `translations/tw-overrides.txt`：`Gamepad`、`Connectors`、`Connectors Reflection` 的台灣用語。TW 其餘部分仍由 OpenCC 產生。

**結果**：`npm run diff`／`npm run diff -- --tw` 由 452 筆降到各 1 筆（`Dust & Spiral`，即上述蛾翅選項在 R134 與 R135 的差異，等 R135 正式版同步識別鍵後會消失）。`npm run check` 通過（141 項測試）。

- `.github/workflows/fetch-upstream.yml`：比對前先在 runner 上執行 `npm run upstream:keys`（不 commit），避免新識別鍵被誤報為缺漏，英文被上游改動的鍵也會以新英文檢查。

**已知限制**：

- 新的 `HatSalletOptionh0`（英文 `In`）會套用既有的 `In → 阴道`，因為字庫以英文為單位，無法逐鍵區分。目前線上版本沒有此選項；R135 發布前需要逐鍵覆寫機制或改用不同的處理。
- 官方 CN 檔較舊的 `translations/cn/` 種子未重新匯入（`npm run seed`），本次只用 `cn-extra` 補缺。
- R135 正式版同步識別鍵（`npm run upstream:keys`）後，`scripts/coverage.test.js` 中 InformationSheet 稱謂（`TrialBy` 等）的預期值要改成含 `$name` 的新譯文，否則該測試會失敗。
- 以上皆未在實際連線遊戲中驗證畫面。

## 2026-12 文件校對與低風險安全加固

**文件**：

- `README.md`：修正 `Build & Deploy` 為實際的 workflow 名稱 `CI & Pages`；補齊目錄結構（`translations/ui`、`text-keys.json`、`src/` 與 `scripts/` 現況、`.github/`、`docs/`）；說明 `bc-translation-patch.console.js`；Fetch upstream 排程會更新 `upstream-texts` issue；ECHS「尚未涵蓋」改為與已補的說明頁／私人旁白一致；原本錯置在「授權與致謝」之後的「DOM 補譯」「BCX 指令字典檢查」與重複的「自動化設定」，移回維護指南（B2／D3／G）。修正混入的簡體字（`旧`、`选项`、`房间`）。
- `docs/automation.md`：移除過時的「22 項測試」「目前只寫在本機，未替你 commit／push」「尚未在 GitHub runner 執行」；補上 `check-generated.js` 與工作流程名稱。
- `docs/architecture-review.md`、`docs/architecture.html`：測試數（55→141）、字庫大小、日期更新；補上 ECHS／Littlish／GGC／SCE 的專屬表面層；移除「本次」「本輪」等隨時間失真的說法。
- `docs/try-catch-audit-2026-12-08.md`：已完成而仍留著刪除線的待辦併入「已修」；修正 `BCTP.getMissing()`（實際為 `BCTP.missing()`）、抓不到的行號與重複計數。
- `CHANGELOG.md`：補上遺失的 GGC 環形選單條目標題、依時間倒序排列、移除已被後續修正取代的「限制」。
- `docs/bcplus-translation.md`、`docs/r133-translation.md`：修正簡體字、補上 BC+ 0.14.0 紀錄、標明缺譯數為當時快照。

**安全加固（低風險）**：

- `package-lock.json`：`css-what` 8.0.0 → 8.1.0，修正 `npm audit` 的 1 個中度弱點（僅開發依賴，經由 linkedom；執行期與發布內容不受影響）。
- `.github/workflows/fetch-upstream.yml`：複製上游文本進可下載 artifact 時略過符號連結。
- `scripts/fetch-upstream.js`、`fetch-bcplus.js`、`fetch-sce.js`：以 `core.symlinks=false` 取得上游，clone 加 `--no-recurse-submodules`。
- `.gitignore`：加入 `.env*`、`*.pem`、`*.key`。

**驗證**：`npm run check` 通過（141 項測試）；三支抓取腳本已對實際鏡像執行確認可用。未改動任何執行期程式（`src/`）與翻譯內容。

## 2026-12 收斂過廣的 catch，並統一文件目錄

**問題**：`bc-compat-issue.js` 建立 label 的 `catch` 不分原因全部忽略，權限不足或 `gh` 未登入都被吞掉；`check-bc-compat.js` 解析失敗只留下 script 模式的錯誤。另外文件分散在 `DOCS/` 與 `docs/`，在 Windows／macOS 等不分大小寫的檔案系統上會互相衝突。

**修正**：

- `scripts/bc-compat-issue.js`：只忽略「label 已存在」，其他錯誤輸出警告。
- `scripts/check-bc-compat.js`：script 與 module 兩種解析錯誤都記錄。
- 補測試：label 錯誤分類、解析錯誤雙訊息、`retry()` 成功後清除舊錯誤。
- `DOCS/` 內容全部移到 `docs/`，同步更新 README、`architecture.test.js`、`architecture.html`、`automation.md` 的路徑。
- 稽核文件 `docs/try-catch-audit-2026-12-08.md` 更新處理進度。

## 2026-11 修正 GGC 動作按鈕完全不翻譯

**問題**：GGC 加進 BC 對話框的動作按鈕（`Place yourself at...`、`Step away from the group`、`Skirmish`、`Steal`、`Give Item`、`Look at phone`、內衣 `Raise/Lower …`）全部維持英文，即使 `dialog.json` 已有對應詞條。

**原因**：`modDom.js` 的 `galiaDialog` adapter 以元素 `id` 含 `GGCSkirmish` / `GGCSteal` / `GGCGivePhone` 找根節點，但 BC 的 `ElementButton` 為按鈕自動產生 id（如 `a2i1`），GGC 註冊的動作名稱（`GGCStand_choose`）只在 `name` 屬性裡。選擇器從來沒有命中任何按鈕，adapter 等於沒作用；`dialog-inventory` 觀察器也不涵蓋這些按鈕。

**修正**：

- `src/mods/modDom.js`：`galiaDialog` 的根節點改為 `button[name^="GGC"]`（涵蓋 `GGCStand_*`、`GGCPanties_*`、`GGCSkirmish`、`GGCStealPhone`、`GGCStealItem`、`GGCGivePhone`、`GGCLookPhone`），保留原 id 選擇器作為舊版後備。非 GGC 按鈕不受影響。
- `scripts/galia.test.js`：新增回歸測試，使用實際按鈕結構（`id="a2i1" name="GGCStand_choose"`）；修正前失敗、修正後通過，並驗證非 GGC 按鈕不翻、卸載後還原。

**限制**：站位選單的狀態列文字（`Choose a position or pose.`）仍需在遊戲內確認；尚未在實際連線遊戲中驗證。

## 2026-11 SCE 設定頁補譯與撞詞修正

**問題**：

- SCE 設定頁中間的項目（六個勾選項、`📺 Players` 按鈕、`Switched off this session` 狀態列、重置後的 `done.`、衣櫃的 `Put on` 與結果列）全部翻不到。查過遊戲的 `Drawing.js`：`DrawCheckbox`／`DrawButton` 內部本來就走 `DrawText`／`DrawTextFit`，hook 攔得到，原因是字庫缺詞，不是 ECHS 那種 `fillText` 直繪。
- 服裝／動作列表頁的「選項名: 值1, 值2」只翻得到逗號前的名稱，值列表維持英文。
- SCE 詞條原本全部併入全域 `modMenu`，且排序在 LSCG 之後，造成 `Collar`（項圈→領子）、`Body`（身體→機身）、`Scarf`、`Bless` 覆蓋了 LSCG 的譯法，對所有 LSCG 使用者都生效。

**修正**：

- `translations/mods/sce/sce.txt`：補齊上述字串；隨版本號、數量、清單變動的字串改用 `{name}`／`{list}`／`{#n}` 範本（含設定頁標題的版本號與動作數量，原本寫死在 `lookup.js` 的中文規則移除，TW 由 OpenCC 產生）。
- `scripts/gen-dict.js`：SCE 的標籤類詞條改輸出到 `surfaces.<語言>.sce`，不再進全域 `modMenu`；只有 `SourceCharacter ...` 等聊天句型留在 `modMenu`（句型唯一、無撞詞風險）。
- `src/mods/lookup.js`：SCE 字典只在 `window.SCELoaded` 存在時生效，優先序低於其他 mod 字典；僅在 SCE 自己的設定頁與 Preference 以外的畫面，SCE 的精確詞才優先。`a (b)`／`a: b` 的兩側改為可遞迴（SCE 載入時，最多兩層），逗號清單逐項翻譯，不認得的項目保留原文。`ActivityDictionaryText` 的後備路徑加入 SCE 動作標籤。
- `src/mods/modSurfaces.js`：新增 `allowPartialLists()`，讓指定字典的清單捕獲可逐項翻譯（其餘字典行為不變）。
- `src/mods/preferenceScreen.js`（新）：判斷目前開啟的是哪個擴充設定頁，ECHS 的 `isEchsScreen` 改共用。
- `translations/tw-terms.json`：`史萊姆服裝擴充套件`→`史萊姆服裝擴展`。
- 測試：`scripts/sce.test.js` 擴充為 8 項（未載入 SCE 時不翻、LSCG 撞詞、設定頁各字串、清單、衣櫃列、版本範本、CN/TW 佔位符一致）。

**行為變更**：未安裝 SCE 的使用者不再看到 SCE 詞條；LSCG 的 `Collar`／`Body` 等詞恢復為 LSCG 譯法。

**未涵蓋**：`ToastManager` 通知（更新提示、「Put back what the game had dropped」）、眼睛發光點的 tooltip、`tv.js`。同時載入 LSCG 時，Preference 以外畫面的 `Collar` 一律採 SCE 譯法。尚未在實際連線遊戲中驗證。


## 2026-11 新增 SCE（Slime Clothing Extension）翻譯

**範圍**：鏡像倉庫新增的 `sce` 分支（SCE v1.8.16，`sce.js` / `activities.js` / `clothes/clothes.json`，作者 SlimeQueenSamantha）。從 `clothes/clothes.json` 取出 23 個服裝的名稱、28 筆選項／模組文字（款式、花紋、領子、腰帶等）與 42 筆染色圖層名；從 `activities.js` 的 `DEFS` 取出 53 個新動作的選單標籤與 71 筆聊天動作句型（含 `SourceCharacter`/`DestinationCharacter`/`TargetCharacter`/`PronounPossessive`/`PronounObject`/`TargetPronounObject`/`TargetPronounPossessive` 標記）；另補上設定頁（Settings > Extensions > Slime Clothing Extension）開關、按鈕與三個說明子頁的固定文字。

**新增**：

- `scripts/fetch-sce.js`（`npm run upstream:sce`）：淺層、單分支 clone `sce` 分支到 `.upstream/sce`，寫入 `.upstream/sce-source.json`。只抓取文字，不執行來源腳本。
- `translations/mods/sce/sce.txt`：上述所有詞條，走既有的 `modMenu` 管線（`DrawText` 系列 hook 與 `ActivityDictionaryText` / `ChatRoomMessage` 的動作字典共用這份字典，無需新增 mod 專用 surface 或 observer）。
- `src/mods/lookup.js`：新增兩個動態規則，比對設定頁標題裡隨版本號／動作數量變動的字串（`- Slime Clothing Extension - v{版本}`、`- Slime Clothing Extension: activities ({數量}) -`），避免每次 SCE 更新版本號就得手動改字典；CN/TW 各自寫死，不經 OpenCC。
- 測試：`scripts/sce.test.js`。

**修正**：CI 的 `script-purity.test.js`（CN 表不得含繁體字）抓到「幣」「欄」兩個繁體字混入 CN 詞條（Gohei 相關 9 筆、設定頁說明 1 筆），已改回簡體「币」「栏」；TW 版維持交給 OpenCC 自動轉換，不在來源檔手寫。

**不翻譯**：SCE 自訂道具／分組代碼（`Slime...`、`..._SCE`）、`CONTRIBUTING.md`、`install.html`、`news.json`（版本記錄）、`tv.js`／`tv-relay.html`（HD TV 與隨身音響功能尚未納入，之後有需要再補）。

**限制**（已於「2026-11 SCE 設定頁補譯與撞詞修正」處理，見上方條目）：SCE 的服裝選項、染色圖層與動作文字是未走遊戲原生 CSV 管線的英文字串。


## 2026-11 GGC 環形選單與鎖定畫面日期補譯

**問題**：角色身上的 GGC 環形選單（`GAMES`、`MISC`、`OTHERS`…）與手機鎖定畫面的日期仍是英文。環形選單會先把標籤轉成全大寫，再逐字畫在弧線上，畫布層只看得到單一字母；日期由 `Intl.DateTimeFormat("en-GB")` 產生（例如 `Sunday 22 November`），字庫沒有對應鍵。

**修正**：

- `src/mods/galia.js` 新增 `setupGaliaRadialMenu`：在 `window.ClubGamingInstance.radialDialogMenu` 的 `drawArcText` / `drawCenterText` 畫字前替換整個標籤（含中央 `CLOSE` / `BACK`）。查 `galia` 字庫時不分大小寫，不需另加大寫鍵；`1D6` / `2D6` / `GGC` 維持原樣。GGC 自我更新會換新的選單物件，每 0.5 秒重新接上，卸載時還原。
- `ui.json` 以 7 個星期 × 12 個月列舉鎖定畫面日期，顯示為「11月22日 星期日」。時鐘為數字，不需翻譯。
- 修正 `Others` 被銀行權限組合覆寫成「他人」，改回「其他」；銀行權限組合（`Info - Self - Others` 等）一併使用「其他」。
- `dialog.json` 先補入 `Stand` / `Kneel` / `On all fours` / `Steal` / `Look at phone`。

**測試**：`scripts/galia.test.js` 新增全年日期翻譯（CN/TW）、環形選單標籤替換、選單物件更換後重新接上與卸載還原。

**限制**：站位選單與互動動作名稱的按鈕接線已於「2026-11 修正 GGC 動作按鈕完全不翻譯」處理；站位選單狀態列文字（`Choose a position or pose.`）仍需在遊戲內確認。

## 2026-11 Galia's Gambling Club（GGC）補譯

**範圍**：GGC v0.4.122（`club-gaming.js`，作者未公開原始碼）。從打包檔逐段抽出約 1,040 條玩家可見字串（排除 ModSDK、內建西洋棋函式庫、主控台日誌、CSS 與內部鍵值），整理成三份字庫，共約 1,170 筆（含為代名詞、所有格與組合句列舉的句型）。

**新增**：

- `src/mods/galia.js`：GGC 自有 canvas 文字層、聊天室 `MainCanvas` 文字（對決、物品文字、骰子）、聊天記錄通知 observer、偏好設定頁判斷。
- `translations/mods/galia/ui.json`、`room.json`、`dialog.json`，由 `scripts/gen-dict.js` 產生 `galia`、`galiaRoom`、`galiaDialog` 三個 surface。
- `modDom.js` 新增 GGC 手機通話／簡訊視窗、環形選單提示、群聊分頁、固定輸入框與聊天輸入框提示的 adapter，以及 GGC 動作按鈕的 `galiaDialog` adapter；adapter 改以 `enabled` 判斷所屬插件是否載入。
- `echsCanvas.js` 的文字層加上 `strokeText`（描邊標題）與 `skip`（房間角色名不翻）。
- `mods/index.js`：偏好設定頁接入 `DrawText` 系列 hook；`ChatRoomMessage` 的 `Beep` 與 `GGC_Action` 動作訊息、`ChatRoomSendLocal` 提示接入 GGC 字庫；道具對話框的站位／內衣選單併入既有 dialog-inventory 管線。
- 測試：`scripts/galia.test.js`。

**不翻譯**：GGC 套用的製作道具名稱與描述、奴隸契約道具內容、除錯預覽與指令、暫存 canvas 上的 `TIC TAC TOE` 標題字、玩家自訂的催眠面罩文字、玩家寫的簡訊與群聊名稱。

**限制**：未新增任何 BC 函式掛鉤；`MainCanvas` 文字只在聊天室畫面、GGC 已載入時查 `galiaRoom` 字庫。GGC 動作按鈕原本依元素 id 判斷、實際不會命中，已於「2026-11 修正 GGC 動作按鈕完全不翻譯」改為依 `name` 屬性。尚未在實際連線遊戲內驗證畫面。

## 2026-11 ECHS 設定頁補譯

**問題**：ECHS 設定頁只有左側分頁標題有翻，右側的設定值（`Hypnosis Enabled`、`Movement Restriction`…）、分組標題與說明列都維持英文，雖然這些字串早已在 `translations/mods/echs/ui.json`。原因是 ECHS 的 `drawLeftTextFit` / `drawLeftTextWrap` / 提示框直接呼叫 `MainCanvas.fillText`，完全繞過 `DrawText` 系列 hook；分頁走 `DrawButton`→`DrawTextFit` 所以有翻。

**修正**（新增 [`src/mods/echsCanvas.js`](src/mods/echsCanvas.js)，由 `mods/index.js` 啟動）：

- 只在 `Preferences` 畫面且目前開啟的是 ECHS 自己的擴充設定（`PreferenceExtensionsCurrent` 等於 `PreferenceExtensionsSettings.HypnosisAddon`）、或 `InformationSheet`（ECHS 遙控面板）時，才包住 `MainCanvas.fillText` 與 `measureText`；其他畫面完全不碰。ECHS 未載入、語言非 CN/TW、離開畫面時都不翻譯，外掛卸載會還原。
- **整句文字**：`fillText` 與 `measureText` 一起查同一份 `echs` 字庫。連 `measureText` 都翻，ECHS 的「縮字到放得下」就會以中文寬度計算，不會再把英文截成 `…`。
- **自動換行的文字**（下拉設定的說明、提示框、設定精靈說明）：ECHS 是一行英文一行英文送來。第一行若剛好是「唯一一個字庫鍵」的開頭，就吞掉後續英文行，改以同一欄寬重新換行畫出譯文，並置中在原本那塊文字的垂直範圍。有歧義的開頭不猜；若後續行沒有接上，已有的譯文也會補畫出來，不會整段消失。
- 順手修正 `modSurfaces.js` 樣板平手時的選擇：固定文字總長較長者優先（`"Sink deeper" stops at: {tier}.` 現在贏過 `…: {value}`，精靈摘要的層級名稱因此會被翻到）。

**字庫補譯**（`translations/mods/echs/ui.json` 新增 43 筆，繁中由建置生成）：

| 類別 | 內容 |
|------|------|
| 設定頁按鈕與欄位 | `Setup`、`Exit`、`Holding`、`Prev`、`Next`、`Cancel`、`Apply`、`Find:`、`Experience`、`Trust`、`value`、`detail`、`Toy mode is for:` |
| 統計分頁每列 | `{#n} interactions · just now / never / {#b}m·h·d ago`、`never`、`just now` |
| 設定精靈摘要 | `When someone tries: …` 四種組合 |
| Extreme 極限鎖定 | 唯讀橫幅與拒絕訊息（含日期）、確認前四段警告、到期續約提示與兩顆按鈕、續約／解除／套用的回報句 |

這些字串由 ECHS 原始碼（`menu.ts`、`wizard.ts`、`panel.ts`、`extreme.ts`、`trust.ts`）逐一抽出，與字庫比對後補上缺值；聊天旁白與指令回覆本次不處理。

**測試**：新增 `scripts/echsCanvas.test.js`（11 項）——整句翻譯與 TW、以翻譯後寬度縮字、畫面限定與 CJK／未知文字不動、自動換行吞行與置中、換行中斷補畫、歧義不猜、卸載還原、畫面判斷、延後出現的 `MainCanvas` 與語言切換，以及新增字庫項。`npm run check` 全數通過（105 項測試）。

**限制**：尚未在實際連線遊戲內驗證畫面；多行說明是以英文欄寬估計中文換行寬度，版面可能與 ECHS 原生略有差異。

## 2026-11 ECHS 補譯（二）：Trance Defaults 子項目、私人旁白與說明頁

**問題**：恍惚默認分頁中縮排在「無法移動」底下的子項目 `...and no one else can move you either`（ECHS v1.12.0 新增，`tranceNoOneMoves`）仍顯示英文。原因單純：字庫 `translations/mods/echs/ui.json` 沒有這個鍵；繪製路徑（`fillText` / `measureText`）與其他列相同，不需要改程式。

**同批補上的遺漏**（由 ECHS 原始碼 `menu.ts`、`popup.ts`、`help.ts`、`follow.ts`、`keyholder.ts`、`recovery.ts`、`voice.ts` 逐一抽出並與字庫比對，新增 158 筆；繁中由建置生成）：

| 類別 | 內容 |
|------|------|
| 深度分頁 | 重設與「喚起可觸及」提示（含 `{name}` 樣板）、不彈窗回應的三種說明句 |
| ECHS 彈窗 | `Asked {who}'s ECHS …` 狀態列、觸發詞列表的 `word hidden` / `a compulsion`、`missed: …`、`Typed. Finish it (…)` |
| 私人旁白 | 只有自己看得到的 `[...]` 提示（`tellPlayer`，經 `ChatRoomSendLocal`）：恢復、追隨、持鑰人、被迫動作等 |
| 說明頁 | 分頁名與說明、各段標題、不含口說用語的純說明段落 |

**不翻譯（刻意保留英文）**：

- **觸發詞與口說用語**：ECHS 以聊天內容比對，包含彈窗「Say / Suggestions」所輸入的每句話（`sink deeper`、`wake up`、`kiss me`、`your trigger word is …`、`remember trigger`、`forget every trigger I gave you` 等）以及玩家自訂的觸發詞本身。
- **`/echs` 指令**與其參數。
- **含口說用語的說明段落**：說明頁中夾有引號範例的段落整段不收錄；標題或說明句裡帶有口說用語者，譯文內以原文逐字保留（例如 `“remove everything I planted”`）。
- 聊天室中送給別人的旁白（`tellRoom` 表情）與其他玩家的聊天訊息：本插件的 `ChatRoomMessage` 掛鉤只改 `Action` / `Activity` 動作模板，不碰一般聊天，這次也沒有放寬。

**測試**：`scripts/echsCanvas.test.js` 新增 6 項（共 120 項，`npm run check` 全數通過）——子項目翻譯（CN/TW、`fillText` + `measureText`）、**口說用語／指令／觸發詞一律不翻譯**（含 `Missy, ` 前綴，且字庫鍵不得等於口說用語）、樣板的名字與數字、私人旁白、說明頁整段吞行翻譯與引號範例原樣、TW 逐筆生成。

**限制**：說明頁為手動斷行，且部分段落夾有動態值（`getMaxAttempts()` 等）或口說範例，因此只翻能整段對應的純說明；其餘維持英文。`flavor.ts` 的氛圍句庫（隨機旁白）與 `session.ts` 的嘗試結果提示（開頭是動態英文氛圍句）本次未處理。尚未在實際連線遊戲內驗證畫面。

## 2026-09 字庫補齊

以本機 `../BCJS/Bondage-College-master/BondageClub` 的 **R131** 原始碼為基準，新增 **1,419 筆**補充字庫資料：

- 道具設定與動作訊息 668 筆、染色圖層 478 筆、染色群組 75 筆、道具名稱 41 筆。
- 背景 35 筆，其餘連線／共用介面 105 筆，包括衣櫃、外觀變換、重新著色、牽繩斷開原因及線上遊戲訊息。
- 另沿用官方 CN 補入 17 筆官方 TW 缺譯，涵蓋重新登入、房間管理及幸運輪盤。

其中 42 筆是保留原文的角色／品牌名稱或圖層代碼，不作音譯。簡中新增來源經 OpenCC 及既有覆寫規則輸出繁中。

驗證結果：43 個 CSV 的 CN 缺口為 0；TW 僅剩角色對話中 2 句 Kinky Dungeon 啟動提示，依本次範圍暫不翻譯。未新增單機劇情翻譯。這是上述本機版本的 CSV 覆蓋檢查，不代表未來版本或未經 CSV 的硬編碼字串也已全部翻譯。

`npm test` 檢查字庫與執行期行為：CSV 欄位解析、預設範圍、翻譯標記、簡繁中輸出、初始化失敗清理與重試、DOM 多批排程、資產晚到及語言切換；`npm run build` 重建發布 bundle。尚未進行實際連線遊戲的畫面驗證。
