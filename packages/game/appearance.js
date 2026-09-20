export const APPEARANCE = {
  model: { explorer: "Expedition outfit" },
  helmet: { sand: "#b7a17f", graphite: "#41484e", olive: "#637153", snow: "#d4dfe2", blue: "#4f7892" },
  visor: { smoke: "#39474c", amber: "#be853b", ice: "#83b6c9", green: "#547a66" },
  gloves: { black: "#34383a", brown: "#775d46", olive: "#596445", sand: "#aa9471" },
  boots: { brown: "#786049", black: "#343a3d", sand: "#af9c7a", snow: "#b6c4c8" },
  skin: {
    light: "#edc7a5",
    warm: "#c99570",
    tan: "#a9724f",
    brown: "#805033",
    deep: "#51352b",
  },
  hair: {
    black: "#252424",
    brown: "#594034",
    chestnut: "#875534",
    blonde: "#c6a66c",
    silver: "#aab0af",
  },
  shirt: {
    sage: "#758c67",
    blue: "#557b9d",
    rust: "#aa6049",
    plum: "#7c5e86",
    sand: "#bdab7f",
  },
  pants: {
    charcoal: "#343e43",
    navy: "#35445c",
    olive: "#505b42",
    brown: "#665343",
  },
  style: { short: "Short", cropped: "Cropped", bun: "Bun", bald: "Bald" },
};
export const DEFAULT_APPEARANCE = {
  model: "explorer",
  helmet: "sand",
  visor: "smoke",
  gloves: "black",
  boots: "brown",
  skin: "warm",
  hair: "brown",
  shirt: "sage",
  pants: "charcoal",
  style: "short",
};
export function normalizeAppearance(value = {}) {
  if (!value || typeof value !== "object") value = {};
  return Object.fromEntries(
    Object.keys(APPEARANCE).map((key) => [
      key,
      Object.hasOwn(APPEARANCE[key], value[key])
        ? value[key]
        : DEFAULT_APPEARANCE[key],
    ]),
  );
}
