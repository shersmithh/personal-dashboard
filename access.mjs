import { createHash, randomBytes } from "node:crypto";
export const origin =
  process.env.NEXUS_ORIGIN || "https://personal-dashboard-bob.vercel.app";
export const enabled =
  process.env.NEXUS_SETUP_CODE !== undefined ||
  process.env.NEXUS_PRIVATE === "true";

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
export class DatabaseError extends Error {}
export function supabaseConfig() {
  const base = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!base || !URL.canParse(base))
    throw new DatabaseError(
      "Check SUPABASE_URL in Vercel Production. Use the full HTTPS project URL.",
    );
  if (!key || key.startsWith("sb_publishable_"))
    throw new DatabaseError(
      "Set SUPABASE_SECRET_KEY in Vercel Production using the Supabase secret key.",
    );
  return { base, key };
}
export async function rows(method, filters = {}, body, resource = "nexus") {
  const { base, key } = supabaseConfig();
  const url = new URL("/rest/v1/" + resource, base);
  url.search = new URLSearchParams(filters);
  const res = await fetch(url, {
    method,
    headers: {
      apikey: key,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 409 && method === "POST") return [];
  if (!res.ok) {
    const { code } = await res.json().catch(() => ({}));
    if (resource.startsWith("rpc/") && code === "PGRST202") return undefined;
    if (code === "42501")
      throw new DatabaseError(
        "Supabase denied table access. Check the service_role grants in nexus.sql.",
      );
    if (res.status === 401 || res.status === 403)
      throw new DatabaseError(
        "Supabase rejected access. Check that SUPABASE_SECRET_KEY and SUPABASE_URL belong to the same project.",
      );
    if (res.status === 404)
      throw new DatabaseError(
        "Supabase could not find public.nexus. Check the project URL, Data API and table.",
      );
    throw new DatabaseError(
      "Supabase returned HTTP " + res.status + ". Try again.",
    );
  }
  return res.json();
}
export async function insert(id, payload, seconds) {
  const expires = seconds ? Date.now() + seconds * 1000 : null;
  return (await rows("POST", {}, { id, payload, expires })).length === 1;
}
export const owner = "nexus:owner";
export async function registry() {
  const [row] = await rows("GET", { id: "eq." + owner });
  const keys = row
    ? (row.payload.keys ?? [
        { ...row.payload, name: "Original device", legacy: true },
      ])
    : [];
  return { keys, revision: row?.revision ?? 0 };
}
export function matchesKey(key, payload) {
  return payload.keyId ? key.id === payload.keyId : key.legacy === true;
}
export async function validSession(row) {
  if (!row) return false;
  if (row.payload.method === "code") return row.expires === null;
  if (!(row.expires > Date.now())) return false;
  return (await registry()).keys.some((k) => matchesKey(k, row.payload));
}
export async function session(req) {
  const token = cookie(req, "__Host-nexus");
  if (!token) return null;
  const id = hash(token);
  const [row] = await rows("GET", { id: "eq.session-" + id });
  return (await validSession(row)) ? id : null;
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
