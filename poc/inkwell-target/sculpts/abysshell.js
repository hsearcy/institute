const guardian = require('../guardian')
const {abs, min, max, hypot, sin, cos, PI, atan2, floor} = Math
const sole = .036
// The crack pattern and the stone cuffs share these local coordinates.
const forefoot = {x:.426,z:.598,scale:1.01}
const hindfoot = {x:.356,z:-.551,scale:.88}
const sub = (a,b) => a.map((v,i)=>v-b[i])
const unit = v => { const l=hypot(...v); return v.map(x=>x/l) }
const cross = ([a,b,c],[x,y,z]) => [b*z-c*y,c*x-a*z,a*y-b*x]
const dot = (n,x,y,z) => n[0]*x+n[1]*y+n[2]*z
const offset = (p,n,d) => p.map((x,i)=>x+d*n[i])

module.exports = kit => {
  const {KIT:K}=kit
  // Guardian runs connectedSurface on the tetrahedral mesh. Collapse edges
  // before tagging so the face and the vent rims can use the full budget.
  const modelTools={
    ...K.model,
    fromSdf(field,options) {
      return K.model.fromSdf(field,{...options,maxCells:1200000})
    },
    fromSculpt(source,options) {
      const {points,faces}=options.topology
      const result=K.procedural.geometry.simplifyQEM({points,triangles:faces},
        {target:options.targetTriangles,minNormal:.18,maxPairs:7000000})
      if(result.status!=='ok') throw Error('Abysshell reduction failed: '+result.status)
      return K.model.fromSculpt(source,{...options,simplifyTopology:false,
        topology:{points:result.points,faces:result.triangles,closed:true}})
    }
  }
  const creature=guardian({...kit,KIT:{...K,model:modelTools}},{
    name:'Abysshell',seed:163,tetrahedra:true,res:.029,resolution:.0215,triangles:15000,
    bounds:{min:[-.78,-.04,-1.438],max:[.78,1.7,1.267]},
    carve:(d,x,y,z)=>max(d,sole-y)
  },sculpt)
  const build=creature.model
  creature.model=(...args)=>{
    const model=build(...args)
    const mesh=model.meshes[0]
    // Keep a little clearance from Guardian's ground snap until after QEM.
    for(const p of mesh.points) {
      if(p[1]<.16) p[1]=p[1]<sole+.0015?0:(p[1]-sole)*.16/(.16-sole)
    }
    if(model.joints.length!==7 || mesh.weights.some(row=>!row.length ||
      row.some(([j,w])=>j<0||j>=7||w<0||!Number.isFinite(w)) ||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw Error('Invalid Abysshell skin')
    return model
  }
  return creature
}

// Supporting planes of a small convex stone. Keep the same planes for
// the brush so the painted highlights follow the actual broken edges.
function hull(vertices) {
  const planes=[]
  for(let i=0;i<vertices.length;i++) for(let j=0;j<i;j++) for(let k=0;k<j;k++) {
    const p=vertices[i], v=cross(sub(vertices[j],p),sub(vertices[k],p))
    if(hypot(...v)<1e-8) continue
    let n=unit(v), d=dot(n,...p)
    let lo=0,hi=0
    for(const point of vertices) {
      const h=dot(n,...point)-d
      lo=min(lo,h); hi=max(hi,h)
    }
    if(hi>1e-6 && lo< -1e-6) continue
    if(hi>1e-6) { n=n.map(x=>-x); d=-d }
    if(!planes.some(q=>dot(q,...n)>.99999)) planes.push([...n,d])
  }
  return planes
}

function sculpt({joint,ball,sweep,paint,fade,mix,B}) {
  joint('body',[0,.76,-.05])
  joint('head',[0,.91,.647],.217)
  joint('tail',[0,.49,-.643],.199)
  for(const s of [1,-1]) joint(s>0?'legFL':'legFR',[s*.351,.715,.365],.268)
  for(const s of [1,-1]) joint(s>0?'legBL':'legBR',[s*.332,.562,-.407],.244)

  const parts=[]
  const snout=.078
  const position=(tag,p)=>tag==='head' ? [p[0],p[1],p[2]+snout] : p
  function add(shape,kind='hide',detail={}) {
    parts.push({shape,kind,detail})
    return shape
  }
  function block(tag,points,kind,detail={}) {
    points=points.map(p=>position(tag,p))
    const c=points.reduce((a,p,i)=>mix(a,p,1/(i+1)),[0,0,0])
    const r=max(...points.map(p=>hypot(...sub(p,c))))
    const planes=hull(points)
    const shape=add(ball(tag,c,r,.003),kind,{...detail,planes})
    shape.sd=(x,y,z)=>{
      let d=-Infinity
      for(const p of planes) d=max(d,dot(p,x,y,z)-p[3])
      return d
    }
  }
  const up=[0,1,0], forward=[0,0,1]
  // Build a keel, two sloping faces and a pointed end in a local frame.
  function plate(tag,a,b,normal,width,depth,kind='rock') {
    const v=unit(sub(b,a)),u=unit(cross(v,normal)),w=cross(u,v)
    const at=(t,x,y)=>offset(offset(mix(a,b,t),u,x*width),w,y*depth)
    const pts=[at(0,0,.44),at(.36,0,1),at(.72,0,.79),at(1,0,.12),at(.33,0,-.81)]
    for(const s of [-1,1]) pts.push(at(0,s*.67,-.18),at(.37,s,.13),at(.71,s*.74,.04))
    block(tag,pts,kind)
  }
  function ring(c,u,v,r,d,count=6,phase=0) {
    return Array.from({length:count},(_,i)=>{
      const a=2*PI*i/count+phase
      return offset(offset(c,u,r*sin(a)),v,d*cos(a))
    })
  }
  function crystal(a,b,r) {
    const v=unit(sub(b,a)), u=unit(cross(v,forward)), w=cross(u,v)
    block('body',[...ring(a,u,w,r*.73,r*.76),...ring(mix(a,b,.61),u,w,r,r*.9),b],
      'gem',{a,v,length:hypot(...sub(b,a))})
  }

  // Barrel chest and shell core. The lower half recedes behind the skirt.
  const mass=(tag,p,r,k=.036)=>add(ball(tag,position(tag,p),r,k))
  mass('body',[0,.615,-.056],[.476,.366,.687])
  mass('body',[0,.689,.332],[.395,.421,.339])
  mass('body',[0,.839,.593],[.233,.236,.255])
  add(ball('body',[0,.824,-.062],[.544,.494,.72],.012),'bed')
  // Overlapping V-shaped plastron scales, widest just under the throat.
  for(let i=0;i<5;i++) {
    const y=.18+.115*i, z=[.488,.596,.677,.706,.746][i], w=[.213,.247,.275,.279,.256][i]
    const points=[[0,y,z],[0,y+.046,z+.043],[0,y+.234,z+.04],[0,y+.142,z-.148]]
    for(const s of [-1,1]) points.push([s*w,y+.139,z-.109],[s*w,y+.276,z-.126],
      [s*w*.63,y+.109,z+.022],[s*w*.7,y+.259,z+.02])
    block('body',points,'chest',{y})
  }

  // Offset the courses so the upper keels sit above the lower seams.
  // The flared corners project beyond the smooth core on all four sides.
  for(const [count,latitude,phase] of [[12,.19,.5],[10,.666,0],[8,1.055,.5]]) {
    for(let i=0;i<count;i++) {
      const angle=(i+phase)*2*PI/count
      function at(side,rise,height) {
        const a=angle+side*PI/count, b=latitude+rise
        return [(.55+height)*sin(a)*cos(b),.797+(.514+height)*sin(b)+.069*cos(a),
          -.063+(.734+height)*cos(a)*cos(b)]
      }
      const points=[at(0,-.365,.075),at(0,-.053,.121),at(0,.276,.126),at(0,.389,-.046),
        at(0,0,-.145)]
      for(const s of [-1,1]) points.push(at(s*.97,-.162,.04),at(s*1.12,.18,.017),at(s*.61,.219,.077))
      block('body',points,'rock')
    }
  }

  // The central ridge alternates standing crystals with dark folded scutes.
  plate('body',[0,1.026,.365],[0,1.376,.27],[0,1,1],.208,.185)
  for(const [y,z,h,endZ,w] of [[1.176,.24,1.472,-.15,.224],[1.128,-.139,1.366,-.475,.236],
    [.91,-.421,1.18,-.735,.237],[.73,-.562,.91,-.897,.229],[.671,-.608,.505,-.848,.21]])
    plate('body',[0,y,z],[0,h,endZ],[0,1,-1],w,.148)
  crystal([0,1.235,.091],[0,1.639,-.064],.139)
  crystal([0,1.126,-.222],[0,1.514,-.399],.108)
  crystal([0,.94,-.504],[0,1.293,-.69],.091)

  // Local coordinates for both vent sockets and their recessed mouths.
  const ventBase=[.358,1.073,.162], axis=unit([.45,.761,.554]), ventLength=.475
  const ventU=unit(cross(axis,forward)), ventV=cross(ventU,axis)
  function ventCoords(x,y,z) {
    const dx=abs(x)-ventBase[0],dy=y-ventBase[1],dz=z-ventBase[2]
    const u=dot(ventU,dx,dy,dz),v=dot(ventV,dx,dy,dz)
    return [dot(axis,dx,dy,dz),hypot(u,v),atan2(u,v)]
  }

  for(const s of [-1,1]) {
    const mirror=([x,y,z])=>[s*x,y,z]
    const slab=(a,b,n,r,d,kind,tag='body')=>plate(tag,mirror(a),mirror(b),mirror(n),r,d,kind)
    const gem=(a,b,r)=>crystal(mirror(a),mirror(b),r)
    const flesh=(tag,p,r,k)=>mass(tag,mirror(p),r,k)
    const tube=(tag,pts,r,end,kind,k=.012)=>add(sweep(tag,pts.map(p=>position(tag,mirror(p))),r,end,k),kind)

    // Each radial buttress overhangs an ivory tooth. Step the hem down
    // towards the hip and break the profile with taller corner plates.
    for(const [angle,y,reach] of [[.49,.981,.21],[1.043,.91,.243],[1.58,.805,.192],
      [2.108,.718,.219],[2.65,.652,.18]]) {
      const x=sin(angle), z=cos(angle)
      const at=(r,h,skew=0)=>[x*r+z*skew,h,-.056+z*r*1.27-x*skew]
      const normal=[x,.51,z]
      slab(at(.371,y+.043),at(.519+reach*.8,y-.157,-.078),normal,.196,.133,'ivory')
      slab(at(.356,y+.175),at(.56+reach*.42,y-.045,-.095),normal,.224,.158)
      slab(at(.373,y+.075),at(.567,y+.243,-.15),[x,1,z],.184,.138)
    }
    slab([.103,1.052,.472],[.326,1.296,.264],[.66,.47,1],.183,.141)
    slab([.112,1.204,.183],[.41,1.362,-.134],[.81,1,.2],.184,.14)
    slab([.169,1.098,-.121],[.438,1.248,-.412],[1,1,-.36],.205,.146)
    slab([.135,.956,-.359],[.408,1.038,-.661],[.78,.73,-.76],.191,.129)
    slab([.096,.85,-.487],[.312,.729,-.828],[.71,.51,-1],.166,.12)
    slab([.082,.734,-.576],[.239,.481,-.851],[.66,0,-1],.133,.091,'ivory')
    gem([.102,1.235,.094],[.167,1.511,.043],.079)
    gem([.246,1.128,-.102],[.289,1.43,-.237],.095)
    gem([.309,1.079,-.297],[.374,1.302,-.51],.084)
    gem([.389,.926,.004],[.499,1.222,-.191],.092)
    gem([.442,.842,-.262],[.556,1.105,-.403],.085)
    gem([.21,.878,-.534],[.272,1.192,-.747],.098)
    gem([.122,.742,-.661],[.171,1.038,-.881],.081)

    const socket=add(ball('body',mirror(offset(ventBase,axis,ventLength/2)),.299,.002),'vent')
    socket.sd=(x,y,z)=>{
      const [t,r]=ventCoords(x,y,z)
      const barrel=max(-t,r-.123,t-ventLength)
      const collar=max(abs(t-.427)-.048,r-.154,r+abs(t-.427)*.66-.177)
      const base=max(abs(t-.184)-.06,r-.151,r+.49*abs(t-.184)-.166)
      return max(min(barrel,collar,base),min(t-.351,.103-r))
    }

    // Snapping jaw, outer cheek fins and swept brow horns.
    flesh('head',[.095,.938,.817],[.097,.123,.134])
    slab([.093,.947,.886],[.39,.833,.702],[.42,.22,1],.084,.078,'ivory','head')
    slab([.11,.923,.891],[.247,.702,.829],[.53,0,1],.069,.059,'ivory','head')
    slab([.131,.981,.832],[.33,1.023,.677],[.74,1,.74],.078,.06,'hide','head')
    slab([.023,.991,1.011],[.235,1.102,.819],[.44,1,1],.065,.056,'brow','head')
    slab([.048,1.018,.918],[.152,1.164,.731],[.52,1,.77],.062,.058,'brow','head')
    tube('head',[[.136,1.036,.862],[.241,1.073,.829],[.319,1.122,.802],
      [.32,1.155,.774],[.265,1.215,.757],[.192,1.265,.738]],t=>.006+.067*(1-t**1.28),0,'horn',.004)

    for(const front of [true,false]) {
      const tag='leg'+(front?'F':'B')+(s>0?'L':'R')
      const {x,z,scale}=front ? forefoot : hindfoot
      const at=(dx,y,dz)=>[x+dx*scale,y*scale,z+dz*scale]
      if(front) {
        flesh(tag,[.365,.686,.389],[.216,.256,.213])
        flesh(tag,[.392,.576,.441],[.192,.188,.196])
        tube(tag,[[.403,.637,.339],[.428,.425,.498],[.426,.18,.574]],.161,.139,'hide',.034)
      } else {
        flesh(tag,[.337,.49,-.407],[.217,.24,.227])
        flesh(tag,[.359,.413,-.343],[.181,.167,.192])
        tube(tag,[[.342,.487,-.39],[.357,.306,-.526],[.363,.159,-.511]],.153,.118,'hide',.037)
      }
      // Broad polygonal palm and four hooked claws with separate knuckles.
      const loop=(p,w,d,count=8)=>ring(p,[1,0,0],forward,w*scale,d*scale,count,PI/count)
      block(tag,[...loop(at(0,.014,.01),.225,.209),...loop(at(0,.147,0),.211,.184),
        ...loop(at(0,.244,-.028),.162,.163)].map(mirror),'rock')
      for(const toe of [-1.5,-.5,.5,1.5]) {
        const dx=.101*toe, dz=.023-.041*abs(toe)
        const point=(a,b,c)=>at(dx+a*toe,b,c+dz)
        slab(point(0,.189,.026),point(.011,.128,.202),up,.068*scale,.063*scale,'rock',tag)
        const claw=[...loop(point(.009,.098,.16),.054,.07,6),
          ...loop(point(.021,.017,.203),.049,.081,6),point(.012,.189,.163),point(.023,.114,.248),point(.027,.029,.323)]
        block(tag,claw.map(mirror),'claw')
      }
      // Tapering cuffs with an irregular crown of basalt shards.
      const cuff=(y,r)=>loop(at(0,y,-.25*(y-.136)),r,r*.98,9)
      block(tag,[...cuff(.186,.179),...cuff(.326,.233),...cuff(.456,.204)].map(mirror),'cuff')
      for(let i=0;i<7;i++) {
        const a=i*2*PI/7-.08, u=sin(a),v=cos(a),height=[.549,.673,.602,.58,.513,.547,.595][i]
        slab(at(.149*u,.249,.153*v-.028),at(.238*u,height,.232*v-.091),
          [u,.33,v],.127*scale,.094*scale,'cuff',tag)
      }
    }
  }
  mass('head',[0,.966,.792],[.181,.158,.196])
  mass('head',[0,.928,.922],[.128,.107,.149])
  mass('head',[0,.846,.937],[.126,.058,.151],.008)
  plate('head',[0,1.117,.727],[0,.962,1.04],[0,1,1],.097,.071,'brow')
  plate('head',[0,1.048,.783],[0,1.21,.668],[0,1,1],.078,.065,'ivory')
  block('head',[[0,1.005,1.024],[0,.932,1.132],[0,.789,1.119],[0,.881,.982],
    [.124,.936,1.014],[-.124,.936,1.014],[.087,.882,1.066],[-.087,.882,1.066]],'beak')

  for(const s of [-1,1]) {
    plate('head',[s*.071,.93,1.041],[s*.085,.858,1.071],[s,0,1],.036,.034,'ivory')
    plate('head',[s*.123,.925,.998],[s*.118,.872,1.036],[s,0,1],.032,.034,'ivory')
  }
  const path=[[0,.494,-.553],[0,.421,-.766],[0,.372,-.917],[0,.396,-1.052],
    [0,.493,-1.143],[0,.613,-1.177],[0,.715,-1.159],[0,.796,-1.116]]
  add(sweep('tail',path,t=>.069+.132*(1-t),0,.01))
  for(let i=1;i<path.length;i++) {
    const a=path[i],r=.218-i*.019
    for(const s of [1,-1]) {
      const p=offset(a,[s,0,0],r*.81)
      plate('tail',offset(p,[0,0,1],.095),offset(p,[0,.51,-1],.098),
        [s,.35,0],r*.79,r*.428,'rock')
    }
    const top=offset(a,[0,.95,-.84],r+.099)
    plate('tail',a,top,[0,1,1],r*.81,r*.681,'ivory')
    if(i<5) plate('tail',a,offset(a,[0,-.55,-1],r*1.43),[0,-1,0],r*.84,r*.66,'ivory')
  }
  plate('tail',path[6],[0,1.016,-.993],[0,1,-1],.092,.079,'ivory')

  function sampleSurface([X,y,z],n) {
    const x=abs(X)
    let first=Infinity, second=Infinity, owner
    for(const part of parts) {
      const {sd,bc,br}=part.shape
      if((X-bc[0])**2+(y-bc[1])**2+(z-bc[2])**2>(br+.063)**2) continue
      const d=sd(X,y,z)
      if(d<first) { second=first; first=d; owner=part }
      else if(d<second) second=d
    }
    const {shape,kind,detail}=owner
    const warp=B.n3(X*8,y*8,z*8)-.5
    const u=x+.03*sin(9*y+z*3)+.013*warp
    const grain=B.n3(112*u,y*24,z*73)-.5
    const dab=B.n3(32*u,y*14,z*26)-.5
    const seam=fade(.042,.002,second-first)
    let shade=1-.34*seam+.174*dab+.122*warp+.068*grain
    let rough=.73, metal=0, glow=0, c
    let edge=0, light=n[1]
    if(detail.planes) {
      let nearest=-Infinity, next=-Infinity, face
      for(const plane of detail.planes) {
        const d=dot(plane,X,y,z)-plane[3]
        if(d>nearest) { next=nearest; nearest=d; face=plane }
        else if(d>next) next=d
      }
      light=.71*face[1]+.21*face[2]+.23*face[0]*Math.sign(X)
      edge=fade(.008,.001,nearest-next)
      shade+=.2*light+.09*edge
    }
    if(kind==='rock'||kind==='bed'||kind==='cuff'||kind==='brow') {
      const highlight=fade(-.55,1,light+warp*.4+dab*.25)
      c=mix([29,28,37],[78,78,89],highlight)
      c=mix(c,[183,159,133],edge*.31*highlight)
      if(kind==='bed') {
        c=mix([41,42,50],[20,23,32],fade(.51,.726,y))
        glow=.096*fade(.897,1.27,y)
      }
      // Reflected turquoise light in the deep joints beside the crystals.
      if(kind==='rock' && shape.tag==='body' && z<.1 && y>.82) {
        const spill=fade(.051,.003,second-first)*fade(.84,1.24,y)
        c=mix(c,[13,101,111],.45*spill)
        glow=.048*spill
      }
      if(kind==='brow') c=mix([18,39,51],[83,103,116],highlight)
      if(kind==='cuff') {
        const foot=z>0 ? forefoot : hindfoot
        const {scale}=foot
        const a=atan2((x-foot.x)/scale,(z-foot.z)/scale+.25*(y/scale-.136))
        const t=a*7/PI, i=floor(t)
        const wave=j=>.366+.039*sin(j*2.69+1.16)+.019*cos(j*1.795)
        const h=y/scale-wave(i)-(t-i)*(wave(i+1)-wave(i))
        const branch=i%2===0 ? abs((t-i)*.091-.074+.53*h)+max(0,abs(h)-.053) : 1
        const crack=min(abs(h+.006*sin(7*t)),branch*1.49)
        shade*=1-.48*fade(.027,.006,crack)
        glow=fade(.013,.002,crack)+.092*fade(.033,0,crack)
      }
    } else if(kind==='gem') {
      const t=dot(detail.v,X-detail.a[0],y-detail.a[1],z-detail.a[2])/detail.length
      c=mix([0,81,88],[21,205,182],fade(.19,.93,t+.21*light))
      c=mix(c,[159,255,236],.42*edge+.11*light)
      glow=.084+.15*fade(.57,.94,t)+.21*edge+.084*light
      rough=.25
    } else if(kind==='vent') {
      const [t,r,a]=ventCoords(x,y,z)
      const rib=abs(sin(6*a))
      const rim=max(fade(.016,.002,abs(t-.47)),fade(.012,.002,abs(t-.391)))
      const band=min(abs(t-.357),abs(t-.264))
      c=mix([64,54,53],[130,98,73],fade(.06,.47,t))
      shade+=.11*cos(12*a)-.32*fade(.18,.025,rib)
      if(t>.379 || t<.239) c=mix([121,97,80],[245,210,164],rim)
      glow=fade(.016,.008,band)+.14*fade(.036,.01,band)
      if(r<.11 && t>.32 && t<.465) {
        c=[12,30,36]; glow=fade(.45,.335,t)**2
      }
      metal=.32;rough=.46
    } else if(kind==='hide') {
      const h=y+.12*n[1]+.067*warp
      c=mix([13,54,65],[54,111,129],fade(.165,.887,h))
      // Staggered hexagonal scales around the upper legs.
      const front=z>0
      const a=atan2(x-(front ? .368 : .333),z-(front ? .398 : -.411))
      const v=y*14+.29*sin(a*3)+.19*warp
      const row=Math.round(v), b=a*13/(2*PI)+row*.5+.123*warp
      const side=abs(b-Math.round(b)), dy=v-row
      const scaleEdge=min(.5-side,.55-abs(dy)-.35*side)
      shade+=fade(.25,.47,dy)*.12-.17*fade(.069,.007,scaleEdge)
      if(shape.tag==='body' && y<.53 && z>-.582) {
        const band=fade(.492,.368,y+.06*warp)
        const line=z-.41*y+.13
        const groove=abs(line-.19*Math.round(line/.19))
        c=mix(c,[164,130,93],band)
        shade*=1-.32*fade(.018,.004,groove)*band
      }
      if(shape.tag==='head') {
        const dx=(.801*(x-.103)-.599*(z-snout-.951))/.064
        const dy=(y-.967-.022*dx)/.036
        const eye=hypot(dx,dy)
        const lid=fade(.64,.3,dy-.21*dx)
        const opening=fade(1.06,.8,eye)*lid
        c=mix(c,[6,17,25],fade(1.76,.96,eye))
        if(opening>.01) {
          const pupil=fade(.253,.073,abs(dx+.12))*fade(.68,.37,abs(dy))
          const spark=max(fade(.24,.071,hypot(dx+.37,dy+.06)),fade(.15,.048,hypot(dx-.32,dy+.31)))
          glow=opening*(1-pupil)
          c=mix(c,[198,255,255],spark+.49*glow)
          rough=.19
        }
        const mouth=y-.879+.016*cos(31*x)
        shade*=1-.84*fade(.019,.006,abs(mouth))*fade(.89,.946,z-snout)
      }
    } else {
      let t=.48+.4*light
      if(kind==='horn') t=.29+.58*shape.along(X,y,z)+.12*n[1]
      if(kind==='claw') t=.41+.45*light+.26*fade(.136,.04,y)
      if(kind==='chest') {
        const h=y-detail.y-.695*x
        t=.51+.22*light+.23*fade(.186,.621,y)
        shade+=.11*fade(.022,.003,x)-.17*fade(.043,.009,h)
      }
      if(kind==='beak') {
        const nostril=hypot((x-.051)/.017,(y-.926-.33*x)/.013)
        shade-=.81*fade(1.35,.69,nostril)
      }
      c=mix([132,96,68],[237,208,169],min(1,max(0,t+.091*dab)))
      rough=.55
    }
    glow=max(0,min(1,glow))
    const result=paint(c,n,shade-1,grain*.49,[.013*glow,.76*glow,.702*glow],rough)
    result.metallic=metal
    return result
  }

  function pose(t,dt,pup) {
    const a=2*PI*t/3
    pup.pose.head={rot:[1.8*sin(a),2.7*sin(a),.55*sin(2*a)]}
    pup.pose.tail={rot:[3.4*sin(a),7*sin(a),0]}
  }
  return {sampleSurface,pose}
}
