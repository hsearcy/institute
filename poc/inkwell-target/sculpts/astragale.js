const {fade,mix,strokes}=require('./starter-finish')
const {abs,min,max,sin,cos,hypot,PI}=Math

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
  if(size<=.99*points.length) throw new Error('Disconnected Astragale part ('+(size/points.length).toFixed(3)+')')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const {V}=K, resolution=.014
  const bounds={min:[-.81,-.035,-.829],max:[.81,1.55,.70]}
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }

    const coat={r:[1,2,3,4]}
    const ball=(tag,tone,p,r,grp)=>Object.assign(S.ball(p,r,coat,{tag,res:.02,...grp}),{tone})
    const sweep=(tag,tone,path,r,end,grp)=>Object.assign(S.tube(path,r,end,coat,{tag,res:.018,...grp}),{tone})

    joint('body',[0,.686,0])
    joint('head',[0,1.12,.325],.156)
    joint('tail',[0,.762,-.34],.122)
    for(const s of [1,-1]) joint(s>0?'wingL':'wingR',[s*.155,.807,.178],.136)
    for(const s of [1,-1]) joint(s>0?'legFL':'legFR',[s*.105,.65,.23],.167)
    for(const s of [1,-1]) joint(s>0?'legBL':'legBR',[s*.115,.662,-.206],.184)

    // Round the bends but keep the tips of the locks and the horn.
    function curve(path) {
      const pts=[path[0]]
      for(let i=1;i<path.length;i++) for(const t of [.23,.77]) pts.push(mix(path[i-1],path[i],t))
      return [...pts,path.at(-1)]
    }
    const lock=(tag,tone,path,r,group)=>sweep(tag,tone,curve(path),t=>.004+r*(1-t**3),0,group)
    const trunk=S.grp(.05), skull=S.grp(.026), bib=S.grp(.019)
    ball('body','coat',[0,.675,.028],[.153,.161,.346],trunk)
    ball('body','coat',[0,.685,.214],[.162,.194,.177],trunk)
    ball('body','coat',[0,.684,-.207],[.161,.164,.178],trunk)
    sweep('body','coat',curve([[0,.746,.222],[0,.932,.261],[0,1.085,.263],[0,1.208,.335]]),
      .156,.093,trunk)
    ball('head','face',[0,1.187,.352],[.111,.123,.137],skull)
    ball('head','face',[0,1.131,.368],[.111,.093,.116],skull)
    sweep('head','face',[[0,1.179,.413],[0,1.117,.485],[0,1.054,.561]],.092,.058,skull)
    ball('head','face',[0,1.049,.563],[.063,.054,.069],skull)
    ball('head','face',[0,1.018,.548],[.055,.042,.06],skull)
    sweep('head','face',[[0,1.106,.412],[0,1.021,.539]],.066,.041,skull)

    sweep('head','gold',curve([[0,1.227,.459],[0,1.304,.526],[0,1.406,.546],[0,1.51,.514]]),
      t=>.005+.035*(1-t)**1.29,0)
    ball('head','gold',[0,1.251,.46],[.054,.037,.042])
    lock('head','mane',[[0,1.267,.443],[.02,1.347,.374],[-.025,1.336,.278],[0,1.375,.207]],.056)
    lock('head','mane',[[0,1.27,.344],[0,1.328,.242],[0,1.278,.13],[0,1.31,.063]],.061)
    ball('body','coat',[0,1.026,.337],[.066,.106,.065],trunk)
    lock('body','bib',[[0,.806,.346],[0,.736,.393],[0,.65,.4],[0,.54,.381]],.072,bib)

    sweep('body','shade',[[0,1.226,.245],[0,1.105,.161],[0,.958,.122]],.083,.063)
    const tail=[[0,.76,-.305],[0,.836,-.474],[.013,.747,-.574],[.022,.612,-.573],
      [.007,.459,-.526],[-.034,.332,-.612],[-.058,.341,-.726],[-.054,.412,-.766]]
    lock('tail','mane',tail,.078)
    lock('tail','shade',tail.map(([x,y,z],i)=>[x,y-.041,z+.04*sin(i*.55)+.06*(i/7)**5]),.052)
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', wing='wing'+side, front='legF'+side, back='legB'+side
      const p=(x,y,z)=>[s*x,y,z]
      lock('tail','streak',tail.slice(0,7).map(([x,y,z],i)=>[x+s*.058*(1-(i/6)**3),y+.006,z-.021*sin(i*.5)]),.026)
      lock('tail','mane',[[0,.776,-.35],p(.041,.857,-.511),p(.044,.747,-.623),
        p(.037,.627,-.639),p(.021,.57,-.689)],.036)
      lock('head','mane',[p(.038,1.255,.394),p(.049,1.312,.293),p(.061,1.267,.165),p(.06,1.28,.085)],.05)
      for(let i=0;i<3;i++) {
        const y=1.235-.08*i, z=.31-.022*i
        lock(i===0?'head':'body','mane',[p(.036,y,z),p(.063,y-.025,z-.103),
          p(.046,y-.071,z-.159),p(.036,y-.107,z-.182),p(.031,y-.127,z-.247)],.055)
      }
      lock('head','streak',[p(.072,1.218,.293),p(.108,1.207,.219),p(.103,1.136,.141),p(.087,1.153,.066)],.028)
      sweep('head','ear',[p(.071,1.256,.339),p(.108,1.337,.32),p(.114,1.426,.312)],
        t=>.004+.041*(1-t**2.5),0)
      sweep('head','gold',[p(0,1.199,.505),p(.047,1.248,.462),p(.079,1.271,.406),
        p(.086,1.306,.386)],.023,.012)
      sweep('head','face',[p(.042,1.19,.482),p(.085,1.215,.435),p(.111,1.22,.39)],.016,.009,skull)
      lock('body','bib',[p(.057,.864,.334),p(.051,.78,.393),p(.087,.724,.39),p(.122,.688,.381)],.035,bib)
      lock('body','bib',[p(.032,.762,.398),p(.062,.687,.429),p(.048,.598,.417)],.034,bib)

      const arm=S.grp(.027), thigh=S.grp(.035)
      ball(front,'coat',p(.106,.64,.224),[.075,.144,.103],arm)
      sweep(front,'coat',[p(.101,.608,.232),p(.098,.44,.219),p(.09,.325,.235)],.066,.035,arm)
      ball(front,'coat',p(.09,.322,.235),[.04,.049,.043],arm)
      sweep(front,'coat',[p(.09,.318,.235),p(.094,.119,.241)],.033,.029,arm)
      ball(back,'coat',p(.111,.66,-.223),[.086,.158,.134],thigh)
      sweep(back,'coat',curve([p(.118,.63,-.215),p(.119,.487,-.174),p(.13,.401,-.26),
        p(.145,.316,-.333)]),.098,.04,thigh)
      ball(back,'coat',p(.144,.318,-.331),[.039,.05,.044],thigh)
      sweep(back,'coat',[p(.144,.32,-.333),p(.147,.119,-.302)],.036,.029,thigh)
      for(const [tag,x,z] of [[front,.094,.241],[back,.147,-.302]]) {
        const foot=S.grp(.016)
        ball(tag,'sock',p(x,.111,z),[.042,.048,.043],foot)
        ball(tag,'sock',p(x+.022,.136,z-.029),[.033,.035,.034],foot)
        sweep(tag,'sock',[p(x,.123,z),p(x,.049,z+.03)],.032,.042,foot)
        for(let i=0;i<3;i++) lock(tag,'bib',[p(x+.018,.101,z),
          p(x+.045,.123-.017*i,z-.052),p(x+.072,.223-.047*i,z-.11+.009*i)],.022,foot)
        const hoof=ball(tag,'gold',p(x,.032,z+.036),.096)
        hoof.sd=(X,y,Z)=>max(y-.064,hypot(X-s*x,(Z-z-.043+.35*y)*.86)-.058+.28*y)
      }

      // Work in the swept wing plane. Both faces share a curved leading edge.
      const plumage=S.grp(.017)
      const at=(u,v)=>p(.149+.6*u,.803+v,.19-.8*u)
      sweep(wing,'ivory',curve([at(0,0),at(.145,.108),at(.247,.318),at(.33,.37),at(.444,.414)]),.072,.024,plumage)
      ball(wing,'ivory',at(.044,-.003),[.08,.077,.081],plumage)
      function feather(tone,a,b,c,d,width,depth,lift,bow) {
        const length=hypot(c-a,d-b), du=(c-a)/length, dv=(d-b)/length
        const f=ball(wing,tone,at((a+c)/2,(b+d)/2),length*.5+width+lift+.035,plumage)
        f.sd=(X,y,z,paint=false)=>{
          const x=s*X-.149, u=.6*x-.8*(z-.19)-a, v=y-.803-b
          const along=du*u+dv*v, cap=max(-along,along-length)
          if(!paint && cap>.035) return cap
          const t=max(0,min(1,along/length)), w=(du*v-dv*u+bow*4*t*(1-t))/width
          if(paint) return {t,w}
          const h=max(0,abs(.8*x+.6*(z-.19))-lift)/depth
          const taper=.995*max(0,(t-.36)/.64)**2+.8*max(0,1-t*4)**2
          return max(cap,(Math.sqrt(w*w+h*h+taper)-1)*depth)
        }
      }
      const fan=[[.966,.614],[1.004,.475],[.963,.33],[.886,.205],[.787,.116],
        [.71,.059],[.612,.006],[.505,-.027],[.402,-.041]]
      fan.forEach(([u,v],i)=>{
        const t=1-i/8
        feather('flight',.04+.234*t,-.008+.31*t,u,v,i===3?.053:.061,.037,0,.026+.024*(1-t))
      })
      for(let i=0;i<9;i++) {
        const t=i/8
        feather('secondary',.03+.24*t,.013+.265*t,.278+.426*t,-.053+.48*t*t,.055,.033,.017,.024)
        feather('covert',.017+.247*t,.026+.286*t,.184+.424*t,-.019+.455*t*t,.051,.035,.035,.024)
      }
      for(let i=0;i<6;i++) {
        const t=i/5
        feather('ivory',.015+.252*t,.033+.283*t,.146+.323*t,.041+.349*t*t,.049,.032,.052,.017)
      }
    }

    const field=S.modelSource().field
    function eye(x,y,z) {
      const u=(.61*(x-.084)-.79*(z-.437))/.047
      const v=(y-1.17)/.025-.5*u
      return [u,v,max(hypot(u,v*(1+.56*u*u)),v+.27*u*u+.38)]
    }
    function sampleSurface([X,y,z],n) {
      const x=abs(X), solid=field.renderSurface(X,y,z).body, {tone,tag}=solid
      const navy=[38,44,89], ivory=[241,237,228], lilac=[181,140,230]
      const light=fade(-.77,.88,n[1]+.21*n[2])
      const gold=mix([182,129,41],[249,201,101],light)
      const cream=mix([208,201,203],ivory,light)
      let c=mix([78,82,153],[128,133,203],light), metallic=0, roughness=.51, emission=[0,0,0]
      let value=.81+.48*strokes(B,x+.19*y,y,z)
      if(tone==='gold'||tone==='streak') {
        c=gold
        metallic=.48
        roughness=.33
        value+=.11*fade(.7,.96,cos(8*n[0]+2*n[2]))
        if(tag==='head') {
          value*=.93+.12*fade(.018,.003,x)-.23*fade(1.253,1.201,y)
          c=mix(c,[158,93,30],.6*fade(.004,.012,1.229+.64*x-y))
        }
      } else if(tone==='bib'||tone==='ivory'||tone==='sock') {
        c=cream
        value*=.9
        if(tone==='bib') {
          const plume=x+.018*sin(24*y+7*z)
          value*=1-.115*fade(.7,.98,cos(144*plume))
          if(tag==='body') c=mix(c,[103,108,182],fade(.781,.815,y-.85*x+.012*cos(146*x)))
        }
      } else if(tone==='mane'||tone==='shade') {
        c=mix(tone==='shade'?navy:[110,83,174],[207,165,248],light)
        value+=.065*cos(15*n[0]+9*n[1])
      } else if(tone==='flight'||tone==='secondary'||tone==='covert') {
        const {t,w}=solid.sd(X,y,z,true), seam=abs(w), a=t+.055*seam
        c=mix([120,93,188],lilac,fade(.27,.81,a))
        if(tone==='covert') {
          c=mix(cream,[127,108,142],.44*fade(.68,.91,t))
          value*=.94-.22*fade(.57,.99,t)
        }
        if(tone==='flight') {
          const tip=fade(.728,.819,a)
          c=mix(c,gold,tip)
          metallic=.48*tip
          roughness=.48-.15*tip
        }
        value*=1-.42*fade(.34,.84,seam)+.081*fade(.115,.015,seam)
      } else if(tone==='ear') {
        const t=(y-1.33)/.087
        c=mix(c,navy,fade(1,.55,hypot((x-.104-.021*t)/.028,t))*fade(.32,.84,n[2]))
      } else if(tone==='face'&&z>.345) {
        const [u,v,r]=eye(x,y,z)
        const lash=fade(.32,.09,abs(v-.71+.25*u*u))*fade(1.58,1.07,u)*fade(-1,-.49,u)
        c=mix(c,navy,max(lash,fade(1.24,1,r)))
        if(r<.91) {
          const iris=hypot((u+.13)*1.3,v)
          c=mix([122,66,24],[255,194,65],fade(.39,-.57,v))
          c=mix(c,navy,fade(.75,.99,iris))
          c=mix(c,[24,19,44],fade(.64,.43,hypot((u+.13)*1.45,v-.1)))
          const glint=fade(.273,.115,hypot(u+.31,v-.28))
          c=mix(c,[255,255,255],glint)
          emission=[.04+glint,.017+glint,.004+glint]
          roughness=.21
          value=1
        }
        if(z>.511) {
          const nostril=hypot((x-.038-.27*(y-1.056))/.009,(y-1.056)/.016)
          const lip=fade(.006,.002,abs(y-1.008-.019*((z-.602)/.063)**2+.003*(x/.059)**2))
          c=mix(c,navy,.32*fade(.53,.624,z))
          c=mix(c,[25,25,57],max(lip*fade(.524,.552,z),fade(1.2,.62,nostril)*fade(.583,.599,z)))
        }
      } else if(tag.startsWith('leg')) {
        c=mix(c,navy,.66*fade(.41,.222,y))
        c=mix(c,cream,fade(.215,.143,y+.01*sin(167*x)))
      }
      const d=field.sdf(X,y,z)
      const blocked=h=>fade(.93,.08,(field.sdf(X+h*n[0],y+h*n[1],z+h*n[2])-d)/h)
      value*=1-.29*blocked(.024)-.18*blocked(.065)
      return {color:c.map(v=>max(0,min(1,v*value/255))**2.2),normal:n,roughness,metallic,emission}
    }

    let mesh
    if(options) {
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        let d=max(field.sdf(x,y,z),.004-y)
        if(y>1.1&&y<1.24&&z>.35) d-=.008*fade(1,0,eye(abs(x),y,z)[2])
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:2000000}))
      if(raw.points.length-raw.faces.length/2!==2) throw new Error('Tunnel in Astragale sculpt')
      const target=options.targetTriangles??14500
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:8000000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Astragale reduction failed '+status)
      const topology={points,faces:triangles,closed:true}
      if(points.length-triangles.length/2!==2) throw new Error('Tunnel in Astragale mesh')
      mesh=K.model.fromSculpt(S,{name:'Astragale',bounds,resolution,topology,fur:false})
      const neighbors=mesh.points.map(()=>new Set())
      for(const f of mesh.faces) for(const i of f) for(const j of f) if(i!==j) neighbors[i].add(j)
      mesh.points=mesh.points.map((p,i)=>{
        const avg=[0,0,0]
        for(const j of neighbors[i]) for(let k=0;k<3;k++) avg[k]+=mesh.points[j][k]/neighbors[i].size
        const q=V.lerp(p,avg,.24)
        q[1]=max(0,q[1]-.009*fade(.042,.01,q[1]))
        return q
      })
      mesh.sampleSurface=sampleSurface
    }

    S.bake()
    const world=B.finish({cam:{target:[0,.9,-.1],dist:4.2,pitch:.1,yaw:.36}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/4, rise=.009*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      pup.pose.head={rot:[2.4*sin(a-.5),4*sin(a),1.6*cos(a)]}
      pup.pose.tail={rot:[3*sin(a+.45),9*sin(a-.8),0]}
      for(const s of [1,-1]) {
        const side=s>0?'L':'R'
        pup.pose['legF'+side]=pup.pose['legB'+side]={pos:[0,-rise,0]}
        pup.pose['wing'+side]={rot:[2*sin(a),s*5*cos(a),s*4*sin(a-.4)]}
      }
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:4,pose}]})
    const names=['body','head','tail','wingL','wingR','legFL','legFR','legBL','legBR']
    if(!model.animations[0]?.frames.length) throw new Error('Empty Astragale Idle clip')
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)) throw new Error('Missing Astragale joint')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    if(model.joints.length!==9 || model.joints.some((j,i)=>j.name!==names[i] || j.parent!==(i===0?null:0)))
      throw new Error('Invalid Astragale joint hierarchy')
    const weights=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(skin.length!==mesh.points.length || skin.some(row=>!row.length ||
      row.some(([i,w])=>i<0 || i>=9 || !Number.isFinite(w) || w<0) ||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Incomplete Astragale skin')
    const feet=new Set()
    mesh.points.forEach(([x,y,z],i)=>{
      if(y!==0) return
      const leg='leg'+(z>0?'F':'B')+(x>0?'L':'R')
      if(skin[i].length!==1||names[skin[i][0][0]]!==leg||skin[i][0][1]!==1)
        throw new Error('Unstable Astragale hoof '+leg)
      feet.add(leg)
    })
    if(feet.size!==4) throw new Error('Floating Astragale hoof')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'astragale',name:'Astragale',seed:131,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
