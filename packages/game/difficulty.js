export const DIFFICULTIES = {
  low: {
    label: "Low",
    speed: 0.4,
    tagRange: 3.5,
    hintRange: Infinity,
    detail: "Slow bots · direction and exact distance · easier tags",
  },
  normal: {
    label: "Normal",
    speed: 0.65,
    tagRange: 3,
    hintRange: 70,
    detail: "Relaxed bots · direction and approximate distance",
  },
  medium: {
    label: "Medium",
    speed: 0.85,
    tagRange: 2.5,
    hintRange: 35,
    detail: "Quicker bots · nearby direction hints",
  },
  high: {
    label: "High",
    speed: 1,
    tagRange: 2.5,
    hintRange: 0,
    detail: "Fast bots · no hints",
  },
  veryhigh: {
    label: "Very High",
    speed: 1,
    sprint: true,
    tagRange: 2.5,
    hintRange: 0,
    detail: "Sprinting bots · no hints",
  },
};
export const difficultyFor = (room) =>
  room.practice ? DIFFICULTIES[room.difficulty] || DIFFICULTIES.normal : null;
export function seekerHint(room, me) {
  const rules = difficultyFor(room);
  if (
    !rules?.hintRange ||
    room.phase !== "seek" ||
    me?.role !== "seeker" ||
    me.caught
  )
    return null;
  const players =
    room.players instanceof Map ? [...room.players.values()] : room.players;
  const target = players
    .filter((p) => p.role === "hider" && !p.caught)
    .sort(
      (a, b) =>
        Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z),
    )[0];
  if (!target) return null;
  const distance = Math.hypot(target.x - me.x, target.z - me.z);
  if (distance > rules.hintRange)
    return "Explore the woods — no hider within hint range.";
  const angle = Math.atan2(target.x - me.x, target.z - me.z) - (me.yaw || 0);
  const direction = [
    "ahead",
    "ahead-left",
    "left",
    "behind-left",
    "behind",
    "behind-right",
    "right",
    "ahead-right",
  ][((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8];
  const location =
    room.difficulty === "low"
      ? `${Math.ceil(distance)} m`
      : room.difficulty === "normal"
        ? `about ${Math.max(5, Math.round(distance / 5) * 5)} m`
        : "nearby";
  return `Nearest hider: ${direction}, ${location}. Follow paths around cover.`;
}
