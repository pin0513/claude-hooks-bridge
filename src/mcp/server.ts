/**
 * MCP Server - Claude Bridge 核心
 * 提供 MCP Tools 讓 Claude Code Agent 可以請求人類決策
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { randomUUID } from "node:crypto";
import Fastify, { FastifyInstance } from "fastify";
import type { ChannelManager } from "../channels/manager.js";
import {
  MCP_TOOLS,
  RequestHumanDecisionSchema,
  SendNotificationSchema,
  type RequestHumanDecisionInput,
  type SendNotificationInput,
} from "./tools.js";

/**
 * MCP Bridge Server 配置
 */
export interface MCPBridgeConfig {
  port?: number;
  token?: string;
}

/**
 * MCP Bridge Server
 * 整合 MCP Protocol + Channel Manager + HTTP Server
 */
export class MCPBridgeServer {
  private mcpServer: Server;
  private httpServer?: FastifyInstance;
  private channelManager: ChannelManager;
  private config: MCPBridgeConfig;
  private isRunning = false;

  // 追蹤等待中的決策（用於 HTTP 查詢）
  private pendingDecisions = new Map<
    string,
    {
      question: string;
      options: string[];
      context?: string;
      priority: string;
      createdAt: string;
      status: "pending" | "resolved" | "timeout";
    }
  >();

  constructor(channelManager: ChannelManager, config: MCPBridgeConfig = {}) {
    this.channelManager = channelManager;
    this.config = config;

    // 建立 MCP Server
    this.mcpServer = new Server(
      {
        name: "claude-hooks-bridge",
        version: "2.0.0",
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.setupMCPHandlers();
  }

  /**
   * 設定 MCP 請求處理器
   */
  private setupMCPHandlers(): void {
    // ListTools - 列出可用工具
    this.mcpServer.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [MCP_TOOLS.request_human_decision, MCP_TOOLS.send_notification],
      };
    });

