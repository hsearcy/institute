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
  if(size<points.length*.99) throw new Error('Disconnected Clangor part')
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
    joint('body',[0,.43,0])
    joint('head',[0,.787,.036],.21)
    joint('tail',[0,.425,-.157],.11)
    for(const s of [1,-1]) {
      const arm=s>0?'armL':'armR'
      joint(arm,[s*.25,.686,0],.18)
      weightZones.push({a:'head',b:arm,center:[s*.21,.786,0],radius:.15})
    }
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.13,.333,0],.165)

    const V=K.V
    const coat=(kind,detail)=>({r:[1,2,3,4],kind,detail})
    const ball=(tag,kind,p,r,detail)=>S.ball(p,r,coat(kind,detail),{tag,res:.019})
    const tube=(tag,kind,path,r,end)=>S.tube(path,r,end,coat(kind),{tag,res:.016})
    const bevel=(a,b,k=.009)=>max(a,b,(a+b+k)*.7071)
    function shell(tag,kind,p,r,sd,detail) {
      const part=ball(tag,kind,p,r,detail)
      part.sd=sd
      part.br=hypot(...r)
    }
    function boss(tag,p,axis,r) {
      const stud=ball(tag,'boss',p,r,{p,axis,r})
      stud.sd=(x,y,z)=>{
        const h=V.dot(V.sub([x,y,z],p),axis)
        const u=hypot(x-p[0]-h*axis[0],y-p[1]-h*axis[1],z-p[2]-h*axis[2])
        return bevel(u-r,abs(h)-r*.45,.008)
      }
    }

    // The dome continues down the back as a flared neck guard.
    const dome=(x,y,z)=>hypot(x,(z-.035)*.94,max(0,y-.978))-.222-.11*max(0,.935-y)
    const brow=x=>.922+.235*min(.15,x)
    const opening=(x,y,z)=>min(brow(x)-y,.165-x-.067*fade(.87,.816,y),z-.056)
    shell('head','helm',[0,.989,.035],[.24,.22,.26],(X,y,z)=>{
      const x=abs(X)
      return bevel(dome(x,y,z),max(opening(x,y,z),.747+.082*fade(.19,-.14,z)-y))
    })
    ball('head','mask',[0,.885,.066],[.207,.171,.184])
    shell('head','band',[0,.98,.135],[.24,.07,.17],(X,y,z)=>{
      const edge=brow(abs(X))
      return bevel(dome(X,y,z)-.016,max(edge-y,y-edge-.065,.021-z),.008)
    })
    shell('head','strap',[0,1.067,.035],[.049,.178,.275],(X,y,z)=>
      bevel(dome(X,y,z)-.028,max(abs(X)-.045,.887+.59*abs(X)-y),.008))
    for(const angle of [0,.37,.74,1.11,1.48,1.85,2.22,2.59,2.96])
      ball('head','stud',[0,.978+.25*sin(angle),.035+.266*cos(angle)],.016)
    shell('head','brass',[0,1.235,.035],[.075,.075,.027],(x,y,z)=>
      hypot(hypot(x,y-1.235)-.048,z-.035)-.019)
    for(const s of [-1,1]) {
      const mirror=([x,y,z])=>[s*x,y,z]
      for(const a of [.4,.84]) ball('head','stud',mirror([.237*sin(a),brow(.237*sin(a))+.033,.035+.252*cos(a)]),.016)
      boss('head',mirror([.231,.937,.03]),[s,0,0],.065)
      tube('head','brass',[[.175,1.068,.039],[.225,1.079,.045],[.254,1.103,.054],
        [.267,1.143,.07],[.25,1.205,.095]].map(mirror),t=>.008+.048*(1-t*t),0)
      tube('head','bronze',[[.186,1.072,.04],[.201,1.08,.044]].map(mirror),.065,.06)
    }

    // Cuirass, gorget and the arched iron fire door.
    ball('body','joint',[0,.685,0],[.207,.18,.161])
    ball('body','bronze',[0,.578,0],[.216,.23,.164])
    shell('body','plate',[0,.642,0],[.265,.195,.203],(x,y,z)=>{
      const side=hypot(x,1.32*z,max(0,y-.679)*1.49)-.256+.26*max(0,.66-y)
      const hem=.488+.041*fade(.03,.217,abs(x))+.033*fade(0,-.14,z)
      return bevel(side,hem-y,.019)
    })
    const collar=(x,z)=>.744-.067*max(0,z/.2)+.55*x*x
    shell('body','collar',[0,.74,0],[.24,.105,.207],(x,y,z)=>
      bevel(hypot(x,z*1.29)-.268,abs(y-collar(x,z))-.033))
    const arch=(x,y)=>max(x-.149,y-.616+.405*x,.401+.356*x-y)
    const door=(x,y)=>.234-.24*x-.17*abs(y-.514)
    shell('body','grate',[0,.51,.169],[.16,.119,.08],(X,y,z)=>{
      const x=abs(X), slot=abs(x-.051*Math.round(x/.051))
      const vent=min(.015-slot,-arch(x,y)-.033,.012)
      return bevel(arch(x,y),max(.093-z,z-door(x,y)+max(0,vent)),.012)
    })
    shell('body','belt',[0,.421,0],[.225,.048,.17],(x,y,z)=>
      bevel(hypot(x,1.29*z)-.221,abs(y-.408-.189*abs(x))-.034))
    ball('body','joint',[0,.357,0],[.187,.104,.133])
    for(let i=0;i<8;i++) {
      const angle=i*PI/4, a=sin(angle), b=cos(angle), w=i%2?.075:.096
      const edge=(x,y,z)=>max(abs(x*b-z*a)-w+.12*(y-.3),y-.396,
        (i===0?.224:.269)+.47*abs(x*b-z*a)-y)
      shell('body','tasset',[.171*a,.321,.153*b],[.14,.11,.14],(x,y,z)=>
        bevel(edge(x,y,z),abs(x*a+z*b-.14-.033*abs(a)-.33*(.38-y))-.034,.012),edge)
    }

    // Alternate the planes of the links. Their ends overlap at each weld.
    for(const [i,y,z,dy,dz] of [[0,.384,-.202,.84,.54],[1,.306,-.264,.72,.69],[2,.249,-.346,.41,.912],[3,.223,-.441,.1,.995]]) {
      shell('tail','chain',[0,y,z],[.065,.087,.088],(x,Y,Z)=>{
        const u=abs((Y-y)*dy+(Z-z)*dz), v=(Z-z)*dy-(Y-y)*dz
        const a=i%2?x:v, b=i%2?v:x
        return hypot(hypot(max(0,u-.027),a)-.034,b)-.017
      })
    }

    for(const s of [-1,1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side
      const mirror=([x,y,z])=>[s*x,y,z]
      tube(arm,'joint',[[.218,.695,0],[.367,.505,-.021]].map(mirror),.106,.078)
      ball(arm,'iron',mirror([.363,.516,-.016]),.085)
      // Sloped pauldrons with two overlapping rolled edges.
      for(const [cx,cy,r] of [[.31,.627,.108],[.299,.69,.14]]) {
        const height=(x,y)=>.416*(x-cx)+.909*(y-cy)+.041
        shell(arm,'pauldron',mirror([cx,cy,0]),[r+.026,.162,r+.023],(X,y,z)=>{
          const h=height(s*X,y), u=.909*(s*X-cx)-.416*(y-cy)
          const d=hypot(u,z*.93,max(0,h-.042))-r-.018*fade(.05,.033,h)
          return bevel(d,-h,.011)
        },height)
      }
      ball(arm,'bronze',mirror([.255,.676,.104]),.061)
      boss(arm,mirror([.255,.676,.147]),[0,0,1],.05)

      // Turned bracer with two heavy ferrules and a hot wrist seam.
      const forearm=(x,y,z)=>.185*(x-.403)-.902*(y-.408)+.391*(z-.042)
      shell(arm,'bracer',mirror([.405,.401,.037]),[.146,.15,.16],(X,y,z)=>{
        const x=s*X, h=forearm(x,y,z)
        const r=hypot(x-.403-.185*h,y-.408+.902*h,z-.042-.391*h)
        const rim=.113-abs(h)
        return bevel(r-.104-.016*fade(.048,.032,rim)-.04*h,-rim)
      },forearm)
      const fist=mirror([.434,.279,.132])
      S.box(fist,[.099,.088,.092],coat('iron'),{tag:arm,rd:.045,res:.017})
      for(let i=0;i<4;i++) {
        const dx=(i-1.5)*.046
        S.box(mirror([.434+dx,.248+.17*abs(dx),.187-.13*abs(dx)]),[.024,.063,.052],
          coat('finger'),{tag:arm,rd:.019,res:.016})
      }
      ball(arm,'thumb',mirror([.34,.271,.178]),[.043,.061,.062])
      shell(arm,'guard',mirror([.434,.302,.215]),[.109,.067,.056],(X,y,z)=>{
        const u=abs(s*X-.434), h=y-.292-.18*u
        return bevel(max(u-.098,abs(h)-.042),abs(z-.231+.23*u)-.034,.013)
      })
      for(const dx of [-.061,0,.061])
        ball(arm,'stud',mirror([.434+dx,.296+.18*abs(dx),.264-.23*abs(dx)]),.016)

      ball(leg,'joint',mirror([.165,.288,.038]),[.085,.058,.103])
      tube(leg,'joint',[[.132,.341,.002],[.18,.189,.017]].map(mirror),.093,.079)
      ball(leg,'iron',mirror([.165,.259,0]),[.095,.082,.093])
      const knee=(x,y)=>max(abs(x-.18)-.065,abs(y-.209)+.47*abs(x-.18)-.072)
      shell(leg,'knee',mirror([.18,.209,.088]),[.082,.08,.067],(X,y,z)=>
        bevel(knee(s*X,y),abs(z-.087)+.29*abs(s*X-.18)-.056,.014),knee)
      shell(leg,'shin',mirror([.188,.122,0]),[.104,.096,.092],(X,y,z)=>{
        const r=hypot(s*X-.19+.16*(y-.12),z)
        return bevel(r-.081-.012*fade(.125,.16,y),abs(y-.112)-.071)
      })
      const boot=(x,z)=>.352*(x-.194)+.936*(z-.048)
      shell(leg,'boot',mirror([.194,.047,.048]),[.137,.088,.174],(X,y,z)=>{
        const u=.936*(s*X-.194)-.352*(z-.048), v=boot(s*X,z)
        const instep=.111-.28*v-.013*fade(.02,0,abs(v-.073))
        return bevel(hypot(u,max(0,abs(v)-.059))-.099,max(-y-.029,y-instep),.043)
      },boot)
    }

    let field,mesh
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.594,-.0495,-.572],max:[.594,1.348,.363]}, resolution=.0135
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(field.sdf(x,y,z),-y)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1300000}))
      const target=options.targetTriangles??14500
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:8000000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Clangor reduction failed: '+status)
      const topology={points:points.map(p=>p.slice()),faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Clangor',fur:false,bounds,resolution,topology})
      for(const p of mesh.points) if(p[1]<.001) p[1]=0
      mesh.sampleSurface=sampleSurface
    }

    function sampleSurface(p,n) {
      const [X,y,z]=p, x=abs(X)
      const {material,distance}=field.surfaceAt(X,y,z)
      const {kind,detail}=material
      const brush=strokes(B,x+.31*z,y-.49*x,z+.25*y)
      const light=fade(-.93,.86,n[1]+.2*n[2]-.14*n[0]+brush)
      const ramp=(a,b)=>mix(a,b,light)
      const iron=ramp([39,36,40],[110,117,127])
      const brass=ramp([102,60,33],[236,189,107])
      const bronze=ramp([73,36,30],[188,122,77])
      const dark=ramp([24,18,25],[66,59,60])
      let c=iron, emission=[0,0,0], metallic=.65, shade=1
      const rim=(base,d,w)=>mix(dark,mix(brass,base,fade(w-.004,w+.004,d)),fade(.001,.008,d))
      function ember(t) {
        c=mix([255,76,8],[255,209,75],t)
        emission=[1,.065+.39*t,.002+.05*t]
        metallic=0
      }
      if(['brass','strap','band','collar','stud','guard'].includes(kind)) c=brass
      if(kind==='bronze'||kind==='belt') c=bronze
      if(kind==='joint'||kind==='mask') c=dark
      if(kind==='thumb') c=rim(iron,abs(y-.265+.24*(z-.17)),.012)
      if(kind==='chain') c=mix(iron,dark,.32)
      if(kind==='stud') c=mix(brass,[255,237,172],.22)
      if(kind==='band'||kind==='strap'||kind==='stud'&&y>.9) {
        const angle=Math.atan2(x,(z-.035)*.94)
        const arc=Math.atan2(y-.978,(z-.035)*.94)
        const d=x<.046?hypot(x,.25*(arc-.37*Math.round(arc/.37))):
          hypot(.24*min(abs(angle-.4),abs(angle-.84)),y-brow(x)-.033)
        const button=ramp([105,54,28],[255,216,134])
        c=mix(c,mix(button,[58,29,18],fade(.009,.014,d)),fade(.022,.016,d))
      }
      if(kind==='strap') shade*=.54+.46*fade(.045,.035,x)
      if(kind==='band') shade*=.56+.44*fade(.034,.022,abs(y-brow(x)-.032))
      if(kind==='helm') {
        const h=y-.747-.082*fade(.19,-.14,z)
        shade*=1-.52*fade(.009,0,abs(h-.026))
        shade*=1-.38*fade(.064,.042,x)
      }
      if(kind==='mask'&&z>.153) {
        const u=x-.098, v=y-.893
        const d=max(hypot(u,v*1.12)-.047,v-.017-.365*u)
        const shine=fade(.004,-.005,d), core=fade(0,-.032,d)
        c=mix(mix(dark,[5,10,19],fade(.028,.007,d)),[78,242,255],shine)
        emission=[.06*shine+.35*core,.9*shine+.1*core,shine]
        metallic=.24
      }
      if(kind==='boss') {
        const {p:center,axis,r}=detail
        const d=V.len(V.cross(V.sub(p,center),axis))/r
        c=mix(brass,bronze,fade(.53,.6,d))
        c=mix(c,brass,fade(.66,.76,d))
        shade*=1-.51*fade(.11,.03,abs(d-.6))
      }
      if(kind==='plate') {
        c=z>0?bronze:iron
        const h=y-.488-.041*fade(.03,.217,x)-.033*fade(0,-.14,z)
        if(z<0) c=rim(c,h,.023)
        if(z>0) shade*=1-.62*fade(.692,.72,y)
        shade*=1-.36*fade(.007,.001,x)
      }
      if(kind==='collar'||kind==='belt') {
        const angle=Math.atan2(x,z)
        const h=y-(kind==='belt'?.408+.189*x:collar(x,z))
        const rivet=hypot(.21*sin(angle*8)/8,h)
        if(rivet<.014) c=mix(brass,dark,fade(.007,.013,rivet))
        shade*=1-.42*fade(.024,.033,abs(h))
      }
      if(kind==='grate') {
        const edge=-arch(x,y), u=abs(x-.051*Math.round(x/.051))
        c=rim(mix(iron,bronze,.57),edge,.019)
        const d=min(.016-u,edge-.033)
        if(d>0) ember(fade(0,.016,d)*fade(.096,.015,abs(y-.511)))
        else emission=[.42*fade(-.013,0,d),.034*fade(-.013,0,d),0]
      }
      if(kind==='tasset') {
        c=rim(iron,-detail(X,y,z),.022)
        const angle=Math.atan2(x,z)
        const u=hypot(x,z)*abs(sin(angle-PI/4*Math.round(angle*4/PI)))
        const rivet=hypot(u-.044,y-.339)
        if(rivet<.014) c=mix(brass,dark,fade(.007,.013,rivet))
      }
      if(kind==='pauldron') {
        const seam=x-.237+.27*(y-.694)
        c=rim(iron,detail(x,y),.039)
        if(seam<.019) c=mix(brass,dark,fade(.009,.019,seam))
      }
      if(kind==='bracer') {
        const h=detail(x,y,z), d=.113-abs(h)
        c=rim(iron,d,.038)
        shade*=1-.45*fade(.01,.003,abs(d-.038))
        if(abs(h-.063)<.009) ember(.18)
      }
      if(kind==='guard') {
        const d=y-.25-.18*abs(x-.434)
        c=rim(iron,d,.04)
        if(d<.014) ember(.16)
        else shade*=1-.45*fade(.009,.002,abs(d-.042))
      }
      if(kind==='finger') {
        const line=abs(x-.434-.046*Math.round((x-.434)/.046))
        shade*=.39+.61*fade(0,.01,line)
      }
      if(kind==='knee') {
        c=rim(iron,-detail(x,y),.019)
        shade*=1-.3*fade(.007,.001,abs(y-.215+.44*abs(x-.18)))
      }
      if(kind==='shin') c=rim(iron,.184-y,.026)
      if(kind==='boot') {
        const v=detail(x,z)
        c=mix(dark,iron,fade(.016,.024,y))
        shade*=1-.57*fade(.013,.003,abs(v-.073))-.31*fade(.009,.002,abs(v-.126))
      }
      const clearance=field.sdf(X+.058*n[0],y+.058*n[1],z+.058*n[2])-distance
      shade*=.87*(1+.71*brush)*(1-.39*fade(.053,.002,clearance))
      const patina=fade(.68,.81,B.n3(35*x,36*y,43*z))
      if(metallic>.5) c=mix(c,[124,76,52],patina*.33)
      return {color:c.map(a=>min(1,a*shade/255)**2.2),normal:n,roughness:.38+.06*patina,metallic,emission}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.65,0],dist:3,pitch:.1,yaw:.45}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3, rise=.011*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      for(const side of ['L','R']) pup.pose['leg'+side]={pos:[0,-rise,0]}
      pup.pose.head={rot:[2*sin(a-.4),3*cos(a),0]}
      pup.pose.tail={rot:[3*cos(a),9*sin(a),0]}
      pup.pose.armL={rot:[3*sin(a-.6),0,1.6*cos(a)]}
      pup.pose.armR={rot:[-3*sin(a-.6),0,-1.6*cos(a)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Keep the seven anchors and remap the animation and vertex weights together.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    // Keep the soles rigid where the weight blend reaches the ground.
    for(const [i,p] of mesh.points.entries()) if(p[1]===0) skin[i]=weights[i]
    if(model.joints.length!==7 || skin.some(row=>!row.length || row.some(([i,w])=>i<0 || i>=7 || w<0 || !Number.isFinite(w))))
      throw new Error('Incomplete Clangor skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'clangor',name:'Clangor',seed:102,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
