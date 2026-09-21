import React, { useEffect, useRef, useState } from "react";
import { CharacterCustomizer } from "./CharacterCustomizer.jsx";
import { normalizeAppearance } from "@hidewild/game/appearance";
import { TutorialCinema } from "./TutorialCinema.jsx";
import { createWorld } from "./world-view.js";
import { icon } from "./icons.js";
import { audio } from "./audio.js";
import { MAPS, SIZE, sight } from "@hidewild/game/world";
import { TAG_RANGE } from "@hidewild/game/tag";
import {
  DIFFICULTIES,
  difficultyFor,
  seekerHint,
} from "@hidewild/game/difficulty";
import "./react.css";
import { LobbyHub, Rankings } from "./LobbyHub.jsx";
import { RoomChat } from "./RoomChat.jsx";
import { InstallPrompt } from "./InstallPrompt.jsx";
const API = (import.meta.env.VITE_GAME_SERVER_URL || "").replace(/\/$/, "");
const touch = matchMedia("(pointer: coarse)").matches ||
  (import.meta.env.DEV && new URLSearchParams(location.search).get("touch") === "1");
const fullscreenSupported =
  typeof document !== "undefined" &&
  !!(
    document.documentElement.requestFullscreen ||
    document.documentElement.webkitRequestFullscreen
  );
function isFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}
function requestFullscreen() {
  const el = document.documentElement,
    req = el.requestFullscreen || el.webkitRequestFullscreen;
  try {
    req?.call(el)?.catch?.(() => {});
  } catch {}
}
function exitFullscreen() {
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  try {
    exit?.call(document)?.catch?.(() => {});
  } catch {}
}
function lockLandscape() {
  if (!touch) return;
  try {
    screen.orientation?.lock?.("landscape").catch(() => {});
  } catch {}
}
function enterImmersive() {
  const el = document.documentElement,
    req = el.requestFullscreen || el.webkitRequestFullscreen;
  let result;
  try {
    result = req?.call(el);
  } catch {}
  if (result?.then) result.then(lockLandscape).catch(() => {});
  else lockLandscape();
}
const store = {
  get(k) {
    try {
      return sessionStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      sessionStorage.setItem(k, v);
    } catch {}
  },
  remove(k) {
    try {
      sessionStorage.removeItem(k);
    } catch {}
  },
};
async function request(path, data, timeout = 65000) {
  let response;
  try {
    response = await fetch(`${API}/api/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(timeout),
    });
  } catch {
    throw new Error(
      "The game server is waking up or your connection was interrupted. Please try again.",
    );
  }
  const text = await response.text();
  let result;
  try {
    result = JSON.parse(text);
  } catch {
    throw new Error(
      "The game server is starting. Wait a moment and try again.",
    );
  }
  if (!response.ok)
    throw new Error(
      result.error || result.message || "Unable to connect. Please try again.",
    );
  return result;
}
function Icon({ name }) {
  return (
    <span
      className="svg-icon"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: icon(name) }}
    />
  );
}
const guide = [
  {
    title: "Welcome to Hidewild",
    text: "A woodland game of hide & seek across five very different worlds. Play Classic with one seeker, or Squad Hunt with two or three — in a private room with friends, a public room with strangers, or solo against bots.",
    video: "world",
  },
  {
    title: "Five worlds to hide in",
    text: "Blackwood Forest: dense pines and scattered woodland cabins. Frostpine: snow-covered lodges and icy clearings. Oldtown City: urban blocks, wide streets, and concrete cover. Sunfield Village: clustered cottages around a village green. Dune Outpost: sandstone shelters and sparse desert cover. Pick one from the map list before you create a room.",
    video: "world",
  },
  {
    title: "Make it yours",
    text: "Before you join, open the Character tab on the landing screen: skin tone, hair color and style, and top and trouser color, with a live preview you can idle, walk, run, or crouch. Your look is saved on this browser and shown to everyone else — and seekers always wear an orange armband, so they're never a mystery.",
    video: "world",
  },
  {
    title: "Find your feet",
    text: touch
      ? "Move with the left joystick and drag the scene to look. Sprint, Jump, Crouch, and Tag are on the right. Landscape gives you more room."
      : "WASD to move, mouse or drag to look, Shift to sprint, Space to jump, C to crouch, and E to tag. Escape releases the mouse.",
    video: "movement",
  },
  {
    title: "25 seconds to hide",
    text: "One to three seekers are picked randomly, with at least half the room remaining hiders. All seekers are blindfolded for the 25-to-0 countdown. Hiders can use doors, rocks, and trees for cover.",
    video: "hide",
  },
  {
    title: "Seek together",
    text: "Seekers have three minutes to find everyone. Move within 2.5 meters and tap Tag or press E. Walls block tags. Seekers share the win; the hiding team wins if anyone survives. The top-left HUD tracks who's still hiding and who's been found by name, so everyone can follow the round at a glance.",
    video: "seek",
  },
  {
    title: "Caught? You're a ghost",
    text: touch
      ? "Once tagged you become a ghost: fly freely through walls and trees with the joystick, and no one can catch you again. Drag to look around, or pick a hider from the camera row to watch them instead."
      : "Once tagged you become a ghost: fly freely through walls and trees with WASD, Shift to boost, Space up, C down. Drag or mouse-look to orbit, or pick a hider from the camera row — press Tab (Shift+Tab to go back) to cycle through them without reaching for the mouse.",
    video: "seek",
  },
  {
    title: "Watch the hunt unfold",
    text: "Ghosts get extra intel hiders in the round don't: a seeker radar in the bottom-left shows exactly where every seeker is on the map, and the seeker's name is marked and highlighted in the camera-follow row so you always know who's hunting.",
    video: "world",
  },
  {
    title: "Sharpen your skills",
    text: "Play Solo to practice against bots at five difficulty levels — Low, Normal, Medium, High, and Very High — each tuning bot speed, sprinting, and how much direction and distance hint you get while seeking.",
    video: "seek",
  },
  {
    title: "Find your next squad",
    text: "Choose Classic or Squad Hunt and a map. Create a private room and share its code, or use Public Rooms and Quick Join. Public rooms start after 20 seconds and fill to six players with bots. Mark ready between rounds to let the host know.",
    video: "squad",
  },
  {
    title: "Talk, watch, and progress",
    text: "Open Chat to type or record a voice message of up to 20 seconds. Preview before sending; everyone in the room can play it. Caught players can spectate. Earn 25 XP per completed round, 100 for a win, and 10 per tag. Every 200 XP adds a level; check the leaderboard for your badge.",
    video: "world",
  },
];
export default function App() {
  const lastPhase = useRef(null),
    canvas = useRef(null),
    world = useRef(null),
    inputs = useRef({}),
    sessionRef = useRef(null),
    snapRef = useRef(null),
    jumpUntil = useRef(0),
    tagBusy = useRef(false),
    look = useRef(null);
  const [appearance, setAppearance] = useState(() => {
    try {
      return normalizeAppearance(
        JSON.parse(localStorage.getItem("hidewild.appearance") || "{}"),
      );
    } catch {
      return normalizeAppearance();
    }
  });
  function customize(next) {
    setAppearance(next);
    try {
      localStorage.setItem("hidewild.appearance", JSON.stringify(next));
    } catch {}
  }
  const [seekers, setSeekers] = useState(1);
  const [selectedMap, setSelectedMap] = useState("forest"),
    [publicRoom, setPublicRoom] = useState(false);
  const [profile, setProfile] = useState(null);
  const [difficulty, setDifficulty] = useState("normal");
  const [showZero, setShowZero] = useState(false);
  const [session, setSession] = useState(null),
    [snap, setSnap] = useState(null),
    [name, setName] = useState(""),
    [code, setCode] = useState(
      new URLSearchParams(location.search).get("room") || "",
    ),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [connection, setConnection] = useState(""),
    [music, setMusic] = useState(false),
    [invite, setInvite] = useState(false),
    [menu, setMenu] = useState(false),
    [feedback, setFeedback] = useState(""),
    [crouch, setCrouch] = useState(false),
    [sprint, setSprint] = useState(false),
    [followId, setFollowId] = useState(null),
    [fullscreen, setFullscreen] = useState(isFullscreen),
    [portrait, setPortrait] = useState(
      () => matchMedia("(orientation: portrait)").matches,
    ),
    [rotateDismissed, setRotateDismissed] = useState(false),
    [view, setView] = useState("play"),
    [tour, setTour] = useState(() => {
      try {
        return localStorage.getItem("hidewild.tour.v3") ? null : 0;
      } catch {
        return 0;
      }
    }),
    [copyValue, setCopyValue] = useState("");
  useEffect(() => {
    let timer;
    if (lastPhase.current === "hide" && snap?.phase === "seek") {
      setShowZero(true);
      audio.announceCount(0);
      timer = setTimeout(() => setShowZero(false), 600);
    }
    lastPhase.current = snap?.phase;
    return () => clearTimeout(timer);
  }, [snap?.phase]);
  useEffect(() => {
    if (snap?.phase === "hide" && music) audio.announceCount(snap.remaining);
    else if (snap?.phase === "lobby" || snap?.phase === "ended" || !session)
      audio.stopCounting();
  }, [snap?.phase, snap?.remaining, music, session]);
  const me = snap?.players.find((p) => p.id === session?.id),
    host = snap?.players.find((p) => !p.bot),
    covered = (snap?.phase === "hide" || showZero) && me?.role === "seeker",
    hunting = snap?.phase === "seek" && me?.role === "seeker" && !me?.caught,
    spectating = snap?.phase === "seek" && !!me?.caught;
  const inReach =
    hunting &&
    snap.players.some(
      (p) =>
        p.role === "hider" &&
        !p.caught &&
        Math.hypot(p.x - me.x, p.z - me.z, p.y - me.y) <=
          (difficultyFor(snap)?.tagRange ?? TAG_RANGE) &&
        sight(me, p),
    );
  function resetInput() {
    inputs.current = {};
    jumpUntil.current = 0;
    look.current = null;
    setSprint(false);
    setCrouch(false);
  }
  function finishTour() {
    try {
      localStorage.setItem("hidewild.tour.v3", "seen");
    } catch {}
    setTour(null);
  }
  useEffect(() => {
    let view;
    try {
      view = createWorld(
        canvas.current,
        touch,
        inputs,
        snap?.map || selectedMap,
      );
      world.current = view;
    } catch {
      setError(
        "3D graphics are unavailable. Try a browser with WebGL enabled.",
      );
    }
    return () => view?.dispose();
  }, [snap?.map, selectedMap]);
  useEffect(() => {
    const raw = store.get("hidewild.session");
    if (!raw) return;
    let saved;
    try {
      saved = JSON.parse(raw);
    } catch {
      store.remove("hidewild.session");
      return;
    }
    setBusy(true);
    request("resume", { token: saved.token })
      .then((s) => {
        sessionRef.current = s;
        setSession(s);
      })
      .catch(() => {
        store.remove("hidewild.session");
        setError(
          "Your previous room expired. Create a new room to play again.",
        );
      })
      .finally(() => setBusy(false));
  }, []);
  useEffect(() => {
    snapRef.current = snap;
    if (snap && session) world.current?.update(snap, session.id);
    if (snap) audio.setPhase(snap.phase);
  }, [snap, session]);
  useEffect(() => {
    if (!session) return;
    sessionRef.current = session;
    store.set("hidewild.session", JSON.stringify(session));
    setConnection("Connecting to room…");
    const stream = new EventSource(
      `${API}/api/events?token=${encodeURIComponent(session.token)}`,
    );
    let connected = false;
    stream.onmessage = (e) => {
      connected = true;
      setSnap(JSON.parse(e.data));
      setConnection("Connected");
    };
    stream.onerror = () => {
      connected = false;
      setConnection("Reconnecting… Your place is saved for 60 seconds.");
      resetInput();
    };
    let sending = false;
    const interval = setInterval(async () => {
      if (sending || !connected) return;
      sending = true;
      try {
        await request(
          "input",
          {
            token: session.token,
            yaw: world.current?.yaw || 0,
            ...inputs.current,
            jump: Date.now() < jumpUntil.current || !!inputs.current.jump,
          },
          3000,
        );
      } catch {
      } finally {
        sending = false;
      }
    }, 50);
    return () => {
      stream.close();
      clearInterval(interval);
    };
  }, [session]);
  useEffect(() => {
    document.body.classList.toggle("playing", !!session);
    return () => document.body.classList.remove("playing");
  }, [session]);
  useEffect(() => {
    const onChange = () => setFullscreen(isFullscreen());
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("webkitfullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      document.removeEventListener("webkitfullscreenchange", onChange);
    };
  }, []);
  useEffect(() => {
    if (!session) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [session]);
  useEffect(() => {
    const mq = matchMedia("(orientation: portrait)");
    const onChange = () => setPortrait(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  useEffect(() => {
    setRotateDismissed(false);
  }, [session]);
  useEffect(() => {
    document.body.classList.toggle("ghost-mode", spectating);
    return () => document.body.classList.remove("ghost-mode");
  }, [spectating]);
  useEffect(() => {
    if (!spectating) setFollowId(null);
  }, [spectating]);
  useEffect(() => {
    if (followId && !snap?.players.some((p) => p.id === followId && !p.caught))
      setFollowId(null);
  }, [snap, followId]);
  useEffect(() => {
    world.current?.setFollow(followId);
  }, [followId]);
  useEffect(() => {
    const blur = () => {
      resetInput();
      audio.pause();
    };
    const visible = () => {
      if (document.hidden) blur();
      else audio.resume();
    };
    const focus = () => audio.resume();
    window.addEventListener("focus", focus);
    window.addEventListener("resize", resetInput);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.removeEventListener("focus", focus);
      window.removeEventListener("resize", resetInput);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);
  useEffect(() => {
    if (tour !== null || invite || menu) {
      resetInput();
      if (document.pointerLockElement) document.exitPointerLock();
    }
  }, [tour, invite, menu]);
  useEffect(() => {
    const held = new Set();
    const update = () => {
      inputs.current = {
        forward: Number(held.has("KeyW")) - Number(held.has("KeyS")),
        side: Number(held.has("KeyA")) - Number(held.has("KeyD")),
        sprint: held.has("ShiftLeft") || held.has("ShiftRight"),
        crouch: held.has("KeyC"),
        jump: held.has("Space"),
      };
    };
    const down = (e) => {
      if (
        !sessionRef.current ||
        e.target.closest("input,textarea") ||
        document.querySelector("[role=dialog]")
      )
        return;
      if (e.code === "KeyE") {
        e.preventDefault();
        const meNow = snapRef.current?.players.find(
          (p) => p.id === sessionRef.current?.id,
        );
        if (!e.repeat && !meNow?.caught) tag();
        return;
      }
      if (e.code === "Backspace") {
        e.preventDefault();
        return;
      }
      if (e.code === "Escape") {
        e.preventDefault();
        if (!e.repeat) setMenu(true);
        return;
      }
      if (e.code === "Tab") {
        e.preventDefault();
        const snap = snapRef.current;
        const meNow = snap?.players.find(
          (p) => p.id === sessionRef.current?.id,
        );
        const ghost = snap?.phase === "seek" && !!meNow?.caught;
        if (!ghost || e.repeat) return;
        const others = snap.players.filter(
          (p) => p.id !== sessionRef.current?.id && !p.caught,
        );
        const ids = [null, ...others.map((p) => p.id)];
        setFollowId((prev) => {
          const idx = ids.indexOf(prev);
          const step = e.shiftKey ? -1 : 1;
          return ids[(idx + step + ids.length) % ids.length];
        });
        return;
      }
      if (
        [
          "KeyW",
          "KeyA",
          "KeyS",
          "KeyD",
          "ShiftLeft",
          "ShiftRight",
          "Space",
          "KeyC",
        ].includes(e.code)
      ) {
        e.preventDefault();
        held.add(e.code);
        update();
      }
    };
    const up = (e) => {
      held.delete(e.code);
      if (!touch) update();
    };
    const clear = () => held.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    };
  }, []);
  async function join(mode, roomCode) {
    if (busy) return;
    if (mode === "join" && !/^[A-Z0-9]{6}$/.test(code.trim().toUpperCase())) {
      setError("Enter the six-character room code from your host.");
      return;
    }
    enterImmersive();
    setBusy(true);
    setError("");
    try {
      const s = await request("join", {
        name: name.trim() || "Explorer",
        code:
          mode === "public"
            ? roomCode
            : mode === "join"
              ? code.trim().toUpperCase()
              : undefined,
        quick: mode === "quick",
        public: mode === "create" && publicRoom,
        map: selectedMap,
        seekers,
        appearance,
        profileToken: (() => {
          try {
            return localStorage.getItem("hidewild.profileToken");
          } catch {
            return null;
          }
        })(),
        practice: mode === "practice",
        difficulty,
      });
      try {
        localStorage.setItem("hidewild.profileToken", s.profileToken);
      } catch {}
      setProfile(s.profile);
      sessionRef.current = s;
      setSession(s);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function tag() {
    const s = sessionRef.current;
    if (!s || tagBusy.current) return;
    tagBusy.current = true;
    setFeedback("Checking tag…");
    try {
      const r = await request("tag", { token: s.token }, 5000);
      setFeedback(r.message);
      if (r.ok) audio.playCaughtSting();
    } catch (e) {
      setFeedback(e.message);
    } finally {
      tagBusy.current = false;
    }
  }
  async function start() {
    try {
      await request("start", { token: session.token });
      setFeedback("");
    } catch (e) {
      setFeedback(e.message);
    }
  }
  function leave() {
    if (sessionRef.current)
      request("leave", { token: sessionRef.current.token }, 3000).catch(
        () => {},
      );
    try {
      screen.orientation?.unlock?.();
    } catch {}
    resetInput();
    store.remove("hidewild.session");
    sessionRef.current = null;
    if (me?.profile) setProfile(me.profile);
    setSession(null);
    setSnap(null);
    setMenu(false);
    setInvite(false);
    world.current?.update(null, null);
  }
  async function copy(value) {
    try {
      await navigator.clipboard.writeText(value);
      setFeedback("Copied — send it to a friend.");
      setCopyValue("");
    } catch {
      setCopyValue(value);
      setFeedback("Select the text below and copy it.");
    }
  }
  const link = session ? `${location.origin}/?room=${session.code}` : "";
  async function share() {
    if (!navigator.share) return copy(link);
    try {
      await navigator.share({
        title: "Join Hidewild",
        text: `Room ${session.code}`,
        url: link,
      });
    } catch (e) {
      if (e.name !== "AbortError") copy(link);
    }
  }
  function lookStart(e) {
    if (!session || covered || e.button > 0) return;
    e.currentTarget.focus();
    if (!touch && e.currentTarget.requestPointerLock) {
      const pending = e.currentTarget.requestPointerLock();
      pending?.catch(() => {});
    }
    look.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    // Pointer lock can invalidate capture before the request resolves.
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* Mouse lock handles movement. */ }
  }
  function lookMove(e) {
    if (!touch && document.pointerLockElement === canvas.current) {
      world.current?.look(e.movementX, e.movementY);
      return;
    }
    const p = look.current;
    if (!p || p.id !== e.pointerId) return;
    world.current?.look(e.clientX - p.x, e.clientY - p.y);
    look.current = { ...p, x: e.clientX, y: e.clientY };
  }
  const toggleCrouch = () => {
    const on = !crouch;
    setCrouch(on);
    inputs.current.crouch = on;
  };
  const toggleFullscreen = () => {
    if (isFullscreen()) exitFullscreen();
    else requestFullscreen();
  };
  return (
    <>
      <canvas
        ref={canvas}
        className="world"
        tabIndex={0}
        aria-label="3D woodland game"
        onPointerDown={lookStart}
        onPointerMove={lookMove}
        onPointerUp={() => (look.current = null)}
        onPointerCancel={() => (look.current = null)}
      />
      <div className="shade" />
      <header className={session ? "compact" : ""}>
        <a
          className="brand"
          href="/"
          onClick={(e) => {
            if (session) {
              e.preventDefault();
              setMenu(true);
            }
          }}
        >
          <Icon name="forest" /> HIDEWILD
        </a>
        <div className="header-actions">
          {!session && (
            <button className="how-to-play" onClick={() => setTour(0)}>
              How to play <Icon name="arrow" />
            </button>
          )}
          {fullscreenSupported && (
            <button
              className="icon-button"
              onClick={toggleFullscreen}
              aria-pressed={fullscreen}
              aria-label={fullscreen ? "Exit full screen" : "Enter full screen"}
            >
              <Icon name={fullscreen ? "collapse" : "expand"} />
            </button>
          )}
          <button
            className="icon-button"
            onClick={() => {
              const on = audio.toggle();
              setMusic(on);
            }}
            aria-pressed={music}
            aria-label={
              music ? "Mute music and countdown" : "Enable music and countdown"
            }
          >
            <Icon name="volume" />
          </button>
          {session && (
            <button
              className="icon-button"
              aria-label="Open game menu"
              onClick={() => setMenu(true)}
            >
              <Icon name="menu" />
            </button>
          )}
        </div>
      </header>
      {!session ? (
        <main className="landing">
          <div className="eyebrow">A WOODLAND GAME OF HIDE & SEEK</div>
          <h1>
            The woods
            <br />
            keep <em>secrets.</em>
          </h1>
          <p>
            Find your hiding place. Bring your friends.
            <br />
            Leave the ordinary behind.
          </p>
          <nav className="view-tabs" role="tablist" aria-label="Home sections"
            onKeyDown={(event) => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
              event.preventDefault();
              const order = ["play", "rooms", "character", "settings"];
              const idx = order.indexOf(view);
              const next =
                event.key === "Home"
                  ? order[0]
                  : event.key === "End"
                    ? order[order.length - 1]
                    : order[
                        (idx +
                          (event.key === "ArrowRight" ? 1 : -1) +
                          order.length) %
                          order.length
                      ];
              setView(next);
              event.currentTarget.querySelector(`#home-tab-${next}`)?.focus();
            }}>
            <button
              role="tab"
              id="home-tab-play"
              aria-controls="home-panel-play"
              aria-selected={view === "play"}
              tabIndex={view === "play" ? 0 : -1}
              onClick={() => setView("play")}
            >
              Play
            </button>
            <button
              role="tab"
              id="home-tab-rooms"
              aria-controls="home-panel-rooms"
              aria-selected={view === "rooms"}
              tabIndex={view === "rooms" ? 0 : -1}
              onClick={() => setView("rooms")}
            >
              Public rooms
            </button>
            <button
              role="tab"
              id="home-tab-character"
              aria-controls="home-panel-character"
              aria-selected={view === "character"}
              tabIndex={view === "character" ? 0 : -1}
              onClick={() => setView("character")}
            >
              Character
            </button>
            <button
              role="tab"
              id="home-tab-settings"
              aria-controls="home-panel-settings"
              aria-selected={view === "settings"}
              tabIndex={view === "settings" ? 0 : -1}
              onClick={() => setView("settings")}
            >
              Game settings
            </button>
          </nav>
          <section className="join-card" id="home-panel-play" role="tabpanel" aria-labelledby="home-tab-play" hidden={view !== "play"}>
            <label>
              Your callsign
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={20}
                autoComplete="nickname"
                placeholder="Explorer"
              />
            </label>
            <div className="join-actions">
              <button
                className="primary"
                disabled={busy}
                onClick={() => join("create")}
              >
                Create room <Icon name="next" />
              </button>
              <button disabled={busy} onClick={() => join("practice")}>
                Practice solo
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                join("join");
              }}
            >
              <label>
                Have an invite?
                <input
                  aria-label="Room code"
                  value={code}
                  onChange={(e) =>
                    setCode(
                      e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, "")
                        .slice(0, 6),
                    )
                  }
                  maxLength={6}
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="ROOM CODE"
                />
              </label>
              <button disabled={busy}>Join</button>
            </form>
            {busy && (
              <p role="status">
                Connecting… Free servers may take a minute to wake.
              </p>
            )}
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
          </section>
          <section className="join-card" id="home-panel-character" role="tabpanel" aria-labelledby="home-tab-character" hidden={view !== "character"}>
            <CharacterCustomizer value={appearance} onChange={customize} active={view === "character"} />
          </section>
          <section className="join-card" id="home-panel-settings" role="tabpanel" aria-labelledby="home-tab-settings" hidden={view !== "settings"}>
            <label className="difficulty">
              Map
              <select
                value={selectedMap}
                disabled={busy}
                onChange={(e) => setSelectedMap(e.target.value)}
              >
                {Object.entries(MAPS).map(([id, m]) => (
                  <option key={id} value={id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <small>{MAPS[selectedMap].detail}</small>
            </label>
            <label className="difficulty">
              Seekers per round
              <select
                value={seekers}
                onChange={(e) => setSeekers(Number(e.target.value))}
                disabled={busy}
              >
                <option value={1}>Classic · 1 seeker</option>
                <option value={2}>Squad Hunt · up to 2 seekers</option>
                <option value={3}>Squad Hunt · up to 3 seekers</option>
              </select>
              <small>
                Chosen randomly each round. At least half the players remain
                hiders.
              </small>
            </label>
            <label className="room-visibility">
              <input
                type="checkbox"
                checked={publicRoom}
                onChange={(e) => setPublicRoom(e.target.checked)}
              />{" "}
              Make my new room public
            </label>
            <label className="difficulty">
              Solo difficulty
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                disabled={busy}
              >
                {Object.entries(DIFFICULTIES).map(([key, value]) => (
                  <option key={key} value={key}>
                    {value.label}
                  </option>
                ))}
              </select>
              <small>{DIFFICULTIES[difficulty].detail}</small>
            </label>
            <CountdownLanguage />
          </section>
          <section id="home-panel-rooms" role="tabpanel" aria-labelledby="home-tab-rooms" hidden={view !== "rooms"}>
            {view === "rooms" && <LobbyHub join={join} busy={busy} profile={profile} />}
          </section>
          <div className="landing-meta">
            2–10 players · Solo practice · Touch & keyboard
          </div>
        </main>
      ) : (
        <div className={`game-ui ${touch ? "touch" : ""}`} data-phase={snap?.phase}>
          <div className="top-hud">
            <div>
              <small>
                {snap?.phase === "lobby"
                  ? "GATHER YOUR FRIENDS"
                  : spectating
                    ? "GHOST MODE"
                    : me?.caught
                      ? "FOUND"
                      : me?.role === "seeker"
                        ? "SEEKER"
                        : "HIDER"}
              </small>
              <button className="room-button" onClick={() => setInvite(true)}>
                Room {session.code} <Icon name="share" />
              </button>
              {snap && ["hide", "seek"].includes(snap.phase) && (
                <>
                  <div className="hider-count">
                    <span className="hiding">
                      {
                        snap.players.filter(
                          (p) => p.role === "hider" && !p.caught,
                        ).length
                      }{" "}
                      hiding
                    </span>
                    <span className="dot">·</span>
                    <span className="found">
                      {
                        snap.players.filter(
                          (p) => p.role === "hider" && p.caught,
                        ).length
                      }{" "}
                      found
                    </span>
                  </div>
                  <div className="hider-list">
                    {snap.players
                      .filter((p) => p.role === "hider")
                      .map((p) => (
                        <span
                          key={p.id}
                          className={`hider-chip ${p.caught ? "caught" : ""}`}
                        >
                          <Icon
                            name={
                              p.caught
                                ? "caught"
                                : p.bot
                                  ? "forest"
                                  : "user"
                            }
                          />
                          {p.name}
                        </span>
                      ))}
                  </div>
                </>
              )}
            </div>
            <div className="timer">
              <small>{snap?.phase || "CONNECTING"}</small>
              <strong>
                {snap?.phase === "lobby"
                  ? "Ready"
                  : `${Math.floor((snap?.remaining || 0) / 60)}:${String((snap?.remaining || 0) % 60).padStart(2, "0")}`}
              </strong>
            </div>
          </div>
          <RoomChat
            session={session}
            snap={snap}
            request={request}
            resetInput={resetInput}
          />
          <div className="notice" role="status">
            {connection !== "Connected" ? connection : snap?.message}
          </div>
          {snap && ["lobby", "ended"].includes(snap.phase) && (
            <section className="lobby-panel">
              <div className="lobby-content">
              <p>
                {MAPS[snap.map]?.name} ·{" "}
                {snap.public
                  ? `Public · starts in ${snap.autoStart}s`
                  : "Private room"}
              </p>
              <h2>
                {snap.phase === "ended"
                  ? "Round finished"
                  : "Ready when you are."}
              </h2>
              <p>
                {snap.players.length}/10 explorers ·{" "}
                {host?.id === session.id
                  ? "You are the host"
                  : "Waiting for the host"}
              </p>
              <div className="player-list">
                {snap.players.map((p) => (
                  <span key={p.id}>
                    <Icon name={p.bot ? "forest" : "user"} />
                    {p.name}{" "}
                    {p.bot
                      ? "· Bot"
                      : `· Lv. ${p.profile?.level || 1} ${p.profile?.badge || "Explorer"}`}
                    {p.id === session.id ? " (you)" : ""}
                  </span>
                ))}
              </div>
              <p>
                {snap.players.filter((p) => !p.bot && p.ready).length}/
                {snap.players.filter((p) => !p.bot).length} players ready · Up
                to {snap.seekers || 1} seekers
              </p>
              {me?.result && snap.phase === "ended" && (
                <p className="profile-badge">
                  {me.result.won ? "Your team won" : "Round complete"} · +
                  {me.result.xp} XP · {me.result.tags} tags
                </p>
              )}
              <button onClick={() => setInvite(true)}>Invite friends</button>
              <details>
                <summary>Room leaderboard</summary>
                <Rankings entries={snap.leaderboard} />
              </details>
              </div>
              <div className="lobby-actions">
              {host?.id === session.id && (
                <button
                  className="primary"
                  disabled={snap.players.length < 2}
                  onClick={start}
                >
                  {snap.players.length < 2
                    ? "Invite a friend to start"
                    : snap.phase === "ended"
                      ? "Play again"
                      : "Start round"}
                </button>
              )}
              <button
                aria-pressed={!!me?.ready}
                onClick={async () => {
                  try {
                    await request("ready", {
                      token: session.token,
                      ready: !me?.ready,
                    });
                  } catch (e) {
                    setFeedback(e.message);
                  }
                }}
              >
                {me?.ready ? "Ready ✓" : "Mark ready"}
              </button>
              </div>
            </section>
          )}
          {hunting && seekerHint(snap, me) && (
            <div className="seeker-hint">
              <Icon name="forest" />
              {seekerHint(snap, me)}
            </div>
          )}
          {!spectating && (
            <div className="stamina" data-low={(me?.stamina ?? 100) < 25}>
              <div className="stamina-heading"><span>Stamina</span><strong>{Math.round(me?.stamina ?? 100)}%</strong></div>
              <div className="stamina-track" role="progressbar" aria-label="Stamina" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(me?.stamina ?? 100)}>
                <div className="stamina-fill" style={{ transform: `scaleX(${Math.max(0, Math.min(100, me?.stamina ?? 100)) / 100})` }} />
              </div>
              <small>{me?.exhausted ? (me.stamina >= 25 ? "Release sprint to reset" : "Recovering · walk to rest") : me?.sprinting ? "Sprinting" : (me?.stamina ?? 100) < 100 ? "Recovering" : "Sprint ready"}</small>
            </div>
          )}
          {spectating && (
            <div className="ghost-hud">
              <div className="seeker-hint ghost-banner">
                <Icon name="ghost" />
                You&rsquo;re a ghost now. Fly freely through walls and trees —
                nothing can stop you or catch you. Watch the rest of the
                round.
              </div>
              <div
                className="ghost-follow"
                role="group"
                aria-label="Spectate camera"
              >
                <button
                  aria-pressed={!followId}
                  onClick={() => setFollowId(null)}
                >
                  <Icon name="ghost" /> Free fly
                </button>
                {snap.players
                  .filter((p) => p.id !== session.id && !p.caught)
                  .map((p) => (
                    <button
                      key={p.id}
                      className={p.role === "seeker" ? "seeker" : ""}
                      aria-pressed={followId === p.id}
                      onClick={() => setFollowId(p.id)}
                    >
                      <Icon
                        name={
                          p.role === "seeker"
                            ? "target"
                            : p.bot
                              ? "forest"
                              : "user"
                        }
                      />
                      {p.name}
                      {p.role === "seeker" ? " · Seeker" : ""}
                    </button>
                  ))}
              </div>
            </div>
          )}
          {covered && (
            <div className="blindfold">
              <Icon name="forest" />
              <span>EYES COVERED</span>
              <h2>No peeking.</h2>
              <strong>{showZero ? 0 : Math.max(0, snap.remaining)}</strong>
              <p>
                Seconds until the hunt.
                <br />
                Listen to the woods.
              </p>
            </div>
          )}
          {!covered && !me?.caught && (
            <>
              <div className="look-hint">
                {touch
                  ? "Drag the scene to look"
                  : "WASD move · click for mouse look · Shift sprint · Esc release"}
              </div>
              {touch ? (
                <div className="touch-deck">
                  <Joystick
                    resetKey={`${menu}-${invite}-${tour}-${connection}`}
                    onMove={(forward, side) => {
                      inputs.current.forward = forward;
                      inputs.current.side = side;
                    }}
                  />
                  <div className="touch-actions">
                    <button
                      aria-pressed={sprint}
                      onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        setSprint(true);
                        inputs.current.sprint = true;
                      }}
                      onPointerUp={() => {
                        setSprint(false);
                        inputs.current.sprint = false;
                      }}
                      onPointerCancel={() => {
                        setSprint(false);
                        inputs.current.sprint = false;
                      }}
                    >
                      Sprint
                    </button>
                    <button aria-pressed={crouch} onClick={toggleCrouch}>
                      Crouch
                    </button>
                    <button
                      onClick={() => (jumpUntil.current = Date.now() + 220)}
                    >
                      Jump
                    </button>
                    {me?.role === "seeker" && (
                      <button
                        className={inReach ? "primary" : ""}
                        onClick={tag}
                      >
                        Tag
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <button
                  className={`desktop-tag ${inReach ? "primary" : ""}`}
                  onClick={tag}
                >
                  E · Tag
                </button>
              )}
            </>
          )}
          {spectating && (
            <>
              <div className="look-hint">
                {followId
                  ? touch
                    ? "Drag to look around · pick Free fly to move"
                    : "Mouse look to orbit · pick Free fly to move · Tab to switch"
                  : touch
                    ? "Drag to look · joystick to fly"
                    : "WASD to fly · mouse look · Shift boost · Space up · C down · Tab to switch"}
              </div>
              {touch && !followId && (
                <div className="touch-deck">
                  <Joystick
                    resetKey={`${menu}-${invite}-${tour}-${connection}`}
                    onMove={(forward, side) => {
                      inputs.current.forward = forward;
                      inputs.current.side = side;
                    }}
                  />
                  <div className="touch-actions">
                    <button
                      aria-pressed={sprint}
                      onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        setSprint(true);
                        inputs.current.sprint = true;
                      }}
                      onPointerUp={() => {
                        setSprint(false);
                        inputs.current.sprint = false;
                      }}
                      onPointerCancel={() => {
                        setSprint(false);
                        inputs.current.sprint = false;
                      }}
                    >
                      Boost
                    </button>
                    <button
                      onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        inputs.current.jump = true;
                      }}
                      onPointerUp={() => (inputs.current.jump = false)}
                      onPointerCancel={() => (inputs.current.jump = false)}
                    >
                      Up
                    </button>
                    <button
                      onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        inputs.current.crouch = true;
                      }}
                      onPointerUp={() => (inputs.current.crouch = false)}
                      onPointerCancel={() => (inputs.current.crouch = false)}
                    >
                      Down
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
          <div className="tag-feedback" role="status">
            {feedback || (inReach ? "Hider in reach — tag now" : "")}
          </div>
          {snap?.phase === "seek" && me?.role !== "seeker" && (
            <Minimap players={snap.players} me={me} />
          )}
        </div>
      )}
      {session && touch && portrait && !rotateDismissed && (
        <div className="rotate-prompt" role="status">
          <Icon name="rotate" />
          <h2>Turn your device sideways</h2>
          <p>Hidewild plays best in landscape — wider view, easier controls.</p>
          <button className="primary" onClick={() => setRotateDismissed(true)}>
            Continue in portrait
          </button>
        </div>
      )}
      {tour !== null && (
        <Modal title={guide[tour].title} onClose={finishTour}>
          <span className="eyebrow">
            FIELD GUIDE · {tour + 1} / {guide.length}
          </span>
          <TutorialCinema chapter={guide[tour].video || "world"} />
          <p>{guide[tour].text}</p>
          <div className="modal-actions">
            <button onClick={finishTour}>Skip tour</button>
            {tour > 0 && (
              <button onClick={() => setTour(tour - 1)}>Back</button>
            )}
            <button
              className="primary"
              onClick={() =>
                tour === guide.length - 1 ? finishTour() : setTour(tour + 1)
              }
            >
              {tour === guide.length - 1 ? "Let’s play" : "Next"}
            </button>
          </div>
        </Modal>
      )}
      {invite && (
        <Modal title="Bring your friends" onClose={() => setInvite(false)}>
          <p>Share this code while you keep the room open.</p>
          <strong className="big-code">{session.code}</strong>
          <div className="modal-actions">
            <button onClick={() => copy(session.code)}>Copy code</button>
            <button onClick={() => copy(link)}>Copy link</button>
            <button className="primary" onClick={share}>
              Share
            </button>
          </div>
          {copyValue && (
            <input
              aria-label="Copy invite manually"
              readOnly
              value={copyValue}
              onFocus={(e) => e.target.select()}
            />
          )}
          <p role="status">{feedback}</p>
        </Modal>
      )}
      {menu && (
        <Modal title="Game menu" onClose={() => setMenu(false)}>
          <CountdownLanguage />
          <p>
            Leaving the page saves your place for 60 seconds. Active rounds keep
            running.
          </p>
          <div className="modal-actions">
            <button
              onClick={() => {
                setMenu(false);
                setInvite(true);
              }}
            >
              Invite friends
            </button>
            <button
              onClick={() => {
                setMenu(false);
                setTour(0);
              }}
            >
              Controls & rules
            </button>
            <button onClick={leave}>Leave room</button>
            <button className="primary" onClick={() => setMenu(false)}>
              Resume
            </button>
          </div>
        </Modal>
      )}
      <InstallPrompt />
    </>
  );
}
function Joystick({ onMove, resetKey }) {
  const ref = useRef(null),
    pointer = useRef(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const reset = () => {
    pointer.current = null;
    setPos({ x: 0, y: 0 });
    onMove(0, 0);
  };
  useEffect(() => {
    reset();
  }, [resetKey]);
  useEffect(() => {
    window.addEventListener("blur", reset);
    return () => window.removeEventListener("blur", reset);
  }, []);
  function move(e) {
    if (pointer.current !== e.pointerId) return;
    const r = ref.current.getBoundingClientRect(),
      dx = e.clientX - r.left - r.width / 2,
      dy = e.clientY - r.top - r.height / 2,
      dist = Math.hypot(dx, dy),
      scale = Math.min(1, 42 / (dist || 1));
    setPos({ x: dx * scale, y: dy * scale });
    onMove(
      dist < 8 ? 0 : (-dy * scale) / 42,
      dist < 8 ? 0 : (-dx * scale) / 42,
    );
  }
  return (
    <div
      ref={ref}
      className="joystick"
      role="group"
      aria-label="Movement joystick"
      onPointerDown={(e) => {
        pointer.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={reset}
      onPointerCancel={reset}
      onLostPointerCapture={reset}
    >
      <span style={{ transform: `translate(${pos.x}px,${pos.y}px)` }} />
      <small>MOVE</small>
    </div>
  );
}
function Minimap({ players, me }) {
  const project = (x, z) => ({
    x: ((x + SIZE) / (SIZE * 2)) * 100,
    y: ((z + SIZE) / (SIZE * 2)) * 100,
  });
  const seekers = players.filter((p) => p.role === "seeker");
  const mine = me && project(me.x, me.z);
  return (
    <div className="minimap" role="img" aria-label="Seeker radar">
      <small>SEEKER RADAR</small>
      <svg viewBox="0 0 100 100">
        {mine && (
          <circle className="minimap-dot minimap-me" cx={mine.x} cy={mine.y} r="3" />
        )}
        {seekers.map((s) => {
          const p = project(s.x, s.z);
          return (
            <circle
              key={s.id}
              className="minimap-dot minimap-seeker"
              cx={p.x}
              cy={p.y}
              r="4"
            />
          );
        })}
      </svg>
    </div>
  );
}
function Modal({ title, onClose, children }) {
  const panel = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    panel.current.focus();
    function key(e) {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        const els = [...panel.current.querySelectorAll("button,input")];
        const first = els[0],
          last = els.at(-1);
        if (
          e.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === panel.current)
        ) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      previous?.focus();
    };
  }, []);
  return (
    <div className="modal-overlay">
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={panel}
      >
        <button
          className="modal-close"
          onClick={onClose}
          aria-label="Close dialog"
        >
          <Icon name="close" />
        </button>
        <h2>{title}</h2>
        {children}
      </section>
    </div>
  );
}

function CountdownLanguage() {
  const [language, setLanguage] = useState(audio.getLanguage);
  const [available, setAvailable] = useState(audio.hasMalayalamVoice);
  useEffect(() => {
    const refresh = () => setAvailable(audio.hasMalayalamVoice());
    window.speechSynthesis?.addEventListener("voiceschanged", refresh);
    refresh();
    return () =>
      window.speechSynthesis?.removeEventListener("voiceschanged", refresh);
  }, []);
  return (
    <label className="difficulty">
      Countdown voice / എണ്ണൽ ശബ്ദം
      <select
        value={language}
        onChange={(e) => {
          setLanguage(e.target.value);
          audio.setLanguage(e.target.value);
        }}
      >
        <option value="en-US">English</option>
        <option value="ml-IN" lang="ml">
          മലയാളം (Malayalam)
        </option>
      </select>
      {language === "ml-IN" && !available && (
        <small role="status">
          Please install a Malayalam text-to-speech voice in your device’s speech
          or accessibility settings, then reload the game. If your device offers
          no Malayalam voice, you can keep using English for the countdown.
        </small>
      )}
    </label>
  );
}
