import { allowed, enabled, hash, supabaseConfig } from "../access.mjs";

export default async function attachment(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (!enabled || !["GET", "POST"].includes(req.method))
    return res.status(403).end();
  if (!(await allowed(req, res))) return;

  try {
    const { base, key } = supabaseConfig();
    const upload = req.method === "POST";
    const content = upload ? req.body?.data : undefined;
    if (
      upload &&
      (typeof content !== "string" ||
        !/^data:[^,]*;base64,[a-z0-9+/]+=*$/i.test(content))
    )
      return res.status(400).end();
    const bytes = upload
      ? Buffer.from(content.split(",")[1], "base64")
      : undefined;
    if (bytes && bytes.length > 3000000) return res.status(413).end();
    const id = upload ? hash(bytes) : req.query?.id;
    if (typeof id !== "string" || !/^[a-f0-9]{64}$/.test(id))
      return res.status(400).end();

    const url = new URL(
      "/storage/v1/object/" +
        (upload ? "" : "authenticated/") +
        "nexus-attachments/" +
        id,
      base,
    );
    const result = await fetch(url, {
      method: req.method,
      headers: { apikey: key, "Content-Type": "application/octet-stream" },
      body: bytes,
      signal: AbortSignal.timeout(18000),
    });
    if (upload) {
      if (!result.ok) {
        const error = await result.json().catch(() => ({}));
        if (
          result.status !== 409 &&
          !["Duplicate", "ResourceAlreadyExists"].includes(
            error.code ?? error.error,
          )
        )
          return res.status(502).end();
      }
      return res.json({ url: "/api/attachment?id=" + id });
    }
    if (!result.ok) return res.status(result.status === 404 ? 404 : 502).end();
    res.setHeader("Content-Type", "application/octet-stream");
    res.setHeader("Content-Disposition", "attachment");
    return res.send(Buffer.from(await result.arrayBuffer()));
  } catch {
    return res.status(503).end();
  }
}
