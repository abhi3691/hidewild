import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  tutorialCabin,
  tutorialTrees,
  tutorialRocks,
  hiderRoute,
  seekerRoute,
  demoFollow,
  demoApproach,
} from "./tutorial-physics.js";

// Render at the display's resolution, avoiding the old compressed demo clips.
export function TutorialCinema({ chapter }) {
  const canvas = useRef(null),
    paused = useRef(false);
  const [pause, setPause] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [count, setCount] = useState(25),
    [available, setAvailable] = useState(true);
  useEffect(() => {
    paused.current = pause;
  }, [pause]);
  useEffect(() => {
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvas.current,
        antialias: true,
        alpha: false,
      });
    } catch {
      setAvailable(false);
      return;
    }
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#a9b8a3");
    scene.fog = new THREE.FogExp2("#a9b8a3", 0.018);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 130);
    scene.add(new THREE.HemisphereLight("#f1f7d8", "#29382d", 2));
    const sun = new THREE.DirectionalLight("#ffe0a0", 3.8);
    sun.position.set(-12, 22, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -25;
    sun.shadow.camera.right = 25;
    sun.shadow.camera.top = 25;
    sun.shadow.camera.bottom = -25;
    sun.shadow.bias = -0.0003;
    scene.add(sun);
    const materials = new Map();
    const material = (color) => {
      if (!materials.has(color))
        materials.set(
          color,
          new THREE.MeshStandardMaterial({ color, roughness: 0.9 }),
        );
      return materials.get(color);
    };
    function mesh(geometry, color, x, y, z, parent = scene) {
      const m = new THREE.Mesh(geometry, material(color));
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    }
    function box(x, y, z, w, h, d, color, parent) {
      return mesh(new THREE.BoxGeometry(w, h, d), color, x, y, z, parent);
    }
    box(0, -0.2, 0, 100, 0.35, 100, "#67734a");
    box(0, -0.01, 0, 5, 0.04, 70, "#b0a07a");
    for (const { x, z } of tutorialTrees) {
      box(x, 2, z, 0.5, 4, 0.5, "#62503d");
      for (let j = 0; j < 3; j++)
        mesh(
          new THREE.ConeGeometry(2.6 - j * 0.5, 4.5, 10),
          ["#344d3b", "#456348", "#587454"][j],
          x,
          4 + j * 1.5,
          z,
        );
    }
    const { x: cabinX, z: cabinZ, w, d } = tutorialCabin;
    box(cabinX - w / 2, 1.7, cabinZ, 0.4, 3.4, d, "#8c7656");
    box(cabinX + w / 2, 1.7, cabinZ, 0.4, 3.4, d, "#8c7656");
    box(cabinX, 1.7, cabinZ - d / 2, w, 3.4, 0.4, "#8c7656");
    for (const side of [-1, 1])
      box(cabinX + side * 2.3, 1.7, cabinZ + d / 2, 2.4, 3.4, 0.4, "#9b8260");
    const roof = mesh(
      new THREE.ConeGeometry(5.5, 2.4, 4),
      "#38493d",
      cabinX,
      4.6,
      cabinZ,
    );
    roof.rotation.y = Math.PI / 4;
    for (let i = 0; i < 9; i++)
      box(
        cabinX,
        0.3 + i * 0.35,
        cabinZ - d / 2 - 0.22,
        w,
        0.04,
        0.06,
        "#5a4d3b",
      );
    for (const [x, z] of tutorialRocks) {
      const r = mesh(new THREE.DodecahedronGeometry(1.4), "#929482", x, 0.8, z);
      r.scale.set(1.3, 0.9, 1);
    }
    function person(color) {
      const g = new THREE.Group();
      scene.add(g);
      box(0, 1.3, 0, 0.65, 0.85, 0.42, color, g);
      mesh(new THREE.SphereGeometry(0.28, 20, 16), "#d5af88", 0, 1.98, 0, g);
      const legs = [-0.18, 0.18].map((x) =>
        box(x, 0.5, 0, 0.22, 0.85, 0.23, "#303e38", g),
      );
      const arms = [-0.46, 0.46].map((x) =>
        box(x, 1.3, 0, 0.2, 0.75, 0.22, color, g),
      );
      return { g, legs, arms };
    }
    const seeker = person("#c77950"),
      hider = person("#d8c887"),
      partner = person("#c77950");
    seeker.g.position.set(chapter === "seek" ? 1 : 2, 0, 4);
    hider.g.position.set(
      chapter === "seek" ? 1 : 0,
      0,
      chapter === "seek" ? -1 : 1.5,
    );
    partner.g.position.set(3.5, 0, 2);
    let hiderIndex = 0,
      seekerIndex = 0;
    const ring = mesh(
      new THREE.RingGeometry(2.35, 2.5, 64),
      "#efd583",
      0,
      0.06,
      0,
    );
    ring.rotation.x = -Math.PI / 2;
    const blindfold = box(0, 1.99, 0.23, 0.59, 0.16, 0.12, "#182a26", seeker.g);
    let frame,
      elapsed = 0,
      last = performance.now(),
      lastCount = -1,
      visible = true;
    const resize = () => {
      const rect = canvas.current.getBoundingClientRect();
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
      renderer.setSize(rect.width, rect.height, false);
      camera.aspect = rect.width / Math.max(1, rect.height);
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas.current);
    resize();
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    visibility.observe(canvas.current);
    function animate(now) {
      frame = requestAnimationFrame(animate);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!visible || document.hidden) return;
      if (!paused.current) elapsed += dt;
      const t = elapsed,
        hide = chapter === "hide",
        seek = chapter === "seek",
        squad = chapter === "squad";
      const cycle = t % 10;
      const step = paused.current ? 0 : dt;
      partner.g.visible = squad;
      blindfold.visible = hide;
      let hiderMoving = false,
        seekerMoving = false;
      if (seek) {
        seekerMoving = demoApproach(
          seeker.g.position,
          { x: 1, z: cycle < 7 ? 1.5 : 4 },
          step,
        );
        ring.position.set(seeker.g.position.x, 0.06, seeker.g.position.z);
      } else {
        const route = demoFollow(
          hider.g.position,
          hiderRoute,
          hiderIndex,
          step,
        );
        hiderIndex = route.index;
        hiderMoving = route.moving;
        if (!hide) {
          const route = demoFollow(
            seeker.g.position,
            seekerRoute,
            seekerIndex,
            step,
          );
          seekerIndex = route.index;
          seekerMoving = route.moving;
        }
      }
      if (hide) {
        seeker.g.rotation.y = Math.PI;
        const n = 25 - Math.floor(t % 26);
        if (n !== lastCount) {
          lastCount = n;
          setCount(n);
        }
      }
      if (hiderMoving) {
        const target = hiderRoute[hiderIndex];
        hider.g.rotation.y = Math.atan2(
          target.x - hider.g.position.x,
          target.z - hider.g.position.z,
        );
      }
      if (seekerMoving) {
        const target = seek
          ? { x: 1, z: cycle < 7 ? 1.5 : 4 }
          : seekerRoute[seekerIndex];
        seeker.g.rotation.y = Math.atan2(
          target.x - seeker.g.position.x,
          target.z - seeker.g.position.z,
        );
      }
      ring.visible = seek;
      hider.g.visible = !seek || cycle < 7;
      for (const [index, p] of [seeker, hider, partner].entries()) {
        const walking =
          index === 0 ? seekerMoving : index === 1 ? hiderMoving : false;
        p.legs.forEach(
          (leg, i) =>
            (leg.rotation.x = walking
              ? Math.sin(t * 7 + i * Math.PI) * 0.45
              : 0),
        );
        p.arms.forEach(
          (arm, i) =>
            (arm.rotation.x = walking
              ? Math.sin(t * 7 + i * Math.PI + Math.PI) * 0.35
              : 0),
        );
      }
      const orbit = 0.25 + Math.sin(t * 0.12) * 0.2;
      camera.position.set(
        Math.sin(orbit) * 16,
        6.5 + Math.sin(t * 0.2) * 0.5,
        Math.cos(orbit) * 16,
      );
      camera.lookAt(-1, 1, -1);
      renderer.render(scene, camera);
    }
    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      visibility.disconnect();
      scene.traverse((o) => o.geometry?.dispose());
      materials.forEach((m) => m.dispose());
      sun.shadow.map?.dispose();
      renderer.dispose();
    };
  }, [chapter]);
  return (
    <div className="tutorial-cinema">
      <canvas
        ref={canvas}
        aria-label={`Animated ${chapter} gameplay demonstration`}
      />
      <div className="cinema-caption">
        <span>HIDEWILD · FIELD GUIDE</span>
        <strong>
          {chapter === "hide"
            ? `Hide · ${count}`
            : chapter === "seek"
              ? "Close the distance. Make the tag."
              : chapter === "squad"
                ? "One team. Every hiding place."
                : chapter === "movement"
                  ? "Explore. Take cover. Stay moving."
                  : "Five worlds. A thousand hiding places."}
        </strong>
      </div>
      {!available && (
        <p className="cinema-fallback">
          Follow the controls and rules below to begin.
        </p>
      )}
      <button
        className="cinema-pause"
        aria-label={
          pause ? "Play tutorial animation" : "Pause tutorial animation"
        }
        onClick={() => setPause(!pause)}
      >
        {pause ? "Play" : "Pause"}
      </button>
    </div>
  );
}
