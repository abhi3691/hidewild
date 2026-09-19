import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  MAPS,
  worldFor,
  blocked as worldBlocked,
  move as worldMove,
} from "@hidewild/game/world";
export function createWorld(canvas, isTouch, inputsRef, map = "forest") {
  const { cabins, trees, rocks, fences } = worldFor(map),
    theme = MAPS[map] || MAPS.forest;
  const blocked = (x, z) => worldBlocked(x, z, map),
    move = (p, dx, dz) => worldMove(p, dx, dz, map);
  let state = null,
    session = null,
    yaw = Math.PI,
    pitch = 0.3,
    frame,
    receivedAt = 0,
    cameraDistance = 6,
    spectating = false,
    spectatePos = null,
    followId = null;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(theme.sky);
  scene.fog = new THREE.FogExp2(theme.sky, 0.009);
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.3 : 1.7));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = isTouch
    ? THREE.PCFShadowMap
    : THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const camera = new THREE.PerspectiveCamera(
    52,
    innerWidth / innerHeight,
    0.1,
    350,
  );
  scene.add(new THREE.HemisphereLight(0xe3f0e2, 0x52543c, 2.2));
  const sun = new THREE.DirectionalLight(0xffe2ad, 3);
  sun.position.set(-35, 60, 20);
  sun.castShadow = true;
  const shadowRes = isTouch ? 1024 : 2048;
  sun.shadow.mapSize.set(shadowRes, shadowRes);
  Object.assign(sun.shadow.camera, {
    left: -90,
    right: 90,
    top: 90,
    bottom: -90,
    far: 180,
  });
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  const mats = {};
  function mat(c) {
    return (mats[c] ??= new THREE.MeshStandardMaterial({
      color: c,
      roughness: 0.95,
    }));
  }
  function box(x, y, z, w, h, d, c, parent = scene) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function cone(x, y, z, r, h, c, parent = scene, shadow = true) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mat(c));
    m.position.set(x, y, z);
    m.castShadow = shadow;
    parent.add(m);
    return m;
  }
  box(0, -0.18, 0, 205, 0.3, 205, theme.ground);
  box(0, -0.005, 0, 12, 0.05, 187, theme.road);
  box(0, 0.005, 1, 180, 0.05, 7, theme.road);
  for (const [x, z, w, d] of cabins) {
    box(x - w / 2, 1.8, z, 0.5, 3.6, d, theme.wall);
    box(x + w / 2, 1.8, z, 0.5, 3.6, d, theme.wall);
    box(x, 1.8, z - d / 2, w, 3.6, 0.5, theme.wall);
    box(x - w / 3, 1.8, z + d / 2, w / 3, 3.6, 0.5, theme.wall);
    box(x + w / 3, 1.8, z + d / 2, w / 3, 3.6, 0.5, theme.wall);
    box(x, 3.2, z + d / 2, w / 3, 0.8, 0.5, theme.wall);
    box(x, 0.05, z, w, 0.16, d, "#aa9470");
    if (map === "city" || map === "desert") {
      box(x, 3.8, z, w + 0.8, 0.4, d + 0.8, theme.roof);
    } else {
      const roof = cone(x, 4.3, z, Math.max(w, d) * 0.8, 2.8, theme.roof);
      roof.geometry.dispose();
      roof.geometry = new THREE.ConeGeometry(Math.max(w, d) * 0.8, 2.8, 4);
      roof.rotation.y = Math.PI / 4;
    }
    box(x + 2, 4.5, z - 1, 0.9, 2, 0.9, "#797b6b");
    for (const off of [-w / 3, w / 3]) {
      box(x + off, 2, z + d / 2 + 0.28, 1.2, 1.1, 0.05, "#b8b98b");
      box(x + off, 2, z + d / 2 + 0.32, 0.07, 1.2, 0.06, "#3a4338");
    }
    for (let i = 0; i < 8; i++)
      box(x, 0.4 + i * 0.38, z - d / 2 - 0.26, w, 0.035, 0.05, "#4e4a3b");
  }
  for (const t of trees) {
    box(t.x, 1.8 * t.s, t.z, 0.55 * t.s, 3.6 * t.s, 0.55 * t.s, "#62513d");
    for (let i = 0; i < (map === "desert" ? 1 : 3); i++)
      cone(
        t.x,
        (3 + i * 1.5) * t.s,
        t.z,
        (2.1 - i * 0.4) * t.s,
        3.8 * t.s,
        theme.foliage[i],
      );
  }
  for (const [x, z, w, d] of rocks) {
    const m = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1, 0),
      mat("#858775"),
    );
    m.position.set(x, 0.8, z);
    m.scale.set(w * 0.6, 1.8, d * 0.6);
    m.castShadow = true;
    scene.add(m);
  }
  for (let i = 0; i < (isTouch ? 300 : 1300); i++) {
    const x = Math.sin(i * 127.1) * 92,
      z = Math.sin(i * 311.7) * 92;
    if (Math.abs(x) < 7 || Math.abs(z) < 5 || blocked(x, z)) continue;
    cone(
      x,
      0.18,
      z,
      0.12,
      0.4,
      map === "snow"
        ? "#ffffff"
        : map === "desert"
          ? "#b9a16e"
          : i % 3
            ? "#82915a"
            : "#b8ad71",
      scene,
      false,
    );
  }
  for (const { x } of fences) {
    box(x, 1, -82, 0.2, 2, 0.2, "#6b6650");
    box(x + 4, 1.2, -82, 8, 0.13, 0.13, "#6b6650");
    box(x + 4, 0.6, -82, 8, 0.13, 0.13, "#6b6650");
  }
  // Batch static scenery by material to avoid hundreds of draw calls on phones.
  const batches = new Map();
  for (const mesh of [...scene.children]) {
    if (!mesh.isMesh) continue;
    mesh.updateMatrix();
    const geometry = (
      mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
    ).applyMatrix4(mesh.matrix);
    const key = mesh.material.uuid + ":" + mesh.castShadow;
    if (!batches.has(key))
      batches.set(key, {
        material: mesh.material,
        shadow: mesh.castShadow,
        geometries: [],
      });
    batches.get(key).geometries.push(geometry);
    scene.remove(mesh);
    mesh.geometry.dispose();
  }
  for (const batch of batches.values()) {
    const geometry = mergeGeometries(batch.geometries);
    batch.geometries.forEach((g) => g.dispose());
    if (!geometry) continue;
    const mesh = new THREE.Mesh(geometry, batch.material);
    mesh.castShadow = batch.shadow;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  const avatars = new Map();
  function avatar(p) {
    const g = new THREE.Group();
    const c = p.role === "seeker" ? "#c77751" : "#d2bf82";
    const body = box(0, 1.08, 0, 0.62, 0.7, 0.38, c, g);
    const head = box(0, 1.68, 0, 0.4, 0.42, 0.4, "#dab494", g);
    box(0, 1.89, 0, 0.45, 0.16, 0.46, "#555841", g);
    box(0, 1.16, -0.27, 0.4, 0.5, 0.2, "#4c5844", g);
    const legs = [
      box(-0.17, 0.4, 0, 0.23, 0.75, 0.25, "#39493e", g),
      box(0.17, 0.4, 0, 0.23, 0.75, 0.25, "#39493e", g),
    ];
    const arms = [
      box(-0.43, 1.02, 0, 0.2, 0.68, 0.23, c, g),
      box(0.43, 1.02, 0, 0.2, 0.68, 0.23, c, g),
    ];
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = p.yaw;
    const labelCanvas = document.createElement("canvas");
    labelCanvas.width = 512;
    labelCanvas.height = 96;
    const labelContext = labelCanvas.getContext("2d");
    labelContext.fillStyle = "rgba(20,35,26,0.85)";
    labelContext.fillRect(0, 0, 512, 96);
    labelContext.font = "600 40px system-ui";
    labelContext.textAlign = "center";
    labelContext.textBaseline = "middle";
    labelContext.fillStyle = "#fff";
    labelContext.fillText(p.name || "Explorer", 256, 48, 480);
    const labelTexture = new THREE.CanvasTexture(labelCanvas);
    const label = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: labelTexture,
        depthTest: true,
        depthWrite: false,
      }),
    );
    label.position.set(0, 2.5, 0);
    label.scale.set(2.5, 0.47, 1);
    g.add(label);
    scene.add(g);
    const a = {
      g,
      legs,
      arms,
      body,
      last: new THREE.Vector3(),
      role: p.role,
      label,
    };
    avatars.set(p.id, a);
    return a;
  }
  let lastW = innerWidth,
    lastH = innerHeight,
    resizeRAF = null;
  function applyResize() {
    resizeRAF = null;
    camera.aspect = lastW / lastH;
    camera.updateProjectionMatrix();
    renderer.setSize(lastW, lastH);
  }
  function resize() {
    const w = innerWidth,
      h = innerHeight;
    if (w === lastW && h === lastH) return;
    lastW = w;
    lastH = h;
    if (resizeRAF) cancelAnimationFrame(resizeRAF);
    resizeRAF = requestAnimationFrame(applyResize);
  }
  window.addEventListener("resize", resize);
  applyResize();
  let prev = performance.now();
  function animate(t) {
    frame = requestAnimationFrame(animate);
    const dt = Math.min((t - prev) / 1000, 0.1);
    prev = t;
    if (state) {
      for (const p of state.players) {
        let a = avatars.get(p.id);
        if (a && a.role !== p.role) {
          a.label.material.map.dispose();
          a.label.material.dispose();
          scene.remove(a.g);
          avatars.delete(p.id);
          a = null;
        }
        a ??= avatar(p);
        const age = Math.min((t - receivedAt) / 1000, 0.05);
        const ex = p.x + (p.vx || 0) * age,
          ez = p.z + (p.vz || 0) * age;
        const target = new THREE.Vector3(
            blocked(ex, ez) ? p.x : ex,
            p.y,
            blocked(ex, ez) ? p.z : ez,
          ),
          moving = Math.hypot(p.vx || 0, p.vz || 0) > 0.15;
        if (a.g.position.distanceTo(target) > 8) a.g.position.copy(target);
        const blend = 1 - Math.exp(-dt * 15);
        if (blocked(a.g.position.x, a.g.position.z)) a.g.position.copy(target);
        move(
          a.g.position,
          (target.x - a.g.position.x) * blend,
          (target.z - a.g.position.z) * blend,
        );
        a.g.position.y += (target.y - a.g.position.y) * blend;
        const angle = Math.atan2(
          Math.sin(p.yaw - a.g.rotation.y),
          Math.cos(p.yaw - a.g.rotation.y),
        );
        a.g.rotation.y += angle * (1 - Math.exp(-dt * 18));
        a.g.scale.y +=
          ((p.crouch ? 0.65 : 1) - a.g.scale.y) * (1 - Math.exp(-dt * 14));
        a.g.visible = !p.caught;
        a.legs.forEach(
          (l, i) =>
            (l.rotation.x +=
              ((moving ? Math.sin(t * 0.012 + i * Math.PI) * 0.55 : 0) -
                l.rotation.x) *
              (1 - Math.exp(-dt * 18))),
        );
        a.arms.forEach(
          (l, i) =>
            (l.rotation.x +=
              ((moving ? -Math.sin(t * 0.012 + i * Math.PI) * 0.4 : 0) -
                l.rotation.x) *
              (1 - Math.exp(-dt * 18))),
        );
      }
      for (const [id, a] of avatars)
        if (!state.players.some((p) => p.id === id)) {
          a.label.material.map.dispose();
          a.label.material.dispose();
          scene.remove(a.g);
          avatars.delete(id);
        }
      const me = state.players.find((p) => p.id === session.id);
      spectating = !!me?.caught && state.phase === "seek";
      if (!spectating) followId = null;
      const followed =
        spectating &&
        followId &&
        state.players.find((p) => p.id === followId && !p.caught);
      if (followed) {
        spectatePos = null;
        const rendered = avatars.get(followed.id)?.g;
        if (rendered) {
          const focus = rendered.position.clone();
          focus.y += 1.7 * rendered.scale.y;
          const distance = 6;
          const desired = focus
            .clone()
            .add(
              new THREE.Vector3(
                -Math.sin(yaw) * distance,
                Math.sin(pitch) * distance + 1,
                -Math.cos(yaw) * distance,
              ),
            );
          camera.position.lerp(desired, 1 - Math.exp(-dt * 12));
          camera.lookAt(
            focus
              .clone()
              .add(new THREE.Vector3(Math.sin(yaw) * 3, 0, Math.cos(yaw) * 3)),
          );
        }
        scene.fog.density = 0.009;
      } else if (spectating) {
        if (!spectatePos) {
          const rendered = avatars.get(me.id)?.g;
          spectatePos = rendered
            ? rendered.position.clone()
            : new THREE.Vector3(me.x, me.y, me.z);
          spectatePos.y += 2.4;
        }
        const input = inputsRef?.current || {};
        const speed = (input.sprint ? 17 : 9) * dt;
        const forward = input.forward || 0,
          side = input.side || 0;
        spectatePos.x +=
          (Math.sin(yaw) * forward + Math.cos(yaw) * side) * speed;
        spectatePos.z +=
          (Math.cos(yaw) * forward - Math.sin(yaw) * side) * speed;
        spectatePos.y +=
          ((input.jump ? 1 : 0) - (input.crouch ? 1 : 0)) * speed;
        spectatePos.y = Math.max(1, Math.min(60, spectatePos.y));
        camera.position.copy(spectatePos);
        camera.lookAt(
          spectatePos
            .clone()
            .add(
              new THREE.Vector3(
                Math.sin(yaw) * Math.cos(pitch),
                Math.sin(pitch),
                Math.cos(yaw) * Math.cos(pitch),
              ),
            ),
        );
        scene.fog.density = 0.009;
      } else if (me) {
        spectatePos = null;
        const rendered = avatars.get(me.id).g;
        const focus = rendered.position.clone();
        focus.y += 1.7 * rendered.scale.y;
        let distance = 6;
        for (let d = 0.4; d < 6; d += 0.3)
          if (
            blocked(focus.x - Math.sin(yaw) * d, focus.z - Math.cos(yaw) * d)
          ) {
            distance = Math.max(0.35, d - 0.4);
            break;
          }
        cameraDistance +=
          (distance - cameraDistance) *
          (1 - Math.exp(-dt * (distance < cameraDistance ? 30 : 5)));
        distance = cameraDistance;
        const desired = focus
          .clone()
          .add(
            new THREE.Vector3(
              -Math.sin(yaw) * distance,
              Math.sin(pitch) * distance + 1,
              -Math.cos(yaw) * distance,
            ),
          );
        camera.position.lerp(desired, 1 - Math.exp(-dt * 12));
        camera.lookAt(
          focus
            .clone()
            .add(new THREE.Vector3(Math.sin(yaw) * 3, 0, Math.cos(yaw) * 3)),
        );
        if (state.phase === "hide" && me.role === "seeker") {
          scene.fog.density = 0.5;
        } else scene.fog.density = 0.009;
      }
    } else {
      const a = t * 0.000015;
      camera.position.set(48 + Math.sin(a) * 7, 31, 49 + Math.cos(a) * 6);
      camera.lookAt(-8, 0, -12);
    }
    renderer.render(scene, camera);
  }
  frame = requestAnimationFrame(animate);

  return {
    update(snapshot, id) {
      receivedAt = performance.now();
      state = snapshot;
      session = { id };
      if (!snapshot) {
        for (const a of avatars.values()) {
          a.label.material.map.dispose();
          a.label.material.dispose();
          scene.remove(a.g);
        }
        avatars.clear();
        spectating = false;
        spectatePos = null;
        followId = null;
      }
    },
    setFollow(id) {
      followId = id;
    },
    get followId() {
      return followId;
    },
    look(dx, dy) {
      yaw -= dx * 0.005;
      const min = spectating ? -1.5 : -0.1,
        max = spectating ? 1.5 : 1.1;
      pitch = Math.max(min, Math.min(max, pitch + dy * 0.003));
    },
    get yaw() {
      return yaw;
    },
    dispose() {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(resizeRAF);
      window.removeEventListener("resize", resize);
      scene.traverse((o) => {
        o.geometry?.dispose();
      });
      for (const a of avatars.values()) {
        a.label.material.map.dispose();
        a.label.material.dispose();
      }
      Object.values(mats).forEach((m) => m.dispose());
      renderer.dispose();
    },
  };
}
