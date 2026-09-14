import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
test(
  "NestJS accepts CORS, explains expired rooms and resumes a disconnected session",
  async () => {
    const child = spawn(process.execPath, ["apps/api/dist/main.js"], {
      env: { ...process.env, PORT: "3014" },
      stdio: ["ignore", "pipe", "inherit"],
    });
    const abort = new AbortController(),
      again = new AbortController();
    try {
      await new Promise((r, j) => {
        child.stdout.once("data", r);
        child.once("error", j);
      });
      const base = "http://127.0.0.1:3014/api/";
      const post = async (path, body) => {
        const res = await fetch(base + path, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        return { status: res.status, data: await res.json() };
      };
      const pre = await fetch(base + "join", {
        method: "OPTIONS",
        headers: { Origin: "https://hidewild.vercel.app" },
      });
      assert.equal(pre.status, 204);
      const missing = await post("join", { code: "XXXXXX" });
      assert.equal(missing.status, 404);
      assert.match(missing.data.error, /expired/);
      const { data: session } = await post("join", { name: "" });
      const stream = await fetch(base + "events?token=" + session.token, {
        signal: abort.signal,
      });
      await stream.body.getReader().read();
      abort.abort();
      const resumed = await post("resume", { token: session.token });
      assert.equal(resumed.data.id, session.id);
      const stream2 = await fetch(base + "events?token=" + session.token, {
        signal: again.signal,
      });
      const { value } = await stream2.body.getReader().read();
      const snap = JSON.parse(
        new TextDecoder().decode(value).split("\n")[0].slice(6),
      );
      assert.equal(snap.players.length, 1);
      assert.equal(snap.players[0].name, "Explorer");
    } finally {
      abort.abort();
      again.abort();
      child.kill();
    }
  },
  { timeout: 10000 },
);
