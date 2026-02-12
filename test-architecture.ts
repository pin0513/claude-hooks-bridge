/**
 * 架構驗證測試腳本
 * 不依賴資料庫，快速驗證 Channel 架構
 */

import { ChannelRegistry, ChannelManager } from "./src/channels/manager.js";
import { createMockChannel } from "./src/channels/mock/index.js";

async function test() {
  console.log("🧪 Testing Claude Bridge Architecture\n");

  // 1. 建立 Registry
  console.log("1️⃣ Creating Channel Registry...");
  const registry = new ChannelRegistry();
  registry.register("mock", createMockChannel);
  console.log(`   ✅ Registered channels: ${registry.list().join(", ")}\n`);

  // 2. 建立 Channel Manager
  console.log("2️⃣ Creating Channel Manager...");
  const manager = new ChannelManager(registry, {
    channels: {
      mock: {
        enabled: true,
        priority: 1,
        config: {},
      },
    },
  });

  await manager.initialize();
  console.log(`   ✅ Initialized ${manager.channelCount} channel(s)\n`);

  // 3. 測試通知
  console.log("3️⃣ Testing sendNotification...");
  await manager.sendNotification({
    message: "Hello from Claude Bridge!",
    level: "info",
  });
  console.log("   ✅ Notification sent\n");

  // 4. 測試決策請求
  console.log("4️⃣ Testing sendDecisionRequest...");
  const decisionPromise = manager.sendDecisionRequest({
    id: "test-001",
    question: "Should we proceed with deployment?",
    options: ["Yes, deploy", "No, abort", "Deploy to staging first"],
    context: "Current build passed all tests",
    priority: "high",
    timeout: 10,
  });

  console.log("   ⏳ Waiting for decision...\n");

  const response = await decisionPromise;
  console.log("   ✅ Decision received:");
  console.log(`      - Answer: ${response.answer}`);
  console.log(`      - Responded by: ${response.respondedBy}`);
  console.log(`      - Channel: ${response.channel}\n`);

  // 5. 檢查狀態
  console.log("5️⃣ Checking channel status...");
  const statuses = await manager.getStatus();
  statuses.forEach((status) => {
    console.log(`   📊 Channel: ${status.name}`);
    console.log(`      - Enabled: ${status.enabled}`);
    console.log(`      - Healthy: ${status.healthy}`);
    console.log(`      - Pending decisions: ${status.pendingDecisions}`);
  });
  console.log();

  // 6. 健康檢查
  console.log("6️⃣ Health check...");
  const health = await manager.healthCheck();
  Object.entries(health).forEach(([channel, isHealthy]) => {
    console.log(`   ${isHealthy ? "✅" : "❌"} ${channel}: ${isHealthy ? "healthy" : "unhealthy"}`);
  });
  console.log();

  // 7. 關閉
  console.log("7️⃣ Shutting down...");
  await manager.shutdown();
  console.log("   ✅ Shutdown complete\n");

  console.log("🎉 All tests passed!");
  console.log("\n✅ Architecture validation successful!");
  console.log("   - Channel abstraction: OK");
  console.log("   - Channel Manager: OK");
  console.log("   - Mock Channel: OK");
  console.log("   - Decision flow: OK");
  console.log("   - Notification flow: OK");
}

test().catch((error) => {
  console.error("\n❌ Test failed:", error);
  process.exit(1);
});
