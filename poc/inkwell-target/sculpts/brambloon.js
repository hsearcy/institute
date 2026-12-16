const {fade, mix, strokes} = require('./starter-finish')
const {abs, min, max, sin, cos, hypot, sqrt, PI, atan2} = Math
const tau=2*PI

// Small enclosed pockets can occur between overlapping locks of fur.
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
  for(let i=0;i<parent.length;i++) counts.set(root(i),(counts.get(root(i))||0)+1)
  const [main,size]=[...counts].sort((a,b)=>b[1]-a[1])[0]
  if(size<points.length*.99) throw new Error('Disconnected Brambloon part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,triangles:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i]))}
}

// Interpolate octagonal cross sections along a split piece of oak.
// Each station gives the centre and half-widths in the two transverse axes.
// The paint follows the same ridges as the carved surface.
function timber(axis,rows) {
  const u=(axis+1)%3, v=(axis+2)%3
  const first=rows[0][axis], last=rows.at(-1)[axis], sign=Math.sign(last-first)
  const center=mix(rows[0].slice(0,3),rows.at(-1),.5)
  let radius=0
  for(const p of rows) radius=max(radius,hypot(p[axis]-center[axis],
    abs(p[u]-center[u])+p[3],abs(p[v]-center[v])+p[4]))
  function section(t) {
    let i=1
    while(i<rows.length-1 && (t-rows[i][axis])*sign>0) i++
    return i
  }
  function distance(x,y,z,paint) {
    const t=axis===0?x:axis===1?y:z
    const i=section(t), a=rows[i-1], b=rows[i]
    const f=min(1,max(0,(t-a[axis])/(b[axis]-a[axis])))
    const w=a[3]+f*(b[3]-a[3]), h=a[4]+f*(b[4]-a[4])
    const du=(u===0?x:u===1?y:z)-a[u]-f*(b[u]-a[u])
    const dv=(v===0?x:v===1?y:z)-a[v]-f*(b[v]-a[v])
    const side=abs(du)/w, face=abs(dv)/h
    if(paint) {
      paint.t=(t-first)/(last-first)
      paint.angle=atan2(dv/h,du/w)
      paint.ridge=min(abs(.49-side),abs(.49-face))
    }
    return max((first-t)*sign,(t-last)*sign,abs(du)-w,abs(dv)-h,
      (side+face-1.49)*w*h/sqrt(w*w+h*h))
  }
  function sample(res,emit) {
    for(let i=1;i<rows.length;i++) {
      const a=rows[i-1], b=rows[i]
      const steps=Math.ceil(hypot(...a.map((n,j)=>n-b[j]))/res)
      for(let j=0;j<=steps;j++) {
        const p=mix(a,b,j/steps)
        for(let r=0;r<tau;r+=res/max(p[3],p[4])) {
          const q=p.slice(0,3)
          q[u]+=p[3]*cos(r)
          q[v]+=p[4]*sin(r)
          emit(...q.map((n,k)=>n-center[k]))
        }
      }
    }
  }
  return {center,radius,distance,sample}
}

// The tail arches over a tucked tip. Keep its lower inside curve separate
// from the rump so the plume can swing from its base.
const curl=[
  [.266,-.152,.114],[.262,-.315,.138],[.388,-.416,.155],
  [.563,-.47,.193],[.703,-.514,.227],[.739,-.564,.239],
  [.703,-.648,.227],[.57,-.694,.203],[.433,-.697,.172],
  [.322,-.658,.151],[.251,-.59,.121],[.237,-.517,.091],
  [.267,-.465,.064],[.309,-.452,.042],[.342,-.475,.024]
]
const path=[curl[0]]
for(let i=1;i<curl.length;i++) for(const t of [.25,.75]) path.push(mix(curl[i-1],curl[i],t))
path.push(curl.at(-1))
const arcs=path.slice(1).map(([y,z,r],i)=>{
  const [a,b,w]=path[i], dy=y-a, dz=z-b, dr=r-w, len=hypot(dy,dz)
  return {a,b,w,dy,dz,dr,len,slope:dr/sqrt(len*len-dr*dr)}
})
function plume(x,y,z) {
  x/=1.24
  let d=2
  for(const {a,b,w,dy,dz,dr,len,slope} of arcs) {
    const along=((y-a)*dy+(z-b)*dz)/len
    const cross=((y-a)*dz-(z-b)*dy)/len
    const r2=x*x+cross*cross
    const t=min(1,max(0,(along+sqrt(r2)*slope)/len))
    d=min(d,sqrt(r2+(along-t*len)**2)-w-t*dr)
  }
  return d
}

