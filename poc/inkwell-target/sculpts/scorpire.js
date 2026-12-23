const { fade, mix, strokes, finish } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI } = Math

// A sliver at a pointed tip can straddle a single tetrahedron.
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
  if(size<.99*points.length) throw new Error('Detached Scorpire part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[], feet=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.36,-.09])
    joint('head',[0,.41,.147],.22)
    joint('tail',[0,.48,-.391],.15)
    for(const [part,x,y,z,r] of [['ear',.17,.331,.154,.11],['legF',.157,.314,.042,.1],['legB',.156,.33,-.211,.19]])
      for(const s of [1,-1]) joint(part+(s>0?'L':'R'),[s*x,y,z],r)
    // The cheek and front leg both meet the moving pincer socket.
    for(const side of ['L','R']) {
      const a='ear'+side
      for(const b of ['head','legF'+side]) weightZones.push({a,b,center:parts[a].pivot,radius:.125})
    }

    const coat=kind=>({kind,r:[1,2,3,4]})
    const ball=(tag,p,r,kind='clay',k=.012)=>S.ball(p,r,coat(kind),{tag,k,res:.018})
    const tube=(tag,path,r,end,kind='clay',k=.009)=>S.tube(path,r,end,coat(kind),{tag,k,res:.014})

    // Stations along the spine give each plate a bevel, raised ridge and swept tip.
    function plate(tag,kind,a,b,stations,k=.006) {
      const axis=K.V.sub(b,a), len=hypot(...axis), w=K.V.norm(axis)
      const u=K.V.norm(K.V.cross([0,w[2],-w[1]],w)), v=K.V.cross(w,u)
      const center=mix(a,b,.5)
      function section(t) {
        let i=1
        while(i<stations.length-1 && t>stations[i][0]) i++
        const l=stations[i-1], h=stations[i]
        const f=min(1,max(0,(t-l[0])/(h[0]-l[0])))
        return [l[1]+f*(h[1]-l[1]),l[2]+f*(h[2]-l[2]),(l[3]||0)+f*((h[3]||0)-(l[3]||0))]
      }
      const oct=(x,y)=>max(.924*x+.383*y,.383*x+.924*y)
      function distance(x,y,z) {
        const [r,h,d]=section(.5+z/len)
        return max(abs(z)-len*.5,(oct(abs(x)/r,abs(y-d)/h)-.924)*min(r,h))
      }
      function sample(res,emit) {
        for(let z=-len/2;z<=len/2;z+=res) {
          const [r,h,d]=section(.5+z/len)
          for(let t=0;t<2*PI;t+=res/max(r,h)) {
            const f=.924/oct(abs(cos(t)),abs(sin(t)))
            emit(r*cos(t)*f,h*sin(t)*f+d,z)
          }
        }
      }
      const radius=max(...stations.map(([t,r,h,d=0])=>hypot(len*(t-.5),max(r,h+abs(d)))))
      S.solid(center,radius+.015,distance,sample,{...coat(kind),center,w,len,section},{tag,k,res:.014,ax:[u,v,w]})
    }

    ball('body',[0,.364,-.102],[.205,.143,.387],'belly')
    ball('body',[0,.435,-.327],[.164,.134,.194],'belly',.046)
    for(const [z,y,r,h,l] of [[.185,.44,.222,.136,.217],[.02,.451,.205,.13,.177],
      [-.117,.472,.186,.121,.159],[-.24,.502,.159,.11,.139],[-.345,.543,.131,.099,.112]]) {
      plate('body','shell',[0,y,z],[0,y+.031,z-l],[
        [0,.72*r,h*.72],[.22,.99*r,h],[.82,r,1.02*h,-.021],[.95,.9*r,h,-.045],[1,.84*r,.92*h,-.043]])
    }

    const arc=[[0,.466,-.379],[0,.604,-.506],[0,.772,-.568],[0,.957,-.546],
      [0,1.112,-.454],[0,1.201,-.298],[0,1.216,-.102]]
    tube('tail',arc,.082,.054,'joint')
    for(let i=0;i<arc.length-1;i++) {
      const r=[.108,.091,.086,.085,.084,.089][i]
      plate('tail','cuff',arc[i],arc[i+1],[
        [0,.69*r,.7*r],[.15,r,r],[.69,r,.95*r],[.94,.88*r,r],[1,.73*r,.75*r]])
    }
    // The sting curves forward as the crystal narrows.
    plate('tail','sting',[0,1.26,0],[0,.897,0],[
      [0,.038,.054,-.061],[.17,.092,.108,-.039],[.44,.109,.106,.003],
      [.72,.05,.052,.036],[.89,.031,.036,.095],[1,.008,.016,.18]])

    ball('head',[0,.42,.247],[.197,.144,.161],'mask')
    ball('head',[0,.556,.176],[.108,.068,.089])
    plate('head','crest',[0,.399,.433],[0,.694,.095],[
      [0,.012,.014],[.24,.118,.05],[.53,.163,.075],[.73,.106,.057],[1,.006,.007]])
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', arm='ear'+side
      const p=(x,y,z)=>[s*x,y,z]
      const points=rows=>rows.map(row=>p(...row))
      tube('head',points([[.03,.45,.388],[.122,.526,.332],[.174,.551,.276],[.208,.604,.197]]),
        t=>.007+.043*sin(PI*(.21+.79*t)),0,'clay',.018)
      tube('head',points([[.121,.39,.332],[.181,.41,.268],[.232,.455,.198]]),.035,.009)
      ball('head',p(.078,.347,.373),[.047,.044,.042])
      tube('head',points([[.085,.347,.39],[.079,.302,.426],[.058,.275,.449],[.031,.258,.456]]),
        t=>.006+.029*(1-t*t),0,'fang')
      tube('head',points([[.022,.363,.387],[.016,.313,.419]]),.018,.007,'joint')

      const elbow=p(.302,.365,.224)
      ball(arm,p(.166,.332,.19),[.058,.06,.061],'joint')
      tube(arm,[p(.133,.325,.146),p(.218,.311,.174),elbow],.05,.055,'joint')
      tube(arm,[p(.209,.312,.172),p(.287,.36,.215)],.054,.061)
      tube(arm,[elbow,p(.405,.304,.361)],.055,.068)
      plate(arm,'palm',p(.413,.313,.266),p(.394,.241,.522),[
        [0,.081,.083],[.34,.143,.131],[.68,.15,.142],[1,.094,.09]],.015)
      tube(arm,points([[.409,.323,.427],[.456,.365,.369],[.495,.467,.308]]),.096,.008,'clay',.025)
      tube(arm,points([[.479,.258,.439],[.534,.279,.398],[.577,.326,.357]]),.064,.006,'clay',.019)
      tube(arm,points([[.379,.282,.486],[.336,.292,.558],[.27,.278,.629],[.225,.25,.68],[.192,.203,.715]]),
        t=>.006+.049*(1-t**1.38),0,'jaw')
      tube(arm,points([[.42,.211,.469],[.393,.166,.539],[.349,.141,.606],[.288,.128,.665],[.212,.147,.715]]),
        t=>.007+.054*(1-t**1.54),0,'jaw')
      for(const [x,y,z] of [[.343,.182,.608],[.302,.16,.651],[.283,.238,.616]])
        ball(arm,p(x,y,z),.02,'jaw',.005)

      for(const [row,z,kx,kz,tx,tz] of [[0,.052,.406,.078,.618,.181],
        [1,-.123,.443,-.168,.525,-.205],[2,-.263,.368,-.395,.441,-.571]]) {
        const leg=(row?'legB':'legF')+side
        const hip=p(.179,.31+.015*row,z), knee=p(kx,.406+.018*row,kz)
        const ankle=p(tx-.023,.225,tz*.91), heel=p(tx,.041,tz)
        ball(leg,hip,.064,'joint')
        for(const [a,b,r] of [[hip,knee,.049],[knee,ankle,.045],[ankle,heel,.034]]) {
          tube(leg,[a,b],r*.8,r*.77,'joint')
          tube(leg,[mix(a,b,.13),mix(a,b,.43),mix(a,b,.87)],t=>r*(.79+.24*sin(PI*t)),0)
        }
        const toe=p(tx+.055,.021,tz+(row?-.027:.044))
        tube(leg,[heel,mix(heel,toe,.55),toe],.037,.012)
        feet.push(heel)
      }
    }

    let field, mesh
    function sampleSurface([X,y,z],n,ao) {
      const x=abs(X), {material:m}=field.surfaceAt(X,y,z), {kind}=m
      const light=fade(-.88,.82,n[1]+.24*n[2])
      let c=mix([98,37,37],[176,77,57],light), roughness=.36, emission=[0,0,0]
      let shade=1
      if(m.center) {
        const t=.5+K.V.dot(K.V.sub([X,y,z],m.center),m.w)/m.len
        shade*=.55+.45*fade(.006,.143,min(t,1-t))
        if(kind==='shell' || kind==='cuff') {
          const purple=mix([44,31,62],[99,75,128],light)
          c=kind==='shell'?purple:mix(purple,c,fade(.4,.64,abs(n[0]))*fade(.57,.81,y))
          c=mix(c,[247,189,169],.28*fade(.047,.005,abs(t-.83)))
        } else if(kind==='sting') {
          const [r,h,d]=m.section(t)
          const facet=x/r-abs(z-d)/h, ridge=t-.51+.21*abs(facet)
          const edge=fade(.07,0,min(abs(facet)*.45,abs(ridge),x/r*.67))
          const gold=fade(.26,.68,t-.09*abs(facet)), tip=fade(.59,.97,t)
          c=mix([112,62,167],mix([248,144,19],[255,240,120],tip),gold)
          c=mix(c,[255,239,193],.61*edge)
          shade=(facet>0?.7:1)*(ridge>0?.86:1)
          emission=[.022+.39*gold+.33*tip+.11*edge,.009+.114*gold+.42*tip+.052*edge,.073*(1-gold)]
          roughness=.21
        } else if(kind==='crest') {
          c=mix(c,[255,194,139],.46*fade(.009,0,x))
          shade*=1-.36*fade(.024,.003,abs(t-.405-.56*x))
        } else if(kind==='palm') {
          c=mix(c,[217,107,77],.63*fade(.014,0,abs(y-.287-.56*(z-.431))))
        }
      } else if(kind==='belly') {
        c=mix([128,84,72],[189,148,119],light)
        shade*=1-.28*fade(.83,1,cos(47*(z-.92*y+1.54*x*x)))
      } else if(kind==='joint') c=[89,41,47]
      else if(kind==='fang'||kind==='jaw') {
        c=mix([19,16,23],[52,50,58],light)
        roughness=.21
        if(kind==='jaw') {
          const green=fade(.631,.769,z+.39*(.294-x)+.058*n[1]*Math.sign(.21-y))
          c=mix(c,[130,250,53],green)
          emission=[.08*green,.62*green,.011*green]
        }
      } else if(kind==='mask') {
        const u=(Math.atan2(x,z-.247)-.59)/.312
        const v=(y-.435-.03*u)/.028
        const eye=abs(u)**1.5+v*v
        c=mix([83,26,28],c,fade(.7,2.8,eye))
        if(z>.295 && eye<1.65) {
          const heat=fade(1,.62,eye)
          c=mix([46,17,23],[255,219,33],heat)
          emission=[heat,.74*heat,.034*heat]
        }
      }
      const wash=.967+.54*strokes(B,x,y+.25*z,z-.3*y)
      return {color:c.map(v=>min(1,v*wash*shade*ao/255)**2.2),normal:n,roughness,metallic:0,emission}
    }

    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.705,-.045,-.705],max:[.705,1.365,.765]},resolution=.015
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=field.sdf(x,y,z)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:900000}))
      const target=options.targetTriangles??14500
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.32,maxPairs:6800000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Scorpire reduction failed: '+status)
      mesh=K.model.fromSculpt(S,{name:'Scorpire',fur:false,bounds,resolution,
        topology:{points,faces:triangles,closed:true}})
      finish(mesh,field,sampleSurface,()=>0)
      for(const [a,,b] of feet) {
        if(!mesh.points.some(([x,y,z])=>y===0 && hypot(x-a,z-b)<.08))
          throw new Error('Ungrounded Scorpire foot')
      }
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.64,0],dist:3.2,pitch:.12,yaw:.55}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3, rise=.009*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      for(const name of ['legFL','legFR','legBL','legBR']) pup.pose[name]={pos:[0,-rise,0]}
      pup.pose.head={rot:[2*sin(a)+4*(.5+.5*cos(a))**8,4*sin(a),0]}
      pup.pose.tail={rot:[3*sin(a-.46),3*cos(a),2*sin(a)]}
      pup.pose.earL={rot:[3*sin(a+.7),1.8*cos(a),0]}
      pup.pose.earR={rot:[3*sin(a-.7),-1.8*cos(a),0]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const clips=[{name:'Idle',duration:3,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.length!==9 || anchors.some(i=>i<0)) throw new Error('Missing Scorpire joint')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    model.meshes[0].weights=skin
    if(skin.some(row=>!row.length || row.some(([i,w])=>i<0 || i>=9 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Scorpire skin')
    return model
  }
  return {id:'scorpire',name:'Scorpire',seed:44,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
