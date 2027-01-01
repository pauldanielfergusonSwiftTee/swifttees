import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  getNotificationsPaused,
  setNotificationsPaused,
} from "@/lib/server/notification-settings";

const noCache = { "Cache-Control": "no-store" };

async function isAdmin() {
  return (await cookies()).get("swifttees_access")?.value === "allowed";
}

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: noCache });
  }
  try {
    return NextResponse.json({ paused: await getNotificationsPaused() }, { headers: noCache });
  } catch {
    return NextResponse.json({ error: "Unable to check notification settings." }, { status: 503, headers: noCache });
  }
}

export async function PUT(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (typeof body?.paused !== "boolean" || typeof body?.password !== "string") {
    return NextResponse.json({ error: "A mode and admin password are required." }, { status: 400 });
  }

  // The existing access cookie is a simple flag. Require the existing admin
  // password again before permitting a site-wide settings change.
  if (!process.env.ADMIN_PASSWORD || body.password !== process.env.ADMIN_PASSWORD) {
    return NextResponse.json({ error: "Incorrect admin password." }, { status: 403 });
  }

  try {
    return NextResponse.json({ paused: await setNotificationsPaused(body.paused) }, { headers: noCache });
  } catch {
    return NextResponse.json({ error: "Unable to save notification settings." }, { status: 503 });
  }
}
