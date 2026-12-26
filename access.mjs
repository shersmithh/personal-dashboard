import { createHash, randomBytes } from "node:crypto";
export const origin =
  process.env.NEXUS_ORIGIN || "https://personal-dashboard-bob.vercel.app";
export const enabled =
  process.env.NEXUS_SETUP_CODE !== undefined ||
  process.env.NEXUS_PRIVATE === "true";
export const sessions = "nexus:sessions";
export const random = () => randomBytes(32).toString("base64url");
export const hash = (value) => createHash("sha256").update(value).digest("hex");
export const cookie = (req, name) =>
  req.headers.cookie
    ?.split(/;\s*/)
    .find((part) => part.startsWith(name + "="))
    ?.slice(name.length + 1);
export function setCookie(name, token, seconds) {
  return (
    name +
    "=" +
    token +
    "; Path=/; Max-Age=" +
    seconds +
    "; Secure; HttpOnly; SameSite=Lax"
  );
}
export async function db(...args) {
  const url = process.env.UPSTASH_REDIS_REST_URL,
    token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw Error("Missing Redis");
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(5000),
  });
  const data = await res.json();
  if (!res.ok || data.error) throw Error("Redis unavailable");
  return data.result;
}
export async function session(req) {
  const token = cookie(req, "__Host-nexus");
  if (!token) return null;
  const id = hash(token);
  const raw = await db("HGET", sessions, id);
  if (!raw || JSON.parse(raw).expires <= Date.now()) return null;
  return id;
}
export async function allowed(req, res) {
  if (!enabled) return true;
  try {
    if (
      (req.method === "GET" || req.headers.origin === origin) &&
      (await session(req))
    )
      return true;
    res.status(401).json({ error: "Sign in to Nexus again." });
  } catch {
    res.status(503).json({ error: "Unable to verify device." });
  }
  return false;
}
