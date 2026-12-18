const {fade,mix,strokes}=require('./starter-finish')
const {abs,max,min,hypot,sin,cos,PI}=Math

// Discard tiny isolated samples along the crests before reducing the mesh.
function connectedSurface({points,faces}) {
  const parent=points.map((_,i)=>i)
  function root(i) {
    while(i!==parent[i]) i=parent[i]=parent[parent[i]]
    return i
  }
  for(const [a,b,c] of faces) {
    const r=root(a)
    parent[root(b)]=parent[root(c)]=r
  }
  const counts=new Map()
  for(let i=0;i<points.length;i++) counts.set(root(i),(counts.get(root(i))||0)+1)
  const [main,size]=[...counts].sort((a,b)=>b[1]-a[1])[0]
  if(size<points.length*.99) throw new Error('Detached Barklynx part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,triangles:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i]))}
}

const dot=(v,x,y,z)=>v[0]*x+v[1]*y+v[2]*z
const forward=[0,0,1], out=[1,0,0], up=[0,1,0], rear=[0,0,-1]
const sides=[1,-1]
const period=3.2
function pose(t,dt,pup) {
  const a=2*PI*t/period
  pup.pose.head={rot:[1.8*sin(a*2),3*sin(a),1.2*cos(a)]}
  pup.pose.tail={rot:[1.8*sin(a*2),5.4*sin(a-.4),2.4*sin(a)]}
  pup.pose.earL={rot:[2*sin(2*a),0,8*(.5+.5*sin(a))**20]}
  pup.pose.earR={rot:[2*sin(2*a-.35),0,-7*(.5+.5*sin(a-.52))**20]}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const V=K.V
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[], solids=[], tips=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.644,0])
    joint('head',[0,.976,.368],'body',.19)
    for(const s of sides) joint(s>0?'earL':'earR',[s*.115,1.164,.432],'head',.095)
    joint('tail',[0,.68,-.52],'body',.148)
    for(const s of sides) joint(s>0?'legFL':'legFR',[s*.154,.64,.297],'body',.215)
    for(const s of sides) joint(s>0?'legBL':'legBR',[s*.131,.621,-.388],'body',.225)

    // A lock has a curved keel and two bevels on each side. Use its local
    // frame again at bake time to pull brush strokes along the same curve.
    const coat={r:[1,2,3,4]}
    function region(tag,s=1,k=.042) {
      const mirror=([x,y,z])=>[s*x,y,z]
      const opts={...S.grp(k),tag,res:.031}
      function add(shape,kind) {
        solids.push({shape,kind})
        return shape
      }
      const ball=(p,r,kind='coat')=>add(S.ball(mirror(p),r,coat,opts),kind)
      const tube=(path,r,end,kind='coat')=>add(S.tube(path.map(mirror),r,end,coat,opts),kind)
      function lock(kind,A,C,N,width,depth,bend=[0,0,0]) {
        const a=mirror(A), c=mirror(C), normal=mirror(N), b=mirror(bend)
        const v=V.norm(V.sub(c,a)), u=V.norm(V.cross(v,normal)), w=V.cross(u,v)
        const length=V.dist(c,a), du=V.dot(u,b), dw=V.dot(w,b)
        const extent=hypot(length*.55,max(width,depth)+hypot(du,dw))
        const shape=add(S.ball(mix(a,c,.5),extent,coat,{tag,res:.04}),kind)
        shape.sd=(X,Y,Z)=>{
          const x=X-a[0],y=Y-a[1],z=Z-a[2]
          const t=dot(v,x,y,z)/length, arc=max(0,4*t*(1-t))
          const l=abs(dot(u,x,y,z)-arc*du), h=dot(w,x,y,z)-arc*dw
          const r=min(.75+1.32*t,1.1-.48*t,1.57*(1-t)+.011/width)
          return max(-t*length-.014,(t-1)*length,l-width*r,
            max(h,-h*1.12)+.47*depth*l/width-depth*r,
            abs(h)*.59+l*.83-depth*.21*r-width*.84*r)
        }
        shape.lock={a,u,v,w,length,du,dw,width,depth}
        const tangent=V.norm(V.sub(V.sub(c,a),V.mul(V.add(V.mul(u,du),V.mul(w,dw)),4)))
        tips.push({c,tangent,reach:min(.018,width*.36)})
      }
      return {ball,tube,lock}
    }

    const body=region('body',1,.05)
    body.ball([0,.641,-.076],[.15,.136,.467])
    body.ball([0,.628,.217],[.18,.203,.258])
    body.ball([0,.614,-.382],[.156,.159,.184])
    body.tube([[0,.674,.285],[0,.851,.338],[0,1.035,.429]],.184,.151)
    body.lock('sable',[0,.697,.394],[0,.408,.373],forward,.114,.072,[0,0,.048])
    body.lock('ash',[0,.844,.445],[0,.501,.458],forward,.105,.063,[0,0,.048])
    body.lock('ash',[0,.94,.48],[0,.659,.538],forward,.082,.055,[0,0,.033])
    body.lock('sable',[0,1.021,.496],[0,.801,.556],forward,.073,.062,[0,0,.02])

    // Sweep the two wings of each plate back from the ridge. The raised lip
    // overlaps the next root even as the slope levels off at the hips.
    const spine=[
      [1.069,.203,.113,.85], [1.006,.126,.153,.72], [.948,.036,.175,.54],
      [.896,-.06,.184,.42], [.856,-.163,.178,.24], [.835,-.268,.162,.085],
      [.816,-.377,.141,.12], [.788,-.481,.105,.32]
    ]
    for(const [cy,cz,w,slope] of spine) {
      const scale=region('body').ball([0,cy-.05,cz],.255,'moss')
      const k=1/hypot(1,slope)
      scale.crest={cy,cz,w,slope,k}
      scale.sd=(x,y,z)=>{
        const a=abs(x), q=(z-cz+slope*(y-cy))*k+.46*a
        const h=(y-cy-slope*(z-cz))*k
        const roof=h+.29*q+.39*a
        return max(.84*roof,.72*(roof+.42*a-.27*w),.82*(-h-.09-.36*a),
          .91*(-q-.012),.67*(roof-q),q-.131,a-w,.78*(a+.68*q-w-.023))
      }
    }

    for(const s of sides) {
      const side=s>0?'L':'R', front='legF'+side, back='legB'+side
      const arm=region(front,s,.028), leg=region(back,s,.033)
      const f=.354-.028*s, b=-.557-.069*s
      arm.ball([.143,.631,.294],[.094,.204,.122])
      arm.tube([[.146,.61,.295],[.152,.474,.267],[.16,.328,f-.04],[.164,.115,f]],.085,.049)
      leg.ball([.124,.583,-.398],[.111,.186,.151])
      leg.tube([[.125,.608,-.421],[.143,.447,-.356]],.114,.092)
      leg.tube([[.143,.451,-.357],[.151,.357,b+.069],[.156,.263,b-.036]],.085,.055)
      leg.tube([[.156,.269,b-.036],[.155,.186,b-.023],[.154,.092,b]],.056,.045)
      leg.lock('sable',[.156,.632,-.484],[.194,.503,-.555],out,.045,.035,[.01,0,0])

      for(const [tag,x,z] of [[front,.164,f],[back,.154,b]]) {
        const paw=region(tag,s,.02)
        paw.ball([x,.061,z+.03],[.087,.069,.094],'paw')
        paw.tube([[x,.144,z-.015],[x,.066,z+.041]],.056,.069,'paw')
        for(const i of [-1.5,-.5,.5,1.5]) {
          const a=x+.046*i, p=z+.102-.016*abs(i), toe=region(tag,s,.006)
          toe.ball([a,.038,p],[.029,.051,.05],'paw')
          const tip=[a+.006*i,.009,p+.086]
          region(tag,s).tube([[a,.054,p+.031],[a+.003*i,.037,p+.067],tip],.021,.009,'ivory')
          tips.push({c:[s*tip[0],tip[1],tip[2]],tangent:[s*i*.074,-.75,.65],reach:.011})
        }
      }

      const mane=region('body',s)
      mane.lock('ash',[.058,.859,.46],[.107,.606,.455],[.6,0,1],.052,.05,[.037,0,.027])
      mane.lock('sable',[.08,.958,.465],[.143,.742,.454],[.6,0,1],.054,.058,[.026,0,.036])
      mane.lock('sable',[.095,1.053,.368],[.181,.875,.263],out,.082,.068,[.02,0,0])
      mane.lock('sable',[.069,1.061,.333],[.151,.973,.133],out,.089,.065,[.029,.021,0])
      mane.lock('sable',[.062,1.126,.366],[.158,1.056,.195],out,.074,.062,[.016,.024,0])
      mane.lock('sable',[.051,1.173,.377],[.126,1.136,.253],out,.058,.044,[.02,.024,0])

      // Separate shields keep the lower V visible below the split crown.
      for(const [x,y,z,w,height] of [[.225,.534,.283,.131,.232],[.25,.63,.288,.154,.334]]) {
        const plate=region('body',s).ball([x,y+height*.46,z],.255,'bark')
        plate.shield={y,z,w,height}
        plate.sd=(X,Y,Z)=>{
          const t=(Y-y)/height, u=(Z-z)/w+.4*t, a=abs(u)
          const crown=max(1-.96*a,.83-.92*abs(u+.685),.757-.87*abs(u-.69))
          const ridge=s*X-x+.061*a+.063*t-.045*min(1,4*t)
          const hem=Y-y-.078*a
          return max(-hem,.68*height*(t-crown),w*(a-1+.07*t),
            ridge-.032,-ridge-.062+.05*fade(.64,1,t),
            ridge-.013-.73*hem,ridge-.012-.45*height*(crown-t))
        }
      }
      mane.lock('bark',[.176,.678,.184],[.217,.751,.009],out,.069,.042,[.031,0,0])
      mane.lock('bark',[.183,.728,.163],[.2,.817,.022],out,.069,.047,[.049,0,0])

      // Use the same taper and centerline for the cuff and its briar.
      const cuff=region(front,s,.006), path=[]
      const wrist=y=>f-.23*(y-.14)
      const radius=y=>.062+.112*(y-.12)
      cuff.tube([[.164,.123,wrist(.123)],[.164,.337,wrist(.337)]],radius(.123),radius(.337),'bark')
      cuff.lock('bark',[.164,.128,f+.042],[.161,.416,f+.025],forward,.06,.035,[0,0,.006])
      cuff.lock('bark',[.21,.16,f-.023],[.266,.484,f-.13],out,.074,.034,[.002,0,0])
      cuff.lock('bark',[.121,.171,f-.01],[.093,.404,f-.091],[-1,0,0],.061,.036)
      cuff.lock('bark',[.167,.197,f-.067],[.225,.449,f-.18],rear,.055,.032)
      cuff.lock('bark',[.19,.163,f-.017],[.249,.219,f-.109],out,.043,.035)
      cuff.lock('bark',[.213,.202,f-.029],[.287,.269,f-.091],out,.036,.027)
      cuff.lock('bark',[.163,.099,f+.043],[.164,.187,f+.053],forward,.066,.036)
      const vine=region(front,s,.004)
      for(let i=0;i<=24;i++) {
        const a=i*PI/12, y=.302+.056*sin(a)-.025*cos(a), r=radius(y)+.007
        path.push([.164+r*sin(a),y,wrist(y)+r*cos(a)])
      }
      vine.tube(path,.018,.018,'vine')
      vine.lock('vine',path[3],[.263,.395,f+.054],forward,.021,.019)
      vine.lock('vine',path[6],[.307,.423,f-.085],out,.027,.024)
      vine.lock('vine',path[10],[.255,.396,f-.201],out,.024,.021)
      vine.lock('vine',path[22],[.081,.299,f+.076],forward,.019,.016)
    }
    const head=region('head',1,.023)
    head.ball([0,1.068,.452],[.149,.155,.166],'mask')
    head.tube([[0,1.077,.52],[0,1.036,.593],[0,.999,.662]],.078,.048,'mask')
    head.ball([0,.93,.596],[.071,.043,.091],'chin')
    head.lock('sable',[0,1.188,.424],[0,1.075,.622],forward,.056,.039,[0,.044,.02])
    region('head').ball([0,.995,.688],[.042,.025,.031],'nose')
    for(const s of sides) {
      const face=region('head',s,.011)
      face.ball([.079,1.065,.545],[.062,.053,.059],'mask')
      face.ball([.036,.965,.64],[.052,.043,.062],'muzzle')
      face.lock('brow',[.022,1.082,.603],[.171,1.122,.49],[.5,0,1],.022,.026,[.02,.012,.032])
      face.lock('ash',[.036,1.094,.588],[.087,1.177,.526],forward,.022,.023,[0,0,.021])
      face.lock('sable',[.095,1.118,.509],[.193,1.071,.353],[1,0,1],.054,.045,[.018,.021,.016])
      face.lock('ash',[.085,1.037,.553],[.216,1.006,.399],[1,0,1],.035,.042,[.023,.037,.028])
      face.lock('sable',[.093,1.013,.544],[.202,.931,.398],[1,0,1],.048,.049,[.029,.044,.019])
      face.lock('ash',[.067,.993,.561],[.149,.891,.433],[1,0,1],.05,.047,[.043,.036,.028])
      face.lock('sable',[.076,.97,.519],[.112,.855,.449],forward,.047,.043,[.024,.017,.026])
      region('head',s).tube([[.059,.952,.659],[.065,.907,.667],[.062,.874,.656],[.053,.85,.637]],.024,.009,'ivory')
      tips.push({c:[s*.053,.85,.637],tangent:[-s*.26,-.63,-.73],reach:.017})
      const ear=region(s>0?'earL':'earR',s)
      ear.lock('ear',[.096,1.129,.441],[.177,1.312,.384],[.56,0,1],.078,.057,[.019,0,.004])
      ear.lock('jet',[.139,1.204,.414],[.189,1.405,.348],[.6,0,1],.031,.025,[.028,0,0])
      ear.lock('jet',[.165,1.267,.384],[.223,1.355,.354],forward,.019,.017,[0,-.013,0])
      ear.lock('ash',[.107,1.151,.482],[.163,1.224,.46],forward,.026,.019)
      ear.lock('ash',[.127,1.139,.475],[.191,1.184,.446],forward,.021,.018)
    }

    const tail=region('tail',1,.014)
    tail.tube([[0,.688,-.47],[0,.667,-.586],[.019,.607,-.683],[.058,.491,-.75],
      [.098,.374,-.795],[.139,.302,-.858],[.206,.271,-.95],[.25,.294,-1.059]],.054,.029)
    for(const [a,c] of [
      [[.019,.6,-.68],[.079,.567,-.767]],[[.06,.482,-.751],[.084,.448,-.86]],
      [[.097,.376,-.794],[.149,.286,-.769]],[[.155,.29,-.89],[.239,.321,-.973]]
    ]) tail.lock('vine',a,c,out,.028,.024)
    tail.lock('leaf',[.17,.284,-.896],[.336,.477,-1.221],[1,0,.48],.067,.04,[.018,-.063,0])
    tail.lock('leaf',[.212,.274,-.952],[.382,.329,-1.166],up,.054,.032,[0,-.031,0])
    tail.lock('leaf',[.21,.284,-.97],[.183,.405,-1.143],out,.052,.035,[0,-.029,0])
    tail.lock('leaf',[.208,.276,-.953],[.288,.214,-1.142],out,.043,.031,[.011,-.008,0])
    tail.lock('leaf',[.2,.274,-.945],[.244,.399,-1.046],out,.043,.029)
    let mesh
    if(options) {
      const bounds={min:[-.415,-.049,-1.29],max:[.445,1.48,.76]}, resolution=.0134
      const {sdf}=S.modelSource().field
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        // Blend gaps smaller than a cell before reduction so the plate edges cannot fold through each other.
        let d=sdf(x,y,z)
        const h=resolution
        if(abs(d)<2*h) d=(2*d+sdf(x-h,y,z)+sdf(x+h,y,z)+sdf(x,y-h,z)+sdf(x,y+h,z)+sdf(x,y,z-h)+sdf(x,y,z+h))/8
        d=max(-y,d)
        return d<0?min(d,-.0015):max(d,.0015)
      },{bounds,resolution,method:'tetrahedra',maxCells:1480000}))
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(raw,{
        target:options.targetTriangles??14500,minNormal:.65,maxPairs:7600000})
      if(status!=='ok') throw new Error('Barklynx reduction failed: '+status)
      // QEM freezes its points. Copy them before shaping the tips and flattening the soles.
      mesh=K.model.fromSculpt(S,{name:'Barklynx',fur:false,bounds,resolution,
        topology:{points:points.map(p=>p.slice()),faces:triangles,closed:true}})
      // Taper the blunt sampled caps along their exit tangents after reduction.
      for(const {c,tangent,reach} of tips) for(const p of mesh.points) {
        const dist=(p[0]-c[0])**2+(p[1]-c[1])**2+(p[2]-c[2])**2
        if(dist>(2*reach)**2) continue
        const t=fade(2*reach,.25*reach,Math.sqrt(dist)), d=V.dot(V.sub(p,c),tangent)
        for(let i=0;i<3;i++) p[i]+=t*(reach*tangent[i]+.61*(c[i]+d*tangent[i]-p[i]))
      }
      // Set the two tuft tips and plume extent after decimation without moving the joints.
      const top=max(...mesh.points.map(p=>p[1])), end=min(...mesh.points.map(p=>p[2]))
      const nose=max(...mesh.points.map(p=>p[2]))
      for(const p of mesh.points) {
        p[1]=max(0,p[1]-.006*fade(.043,.006,p[1]))+(1.42-top)*fade(1.32,top,p[1])
        p[2]+=(nose-1.95-end)*fade(-1.08,end,p[2])
      }
      mesh.sampleSurface=sampleSurface
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.83,-.12],dist:4.3,pitch:.1,yaw:.56}})
    for(const name in parts) parts[name].ids=tags[name]
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:period,pose}],weightZones})
    // Only part anchors belong to the actor. Parent and frame indices use the same order.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.some(i=>i<0)) throw new Error('Missing Barklynx joint')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    // Blend across the ear roots so the plumes can flick without folding the crown.
    mesh.points.forEach(([x,y],i)=>{
      if(y<1.13) return
      const ear=fade(1.195,1.299,y+.28*abs(x))
      skin[i]=[[puppet.order.indexOf('head'),1-ear],[puppet.order.indexOf(x>0?'earL':'earR'),ear]]
    })
    const rig=['body','head','earL','earR','tail','legFL','legFR','legBL','legBR']
    if(model.joints.length!==rig.length || rig.some(name=>!puppet.order.includes(name)) || skin.some(row=>abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6 ||
      row.some(([i,w])=>i<0 || i>=9 || !Number.isFinite(w) || w<0)))
      throw new Error('Invalid Barklynx skin')
    model.meshes[0].weights=skin
    return model

    function sampleSurface([X,y,z],n) {
      const x=abs(X)
      let first=Infinity, second=Infinity, part
      for(const candidate of solids) {
        const {bc,br,sd}=candidate.shape
        if((X-bc[0])**2+(y-bc[1])**2+(z-bc[2])**2>(br+.065)**2) continue
        const d=sd(X,y,z)
        if(d<first) { second=first; first=d; part=candidate }
        else if(d<second) second=d
      }
      const {shape,kind}=part
      const warp=B.n3(x*9,y*6,z*8)-.5, seam=fade(.023,.001,second-first)
      const high=fade(-.65,.96,n[1]+.14*n[2]+.2*warp)
      let brush=strokes(B,x+.021*sin(7*y+4*z),y,z+.018*warp)
      let light=.88+.08*high-.18*seam, roughness=.78, emission=[0,0,0]
      let c=mix([42,31,36],[88,67,60],high)
      if(shape.lock) {
        const {a,u,v,w,length,du,dw,width,depth}=shape.lock
        const dx=X-a[0],dy=y-a[1],dz=z-a[2]
        const t=dot(v,dx,dy,dz)/length, arc=max(0,4*t*(1-t))
        const side=(dot(u,dx,dy,dz)-arc*du)/width
        const rise=(dot(w,dx,dy,dz)-arc*dw)/depth
        const ridge=fade(.2,.018,abs(side)), bevel=fade(.59,.91,abs(side)+max(0,1.46*t-.58))
        brush=strokes(B,side*.15+.013*warp,t*.37,rise*.14)
        light+=.16*ridge-.14*bevel-.14*seam+.065*Math.sign(X*side)
        const shade=.48*fade(-.38,.82,rise)+.52*fade(.04,.86,t)
        if(kind==='ash'||kind==='brow') c=mix([55,41,42],[124,101,89],shade)
        if(kind==='sable'||kind==='jet') c=mix([22,16,21],[56,43,43],kind==='jet'?.12:shade)
        if(kind==='leaf') {
          c=mix([23,49,34],[103,143,60],shade)
          light+=.23*ridge-.12*bevel
        }
        if(kind==='ear') {
          const inset=fade(.69,.51,abs(side)+.53*t)*fade(.15,.49,rise)
          c=mix([33,24,28],[116,77,63],inset)
        }
      }
      if(kind==='moss') {
        const {cy,cz,w,slope,k}=shape.crest
        const q=(z-cz+slope*(y-cy))*k+.46*x
        const rim=min(w-x,q+.012)
        const vein=fade(.014,.002,x)
        const cut=abs(q+.18*x-.046)
        c=mix([22,46,33],[91,121,53],fade(.123,.003,q+.16*x))
        light+=.23*vein-.39*fade(.016,.002,rim)+.15*fade(.012,.003,cut)-.12*seam
        brush=strokes(B,x,q,z)
      }
      if(kind==='bark') {
        let u=z+.22*y+.4*x, edge=y-.131
        if(shape.shield) {
          const p=shape.shield, t=(y-p.y)/p.height
          u=z-p.z+.4*t*p.w
          edge=y-p.y-.078*abs(u)/p.w
        }
        const grain=u+.005*sin(y*42+u*26)+.007*warp
        const cut=abs(sin(grain*66+.47*sin(y*19)))
        brush=strokes(B,grain,y,x)
        const facet=.45*high+.27*fade(.09,.001,abs(u))+.28*fade(-.6,.6,sin(66*grain))
        c=mix([62,32,27],[135,77,53],facet)
        light+=.14*fade(.011,.002,abs(u))-.32*fade(.42,.015,cut)-.45*fade(.022,.004,edge)
          +.15*fade(.015,0,abs(edge-.026))-.15*seam
      }
      if(kind==='vine') c=mix([12,51,29],[77,131,53],high)
      if(kind==='paw') c=mix([33,23,26],[72,53,48],high)
      if(kind==='ivory') {
        c=mix([123,94,67],y<.1?[198,174,134]:[239,220,179],fade(.01,.74,shape.along(X,y,z)))
        roughness=.39
        light+=.04
      }
      if(kind==='muzzle'||kind==='chin') {
        c=mix([88,62,54],[157,124,102],fade(.923,.993,y))
        const lip=abs(y-.932-.12*(.65-z)+.112*x)
        c=mix(c,[24,13,17],max(fade(.01,.003,lip),fade(.006,.002,x)*fade(.985,.947,y)))
      }
      if(kind==='nose') {
        const pit=hypot((x-.021)/.013,(y-.993+.22*x)/.008)
        c=mix([66,39,37],[14,8,12],fade(1.14,.56,pit))
        roughness=.29
      }
      if(z>.49 && x<.175 && y>1.018 && y<1.224) {
        const diamond=x+.64*abs(y-1.169)
        c=mix(c,[31,23,26],fade(.047,.039,diamond))
        const u=(.84*(x-.079)-.542*(z-.603))/.05, v=(y-1.061-.021*u)/.024
        const r=hypot(u,v), opening=fade(1.07,.86,r)*fade(.76,.52,v-.21*u)
        const iris=hypot(1.37*(u+.045),v+.65*u)
        const pupil=fade(.274,.147,abs(u+.045)+.13*(v+.65*u)**2)
        const glint=fade(.23,.088,hypot(Math.sign(X)*u+.25,v-.19))
        const glow=opening*fade(1.12,.82,iris)*(1-pupil)
        c=mix(c,[20,11,16],fade(1.57,1.02,r))
        c=mix(c,mix([104,152,14],[224,231,40],fade(.61,-.4,v+.5*u)),glow)
        c=mix(c,[255,255,234],glint)
        roughness-=.49*opening
        emission=[.29*glow+glint,.28*glow+glint,.009*glow+.76*glint]
        light+=.14*opening
      }
      const color=c.map(value=>max(0,min(1,value*(light+.82*brush)/255))**2.2)
      return {color,roughness,metallic:0,emission,normal:n}
    }
  }
  return {id:'barklynx',name:'Barklynx',seed:113,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
