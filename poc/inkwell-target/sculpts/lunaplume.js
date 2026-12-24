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
  if(size<=.99*points.length) throw new Error('Disconnected Lunaplume part ('+(size/points.length).toFixed(3)+')')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const {V}=K, resolution=.014
  const bounds={min:[-.684,-.048,-.708],max:[.684,1.56,.552]}
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.61,0])
    joint('head',[0,1.091,.15],.14)
    joint('tail',[0,.625,-.209],.184)
    for(const s of [1,-1]) joint(s>0?'wingL':'wingR',[s*.157,.716,.081],.186)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.089,.432,.014],.129)

    const coat={r:[1,2,3,4]}
    const ball=(tag,tone,p,r,grp)=>Object.assign(S.ball(p,r,coat,{tag,res:.02,...grp}),{tone})
    const sweep=(tag,tone,path,r,end,grp)=>Object.assign(S.tube(path,r,end,coat,{tag,res:.018,...grp}),{tone})

    function vane(tag,tone,rows,across=[1,0,0]) {
      const start=rows[0].slice(0,3), tip=rows.at(-1).slice(0,3)
      const axis=V.norm(V.sub(tip,start)), normal=V.norm(V.cross(axis,across)), side=V.cross(normal,axis)
      const mid=V.lerp(start,tip,.5)
      const radius=max(...rows.map(r=>V.dist(r,mid)+max(r[3],r[4])))+.02
      const solid=ball(tag,tone,mid,radius)
      const stations=rows.map(r=>V.dot(V.sub(r,start),axis)), length=stations.at(-1)
      if(stations.some((v,i)=>i && v<=stations[i-1])) throw new Error('Reversed '+tone+' station')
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
        if(paint) return {u:u/w,t:d/length}
        const fold=.42
        return max(cap,abs(u)+.35*w/h*abs(v)-w,abs(v)+fold*h/w*abs(u)-h)
      }
      return solid
    }

    const down=S.grp(.044)
    ball('body','torso',[0,.586,-.043],[.188,.211,.313],down)
    ball('body','torso',[0,.675,.134],[.18,.222,.198],down)
    ball('body','torso',[0,.758,.211],[.129,.161,.137],down)
    sweep('body','torso',[[0,.78,.225],[0,.865,.224],[0,.965,.17],[0,1.045,.134],
      [0,1.114,.15],[0,1.174,.226]],t=>.064+.047*(1-t)**3,0,down)
    for(let i=-2;i<=2;i++) {
      const y=.564+.043*abs(i), z=.319-.012*abs(i)
      sweep('body','bib',[[.029*i,.778,z-.055],[.037*i,y+.094,z],[.038*i,y,z-.023]],.062,.011)
    }
    const face=S.grp(.026)
    ball('head','face',[0,1.193,.238],[.107,.102,.143],face)
    ball('head','face',[0,1.161,.294],[.089,.071,.101],face)
    vane('head','bill',[[0,1.161,.334,.056,.035],[0,1.141,.385,.047,.038],
      [0,1.12,.43,.032,.023],[0,1.079,.5,.005,.006]])
    const crest=S.grp(.012)
    sweep('head','crest',[[0,1.238,.354],[0,1.293,.279],[.013,1.321,.178],
      [.035,1.358,.107],[.042,1.412,.082],[.033,1.459,.097],[.004,1.486,.14],
      [-.047,1.473,.195]],t=>.01+.018*sin(PI*t)**.7,0,crest)
    sweep('head','crest',[[0,1.269,.261],[-.012,1.295,.145],[-.012,1.313,.074],
      [-.009,1.369,.014]],.026,.011,crest)

    ball('head','crest',[0,1.29,.172],[.033,.042,.069],crest)

    // Both faces of the train follow one curved sheet. The shorter tiers
    // grow thicker towards the centre so their edges stand above the quills.
    ball('tail','rump',[0,.631,-.29],[.151,.144,.192])
    const fan=ball('tail','fan',[0,.875,-.421],.775)
    const plumes=[]
    for(let i=-6;i<=6;i++) {
      const a=abs(i), angle=i*PI*.103
      const length=[.79,.758,.704,.643,.613,.569,.493][a]
      for(let layer=0;layer<3;layer++) {
        if(layer===2 && a===6) continue
        plumes.push({s:sin(angle),c:cos(angle),layer,
          length:[length,.58*length,.305*length][layer],
          width:[.112-.005*a,.067-.003*a,.043][layer],
          depth:[.045,.083,.124][layer]})
      }
    }
    // Bend the free ends after sampling so narrow slots cannot bridge a grid diagonal.
    const bow=(x,y)=>.61*max(0,x*x-.19**2)+.234*max(0,y-.81)
    const fanScale=z=>1+.143*fade(-.318,-.413,z)
    fan.sd=(x,Y,z,paint=false)=>{
      const y=Y-.626, h=z+.406+.234*y+.61*x*x-bow(x,Y)
      if(!paint && abs(h)>.18) return abs(h)-.124
      let best=1, hit
      for(const b of plumes) {
        const along=x*b.s+y*b.c, across=x*b.c-y*b.s
        const cap=max(-along,along-b.length,abs(across)-b.width)
        if(cap>best+.016) continue
        const t=min(1,max(0,along/b.length)), tip=max(0,(t-.707)/.293)
        const w=b.width*(.34+.66*min(1,t*1.35)-.91*tip**2)
        const depth=b.depth*(1-.64*tip**2)
        const u=abs(across)/w, v=abs(h)/depth
        const d=max(cap,(max(u+.22*v,v+.54*u)-1)*min(w,depth))
        if(paint) {
          if(d<best) {
            best=d
            hit={u:across/b.width,t,layer:b.layer,front:h>0}
          }
        } else best=min(d,best)-.004*max(0,1-abs(d-best)/.016)**2
      }
      return paint?hit:best
    }

    for(let i=-2;i<=2;i++) {
      const a=abs(i)
      vane('tail','train',[[i*.019,.64,-.394,.048,.041],[i*.048,.426,-.425,.057,.043],
        [i*.063,.229+a*.044,-.468,.059,.034],[i*.088,.162+a*.044,-.48,.013,.013]])
    }

    for(const s of [1,-1]) {
      const wing=s>0?'wingL':'wingR', leg=s>0?'legL':'legR'
      const p=(x,y,z)=>[s*x,y,z]
      sweep('head','face',[p(.028,1.199,.363),p(.068,1.228,.334),p(.094,1.24,.253)],.014,.019,face)

      // Flight feathers, secondaries and shoulder coverts share a bowed flank.
      ball(wing,'shoulder',p(.16,.675,.017),[.083,.121,.185])
      ball(wing,'wingbase',p(.124,.53,-.103),[.057,.082,.101])
      function flight(layer,y0,z0,y1,z1,w,h) {
        const blade=ball(wing,'wing',p(.19,(y0+y1)/2,(z0+z1)/2),hypot(y1-y0,z1-z0)/2+.15)
        const dy=y1-y0, dz=z1-z0, len=hypot(dy,dz)
        blade.sd=(X,y,z,paint=false)=>{
          const along=((y-y0)*dy+(z-z0)*dz)/len
          const cap=max(-along,along-len)
          if(!paint && cap>.035) return cap
          const t=max(0,min(1,along/len))
          const u=((y-y0)*dz-(z-z0)*dy)/len/w-.27*sin(PI*t)
          const v=(s*X-.186+.48*z*z+.48*(y-.652)**2)/h
          if(paint) return {u,t,layer}
          const taper=.91*max(0,1-3*t)**2+.985*t**(layer===0?2.15:4)
          return max(cap,(Math.sqrt(u*u+v*v+taper)-1)*min(w,h))
        }
      }
      for(let i=0;i<4;i++)
        flight(0,.637+.034*i,.11-.049*i,.372+.033*i,-.316+.016*i,.064,.054)
      for(let i=0;i<5;i++)
        flight(1,.695+.012*i,.147-.042*i,.495+.026*i,.003-.071*i,.057,.074)
      for(let i=0;i<5;i++)
        flight(2,.757,.134-.041*i,.61+.022*i,.093-.064*i,.05,.087)

      const thigh=S.grp(.017)
      ball(leg,'thigh',p(.089,.427,.016),[.076,.117,.091],thigh)
      sweep(leg,'thigh',[p(.087,.453,.045),p(.094,.32,-.003)],.068,.039,thigh)
      const foot=S.grp(.011)
      sweep(leg,'gold',[p(.092,.342,.01),p(.086,.248,-.034),p(.108,.053,.032)],.029,.024,foot)
      ball(leg,'gold',p(.086,.25,-.033),[.032,.037,.033],foot)
      ball(leg,'gold',p(.108,.044,.037),[.042,.035,.046],foot)
      for(const i of [-1,0,1]) {
        const x=.123+.076*i,z=.191-.046*abs(i)-.017*i
        sweep(leg,'gold',[p(.108+.014*i,.047,.044),p(x-.016*i,.028,z-.036),p(x,.022,z)],.024,.018,foot)
        sweep(leg,'claw',[p(x,.024,z),p(x+.016*i,.013,z+.024)],.017,.01)
      }
      sweep(leg,'gold',[p(.11,.047,.021),p(.104,.022,-.071)],.025,.018,foot)
      sweep(leg,'claw',[p(.104,.025,-.071),p(.095,.014,-.093)],.017,.01)
    }
    const field=S.modelSource().field
    const ink=[24,19,55], indigo=[46,52,102], lilac=[154,124,212], pearl=[244,240,228]
    const gold=[234,184,78], light=[255,226,146]
    function sampleSurface([X,y,z],n) {
      if(z<-.245) {
        z+=bow(X,y)
        X/=fanScale(z)
      }
      const x=abs(X), solid=field.renderSurface(X,y,z).body, {tone}=solid
      let c=indigo, value=.842+.61*strokes(B,x+.27*y,y,z), emission=[0,0,0], roughness=.54
      const gild=mix([168,90,36],light,fade(-.8,.75,n[1]+.32*n[2]))
      if(tone==='fan') {
        const {u,t,layer,front}=solid.sd(X,y,z,true), a=abs(u), f=t-.083*a
        c=layer===2?mix(indigo,[108,104,169],fade(.09,.96,f)):
          layer===1?mix([92,67,150],[198,154,234],fade(.34,.9,t)):
          mix(indigo,lilac,fade(.54,.95,t+.09*a))
        value*=1-.36*fade(.495,.914,a)-.22*fade(.91,1,t)+.033*cos(163*t-17*a)
        const quill=fade(.057,.008,a)
        c=mix(c,layer===0?gold:pearl,quill*(layer===0?.64:.09))
        if(layer!==2) {
          const tip=layer===1?.83:front?1.04:.87
          c=mix(c,light,fade(tip-.017,tip+.015,t+(layer===1?.052:.126)*a))
          if(layer===1 || front) {
            const U=u/(layer===1?.43:.55), V=(t-.766)/(layer===1?.107:.1)
            const r=hypot(U,V)+.2*max(0,-V)
            c=mix(c,ink,fade(1.31,1.19,r))
            c=mix(c,mix(gold,light,fade(-.9,.7,V)),fade(1.17,1.075,r))
            c=mix(c,[20,67,105],fade(.91,.785,r))
            c=mix(c,[27,122,160],fade(.745,.635,r))
            const star=abs(U)+abs(V)+3.55*abs(U*V)
            const glow=fade(.92,.69,star)
            c=mix(c,[82,222,232],glow)
            emission=[.027,.29,.35].map(v=>v*glow+.14*fade(.38,.12,r))
            roughness=.32
          }
        }
      } else if(tone==='wing'||tone==='train') {
        const {u,t,layer}=solid.sd(X,y,z,true), a=abs(u)
        if(tone==='train') c=mix(indigo,lilac,fade(.35,.87,t))
        else if(layer===2) c=mix(lilac,[192,151,222],fade(.4,.9,t))
        else if(layer===1) c=mix(indigo,[107,103,170],fade(.29,.96,t))
        else c=mix([92,76,152],lilac,fade(.32,.83,t))
        if(tone==='train') c=mix(c,gild,fade(.767,.819,t+.079*a))
        else if(layer===0) c=mix(c,mix([212,145,63],light,fade(.62,.98,t)),fade(.615,.669,t+.124*a))
        value*=1-.3*fade(.36,.83,a)-.34*fade(.77,.945,t)+.14*fade(.134,.006,a)
      } else if(tone==='gold'||tone==='crest'||tone==='bill'||tone==='claw') {
        c=gild
        value*=.87
        roughness=.33
        if(tone==='claw') c=[162,97,50]
        if(tone==='bill') {
          const lip=y-1.132+.437*(z-.386)
          c=mix(c,[106,55,25],fade(.007,.001,abs(lip)))
          c=mix(c,light,fade(.014,.003,x)*fade(.005,.019,lip))
        } else if(tone==='crest') c=mix(c,light,fade(.85,1,n[1]))
        else if(y>.079) value*=1-.19*fade(.58,.96,cos(y*287))
      } else if(tone==='face') {
        const u=(.79*(x-.067)-.613*(z-.343))/.045, v=(y-1.183)/.022-.36*u
        const r=hypot(u,v*(1+.78*u*u))
        const mask=fade(.013,.042,x+.47*max(0,1.166-y))*max(fade(2.21,1.75,hypot(u,v*.755)),fade(1.198,1.147,y)*fade(.144,.218,z))
        c=mix(indigo,pearl,max(mask,fade(1.159,1.133,y)*fade(.159,.222,z)))
        const eye=fade(1,.75,r)
        const iris=hypot((u+.105)/.69,v+.39*u)
        const lash=fade(.39,.12,abs(v-.72-.145*u))*fade(1.75,.6,u)*fade(-1,-.22,u)
        c=mix(c,ink,max(fade(1.34,1.03,r),lash))
        c=mix(c,[161,157,226],eye)
        c=mix(c,mix([65,30,126],[135,200,255],fade(.5,-.61,v)),eye*fade(1.12,.91,iris))
        c=mix(c,[16,11,44],eye*fade(.78,.51,iris))
        const glint=fade(.287,.116,hypot(u+.252,v-.295))
        c=mix(c,[255,255,255],glint)
        if(r<1.21) {
          emission=[.74,.82,1].map(q=>q*glint)
          roughness=.23
          value=1
        }
      } else if(tone==='torso'||tone==='bib') {
        const throat=.142+.075*fade(.962,.783,y)+.085*fade(1.016,1.167,y)
        const bib=fade(throat-.018,throat+.017,z)*fade(.561,.607,y-.94*x)
        c=mix(indigo,[123,99,168],fade(.488,.735,y)*fade(.088,.287,z))
        c=mix(c,pearl,tone==='bib'?1:bib)
        value*=1-.169*(tone==='bib'?1:bib)+.026*cos(240*x+18*y)
      } else if(tone==='thigh') c=mix(indigo,[98,84,147],fade(.418,.305,y))
      else if(tone==='shoulder') c=lilac
      const d=field.sdf(X,y,z)
      const blocked=h=>fade(.9,.08,(field.sdf(X+h*n[0],y+h*n[1],z+h*n[2])-d)/h)
      value*=1-.22*blocked(.029)-.18*blocked(.075)
      return {color:c.map(v=>max(0,min(1,v*value/255))**2.2),normal:n,roughness,metallic:0,emission}
    }

    let mesh
    if(options) {
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(field.sdf(x,y,z),-y)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:2000000}))
      if(raw.points.length-raw.faces.length/2!==2) throw new Error('Check overlaps '+(raw.points.length-raw.faces.length/2))
      const target=options.targetTriangles??14500
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:8000000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Lunaplume reduction failed '+status)
      const topology={points,faces:triangles,closed:true}
      if(points.length-triangles.length/2!==2) throw new Error('Tunnel in Lunaplume surface')
      mesh=K.model.fromSculpt(S,{name:'Lunaplume',bounds,resolution,topology,fur:false})
      const neighbors=mesh.points.map(()=>new Set())
      for(const f of mesh.faces) for(const i of f) for(const j of f) if(i!==j) neighbors[i].add(j)
      mesh.points=mesh.points.map((p,i)=>{
        const avg=[0,0,0]
        for(const j of neighbors[i]) for(let k=0;k<3;k++) avg[k]+=mesh.points[j][k]/neighbors[i].size
        return V.lerp(p,avg,.29)
      })
      for(const p of mesh.points) {
        p[0]*=fanScale(p[2])
        if(p[2]<-.245) p[2]-=bow(p[0],p[1])
        p[1]=max(0,p[1]-.011*fade(.058,.012,p[1]))
      }
      mesh.sampleSurface=sampleSurface
    }

    S.bake()
    const world=B.finish({cam:{target:[0,.75,-.1],dist:3.55,pitch:.1,yaw:.36}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/4, rise=.008*sin(2*a)
      pup.pose.body={pos:[0,rise,0]}
      pup.pose.head={rot:[2.4*sin(a-.5),6*sin(a),1.6*cos(a)]}
      pup.pose.tail={rot:[1.6*sin(2*a+.45),3*sin(a-.8),1.4*cos(a)]}
      for(const s of [1,-1]) {
        const side=s>0?'L':'R'
        pup.pose['leg'+side]={pos:[0,-rise,0]}
        pup.pose['wing'+side]={rot:[1.5*sin(2*a),s*3*cos(2*a),s*2*sin(2*a-.4)]}
      }
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:4,pose}]})
    const names=['body','head','tail','wingL','wingR','legL','legR']
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)) throw new Error('Missing Lunaplume joint')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    if(model.joints.length!==7 || model.joints.some((j,i)=>j.name!==names[i] || j.parent!==(i===0?null:0)))
      throw new Error('Invalid Lunaplume joint hierarchy')
    const weights=mesh.partTags.map((tag,i)=>{
      const joint=names.indexOf(tag)
      if(!tag.startsWith('wing')) return [[joint,1]]
      const spread=fade(.123,.232,abs(mesh.points[i][0]))
      return [[joint,spread],[0,1-spread]]
    })
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(skin.length!==mesh.points.length || skin.some(row=>!row.length ||
      row.some(([i,w])=>i<0 || i>=7 || !Number.isFinite(w) || w<0) ||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Incomplete Lunaplume skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'lunaplume',name:'Lunaplume',seed:73,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
