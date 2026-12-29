const { fade, mix, strokes, finish } = require('./starter-finish')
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
  if(size<points.length*.99) throw new Error('Disconnected Geocrag part')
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
    joint('body',[0,.53,0])
    joint('head',[0,.91,.084],.163)
    joint('tail',[0,.367,-.212],.167)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.273,.829,.014],.16)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.16,.354,0],.181)

    const V=K.V, solids=[]
    const coat={r:[1,2,3,4]}
    function add(solid,kind) {
      solid.kind=kind
      solids.push(solid)
      return solid
    }
    const ball=(tag,p,r,kind='plum')=>add(S.ball(p,r,coat,{tag,g:1,k:.022,res:.02}),kind)
    const sweep=(tag,path,r,end,kind='plum')=>add(S.tube(path,r,end,coat,{tag,g:1,k:.022,res:.02}),kind)

    // Clip corners and bevel all three sets of edges. A sloped face lets each course lap the next.
    function plate(tag,[cx,cy,cz],[w,h,d],roll=0,pitch=0,chevron=0,kind='stone') {
      const part=add(S.box([cx,cy,cz],[w,h,d],coat,{tag,g:2,k:.005,res:.02}),kind)
      const breast=kind==='ochre', shield=tag==='body'&&cz<-.09
      const curve=breast ? .93 : .19, bulge=breast ? .35 : .16
      part.br+=.055
      part.sd=(x,y,z)=>{
        const u=x-cx
        const notch=breast&&cy>.75 ? .032*fade(.085,0,abs(u)) : 0
        const v=y-cy-roll*u-chevron*(abs(u)-.4*w)+notch
        const a=abs(u)/w,b=abs(v)/h
        const c=abs((z-cz-pitch*v)/d+curve*a*a*Math.sign(cz))
        const corner=shield ? (a+.63*b-1.25)*w : (a+b-1.57)*min(w,h)*.8
        return max((a-1)*w,(b-1)*h,(c+bulge*(b*b-.42)-1)*d,corner,
          (a+c-1.63)*min(w,d)*.82,(b+c-1.69)*min(h,d)*.82,
          (a+b+c-2.13)*min(w,h,d)*.74,(a*a+b*b+c*c-1.62)*min(w,h,d)*.3)
      }
      return part
    }
    // A hexagonal shaft with a pyramidal termination. The forehead stone has two pointed ends.
    function gem(tag,a,b,r,cut=.56,flat=1) {
      const axis=V.norm(V.sub(b,a)), length=V.dist(a,b)
      const v=V.norm(V.cross([1,0,0],axis)), u=V.cross(axis,v)
      const part=add(S.ball(V.lerp(a,b,.5),length*.5+r,coat,{tag,g:3,k:.003,res:.014}),'gem')
      part.profile=(x,y,z)=>{
        const dx=x-a[0],dy=y-a[1],dz=z-a[2]
        const dot=q=>dx*q[0]+dy*q[1]+dz*q[2]
        const t=dot(axis)/length, U=dot(u), W=dot(v)/flat
        const side=flat>1.3 ? abs(U)+abs(W) : max(abs(U),.5*abs(U)+.866*abs(W))
        const width=r*min(.72+.28*t/cut,(1-t)/(1-cut))
        return {t,U,W,side,width,cut}
      }
      part.sd=(x,y,z)=>{
        const {t,side,width}=part.profile(x,y,z)
        return max(-t*length,(side-width)*flat,(t-1)*length)
      }
    }

    ball('body',[0,.619,-.013],[.254,.345,.223])
    ball('body',[0,.797,.006],[.284,.201,.21])
    ball('body',[0,.925,.063],[.198,.141,.166])
    for(const [y,w,h,z,pitch] of [
      [.408,.161,.107,.124,.56],[.502,.195,.081,.177,.28],
      [.602,.2,.079,.195,.06],[.697,.21,.074,.192,-.11],[.792,.235,.098,.172,-.31]
    ]) plate('body',[0,y,z],[w,h,.079],0,pitch,.225,'ochre')

    // Stagger the joints around the sides of the shell.
    for(const [y,z,w,h,pitch,r] of [
      [.406,-.192,.11,.093,-.53,.029],[.534,-.245,.129,.092,-.26,.038],
      [.685,-.267,.142,.099,-.04,.046],[.846,-.249,.144,.103,.24,.054],
      [1.003,-.193,.128,.102,.51,.059]
    ]) {
      plate('body',[0,y,z],[w,h,.093],0,pitch)
      gem('body',[0,y-.016,z-.061],[0,y+.067,z-.102-r*2.21],r,.56,1.22)
      for(const s of [-1,1]) {
        plate('body',[s*(w+.04),y-.016,z+.076],[.094,h+.013,.115],-.23*s,pitch)
        plate('body',[s*(w+.069),y-.029,z+.209],[.069,h,.134],-.43*s,pitch)
      }
    }
    sweep('tail',[[0,.377,-.167],[0,.282,-.394],[0,.237,-.551],[0,.232,-.727]],.132,.051)
    for(const [y,z,r,pitch] of [[.343,-.393,.112,1],[.299,-.504,.092,.54],[.279,-.604,.078,.22],[.272,-.687,.062,.04]]) {
      plate('tail',[0,y,z],[r,r*.64,.075],0,pitch)
      gem('tail',[0,y+.024,z],[0,y+r*.96,z-.047],r*.27)
    }
    gem('tail',[0,.232,-.695],[0,.272,-.898],.067,.47)

    ball('head',[0,1.077,.124],[.229,.194,.214])
    ball('head',[0,1.028,.183],[.209,.131,.166])
    ball('head',[0,.997,.31],[.149,.08,.121],'muzzle')
    ball('head',[0,1.028,.424],[.047,.028,.029],'nose')
    const cap=ball('head',[0,1.117,.108],[.245,.194,.271],'stone')
    const dome=cap.sd
    cap.g=2
    cap.k=.005
    cap.sd=(x,y,z)=>{
      const a=abs(x), rim=1.122+.44*min(a,.133)-.77*max(0,a-.133)-.42*max(0,.28-z)-y
      const shell=dome(x,y,z)
      return max(shell,rim,(shell+rim+.018)*.71)
    }
    gem('head',[0,1.248,.087],[0,1.424,.054],.055,.63)
    // Set the lozenge into the sloping front of the helmet.
    const bezel=plate('head',[0,1.218,.331],[.056,.065,.024])
    bezel.sd=(x,y,z)=>max((abs(x)+.83*abs(y-1.218)-.056)*.76,abs(z-.336+.73*(y-1.218))-.02)
    gem('head',[0,1.211,.329],[0,1.249,.39],.044,.44,1.59)

    for(const s of [1,-1]) {
      const arm=s>0?'armL':'armR', leg=s>0?'legL':'legR'
      const p=(x,y,z)=>[s*x,y,z]
      gem('head',p(.098,1.242,.128),p(.151,1.37,.107),.039)
      sweep('head',[p(.187,1.17,.094),p(.232,1.232,.095)],.069,.046,'ear')
      plate('head',p(.201,1.066,.125),[.055,.12,.132],s*.29,-.2)
      plate('head',p(.169,1.116,-.018),[.068,.106,.091],-s*.37,.13)
      sweep(arm,[p(.239,.824,0),p(.323,.77,.016),p(.414,.617,-.013)],.109,.09)
      plate(arm,p(.337,.814,.011),[.123,.072,.136],-s*.47)
      plate(arm,p(.319,.87,.008),[.122,.101,.145],-s*.34)
      gem(arm,p(.33,.91,.068),p(.438,1.043,.11),.056,.59)
      sweep(arm,[p(.415,.628,-.013),p(.448,.549,.05),p(.445,.442,.122)],.091,.071)
      plate(arm,p(.438,.556,.031),[.11,.12,.122],s*.27,-.57)
      const guard=plate(arm,p(.465,.567,.125),[.066,.126,.074],s*.55,-.57)
      const cuff=guard.sd
      guard.sd=(x,y,z)=>cuff(x,y,z+.51*abs(s*x-.467-.22*(y-.567))-.019)
      plate(arm,p(.446,.434,.12),[.096,.053,.098],s*.27,-.42)
      ball(arm,p(.428,.377,.148),[.096,.096,.093])
      sweep(arm,[p(.381,.398,.175),p(.344,.354,.204)],.043,.026)
      sweep(leg,[p(.151,.368,0),p(.229,.241,.049)],.137,.098)
      plate(leg,p(.225,.348,.047),[.074,.107,.114],-s*.38,-.22)
      sweep(leg,[p(.224,.245,.044),p(.212,.116,-.007)],.098,.086)
      plate(leg,p(.216,.168,.003),[.099,.094,.102],s*.09,.29)
      plate(leg,p(.233,.23,.126),[.069,.063,.047],-s*.15,.05)
      ball(leg,p(.224,.069,.054),[.114,.078,.144])
      for(const i of [-1,0,1]) {
        const toe=.241+i*.066, tz=.189-.022*abs(i)-.01*i
        sweep(leg,[p(toe-.016,.064,.092),p(toe,.049,tz)],.051,.042)
        sweep(leg,[p(toe,.054,tz+.016),p(toe+.01,.048,tz+.047),p(toe+.016,.024,tz+.081)],.028,.006,'claw')
        const finger=.436+i*.049, fy=.326+.014*abs(i)
        sweep(arm,[p(finger,.373,.164),p(finger,fy,.186)],.039,.031)
        sweep(arm,[p(finger,fy-.014,.19),p(finger-.008,fy-.055,.201),p(finger-.038,fy-.097,.216)],.026,.006,'claw')
      }
    }

    function orbit(x,y) {
      const u=x-.102, v=y-1.091-.29*u
      return hypot(u/.052,v/(v>0?.035:.045))
    }
    function depth(x,y,z) {
      const r=orbit(abs(x),y)
      return fade(.205,.261,z)*(.014*fade(1,0,r)-.004*fade(.45,0,abs(r-1)))
    }
    let mesh
    if(options) {
      const field=S.modelSource().field
      const bounds={min:[-.617,-.034,-.944],max:[.617,1.467,.511]}, resolution=.0125
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        // Cut the soles just below the .018 grounding offset in finish.
        const d=max(field.sdf(x,y,z),.0179-y)
        return d<0?min(-.00014,d):max(.00014,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:2000000}))
      if(raw.points.length-raw.faces.length/2!==2) throw new Error('Invalid Geocrag source topology '+(raw.points.length-raw.faces.length/2))
      const target=options.targetTriangles??14500
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:8000000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Geocrag reduction failed: '+status)
      const topology=connectedSurface({points,faces:triangles})
      const edges=new Map()
      for(const f of triangles) for(let i=0;i<3;i++) {
        const a=f[i], b=f[(i+1)%3], key=min(a,b)*points.length+max(a,b)
        edges.set(key,(edges.get(key)||0)+1)
      }
      if(topology.faces.length!==target||topology.points.length-edges.size+target!==2||[...edges.values()].some(n=>n!==2))
        throw new Error('Invalid Geocrag surface topology')
      mesh=K.model.fromSculpt(S,{name:'Geocrag',fur:false,bounds,resolution,topology})
      finish(mesh,field,sampleSurface,depth)
      for(const p of mesh.points) if(p[1]<.002) p[1]=0
    }

    function sampleSurface([X,y,z],n,ao) {
      const x=abs(X), wash=B.n3(X*7,y*6,z*8)-.5
      const brush=strokes(B,X+.03*sin(9*y+6*z)+.02*wash,y-.36*x,z+.37*y)+.14*wash
      // Use the two nearest solids for the feathered mortar and the light along its lip.
      let first=Infinity,second=Infinity,part,other
      for(const solid of solids) {
        const [a,b,c]=solid.bc, reach=solid.br+.06
        if((X-a)**2+(y-b)**2+(z-c)**2>reach*reach) continue
        const d=solid.sd(X,y,z)
        if(d<first) { second=first;other=part;first=d;part=solid }
        else if(d<second) { second=d;other=solid }
      }
      const gap=second-first, seam=fade(.024,.001,gap)
      const lip=fade(.016,.003,abs(gap-.025))
      const light=fade(-.83,.85,n[1]+.27*n[2]-.19*n[0]+brush)
      const plum=mix([55,38,60],[113,78,103],light)
      const ink=[32,18,36], line=(d,w=.004)=>fade(w,-w,d)
      let roughness=.81, emission=[0,0,0], gloss=0
      function paint(solid) {
        switch(solid.kind) {
          case 'stone': {
            const color=mix([61,73,92],[138,158,178],.17+.79*light)
            return mix(color,[187,201,210],.16*lip+.14*fade(.13,.26,brush))
          }
          case 'ochre': {
            const gold=mix([162,86,41],[238,179,102],.21+.56*light+.12*lip)
            const joint=fade(.014,.002,x)*fade(.69,.735,y)
            return mix(gold,[116,62,35],joint*.7)
          }
          case 'claw': return mix([144,87,49],[247,214,157],.22+.78*light)
          case 'ear': {
            const hollow=hypot((x-.23-.36*(y-1.21))/.034,(y-1.21)/.046)
            return mix([89,101,120],[62,40,61],fade(1.1,.74,hollow)*fade(.097,.121,z))
          }
          case 'nose': return mix([29,20,35],[69,51,67],light)
          case 'muzzle': return mix([152,97,73],[242,198,147],.28+.54*light+.18*fade(1.01,.94,y))
          case 'gem': {
            const {t,U,W,width,cut}=solid.profile(X,y,z)
            const facet=fade(-.003,.003,.5*abs(U)-.866*abs(W))
            const ridge=fade(.006,0,min(abs(.5*abs(U)-.866*abs(W)),abs(U),abs(t-cut)*.1))
            const shine=.36*fade(.24,.99,t)+.29*facet+.19*fade(-width,width+.001,U)+.23*ridge
            return mix([101,39,190],[239,185,255],min(1,shine))
          }
          default: return plum
        }
      }
      let c=paint(part)
      if(other&&part.kind!==other.kind) c=mix(c,paint(other),.5*fade(.009,0,gap))
      if(part.kind==='stone'||part.kind==='ochre'||other?.kind==='stone'||other?.kind==='ochre')
        c=mix(c,part.kind==='ochre'?[104,53,27]:[31,26,46],.73*seam)
      if(part.kind==='gem') {
        const e=.08+.08*fade(.2,1,part.profile(X,y,z).t)
        emission=[.59*e,.15*e,e]
        roughness=.2
        const d=part.sd, h=.001
        const plane=V.norm([d(X+h,y,z)-d(X-h,y,z),d(X,y+h,z)-d(X,y-h,z),d(X,y,z+h)-d(X,y,z-h)])
        n=V.norm(V.lerp(n,plane,.86))
      }
      if(part.tag==='head'&&z>.19&&y<1.19) {
        const front=fade(.211,.265,z), r=orbit(x,y)
        const blush=hypot((x-.142)/.061,(y-1.046)/.036)
        c=mix(c,[187,109,108],.56*fade(1.2,.25,blush)*front)
        const spots=min(hypot(x-.141,y-1.043)-.009,hypot(x-.163,y-1.057)-.007)
        c=mix(c,[253,198,152],line(spots,.003)*front)
        c=mix(c,[56,24,37],front*fade(1.59,1,r)*(.3+.51*fade(1.062,1.119,y)))
        c=mix(c,ink,line(r-1.07,.1)*front)
        const iris=hypot((x-.097)/.037,(y-1.092)/.042)
        const pupil=hypot((x-.096)/.02,(y-1.094)/.026)
        let eye=mix([250,224,210],ink,line(iris-1,.08))
        const violet=mix([195,107,230],[63,27,101],fade(1.055,1.1,y))
        eye=mix(eye,violet,line(iris-.9,.06))
        eye=mix(eye,[22,11,32],line(pupil-1,.1))
        const dx=X-Math.sign(X)*.096
        const glint=min(hypot(dx+.009,y-1.102)-.009,hypot(dx-.011,y-1.08)-.0048)
        eye=mix(eye,[255,255,255],line(glint,.002))
        gloss=front*line(r-.892+.23*fade(1.08,1.12,y-.32*(x-.102)),.07)
        c=mix(c,eye,gloss)
        roughness-=.54*gloss
        emission=[.23,.22,.26].map(v=>v*gloss*line(glint,.003))
        const smile=.974-.009*sin(45*x)+.004*fade(.053,.088,x)+.04*X
        c=mix(c,ink,line(abs(y-smile)-.004,.0027)*fade(.092,.079,x)*fade(.356,.386,z))
        if(part.kind==='nose') roughness=.34
      }
      const shade=ao*(.78+.46*brush+.15*gloss-.05*max(0,n[1]))
      return {color:c.map(a=>min(1,a*shade/255)**2.2),normal:n,roughness,metallic:0,emission}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.72,0],dist:3.4,pitch:.1,yaw:.4}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/4.8, rise=.011*sin(2*a)+.001*sin(4*a)
      pup.pose.body={pos:[0,rise,0]}
      for(const side of ['L','R']) pup.pose['leg'+side]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.4*sin(2*a-.4),5*sin(a),.9*cos(a)]}
      pup.pose.tail={rot:[1.6*cos(2*a),9*sin(a-.5),0]}
      pup.pose.armL={rot:[3*sin(a-.6),0,1.5*cos(2*a)]}
      pup.pose.armR={rot:[-3*sin(a-.6),0,-1.5*cos(2*a)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:4.8,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    const names=['body','head','tail','armL','armR','legL','legR']
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||!model.animations[0]?.frames.length) throw new Error('Incomplete Geocrag rig')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:0}))
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    const soles=new Set()
    for(const [i,[x,y]] of mesh.points.entries()) {
      if(y<=.12&&!mesh.partTags[i].startsWith('leg')) throw new Error('Invalid Geocrag clearance')
      if(y!==0) continue
      const leg=x>0?'legL':'legR'
      if(mesh.partTags[i]!==leg) throw new Error('Invalid paw tag')
      soles.add(leg)
      skin[i]=[[names.indexOf(leg),1]]
    }
    if(soles.size!==2||model.joints.length!==7||skin.some(row=>!row.length||
      row.some(([i,w])=>!names[i]||w<0||!Number.isFinite(w))||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Invalid Geocrag skin')
    model.meshes[0].weights=skin
    return model
  }
  return { id: 'geocrag', name: 'Geocrag', seed: 42, build: seed => build(seed), model: (seed, options = {}) => build(seed, options) }
}
