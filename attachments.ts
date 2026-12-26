import type { State } from "./model";

export function isStoredAttachment(value: string) {
  return /^\/api\/attachment\?id=[a-f0-9]{64}$/.test(value);
}

async function transformFiles(
  state: State,
  convert: (value: string) => Promise<string>,
) {
  const records: State["records"] = [];
  for (const record of state.records) {
    const source = record.file;
    if (!source) {
      records.push(record);
      continue;
    }
    let entries: unknown;
    if (source.startsWith("[")) {
      try {
        entries = JSON.parse(source);
      } catch {
        // Preserve older values that are not attachment lists.
      }
    }
    let file = source;
    if (
      Array.isArray(entries) &&
      entries.every((entry) => entry && typeof entry.data === "string")
    ) {
      const converted = [];
      for (const entry of entries)
        converted.push({ ...entry, data: await convert(entry.data) });
      file = JSON.stringify(converted);
    } else {
      file = await convert(source);
    }
    records.push(file === source ? record : { ...record, file });
  }
  return { ...state, records };
}

export function uploadAttachments(state: State) {
  const uploaded = new Map<string, string>();
  return transformFiles(state, async (data) => {
    if (!data.startsWith("data:")) return data;
    const prior = uploaded.get(data);
    if (prior) return prior;
    const response = await fetch("/api/attachment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data }),
    });
    if (!response.ok)
      throw Error(
        response.status === 413
          ? "Keep each attachment under 3 MB."
          : "Could not upload an attachment. Try saving again.",
      );
    const { url } = await response.json();
    if (typeof url !== "string" || !isStoredAttachment(url))
      throw Error("Invalid attachment response. Try saving again.");
    uploaded.set(data, url);
    return url;
  });
}

export function portableBackup(state: State) {
  return transformFiles(state, async (url) => {
    if (!isStoredAttachment(url)) return url;
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw Error("An attachment could not be downloaded.");
    const blob = await response.blob();
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  });
}
