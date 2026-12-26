import { uploadAttachments } from "./attachments";
import type { State } from "./model";
function connect() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("aster-device", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("workspace");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}
export async function legacyData(next?: State) {
  const db = await connect();
  try {
    return await new Promise<State>((resolve, reject) => {
      const transaction = db.transaction("workspace", "readwrite");
      const store = transaction.objectStore("workspace");
      const request = store.get("local");
      let result: State;
      request.onsuccess = () => {
        const existing: State | undefined = request.result;
        if (next && next.version !== (existing?.version ?? 0)) {
          reject(Error("Another window saved changes. Reload before editing."));
          transaction.abort();
          return;
        }
        result = next
          ? { ...next, version: next.version + 1 }
          : (existing ?? {
              records: [],
              prefs: { name: "Bob" },
              chat: [],
              version: 0,
            });
        if (next || !existing) store.put(result, "local");
      };
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () =>
        reject(transaction.error || Error("Device storage unavailable"));
    });
  } finally {
    db.close();
  }
}
export async function enableOffline() {
  if (!("serviceWorker" in navigator)) throw Error();
  const registration = await navigator.serviceWorker.register("/sw.js", {
    updateViaCache: "none",
  });
  const check = () => registration.update().catch(() => {});
  window.addEventListener("online", check);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && navigator.onLine) check();
  });
  await navigator.serviceWorker.ready;
}

export const cloud = import.meta.env.VITE_NEXUS_PRIVATE === "true";
let splitStorage = false;
export async function deviceData(next?: State): Promise<State> {
  if (!cloud) return legacyData(next);
  const prepared = next && splitStorage ? await uploadAttachments(next) : next;
  const body = prepared ? JSON.stringify(prepared) : undefined;
  if (body && new Blob([body]).size > 4200000)
    throw Error(
      "This save exceeds the 4.2 MB request limit. Reduce the import size or split it into smaller batches.",
    );
  const res = await fetch("/api/workspace", {
    method: next ? "PUT" : "GET",
    headers: { "Content-Type": "application/json" },
    body,
    cache: "no-store",
  });
  if (!res.ok)
    throw Error(
      res.status === 409
        ? "Another device saved changes. Reload before editing."
        : "Could not access Supabase. Check your connection and sign in again.",
    );
  const result = await res.json();
  if (prepared) return { ...prepared, version: result.version };
  splitStorage = result.splitStorage === true;
  if (result.workspace) return result.workspace;
  const local = await legacyData().catch(() => null);
  if (
    local &&
    (local.version || local.records.length || local.chat.length) &&
    confirm(
      "Import this browser’s existing Nexus workspace (" +
        local.records.length +
        " records) to Supabase? Cancel to open an empty workspace. The local copy will be kept.",
    )
  ) {
    return deviceData({ ...local, version: 0 });
  }
  return { records: [], prefs: { name: "Bob" }, chat: [], version: 0 };
}
