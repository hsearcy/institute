const {fade,mix}=require('../sculpt-finish.js')
const {min,max,abs,sin,cos,atan2,hypot}=Math
const clamp=t=>max(0,min(1,t))

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const V=K.V
  const bed=(x,z)=>.696+.27*x-.046*z+.024*sin(9*x+4*z)

  // Cut each tilted slab with oblique side, heel and crown planes.
  function stone(x,y,z,w,h,d,lean,turn) {
    const X=(x+turn*z+lean*y)/w, Z=(z-turn*x+.14*y)/d, Y=y/h
    const a=abs(X), b=abs(Z)
    const side=max(a+.065*Y,b-.16*X,(a+.67*b+.13*X*Z)/1.32,
      .93*Z+.30*X-.18*Y,.87*Z-.43*X+.09*Y,
      (.56*a+b-.12*X*Z)/1.25, .83*X+.46*Z+.32*Y, -.75*X+.61*Z-.25*Y)
    return max((side-1)*min(w,d),(Y-1)*h,
      (Y+.89*side-1.73)*h*.7,(-Y+.72*side-1.58)*h*.72,
      (Z+.52*Y-.29*X-1.43)*d*.76,(X-.63*Y+.21*Z-1.42)*w*.65)
  }
  const join=(a,b)=>min(a,b)-.013*max(0,1-abs(a-b)/.052)**2
  function pebble(x,y,z,w,h,d,turn) {
    return max(stone(x,y-h*.35,z,w,h*.65,d,turn,turn),
      (hypot(x/w,(y-h*.29)/(.79*h),z/d)-1.025)*h)
  }
  function rock(x,y,z) {
    const seam=bed(x,z)
    let d=[
      stone(x+.235,y-seam+.413,z-.115,.595,.43,.548,-.095,-.06),
      stone(x+.088,y-seam-.255+.105*x,z+.024,.547,.303,.51,.09,.048),
      stone(x-.265,y-.426,z-.069,.256,.529,.39,.085,.28),
      stone(x-.055,y-.458,z+.158,.591,.571,.465,.145,.22),
      stone(x-.54,y-.237-.14*x+.09*z,z-.10,.267,.304,.401,.21,.19)].reduce(join)
    // Sink the stone crown inside the moss, including the high corners at the back.
    d=max(d,min(y-.765,hypot(x+.03,z+.012,y-.72)-.614))
    const cleft=abs(x+.467-.2*y+.025*sin(12*y))
    d=max(d,min(z-.525,.018-cleft-.09*abs(y-.526)))
    if(y<.28) d=[d,
      pebble(x+.496,y,z-.684,.17,.16,.143,.21),
      pebble(x+.256,y,z-.747,.086,.077,.094,-.26),
      pebble(x-.408,y,z-.582,.182,.166,.166,-.23)].reduce(join)
    return max(-y,d)
  }

  function moss(x,y,z) {
    const X=x+.036, Z=z+.024
    const a=atan2(X,Z)
    const hem=1.033-.13*sin(a+.02)+.058*cos(6*a+1.35)+.027*sin(10*a-.41)+.011*sin(17*a)
    const r=hypot(X/.66,Z/.648)
    const tuft=.014*sin(19*x+4*z)*cos(16*z-5*y)+.008*cos(39*x-8*y)*sin(31*z+7*x)
    const dome=hypot(.65*r,y-.793)-.651+.047*x+tuft
    const edge=y-hem+(hem-.842)*fade(.845,.52,r)
    const roll=max(.61*(r-1)+tuft+.018*cos(7*a),dome)
    const cap=hypot(max(0,roll+.083),max(0,.083-edge))-.083+min(0,max(roll,-edge))
    const patch=hypot((x-.529)*.78,(y-.592-.16*(x-.54)+.135*z)*2.8,(z-.171)*.73)-.124+tuft
    return min(cap,patch)
  }

  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B))
    const field=(x,y,z)=>join(rock(x,y,z),moss(x,y,z))
    S.box([0,.72,0],[.96,.74,.9],{r:[1,2,3]}).sd=field
    const bounds={min:[-.97,-.083,-.9],max:[.97,1.58,.91]}
    const topology=K.model.fromSdf((...p)=>{
      const d=field(...p)
      return d<0?min(-.0004,d):max(.0004,d)
    },{bounds,resolution:.04,method:'tetrahedra'})
    const mesh=K.model.fromSculpt(S,{name:'Mossy Boulder',topology,simplifyTopology:true,fur:false,
      targetTriangles:(options?.targetTriangles??4000)-600})
    const points=mesh.points=mesh.points.map(p=>p.slice())
    const faces=mesh.faces=mesh.faces.slice()
    points.forEach(p=>{if(p[1]<.002) p[1]=0})
    const leaves=new Set()
    // Grow directly out of an upward face to keep each shoot part of the same shell.
    function sprout(x,y,z,dx,dy,count=0) {
      let root, best=Infinity
      faces.forEach(([a,b,c],i)=>{
        if(leaves.has(i)) return
        const p=points[a], q=points[b], r=points[c]
        const n=V.norm(V.cross(V.sub(q,p),V.sub(r,p)))
        const center=V.mul(V.add(V.add(p,q),r),1/3)
        const score=V.dist(center,[x,y,z])
        if(n[1]>.58 && score<best) {best=score;root=i}
      })
      const base=faces[root]
      const [ox,oy,oz]=V.mul(base.reduce((p,i)=>V.add(p,points[i]),[0,0,0]),1/3)
      const vertex=(t,w,d)=>points.push([ox+dx*t*(.63+.37*t)+w,oy+dy*t,oz+.053*t+d])-1
      function tri(a,b,c) {
        const i=root??faces.length
        root=undefined
        leaves.add(i)
        faces[i]=[a,b,c]
        mesh.faceMaterials[i]=0
      }
      function bridge(row,next) {
        row.forEach((p,j)=>{
          const k=(j+1)%row.length
          tri(p,row[k],next[k])
          tri(p,next[k],next[j])
        })
      }
      if(!count) {
        const ring=base.map(i=>points.push(V.add(V.lerp([ox,oy,oz],points[i],.47),[dx*.55,dy*.54,.01]))-1)
        bridge(base,ring)
        const tip=vertex(1,0,-.04)
        ring.forEach((p,j)=>tri(p,ring[(j+1)%3],tip))
        return
      }
      let prev=base
      for(let i=0;i<=count;i++) {
        const t=.09+.8*i/count, w=.012-.006*t
        const ring=[vertex(t,0,w),vertex(t,w,-w*.7),vertex(t,-w,-w*.7)]
        if(!i) {
          const cost=j=>ring.reduce((s,k,l)=>s+V.dist(points[k],points[base[(j+l)%3]]),0)
          const j=[0,1,2].sort((a,b)=>cost(a)-cost(b))[0]
          bridge(base.slice(j).concat(base.slice(0,j)),ring)
        } else {
          tri(prev[1],prev[2],ring[2])
          tri(prev[1],ring[2],ring[1])
          for(const side of [-1,1]) {
            const j=side===1?0:2, k=(j+1)%3
            let row=[prev[j],prev[k],ring[k],ring[j]]
            const reach=(.093-.042*t)*side, mid=t-.4/count
            for(const u of [.4,.76]) {
              const leaf=[[ -1,side],[-1,-side],[1,-side],[1,side]].map(([v,h])=>
                vertex(mid+.134*u+v*(u<.5?.31:.235)/count,reach*u,h*.009+.016*u))
              bridge(row,leaf)
              row=leaf
            }
            const tip=vertex(mid+.175,reach,.014)
            row.forEach((p,j)=>tri(p,row[(j+1)%4],tip))
          }
        }
        prev=ring
      }
      const tip=vertex(1.045,0,0)
      prev.forEach((p,j)=>tri(p,prev[(j+1)%3],tip))
    }
    sprout(-.462,.156,.669,-.205,.295,7)
    sprout(-.396,.156,.672,.176,.233,6)
    sprout(-.425,1.32,.06,-.037,.078)
    sprout(-.39,1.33,.066,.016,.083)
    sprout(.432,1.211,0,.057,.056)
    sprout(.384,1.262,.004,.019,.076)
    if(faces.length>(options?.targetTriangles??4000) || min(...points.map(p=>p[1]))!==0)
      throw new Error('Check boulder triangle count and ground plane')
    if(!options) {
      const obj=K.sceneMeshes.create({id:'mossy-boulder',positions:points.flat(),indices:faces.flat(),
        uvs:points.flatMap(()=>[0,0]),materials:[{id:'stone',color:0xb7a789},{id:'moss',color:0x8eae36}],
        faceMaterials:faces.map(([i],f)=>leaves.has(f)||moss(...points[i])<.01?1:0)})
      return B.finish({meshes:[obj],cam:{target:[0,.7,0],dist:3.8,pitch:.17,yaw:.16}})
    }

    const N=(x,y,z)=>B.n3(x,y,z)-.5
    mesh.sampleSurface=([x,y,z],n,f)=>{
      const wash=N(x*4,y*5,z*4), dab=N(x*19,y*21,z*19), grain=N(x*77,y*73,z*79)
      const stroke=N(x*14,y*35-x*24+z*21,z*17)
      const m=moss(x,y,z), r=rock(x,y,z)
      let rgb,light=1,normal=n
      if(leaves.has(f)){
        rgb=mix([38,55,18],[136,155,44],clamp(.14+1.36*min(.48,y)+.31*n[1]+.21*dab))
      }else if(m<r+.006+.03*dab) {
        const bloom=clamp((y-.92)*1.15+.21*n[1]-.32*x+.46*wash+.35*dab+(y<.7?.7:0))
        rgb=mix([42,70,30],[146,166,44],bloom)
        const tips=fade(.12,.32,dab+.55*grain)
        light=(.77+.23*fade(0,.071,r))*(.95+.19*tips+.16*grain+.13*stroke)
        normal=V.norm([n[0]+.36*grain,n[1]+.23*dab,n[2]+.32*stroke])
      }else{
        const g=.006
        const cut=V.norm([rock(x+g,y,z)-rock(x-g,y,z),rock(x,y+g,z)-rock(x,y-g,z),rock(x,y,z+g)-rock(x,y,z-g)])
        const seam=abs(y-bed(x,z))
        const strata=N(x*6,y*17-8*x+3*z,z*7)
        const shade=clamp(.385+.49*cut[1]-.19*cut[0]-.18*x+.26*wash+.16*strata+.14*stroke)
        rgb=mix([80,74,71],[195,176,144],shade)
        const split=abs(y-.196-.81*x-.039*sin(x*15)-.01*dab)
        const hairline=fade(.014,.001,split)*fade(-.135,.025,x)*fade(.26,.18,x)
        const crack=max(.76*hairline,fade(.046,.006,seam))*fade(.25,.44,z)
        const lichen=fade(.2,.32,dab+.43*grain)*max(fade(.105,.03,m),fade(.09,0,seam)*fade(.24,.6,-x))
        rgb=mix(rgb,[111,135,41],lichen)
        const open=h=>fade(0,h,field(x+h*n[0],y+h*n[1],z+h*n[2]))
        light=(.51+.24*open(.054)+.25*open(.159))*(.76+.24*fade(0,.14,y))*
          (1-.32*crack)*(.74+.26*fade(0,.09,m))*(1+.095*dab+.069*grain)
        if(V.dot(n,cut)>.25) normal=V.norm(mix(n,cut,.82))
      }
      return {color:rgb.map(c=>clamp(c*light/255)**2.2),normal,roughness:.89+.12*grain,metallic:0}
    }
    return mesh
  }
  return {id:'mossy-boulder',name:'Mossy Boulder',seed:23,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
