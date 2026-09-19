import test from "node:test";
import assert from "node:assert/strict";
import { findPath, botDirection } from "../packages/game/navigation.js";
import { blocked, sight } from "../packages/game/world.js";
import { stepPlayer } from "../packages/game/physics.js";
test("route reaches a cabin interior through its doorway without crossing walls", () => {
  const start = { x: -31, z: -18 },
    goal = { x: -24, z: -18 };
  const path = findPath(start, goal);
  assert.ok(path.length > 1);
  let p = start;
  for (const q of path) {
    assert.equal(blocked(q.x, q.z), false);
    assert.ok(sight(p, q));
    p = q;
  }
  assert.deepEqual(path.at(-1), goal);
});
test("bot follows a route around a cabin wall rather than pushing into it", () => {
  const p = { x: -31, z: -18, y: 0, yaw: 0, stamina: 100 },
    goal = { x: -24, z: -18 };
  for (
    let i = 0;
    i < 600 && Math.hypot(p.x - goal.x, p.z - goal.z) > 0.5;
    i++
  ) {
    stepPlayer(p, botDirection(p, goal, i * 50), 0.05);
    assert.equal(blocked(p.x, p.z), false);
  }
  assert.ok(Math.hypot(p.x - goal.x, p.z - goal.z) < 0.6);
});
