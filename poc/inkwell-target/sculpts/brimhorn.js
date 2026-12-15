const guardian = require('../guardian')
const {abs, max, min, hypot, sin, cos, pow} = Math

// X is left, Z is forward. Hoof centres are at the heel-to-toe midpoint.
const feet = {F:[.39,.45], B:[.2925,-.54]}
const sole=.037
const hornTip=[.297,1.451,.67]
const hornEnd=[.398,1.376,.729]
const nostril = (x,y,z) => hypot((x-.052-.27*(y-.692))/.029,(y-.692)/.032,(z-1.039)/.04)

module.exports = kit => {
  // Simplify the connected surface before assigning skin tags. This keeps
  // the small triangles at the shoulder seams available for the face.
  const {KIT:K}=kit
  function fromSculpt(source,options) {
    const {points,faces}=options.topology
    const reduced=K.procedural.geometry.simplifyQEM({points,triangles:faces},
      {target:options.targetTriangles,minNormal:.18,maxPairs:4000000})
    if(reduced.status!=='ok') throw new Error('Brimhorn mesh reduction failed: '+reduced.status)
    return K.model.fromSculpt(source,{...options,simplifyTopology:false,
      topology:{points:reduced.points,faces:reduced.triangles,closed:true}})
  }
  const meshTools={...K.model,fromSculpt}
  const creature = guardian({...kit,KIT:{...K,model:meshTools}}, {
    name:'Brimhorn', seed:137, tetrahedra:true, res:.027, resolution:.0246, triangles:14500,
    bounds:{min:[-.6825,-.06,-1.051],max:[.6825,1.62,1.09]},
    carve(d,x,y,z) {
      if(y<.18) {
        const [mid,heel] = feet[z>0?'F':'B']
        const split = .011+.038*(z-heel)-abs(abs(x)-mid)
        return max(d, min(split,.136-y,z-heel+.023))
      }
      if(z>.94) return max(d,.029*(1-nostril(abs(x),y,z)))
      return d
    }
  }, sculpt)
  const build = creature.model
  creature.model = (...args) => {
    const model = build(...args)
    // Keep the sole above Guardian’s snap threshold during simplification.
    // Sample a thick horn end, then taper it along its final tangent. This
    // keeps the tetrahedral grid from leaving steps at the point.
    const axis=hornTip.map((v,i)=>v-hornEnd[i])
    const length=hypot(...axis)
    for(const p of model.meshes[0].points) {
      if(p[1]<.14) p[1]=p[1]<sole+.001 ? 0 : (p[1]-sole)*.14/(.14-sole)
      const side=Math.sign(p[0]), x=abs(p[0])
      if(x<.237 || p[1]<1.33 || p[2]<.6) continue
      const t=((x-hornEnd[0])*axis[0]+(p[1]-hornEnd[1])*axis[1]+(p[2]-hornEnd[2])*axis[2])/length
      if(t<=0) continue
      const radius=max(.055,min(1,1.19-1.14*t/(length+.02)))
      for(let i=0;i<3;i++) {
        const centre=(i===0?side:1)*(hornEnd[i]+axis[i]*t/length)
        p[i]=centre+(p[i]-centre)*radius
      }
    }
    if(model.joints.length!==7 || model.meshes[0].weights.some(row =>
      !row.length || row.some(([i,w]) => i<0 || i>=7 || !Number.isFinite(w) || w<0)))
      throw new Error('Invalid Brimhorn skin')
    return model
  }
  return creature
}

