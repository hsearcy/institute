const guardian=require('../guardian')
const guardianEye=require('./guardian-eye')
const {fade}=require('./starter-finish')
const {abs,min,max,sin,cos,atan2,hypot,PI}=Math

module.exports=kit=>{
  // Reduce before assigning part tags so the seams do not lock tiny triangles.
  const {KIT:K}=kit
  const model={...K.model,fromSculpt(source,options){
    const {points,faces}=options.topology
    const reduced=K.procedural.geometry.simplifyQEM({points,triangles:faces},
      {target:options.targetTriangles,minNormal:.62,maxPairs:7000000})
    if(reduced.status!=='ok') throw Error('Mothwick reduction failed: '+reduced.status)
    return K.model.fromSculpt(source,{...options,simplifyTopology:false,
      topology:{points:reduced.points,faces:reduced.triangles,closed:true}})
  }}
  const creature=guardian({...kit,KIT:{...K,model}},{
    name:'Mothwick',seed:83,triangles:14000,tetrahedra:true,resolution:.0138,res:.019,
    bounds:{min:[-.65,-.012,-.45],max:[.65,1.10,.355]},
    carve:(d,x,y,z)=>max(d,.032-y)
  },sculpt)
  const build=creature.model
  creature.model=(...args)=>{
    const result=build(...args), {points,weights}=result.meshes[0]
    // Flatten the small height differences left by reduction on each contact plane.
    for(const p of points) {
      if(p[1]<.105 && abs(p[0])>.085) p[1]=p[1]<.0325?0:(p[1]-.032)*.105/.073
      if(p[1]<.06 && abs(p[0])<.085) p[1]=.024+max(0,p[1]-.0325)*.036/.0275
    }
    for(const s of [1,-1]) {
      const sole=points.filter(([x,y])=>s*x>.085 && y===0)
      if(new Set(sole.map(String)).size<3) throw Error('Incomplete Mothwick sole')
    }
    if(result.joints.map(j=>j.name).join()!=='body,head,wingL,wingR,tail,legL,legR')
      throw Error('Invalid Mothwick skeleton')
    // Ease the head, wings and tail into the body so the folds stay open during Idle.
    points.forEach(([x,y,z],i)=>{
      const wing=fade(.213,.315,abs(x))
      const blend=[1,fade(.54,.625,y+.23*z),wing,wing,fade(.37,.27,y),1,1]
      const row=weights[i], root=row.find(([j])=>j===0)
      let transfer=0
      for(const pair of row) {
        const [j,w]=pair
        pair[1]*=blend[j]
        transfer+=w-pair[1]
      }
      if(root) root[1]+=transfer
      else if(transfer>0) row.push([0,transfer])
      weights[i]=row.filter(([,w])=>w!==0)
    })
    if(weights.some(row=>row.length>4 || row.some(([i,w])=>i<0 || i>=7 || !Number.isFinite(w) || w<0) ||
        abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw Error('Invalid Mothwick skin')
    return result
  }
  return creature
}

// Use the same rounded outline for the wing bevel and the border on both faces.
function outline(points) {
  const path=[]
  for(let i=0;i<points.length;i++) {
    const a=points[i],b=points[(i+1)%points.length]
    for(const t of [.18,.82]) path.push(a.map((v,k)=>v+t*(b[k]-v)))
  }
  const segments=path.map(([x,y],i)=>{
    const [u,v]=path[(i+1)%path.length], dx=u-x,dy=v-y
    return {x,y,dx,dy,len:dx*dx+dy*dy}
  })
  return (x,y)=>{
    let d=Infinity, inside=false
    for(const e of segments) {
      const u=x-e.x,v=y-e.y,t=min(1,max(0,(u*e.dx+v*e.dy)/e.len))
      d=min(d,(u-t*e.dx)**2+(v-t*e.dy)**2)
      if((v>0)!==(v>e.dy) && u<v*e.dx/e.dy) inside=!inside
    }
    return (inside?-1:1)*Math.sqrt(d)
  }
}

function sculpt({joint,ball,sweep,mix,fade,B}) {
  joint('body',[0,.365,0])
  joint('head',[0,.51,.055],.117)
  joint('wingL',[.145,.466,-.124],.072)
  joint('wingR',[-.145,.466,-.124],.072)
  joint('tail',[0,.284,-.106],.085)
  joint('legL',[.136,.216,0],.064)
  joint('legR',[-.136,.216,0],.064)

  const parts=[]
  function add(kind,shape) {
    parts.push({kind,shape})
    return shape
  }
  const fore=outline([[.096,.46],[.167,.56],[.28,.682],[.393,.777],[.484,.821],
    [.56,.831],[.602,.817],[.611,.777],[.601,.719],[.577,.671],[.568,.612],
    [.539,.57],[.528,.514],[.494,.468],[.438,.444],[.328,.443],[.166,.421]])
  const hind=outline([[.098,.46],[.295,.477],[.425,.447],[.47,.417],[.497,.359],
    [.486,.296],[.457,.25],[.452,.216],[.491,.176],[.501,.146],[.49,.126],
    [.468,.127],[.457,.142],[.451,.167],[.424,.191],[.396,.206],[.334,.191],[.279,.2],[.244,.227],
    [.205,.244],[.157,.307],[.124,.382]])
  const wingZ=(x,y,top)=>-.121-.31*(x-.145)-.17*(y-.47)+.044*sin(7*(x-.14))+(top?.009:-.017)
  const lampZ=-.119
  add('fur',ball('body',[0,.366,.003],[.178,.167,.149],.019))
  add('face',ball('head',[0,.649,.059],[.211,.169,.186],.021))
  add('face',ball('head',[0,.594,.105],[.218,.113,.161],.049))
  add('face',sweep('head',[[.04,.787,.073],[-.002,.819,.067],[-.022,.854,.058]],.048,.007,.012))
  add('face',sweep('head',[[0,.783,.084],[-.048,.805,.08],[-.073,.829,.083]],.039,.008,.01))

  const seam=(x,y)=>abs(sin(PI*(y+3.8*x*x-.248)/.061))
  const abdomen=add('abdomen',sweep('tail',[[0,.341,-.068],[0,.304,-.156],[0,.275,-.209],
    [0,.256,-.248],[0,.273,-.316]],t=>.011+.121*(1-t**1.02),0,.018))
  const belly=abdomen.sd
  abdomen.sd=(x,y,z)=>belly(x,y,z)+.0045*fade(.62,.03,seam(x,y))
  add('brass',sweep('tail',[[0,.282,-.277],[0,.232,-.27],[0,.197,-.236],
    [0,.176,-.163],[0,.187,lampZ],[0,.143,lampZ]],.015,.013,.004))
  function rib(x,y,z) {
    const a=atan2(x,z-lampZ),v=(y-.092)/.062
    return min(abs(sin(2.5*a+2.35*v)),abs(sin(2.5*a-2.35*v)))
  }
  const lamp=add('lamp',ball('tail',[0,.092,lampZ],[.068,.062,.068],.002))
  const globe=lamp.sd
  lamp.sd=(x,y,z)=>globe(x,y,z)-.004*fade(.58,.04,rib(x,y,z))*fade(.052,.042,abs(y-.092))
  for(const h of [.045,.144])
    add('brass',ball('tail',[0,h,lampZ],[.048,.014,.048],.002))

  add('ruff',ball('body',[0,.478,.017],[.161,.112,.149],.014))
  // Layer the collar all the way around, with longer locks at the breast.
  for(let i=0;i<18;i++) {
    const a=i*PI/9,u=sin(a),v=cos(a),dip=.091*max(0,v)**7+.051*max(0,-v)**6
    const lock=(r,h)=>[r*u*(1-3.8*max(0,.486-h)*abs(v)),h-dip,.021+r*v]
    add('ruff',sweep('body',[lock(.144,.544),lock(.18,.49),lock(.196,.469),
      lock(.202,.417-.012*cos(5*a))],t=>.008+.055*sin(.81+2.32*t),0,.012))
    add('ruff',sweep('body',[lock(.17,.522),lock(.205,.506),lock(.229,.469+.009*sin(7*a))],
      .048,.008,.01))
  }

  for(const s of [1,-1]) {
    const p=(x,y,z)=>[x*s,y,z], side=s>0?'L':'R',leg='leg'+side
    add('face',ball('head',p(.109,.646,.204),[.071,.077,.06],.039))
    add('face',sweep('head',[p(.165,.612,.079),p(.202,.596,.071),p(.232,.603,.058)],.043,.007,.014))
    add('ruff',sweep('body',[p(.065,.435,.216),p(.037,.399,.243),p(.003,.315,.225)],.046,.008,.007))
    add('fur',sweep('body',[p(.137,.407,.061),p(.138,.346,.106),p(.086,.286,.152)],.053,.035,.009))
    add('paw',sweep('body',[p(.084,.288,.155),p(.063,.255,.167)],.03,.022,.004))
    add('fur',ball(leg,p(.148,.195,-.014),[.064,.101,.079],.014))
    add('foot',sweep(leg,[p(.149,.147,-.012),p(.148,.074,-.006)],.037,.032,.007))
    add('foot',ball(leg,p(.148,.052,.014),[.037,.041,.049],.009))

    const shaft=[p(.073,.767,.151),p(.103,.85,.138),p(.175,.904,.124),
      p(.236,.948,.111),p(.254,1.009,.093),p(.242,1.036,.088),
      p(.219,1.049,.086),p(.196,1.045,.087),p(.186,1.029,.09),p(.193,1.017,.093)]
    add('plume',sweep('head',shaft,.017,.0125,.005))
    const tips=[[.181,.882],[.218,.907],[.252,.94],[.273,.979],[.258,1.016]]
    for(const [i,[u,v]] of tips.entries()) {
      const x=.095+.032*i,y=.839+.023*i,z=.138-.008*i
      add('plume',sweep('head',[p(x,y,z),p(x+.044-.002*i,y+.012,z),
        p(u-.014+.006*i,v-.023,z-.006),p(u,v,z-.012)],.021,.005,.004))
      add('plume',sweep('head',[p(x,y,z),p(x-.001,y+.038,z-.004),
        p(x+.026-.005*i,y+.075,z-.012)],.021,.005,.004))
    }
    for(const edge of [fore,hind]) {
      const top=edge===fore
      const wing=add(edge,ball('wing'+side,p(.345,top?.62:.32,-.207),.37,.006))
      wing.sd=(X,y,z)=>{
        const x=s*X, h=abs(z-wingZ(x,y,top))
        if(h>.08) return h-.03
        const d=edge(x,y)
        return hypot(max(0,d+.015),max(0,h-.004+.009*d))-.015
      }
    }
  }

  function sampleSurface([X,y,z],n) {
    const x=abs(X)
    let d=Infinity,next=Infinity,kind
    for(const {shape:{bc,br,sd},kind:k} of parts) {
      if((X-bc[0])**2+(y-bc[1])**2+(z-bc[2])**2>(br+.044)**2) continue
      const dist=sd(X,y,z)
      if(dist<d) { next=d; d=dist; kind=k }
      else next=min(next,dist)
    }
    const warp=B.n3(X*17,y*10,z*16)-.5
    const fuzz=B.n3(X*96+warp*3,y*33,z*89)-.5
    const light=.6*n[1]-.24*n[0]+.17*n[2]
    let shade=.96+.1*warp+.12*fuzz-(kind==='face'?.04:.29)*fade(.014,0,next-d)
    let c,emission=[0,0,0],metallic=0,roughness=.82
    if(kind===fore || kind===hind) {
      const top=kind===fore, edge=-kind(x,y)
      const dx=x-.122,dy=top?y-.451:.459-y
      const a=atan2(dy,dx)+.27*dx-.08*sin(10*dx)
      const wave=abs(sin((a-.037)*(top?16:12)))
      const vein=fade(.25,.045,wave*min(1,dx*4))
      const ink=[26,26,45],jade=[41,139,111],teal=[15,55,69]
      c=mix(teal,jade,fade(.07,.32,dx)*(.72+.28*wave))
      c=mix(c,teal,fade(.105,.056,edge)*.77)
      c=mix(c,ink,.73*vein)
      const margin=top?fade(.43,.55,x-.21*(y-.76)):fade(.443,.36,y)
      const band=.035*margin+.006+.003*wave
      const dot=hypot((edge-band-.026)/.013,(1-wave)*4.8)
      c=mix(c,[235,198,100],.78*fade(1.16,.72,dot)*margin)
      c=mix(c,[246,211,159],fade(band+.002,band-.003,edge)*margin*(1-.35*vein))
      c=mix(c,ink,fade(.012,.005,edge))
      const u=x-(top?.406:.324),v=top?y-.665:.319-y
      const h=(.79*u+.614*v)/(top?.092:.078),k=(.79*v-.614*u)/(top?.053:.048)
      const eye=hypot(h,k*(1+.64*h*h))
      c=mix(c,ink,fade(1.18,1.05,eye))
      c=mix(c,[135,67,26],fade(.89,.79,eye))
      const moon=fade(.66,.56,hypot(h*1.43,k))*fade(.39,.48,hypot((h-.148)*1.43,k-.185))
      c=mix(c,[255,212,68],moon)
      emission=[.32*moon,.155*moon,.012*moon]
      roughness=.58
    } else if(kind==='lamp') {
      const glow=fade(.16,.42,rib(X,y,z))*fade(.83,.72,abs(y-.092)/.062)
      c=mix([142,68,19],[255,210,76],glow)
      emission=[.58*glow,.329*glow,.044*glow]
      shade=1
      roughness=.31
    } else if(kind==='brass') {
      c=mix([148,68,19],[255,200,78],fade(-.7,.67,light))
      metallic=.54
      roughness=.32
    } else if(kind==='ruff') {
      c=mix([152,102,66],[250,221,169],fade(-.63,.46,light+.25*warp))
    } else if(kind==='plume') {
      const mid=y-.773-.73*x+.018*sin(17*x)
      const barbs=abs(sin(111*(x+y-1.55*abs(mid))))
      c=mix([143,68,19],[242,173,69],fade(-.65,.72,light+.2*barbs))
      shade*=1-(.32*fade(.45,.04,barbs)+.28*fade(.005,.002,abs(mid)))*fade(1.021,.98,y)
    } else {
      roughness=.72
      c=mix([54,36,65],[104,75,117],fade(-.66,.85,light+.25*warp))
      if(kind==='abdomen') {
        shade*=1-.42*fade(.31,.035,seam(x,y))
        c=mix(c,[228,154,80],.65*fade(.27,.168,y))
      }
      if(kind==='face' && z>.165) {
        const u=(x-.109)/.064,v=(y-.641)/.069
        const eye=guardianEye(Math.sign(X)*u,v,[150,65,15],[255,191,57],fade,mix,true)
        if(eye) return {...eye,normal:n}
        c=mix(c,[42,22,39],.72*fade(1.21,.98,hypot(u,v)))
        c=mix(c,[217,112,134],.48*fade(1,.1,hypot((x-.144)/.055,(y-.577)/.024)))
        const nose=fade(1.1,.76,hypot(x/.018,(y-.595-.19*x)/.01))
        const mouth=fade(.0065,.002,hypot(max(0,x-.05),y-.558-16*(x-.024)**2))
        c=mix(c,[29,14,33],max(nose,mouth))
      }
      if(kind==='paw'||kind==='foot') shade*=.83
    }
    return {color:c.map(v=>min(1,v*shade/255)**2.2),normal:n,roughness,metallic,emission}
  }

  function pose(t,dt,pup) {
    const a=t*2*PI/3,flutter=sin(3*a)
    pup.pose.head={rot:[2*sin(a),4*sin(a),2*cos(a)]}
    pup.pose.wingL={rot:[0,13*flutter,3*cos(3*a)]}
    pup.pose.wingR={rot:[0,-13*flutter,-3*cos(3*a)]}
    pup.pose.tail={rot:[5*sin(a),3*cos(a),0]}
  }
  return {sampleSurface,pose}
}
