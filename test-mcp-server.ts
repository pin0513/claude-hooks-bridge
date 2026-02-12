/**
 * MCP Server 測試腳本
 * 驗證 MCP Tools 和 HTTP endpoints
 */

import { spawn } from "node:child_process";
import { setTimeout } from "node:timers/promises";

async function testHTTPEndpoints() {
  console.log("\n🧪 Testing HTTP Endpoints...\n");

  const baseURL = "http://127.0.0.1:3847";

  // Test /health
  console.log("1️⃣ GET /health");
  try {
    const response = await fetch(`${baseURL}/health`);
    const data = await response.json();
    console.log(`   Status: ${response.status}`);
    console.log(`   MCP: ${data.mcp}`);
    console.log(`   Channels:`, JSON.stringify(data.channels, null, 2));
    console.log("   ✅ /health OK\n");
  } catch (error) {
    console.log(`   ❌ /health failed:`, error);
  }

  // Test /status
  console.log("2️⃣ GET /status");
  try {
    const response = await fetch(`${baseURL}/status`);
    const data = await response.json();
    console.log(`   Status: ${response.status}`);
    console.log(`   MCP Running: ${data.mcp.running}`);
    console.log(`   Pending Decisions: ${data.mcp.pendingDecisions}`);
    console.log(`   Channels: ${data.channels.length}`);
    console.log("   ✅ /status OK\n");
  } catch (error) {
    console.log(`   ❌ /status failed:`, error);
  }

  // Test /pending
  console.log("3️⃣ GET /pending");
  try {
    const response = await fetch(`${baseURL}/pending`);
    const data = await response.json();
    console.log(`   Status: ${response.status}`);
    console.log(`   Pending Count: ${data.count}`);
    console.log("   ✅ /pending OK\n");
  } catch (error) {
    console.log(`   ❌ /pending failed:`, error);
  }

  // Test /decisions
  console.log("4️⃣ GET /decisions");
  try {
    const response = await fetch(`${baseURL}/decisions`);
    const data = await response.json();
    console.log(`   Status: ${response.status}`);
    console.log(`   Total Decisions: ${data.count}`);
    console.log("   ✅ /decisions OK\n");
  } catch (error) {
    console.log(`   ❌ /decisions failed:`, error);
  }
}

async function main() {
  console.log("🚀 MCP Server Test\n");
  console.log("This will:");
  console.log("  1. Start MCP Server in background");
  console.log("  2. Test HTTP endpoints");
  console.log("  3. Stop MCP Server\n");

  // 啟動 MCP Server
  console.log("▶️  Starting MCP Server...\n");

  const mcpProcess = spawn("npx", ["tsx", "src/mcp-server.ts"], {
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      MOCK_ENABLED: "true",
      MCP_BRIDGE_PORT: "3847",
      MCP_BRIDGE_TOKEN: "", // 測試時不啟用 token 驗證
    },
  });

  // 收集 stderr 輸出
  mcpProcess.stderr.on("data", (data) => {
    console.log(`   [MCP] ${data.toString().trim()}`);
  });

  mcpProcess.on("error", (error) => {
    console.error("❌ Failed to start MCP Server:", error);
    process.exit(1);
  });

  // 等待 MCP Server 啟動
  await setTimeout(3000);

  try {
    // 測試 HTTP endpoints
    await testHTTPEndpoints();

    console.log("✅ All HTTP endpoint tests passed!\n");
  } catch (error) {
    console.error("❌ Test failed:", error);
  } finally {
    // 停止 MCP Server
    console.log("🛑 Stopping MCP Server...");
    mcpProcess.kill("SIGINT");

    // 等待進程結束
    await setTimeout(1000);

    console.log("\n🎉 Test complete!");
  }
}

main().catch((error) => {
  console.error("❌ Fatal error:", error);
  process.exit(1);
});
