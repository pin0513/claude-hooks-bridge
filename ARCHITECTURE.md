# Claude Hooks Bridge - 架構設計

## 概述

Claude Hooks Bridge 是一個**通用的通知橋接系統**，讓 Claude Code Agent 可以透過多種管道（Slack、LINE、Discord、Teams 等）請求人類決策並接收回應。

設計靈感來自 OpenClaw 的多通道架構。

---

## 核心架構

```
┌─────────────────────────────────────────────────────────────┐
│                  Claude Code Agent                          │
│                  (Terminal Process)                         │
└────────────────────────┬────────────────────────────────────┘
                         │ stdio (MCP Protocol)
                         ↓
┌─────────────────────────────────────────────────────────────┐
│              MCP Server (claude-hooks-bridge-core)           │
│                                                             │
│  Tools:                                                     │
│  - request_human_decision(question, options, context)       │
│  - send_notification(message, level)                        │
│                                                             │
│  HTTP Server (內部 API, port 3847):                         │
│  - GET  /pending         - 查詢等待決策                      │
│  - POST /decision/:id    - 回應決策                         │
│  - GET  /status          - 系統狀態                         │
└────────────────────────┬────────────────────────────────────┘
                         │ Internal API
                         ↓
┌─────────────────────────────────────────────────────────────┐
│                   Channel Manager                           │
│                   (多通道協調器)                             │
│                                                             │
│  - 載入已啟用的 channels                                     │
│  - 路由訊息到各個 channel                                    │
│  - 聚合來自不同 channel 的回應                               │
│  - 健康檢查與狀態監控                                        │
└────────────────────────┬────────────────────────────────────┘
                         │ IChannel Interface
                         ↓
┌─────────────────────────────────────────────────────────────┐
│                Channel Implementations                       │
│                                                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │    Slack     │  │     LINE     │  │   Discord    │     │
│  │   Channel    │  │   Channel    │  │   Channel    │     │
│  │              │  │              │  │              │     │
│  │ Socket Mode  │  │  Webhook +   │  │   Gateway    │     │
│  │              │  │  Push API    │  │              │     │
│  └──────────────┘  └──────────────┘  └──────────────┘     │
│                                                             │
│  ┌──────────────┐  ┌──────────────┐                        │
│  │    Teams     │  │    Email     │                        │
│  │   Channel    │  │   Channel    │                        │
│  │              │  │              │                        │
│  │  Webhook     │  │    SMTP      │                        │
│  └──────────────┘  └──────────────┘                        │
└─────────────────────────────────────────────────────────────┘
```

---

## 核心組件

### 1. Channel Interface (`IChannel`)

所有通知管道必須實作的統一介面：

```typescript
interface IChannel {
  readonly name: string;
  readonly displayName: string;
  readonly description: string;
  readonly isInitialized: boolean;

  initialize(config: Record<string, any>): Promise<void>;
  start(): Promise<void>;
  stop(): Promise<void>;

  sendDecisionRequest(request: DecisionRequest): Promise<UserResponse>;
  sendNotification(notification: Notification): Promise<void>;

  healthCheck(): Promise<boolean>;
  getStatus(): Promise<ChannelStatus>;
}
```

### 2. Channel Manager

負責協調多個 Channels：

- **並行發送**：決策請求同時發送到所有啟用的 channels
- **競爭回應**：使用 `Promise.race()`，第一個回應即可
- **優先級排序**：根據 `priority` 設定決定載入順序
- **狀態監控**：健康檢查、等待決策數量

### 3. Channel Registry

註冊並管理所有可用的 Channel 實作：

```typescript
const registry = new ChannelRegistry();
registry.register("slack", createSlackChannel);
registry.register("line", createLineChannel);
registry.register("discord", createDiscordChannel);
```

### 4. Configuration System

**三層配置優先級**：

1. **配置檔** (`config.json`) - 最高優先級
2. **預設配置檔** (`./config.json`) - 次優先級
3. **環境變數** (`.env`) - 最低優先級

**配置範例**：

```json
{
  "channels": {
    "slack": {
      "enabled": true,
      "priority": 10,
      "config": {
        "botToken": "xoxb-xxx",
        "appToken": "xapp-xxx",
        "channelId": "C0123456789"
      }
    },
    "line": {
      "enabled": false,
      "priority": 20,
      "config": {
        "channelSecret": "xxx",
        "channelAccessToken": "xxx",
        "userId": "Uxxx"
      }
    }
  },
  "mcp": {
    "port": 3847,
    "token": "secret-token"
  },
  "database": {
    "path": "./data/sessions.db"
  }
}
```

---

## 資料流

### 場景 1: Claude Agent 請求人類決策

```
Step 1: Claude 執行中遇到需要人類決策的情況
        ↓
Step 2: 呼叫 MCP tool: request_human_decision
        { question, options, context }
        ↓
Step 3: MCP Server 建立 Decision ID
        儲存到 pending decisions
        ↓
Step 4: Channel Manager 收到請求
        並行發送到所有啟用的 channels
        ├─ Slack: 發送訊息 + 互動按鈕
        ├─ LINE: 發送 Quick Reply
        └─ Discord: 發送訊息 + Buttons
        ↓
Step 5: 使用者在任一 channel 回應
        (例如：在 Slack 點擊按鈕)
        ↓
Step 6: Slack Channel 收到回應
        呼叫內部 resolve 方法
        ↓
Step 7: Promise.race() 取得第一個回應
        回傳給 MCP Server
        ↓
Step 8: MCP tool 回傳結果給 Claude
        { decision: "approved", respondedBy: "paul", channel: "slack" }
        ↓
Step 9: Claude Agent 根據結果繼續執行
```

