import * as THREE from 'three';
import type { RpgSchoolId } from '@institute/shared';

export const spellNoise = `
  float hash(vec2 p) {
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise(vec2 p) {
    vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
               mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }
  float clouds(vec2 p) {
    return .56*noise(p)+.29*noise(p*2.17+4.)+.15*noise(p*5.23);
  }`;

// Smoke, a luminous pressure front and flying fragments share one draw call.
// Premultiplied output lets the smoke absorb light while sparks add it.
export function spellImpact(school: RpgSchoolId | 'steel', at: THREE.Vector3, from: THREE.Vector3, scale: number) {
  const tint = { steel: 0xffdfad, ember: 0xff721d, frost: 0x55dbff, storm: 0x739fff }[school];
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, premultipliedAlpha: true, toneMapped: false,
    uniforms: {
      age: { value: 0 }, tint: { value: new THREE.Color(tint) }, size: { value: scale },
      direction: { value: at.clone().sub(from).setY(0).normalize() },
      floorY: { value: .045 - at.y },
      steel: { value: school === 'steel' }, frost: { value: school === 'frost' }, fire: { value: school === 'ember' },
      seed: { value: at.x * 7 + at.z * 13 },
    },
    vertexShader: `
      uniform float age, size, seed, floorY;
      uniform bool fire, frost, steel;
      uniform vec3 direction;
      varying vec2 p;
      varying float id, life;
      ${spellNoise}
      void main() {
        id=float(gl_InstanceID)-1.;
        p=uv*2.-1.;
        life=age;
        if(id<0.) {
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x*size*2.,floorY,-p.y*size*2.,1.);
          return;
        }
        float a=2.39996*id+seed, h=hash(vec2(id,seed));
        vec3 radial=vec3(cos(a),h*1.5-.25,sin(a));
        vec3 offset=vec3(0.);
        vec2 vertex=p;

        if(id<7.) {
          offset=(radial*.75+direction*.42)*sqrt(age);
          offset.y+=age*.62;
          vertex*=.44+age*.86;
        } else if(id<8.) {
          vertex*=2.;
        } else {
          life=age*(1.05+1.2*hash(vec2(seed,id)));
          float t=min(1.,life);
          vec3 v=radial*(1.2+2.1*h)+direction*1.25;
          offset=v*(t*(2.-t));
          offset.y+=t*t*(fire ? .8 : -2.2);
          offset.y=max(offset.y,floorY/size);
          vec2 axis=(viewMatrix*vec4(v*(2.-2.*t)+vec3(0.,(fire ? 1.6 : -4.4)*t,0.),0.)).xy;
          axis/=max(.001,length(axis));
          float lengthScale=id<17. ? .14 : .36;
          vertex=mat2(axis,vec2(-axis.y,axis.x))*(p*vec2(lengthScale*(1.-t)+.025,id<17. ? (frost ? .092 : .047) : .017))*(.6+h);
        }
        vec4 center=modelViewMatrix*vec4(offset*size,1.);
        center.xy+=vertex*size;
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform bool fire, frost, steel;
      uniform float age, seed;
      varying vec2 p;
      varying float id, life;
      ${spellNoise}
      void main() {
        float r=length(p);
        if(r>=1. || life>=1.) discard;
        if(id<0.) {
          if(steel) discard;
          // The footprint grows behind the pressure front, then cools in place.
          float reach=.08+.92*smoothstep(0.,.36,age);
          if(r>reach) discard;
          float angle=atan(p.y,p.x)+seed;
          float count=frost ? 6. : 9.;
          float sector=6.2831853/count;
          float a=mod(angle,sector)-.5*sector;
          vec2 q=vec2(cos(a),sin(a))*r;
          float n=clouds(p*6.+seed);
          float fade=smoothstep(0.,.1,age)*(1.-smoothstep(.42,1.,age));
          fade*=1.-smoothstep(reach*.53,reach,r);
          float ink, haze;
          if(frost) {
            float barb=abs(q.y)-.68*mod(q.x,.19);
            float d=min(abs(q.y),abs(barb)+max(0.,abs(q.y)-.103));
            ink=exp(-d*110.);
            haze=.42*smoothstep(.22,.77,n)+exp(-d*28.)*.48;
          } else if(fire) {
            float d=r-.47+.52*(n-.5);
            ink=exp(-abs(d)*31.)*smoothstep(.22,.71,n);
            haze=exp(-abs(d)*5.)*.54+smoothstep(.6,.8,n);
          } else {
            float d=abs(q.y+(n-.5)*.34+.027*sin(q.x*46.+seed));
            ink=exp(-d*126.)*(.65+.35*sin(q.x*23.-age*32.));
            haze=exp(-d*24.)*.48;
          }
          vec3 light=tint*(ink+haze)+vec3(1.,.89,.67)*ink*.42;
          gl_FragColor=vec4(light*fade,fire ? fade*.58 : 0.);
          return;
        }
        float fade=1.-smoothstep(.28,1.,life);
        if(id<7.) {
          float n=clouds(p*2.8+id*7.+seed-vec2(0.,age*2.));
          float density=smoothstep(.13,.51,n-r*.52)*fade;
          float rim=exp(-abs(n-r*.52-.26)*13.);
          vec3 smoke=mix(.035*vec3(.5,.55,.75),tint*(.5+rim),exp(-age*5.));
          gl_FragColor=vec4(smoke*density,density*.72);
        } else if(id<8.) {
          float n=clouds(p*5.-age*2.+seed);
          float d=r+.22*(n-.5)-(.12+.73*age*(2.-age));
          float front=exp(-abs(d)*21.)*(.12+1.4*smoothstep(.4,.72,n));
          front+=.52*exp(-abs(d+.1)*7.)*smoothstep(.32,.69,n);
          float flare=exp(-r*r*9.)*(1.-smoothstep(.04,.48,age));
          float hot=exp(-r*r*68.)*(1.-smoothstep(.02,.25,age));
          gl_FragColor=vec4((tint*(front+flare*1.45)+vec3(1.,.94,.83)*hot*2.)*fade,0.);
        } else {
          float opacity=(1.-r*r)*fade;
          if(frost && id<17.) opacity=step(abs(p.x)+abs(p.y),1.)*(p.y>0. ? .48 : 1.)*fade;
          vec3 color=mix(tint,vec3(1.,.94,.86),id<17. ? .34 : .81);
          gl_FragColor=vec4(color*opacity*1.7,0.);
        }
      }`,
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(), material, 43);
  mesh.name = `${school}:impact`;
  mesh.position.copy(at);
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 7 * scale);
  return mesh;
}
