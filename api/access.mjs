import { timingSafeEqual } from "node:crypto";
import {
  enabled,
  origin,
  session,
  rows,
  validSession,
  insert,
  hash,
  random,
  setCookie,
  cookie,
  DatabaseError,
} from "../access.mjs";
const name = "__Host-nexus";
// Renew the browser's persistent cookie on each successful device check.
const remember = (token) => setCookie(name, token, 400 * 86400);
export default async function access(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const fail = (status, error) => res.status(status).json({ error });
  if (!enabled) return res.json({ mode: "public" });
  if (
    req.method !== "GET" &&
    (req.method !== "POST" ||
      req.headers.origin !== origin ||
      req.headers["content-type"]?.split(";")[0] !== "application/json")
  )
    return fail(403, "Open the primary Nexus address.");
  const { action, code, id } =
    req.method === "GET" ? { action: "status" } : req.body || {};
  try {
    const current = await session(req);
    if (action === "login") {
      const secret = process.env.NEXUS_SETUP_CODE?.trim();
      if (!secret || secret.length < 32)
        return fail(
          503,
          "Set NEXUS_SETUP_CODE in Vercel Production to a random code of at least 32 characters.",
        );
      if (
        typeof code !== "string" ||
        !timingSafeEqual(
          Buffer.from(hash(code.trim())),
          Buffer.from(hash(secret)),
        )
      )
        return fail(403, "Check your setup code.");
      const token = random();
      const device =
        req.headers["user-agent"]?.match(
          /iPhone|iPad|Macintosh|Windows|Android|Linux/,
        )?.[0] || "Browser";
      if (
        !(await insert("session-" + hash(token), {
          name: device,
          created: Date.now(),
          method: "code",
        }))
      )
        return fail(503, "Try signing in again.");
      res.setHeader("Set-Cookie", remember(token));
      return res.json({ ok: true });
    }
    if (action === "status") {
      if (!current) return res.json({ mode: "login" });
      const records = await rows("GET", { id: "like.session-*" });
      const devices = [];
      for (const row of records) {
        if (!(await validSession(row))) continue;
        const active = row.id === "session-" + current;
        if (active && row.payload.method !== "code") {
          // Upgrade only a still-valid legacy session, never recreate a revoked row.
          const updated = await rows(
            "PATCH",
            { id: "eq." + row.id },
            {
              payload: { name: row.payload.name, method: "code" },
              expires: null,
            },
          );
          if (!updated.length) return res.json({ mode: "login" });
        }
        devices.push({
          id: row.id.slice(8),
          current: active,
          name: row.payload.name,
          created: row.payload.created,
        });
      }
      if (!devices.some((d) => d.current)) return res.json({ mode: "login" });
      res.setHeader("Set-Cookie", remember(cookie(req, name)));
      return res.json({ mode: "trusted", devices });
    }
    if (action === "logout" || action === "revoke") {
      if (!current) return fail(401, "Sign in again.");
      const target = action === "logout" ? current : id;
      if (typeof target !== "string" || !/^[a-f0-9]{64}$/.test(target))
        return fail(400, "Invalid device.");
      await rows("DELETE", { id: "eq.session-" + target });
      if (target === current)
        res.setHeader("Set-Cookie", setCookie(name, "", 0));
      return res.json({ ok: true });
    }
    return fail(400, "Refresh Nexus to sign in with your setup code.");
  } catch (e) {
    return fail(
      503,
      e instanceof DatabaseError
        ? e.message
        : "Could not reach Supabase. Try again.",
    );
  }
}
