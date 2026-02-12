/**
 * 配置 Schema 定義
 * 支援多種 Channels 的配置
 */

import { z } from "zod";

/**
 * Slack Channel 配置 Schema
 */
export const SlackConfigSchema = z.object({
  botToken: z.string().min(1, "Slack Bot Token is required"),
  appToken: z.string().min(1, "Slack App Token is required"),
  channelId: z.string().min(1, "Slack Channel ID is required"),
  signingSecret: z.string().optional(),
});

/**
 * Line Channel 配置 Schema
 */
export const LineConfigSchema = z.object({
  channelSecret: z.string().min(1, "LINE Channel Secret is required"),
  channelAccessToken: z.string().min(1, "LINE Channel Access Token is required"),
  userId: z.string().min(1, "LINE User ID is required"),
});

/**
 * Discord Channel 配置 Schema
 */
export const DiscordConfigSchema = z.object({
  botToken: z.string().min(1, "Discord Bot Token is required"),
  channelId: z.string().min(1, "Discord Channel ID is required"),
});

/**
 * Teams Channel 配置 Schema
 */
export const TeamsConfigSchema = z.object({
  webhookUrl: z.string().url("Teams Webhook URL must be valid"),
});

/**
 * 總配置 Schema
 */
export const ConfigSchema = z.object({
  channels: z.object({
    slack: z
      .object({
        enabled: z.boolean().default(false),
        priority: z.number().int().min(0).default(10),
        config: SlackConfigSchema.partial().optional(),
      })
      .optional(),
    line: z
      .object({
        enabled: z.boolean().default(false),
        priority: z.number().int().min(0).default(20),
        config: LineConfigSchema.partial().optional(),
      })
      .optional(),
    discord: z
      .object({
        enabled: z.boolean().default(false),
        priority: z.number().int().min(0).default(30),
        config: DiscordConfigSchema.partial().optional(),
      })
      .optional(),
    teams: z
      .object({
        enabled: z.boolean().default(false),
        priority: z.number().int().min(0).default(40),
        config: TeamsConfigSchema.partial().optional(),
      })
      .optional(),
  }),
  mcp: z
    .object({
      port: z.number().int().min(1024).max(65535).default(3847),
      token: z.string().min(8, "MCP Bridge token must be at least 8 characters"),
    })
    .optional(),
  database: z
    .object({
      path: z.string().default("./data/sessions.db"),
    })
    .optional(),
});

export type Config = z.infer<typeof ConfigSchema>;
export type SlackConfig = z.infer<typeof SlackConfigSchema>;
export type LineConfig = z.infer<typeof LineConfigSchema>;
export type DiscordConfig = z.infer<typeof DiscordConfigSchema>;
export type TeamsConfig = z.infer<typeof TeamsConfigSchema>;
