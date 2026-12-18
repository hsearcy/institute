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
  if(size<.98*points.length) throw new Error('Disconnected Hollowoot part ('+(size/points.length).toFixed(3)+')')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const {V}=K, resolution=.0185
  const bounds={min:[-.58,-.05,-.46],max:[.58,1.82,.38]}
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.88,0])
    joint('head',[0,1.22,.035],.11)
    joint('armL',[.21,1.11,-.01],.10)
    joint('armR',[-.21,1.11,-.01],.10)
    joint('tail',[0,.84,-.12],.14)
    joint('legL',[.115,.64,0],.095)
    joint('legR',[-.115,.64,0],.095)

    const coat={r:[1,2,3,4]}
    const ball=(tag,tone,p,r,grp)=>Object.assign(S.ball(p,r,coat,{tag,res:.022,...grp}),{tone})
    const sweep=(tag,tone,path,r,end,grp)=>Object.assign(S.tube(path,r,end,coat,{tag,res:.02,...grp}),{tone})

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
        const fold=kind==='leaf'?.45:.52
        return max(cap,abs(u)+.36*w/h*abs(v)-w,abs(v)+fold*h/w*abs(u)-h)
      }
      return solid
    }

    const bodyGrp=S.grp(.03), headGrp=S.grp(.025), scarfGrp=S.grp(.02)

    // Tall tapered carved cedar torso: heroic chest, narrow waist, armored pelvis
    ball('body','bark',[0,1.02,0],[.185,.175,.142],bodyGrp)
    ball('body','bark',[0,.84,-.01],[.135,.165,.122],bodyGrp)
    ball('body','bark',[0,.69,-.012],[.148,.115,.128],bodyGrp)
    // Carved bark V-breastplate & belt ridge
    vane('body','bark',[[0,1.12,.11,.135,.042],[0,.95,.14,.145,.048],[0,.74,.11,.085,.038],[0,.64,.10,.02,.02]],[1,0,0],'plate')

    // Glowing cyan-teal chest spirit core recessed cleanly in dark carved wood hollow
    ball('body','knotRim',[0,.99,.128],[.064,.082,.038])
    ball('body','core',[0,.99,.144],[.038,.052,.024])

    // Sleek sculpted dark indigo scarf/cowl hugging the neck & upper shoulders
    const cowl=ball('body','scarf',[0,1.185,0],.24,scarfGrp)
    cowl.sd=(x,y,z)=>{
      const dip=-.042*fade(.04,.16,z)+.028*fade(-.04,-.18,z)
      const v=y-(1.188+dip)
      const rx=.178+.024*fade(-.03,-.16,z), rz=.162+.026*fade(-.03,-.16,z)
      const r=hypot(x/rx,z/rz)-1
      return hypot(r*.18,v*1.25)-.032-.005*cos(60*v+1.0)
    }

    // Center front emerald loin leaf & lush wide ragged back leaf cloak
    vane('body','leafGreen',[[0,.69,.105,.068,.026],[0,.53,.132,.076,.028],[0,.36,.115,.014,.012]],[1,0,0],'leaf')

    // Lush wide multi-tier leaf cloak cascading down the entire back
    vane('body','leafGreen',[[0,1.16,-.13,.105,.032],[0,.95,-.205,.122,.034],[0,.74,-.215,.016,.014]],[1,0,0],'leaf')
    vane('tail','leafGreen',[[0,.92,-.15,.115,.032],[0,.64,-.235,.135,.034],[0,.38,-.25,.016,.014]],[1,0,0],'leaf')
    vane('tail','leafIndigo',[[0,.72,-.145,.125,.032],[0,.45,-.25,.145,.034],[0,.19,-.285,.018,.014]],[1,0,0],'leaf')

    // Tall owl-spirit head with fierce carved cedar brow & pale tan angular facial disc
    ball('head','bark',[0,1.345,.022],[.172,.162,.17],headGrp)
    ball('head','bark',[0,1.435,.01],[.135,.09,.145],headGrp)
    // Back of head carved wood chevron plates
    for(let i=0;i<2;i++) {
      const y=1.28+.085*i
      vane('head','bark',[[0,y+.10,-.11,.095,.032],[0,y+.03,-.165,.092,.032],[0,y-.04,-.17,.014,.012]],[1,0,0],'scale')
    }
    // Angular carved pale tan facial disc + sharp dark carved beak
    ball('head','disc',[0,1.325,.142],[.118,.11,.065],headGrp)
    vane('head','beak',[[0,1.335,.202,.024,.022],[0,1.285,.242,.028,.028],[0,1.225,.228,.01,.01]],[1,0,0],'beak')
    // Fierce V-shaped brow bridge overhanging the eyes
    vane('head','bark',[[0,1.475,.115,.068,.036],[0,1.395,.185,.052,.034],[0,1.335,.21,.014,.014]],[1,0,0],'crest')

    for(const s of [1,-1]) {
      const p=(x,y,z)=>[s*x,y,z]
      const arm=s>0?'armL':'armR', leg=s>0?'legL':'legR'
      const plume=(tag,tone,rows,across=[1,0,0],kind='leaf')=>vane(tag,tone,
        rows.map(([x,...rest])=>[s*x,...rest]),p(...across),kind)

      // Fierce angular facial disc cheeks + angled carved brow ridge + glowing amber eyes
      ball('head','disc',p(.072,1.33,.132),[.092,.095,.062],headGrp)
      sweep('head','discRim',[p(.018,1.35,.198),p(.082,1.392,.182),p(.148,1.43,.115)],.022,.018,headGrp)
      sweep('head','discRim',[p(.022,1.255,.195),p(.095,1.268,.172),p(.145,1.335,.128)],.021,.018,headGrp)
      ball('head','socket',p(.072,1.326,.176),[.052,.054,.032])
      ball('head','eye',p(.072,1.326,.192),[.039,.042,.025])

      // Swept-back cedar head feathers along cheeks
      plume('head','bark',[[.13,1.39,.05,.038,.034],[.185,1.33,.00,.048,.034],[.205,1.25,-.05,.014,.012]],[0,0,1],'scale')
      plume('head','bark',[[.12,1.43,-.05,.042,.034],[.175,1.35,-.11,.048,.034],[.185,1.26,-.14,.014,.012]],[.4,0,1],'scale')

      // Tall branching wooden twig antlers with emerald leaves
      ball('head','moss',p(.105,1.445,.05),[.034,.028,.032])
      // Main tall curving antler beam
      sweep('head','twig',[
        p(.10,1.435,.048),p(.165,1.535,.028),p(.215,1.655,.005),p(.205,1.765,-.018)
      ],.028,.013)
      // Inner brow tine
      sweep('head','twig',[p(.145,1.51,.034),p(.112,1.595,.038),p(.092,1.655,.028)],.018,.010)
      // Outer upper fork
      sweep('head','twig',[p(.205,1.62,.012),p(.278,1.665,-.008),p(.325,1.715,-.02)],.018,.010)
      // Lower outward side twig
      sweep('head','twig',[p(.165,1.535,.028),p(.248,1.545,.005),p(.295,1.555,-.012)],.015,.009)
      // Small emerald leaves sprouting from antlers
      plume('head','leafGreen',[[.275,1.66,-.008,.015,.011],[.335,1.695,-.018,.034,.013],[.382,1.72,-.025,.009,.008]],[0,0,1],'leaf')
      plume('head','leafGreen',[[.245,1.545,.005,.014,.011],[.305,1.585,.018,.032,.013],[.348,1.61,.025,.009,.008]],[0,0,1],'leaf')
      plume('head','leafGreen',[[.122,1.57,.036,.013,.010],[.078,1.615,.052,.028,.012],[.052,1.645,.06,.008,.008]],[0,0,1],'leaf')

      // Dramatic wide layered emerald + indigo leaf shoulder pauldrons & full back mantle
      for(let i=0;i<4;i++) {
        const a=.55+i*.56
        const sx=sin(a), cz=cos(a)
        plume('body','leafGreen',[
          [sx*.15,1.168-.008*i,cz*.14,.052,.022],
          [sx*.29,1.11-.018*i,cz*.21,.074,.023],
          [sx*.415,1.02-.03*i,cz*.24,.013,.011]
        ],[-cz,0,sx],'leaf')
        plume('body','leafIndigo',[
          [sx*.15,1.135-.008*i,cz*.14,.052,.022],
          [sx*.305,1.055-.018*i,cz*.22,.076,.023],
          [sx*.44,.955-.028*i,cz*.26,.013,.011]
        ],[-cz,0,sx],'leaf')
      }

      // Full wide back cloak leaf cascades covering flanks & flaring out toward hems
      plume('body','leafGreen',[[.095,1.12,-.125,.072,.026],[.185,.93,-.19,.088,.028],[.235,.72,-.205,.014,.012]],[1,0,.45],'leaf')
      plume('body','leafIndigo',[[.14,1.06,-.115,.068,.026],[.235,.86,-.175,.084,.026],[.29,.65,-.19,.014,.012]],[1,0,.55],'leaf')
      plume('tail','leafGreen',[[.095,.88,-.14,.082,.028],[.205,.62,-.22,.098,.030],[.27,.36,-.245,.015,.013]],[1,0,.45],'leaf')
      plume('tail','leafIndigo',[[.12,.74,-.12,.085,.028],[.265,.47,-.195,.106,.030],[.375,.21,-.235,.016,.014]],[1,0,.55],'leaf')

      // Hip / thigh front-side leaf tassets (emerald over flaring dark indigo tails)
      plume('body','leafGreen',[[.11,.71,.065,.056,.024],[.185,.56,.075,.068,.026],[.235,.41,.045,.014,.012]],[.7,0,-.7],'leaf')
      plume('tail','leafIndigo',[[.13,.66,.01,.064,.026],[.235,.45,-.015,.082,.028],[.325,.23,-.065,.015,.013]],[.55,0,-.85],'leaf')

      // Gnarled wooden arms, spiked bark bracers, glowing teal forearm runes, forearm feather-fringe & spectral teal claws!
      sweep(arm,'bark',[p(.195,1.10,-.01),p(.285,.92,-.02),p(.335,.79,.005)],.068,.058)
      // Angular carved bark elbow & bracer spikes
      plume(arm,'bark',[[.295,.84,.01,.045,.038],[.36,.92,-.01,.052,.038],[.395,1.02,-.03,.014,.012]],[0,0,1],'plate')
      sweep(arm,'bark',[p(.335,.79,.005),p(.385,.62,.035),p(.40,.52,.045)],.066,.056)
      // Glowing cyan-teal diamond rune embedded on outer forearm bracer
      ball(arm,'core',p(.388,.765,.018),[.028,.052,.028])
      // Forearm feathered leaf-fringe trailing off the back of the gauntlet
      for(let i=0;i<3;i++) {
        const y=.74-i*.075
        plume(arm,'leafIndigo',[
          [.355+i*.012,y,-.015,.032,.022],
          [.405+i*.016,y-.055,-.085,.046,.022],
          [.435+i*.018,y-.135,-.155,.011,.010]
        ],[.35,0,-1],'leaf')
      }
      // Gnarled wooden hand + 4 long curved glowing spectral cyan-teal claws!
      ball(arm,'bark',p(.405,.52,.048),[.062,.064,.058])
      // 3 outer fingers curving down & slightly inward with spectral teal claw blades
      for(let i=0;i<3;i++) {
        const fz=.085-i*.048, fx=.428+.012*(1-abs(i-1))
        sweep(arm,'bark',[p(.41,.505,fz*.7),p(fx,.45,fz)],.024,.020)
        sweep(arm,'claw',[
          p(fx,.45,fz),
          p(fx+.015,.375,fz+.008),
          p(fx-.022,.285,fz+.012)
        ],.022,.010)
      }
      // Opposable inner thumb + glowing spectral claw
      sweep(arm,'bark',[p(.37,.515,.075),p(.335,.465,.095)],.024,.020)
      sweep(arm,'claw',[p(.335,.465,.095),p(.318,.405,.095),p(.332,.345,.082)],.020,.010)

      // Carved cedar legs + gnarled shin + 3 splayed front bark talons + 1 rear hallux talon
      sweep(leg,'bark',[p(.118,.63,.01),p(.142,.44,.045)],.072,.058)
      ball(leg,'bark',p(.142,.435,.045),[.064,.068,.062])
      sweep(leg,'talon',[p(.142,.43,.042),p(.132,.25,-.01),p(.13,.075,.042)],.048,.034)
      ball(leg,'talon',p(.13,.045,.048),[.052,.038,.052])
      for(const i of [-1,0,1]) {
        const tx=.13+i*.068, tz=.158-.026*abs(i)
        sweep(leg,'talon',[p(.13+i*.022,.044,.055),p(tx,.042,tz),p(tx+i*.022,.012,tz+.055)],.026,.011)
      }
      // Rear hallux talon
      sweep(leg,'talon',[p(.13,.044,.032),p(.13,.036,-.038),p(.13,.012,-.078)],.024,.011)
    }

    const field=S.modelSource().field
    function sampleSurface([X,y,z],n) {
      const x=abs(X)
      const solid=field.renderSurface(X,y,z).body
      const {tone}=solid
      const warp=B.n3(X*6.5,y*6.5,z*6.5)-.5
      const grain=B.n3(X*32,y*8,z*28)-.5
      let brush=strokes(B,x+.12*z+.02*warp,y,z)*.62
      let c=[116,58,36], roughness=.75, emission=[0,0,0]

      if(tone==='eye') {
        const dx=(x-.072)/.042, dy=(y-1.326)/.044
        const r=hypot(dx,dy)
        const core=fade(.9,.08,r)
        const rim=fade(.65,1.02,r)
        c=mix([215,105,18],[255,242,148],core)
        c=mix(c,[88,36,16],rim*.75)
        const glint=fade(.34,.14,hypot(dx+.22,dy-.26))
        c=mix(c,[255,252,235],glint*.85)
        const glow=.72*core+.2
        return {
          color:c.map(v=>min(1,max(0,v/255))**2.2),
          normal:n,roughness:.18,metallic:0,
          emission:[1.1*glow,.68*glow,.14*glow]
        }
      }

      if(tone==='core') {
        const isChest=x<.14
        const cx=isChest?0:sign(X)*.388, cy=isChest?.99:.765
        const r=hypot((X-cx)/.040,(y-cy)/.052)
        const bright=fade(1.02,.08,r)
        c=mix([16,138,134],[168,255,246],bright)
        const glow=.86*bright+.22
        return {
          color:c.map(v=>min(1,max(0,v/255))**2.2),
          normal:n,roughness:.2,metallic:0,
          emission:[.14*glow,.96*glow,.90*glow]
        }
      }

      switch(tone) {
        case 'bark': {
          const woodGrain=.5+.5*sin(46*x+10*warp+14*z)
          c=mix([78,38,24],[158,84,48],fade(-.5,.75,n[1]+.26*woodGrain+.22*grain))
          // Deep carved cedar bark crevices along torso & limbs
          const barkGroove=abs(sin(28*x+6*warp+18*z))
          c=mix(c,[42,20,15],fade(.18,.02,barkGroove)*.42)
          // Tight crisp cyan bounce light right next to chest core & forearm runes
          const chestD=hypot(X,y-.99,z-.144)
          const armD=hypot(x-.388,y-.765,z-.018)
          const bounce=max(fade(.105,.048,chestD)*fade(.06,.15,z),fade(.068,.026,armD))
          c=mix(c,[46,205,194],bounce*.42)
          emission=[.03*bounce,.22*bounce,.20*bounce]
          roughness=.78
          break
        }
        case 'knotRim': {
          c=mix([36,18,14],[74,40,26],.45+.4*n[1]+.2*grain)
          const inner=fade(.062,.038,hypot(X,y-.99,z-.144))
          c=mix(c,[38,198,188],inner*.55)
          emission=[.04*inner,.28*inner,.26*inner]
          roughness=.68
          break
        }
        case 'disc':
        case 'discRim': {
          const ang=atan2(y-1.326,x-.072)
          const radGrain=.5+.5*cos(ang*16+4*warp)
          c=mix([162,124,84],[232,204,158],fade(-.45,.75,n[1]+.22*radGrain+.15*grain))
          if(tone==='discRim') c=mix(c,[110,72,44],.42*fade(.2,-.5,n[2]))
          // Deep dark wood eye socket rim framing the fierce amber owl eyes
          const eyeD=hypot((x-.072)/.058,(y-1.326)/.060)
          c=mix(c,[34,16,14],fade(1.22,.88,eyeD)*.72)
          roughness=.66
          break
        }
        case 'socket': c=[22,10,10]; roughness=.88; break
        case 'beak': c=mix([52,30,24],[106,70,48],fade(-.5,.7,n[1]+.25*n[2])); roughness=.42; break
        case 'twig': c=mix([60,32,20],[122,70,42],fade(-.5,.75,n[1]+.25*grain)); roughness=.8; break
        case 'moss': c=mix([52,92,42],[118,164,68],.5+.4*n[1]+.2*grain); roughness=.85; break
        case 'scarf': {
          const fold=.5+.5*cos(52*y+8*warp)
          c=mix([34,42,66],[72,86,122],.45+.35*n[1]+.2*fold)
          roughness=.84
          break
        }
        case 'leafIndigo': {
          const info=solid.sd(X,y,z,true)
          const midrib=fade(.01,.001,abs(info.u))
          c=mix([32,48,70],[68,96,126],fade(-.2,1,info.t+.2*n[1]))
          c=mix(c,[98,136,154],midrib*.45)
          // Faint spectral teal shimmer at lower cloak/forearm tips
          const tipGlow=fade(.72,1,info.t)*(y<.85?.35:0)
          c=mix(c,[66,216,204],tipGlow)
          emission=[.04*tipGlow,.24*tipGlow,.22*tipGlow]
          roughness=.64
          break
        }
        case 'leafGreen': {
          const info=solid.sd(X,y,z,true)
          const midrib=fade(.01,.001,abs(info.u))
          c=mix([48,92,44],[130,182,76],fade(-.15,1,info.t+.25*n[1]))
          c=mix(c,[168,214,108],midrib*.55)
          roughness=.58
          break
        }
        case 'claw': {
          // Glowing spectral cyan-teal spirit claws!
          const t=fade(.46,.30,y)
          c=mix([46,158,154],[145,255,244],t)
          const glow=.58*t+.18
          emission=[.12*glow,.82*glow,.78*glow]
          roughness=.32
          break
        }
        case 'talon': {
          c=mix([48,28,22],[96,60,40],fade(-.4,.75,n[1]+.2*grain))
          c=mix(c,[32,20,20],fade(.035,.01,y)*.65)
          roughness=.55
          break
        }
      }

      const d=field.sdf(X,y,z)
      const occ=r=>fade(.92,.06,(field.sdf(X+r*n[0],y+r*n[1],z+r*n[2])-d)/r)
      const ao=(1-.22*occ(.028)-.18*occ(.082))*(.82+.18*fade(0,.045,y))
      const val=(.84+.1*n[1]+brush)*ao
      return {
        color:c.map(v=>min(1,max(0,v*val/255))**2.2),
        normal:n,roughness,metallic:0,emission
      }
    }

    let mesh
    if(options) {
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        // Keep clean separation between arms and cloak/torso for rigging
        const d=field.sdf(x,y,z)
        return d<0?min(d,-.0002):max(d,.0002)
      },{bounds,resolution,method:'tetrahedra',maxCells:900000}))
      const reduced=K.procedural.geometry.simplifyQEM({points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??9000,minNormal:.18,maxPairs:6200000})
      if(reduced.status!=='ok') throw new Error('Hollowoot simplification failed '+reduced.status)
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Hollowoot',bounds,resolution,topology,fur:false})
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
    const world=B.finish({cam:{target:[0,.88,0],dist:3.8,pitch:.11,yaw:.35}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3
      pup.pose.head={rot:[1.8*sin(a),5*sin(a),2*cos(a)]}
      pup.pose.armL={rot:[3*sin(a),0,4+4*cos(a)]}
      pup.pose.armR={rot:[-3*sin(a),0,-4-4*cos(a)]}
      pup.pose.tail={rot:[4*sin(a),0,0]}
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
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Incomplete Hollowoot skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'hollowoot',name:'Hollowoot',seed:79,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
