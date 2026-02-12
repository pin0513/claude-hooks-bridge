import { App } from "@slack/bolt";
import dotenv from "dotenv";

dotenv.config();

async function testSlack() {
  console.log("🧪 測試 Slack 連線...\n");

  const app = new App({
    token: process.env.SLACK_BOT_TOKEN,
    appToken: process.env.SLACK_APP_TOKEN,
    socketMode: true,
  });

  try {
    // 測試 auth
    const auth = await app.client.auth.test();
    console.log("✅ Bot Token 有效");
    console.log(`   Bot User ID: ${auth.user_id}`);
    console.log(`   Team: ${auth.team}\n`);

    // 測試發送訊息到 channel
    const channelId = process.env.SLACK_CHANNEL_ID;
    console.log(`📤 嘗試發送訊息到: ${channelId}`);
    
    const result = await app.client.chat.postMessage({
      channel: channelId!,
      text: "🧪 測試訊息 - Claude Hooks Bridge 連線測試",
    });

    console.log("✅ 訊息發送成功！");
    console.log(`   Message TS: ${result.ts}\n`);

    await app.start();
    console.log("✅ Socket Mode 連線成功\n");
    
    setTimeout(() => {
      process.exit(0);
    }, 2000);

  } catch (error: any) {
    console.error("❌ 錯誤:", error.message);
    if (error.data) {
      console.error("   詳細:", error.data);
    }
    process.exit(1);
  }
}

testSlack();
