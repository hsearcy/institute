const {fade,mix,strokes}=require('./starter-finish')
const {abs,min,max,sign,sin,cos,hypot,atan2,PI}=Math

// In the tetrahedral grid a thin gap between two leaves can turn into a
// one-cell tunnel. Grow the wood from the inside out. Accept a sample if
// it joins separate solids or extends a single patch of each neighbor.
// Revisit deferred samples as the patches grow together.
function solidField(sdf,bounds,resolution) {
  const span=bounds.max.map((v,i)=>v-bounds.min[i])
  const count=span.map(v=>Math.ceil(v/resolution))
  const [width,height,depth]=count.map(n=>n+1), plane=width*height
  const step=span.map((v,i)=>v/count[i])
  const offsets=[1,width,plane,width+1,plane+1,plane+width,plane+width+1]
  const edges=offsets.concat(offsets.map(i=>-i))
  const links=new Map(edges.map(a=>[a,edges.filter(b=>edges.includes(a-b))]))
  const parent=new Int32Array(plane*depth).fill(-1)
  function root(i) {
    while(parent[i]!==i) i=parent[i]=parent[parent[i]]
    return i
  }
  const [x0,y0,z0]=bounds.min
  const values=Float64Array.from(parent,(_,i)=>sdf(x0+i%width*step[0],
    y0+Math.floor(i/width)%height*step[1],z0+Math.floor(i/plane)*step[2]))
  let pending=Array.from(values.keys()).filter(i=>values[i]<0).sort((a,b)=>values[a]-values[b])
  function extend(i) {
    const patch=new Set(edges.filter(a=>parent[i+a]>=0)), owners=new Set()
    while(patch.size) {
      const first=patch.values().next().value, owner=root(i+first)
      if(owners.has(owner)) return false
      owners.add(owner)
      const stack=[first]
      while(stack.length) {
        const a=stack.pop()
        if(patch.delete(a)) stack.push(...links.get(a))
      }
    }
    parent[i]=i
    for(const owner of owners) parent[owner]=i
    return true
  }
  while(pending.length) {
    const next=pending.filter(i=>!extend(i))
    if(next.length===pending.length) break
    pending=next
  }
  for(const i of pending) values[i]=.005
  return (x,y,z)=>{
    const i=Math.round((x-x0)/step[0])+width*Math.round((y-y0)/step[1])+plane*Math.round((z-z0)/step[2])
    const d=values[i]
    return d<0?min(-.0002,d):max(.0002,d)
  }
}

