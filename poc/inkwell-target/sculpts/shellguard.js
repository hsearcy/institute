const guardian = require('../guardian')
const {fade,mix,finish,strokes,portrait} = require('./starter-finish')
const guardianEye = require('./guardian-eye')
const {abs,sin,cos,hypot,min,max,PI,atan2} = Math
const bones=['body','head','tail','armL','armR','legL','legR']
const eyes=portrait(.077,.977,.043,.046,[144,65,17])
const sole=.036
const mouth=(x,y)=>abs(y-.927+7*x*x)+max(0,abs(x)-.044)
function depth(x,y,z) {
  return fade(.303,.35,z)*(1.45*eyes.depth(x,y)-.004*fade(.009,0,mouth(x,y)))
}

module.exports = kit => {
  const K=kit.KIT
  // Guardian filters the tetrahedra and remaps the seven joints. Reduce
  // before tagging so the narrow pincers keep their share of the budget.
  let field
  const tools={
    ...K.model,
    fromSdf:(sdf,options)=>K.model.fromSdf(sdf,{...options,maxCells:1200000}),
    fromSculpt(source,options) {
      field=source.modelSource().field
      const {points,faces}=options.topology
      const result=K.procedural.geometry.simplifyQEM({points,triangles:faces},
        {target:options.targetTriangles,minNormal:.18,maxPairs:7000000})
      if(result.status!=='ok') throw Error('Shellguard reduction failed: '+result.status)
      return K.model.fromSculpt(source,{...options,simplifyTopology:false,
        topology:{points:result.points,faces:result.triangles,closed:true}})
    }
  }
  const creature=guardian({...kit,KIT:{...K,model:tools}},{
    name:'Shellguard',seed:217,tetrahedra:true,res:.022,resolution:.0145,triangles:14500,
    bounds:{min:[-.604,-.03,-.66],max:[.604,1.415,.495]},
    carve:(d,x,y)=>max(d,sole-y)
  },sculpt)
  function build(seed,options) {
    if(!options) return creature.build(seed)
    const targetTriangles=options.targetTriangles??14500
    const model=creature.model(seed,{targetTriangles})
    const mesh=model.meshes[0]
    finish(mesh,field,mesh.sampleSurface,depth)
    // Cut above Guardian's ground snap, then lower both soles together.
    const floor=sole-.018*fade(.08,.018,sole)+.001
    for(const p of mesh.points) p[1]=max(0,p[1]-floor*fade(.119,floor,p[1]))
    if(model.joints.length!==7 || model.joints.some((j,i)=>j.name!==bones[i]) ||
      mesh.weights.some(row=>row.some(([j,w])=>!bones[j] || !Number.isFinite(w) || w<0) ||
        abs(row.reduce((s,[,w])=>s+w,0)-1)>1e-5) ||
      mesh.faces.length!==targetTriangles || !model.animations[0]?.frames.length)
      throw Error('Invalid Shellguard mesh or rig')
    return model
  }
  return {id:'shellguard',name:'Shellguard',seed:217,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}

// The same expanding spiral drives the relief and the sandstone in its grooves.
function spiral(x,y) {
  const r=hypot(x,y)
  return Math.log(1+36*r)*8.8-atan2(y,x)
}
function sculpt({B,joint,ball,sweep}) {
  joint('body',[0,.59,0])
  joint('head',[0,.89,.162],.095)
  joint('tail',[0,.48,-.138],.106)
  for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.24,.837,.066],.128)
  for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.126,.43,.008],.107)
  const parts=[]
  function add(shape,kind,detail) {
    parts.push({shape,kind,detail})
    return shape
  }
  const body=(kind,p,r,k=.009)=>add(ball('body',p,r,k),kind)
  // Six bevelled prism faces and six sloped faces meet at a single point.
  function gem(tag,a,b,r) {
    const axis=b.map((x,i)=>x-a[i]), length=hypot(...axis), v=axis.map(t=>t/length)
    const u=abs(v[2])>.9 ? [v[2],0,-v[0]] : [v[1],-v[0],0]
    const width=hypot(...u), w=u.map(t=>t/width)
    const q=[v[1]*w[2]-v[2]*w[1],v[2]*w[0]-v[0]*w[2],v[0]*w[1]-v[1]*w[0]]
    const dot=(p,x,y,z)=>p[0]*x+p[1]*y+p[2]*z
    function coords(X,Y,Z) {
      const x=X-a[0],y=Y-a[1],z=Z-a[2]
      const h=dot(v,x,y,z), i=abs(dot(w,x,y,z)), j=abs(dot(q,x,y,z))
      return [h,max(i,.5*i+.866025*j),min(abs(.5*i-.866025*j),1.73*j)]
    }
    const shape=add(ball(tag,mix(a,b,.5),hypot(length*.5,r),.002),'glass',
      (x,y,z)=>{
        const [h,,edge]=coords(x,y,z)
        return [h/length,fade(.14,.016,edge/r)]
      })
    shape.sd=(x,y,z)=>{
      const [h,d]=coords(x,y,z)
      return max(-h,d-r*(.72+.42*h/length),(d-2.4*r*(1-h/length))*.72)
    }
  }

  body('joint',[0,.622,0],[.172,.245,.147])
  body('coral',[0,.47,-.008],[.17,.12,.138])
  body('joint',[0,.817,.096],[.234,.145,.164])
  for(const [y,w,z] of [[.435,.097,.106],[.501,.115,.13],[.566,.133,.151],[.634,.147,.165]]) {
    const plate=body('ivory',[0,y,z],[w,.071,.064],.006)
    const oval=plate.sd
    plate.sd=(x,Y,Z)=>oval(x,Y-.33*hypot(x,.023),Z+.15*hypot(x,.023))
  }
  for(const [y,z,w] of [[.492,-.126,.164],[.433,-.154,.137],[.389,-.153,.097]])
    add(ball('tail',[0,y,z],[w,.067,.08],.009),'coral')

  // Whelk mantle, ascending spire, and the boss on the back of the last turn.
  const mantle=body('shell',[0,.899,-.125],[.32,.339,.302])
  const back=mantle.sd
  function sideCoil(x,y,z) {
    const r=hypot(z+.161,y-.784)
    const turn=.5+.5*cos(spiral((z+.161)*1.65,(y-.784)*1.65))
    const mask=fade(.16,.21,abs(x))*fade(.145,.103,r)
    return [mask,turn**3*fade(.005,.041,r)]
  }
  mantle.sd=(x,y,z)=>{
    const [mask,turn]=sideCoil(x,y,z)
    return max(back(x,y,z)+mask*(.022*turn-.014),z-.042-.48*max(0,y-.78))
  }
  for(const [y,z,r] of [[1.035,-.288,.196],[1.12,-.395,.136],[1.18,-.466,.09],[1.219,-.52,.055]])
    body('spire',[0,y,z],[r,r,r*.97],.008)
  add(sweep('body',[[0,1.213,-.512],[0,1.267,-.574]],.051,.007,.008),'spire')
  const whorl=body('whorl',[0,.789,-.326],[.24,.23,.185],.018)
  const base=whorl.sd
  whorl.sd=(x,y,z)=>{
    const r=hypot(x,y-.789), wave=.5+.5*cos(spiral(x,y-.789))
    return base(x,y,z)+(.03*wave**2-.015)*fade(.004,.068,r)*fade(-.32,-.404,z)
  }
  const hood=body('shell',[0,.91,.073],[.304,.306,.25],.025)
  const dome=hood.sd
  hood.sd=(x,y,z)=>max(dome(x,y,z),.179-hypot(x,.98*(y-.928),.76*(z-.276)),.946-y+.41*(z-.203)-.13*abs(x))
  const lip=[]
  for(let i=-14;i<=14;i++) {
    const a=1.56*i/14
    lip.push([.254*sin(a),.936+.188*cos(a),.087+.215*cos(a)])
  }
  add(sweep('body',lip,.044,.044,.019),'rim')
  gem('body',[0,1.143,.217],[0,1.345,.251],.071)
  gem('body',[0,1.1,-.39],[0,1.182,-.545],.052)
  // Fill the gap behind the face where the hood almost touches the head.
  body('joint',[0,.978,.149],[.19,.151,.109],.014)
  add(ball('head',[0,.972,.261],[.166,.133,.144],.012),'face')
  add(ball('head',[0,.925,.303],[.143,.076,.107],.046),'face')

  for(const s of [1,-1]) {
    const side=s>0?'L':'R',arm='arm'+side,leg='leg'+side
    const mirror=([x,y,z])=>[s*x,y,z]
    const oval=(tag,p,r,kind='coral',k=.009)=>add(ball(tag,mirror(p),r,k),kind)
    const tube=(tag,path,r,end,kind='coral',k=.009)=>add(sweep(tag,path.map(mirror),r,end,k),kind)
    const stone=(tag,a,b,r)=>gem(tag,mirror(a),mirror(b),r)
    stone('body',[.198,1.047,.192],[.301,1.181,.218],.055)
    stone('body',[.25,1.046,-.06],[.354,1.127,-.091],.051)
    stone('body',[.206,.697,-.245],[.295,.639,-.318],.045)
    stone('body',[.15,.98,-.32],[.228,1.021,-.416],.036)
    stone('body',[.103,.878,-.409],[.14,.917,-.5],.029)
    tube('head',[[.042,1.037,.366],[.065,1.091,.392],[.111,1.14,.391],
      [.144,1.181,.386],[.155,1.22,.399],[.152,1.255,.405]],.017,.013,'coral',.007)
    tube('head',[[.04,1.004,.395],[.071,1.021,.38],[.111,1.039,.349],
      [.134,1.034,.321]],.017,.01,'brow',.012)
    oval('body',[.117,.698,.105],[.103,.112,.092])
    const chest=oval('body',[.1,.768,.186],[.107,.096,.087],'chest')
    const lobe=chest.sd
    chest.sd=(x,y,z)=>lobe(x,y-.29*(abs(x)-.09),z+.18*(abs(x)-.09))

    tube(arm,[[.215,.839,.062],[.342,.651,.086]],.088,.062,'joint')
    tube(arm,[[.278,.772,.089],[.333,.697,.098]],.079,.066)
    oval(arm,[.355,.644,.075],.063,'joint')
    oval(arm,[.272,.855,.102],[.12,.113,.122])
    oval(arm,[.282,.812,.102],[.128,.049,.126],'cuff')
    stone(arm,[.313,.89,.153],[.393,.992,.19],.044)
    stone(arm,[.26,.856,.19],[.273,.88,.252],.025)
    tube(arm,[[.385,.628,.099],[.406,.492,.19]],.108,.096)
    oval(arm,[.416,.581,.128],[.106,.121,.114])
    oval(arm,[.402,.478,.187],[.108,.059,.095],'cuff')
    stone(arm,[.451,.613,.181],[.511,.719,.262],.049)
    stone(arm,[.363,.59,.201],[.352,.639,.263],.031)
    stone(arm,[.423,.54,.226],[.446,.559,.289],.031)
    stone(arm,[.468,.556,.124],[.554,.601,.122],.033)
    // The outer finger hooks inward below the shorter moving jaw.
    oval(arm,[.403,.432,.209],[.091,.076,.086])
    tube(arm,[[.433,.417,.222],[.451,.37,.237],[.429,.318,.261],
      [.391,.28,.282],[.339,.248,.294]],t=>.008+.06*(1-t**1.6),0,'claw')
    tube(arm,[[.355,.439,.225],[.303,.41,.267],[.28,.372,.303],
      [.292,.316,.333]],t=>.008+.038*(1-t*t),0,'claw')

    tube(leg,[[.125,.432,.004],[.181,.287,.054]],.073,.062,'joint')
    tube(leg,[[.153,.392,.01],[.18,.319,.049]],.102,.09)
    oval(leg,[.186,.269,.038],[.069,.071,.072],'joint')
    oval(leg,[.19,.28,.111],[.055,.061,.039],'cuff')
    tube(leg,[[.188,.215,.018],[.194,.115,-.013]],.087,.068)
    oval(leg,[.195,.115,-.006],[.089,.045,.093],'cuff')
    oval(leg,[.204,.077,.024],[.094,.061,.11])
    for(const i of [-1,0,1]) {
      const x=.221+.061*i,z=.124-.021*abs(i)-.019*i
      tube(leg,[[x-.013,.073,z-.05],[x,.066,z]],.043,.034)
      tube(leg,[[x,.061,z],[x+.011+.009*i,.053,z+.036],
        [x+.024+.022*i,.035,z+.074]],.032,.008,'toe',.004)
    }
  }

  function sampleSurface([X,y,z],n,ao) {
    const x=abs(X)
    let first=Infinity, second=Infinity, owner
    for(const part of parts) {
      const {bc,br,sd}=part.shape
      if((X-bc[0])**2+(y-bc[1])**2+(z-bc[2])**2>(br+.047)**2) continue
      const d=sd(X,y,z)
      if(d<first) { second=first; first=d; owner=part }
      else second=min(second,d)
    }
    const {kind,detail}=owner
    const seam=fade(.023,.001,second-first)
    const wash=B.n3(9*X,8*y,9*z)-.5
    const flow=x+.037*sin(y*12+z*7)+.023*wash
    const brush=strokes(B,flow,y+.41*x,z+.26*y)+.085*wash
    let c, roughness=.58, emission=[0,0,0], shade=.86+.92*brush-.29*seam
    const light=fade(-.94,.87,n[1]+.21*n[2]+.34*wash)
    if(kind==='glass') {
      const [t,edge]=detail(X,y,z), facet=.81*n[0]+.44*n[1]-.17*n[2]
      c=mix([3,73,95],[69,207,224],fade(.05,.75,t+.34*facet))
      c=mix(c,[202,255,249],.41*fade(.55,1.09,t+.49*facet)+.36*edge)
      const glow=.032+.085*fade(.14,.8,t)
      emission=[.019*glow,.86*glow,glow]
      roughness=.24
      shade=.83-.27*seam+.06*wash
    } else if(['shell','rim','whorl','spire','ivory'].includes(kind)) {
      const rear=kind==='whorl', belly=kind==='ivory'
      const r=hypot(x,y-.789)
      const a=atan2(y-.789,X)
      const phase=rear ? spiral(X,y-.789) : 42*(z-.55*y)+.45*sin(28*x)+.21*wash
      const rib=fade(.33,1,cos(phase))
      const groove=rear ? rib*fade(.007,.031,r) : .33*rib
      const grain=strokes(B,rear?r+.017*sin(a*9):y+.21*z+.037*sin(17*x),z,x)
      c=mix([189,163,124],[239,227,200],.19+.69*light)
      c=mix(c,[129,77,44],belly?.22*fade(.012,.001,x):.54*groove)
      if(kind==='shell') {
        const [mask,turn]=sideCoil(x,y,z)
        c=mix(c,[123,72,34],.62*mask*turn)
      }
      if(kind==='rim') {
        const stripe=fade(.012,.003,abs(z-.311+.81*(1.125-y)))
        c=mix(c,[255,240,208],.72)
        c=mix(c,[171,111,65],stripe*.68)
      }
      shade+=.046+.64*grain-.09*groove-.07*seam
      roughness=.64
    } else if(kind==='joint'||kind==='toe') {
      c=mix([72,54,43],[127,84,60],light)
    } else {
      c=mix([157,48,36],[217,89,61],fade(-.88,.13,n[1]))
      c=mix(c,[255,143,93],.58*fade(.48,1,light))
      if(kind==='cuff') shade-=.24*fade(.22,-.37,n[1])
      const fleck=fade(.76,.89,B.n3(flow*54,y*37,z*50)+.15*wash)
      c=mix(c,[255,181,130],.47*fleck*light)
      if(kind==='chest') {
        const line=y-.737-.43*abs(x-.028)+brush*.016
        shade+=.12*fade(.013,.003,abs(line))-.12*fade(.003,-.023,line)
      }
      if(kind==='face') {
        const u=(x-.077)/.043,v=(y-.977)/.046
        const lid=fade(.84,.6,v-.57*u)
        const front=fade(.307,.344,z)
        const shadow=eyes.shadow(x,y)*front
        c=mix(c,[103,33,29],min(1,shadow*3))
        const eye=guardianEye(u*Math.sign(X),v,[96,43,17],[190,105,36],fade,mix,true)
        if(eye && lid*front>.005) {
          const f=lid*front*fade(1,.89,hypot(u,v))
          return {normal:n,color:mix(c.map(a=>(a*.78/255)**2.2),eye.color,f),
            metallic:0,roughness:.54-.29*f,emission:mix(emission,eye.emission,f)}
        }
        c=mix(c,[60,21,24],fade(.007,.0025,mouth(x,y))*front)
        shade+=.054-.68*brush
      }
    }
    const color=c.map(v=>min(1,max(0,v*shade*ao/255))**2.2)
    return {color,normal:n,roughness,metallic:0,emission}
  }

  function pose(t,dt,pup) {
    const a=2*PI*t/3, rise=.007*sin(a)
    pup.pose.body={pos:[0,rise,0]}
    pup.pose.head={rot:[1.5*sin(a-.34),2.1*cos(a),.6*sin(a)]}
    pup.pose.tail={rot:[3*sin(a-.6),2*cos(a),0]}
    for(const s of [1,-1]) {
      const side=s>0?'L':'R'
      pup.pose['leg'+side]={pos:[0,-rise,0]}
      pup.pose['arm'+side]={rot:[s*2.4*cos(a),0,s*1.7*sin(a-.5)]}
    }
  }
  return {sampleSurface,pose}
}
