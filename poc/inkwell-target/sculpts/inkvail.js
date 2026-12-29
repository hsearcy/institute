const { fade, mix, strokes, portrait, finish } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI, atan2, exp, sqrt } = Math

// A sliver at the tip of a tentacle can straddle a single tetrahedron.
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
  if(size<.99*points.length) throw new Error('Detached Inkvail part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,triangles:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i]))}
}

const tau=2*PI
const ink=[32,16,43], pearl=[194,179,207], cyan=[59,226,245]
const eyes=portrait(.094,.949,.05,.045,[219,156,38])
const sweepBack=y=>.249*max(0,(y-1.012)/.328)**2.4
const brim=a=>1.081+.045*max(0,cos(a))**4-.034*sin(2*a)**2-.096*max(0,-cos(a))**3+.014*sin(a)**12
const width=a=>.365-.128*max(0,cos(a))**2-.024*max(0,-cos(a))**2

// Slide the mantle aft as it narrows, leaving a rolled lip over the face.
function hood(x,y,z) {
  const w=z+sweepBack(y), r=hypot(x,w), a=atan2(abs(x),w)
  const h=y-brim(a), t=max(0,(y-1.012)/.328)
  const flare=(width(a)-.19)*exp(-25*max(0,h))
  const roof=((max(0,r-flare)/.195)**2+t**1.55-1)*.102
  const underside=-h-.021-.28*(width(a)-r)
  const bevel=max(0,.044-abs(roof-underside))
  return max(roof,underside)+bevel*bevel/.176
}

// Distances in the unwrapped mantle. Each scroll tapers into its centre.
function scroll(u,v,scale) {
  const r=hypot(u,v)/scale
  let a=atan2(v,u)+PI
  if(a<1.3 && r<.025) a+=tau
  const spiral=abs(r-(.047-.0056*a))-.0045-.006*fade(7,2,a)
  const stem=abs(u+.047*scale+.011*sin(47*v)-.009*fade(.06,.175,v))
  return min(spiral+max(0,a-6.95)*.016,v<0?1:stem-.01*scale*fade(.19,.035,v)+max(0,v-.18))
}
function markings(a,x,y) {
  const u=.214*a
  let d=scroll(u-.352,y-1.157,1.02)
  if(a<1.08) d=min(d,scroll(x+.027*fade(1.114,1.246,y)-.147,y-1.132,.74))
  if(a>2.04) d=min(d,scroll(x-.149,y-1.046,.91))
  for(const [q,h,r] of [[.069,1.225,.014],[.068,1.17,.009],[.217,1.077,.01],
    [.239,1.217,.015],[.236,1.175,.009],[.375,1.118,.009],[.605,1.147,.008],[.61,1.028,.008]])
    d=min(d,hypot(u-q,(y-h)*.9)-r)
  return d
}

function smile(x,y) {
  const u=abs(x)
  const line=abs(y-.859-4.5*x*x-.026*x)
  const corner=hypot((u-.064)*.72,y-.877+.6*(u-.064)-.026*x)
  return min(max(line-.0035,u-.064),corner-.0046)
}

// Turn the eye round the cheek and lower the inner corner of the lid.
function orbital(x,y,z) {
  const lateral=abs(x)-.098
  const u=(.87-.32*fade(.004,.065,lateral))*lateral-.31*(z-.166)
  return [Math.sign(x)*(.094+u),y+max(0,.013-.47*u+4*u*u)*fade(.937,.993,y)]
}

function eye(X,Y,n,base) {
  const u=(abs(X)-.094)/.05, v=(Y-.949)/.045, r=hypot(u,v)
  if(r>1.08) return
  const pupil=hypot((u+.094)/.589,(v-.052)/.68)
  let c=mix([147,67,18],[243,186,68],fade(.84,-.36,v))
  c=mix(c,[255,235,119],fade(-.34,-.95,v))
  c=mix(c,mix([20,12,29],[66,35,57],fade(.1,-.75,v)),fade(1.05,.93,pupil))
  const edge=fade(.88,1.025,max(r+.066*v,v+.19-.16*u))
  c=mix(mix(c,ink,edge),base,fade(1,1.08,r))
  const dx=Math.sign(X)*(u+.094)
  const flash=max(fade(.218,.125,hypot(dx+.24,v-.27)),fade(.122,.047,hypot(dx-.29,v+.31)))
  c=mix(c,[255,255,255],flash)
  const light=.096*(1-edge)*fade(.91,1.1,pupil)*fade(.69,-.39,v)
  return {color:c.map(q=>(q/255)**2.2),normal:n,roughness:.25,metallic:0,
    emission:[light+.45*flash,.55*light+.45*flash,.04*light+.45*flash]}
}

