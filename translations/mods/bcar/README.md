# BCAR+（Bondage Club Auto React +）互動訊息

來源：[DrBranestawm/BCAR](https://github.com/DrBranestawm/BCAR)（`script/bcar.js`，Beta 版句庫相同）送進聊天室的**固定文案**。格式為英文 → 簡體中文（CN 為單一來源，TW 由 OpenCC 自動生成），與 `ui/surfaces.json` 的 `lscgMessages` 相同。

- `actions.json`：`Type: "Action"`、`Content: "Beep"` 的訊息。
  - **自動反應句**（208 句，來自 `bcar.js` 的 `typeAction`，貓／狗／狐狸三組去重後合併）：被別人做出摸耳朵、輕咬、舔、親吻、梳頭、摸頭、摸背、按摩背部、摸屁股時，由**被碰的人**那一端的 BCAR 隨機挑一句送出。
  - **固定訊息**（11 句）：晃耳朵／搖尾巴／扇翅膀按鈕、`/fly`／`/land`、無翅膀或被束縛時嘗試飛行、飛行中被鍊子拖回地面、慢速離開被高潮打斷。
- **佔位符**（比對時使用；與 BCAR 原始碼的 `%XXX%` 相同）：
  - `%NAME%`：被互動的人（也就是送出訊息的人），執行期已替換成角色名。
  - `%OPP_NAME%`：做出動作的另一方。
  - `%POSSESSIVE%`、`%PRONOUN%`、`%INTENSIVE%`：his／her／their、he／she／they、him／her／them。只當比對用，BCAR 的性別設定只有這三組，譯文**不使用**（用名字或「自己的」代替，避免中文出現性別代名詞）。
  - `%ITEM%`：道具的英文描述（`Asset.Description`），譯文原樣保留。
- **生效方式**：建置時併入字庫的 `surfaces.bcarActions`；執行期只處理 `Action`／`Beep`、名字已替換的訊息（`src/mods/index.js`，排在 `lscgMessages` 之後）。只在收到時翻成本機顯示，送出內容不變；**必須整句完全相符**才翻，不靠 BCAR 是否安裝。
- **為什麼要認 `Tag: "Beep"`**：多數 mod 的 Beep 訊息是 `[{Tag:"Beep",Text:"msg"}, …, {Tag:"msg",Text:<句子>}]`，句子放在 `msg`。BCAR 的自動反應與飛行警告卻直接把句子放在 `Tag: "Beep"`，所以 `ChatRoomMessage` hook 在找不到 `msg` 時會退而求其次找 `Tag: "Beep"`（且 `Text` 不是 `"msg"`）。
- **比對順序**：依 `actions.json` 的檔案順序，**第一條符合的勝出**，而 `%OPP_NAME%` 可比對任意文字。若某句只是另一句多了副詞（例如 `… as %OPP_NAME% delicately licks …` 與 `… as %OPP_NAME% licks …`），具體的那條必須排在前面，否則名字會被誤抓成「爱丽丝 delicately」。`npm test` 會逐條驗證沒有被前面的模板遮蔽。
- **更新方式**：BCAR 新增或改寫句子時，把新的英文模板（`action:` 與 `Text` 內的字串，`${…}` 換成上述佔位符）加進 `actions.json`。`npm test` 會檢查每條的佔位符、三種代名詞下是否都能還原，以及不與 `lscgMessages` 重複或互相誤判。
- **尚未涵蓋**：BCAR 的設定畫面、`/bcar` 指令說明與 `ChatRoomSendLocal` 本機提示（屬 BCAR 自己的 UI，句子很多且夾帶 HTML），以及移除道具時送給對方的悄悄話通知。一般 Chat／Emote 類訊息不屬於本字典。
