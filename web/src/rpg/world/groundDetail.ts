import * as THREE from 'three';
import { spellNoise } from './spellImpact';

/** One soft footprint per actor, including on devices without shadow maps. */
export function actorShadows() {
  const material = new THREE.ShaderMaterial({
    vertexShader: `varying vec2 p;
      void main(){
        p=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `varying vec2 p;
      void main(){
        vec2 q=p+vec2(.16,-.15);
        float contact=exp(-dot(q,q)*13.);
        float penumbra=exp(-dot(p,p)*4.);
        gl_FragColor=vec4(.006,.009,.016,.47*contact+.52*penumbra);
      }`,
    transparent: true, depthWrite: false, toneMapped: false,
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, 11);
  mesh.name = 'Actor contact shadows';
  mesh.frustumCulled = false;
  mesh.renderOrder = -2;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const matrix = new THREE.Matrix4();
  function place(at: THREE.Vector3, size: number) {
    matrix.makeScale(size, 1, size).setPosition(at.x + size * .08, -.009, at.z + size * .075);
    mesh.setMatrixAt(mesh.count++, matrix);
  }
  return {
    mesh,
    update(hero: THREE.Object3D, enemies: readonly {root: THREE.Object3D; height: number}[]) {
      mesh.count = 0;
      if (hero.visible) place(hero.position, 2.15);
      for (const {root, height} of enemies) {
        if (!root.visible || mesh.count === mesh.instanceMatrix.count) continue;
        const size = height * 1.12 * root.scale.x * (1 - (root.userData.electricDissolve ?? 0));
        if (size > .05) place(root.position, size);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Local coordinates keep the engraved border and compass centred in each hall. */
export function markPaving(floor: THREE.PlaneGeometry, width: number, depth: number, hall: boolean) {
  const points = floor.getAttribute('position'), room = new THREE.BufferAttribute(new Float32Array(points.count * 4), 4);
  for (let i = 0; i < points.count; i++) {
    room.setXYZW(i, points.getX(i), points.getZ(i), hall ? width / 2 : 0, depth / 2);
  }
  floor.setAttribute('room', room);
}

export function engravePaving(material: THREE.MeshStandardMaterial) {
  const inlay = { value: new THREE.Color() }, facets = { value: 8 };
  material.onBeforeCompile = shader => {
    shader.uniforms.inlay = inlay;
    shader.uniforms.facets = facets;
    shader.vertexShader = 'attribute vec4 room; varying vec4 vRoom;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRoom=room;');
    shader.fragmentShader = `
      varying vec4 vRoom;
      uniform vec3 inlay;
      uniform float facets;
      ${spellNoise}
      float groove(float d,float w){
        float aa=max(.006,fwidth(d)*.55);
        return 1.-smoothstep(w-aa,w+aa,abs(d));
      }
    ` + shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      vec2 p=vRoom.xy, margin=vRoom.zw-abs(p);
      float edge=min(margin.x,margin.y);
      float grain=clouds(vMapUv*4.8);
      float wet=smoothstep(.54,.82,grain);
      roughnessFactor=mix(roughnessFactor,.36,wet);
      diffuseColor.rgb*=1.-wet*.12;
      if(vRoom.z>0.){
        float radius=min(4.9,min(vRoom.z,vRoom.w)*.68);
        float r=length(p);
        float a=atan(p.y,p.x+.00001);
        float sector=6.2831853/facets;
        float angle=mod(a+.5*sector,sector)-.5*sector;
        vec2 local=vec2(cos(angle),abs(sin(angle)))*r;
        float ring=groove(r-radius,.043)+groove(r-radius+.17,.024);
        float star=groove(local.y+.32*abs(local.x-radius*.55)-radius*.117,.035);
        float marks=groove(r-radius+.36,.085)*smoothstep(.78,.98,cos(a*facets*6.));
        float band=groove(edge-.95,.046)+groove(edge-1.13,.024);
        float metal=clamp(ring+star+marks+band,0.,1.)*smoothstep(.24,.64,grain)*(.52+.48*noise(vMapUv*59.));
        float cut=max(groove(r-radius+.085,.18),groove(edge-1.04,.18));
        diffuseColor.rgb*=mix(.48,1.,smoothstep(.05,1.5,edge))*(1.-.56*cut);
        diffuseColor.rgb=mix(diffuseColor.rgb,inlay*(.32+grain),metal);
        roughnessFactor=mix(roughnessFactor,.35,metal);
      }`);
  };
  return (region: string) => {
    const ice = region === 'frostvault', storm = region === 'stormspire';
    facets.value = ice ? 6 : storm ? 4 : 8;
    inlay.value.setHex(ice ? 0x81c8d7 : storm ? 0xb39cde : 0xc3934d);
  };
}

/** The trail and the ground move independently. Sample light in world space. */
export function trailLight(material: THREE.MeshStandardMaterial, canopy: boolean, coast: boolean) {
  material.customProgramCacheKey = () => `trail-${canopy}-${coast}`;
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 vTrail;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vTrail=(modelMatrix*vec4(transformed,1.)).xz;`);
    shader.fragmentShader = `varying vec2 vTrail;
      ${spellNoise}
    ` + shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float n=clouds(vTrail*.26);
      ${canopy ? `
        float sun=smoothstep(.36,.68,n+.22*(noise(vTrail*3.1)-.5));
        diffuseColor.rgb*=mix(vec3(.36,.53,.65),vec3(1.68,1.61,1.35),sun);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.53,1.28,.65),smoothstep(.53,.78,clouds(vTrail*.65+31.)));`
      : coast ? `
        float tide=smoothstep(.53,.69,n+.06*noise(vTrail*3.));
        diffuseColor.rgb=mix(diffuseColor.rgb*vec3(1.75,2.06,2.44),vec3(.044,.17,.19)+diffuseColor.rgb*.4,tide);
        roughnessFactor=mix(roughnessFactor,.18,tide);`
      : `
        diffuseColor.rgb*=mix(vec3(.51,.6,.71),vec3(1.66,1.4,1.16),smoothstep(.29,.68,n));`}
    `);
  };
}
