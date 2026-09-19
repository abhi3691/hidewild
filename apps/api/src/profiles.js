import { normalizeAppearance } from "@hidewild/game/appearance";
import { readFileSync, mkdirSync, writeFileSync, renameSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { randomUUID } from "node:crypto";
export function createProfiles(
  file = process.env.PROFILE_STORE || resolve("data/profiles.json"),
) {
  let records = {};
  try {
    records = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  const view = (p) => ({
    appearance: normalizeAppearance(p.appearance),
    id: p.id,
    name: p.name,
    xp: p.xp,
    wins: p.wins,
    rounds: p.rounds,
    tags: p.tags,
    level: 1 + Math.floor(p.xp / 200),
    badge:
      p.xp >= 4000
        ? "Legend"
        : p.xp >= 2000
          ? "Ranger"
          : p.xp >= 800
            ? "Tracker"
            : p.xp >= 200
              ? "Scout"
              : "Explorer",
  });
  function save() {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file + ".tmp", JSON.stringify(records), { mode: 0o600 });
    renameSync(file + ".tmp", file);
  }
  return {
    get(token, name, appearance) {
      let p =
        typeof token === "string" && Object.hasOwn(records, token)
          ? records[token]
          : null;
      if (!p) {
        token = randomUUID();
        p = records[token] = {
          id: randomUUID(),
          name,
          xp: 0,
          wins: 0,
          rounds: 0,
          tags: 0,
        };
      }
      p.name = name;
      if (appearance) p.appearance = normalizeAppearance(appearance);
      save();
      return { token, profile: view(p) };
    },
    award(token, won, tags) {
      const p = records[token];
      if (!p) return;
      p.rounds++;
      p.wins += Number(won);
      p.tags += tags;
      p.xp += 25 + (won ? 100 : 0) + tags * 10;
      save();
      return view(p);
    },
    leaderboard() {
      return Object.values(records)
        .filter((p) => p.rounds)
        .sort(
          (a, b) => b.xp - a.xp || b.wins - a.wins || a.id.localeCompare(b.id),
        )
        .slice(0, 50)
        .map(view);
    },
  };
}
