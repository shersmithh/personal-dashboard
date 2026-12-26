import { GeminiVoice } from "./GeminiVoice";
import { useState, useEffect, useRef, type ReactNode } from "react";
import Grid, { type Layout } from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import { GripHorizontal, Mic, Trash2 } from "lucide-react";
import { type Row, day, total, list, widgets } from "./model";
import { Chart } from "./components";

function readGrid(raw: string) {
  try {
    const cells = JSON.parse(raw);
    if (
      Array.isArray(cells) &&
      cells.every(
        (c) =>
          typeof c.i === "string" &&
          [c.x, c.y, c.h, c.w].every(
            (n) => Number.isInteger(n) && n >= 0 && n < 500,
          ) &&
          c.w >= 4 &&
          c.w <= 12 &&
          c.h >= 5,
      )
    )
      return cells as Layout[];
  } catch {
    return [];
  }
  return [];
}
// Reflow manually sized tiles in reading order after a keyboard or menu edit.
export function reflow(prefs: Row, key: string, value: string): Row {
  const cells = readGrid(prefs.grid);
  if (!cells.length || !["layout", "wide"].includes(key)) return {};
  const wide = list(key === "wide" ? value : prefs.wide);
  let x = 0,
    y = 0,
    height = 0;
  const result = list(key === "layout" ? value : prefs.layout).map((i) => {
    const previous = cells.find((c) => c.i === i);
    const w = wide.includes(i)
      ? 12
      : previous && previous.w !== 12
        ? previous.w
        : 6;
    const h = previous?.h ?? 10;
    if (x + w > 12) {
      x = 0;
      y += height;
      height = 0;
    }
    const cell = { i, x, y, w, h };
    height = Math.max(height, h);
    x += w;
    return cell;
  });
  return { grid: JSON.stringify(result) };
}
export function Dashboard({
  prefs,
  save,
  items,
}: {
  prefs: Row;
  save: (prefs: Row) => void;
  items: { name: string; node: ReactNode }[];
}) {
  const [editing, edit] = useState(false),
    [width, size] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      size(entry.contentRect.width),
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  const saved = readGrid(prefs.grid);
  const cells = items.map(({ name }, i) => {
    const previous = saved.find((c) => c.i === name);
    return {
      i: name,
      x: previous?.x ?? (i % 2) * 6,
      y: previous?.y ?? (saved.length ? 200 + i : Math.floor(i / 2) * 10),
      w: list(prefs.wide).includes(name) ? 12 : (previous?.w ?? 6),
      h: previous?.h ?? 10,
      minW: 4,
      minH: 5,
    };
  });
  function commit(next: Layout[]) {
    const ordered = [...next].sort((a, b) => a.y - b.y || a.x - b.x);
    save({
      ...prefs,
      grid: JSON.stringify(
        ordered.map(({ i, x, y, w, h }) => ({ i, x, y, w, h })),
      ),
      wide: ordered
        .filter((c) => c.w === 12)
        .map((c) => c.i)
        .join("|"),
      layout: [
        ...ordered.map((c) => c.i),
        ...list(prefs.layout ?? widgets.join("|")).filter(
          (n) => !ordered.some((c) => c.i === n),
        ),
      ].join("|"),
    });
  }
  const presets = Object.keys(prefs).filter((k) => k.startsWith("preset:"));
  return (
    <div ref={ref} className="dashboard">
      <div className="gridTools">
        <button onClick={() => edit(!editing)}>
          <GripHorizontal />
          {editing ? "Done" : "Edit layout"}
        </button>
        {editing && (
          <>
            <button
              onClick={() => {
                const label = prompt("Save layout as")?.trim();
                if (!label || label.length > 50) return;
                const key = "preset:" + label;
                if (!prefs[key] || confirm("Replace this preset?"))
                  save({
                    ...prefs,
                    [key]: JSON.stringify({
                      layout: prefs.layout ?? widgets.join("|"),
                      wide: prefs.wide || "",
                      grid: prefs.grid || "",
                    }),
                  });
              }}
            >
              Save preset
            </button>
            <button onClick={() => save({ ...prefs, grid: "", wide: "" })}>
              Auto size
            </button>
            {width < 720 ? (
              <small>Use Customize to reorder on narrow screens.</small>
            ) : (
              <small>
                Drag the grip to move or the bottom corner to resize.
              </small>
            )}
          </>
        )}
        {presets.map((key) => (
          <span key={key}>
            <button
              onClick={() => {
                try {
                  const { layout, wide, grid } = JSON.parse(prefs[key]);
                  if ([layout, wide, grid].every((x) => typeof x === "string"))
                    save({ ...prefs, layout, wide, grid });
                } catch {
                  alert("Invalid preset");
                }
              }}
            >
              {key.slice(7)}
            </button>
            {editing && (
              <button
                aria-label="Delete preset"
                onClick={() => {
                  if (confirm("Delete preset?")) {
                    const copy = { ...prefs };
                    delete copy[key];
                    save(copy);
                  }
                }}
              >
                <Trash2 />
              </button>
            )}
          </span>
        ))}
      </div>
      {width >= 720 && (editing || saved.length) ? (
        <Grid
          width={width}
          cols={12}
          rowHeight={19}
          margin={[16, 16]}
          containerPadding={[0, 0]}
          layout={cells}
          draggableHandle=".handle"
          isDraggable={editing}
          isResizable={editing}
          onDragStop={commit}
          onResizeStop={commit}
        >
          {items.map(({ name, node }) => (
            <div key={name} className="tile">
              {editing && (
                <div className="handle">
                  <GripHorizontal />
                  {name}
                </div>
              )}
              {node}
            </div>
          ))}
        </Grid>
      ) : (
        <div className="columns">{items.map((i) => i.node)}</div>
      )}
    </div>
  );
}

