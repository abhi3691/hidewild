import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { APPEARANCE } from "@hidewild/game/appearance";
import { createCharacter } from "./character.js";
export function CharacterCustomizer({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const canvas = useRef(null),
    [motion, setMotion] = useState("walk");
  const [turntable, setTurntable] = useState(true);
  const [previewSpeed, setPreviewSpeed] = useState(1);
  useEffect(() => {
    if (!open) return;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvas.current,
        antialias: true,
        alpha: true,
      });
    } catch {
      return;
    }
    const scene = new THREE.Scene(),
      camera = new THREE.PerspectiveCamera(35, 1, 0.1, 30);
    camera.position.set(2.5, 1.7, 4);
    camera.lookAt(0, 1, 0);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    scene.add(new THREE.HemisphereLight("#f4f0db", "#374b46", 3));
    const key = new THREE.DirectionalLight("#ffe9cb", 3);
    key.position.set(3, 5, 4);
    scene.add(key);
    const rig = createCharacter(value);
    scene.add(rig.root);
    const resize = () => {
      if (!canvas.current) return;
      const r = canvas.current.getBoundingClientRect();
      renderer.setSize(r.width, r.height, false);
      camera.aspect = r.width / Math.max(1, r.height);
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas.current);
    resize();
    let frame,
      last = performance.now();
    function draw(t) {
      frame = requestAnimationFrame(draw);
      const dt = Math.min((t - last) / 1000, 0.05);
      last = t;
      if (document.hidden) return;
      rig.animate(
        {
          speed: motion === "run" ? 8 : motion === "walk" ? 4.5 : 0,
          crouch: motion === "crouch",
          time: t / 1000,
        },
          dt * previewSpeed,
        );
      if (turntable) rig.root.rotation.y += dt * .35;
      renderer.render(scene, camera);
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      rig.dispose();
      renderer.dispose();
    };
  }, [value, motion, open, turntable, previewSpeed]);
  return (
    <details
      className="character-customizer"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>Customize character</summary>
      <div className="character-studio">
        <canvas ref={canvas} aria-label="Live character appearance preview" />
        <div>
          <label>
            Preview movement
            <select value={motion} onChange={(e) => setMotion(e.target.value)}>
              <option value="idle">Idle</option>
              <option value="walk">Walk</option>
              <option value="run">Run</option>
              <option value="crouch">Crouch</option>
            </select>
          </label>
          <label>Preview speed
            <select value={previewSpeed} onChange={(e) => setPreviewSpeed(Number(e.target.value))}>
              <option value={0.5}>Slow motion</option>
              <option value={1}>Normal speed</option>
            </select>
          </label>
          <button type="button" aria-pressed={turntable} onClick={() => setTurntable(!turntable)}>
            {turntable ? "Pause rotation" : "Rotate character"}
          </button>
          {Object.entries(APPEARANCE).filter(([key]) => ["helmet", "visor", "shirt", "pants", "gloves", "boots"].includes(key)).map(([key, options]) => (
            <label key={key}>
              {
                {
                  model: "Character",
                  helmet: "Helmet color",
                  visor: "Visor tint",
                  gloves: "Glove color",
                  boots: "Boot color",
                  skin: "Skin tone",
                  hair: "Hair color",
                  shirt: "Vest color",
                  pants: "Trouser color",
                  style: "Hair style",
                }[key]
              }
              <select
                value={value[key]}
                onChange={(e) => onChange({ ...value, [key]: e.target.value })}
              >
                {Object.entries(options).map(([id, label]) => (
                  <option value={id} key={id}>
                    {key === "style" || key === "model"
                      ? label
                      : id[0].toUpperCase() + id.slice(1)}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </div>
      <small>
        Customize your expedition outfit.
        Your appearance is saved on this browser and shown to other players.
        Orange armbands identify seekers.
      </small>
    </details>
  );
}
