import { day } from "./model";
type Stats = {
  date: string;
  calls: number;
  tokens: number;
  reported: number;
  errors: number;
  models: Record<string, string>;
  lastError?: string;
};
export function stats(): Stats {
  try {
    const old = JSON.parse(localStorage.asterUsage);
    if (old.date === day()) return old;
  } catch {
    /* first use */
  }
  return {
    date: day(),
    calls: 0,
    tokens: 0,
    reported: 0,
    errors: 0,
    models: {},
  };
}
export async function aiFetch(url: string, init: RequestInit) {
  const mode = JSON.parse(String(init.body)).mode;
  let ok = false,
    tokens: number | undefined;
  try {
    const res = await fetch(url, init);
    const data = await res.clone().json();
    ok = res.ok;
    tokens = data.tokens;
    return res;
  } finally {
    try {
      const s = stats();
      s.calls++;
      const model =
        mode === "transcribe" ? "Gemini Transcribe 1" : "Gemma 4 31B";
      s.models[model] =
        (ok ? "Responded" : "Error") + " · " + new Date().toLocaleTimeString();
      if (typeof tokens === "number") {
        s.reported++;
        s.tokens += tokens;
      }
      if (!ok) {
        s.errors++;
        s.lastError = model + " · " + new Date().toLocaleTimeString();
      }
      localStorage.asterUsage = JSON.stringify(s);
    } catch {
      /* telemetry must not interrupt the request */
    }
  }
}
