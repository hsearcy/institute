const { fade, mix, strokes, finish } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI, atan2, log } = Math

// A sliver at a pointed tip can straddle a single tetrahedron.
function connectedSurface({points,faces}) {
  const parent=points.map((_,i)=>i)
  function root(i) {
    while(parent[i]!==i) i=parent[i]=parent[parent[i]]
    return i
  }
  for(const [a,b,c] of faces) {
    const r=root(a)
    parent[root(b)]=r
    parent[root(c)]=r
  }
  const counts=new Map()
  for(let i=0;i<points.length;i++) counts.set(root(i),(counts.get(root(i))||0)+1)
  const [main,size]=[...counts].sort((a,b)=>b[1]-a[1])[0]
  if(size<.99*points.length) throw new Error('Detached Scuttlet part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

const tau=2*PI
const up=.46, back=Math.sqrt(1-up*up)
const drop=z=>.07*fade(.15,.55,-z)
const axial=(y,z)=>up*(y-.54+drop(z))-back*(z+.035)
// The same helical seam drives the relief and the painted growth bands.
function whorl(t,a) {
  return 10.6*log(max(.04,.689-t))+a+2.03
}
function radius(t,a) {
  const r=.352-.87*t*t
  const ridge=fade(.088,.27,t)*fade(.64,.543,t)
  return r+ridge*(.015-.034*((1+cos(whorl(t,a)))/2)**3)
}
function shell(x,y,z) {
  y+=drop(z-.035)
  const t=up*y-back*z, h=back*y+up*z, r=hypot(x,h)
  const dome=max(-.197-t,r-radius(t,atan2(h,x)))
  return min(dome,hypot(t+.19,r-.284)-.033)
}
function sampleShell(res,emit) {
  for(let a=0;a<tau;a+=res/.35) {
    const point=(t,r)=>{
      const z=-back*t+up*r*sin(a)
      emit(r*cos(a),up*t+back*r*sin(a)-drop(z-.035),z)
    }
    for(let t=-.19;t<.637;t+=res) point(t,radius(t,a))
    for(let b=0;b<tau;b+=res/.033) point(-.19+.033*cos(b),.284+.033*sin(b))
  }
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.34,0])
    joint('head',[0,.41,.185],.226)
    joint('tail',[0,.64,-.235],.19)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.226,.339,.134],.131)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.18,.218,.02],.17)

    const coat=kind=>({kind,r:[1,2,3,4]})
    const ball=(tag,p,r,k=.016,kind)=>S.ball(p,r,coat(kind),{tag,k,res:.019})
    const tube=(tag,path,r,end,k=.01)=>S.tube(path,r,end,coat(),{tag,k,res:.016})
    ball('body',[0,.335,.031],[.282,.201,.306])
    ball('head',[0,.418,.239],[.257,.233,.235],.038)
    ball('head',[0,.366,.285],[.246,.177,.194],.067)
    ball('head',[0,.228,.286],[.172,.089,.143],.038,'chin')
    S.solid([0,.54,-.035],.67,shell,sampleShell,coat('conch'),{tag:'tail',k:.008,res:.023})

    // A hexagonal sea-glass prism with a narrower, pointed crown.
    function crystal(center,r,tilt) {
      const c=cos(tilt), s=sin(tilt)
      const local=(x,y,z)=>[c*x+s*y,c*y-s*x,z]
      const planes=[]
      for(let i=0;i<6;i++) {
        const a=i*PI/3+.08
        for(const slope of [.13,1.05])
          planes.push([...local(cos(a),slope,sin(a)),r*(.91+.84*slope)])
      }
      function distance(x,y,z) {
        let d=-s*x-c*y-.47*r
        for(const [u,v,w,h] of planes) d=max(d,x*u+y*v+z*w-h)
        return d
      }
      function sample(res,emit) {
        for(let y=-.47*r;y<1.6*r;y+=res) for(let a=0;a<tau;a+=res/r) {
          const w=(.91*r-(y-.84*r)*(y>.84*r?1.05:.13))/cos(a-.08-Math.round((a-.08)*3/PI)*PI/3)
          emit(...local(w*cos(a),y,w*sin(a)))
        }
      }
      S.solid(center,2*r,distance,sample,{...coat('gem'),planes,center},{tag:'body',k:.006,res:.011})
    }
    crystal([0,.831,.023],.089,0)
    for(const s of [1,-1]) {
      const arm=s>0?'armL':'armR', leg=s>0?'legL':'legR'
      crystal([s*.223,.747,-.018],.078,s*.748)
      const path=pts=>pts.map(([x,y,z])=>[x*s,y,z])
      tube('head',path([[.066,.566,.379],[.079,.642,.402],[.101,.692,.412],
        [.135,.731,.413],[.15,.738,.414]]),.014,.023,.008)

      tube(arm,path([[.211,.35,.131],[.319,.33,.16],[.362,.357,.202]]),.06,.055)
      ball(arm,[s*.364,.372,.228],[.067,.068,.069])
      ball(arm,[s*.388,.467,.252],[.101,.101,.093],.007)
      tube(arm,path([[.393,.471,.253],[.408,.532,.255],[.394,.592,.26],
        [.362,.639,.27],[.312,.667,.28]]),t=>.014+.078*(1-t**1.56),0,.018)
      tube(arm,path([[.349,.458,.297],[.308,.497,.31],[.291,.54,.322],[.292,.598,.322]]),
        t=>.011+.036*(1-t*t),0,.009)

      for(const front of [true,false]) {
        const x=front?.266:.381, z=front?.207:-.145, dz=front?.066:-.066
        tube(leg,path([[.145,.224,z*.52],[x-.032,.218,z]]),.054,.045)
        ball(leg,[s*(x-.032),.217,z],[.049,.047,.05],.005)
        tube(leg,path([[x-.033,.205,z],[x,.164,z+dz*.5],[x+.008,.108,z+dz]]),
          t=>.04+.009*sin(PI*t),0,.006)
        tube(leg,path([[x+.008,.102,z+dz],[x+.006,.058,z+dz*1.18],
          [x-.01,.017,z+dz*1.32]]),.036,.018,.004)
      }
    }

    const brow=x=>.514+.371*(x-.124)-1.5*(x-.124)**2
    const lip=x=>.386-3.9*(x-.008)**2
    function depth(X,y,z) {
      const x=abs(X)
      if(z<.358 || x>.226 || y<.326 || y>.615) return 0
      const eye=hypot((x-.124)/.072,(y-.47)/.082)
      const fold=fade(.034,.002,abs(y-brow(x)-.017))*fade(.037,.065,x)*fade(.223,.19,x)
      return fade(.358,.409,z)*(.014*fade(1.12,0,eye)+.012*fold
        -.006*fade(.016,0,abs(y-lip(X)))*fade(.076,.05,x))
    }
    let field
    function sampleSurface([X,y,z],n,ao) {
      const x=abs(X), {material,tag}=field.surfaceAt(X,y,z-depth(X,y,z))
      const warp=B.n3(X*10,y*9,z*10)-.5
      let brush=.47*strokes(B,x+.2*z+.013*warp,y,z-.39*y)+.055*warp
      let c=mix([162,42,43],[249,105,73],fade(.17,.64,y+.07*n[1]))
      let roughness=.385, emission=[0,0,0], shade=1
      if(material.kind==='gem') {
        const q=K.V.sub([X,y,z],material.center)
        let best=-Infinity, second=-Infinity
        for(const plane of material.planes) {
          const d=K.V.dot(q,plane)-plane[3]
          if(d>best) {
            second=best
            best=d
            n=K.V.norm(plane.slice(0,3))
          } else second=max(second,d)
        }
        const light=fade(-.6,1,n[1]-.61*n[0]-.16*n[2])
        c=mix([6,74,89],[88,206,198],light)
        c=mix(c,[194,255,251],.51*fade(.005,0,best-second))
        emission=[.006,.145+.075*light,.15+.068*light]
        roughness=.25
      } else if(material.kind==='conch') {
        const t=axial(y,z), h=back*(y-.54+drop(z))+up*(z+.035)
        const a=atan2(h,X), phase=whorl(t,a), crest=cos(phase)
        const stripe=cos(13*a+11*t+1.2*sin(t*17)+.4*sin(phase)+.18*warp)
        const rim=fade(-.155,-.183,t)
        const groove=fade(.805,.996,crest)*fade(.09,.242,t)
        brush=.6*strokes(B,t*1.24+.017*warp,h,X)
        c=mix([224,188,143],[179,122,81],fade(.4,.89,stripe)*(1-rim)*.83*fade(.63,.48,t))
        c=mix(c,[121,68,41],groove*.62)
        c=mix(c,[244,212,168],max(rim,.46*fade(.35,-.95,crest)))
        shade*=1-.29*fade(.013,.002,abs(t+.163))
        roughness=.52
      } else if(material.kind==='chin' || (tag==='body' && y<.203)) {
        c=mix([189,117,75],[255,211,158],fade(.132,.286,y))
        shade*=1-.21*fade(.008,.001,abs(y-.208-.65*x*x))
      } else if(tag==='head' && z>.344 && y<.602) {
        c=mix([205,59,47],[253,116,84],fade(.23,.51,y))
        const u=(x-.124)/.066, v=(y-.47)/.076, r=hypot(u,v)
        const lid=y-brow(x)
        const ink=[66,20,16]
        if(r<1.035 && lid<0) {
          const iris=hypot((u+.06)/.827,v), pupil=hypot((u+.093)/.566,(v-.049)/.683)
          const gold=fade(.21,-.87,v)
          c=mix([99,39,8],[255,179,37],gold)
          c=mix(c,[55,18,8],fade(.88,.985,iris))
          c=mix(c,[255,240,205],fade(.992,1.05,iris))
          c=mix(c,[34,13,9],fade(1.06,.93,pupil))
          c=mix(c,ink,max(fade(.89,1,r),fade(-.015,-.006,lid)))
          const dot=fade(.248,.17,hypot(Math.sign(X)*u+.21,(v-.187)*1.15))
          const glint=fade(.127,.066,hypot(Math.sign(X)*u-.255,(v+.32)*1.15))
          c=mix(c,[255,255,255],max(dot,glint))
          const glow=.14*gold*fade(.99,.84,iris)*fade(.96,1.14,pupil)
          return {color:c.map(a=>(a/255)**2.2),normal:n,emission:[glow,.415*glow,0],metallic:0,roughness:.29}
        }
        const crease=fade(.011,.002,abs(lid))*fade(.035,.061,x)*fade(.213,.18,x)
        c=mix(c,ink,crease)
        shade*=1-.27*fade(1.29,1,r)*fade(.016,0,lid)
        c=mix(c,[248,71,63],.69*fade(1,.25,hypot((x-.175)/.067,(y-.385)/.027)))
        const plate=hypot(x/.156,(y-.18)/.089)
        c=mix(c,[245,190,129],fade(1.028,.966,plate))
        const pout=fade(.008,.003,abs(y-lip(X)))*fade(.071,.052,x)
        const corner=fade(.007,.002,hypot(X-.061+.31*(y-.381),max(0,abs(y-.381)-.009)))
        c=mix(c,ink,max(pout,corner))
      } else if(tag.startsWith('arm')) {
        c=mix([170,43,36],[255,105,76],fade(.335,.642,y+.066*n[1]))
        shade*=1-.22*fade(.015,0,abs(y-.411+.15*(x-.39)))
        c=mix(c,[179,43,36],.57*fade(1,.47,hypot((x-.45)/.016,(y-.467)/.024)))
      } else if(tag.startsWith('leg')) {
        c=mix([161,47,40],[243,104,73],fade(.015,.226,y+.054*n[1]))
        shade*=1-.33*fade(.012,.002,abs(y-.093))
      }
      const light=(.951+brush+.049*n[1])*shade*ao
      return {color:c.map(a=>min(1,a*light/255)**2.2),normal:n,emission,metallic:0,roughness}
    }

    let mesh
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.552,-.06,-.672],max:[.552,1.032,.54]},resolution=.012
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=field.sdf(x,y,z)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1000000}))
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??14000,minNormal:.18,maxPairs:6400000})
      if(status!=='ok') throw new Error('Scuttlet reduction failed: '+status)
      const topology={points,faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Scuttlet',fur:false,bounds,resolution,topology})
      finish(mesh,field,sampleSurface,depth)
      for(const side of [-1,1]) for(const end of [-1,1]) {
        if(!mesh.points.some(([x,y,z])=>x*side>0 && z*end>0 && y===0))
          throw new Error('Ungrounded Scuttlet leg')
      }
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.49,-.05],dist:2.65,pitch:.12,yaw:.5}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const phase=t*tau/2.4
      pup.pose.head={rot:[1.6*sin(phase),2*cos(phase),sin(phase)]}
      pup.pose.armL={rot:[5*sin(phase),0,3*cos(phase)]}
      pup.pose.armR={rot:[5*sin(phase+.5),0,-3*cos(phase)]}
      pup.pose.tail={rot:[1.6*cos(phase),2*sin(phase),0]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:2.4,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      return {...joint,parent:joint.parent===null?null:anchors.indexOf(joint.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    // Blend the spire into the back while keeping the shell lip still.
    const weights=mesh.partTags.map((tag,i)=>{
      if(tag==='tail') {
        const [,y,z]=mesh.points[i], w=fade(.145,.34,axial(y,z))
        return [[puppet.order.indexOf('tail'),w],[puppet.order.indexOf('body'),1-w]]
      }
      return [[puppet.order.indexOf(tag),1]]
    })
    model.meshes[0].weights=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(model.joints.length!==7 || model.meshes[0].weights.some(row=>row.some(([i,w])=>i<0 || i>=7 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Scuttlet skin')
    return model
  }
  return {id:'scuttlet',name:'Scuttlet',seed:42,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
