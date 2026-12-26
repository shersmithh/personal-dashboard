import { aiFetch } from "./usage";
import { useState, useEffect, useRef, type Ref } from "react";
import { BrowserVoice } from "./upgrades";
import { GeminiVoice } from "./GeminiVoice";
import { owner, proposals, snapshot } from "./assistantData";
import { expenseCategory } from "./expense";
import { plan } from "./commands";
import type { Row } from "./model";

export function Assistant({
  records,
  kinds,
  today,
  currency,
  onDevice,
  initial,
  startVoice,
  apply,
  edit,
  go,
  pages,
}: {
  records: Row[];
  kinds: string[];
  today: string;
  currency: string;
  onDevice: (text: string) => void;
  initial: string;
  startVoice: Ref<() => void>;
  apply: (rows: Row[]) => Promise<void>;
  edit: (r: Row) => void;
  go: (s: string) => void;
  pages: string[];
}) {
  const [remember, persist] = useState(!!localStorage.asterSharing);
  const [history, updateHistory] = useState<
    { question: string; answer: string }[]
  >([]);
  const [text, type] = useState(initial),
    [shared, allow] = useState<string[]>(() =>
      (localStorage.asterSharing || "")
        .split("|")
        .filter((g: string) => kinds.some((k) => owner(k) === g)),
    ),
    [busy, wait] = useState(false),
    [message, report] = useState(""),
    [result, show] = useState<ReturnType<typeof proposals>>(),
    [version, model] = useState("");
  const seq = useRef(0);
  useEffect(
    () => () => {
      seq.current++;
    },
    [],
  );
  const groups = [...new Set(kinds.map(owner))];
  useEffect(() => {
    if (remember) localStorage.asterSharing = shared.join("|");
    else delete localStorage.asterSharing;
  }, [remember, shared]);
  const snap = snapshot(records, kinds, shared, today, currency, text);
  const local = plan(text, records, kinds, pages);
  function reset() {
    seq.current++;
    wait(false);
    report("");
    show(undefined);
    model("");
  }
  async function send(input: string) {
    reset();
    type(input);
    if (!input.trim()) return;
    const id = seq.current;
    wait(true);
    const { refs, context } = snapshot(
      records,
      kinds,
      shared,
      today,
      currency,
      input,
    );
    try {
      const request = (pass = "") =>
        aiFetch("/api/aster", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "assistant",
            text: input,
            context: { ...context, history },
            pass,
          }),
          signal: AbortSignal.timeout(30000),
        });
      let response = await request();
      if (id !== seq.current) return;
      if (response.status === 401) {
        const pass = prompt("Nexus AI password");
        if (!pass) return;
        response = await request(pass);
      }
      const data = await response.json();
      if (id !== seq.current) return;
      if (!response.ok) {
        report(data.error || "Try again later.");
        return;
      }
      model(data.modelVersion || "Gemma 4 31B");
      try {
        const parsed = proposals(
          data.output,
          refs,
          Object.keys(context.fields),
          today,
        );
        for (const draft of parsed.drafts) {
          if (draft.before || draft.after.kind !== "Expense") continue;
          draft.after.category = expenseCategory(
            draft.after,
            records,
            draft.after.body,
          );
          if (!draft.changes.includes("category"))
            draft.changes.push("category");
        }
        show(parsed);
        updateHistory((h) =>
          [
            ...h,
            {
              question: input.slice(0, 400),
              answer: parsed.answer.slice(0, 600),
            },
          ].slice(-3),
        );
      } catch {
        report(
          "I couldn’t verify that response. Try a simpler request. Nothing was saved.",
        );
      }
    } catch {
      if (id === seq.current)
        report("Cloud AI unavailable. Try again or use a local command.");
    } finally {
      if (id === seq.current) wait(false);
    }
  }
  return (
    <div className="unified">
      <GeminiVoice startRef={startVoice} append={(s) => void send(s)} />
      <BrowserVoice
        label="Browser dictation"
        append={(s) => {
          reset();
          type(s);
        }}
      />
      <details>
        <summary>
          Share records · {shared.length ? shared.join(", ") : "Off"}
        </summary>
        <p>
          Choose what Google can read. Changes clear conversation context.
          Calendar excludes tasks and bills. Attachments stay private. Up to 60
          relevant records are included, with 400 characters per field. Finance
          also shares expense totals for this month and last month.
        </p>
        <label className="line">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => persist(e.target.checked)}
          />
          Remember access on this device
        </label>
        <div className="shareOptions">
          {groups.map((g) => (
            <button
              key={g}
              aria-pressed={shared.includes(g)}
              onClick={() => {
                reset();
                updateHistory([]);
                allow(
                  shared.includes(g)
                    ? shared.filter((x) => x !== g)
                    : [...shared, g],
                );
              }}
            >
              {g}
            </button>
          ))}
        </div>
        <details>
          <summary>Preview shared data ({snap.refs.length} records)</summary>
          <pre>{JSON.stringify({ ...snap.context, history }, null, 2)}</pre>
        </details>
      </details>
      {!!history.length && (
        <details>
          <summary>Conversation · {history.length} recent turns</summary>
          {history.map((turn, i) => (
            <p key={i}>
              <b>{turn.question}</b>
              <br />
              {turn.answer}
            </p>
          ))}
          <button
            onClick={() => {
              updateHistory([]);
              type("");
              reset();
            }}
          >
            Forget conversation
          </button>
        </details>
      )}
      <textarea
        aria-label="Spoken command"
        placeholder="Ask a question or dictate with your keyboard mic…"
        rows={3}
        value={text}
        onChange={(e) => {
          reset();
          type(e.target.value);
        }}
      />
      <div className="line">
        <button
          className="primary"
          disabled={busy || !text.trim()}
          onClick={() => send(text)}
        >
          {busy ? "Thinking…" : "Send to Nexus"}
        </button>
        {text && (
          <button
            onClick={() => {
              reset();
              type("");
            }}
          >
            Clear
          </button>
        )}
      </div>
      <small>
        Gemini recording sends audio to Google and submits the transcript to
        Nexus. Follow-ups include the last three turns until you close this
        window. Changes require review.
      </small>
      <div role="status">
        {message || result?.answer}
        {version && <small>{version}</small>}
      </div>
      {result?.drafts.map(({ before, after, changes }, i) => (
        <section key={i}>
          <strong>
            {before ? "Update" : "Add"} {after.kind} ·{" "}
            {before?.title || after.title}
          </strong>
          {changes.map((k) => (
            <p key={k}>
              {k} · {before?.[k] && before[k] + " → "}
              {after[k]}
            </p>
          ))}
          <button onClick={() => edit(after)}>Edit separately</button>
        </section>
      ))}
      {!!result?.drafts.length && (
        <div className="line">
          <button
            className="primary"
            disabled={busy}
            onClick={async () => {
              if (
                !confirm(
                  "Save all " + result.drafts.length + " reviewed changes?",
                )
              )
                return;
              wait(true);
              try {
                await apply(result.drafts.map((d) => d.after));
              } finally {
                wait(false);
              }
            }}
          >
            Save reviewed changes ({result.drafts.length})
          </button>
          <button onClick={reset}>Discard</button>
        </div>
      )}
      {text.trim() &&
        !busy &&
        !result &&
        local.drafts.map((d, i) => (
          <button key={i} className="review" onClick={() => edit(d)}>
            Local draft · {d.kind} · {d.title} {d.amount} · Review
          </button>
        ))}
      <details>
        <summary>Optional on-device tools</summary>
        <button onClick={() => onDevice(text)}>On-device commands</button>
      </details>
      {local.page && !result && (
        <button onClick={() => go(local.page!)}>Open {local.page}</button>
      )}
    </div>
  );
}
