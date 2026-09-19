import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { randomUUID, randomInt } from "node:crypto";
import { stepPlayer } from "@hidewild/game/physics";
import { attemptTag } from "@hidewild/game/tag";
import { blocked } from "@hidewild/game/world";
import { DIFFICULTIES, difficultyFor } from "@hidewild/game/difficulty";
import { botDirection } from "@hidewild/game/navigation";
export function createGameEngine() {
  const rooms = new Map(),
    sessions = new Map();
  const snapshot = (r) => ({
    code: r.code,
    practice: r.practice,
    difficulty: r.difficulty,
    phase: r.phase,
    remaining: Math.max(0, Math.ceil((r.until - Date.now()) / 1000)),
    message: r.message,
    players: [...r.players.values()].map(
      ({ input, stream, disconnectTimer, ...p }) => p,
    ),
  });
  function start(r) {
    if (r.players.size < 2) return;
    r.phase = "hide";
    r.until = Date.now() + 25000;
    r.message = "Find your hiding place. The seeker is waiting.";
    let i = 0;
    const seek = [...r.players.keys()][randomInt(r.players.size)];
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
        caught: false,
        role: p.id === seek ? "seeker" : "hider",
      });
    }
  }
  function join(r, name, bot = false) {
    const id = randomUUID(),
      token = randomUUID();
    const p = {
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
    sessions.set(token, { r, p });
    return { id, token, code: r.code };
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
      if (req.method === "POST") {
        let raw = "";
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 8192) {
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
              practice: !!b.practice,
              difficulty: Object.hasOwn(DIFFICULTIES, b.difficulty)
                ? b.difficulty
                : "normal",
              players: new Map(),
              phase: "lobby",
              until: 0,
              round: 0,
              message: "Waiting for explorers",
            };
            rooms.set(code, r);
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
          const result = join(r, String(b.name || "Explorer"));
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
          res.end(JSON.stringify({ id: p.id, token: b.token, code: r.code }));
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
      if (r.phase === "hide" && now >= r.until) {
        r.phase = "seek";
        r.until = now + 180000;
        r.message = "The hunt is on. Stay out of sight.";
      }
      for (const p of r.players.values()) {
        if (p.bot) {
          const seeker = [...r.players.values()].find(
            (p) => p.role === "seeker",
          );
          const target =
            p.role === "seeker"
              ? [...r.players.values()].find(
                  (q) => q.role === "hider" && !q.caught,
                )
              : null;
          const rawYaw = target
            ? Math.atan2(target.x - p.x, target.z - p.z)
            : Math.atan2(p.x - (seeker?.x || 0), p.z - (seeker?.z || 0)) +
              Math.sin(now / 2400 + p.x) * 0.7;
          let destination = target;
          if (!destination) {
            // A stable, reachable escape destination prevents oscillating at walls.
            destination = {
              x: p.x + Math.sin(rawYaw) * 12,
              z: p.z + Math.cos(rawYaw) * 12,
            };
            for (
              let turn = 0;
              blocked(destination.x, destination.z) && turn < 8;
              turn++
            ) {
              const angle = rawYaw + ((turn + 1) * Math.PI) / 4;
              destination = {
                x: p.x + Math.sin(angle) * 12,
                z: p.z + Math.cos(angle) * 12,
              };
            }
          }
          const direction = botDirection(p, destination, now);
          const yaw = direction.yaw;
          const rules = difficultyFor(r);
          p.input = {
            forward: direction.forward * (rules?.speed ?? 1),
            yaw,
            sprint: !!target || !!rules?.sprint,
            tag: true,
            crouch: false,
          };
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
        r.message = [...r.players.values()].some(
          (p) => p.role === "hider" && !p.caught,
        )
          ? "Hiders win — the forest kept its secrets."
          : "Seeker wins — everyone was found.";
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
