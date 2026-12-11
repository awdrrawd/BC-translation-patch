# EBC（EmeryBC）互動訊息

來源：[NekoEmery/EmeryBC](https://github.com/NekoEmery/EmeryBC) 送進聊天室的**固定文案**。格式為英文 → 簡體中文（CN 為單一來源，TW 由 OpenCC 產生）。

- `actions.json`：`Type: "Action"` 訊息。EBC 把「玩家名＋句子」整串放在 `Content`，並用 `MISSING TEXT IN "Interface.csv": ` 這個 tag 讓遊戲只顯示 `Content`。`%NAME%` = 送出者、`%OPP_NAME%` = 對象；其他 `%XXX%` 為任意文字（`%ITEM%` 道具、`%MODE%` 震動模式、`%MINUTES%` 分鐘），譯文原樣保留。
- `emotes.json`：`Type: "Emote"` 訊息（遊戲自己加上送出者名字，所以 `Content` 內沒有送出者）。EBC 寫死的對象名（如 `Emery`）以 `%OPP_NAME%` 比對，改名也能翻。
- 生效方式：`src/mods/ebcMessages.js`，只在收到時翻成本機顯示，送出內容不變；**必須整句完全相符**才翻。
- **刻意不翻**：玩家自訂的按鈕 emote、announce 文字、場景／姿勢組合文字、`{name}` 範本，以及含動態姿勢名的 `guides … .` 句。
