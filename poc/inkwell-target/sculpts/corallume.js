const { fade, mix, strokes, finish, portrait } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, atan2, round, PI } = Math

// Discard only tiny enclosed components left by the overlapping layers.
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
  if(size<points.length*.99) throw new Error('Disconnected Corallume part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

const cream=[248,240,229], coral=[244,169,158], mint=[168,221,209], gold=[230,184,76]
const eyes=portrait(.088,.932,.038,.045,[24,88,165])
const sides=[1,-1]
const names=['body','head','tail','armL','armR','legL','legR']
const side=s=>s>0?'L':'R'

// Fold the brooch into ten triangular facets, from the tip to the valley.
function facet(x,y) {
  const a=atan2(x,y), t=abs(a-round(a*5/(2*PI))*2*PI/5)
  return hypot(x,y)*(cos(t)+1.46*sin(t))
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
    joint('body',[0,.425,0])
    joint('head',[0,.71,0],.155)
    joint('tail',[0,.342,-.13],.09)
    for(const s of sides) joint('arm'+side(s),[s*.218,.618,0],.11)
    for(const s of sides) joint('leg'+side(s),[s*.137,.276,0],.14)

    const flesh=S.grp(.058)
    function ball(tag,p,r,kind='skin') {
      return S.ball(p,r,{r:[1,2,3,4],kind},{tag,res:.018,...(kind==='skin'?flesh:{})})
    }
    function tube(tag,path,r,end,kind='skin') {
      return S.tube(path,r,end,{r:[1,2,3,4],kind},{tag,res:.016,...(kind==='skin'?flesh:{})})
    }
    ball('body',[0,.411,0],[.223,.191,.176])
    ball('body',[0,.594,0],[.204,.232,.163])
    ball('head',[0,.895,.006],[.213,.224,.181])
    tube('head',[[0,1.005,0],[0,1.235,-.018]],.129,.046)
    ball('tail',[0,.319,-.141],[.087,.079,.076])
    for(const s of sides) {
      tube('head',[[s*.133,.956,0],[s*.307,1.021,0]],.102,.039)
      const arm='arm'+side(s), leg='leg'+side(s)
      tube(arm,[[s*.192,.648,0],[s*.28,.56,.006],[s*.373,.499,.01],[s*.452,.489,.005]],.092,.033)
      tube(leg,[[s*.131,.286,0],[s*.164,.081,.002]],.109,.071)
      ball(leg,[s*.179,.052,.036],[.081,.048,.107])
      ball(leg,[s*.214,.039,.076],[.043,.029,.058])
    }

    // Project jewelry onto the bare skin before adding the cloth.
    const bare=S.modelSource().field
    function surface(x,y,s=1) {
      let lo=0, hi=.28
      for(let i=0;i<15;i++) {
        const z=(lo+hi)/2
        if(bare.sdf(x,y,s*z)<0) lo=z
        else hi=z
      }
      return [x,y,s*lo]
    }
    function pearl(tag,p,r) {
      ball(tag,p,r,'pearl')
    }
    for(const [y,r] of [[1.224,.01],[1.192,.012],[1.166,.013]])
      pearl('head',surface(0,y),r)
    for(const y of [1.217,1.176,1.131,1.006,.946,.886,.83,.777,.722,.655,.594,.533,.474,.417,.372])
      pearl(y>.7?'head':'body',surface(0,y,-1),.011+.01*fade(.46,0,abs(y-.8)))
    for(const s of sides) {
      for(const [x,y,r] of [[.184,.968,.017],[.229,.984,.015],[.268,1.002,.012],[.301,1.018,.009],
        [.133,.795,.013],[.156,.767,.011]]) {
        pearl('head',surface(s*x,y),r)
        if(y>.9) pearl('head',surface(s*x,y,-1),r)
      }
      for(const [x,y,r] of [[.306,.586,.017],[.343,.55,.015],[.385,.524,.012],[.423,.506,.009]])
        pearl('arm'+side(s),surface(s*x,y),r)
      for(const [x,y,r] of [[.172,.242,.018],[.18,.187,.015],[.184,.143,.012],[.185,.108,.009]])
        pearl('leg'+side(s),surface(s*x,y),r)
    }

    for(const s of sides) {
      const band=Array.from({length:25},(_,i)=>{
        const a=i*PI/24, y=1.041+.037*sin(a)+.014*sin(5*a)
        let lo=0, hi=.26
        for(let j=0;j<14;j++) {
          const r=(lo+hi)/2
          if(bare.sdf(s*r*sin(a),y,r*cos(a))<0) lo=r
          else hi=r
        }
        return [s*lo*sin(a),y,lo*cos(a)]
      })
      tube('head',band,.012,.01,'gold')
      function sprig(...path) {
        tube('head',path.map(([x,y])=>{
          const [,,z]=surface(x,y)
          return [s*x,y,max(z-.001,.117-.32*x)]
        }),.012,.009,'gold')
      }
      sprig([0,1.09],[.026,1.116],[.035,1.133])
      sprig([.05,1.067],[.086,1.094],[.107,1.152])
      sprig([.086,1.094],[.072,1.125])
      sprig([.103,1.07],[.142,1.088],[.162,1.114])
    }
    tube('head',[1.045,1.093,1.135,1.166].map(y=>surface(0,y)),.015,.009,'gold')
    pearl('head',surface(0,1.077).map((v,i)=>i===2?v+.014:v),.027)
    pearl('head',surface(0,1.045,-1),.022)

    // Ruffle folds grow deeper toward each hem. Leave the belly open between the hip panels.
    const fold=(a,collar)=>cos((collar?18:16)*a)
    for(const collar of [true,false]) for(const upper of [false,true]) {
      const layer=ball('body',[0,collar?.695:.365,0],[.37,.14,.27],upper?'coral':collar?'ivory':'mint')
      layer.sd=(x,y,z)=>{
        const a=atan2(abs(x),abs(z)*1.24), f=fold(a,collar)
        const r=hypot(x,z*1.24)
        const h=sin(a)**2
        if(collar) {
          const edge=(upper?.204:.215)+.105*h+.013*f
          const mid=(upper?.704:.659)+.08*h+.015*f*fade(.175,.28,r)+.28*(r-.24)
          return hypot(max(0,r-edge,.15-r),max(0,abs(y-mid)-.009))-.019
        }
        const top=.437+.038*h, t=top-y
        const hem=(upper?.075:.148)+.021*h+.014*f
        const width=.218+(upper?.76:.57)*t+(.006+.092*t)*f
        return hypot(max(0,r-width,.186-r),max(0,-t,t-hem),max(0,.235*(.385+1.16*t-a)))-.016
      }
    }
    for(const s of sides) {
      for(const strand of sides) {
        const path=Array.from({length:41},(_,i)=>{
          const a=.36+(PI-.72)*i/40, r=.226+strand*.006*sin(24*a)
          return [s*r*sin(a),.449+.038*sin(a)**2+strand*.007*cos(24*a),r*cos(a)/1.24]
        })
        tube('body',path,.011,.011,'gold')
      }
      for(const face of sides)
        ball('body',[s*.08,.464,face*.17],.016,'gold')
    }

    const cy=.604
    const frame=ball('body',[0,cy,.175],[.128,.128,.059],'gold')
    frame.sd=(x,y,z)=>hypot(max(0,(facet(x,y-cy)-.102)*.56),max(0,abs(z-.163)-.031))-.012
    const star=ball('body',[0,cy,.207],[.098,.098,.052],'gem')
    star.sd=(x,y,z)=>{
      const d=facet(x,y-cy)
      return max(.55*(d-.091),.185-z,.8*(z-.246+.36*d))
    }
    for(let i=0;i<5;i++) {
      const a=i*2*PI/5
      for(const s of sides) {
        const t=a+s*.41
        ball('body',[.084*sin(t),cy+.084*cos(t),.184],.016,'gold')
        pearl('body',[.084*sin(t),cy+.084*cos(t),.201],.01)
      }
      ball('body',[.113*sin(a),cy+.113*cos(a),.19],.014,'gold')
    }

    const mouth=(x,y)=>max(hypot(x,(y-.883)*.93)-.047,y-.864-3.7*x*x)
    const depth=(x,y,z)=>fade(.09,.14,z)*(eyes.depth(x,y)-.007*fade(.004,-.009,mouth(x,y)))
    function sample([X,y,z],n,ao) {
      const x=abs(X), a=atan2(x,abs(z)*1.24)
      const brush=strokes(B,x+.04*sin(y*9),y,z)
      const h=y+.05*brush, u=x+.05*brush
      const {material:{kind}}=field.surfaceAt(X,y,z)
      const front=fade(.025,.15,z)
      const pale=fade(.222,.062,u)*(.22+.78*front)
      let c=mix(coral,cream,pale)
      let roughness=.49, metallic=0, emission=[.019,.011,.008]
      function paint(color,t) { c=mix(c,color,t) }
      const arm=fade(.218,.292,u)*fade(.72,.57,h)
      const tip=max(fade(1.13,1.264,h),fade(.218,.322,u)*fade(.844,.97,h),
        arm*fade(.283,.433,u),fade(.193,.066,h))
      paint(cream,.33*max(arm,fade(.32,.13,h),fade(.16,.28,u)*fade(.885,.99,h)))
      paint(mint,tip)
      paint([250,109,117],.80*front*fade(1.3,0,hypot((u-.123)/.063,(h-.873)/.038)))
      if(z>.09 && y>.8) {
        const v=(y-.932)/.045, dx=(x-.088)/.038, r=hypot(dx,v)
        const ink=[46,26,46]
        paint([155,64,50],eyes.shadow(x,y))
        paint([116,60,49],fade(.005,.001,abs(y-1.008+9*(x-.087)**2))*fade(.026,.012,abs(x-.087)))
        const lashes=max(fade(.006,.002,abs(y-.938-23*(x-.123)**2))*fade(.149,.14,x),
          fade(.005,.001,abs(y-.95-.86*(x-.122)))*fade(.144,.134,x))
        paint(ink,lashes*fade(.11,.124,x))
        const smile=mouth(x,y)
        paint([79,31,40],fade(.004,0,smile))
        paint([255,133,131],fade(-.001,-.006,smile)*fade(.005,-.001,y-.844+10*x*x))
        const mask=fade(1.06,.95,r)
        const light=max(fade(.32,.21,hypot(Math.sign(X)*dx+.29,v-.32)),
          fade(.18,.09,hypot(Math.sign(X)*dx-.32,v+.39)))
        paint(mix([19,62,138],[80,218,247],fade(.4,-.81,v)),mask)
        paint([10,21,58],mask*fade(.71,.57,hypot(dx+.08,v-.104)))
        paint(ink,mask*fade(.77,.97,r+.1*v))
        paint([255,255,255],light)
        roughness-=.25*mask
        emission=mix(emission,[.006+light*.55,.017+light*.55,.043+light*.55],mask)
      }
      if(kind==='ivory'||kind==='coral'||kind==='mint') {
        const f=fold(a,y>.55)
        const dye=kind==='ivory'?cream:kind==='coral'?[249,135,122]:[125,219,201]
        c=mix(dye,[255,248,217],.27*fade(-.48,1,f+brush))
      }
      if(kind==='gold') {
        c=mix([155,80,19],gold,fade(-.69,.5,n[1]+brush))
        metallic=.55
        roughness=.30
      }
      if(kind==='gem') {
        c=mix([74,199,217],[11,135,167],fade(.01,.09,facet(x,y-cy))*.65)
        paint([174,255,247],.74*fade(-.46,.52,n[0]+n[1]))
        emission=[.011,.155,.142]
        roughness=.22
      }
      if(kind==='pearl') {
        c=mix([226,177,167],cream,fade(-.81,.26,n[1]+brush))
        paint([255,255,255],fade(.5,.86,n[1]-.5*n[0]))
        emission=[.060,.051,.042]
        roughness=.24
      }
      const shade=(.79+.2*brush-.11*max(0,n[1])-.055*front)*ao
      return {color:c.map(v=>min(1,v*shade/255)**2.2),normal:n,roughness,metallic,emission}
    }
    let mesh,field
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.518,-.035,-.266],max:[.518,1.33,.287]}, resolution=.0117
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=field.sdf(x,y,z)
        return d<0?min(-.00012,d):max(.00012,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1800000}))
      const target=options.targetTriangles ?? 14500
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:8000000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Corallume reduction failed: '+status)
      const topology=connectedSurface({points,faces:triangles})
      const edges=new Map()
      for(const f of triangles) for(let i=0;i<3;i++) {
        const a=f[i], b=f[(i+1)%3], key=min(a,b)*points.length+max(a,b)
        edges.set(key,(edges.get(key)||0)+1)
      }
      if(topology.faces.length!==target||[...edges.values()].some(n=>n!==2)||
        topology.points.length-edges.size+target!==2)
        throw new Error('Open, disconnected or perforated Corallume mesh')
      mesh=K.model.fromSculpt(S,{name:'Corallume',fur:false,bounds,resolution,topology})
      finish(mesh,field,sample,depth)
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.64,0],dist:3,pitch:.1,yaw:.4}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3.2, rise=.009*sin(2*a)+.002*sin(4*a)
      pup.pose.body={pos:[0,rise,0]}
      for(const s of sides) {
        pup.pose['leg'+side(s)]={pos:[0,-rise,0]}
        pup.pose['arm'+side(s)]={rot:[s*4*sin(a),0,s*5*sin(2*a-.7)]}
      }
      pup.pose.head={rot:[2*sin(2*a-.4),3*sin(a),3*cos(a)]}
      pup.pose.tail={rot:[4*cos(2*a),9*sin(a-.5),2*cos(a)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3.2,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips})
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||!model.animations[0]?.frames.length) throw new Error('Incomplete Corallume rig')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:0}))
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    // Keep only the seven anchors. Ink Studio also exports a cell for each part.
    const weights=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    const soles=new Set()
    for(const [i,[x,y]] of mesh.points.entries()) if(y===0) {
      const leg=x>0?'legL':'legR'
      if(mesh.partTags[i]!==leg) throw new Error('Invalid foot tag')
      soles.add(leg)
      skin[i]=[[names.indexOf(leg),1]]
    }
    if(soles.size!==2||model.joints.length!==7||model.joints.some((j,i)=>j.name!==names[i])||skin.some(row=>!row.length||
      row.some(([i,w])=>!names[i]||w<0||!Number.isFinite(w))||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Invalid Corallume skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'corallume',name:'Corallume',seed:317,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
