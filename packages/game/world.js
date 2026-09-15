export const SIZE = 95;
export const PLAYER_RADIUS = 0.55;
export const fences = Array.from({length: 20}, (_, i) => ({x: -80 + i * 8, z: -82}));
export const obstacles = [];
export const cabins = [
  [-24, -18, 9, 7],
  [18, -25, 8, 7],
  [-27, 23, 9, 8],
  [26, 18, 10, 8],
  [0, -43, 10, 7],
];
for (const [x, z, w, d] of cabins) {
  obstacles.push(
    { x: x - w / 2, z, w: 0.5, d },
    { x: x + w / 2, z, w: 0.5, d },
    { x, z: z - d / 2, w, d: 0.5 },
    { x: x - w / 3, z: z + d / 2, w: w / 3, d: 0.5 },
    { x: x + w / 3, z: z + d / 2, w: w / 3, d: 0.5 },
  );
}
let seed = 91;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
export const trees = Array.from({ length: 155 }, () => ({
  x: (rand() - 0.5) * 180,
  z: (rand() - 0.5) * 180,
  s: 0.8 + rand() * 1.3,
})).filter(
  (t) =>
    Math.abs(t.x) > 8 &&
    cabins.every(([x, z]) => Math.hypot(x - t.x, z - t.z) > 11),
);
for (const t of trees)
  obstacles.push({ x: t.x, z: t.z, w: 0.8 * t.s, d: 0.8 * t.s });
export const rocks = [
  [-12, 10, 3, 2],
  [10, 8, 3, 4],
  [-8, -17, 4, 2],
  [38, -5, 4, 3],
  [-42, -2, 3, 5],
  [4, 29, 4, 3],
];
// Match the rendered rock scale, including the widest part of its mesh.
for (const [x, z, w, d] of rocks) obstacles.push({ x, z, w: w * 1.2, d: d * 1.2 });
for (const {x, z} of fences) {
  obstacles.push({x, z, w: 0.2, d: 0.2}, {x: x + 4, z, w: 8, d: 0.13});
}
export function blocked(x, z) {
  return (
    Math.abs(x) > SIZE - PLAYER_RADIUS ||
    Math.abs(z) > SIZE - PLAYER_RADIUS ||
    obstacles.some(
      (o) =>
        Math.abs(x - o.x) < o.w / 2 + PLAYER_RADIUS && Math.abs(z - o.z) < o.d / 2 + PLAYER_RADIUS,
    )
  );
}
export function sight(a, b) {
  const n = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) * 3);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (blocked(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
  }
  return true;
}
export function move(p, dx, dz) {
  if (!Number.isFinite(dx) || !Number.isFinite(dz)) return;
  // Test the whole path, not only its endpoint, including during render smoothing.
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.1));
  for (let i = 0; i < steps; i++) {
    if (!blocked(p.x + dx / steps, p.z)) p.x += dx / steps;
    if (!blocked(p.x, p.z + dz / steps)) p.z += dz / steps;
  }
}
