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
  rows,
  DatabaseError,
  insert,
  owner,
  registry,
  matchesKey,
  session,
  hash,
  random,
  cookie,
  setCookie,
} from "../access.mjs";
const rpID = new URL(origin).hostname;
const lifetime = 90 * 86400;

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
  const { action, code, response, id } =
    req.method === "GET" ? { action: "status" } : req.body || {};
  try {
    const { keys, revision } = await registry();
    const current = await session(req, keys);
    const update = async (next) =>
      (
        await rows(
          "PATCH",
          { id: "eq." + owner, revision: "eq." + revision },
          { payload: { keys: next }, revision: revision + 1 },
        )
      ).length === 1;
    const conflict = () => fail(409, "Passkeys changed. Reload and try again.");
    if (action === "removeKey") {
      if (!current) return fail(401, "Sign in again.");
      const [active] = await rows("GET", { id: "eq.session-" + current });
      const target = keys.find((k) => hash(k.id) === id);
      if (
        !active ||
        !target ||
        keys.length < 2 ||
        matchesKey(target, active.payload)
      )
        return fail(
          403,
          "Keep the current passkey. Sign in with a different one to remove it.",
        );
      if (!(await update(keys.filter((k) => k !== target)))) return conflict();
      return res.json({ ok: true });
    }
    if (action === "logout" || action === "revoke") {
      if (!current) return fail(401, "Sign in again.");
      const target = action === "logout" ? current : id;
      if (typeof target !== "string" || !/^[a-f0-9]{64}$/.test(target))
        return fail(400, "Invalid device.");
      await rows("DELETE", { id: "eq.session-" + target });
      if (target === current)
        res.setHeader("Set-Cookie", setCookie("__Host-nexus", "", 0));
      return res.json({ ok: true });
    }
    if (action === "status" && current) {
      const devices = (
        await rows("GET", { id: "like.session-*", expires: "gt." + Date.now() })
      )
        .filter((row) => keys.some((k) => matchesKey(k, row.payload)))
        .map(({ id, payload, expires }) => ({
          name: payload.name,
          key: hash(keys.find((k) => matchesKey(k, payload)).id),
          id: id.slice(8),
          current: id === "session-" + current,
          expires,
        }));
      if (devices.some((d) => d.current))
        return res.json({
          mode: "trusted",
          devices,
          passkeys: keys.map((k) => ({
            id: hash(k.id),
            name: k.name,
            created: k.created,
          })),
        });
    }
    const adding =
      keys.length > 0 && req.method === "POST" && req.body?.enroll === true;
    const mode = keys.length && !adding ? "login" : "register";
    if (action === "status") return res.json({ mode });
    if (mode === "register") {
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
      const options =
        mode === "login"
          ? await generateAuthenticationOptions({
              rpID,
              userVerification: "required",
            })
          : await generateRegistrationOptions({
              rpName: "Nexus",
              rpID,
              userName: adding
                ? "Nexus " + random().slice(0, 6)
                : "Nexus owner",
              excludeCredentials: keys.map((k) => ({ id: k.id })),
              authenticatorSelection: {
                residentKey: "required",
                authenticatorAttachment: "platform",
                userVerification: "required",
              },
            });
      const challengeId = random();
      await rows("DELETE", { expires: "lte." + Date.now() });
      await insert(
        "challenge-" + challengeId,
        { mode, challenge: options.challenge },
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
    const pending =
      flow &&
      (
        await rows("DELETE", {
          id: "eq.challenge-" + flow,
          expires: "gt." + Date.now(),
        })
      )[0]?.payload;
    if (!pending || pending.mode !== mode)
      return fail(401, "Sign-in expired. Try again.");
    const options = {
      response,
      expectedOrigin: origin,
      expectedRPID: rpID,
      expectedChallenge: pending.challenge,
      requireUserVerification: true,
    };
    const agent = req.headers["user-agent"] || "";
    const name =
      agent.match(/iPhone|iPad|Macintosh|Windows|Android|Linux/)?.[0] ||
      "Browser";
    if (mode === "login") {
      const key = keys.find((k) => k.id === response.id);
      if (!key) return fail(403, "Choose the Nexus owner passkey.");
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
      const record = {
        name,
        created: Date.now(),
        id: credential.id,
        publicKey: Buffer.from(credential.publicKey).toString("base64url"),
        counter: credential.counter,
      };
      if (keys.some((k) => k.id === record.id)) return conflict();
      const saved = keys.length
        ? await update([...keys, record])
        : await insert(owner, record);
      if (!saved) return fail(409, "Already registered. Reload to sign in.");
    }
    const token = random();
    await insert(
      "session-" + hash(token),
      { name, keyId: response.id },
      lifetime,
    );
    res.setHeader("Set-Cookie", [
      setCookie("__Host-nexus", token, lifetime),
      setCookie("__Host-nexus-flow", "", 0),
    ]);
    return res.json({ ok: true });
  } catch (e) {
    return fail(
      503,
      e instanceof DatabaseError
        ? e.message
        : "Nexus could not reach Supabase. Check the project URL and whether the project is paused.",
    );
  }
}
