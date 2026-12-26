import test from "node:test";
import assert from "node:assert/strict";
import push from "./api/push.mjs";
import {delivery as webpush} from "./api/push.mjs";
test("Push enrollment, due alerts, duplicate suppression and removal", async (t) => {
  const sub = {
    endpoint: "https://web.push.apple.com/test",
    keys: {
      auth: Buffer.alloc(16).toString("base64url"),
      p256dh: Buffer.alloc(65).toString("base64url"),
    },
  };
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  const send = t.mock.method(webpush, "sendNotification", async () => {});
  const stored = new Map(),
    queue = new Map();
  t.mock.method(globalThis, "fetch", async (_, opts) => {
    const [cmd, key, value, id] = JSON.parse(opts.body);
    let result = 1;
    if (cmd === "SET") stored.set(key, value);
    if (cmd === "GET") result = stored.get(key);
    if (cmd === "EXISTS") result = stored.has(key);
    if (cmd === "DEL") stored.delete(key);
    if (cmd === "ZADD") queue.set(id, value);
    if (cmd === "ZREM") result = queue.delete(value);
    if (cmd === "ZRANGEBYSCORE")
      result = [...queue.keys()].filter((k) => queue.get(k) <= now);
    return Response.json({ result });
  });
  const code = "test-only-setup-code-1234";
  Object.assign(process.env, {
    PUSH_SETUP_CODE: code,
    VAPID_PRIVATE_KEY: "private",
    VAPID_PUBLIC_KEY: "public",
    VAPID_SUBJECT: "email",
    CRON_SECRET: "secret",
    UPSTASH_REDIS_REST_TOKEN: "token",
    UPSTASH_REDIS_REST_URL: "https://example.com",
  });
  function call(body, authorization) {
    return push(
      { body, method: body ? "POST" : "GET", headers: { authorization } },
      {
        setHeader() {},
        code: 200,
        status(n) {
          this.code = n;
          return this;
        },
        json(data) {
          return [this.code, data];
        },
      },
    );
  }
  const times = [now + 10000, now + 20000];
  assert.equal((await call({ sub, times }))[0], 401);
  assert.equal((await call({ sub, times, code }))[0], 200);
  now += 11000;
  await call(undefined, "Bearer secret");
  await call(undefined, "Bearer secret");
  assert.equal(send.mock.callCount(), 1);
  await call({ sub, action: "remove" });
  now += 12000;
  await call(undefined, "Bearer secret");
  assert.equal(send.mock.callCount(), 1);
});
