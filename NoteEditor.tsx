import { isStoredAttachment } from "./attachments";
import { useRef, useState, type Dispatch, type SetStateAction } from "react";
import Markdown from "react-markdown";
import {
  Bold,
  Italic,
  Heading2,
  List,
  ListOrdered,
  Paperclip,
  X,
  Plus,
} from "lucide-react";
import { list, type Row } from "./model";

export const tagsOf = (text = "") => [
  ...new Set(
    text
      .toLowerCase()
      .split(/[,;#|]+/)
      .map((t) => t.trim())
      .filter(Boolean),
  ),
];
export function checklist(r: Row) {
  const old = new Set(list(r.checked));
  const lines =
    r.subtasks ||
    ((r.checkFlags === "0" || r.checkFlags === "1") &&
      r.checkSource === r.subtasks)
      ? (r.subtasks || "").split("\n")
      : [];
  const flags =
    r.checkSource === r.subtasks && r.checkFlags?.length === lines.length
      ? r.checkFlags
      : "";
  return lines.map((text, i) => ({
    text,
    done: flags ? flags[i] === "1" : old.has(text),
  }));
}
type Attachment = { name: string; data: string };
function attachments(r: Row): Attachment[] {
  if (!r.file) return [];
  if (r.file.startsWith("data:") || isStoredAttachment(r.file))
    return [{ name: r.filename || "Attachment", data: r.file }];
  try {
    const files = JSON.parse(r.file);
    if (
      Array.isArray(files) &&
      files.every(
        (f) =>
          typeof f?.name === "string" &&
          typeof f.data === "string" &&
          (f.data.startsWith("data:") || isStoredAttachment(f.data)),
      )
    )
      return files;
  } catch {
    /* leave unknown legacy data untouched */
  }
  return [];
}
export function NoteEditor({
  row,
  set,
}: {
  row: Row;
  set: Dispatch<SetStateAction<Row>>;
}) {
  const area = useRef<HTMLTextAreaElement>(null),
    items = useRef<HTMLDivElement>(null);
  const [preview, show] = useState(false),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  const patch = (changes: Row) => set((r) => ({ ...r, ...changes }));
  const body = row.body || "",
    checks = checklist(row),
    files = attachments(row);
  function change(next: typeof checks) {
    const subtasks = next.map((c) => c.text).join("\n");
    patch({
      subtasks,
      checked: next
        .filter((c) => c.done)
        .map((c) => c.text)
        .join("|"),
      checkFlags: next.map((c) => Number(c.done)).join(""),
      checkSource: subtasks,
    });
  }
  function add(index: number) {
    checks.splice(index, 0, { text: "", done: false });
    change(checks);
    requestAnimationFrame(() =>
      items.current
        ?.querySelectorAll<HTMLInputElement>("input[type=text]")
        .item(index)
        ?.focus(),
    );
  }
  function format(i: number) {
    const t = area.current!;
    let a = t.selectionStart,
      b = t.selectionEnd;
    const marker = i ? "*" : "**";
    if (i >= 2) {
      a = body.slice(0, a).lastIndexOf("\n") + 1;
      b = body.indexOf("\n", b);
      if (b < 0) b = body.length;
    }
    const text = body.slice(a, b);
    const insert =
      i < 2
        ? marker + text + marker
        : text
            .split("\n")
            .map(
              (line, n) =>
                (i === 2 ? "## " : i === 3 ? "- " : n + 1 + ". ") + line,
            )
            .join("\n");
    patch({ body: body.slice(0, a) + insert + body.slice(b) });
    requestAnimationFrame(() => {
      t.focus();
      t.setSelectionRange(
        i < 2 ? a + marker.length : a + insert.length,
        i < 2 ? b + marker.length : a + insert.length,
      );
    });
  }
  function store(next: Attachment[]) {
    patch({
      filename: next.map((f) => f.name).join(", "),
      file: next.length > 1 ? JSON.stringify(next) : next[0]?.data || "",
    });
  }
  async function upload(input: HTMLInputElement) {
    const picked = Array.from(input.files || []);
    input.value = "";
    if (!picked.length) return;
    warn("");
    if (
      files.reduce(
        (n, f) =>
          n +
          Math.floor(f.data.split(",")[1]?.replace(/=+$/, "").length * 0.75),
        0,
      ) +
        picked.reduce((n, f) => n + f.size, 0) >
      3000000
    )
      return warn("Keep attachments under 3 MB combined.");
    wait(true);
    try {
      const added = await Promise.all(
        picked.map(
          (f) =>
            new Promise<Attachment>((resolve, reject) => {
              const reader = new FileReader();
              reader.onerror = reject;
              reader.onload = () =>
                resolve({ name: f.name, data: String(reader.result) });
              reader.readAsDataURL(f);
            }),
        ),
      );
      if (input.isConnected) store([...files, ...added]);
    } catch {
      warn("Could not read that file. Try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="noteEdit" aria-busy={busy}>
      <div className="noteBar">
        {[Bold, Italic, Heading2, List, ListOrdered].map((Icon, i) => (
          <button
            key={i}
            type="button"
            disabled={preview}
            aria-label={
              ["Bold", "Italic", "Heading", "Bullet list", "Numbered list"][i]
            }
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => format(i)}
          >
            <Icon size={17} />
          </button>
        ))}
        <button
          type="button"
          aria-pressed={preview}
          onClick={() => show(!preview)}
        >
          {preview ? "Write" : "Preview"}
        </button>
      </div>
      {preview ? (
        <div className="noteRead">
          <Markdown skipHtml disallowedElements={["img"]}>
            {body || "Nothing to preview yet."}
          </Markdown>
        </div>
      ) : (
        <textarea
          aria-label="Note body"
          ref={area}
          value={body}
          placeholder="Start writing…"
          onChange={(e) => patch({ body: e.target.value })}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && ["b", "i"].includes(e.key)) {
              e.preventDefault();
              format(e.key === "b" ? 0 : 1);
            }
          }}
        />
      )}
      <div ref={items}>
        {checks.length > 0 && (
          <small>
            Checklist · {checks.filter((c) => c.done).length} of {checks.length}{" "}
            done
          </small>
        )}
        {checks.map((c, i) => (
          <div className="noteLine" key={i}>
            <input
              type="checkbox"
              aria-label={"Complete item " + (i + 1)}
              checked={c.done}
              onChange={() => {
                c.done = !c.done;
                change(checks);
              }}
            />
            <input
              type="text"
              aria-label={"Checklist item " + (i + 1)}
              placeholder="List item"
              value={c.text}
              onChange={(e) => {
                c.text = e.target.value;
                change(checks);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  add(i + 1);
                }
              }}
            />
            <button
              type="button"
              aria-label={"Remove item " + (i + 1)}
              onClick={() => change(checks.filter((_, j) => j !== i))}
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
      <div className="noteLine">
        <button type="button" onClick={() => add(checks.length)}>
          <Plus size={16} />
          {checks.length ? "Add item" : "Checklist"}
        </button>
        <label className="upload">
          <Paperclip size={16} />
          Attach
          <input
            hidden
            type="file"
            multiple
            disabled={busy || (!!row.file && !files.length)}
            onChange={(e) => void upload(e.target)}
          />
        </label>
      </div>
      {busy && <small>Reading files…</small>}
      {error && <small role="alert">{error}</small>}
      {files.map((f, i) => (
        <div key={i} className="noteLine">
          <a download={f.name} href={f.data}>
            {f.name}
          </a>
          <button
            type="button"
            disabled={busy}
            aria-label={"Remove " + f.name}
            onClick={() => store(files.filter((_, j) => i !== j))}
          >
            <X size={16} />
          </button>
        </div>
      ))}
      <small>3 MB total · Separate tags with commas</small>
    </div>
  );
}
