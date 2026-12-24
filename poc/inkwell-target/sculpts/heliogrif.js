const {fade,mix}=require('../sculpt-finish')
const {abs,min,max,hypot,sin,cos,PI,sqrt}=Math
const bounds={min:[-.61,-.039,-1.015],max:[.61,1.56,.765]}
const dot=(v,x,y,z)=>v[0]*x+v[1]*y+v[2]*z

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
  const torso=points.findIndex(([x,y,z])=>abs(x)<.4 && y>.6 && y<.96 && abs(z)<.25)
  if(torso<0) throw new Error('Missing Heliogrif torso')
  const main=root(torso)
  const kept=[]
  const index=points.map((p,i)=>root(i)===main ? kept.push(p)-1 : -1)
  if(kept.length<=points.length*.99) throw new Error('Detached Heliogrif part')
  return {points:kept,triangles:faces.filter(f=>index[f[0]]>=0).map(f=>f.map(i=>index[i]))}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.635,0])
    joint('head',[0,1.072,.369],'body',.155)
    joint('tail',[0,.586,-.388],'body',.097)
    for(const s of [1,-1]) joint(s>0?'earL':'earR',[s*.13,1.28,.387],'head',.07)
    for(const s of [1,-1]) joint(s>0?'legFL':'legFR',[s*.148,.593,.27],'body',.157)
    for(const s of [1,-1]) joint(s>0?'legBL':'legBR',[s*.119,.552,-.238],'body',.148)

    const V=K.V, tips=[]
    function region(tag,s=1,k=.032) {
      const opt={tag,...S.grp(k),res:.032}
      const mirror=([x,y,z])=>[s*x,y,z]
      const mat=(kind='gold')=>({r:[1,2,3,4],kind})
      const ball=(p,r,kind)=>S.ball(mirror(p),r,mat(kind),opt)
      const tube=(path,r,end,kind)=>S.tube(path.map(mirror),r,end,mat(kind),opt)

      // A bowed shaft with a broad shoulder and a tapered, ridged vane.
      function lock(kind,root,tip,width,depth,normal=[0,0,1],bow=.015) {
        const a=mirror(root), b=mirror(tip), len=V.dist(a,b)
        const v=V.norm(V.sub(b,a)), u=V.norm(V.cross(v,mirror(normal))), w=V.cross(u,v)
        const m=mat(kind)
        m.local=(x,y,z,paint)=>{
          x-=a[0]; y-=a[1]; z-=a[2]
          const t=dot(v,x,y,z)/len
          const r=.12+min(.54+t*1.12,(1-t)*(1.13+t*.78))
          const i=dot(u,x,y,z)/width, j=(dot(w,x,y,z)-4*bow*t*(1-t))/depth
          if(paint) return [i/max(.12,r),t]
          return max(-t*len,(t-1)*len,(sqrt(i*i+j*j)+.16*abs(i)-r)*min(width,depth))
        }
        const solid=S.ball(mix(a,b,.5),len/2+max(width,depth)+abs(bow),m,{tag,res:.036})
        solid.sd=m.local
        tips.push({tip:b,base:a,reach:.013})
      }
      return {ball,tube,lock}
    }

    const trunk=region('body',1,.059)
    trunk.ball([0,.599,.222],[.19,.222,.269],'coat')
    trunk.ball([0,.595,-.012],[.147,.147,.311],'coat')
    trunk.ball([0,.569,-.238],[.175,.166,.2],'coat')
    trunk.ball([0,.733,.304],[.188,.248,.196])
    trunk.tube([[0,.748,.3],[0,.909,.328],[0,1.126,.372]],.178,.137)
    trunk.ball([0,.807,.405],[.147,.256,.132],'ruff')
    for(const [y,z,end,w] of [[.805,.434,.465,.133],[.95,.478,.593,.118],[1.091,.462,.761,.104]])
      trunk.lock('ruff',[0,y,z],[0,end,z+.069],w,.056,[0,0,1],.031)

    const head=region('head',1,.021)
    head.ball([0,1.209,.425],[.169,.172,.188],'face')
    head.ball([0,1.13,.446],[.154,.1,.139],'cheek')
    head.lock('gold',[0,1.298,.507],[0,1.392,.315],.084,.064,[0,1,0],.019)
    head.lock('gold',[0,1.325,.411],[0,1.432,.342],.051,.045,[0,0,1],.009)
    head.lock('gold',[0,1.252,.39],[0,1.27,.192],.114,.084,[0,1,0])
    head.ball([0,1.117,.57],[.069,.045,.103],'bill')
    const bill=region('head',1,.014)
    bill.tube([[0,1.154,.547],[0,1.147,.613],[0,1.13,.652],
      [0,1.103,.677],[0,1.071,.683],[0,1.047,.677]],t=>.072-.062*t**1.65,0,'bill')
    tips.push({tip:[0,1.047,.677],base:[0,1.085,.687],reach:.009})

    const tail=region('tail',1,.012)
    tail.tube([[0,.625,-.349],[0,.586,-.43],[0,.519,-.491],[-.01,.433,-.533],
      [-.04,.354,-.585],[-.091,.28,-.641],[-.16,.222,-.691],[-.245,.189,-.738],
      [-.336,.18,-.772],[-.426,.19,-.793],[-.471,.236,-.823]],t=>.02+.024*(1-t)**3,0,'ivory')
    tail.lock('flame',[-.398,.18,-.782],[-.548,.427,-.908],.072,.057,[.64,0,-.77],.022)
    tail.lock('flame',[-.406,.191,-.786],[-.448,.332,-.814],.044,.045,[.64,0,-.77],.014)
    tail.lock('flame',[-.43,.198,-.806],[-.583,.311,-.926],.048,.04,[.64,0,-.77],.009)

    for(const s of [1,-1]) {
      const side=s>0?'L':'R'
      const face=region('head',s,.012), ear=region('ear'+side,s)
      face.ball([.13,1.282,.457],[.052,.059,.077],'face')
      face.ball([.076,1.221,.51],[.082,.061,.09],'face')
      face.lock('cheek',[.072,1.157,.504],[.199,1.184,.389],.043,.049,[1,.1,1],.012)
      for(let i=1;i<3;i++)
        face.lock('cheek',[.072,1.187-.032*i,.535],[.199-.011*i,1.196-.058*i,.389],
          .047,.049,[1,.1,1],.018)
      face.lock('gold',[.062,1.287,.414],[.141,1.363,.232],.074,.058,[1,1,0])
      face.lock('gold',[.08,1.213,.404],[.154,1.174,.204],.075,.064,[1,0,0])
      face.lock('brow',[.04,1.218,.613],[.198,1.306,.39],.033,.031,[1,.68,1],.053)
      face.lock('brow',[.068,1.256,.579],[.167,1.343,.407],.027,.029,[1,.5,1],.034)
      ear.lock('crest',[.103,1.246,.401],[.209,1.517,.204],.065,.044,[.65,0,1],.018)
      ear.lock('crest',[.116,1.245,.389],[.228,1.402,.212],.054,.044,[.65,0,1],.025)
      ear.lock('crest',[.118,1.241,.381],[.207,1.316,.217],.046,.035,[.65,0,1],.021)
      ear.lock('gold',[.084,1.265,.453],[.17,1.426,.323],.052,.041,[.65,0,1],.021)

      const mane=region('body',s)
      for(let i=0;i<3;i++) {
        const y=1.167-.117*i, z=.348-.028*i
        mane.lock('mane',[.078,y,z+.028],[.17+.019*i,y-.187,z-.079],.093,.061,[1,0,0],.032)
        mane.lock('mane',[.055,y,z-.042],[.124,y-.16,z-.204],.083,.053,[1,0,-1],.028)
        mane.lock('mane',[.021,y,z-.068],[.032,y-.205,z-.209],.084,.066,[0,0,-1],.026)
        mane.lock('ruff',[.091,y-.091,.429],[.052+.013*i,y-.357,.547-.015*i],
          .055,.047,[.62,0,1],.042)
      }
      mane.lock('ruff',[.114,.878,.406],[.118,.63,.485],.058,.042,[1,0,1],.026)
      mane.lock('ruff',[.103,.767,.403],[.09,.526,.448],.051,.048,[1,0,1],.038)
      const arm=region('legF'+side,s,.035)
      arm.ball([.145,.606,.257],[.108,.175,.133])
      arm.tube([[.149,.549,.264],[.168,.405,.224],[.167,.291,.252]],.091,.068)
      arm.tube([[.168,.327,.242],[.148,.134,.283],[.147,.066,.297]],.069,.053,'foot')
      for(let i=0;i<3;i++) {
        const z=.302-.071*i
        arm.lock('mane',[.182,.608,z],[.214,.47-.01*i,z-.011],.054,.043,[1,0,0])
        arm.lock('mane',[.177,.442,z-.007],[.21,.251+.028*i,z-.039-.011*i],.057,.047,[1,0,0])
      }
      arm.lock('mane',[.166,.443,.284],[.151,.255,.314],.065,.05)
      const thigh=region('legB'+side,s,.042)
      thigh.ball([.117,.504,-.247],[.11,.172,.136],'ivory')
      thigh.tube([[.121,.532,-.247],[.131,.402,-.234],[.14,.337,-.277]],.107,.079,'ivory')
      thigh.tube([[.134,.376,-.249],[.148,.282,-.351],[.149,.229,-.398]],.081,.051,'ivory')
      thigh.tube([[.149,.237,-.395],[.146,.148,-.391],[.143,.063,-.367]],.048,.042,'ivory')
      for(const front of [true,false]) {
        const tag=(front?'legF':'legB')+side, paw=region(tag,s,.018)
        const x=front?.147:.143,z=front?.312:-.345, coat=front?'foot':'ivory'
        paw.ball([x,.049,z],[.082,.065,.089],coat)
        for(const i of [-1,0,1]) {
          const dx=x+.059*i,dz=z+.075-.015*abs(i), toe=region(tag,s,.006)
          toe.ball([dx,.035,dz],[.036,.051,.057],front?'toe':'pad')
          toe.tube([[dx,.042,dz+.029],[dx+.005*i,.036,dz+.051],
            [dx+.011*i,.012,dz+(front?.079:.064)]],front?.024:.017,.009,'claw')
        }
      }

      // Unroll the wing along x - z. Both faces share the same arch and feather edges.
      const wing=region('body',s,.031)
      const plane=(u,y)=>.156+.377*u-.096*(u-.57)**2+.145*(y-.78)-.096*max(0,u-.8)
      const onWing=(u,y)=>{
        const x=plane(u,y)
        return [x,y,x-u]
      }
      function feather(kind,a,b,c,d,width,thick,bend=.028) {
        const du=c-a, dy=d-b, len=hypot(du,dy)
        const mid=onWing((a+c)/2,(b+d)/2)
        const solid=wing.ball(mid,.65*len+width+.08,kind)
        solid.sd=(X,y,z,paint=false)=>{
          const x=s*X,u=x-z
          const t=((u-a)*du+(y-b)*dy)/(len*len)
          const cap=len*max(-t,t-1)
          if(!paint && cap>.035) return cap
          const q=((y-b)*du-(u-a)*dy)/len-4*bend*t*(1-t)
          const r=.17+min(.53+1.28*t,(1-t)*(1.33+1.84*t))
          const i=q/width
          if(paint) return [i/max(.11,r),t]
          const j=(x-plane(u,y))/thick
          return max(cap,(sqrt(i*i+j*j)-r)*thick)
        }
        solid.mat.local=solid.sd
        tips.push({tip:onWing(c,d).map((v,i)=>i?v:v*s),base:[s*mid[0],mid[1],mid[2]],reach:.016})
      }
      wing.tube([[.114,.751,.19],[.185,.796,.099],onWing(.207,.845),onWing(.281,.942),
        onWing(.298,1.078),onWing(.352,1.131),onWing(.441,1.115)],.067,.049,'mantle')
      const flights=[[.28,.667],[.37,.644],[.457,.646],[.55,.661],[.642,.69],
        [.75,.706],[.825,.604],[.924,.49],[1.037,.406],[1.165,.537],[1.154,.746],[1.034,.908]]
      flights.forEach(([u,y],i)=>{
        const a=.105+.038*i, b=min(.854+.036*i,1.094-.011*max(0,i-8))
        feather('flight',a,b,u,y,i<5?.069:.079,i<5?.038:.036,.012+.003*i)
      })
      for(let i=0;i<10;i++) {
        const u=.21+.082*i, y=.735+.21*fade(.23,.775,u)-.019*max(0,i-7)
        feather('cover',.074+.044*i,min(.854+.053*i,1.106-.009*max(0,i-7)),u,y,.067,.058,.011)
      }
      for(let i=0;i<7;i++) {
        const u=.187+.086*i,y=.798+.245*fade(.21,.64,u)-.02*max(0,i-5)
        feather('mantle',.061+.054*i,[.858,.894,.954,1.045,1.134,1.156,1.143][i],u,y,.068,.074,.009)
      }
    }

    let field,mesh
    function sampleSurface([X,y,z],n) {
      const x=abs(X), {material,distance}=field.surfaceAt(X,y,z)
      const {kind,local}=material
      const warp=B.n3(11*x,9*y,10*z)-.5, brush=B.n3(73*x+warp*2,18*y,65*z)-.5
      const gap=field.sdf(X+.041*n[0],y+.041*n[1],z+.041*n[2])-distance
      const high=fade(-.82,.74,n[1]+.24*n[2]+.18*warp)
      let light=(.703+.064*high+.044*brush)*(1-.28*fade(.039,.002,gap))
      const ivory=mix([221,181,136],[255,247,221],.28+.72*high)
      const gold=mix([167,85,33],[255,187,75],.29+.71*high)
      const bronze=[146,84,44], ink=[32,24,35]
      let c=gold, roughness=.68, emission=[0,0,0]
      const [u,t]=local?local(X,y,z,true):[0,0]
      const seam=abs(u), ridge=fade(.16,.016,seam), edge=fade(.52,.99,seam)
      if(local) light*=1+.097*ridge-.238*edge+.055*Math.sign(X*u)+.038*cos(17*seam+7*t)
      if(kind==='ivory'||kind==='pad'||kind==='cheek'||kind==='ruff') c=ivory
      if(kind==='ruff') {
        const row=y-.72*x
        const fold=min(abs(row-.59),abs(row-.766),abs(row-.42))
        light*=.925+.067*fade(.81,.62,t)-.14*fade(.85,1,t)-.19*fade(.024,.003,fold)
      }
      if(kind==='coat') {
        const seam=z-.019+.061*(y-.6)-.046*cos(38*y+4*x)
        c=mix(ivory,gold,fade(-.017,.01,seam))
      }
      if(kind==='flight'||kind==='mantle'||kind==='cover') {
        const long=kind==='flight'
        if(long) {
          c=mix(bronze,[255,201,96],fade(.03,.82,t+.14*high))
          c=mix(c,ivory,.54*fade(.75,1,t)+.33*fade(.58,.82,seam))
        } else {
          c=mix([170,87,30],[253,178,62],(kind==='mantle'?.61:.32)+.28*high)
          light*=1-.25*fade(.75,.98,t)
        }
        light*=1-.39*fade(.47,.89,seam)-.19*fade(.84,1,t)+.023*cos(61*t-9*seam)
        if(!long) light+=.07*fade(.46,.08,t)+.09*edge
      }
      if(kind==='mane'||kind==='gold') light*=1-.17*fade(.73,.97,t)
      if(kind==='foot'||kind==='toe') c=mix(gold,[255,207,115],.63)
      if(kind==='claw') {
        c=mix([81,41,32],bronze,high)
        roughness=.35
      }
      if(kind==='flame') {
        const a=.69*(x-.473)-.72*(z+.834)
        const q=a-.98*(y-.271)+.047*fade(.257,.271,y)
        const bolt=fade(.004,-.002,abs(q)-min(.024,(y-.203)*.41,(.361-y)*.33))
        c=mix(mix([32,36,79],[71,84,139],high),[255,181,42],bolt)
        emission=[.16*bolt,.081*bolt,0]
      }
      if(kind==='crest'||kind==='brow') {
        const glow=.41+.3*t+.27*ridge-.34*edge
        c=mix([9,85,105],[83,239,245],glow)
        emission=[.006,.13*glow,.149*glow]
        roughness=.38
      }
      if(kind==='bill') {
        c=mix(bronze,[255,183,61],fade(1.048,1.185,y+.019*n[1]))
        const lip=1.108-.32*(z-.58)-3*(z-.615)**2
        const naris=hypot((z-.624)/.014,(y-1.174+.56*(z-.624))/.007)
        c=mix(c,[68,33,23],max(fade(.007,.002,abs(y-lip))*fade(.675,.65,z),fade(1.25,.7,naris)))
        roughness=.39
      }
      if(kind==='face') c=mix(ivory,gold,fade(1.19,1.217,y-.13*x))
      if((kind==='face'||kind==='cheek')&&x+z>.642&&y>1.143&&y<1.288) {
        const i=(.66*(x-.136)-.751*(z-.571))/.055, j=(y-1.221)/.039
        const d=max(hypot(i,j-.17*i),j-.458*i+.45)
        c=mix(c,ink,fade(1.22,1.015,d))
        if(d<1.03) {
          const iris=hypot((i+.112)*1.29,j+.01)
          const glint=fade(.257,.094,hypot(i+.334,j-.186))
          const aqua=fade(.51,.627,iris)*fade(1.04,.864,iris)
          c=mix(ink,mix([14,106,132],[63,221,228],fade(.41,-.75,j)),aqua)
          c=mix(c,[255,255,240],glint)
          light=1
          emission=[glint,.084*aqua+glint,.094*aqua+glint]
          roughness=.21
        }
      }
      return {color:c.map(a=>max(0,min(1,a*light/255))**2.2),roughness,metallic:0,emission,normal:n}
    }

    if(options) {
      field=S.modelSource().field
      const resolution=.015
      const raw=K.model.fromSdf((x,y,z)=>{
        let d=field.sdf(x,y,z)
        if(abs(d)<.018) {
          const h=.015
          d=(5*d+field.sdf(x-h,y,z)+field.sdf(x+h,y,z)+field.sdf(x,y-h,z)+field.sdf(x,y+h,z)
            +field.sdf(x,y,z-h)+field.sdf(x,y,z+h))/11
        }
        d=max(.003-y,d)
        return d<0?min(-.0004,d):max(.0004,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1900000})
      const reduced=K.procedural.geometry.simplifyQEM(connectedSurface(raw),{
        target:options.targetTriangles??14500,minNormal:.2,maxPairs:7800000})
      if(reduced.status!=='ok'||reduced.triangles.length!==14500) throw new Error('Heliogrif reduction failed: '+reduced.status)
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Heliogrif',fur:false,resolution,bounds,topology})
      mesh.sampleSurface=sampleSurface
      // QEM returns immutable positions. Shape the contacts and fur on writable points.
      mesh.points=mesh.points.map(p=>[...p])
      for(const {tip,base,reach=.012} of tips) {
        const axis=K.V.norm(K.V.sub(tip,base))
        for(const p of mesh.points) {
          const t=fade(.017+1.6*reach,.005,K.V.dist(p,tip))
          if(!t) continue
          const along=K.V.dot(K.V.sub(p,tip),axis)
          for(let i=0;i<3;i++) p[i]+=t*(axis[i]*reach+.65*(tip[i]+axis[i]*along-p[i]))
        }
      }
      for(const p of mesh.points) p[1]=max(0,p[1]-.008*fade(.055,.009,p[1]))
    }

    function pose(t,dt,pup) {
      const a=t*2*PI/3, rise=.005*(1-cos(a))
      pup.pose.body={pos:[0,rise,0]}
      for(const leg of ['legFL','legFR','legBL','legBR']) pup.pose[leg]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.6*sin(a),5*sin(a),.86*sin(2*a)]}
      pup.pose.tail={rot:[3*sin(2*a),7*sin(a),2*sin(a)]}
      pup.pose.earL={rot:[0,0,-7*(.5-.5*cos(a))**25]}
      pup.pose.earR={rot:[0,0,6*(.5-.5*cos(a-.48))**24]}
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.725,0],dist:3.6,pitch:.1,yaw:.65}})
    for(const name in parts) parts[name].ids=tags[name]
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:3,pose}]})
    const names=Object.keys(parts)
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||anchors.length!==9) throw new Error('Missing Heliogrif anchor')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:names.indexOf(parts[names[j]].parent)}))
    for(const clip of model.animations) for(const frame of clip.frames)
      frame.matrices=anchors.map(i=>frame.matrices[i])
    const rigid=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const weights=K.procedural.geometry.modelSkin.blend(mesh,rigid,weightZones,10).map((row,i)=>{
      // Keep the soles rigid so no part of the breath cycle lifts a foot.
      if(mesh.points[i][1]<.14 && mesh.partTags[i].startsWith('leg')) return rigid[i]
      if(mesh.partTags[i]==='body') {
        const {kind}=field.surfaceAt(...mesh.points[i]).material
        if(kind==='flight'||kind==='cover'||kind==='mantle') return rigid[i]
      }
      return row.filter(([,w])=>w!==0)
    })
    const rig=['body','head','tail','earL','earR','legFL','legFR','legBL','legBR']
    if(model.joints.length!==9 || rig.some((name,i)=>model.joints[i].name!==name) || weights.length!==mesh.points.length || weights.some(row=>
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6 ||
      row.some(([i,w])=>!Number.isInteger(i)||i<0||i>=9||!Number.isFinite(w)||w<0)))
      throw new Error('Invalid Heliogrif skin')
    model.meshes[0].weights=weights
    return model
  }
  return {id:'heliogrif',name:'Heliogrif',seed:613,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
