/**
 * Slack Channel 實作
 * 將原本的 SlackBot 重構為符合 IChannel 介面的 plugin
 */

import { App, LogLevel } from "@slack/bolt";
import type {
  IChannel,
  DecisionRequest,
  UserResponse,
  Notification,
  ChannelStatus,
} from "../types.js";

/**
 * Slack Channel 配置
 */
export interface SlackChannelConfig {
  botToken: string;
  appToken: string;
  channelId: string;
  signingSecret?: string;
}

/**
 * Slack Channel 實作
 */
export class SlackChannel implements IChannel {
  readonly name = "slack";
  readonly displayName = "Slack";
  readonly description = "Slack workspace integration via Socket Mode";

  private app?: App;
  private config?: SlackChannelConfig;
  private pendingDecisions = new Map<
    string,
    {
      request: DecisionRequest;
      resolver: (response: UserResponse) => void;
      rejector: (error: Error) => void;
      timer?: NodeJS.Timeout;
    }
  >();

  get isInitialized(): boolean {
    return this.app !== undefined;
  }

  async initialize(config: Record<string, any>): Promise<void> {
    this.config = config as SlackChannelConfig;

    if (!this.config.botToken || !this.config.appToken || !this.config.channelId) {
      throw new Error("Slack channel requires botToken, appToken, and channelId");
    }

    this.app = new App({
      token: this.config.botToken,
      appToken: this.config.appToken,
      socketMode: true,
      logLevel: LogLevel.INFO,
    });

    this.registerHandlers();
  }

  async start(): Promise<void> {
    if (!this.app) {
      throw new Error("Slack channel not initialized");
    }

    await this.app.start();
    console.log("[SlackChannel] ⚡️ Started (Socket Mode)");
  }

  async stop(): Promise<void> {
    if (!this.app) return;

    await this.app.stop();
    console.log("[SlackChannel] 👋 Stopped");
  }

  async sendDecisionRequest(request: DecisionRequest): Promise<UserResponse> {
    if (!this.app || !this.config) {
      throw new Error("Slack channel not initialized");
    }

    // 建立 Promise，等待使用者回應
    const promise = new Promise<UserResponse>((resolve, reject) => {
      const timeout = request.timeout || 300;

      // 設定超時
      const timer = setTimeout(() => {
        this.pendingDecisions.delete(request.id);
        reject(new Error(`Decision ${request.id} timed out after ${timeout}s`));
      }, timeout * 1000);

      this.pendingDecisions.set(request.id, {
        request,
        resolver: resolve,
        rejector: reject,
        timer,
      });
    });

    // 發送 Slack 訊息
    await this.sendSlackDecisionMessage(request);

    return promise;
  }

  async sendNotification(notification: Notification): Promise<void> {
    if (!this.app || !this.config) {
      throw new Error("Slack channel not initialized");
    }

    const emoji = {
      info: "ℹ️",
      warning: "⚠️",
      error: "❌",
      success: "✅",
    }[notification.level || "info"];

    await this.app.client.chat.postMessage({
      channel: this.config.channelId,
      text: `${emoji} ${notification.message}`,
    });
  }

  async healthCheck(): Promise<boolean> {
    if (!this.app) return false;

    try {
      await this.app.client.auth.test();
      return true;
    } catch {
      return false;
    }
  }

  async getStatus(): Promise<ChannelStatus> {
    return {
      name: this.name,
      enabled: this.isInitialized,
      healthy: await this.healthCheck(),
      pendingDecisions: this.pendingDecisions.size,
      metadata: {
        channelId: this.config?.channelId,
      },
    };
  }

  // === Private Methods ===

  private registerHandlers(): void {
    if (!this.app) return;

    // 處理按鈕點擊
    this.app.action(/^decision_/, async ({ action, ack, body, client }) => {
      await ack();

      if (action.type !== "button") return;

      const actionId = "action_id" in action ? action.action_id : "";
      const match = actionId.match(/^decision_(.+?)_(.+)$/);
      if (!match) return;

      const [, decisionId, answer] = match;
      const userId = body.user?.id || "unknown";
      const userName =
        ("name" in body.user && body.user.name) ||
        ("username" in body.user && body.user.username) ||
        "unknown";

      this.resolveDecision(decisionId, answer, `${userName} (${userId})`);

      // 更新訊息
      if ("message" in body && body.channel?.id) {
        await client.chat.update({
          channel: body.channel.id,
          ts: (body.message as { ts: string }).ts,
          text: `✅ Decision: ${answer} by <@${userId}>`,
          blocks: [
            {
              type: "section",
              text: {
                type: "mrkdwn",
                text: `✅ Decision: *${answer}* by <@${userId}> at ${new Date().toLocaleString("zh-TW")}`,
              },
            },
          ],
        });
      }
    });
  }

  private async sendSlackDecisionMessage(request: DecisionRequest): Promise<void> {
    if (!this.app || !this.config) return;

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
          text: `*Question:*\n${request.question}`,
        },
      },
    ];

    if (request.context) {
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Context:*\n${request.context}`,
        },
      });
    }

    if (request.options.length > 0) {
      blocks.push({
        type: "actions",
        elements: request.options.slice(0, 5).map((option) => ({
          type: "button",
          text: { type: "plain_text", text: option.substring(0, 75) },
          action_id: `decision_${request.id}_${option}`,
          value: option,
        })),
      });
    }

    blocks.push({
      type: "context",
      elements: [
        {
          type: "mrkdwn",
          text: `Decision ID: \`${request.id}\` | Priority: ${request.priority || "normal"}`,
        },
      ],
    });

    await this.app.client.chat.postMessage({
      channel: this.config.channelId,
      text: `Claude Agent 需要您的決策: ${request.question}`,
      blocks,
    });
  }

  private resolveDecision(decisionId: string, answer: string, respondedBy: string): void {
    const pending = this.pendingDecisions.get(decisionId);
    if (!pending) return;

    // 清除超時 timer
    if (pending.timer) {
      clearTimeout(pending.timer);
    }

    this.pendingDecisions.delete(decisionId);

    const response: UserResponse = {
      decisionId,
      answer,
      respondedBy,
      respondedAt: new Date().toISOString(),
      channel: this.name,
    };

    pending.resolver(response);
  }
}

/**
 * Slack Channel Factory
 */
export function createSlackChannel(): IChannel {
  return new SlackChannel();
}
