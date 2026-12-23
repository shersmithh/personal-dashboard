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
export async function deviceData(next?: State) {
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
