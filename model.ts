export type Row = Record<string, string>;
export type State = {
  records: Row[];
  prefs: Row;
  chat: { role: string; text: string }[];
  version: number;
};
export const brainSections: Record<string, string[]> = {
  Notes: ["Note", "Study note", "Idea"],
  Journal: ["Journal", "Reflection"],
  Library: ["Bookmark", "Article", "Resource"],
  Books: ["Book"],
  Courses: ["Course", "Study", "Roadmap"],
  Skills: ["Skill", "Learning goal"],
  Flashcards: ["Flashcard"],
  Documents: ["Document", "Personal file"],
};
export function navigationPrefs(p: Row): Row {
  const rename = (x: string) =>
    x === "Health"
      ? "Health & Fitness"
      : ["Knowledge", "Learning"].includes(x)
        ? "Second Brain"
        : x;
  const hidden = list(p.hidden);
  if (!p.goalsVisibilitySet) hidden.push("Goals & Habits");
  const merged = hidden.includes("Knowledge") && hidden.includes("Learning");
  return {
    ...p,
    order: [...new Set(list(p.order).map(rename))].join("|"),
    hidden: [
      ...new Set(
        hidden
          .filter((x) => merged || !["Knowledge", "Learning"].includes(x))
          .map(rename),
      ),
    ].join("|"),
  };
}
export const modules: Record<string, string[]> = {
  Finance: [
    "Account",
    "Income",
    "Expense",
    "Budget",
    "Saving",
    "Investment",
    "Watchlist",
    "Asset",
    "Debt",
    "Bill",
    "Subscription",
    "Wishlist",
  ],
  Productivity: ["Task", "Project", "Inbox", "Reminder", "Focus", "Travel"],
  Calendar: [
    "Event",
    "Appointment",
    "Block",
    "Reminder",
    "Task",
    "Bill",
    "Subscription",
    "Birthday",
    "Travel",
    "Milestone",
  ],
  "Health & Fitness": [
    "Workout",
    "Weight",
    "Sleep",
    "Water",
    "Nutrition",
    "Calories",
    "Steps",
    "Mood",
    "Energy",
    "Health goal",
  ],
  "Goals & Habits": [
    "Goal",
    "Habit",
    "Milestone",
    "Achievement",
    "Review",
    "Bucket list",
    "Aspiration",
  ],
  "Second Brain": Object.values(brainSections).flat(),
  Automations: ["Rule"],
};
export const widgets = [
  "Priorities",
  "Schedule",
  "Finances",
  "Habits",
  "Goals",
  "Health",
  "Recent notes",
  "Reminders",
  "This week",
  "Activity",
];
export const day = (offset = 0, base = new Date()) => {
  const d = new Date(base);
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString("sv-SE");
};
export const at = (date: string) => new Date(date + "T12:00");
export const uid = () => crypto.randomUUID();
export function occurs(r: Row, d: string) {
  if (!r.date || d < r.date) return false;
  const date = at(d);
  if (r.days && !r.days.includes(String(date.getDay()))) return false;
  switch (r.repeat) {
    case "Daily":
      return true;
    case "Weekly":
      return date.getDay() === at(r.date).getDay();
    case "Monthly":
      return r.date.slice(-2) === d.slice(-2);
    case "Yearly":
      return r.date.slice(5) === d.slice(5);
    default:
      return d === r.date;
  }
}
export const list = (s = "") => s.split("|").filter(Boolean);
export const toggle = (s: string, v: string) =>
  list(s).includes(v)
    ? list(s)
        .filter((i) => i !== v)
        .join("|")
    : [...list(s), v].join("|");
export const total = (rows: Row[]) =>
  rows.reduce((a, r) => a + (Number(r.amount) || 0), 0);
