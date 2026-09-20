import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";

// All scenery is anchored to the shared collision layout, on every map.
export function createEnvironment(scene, renderer, map, theme, trees, blocked, mobile) {
  const textures = [], materials = [], geometries = [];
  let disposed = false, environment;
  const loader = new THREE.TextureLoader();
  function texture(file, repeat, color = false) {
    const t = loader.load(`/assets/realism/${file}`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    textures.push(t);
    return t;
  }
  function material(options) {
    const m = new THREE.MeshStandardMaterial(options);
    materials.push(m);
    return m;
  }
  const groundColor = texture("ground-color.jpg", [32, 32], true);
  const groundNormal = texture("ground-normal.jpg", [32, 32]);
  const barkColor = texture("bark-color.jpg", [2, 5], true);
  const barkNormal = texture("bark-normal.jpg", [2, 5]);
  const ground = material({
    color: map === "snow" ? "#e7edf1" : map === "desert" ? "#d4b176" : map === "city" ? "#888b87" : "#b9bc93",
    map: ["forest", "village"].includes(map) ? groundColor : null,
    normalMap: groundNormal, normalScale: new THREE.Vector2(map === "snow" ? .15 : .65, map === "snow" ? .15 : .65), roughness: .96,
  });
  const bark = material({ map: barkColor, normalMap: barkNormal, roughness: .94 });
  const wall = material({ color: theme.wall, map: map === "forest" || map === "village" ? barkColor : null,
    normalMap: barkNormal, normalScale: new THREE.Vector2(.28, .28), roughness: .86 });
  const stone = material({ color: map === "snow" ? "#a2a8aa" : map === "desert" ? "#ae8c5c" : "#7d8078",
    map: barkColor, normalMap: barkNormal, roughness: .96 });
  const road = material({ color: theme.road, normalMap: groundNormal, normalScale: new THREE.Vector2(.23,.23), roughness: .97 });

  // HDR illumination adds reflected sky to skin, clothing, glazing and bark.
  new RGBELoader().load("/assets/realism/forest-light.hdr", (hdr) => {
    if (disposed) { hdr.dispose(); return; }
    const pmrem = new THREE.PMREMGenerator(renderer);
    environment = pmrem.fromEquirectangular(hdr);
    scene.environment = environment.texture;
    scene.environmentIntensity = map === "snow" ? .65 : .38;
    hdr.dispose(); pmrem.dispose();
  }, undefined, () => { /* Direct and hemisphere lighting remain available offline. */ });

  function instances(geometry, mat, transforms, shadows = true) {
    geometries.push(geometry);
    const mesh = new THREE.InstancedMesh(geometry, mat, transforms.length);
    transforms.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.castShadow = shadows; mesh.receiveShadow = true;
    mesh.computeBoundingSphere(); scene.add(mesh);
    return mesh;
  }
  const dummy = new THREE.Object3D(), trunks = [], branches = [], needles = [];
  function matrix(x,y,z,sx,sy,sz,rx=0,ry=0,rz=0) {
    dummy.position.set(x,y,z); dummy.scale.set(sx,sy,sz); dummy.rotation.set(rx,ry,rz); dummy.updateMatrix();
    return dummy.matrix.clone();
  }
  const random = (i) => { const n = Math.sin(i * 127.17 + 93.3) * 43758.5453; return n - Math.floor(n); };
  // Fine needle silhouettes retain open spaces between the branches.
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(128,255); ctx.lineTo(128,12); ctx.stroke();
  for (let i=0;i<28;i++) {
    const y = 24+i*8, length = 12+Math.sin(i/28*Math.PI)*60;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(128,y+8); ctx.lineTo(128-length,y-20); ctx.moveTo(128,y+8); ctx.lineTo(128+length,y-20); ctx.stroke();
  }
  const alpha = texture("pine-alpha.png", [.24,.45]);
  const pineColor = texture("pine-color.jpg", [.24,.45], true);
  alpha.offset.set(0,.55); pineColor.offset.set(0,.55);
  const foliage = material({ color: map === "snow" ? "#dae6df" : map === "desert" ? "#c7be88" : "#b6c8a1",
    map: pineColor, alphaMap: alpha, alphaTest: .3, side: THREE.DoubleSide, roughness: .9 });
  for (const [index,t] of trees.entries()) {
    const s=t.s, palm=map==="desert", height=(palm?5.7:8)*s;
    // Trunk radius follows the authoritative tree obstacle; no new invisible blockers.
    trunks.push(matrix(t.x,height/2,t.z,.53*s,height,.53*s));
    const layers=palm?1:7;
    for(let layer=0;layer<layers;layer++) {
      const y=palm?height:(2.1+layer*.78)*s;
      const spread=(palm?2.8:2.65-layer*.29)*s;
      for(let arm=0;arm<7;arm++) {
        const angle=arm*Math.PI*2/7+layer*.8+index;
        const dx=Math.sin(angle), dz=Math.cos(angle);
        const branch = new THREE.Object3D();
        branch.position.set(t.x+dx*spread*.45,y+.15*s,t.z+dz*spread*.45);
        branch.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), new THREE.Vector3(dx,.12,dz).normalize());
        branch.scale.set(.06*s,spread,.06*s); branch.updateMatrix(); branches.push(branch.matrix.clone());
        for(let leaf=0;leaf<(mobile?4:6);leaf++) {
          const f=.22+leaf/(mobile?4:6)*.85;
          needles.push(matrix(t.x+dx*spread*f,y+.2*s,t.z+dz*spread*f,
            1.1*s,1.5*s,1, -Math.PI*.32,angle+(leaf%2?-.4:.4), .2));
        }
      }
    }
  }
  instances(new THREE.CylinderGeometry(.48,.65,1,12,4),bark,trunks);
  instances(new THREE.CylinderGeometry(.35,1,1,5),bark,branches);
  instances(new THREE.PlaneGeometry(1,1),foliage,needles);

  // Instanced curved grass blades, with wind confined to their tips.
  const blade = new THREE.BufferGeometry();
  blade.setAttribute("position",new THREE.Float32BufferAttribute([-.04,0,0,.04,0,0,-.024,.35,.025,.024,.35,.025,0,.68,.13],3));
  blade.setAttribute("color",new THREE.Float32BufferAttribute([.35,.42,.2,.35,.42,.2,.72,.8,.46,.72,.8,.46,1,1,.72],3));
  blade.setIndex([0,1,2,1,3,2,2,3,4]); blade.computeVertexNormals();
  const grass = material({ color: map==="desert"?"#bda66d":map==="snow"?"#c2cbb4":"#87964e", vertexColors:true,side:THREE.DoubleSide,roughness:1 });
  const wind = {value:0};
  grass.onBeforeCompile=(shader)=>{
    shader.uniforms.forestTime=wind;
    shader.vertexShader="uniform float forestTime;\n"+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n transformed.x += sin(forestTime * 1.5 + instanceMatrix[3].x * .7 + instanceMatrix[3].z) * .08 * position.y * position.y;");
  };
  const tuftParts=[];
  for(let b=0;b<9;b++) {
    const part=blade.clone();
    part.applyMatrix4(matrix((random(b+91)-.5)*.3,0,(random(b+15)-.5)*.3,
      .7+random(b+33)*.5,.35+random(b+75)*.65,1,0,random(b+2)*6.28));
    tuftParts.push(part);
  }
  const tuft=mergeGeometries(tuftParts); tuftParts.forEach(g=>g.dispose());
  const density=map==="snow"||map==="desert"?2200:mobile?14000:36000;
  // Spatial tiles let Three.js cull vegetation behind the camera.
  for(let tx=-90;tx<90;tx+=30) for(let tz=-90;tz<90;tz+=30) {
    const blades=[];
    for(let i=0;i<density/36;i++) {
      const seed=(tx+100)*391+(tz+100)*733+i*3;
      const x=tx+random(seed)*30,z=tz+random(seed+1)*30;
      if(Math.abs(x)<6.6||Math.abs(z-1)<4||blocked(x,z)) continue;
      const size=.5+random(seed+2)*.8;
      blades.push(matrix(x,.02,z,size,size, size,0,random(seed+3)*6.28));
    }
    if(blades.length) instances(tuft.clone(),grass,blades,false);
  }
  blade.dispose(); tuft.dispose();
  return { ground,wall,stone,road,
    update(time) { wind.value=time; },
    dispose() { disposed=true; scene.environment=null; environment?.dispose(); textures.forEach(t=>t.dispose()); materials.forEach(m=>m.dispose()); geometries.forEach(g=>g.dispose()); },
  };
}