const finHeight=(x,d)=>.398-.232*fade(.072,.375,d)+.059*fade(.38,.523,d)
  +(.042*fade(.025,.22,x)-.055*fade(.212,.31,x)-.021*sin(18*x))*fade(.14,.39,d)

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, coat={r:[1,2,3,4]}, res=.016
    const joint=(name,pivot)=>parts[name]={pivot,parent:name==='body'?undefined:'body',slices:1}
    const ball=(tag,p,r,k=.022)=>S.ball(p,r,coat,{tag,k,res})
    joint('body',[0,.464,0])
    joint('head',[0,.812,.008])
    joint('tail',[0,.409,-.091])
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.152,.707,0])
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.091,.396,0])
    ball('body',[0,.48,0],[.135,.15,.122])
    ball('body',[0,.599,.006],[.119,.19,.112],.065)
    ball('body',[0,.694,.004],[.174,.114,.13],.055)
    ball('body',[0,.796,0],[.099,.108,.092],.048)
    ball('head',[0,.954,.006],[.181,.163,.172])
    ball('head',[0,.884,.064],[.161,.084,.134],.038)
    const cups=[]
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side
      const p=(x,y,z)=>[s*x,y,z]
      const sweep=(tag,path,r,end,k=.022)=>S.tube(path.map(q=>p(...q)),r,end,coat,{tag,res,k})
      ball('head',p(.099,.89,.103),[.071,.062,.073],.034)
      ball('head',p(.103,.949,.112),[.063,.059,.057],.025)
      sweep('head',[[.043,.959,.173],[.071,.979,.166],[.109,.993,.144],[.143,.99,.109]],.017,.01,.014)

      sweep(leg,[[.082,.404,0],[.117,.329,.032],[.144,.258,.058]],.089,.071,.042)
      sweep(leg,[[.145,.262,.055],[.161,.177,.001],[.163,.115,-.017],[.169,.061,0]],.068,.076,.032)
      ball(leg,p(.183,.046,.059),[.091,.055,.113],.023)
      ball(leg,p(.204,.04,.124),[.085,.047,.076],.025)

      ball('body',p(.092,.689,-.078),[.061,.074,.045],.029)
      ball(arm,p(.155,.718,.001),[.075,.074,.079],.035)
      const {sd}=sweep(arm,[[.155,.72,0],[.192,.646,.012],[.236,.583,.026],
        [.28,.541,.04],[.324,.523,.05],[.363,.528,.058],[.395,.551,.065],
        [.402,.589,.07],[.39,.627,.073],[.366,.672,.073],[.359,.704,.07],
        [.367,.728,.064],[.387,.741,.057],[.409,.741,.05],[.429,.728,.043],[.436,.71,.04]],
        t=>.063-.016*fade(.02,.4,t)-.037*fade(.5,1,t),0,.026)
      // Project the two rows onto the arm before seating the cups.
      for(const face of [1,-1]) {
        for(const [x,y,z,r] of [[.262,.49,.039,.015],[.304,.472,.047,.017],
          [.351,.475,.055,.018],[.397,.494,.06,.017],[.433,.532,.065,.016],
          [.449,.579,.07,.016],[.436,.623,.073,.015],[.411,.659,.073,.013],[.391,.691,.071,.011]]) {
          const w=z+face*r*(face>0?3.3:2.2), d=(a,b,c)=>sd(s*a,b,c), h=.002
          const normal=K.V.norm([d(x+h,y,w)-d(x-h,y,w),d(x,y+h,w)-d(x,y-h,w),d(x,y,w+h)-d(x,y,w-h)])
          const center=[x,y,w].map((q,i)=>q-normal[i]*(d(x,y,w)+.51*r))
          ball(arm,p(...center),r,.004)
          if(s>0) cups.push([...center,r,...normal])
        }
      }
    }
    // The web fans out into two raised tips behind a thicker central keel.
    S.tube([[0,.42,-.07],[0,.392,-.152],[0,.342,-.213],[0,.268,-.281],
      [0,.182,-.34],[0,.148,-.395],[0,.165,-.448],[0,.218,-.526]],
      t=>.09-.078*t**2,0,coat,{tag:'tail',res,k:.04})
    S.solid([0,.29,-.326],.398,(X,y,z)=>{
      const x=abs(X), d=.326-z
      const edge=max(x-.28*fade(.082,.466,d)-.016,d-.453+.038*sin(17*x),.119-d)
      const sheet=abs(y+.29-finHeight(x,d))-.019*(1-fade(.316,.466,d))-.005*fade(.214,.28,x)
      return hypot(max(0,edge),max(0,sheet))-.013
    },(step,f)=>{
      for(let d=.12;d<.5;d+=step) for(let x=-.31;x<.31;x+=step)
        f(x,finHeight(abs(x),d)-.29,.326-d)
    },coat,{tag:'tail',res,k:.021})
    S.solid([0,1.105,0],.475,(x,y,z)=>hood(x,y+1.105,z),(step,f)=>{
      for(let a=0;a<tau;a+=step/.36) for(let t=0;t<=1;t+=step/.56) {
        const y=brim(a)+(1.34-brim(a))*t
        const r=.195*sqrt(1-max(0,(y-1.012)/.328)**1.55)+(width(a)-.19)*exp(-25*(y-brim(a)))
        f(r*sin(a),y-1.105,r*cos(a)-sweepBack(y))
      }
    },coat,{tag:'head',res,k:.012})

    function depth(x,y,z) {
      if(abs(x)>.23 && y>.44 && y<.72) {
        for(const [u,v,w,r,i,j,k] of cups) {
          const a=abs(x)-u, b=y-v, c=z-w
          const axial=(a*i+b*j+c*k)/r
          if(axial<.45 || axial>1.4) continue
          const radial=sqrt(max(0,(a*a+b*b+c*c)/(r*r)-axial*axial))
          if(radial<.65) return -.24*r*k*fade(.65,.12,radial)*fade(.45,.8,axial)
        }
      }
      if(y<.82 || y>1.028 || z<.08) return 0
      const [u,v]=orbital(x,y,z)
      return fade(.08,.126,z)*(eyes.depth(u,v)-.0025*fade(.008,-.003,smile(x,y)))
    }
    let mesh
    function sampleSurface([X,y,z],n,ao) {
      const x=abs(X), tag=mesh.tagAt([X,y,z])
      const brush=strokes(B,X+.022*sin(y*23),y,z)+.45*strokes(B,2*X,3*y,2*z)
      let c=mix([58,44,93],[99,52,102],fade(.72,.32,y)), glow=0, roughness=.47
      if(tag==='head') {
        const a=atan2(x,z+sweepBack(y)), h=y-brim(a)
        if(hood(x,y,z)<.006) {
          c=mix([35,27,55],[86,49,103],fade(1.34,1.018,y))
          c=mix(c,[158,76,135],.53*fade(.108,-.002,h))
          c=mix(c,[245,163,207],.31*fade(.013,.001,abs(h-.009)))
          c=mix(c,[37,24,62],fade(.005,-.017,h))
          const d=markings(a,x,y)
          glow=fade(.003,-.002,d)*fade(-.005,.016,h)
          c=mix(c,[39,167,215],.41*fade(.019,0,d)*fade(-.005,.016,h))
          roughness=.42
        } else {
          c=mix([41,34,74],[106,88,145],fade(-.07,.177,z))
          const cheek=hypot((x-.111)/.069,(y-.88)/.051,(z-.122)/.152)
          const chin=y-.932+2.64*x*x
          c=mix(c,pearl,max(fade(1.12,.9,cheek),fade(.011,-.01,chin)*fade(.02,.089,z)))
          c=mix(c,[255,166,184],.39*fade(.066,.01,hypot(x-.132,y-.884))*fade(.063,.14,z))
          if(z>.075) {
            const [u,v]=orbital(X,y,z)
            c=mix(c,[47,15,43],eyes.shadow(u,v))
            const iris=eye(u,v,n,c)
            if(iris) return iris
            const q=(x-.091)/.054
            const brow=y-.989-.021*q+.014*q*q
            const arch=fade(1.18,.85,abs(q))
            c=mix(c,ink,arch*fade(.014,.003,abs(brow+.009)))
            c=mix(c,[133,107,162],arch*fade(.014,.002,abs(brow-.003)))
            glow=.76*fade(1.2,.6,hypot((x-.073)/.032,(y-1.021-.43*(x-.073)+6*(x-.073)**2)/.008))
            c=mix(c,ink,fade(.002,-.001,smile(X,y)))
          }
        }
      } else if(tag==='body') {
        const bib=hypot(x/(.091+.037*fade(.545,.662,y)),(y-.554)/.218)
        c=mix(c,pearl,fade(1.052,.957,bib)*fade(.041,.09,z))
      } else if(tag==='tail') {
        const ray=sin(21*x+.68*(-z-.37))
        const dorsal=mix([59,46,94],[153,77,137],fade(.036,.195,x)*(.73+.23*ray))
        c=mix(c,dorsal,fade(.091,.176,-z))
        const under=fade(-.15,-.74,n[1]+.5*fade(-.12,-.73,n[2]))
        c=mix(c,[193,161,197],under*fade(.109,.18,-z))
      } else if(tag.startsWith('arm')) {
        c=mix([64,49,99],[136,65,122],fade(.163,.398,x))
        const outward=n[0]*Math.sign(X)
        const underside=.73*abs(n[2])-.78*n[1]+max(0,outward)*.58
        c=mix(c,[208,168,205],fade(.227,.287,x)*fade(.718,.674,y)*fade(.62,.75,underside))
        for(const [u,v,w,r,i,j,k] of cups) {
          const d=hypot(x-u,y-v,z-w)/r
          if(d>1.6) continue
          const axial=((x-u)*i+(y-v)*j+(z-w)*k)/r
          const radius=sqrt(max(0,d*d-axial*axial))
          c=mix(c,[102,54,103],fade(1.2,.84,radius))
          c=mix(c,[236,195,224],fade(.89,.65,radius))
          c=mix(c,[118,68,120],fade(.53,.25,radius))
        }
        const u=.78*x-.63*abs(z)
        const d=min(hypot(u-.115,(y-.743)*.79)-.021,hypot(u-.15,y-.692)-.012,
          hypot(u-.092,y-.703)-.008)
        glow=.84*fade(.004,-.003,d)
      } else {
        c=mix([65,39,84],[110,54,105],fade(.162,.03,y)+.74*fade(.23,.34,y))
        const spots=min(hypot(z-.041,y-.329)-.016,hypot(z-.005,y-.348)-.009,
          hypot(z-.016,y-.302)-.011,hypot(z-.079,y-.296)-.009)
        c=mix(c,[156,93,145],.52*fade(.005,-.005,spots)*fade(.147,.194,x))
        c=mix(c,[212,167,201],fade(.121,.06,x)*fade(.146,.274,y))
      }
      const light=(.908+.42*brush+.032*n[1])*(.36+.64*ao)
      c=mix(c.map(q=>q*light),cyan,glow)
      return {color:c.map(q=>min(1,q/255)**2.2),normal:n,roughness,metallic:0,
        emission:[.006*glow,.256*glow,.328*glow]}
    }
    if(options) {
      const field=S.modelSource().field
      const bounds={min:[-.48,-.01,-.56],max:[.48,1.367,.28]}, resolution=.0109
      const raw=K.model.fromSdf((x,y,z)=>{
        const d=max(.0178-y,field.sdf(x,y,z))
        return d<0?min(-.00015,d):max(.00015,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:900000})
      const target=options.targetTriangles??14500
      const reduced=K.procedural.geometry.simplifyQEM(connectedSurface(raw),
        {target,maxPairs:5000000,minNormal:.18})
      if(reduced.status!=='ok' || reduced.triangles.length!==target)
        throw new Error('Inkvail reduction failed: '+reduced.status)
      if(reduced.points.length!==target/2+2) throw new Error('Tunnel in Inkvail surface')
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Inkvail',fur:false,resolution,bounds,topology})
      finish(mesh,field,sampleSurface,depth)
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.67,0],dist:3.32,pitch:.08,yaw:.35}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*tau/2.8, rise=.007*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      pup.pose.legL={pos:[0,-rise,0]}
      pup.pose.legR={pos:[0,-rise,0]}
      pup.pose.head={rot:[2*sin(a),3*cos(a),2*sin(a)]}
      pup.pose.armL={rot:[7*sin(a),3*cos(a),8*cos(a)]}
      pup.pose.armR={rot:[7*sin(a+.55),-3*cos(a),-8*cos(a+.6)]}
      pup.pose.tail={rot:[5*cos(a),12*sin(a),3*cos(a)]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:2.8,pose}]})
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const skin=mesh.points.map(([X,y,z])=>{
      const x=abs(X), side=X>0?'L':'R'
      const head=fade(.746,.837,y)*fade(.23,.16,x)+fade(.837,.872,y)*fade(.16,.23,x)
      const arm=fade(.109,.208,x)*fade(.437,.509,y)*fade(.822,.765,y)
      const tail=fade(-.084,-.179,z)*fade(.55,.412,y)
      const leg=fade(.475,.315,y)*fade(.014,.084,x)
      const row=[]
      let rest=1
      for(const [name,w] of [['head',head],['arm'+side,arm],['tail',tail],['leg'+side,leg],['body',1]]) {
        if(w*rest>0) row.push([puppet.order.indexOf(name),w*rest])
        rest*=1-w
      }
      return row
    })
    if(model.joints.map(j=>j.name).join()!=='body,head,tail,armL,armR,legL,legR' || skin.some(row=>!row.length || row.length>4 ||
      row.some(([i,w])=>i<0 || i>=7 || w<0 || !Number.isFinite(w)) ||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6)) throw new Error('Incomplete Inkvail skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'inkvail',name:'Inkvail',seed:44,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
