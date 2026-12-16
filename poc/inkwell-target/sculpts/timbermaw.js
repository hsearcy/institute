const guardian = require('../guardian')
const {abs, max, min, sin, cos, hypot, PI, sign} = Math

const moon = (x,y) => min(.137-hypot(x,y-.984), hypot(x-.054,y-1.045)-.119)
const sole = .034

module.exports = kit => {
  const K=kit.KIT
  // Guardian filters the connected surface and strips the cell bones. Reduce
  // before assigning skin tags so the little teeth can use the full budget.
  const model={
    ...K.model,
    fromSdf:(field,opts)=>K.model.fromSdf(field,{...opts,maxCells:870000}),
    fromSculpt(source,opts) {
      const {points,faces}=opts.topology
      const reduced=K.procedural.geometry.simplifyQEM({points,triangles:faces},
        {target:opts.targetTriangles,minNormal:.18,maxPairs:7800000})
      if(reduced.status!=='ok') throw new Error('Timbermaw reduction failed: '+reduced.status)
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      return K.model.fromSculpt(source,{...opts,topology,simplifyTopology:false})
    }
  }
  const tips=[]
  const creature=guardian({...kit,KIT:{...K,model}},{
    name:'Timbermaw',seed:83,tetrahedra:true,res:.028,resolution:.0205,triangles:15000,
    bounds:{min:[-.896,-.04,-.724],max:[.896,1.842,.816]},
    carve(d,x,y,z) { return max(sole-y,d) }
  },tools=>sculpt(tools,K.V,tips))
  const build=creature.model
  creature.model=(...args)=>{
    tips.length=0
    const model=build(...args), mesh=model.meshes[0]
    // Taper the last grid cell along the tangent of each lock or claw.
    for(const [i,p] of mesh.points.entries()) {
      // Recess the inside edge of each cuff where the biped shoulder roll
      // carries it past the outside of the thigh.
      if(mesh.partTags[i].startsWith('arm')) {
        const t=max(0,1-((p[1]-.57)/.17)**2-((p[2]-.145)/.184)**2-((abs(p[0])-.51)/.169)**2)
        p[2]+=.053*t*t
        p[0]+=sign(p[0])*.038*t*t
      }
      if(p[1]<.15) p[1]=p[1]<sole+.001 ? 0 : (p[1]-sole)*.15/(.15-sole)
      for(const {end,axis,r,reach} of tips) {
        if(abs(p[1]-end[1])>r || abs(p[0]-end[0])>r) continue
        const delta=K.V.sub(p,end), t=1-K.V.len(delta)/r
        if(t<=0) continue
        const offset=K.V.dot(axis,delta)
        for(let i=0;i<3;i++) p[i]+=t*t*(3-2*t)*(axis[i]*(reach+.74*offset)-.74*delta[i])
      }
      const d=moon(p[0],p[1])
      if(p[2]>.275 && abs(p[0])<.16 && d>-.012) p[2]+=.027*min(1,(d+.012)/.043)
    }
    if(model.joints.length!==7 || mesh.weights.some(row=>!row.length ||
      row.some(([i,w])=>i<0 || i>=7 || w<0 || !Number.isFinite(w))))
      throw new Error('Invalid Timbermaw skin')
    return model
  }
  return creature
}

