const {fade,mix,strokes}=require('./starter-finish')
const {abs,max,min,hypot,sin,cos,PI}=Math

// Discard tiny isolated samples along the crests before reducing the mesh.
function connectedSurface({points,faces}) {
  const parent=points.map((_,i)=>i)
  function root(i) {
    while(i!==parent[i]) i=parent[i]=parent[parent[i]]
    return i
  }
  for(const [a,b,c] of faces) {
    const r=root(a)
    parent[root(b)]=parent[root(c)]=r
  }
  const counts=new Map()
  for(let i=0;i<points.length;i++) counts.set(root(i),(counts.get(root(i))||0)+1)
  const [main,size]=[...counts].sort((a,b)=>b[1]-a[1])[0]
  if(size<points.length*.99) throw new Error('Detached Wildhowl part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,triangles:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i]))}
}

const dot=(v,x,y,z)=>v[0]*x+v[1]*y+v[2]*z
const forward=[0,0,1], out=[1,0,0], up=[0,1,0], rear=[0,0,-1]
const sides=[1,-1]
const period=3.2
function pose(t,dt,pup) {
  const a=2*PI*t/period
  pup.pose.head={rot:[1.8*sin(a*2),3*sin(a),1.2*cos(a)]}
  pup.pose.tail={rot:[3*sin(a*2),9*sin(a-.4),4*sin(a)]}
  pup.pose.earL={rot:[2*sin(2*a),0,8*(.5+.5*sin(a))**20]}
  pup.pose.earR={rot:[2*sin(2*a-.35),0,-7*(.5+.5*sin(a-.52))**20]}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const V=K.V
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[], solids=[], tips=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.8,0])
    joint('head',[0,1.14,.36],'body',.26)
    joint('tail',[0,.84,-.485],'body',.19)
    for(const s of sides) joint(s>0?'earL':'earR',[s*.125,1.388,.398],'head',.135)
    for(const s of sides) joint(s>0?'legFL':'legFR',[s*.225,.765,.292],'body',.285)
    for(const s of sides) joint(s>0?'legBL':'legBR',[s*.184,.718,-.342],'body',.27)

    // A lock has a curved keel and two bevels on each side. Use its local
    // frame again at bake time to pull brush strokes along the same curve.
    const coat={r:[1,2,3,4]}
    function region(tag,s=1,k=.042) {
      const mirror=([x,y,z])=>[s*x,y,z]
      const opts={...S.grp(k),tag,res:.031}
      function add(shape,kind) {
        solids.push({shape,kind})
        return shape
      }
      const ball=(p,r,kind='coat')=>add(S.ball(mirror(p),r,coat,opts),kind)
      const tube=(path,r,end,kind='coat')=>add(S.tube(path.map(mirror),r,end,coat,opts),kind)
      function lock(kind,A,C,N,width,depth,bend=[0,0,0]) {
        const a=mirror(A), c=mirror(C), normal=mirror(N), b=mirror(bend)
        const v=V.norm(V.sub(c,a)), u=V.norm(V.cross(v,normal)), w=V.cross(u,v)
        const length=V.dist(c,a), du=V.dot(u,b), dw=V.dot(w,b)
        const extent=hypot(length*.55,max(width,depth)+hypot(du,dw))
        const shape=add(S.ball(mix(a,c,.5),extent,coat,{tag,res:.04}),kind)
        shape.sd=(X,Y,Z)=>{
          const x=X-a[0],y=Y-a[1],z=Z-a[2]
          const t=dot(v,x,y,z)/length, arc=max(0,4*t*(1-t))
          const l=abs(dot(u,x,y,z)-arc*du), h=dot(w,x,y,z)-arc*dw
          const r=min(.75+1.32*t,1.1-.48*t,1.57*(1-t)+.011/width)
          return max(-t*length-.014,(t-1)*length,l-width*r,
            max(h,-h*1.12)+.47*depth*l/width-depth*r,
            abs(h)*.59+l*.83-depth*.21*r-width*.84*r)
        }
        shape.lock={a,u,v,w,length,du,dw,width,depth}
        const tangent=V.norm(V.sub(V.sub(c,a),V.mul(V.add(V.mul(u,du),V.mul(w,dw)),4)))
        tips.push({c,tangent})
      }
      return {ball,tube,lock}
    }

    // Deep brisket and a tucked waist below the sloping saddle.
    const body=region('body',1,.072)
    body.ball([0,.789,-.044],[.227,.211,.527])
    body.ball([0,.772,.211],[.276,.292,.314])
    body.ball([0,.765,-.357],[.226,.223,.207])
    body.ball([0,.811,.353],[.278,.322,.243])
    body.tube([[0,.9,.302],[0,1.065,.325],[0,1.213,.386]],.266,.194,'neck')
    body.lock('fawn',[0,.7,.38],[0,.352,.398],forward,.149,.12,[0,0,.065])
    body.lock('cream',[0,.939,.475],[0,.482,.534],forward,.172,.123,[0,0,.059])
    body.lock('gold',[0,1.022,.497],[0,.627,.659],forward,.174,.101,[0,0,.038])
    body.lock('cream',[0,1.101,.524],[0,.791,.733],forward,.124,.092,[0,0,.032])

    for(const s of sides) {
      const side=s>0?'L':'R', front='legF'+side, back='legB'+side
      const arm=region(front,s), thigh=region(back,s)
      const f=.411-.041*s, h=-.554-.084*s
      arm.ball([.218,.75,.293],[.151,.254,.181])
      arm.tube([[.232,.771,.326],[.256,.559,.268],[.267,.364,f-.061],[.276,.141,f]],.134,.079)
      thigh.ball([.174,.678,-.359],[.166,.244,.194])
      thigh.tube([[.184,.663,-.332],[.213,.53,-.326],[.235,.325,h-.038]],.148,.091)
      thigh.tube([[.235,.339,h-.036],[.247,.135,h]],.086,.068)
      for(const [tag,x,z,fore] of [[front,.276,f,true],[back,.247,h,false]]) {
        const foot=region(tag,s,.016)
        foot.tube([[x,.116,z],[x,.229,z-.024],[x-.01,.38,z-(fore?.075:.035)]],.085,.11,'iron')
        foot.ball([x,.078,z+.029],[.143,.108,.148],'iron')
        for(const i of [-1,0,1]) {
          const toe=x+.084*i, pad=z+.131-.021*abs(i)
          foot.ball([toe,.056,pad],[.061,.089,.094],'pad')
          const claw=region(tag,s,.003)
          claw.tube([[toe,.068,pad+.049],[toe+.006*i,.05,pad+.09],
            [toe+.014*i,.026,pad+.113],[toe+.019*i,.002,pad+.133]],.04,.016,'ivory')
        }
        // Overlapping greaves turn out at the elbows and hocks.
        const scale=fore?1:.83
        const plate=(a,b,n,r,d)=>foot.lock('iron',[x+a[0],a[1],z+a[2]],
          [x+b[0],b[1]*scale,z+b[2]],n,r,d)
        plate([0,.195,.057],[-.029,.513,-.038],forward,.108,.073)
        plate([.052,.254,-.031],[.142,.629,-.214],out,.115,.079)
        plate([.067,.186,.014],[.183,.466,-.224],out,.097,.069)
        plate([-.051,.203,.003],[-.149,.462,-.131],[-1,0,0],.093,.068)
        plate([0,.172,-.051],[.035,.482,-.259],rear,.094,.07)
        plate([.046,.139,.054],[.164,.324,-.119],[1,0,1],.073,.053)
        if(fore) {
          foot.lock('cream',[.246,.555,.246],[.339,.731,.042],out,.079,.069,[.04,0,0])
          foot.lock('fawn',[.248,.502,.237],[.328,.629,.011],out,.06,.049,[.036,0,0])
        }
      }
      thigh.lock('rust',[.225,.78,-.428],[.283,.545,-.632],out,.089,.062,[.041,0,0])
      const {lock}=region('body',s)
      for(const [z,y,x] of [[.224,.685,.339],[.055,.723,.268],[-.088,.745,.247],[-.237,.72,.298],[-.38,.677,.324]]) {
        lock('sable',[.103,.972,z],[x,y,z-.153],[1,.55,0],.089,.052,[.048,.018,0])
      }
      // Layer the collar from the brisket to the shoulder, then the nape.
      lock('gold',[.068,1.024,.458],[.136,.706,.623],forward,.086,.083,[.044,0,.043])
      lock('cream',[.071,1.099,.487],[.151,.819,.656],forward,.064,.078,[.039,0,.03])
      lock('cream',[.114,1.116,.457],[.239,.805,.494],[.67,0,1],.091,.073,[.053,0,.059])
      lock('fawn',[.152,1.108,.366],[.382,.727,.286],out,.123,.091,[.074,.002,0])
      lock('cream',[.156,1.158,.386],[.507,.849,.127],[1,.3,1],.123,.079,[.019,-.056,.014])
      lock('cream',[.186,1.103,.357],[.394,.966,-.083],out,.127,.102,[.037,.044,0])
      lock('fawn',[.154,1.108,.27],[.309,1.029,-.163],out,.098,.081,[.021,-.031,0])
      lock('gold',[.157,1.205,.357],[.493,1.022,.138],[1,.7,.65],.109,.086,[.026,.045,0])
      lock('rust',[.141,1.239,.324],[.35,1.13,-.142],out,.101,.084,[.026,-.049,0])
      lock('gold',[.14,1.285,.353],[.361,1.291,-.14],out,.091,.074,[.039,.045,0])
      lock('gold',[.214,1.213,.332],[.421,1.259,.28],forward,.051,.06,[.015,-.04,.033])
      lock('cream',[.225,1.121,.344],[.466,.911,.273],forward,.062,.055,[.026,-.007,.024])
      lock('gold',[.159,1.247,.368],[.378,1.279,.077],[1,1,0],.085,.055,[.032,-.018,0])
      lock('amber',[.075,1.308,.312],[.253,1.445,-.01],[1,1,0],.091,.064,[.038,-.043,0])
      lock('gold',[.059,1.372,.328],[.165,1.529,.041],up,.105,.069,[.024,.026,0])
      lock('amber',[.135,1.26,.381],[.42,1.266,.228],[1,1,1],.093,.062,[.013,-.056,.062])
      lock('gold',[.115,1.333,.392],[.345,1.411,.267],[1,1,1],.071,.067,[.027,-.059,.052])
    }
    body.lock('rust',[0,1.175,.235],[0,.99,-.191],up,.161,.093,[0,-.058,0])
    body.lock('amber',[0,1.259,.235],[0,1.21,-.176],up,.145,.114,[0,-.059,0])
    body.lock('gold',[0,1.372,.309],[0,1.405,-.047],up,.13,.106,[0,-.019,0])
    body.lock('gold',[0,1.394,.368],[0,1.554,.116],up,.112,.093,[0,.033,0])

    // Narrow the stop above the nose. Leave space below the lip for the sabres.
    const head=region('head',1,.023)
    head.ball([0,1.285,.425],[.181,.17,.172],'mask')
    head.tube([[0,1.275,.502],[0,1.243,.587],[0,1.227,.681]],.101,.065,'mask')
    head.ball([0,1.164,.591],[.095,.059,.101],'chin')
    head.ball([0,1.153,.667],[.062,.034,.062],'chin')
    head.lock('gold',[0,1.389,.412],[0,1.656,.255],forward,.069,.067,[0,.004,.009])
    head.lock('cream',[0,1.487,.4],[0,1.31,.611],forward,.064,.056,[0,.049,.03])
    for(const s of sides) {
      const ear=region(s>0?'earL':'earR',s)
      ear.lock('ear',[.107,1.36,.414],[.174,1.607,.35],[.64,0,1],.09,.064,[.021,0,.006])
      ear.lock('ear',[.145,1.342,.399],[.211,1.458,.355],forward,.051,.045)
      const face=region('head',s,.012)
      face.lock('gold',[.042,1.391,.423],[.085,1.568,.318],forward,.052,.046,[0,0,.021])
      face.lock('cream',[.107,1.246,.502],[.298,1.123,.339],[1,0,1],.05,.048,[.041,.014,.034])
      face.lock('cream',[.106,1.239,.527],[.316,1.24,.392],[1,0,1],.043,.039,[.025,.018,.015])
      face.lock('cream',[.11,1.268,.527],[.269,1.35,.365],[1,0,1],.038,.036,[.032,-.01,.016])
      face.ball([.095,1.296,.533],[.065,.056,.059],'mask')
      face.lock('brow',[.031,1.324,.584],[.185,1.432,.41],[.7,0,1],.032,.031,[.019,-.008,.033])
      face.lock('cream',[.021,1.32,.58],[.106,1.463,.469],forward,.034,.032,[0,0,.034])
      face.ball([.042,1.207,.675],[.061,.046,.075],'muzzle')
      region('head',s).tube([[.071,1.188,.699],[.072,1.128,.706],[.064,1.058,.691]],.027,.013,'ivory')
      tips.push({c:[s*.064,1.058,.691],tangent:[-s*.095,-.976,-.2]})
    }
    region('head').ball([0,1.239,.751],[.058,.037,.039],'nose')

    // Dark inner hook, copper coverts and a curling fan of ivory tips.
    const tail=region('tail',1,.044)
    tail.tube([[0,.852,-.455],[0,.811,-.627],[.018,.851,-.768],[.033,.96,-.862],
      [.043,1.122,-.87],[.031,1.225,-.797],[0,1.268,-.664]],t=>.092+.094*sin(PI*t),0,'root')
    tail.lock('fawn',[0,.772,-.59],[.046,.807,-.992],rear,.139,.109,[0,-.056,0])
    tail.lock('cream',[.012,.89,-.776],[.042,1.245,-1.025],rear,.161,.123,[0,0,-.065])
    tail.lock('cream',[.021,1.097,-.845],[.032,1.537,-.572],rear,.146,.098,[0,.062,-.087])
    tail.lock('cream',[0,1.197,-.798],[-.022,1.339,-.31],up,.163,.113,[0,.086,0])
    tail.lock('cream',[.026,.811,-.882],[-.069,1.312,-1.018],rear,.126,.118,[.049,0,-.067])
    tail.lock('fawn',[.035,.692,-.667],[-.067,1.052,-1.054],rear,.139,.106,[-.039,0,-.058])
    tail.lock('fawn',[0,1.174,-.738],[-.017,1.078,-.348],up,.122,.083,[0,.048,0])
    for(const s of sides) {
      const {lock}=region('tail',s)
      lock('rust',[.054,.82,-.504],[.141,.976,-.911],out,.113,.086,[.039,-.044,0])
      lock('cream',[.077,.804,-.682],[.172,1.067,-1.016],out,.111,.068,[.053,-.051,0])
      lock('cream',[.065,.767,-.767],[.149,1.116,-.991],rear,.089,.077,[.042,0,-.021])
      lock('root',[.081,.877,-.68],[.142,1.225,-.848],out,.094,.071,[.055,0,-.032])
      lock('cream',[.096,1.025,-.852],[.122,1.403,-.94],out,.107,.089,[.05,0,-.055])
      lock('cream',[.103,1.094,-.855],[.102,1.425,-.453],out,.126,.084,[.041,.073,-.02])
      lock('cream',[.095,1.076,-.758],[.083,1.091,-.279],out,.12,.102,[.066,.095,0])
      lock('rust',[.048,.876,-.637],[.095,1.093,-.483],out,.07,.05,[.029,0,-.058])
    }

    let mesh
    if(options) {
      const bounds={min:[-.57,-.046,-1.14],max:[.57,1.74,.819]}, resolution=.0205
      const {sdf}=S.modelSource().field
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(-y,sdf(x,y,z))
        return d<0?min(d,-.00022):max(d,.00022)
      },{bounds,resolution,method:'tetrahedra',maxCells:1200000}))
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(raw,{
        target:options.targetTriangles??15000,minNormal:.18,maxPairs:7600000})
      if(status!=='ok') throw new Error('Wildhowl reduction failed: '+status)
      mesh=K.model.fromSculpt(S,{name:'Wildhowl',fur:false,bounds,resolution,
        topology:{points,faces:triangles,closed:true}})
      // Taper the blunt sampled caps along their exit tangents after reduction.
      for(const {c,tangent} of tips) for(const p of mesh.points) {
        const dist=(p[0]-c[0])**2+(p[1]-c[1])**2+(p[2]-c[2])**2
        if(dist>.045**2) continue
        const t=fade(.045,.008,Math.sqrt(dist)), d=V.dot(V.sub(p,c),tangent)
        for(let i=0;i<3;i++) p[i]+=t*(.027*tangent[i]+.85*(c[i]+d*tangent[i]-p[i]))
      }
      mesh.points=mesh.points.map(([x,y,z])=>[x,y<.006?0:y,z])
      mesh.sampleSurface=sampleSurface
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.83,-.12],dist:4.3,pitch:.1,yaw:.56}})
    for(const name in parts) parts[name].ids=tags[name]
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:period,pose}],weightZones})
    // Only part anchors belong to the actor. Parent and frame indices use the same order.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.some(i=>i<0)) throw new Error('Missing Wildhowl joint')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(model.joints.length!==9 || skin.some(row=>!row.length ||
      row.some(([i,w])=>i<0 || i>=9 || !Number.isFinite(w) || w<0)))
      throw new Error('Invalid Wildhowl skin')
    model.meshes[0].weights=skin
    return model

    function sampleSurface([X,y,z],n) {
      const x=abs(X)
      let first=Infinity, second=Infinity, part
      for(const candidate of solids) {
        const {bc,br,sd}=candidate.shape
        if((X-bc[0])**2+(y-bc[1])**2+(z-bc[2])**2>(br+.065)**2) continue
        const d=sd(X,y,z)
        if(d<first) { second=first; first=d; part=candidate }
        else if(d<second) second=d
      }
      const {shape,kind}=part
      const warp=B.n3(x*9,y*6,z*8)-.5, seam=fade(.036,.002,second-first)
      const h=y+.08*n[1]+.03*warp
      let brush=strokes(B,x+.029*sin(8*y+6*z),y,z+.024*warp)
      let light=.89+.075*n[1]-.15*seam, roughness=.79, metallic=0, emission=[0,0,0]
      let c=mix([103,40,26],[194,83,38],fade(.36,.89,h))
      if(shape.lock) {
        const {a,u,v,w,length,du,dw,width,depth}=shape.lock
        const dx=X-a[0],dy=y-a[1],dz=z-a[2]
        const t=dot(v,dx,dy,dz)/length, arc=max(0,4*t*(1-t))
        const side=(dot(u,dx,dy,dz)-arc*du)/width
        const rise=(dot(w,dx,dy,dz)-arc*dw)/depth
        const ridge=fade(.18,.019,abs(side)), bevel=fade(.59,.91,abs(side)+max(0,1.46*t-.58))
        brush=strokes(B,side*.27+.013*warp,t*.49,rise*.19)
        light+=.159*ridge-.149*bevel-.19*seam+.074*Math.sign(X*side)
        const cut=abs(side+.27*X+.083*t)+.56*t
        light+=.089*fade(.06,.009,abs(cut-.484))-.087*fade(.051,.007,abs(cut-.55))
        const shade=.52*fade(-.38,.82,rise)+.48*fade(.04,.86,t)
        const ramp=colors[kind]
        c=mix(ramp[0],ramp[1],shade)
        if(kind==='iron') light+=.109*fade(.074,.015,abs(side-.36))-.14*bevel
        if(kind==='ear') {
          const inset=fade(.62,.46,abs(side-.1)+.6*t)*fade(.12,.5,rise)
          c=mix(c,[44,17,18],inset)
          c=mix(c,[227,157,88],inset*fade(.51,.25,t)*fade(.35,.04,abs(side+.09*sin(19*t))))
        }
      } else if(kind==='neck'||kind==='root') c=[90,38,26]
      else if(kind==='coat') {
        const f=z*6.8+1.6*y, zig=abs(f-Math.floor(f)-.5)*2
        const edge=.799+.137*zig+.012*brush
        c=mix(c,[60,32,29],fade(edge,edge+.01,y)*fade(.277,.159,z))
        c=mix(c,[211,145,86],fade(.626,.553,h+.42*x)*fade(-.266,-.12,z)*fade(.209,.132,x))
        light-=.21*fade(.204,.057,x)
      } else if(kind==='mask') c=mix([102,40,23],[126,49,26],fade(1.217,1.374,h))
      else if(kind==='muzzle'||kind==='chin') {
        c=mix([165,95,59],[255,221,181],fade(1.14,1.22,y))
        const lip=abs(y-1.166-.1*(.66-z)+.08*x)
        c=mix(c,[39,16,15],max(fade(.015,.007,lip),fade(.008,.002,x)*fade(1.19,1.163,y)))
      } else if(kind==='nose') {
        const pit=hypot((x-.032)/.016,(y-1.237+.22*x)/.009)
        c=mix([49,26,25],[12,6,9],fade(1.14,.56,pit))
        roughness=.27
      } else if(kind==='ivory') {
        c=mix([163,95,50],[255,223,173],fade(.08,.72,shape.along(X,y,z)))
        roughness=.41
        light+=.025
      }
      if(shape.tag==='body' && z>.545 && y>.66 && y<1.16) {
        const shade=fade(1.007,1.134,y)*fade(.163,.087,x)
        light-=.31*shade
        const hem=y-.645-1.28*x-.016*warp
        if(kind==='cream' && hem>-.015 && y<.788) {
          const band=fade(-.01,.008,hem)*fade(.788,.751,y)
          c=mix(c,[241,139,28],band)
        }
      }
      if(kind==='iron'||kind==='pad') {
        if(!shape.lock) c=mix([42,25,25],[73,42,38],fade(-.04,.28,h))
        if(y<.159) {
          const u=abs(x-(z>0?.276:.247)), side=Math.sign(X)
          const heel=z>0?.411-.041*side:-.554-.084*side
          const split=abs(u-.042-.03*(z-heel))
          light-=.43*fade(.017,.002,split)*fade(.076,.158,z-heel)
          light+=.085*fade(.009,.001,abs(split-.017))*fade(.08,.132,z-heel)
        }
        roughness=.53
        metallic=.13
        if(z>0 && z>.412-.041*Math.sign(X)-.32*(y-.23)) {
          const u=(x-.261+.093*(y-.34))/.046, v=(y-.341)/.104
          const d=abs(u)+abs(v)
          const glow=fade(1.07,.87,d)
          c=mix(c,[25,12,14],fade(1.38,1.1,d))
          c=mix(c,mix([226,89,3],[255,221,51],fade(-1,.53,v-.63*u)),glow)
          emission=[.35*glow,.09*glow,.006*glow]
        }
      }
      if(z>.491 && x<.183 && y>1.231 && y<1.389) {
        const u=(.84*(x-.095)-.542*(z-.592))/.052, v=(y-1.302-.022*u)/.024
        const r=hypot(u,v), opening=fade(1.08,.87,r)*fade(.72,.44,v-.21*u)
        const iris=hypot(1.34*(u+.07),v+.7*u)
        const pupil=fade(.274,.13,abs(u+.075)+.13*(v+.7*u)**2)
        const glint=max(fade(.242,.109,hypot(Math.sign(X)*u+.26,v-.18)),
          fade(.146,.051,hypot(Math.sign(X)*u-.32,v+.36)))
        const glow=opening*fade(1.14,.83,iris)*(1-pupil)
        c=mix(c,[28,9,10],fade(1.63,1.02,r))
        c=mix(c,mix([245,101,0],[255,239,46],fade(.61,-.4,v+.5*u)),glow)
        c=mix(c,[255,255,234],glint)
        roughness-=.46*opening
        emission=[.47*glow+glint,.207*glow+glint,.014*glow+.76*glint]
        light+=.13*opening
      }
      const color=c.map(value=>max(0,min(1,value*(light+.72*brush)/255))**2.2)
      return {color,roughness,metallic,emission,normal:n}
    }
  }
  const colors={
    gold:[[181,75,18],[255,174,49]],amber:[[139,51,17],[246,139,29]],
    cream:[[173,104,59],[253,220,175]],fawn:[[128,64,36],[246,195,134]],
    rust:[[85,34,22],[185,71,31]],root:[[52,25,24],[115,43,24]],
    sable:[[42,23,23],[82,43,35]],iron:[[36,22,23],[85,50,44]],
    ear:[[54,26,23],[113,53,33]],brow:[[54,21,17],[104,37,19]]
  }
  return {id:'wildhowl',name:'Wildhowl',seed:147,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
