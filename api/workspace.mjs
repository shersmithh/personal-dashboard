import { allowed, enabled, rows, origin } from "../access.mjs";
export default async function workspace(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (!enabled || !["GET", "PUT"].includes(req.method))
    return res.status(403).end();
  if (!(await allowed(req, res))) return;
  const id = "workspace";
  try {
    if (req.method === "GET") {
      const workspace = await rows("POST", {}, {}, "rpc/nexus_read_workspace");
      if (workspace !== undefined)
        return res.json({ workspace, splitStorage: true });
      const [row] = await rows("GET", { id: "eq." + id });
      return res.json({ workspace: row?.payload ?? null });
    }
    const data = req.body;
    if (
      req.headers.origin !== origin ||
      req.headers["content-type"] !== "application/json" ||
      !Array.isArray(data?.records) ||
      !data.prefs ||
      !Number.isSafeInteger(data.version) ||
      data.version < 0
    )
      return res.status(400).end();
    if (
      data.records.some(
        (record) =>
          typeof record?.id !== "string" ||
          !record.id ||
          typeof record.kind !== "string",
      ) ||
      new Set(data.records.map((record) => record.id)).size !==
        data.records.length
    )
      return res
        .status(400)
        .json({ error: "Each record needs a unique ID and a category." });
    const result = await rows(
      "POST",
      {},
      { expected: data.version, snapshot: data },
      "rpc/nexus_save_workspace",
    );
    if (result !== undefined) {
      if (result === null) return res.status(409).end();
      return res.json({ version: result });
    }
    const revision = data.version + 1;
    const payload = { ...data, version: revision };
    const saved =
      data.version === 0
        ? await rows("POST", {}, { id, payload, revision })
        : await rows(
            "PATCH",
            { id: "eq." + id, revision: "eq." + data.version },
            { payload, revision },
          );
    if (!saved.length) return res.status(409).end();
    return res.json({ version: revision });
  } catch {
    return res.status(503).end();
  }
}
