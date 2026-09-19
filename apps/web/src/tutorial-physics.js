import { PLAYER_RADIUS } from "@hidewild/game/world";
export const tutorialCabin = { x: -5, z: -4, w: 7, d: 6 };
export const tutorialTrees = Array.from({ length: 40 }, (_, i) => {
  const angle = i * 2.399,
    radius = 11 + (i % 7) * 2.8;
  return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius };
});
export const tutorialRocks = [
  [5, -4],
  [-7, 5],
  [8, 7],
];
const { x, z, w, d } = tutorialCabin;
export const tutorialObstacles = [
  { x: x - w / 2, z, w: 0.4, d },
  { x: x + w / 2, z, w: 0.4, d },
  { x, z: z - d / 2, w, d: 0.4 },
  ...[-1, 1].map((side) => ({
    x: x + side * 2.3,
    z: z + d / 2,
    w: 2.4,
    d: 0.4,
  })),
  ...tutorialTrees.map((p) => ({ ...p, w: 0.5, d: 0.5 })),
  ...tutorialRocks.map(([x, z]) => ({ x, z, w: 2.8 * 1.3, d: 2.8 })),
];
export const demoBlocked = (x, z) =>
  tutorialObstacles.some(
    (o) =>
      Math.abs(x - o.x) < o.w / 2 + PLAYER_RADIUS &&
      Math.abs(z - o.z) < o.d / 2 + PLAYER_RADIUS,
  );
export function demoMove(p, dx, dz) {
  const steps = Math.max(
    1,
    Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.08),
  );
  for (let i = 0; i < steps; i++) {
    if (!demoBlocked(p.x + dx / steps, p.z)) p.x += dx / steps;
    if (!demoBlocked(p.x, p.z + dz / steps)) p.z += dz / steps;
  }
}
export const hiderRoute = [
  { x: -5, z: 1.5 },
  { x: -5, z: -4 },
  { x: -5, z: 1.5 },
  { x: 0, z: 1.5 },
];
export const seekerRoute = [
  { x: 2, z: -2 },
  { x: 2, z: 4 },
];
export function demoApproach(p, target, dt, speed = 1.8) {
  const dx = target.x - p.x,
    dz = target.z - p.z,
    distance = Math.hypot(dx, dz);
  if (distance < 0.02) return false;
  const travel = Math.min(distance, speed * Math.max(0, Math.min(dt, 0.05))),
    oldX = p.x,
    oldZ = p.z;
  demoMove(p, (dx / distance) * travel, (dz / distance) * travel);
  return Math.hypot(p.x - oldX, p.z - oldZ) > 0.0001;
}
export function demoFollow(p, route, index, dt) {
  if (Math.hypot(route[index].x - p.x, route[index].z - p.z) < 0.05)
    index = (index + 1) % route.length;
  return { index, moving: demoApproach(p, route[index], dt) };
}
