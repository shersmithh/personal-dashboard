import { createHash, timingSafeEqual } from "node:crypto";
const digest = (s) => createHash("sha256").update(s).digest();
const base = "https://generativelanguage.googleapis.com/v1beta/models";
// Best-effort ceilings per warm function instance, shared across clients.
let recent = [];
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const fail = (n, error) => res.status(n).json({ error });
  if (req.method !== "POST") return fail(405, "POST required.");
  if (req.headers["content-type"]?.split(";")[0] !== "application/json")
    return fail(415, "JSON required.");
  const key = process.env.GOOGLE_AI_API_KEY?.trim(),
    password = process.env.ASTER_AI_PASSWORD;
  if (!key)
    return fail(
      503,
      "Set GOOGLE_AI_API_KEY in Vercel Production and redeploy.",
    );
  if (password && (password.trim().length < 16 || password === key))
    return fail(
      503,
      "Set a separate ASTER_AI_PASSWORD (16+ characters) in Vercel Production and redeploy.",
    );
  const { pass, text, mode } = req.body || {};
  if (
    password &&
    (typeof pass !== "string" ||
      !timingSafeEqual(digest(pass), digest(password)))
  )
    return fail(401, "Incorrect Aster AI password.");
  if (
    typeof text !== "string" ||
    !text.trim() ||
    text.length > 1200 ||
    !["ask", "commands"].includes(mode)
  )
    return fail(400, "Enter up to 1,200 characters.");
  const now = Date.now();
  recent = recent.filter((time) => now - time < 3600000);
  if (
    recent.length >= 40 ||
    recent.filter((time) => now - time < 60000).length >= 5
  )
    return fail(429, "Aster AI usage limit reached. Try again later.");
  recent.push(now);
  const prompt =
    mode === "ask"
      ? "You are Aster. Answer concisely. You cannot access records or take actions. For updates suggest Review as command."
      : `Translate only explicit requests into Aster commands. Return only JSON {"commands":["..."]}, one command per action, maximum 8. Preserve titles, amounts, times and relative dates. Use digits. If unclear return {"commands":[]}. Formats: Open PAGE, Add TYPE TITLE, I spent $AMOUNT on TITLE, Change TITLE FIELD to VALUE, Move TITLE to DATE, Complete TASKTITLE, Log workout TITLE NUMBER minutes, Log NUMBER steps. Example: {"commands":["I spent $20 on lunch","Add task call Ana tomorrow","Add appointment dentist Friday at 2 pm"]}`;
  const headers = { "x-goog-api-key": key, "Content-Type": "application/json" };
  const signal = AbortSignal.timeout(25000);
  const upstream = (n) =>
    fail(
      n === 429 ? 429 : 502,
      n === 429
        ? "Google quota reached. Try later."
        : n === 400 || n === 403
          ? "Google rejected the request. Check your key and model access."
          : "Google AI is unavailable. Try again.",
    );
  try {
    const list = await fetch(base + "?pageSize=1000", { headers, signal });
    if (!list.ok) return upstream(list.status);
    const models = (await list.json()).models || [];
    const model =
      models.find(
        (m) =>
          m.name === "models/gemma-3-27b-it" &&
          m.supportedGenerationMethods?.includes("generateContent"),
      ) ||
      models.find(
        (m) =>
          /^models\/gemma-[a-z0-9.-]+-it$/.test(m.name) &&
          m.supportedGenerationMethods?.includes("generateContent"),
      );
    if (!model)
      return fail(
        502,
        "Google lists no supported Gemma model for this project.",
      );
    const reply = await fetch(
      base + "/" + model.name.slice(7) + ":generateContent",
      {
        method: "POST",
        headers,
        signal,
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: prompt + "\nUser request: " + text }],
            },
          ],
          generationConfig: { temperature: 0, maxOutputTokens: 700 },
        }),
      },
    );
    if (!reply.ok) return upstream(reply.status);
    const output = (await reply.json()).candidates?.[0]?.content?.parts
      ?.filter((p) => !p.thought)
      .map((p) => p.text)
      .join("")
      .trim();
    if (!output) return upstream(502);
    return res.status(200).json({ output });
  } catch {
    return upstream(502);
  }
}
