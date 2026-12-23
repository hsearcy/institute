const { fade, mix, strokes } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI } = Math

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
  if(size<=points.length*.99) throw new Error('Disconnected Snowyn part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const {V}=K, resolution=.011
  const bounds={min:[-.46,-.04,-.41],max:[.46,1.06,.4]}
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(radius) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.33,0])
    joint('head',[0,.594,.116],.128)
    joint('tail',[0,.261,-.183],.129)
    for(const s of [1,-1]) joint(s>0?'wingL':'wingR',[s*.135,.46,-.024],.113)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.091,.181,0],.092)

    const coat={r:[1,2,3,4]}
    const ball=(tag,tone,p,r,grp)=>Object.assign(S.ball(p,r,coat,{tag,res:.02,...grp}),{tone})
    const sweep=(tag,tone,path,r,end,grp)=>Object.assign(S.tube(path,r,end,coat,{tag,res:.018,...grp}),{tone})

    function vane(tag,tone,rows,across=[1,0,0],group) {
      const start=rows[0].slice(0,3), tip=rows.at(-1).slice(0,3)
      const axis=V.norm(V.sub(tip,start)), normal=V.norm(V.cross(axis,across)), side=V.cross(normal,axis)
      const mid=V.lerp(start,tip,.5)
      const radius=max(...rows.map(r=>V.dist(r,mid)+max(r[3],r[4])))+.02
      const solid=ball(tag,tone,mid,radius,group)
      const stations=rows.map(r=>V.dot(V.sub(r,start),axis)), length=stations.at(-1)
      if(stations.some((v,i)=>i && v<=stations[i-1])) throw new Error('Reversed feather station')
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
        return max(cap,(hypot(u/w,v/h)-1)*min(w,h))
      }
      return solid
    }

    const down=S.grp(.047), face=S.grp(.023)
    ball('body','down',[0,.312,-.017],[.194,.177,.253],down)
    ball('body','down',[0,.403,.086],[.16,.158,.153],down)
    sweep('body','down',[[0,.443,.109],[0,.558,.126],[0,.665,.11]],.111,.066,down)
    ball('head','down',[0,.759,.114],[.163,.166,.166],face)
    ball('head','down',[0,.697,.14],[.142,.092,.136],face)
    for(const x of [-.016,.014]) {
      vane('head','down',[[x,.883,.16,.027,.02],[x,.919,.121,.032,.016],
        [x+.032,.945-x*.4,.076,.004,.004]])
    }
    vane('body','down',[[0,.544,.179,.044,.033],[0,.464,.224,.08,.03],
      [0,.393,.248,.066,.028],[0,.332,.242,.006,.005]])
    for(let i=-2;i<=2;i++){
      const x=.037*i, a=abs(i)
      vane('tail','tail',[[x*.6,.25,-.166,.039,.035],[x,.255,-.241,.045,.043],
        [x*1.11,.286-a*.014,-.298+a*.018,.033,.031],
        [x*1.28,.345-.032*a,-.355+.032*a,.006,.006]])
    }

    const bill=S.grp(.009)
    ball('head','bill',[0,.694,.269],[.046,.038,.051],bill)
    ball('head','bill',[0,.674,.298],[.069,.023,.063],bill)
    ball('head','bill',[0,.659,.294],[.055,.022,.054],bill)
    const gem=ball('head','gem',[0,.836,.26],.057)
    gem.sd=(x,y,z)=>{
      const v=.88*(y-.836)-.475*(z-.26), d=.475*(y-.836)+.88*(z-.26)
      return max(-d-.026,abs(x)+.58*abs(v)-.026,d+.62*abs(x)+.36*abs(v)-.023)
    }

    const primaries=[], coverts=[[],[]]
    for(const s of [1,-1]){
      const p=(x,y,z)=>[s*x,y,z]
      const wing=s>0?'wingL':'wingR', leg=s>0?'legL':'legR'
      const plume=(tag,tone,rows,across=[1,0,0])=>vane(tag,tone,
        rows.map(([x,...rest])=>[s*x,...rest]),p(...across))

      ball('head','down',p(.097,.699,.164),[.073,.066,.087],face)
      ball('head','eye',p(.08,.748,.243),[.042,.043,.039])
      plume('head','down',[[.126,.757,.14,.036,.028],[.157,.712,.11,.037,.018],
        [.172,.688,.077,.004,.004]],[0,0,1])
      // Keep the split tips clear of the skull above the common root.
      ball('head','crestRoot',p(.077,.881,.174),[.037,.036,.047])
      plume('head','crest',[[.044,.846,.231,.014,.014],[.062,.894,.207,.026,.02],
        [.089,.932,.178,.026,.021],[.096,.964,.134,.017,.014],[.083,1,.092,.004,.004]])
      plume('head','crest',[[.054,.856,.215,.014,.015],[.09,.898,.186,.024,.022],
        [.119,.917,.16,.016,.014],[.132,.943,.136,.004,.004]],[1,-1,0])
      plume('body','down',[[.038,.522,.165,.032,.024],[.075,.452,.208,.043,.03],
        [.086,.407,.222,.032,.026],[.064,.362,.221,.004,.006]])
      plume('body','down',[[.128,.445,.111,.044,.034],[.173,.36,.094,.055,.032],
        [.201,.296,.061,.04,.022],[.196,.24,.047,.005,.005]],[0,0,1])

      const shoulder=S.grp(.026)
      sweep(wing,'down',[p(.111,.46,-.014),p(.172,.487,-.063),
        p(.221,.546,-.092),p(.256,.547,-.114),p(.3,.521,-.152)],.05,.032,shoulder)
      // Fold the outer blades back. Short white coverts overlap both faces.
      for(let i=0;i<7;i++){
        const f=i/6, arch=sin(f*PI)
        const x=.13+.151*f, y=.469+.079*sin(2.28*f), z=-.032-.112*f
        const tx=.157+.244*f, ty=.349+.026*arch-.02*f, tz=-.123-.217*f
        const row=(t,w,h,offset=0)=>[x+(tx-x)*t+.017*sin(PI*t),y+(ty-y)*t+.017*sin(PI*t),
          z+(tz-z)*t+offset,w,h]
        const across=[1,0,-.63]
        const blade=plume(wing,'flight',[row(0,.033,.027),row(.43,.043,.031),row(.8,.032,.024),
          row(.94,.019,.015),row(1,.006,.006)],across)
        // Trace staggered scallops across the merged shoulder in front view.
        if(s>0){
          primaries.push(blade)
          for(const [layer,t] of [.49,.21].entries()){
            const [cx,cy]=row(t)
            coverts[layer].push({cx,cy,lean:.15+.5*f})
          }
        }
        for(const side of [1,-1]) {
          const r=(t,w,h)=>row(t,w,h,side*.027)
          plume(wing,'covert',[r(-.04,.023,.02),r(.2,.034,.027),
            r(.36,.029,.021),r(.51-.075*f,.006,.006)],across)
        }
      }
      ball(leg,'down',p(.091,.182,.003),[.064,.064,.083])
      const foot=S.grp(.012)
      sweep(leg,'foot',[p(.091,.153,0),p(.091,.067,.006),p(.099,.03,.026)],.021,.019,foot)
      ball(leg,'foot',p(.097,.022,.022),[.031,.026,.046],foot)
      vane(leg,'foot',[[.095,.021,.008,.018,.016],[.108,.018,.072,.056,.019],
        [.119,.014,.119,.07,.014],[.121,.013,.133,.018,.011]].map(([x,...r])=>[s*x,...r]),
        p(1,0,-.21),foot)
      for(const i of [-1,0,1]){
        const x=.124+i*.067, z=.156-.028*abs(i)-.016*i
        sweep(leg,'foot',[p(.099,.031,.026),p((x+.099)/2,.025,(z+.026)/2),
          p(x,.013,z)],.019,.013,foot)
      }
    }

    const field=S.modelSource().field
    // Move the outer feathers after reduction so their shared edges stay intact.
    const stretch=.22
    const wingForward=(x,y)=>.104*fade(.205,.42,x)
      +.012*fade(.222,.26,x)*fade(.39,.26,x)*fade(.5,.38,y)
    const wingRise=x=>.038*fade(.219,.324,x)-.016*fade(.33,.407,x)
    const tailDrop=(x,z)=>.026*fade(.21,.34,-z)*fade(.15,.1,x)
    function shoulderRise(x,y,inverse=false) {
      const lift=.014*fade(.06,0,abs(x-.24))
      // The raised shoulder has a longer ramp when tracing pigment back to the mesh.
      const ramp=inverse ? .056+lift : .056
      return lift*min(1,max(0,(y-.52)/ramp))
    }
    let mesh
    if(options) {
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=field.sdf(x,y,z)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1600000}))
      const target=options.targetTriangles??14000
      const reduced=K.procedural.geometry.simplifyQEM({points:raw.points,triangles:raw.faces},
        {target,minNormal:.18,maxPairs:6200000})
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      if(topology.faces.length!==target) throw new Error('Snowyn reduction failed '+reduced.status)
      // Each edge of a closed triangle mesh belongs to two faces.
      if(topology.points.length-topology.faces.length/2!==2) throw new Error('Snowyn surface has a tunnel')
      mesh=K.model.fromSculpt(S,{name:'Snowyn',bounds,resolution,topology,fur:false})
      const neighbors=mesh.points.map(()=>new Set())
      for(const f of mesh.faces) for(const i of f) for(const j of f) if(i!==j) neighbors[i].add(j)
      mesh.points=mesh.points.map((p,i)=>{
        const avg=[0,0,0]
        for(const j of neighbors[i]) for(let k=0;k<3;k++) avg[k]+=mesh.points[j][k]/neighbors[i].size
        const [x,y,z]=V.lerp(p,avg,.27)
        const span=abs(x)
        return [x+Math.sign(x)*stretch*max(0,span-.26),
          max(0,y-.012*fade(.04,.012,y))+wingRise(span)+shoulderRise(span,y)-tailDrop(span,z),
          z+wingForward(span,y)]
      })
      mesh.sampleSurface=sampleSurface
    }

    S.bake()
    const world=B.finish({cam:{target:[0,.5,0],dist:2.45,pitch:.1,yaw:.36}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/4, rise=.007*sin(2*a)
      pup.pose.body={pos:[0,rise,0]}
      pup.pose.head={rot:[2.8*sin(2*a-.5),8*sin(a),5*cos(a)]}
      pup.pose.tail={rot:[3*sin(2*a+.45),12*sin(3*a-.8),0]}
      for(const s of [1,-1]) {
        const side=s>0?'L':'R'
        pup.pose['leg'+side]={pos:[0,-rise,0]}
        pup.pose['wing'+side]={rot:[2*sin(2*a),s*6*cos(2*a),s*(5*sin(2*a-.4)+2*sin(8*a))]}
      }
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:4,pose}]})
    const names=['body','head','tail','wingL','wingR','legL','legR']
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||anchors.length!==7) throw new Error('Missing Snowyn joint')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:0}))
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map((tag,i)=>{
      const joint=names.indexOf(tag)
      if(!tag.startsWith('wing')) return [[joint,1]]
      const spread=fade(.117,.209,abs(mesh.points[i][0]))
      return [[joint,spread],[names.indexOf('body'),1-spread]]
    })
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,9)
    if(skin.length!==mesh.points.length || skin.some(row=>!row.length || row.some(([i,w])=>!names[i]||!Number.isFinite(w)||w<0)
      || abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Invalid Snowyn skin')
    model.meshes[0].weights=skin
    return model

    function sampleSurface([X,y,z],n) {
      // Sample pigment in the original feather coordinates.
      const x=abs(X)-max(0,abs(X)-.26)*stretch/(1+stretch)
      X=Math.sign(X)*x
      y+=tailDrop(x,z)-wingRise(x)
      y-=shoulderRise(x,y,true)
      z-=wingForward(x,y)
      const solid=field.renderSurface(X,y,z).body, {tone,tag}=solid
      const pearl=[243,241,238], sky=[139,201,237], mint=[80,216,192], frost=[179,132,225]
      let c=mix([194,190,215],pearl,fade(-.84,.36,n[1])), roughness=.68, emission=[0,0,0]
      let value=.75+.31*strokes(B,x,y,z)
      const finish=()=>({color:c.map(v=>max(0,min(1,v*value/255))**2.2),normal:n,roughness,metallic:0,emission})
      if((tag==='head' && z>.176 && tone==='down') || tone==='eye'){
        const u=(.86*(x-.086)-.51*(z-.255))/.04, v=(y-.749)/.041, r=hypot(u,v)
        c=mix(c,[250,163,182],.58*fade(1.12,.1,hypot((x-.112)/.047,(y-.694)/.026)))
        const ink=[38,24,57]
        const brow=fade(.16,.025,abs(v-1.8+.49*(u-.19)**2))*fade(.68,.18,abs(u-.19))
        c=mix(c,[110,88,129],.63*brow)
        const lash=fade(.18,.045,abs(v-.4-.59*(u-1)))*fade(1.59,1.19,u)*fade(.7,.94,u)
        c=mix(c,ink,max(lash,fade(1.23,1.06,r)*fade(-.52,.44,v)))
        if(r<1.02){
          const iris=hypot(u+.083,v)
          c=mix([93,59,138],[200,152,253],fade(-.18,-.88,v))
          c=mix(c,ink,fade(.75,.91,iris))
          c=mix(c,[29,16,50],fade(.601,.494,hypot(u+.085,v-.106)))
          c=mix(c,[252,240,255],fade(.89,.94,iris)*fade(.15,-.45,v))
          const glint=max(fade(.232,.14,hypot(Math.sign(X)*u+.29,v-.37)),
            fade(.122,.052,hypot(Math.sign(X)*u-.36,v+.39)))
          c=mix(c,[255,255,255],glint)
          emission=[.01+glint,.005+glint,.028+glint]
          roughness=.2
          value=1
          return finish()
        }
      }
      if(tone==='gem'){
        const v=(y-.836)*.88-(z-.26)*.475
        c=v>1.68*x?[234,255,255]:v< -1.68*x?[99,177,233]:X<0?[191,230,248]:[108,210,249]
        c=mix(c,[57,133,197],fade(.019,.026,x+.58*abs(v)))
        emission=[.12,.24,.34]
        roughness=.19
      } else if(tone==='bill'||tone==='foot'){
        c=mix([178,105,47],[228,167,89],fade(-.58,.85,n[1]))
        if(tone==='bill'){
          const gap=y-.663-.012*(x/.068)**2
          const nose=hypot((x-.021)/.005,(z-.302)/.008)
          c=mix(c,[104,53,31],max(fade(.005,.001,abs(gap)),fade(1.25,.61,nose)*fade(.69,.71,y)))
        }
        roughness=.46
      } else if(tone==='crestRoot'){
        c=mix(sky,mint,fade(.852,.907,y))
      } else if(['flight','tail','crest'].includes(tone)){
        const {t,u,w}=solid.sd(X,y,z,true)
        const edge=abs(u)/w, a=t+.05*edge
        const flight=tone==='flight'
        c=mix(pearl,flight?[188,229,247]:sky,fade(.03,.36,a))
        c=mix(c,mint,flight?fade(.51,.72,a):fade(.31,.57,a))
        c=mix(c,frost,flight?fade(.69,.92,a):fade(.59,.88,a))
        let seam=.52*fade(.52,.96,edge)
        if(flight){
          let first=Infinity, second=Infinity
          for(const blade of primaries){
            const distance=blade.sd(x,y,z)
            second=min(second,max(first,distance))
            first=min(first,distance)
          }
          seam=.76*max(seam,.68*fade(.009,.001,second-first))*fade(.25,.48,t)
        }
        c=mix(c,[82,65,122],seam)
        c=mix(c,pearl,.14*fade(.005,0,abs(u)))
      }
      let shade=1
      if(tag.startsWith('wing')){
        for(const [i,tips] of coverts.entries()){
          const width=i===0?.019:.016
          let hem=-Infinity
          for(const {cx,cy,lean} of tips){
            const dy=y-cy
            hem=max(hem,dy-.021*((x-cx+lean*min(.023,dy))/width)**2)
          }
          const end=tips.at(-1).cx
          const layer=fade(.15,.19,x)*fade(end+.017,end,x)*fade(.553,.533,y)
          const edge=fade(.007,.001,abs(hem))
          const ivory=mix([198,193,219],pearl,fade(0,.048,hem))
          c=mix(c,ivory,layer*fade(-.005,.005,hem))
          c=mix(c,[81,66,112],.47*layer*edge)
        }
        shade=fade(.55,.46,y)
      } else if(tag==='body'){
        shade-=.68*fade(.16,.21,z)*fade(.15,.1,x)*fade(.30,.355,y)
      }
      const d=field.sdf(X,y,z)
      const blocked=h=>fade(.92,.09,(field.sdf(X+h*n[0],y+h*n[1],z+h*n[2])-d)/h)
      const groove=shade*blocked(.019)
      c=mix(c,[71,52,99],.22*groove)
      value*=1-.23*groove-.16*shade*blocked(.052)
      return finish()
    }
  }
  return {id:'snowyn',name:'Snowyn',seed:83,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