function sculpt({joint,ball,sweep,B,fade,mix},V,tips) {
  joint('body',[0,.625,0])
  joint('head',[0,1.32,.24],.235)
  joint('tail',[0,.494,-.27],.099)
  for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.422,1.194,0],.24)
  for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.224,.514,0],.188)

  const pieces=[]
  function add(shape,kind,frame) {
    pieces.push({shape,kind,frame})
    return shape
  }
  const front=[0,0,1], back=[0,0,-1], up=[0,1,0]
  function side(s,tag) {
    const mirror=([x,y,z])=>[s*x,y,z]
    function mass(p,r,kind='fur',group) {
      const shape=add(ball(tag,mirror(p),r,.052),kind)
      if(group) shape.g=group.g
      return shape
    }
    function tube(pts,r,end,kind='fur') {
      return add(sweep(tag,pts.map(mirror),r,end,.006),kind)
    }
    function spike(pts,r,kind,reach=.03) {
      const path=pts.map(mirror), end=path.at(-1), axis=V.norm(V.sub(end,path.at(-2)))
      tips.push({end,axis,r:min(.068,r*1.65),reach})
      add(sweep(tag,path,t=>.012+(r-.012)*(1-t)*(1+.74*t),0,.002),kind)
    }
    // A local frame runs from attached root to free edge. Fold the fur
    // about a bowed ridge and cut the granite with flat chisel planes.
    function blade(kind,a,b,width,depth,normal=front,bow=.025) {
      a=mirror(a)
      b=mirror(b)
      const len=V.dist(b,a), v=V.norm(V.sub(b,a))
      const u=V.norm(V.cross(v,mirror(normal))), w=V.cross(u,v)
      const frame={a,u,v,w,width,depth,len,bow}
      const rock=kind==='stone', wood=kind==='wood'
      const shape=add(ball(tag,mix(a,b,.5),hypot(len/2,width,depth+bow),.001),kind,frame)
      shape.sd=(X,Y,Z)=>{
        const x=X-a[0],y=Y-a[1],z=Z-a[2]
        const t=(v[0]*x+v[1]*y+v[2]*z)/len
        const q=(u[0]*x+u[1]*y+u[2]*z)*s/width
        const h=w[0]*x+w[1]*y+w[2]*z-4*bow*t*(1-t)
        const lateral=abs(q)
        if(rock) {
          const edge=max(.46-1.45*t,.18*t,.19+1.33*(t-.53))
          return max(-len*t,len*(t-1),width*(lateral+edge-1),
            h-depth*(1.03-.27*lateral-.16*t+.09*q),
            h-depth*(1.49-.94*lateral-.19*t),
            h-depth*(.51+1.63*t-.31*q),
            h-depth*(2.05-1.98*t-.52*lateral+.15*q),
            -h-depth*(1.12-.49*lateral-.74*t))
        }
        const span=.12+(.65+1.63*t)*(1-t)
        return max(-t*len,(t-1)*len,width*(lateral-span),
          abs(h)+depth*(.5*lateral-span),abs(h)*.6+depth*(.84*lateral-span))
      }
      tips.push({end:b,axis:v,r:min(.091,width*1.03),reach:rock ? .033 : wood ? .051 : .057})
    }
    const rock=(a,b,w,d,n)=>blade('stone',a,b,w,d,n,.008)
    // Broken lips of moss, with unequal pendants over the face of the slab.
    function moss(center,extent,fall,n) {
      const cross=V.norm(V.cross(up,n))
      const at=(u,h,out)=>V.add(V.add(center,V.mul(cross,extent*u)),V.add([0,h,0],V.mul(n,out)))
      tube([at(-1,-.014,-.034),at(-.38,.008,-.012),at(.26,.012,0),at(1,-.018,-.028)],.042,.029,'moss')
      for(const [i,h,r] of [[-.74,.61,.023],[-.4,1,.028],[-.08,.69,.025],[.47,.46,.026],[.76,.83,.021]])
        spike([at(i,0,-.013),at(i,-fall*.32,.012),at(i+.08,-fall*h*(1+.22*sin(i*6+center[1]*9+s)),.006)],r,'moss',.014)
    }
    return {mass,tube,spike,blade,rock,moss}
  }

  const trunk=side(1,'body'), skull=side(1,'head'), tail=side(1,'tail')
  const ribs=trunk.mass([0,1.09,-.035],[.435,.445,.347])
  trunk.mass([0,1.313,-.104],[.39,.345,.364],'fur',ribs)
  trunk.mass([0,.79,0],[.301,.398,.269],'fur',ribs)
  trunk.mass([0,.536,-.036],[.326,.246,.277],'fur',ribs)
  trunk.mass([0,1.035,.219],[.267,.314,.158],'bib')
  trunk.blade('bib',[0,1.155,.288],[0,.695,.286],.224,.08)
  trunk.blade('chest',[0,.858,.205],[0,.538,.236],.178,.098)
  trunk.blade('fur',[0,.7,.149],[0,.341,.118],.151,.089)
  trunk.blade('chest',[0,1.243,-.338],[0,.84,-.335],.166,.109,back)
  trunk.blade('fur',[0,1.018,-.279],[0,.635,-.282],.184,.1,back)
  trunk.rock([0,1.477,.16],[0,1.745,-.189],.148,.106,[0,1,1])
  trunk.rock([0,1.681,-.092],[0,1.438,-.466],.175,.099,[0,1,-1])
  trunk.rock([0,1.557,-.354],[0,1.227,-.578],.19,.113,[0,.6,-1])
  trunk.rock([0,1.369,-.434],[0,1.041,-.534],.152,.129,back)
  tail.mass([0,.485,-.311],[.121,.132,.124],'gold')
  tail.blade('gold',[0,.553,-.374],[0,.374,-.396],.102,.094,back)

  // Set the face forward of the mantle. The throat recedes behind both jaws.
  skull.mass([0,1.388,.364],[.246,.226,.21],'mane')
  skull.blade('gold',[0,1.502,.494],[0,1.69,.333],.081,.055,[0,1,1])
  const face=skull.mass([0,1.409,.489],[.165,.158,.137],'face')
  skull.mass([0,1.358,.565],[.088,.061,.1],'snout',face)
  skull.mass([0,1.357,.67],[.049,.032,.034],'nose')
  skull.mass([0,1.271,.51],[.094,.105,.056],'mouth')
  skull.mass([0,1.194,.561],[.074,.037,.067],'chin')
  skull.tube([[-.034,1.31,.638],[0,1.306,.648],[.034,1.31,.638]],.014,.014,'incisor')
  skull.tube([[-.037,1.216,.603],[0,1.214,.619],[.037,1.216,.603]],.013,.013,'incisor')
  skull.mass([0,1.224,.571],[.047,.022,.047],'tongue')
  skull.blade('mane',[0,1.313,.39],[0,1.094,.445],.123,.088)
  skull.blade('gold',[0,1.485,.408],[0,1.68,.106],.105,.093,[0,1,1])
  skull.blade('face',[0,1.472,.546],[0,1.586,.455],.062,.045,[0,1,1])
  for(const s of [1,-1]) {
    const body=side(s,'body'), head=side(s,'head')
    const arm=side(s,s>0?'armL':'armR'), leg=side(s,s>0?'legL':'legR')
    const out=[1,0,0]
    head.mass([.146,1.492,.528],[.048,.055,.044],'ear')
    head.mass([.112,1.354,.504],[.071,.079,.074],'face')
    head.tube([[.017,1.424,.623],[.084,1.461,.597],[.127,1.492,.559]],.022,.018,'brow')
    head.blade('face',[.062,1.397,.572],[.205,1.339,.499],.045,.038)
    head.blade('face',[.064,1.361,.551],[.154,1.217,.509],.058,.044)
    head.mass([.038,1.341,.623],[.049,.037,.055],'snout')
    head.tube([[.078,1.32,.554],[.069,1.259,.546],[.045,1.199,.579]],.032,.026,'chin')
    head.spike([[.047,1.331,.647],[.048,1.296,.655],[.045,1.264,.644]],.018,'tooth',.01)
    head.spike([[.042,1.212,.604],[.048,1.24,.61]],.015,'tooth',.011)
    head.blade('gold',[.035,1.499,.411],[.153,1.65,.161],.092,.077,[.24,1,1])
    head.blade('mane',[.094,1.468,.405],[.255,1.58,.167],.091,.085,[.48,1,1])
    head.blade('gold',[.13,1.437,.435],[.277,1.508,.284],.086,.074,[.4,.48,1])
    head.blade('gold',[.062,1.501,.499],[.205,1.571,.382],.057,.047,[.14,.5,1])
    head.blade('mane',[.138,1.464,.462],[.278,1.443,.416],.066,.059)
    head.blade('mane',[.179,1.408,.354],[.331,1.273,.283],.105,.099,[1,.1,.85])
    head.blade('gold',[.168,1.39,.427],[.265,1.17,.422],.077,.077,[.6,0,1])
    head.blade('mane',[.108,1.334,.438],[.163,1.093,.439],.089,.082)
    head.blade('gold',[.13,1.416,.47],[.246,1.256,.474],.057,.056)
    head.blade('gold',[.114,1.32,.481],[.202,1.183,.494],.055,.051)
    head.blade('gold',[.087,1.282,.438],[.083,1.139,.47],.056,.056)
    body.blade('chest',[.204,1.243,.19],[.395,1.049,.169],.126,.09)
    body.blade('bib',[.146,1.196,.254],[.286,.921,.226],.091,.087)
    body.blade('chest',[.163,1.06,.199],[.188,.781,.245],.108,.093)
    body.blade('fur',[.208,.912,.127],[.274,.594,.132],.103,.089)
    body.blade('fur',[.17,1.211,-.305],[.318,.871,-.281],.131,.107,back)
    body.blade('fur',[.08,.967,-.259],[.228,.681,-.293],.125,.095,back)
    body.blade('fur',[.251,1.01,-.142],[.334,.719,-.182],.113,.1,out)
    side(s,'tail').blade('gold',[.028,.55,-.352],[.13,.436,-.392],.059,.061,back)

    body.rock([.089,1.459,.114],[.238,1.643,-.215],.12,.135,[.46,1,.4])
    body.rock([.112,1.567,-.129],[.31,1.345,-.473],.136,.108,[.3,1,-1])
    body.rock([.121,1.461,-.362],[.275,1.102,-.452],.125,.104,[.45,.3,-1])
    body.rock([.263,1.382,-.275],[.434,1.041,-.304],.133,.122,[.64,.16,-1])
    body.moss([.264,1.54,-.181],.115,.123,[.94,0,-.34])
    body.moss([.162,1.457,-.508],.138,.134,[.1,0,-1])
    body.moss([.259,1.211,-.508],.085,.15,[.1,0,-1])

    const shoulder=arm.mass([.436,1.193,0],[.217,.252,.24])
    arm.mass([.508,1.008,-.031],[.161,.259,.168],'fur',shoulder)
    arm.mass([.488,1.035,.06],[.149,.199,.153],'fur',shoulder)
    arm.blade('fur',[.504,1.198,-.122],[.632,.88,-.16],.127,.088,[1,0,-1])
    arm.blade('fur',[.469,1.236,.129],[.61,.945,.122],.108,.074)
    // Root forks frame the mane, emerging between the scapula and outer slabs.
    arm.blade('wood',[.316,1.207,.162],[.373,1.558,.052],.084,.092,[0,.4,1],.054)
    arm.blade('wood',[.36,1.304,.194],[.486,1.512,.126],.054,.057,[0,.4,1])
    arm.blade('wood',[.4,1.212,-.147],[.469,1.541,-.221],.079,.071,back)
    arm.rock([.353,1.364,-.1],[.655,1.108,-.237],.153,.127,[.71,.73,-.88])
    arm.rock([.449,1.371,.007],[.728,1.046,-.042],.183,.15,[1,.6,0])
    arm.rock([.414,1.372,.083],[.687,1.035,.18],.148,.134,[.71,.52,1])
    arm.rock([.365,1.35,.136],[.52,1.103,.278],.111,.113,[.43,.36,1])
    arm.moss([.539,1.357,.226],.127,.143,[.53,0,.85])
    arm.moss([.658,1.315,-.041],.118,.177,[1,0,0])
    arm.moss([.502,1.34,-.252],.133,.165,[.44,0,-.9])

    arm.tube([[.546,.874,.001],[.59,.737,.17],[.613,.557,.342]],.142,.169)
    arm.blade('wood',[.545,.639,.237],[.482,.948,.142],.086,.079)
    arm.blade('wood',[.617,.662,.182],[.661,.997,.038],.098,.093,out)
    arm.rock([.61,.584,.178],[.719,.934,-.031],.138,.126,[1,0,-.41])
    arm.rock([.574,.555,.282],[.755,.942,.152],.163,.138,[.86,.12,.68])
    arm.rock([.444,.594,.364],[.685,.848,.296],.158,.112,[.14,.63,1])
    arm.moss([.609,.719,.417],.139,.155,[.12,0,1])
    arm.moss([.774,.72,.24],.105,.17,[1,0,.2])
    arm.mass([.607,.499,.397],[.174,.163,.155])
    for(const i of [-1,0,1]) {
      const x=.603+.114*i, y=.439-.04*i+.018*abs(i), z=.503-.071*i-.018*abs(i)
      arm.tube([[x-.026*i,.536,z-.062],[x,y,z]],.083,.066,'digit')
      arm.spike([[x,y,z],[x+.009,y-.073,z+.05],[x-.011,y-.152,z+.079],
        [x-.057-.01*i,y-.223+.028*abs(i),z+.068]],.053,'ivory',.046)
    }
    const thigh=leg.mass([.242,.431,-.012],[.188,.25,.219])
    leg.mass([.286,.342,.045],[.151,.168,.18],'fur',thigh)
    leg.mass([.308,.213,-.048],[.14,.179,.153],'fur',thigh)
    leg.blade('fur',[.246,.568,.131],[.394,.311,.173],.112,.084)
    leg.blade('fur',[.315,.558,-.08],[.438,.32,-.086],.126,.109,out)
    leg.blade('fur',[.203,.528,-.17],[.324,.246,-.195],.116,.082,back)
    leg.blade('fur',[.262,.326,.063],[.398,.135,.052],.095,.077)
    leg.mass([.342,.1,.041],[.177,.124,.203])
    for(const i of [-1,0,1]) {
      const x=.342+.11*i,z=.18-.024*abs(i)-.013*i
      leg.mass([x,.091,z],[.073,.09,.103],'pad')
      const toe=leg.mass([x+.008,.064,z+.066],.133,'toe')
      toe.sd=(X,y,Z)=>{
        const u=abs(s*X-x-.008), v=abs(Z-z-.064+.22*y)
        return max(u+.14*y-.061,v+.26*y-.094,.8*u+.65*v+.24*y-.09,
          y+.25*u+.18*v-.14,y+.92*u+.51*v-.177)
      }
    }
  }

  // Trace through adjoining front faces so these veins cross the plate seams.
  const fractures=[
    [[.428,1.318],[.47,1.273],[.504,1.278],[.536,1.235],[.524,1.197],[.551,1.144]],
    [[.536,1.235],[.601,1.243],[.615,1.223],[.677,1.199]],
    [[.674,.864],[.69,.797],[.659,.772],[.662,.73],[.61,.693],[.597,.626],[.555,.587]],
    [[.659,.772],[.609,.783],[.579,.765],[.528,.778]]
  ]
  function crack(x,y) {
    let dist=.02
    for(const path of fractures) for(let j=1;j<path.length;j++) {
      const [a,b]=path[j-1], dx=path[j][0]-a,dy=path[j][1]-b
      const t=max(0,min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)))
      dist=min(dist,hypot(x-a-t*dx,y-b-t*dy))
    }
    return dist
  }

  function sampleSurface([X,y,z],n) {
    const x=abs(X)
    // Recover the pre-flattened toe height when locating the painted plates.
    const sampleY=y<.15 ? sole+y*(.15-sole)/.15 : y
    let first=Infinity, second=Infinity, owner
    for(const part of pieces) {
      const {bc,br,sd}=part.shape
      if((X-bc[0])**2+(y-bc[1])**2+(z-bc[2])**2>(br+.055)**2) continue
      const d=sd(X,sampleY,z)
      if(d<first) {second=first;first=d;owner=part}
      else if(d<second) second=d
    }
    const {shape,kind,frame}=owner
    const warp=B.n3(X*8,y*6,z*8)-.5
    const flow=x+.035*sin(8*y+z*6)+.025*warp
    const dab=B.n3(flow*41,y*12,z*39)-.5
    const grain=B.n3(flow*114,y*29,z*86)-.5
    const seam=fade(.033,.001,second-first)
    let brush=.22*dab+.13*grain+.14*warp
    let shade=.95-.28*seam, roughness=.81, glow=0
    let t=0,q=0,h=0
    if(frame) {
      const {a,u,v,w,width,depth,len,bow}=frame, p=V.sub([X,y,z],a)
      t=V.dot(p,v)/len
      q=V.dot(p,u)/width
      h=(V.dot(p,w)-4*bow*t*(1-t))/depth
      const streak=B.n3(14*q+warp,4*t,z*9)-.5
      brush=.2*streak+.16*dab+.095*grain+.09*warp
      const ridge=q+.14*sin(3*t)*sign(X)+.033*warp
      shade+=.2*fade(.074,0,abs(ridge))-.23*fade(.53,.87,abs(q)+.58*t*t)+.08*fade(.02,.72,h)
      shade+=ridge>0 ? .069 : -.052
      const barb=abs(abs(ridge)-.42+.47*max(0,t-.44))
      shade-=.19*fade(.06,.012,barb)*fade(.22,.65,t)
    }
    const light=fade(-.75,.98,n[1]+.57*n[2]+brush+.19*h)
    let c=mix([46,30,30],[91,56,45],light)
    if(kind==='stone') {
      // Branching mineral seams follow each slab even around the side bevel.
      const f=q*(frame.a[0]===0?1:sign(X))+.32*sin(24*frame.a[1])+warp*.084
      const split=abs(f-.12+.5*abs(t-.36)-.84*abs(t-.58)+.5*abs(t-.74))
      const fork=abs(t-.43+.21*f-.53*abs(f+.33))+.8*max(0,f-.02)
      const line=min(split*.55,fork)
      const edge=min(abs(h-.51-1.63*t+.31*f),abs(h-2.05+1.98*t+.52*abs(f)-.15*f),abs(abs(f)-.68))
      const stoneLight=.46*fade(-.5,.97,h)+.54*light
      c=mix([76,62,57],[146,128,112],stoneLight)
      brush=.13*warp+.1*dab+.11*grain
      shade+=(h>.93-.22*abs(f)-.14*t ? .105 : -.068)
      shade+=.24*fade(.055,.012,edge)-.19*fade(.077,.017,line)-.09*seam
      const vein=z>.125 ? fade(.008,.001,crack(x+.01*warp,y+.006*dab)) :
        fade(.029,.008,line)*fade(.98,.72,t)
      c=mix(c,[255,185,39],vein)
      glow=.38*vein
    } else if(kind==='moss') {
      c=mix([45,60,18],[128,151,32],fade(-.55,.82,n[1]+.43*warp+.68*dab+.32*grain))
      brush+=.22*grain
      shade+=.08
    } else if(kind==='wood') {
      c=mix([77,39,24],[181,111,56],.53*t+.47*light)
      shade-=.34*fade(.1,.016,abs(q+.14*sin(7*t)-.31))
    } else if(kind==='mane'||kind==='gold'||kind==='bib'||kind==='chest') {
      const gold=kind==='gold', dark=kind==='chest'
      c=mix(dark?[77,40,26]:[98,56,33],gold?[188,141,91]:dark?[135,77,44]:[179,107,53],
        .22+.54*light+.24*fade(.94,1.62,y))
      if(frame) shade+=.1*fade(.21,.85,t)
    } else if(kind==='toe'||kind==='pad'||kind==='digit') {
      c=mix([65,35,20],kind==='toe'?[155,105,65]:[139,83,46],light)
      shade*=.83+.17*fade(0,.09,y)
      if(kind==='toe') {
        const shoulder=abs(x-abs(shape.bc[0]))
        shade+=.13*fade(.009,.001,abs(shoulder-.031))-.38*fade(.039,.055,shoulder)
        brush*=.5
      }
      if(kind==='digit') {
        const gap=abs(x-.603-.114*Math.round((x-.603)/.114))
        shade-=.38*fade(.038,.057,gap)*fade(.55,.42,y)
      }
    } else if(kind==='incisor') {
      c=mix([106,65,40],[244,214,168],fade(.1,.55,abs(cos(150*X))))
    } else if(kind==='ivory'||kind==='tooth') {
      const ivory=kind==='ivory'
      c=mix([122,80,44],[238,204,163],ivory ? .19+.4*fade(0,.53,shape.along(X,y,z))+.41*light : 1)
      shade=(ivory ? .82 : .96)-(ivory ? .34 : .1)*seam
      brush*=.28
      roughness=.4
    } else if(kind==='ear') {
      const inset=hypot((x-.15)/.034,(y-1.494)/.04)
      c=mix([105,65,40],[31,15,14],fade(1,.78,inset)*fade(.49,.52,z))
    } else if(kind==='nose') {
      c=mix([21,12,13],[70,48,43],light)
      c=mix(c,[7,3,5],fade(.015,.006,hypot(x-.024,y-1.358-.25*(x-.024))))
      roughness=.35
    } else if(kind==='mouth'||kind==='tongue'||kind==='chin') {
      if(kind==='mouth') c=[32,6,11]
      if(kind==='tongue') c=mix([121,36,31],[218,99,77],fade(.548,.61,z))
      if(kind==='chin') c=mix(c,[27,13,13],fade(.019,0,abs(y-1.222-.38*x)))
    } else if(kind==='snout') {
      c=mix([113,68,41],[218,161,97],light)
      c=mix(c,[32,15,15],max(fade(.006,.001,x),fade(1.319,1.307,y)))
    }
    if(kind==='brow') {
      c=mix([30,15,12],[109,65,40],fade(-.32,.79,n[1]))
      shade-=.34*fade(.009,.002,abs(y-1.391-.51*x))
    }
    if(z>.503 && y>1.356 && x<.14 && kind!=='nose') {
      const u=(x-.075+.46*(.594-z))/.04, v=(y-1.403-.49*(x-.075))/.02
      const eye=max(hypot(u,v),v+.33-.2*u)
      c=mix(c,[19,9,9],fade(1.57,.94,eye))
      if(eye<1) {
        const iris=fade(1,.73,eye)
        const pupil=fade(.35,.18,hypot(u+.08,.44*v))
        const spark=max(fade(.23,.06,hypot(u*sign(X)-.2,v-.22)),fade(.15,.03,hypot(u*sign(X)+.38,v+.39)))
        glow=.28*iris*(1-pupil)
        c=mix(c,mix([255,101,5],[255,222,51],fade(.54,-.76,v)),iris*(1-pupil))
        c=mix(c,[255,254,218],spark)
        roughness=.2
        shade=1
        brush=0
      }
    }
    if(z>.269 && x<.204 && y<1.14 && y>.79) {
      const d=moon(X,y)
      const gold=fade(-.004,.003,d)
      const rim=fade(.009,.001,abs(d-.008))
      c=mix(c,[248,130,7],.5*fade(-.054,0,d))
      c=mix(c,mix([226,146,6],[255,219,82],rim),gold)
      glow=gold*.32
      shade+=gold*(1-shade)
      brush*=1-.87*gold
    }
    if(kind==='face' && y>1.438 && z>.53) {
      const crease=abs(y-1.436-.78*x)
      shade+=.21*fade(.011,0,abs(crease-.023))-.28*fade(.012,0,crease)
    }
    if(kind==='fur'||kind==='digit') {
      const lock=abs(flow+.36*z+.037*y-.074*Math.round((flow+.36*z+.037*y)/.074))
      shade+=(.16*fade(.006,.001,lock)-.17*fade(.023,.036,lock))*fade(.29,.6,y)
    }
    const value=shade*(1+brush)
    return {color:c.map(a=>min(1,max(0,a*value/255))**2.2),normal:n,roughness,metallic:0,
      emission:[glow,.49*glow,.014*glow]}
  }

  function pose(time,dt,pup) {
    const a=time*2*PI/3
    pup.pose.head={rot:[1.8*sin(a),2.7*cos(a),.64*sin(a)]}
    pup.pose.tail={rot:[5*sin(a*2),8*cos(a),0]}
    pup.pose.armL={rot:[2*sin(a),0,1.3*cos(a)]}
    pup.pose.armR={rot:[2*sin(a-.28),0,-1.3*cos(a)]}
  }
  return {sampleSurface,pose}
}
