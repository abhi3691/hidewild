import { test } from "node:test";
import assert from "node:assert/strict";
import { attemptTag } from "../packages/game/tag.js";
const setup = (overrides = {}) => {
  const seeker = { id: "s", role: "seeker", x: 0, z: 0, y: 0 };
  const hider = {
    id: "h",
    name: "Fern",
    role: "hider",
    x: 0,
    z: 2,
    y: 0,
    ...overrides,
  };
  const room = {
    phase: "seek",
    players: new Map([
      ["s", seeker],
      ["h", hider],
    ]),
  };
  return { seeker, hider, room };
};
test("single tag request catches a hider and does not depend on held movement input", () => {
  const { room, seeker, hider } = setup();
  assert.equal(attemptTag(room, seeker).ok, true);
  assert.equal(hider.caught, true);
  assert.equal(attemptTag(room, seeker).ok, false);
});
test("range limit includes its 2.5 meter boundary", () => {
  const { room, seeker } = setup({ z: 2.5 });
  assert.equal(attemptTag(room, seeker).ok, true);
});
test("out-of-range tag gives feedback without catching", () => {
  const { room, seeker, hider } = setup({ z: 3 });
  assert.match(attemptTag(room, seeker).message, /within 2.5/);
  assert.ok(!hider.caught);
});
test("cabin wall prevents tagging nearby player", () => {
  const { room, seeker, hider } = setup({ x: -28, z: -18 });
  seeker.x = -29;
  seeker.z = -18;
  assert.match(attemptTag(room, seeker).message, /Cover blocks/);
  assert.ok(!hider.caught);
});
test("hiding phase and hider roles cannot tag", () => {
  const { room, seeker, hider } = setup();
  room.phase = "hide";
  assert.match(attemptTag(room, seeker).message, /countdown/);
  room.phase = "seek";
  assert.match(attemptTag(room, hider).message, /Only the seeker/);
});
