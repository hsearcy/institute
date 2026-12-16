const {fade,mix,strokes}=require('./starter-finish')
const {abs,min,max,hypot,sin,cos,PI,sign}=Math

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
  if(size<.99*points.length) throw new Error('Disconnected Thornkin part')
  const hull=[],ids=points.map((p,i)=>root(i)===main?hull.push(p)-1:-1)
  const triangles=faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i]))
  if(hull.length-triangles.length/2!==2) throw new Error('Hole in Thornkin surface')
  return {points:hull,faces:triangles,closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const {V}=K, resolution=.022
  const bounds={min:[-.528,-.066,-.594],max:[.528,1.76,.352]}
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const coat={r:[1,2,3,4]}, parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.784,0])
    joint('head',[0,1.211,.04],.075)
    joint('cloak',[0,1.133,-.085],.124)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.144,1.086,0],.093)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.081,.746,-.018],.092)

    // Sweep an octagonal section between two points. Rows give the distance
    // fraction, half widths and optional offsets across and above the spine.
    // The same frame carries the grain and veins around each carved piece.
    function carve(tag,kind,start,end,rows,{normal=[0,0,1],bend=0,arch=0,tip=false,leaf=false}={}) {
      const length=V.len(V.sub(end,start)), axis=V.norm(V.sub(end,start))
      const across=V.norm(V.cross(axis,normal)), out=V.cross(across,axis)
      const center=mix(start,end,.5)
      const reach=max(...rows.map(([,w,h,u=0,v=0])=>hypot(w+abs(u),h+abs(v))))
      const br=hypot(length/2,reach+hypot(bend,arch))
      function profile(t) {
        const a=max(0,min(1,t)), bow=4*a*(1-a)
        let j=1
        while(j<rows.length-1 && a>rows[j][0]) j++
        const p=rows[j-1],q=rows[j],f=(a-p[0])/(q[0]-p[0])
        const lerp=i=>(1-f)*(p[i]||0)+f*(q[i]||0)
        return {w:lerp(1),h:lerp(2),u:lerp(3)+bend*bow,v:lerp(4)+arch*bow}
      }
      function section(d,x,z,paint=false) {
        const t=d/length+.5, cap=abs(d)-length/2
        if(!paint && cap>.032) return cap
        const {w,h,u,v}=profile(t)
        const dx=x-u,dz=z-v, a=abs(dx)/w,b=abs(dz)/h
        if(paint) return {t,dx,dz,w,h,length}
        const rim=leaf?max(a,b+.57*a):max(a+.32*b,b+.36*a,.77*(a+b))
        return max(cap,(rim-1)*min(w,h))
      }
      function sample(res,emit) {
        const steps=Math.ceil(length/res)
        for(let i=0;i<=steps;i++) {
          const t=i/steps,{w,h,u,v}=profile(t),count=Math.ceil(2*PI*max(w,h)/res)
          for(let j=0;j<count;j++) {
            const a=2*PI*j/count
            emit((t-.5)*length,u+w*cos(a),v+h*sin(a))
          }
        }
      }
      const solid=S.solid(center,br,section,sample,coat,{tag,k:.012,res:resolution,ax:[axis,across,out]})
      solid.coords=p=>section(...solid.sourceLocal(p),true)
      Object.assign(solid,{kind,leaf,tip,across,out,axis})
    }
    function leaf(tag,kind,a,b,w,arch=0,bend=0,normal=[0,0,1]) {
      const h=kind==='bud'?.025:.029
      carve(tag,kind,a,b,[[0,.026,.023],[.37,w,h],[.64,w*.83,h*.95],[1,.019,.019]],
        {normal,arch,bend,tip:true,leaf:true})
    }
    function spike(tag,kind,a,b,r,h=r,normal=[0,0,1]) {
      carve(tag,kind,a,b,[[0,r*.78,h*.78],[.32,r,h],[1,.016,.017]],{tip:true,normal})
    }

    // The heartwood forms a continuous neck, waist and pelvis.
    carve('body','bark',[0,.64,0],[0,1.305,0],[[0,.05,.052,0,-.036],[.15,.115,.089,0,-.023],
      [.34,.061,.056],[.68,.103,.083],[.8,.052,.055,0,.012],[1,.049,.052,0,.051]])
    spike('body','root',[0,.803,.027],[0,.505,.032],.069,.074)
    spike('body','oak',[0,.912,.014],[0,.754,.079],.084,.055)
    carve('body','chest',[0,.814,0],[0,1.135,0],[[0,.016,.025,0,.084],[.32,.078,.077,0,.028],
      [.62,.124,.104,0,.028],[.84,.133,.095,0,.018],[1,.084,.067]])
    carve('head','mask',[0,1.209,0],[0,1.475,0],[[0,.016,.019,0,.177],[.25,.066,.09,0,.092],
      [.48,.098,.115,0,.053],[.69,.073,.097,0,.029],[1,.016,.023,0,-.012]])
    spike('head','honey',[0,1.331,.125],[0,1.482,.027],.043,.055)

    // Long underside of the mantle, then successively shorter overlapping leaves.
    leaf('cloak','cape',[0,1.141,-.073],[.025,.502,-.313],.097,.135,.023,[0,0,-1])
    for(const s of [-1,1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side
      const p=(x,y,z)=>[s*x,y,z]
      leaf('cloak','cape',p(.04,1.13,-.081),p(.134,.67+s*.049,-.416),.081,.128,s*.008,[s*.36,0,-1])
      leaf('cloak','cape',p(.066,1.139,-.083),p(.278,.885+s*.06,-.452),.089,.11,-s*.011,[s*.51,.52,-1])
      leaf('cloak','cape',p(.044,1.165,-.069),p(.304,1.016+s*.037,-.324),.071,.091,s*.012,[s*.32,.9,-.4])
      leaf('cloak','cape',p(-.038,1.154,-.088),p(.061,.857-s*.082,-.481),.084,.112,-s*.034,[s*.2,0,-1])
      leaf('cloak','collar',p(.121,1.156,-.041),p(-.203,1.172+s*.023,-.162),.056,.039,s*.034,[0,.68,-1])
      // A thick inner fold joins the two leaf layers over the shoulder.
      carve('body','collar',p(.027,1.148,.001),p(.189,1.098,.002),
        [[0,.048,.092],[.59,.051,.087],[1,.033,.057]],{normal:[0,0,1],leaf:true})
      // Collar leaves wrap from the nape to the clasp.
      leaf('body','collar',p(.012,1.146,-.078),p(.237,1.081,.022),.079,.046,0,[0,1,.38])
      leaf('body','collar',p(.073,1.147,.052),p(.219,1.044,.085),.055,.019,0,[0,.63,1])
      spike('head','oak',p(.056,1.266,.072),p(.145,1.333,.014),.032)
      spike('head','honey',p(.043,1.332,.092),p(.079,1.435,.048),.031)

      // Crooked antler beams with four leaf-bearing forks on each side.
      function branch(a,b,r,h) {
        carve('head','bark',a,b,[[0,r,r],[1,h,h]])
      }
      const base=p(.048,1.338,.056), fork=p(.136,1.406,.003)
      const elbow=p(.211,1.443,-.102), high=p(.226,1.523,-.129)
      branch(base,fork,.037,.029)
      branch(p(.121,1.396,.014),p(.227,1.444,-.109),.031,.023)
      branch(p(.209,1.426,-.091),p(.23,1.539,-.134),.027,.021)
      const sprout=p(.169,1.583,-.211)
      branch(high,sprout,.023,.019)
      branch(fork,p(.122,1.481,.021),.024,.02)
      branch(elbow,p(.282,1.428,-.17),.022,.018)
      leaf('head','bud',p(.181,1.569,-.191),p(.173,1.675,-.273),.035,.008)
      leaf('head','bud',p(.216,1.511,-.121),p(.311,1.621,-.145),.041,.009)
      leaf('head','bud',p(.267,1.43,-.156),p(.344,1.474,-.249),.031)
      leaf('head','bud',p(.122,1.464,.017),p(.095,1.535,.049),.028)

      // The wrist is forward of the elbow. The long blade curves past the fingers.
      carve(arm,'oak',p(.134,1.103,.004),p(.299,.842,-.001),
        [[0,.054,.064],[.27,.059,.058],[.62,.037,.044],[1,.032,.038]])
      carve(arm,'root',p(.286,.871,-.006),p(.366,.637,.104),
        [[0,.044,.052],[.27,.063,.078],[.73,.055,.068],[1,.031,.039]])
      spike(arm,'root',p(.321,.758,.053),p(.35,.96,-.049),.055,.057)
      spike(arm,'root',p(.326,.762,.099),p(.249,.871,.079),.039)
      spike(arm,'root',p(.354,.706,.041),p(.418,.812,-.03),.039)
      spike(arm,'root',p(.384,.638,.097),p(.448,.683,.055),.034)
      leaf(arm,'blade',p(.336,.796,.095),p(.441,.453,.202),.056,.026,-s*.04,[s*.52,0,1])
      carve(arm,'bark',p(.365,.669,.098),p(.368,.55,.138),[[0,.037,.038],[.58,.045,.053],[1,.031,.043]])
      spike(arm,'root',p(.352,.624,.136),p(.296,.539,.209),.026)
      spike(arm,'bark',p(.38,.565,.124),p(.331,.503,.17),.031)
      spike(arm,'root',p(.373,.572,.104),p(.352,.502,.081),.023)

      carve(leg,'oak',p(.074,.764,-.029),p(.166,.468,.058),
        [[0,.059,.069],[.34,.069,.088],[.68,.057,.074],[1,.039,.051]])
      leaf(leg,'spur',p(.069,.817,.038),p(.174,.646,.043),.038,.019,s*.006,[s*.56,0,1])
      carve(leg,'bark',p(.157,.509,.059),p(.234,.106,-.022),
        [[0,.037,.044],[.29,.058,.072,0,-.031],[.73,.034,.041,0,-.04],[1,.05,.063]])
      spike(leg,'oak',p(.208,.277,.027),p(.087,.455,.086),.056,.064)
      leaf(leg,'spur',p(.213,.263,-.023),p(.222,.509,.007),.04,.032,s*.015,[s*.58,0,1])
      leaf(leg,'spur',p(.211,.221,-.041),p(.269,.39,-.098),.035,0,0,[s*.68,0,1])
      spike(leg,'root',p(.243,.137,-.011),p(.174,.226,.042),.058,.073)
      carve(leg,'root',p(.238,-.009,-.007),p(.232,.156,-.022),
        [[0,.067,.08],[.4,.066,.073],[1,.044,.058]])
      for(const i of [-1,0,1]) {
        const toe=p(.276+.097*i,.008,.224-.083*abs(i)-.015*i)
        carve(leg,'root',p(.235+.033*i,.052,-.004),toe,
          [[0,.04,.061],[.52,.04,.054],[1,.022,.028]],{normal:[0,1,0],tip:true})
      }
    }
    leaf('body','collar',[-.155,1.193,.014],[.111,1.155,.105],.054,.046,.029,[0,.45,1])
    leaf('body','collar',[.104,1.156,.086],[-.172,1.133,.077],.048,.06,-.035,[0,.23,1])
    leaf('body','collar',[.066,1.144,.082],[.236,1.21,-.066],.047,.026,0,[0,1,.4])
    carve('body','amber',[.084,1.103,.144],[.099,1.186,.121],
      [[0,.012,.016],[.48,.038,.032],[1,.011,.013]])

    const field=S.modelSource().field
    const oak=[[86,42,19],[193,127,60]], honey=[[103,51,22],[213,141,63]]
    const wood={root:[[35,24,22],[92,63,47]],bark:[[46,27,19],[111,69,40]],
      chest:oak,oak,honey,mask:honey,amber:[[169,78,10],[255,204,51]]}
    const greens={
      cape:[[9,43,27],[125,163,39]],collar:[[8,41,25],[73,114,34]],
      spur:[[29,62,21],[136,163,43]],blade:[[45,74,21],[185,204,55]],
      bud:[[21,75,25],[140,190,28]]
    }
    // A spiral cut into the breastplate ends in a long tapered stem.
    function rune(X,y) {
      const dy=y-1.011,r=hypot(X,dy),theta=Math.atan2(dy,X)
      let d=1
      for(let turn=-1;turn<=2;turn++) {
        const a=theta+turn*2*PI
        if(a>=-PI/2 && a<6.8) d=min(d,abs(r-(.055-.0059*(a+PI/2))))
      }
      if(dy<-.045) {
        const t=max(0,(-dy-.054)/.066)
        d=min(d,abs(X+.014*sin(PI*t))+.016*t*t)
      }
      return d
    }
    function sampleSurface(p,n) {
      const [X,y,z]=p,x=abs(X),solid=field.renderSurface(...p).body
      const {kind,leaf}=solid,{t,dx,dz,w,length}=solid.coords(p)
      const warp=B.n3(8*X,y*7,z*9)-.5
      const u=dx/w, side=sign(X)*n[0], up=n[1]
      const flow=dx+.31*dz+.013*warp+.005*sin(23*t*length+17*dz)
      const brush=strokes(B,flow*1.8,t*length*1.7,dz*1.5)+.085*warp
      const grain=cos(243*flow+2*sin(flow*79)+4*warp)
      let c,light=.93+.083*up+.78*brush,roughness=.64,emission=[0,0,0]
      if(leaf) {
        const [base,tip]=greens[kind], mid=abs(dx)
        const edge=w-mid, pitch=kind==='cape'?.096:.067
        const vein=t*length-1.23*mid-.08*dx
        const seam=abs(vein-pitch*Math.round(vein/pitch))
        const stem=fade(.006,.001,mid), bevel=fade(.01,.001,edge)
        const veinlets=fade(.005,.0005,seam)*fade(.008,.02,mid)*fade(.89,.65,t)
        const fold=.107*sign(u)+.044*up+.09*warp
        c=mix(base,tip,fade(.08,1,t+fold))
        c=mix(c,[194,213,102],.47*max(.77*bevel,stem,.52*veinlets))
        light=.88+.52*brush+.04*up-.16*fade(.008,.001,edge)
        if(kind==='cape') light*=.68+.35*fade(.24,.81,t)
        if(kind==='blade') light+=.16*fade(-.42,.86,-u*sign(X))
        roughness=.45
      } else {
        const [shadow,sun]=wood[kind]
        const bevel=fade(.012,.001,abs(dx)), edge=fade(.73,.99,abs(u))
        const plane=.58+.19*sign(u)*sign(X)+.22*up+.08*side+.21*warp
        c=mix(shadow,sun,fade(-.19,1.17,plane+.093*grain))
        c=mix(c,[255,210,134],.22*bevel+.12*edge)
        light+=.036*grain-.11*fade(.79,1,grain)
        if(kind==='oak'||kind==='root') {
          const long=length>.2
          const ring=(long ? .83-t : t-.24)-.24*abs(u)
          light*=.62+.38*fade(-.062,.008,ring)
          c=mix(c,sun,.63*fade(.034,0,abs(ring-.036)))
          if(long) light+=.15*fade(.011,0,abs(abs(dx)-.48*w))
        }
        if(kind==='root' && y<.119) {
          light*=.7+.3*fade(0,.077,y)
          light*=1-.32*fade(.52,.97,abs(u))
        }
        if(kind==='chest'||kind==='mask') {
          const cut=kind==='mask'?y-1.319-1.24*x:y-.863-1.03*x
          const ridge=fade(.006,0,abs(cut-.011))
          light*=.7+.28*fade(-.004,.009,cut)+.18*ridge-.21*fade(.007,0,abs(cut))
          if(kind==='chest') light*=1-.41*fade(1.043,1.126,y)
        }
        if(kind==='amber') {
          const rim=abs(u)+1.7*abs(t-.5)
          c=mix(c,[255,232,122],max(bevel,fade(.65,.89,rim)))
          light*=.69+.32*fade(.58,.73,rim)
          roughness=.24
          emission=[.12,.046,.003]
        }
        if(kind==='chest' && z>.052) {
          const d=rune(X,y)
          const glow=fade(.027,.009,d), line=fade(.013,.007,d)
          c=mix(c,[24,98,34],.9*fade(.027,.013,d))
          c=mix(c,[96,255,62],line)
          c=mix(c,[203,255,139],fade(.008,.002,d))
          emission=[.067*line,.27*line+.06*glow,.025*line]
          light+=(1-light)*line
        }
        if(solid.tag==='head' && z>.06 && y<1.403) {
          const a=(x-.052)-.31*(z-.141), b=y-1.298-.77*a
          const eye=abs(b)/.017+(abs(a)/.032)**1.55
          const socket=fade(2.2,1.36,eye)
          const brow=fade(.009,0,abs(b-.037))*fade(.065,.032,abs(a))
          c=mix(c,[255,213,111],brow)
          c=mix(c,[30,22,14],socket)
          const iris=fade(1.2,.74,eye), shine=fade(.8,.28,eye)
          c=mix(c,[45,255,69],iris)
          c=mix(c,[207,255,165],shine)
          emission=[.052*shine,.285*iris,.06*iris]
          roughness-=.31*iris
        }
      }
      return {color:c.map(v=>max(0,min(1,v*light/255))**2.2),normal:n,roughness,metallic:0,emission}
    }

    let mesh
    if(options) {
      const fieldAt=solidField(field.sdf,bounds,resolution)
      const topology=connectedSurface(K.model.fromSdf(fieldAt,{bounds,resolution,method:'tetrahedra'}))
      mesh=K.model.fromSculpt(S,{name:'Thornkin',bounds,resolution,topology,fur:false,
        simplifyTopology:true,targetTriangles:options.targetTriangles??14500})
      mesh.sampleSurface=sampleSurface
      // Keep full thickness through the grid, then draw the last section
      // of each leaf and thorn into a point after simplification.
      const neighbors=mesh.points.map(()=>new Set())
      for(const f of mesh.faces) for(const i of f) for(const j of f) if(i!==j) neighbors[i].add(j)
      for(let pass=0;pass<2;pass++) mesh.points=mesh.points.map((p,i)=>{
        const mean=[0,0,0]
        for(const j of neighbors[i]) for(let k=0;k<3;k++) mean[k]+=mesh.points[j][k]/neighbors[i].size
        return mix(p,mean,.36)
      })
      mesh.points=mesh.points.map(p=>{
        const solid=field.renderSurface(...p).body
        if(solid.kind==='mask') {
          const f=fade(1.263,1.213,p[1])
          p=[p[0]*(1-.93*f),p[1]-.006*f,p[2]+.01*f]
        }
        if(solid.tip) {
          const {t,dx,dz,length}=solid.coords(p)
          const taper=.965*fade(min(.84,1-.052/length),1,t)
          p=p.map((c,i)=>c+taper*(.011*solid.axis[i]-dx*solid.across[i]-dz*solid.out[i]))
        }
        p[1]=max(0,p[1]-.014*fade(.065,0,p[1]))
        return p
      })
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.84,0],dist:4,pitch:.1,yaw:.38}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=2*PI*t/3
      pup.pose.head={rot:[1.7*sin(a),4*sin(a),cos(a)]}
      pup.pose.cloak={rot:[3*sin(a)-1,3*cos(a),1.5*sin(2*a)]}
      for(const s of [1,-1]) pup.pose[s>0?'armL':'armR']={rot:[s*2*cos(a),0,s*2*sin(a)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Drop cell joints and remap every pose to the seven anchor indices.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      return {...joint,parent:joint.parent===null?null:anchors.indexOf(joint.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    for(const face of mesh.faces) {
      const owners=face.map(i=>mesh.partTags[i])
      if(owners.some(tag=>tag.startsWith('arm')) && owners.some(tag=>tag.startsWith('leg')))
        throw new Error('Thornkin gauntlet touches hip')
    }
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    model.meshes[0].weights=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(model.joints.length!==7 || model.meshes[0].weights.some(row=>
      !row.length || row.some(([i,w])=>i<0 || i>=7 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Thornkin skin')
    return model
  }
  return {id:'thornkin',name:'Thornkin',seed:97,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
