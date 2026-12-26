import test from "node:test";
import assert from "node:assert/strict";
import handler from "./api/aster.mjs";
test("Transcription validates PCM and sends a single WAV to Gemini", async (t) => {
  process.env.GOOGLE_AI_API_KEY = "dummy";
  delete process.env.ASTER_AI_PASSWORD;
  const fetchMock = t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.ok(url.endsWith("/models/gemini-transcribe-1:generateContent"));
    const req = JSON.parse(opts.body);
    const wav = Buffer.from(req.contents[0].parts[0].inlineData.data, "base64");
    assert.equal(wav.toString("ascii", 0, 4), "RIFF");
    assert.equal(wav.readUInt32LE(24), 16000);
    assert.equal(wav.readUInt32LE(40), 32000);
    return Response.json({
      candidates: [
        { content: { parts: [{ audioTranscription: { text: "hello" } }] } },
      ],
    });
  });
  const run = (audio) =>
    handler(
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: { mode: "transcribe", audio },
      },
      {
        setHeader() {},
        status(n) {
          return { json: (data) => [n, data.output] };
        },
      },
    );
  assert.equal((await run("bad"))[0], 400);
  assert.equal((await run("A".repeat(1400000)))[0], 400);
  assert.deepEqual(await run(Buffer.alloc(32000).toString("base64")), [
    200,
    "hello",
  ]);
  assert.equal(fetchMock.mock.callCount(), 1);
});
