import { worldFor, blocked, sight } from "./world.js";
import { botDirection } from "./navigation.js";
import { difficultyFor } from "./difficulty.js";
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function coverFor(map) {
  const { cabins, rocks } = worldFor(map);
  return [
    ...cabins.flatMap(([x, z, w, d]) => [
      { x, z },
      { x: x - w / 2 - 2, z },
      { x: x + w / 2 + 2, z },
      { x, z: z - d / 2 - 2 },
      { x, z: z + d / 2 + 2 },
    ]),
    ...rocks.flatMap(([x, z, w, d]) => [
      { x: x - w * 0.6 - 2, z },
      { x: x + w * 0.6 + 2, z },
      { x, z: z - d * 0.6 - 2 },
      { x, z: z + d * 0.6 + 2 },
    ]),
  ].filter((p) => !blocked(p.x, p.z, map));
}
const memories = new WeakMap();
export function botInput(room, player, now, random = Math.random) {
  const cover = coverFor(player.map);
  let brain = memories.get(player);
  if (!brain || brain.round !== room.round || brain.role !== player.role) {
    brain = {
      round: room.round,
      role: player.role,
      nextThink: 0,
      goal: null,
      seen: null,
      visited: new Set(),
      mode: "search",
    };
    memories.set(player, brain);
  }
  if (
    player.caught ||
    room.phase === "ended" ||
    room.phase === "lobby" ||
    (room.phase === "hide" && player.role === "seeker")
  )
    return {};
  const rules = difficultyFor(room),
    players = [...room.players.values()];
  const difficulty = room.difficulty || "normal";
  const awareness =
    { low: 18, normal: 26, medium: 34, high: 42, veryhigh: 50 }[difficulty] ||
    26;
  if (now >= brain.nextThink) {
    brain.nextThink =
      now +
      ({ low: 1000, normal: 750, medium: 500, high: 300, veryhigh: 200 }[
        difficulty
      ] || 750);
    if (player.role === "seeker") {
      const visible = players
        .filter(
          (p) =>
            p.role === "hider" &&
            !p.caught &&
            distance(player, p) < awareness &&
            sight(player, p),
        )
        .sort((a, b) => distance(player, a) - distance(player, b))[0];
      if (visible) {
        brain.goal = { x: visible.x, z: visible.z };
        brain.seen = { ...brain.goal, until: now + 6000 };
        brain.mode = "chase";
      } else if (
        brain.seen &&
        now < brain.seen.until &&
        distance(player, brain.seen) > 1
      ) {
        brain.goal = { ...brain.seen };
        brain.mode = "investigate";
      } else {
        brain.seen = null;
        brain.mode = "search";
        if (
          !brain.goal ||
          distance(player, brain.goal) < 1.2 ||
          now > brain.goalUntil
        ) {
          if (brain.goal) brain.visited.add(brain.goal.key);
          let choices = cover
            .map((p, key) => ({ ...p, key }))
            .filter((p) => !brain.visited.has(p.key));
          if (!choices.length) {
            brain.visited.clear();
            choices = cover.map((p, key) => ({ ...p, key }));
          }
          choices.sort((a, b) => distance(player, a) - distance(player, b));
          brain.goal =
            choices[Math.floor(random() * Math.min(5, choices.length))];
          brain.goalUntil = now + 18000;
        }
      }
    } else {
      const threats = players.filter((p) => p.role === "seeker");
      const seeker = threats.sort(
        (a, b) => distance(player, a) - distance(player, b),
      )[0];
      const danger =
        seeker && distance(player, seeker) < awareness && sight(player, seeker);
      // Stay in a chosen hiding spot until discovered, or until a route times out.
      if (
        !brain.goal ||
        now > brain.goalUntil ||
        (danger && room.phase === "seek" && now > brain.escapeAfter)
      ) {
        const candidates = cover.map((p) => ({
          point: p,
          score:
            (threats.every((s) => !sight(s, p)) ? 35 : 0) +
            (seeker ? Math.min(distance(p, seeker), 45) : 0) -
            distance(player, p) * 0.65 +
            random() * 12,
        }));
        candidates.sort((a, b) => b.score - a.score);
        brain.goal = candidates[0]?.point;
        brain.goalUntil = now + 20000;
        brain.escapeAfter = now + 2500;
      }
      brain.mode = danger && room.phase === "seek" ? "escape" : "hide";
    }
  }
  if (!brain.goal) return {};
  const arrived = distance(player, brain.goal) < 0.7;
  const direction = arrived
    ? { forward: 0, yaw: player.yaw }
    : botDirection(player, brain.goal, now);
  return {
    ...direction,
    forward: direction.forward * (rules?.speed ?? 1),
    sprint:
      !player.exhausted && player.stamina > 20 &&
      (brain.mode === "chase" || (brain.mode === "escape" && !!rules?.sprint)),
    crouch: player.role === "hider" && arrived && brain.mode === "hide",
    tag: player.role === "seeker" && brain.mode === "chase",
  };
}
