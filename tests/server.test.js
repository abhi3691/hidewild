import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
test(
  "two clients share a round; host authority, seeker freeze and tags are enforced",
  async () => {
    const child = spawn(process.execPath, ["apps/api/dist/main.js"], {
      env: { ...process.env, PORT: "3012" },
      stdio: ["ignore", "pipe", "inherit"],
    });
    const abort = new AbortController();
    try {
      await new Promise((resolve, reject) => {
        child.stdout.once("data", resolve);
        child.once("error", reject);
        child.once("exit", () => reject(new Error("Server exited")));
      });
      const post = async (path, data) => {
        const res = await fetch("http://127.0.0.1:3012/api/" + path, {
          method: "POST",
          body: JSON.stringify(data),
        });
        return { status: res.status, body: await res.json() };
      };
      const a = (await post("join", { name: "Host" })).body,
        b = (await post("join", { name: "Guest", code: a.code })).body;
      const res = await fetch(
        "http://127.0.0.1:3012/api/events?token=" + a.token,
        { signal: abort.signal },
      );
      const reader = res.body.getReader();
      let pending = "";
      async function next(predicate) {
        while (true) {
          const idx = pending.indexOf("\n\n");
          if (idx >= 0) {
            const line = pending.slice(0, idx);
            pending = pending.slice(idx + 2);
            const s = JSON.parse(line.slice(6));
            if (predicate(s)) return s;
            continue;
          }
          const chunk = await reader.read();
          pending += new TextDecoder().decode(chunk.value);
        }
      }
      assert.equal((await next(() => true)).players.length, 2);
      assert.equal((await post("input", { token: "wrong" })).status, 401);
      await post("start", { token: b.token });
      assert.equal((await next(() => true)).phase, "lobby");
      await post("start", { token: a.token });
      const hiding = await next((s) => s.phase === "hide");
      assert.equal(hiding.players.filter(p => p.role === "seeker").length, 1);
      const seeker = hiding.players.find(p => p.role === "seeker").id === a.id ? a : b;
      const hider = seeker.id === a.id ? b : a;
      await post("input", { token: seeker.token, forward: 1, yaw: 0 });
      const frozen = await next((s) => s.phase === "hide");
      assert.equal(frozen.players.find((p) => p.id === seeker.id).z, 0);
      assert.equal(
        (await post("join", { name: "Late", code: a.code })).status,
        409,
      );
      await next((s) => s.phase === "seek");
      const tagged = await post("tag", { token: seeker.token });
      assert.equal(tagged.body.ok, true);
      const ended = await next((s) => s.phase === "ended");
      assert.match(ended.message, /Seeker wins/);
      assert.equal(ended.players.find((p) => p.id === hider.id).caught, true);
      await post("start", { token: a.token });
      const round2 = await next((s) => s.phase === "hide");
      assert.equal(round2.players.filter(p => p.role === "seeker").length, 1);
      assert.equal(round2.players.filter(p => p.role === "hider").length, 1);
    } finally {
      abort.abort();
      child.kill();
    }
  },
  { timeout: 35000 },
);
