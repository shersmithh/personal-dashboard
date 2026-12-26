import { useState, useEffect } from "react";
import { day, at, occurs, list, type Row } from "./model";
export function reminderTimes(records: Row[], today: string) {
  const times = new Set<number>();
  if (
    records.some(
      (r) =>
        r.kind === "Task" &&
        r.date &&
        r.date < today &&
        (!r.repeat || r.repeat === "Once") &&
        r.done !== "yes" &&
        r.status !== "Done" &&
        !list(r.history).includes(r.date),
    )
  ) {
    const morning = at(today).setHours(9, 0, 0, 0);
    times.add(
      morning > Date.now()
        ? morning
        : at(day(1, at(today))).setHours(9, 0, 0, 0),
    );
  }
  for (let i = 0; i < 31; i++) {
    const d = day(i, at(today));
    for (const r of records) {
      if (
        ![
          "Task",
          "Reminder",
          "Event",
          "Appointment",
          "Block",
          "Bill",
          "Subscription",
          "Birthday",
          "Travel",
        ].includes(r.kind) ||
        !occurs(r, d) ||
        (["Bill", "Subscription"].includes(r.kind) &&
          records.some(
            (e) =>
              e.kind === "Expense" && e.sourceBill === r.id && e.date === d,
          )) ||
        list(r.history).includes(d) ||
        r.done === "yes" ||
        r.status === "Done"
      )
        continue;
      const t =
        new Date(d + "T" + (r.time || "09:00")).getTime() -
        (r.time && ["Appointment", "Event"].includes(r.kind) ? 900000 : 0);
      if (t > Date.now()) times.add(t);
      if (r.kind === "Task") times.add(at(day(1, at(d))).setHours(9, 0, 0, 0));
    }
  }
  return [...times].sort((a, b) => a - b).slice(0, 512);
}
async function sync(
  sub: PushSubscription,
  times: number[],
  action = "sync",
  code = "",
) {
  const r = await fetch("/api/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sub, times, action, code }),
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.error);
  localStorage.pushState =
    data.count +
    " reminders queued · " +
    (data.active ? "Scheduler active" : "Scheduler unconfirmed");
}
export function usePush(records: Row[], today: string, ready: boolean) {
  useEffect(() => {
    if (!ready || !localStorage.asterPush) return;
    async function refresh() {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (sub) await sync(sub, reminderTimes(records, today));
        else localStorage.pushState = "Enable notifications again.";
      } catch {
        localStorage.pushState = "Sync failed. Reopen while online.";
      }
    }
    const timer = setTimeout(refresh, 500);
    window.addEventListener("online", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("online", refresh);
    };
  }, [records, today, ready]);
}
export function Push({ records, today }: { records: Row[]; today: string }) {
  const [enabled, set] = useState(!!localStorage.asterPush),
    [status, show] = useState(localStorage.pushState || ""),
    [busy, wait] = useState(false);
  async function toggle(remove: boolean) {
    wait(true);
    try {
      if (
        !("PushManager" in window) ||
        !("Notification" in window) ||
        !navigator.serviceWorker
      )
        throw Error(
          "On iPhone, add Aster to your Home Screen and open it there.",
        );
      if (!remove && (await Notification.requestPermission()) !== "granted")
        throw Error("Allow notifications in device settings.");
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg?.active)
        throw Error("Reload Aster online to finish installing.");
      let sub = await reg.pushManager.getSubscription();
      if (remove) {
        if (sub) {
          await sync(sub, [], "remove");
          await sub.unsubscribe();
        }
        delete localStorage.asterPush;
        delete localStorage.pushState;
        set(false);
        show("Notifications off.");
        return;
      }
      const res = await fetch("/api/push");
      const config = await res.json();
      if (!res.ok) throw Error(config.error);
      const code = enabled ? "" : prompt("Push setup code from Vercel") || "";
      if (!enabled && !code) return;
      sub ??= await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: config.key,
      });
      await sync(sub, reminderTimes(records, today), "test", code);
      localStorage.asterPush = "yes";
      set(true);
      show("Test sent · " + localStorage.pushState);
    } catch (e) {
      show(e instanceof Error ? e.message : "Push unavailable.");
    } finally {
      wait(false);
    }
  }
  return (
    <article>
      <h3>Push notifications</h3>
      <p>
        Upcoming tasks, bills and reminders at their scheduled time or 9 AM.
        Events and appointments 15 minutes early. Unfinished tasks get a morning
        follow-up. Only delivery times and your push subscription leave this
        device. Open Aster monthly to refresh.
      </p>
      <button disabled={busy} onClick={() => toggle(false)}>
        {enabled ? "Send test" : "Enable & test"}
      </button>
      {enabled && (
        <button disabled={busy} onClick={() => toggle(true)}>
          Turn off
        </button>
      )}
      <small role="status">{status}</small>
    </article>
  );
}
