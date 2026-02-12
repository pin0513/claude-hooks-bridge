# Slack 設定指南

## 步驟 1: 建立 Slack App

1. 前往 https://api.slack.com/apps
2. 點擊 **"Create New App"**
3. 選擇 **"From scratch"**
4. 輸入：
   - **App Name**: `Claude Hooks Bridge`
   - **Pick a workspace**: 選擇您的 workspace

## 步驟 2: 啟用 Socket Mode

1. 在左側選單點擊 **"Socket Mode"**
2. 啟用 **"Enable Socket Mode"**
3. 輸入 Token Name: `claude-bridge-socket`
4. 點擊 **"Generate"**
5. **複製** `xapp-...` 開頭的 token → 這是 `SLACK_APP_TOKEN`

## 步驟 3: 設定 Bot Token Scopes

1. 在左側選單點擊 **"OAuth & Permissions"**
2. 捲動到 **"Scopes" → "Bot Token Scopes"**
3. 新增以下 scopes：
   ```
   chat:write        - 發送訊息
   im:history        - 讀取 DM 歷史
   im:write          - 發送 DM
   users:read        - 讀取使用者資訊
   ```

## 步驟 4: 安裝 App 到 Workspace

1. 捲動回頁面頂部
2. 點擊 **"Install to Workspace"**
3. 點擊 **"Allow"**
4. **複製** `xoxb-...` 開頭的 token → 這是 `SLACK_BOT_TOKEN`

## 步驟 5: 啟用 Event Subscriptions

1. 在左側選單點擊 **"Event Subscriptions"**
2. 啟用 **"Enable Events"**
3. 在 **"Subscribe to bot events"** 新增：
   ```
   message.im        - 監聽 DM 訊息
   ```
4. 點擊 **"Save Changes"**

## 步驟 6: 設定環境變數

建立或編輯 `.env` 檔案：

```bash
# Slack 設定
SLACK_ENABLED=true
SLACK_BOT_TOKEN=xoxb-your-bot-token-here
SLACK_APP_TOKEN=xapp-your-app-token-here
SLACK_PRIORITY=1

# MCP Server 設定
MCP_BRIDGE_PORT=3847
MCP_BRIDGE_TOKEN=  # 留空或設定密碼

# 資料庫
DB_PATH=./data/sessions.db
```

## 步驟 7: 測試設定

```bash
# 啟動 MCP Server
pnpm run dev:mcp

# 應該看到：
# ✅ 1 channel(s) ready
# ✅ MCP Server connected via stdio
```

## 步驟 8: 在 Slack 測試

1. 在 Slack workspace 中找到 **"Claude Hooks Bridge"** bot
2. 發送訊息給 bot：`hello`
3. Bot 應該會回應

---

## 常見問題

### Q: 找不到 Bot Token？
A: 前往 **OAuth & Permissions**，Bot User OAuth Token 就在頁面頂部。

### Q: Socket Mode 無法啟用？
A: 確保已經建立 App，且選擇了 workspace。

### Q: Bot 沒有回應？
A: 檢查：
1. 環境變數是否正確
2. `SLACK_ENABLED=true`
3. Token 是否有效
4. Event Subscriptions 是否啟用

---

## 下一步

設定完成後，您可以：
1. 註冊 MCP Server 到 Claude Code (`~/.claude.json`)
2. 在 Claude Code 中使用 `request_human_decision` tool
3. 透過 Slack 接收並回應決策請求
