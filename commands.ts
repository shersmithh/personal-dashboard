import { expenseCategory } from "./expense";
import { parse } from "chrono-node/en";
import { day, fields, units, type Row } from "./model";

export type Plan = { page?: string; drafts: Row[]; message: string };
const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const capitalize = (s: string) => s[0]?.toUpperCase() + s.slice(1);
const aliases: Row = {
  tasks: "Productivity",
  notes: "Notes",
  home: "Overview",
  schedule: "Calendar",
  money: "Finance",
};
const fieldNames: Row = {
  value: "amount",
  balance: "amount",
  price: "amount",
  name: "title",
  notes: "body",
  description: "body",
  deadline: "date",
  "due date": "date",
  "cost basis": "cost",
  "monthly contribution": "contribution",
};
const numberPattern =
  /[-+]?[$£€]?\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:dollars?|pounds?|euros?))?/i;
function number(text: string) {
  return text.match(numberPattern)?.[0].replace(/[^\d.+-]/g, "");
}
function timing(text: string) {
  const found = parse(text, new Date(), { forwardDate: true })[0];
  const values: Row = {};
  if (found) {
    const date = found.start.date();
    if (found.start.isCertain("day") || found.start.isCertain("weekday"))
      values.date = day(0, date);
    if (found.start.isCertain("hour"))
      values.time = date.toTimeString().slice(0, 5);
  }
  return { values, rest: found ? text.replace(found.text, " ").trim() : text };
}
function keys(kind: string) {
  return [
    "title",
    "date",
    "category",
    "body",
    ...(fields[kind] || (units[kind] ? "amount" : ""))
      .split(" ")
      .filter(Boolean),
  ];
}
export function changeField(row: Row, command: string): Row | null {
  const text = command
    .replace(/^(?:set|update|change)\s+(?:the )?/i, "")
    .replace(/[.!?]+$/, "")
    .trim();
  const label = [...Object.keys(fieldNames), ...keys(row.kind)]
    .sort((a, b) => b.length - a.length)
    .find((x) => text.toLowerCase().startsWith(x + " "));
  if (!label) return null;
  const field = fieldNames[label] || label;
  if (!keys(row.kind).includes(field) || field === "file") return null;
  let value = text
    .slice(label.length)
    .trim()
    .replace(/^(to|is) /i, "");
  if (["date", "time"].includes(field)) value = timing(value).values[field];
  if (
    [
      "amount",
      "target",
      "progress",
      "cost",
      "units",
      "contribution",
      "duration",
    ].includes(field)
  )
    value = number(value) || "";
  if (["priority", "status", "repeat", "period"].includes(field))
    value = capitalize(value.toLowerCase());
  if (!value) return null;
  return { ...row, [field]: value };
}
export function plan(
  raw: string,
  records: Row[],
  kinds: string[],
  pages: string[],
): Plan {
  const fail = (message: string) => ({ drafts: [], message });
  const command = raw
    .trim()
    .replace(/^(?:hey )?(?:nexus|aster)[, ]+/i, "")
    .replace(/^please /i, "")
    .replace(/[.!?]+$/, "");
  const nav = command.match(
    /^(?:open|go to|show(?: me)?|switch to) (?:my )?(.+)$/i,
  );
  if (nav) {
    const name = normalize(nav[1].replace(/ tab$/i, ""));
    const page = pages.find(
      (x) => normalize(x) === name || x === aliases[name],
    );
    return page
      ? { page, drafts: [], message: "Open " + page }
      : fail("Name an available section, like Calendar.");
  }
  const update = command.match(
    /^(change|set|update|move|reschedule|rename|mark|complete|edit) (?:my |the )?(.+)$/i,
  );
  if (update) {
    const verb = update[1].toLowerCase();
    const parts = update[2].split(/\s+to\s+/i);
    let subject = parts
      .shift()!
      .replace(/ (?:as )?(?:done|complete|completed)$/i, "");
    const value = parts.join(" to ");
    const field = subject.match(
      /\s+(category|amount|balance|priority|status|progress|price|deadline|time|duration|target|notes|title)$/i,
    )?.[1];
    if (field) subject = subject.slice(0, -field.length).trim();
    const target = normalize(subject);
    const matches = records.filter(
      (r) =>
        kinds.includes(r.kind) &&
        [r.title, r.kind, r.kind + " " + r.title, r.title + " " + r.kind].some(
          (x) => normalize(x) === target,
        ),
    );
    const drafts: Row[] = [];
    for (const row of matches) {
      let draft: Row | null = null;
      if (verb === "edit" && !value) draft = row;
      else if (
        ["complete", "mark"].includes(verb) &&
        row.kind === "Task" &&
        (!row.repeat || row.repeat === "Once")
      )
        draft = { ...row, status: "Done", done: "yes" };
      else if (["move", "reschedule"].includes(verb)) {
        const { values } = timing(value);
        if (
          Object.keys(values).length &&
          (!values.time || keys(row.kind).includes("time"))
        )
          draft = { ...row, ...values };
      } else if (value) {
        const key =
          field ||
          (verb === "rename"
            ? "title"
            : keys(row.kind).includes("amount")
              ? "amount"
              : keys(row.kind).includes("progress")
                ? "progress"
                : "date");
        draft = changeField(row, key + " to " + value);
      }
      if (draft) drafts.push(draft);
    }
    return {
      drafts,
      message:
        drafts.length > 1
          ? "Choose the matching record"
          : drafts.length
            ? "Review change"
            : "Try “Edit” followed by the exact record title, or open a record and dictate a field.",
    };
  }
  const spoken = command.replace(
    /^(?:i )?(?:add|record|create|log|schedule|make|new)\s+(?:a |an |new )?/i,
    "",
  );
  const expenseLead = /^(?:i )?(?:spent|paid)\s+/i;
  const expense = expenseLead.test(spoken);
  const reminder = /^remind me\b/i.test(spoken);
  const purchase = spoken.replace(expenseLead, "");
  const expenseAmount = expense
    ? (purchase.match(
        /^\s*[-+]?[$£€]?\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:dollars?|pounds?|euros?))?(?![\w./-])/i,
      )?.[0] ??
      purchase.match(
        /(?:[$£€]\s*\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s+(?:dollars?|pounds?|euros?)\b)/i,
      )?.[0])
    : "";
  const amount = expense ? number(expenseAmount || "") : number(spoken);
  const plain = spoken.replace(numberPattern, " ").replace(/\s+/g, " ").trim();
  const kind = expense
    ? "Expense"
    : reminder
      ? "Reminder"
      : kinds
          .slice()
          .sort((a, b) => b.length - a.length)
          .find((k) =>
            [spoken, plain].some(
              (t) =>
                normalize(t) === normalize(k) ||
                normalize(t).startsWith(normalize(k) + " ") ||
                normalize(t).endsWith(" " + normalize(k)),
            ),
          );
  if (!kind || !kinds.includes(kind))
    return fail("Start with a record type, like “Add task call Sam tomorrow”.");
  const row: Row = { kind, date: day(), title: "" };
  if (kind === "Rule") {
    row.status = "Active";
    row.action = "Notify";
  }
  let title = spoken.replace(/^(?:(?:i )?(?:spent|paid)|remind me)\s*/i, "");
  if (keys(kind).includes("amount") && amount) {
    row.amount = amount;
    title = expense
      ? purchase.replace(expenseAmount || "", " ")
      : title.replace(numberPattern, " ");
  }
  if (keys(kind).includes("duration")) {
    const length = spoken.match(/(\d+)\s*(minutes?|mins?|hours?)\b/i);
    if (length) {
      row.duration = String(
        Number(length[1]) *
          (length[2].toLowerCase().startsWith("hour") ? 60 : 1),
      );
      if (kind === "Workout") delete row.amount;
      title = spoken.replace(length[0], " ");
    }
  }
  const literal = [
    "Note",
    "Journal",
    "Reflection",
    "Idea",
    "Study note",
  ].includes(kind);
  if (!literal) {
    const { values, rest } = timing(title);
    if (values.date) row.date = values.date;
    if (values.time && keys(kind).includes("time")) row.time = values.time;
    if (values.date || row.time) title = rest;
  }
  title = title.trim();
  if (title.toLowerCase().startsWith(kind.toLowerCase()))
    title = title.slice(kind.length);
  else if (title.toLowerCase().endsWith(" " + kind.toLowerCase()))
    title = title.slice(0, -kind.length);
  title = title
    .trim()
    .replace(/^(?:for|on|to|at|from|called|named)\s+/i, "")
    .replace(/\s+(?:on|at|due|for)$/i, "")
    .trim();
  if (kind === "Task") {
    row.priority = /\bhigh priority\b/i.test(title)
      ? "High"
      : /\blow priority\b/i.test(title)
        ? "Low"
        : "Medium";
    row.status = "To do";
    title = title.replace(/\b(?:high|medium|low) priority\b/i, "").trim();
  }
  if (keys(kind).includes("repeat"))
    row.repeat =
      kind === "Birthday"
        ? "Yearly"
        : ["Subscription", "Bill"].includes(kind)
          ? "Monthly"
          : "Once";
  row.title = title ? capitalize(title) : kind;
  if (literal) row.body = title;
  if (kind === "Expense") {
    if (!amount || +amount <= 0 || !Number.isFinite(+amount))
      return fail(
        "Include a positive amount, such as “I spent 24 dollars at Target”.",
      );
    if (
      /\b(?:and|then)\b.*(?:[$£€]\s*\d|\b\d+\s*(?:dollars?|pounds?|euros?)\b|\b(?:spent|paid|add|log|record)\b)/i.test(
        title,
      )
    )
      return fail(
        "Review one expense at a time or send the whole request to Nexus.",
      );
    title = title.replace(/\s+for\s+(?=(?:at|from)\s)/i, " ");
    row.title = title ? capitalize(title) : kind;
    const parts = title.match(/^(.*?)\s+(?:at|from)\s+(.+)$/i);
    if (parts) {
      row.title = capitalize(parts[2]);
      row.body = parts[1];
    }
    row.category = expenseCategory(row, records, row.body);
  }
  return { drafts: [row], message: "Review new " + kind };
}
