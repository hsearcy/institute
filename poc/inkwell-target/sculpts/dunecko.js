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
  if(size<points.length*.99) throw new Error('Disconnected Dunecko part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const coat={r:[1,2,3,4]}, res=.017
    const ball=(tag,p,r,k=.03)=>S.ball(p,r,coat,{tag,k,res})
    const sweep=(tag,p,r,end,k=.02)=>S.tube(p,r,end,coat,{tag,k,res})
    const parts={}, weightZones=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.29,0])
    joint('head',[0,.504,.239],'body',.198)
    joint('tail',[0,.282,-.276],'body',.155)
    for(const s of [1,-1]) joint(s>0?'earL':'earR',[s*.218,.63,.283],'head',.094)

    ball('body',[0,.276,-.024],[.157,.135,.327])
    ball('body',[0,.295,.117],[.161,.183,.17],.062)
    sweep('body',[[0,.315,.15],[0,.404,.204],[0,.563,.242]],.154,.123,.065)
    ball('head',[0,.667,.294],[.254,.195,.209],.054)
    ball('head',[0,.61,.391],[.247,.118,.19],.046)
    ball('head',[0,.62,.493],[.182,.076,.147],.032)
    ball('head',[0,.562,.456],[.179,.072,.165],.037)
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', ear='ear'+side, front='legF'+side, back='legB'+side
      // Round eye turrets with a raised arch above each lid.
      ball('head',[s*.141,.747,.352],[.096,.115,.112],.047)
      ball('head',[s*.147,.735,.41],[.095,.087,.094],.023)
      sweep('head',[[s*.08,.746,.467],[s*.107,.804,.459],[s*.15,.823,.444],
        [s*.202,.807,.402],[s*.221,.763,.359]],.025,.024,.022)
      ball('head',[s*.178,.625,.386],[.081,.073,.112],.043)
      for(const [h,x,y,z] of [[.684,.302,.717,.201],[.639,.319,.628,.191],
        [.589,.298,.542,.21],[.55,.255,.492,.224]]) {
        sweep(ear,[[s*.182,h,.321],[s*(x-.051),h,.261],[s*x,y,z]],
          t=>.012+.04*(1-t*t),0,.011)
      }

      joint(front,[s*.125,.303,.132],'body',.139)
      joint(back,[s*.119,.272,-.153],'body',.141)
      sweep(front,[[s*.123,.317,.141],[s*.183,.253,.117],[s*.217,.176,.086]],.067,.049,.035)
      sweep(front,[[s*.217,.177,.088],[s*.21,.126,.158],[s*.19,.052,.216]],.057,.04,.021)
      sweep(back,[[s*.116,.283,-.168],[s*.184,.228,-.137],[s*.222,.168,-.089]],.089,.067,.036)
      sweep(back,[[s*.222,.168,-.089],[s*.232,.109,-.166],[s*.225,.054,-.232]],.06,.038,.019)
      for(const [tag,x,z,angle] of [[front,.19,.217,.11],[back,.227,-.232,1.43]]) {
        ball(tag,[s*x,.036,z],[.059,.044,.057],.016)
        for(const i of [-1,0,1]) {
          const a=angle+.81*i
          const toe=(d,h)=>[s*(x+d*sin(a)),h,z+d*cos(a)]
          const end=toe(i?.102:.123,.017)
          sweep(tag,[toe(.025,.028),toe(.068,.018),end],.024,.015,.006)
          ball(tag,end,[.022,.022,.022],.005)
        }
      }
    }

    // The curl leans out to one side so the tip clears the back in idle.
    const coil=[[0,.282,-.238],[-.026,.268,-.353]]
    for(let i=1;i<=32;i++) {
      const t=i/32, a=t*4.42
      coil.push([-.026-.266*sin(t*2.66)+.043*sin(2*PI*t),.442-(.174-.039*t*t)*cos(a),
        -.353-.18*t-(.237-.082*t*t)*sin(a)])
    }
    const tail=sweep('tail',coil,t=>.094+.017*sin(PI*t*1.6)-.042*t*t-.019*fade(.93,1,t),0,.042)

    const {sdf}=S.modelSource().field
    // Anchor each cut stone to the local tangent plane, from crown to rump.
    const gems=[]
    function stone(x,y,z,ny,nz,w,h) {
      const p=[x,y,z]
      for(let i=0;i<8;i++) {
        const d=sdf(...p)
        p[1]-=ny*d
        p[2]-=nz*d
      }
      const n=K.V.norm(p.map((_,i)=>{
        const q=p.slice()
        q[i]+=.001
        return sdf(...q)-sdf(...p)
      }))
      const v=K.V.norm([0,n[2],-n[1]])
      gems.push({p,u:K.V.cross(v,n),v,w,h})
    }
    stone(0,.878,.391,.85,.53,.051,.059)
    stone(0,.767,.496,.43,.9,.018,.025)
    stone(.047,.815,.455,.64,.77,.017,.027)
    stone(0,.746,.055,.46,-.89,.048,.057)
    stone(0,.611,.052,0,-1,.032,.041)
    for(const y of [.788,.666]) stone(.094,y,.052,.27,-.96,.024,.037)
    for(const [z,w] of [[.064,.03],[-.045,.039],[-.151,.03],[-.235,.019]]) {
      stone(0,.47,z,1,0,w,w*1.23)
      if(z>-.2) stone(.088,.46,z,1,0,w*.63,w*.82)
    }
    function diamond(x,y,z) {
      for(const {p,u,v,w,h} of gems) {
        const dx=abs(x)-p[0], dy=y-p[1], dz=z-p[2]
        if(dx*dx+dy*dy+dz*dz>(h+.014)**2) continue
        const a=(u[0]*dx+u[1]*dy+u[2]*dz)/w, b=(v[1]*dy+v[2]*dz)/h
        const r=abs(a)+abs(b)
        if(r<1.19) return {a,b,r,w}
      }
    }

    let mesh
    if(options) {
      const bounds={min:[-.429,-.045,-.94],max:[.429,.936,.669]}, resolution=.013
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        let d=max(-y,sdf(x,y,z))
        if(y>.297 && abs(d)<.04) {
          const gem=diamond(x,y,z)
          if(gem) d-=gem.w*.63*max(0,1-gem.r)
        }
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:850000}))
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??14000,minNormal:.18,maxPairs:5500000})
      if(status!=='ok') throw new Error('Dunecko reduction failed: '+status)
      mesh=K.model.fromSculpt(S,{name:'Dunecko',fur:false,bounds,resolution,
        topology:{points,faces:triangles,closed:true}})
      mesh.points=mesh.points.map(([x,y,z])=>[x,y<.004?0:y,z])
      mesh.sampleSurface=sampleSurface
    }

    const cream=[250,215,160], ink=[64,31,21]
    const freckles=[[.019,.672,.006],[.041,.682,.004],[.05,.666,.007],
      [.183,.638,.009],[.205,.655,.007],[.213,.623,.007],[.23,.639,.011]]
    function sampleSurface(p,n) {
      const [X,y,z]=p, x=abs(X), tag=mesh.tagAt(p)
      const wash=B.n3(X*9,y*10,z*8)-.5
      const brush=strokes(B,x+.013*wash,y+.4*z,z+.3*x)
      const h=y+.009*brush
      let c=mix([189,111,54],[240,172,83],fade(-.8,.6,n[1]+.15*wash))
      let roughness=.69, emission=[0,0,0]
      function paint(light=1) {
        return {color:c.map(v=>min(1,v*light/255)**2.2),normal:n,metallic:0,roughness,emission}
      }
      const gem=y>.297 && diamond(X,y,z)
      if(gem) {
        const {a,b,r}=gem
        const shade=.45+.19*Math.sign(a*X)+.21*Math.sign(b)+.1*r
        c=mix([3,89,100],[97,249,219],shade)
        const glint=max(fade(.095,.012,abs(a)),fade(.072,.01,abs(b)),fade(.24,.08,hypot(a+.26,b-.34)))
        c=mix(c,[225,255,242],glint*.85)
        c=mix(c,[14,69,65],fade(.85,1.04,r))
        const glow=fade(1.01,.74,r)
        emission=[.01*glow,.22*glow*shade,.19*glow*shade]
        roughness=.22
        return paint(.92)
      }
      if(tag==='tail') {
        const t=tail.along(X,y,z)
        const stripe=cos(PI*(t*10.6+.48+.135*wash+.051*sin(104*y+79*X)))
        c=mix([240,176,96],[255,216,148],fade(.12,.74,t))
        c=mix(c,[173,78,40],fade(-.14,.04,stripe))
        c=mix(c,[209,106,59],fade(.03,.72,stripe))
        const tip=fade(.86,.871,t)
        c=mix(c,mix([11,131,138],[107,247,224],fade(-.65,.9,n[1])),tip)
        emission=[.009*tip,.22*tip,.19*tip]
        roughness-=.47*tip
      } else if(tag==='head' && z>.307) {
        // Wrap the lid around the eye turret and stop it at the snout.
        const u=(Math.atan2(x-.147,z-.41)-.427)/1.057, v=(y-.735)/.065
        const r=hypot(u,v), lid=.492+.126*u-.298*u*u
        const edge=max(r-1,v-lid,(z-.549)*32)
        c=mix(c,[117,56,27],.73*fade(1.33,.97,r))
        c=mix(c,[255,211,116],.8*fade(.35,.07,abs(v-lid-.37))*fade(1.15,.82,abs(u)))
        if(edge<.085) {
          const gaze=u+.203-.39*max(0,u+.09)
          const iris=hypot(gaze/.714,(v+.153)/.88)
          const pupil=hypot(gaze/.404,(v+.085)/.642)
          c=mix([13,68,48],[94,164,74],fade(.2,-.54,v))
          c=mix(c,[241,159,43],fade(.53,.91,iris))
          c=mix(c,[72,39,18],fade(.83,1,iris))
          c=mix(c,[255,222,144],fade(1,1.07,iris))
          c=mix(c,[23,15,12],fade(1.07,.96,pupil))
          c=mix(c,[42,19,13],fade(-.071,.006,max(r-1,v-lid+.082)))
          const du=Math.sign(X)*gaze
          const flash=max(fade(.166,.107,hypot(du+.154,v-.088)),fade(.095,.04,hypot(du-.21,v+.477)))
          c=mix(c,[255,255,255],flash)
          emission=[.34*flash,.34*flash+.06*fade(.69,.43,iris)*fade(.41,.67,pupil),.34*flash]
          roughness=.29
          return paint()
        }
        const q=x+.5*(.64-z)
        const lip=.6-.008*sin(q*18)+.012*fade(.17,.267,q)-.007*fade(.263,.29,q)
        const corner=fade(.315,.273,q)
        c=mix(c,cream,fade(lip+.004,lip-.008,y)*fade(.315,.378,z))
        c=mix(c,ink,corner*fade(.006,.0016,abs(y-lip)))
        const pit=hypot((x-.043)/.0085,(y-.636-.47*(x-.043))/.007)
        c=mix(c,ink,fade(1.18,.64,pit)*fade(.59,.617,z))
        if(z>.394) for(const [a,b,radius] of freckles) {
          const d=hypot(x-a,y-b)/radius
          c=mix(c,[161,77,33],.47*fade(1.21,.69,d))
        }
      } else if(tag.startsWith('ear')) {
        c=mix([171,86,38],[255,195,101],fade(-.56,.55,n[1]+.4*n[2]))
      } else if(tag==='body' || tag==='head') {
        const bib=max(fade(.328,.294,h+.81*x),fade(.145,.206,z-1.03*x)*fade(.609,.499,y))
        c=mix(c,cream,bib)
      } else {
        c=mix(c,[248,186,101],fade(.119,.027,y))
      }
      if(tag!=='tail' && (z<.14 || x>.119 && (z<.377 || y<.383)) && y>.086) {
        const spots=B.n3(34*x,33*y,34*z)
        c=mix(c,[152,73,28],.265*fade(.726,.813,spots))
        c=mix(c,[255,224,156],.32*fade(.25,.145,spots))
      }
      const open=d=>fade(0,d,sdf(X+d*n[0],y+d*n[1],z+d*n[2]))
      const ao=.64+.21*open(.028)+.15*open(.081)
      return paint(ao*(.821-.018*n[1]+.29*brush+.059*wash))
    }

    S.bake()
    const world=B.finish({cam:{target:[0,.44,-.089],dist:2.9,pitch:.12,yaw:.63}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/2.4
      pup.pose.head={rot:[1.7*sin(2*a),4*sin(a),1.9*sin(a)]}
      pup.pose.tail={rot:[3*sin(2*a),9*sin(a),2*sin(2*a)]}
      pup.pose.earL={rot:[0,0,9*(.5+.5*sin(a))**16]}
      pup.pose.earR={rot:[0,0,-8*(.5+.5*sin(a-.43))**16]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const clips=[{name:'Idle',duration:2.4,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Strip cell bones and use the same anchor order for parents, keys and skin.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.some(i=>i<0)) throw new Error('Missing Dunecko joint')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    model.meshes[0].weights=skin
    if(model.joints.length!==9 || skin.some(row=>!row.length ||
      row.some(([i,w])=>i<0 || i>=9 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Dunecko skin')
    return model
  }
  return {id:'dunecko',name:'Dunecko',seed:43,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