module.exports = ({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[], tips=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.435,0])
    joint('head',[0,.776,.085],.165)
    joint('tail',[0,.278,-.216],.142)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.316,.575,.247],.238)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.209,.239,.033],.18)

    const coat=(fur,wood)=>({r:[1,2,3,4],fur,wood})
    let g=0
    function region(tag,s=1,k=.026) {
      const opts={tag,k,g:++g,res:.026}
      const mirror=([x,y,z])=>[s*x,y,z]
      const ball=(p,r,fur)=>S.ball(mirror(p),r,coat(fur),opts)
      const tube=(path,r,end,fur)=>S.tube(path.map(mirror),r,end,coat(fur),opts)
      function lock(fur,r,...path) {
        const pts=path.map(mirror)
        tips.push({tip:pts.at(-1),base:pts.at(-2),fur})
        S.tube(pts,t=>.011+(r-.011)*(1-t)*(1+.53*t),0,coat(fur),{...opts,g:++g})
      }
      return {ball,tube,lock}
    }
    function oak(axis,rows,s=1) {
      const wood=timber(axis,rows.map(([x,...p])=>[s*x,...p]))
      const {center:[a,b,c],radius,distance,sample}=wood
      S.solid([a,b,c],radius,(x,y,z)=>distance(x+a,y+b,z+c),sample,
        coat('oak',wood),{tag:'head',g:++g,k:.004,res:.019})
    }

    const trunk=region('body',1,.058)
    trunk.ball([0,.395,.009],[.321,.268,.283])
    trunk.ball([0,.622,.022],[.31,.25,.236])
    trunk.ball([0,.74,.063],[.271,.174,.222])
    trunk.ball([0,.405,.184],[.155,.242,.128],'bib')
    trunk.lock('bib',.092,[0,.705,.264],[0,.631,.3],[0,.545,.32])
    const skull=region('head',1,.032)
    skull.ball([0,.976,.077],[.28,.221,.257],'face')
    skull.ball([0,.882,.19],[.244,.153,.181],'face')
    skull.ball([0,.812,.331],[.122,.096,.096],'face')
    skull.ball([0,.882,.349],[.091,.069,.064],'face')
    region('head').ball([0,.899,.474],[.043,.029,.033],'nose')

    // Crown, broken crest and the middle keystone of the V-shaped brow.
    region('head').ball([0,1.062,.07],[.277,.151,.257],'cap')
    oak(2,[[0,1.123,.28,.047,.064],[0,1.233,.189,.071,.095],
      [0,1.332,.066,.063,.076],[0,1.391,-.055,.041,.032],[0,1.407,-.087,.026,.013]])
    oak(2,[[0,1.17,.106,.081,.078],[0,1.255,-.062,.102,.076],
      [0,1.288,-.155,.081,.068],[0,1.297,-.248,.047,.021]])
    oak(2,[[0,1.144,-.064,.093,.069],[0,1.193,-.191,.105,.067],
      [0,1.157,-.293,.063,.041],[0,1.128,-.326,.038,.016]])
    oak(1,[[0,.926,.396,.013,.012],[0,.985,.387,.048,.051],
      [0,1.06,.352,.061,.06],[0,1.117,.327,.039,.052],[0,1.15,.315,.016,.014]])

    for(const s of [-1,1]) {
      const side=s>0?'L':'R'
      const head=region('head',s,.029)
      head.ball([.109,.96,.309],[.093,.08,.073],'face')
      head.ball([.188,.859,.202],[.122,.1,.121],'face')
      head.lock('cheek',.07,[.152,.893,.265],[.24,.903,.237],[.31,.865,.19])
      head.lock('cheek',.079,[.121,.872,.254],[.218,.854,.241],[.321,.802,.157])
      head.lock('cheek',.069,[.117,.845,.241],[.185,.827,.25],[.274,.77,.208])
      region('head',s).ball([.041,.876,.418],[.059,.041,.054],'pad')
      const ear=S.ball([s*.236,1.145,.113],[.09,.098,.078],coat('ear'),{hold:true})
      const cup=S.ball([s*.246,1.155,.185],[.062,.067,.051],coat('ear'),{hold:true})
      S.join('cut',ear,[cup],{tag:'head',g:++g,k:.008,r:.009,res:.019})

      // The underside of each brow rises towards the temple.
      oak(0,[[.012,.972,.384,.036,.034],[.081,1.021,.368,.048,.059],
        [.171,1.082,.322,.052,.058],[.229,1.104,.263,.031,.05],
        [.26,1.143,.224,.01,.015]],s)
      oak(0,[[.158,1.055,.295,.042,.044],[.227,1.03,.242,.043,.057],
        [.281,1.041,.174,.042,.048],[.337,1.079,.13,.009,.015]],s)
      oak(1,[[.036,1.069,.237,.051,.043],[.067,1.192,.197,.057,.057],
        [.095,1.299,.151,.044,.039],[.112,1.354,.118,.018,.015]],s)
      for(let i=0;i<4;i++) {
        const a=.15+i*.47, h=cos(a), w=sin(a)
        oak(1,[[.108*w,1.195,.078-.105*h,.046,.059],
          [.225*w,1.104,.078-.229*h,.071,.092],
          [.281*w,1.012,.078-.282*h,.069,.083],
          [.339*w,.913+.039*(i%2),.078-.348*h,.019,.022]],s)
      }

      const collar=region('body',s)
      collar.ball([.103,.72,.19],[.125,.09,.096],'bib')
      collar.lock('bib',.076,[.096,.754,.195],[.17,.736,.191],[.248,.691,.187])
      collar.lock('bib',.075,[.091,.734,.24],[.165,.709,.248],[.218,.645,.238])
      collar.lock('bib',.072,[.053,.724,.26],[.117,.68,.28],[.157,.602,.283])
      collar.lock('bib',.062,[.033,.716,.278],[.074,.638,.303],[.087,.577,.307])
      for(let i=0;i<3;i++)
        collar.lock('bib',.053,[.059,.551-.109*i,.237],[.093,.493-.105*i,.241],[.135,.429-.102*i,.236])

      const leg='leg'+side, thigh=region(leg,s,.031)
      thigh.ball([.224,.255,.001],[.163,.185,.211],'haunch')
      thigh.ball([.248,.148,.014],[.13,.12,.147],'boot')
      thigh.lock('haunch',.078,[.258,.336,.041],[.321,.265,.042],[.363,.188,.044])
      thigh.lock('haunch',.071,[.244,.332,.117],[.28,.256,.13],[.328,.176,.12])
      thigh.ball([.266,.059,.052],[.12,.077,.145],'boot')
      for(const i of [-1,0,1]) {
        const x=.274+i*.079, z=.171-.017*abs(i)-.015*i
        region(leg,s).ball([x,.046,z],[.052,.063,.089],'boot')
      }

      const arm='arm'+side, upper=region(arm,s,.032)
      upper.ball([.288,.661,.054],[.16,.146,.161],'sleeve')
      upper.tube([[.279,.676,.045],[.366,.598,.103],[.379,.567,.189]],.131,.134,'sleeve')
      upper.lock('sleeve',.075,[.299,.708,.043],[.373,.674,.049],[.438,.62,.022])
      const paw=region(arm,s,.017)
      paw.tube([[.379,.567,.18],[.368,.549,.266],[.337,.507,.312]],.138,.136,'paw')
      for(const i of [-1,0,1]) {
        const x=.339+i*.076, y=.449-i*.051+.019*abs(i), z=.373-.069*i
        region(arm,s).tube([[x-.015*i,.53-.034*i,.299-.039*i],[x,y,z]],.064,.05,'paw')
        paw.lock('ivory',.043,[x,y,z],[x-.012,y-.044,z+.046],
          [x-.035,y-.086,z+.069],[x-.061,y-.114,z+.073])
      }
    }

    S.solid([0,.52,-.53],.64,(x,y,z)=>plume(x,y+.52,z-.53),(res,f)=>{
      for(const {a,b,w,dy,dz,dr,len} of arcs)
        for(let t=0;t<1;t+=res/len) for(let h=0;h<tau;h+=res/(w*1.24)) {
          const r=w+dr*t, offset=r*sin(h)/len
          f(1.24*r*cos(h),a+dy*t+dz*offset-.52,b+dz*t-dy*offset+.53)
        }
    },coat('tail'),{tag:'tail',g:++g,k:.022,res:.029})

    function smile(x,y) {
      const top=.843-.012*sin(43*x)+.031*fade(.063,.089,x)
      const bottom=.748+.11*(1-sqrt(max(0,1-(x/.085)**2)))
      return max(y-top,bottom-y,x-.085)
    }
    function depth(x,y,z) {
      if(z<.296 || y<.72 || y>1.039) return 0
      x=abs(x)
      const lip=smile(x,y)
      const orbit=hypot((x-.097)/.061,(y-.956)/.054)
      const tooth=fade(.039,.03,x)*fade(.795,.81,y)*fade(.853,.836,y)
      return fade(.296,.354,z)*(.012*fade(1,0,orbit)-.017*fade(.008,-.023,lip)
        +.005*fade(.016,.001,abs(lip-.009))+.006*tooth)
    }

    let mesh,field
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.59,-.068,-.97],max:[.59,1.49,.576]}, resolution=.016
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=field.sdf(x,y,z)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:850000}))
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(raw,
        {target:options.targetTriangles??14500,minNormal:.18,maxPairs:6100000})
      if(status!=='ok') throw new Error('Brambloon reduction failed: '+status)
      // QEM freezes its output. Use editable vertices for soles, tips and facial relief.
      const topology={points:points.map(p=>p.slice()),faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Brambloon',fur:false,bounds,resolution,topology})
      // Draw the rounded ends into points after sampling the full width of each hook.
      for(const {tip,base,fur} of tips) {
        const axis=K.V.norm(K.V.sub(tip,base)), claw=fur==='ivory'
        for(const p of mesh.points) {
          const t=fade(claw ? .046 : .053,.006,K.V.dist(p,tip))
          if(!t) continue
          const along=K.V.dot(K.V.sub(p,tip),axis)
          for(let i=0;i<3;i++)
            p[i]+=t*(axis[i]*(claw ? .022 : .024)+.69*(tip[i]+axis[i]*along-p[i]))
        }
      }
      for(const p of mesh.points) {
        p[1]=max(0,p[1])
        p[2]+=depth(...p)
      }
      for(const leg of ['legL','legR']) {
        if(!mesh.points.some((p,i)=>mesh.partTags[i]===leg && p[1]===0))
          throw new Error('Ungrounded Brambloon foot: '+leg)
      }
      mesh.sampleSurface=sampleSurface
    }

    function eye(X,y,n) {
      const x=abs(X), u=x-.097, v=y-.953
      const rim=max(hypot((x-.104)/.055,(v-.19*u)/.046)-1,(y-.915-.58*x)*22)
      if(rim>.25) return
      const iris=hypot(u/.038,v/.045)
      const pupil=hypot((u+.003)/.022,(v-.005)/.03)
      let c=mix([108,46,12],[255,151,23],fade(.012,-.034,v))
      c=mix(c,[37,14,6],max(fade(1.08,.87,pupil),fade(.83,.98,iris)))
      c=mix(c,[255,246,218],fade(.96,1.09,iris))
      c=mix(c,[40,17,10],fade(-.09,.05,rim))
      const glint=max(fade(.013,.008,hypot(Math.sign(X)*u+.009,v-.008)),
        fade(.0065,.004,hypot(Math.sign(X)*u-.01,v+.015)))
      c=mix(c,[255,255,255],glint)
      const glow=.13*fade(.97,.78,iris)*fade(.89,1.04,pupil)*fade(.01,-.029,v)
      return {color:c.map(a=>(a/255)**2.2),normal:n,roughness:.28,metallic:0,emission:[glow,.44*glow,.04*glow]}
    }

    function sampleSurface([X,y,z],n) {
      const x=abs(X), baseZ=z-depth(X,y,z)
      const {material,tag,distance}=field.surfaceAt(X,y,baseZ)
      const {fur,wood}=material
      const warp=B.n3(X*7,y*6,z*7)-.5
      const flow=x+.033*sin(9*y+4*z)+.018*warp
      let brush=.71*strokes(B,flow,y,z+.22*y)+.56*strokes(B,flow*2.2,y*2,z*2+.48*y)
      let roughness=.74, shade=1
      const hue=fade(-.94,.95,n[1]+.22*n[2]+brush)
      const dark=mix([53,32,25],[98,66,54],hue)
      const cream=mix([186,133,85],[241,202,151],hue)
      const rust=mix([122,47,17],[195,88,30],hue)
      const tooth=[255,248,218]
      let c=rust
      if(tag==='head') {
        if(wood) {
          const p={}
          wood.distance(X,y,z,p)
          const grain=p.angle*.049+.006*sin(7*p.t+3*p.angle)+.009*warp
          const line=sin(grain*264+2*warp)
          const cut=fade(.81,.998,line)*fade(.56,.8,B.n3(65*grain,p.t*4,5))
          c=mix([83,34,12],[172,87,32],.47*hue+.53*fade(-.1,1,p.t))
          c=mix(c,[243,155,74],.28*fade(.096,.012,p.ridge)+.26*fade(.9,.99,p.t))
          c=mix(c,[64,26,10],cut*.73)
          // A second bevel and split grain on the central acorn scale.
          if(x<.062 && z>.358 && y>1 && y<1.13) {
            const split=abs(y-1.032-1.15*x)
            c=mix(c,[68,29,11],.78*fade(.007,.002,split))
            c=mix(c,[235,151,65],.38*fade(.005,.001,abs(y-1.042-1.15*x)))
          }
          brush=strokes(B,grain*1.6,p.t*.3,warp*.11)+.033*line
          roughness=.54
        } else if(fur==='cap') {
          c=mix([81,37,16],[143,69,28],hue)
        } else if(fur==='ear') {
          const r=hypot((x-.246)/.063,(y-1.155)/.067)
          c=mix(dark,[143,78,45],fade(1.2,.95,r)*fade(.121,.137,z))
          c=mix(c,cream,fade(.95,.61,r)*fade(.118,.136,z))
        } else {
          const fan=y+.36*x+.016*warp+.054*sin(x*7+.6)
          brush=.7*strokes(B,1.4*fan,x,z)+.56*strokes(B,3*fan,2*x,2*z)
          const mask=max(y-.892-.19*(x-.14),.18-x-.41*(.905-y))
          c=mix(cream,dark,fade(-.006,.007,mask+.10*brush+.009*cos(91*x+43*y)))
          if(z<.09) c=mix(rust,c,fade(.03,.09,z))
          if(z>.293) {
            const result=z<.411 && y>.901 ? eye(X,y,n) : null
            if(result) return result
            const muzzle=hypot(x/.112,(y-.816)/.105)
            c=mix(c,cream,fade(1.06,.96,muzzle)*fade(.311,.363,z))
            if(x<.116 && y<.929 && z>.326) {
              const lip=smile(x,y)
              let mouth=mix([135,37,28],[49,11,10],fade(.743,.842,y))
              const tongue=hypot(x/.052,(y-.756)/.03)
              mouth=mix(mouth,[245,106,94],fade(1.09,.89,tongue))
              mouth=mix(mouth,[164,50,43],fade(.004,.001,x)*fade(.758,.78,y)*fade(1,.83,tongue))
              const incisor=hypot(max(0,abs(x-.019)-.009),max(0,abs(y-.827)-.019))
              mouth=mix(mouth,tooth,fade(.009,.006,incisor))
              if(incisor<.009 && lip<-.002) {
                shade=1.13
                brush*=.12
              }
              c=mix(c,[106,47,24],.75*fade(.012,.003,lip))
              c=mix(c,mouth,fade(.003,-.002,lip))
              const dots=min(hypot(x-.055,y-.868),hypot(x-.072,y-.876),hypot(x-.041,y-.879))
              c=mix(c,[137,72,32],fade(.005,.002,dots))
              shade*=1-.39*fade(.004,0,x)*fade(.843,.855,y)*fade(.891,.88,y)
              if(fur==='nose'||z>.46) {
                const nose=hypot(x/(.041+.47*min(0,y-.9)),(y-.9)/.027)
                c=mix(c,[60,27,15],fade(1.11,.91,nose))
                c=mix(c,[21,8,5],fade(.009,.004,hypot(x-.022,y-.896)))
                c=mix(c,[244,175,106],fade(.013,.005,hypot(X+.009,(y-.912)*2)))
                roughness=.37
              }
            }
          }
        }
      } else if(tag==='tail') {
        const radial=hypot(y-.165,1.09*(z+.818))
        const band=radial-.56*X+.8*X*X
        brush=strokes(B,band+.016*warp,.7*y-.45*z,X+.23*y)+.38*strokes(B,band*2.4,y,z)
        const stripe=cos(22*band-1.26+1.06*brush+.31*warp)
        c=mix(rust,cream,fade(.24,.39,stripe)*fade(.147,.179,band))
      } else if(tag==='body') {
        const edge=x-.159-.013*cos(58*y+7*z)+.087*brush
        const line=y-.53*z+.043*sin(x*14)+.095*brush
        const stripe=min(abs(line-.473)-.065,abs(line-.724)-.076)
        c=mix(rust,dark,fade(.008,-.009,stripe))
        const bib=fur==='bib'?1:fade(.009,-.007,edge)*fade(.03,.166,z)
        c=mix(c,cream,bib)
        if(bib) {
          const fan=x+.23*y*fade(.5,.689,y)*fade(0,.23,x)+.012*warp
          brush=.77*strokes(B,1.65*fan,y,z)+.48*strokes(B,3.6*fan,2*y,2*z)
          const tufts=y-.64*x-.019*abs(sin(74*fan))+.04*brush
          shade*=1-.16*fade(.048,0,abs(tufts-.42))-.14*fade(.04,0,abs(tufts-.293))
        }
      } else if(tag.startsWith('arm')) {
        if(fur==='ivory') {
          c=mix([174,114,65],[255,226,178],.22*fade(.372,.461,z)+.78*hue)
          roughness=.36
          brush*=.28
        } else {
          const a=atan2(x-.373,z-.205+.71*(y-.57))
          const jag=.054*(abs(sin(5*a+.4))-.58)
          const cuff=y-.61-.59*(z-.21)-.22*(x-.373)+jag+.091*brush
          c=mix(dark,cream,fade(-.076,-.067,cuff))
          c=mix(c,rust,fade(-.006,.005,cuff))
          c=mix(c,dark,fade(.009,-.012,abs(y-.519-.62*z+.1*brush)-.071)*fade(.25,.092,z))
        }
      } else {
        c=mix(dark,rust,fade(.157,.174,y+.026*cos(63*x+24*z)+.084*brush))
        const toe=abs(abs(x-.274)-.039)
        shade*=1-.38*fade(.016,.003,toe)*fade(.106,.057,y)*fade(.121,.183,z)
      }
      const blocked=t=>fade(1,.08,(field.sdf(X+t*n[0],y+t*n[1],baseZ+t*n[2])-distance)/t)
      shade*=1-.24*blocked(.041)-.19*blocked(.114)
      const light=.853*shade*(1+1.18*brush+.076*warp)*(1-.23*fade(.097,0,y))
      return {color:c.map(a=>min(1,a*light/255)**2.2),normal:n,roughness,metallic:0,emission:[0,0,0]}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.71,-.14],dist:4,pitch:.1,yaw:.45}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*tau/2.8
      pup.pose.head={rot:[2*sin(a),3*cos(a),sin(a)]}
      pup.pose.tail={rot:[2*cos(a),5*sin(a),0]}
      pup.pose.armL={rot:[8*sin(a),0,4*cos(a)]}
      pup.pose.armR={rot:[8*sin(a),0,-4*cos(a)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:2.8,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Strip the cell bones, preserving the same joint order in all three tables.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      return {...joint,parent:joint.parent===null?null:anchors.indexOf(joint.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    // The biped swing brings the wrist back as the thigh comes forward.
    // Pivot the heavy forearms at their bend and share the swing with the torso.
    const weights=mesh.partTags.map(tag=>{
      const i=puppet.order.indexOf(tag)
      return tag.startsWith('arm') ? [[i,.55],[puppet.order.indexOf('body'),.45]] : [[i,1]]
    })
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    // Keep the blended shoulder and hip weights out of the planted feet.
    mesh.points.forEach((p,i)=>{
      if(p[1]<.11 && mesh.partTags[i].startsWith('leg')) skin[i]=weights[i]
    })
    if(model.joints.length!==7 || skin.some(row=>row.some(([i,w])=>i<0||i>=7||!Number.isFinite(w)||w<0)))
      throw new Error('Incomplete Brambloon skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'brambloon',name:'Brambloon',seed:48,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
