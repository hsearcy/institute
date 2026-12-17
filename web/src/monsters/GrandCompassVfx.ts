import * as THREE from "three";
import {
  BADGES, BADGE_ORDER, getPendingCompassBadges, isCompassBadgeActivated, type BadgeId,
} from "@institute/shared";
import type { WildreachStoryVisualState } from "./WildreachWorld";

const { sin, cos, PI } = Math;
const { smoothstep } = THREE.MathUtils;
const orbit = 4.35;

export function compassOffset(id: BadgeId) {
  const a = BADGE_ORDER.indexOf(id) * 2 * PI / BADGE_ORDER.length;
  return new THREE.Vector3(sin(a) * orbit, 0, -cos(a) * orbit);
}

// One draw for the entire growth. UVs run across each cut and up its own spire.
function crystalCluster() {
  const positions: number[] = [], uv: number[] = [];
  function grow(angle: number, height: number, width: number, lean: number) {
    const root = lean ? .16 : 0;
    function vertex(i: number, h: number, radius: number, u: number) {
      const a = angle + i * PI / 3 + .24;
      const offset = root + lean * h;
      positions.push(offset * sin(angle) + radius * sin(a), height * h,
        offset * cos(angle) + radius * cos(a));
      uv.push(u, h);
    }
    for (let i = 0; i < 6; i++) {
      const j = i + 1;
      const a = .73 + .065 * sin(i * 2 * PI / 3);
      const b = .73 + .065 * sin(j * 2 * PI / 3);
      const foot = lean ? .07 : .14;
      vertex(i, -.02, foot, 0); vertex(j, -.02, foot, 1); vertex(i, a, width, 0);
      vertex(j, -.02, foot, 1); vertex(j, b, width, 1); vertex(i, a, width, 0);
      vertex(i, a, width, 0); vertex(j, b, width, 1); vertex(0, 1, 0, .5);
    }
  }
  grow(.06, 1.9, .32, 0);
  grow(1.18, 1.03, .159, .39);
  grow(2.88, 1.24, .152, .31);
  grow(4.7, .85, .142, .43);
  grow(5.97, .57, .114, .24);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

const crystal = `
  vec3 n = normalize(facet);
  vec3 view = normalize(eye);
  float rim = pow(max(0.,1.-abs(dot(n,view))), 3.);
  float sun = .5+.5*dot(n,normalize(vec3(-.6,.78,.3)));
  float cut = min(p.x,1.-p.x);
  float ridge = 1.-smoothstep(.0,.014+fwidth(cut),cut);
  float vein = p.y + .23*p.x + .075*dot(view,n);
  float strata = .5+.5*sin(36.*vein+2.*sin(7.*p.x+12.*p.y));
  float heart = exp(-5.*abs(vein-.61)) * (.8+.2*sin(time*2.6));
  vec3 deep = tint*vec3(.018,.045,.16)+vec3(.001,.005,.025);
  float prism = smoothstep(.025,.03,abs(p.x-.5+.32*sin(vein*4.))-.34*vein);
  float light = pow(sun,3.)*(.25+.55*p.y) + .09*strata*heart;
  vec3 c = mix(deep,tint,light*(.25+prism));
  c += tint*(.14*heart+.24*flare+.41*smoothstep(.72,.73,vein));
  c += vec3(.004,.05,.072)*prism;
  vec3 pearl = tint + vec3(.43,.53,.31);
  c += pearl*(rim+.46*ridge+.56*pow(sun,18.)+.22*pow(heart,4.));
  float incision = abs(vein-.68+.28*p.x);
  c += pearl*.36*exp(-250.*incision)*strata;
  float alpha = .979+.021*rim;
`;

const filament = `
  float y = p.y;
  float face = clamp(dot(normalize(eye),normalize(facet)),0.,1.);
  float d = sqrt(max(0.,1.-face*face));
  float drift = sin(19.*y-time*2.+6.283*p.x);
  float silk = pow(.5+.5*cos(31.416*p.x+drift*1.5-15.*y+time*1.7),6.);
  float fade = smoothstep(0.,.12,y)*(1.-smoothstep(.28,1.,y));
  float alpha = fade*face*face*(.075+.48*silk+1.14*exp(-9.*d))*(.46+flare);
  vec3 c = tint*1.45+vec3(.1,.12,.08)+flare*.26;
`;

// The eight bearings, paired arcs and lozenge keys repeat the Way Arch engraving.
const dial = `
  vec2 q = p*2.-1.;
  float r = length(q);
  float a = atan(q.y,q.x);
  float arc = abs(sin(4.*a));
  float ring = abs(r-.78);
  float aa = max(.002,fwidth(r));
  float diamond = abs(ring+.14*arc-.054);
  float ticks = abs(sin(24.*a));
  float ink = (1.-smoothstep(.006,.006+aa,ring))*smoothstep(.24,.46,arc)
    + .63*(1.-smoothstep(.002,.002+aa,abs(r-.84)))*smoothstep(.5,.7,arc)
    + (1.-smoothstep(.005,.005+aa,diamond))
    + .67*(1.-smoothstep(.08,.08+aa*24.,ticks))*(1.-smoothstep(.02,.045,ring));
  float ray = r*(1.+2.65*arc)+.16*abs(sin(2.*a));
  float star = (1.-smoothstep(.62,.65,ray))*sigil;
  float edge = abs(ray-.63);
  float aura = .48*exp(-17.*ring)+.42*sigil*exp(-4.*r);
  vec3 brass = vec3(1.95,.78,.065);
  vec3 c = mix(brass,tint,.19+.81*arc);
  c += vec3(.76,.74,.37)*(1.-smoothstep(.02,.07,ring+.18*arc));
  c = mix(c,brass*(.7+.5*sign(sin(8.*a)))+vec3(.2,.16,.03),star);
  c += vec3(.64,.62,.42)*sigil*exp(-20.*edge);
  float line = max(ink,star);
  float shade = max(1.-smoothstep(.009,.04+aa,ring),1.-smoothstep(.007,.028+aa,diamond));
  shade = max(shade,sigil*(1.-smoothstep(.04,.16,edge)));
  float glint = pow(.5+.5*cos(3.*a-time*2.),8.);
  c *= .72+glint*.69+flare;
  float alpha = (line+aura)*strength*(.93+.07*sin(2.6*time)+flare);
  if (inlay) {
    c = mix(vec3(.092,.034,.009),c,smoothstep(.03,.58,line)) + aura*.26*tint;
    alpha = strength*(max(line,shade*.86)+.16*sigil*exp(-3.*r));
  }
`;

const brassDial = "const bool inlay = true;" + dial;
const lightDial = "const bool inlay = false;" + dial;

// A colored leading edge stays visible on the sunlit limestone.
const pulseDial = lightDial + `
  float crest = exp(-48.*abs(r-.82));
  c = mix(vec3(.018,1.38,.98),brass*1.35,smoothstep(.05,.1,ring+.09*arc));
  c += vec3(.51,.69,.4)*crest;
  alpha = strength*(.92*ink+.6*crest+.6*aura);
`;

const tether = `
  float x = abs(p.x-.5);
  float front = smoothstep(0.,.48,age);
  float back = 1.-smoothstep(1.,1.75,age);
  float lead = exp(-13.*abs(p.y-front))*(1.-smoothstep(.43,.66,age));
  float echo = exp(-14.*abs(p.y-back))*smoothstep(.96,1.13,age)*(1.-smoothstep(1.7,1.89,age));
  float bolt = lead+echo;
  float channel = exp(-20.*x)+.39*exp(-8.*x)+.42*exp(-78.*abs(x-.15));
  float alpha = smoothstep(0.,.065,p.y)*(channel+bolt*exp(-6.*x))*(1.-smoothstep(front,front+.065,p.y));
  vec3 c = tint*(2.45+.48*sin(time*2.-p.y*18.))+vec3(.04,.16,.1)+bolt*vec3(2.,1.25,.38);
`;

export function createGrandCompassVfx(root: THREE.Group, rng: () => number) {
  const time = { value: 0 };
  const materials = new Set<THREE.ShaderMaterial>();
  const cluster = crystalCluster();
  const plane = new THREE.PlaneGeometry(2, 2);
  const column = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, .5, 0);
  const gold = new THREE.Color(1.9, .91, .14);
  const mint = new THREE.Color(.17, 1.42, 1.07);
  const seeds = new THREE.BufferGeometry();
  const coords = Float32Array.from({ length: 3 * 72 }, rng);
  seeds.setAttribute("position", new THREE.BufferAttribute(coords, 3));
  seeds.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 0), 4);

  function mesh(parent: THREE.Group, geometry: THREE.BufferGeometry, body: string,
                tint: THREE.Color, age = { value: 2 }, flare = { value: 0 }) {
    const solid = geometry === cluster;
    const additive = body === lightDial || body === filament;
    const material = new THREE.ShaderMaterial({
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        time, age, flare, tint: { value: tint }, strength: { value: 1 }, sigil: { value: 0 },
      },
      fog: true, transparent: true, depthWrite: solid,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      side: geometry === plane ? THREE.DoubleSide : THREE.FrontSide,
      forceSinglePass: true,
      vertexShader: `
        #include <fog_pars_vertex>
        varying vec2 p;
        varying vec3 eye, facet;
        void main() {
          p = uv;
          vec4 mvPosition = modelViewMatrix*vec4(position,1.);
          eye = -mvPosition.xyz;
          facet = normalMatrix*normal;
          gl_Position = projectionMatrix*mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        #include <fog_pars_fragment>
        varying vec2 p;
        varying vec3 eye, facet;
        uniform float time, age, flare, strength, sigil;
        uniform vec3 tint;
        void main() {
          ${body}
          gl_FragColor = vec4(c,clamp(alpha,0.,1.));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          ${!additive ? "#include <fog_fragment>" : `
            #ifdef FOG_EXP2
              gl_FragColor.a *= exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
            #endif`}
        }`,
    });
    materials.add(material);
    const obj = new THREE.Mesh(geometry, material);
    obj.renderOrder = solid ? 1 : 2;
    parent.add(obj);
    return obj;
  }

  function motes(parent: THREE.Group, tint: THREE.Color, age = { value: 2 }) {
    const material = new THREE.ShaderMaterial({
      uniforms: { time, age, tint: { value: tint } },
      depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float time, age;
        varying float light;
        void main() {
          float burst = step(28.,float(gl_VertexID));
          float life = mix(fract(position.x+time*(.15+.12*position.y)),
            clamp((age-.36)*(.82+.32*position.x),0.,1.),burst);
          float a = position.z*27.+life*(2.+burst*3.);
          float radius = .32+.5*position.y+burst*life*3.1;
          vec3 pos = vec3(cos(a)*radius, life*(2.4+2.*position.x), sin(a)*radius);
          vec4 v = modelViewMatrix*vec4(pos,1.);
          gl_Position = projectionMatrix*v;
          gl_PointSize = clamp((157.+position.y*187.+burst*218.)/max(.5,-v.z),2.,58.);
          light = sin(life*3.14159)*(.72+.28*cos(time*4.+a))*(1.-smoothstep(26.,55.,-v.z));
        }`,
      fragmentShader: `
        varying float light;
        uniform vec3 tint;
        void main() {
          vec2 d = abs(gl_PointCoord-.5);
          float star = exp(-8.*(d.x+.7*d.y+48.*d.x*d.y));
          gl_FragColor = vec4((tint+vec3(1.35,1.08,.43))*(star*2.5+.25*exp(-9.*length(d))),light);
        }`,
    });
    materials.add(material);
    const stars = new THREE.Points(seeds, material);
    stars.renderOrder = 3;
    parent.add(stars);
    return stars;
  }

  const aura = mesh(root, plane, lightDial, mint);
  aura.rotation.x = -PI / 2;
  aura.position.y = .198;
  aura.scale.setScalar(1.9);
  aura.material.uniforms.sigil.value = 1;
  const wave = mesh(root, plane, pulseDial, mint);
  wave.rotation.x = -PI / 2;
  wave.position.y = .21;
  const pending = new THREE.Group();
  root.add(pending);
  const sigil = mesh(pending, plane, brassDial, gold);
  sigil.material.uniforms.sigil.value = 1;
  sigil.scale.setScalar(.91);
  // Keep the floating compass legible from every approach to the plaza.
  sigil.onBeforeRender = (_, __, camera) => {
    sigil.quaternion.copy(camera.quaternion);
    sigil.rotateZ(.11*sin(time.value));
    sigil.updateMatrixWorld();
  };
  const beckon = mesh(pending, plane, lightDial, gold);
  beckon.scale.setScalar(1.21);
  beckon.rotation.x = -PI / 2;
  beckon.position.y = -.52;
  motes(pending, gold);

  const sockets = BADGE_ORDER.map(id => {
    const pos = compassOffset(id);
    const socket = new THREE.Group();
    root.add(socket);
    socket.position.copy(pos);
    socket.position.y = .902;
    const halo = mesh(socket, plane, brassDial, gold);
    halo.rotation.x = -PI / 2;
    halo.scale.setScalar(.72);
    const wisp = mesh(socket, column, filament, gold);
    wisp.scale.set(.45, 1.46, .45);
    motes(socket, gold).scale.setScalar(.66);
    const relic = new THREE.Group();
    relic.name = id;
    root.add(relic);
    relic.position.copy(pos);
    relic.position.y = .901;
    const tint = new THREE.Color(BADGES[id].accentHex);
    const age = { value: 2 }, flare = { value: 0 };
    const path = mesh(root, plane, tether, tint, age);
    path.position.copy(pos).multiplyScalar(.5);
    path.position.y = .187;
    path.rotation.set(-PI / 2, 0, Math.atan2(pos.x, -pos.z));
    path.scale.set(.32, orbit / 2, 1);
    mesh(relic, cluster, crystal, tint, age, flare);
    const beam = mesh(relic, column, filament, tint, age, flare);
    beam.position.y = .74;
    const outer = mesh(relic, plane, brassDial, gold, age, flare);
    const inner = mesh(relic, plane, brassDial, tint, age, flare);
    motes(relic, tint, age);
    return { id, socket, halo, wisp, relic, path, beam, outer, inner, age, flare, lit: false };
  });

  let active: BadgeId | null = null;
  let elapsed = 2;
  let litCount = 0;
  function update(dt: number, t: number) {
    time.value = t;
    elapsed = Math.min(2, elapsed + dt);
    if (elapsed >= 2) active = null;
    const echo = smoothstep(elapsed, 1.37, 1.74) * (1 - smoothstep(elapsed, 1.74, 2));
    wave.visible = elapsed < 1.02;
    wave.scale.setScalar(.1 + 5.45 * (1 - (1 - Math.min(1, elapsed)) ** 2));
    wave.material.uniforms.strength.value = 1.12 * (1 - smoothstep(elapsed, .56, 1.02));
    aura.visible = litCount > 0;
    aura.material.uniforms.strength.value = (.16 + .055*litCount) *
      (litCount === 1 ? smoothstep(elapsed, 1.15, 1.72) : 1) + echo;
    pending.position.y = 1.39 + .08*sin(t*2.3);
    beckon.rotation.z = t*.37;
    for (const s of sockets) {
      if (s.socket.visible) {
        s.halo.rotation.z = -.32*t;
        s.halo.position.y = .2 + .045*sin(t*3);
        s.wisp.material.uniforms.flare.value = .4 + .24*sin(t*3);
      }
      s.path.visible = s.lit;
      const age = s.age.value = s.id === active ? elapsed : 2;
      s.relic.visible = s.lit && age > .35;
      if (!s.relic.visible) continue;
      const rise = 1 - (1 - smoothstep(age, .35, 1.25)) ** 2;
      const flare = s.flare.value = smoothstep(age, .36, .76) * (1 - smoothstep(age, .83, 1.72));
      s.relic.scale.setScalar(rise);
      s.beam.scale.set(.41+.27*flare, 4.1+7*flare, .41+.27*flare);
      const spin = t*.46 + s.path.rotation.z + 4.2 * smoothstep(age, .35, 1.32);
      s.outer.position.y = .97 + .055*sin(t*1.6);
      s.inner.position.y = 1.03 - .06*sin(t*1.6);
      s.outer.rotation.set(-1.19, spin, spin, "YXZ");
      s.inner.rotation.set(-2.24, .42 - spin, -spin, "YXZ");
      s.outer.scale.setScalar(1.02+.52*flare);
      s.inner.scale.setScalar(.84+.35*flare);
    }
  }
  return {
    update,
    setStory(p: WildreachStoryVisualState) {
      const waiting = getPendingCompassBadges(p);
      pending.visible = waiting.length > 0;
      litCount = 0;
      for (const s of sockets) {
        s.socket.visible = waiting.includes(s.id);
        s.lit = isCompassBadgeActivated(s.id, p);
        if (s.lit) litCount++;
      }
      update(0, time.value);
    },
    trigger(id: BadgeId) {
      active = id;
      elapsed = 0;
      update(0, time.value);
    },
    dispose() {
      // The zone releases mesh geometries. Points use a separate seed buffer.
      for (const material of materials) material.dispose();
      seeds.dispose();
    },
  };
}
