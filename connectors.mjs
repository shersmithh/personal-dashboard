// Read-only imports. Each connector uses a fixed HTTPS destination.
const env = process.env;
async function request(url, token, body) {
  const response = await fetch(url, {
    headers: token
      ? { Authorization: "Bearer " + token }
      : { "Content-Type": "application/json" },
    method: body ? "POST" : "GET",
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw Error("Import failed");
  return response.json();
}
function event(id, title, start, end) {
  if (!start) throw Error("Missing start");
  const d = start.length === 10 ? null : new Date(start);
  return {
    id,
    title: title || "Untitled event",
    kind: "Event",
    date: d ? d.toLocaleDateString("sv-SE") : start,
    time: d ? d.toTimeString().slice(0, 5) : "",
    duration: d && end ? String(Math.round((Date.parse(end) - d) / 60000)) : "",
  };
}
export const connectors = {
  "Google Calendar": {
    keys: ["GOOGLE_CALENDAR_TOKEN"],
    permission: "Calendar events read · next 100 events",
    async pull() {
      const data = await request(
        "https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=100&timeMin=" +
          encodeURIComponent(new Date().toISOString()),
        env.GOOGLE_CALENDAR_TOKEN,
      );
      return data.items
        .filter((x) => x.status !== "cancelled")
        .map((x) =>
          event(
            x.id,
            x.summary,
            x.start.dateTime || x.start.date,
            x.end?.dateTime,
          ),
        );
    },
  },
  Outlook: {
    keys: ["OUTLOOK_TOKEN"],
    permission: "Calendars.Read · next 30 days, up to 100 events",
    async pull() {
      const data = await request(
        "https://graph.microsoft.com/v1.0/me/calendarView?$top=100&startDateTime=" +
          new Date().toISOString() +
          "&endDateTime=" +
          new Date(Date.now() + 30 * 86400000).toISOString(),
        env.OUTLOOK_TOKEN,
      );
      return data.value
        .filter((x) => !x.isCancelled)
        .map((x) =>
          event(
            x.id,
            x.subject,
            x.isAllDay ? x.start.dateTime.slice(0, 10) : x.start.dateTime + "Z",
            x.end.dateTime + "Z",
          ),
        );
    },
  },
  Fitbit: {
    keys: ["FITBIT_TOKEN"],
    permission: "Activity read · today’s steps",
    async pull() {
      const data = await request(
        "https://api.fitbit.com/1/user/-/activities/date/today.json",
        env.FITBIT_TOKEN,
      );
      const date = new Date().toLocaleDateString("sv-SE");
      return [
        {
          id: date,
          kind: "Steps",
          date,
          title: "Fitbit steps",
          amount: String(data.summary.steps),
        },
      ];
    },
  },
  Plaid: {
    keys: ["PLAID_CLIENT_ID", "PLAID_SECRET", "PLAID_ACCESS_TOKEN"],
    permission: "Accounts read · current balances as opening balances",
    async pull() {
      const data = await request(
        "https://production.plaid.com/accounts/get",
        null,
        {
          client_id: env.PLAID_CLIENT_ID,
          secret: env.PLAID_SECRET,
          access_token: env.PLAID_ACCESS_TOKEN,
        },
      );
      return data.accounts
        .filter((x) => x.balances.current != null)
        .map((x) => ({
          id: x.account_id,
          kind: ["credit", "loan"].includes(x.type) ? "Debt" : "Account",
          title: x.name,
          date: new Date().toLocaleDateString("sv-SE"),
          amount: String(x.balances.current),
          category: x.balances.iso_currency || "",
        }));
    },
  },
};
