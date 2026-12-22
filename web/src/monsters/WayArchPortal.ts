import * as THREE from "three";

// Linear colors for the space behind the mist, the cloud banks and their lit edges.
const palettes = {
  silver: [0x171444, 0x7762c6, 0xb9deff],
  veil: [0x1c184c, 0x1b7d97, 0x94ffec],
  amber: [0x8f4223, 0xe28d2b, 0xffecad],
  portal: [0x060c31, 0x044469, 0x1deddc],
};

export function wayArchMaterial(kind: keyof typeof palettes, time: THREE.IUniform<number>) {
  const [sky, mist, light] = palettes[kind].map(c => new THREE.Color(c));
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    forceSinglePass: true,
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      time,
      opening: { value: 0 },
      portal: { value: +(kind === "portal") },
      twist: { value: { silver: 0, amber: -.38, veil: .94, portal: 2.7 }[kind] },
      sky: { value: sky },
      mist: { value: mist },
      light: { value: light },
    },
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 p;
      varying vec3 ray;
      void main() {
        mat4 world = modelMatrix * instanceMatrix;
        vec3 pos = (world * vec4(position, 1.)).xyz;
        vec3 view = pos - cameraPosition;
        ray = vec3(dot(view, normalize(world[0].xyz)), dot(view, normalize(world[1].xyz)),
                   dot(view, normalize(world[2].xyz)));
        p = (uv - .5) * vec2(2.16, 3.16);
        vec4 mvPosition = viewMatrix * vec4(pos, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 p;
      varying vec3 ray;
      uniform vec3 sky, mist, light;
      uniform float time, opening, portal, twist;

      float hash(vec2 p) {
        vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
                   mix(hash(i+vec2(0,1)), hash(i+1.), f.x), f.y);
      }
      mat2 turn(float a) {
        float c = cos(a), s = sin(a);
        return mat2(c,s,-s,c);
      }
      float clouds(vec2 p) {
        mat2 stepUV = mat2(1.6,1.3,-1.3,1.6);
        float f = .52 * noise(p);
        p = stepUV*p + 13.;
        f += .27 * noise(p);
        p = stepUV*p + 19.;
        return f + .14 * noise(p) + .07 * noise(stepUV*p);
      }
      float stars(vec2 u, float size) {
        vec2 id = floor(u);
        float seed = hash(id);
        vec2 d = abs(fract(u) - .5 + .56*(vec2(hash(id+5.), hash(id-9.))-.5));
        float twinkle = .7 + .3*sin(seed*73.+time*1.7);
        size *= .48 + .56*seed;
        float r = length(d) / size;
        float glint = (d.x + .69*d.y + 65.*d.x*d.y)/size;
        return (1.-smoothstep(.06,.22,length(d))) * twinkle * smoothstep(.32,.96,seed) *
          (3.*exp(-23.*glint) + .22*exp(-27.*r));
      }
      float compass(vec2 u, float radius) {
        float r = length(u);
        float a = (r > 1e-5 ? atan(u.y, u.x) : 0.0) + .072*time;
        float arc = abs(sin(4.*a));
        float ring = abs(r-radius);
        float aa = max(.002, fwidth(r));
        float tick = abs(sin(32.*a));
        float diamond = abs(ring + .12*arc - .037);
        vec2 axis = abs(u);
        float pole = axis.x + .68*axis.y + 56.*axis.x*axis.y;
        float beacon = 1.8*exp(-13.*pole) + .24*exp(-9.*r);
        return (1.-portal)*beacon + (.23+.5*portal) * (
          (1.-smoothstep(.001,.001+aa,ring)) * smoothstep(.28,.44,arc)
          + .55*(1.-smoothstep(.001,.001+aa,abs(ring-.041))) * smoothstep(.7,.85,arc)
          + (1.-smoothstep(.002,.002+aa,diamond))
          + .52*(1.-smoothstep(.06,.06+aa*40.,tick))* (1.-smoothstep(.012,.024,ring)));
      }
      void main() {
        // The rim stays on the stone. Deeper layers move farther with the view.
        vec2 drift = (length(ray) > 1e-5 ? normalize(ray) : vec3(0.0, 0.0, 1.0)).xy;
        vec2 deep = p + drift*.46;
        vec2 nearUV = p + drift*.095;
        float wall = 1. - length(vec2(p.x, max(0.,p.y-.43)));
        float floorY = p.y + 1.58;
        float t = time*.07;
        vec2 flow = turn(twist*(length(nearUV)-t*.63)) * nearUV;
        vec2 warp = vec2(noise(flow*1.75-t), noise(flow*1.95+t+25.))-.5;
        vec2 curl = flow*2.65 + warp*1.6 - vec2(.4*t,t);
        float cloud = clouds(curl + .32*noise(curl*2.2));
        float depth = clouds(deep*1.68 + warp*.75 + vec2(t,.2*t));
        float wisp = noise(curl*9. + 4.*cloud);
        cloud += .085*(wisp-.5);
        float bank = cloud + .38*(depth-.5) + .09*smoothstep(.5,1.5,length(p));
        bank -= .105*(1.-smoothstep(.15,.85,length(deep)));
        float ridge = smoothstep(.55,.88,bank);
        vec3 c = mix(sky, mist, smoothstep(.28,.75,bank));
        c = mix(c, light, ridge*ridge*.79);
        c += mist * .21 * smoothstep(.34,.82,depth);
        c += light * .1 * smoothstep(.52,.72,bank) * wisp;

        vec3 gold = vec3(2.1,1.04,.19);
        vec3 pearl = mix(light+vec3(.55),gold,portal);
        float dust = stars(deep*9. - vec2(t*.13,t*.32),.78);
        dust += stars((p+drift*.12)*3.45 - vec2(0.,t*1.65),1.34);
        dust *= .55 + .45*depth;
        c += pearl * (dust + compass(p+drift*.23,mix(.56,.82,portal))*(1.-.72*ridge));

        float edge = wall + .11*(cloud-.5);
        float glow = exp(-6.*abs(edge));
        c += light * (glow*(.38+.38*ridge) + .88*exp(-30.*abs(edge-.04)));
        float alpha = 1.;
        if (portal > .5) {
          float swirl = length(p*vec2(1.,.76)) + .14*(cloud-.5);
          float stream = exp(-15.*abs(swirl-.89));
          float ribbon = exp(-74.*abs(swirl-.94+.13*(depth-.5)));
          c += light * (stream*.55 + .14*ridge) + gold * (ribbon + glow*.22);
          alpha = 1. - .075*(1.-smoothstep(.12,.8,swirl))*smoothstep(-.21,.08,-p.y);
        } else if (opening > 0.) {
          float seam = abs(p.x) + .12 - 1.36*opening + sin(opening*3.14159)*(.72*(cloud-.5)+.1*p.y);
          alpha = smoothstep(-.12,.12,seam);
          c += mix(vec3(.25,2.,2.),gold,smoothstep(-.03,.08,seam))*exp(-12.*abs(seam));
        }

        c += light * (1.-smoothstep(0.,.55,floorY)) * (.32+.46*ridge);
        alpha *= smoothstep(-.08,.025,edge) * smoothstep(0.,.17+.28*cloud,floorY);
        gl_FragColor = vec4(c,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