export const fields: Row = {
  Task: "priority status project subtasks time duration repeat",
  Project: "status progress",
  Reminder: "time repeat",
  Event: "time duration repeat",
  Block: "time duration repeat",
  Appointment: "time duration repeat",
  Birthday: "repeat",
  Rule: "status time repeat action amount",
  Habit: "repeat days time",
  Goal: "period amount target",
  Milestone: "project status",
  Account: "amount",
  Income: "amount account",
  Expense: "amount account",
  Budget: "amount",
  Saving: "amount target contribution",
  Investment: "amount units cost",
  Watchlist: "amount units",
  Asset: "amount",
  Debt: "amount",
  Bill: "amount repeat time",
  Subscription: "amount repeat time",
  Note: "folder tags link",
  Bookmark: "url folder tags",
  Article: "url folder tags",
  Document: "file folder tags",
  "Personal file": "file",
  Aspiration: "period",
  "Bucket list": "status",
  Travel: "url",
  Focus: "duration project",
  Study: "duration project",
  Workout: "duration amount unit",
  Flashcard: "answer project",
  Resource: "url project",
  Book: "progress url",
  Skill: "progress",
  Course: "progress url",
  Roadmap: "progress",
  "Learning goal": "amount target",
  "Health goal": "amount target",
  "Study note": "project tags",
  Wishlist: "url amount",
};
export const units: Row = {
  Sleep: "hours",
  Weight: "kg",
  Steps: "steps",
  Mood: "/ 10",
  Energy: "/ 10",
  Nutrition: "grams",
  Calories: "kcal",
  Water: "liters",
};
export function seed(): State {
  const records: Row[] = [];
  function add(kind: string, title: string, extra: Row = {}, offset = 0) {
    records.push({ kind, title, date: day(offset), id: uid(), ...extra });
  }
  [
    "Review Q3 strategy deck",
    "Send feedback to Olivia",
    "Book flights to Lisbon",
    "Morning workout",
  ].forEach((title, i) =>
    add("Task", title, {
      priority: ["High", "Medium", "Low", "Medium"][i],
      done: i === 3 ? "yes" : "",
      status: i === 3 ? "Done" : "To do",
      category: ["Work", "Work", "Personal", "Health"][i],
    }),
  );
  ["Team standup", "Design review", "Lunch with Sam", "Pilates class"].forEach(
    (title, i) =>
      add("Event", title, {
        time: ["09:00", "10:30", "12:30", "17:00"][i],
        duration: ["30", "60", "60", "45"][i],
        category: ["Work", "Design", "Personal", "Health"][i],
      }),
  );
  ["Meditate", "Read 20 pages", "Move daily", "Drink water"].forEach(
    (title, i) =>
      add(
        "Habit",
        title,
        {
          repeat: "Daily",
          history: Array.from({ length: 30 }, (_, j) => j)
            .filter((j) => (j + i) % 4 !== 1)
            .map((j) => day(-j))
            .join("|"),
        },
        -35,
      ),
  );
  add("Account", "Checking", { amount: "22180" }, -100);
  for (let i = 90; i >= 0; i--) {
    add(
      "Expense",
      ["Groceries", "Lunch", "Metro", "Studio"][i % 4],
      {
        amount: String(22 + (i % 13) * 6),
        account: "Checking",
        category: ["Food", "Dining", "Travel", "Fitness"][i % 4],
      },
      -i,
    );
    if (i % 6 === 0)
      add(
        "Income",
        "Client payment",
        { amount: String(420 + (i % 7) * 90), account: "Checking" },
        -i,
      );
  }
  add(
    "Goal",
    "Run a half marathon",
    { amount: "12", target: "21", period: "Annual" },
    60,
  );
  add("Goal", "Read 24 books", { amount: "15", target: "24" }, 95);
  add(
    "Investment",
    "Index fund",
    { amount: "6850", cost: "6100", units: "25" },
    -95,
  );
  add("Saving", "Lisbon trip", {
    amount: "1450",
    target: "2500",
    contribution: "210",
  });
  for (const offset of [-63, -33, -3])
    add(
      "Expense",
      "Music Plus",
      { amount: "10.99", category: "Entertainment" },
      offset,
    );
  add("Sleep", "Nightly rest", { amount: "7.5" });
  add("Water", "Daily intake", { amount: "1.8" });
  add("Steps", "Walks", { amount: "8120" });
  add("Note", "Lisbon itinerary", {
    body: "Explore Alfama on foot. Take the train to Sintra on Friday.",
  });
  add("Note", "Design inspiration", {
    body: "Warm neutrals, paper textures and editorial typography.",
  });
  add("Reminder", "Return library books", { time: "18:30" }, 1);
  return {
    records,
    prefs: { name: "Bob", profileVersion: "2" },
    version: 0,
    chat: [],
  };
}
