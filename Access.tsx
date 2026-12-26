import {
  useEffect,
  useState,
  type ReactNode,
  createContext,
  useContext,
} from "react";
import {
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";
import { KeelMark } from "./KeelMark";
type Device = {
  key: string;
  id: string;
  expires: number;
  current: boolean;
  name: string;
};
type State = {
  mode: "public" | "trusted" | "register" | "login";
  devices?: Device[];
  passkeys?: { name: string; id: string; created?: number }[];
};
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
  const { devices = [], passkeys = [] } = useContext(Devices) ?? {};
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
            <small>Expires {new Date(d.expires).toLocaleString()}</small>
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
      <h3>Passkeys</h3>
      {passkeys.map((k) => (
        <div className="line" key={k.id}>
          <p className="grow">
            {k.name}
            <br />
            <small>
              {k.created
                ? new Date(k.created).toLocaleString()
                : "Original passkey"}
            </small>
          </p>
          {devices.some((d) => d.current && d.key === k.id) ? (
            <small>In use</small>
          ) : (
            <button
              onClick={async () => {
                if (
                  !confirm("Remove this passkey and end all sessions using it?")
                )
                  return;
                try {
                  await request("removeKey", { id: k.id });
                  location.reload();
                } catch {
                  report("Could not remove passkey. Refresh and try again.");
                }
              }}
            >
              Remove passkey
            </button>
          )}
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
    </article>
  );
}
export function Access({ children }: { children: ReactNode }) {
  const [ready, prepare] =
    useState<Parameters<typeof startRegistration>[0]["optionsJSON"]>();
  const [enroll, toggle] = useState(false);
  const [attempt, retry] = useState(0);
  const [state, set] = useState<State>(),
    [code, input] = useState(""),
    [busy, wait] = useState(false),
    [error, report] = useState("");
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
  const expires = state?.devices?.find((d) => d.current)?.expires;
  useEffect(() => {
    if (!expires) return;
    const timer = setInterval(() => {
      if (Date.now() >= expires) location.reload();
    }, 1000);
    return () => clearInterval(timer);
  }, [expires]);
  if (state?.mode === "trusted" && expires && expires > Date.now())
    return <Devices.Provider value={state}>{children}</Devices.Provider>;
  const register = enroll || state?.mode === "register";
  async function signIn() {
    wait(true);
    report("");
    try {
      if (!window.PublicKeyCredential || !navigator.credentials)
        throw Error("Open Nexus directly in Safari to use passkeys.");
      const secret = code.trim();
      if (register && !ready) {
        const result = await request("begin", { code: secret, enroll });
        if (result.mode !== "register")
          throw Error("Reload to refresh sign-in.");
        prepare(result.options);
        wait(false);
        return;
      }
      // Start creation directly from the tap, before any network wait on Safari.
      const response =
        register && ready
          ? await startRegistration({ optionsJSON: ready })
          : await startAuthentication({
              optionsJSON: (await request("begin")).options,
            });
      await request("finish", { response, code: secret, enroll });
      location.reload();
    } catch (e) {
      prepare(undefined);
      const cause = e instanceof Error ? e.cause : null;
      const name =
        cause instanceof Error ? cause.name : e instanceof Error ? e.name : "";
      report(
        name === "InvalidStateError"
          ? "This device already has a Nexus passkey. Go back and tap Sign in with passkey."
          : name === "NotAllowedError"
            ? "Passkey approval was canceled or unavailable. Open Nexus in Safari and check that Passwords is enabled under AutoFill & Passwords."
            : e instanceof Error
              ? e.message
              : "Try again.",
      );
      wait(false);
    }
  }
  return (
    <div className="login">
      <section>
        <h1>
          <KeelMark /> Nexus
        </h1>
        {state ? (
          <>
            <p>Use your passkey to trust this browser for 90 days.</p>
            {register && ready && (
              <p role="status">
                Code accepted. Tap below and approve the passkey on your device.
              </p>
            )}
            {register && !ready && (
              <label>
                Owner setup code
                <input
                  type="password"
                  autoComplete="off"
                  disabled={busy}
                  enterKeyHint="go"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !busy) {
                      e.preventDefault();
                      void signIn();
                    }
                  }}
                  value={code}
                  onChange={(e) => input(e.target.value)}
                />
              </label>
            )}
            <button className="primary" disabled={busy} onClick={signIn}>
              {busy
                ? register && ready
                  ? "Waiting for passkey approval…"
                  : "Verifying…"
                : register
                  ? !ready
                    ? "Verify setup code"
                    : enroll
                      ? "Create passkey on this device"
                      : "Create owner passkey"
                  : "Sign in with passkey"}
            </button>
            {state.mode === "login" && (
              <button
                disabled={busy}
                onClick={() => {
                  prepare(undefined);
                  toggle(!enroll);
                  input("");
                  report("");
                }}
              >
                {enroll ? "Back to sign in" : "Add this device with setup code"}
              </button>
            )}
          </>
        ) : error ? (
          <button
            className="primary"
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
        {error && <p role="alert">{error}</p>}
      </section>
    </div>
  );
}
