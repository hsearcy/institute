const { portrait, fade, mix, strokes, finish } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI } = Math

// Keep only the component attached to the torso, as in guardian.js.
function connectedSurface({points,faces}) {
  const parents=points.map((_,i)=>i)
  function root(i) {
    while(parents[i]!==i) i=parents[i]=parents[parents[i]]
    return i
  }
  for(const [a,b,c] of faces) {
    const r=root(a)
    parents[root(b)]=r
    parents[root(c)]=r
  }
  const counts=new Map()
  for(let i=0;i<points.length;i++) counts.set(root(i),(counts.get(root(i))||0)+1)
  const [main,size]=[...counts].sort((a,b)=>b[1]-a[1])[0]
  if(size<points.length*.99) throw new Error('Disconnected Amethytan part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}
module.exports = ({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }

    joint('body',[0,.67,0])
    joint('head',[0,1.244,.12],.157)
    joint('tail',[0,.61,-.177],.143)
    const coat=kind=>({r:[1,2,3,4],kind})
    const stone=S.grp(.009), flesh=S.grp(.035), gems=S.grp(.005)
    const ball=(tag,kind,p,r,g=flesh)=>S.ball(p,r,coat(kind),{tag,res:.024,...g})
    const sweep=(tag,kind,path,r,end,g=flesh)=>S.tube(path,r,end,coat(kind),{tag,res:.024,...g})
    const bevel=(a,b,k)=>max(a,b,.7071*(a+b+k))
    // A shallow pitched face and clipped corners give each shield a raised rim.
    const shell=[]
    function plate(tag,[x,y,z],[w,h,d],tilt=0,slope=0,pitch=0,kind='slate') {
      const block=ball(tag,kind,[x,y,z],hypot(w,h,d)*1.14,stone)
      block.mat.edge=(X,Y,Z)=>block.sd(X,Y,Z,true)
      block.sd=(X,Y,Z,edgeOnly=false)=>{
        const u=X-x, a=abs(u), v=Y-y-u*tilt-slope*(a-w*.48), b=abs(v)
        const edge=max(a-w,b-h,(a/w+.76*b/h-1.33)*min(w,h)*.82)
        if(edgeOnly) return -edge
        const face=abs(Z-z+pitch*v)+.2*a+.09*b-d
        return bevel(edge,face,min(w,h,d)*.38)
      }
      if(kind==='shell') shell.push(block)
    }
    // Use the same hexagonal cross section for the shaft and six termination planes.
    const V=K.V
    function crystal(tag,a,b,r) {
      const axis=V.norm(V.sub(b,a)), length=V.dist(a,b)
      const u=V.norm(V.cross(axis,abs(axis[2])>.8?[0,1,0]:[0,0,1])), v=V.cross(axis,u)
      const solid=ball(tag,'crystal',V.lerp(a,b,.5),hypot(length*.5,r),gems)
      const along=(x,y,z)=>(x-a[0])*axis[0]+(y-a[1])*axis[1]+(z-a[2])*axis[2]
      solid.mat.height=(x,y,z)=>along(x,y,z)/length
      solid.sd=(x,y,z)=>{
        const t=along(x,y,z), dx=x-a[0],dy=y-a[1],dz=z-a[2]
        const p=abs(dx*u[0]+dy*u[1]+dz*u[2]), q=abs(dx*v[0]+dy*v[1]+dz*v[2])
        const rad=max(p,.5*p+.866*q)
        return max(-t,rad-r*(.79+.16*t/length),.76*rad+.65*(t-length))
      }
    }
    function diamond(tag,y,z,w,h,d) {
      const gem=ball(tag,'jewel',[0,y,z],hypot(w,h,d),gems)
      gem.sd=(X,Y,Z)=>max(abs(Z-z)-d,abs(X)+w*abs(Y-y)/h+w*abs(Z-z)/d-w)
    }

    ball('body','plum',[0,.816,0],[.261,.334,.226])
    ball('body','plum',[0,1.086,-.012],[.343,.269,.243])
    ball('body','plum',[0,1.241,.055],[.251,.177,.197])
    ball('body','plum',[0,.776,-.139],[.197,.157,.136])
    plate('body',[0,.64,.108],[.141,.115,.119],0,.38)
    for(const [y,w,z] of [[.76,.137,.175],[.85,.16,.198],[.94,.184,.208]])
      plate('body',[0,y,z],[w,.065,.088],0,.32,-.14,'belly')
    for(const s of [1,-1]) {
      plate('body',[s*.15,1.12,.192],[.155,.132,.146],s*.3,.24,.15,'chest')
      plate('body',[s*.257,1.011,.069],[.078,.104,.135],s*.77)
      plate('body',[s*.177,.692,.036],[.092,.062,.145],s*.64)
    }
    plate('body',[0,1.009,.251],[.076,.076,.077],0,.3)
    diamond('body',1.012,.324,.062,.077,.051)
    for(const [y,w,h,z] of [[.8,.101,.094,-.205],[.947,.12,.099,-.231],
      [1.107,.133,.11,-.252],[1.273,.127,.11,-.197]]) {
      plate('body',[0,y,z],[w,h,.112],0,.41,0,'shell')
      for(const s of [1,-1])
        plate('body',[s*(w+.067),y+.036,z+.08],[.104,h+.009,.124],s*.47,.27,0,'shell')
      crystal('body',[0,y,z-.06],[0,y+.093,z-.171-(y-.8)*.255],w*.48)
    }

    ball('head','face',[0,1.401,.189],[.226,.191,.204])
    ball('head','face',[0,1.34,.302],[.156,.093,.145])
    ball('head','nose',[0,1.362,.437],[.04,.023,.025],stone)
    const visor=(x,y)=>y-1.421-.57*min(x,.108)+.41*max(0,x-.108)
    const helm=ball('head','helm',[0,1.481,.153],.356,stone)
    helm.sd=(X,y,z)=>{
      const x=abs(X)
      const dome=(hypot(x/.239,(y-1.418)/.193,(z-.159)/.262)-1)*.223
      return bevel(dome,-visor(x,y)-.64*max(0,.312-z),.013)
    }
    plate('head',[0,1.523,.334],[.089,.085,.084],0,.26,.41,'helm')
    diamond('head',1.526,.412,.045,.067,.035)
    crystal('head',[0,1.54,.112],[0,1.777,.058],.068)
    for(const s of [1,-1]) {
      plate('head',[s*.176,1.404,.139],[.051,.074,.104],s*.44)
      crystal('head',[s*.081,1.529,.116],[s*.157,1.709,.061],.051)
      crystal('head',[s*.151,1.482,.165],[s*.249,1.61,.146],.038)

      const arm=s>0?'armL':'armR',leg=s>0?'legL':'legR'
      joint(arm,[s*.337,1.19,0],.145)
      joint(leg,[s*.161,.587,0],.143)
      sweep(arm,'plum',[[s*.321,1.196,0],[s*.463,.927,.022],[s*.528,.653,.161]],.135,.087)
      plate(arm,[s*.401,1.194,-.006],[.16,.158,.206],-s*.23,.14)
      plate(arm,[s*.389,1.241,.096],[.131,.13,.144],-s*.28,.22)
      plate(arm,[s*.409,1.026,.048],[.098,.118,.118],-s*.5,.23)
      crystal(arm,[s*.405,1.242,.092],[s*.537,1.525,.111],.085)
      crystal(arm,[s*.481,1.192,.054],[s*.605,1.312,.102],.046)
      crystal(arm,[s*.349,1.217,.2],[s*.423,1.329,.292],.044)
      plate(arm,[s*.514,.803,.106],[.13,.161,.154],-s*.211,.19,.43,'cuff')
      crystal(arm,[s*.566,.779,.111],[s*.635,1.053,.116],.064)
      crystal(arm,[s*.58,.705,.153],[s*.694,.875,.164],.045)
      crystal(arm,[s*.534,.781,.226],[s*.56,.925,.249],.036)
      ball(arm,'plum',[s*.521,.578,.192],[.117,.121,.101])
      sweep(arm,'plum',[[s*.463,.601,.216],[s*.4,.556,.261],[s*.409,.496,.258]],.051,.032)
      sweep(leg,'plum',[[s*.168,.591,-.015],[s*.259,.365,.083],[s*.275,.13,-.006]],.132,.099)
      plate(leg,[s*.222,.523,.036],[.121,.149,.151],-s*.306,.21,.26)
      plate(leg,[s*.268,.21,.016],[.128,.133,.14],-s*.064,.18,-.28,'greave')
      plate(leg,[s*.26,.351,.146],[.089,.101,.092],0,.23,0,'knee')
      ball(leg,'slate',[s*.278,.073,.074],[.146,.104,.171])
      for(const i of [-1,0,1]) {
        const x=.533+i*.067, z=.248-i*.027
        sweep(arm,'plum',[[s*x,.559,z],[s*x,.502,z+.022]],.044,.037,stone)
        sweep(arm,'claw',[[s*x,.511,z+.041],[s*(x-.008),.45,z+.055],[s*(x-.052),.402,z+.047]],.033,.007,stone)
        const toe=.298+i*.099, front=.234-.032*abs(i)-.015*i
        sweep(leg,'slate',[[s*(toe-.012),.073,.123],[s*toe,.061,front]],.066,.061,stone)
        sweep(leg,'claw',[[s*toe,.061,front+.021],[s*(toe+.019),.025,front+.11]],.05,.011,stone)
      }
    }
    const tail=[[0,.62,-.135,.164],[0,.543,-.316,.153],[-.03,.423,-.479,.132],
      [-.107,.362,-.62,.113],[-.224,.319,-.726,.092],[-.361,.302,-.777,.078],[-.476,.302,-.802,.067]]
    for(let i=1;i<tail.length;i++) {
      const [x,y,z,r]=tail[i], prev=tail[i-1]
      sweep('tail','plum',[prev.slice(0,3),[x,y,z]],prev[3],r)
      ball('tail','ridge',[x,y-.013,z],[r*1.065,r*1.03,r*1.065],stone)
      plate('tail',[x,y+.047,z-.034],[r*1.07,r*.88,r*1.11],.29,.16,-.38,'shell')
      crystal('tail',[x,y+r*.65,z-.058],[x-.031,y+r+.096,z-r*.81-.045],r*.36)
    }
    for(const [x,y,z,r] of [[-.774,.345,-.966,.084],[-.682,.48,-.836,.056],
      [-.68,.212,-.794,.053],[-.583,.369,-1.048,.055]])
      crystal('tail',[-.458,.301,-.805],[x,y,z],r)

    const eyes=portrait(.096,1.413,.047,.048,[125,51,190])
    const depth=(x,y,z)=>1.43*eyes.depth(x,y)*fade(.278,.346,z)

    let mesh,field
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.79,-.046,-1.122],max:[.76,1.835,.544]}, resolution=.017
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(field.sdf(x,y,z),-y)
        return d<0?min(-.00014,d):max(.00014,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1500000}))
      if(raw.points.length-raw.faces.length/2!==2) throw new Error('Open or bridged Amethytan surface')
      const target=options.targetTriangles??15000
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:8000000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Amethytan reduction failed: '+status)
      const topology=connectedSurface({points,faces:triangles})
      const edges=new Map()
      for(const f of triangles) for(let i=0;i<3;i++) {
        const a=f[i], b=f[(i+1)%3], key=min(a,b)*points.length+max(a,b)
        edges.set(key,(edges.get(key)||0)+1)
      }
      if(topology.faces.length!==target||points.length-edges.size+target!==2||[...edges.values()].some(n=>n!==2))
        throw new Error('Invalid Amethytan mesh topology')
      mesh=K.model.fromSculpt(S,{name:'Amethytan',fur:false,bounds,resolution,topology})
      finish(mesh,field,sampleSurface,depth)
    }

    function sampleSurface([X,y,z],n,ao) {
      const x=abs(X), {material,tag}=field.surfaceAt(X,y,z-depth(X,y,z))
      const {kind}=material
      const brush=strokes(B,x+.29*z+.022*sin(y*14),y-.52*x,z+.21*y)
      const light=fade(-.85,.92,n[1]+.29*n[2]-.17*n[0]+brush)
      const ink=[39,26,48], lilac=[223,176,255]
      const gold=mix([141,85,47],[219,156,82],light)
      const plum=mix([50,34,59],[101,69,92],light)
      const h=y+brush*.019
      let c=mix([47,51,72],[108,128,150],light), roughness=.65, glow=0
      let shade=ao*(.84+.5*brush)
      function fissure(distance,width=.007) {
        const halo=fade(width+.021,width,distance), core=fade(width+.005,width-.004,distance)
        c=mix(c,[113,53,156],.66*halo)
        c=mix(c,lilac,core)
        glow=.088*halo+.068*core
      }
      if(material.edge) {
        const edge=material.edge(X,y,z)
        c=mix(c,ink,.49*fade(.019,.002,edge))
        c=mix(c,[171,184,200],.26*fade(.012,.002,abs(edge-.026))*light)
      }
      if(kind==='shell') {
        let a=1,b=1
        for(const block of shell) {
          const d=block.sd(X,y,z)
          if(d<a) {b=a;a=d}
          else b=min(b,d)
        }
        c=mix(c,ink,.76*fade(.034,.004,b-a))
        fissure(b-a,.009)
      }
      if(kind==='chest') {
        const u=h-1.1
        const line=.104+.44*u+.028*fade(.027,.043,u)-.025*fade(-.011,-.027,u)
        fissure(min(x,abs(x-line)+max(0,-u-.042)) + max(0,.249-z))
      }
      if(kind==='cuff') {
        const u=h-.81
        fissure(abs(x-.514+.14*u-.52*abs(u+.024))+max(0,.193-z-.42*u),.005)
      }
      if(kind==='greave'||kind==='knee') {
        const edge=abs(h-.255-.51*abs(x-.26))
        fissure(edge+max(0,.097-z),.004)
      }
      if(kind==='helm') {
        const edge=visor(x,y)
        c=mix(c,[135,153,178],fade(.017,.003,abs(edge-.018))*fade(.19,.31,z))
        const setting=x+.67*abs(y-1.526)
        c=mix(c,ink,fade(.067,.045,setting)*fade(.35,.395,z))
      }
      if(kind==='plum'||kind==='ridge') c=plum
      if(kind==='ridge') c=mix(plum,[158,107,86],.84*fade(.4,-.92,n[1]))
      if(kind==='belly'||kind==='claw') {
        c=kind==='belly'?gold:mix(gold,[137,82,49],.26)
        roughness=.48
        if(kind==='belly') {
          const seam=abs((h-.68-.32*x+.045)%.09-.045)
          c=mix(c,[112,59,46],.58*fade(.015,.003,seam))
        }
      }
      if(kind==='face') {
        const bib=fade(1.369,1.324,h+.21*x)*fade(.21,.343,z)
        c=mix(plum,gold,bib)
        const cheek=hypot(x-.155,y-1.366)
        c=mix(c,[187,99,105],.58*fade(.061,.006,cheek))
        const spots=min(hypot(x-.152,y-1.361),hypot(x-.173,y-1.379)*1.19,hypot(x-.182,y-1.351)*1.54)
        c=mix(c,[255,193,132],fade(.013,.006,spots)*fade(.248,.29,z))
        const lip=abs(y-1.313-3.9*x*x)
        c=mix(c,ink,fade(.009,.003,lip)*fade(.087,.071,x)*fade(.377,.405,z))
        c=mix(c,ink,eyes.shadow(x,y)*fade(.256,.31,z))
        if(z>.294) {
          const eye=eyes.paint(X,y,n)
          if(eye) {
            const iris=fade(1,.81,hypot((x-.096)/.047,(y-1.413)/.048))
            return {...eye,roughness:.27,color:mix(c.map(v=>(v*shade/255)**2.2),eye.color,iris)}
          }
        }
      }
      if(kind==='nose') {
        c=mix([32,19,39],[80,56,67],light)
        roughness=.34
      }
      if(kind==='crystal'||kind==='jewel') {
        const t=kind==='crystal'?material.height(X,y,z):.55+4*(y-(tag==='body'?1.012:1.526))
        const value=fade(.21,1,t+.12*brush)
        const facet=fade(-.81,.91,n[1]-.61*n[0]+.35*n[2])
        c=mix([63,20,132],[125,57,220],.61*facet+.39*value)
        c=mix(c,lilac,.36*facet*value+.54*fade(.69,1,t))
        roughness=.23-.076*value
        glow=.12+.125*value
        shade=(.72+.28*ao)*(.94+.33*brush)
      }
      return {color:c.map(v=>min(1,v*shade/255)**2.2),normal:n,roughness,metallic:0,
        emission:[.49*glow,.105*glow,glow]}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.9,0],dist:4.2,pitch:.11,yaw:.37}})
    for(const name in parts) parts[name].ids=tags[name]

    const duration=4.8
    function pose(t,dt,pup) {
      const a=t*2*PI/duration, rise=.012*sin(a)+.002*sin(2*a-.35)
      pup.pose.body={pos:[0,rise,0]}
      for(const s of [1,-1]) {
        const side=s>0?'L':'R'
        pup.pose['leg'+side]={pos:[0,-rise,0]}
        pup.pose['arm'+side]={rot:[-2+1.8*sin(a-.65*s),s*2,s*(1.6+1.3*sin(a))]}
      }
      pup.pose.head={rot:[1.6*sin(a-.6),2.8*cos(a),.7*sin(a)]}
      pup.pose.tail={rot:[1.3*sin(a+.7),9*sin(a),.8*cos(a)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    const names=['body','head','tail','armL','armR','legL','legR']
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||!model.animations[0]?.frames.length) throw new Error('Incomplete Amethytan rig')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:0}))
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(mesh.points.some(([,y],i)=>y<=.17&&!mesh.partTags[i].startsWith('leg')))
      throw new Error('Amethytan limb clearance')
    const soles=new Set()
    for(const [i,[x,y]] of mesh.points.entries()) if(y===0) {
      const leg=x>0?'legL':'legR'
      if(mesh.partTags[i]!==leg) throw new Error('Invalid boot tag')
      soles.add(leg)
      skin[i]=[[names.indexOf(leg),1]]
    }
    if(soles.size!==2||model.joints.length!==7||skin.some(row=>!row.length||
      row.some(([i,w])=>!names[i]||w<0||!Number.isFinite(w))||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Invalid Amethytan skin')
    model.meshes[0].weights=skin
    return model
  }
  return { id: 'amethytan', name: 'Amethytan', seed: 108, build: seed => build(seed), model: (seed, options = {}) => build(seed, options) }
}
