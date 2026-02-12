/**
 * Slack Bot 核心模組
 * 使用 Socket Mode，不需要 public URL
 */

import { App, LogLevel } from "@slack/bolt";
import { Store } from "../db/store.js";

interface SlackBotConfig {
  botToken: string;
  appToken: string;
  channelId: string;
  store: Store;
}

export class SlackBot {
  private app: App;
  private store: Store;
  private channelId: string;

  constructor(config: SlackBotConfig) {
    this.store = config.store;
    this.channelId = config.channelId;

    this.app = new App({
      token: config.botToken,
      appToken: config.appToken,
      socketMode: true, // 使用 Socket Mode，不需要 public URL
      logLevel: LogLevel.INFO,
    });

    this.registerHandlers();
  }

  private registerHandlers(): void {
    // === Slash Commands ===

    // /claude do <task>
    this.app.command("/claude", async ({ command, ack, say }) => {
      await ack();

      const args = command.text.trim().split(/\s+/);
      const action = args[0]?.toLowerCase();

      try {
        switch (action) {
          case "do": {
            const task = args.slice(1).join(" ");
            if (!task) {
              await say("請提供任務描述。用法: `/claude do <task>`");
              return;
            }

            await this.handleDoCommand(task, say);
            break;
          }

          case "status": {
            await this.handleStatusCommand(say);
            break;
          }

          case "pending": {
            await this.handlePendingCommand(say);
            break;
          }

          case "approve": {
            const decisionId = args[1];
            if (!decisionId) {
              await say("請提供 Decision ID。用法: `/claude approve <decision-id>`");
              return;
            }

            await this.handleApproveCommand(
              decisionId,
              command.user_id,
              command.user_name || "unknown",
              say
            );
            break;
          }

          case "reject": {
            const decisionId = args[1];
            if (!decisionId) {
              await say("請提供 Decision ID。用法: `/claude reject <decision-id>`");
              return;
            }

            await this.handleRejectCommand(
              decisionId,
              command.user_id,
              command.user_name || "unknown",
              say
            );
            break;
          }

          case "help": {
            await this.handleHelpCommand(say);
            break;
          }

          default: {
            await say(
              `未知的指令: \`${action}\`\n使用 \`/claude help\` 查看可用指令。`
            );
          }
        }
      } catch (error) {
        console.error("[SlackBot] Command error:", error);
        await say(`❌ 執行指令時發生錯誤: ${error instanceof Error ? error.message : String(error)}`);
      }
    });

    // === Button Actions ===

    // 處理決策按鈕點擊
    this.app.action(/^decision_approve_/, async ({ action, ack, body, client }) => {
      await ack();

      if (action.type !== "button") return;

      const actionId = "action_id" in action ? action.action_id : "";
      const decisionId = actionId.replace("decision_approve_", "");
      const userId = body.user?.id || "unknown";
      const userName = ("name" in body.user && body.user.name) ||
                       ("username" in body.user && body.user.username) ||
                       "unknown";

      await this.handleApproveCommand(decisionId, userId, userName, async (msg: any) => {
        if ("message" in body && body.channel?.id) {
          await client.chat.postMessage({
            channel: body.channel.id,
            thread_ts: (body.message as { ts: string }).ts,
            text: typeof msg === "string" ? msg : msg.text || "",
          });
        }
      });

      // 更新原始訊息
      if ("message" in body && body.channel?.id) {
        await client.chat.update({
          channel: body.channel.id,
          ts: (body.message as { ts: string }).ts,
          text: `✅ 決策已批准 by <@${userId}>`,
          blocks: [
            {
              type: "section",
              text: {
                type: "mrkdwn",
                text: `✅ 決策已批准 by <@${userId}> at ${new Date().toLocaleString("zh-TW")}`,
              },
            },
          ],
        });
      }
    });

    this.app.action(/^decision_reject_/, async ({ action, ack, body, client }) => {
      await ack();

      if (action.type !== "button") return;

      const actionId = "action_id" in action ? action.action_id : "";
      const decisionId = actionId.replace("decision_reject_", "");
      const userId = body.user?.id || "unknown";
      const userName = ("name" in body.user && body.user.name) ||
                       ("username" in body.user && body.user.username) ||
                       "unknown";

      await this.handleRejectCommand(decisionId, userId, userName, async (msg: any) => {
        if ("message" in body && body.channel?.id) {
          await client.chat.postMessage({
            channel: body.channel.id,
            thread_ts: (body.message as { ts: string }).ts,
            text: typeof msg === "string" ? msg : msg.text || "",
          });
        }
      });

      // 更新原始訊息
      if ("message" in body && body.channel?.id) {
        await client.chat.update({
          channel: body.channel.id,
          ts: (body.message as { ts: string }).ts,
          text: `❌ 決策已拒絕 by <@${userId}>`,
          blocks: [
            {
              type: "section",
              text: {
                type: "mrkdwn",
                text: `❌ 決策已拒絕 by <@${userId}> at ${new Date().toLocaleString("zh-TW")}`,
              },
            },
          ],
        });
      }
    });
  }

  // === Command Handlers ===

  private async handleDoCommand(
    task: string,
    say: any
  ): Promise<void> {
    await say(`🚀 準備執行任務: ${task}\n\n⏳ 功能開發中，敬請期待...`);

    // TODO: Phase 3 - 整合 Claude Agent SDK
    // const response = await runClaudeTask(task, threadId);
  }

