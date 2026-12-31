import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma } from "./db";

const retentionCutoff = () => new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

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
  tx: Prisma.TransactionClient,
  event: AdminEvent,
): Promise<void> {
  await tx.dashboardActivity.create({
    data: {
      actorId: event.actorId,
      action: event.action.slice(0, 64),
      entityType: event.entityType.slice(0, 48),
      entityId:
        event.entityId === null || event.entityId === undefined
          ? null
          : String(event.entityId).slice(0, 96),
      summary: event.summary.slice(0, 255),
      details: event.details
        ? JSON.stringify(event.details).slice(0, 4000)
        : null,
    },
  });

  if (event.notify !== false) {
    const accounts = await tx.dashboardAccount.findMany({
      where: { status: "active" },
      select: { id: true },
    });
    if (accounts.length > 0) {
      await tx.dashboardNotification.createMany({
        data: accounts.map((account) => ({
          recipientUserId: account.id,
          actorUserId: event.actorId,
          eventType: event.action.slice(0, 64),
          title: event.entityType === "user" ? "User & access update" : "Newsroom activity",
          message: event.summary.slice(0, 255),
          href: event.href ?? "/admin/activity",
        })),
      });
    }
  }

  const cutoff = retentionCutoff();
  await tx.dashboardActivity.deleteMany({ where: { createdAt: { lt: cutoff } } });
  await tx.dashboardNotification.deleteMany({
    where: { createdAt: { lt: cutoff } },
  });
}

export async function recordAdminEvent(event: AdminEvent): Promise<void> {
  await prisma.$transaction((tx) => recordAdminEventOnConnection(tx, event));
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
  const where = { createdAt: { gte: retentionCutoff() } };
  const [items, total] = await Promise.all([
    prisma.dashboardActivity.findMany({
      where,
      include: { actor: { select: { displayName: true, email: true } } },
      orderBy: { createdAt: "desc" },
      skip: (safePage - 1) * safePageSize,
      take: safePageSize,
    }),
    prisma.dashboardActivity.count({ where }),
  ]);
  return {
    items: items.map((item) => ({
      id: item.id,
      actorName: item.actor?.displayName ?? null,
      actorEmail: item.actor?.email ?? null,
      action: item.action,
      entityType: item.entityType,
      entityId: item.entityId,
      summary: item.summary,
      createdAt: item.createdAt.toISOString(),
    })),
    total,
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
  const where = {
    recipientUserId: userId,
    createdAt: { gte: retentionCutoff() },
  };
  const [items, unread] = await Promise.all([
    prisma.dashboardNotification.findMany({
      where,
      orderBy: { id: "desc" },
      take: safeLimit,
    }),
    prisma.dashboardNotification.count({
      where: { ...where, readAt: null },
    }),
  ]);
  return {
    items: items.map((item) => ({
      id: item.id,
      eventType: item.eventType,
      title: item.title,
      message: item.message,
      href: item.href,
      createdAt: item.createdAt.toISOString(),
      readAt: item.readAt?.toISOString() ?? null,
    })),
    unread,
  };
}

export async function markAdminNotificationRead(
  userId: number,
  id?: number,
): Promise<void> {
  await prisma.dashboardNotification.updateMany({
    where: {
      recipientUserId: userId,
      readAt: null,
      ...(id === undefined ? {} : { id }),
    },
    data: { readAt: new Date() },
  });
}
