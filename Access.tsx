import {
  useEffect,
  useState,
  type ReactNode,
  createContext,
  useContext,
} from "react";
import { KeelMark } from "./KeelMark";
type Device = { id: string; name: string; current: boolean; created?: number };
type State = { mode: "trusted" | "login"; devices?: Device[] };
const Devices = createContext<State | null>(null);
async function request(action: string, body: object = {}) {
  const res = await fetch("/api/access", {
    method: action === "status" ? "GET" : "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: action === "status" ? undefined : JSON.stringify({ action, ...body }),
    signal: AbortSignal.timeout?.(20000),
  });
  const data = await res.json().catch(() => {
    throw Error(
      "The Nexus sign-in service returned HTTP " +
        res.status +
        ". Check the Vercel deployment.",
    );
  });
  if (!res.ok) throw Error(data.error || "Sign-in failed.");
  return data;
}
export function TrustedDevices() {
  const { devices = [] } = useContext(Devices) ?? {};
  const [error, report] = useState("");
  if (!devices.length) return null;
  return (
    <article>
      <h3>Trusted devices</h3>
      {devices.map((d) => (
        <div className="line" key={d.id}>
          <p className="grow">
            {d.name}
            {d.current ? " · This session" : ""}
            <br />
            {d.created && (
              <small>Added {new Date(d.created).toLocaleString()}</small>
            )}
          </p>
          <button
            onClick={async () => {
              try {
                await request(d.current ? "logout" : "revoke", { id: d.id });
                location.reload();
              } catch {
                report("Could not sign out. Check your connection.");
              }
            }}
          >
            {d.current ? "Sign out" : "Revoke"}
          </button>
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
    </article>
  );
}
export function Access({ children }: { children: ReactNode }) {
  const [state, set] = useState<State>(),
    [busy, wait] = useState(false),
    [error, report] = useState(""),
    [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    async function check() {
      try {
        const data = await request("status");
        if (data.mode === "public")
          throw Error(
            "Private access is disabled. Check NEXUS_PRIVATE in Vercel.",
          );
        if (active) {
          set(data);
          if (data.mode === "trusted") report("");
        }
      } catch (e) {
        if (active) {
          set(undefined);
          report(e instanceof Error ? e.message : "Could not reach Nexus.");
        }
      }
    }
    void check();
    const interval = setInterval(() => {
      if (!document.hidden) void check();
    }, 300000);
    const resume = () => {
      if (!document.hidden) void check();
    };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("pageshow", resume);
    return () => {
      active = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("pageshow", resume);
    };
  }, [attempt]);
  if (state?.mode === "trusted" && state.devices?.some((d) => d.current))
    return <Devices.Provider value={state}>{children}</Devices.Provider>;
  async function login(code: string) {
    if (busy) return;
    wait(true);
    report("");
    try {
      await request("login", { code });
      const verified = await request("status");
      if (verified.mode !== "trusted")
        throw Error("Allow cookies in Safari and try again.");
      set(verified);
    } catch (e) {
      report(e instanceof Error ? e.message : "Try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="login nexus-access">
      <section>
        <h1>
          <KeelMark /> Nexus
        </h1>
        {error && <p role="alert">{error}</p>}
        {state ? (
          <form
            method="post"
            onSubmit={(e) => {
              e.preventDefault();
              const field = e.currentTarget.querySelector("input")!;
              field.blur();
              void login(field.value);
            }}
          >
            <p>
              Enter your setup code once to trust this browser. Only use a
              device you own.
            </p>
            <label>
              Setup code
              <input
                type="password"
                required
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                readOnly={busy}
                enterKeyHint="go"
              />
            </label>
            <button type="submit" className="primary" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
        ) : error ? (
          <button
            onClick={() => {
              report("");
              retry((n) => n + 1);
            }}
          >
            Try again
          </button>
        ) : (
          <p>Checking device…</p>
        )}
      </section>
    </div>
  );
}
