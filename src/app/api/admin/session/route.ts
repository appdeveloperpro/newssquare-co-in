import { NextResponse, type NextRequest } from "next/server";
import {
  clearDashboardSession,
  createDashboardSession,
  hashDashboardPassword,
  verifyBootstrapPassword,
  verifyDashboardPassword,
} from "../../../lib/admin-auth";
import {
  createFirstDashboardAdmin,
  findDashboardAccountByEmail,
  getDashboardAccountCount,
  recordDashboardLogin,
  recordFailedDashboardLogin,
} from "../../../lib/admin-users-data";
import { hasValidRequestOrigin } from "../../../lib/request-origin";

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 16_384) {
    return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  }
  if (!hasValidRequestOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const formData = await request.formData();
  const intent = formData.get("intent");
  if (intent === "logout") {
    await clearDashboardSession();
    return NextResponse.redirect(new URL("/admin/login", request.url), 303);
  }

  const email = formData.get("email");
  const password = formData.get("password");
  if (typeof password !== "string" || password.length > 256) {
    return NextResponse.redirect(
      new URL("/admin/login?error=1", request.url),
      303,
    );
  }

  if (intent === "setup") {
    const bootstrapPassword = formData.get("bootstrap-password");
    const displayName = formData.get("display-name");
    const confirmation = formData.get("password-confirmation");
    if (
      typeof email !== "string" ||
      typeof displayName !== "string" ||
      typeof bootstrapPassword !== "string" ||
      typeof confirmation !== "string" ||
      email.length > 190 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      displayName.trim().length < 2 ||
      displayName.length > 120 ||
      bootstrapPassword.length > 256 ||
      password !== confirmation ||
      password.length < 12 ||
      password.length > 256 ||
      !(await getDashboardAccountCount() === 0) ||
      !verifyBootstrapPassword(bootstrapPassword)
    ) {
      return NextResponse.redirect(
        new URL("/admin/login?error=1", request.url),
        303,
      );
    }
    const account = await createFirstDashboardAdmin({
      displayName,
      email,
      passwordHash: await hashDashboardPassword(password),
    });
    await createDashboardSession(account);
    return NextResponse.redirect(new URL("/admin?setup=complete", request.url), 303);
  }

  if (
    intent !== "login" ||
    typeof email !== "string" ||
    email.length > 190
  ) {
    return NextResponse.redirect(new URL("/admin/login?error=1", request.url), 303);
  }
  const account = await findDashboardAccountByEmail(email);
  if (
    !account ||
    account.status !== "active" ||
    !(await verifyDashboardPassword(password, account.passwordHash))
  ) {
    await recordFailedDashboardLogin();
    return NextResponse.redirect(
      new URL("/admin/login?error=1", request.url),
      303,
    );
  }
  const version = await recordDashboardLogin(account);
  await createDashboardSession(account, version);
  return NextResponse.redirect(new URL("/admin", request.url), 303);
}
