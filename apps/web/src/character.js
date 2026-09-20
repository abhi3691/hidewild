import * as THREE from "three";
import { attachRiggedCharacter } from "./rigged-character.js";
import { APPEARANCE, normalizeAppearance } from "@hidewild/game/appearance";
export function createCharacter(appearance, role = "hider") {
  const a = normalizeAppearance(appearance),
    root = new THREE.Group(),
    pelvis = new THREE.Group();
  root.add(pelvis);
  const materials = new Map(),
    geometries = new Set();
  function material(color) {
    if (!materials.has(color))
      materials.set(
        color,
        new THREE.MeshStandardMaterial({ color, roughness: 0.82 }),
      );
    return materials.get(color);
  }
  function shape(geo, color, parent, x, y, z, sx = 1, sy = 1, sz = 1) {
    geometries.add(geo);
    const m = new THREE.Mesh(geo, material(color));
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  const skin = APPEARANCE.skin[a.skin],
    hair = APPEARANCE.hair[a.hair],
    shirt = APPEARANCE.shirt[a.shirt],
    pants = APPEARANCE.pants[a.pants];
  const oval = (color, parent, x, y, z, sx, sy, sz) =>
    shape(
      new THREE.SphereGeometry(1, 16, 12),
      color,
      parent,
      x,
      y,
      z,
      sx,
      sy,
      sz,
    );
  const limb = (color, parent, length, radius) =>
    shape(
      new THREE.CapsuleGeometry(radius, length - 2 * radius, 3, 8),
      color,
      parent,
      0,
      -length / 2,
      0,
    );
  pelvis.position.y = 0.94;
  oval(pants, pelvis, 0, 0, 0, 0.24, 0.14, 0.15);
  const torso = new THREE.Group();
  torso.position.y = 0.04;
  pelvis.add(torso);
  shape(
    new THREE.CylinderGeometry(0.27, 0.21, 0.55, 12),
    shirt,
    torso,
    0,
    0.28,
    0,
    1,
    1,
    0.68,
  );
  shape(
    new THREE.CylinderGeometry(0.082, 0.09, 0.12, 12),
    skin,
    torso,
    0,
    0.61,
    0,
  );
  const head = new THREE.Group();
  head.position.y = 0.84;
  torso.add(head);
  oval(skin, head, 0, 0, 0, 0.18, 0.23, 0.175);
  oval(skin, head, -0.183, 0, 0, 0.035, 0.059, 0.025);
  oval(skin, head, 0.183, 0, 0, 0.035, 0.059, 0.025);
  oval(skin, head, 0, -0.015, 0.173, 0.035, 0.045, 0.04);
  for (const x of [-0.063, 0.063]) {
    oval("#eee8dc", head, x, 0.042, 0.159, 0.037, 0.024, 0.016);
    oval("#2b302c", head, x, 0.042, 0.172, 0.012, 0.014, 0.007);
  }
  shape(
    new THREE.BoxGeometry(0.066, 0.01, 0.01),
    "#875b4e",
    head,
    0,
    -0.105,
    0.16,
  );
  if (a.style !== "bald") {
    const cap = shape(
      new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hair,
      head,
      0,
      0.03,
      0,
      0.19,
      a.style === "cropped" ? 0.21 : 0.25,
      0.186,
    );
    if (a.style === "short")
      oval(hair, head, -0.025, 0.215, 0.055, 0.17, 0.07, 0.125);
    if (a.style === "bun") oval(hair, head, 0, 0.13, -0.2, 0.11, 0.11, 0.1);
  }
  const arms = [],
    legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.14, -0.03, 0);
    pelvis.add(hip);
    limb(pants, hip, 0.43, 0.105);
    const knee = new THREE.Group();
    knee.position.y = -0.43;
    hip.add(knee);
    limb(pants, knee, 0.4, 0.085);
    const foot = shape(
      new THREE.BoxGeometry(0.18, 0.12, 0.31),
      "#30332f",
      knee,
      0,
      -0.42,
      0.065,
    );
    legs.push({ hip, knee, foot });
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.3, 0.46, 0);
    torso.add(shoulder);
    shoulder.rotation.z = side * 0.08;
    limb(shirt, shoulder, 0.29, 0.084);
    const elbow = new THREE.Group();
    elbow.position.y = -0.29;
    shoulder.add(elbow);
    limb(skin, elbow, 0.27, 0.065);
    oval(skin, elbow, 0, -0.3, 0, 0.067, 0.088, 0.047);
    shape(
      new THREE.CylinderGeometry(0.09, 0.09, 0.085, 10),
      role === "seeker" ? "#f1a060" : "#a8d6c1",
      shoulder,
      0,
      -0.18,
      0,
    );
    arms.push({ shoulder, elbow });
  }
  if (role === "seeker") {
    const band = shape(
      new THREE.BoxGeometry(0.14, 0.47, 0.025),
      "#ff963d",
      torso,
      0,
      0.29,
      0.184,
    );
    band.rotation.z = -0.35;
    const ring = shape(
      new THREE.RingGeometry(0.47, 0.55, 40),
      "#ff963d",
      root,
      0,
      0.025,
      0,
    );
    ring.rotation.x = -Math.PI / 2;
    ring.castShadow = false;
  }
  const footPosition = new THREE.Vector3();
  const rigged = attachRiggedCharacter(root, pelvis, a, role);
  let phase = 0,
    weight = 0,
    crouchWeight = 0;
  function animate(
    { speed = 0, crouch = false, airborne = false, time = 0 },
    dt,
  ) {
    if (rigged.animate({ speed, crouch, airborne }, dt)) return;
    const blend = 1 - Math.exp(-Math.max(0, dt) * 12),
      moving = Math.min(1, speed / 1.2),
      running = speed > 5.3;
    weight += (moving - weight) * blend;
    crouchWeight += ((crouch ? 1 : 0) - crouchWeight) * blend;
    phase += Math.max(0, dt) * Math.min(speed, 9) * (running ? 2.1 : 2.8);
    const swing = (running ? 0.85 : 0.53) * weight * (1 - crouchWeight * 0.45);
    pelvis.position.y =
      0.94 -
      crouchWeight * 0.26 +
      (airborne ? 0 : Math.abs(Math.sin(phase)) * 0.035 * weight);
    pelvis.rotation.y = Math.sin(phase) * 0.045 * weight;
    torso.rotation.x =
      0.06 * weight + (running ? 0.09 * weight : 0) + crouchWeight * 0.24;
    torso.rotation.z = Math.sin(phase) * 0.025 * weight;
    torso.position.y = 0.04 + Math.sin(time * 1.8) * 0.004 * (1 - weight);
    for (let i = 0; i < 2; i++) {
      const wave = Math.sin(phase + i * Math.PI),
        leg = legs[i],
        arm = arms[i];
      leg.hip.rotation.x = airborne ? -0.25 : wave * swing - crouchWeight * 0.6;
      leg.knee.rotation.x = airborne
        ? 0.6
        : Math.max(0, -wave) * (running ? 1.1 : 0.75) * weight +
          crouchWeight * 1.1;
      leg.foot.rotation.x = -leg.knee.rotation.x * 0.3;
      arm.shoulder.rotation.x = airborne ? -0.4 : -wave * swing * 0.8;
      arm.elbow.rotation.x = -0.18 - (running ? 0.85 : 0.18) * weight;
    }
    if (!airborne) {
      root.updateMatrixWorld(true);
      let lowest = Infinity;
      for (const leg of legs) {
        leg.foot.getWorldPosition(footPosition);
        const angle =
          leg.hip.rotation.x + leg.knee.rotation.x + leg.foot.rotation.x;
        lowest = Math.min(
          lowest,
          footPosition.y -
            root.position.y -
            0.06 * Math.abs(Math.cos(angle)) -
            0.155 * Math.abs(Math.sin(angle)),
        );
      }
      // Plant the support foot without changing the authoritative player position.
      pelvis.position.y -= lowest;
    }
  }
  return {
    root,
    animate,
    dispose() {
      rigged.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
