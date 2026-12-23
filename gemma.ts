import type { MLCEngineInterface } from "@mlc-ai/web-llm";
let engine: MLCEngineInterface | undefined;
let pending: Promise<MLCEngineInterface> | undefined;
export async function loadGemma(report: (status: string) => void) {
  if (engine) return engine;
  const gpu = (
    navigator as Navigator & {
      gpu?: { requestAdapter(): Promise<{ features: Set<string> } | null> };
    }
  ).gpu;
  const adapter = await gpu?.requestAdapter();
  if (!adapter?.features.has("shader-f16"))
    throw Error(
      "Gemma requires WebGPU with 16-bit shaders. Try Safari directly or a supported desktop browser.",
    );
  const { CreateMLCEngine } = await import("@mlc-ai/web-llm");
  pending ??= CreateMLCEngine("gemma3-1b-it-q4f16_1-MLC", {
    initProgressCallback: (info) => report(info.text),
  });
  try {
    engine = await pending;
    return engine;
  } finally {
    pending = undefined;
  }
}
export function parseCommands(raw: string): string[] {
  const decoded = JSON.parse(raw);
  if (
    !Array.isArray(decoded.commands) ||
    decoded.commands.length < 1 ||
    decoded.commands.length > 8 ||
    !decoded.commands.every(
      (s: unknown) => typeof s === "string" && s.trim() && s.length < 500,
    )
  )
    throw Error("Please repeat the request in shorter phrases.");
  return decoded.commands;
}
export async function interpret(
  text: string,
  page: string,
  kinds: string[],
  report: (s: string) => void,
) {
  const model = await loadGemma(report);
  report("Interpreting on this device…");
  const schema = {
    type: "object",
    properties: { commands: { type: "array", items: { type: "string" } } },
    required: ["commands"],
  };
  const prompt = [
    "Translate the request into individual Aster commands. Return JSON with a commands array. Preserve every name, number, and relative date. Use digits. Never invent a change. Return an empty array if unclear.",
    "Current page: " + page + ". Record types: " + kinds.join(", "),
    "Use exactly these formats: Open PAGE, Add TYPE TITLE, Add expense AMOUNT on TITLE, Change TITLE FIELD to VALUE, Move TITLE to DATE, Complete TASKTITLE, Log workout TITLE NUMBER minutes, Log NUMBER steps. Use one command per action.",
    'Example: I paid 20 dollars for lunch and need to call Ana tomorrow => {"commands":["I spent $20 on lunch","Add task call Ana tomorrow"]}',
    'Example: I ran 40 minutes and have a dentist appointment Friday at 2 pm => {"commands":["Log workout running 40 minutes","Add appointment dentist Friday at 2 pm"]}',
    "Request: " + text.slice(0, 1200),
  ].join("\n");
  const response = await model.chat.completions.create({
    messages: [{ role: "user", content: prompt }],
    temperature: 0,
    max_tokens: 400,
    response_format: { type: "json_object", schema: JSON.stringify(schema) },
  });
  return parseCommands(response.choices[0].message.content || "");
}
