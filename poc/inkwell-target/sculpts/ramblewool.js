const {fade, mix, strokes} = require('./starter-finish')
const {abs, min, max, hypot, sin, cos, PI} = Math

// A tetrahedron can catch a single grid sample at an acute tip. Keep the trunk.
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
  if(size<.99*points.length) throw new Error('Detached Ramblewool part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

// Unroll the outer surface of each horn to cut a row of angular spirals.
const key=[[0,0],[0,.023],[-.034,.023],[-.034,-.029],[.035,-.029],[.035,.056],[-.073,.056]]
function engraving(t,a) {
  const x=((t+.073)%.146)-.073, y=(a-.56)*.119
  let d=.073-abs(x)
  if(abs(y)<.082 && t<.84) {
    for(let i=1;i<key.length;i++) {
      const [u,v]=key[i-1], [p,q]=key[i]
      const dx=max(0,x-max(p,u),min(p,u)-x), dy=max(0,y-max(q,v),min(q,v)-y)
      d=min(d,Math.sqrt(dx*dx+dy*dy))
    }
  }
  return d
}

// The coil opens on a diagonal so the turned tip reads from front and side.
// Move the inner turn out of the plane of the root to clear the ear.
function makeHorn() {
  const segments=[]
  let length=0, previous
  for(let i=0;i<=44;i++) {
    const t=i/44, a=2.96-9.79*t
    const r=.233-.182*t, w=-.031+.156*fade(.26,.93,t)
    const p=[r*cos(a),r*sin(a)-.047*fade(.46,.81,t)+.028*fade(.31,.54,t)*fade(.76,.54,t),w,.126-.109*t**1.48]
    if(previous) {
      const [u,v,h,radius]=previous
      const du=p[0]-u,dv=p[1]-v,dw=w-h, l=Math.sqrt(du*du+dv*dv+dw*dw)
      segments.push({u,v,h,radius,du,dv,dw,dr:p[3]-radius,l,length})
      length+=l
    }
    previous=p
  }
  return function horn(x,y,z) {
    const dx=abs(x)-.332, dz=z-.248
    const u=.68*dx-.73321*dz, v=y-1.091, h=.73321*dx+.68*dz
    let d=Infinity, along=0, angle=0
    for(const s of segments) {
      const a=u-s.u,b=v-s.v,c=h-s.h
      if(max(abs(a),abs(b),abs(c))>d+s.radius+s.l) continue
      const k=max(0,min(1,(a*s.du+b*s.dv+c*s.dw)/(s.l*s.l)))
      const f=a-k*s.du,g=b-k*s.dv,j=c-k*s.dw
      const dist=Math.sqrt(f*f+g*g+j*j)-s.radius-s.dr*k
      if(dist<d) {
        d=dist
        along=s.length+k*s.l
        const U=u-f,V=v-g
        angle=Math.atan2((U*f+V*g)/Math.sqrt(U*U+V*V),j)
      }
    }
    const cut=engraving(along,angle), depth=fade(.018,.002,cut)*fade(1.27,.78,along)
    return {d:d+.009*depth,along,angle,cut}
  }
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.63,0])
    joint('head',[0,.922,.316],'body',.325)
    joint('tail',[0,.668,-.526],'body',.155)
    for(const s of [1,-1]) joint(s>0?'earL':'earR',[s*.147,1.045,.538],'head',.106)
    const paint=kind=>({kind,r:[1,2,3,4]})
    const wool=paint('wool'), hide=paint('hide'), skin=paint('skin')
    const ball=(tag,p,r,mat=wool,g)=>S.ball(p,r,mat,{tag,res:.029,...g})
    const tube=(tag,path,r,end,mat=wool,g)=>S.tube(path,r,end,mat,{tag,res:.028,...g})
    const fleece=S.grp(.025)
    const puff=(p,r,tag='body')=>ball(tag,p,r,wool,fleece)
    // Comb the lock down to a pointed end. The spine bends out over the next layer.
    function lock(tag,a,b,width,group=fleece) {
      const mid=mix(a,b,.43)
      mid[0]*=1.071
      mid[2]*=1.068
      tube(tag,[a,mid,b],t=>width*(.85+.28*sin(PI*t)-.805*t**1.53),0,wool,group)
    }
    function curl(tag,[cx,cy,cz],r,yaw,phase,hand=1,stretch=1) {
      const a=sin(yaw), b=cos(yaw)
      function spiral(x,y,z) {
        const u=(b*(x-cx)-a*(z-cz))/r, v=(y-cy)/(r*stretch)
        const depth=(a*(x-cx)+b*(z-cz))/r
        if(depth<.14) return 0
        const d=Math.sqrt(u*u+v*v)
        const t=9.15*d+hand*Math.atan2(v,u)+phase
        return fade(.14,.52,depth)*fade(.015,.14,d)*fade(.98,.64,d)*(.5+.5*cos(t))**4
      }
      const p=ball(tag,[cx,cy,cz],[r,r*stretch,r],{...wool,spiral},fleece)
      const sphere=p.sd
      p.sd=(x,y,z)=>sphere(x,y,z)+r*.167*spiral(x,y,z)
    }

    // High shoulder saddle, low bib and a narrower, sloping rump.
    puff([0,.62,-.02],[.377,.338,.514])
    puff([0,.71,.238],[.398,.346,.301])
    puff([0,.67,-.274],[.341,.291,.292])
    puff([0,.938,.14],[.292,.216,.28])
    puff([0,.922,-.125],[.239,.146,.211])
    puff([0,.87,-.357],[.186,.142,.161])
    lock('body',[0,.558,.391],[0,.223,.38],.164)
    lock('body',[0,.553,-.408],[0,.258,-.372],.153)
    lock('body',[0,.543,.478],[0,.318,.541],.161)
    curl('body',[0,.615,.535],.171,0,1.37,-1,.98)
    tube('body',[[-.107,.652,.574],[-.093,.709,.585],[-.018,.757,.59],[.063,.786,.581],[.116,.823,.551],[.124,.866,.497]],.085,.067,wool,fleece)
    for(const s of [1,-1]) {
      puff([s*.155,.816,.403],[.153,.127,.139])
      puff([s*.292,.796,.286],[.146,.126,.178])
      puff([s*.288,.794,.02],[.159,.148,.187])
      tube('body',[[s*.434,.689,.303],[s*.447,.758,.22],[s*.446,.777,.149],[s*.437,.765,.075],
        [s*.415,.765,.016],[s*.375,.827,-.028]],.069,.078,wool,fleece)
      lock('body',[s*.354,.612,.065],[s*.421,.408,.144],.112)
      lock('body',[s*.296,.594,-.133],[s*.361,.439,-.009],.102)
      puff([s*.227,.811,-.211],[.152,.14,.173])
      puff([s*.17,.759,-.397],[.134,.151,.136])
      puff([s*.219,.49,-.039],[.154,.134,.217])
      lock('body',[s*.125,.593,.43],[s*.173,.404,.485],.111)
      lock('body',[s*.347,.641,.227],[s*.452,.413,.26],.13)
      lock('body',[s*.318,.655,.012],[s*.371,.397,.131],.108)
      lock('body',[s*.281,.594,-.261],[s*.328,.405,-.412],.109)
      lock('body',[s*.165,.627,-.432],[s*.178,.378,-.498],.115)
      curl('body',[s*.289,.655,.397],.15,s*.52,2.53,s,.94)
      curl('body',[s*.359,.645,.202],.177,s*1.51,1.63,-s)
      curl('body',[s*.319,.733,-.116],.157,s*1.63,2.88,s,1.07)
      curl('body',[s*.292,.588,-.356],.144,s*2.08,1.85,-s)
      curl('body',[s*.215,.602,-.461],.124,s*2.78,2.4,s)
    }
    puff([0,.676,-.546],[.108,.12,.123],'tail')
    curl('tail',[0,.722,-.625],.145,PI,2.02,-1)
    for(const s of [1,-1]) curl('tail',[s*.046,.702,-.625],.117,s*1.6,1.61,s)

    // Facial mask, lower jaw, nasal bridge and paired swept brows.
    const face=S.grp(.036), horn=makeHorn()
    ball('head',[0,1.053,.451],[.183,.208,.186],skin,face)
    ball('head',[0,.963,.567],[.126,.113,.129],skin,face)
    ball('head',[0,.924,.645],[.094,.071,.087],skin,face)
    ball('head',[0,.96,.725],[.039,.022,.021],paint('nose'))
    puff([0,1.164,.335],[.171,.137,.189],'head')
    curl('head',[0,1.17,.584],.108,.03,1.92,-1,1.02)
    for(const s of [1,-1]) {
      puff([s*.111,1.148,.512],[.078,.068,.103],'head')
      tube('head',[[s*.027,1.032,.658],[s*.083,1.055,.63],[s*.144,1.093,.574]],.015,.021,paint('brow'))
      const crown=ball('head',[s*.332,1.105,.248],.384,paint('horn'))
      crown.sd=(x,y,z)=>horn(x,y,z).d
      function cup(x,y,z) {
        const u=(s*x-.225)/.111
        const v=(y-.987+.055*u-.009*u*u)/(.07-.012*u)
        const w=z-.503+.07*u
        return {d:hypot(u,v),w,v}
      }
      const ear=ball(s>0?'earL':'earR',[s*.225,.987,.503],[.179,.113,.091],{...paint('ear'),cup})
      ear.sd=(x,y,z)=>{
        const {d,w}=cup(x,y,z), hollow=fade(.92,.12,d)
        return .05*(hypot(d,(w+.018*hollow)/(.048-.023*hollow))-1)
      }
    }

    // Four heart-shaped leaves on the front of the left horn.
    const center=[.182,1.18,.593]
    function leafSpace(x,y,z) {
      const u=.81*(x-center[0])-.586*(z-center[2]), v=y-center[1]
      const w=.586*(x-center[0])+.81*(z-center[2])
      const a=.882*u-.471*v, b=.471*u+.882*v
      return [max(abs(a),abs(b)),min(abs(a),abs(b)),w]
    }
    const clover=paint('leaf')
    const leaves=ball('head',center,.103,clover)
    leaves.sd=(x,y,z)=>{
      const [u,v,w]=leafSpace(x,y,z)
      const lobe=.001+.012*fade(.02,.066,u)
      return .021*(hypot((u-.044)/.04,(v-lobe)/.022,(w-.003*sin(36*u))/.021)-1)
    }
    ball('head',center,.022,clover)
    ball('head',[.195,1.18,.611],.014,paint('bud'))

    for(const front of [true,false]) for(const s of [1,-1]) {
      const tag=(front?'legF':'legB')+(s>0?'L':'R')
      const x=s*(front?.323:.255), z=front?.362:-.407
      const root=[s*(front?.27:.222),.538,front?.237:-.275]
      joint(tag,root,'body',.24)
      const muscle=S.grp(.036)
      ball(tag,root,[.147,.196,.157],hide,muscle)
      tube(tag,[root,[x,.342,front?.305:-.421],[x,.128,z]],.137,.082,hide,muscle)
      const cuff=S.grp(.011)
      ball(tag,[x,.209,z],[.122,.09,.119],wool,cuff)
      for(let i=0;i<7;i++) {
        const a=(2*i+1)*PI/7
        const tuft=(r,y)=>[x+r*sin(a),y,z+r*cos(a)]
        tube(tag,[tuft(.072,.254+.024*cos(3*a)),tuft(.083,.193),tuft(.123,.112+.022*cos(3*a))],
          t=>.058*(.64+.51*sin(PI*t)-.53*t*t),0,wool,cuff)
      }
      const foot=ball(tag,[x,.067,z+.027],.182,{...paint('hoof'),x,z})
      foot.sd=(X,y,Z)=>{
        const u=abs(X-x), v=Z-z-.036+.185*y
        const wall=max(u-.11,abs(v)-.12,.77*u+.69*abs(v)-.133)
        return max(-y,wall+.164*y,y+.18*u+.09*abs(v)-.17,min(.012-.075*y-u,v-.034,.094-y))
      }
    }

    const field=S.modelSource().field
    function eye(x,y,z) {
      const u=(.86*(abs(x)-.083)-.51*(z-.618))/.047
      const v=(y-1.029)/.044
      return {u,v,d:max(hypot(u,v),v-.5*u+.64)}
    }
    function surface(x,y,z) {
      const d=field.sdf(x,y,z)
      if(y<.958 || y>1.105 || z<.524 || abs(x)>.158) return d
      const r=eye(x,y,z).d
      return d+(.005*fade(.37,0,abs(r-1))-.01*fade(1,0,r))*fade(.524,.551,z)
    }
    function pigment(c,normal,roughness=.8,emission=[0,0,0]) {
      return {color:c.map(v=>min(1,max(0,v/255))**2.2),normal,roughness,metallic:0,emission}
    }
    function portrait(X,y,z,n,ao) {
      const x=abs(X), {u,v,d}=eye(x,y,z)
      if(d<1 && z>.523) {
        const r=hypot(u+.09,v+.104)
        const iris=fade(.79,.68,r), pupil=fade(.435,.35,r)
        const flash=fade(.25,.155,hypot(u-.137*Math.sign(X)+.047,v+.182))
        let c=mix([255,241,192],mix([255,163,8],[163,68,4],fade(-.69,.26,v)),iris)
        c=mix(c,[34,14,6],max(pupil,fade(.79,.96,d)))
        c=mix(c,[255,255,255],flash)
        const glow=.115*iris*(1-pupil)*fade(.88,.68,d)
        return pigment(c,n,.19,[glow+flash*.79,glow*.57+flash*.79,.75*flash])
      }
      let c=mix([89,42,26],[153,88,51],fade(.84,1.103,y))
      const blaze=fade(.035,.009,x)*fade(.993,1.115,y)
      c=mix(c,[248,184,112],max(.71*blaze,fade(.057,.018,x)*fade(.596,.666,z)*fade(1.043,.967,y)))
      const muzzle=fade(.658,.681,z-.36*(y-.91))
      c=mix(c,[255,212,155],muzzle)
      if(z>.524) c=mix(c,[43,19,9],.94*fade(1.285,1,d))
      if(z>.666) {
        const smile=y-.906-8.9*(x-.029)**2-.074*X
        const lip=min(hypot(x,max(0,.916-y,y-.96)),hypot(smile,max(0,x-.077)))
        c=mix(c,[50,19,9],fade(.0057,.0019,lip))
      }
      return pigment(c.map(a=>a*.81*(1-.51*ao)),n,.68)
    }

    function sampleSurface([x,y,z],fallback) {
      const {material}=field.surfaceAt(x,y,z)
      const h=.005, d=surface(x,y,z)
      const n=K.V.norm([surface(x+h,y,z)-surface(x-h,y,z),surface(x,y+h,z)-surface(x,y-h,z),
        surface(x,y,z+h)-surface(x,y,z-h)],fallback)
      const blocked=t=>fade(1,.1,(surface(x+t*n[0],y+t*n[1],z+t*n[2])-d)/t)
      const ao=.22*blocked(.04)+.23*blocked(.119)
      const warp=B.n3(x*8,y*8,z*8)-.5
      let c, rough=.79, brush=0
      switch(material.kind) {
        case 'skin': return portrait(x,y,z,n,ao)
        case 'nose':
          c=mix([40,18,11],[103,53,28],fade(.943,.98,y))
          c=mix(c,[217,144,86],.68*fade(.014,.004,hypot(x+.012,1.6*(y-.97))))
          rough=.32
          break
        case 'brow':
          c=mix([38,14,7],[97,46,23],fade(-.24,.82,n[1]))
          break
        case 'ear': {
          const {d,w,v}=material.cup(x,y,z)
          c=mix([152,76,42],[255,211,150],fade(-.03,.016,w))
          c=mix(c,mix([245,132,93],[143,51,37],fade(-.72,.34,v)),fade(.85,.65,d)*fade(-.03,-.004,w))
          break
        }
        case 'horn': {
          const {along,cut,angle}=horn(x,y,z)
          const band=fade(1.29,.8,along)
          c=mix([154,73,15],[247,164,50],fade(-.66,.47,angle)+.12*fade(.75,1.26,along))
          c=mix(c,[124,54,9],.73*band*fade(.012,.005,cut))
          c=mix(c,[255,215,104],.39*band*fade(.006,.001,abs(cut-.015)))
          brush=.57*strokes(B,angle*.172,along,warp*.033)+.067*cos(angle*9)+.05*warp
          rough=.39
          break
        }
        case 'leaf': {
          const [u,v,w]=leafSpace(x,y,z)
          c=mix([35,87,9],[156,198,23],fade(.01,.08,u+.33*w))
          c=mix(c,[34,81,5],.56*fade(.006,.001,v))
          brush=.105*sin(197*v+1.8*u)
          rough=.45
          break
        }
        case 'bud': c=[245,207,51]; rough=.37; break
        case 'hide':
          c=mix([79,37,24],[145,75,38],fade(.52,.24,y+.046*n[1]))
          brush=.73*strokes(B,x+.027*sin(17*y+5*z),y,z)+warp*.085
          break
        case 'hoof': {
          const u=abs(x-material.x), v=z-material.z
          c=mix([54,29,21],[111,62,36],fade(0,.143,y))
          c=mix(c,[31,15,9],fade(.024,.01,u)*fade(.061,.098,v))
          brush=.057*sin(97*u+warp)+.08*fade(.016,.002,abs(.77*u-.69*abs(v-.036)))
          rough=.42
          break
        }
        default: {
          const groove=material.spiral?.(x,y,z)??0
          const flow=y+.037*sin(15*x+11*z)+warp*.047
          brush=.49*strokes(B,flow,x+.36*y,z+.026*sin(22*y))+.061*warp
          c=mix([214,157,106],[255,233,202],fade(.16,.85,y)*.23+.72*fade(-.85,.59,n[1])+.075)
          c=mix(c,[148,76,32],.4*groove+ao*.76)
        }
      }
      return pigment(c.map(a=>a*((material.kind==='wool'?.765:.8)+brush)*(1-.65*ao)),n,rough)
    }

    let mesh
    if(options) {
      const resolution=.016, bounds={min:[-.578,-.042,-.81],max:[.578,1.471,.795]}
      const topology=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=surface(x,y,z)
        return d<0?min(-.0002,d):max(.0002,d)
      },{resolution,bounds,method:'tetrahedra',maxCells:900000}))
      const reduced=K.procedural.geometry.simplifyQEM(
        {points:topology.points,triangles:topology.faces},
        {target:options.targetTriangles??14500,maxPairs:7500000,minNormal:.18})
      if(reduced.status!=='ok') throw new Error('Ramblewool mesh reduction failed: '+reduced.status)
      mesh=K.model.fromSculpt(S,{name:'Ramblewool',fur:false,resolution,bounds,
        topology:{points:reduced.points,faces:reduced.triangles,closed:true}})
      mesh.points=mesh.points.map(([x,y,z])=>[x,y<.003?0:y,z])
      mesh.sampleSurface=sampleSurface
    }

    function pose(t,dt,pup) {
      const a=t*2*PI/3
      pup.pose.head={rot:[1.65*sin(a),2.3*sin(a),.84*sin(2*a)]}
      pup.pose.tail={rot:[4*sin(2*a),8*sin(2*a),0]}
      pup.pose.earL={rot:[0,0,-8*(.5+.5*sin(a))**16]}
      pup.pose.earR={rot:[0,0,8*(.5+.5*sin(a-.49))**16]}
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.71,0],dist:3.56,pitch:.12,yaw:.39}})
    for(const name in parts) parts[name].ids=tags[name]
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:3,pose}],weightZones})
    // Drop generated cell bones from the bind pose, animation and skin together.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const rigid=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const weights=K.procedural.geometry.modelSkin.blend(mesh,rigid,weightZones,8)
    if(model.joints.length!==9 || weights.some(row=>!row.length ||
        abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6 ||
        row.some(([i,w])=>i<0 || i>=9 || w<0 || !Number.isFinite(w))))
      throw new Error('Invalid Ramblewool skin')
    model.meshes[0].weights=weights
    return model
  }
  return {id:'ramblewool',name:'Ramblewool',seed:83,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
