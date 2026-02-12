/**
 * Channel Manager - 管理多個通知管道
 */

import type {
  IChannel,
  DecisionRequest,
  UserResponse,
  Notification,
  ChannelStatus,
  ChannelConfig,
  IChannelRegistry,
  ChannelFactory,
} from "./types.js";

/**
 * Channel Registry 實作
 */
export class ChannelRegistry implements IChannelRegistry {
  private factories = new Map<string, ChannelFactory>();

  register(name: string, factory: ChannelFactory): void {
    if (this.factories.has(name)) {
      console.warn(`[ChannelRegistry] Channel "${name}" is already registered. Overwriting.`);
    }
    this.factories.set(name, factory);
    console.log(`[ChannelRegistry] Registered channel: ${name}`);
  }

  get(name: string): ChannelFactory | undefined {
    return this.factories.get(name);
  }

  list(): string[] {
    return Array.from(this.factories.keys());
  }

  has(name: string): boolean {
    return this.factories.has(name);
  }
}

/**
 * Channel Manager 配置
 */
export interface ChannelManagerConfig {
  channels: Record<string, ChannelConfig>; // channel name -> config
}

/**
 * Channel Manager - 協調多個 Channels
 */
export class ChannelManager {
  private registry: IChannelRegistry;
  private channels = new Map<string, IChannel>();
  private config: ChannelManagerConfig;

  constructor(registry: IChannelRegistry, config: ChannelManagerConfig) {
    this.registry = registry;
    this.config = config;
  }

  /**
   * 初始化所有啟用的 Channels
   */
  async initialize(): Promise<void> {
    console.log("[ChannelManager] Initializing channels...");

    const enabledChannels = Object.entries(this.config.channels)
      .filter(([, cfg]) => cfg && cfg.enabled)
      .sort((a, b) => (a[1].priority || 999) - (b[1].priority || 999));

    for (const [name, channelConfig] of enabledChannels) {
      const factory = this.registry.get(name);

      if (!factory) {
        console.error(`[ChannelManager] Channel "${name}" is not registered. Skipping.`);
        continue;
      }

      try {
        const channel = factory();
        await channel.initialize(channelConfig.config);
        await channel.start();
        this.channels.set(name, channel);
        console.log(`[ChannelManager] ✅ Channel "${channel.displayName}" initialized`);
      } catch (error) {
        console.error(`[ChannelManager] ❌ Failed to initialize channel "${name}":`, error);
      }
    }

    if (this.channels.size === 0) {
      console.warn("[ChannelManager] ⚠️ No channels initialized!");
    } else {
      console.log(`[ChannelManager] ✅ ${this.channels.size} channel(s) ready`);
    }
  }

  /**
   * 停止所有 Channels
   */
  async shutdown(): Promise<void> {
    console.log("[ChannelManager] Shutting down channels...");

    for (const [name, channel] of this.channels) {
      try {
        await channel.stop();
        console.log(`[ChannelManager] Stopped channel: ${name}`);
      } catch (error) {
        console.error(`[ChannelManager] Error stopping channel "${name}":`, error);
      }
    }

    this.channels.clear();
  }

  /**
   * 發送決策請求到所有啟用的 Channels
   * 策略：並行發送，取第一個回應
   * @param request 決策請求
   * @returns 第一個收到的回應
   */
  async sendDecisionRequest(request: DecisionRequest): Promise<UserResponse> {
    if (this.channels.size === 0) {
      throw new Error("No channels available to send decision request");
    }

    console.log(`[ChannelManager] Sending decision request ${request.id} to ${this.channels.size} channel(s)`);

    // 並行發送到所有 channels，取第一個回應
    const promises = Array.from(this.channels.values()).map((channel) =>
      channel.sendDecisionRequest(request).catch((error) => {
        console.error(`[ChannelManager] Channel "${channel.name}" failed to send decision:`, error);
        throw error; // 拋出錯誤，但不影響其他 channels
      })
    );

    // 使用 Promise.race 取第一個成功的回應
    try {
      const response = await Promise.race(promises);
      console.log(
        `[ChannelManager] ✅ Decision ${request.id} responded by ${response.respondedBy} via ${response.channel}`
      );
      return response;
    } catch (error) {
      console.error(`[ChannelManager] ❌ All channels failed to get response for decision ${request.id}`);
      throw new Error(`Failed to get decision response: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * 發送通知到特定 Channel（或所有 Channels）
   * @param notification 通知訊息
   * @param channelName 指定 channel（可選，不指定則發送到所有）
   */
  async sendNotification(notification: Notification, channelName?: string): Promise<void> {
    if (channelName) {
      // 發送到特定 channel
      const channel = this.channels.get(channelName);
      if (!channel) {
        throw new Error(`Channel "${channelName}" not found or not initialized`);
      }
      await channel.sendNotification(notification);
    } else {
      // 發送到所有 channels
      const promises = Array.from(this.channels.values()).map((channel) =>
        channel.sendNotification(notification).catch((error) => {
          console.error(`[ChannelManager] Channel "${channel.name}" failed to send notification:`, error);
        })
      );
      await Promise.allSettled(promises);
    }
  }

  /**
   * 健康檢查所有 Channels
   */
  async healthCheck(): Promise<Record<string, boolean>> {
    const results: Record<string, boolean> = {};

    for (const [name, channel] of this.channels) {
      try {
        results[name] = await channel.healthCheck();
      } catch {
        results[name] = false;
      }
    }

    return results;
  }

  /**
   * 取得所有 Channels 的狀態
   */
  async getStatus(): Promise<ChannelStatus[]> {
    const statuses: ChannelStatus[] = [];

    for (const channel of this.channels.values()) {
      try {
        const status = await channel.getStatus();
        statuses.push(status);
      } catch (error) {
        console.error(`[ChannelManager] Failed to get status for channel "${channel.name}":`, error);
        statuses.push({
          name: channel.name,
          enabled: false,
          healthy: false,
          pendingDecisions: 0,
        });
      }
    }

    return statuses;
  }

  /**
   * 取得已初始化的 Channels 數量
   */
  get channelCount(): number {
    return this.channels.size;
  }

  /**
   * 取得特定 Channel 實例
   */
  getChannel(name: string): IChannel | undefined {
    return this.channels.get(name);
  }
}
