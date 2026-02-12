#!/usr/bin/env node
/**
 * MCP Server 獨立進入點
 * 作為 stdio transport 運行，供 Claude Code 呼叫
 *
 * 使用方式：
 * node dist/mcp-server.js
 * 或註冊到 ~/.claude.json
 */

import "dotenv/config";
import { ChannelRegistry, ChannelManager } from "./channels/manager.js";
import { createMockChannel } from "./channels/mock/index.js";
import { createSlackChannel } from "./channels/slack/index.js";
import { loadConfig } from "./config/loader.js";
import { MCPBridgeServer } from "./mcp/server.js";

async function main() {
  // 注意：MCP Server 使用 stdio，所以不能用 console.log
  // 必須使用 console.error 輸出到 stderr
  console.error("🚀 Claude Bridge MCP Server starting...\n");

  // 1. 載入配置
  const config = loadConfig();
  console.error("✅ Configuration loaded");

  // 2. 建立 Channel Registry
  const registry = new ChannelRegistry();
  registry.register("mock", createMockChannel);
  registry.register("slack", createSlackChannel);
  // 可加入更多 channels...

  console.error(`📢 Available channels: ${registry.list().join(", ")}`);

  // 3. 建立 Channel Manager
  const channelManager = new ChannelManager(registry, {
    channels: config.channels as any,
  });

  await channelManager.initialize();
  console.error(`✅ ${channelManager.channelCount} channel(s) ready\n`);

  if (channelManager.channelCount === 0) {
    console.error("⚠️  Warning: No channels enabled. Enable at least one channel in .env");
    console.error("   Set SLACK_ENABLED=true or MOCK_ENABLED=true\n");
  }

  // 4. 建立並啟動 MCP Server
  const mcpServer = new MCPBridgeServer(channelManager, config.mcp);
  await mcpServer.start();

  console.error("\n✅ Claude Bridge MCP Server is ready!");
  console.error("\n📝 Available MCP Tools:");
  console.error("   - request_human_decision");
  console.error("   - send_notification\n");

  // 優雅關閉
  const shutdown = async () => {
    console.error("\n\n👋 Shutting down...");
    await mcpServer.stop();
    await channelManager.shutdown();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  console.error("❌ Fatal error:", error);
  process.exit(1);
});
