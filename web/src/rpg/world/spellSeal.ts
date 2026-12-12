import * as THREE from 'three';
import type { RpgSchoolId } from '@institute/shared';

const schools = {
  ember: { tint: 0xff7018, points: 8 },
  frost: { tint: 0x64eaff, points: 6 },
  storm: { tint: 0x897aff, points: 5 },
};

/** The seal, six streams of energy and a flare at the casting hand share one draw. */
export function spellSeal(school: RpgSchoolId, at: THREE.Vector3) {
  const { tint, points } = schools[school];
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: {
      age: { value: 0 }, tint: { value: new THREE.Color(tint) },
      points: { value: points }, hand: { value: new THREE.Vector3() },
    },
    side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: `
      varying vec2 vUv;
      varying float layer;
      uniform vec3 hand;
      uniform float age, points;
      vec3 stream(float t) {
        float a=layer*1.0472+age*3.4+t*(points*.42);
        float r=(1.-t*t)*(1.62+.12*sin(t*9.+layer));
        return vec3(cos(a)*r,sin(t*3.14159)*(.32+.23*cos(layer*4.)),sin(a)*r)+hand*t;
      }
      void main(){
        vUv=uv;
        layer=float(gl_InstanceID);
        vec4 center;
        if(layer<.5) {
          center=modelViewMatrix*vec4(position.x*4.1,0.,-position.y*4.1,1.);
        } else if(layer<6.5) {
          float t=uv.x;
          center=modelViewMatrix*vec4(stream(t),1.);
          vec2 tangent=(modelViewMatrix*vec4(stream(t+.01)-stream(t-.01),0.)).xy;
          vec2 side=vec2(-tangent.y,tangent.x)/max(.001,length(tangent));
          center.xy+=side*position.y*(.24+.16*t);
        } else {
          center=modelViewMatrix*vec4(hand,1.);
          center.xy+=position.xy*vec2(4.2,2.5);
        }
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader: `
      varying vec2 vUv;
      varying float layer;
      uniform float age, points;
      uniform vec3 tint;
      float line(float d, float width) {
        return 1. - smoothstep(width, width + max(.003, fwidth(d)), abs(d));
      }
      void main() {
        vec2 p = vUv * 2. - 1.;
        float r = length(p);
        if(layer>.5) {
          float fade=smoothstep(0.,.12,age)*(1.-smoothstep(.32,.57,age));
          if(layer<6.5) {
            float head=age*3.8-.16*mod(layer,3.);
            float trail=smoothstep(head-.78,head,vUv.x)*(1.-smoothstep(head,head+.1,vUv.x));
            float d=abs(p.y+.13*sin(vUv.x*27.+layer-age*33.));
            vec3 energy=tint*exp(-d*d*4.)+vec3(.85,.95,1.)*exp(-d*d*80.);
            gl_FragColor=vec4(energy,fade*trail);
          } else {
            float pulse=smoothstep(.08,.31,age)*fade;
            float streak=exp(-abs(p.y)*65.-abs(p.x)*4.);
            float core=exp(-dot(p,p)*95.);
            vec3 light=tint*(exp(-r*r*7.)+streak)+vec3(1.,.95,.84)*(core+streak);
            gl_FragColor=vec4(light,pulse);
          }
          return;
        }
        float a = atan(p.y, p.x) + age * .45;
        float sector = 6.2831853 / points;
        float angle = mod(a, sector) - sector * .5;
        vec2 q = r * vec2(cos(angle), abs(sin(angle)));
        float ring = line(r-.82,.008) + .55*line(r-.68,.006);
        float ticks = line(sin(a*points*4.),.12)*step(.71,r)*step(r,.78);
        float diamond = line(abs(q.x-.63)+q.y*1.65-.26,.011);
        float star = line(q.x-.48,.009)*step(.33,r);
        float ink = ring + ticks*.7 + diamond + star*.65;
        float haze = .6*exp(-abs(r-.76)*10.) + .25*exp(-abs(r-.48)*7.);
        float fade = smoothstep(0.,.19,age)*(1.-smoothstep(.33,1.,age));
        vec3 light = tint*(ink + haze*.65) + vec3(1.,.92,.78)*ink*ink*.33;
        gl_FragColor = vec4(light, fade*.54*(1.-smoothstep(.91,1.,r)));
      }`,
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1, 32, 1), material, 8);
  mesh.name = `${school}:cast`;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 6);
  mesh.position.copy(at).setY(.055);
  return mesh;
}
