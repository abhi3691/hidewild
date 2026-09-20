import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { APPEARANCE, normalizeAppearance } from "@hidewild/game/appearance";

let source;
// A shared download; each player receives independent bones, actions and materials.
export function attachRiggedCharacter(root, fallback, appearance, role) {
  let disposed=false, mixer, model, active, actions, crouchWeight=0;
  const owned=[];
  const a=normalizeAppearance(appearance);
  if (typeof window !== "undefined") {
    source ??= new GLTFLoader().loadAsync("/assets/realism/explorer.glb").catch(()=>null);
    source.then(gltf=>{
      if(disposed || !gltf) return;
      model=clone(gltf.scene);
      // The GLB already includes its centimetres-to-metres root transform.
      // Skin bounds before the first mixer update are not reliable for rescaling.
      model.rotation.y=Math.PI;
      model.traverse(o=>{
        if(!o.isMesh) return;
        o.castShadow=true; o.receiveShadow=true;
        o.material=o.material.clone(); owned.push(o.material);
        if(o.material.name.includes("Visor")) {
          o.material.color.set(APPEARANCE.visor[a.visor]);
          o.material.roughness=.2;
          o.material.metalness=.45;
        }
        // Keep fabric detail while applying the selected outfit palette.
        if(o.material.name.includes("Body")) {
          o.material.onBeforeCompile=shader=>{
            shader.uniforms.outfitTop={value:new THREE.Color(APPEARANCE.shirt[a.shirt])};
            shader.uniforms.outfitBottom={value:new THREE.Color(APPEARANCE.pants[a.pants])};
            shader.uniforms.helmetColor={value:new THREE.Color(APPEARANCE.helmet[a.helmet])};
            shader.uniforms.gloveColor={value:new THREE.Color(APPEARANCE.gloves[a.gloves])};
            shader.uniforms.bootColor={value:new THREE.Color(APPEARANCE.boots[a.boots])};
            shader.uniforms.seekerBand={value:role === "seeker" ? 1 : 0};
            shader.vertexShader="varying vec3 garmentPosition;\n"+shader.vertexShader;
            shader.vertexShader=shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n garmentPosition = position;");
            shader.fragmentShader="varying vec3 garmentPosition; uniform vec3 outfitTop; uniform vec3 outfitBottom; uniform vec3 helmetColor; uniform vec3 gloveColor; uniform vec3 bootColor; uniform float seekerBand;\n"+shader.fragmentShader;
            shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
              float h = garmentPosition.z;
              float fabric = dot(diffuseColor.rgb, vec3(.299,.587,.114));
              vec3 tint = mix(outfitBottom, outfitTop, smoothstep(89.0,104.0,h));
              if(h < 18.0) tint = bootColor;
              if(h > 153.0) tint = helmetColor;
              if(abs(garmentPosition.x) > 68.0) tint = gloveColor;
              if(seekerBand > .5 && h > 128.0 && h < 136.0) tint = vec3(1.0,.3,.045);
              diffuseColor.rgb = tint * (fabric * 1.7 + .13);
            `);
          };
        }
      });
      mixer=new THREE.AnimationMixer(model);
      actions=Object.fromEntries(gltf.animations.filter(c=>c.name!=="TPose").map(c=>[c.name,mixer.clipAction(c)]));
      active=actions.Idle; active?.play();
      root.add(model); fallback.visible=false;
    });
  }
  return {
    animate({speed=0,crouch=false,airborne=false},dt) {
      if(!mixer) return false;
      const next=speed>.15?(speed>5.3?actions.Run:actions.Walk):actions.Idle;
      if(next && next!==active) { next.reset().setEffectiveWeight(1).play(); active?.crossFadeTo(next,.22,true); active=next; }
      if(active) active.timeScale=speed>.15?THREE.MathUtils.clamp(speed/(speed>5.3?7:3.5),.55,1.5):1;
      mixer.update(dt);
      crouchWeight=THREE.MathUtils.damp(crouchWeight,crouch?1:0,12,dt);
      model.position.y=-crouchWeight*.25;
      // Layer crouch and airborne posture on top of the motion-captured gait.
      for(const side of ["Left","Right"]) {
        const thigh=model.getObjectByName(`mixamorig${side}UpLeg`) || model.getObjectByName(`mixamorig:${side}UpLeg`);
        const knee=model.getObjectByName(`mixamorig${side}Leg`) || model.getObjectByName(`mixamorig:${side}Leg`);
        if(thigh) thigh.rotation.x-=crouchWeight*.5+(airborne?.22:0);
        if(knee) knee.rotation.x+=crouchWeight*.9+(airborne?.45:0);
      }
      return true;
    },
    dispose() { disposed=true; mixer?.stopAllAction(); if(model) { mixer?.uncacheRoot(model); root.remove(model); } owned.forEach(m=>m.dispose()); },
  };
}
