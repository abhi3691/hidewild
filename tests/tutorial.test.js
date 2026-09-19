import { test } from "node:test";
import assert from "node:assert/strict";
import {
  demoBlocked,
  demoMove,
  demoFollow,
  hiderRoute,
  seekerRoute,
} from "../apps/web/src/tutorial-physics.js";
test("tutorial actors complete repeated routes without entering scenery at desktop and mobile frame rates", () => {
  for (const dt of [1 / 60, 1 / 30, 0.05]) {
    for (const [p, route] of [
      [{ x: 0, z: 1.5 }, hiderRoute],
      [{ x: 2, z: 4 }, seekerRoute],
    ]) {
      let index = 0;
      const reached = new Set();
      for (let t = 0; t < 90; t += dt) {
        const next = demoFollow(p, route, index, dt);
        index = next.index;
        reached.add(index);
        assert.equal(demoBlocked(p.x, p.z), false);
      }
      assert.equal(reached.size, route.length);
    }
  }
});
test("tutorial swept collisions stop at walls, rocks and trunks but allow the cabin entrance", () => {
  for (const [p, dx, dz] of [
    [{ x: -10, z: -4 }, 5, 0],
    [{ x: 1, z: -4 }, 6, 0],
    [{ x: 8, z: 0 }, 6, 0],
  ]) {
    demoMove(p, dx, dz);
    assert.equal(demoBlocked(p.x, p.z), false);
  }
  const p = { x: -5, z: 1.5 };
  demoMove(p, 0, -5.5);
  assert.ok(Math.abs(p.z + 4) < 0.001);
});
