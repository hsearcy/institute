module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const { sin, cos, PI, abs, min, max, floor, hypot } = Math
  const clamp = t => max(0,min(1,t))
  const mix = (a,b,t) => a.map((v,i)=>v+(b[i]-v)*t)
  const hash = i => { const v=sin(i*127.1+83)*43758.54; return v-floor(v) }
  function noise(x,y) {
    const i=floor(x), j=floor(y), u=x-i, v=y-j, k=i+317*j
    return (1-v)*((1-u)*hash(k)+u*hash(k+1))+v*((1-u)*hash(k+317)+u*hash(k+318))-.5
  }

  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B))
    const points=[], faces=[], owners=[]
    let id=seed
    // Cut each corner separately, then bevel both faces around the cut outline.
    function block(q,depth,moss=false) {
      const key=++id, rand=i=>hash(key*113+i)
      const d=.9*depth+.025*(rand(0)-.5), z0=.035*(rand(1)-.5)
      const center=q.reduce((a,p)=>a.map((v,i)=>v+p[i]/4),[0,0])
      const edges=q.map(([x,y],i)=>{
        const [u,v]=q[(i+1)%4], l=hypot(u-x,v-y)
        return [x,y,(v-y)/l,(x-u)/l]
      })
      const part={key,d,z0,moss,edges}
      S.box([...center,z0],[.18,.12,d],{r:moss?[4,5,6]:[1,2,3]})
      const outline=[]
      q.forEach((p,i)=>{
        const next=q[(i+1)%4], len=hypot(next[0]-p[0],next[1]-p[1])
        for(const t of [min(.27,(.026+.065*rand(i+2))/len),.35+.3*rand(i+6),
          1-min(.27,(.028+.064*rand(i+10))/len)]) outline.push(mix(p,next,t))
      })
      const tri=(a,b,c)=>{faces.push([a,b,c]);owners.push(part)}
      let last
      for(const [s,inset,cut] of [[1,1,0],[1,.27,.022],[1,0,.08],[-1,0,.08],[-1,.27,.022],[-1,1,0]]) {
        const ring=outline.map(([x,y],j)=>{
          const w=rand(20+j+s*14), h=rand(60+j+s*14)
          const bevel=inset*(.034+.047*w)
          const X=x+(center[0]-x)*bevel*2+.032*(h-.5)
          const Y=y+(center[1]-y)*bevel*3+(moss?.135:.032)*(w-.5)+.017*sin(6*x+key)
          return points.push([X,y===0&&inset===0?0:max(0,Y),z0+s*(d-cut*(.6+h)+.026*(w-.5))])-1
        })
        if(last) for(let j=0;j<12;j++) {
          const k=(j+1)%12
          tri(last[j],ring[j],ring[k]);tri(last[j],ring[k],last[k])
        }
        if(inset===1) {
          const c=points.push([...center,z0+s*(d+.012)])-1
          for(let j=0;j<12;j++) tri(c,ring[j],ring[(j+s+12)%12])
        }
        last=ring
      }
    }
    function slab(l,r,b,t,d,moss=false) { block([[l,b],[r,b],[r,t],[l,t]],d,moss) }
    const turf=(l,r,b,t,d)=>slab(l,r,b,t,d,true)
    for(const s of [-1,1]) {
      const side=(l,r,...args)=>slab(...(s<0?[-r,-l]:[l,r]),...args)
      const levels=[0,.36,.657,1.01,1.27]
      for(let i=0;i<4;i++) {
        const joint=[1.42,1.13,1.36,1.19][i]+s*.043
        side(i===0?.65:.7,joint,levels[i],levels[i+1],i===0?.376:.326)
        side(joint,1.89-.032*i,levels[i],levels[i+1],.30)
      }
      side(.63,1.26,1.26,1.43,.385)
      side(1.25,1.81,1.27,1.59,.31)
      side(1.01,s<0?1.84:1.64,1.59,1.93,.291)
      side(.78,s<0?1.66:1.16,1.93,2.23,.285)
    }
    block([[-1.56,2.23],[-1.17,2.23],[-1.17,2.55],[-1.51,2.64]],.31)
    slab(-1.17,-.51,2.23,2.54,.286)
    slab(.46,.95,2.23,2.45,.265)
    slab(-.84,-.16,2.54,2.86,.302)
    slab(-.16,.59,2.45,2.76,.305)
    // Radial voussoirs spring from the two imposts.
    for(let i=0;i<9;i++) {
      const p=(j,r)=>[r*cos(j*PI/9),1.41+.93*r*sin(j*PI/9)]
      const inner=i===4?.655:.698, outer=i===4?1.26:1.092+.04*hash(i)
      block([p(i,inner),p(i,outer),p(i+1,outer),p(i+1,inner)],i===4?.422:.361)
    }
    turf(-.94,-.19,2.694,2.94,.367)
    turf(-.27,.64,2.65,2.858,.367)
    block([[-1.61,2.48],[-.84,2.42],[-.79,2.622],[-1.55,2.74]],.38,true)
    block([[-1.874,1.79],[-1.54,1.885],[-1.57,2.083],[-1.91,1.976]],.385,true)
    turf(.88,1.58,1.86,2.005,.331)
    turf(1.52,1.866,1.53,1.69,.338)
    // A recessed mortar core follows the opening and the stepped parapet.
    const core=[[.73,0,1.76,0],[.73,1.4,1.72,1.51],[.69,1.66,1.53,1.87],
      [.56,1.866,1.09,2.13],[.36,2.01,.81,2.35],[.125,2.087,.49,2.68],
      [-.125,2.087,-.74,2.76],[-.36,2.01,-1.43,2.47],[-.56,1.866,-1.55,2.17],
      [-.69,1.66,-1.58,1.83],[-.73,1.4,-1.72,1.51],[-.73,0,-1.76,0]]
    function mortar(a,b,c,d) {
      faces.push([a,b,c],[a,c,d])
      owners.push(null,null)
    }
    core.forEach(([x,y,u,v],i)=>{
      const j=points.length
      points.push([x,y,.235],[u,v,.235],[u,v,-.235],[x,y,-.235])
      if(i===0) mortar(j,j+3,j+2,j+1)
      else for(let k=0;k<4;k++) {
        const a=j+k,b=j+(k+1)%4
        mortar(a-4,b-4,b,a)
      }
      if(i===core.length-1) mortar(j,j+1,j+2,j+3)
    })
    if(!options) {
      const mesh=K.sceneMeshes.create({id:'archway',positions:points.flat(),indices:faces.flat(),
        uvs:points.flatMap(([x,y])=>[clamp(.5+x/4),clamp(y/3.1)]),
        materials:[{id:'slate',color:0x606880},{id:'moss',color:0x617439}],
        faceMaterials:owners.map(part=>part?.moss?1:0)})
      return B.finish({meshes:[mesh],cam:{target:[0,1.5,0],dist:8,pitch:.15,yaw:.32}})
    }
    const mesh=K.model.fromSculpt(S,{name:'Archway',topology:{points,faces},fur:false,targetTriangles:options.targetTriangles})
    mesh.sampleSurface=([x,y,z],n,f)=>{
      if(!owners[f]) return {color:[.026,.029,.043],normal:n,roughness:.94,metallic:0}
      const {key,d,z0,moss,edges}=owners[f]
      const u=x+.68*z+key, v=y+.24*z
      const a=noise(u*7,v*8), b=noise(u*19,v*21)
      const stroke=noise(13*u,64*(v-.32*u)+a), grain=noise(38*u,147*v-44*u+b)
      const edge=min(...edges.map(([X,Y,A,B])=>(X-x)*A+(Y-y)*B))
      const recess=d-abs(z-z0)
      const seam=clamp((.054-edge+.02*b)*19)*clamp((recess+.022)*16)
      const wear=clamp(1-abs(edge-.05+.026*a)*23)*clamp(1-recess*17)
      let rgb=mix([70,76,99],[121,128,148],.12+.6*hash(key)+a*.39)
      rgb=mix(rgb,[172,150,121],wear*(.31+.32*b))
      const stain=noise(13*u,4*y)+.4*b
      const patina=clamp((n[1]*.31+a+.23*b+.15*stroke+.47*stain-.314)*5)
      rgb=mix(rgb,[86,101,54],moss?1:patina*.78)
      if(moss) rgb=mix([49,52,29],[121,141,66],.51+.36*n[1]+a*.57+stroke*.34)
      const ao=(1-.58*seam)*(.68+.32*clamp(y*4))*(1-.25*clamp(-n[1]))
      const light=stroke*36+grain*18+b*23+stain*21
      return {color:rgb.map(c=>clamp((c+light)*ao/255)**2.2),metallic:0,roughness:.88+.12*grain,
        normal:K.V.norm([n[0]+.16*b,n[1]+.21*stroke-.17*seam,n[2]+.13*grain])}
    }
    return mesh
  }
  return {id:'archway',name:'Archway',seed:17,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
