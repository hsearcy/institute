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
  const {V}=K, resolution=.0105
  const bounds={min:[-.445,-.04,-.46],max:[.445,1.26,.412]}
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.47,0])
    joint('head',[0,.592,.03],.24)
    joint('wingL',[.247,.508,-.01],.16)
    joint('wingR',[-.247,.508,-.01],.16)
    joint('tail',[0,.28,-.20],.10)
    joint('legL',[.115,.205,.02],.085)
    joint('legR',[-.115,.205,.02],.085)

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
        if(paint) return {u,w,t:d/length}
        const fold=kind==='leaf'?.48:.55
        return max(cap,abs(u)+.35*w/h*abs(v)-w,abs(v)+fold*h/w*abs(u)-h)
      }
      return solid
    }

    const body=ball('body','bark',[0,.438,-.012],[.244,.246,.222]), oval=body.sd
    body.br+=.03
    body.sd=(x,y,z)=>{
      const d=oval(x,y,z)
      if(z<=0 || abs(d)>.05) return d
      const r=hypot(x,y-.403)
      return d+.029*fade(.068,.042,r)-.022*fade(.044,0,r)-.017*fade(.022,0,abs(r-.073))
    }
    // The curl starts inside the knot and tapers over the collar.
    sweep('body','wisp',[[.003,.413,.196],[.025,.431,.227],[.068,.447,.266],
      [.087,.471,.306],[.08,.497,.311],[.098,.527,.302]],.016,.004)
    ball('head','bark',[0,.796,.012],[.271,.26,.243])

    // Sweep the crown back and the breast inward, with staggered tips.
    function bark(tag,a,rows) {
      const center=tag==='head'?.012:-.012
      vane(tag,'bark',rows.map(([r,y,w,h,turn=0])=>
        [r*sin(a+turn),y,center+.91*r*cos(a+turn),w,h]),[cos(a),0,-sin(a)],'scale')
    }
    for(let i=-5;i<=6;i++){
      const a=i*PI/6, bend=.12*sin(a), dip=.017*cos(3*a)+.009*cos(5*a)
      bark('head',a,[
        [.046,1.016,.028,.018],[.138,.992,.053,.033],[.202,.946,.067,.031,bend*.5],
        [.246+.5*dip,.918-dip,.004,.005,bend]
      ])
      if(abs(i)>=2) bark('head',a,[
        [.159,.955,.047,.022],[.228,.914,.082,.033,bend*.5],
        [.264,.859,.072,.035,bend],[.292,.796+dip+.03*sin(a)**2,.004,.005,2*bend]
      ])
      const b=a-PI/12
      if(abs(b)>.85) bark('head',b,[
        [.217,.893,.056,.023],[.264,.802,.085,.028],[.252,.734,.068,.028,bend*.5],
        [.238,.663+.025*cos(5*b),.004,.005,bend]
      ])
      if(i!==0) bark('body',a+.092*sin(2*a),[
        [.191,.544,.05,.023],[.237,.46,.075,.029],[.232,.39,.06,.028,-bend*.5],
        [.226,.328+dip,.005,.006,-bend]
      ])
      if(abs(b)>.3) bark('body',b,[
        [.194,.396,.049,.018],[.218,.339,.069,.026],[.19,.287,.051,.024],
        [.137,.221+.016*cos(4*b),.004,.005,-.13*sin(2*b)]
      ])
    }
    bark('body',0,[[.19,.352,.04,.014],[.211,.309,.082,.021],
      [.181,.266,.052,.019],[.128,.215,.006,.005]])

    // The two lobes share a pointed chin and a single convex birch rim.
    const orbit=(x,y)=>hypot(x-.109,(y-.786)*.96)
    const front=(x,y)=>.313-1.47*x*x-1.51*(y-.785)**2
    const heart=(x,y)=>min(hypot(x-.111,(y-.792)*.913)-.133,
      max(.588+.68*x-y,y-.849-.77*x,x-.157))
    const mask=ball('head','disc',[0,.78,.192],.32)
    mask.sd=(X,y,z)=>{
      const x=abs(X), d=heart(x,y), r=orbit(x,y)
      const socket=.052*fade(.092,.055,r)
      const rim=.011*fade(.035,0,abs(d+.024))
      return max(d+.32*max(0,front(x,y)-z-.026),.111-z,z-front(x,y)+socket-rim+.58*max(0,d+.014))
    }
    vane('head','beak',[[0,.748,.294,.026,.024],[0,.705,.331,.039,.036],
      [0,.66,.35,.019,.019],[0,.637,.339,.006,.007]],[1,0,0],'beak')

    // Two soft folds meet at the front point of the indigo scarf.
    const hem=(x,z)=>.552+.066*abs(x)/.27+.004*sin(9*z)
    const fold=(x,v)=>cos(124*v+1.4*sin(9*x))
    const scarf=ball('body','scarf',[0,.581,0],.341)
    scarf.sd=(x,y,z)=>{
      const v=y-hem(x,z)
      return hypot(hypot(x,z*1.019)-.236+.12*v,.84*v)-.044+.008*fold(x,v)
    }
    // Long central leaves drape down the back. The side leaves flare over the wings.
    for(let i=-10;i<=10;i++){
      const a=PI+i*.287, x=sin(a), z=cos(a), side=abs(x)
      const back=max(0,-z), green=i%2===0
      const y=hem(.27*x,.27*z)
      const low=y-.131-.138*back**4+.027*(green?0:1)
      const reach=.292+.102*side**4-.014*back
      const row=(r,h,w,d)=>[r*x,h,r*z,w,d]
      vane('body',green?'moss':'slate',[
        row(.202,y+.024,.04,.021),row(.244,y-.037,.054,.021),
        row(.272+.044*side**4,y-.069-.052*back**4,.055,.022),
        row(reach,low,.003,.004)
      ],[z,0,-x])
      if(!green && abs(i)<9){
        vane('body','emerald',[
          row(.211,y+.022,.04,.021),row(.269,y-.036,.054,.022),
          row(.314+.024*side**4,y-.061-.023*back,.046,.021),
          row(.337+.066*side**4,y-.082-.085*back,.003,.004)
        ],[z,0,-x])
      }
    }
    for(let i=-2;i<=2;i++){
      const x=i*.05
      vane('tail',i%2?'slate':'bark',[
        [x*.6,.325,-.128,.055,.039],[x,.225,-.278,.056,.033],
        [1.36*x,.14+.022*abs(i),-.419+.031*abs(i),.007,.008]
      ],[1,0,.19*i],'feather')
    }
    for(const s of [1,-1]){
      const p=(x,y,z)=>[s*x,y,z]
      const wing=s>0?'wingL':'wingR', leg=s>0?'legL':'legR'
      const plume=(tag,tone,rows,across,kind)=>vane(tag,tone,
        rows.map(([x,...rest])=>[s*x,...rest]),p(...across),kind)

      ball('head','eye',p(.108,.785,.267),[.046,.049,.045])
      const twig=S.grp(.01)
      sweep('head','twig',[p(.137,.944,.137),p(.19,1.053,.065),
        p(.254,1.115,-.034),p(.268,1.185+.021*s,-.071)],.036,.014,twig)
      sweep('head','twig',[p(.192,1.054,.064),p(.188,1.114,.059),p(.179,1.146,.046)],.023,.01,twig)
      sweep('head','twig',[p(.215,1.08,.024),p(.272,1.074,.01)],.015,.009,twig)
      plume('head','moss',[
        [.251,1.075,.015,.01,.01],[.291,1.076+.015*s,.005,.024,.014],
        [.331,1.092+.021*s,-.023,.004,.004]
      ],[0,1,0])
      if(s<0) plume('head','emerald',[
        [.185,1.135,.05,.009,.011],[.167,1.167,.041,.021,.013],
        [.148,1.205,.026,.004,.005]
      ],[1,0,0])

      ball(wing,'bark',p(.263,.444,-.016),[.071,.096,.116])
      for(let i=0;i<4;i++){
        const z=.117-.07*i, x=.298+.033*sin(i*.95)
        const tip=.204+.037*abs(i-1)
        plume(wing,'flight',[
          [.26,.491,z,.042,.035],[x,.405,z-.023,.058,.042],
          [x+.032,.313+.014*i,z-.069,.044,.032],[x+.006+.025*i,tip,z-.116-.025*i,.005,.006]
        ],[.43-.29*i,0,-1],'feather')
        plume(wing,'bark',[
          [.262,.513,z,.04,.028],[x+.019,.449,z+.019,.05,.04],
          [x+.038,.391+.012*i,z,.043,.031],
          [x+.044,.337+.021*i,z-.042,.004,.005]
        ],[.74-.4*i,0,-1],'scale')
      }

      ball(leg,'bark',p(.115,.219,.006),[.079,.078,.084])
      const foot=S.grp(.012)
      sweep(leg,'foot',[p(.113,.192,.011),p(.109,.101,.017),p(.12,.061,.048)],.031,.033,foot)
      for(let i=-1;i<=1;i++){
        const x=.12+i*.056, z=.143-.029*abs(i)
        sweep(leg,'foot',[p(.116+.017*i,.067,.034),p(x,.05,z-.044),p(x,.041,z)],.025,.021,foot)
        sweep(leg,'claw',[p(x,.046,z-.007),p(x+.008*i,.033,z+.023),
          p(x+.006*i,.008,z+.035)],.019,.009,foot)
      }
    }
    const field=S.modelSource().field
    const teal=[59,245,232]
    function sampleSurface([X,y,z],n) {
      const x=abs(X), solid=field.renderSurface(X,y,z).body
      const {tone,tag}=solid
      const warp=B.n3(X*8,y*6,z*8)-.5
      const grain=sin(152*x+61*z+7*warp)
      const brush=strokes(B,x+.022*warp,y,z)*.63+.027*grain
      let c, roughness=.76, emission=[0,0,0]
      const finish=(value=1)=>({
        color:c.map(v=>min(1,max(0,v*value/255))**2.2),
        roughness,normal:n,metallic:0,emission
      })
      const glow=(color,power)=>color.map(v=>power*(v/255)**2.2)
      switch(tone){
        case 'disc': {
          const r=orbit(x,y), edge=heart(x,y)
          const a=atan2(y-.786,x-.109)
          const cut=fade(.33,.01,abs(sin(7*a+.14*warp)))*fade(.052,.11,x)
          c=mix([151,96,64],[248,211,157],fade(.065,.124,r))
          c=mix(c,[119,74,50],.48*fade(.773,.87,y)*fade(-.009,-.025,edge))
          c=mix(c,[99,51,33],cut*.51+.34*fade(-.024,0,edge))
          c=mix(c,[45,21,17],fade(.091,.078,r))
          c=mix(c,[83,34,13],fade(.082,.051,r))
          break
        }
        case 'wisp':
          c=mix([107,255,234],[27,137,139],fade(.41,.534,y))
          emission=glow(teal,.55*fade(.55,.422,y))
          return finish()
        case 'eye': {
          const dx=(x-.108)/.046, dy=(y-.785)/.049
          const r=hypot(dx,dy)
          c=mix([255,226,102],[207,85,8],fade(.27,1,r))
          c=mix(c,[255,254,216],fade(.27,.1,hypot(sign(X)*dx+.32,dy-.41)))
          emission=glow(c,.55)
          roughness=.26
          return finish()
        }
        case 'beak':
          c=mix([47,26,24],[135,84,51],fade(.027,0,x)*fade(.641,.724,y))
          roughness=.42
          break
        case 'scarf':
          c=mix([22,23,51],[84,104,145],.5+.22*n[1]-.25*fold(X,y-hem(x,z)))
          break
        case 'moss':
        case 'emerald':
        case 'slate': {
          const {u,w,t}=solid.sd(X,y,z,true)
          const slate=tone==='slate'
          const base=slate?[32,41,66]:tone==='moss'?[46,73,37]:[26,61,46]
          c=mix(base,slate?[94,121,147]:tone==='moss'?[147,173,77]:[92,143,75],
            fade(-.16,.94,t+.13*n[1]))
          const veins=fade(.006,0,abs(u))+.25*fade(.43,0,abs(sin(t*15-58*abs(u))))
          c=mix(c,slate?[153,178,190]:[213,220,142],.32*veins)
          c=mix(c,base,.65*fade(.62,1,abs(u)/w))
          break
        }
        case 'twig':
        case 'foot':
        case 'claw':
          c=mix([64,31,24],[144,83,51],.52+.28*n[1]+.17*grain)
          if(tone==='claw') c=mix(c,[37,21,23],.78)
          if(tone==='twig') c=mix(c,[103,128,52],.74*fade(1.064,.981,y))
          break
        case 'flight': {
          const {u,t,w}=solid.sd(X,y,z,true)
          const a=fade(.43,.92,t-.08*abs(u)/w)
          c=mix([124,61,39],[42,96,101],fade(.29,.72,t))
          c=mix(c,[153,249,239],a)
          emission=glow([134,248,238],.40*a)
          break
        }
        case 'bark': {
          c=mix([88,40,33],[161,85,55],.46+.22*n[1]+.23*warp)
          if(solid.kind==='scale'){
            const {u,w,t}=solid.sd(X,y,z,true)
            const edge=abs(u)/w, [tx,ty,tz]=solid.tip
            const tint=sin(43*abs(tx)+57*ty+32*tz)
            const fiber=sin(352*u+3.6*sin(5*t)+8*warp+4*u/w)
            c=mix([87,36,29],[183,97,62],
              .53+.13*tint+.14*n[1]+.09*cos(4*t-2)+.045*fiber+.12*warp)
            c=mix(c,[226,145,86],.18*fade(.014,0,abs(u+.004)))
            c=mix(c,[67,31,27],.54*fade(.64,1,edge)+.25*fade(.78,1,t))
          }
          if(tag==='body'&&z>.13){
            const v=y-.403, r=hypot(X,v)
            const line=cos(atan2(v,X)+r*124-1.7)
            const spiral=max(fade(.021,.006,r),fade(.24,.91,line))*fade(.061,.045,r)
            const light=fade(.069,.018,r)
            c=mix(c,[46,24,20],fade(.078,.059,r))
            c=mix(c,[18,144,139],light)
            c=mix(c,teal,spiral)
            emission=glow(teal,.55*max(spiral,.35*light))
            if(r<.056) return finish()
          }
          break
        }
      }
      const d=field.sdf(X,y,z)
      const occ=r=>fade(.92,.06,(field.sdf(X+r*n[0],y+r*n[1],z+r*n[2])-d)/r)
      const ao=(1-.26*occ(.026)-.19*occ(.072))*(.82+.18*fade(0,.04,y))
      if(tone==='bark') return finish((.85+.69*brush)*(.18+.82*ao))
      return finish((.84+brush)*ao)
    }

    let mesh
    if(options) {
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=field.sdf(x,y,z)
        return d<0?min(d,-.0002):max(d,.0002)
      },{bounds,resolution,method:'tetrahedra',maxCells:1300000}))
      const reduced=K.procedural.geometry.simplifyQEM({points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??14000,minNormal:.18,maxPairs:8000000})
      if(reduced.status!=='ok') throw new Error('Wispoot simplification failed '+reduced.status)
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Wispoot',bounds,resolution,topology,fur:false})
      mesh.sampleSurface=sampleSurface
      const neighbors=mesh.points.map(()=>new Set())
      for(const f of mesh.faces) for(const i of f) for(const j of f) if(i!==j) neighbors[i].add(j)
      mesh.points=mesh.points.map((p,i)=>{
        const avg=[0,0,0]
        for(const j of neighbors[i]) for(let k=0;k<3;k++) avg[k]+=mesh.points[j][k]/neighbors[i].size
        return V.lerp(p,avg,.18)
      })
      mesh.points=mesh.points.map(([x,y,z])=>[x,max(0,y-.012*fade(.04,.012,y)),z])
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.62,0],dist:3.0,pitch:.12,yaw:.35}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3
      pup.pose.head={rot:[2*sin(a),6*sin(a),3*sin(2*a)]}
      pup.pose.wingL={rot:[0,0,3*(1-cos(a*2))]}
      pup.pose.wingR={rot:[0,0,-3*(1-cos(a*2))]}
      pup.pose.tail={rot:[5*sin(a),0,0]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:3,pose}]})
    const names=['body','head','wingL','wingR','tail','legL','legR']
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)) throw new Error('Missing Wispoot joint')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    if(model.joints.length!==7 || model.joints.some((j,i)=>j.parent!==(i===0?null:0)))
      throw new Error('Invalid Wispoot joint hierarchy')
    const weights=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(skin.length!==mesh.points.length || skin.some(row=>!row.length ||
      row.some(([i,w])=>i<0 || i>=7 || !Number.isFinite(w) || w<0) ||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Incomplete Wispoot skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'wispoot',name:'Wispoot',seed:73,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
