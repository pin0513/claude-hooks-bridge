#!/usr/bin/env tsx
/**
 * Claude Hooks Bridge - 互動式設定工具
 */

import * as readline from "node:readline";
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function question(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

async function main() {
  console.log("\n🚀 Claude Hooks Bridge 設定精靈\n");
  console.log("這個工具會協助您設定 Claude Hooks Bridge。\n");

  // 1. 選擇要啟用的 Channel
  console.log("📢 您想使用哪種通知方式？\n");
  console.log("1. Mock Channel（測試用，自動回應）");
  console.log("2. Slack（需要 Slack App）");
  console.log("3. 兩者都要\n");

  const choice = await question("請選擇 [1/2/3]: ");

  const config: any = {
    MOCK_ENABLED: "false",
    SLACK_ENABLED: "false",
    MCP_BRIDGE_PORT: "3847",
    MCP_BRIDGE_TOKEN: "",
    DB_PATH: "./data/sessions.db",
  };

  // 2. 根據選擇設定
  if (choice === "1" || choice === "3") {
    console.log("\n✅ 啟用 Mock Channel");
    config.MOCK_ENABLED = "true";
    config.MOCK_PRIORITY = "1";
  }

  if (choice === "2" || choice === "3") {
    console.log("\n📱 設定 Slack Channel\n");
    console.log("請先到 https://api.slack.com/apps 建立 Slack App");
    console.log("並取得以下 tokens：\n");

    const slackBotToken = await question("SLACK_BOT_TOKEN (xoxb-...): ");
    const slackAppToken = await question("SLACK_APP_TOKEN (xapp-...): ");

    if (!slackBotToken.startsWith("xoxb-")) {
      console.log("\n⚠️  警告：Bot Token 格式不正確（應該以 xoxb- 開頭）");
    }

    if (!slackAppToken.startsWith("xapp-")) {
      console.log("\n⚠️  警告：App Token 格式不正確（應該以 xapp- 開頭）");
    }

    config.SLACK_ENABLED = "true";
    config.SLACK_BOT_TOKEN = slackBotToken;
    config.SLACK_APP_TOKEN = slackAppToken;
    config.SLACK_PRIORITY = "1";
  }

  // 3. 詢問是否要設定 HTTP API token
  console.log("\n🔐 是否要為 HTTP API 設定密碼？");
  console.log("（如果設定，外部查詢需要提供 Authorization header）\n");
  const needToken = await question("需要密碼保護嗎？ [y/N]: ");

  if (needToken.toLowerCase() === "y") {
    const token = await question("請輸入密碼: ");
    config.MCP_BRIDGE_TOKEN = token;
  }

  // 4. 儲存 .env
  console.log("\n💾 正在儲存設定...");

  const envPath = resolve(process.cwd(), ".env");
  const envContent = Object.entries(config)
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  writeFileSync(envPath, envContent);
  console.log(`✅ 設定已儲存到: ${envPath}\n`);

  // 5. 顯示下一步
  console.log("📋 下一步：\n");

  if (config.SLACK_ENABLED === "true") {
    console.log("1. 確保 Slack App 已正確設定：");
    console.log("   - Socket Mode 已啟用");
    console.log("   - Bot Token Scopes 已設定");
    console.log("   - Event Subscriptions 已啟用");
    console.log("   詳細說明請參考 SLACK_SETUP.md\n");
  }

  console.log("2. 編譯專案：");
  console.log("   pnpm run build\n");

  console.log("3. 測試 MCP Server：");
  console.log("   pnpm run dev:mcp\n");

  console.log("4. 更新 Claude Code 設定：");
  console.log("   需要更新 ~/.claude.json 中的 env 變數");
  console.log(`   將 SLACK_ENABLED 改為 ${config.SLACK_ENABLED}`);
  console.log(`   將 MOCK_ENABLED 改為 ${config.MOCK_ENABLED}\n`);

  const updateClaude = await question("是否要自動更新 Claude Code 設定？ [y/N]: ");

  if (updateClaude.toLowerCase() === "y") {
    try {
      const claudeJsonPath = resolve(process.env.HOME!, ".claude.json");

      if (!existsSync(claudeJsonPath)) {
        console.log("❌ 找不到 ~/.claude.json");
      } else {
        const claudeJson = JSON.parse(readFileSync(claudeJsonPath, "utf-8"));
        const devProject = claudeJson.projects?.["/Users/paul_huang/DEV"];

        if (devProject?.mcpServers?.["claude-hooks-bridge"]) {
          devProject.mcpServers["claude-hooks-bridge"].env = {
            SLACK_ENABLED: config.SLACK_ENABLED,
            MOCK_ENABLED: config.MOCK_ENABLED,
            MCP_BRIDGE_PORT: config.MCP_BRIDGE_PORT,
          };

          writeFileSync(claudeJsonPath, JSON.stringify(claudeJson, null, 2));
          console.log("✅ Claude Code 設定已更新\n");
          console.log("⚠️  請重啟 Claude Code 讓設定生效");
        } else {
          console.log("❌ 找不到 claude-hooks-bridge MCP Server 設定");
          console.log("請先執行註冊步驟");
        }
      }
    } catch (error) {
      console.log(`❌ 更新失敗: ${error}`);
    }
  }

  console.log("\n🎉 設定完成！\n");
  rl.close();
}

main().catch((error) => {
  console.error("❌ 錯誤:", error);
  process.exit(1);
});
