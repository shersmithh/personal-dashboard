import { createServer } from "node:http";
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
test("Private workspace, revision checks, restart, reminders and logout", async (t) => {
  const DATA_DIR = mkdtempSync("/tmp/aster-test-"),
    password = randomUUID();
  let captured = "";
  const provider = createServer(async (req, res) => {
    for await (const chunk of req) captured += chunk;
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    for (const content of ["Walk", " today"])
      res.write(
        "data: " +
          JSON.stringify({ choices: [{ delta: { content } }] }) +
          "\n\n",
      );
    res.end("data: [DONE]\n\n");
  });
  provider.listen(0, "127.0.0.1");
  await once(provider, "listening");
  t.after(() => provider.close());
  let child,
    cookie = "";
  const api = (path, body, method = body ? "POST" : "GET") =>
    fetch("http://127.0.0.1:35171/api/" + path, {
      method,
      headers: { "X-Aster": "1", "Content-Type": "application/json", cookie },
      body: JSON.stringify(body),
    });
  async function start() {
    child = spawn(process.execPath, ["server.mjs"], {
      env: {
        PORT: "35171",
        ASTER_PASSWORD: password,
        DATA_DIR,
        OLLAMA_URL: "http://127.0.0.1:" + provider.address().port,
      },
      stdio: "inherit",
    });
    for (let i = 0; i < 60; i++) {
      try {
        await api("data");
        break;
      } catch {
        await delay(50);
      }
    }
    assert.equal((await api("data")).status, 401);
    const login = await api("login", { password });
    assert.equal(login.status, 200);
    cookie = login.headers.get("set-cookie").split(";")[0];
  }
  t.after(() => child.kill());
  await start();
  const data = await (await api("data")).json();
  assert.equal(data.records.length, 0);
  assert.equal(
    (await api("data", { ...data, records: [{}] }, "PUT")).status,
    400,
  );
  data.records.push({
    id: "1",
    kind: "Reminder",
    title: "Walk",
    time: "00:00",
    date: new Date().toLocaleDateString("sv-SE"),
  });
  assert.equal((await api("data", data, "PUT")).status, 200);
  assert.equal((await api("data", data, "PUT")).status, 409);
  child.kill();
  await once(child, "exit");
  await start();
  assert.equal((await (await api("data")).json()).records[0].title, "Walk");
  assert.equal((await (await api("alerts")).json())[0].body, "Walk");
  assert.equal((await api("ask", { question: "Hello" })).status, 502);
  const state = await (await api("data")).json();
  state.prefs = { provider: "Ollama", model: "test", allowReminder: "yes" };
  state.records[0].file = "attachment contents";
  state.records.push({
    kind: "Account",
    title: "secret account",
    date: state.records[0].date,
    id: "2",
  });
  assert.equal((await api("data", state, "PUT")).status, 200);
  assert.equal(
    await (await api("ask", { question: "Plan my day" })).text(),
    "Walk today",
  );
  assert.match(captured, /Walk/);
  assert.doesNotMatch(captured, /attachment contents|secret account/);
  await api("logout", {});
  assert.equal((await api("data")).status, 401);
});
