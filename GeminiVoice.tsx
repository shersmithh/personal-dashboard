import { aiFetch } from "./usage";
import {
  useRef,
  useState,
  useEffect,
  useImperativeHandle,
  type Ref,
} from "react";
import { Mic } from "lucide-react";

// Normalize Safari AAC and Chromium Opus recordings to 16 kHz mono PCM.
async function pcm(blob: Blob) {
  const decoder = new OfflineAudioContext(1, 1, 16000);
  const decoded = await decoder.decodeAudioData(await blob.arrayBuffer());
  if (decoded.duration > 31 || decoded.duration < 0.25)
    throw new RangeError("Record for 1 to 30 seconds and try again.");
  const ctx = new OfflineAudioContext(
    1,
    Math.ceil(decoded.duration * 16000),
    16000,
  );
  const source = ctx.createBufferSource();
  source.buffer = decoded;
  source.connect(ctx.destination);
  source.start();
  const samples = (await ctx.startRendering()).getChannelData(0);
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  samples.forEach((v, i) =>
    view.setInt16(
      i * 2,
      Math.round(Math.min(1, Math.max(-1, v)) * 32767),
      true,
    ),
  );
  let raw = "";
  for (let i = 0; i < bytes.length; i += 8192)
    raw += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(raw);
}
export function GeminiVoice({
  append,
  startRef,
}: {
  startRef?: Ref<() => void>;
  append: (s: string) => void;
}) {
  const [phase, setPhase] = useState("idle"),
    [message, notify] = useState("");
  const current = useRef<AbortController | null>(null);
  const stop = useRef(() => {});
  const latest = useRef(append);
  useEffect(() => {
    latest.current = append;
  }, [append]);
  useEffect(() => () => current.current?.abort(), []);
  function cancel() {
    current.current?.abort();
    current.current = null;
    setPhase("idle");
    notify("");
  }
  async function start() {
    if (current.current) return;
    if (!navigator.onLine) {
      notify(
        "Gemini Transcribe needs an internet connection. Reconnect and try again.",
      );
      return;
    }
    if (
      !window.MediaRecorder ||
      !navigator.mediaDevices?.getUserMedia ||
      !window.OfflineAudioContext
    ) {
      notify("This browser cannot record audio for Gemini Transcribe.");
      return;
    }
    const job = new AbortController();
    current.current = job;
    const { signal } = job;
    setPhase("permission");
    notify("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const release = () => stream.getTracks().forEach((t) => t.stop());
      if (signal.aborted) {
        release();
        return;
      }
      signal.addEventListener("abort", release, { once: true });
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      stop.current = () => {
        if (recorder.state === "recording") {
          recorder.stop();
          setPhase("sending");
        }
      };
      const timer = setTimeout(() => stop.current(), 30000);
      signal.addEventListener("abort", () => clearTimeout(timer), {
        once: true,
      });
      recorder.onerror = () => {
        if (!signal.aborted) {
          cancel();
          notify("Recording failed. Tap Record with Gemini to try again.");
        }
      };
      recorder.onstop = async () => {
        clearTimeout(timer);
        release();
        if (signal.aborted) return;
        setPhase("sending");
        const timeout = setTimeout(() => job.abort(), 35000);
        try {
          const audio = await pcm(
            new Blob(chunks, { type: recorder.mimeType }),
          );
          if (signal.aborted) return;
          const send = (pass = "") =>
            aiFetch("/api/aster", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ mode: "transcribe", audio, pass }),
              signal,
            });
          let response = await send();
          if (response.status === 401) {
            const pass = prompt("Nexus AI password");
            if (!pass) return;
            response = await send(pass);
          }
          const data = await response.json();
          if (signal.aborted) return;
          if (!response.ok || !data.output) {
            notify(
              data.error ||
                "Gemini Transcribe returned no transcript. Try recording again.",
            );
            return;
          }
          latest.current(data.output);
          notify("Transcript ready.");
        } catch (error) {
          if (!signal.aborted)
            notify(
              error instanceof RangeError
                ? error.message
                : "Gemini Transcribe could not process the recording. Try a shorter clip.",
            );
        } finally {
          clearTimeout(timeout);
          if (current.current === job) {
            if (signal.aborted) notify("Transcription timed out.");
            current.current = null;
            setPhase("idle");
          }
        }
      };
      recorder.start();
      setPhase("recording");
    } catch (error) {
      if (!signal.aborted) {
        cancel();
        notify(
          error instanceof DOMException && error.name === "NotAllowedError"
            ? "Microphone access was denied. Allow microphone access for Nexus in your browser settings and try again."
            : "Could not start recording. Check that your microphone is available and try again.",
        );
      }
    }
  }
  useImperativeHandle(startRef, () => () => void start());
  return (
    <div className="geminiVoice">
      <button
        type="button"
        disabled={phase === "permission" || phase === "sending"}
        onClick={() => (phase === "recording" ? stop.current() : start())}
      >
        <Mic />
        {phase === "recording"
          ? "Stop & transcribe"
          : phase === "sending"
            ? "Transcribing…"
            : phase === "permission"
              ? "Opening mic…"
              : "Record with Gemini"}
      </button>
      {phase !== "idle" && (
        <button type="button" onClick={cancel}>
          Cancel
        </button>
      )}
      <small role="status">
        {message ||
          "Audio goes to Google via Vercel when stopped or after 30 seconds."}
      </small>
    </div>
  );
}
