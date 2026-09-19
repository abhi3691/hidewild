import test from "node:test";
import assert from "node:assert/strict";
import { botInput } from "../packages/game/bot-ai.js";
const player = (id, role, x = 0, z = 0) => ({
  id,
  role,
  x,
  z,
  y: 0,
  yaw: 0,
  stamina: 100,
});
const room = (...players) => ({
  phase: "seek",
  round: 1,
  practice: true,
  difficulty: "normal",
  players: new Map(players.map((p) => [p.id, p])),
});
test("seeker chases visible hiders and remembers last seen position, not hidden current location", () => {
  const s = player("s", "seeker"),
    h = player("h", "hider", 0, 8),
    r = room(s, h);
  assert.equal(botInput(r, s, 1000, () => 0).tag, true);
  h.x = -24;
  h.z = -18;
  const input = botInput(r, s, 2000, () => 0);
  assert.equal(input.tag, false);
  assert.equal(input.yaw, 0);
  assert.ok(input.forward > 0);
});
test("seeker cannot detect a hider through a cabin wall", () => {
  const s = player("s", "seeker", -31, -18),
    h = player("h", "hider", -24, -18);
  assert.equal(botInput(room(s, h), s, 1000, () => 0).tag, false);
});
test("caught bots and blindfolded seekers stay inactive", () => {
  const s = player("s", "seeker"),
    h = player("h", "hider");
  const r = room(s, h);
  r.phase = "hide";
  assert.deepEqual(botInput(r, s, 1000), {});
  h.caught = true;
  assert.deepEqual(botInput(r, h, 1000), {});
});
