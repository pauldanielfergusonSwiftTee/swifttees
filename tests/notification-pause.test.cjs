const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const ts = require("typescript");

function loadModule(path, mocks) {
  const source = readFileSync(resolve(__dirname, "..", path), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  });
  const module = { exports: {} };
  new Function("require", "module", "exports", outputText)(
    (name) => {
      if (!(name in mocks)) throw new Error("Unexpected import: " + name);
      return mocks[name];
    },
    module,
    module.exports
  );
  return module.exports;
}

function pushService(getNotificationsPaused, counters) {
  return loadModule("lib/server/push.ts", {
    "@supabase/supabase-js": {
      createClient: () => ({
        from: (name) => ({
          select: () => ({
            eq: async () => ({
              data: name === "push_subscriptions"
                ? [{ endpoint: "fake", p256dh: "fake", auth: "fake" }]
                : [{ device_token: "fake" }],
              error: null,
            }),
          }),
        }),
      }),
    },
    "web-push": {
      setVapidDetails: () => { counters.configured++; },
      sendNotification: async () => { counters.web++; },
    },
    "@/lib/server/apns": {
      sendApnsNotification: async () => {
        counters.native++;
        return { success: true };
      },
    },
    "@/lib/server/notification-settings": { getNotificationsPaused },
  });
}

test("testing mode skips all sends before configuring providers", async () => {
  const counters = { configured: 0, web: 0, native: 0 };
  const { sendPushToAll } = pushService(async () => true, counters);
  for (const category of ["live", "results", "admin"]) {
    const result = await sendPushToAll({ title: "Test", message: "Test", category });
    assert.equal(result.paused, true);
    assert.equal(result.sent, 0);
  }
  assert.deepEqual(counters, { configured: 0, web: 0, native: 0 });
});

test("unknown mode fails closed before configuring providers", async () => {
  const counters = { configured: 0, web: 0, native: 0 };
  const { sendPushToAll } = pushService(async () => { throw new Error("DB unavailable"); }, counters);
  await assert.rejects(sendPushToAll({ title: "Test", message: "Test" }), /DB unavailable/);
  assert.deepEqual(counters, { configured: 0, web: 0, native: 0 });
});

test("resuming mode restores web and native delivery with mocked providers", async () => {
  const counters = { configured: 0, web: 0, native: 0 };
  const env = process.env;
  process.env = { ...env, NEXT_PUBLIC_SUPABASE_URL: "https://example.invalid", SUPABASE_SERVICE_ROLE_KEY: "fake", NEXT_PUBLIC_VAPID_PUBLIC_KEY: "fake", VAPID_PRIVATE_KEY: "fake" };
  try {
    const { sendPushToAll } = pushService(async () => false, counters);
    const result = await sendPushToAll({ title: "Test", message: "Test" });
    assert.equal(result.paused, false);
    assert.equal(result.sent, 2);
    assert.deepEqual(counters, { configured: 1, web: 1, native: 1 });
  } finally {
    process.env = env;
  }
});

const json = (data, options) => ({ data, status: options?.status ?? 200 });

test("direct native test endpoint cannot bypass testing mode", async () => {
  const { POST } = loadModule("app/api/push/native-test/route.ts", {
    "next/server": { NextResponse: { json } },
    "@supabase/supabase-js": { createClient: () => { throw new Error("Should not query devices"); } },
    "@/lib/server/apns": { sendApnsNotification: () => { throw new Error("Should not send"); } },
    "@/lib/server/notification-settings": { getNotificationsPaused: async () => true },
  });
  const result = await POST();
  assert.equal(result.status, 409);
  assert.equal(result.data.sent, 0);
  assert.equal(result.data.paused, true);
});

test("manual send reports suppression instead of successful delivery", async () => {
  const { POST } = loadModule("app/api/push/send/route.ts", {
    "next/server": { NextResponse: { json } },
    "next/headers": { cookies: async () => ({ get: () => ({ value: "allowed" }) }) },
    "@/lib/server/push": { sendPushToAll: async () => ({ paused: true, sent: 0, failed: 0 }) },
  });
  const result = await POST({ json: async () => ({ title: "Test", message: "Test" }) });
  assert.equal(result.status, 409);
  assert.equal(result.data.success, false);
});

test("only the admin with the password can change global mode", async () => {
  const previous = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_PASSWORD = "test-password";
  let cookie = "allowed";
  let saved = null;
  const { PUT } = loadModule("app/api/push/settings/route.ts", {
    "next/server": { NextResponse: { json } },
    "next/headers": { cookies: async () => ({ get: () => ({ value: cookie }) }) },
    "@/lib/server/notification-settings": {
      getNotificationsPaused: async () => false,
      setNotificationsPaused: async (paused) => { saved = paused; return paused; },
    },
  });
  const request = (password) => ({ json: async () => ({ paused: true, password }) });
  try {
    assert.equal((await PUT(request("wrong"))).status, 403);
    assert.equal(saved, null);
    cookie = "";
    assert.equal((await PUT(request("test-password"))).status, 401);
    assert.equal(saved, null);
    cookie = "allowed";
    assert.equal((await PUT(request("test-password"))).status, 200);
    assert.equal(saved, true);
  } finally {
    if (previous === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = previous;
  }
});
