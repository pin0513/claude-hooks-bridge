/**
 * Mock Channel - 用於測試和開發
 * 不需要外部服務，直接在 console 顯示訊息
 */

import type {
  IChannel,
  DecisionRequest,
  UserResponse,
  Notification,
  ChannelStatus,
} from "../types.js";

export class MockChannel implements IChannel {
  readonly name = "mock";
  readonly displayName = "Mock Channel";
  readonly description = "Mock channel for testing (console output)";

  private initialized = false;
  private pendingDecisions = new Map<
    string,
    {
      request: DecisionRequest;
      resolver: (response: UserResponse) => void;
      rejector: (error: Error) => void;
    }
  >();

  get isInitialized(): boolean {
    return this.initialized;
  }

  async initialize(config: Record<string, any>): Promise<void> {
    console.log("[MockChannel] Initializing with config:", config);
    this.initialized = true;
  }

  async start(): Promise<void> {
    console.log("[MockChannel] ✅ Started (Console Mode)");
    console.log("[MockChannel] 💡 Tip: Type answers in console when prompted\n");
  }

  async stop(): Promise<void> {
    console.log("[MockChannel] 👋 Stopped");
    this.initialized = false;
  }

  async sendDecisionRequest(request: DecisionRequest): Promise<UserResponse> {
    console.log("\n" + "=".repeat(60));
    console.log("🔔 DECISION REQUEST");
    console.log("=".repeat(60));
    console.log(`📝 Question: ${request.question}`);

    if (request.context) {
      console.log(`ℹ️  Context: ${request.context}`);
    }

    if (request.options.length > 0) {
      console.log(`\n📋 Options:`);
      request.options.forEach((opt, i) => {
        console.log(`   ${i + 1}. ${opt}`);
      });
    }

    console.log(`\n🆔 Decision ID: ${request.id}`);
    console.log(`⏱️  Timeout: ${request.timeout || 300}s`);
    console.log(`⚡ Priority: ${request.priority || "normal"}`);
    console.log("=".repeat(60));

    // 自動回應（模擬第一個選項或預設答案）
    return new Promise((resolve, reject) => {
      const timeout = request.timeout || 300;

      // 設定超時
      const timer = setTimeout(() => {
        this.pendingDecisions.delete(request.id);
        console.log(`\n❌ Decision ${request.id} timed out\n`);
        reject(new Error(`Decision ${request.id} timed out after ${timeout}s`));
      }, timeout * 1000);

      this.pendingDecisions.set(request.id, { request, resolver: resolve, rejector: reject });

      // 模擬：2 秒後自動回應第一個選項
      setTimeout(() => {
        const answer = request.options[0] || "mock-approved";
        console.log(`\n✅ [MockChannel] Auto-responding: "${answer}"\n`);

        clearTimeout(timer);
        this.pendingDecisions.delete(request.id);

        const response: UserResponse = {
          decisionId: request.id,
          answer,
          respondedBy: "mock-user",
          respondedAt: new Date().toISOString(),
          channel: this.name,
          metadata: { auto: true },
        };

        resolve(response);
      }, 2000);
    });
  }

  async sendNotification(notification: Notification): Promise<void> {
    const emoji = {
      info: "ℹ️",
      warning: "⚠️",
      error: "❌",
      success: "✅",
    }[notification.level || "info"];

    console.log(`\n${emoji} [MockChannel] ${notification.message}\n`);
  }

  async healthCheck(): Promise<boolean> {
    return this.initialized;
  }

  async getStatus(): Promise<ChannelStatus> {
    return {
      name: this.name,
      enabled: this.initialized,
      healthy: this.initialized,
      pendingDecisions: this.pendingDecisions.size,
      metadata: {
        mode: "console",
        auto_response: true,
      },
    };
  }
}

/**
 * Mock Channel Factory
 */
export function createMockChannel(): IChannel {
  return new MockChannel();
}
