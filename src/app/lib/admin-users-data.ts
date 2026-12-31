import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { recordAdminEvent, recordAdminEventOnConnection } from "./admin-events";

export type DashboardRole = "super_admin" | "admin";
export type DashboardAccountStatus = "active" | "disabled";

export type DashboardUser = {
  id: number;
  email: string;
  displayName: string;
  role: DashboardRole;
  status: DashboardAccountStatus;
  createdAt: string;
  lastLoginAt: string | null;
};

export type DashboardAccount = DashboardUser & {
  passwordHash: string;
  sessionVersion: number;
};

function accountToDashboardAccount(account: {
  id: number;
  email: string;
  displayName: string;
  role: string;
  status: string;
  passwordHash: string;
  sessionVersion: number;
  createdAt: Date;
  lastLoginAt: Date | null;
}): DashboardAccount {
  if (
    (account.role !== "admin" && account.role !== "super_admin") ||
    (account.status !== "active" && account.status !== "disabled")
  ) {
    throw new Error("The dashboard account has an unsupported role or status.");
  }
  return {
    id: account.id,
    email: account.email,
    displayName: account.displayName,
    role: account.role,
    status: account.status,
    passwordHash: account.passwordHash,
    sessionVersion: account.sessionVersion,
    createdAt: account.createdAt.toISOString(),
    lastLoginAt: account.lastLoginAt?.toISOString() ?? null,
  };
}

export async function getDashboardAccountCount(): Promise<number> {
  return prisma.dashboardAccount.count();
}

export async function findDashboardAccountByEmail(
  email: string,
): Promise<DashboardAccount | null> {
  const account = await prisma.dashboardAccount.findUnique({
    where: { email: email.trim().toLocaleLowerCase("en-US") },
  });
  return account ? accountToDashboardAccount(account) : null;
}

export async function getActiveDashboardAccount(
  id: number,
): Promise<DashboardAccount | null> {
  const account = await prisma.dashboardAccount.findFirst({
    where: { id, status: "active" },
  });
  return account ? accountToDashboardAccount(account) : null;
}

export async function getDashboardUsers(search = ""): Promise<DashboardUser[]> {
  const safeSearch = search.trim().slice(0, 100);
  const accounts = await prisma.dashboardAccount.findMany({
    where: safeSearch
      ? {
          OR: [
            { displayName: { contains: safeSearch } },
            { email: { contains: safeSearch } },
          ],
        }
      : undefined,
    orderBy: [{ status: "asc" }, { role: "asc" }, { displayName: "asc" }],
    take: 200,
  });
  return accounts.map((account) => {
    const user = accountToDashboardAccount(account);
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt,
    };
  });
}

export async function createFirstDashboardAdmin(input: {
  displayName: string;
  email: string;
  passwordHash: string;
}): Promise<DashboardAccount> {
  try {
    return await prisma.$transaction(async (tx) => {
      if ((await tx.dashboardAccount.count()) > 0) {
        throw new Error("Dashboard setup has already been completed.");
      }
      const account = await tx.dashboardAccount.create({
        data: {
          email: input.email.trim().toLocaleLowerCase("en-US"),
          displayName: input.displayName.trim(),
          passwordHash: input.passwordHash,
          role: "super_admin",
          status: "active",
          bootstrapKey: 1,
        },
      });
      await recordAdminEventOnConnection(tx, {
        actorId: account.id,
        action: "admin.bootstrap",
        entityType: "user",
        entityId: account.id,
        summary: "Initial Super Admin account created.",
        href: "/admin/users",
      });
      return accountToDashboardAccount(account);
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new Error("Dashboard setup has already been completed.");
    }
    throw error;
  }
}

export async function createDashboardUser(
  actorId: number,
  input: {
    displayName: string;
    email: string;
    passwordHash: string;
    role: DashboardRole;
  },
): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const account = await tx.dashboardAccount.create({
      data: {
        email: input.email.trim().toLocaleLowerCase("en-US"),
        displayName: input.displayName.trim(),
        passwordHash: input.passwordHash,
        role: input.role,
        status: "active",
      },
    });
    await recordAdminEventOnConnection(tx, {
      actorId,
      action: "user.created",
      entityType: "user",
      entityId: account.id,
      summary: `Created dashboard account for ${input.displayName.trim()}.`,
      details: { role: input.role },
      href: "/admin/users",
    });
    return account.id;
  });
}

export async function updateDashboardUser(
  actorId: number,
  id: number,
  input: { role: DashboardRole; status: DashboardAccountStatus },
): Promise<void> {
  await prisma.$transaction(
    async (tx) => {
      const activeSuperAdmins = await tx.dashboardAccount.count({
        where: { role: "super_admin", status: "active" },
      });
      const account = await tx.dashboardAccount.findUnique({ where: { id } });
      if (!account) {
        throw new Error("The dashboard account was not found.");
      }
      if (
        account.role === "super_admin" &&
        account.status === "active" &&
        activeSuperAdmins <= 1 &&
        (input.role !== "super_admin" || input.status !== "active")
      ) {
        throw new Error("At least one active Super Admin must remain.");
      }
      await tx.dashboardAccount.update({
        where: { id },
        data: {
          role: input.role,
          status: input.status,
          sessionVersion: { increment: 1 },
        },
      });
      const changes: string[] = [];
      if (account.role !== input.role) {
        changes.push(
          `role changed to ${input.role === "admin" ? "Admin" : "Super Admin"}`,
        );
      }
      if (account.status !== input.status) {
        changes.push(
          input.status === "active" ? "account reactivated" : "account disabled",
        );
      }
      await recordAdminEventOnConnection(tx, {
        actorId,
        action: "user.access_updated",
        entityType: "user",
        entityId: id,
        summary: changes.length
          ? `Account ${changes.join(" and ")}.`
          : "Account access saved.",
        details: { role: input.role, status: input.status },
        href: `/admin/users/${id}`,
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function recordDashboardLogin(
  account: DashboardAccount,
): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const result = await tx.dashboardAccount.updateMany({
      where: {
        id: account.id,
        status: "active",
        sessionVersion: account.sessionVersion,
      },
      data: { lastLoginAt: new Date() },
    });
    if (result.count !== 1) {
      throw new Error("This dashboard account is no longer active.");
    }
    await recordAdminEventOnConnection(tx, {
      actorId: account.id,
      action: "auth.login",
      entityType: "security",
      entityId: account.id,
      summary: `${account.displayName} signed in.`,
      notify: false,
    });
    return account.sessionVersion;
  });
}

export async function recordFailedDashboardLogin(): Promise<void> {
  await recordAdminEvent({
    actorId: null,
    action: "auth.login_failed",
    entityType: "security",
    summary: "A dashboard sign-in attempt failed.",
    notify: false,
  });
}

export async function changeDashboardPassword(
  userId: number,
  currentSessionVersion: number,
  passwordHash: string,
): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const result = await tx.dashboardAccount.updateMany({
      where: {
        id: userId,
        status: "active",
        sessionVersion: currentSessionVersion,
      },
      data: {
        passwordHash,
        passwordChangedAt: new Date(),
        sessionVersion: { increment: 1 },
      },
    });
    if (result.count !== 1) {
      throw new Error("Your session changed. Sign in again and retry.");
    }
    await recordAdminEventOnConnection(tx, {
      actorId: userId,
      action: "auth.password_changed",
      entityType: "security",
      entityId: userId,
      summary: "Dashboard password changed.",
      notify: false,
    });
    return currentSessionVersion + 1;
  });
}
