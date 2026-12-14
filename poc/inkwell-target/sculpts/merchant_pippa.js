const meadow=require('./meadow')
module.exports=kit=>{
  const {KIT:K}=kit
  const {sin,cos,abs,hypot,max,min,PI,exp,atan2}=Math
  function build(seed,options) {
    const {B,S,V,sweep,loft,oval,stem,finish,bind,mix,clamp}=meadow(kit,seed)
    const tags=K.deform.tags(S),parts={}
    function joint(name,pivot,parent='body') {
      bind(name)
      parts[name]={pivot,parent:name==='body'?undefined:parent,slices:1}
      S.ball(pivot,.06,[1,2,3],{tag:name,res:.029})
    }
    const bell=t=>exp(-t*t)
    function buckle(x,y,z,w,h,r,angle=0){
      const point=(u,v)=>[x+u*cos(angle),y+v,z-u*sin(angle),r]
      for(const s of [-1,1]){
        stem('brass',4,[point(-w-r*.5,s*h),point(w+r*.5,s*h)])
        stem('brass',4,[point(s*w,-h),point(s*w,h)])
      }
      stem('brass',4,[point(-w,0),point(.12*w,0)])
    }
    joint('body',[0,.8,0])
    loft('tunic',24,[[.39,.282,.212],[.404,.294,.221],[.62,.237,.183],[.81,.168,.138],
      [.925,.169,.137],[1.044,.185,.143],[1.12,.182,.12],[1.165,.091,.08]],
      ([x,y,z],a)=>{
        const f=clamp((.81-y)*2.5),p=1+f*(.024*sin(9*a)+.013*cos(6*a))
        return [x*p,y+f*(.029*sin(a)**2+.005*sin(5*a)),z*p-.017*f]
      })
    loft('skin',8,[[1.085,.069,.073],[1.18,.072,.072],[1.24,.083,.085]])
    loft('collar',12,[[1.113,.108,.113],[1.137,.105,.111],[1.172,.097,.102]],
      ([x,y,z],a)=>[x,y-.067*max(0,cos(a))**10,z+.048*max(0,cos(a))**5])
    loft('belt',20,[[.773,.195,.173],[.781,.203,.18],[.838,.198,.176],[.846,.188,.167]])
    buckle(0,.81,.189,.042,.031,.009)
    // Wrap the apron around the skirt. The back panel swings from the belt.
    joint('cloak',[0,.82,-.145])
    for(const s of [-1,1]){
      const profile=[[.46,.293,.226,.96],[.48,.29,.224,.96],[.665,.235,.192,.94],
        [.812,.18,.15,.99],[.886,.191,.157,.96],[1.053,.2,.155,.8]]
      const arc=Array.from({length:10},(_,i)=>i/4.5-1)
      if(s>0)arc.reverse()
      sweep('apron',12,arc,(u,a,i,j)=>{
        const [y,r,d,angle]=profile[j<6?j:11-j],f=clamp((.81-y)*3),theta=u*angle
        const fold=.005*f*cos(8*theta+.4)+.004*bell((y-.85)/.09)*sin(11*theta)
        return [r*sin(theta),y+(f*.027+.006)*u*u+(s<0?.043*clamp((y-.86)*5):0),
          s*((d+fold)*cos(theta)-(j>=6?.024:0))-.014*f]
      })
      bind('body')
      stem('strap',7,[[s*.108,1.02,.128,.018,.01],[s*.11,1.039,.127,.027,.014],
        [s*.118,1.127,.094,.025,.013],[s*.119,1.158,.02,.025,.014],
        [s*.114,1.128,-.094,.026,.013],[s*.108,1.077,-.13,.026,.012]])
      oval('brass',[s*.108,1.046,.144],[.016,.016,.01],8,3)
      // Deep rounded pockets curve up at the outer corners.
      loft('pocket',12,[[.543,.041,.022],[.562,.069,.039],[.652,.084,.056],[.675,.085,.059]],
        ([x,y,z],a)=>[s*.135+.88*x+.47*s*z,y+.017*sin(a)**2,.17+.88*z-.47*s*x-.17*(y-.6)])
    }
    loft('bib',12,[[.886,.018,.008],[.914,.08,.013],[.997,.084,.015],[1.004,.08,.013]],
      ([x,y,z],a)=>[x,y,z+.159-2*x*x])
    for(const [x,y,z] of [[-.162,.772,.134],[-.108,.744,.168]]){
      loft('glass',6,[[y-.118,.029,.029,x,z],[y-.069,.035,.035,x,z],
        [y-.048,.021,.021,x,z],[y-.029,.02,.02,x,z],[y-.026,.026,.026,x,z],[y-.013,.026,.026,x,z]])
      loft('cork',7,[[y-.014,.019,.019,x,z],[y,.022,.022,x,z]])
    }
    for(const [x,y,z] of [[.11,.686,.175],[.16,.691,.142],[.137,.7,.13]])
      oval('berry',[x,y,z],[.031,.031,.031],7,4)
    for(const s of [-1,1])stem('leaf',5,[[.139,.701,.161,.009],[.14+s*.029,.73,.16,.021],[.14+s*.053,.75,.158,.002]])
    const angle=1.14
    const bag=([x,y,z])=>[.231+x*cos(angle)+z*sin(angle)-.28*(y-.703),y+.085*x,.072-x*sin(angle)+z*cos(angle)]
    const shape=([x,y,z],a)=>bag([x/max(.001,abs(sin(a)))**.54,y,z/max(.001,abs(cos(a)))**.54])
    loft('bag',12,[[.596,.066,.037],[.614,.088,.054],[.734,.084,.051],[.768,.077,.042]],shape)
    loft('flap',12,[[.682,.064,.049],[.697,.09,.063],[.771,.086,.058],[.781,.066,.038]],shape)
    loft('leather',6,[[.65,.015,.009,0,.057],[.718,.018,.012,0,.065]],bag)
    stem('leather',6,[[.16,.837,.071,.029],[.194,.815,.089,.032],[.223,.753,.099,.029]])
    buckle(...bag([0,.692,.076]),.021,.02,.005,angle)

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.178,1.062,0])
      const arm=(tag,rows,count=8)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      joint('forearm'+side,[s*.266,.904,0],'arm'+side)
      arm('sleeve',[[.134,1.091,0,.05],[.175,1.061,0,.082],[.204,1.015,0,.084],
        [.234,.95,0,.073],[.266,.904,0,.086],[.29,.865,.004,.073]])
      arm('roll',[[.242,.939,0,.081],[.252,.923,0,.093],[.282,.874,.006,.092],
        [.295,.855,.008,.097],[.303,.84,.01,.074]])
      arm('skin',[[.277,.89,0,.059],[.311,.827,.009,.051],[.365,.738,.028,.036],
        [.395,.692,.035,.047,.046],[.42,.648,.041,.032,.043]])
      arm('skin',[[.386,.704,.054,.026],[.374,.666,.071,.021],[.37,.631,.076,.012]],7)
      for(let i=0;i<4;i++){
        const z=.01+.021*i,y=.574+.01*abs(i-2)
        arm('skin',[[.411-.004*(i-1),.675,z,.025,.014],[.441-.006*(i-1),y+.034,z+.005,.023,.014],
          [.457-.006*(i-1),y+.006,z+.008,.015,.012],[.454-.006*(i-1),y,z+.01,.007,.008]],5)
      }
      joint('leg'+side,[s*.11,.65,0])
      joint('shin'+side,[s*.125,.352,.01],'leg'+side)
      const leg=(tag,rows,count=10)=>loft(tag,count,rows,([x,y,z],a)=>
        [x+.127*s+s*.14*z,y+(tag==='cuff'?.009*s*sin(a)-.006*cos(a):0),z])
      leg('pants',[[.239,.082,.088],[.283,.103,.103],[.305,.092,.095],
        [.35,.105,.106],[.401,.101,.105],[.55,.095,.105],[.667,.097,.099]])
      leg('cuff',[[.209,.082,.082],[.22,.1,.101],[.266,.099,.105],[.285,.091,.094]])
      leg('sole',[[0,.081,.139,0,.048],[.01,.092,.15,0,.048],[.033,.093,.151,0,.048],[.04,.085,.147,0,.048]])
      leg('boot',[[.029,.089,.147,0,.048],[.067,.093,.147,0,.048],[.1,.083,.133,0,.041],
        [.127,.073,.091,0,.006],[.158,.068,.079],[.21,.076,.083],[.241,.08,.085]])
      leg('leather',[[.097,.087,.134,0,.033],[.142,.081,.099,0,.006]],10)
      buckle(.206*s,.12,.084,.023,.017,.006,1.02*s)
    }
    joint('head',[0,1.187,0])
    bind('portrait')
    loft('face',32,[[1.183,.035,.051,0,.096],[1.199,.086,.113,0,.064],[1.224,.137,.147,0,.05],
      [1.255,.169,.173,0,.039],[1.298,.188,.187,0,.031],[1.336,.194,.196,0,.023],
      [1.375,.2,.201,0,.019],[1.42,.204,.203,0,.015],[1.465,.206,.203,0,.011],
      [1.53,.194,.19],[1.576,.159,.151]],
      ([x,y,z])=>[x,y,z+clamp(z*8)*(.014*bell((abs(x)-.117)/.073)*bell((y-1.302)/.039)
        +.01*bell((abs(x)-.093)/.05)*bell((y-1.373)/.038))])
    bind('head')
    oval('nose',[0,1.308,.219],[.031,.021,.023],10,4)
    oval('hair',[0,1.408,-.032],[.239,.22,.223],18,8,
      ([x,y,z])=>[x,min(y,1.483+.36*z),z])
    for(const s of [-1,1]){
      oval('ear',[s*.196,1.326,.013],[.041,.062,.045],9,4)
      stem('brow',6,[[s*.044,1.442,.212,.006],[s*.063,1.451,.211,.013],
        [s*.105,1.457,.192,.012],[s*.133,1.452,.173,.01],[s*.156,1.438,.151,.002]])
      stem('lock',7,[[s*.153,1.487,.105,.046],[s*.193,1.462,.116,.052],
        [s*.197,1.398,.098,.034],[s*.178,1.318,.102,.003]])
      // Two alternating rows of overlapping teardrops form each plait.
      for(let i=0;i<6;i++){
        const f=i/5,dir=i%2?1:-1,x=.174+.084*f,y=1.3-.198*f,z=-.121-.022*sin(PI*f),r=.061-.023*f
        stem('plait',7,[[s*(x+.021*dir),y+.065,z,r*.46],[s*(x+.023*dir),y+.026,z,r*.94],
          [s*(x+.005*dir),y-.013,z+.005,r],[s*(x-.023*dir),y-.04,z,r*.51]])
      }
      stem('tie',8,[[s*.252,1.103,-.122,.046],[s*.278,1.067,-.119,.04]])
      stem('plait',8,[[s*.266,1.079,-.12,.028],[s*.285,1.038,-.119,.049],
        [s*.309,1.01,-.112,.036],[s*.356,1.007,-.106,.003]])
    }
    stem('lock',9,[[.063,1.539,.129,.05],[.008,1.541,.164,.061],[-.071,1.514,.181,.054],
      [-.148,1.48,.153,.049],[-.199,1.448,.125,.029],[-.237,1.431,.13,.004]])
    stem('lock',8,[[.056,1.53,.15,.048],[.04,1.518,.191,.037],[.008,1.495,.214,.024],[-.044,1.468,.224,.002]])
    stem('lock',9,[[.058,1.536,.149,.045],[.105,1.505,.141,.06],[.167,1.462,.13,.047],
      [.213,1.421,.102,.031],[.22,1.38,.069,.003]])

    // The upturned front edge clears the eyebrows. The back shades the plaits.
    const hat=([x,y,z])=>[x,y+.31*z-.024*x-.122*max(0,z-.25),z-.026]
    loft('straw',32,[[1.443,.208,.225],[1.439,.32,.344],[1.434,.401,.42],
      [1.442,.411,.429],[1.452,.401,.42],[1.467,.328,.35],[1.474,.237,.25],
      [1.56,.229,.236],[1.632,.207,.215],[1.69,.156,.162],[1.728,.089,.097],[1.744,.036,.041]],hat)
    loft('ribbon',26,[[1.477,.237,.251],[1.485,.248,.261],[1.563,.238,.25],[1.57,.224,.237]],hat)
    const flower=[.184,1.617,.167]
    const petal=(u,v,d,r,h)=>[flower[0]+.8*u+.6*d,flower[1]+v,flower[2]-.6*u+.8*d,r,h]
    for(let i=0;i<9;i++){
      const a=i*2*PI/9
      stem('petal',5,[[.01,.008,.009],[.048,.004,.022],[.075,.009,.008]].map(([l,d,r])=>
        petal(l*sin(a),l*cos(a),d,r,r*.7)))
    }
    stem('leaf',6,[petal(.024,0,-.01,.014),petal(.086,-.013,-.019,.033),petal(.139,-.008,-.026,.002)])
    oval('pollen',petal(0,0,.018),[.027,.027,.022],9,4)
    const ink=[52,23,18],chestnut=[99,38,22]
    function paint(tag,[X,y,z],n,w,b,g) {
      const x=abs(X),a=atan2(X,z),h=y+.011*w+.004*b
      let c,ao=1
      switch(tag){
        case 'face': {
          const dx=x-.094,dy=y-1.373,u=dx/.053,v=(dy-.069*dx)/.041
          c=mix([215,116,82],[241,164,119],clamp((y-1.18)*10))
          c=mix(c,[243,100,81],.72*bell((x-.129)/.059)*bell((y-1.305)/.035))
          if(z>.1){
            const r=hypot(u,v*(v<0?1.21:1))
            c=mix(c,[165,75,55],.76*clamp((1.45-r)*2))
            const lash=u>.62&&u<1.4&&abs(v-.41-.69*(u-.94))<.4*(1.4-u)
            if((r<1.185&&v>.04&&r>.91)||lash||r<1.06&&u>.79)c=ink
            else if(r<1){
              const q=(dx+.007)/.036,l=(dy-.001)/.038,rim=hypot(q,l)
              c=mix([255,246,231],[188,137,112],v*1.45)
              if(rim<1.07){
                c=mix([72,29,17],[213,117,44],.21-.94*l)
                c=mix(c,ink,(rim-.82)*5)
                c=mix(c,[31,15,16],(1-hypot(q/.66,(l-.066)/.73))*11)
                if(hypot(Math.sign(X)*q+.34,l-.39)<.265||hypot(Math.sign(X)*q-.39,l+.36)<.13)
                  return [[255,255,250],[.56,.51,.45],1,0,.21,0]
              }
              return [c,undefined,1,0,.26,0]
            }
            const lip=y-1.258-4.1*x*x
            if(x<.068){
              const arc=1-(x/.068)**2
              c=mix(c,[196,73,54],clamp((.013*arc-abs(lip+.005))*172))
              c=mix(c,[100,32,24],clamp((.006+.0015*arc-abs(lip))*345))
            }
            if(hypot(x-.065,y-1.276)<.006)c=[133,52,35]
          }
          ao=1-.32*clamp((y-1.426)*10)-.19*clamp((x-.139)*14)-.13*bell((y-1.288)/.012)*bell(x/.028)
          return [c,undefined,ao,0,.61,.06]
        }
        case 'nose':return [y<1.302&&abs(x-.016)<.005&&z>.232?[163,65,47]:[244,141,95],undefined,1,0,.59,0]
        case 'skin':case 'ear':
          c=tag==='ear'?[228,123,86]:mix([230,151,106],[231,127,85],clamp((.716-y)*7))
          ao=y>1.08?.81:1-.32*bell((y-.855)/.043)
          return [c,undefined,ao,0,.63,.15]
        case 'brow':return [chestnut,undefined,1,0,.61,.14]
        case 'hair':case 'lock':case 'plait': {
          const plait=tag==='plait'
          const strand=tag==='hair'?41*a+24*X*sin(16*y):
            plait?125*x+44*y+1.9*sin(67*y+12*x):26*a-99*y+12*sin(3*a)
          const glint=bell((y-1.478+.026*sin(a*4))/.025)
          c=mix([82,29,17],[168,75,35],.38+.21*n[1]+.17*sin(strand+w)+.08*cos(2*strand)+.12*b+.21*glint+(plait?.12:0))
          ao=1-.39*clamp((y-1.46)*12)-.21*bell((y-1.079)/.028)
          return [c,undefined,ao,0,.53,.4]
        }
        case 'straw': {
          const r=hypot(X,z+.026),theta=atan2(X,z+.026)
          const rise=y-.31*(z+.026)+.024*X-1.47
          const t=rise>.008?atan2(r,.064-rise)*.235:r
          const row=2*PI*t/.022
          const weave=sin(80*theta+1.7*cos(.5*row))
          c=mix([132,74,33],[224,171,94],.66+.11*weave+.12*sin(row)+.13*g+.1*b)
          ao=1-.31*bell((r-.229)/.043)*bell((rise-.014)/.04)
          return [c,undefined,ao,0,.85,.54]
        }
        case 'ribbon':{
          const v=y-.31*(z+.026)+.024*X
          c=mix([35,83,75],[100,153,134],.58+.23*sin(74*v)+.16*b)
          if(abs(v-1.52)>.032)ao=.77
          break
        }
        case 'petal':c=mix([234,173,88],[255,247,208],hypot(X-flower[0],y-flower[1])*20);break
        case 'pollen':return [[251,168,29],[.09,.032,0],1,0,.56,.7]
        case 'leaf':c=mix([56,95,43],[155,181,65],.54+.43*n[1]);break
        case 'tunic':case 'collar':case 'sleeve':case 'roll': {
          const hem=y-.39-.029*sin(a)**2-.005*sin(5*a)
          c=mix([52,94,88],[132,159,139],.44+.24*n[1]+.16*b+.12*cos(10*a+5*h)+(tag==='roll'?.2:0))
          if(tag==='tunic'){
            ao=1-.31*bell((y-.79)/.057)-.28*clamp((y-1.072)*12)
            if(abs(hem-.021)<.004&&sin(80*a)>.04)c=[44,81,70]
            if(hem<.009)ao=.82
          }
          if(tag==='sleeve')ao=1-.34*bell((y-.94+.62*(x-.243))/.023)-.18*bell((x-.139)/.035)
          if(tag==='roll')ao=1-.21*bell((y-.875+.64*(x-.281))/.012)
          if(tag==='collar'){
            ao=.78
            if(z>.095&&abs(y-1.099-1.18*x)<.006)c=[32,67,59]
            if(z>.13&&abs(hypot(x-.016,y-1.079-1.1*x)-.014)<.006)c=[128,72,39]
          }
          break
        }
        case 'apron':case 'strap':case 'bib':case 'pocket': {
          c=mix([134,60,41],[199,114,77],.63+.19*n[1]+.13*b+.09*sin(13*a+6*h))
          const edge=y-.46-.04*x*x/.063
          const hem=tag==='apron'?min(edge,(z>0?1.053:1.096)-y):
            tag==='pocket'?min(.675-y+.017*((x-.135)/.07)**2,y-.54):
            tag==='bib'?min(1.004-y,y-.883-.4*x,.084-x):.026-abs(x-.112)
          if(tag==='apron'){
            ao=1-.32*bell((y-.789)/.05)-.21*bell((y-.842)/.038)
            if(z>0)ao-=.29*bell((x-.127)/.083)*bell((y-.571)/.099)+.22*bell(x/.087)*bell((y-.921)/.049)
          }
          if(hem<.006)ao*=.84
          if(abs(hem-.018)<.0028&&cos(246*X+155*y+121*z)>-.17)c=[110,43,24]
          break
        }
        case 'brass':return [[199,139,56],[.069,.026,.003],1,.67,.33,.17]
        case 'berry':return [X>.145?[129,45,81]:[218,49,60],undefined,.97,0,.35,.27]
        case 'glass':{
          const v=(x>.14?.772:.744)-y
          c=mix([136,167,165],x>.14?[173,58,139]:[12,143,137],clamp((v-.047)*155))
          return [c,[.015,.044,.04],1,0,.2,.1]
        }
        case 'cork':c=[170,102,53];break
        case 'pants':case 'cuff':
          c=mix([171,127,84],[243,217,173],.64+.24*n[1]+.125*b)
          ao=1-.49*clamp((y-.307)*11)-.25*bell((y-.289)/.013)
          break
        case 'sole':c=y>.022?[106,55,32]:[53,29,23];break
        case 'belt':case 'leather':case 'bag':case 'flap':case 'boot':case 'tie': {
          c=mix([65,29,20],[160,84,43],.42+.2*n[1]+.17*b+.085*sin(88*h))
          if(tag==='belt'&&z>0&&cos(31*a)>.925&&abs(y-.81)<.007)c=[46,22,19]
          if(tag==='boot')ao=1-.48*clamp((y-.16)*17)
          if(tag==='bag')ao=.7
          if(tag==='flap'){
            const u=(X-.231+.28*(y-.703))*cos(angle)-(z-.072)*sin(angle)
            ao=1.16
            if(abs(y-.699-.085*u)<.004&&cos(238*u)>.03)c=[209,139,74]
          }
          if(tag==='leather')ao=y<.2?.97:1.14
          return [c,undefined,ao,0,.48,.49]
        }
      }
      return [c,undefined,ao,0,.85,.52]
    }
    const mesh=finish('Merchant Pippa',options,paint)
    if(!options)return mesh
    // Allocate extra texels to the face for lashes, irises and catchlights.
    const {unwrap}=require('@shapeshift-labs/ink-studio/cli/glb-uv')
    const layout=mesh.points.map((p,i)=>mesh.partTags[i]==='portrait'?V.mul(p,2.5):p)
    const normals=mesh.faces.map(([a,b,c])=>V.norm(V.cross(V.sub(layout[b],layout[a]),V.sub(layout[c],layout[a]))))
    mesh.uvs=unwrap(layout,mesh.faces,normals,{size:1024,margin:.008}).uvs
    mesh.closed=true
    mesh.bakeUVs=true
    mesh.partTags=mesh.partTags.map(name=>name==='portrait'?'head':name)
    S.bake()
    for(const name in parts)parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const phase=t*2*PI/3
      for(const side of ['L','R'])pup.pose['arm'+side]={rot:[-.9*sin(phase),0,(side==='L'?1:-1)*sin(phase)]}
      pup.pose.head={rot:[1.6*sin(phase),4*sin(phase),0]}
      pup.pose.cloak={rot:[1.2*sin(phase),0,.45*sin(phase)]}
    }
    const puppet=K.puppet(B.finish(),{parts,pose})
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:3,pose}]})
    // Retain the named pivots and discard auxiliary sculpt cells.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      const parent=parts[joint.name].parent
      return {...joint,parent:parent ? puppet.order.indexOf(parent) : null}
    })
    for(const frame of model.animations[0].frames)frame.matrices=anchors.map(i=>frame.matrices[i])
    // Blend along each limb, so a nearby hand cannot influence the satchel.
    // The arm coordinate follows the 33 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      cloak:[0,.22]
    }
    function influence(name,[x,y]){
      if(name==='head')return 1
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind.endsWith('arm') ? .84*(py-y)+.54*(abs(x)-abs(px)):py-y
      const t=clamp((distance-start)/(end-start))
      // A shallower gradient at the hinge leaves room inside a deep bend.
      const smooth=t*t*(3-2*t)
      return kind==='shin'||kind==='forearm' ? .68*t+.32*smooth : smooth
    }
    model.meshes[0].weights=mesh.partTags.map((name,i)=>{
      const weights=[]
      let rest=1
      while(rest>0){
        const parent=parts[name].parent
        const w=parent?rest*influence(name,mesh.points[i]):rest
        if(w>0)weights.push([puppet.order.indexOf(name),w])
        rest-=w
        name=parent
      }
      return weights
    })
    return model
  }
  return {id:'merchant_pippa',name:'Merchant Pippa',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
