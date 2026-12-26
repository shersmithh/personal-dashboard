import test from "node:test";
import assert from "node:assert/strict";
import handler from "./api/aster.mjs";
test("Google calls respect optional password and only forward request text", async (t) => {
  process.env.GOOGLE_AI_API_KEY = "dummy-google-key";
  const pass = (process.env.ASTER_AI_PASSWORD = "test-password-long-enough");
  const mock = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.headers["x-goog-api-key"], "dummy-google-key");
    if (!options.body)
      return Response.json({
        models: [
          {
            name: "models/gemma-3-27b-it",
            supportedGenerationMethods: ["generateContent"],
          },
        ],
      });
    assert.ok(
      !options.body.includes(pass) && !options.body.includes("private record"),
    );
    return Response.json({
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
  assert.deepEqual(await send(pass), [200, { output: "Hello!" }]);
  delete process.env.ASTER_AI_PASSWORD;
  for (let i = 0; i < 4; i++) assert.equal((await send(""))[0], 200);
  assert.equal((await send(""))[0], 429);
  assert.equal(mock.mock.callCount(), 10);
});
