# 人類決策通知渠道檢查規則

## 適用範圍

- 適用於：所有使用 `request_human_decision` MCP tool 的 agents

## 規則內容

### 核心原則

**在發起人類決策請求前，必須確認通知渠道的可用性。**

### 通知渠道優先順序

1. **第一優先：遠端通知渠道**
   - Slack (claude-hooks-bridge MCP Server)
   - Microsoft Teams (devops-tools MCP Server)
   - LINE (未來支援)

2. **最終 Fallback：Terminal 等待**
   - 若無任何遠端通知渠道可用，則在 terminal 等待人類輸入
   - 必須清楚顯示提示訊息

### 檢查流程

```
開始發起人類決策
    ↓
檢查 MCP Server 狀態
    ↓
┌─────────────────────┐
│ 有可用的通知渠道？   │
└──────┬──────────────┘
       │
       ├─ 有 → 使用 request_human_decision MCP tool
       │      (Slack/Teams/LINE)
       │
       └─ 無 → 使用 Terminal 等待
              (AskUserQuestion tool 或 readline)
```

### 實作準則

#### 1. 檢查 Slack 是否可用

```typescript
// 檢查 claude-hooks-bridge MCP Server
const hasSlack = checkMCPServerAvailable('claude-hooks-bridge');

if (hasSlack) {
  // 使用 request_human_decision
  const response = await mcp.request_human_decision({
    question: "...",
    options: ["Yes", "No"],
    channel: "slack"
  });
}
```

#### 2. 檢查 Teams 是否可用

```typescript
// 檢查 devops-tools MCP Server
const hasTeams = checkMCPServerAvailable('devops-tools');

if (hasTeams) {
  // 使用 Teams 通知 + 等待回應
  await mcp.teams_notify({
    message: "需要您的決策：...",
    webhook_url: "..."
  });
}
```

#### 3. Fallback 到 Terminal

```typescript
// 若無任何通知渠道
if (!hasSlack && !hasTeams && !hasLINE) {
  console.log("\n⚠️  無可用的通知渠道，等待您的輸入...\n");

  // 方法 1: 使用 AskUserQuestion tool
  const answer = await askUserQuestion({
    question: "請選擇：...",
    options: ["Yes", "No"]
  });

  // 方法 2: 使用 Node.js readline
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  const answer = await new Promise((resolve) => {
    rl.question("請選擇 [Y/N]: ", (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}
```

### 必須顯示的資訊

當無通知渠道可用時，Terminal 提示必須包含：

```
⚠️  無可用的通知渠道（Slack/Teams/LINE）

📋 決策請求：
   [決策問題]

選項：
   1. [選項 1]
   2. [選項 2]
   3. [選項 3]

請輸入您的選擇 [1/2/3]:
```

### 錯誤處理

```typescript
// 若通知渠道失敗，自動 fallback
try {
  const response = await mcp.request_human_decision({...});
} catch (error) {
  console.error("通知渠道失敗，切換到 Terminal 模式");
  // fallback to terminal
}
```

## 違反判定

- 違反情境 1：直接使用 `request_human_decision` 而未檢查 MCP Server 是否可用
- 違反情境 2：通知渠道不可用時，未提供 Terminal fallback
- 違反情境 3：Terminal 提示訊息不清楚，使用者不知道要做什麼
- 違反情境 4：通知渠道失敗時，沒有 fallback 機制就直接失敗

## 例外情況

- 若 agent 運行在純自動化環境（無 Terminal 存取），則必須確保至少有一個通知渠道可用，否則拒絕執行

## 相關 MCP Servers

| MCP Server | 通知渠道 | 狀態 |
|-----------|---------|------|
| claude-hooks-bridge | Slack | ✅ 已實作 |
| devops-tools | Microsoft Teams | ✅ 已實作 |
| claude-hooks-bridge | LINE | 🚧 未來支援 |

## 檢查清單

在發起人類決策前，確認：

- [ ] 已檢查 Slack (claude-hooks-bridge) 是否可用
- [ ] 已檢查 Teams (devops-tools) 是否可用
- [ ] 已檢查 LINE 是否可用（未來）
- [ ] 若無通知渠道，已準備 Terminal fallback
- [ ] Terminal 提示訊息清楚易懂
- [ ] 已實作錯誤處理與 fallback 機制

---

**建立日期**: 2026-02-12
**版本**: 1.0
**維護者**: Claude Hooks Bridge Team