export function FinanceLab({
  records,
  money,
  edit,
  create,
}: {
  records: Row[];
  money: (n: number) => string;
  edit: (r: Row) => void;
  create: (k: string) => void;
}) {
  const [range, period] = useState(90),
    [cat, choose] = useState(""),
    [months, horizon] = useState(6);
  const recent = records.filter(
    (r) => r.date >= day(1 - range) && r.date <= day(),
  );
  const expenses = recent.filter((r) => r.kind === "Expense"),
    spent = total(expenses);
  const categories = Array.from(
    new Set(expenses.map((r) => r.category || "Other")),
  )
    .map((name) => ({
      name,
      rows: expenses.filter((r) => (r.category || "Other") === name),
    }))
    .sort((a, b) => total(b.rows) - total(a.rows));
  const surplus =
    ((total(recent.filter((r) => r.kind === "Income")) - spent) * 30) / range;
  const recurring = expenses
    .filter(
      (r, i) =>
        expenses.findIndex(
          (x) => x.title === r.title && x.amount === r.amount,
        ) === i &&
        !records.some((x) => x.kind === "Subscription" && x.title === r.title),
    )
    .filter((r) => {
      const bills = expenses
        .filter((x) => x.title === r.title && x.amount === r.amount)
        .map((x) => Date.parse(x.date))
        .sort((a, b) => a - b);
      return bills.some(
        (t, i) =>
          i >= 2 &&
          [i, i - 1].every((j) => {
            const gap = (bills[j] - bills[j - 1]) / 86400000;
            return gap >= 27 && gap <= 33;
          }),
      );
    });
  const investments = records.filter((r) => r.kind === "Investment"),
    savings = records.filter((r) => r.kind === "Saving");
  const series = Array.from({ length: months + 1 }, (_, i) => i);
  return (
    <div className="columns lab">
      <article>
        <header>
          <h3>Spending breakdown</h3>
          <select
            aria-label="Lookback"
            value={range}
            onChange={(e) => {
              period(+e.target.value);
              choose("");
            }}
          >
            {[30, 60, 90, 180, 365].map((n) => (
              <option key={n} value={n}>
                {n} days
              </option>
            ))}
          </select>
        </header>
        <h2>{money(spent)}</h2>
        {!expenses.length && (
          <button onClick={() => create("Expense")}>Add expense</button>
        )}
        {categories.map(({ name, rows }) => (
          <div key={name}>
            <button
              className="breakdown"
              aria-expanded={cat === name}
              onClick={() => choose(cat === name ? "" : name)}
            >
              <span>{name}</span>
              <progress max={spent || 1} value={total(rows)} />
              {money(total(rows))}
            </button>
            {cat === name && (
              <div className="drill">
                {rows.map((r) => (
                  <button key={r.id} onClick={() => edit(r)}>
                    {r.date} · {r.title} · {money(+r.amount)}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </article>
      <article>
        <header>
          <h3>Cash flow forecast</h3>
          <select
            aria-label="Forecast horizon"
            value={months}
            onChange={(e) => horizon(+e.target.value)}
          >
            {[3, 6, 12, 24].map((n) => (
              <option value={n} key={n}>
                {n} months
              </option>
            ))}
          </select>
        </header>
        {recent.some((r) => ["Income", "Expense"].includes(r.kind)) ? (
          <>
            <h2>{money(surplus * months)}</h2>
            <Chart
              labels={series.map((i) => (i ? "Month " + i : "Today"))}
              values={series.map((i) => Math.round(i * surplus * 100) / 100)}
            />
            <small>
              Projected change using {money(surplus)} net per 30 days from the
              last {range} days. Assumes unchanged income and spending.
            </small>
          </>
        ) : (
          <p>Log income or spending to forecast cash flow.</p>
        )}
      </article>
      <article>
        <h3>Recurring payments</h3>
        <p>Possible subscriptions · 3 matching monthly charges</p>
        {!recurring.length && <small>No matches in this period.</small>}
        {recurring.map((r) => (
          <button
            key={r.id}
            onClick={() =>
              edit({
                title: r.title,
                date: day(),
                kind: "Subscription",
                repeat: "Monthly",
                amount: r.amount,
              })
            }
          >
            Review {r.title} · {money(+r.amount)}
          </button>
        ))}
        {records
          .filter((r) => r.kind === "Subscription")
          .map((r) => (
            <button key={r.id} onClick={() => edit(r)}>
              {r.title} · {money(+r.amount)} · {r.repeat}
            </button>
          ))}
      </article>
      <article>
        <h3>Investments · {money(total(investments))}</h3>
        {investments.map((r) => (
          <button key={r.id} onClick={() => edit(r)}>
            {r.title} · {money(+r.amount)} ·{" "}
            {+r.cost > 0
              ? money(+r.amount - +r.cost) +
                " (" +
                ((+r.amount / +r.cost - 1) * 100).toFixed(1) +
                "%)"
              : "Add cost basis"}
          </button>
        ))}
        <button onClick={() => create("Investment")}>+ Investment</button>
        <h3>Savings projections</h3>
        {savings.map((r) => {
          const remaining = +r.target - +r.amount;
          return (
            <button key={r.id} onClick={() => edit(r)}>
              {r.title} ·{" "}
              {!+r.target
                ? "Set target"
                : remaining <= 0
                  ? "Reached"
                  : +r.contribution > 0
                    ? Math.ceil(remaining / +r.contribution) +
                      " months at " +
                      money(+r.contribution) +
                      "/mo"
                    : "Set monthly contribution"}
            </button>
          );
        })}
        <button onClick={() => create("Saving")}>+ Savings goal</button>
      </article>
    </div>
  );
}

type Speech = {
  lang: string;
  start: () => void;
  abort: () => void;
  onresult: (e: { results: { transcript: string }[][] }) => void;
  onend: () => void;
  onerror: (event: { error: string }) => void;
};
export function Voice({ append }: { append: (s: string) => void }) {
  if (import.meta.env.VITE_DEVICE_ONLY === "true")
    return <GeminiVoice append={append} />;
  return <BrowserVoice append={append} />;
}
export function BrowserVoice({
  append,
  label = "Dictate",
}: {
  append: (s: string) => void;
  label?: string;
}) {
  const [error, report] = useState("");
  const [listening, set] = useState(false),
    ref = useRef<Speech | null>(null);
  useEffect(() => () => ref.current?.abort(), []);
  const browser = window as Window & {
    SpeechRecognition?: new () => Speech;
    webkitSpeechRecognition?: new () => Speech;
  };
  const Engine = browser.SpeechRecognition || browser.webkitSpeechRecognition;
  if (!Engine)
    return (
      <small>
        Use the microphone on your keyboard to dictate in the text box.
      </small>
    );
  return (
    <div>
      <button
        type="button"
        onClick={() => {
          report("");
          if (listening) {
            ref.current?.abort();
            set(false);
            return;
          }
          if (
            !confirm(
              "Use your microphone? Your browser may send audio to its speech service. Review the transcript before sending.",
            )
          )
            return;
          const speech = new Engine();
          ref.current = speech;
          speech.lang = "en-US";
          speech.onresult = (e) => append(e.results[0][0].transcript);
          speech.onend = () => set(false);
          speech.onerror = (event: { error: string }) => {
            if (event.error === "aborted") return;
            set(false);
            report(
              "Browser dictation failed. Check microphone access or use your keyboard mic.",
            );
          };
          try {
            speech.start();
            set(true);
          } catch {
            report("Use the microphone on your keyboard instead.");
          }
        }}
      >
        <Mic />
        {listening ? "Cancel dictation" : label}
      </button>
      {error && <small role="status">{error}</small>}
    </div>
  );
}
