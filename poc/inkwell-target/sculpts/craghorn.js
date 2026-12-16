const guardian = require('../guardian')
const {abs, max, min, hypot, sin, cos, pow} = Math

// X is left, Z is forward. Hoof centres are at the heel-to-toe midpoint.
const feet = {F:[.432,.46], B:[.336,-.575]}
const sole=.037
const hornTip=[.277,1.533,.591]
const hornEnd=[.424,1.448,.72]
const nostril = (x,y,z) => hypot((x-.06-.29*(y-.708))/.034,(y-.708)/.036,(z-1.068)/.044)

module.exports = kit => {
  // Simplify the connected surface before assigning skin tags. This keeps
  // the small triangles at the shoulder seams available for the face.
  const {KIT:K}=kit
  function fromSculpt(source,options) {
    const {points,faces}=options.topology
    const reduced=K.procedural.geometry.simplifyQEM({points,triangles:faces},
      {target:options.targetTriangles,minNormal:.18,maxPairs:4000000})
    if(reduced.status!=='ok') throw new Error('Craghorn mesh reduction failed: '+reduced.status)
    return K.model.fromSculpt(source,{...options,simplifyTopology:false,
      topology:{points:reduced.points,faces:reduced.triangles,closed:true}})
  }
  const meshTools={...K.model,fromSculpt}
  const creature = guardian({...kit,KIT:{...K,model:meshTools}}, {
    name:'Craghorn', seed:173, tetrahedra:true, res:.028, resolution:.024, triangles:15000,
    bounds:{min:[-.768,-.06,-1.26],max:[.768,1.74,1.14]},
    carve(d,x,y,z) {
      if(y<.18) {
        const [mid,heel] = feet[z>0?'F':'B']
        const split = .014+.048*(z-heel)-abs(abs(x)-mid)
        return max(d, min(split,.151-y,z-heel+.023))
      }
      if(z>.94) return max(d,.034*(1-nostril(abs(x),y,z)))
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
    const mesh=model.meshes[0]
    for(const [i,p] of mesh.points.entries()) {
      // Keep the bronze toes rigid even at the edge of a blend zone.
      if(p[1]<.2) {
        const leg='leg'+(p[2]>0?'F':'B')+(p[0]>0?'L':'R')
        mesh.weights[i]=[[model.joints.findIndex(j=>j.name===leg),1]]
      }
      if(p[1]<.14) p[1]=p[1]<sole+.001 ? 0 : (p[1]-sole)*.14/(.14-sole)
      const side=Math.sign(p[0]), x=abs(p[0])
      if(x<.253 || p[1]<1.382 || p[2]<.53) continue
      const t=((x-hornEnd[0])*axis[0]+(p[1]-hornEnd[1])*axis[1]+(p[2]-hornEnd[2])*axis[2])/length
      if(t<=0 || hypot(x-hornEnd[0],p[1]-hornEnd[1],p[2]-hornEnd[2])**2-t*t>.009) continue
      const radius=max(.055,min(1,1.12-1.08*t/(length+.022)))
      for(let i=0;i<3;i++) {
        const centre=(i===0?side:1)*(hornEnd[i]+axis[i]*t/length)
        p[i]=centre+(p[i]-centre)*radius
      }
    }
    creaseNormals(mesh,K.V)
    if(model.joints.length!==7 || mesh.weights.some(row =>
      !row.length || row.some(([i,w]) => !Number.isInteger(i) || i<0 || i>=7 || !Number.isFinite(w) || w<0)))
      throw new Error('Invalid Craghorn skin')
    return model
  }
  return creature
}

// Average the faces on each side of a crease independently. Keep a little
// of the broad facets on granite, horn and bronze, with soft skin between.
function creaseNormals(mesh,V) {
  const {points,faces}=mesh
  const adjacent=points.map(()=>[])
  const planes=faces.map((face,i)=>{
    const [a,b,c]=face.map(j=>points[j])
    const area=V.cross(V.sub(b,a),V.sub(c,a))
    for(const j of face) adjacent[j].push(i)
    return {area,n:V.norm(area)}
  })
  mesh.cornerNormals=faces.map((face,i)=>{
    const {n}=planes[i]
    return face.map(j=>{
      const [,y,z]=points[j]
      const threshold=y>1 || y<.49 || z<-.81 ? .835 : .47
      let sum=[0,0,0]
      for(const f of adjacent[j]) {
        if(V.dot(n,planes[f].n)>threshold) sum=V.add(sum,planes[f].area)
      }
      return V.norm(sum)
    })
  })
}

function sculpt({joint,ball,sweep,B,paint,mix,fade}) {
  joint('body',[0,.735,0])
  joint('head',[0,.926,.492],.32)
  joint('tail',[0,.879,-.659],.164)
  joint('legFL',[.353,.784,.25],.315)
  joint('legFR',[-.353,.784,.25],.315)
  joint('legBL',[.278,.71,-.445],.282)
  joint('legBR',[-.278,.71,-.445],.282)

  // Store the solids for painting. Distances to the next layer give the
  // contact shadow in the narrow grooves under plates and bronze bands.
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

  // Each slab has a pitched centre, broken bevels and an undercut lip.
  // The same local axes orient the stone fractures and painted edges.
  const span=t=>min(.54+1.55*t,1.08-.25*t,1.793-1.73*t)
  function slab(tag,a,b,normal,width,depth,kind='stone') {
    const axis=b.map((x,i)=>x-a[i]), length=hypot(...axis)
    const v=unit(axis), u=unit(cross(v,normal)), w=cross(u,v)
    const r=hypot(length*.5,width,1.3*depth)
    const shape=add(ball(tag,mix(a,b,.5),r,.003),kind,
      {a,u,v,w,width,depth,length,index:parts.length})
    shape.sd=(X,Y,Z)=>{
      const x=X-a[0],y=Y-a[1],z=Z-a[2]
      const t=dot(v,x,y,z)/length, side=abs(dot(u,x,y,z))/width
      const h=dot(w,x,y,z)/depth-.18*t
      const band=span(t), roof=min(.68+1.38*t,1.21-.47*t,1.86-1.77*t)
      return max(-length*t,length*(t-1),width*(side-band),
        depth*(h+.54*side-roof),depth*(h+1.52*side-roof-.69*band),
        depth*(-h+.35*side-.71*roof))
    }
  }

  // Rolled rims stand proud of the broad, studded middle band.
  function collar(tag,p,axis,r,half,studs=0) {
    const v=unit(axis), u=unit(cross(v,[0,0,1])), w=cross(u,v)
    const ring=add(ball(tag,p,hypot(r+.018,half),.002),'ring',{v,half})
    ring.sd=(X,Y,Z)=>{
      const x=X-p[0], y=Y-p[1], z=Z-p[2]
      const t=abs(dot(v,x,y,z)), edge=t-half
      const lip=max(0,min(.014,.029+edge,-edge+.006))
      return max(edge,hypot(dot(u,x,y,z),dot(w,x,y,z))-r-lip)
    }
    for(let i=0;i<studs;i++) {
      const a=i*2*Math.PI/studs
      const q=p.map((e,j)=>e+r*(cos(a)*w[j]+sin(a)*u[j]))
      add(ball(tag,q,.026,.002),'stud')
    }
  }

  // The two chevrons follow the slope of the cannon bone. Their lower
  // edges climb over the toes, leaving the split visible from the front.
  function greave(tag,x,z,level,r,slope) {
    const p=[x,level,z], half=level>.3 ? .082 : .058
    const shape=add(ball(tag,p,r+.094,.003),'greave',{half,r,slope})
    shape.sd=(X,y,Z)=>{
      const u=abs(X-x), v=Z-z-slope*(y-level)
      const h=y-level+.55*u-.13*v
      const edge=max(u,abs(v)*.955,.74*u+.66*abs(v))
      return max(abs(h)-half,edge-r+.2*h+.59*max(0,abs(h)-half+.036))
    }
    const side=Math.sign(x)
    add(ball(tag,[x+side*(r-.014),level-.55*r,z-.55*r*slope],.026,.002),'stud')
  }

  const ribs=muscle('body',[0,.744,-.066],[.398,.386,.632])
  muscle('body',[0,.861,.222],[.479,.502,.392],ribs)
  muscle('body',[0,.803,-.427],[.361,.318,.334],ribs)
  muscle('body',[0,1.081,.214],[.41,.363,.436],ribs)
  muscle('body',[0,.81,.449],[.368,.424,.284],ribs)
  slab('body',[0,.791,.59],[0,.266,.546],[0,0,1],.202,.158,'mane')

  const skull=muscle('head',[0,.932,.64],[.29,.288,.241])
  muscle('head',[0,.782,.778],[.19,.188,.196],skull)
  muscle('head',[0,.652,.876],[.164,.072,.146],skull)
  add(ball('head',[0,.722,.995],[.135,.095,.082],.009),'nose')
  slab('head',[0,.669,.894],[0,.452,.803],[0,0,1],.124,.083,'mane')
  for(let i=0;i<3;i++)
    add(sweep('head',[[0,.824+i*.033,.907-i*.022],[0,.809+i*.033,.928-i*.022]],.044,.033),'wrinkle')

  // Layered forehead arrowhead, then a high saw-toothed dorsal ridge.
  const up=[0,1,0], forward=[0,.26,1]
  slab('head',[0,1.23,.698],[0,.976,.911],forward,.143,.079)
  slab('head',[0,1.322,.639],[0,1.075,.883],forward,.118,.093)
  slab('head',[0,1.232,.677],[0,1.428,.518],forward,.105,.091)
  slab('body',[0,1.198,.638],[0,1.535,.308],[0,1,1],.135,.124)
  slab('body',[0,1.302,.434],[0,1.657,.024],[0,1,1],.174,.143)
  slab('body',[0,1.344,.214],[0,1.547,-.182],up,.159,.135)
  slab('body',[0,1.267,.047],[0,1.392,-.358],up,.15,.114)
  slab('body',[0,1.152,-.128],[0,1.227,-.536],up,.148,.107)
  slab('body',[0,1.071,-.33],[0,1.03,-.738],up,.131,.096)

  for(const s of [1,-1]) {
    const side=s>0?'L':'R', front='legF'+side, back='legB'+side
    const mirror=([x,y,z])=>[s*x,y,z]
    const plate=(a,b,n,r,d,tag='body',kind)=>slab(tag,mirror(a),mirror(b),mirror(n),r,d,kind)
    const tuft=(a,b,n,r,d,tag)=>plate(a,b,n,r,d,tag,'mane')
    const tube=(tag,points,r,end,kind)=>add(sweep(tag,points.map(mirror),r,end,.012),kind)
    const mass=(tag,p,r,g)=>muscle(tag,mirror(p),r,g)

    // Great shoulder and forward planted foreleg, then the back-swept hock.
    mass(front,[.345,.782,.262],[.251,.322,.316])
    mass(front,[.384,.71,.344],[.206,.212,.228])
    mass(front,[.378,.549,.207],[.165,.184,.161])
    tube(front,[[.373,.628,.214],[.422,.356,.355],[.432,.167,.424]],.154,.113)
    mass(front,[.426,.438,.331],[.155,.166,.174])
    tube(front,[[.474,.79,.228],[.518,.74,.345],[.491,.694,.467]],.088,.051)
    tuft([.371,.441,.204],[.439,.322,.09],[1,0,0],.081,.084,front)
    mass(back,[.282,.669,-.46],[.221,.299,.254])
    mass(back,[.295,.507,-.383],[.177,.174,.189])
    tube(back,[[.287,.533,-.392],[.326,.346,-.646],[.336,.15,-.595]],.144,.094)
    mass(back,[.33,.365,-.62],[.127,.126,.127])
    for(const [tag,[x,z]] of [[front,feet.F],[back,feet.B]]) {
      const fore=tag===front
      mass(tag,[x,.188,z-.037],[.132,.095,.131])
      greave(tag,s*x,z-(fore ? .102:.043),fore ? .438:.39,fore ? .192:.165,fore ? -.47:.42)
      greave(tag,s*x,z-.035,.246,fore ? .181:.158,fore ? -.38:-.16)
      const hoof=add(ball(tag,mirror([x,.08,z]),.27,.003),'hoof')
      hoof.sd=(X,y,Z)=>{
        const u=abs(s*X-x), v=Z-z+.26*y
        const side=max(u-.184,abs(v)-.189,.815*u+.66*abs(v)-.216)
        return max(side+.295*y+(fore?0:.014),y+.18*u+.12*abs(v)-.187,sole-y)
      }
    }

    // Shaggy, stepped ruff visible beneath the stone gorget.
    tuft([.111,.79,.558],[.132,.328,.571],[.26,0,1],.134,.136)
    tuft([.184,.824,.562],[.274,.425,.546],[.55,0,1],.13,.121)
    tuft([.207,.919,.534],[.389,.542,.49],[.65,0,1],.139,.122)
    tuft([.125,.89,.768],[.345,.837,.695],[.25,.15,1],.085,.076,'head')
    tuft([.154,.864,.768],[.275,.633,.742],[.6,0,1],.108,.086,'head')
    tuft([.097,.739,.814],[.163,.504,.764],[.5,0,1],.102,.075,'head')

    // The mantle fans out from the spine, then breaks around the shoulder.
    plate([.076,1.083,.767],[.209,1.366,.562],[.56,.4,1],.11,.09,'head')
    plate([.109,1.23,.548],[.285,1.555,.218],[.64,1,.62],.131,.105)
    plate([.117,1.312,.337],[.303,1.523,-.074],[.68,1,.31],.15,.112)
    plate([.096,1.283,.143],[.302,1.355,-.233],[.66,1,.08],.136,.101)
    plate([.086,1.187,-.034],[.291,1.186,-.413],[.69,1,0],.137,.093)
    plate([.069,1.098,-.216],[.271,1.025,-.608],[.67,1,0],.124,.088)
    plate([.189,1.227,.477],[.434,1.395,.034],[.86,1,.48],.181,.105)
    plate([.28,1.208,.43],[.538,1.241,-.012],[.93,1,.43],.178,.119)
    plate([.313,1.14,.334],[.641,.961,.091],[1,.66,.06],.152,.109)
    plate([.215,1.248,.206],[.503,1.122,-.199],[.91,1,.14],.163,.107)
    plate([.181,1.147,.028],[.434,.971,-.372],[1,1,0],.143,.091)
    plate([.316,1.23,.168],[.604,.91,-.068],[1,.68,.13],.165,.096)
    plate([.374,1.19,.211],[.652,.819,.481],[1,.55,.4],.182,.116)
    plate([.379,1.131,.377],[.56,.612,.573],[1,.42,.71],.152,.119)
    plate([.284,1.189,.393],[.607,.911,.561],[1,.21,.69],.173,.121)
    plate([.21,1.094,.497],[.469,.605,.617],[.82,.14,1],.145,.101)
    plate([.233,.961,.61],[.351,.529,.632],[.58,.1,1],.124,.092)
    plate([.172,.831,.602],[.208,.397,.634],[.45,.1,1],.103,.083)

    mass('head',[.157,.805,.75],[.109,.112,.099])
    tube('head',[[.038,.933,.88],[.124,.963,.851],[.202,1.015,.789],[.24,1.089,.709]],.052,.036,'brow')
    tube('head',[[.019,.981,.874],[.109,1.046,.838],[.21,1.109,.748]],.038,.023,'brow')
    tube('head',[[.057,.818,.863],[.143,.813,.842],[.214,.869,.778]],.033,.041)
    tube('head',[[.104,.667,.922],[.159,.672,.961],[.192,.706,.993],
      [.202,.756,1.012],[.193,.811,1.024],[.165,.865,1.019]],t=>.009+.049*(1-pow(t,2.48)),0,'tusk')

    tube('head',[[.16,1.119,.679],[.322,1.076,.77],[.49,1.036,.858],
      [.565,1.058,.89],[.596,1.123,.897],[.607,1.199,.884],[.581,1.293,.852],
      [.521,1.36,.799],hornEnd,hornTip],t=>.025+.119*(1-pow(t,1.48)),0,'horn')
    collar('head',mirror([.306,1.079,.765]),mirror([1,-.255,.537]),.154,.077,10)
  }

  const tail=[[0,.879,-.645],[0,.808,-.798],[0,.818,-.947],[0,.883,-1.05],
    [0,1.002,-1.088],[0,1.131,-1.047],[0,1.246,-.978]]
  add(sweep('tail',tail,.074,.054),'tail')
  for(let i=1;i<tail.length-1;i++) {
    const axis=tail[i+1].map((v,j)=>v-tail[i-1][j])
    collar('tail',tail[i],axis,.067,.032)
  }
  // Alternating rows of pyramidal bronze teeth on the granite sphere.
  const club=tail.at(-1)
  add(ball('tail',club,.153,.002),'club')
  function spike(axis) {
    const v=unit(axis), u=unit(cross(v,[0,0,1])), w=cross(u,v)
    const shape=add(ball('tail',club.map((p,i)=>p+.184*v[i]),.111,.002),'spike')
    shape.sd=(X,Y,Z)=>{
      const x=X-club[0],y=Y-club[1],z=Z-club[2],t=dot(v,x,y,z)
      const a=abs(dot(u,x,y,z)), b=abs(dot(w,x,y,z))
      return max(.124-t,t-.259,max(a,b,.8*(a+b))+.422*t-.12)
    }
  }
  spike([0,1,0])
  for(let i=0;i<5;i++) {
    const a=i*2*Math.PI/5
    spike([sin(a),.49,-cos(a)])
    spike([sin(a),-.49,cos(a)])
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
    const h=y+.083*n[1]+.16*brush
    let c=mix([45,28,26],[100,66,57],fade(.12,1.19,h))
    if(kind==='stone'||kind==='mane') {
      const {a,u,v,w,width,depth,length,index}=detail
      const dx=X-a[0],dy=y-a[1],dz=z-a[2]
      const t=dot(v,dx,dy,dz)/length, side=dot(u,dx,dy,dz)/width
      const rise=dot(w,dx,dy,dz)/depth-.18*t
      const ridge=fade(.105,.018,abs(side))
      const edge=span(t)-abs(side)
      const streak=B.n3(side*12+warp,t*5,z*6)-.5
      brush=.082*streak+.098*dab+.066*grain
      ao=.96-.48*seam+.08*ridge-.21*fade(.24,.032,edge)+.105*Math.sign(side*X)
      if(kind==='stone') {
        const facet=fade(-.36,.91,rise)
        c=mix([54,43,42],[131,117,111],.72*facet+.28*fade(.09,.91,t))
        c=mix(c,[255,222,182],.24*ridge+.23*fade(.07,.006,abs(edge-.264)))
        const s=(index%2?1:-1)*side*(a[0]===0?1:Math.sign(X))
        const crack=t-.4-.066*(index%5)+.28*s-.27*abs(s+.16)+.34*abs(s-.26)-.18*abs(s-.43)+.076*warp+.013*grain
        const seamWidth=fade(-.83,-.04,s)
        const branch=abs(crack-.72*(s-.09))+.35*max(0,-crack)
        ao-=.55*seamWidth*fade(.041,.003,min(abs(crack),branch))
        c=mix(c,[233,127,44],seamWidth*fade(.023,.005,abs(crack-.019)))
        rough=.68
      } else c=mix([32,21,20],[90,57,43],fade(-.3,.95,rise))
    } else if(kind==='greave') {
      const {half,r,slope}=detail
      const u=abs(X-shape.bc[0]), v=z-shape.bc[2]-slope*(y-shape.bc[1])
      const h=y-shape.bc[1]+.55*u-.13*v
      const bevel=abs(h)-half+.036
      const facet=abs(u-abs(v)*.42)
      c=mix([63,49,44],[128,115,106],fade(-half,.04,h))
      c=mix(c,[255,220,170],.29*fade(.011,.001,abs(bevel))+.19*fade(.014,0,facet))
      const split=abs(u-.61*r-.36*abs(h-.012)+.009*warp)
      ao-=.37*seam+.36*fade(.012,.002,split)
      c=mix(c,[232,143,62],.84*fade(.012,.002,split)*fade(-.036,.022,h))
      rough=.64
    } else if(kind==='club') {
      const face=max(abs(X),abs(y-club[1]),abs(z-club[2]))
      c=mix([88,74,69],[147,133,123],fade(.098,.144,face))
      ao-=.31*seam
    } else if(kind==='horn'||kind==='tusk') {
      const t=shape.along(X,y,z)
      const cut=t+.032*warp+.009*dab
      const growth=abs(cut-.203*Math.round(cut/.203))
      c=mix([141,98,69],[228,199,163],fade(.09,.79,t+.12*n[1]))
      if(kind==='horn') {
        ao-=.44*fade(.009,.001,growth)
        ao+=.16*fade(.008,.002,abs(growth-.015))
      } else c=mix([126,75,48],[220,186,146],fade(.06,.54,t))
      brush*=.43
      rough=.47
    } else if(kind==='ring'||kind==='stud'||kind==='spike') {
      c=mix([90,46,22],[195,123,51],fade(-1,.96,n[1]))
      if(kind==='ring') {
        const d=shape.bc
        const edge=detail.half-abs(dot(detail.v,X-d[0],y-d[1],z-d[2]))
        ao-=.44*fade(.01,.002,abs(edge-.028))
        ao+=.25*fade(.012,.002,abs(edge-.013))
        ao-=.21*seam
      } else {
        c=mix(c,[255,195,98],kind==='stud' ? .54 : .25)
        ao-=.35*seam
      }
      rough=.34
      metal=.42
    } else if(kind==='hoof') {
      const [mid,heel]=feet[z>0?'F':'B'], u=abs(x-mid), v=z-heel
      const cleft=fade(.041,.018,u)*fade(-.025,.023,v)
      const bevel=abs(.815*u-.66*abs(v+.26*y)-.015)
      c=mix([53,30,21],[154,88,42],fade(-.045,.186,h+.05*dab))
      c=mix(c,[224,155,75],.48*fade(.011,.002,bevel)+.47*fade(.009,.001,abs(u-.031)))
      ao*=(1-.84*cleft)*(.78+.22*fade(.015,.09,y))
      ao-=.25*fade(.015,.003,abs(y+.18*u+.12*abs(v)-.182))
      ao+=.17*fade(.01,.003,abs(y+.18*u+.12*abs(v)-.14))
      rough=.34; metal=.42
    } else if(z>.724 && y>.49 && x<.274) {
      const dx=(.864*(x-.131)-.504*(z-.85))/.067
      const dy=(y-.892-.02*dx)/.039
      const eye=hypot(dx,dy)
      const lid=fade(.27,.11,dy-.26*dx)
      const opening=fade(1,.83,eye)*lid
      const iris=hypot(dx*1.32,dy+.39*dx)
      if(opening>.01 && z>.762) {
        const pupil=fade(.51,.31,iris)
        const glint=fade(.235,.105,hypot(Math.sign(X)*dx+.222,dy-.075))
        const spark=fade(.138,.047,hypot(Math.sign(X)*dx-.32,dy+.43))
        const glow=opening*(1-pupil)*fade(1.13,.79,iris)
        let color=mix([27,12,7],mix([255,136,7],[255,243,69],fade(.42,-.59,dy)),glow)
        color=mix(color,[255,255,236],max(glint,spark)*opening)
        return {color:color.map(a=>(a/255)**2.2),roughness:.2,metallic:0,emission:[.22*glow,.085*glow,.004*glow]}
      }
      c=mix(c,[24,13,13],fade(1.73,.91,eye))
      if(kind==='brow') {
        c=mix(c,[103,67,54],.75*fade(-.4,.71,n[1]))
        ao-=.19*seam
      }
      const furrow=abs(y-.936-.57*x)
      const fold=fade(.81,.962,y)*fade(1.095,1.016,y)*fade(.184,.148,x)
      ao+=fold*(.13*fade(.014,.002,abs(furrow-.033))-.26*fade(.015,.002,abs(furrow-.062)))
      const bridge=abs(y-.836-.34*x)
      ao-=.34*fade(.065,.026,x)*fade(.01,.002,abs(bridge-.023))
      const nose=fade(.952,1.008,z)*fade(.829,.781,y)
      const hole=nostril(x,y,z)
      c=mix(c,mix([68,33,25],[130,66,44],fade(.62,.784,h)),nose)
      c=mix(c,[188,91,49],nose*.42*fade(.27,0,abs(hole-1.22)))
      c=mix(c,[28,11,8],nose*fade(1.19,.96,hole))
      rough-=.32*nose
      ao-=.36*fade(.011,.002,abs(y-.644+.15*x))*fade(.894,.976,z)
    } else {
      const front=z>0
      const u=front ? .62*(x-.541)-.78*(z-.342) : z+.476
      const v=y-(front ? .731 : .699)-(front ? .52 : -.74)*u
      if(x>(front ? .364 : .326) && abs(u)<.148 && abs(v)<.16) {
        for(let j=-1;j<=1;j++) {
          const t=(u+j*.012)/(.119+.018*cos(j*3))
          const line=v-j*.048+.016*t*t+.004*sin(11*t+4*j)+.009*grain
          const width=max(.001,1-t*t)
          c=mix(c,[46,21,15],fade(.019,.004,abs(line))*width)
          c=mix(c,[209,107,54],fade(.018*width+.002,.001,abs(line-.006))*fade(0,.5,width)*(front ? .88 : 1))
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
    pup.pose.tail={rot:[3.5*sin(a*2),9*sin(a),0]}
  }
  return {sampleSurface,pose}
}
