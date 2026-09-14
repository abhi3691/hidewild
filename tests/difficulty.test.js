import test from "node:test";
import assert from "node:assert/strict";
import { seekerHint, difficultyFor } from "../packages/game/difficulty.js";
import { attemptTag } from "../packages/game/tag.js";
const seeker = { id: "s", role: "seeker", x: 0, y: 0, z: 0, yaw: 0 };
const hider = { id: "h", role: "hider", x: 0, y: 0, z: 3.2 };
const room = (difficulty) => ({
  practice: true,
  difficulty,
  phase: "seek",
  players: new Map([
    ["s", { ...seeker }],
    ["h", { ...hider }],
  ]),
});
test("low solo has longer tag reach while multiplayer retains standard range", () => {
  assert.equal(attemptTag(room("low"), seeker).ok, true);
  assert.equal(
    attemptTag({ ...room("low"), practice: false }, seeker).ok,
    false,
  );
});
test("hints respect role, phase, difficulty and caught players", () => {
  assert.match(seekerHint(room("low"), seeker), /ahead, 4 m/);
  assert.match(seekerHint(room("normal"), seeker), /about 5 m/);
  assert.match(seekerHint(room("medium"), seeker), /nearby/);
  assert.equal(seekerHint(room("high"), seeker), null);
  assert.equal(seekerHint(room("veryhigh"), seeker), null);
  assert.equal(seekerHint({ ...room("low"), practice: false }, seeker), null);
  assert.equal(seekerHint({ ...room("low"), phase: "hide" }, seeker), null);
  assert.equal(seekerHint(room("low"), hider), null);
  const r = room("low");
  r.players.get("h").caught = true;
  assert.equal(seekerHint(r, seeker), null);
  assert.equal(difficultyFor(room("invalid")).label, "Normal");
});
