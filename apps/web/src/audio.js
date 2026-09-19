// Original score: "Secrets in the Pines". Soft marimba, sustained strings,
// and a low heartbeat during the hunt. No radio noise; spoken countdown is mixed separately.
const melody = [0, 7, 10, 14, 12, 7, 3, 5, 0, 7, 12, 10, 7, 5, 3, -2];
const chords = [
  [0, 3, 7],
  [-5, 0, 3],
  [-2, 2, 7],
  [-7, -2, 2],
];
const hz = (n) => 220 * Math.pow(2, n / 12);
let ctx,
  master,
  bus,
  delay,
  clock,
  on = false,
  phase = "lobby",
  step = 0,
  next = 0;
function note(freq, time, duration, level, pad = false) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(level, time + (pad ? 0.6 : 0.012));
  gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
  gain.connect(bus);
  for (const [multiple, volume] of [
    [1, 1],
    [2, pad ? 0.12 : 0.2],
    [3, 0.035],
  ]) {
    const osc = ctx.createOscillator(),
      partial = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq * multiple;
    partial.gain.value = volume;
    osc.connect(partial).connect(gain);
    osc.start(time);
    osc.stop(time + duration + 0.05);
    osc.onended = () => {
      osc.disconnect();
      partial.disconnect();
    };
  }
  setTimeout(
    () => gain.disconnect(),
    Math.max(0, (time - ctx.currentTime + duration + 0.2) * 1000),
  );
}
function ensure() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain();
  master.gain.value = 0.65;
  master.connect(ctx.destination);
  bus = ctx.createGain();
  bus.gain.value = 0.8;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 2600;
  bus.connect(filter).connect(master);
  delay = ctx.createDelay(2);
  delay.delayTime.value = 0.32;
  const echo = ctx.createGain();
  echo.gain.value = 0.18;
  filter.connect(delay).connect(echo).connect(master);
}
function schedule() {
  if (!on || ctx.state !== "running") return;
  const beat = 60 / (phase === "seek" ? 108 : phase === "hide" ? 76 : 68) / 2;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.03;
  while (next < ctx.currentTime + 0.15) {
    const i = step % 16;
    note(hz(melody[i]), next, 1.4, phase === "seek" ? 0.065 : 0.08);
    if (step % 8 === 0) {
      const chord = chords[Math.floor(step / 8) % 4];
      chord.forEach((n) => note(hz(n - 12), next, beat * 9, 0.025, true));
      note(hz(chord[0] - 24), next, beat * 6, 0.055, true);
    }
    if (phase === "seek" && step % 2 === 0) note(58, next, 0.2, 0.09);
    step++;
    next += beat;
  }
}
export const audio = {
  toggle() {
    if (on) {
      audio.stopCounting();
      on = false;
      clearInterval(clock);
      ctx?.suspend();
      return false;
    }
    try {
      ensure();
      on = true;
      ctx.resume();
      next = ctx.currentTime + 0.03;
      clock = setInterval(schedule, 45);
      return true;
    } catch {
      on = false;
      return false;
    }
  },
  isOn: () => on,
  setPhase(p) {
    if (p !== phase) {
      phase = p;
      step = 0;
      if (ctx) next = ctx.currentTime + 0.05;
    }
  },
  pause() {
    audio.stopCounting();
    if (ctx && on) ctx.suspend();
  },
  resume() {
    if (ctx && on) {
      next = ctx.currentTime + 0.05;
      ctx.resume();
    }
  },
  playCaughtSting() {
    if (on && ctx?.state === "running")
      [0, 7, 12].forEach((n, i) =>
        note(hz(n + 12), ctx.currentTime + i * 0.12, 0.7, 0.07),
      );
  },
};

// Web Speech exposes no gender field. Prefer known female English voices,
// then fall back to the device's English voice when those are not installed.
let countdownVoice = null;
let countdownLanguage = "en-US";
try {
  if (localStorage.getItem("hidewild.voiceLanguage") === "ml-IN")
    countdownLanguage = "ml-IN";
} catch {}
audio.getLanguage = () => countdownLanguage;
audio.hasMalayalamVoice = () =>
  typeof window !== "undefined" &&
  !!window.speechSynthesis
    ?.getVoices()
    .some((v) => /^ml(?:[-_]|$)/i.test(v.lang));
