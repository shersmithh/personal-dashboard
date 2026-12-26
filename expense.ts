import type { Row } from "./model";

const merchantKey = (title: string) =>
  title
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");

const categories: [RegExp, string][] = [
  [
    /\b(gas|fuel|parking|tolls?|bus fare|train ticket|uber|lyft)\b/i,
    "Transport",
  ],
  [
    /\b(coffee|lunch|dinner|breakfast|takeout|restaurant|starbucks|mcdonald'?s|chipotle)\b/i,
    "Dining",
  ],
  [
    /\b(grocer(?:y|ies)|supermarket|trader joe'?s|whole foods|aldi|kroger|safeway)\b/i,
    "Groceries",
  ],
  [/\b(amazon|target|walmart|costco)\b/i, "Shopping"],
];

export function expenseCategory(row: Row, records: Row[], purchase = "") {
  const merchant = merchantKey(row.title);
  const category = row.category?.trim();
  // Keep a category the assistant or the user already supplied.
  if (
    category &&
    category.toLowerCase() !== "other" &&
    merchantKey(category) !== merchant
  )
    return category;
  const intent = categories.find(([pattern]) => pattern.test(purchase));
  if (intent) return intent[1];

  // A mixed-purpose merchant is only safe to reuse when past categories agree.
  const past = new Map<string, string>();
  for (const previous of records) {
    if (previous.kind !== "Expense" || merchantKey(previous.title) !== merchant)
      continue;
    const label = previous.category?.trim();
    if (
      label &&
      label.toLowerCase() !== "other" &&
      merchantKey(label) !== merchant
    )
      past.set(label.toLowerCase(), label);
  }
  if (past.size === 1) return [...past.values()][0];
  if (past.size > 1) return "Other";
  return (
    categories.find(([pattern]) => pattern.test(row.title))?.[1] || "Other"
  );
}
