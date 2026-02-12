# 設定指南

## 當前狀態

✅ **Phase 1 完成**：Slack Bot 核心功能已建立

## 下一步：設定 Slack App

### 1. 前往 Slack API

https://api.slack.com/apps

### 2. 建立新 App

1. **Create New App** → **From scratch**
2. **App Name**: `Claude Agent Bridge`
3. **Workspace**: 選擇你的 Workspace

### 3. 啟用 Socket Mode

**Settings** → **Socket Mode**

1. 啟用 Socket Mode
2. 產生 App-Level Token:
   - Token Name: `socket-mode`
   - Scope: `connections:write`
   - 複製 token（格式: `xapp-xxx`）

### 4. 設定 Bot 權限

**Features** → **OAuth & Permissions** → **Bot Token Scopes**

加入以下權限：
- ✅ `chat:write`
- ✅ `chat:write.public`
- ✅ `channels:history`
- ✅ `commands`
- ✅ `im:history`

### 5. 建立 Slash Command

**Features** → **Slash Commands** → **Create New Command**

- **Command**: `/claude`
- **Short Description**: `Claude Agent control commands`
- **Usage Hint**: `do <task> | status | pending | approve <id> | reject <id>`

### 6. 啟用 Interactivity

**Features** → **Interactivity & Shortcuts**

- 開啟 Interactivity
- (Socket Mode 不需要 Request URL)

### 7. 安裝到 Workspace

**Settings** → **Install App** → **Install to Workspace**

複製 **Bot User OAuth Token**（格式: `xoxb-xxx`）

### 8. 取得 Channel ID

1. 在 Slack 打開你要使用的頻道
2. 點擊頻道名稱 → **View channel details**
3. 滾動到最下方，複製 **Channel ID**（格式: `C0123456789`）

### 9. 設定環境變數

```bash
cd /Users/paul_huang/DEV/projects/claude-slack-bridge
cp .env.example .env
```

編輯 `.env`：

```bash
SLACK_BOT_TOKEN=xoxb-your-bot-token-here      # 步驟 7 的 token
SLACK_APP_TOKEN=xapp-your-app-level-token     # 步驟 3 的 token
SLACK_CHANNEL_ID=C0123456789                   # 步驟 8 的 channel ID
```

### 10. 啟動開發模式

```bash
pnpm dev
```

預期輸出：

```
🚀 Claude Slack Bridge starting...

📦 Database: /Users/paul_huang/DEV/projects/claude-slack-bridge/data/sessions.db
⚡️ Slack Bot is running (Socket Mode)

✅ Claude Slack Bridge is ready!
```

### 11. 測試

在 Slack channel 輸入：

```
/claude help
```

應該會收到 Bot 的回應，顯示可用指令清單。

---

## 常見問題

### Q: 看到 "Missing required environment variables" 錯誤

**A:** 確認 `.env` 檔案存在且包含所有必要的環境變數。

### Q: Bot 沒有回應 `/claude` 指令

**A:** 確認：
1. Slash Command 已建立且 Command 名稱是 `/claude`
2. Bot 已安裝到 Workspace
3. Socket Mode 已啟用
4. `pnpm dev` 正在執行且沒有錯誤

### Q: 看到 "dispatch_failed" 錯誤

**A:** 確認 Bot 的權限設定正確，特別是 `commands` scope。

---

## 下一步開發

### Phase 2: MCP Server HTTP Bridge

目標：建立 HTTP Server 讓 Slack Bot 可以與 MCP Server 通訊

- [ ] 在 MCP Server 中內嵌 Fastify HTTP Server
- [ ] 建立 `/pending` endpoint 查詢等待決策
- [ ] 建立 `/decision/:id` endpoint 回應決策
- [ ] Promise 橋接機制
- [ ] 測試 Slack → HTTP → MCP → Claude 流程

### Phase 3: Claude Agent SDK 整合

目標：讓 `/claude do` 指令可以實際執行 Claude Agent

- [ ] 安裝 `@anthropic-ai/claude-agent-sdk`
- [ ] 建立 Claude wrapper 模組
- [ ] Session 管理與 resume 支援
- [ ] 串接 Slack thread 與 Claude session
- [ ] 測試完整流程

---

**版本**: Phase 1 完成
**日期**: 2026-02-12
