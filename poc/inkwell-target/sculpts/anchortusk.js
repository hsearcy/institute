const { fade, mix, strokes, finish, portrait } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI } = Math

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
  if(size<.99*points.length) throw new Error('Detached Anchortusk part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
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
    joint('body',[0,.64,0])
    joint('head',[0,1.016,.122],.104)
    joint('tail',[0,.36,-.173],.127)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.288,.94,0],.125)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.166,.395,0],.11)

    const coat=(kind,edge)=>({r:[1,2,3,4],kind,edge})
    const ball=(tag,kind,p,r,k=.004,edge)=>S.ball(p,r,coat(kind,edge),{tag,k,res:.016})
    const tube=(tag,kind,path,r,end,k=.005)=>S.tube(path,r,end,coat(kind),{tag,k,res:.015})
    const bevel=(a,b,k=.008)=>max(a,b,(a+b+k)*.7071)
    function shell(tag,kind,p,r,sd,edge) {
      const part=ball(tag,kind,p,r,.002,edge)
      part.sd=sd
      part.br=hypot(...r)
    }

    const eyes=portrait(.089,1.202,.032,.023,[52,96,127])
    const lid=(x,y)=>y-.22*(abs(x)-.089)
    const depth=(x,y,z)=>eyes.depth(x,lid(x,y))*fade(.22,.27,z)
    const brow=x=>1.218+.026*sin(min(PI,abs(x)*16))
    const dome=(x,y,z)=>hypot(x,.96*(max(y,1.191)-1.191),.88*(z-.121))-.184
    const rim=(x,y,z)=>min(y-1.052,max(y-brow(x),.211-z+.26*(1.18-y)))
    ball('body','hide',[0,1.005,.058],[.18,.188,.185],.036)
    ball('head','face',[0,1.166,.161],[.173,.173,.177],.025)
    ball('head','hide',[0,1.056,.234],[.135,.083,.112],.026)
    shell('head','helm',[0,1.225,.12],[.202,.18,.23],(x,y,z)=>
      bevel(dome(x,y,z)-.011*fade(.037,.012,rim(x,y,z)),-rim(x,y,z)),rim)
    shell('head','brass',[0,1.314,.118],[.029,.096,.235],(x,y,z)=>
      bevel(dome(x,y,z)-.017,max(abs(x)-.024,1.239-y-.132*fade(.088,-.027,z))))
    for(const [y,z] of [[1.263,.328],[1.337,.276],[1.383,.193],[1.396,.104],[1.36,-.01]])
      ball('head','stud',[0,y,z],.012)
    ball('head','nose',[0,1.157,.395],[.051,.028,.032])
    ball('head','nose',[0,1.144,.397],[.028,.022,.029],.012)

    // The lower cuirass carries the anchor in relief. Its arms follow the barrel.
    const barrel=(x,y,z)=>hypot(x,1.04*(z-.012),.83*(y-.713))-.261
    const hem=x=>.765-.46*abs(x)
    const collar=(x,y,z)=>y-1.017+.39*max(0,z)-.21*abs(x)
    ball('body','hide',[0,.524,0],[.241,.222,.211])
    shell('body','iron',[0,.702,.01],[.27,.335,.26],barrel)
    shell('body','chest',[0,.862,.004],[.31,.243,.29],(x,y,z)=>
      bevel(hypot(x,1.06*z,1.24*(y-.849))-.299,hem(x)-y,.014),(x,y)=>y-hem(x))
    shell('body','collar',[0,1.002,.03],[.249,.166,.284],(x,y,z)=>
      bevel(hypot(x,z*.79)-.243,abs(collar(x,y,z))-.038))
    const anchor=(x,h)=>{
      const y=.655+(h-.647)*1.06
      const ring=abs(hypot(x,y-.721)-.018)-.008
      const bar=max(x-.05,abs(y-.682)-.011)
      const stem=max(x-.011,abs(y-.645)-.063)
      const arc=max(abs(hypot(x,y-.675)-.092)-.011,.036+y-.675)
      const fluke=max(abs(x-.078)-.023+.81*max(0,y-.613),abs(y-.623)-.025)
      return min(ring,bar,stem,arc,fluke)
    }
    shell('body','anchor',[0,.656,.254],[.104,.11,.044],(x,y,z)=>
      bevel(anchor(abs(x),y),max(.2-z,barrel(x,y,z)-.017),.005))

    const belt=(x,y,z)=>y-.543+.18*z-.11*abs(x)
    shell('body','belt',[0,.54,0],[.265,.104,.25],(x,y,z)=>
      bevel(hypot(x,z*1.07)-.257,abs(belt(x,y,z))-.037))
    const buckle=(x,y)=>max(abs(x)-.105,abs(y-.495-.32*abs(x))-.042)
    shell('body','brass',[0,.504,.235],[.113,.092,.052],(x,y,z)=>
      bevel(buckle(x,y),abs(z-.237)-.035+.21*abs(x)))
    for(const dir of [1,-1]) for(let i=0;i<(dir>0?1:3);i++) {
      const front=dir>0, tip=front?.266:.305+.076*i
      const edge=(x,y)=>min((front?.103:.144-.165*max(0,.465-y))-abs(x),y-tip-(front?.59:.22)*abs(x),tip+(front?.247:.142)-y)
      shell('body','trim',[0,tip+.106,dir*(front?.213:.303)],[.15,.16,.102],(x,y,z)=>
        bevel(-edge(x,y),abs(z*dir-(front?.209:.4-.053*i)+.31*abs(x)+(front?.19:.73)*(y-tip))-.039),edge)
    }

    // A scalloped steel sail with a broad root and a thin trailing edge.
    const sail=(y,z)=>min(y-.721-.47*(-z-.215),1.165+.05*(z+.31)-y,
      .516+z-.104*fade(.12,0,abs(y-1.077))-.076*fade(.095,0,abs(y-.905)),
      z+.511-.25*abs(y-.983))
    shell('body','fin',[0,.946,-.313],[.067,.246,.204],(x,y,z)=>
      bevel(max(abs(x)-.059-.124*(z+.16),z+.147),-sail(y,z)),(x,y,z)=>sail(y,z))
    tube('tail','hide',[[0,.406,-.125],[0,.306,-.261],[0,.236,-.406],[0,.197,-.523]],.144,.074,.024)

    const tilt=(x,y)=>.9*(y-.928)+.436*(x-.313)
    const meridian=(x,y)=>.9*(x-.313)-.436*(y-.928)
    const cuff=(x,y,z)=>y-.475+.21*(z-.086)-.13*(x-.45)
    const guard=(x,y,z)=>min(cuff(x,y,z),.226+.38*(x-.445)-cuff(x,y,z))
    const ankle=(x,z)=>.081+.041*fade(.006,.127,z)-.24*abs(x-.214)
    const greave=(x,y,z)=>min(y-ankle(x,z),.227+.23*abs(x-.21)-y)
    const knee=(x,y)=>.078-max(abs(x-.206),.78*abs(y-.25)+.57*abs(x-.206))

    for(const s of [1,-1]) {
      const arm=s>0?'armL':'armR',leg=s>0?'legL':'legR'
      const at=([x,y,z])=>[s*x,y,z]
      ball('head','muzzle',at([.061,1.102,.34]),[.073,.064,.078],.006)
      ball('head','brass',at([.187,1.211,.156]),[.017,.038,.038])
      ball('head','stud',at([.203,1.211,.156]),.018)
      tube('head','ivory',[[.079,1.08,.363],[.092,.992,.397],[.093,.916,.401],[.085,.863,.394]].map(at),.031,.017)
      ball('head','brass',at([.086,.874,.395]),[.026,.014,.026])
      tube('body','fluke',[[.025,.795,.262],[.082,.811,.323],[.14,.845,.347],[.182,.916,.363]].map(at),.034,.007)
      tube('body','fluke',[[.145,.865,.349],[.182,.916,.363]].map(at),.023,.005)

      tube('body','fluke',[[.131,.872,.349],[.166,.881,.352]].map(at),.009,.022)
      for(const a of [.28,.613,.947,1.27,1.62,2.11,2.59,2.985]) {
        const x=.247*sin(a), z=.311*cos(a)
        ball('body','stud',at([x,1.017-.39*max(0,z)+.21*x,z]),.014)
      }
      for(const [x,y,z] of [[.159,.663,.209],[.2,.629,.165],[.171,.704,-.183],[.207,.667,-.14]])
        ball('body','rivet',at([x,y,z]),.013)
      for(const a of [.57,1.05,1.52,2,2.55,2.91]) {
        const x=.255*sin(a), z=.239*cos(a)
        ball('body','stud',at([x,.543-.18*z+.11*x,z]),.013)
      }
      ball('body','stud',at([.071,.519,.257]),.012)
      for(let i=0;i<3;i++) {
        const tip=.329+i*.059
        const edge=(x,y,z)=>min(.105+.081*fade(-.07,-.185,z)-abs(.65*x-.76*abs(z)-.062),
          y-tip-.25*(.289-x),tip+.114-y)
        shell('body','trim',at([.211,tip+.055,0]),[.126,.077,.215],(X,y,z)=>
          bevel(-edge(s*X,y,z),abs(.76*s*X+.65*abs(z)-.221+.37*(y-tip)-.048*fade(-.08,-.235,z))-.042),edge)
      }
      // The swept tips dip below the centre of the fan.
      shell('tail','fan',at([.106,.153,-.564]),[.145,.104,.185],(X,y,z)=>{
        const x=s*X, u=x-.108, v=z+.558+.58*u+.99*u*u
        return hypot(u*.273,v*.435,y-.161+.41*u+.64*u*u-.17*v)-.049+.19*max(0,u-.045)
      })

      tube(arm,'hide',[[.279,.94,0],[.393,.698,-.02],[.441,.524,.062]].map(at),.109,.076,.018)
      ball(arm,'hide',at([.377,.734,-.02]),[.099,.122,.099],.028)
      tube(arm,'leather',[[.357,.801,-.014],[.369,.777,-.021]].map(at),.104,.102)
      for(let i=0;i<3;i++) {
        const r=.158-.014*i
        const edge=(x,y)=>tilt(x,y)+.057*i-.23*abs(x-.298)+.049
        const border=(x,y)=>i===0?min(edge(x,y),abs(meridian(x,y)+.091)+.008):edge(x,y)
        shell(arm,'trim',at([.313,.927-.035*i,0]),[.19,.186,.184],(X,y,z)=>{
          const x=s*X,u=meridian(x,y),v=tilt(x,y)+.057*i
          return bevel(hypot(u,.92*z,max(0,v))-r-.016*fade(.043,.018,border(x,y)),-edge(x,y),.011)
        },border)
      }
      ball(arm,'stud',at([.258,.975,.161]),.018)
      for(const [x,y,z] of [[.314,1.008,.144],[.403,.947,.14],[.453,.99,0],[.314,1.008,-.144],[.403,.947,-.14]])
        ball(arm,'rivet',at([x,y,z]),.022)
      shell(arm,'guard',at([.44,.596,.039]),[.137,.162,.167],(X,y,z)=>{
        const x=s*X,h=cuff(x,y,z)
        const width=.086+.097*h+.02*fade(.049,.023,h)+.01*fade(.15,.202,h)
        return bevel(hypot(x-.45+.135*h,z-.096+.453*h)-width,-guard(x,y,z),.012)
      },guard)
      for(const [x,y,z] of [[.394,.612,.122],[.407,.502,.173],[.5,.558,.139]])
        ball(arm,'stud',at([x,y,z]),.013)
      ball(arm,'hide',at([.443,.433,.12]),[.084,.086,.082])
      shell(arm,'knuckles',at([.463,.442,.154]),[.08,.085,.078],(X,y,z)=>
        bevel(hypot(s*X-.463,(z-.147)*1.15)-.072,abs(y-.424+.24*(s*X-.463))-.052))
      for(const x of [.439,.481]) ball(arm,'rivet',at([x,.403,.209]),.013)
      tube(arm,'hide',[[.394,.449,.132],[.356,.406,.161],[.358,.375,.171]].map(at),.036,.02)
      for(let i=-1;i<=1;i++) {
        const a=.452+i*.044
        tube(arm,'hide',[[a,.405,.138],[a-.008,.354+.011*abs(i),.162],[a-.035,.317+.012*abs(i),.181]].map(at),.032,.019,.003)
      }

      tube(leg,'hide',[[.155,.409,0],[.206,.242,.021],[.216,.079,.012]].map(at),.113,.082,.017)
      shell(leg,'greave',at([.213,.158,0]),[.128,.123,.142],(X,y,z)=>{
        const x=s*X,h=y-ankle(x,z)
        return bevel(hypot(x-.214,.93*z)-.091-.016*fade(.061,.02,h)-.016*fade(.144,.233,y),-greave(x,y,z))
      },greave)
      shell(leg,'trim',at([.206,.25,.105]),[.094,.109,.078],(X,y,z)=>
        bevel(-knee(s*X,y),max(.047-z,z-.161-.46*knee(s*X,y)),.012),knee)
      for(const x of [.154,.258]) ball(leg,'rivet',at([x,.25,.171]),.013)
      ball(leg,'hide',at([.224,.05,.082]),[.104,.067,.149],.012)
      for(let i=-1;i<=1;i++) {
        const a=.241+.069*i
        shell(leg,'toe',at([a,.047,.158]),[.087,.063,.162],(X,y,z)=>{
          const u=s*X-a-(.28+.19*i)*(z-.158)
          return hypot(u,(y-.021)*1.08,(z-.158)*.396)-.059+.011*abs(i)*fade(.167,.29,z)
        })
      }
    }

    let field,mesh
    function sample([X,y,z],n,ao) {
      const x=abs(X)
      const {kind,edge}=field.surfaceAt(X,y,z-depth(X,y,z)).material
      const brush=strokes(B,x+.26*z,y-.38*x,z+.27*y)
      const light=.88+.135*n[1]+.035*n[2]+.86*brush
      const iron=[75,86,98], brass=[186,142,74], slate=[122,143,166], ivory=[239,232,216], deep=[39,48,59]
      let c=iron, metallic=.56, roughness=.34, shade=1
      function gold(t=1) {
        c=mix(c,brass,t)
        metallic+=t*(.63-metallic)
        roughness+=t*(.31-roughness)
      }
      function line(d) { shade*=1-.47*fade(.008,.001,abs(d)) }
      function trim(d,w) {
        gold(fade(w+.005,w-.005,d))
        line(d-w)
        line(d)
      }
      if(['hide','fan','toe','face','muzzle','nose','ivory'].includes(kind)) {
        c=slate
        shade*=.78
        metallic=0
        roughness=.73
        if(kind==='face') {
          const v=lid(x,y)
          c=mix(c,[73,40,31],fade(.236,.29,z)*eyes.shadow(x,v)*2.8)
          if(z>.249) {
            const eye=eyes.paint(X,v,n)
            if(eye) return eye
          }
        }
        if(kind==='nose') {
          c=deep
          shade*=1-.72*fade(.012,.004,hypot(x-.026,1.55*(y-1.154)-.35*(x-.026)))
          roughness=.39
        }
        if(kind==='ivory') { c=ivory; shade=.98; roughness=.38 }
        if(kind==='muzzle') {
          c=mix([192,160,123],ivory,fade(1.035,1.134,y+.019*brush))
          for(const [u,v] of [[.04,1.101],[.068,1.093],[.094,1.086],[.053,1.117],[.084,1.111],[.106,1.103]])
            c=mix(c,[67,48,39],fade(.007,.002,hypot(x-u,y-v+.43*(x-u)))*fade(.356,.391,z))
        }
        if(kind==='fan') {
          const v=z+.558+.58*(x-.108)
          shade*=1-.25*fade(.014,.002,abs(abs(v)-.028))*fade(.025,.126,x)
        }
      }
      if(kind==='belt'||kind==='leather') {
        c=[84,54,41]
        metallic=0
        roughness=.66
        if(kind==='belt') line(abs(belt(x,y,z))-.028)
      }
      if(['brass','collar','stud','anchor'].includes(kind)) gold()
      if(kind==='rivet') {
        metallic=.61
        roughness=.32
        shade*=1.24-.46*fade(.49,.08,abs(n[2]))
      }
      if(kind==='stud') shade*=.77+.54*fade(.05,.74,n[1])
      if(kind==='knuckles') line(y-.384+.24*(x-.463))
      if(kind==='helm') {
        trim(edge(x,y,z),.026)
        line(x-.049)
      }
      if(kind==='trim') trim(edge(x,y,z),y>.73?.028:.018)
      if(kind==='collar') line(abs(collar(x,y,z))-.03)
      if(kind==='anchor') {
        line(anchor(x,y))
        shade*=1.12
      }
      if(kind==='iron') {
        shade*=1-.46*fade(.012,0,anchor(x,y))*fade(.18,.23,z)
      }
      if(kind==='chest') {
        line(edge(x,y,z)-.014)
        line(edge(x,y,z))
        shade*=1+.17*fade(.01,.035,edge(x,y,z))
        line(abs(x)-.009)
        const seam=y-.929+.49*x
        shade*=1-.41*fade(.009,.001,abs(seam))*fade(.018,.085,x)*fade(-.12,-.23,z)
      }
      if(kind==='fluke') shade*=1.38
      if(kind==='fin') {
        line(edge(x,y,z)-.016)
        line(min(abs(y-.954+.21*(z+.33)),abs(y-.865+.35*(z+.31))))
        shade*=.87+.32*fade(.032,.01,edge(x,y,z))
      }
      if(kind==='guard') {
        const h=cuff(x,y,z)
        trim(min(edge(x,y,z),.219-h-.87*max(0,.051-abs(x-.455))),.033)
        line(.218-h-.87*max(0,.051-abs(x-.455)))
        line(h-.012)
      }
      if(kind==='greave') {
        gold(fade(.012,.024,edge(x,y,z)))
        line(edge(x,y,z)-.021)
      }
      return {color:c.map(v=>min(1,v*light*shade*ao/255)**2.2),normal:n,metallic,roughness,emission:[0,0,0]}
    }

    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.605,-.04,-.767],max:[.605,1.46,.491]},resolution=.013
      const sdf=(x,y,z)=>field.sdf(x,y,z-depth(x,y,z))
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(.015-y,sdf(x,y,z))
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1300000}))
      const target=options.targetTriangles??14500
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:8000000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Anchortusk reduction failed: '+status)
      const topology={points,faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Anchortusk',fur:false,bounds,resolution,topology})
      finish(mesh,{sdf},sample,()=>0)
      for(const leg of ['legL','legR']) {
        if(!mesh.points.some((p,i)=>mesh.partTags[i]===leg && p[1]===0)) throw new Error('Ungrounded '+leg)
      }
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.7,0],dist:3.6,pitch:.1,yaw:.45}})
    for(const name in parts) parts[name].ids=tags[name]
    const duration=3.8
    function pose(t,dt,pup) {
      const a=t*2*PI/duration, rise=.011*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      for(const side of ['L','R']) pup.pose['leg'+side]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.6*sin(a-.4),1.7*cos(a),0]}
      pup.pose.tail={rot:[1.7*cos(a),8*sin(a-.5),0]}
      pup.pose.armL={rot:[2.6*sin(a-.6),0,1.8*sin(a)]}
      pup.pose.armR={rot:[-2.6*sin(a-.6),0,-1.8*sin(a)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Remove cell joints from both the skeleton and its animation.
    const names=Object.keys(parts)
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      return {...joint,parent:joint.parent===null?null:anchors.indexOf(joint.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    for(const [i,p] of mesh.points.entries()) if(p[1]===0) skin[i]=weights[i]
    if(model.joints.length!==7 || model.joints.map(j=>j.name).join()!=='body,head,tail,armL,armR,legL,legR' ||
      skin.some(row=>row.some(([i,w])=>i<0 || i>=7 || !Number.isFinite(w) || w<0) ||
        abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6)) throw new Error('Incomplete Anchortusk skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'anchortusk',name:'Anchortusk',seed:143,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
