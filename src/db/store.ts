/**
 * 資料庫存儲模組
 * 使用 SQLite 儲存 sessions 和 pending decisions
 */

import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";

export interface Session {
  id: string;
  slackThreadId: string;
  claudeSessionId?: string;
  status: "idle" | "running" | "waiting" | "completed" | "failed";
  createdAt: string;
  lastActivity: string;
}

export interface PendingDecision {
  id: string;
  question: string;
  options: string[];
  context: string;
  channel: string;
  slackThreadId?: string;
  slackMessageTs?: string;
  status: "pending" | "resolved" | "timeout";
  createdAt: string;
  resolvedAt?: string;
  answer?: string;
  respondedBy?: string;
}

export class Store {
  private db: Database.Database;

  constructor(dbPath: string) {
    this.db = new Database(dbPath);
    this.initTables();
  }

  private initTables(): void {
    // Sessions 表
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        slack_thread_id TEXT NOT NULL,
        claude_session_id TEXT,
        status TEXT DEFAULT 'idle',
        created_at TEXT NOT NULL,
        last_activity TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_sessions_thread ON sessions(slack_thread_id);
      CREATE INDEX IF NOT EXISTS idx_sessions_status ON sessions(status);
    `);

    // Pending Decisions 表
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS pending_decisions (
        id TEXT PRIMARY KEY,
        question TEXT NOT NULL,
        options TEXT NOT NULL,
        context TEXT,
        channel TEXT NOT NULL,
        slack_thread_id TEXT,
        slack_message_ts TEXT,
        status TEXT DEFAULT 'pending',
        created_at TEXT NOT NULL,
        resolved_at TEXT,
        answer TEXT,
        responded_by TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_decisions_status ON pending_decisions(status);
      CREATE INDEX IF NOT EXISTS idx_decisions_created ON pending_decisions(created_at);
    `);
  }

  // === Session 操作 ===

  createSession(slackThreadId: string): Session {
    const session: Session = {
      id: randomUUID(),
      slackThreadId,
      status: "idle",
      createdAt: new Date().toISOString(),
      lastActivity: new Date().toISOString(),
    };

    this.db
      .prepare(
        `INSERT INTO sessions (id, slack_thread_id, status, created_at, last_activity)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(
        session.id,
        session.slackThreadId,
        session.status,
        session.createdAt,
        session.lastActivity
      );

    return session;
  }

  getSessionByThreadId(slackThreadId: string): Session | undefined {
    const row = this.db
      .prepare(
        `SELECT * FROM sessions WHERE slack_thread_id = ? ORDER BY last_activity DESC LIMIT 1`
      )
      .get(slackThreadId) as any;

    if (!row) return undefined;

    return {
      id: row.id,
      slackThreadId: row.slack_thread_id,
      claudeSessionId: row.claude_session_id,
      status: row.status,
      createdAt: row.created_at,
      lastActivity: row.last_activity,
    };
  }

  updateSession(
    id: string,
    updates: Partial<Omit<Session, "id" | "slackThreadId" | "createdAt">>
  ): void {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.claudeSessionId !== undefined) {
      fields.push("claude_session_id = ?");
      values.push(updates.claudeSessionId);
    }
    if (updates.status !== undefined) {
      fields.push("status = ?");
      values.push(updates.status);
    }
    if (updates.lastActivity !== undefined) {
      fields.push("last_activity = ?");
      values.push(updates.lastActivity);
    }

    if (fields.length === 0) return;

    values.push(id);
    this.db
      .prepare(`UPDATE sessions SET ${fields.join(", ")} WHERE id = ?`)
      .run(...values);
  }

  getRunningSessions(): Session[] {
    const rows = this.db
      .prepare(`SELECT * FROM sessions WHERE status IN ('running', 'waiting') ORDER BY last_activity DESC`)
      .all() as any[];

    return rows.map((row) => ({
      id: row.id,
      slackThreadId: row.slack_thread_id,
      claudeSessionId: row.claude_session_id,
      status: row.status,
      createdAt: row.created_at,
      lastActivity: row.last_activity,
    }));
  }

  // === Decision 操作 ===

  createDecision(
    question: string,
    options: string[],
    context: string,
    channel: string
  ): PendingDecision {
    const decision: PendingDecision = {
      id: randomUUID(),
      question,
      options,
      context,
      channel,
      status: "pending",
      createdAt: new Date().toISOString(),
    };

    this.db
      .prepare(
        `INSERT INTO pending_decisions (id, question, options, context, channel, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        decision.id,
        decision.question,
        JSON.stringify(decision.options),
        decision.context,
        decision.channel,
        decision.status,
        decision.createdAt
      );

    return decision;
  }

  getPendingDecisions(): PendingDecision[] {
    const rows = this.db
      .prepare(`SELECT * FROM pending_decisions WHERE status = 'pending' ORDER BY created_at DESC`)
      .all() as any[];

    return rows.map((row) => ({
      id: row.id,
      question: row.question,
      options: JSON.parse(row.options),
      context: row.context,
      channel: row.channel,
      slackThreadId: row.slack_thread_id,
      slackMessageTs: row.slack_message_ts,
      status: row.status,
      createdAt: row.created_at,
      resolvedAt: row.resolved_at,
      answer: row.answer,
      respondedBy: row.responded_by,
    }));
  }

  getDecision(id: string): PendingDecision | undefined {
    const row = this.db
      .prepare(`SELECT * FROM pending_decisions WHERE id = ?`)
      .get(id) as any;

    if (!row) return undefined;

    return {
      id: row.id,
      question: row.question,
      options: JSON.parse(row.options),
      context: row.context,
      channel: row.channel,
      slackThreadId: row.slack_thread_id,
      slackMessageTs: row.slack_message_ts,
      status: row.status,
      createdAt: row.created_at,
      resolvedAt: row.resolved_at,
      answer: row.answer,
      respondedBy: row.responded_by,
    };
  }

  resolveDecision(id: string, answer: string, respondedBy: string): boolean {
    const result = this.db
      .prepare(
        `UPDATE pending_decisions
         SET status = 'resolved', answer = ?, responded_by = ?, resolved_at = ?
         WHERE id = ? AND status = 'pending'`
      )
      .run(answer, respondedBy, new Date().toISOString(), id);

    return result.changes > 0;
  }

  updateDecisionSlackInfo(id: string, threadId: string, messageTs: string): void {
    this.db
      .prepare(
        `UPDATE pending_decisions
         SET slack_thread_id = ?, slack_message_ts = ?
         WHERE id = ?`
      )
      .run(threadId, messageTs, id);
  }

  close(): void {
    this.db.close();
  }
}
