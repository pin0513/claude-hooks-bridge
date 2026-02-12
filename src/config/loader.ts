/**
 * 配置載入器
 * 從環境變數或配置檔載入設定
 */

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ConfigSchema, type Config } from "./schema.js";

/**
 * 從環境變數載入 Slack 配置
 */
function loadSlackFromEnv(): Config["channels"]["slack"] {
  const enabled = process.env.SLACK_ENABLED === "true";
  if (!enabled) return undefined;

  return {
    enabled: true,
    priority: parseInt(process.env.SLACK_PRIORITY || "10", 10),
    config: {
      botToken: process.env.SLACK_BOT_TOKEN || "",
      appToken: process.env.SLACK_APP_TOKEN || "",
      channelId: process.env.SLACK_CHANNEL_ID || "",
      signingSecret: process.env.SLACK_SIGNING_SECRET,
    },
  };
}

/**
 * 從環境變數載入 Mock 配置
 */
function loadMockFromEnv(): any {
  const enabled = process.env.MOCK_ENABLED === "true";
  if (!enabled) return undefined;

  return {
    enabled: true,
    priority: parseInt(process.env.MOCK_PRIORITY || "1", 10),
    config: {},
  };
}

/**
 * 從環境變數載入 Line 配置
 */
function loadLineFromEnv(): Config["channels"]["line"] {
  const enabled = process.env.LINE_ENABLED === "true";
  if (!enabled) return undefined;

  return {
    enabled: true,
    priority: parseInt(process.env.LINE_PRIORITY || "20", 10),
    config: {
      channelSecret: process.env.LINE_CHANNEL_SECRET || "",
      channelAccessToken: process.env.LINE_CHANNEL_ACCESS_TOKEN || "",
      userId: process.env.LINE_USER_ID || "",
    },
  };
}

/**
 * 從環境變數載入配置
 */
export function loadConfigFromEnv(): Config {
  return {
    channels: {
      mock: loadMockFromEnv(),
      slack: loadSlackFromEnv(),
      line: loadLineFromEnv(),
      // 其他 channels 可以類似方式加入
    } as any,
    mcp: {
      port: parseInt(process.env.MCP_BRIDGE_PORT || "3847", 10),
      token: process.env.MCP_BRIDGE_TOKEN || "",
    },
    database: {
      path: process.env.DB_PATH || "./data/sessions.db",
    },
  };
}

/**
 * 從 JSON 檔案載入配置
 */
export function loadConfigFromFile(configPath: string): Config {
  if (!existsSync(configPath)) {
    throw new Error(`Config file not found: ${configPath}`);
  }

  const content = readFileSync(configPath, "utf-8");
  const json = JSON.parse(content);

  return ConfigSchema.parse(json);
}

/**
 * 載入配置（優先使用配置檔，否則使用環境變數）
 */
export function loadConfig(configPath?: string): Config {
  const defaultConfigPath = join(process.cwd(), "config.json");

  // 1. 如果指定了配置檔且存在，使用配置檔
  if (configPath && existsSync(configPath)) {
    console.log(`[Config] Loading from file: ${configPath}`);
    return loadConfigFromFile(configPath);
  }

  // 2. 如果預設配置檔存在，使用預設配置檔
  if (existsSync(defaultConfigPath)) {
    console.log(`[Config] Loading from default config file: ${defaultConfigPath}`);
    return loadConfigFromFile(defaultConfigPath);
  }

  // 3. 否則從環境變數載入
  console.log("[Config] Loading from environment variables");
  return loadConfigFromEnv();
}

/**
 * 驗證配置
 */
export function validateConfig(config: Config): {
  valid: boolean;
  errors: string[];
} {
  try {
    ConfigSchema.parse(config);
    return { valid: true, errors: [] };
  } catch (error: any) {
    const errors = error.errors?.map((e: any) => `${e.path.join(".")}: ${e.message}`) || [error.message];
    return { valid: false, errors };
  }
}
