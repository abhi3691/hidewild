import * as THREE from "three";
import "./style.css";
import { icon } from "./icons.js";
import { initTour } from "./tour.js";
import { TAG_RANGE } from "./tag.js";
import { cabins, trees, rocks, blocked, sight } from "./world.js";
import { audio } from "./audio.js";
const API_BASE = (import.meta.env.VITE_GAME_SERVER_URL || "").replace(
  /\/$/,
  "",
);
const HIDE_SECONDS = 25;
const isTouch =
  matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
if (isTouch) document.documentElement.classList.add("touch");
const app = document.querySelector("#app");
app.innerHTML = `<canvas id="world"></canvas><div class="vignette"></div><header><a class="brand">${icon("forest")} HIDEWILD<span>FIELD NOTES / VOL. 01</span></a><div class="header-right"><span class="dot"></span> BLACKWOOD VALLEY <button id="sound">SOUND OFF</button></div></header><main id="landing"><div class="eyebrow">A MULTIPLAYER GAME OF DISAPPEARING</div><h1>The woods<br>keep <i>secrets.</i></h1><p>A quiet village. A restless seeker. And a hundred<br>places to become invisible. Find yours.</p><div class="joincard"><div class="card-top"><span>ENTER THE WILDERNESS</span><span>01 — 10 PLAYERS</span></div><label>YOUR CALLSIGN<input id="name" maxlength="20" placeholder="Wanderer" autocomplete="off"></label><div class="actions"><button id="create" class="primary">Create a room <span>${icon("arrow")}</span></button><button id="practice">Explore solo ${icon("arrow")}</button></div><div class="joinline"><input id="code" maxlength="6" placeholder="ROOM CODE" aria-label="Room code"><button id="join">Join friends ${icon("next")}</button></div><div id="error" role="alert"></div></div><div class="features"><span>${icon("users")} &nbsp; LIVE MULTIPLAYER</span><span>${icon("move")} &nbsp; EXPLORE & HIDE</span><span>${icon("timer")} &nbsp; 3 MINUTE HUNT</span></div></main><aside id="location"><span>THE FIRST PLAYGROUND</span><h3>Blackwood<br>Valley</h3><p>Cabins, tall pines & forgotten trails.</p><div>190 × 190 M &nbsp; / &nbsp; WOODLAND</div></aside><footer id="footer"><span>LEAVE NO TRACE. MAKE NO SOUND.</span><button id="rules">How to play <span>${icon("arrow")}</span></button><span>BUILT FOR THE CHASE &nbsp; ${icon("forest")}</span></footer><div id="hud" hidden><div class="hudtop"><div><small id="room"></small><div class="room-invite"><button id="invite-toggle" type="button">${icon("users")} <span>Invite friends</span> ${icon("chevronDown")}</button><div class="invite-body"><div class="invite-body-inner"><div class="invite-code-row"><strong id="invite-code"></strong><button id="copy-code" type="button">${icon("copy")} Copy code</button></div><div class="invite-actions"><button id="copy-link" type="button">${icon("link")} Copy invite link</button><button id="share-room" type="button">${icon("share")} Share</button></div><div id="invite-status" role="status" aria-live="polite"></div><input id="invite-fallback" aria-label="Invite to copy manually" readonly hidden></div></div></div><h2 id="role"></h2></div><div class="timer"><small id="phase"></small><strong id="timer">00:00</strong></div></div><div id="notice"></div><div id="roster"></div><div id="crosshair">${icon("crosshair")}</div><div id="blindfold" hidden><div class="towel-weave"></div><div class="blindfold-inner"><span class="eyebrow">EYES COVERED</span><h2>No peeking.</h2><p id="blindfold-text">Everyone is slipping into the woods to hide.</p><strong id="blindfold-timer">25</strong><span>seconds until the towel drops</span></div></div><div id="touch-controls" hidden><div id="joystick" aria-hidden="true"><div id="joystick-thumb"></div></div><div id="touch-actions"><button id="touch-crouch" type="button" aria-label="Crouch">${icon("chevronDown")}<span>Crouch</span></button><button id="touch-jump" type="button" aria-label="Jump">${icon("chevronUp")}<span>Jump</span></button></div></div><div class="hudbottom"><div><small>STAMINA</small><progress id="stamina" max="100" value="100"></progress></div><div class="keys">W A S D &nbsp; Move &nbsp; · &nbsp; SHIFT Sprint &nbsp; · &nbsp; C Crouch<br>SPACE Jump &nbsp; · &nbsp; E Tag &nbsp; · &nbsp; Mouse Look &nbsp; · &nbsp; ESC Release</div><button id="start" class="primary">Start round ${icon("next")}</button><button id="leave">Leave</button></div><div id="tag-controls"><button id="tag-action" type="button">${icon("target")} <kbd>E</kbd> Tag</button><div id="tag-hint"></div><div id="tag-feedback" role="status" aria-live="polite"></div></div><button id="lock">Click to explore</button></div><dialog id="help"><button id="close" aria-label="Close rules">${icon("close")}</button><div class="eyebrow">THE RULES OF THE WOODS</div><h2>Hide well.<br>Seek carefully.</h2><p>One player becomes the seeker. Everyone else gets <b>25 seconds</b> to disappear while the seeker waits.</p><p>The seeker has <b>3 minutes</b> to find everyone. Get within 2.5 meters and ${isTouch ? "tap <b>Tag</b>" : "press <b>E</b>"} to tag. Walls block tags. Hiders win if anyone survives.</p><p>${isTouch ? "Use the joystick to walk (push to the edge to sprint) and drag the screen to look. Tap Crouch to duck and Jump to hop over cover." : "Use WASD to walk, the mouse to look, Shift to sprint, C to crouch, and Space to jump."} Sprinting drains stamina. Walk to recover.</p><p>Create a room and share its code. The host starts each round; the seeker rotates. Solo exploration includes four practice bots.</p><small>${isTouch ? "Optimized for touchscreens — play upright, portrait mode." : "Desktop keyboard and mouse recommended."}</small></dialog>`;
const inviteCode = new URLSearchParams(location.search).get("room");
if (inviteCode)
  document.querySelector("#code").value = inviteCode
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
const openTour = initTour();
const scene = new THREE.Scene();
scene.background = new THREE.Color("#a9bbad");
scene.fog = new THREE.FogExp2("#a9bbad", 0.009);
const renderer = new THREE.WebGLRenderer({
  canvas: document.querySelector("canvas"),
  antialias: true,
});
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.3 : 1.7));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = isTouch ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const camera = new THREE.PerspectiveCamera(
  52,
  innerWidth / innerHeight,
  0.1,
  350,
);
scene.add(new THREE.HemisphereLight(0xe3f0e2, 0x52543c, 2.2));
const sun = new THREE.DirectionalLight(0xffe2ad, 3);
sun.position.set(-35, 60, 20);
sun.castShadow = true;
const shadowRes = isTouch ? 1024 : 2048;
sun.shadow.mapSize.set(shadowRes, shadowRes);
Object.assign(sun.shadow.camera, {
  left: -90,
  right: 90,
  top: 90,
  bottom: -90,
  far: 180,
});
sun.shadow.bias = -0.0005;
scene.add(sun);
const mats = {};
function mat(c) {
  return (mats[c] ??= new THREE.MeshStandardMaterial({
    color: c,
    roughness: 0.95,
  }));
}
function box(x, y, z, w, h, d, c, parent = scene) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function cone(x, y, z, r, h, c, parent = scene, shadow = true) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mat(c));
  m.position.set(x, y, z);
  m.castShadow = shadow;
  parent.add(m);
  return m;
}
box(0, -0.18, 0, 205, 0.3, 205, "#717c4d");
box(0, -0.005, 0, 12, 0.05, 187, "#a39976");
box(0, 0.005, 1, 180, 0.05, 7, "#a39976");
for (const [x, z, w, d] of cabins) {
  box(x - w / 2, 1.8, z, 0.5, 3.6, d, "#655b48");
  box(x + w / 2, 1.8, z, 0.5, 3.6, d, "#655b48");
  box(x, 1.8, z - d / 2, w, 3.6, 0.5, "#71654f");
  box(x - w / 3, 1.8, z + d / 2, w / 3, 3.6, 0.5, "#88765a");
  box(x + w / 3, 1.8, z + d / 2, w / 3, 3.6, 0.5, "#88765a");
  box(x, 3.2, z + d / 2, w / 3, 0.8, 0.5, "#88765a");
  box(x, 0.05, z, w, 0.16, d, "#aa9470");
  const roof = cone(x, 4.3, z, Math.max(w, d) * 0.8, 2.8, "#414e43");
  roof.geometry.dispose();
  roof.geometry = new THREE.ConeGeometry(Math.max(w, d) * 0.8, 2.8, 4);
  roof.rotation.y = Math.PI / 4;
  box(x + 2, 4.5, z - 1, 0.9, 2, 0.9, "#797b6b");
  for (const off of [-w / 3, w / 3]) {
    box(x + off, 2, z + d / 2 + 0.28, 1.2, 1.1, 0.05, "#b8b98b");
    box(x + off, 2, z + d / 2 + 0.32, 0.07, 1.2, 0.06, "#3a4338");
  }
  for (let i = 0; i < 8; i++)
    box(x, 0.4 + i * 0.38, z - d / 2 - 0.26, w, 0.035, 0.05, "#4e4a3b");
}
for (const t of trees) {
  box(t.x, 1.8 * t.s, t.z, 0.55 * t.s, 3.6 * t.s, 0.55 * t.s, "#62513d");
  for (let i = 0; i < 3; i++)
    cone(
      t.x,
      (3 + i * 1.5) * t.s,
      t.z,
      (2.1 - i * 0.4) * t.s,
      3.8 * t.s,
      ["#394d38", "#465c40", "#53694b"][i],
    );
}
for (const [x, z, w, d] of rocks) {
  const m = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1, 0),
    mat("#858775"),
  );
  m.position.set(x, 0.8, z);
  m.scale.set(w * 0.6, 1.8, d * 0.6);
  m.castShadow = true;
  scene.add(m);
}
for (let i = 0; i < 1300; i++) {
  const x = Math.sin(i * 127.1) * 92,
    z = Math.sin(i * 311.7) * 92;
  if (Math.abs(x) < 7 || Math.abs(z) < 5 || blocked(x, z)) continue;
  cone(x, 0.18, z, 0.12, 0.4, i % 3 ? "#82915a" : "#b8ad71", scene, false);
}
for (let i = 0; i < 20; i++) {
  const x = -80 + i * 8;
  box(x, 1, -82, 0.2, 2, 0.2, "#6b6650");
  box(x + 4, 1.2, -82, 8, 0.13, 0.13, "#6b6650");
  box(x + 4, 0.6, -82, 8, 0.13, 0.13, "#6b6650");
}
const avatars = new Map();
function avatar(p) {
  const g = new THREE.Group();
  const c = p.role === "seeker" ? "#c77751" : "#d2bf82";
  const body = box(0, 1.08, 0, 0.62, 0.7, 0.38, c, g);
  const head = box(0, 1.68, 0, 0.4, 0.42, 0.4, "#dab494", g);
  box(0, 1.89, 0, 0.45, 0.16, 0.46, "#555841", g);
  box(0, 1.16, -0.27, 0.4, 0.5, 0.2, "#4c5844", g);
  const legs = [
    box(-0.17, 0.4, 0, 0.23, 0.75, 0.25, "#39493e", g),
    box(0.17, 0.4, 0, 0.23, 0.75, 0.25, "#39493e", g),
  ];
  const arms = [
    box(-0.43, 1.02, 0, 0.2, 0.68, 0.23, c, g),
    box(0.43, 1.02, 0, 0.2, 0.68, 0.23, c, g),
  ];
  scene.add(g);
  const a = { g, legs, arms, body, last: new THREE.Vector3(), role: p.role };
  avatars.set(p.id, a);
  return a;
}
let session = null,
  state = null,
  yaw = Math.PI,
  pitch = 0.3,
  keys = {},
  source,
  sendTimer,
  audioCtx,
  controlsActive = false,
  dragging = false,
  joyForward = 0,
  joySide = 0,
  touchSprint = false,
  touchCrouch = false,
  touchJump = false;
