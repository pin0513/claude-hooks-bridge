/**
 * MCP Tools 定義
 * 提供給 Claude Code Agent 的工具
 */

import { z } from "zod";

/**
 * request_human_decision Tool Schema
 */
export const RequestHumanDecisionSchema = z.object({
  question: z.string().min(1).describe("The question to ask the human operator"),
  options: z
    .array(z.string())
    .optional()
    .describe("List of options for the human to choose from (optional)"),
  context: z.string().optional().describe("Additional context to help the human decide"),
  priority: z
    .enum(["low", "normal", "high", "critical"])
    .optional()
    .default("normal")
    .describe("Priority level of the decision"),
  timeout: z
    .number()
    .int()
    .min(10)
    .max(3600)
    .optional()
    .default(300)
    .describe("Timeout in seconds (default: 300s, max: 3600s)"),
});

export type RequestHumanDecisionInput = z.infer<typeof RequestHumanDecisionSchema>;

/**
 * send_notification Tool Schema
 */
export const SendNotificationSchema = z.object({
  message: z.string().min(1).describe("The notification message"),
  level: z
    .enum(["info", "warning", "error", "success"])
    .optional()
    .default("info")
    .describe("Notification level"),
  channel: z.string().optional().describe("Specific channel to send to (optional, defaults to all)"),
});

export type SendNotificationInput = z.infer<typeof SendNotificationSchema>;

/**
 * MCP Tool 定義
 */
export const MCP_TOOLS = {
  request_human_decision: {
    name: "request_human_decision",
    description:
      "Request a decision from the human operator and wait for their response. " +
      "Use this when you need human approval, clarification, or a choice between options. " +
      "The request will be sent to all enabled notification channels (Slack, LINE, etc.), " +
      "and the first response will be returned.",
    inputSchema: {
      type: "object" as const,
      properties: {
        question: {
          type: "string" as const,
          description: "The question to ask the human operator",
        },
        options: {
          type: "array" as const,
          items: { type: "string" as const },
          description: "List of options for the human to choose from (optional)",
        },
        context: {
          type: "string" as const,
          description: "Additional context to help the human decide",
        },
        priority: {
          type: "string" as const,
          enum: ["low", "normal", "high", "critical"],
          description: "Priority level of the decision (default: normal)",
        },
        timeout: {
          type: "number" as const,
          description: "Timeout in seconds (default: 300s, max: 3600s)",
          minimum: 10,
          maximum: 3600,
        },
      },
      required: ["question"],
    },
  },

  send_notification: {
    name: "send_notification",
    description:
      "Send a one-way notification to the human operator. " +
      "Does not wait for a response. Use this for informational messages, warnings, or status updates.",
    inputSchema: {
      type: "object" as const,
      properties: {
        message: {
          type: "string" as const,
          description: "The notification message",
        },
        level: {
          type: "string" as const,
          enum: ["info", "warning", "error", "success"],
          description: "Notification level (default: info)",
        },
        channel: {
          type: "string" as const,
          description: "Specific channel to send to (optional, defaults to all)",
        },
      },
      required: ["message"],
    },
  },
} as const;
