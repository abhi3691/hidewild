import { blocked, sight, SIZE } from "./world.js";
const cache = new Map();
const free = (x, z, map) => {
  const key = `${map}:${x},${z}`;
  if (!cache.has(key)) cache.set(key, !blocked(x, z, map));
  return cache.get(key);
};
function anchor(p, map) {
  let best,
    distance = Infinity;
  for (let dx = -2; dx <= 2; dx++)
    for (let dz = -2; dz <= 2; dz++) {
      const q = { x: Math.round(p.x) + dx, z: Math.round(p.z) + dz };
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < distance && free(q.x, q.z, map) && sight(p, q, map)) {
        best = q;
        distance = d;
      }
    }
  return best;
}
export function findPath(from, to) {
  const map = from.map || to.map || "forest";
  if (!blocked(to.x, to.z, map) && sight(from, to, map)) return [to];
  const start = anchor(from, map),
    goal = anchor(to, map);
  if (!start || !goal) return [];
  const key = (p) => `${p.x},${p.z}`;
  const open = [{ ...start, g: 0, f: 0 }],
    costs = new Map([[key(start), 0]]),
    parents = new Map();
  let visits = 0;
  while (open.length && visits++ < 12000) {
    open.sort((a, b) => b.f - a.f);
    const current = open.pop(),
      ck = key(current);
    if (current.g !== costs.get(ck)) continue;
    if (ck === key(goal)) {
      const path = [goal];
      let cursor = ck;
      while (parents.has(cursor)) {
        const p = parents.get(cursor);
        path.push(p);
        cursor = key(p);
      }
      path.reverse();
      if (!blocked(to.x, to.z, map) && sight(goal, to, map)) path.push(to);
      return path;
    }
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const next = { x: current.x + dx, z: current.z + dz };
      if (
        Math.abs(next.x) >= SIZE ||
        Math.abs(next.z) >= SIZE ||
        !free(next.x, next.z, map) ||
        !sight(current, next, map)
      )
        continue;
      const nk = key(next),
        g = current.g + 1;
      if (g >= (costs.get(nk) ?? Infinity)) continue;
      costs.set(nk, g);
      parents.set(nk, { x: current.x, z: current.z });
      open.push({
        ...next,
        g,
        f: g + Math.abs(next.x - goal.x) + Math.abs(next.z - goal.z),
      });
    }
  }
  return [];
}
const routes = new WeakMap();
export function botDirection(player, target, now) {
  let route = routes.get(player);
  if (
    !route ||
    now >= route.until ||
    Math.hypot(route.target.x - target.x, route.target.z - target.z) > 5
  ) {
    route = {
      path: findPath(player, target),
      target: { ...target },
      until: now + 1800,
    };
    routes.set(player, route);
  }
  while (
    route.path.length &&
    Math.hypot(route.path[0].x - player.x, route.path[0].z - player.z) < 0.35
  )
    route.path.shift();
  // Skip waypoints only when the entire segment is unobstructed.
  while (route.path.length > 1 && sight(player, route.path[1]))
    route.path.shift();
  const next = route.path[0];
  if (!next) return { yaw: player.yaw, forward: 0 };
  return { yaw: Math.atan2(next.x - player.x, next.z - player.z), forward: 1 };
}
