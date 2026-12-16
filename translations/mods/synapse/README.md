# SYNAPSE 翻譯維護

來源：<https://gitlab.com/sm-studios-group/synapse-bc>，核對版本見 `source.json`。
`ui.json` 的鍵是英文原文（空白會正規化），可含 `{name}` 佔位符，譯文必須保留相同佔位符；
簡中為來源，繁中由建置流程生成。

## 更新方式

1. 取得新版原始碼，以 TypeScript AST 抽出字串常值與樣板字串（樣板的 `${expr}` 以 `{expr}` 表示）。
2. 排除 CSS、識別字、`console.*`、`[SYNAPSE]` 除錯訊息與 import 路徑，再扣掉 `ui.json` 已有的鍵，剩下的就是待翻清單。
3. 動態組字（`a ${x} b`）若整段都顯示在同一個文字節點，用 `{x}` 作鍵；多個片段拼成的句子只有整段吻合才會翻。
4. 英文複數後綴（`signal${n === 1 ? "" : "s"}`）寫成單數與複數兩條鍵。

## 不翻

- 玩家要照打的短語：注意力檢測、意志／服從／命令台詞、強制短語與動作旁白（會送進聊天室）。
- 架構師專用面板與指令、證書與簽章的內部錯誤原因、console 訊息。

## 詞彙

單元（unit）、倡議（Initiative）、入侵（Hack）：系鏈／摆布／命令／支配／完全（Tether/Sway/Command/Dominion/Total）、
世代（Generation）、世系（Line）、譜系（Lineage）、特質（Trait）、故障（Fault）、融合度（Integration）、
標記（Flag）、重刷（Re-flash）、赦免（Pardon）、改裝（Mods）、審查（Audit）、安全詞（Safeword）。
