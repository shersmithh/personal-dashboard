import { allowed } from "../access.mjs";
import * as webpush from "web-push";
export const delivery = { sendNotification: webpush.sendNotification };
import { createHash } from "node:crypto";
const env = process.env;
const queue = "aster:due";
async function redis(...args) {
  const res = await fetch(env.UPSTASH_REDIS_REST_URL, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + env.UPSTASH_REDIS_REST_TOKEN,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(5000),
  });
  const data = await res.json();
  if (!res.ok || data.error) throw Error();
  return data.result;
}
function valid(sub) {
  try {
    const url = new URL(sub.endpoint);
    return (
      url.protocol === "https:" &&
      !url.port &&
      !url.username &&
      !url.password &&
      /^(?:fcm\.googleapis\.com|(?:[a-z0-9-]+\.)*push\.apple\.com|updates\.push\.services\.mozilla\.com)$/.test(
        url.hostname,
      ) &&
      Buffer.from(sub.keys.auth, "base64url").length === 16 &&
      Buffer.from(sub.keys.p256dh, "base64url").length === 65
    );
  } catch {
    return false;
  }
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (
    !(req.method === "GET" && req.headers.authorization) &&
    !(await allowed(req, res))
  )
    return;
  const fail = (status, error) => res.status(status).json({ error });
  if (
    !env.VAPID_PUBLIC_KEY ||
    !env.VAPID_PRIVATE_KEY ||
    !env.VAPID_SUBJECT ||
    !env.UPSTASH_REDIS_REST_URL ||
    !env.UPSTASH_REDIS_REST_TOKEN ||
    !env.CRON_SECRET ||
    !env.PUSH_SETUP_CODE ||
    env.PUSH_SETUP_CODE.length < 20
  )
    return fail(
      503,
      "Push setup required. See Push notifications in the repository README.",
    );
  const options = {
    vapidDetails: {
      subject: env.VAPID_SUBJECT,
      publicKey: env.VAPID_PUBLIC_KEY,
      privateKey: env.VAPID_PRIVATE_KEY,
    },
    TTL: 900,
    timeout: 5000,
  };
  try {
    if (req.method === "GET") {
      if (!req.headers.authorization)
        return res.json({ key: env.VAPID_PUBLIC_KEY });
      if (req.headers.authorization !== "Bearer " + env.CRON_SECRET)
        return fail(401, "Denied");
      const now = Date.now();
      const ids = await redis("ZRANGEBYSCORE", queue, 0, now, "LIMIT", 0, 30);
      await Promise.all(
        ids.map(async (id) => {
          if (!(await redis("ZREM", queue, id))) return;
          const raw = await redis("GET", id);
          if (!raw) return;
          const { sub, times } = JSON.parse(raw);
          const pending = times.filter((t) => t > now);
          try {
            if (times.some((t) => t <= now && t > now - 3600000))
              await delivery.sendNotification(sub, "Nexus reminder", options);
          } catch (e) {
            if ([404, 410].includes(e.statusCode)) {
              await redis("DEL", id);
              return;
            }
            await redis("ZADD", queue, now + 60000, id);
            return;
          }
          if (pending.length) await redis("ZADD", queue, pending[0], id);
        }),
      );
      await redis("SET", "aster:tick", now, "EX", 86400);
      return res.json({ processed: ids.length });
    }
    if (req.method !== "POST") return fail(405, "POST required");
    const { sub, times, code, action } = req.body || {};
    if (!valid(sub)) return fail(400, "Unsupported push subscription");
    const id =
      "aster:device:" + createHash("sha256").update(sub.endpoint).digest("hex");
    if (code !== env.PUSH_SETUP_CODE && !(await redis("EXISTS", id)))
      return fail(401, "Enter your push setup code.");
    if (action === "remove") {
      await redis("ZREM", queue, id);
      await redis("DEL", id);
      return res.json({ ok: true });
    }
    if (
      !Array.isArray(times) ||
      times.length > 512 ||
      times.some(
        (t) => !Number.isSafeInteger(t) || t > Date.now() + 32 * 86400000,
      )
    )
      return fail(400, "Invalid reminder times");
    const future = times.filter((t) => t > Date.now()).sort((a, b) => a - b);
    if (action === "test")
      await delivery.sendNotification(sub, "Test notification", options);
    await redis(
      "SET",
      id,
      JSON.stringify({ sub, times: future }),
      "EX",
      35 * 86400,
    );
    if (future.length) await redis("ZADD", queue, future[0], id);
    else await redis("ZREM", queue, id);
    const tick = await redis("GET", "aster:tick");
    return res.json({
      count: future.length,
      active: !!tick && Date.now() - Number(tick) < 360000,
    });
  } catch {
    return fail(502, "Push service unavailable. Check your settings.");
  }
}