audio.setLanguage = (language) => {
  audio.stopCounting();
  countdownLanguage = language === "ml-IN" ? "ml-IN" : "en-US";
  try {
    localStorage.setItem("hidewild.voiceLanguage", countdownLanguage);
  } catch {}
  if ("speechSynthesis" in window) refreshCountdownVoice();
};
function refreshCountdownVoice() {
  const available = window.speechSynthesis.getVoices();
  const malayalam = available.filter((v) => /^ml(?:[-_]|$)/i.test(v.lang));
  const voices =
    countdownLanguage === "ml-IN" && malayalam.length
      ? malayalam
      : available.filter((v) => /^en(?:[-_]|$)/i.test(v.lang));
  const preferred = [
    /\bsamantha\b/i,
    /\b(zira|aria|jenny|susan|hazel|karen|moira|tessa|sangeeta|veena)\b/i,
    /\b(sobhana|midhun-female|female)\b/i,
  ];
  countdownVoice =
    preferred
      .map((pattern) => voices.find((v) => pattern.test(v.name)))
      .find(Boolean) ||
    voices.find((v) => v.default) ||
    voices.find((v) => /^en-US$/i.test(v.lang)) ||
    voices[0] ||
    null;
}
if (typeof window !== "undefined" && "speechSynthesis" in window) {
  refreshCountdownVoice();
  window.speechSynthesis.addEventListener(
    "voiceschanged",
    refreshCountdownVoice,
  );
}
const countWords = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
  "twenty",
  "twenty one",
  "twenty two",
  "twenty three",
  "twenty four",
  "twenty five",
];
const malayalamWords = [
  "പൂജ്യം",
  "ഒന്ന്",
  "രണ്ട്",
  "മൂന്ന്",
  "നാല്",
  "അഞ്ച്",
  "ആറ്",
  "ഏഴ്",
  "എട്ട്",
  "ഒൻപത്",
  "പത്ത്",
  "പതിനൊന്ന്",
  "പന്ത്രണ്ട്",
  "പതിമൂന്ന്",
  "പതിനാല്",
  "പതിനഞ്ച്",
  "പതിനാറ്",
  "പതിനേഴ്",
  "പതിനെട്ട്",
  "പത്തൊൻപത്",
  "ഇരുപത്",
  "ഇരുപത്തിയൊന്ന്",
  "ഇരുപത്തിരണ്ട്",
  "ഇരുപത്തിമൂന്ന്",
  "ഇരുപത്തിനാല്",
  "ഇരുപത്തിയഞ്ച്",
];
let spokenNumber = null;
let speechGeneration = 0;
audio.announceCount = function (number) {
  if (!on || !ctx || document.hidden || !("speechSynthesis" in window)) return;
  if (!Number.isFinite(number)) return;
  const count = Math.max(0, Math.min(25, Math.floor(number)));
  if (spokenNumber === count) return;
  spokenNumber = count;
  const generation = ++speechGeneration;
  window.speechSynthesis.cancel();
  if (!countdownVoice) refreshCountdownVoice();
  const useMalayalam =
    countdownLanguage === "ml-IN" &&
    countdownVoice &&
    /^ml(?:[-_]|$)/i.test(countdownVoice.lang);
  const speech = new SpeechSynthesisUtterance(
    (useMalayalam ? malayalamWords : countWords)[count],
  );
  if (countdownVoice) speech.voice = countdownVoice;
  speech.lang = countdownVoice?.lang || "en-US";
  speech.rate = 0.95;
  speech.pitch = 1;
  speech.volume = 1;
  bus.gain.setTargetAtTime(0.08, ctx.currentTime, 0.025);
  const restore = () => {
    if (generation === speechGeneration && ctx)
      bus.gain.setTargetAtTime(0.8, ctx.currentTime, 0.1);
  };
  speech.onend = restore;
  speech.onerror = restore;
  window.speechSynthesis.speak(speech);
};
audio.stopCounting = function () {
  spokenNumber = null;
  speechGeneration++;
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  if (ctx) bus.gain.setTargetAtTime(0.8, ctx.currentTime, 0.05);
};
