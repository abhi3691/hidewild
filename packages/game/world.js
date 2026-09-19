export const SIZE = 95;
export const PLAYER_RADIUS = 0.55;
export const MAPS = {
  forest: {
    name: "Blackwood Forest",
    detail: "Dense pines and scattered woodland cabins",
    sky: "#a9bbad",
    ground: "#717c4d",
    road: "#a39976",
    wall: "#655b48",
    roof: "#414e43",
    foliage: ["#394d38", "#465c40", "#53694b"],
  },
  snow: {
    name: "Frostpine",
    detail: "Snow-covered lodges and icy clearings",
    sky: "#c8dce9",
    ground: "#e4eef1",
    road: "#acbecb",
    wall: "#718595",
    roof: "#eaf4ff",
    foliage: ["#64877e", "#aac9c1", "#eaf4ff"],
  },
  city: {
    name: "Oldtown City",
    detail: "Urban blocks, wide streets and concrete cover",
    sky: "#a7b7ca",
    ground: "#858c93",
    road: "#474e59",
    wall: "#9babb7",
    roof: "#515d70",
    foliage: ["#586655", "#6c8060", "#839c70"],
  },
  village: {
    name: "Sunfield Village",
    detail: "Clustered cottages around a village green",
    sky: "#c3d7c5",
    ground: "#929b5c",
    road: "#c4b089",
    wall: "#c3a37c",
    roof: "#9b5840",
    foliage: ["#547647", "#749351", "#91aa60"],
  },
  desert: {
    name: "Dune Outpost",
    detail: "Sandstone shelters and sparse desert cover",
    sky: "#e9cfa6",
    ground: "#d8b779",
    road: "#c99e62",
    wall: "#c49460",
    roof: "#e0c390",
    foliage: ["#6c8856", "#879c64", "#a2ad73"],
  },
};
function makeWorld(map) {
  const fences = Array.from({ length: 20 }, (_, i) => ({
    x: -80 + i * 8,
    z: -82,
  }));
  const obstacles = [];
  const cabins =
    map === "forest"
      ? [
          [-24, -18, 9, 7],
          [18, -25, 8, 7],
          [-27, 23, 9, 8],
          [26, 18, 10, 8],
          [0, -43, 10, 7],
        ]
      : {
          snow: [
            [-20, -25, 10, 8],
            [24, -32, 8, 10],
            [-34, 16, 12, 8],
            [20, 24, 9, 9],
            [0, -55, 10, 7],
          ],
          city: [
            [-18, -18, 12, 12],
            [18, -18, 12, 12],
            [-18, 22, 12, 12],
            [18, 22, 12, 12],
            [-43, -18, 12, 12],
            [43, 22, 12, 12],
            [0, -48, 12, 10],
            [42, -44, 10, 12],
          ],
          village: [
            [-18, -20, 8, 7],
            [18, -22, 8, 7],
            [-33, 8, 9, 8],
            [30, 12, 10, 8],
            [-20, 34, 8, 8],
            [16, 38, 9, 8],
            [0, -46, 12, 9],
          ],
          desert: [
            [-30, -24, 12, 9],
            [28, -35, 10, 8],
            [-22, 30, 10, 10],
            [34, 23, 12, 9],
            [0, -55, 10, 8],
          ],
        }[map];
  for (const [x, z, w, d] of cabins) {
    obstacles.push(
      { x: x - w / 2, z, w: 0.5, d },
      { x: x + w / 2, z, w: 0.5, d },
      { x, z: z - d / 2, w, d: 0.5 },
      { x: x - w / 3, z: z + d / 2, w: w / 3, d: 0.5 },
      { x: x + w / 3, z: z + d / 2, w: w / 3, d: 0.5 },
    );
  }
  let seed = { forest: 91, snow: 123, city: 432, village: 81, desert: 778 }[
    map
  ];
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const trees = Array.from(
    {
      length: { forest: 155, snow: 100, city: 22, village: 65, desert: 30 }[
        map
      ],
    },
    () => ({
      x: (rand() - 0.5) * 180,
      z: (rand() - 0.5) * 180,
      s: 0.8 + rand() * 1.3,
    }),
  ).filter(
    (t) =>
      Math.abs(t.x) > 8 &&
      cabins.every(([x, z]) => Math.hypot(x - t.x, z - t.z) > 11),
  );
  for (const t of trees)
    obstacles.push({ x: t.x, z: t.z, w: 0.8 * t.s, d: 0.8 * t.s });
  const rocks = [
    [-12, 10, 3, 2],
    [10, 8, 3, 4],
    [-8, -17, 4, 2],
    [38, -5, 4, 3],
    [-42, -2, 3, 5],
    [4, 29, 4, 3],
  ];
  // Match the rendered rock scale, including the widest part of its mesh.
  for (const [x, z, w, d] of rocks)
    obstacles.push({ x, z, w: w * 1.2, d: d * 1.2 });
  for (const { x, z } of fences) {
    obstacles.push({ x, z, w: 0.2, d: 0.2 }, { x: x + 4, z, w: 8, d: 0.13 });
  }

  return { cabins, trees, rocks, fences, obstacles };
}

const worlds = Object.fromEntries(
  Object.keys(MAPS).map((id) => [id, makeWorld(id)]),
);
export const worldFor = (map = "forest") => worlds[map] || worlds.forest;
export const { cabins, trees, rocks, fences, obstacles } = worlds.forest;
export function blocked(x, z, map = "forest") {
  return (
    Math.abs(x) > SIZE - PLAYER_RADIUS ||
    Math.abs(z) > SIZE - PLAYER_RADIUS ||
    worldFor(map).obstacles.some(
      (o) =>
        Math.abs(x - o.x) < o.w / 2 + PLAYER_RADIUS &&
        Math.abs(z - o.z) < o.d / 2 + PLAYER_RADIUS,
    )
  );
}
export function sight(a, b, map = a.map || b.map || "forest") {
  const n = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) * 3);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (blocked(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, map))
      return false;
  }
  return true;
}
export function move(p, dx, dz, map = p.map || "forest") {
  if (!Number.isFinite(dx) || !Number.isFinite(dz)) return;
  // Test the whole path, not only its endpoint, including during render smoothing.
  const steps = Math.max(
    1,
    Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.1),
  );
  for (let i = 0; i < steps; i++) {
    if (!blocked(p.x + dx / steps, p.z, map)) p.x += dx / steps;
    if (!blocked(p.x, p.z + dz / steps, map)) p.z += dz / steps;
  }
}
