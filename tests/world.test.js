import { test } from "node:test";
import assert from "node:assert/strict";
import { blocked, move, sight } from "../packages/game/world.js";
test("world bounds and cabin walls block movement", () => {
  assert.equal(blocked(96, 0), true);
  assert.equal(blocked(-28.5, -18), true);
  assert.equal(blocked(0, 0), false);
});
test("cabin entrance stays traversable", () =>
  assert.equal(blocked(-24, -14.5), false));
test("movement cannot cross wall and slides along it", () => {
  const p = { x: -27.8, z: -18 };
  move(p, -0.4, 0.2);
  assert.equal(p.x, -27.8);
  assert.equal(p.z, -17.8);
});
test("tag line of sight is blocked by cabin wall", () => {
  assert.equal(sight({ x: -30, z: -18 }, { x: -24, z: -18 }), false);
  assert.equal(sight({ x: 0, z: 0 }, { x: 0, z: 2 }), true);
});
