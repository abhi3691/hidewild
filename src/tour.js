import { icon } from "./icons.js";
const STORAGE_KEY = "hidewild.tour.v1";
const isTouch =
  matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
const steps = [
  {
    icon: "forest",
    label: "WELCOME TO BLACKWOOD",
    title: "Your first trip into the woods.",
    text: "Hidewild is a game of hide and seek in an explorable woodland village. Slip into cabins, hide behind rocks, and use the trees as cover.",
    detail: "A quick tour before you enter · 5 steps",
    keys: ["EXPLORE", "HIDE", "SEEK"],
  },
  isTouch
    ? {
        icon: "move",
        label: "01 / FIND YOUR FEET",
        title: "Move with the forest.",
        text: "Use the joystick in the bottom-left to walk, and drag anywhere on screen to look around. Push the joystick to its edge to sprint.",
        detail:
          "Sprinting uses stamina; walking restores it. Tap Crouch to duck low and Jump to hop over cover.",
        keys: ["JOYSTICK · WALK", "EDGE · SPRINT", "DRAG · LOOK", "CROUCH", "JUMP"],
      }
    : {
        icon: "move",
        label: "01 / FIND YOUR FEET",
        title: "Move with the forest.",
        text: "Use WASD to walk and your mouse to look. Click the game to capture your mouse. If capture is unavailable, drag the scene to look around.",
        detail:
          "Hold Shift to sprint, C to crouch, and Space to jump. Sprinting uses stamina; walking restores it. Esc releases the controls.",
        keys: [
          "W A S D · WALK",
          "SHIFT · SPRINT",
          "C · CROUCH",
          "SPACE · JUMP",
        ],
      },
  {
    icon: "timer",
    label: "02 / BECOME A SECRET",
    title: "25 seconds to disappear.",
    text: "One player is the seeker. Everyone else is a hider. When the host starts the round, hiders have 25 seconds to find cover while the seeker waits with obscured vision.",
    detail:
      "Cabin doors are open. Walls, trees, and rocks block movement and tags. Choose a hiding place with a way out.",
    keys: ["HIDERS · FIND COVER", "SEEKER · WAIT"],
  },
  {
    icon: "target",
    label: "03 / THE HUNT IS ON",
    title: "Three minutes. Stay hidden.",
    text: `The seeker has 3 minutes to find everyone. As the seeker, get within 2.5 meters with a clear line of sight and ${isTouch ? "tap Tag" : "press E"} to tag a hider. You cannot tag through walls.`,
    detail:
      "Caught players stop moving. The seeker wins by finding everyone. Hiders win if even one survives the timer. The seeker rotates next round.",
    keys: [
      isTouch ? "TAP · TAG" : "E · TAG",
      "180 SECONDS",
      "ONE SURVIVOR WINS",
    ],
  },
  {
    icon: "arrow",
    label: "04 / MAKE IT YOUR GAME",
    title: "Bring friends. Or practice first.",
    text: "Create a room and share its six-character code with friends using the same game server. Enter their code to join. The host starts the round once at least two players are present.",
    detail:
      "Explore solo adds four practice bots. It is a good place to try the controls. You can replay this tour anytime from How to play.",
    keys: ["CREATE A ROOM", "JOIN FRIENDS", "SOLO PRACTICE"],
  },
];

export function initTour() {
  const dialog = document.createElement("dialog");
  dialog.id = "tour";
  dialog.setAttribute("aria-labelledby", "tour-title");
  dialog.innerHTML = `<div class="tour-top"><span>HIDEWILD / FIELD GUIDE</span><button id="tour-skip" type="button">Skip tour ${icon("arrow")}</button></div><div id="tour-content" aria-live="polite"><div id="tour-icon" aria-hidden="true"></div><div id="tour-label" class="eyebrow"></div><h2 id="tour-title"></h2><p id="tour-text"></p><div id="tour-keys"></div><p id="tour-detail"></p></div><div class="tour-bottom"><div id="tour-progress" aria-label="Tour progress"></div><div class="tour-actions"><button id="tour-back" type="button">Back</button><button id="tour-next" class="primary" type="button">Next ${icon("next")}</button></div></div><small id="tour-count"></small>`;
  document.body.append(dialog);
  const find = (id) => dialog.querySelector(id);
  let index = 0;
  function render() {
    const step = steps[index];
    find("#tour-icon").innerHTML = icon(step.icon);
    for (const field of ["label", "title", "text", "detail"])
      find("#tour-" + field).textContent = step[field];
    find("#tour-keys").replaceChildren(
      ...step.keys.map((text) => {
        const key = document.createElement("span");
        key.textContent = text;
        return key;
      }),
    );
    find("#tour-progress").replaceChildren(
      ...steps.map((_, i) => {
        const dot = document.createElement("span");
        dot.className = i === index ? "active" : "";
        return dot;
      }),
    );
    find("#tour-progress").setAttribute(
      "aria-label",
      `Step ${index + 1} of ${steps.length}`,
    );
    find("#tour-count").textContent =
      `STEP ${index + 1} OF ${steps.length} · ${isTouch ? "TOUCHSCREEN CONTROLS" : "DESKTOP KEYBOARD & MOUSE"}`;
    find("#tour-back").disabled = index === 0;
    find("#tour-next").innerHTML =
      (index === steps.length - 1 ? "Let’s play " : "Next ") + icon("next");
  }
  function finish() {
    try {
      localStorage.setItem(STORAGE_KEY, "seen");
    } catch {
      /* Tour still works when storage is disabled. */
    }
    dialog.close();
    document.querySelector("#name")?.focus();
  }
  const open = () => {
    index = 0;
    render();
    if (!dialog.open) dialog.showModal();
    find("#tour-next").focus();
  };
  find("#tour-next").onclick = () => {
    if (index === steps.length - 1) finish();
    else {
      index++;
      render();
    }
  };
  find("#tour-back").onclick = () => {
    if (index > 0) {
      index--;
      render();
    }
  };
  find("#tour-skip").onclick = finish;
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    finish();
  });
  let seen = false;
  try {
    seen = localStorage.getItem(STORAGE_KEY) === "seen";
  } catch {
    /* Show the guide if storage is unavailable. */
  }
  if (!seen) open();
  return open;
}
