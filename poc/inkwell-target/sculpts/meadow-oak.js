const { fade, mix } = require('./starter-finish')

module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const { sin, cos, PI, atan2, sqrt, min, max, abs } = Math
  const { V, noise3: noise } = K
  const clamp = t => max(0,min(1,t))
  const join = (a,b,k) => min(a,b)-max(0,k-abs(a-b))**2/(4*k)
  const id='meadow-oak', name='Meadow Oak'

  // A spiral distributes the lobes and brush marks without a seam at the back.
  function spiral(count,phase,make) {
    return Array.from({length:count},(_,i)=>{
      const y=1-2*(i+.5)/count, r=sqrt(1-y*y), a=phase+i*2.399963
      return make([r*sin(a),y,r*cos(a)],i)
    })
  }
  // The two lower, outer boughs frame the open forks below the front tufts.
  const clouds = [
    [-1.94,3.24,.29,.89,.8,.94], [1.95,3.25,.15,.84,.79,.95],
    [-1.6,2.83,-.53,.58,.61,.66], [1.6,2.9,-.64,.64,.64,.74],
    [-1.51,4.47,-.28,.91,.85,.99], [1.48,4.44,-.36,.87,.88,1.04],
    [-.03,4.59,-.12,1.54,1.02,1.39],
    [-.87,3.61,-1.5,.94,.84,.91], [1.02,3.72,-1.36,.96,.92,1],
    [.12,4.67,-1.25,1.03,.89,1],
    [-.81,4.4,1.04,.91,.85,.89], [.86,3.98,1.14,.94,.83,.9],
    [-1.46,3.74,.5,.58,.62,.6], [1.64,3.78,.5,.57,.64,.65],
    [.01,5.28,.14,1.22,.89,1.12]
  ].map(([cx,cy,cz,w,h,d],i)=>{
    const lobes=spiral(82,i,p=>p)
    const sun=V.norm([-.29+.15*sin(i*4),.59,.79+.17*cos(i)])
    const leaves=spiral(210,i*7,(p,j)=>{
      const side=V.norm(V.cross(sun,p)), down=V.cross(side,p)
      const tilt=.58*sin(j*7+i)
      return {p,u:V.add(V.mul(side,cos(tilt)),V.mul(down,sin(tilt))),
        v:V.sub(V.mul(down,cos(tilt)),V.mul(side,sin(tilt))),tone:sin(97*j+3*i)}
    })
    function distance(x,y,z) {
      const a=(x-cx)/w, b=(y-cy)/h, c=(z-cz)/d, r=sqrt(a*a+b*b+c*c)
      if(r>1.35 || r<.65) return (r-1)*h
      let peak=0
      for(const l of lobes) peak+=max(0,(a*l[0]+b*l[1]+c*l[2])/r-.951)**2
      const bump=66*peak+.24*(noise(2*a+i,2*b,2*c)-.5)
      return (r-.937-bump)*h
    }
    return {cx,cy,cz,w,h,d,distance,leaves,sun}
  })

  function model(seed,{targetTriangles=6000}={}) {
    const S=K.sculpt(makeSculpt(makeBuilder(seed)))
    function limb(path,k=.1) {
      for(let i=1;i<path.length;i++) {
        const a=path[i-1], b=path[i]
        S.tube([a.slice(0,3),b.slice(0,3)],a[3],b[3],[1,2,3],{k})
      }
    }
    limb([[0,.05,0,.59],[-.085,.88,.04,.49],[.1,1.57,0,.44],
      [.01,2.32,-.06,.36],[-.36,2.95,.08,.26],[-.45,3.76,.32,.16]],.16)
    limb([[.06,1.62,0,.28],[-.42,2.04,.03,.22],[-.87,2.25,.1,.16],
      [-1.07,2.66,.2,.13],[-1.43,3.15,.22,.09]])
    limb([[-.86,2.25,.1,.13],[-1.43,2.37,.17,.11],[-1.94,2.81,.24,.08]])
    limb([[.09,1.57,0,.28],[.47,1.92,.11,.22],[.9,2.11,.21,.17],
      [1.18,2.46,.23,.13],[1.43,2.94,.36,.09]])
    limb([[1.14,2.42,.23,.12],[1.63,2.5,.27,.09],[1.93,2.85,.17,.07]])
    limb([[0,2.15,-.05,.29],[.27,2.77,.04,.21],[.65,3.15,.37,.16],[.8,3.57,1,.12]])
    limb([[-.34,2.89,.07,.18],[-.72,3.2,.57,.14],[-.91,3.93,1,.09]])
    limb([[.08,1.99,0,.23],[-.14,2.59,-.64,.18],[-.58,2.9,-1.03,.13],[-.79,3.45,-1.45,.09]])
    for(let i=0;i<7;i++) {
      const a=(i-.5)*2*PI/7, r=1.38+.09*cos(i*5)+.16*abs(sin(a))
      const root=(t,y,s,b)=>[t*sin(a+b),y,t*cos(a+b),s]
      limb([root(.23,.82,.24,-.26),root(.48,.34,.265,0),root(.77,.135,.19,.09),
        root(r-.26,.09,.13,-.03),root(r,-.033,.072,.02)],.13)
    }

    S.ready()
    function grain(x,y,z) {
      const a=atan2(x+.09*sin(3.2*y),z-.04*cos(3*y))
      const t=y-.52*max(0,sqrt(x*x+z*z)-.36)
      return a*10-3*t+1.2*sin(4*t+3*a)+.56*sin(7*t-a)
    }
    function wood(x,y,z) {
      const relief=.035*cos(grain(x,y,z))*fade(.12,.47,y)*fade(.92,.5,x*x+z*z)*fade(2.9,1.9,y)
      return max(.001-y,S.sdf(x,y,z)-relief)
    }
    function surface(x,y,z) {
      let distance=y>4.1 ? 5 : wood(x,y,z)
      if(y>1.94) for(const c of clouds) distance=join(distance,c.distance(x,y,z),.22)
      // Keep tetrahedron crossings away from lattice corners.
      return distance<0?min(-.002,distance):max(.002,distance)
    }
    const bounds={min:[-3.2,-.22,-2.8],max:[3.2,6.55,2.8]}, resolution=.108
    const topology=K.model.fromSdf(surface,{bounds,resolution,method:'tetrahedra',maxCells:600000})
    const mesh=K.model.fromSculpt(S,{name,topology,resolution,fur:false,simplifyTopology:true,targetTriangles})
    mesh.points=mesh.points.map(([x,y,z])=>[x,y<.009?0:y,z])

    if(mesh.faces.length>targetTriangles || !mesh.points.some(p=>p[1]===0))
      throw new Error('Meadow Oak exceeds the triangle budget or misses the ground plane')

    mesh.sampleSurface=([x,y,z],n)=>{
      let cloud, nearest=10, next=10
      if(y>1.94) for(const c of clouds) {
        const dist=c.distance(x,y,z)
        if(dist<nearest) { next=nearest; nearest=dist; cloud=c }
        else next=min(next,dist)
      }
      let rgb,normal,shade
      if(cloud && nearest<wood(x,y,z)) {
        const {cx,cy,cz,w,h,d,leaves,sun}=cloud
        const p=V.norm([(x-cx)/w,(y-cy)/h,(z-cz)/d])
        let stroke=0, relief=[0,0,0]
        for(const {p:center,u,v,tone} of leaves) {
          if(V.dot(p,center)<.95) continue
          const a=V.dot(p,u)*9.45, b=V.dot(p,v)*(5.43+.49*tone)
          const r=a*a*(1-.28*b)+b*b
          const dab=fade(1.08,.62,r)
          if(!dab) continue
          stroke+=(.256+.068*tone+.027*b-.054*r-.045*a-stroke)*dab
          relief=mix(relief,V.add(V.mul(u,a*.21),V.mul(v,b*.14)),dab)
        }
        const wash=noise(x*4,y*4,z*4)-.5
        const light=.14+.18*p[1]+.39*max(V.dot(sun,p),-.55*p[2])+.04*(cy-4)
          +stroke+.14*wash-.043*max(0,cx)
        rgb=mix([32,64,45],[59,100,43],fade(-.14,.61,light))
        rgb=mix(rgb,[140,159,58],fade(.44,1.06,light))
        normal=V.norm(V.add(mix(n,p,.71),relief))
        shade=.64+.36*fade(.02,.32,next-nearest)
      } else {
        const a=grain(x,y,z), u=x+.083*sin(4*y+z*3), v=z-.069*cos(5*y+x*3)
        const streak=noise(18*u,y*3,18*v)-.5
        const ridge=.41+.21*cos(a)+.1*cos(2*a+.8)+.43*streak+.34*(noise(7*u,y,7*v)-.5)
        rgb=mix([51,29,22],[155,107,58],clamp(ridge))
        shade=(.68+.32*fade(0,.28,y))*(1-.39*fade(1.55,3.22,y))
        const slope=.18*sin(a)+streak*.24
        normal=V.norm([n[0]+n[2]*slope,n[1],n[2]-n[0]*slope])
      }
      return {color:rgb.map(c=>(c*shade/255)**2.2),normal,roughness:.89,metallic:0}
    }
    return mesh
  }
  function build(seed) {
    const {points,faces,sampleSurface}=model(seed)
    const colors=points.map(p=>sampleSurface(p,[0,1,0]).color.map(c=>c**(1/2.2)))
    const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),
      uvs:points.flatMap(()=>[0,0]),materials:[{id,color:0xffffff}],
      cornerTints:faces.flatMap(f=>f.flatMap(i=>colors[i]))})
    return makeBuilder(seed).finish({meshes:[mesh],cam:{target:[0,3.1,0],dist:13.5,pitch:.12,yaw:0}})
  }
  return {id,name,seed:17,build,model}
}
