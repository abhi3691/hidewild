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
  const p = { x: -27.65, z: -18 };
  move(p, -0.4, 0.2);
  assert.ok(p.x >= -27.7);
  assert.ok(Math.abs(p.z + 17.8) < 1e-9);
});
test("tag line of sight is blocked by cabin wall", () => {
  assert.equal(sight({ x: -30, z: -18 }, { x: -24, z: -18 }), false);
  assert.equal(sight({ x: 0, z: 0 }, { x: 0, z: 2 }), true);
});

test("large moves cannot tunnel through cabin walls", () => {
  const p = {x: -30, z: -18};
  move(p, 10, 0);
  assert.ok(p.x < -29);
  assert.equal(blocked(p.x, p.z), false);
});
test("fence rails block traversal between posts", () => {
  const p = {x: 0, z: -80};
  move(p, 0, -4);
  assert.ok(p.z > -82);
  assert.equal(blocked(p.x, p.z), false);
});
test("rock edges include the visible mesh and character width", () => {
  assert.equal(blocked(12.2, 8), true);
  const p = {x: 14, z: 8};
  move(p, -3, 0);
  assert.ok(p.x >= 12.35 - 1e-9);
});
