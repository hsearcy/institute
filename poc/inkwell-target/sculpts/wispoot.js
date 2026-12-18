const {fade,mix,strokes}=require('./starter-finish')
const {abs,min,max,sign,sin,cos,hypot,atan2,PI}=Math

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
  if(size<.98*points.length) throw new Error('Disconnected Wispoot part ('+(size/points.length).toFixed(3)+')')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const {V}=K, resolution=.0155
  const bounds={min:[-.62,-.05,-.48],max:[.62,1.38,.46]}
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.47,0])
    joint('head',[0,.73,.03],.16)
    joint('wingL',[.245,.555,-.01],.11)
    joint('wingR',[-.245,.555,-.01],.11)
    joint('tail',[0,.28,-.20],.10)
    joint('legL',[.125,.205,.02],.085)
    joint('legR',[-.125,.205,.02],.085)

    const coat={r:[1,2,3,4]}
    const ball=(tag,tone,p,r,grp)=>Object.assign(S.ball(p,r,coat,{tag,res:.02,...grp}),{tone})
    const sweep=(tag,tone,path,r,end,grp)=>Object.assign(S.tube(path,r,end,coat,{tag,res:.018,...grp}),{tone})

    function vane(tag,tone,rows,across=[1,0,0],kind='leaf') {
      const start=rows[0].slice(0,3), tip=rows.at(-1).slice(0,3)
      const axis=V.norm(V.sub(tip,start)), normal=V.norm(V.cross(axis,across)), side=V.cross(normal,axis)
      const mid=V.lerp(start,tip,.5)
      const radius=max(...rows.map(r=>V.dist(r,mid)+max(r[3],r[4])))+.02
      const solid=ball(tag,tone,mid,radius)
      const stations=rows.map(r=>V.dot(V.sub(r,start),axis)), length=stations.at(-1)
      if(stations.some((v,i)=>i && v<=stations[i-1])) throw new Error('Reversed '+kind+' station')
      solid.kind=kind
      solid.axis=axis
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
        const fold=kind==='leaf'?.48:.55
        return max(cap,abs(u)+.35*w/h*abs(v)-w,abs(v)+fold*h/w*abs(u)-h)
      }
      return solid
    }

    const bodyGrp=S.grp(.032), headGrp=S.grp(.03), scarfGrp=S.grp(.022)

    // Plump hollow-wood owlet torso & rounded redwood head
    ball('body','bark',[0,.465,-.012],[.272,.268,.245],bodyGrp)
    ball('body','bark',[0,.345,-.015],[.228,.165,.208],bodyGrp)
    ball('body','bark',[0,.625,.008],[.235,.135,.215],bodyGrp)
    ball('head','bark',[0,.868,.018],[.315,.268,.275],headGrp)
    // Subtle carved brow crest / crown dome
    ball('head','bark',[0,1.01,.005],[.245,.11,.225],headGrp)

    // Back-of-head & back torso carved wood chevron plates
    for(let i=0;i<3;i++) {
      const y=.79+.095*i, z=-.235+.012*i
      vane('head','bark',[[0,y+.12,z+.05,.12,.035],[0,y+.05,z-.01,.115,.038],[0,y-.03,z-.022,.015,.014]],[1,0,0],'scale')
    }
    for(let i=0;i<2;i++) {
      const y=.28+.09*i, z=-.225+.01*i
      vane('body','bark',[[0,y+.12,z+.05,.105,.034],[0,y+.05,z-.01,.095,.034],[0,y-.02,z-.018,.014,.012]],[1,0,0],'scale')
    }

    // Center carved heart-shaped wooden facial disc + glowing cyan chest knot
    ball('head','disc',[0,.838,.212],[.15,.142,.075],headGrp)
    // Lower heart-tip of facial disc below beak
    vane('head','disc',[[0,.84,.245,.085,.038],[0,.76,.268,.065,.034],[0,.705,.252,.015,.014]],[1,0,0],'crest')
    // Carved dark wooden owl beak
    vane('head','beak',[[0,.852,.286,.030,.024],[0,.802,.332,.034,.032],[0,.745,.324,.011,.011]],[1,0,0],'beak')
    // Forehead center V-dip over the facial disc
    vane('head','bark',[[0,1.03,.185,.09,.042],[0,.955,.252,.064,.040],[0,.882,.286,.014,.014]],[1,0,0],'crest')

    // Glowing cyan-teal belly knot: carved dark bark rim recessed cleanly into chest + luminous swirl core
    ball('body','knotRim',[0,.472,.218],[.082,.092,.042])
    ball('body','core',[0,.472,.236],[.054,.062,.028])

    // Sleek snug dark indigo cloth collar/scarf around neck (dips into V in front, drapes cleanly in back)
    const scarf=ball('body','scarf',[0,.638,0],.32,scarfGrp)
    scarf.sd=(x,y,z)=>{
      const dip=-.052*fade(.06,.24,z)+.018*fade(-.06,-.24,z)
      const v=y-(.652+dip)
      const rx=.248+.022*fade(-.05,-.24,z), rz=.226+.018*fade(-.05,-.24,z)
      const r=hypot(x/rx,z/rz)-1
      return hypot(r*.24,v*1.28)-.036-.005*cos(68*v+1.2)
    }

    // Broad layered emerald & indigo capelet leaves down the back
    vane('body','leafGreen',[[0,.615,-.215,.088,.032],[0,.465,-.275,.102,.032],[0,.315,-.262,.016,.012]],[1,0,0],'leaf')
    vane('body','bark',[[0,.355,.208,.078,.035],[0,.265,.205,.072,.032],[0,.19,.165,.014,.012]],[1,0,0],'scale')

    // Tail feathers (pointed carved wood tail projecting back-down)
    vane('tail','bark',[[0,.29,-.175,.078,.036],[0,.22,-.315,.072,.034],[0,.145,-.405,.012,.012]],[1,0,0],'feather')

    // Symmetric features (left & right)
    for(const s of [1,-1]) {
      const p=(x,y,z)=>[s*x,y,z]
      const wing=s>0?'wingL':'wingR', leg=s>0?'legL':'legR'
      const plume=(tag,tone,rows,across=[1,0,0],kind='leaf')=>vane(tag,tone,
        rows.map(([x,...rest])=>[s*x,...rest]),p(...across),kind)

      // Heart-shaped facial disc lobes + sleek carved wooden rim + deep dark eye socket + luminous amber eye
      ball('head','disc',p(.116,.858,.195),[.142,.146,.072],headGrp)
      const rimPts=Array.from({length:17},(_,i)=>{
        const a=-2.35+i*4.7/16
        return p(.116+.118*cos(a),.86+.126*sin(a),.242-.022*cos(a))
      })
      sweep('head','discRim',rimPts,.020,.020,headGrp)
      // Deep dark wooden orbital cutout framing each glowing amber eye
      ball('head','socket',p(.114,.855,.248),[.088,.094,.036])
      ball('head','eye',p(.114,.855,.262),[.054,.064,.028])

      // Side-of-head carved redwood cheek tufts (giving fluffy carved wood owl silhouette)
      plume('head','bark',[[.24,.95,.07,.045,.042],[.31,.88,.02,.058,.044],[.34,.79,-.04,.016,.014]],[0,0,1],'scale')
      plume('head','bark',[[.23,.86,.09,.044,.04],[.30,.79,.04,.054,.04],[.315,.71,-.02,.016,.014]],[0,0,1],'scale')
      plume('head','bark',[[.20,.98,-.08,.05,.04],[.28,.90,-.14,.058,.042],[.295,.80,-.17,.016,.014]],[.4,0,1],'scale')

      // Tiny forked twig ear-sprouts / antlers with moss base & tiny emerald leaves
      ball('head','moss',p(.155,1.035,.045),[.045,.036,.042])
      // Main antler stem
      sweep('head','twig',[p(.155,1.03,.042),p(.215,1.145,.018),p(.268,1.265,-.018)],.032,.015)
      // Inner short fork
      sweep('head','twig',[p(.205,1.12,.024),p(.172,1.205,.028),p(.155,1.265,.02)],.021,.011)
      // Outer tiny side twig
      sweep('head','twig',[p(.238,1.195,.002),p(.305,1.215,-.018),p(.342,1.23,-.028)],.017,.010)
      // Small emerald leaves sprouting off the twig forks
      plume('head','leafGreen',[[.248,1.215,-.006,.016,.012],[.315,1.258,-.018,.038,.014],[.368,1.288,-.025,.009,.008]],[0,0,1],'leaf')
      plume('head','leafGreen',[[.168,1.165,.032,.014,.011],[.118,1.215,.048,.032,.013],[.088,1.245,.058,.009,.008]],[0,0,1],'leaf')
      plume('head','leafGreen',[[.20,1.09,.036,.014,.011],[.272,1.105,.052,.034,.013],[.32,1.115,.06,.009,.008]],[0,0,1],'leaf')

      // Layered Indigo + Emerald Leaf Capelet ringing the shoulders & back (broad overlapping leaves)
      const indigoAngles=[.36,.74,1.14,1.56,2.04,2.54]
      for(let i=0;i<indigoAngles.length;i++) {
        const a=indigoAngles[i]
        const sx=sin(a), cz=cos(a)
        const r0=.215, r1=.345+(i>=2?.035:.01)
        const y0=.625-.02*cz, y1=.515-.035*(1-abs(cz))
        plume('body','leafIndigo',[
          [sx*r0,y0,cz*r0,.048,.022],
          [sx*(r0+r1)*.52,(y0+y1)*.52,cz*(r0+r1)*.52,.068,.022],
          [sx*r1,y1,cz*r1,.011,.010]
        ],[-cz,0,sx],'leaf')
      }
      const greenAngles=[.52,.94,1.38,1.82,2.28,2.74]
      for(let i=0;i<greenAngles.length;i++) {
        const a=greenAngles[i]
        const sx=sin(a), cz=cos(a)
        const r0=.205, r1=.335+(i>=3?.025:.015)
        const y0=.585-.018*cz, y1=.435-(i>=4?.065:.015)
        plume('body','leafGreen',[
          [sx*r0,y0,cz*r0,.052,.022],
          [sx*(r0+r1)*.52,(y0+y1)*.52,cz*(r0+r1)*.52,.074,.022],
          [sx*r1,y1,cz*r1,.011,.010]
        ],[-cz,0,sx],'leaf')
      }

      // Plump curved stubby wooden wings with glowing cyan-teal feather tips
      ball(wing,'bark',p(.268,.505,-.012),[.088,.102,.115])
      for(let i=0;i<4;i++) {
        const z=.075-i*.058
        const out=.325+i*.028
        const drop=.275+i*.016
        plume(wing,'bark',[
          [.26,.54,z,.046,.034],
          [.318+i*.018,.435,z-.018,.056,.036],
          [out,.345+i*.012,z-.045,.046,.028],
          [out+.025,drop,z-.068,.015,.012]
        ],[.35,0,-1],'feather')
        plume(wing,'wingTip',[
          [out-.01,.345+i*.012,z-.044,.036,.022],
          [out+.032,drop+.008,z-.065,.042,.022],
          [out+.065,drop-.078,z-.088,.010,.010]
        ],[.35,0,-1],'feather')
      }

      // Side tail feathers
      plume('tail','bark',[
        [.05,.295,-.17,.052,.032],
        [.105,.23,-.29,.055,.030],
        [.15,.165,-.365,.011,.011]
      ],[1,0,.4],'feather')

      // Small carved bark legs + 3 splayed front talons + 1 rear talon
      ball(leg,'bark',p(.125,.205,.012),[.068,.078,.072])
      sweep(leg,'talon',[p(.125,.18,.012),p(.125,.085,.022),p(.128,.042,.055)],.036,.032)
      ball(leg,'talon',p(.128,.038,.055),[.044,.032,.044])
      for(const i of [-1,0,1]) {
        const tx=.128+i*.056, tz=.138-.022*abs(i)
        sweep(leg,'talon',[p(.128+i*.02,.038,.062),p(tx,.036,tz),p(tx+i*.018,.012,tz+.042)],.023,.011)
      }
      // Back hallux talon
      sweep(leg,'talon',[p(.128,.038,.042),p(.128,.032,-.025),p(.128,.012,-.058)],.021,.011)
    }

    const field=S.modelSource().field
    function sampleSurface([X,y,z],n) {
      const x=abs(X)
      const solid=field.renderSurface(X,y,z).body
      const {tone,kind}=solid
      const warp=B.n3(X*7,y*7,z*7)-.5
      const grain=B.n3(X*34,y*9,z*30)-.5
      let brush=strokes(B,x+.12*z+.02*warp,y,z)*.62
      let c=[122,60,36], roughness=.74, emission=[0,0,0]

      if(tone==='eye') {
        // Luminous glowing golden-amber owl eyes (bright pale-gold center -> rich amber rim)
        const dx=(x-.114)/.056, dy=(y-.855)/.065
        const r=hypot(dx,dy)
        const core=fade(.90,.08,r)
        const rim=fade(.64,1.02,r)
        c=mix([215,108,18],[255,238,142],core)
        c=mix(c,[84,34,14],rim*.78)
        const glint=fade(.30,.12,hypot(dx+.25,dy-.28))
        c=mix(c,[255,252,235],glint*.85)
        const glow=.72*core+.18
        return {
          color:c.map(v=>min(1,max(0,v/255))**2.2),
          normal:n,roughness:.18,metallic:0,
          emission:[1.08*glow,.68*glow,.14*glow]
        }
      }

      if(tone==='core') {
        // Glowing cyan-teal swirling belly spirit knot
        const dx=X/.054, dy=(y-.472)/.062
        const r=hypot(dx,dy), ang=atan2(dy,dx)
        const swirl=.5+.5*sin(ang*2+r*6.5)
        const bright=fade(1.02,.10,r)
        c=mix([16,128,124],[155,255,244],bright*.78+swirl*.22*bright)
        const glow=.88*bright+.22
        return {
          color:c.map(v=>min(1,max(0,v/255))**2.2),
          normal:n,roughness:.22,metallic:0,
          emission:[.14*glow,.96*glow,.90*glow]
        }
      }

      switch(tone) {
        case 'bark': {
          // Carved redwood bark feathers with vertical wood-grain streaks and staggered V-chevron feather arcs!
          const woodGrain=.5+.5*sin(54*x+12*warp+18*z)
          c=mix([82,38,24],[158,82,46],fade(-.5,.75,n[1]+.24*woodGrain+.22*grain))
          // Vertical carved wood-feather seams & staggered arched feather tips (no horizontal rings!)
          let arcMask=0
          for(let i=0;i<5;i++) {
            const pitch=.115
            const dx=x-(i%2)*pitch*.5+.008*warp
            const t=(dx/pitch-Math.round(dx/pitch))*2
            const baseY=.22+i*.155+.055*abs(t)
            const seam=fade(.016,.003,abs(y-baseY))*fade(1,.25,abs(t))
            arcMask=max(arcMask,seam)
          }
          const vertGroove=fade(.16,.02,abs(sin(38*x+8*warp+24*z)))*.28
          c=mix(c,[46,20,14],max(arcMask*.48,vertGroove))
          // Subtle cyan bounce light around the belly knot
          const glowD=hypot(X,y-.472,z-.236)
          const bounce=fade(.16,.065,glowD)*fade(.1,.21,z)
          c=mix(c,[52,212,198],bounce*.48)
          emission=[.04*bounce,.24*bounce,.22*bounce]
          roughness=.78
          break
        }
        case 'knotRim': {
          c=mix([42,20,14],[84,44,28],.45+.4*n[1]+.2*grain)
          const glowD=hypot(X,y-.472,z-.236)
          const inner=fade(.085,.052,glowD)
          c=mix(c,[38,205,192],inner*.68)
          emission=[.05*inner,.36*inner,.34*inner]
          roughness=.68
          break
        }
        case 'disc':
        case 'discRim': {
          // Pale carved tan/birch wooden facial disc with radial wood grain
          const ang=atan2(y-.858,x-.116)
          const radGrain=.5+.5*cos(ang*18+4*warp)
          c=mix([166,128,88],[232,204,158],fade(-.45,.75,n[1]+.22*radGrain+.15*grain))
          if(tone==='discRim') c=mix(c,[114,76,46],.42*fade(.25,-.45,n[2]))
          // Dark recessed shadow border right around eye sockets
          const eyeD=hypot((x-.114)/.095,(y-.855)/.102)
          c=mix(c,[46,24,18],fade(1.18,.88,eyeD)*.65)
          roughness=.66
          break
        }
        case 'socket': {
          c=[24,12,12]
          roughness=.88
          break
        }
        case 'beak': {
          c=mix([58,34,26],[112,74,50],fade(-.5,.7,n[1]+.25*n[2]))
          roughness=.42
          break
        }
        case 'twig': {
          c=mix([64,34,22],[124,72,44],fade(-.5,.75,n[1]+.25*grain))
          roughness=.8
          break
        }
        case 'moss': {
          c=mix([52,92,42],[118,162,68],.5+.4*n[1]+.2*grain)
          roughness=.85
          break
        }
        case 'scarf': {
          // Muted deep twilight-indigo woven cloth scarf
          const fold=.5+.5*cos(55*y+8*warp)
          c=mix([36,44,68],[74,88,124],.45+.35*n[1]+.2*fold)
          roughness=.84
          break
        }
        case 'leafIndigo': {
          const info=solid.sd(X,y,z,true)
          const midrib=fade(.01,.001,abs(info.u))
          c=mix([34,52,74],[72,102,130],fade(-.2,1,info.t+.2*n[1]))
          c=mix(c,[104,142,158],midrib*.45)
          roughness=.62
          break
        }
        case 'leafGreen': {
          const info=solid.sd(X,y,z,true)
          const midrib=fade(.01,.001,abs(info.u))
          c=mix([52,96,46],[134,186,78],fade(-.15,1,info.t+.25*n[1]))
          c=mix(c,[172,216,112],midrib*.55)
          roughness=.58
          break
        }
        case 'wingTip': {
          // Spectral glowing cyan-teal wing feather tips
          const info=solid.sd(X,y,z,true)
          const t=fade(.05,.95,info.t)
          c=mix([98,82,78],[72,238,224],t)
          c=mix(c,[188,255,248],fade(.55,1,t)*.7)
          const glow=.52*t+.08
          emission=[.10*glow,.68*glow,.65*glow]
          roughness=.42
          break
        }
        case 'talon': {
          c=mix([48,28,22],[98,62,42],fade(-.4,.75,n[1]+.2*grain))
          // Dark claws toward the ground/tips
          c=mix(c,[34,22,22],fade(.032,.01,y)*.65)
          roughness=.55
          break
        }
      }

      // Soft contact & crevice ambient occlusion
      const d=field.sdf(X,y,z)
      const occ=r=>fade(.92,.06,(field.sdf(X+r*n[0],y+r*n[1],z+r*n[2])-d)/r)
      const ao=(1-.22*occ(.026)-.18*occ(.072))*(.82+.18*fade(0,.04,y))
      const val=(.84+.1*n[1]+brush)*ao
      return {
        color:c.map(v=>min(1,max(0,v*val/255))**2.2),
        normal:n,roughness,metallic:0,emission
      }
    }

    let mesh
    if(options) {
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        // Subtle clean separation gap between wing underside and torso for flapping
        const gap=.012-hypot(abs(x)-.245,max(0,y-.46,.22-y))
        const d=max(field.sdf(x,y,z),gap)
        return d<0?min(d,-.0002):max(d,.0002)
      },{bounds,resolution,method:'tetrahedra',maxCells:900000}))
      const reduced=K.procedural.geometry.simplifyQEM({points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??9000,minNormal:.18,maxPairs:6200000})
      if(reduced.status!=='ok') throw new Error('Wispoot simplification failed '+reduced.status)
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Wispoot',bounds,resolution,topology,fur:false})
      mesh.partTags=mesh.points.map(([x,y],i)=>{
        const tag=mesh.partTags[i]
        if(y>.52 || y<.18) return tag
        if(abs(x)>.248) return x>0?'wingL':'wingR'
        return tag.startsWith('wing')?'body':tag
      })
      mesh.sampleSurface=sampleSurface
      const neighbors=mesh.points.map(()=>new Set())
      for(const f of mesh.faces) for(const i of f) for(const j of f) if(i!==j) neighbors[i].add(j)
      mesh.points=mesh.points.map((p,i)=>{
        const avg=[0,0,0]
        for(const j of neighbors[i]) for(let k=0;k<3;k++) avg[k]+=mesh.points[j][k]/neighbors[i].size
        return V.lerp(p,avg,.18)
      })
      mesh.points=mesh.points.map(([x,y,z])=>[x,max(0,y-.006*fade(.03,.006,y)),z])
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.62,0],dist:3.0,pitch:.12,yaw:.35}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3
      pup.pose.head={rot:[2*sin(a),6*sin(a),4*cos(a)]}
      pup.pose.wingL={rot:[0,0,5+7*sin(a*2)]}
      pup.pose.wingR={rot:[0,0,-5-7*sin(a*2)]}
      pup.pose.tail={rot:[5*cos(a),0,0]}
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
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(model.joints.length!==7 || skin.some(row=>!row.length ||
      row.some(([i,w])=>i<0 || i>=7 || !Number.isFinite(w) || w<0) ||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Incomplete Wispoot skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'wispoot',name:'Wispoot',seed:73,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
