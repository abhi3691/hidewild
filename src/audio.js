const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
const PATTERNS = {
  lobby: [0, 4, 2, 4],
  hide: [0, 2, 0, 3, 0, 2, 4, 2],
  seek: [0, 2, 4, 2, 5, 4, 2, 0, 1, 3, 5, 3, 6, 5, 3, 1],
  ended: [4, 2, 0],
};
const TEMPO = { lobby: 92, hide: 104, seek: 152, ended: 92 };

function createAudio() {
  let ctx = null,
    master = null,
    musicGain = null,
    sfxGain = null,
    ambientSource = null,
    schedulerId = null,
    nextNoteTime = 0,
    step = 0,
    phase = "lobby",
    on = false;

  function ensure() {
    if (ctx) return ctx;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.3;
    musicGain.connect(master);
    sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.75;
    sfxGain.connect(master);
    return ctx;
  }

  function tone(freq, start, dur, type, dest, peak) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g);
    g.connect(dest);
    o.start(start);
    o.stop(start + dur + 0.05);
  }

  function scheduleNote(time) {
    const pattern = PATTERNS[phase] || PATTERNS.lobby;
    const idx = pattern[step % pattern.length];
    const freq = SCALE[idx];
    const dur = phase === "seek" ? 0.13 : 0.22;
    tone(
      freq,
      time,
      dur,
      phase === "seek" ? "square" : "triangle",
      musicGain,
      phase === "seek" ? 0.1 : 0.14,
    );
    if (phase === "seek" && step % 4 === 0)
      tone(freq / 2, time, dur * 1.4, "sawtooth", musicGain, 0.07);
    step++;
  }

  function scheduler() {
    const tempo = TEMPO[phase] || TEMPO.lobby;
    while (nextNoteTime < ctx.currentTime + 0.12) {
      scheduleNote(nextNoteTime);
      nextNoteTime += 60 / tempo / 2;
    }
  }

  function startAmbient() {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      last = (last + Math.random() * 0.02 - 0.01) * 0.99;
      data[i] = last;
    }
    ambientSource = ctx.createBufferSource();
    ambientSource.buffer = buffer;
    ambientSource.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = 0.22;
    ambientSource.connect(gain).connect(master);
    ambientSource.start();
  }

  function toggle() {
    if (on) {
      on = false;
      if (schedulerId) clearInterval(schedulerId);
      schedulerId = null;
      if (ctx) ctx.close();
      ctx = null;
      return false;
    }
    on = true;
    ensure();
    startAmbient();
    step = 0;
    nextNoteTime = ctx.currentTime + 0.05;
    schedulerId = setInterval(scheduler, 25);
    return true;
  }

  function setPhase(p) {
    if (!PATTERNS[p]) p = "lobby";
    if (p === phase) return;
    phase = p;
    step = 0;
  }

  function sting(notes, type = "triangle", dest = "sfx") {
    if (!on) return;
    ensure();
    const t = ctx.currentTime;
    notes.forEach(([freq, offset, dur, peak], i) => {
      tone(freq, t + offset, dur, type, dest === "music" ? musicGain : sfxGain, peak ?? 0.22);
    });
  }

  let voice = null;
  function pickVoice() {
    if (!window.speechSynthesis) return null;
    const voices = speechSynthesis.getVoices();
    return (
      voices.find((v) => /en/i.test(v.lang) && /male|david|daniel|fred/i.test(v.name)) ||
      voices.find((v) => /en/i.test(v.lang)) ||
      voices[0] ||
      null
    );
  }
  if (window.speechSynthesis)
    speechSynthesis.addEventListener("voiceschanged", () => {
      voice = pickVoice();
    });

  return {
    toggle,
    isOn: () => on,
    setPhase,
    announceCount(n) {
      if (!on) return;
      ensure();
      const t = ctx.currentTime;
      tone(1900, t, 0.03, "square", sfxGain, 0.06);
      tone(1200, t + 0.03, 0.02, "square", sfxGain, 0.04);
      if (!window.speechSynthesis) return;
      try {
        const u = new SpeechSynthesisUtterance(String(n));
        if (voice) u.voice = voice;
        u.rate = 1.2;
        u.pitch = 0.75;
        u.volume = 0.85;
        speechSynthesis.speak(u);
      } catch {
        /* speech synthesis unavailable */
      }
    },
    playCaughtSting() {
      if (!on) return;
      ensure();
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      o.type = "sine";
      const g = ctx.createGain();
      o.connect(g);
      g.connect(sfxGain);
      o.frequency.setValueAtTime(760, t);
      o.frequency.exponentialRampToValueAtTime(140, t + 0.45);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.3, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.start(t);
      o.stop(t + 0.55);
    },
    playTowelDrop() {
      sting([
        [523.25, 0, 0.12, 0.2],
        [659.25, 0.08, 0.12, 0.2],
        [783.99, 0.16, 0.28, 0.22],
      ]);
    },
    playHuntStart() {
      sting([
        [220, 0, 0.18, 0.18],
        [220, 0.14, 0.18, 0.18],
        [293.66, 0.28, 0.3, 0.2],
      ], "square");
    },
    playRoundEnd(good) {
      const notes = good
        ? [
            [523.25, 0, 0.16, 0.2],
            [659.25, 0.12, 0.16, 0.2],
            [783.99, 0.24, 0.16, 0.2],
            [1046.5, 0.36, 0.4, 0.24],
          ]
        : [
            [392.0, 0, 0.2, 0.2],
            [349.23, 0.16, 0.2, 0.2],
            [293.66, 0.32, 0.5, 0.22],
          ];
      sting(notes);
    },
  };
}

export const audio = createAudio();
