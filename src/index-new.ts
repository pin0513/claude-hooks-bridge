/**
 * Claude Bridge - 主程式進入點（重構版）
 * 通用的 Claude Code Agent 通知橋接系統
 */

import "dotenv/config";
import { ChannelRegistry, ChannelManager } from "./channels/manager.js";
import { createMockChannel } from "./channels/mock/index.js";
import { createSlackChannel } from "./channels/slack/index.js";
import { loadConfig, validateConfig } from "./config/loader.js";
import { Store } from "./db/store.js";

async function main() {
  console.log("🚀 Claude Bridge starting...\n");

  // 1. 載入配置
  const config = loadConfig();
  const validation = validateConfig(config);

  if (!validation.valid) {
    console.error("❌ Configuration validation failed:");
    validation.errors.forEach((error) => console.error(`   - ${error}`));
    console.error("\n💡 Please check your config.json or environment variables.");
    console.error("   Run `pnpm config-wizard` to create a new configuration.");
    process.exit(1);
  }

  console.log("✅ Configuration loaded\n");

  // 2. 初始化資料庫
  const dbPath = config.database?.path || "./data/sessions.db";
  console.log(`📦 Database: ${dbPath}`);
  const store = new Store(dbPath);

  // 3. 建立 Channel Registry 並註冊所有可用的 Channels
  const registry = new ChannelRegistry();
  registry.register("mock", createMockChannel); // 測試用
  registry.register("slack", createSlackChannel);
  // 未來可以加入更多 channels:
  // registry.register("line", createLineChannel);
  // registry.register("discord", createDiscordChannel);
  // registry.register("teams", createTeamsChannel);

  console.log(`\n📢 Available channels: ${registry.list().join(", ")}\n`);

  // 4. 建立 Channel Manager
  const channelManager = new ChannelManager(registry, {
    channels: config.channels as any,
  });

  await channelManager.initialize();

  if (channelManager.channelCount === 0) {
    console.error("\n❌ No channels initialized!");
    console.error("   Please enable at least one channel in your configuration.");
    console.error("   Run `pnpm config-wizard` to configure channels.");
    process.exit(1);
  }

  console.log("\n✅ Claude Bridge is ready!");
  console.log(`\n📊 Active channels: ${channelManager.channelCount}`);

  // 5. TODO: 啟動 MCP Server (Phase 2)
  // const mcpServer = new MCPBridgeServer(channelManager, config.mcp);
  // await mcpServer.start();

  // 優雅關閉
  const shutdown = async () => {
    console.log("\n\n👋 Shutting down...");
    await channelManager.shutdown();
    store.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  // 測試：發送通知
  setTimeout(async () => {
    console.log("\n🧪 Sending test notification...");
    await channelManager.sendNotification({
      message: "Claude Bridge is running! This is a test notification.",
      level: "info",
    });
  }, 2000);
}

main().catch((error) => {
  console.error("❌ Fatal error:", error);
  process.exit(1);
});
