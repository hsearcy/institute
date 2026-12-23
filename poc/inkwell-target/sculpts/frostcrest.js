const { fade, mix, strokes } = require('./starter-finish')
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
  if(size<points.length*.99) throw new Error('Disconnected Frostcrest part')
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
    joint('body',[0,.735,0])
    joint('head',[0,.967,.034],.11)
    joint('tail',[0,.269,-.176],.093)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.245,.805,0],.105)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.156,.27,0],.137)

    const coat=kind=>({r:[1,2,3,4],kind})
    const ball=(tag,kind,p,r)=>S.ball(p,r,coat(kind),{tag,res:.016})
    const tube=(tag,kind,path,r,end)=>S.tube(path,r,end,coat(kind),{tag,res:.012})
    const bevel=(a,b,k=.009)=>max(a,b,(a+b+k)*.7071)
    function shell(tag,kind,p,r,sd) {
      const part=ball(tag,kind,p,r)
      part.sd=sd
      part.br=hypot(...r)
    }

    // The breast stays full below the cuirass, then narrows into the neck.
    const torso=(x,y,z)=>hypot(x,(z-.036*(y-.48))*.99,.834*max(0,.48-y),max(0,y-.94))
      -.271+.203*max(0,y-.506)
    shell('body','mantle',[0,.595,0],[.28,.53,.28],torso)
    ball('head','face',[0,1.082,.052],[.169,.181,.19])
    const mouth=z=>1.047-.054*(z-.228)-4.2*max(0,z-.316)**2
    shell('head','bill',[0,1.044,.283],[.081,.067,.122],(x,y,z)=>{
      const v=y-mouth(z), t=(z-.218)/.179
      const width=.074-.069*t
      return max(.17-z,z-.397,abs(x)-width,
        .77*abs(x)+v-.06+.053*t,.64*abs(x)-v-.054+.05*t,
        abs(x)+.008*fade(.01,0,abs(v))-width)
    })

    const cheek=(y,z)=>min(y-.984+.63*(z-.113),1.149+.22*(.09-z)-y,
      .145-z-.64*max(0,y-1.06),z-.009-.68*abs(y-1.069))
    const plateEdge=(x,y,front)=>min(y-(front?.543:.59)-.5*x-.8*max(0,x-.158),
      (front?.862:.889)+.28*x-y,.217-x-.38*max(0,y-.761))
    for(const dir of [1,-1]) {
      const front=dir>0
      shell('body',front?'chest':'back',[0,.747,dir*.193],[.24,.218,.155],(X,y,Z)=>{
        const x=abs(X), z=dir*Z, edge=plateEdge(x,y,front)
        const depth=(front?.316:.292)-.2*x-.32*max(0,y-.696)-.315*max(0,.685-y)
        const plane=hypot(.96*x,z)-depth-.009*fade(.03,.012,edge)
        return bevel(plane,max(.047-z,-edge),.013)
      })
    }
    const ribHem=(y,z)=>y-.548-.61*abs(z)
    shell('body','ribs',[0,.72,0],[.31,.197,.28],(x,y,z)=>{
      const h=ribHem(y,z)
      return bevel(torso(x,y,z)-.019-.009*fade(.058,.014,h)+.65*max(0,abs(z)-.14),max(-h,y-.821,abs(z)-.186))
    })
    shell('body','collar',[0,.918,-.107],[.196,.095,.129],(x,y,z)=>
      bevel(torso(x,y,z)-.026,max(z+.019,abs(y-.925+.39*abs(x))-.057)))

    // A swept fan of overlapping pointed tail feathers.
    for(const i of [-2,-1,0,1,2]) {
      const tip=.501-.047*abs(i)
      shell('tail','navy',[.044*i,.21,-.323],[.082,.16,.212],(x,y,z)=>{
        const t=(-z-.141)/(tip-.141)
        return max(-z-tip,z+.117,hypot(x-i*(.037+.007*t),1.2*(y-.101-.204*(1-t)**2-.027*abs(i)*t))
          -.086+.082*t)
      })
    }

    const wingX=y=>.438-.91*(y-.36)**2
    const wingZ=y=>-.016-1.54*max(0,.59-y)**2
    const wingWidth=y=>.061+.053*(y-.57)-.353*max(0,.392-y)
    const wingDepth=y=>.111+.055*(y-.57)-.44*max(0,.449-y)
    const dome=(x,y,z)=>{
      const u=x-.281+.15*(y-.793), h=y-.775+.22*(x-.279)-.084*abs(z)
      const band=abs(x-.202-.195*(y-.79))
      return {h,band,r:hypot(u,.882*z,.714*max(0,h))-.121}
    }

    for(const s of [1,-1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side
      const mirror=([x,y,z])=>[s*x,y,z]
      shell('head','cheek',mirror([.145,1.069,.073]),[.049,.104,.11],(X,y,z)=>
        bevel(hypot(s*X,(z-.058)*.84,(y-1.08)*.81)-.187,-cheek(y,z)))
      ball('head','face',mirror([.084,1.093,.204]),[.042,.04,.029])

      tube('body','strap',[[.154,.842,.173],[.157,.909,.079],[.157,.921,-.049],
        [.154,.862,-.16]].map(mirror),.026,.027)
      for(const dir of [1,-1])
        ball('body','rivet',mirror([.156,.837,dir*(dir>0?.198:.167)]),[.034,.034,.019])
      shell(arm,'flipper',mirror([.351,.554,-.043]),[.162,.333,.181],(X,y,z)=>{
        const w=wingWidth(y), d=max(.006,wingDepth(y))
        return max(y-.861,.298-y,hypot(s*X-wingX(y),(z-wingZ(y))*w/d)-w)
      })
      shell(arm,'blade',mirror([.445,.46,-.058]),[.087,.219,.162],(X,y,z)=>{
        const t=(y-.265)/.408, u=s*X-wingX(y), v=z-wingZ(y)
        const w=max(.006,wingWidth(y)+.019), d=max(.009,wingDepth(y)+.018)
        const border=min(.071-v,.08+v)+.18*max(0,t-.8)-.46*max(0,.34-t)
        return bevel(hypot(u,v*w/d)-w,max(.26-y,y-.673,border,
          -.012-u+.24*max(0,t-.78)),.006)
      })
      for(const lower of [false,true]) {
        shell(arm,lower?'lame':'dome',mirror([.283,.826,0]),[.15,.169,.154],(X,y,z)=>{
          const {h,band,r}=dome(s*X,y,z)
          if(lower) return bevel(r+.31*(h+.054),abs(h+.02)-.044)
          const trim=min(h,band)
          return bevel(r-.021*fade(.046,.02,trim)-.017*fade(.059,.008,band),-h)
        })
      }

      ball(leg,'thigh',mirror([.162,.269,0]),[.114,.187,.148])
      tube(leg,'foot',[[.161,.158,0],[.192,.044,.012]].map(mirror),.059,.066)
      ball(leg,'foot',mirror([.201,.019,.059]),[.104,.04,.124])
      for(const i of [-1,0,1]) {
        const x=.226+.077*i, z=.211-.039*abs(i)-.016*i
        tube(leg,'foot',[[.188,.043,.019],[x,.028,z]].map(mirror),.044,.026)
        tube(leg,'claw',[[x,.031,z],[x+.011+.013*i,.012,z+.045]].map(mirror),.024,.006)
      }
    }
    // Sweep diamond sections [z, x, y, radius] from the brow into three ice points.
    const main=[[.264,.023,1.081,0],[.222,.077,1.133,.031],[.128,.133,1.181,.041],
      [.048,.152,1.2,.038],[-.042,.171,1.245,.033],[-.103,.193,1.324,.018],[-.141,.2,1.378,0]]
    const upper=[[.177,.104,1.174,0],[.089,.128,1.215,.027],
      [.037,.128,1.256,.021],[-.036,.14,1.325,0]]
    const lower=[[.122,.136,1.19,0],[.035,.166,1.185,.03],
      [-.045,.196,1.19,.023],[-.109,.224,1.26,0]]
    function frostBlade(path,x,y,z) {
      let i=1
      while(i<path.length-1 && z<path[i][0]) i++
      const [z0,x0,y0,r0]=path[i-1], [z1,x1,y1,r1]=path[i]
      const t=(z-z0)/(z1-z0)
      const u=x-x0-t*(x1-x0), v=y-y0-t*(y1-y0)
      // Round the arrises slightly so the reducer can keep the pointed facets.
      return .46*(.78*abs(u)+.56*abs(v)+.26*hypot(u,v)-r0-t*(r1-r0))
    }
    shell('head','crest',[0,1.224,.055],[.23,.15,.22],(X,y,z)=>{
      const x=abs(X)
      return min(frostBlade(main,x,y,z),frostBlade(upper,x,y,z),frostBlade(lower,x,y,z))
    })

    let field,mesh
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.56,-.034,-.54],max:[.56,1.406,.44]}, resolution=.01
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(field.sdf(x,y,z),-y)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1750000}))
      const target=options.targetTriangles??14500
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:8000000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Frostcrest reduction failed: '+status)
      const topology={points:points.map(p=>p.slice()),faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Frostcrest',fur:false,bounds,resolution,topology})
      for(const p of mesh.points) if(p[1]<.001) p[1]=0
      mesh.sampleSurface=sampleSurface
    }

    function sampleSurface(p,n) {
      const [X,y,z]=p, x=abs(X)
      const {material,distance}=field.surfaceAt(X,y,z)
      const {kind}=material
      const brush=strokes(B,x+.31*z,y-.49*x,z+.25*y)
      const light=fade(-.93,.86,n[1]+.2*n[2]-.14*n[0]+brush)
      const ramp=(a,b)=>mix(a,b,light)
      const line=(d,w=.004)=>fade(w+.003,w-.002,abs(d))
      const ivory=ramp([154,144,129],[225,220,203])
      const navy=ramp([24,34,53],[63,89,116])
      let c=ramp([60,76,94],[158,175,192]), metallic=.83, roughness=.31
      let shade=1, emission=[0,0,0]
      function ice() {
        c=ramp([26,98,146],[123,211,236])
        metallic=.16
        roughness=.18
        emission=[.007,.052,.085]
      }
      function rim(d) {
        shade*=1-.59*line(d-.021)+.2*line(d-.012)-.31*fade(.009,0,d)
      }
      if(['mantle','navy','face','thigh','flipper'].includes(kind)) {
        metallic=0
        roughness=.78
        let bib=-1
        if(kind==='mantle') bib=z-.085+.048*fade(.5,.22,y)+.02*brush-.61*max(0,y-.85)-.032*fade(.21,.3,x)
        if(kind==='thigh') bib=z+.06+.023*brush
        if(kind==='flipper') bib=wingX(y)-x-.042+.07*(z-wingZ(y))
        c=mix(navy,ivory,fade(-.006,.006,bib))
        if(kind==='face' && z>.166) {
          const u=(x-.086)-.32*(z-.226), v=y-1.094
          const r=hypot(u/.03,v/.029)
          const lid=v-.004-.62*u
          const lens=fade(1.03,.91,r)*fade(.004,-.002,lid)
          const iris=mix([255,202,90],[159,71,20],fade(-.024,.012,v))
          const pupil=fade(.018,.013,hypot(u+.003,v-.001))
          const glint=fade(.006,.003,hypot(u-.005,v-.003))
          c=mix(c,[13,16,28],fade(1.42,1.17,r))
          c=mix(c,mix(iris,[14,13,24],pupil),lens)
          c=mix(c,[255,255,244],glint)
          emission=[.075*lens*(1-pupil)+glint,.03*lens*(1-pupil)+glint,glint]
          roughness-=.56*lens
        }
      }
      if(kind==='foot'||kind==='bill'||kind==='claw'||kind==='strap') {
        metallic=.23
        roughness=.42
        c=ramp([93,52,32],[204,147,73])
        if(kind==='claw') c=ramp([22,19,26],[72,62,62])
        if(kind==='strap') c=ramp([49,31,28],[142,88,53])
        if(kind==='bill') shade*=1-.78*line(y-mouth(z))
      }
      if(kind==='crest') {
        ice()
        shade*=.8+.2*fade(-.35,.7,n[1])+.19*line(x-.207+.43*(1.361-y),.005)
        shade*=1-.29*line(y-1.159+.46*(z-.169),.004)
      }
      if(kind==='cheek') {
        rim(cheek(y,z))
        shade*=.87
      }
      if(kind==='back'||kind==='chest') {
        const front=kind==='chest'
        rim(plateEdge(x,y,front))
        shade*=1+.18*line(x,.006)-.35*line(y-(front?.78:.85)-.46*x)
        if(front && y<.68+.45*x) shade*=.84
      }
      if(kind==='collar') rim(.057-abs(y-.925+.39*x))
      if(kind==='ribs') {
        shade*=.78
        rim(ribHem(y,z))
        shade*=1-.53*line(ribHem(y,z)-.092)
      }
      if(kind==='rivet') rim(.043-hypot(x-.156,y-.837))
      if(kind==='dome'||kind==='lame') {
        const {h,band}=dome(x,y,z)
        if(kind==='lame') {
          shade*=.81
          rim(h+.064)
        } else {
          const d=min(h,band)
          if(d<.033) ice()
          const pin=hypot(x-.256,y-.844)
          shade*=1-.71*line(pin-.013,.003)+.35*fade(.009,.004,pin)
          shade*=1-.54*line(d-.032)+.22*line(d-.01)
        }
      }
      if(kind==='blade') {
        const d=abs(z-wingZ(y))-.098+.28*max(0,.459-y)
        if(d>0) ice()
        shade*=1-.56*line(d)+.24*line(d+.011)
      }
      const clearance=field.sdf(X+.046*n[0],y+.046*n[1],z+.046*n[2])-distance
      shade*=(1+.68*brush)*(1-.39*fade(.045,.004,clearance))
      return {color:c.map(a=>min(1,a*shade/255)**2.2),normal:n,roughness,metallic,emission}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.67,0],dist:3.2,pitch:.1,yaw:.45}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3, rise=.011*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      for(const side of ['L','R']) pup.pose['leg'+side]={pos:[0,-rise,0]}
      pup.pose.head={rot:[2*sin(a-.4),4*cos(a),0]}
      pup.pose.tail={rot:[2*cos(a),1.5*sin(a),0]}
      const roll=1.5+cos(a)
      pup.pose.armL={rot:[3*sin(a-.6),0,roll]}
      pup.pose.armR={rot:[-3*sin(a-.6),0,-roll]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Keep the seven anchors and remap the animation and vertex weights together.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    const idle=model.animations[0]
    if(anchors.length!==7 || anchors.includes(-1) || idle?.name!=='Idle' || !idle.frames.length)
      throw new Error('Incomplete Frostcrest rig')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of idle.frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    // Keep the soles rigid where the weight blend reaches the ground.
    for(const [i,p] of mesh.points.entries()) if(p[1]<.098) skin[i]=weights[i]
    if(skin.some(row=>abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6 ||
      row.some(([i,w])=>i<0 || i>=7 || w<0 || !Number.isFinite(w))))
      throw new Error('Incomplete Frostcrest skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'frostcrest',name:'Frostcrest',seed:157,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
