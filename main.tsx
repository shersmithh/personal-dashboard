import { isStoredAttachment, portableBackup } from "./attachments";
import { Access, TrustedDevices } from "./Access";
import { KeelMark } from "./KeelMark";
import { NoteEditor, tagsOf, checklist } from "./NoteEditor";
import { Briefing, Outlook, Receipt, Status } from "./Insights";
import { Push, usePush } from "./Push";
import { Assistant } from "./Assistant";
import { owner } from "./assistantData";
import { CloudGemma } from "./CloudGemma";
import MobilePreview from "./MobilePreview";
import { GemmaPanel } from "./GemmaPanel";
import { plan, changeField } from "./commands";
import { Mic } from "lucide-react";
import { cloud, legacyData, deviceData, enableOffline } from "./device";
import { Dashboard, FinanceLab, Voice, reflow } from "./upgrades";
import { X } from "lucide-react";
import { Chart, Dialog } from "./components";
import React, { useState, useEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import {
  type LucideIcon,
  PanelLeft,
  LayoutDashboard,
  Wallet,
  SquareCheckBig,
  CalendarDays,
  Target,
  BookOpen,
  ChartNoAxesCombined,
  Workflow,
  Settings,
  Blocks,
  Search,
  Bell,
  Plus,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  ArrowUpRight,
  Check,
  SlidersHorizontal,
  Clock3,
  ArrowUp,
  ArrowDown,
  Trash2,
  Star,
  Menu,
  Play,
  Pause,
  RotateCcw,
  Download,
  ChevronDown,
  Flame,
} from "lucide-react";
import Markdown from "react-markdown";
import Papa from "papaparse";
import {
  type Row,
  type State,
  day,
  at,
  uid,
  modules,
  noteKinds,
  navigationPrefs,
  widgets,
  occurs,
  list,
  toggle,
  fields,
  total,
  units,
} from "./model";
import Landscape from "./Landscape";
import "@fontsource-variable/dm-sans";
import "./style.css";
import "./personal-os.css";
const icons: Record<string, LucideIcon> = {
  Overview: LayoutDashboard,
  Finance: Wallet,
  Productivity: SquareCheckBig,
  Calendar: CalendarDays,
  "Goals & Habits": Target,
  Notes: BookOpen,
  Analytics: ChartNoAxesCombined,
  Automations: Workflow,
  Integrations: Blocks,
  Settings,
};
const navigation = Object.keys(icons).slice(0, -2);
const api = (path: string, data?: unknown, method = data ? "POST" : "GET") =>
  fetch("/api/" + path, {
    method,
    headers: { "X-Aster": "1", "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
function download(name: string, data: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function App() {
  const [phone, setPhone] = useState(
    () => matchMedia("(max-width: 740px)").matches,
  );
  useEffect(() => {
    const query = matchMedia("(max-width: 740px)");
    const resize = () => setPhone(query.matches);
    resize();
    query.addEventListener("change", resize);
    return () => query.removeEventListener("change", resize);
  }, []);
  const [spoken, speak] = useState("");
  const startVoice = useRef<(() => void) | null>(null);
  function voiceCommand(text = "") {
    const openVoice = () => {
      speak(text);
      panelSet(false);
      open("Voice command");
    };
    if (import.meta.env.VITE_DEVICE_ONLY === "true" && !text) {
      // Request the mic in the tap handler so mobile Safari retains the user gesture.
      flushSync(openVoice);
      startVoice.current?.();
    } else {
      openVoice();
    }
  }

  const [tag, setTag] = useState("");
  const [folder, setFolder] = useState("");
  const [pinned, setPinned] = useState(false);
  const [panel, panelSet] = useState(false),
    [promptText, promptSet] = useState("");
  const current = useRef<State | undefined>(undefined);

  const [data, set] = useState<State>(),
    [localMode, D] = useState(false),
    [auth, A] = useState("Loading…"),
    [message, M] = useState(""),
    [providers, P] = useState<string[]>([]),
    [alerts, L] = useState<Row[]>([]);
  const [page, G] = useState(
      location.pathname === "/receipt.html" ? "Finance" : "Overview",
    ),
    [modal, B] = useState(""),
    [row, R] = useState<Row>({}),
    [query, Q] = useState(""),
    [kind, K] = useState("All"),
    [view, V] = useState("List"),
    [now, N] = useState(new Date()),
    [date, T] = useState(day()),
    [collapsed, C] = useState(true),
    [mobile, H] = useState(false),
    [busy, W] = useState(false),
    [stream, S] = useState(""),
    [period, Y] = useState(30),
    [from, F] = useState(day(-29)),
    [until, U] = useState(day()),
    [metric, J] = useState("Expense");
  const [draftSettings, draftSet] = useState<Row>({});
  const [services, servicesSet] = useState<
    { name: string; permission: string; keys: string; configured: boolean }[]
  >([]);
  const saving = useRef(false),
    timer = useRef<number>(0);
  const toast = (s: string) => {
    M(s);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => M(""), 3800);
  };
  const [updateReady, setUpdateReady] = useState(false);
  useEffect(() => {
    const sw = navigator.serviceWorker;
    if (!sw) return;
    let controlled = !!sw.controller;
    const changed = () => {
      if (controlled) setUpdateReady(true);
      controlled = true;
    };
    sw.addEventListener("controllerchange", changed);
    return () => sw.removeEventListener("controllerchange", changed);
  }, []);
  const [cacheStatus, cacheSet] = useState("Preparing offline access…");
  useEffect(() => {
    enableOffline()
      .then(() => cacheSet("Ready offline"))
      .catch(() => cacheSet("Offline access unavailable. Open in Safari."));
  }, []);
  async function openDevice() {
    const workspace = await deviceData();
    localStorage.asterMode = "device";
    D(true);
    set(workspace);
  }
  async function load() {
    try {
      if (
        import.meta.env.VITE_DEVICE_ONLY === "true" ||
        localStorage.asterMode === "device"
      ) {
        await openDevice();
        return;
      }
      const res = await api("data"),
        d = await res.json();
      if (res.ok) {
        P(d.providers);
        servicesSet(await (await api("services")).json());
        set(d);
        D(false);
      } else if (res.status === 401 && d.configured === false)
        await openDevice();
      else A("Sign in");
    } catch {
      A(
        "Could not load the workspace. Check your connection and device storage.",
      );
    }
  }
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    const t = setInterval(() => N(new Date()), data?.prefs.end ? 1000 : 15000);
    return () => clearInterval(t);
  }, [data?.prefs.end]);
  useEffect(() => {
    if (!data || localMode) return;
    const refresh = () =>
      api("alerts")
        .then((r) => (r.ok ? r.json() : []))
        .then(L)
        .catch(() => {});
    refresh();
    const t = setInterval(refresh, 30000);
    return () => clearInterval(t);
  }, [!!data, localMode]);
  current.current = data;
  const p = navigationPrefs(data?.prefs || {}),
    records = data?.records || [],
    today = day(0, now);
  usePush(
    records,
    today,
    !!data && import.meta.env.VITE_DEVICE_ONLY === "true",
  );
  const cats = {
    ...modules,
    ...Object.fromEntries(list(p.custom).map((x) => [x, [x]])),
  };
  const order = [
    ...new Set([...list(p.order), ...navigation, ...list(p.custom)]),
  ].filter((x) => Object.hasOwn(icons, x) || Object.hasOwn(cats, x));
  const kinds = [...new Set(Object.values(cats).flat())];
  const goalsHidden = list(p.hidden).includes("Goals & Habits");
  const visibleKind = (kind: string) =>
    (kinds.includes(kind) || noteKinds.includes(kind)) &&
    (!goalsHidden || !modules["Goals & Habits"].includes(kind));
  const activeKinds = kinds.filter(visibleKind);
  const rows = (k: string) => records.filter((r) => r.kind === k);
  const [section, selectSection] = useState(0);
  const sections = (labels: string[]) => (
    <div className="sectionSwitch" role="group" aria-label={page + " sections"}>
      {labels.map((label, i) => (
        <button
          key={label}
          aria-pressed={i === section}
          onClick={() => selectSection(i)}
        >
          {label}
        </button>
      ))}
    </div>
  );
  const go = (x: string) => {
    selectSection(0);
    if (mobile || phone) window.scrollTo(0, 0);
    draftSet({});
    setFolder("");
    setTag("");
    setPinned(false);
    G(x);
    B("");
    Q("");
    K("All");
    V(x === "Calendar" ? "Week" : "List");
    H(false);
    T(today);
  };
  const open = (x: string) => {
    if (x === "Ask Nexus") {
      if (import.meta.env.VITE_DEVICE_ONLY === "true") {
        speak("");
        B("Ask Nexus");
        H(false);
        return;
      }
      panelSet(true);
      H(false);
      return;
    }
    Q("");
    B(x);
    H(false);
  };
  const edit = (r: Row) => {
    R(r);
    open("Edit " + r.kind);
  };
  const create = (k: string, d = today) => {
    R({
      kind: k,
      ...(k === "Note" && page === "Notes"
        ? { folder, tags: tag, favorite: pinned ? "yes" : "" }
        : {}),
      title: "",
      date: d,
      priority: "Medium",
      status: k === "Rule" ? "Active" : "To do",
      repeat:
        k === "Habit"
          ? "Daily"
          : k === "Birthday"
            ? "Yearly"
            : ["Bill", "Subscription"].includes(k)
              ? "Monthly"
              : "Once",
      action: "Notify",
    });
    open("New " + k);
  };
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey) {
        if (["k", "j", "/"].includes(e.key)) {
          e.preventDefault();
          open(
            e.key === "k"
              ? "Search"
              : e.key === "j"
                ? "Ask Nexus"
                : "Quick create",
          );
        }
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, []);
  async function save(change: Partial<State>, msg = "Saved") {
    if (!data || saving.current) {
      toast("Save in progress. Try again.");
      return false;
    }
    saving.current = true;
    try {
      const latest = current.current || data;
      let next = { ...latest, ...change, version: latest.version };
      if (localMode) next = await deviceData(next);
      else {
        const res = await api("data", next, "PUT");
        if (!res.ok)
          throw Error(
            res.status === 409
              ? "Workspace changed. Reload before editing."
              : res.status === 401
                ? "Session expired. Sign in again."
                : "Save failed. Check fields and file sizes.",
          );
        next.version++;
      }
      current.current = next;
      set(next);
      if (msg) toast(msg);
      return true;
    } catch (e) {
      toast(String(e));
      return false;
    } finally {
      saving.current = false;
    }
  }
  const pref = (key: string, value: string) =>
    save(
      {
        prefs: {
          ...p,
          ...reflow(p, key, value),
          [key]: value,
        },
      },
      "",
    );
  const put = (r: Row) =>
    save({
      records: [
        { ...r, id: r.id || uid(), updated: new Date().toISOString() },
        ...records.filter((x) => x.id !== r.id),
      ],
    });
  const done = (r: Row, d = today) =>
    r.repeat && r.repeat !== "Once"
      ? list(r.history).includes(d)
      : r.done === "yes" || r.status === "Done";
  const check = (r: Row, d = today) =>
    put(
      r.repeat && r.repeat !== "Once"
        ? { ...r, history: toggle(r.history, d) }
        : {
            ...r,
            done: done(r) ? "" : "yes",
            status: done(r) ? "To do" : "Done",
          },
    );
  const money = (n: number) =>
    n.toLocaleString("en-US", {
      style: "currency",
      currency: ["GBP", "EUR", "CAD", "AUD", "INR", "JPY"].includes(p.currency)
        ? p.currency
        : "USD",
    });
  const fmt = (d: string) =>
    at(d).toLocaleDateString(p.format === "DD/MM" ? "en-GB" : "en-US", {
      month: "short",
      day: "numeric",
    });
  const clock = (t: string) =>
    t
      ? new Date("2020-01-01T" + t).toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
          hour12: p.clock !== "24h",
        })
      : "All day";
  const matches = (r: Row) =>
    Object.entries(r).some(
      ([k, v]) => k !== "file" && v.toLowerCase().includes(query.toLowerCase()),
    );
  const tasks = rows("Task")
    .filter(
      (r) =>
        occurs(r, today) ||
        (!done(r) && r.date < today && (!r.repeat || r.repeat === "Once")),
    )
    .sort(
      (a, b) =>
        Number(done(a)) - Number(done(b)) ||
        ["High", "Medium", "Low"].indexOf(a.priority) -
          ["High", "Medium", "Low"].indexOf(b.priority),
    );
  const calendar = (d: string) =>
    records
      .filter((r) => modules.Calendar.includes(r.kind) && occurs(r, d))
      .sort((a, b) => (a.time || "").localeCompare(b.time || ""));
  const schedule = calendar(today).filter(
    (r) => !["Task", "Reminder"].includes(r.kind) || r.time,
  );
  const dates = (n: number, end = today) =>
    Array.from({ length: n }, (_, i) => day(i - n + 1, at(end)));
  const week = dates(7),
    habits = rows("Habit");
  const net = (d: string) =>
    records.reduce(
      (n, r) =>
        n +
        (r.date > d
          ? 0
          : (["Account", "Asset", "Investment", "Income"].includes(r.kind)
              ? 1
              : ["Debt", "Expense"].includes(r.kind)
                ? -1
                : 0) * (Number(r.amount) || 0)),
      0,
    );
  const month = (k: string) =>
    total(
      rows(k).filter(
        (r) => r.date?.startsWith(today.slice(0, 7)) && r.date <= today,
      ),
    );
  const layout = list(p.layout ?? widgets.join("|")).filter((w) =>
    widgets.includes(w),
  );
  const name = p.name || "Bob";
  const alertCount = alerts.filter((a) => !a.seen).length;
  const nav = (x: string) => {
    const Icon = Object.hasOwn(icons, x) ? icons[x] : Blocks;
    return (
      <button
        key={x}
        title={x}
        className={page === x ? "active" : ""}
        onClick={() => go(x)}
      >
        <Icon />
        <span>{x}</span>
      </button>
    );
  };

  const popup = message && <output role="status">{message}</output>;
  if (!data)
    return (
      <div className="login">
        <Landscape />
        <section>
          <h1>
            <KeelMark /> Nexus
          </h1>
          <p>{auth}</p>
          {auth === "Sign in" && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await api("login", {
                  password: new FormData(e.currentTarget).get("password"),
                });
                if (res.ok) load();
                else
                  toast(
                    res.status === 429
                      ? "Try again in one minute"
                      : "Incorrect password",
                  );
              }}
            >
              <input
                type="password"
                name="password"
                placeholder="Workspace password"
                required
              />
              <button className="primary">Sign in</button>
            </form>
          )}
          {auth !== "Loading…" && (
            <button
              onClick={() =>
                openDevice().catch(() => toast("Device storage unavailable"))
              }
            >
              {cloud ? "Retry Supabase connection" : "Open on-device workspace"}
            </button>
          )}
        </section>
        {popup}
      </div>
    );
  function task(r: Row, d = today) {
    return (
      <div className={"line " + (done(r, d) ? "done" : "")} key={r.id}>
        <button
          aria-label={"Toggle " + r.title}
          className="box"
          onClick={() => check(r, d)}
        >
          {done(r, d) && <Check />}
        </button>
        <button className="grow" onClick={() => edit(r)}>
          {r.title}
        </button>
        {page === "Productivity" && r.date && (
          <button
            title={"Open Calendar on " + r.date}
            onClick={() => {
              go("Calendar");
              T(r.date);
              V("Day");
            }}
          >
            <small>{fmt(r.date)}</small>
          </button>
        )}
        <small className={"tag " + r.priority}>{r.priority}</small>
      </div>
    );
  }
  function events(items: Row[]) {
    return items.map((r) => (
      <button key={r.id} className="event" onClick={() => edit(r)}>
        <small>{clock(r.time)}</small>
        <b
          style={{
            borderColor: ["#80b6ff", "#ac9adc", "#82bfaa", "#e8c079"][
              Array.from(r.category || r.kind).reduce(
                (code, c) => (code * 31 + c.charCodeAt(0)) & 0xffff,
                0,
              ) % 4
            ],
          }}
        >
          {r.title}
        </b>
        <small>{r.duration ? r.duration + " min" : r.kind}</small>
      </button>
    ));
  }
  function grid(days: string[]) {
    return (
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Habit</th>
              {days.map((d) => (
                <th key={d} title={d}>
                  {at(d)
                    .toLocaleDateString("en", { weekday: "short" })
                    .slice(0, 1)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {habits.map((r) => (
              <tr key={r.id}>
                <td>
                  <button onClick={() => edit(r)}>{r.title}</button>
                </td>
                {days.map((d) => (
                  <td key={d}>
                    <button
                      className={
                        "cell " + (list(r.history).includes(d) ? "hit" : "")
                      }
                      aria-label={r.title + " " + d}
                      title={d}
                      disabled={!occurs(r, d)}
                      onClick={() =>
                        put({ ...r, history: toggle(r.history, d) })
                      }
                    >
                      {list(r.history).includes(d) && <Check />}
                    </button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  function item(r: Row) {
    return r.kind === "Task" ? (
      task(r)
    ) : (
      <button className="item" key={r.id} onClick={() => edit(r)}>
        <span className="grow">
          {r.favorite === "yes" ? "★ " : ""}
          {r.title}
          <small>
            {[
              r.kind,
              r.category,
              r.project,
              r.status === "To do" ? "" : r.status,
              r.date && fmt(r.date),
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
          {(r.target || r.progress) && (
            <progress
              value={Number(r.progress || r.amount) || 0}
              max={Number(r.target) || 100}
            />
          )}
        </span>
        {r.amount && (
          <b>
            {modules.Finance.includes(r.kind)
              ? money(+r.amount)
              : r.amount + " " + (units[r.kind] || r.unit || "")}
          </b>
        )}
        {r.duration && <small>{r.duration} min</small>}
        <ChevronRight />
      </button>
    );
  }
  function finance() {
    const days = dates(period),
      diff = net(today) - net(days[0]);
    return (
      <>
        <div className="line">
          <span className="grow">Net worth</span>
          <select
            aria-label="Chart range"
            value={period}
            onChange={(e) => Y(+e.target.value)}
          >
            {[7, 30, 90, 365].map((n) => (
              <option key={n} value={n}>
                {n} days
              </option>
            ))}
          </select>
        </div>
        <h2 className="amount">
          {money(net(today))}{" "}
          <small>
            {diff >= 0 ? "+" : ""}
            {money(diff)}
          </small>
        </h2>
        <Chart labels={days} values={days.map(net)} />
        <div className="line">
          <span>Monthly income {money(month("Income"))}</span>
          <span>Spent {money(month("Expense"))}</span>
        </div>
      </>
    );
  }
  function widget(w: string) {
    const i = widgets.indexOf(w),
      target = [
        "Productivity",
        "Calendar",
        "Finance",
        "Goals & Habits",
        "Goals & Habits",
        "Notes",
        "Productivity",
        "Analytics",
        "Analytics",
      ][i],
      Icon = [
        SquareCheckBig,
        CalendarDays,
        Wallet,
        Flame,
        Target,
        BookOpen,
        Bell,
        ChartNoAxesCombined,
        Clock3,
      ][i];
    if (!Icon || list(p.hidden).includes(target)) return null;
    const group = [
      tasks,
      schedule,
      records.filter((r) => modules.Finance.includes(r.kind)),
      habits,
      rows("Goal"),
      records.filter((r) => noteKinds.includes(r.kind)),
      rows("Reminder").filter((r) => !done(r)),
      records,
      records.filter((r) => visibleKind(r.kind)),
    ][i];
    const count = tasks.filter((r) => done(r)).length;
    return (
      <article key={w} className={list(p.wide).includes(w) ? "wide" : ""}>
        <header>
          <Icon />
          <h3>
            {
              [
                "Today’s priorities",
                "Schedule",
                "Finances",
                "Habits",
                "Active goals",
                "Recent notes",
                "Reminders",
                "This week",
                "Recent activity",
              ][i]
            }
          </h3>
          {i === 0 && (
            <small>
              {count}/{tasks.length} done
            </small>
          )}
          {i === 1 && <small>{fmt(today)}</small>}
          {i === 3 && <small>Last 7 days</small>}
          <button title={"Open " + target} onClick={() => go(target)}>
            <ArrowUpRight />
          </button>
        </header>
        {!group.length && i >= 7 ? (
          <p className="muted">
            {i === 7
              ? "Weekly progress appears as you complete tasks."
              : "Your latest changes will appear here."}
          </p>
        ) : !group.length ? (
          <button
            className="empty"
            onClick={() =>
              create(
                [
                  "Task",
                  "Event",
                  "Account",
                  "Habit",
                  "Goal",
                  "Note",
                  "Reminder",
                  "Task",
                  "Task",
                ][i],
              )
            }
          >
            <Plus />
            Add your first{" "}
            {
              [
                "task",
                "event",
                "account",
                "habit",
                "goal",
                "note",
                "reminder",
                "task",
                "task",
              ][i]
            }
          </button>
        ) : i === 0 ? (
          <>
            {tasks.slice(0, 5).map((r) => task(r))}
            <button className="muted" onClick={() => create("Task")}>
              <Plus />
              Add task
            </button>
          </>
        ) : i === 1 ? (
          <>
            {events(schedule.slice(0, 5))}
            <button className="muted" onClick={() => create("Event")}>
              <Plus />
              Add event
            </button>
          </>
        ) : i === 2 ? (
          finance()
        ) : i === 3 ? (
          grid(week)
        ) : i === 7 ? (
          <>
            <p>Tasks completed this week</p>
            <Chart
              labels={week}
              values={week.map(
                (d) =>
                  rows("Task").filter((r) => occurs(r, d) && done(r, d)).length,
              )}
            />
          </>
        ) : (
          group.slice(0, 3).map(item)
        )}
      </article>
    );
  }

  const types = cats[page];
  const filtered = records.filter(
    (r) =>
      types?.includes(r.kind) &&
      (kind === "All" || kind === r.kind) &&
      matches(r),
  );
  const options = (
    value: string,
    values: string[],
    change: (s: string) => void,
    label = "Filter",
  ) => (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => change(e.target.value)}
    >
      {values.map((v) => (
        <option key={v} value={v}>
          {v === "All" && label === "Filter" ? "All types" : v}
        </option>
      ))}
    </select>
  );
  const search = (
    <input
      autoFocus={!!modal}
      aria-label="Search records"
      type="search"
      placeholder={
        page === "Notes" && !modal ? "Search notes…" : "Search records…"
      }
      value={query}
      onChange={(e) => Q(e.target.value)}
    />
  );
  function planner() {
    const monthStart = date.slice(0, 7) + "-01",
      start =
        view === "Month"
          ? day(-at(monthStart).getDay(), at(monthStart))
          : view === "Week"
            ? day(-at(date).getDay(), at(date))
            : date;
    const len =
      view === "Day" ? 1 : view === "Week" ? 7 : view === "Month" ? 42 : 30;
    const move = (n: number) => {
      const d = at(view === "Month" ? monthStart : date);
      if (view === "Month") d.setMonth(d.getMonth() + n);
      else d.setDate(d.getDate() + n * len);
      T(day(0, d));
    };
    return (
      <>
        <div className="tools">
          <button onClick={() => move(-1)} aria-label="Previous">
            <ChevronLeft />
          </button>
          <input
            aria-label="Calendar date"
            type="date"
            value={date}
            onChange={(e) => e.target.value && T(e.target.value)}
          />
          <button aria-label="Next" onClick={() => move(1)}>
            <ChevronRight />
          </button>
          <button onClick={() => T(today)}>Today</button>
        </div>
        <div className={view === "Month" || view === "Week" ? "calendar" : ""}>
          {Array.from({ length: len }, (_, i) => {
            const d = day(i, at(start)),
              items = calendar(d).filter((r) => filtered.includes(r));
            if (view === "Agenda" && !items.length) return null;
            return (
              <article key={d}>
                <button
                  className={d === today ? "active" : ""}
                  onClick={() => create(kind === "All" ? "Event" : kind, d)}
                >
                  {at(d).toLocaleDateString("en", { weekday: "short" })}{" "}
                  {fmt(d)} <Plus />
                </button>
                {events(items)}
              </article>
            );
          })}
        </div>
        {view === "Agenda" &&
          !filtered.some((r) =>
            Array.from({ length: 30 }, (_, i) =>
              occurs(r, day(i, at(date))),
            ).some(Boolean),
          ) && <p>No events in the next 30 days.</p>}
      </>
    );
  }
  const timerLeft = p.end
    ? Math.max(0, Math.ceil((+p.end - now.getTime()) / 1000))
    : Number(p.left || 1500);
  function focus() {
    return (
      <article>
        <header>
          <Clock3 />
          <h3>Focus session</h3>
          <h2>
            {Math.floor(timerLeft / 60)}:
            {String(timerLeft % 60).padStart(2, "0")}
          </h2>
        </header>
        <div className="tools">
          <button
            onClick={() =>
              save({
                prefs: {
                  ...p,
                  end: p.end ? "" : String(Date.now() + timerLeft * 1000),
                  left: String(timerLeft),
                },
              })
            }
            disabled={!timerLeft}
          >
            {p.end ? <Pause /> : <Play />}
            {p.end ? "Pause" : "Start"}
          </button>
          <button onClick={() => save({ prefs: { ...p, end: "", left: "" } })}>
            <RotateCcw />
            Reset
          </button>
          <button
            disabled={timerLeft === 1500}
            onClick={() =>
              save({
                prefs: { ...p, end: "", left: "" },
                records: [
                  {
                    title: "Focus session",
                    kind: "Focus",
                    date: today,
                    id: uid(),
                    duration: String(Math.ceil((1500 - timerLeft) / 60)),
                  },
                  ...records,
                ],
              })
            }
          >
            Log session
          </button>
        </div>
      </article>
    );
  }
  function analytics() {
    const n = Math.round((+at(until) - +at(from)) / 86400000) + 1;
    const valid = n > 0 && n <= 1096,
      days = valid ? dates(n, until) : [];
    function value(d: string) {
      const group = rows(metric).filter((r) => r.date === d);
      if (metric === "Habit")
        return habits.filter((r) => list(r.history).includes(d)).length;
      if (metric === "Task")
        return rows(metric).filter((r) => occurs(r, d) && done(r, d)).length;
      return group.reduce(
        (sum, r) => sum + Number(r.duration || r.amount || r.progress || 1),
        0,
      );
    }
    const sum = (a: string[]) =>
      a.reduce((s, d) => s + value(d), 0).toLocaleString();
    return (
      <article>
        <div className="tools">
          {options(metric, activeKinds, J, "Metric")}
          {[7, 30, 365].map((n) => (
            <button
              key={n}
              onClick={() => {
                F(day(1 - n));
                U(today);
              }}
            >
              {n}d
            </button>
          ))}
          <input
            aria-label="From"
            type="date"
            value={from}
            onChange={(e) => F(e.target.value)}
          />
          <input
            aria-label="Through"
            type="date"
            value={until}
            onChange={(e) => U(e.target.value)}
          />
        </div>
        {valid ? (
          <>
            <h2>
              {metric} · {sum(days)}
            </h2>
            <small>
              Previous {n} days · {sum(dates(n, day(-1, at(from))))}
            </small>
            <Chart labels={days} values={days.map(value)} />
            <p>
              Tasks and habits count completions. Other records sum minutes,
              amounts, progress points or entries in that order.
            </p>
          </>
        ) : (
          <p>Choose a range of 1–1096 days.</p>
        )}
      </article>
    );
  }
  function weekSummary() {
    const sessions = records.filter(
      (r) => ["Study", "Focus"].includes(r.kind) && week.includes(r.date),
    );
    const minutes = (k: string) =>
      sessions
        .filter((r) => r.kind === k)
        .reduce((a, r) => a + Number(r.duration || 0), 0);
    return (
      <details className="brief">
        <summary>
          Last seven days <small>{minutes("Focus")} min focused</small>
        </summary>
        <p>{minutes("Study")} min studying</p>
        <p>
          {
            rows("Task").filter((r) => week.includes(r.date) && done(r, r.date))
              .length
          }{" "}
          completed tasks
          {!goalsHidden && (
            <>
              {" "}
              ·{" "}
              {habits.reduce(
                (a, r) =>
                  a + week.filter((d) => list(r.history).includes(d)).length,
                0,
              )}{" "}
              habit check-ins
            </>
          )}
        </p>
      </details>
    );
  }
  function workspace() {
    if (page === "Notes") {
      const notes = records.filter((r) => noteKinds.includes(r.kind));
      const tags = [
        ...new Set(
          [...notes.flatMap((r) => tagsOf(r.tags)), tag].filter(Boolean),
        ),
      ].sort();
      const folders = [
        ...new Set([...notes.map((r) => r.folder), folder].filter(Boolean)),
      ].sort();
      const shown = notes
        .filter(
          (r) =>
            matches(r) &&
            (!folder || r.folder === folder) &&
            (!tag || tagsOf(r.tags).includes(tag)) &&
            (!pinned || r.favorite === "yes"),
        )
        .sort(
          (a, b) =>
            Number(b.favorite === "yes") - Number(a.favorite === "yes") ||
            (b.updated || b.date).localeCompare(a.updated || a.date),
        );
      return (
        <div className="noteShelf">
          <div className="noteFilters">
            {search}
            <button aria-pressed={pinned} onClick={() => setPinned(!pinned)}>
              <Star fill={pinned ? "currentColor" : "none"} />
              Pinned
            </button>
            {tags.length > 0 && (
              <select
                aria-label="Notes tag"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
              >
                <option value="">All tags</option>
                {tags.map((t) => (
                  <option key={t} value={t}>
                    #{t}
                  </option>
                ))}
              </select>
            )}
            {folders.length > 0 && (
              <select
                aria-label="Notes folder"
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
              >
                <option value="">All folders</option>
                {folders.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            )}
          </div>
          <article>
            {shown.map((r) => (
              <button key={r.id} className="noteRow" onClick={() => edit(r)}>
                <strong>
                  {r.favorite === "yes" && <Star fill="currentColor" />}
                  {r.title}
                </strong>
                {r.body && <span>{r.body}</span>}
                <small>
                  {[
                    fmt(r.date),
                    r.folder,
                    tagsOf(r.tags)
                      .map((t) => "#" + t)
                      .join(" "),
                    r.kind === "Note" &&
                      r.subtasks &&
                      checklist(r).filter((c) => c.done).length +
                        "/" +
                        checklist(r).length +
                        " done",
                    r.filename,
                    r.kind !== "Note" && r.kind,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </button>
            ))}
            {!shown.length &&
              (notes.length ? (
                <button
                  className="empty"
                  onClick={() => {
                    setPinned(false);
                    setFolder("");
                    setTag("");
                    Q("");
                  }}
                >
                  No matching notes · Clear filters
                </button>
              ) : (
                <button className="empty" onClick={() => create("Note")}>
                  <Plus />
                  Create your first note
                </button>
              ))}
          </article>
        </div>
      );
    }
    return (
      <>
        {page === "Finance" && (
          <div className="financeActions">
            <button className="primary" onClick={() => create("Expense")}>
              <Plus /> Add expense
            </button>
            {import.meta.env.VITE_DEVICE_ONLY === "true" && (
              <Receipt edit={edit} currency={p.currency || "USD"} />
            )}
          </div>
        )}
        {page === "Finance" && sections(["Summary", "Records", "Reports"])}
        {(page !== "Finance" || section === 1) && (
          <div className="tools recordTools">
            {search}
            {options(kind, ["All", ...types], K)}
            {page === "Productivity" &&
              options(view, ["List", "Board", "Focus"], V, "Productivity view")}
            {page === "Calendar" &&
              options(
                view,
                ["Day", "Week", "Month", "Agenda"],
                V,
                "Calendar view",
              )}
            {page === "Finance" && (
              <details className="csvTools">
                <summary>CSV tools</summary>
                <div className="tools">
                  <button
                    onClick={() =>
                      download(
                        "finance.csv",
                        Papa.unparse(filtered, {
                          escapeFormulae: true,
                          columns: [...new Set(filtered.flatMap(Object.keys))],
                        }),
                      )
                    }
                  >
                    Export CSV
                  </button>
                  <label className="upload">
                    Import CSV
                    <input
                      hidden
                      type="file"
                      accept=".csv"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const result = Papa.parse<Row>(await file.text(), {
                          header: true,
                          skipEmptyLines: true,
                        });
                        if (
                          result.errors.length ||
                          !result.data.length ||
                          result.data.some(
                            (x) =>
                              !x.title ||
                              !types.includes(x.kind) ||
                              !x.date ||
                              isNaN(+at(x.date)) ||
                              !Number.isFinite(+x.amount),
                          )
                        )
                          return toast(
                            "Expected kind, title, date and numeric amount",
                          );
                        if (
                          confirm(
                            "Import " +
                              result.data.length +
                              " financial records?",
                          )
                        )
                          save({
                            records: [
                              ...result.data.map((x) => ({ ...x, id: uid() })),
                              ...records,
                            ],
                          });
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </details>
            )}
          </div>
        )}
        {page === "Productivity" && view === "List" && weekSummary()}
        {page === "Finance" && (
          <>
            {section === 0 && (
              <Outlook
                records={records}
                today={today}
                money={money}
                edit={edit}
              />
            )}
            {section === 2 && (
              <FinanceLab
                records={records}
                edit={edit}
                create={create}
                money={money}
              />
            )}
          </>
        )}
        {page === "Finance" && section === 0 && (
          <div className="columns">
            <article>{finance()}</article>
            <article>
              <h3>
                Monthly cash flow · {money(month("Income") - month("Expense"))}
              </h3>
              {rows("Account").map((r) => (
                <p key={r.id}>
                  {r.title} ·{" "}
                  {money(
                    +r.amount +
                      total(
                        rows("Income").filter((x) => x.account === r.title),
                      ) -
                      total(
                        rows("Expense").filter((x) => x.account === r.title),
                      ),
                  )}
                </p>
              ))}
              {rows("Budget")
                .filter((r) => r.date.slice(0, 7) === today.slice(0, 7))
                .map((r) => (
                  <p key={r.id}>
                    {r.title} ·{" "}
                    {money(
                      total(
                        rows("Expense").filter(
                          (x) =>
                            x.category === r.category &&
                            x.date.startsWith(today.slice(0, 7)),
                        ),
                      ),
                    )}{" "}
                    of {money(+r.amount)}
                  </p>
                ))}
            </article>
          </div>
        )}
        {page === "Goals & Habits" && habits.length > 0 && (
          <article>
            {grid(dates(30))}
            {habits.map((r) => {
              const d = dates(365)
                .reverse()
                .filter((d) => occurs(r, d));
              let n = 0;
              while (n < d.length && list(r.history).includes(d[n])) n++;
              return (
                <small key={r.id}>
                  {r.title} · {n} consecutive check-ins{" "}
                </small>
              );
            })}
          </article>
        )}
        {page === "Automations" && (
          <details className="brief">
            <summary>Run history</summary>
            {localMode
              ? "Scheduled runs require private mode."
              : alerts.length
                ? alerts.map((a) => (
                    <p key={a.key}>
                      {a.key.slice(0, 10)} · {a.body}
                    </p>
                  ))
                : "No scheduled runs yet."}
          </details>
        )}
        {page === "Finance" && section !== 1 ? null : view === "Focus" ? (
          focus()
        ) : view === "Board" ? (
          <div className="board">
            {["To do", "In progress", "Done"].map((s) => (
              <article key={s}>
                <h3>{s}</h3>
                {filtered
                  .filter(
                    (r) => r.kind === "Task" && (r.status || "To do") === s,
                  )
                  .map((r) => task(r))}
              </article>
            ))}
          </div>
        ) : page === "Calendar" ? (
          planner()
        ) : (
          <article>
            {filtered.length ? (
              [...filtered]
                .sort(
                  (a, b) =>
                    Number(b.favorite === "yes") - Number(a.favorite === "yes"),
                )
                .map(item)
            ) : (
              <button
                className="empty"
                onClick={() => create(kind === "All" ? types[0] : kind)}
              >
                <Plus />{" "}
                {query
                  ? "No matches · Create record"
                  : "Create your first " + (kind === "All" ? types[0] : kind)}
              </button>
            )}
          </article>
        )}
      </>
    );
  }
  function settings() {
    return (
      <>
        {sections(
          import.meta.env.VITE_DEVICE_ONLY === "true"
            ? ["General", "Data", "System"]
            : ["General", "Data"],
        )}
        <div className="columns">
          {import.meta.env.VITE_DEVICE_ONLY === "true" && section === 2 && (
            <>
              <TrustedDevices />
              <Status />
              <Push records={records} today={today} />
            </>
          )}
          {section === 0 && (
            <>
              <article>
                <h3>Profile & appearance</h3>
                <label>
                  Name
                  <input
                    defaultValue={name}
                    onBlur={(e) => pref("name", e.target.value)}
                  />
                </label>
                {Object.entries({
                  currency: ["USD", "EUR", "GBP", "CAD", "AUD", "INR", "JPY"],
                  clock: ["12h", "24h"],
                  format: ["MM/DD", "DD/MM"],
                  notifications: ["on", "off"],
                  theme: ["Dark", "Light"],
                }).map(([k, v]) => (
                  <label key={k}>
                    {k}
                    {options(p[k] || v[0], v, (x) => pref(k, x), k)}
                  </label>
                ))}
                <label>
                  Accent
                  <input
                    type="color"
                    value={p.accent || "#80b6ff"}
                    onChange={(e) => pref("accent", e.target.value)}
                  />
                </label>
                <button onClick={() => open("Customize")}>
                  Customize overview
                </button>
              </article>
              <article>
                <h3>Navigation</h3>
                {order.map((x) => arrange(x, order, "order"))}
                <button
                  onClick={() => {
                    const x = prompt("Category name")?.trim();
                    if (
                      x &&
                      /^[\w -]{1,30}$/.test(x) &&
                      !order.includes(x) &&
                      !(x in icons) &&
                      !(x in fields) &&
                      !kinds.includes(x) &&
                      !(x in units)
                    )
                      pref("custom", toggle(p.custom, x));
                    else if (x)
                      toast(
                        "Choose a unique name using letters, spaces or numbers",
                      );
                  }}
                >
                  <Plus />
                  New category
                </button>
              </article>
            </>
          )}
          {section === 1 && (
            <article>
              <h3>Workspace data</h3>
              {localMode && (
                <>
                  {cloud ? (
                    <>
                      <p>
                        Saved to Supabase. Reload to see edits from another
                        device. Internet required.
                      </p>
                      <button
                        onClick={() =>
                          legacyData()
                            .then((d) =>
                              download(
                                "nexus-local-backup.json",
                                JSON.stringify(d),
                              ),
                            )
                            .catch(() => toast("Local backup unavailable"))
                        }
                      >
                        Export previous device data
                      </button>
                    </>
                  ) : (
                    <>
                      <p>{cacheStatus}</p>
                      <p>
                        Saved on this device. Export a backup before clearing
                        website data or changing devices.
                      </p>
                    </>
                  )}
                  {localStorage.asterDemo && (
                    <button
                      onClick={() =>
                        download(
                          "aster-previous-demo.json",
                          localStorage.asterDemo,
                        )
                      }
                    >
                      Export previous demo
                    </button>
                  )}
                </>
              )}
              <button
                onClick={async () => {
                  try {
                    if (!data) return;
                    const backup = await portableBackup(data);
                    download("nexus.json", JSON.stringify(backup));
                    localStorage.asterExport = new Date().toLocaleString();
                    toast("Backup export requested");
                  } catch {
                    toast(
                      "Could not export the workspace attachments. Try again.",
                    );
                  }
                }}
              >
                <Download />
                Backup workspace
              </button>
              <label className="upload">
                Restore JSON
                <input
                  hidden
                  type="file"
                  accept=".json"
                  onChange={async (e) => {
                    try {
                      const d = JSON.parse(await e.target.files![0].text());
                      if (
                        !Array.isArray(d.records) ||
                        !Array.isArray(d.chat) ||
                        !d.prefs ||
                        d.chat.some(
                          (x: Row) =>
                            typeof x.text !== "string" ||
                            !["user", "assistant"].includes(x.role),
                        ) ||
                        d.records.some(
                          (r: Row) =>
                            !r.id ||
                            !r.title ||
                            !r.kind ||
                            !r.date ||
                            isNaN(+at(r.date)) ||
                            Object.values(r).some((x) => typeof x !== "string"),
                        ) ||
                        Object.values(d.prefs).some(
                          (x) => typeof x !== "string",
                        )
                      )
                        throw Error();
                      if (
                        confirm(
                          "Replace records, conversations and preferences, including AI permissions and scheduled actions? Only restore a trusted backup.",
                        )
                      )
                        await save({
                          records: d.records,
                          prefs: d.prefs,
                          chat: d.chat,
                        });
                    } catch {
                      toast("Invalid backup");
                    }
                  }}
                />
              </label>
              {Object.keys(cats).map((x) => (
                <button
                  key={x}
                  onClick={() => {
                    if (
                      confirm(
                        x === "Calendar"
                          ? "Delete events, appointments, birthdays and time blocks?"
                          : x === "Notes"
                            ? "Delete all notes, including previous Second Brain entries and attachments?"
                            : "Delete all " + x + " records?",
                      )
                    )
                      save({
                        records: records.filter(
                          (r) =>
                            !(
                              x === "Notes"
                                ? noteKinds
                                : x === "Calendar"
                                  ? [
                                      "Event",
                                      "Appointment",
                                      "Block",
                                      "Birthday",
                                    ]
                                  : cats[x]
                            ).includes(r.kind),
                        ),
                      });
                  }}
                >
                  Reset {x}
                </button>
              ))}
              <button
                onClick={async () => {
                  if (
                    confirm(
                      "Erase all records, history, settings and alerts?",
                    ) &&
                    (await save({ records: [], prefs: {}, chat: [] }))
                  ) {
                    if (!localMode) await api("alerts", undefined, "DELETE");
                    L([]);
                    go("Overview");
                  }
                }}
              >
                Erase workspace
              </button>
            </article>
          )}
          {section === 0 && (
            <article>
              <h3>Shortcuts</h3>
              <p>Ctrl / ⌘ + K Search</p>
              <p>Ctrl / ⌘ + J Assistant</p>
              <p>Ctrl / ⌘ + / Quick create</p>
            </article>
          )}
        </div>
      </>
    );
  }
  function arrange(x: string, a: string[], key: string) {
    const i = a.indexOf(x),
      move = (n: number) => {
        const b = [...a];
        b.splice(i, 1);
        b.splice(i + n, 0, x);
        pref(key, b.join("|"));
      };
    return (
      <div className="line" key={x}>
        <span className="grow">{x}</span>
        {i >= 0 && (
          <>
            <button
              disabled={!i}
              aria-label={"Move up " + x}
              onClick={() => move(-1)}
            >
              <ArrowUp />
            </button>
            <button
              disabled={i === a.length - 1}
              aria-label={"Move down " + x}
              onClick={() => move(1)}
            >
              <ArrowDown />
            </button>
          </>
        )}
        {key === "layout" ? (
          <>
            {i >= 0 && (
              <button onClick={() => pref("wide", toggle(p.wide, x))}>
                {list(p.wide).includes(x) ? "Half" : "Wide"}
              </button>
            )}
            <button onClick={() => pref(key, toggle(a.join("|"), x))}>
              {i >= 0 ? "Remove" : "Add"}
            </button>
          </>
        ) : (
          x !== "Overview" && (
            <button
              onClick={() =>
                save({
                  prefs: {
                    ...p,
                    hidden: toggle(p.hidden, x),
                    goalsVisibilitySet: "yes",
                  },
                })
              }
            >
              {list(p.hidden).includes(x) ? "Show" : "Hide"}
            </button>
          )
        )}
      </div>
    );
  }
  async function sync(name: string) {
    if (!confirm("Fetch authorized records from " + name + " for review?"))
      return;
    try {
      const response = await api("import", { name });
      if (!response.ok) throw Error();
      const items: Row[] = await response.json();
      if (
        !confirm(
          "Import " +
            items.length +
            " records from " +
            name +
            "? Matching imported records will be replaced. " +
            (name === "Plaid"
              ? "Use one currency. Avoid double counting transactions already reflected in these balances."
              : ""),
        )
      )
        return;
      await save({
        records: [
          ...items,
          ...records.filter((r) => !items.some((x) => x.id === r.id)),
        ],
        prefs: { ...p, ["sync" + name]: new Date().toLocaleString() },
      });
    } catch {
      toast("Could not import. Check token expiry and permissions.");
    }
  }
  function integrations() {
    return (
      <div className="columns">
        <article>
          <h3>AI provider</h3>
          {localMode && (
            <p>
              Sign in to a private workspace to connect providers. Set
              ASTER_PASSWORD on the server first.
            </p>
          )}
          <p>
            Configure a server variable and restart. Credentials are verified on
            the first successful reply.
          </p>
          {["OpenAI", "Anthropic", "Gemini", "Ollama"].map((x) => (
            <p key={x}>
              {x} ·{" "}
              {providers.includes(x)
                ? "Configured"
                : x.toUpperCase() +
                  (x === "Ollama" ? "_URL" : "_API_KEY") +
                  " required"}
            </p>
          ))}
          {options(
            p.provider || "Off",
            ["Off", ...providers],
            (x) => {
              if (confirm("Change provider and clear conversation?"))
                save({ prefs: { ...p, provider: x }, chat: [] });
            },
            "Provider",
          )}
          <label>
            Model ID
            <input
              value={draftSettings.model ?? p.model ?? ""}
              onChange={(e) =>
                draftSet({ ...draftSettings, model: e.target.value })
              }
            />
          </label>
          <label>
            Personal memory
            <textarea
              value={draftSettings.memory ?? p.memory ?? ""}
              onChange={(e) =>
                draftSet({ ...draftSettings, memory: e.target.value })
              }
            />
          </label>
          {p.provider === "Ollama" && (
            <>
              <label>
                Embedding model
                <input
                  value={draftSettings.embedding ?? p.embedding ?? ""}
                  onChange={(e) =>
                    draftSet({ ...draftSettings, embedding: e.target.value })
                  }
                />
              </label>
              <label>
                Semantic retrieval
                {options(p.semantic || "off", ["off", "on"], (x) =>
                  pref("semantic", x),
                )}
              </label>
            </>
          )}
          <button
            className="primary"
            disabled={!Object.keys(draftSettings).length}
            onClick={async () => {
              if (await save({ prefs: { ...p, ...draftSettings } }))
                draftSet({});
            }}
          >
            Save AI settings
          </button>
          <button
            onClick={() => {
              if (confirm("Clear conversation?")) save({ chat: [] });
            }}
          >
            Clear conversation
          </button>
          {services.map((s) => (
            <div key={s.name}>
              <hr />
              <h3>{s.name}</h3>
              <p>{s.permission}</p>
              <p>{s.configured ? "Configured" : s.keys + " required"}</p>
              <small>Last import · {p["sync" + s.name] || "Never"}</small>
              {s.configured && (
                <button onClick={() => sync(s.name)}>Review import</button>
              )}
            </div>
          ))}
        </article>
        <article>
          <h3>Allow assistant access</h3>
          <p>
            Each request sends the question, memory, recent conversation and
            selected record types to the provider. Files stay local. Changing
            access clears history.
          </p>
          {kinds.map((k) => (
            <label className="line" key={k}>
              <input
                type="checkbox"
                checked={p["allow" + k] === "yes"}
                onChange={(e) => {
                  if (
                    !data?.chat.length ||
                    confirm("Change access and clear conversation?")
                  )
                    save({
                      prefs: {
                        ...p,
                        ["allow" + k]: e.target.checked ? "yes" : "no",
                      },
                      chat: [],
                    });
                }}
              />
              {k}
            </label>
          ))}
        </article>
      </div>
    );
  }
  function commandPanel() {
    const pages = [...order, "Settings", "Integrations"].filter(
      (x) => !list(p.hidden).includes(x),
    );
    const apply = async (drafts: Row[]) => {
      if (current.current?.version !== data?.version) {
        toast("Data changed. Please ask again.");
        return;
      }
      const changed = drafts.map((r) => ({
        ...r,
        id: r.id || uid(),
        updated: new Date().toISOString(),
      }));
      if (
        await save({
          records: [
            ...changed,
            ...records.filter((r) => !changed.some((d) => d.id === r.id)),
          ],
        })
      )
        B("");
    };
    if (import.meta.env.VITE_DEVICE_ONLY === "true")
      return (
        <Assistant
          key={data?.version}
          initial={spoken}
          startVoice={startVoice}
          today={today}
          currency={p.currency || "USD"}
          records={records}
          kinds={activeKinds.filter((k) => !list(p.hidden).includes(owner(k)))}
          edit={edit}
          apply={apply}
        />
      );
    const result = plan(spoken, records, activeKinds, pages);
    return (
      <div className="commands">
        <GemmaPanel
          text={spoken}
          setText={speak}
          page={page}
          kinds={activeKinds}
          pages={pages}
          records={records}
          go={go}
          edit={edit}
          apply={apply}
        />
        {spoken.trim() && (
          <div aria-live="polite">
            <p>Quick command · {result.message}</p>
            {result.page && (
              <button className="primary" onClick={() => go(result.page!)}>
                Open {result.page}
              </button>
            )}
            {result.drafts.map((d) => {
              const before = records.find((x) => x.id === d.id);
              const changes = Object.entries(d)
                .filter(
                  ([key, value]) =>
                    value &&
                    key !== "file" &&
                    key !== "id" &&
                    key !== "title" &&
                    value !== before?.[key],
                )
                .map(
                  ([key, value]) =>
                    key +
                    " " +
                    (before?.[key] ? before[key] + " → " : "") +
                    value,
                );
              return (
                <button
                  className="review"
                  key={d.id || "new"}
                  onClick={() => edit(d)}
                >
                  <strong>
                    {d.kind} · {d.title}
                  </strong>
                  {before && (
                    <small>
                      {before.title} · {before.date} {before.time}{" "}
                      {before.amount}
                    </small>
                  )}
                  <small>{changes.join(" · ")}</small>Review in editor{" "}
                  <ChevronRight />
                </button>
              );
            })}
          </div>
        )}
        {ready && spoken.trim() && (
          <button
            disabled={busy}
            onClick={() => {
              promptSet(spoken);
              B("");
              panelSet(true);
            }}
          >
            <Sparkles />
            Review in Ask Nexus
          </button>
        )}
        <h3>Try saying</h3>
        {[
          "Open Calendar",
          "Add a task call Sam tomorrow",
          "I spent $25 on groceries",
          "Add event lunch Friday at 1 PM",
          "Add note trip ideas",
          "Add note book a trip",
          "Change groceries amount to 30",
          "Move lunch to Monday",
        ].map((x) => (
          <button key={x} onClick={() => speak(x)}>
            {x}
          </button>
        ))}
      </div>
    );
  }
  function editor() {
    const k = row.kind,
      keys = (
        k === "Journal" && row.mood
          ? "mood"
          : fields[k] || (units[k] ? "amount" : "")
      )
        .split(" ")
        .filter(Boolean);
    const patch = (key: string, v: string) => R({ ...row, [key]: v });
    const choices: Record<string, string[]> = {
      priority: ["High", "Medium", "Low"],
      status:
        k === "Rule" ? ["Active", "Paused"] : ["To do", "In progress", "Done"],
      repeat: ["Once", "Daily", "Weekly", "Monthly", "Yearly"],
      period: ["Monthly", "Annual", "Short term", "Long term"],
      action: [
        "Notify",
        "Budget alert",
        "Financial summary",
        "Goal report",
        "AI daily briefing",
        "AI weekly review",
      ],
    };
    const labels: Row = {
      title: k === "Expense" ? "What it was" : "title",
      date: k === "Task" ? "Due date" : "Date",
      category: "Category",
      body: "Notes · Markdown",
      days: "Days (0 Sun – 6 Sat, blank for all)",
      account: "Account name",
      duration: "Minutes",
      amount:
        k === "Rule"
          ? "Budget alert threshold"
          : units[k] || (k === "Account" ? "Opening balance" : "Amount"),
      project: "Project or goal",
      link: "Linked note title",
      mood: "Previous journal mood",
      cost: "Total cost basis",
      contribution: "Monthly contribution",
      progress: "Progress %",
      subtasks:
        k === "Note"
          ? "Checklist · one item per line"
          : "Subtasks · one per line",
    };
    const input = (key: string) => {
      const numeric = [
        "amount",
        "progress",
        "target",
        "duration",
        "units",
        "cost",
        "contribution",
      ].includes(key);
      return (
        <label key={key}>
          {labels[key] || key}
          {choices[key] ? (
            options(
              row[key] || choices[key][0],
              choices[key],
              (v) => patch(key, v),
              key,
            )
          ) : ["subtasks", "answer", "body"].includes(key) ? (
            <textarea
              value={row[key] || ""}
              onChange={(e) => patch(key, e.target.value)}
            />
          ) : (
            <input
              type={
                numeric
                  ? "number"
                  : ["date", "time", "url"].includes(key)
                    ? key
                    : "text"
              }
              step={numeric ? "any" : undefined}
              min={numeric && k !== "Account" ? 0 : undefined}
              max={key === "progress" ? 100 : undefined}
              required={
                ["title", "date"].includes(key) ||
                (numeric && key === "amount" && k !== "Rule" && k !== "Workout")
              }
              value={row[key] || ""}
              onChange={(e) => patch(key, e.target.value)}
            />
          )}
        </label>
      );
    };
    const simple = k === "Task" || k === "Expense";
    const basicFields =
      k === "Task" ? ["date"] : ["amount", "category", "date"];
    const extraFields = (
      <>
        {!row.id &&
          options(k, activeKinds, (v) => create(v, row.date), "Record type")}
        <details>
          <summary>
            <Mic size={16} /> Dictate a field
          </summary>
          <p>
            Say the field and value, such as “category food”, “title lunch” or
            “date Friday”. Review before saving.
          </p>
          <Voice
            append={(text) => {
              const changed = changeField(row, text);
              if (changed) R(changed);
              else
                toast("Could not match a field. Try the keyboard microphone.");
            }}
          />
        </details>
        {!simple && input("title")}
        {k === "Note" && <NoteEditor row={row} set={R} />}
        <div className="fields">
          {[
            "date",
            "category",
            ...keys.filter((x) => !["file", "subtasks", "answer"].includes(x)),
          ]
            .filter((key) => !simple || !basicFields.includes(key))
            .map(input)}
        </div>
        {k !== "Note" && keys.includes("file") && (
          <>
            <label>
              Attachment · max 3 MB
              <input
                type="file"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 3000000) return toast("File too large");
                  const reader = new FileReader();
                  reader.onload = () =>
                    R({
                      ...row,
                      file: String(reader.result),
                      filename: file.name,
                    });
                  reader.readAsDataURL(file);
                }}
              />
            </label>
            {row.file &&
              (row.file.startsWith("data:") ||
                isStoredAttachment(row.file)) && (
                <a download={row.filename} href={row.file}>
                  Download {row.filename}
                </a>
              )}
          </>
        )}
        {row.url && /^https?:\/\//i.test(row.url) && (
          <a target="_blank" rel="noreferrer" href={row.url}>
            Open resource
          </a>
        )}
        {row.link &&
          rows("Note")
            .filter((x) => x.title === row.link)
            .map(item)}
        {k !== "Note" && keys.includes("subtasks") && (
          <>
            {input("subtasks")}
            {row.subtasks?.split("\n").map((s, i) => (
              <label className="line" key={i}>
                <input
                  type="checkbox"
                  checked={list(row.checked).includes(s)}
                  onChange={() => patch("checked", toggle(row.checked, s))}
                />
                {s}
              </label>
            ))}
          </>
        )}
        {keys.includes("answer") && (
          <details>
            <summary>Reveal answer</summary>
            {input("answer")}
          </details>
        )}
        {k !== "Note" && (
          <>
            <div className="tools">
              {["Bold", "Italic", "Heading", "List"].map((label, i) => (
                <button
                  type="button"
                  key={label}
                  onClick={(e) => {
                    const field = e.currentTarget
                      .closest("form")!
                      .querySelectorAll("textarea");
                    const area = field[field.length - 1],
                      a = area.selectionStart,
                      b = area.selectionEnd,
                      mark = ["**", "*", "## ", "- "][i];
                    patch(
                      "body",
                      area.value.slice(0, a) +
                        mark +
                        (area.value.slice(a, b) || label) +
                        (i < 2 ? mark : "") +
                        area.value.slice(b),
                    );
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            {input("body")}
            {row.body && (
              <Markdown skipHtml disallowedElements={["img"]}>
                {row.body}
              </Markdown>
            )}
          </>
        )}
      </>
    );
    return (
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (e.currentTarget.querySelector(".noteEdit[aria-busy=true]"))
            return toast("Wait for attachments to finish loading");
          if (row.days && !/^[0-6, ]+$/.test(row.days))
            return toast("Use weekday numbers 0–6");
          if (!row.title.trim()) return toast("Enter a title");
          if (
            ((modules.Finance.includes(k) && (k !== "Expense" || !!row.id)) ||
              k === "Rule") &&
            !confirm("Save this " + k + "?")
          )
            return;
          if (
            await put({
              ...row,
              done: row.status === "Done" ? "yes" : "",
              status: keys.includes("status") ? row.status : "",
            })
          )
            B("");
        }}
      >
        {simple && (
          <>
            {input("title")}
            <div className="fields">{basicFields.map(input)}</div>
          </>
        )}
        {simple ? (
          <details className="editorOptions" key={k + (row.id || "")}>
            <summary>More options</summary>
            {extraFields}
          </details>
        ) : (
          extraFields
        )}
        <footer className={k === "Note" ? "noteActions" : undefined}>
          <button
            type="button"
            title={k === "Note" ? "Pin note" : "Favorite"}
            aria-pressed={row.favorite === "yes"}
            onClick={() =>
              patch("favorite", row.favorite === "yes" ? "" : "yes")
            }
          >
            <Star fill={row.favorite === "yes" ? "currentColor" : "none"} />
          </button>
          {row.id && (
            <button
              type="button"
              onClick={async () => {
                if (
                  confirm("Delete this record?") &&
                  (await save(
                    { records: records.filter((r) => r.id !== row.id) },
                    "Deleted",
                  ))
                )
                  B("");
              }}
            >
              <Trash2 />
              Delete
            </button>
          )}
          <button className="primary">Save {k}</button>
        </footer>
      </form>
    );
  }
  const ready = !localMode && providers.includes(p.provider) && !!p.model;
  async function ask(question: string) {
    if (!question.trim() || busy || !data) return;
    W(true);
    S("Thinking…");
    try {
      const res = await api("ask", { question });
      if (!res.ok) throw Error();
      let text = "";
      for await (const chunk of res.body!.pipeThrough(
        new TextDecoderStream(),
      )) {
        text += chunk;
        S(text);
      }
      if (
        current.current?.chat !== data.chat ||
        current.current?.prefs.provider !== p.provider
      ) {
        S("Conversation or provider changed. Response discarded.");
        return;
      }
      if (
        !(await save(
          {
            chat: [
              ...data.chat,
              { role: "user", text: question },
              { role: "assistant", text },
            ],
          },
          "",
        ))
      )
        return;
      S("");
      promptSet("");
    } catch {
      S(
        "Request failed. Check your provider credentials, permissions and model ID.",
      );
    } finally {
      W(false);
    }
  }
  function assistant() {
    return (
      <>
        <button onClick={() => voiceCommand(promptText)}>
          <Mic />
          Voice command
        </button>
        <small>Local suggestions · {page}</small>
        {tasks
          .filter((t) => !done(t))
          .slice(0, 1)
          .map((t) => (
            <button
              key={t.id}
              onClick={() =>
                edit({
                  kind: "Block",
                  date: today,
                  title: t.title,
                  duration: "30",
                  category: t.category || "",
                })
              }
            >
              Schedule 30 min · {t.title}
            </button>
          ))}
        {!goalsHidden &&
          rows("Goal")
            .filter((g) => +g.target > +g.amount)
            .slice(0, 1)
            .map((g) => (
              <button
                key={g.id}
                onClick={() =>
                  edit({
                    kind: "Task",
                    title: "Next step for " + g.title,
                    project: g.title,
                    date: today,
                    priority: "Medium",
                    status: "To do",
                  })
                }
              >
                Plan next step · {g.title}
              </button>
            ))}
        {rows("Bill")
          .filter((b) => b.date >= today && b.date <= day(7))
          .map((b) => (
            <button
              key={b.id}
              onClick={() =>
                edit({
                  kind: "Reminder",
                  title: "Pay " + b.title,
                  date: b.date,
                })
              }
            >
              Remind me · {b.title}
            </button>
          ))}
        <details>
          <summary>Personal memory</summary>
          <p>{p.memory || "No memory saved."}</p>
          <button
            onClick={() => {
              const memory = prompt(
                "Memory is included in future AI requests",
                p.memory || "",
              );
              if (memory !== null) pref("memory", memory);
            }}
          >
            Edit memory
          </button>
        </details>
        {!ready ? (
          <>
            {localMode && (
              <>
                <h3>Today at a glance</h3>
                <p>
                  {finished} open priorities · {schedule.length} scheduled
                  events
                </p>
                {tasks
                  .filter((r) => !done(r))
                  .slice(0, 3)
                  .map((r) => task(r))}
              </>
            )}
            <textarea
              placeholder="Capture a thought…"
              value={promptText}
              onChange={(e) => promptSet(e.target.value)}
            />
            <CloudGemma text={promptText} />
            <Voice
              append={(text) =>
                promptSet((x) => [x, text].filter(Boolean).join(" "))
              }
            />
            {promptText.trim() && (
              <button onClick={() => voiceCommand(promptText)}>
                Review as command
              </button>
            )}

            <div className="tools">
              {["Task", "Note", "Event"].map((kind) => (
                <button
                  disabled={!promptText.trim()}
                  key={kind}
                  onClick={() =>
                    edit({
                      kind,
                      title: promptText,
                      date: today,
                      priority: "Medium",
                    })
                  }
                >
                  + {kind}
                </button>
              ))}
            </div>
            <p>
              {localMode
                ? "This summary uses local counts. Use Gemma online above for cloud questions."
                : "Choose a configured provider, model and record permissions."}
            </p>
            <button
              onClick={() => {
                panelSet(false);
                go("Integrations");
              }}
            >
              Integration settings <ChevronRight />
            </button>
          </>
        ) : (
          <>
            {data!.chat.map(({ role, text }, i) => {
              let proposal: Row | undefined, chart;
              try {
                const points = JSON.parse(
                  text.split("```chart")[1].split("```")[0],
                );
                if (Object.values(points).every(Number.isFinite))
                  chart = (
                    <Chart
                      values={Object.values(points)}
                      labels={Object.keys(points)}
                    />
                  );
              } catch {
                /* Plain text replies have no structured block. */
              }
              try {
                const r = JSON.parse(text.split("```json")[1].split("```")[0]);
                if (
                  kinds.includes(r.kind) &&
                  p["allow" + r.kind] === "yes" &&
                  typeof r.title === "string"
                ) {
                  const original = records.find(
                    (x) => x.id === r.id && x.kind === r.kind,
                  );
                  proposal = {
                    date: today,
                    ...original,
                    kind: r.kind,
                    title: r.title,
                    body: String(r.body ?? original?.body ?? ""),
                    ...Object.fromEntries(
                      (fields[r.kind] || "")
                        .split(" ")
                        .filter(
                          (key) =>
                            [
                              "priority",
                              "time",
                              "duration",
                              "project",
                              "amount",
                              "account",
                              "target",
                              "subtasks",
                            ].includes(key) && typeof r[key] === "string",
                        )
                        .map((key) => [key, r[key]]),
                    ),
                    ...(typeof r.date === "string" ? { date: r.date } : {}),
                  };
                }
              } catch {
                /* Plain text replies have no structured block. */
              }
              return (
                <div key={i}>
                  <strong>{role === "user" ? name : "Nexus"}</strong>
                  <Markdown skipHtml disallowedElements={["img", "a"]}>
                    {chart ? text.replace(/`{3}chart[\s\S]*?`{3}/, "") : text}
                  </Markdown>
                  {chart}
                  {role === "assistant" && proposal && (
                    <button onClick={() => edit(proposal!)}>
                      Review {proposal.id ? "update" : "new record"}
                    </button>
                  )}
                </div>
              );
            })}
            {stream && <p aria-live="polite">{stream}</p>}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                ask(promptText);
              }}
            >
              <textarea
                placeholder="Ask about your workspace…"
                value={promptText}
                disabled={busy}
                onChange={(e) => promptSet(e.target.value)}
              />
              <Voice
                append={(text) =>
                  promptSet((x) => [x, text].filter(Boolean).join(" "))
                }
              />
              <button disabled={busy} className="primary">
                <Sparkles />
                Send
              </button>
            </form>
            {[
              "Prepare my daily briefing",
              "Summarize my week",
              "Analyze my spending",
              "Suggest my next steps in " + page,
            ].map((x) => (
              <button key={x} disabled={busy} onClick={() => ask(x)}>
                {x}
              </button>
            ))}
          </>
        )}
      </>
    );
  }
  const hour = now.getHours(),
    finished = tasks.filter((r) => !done(r)).length;
  function personalHome() {
    const visible = (section: string) => !list(p.hidden).includes(section);
    const sumToday = (kind: string) =>
      total(rows(kind).filter((r) => r.date === today));
    const next = schedule
      .filter(
        (r) =>
          r.time &&
          r.time >= now.toTimeString().slice(0, 5) &&
          !(r.kind === "Task" && done(r)),
      )
      .slice(0, 1);
    const expenses = rows("Expense");
    const amounts = week.map((d) =>
      total(expenses.filter((r) => r.date === d)),
    );
    const peak = Math.max(1, ...amounts);
    return (
      <div className="osGrid">
        {visible("Finance") && (
          <button className="osCard spendingOS" onClick={() => go("Finance")}>
            <strong>
              <Wallet />
              Spending<small>7 days</small>
            </strong>
            <b className="osValue">{money(sumToday("Expense"))}</b>
            <small>Today</small>
            <div className="osBars">
              {week.map((d, i) => (
                <span
                  key={d}
                  title={fmt(d) + " · " + money(amounts[i])}
                  aria-label={fmt(d) + " " + money(amounts[i])}
                >
                  <i
                    style={{
                      height: Math.max(3, (amounts[i] / peak) * 100) + "%",
                    }}
                  />
                  {d.slice(-2)}
                </span>
              ))}
            </div>
          </button>
        )}
        {visible("Calendar") && phone && (
          <button className="osCard nextOS" onClick={() => go("Calendar")}>
            <strong>
              <Clock3 />
              Up next
            </strong>
            <b className="osValue">
              {next.length ? clock(next[0].time) : "Free"}
            </b>
            <small>{next[0]?.title || "No upcoming events"}</small>
          </button>
        )}
        {visible("Productivity") && (
          <section className="osCard prioritiesOS">
            <strong>
              <SquareCheckBig />
              Priorities
              <button
                aria-label="View priorities"
                onClick={() => go("Productivity")}
              >
                {finished} left <ChevronRight />
              </button>
            </strong>
            {tasks.length ? (
              tasks.slice(0, 4).map((r) => task(r))
            ) : (
              <button className="empty" onClick={() => create("Task")}>
                <Plus />
                Add your first task
              </button>
            )}
          </section>
        )}
        {!phone && visible("Calendar") && (
          <section className="osCard agendaOS">
            <strong>
              <CalendarDays />
              Today’s agenda
              <button aria-label="View agenda" onClick={() => go("Calendar")}>
                <ArrowUpRight />
              </button>
            </strong>
            {schedule.length ? (
              events(schedule.slice(0, 4))
            ) : (
              <button className="empty" onClick={() => create("Event")}>
                <Plus />
                Add an event
              </button>
            )}
          </section>
        )}
        <section className="osCard askOS">
          <button onClick={() => open("Ask Nexus")}>
            <svg viewBox="0 0 220 160" aria-hidden="true">
              <defs>
                <linearGradient id="orb">
                  <stop stopColor="#696bff" />
                  <stop offset=".6" stopColor="#449dff" />
                  <stop offset="1" stopColor="#8bf3ff" />
                </linearGradient>
              </defs>
              {Array.from({ length: 38 }, (_, k) => (
                <ellipse
                  key={k}
                  cx="110"
                  cy="80"
                  rx="56"
                  ry={27 + 9 * Math.cos(0.21 * k)}
                  transform={"rotate(" + k * 4.7 + " 110 80)"}
                  stroke="url(#orb)"
                  opacity=".67"
                  fill="none"
                  strokeWidth=".85"
                />
              ))}
            </svg>
            Ask Nexus
          </button>
          <button aria-label="Voice command" onClick={() => voiceCommand()}>
            <Mic />
            {!phone && "Voice command"}
          </button>
        </section>
      </div>
    );
  }
  return (
    <div
      className={
        "app " +
        (panel ? "withPanel " : "") +
        (collapsed ? "compact " : "") +
        (mobile ? "mobile " : "") +
        (p.theme === "Light" ? "light" : "")
      }
      style={p.accent ? ({ "--accent": p.accent } as React.CSSProperties) : {}}
    >
      {mobile && <div className="shade" onClick={() => H(false)} />}
      <aside>
        <div className="brand">
          <KeelMark />
          <span>Nexus</span>
          <button
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => (window.innerWidth < 901 ? H(false) : C(!collapsed))}
          >
            <PanelLeft />
          </button>
        </div>
        <nav>
          {order
            .filter((x) => !list(p.hidden).includes(x))
            .map((x, i) => (
              <React.Fragment key={x}>
                {(i === 1 || x === "Analytics") && (
                  <small>{i === 1 ? "Workspace" : "System"}</small>
                )}
                {nav(x)}
              </React.Fragment>
            ))}
        </nav>
        <div className="bottom">
          {nav("Integrations")}
          {nav("Settings")}
          <button
            title="Profile"
            className="profile"
            onClick={() => open("Profile")}
          >
            <b>
              {name
                .split(" ")
                .map((s) => s[0])
                .join("")
                .slice(0, 2)}
            </b>
            <span>
              {name}
              <small>
                {cloud
                  ? "Supabase"
                  : localMode
                    ? "On this device"
                    : "Private workspace"}
              </small>
            </span>
            <ChevronDown />
          </button>
        </div>
      </aside>
      <main>
        <div className={page === "Overview" ? "top osTop" : "top"}>
          <button className="hamb" onClick={() => H(true)} aria-label="Menu">
            <Menu />
          </button>
          {page === "Overview" && <KeelMark className="overviewMark" />}
          {page === "Overview" ? (
            <div className="osGreeting">
              <b>
                {hour < 12 ? "Morning" : hour < 18 ? "Afternoon" : "Evening"},{" "}
                {name.split(" ")[0]}
              </b>
              <small>
                {now.toLocaleDateString(
                  p.format === "DD/MM" ? "en-GB" : "en-US",
                  { weekday: "long", month: "long", day: "numeric" },
                )}
              </small>
            </div>
          ) : (
            <b className="desktopTitle">{page}</b>
          )}
          <b className="phoneBrand">
            <KeelMark />
            Nexus
          </b>
          <span className="grow" />
          <button onClick={() => open("Search")} aria-label="Search">
            <Search />
            <span>Search</span>
            <kbd>⌘ K</kbd>
          </button>
          <button
            aria-label="Notifications"
            onClick={() => open("Notifications")}
          >
            <Bell />
            {alertCount || ""}
          </button>
          {page !== "Overview" && (
            <button
              className="micButton"
              title="Voice command"
              aria-label="Voice command"
              onClick={() => voiceCommand()}
            >
              <Mic />
            </button>
          )}
          <button
            aria-label="Ask Nexus"
            className="ask"
            onClick={() => open("Ask Nexus")}
          >
            <Sparkles />
            <span>Ask Nexus</span>
          </button>
          <button
            className="primary"
            onClick={() => open("Quick create")}
            aria-label="Quick create"
          >
            <Plus />
            <span>Quick add</span>
          </button>
        </div>
        <div className="content">
          {updateReady && (
            <p role="status">
              Nexus update ready. Save any edits first.{" "}
              <button onClick={() => location.reload()}>Load update</button>
            </p>
          )}
          {page === "Overview" ? (
            <>
              <Briefing
                records={records}
                today={today}
                money={money}
                edit={edit}
                tasks={tasks.filter((t) => !done(t))}
                schedule={schedule}
              />
              {personalHome()}
              {!phone && (
                <>
                  <header className="section">
                    <h2>My overview</h2>
                    <button onClick={() => open("Customize")}>
                      <SlidersHorizontal />
                      Customize
                    </button>
                  </header>
                  <details className="osWidgets">
                    <summary>More widgets</summary>
                    <Dashboard
                      prefs={p}
                      save={(prefs) => save({ prefs })}
                      items={layout
                        .map((name) => ({ name, node: widget(name) }))
                        .filter((i) => i.node)}
                    />
                  </details>
                </>
              )}
            </>
          ) : (
            <>
              <header className="section">
                <h2>{page}</h2>
                {cats[page] && (
                  <button
                    className="primary"
                    onClick={() => create(kind === "All" ? types[0] : kind)}
                  >
                    <Plus />
                    New {kind === "All" ? types[0] : kind}
                  </button>
                )}
              </header>
              {page === "Settings"
                ? settings()
                : page === "Integrations"
                  ? integrations()
                  : page === "Analytics"
                    ? analytics()
                    : workspace()}
            </>
          )}
        </div>
      </main>
      {panel && (
        <section className="assistantPanel" aria-label="Nexus assistant">
          <header>
            <Sparkles />
            <h3>Ask Nexus</h3>
            <button
              aria-label="Close assistant"
              onClick={() => panelSet(false)}
            >
              <X />
            </button>
          </header>
          {assistant()}
        </section>
      )}
      {modal ? (
        <Dialog
          title={
            modal === "Voice command" &&
            import.meta.env.VITE_DEVICE_ONLY === "true"
              ? "Ask Nexus"
              : modal
          }
          close={() => B("")}
        >
          {popup}
          {modal === "Voice command" || modal === "Ask Nexus" ? (
            commandPanel()
          ) : modal === "Profile" ? (
            <>
              <p>
                {name} ·{" "}
                {cloud
                  ? "Stored in Supabase"
                  : localMode
                    ? "Stored on this device"
                    : "Private workspace"}
              </p>
              <button onClick={() => go("Settings")}>Settings</button>
              {import.meta.env.VITE_DEVICE_ONLY !== "true" && (
                <button
                  onClick={async () => {
                    if (localMode) {
                      localStorage.removeItem("asterMode");
                    } else await api("logout", {});
                    location.reload();
                  }}
                >
                  {localMode ? "Check for server workspace" : "Sign out"}
                </button>
              )}
            </>
          ) : modal === "Search" || modal === "Quick create" ? (
            <>
              {search}
              {modal === "Search" &&
                [...order, "Settings", "Integrations"]
                  .filter((x) => !list(p.hidden).includes(x))
                  .filter((x) => x.toLowerCase().includes(query.toLowerCase()))
                  .map(nav)}
              {modal === "Search" ? (
                records
                  .filter((r) => visibleKind(r.kind) && matches(r))
                  .map(item)
              ) : (
                <div className="fields">
                  {activeKinds
                    .filter((x) =>
                      x.toLowerCase().includes(query.toLowerCase()),
                    )
                    .map((x) => (
                      <button key={x} onClick={() => create(x)}>
                        <Plus />
                        {x}
                      </button>
                    ))}
                </div>
              )}
            </>
          ) : modal === "Customize" ? (
            [...layout, ...widgets.filter((x) => !layout.includes(x))]
              .filter((x) => !goalsHidden || !["Goals", "Habits"].includes(x))
              .map((x) => arrange(x, layout, "layout"))
          ) : modal === "Notifications" ? (
            <>
              {import.meta.env.VITE_DEVICE_ONLY === "true" ? (
                <Push records={records} today={today} />
              ) : (
                !alerts.length && <p>No new alerts</p>
              )}
              {alerts.map((a) => (
                <p key={a.key}>{a.body}</p>
              ))}
              {!!alertCount && (
                <button
                  onClick={async () => {
                    if ((await api("seen", {})).ok)
                      L(alerts.map((a) => ({ ...a, seen: "1" })));
                  }}
                >
                  Mark all read
                </button>
              )}
            </>
          ) : (
            editor()
          )}
        </Dialog>
      ) : (
        popup
      )}
    </div>
  );
}
const preview =
  new Map([
    ["/previews.html", "today"],
    ["/tiles.html", "tiles"],
    ["/agenda.html", "agenda"],
  ]).get(location.pathname) ??
  new URLSearchParams(location.search).get("mobile");
const dashboard =
  preview && ["today", "tiles", "agenda"].includes(preview) ? (
    <MobilePreview mode={preview} />
  ) : (
    <App />
  );
createRoot(document.getElementById("root")!).render(
  import.meta.env.VITE_NEXUS_PRIVATE === "true" ? (
    <Access>{dashboard}</Access>
  ) : (
    dashboard
  ),
);