### 場景 2: 發送通知（單向）

```
Step 1: Claude 需要發送通知
        ↓
Step 2: 呼叫 MCP tool: send_notification
        { message, level }
        ↓
Step 3: Channel Manager 收到請求
        廣播到所有啟用的 channels
        ├─ Slack: chat.postMessage
        ├─ LINE: Push Message API
        └─ Discord: Send Message
        ↓
Step 4: 完成（不等待回應）
```

---

## 目錄結構

```
claude-hooks-bridge/
├── src/
│   ├── channels/                # Channel 層
│   │   ├── types.ts             # IChannel 介面定義
│   │   ├── manager.ts           # Channel Manager
│   │   ├── slack/               # Slack Channel 實作
│   │   │   └── index.ts
│   │   ├── line/                # LINE Channel 實作
│   │   │   └── index.ts
│   │   ├── discord/             # Discord Channel 實作
│   │   │   └── index.ts
│   │   └── teams/               # Teams Channel 實作
│   │       └── index.ts
│   ├── config/                  # 配置系統
│   │   ├── schema.ts            # Zod schemas
│   │   ├── loader.ts            # 配置載入器
│   │   └── wizard.ts            # 配置精靈
│   ├── mcp/                     # MCP Server (Phase 2)
│   │   ├── server.ts            # MCP Server 主體
│   │   └── tools.ts             # MCP Tools 定義
│   ├── db/                      # 資料庫層
│   │   └── store.ts             # SQLite 操作
│   ├── cli/                     # CLI 工具
│   │   ├── config-wizard.ts    # 互動式配置精靈
│   │   └── test-notification.ts # 測試通知
│   └── index-new.ts             # 主程式進入點（新架構）
├── config.json                  # 配置檔（可選）
├── .env                         # 環境變數
└── data/
    └── sessions.db              # SQLite 資料庫
```

---

## 擴展性設計

### 加入新 Channel

1. **實作 `IChannel` 介面**：

```typescript
// src/channels/my-channel/index.ts
import { IChannel, DecisionRequest, UserResponse } from "../types.js";

export class MyChannel implements IChannel {
  readonly name = "my-channel";
  readonly displayName = "My Channel";
  readonly description = "My awesome notification channel";

  async initialize(config: Record<string, any>) {
    // 初始化邏輯
  }

  async sendDecisionRequest(request: DecisionRequest): Promise<UserResponse> {
    // 發送決策請求
  }

  // ... 實作其他方法
}

export function createMyChannel(): IChannel {
  return new MyChannel();
}
```

2. **註冊到 Registry**：

```typescript
// src/index-new.ts
import { createMyChannel } from "./channels/my-channel/index.js";

registry.register("my-channel", createMyChannel);
```

3. **加入配置 Schema**：

```typescript
// src/config/schema.ts
export const MyChannelConfigSchema = z.object({
  apiKey: z.string().min(1),
  // ... 其他配置欄位
});
```

4. **更新環境變數範本**：

```bash
# .env.example
MY_CHANNEL_ENABLED=false
MY_CHANNEL_PRIORITY=50
MY_CHANNEL_API_KEY=xxx
```

---

## 設計原則

### 1. 單一職責

每個 Channel 只負責自己的通訊協議實作，不關心其他 Channels。

### 2. 開放封閉

對擴展開放（可以輕鬆加入新 Channel），對修改封閉（不需要修改核心程式碼）。

### 3. 依賴反轉

核心依賴抽象介面 (`IChannel`)，而非具體實作。

### 4. 最小驚訝原則

使用者不需要關心有多少個 Channel 啟用，系統會自動處理。

### 5. 容錯性

單一 Channel 失敗不影響其他 Channels。

---

## 與 OpenClaw 的比較

| 面向 | Claude Hooks Bridge | OpenClaw |
|------|---------------|----------|
| **目的** | Claude Agent 通知橋接 | AI Agent 工具呼叫 |
| **方向** | 雙向（請求 + 回應） | 單向（工具呼叫） |
| **Channel 概念** | 通知管道（Slack, LINE 等） | 工具執行器（Shell, Python 等） |
| **抽象層** | IChannel 介面 | Tool 介面 |
| **協調器** | Channel Manager | Tool Registry |
| **擴展方式** | Plugin 式 | Plugin 式 |

---

## 下一步

### Phase 2: MCP Server (進行中)

- [ ] 建立 `src/mcp/server.ts`
- [ ] 內嵌 HTTP Server
- [ ] 實作 MCP Tools
- [ ] 與 Channel Manager 整合

### Phase 3: 更多 Channels

- [ ] LINE Channel 實作
- [ ] Discord Channel 實作
- [ ] Teams Channel 實作
- [ ] Email Channel 實作

### Phase 4: 進階功能

- [ ] 配置精靈 (Interactive CLI)
- [ ] Dashboard (Web UI)
- [ ] 通知歷史記錄
- [ ] 多語言支援

---

**版本**: 2.0.0-alpha
**日期**: 2026-02-12
**狀態**: 架構重構完成，Phase 2 開發中
