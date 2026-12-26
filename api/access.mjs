import {
  generateRegistrationOptions,
  generateAuthenticationOptions,
  verifyRegistrationResponse,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import { timingSafeEqual } from "node:crypto";
import {
  origin,
  enabled,
  db,
  session,
  sessions,
  hash,
  random,
  cookie,
  setCookie,
} from "../access.mjs";
const rpID = new URL(origin).hostname;
const lifetime = 30 * 86400;
const owner = "nexus:owner";
export default async function access(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const fail = (status, error) => res.status(status).json({ error });
  if (!enabled) return res.json({ mode: "public" });
  if (
    req.method !== "POST" ||
    req.headers.origin !== origin ||
    req.headers["content-type"] !== "application/json"
  )
    return fail(403, "Open the primary Nexus address.");
  const { action, code, response, id } = req.body || {};
  try {
    const current = await session(req);
    if (action === "logout" || action === "revoke") {
      if (!current) return fail(401, "Sign in again.");
      const target = action === "logout" ? current : id;
      if (typeof target !== "string" || !/^[a-f0-9]{64}$/.test(target))
        return fail(400, "Invalid device.");
      await db("HDEL", sessions, target);
      if (target === current)
        res.setHeader("Set-Cookie", setCookie("__Host-nexus", "", 0));
      return res.json({ ok: true });
    }
    if (action === "status" && current) {
      const pairs = await db("HGETALL", sessions);
      const devices = [];
      for (let i = 0; i < pairs.length; i += 2) {
        const record = JSON.parse(pairs[i + 1]);
        if (record.expires > Date.now())
          devices.push({
            ...record,
            id: pairs[i],
            current: pairs[i] === current,
          });
        else await db("HDEL", sessions, pairs[i]);
      }
      if (devices.some((d) => d.current))
        return res.json({ mode: "trusted", devices });
    }
    const stored = await db("GET", owner);
    const mode = stored ? "login" : "register";
    if (action === "status") return res.json({ mode });
    if (!stored) {
      const secret = process.env.NEXUS_SETUP_CODE;
      if (!secret || secret.length < 32)
        return fail(
          503,
          "Configure a random Nexus setup code of at least 32 characters.",
        );
      if (
        typeof code !== "string" ||
        !timingSafeEqual(Buffer.from(hash(code)), Buffer.from(hash(secret)))
      )
        return fail(403, "Check your setup code.");
    }
    if (action === "begin") {
      const options = stored
        ? await generateAuthenticationOptions({
            rpID,
            userVerification: "required",
          })
        : await generateRegistrationOptions({
            rpName: "Nexus",
            rpID,
            userName: "Nexus owner",
            authenticatorSelection: {
              residentKey: "required",
              userVerification: "required",
            },
          });
      const challengeId = random();
      await db(
        "SET",
        "nexus:challenge:" + challengeId,
        JSON.stringify({ mode, challenge: options.challenge }),
        "EX",
        180,
      );
      res.setHeader(
        "Set-Cookie",
        setCookie("__Host-nexus-flow", challengeId, 180),
      );
      return res.json({ mode, options });
    }
    if (action !== "finish" || !response)
      return fail(400, "Start sign-in again.");
    const flow = cookie(req, "__Host-nexus-flow");
    const pending = flow && (await db("GETDEL", "nexus:challenge:" + flow));
    if (!pending || JSON.parse(pending).mode !== mode)
      return fail(401, "Sign-in expired. Try again.");
    const options = {
      response,
      expectedOrigin: origin,
      expectedRPID: rpID,
      expectedChallenge: JSON.parse(pending).challenge,
      requireUserVerification: true,
    };
    if (stored) {
      const key = JSON.parse(stored);
      if (response.id !== key.id)
        return fail(403, "Choose the Nexus owner passkey.");
      const auth = await verifyAuthenticationResponse({
        ...options,
        credential: {
          ...key,
          publicKey: Buffer.from(key.publicKey, "base64url"),
        },
      }).catch(() => null);
      if (!auth?.verified) return fail(403, "Passkey verification failed.");
    } else {
      const reg = await verifyRegistrationResponse(options).catch(() => null);
      if (!reg?.verified) return fail(403, "Passkey registration failed.");
      const { credential } = reg.registrationInfo;
      const saved = await db(
        "SET",
        owner,
        JSON.stringify({
          id: credential.id,
          publicKey: Buffer.from(credential.publicKey).toString("base64url"),
          counter: credential.counter,
        }),
        "NX",
      );
      if (!saved) return fail(409, "Already registered. Reload to sign in.");
    }
    const token = random();
    const agent = req.headers["user-agent"] || "";
    const name =
      agent.match(/iPhone|iPad|Macintosh|Windows|Android|Linux/)?.[0] ||
      "Browser";
    await db(
      "HSET",
      sessions,
      hash(token),
      JSON.stringify({ name, expires: Date.now() + lifetime * 1000 }),
    );
    res.setHeader("Set-Cookie", [
      setCookie("__Host-nexus", token, lifetime),
      setCookie("__Host-nexus-flow", "", 0),
    ]);
    return res.json({ ok: true });
  } catch {
    return fail(503, "Check Nexus Redis configuration and connection.");
  }
}
