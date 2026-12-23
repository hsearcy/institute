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
  if(size<=points.length*.99) throw new Error('Disconnected Ashwing part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const {V}=K, resolution=.013
  const bounds={min:[-.624,-.052,-.871],max:[.624,1.508,.481]}
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(radius) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.5,0])
    joint('head',[0,1.072,.103],.103)
    joint('tail',[0,.445,-.104],.178)
    for(const s of [1,-1]) joint(s>0?'wingL':'wingR',[s*.094,.832,-.071])
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.123,.464,-.009],.129)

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

    const body=region('body',1,.042)
    body.ball('torso',[0,.476,-.03],[.142,.16,.151])
    body.ball('torso',[0,.649,.016],[.12,.226,.13])
    body.ball('torso',[0,.756,.076],[.147,.172,.177])
    body.tube('torso',[[0,.803,.08],[0,.947,.067],[0,1.103,.115]],.108,.079)
    const face=region('head',1,.026)
    face.ball('face',[0,1.163,.147],[.136,.128,.148])
    face.ball('face',[0,1.119,.24],[.091,.069,.106])
    face.ball('face',[0,1.099,.312],[.076,.053,.056])
    face.ball('face',[0,1.071,.271],[.083,.039,.094])
    face.spike('slate',.024,[[0,1.252,.221],[0,1.291,.192],[0,1.325,.145]])
    face.spike('slate',.02,[[0,1.232,.267],[0,1.282,.256]])

    // The tail curves to the right so the flame clears the heel in front view.
    const tail=region('tail',1,.015)
    const sweep=[[0,.46,-.087],[0,.388,-.186],[-.012,.268,-.297],[-.044,.194,-.386],
      [-.097,.151,-.471],[-.17,.138,-.548],[-.239,.148,-.61],[-.312,.193,-.668]]
    tail.tube('tail',sweep,t=>.029+.102*(1-t)**1.7)
    const fire=region('tail',1,.013)
    fire.ball('fire',[-.338,.214,-.688],[.055,.069,.054])
    fire.spike('fire',.046,[[-.343,.22,-.694],[-.354,.28,-.704],[-.333,.342,-.689],[-.35,.396,-.706]],.026)
    fire.spike('fire',.035,[[-.338,.195,-.692],[-.393,.236,-.74],[-.412,.282,-.752],[-.404,.322,-.743]])
    fire.spike('fire',.031,[[-.318,.207,-.67],[-.29,.252,-.642],[-.302,.301,-.644]])
    fire.spike('fire',.024,[[-.36,.193,-.71],[-.419,.181,-.761],[-.46,.204,-.79]])
    for(const [y,z,r] of [[1.248,.037,.028],[1.178,.02,.025],[1.109,.025,.025],[1.046,.014,.028],
      [.982,-.012,.027],[.911,-.035,.027],[.84,-.064,.028],[.766,-.088,.029],[.689,-.111,.03],
      [.614,-.129,.032],[.545,-.16,.028]]) {
      const ridge=region(y>1.07?'head':'body')
      ridge.spike('slate',r,[[0,y,z],[0,y+.012,z-.038],[0,y+.004,z-.074]])
    }
    for(let i=1;i<7;i++) {
      const [x,y,z]=sweep[i], r=.029-i*.002, h=.116-i*.012
      tail.spike('slate',r,[[x,y+h*.53,z-h*.42],[x,y+h,z-h*.73],[x-.018,y+h*1.18,z-h]])
    }

    // Each rib lies on the same swept sheet. The trailing edge bows between digits.
    const wingZ=(x,y)=>-.076-.51*(x-.12)+.19*(y-.852)+.044*sin((x-.115)*7)
    const edge=[[.065,.578,0],[.278,.681,.088],[.419,.626,.095],[.55,.564,.086]]
    const leading=[[.075,.812],[.239,.914],[.313,1.171],[.498,.947],[.557,.746],[.55,.571]]
    for(const s of [1,-1]) {
      const cheek=region('head',s,.013)
      cheek.ball('face',[.083,1.171,.236],[.054,.055,.055])
      cheek.tube('face',[[.026,1.183,.277],[.086,1.222,.248],[.127,1.23,.183]],.021,.03)
      cheek.tube('face',[[.071,1.111,.267],[.118,1.132,.186]],.027,.033)
      cheek.spike('horn',.044,[[.078,1.238,.13],[.114,1.31,.074],[.136,1.346,.005],
        [.132,1.382,-.03],[.156,1.432,-.061]],.021)
      for(let i=0;i<3;i++) {
        const y=1.19-.058*i
        cheek.spike('slate',.026-i*.003,[[.098,y,.163],[.143-i*.012,y+.002,.106],
          [.18-i*.014,y+.052-i*.034,.052+i*.017]])
      }

      const wing=region(s>0?'wingL':'wingR',s,.009)
      const membrane=wing.ball('web',[.306,.85,-.197],.456)
      membrane.sd=(X,y,z)=>{
        const x=X*s, d=abs(z-wingZ(x,y))-.014
        if(d>.045 || x<.04 || x>.59) return max(d,.065-x,x-.554)
        let i=x<.278?1:x<.419?2:3
        const a=edge[i-1], b=edge[i], f=max(0,min(1,(x-a[0])/(b[0]-a[0])))
        const low=a[1]+f*(b[1]-a[1])+b[2]*4*f*(1-f)
        i=x<.239?1:x<.313?2:x<.498?3:4
        const c=leading[i-1], e=leading[i]
        const high=c[1]+(x-c[0])*(e[1]-c[1])/(e[0]-c[0])
        return max(d,low-y,y-high,.065-x,x-.55)
      }
      const frame=rows=>rows.map(([x,y])=>[x,y,wingZ(x,y)])
      wing.tube('strut',frame(leading),.04,.018)
      wing.ball('strut',frame([leading[2]])[0],.041)
      wing.spike('slate',.026,frame([[.313,1.19],[.339,1.234],[.377,1.253]]))
      wing.spike('slate',.02,frame([[.551,.585],[.542,.531],[.516,.5]]))
      for(const [x,y] of edge.slice(1,3)) {
        wing.tube('strut',frame([[.313,1.16],[(x+.313)/2+.011,.91],[x,y]]),.026,.014)
        wing.spike('slate',.015,frame([[x,y+.02],[x-.012,y-.035]]))
      }

      const arm=region('body',s,.009)
      arm.ball('arm',[.143,.795,.085],[.068,.081,.076])
      arm.tube('arm',[[.154,.778,.085],[.197,.697,.055],[.208,.632,.059]],.053,.038)
      arm.tube('arm',[[.208,.634,.059],[.199,.588,.104],[.165,.504,.208]],.048,.034)
      arm.spike('slate',.021,[[.22,.608,.085],[.249,.659,.044]])
      arm.spike('slate',.018,[[.211,.562,.126],[.244,.6,.098]])
      arm.ball('arm',[.157,.479,.222],[.046,.042,.038])
      for(const i of [-1,0,1]) {
        const x=.152+.048*i, y=.411+.009*abs(i), z=.255-.017*i
        arm.tube('arm',[[.158+.029*i,.477,.224],[x,y+.025,z],[x,y,z]],.022,.016)
        arm.spike('claw',.017,[[x,y+.006,z],[x-.004,y-.016,z-.006],[x-.015,y-.029,z-.024]],.01)
      }
      const leg=region(s>0?'legL':'legR',s,.021)
      leg.ball('leg',[.138,.435,-.011],[.084,.114,.098])
      leg.tube('leg',[[.137,.449,-.011],[.183,.314,.086]],.086,.06)
      leg.ball('leg',[.18,.314,.092],[.056,.058,.063])
      leg.tube('leg',[[.182,.31,.079],[.162,.189,-.055],[.178,.08,.015]],.055,.045)
      leg.ball('leg',[.169,.176,-.039],[.05,.056,.06])
      leg.ball('leg',[.181,.051,.047],[.069,.055,.094])
      leg.spike('claw',.024,[[.151,.078,.012],[.121,.067,-.024],[.113,.04,-.046]])
      for(const i of [-1,0,1]) {
        const x=.197+.073*i, z=.195-.036*abs(i)-.018*i
        leg.tube('leg',[[.18+.029*i,.055,.058],[x,.042,z]],.04,.032)
        leg.spike('claw',.029,[[x,.045,z],[x+.016*i+.005,.049,z+.027],
          [x+.031*i+.01,.018,z+.058]],.014)
      }
    }

    const field=S.modelSource().field
    const span=1.1
    let mesh
    if(options) {
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=field.sdf(x,y,z)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1600000}))
      const target=options.targetTriangles??14500
      const reduced=K.procedural.geometry.simplifyQEM({points:raw.points,triangles:raw.faces},
        {target,minNormal:.18,maxPairs:6200000})
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      if(topology.faces.length!==target) throw new Error('Ashwing reduction failed '+reduced.status)
      // Each edge of a closed triangle mesh belongs to two faces.
      if(topology.points.length-topology.faces.length/2!==2) throw new Error('Ashwing surface has a tunnel')
      mesh=K.model.fromSculpt(S,{name:'Ashwing',bounds,resolution,topology,fur:false})
      const neighbors=mesh.points.map(()=>new Set())
      for(const f of mesh.faces) for(const i of f) for(const j of f) if(i!==j) neighbors[i].add(j)
      mesh.points=mesh.points.map((p,i)=>{
        const avg=[0,0,0]
        for(const j of neighbors[i]) for(let k=0;k<3;k++) avg[k]+=mesh.points[j][k]/neighbors[i].size
        p=V.lerp(p,avg,.31)
        const solid=field.renderSurface(...p).body
        if(solid.tip) {
          const taper=solid.kind==='claw'?.71:.94
          p=V.lerp(p,solid.point,taper*fade(.038,.004,V.dist(p,solid.tip)))
        }
        if(solid.tag.startsWith('wing')) p[0]+=(span-1)*Math.sign(p[0])*max(0,abs(p[0])-.12)
        return p
      })
      const top=max(...mesh.points.map(p=>p[1]))
      // Only the lowest point of each curved talon touches the pad plane.
      function talon([x,y,z]) {
        const i=abs(x)<.151?-1:abs(x)>.255?1:0
        if(y<.065 && z>.212-.036*abs(i)-.018*i) return Math.sign(x)*(2+i)
      }
      const soles=new Map()
      for(const p of mesh.points) {
        const key=talon(p)
        if(key) soles.set(key,min(p[1],soles.get(key)??Infinity))
      }
      if(soles.size!==6) throw new Error('Missing Ashwing talon')
      for(const p of mesh.points) {
        const drop=soles.get(talon(p))??.015
        p[1]=max(0,p[1]-drop*fade(.055,.02,p[1]))+(1.45-top)*fade(1.31,top,p[1])
      }
      mesh.sampleSurface=sampleSurface
    }

    S.bake()
    const world=B.finish({cam:{target:[0,.725,-.1],dist:3.45,pitch:.1,yaw:.36}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/4, rise=.012*sin(2*a)
      pup.pose.body={pos:[0,rise,0]}
      pup.pose.head={rot:[2.8*sin(2*a-.5),8*sin(a),2*cos(a)]}
      pup.pose.tail={rot:[3*sin(2*a+.45),12*sin(a-.8),0]}
      for(const s of [1,-1]) {
        const side=s>0?'L':'R'
        pup.pose['leg'+side]={pos:[0,-rise,0]}
        pup.pose['wing'+side]={rot:[2*sin(2*a),s*6*cos(2*a),s*5*sin(2*a-.4)]}
      }
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:4,pose}]})
    const names=puppet.order
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||anchors.length!==7) throw new Error('Missing Ashwing joint')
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
    if(skin.some(row=>!row.length || row.some(([i,w])=>!names[i]||!Number.isFinite(w)||w<0)
      || abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Invalid Ashwing skin')
    model.meshes[0].weights=skin
    return model

    function sampleSurface([X,y,z],n) {
      if(z<-.044 && y>.47 && abs(X)>.12) X=Math.sign(X)*(.12+(abs(X)-.12)/span)
      const solid=field.renderSurface(X,y,z).body, x=abs(X)
      const kind=solid.kind==='arm' && y<.417+.008*fade(.015,.033,abs(x-.152))?'claw':solid.kind
      const ink=[42,19,22]
      let c=[205,89,55], roughness=.56, emission=[0,0,0]
      let value=.775+.075*n[1]+.5*strokes(B,x,y,z)
      const basalt=[56,56,61], slate=[78,77,84]
      const warp=B.n3(14*x,16*y,14*z)-.5
      if(kind==='web') {
        const t=1.16-y
        const u=x-.313-.01*sin(7*t)
        const seam=min(abs(u+.077*t),abs(u-.202*t))
        c=mix(basalt,slate,fade(0,.55,t+.05*warp))
        value*=.65+.35*fade(.013,.05,seam)
        // A kinked hot fissure and a cooler, shorter fork in each panel.
        for(const slope of [-.3,.063,.37]) {
          const d=u-t*slope+.009*sin(57*t+7*slope)+.004*sin(121*t)+.007*warp
          const fork=abs(d+.51*(t-.29))+.65*max(0,.29-t,t-.371)
          const r=min(abs(d),fork+.001)
          const end=fade(.092,.217,t)*fade(.47,.335,t)
          const glow=end*(.58*fade(.005,.0005,r)+.16*fade(.017,.002,r))
          c=mix(c,[255,175,70],glow)
          emission=[max(emission[0],glow),max(emission[1],glow*.36),max(emission[2],glow*.051)]
        }
      } else if(kind==='fire') {
        const heat=fade(.335,.17,y+.032*sin(81*x+13*z)+.7*abs(X+.342))
        const core=fade(.65,1,heat)
        c=mix(mix([242,98,29],[255,207,72],fade(.04,.72,heat)),[255,242,180],core)
        emission=[.17+.3*heat,.021+.19*heat+.16*core,.004+.017*heat+.18*core]
        value=.72
        roughness=.32
      } else if(kind==='horn'||kind==='slate'||kind==='claw') {
        c=mix(basalt,slate,fade(-.85,.64,n[1]+.15*n[2]+.55*warp))
        if(kind==='horn') {
          const band=abs(sin(13*solid.along(X,y,z)+.36*n[2]))
          value*=.65+.44*fade(.03,.41,band)
        }
        roughness=.36
      } else {
        c=mix([154,51,39],[230,111,64],fade(-.87,.72,n[1]+.2*n[2]+.39*warp))
        const v=y*24+z*6+.12*warp
        const u=23*(x-.68*z)+.5*Math.floor(v)
        const scallop=v-Math.floor(v)-.86*(u-Math.round(u))**2
        const scale=fade(.112,.016,abs(scallop-.12))
        const scaleShade=.08*fade(.22,0,abs(scallop-.31))-.19*scale
        if(kind==='arm'||kind==='leg') value*=1+scaleShade
        if(kind==='torso'||kind==='tail') {
          const width=.058+.05*fade(.963,.76,y)-.033*fade(.718,.53,y)
          const belly=kind==='tail'?fade(.4,.65,-n[1]+.28*n[2]):
            fade(.042,.068,z+.05*fade(.56,.34,y))*fade(width+.009,width-.004,x)
          const phase=kind==='tail'?10.8*(y+z+.32*X):14.5*(y-.52*x+.075*z)
          const p=phase-Math.floor(phase)
          const gold=mix([192,132,71],[254,213,131],fade(.03,.53,p))
          c=mix(c,gold,belly)
          value*=1+belly*(-.055-.46*fade(.105,.014,min(p,1-p)))+(1-belly)*scaleShade
        }
        if(kind==='face') {
          const lip=1.072+.023*fade(.342,.207,z)+.014*fade(.047,.092,x)-.004*cos(76*x)+.006*fade(.054,.104,X)
          const smile=y-lip
          const jaw=fade(.157,.21,z)
          c=mix(c,[255,207,129],jaw*fade(.003,-.004,smile))
          c=mix(c,ink,jaw*fade(.008,.002,abs(smile)))
          if(z>.34) {
            const nose=hypot((x-.038)/.01,(y-1.124-.48*(x-.038))/.0075)
            c=mix(c,ink,fade(1.2,.73,nose))
          }
          if(x>.106 && z>.135 && z<.219) {
            const dash=(a,b)=>hypot((z-a)/.021,(y-b+.5*(z-a))/.008)
            c=mix(c,[255,192,87],fade(1.16,.73,min(dash(.182,1.151),dash(.161,1.142))))
          }
          if(z>.188 && z<.34 && y>1.119) {
            const u=(.808*(x-.088)-.589*(z-.283))/.043, v=(y-1.173)/.037-.38*u
            const rim=max(hypot(u,v*(1+.38*u*u)),v-.28*u+.2)
            const iris=fade(.98,.77,rim)
            const pupil=fade(1,.75,hypot((u+.16)/.285,(v+.36*u)/.85))
            const glint=max(fade(.175,.07,hypot(u+.33,v-.39)),fade(.13,.046,hypot(u-.28,v+.37)))
            const eye=mix([112,40,11],[252,176,34],fade(.62,-.56,v))
            c=mix(c,ink,fade(1.38,1.08,rim))
            c=mix(c,eye,iris*(1-pupil))
            c=mix(c,[255,254,235],glint)
            if(rim<1.06) {
              emission=[.081,.032,.003].map(a=>a*iris*(1-pupil)+.37*glint)
              roughness=.23
              value=1
            }
          }
        }
      }
      const d=field.sdf(X,y,z)
      const blocked=h=>fade(.88,.08,(field.sdf(X+h*n[0],y+h*n[1],z+h*n[2])-d)/h)
      value*=1-.19*blocked(.032)-.17*blocked(.082)
      return {color:c.map(v=>max(0,min(1,v*value/255))**2.2),normal:n,roughness,metallic:0,emission}
    }
  }
  return {id:'ashwing',name:'Ashwing',seed:97,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
