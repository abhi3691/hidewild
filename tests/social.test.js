import { test } from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { EventEmitter } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createGameEngine } from "../apps/api/src/game-engine.js";
import { createProfiles } from "../apps/api/src/profiles.js";
import {
  MAPS,
  worldFor,
  blocked,
  sight,
  move,
} from "../packages/game/world.js";
import { findPath } from "../packages/game/navigation.js";
class Response extends EventEmitter {
  status = 200;
  chunks = [];
  headers = {};
  setHeader(k, v) {
    this.headers[k] = v;
  }
  writeHead(status, headers = {}) {
    this.status = status;
    Object.assign(this.headers, headers);
    return this;
  }
  write(data) {
    this.chunks.push(data);
  }
  end(data) {
    if (data) this.write(data);
  }
  json() {
    return JSON.parse(this.chunks.join(""));
  }
  latest() {
    return JSON.parse(this.chunks.at(-1).slice(6).trim());
  }
}
test("public matching, private isolation, bot fill, chat authorization and round rewards", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "hidewild-test-"));
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  const engine = createGameEngine({ profileStore: join(dir, "profiles.json") });
  const request = async (path, body, method = "POST") => {
    const req = Readable.from(body ? [JSON.stringify(body)] : []);
    req.method = method;
    req.url = "/api/" + path;
    const res = new Response();
    await engine.handle(req, res);
    return res;
  };
  try {
    const a = (
      await request("join", {
        name: "A",
        public: true,
        map: "snow",
        appearance: { skin: "deep", shirt: "blue", style: "bun" },
      })
    ).json();
    const b = (
      await request("join", { name: "B", quick: true, map: "snow" })
    ).json();
    const c = (await request("join", { name: "Private", map: "city" })).json();
    assert.equal(a.code, b.code);
    assert.notEqual(a.code, c.code);
    const rooms = (await request("rooms", null, "GET")).json();
    assert.equal(rooms.length, 1);
    assert.equal(rooms[0].map, "snow");
    assert.equal(
      (await request("chat", { token: "wrong", text: "hi" })).status,
      401,
    );
    assert.equal(
      (await request("chat", { token: a.token, text: "hello <script>" }))
        .status,
      200,
    );
    assert.equal(
      (await request("chat", { token: a.token, text: "spam" })).status,
      429,
    );
    assert.equal(
      (await request("chat", { token: b.token, text: "x".repeat(301) })).status,
      400,
    );
    const stream = await request("events?token=" + a.token, null, "GET");
    const privateStream = await request("events?token=" + c.token, null, "GET");
    assert.equal(
      stream.latest().players.find((p) => p.id === a.id).appearance.skin,
      "deep",
    );
    assert.equal(
      stream.latest().players.find((p) => p.id === a.id).appearance.style,
      "bun",
    );
    assert.equal(stream.latest().chat[0].text, "hello <script>");
    assert.equal(privateStream.latest().chat.length, 0);
    assert.equal(stream.latest().players[0].profileToken, undefined);
    now += 1000;
    const data = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0]).toString(
      "base64",
    );
    assert.equal(
      (
        await request("chat", {
          token: a.token,
          audio: { mime: "audio/webm", data, duration: 2 },
        })
      ).status,
      200,
    );
    await new Promise((r) => setTimeout(r, 65));
    const id = stream.latest().chat.at(-1).id;
    const clip = await request(
      `chat-audio?token=${a.token}&id=${id}`,
      null,
      "GET",
    );
    assert.equal(clip.status, 200);
    assert.equal(
      (await request(`chat-audio?token=${c.token}&id=${id}`, null, "GET"))
        .status,
      404,
    );
    assert.equal(
      (
        await request("chat", {
          token: b.token,
          audio: { mime: "text/html", data, duration: 2 },
        })
      ).status,
      400,
    );
    now += 21000;
    await new Promise((r) => setTimeout(r, 65));
    const hiding = stream.latest();
    assert.equal(hiding.phase, "hide");
    assert.equal(hiding.players.length, 6);
    assert.equal(hiding.players.filter((p) => p.bot).length, 4);
    assert.equal(hiding.players.filter((p) => p.role === "seeker").length, 1);
    assert.equal((await request("rooms", null, "GET")).json().length, 0);
    now += 26000;
    await new Promise((r) => setTimeout(r, 65));
    assert.equal(stream.latest().phase, "seek");
    now += 181000;
    await new Promise((r) => setTimeout(r, 65));
    assert.equal(stream.latest().phase, "ended");
    const leaders = (await request("leaderboard", null, "GET")).json();
    assert.equal(leaders.length, 2);
    assert.ok(leaders.every((p) => p.rounds === 1 && p.xp >= 25));
    await new Promise((r) => setTimeout(r, 65));
    assert.ok(
      (await request("leaderboard", null, "GET"))
        .json()
        .every((p) => p.rounds === 1),
    );
    const reloaded = createProfiles(join(dir, "profiles.json"));
    assert.equal(reloaded.get(a.profileToken, "A").profile.rounds, 1);
  } finally {
    engine.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
test("all five maps have clear spawns, blocked walls, accessible doors and map-specific paths", () => {
  assert.equal(Object.keys(MAPS).length, 5);
  const signatures = new Set();
  for (const map of Object.keys(MAPS)) {
    const world = worldFor(map);
    signatures.add(JSON.stringify(world.cabins));
    for (let i = 0; i < 10; i++)
      assert.equal(blocked(i * 2 - 2, 0, map), false, `${map} spawn ${i}`);
    for (const [x, z, w, d] of world.cabins) {
      assert.ok(blocked(x - w / 2, z, map), map + " wall");
      assert.equal(blocked(x, z + d / 2, map), false, map + " doorway");
      const from = { x, z: z + d / 2 + 3, map },
        to = { x, z, map };
      const path = findPath(from, to);
      assert.ok(path.length, map + " route");
      let previous = from;
      for (const point of path) {
        assert.ok(sight(previous, point, map), map + " clear route");
        previous = point;
      }
      const p = { x: x - w / 2 - 2, z, map };
      move(p, 4, 0);
      assert.ok(p.x < x - w / 2, map + " collision");
    }
  }
  assert.equal(signatures.size, 5);
});
test("squad matchmaking separates modes, caps seekers, freezes the whole seeking team and saves ready state", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "hidewild-squad-"));
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  const engine = createGameEngine({ profileStore: join(dir, "profiles.json") });
  const req = async (path, body, method = "POST") => {
    const request = Readable.from(body ? [JSON.stringify(body)] : []);
    request.method = method;
    request.url = "/api/" + path;
    const response = new Response();
    await engine.handle(request, response);
    return response;
  };
  try {
    const a = (
      await req("join", {
        name: "Squad",
        public: true,
        seekers: 3,
        map: "village",
      })
    ).json();
    const b = (
      await req("join", {
        name: "Partner",
        quick: true,
        seekers: 3,
        map: "village",
      })
    ).json();
    const classic = (
      await req("join", {
        name: "Classic",
        quick: true,
        seekers: 1,
        map: "village",
      })
    ).json();
    assert.equal(a.code, b.code);
    assert.notEqual(a.code, classic.code);
    await req("ready", { token: a.token, ready: true });
    const stream = await req("events?token=" + a.token, null, "GET");
    assert.equal(
      stream.latest().players.find((p) => p.id === a.id).ready,
      true,
    );
    now += 21000;
    await new Promise((r) => setTimeout(r, 65));
    const hiding = stream.latest();
    assert.equal(hiding.players.filter((p) => p.role === "seeker").length, 3);
    assert.equal(hiding.players.filter((p) => p.role === "hider").length, 3);
    for (const human of [a, b])
      await req("input", { token: human.token, forward: 1, sprint: true });
    await new Promise((r) => setTimeout(r, 65));
    for (const seeker of hiding.players.filter((p) => p.role === "seeker")) {
      const current = stream.latest().players.find((p) => p.id === seeker.id);
      assert.equal(current.x, seeker.x);
      assert.equal(current.z, seeker.z);
    }
    assert.equal(
      (await req("ready", { token: a.token, ready: true })).status,
      409,
    );
    const small = (await req("join", { name: "Small", seekers: 3 })).json();
    await req("join", { name: "Guest", code: small.code });
    await req("start", { token: small.token });
    const smallStream = await req("events?token=" + small.token, null, "GET");
    assert.equal(
      smallStream.latest().players.filter((p) => p.role === "seeker").length,
      1,
    );
  } finally {
    engine.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
