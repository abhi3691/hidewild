import test from "node:test";
import assert from "node:assert/strict";
import { stepPlayer } from "../packages/game/physics.js";
const player = () => ({ x: 0, z: 0, y: 0, yaw: 0, stamina: 100 });
test("exhaustion prevents held sprint from flickering between walking and running", () => {
  const p = { ...player(), stamina: 1, vz: 8 };
  stepPlayer(p, { forward: 1, sprint: true }, .1);
  assert.equal(p.exhausted, true);
  const firstSpeed = p.vz;
  for (let i=0;i<40;i++) {
    stepPlayer(p, { forward: 1, sprint: true }, .1);
    assert.equal(p.sprinting, false);
    assert.ok(p.vz <= firstSpeed);
  }
  assert.ok(p.stamina >= 25);
  assert.ok(Math.abs(p.vz-4.5)<.01);
  stepPlayer(p, {forward:1}, .05);
  assert.equal(p.exhausted, false);
  stepPlayer(p, {forward:1,sprint:true}, .05);
  assert.equal(p.sprinting,true);
});
test("stamina recovery waits briefly after a sprint and remains bounded", () => {
  const p=player();
  stepPlayer(p,{forward:1,sprint:true},.1);
  const drained=p.stamina;
  for(let i=0;i<5;i++) stepPlayer(p,{},.1);
  assert.equal(p.stamina,drained);
  for(let i=0;i<30;i++) stepPlayer(p,{},.1);
  assert.equal(p.stamina,100);
});
test("movement accelerates smoothly and brakes on release", () => {
  const p = player();
  stepPlayer(p, { forward: 1 }, 0.05);
  assert.ok(p.vz > 0 && p.vz < 4.5);
  for (let i = 0; i < 20; i++) stepPlayer(p, { forward: 1 }, 0.05);
  assert.ok(p.vz > 4.4);
  const speed = p.vz;
  stepPlayer(p, {}, 0.05);
  assert.ok(p.vz < speed);
});
test("diagonal movement is normalized and consistent across frame rates", () => {
  const a = player(),
    b = player(),
    c = player();
  for (let i = 0; i < 100; i++) {
    stepPlayer(a, { forward: 1 }, 0.01);
    stepPlayer(c, { forward: 1, side: 1 }, 0.01);
  }
  for (let i = 0; i < 20; i++) stepPlayer(b, { forward: 1 }, 0.05);
  assert.ok(Math.abs(a.z - b.z) < 0.001);
  assert.ok(Math.abs(a.z - Math.hypot(c.x, c.z)) < 0.001);
});
test("held jump lands without automatic repeated jumping and freeze stops velocity", () => {
  const p = player();
  for (let i = 0; i < 40; i++) stepPlayer(p, { jump: true }, 0.05);
  assert.equal(p.y, 0);
  stepPlayer(p, { forward: 1 }, 0.05);
  stepPlayer(p, {}, 0.05, true);
  assert.equal(p.vz, 0);
});
test("sprinting cannot cross world boundary", () => {
  const p = { ...player(), z: 94.3 };
  for (let i = 0; i < 50; i++)
    stepPlayer(p, { forward: 1, sprint: true }, 0.05);
  assert.ok(p.z <= 95);
  assert.equal(p.vz, 0);
});
