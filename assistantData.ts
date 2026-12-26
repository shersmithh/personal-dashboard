import { fields, units, modules, day, at, type Row } from "./model";
export function owner(kind: string) {
  return (
    Object.keys(modules).find(
      (group) => group !== "Calendar" && modules[group].includes(kind),
    ) || (modules.Calendar.includes(kind) ? "Calendar" : kind)
  );
}
function keys(kind: string) {
  return [
    "title",
    "date",
    "category",
    "body",
    ...(Object.hasOwn(fields, kind)
      ? fields[kind]
      : Object.hasOwn(units, kind)
        ? "amount"
        : ""
    )
      .split(" ")
      .filter((k) => k && k !== "file"),
  ];
}
export function snapshot(
  records: Row[],
  kinds: string[],
  groups: string[],
  today: string,
  currency: string,
  query: string,
) {
  const allowed = records.filter(
    (r) => kinds.includes(r.kind) && groups.includes(owner(r.kind)),
  );
  const words = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 2);
  const score = (r: Row) =>
    words.reduce(
      (n, w) =>
        n +
        Number(
          [r.kind, r.title, r.category].join(" ").toLowerCase().includes(w),
        ),
      0,
    );
  const ranked = allowed
    .map((r) => ({ r, s: score(r) }))
    .sort((a, b) => b.s - a.s);
  const refs: Row[] = [];
  const rows = [];
  let size = 0;
  for (const { r } of ranked) {
    const item = {
      ref: refs.length + 1,
      kind: r.kind,
      ...Object.fromEntries(
        [...keys(r.kind), "done"]
          .filter((k) => r[k])
          .map((k) => [k, r[k].slice(0, 400)]),
      ),
    };
    size += JSON.stringify(item).length;
    if (size > 9500 || refs.length >= 60) break;
    refs.push(r);
    rows.push(item);
  }
  const months = [
    today.slice(0, 7),
    day(-1, at(today.slice(0, 7) + "-01")).slice(0, 7),
  ];
  const totals = groups.includes("Finance")
    ? months.map((month) => ({
        month,
        expenses:
          allowed
            .filter((r) => r.kind === "Expense" && r.date?.startsWith(month))
            .reduce(
              (sum, r) => sum + Math.round(Number(r.amount || 0) * 100),
              0,
            ) / 100,
      }))
    : undefined;
  const context = {
    today,
    currency,
    groups,
    rows,
    omitted: allowed.length - rows.length,
    totals,
    fields: Object.fromEntries(
      kinds
        .filter(
          (k) => Object.hasOwn(modules, owner(k)) || groups.includes(owner(k)),
        )
        .map((k) => [k, keys(k).slice(4).join(" ")]),
    ),
  };
  return { refs, context };
}
const choices: Record<string, string[]> = {
  priority: ["High", "Medium", "Low"],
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
export function proposals(
  raw: string,
  refs: Row[],
  kinds: string[],
  today: string,
) {
  const data = JSON.parse(
    raw.trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi, ""),
  );
  if (
    typeof data.answer !== "string" ||
    !Array.isArray(data.changes) ||
    data.changes.length > 8
  )
    throw Error();
  const used = new Set();
  const drafts = data.changes.map(
    (change: { kind: string; ref: number | null; values: Row }) => {
      const { kind, ref, values } = change;
      if (
        !kinds.includes(kind) ||
        !values ||
        typeof values !== "object" ||
        Array.isArray(values)
      )
        throw Error();
      const before = ref === null ? undefined : refs[ref - 1];
      if (
        ref !== null &&
        (!Number.isInteger(ref) || before?.kind !== kind || used.has(ref))
      )
        throw Error();
      if (before) used.add(ref);
      const permitted = keys(kind);
      const after: Row = before ? { ...before } : { kind, date: today };
      if (!before) {
        if (permitted.includes("priority")) after.priority = "Medium";
        if (permitted.includes("status"))
          after.status = kind === "Rule" ? "Paused" : "To do";
        if (permitted.includes("repeat"))
          after.repeat =
            kind === "Birthday"
              ? "Yearly"
              : ["Bill", "Subscription"].includes(kind)
                ? "Monthly"
                : "Once";
        if (kind === "Rule") after.action = "Notify";
      }
      for (const [key, value] of Object.entries(values)) {
        if (
          !permitted.includes(key) ||
          !["number", "string"].includes(typeof value)
        )
          throw Error();
        const v = String(value).trim();
        if (!v || v.length > 2000) throw Error();
        if (
          key === "date" &&
          (!/^\d{4}-\d\d-\d\d$/.test(v) || day(0, at(v)) !== v)
        )
          throw Error();
        if (key === "time" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v))
          throw Error();
        if (
          [
            "amount",
            "duration",
            "target",
            "contribution",
            "progress",
            "units",
            "cost",
          ].includes(key) &&
          (!/^-?\d+(\.\d+)?$/.test(v) || !Number.isFinite(+v))
        )
          throw Error();
        if (key === "url" && !/^https?:\/\//i.test(v)) throw Error();
        if (choices[key] && !choices[key].includes(v)) throw Error();
        if (key === "status") {
          if (
            !(
              kind === "Rule"
                ? ["Paused", "Active"]
                : ["To do", "In progress", "Done"]
            ).includes(v)
          )
            throw Error();
          if (kind === "Task" && before?.repeat && before.repeat !== "Once")
            throw Error();
          after.done = v === "Done" ? "yes" : "";
        }
        after[key] = v;
      }
      if (
        !after.title ||
        (!before &&
          permitted.includes("amount") &&
          !["Rule", "Workout", "Wishlist"].includes(kind) &&
          !after.amount)
      )
        throw Error();
      const changes = permitted.filter((k) => after[k] !== before?.[k]);
      if (!changes.length) throw Error();
      return { before, after, changes };
    },
  );
  return {
    answer: data.answer as string,
    drafts: drafts as { before?: Row; after: Row; changes: string[] }[],
  };
}
