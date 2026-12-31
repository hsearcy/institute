import * as THREE from "three";
import type { Level } from "./Graphics";

// Two GPU draws, no light sources, textures, physics or per-particle updates.
// World-anchored cells wrap outside their fade radius as the explorer travels.
export function atmosphere(parent: THREE.Group, rng: () => number) {
  const uniforms = {
    anchor: { value: new THREE.Vector3() }, tint: { value: new THREE.Color() },
    clock: { value: 0 }, night: { value: 0 }, strength: { value: 0 },
    coast: { value: 0 }, slope: { value: 0 },
  };
  const specks = new THREE.BufferGeometry();
  const seeds = Float32Array.from({ length: 220 * 3 }, rng);
  specks.setAttribute("position", new THREE.BufferAttribute(seeds, 3));
  const pollen = new THREE.Points(specks, new THREE.ShaderMaterial({
    uniforms, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform vec3 anchor;
      uniform float clock, coast, night;
      varying float light;
      void main() {
        float phase = 84. * position.z;
        vec2 drift = vec2(clock * (.17 + coast * .36), sin(clock*.65 + phase)*.4);
        vec2 p = mod(position.xy*32. + drift - anchor.xz, 32.) - 16.;
        float h = .55 + position.z*3.3 + .38*sin(clock*.77 + phase);
        vec4 v = viewMatrix * vec4(anchor + vec3(p.x,h,p.y), 1.);
        float blink = .56 + .44 * sin(phase + clock*(1.1+position.x));
        light = (1.-smoothstep(10.,15.,length(p))) * smoothstep(1.8,5.,-v.z)
          * blink * (.62 + night*.48);
        gl_Position = projectionMatrix*v;
        gl_PointSize = clamp((62.+position.x*86.)/max(1.,-v.z), 2., 23.);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying float light;
      void main() {
        vec2 p = gl_PointCoord-.5;
        float d = dot(p,p);
        float core = 1.-smoothstep(.002,.019,d);
        gl_FragColor = vec4(tint*(core*1.65+.34*max(0.,1.-d*4.)),light);
      }`,
  }));
  pollen.frustumCulled = false;
  pollen.name = "Tide sparks and meadow lights";
  const veils = new THREE.InstancedMesh(new THREE.PlaneGeometry(), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform vec3 anchor;
      uniform float clock, slope;
      varying vec2 v;
      varying float fade;
      void main() {
        vec3 seed = instanceMatrix[3].xyz;
        vec2 p = mod(seed.xz - anchor.xz + vec2(.19*clock,0.), 50.) - 25.;
        vec4 center = viewMatrix * vec4(anchor + vec3(p.x, .14, p.y), 1.);
        fade = (1.-smoothstep(16.,24.,length(p))) * smoothstep(4.,11.,-center.z);
        fade *= .78 + .22*sin(clock*.47+seed.y*25.);
        v = uv;
        // Low ribbons of haze alternate with slanted shafts of sunlight.
        if(seed.y < .35) {
          center.xy += position.xy * vec2(14.,1.85);
        } else {
          center.y += uv.y*14.-1.;
          center.x += position.x*(1.2+seed.y*2.6) + uv.y*6.*slope;
        }
        gl_Position = projectionMatrix*center;
      }`,
    fragmentShader: `
      uniform float strength;
      varying vec2 v;
      varying float fade;
      void main() {
        float edge = 1.-smoothstep(.01,.5,abs(v.x-.5));
        float alpha = edge*smoothstep(.0,.26,v.y)*(1.-smoothstep(.45,1.,v.y));
        gl_FragColor = vec4(1.,.81,.52,alpha*fade*strength);
      }`,
  }), 44);
  const m = new THREE.Matrix4();
  for (let i = 0; i < veils.count; i++) veils.setMatrixAt(i, m.makeTranslation(rng()*50, rng(), rng()*50));
  veils.name = "Sun breaks";
  veils.frustumCulled = false;
  parent.add(pollen, veils);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  return (camera: THREE.Camera, focus: THREE.Vector3, level: Level, coast: boolean,
          elapsed: number, night: number, sunset: number, sun: THREE.Vector3) => {
    uniforms.anchor.value.copy(focus);
    uniforms.clock.value = reduced.matches ? 0 : elapsed;
    uniforms.coast.value = +coast;
    uniforms.night.value = night;
    uniforms.slope.value = sun.x * camera.matrixWorld.elements[0] + sun.z * camera.matrixWorld.elements[2];
    const ruins = !coast && focus.x > 142 && focus.z < -34;
    const cave = coast && focus.x >= 36 && focus.z >= 16;
    uniforms.tint.value.setHex(cave || ruins ? 0x8deaff : coast ? 0xbafffb : 0xffcb53);
    // Keep additive sun-haze veils subtle on bright coastal sand so beach silhouettes stay crisp
    uniforms.strength.value = cave
      ? 0
      : (coast ? .017 + .044 * sunset : .043 + .104 * sunset) * (1 - night);
    specks.setDrawRange(0, { low: 72, balanced: 130, high: 220 }[level]);
    veils.count = { low: 16, balanced: 30, high: 44 }[level];
    veils.visible = uniforms.strength.value > .005;
  };
}
