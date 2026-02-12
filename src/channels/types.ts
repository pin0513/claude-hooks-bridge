/**
 * Channel 抽象層 - 定義所有通知管道的統一介面
 * 靈感來自 OpenClaw 的多通道設計
 */

/**
 * 決策請求
 */
export interface DecisionRequest {
  id: string;
  question: string;
  options: string[];
  context?: string;
  timeout?: number; // 超時秒數，預設 300 秒
  priority?: "low" | "normal" | "high" | "critical";
}

/**
 * 使用者回應
 */
export interface UserResponse {
  decisionId: string;
  answer: string;
  respondedBy: string; // 使用者識別（可能是 Slack user ID, Line user ID 等）
  respondedAt: string;
  channel: string; // 回應來源的 channel 名稱
  metadata?: Record<string, any>; // 額外的 channel-specific 資訊
}

/**
 * 通知訊息（單向，不需要回應）
 */
export interface Notification {
  message: string;
  level?: "info" | "warning" | "error" | "success";
  metadata?: Record<string, any>;
}

/**
 * Channel 配置
 */
export interface ChannelConfig {
  enabled: boolean;
  priority?: number; // 數字越小優先級越高，用於決定多個 channel 同時啟用時的順序
  config: Record<string, any>; // Channel-specific 配置
}

/**
 * Channel 介面 - 所有通知管道必須實作這個介面
 */
export interface IChannel {
  /**
   * Channel 名稱（例如: "slack", "line", "discord"）
   */
  readonly name: string;

  /**
   * Channel 顯示名稱（例如: "Slack", "LINE", "Discord"）
   */
  readonly displayName: string;

  /**
   * Channel 描述
   */
  readonly description: string;

  /**
   * 是否已初始化
   */
  readonly isInitialized: boolean;

  /**
   * 初始化 Channel
   * @param config Channel-specific 配置
   */
  initialize(config: Record<string, any>): Promise<void>;

  /**
   * 啟動 Channel（開始監聽事件）
   */
  start(): Promise<void>;

  /**
   * 停止 Channel
   */
  stop(): Promise<void>;

  /**
   * 發送決策請求給使用者
   * @param request 決策請求
   * @returns 回應的 Promise（等待使用者回應或超時）
   */
  sendDecisionRequest(request: DecisionRequest): Promise<UserResponse>;

  /**
   * 發送單向通知（不需要回應）
   * @param notification 通知訊息
   */
  sendNotification(notification: Notification): Promise<void>;

  /**
   * 健康檢查
   * @returns 是否正常運作
   */
  healthCheck(): Promise<boolean>;

  /**
   * 取得 Channel 狀態
   */
  getStatus(): Promise<ChannelStatus>;
}

/**
 * Channel 狀態
 */
export interface ChannelStatus {
  name: string;
  enabled: boolean;
  healthy: boolean;
  lastActivity?: string;
  pendingDecisions: number;
  metadata?: Record<string, any>;
}

/**
 * Channel 工廠函式類型
 */
export type ChannelFactory = () => IChannel;

/**
 * Channel Registry - 註冊所有可用的 Channels
 */
export interface IChannelRegistry {
  /**
   * 註冊 Channel
   */
  register(name: string, factory: ChannelFactory): void;

  /**
   * 取得 Channel Factory
   */
  get(name: string): ChannelFactory | undefined;

  /**
   * 列出所有已註冊的 Channels
   */
  list(): string[];

  /**
   * 檢查 Channel 是否已註冊
   */
  has(name: string): boolean;
}
