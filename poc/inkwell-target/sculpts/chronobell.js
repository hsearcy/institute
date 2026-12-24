const { fade, mix, strokes } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, atan2, round, PI } = Math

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
  if(size<points.length*.99) throw new Error('Disconnected Chronobell part')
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
    joint('body',[0,.34,0])
    joint('head',[0,.561,0],.092)
    joint('tail',[0,.496,-.11],.099)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.167,.5,0],.079)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.092,.26,0],.087)

    function solid(tag,kind,p,r,sd) {
      const part=S.ball(p,r,{r:[1,2,3,4],kind},{tag,res:.013})
      if(sd) part.sd=sd
    }
    const bevel=(a,b,k=.005)=>max(a,b,.7071*(a+b+k))
    const star=(u,v)=>max(abs(u),abs(v))+1.92*min(abs(u),abs(v))
    function sun(u,v) {
      const a=atan2(u,v), b=a-round(a*4/PI)*PI/4
      return hypot(u,v)*(cos(b)+2.35*abs(sin(b)))
    }

    // Lift the rim over the visor. The lower moulding follows the face opening.
    function bell(x,y,z) {
      const a=atan2(abs(x),z), r=hypot(x,z)
      const arch=.123*fade(.91,.32,a)
      const h=y-.632-arch, band=h/(.098-.445*arch)
      const u=.208*abs(a-round(a*5/PI)*PI/5)
      const panel=min(.056-u,.927-y-.51*u-6*u*u,(band-1)*.068)
      const rib=.009*fade(.005,-.006,panel)
      const flare=.044*fade(1.42,0,band)+.014*fade(.43,.2,band)
      const wall=.218-.164*(y-.73)+flare*(1-3.15*arch)+rib
      const dome=hypot(r,1.36*max(0,y-.855))-.204
      const roof=max(dome-.004, y-1.011+.29*max(0,r-.049))
      const moulding=.007*fade(.011,.003,abs(y-.94))+.005*fade(.007,.002,abs(y-.971))
      const outside=max(r-wall,roof-.14*fade(.89,.71,y)-moulding)
      const inside=min(.6*(.223-r)-h,.735-y)
      return {a,r,h,band,panel,d:bevel(outside,max(min(-h,.735-y+.7*max(0,r-.162)),inside),.006)}
    }
    solid('head','bell',[0,.808,0],.36,(x,y,z)=>bell(x,y,z).d)
    solid('head','bronze',[0,1.013,0],.062,(x,y,z)=>
      bevel(hypot(x,z)-.047+.36*(y-1),abs(y-1.01)-.028))
    solid('head','bronze',[0,1.069,0],.085,(x,y,z)=>hypot(hypot(x,y-1.069)-.052,z)-.016)
    solid('head','bronze',[0,1.069,0],.095,(x,y,z)=>
      bevel(hypot(y-1.069,z)-.016,abs(abs(x)-.068)-.016))
    for(const s of [1,-1]) {
      const cy=s>0?.863:.826
      solid('head','sun',[0,cy,s*.21],.098,(x,y,z)=>{
        const v=y-cy, depth=hypot(x,z)-.222+.164*(y-.73), r=hypot(x,v)
        const rays=bevel((sun(x,v)-.078)*.42,max(depth-.014,.147-s*z),.003)
        return min(rays,bevel(r-.041,abs(depth+.006)-.029),hypot(r,depth-.005)-.034)
      })
    }
    solid('head','bronze',[0,.684,.052],[.18,.128,.158])
    solid('head','visor',[0,.692,.095],[.162,.108,.14])
    solid('body','joint',[0,.552,0],[.144,.099,.111])
    solid('body','cloth',[0,.435,0],[.163,.119,.118],(x,y,z)=>
      max(hypot(x,1.23*z,y-.44)-.164,z-.074,.343-y))
    solid('body','ivory',[0,.396,0],[.144,.165,.114])
    solid('body','joint',[0,.272,0],[.145,.072,.102])
    solid('body','belt',[0,.321,0],.17,(x,y,z)=>
      bevel(hypot(x,z*1.22)-.149,abs(y-.314-.21*abs(x))-.025))
    const tab=(x,y)=>min(.073-abs(x),y-.156-.46*abs(x),.325-y)
    solid('body','tab',[0,.238,.12],.126,(x,y,z)=>
      bevel(-tab(x,y),abs(z-.139+.24*abs(x)+.18*(y-.19))-.019))

    // The open front and the pleated train meet only at the mantle.
    function cloak(x,y,z) {
      const a=atan2(abs(x),z), t=(.53-y)/.391
      const fold=cos(10*a+.53*t)
      const r=.146+.098*t+.012*t*fold
      const hem=.134+.036*sin(a)+.009*fold
      const opening=abs(x)-.043-.058*t
      const front=min(opening,z-.045,.149+.079*t-abs(x))
      const rear=-z-.096
      const edge=min(y-hem,z>0?front:rear)
      const width=hypot(x,(z+.019*t)*(z>0?1.22:1.01))
      const wall=width-r-.018
      const lining=r-width-.018-.083*fade(.224,.33,y)
      return {a,t,edge,front,rear,hem,wall:max(wall,lining)}
    }
    for(const front of [true,false]) {
      solid(front?'body':'tail',front?'cloak':'cape',[0,.34,front?.108:-.153],.36,(x,y,z)=>{
        const c=cloak(x,y,z)
        return bevel(c.wall,max(c.hem-y,y-.527,front?-c.front:-c.rear))
      })
    }
    const neck=(x,y,z)=>y-.486-(z>0?.34:.23)*abs(x)-.04*fade(-.04,-.112,z)
    solid('body','mantle',[0,.531,0],.211,(x,y,z)=>{
      const h=neck(x,y,z)
      return hypot(hypot(x,z*1.12)-.126,h*1.1)-.058+.01*fade(.015,0,abs(h+.005))
    })
    solid('body','clasp',[0,.48,.164],.062,(x,y,z)=>
      bevel(hypot(x,y-.48)-.046,abs(z-.164)-.026,.007))

    function arm(x,y,z) {
      const u=.917*(x-.201)+.399*(y-.496)
      const h=.399*(x-.201)-.917*(y-.496)
      const w=z-.31*max(0,h-.108)
      return {u,h,r:hypot(u,w)}
    }
    const ankle=(x,y,z)=>y-.084-.31*max(0,z)+.46*abs(x-.123)
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', hand='arm'+side, leg='leg'+side
      solid(hand,'joint',[s*.217,.438,0],.16,(x,y,z)=>{
        const {h,r}=arm(s*x,y,z)
        return bevel(r-.037-.008*cos(130*h),abs(h-.08)-.107)
      })
      solid(hand,'pauldron',[s*.201,.499,0],.102,(x,y,z)=>{
        const {h,r}=arm(s*x,y,z)
        return bevel(hypot(r,1.07*min(0,h-.007))-.069-.008*fade(.001,.017,h),h-.03)
      })
      solid(hand,'bronze',[s*.256,.374,0],.049)
      solid(hand,'cuff',[s*.279,.308,.03],.129,(x,y,z)=>{
        const {h,r,u}=arm(s*x,y,z)
        const top=.157-.028*fade(.042,0,abs(u))
        const width=.052+.135*(h-.157)+.008*fade(.021,.009,min(h-top,.26-h))
        return bevel(r-width,max(top-h,h-.26))
      })
      solid(hand,'bronze',[s*.323,.241,.081],.056)
      solid(hand,'striker',[s*.345,.218,.148],.105,(X,y,z)=>{
        const x=X*s-.345, v=y-.218, w=z-.148
        const d=star(x+.13*v,v-.13*x)
        return bevel((d-.081)*.45,abs(w)+.345*d-.053,.006)
      })

      solid(leg,'joint',[s*.102,.207,0],[.059,.099,.058])
      solid(leg,'shin',[s*.118,.119,0],.129,(X,y,z)=>{
        const x=s*X, u=x-.128+.102*y
        return bevel(hypot(u,z)-.058-.013*fade(.116,.053,y),max(.045-y,y-.189+.25*abs(u)))
      })
      solid(leg,'boot',[s*.132,.043,.041],.171,(X,y,z)=>{
        const x=s*X, u=x-.124-.217*z
        const toe=hypot(u,.63*(z-.046),max(0,y-.014))-.077
        const cuff=bevel(hypot(u,z)-.075,ankle(x,y,z))
        return min(toe,cuff)
      })
      solid(leg,'stud',[s*.183,.069,.008],[.023,.03,.03])
    }

    let mesh,field
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.4485,-.02875,-.3105],max:[.4485,1.16725,.3105]}, resolution=.012
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(field.sdf(x,y,z),-y)
        return d<0?min(-.00014,d):max(.00014,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1500000}))
      const target=14500
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:8000000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Chronobell reduction failed: '+status)
      const topology=connectedSurface({points,faces:triangles})
      const edges=new Map()
      for(const f of triangles) for(let i=0;i<3;i++) {
        const a=f[i], b=f[(i+1)%3], key=min(a,b)*points.length+max(a,b)
        edges.set(key,(edges.get(key)||0)+1)
      }
      if(topology.faces.length!==target||[...edges.values()].some(n=>n!==2))
        throw new Error('Open or disconnected Chronobell mesh')
      mesh=K.model.fromSculpt(S,{name:'Chronobell',fur:false,bounds,resolution,topology})
      mesh.points=mesh.points.map(([x,y,z])=>[x,y<.003?0:y,z])
      mesh.sampleSurface=sampleSurface
    }

    function sampleSurface([X,y,z],n) {
      const x=abs(X), {material:{kind},distance}=field.surfaceAt(X,y,z)
      const brush=strokes(B,x+.31*z,y-.49*x,z+.25*y)
      const light=fade(-.95,.86,n[1]+.21*n[2]-.16*n[0]+brush)
      const ramp=(a,b)=>mix(a,b,light)
      const bronze=ramp([107,76,42],[204,166,112])
      const gold=ramp([184,132,40],[255,213,107])
      const ivory=ramp([207,199,184],[255,248,229])
      const cloth=ramp([24,28,62],[60,68,123])
      let c=bronze, roughness=.34, metallic=.62, emission=[0,0,0], shade=1
      function paint(color) {
        c=color
        if(c===gold) { metallic=.72; roughness=.28 }
        if(c===ivory) { metallic=.08; roughness=.48 }
        if(c===cloth) { metallic=0; roughness=.72 }
      }
      const seam=(d,w=.004)=>{shade*=.48+.52*fade(0,w,abs(d))}
      if(kind==='bell') {
        shade*=.935
        const {a,h,r,panel,band}=bell(x,y,z)
        if(a>PI/10&&panel>0) paint(ivory)
        if(a>PI/10&&band>.93) seam(panel,.006)
        if(band<1) {
          if(band<.27||band>.91) paint(gold)
          const u=a*5/PI, v=band-.59, w=abs(u-round(u))
          const dx=1.62*(w-.295)
          const curl=hypot(dx,v)-.104-.022*atan2(v,dx)
          const wave=v-.151*cos((w-.295)*PI/.205)
          const line=w>.295&&v>.025||w>.39?abs(wave):abs(curl)
          if(line<.043||star(1.62*w,v)<.155) paint(gold)
          seam((line-.061)*.078,.003)
          seam((band-.28)*.08)
          seam((band-.91)*.08)
          if(r<.227&&h<.025) shade*=.56
          if(band<.075) shade*=.75
        }
        if(y>.927) {
          if(abs(y-.94)<.006||abs(y-.969)<.004||abs(y-.956-.006*cos(18*a))<.0025) paint(gold)
          seam(y-.934)
          seam(y-.971,.005)
        }
      }
      if(kind==='sun'||kind==='striker'||kind==='stud') {
        paint(gold)
        if(kind==='sun') {
          const v=y-(z>0?.863:.826)
          seam(hypot(x,v)-.032,.008)
          seam(sun(x,v)-.073,.012)
        } else if(kind==='striker') {
          const u=x-.345, v=y-.218
          shade*=u+.13*v>abs(v-.13*u)?.8:v-.13*u>abs(u+.13*v)?1.1:.96
        }
      }
      if(kind==='visor') {
        const d=hypot((x-.075)/.029,(y-.686)/.035)
        const f=z>.14?fade(1.1,.88,d):0
        c=mix([18,22,45],mix([75,232,255],[153,246,255],fade(.75,.1,d)),f)
        emission=[.18*f+.34*f*fade(.85,.1,d),.85*f,f]
        roughness=.16
        metallic=0
      }
      if(kind==='ivory'||kind==='shin') {
        paint(ivory)
        if(kind==='ivory') seam(x-.68*max(0,.421-y))
        else {
          const h=ankle(x,y,z)
          if(h<.018||y>.17) paint(gold)
          seam(h-.018)
        }
      }
      if(kind==='joint') {
        if(x>.2&&y>.397&&y<.449) paint(ivory)
        else shade*=.54
      }
      if(kind==='belt') {
        if(x<.032) paint(gold)
        seam(x-.032)
      }
      if(kind==='cloth') paint(cloth)
      if(kind==='mantle') {
        paint(cloth)
        seam(neck(x,y,z)+.005,.01)
      }
      if(kind==='clasp') {
        const r=hypot(x,y-.48)
        paint(r<.03?ivory:gold)
        seam(r-.03)
      }
      if(kind==='tab'||kind==='cloak'||kind==='cape') {
        const {edge,hem,a}=cloak(x,y,z)
        const d=kind==='tab'?tab(x,y):edge
        paint(cloth)
        if(d<.015||kind==='cape'&&abs(y-hem-.038-.009*cos(12*a))<.0035) paint(gold)
        seam(d-.016)
        const stars=kind==='tab'?[[0,.216,.017]]:kind==='cloak'?
          [[.103,.423,.023],[.157,.321,.014],[.143,.242,.029],[.204,.272,.018]]:
          [[0,.23,.033],[.093,.298,.022],[.167,.248,.024],[.062,.398,.012],[.143,.361,.014]]
        for(const [u,v,r] of stars) if(star(x-u,.78*(y-v))<r) paint(gold)
        const i=round(a*13), j=round(y*22)
        if((i+3*j)%4===0&&hypot(.17*(a-i/13)-.006*cos(i+j),y-j/22-.014*sin(9*i+j))<.0035) paint(gold)
      }
      if(kind==='pauldron'||kind==='cuff') {
        const {u,h}=arm(x,y,z)
        if(kind==='pauldron') {
          if(h>.012) paint(gold)
          const d=hypot(u,h+.012)
          if(d<.012) paint(ivory)
          seam(d-.014)
          seam(h-.011)
        } else {
          const edge=min(h-.157+.028*fade(.042,0,abs(u)),.26-h)
          const d=star(u,h-.195)
          paint(edge<.016||d<.038?gold:ivory)
          seam(edge-.016)
          seam(d-.039,.011)
          if(d<.038) shade*=.83
        }
      }
      if(kind==='boot') {
        shade*=.89
        if(y<.015) shade*=.57
        if(abs(ankle(x,y,z)+.01)<.009) paint(gold)
        seam(z+.21*(x-.13)-.101)
      }
      const close=field.sdf(X+.014*n[0],y+.014*n[1],z+.014*n[2])-distance
      shade*=1-.22*fade(.013,.002,close)
      const clearance=field.sdf(X+.043*n[0],y+.043*n[1],z+.043*n[2])-distance
      shade*=(.79+.45*brush)*(1-.4*fade(.042,.003,clearance))
      return {color:c.map(a=>min(1,a*shade/255)**2.2),normal:n,roughness,metallic,emission}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.57,0],dist:2.7,pitch:.1,yaw:.4}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3.2, rise=.006*sin(2*a)+.001*sin(4*a)
      pup.pose.body={pos:[0,rise,0]}
      for(const side of ['L','R']) pup.pose['leg'+side]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.4*sin(2*a-.4),3*sin(a),2*cos(a)]}
      pup.pose.tail={rot:[3*cos(2*a),3*sin(a-.5),1.5*cos(a)]}
      pup.pose.armL={rot:[3*sin(a-.6),0,1.5*cos(2*a)]}
      pup.pose.armR={rot:[-3*sin(a-.6),0,-1.5*cos(2*a)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3.2,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    const names=['body','head','tail','armL','armR','legL','legR']
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||!model.animations[0]?.frames.length) throw new Error('Incomplete Chronobell rig')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:0}))
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    const soles=new Set()
    for(const [i,[x,y]] of mesh.points.entries()) if(y===0) {
      const leg=x>0?'legL':'legR'
      if(mesh.partTags[i]!==leg) throw new Error('Invalid boot tag')
      soles.add(leg)
      skin[i]=[[names.indexOf(leg),1]]
    }
    if(soles.size!==2||model.joints.length!==7||skin.some(row=>!row.length||
      row.some(([i,w])=>!names[i]||w<0||!Number.isFinite(w))||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Invalid Chronobell skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'chronobell',name:'Chronobell',seed:149,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
