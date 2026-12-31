import "server-only";

import type { RowDataPacket } from "mysql2/promise";
import { pool } from "./db";
import { recordAdminEventOnConnection } from "./admin-events";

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

type AccountRow = RowDataPacket & {
  id: number;
  email: string;
  displayName: string;
  role: DashboardRole;
  status: DashboardAccountStatus;
  passwordHash: string;
  sessionVersion: number;
  createdAt: string;
  lastLoginAt: string | null;
};

const publicAccountColumns = `
  id, email, display_name AS displayName, role, status,
  created_at AS createdAt, last_login_at AS lastLoginAt
`;

export async function getDashboardAccountCount(): Promise<number> {
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT COUNT(*) AS total FROM ns_admin_accounts",
  );
  return Number(rows[0].total);
}

export async function findDashboardAccountByEmail(
  email: string,
): Promise<DashboardAccount | null> {
  const [rows] = await pool.execute<AccountRow[]>(
    `SELECT ${publicAccountColumns}, password_hash AS passwordHash,
       session_version AS sessionVersion
     FROM ns_admin_accounts WHERE email = ? LIMIT 1`,
    [email.trim().toLocaleLowerCase("en-US")],
  );
  const account = rows[0];
  return account
    ? {
        ...account,
        id: Number(account.id),
        sessionVersion: Number(account.sessionVersion),
      }
    : null;
}

export async function getActiveDashboardAccount(
  id: number,
): Promise<DashboardAccount | null> {
  const [rows] = await pool.execute<AccountRow[]>(
    `SELECT ${publicAccountColumns}, password_hash AS passwordHash,
       session_version AS sessionVersion
     FROM ns_admin_accounts WHERE id = ? AND status = 'active' LIMIT 1`,
    [id],
  );
  const account = rows[0];
  return account
    ? {
        ...account,
        id: Number(account.id),
        sessionVersion: Number(account.sessionVersion),
      }
    : null;
}

export async function getDashboardUsers(
  search = "",
): Promise<DashboardUser[]> {
  const safeSearch = search.trim().slice(0, 100);
  const where = safeSearch ? "WHERE display_name LIKE ? OR email LIKE ?" : "";
  const values = safeSearch
    ? [`%${safeSearch}%`, `%${safeSearch}%`]
    : [];
  const [rows] = await pool.execute<AccountRow[]>(
    `SELECT ${publicAccountColumns} FROM ns_admin_accounts ${where}
     ORDER BY status ASC, role ASC, display_name ASC LIMIT 200`,
    values,
  );
  return rows.map((row) => ({
    id: Number(row.id),
    email: row.email,
    displayName: row.displayName,
    role: row.role,
    status: row.status,
    createdAt: String(row.createdAt),
    lastLoginAt: row.lastLoginAt ? String(row.lastLoginAt) : null,
  }));
}