const $ = (s) => document.querySelector(s);
const post = async (path, data) => {
  const r = await fetch(API_BASE + "/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const b = await r.json();
  if (!r.ok) throw new Error(b.error || "Connection failed");
  return b;
};
async function join(mode) {
  try {
    $("#error").textContent = "Connecting…";
    session = await post("join", {
      name: $("#name").value,
      code: mode === "join" ? $("#code").value : undefined,
      practice: mode === "practice",
    });
    $("#landing").hidden = true;
    $("#location").hidden = true;
    $("#footer").hidden = true;
    $("#hud").hidden = false;
    if (isTouch) {
      controlsActive = true;
      $("#lock").hidden = true;
      $("#touch-controls").hidden = false;
    }
    requestWakeLock();
    source = new EventSource(API_BASE + "/api/events?token=" + session.token);
    let prevPhase = null,
      prevMessage = null,
      prevRemaining = null;
    source.onmessage = (e) => {
      state = JSON.parse(e.data);
      updateHUD();
      if (audio.isOn()) {
        if (state.phase !== prevPhase) {
          audio.setPhase(state.phase);
          if (prevPhase === "hide" && state.phase === "seek")
            audio.playHuntStart();
          if (state.phase === "ended")
            audio.playRoundEnd(/Hiders win/.test(state.message));
          prevPhase = state.phase;
        }
        if (
          state.message &&
          state.message !== prevMessage &&
          /was found!$/.test(state.message)
        )
          audio.playCaughtSting();
        if (state.phase === "hide" && state.remaining !== prevRemaining) {
          const count = HIDE_SECONDS - state.remaining;
          if (count >= 1 && count <= HIDE_SECONDS) audio.announceCount(count);
        }
      }
      prevRemaining = state.phase === "hide" ? state.remaining : null;
      prevMessage = state.message;
    };
    source.onerror = () => {
      $("#notice").textContent =
        "Connection interrupted. Leave and rejoin to reconnect.";
    };
    sendTimer = setInterval(() => {
      if (!session) return;
      const forward = Math.max(
        -1,
        Math.min(1, (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) + joyForward),
      );
      const side = Math.max(
        -1,
        Math.min(1, (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0) + joySide),
      );
      post("input", {
        token: session.token,
        yaw,
        forward,
        side,
        sprint: !!keys.ShiftLeft || touchSprint,
        crouch: !!keys.KeyC || touchCrouch,
        jump: !!keys.Space || touchJump,
      }).catch(() => {});
    }, 50);
  } catch (e) {
    $("#error").textContent = e.message;
  }
}
$("#create").onclick = () => join("create");
$("#join").onclick = () => {
  if (!$("#code").value.trim()) {
    $("#error").textContent = "Enter your friend’s room code.";
    return;
  }
  join("join");
};
$("#practice").onclick = () => join("practice");
$("#rules").onclick = openTour;
$("#close").onclick = () => $("#help").close();
$("#start").onclick = () =>
  post("start", { token: session.token }).catch(
    (e) => ($("#notice").textContent = e.message),
  );
$("#leave").onclick = () => location.reload();
let wakeLock = null;
async function requestWakeLock() {
  try {
    wakeLock = await navigator.wakeLock?.request("screen");
  } catch {
    wakeLock = null;
  }
}
document.addEventListener("visibilitychange", () => {
  if (session && document.visibilityState === "visible") requestWakeLock();
});
async function capture() {
  if (isTouch) return;
  controlsActive = true;
  $("#lock").hidden = true;
  try {
    await renderer.domElement.requestPointerLock();
  } catch {
    $("#notice").textContent =
      "Mouse capture unavailable: drag the scene to look. WASD to move.";
  }
}
$("#lock").onclick = capture;
renderer.domElement.onclick = () => {
  if (session && !controlsActive && !isTouch) capture();
};
renderer.domElement.addEventListener("mousedown", () => {
  if (session && !isTouch) {
    dragging = true;
    controlsActive = true;
  }
});
window.addEventListener("mouseup", () => (dragging = false));
document.addEventListener("pointerlockchange", () => {
  if (isTouch) return;
  controlsActive = !!document.pointerLockElement;
  $("#lock").hidden = controlsActive;
  keys = {};
});
window.addEventListener("blur", () => (keys = {}));
window.addEventListener("keydown", (e) => {
  if (
    session &&
    e.code === "KeyE" &&
    !e.target.closest("input,textarea,[contenteditable=true]") &&
    !document.querySelector("dialog[open]")
  ) {
    e.preventDefault();
    if (!e.repeat) tagNow();
    return;
  }
  if (session && controlsActive) {
    if (e.code === "Escape") {
      controlsActive = false;
      $("#lock").hidden = false;
      keys = {};
      return;
    }
    keys[e.code] = true;
    e.preventDefault();
  }
});
window.addEventListener("keyup", (e) => (keys[e.code] = false));
window.addEventListener("mousemove", (e) => {
  if (isTouch) return;
  if (document.pointerLockElement || dragging) {
    yaw -= e.movementX * 0.003;
    pitch = Math.max(-0.1, Math.min(1.1, pitch + e.movementY * 0.002));
  }
});

if (isTouch) {
  $(".keys").textContent =
    "Left thumb: move (push to the edge to sprint) · Drag screen: look";
  const joystickEl = $("#joystick"),
    thumbEl = $("#joystick-thumb");
  let joyTouchId = null;
  function joystickVector(t) {
    const rect = joystickEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2,
      cy = rect.top + rect.height / 2;
    const max = rect.width / 2;
    let dx = t.clientX - cx,
      dy = t.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > max) {
      dx = (dx / dist) * max;
      dy = (dy / dist) * max;
    }
    thumbEl.style.transform = `translate(${dx}px,${dy}px)`;
    joySide = -dx / max;
    joyForward = -dy / max;
    touchSprint = dist / max > 0.72;
    joystickEl.classList.toggle("sprinting", touchSprint);
  }
  function joystickReset() {
    joyTouchId = null;
    joySide = 0;
    joyForward = 0;
    touchSprint = false;
    joystickEl.classList.remove("sprinting");
    thumbEl.style.transform = "translate(0,0)";
  }
  joystickEl.addEventListener(
    "touchstart",
    (e) => {
      if (joyTouchId !== null) return;
      const t = e.changedTouches[0];
      joyTouchId = t.identifier;
      joystickVector(t);
      e.preventDefault();
    },
    { passive: false },
  );
  joystickEl.addEventListener(
    "touchmove",
    (e) => {
      for (const t of e.changedTouches)
        if (t.identifier === joyTouchId) joystickVector(t);
      e.preventDefault();
    },
    { passive: false },
  );
  const joystickEnd = (e) => {
    for (const t of e.changedTouches)
      if (t.identifier === joyTouchId) joystickReset();
  };
  joystickEl.addEventListener("touchend", joystickEnd);
  joystickEl.addEventListener("touchcancel", joystickEnd);

  let lookTouchId = null,
    lookLastX = 0,
    lookLastY = 0;
  renderer.domElement.addEventListener(
    "touchstart",
    (e) => {
      if (
        !session ||
        !controlsActive ||
        document.querySelector("dialog[open]") ||
        lookTouchId !== null
      )
        return;
      const t = e.changedTouches[0];
      lookTouchId = t.identifier;
      lookLastX = t.clientX;
      lookLastY = t.clientY;
    },
    { passive: true },
  );
  renderer.domElement.addEventListener(
    "touchmove",
    (e) => {
      let moved = false;
      for (const t of e.changedTouches) {
        if (t.identifier !== lookTouchId) continue;
        moved = true;
        const dx = t.clientX - lookLastX,
          dy = t.clientY - lookLastY;
        lookLastX = t.clientX;
        lookLastY = t.clientY;
        yaw -= dx * 0.0055;
        pitch = Math.max(-0.1, Math.min(1.1, pitch + dy * 0.0035));
      }
      if (moved) e.preventDefault();
    },
    { passive: false },
  );
  const lookEnd = (e) => {
    for (const t of e.changedTouches)
      if (t.identifier === lookTouchId) lookTouchId = null;
  };
  renderer.domElement.addEventListener("touchend", lookEnd);
  renderer.domElement.addEventListener("touchcancel", lookEnd);

  const jumpBtn = $("#touch-jump"),
    crouchBtn = $("#touch-crouch");
  jumpBtn.addEventListener(
    "touchstart",
    (e) => {
      touchJump = true;
      jumpBtn.classList.add("active");
      e.preventDefault();
    },
    { passive: false },
  );
  const jumpEnd = () => {
    touchJump = false;
    jumpBtn.classList.remove("active");
  };
  jumpBtn.addEventListener("touchend", jumpEnd);
  jumpBtn.addEventListener("touchcancel", jumpEnd);
  crouchBtn.addEventListener(
    "touchstart",
    (e) => {
      touchCrouch = !touchCrouch;
      crouchBtn.classList.toggle("active", touchCrouch);
      e.preventDefault();
    },
    { passive: false },
  );
}
function updateHUD() {
  const me = state.players.find((p) => p.id === session.id);
  if (!me) return;
  $("#invite-code").textContent = state.code;
  $("#room").textContent =
    "ROOM " + state.code + " · " + state.players.length + "/10 EXPLORERS";
  $("#role").textContent = me.caught
    ? "You were found"
    : me.role === "seeker"
      ? "You are the seeker"
      : "Stay a secret.";
  $("#phase").textContent = state.phase.toUpperCase();
  $("#timer").textContent =
    state.phase === "lobby"
      ? "READY"
      : `${Math.floor(state.remaining / 60)
          .toString()
          .padStart(
            2,
            "0",
          )}:${(state.remaining % 60).toString().padStart(2, "0")}`;
  $("#notice").textContent = state.message;
  $("#stamina").value = me.stamina;
  updateTagHUD(me);
  $("#roster").replaceChildren(
    ...state.players.map((p) => {
      const el = document.createElement("div");
      el.innerHTML = icon(
        p.caught ? "caught" : p.role === "seeker" ? "target" : "user",
      );
      el.append(
        document.createTextNode(p.name + (p.id === session.id ? " (you)" : "")),
      );
      return el;
    }),
  );
  const host = state.players.find((p) => !p.bot);
  $("#start").hidden =
    host?.id !== me.id || !["lobby", "ended"].includes(state.phase);
  $("#start").disabled = state.players.length < 2;
  $("#start").innerHTML =
    state.players.length < 2
      ? "Waiting for a friend…"
      : (state.phase === "ended" ? "Play again " : "Start round ") +
        icon("next");
  updateBlindfold(me);
}
const blindfoldEl = $("#blindfold");
function updateBlindfold(me) {
  const covered = state.phase === "hide" && me.role === "seeker" && !me.caught;
  if (covered) {
    blindfoldEl.hidden = false;
    blindfoldEl.classList.remove("lifting");
    const count = Math.max(
      1,
      Math.min(HIDE_SECONDS, HIDE_SECONDS - state.remaining),
    );
    $("#blindfold-timer").textContent = count;
  } else if (!blindfoldEl.hidden && !blindfoldEl.classList.contains("lifting")) {
    blindfoldEl.classList.add("lifting");
    audio.playTowelDrop();
    setTimeout(() => {
      blindfoldEl.hidden = true;
      blindfoldEl.classList.remove("lifting");
    }, 750);
  }
}
$("#sound").onclick = () => {
  const on = audio.toggle();
  $("#sound").textContent = on ? "SOUND ON" : "SOUND OFF";
  if (on && state) audio.setPhase(state.phase);
};
let lastW = innerWidth,
  lastH = innerHeight,
  resizeRAF = null;