    // CallTool - 執行工具
    this.mcpServer.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      switch (name) {
        case "request_human_decision":
          return await this.handleRequestHumanDecision(args as RequestHumanDecisionInput);

        case "send_notification":
          return await this.handleSendNotification(args as SendNotificationInput);

        default:
          throw new Error(`Unknown tool: ${name}`);
      }
    });
  }

  /**
   * 處理 request_human_decision 工具
   */
  private async handleRequestHumanDecision(input: RequestHumanDecisionInput) {
    // 驗證輸入
    const validated = RequestHumanDecisionSchema.parse(input);

    const decisionId = randomUUID();
    const { question, options = [], context, priority = "normal", timeout = 300 } = validated;

    console.error(`[MCP] 🔔 Decision request ${decisionId}: ${question}`);

    // 記錄到 pending decisions
    this.pendingDecisions.set(decisionId, {
      question,
      options,
      context,
      priority,
      createdAt: new Date().toISOString(),
      status: "pending",
    });

    try {
      // 透過 Channel Manager 發送請求
      const response = await this.channelManager.sendDecisionRequest({
        id: decisionId,
        question,
        options,
        context,
        priority: priority as any,
        timeout,
      });

      // 更新狀態
      const pending = this.pendingDecisions.get(decisionId);
      if (pending) {
        pending.status = "resolved";
      }

      console.error(
        `[MCP] ✅ Decision ${decisionId} resolved: ${response.answer} (by ${response.respondedBy})`
      );

      // 回傳給 Claude Agent
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(
              {
                decision: response.answer,
                respondedBy: response.respondedBy,
                respondedAt: response.respondedAt,
                channel: response.channel,
                decisionId,
              },
              null,
              2
            ),
          },
        ],
      };
    } catch (error) {
      // 更新狀態
      const pending = this.pendingDecisions.get(decisionId);
      if (pending) {
        pending.status = "timeout";
      }

      console.error(`[MCP] ❌ Decision ${decisionId} failed:`, error);

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(
              {
                error: error instanceof Error ? error.message : String(error),
                decisionId,
              },
              null,
              2
            ),
          },
        ],
        isError: true,
      };
    }
  }

  /**
   * 處理 send_notification 工具
   */
  private async handleSendNotification(input: SendNotificationInput) {
    // 驗證輸入
    const validated = SendNotificationSchema.parse(input);

    const { message, level = "info", channel } = validated;

    console.error(`[MCP] 📢 Notification (${level}): ${message}`);

    try {
      await this.channelManager.sendNotification(
        {
          message,
          level,
        },
        channel
      );

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(
              {
                status: "sent",
                message,
                level,
                channel: channel || "all",
                timestamp: new Date().toISOString(),
              },
              null,
              2
            ),
          },
        ],
      };
    } catch (error) {
      console.error(`[MCP] ❌ Notification failed:`, error);

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(
              {
                error: error instanceof Error ? error.message : String(error),
              },
              null,
              2
            ),
          },
        ],
        isError: true,
      };
    }
  }

  /**
   * 設定 HTTP Server（用於外部查詢狀態）
   */
  private setupHTTPServer(): void {
    const token = this.config.token;

    this.httpServer = Fastify({ logger: false });

    // 驗證 token middleware
    if (token) {
      this.httpServer.addHook("onRequest", async (request, reply) => {
        const authHeader = request.headers.authorization;
        const providedToken = authHeader?.replace("Bearer ", "");

        if (providedToken !== token) {
          reply.code(401).send({ error: "Unauthorized" });
        }
      });
    }

    // GET /health - 健康檢查
    this.httpServer.get("/health", async () => {
      const channelHealth = await this.channelManager.healthCheck();

      return {
        status: "ok",
        mcp: "running",
        channels: channelHealth,
        timestamp: new Date().toISOString(),
      };
    });

    // GET /status - 系統狀態
    this.httpServer.get("/status", async () => {
      const channelStatuses = await this.channelManager.getStatus();

      return {
        mcp: {
          running: this.isRunning,
          pendingDecisions: this.pendingDecisions.size,
        },
        channels: channelStatuses,
        timestamp: new Date().toISOString(),
      };
    });

    // GET /pending - 列出等待中的決策
    this.httpServer.get("/pending", async () => {
      const pending = Array.from(this.pendingDecisions.entries())
        .filter(([, decision]) => decision.status === "pending")
        .map(([id, decision]) => ({ id, ...decision }));

      return {
        count: pending.length,
        decisions: pending,
      };
    });

    // GET /decisions - 所有決策歷史
    this.httpServer.get("/decisions", async () => {
      const all = Array.from(this.pendingDecisions.entries()).map(([id, decision]) => ({
        id,
        ...decision,
      }));

      return {
        count: all.length,
        decisions: all,
      };
    });
  }

  /**
   * 啟動 MCP Server
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      console.error("[MCP] Already running");
      return;
    }

    // 啟動 HTTP Server
    this.setupHTTPServer();
    if (this.httpServer) {
      const port = this.config.port || 3847;
      await this.httpServer.listen({ port, host: "127.0.0.1" });
      console.error(`[MCP] 🌐 HTTP Server listening on http://127.0.0.1:${port}`);
    }

    // 啟動 MCP Server (stdio transport)
    const transport = new StdioServerTransport();
    await this.mcpServer.connect(transport);
    console.error("[MCP] ✅ MCP Server connected via stdio");

    this.isRunning = true;
  }

  /**
   * 停止 MCP Server
   */
  async stop(): Promise<void> {
    if (!this.isRunning) return;

    if (this.httpServer) {
      await this.httpServer.close();
      console.error("[MCP] 👋 HTTP Server stopped");
    }

    await this.mcpServer.close();
    console.error("[MCP] 👋 MCP Server stopped");

    this.isRunning = false;
  }

  /**
   * 取得 MCP Server 實例
   */
  get server(): Server {
    return this.mcpServer;
  }
}
