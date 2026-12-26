import { aiFetch } from "./usage";
import { useState, useRef, useEffect } from "react";
import { parseCommands } from "./gemma";
let sessionPassword = "";
export function CloudGemma({
  text,
  review,
}: {
  text: string;
  review?: (commands: string[]) => void;
}) {
  const [pass, setPass] = useState(sessionPassword),
    [version, setVersion] = useState(""),
    [reply, setReply] = useState(""),
    [busy, setBusy] = useState(false);
  const [locked, lock] = useState(!!sessionPassword);
  const seq = useRef(0);
  useEffect(() => {
    setVersion("");
    setReply("");
    setBusy(false);
    return () => {
      seq.current++;
    };
  }, [text]);
  if (import.meta.env.VITE_DEVICE_ONLY !== "true") return null;
  async function run() {
    const id = ++seq.current;
    setBusy(true);
    setVersion("");
    setReply("");
    review?.([]);
    try {
      const res = await aiFetch("/api/aster", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, pass, mode: review ? "commands" : "ask" }),
        signal: AbortSignal.timeout(30000),
      });
      const data = await res.json();
      if (id !== seq.current) return;
      if (!res.ok) {
        if (res.status === 401) lock(true);
        setReply(data.error || "Cloud request failed.");
        return;
      }
      sessionPassword = pass;
      setVersion(data.modelVersion || "");
      if (review) {
        try {
          review(
            parseCommands(
              data.output.replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi, ""),
            ),
          );
          setReply("Review Gemma’s suggestions below before saving.");
        } catch {
          setReply("No clear commands returned. Try a shorter request.");
        }
      } else setReply(data.output);
    } catch {
      if (id === seq.current)
        setReply(
          "Cloud AI is unreachable. Check your connection and deployment.",
        );
    } finally {
      if (id === seq.current) setBusy(false);
    }
  }
  return (
    <details className="cloudGemma">
      <summary>Gemma online · Gemma 4 31B</summary>
      <p>
        Only the text you submit goes to Google through Vercel. Your saved
        records are stored separately.
      </p>
      {locked && (
        <input
          aria-label="Nexus AI password"
          placeholder="Nexus AI password"
          type="password"
          autoComplete="off"
          value={pass}
          disabled={busy}
          onChange={(e) => setPass(e.target.value)}
        />
      )}
      <button
        className="primary"
        disabled={(locked && !pass) || !text.trim() || busy}
        onClick={run}
      >
        {busy
          ? "Thinking…"
          : review
            ? "Interpret with cloud Gemma"
            : "Ask cloud Gemma"}
      </button>
      {pass && (
        <button
          disabled={busy}
          onClick={() => {
            sessionPassword = "";
            setPass("");
            setVersion("");
            setReply("");
          }}
        >
          Forget password
        </button>
      )}
      <p
        role="status"
        style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
      >
        {reply}
        {version && <small>Google model · {version}</small>}
      </p>
    </details>
  );
}
