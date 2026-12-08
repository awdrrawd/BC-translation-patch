# try / catch 濫用檢查（2026-12-08）

## 範圍與方法

掃描 `src/`、`scripts/` 全部 `catch` 與 `.catch()`（共 24 處，另有 5 處 Promise `.catch`）。先用腳本分類，再逐一人工檢視：

| 類型 | 數量 |
| --- | ---: |
| 使用了錯誤物件（記錄、重新拋出） | 12 |
| 完全空白 | 3 |
| 有處理但沒用到錯誤物件 | 4 |
| Promise `.catch` | 5 |

結論：**本專案的 catch 用法整體乾淨**。啟動失敗（`lifecycle.js`、`index.js`、`app.js`）都會保存到 `state.error` 並重新拋出，`BCTP.retry()` 可重試；語言下載失敗會寫入 `state.languageError`。主要問題只有一個：**真正會讓使用者看到「沒翻譯」的失敗，被記錄在預設隱藏的 `console.debug` 層級**。

## 本次已修（低風險：只調整記錄層級與補診斷，不改任何流程）

| 位置 | 問題 | 處理 |
| --- | --- | --- |
| `src/app.js`（語言下載） | 下載失敗只有 `console.debug`，使用者只看到介面維持原文 | 改 `console.warn`，訊息說明「介面維持未翻譯」 |
| `src/reapply.js`（語言重載） | 還原其他語言失敗只有 `debug` | 改 `console.warn` |
| `src/reapply.js`（快取重建） | 重建失敗代表翻譯可能過期，卻只有 `debug` | 改 `console.warn` |
| `src/lifecycle.js`（清理） | 卸載時清理失敗只有 `debug` | 改 `console.warn` |
| `src/mods/idleBatch.js`（兩個佇列） | 單一項目翻譯拋錯只有 `debug`，自己的 bug 看不見 | 改 `console.warn`，且同一訊息只輸出一次（上限 50 筆），佇列仍會繼續處理其餘項目 |
| `scripts/extract-bcplus.js` | 無法解析為 JSON 的字串常值被靜默丟棄，註解說「留待人工檢視」但沒有任何紀錄 | 收集到 `reports/bcplus-coverage.json` 的 `skippedLiterals`，並輸出略過數量 |
| `scripts/runtime.test.js` | — | 新增測試：單項失敗只警告一次、不使用 debug、其餘項目照常處理 |

## 待辦（未動）

### 優先序中

1. **`scripts/bc-compat-issue.js:86`。** 建立 `bc-compat` label 失敗一律忽略（註解寫「已存在」），權限不足或 `gh` 未登入也會被吞。建議只忽略「already exists」，其他錯誤輸出。
2. **`scripts/check-bc-compat.js:108/116`。** 兩種解析都失敗時只回報 script 模式的錯誤，module 模式的錯誤遺失。
3. **`src/mods/idleBatch.js` 的單項失敗目前仍是「略過」。** 若同一個項目每次都失敗，使用者會一直看到原文。可考慮在設定頁或 `BCTP.getMissing()` 附近揭露失敗計數。

### 優先序低

4. `scripts/check-bc-compat.js:277` 的 `gitCommit` 失敗回傳 `undefined`，報告上會缺少 commit 欄位，但不影響結果。
5. `src/lifecycle.js:35` 失敗後 `state.error` 保留，但 `BCTP.retry()` 重試成功後是否清除舊錯誤，建議補測試確認。

### 確認為合理，不需處理

`src/mods/modDom.js` 的 `isModLoaded`（SDK 不存在即視為未載入）、`src/mods/galia.js`／`echsCanvas.js` 的 canvas context 探測、`src/dictionary.js`（逾時轉換後重新拋出）、`src/mods/html/utils/chatObserver.js`（還原後重新拋出）、`src/app.js:39/41/63`（清理後重新拋出）、`src/index.js` 的 `console.error`、`src/languageLoader.js`（記錄到 state 後重新拋出）。
