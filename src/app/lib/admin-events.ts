import "server-only";

import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { pool } from "./db";

export type AdminEvent = {
  actorId: number | null;
  action: string;
  entityType: string;
  entityId?: number | string | null;
  summary: string;
  details?: Record<string, string | number | boolean>;
  href?: string;
  notify?: boolean;
};

export async function recordAdminEventOnConnection(
  connection: PoolConnection,
  event: AdminEvent,
): Promise<void> {
  const [result] = await connection.execute(
    `INSERT INTO ns_admin_activity
     (actor_user_id, action, entity_type, entity_id, summary, details)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      event.actorId,
      event.action.slice(0, 64),
      event.entityType.slice(0, 48),
      event.entityId === null || event.entityId === undefined
        ? null
        : String(event.entityId).slice(0, 96),
      event.summary.slice(0, 255),
      event.details ? JSON.stringify(event.details).slice(0, 4000) : null,
    ],
  );
  if (!("insertId" in result)) {
    throw new Error("The activity event could not be recorded.");
  }

  if (event.notify !== false) {
    const [accounts] = await connection.execute<RowDataPacket[]>(
      `SELECT id FROM ns_admin_accounts WHERE status = 'active'`,
    );
    for (const account of accounts) {
      await connection.execute(
        `INSERT INTO ns_admin_notifications
         (recipient_user_id, actor_user_id, event_type, title, message, href)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          Number(account.id),
          event.actorId,
          event.action.slice(0, 64),
          event.entityType === "user" ? "User & access update" : "Newsroom activity",
          event.summary.slice(0, 255),
          event.href ?? "/admin/activity",
        ],
      );
    }
  }

  await connection.execute(
    "DELETE FROM ns_admin_activity WHERE created_at < UTC_TIMESTAMP() - INTERVAL 90 DAY",
  );
  await connection.execute(
    "DELETE FROM ns_admin_notifications WHERE created_at < UTC_TIMESTAMP() - INTERVAL 90 DAY",
  );
}

export async function recordAdminEvent(event: AdminEvent): Promise<void> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await recordAdminEventOnConnection(connection, event);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export type AdminActivityItem = {
  id: number;
  actorName: string | null;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  createdAt: string;
};

export async function getAdminActivity(
  page = 1,
  pageSize = 25,
): Promise<{ items: AdminActivityItem[]; total: number }> {
  const safePage = Math.max(1, Math.min(1000, Math.floor(page)));
  const safePageSize = Math.min(50, Math.max(10, Math.floor(pageSize)));
  const [items, totals] = await Promise.all([
    pool.query<RowDataPacket[]>(
      `SELECT activity.id, activity.action, activity.entity_type AS entityType,
         activity.entity_id AS entityId, activity.summary,
         activity.created_at AS createdAt,
         account.display_name AS actorName, account.email AS actorEmail
       FROM ns_admin_activity activity
       LEFT JOIN ns_admin_accounts account ON account.id = activity.actor_user_id
       WHERE activity.created_at >= UTC_TIMESTAMP() - INTERVAL 90 DAY
       ORDER BY activity.created_at DESC
       LIMIT ? OFFSET ?`,
      [safePageSize, (safePage - 1) * safePageSize],
    ),
    pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS total FROM ns_admin_activity
       WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 90 DAY`,
    ),
  ]);
  return {
    items: items[0].map((item) => ({
      id: Number(item.id),
      actorName: item.actorName,
      actorEmail: item.actorEmail,
      action: item.action,
      entityType: item.entityType,
      entityId: item.entityId,
      summary: item.summary,
      createdAt: String(item.createdAt),
    })),
    total: Number(totals[0][0].total),
  };
}

export type AdminNotification = {
  id: number;
  eventType: string;
  title: string;
  message: string;
  href: string;
  createdAt: string;
  readAt: string | null;
};

export async function getAdminNotifications(
  userId: number,
  limit = 30,
): Promise<{ items: AdminNotification[]; unread: number }> {
  const safeLimit = Math.min(50, Math.max(1, Math.floor(limit)));
  const [items, counts] = await Promise.all([
    pool.query<RowDataPacket[]>(
      `SELECT id, event_type AS eventType, title, message, href,
         created_at AS createdAt, read_at AS readAt
       FROM ns_admin_notifications
       WHERE recipient_user_id = ?
         AND created_at >= UTC_TIMESTAMP() - INTERVAL 90 DAY
       ORDER BY id DESC LIMIT ?`,
      [userId, safeLimit],
    ),
    pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS unread FROM ns_admin_notifications
       WHERE recipient_user_id = ? AND read_at IS NULL
         AND created_at >= UTC_TIMESTAMP() - INTERVAL 90 DAY`,
      [userId],
    ),
  ]);
  return {
    items: items[0].map((item) => ({
      id: Number(item.id),
      eventType: item.eventType,
      title: item.title,
      message: item.message,
      href: item.href,
      createdAt: String(item.createdAt),
      readAt: item.readAt ? String(item.readAt) : null,
    })),
    unread: Number(counts[0][0].unread),
  };
}

export async function markAdminNotificationRead(
  userId: number,
  id?: number,
): Promise<void> {
  if (id !== undefined) {
    const [result] = await pool.execute(
      `UPDATE ns_admin_notifications SET read_at = UTC_TIMESTAMP()
       WHERE recipient_user_id = ? AND id = ? AND read_at IS NULL`,
      [userId, id],
    );
    if (!("affectedRows" in result)) {
      throw new Error("The notification could not be marked as read.");
    }
    return;
  }
  await pool.execute(
    `UPDATE ns_admin_notifications SET read_at = UTC_TIMESTAMP()
     WHERE recipient_user_id = ? AND read_at IS NULL`,
    [userId],
  );
}