export async function createFirstDashboardAdmin(input: {
  displayName: string;
  email: string;
  passwordHash: string;
}): Promise<DashboardAccount> {
  const connection = await pool.getConnection();
  let lockAcquired = false;
  try {
    const [lockRows] = await connection.query<RowDataPacket[]>(
      "SELECT GET_LOCK('newssquare_dashboard_bootstrap', 10) AS acquired",
    );
    lockAcquired = Number(lockRows[0]?.acquired) === 1;
    if (!lockAcquired) {
      throw new Error("Dashboard setup is currently in progress. Try again.");
    }

    await connection.beginTransaction();
    const [existing] = await connection.query<RowDataPacket[]>(
      "SELECT id FROM ns_admin_accounts LIMIT 1 FOR UPDATE",
    );
    if (existing.length > 0) {
      throw new Error("Dashboard setup has already been completed.");
    }
    const email = input.email.trim().toLocaleLowerCase("en-US");
    const [result] = await connection.execute(
      `INSERT INTO ns_admin_accounts
       (email, display_name, password_hash, role, status)
       VALUES (?, ?, ?, 'super_admin', 'active')`,
      [email, input.displayName.trim(), input.passwordHash],
    );
    if (!("insertId" in result)) {
      throw new Error("The first administrator could not be created.");
    }
    const id = Number(result.insertId);
    await recordAdminEventOnConnection(connection, {
      actorId: id,
      action: "admin.bootstrap",
      entityType: "user",
      entityId: id,
      summary: "Initial Super Admin account created.",
      href: "/admin/users",
    });
    await connection.commit();
    const account = await getActiveDashboardAccount(id);
    if (!account) {
      throw new Error("The new administrator could not be loaded.");
    }
    return account;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    if (lockAcquired) {
      await connection.query(
        "SELECT RELEASE_LOCK('newssquare_dashboard_bootstrap')",
      );
    }
    connection.release();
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
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.execute(
      `INSERT INTO ns_admin_accounts
       (email, display_name, password_hash, role, status)
       VALUES (?, ?, ?, ?, 'active')`,
      [
        input.email.trim().toLocaleLowerCase("en-US"),
        input.displayName.trim(),
        input.passwordHash,
        input.role,
      ],
    );
    if (!("insertId" in result)) {
      throw new Error("The dashboard account could not be created.");
    }
    const id = Number(result.insertId);
    await recordAdminEventOnConnection(connection, {
      actorId,
      action: "user.created",
      entityType: "user",
      entityId: id,
      summary: `Created dashboard account for ${input.displayName.trim()}.`,
      details: { role: input.role },
      href: "/admin/users",
    });
    await connection.commit();
    return id;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function updateDashboardUser(
  actorId: number,
  id: number,
  input: { role: DashboardRole; status: DashboardAccountStatus },
): Promise<void> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [activeSuperAdmins] = await connection.query<RowDataPacket[]>(
      `SELECT id FROM ns_admin_accounts
       WHERE role = 'super_admin' AND status = 'active' FOR UPDATE`,
    );
    const [rows] = await connection.execute<RowDataPacket[]>(
      `SELECT role, status FROM ns_admin_accounts WHERE id = ? FOR UPDATE`,
      [id],
    );
    const account = rows[0];
    if (!account) {
      throw new Error("The dashboard account was not found.");
    }
    if (account.role === "super_admin" && account.status === "active") {
      if (
        activeSuperAdmins.length <= 1 &&
        (input.role !== "super_admin" || input.status !== "active")
      ) {
        throw new Error("At least one active Super Admin must remain.");
      }
    }
    await connection.execute(
      `UPDATE ns_admin_accounts
       SET role = ?, status = ?, session_version = session_version + 1
       WHERE id = ?`,
      [input.role, input.status, id],
    );
    const changes: string[] = [];
    if (account.role !== input.role) {
      changes.push(`role changed to ${input.role === "admin" ? "Admin" : "Super Admin"}`);
    }
    if (account.status !== input.status) {
      changes.push(input.status === "active" ? "account reactivated" : "account disabled");
    }
    await recordAdminEventOnConnection(connection, {
      actorId,
      action: "user.access_updated",
      entityType: "user",
      entityId: id,
      summary: changes.length ? `Account ${changes.join(" and ")}.` : "Account access saved.",
      details: { role: input.role, status: input.status },
      href: `/admin/users/${id}`,
    });
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function recordDashboardLogin(
  account: DashboardAccount,
): Promise<number> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.execute(
      `UPDATE ns_admin_accounts SET last_login_at = UTC_TIMESTAMP()
       WHERE id = ? AND status = 'active' AND session_version = ?`,
      [account.id, account.sessionVersion],
    );
    if (!("affectedRows" in result) || result.affectedRows !== 1) {
      throw new Error("This dashboard account is no longer active.");
    }
    await recordAdminEventOnConnection(connection, {
      actorId: account.id,
      action: "auth.login",
      entityType: "security",
      entityId: account.id,
      summary: `${account.displayName} signed in.`,
      notify: false,
    });
    await connection.commit();
    return account.sessionVersion;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function recordFailedDashboardLogin(): Promise<void> {
  await recordAdminEventOnConnectionOutsideTransaction({
    actorId: null,
    action: "auth.login_failed",
    entityType: "security",
    summary: "A dashboard sign-in attempt failed.",
    notify: false,
  });
}

async function recordAdminEventOnConnectionOutsideTransaction(event: {
  actorId: number | null;
  action: string;
  entityType: string;
  summary: string;
  notify: false;
}) {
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

export async function changeDashboardPassword(
  userId: number,
  currentSessionVersion: number,
  passwordHash: string,
): Promise<number> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.execute(
      `UPDATE ns_admin_accounts
       SET password_hash = ?, password_changed_at = UTC_TIMESTAMP(),
           session_version = session_version + 1
       WHERE id = ? AND status = 'active' AND session_version = ?`,
      [passwordHash, userId, currentSessionVersion],
    );
    if (!("affectedRows" in result) || result.affectedRows !== 1) {
      throw new Error("Your session changed. Sign in again and retry.");
    }
    await recordAdminEventOnConnection(connection, {
      actorId: userId,
      action: "auth.password_changed",
      entityType: "security",
      entityId: userId,
      summary: "Dashboard password changed.",
      notify: false,
    });
    await connection.commit();
    return currentSessionVersion + 1;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
