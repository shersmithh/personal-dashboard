import test from "node:test";
import assert from "node:assert/strict";
import handler from "./api/aster.mjs";
test("Google calls respect optional password and only forward request text", async (t) => {
  process.env.GOOGLE_AI_API_KEY = "dummy-google-key";
  const pass = (process.env.ASTER_AI_PASSWORD = "test-password-long-enough");
  let unavailable = false;
  const mock = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.headers["x-goog-api-key"], "dummy-google-key");
    assert.equal(
      url,
      "https://generativelanguage.googleapis.com/v1beta/models/gemma-4-31b-it:generateContent",
    );
    if (unavailable) return new Response(null, { status: 404 });
    assert.ok(
      !options.body.includes(pass) && !options.body.includes("private record"),
    );
    return Response.json({
      modelVersion: "gemma-4-31b-it-001",
      candidates: [{ content: { parts: [{ text: "Hello!" }] } }],
    });
  });
  async function send(password) {
    const res = {
      setHeader() {},
      status(n) {
        this.code = n;
        return this;
      },
      json(data) {
        return [this.code, data];
      },
    };
    return handler(
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: {
          pass: password,
          mode: "ask",
          text: "Hello",
          records: "private record",
        },
      },
      res,
    );
  }
  assert.equal((await send("incorrect"))[0], 401);
  assert.equal(mock.mock.callCount(), 0);
  assert.deepEqual(await send(pass), [
    200,
    { output: "Hello!", modelVersion: "gemma-4-31b-it-001" },
  ]);
  delete process.env.ASTER_AI_PASSWORD;
  unavailable = true;
  assert.equal((await send(""))[0], 502);
  assert.equal(mock.mock.callCount(), 2);
  unavailable = false;
  for (let i = 0; i < 3; i++) assert.equal((await send(""))[0], 200);
  assert.equal((await send(""))[0], 429);
  assert.equal(mock.mock.callCount(), 5);
});
