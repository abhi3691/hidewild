import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { randomUUID, randomInt } from "node:crypto";
import { stepPlayer } from "@hidewild/game/physics";
import { attemptTag } from "@hidewild/game/tag";
import { DIFFICULTIES } from "@hidewild/game/difficulty";
import { botInput } from "@hidewild/game/bot-ai";
import { normalizeAppearance } from "@hidewild/game/appearance";
import { MAPS } from "@hidewild/game/world";
import { createProfiles } from "./profiles.js";
export function createGameEngine(options = {}) {
  const profiles = createProfiles(options.profileStore);
  const rooms = new Map(),
    sessions = new Map();
  const limits = new WeakMap();
  const snapshot = (r) => ({
    chat: r.chat,
    seekers: r.seekers,
    map: r.map,
    public: r.public,
    autoStart: r.public
      ? Math.max(0, Math.ceil((r.startAt - Date.now()) / 1000))
      : null,
    leaderboard: [...r.players.values()]
      .filter((p) => !p.bot)
      .map((p) => p.profile)
      .sort((a, b) => b.xp - a.xp),
    code: r.code,
    practice: r.practice,
    difficulty: r.difficulty,
    phase: r.phase,
    remaining: Math.max(0, Math.ceil((r.until - Date.now()) / 1000)),
    message: r.message,
    players: [...r.players.values()].map(
      ({ input, stream, disconnectTimer, profileToken, ...p }) => p,
    ),
  });
  function start(r) {
    if (r.public) {
      while (r.players.size < 6)
        join(
          r,
          ["Moss", "Fern", "Ash", "Cedar", "Birch"][r.players.size % 5],
          true,
        );
    }
    if (r.players.size < 2) return;
    r.phase = "hide";
    r.until = Date.now() + 25000;
    r.message = "Find your hiding place. The seeker is waiting.";
    let i = 0;
    const shuffled = [...r.players.keys()];
    for (let j = shuffled.length - 1; j > 0; j--) {
      const k = randomInt(j + 1);
      [shuffled[j], shuffled[k]] = [shuffled[k], shuffled[j]];
    }
    // Keep at least half the room on the hiding team.
    const seek = new Set(
      shuffled.slice(
        0,
        Math.min(r.seekers || 1, Math.floor(r.players.size / 2)),
      ),
    );
    r.round++;
    for (const p of r.players.values()) {
      Object.assign(p, {
        x: i++ * 2 - 2,
        z: 0,
        y: 0,
        vy: 0,
        vx: 0,
        vz: 0,
        jumpHeld: false,
        stamina: 100,
        exhausted: false,
        sprinting: false,
        recoveryDelay: 0,
        caught: false,
        caughtBy: null,
        role: seek.has(p.id) ? "seeker" : "hider",
        ready: false,
        result: null,
      });
    }
  }
  function join(r, name, bot = false, profileToken, appearance) {
    const id = randomUUID(),
      token = randomUUID();
    const identity = bot
      ? null
      : profiles.get(profileToken, name.slice(0, 20) || "Explorer", appearance);
    const p = {
      appearance:
        identity?.profile.appearance ||
        normalizeAppearance({
          shirt: ["sage", "blue", "rust", "plum", "sand"][r.players.size % 5],
          skin: ["light", "warm", "tan", "brown", "deep"][r.players.size % 5],
          style: r.players.size % 2 ? "short" : "cropped",
        }),
      map: r.map,
      profileToken: identity?.token,
      profile: identity?.profile,
      id,
      name: name.slice(0, 20) || "Wanderer",
      x: r.players.size * 2,
      z: 0,
      y: 0,
      vy: 0,
      yaw: 0,
      stamina: 100,
      crouch: false,
      caught: false,
      role: "hider",
      bot,
      input: {},
    };
    r.players.set(id, p);
    if (!bot) sessions.set(token, { r, p });
    return {
      id,
      token,
      code: r.code,
      profileToken: identity?.token,
      profile: identity?.profile,
    };
  }
  const handle = async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      if (req.method === "OPTIONS") {
        res.writeHead(204).end();
        return;
      }
      if (url.pathname === "/api/health") {
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: true }));
        return;
      }
      if (
        url.pathname === "/api/rooms" ||
        url.pathname === "/api/leaderboard"
      ) {
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Cache-Control", "no-store");
        res.end(
          JSON.stringify(
            url.pathname === "/api/leaderboard"
              ? profiles.leaderboard()
              : [...rooms.values()]
                  .filter(
                    (r) =>
                      r.public &&
                      ["lobby", "ended"].includes(r.phase) &&
                      [...r.players.values()].filter((p) => !p.bot).length < 10,
                  )
                  .map((r) => ({
                    code: r.code,
                    map: r.map,
                    seekers: r.seekers,
                    players: [...r.players.values()].filter((p) => !p.bot)
                      .length,
                    capacity: 10,
                    phase: r.phase,
                  })),
          ),
        );
        return;
      }
      if (req.method === "POST") {
        let raw = "";
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > (url.pathname === "/api/chat" ? 360000 : 8192)) {
            res.writeHead(413).end();
            return;
          }
        }
        const b = JSON.parse(raw || "{}");
        res.setHeader("Content-Type", "application/json");
        if (url.pathname === "/api/join") {
          let code = String(b.code || "")
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, "")
            .slice(0, 6);
          let r = rooms.get(code);
          if (b.quick === true && !code) {
            const available = [...rooms.values()].filter(
              (r) =>
                r.public &&
                r.seekers ===
                  (Number(b.seekers) === 2
                    ? 2
                    : Number(b.seekers) === 3
                      ? 3
                      : 1) &&
                (!b.map || r.map === b.map) &&
                ["lobby", "ended"].includes(r.phase) &&
                [...r.players.values()].filter((p) => !p.bot).length < 10,
            );
            r = available.length
              ? available[randomInt(available.length)]
              : null;
          }
          if (code && !r) {
            res.writeHead(404).end(
              JSON.stringify({
                error:
                  "This room expired or the server restarted. Ask the host to create a new room and share its code.",
              }),
            );
            return;
          }
          if (!r) {
            code = randomUUID().slice(0, 6).toUpperCase();
            r = {
              code,
              seekers: [1, 2, 3].includes(b.seekers) ? b.seekers : 1,
              map: Object.hasOwn(MAPS, b.map) ? b.map : "forest",
              public: !b.practice && (b.public === true || b.quick === true),
              startAt: Date.now() + 20000,
              practice: !!b.practice,
              difficulty: Object.hasOwn(DIFFICULTIES, b.difficulty)
                ? b.difficulty
                : "normal",
              chat: [],
              recordings: new Map(),
              players: new Map(),
              phase: "lobby",
              until: 0,
              round: 0,
              message: "Waiting for explorers",
            };
            rooms.set(code, r);
          }
          if (["lobby", "ended"].includes(r.phase) && r.players.size >= 10) {
            const bot = [...r.players.values()].find((p) => p.bot);
            if (bot) r.players.delete(bot.id);
          }
          if (r.players.size >= 10 || !["lobby", "ended"].includes(r.phase)) {
            res.writeHead(409).end(
              JSON.stringify({
                error:
                  r.players.size >= 10
                    ? "This room is full (10 players)."
                    : "The round has already started. Join when it finishes.",
              }),
            );
            return;
          }
          if (
            b.profileToken &&
            [...r.players.values()].some(
              (p) => !p.bot && p.profileToken === b.profileToken,
            )
          ) {
            res.writeHead(409).end(
              JSON.stringify({
                error:
                  "You already have a player in this room. Use the existing tab.",
              }),
            );
            return;
          }
          const result = join(
            r,
            String(b.name || "Explorer"),
            false,
            b.profileToken,
            b.appearance,
          );
          if (b.practice && !b.code) {
            for (let i = 0; i < 4; i++)
              join(r, ["Moss", "Fern", "Ash", "Cedar"][i], true);
          }
          res.end(JSON.stringify(result));
          return;
        }
        const session = sessions.get(b.token);
        if (!session) {
          res.writeHead(401).end("{}");
          return;
        }
        const { r, p } = session;
        if (url.pathname === "/api/chat") {
          let recording;
          if (b.audio) {
            const mime = b.audio.mime;
            const encoded = b.audio.data;
            if (
              !["audio/webm", "audio/ogg", "audio/mp4"].includes(mime) ||
              typeof encoded !== "string" ||
              encoded.length > 350000 ||
              !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) ||
              !Number.isFinite(b.audio.duration) ||
              b.audio.duration <= 0 ||
              b.audio.duration > 21
            ) {
              res.writeHead(400).end(
                JSON.stringify({
                  error: "Invalid recording. Record up to 20 seconds.",
                }),
              );
              return;
            }
            const bytes = Buffer.from(encoded, "base64");
            const valid =
              mime === "audio/webm"
                ? bytes
                    .subarray(0, 4)
                    .equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))
                : mime === "audio/ogg"
                  ? bytes.subarray(0, 4).toString() === "OggS"
                  : bytes.subarray(4, 8).toString() === "ftyp";
            if (!valid || bytes.length > 262144) {
              res
                .writeHead(400)
                .end(
                  JSON.stringify({ error: "Invalid or oversized audio file." }),
                );
              return;
            }
            recording = { bytes, mime, duration: b.audio.duration };
          } else if (
            typeof b.text !== "string" ||
            !b.text.trim() ||
            b.text.length > 300
          ) {
            res.writeHead(400).end(
              JSON.stringify({
                error: "Write a message of 1–300 characters.",
              }),
            );
            return;
          }
          const now = Date.now();
          if (now - (limits.get(p) || 0) < 800) {
            res.writeHead(429).end(
              JSON.stringify({
                error: "Wait a moment before sending again.",
              }),
            );
            return;
          }
          limits.set(p, now);
          const id = randomUUID();
          if (recording) r.recordings.set(id, recording);
          r.chat.push({
            id,
            playerId: p.id,
            name: p.name,
            ...(recording
              ? { audio: true, duration: recording.duration }
              : { text: b.text.trim() }),
            time: now,
          });
          if (r.chat.length > 50) r.recordings.delete(r.chat.shift().id);
          res.end("{}");
          return;
        }
        if (url.pathname === "/api/leave") {
          clearTimeout(p.disconnectTimer);
          const stream = p.stream;
          p.stream = null;
          stream?.end();
          r.players.delete(p.id);
          sessions.delete(b.token);
          if (![...r.players.values()].some((q) => !q.bot)) {
            for (const [token, v] of sessions)
              if (v.r === r) sessions.delete(token);
            rooms.delete(r.code);
          }
          res.end("{}");
          return;
        }
        if (url.pathname === "/api/resume") {
          res.end(
            JSON.stringify({
              id: p.id,
              token: b.token,
              code: r.code,
              profileToken: p.profileToken,
              profile: p.profile,
            }),
          );
          return;
        }
        if (url.pathname === "/api/ready") {
          if (!["lobby", "ended"].includes(r.phase)) {
            res.writeHead(409).end(
              JSON.stringify({
                error: "Ready checks happen between rounds.",
              }),
            );
            return;
          }
          p.ready = b.ready === true;
          res.end("{}");
          return;
        }
        if (url.pathname === "/api/tag") {
          res.end(JSON.stringify(attemptTag(r, p)));
          return;
        }
        if (url.pathname === "/api/input") {
          p.input = {
            forward: Math.max(-1, Math.min(1, Number(b.forward) || 0)),
            side: Math.max(-1, Math.min(1, Number(b.side) || 0)),
            yaw: Number.isFinite(b.yaw) ? b.yaw : 0,
            sprint: !!b.sprint,
            crouch: !!b.crouch,
            jump: !!b.jump,
            tag: !!b.tag,
          };
          p.lastInput = Date.now();
        }
        if (
          url.pathname === "/api/start" &&
          [...r.players.values()].find((p) => !p.bot)?.id === p.id &&
          (r.phase === "lobby" || r.phase === "ended")
        )
          start(r);
        res.end("{}");
        return;
      }
      if (url.pathname === "/api/chat-audio") {
        const session = sessions.get(url.searchParams.get("token"));
        if (!session) {
          res.writeHead(401).end();
          return;
        }
        const recording = session.r.recordings.get(url.searchParams.get("id"));
        if (!recording) {
          res.writeHead(404).end();
          return;
        }
        res.writeHead(200, {
          "Content-Type": recording.mime,
          "Content-Length": recording.bytes.length,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        });
        res.end(recording.bytes);
        return;
      }
      if (url.pathname === "/api/events") {
        const s = sessions.get(url.searchParams.get("token"));
        if (!s) {
          res.writeHead(401).end();
          return;
        }
        res.writeHead(200, {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        });
        clearTimeout(s.p.disconnectTimer);
        s.p.stream?.end();
        s.p.stream = res;
        res.write(`data: ${JSON.stringify(snapshot(s.r))}\n\n`);
        res.on("close", () => {
          if (s.p.stream !== res) return;
          s.p.stream = null;
          s.p.input = {};
          s.p.disconnectTimer = setTimeout(() => {
            s.r.players.delete(s.p.id);
            sessions.delete(url.searchParams.get("token"));
            if (![...s.r.players.values()].some((p) => !p.bot)) {
              for (const [token, v] of sessions)
                if (v.r === s.r) sessions.delete(token);
              rooms.delete(s.r.code);
            }
          }, 60000);
        });
        return;
      }
      const path = resolve(
        "apps/web/dist",
        "." + (url.pathname === "/" ? "/index.html" : url.pathname),
      );
      if (!path.startsWith(resolve("apps/web/dist") + "/")) {
        res.writeHead(403).end();
        return;
      }
      const data = await readFile(path);
      res.setHeader(
        "Content-Type",
        { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" }[
          extname(path)
        ] || "application/octet-stream",
      );
      res.end(data);
    } catch (e) {
      res
        .writeHead(400)
        .end(JSON.stringify({ error: "Request could not be completed" }));
    }
  };
  const timer = setInterval(() => {
    for (const r of rooms.values()) {
      const now = Date.now();
      if (
        r.public &&
        ["lobby", "ended"].includes(r.phase) &&
        now >= r.startAt &&
        [...r.players.values()].some((p) => !p.bot)
      )
        start(r);
      if (r.phase === "hide" && now >= r.until) {
        r.phase = "seek";
        r.until = now + 180000;
        r.message = "The hunt is on. Stay out of sight.";
      }
      for (const p of r.players.values()) {
        if (p.bot) {
          p.input = botInput(r, p, now);
        } else if (now - (p.lastInput || 0) > 500) p.input = {};
        const input = p.input;
        const frozen =
          p.caught ||
          r.phase === "ended" ||
          (r.phase === "hide" && p.role === "seeker");
        stepPlayer(p, input, 0.05, frozen);
        if (frozen) continue;
        if (r.phase === "seek" && p.role === "seeker" && input.tag)
          attemptTag(r, p);
      }
      if (
        r.phase === "seek" &&
        (now >= r.until ||
          ![...r.players.values()].some((p) => p.role === "hider" && !p.caught))
      ) {
        r.phase = "ended";
        r.startAt = now + 20000;
        const hidersWin = [...r.players.values()].some(
          (p) => p.role === "hider" && !p.caught,
        );
        for (const p of r.players.values()) {
          if (p.bot) continue;
          const won = p.role === "seeker" ? !hidersWin : hidersWin;
          const tags = [...r.players.values()].filter(
            (q) => q.caughtBy === p.id,
          ).length;
          p.profile = profiles.award(p.profileToken, won, tags);
          p.result = { won, tags, xp: 25 + (won ? 100 : 0) + tags * 10 };
        }
        r.message = [...r.players.values()].some(
          (p) => p.role === "hider" && !p.caught,
        )
          ? "Hiders win — the forest kept its secrets."
          : `${[...r.players.values()].filter((p) => p.role === "seeker").length > 1 ? "Seekers" : "Seeker"} win${[...r.players.values()].filter((p) => p.role === "seeker").length > 1 ? "" : "s"} — everyone was found.`;
      }
      const data = `data: ${JSON.stringify(snapshot(r))}\n\n`;
      for (const p of r.players.values()) p.stream?.write(data);
    }
  }, 50);
  return {
    handle,
    close() {
      clearInterval(timer);
      for (const p of sessions.values()) {
        clearTimeout(p.p.disconnectTimer);
        const stream = p.p.stream;
        p.p.stream = null;
        stream?.end();
      }
    },
  };
}
