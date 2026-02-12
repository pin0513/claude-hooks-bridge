# Claude Hooks Bridge - 團隊指令

這是 **Claude Hooks Bridge** 專案的團隊級指令檔案。所有使用此專案的 agents 都必須遵循以下規則。

---

## 專案簡介

Claude Hooks Bridge 是一個 MCP (Model Context Protocol) Server，提供人類決策請求與通知功能。支援多種通知渠道：Slack、Microsoft Teams（未來支援 LINE）。

**核心功能**：
- `request_human_decision` - 向人類請求決策
- `send_notification` - 發送通知訊息

---

## 必須遵循的規則

### 1. 人類決策通知渠道檢查

**規則檔案**：`.claude/rules/check-notification-channels.md`

**核心要求**：
- 在發起人類決策請求前，必須檢查通知渠道是否可用
- 優先使用遠端通知渠道（Slack/Teams/LINE）
- 若無通知渠道，則 fallback 到 Terminal 等待人類輸入
- 必須實作錯誤處理與 fallback 機制

**檢查順序**：
1. Slack (claude-hooks-bridge MCP Server) - ✅ 已實作
2. Microsoft Teams (devops-tools MCP Server) - ✅ 已實作
3. LINE (未來支援) - 🚧 開發中
4. Terminal 等待 (最終 fallback) - ✅ 必須實作

**範例**：
```typescript
// 檢查通知渠道
const hasSlack = checkMCPServerAvailable('claude-hooks-bridge');
const hasTeams = checkMCPServerAvailable('devops-tools');

if (hasSlack) {
  // 使用 Slack
  await mcp.request_human_decision({...});
} else if (hasTeams) {
  // 使用 Teams
  await mcp.teams_notify({...});
} else {
  // Fallback 到 Terminal
  console.log("⚠️  無可用的通知渠道，等待您的輸入...");
  const answer = await askUserQuestion({...});
}
```

---

## 開發指南

### 環境設定

```bash
# 1. 安裝依賴
pnpm install

# 2. 執行互動式設定
pnpm run setup

# 3. 編譯 TypeScript
pnpm run build

# 4. 測試 Slack 連線
npx tsx test-slack-connection.ts
```

### MCP Server 註冊

**全域註冊** (推薦)：
```json
// ~/.claude.json
{
  "mcpServers": {
    "claude-hooks-bridge": {
      "type": "stdio",
      "command": "node",
      "args": ["/path/to/claude-hooks-bridge/dist/mcp-server.js"],
      "env": {
        "SLACK_ENABLED": "true",
        "MOCK_ENABLED": "false",
        "MCP_BRIDGE_PORT": "3847"
      }
    }
  }
}
```

---

## 專案架構

```
claude-hooks-bridge/
├── src/
│   ├── channels/          # 通知渠道實作
│   │   ├── manager.ts     # Channel Manager
│   │   ├── mock/          # Mock Channel (測試用)
│   │   └── slack/         # Slack Channel
│   ├── mcp/               # MCP Server 實作
│   │   ├── server.ts      # MCP Server 核心
│   │   └── tools.ts       # MCP Tools 定義
│   └── mcp-server.ts      # MCP Server 入口點
├── .claude/
│   └── rules/
│       └── check-notification-channels.md  # 通知渠道檢查規則
├── CLAUDE.md              # 團隊指令（本檔案）
└── .env                   # 環境變數配置
```

---

## 通知渠道配置

### Slack

1. 建立 Slack App（參考 `SLACK_SETUP.md`）
2. 啟用 Socket Mode
3. 取得 Bot Token (`xoxb-...`) 和 App Token (`xapp-...`)
4. 取得 Channel ID
5. 更新 `.env`：
   ```bash
   SLACK_ENABLED=true
   SLACK_BOT_TOKEN=xoxb-...
   SLACK_APP_TOKEN=xapp-...
   SLACK_CHANNEL_ID=C0...
   ```

### Microsoft Teams

需要搭配 `devops-tools` MCP Server 使用 Incoming Webhook。

### LINE（未來支援）

開發中...

---

## 測試

### 測試 Slack 連線

```bash
npx tsx test-slack-connection.ts
```

預期輸出：
```
✅ Bot Token 有效
✅ 訊息發送成功！
✅ Socket Mode 連線成功
```

### 測試 MCP Server

```bash
npx tsx test-mcp-server.ts
```

---

## 部署模式

此專案設計為 **獨立 MCP Server**，不使用 subagent 或 Agent Teams 模式。

**使用方式**：
- 在 Claude Code 中，MCP Server 會自動載入
- 可用的 tools：
  - `request_human_decision`
  - `send_notification`

---

## 相關文件

| 文件 | 說明 |
|------|------|
| `README.md` | 專案簡介與快速開始 |
| `SETUP.md` | 詳細設定指南 |
| `SLACK_SETUP.md` | Slack App 設定教學 |
| `ARCHITECTURE.md` | 架構設計文件 |
| `PROJECT_STATUS.md` | 專案狀態與里程碑 |
| `.claude/rules/check-notification-channels.md` | 通知渠道檢查規則 |

---

## 常見問題

### Q: 如何檢查 MCP Server 是否正常運作？

A: 重啟 Claude Code 後，檢查是否有 `request_human_decision` 和 `send_notification` 兩個 tools 可用。

### Q: Slack 顯示 "not_in_channel" 錯誤？

A: Bot 需要被邀請到頻道，使用 `/invite @Claude Hooks Bridge` 或添加 `chat:write.public` scope。

### Q: 如何新增 LINE 支援？

A: 參考 `src/channels/slack/index.ts` 實作 `IChannel` 介面，並註冊到 `ChannelRegistry`。

---

**版本**: 1.0
**建立日期**: 2026-02-12
**維護者**: Claude Hooks Bridge Team
