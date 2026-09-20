import React, { useEffect, useRef, useState } from "react";
import { icon } from "./icons.js";
function Glyph({ name }) {
  return (
    <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: icon(name) }} />
  );
}

export function RoomChat({ session, snap, request, resetInput }) {
  const [open, setOpen] = useState(false),
    [text, setText] = useState("");
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false),
    [seconds, setSeconds] = useState(0),
    [draft, setDraft] = useState(null);
  const capture = useRef({
    generation: 0,
    stream: null,
    recorder: null,
    timer: null,
    ticker: null,
  });
  const draftRef = useRef(null);
  function clearDraft() {
    if (draftRef.current) URL.revokeObjectURL(draftRef.current.url);
    draftRef.current = null;
    setDraft(null);
  }
  function stopRecording(discard = false) {
    const c = capture.current;
    if (discard) c.generation++;
    clearTimeout(c.timer);
    clearInterval(c.ticker);
    if (c.recorder?.state === "recording") c.recorder.stop();
    c.stream?.getTracks().forEach((t) => t.stop());
    c.stream = null;
    setRecording(false);
  }
  useEffect(() => {
    const hide = () => {
      if (document.hidden) stopRecording();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      stopRecording(true);
      if (draftRef.current) URL.revokeObjectURL(draftRef.current.url);
    };
  }, []);
  async function record() {
    setError("");
    setBusy(true);
    clearDraft();
    const c = capture.current,
      generation = ++c.generation;
    try {
      if (
        !navigator.mediaDevices?.getUserMedia ||
        typeof MediaRecorder === "undefined"
      )
        throw new Error(
          "Recording requires HTTPS and a browser that supports microphone recording.",
        );
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: false,
      });
      if (c.generation !== generation) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      c.stream = stream;
      const mimeType = [
        "audio/webm;codecs=opus",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ].find((type) => MediaRecorder.isTypeSupported(type));
      if (!mimeType)
        throw new Error("This browser cannot record a supported audio format.");
      const recorder = (c.recorder = new MediaRecorder(stream, {
        mimeType,
        audioBitsPerSecond: 48000,
      }));
      const chunks = [],
        started = performance.now();
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onerror = () => {
        stopRecording(true);
        setError("Recording failed. Please try again.");
      };
      recorder.onstop = () => {
        if (c.generation !== generation) return;
        const blob = new Blob(chunks, { type: mimeType });
        if (!blob.size || blob.size > 262144) {
          setError("Recording was empty or too large. Try a shorter message.");
          return;
        }
        const next = {
          blob,
          url: URL.createObjectURL(blob),
          mime: mimeType.split(";")[0],
          duration: Math.min(20, (performance.now() - started) / 1000),
        };
        draftRef.current = next;
        setDraft(next);
      };
      recorder.start();
      setRecording(true);
      setSeconds(0);
      c.ticker = setInterval(
        () =>
          setSeconds(
            Math.min(20, Math.floor((performance.now() - started) / 1000)),
          ),
        250,
      );
      c.timer = setTimeout(() => stopRecording(), 20000);
    } catch (e) {
      stopRecording(true);
      setError(
        e.name === "NotAllowedError"
          ? "Allow microphone access in browser settings to record a message."
          : e.message,
      );
    } finally {
      setBusy(false);
    }
  }
  async function sendVoice() {
    if (!draft || busy) return;
    setBusy(true);
    setError("");
    try {
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(draft.blob);
      });
      await request(
        "chat",
        {
          token: session.token,
          audio: { data, mime: draft.mime, duration: draft.duration },
        },
        15000,
      );
      clearDraft();
    } catch (e) {
      setError(e.message || "Could not send recording. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  const end = useRef(null),
    seen = useRef(null);
  const messages = snap?.chat || [];
  const unread =
    !open && messages.length > 0 && messages.at(-1).id !== seen.current;
  useEffect(() => {
    if (open) {
      seen.current = messages.at(-1)?.id;
      end.current?.scrollIntoView({ block: "nearest" });
    }
  }, [open, messages.at(-1)?.id]);
  async function send(e) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      await request("chat", { token: session.token, text: text.trim() }, 8000);
      setText("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <aside className="room-chat" onPointerDown={(e) => e.stopPropagation()}>
      <button
        className="chat-toggle"
        aria-label={unread ? "Chat — unread messages" : "Chat"}
        aria-expanded={open}
        aria-controls="room-chat-panel"
        onClick={() => {
          resetInput();
          document.exitPointerLock?.();
          setOpen(!open);
        }}
      >
        <Glyph name="chat" /> <span className="chat-label">Chat</span> {unread ? "•" : ""}
      </button>
      {open && (
        <section
          id="room-chat-panel"
          className="chat-panel"
          aria-label="Room chat"
          onFocus={resetInput}
        >
          <header>
            <strong>Room chat</strong>
            <button aria-label="Close chat" onClick={() => setOpen(false)}>
              <Glyph name="close" />
            </button>
          </header>
          <small>Messages are shared with everyone in this room.</small>
          <div
            className="chat-messages"
            role="log"
            aria-live="polite"
            aria-relevant="additions"
          >
            {!messages.length && <p>Say hello to your fellow explorers.</p>}
            {messages.map((m) => (
              <p key={m.id}>
                <strong>
                  {m.name}
                  {m.playerId === session.id ? " (you)" : ""}
                </strong>
                <span>
                  {m.audio ? (
                    <VoiceMessage message={m} session={session} />
                  ) : (
                    m.text
                  )}
                </span>
              </p>
            ))}
            <div ref={end} />
          </div>
          <form onSubmit={send}>
            <input
              aria-label="Chat message"
              placeholder="Message the room…"
              maxLength={300}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button
              type="submit"
              aria-label="Send message"
              disabled={busy || !text.trim()}
            >
              <Glyph name="send" />
            </button>
          </form>
          <div className="voice-controls">
            {recording ? (
              <>
                <span role="status">Recording {seconds}/20s</span>
                <button onClick={() => stopRecording()}>Stop</button>
                <button onClick={() => stopRecording(true)}>Cancel</button>
              </>
            ) : draft ? (
              <>
                <audio
                  controls
                  src={draft.url}
                  aria-label="Preview voice message"
                />
                <button disabled={busy} onClick={sendVoice}>
                  Send voice
                </button>
                <button disabled={busy} onClick={clearDraft}>
                  Discard
                </button>
              </>
            ) : (
              <button disabled={busy} onClick={record}>
                <Glyph name="mic" /> Record voice message
              </button>
            )}
          </div>
          {error && (
            <p role="alert" className="chat-error">
              {error}
            </p>
          )}
        </section>
      )}
    </aside>
  );
}

function VoiceMessage({ message, session }) {
  const [url, setUrl] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const active = useRef(null),
    player = useRef(null);
  useEffect(
    () => () => {
      active.current?.abort();
    },
    [],
  );
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  async function load() {
    setBusy(true);
    setError("");
    const controller = new AbortController();
    active.current = controller;
    try {
      const base = (import.meta.env.VITE_GAME_SERVER_URL || "").replace(
        /\/$/,
        "",
      );
      const response = await fetch(
        `${base}/api/chat-audio?token=${encodeURIComponent(session.token)}&id=${encodeURIComponent(message.id)}`,
        { signal: controller.signal },
      );
      if (!response.ok)
        throw new Error("Voice message expired or unavailable.");
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      setUrl(URL.createObjectURL(blob));
    } catch (e) {
      if (!controller.signal.aborted) setError(e.message);
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  useEffect(() => {
    if (url) player.current?.play().catch(() => {});
  }, [url]);
  return (
    <>
      {url ? (
        <audio
          ref={player}
          controls
          src={url}
          aria-label={`Voice message from ${message.name}`}
        />
      ) : (
        <button disabled={busy} onClick={load}>
          <Glyph name="mic" />
          {busy ? "Loading…" : `Play voice · ${Math.ceil(message.duration)}s`}
        </button>
      )}
      {error && <small role="alert">{error}</small>}
    </>
  );
}
