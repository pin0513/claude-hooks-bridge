# Claude Hooks Bridge

Universal notification bridge for Claude Code Agent with multi-channel support.

## 功能特色

- ✅ **Slack Socket Mode**: 不需要 public URL，本機開發友善
- ✅ **人類決策回呼**: Claude Agent 可以請求人類決策並等待回應
- ✅ **Session 管理**: 追蹤執行中的 Claude sessions
- ✅ **SQLite 持久化**: 儲存 sessions 和 pending decisions
- 🚧 **Claude Agent SDK 整合**: Phase 3 開發中
- 🚧 **MCP Server HTTP Bridge**: Phase 2 開發中

## 專案狀態

### Phase 1: Slack Bot 核心 ✅
- [x] Slack Socket Mode 整合
- [x] SQLite 資料庫儲存
- [x] 基本 slash commands (`/claude do`, `/claude status`, `/claude pending`)
- [x] 決策批准/拒絕機制
- [x] 互動式按鈕

### Phase 2: MCP Server HTTP Bridge 🚧
- [ ] MCP Server 內嵌 HTTP Server
- [ ] HTTP endpoints 供 Slack Bot 呼叫
- [ ] Promise 橋接機制
- [ ] 通知機制

### Phase 3: Claude Agent SDK 整合 🚧
- [ ] Agent SDK wrapper
- [ ] Session resume 支援
- [ ] 任務執行與回報

## 快速開始

### 1. 環境需求

- Node.js 22+
- pnpm 9+
- Slack Workspace (需要管理員權限)

### 2. 建立 Slack App

1. 前往 https://api.slack.com/apps
2. **Create New App** → **From scratch**
3. 命名: `Claude Agent Bridge`
4. 選擇你的 Workspace

#### 啟用 Socket Mode

1. **Settings** → **Socket Mode** → **Enable**
2. 產生 **App-Level Token**:
   - Token Name: `socket-mode`
   - Scope: `connections:write`
   - 複製 `xapp-xxx` token

#### 設定 Bot 權限

**Features** → **OAuth & Permissions** → **Bot Token Scopes**，加入：

- `chat:write` - 發送訊息
- `chat:write.public` - 發送到公開頻道
- `channels:history` - 讀取頻道訊息
- `commands` - Slash commands
- `im:history` - 讀取 DM

#### 啟用 Interactivity

**Features** → **Interactivity & Shortcuts** → **On**
(Socket Mode 不需要 Request URL)

#### 建立 Slash Command

**Features** → **Slash Commands** → **Create New Command**

- Command: `/claude`
- Short Description: `Claude Agent control commands`
- Usage Hint: `do <task> | status | pending | approve <id> | reject <id>`

#### 安裝到 Workspace

**Settings** → **Install App** → **Install to Workspace**
複製 **Bot User OAuth Token**: `xoxb-xxx`

### 3. 安裝依賴

```bash
cd /Users/paul_huang/DEV/projects/claude-hooks-bridge
pnpm install
```

### 4. 設定環境變數

```bash
cp .env.example .env
```

編輯 `.env`：

```bash
SLACK_BOT_TOKEN=xoxb-your-bot-token-here
SLACK_APP_TOKEN=xapp-your-app-level-token-here
SLACK_CHANNEL_ID=C0123456789  # 你的 Slack channel ID
```

如何取得 Channel ID：
1. 在 Slack 打開頻道
2. 點擊頻道名稱 → **View channel details**
3. 最下方的 **Channel ID**

### 5. 啟動開發模式

```bash
pnpm dev
```

你應該會看到：

```
🚀 Claude Slack Bridge starting...

📦 Database: /Users/paul_huang/DEV/projects/claude-hooks-bridge/data/sessions.db
⚡️ Slack Bot is running (Socket Mode)

✅ Claude Slack Bridge is ready!

📝 Available commands:
   /claude do <task>     - 啟動新任務
   /claude status        - 查看狀態
   /claude pending       - 列出等待決策
   /claude approve <id>  - 批准決策
   /claude reject <id>   - 拒絕決策
   /claude help          - 顯示說明
```

### 6. 測試 Slack Bot

在你的 Slack channel 輸入：

```
/claude help
```

應該會收到說明訊息。

```
/claude status
```

應該會顯示目前狀態（Session 和待決策數量）。

## 可用指令

| 指令 | 說明 | 範例 |
|------|------|------|
| `/claude do <task>` | 啟動新任務 (Phase 3) | `/claude do 檢查 build status` |
| `/claude status` | 查看執行中的 sessions 和等待決策 | `/claude status` |
| `/claude pending` | 列出所有等待中的決策 | `/claude pending` |
| `/claude approve <id>` | 批准決策 | `/claude approve abc-123` |
| `/claude reject <id>` | 拒絕決策 | `/claude reject abc-123` |
| `/claude help` | 顯示說明 | `/claude help` |

## 專案結構

```
claude-hooks-bridge/
├── src/
│   ├── index.ts           # 主程式進入點
│   ├── slack/
│   │   └── bot.ts         # Slack Bot 核心
│   ├── mcp/               # (Phase 2)
│   │   └── server.ts      # MCP Server HTTP bridge
│   ├── db/
│   │   └── store.ts       # SQLite 資料庫操作
│   └── utils/             # 工具函式
├── data/
│   └── sessions.db        # SQLite 資料庫
├── package.json
├── tsconfig.json
├── .env                   # 環境變數 (不要 commit)
└── README.md
```

## 開發指南

### 建置

```bash
pnpm build
```

### 生產環境執行

```bash
pnpm start
```

### 程式碼風格

遵循 TypeScript strict mode 和 ESLint 規則。

## 下一步

- [ ] Phase 2: 建立 MCP Server HTTP Bridge
- [ ] Phase 3: 整合 Claude Agent SDK
- [ ] 加入測試
- [ ] 加入 Docker 支援

## 授權

MIT

## 作者

Paul Huang