function sculpt({joint,ball,sweep,B,paint,mix,fade}) {
  joint('body',[0,.735,0])
  joint('head',[0,.926,.492],.32)
  joint('tail',[0,.833,-.612],.135)
  joint('legFL',[.316,.755,.263],.315)
  joint('legFR',[-.316,.755,.263],.315)
  joint('legBL',[.237,.692,-.436],.282)
  joint('legBR',[-.237,.692,-.436],.282)

  // Store the solids for painting. Distances to the next layer give the
  // contact shadow in the narrow grooves under plates and leather bindings.
  const parts = []
  function add(shape,kind='hide',detail) {
    parts.push({shape,kind,detail})
    return shape
  }
  function muscle(tag,p,r,group) {
    const m=add(ball(tag,p,r,.065))
    if(group) m.g=group.g
    return m
  }
  const cross = ([a,b,c],[x,y,z]) => [b*z-c*y,c*x-a*z,a*y-b*x]
  const unit = v => v.map(a=>a/hypot(...v))
  const dot = (axis,x,y,z) => axis[0]*x+axis[1]*y+axis[2]*z

  // A folded shield with a broad shoulder, two bevels and a pointed free
  // edge. The local frame also guides the grain and the painted centre line.
  function shield(tag,a,b,normal,width,depth,kind='bone') {
    const axis=b.map((x,i)=>x-a[i]), length=hypot(...axis)
    const v=unit(axis), u=unit(cross(v,normal)), w=cross(u,v)
    const centre=mix(a,b,.5)
    const r=hypot(length*.5,width,depth)
    const shape=add(ball(tag,centre,r,.004),kind,{a,u,v,w,width,depth,length})
    shape.sd=(X,Y,Z)=>{
      const x=X-a[0],y=Y-a[1],z=Z-a[2]
      const t=dot(v,x,y,z)/length, side=abs(dot(u,x,y,z))
      const h=dot(w,x,y,z)-.29*depth*max(0,t)
      const edge=max(-.5-1.55*t,.17*t-.995,1.84*(t-1))
      const crown=min(.59+1.12*t,1.1-.41*t,2.47*(1-t))
      return max(-length*t,side+width*edge,
        h+depth*(.53*side/width-crown),-h+depth*(.23*side/width-.69*crown))
    }
  }

  // High withers taper down to a shorter, much narrower loin.
  const ribs=muscle('body',[0,.716,-.049],[.356,.352,.571])
  muscle('body',[0,.816,.237],[.42,.48,.362],ribs)
  muscle('body',[0,.786,-.406],[.309,.282,.287],ribs)
  muscle('body',[0,1.039,.224],[.369,.354,.408],ribs)
  muscle('body',[0,.806,.445],[.332,.407,.258],ribs)
  shield('body',[0,.756,.561],[0,.251,.49],[0,0,1],.18,.137,'mane')

  const skull=muscle('head',[0,.92,.628],[.265,.266,.227])
  muscle('head',[0,.765,.767],[.168,.177,.181],skull)
  muscle('head',[0,.653,.861],[.143,.071,.135],skull)
  add(ball('head',[0,.704,.973],[.116,.086,.072],.009),'nose')
  shield('head',[0,.662,.843],[0,.474,.774],[0,0,1],.111,.078,'mane')
  for(let i=0;i<3;i++)
    add(sweep('head',[[0,.801+i*.031,.886-i*.019],[0,.79+i*.031,.91-i*.019]],.045,.033),'wrinkle')

  // The frontal keels point down the forehead. Behind the crown the
  // shingles reverse direction and overlap towards the rump.
  const up=[0,1,0], forward=[0,.26,1]
  shield('head',[0,1.236,.65],[0,1.016,.854],forward,.112,.079)
  shield('head',[0,1.294,.559],[0,1.142,.821],forward,.106,.082)
  shield('body',[0,1.207,.694],[0,1.505,.301],[0,1,1],.113,.094)
  shield('body',[0,1.306,.436],[0,1.529,.097],up,.128,.098)
  shield('body',[0,1.324,.254],[0,1.443,-.106],up,.139,.088)
  shield('body',[0,1.281,.095],[0,1.299,-.263],up,.128,.088)
  shield('body',[0,1.176,-.047],[0,1.109,-.387],up,.13,.089)
  shield('body',[0,1.055,-.185],[0,.987,-.498],up,.108,.079)

  for(const s of [1,-1]) {
    const side=s>0?'L':'R', front='legF'+side, back='legB'+side
    const mirror=([x,y,z])=>[s*x,y,z]
    const plate=(a,b,n,r,d,tag='body',kind)=>shield(tag,mirror(a),mirror(b),mirror(n),r,d,kind)
    const tuft=(a,b,n,r,d,tag)=>plate(a,b,n,r,d,tag,'mane')
    const tube=(tag,points,r,end,kind)=>add(sweep(tag,points.map(mirror),r,end,.013),kind)
    const mass=(tag,p,r,g)=>muscle(tag,mirror(p),r,g)

    // Brachium, sloping forearm, carpus and short pastern.
    mass(front,[.319,.772,.266],[.222,.288,.268])
    mass(front,[.352,.706,.334],[.201,.185,.208])
    mass(front,[.357,.536,.205],[.149,.178,.148])
    tube(front,[[.352,.6,.223],[.383,.348,.365],[.39,.167,.406]],.142,.084)
    mass(front,[.39,.417,.352],[.143,.158,.153])
    mass(front,[.392,.251,.397],[.105,.094,.103])
    tube(front,[[.405,.606,.274],[.454,.472,.375],[.417,.322,.467]],.094,.041)
    tube(front,[[.433,.735,.242],[.476,.725,.339],[.459,.672,.434]],.082,.051)
    tube(front,[[.385,.28,.393],[.41,.213,.462],[.423,.166,.509]],.082,.047)
    tuft([.367,.42,.229],[.41,.319,.123],[1,0,0],.071,.078,front)

    // Stifle breaks forward and hock reaches back under the short croup.
    mass(back,[.247,.624,-.452],[.204,.28,.226])
    mass(back,[.257,.499,-.371],[.164,.163,.177])
    tube(back,[[.256,.498,-.403],[.287,.34,-.62],[.301,.152,-.574]],.134,.079)
    mass(back,[.288,.332,-.61],[.105,.103,.103])
    for(const [tag,[x,z]] of [[front,feet.F],[back,feet.B]]) {
      mass(tag,[x,.167,z-.03],[.115,.078,.116])
      // Tapered octagonal wall. The negative space between toes is cut
      // after union so that no part of the pastern can fill the cleft.
      const hoof=add(ball(tag,mirror([x,.062,z]),.233,.004),'bronze')
      hoof.sd=(X,y,Z)=>{
        const u=abs(s*X-x), v=Z-z+.235*y
        const side=max(u-.154,abs(v)-.157,.815*u+.66*abs(v)-.182)
        return max(side+.284*y,y+.18*u+.12*abs(v)-.16,sole-y)
      }
    }

    // Dark ruff shows through the stepped mantle, especially under the jaw.
    tuft([.111,.79,.532],[.113,.309,.544],[.26,0,1],.118,.122)
    tuft([.182,.829,.54],[.248,.415,.52],[.55,0,1],.123,.118)
    tuft([.202,.904,.514],[.357,.531,.47],[.65,0,1],.127,.116)
    tuft([.119,1.026,.669],[.291,1.25,.597],[.4,0,1],.088,.084,'head')
    tuft([.125,.875,.747],[.311,.826,.654],[.25,.15,1],.074,.067,'head')
    tuft([.133,.844,.744],[.241,.64,.712],[.6,0,1],.095,.07,'head')
    tuft([.093,.732,.781],[.14,.527,.722],[.5,0,1],.088,.066,'head')
    plate([.084,1.072,.715],[.217,1.377,.505],[.61,.41,1],.097,.077,'head')
    plate([.119,1.202,.557],[.229,1.451,.201],[.65,1,.6],.108,.089)
    plate([.101,1.321,.315],[.252,1.413,-.015],[.59,1,.2],.117,.089)
    plate([.086,1.28,.169],[.265,1.279,-.176],[.62,1,0],.117,.091)
    plate([.075,1.185,.024],[.254,1.117,-.292],[.69,1,0],.106,.082)
    plate([.076,1.069,-.124],[.224,.986,-.412],[.67,1,0],.096,.067)
    plate([.181,1.194,.486],[.393,1.271,.117],[.78,1,.47],.147,.08)
    plate([.242,1.167,.45],[.455,1.091,.133],[.91,1,.47],.156,.093)
    plate([.292,1.083,.369],[.553,.844,.221],[1,.68,.13],.142,.075)
    plate([.18,1.227,.202],[.415,1.029,-.072],[.85,1,.19],.128,.089)
    plate([.176,1.145,.046],[.376,.918,-.174],[1,1,0],.115,.073)
    plate([.294,1.139,.363],[.529,.796,.454],[1,.21,.69],.142,.094)
    plate([.211,1.069,.429],[.438,.706,.564],[.82,.14,1],.116,.082)
    plate([.248,.934,.552],[.317,.509,.593],[.58,.1,1],.107,.077)
    plate([.16,.808,.574],[.184,.427,.593],[.45,.1,1],.092,.066)

    // Strong V brows and compact cheekbones leave a recessed eye socket.
    mass('head',[.145,.789,.725],[.091,.1,.094])
    tube('head',[[.046,.905,.855],[.114,.93,.826],[.189,.986,.771],[.227,1.06,.68]],.045,.033,'brow')
    tube('head',[[.019,.955,.849],[.096,1.018,.815],[.205,1.085,.737]],.034,.021,'brow')
    tube('head',[[.055,.801,.837],[.123,.8,.806],[.191,.844,.754]],.028,.039)
    tube('head',[[.089,.669,.903],[.14,.668,.939],[.169,.696,.971],
      [.179,.741,.992],[.174,.789,1.003],[.152,.832,1.001]],t=>.008+.041*(1-pow(t,2.45)),0,'tusk')

    tube('head',[[.174,1.032,.644],[.297,1.017,.724],[.42,.995,.794],
      [.493,1.007,.838],[.54,1.055,.855],[.541,1.12,.848],[.515,1.207,.817],
      [.468,1.294,.777],hornEnd,hornTip],t=>.023+.087*(1-pow(t,1.36)),0,'horn')
    // Three raised turns of hide lie perpendicular to the horn socket.
    for(let i=0;i<3;i++) {
      const p=mirror([.212+.034*i,1.027-.004*i,.67+.021*i])
      const ring=add(ball('head',p,.136,.002),'wrap')
      ring.sd=(X,Y,Z)=>{
        const x=s*(X-p[0]),y=Y-p[1],z=Z-p[2], t=.846*x-.102*y+.523*z
        return max(abs(t)-.022,hypot(.526*x-.85*z,y+.102*t)+.36*abs(t)-.128+.002*i)
      }
    }
  }

  add(sweep('tail',[[0,.834,-.586],[0,.792,-.698],[0,.774,-.807],[0,.8,-.888],
    [0,.876,-.928],[0,.968,-.92],[0,1.036,-.888]],.064,.035),'tail')
  for(let i=0;i<3;i++)
    add(ball('tail',[0,.947+i*.034,-.924+i*.01],[.057,.032,.059],.003),'wrap')
  shield('tail',[0,.996,-.912],[0,1.344,-.636],[0,1,-1],.076,.066)
  for(const s of [1,-1]) {
    shield('tail',[0,1.017,-.915],[s*.134,1.251,-.781],[0,1,-1],.068,.049)
    shield('tail',[0,1.007,-.894],[s*.078,1.119,-.634],[0,1,-1],.059,.051)
  }

  function sampleSurface([X,y,z],n) {
    const x=abs(X)
    let first=Infinity, second=Infinity, owner
    for(const part of parts) {
      const {bc,br,sd}=part.shape
      const dx=X-bc[0],dy=y-bc[1],dz=z-bc[2]
      if(dx*dx+dy*dy+dz*dz>(br+.06)**2) continue
      const d=sd(X,y,z)
      if(d<first) { second=first; first=d; owner=part }
      else if(d<second) second=d
    }
    const {shape,kind,detail}=owner
    const warp=B.n3(X*8,y*8,z*8)-.5
    const flow=x+.043*sin(y*8+z*6)+.017*warp
    const grain=B.n3(flow*109,y*23,z*76)-.5
    const dab=B.n3(flow*27,12*y,24*z)-.5
    let brush=.22*dab+.085*grain+.135*warp
    const seam=fade(.042,.002,second-first)
    let ao=1-.26*seam, rough=.79, metal=0
    const h=y+.095*n[1]+.16*brush
    let c=mix([49,32,29],[108,76,66],fade(.12,1.19,h))
    if(kind==='bone'||kind==='mane') {
      const {a,u,v,w,width,depth,length}=detail
      const dx=X-a[0],dy=y-a[1],dz=z-a[2]
      const t=dot(v,dx,dy,dz)/length, side=dot(u,dx,dy,dz)/width
      const rise=dot(w,dx,dy,dz)/depth
      const ridge=fade(.089,.014,abs(side))
      const bevel=fade(.73,.942,abs(side)+max(0,1.84*t-.904))
      const streak=B.n3(side*14+warp,t*4,z*6)-.5
      brush=.09*streak+.077*dab+.05*grain
      ao=.965-.56*seam+.14*ridge-.22*bevel+.085*fade(-.025,.025,side*Math.sign(X))
      if(kind==='bone') {
        c=mix([103,67,48],[221,189,151],fade(-.15,.99,rise)*.73+.27*fade(.05,.83,t))
        c=mix(c,[255,241,213],.55*ridge+.16*bevel)
        // A thin lit bevel runs just inside the darker cut edge.
        ao+=.11*fade(.11,.018,abs(abs(side)+max(0,1.84*t-.904)-.698))
        ao-=.11*fade(.013,.002,abs(side-.38-.16*t+.022*warp))*fade(.49,.76,t)
        rough=.53
      } else c=mix([32,21,20],[93,62,48],fade(-.3,.95,rise))
    } else if(kind==='horn'||kind==='tusk') {
      const t=shape.along(X,y,z)
      const growth=abs(t+.009*warp-.197* Math.round((t+.009*warp)/.197))
      c=mix([137,92,58],[227,190,148],fade(.05,.84,t+.08*n[1]))
      if(kind==='horn') ao-=.27*fade(.011,.002,growth)
      else c=mix([148,98,63],[228,195,158],fade(.03,.51,t))
      brush*=.48
      rough=.47
    } else if(kind==='wrap') {
      const d=shape.bc
      const edge=z<0?abs(y-d[1]):abs(.846*(x-abs(d[0]))-.102*(y-d[1])+.523*(z-d[2]))
      c=mix([80,40,23],[152,86,43],fade(.018,.006,edge))
      ao-=.27*seam
      rough=.6
    } else if(kind==='bronze') {
      const [mid,heel]=feet[z>0?'F':'B'], u=abs(x-mid), v=z-heel
      const cleft=fade(.036,.018,u)*fade(-.025,.023,v)
      const bevel=abs(.815*u-.66*abs(v+.235*y)-.015)
      c=mix([53,30,21],[145,85,41],fade(-.045,.186,h+.05*dab))
      c=mix(c,[224,155,75],.48*fade(.011,.002,bevel)+.47*fade(.009,.001,abs(u-.031)))
      ao*=(1-.84*cleft)*(.78+.22*fade(.015,.09,y))
      ao-=.25*fade(.015,.003,abs(y+.18*u+.12*abs(v)-.155))
      ao+=.17*fade(.01,.003,abs(y+.18*u+.12*abs(v)-.14))
      rough=.38; metal=.35
    } else if(z>.724 && y>.49 && x<.274) {
      const dx=(.864*(x-.117)-.504*(z-.826))/.058
      const dy=(y-.867-.015*dx)/.035
      const eye=hypot(dx,dy)
      const lid=fade(.375,.21,dy-.19*dx)
      const opening=fade(1,.83,eye)*lid
      const iris=hypot(dx*1.32,dy+.39*dx)
      if(opening>.01 && z>.762) {
        const pupil=fade(.56,.37,iris)
        const glint=fade(.235,.105,hypot(Math.sign(X)*dx+.222,dy-.075))
        const spark=fade(.138,.047,hypot(Math.sign(X)*dx-.32,dy+.43))
        const glow=opening*(1-pupil)*fade(1.13,.79,iris)
        let color=mix([27,12,7],mix([255,136,7],[255,243,69],fade(.42,-.59,dy)),glow)
        color=mix(color,[255,255,236],max(glint,spark)*opening)
        return {color:color.map(a=>(a/255)**2.2),roughness:.2,metallic:0,emission:[.16*glow,.085*glow,.004*glow]}
      }
      c=mix(c,[24,13,13],fade(1.73,.91,eye))
      if(kind==='brow') {
        c=mix(c,[128,86,65],.75*fade(-.4,.71,n[1]))
        ao-=.19*seam
      }
      const furrow=abs(y-.916-.57*x)
      const fold=fade(.81,.962,y)*fade(1.095,1.016,y)*fade(.184,.148,x)
      ao+=fold*(.13*fade(.014,.002,abs(furrow-.033))-.26*fade(.015,.002,abs(furrow-.062)))
      const bridge=abs(y-.823-.34*x)
      ao-=.34*fade(.065,.026,x)*fade(.01,.002,abs(bridge-.023))
      const nose=fade(.931,.981,z)*fade(.804,.756,y)
      const hole=nostril(x,y,z)
      c=mix(c,mix([68,33,25],[134,68,40],fade(.62,.784,h)),nose)
      c=mix(c,[188,91,49],nose*.42*fade(.27,0,abs(hole-1.22)))
      c=mix(c,[28,11,8],nose*fade(1.19,.96,hole))
      rough-=.32*nose
      ao-=.36*fade(.011,.002,abs(y-.631+.15*x))*fade(.894,.976,z)
    } else {
      const front=z>0
      const shoulder=front && y>.59
      const u=front?(.62*(x-.482)-.78*(z-(shoulder ? .38 : .445))):(z+.463)
      const v=y-(shoulder ? .713 : front ? .435 : .699)-(front ? .52 : -.74)*u
      if(x>(front?.364:.326) && abs(u)<.148 && abs(v)<.16) {
        for(let j=-1;j<=1;j++) {
          const t=(u+j*.012)/(.114+.018*cos(j*3))
          const line=v-j*.046+.016*t*t+.0017*sin(13*t+4*j)+.007*grain
          const width=max(.001,1-t*t)
          c=mix(c,[46,21,15],fade(.019,.004,abs(line))*width)
          c=mix(c,[189,98,49],fade(.012*width+.001,.001,abs(line-.006))*fade(0,.5,width)*(shoulder ? .76 : 1))
        }
      }
      ao*=1-.28*fade(.33,.13,x)*fade(.7,.34,y)
    }
    const result=paint(c,n,ao*(1+brush)-1,grain*.45,[0,0,0],rough)
    if(metal) { result.metallic=metal; result.roughness=rough }
    return result
  }
  function pose(t,dt,pup) {
    const a=t*2*Math.PI/3
    pup.pose.head={rot:[1.6*sin(a),2.5*sin(a),.7*sin(a*2)]}
    pup.pose.tail={rot:[6*sin(a*2),10*cos(a),0]}
  }
  return {sampleSurface,pose}
}
