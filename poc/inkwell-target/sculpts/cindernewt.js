const { fade, mix, strokes } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI } = Math

// Keep only the component attached to the torso, as in guardian.js.
function connectedSurface({points,faces}) {
  const parents=points.map((_,i)=>i)
  function root(i) {
    while(parents[i]!==i) i=parents[i]=parents[parents[i]]
    return i
  }
  for(const [a,b,c] of faces) {
    const r=root(a)
    parents[root(b)]=r
    parents[root(c)]=r
  }
  const counts=new Map()
  for(let i=0;i<points.length;i++) counts.set(root(i),(counts.get(root(i))||0)+1)
  const [main,size]=[...counts].sort((a,b)=>b[1]-a[1])[0]
  if(size<points.length*.99) throw new Error('Disconnected Cindernewt part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const coat=kind=>({r:[1,2,3,4],kind}), res=.015
    const ball=(tag,p,r,k=.03,kind=tag)=>S.ball(p,r,coat(kind),{tag,k,res})
    const sweep=(tag,p,r,end,k=.02,kind=tag)=>S.tube(p,r,end,coat(kind),{tag,k,res})
    const parts={}, weightZones=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.27,0])
    joint('head',[0,.476,.238],'body',.175)
    joint('tail',[0,.247,-.198],'body',.14)
    for(const s of [1,-1]) joint(s>0?'earL':'earR',[s*.172,.815,.228],'head',.057)
    for(const s of [1,-1]) joint(s>0?'legFL':'legFR',[s*.14,.303,.195],'body',.132)
    for(const s of [1,-1]) joint(s>0?'legBL':'legBR',[s*.141,.244,-.137],'body',.137)

    ball('body',[0,.261,-.012],[.221,.197,.31])
    ball('body',[0,.293,.177],[.202,.205,.203],.056)
    sweep('body',[[0,.326,.198],[0,.421,.231],[0,.553,.26]],.185,.168,.061)
    ball('head',[0,.679,.302],[.26,.201,.239],.048)
    ball('head',[0,.602,.346],[.292,.136,.231],.048)
    ball('head',[0,.603,.48],[.198,.069,.142],.029)
    ball('head',[0,.544,.419],[.233,.1,.185],.036)

    for(const s of [1,-1]) {
      const side=s>0?'L':'R', front='legF'+side, back='legB'+side
      ball('head',[s*.131,.703,.414],[.115,.099,.118],.032)
      sweep('head',[[s*.076,.717,.514],[s*.096,.759,.506],[s*.145,.785,.481],
        [s*.197,.773,.456],[s*.223,.739,.42]],.023,.025,.023)
      sweep('ear'+side,[[s*.166,.811,.237],[s*.188,.858,.203],[s*.208,.908,.165]],
        t=>.059-.047*t**1.45,0,.009)

      // The leading edge and two ribs stand proud of the scalloped membrane.
      const ax=[[s*.8,0,-.6],[0,1,0],[s*.6,0,.8]]
      const wing=(u,v)=>[s*(.124+.8*u),.44+v,.038-.6*u]
      const outline=[[-.02,.012],[.052,.018],[.105,.067],[.154,.044],[.203,.01],
        [.25,-.046],[.27,-.084],[.226,-.059],[.186,-.054],[.155,-.061],
        [.128,-.086],[.108,-.062],[.073,-.05],[.018,-.067]]
      sweep('body',[[s*.09,.385,.053],wing(.013,.003),wing(.055,.01)],.054,.026,.012,'rim')
      S.extrude([outline],wing(0,0),.033,coat('wing'),{tag:'body',ax,res,rd:.007,k:.012})
      sweep('body',[wing(0,.019),wing(.059,.027),wing(.102,.071),wing(.155,.05),
        wing(.207,.008),wing(.245,-.038),wing(.266,-.079)],.024,.009,.005,'rim')
      for(const u of [.03,.128])
        sweep('body',[wing(.104,.052),wing(.059+.46*u,-.009),wing(u,u>.1?-.075:-.055)],
          .021,.013,.004,'wing')

      sweep(front,[[s*.14,.318,.206],[s*.191,.252,.19],[s*.223,.157,.168]],.091,.069,.033)
      sweep(front,[[s*.223,.159,.167],[s*.21,.113,.201],[s*.191,.052,.239]],.069,.05,.017)
      sweep(back,[[s*.139,.257,-.154],[s*.207,.203,-.127],[s*.253,.151,-.105]],.107,.084,.04)
      sweep(back,[[s*.253,.15,-.105],[s*.26,.103,-.16],[s*.262,.046,-.188]],.066,.052,.019)
      for(const [tag,x,z,angle] of [[front,.19,.252,.04],[back,.266,-.172,.66]]) {
        ball(tag,[s*x,.033,z],[.072,.05,.072],.014)
        for(const i of [-1,0,1]) {
          const a=angle+.732*i
          const toe=(d,h)=>[s*(x+d*sin(a)),h,z+d*cos(a)]
          sweep(tag,[toe(.035,.033),toe(.068,.025),toe(i?.091:.104,.014)],.033,.019,.006,'toe')
        }
      }
    }

    const arc=[[0,.257,-.164],[-.022,.229,-.258],[-.06,.214,-.338],
      [-.105,.217,-.428],[-.173,.241,-.51],[-.224,.281,-.569],
      [-.262,.333,-.605],[-.282,.391,-.622],[-.289,.432,-.628]]
    const tail=sweep('tail',arc,t=>.138-.054*t-.064*t*t,0,.04)
    const fire=(x,y,z)=>[x-.289,y,z-.628]
    ball('tail',fire(0,.467,0),[.072,.068,.066],.008,'flame')
    sweep('tail',[fire(.003,.485,0),fire(.02,.536,.013),fire(.013,.574,.006),
      fire(-.013,.607,-.018),fire(-.004,.649,-.01)],.049,.007,.014,'flame')
    for(const s of [1,-1])
      sweep('tail',[fire(s*.026,.451,-s*.026),fire(s*.054,.49,-s*.042),
        fire(s*.061,.518,-s*.05),fire(s*.052,.565+s*.014,-s*.044)],.032,.007,.009,'flame')

    const field=S.modelSource().field, {sdf}=field
    let mesh
    if(options) {
      const bounds={min:[-.424,-.036,-.739],max:[.397,.956,.656]}, resolution=.011
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(-y,sdf(x,y,z))
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:900000}))
      const target=options.targetTriangles??14000
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:5500000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Cindernewt reduction failed: '+status)
      mesh=K.model.fromSculpt(S,{name:'Cindernewt',fur:false,bounds,resolution,
        topology:{points,faces:triangles,closed:true}})
      // Relax sharp folds left by decimation before the joints bend them.
      const neighbors=points.map(()=>[])
      for(const [a,b,c] of triangles) {
        neighbors[a].push(points[b])
        neighbors[b].push(points[c])
        neighbors[c].push(points[a])
      }
      mesh.points=points.map((p,i)=>p[1]<.008?p:K.V.lerp(p,K.V.mul(neighbors[i].reduce(K.V.add),1/neighbors[i].length),.33))
      const top=max(...mesh.points.map(p=>p[1]))
      mesh.points=mesh.points.map(([x,y,z])=>[x,y<.003?0:y+(.92-top)*fade(.86,top,y),z])
      mesh.sampleSurface=sampleSurface
    }

    const ink=[60,26,21]
    function sampleSurface([X,y,z],n) {
      const x=abs(X), {material:{kind}}=field.surfaceAt(X,y,z)
      const wash=B.n3(X*9,y*10,z*8)-.5
      const brush=strokes(B,x+.013*wash,y+.4*z,z+.3*x)
      const light=n[1]+.19*n[2]+.15*wash
      const ivory=mix([216,192,156],[235,221,194],fade(-.94,.12,light))
      let c=mix([157,65,40],[200,92,58],fade(-.86,.08,light))
      c=mix(c,[222,123,82],fade(.09,.95,light))
      let roughness=.59, emission=[0,0,0]
      function paint(value=1) {
        return {color:c.map(v=>min(1,v*value/255)**2.2),normal:n,metallic:0,roughness,emission}
      }
      if(kind==='flame') {
        const h=y+.013*sin(75*X+49*z)+.012*sin(82*z-33*X)+.025*brush
        const gold=fade(.556,.434,h), core=fade(.473,.419,h)
        c=mix(mix([240,104,34],[255,208,74],gold),[255,243,184],core)
        emission=[.55+.45*core,.045+.19*gold+.35*core,.004+.2*core]
        return paint()
      }
      if(kind.startsWith('ear')||kind==='wing') {
        const facet=.6*n[1]+.45*n[2]+.27*cos(5*Math.atan2(x-.184,z-.21))
        c=mix([49,41,41],[85,77,77],fade(-.9,.96,facet))
        roughness=.41
      } else if(kind==='rim') {
        c=mix([96,42,31],[198,89,59],fade(-.62,.69,light))
      } else if(kind==='tail') {
        const t=tail.along(X,y,z)
        c=mix(c,ivory,fade(-.33,-.41,n[1]+.41*t*t))
        c=mix(c,[255,155,52],fade(.8,1,t))
      } else if(kind==='body') {
        const bib=max(fade(.227,.213,y+.39*x),fade(.132,.172,z-.79*x))
        const band=y-.39*hypot(x,.055)+.035*z
        const seam=max(fade(.009,.001,abs(band-.263)),fade(.009,.001,abs(band-.356)))
        c=mix(c,mix(ivory,[197,128,78],.54*seam),bib)
      } else if(kind==='head') {
        // Project onto the rounded eye socket so the lower rim clears the snout.
        const u=(Math.atan2(x-.115,z-.395)-.535)/.656, v=(y-.706)/.065
        const r=hypot(u-.065*v,v), edge=max(r-1,-.88-v-.08*u,(z-.54)*42)
        if(z>.385 && x>.043) {
          c=mix(c,[113,43,23],.72*fade(1.32,.95,r))
          if(edge<.085) {
            const gaze=u+.215, iris=hypot(gaze/.719,(v+.026)/.984)
            const pupil=hypot(gaze/.46,(v-.077)/.661)
            c=mix([255,201,65],[168,75,15],fade(-.64,.8,v))
            c=mix(c,mix([255,156,21],[87,34,12],fade(-.83,.32,v)),fade(1,.87,iris))
            c=mix(c,[38,17,12],fade(1.1,.89,pupil))
            c=mix(c,ink,fade(-.16,.013,edge+.055*v))
            const du=Math.sign(X)*gaze
            const flash=max(fade(.195,.099,hypot(du+.166,v-.32)),fade(.117,.073,hypot(du-.232,v+.33)))
            c=mix(c,[255,255,246],flash)
            emission=[.36*flash,.35*flash,.33*flash]
            roughness=.21
            return paint()
          }
        }
        const q=x+.49*(.62-z)
        const lip=.578-.024*sin(11*q)**2+.013*fade(.212,.287,q)-.013*fade(.287,.323,q)
        const chin=min(fade(lip+.004,lip-.006,y),fade(.339,.301,q)+fade(.496,.429,y))
        c=mix(c,ivory,min(1,chin)*fade(.21,.33,z))
        c=mix(c,ink,fade(.319,.297,q)*fade(.32,.4,z)*fade(.007,.002,abs(y-lip)))
        const pit=hypot((x-.045)/.011,(y-.634-.5*(x-.045))/.007)
        c=mix(c,ink,fade(1.18,.59,pit)*fade(.574,.598,z))
        if(x>.214 && z>.314) for(const i of [0,1]) {
          const a=.49*(x-.259)-.872*(z-.449+i*.018)
          const b=y-(i?.578:.637)-(i?-.24:.42)*a
          const d=hypot(a/(i?.041:.052),b/.016)
          const gold=fade(1.04,.75,d)
          c=mix(c,[156,61,22],fade(1.38,.96,d))
          c=mix(c,mix([246,189,74],[255,236,135],fade(.82,0,d)),gold)
          emission=[.16*gold,.08*gold,.01*gold]
        }
      } else if(kind==='toe') {
        c=mix(c,[244,148,101],.72*fade(.041,.011,y))
      }
      const open=d=>fade(0,d,sdf(X+d*n[0],y+d*n[1],z+d*n[2]))
      const ao=.64+.21*open(.028)+.15*open(.081)
      return paint(ao*(.79+.36*brush+.065*wash))
    }

    S.bake()
    const world=B.finish({cam:{target:[0,.46,0],dist:2.9,pitch:.12,yaw:.63}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3, rise=.008*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      for(const name of ['legFL','legFR','legBL','legBR']) pup.pose[name]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.7*sin(2*a),4*sin(a),1.3*sin(a)]}
      pup.pose.tail={rot:[3*sin(2*a),9*sin(a),2*sin(2*a)]}
      pup.pose.earL={rot:[0,0,7*(.5+.5*sin(a))**16]}
      pup.pose.earR={rot:[0,0,-7*(.5+.5*sin(a-.43))**16]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const clips=[{name:'Idle',duration:3,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Strip cell bones and use the same anchor order for parents, keys and skin.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.some(i=>i<0)) throw new Error('Missing Cindernewt joint')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    // The curved tail meets the right thigh directly, outside the body seam.
    weightZones.push({a:'tail',b:'legBR',center:[-.15,.23,-.25],radius:.13})
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,12)
    for(const [i,p] of mesh.points.entries()) if(p[1]<.03) skin[i]=weights[i]
    model.meshes[0].weights=skin
    if(model.joints.length!==9 || skin.some(row=>!row.length ||
      row.some(([i,w])=>i<0 || i>=9 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Cindernewt skin')
    return model
  }
  return {id:'cindernewt',name:'Cindernewt',seed:61,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
