import express from "express";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const app = express();
app.use(express.json());
const db = new Map();
app.post("/rest/v1/rpc/:name", (_req, res) =>
  res.status(404).json({ code: "PGRST202" }),
);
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
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 844 },
    });
    p.setDefaultTimeout(5000);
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
  const btn = (name) => p.getByRole("button", { name, exact: true }).tap();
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
    await p.getByLabel("Setup code").fill("bad");
    await btn("Sign in");
    await p.getByText("Check your setup code.").waitFor();
    await p.getByLabel("Setup code").fill(process.env.NEXUS_SETUP_CODE);
    await btn("Sign in");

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
    assert.ok(
      cookie.httpOnly &&
        cookie.secure &&
        cookie.expires > Date.now() / 1000 + 390 * 86400,
    );
    const { hash } = await import("./access.mjs");
    const session = db.get("session-" + hash(cookie.value));
    assert.equal(session.expires, null);
    db.set("nexus:owner", { id: "nexus:owner", payload: { id: "old" } });
    session.payload = { name: "Laptop", keyId: "old" };
    session.expires = Date.now() + 60000;
    await p.reload();
    await p.locator(".osGrid").waitFor();
    assert.equal(session.expires, null);
    const phone = await device();
    await phone.goto(root);
    await phone.getByLabel("Setup code").fill(process.env.NEXUS_SETUP_CODE);
    await phone.getByLabel("Setup code").press("Enter");
    await phone.locator(".osGrid").waitFor();
    await phone.reload();
    await phone.locator(".osGrid").waitFor();
    await p.reload();
    await p.locator(".osGrid").waitFor();
    await btn("Menu");
    await p.locator("aside").getByText("Settings").click();
    await btn("System");
    await btn("Revoke");
    await p.locator(".osGrid").waitFor({ state: "hidden" });
    await p.locator(".osGrid").waitFor();
    assert.equal(
      (await phone.request.get(root + "/api/workspace")).status(),
      401,
    );
    await btn("Menu");
    await p.locator("aside").getByText("Settings").click();
    await btn("System");
    await btn("Sign out");
    await p.getByLabel("Setup code").waitFor();
    assert.equal((await p.request.get(root + "/api/workspace")).status(), 401);
    console.log(
      "Code login, workspace, legacy upgrade, persistence, revocation and logout passed",
    );
  } catch (e) {
    console.log((await p.locator("body").innerText()).slice(0, 300));
    throw e;
  }
} finally {
  await browser.close();
  server.close();
}
