import * as THREE from 'three';
import { spellNoise } from './spellImpact';

// Advect two noise fields at different speeds so the edge rolls over the core.
const plasma = `
  ${spellNoise}
  vec3 plume(float x, float y, float time, vec3 tint) {
    vec2 q=vec2(x*3.8-time*6.,y*4.);
    float curl=clouds(q*.73+vec2(2.,time*1.7))-.5;
    float gas=clouds(q*vec2(1.4,2.5)+curl*2.);
    float d=abs(y+curl*.34);
    float body=1.-smoothstep(.08,.39,d+.27*(.5-gas));
    float core=exp(-d*d*85.)*(.53+gas);
    float strands=abs(d-.31-.23*curl-.08*sin(x*12.-time*14.));
    float filament=exp(-strands*62.)*smoothstep(.29,.61,gas);
    float halo=exp(-d*d*4.)*(.26+gas*.42);
    return tint*(halo+body*(.35+gas)+.6*filament)
         +vec3(.9,.98,1.)*(core+.52*filament);
  }`;
export function createIceLanceWake(width = 1) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const material = new THREE.ShaderMaterial({
    uniforms: { opacity: { value: 0 }, distanceFlown: { value: 0 } },
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vUv;uniform float opacity,distanceFlown;
      ${plasma}
      void main(){
        float x=vUv.x, y=vUv.y*2.-1.;
        float tail=smoothstep(0.,.74,x)*(1.-smoothstep(.91,1.,x));
        vec3 light=plume(x,y/(1.12-.74*x),distanceFlown*.17,vec3(.09,.65,1.));
        gl_FragColor=vec4(light,opacity*tail);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material), across = new THREE.Vector3(), midpoint = new THREE.Vector3();
  const points = geometry.getAttribute('position');
  return {
    mesh,
    update(tip: THREE.Vector3, direction: THREE.Vector3, view: THREE.Vector3, opacity: number, travelled: number) {
      across.crossVectors(direction, view).normalize();
      if (across.lengthSq() < .01) across.set(1, 0, 0);
      // Plane X goes from fading tail to its tip, sitting inside the crystal.
      for (let i = 0; i < points.count; i++) {
        const uv = geometry.getAttribute('uv'), t = uv.getX(i);
        midpoint.copy(tip).addScaledVector(direction, -Math.min(5.6, travelled) * (1 - t))
          .addScaledVector(across, (uv.getY(i) - .5) * 1.94 * width);
        points.setXYZ(i, midpoint.x, midpoint.y, midpoint.z);
      }
      points.needsUpdate = true; geometry.computeBoundingSphere(); material.uniforms.opacity.value = opacity;
      material.uniforms.distanceFlown.value = travelled;
    },
  };
}

/** The wide ribbon carries both the inner channel and the outer haze.
 * All body-contact endpoints remain exactly where the server victim is drawn. */
export function arcLanceGeometry(from: THREE.Vector3, to: THREE.Vector3, view: THREE.Vector3, seed: number, primary = true): THREE.BufferGeometry {
  const positions: number[] = [], uv: number[] = [], strengths: number[] = [], indices: number[] = [];
  const direction = to.clone().sub(from).normalize(), side = direction.clone().cross(view).normalize();
  if (side.lengthSq() < .01) side.set(1, 0, 0);
  const span = from.distanceTo(to), segments = Math.max(8, Math.ceil(span * 5));
  const random = (n: number) => Math.sin(seed * 3.71 + n * 61.37);
  const path = (start: THREE.Vector3, end: THREE.Vector3, steps: number, width: number, strength: number, scatter: number) => {
    const base = positions.length / 3;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, center = start.clone().lerp(end, t).addScaledVector(side, Math.sin(t * Math.PI) * random(i + base) * scatter);
      for (const sign of [-1, 1]) {
        const at = center.clone().addScaledVector(side, sign * width * (strength === 1 ? 1 : 1 - t * .8));
        positions.push(at.x, at.y, at.z); uv.push(t, (sign + 1) / 2); strengths.push(strength);
      }
      if (i < steps) { const k = base + i * 2; indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
  };
  path(from, to, segments, primary ? 2.5 : .76, 1, .018);
  for (let fork = 0; fork < 4; fork++) {
    const start = from.clone().lerp(to, .22 + fork * .18);
    const end = start.clone().addScaledVector(direction, .36 + Math.abs(random(fork + 20)) * .5).addScaledVector(side, (fork % 2 ? -1 : 1) * (.18 + Math.abs(random(fork + 40)) * .28));
    path(start, end, 6, .092, .65, .12);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('strength', new THREE.Float32BufferAttribute(strengths, 1)); geometry.setIndex(indices); geometry.computeBoundingSphere();
  return geometry;
}

export function arcLanceMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { progress: { value: 0 } },
    vertexShader: `attribute float strength;varying vec2 vUv;varying float vStrength;void main(){vUv=uv;vStrength=strength;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vUv;varying float vStrength;uniform float progress;
      ${plasma}
      void main(){
        float x=vUv.x, y=vUv.y*2.-1.;
        float fade=1.-smoothstep(.5,1.,progress);
        float width=(.5+.5*fade)*(.33+.68*x+.15*sin(x*3.14159));
        float heat=smoothstep(.32,.7,progress);
        vec3 tint=mix(vec3(.13,.42,1.),vec3(1.,.54,.19),heat);
        vec3 light=plume(x,y/width,progress,tint);
        if(vStrength<1.) light=vec3(.58,.8,1.)*exp(-y*y*8.);
        float taper=1.-smoothstep(.9,1.,x);
        float release=smoothstep(progress*1.75-1.03,progress*1.75-.84,x);
        gl_FragColor=vec4(light,fade*release*taper*vStrength);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false,
  });
}
