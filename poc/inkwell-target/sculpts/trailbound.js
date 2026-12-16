const {fade,mix,strokes}=require('./starter-finish')
const {abs,max,min,hypot,cos,sin,PI}=Math

// Tiny islands can appear where the sampling grid just grazes a fur tip.
function connectedSurface({points,faces}) {
  const parent=points.map((_,i)=>i)
  function root(i) {
    while(parent[i]!==i) i=parent[i]=parent[parent[i]]
    return i
  }
  for(const [a,b,c] of faces) {
    const r=root(a)
    parent[root(b)]=parent[root(c)]=r
  }
  const counts=new Map()
  for(let i=0;i<points.length;i++) counts.set(root(i),(counts.get(root(i))||0)+1)
  const [main,size]=[...counts].sort((a,b)=>b[1]-a[1])[0]
  if(size<.99*points.length) throw new Error('Disconnected Trailbound part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,triangles:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i]))}
}

// Quadratic curves keep a full root and a swept point on each lock.
function curve(a,b,c) {
  return Array.from({length:7},(_,i)=>{
    const t=i/6
    return a.map((v,j)=>v*(1-t)**2+2*t*(1-t)*b[j]+t*t*c[j])
  })
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={},weightZones=[],tips=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.69,0])
    joint('head',[0,1.008,.369],'body',.188)
    joint('tail',[0,.778,-.402],'body',.142)
    for(const s of [1,-1]) joint(s>0?'earL':'earR',[s*.107,1.196,.365],'head',.102)
    for(const s of [1,-1]) joint(s>0?'legFL':'legFR',[s*.134,.683,.268],'body',.216)
    for(const s of [1,-1]) joint(s>0?'legBL':'legBR',[s*.121,.7,-.291],'body',.216)

    const coat=fur=>({r:[1,2,3,4],fur})
    function region(tag,s=1,k=.029) {
      const opts={...S.grp(k),tag,res:.024}
      const mirror=([x,y,z])=>[s*x,y,z]
      const ball=(p,r,fur)=>S.ball(mirror(p),r,coat(fur),opts)
      const tube=(path,r,end,fur)=>S.tube(path.map(mirror),r,end,coat(fur),opts)
      function lock(fur,r,a,b,c) {
        const path=curve(a,b,c).map(mirror)
        tips.push({tip:path.at(-1),base:path.at(-3)})
        S.tube(path,t=>.008+(r-.008)*(1-t)*(1+.49*t),0,coat(fur),{tag,res:.022})
      }
      return {ball,tube,lock,opts,mirror}
    }

    // High flank, deep rib basket and gently sloping withers.
    const trunk=region('body',1,.068)
    trunk.ball([0,.715,-.025],[.141,.142,.416])
    trunk.ball([0,.654,.183],[.173,.192,.262])
    trunk.ball([0,.694,-.282],[.159,.172,.191])
    trunk.ball([0,.683,.288],[.178,.233,.164])
    trunk.tube([[0,.735,.264],[0,.907,.322],[0,1.052,.395]],.176,.128,'neck')
    trunk.lock('belly',.089,[0,.553,.188],[0,.46,.153],[0,.451,.089])

    for(const s of [1,-1]) {
      const side=s>0?'L':'R', front='legF'+side, back='legB'+side
      const arm=region(front,s,.042), thigh=region(back,s,.044)
      // Offset the far paws along Z. The elbow sits behind the wrist.
      const f=s>0?.321:.385, h=s>0?-.578:-.363
      arm.ball([.12,.634,.27],[.091,.189,.117])
      arm.tube([[.12,.647,.309],[.127,.451,.28],[.136,.209,f-.016]],.083,.042)
      arm.tube([[.136,.222,f-.018],[.141,.155,f-.014],[.148,.069,f]],.045,.046)
      arm.lock('leg',.049,[.14,.552,.209],[.141,.46,.191],[.134,.437,.135])
      thigh.ball([.103,.639,-.311],[.103,.189,.154])
      const knee=s>0?-.35:-.257
      thigh.tube([[.11,.687,-.327],[.122,.528,knee+.032],[.132,.431,knee]],.114,.086)
      thigh.tube([[.132,.431,knee],[.139,.352,h+.071],[.145,.285,h-.011]],.087,.047)
      thigh.tube([[.145,.285,h-.011],[.15,.19,h-.012],[.16,.067,h]],.046,.041)
      thigh.lock('leg',.072,[.116,.638,-.391],[.149,.533,-.456],[.136,.5,-.514])
      thigh.lock('leg',.062,[.121,.555,-.365],[.148,.46,-.409],[.138,.426,-.484])
      for(const [tag,x,z] of [[front,.148,f],[back,.16,h]]) {
        const foot=region(tag,s,.009)
        foot.ball([x,.046,z+.011],[.067,.061,.075])
        for(const i of [-1,0,1])
          foot.ball([x+i*.05,.036,z+.075-.012*abs(i)],[.033,.051,.058])
      }
    }

    // Layer the long central bib over the shorter shoulder cape and nape.
    const bib=region('body',1,.044)
    bib.ball([0,.81,.354],[.185,.185,.159],'ruff')
    bib.lock('ruff',.124,[0,.777,.407],[0,.585,.451],[0,.436,.393])
    bib.lock('ruff',.101,[0,.891,.465],[0,.741,.566],[0,.563,.496])
    bib.lock('ruff',.069,[0,.972,.432],[0,.842,.563],[0,.72,.551])
    bib.lock('ruff',.1,[0,1.013,.277],[0,.871,.185],[0,.889,.04])
    bib.lock('ruff',.078,[0,1.033,.298],[0,.973,.223],[0,.988,.115])
    for(const s of [1,-1]) {
      const mane=region('body',s)
      mane.lock('ruff',.072,[.078,.809,.41],[.191,.667,.448],[.121,.553,.454])
      mane.lock('ruff',.06,[.052,.92,.433],[.153,.775,.537],[.091,.631,.501])
      mane.lock('ruff',.052,[.053,.987,.412],[.105,.903,.534],[.067,.798,.545])
      mane.lock('ruff',.081,[.119,.88,.363],[.218,.784,.401],[.191,.654,.386])
      mane.lock('ruff',.07,[.106,.959,.364],[.236,.906,.403],[.246,.802,.426])
      mane.lock('ruff',.083,[.127,.914,.315],[.21,.86,.25],[.257,.91,.16])
      mane.lock('ruff',.076,[.105,.904,.331],[.23,.838,.299],[.219,.754,.19])
      mane.lock('ruff',.075,[.069,.927,.24],[.159,.849,.159],[.189,.865,.059])
      mane.lock('ruff',.076,[.072,.989,.276],[.157,.913,.203],[.173,.963,.117])
      mane.lock('ruff',.058,[.091,1.049,.323],[.132,.977,.243],[.138,1.012,.181])
      mane.lock('saddle',.063,[.12,.796,.23],[.185,.75,.195],[.207,.663,.19])
    }

    const skull=region('head',1,.024)
    skull.ball([0,1.126,.416],[.151,.14,.155],'face')
    skull.tube([[0,1.116,.469],[0,1.079,.565],[0,1.062,.647]],.1,.053,'face')
    skull.ball([0,1.019,.559],[.079,.046,.111],'chin')
    skull.ball([0,1.008,.615],[.058,.033,.072],'chin')
    region('head').ball([0,1.065,.685],[.037,.028,.032],'nose')
    skull.lock('blaze',.036,[0,1.212,.511],[0,1.283,.503],[0,1.331,.413])
    skull.lock('blaze',.048,[0,1.236,.419],[0,1.272,.298],[0,1.292,.234])
    skull.lock('blaze',.05,[0,1.215,.347],[0,1.167,.264],[0,1.072,.236])
    for(const s of [1,-1]) {
      const head=region('head',s,.018)
      head.ball([.091,1.113,.504],[.063,.054,.062],'face')
      head.ball([.032,1.046,.609],[.042,.043,.088],'muzzle')
      head.tube([[.036,1.145,.55],[.073,1.154,.562],[.121,1.179,.539],[.146,1.169,.508]],.012,.007,'brow')
      head.lock('cheek',.057,[.091,1.056,.473],[.191,1.023,.394],[.224,1.081,.317])
      head.lock('cheek',.049,[.089,1.045,.437],[.162,.997,.391],[.194,1.018,.315])
      head.lock('mask',.042,[.117,1.096,.484],[.18,1.069,.414],[.195,1.112,.319])
      head.lock('blaze',.024,[.012,1.223,.495],[.046,1.273,.477],[.046,1.298,.421])

      const ear=region(s>0?'earL':'earR',s), tip=[.168,1.412,.177]
      const shell=S.tube(curve([.103,1.193,.363],[.164,1.284,.293],tip).map(ear.mirror),
        t=>.009+.075*(1-t)*(1+.54*t),0,coat('ear'),{hold:true})
      const inset=S.tube([[.124,1.236,.426],[.155,1.305,.348],[.166,1.37,.258]].map(ear.mirror),
        .068,.021,coat('ear'),{hold:true})
      S.join('cut',shell,inset,{...ear.opts,k:.013,r:.004})
      tips.push({tip:ear.mirror(tip),base:ear.mirror([.166,1.34,.258])})
      ear.lock('ear',.035,[.136,1.195,.346],[.19,1.173,.302],[.206,1.217,.239])
      ear.lock('ear',.031,[.157,1.255,.31],[.185,1.299,.27],[.185,1.352,.218])
      ear.lock('tuft',.031,[.105,1.19,.42],[.147,1.213,.432],[.155,1.275,.395])
      ear.lock('tuft',.021,[.128,1.199,.411],[.169,1.21,.396],[.179,1.233,.367])
    }

    // The dark inner curve carries the tail. Pale feathers wrap its outer edge.
    const tail=region('tail',1,.035)
    tail.tube([[0,.779,-.366],[0,.752,-.477],[0,.747,-.555],[0,.791,-.641],
      [0,.865,-.701],[0,.949,-.725],[0,1.029,-.709],[0,1.099,-.67]],
      t=>.055+.066*sin(t*2.14),0,'tail')
    tail.lock('plume',.116,[0,1.05,-.705],[0,1.351,-.565],[0,1.192,-.389])
    tail.lock('plume',.092,[0,1.04,-.766],[0,1.292,-.732],[0,1.326,-.572])
    tail.lock('plume',.102,[0,.915,-.737],[0,1.048,-.879],[0,1.194,-.845])
    tail.lock('plume',.098,[0,.826,-.649],[0,.793,-.815],[0,.989,-.911])
    tail.lock('plume',.081,[0,.758,-.595],[0,.691,-.75],[0,.798,-.848])
    tail.lock('plume',.065,[0,.738,-.532],[0,.652,-.61],[0,.674,-.746])
    tail.lock('tail',.061,[0,.743,-.454],[0,.706,-.512],[0,.638,-.582])
    tail.lock('tail',.057,[0,.768,-.493],[0,.789,-.582],[0,.922,-.582])
    for(const s of [1,-1]) {
      const fan=region('tail',s)
      fan.lock('tail',.054,[.041,.766,-.453],[.106,.714,-.607],[.105,.826,-.729])
      fan.lock('tail',.066,[.064,.839,-.657],[.117,1.036,-.763],[.079,1.148,-.598])
      fan.lock('plume',.063,[.079,.803,-.634],[.137,.881,-.797],[.091,1.075,-.789])
      fan.lock('plume',.061,[.065,1.008,-.722],[.126,1.192,-.674],[.064,1.227,-.512])
      fan.lock('plume',.042,[.078,1.107,-.656],[.094,1.202,-.57],[.049,1.176,-.468])
    }

    const period=3
    function pose(t,dt,pup) {
      const a=t*2*PI/period
      pup.pose.head={rot:[1.7*sin(2*a),3*sin(a),1.8*cos(a)]}
      pup.pose.tail={rot:[3*sin(2*a),11*sin(2*a-.4),4*cos(2*a)]}
      pup.pose.earL={rot:[2*sin(2*a),0,7*(.5+.5*sin(a))**16]}
      pup.pose.earR={rot:[2*sin(2*a-.6),0,-6*(.5+.5*sin(a-.6))**16]}
    }

    let mesh,field
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.31,-.045,-.97],max:[.31,1.48,.76]}, resolution=.0135
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(-y,field.sdf(x,y,z))
        return d<0?min(d,-.0002):max(d,.0002)
      },{bounds,resolution,method:'tetrahedra',maxCells:1250000}))
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(raw,{
        target:options.targetTriangles??14500,minNormal:.18,maxPairs:6000000})
      if(status!=='ok') throw new Error('Trailbound reduction failed: '+status)
      mesh=K.model.fromSculpt(S,{name:'Trailbound',fur:false,bounds,resolution,
        topology:{points,faces:triangles,closed:true}})
      mesh.points=mesh.points.map(p=>p.slice())
      // Narrow the sampled end caps along the last tangent of each lock.
      for(const {tip,base} of tips) {
        const axis=K.V.norm(K.V.sub(tip,base))
        for(const p of mesh.points) {
          const w=fade(.04,.007,K.V.dist(p,tip))
          if(!w) continue
          const d=K.V.dot(K.V.sub(p,tip),axis)
          for(let i=0;i<3;i++) p[i]+=w*(.017*axis[i]+.81*(tip[i]+d*axis[i]-p[i]))
        }
      }
      for(const p of mesh.points) if(p[1]<.004) p[1]=0
      mesh.sampleSurface=sampleSurface
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.71,-.1],dist:3.75,pitch:.105,yaw:.55}})
    for(const name in parts) parts[name].ids=tags[name]
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const clips=[{name:'Idle',duration:period,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Cell joints are internal to the sculpt. Keep the part joints in puppet order.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.some(i=>i<0)) throw new Error('Missing Trailbound joint')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(model.joints.length!==9 || skin.some(row=>!row.length ||
      row.some(([i,w])=>i<0 || i>=9 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Trailbound skin')
    model.meshes[0].weights=skin
    return model

    function sampleSurface(p,n) {
      const [X,y,z]=p,x=abs(X)
      const {material,tag}=field.surfaceAt(X,y,z)
      const {fur}=material
      const warp=B.n3(7*X,5*y,6*z)-.5
      const flow=x+.015*sin(11*y+6*z)+.021*warp
      const radial=hypot(z+.514,y-1.02)
      const brush=tag==='tail'?strokes(B,radial,y-z,flow):
        z<.19 && y>.48?strokes(B,y+.14*z+.02*warp,z,flow):
        strokes(B,flow,y,z+.035*sin(8*y))
      const h=y+.028*brush
      const cream=[234,195,148], tan=[207,144,83], chestnut=[160,76,35]
      const dark=[75,42,31], ink=[41,20,16]
      let c=cream,roughness=.8
      if(tag==='tail') {
        // Sweep the boundary around the curl, across the individual feathers.
        const angle=Math.atan2(y-1.02,-z-.514)
        const streak=zig(2.7*angle-17*radial+4*x+.09*warp)
        const band=.253-.078*fade(.029,1.24,angle)+.031*streak
        const edge=radial-band+.022*brush+.038*fade(.1,.025,x)
        const pale=fade(-.011,.012,max(edge,.18*(angle-1.22)))*fade(-.488,-.631,z+.46*max(0,.827-y))
        const brown=mix([101,45,24],[162,75,32],fade(.024,.129,x)+.11*brush)
        const outer=mix(tan,cream,fade(.704,1.091,h-.027*streak))
        c=mix(brown,outer,max(pale,fade(1.115,1.178,h+.092*(z+.615))))
      } else if(tag.startsWith('ear')) {
        const u=y-1.19
        const center=.119+.42*u-.94*u*u
        const cavity=.058-.221*u-abs(x-center)
        const inner=fade(.003,.016,cavity+.025*brush)*fade(.383,.408,z+.85*u)*fade(.004,.035,u)
        c=mix([99,41,23],chestnut,fade(1.414,1.193,h))
        c=mix(c,mix([241,175,103],[146,65,41],fade(1.23,1.35,h)),inner)
        if(fur==='tuft') c=tan
      } else if(tag==='head') {
        c=mix([126,51,25],[190,92,39],fade(.998,1.209,h))
        if(fur==='blaze' || fur==='cheek' || fur==='chin' || fur==='muzzle') c=cream
        if(fur==='brow') c=[82,35,18]
        if(fur==='face') {
          const width=.011+.036*fade(1.146,1.26,y)+.025*fade(1.124,1.058,y)
          const blaze=fade(width+.004,width-.004,x+.012*brush)*fade(.395,.466,z)
          const cheek=fade(1.094,1.077,h+.083*x-.014*zig(23*x+9*z))
          c=mix(c,cream,max(blaze,cheek))
          const blush=fade(1,.57,hypot((x-.127)/.028,(h-1.071+.51*(x-.127))/.019))
          c=mix(c,[236,121,56],blush*fade(.457,.514,z))
        }
        if(z>.488 && y>1.064 && fur!=='nose') {
          const u=(.747*(x-.092)-.665*(z-.564))/.042
          const v=(y-1.117)/.029
          const r=hypot(u,v-.38*u)
          c=mix(c,[81,35,18],.85*fade(1.57,.87,r))
          const e=eye(Math.sign(X),u,v)
          if(e) return e
        }
        if(z>.5 && y<1.064) {
          const lip=.998+2.45*(z-.637)**2+.012*fade(.009,.074,x)
          const line=fade(.0055,.001,abs(y-lip))*fade(.53,.55,z)
          const cleft=fade(.004,.001,x)*fade(.659,.677,z)*fade(.999,1.013,y)
          c=mix(c,ink,max(line,cleft))
        }
        if(fur==='nose') {
          c=mix([38,19,17],[88,52,35],fade(1.059,1.099,y))
          c=mix(c,[14,8,11],fade(1.1,.5,hypot((x-.022)/.01,(y-1.062)/.006)))
          c=mix(c,[221,173,127],.8*fade(1,.21,hypot((X+.009)/.016,(y-1.081)/.005))*fade(.701,.709,z))
          roughness=.27
        }
      } else if(fur!=='ruff' && fur!=='neck' && fur!=='belly') {
        const leg=tag.startsWith('leg'),front=z>0
        const flank=fade(.19,-.186,z)
        const ankle=front?.297:.434
        const fringe=zig(11*z+6*x+.18*sin(24*z)+1.4*y)
        const edge=leg?ankle+.07*fringe+.079*fade(.161,.09,x):.565+.082*flank-.035*fringe
        c=mix(cream,tan,fade(edge-.128,edge+.016,h))
        c=mix(c,chestnut,fade(edge-.019,edge+.015,h))
        const line=.693+.104*fade(-.068,-.32,z)+.026*fade(.11,.23,z)
        const jag=zig(-12*z-6*y+4*x+.19*sin(29*z+7*y))
        const saddle=fade(line-.011,line+.005,h+(.042+.016*sin(38*z))*jag-.11*x)
        c=mix(c,dark,fur==='saddle'?1:saddle)
        if(leg && y<.106) {
          const foot=front?(X>0?.321:.385):(X>0?-.578:-.363)
          const groove=abs(abs(x-(front?.148:.16))-.025)
          c=mix(c,[136,75,36],.76*fade(.009,.002,groove)*fade(.104,.045,y)*fade(.041,.092,z-foot))
        }
      }
      const open=d=>fade(0,d,field.sdf(X+d*n[0],y+d*n[1],z+d*n[2]))
      const ao=.59+.21*open(.034)+.2*open(.105)
      const ridge=fur==='ruff' ? .95+.089*cos(74*x+8*y+3*sin(19*y+9*z)) : 1
      const light=ao*ridge*(.807+.036*n[1]+.56*brush+.042*warp)*(.85+.15*fade(0,.085,y))
      return {color:c.map(v=>min(1,v*light/255)**2.2),normal:n,roughness,metallic:0,emission:[0,0,0]}
    }
  }
  return {id:'trailbound',name:'Trailbound',seed:38,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}

function zig(t) {
  const f=t-Math.floor(t)
  return min(f/.73,(1-f)/.27)
}

// Slanted lids frame a round iris. Catchlights follow the light across both eyes.
function eye(side,u,v) {
  const lid=v-.345*u
  const r=max(hypot(u,lid),lid+.29)
  if(r>1.07) return
  const iris=hypot((u+.065)/.83,v/1.09)
  const pupil=hypot((u+.093)/.389,(v-.05)/.684)
  let c=mix([139,51,7],[255,159,12],fade(.4,-.58,v))
  c=mix(c,[82,31,13],fade(.79,.99,iris))
  c=mix(c,[245,195,126],fade(.99,1.09,iris))
  c=mix(c,[26,13,12],max(fade(1.08,.91,pupil),fade(.88,1,r+.17*lid)))
  const glint=max(fade(.211,.123,hypot((u+.06)*side+.21,v-.235)),
    fade(.14,.061,hypot((u+.06)*side-.28,v+.417)))
  c=mix(c,[255,255,255],glint)
  const glow=.106*fade(1,.71,iris)*fade(.85,1.12,pupil)*fade(.35,-.47,v)
  return {color:c.map(v=>(v/255)**2.2),metallic:0,roughness:.24,
    emission:[glow+.23*glint,.39*glow+.23*glint,.23*glint]}
}
