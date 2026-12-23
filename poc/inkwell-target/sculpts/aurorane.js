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
  if(size<=points.length*.99) throw new Error('Disconnected Aurorane part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const {V}=K, resolution=.012
  const bounds={min:[-.672,-.036,-.78],max:[.672,1.56,.54]}
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(radius) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.68,0])
    joint('head',[0,1.078,.092],.14)
    joint('tail',[0,.571,-.17],.14)
    for(const s of [1,-1]) joint(s>0?'wingL':'wingR',[s*.112,.795,-.036])
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.092,.51,0],.122)

    const coat={r:[1,2,3,4]}
    function region(tag,s=1,k=.016) {
      const opts={tag,...S.grp(k),res:.023}
      const point=([x,y,z])=>[s*x,y,z]
      const ball=(kind,p,r)=>Object.assign(S.ball(point(p),r,coat,opts),{kind})
      const tube=(kind,path,r,end)=>Object.assign(S.tube(path.map(point),r,end,coat,opts),{kind})
      // Keep a printable end cap through meshing. Pull it to a point after reduction.
      function spike(kind,r,path,reach=.013) {
        const solid=tube(kind,path,t=>.009+(r-.009)*(1-t)*(1+.48*t))
        const tip=point(path.at(-1)), axis=V.norm(V.sub(tip,point(path.at(-2))))
        solid.tip=tip
        solid.point=V.mad(tip,axis,reach)
      }
      return {ball,tube,spike}
    }

    const body=region('body',1,.047)
    body.ball('pearl',[0,.653,.005],[.163,.194,.27])
    body.ball('pearl',[0,.738,.144],[.155,.192,.163])
    body.tube('pearl',[[0,.77,.177],[0,.87,.196],[0,.96,.169],[0,1.055,.113],
      [0,1.112,.093],[0,1.155,.093]],t=>.065+.057*(1-t)**2)
    const head=region('head',1,.024)
    head.tube('face',[[0,1.109,.094],[0,1.176,.099],[0,1.226,.138]],.065,.09)
    head.ball('face',[0,1.244,.178],[.11,.104,.137])
    head.ball('face',[0,1.206,.24],[.082,.061,.092])
    head.spike('pearl',.033,[[0,1.303,.19],[0,1.35,.124]])
    const bill=region('head',1,.006)
    bill.spike('bill',.05,[[0,1.205,.284],[0,1.177,.352],[0,1.144,.424],[0,1.116,.468]],.023)

    // All tiers share the same curved midplane, so the coverts fill the
    // shoulder and overlap the flight feathers on both sides of the wing.
    // Bend the wing after meshing to keep the gaps between tips open on the grid.
    const sweep=(x,y)=>(-.49*(x-.12)+.34*(y-.83)-.094)*fade(.159,.302,x)
    const reach=y=>.041*fade(1.07,1.23,y)
    const lift=z=>.037*fade(-.32,-.73,z)
    function fan(s) {
      const wing=region(s>0?'wingL':'wingR',s,.012)
      const solid=wing.ball('wing',[.347,.8,-.236],.632)
      const blades=[]
      function feather(x,y,end,low,width,depth,layer,bow=0) {
        blades.push({x,y,end,low,width,depth,layer,bow})
      }
      const edge=[[.164,.595],[.213,.606],[.259,.631],[.305,.672],[.354,.712],
        [.398,.656],[.45,.557],[.505,.463],[.566,.404],[.623,.551]]
      for(const [i,[x,y]] of edge.entries()) {
        const base=.114+i*.033+.034*fade(6,0,i)
        feather(base,min(1.09,.84+.044*i),x,y,.043,.031,0,i===9?-.029:.012)
      }
      for(let i=0;i<9;i++) {
        const x=.142+.046*i
        const y=.707+.221*fade(.13,.36,x)-.139*fade(.36,.54,x)
        feather(.145+.033*i,min(1.135,.868+.043*i),x,y,.048,.049,1,.007)
      }
      for(let i=0;i<7;i++) {
        const x=.155+.053*i
        feather(.153+i*.04,min(1.157,.878+.055*i),x,
          .777+.253*fade(.124,.34,x)-.076*fade(.349,.49,x),.054,.064,2)
      }
      solid.sd=(X,y,z,paint=false)=>{
        const x=s*X, v=abs(z+.06)
        if(!paint && v>.11) return v-.067
        let best=1, hit
        for(const b of blades) {
          const cap=max(y-b.y,b.low-y)
          if(cap>best) continue
          const t=min(1,max(0,(b.y-y)/(b.y-b.low)))
          const u=x-b.x-(b.end-b.x)*t-b.bow*4*t*(1-t)
          const taper=.19+.81*min(1,.51+2.6*t,1.25*(1-t)**.56)
          const w=b.width*taper, h=b.depth*(.26+.74*taper)
          const d=max(cap,(Math.sqrt((u/w)**2+(v/h)**2)-1)*min(w,h))
          if(d<best) {
            best=d
            if(paint) hit={u:u/w,t,layer:b.layer}
          }
        }
        return paint?hit:best
      }
      const arc=[[.081,.811],[.191,.878],[.246,.964],[.286,1.099],
        [.308,1.136],[.339,1.139],[.385,1.112],[.449,1.043],[.505,.959]]
      wing.tube('mantle',arc.map(([x,y])=>[x,y,-.06]),t=>.058-.044*t**4)
    }

    // The outer feathers turn up sooner to expose the long centre feather.
    for(let i=-2;i<=2;i++) {
      const r=abs(i), end=.731-.073*r
      const tail=region('tail',1,.009)
      const blade=tail.ball('tail',[i*.061,.356,-.437],.442)
      blade.sd=(x,y,z,paint=false)=>{
        const t=min(1,max(0,(-z-.121)/(end-.121)))
        const w=.012+.062*(1-t**4)
        const h=.013+.053*(1-t)**1.1+.013*sin(PI*t)
        const u=(x-i*(.022+.073*t))/w
        const v=(y-(.59-.497*t-.071*sin(PI*t)+.074*t**8+.052*r*t))/h
        if(paint) return {u,t,layer:0}
        return max(z+.121,-end-z,(Math.sqrt(u*u+v*v)-1)*min(w,h))
      }
    }

    for(const s of [1,-1]) {
      fan(s)
      const crest=region('head',s,.008)
      crest.spike('crest',.041,[[.054,1.293,.194],[.099,1.35,.116],[.123,1.394,.021],
        [.125,1.439,-.035],[.106,1.488,-.062]],.016)
      crest.spike('crest',.033,[[.066,1.279,.182],[.109,1.305,.063],[.143,1.342,-.064]],.018)
      crest.spike('crest',.028,[[.053,1.299,.219],[.073,1.363,.161],[.077,1.395,.112]])
      crest.spike('pearl',.032,[[.067,1.249,.149],[.1,1.228,.062],[.113,1.198,.017]])
      crest.tube('face',[[.034,1.24,.291],[.079,1.269,.254],[.101,1.282,.188]],.016,.018)

      const leg=region(s>0?'legL':'legR',s,.012)
      leg.ball('pearl',[.097,.5,.018],[.072,.124,.096])
      leg.tube('pearl',[[.092,.533,.055],[.091,.401,-.012]],.077,.046)
      leg.tube('gold',[[.09,.433,.003],[.082,.289,-.071],[.123,.062,.018]],.027,.022)
      leg.ball('gold',[.082,.289,-.071],.032)
      leg.ball('gold',[.125,.053,.025],[.037,.034,.045])
      for(const i of [-1,0,1]) {
        const x=.145+i*.087, z=.19-.049*abs(i)-.012*i
        leg.tube('gold',[[.123,.051,.021],[.135+i*.057,.033,.092-.02*abs(i)],[x,.031,z]],.023,.018)
        leg.spike('claw',.019,[[x,.031,z],[x+.012*i,.035,z+.014],[x+.023*i,.019,z+.03]],.009)
      }
      leg.tube('gold',[[.123,.052,.014],[.106,.035,-.061]],.022,.018)
      leg.spike('claw',.018,[[.106,.035,-.061],[.104,.019,-.082]],.009)
    }

    for(let i=-2;i<=2;i++) {
      const r=abs(i)
      for(let j=0;j<2;j++) {
        const y=.656+.086*j+.043*r, z=.314-.017*r-.008*j
        region('body').spike('bib',.045,[[i*.021,y+.097,z-.057],[i*.039,y+.057,z-.004],[i*.044,y,z]])
      }
    }
    const field=S.modelSource().field
    let mesh
    if(options) {
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=field.sdf(x,y,z)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1900000}))
      if(raw.points.length-raw.faces.length/2!==2) throw new Error('Check feather overlaps')
      const target=options.targetTriangles??14500
      const reduced=K.procedural.geometry.simplifyQEM({points:raw.points,triangles:raw.faces},
        {target,minNormal:.18,maxPairs:8000000})
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      if(topology.faces.length!==target) throw new Error('Aurorane reduction failed '+reduced.status)
      // Each edge of a closed triangle mesh belongs to two faces.
      if(topology.points.length-topology.faces.length/2!==2) throw new Error('Aurorane surface has a tunnel '+topology.points.length)
      mesh=K.model.fromSculpt(S,{name:'Aurorane',bounds,resolution,topology,fur:false})
      const neighbors=mesh.points.map(()=>new Set())
      for(const f of mesh.faces) for(const i of f) for(const j of f) if(i!==j) neighbors[i].add(j)
      mesh.points=mesh.points.map((p,i)=>{
        const avg=[0,0,0]
        for(const j of neighbors[i]) for(let k=0;k<3;k++) avg[k]+=mesh.points[j][k]/neighbors[i].size
        p=V.lerp(p,avg,.245)
        const solid=field.renderSurface(...p).body
        if(solid.tip) {
          const taper=solid.kind==='claw'?.71:.94
          p=V.lerp(p,solid.point,taper*fade(.038,.004,V.dist(p,solid.tip)))
        }
        if(solid.tag.startsWith('wing')) {
          p[2]+=sweep(abs(p[0]),p[1])
          p[0]+=.16*Math.sign(p[0])*max(0,abs(p[0])-.16)
        }
        if(solid.tag==='tail') p[1]+=lift(p[2])
        p[2]+=reach(p[1])
        p[1]=max(0,p[1]-.017*fade(.06,.017,p[1]))
        return p
      })
      mesh.sampleSurface=sampleSurface
    }

    S.bake()
    const world=B.finish({cam:{target:[0,.725,-.1],dist:3.45,pitch:.1,yaw:.36}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/4, rise=.009*sin(2*a)
      pup.pose.body={pos:[0,rise,0]}
      pup.pose.head={rot:[2.8*sin(2*a-.5),5*sin(a),2*cos(a)]}
      pup.pose.tail={rot:[3*sin(2*a+.45),7*sin(a-.8),0]}
      for(const s of [1,-1]) {
        const side=s>0?'L':'R'
        pup.pose['leg'+side]={pos:[0,-rise,0]}
        pup.pose['wing'+side]={rot:[2*sin(2*a),s*4*cos(2*a),s*3*sin(2*a-.4)]}
      }
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:4,pose}]})
    const names=['body','head','tail','wingL','wingR','legL','legR']
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||puppet.order.length!==7||names.some((name,i)=>puppet.order[i]!==name))
      throw new Error('Invalid Aurorane joints')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:0}))
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    // Keep the low edge attached to the flank as the wrist opens.
    const weights=mesh.partTags.map((tag,i)=>{
      const joint=names.indexOf(tag)
      if(!tag.startsWith('wing')) return [[joint,1]]
      const spread=fade(.091,.211,abs(mesh.points[i][0]))
      return [[joint,spread],[names.indexOf('body'),1-spread]]
    })
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,9)
    if(skin.length!==mesh.points.length || skin.some(row=>!row.length || row.some(([i,w])=>!names[i]||!Number.isFinite(w)||w<0)
      || abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Invalid Aurorane skin')
    model.meshes[0].weights=skin
    return model

    function sampleSurface([X,y,z],n) {
      if(y<.48 && abs(X)<.25) y-=lift(z)
      z-=reach(y)
      if(abs(X)>.16 && y>.38 && z<.04) {
        X=Math.sign(X)*(.16+(abs(X)-.16)/1.16)
        z-=sweep(abs(X),y)
      }
      const x=abs(X)
      const solid=field.renderSurface(X,y,z).body, kind=solid.kind
      const pearl=[242,242,246], shade=[184,193,218], ink=[33,26,65]
      let c=mix(shade,pearl,fade(-.86,.45,n[1]+.27*n[2]))
      let value=.697+.31*strokes(B,x,y,z), roughness=.51, emission=[0,0,0]
      if(kind==='wing'||kind==='tail'||kind==='crest') {
        const {u,t,layer}=kind==='crest'?{u:0,t:solid.along(X,y,z),layer:0}:solid.sd(X,y,z,true)
        const f=t-.071*abs(u)
        if(!layer) {
          const a=kind==='crest'?1.29*t:1.32*f-.19
          c=mix(mix(mix(shade,[188,236,247],fade(.18,.47,a)),[80,223,198],fade(.39,.61,a)),
            [179,126,233],fade(.61,.98,a))
          emission=[.06,.14,.18].map(v=>v*fade(.28,.64,a)*fade(1.21,.59,a))
          roughness=.34
        } else if(layer===1) c=mix([168,177,206],pearl,fade(.36,.92,f))
        if(kind!=='crest') {
          const shaft=.14*fade(.16,.012,abs(u))
          const rim=.26*fade(.49,.92,abs(u))+.18*fade(.84,1,t)
          const base=fade(.25,.015,t)
          c=mix(c,pearl,base)
          value*=1+(shaft-rim)*(1-base)
        }
        if(kind==='wing') {
          const shoulder=fade(.81,1.02,y)*fade(.387,.49,x)
          c=mix(c,pearl,shoulder)
          value+=.12*shoulder
        }
      } else if(z>.202 && y>.6 && y<1 && x<.14) {
        // Carry the overlapping V pattern across the seams in the chest tufts.
        const row=y-.89*x, u=x/.044-Math.round(x/.044)
        const v=(row-.656-.047*u*u)/.086
        const edge=v-Math.floor(v)
        const bib=fade(.61,.66,row)*fade(.87,.768,row)*fade(.137,.097,x)
        const border=fade(.24,.012,min(edge,1-edge))
        c=mix(c,[139,151,192],bib*(.15+.78*border))
        value*=1-bib*(.12+.14*border+.07*abs(u))
      } else if(kind==='gold'||kind==='claw'||kind==='bill') {
        roughness=.37
        c=mix([161,96,48],[252,205,116],fade(-.68,.46,n[1]+.43*n[2]))
        if(kind==='bill') {
          const line=y-1.177+.39*(z-.326)
          c=mix(c,[93,51,34],fade(.006,.001,abs(line)))
          c=mix(c,[255,231,152],fade(.012,.001,x)*fade(.004,.022,line))
        } else if(kind==='claw') c=mix(c,[255,230,184],.57)
        else value*=1-.16*fade(.78,1,cos(250*(y-.3*z)))
      } else if(kind==='face' && z>.181 && y>1.176) {
        const u=(.77*(x-.072)-.638*(z-.278))/.041, v=(y-1.23)/.02-.55*u
        const r=hypot(u,v*(1+.84*u*u))
        const eye=fade(1,.73,r)
        const iris=hypot((u+.09)/.71,v+.45*u)
        const glint=max(fade(.245,.089,hypot(u+.25,v-.31)),fade(.16,.045,hypot(u-.22,v+.46)))
        c=mix(c,[106,100,154],fade(1.63,1,r))
        c=mix(c,ink,fade(1.4,1.02,r))
        c=mix(c,[120,130,190],eye)
        const violet=mix([65,34,143],[151,190,255],fade(.39,-.65,v))
        c=mix(c,violet,eye*fade(1.19,.88,iris))
        c=mix(c,[19,13,50],eye*fade(.81,.56,iris))
        c=mix(c,[255,255,255],glint)
        if(r<1.2) {
          emission=[.65,.72,.85].map(a=>a*glint)
          roughness=.2
          value=1
        }
      }
      const d=field.sdf(X,y,z)
      const blocked=h=>fade(.88,.08,(field.sdf(X+h*n[0],y+h*n[1],z+h*n[2])-d)/h)
      const occlusion=.21*blocked(.032)+.17*blocked(.082)
      value*=1-occlusion*(solid.tag.startsWith('wing')?.62:1)
      return {color:c.map(v=>max(0,min(1,v*value/255))**2.2),normal:n,roughness,metallic:0,emission}
    }
  }
  return {id:'aurorane',name:'Aurorane',seed:97,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
