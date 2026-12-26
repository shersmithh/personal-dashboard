import express from "express";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const app = express();
app.use(express.json());
const db = new Map();
app.all("/rest/v1/nexus", (req, res) => {
  if (req.headers.apikey !== "test") return res.sendStatus(403);
  if (req.method === "POST") {
    if (db.has(req.body.id)) return res.sendStatus(409);
    req.body.revision ??= 0;
    db.set(req.body.id, req.body);
    return res.json([req.body]);
  }
  const matches = [...db.values()].filter((row) =>
    Object.entries(req.query).every(([key, expr]) => {
      const [op, val] = expr.split(".");
      if (op === "eq") return String(row[key]) === val;
      if (op === "like") return row[key].startsWith(val.slice(0, -1));
      return (
        row[key] != null &&
        (op === "gt" ? row[key] > Number(val) : row[key] <= Number(val))
      );
    }),
  );
  for (const row of matches) {
    if (req.method === "DELETE") db.delete(row.id);
    if (req.method === "PATCH") Object.assign(row, req.body);
  }
  res.json(matches);
});
const root = "http://localhost:4873";
Object.assign(process.env, {
  NEXUS_ORIGIN: root,
  NEXUS_SETUP_CODE: "x".repeat(36),
  SUPABASE_URL: root,
  SUPABASE_SECRET_KEY: "test",
});
app.all("/api/workspace", (await import("./api/workspace.mjs")).default);
app.all("/api/access", (await import("./api/access.mjs")).default);
app.post("/api/aster", (await import("./api/aster.mjs")).default);
app.use(express.static("dist"));
const server = app.listen(4873, "localhost");
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  async function device() {
    const p = await browser.newPage({
      serviceWorkers: "block",
      viewport: { width: 390, height: 844 },
    });
    p.setDefaultTimeout(5000);
    const c = await p.context().newCDPSession(p);
    await c.send("WebAuthn.enable");
    await c.send("WebAuthn.addVirtualAuthenticator", {
      options: {
        protocol: "ctap2",
        transport: "internal",
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
      },
    });
    return p;
  }
  const p = await device();
  await p.route("**/api/access", (route) =>
    route.fulfill({ status: 503, json: { error: "Supabase unavailable" } }),
  );
  await p.goto(root);
  await p.getByText("Supabase unavailable").waitFor();
  await p.unroute("**/api/access");
  await p.getByRole("button", { name: "Try again" }).click();
  assert.equal((await p.request.get(root + "/api/workspace")).status(), 401);
  await p.evaluate(
    () =>
      new Promise((resolve) => {
        const req = indexedDB.open("aster-device", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("workspace");
        req.onsuccess = () => {
          const tx = req.result.transaction("workspace", "readwrite");
          tx.objectStore("workspace").put(
            { version: 5, prefs: { name: "Bob" }, records: [], chat: [] },
            "local",
          );
          tx.oncomplete = () => resolve(true);
        };
      }),
  );
  p.on("dialog", (d) => d.accept());
  const btn = (name) => p.getByRole("button", { name, exact: true }).click();
  try {
    assert.equal(
      (
        await p.request.post(root + "/api/aster", {
          data: {},
          headers: { origin: root },
        })
      ).status(),
      401,
    );
    await p.getByLabel("Owner setup code").fill("bad");
    await btn("Verify setup code");
    await p.getByText("Check your setup code.").waitFor();
    await p.getByLabel("Owner setup code").fill(process.env.NEXUS_SETUP_CODE);
    await btn("Verify setup code");
    await btn("Create owner passkey");
    await p.locator(".osGrid").waitFor();
    assert.equal(db.get("workspace").revision, 1);
    const save = () =>
      p.request.put(root + "/api/workspace", {
        headers: { origin: root },
        data: { version: 1, prefs: { name: "Bob" }, chat: [], records: [] },
      });
    assert.equal((await save()).status(), 200);
    assert.equal((await save()).status(), 409);
    const cookie = (await p.context().cookies()).find(
      (x) => x.name === "__Host-nexus",
    );
    assert.ok(Math.abs(cookie.expires - Date.now() / 1000 - 7776000) < 30);
    await p.reload();
    await p.locator(".osGrid").waitFor();
    await btn("Menu");
    await p.locator("aside").getByText("Settings").click();
    await btn("System");
    await btn("Sign out");
    await btn("Sign in with passkey");
    await p.locator(".osGrid").waitFor();
    const phone = await device();
    await phone.goto(root);
    const tap = (name) =>
      phone.getByRole("button", { name, exact: true }).click();
    await tap("Add this device with setup code");
    await phone.getByLabel("Owner setup code").fill("invalid");
    await tap("Verify setup code");
    await phone.getByText("Check your setup code.").waitFor();
    await phone
      .getByLabel("Owner setup code")
      .fill(process.env.NEXUS_SETUP_CODE);
    await tap("Verify setup code");
    await tap("Create passkey on this device");
    await phone.locator(".osGrid").waitFor();
    await tap("Menu");
    await phone.locator("aside").getByText("Settings").click();
    await tap("System");
    await tap("Sign out");
    await tap("Sign in with passkey");
    await phone.locator(".osGrid").waitFor();
    await p.reload();
    await p.locator(".osGrid").waitFor();
    await btn("Menu");
    await p.locator("aside").getByText("Settings").click();
    await btn("System");
    await btn("Remove passkey");
    await p.getByText("Trusted devices").waitFor({ state: "hidden" });
    await p.locator(".osGrid").waitFor();
    assert.equal(
      (await phone.request.get(root + "/api/workspace")).status(),
      401,
    );
    assert.equal((await p.request.get(root + "/api/workspace")).status(), 200);
    const sessions = [...db.values()].filter(
      (r) =>
        r.id.startsWith("session-") &&
        r.payload.keyId === db.get("nexus:owner").payload.keys[0].id,
    );
    assert.equal(sessions.length, 1);
    assert.ok(Math.abs(sessions[0].expires - Date.now() - 7776000000) < 30000);
    sessions[0].expires = 0;
    await p.reload();
    await p.getByText("Sign in with passkey").waitFor();
    console.log("Passkey, 90-day session, logout, login, server expiry passed");
  } catch (e) {
    console.log((await p.locator("body").innerText()).slice(0, 300));
    throw e;
  }
} finally {
  await browser.close();
  server.close();
}
