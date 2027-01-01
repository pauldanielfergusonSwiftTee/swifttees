import { createClient } from "@supabase/supabase-js";

// Server-only global setting. Never cache it: every push must respect the
// most recently saved mode, including sends from another deployment.
function settingsClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing Supabase server environment variables.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
}

export async function getNotificationsPaused(): Promise<boolean> {
  const { data, error } = await settingsClient()
    .from("notification_settings")
    .select("paused")
    .eq("id", 1)
    .single();

  if (error || typeof data?.paused !== "boolean") {
    // Fail closed: no push should go out if we cannot verify its mode.
    throw new Error("Unable to verify notification settings.");
  }
  return data.paused;
}

export async function setNotificationsPaused(paused: boolean): Promise<boolean> {
  const { data, error } = await settingsClient()
    .from("notification_settings")
    .update({ paused })
    .eq("id", 1)
    .select("paused")
    .single();

  if (error || typeof data?.paused !== "boolean") {
    throw new Error("Unable to save notification settings.");
  }
  return data.paused;
}