function applyResize() {
  resizeRAF = null;
  camera.aspect = lastW / lastH;
  camera.updateProjectionMatrix();
  renderer.setSize(lastW, lastH);
}
function resize() {
  const w = innerWidth,
    h = innerHeight;
  if (w === lastW && h === lastH) return;
  lastW = w;
  lastH = h;
  if (resizeRAF) cancelAnimationFrame(resizeRAF);
  resizeRAF = requestAnimationFrame(applyResize);
}
window.addEventListener("resize", resize);
applyResize();
let prev = performance.now();
function animate(t) {
  requestAnimationFrame(animate);
  const dt = Math.min((t - prev) / 1000, 0.1);
  prev = t;
  if (state) {
    for (const p of state.players) {
      let a = avatars.get(p.id);
      if (a && a.role !== p.role) {
        scene.remove(a.g);
        avatars.delete(p.id);
        a = null;
      }
      a ??= avatar(p);
      const target = new THREE.Vector3(p.x, p.y, p.z),
        moving = a.g.position.distanceTo(target) > 0.08;
      a.g.position.lerp(target, 1 - Math.exp(-dt * 15));
      a.g.rotation.y = p.yaw;
      a.g.scale.y = p.crouch ? 0.65 : 1;
      a.g.visible = !p.caught;
      a.legs.forEach(
        (l, i) =>
          (l.rotation.x = moving
            ? Math.sin(t * 0.012 + i * Math.PI) * 0.55
            : 0),
      );
      a.arms.forEach(
        (l, i) =>
          (l.rotation.x = moving
            ? -Math.sin(t * 0.012 + i * Math.PI) * 0.4
            : 0),
      );
    }
    for (const [id, a] of avatars)
      if (!state.players.some((p) => p.id === id)) {
        scene.remove(a.g);
        avatars.delete(id);
      }
    const me = state.players.find((p) => p.id === session.id);
    if (me) {
      const focus = new THREE.Vector3(me.x, me.y + (me.crouch ? 1 : 1.7), me.z);
      let distance = 6;
      for (let d = 0.4; d < 6; d += 0.3)
        if (blocked(me.x - Math.sin(yaw) * d, me.z - Math.cos(yaw) * d)) {
          distance = Math.max(0.35, d - 0.4);
          break;
        }
      const desired = focus
        .clone()
        .add(
          new THREE.Vector3(
            -Math.sin(yaw) * distance,
            Math.sin(pitch) * distance + 1,
            -Math.cos(yaw) * distance,
          ),
        );
      camera.position.lerp(desired, 1 - Math.exp(-dt * 12));
      camera.lookAt(
        focus
          .clone()
          .add(new THREE.Vector3(Math.sin(yaw) * 3, 0, Math.cos(yaw) * 3)),
      );
      if (state.phase === "hide" && me.role === "seeker") {
        scene.fog.density = 0.5;
      } else scene.fog.density = 0.009;
    }
  } else {
    const a = t * 0.000015;
    camera.position.set(48 + Math.sin(a) * 7, 31, 49 + Math.cos(a) * 6);
    camera.lookAt(-8, 0, -12);
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);

function inviteUrl() {
  const url = new URL(location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("room", session.code);
  return url.href;
}
async function copyInvite(value, success) {
  const status = $("#invite-status");
  const fallback = $("#invite-fallback");
  try {
    if (!navigator.clipboard?.writeText)
      throw new Error("Clipboard unavailable");
    await navigator.clipboard.writeText(value);
    fallback.hidden = true;
    status.textContent = success;
  } catch {
    fallback.hidden = false;
    fallback.value = value;
    fallback.focus();
    fallback.select();
    status.textContent = "Select and copy below (Ctrl+C or ⌘C).";
  }
}
if (!isTouch) $(".room-invite").classList.add("expanded");
$("#invite-toggle").onclick = () =>
  $(".room-invite").classList.toggle("expanded");
$("#copy-code").onclick = () => copyInvite(session.code, "Room code copied.");
$("#copy-link").onclick = () => copyInvite(inviteUrl(), "Invite link copied.");
$("#share-room").onclick = async () => {
  if (!navigator.share) {
    await copyInvite(inviteUrl(), "Invite link copied — send it to a friend.");
    return;
  }
  try {
    await navigator.share({
      title: "Join my Hidewild room",
      text: `Join my Hidewild game. Room code: ${session.code}`,
      url: inviteUrl(),
    });
    $("#invite-status").textContent = "Invite shared.";
  } catch (error) {
    if (error.name !== "AbortError")
      await copyInvite(
        inviteUrl(),
        "Invite link copied — send it to a friend.",
      );
  }
};

let tagPending = false;
async function tagNow() {
  if (!session || tagPending) return;
  tagPending = true;
  $("#tag-feedback").textContent = "Checking tag…";
  try {
    const result = await post("tag", { token: session.token });
    $("#tag-feedback").textContent = result.message;
    $("#tag-feedback").dataset.success = String(result.ok);
  } catch {
    $("#tag-feedback").textContent =
      "Tag could not reach the server. Please try again.";
    $("#tag-feedback").dataset.success = "false";
  } finally {
    tagPending = false;
  }
}
$("#tag-action").onclick = tagNow;
function updateTagHUD(me) {
  const hunting = state.phase === "seek" && me.role === "seeker" && !me.caught;
  const target =
    hunting &&
    state.players.find(
      (p) =>
        p.role === "hider" &&
        !p.caught &&
        Math.hypot(p.x - me.x, p.z - me.z, p.y - me.y) <= TAG_RANGE &&
        sight(me, p),
    );
  $("#tag-action").classList.toggle("in-range", !!target);
  $("#tag-hint").textContent = target
    ? isTouch
      ? "Hider in reach — tap Tag"
      : "Hider in reach — press E or click Tag"
    : state.phase === "hide"
      ? "Tagging unlocks when the hunt starts"
      : hunting
        ? "Get within 2.5 m of a hider"
        : me.role !== "seeker"
          ? "Hiders escape; the seeker tags"
          : "Start a round to hunt";
}
