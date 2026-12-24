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
  if(size<=points.length*.99) throw new Error('Disconnected Cosmip part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const {V}=K, resolution=.013
  const bounds={min:[-.55,-.05,-.74],max:[.49,1.2,.43]}
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(radius) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.33,0])
    joint('head',[0,.679,.061],.125)
    joint('tail',[0,.31,-.131],.16)
    for(const s of [1,-1]) joint(s>0?'wingL':'wingR',[s*.099,.565,-.086])
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.138,.267,.005],.144)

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

    const body=region('body',1,.046)
    body.ball('torso',[0,.329,.012],[.185,.217,.192])
    body.ball('torso',[0,.465,.028],[.149,.172,.15])
    body.tube('torso',[[0,.48,.036],[0,.617,.03],[0,.748,.083]],.132,.104)

    const face=region('head',1,.029)
    face.ball('face',[0,.857,.092],[.196,.184,.191])
    face.ball('face',[0,.791,.151],[.19,.11,.156])
    face.ball('face',[0,.763,.253],[.126,.08,.112])
    face.ball('face',[0,.783,.315],[.083,.047,.059])
    face.ball('face',[0,.72,.254],[.113,.051,.095])
    face.spike('ivory',.026,[[0,.969,.233],[0,1.015,.24]],.012)
    face.spike('ivory',.031,[[0,1.009,.176],[0,1.071,.157]],.012)
    for(const [y,z,r] of [[1.02,.077,.03],[1.003,-.004,.032],[.949,-.062,.031],
      [.865,-.091,.029],[.785,-.079,.026],[.709,-.035,.024],[.64,-.073,.023],
      [.569,-.099,.025],[.492,-.12,.026],[.412,-.156,.027]]) {
      const ridge=region(y>.68?'head':'body',1,.008)
      ridge.spike('ridge',r,[[0,y,z],[0,y+.024,z-.046]])
    }

    const tail=region('tail',1,.014)
    const sweep=[[0,.325,-.105],[0,.268,-.195],[-.012,.209,-.274],[-.04,.167,-.347],
      [-.09,.14,-.408],[-.155,.128,-.461],[-.229,.131,-.504],[-.298,.148,-.546],
      [-.359,.18,-.585],[-.404,.225,-.616]]
    const radius=t=>.019+.103*(1-t)**1.55
    tail.tube('tail',sweep,radius)
    for(let i=1;i<=7;i++) {
      const axis=V.norm(V.sub(sweep[i+1],sweep[i-1]))
      const up=V.norm(V.mad([0,1,0],axis,-axis[1]))
      const p=V.mad(sweep[i],up,radius(i/9)-.009)
      tail.spike('ridge',.028-.002*i,[p,V.mad(V.mad(p,axis,.017),up,.033-.002*i)],.007)
    }
    // Fold five sectors onto one bevel, angled to face the front and profile.
    const center=[-.418,.239,-.626]
    const star=region('tail',1,.005).ball('star',center,.098)
    star.sd=(x,y,z)=>{
      const dx=x-center[0], dy=y-center[1], dz=z-center[2]
      const a=.8*dx+.6*dz, depth=abs(.8*dz-.6*dx)
      const theta=Math.atan2(a,dy)+.17
      const angle=theta-Math.round(theta*5/(2*PI))*2*PI/5
      const r=hypot(a,dy), u=r*cos(angle)-.081, v=r*abs(sin(angle))
      const edge=.42*u+.907*v
      return max(edge,.62*edge+.8*depth-.004)-.005
    }

    const leading=[[.067,.584],[.167,.605],[.211,.645],[.25,.7],[.325,.644],
      [.382,.578],[.418,.508],[.436,.453]]
    const edge=[[.078,.449],[.24,.475],[.34,.463],[.435,.447]]
    const wingZ=(x,y)=>-.092-.54*(x-.11)+.19*(y-.57)+.024*sin((x-.1)*12)-.16*(.68-y)*(.58-y)
    const frame=rows=>rows.map(([x,y])=>[x,y,wingZ(x,y)])
    for(const s of [1,-1]) {
      const cheek=region('head',s,.014)
      cheek.ball('face',[.117,.855,.19],[.084,.074,.077])
      cheek.ball('face',[.134,.794,.195],[.057,.059,.064])
      cheek.ball('frill',[.188,.855,.058],[.032,.07,.035])
      cheek.spike('horn',.052,[[.119,.985,.086],[.156,1.031,.054],
        [.18,1.073,.021],[.177,1.106,-.005],[.163,1.138,-.02]],.012)
      for(const [y,h,x] of [[.865,.961,.258],[.808,.84,.258],[.765,.741,.226]]) {
        cheek.spike('frill',.043,[[.157,y,.088],[.206,y+.5*(h-y),.049],[x,h,.008]])
      }

      const wing=region(s>0?'wingL':'wingR',s,.008)
      const membrane=wing.ball('web',[.258,.557,-.165],.29)
      membrane.sd=(X,y,z)=>{
        const x=X*s, d=abs(z-wingZ(x,y))-.014
        if(d>.04 || x<.07 || x>.44) return max(d,.078-x,x-.436)
        const i=x<.24?1:x<.34?2:3
        const a=edge[i-1], b=edge[i], f=(x-a[0])/(b[0]-a[0])
        const low=a[1]+f*(b[1]-a[1])+.036*4*f*(1-f)
        let j=1
        while(j<leading.length-1 && leading[j][0]<x) j++
        const c=leading[j-1], e=leading[j]
        const high=c[1]+(x-c[0])*(e[1]-c[1])/(e[0]-c[0])
        return max(d,low-y,y-high-.005,.078-x,x-.436)
      }
      wing.tube('strut',frame(leading),.03,.011)
      wing.ball('strut',frame([leading[3]])[0],.026)
      wing.spike('ivory',.017,frame([[.25,.706],[.276,.738]]),.009)
      for(const [x,y] of edge.slice(1,3)) {
        wing.tube('strut',frame([[.25,.695],[(x+.25)/2+.012,.59],[x,y]]),.018,.009)
      }

      const arm=region('body',s,.016)
      arm.tube('arm',[[.112,.53,.062],[.166,.471,.095],[.182,.412,.13]],.059,.048)
      arm.tube('arm',[[.182,.412,.13],[.154,.384,.182],[.121,.362,.213]],.049,.042)
      arm.ball('arm',[.133,.398,.135],[.056,.063,.068])
      arm.ball('arm',[.124,.366,.211],[.052,.055,.042])
      for(const i of [-1,0,1]) {
        const x=.12+.028*i, y=.346-.014*i
        arm.tube('arm',[[x+.007,y+.018,.218],[x,y,.236]],.022,.016)
        arm.spike('claw',.013,[[x,y,.236],[x-.02,y-.024,.244]],.006)
      }
      const leg=region(s>0?'legL':'legR',s,.023)
      leg.ball('leg',[.163,.227,.004],[.099,.135,.121])
      leg.tube('leg',[[.18,.201,.017],[.161,.108,-.036],[.179,.052,.012]],.079,.055)
      leg.ball('leg',[.18,.046,.041],[.079,.054,.088])
      for(const i of [-1,0,1]) {
        const x=.186+.059*i, z=.141-.029*abs(i)-.009*i
        leg.tube('leg',[[.18+.029*i,.045,.058],[x,.031,z]],.037,.031)
        leg.spike('claw',.023,[[x,.033,z],[x+.007*i,.033,z+.022],
          [x+.014*i,.013,z+.042]],.007)
      }
    }

    const field=S.modelSource().field
    let mesh
    if(options) {
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=field.sdf(x,y,z)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1800000}))
      if(raw.points.length-raw.faces.length/2!==2) throw new Error('Cosmip sculpt has a tunnel')
      const target=options.targetTriangles??14000
      const reduced=K.procedural.geometry.simplifyQEM({points:raw.points,triangles:raw.faces},
        {target,minNormal:.18,maxPairs:6200000})
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      if(topology.faces.length!==target) throw new Error('Cosmip reduction failed '+reduced.status)
      // Each edge of a closed triangle mesh belongs to two faces.
      if(topology.points.length-topology.faces.length/2!==2) throw new Error('Cosmip surface has a tunnel')
      mesh=K.model.fromSculpt(S,{name:'Cosmip',bounds,resolution,topology,fur:false})
      const neighbors=mesh.points.map(()=>new Set())
      for(const f of mesh.faces) for(const i of f) for(const j of f) if(i!==j) neighbors[i].add(j)
      mesh.points=mesh.points.map((p,i)=>{
        const avg=[0,0,0]
        for(const j of neighbors[i]) for(let k=0;k<3;k++) avg[k]+=mesh.points[j][k]/neighbors[i].size
        p=V.lerp(p,avg,.31)
        const solid=field.renderSurface(...p).body
        if(solid.tip) {
          const taper=solid.kind==='claw'?.71:.94
          p=V.lerp(p,solid.point,taper*fade(.028,.003,V.dist(p,solid.tip)))
        }
        return p
      })
      for(const p of mesh.points) p[1]=max(0,p[1]-.009*fade(.044,.009,p[1]))
      mesh.sampleSurface=sampleSurface
    }

    S.bake()
    const world=B.finish({cam:{target:[0,.575,-.1],dist:2.85,pitch:.1,yaw:.36}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/4, rise=.008*sin(2*a)
      pup.pose.body={pos:[0,rise,0]}
      pup.pose.head={rot:[2.8*sin(2*a-.5),8*sin(a),2*cos(a)]}
      pup.pose.tail={rot:[3*sin(2*a+.45),7*sin(a-.8),0]}
      for(const s of [1,-1]) {
        const side=s>0?'L':'R'
        pup.pose['leg'+side]={pos:[0,-rise,0]}
        pup.pose['wing'+side]={rot:[2*sin(2*a),s*6*cos(2*a),s*5*sin(2*a-.4)]}
      }
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:4,pose}]})
    const names=['body','head','tail','wingL','wingR','legL','legR']
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||anchors.length!==7) throw new Error('Missing Cosmip joint')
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
    // Keep diffusion from carrying breathing motion into the soles.
    mesh.points.forEach(([x,y],i)=>{
      if(y<.063) skin[i]=[[names.indexOf(x>0?'legL':'legR'),1]]
    })
    if(skin.some(row=>!row.length || row.some(([i,w])=>!names[i]||!Number.isFinite(w)||w<0)
      || abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Invalid Cosmip skin')
    model.meshes[0].weights=skin
    return model

    function sampleSurface([X,y,z],n) {
      const solid=field.renderSurface(X,y,z).body, x=abs(X)
      const finger=(x-.12)-.68*(y-.346)
      const gap=abs(finger-.037*Math.round(finger/.037))
      const kind=solid.kind==='arm' && z>.221 && y<.352-.5*(x-.12)-1.55*gap?'claw':solid.kind
      let c, roughness=.48, emission=[0,0,0]
      const ink=[24,21,39], gold=[255,224,139]
      const warp=B.n3(x*15,y*13,z*15)-.5
      let value=.797+.054*n[1]+.42*strokes(B,x,y,z)
      if(kind==='web') {
        const t=fade(.671,.457,y+.02*warp)
        const h=.695-y, u=x-.25-.012*sin(14*h)
        const rib=min(abs(u+.045*h),abs(u-.389*h))
        const strut=fade(.012,.004,rib)
        c=mix(mix([46,50,107],[183,131,238],t),[33,67,96],strut)
        value*=.82+.18*fade(.008,.032,rib)
        emission=[.028,.01,.056].map(e=>e*t*(1-strut))
      } else if(kind==='star') {
        c=mix([223,125,24],[255,215,85],fade(-.6,.69,n[1]+.36*n[2]))
        emission=[.24,.083,.006]
        roughness=.32
      } else if(['horn','claw','ivory','ridge'].includes(kind)) {
        c=mix([189,137,78],[255,235,186],fade(-.8,.68,n[1]+.33*n[2]))
        if(kind==='horn') {
          const band=abs(sin(12*solid.along(X,y,z)+.31*n[2]))
          value*=.67+.34*fade(.02,.35,band)
        }
        value*=.87
        roughness=.38
      } else {
        c=mix([29,51,84],[61,124,156],fade(-.85,.73,n[1]+.24*n[2]+.5*warp))
        if(kind==='frill') {
          const rim=abs(y-.847-1.33*(x-.18))
          c=mix(c,[148,104,213],fade(.2,.64,abs(n[2]))*fade(.173,.208,x)*fade(.003,.016,rim))
        }
        const dot=(u,v,r)=>fade(r+.002,r-.001,hypot(u,v))
        function sparkle(u,v,r) {
          const f=Math.sqrt(abs(u)/r)+Math.sqrt(abs(v)/(1.23*r))
          const shine=max(fade(1.12,.87,f),dot(u+.022,v-.013,.0038),dot(u-.016,v+.021,.003))
          c=mix(c,gold,shine)
          emission=[.3*shine,.175*shine,.044*shine]
        }
        if(kind==='torso'||kind==='tail') {
          const width=.079+.069*fade(.63,.308,y)-.058*fade(.259,.117,y)
          const belly=kind==='tail'?fade(.29,.53,-n[1]+.4*n[2]):
            fade(.028,.073,z+.051*fade(.24,.12,y))*fade(width+.005,width-.004,x)
          const phase=kind==='tail'?14*(y+z+.56*X):14*(y-1.98*x*x+.051*z)
          const p=phase-Math.floor(phase)
          c=mix(c,mix([222,181,134],[255,238,205],fade(.015,.38,p)),belly)
          value*=1-belly*(.105+.22*fade(.069,.006,min(p,1-p)))
        }
        if((kind==='face'&&y>.935)||(kind==='torso'&&z<0)||(kind==='tail'&&n[1]>-.2)) {
          const u=x*33+z*11+.52*warp, v=(y-z)*24+.39*warp
          const a=u-Math.round(u), b=v-Math.round(v)
          c=mix(c,[169,132,227],.69*fade(.29+.17*warp,.09,hypot(a,b))*fade(-.25,.15,warp))
        }
        if(kind==='torso' && z<-.05) sparkle(x-.091,y-.448,.022)
        if(kind==='arm' && y>.43) sparkle(.82*(x-.184)-.57*(z-.132),y-.493,.015)
        if(kind==='leg' && y>.15) sparkle(.76*(x-.212)-.65*(z-.099),y-.267,.02)
        if(kind==='face') {
          if(x>.105 && z>.116 && y<.833) sparkle(.62*(x-.164)-.785*(z-.232),y-.788,.02)
          const lip=.735+.033*fade(.017,.111,x)-.004*cos(91*x)
          const smile=fade(.006,.001,abs(y-lip))*fade(.121,.101,x)*fade(.249,.299,z)
          c=mix(c,ink,smile)
          if(z>.35) {
            const nose=hypot((x-.039)/.009,(y-.791-.48*(x-.039))/.006)
            c=mix(c,ink,fade(1.3,.8,nose))
          }
          if(z>.14 && y>.786) {
            // Wrap the outer iris around the cheek so it stays visible in profile.
            const arc=.8*(x-.123)-.6*(z-.267)
            const u=arc/(.049+.042*fade(-.01,.091,arc)), v=(y-.856)/.056
            const rim=hypot(u,v*(1+.065*u*u))
            const arch=1.53-.31*(u-.05)**2
            c=mix(c,[28,44,69],.83*fade(.084,.019,abs(v-arch))*fade(.86,.38,abs(u)))
            const iris=fade(.98,.88,rim)
            const pupil=fade(.62,.54,hypot(u-.019,v*.78))
            const glint=max(fade(.217,.152,hypot(u+.28*Math.sign(X),v-.365)),fade(.105,.05,hypot(u-.29*Math.sign(X),v+.35)))
            c=mix(c,ink,fade(1.19,1.065,rim-.045*v))
            c=mix(c,mix([87,45,16],[248,181,51],fade(.58,-.64,v)),iris*(1-pupil))
            c=mix(c,[255,255,244],glint)
            if(rim<1.1) {
              emission=[.091,.041,.003].map(e=>e*iris*(1-pupil)+.49*glint)
              roughness=.24
              value=.94
            }
          }
        }
      }
      const d=field.sdf(X,y,z)
      const blocked=h=>fade(.88,.08,(field.sdf(X+h*n[0],y+h*n[1],z+h*n[2])-d)/h)
      value*=1-.22*blocked(.032)-.195*blocked(.082)
      return {color:c.map(v=>max(0,min(1,v*value/255))**2.2),normal:n,roughness,metallic:0,emission}
    }
  }
  return {id:'cosmip',name:'Cosmip',seed:97,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
