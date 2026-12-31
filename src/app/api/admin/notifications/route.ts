import { NextResponse, type NextRequest } from "next/server";
import {
  getAdminNotifications,
  markAdminNotificationRead,
} from "../../../lib/admin-events";
import { getCurrentDashboardUser } from "../../../lib/admin-auth";
import { hasValidRequestOrigin } from "../../../lib/request-origin";

export async function GET() {
  const user = await getCurrentDashboardUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const notifications = await getAdminNotifications(user.id);
  return NextResponse.json(notifications, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: NextRequest) {
  if (!hasValidRequestOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const user = await getCurrentDashboardUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const body: unknown = await request.json();
  let id: number | undefined;
  if (
    typeof body === "object" &&
    body !== null &&
    "id" in body &&
    typeof body.id === "number"
  ) {
    if (!Number.isSafeInteger(body.id) || body.id < 1) {
      return NextResponse.json({ error: "Invalid notification ID." }, { status: 400 });
    }
    id = body.id;
  } else if (
    typeof body !== "object" ||
    body === null ||
    !("markAll" in body) ||
    body.markAll !== true
  ) {
    return NextResponse.json({ error: "Invalid notification request." }, { status: 400 });
  }
  await markAdminNotificationRead(user.id, id);
  return NextResponse.json({ ok: true }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