  private async handleStatusCommand(say: any): Promise<void> {
    const runningSessions = this.store.getRunningSessions();
    const pendingDecisions = this.store.getPendingDecisions();

    const blocks: any[] = [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: "📊 Claude Agent 狀態",
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*執行中的 Sessions:* ${runningSessions.length}\n*等待決策:* ${pendingDecisions.length}`,
        },
      },
    ];

    if (runningSessions.length > 0) {
      blocks.push({
        type: "divider",
      });
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: "*執行中的 Sessions:*",
        },
      });

      runningSessions.forEach((session) => {
        blocks.push({
          type: "section",
          text: {
            type: "mrkdwn",
            text: `• Session \`${session.id.substring(0, 8)}\` - Status: \`${session.status}\`\n  Last activity: ${new Date(session.lastActivity).toLocaleString("zh-TW")}`,
          },
        });
      });
    }

    if (pendingDecisions.length > 0) {
      blocks.push({
        type: "divider",
      });
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: "*等待決策:*",
        },
      });

      pendingDecisions.forEach((decision) => {
        blocks.push({
          type: "section",
          text: {
            type: "mrkdwn",
            text: `• \`${decision.id.substring(0, 8)}\` - ${decision.question}`,
          },
        });
      });
    }

    await say({ blocks });
  }

  private async handlePendingCommand(say: any): Promise<void> {
    const pendingDecisions = this.store.getPendingDecisions();

    if (pendingDecisions.length === 0) {
      await say("目前沒有等待中的決策。");
      return;
    }

    const blocks: any[] = [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: "⏳ 等待中的決策",
        },
      },
    ];

    pendingDecisions.forEach((decision) => {
      blocks.push({
        type: "divider",
      });
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Question:* ${decision.question}\n*Decision ID:* \`${decision.id}\`\n*Created:* ${new Date(decision.createdAt).toLocaleString("zh-TW")}`,
        },
      });

      if (decision.context) {
        blocks.push({
          type: "section",
          text: {
            type: "mrkdwn",
            text: `*Context:* ${decision.context}`,
          },
        });
      }

      if (decision.options.length > 0) {
        blocks.push({
          type: "section",
          text: {
            type: "mrkdwn",
            text: `*Options:* ${decision.options.join(", ")}`,
          },
        });
      }

      blocks.push({
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "✅ Approve" },
            style: "primary",
            action_id: `decision_approve_${decision.id}`,
            value: decision.id,
          },
          {
            type: "button",
            text: { type: "plain_text", text: "❌ Reject" },
            style: "danger",
            action_id: `decision_reject_${decision.id}`,
            value: decision.id,
          },
        ],
      });
    });

    await say({ blocks });
  }

  private async handleApproveCommand(
    decisionId: string,
    userId: string,
    userName: string,
    say: any
  ): Promise<void> {
    const resolved = this.store.resolveDecision(
      decisionId,
      "approved",
      `${userName} (${userId})`
    );

    if (resolved) {
      await say(`✅ 決策 \`${decisionId}\` 已批准 by <@${userId}>`);

      // TODO: Phase 2 - 通知 MCP Server
      // await notifyMCPServer(decisionId, "approved");
    } else {
      await say(`⚠️ 找不到決策 \`${decisionId}\` 或決策已被處理。`);
    }
  }

  private async handleRejectCommand(
    decisionId: string,
    userId: string,
    userName: string,
    say: any
  ): Promise<void> {
    const resolved = this.store.resolveDecision(
      decisionId,
      "rejected",
      `${userName} (${userId})`
    );

    if (resolved) {
      await say(`❌ 決策 \`${decisionId}\` 已拒絕 by <@${userId}>`);

      // TODO: Phase 2 - 通知 MCP Server
      // await notifyMCPServer(decisionId, "rejected");
    } else {
      await say(`⚠️ 找不到決策 \`${decisionId}\` 或決策已被處理。`);
    }
  }

  private async handleHelpCommand(say: any): Promise<void> {
    const blocks = [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: "🤖 Claude Slack Bridge - 指令說明",
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: "*可用指令:*",
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text:
            "`/claude do <task>` - 啟動新的 Claude Agent 任務\n" +
            "`/claude status` - 查看執行中的 sessions 和等待決策\n" +
            "`/claude pending` - 列出所有等待中的決策\n" +
            "`/claude approve <id>` - 批准決策\n" +
            "`/claude reject <id>` - 拒絕決策\n" +
            "`/claude help` - 顯示此說明",
        },
      },
      {
        type: "divider",
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: "*範例:*\n`/claude do 檢查 build status`\n`/claude approve abc-123`",
        },
      },
    ];

    await say({ blocks });
  }

  // === Public Methods ===

  async sendDecisionRequest(
    decisionId: string,
    question: string,
    options: string[],
    context?: string
  ): Promise<{ threadTs: string; messageTs: string }> {
    const blocks: any[] = [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: "🔔 Claude Agent 需要您的決策",
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Question:*\n${question}`,
        },
      },
    ];

    if (context) {
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Context:*\n${context}`,
        },
      });
    }

    if (options.length > 0) {
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Options:* ${options.join(", ")}`,
        },
      });

      blocks.push({
        type: "actions",
        elements: options.slice(0, 5).map((option) => ({
          type: "button",
          text: { type: "plain_text", text: option.substring(0, 75) },
          action_id: `decision_option_${decisionId}_${option}`,
          value: option,
        })),
      });
    }

    blocks.push({
      type: "context",
      elements: [
        {
          type: "mrkdwn",
          text: `Decision ID: \`${decisionId}\``,
        },
      ],
    });

    const result = await this.app.client.chat.postMessage({
      channel: this.channelId,
      text: `Claude Agent 需要您的決策: ${question}`,
      blocks,
    });

    return {
      threadTs: result.ts || "",
      messageTs: result.ts || "",
    };
  }

  async start(): Promise<void> {
    await this.app.start();
    console.log("⚡️ Slack Bot is running (Socket Mode)");
  }

  async stop(): Promise<void> {
    await this.app.stop();
    console.log("👋 Slack Bot stopped");
  }
}
