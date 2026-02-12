/**
 * Claude Slack Bridge - 主程式進入點
 * Phase 1: Slack Bot 核心功能
 */

import "dotenv/config";
import { SlackBot } from "./slack/bot.js";
import { Store } from "./db/store.js";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 環境變數驗證
function validateEnv(): void {
  const required = [
    "SLACK_BOT_TOKEN",
    "SLACK_APP_TOKEN",
    "SLACK_CHANNEL_ID",
  ];

  const missing = required.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    console.error("❌ Missing required environment variables:");
    missing.forEach((key) => console.error(`   - ${key}`));
    console.error("\n💡 Please copy .env.example to .env and fill in the values.");
    process.exit(1);
  }
}

async function main() {
  console.log("🚀 Claude Slack Bridge starting...\n");

  // 驗證環境變數
  validateEnv();

  // 初始化資料庫
  const dbPath = process.env.DB_PATH || join(__dirname, "../data/sessions.db");
  console.log(`📦 Database: ${dbPath}`);
  const store = new Store(dbPath);

  // 初始化 Slack Bot
  const slackBot = new SlackBot({
    botToken: process.env.SLACK_BOT_TOKEN!,
    appToken: process.env.SLACK_APP_TOKEN!,
    channelId: process.env.SLACK_CHANNEL_ID!,
    store,
  });

  // 啟動 Slack Bot
  await slackBot.start();

  console.log("\n✅ Claude Slack Bridge is ready!");
  console.log("\n📝 Available commands:");
  console.log("   /claude do <task>     - 啟動新任務");
  console.log("   /claude status        - 查看狀態");
  console.log("   /claude pending       - 列出等待決策");
  console.log("   /claude approve <id>  - 批准決策");
  console.log("   /claude reject <id>   - 拒絕決策");
  console.log("   /claude help          - 顯示說明");

  // 優雅關閉
  process.on("SIGINT", async () => {
    console.log("\n\n👋 Shutting down...");
    await slackBot.stop();
    store.close();
    process.exit(0);
  });

  process.on("SIGTERM", async () => {
    console.log("\n\n👋 Shutting down...");
    await slackBot.stop();
    store.close();
    process.exit(0);
  });
}

main().catch((error) => {
  console.error("❌ Fatal error:", error);
  process.exit(1);
});
