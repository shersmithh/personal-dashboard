import { CloudGemma } from "./CloudGemma";
import { useState, useRef, useEffect } from "react";
import { Sparkles } from "lucide-react";
import { loadGemma, interpret } from "./gemma";
import { Voice } from "./upgrades";
import { plan } from "./commands";
import { type Row, fields, units } from "./model";
export function GemmaPanel({
  text,
  setText,
  page,
  kinds,
  pages,
  records,
  go,
  edit,
  apply,
}: {
  text: string;
  setText: (s: string) => void;
  page: string;
  kinds: string[];
  pages: string[];
  records: Row[];
  go: (s: string) => void;
  edit: (r: Row) => void;
  apply: (r: Row[]) => Promise<void>;
}) {
  const [enabled, enable] = useState(localStorage.asterGemma === "yes");
  const [status, report] = useState(""),
    [busy, wait] = useState(false),
    [commands, show] = useState<string[]>([]);
  const sequence = useRef(0);
  useEffect(
    () => () => {
      sequence.current++;
    },
    [],
  );
  const original = useRef(text);
  useEffect(() => {
    if (text !== original.current) {
      sequence.current++;
      show([]);
      report("");
      wait(false);
      original.current = text;
    }
  }, [text]);
  async function run(input: string) {
    if (input) original.current = input;
    const token = ++sequence.current;
    show([]);
    wait(true);
    report("Checking Gemma…");
    const update = (s: string) => {
      if (sequence.current === token) report(s);
    };
    try {
      if (input.trim()) {
        const output = await interpret(input, page, kinds, update);
        if (sequence.current === token) show(output);
        update("Gemma · review before saving");
      } else {
        await loadGemma(update);
        if (sequence.current === token) {
          localStorage.asterGemma = "yes";
          enable(true);
          report("Gemma loaded on this device");
        }
      }
    } catch (error) {
      update(
        error instanceof Error && error.message.startsWith("Gemma requires")
          ? error.message
          : "Gemma could not finish. Check connectivity and device memory, or try a shorter request.",
      );
    } finally {
      if (sequence.current === token) wait(false);
    }
  }
  const results = commands.map((c) => plan(c, records, kinds, pages));
  const drafts = results.flatMap((r) => r.drafts);
  const ids = drafts.map((d) => d.id).filter(Boolean);
  const valid =
    results.length > 0 &&
    results.every((r) => r.drafts.length === 1) &&
    new Set(ids).size === ids.length &&
    drafts.every(
      (d) =>
        d.kind !== "Rule" &&
        d.title.trim() &&
        (!(fields[d.kind]?.includes("amount") || units[d.kind]) ||
          d.kind === "Workout" ||
          (d.amount && Number.isFinite(+d.amount))),
    );
  return (
    <>
      <div className="tools">
        <Voice
          append={(s) => {
            setText(s);
            if (enabled) void run(s);
          }}
        />
        <button
          aria-pressed={enabled}
          disabled={busy}
          onClick={() => {
            if (enabled) {
              localStorage.removeItem("asterGemma");
              enable(false);
              report("");
              show([]);
            } else if (
              confirm(
                "Load Gemma 3 1B on this device? Allow about 1 GB for model files from Hugging Face and GitHub. Your browser may use a separate service for dictation.",
              )
            )
              void run("");
          }}
        >
          <Sparkles />
          {enabled ? "Gemma on" : "Enable Gemma"}
        </button>
      </div>
      <textarea
        aria-label="Spoken command"
        placeholder="Speak or use your keyboard microphone…"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          show([]);
          report("");
          sequence.current++;
          wait(false);
        }}
      />
      {!busy && <CloudGemma text={text} review={show} />}
      {enabled && text.trim() && (
        <button className="primary" disabled={busy} onClick={() => run(text)}>
          Interpret with Gemma
        </button>
      )}
      <p role="status">{status}</p>
      {results.map((r, i) => (
        <div key={i}>
          <strong>{commands[i]}</strong>
          {r.page ? (
            <button onClick={() => go(r.page!)}>Open {r.page}</button>
          ) : (
            <p>{r.message}</p>
          )}
          {r.drafts.map((d) => {
            const old = records.find((x) => x.id === d.id);
            return (
              <button
                className="review"
                key={d.id || "new"}
                onClick={() => edit(d)}
              >
                <strong>
                  {d.kind} · {d.title}
                </strong>
                {old && (
                  <small>
                    Existing · {old.title} · {old.date} {old.time} {old.amount}
                  </small>
                )}
                <small>
                  {Object.entries(d)
                    .filter(
                      ([k, v]) =>
                        !["id", "file", "kind", "title"].includes(k) &&
                        old?.[k] !== v,
                    )
                    .map(
                      ([k, v]) =>
                        k + " " + (old?.[k] ? old[k] + " → " : "") + v,
                    )
                    .join(" · ")}
                </small>
                Edit individually
              </button>
            );
          })}
        </div>
      ))}
      {valid && (
        <button
          className="primary"
          disabled={busy}
          onClick={async () => {
            if (
              confirm(
                "Save all " +
                  drafts.length +
                  " reviewed changes, including any financial entries?",
              )
            ) {
              wait(true);
              try {
                await apply(drafts);
              } finally {
                wait(false);
              }
            }
          }}
        >
          Save reviewed changes ({drafts.length})
        </button>
      )}
    </>
  );
}
