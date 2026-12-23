const {fade,mix,strokes}=require('./starter-finish')
const {abs,min,max,sign,sin,cos,hypot,PI}=Math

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
  if(size<=.99*points.length) throw new Error('Disconnected Borealux part ('+(size/points.length).toFixed(3)+')')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const {V}=K, resolution=.015
  const bounds={min:[-.793,-.052,-.924],max:[.793,1.84,.57]}
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.74,0])
    joint('head',[0,1.345,.135],.14)
    joint('tail',[0,.592,-.178],.20)
    for(const s of [1,-1]) joint(s>0?'wingL':'wingR',[s*.148,.925,-.061],.25)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.121,.525,0],.18)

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
        const fold=tone==='crown' ? .78:.39
        return max(cap,abs(u)+.35*w/h*abs(v)-w,abs(v)+fold*h/w*abs(u)-h)
      }
      return solid
    }

    const down=S.grp(.052)
    ball('body','pearl',[0,.698,-.006],[.209,.245,.306],down)
    ball('body','pearl',[0,.8,.143],[.197,.262,.223],down)
    ball('body','pearl',[0,.964,.202],[.159,.184,.157],down)
    sweep('body','pearl',[[0,1.002,.211],[0,1.104,.189],[0,1.212,.112],
      [0,1.302,.078],[0,1.397,.118],[0,1.466,.208]],t=>.076+.054*(1-t)**3,0,down)
    ball('body','pearl',[0,1.026,.158],[.156,.116,.173],down)
    const face=S.grp(.027)
    ball('head','face',[0,1.493,.239],[.112,.106,.148],face)
    ball('head','face',[0,1.47,.293],[.097,.078,.104],face)
    vane('head','bill',[[0,1.468,.331,.055,.046],[0,1.445,.394,.049,.047],
      [0,1.406,.443,.043,.03],[0,1.369,.505,.035,.021],[0,1.34,.529,.014,.014]])
    ball('head','ink',[0,1.468,.385],[.053,.038,.035])
    ball('head','face',[0,1.574,.202],[.096,.066,.111],face)
    const spire=vane('head','crown',[[0,1.533,.326,.018,.02],[0,1.594,.264,.052,.044],
      [0,1.667,.086,.054,.052],[0,1.719,.055,.038,.033],[0,1.79,.015,.009,.01]])

    // The stones follow the neckline up from the pendant to the nape.
    for(let i=-7;i<=8;i++) {
      const a=i*PI/8, sa=sin(a), ca=cos(a), front=max(0,ca)
      const y=1.044-.12*front**3-.022*ca, r=.153+.01*front+.019*max(0,-ca)
      const w=i===0 ? .065:.043, h=i===0 ? .119:.067
      const gem=ball('body','ice',[r*sa,y,.201+r*ca],h+.025)
      gem.sd=(x,Y,Z,paint=false)=>{
        const z=Z-.201, u=(x*ca-z*sa)/w, v=(Y-y)/h
        const d=(x*sa+z*ca-r+.027*v)/.05
        if(paint) return {u,v}
        return (abs(u)+abs(v)+.78*abs(d)-1)*.039
      }
    }

    // A common curved plane keeps the two rows of coverts attached on both sides.
    const plane=(x,y)=>-.062-.46*(x-.14)+.31*(y-1)-.41*(x-.32)**2
    for(const s of [1,-1]) {
      const wing=s>0?'wingL':'wingR', leg=s>0?'legL':'legR'
      const p=(x,y,z)=>[s*x,y,z]
      sweep('head','face',[p(.03,1.501,.358),p(.077,1.536,.323),p(.092,1.554,.254)],.017,.025,face)
      for(const [x,y,z,base] of [[.101,1.752,.082,1.554],[.151,1.678,-.06,1.54],[.148,1.57,-.036,1.511],[.119,1.482,.025,1.482]]) {
        vane('head','crown',[[s*.052,base,.318,.02,.02],[s*.083,base+.033,.223,.04,.035],
          [s*x*.8,base+.026+(y-base)*.46,.106+.48*z,.043,.042],[s*x,y,z,.008,.008]],[s,.42,0])
      }
      function feather(tone,x0,y0,x1,y1,w,h,lift=0) {
        const mid=(x0+x1)/2
        const f=ball(wing,tone,p(mid,(y0+y1)/2,plane(mid,(y0+y1)/2)),hypot(x1-x0,y1-y0)*.8+w+.085)
        f.sd=(X,y,z,paint=false)=>{
          const cap=max(y-y0,y1-y)
          if(!paint && cap>.032) return cap
          const t=max(0,min(1,(y0-y)/(y0-y1))), x=s*X
          const u=(x-x0-(x1-x0)*t*(1.44-.44*t))/w
          if(paint) return {u,t}
          const v=max(0,abs(z-plane(x,y))-lift)/h
          const taper=.96*max(0,2*t-1)**3+.86*max(0,1-3*t)**2
          return max(cap,(Math.sqrt(u*u+v*v+taper)-1)*min(w,h))
        }
      }
      const edge=[[.12,.912],[.21,1.073],[.272,1.184],[.321,1.327],[.365,1.377],[.422,1.362],[.526,1.207]]
      ball(wing,'pearl',p(.114,.936,-.024),[.081,.109,.095])
      sweep(wing,'pearl',edge.map(([x,y])=>p(x,y,plane(x,y))),.082,.047)
      const flights=[[.19,.677],[.241,.681],[.294,.704],[.347,.735],[.399,.77],
        [.453,.705],[.53,.59],[.60,.48],[.67,.405],[.733,.61]]
      flights.forEach(([x,y],i)=>{
        const u=i<5 ? .141+.047*i:.34+.027*(i-5)
        const top=i<5 ? .986+.087*i:1.4-.055*(i-5)
        feather('flight',u,top,x,y,i<5 ? .043:i===9 ? .059:.052,.039)
      })
      for(let i=0;i<10;i++) {
        const x=.175+.049*i, y=i<6 ? .81+.031*i+.004*i*i:1.053-.039*(i-6)
        feather('cover',x-.031-.012*i,min(y+.19+.024*i,1.375-.053*max(0,i-6)),x,y,.052,.04,.031)
      }
      for(let i=0;i<7;i++) {
        const x=.181+.064*i, y=i<4 ? .918+.054*i:1.168-.045*(i-4)
        feather('cover',x-.034-.015*i,[1.01,1.10,1.21,1.33,1.425,1.385,1.306][i],x,y,.057,.043,.066)
      }

      const thigh=S.grp(.026)
      ball(leg,'pearl',p(.127,.514,.03),[.091,.152,.116],thigh)
      sweep(leg,'pearl',[p(.115,.553,.055),p(.112,.38,.012)],.084,.044,thigh)
      const foot=S.grp(.014)
      sweep(leg,'gold',[p(.114,.407,.02),p(.111,.307,-.024),p(.142,.078,.055)],.039,.025,foot)
      ball(leg,'gold',p(.112,.307,-.024),[.039,.049,.039],foot)
      ball(leg,'gold',p(.144,.053,.065),[.056,.048,.065],foot)
      for(const i of [-1,0,1]) {
        const x=.166+i*.091,z=.244-.056*abs(i)-.028*i
        sweep(leg,'gold',[p(.14+.024*i,.062,.069),p(x-.021*i,.033,z-.045),p(x,.022,z)],.031,.023,foot)
        sweep(leg,'claw',[p(x,.028,z),p(x+.017*i,.02,z+.018),p(x+.026*i,.006,z+.033)],.019,.01)
      }
      sweep(leg,'gold',[p(.14,.061,.042),p(.125,.031,-.005),p(.095,.021,-.063)],.032,.021,foot)
      sweep(leg,'claw',[p(.095,.028,-.061),p(.082,.008,-.088)],.018,.011)
    }

    for(let i=-3;i<=3;i++) {
      const a=abs(i), x=i*.115
      vane('tail',a===3?'outer':'train',[
        [x*.19,.628,-.164,.055,.044],[x*.31,.439,-.352,.066,.044],
        [x*.63,.232+.017*a,-.553,.073,.035],[x,.149+.023*a,-.756+.026*a,.062,.032],
        [x*1.09,.174+.029*a,-.868+.024*a,.017,.018]
      ],[1,0,.16*i])
    }
    for(const s of [-1,1]) {
      sweep('tail','gold',[[s*.347,.225,-.69],[s*.377,.249,-.769],
        [s*.389,.282,-.801],[s*.39,.35,-.83]],.032,.009)
    }
    const field=S.modelSource().field
    // Spread the primaries after meshing to keep enough samples across the bill and toes.
    const span=1.12
    function sampleSurface([X,y,z],n) {
      if(y>.38 && abs(X)>.25) X=sign(X)*(.25+(abs(X)-.25)/span)
      const x=abs(X), solid=field.renderSurface(X,y,z).body, {tone}=solid
      const ink=[43,43,54], gold=[226,171,70], mint=[124,230,200], cyan=[126,211,242], violet=[123,98,184]
      const pearl=mix([205,210,227],[231,230,239],fade(-.85,.36,n[1]+.17*n[2]))
      let c=pearl, value=.77+.37*strokes(B,x+.27*y,y,z), emission=[0,0,0], roughness=.58
      if(['flight','cover','train','outer','crown'].includes(tone)) {
        const {u,t}=solid.sd(X,y,z,true), seam=abs(u)
        if(tone==='cover') value*=1-.15*fade(.55,.95,t)
        else {
          const a=t+.065*seam
          c=mix(mix(mint,cyan,fade(.48,.75,a)),violet,fade(.67,.96,a))
          if(tone==='flight') {
            c=mix([110,148,204],c,fade(.19,.5,a))
            const glow=fade(.28,.6,a)*fade(.85,.57,a)
            emission=[.018*glow,.079*glow,.066*glow]
          }
          if(tone==='outer') c=mix(c,gold,fade(.74,.94,a))
          if(tone==='crown') {
            c=mix(mix([239,249,255],cyan,fade(.06,.29,t)),violet,fade(.30,.99,t))
            value*=solid===spire ? .88+.22*sign(u) : 1+.12*sign(X*u)
            emission=[.028,.062,.105]
          }
          roughness=.32
        }
        value*=1.01-.29*fade(.38,.94,seam)+.075*fade(.12,.015,seam)
      } else if(tone==='ice') {
        const {u,v}=solid.sd(X,y,z,true)
        c=mix([44,138,217],[177,248,255],.35+.27*sign(v)+.19*sign(X*u))
        value*=1-.45*fade(.65,.95,abs(u)+abs(v))+.38*fade(.14,0,abs(u))
        emission=[.10,.22,.30]
        roughness=.18
      } else if(tone==='gold'||tone==='bill'||tone==='claw') {
        c=mix([159,84,31],solid.tag.startsWith('leg')?[212,154,60]:gold,fade(-.62,.4,n[1]+.23*n[2]))
        roughness=.38
        if(tone==='claw') c=[117,70,50]
        if(tone==='bill') {
          const lip=y-1.358+.61*(z-.485)
          c=mix(c,ink,max(fade(.008,.002,abs(lip)),fade(.424,.393,z-.47*x),fade(.512,.527,z)))
        } else if(y>.105 && solid.tag!=='tail') value*=1-.18*fade(.58,.96,cos(y*295))
      } else if(tone==='ink') c=ink
      else if(tone==='face'&&z>.23) {
        const u=(.74*(x-.08)-.67*(z-.346))/.030, v=(y-1.493)/.021-.43*u
        const rim=max(hypot(u,v*(1+.47*u*u)),v-.21*u+.35)
        const iris=fade(1,.78,rim), glint=fade(.272,.11,hypot(u+.26,v-.29))
        const rose=iris*fade(.3,.54,hypot(u+.12,v+.04))
        const lore=fade(.366,.38,z+.16*x)*fade(1.516,1.484,y)
        c=mix(c,ink,max(lore,fade(1.32,1.06,rim)))
        c=mix(mix(c,[253,66,126],rose),[255,255,255],glint)
        if(rim<1.1) {
          emission=[.28,.012,.05].map(a=>a*rose+.93*glint)
          roughness=.19
        }
      }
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
      const target=options.targetTriangles??15000
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:8000000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Borealux reduction failed '+status)
      const topology={points,faces:triangles,closed:true}
      if(points.length-triangles.length/2!==2) throw new Error('Tunnel in Borealux surface')
      mesh=K.model.fromSculpt(S,{name:'Borealux',bounds,resolution,topology,fur:false})
      const neighbors=mesh.points.map(()=>new Set())
      for(const f of mesh.faces) for(const i of f) for(const j of f) if(i!==j) neighbors[i].add(j)
      mesh.points=mesh.points.map((p,i)=>{
        const avg=[0,0,0]
        for(const j of neighbors[i]) for(let k=0;k<3;k++) avg[k]+=mesh.points[j][k]/neighbors[i].size
        return V.lerp(p,avg,.29)
      })
      const top=max(...mesh.points.map(p=>p[1]))
      for(const p of mesh.points) {
        if(p[1]>.38) p[0]+=sign(p[0])*(span-1)*max(0,abs(p[0])-.25)
        p[1]=max(0,p[1]-.011*fade(.06,.012,p[1]))+(1.8-top)*fade(1.71,top,p[1])
      }
      mesh.sampleSurface=sampleSurface
    }

    S.bake()
    const world=B.finish({cam:{target:[0,.9,-.1],dist:4.2,pitch:.1,yaw:.36}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/4, rise=.014*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      pup.pose.head={rot:[2.4*sin(a-.5),6*sin(a),1.6*cos(a)]}
      pup.pose.tail={rot:[3*sin(a+.45),9*sin(a-.8),0]}
      for(const s of [1,-1]) {
        const side=s>0?'L':'R'
        pup.pose['leg'+side]={pos:[0,-rise,0]}
        pup.pose['wing'+side]={rot:[2*sin(a),s*5*cos(a),s*4*sin(a-.4)]}
      }
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:4,pose}]})
    const names=['body','head','tail','wingL','wingR','legL','legR']
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)) throw new Error('Missing Borealux joint')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    if(model.joints.length!==7 || model.joints.some((j,i)=>j.name!==names[i] || j.parent!==(i===0?null:0)))
      throw new Error('Invalid Borealux joint hierarchy')
    const weights=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(skin.length!==mesh.points.length || skin.some(row=>!row.length ||
      row.some(([i,w])=>i<0 || i>=7 || !Number.isFinite(w) || w<0) ||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Incomplete Borealux skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'borealux',name:'Borealux',seed:73,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