// Reject a missing part, but remove stray grid samples beyond a sharp tip.
function connectedSurface({points,faces}) {
  const parent=points.map((_,i)=>i)
  function root(i) {
    while(parent[i]!==i) {
      parent[i]=parent[parent[i]]
      i=parent[i]
    }
    return i
  }
  for(const [a,b,c] of faces) {
    parent[root(b)]=root(a)
    parent[root(c)]=root(a)
  }
  const counts=new Map()
  for(let i=0;i<points.length;i++) counts.set(root(i),(counts.get(root(i))||0)+1)
  const [main,size]=[...counts].sort((a,b)=>b[1]-a[1])[0]
  if(size<.99*points.length) throw new Error('Disconnected Hollowoot part')
  const hull=[],ids=points.map((p,i)=>root(i)===main?hull.push(p)-1:-1)
  const triangles=faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i]))
  if(hull.length-triangles.length/2!==2) throw new Error('Hole in Hollowoot surface')
  return {points:hull,faces:triangles,closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const {V}=K, resolution=.015
  const bounds={min:[-.66,-.06,-.525],max:[.66,1.95,.39]}
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.88,0])
    joint('head',[0,1.305,.035],.237)
    joint('tail',[0,.934,-.16],.39)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.21,1.16,0],.2)
    for(const s of [1,-1]){
      const leg=s>0?'legL':'legR', hip=[s*.105,.691,0]
      joint(leg,hip,.21)
      weightZones.push({a:'tail',b:leg,center:hip,radius:.25})
    }

    const coat={r:[1,2,3,4]}
    const ball=(tag,tone,p,r)=>Object.assign(S.ball(p,r,coat,{tag,res:.022}),{tone})

    function vane(tag,tone,rows,across=[1,0,0],kind='leaf') {
      const start=rows[0].slice(0,3), tip=rows.at(-1).slice(0,3)
      const axis=V.norm(V.sub(tip,start)), normal=V.norm(V.cross(axis,across)), side=V.cross(normal,axis)
      const mid=V.lerp(start,tip,.5)
      const radius=max(...rows.map(r=>V.dist(r,mid)+max(r[3],r[4])))+.02
      const solid=ball(tag,tone,mid,radius)
      const stations=rows.map(r=>V.dot(V.sub(r,start),axis)), length=stations.at(-1)
      if(stations.some((v,i)=>i && v<=stations[i-1])) throw new Error('Reversed '+kind+' station')
      solid.kind=kind
      solid.tip=tip
      solid.sd=(x,y,z,paint=false)=>{
        const d=(x-start[0])*axis[0]+(y-start[1])*axis[1]+(z-start[2])*axis[2]
        const cap=max(-d,d-length)
        if(!paint && cap>.04) return cap
        let i=1
        while(i<stations.length-1 && d>stations[i]) i++
        const a=rows[i-1], b=rows[i], f=max(0,min(1,(d-stations[i-1])/(stations[i]-stations[i-1])))
        const dx=x-a[0]-f*(b[0]-a[0]), dy=y-a[1]-f*(b[1]-a[1]), dz=z-a[2]-f*(b[2]-a[2])
        const w=a[3]+f*(b[3]-a[3]), h=a[4]+f*(b[4]-a[4])
        const u=dx*side[0]+dy*side[1]+dz*side[2], v=dx*normal[0]+dy*normal[1]+dz*normal[2]
        if(paint) return {u,v,w,h,t:d/length,remaining:length-d}
        const fold=kind==='leaf'?.45:.52
        return max(cap,abs(u)+.36*w/h*abs(v)-w,abs(v)+fold*h/w*abs(u)-h)
      }
    }

    // Redwood trunk, breastplate and the pointed belt over the hip leaves.
    vane('body','root',[[0,.66,0,.12,.1],[0,.76,0,.17,.13],[0,.9,0,.14,.115],
      [0,1.15,0,.244,.157],[0,1.34,.018,.11,.115]],[1,0,0],'wood')
    vane('body','cedar',[[0,1.21,.07,.2,.104],[0,1.11,.086,.218,.127],
      [0,1,.082,.163,.109],[0,.892,.124,.018,.03]],[1,0,0],'plate')
    vane('body','cedar',[[0,.814,.015,.132,.073],[0,.757,.064,.147,.093],
      [0,.682,.108,.018,.037]],[1,0,0],'belt')
    ball('body','rim',[0,1.084,.197],[.069,.083,.038])
    ball('body','gem',[0,1.084,.222],[.042,.05,.032])
    vane('body','sage',[[0,.734,.1,.073,.036],[0,.573,.149,.098,.032],[0,.367,.16,.016,.016]])

    // Indigo hood with a low front clasp and a high rolled edge at the nape.
    vane('body','cowl',[[0,1.375,-.067,.183,.123],[0,1.314,-.069,.244,.163],
      [0,1.236,-.093,.216,.153],[0,1.174,-.216,.016,.025]],[1,0,0],'hood')

    ball('head','cedar',[0,1.448,.025],[.196,.205,.188])
    vane('head','cedar',[[0,1.604,.116,.1,.053],[0,1.508,.176,.084,.063],
      [0,1.392,.214,.018,.019]],[1,0,0],'plate')
    vane('head','disc',[[0,1.48,.171,.103,.052],[0,1.384,.187,.119,.069],
      [0,1.3,.227,.018,.018]],[1,0,0],'plate')
    vane('head','beak',[[0,1.45,.218,.026,.03],[0,1.391,.288,.034,.048],
      [0,1.35,.309,.023,.033],[0,1.305,.278,.012,.014]],[1,0,0],'hook')

    // The long flight feathers hang free below the shorter green coverts.
    vane('tail','ink',[[0,.91,-.132,.126,.065],[0,.52,-.302,.144,.056],[0,.168,-.416,.016,.019]])
    vane('tail','pine',[[0,1.16,-.148,.125,.059],[0,.884,-.334,.123,.053],[0,.658,-.417,.016,.018]])
    vane('body','sage',[[0,1.256,-.175,.081,.053],[0,1.105,-.272,.092,.046],[0,.996,-.39,.016,.019]])
    for(const s of [1,-1]) {
      const p=(x,y,z)=>[s*x,y,z]
      const arm=s>0?'armL':'armR', leg=s>0?'legL':'legR'
      const plume=(tag,tone,rows,across=[1,0,0],kind='leaf')=>vane(tag,tone,
        rows.map(([x,...rest])=>[s*x,...rest]),p(...across),kind)
      const wood=(tag,tone,rows,across)=>plume(tag,tone,rows,across,'wood')
      wood('body','bark',[[.012,.711,.132,.028,.037],[.103,.772,.117,.041,.059],
        [.188,.855,.02,.018,.021]],[.6,-1,0])
      wood('body','bark',[[.024,.939,.14,.026,.029],[.133,1.062,.116,.074,.079],
        [.204,1.158,.031,.053,.06]],[.73,-1,0])

      // The paired facial discs meet beneath the brows. The beak hooks back under them.
      ball('head','disc',p(.079,1.442,.153),[.107,.118,.096])
      ball('head','socket',p(.079,1.454,.213),[.069,.058,.043])
      ball('head','eye',p(.079,1.454,.236),[.039,.036,.03])
      wood('head','disc',[[.004,1.434,.243,.029,.032],[.073,1.517,.203,.036,.054],
        [.154,1.564,.119,.032,.056],[.183,1.603,.053,.015,.018]],[.85,-1,0])
      for(let i=0;i<3;i++){
        const x=.073*i
        wood('head','bark',[[x*.7,1.57,-.07,.052,.055],[x,1.473,-.143+.037*i,.08,.046],
          [x*1.32,1.306+.037*i,-.158+.042*i,.016,.02]],[1,0,i*.55])
        wood('head','cedar',[[.05*i,1.418,.089,.055,.068],[.068*i,1.34,.135-i*.036,.056,.069],
          [.08*i,1.205+.043*i,.172-.064*i,.016,.017]],[1,0,-.5*i])
      }
      // Forked antlers continue the carved line of the brow.
      const twig=rows=>wood('head','twig',rows.map(([x,y,z,r])=>[x,y,z,r,r]))
      twig([[.112,1.536,.113,.045],[.167,1.61,.044,.037],[.23,1.671,-.009,.033],
        [.233,1.735,-.05,.026],[.19,1.802,-.087,.021],[.215,1.88,-.119,.012]])
      twig([[.228,1.697,-.031,.023],[.269,1.758,-.056,.019],[.273,1.823,-.056,.013]])
      twig([[.147,1.584,.067,.025],[.113,1.671,.099,.021],[.141,1.753,.123,.012]])
      twig([[.136,1.579,.074,.024],[.214,1.595,.079,.018],[.269,1.618,.056,.013]])
      for(const [x,y,z] of [[.247,1.608,.068],[.267,1.754,-.052]]){
        plume('head','sage',[[x,y,z,.014,.013],[x+.033,y+.018,z,.023,.017],
          [x+.079,y+.047,z-.014,.011,.012]],[0,1,0])
      }

      // A fan wraps over each shoulder, from the clasp to the back of the hood.
      for(let i=0;i<5;i++){
        const a=.5+i*.556, u=sin(a),v=cos(a)
        const at=(r,y,d,w,h)=>[u*r,y,v*d,w,h]
        plume('body','ink',[at(.145,1.234,.135,.049,.048),at(.305,1.16,.199,.089,.04),
          at(.429,1.04+.094*u,.243,.017,.016)],[-v,0,u])
        plume('body',i%2?'pine':'sage',[at(.135,1.287,.127,.048,.039),at(.276,1.234,.22,.082,.044),
          at(.389,1.032+.193*u,.285,.016,.016)],[-v,0,u])
      }
      plume('body','pine',[[.126,1.269,.077,.042,.043],[.228,1.219,.15,.057,.042],
        [.321,1.147,.18,.016,.015]],[-.63,0,.78])
      wood('body','cowl',[[.194,1.351,-.101,.047,.056],[.204,1.293,.069,.06,.066],
        [.121,1.254,.2,.048,.057],[.004,1.167,.236,.028,.029]],[.47,-1,0])
      for(let i=0;i<3;i++){
        const x=.118+.117*i
        plume('tail',i===0?'pine':'ink',[[.063+.029*i,.946,-.121,.065,.062],
          [x*.765,.581,-.283+.052*i,.104,.063],[x,.364,-.37+.073*i,.074,.052],
          [x+.023,.29-.065*i,-.443+.087*i,.015,.018]],[1,0,.35*i])
        plume('tail',i===1?'sage':'pine',[[.047+.036*i,1.15,-.158,.069,.052],
          [.086+.074*i,.884,-.293+.042*i,.088,.053],
          [.105+.087*i,.56+.093*i,-.38+.056*i,.017,.016]],[1,0,.36*i])
        plume('body',i===1?'pine':'sage',[[.036+.047*i,1.245,-.163,.05,.043],
          [.074+.073*i,1.105,-.292+.035*i,.068,.051],
          [.093+.093*i,.892+.045*i,-.369+.045*i,.017,.018]],[1,0,.39*i])
      }
      plume('tail','ink',[[.132,.752,.026,.043,.054],[.245,.516,-.011,.097,.041],
        [.39,.227,-.119,.017,.016]],[.51,0,-1])
      plume('body','pine',[[.102,.795,.089,.049,.032],[.181,.688,.096,.067,.039],
        [.27,.551,.052,.017,.015]],[.87,0,-.56])

      // Bent elbow and split bark vambrace, with a jewel on the front ridge.
      wood(arm,'bark',[[.19,1.2,.003,.078,.086],[.267,1.069,.018,.086,.087],
        [.346,.936,-.012,.05,.065]])
      wood(arm,'bark',[[.326,.968,-.017,.052,.065],[.398,.842,.028,.093,.105],
        [.43,.723,.103,.064,.071],[.469,.688,.132,.089,.094]])
      wood(arm,'cedar',[[.487,.692,.183,.035,.039],[.427,.823,.131,.065,.055],
        [.406,.938,.073,.062,.069],[.397,1.075,.003,.016,.016]])
      wood(arm,'bark',[[.409,.766,.06,.058,.056],[.457,.892,.026,.045,.057],
        [.457,1.027,-.007,.014,.016]])
      wood(arm,'bark',[[.398,.789,.052,.051,.052],[.325,.889,.074,.038,.041],
        [.28,.962,.092,.015,.014]])
      plume(arm,'gem',[[.427,.96,.125,.013,.017],[.425,.89,.163,.029,.032],
        [.42,.829,.184,.013,.014]],[1,0,0],'gem')
      for(let i=0;i<3;i++){
        const y=.927-.07*i
        plume(arm,'teal',[[.401+.022*i,y,.013+.038*i,.036,.027],
          [.451+.025*i,y-.071,-.071+.031*i,.051,.033],
          [.49+.03*i,y-.164,-.17+.018*i,.015,.015]],[.86,-.32,.4])
      }
      ball(arm,'bark',p(.463,.641,.149),[.084,.092,.09])
      for(let i=-1;i<=1;i++){
        const x=.493+.044*i,z=.151-.081*i,y=.489-.034*i
        wood(arm,'cedar',[[x-.031,.656,z,.035,.041],[x+.009,.555,z,.036,.033],
          [x,y,z,.028,.029]])
        plume(arm,'claw',[[x,y+.024,z,.029,.027],[x-.005,y-.047,z+.012,.027,.026],
          [x-.075,y-.133,z+.051,.013,.012]],[1,0,0],'hook')
      }
      wood(arm,'bark',[[.431,.68,.171,.045,.044],[.364,.616,.218,.037,.041],
        [.342,.563,.237,.027,.029]])
      wood(arm,'talon',[[.351,.588,.234,.026,.028],[.334,.552,.252,.022,.025],
        [.365,.5,.27,.011,.014]])

      // Digitigrade legs and three widely splayed dark talons per foot.
      wood(leg,'bark',[[.099,.724,0,.079,.09],[.137,.534,.053,.092,.109],
        [.146,.401,.094,.063,.069]])
      wood(leg,'cedar',[[.13,.539,.117,.044,.043],[.148,.466,.15,.062,.054],
        [.148,.387,.144,.016,.019]])
      wood(leg,'root',[[.142,.449,.088,.059,.069],[.132,.318,-.003,.047,.05],
        [.146,.16,.008,.037,.038],[.152,.09,.036,.056,.061]])
      ball(leg,'bark',p(.152,.068,.046),[.068,.073,.086])
      for(const i of [-1,0,1]){
        const x=.158+i*.074,z=.173-.038*abs(i)
        wood(leg,'root',[[.153+i*.028,.085,.044,.034,.044],[x,.063,z,.034,.046],
          [x+.009*i,.032,z+.03,.024,.03]],[1,0,0])
        plume(leg,'talon',[[x,.068,z,.03,.035],[x+.011*i,.052,z+.044,.025,.033],
          [x+.021*i,.002,z+.087,.014,.015]],[1,0,0],'hook')
      }
    }

    const field=S.modelSource().field
    const foliage={sage:[[37,68,43],[130,158,82]],pine:[[17,53,47],[82,131,78]],
      ink:[[20,22,46],[65,75,111]],teal:[[16,48,60],[61,216,184]]}
    const timber={cedar:[[81,34,28],[181,101,68]],bark:[[53,25,22],[148,78,54]],
      twig:[[54,30,24],[143,83,49]],root:[[41,22,23],[120,64,43]],
      beak:[[27,17,20],[103,64,44]],talon:[[30,18,21],[83,48,34]]}
    function sampleSurface([X,y,z],n) {
      const x=abs(X), solid=field.renderSurface(X,y,z).body
      const {tone,kind}=solid, up=n[1]
      const {u=x,v=z,w=.18,t=.5}=kind?solid.sd(X,y,z,true):{}
      const wash=B.n3(x*11,y*7,z*10)-.5
      const flow=u+.34*v+.009*sin(26*y+9*z)+.014*wash
      const brush=strokes(B,flow*1.5,y,z)
      const plane=.48+.18*sign(u)+.22*up+.19*wash
      const ridge=fade(.009,.001,abs(u)), edge=fade(.71,.99,abs(u/w))
      let c, light=.84+.052*up+.69*brush, roughness=.63, emission=[0,0,0]
      if(tone==='eye'||tone==='socket'||tone==='disc'){
        const a=x-.079-.29*(z-.244),b=y-1.454-.32*a
        const r=hypot(a/.041,b/.033),lid=b-.021-.24*a
        const ray=cos(15*atan2(b,a)+1.7*wash)
        c=mix([150,97,59],[238,203,149],.6+.17*up+.16*ray)
        light*=1-.17*fade(.81,1,ray)*fade(1.36,2,r)
        c=mix(c,[255,237,181],.28*ridge)
        if(z>.164){
          const socket=fade(1.88,1.46,r)*fade(.024,.009,lid)
          const iris=fade(1.04,.87,r)*fade(.004,-.004,lid), glow=fade(1,.17,r)
          c=mix(c,[38,16,12],socket)
          c=mix(c,mix([244,119,8],[255,246,126],glow),iris)
          roughness-=.34*iris
          emission=[.55*iris,(.19+.25*glow)*iris,.045*iris*glow]
        }
      } else if(tone==='gem'||tone==='claw'){
        const claw=tone==='claw'
        const f=claw?fade(0,.91,t):kind?fade(1,0,hypot(u/w,2*t-1)):fade(1,0,hypot(x/.042,(y-1.084)/.05))
        c=mix([14,105,104],[129,255,224],f)
        const glow=(claw?.4:.55)*(.21+.79*f)
        emission=[.074*glow,glow,.86*glow]
        roughness=.25
      } else if(tone==='rim'){
        const halo=fade(.077,.035,hypot(x,y-1.084,z-.22))
        c=mix([41,23,21],[19,113,91],halo)
        emission=[0,.12*halo,.09*halo]
      } else if(tone==='cowl'){
        const fold=cos(106*(y-.48*x+.026*wash))
        c=mix([17,22,43],[66,79,113],.52+.26*up+.21*fold)
      } else if(kind==='leaf'){
        const [base,tip]=foliage[tone]
        const vane=abs(u/w)
        c=mix(base,tip,fade(.05,.98,t+.32*plane-.16*vane))
        const vein=fade(.94,1,cos(36*t-68*abs(u)))*fade(.008,.023,abs(u))
        c=mix(c,tone==='ink'?[135,155,196]:[197,223,132],.33*ridge+.14*vein)
        light*=.75+.115*sign(u)+.14*t-.39*edge
        roughness=.51
      } else {
        const [dark,sun]=timber[tone]
        const grain=cos(155*flow+1.8*sin(92*flow)+wash)
        c=mix(dark,sun,fade(-.16,1.1,plane+.115*grain))
        c=mix(c,[251,185,116],.26*ridge)
        light*=1-.3*fade(.78,1,grain)-.18*edge
        if(kind==='plate'||kind==='belt'){
          const d=y-(kind==='belt'?.694:y>1.4?1.506:.902)-.92*x
          light*=.59+.41*fade(.006,.043,d)+.22*fade(.013,0,abs(d-.045))
        }
        if(solid.tag.startsWith('leg')) light*=.6+.4*fade(.015,.193,y)
        if(kind==='belt') light*=.68+.32*fade(.812,.724,y)
        if(tone==='talon'||tone==='beak') roughness=.39
      }
      const open=field.sdf(X+.054*n[0],y+.054*up,z+.054*n[2])
      light*=.65+.35*fade(.001,.05,open)
      return {color:c.map(v=>min(1,max(0,v*light/255))**2.2),normal:n,roughness,metallic:0,emission}
    }

    let mesh
    if(options) {
      const raw=connectedSurface(K.model.fromSdf(solidField(field.sdf,bounds,resolution),
        {bounds,resolution,method:'tetrahedra',maxCells:1200000}))
      const reduced=K.procedural.geometry.simplifyQEM({points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??14500,minNormal:.18,maxPairs:8000000})
      if(reduced.status!=='ok') throw new Error('Hollowoot simplification failed '+reduced.status)
      const topology=connectedSurface({points:reduced.points,faces:reduced.triangles})
      mesh=K.model.fromSculpt(S,{name:'Hollowoot',bounds,resolution,topology,fur:false})
      mesh.sampleSurface=sampleSurface
      const neighbors=mesh.points.map(()=>new Set())
      for(const f of mesh.faces) for(const i of f) for(const j of f) if(i!==j) neighbors[i].add(j)
      mesh.points=mesh.points.map((p,i)=>{
        const avg=[0,0,0]
        for(const j of neighbors[i]) for(let k=0;k<3;k++) avg[k]+=mesh.points[j][k]/neighbors[i].size
        const q=V.lerp(p,avg,.34),solid=field.renderSurface(...q).body
        if(solid.tip){
          const {remaining,w}=solid.sd(...q,true)
          if(w<.04) return V.lerp(q,solid.tip,.91*fade(.042,0,remaining))
        }
        return q
      })
      for(const p of mesh.points) p[1]=max(0,p[1]-.018*fade(.061,.012,p[1]))
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.88,0],dist:3.8,pitch:.11,yaw:.35}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3
      pup.pose.head={rot:[1.5*sin(a),4*sin(a),1.3*sin(2*a)]}
      pup.pose.armL={rot:[3*sin(a),0,1.8*(1-cos(a))]}
      pup.pose.armR={rot:[-3*sin(a),0,-1.8*(1-cos(a))]}
      pup.pose.tail={rot:[1.6*sin(a),1.2*sin(2*a),0]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:3,pose}]})
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,14)
    if(model.joints.length!==7 || skin.some(row=>!row.length ||
      row.some(([i,w])=>i<0 || i>=7 || !Number.isFinite(w) || w<0) ||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Incomplete Hollowoot skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'hollowoot',name:'Hollowoot',seed:79,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
