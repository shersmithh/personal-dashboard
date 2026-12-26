import { useEffect, useState } from "react";
import { type Row, day, at, occurs, total } from "./model";
import { stats, aiFetch } from "./usage";
type Props = {
  records: Row[];
  today: string;
  money: (n: number) => string;
  edit: (r: Row) => void;
};
export function charges(records: Row[], start: string, count: number) {
  const bills = records.filter((r) =>
    ["Subscription", "Bill"].includes(r.kind),
  );
  return Array.from({ length: count }, (_, i) => day(i, at(start))).flatMap(
    (date) =>
      bills
        .filter(
          (r) =>
            occurs(r, date) &&
            !records.some(
              (e) =>
                e.kind === "Expense" &&
                e.date === date &&
                (e.sourceBill === r.id ||
                  (!e.sourceBill &&
                    e.title === r.title &&
                    e.amount === r.amount)),
            ),
        )
        .map((r) => ({ r, date })),
  );
}
export function Briefing({
  records,
  today,
  money,
  edit,
  tasks,
  schedule,
}: { tasks: Row[]; schedule: Row[] } & Props) {
  const due = charges(records, today, 7);
  const spent = total(
    records.filter((r) => r.kind === "Expense" && r.date === today),
  );
  const events = schedule.filter(
    (r) => !["Task", "Subscription", "Bill"].includes(r.kind),
  );
  return (
    <details className="brief">
      <summary>
        Daily briefing{" "}
        <small>
          {tasks.length} open · {events.length} scheduled · {money(spent)} spent
        </small>
      </summary>
      <p>
        Today · {tasks.filter((r) => r.date && r.date < today).length} overdue
      </p>
      {[...tasks.slice(0, 4), ...events].map((r) => (
        <button key={r.id} onClick={() => edit(r)}>
          {r.time || r.priority || r.kind} · {r.title}
        </button>
      ))}
      {!events.length && !tasks.length && (
        <small>Your schedule is clear.</small>
      )}
      <p>
        Next 7 days · {money(total(due.map((d) => d.r)))} in unlogged charges
      </p>
      {due.map(({ r, date }) => (
        <button key={date + r.id} onClick={() => edit(r)}>
          {date.slice(5)} · {r.title} · {money(+r.amount)}
        </button>
      ))}
    </details>
  );
}
export function Outlook({ records, today, money, edit }: Props) {
  const date = at(today),
    elapsed = date.getDate(),
    days = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const start = today.slice(0, 8) + "01";
  const month = records.filter((r) => r.date >= start && r.date <= today);
  const expenses = month.filter((r) => r.kind === "Expense");
  const budget = total(
    records.filter(
      (r) => r.kind === "Budget" && r.date?.slice(0, 7) === today.slice(0, 7),
    ),
  );
  const due = charges(records, start, days);
  const recurring = records.filter(
    (r) => r.kind === "Subscription" && r.repeat && r.repeat !== "Once",
  );
  const monthly = recurring.reduce(
    (sum, r) =>
      sum +
      Number(r.amount || 0) *
        (
          {
            Daily: 365 / 12,
            Weekly: 52 / 12,
            Monthly: 1,
            Yearly: 1 / 12,
          } as Record<string, number>
        )[r.repeat],
    0,
  );
  const forecast =
    total(expenses) +
    total(
      records.filter(
        (r) =>
          r.kind === "Expense" &&
          r.date > today &&
          r.date.slice(0, 7) === today.slice(0, 7),
      ),
    ) +
    (total(expenses.filter((r) => !r.sourceBill)) * (days - elapsed)) /
      elapsed +
    total(due.map((d) => d.r));
  return (
    <article className="outlook">
      <h3>Month-end forecast</h3>
      <h2>{money(forecast)}</h2>
      <small>
        {money(total(expenses))} spent ·{" "}
        {budget
          ? money(Math.abs(budget - forecast)) +
            (budget >= forecast ? " under budget" : " over budget")
          : "Add a monthly budget to compare"}
      </small>
      {budget > 0 && <progress max={budget} value={forecast} />}
      <details className="estimateInfo">
        <summary>How the forecast works</summary>
        <p>
          Estimated from daily spending plus unlogged bills and subscriptions.
          Log recurring charges here to keep them out of the daily average.
        </p>
      </details>
      {recurring.length > 0 && (
        <p>
          {recurring.length} subscriptions · {money(monthly)} per month on
          average
        </p>
      )}
      <details open={!!due.length}>
        <summary>
          {due.length} charges left this month ·{" "}
          {money(total(due.map((d) => d.r)))}
        </summary>
        {due.map(({ r, date }) => (
          <div className="line" key={date + r.id}>
            <button className="grow" onClick={() => edit(r)}>
              {date.slice(-2)} · {r.title} · {money(+r.amount)}
            </button>
            <button
              onClick={() =>
                edit({
                  kind: "Expense",
                  date,
                  title: r.title,
                  amount: r.amount,
                  category: r.category || "Other",
                  sourceBill: r.id,
                })
              }
            >
              Log expense
            </button>
          </div>
        ))}
      </details>
    </article>
  );
}
export function Receipt({
  edit,
  currency,
}: {
  edit: Props["edit"];
  currency: string;
}) {
  const [status, set] = useState(""),
    [busy, wait] = useState(false);
  async function scan(file: File) {
    wait(true);
    set("Reading receipt…");
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = image.width * scale;
      canvas.height = image.height * scale;
      canvas
        .getContext("2d")!
        .drawImage(image, 0, 0, canvas.width, canvas.height);
      const photo = canvas.toDataURL("image/jpeg", 0.82).split(",")[1];
      if (!photo || photo.length > 3000000) throw Error();
      const request = (pass = "") =>
        aiFetch("/api/aster", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "receipt", photo, pass }),
          signal: AbortSignal.timeout(30000),
        });
      let response = await request();
      if (response.status === 401) {
        const pass = prompt("Nexus AI password");
        if (!pass) {
          set("");
          return;
        }
        response = await request(pass);
      }
      const data = await response.json();
      if (!response.ok) {
        set(data.error);
        return;
      }
      const r = JSON.parse(
        data.output.trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi, ""),
      );
      if (
        typeof r.title !== "string" ||
        !r.title.trim() ||
        !/^\d+(\.\d{1,3})?$/.test(String(r.amount)) ||
        !Number.isFinite(+r.amount) ||
        +r.amount <= 0
      )
        throw Error();
      if (r.currency && r.currency !== currency) {
        set(
          "Receipt currency differs from " +
            currency +
            ". Enter the converted amount manually.",
        );
        return;
      }
      set("");
      edit({
        kind: "Expense",
        title: r.title.slice(0, 150),
        amount: String(r.amount),
        date:
          typeof r.date === "string" && day(0, at(r.date)) === r.date
            ? r.date
            : day(),
        category: typeof r.category === "string" ? r.category : "Other",
        body: "Scanned receipt · Verify date, currency and total before saving.",
      });
    } catch {
      set("Couldn’t read the receipt. Try a clear photo or enter it manually.");
    } finally {
      wait(false);
      URL.revokeObjectURL(url);
    }
  }
  return (
    <details className="brief" open={location.pathname === "/receipt.html"}>
      <summary>Scan receipt</summary>
      <p>
        Send a receipt photo to Google through Vercel. Review the expense before
        saving. Missing dates default to today.
      </p>
      <input
        aria-label="Receipt photo"
        type="file"
        accept="image/*"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void scan(file);
          e.target.value = "";
        }}
      />
      <p role="status">{status}</p>
    </details>
  );
}
export function Status() {
  const [space, set] = useState("Checking…"),
    [online, connect] = useState(navigator.onLine);
  useEffect(() => {
    navigator.storage
      ?.estimate?.()
      .then(({ usage, quota }) =>
        set(
          ((usage || 0) / 1048576).toFixed(1) +
            " MB used of " +
            Math.round((quota || 0) / 1048576) +
            " MB browser quota",
        ),
      )
      .catch(() => set("Storage estimate unavailable"));
    const update = () => connect(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  const s = stats();
  return (
    <article>
      <h3>AI usage & system status</h3>
      <p>
        {online ? "Online" : "Offline"} ·{" "}
        {navigator.serviceWorker?.controller
          ? "Offline cache active"
          : "Cache not confirmed"}
      </p>
      <p>
        Today · {s.calls} requests · {s.errors} errors
      </p>
      <p>
        {s.tokens.toLocaleString()} reported tokens across {s.reported}{" "}
        responses
      </p>
      {["Gemma 4 31B", "Gemini Transcribe 1"].map((m) => (
        <p key={m}>
          {m} · {s.models[m] || "Untested today"}
        </p>
      ))}
      {s.lastError && <p>Last error · {s.lastError}</p>}
      <small>This device only. Google’s quota and billing may differ.</small>
      <p>{space}</p>
      <p>
        Last backup export requested ·{" "}
        {localStorage.asterExport || "None recorded"}
      </p>
    </article>
  );
}
