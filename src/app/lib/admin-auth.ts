import "server-only";

import {
  createHmac,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { cookies } from "next/headers";
import {
  getActiveDashboardAccount,
  type DashboardAccount,
  type DashboardUser,
} from "./admin-users-data";

const cookieName = "news-square-admin";
const sessionDuration = 8 * 60 * 60;
const passwordKeyLength = 64;

function sessionSecret(): string {
  const secret = process.env.DASHBOARD_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "DASHBOARD_SESSION_SECRET is missing or too short. Set it in .env.local.",
    );
  }
  return secret;
}

export function dashboardIsConfigured(): boolean {
  return Boolean(
    process.env.DASHBOARD_SESSION_SECRET &&
      process.env.DASHBOARD_SESSION_SECRET.length >= 32,
  );
}

export function bootstrapIsConfigured(): boolean {
  return Boolean(
    dashboardIsConfigured() &&
      process.env.DASHBOARD_PASSWORD &&
      process.env.DASHBOARD_PASSWORD.length >= 12,
  );
}

function safeEqual(first: string, second: string): boolean {
  const firstHash = createHmac("sha256", sessionSecret())
    .update(first)
    .digest();
  const secondHash = createHmac("sha256", sessionSecret())
    .update(second)
    .digest();
  return timingSafeEqual(firstHash, secondHash);
}

function signature(userId: string, expiresAt: string, version: string): string {
  return createHmac("sha256", sessionSecret())
    .update(`news-square-admin:${userId}:${expiresAt}:${version}`)
    .digest("hex");
}

function derivePassword(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, passwordKeyLength, (error, derivedKey) => {
      if (error) {
        reject(error);
      } else {
        resolve(derivedKey);
      }
    });
  });
}

export async function hashDashboardPassword(password: string): Promise<string> {
  if (password.length < 12 || password.length > 256) {
    throw new Error("Passwords must contain between 12 and 256 characters.");
  }
  const salt = randomBytes(16);
  const key = await derivePassword(password, salt);
  return `scrypt$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function verifyDashboardPassword(
  password: string,
  encoded: string,
): Promise<boolean> {
  const [algorithm, saltText, keyText, extra] = encoded.split("$");
  if (
    algorithm !== "scrypt" ||
    !saltText ||
    !keyText ||
    extra !== undefined ||
    password.length > 256
  ) {
    return false;
  }
  const expected = Buffer.from(keyText, "base64url");
  if (expected.length !== passwordKeyLength) {
    return false;
  }
  const actual = await derivePassword(password, Buffer.from(saltText, "base64url"));
  return timingSafeEqual(actual, expected);
}

export function verifyBootstrapPassword(password: string): boolean {
  const expectedPassword = process.env.DASHBOARD_PASSWORD;
  return Boolean(
    expectedPassword &&
      bootstrapIsConfigured() &&
      safeEqual(password, expectedPassword),
  );
}

export async function createDashboardSession(
  account: Pick<DashboardAccount, "id" | "sessionVersion">,
  sessionVersion = account.sessionVersion,
): Promise<void> {
  const userId = String(account.id);
  const expiresAt = String(Math.floor(Date.now() / 1000) + sessionDuration);
  const version = String(sessionVersion);
  const session = `${userId}.${expiresAt}.${version}.${signature(userId, expiresAt, version)}`;
  const cookieStore = await cookies();
  cookieStore.set(cookieName, session, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: sessionDuration,
  });
}

export async function getCurrentDashboardUser(): Promise<DashboardUser | null> {
  if (!dashboardIsConfigured()) {
    return null;
  }
  const session = (await cookies()).get(cookieName)?.value;
  if (!session) {
    return null;
  }

  const [userIdText, expiresAt, versionText, providedSignature, extra] =
    session.split(".");
  const userId = Number(userIdText);
  const version = Number(versionText);
  if (
    extra !== undefined ||
    !Number.isSafeInteger(userId) ||
    userId < 1 ||
    !/^\d{10}$/.test(expiresAt ?? "") ||
    !/^\d+$/.test(versionText ?? "") ||
    !/^[a-f0-9]{64}$/.test(providedSignature ?? "") ||
    Number(expiresAt) <= Math.floor(Date.now() / 1000)
  ) {
    return null;
  }
  if (!safeEqual(providedSignature, signature(userIdText, expiresAt, versionText))) {
    return null;
  }

  const account = await getActiveDashboardAccount(userId);
  if (!account || account.sessionVersion !== version) {
    return null;
  }
  return {
    id: account.id,
    email: account.email,
    displayName: account.displayName,
    role: account.role,
    status: account.status,
    createdAt: account.createdAt,
    lastLoginAt: account.lastLoginAt,
  };
}

export async function clearDashboardSession(): Promise<void> {
  (await cookies()).set(cookieName, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  });
}
