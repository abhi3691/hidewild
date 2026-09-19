import { sight } from "./world.js";
import { difficultyFor } from "./difficulty.js";
export const TAG_RANGE = 2.5;
export function attemptTag(room, seeker) {
  if (room.phase !== "seek")
    return {
      ok: false,
      message:
        room.phase === "hide"
          ? "Wait for the hiding countdown to finish."
          : "Tagging is available during the hunt.",
    };
  if (seeker.role !== "seeker")
    return {
      ok: false,
      message: "Only the seeker can tag. Your job is to hide!",
    };
  if (seeker.caught)
    return { ok: false, message: "You cannot tag after being caught." };
  const nearby = [...room.players.values()].filter(
    (p) =>
      p.id !== seeker.id &&
      p.role === "hider" &&
      !p.caught &&
      Math.hypot(
        p.x - seeker.x,
        p.z - seeker.z,
        (p.y || 0) - (seeker.y || 0),
      ) <= (difficultyFor(room)?.tagRange ?? TAG_RANGE),
  );
  const target = nearby
    .filter((p) => sight(seeker, p))
    .sort(
      (a, b) =>
        Math.hypot(a.x - seeker.x, a.z - seeker.z) -
        Math.hypot(b.x - seeker.x, b.z - seeker.z),
    )[0];
  if (!target)
    return {
      ok: false,
      message: nearby.length
        ? "Cover blocks the tag. Find a clear path."
        : `No hider in reach. Get within ${difficultyFor(room)?.tagRange ?? TAG_RANGE} meters.`,
    };
  target.caught = true;
  target.caughtBy = seeker.id;
  room.message = target.name + " was found!";
  return {
    ok: true,
    message: "Tagged " + target.name + "!",
    targetId: target.id,
  };
}
