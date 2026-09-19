import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  normalizeAppearance,
  DEFAULT_APPEARANCE,
} from "../packages/game/appearance.js";
import { createProfiles } from "../apps/api/src/profiles.js";
import { createCharacter } from "../apps/web/src/character.js";
test("appearance choices reject unrecognized values and survive profile reloads", () => {
  assert.deepEqual(
    normalizeAppearance({
      skin: "<script>",
      shirt: "#fff",
      style: "url(test)",
    }),
    DEFAULT_APPEARANCE,
  );
  assert.deepEqual(normalizeAppearance(null), DEFAULT_APPEARANCE);
  const dir = mkdtempSync(join(tmpdir(), "hidewild-look-")),
    file = join(dir, "profiles.json");
  try {
    const identity = createProfiles(file).get(null, "Scout", {
      skin: "deep",
      hair: "silver",
      shirt: "blue",
      pants: "navy",
      style: "bun",
    });
    const saved = createProfiles(file).get(identity.token, "Scout");
    assert.deepEqual(saved.profile.appearance, identity.profile.appearance);
    assert.equal(saved.profile.appearance.style, "bun");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("character rig stays finite across walk, run, crouch and jump transitions without moving game coordinates", () => {
  const rig = createCharacter({ style: "bun" }, "seeker");
  rig.root.position.set(12, 0, 8);
  try {
    for (let i = 0; i < 1200; i++) {
      const phase = Math.floor(i / 240);
      rig.animate(
        {
          speed: phase === 1 ? 8 : phase === 0 ? 4.5 : 0,
          crouch: phase === 2,
          airborne: phase === 3,
          time: i / 60,
        },
        1 / 60,
      );
      assert.deepEqual(rig.root.position.toArray(), [12, 0, 8]);
      rig.root.traverse((o) => {
        assert.ok(o.position.toArray().every(Number.isFinite));
        assert.ok(
          [o.rotation.x, o.rotation.y, o.rotation.z].every(Number.isFinite),
        );
      });
    }
  } finally {
    rig.dispose();
  }
});
