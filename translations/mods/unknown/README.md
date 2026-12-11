# 來源不明的動作訊息

`actions.json`：還沒查出是哪個 mod 送出的聊天室動作訊息，先放這裡，避免跟 LSCG／BCX 等已確認來源的字典混在一起。

- **格式**：英文 → 簡體中文（CN 為單一來源，TW 由 OpenCC 自動生成），與 `ui/surfaces.json` 的 `lscgMessages` 相同。
  - `%NAME%`：說話／動作者（已替換成角色名）
  - `%OPP_NAME%`：另一方角色名
  - `%OPP_POSSESSIVE%`：her／his／their／its（只當比對用，譯文可不使用）
  - `%POSSESSIVE%`：說話／動作者自己的代名詞（her／his／their／its，只當比對用，譯文可不使用）
  - `%OPP_NAME_POSSESSIVE%`、`%OPP_INTENSIVE%`：同 `lscgMessages`
- **生效方式**：建置時併入字庫的 `surfaces.unknownActions`；執行期只處理 `Action`／`Beep` 型別、名字已替換的訊息（`src/mods/index.js`，排在 `lscgMessages` 之後）。
- **日後整理**：查出來源後，把條目搬到該 mod 的專屬字典（或 `lscgMessages`），並從這個檔案刪除。
