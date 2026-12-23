const meadow=require('./meadow')
module.exports=kit=>{
  const {KIT:K}=kit
  const {sin,cos,abs,hypot,max,PI,exp,atan2}=Math
  function build(seed,options) {
    const {B,S,V,sweep,loft,oval,stem,finish,bind,mix,clamp}=meadow(kit,seed)
    const tags=K.deform.tags(S),parts={}
    function joint(name,pivot,parent='body') {
      bind(name)
      parts[name]={pivot,parent:name==='body'?undefined:parent,slices:1}
      S.ball(pivot,.06,[1,2,3],{tag:name,res:.029})
    }
    const bell=t=>exp(-t*t)
    function buckle(x,y,z,w,h,r,angle=0,tilt=0){
      const point=(u,v)=>{
        const t=u*cos(tilt)-v*sin(tilt)
        return [x+t*cos(angle),y+u*sin(tilt)+v*cos(tilt),z-t*sin(angle),r]
      }
      for(const s of [-1,1]){
        stem('brass',4,[point(-w-r*.5,s*h),point(w+r*.5,s*h)])
        stem('brass',4,[point(s*w,-h),point(s*w,h)])
      }
      stem('brass',4,[point(-w,0),point(.12*w,0)])
    }
    // Faceted five point brooch and the matching seal on the notebook.
    function star(place,r){
      sweep('gold',10,[[-.02,.66],[0,1],[.006,.88],[.015,.22]],([z,size],a,i,j)=>{
        const radius=size*r*(j%2?.47:1)
        return place([-radius*sin(a),radius*cos(a),z*r/.052])
      })
    }
    joint('body',[0,.8,0])
    loft('knit',24,[[.754,.16,.129],[.84,.174,.147],[.866,.183,.151],[.931,.171,.14],
      [1.025,.189,.149],[1.102,.177,.122],[1.154,.102,.09]])
    loft('skin',14,[[1.085,.069,.073],[1.18,.072,.072],[1.255,.091,.093]])
    loft('rib',28,[[1.101,.104,.106],[1.112,.116,.117],[1.162,.113,.119],[1.17,.101,.109]],
      ([x,y,z],a)=>[x,y-.013*cos(a),z+.006])
    const hem=a=>.463+.021*sin(a)**2+.005*sin(5*a)
    loft('skirt',60,[[0,.294,.217],[.018,.302,.226],[.056,.293,.219],[.187,.246,.194],[.33,.177,.144],[.362,.168,.138]],
      ([x,y,z],a)=>{
        const f=clamp(1-y*2.7),fold=1+f*(.054*cos(12*a)+.015*sin(24*a))
        return [x*fold,hem(a)+y,z*fold-.012*f]
      })
    loft('belt',24,[[.773,.187,.16],[.78,.197,.173],[.836,.192,.17],[.844,.183,.158]])
    buckle(0,.81,.18,.041,.031,.009)
    const angle=.86
    const bag=([x,y,z])=>[.229+x*cos(angle)+z*sin(angle)-.28*(y-.703),y+.2*x,.091-x*sin(angle)+z*cos(angle)]
    const shape=([x,y,z],a)=>bag([x/max(.001,abs(sin(a)))**.54,y,z/max(.001,abs(cos(a)))**.54])
    loft('bag',16,[[.596,.066,.037],[.614,.088,.054],[.734,.084,.051],[.768,.077,.042]],shape)
    loft('flap',16,[[.682,.064,.049],[.697,.09,.063],[.771,.086,.058],[.781,.066,.038]],shape)
    loft('leather',6,[[.65,.015,.009,0,.057],[.718,.018,.012,0,.065]],bag)
    stem('leather',6,[[.16,.837,.071,.029],[.194,.815,.089,.032],[.223,.753,.099,.029]])
    star(([x,y,z])=>bag([x,.733+y,.065+z]),.031)

    joint('cloak',[0,1.135,-.102])
    // One continuous mantle wraps from one edge of the V around to the other.
    const profile=[[1.16,.145,.119,1.05],[1.135,.221,.14,.5],[1.089,.269,.172,.024],
      [1.02,.309,.189,.134],[.947,.342,.195,.31],[.906,.359,.201,.49],[.896,.361,.204,.57]]
    function drape([y,w,d,gap],t,inside=0){
      const a=gap+(2*PI-2*gap)*t,f=clamp((1.135-y)*4.4)
      const pleat=f*(.013*cos(9*a+.55)+.006*sin(6*a))-.02*inside
      return [(w+pleat)*sin(a),y+f*(.046*sin(a)**2-.045*max(0,-cos(a))+.008*sin(5*a)),(d+pleat)*cos(a)]
    }
    const arc=Array.from({length:35},(_,i)=>i/34)
    sweep('cape',14,arc,(t,a,i,j)=>drape(profile[j<7?j:13-j],t,+(j>=7)))
    const edge=t=>profile.slice(2,-1).map((row,i)=>[...drape(row,t),.029+.004*sin(4*i)])
    stem('fur',8,[...edge(0),...arc.map(t=>[...drape(profile.at(-1),t),.024+.004*cos(97*t)]),...edge(1).reverse()])
    loft('hood',16,[[.916,.029,.033,0,-.212],[.946,.106,.062,0,-.206],
      [1.014,.17,.098,0,-.18],[1.088,.19,.116,0,-.157],[1.121,.15,.077,0,-.164]],
      ([x,y,z])=>[x,y+1.52*x*x,z])
    stem('fold',8,Array.from({length:15},(_,i)=>{
      const u=i/7-1
      return [.188*u,1.053+.103*u*u,-.261+.129*u*u,.03+.012*cos(3*u)]
    }))
    bind('body')
    for(const s of [-1,1]){
      stem('fur',12,[[0,1.086,.172,.033],[s*.047,1.102,.166,.037],[s*.109,1.132,.135,.048],
        [s*.16,1.157,.081,.046],[s*.177,1.169,.007,.047],[s*.16,1.167,-.081,.045],
        [s*.102,1.15,-.154,.045],[0,1.129,-.176,.042]])
    }
    stem('brass',6,Array.from({length:21},(_,i)=>{
      const a=PI*i/10
      return [.082*cos(a),1.083+.02*sin(a)+.01*cos(a),.209+.006*sin(a),.0065]
    }))
    star(([x,y,z])=>[x,1.083+y,.22+z],.054)
    for(const s of [1,-1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.178,1.062,0])
      const arm=(tag,rows,count=8)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      joint('forearm'+side,[s*.266,.904,0],'arm'+side)
      arm('sleeve',[[.126,1.115,0,.052],[.153,1.084,0,.079],[.184,1.052,0,.082],
        [.225,.959,0,.073],[.257,.917,0,.073],[.285,.875,.004,.063],[.301,.845,.006,.069],
        [.343,.781,.019,.062],[.352,.768,.022,.048]],10)
      arm('wrist',[[.331,.8,.016,.052],[.338,.789,.018,.06],[.368,.743,.027,.052],[.374,.737,.03,.041]],10)
      arm('skin',[[.335,.795,.016,.045],
        [.365,.752,.026,.037],[.379,.731,.031,.038],[.397,.702,.034,.039,.052],
        [.408,.684,.035,.028,.051],[.415,.674,.036,.018,.041]],9)
      arm('skin',[[.391,.716,.049,.02],[.387,.698,.059,.025],[.38,.675,.07,.022],
        [.373,.646,.082,.016],[.372,.636,.082,.012],[.372,.631,.082,.005]],7)
      for(let i=0;i<4;i++){
        const z=-.003+.025*i,y=.575+.006*(i-2)**2,x=.462-.005*i
        arm('skin',[[x-.062,.706,z,.019,.014],[x-.032,.656,z,.023,.016],
          [x-.012,y+.038,z+.004,.018,.014],[x,y+.016,z+.008,.015,.013],
          [x,y+.006,z+.01,.012,.011],[x-.002,y,z+.01,.005,.005]],6)
      }
    }
    for(const s of [1,-1]){
      const side=s>0?'L':'R'
      joint('leg'+side,[s*.11,.65,0])
      joint('shin'+side,[s*.125,.352,.01],'leg'+side)
      const leg=(tag,rows,count=12)=>loft(tag,count,rows,([x,y,z],a)=>
        [x+.127*s+s*.207*z,y+(tag==='cuff'?.009*s*sin(a)-.006*cos(a):tag==='leather'?.023*cos(a):tag==='pants'?.009*sin(3*a+y*24)*bell((y-.31)/.06):0),z])
      leg('pants',[[.239,.073,.079],[.305,.081,.088],[.356,.079,.084],[.406,.085,.095],[.55,.094,.104],[.734,.1,.103]])
      leg('cuff',[[.212,.08,.085],[.22,.095,.101],[.247,.102,.105],[.275,.097,.105],[.29,.085,.09]],16)
      leg('sole',[[0,.081,.139,0,.048],[.01,.092,.15,0,.048],[.029,.093,.151,0,.048],[.04,.085,.147,0,.048]])
      leg('boot',[[.029,.089,.147,0,.048],[.057,.09,.148,0,.048],[.082,.084,.137,0,.041],[.103,.077,.118,0,.028],
        [.127,.073,.091,0,.006],[.158,.068,.079],[.21,.076,.083],[.241,.08,.085]])
      leg('leather',[[.091,.089,.093,0,.016],[.135,.078,.08,0,.006]])
      buckle(.217*s,.119,.068,.022,.017,.006,1.11*s,-.6*s)
    }
    joint('head',[0,1.187,0])
    const portrait=new Set()
    loft('face',40,[[1.19,.021,.037,0,.098],[1.199,.073,.091,0,.081],[1.217,.117,.135,0,.061],
      [1.24,.147,.16,0,.047],[1.26,.169,.173,0,.04],[1.283,.181,.184,0,.033],
      [1.305,.189,.188,0,.029],[1.329,.194,.192,0,.025],[1.351,.196,.197,0,.021],
      [1.375,.198,.2,0,.018],[1.402,.201,.203,0,.014],[1.427,.204,.203,0,.012],
      [1.465,.206,.203,0,.01],[1.53,.194,.19],[1.576,.159,.151]],
      ([x,y,z])=>{
        const p=[x,y,z+clamp(z*8)*(.017*bell((abs(x)-.117)/.075)*bell((y-1.302)/.046)
        +.015*bell((abs(x)-.093)/.06)*bell((y-1.373)/.043)
        +.012*bell(x/.035)*bell((y-1.322)/.039)+.01*bell(x/.062)*bell((y-1.268)/.021))]
        if(z>.085&&y<1.53)portrait.add(p)
        return p
      })
    bind('head')
    oval('nose',[0,1.309,.22],[.027,.02,.027],16,6)
    loft('hair',18,[[1.171,.163,.144],[1.245,.202,.18],[1.39,.228,.216],[1.48,.23,.221],
      [1.551,.203,.206],[1.603,.143,.158],[1.627,.065,.076]],
      ([x,y,z],a,i)=>[x,y+max(0,cos(a))**1.35*[.32,.266,.156,.085,.03,.007,0][i],z-.033])
    for(const s of [-1,1]){
      oval('ear',[s*.19,1.336,.035],[.046,.058,.052],12,6,
        ([x,y,z])=>[x-.017*s*bell((y-1.342)/.034)*bell((z-.041)/.027),y,z+.52*(.19-s*x)])
      stem('brow',8,[[s*.044,1.439,.209,.004],[s*.055,1.447,.206,.009],
        [s*.084,1.455,.197,.01],[s*.108,1.456,.184,.011],[s*.131,1.452,.17,.009],[s*.156,1.437,.145,.002]])
    }
    // Round the lock paths with Catmull-Rom midpoints, including the taper.
    function lock(path,count=8) {
      const rows=[path[0]]
      for(let i=1;i<path.length;i++){
        const a=path[i-2]||path[i-1],d=path[i+1]||path[i]
        rows.push(path[i].map((v,j)=>(9*(path[i-1][j]+v)-a[j]-d[j])/16),path[i])
      }
      // Transport the highlight direction along each curl without changing axes.
      let across=[1,0,0]
      const frames=rows.map((p,i)=>{
        const axis=V.norm(V.sub(rows[i+1]||p,rows[i-1]||p))
        const up=V.norm(V.cross(axis,across))
        across=V.cross(up,axis)
        return {across,up}
      })
      stem({path:rows,frames},count,rows)
    }
    // The loose lower half falls in S waves with turned tips.
    for(const s of [-1,1]){
      for(let i=0;i<5;i++){
        const a=1.49+.372*i,h=1.158+.021*cos(3*i+s)
        const curl=(u,y,r,w)=>[s*r*sin(a+u),y,r*cos(a+u)-.023,w]
        lock([curl(.08,1.525,.18,.045),curl(0,1.41,.215,.064),curl(-.09,1.324,.203,.059),
          curl(.06,1.252,.231,.058),curl(.16,h+.037,.216,.04),curl(.084,h,.24,.019),
          curl(-.04,h+.013,.276,.003)],7)
      }
      lock([[s*.175,1.512,.086,.046],[s*.194,1.419,.108,.041],[s*.175,1.336,.121,.032],
        [s*.206,1.263,.119,.036],[s*.189,1.206,.137,.023],[s*.2,1.161,.142,.013],[s*.228,1.152,.136,.002]])
      lock([[s*.209,1.418,.023,.03],[s*.226,1.338,.047,.036],[s*.272,1.274,.049,.023],
        [s*.28,1.228,.047,.012],[s*.259,1.201,.043,.002]],6)
      for(let i=0;i<2;i++){
        lock([[s*.151,1.502+.051*i,.107,.052],[s*(.221-.03*i),1.455+.083*i,.019,.05],
          [s*(.212-.035*i),1.484+.078*i,-.106,.056],[s*.118,1.554+.046*i,-.193,.052],
          [-.065,1.607,-.176,.032]])
      }
    }
    // Side part and feathered fringe.
    lock([[.065,1.562,.13,.042],[-.026,1.588,.152,.064],[-.129,1.538,.155,.059],
      [-.186,1.463,.132,.047],[-.239,1.425,.107,.025],[-.264,1.447,.072,.003]])
    lock([[.06,1.564,.156,.045],[-.011,1.55,.19,.057],[-.079,1.508,.194,.039],
      [-.139,1.476,.17,.023],[-.188,1.469,.153,.003]])
    lock([[.061,1.559,.17,.029],[.047,1.532,.19,.043],[.025,1.488,.21,.027],[-.019,1.443,.221,.002]])
    lock([[.053,1.567,.135,.042],[.116,1.541,.158,.056],[.169,1.475,.141,.045],
      [.205,1.425,.115,.035],[.237,1.397,.076,.019],[.252,1.413,.063,.003]])
    lock([[.062,1.552,.169,.022],[.077,1.524,.192,.026],[.069,1.478,.208,.012],[.05,1.45,.216,.002]])
    // Twist the upper locks towards a single knot behind the crown.
    oval('hair',[-.136,1.626,-.136],[.122,.11,.119],14,6)
    for(let i=0;i<6;i++){
      const a=i*PI/3
      lock([[.061,-.044,.031],[.085,-.103,.052],[.081,-.179,.051],[.047,-.229,.044],[.006,-.245,.02]]
        .map(([r,z,w],j)=>[-.136+r*sin(a+.52*j),1.621+r*cos(a+.52*j),z,w]),7)
    }
    stem('ribbon',10,[[-.232,1.515,-.08,.014],[-.224,1.554,.033,.021],[-.187,1.58,.112,.02],
      [-.142,1.608,.141,.02],[-.099,1.627,.105,.018],[-.05,1.643,-.061,.017]])
    stem('moon',10,Array.from({length:15},(_,i)=>{
      const a=-1.46+4.49*i/14
      return [-.172+.037*cos(a),1.612-.037*sin(a),.162+.014*cos(a)+.019*sin(a),.002+.014*sin(PI*i/14)]
    }))

    const ink=[46,23,25],chestnut=[67,37,31]
    function paint(tag,[X,y,z],n,w,b,g) {
      const x=abs(X),a=atan2(X,z),h=y+.011*w+.004*b
      let c,ao=1
      if(tag.path){
        let best=Infinity,u=0,t=0
        const path=tag.path
        for(let i=1;i<path.length;i++){
          const p=path[i-1],d=V.sub(path[i],p),r=V.sub([X,y,z],p)
          const f=clamp(V.dot(d,r)/V.dot(d,d)),v=V.mad(r,d,-f)
          const dist=V.dot(v,v)
          if(dist>=best)continue
          best=dist
          const a=tag.frames[i-1],b=tag.frames[i]
          u=atan2(V.dot(mix(a.up,b.up,f),v),V.dot(mix(a.across,b.across,f),v))
          t=(i-1+f)/(path.length-1)
        }
        const strand=7*u+1.2*t
        const sheen=bell((t-.38-.04*cos(strand))/.13)
        const light=.28+.12*n[1]+.169*cos(strand)+.065*cos(2*strand)+.29*sheen
        return [mix([36,22,28],[149,102,79],light),undefined,.86+.14*sin(t*PI),0,.56,.06]
      }
      switch(tag){
        case 'face': {
          const dx=x-.091,dy=y-1.371,u=dx/.054,v=(dy-.08*dx)/.04
          c=mix([230,144,103],[255,193,151],clamp((y-1.18)*8))
          c=mix(c,[242,115,98],.67*bell((x-.124)/.064)*bell((y-1.302)/.044))
          if(z>.1){
            const r=hypot(u,v*(v<0?1.2:1))
            c=mix(c,[175,86,56],.64*clamp((1.42-r)*2))
            const lash=u>.78&&u<1.37&&abs(v-.42-.55*(u-.94))<.32*(1.37-u)
            if((r<1.16&&v>.08&&r>.92)||lash||r<1.06&&u>.79)c=ink
            else if(r<1){
              const q=(dx+.005)/.032,l=(dy-.001)/.035,rim=hypot(q,l)
              c=mix([255,248,234],[208,161,135],v*1.22)
              if(rim<1.06){
                c=mix([62,47,104],[160,164,255],.34-.77*l+.08*sin(29*atan2(q,l)))
                c=mix(c,[39,28,62],(rim-.83)*5)
                c=mix(c,[31,23,51],(1-hypot(q/.5,(l-.046)/.61))*13)
                if(hypot(Math.sign(X)*q+.38,l-.4)<.243||hypot(Math.sign(X)*q-.41,l+.39)<.138)
                  return [[255,255,250],[.45,.43,.41],1,0,.23,0]
              }
              return [c,undefined,1,0,.29,0]
            }
            if(x<.063){
              const arc=1-(x/.063)**2,lip=y-1.274+.004*arc
              c=mix(c,[225,110,94],bell((lip+.026*arc)/.011)*arc)
              if(lip<.003&&lip>-.034*arc-.002){
                c=[89,33,31]
                if(lip<-.002&&lip>-.012*arc&&x<.052)c=[255,247,228]
                if(lip<-.018-.92*x*x&&lip>-.031*arc)c=[235,122,107]
              }
            }
            if(hypot(x-.062,y-1.274)<.004)c=[105,40,32]
          }
          ao=.98-.31*clamp((y-1.411)*8)-.16*clamp((x-.139)*14)-.15*bell((y-1.286)/.013)*bell(x/.028)
          return [c,undefined,ao,0,.66,.12]
        }
        case 'nose':
          c=mix([242,170,130],[230,116,83],clamp((1.32-y)*27))
          c=mix(c,[152,63,43],.83*bell((x-.015)/.006)*bell((y-1.298)/.004))
          return [c,undefined,1,0,.63,.08]
        case 'skin':case 'ear':
          c=mix([238,167,125],[226,138,98],clamp((.74-y)*6))
          if(tag==='ear')c=mix([234,145,104],[156,61,43],bell((x-.21)/.016)*bell((y-1.343)/.031))
          ao=y>1.08&&tag==='skin'?.75:1-.34*bell((y-.745+.62*(x-.3))/.039)
          return [c,undefined,ao,0,.66,.12]
        case 'brow':return [chestnut,undefined,1,0,.61,.14]
        case 'hair':return [[67,41,36],undefined,1,0,.55,.18]
        case 'ribbon':return [[140,124,207],undefined,1,0,.43,.2]
        case 'moon':return [[192,207,235],[.106,.13,.18],.93,.72,.22,.06]
        case 'gold':case 'brass':
          return [mix([180,99,25],[255,221,115],.65+.55*n[1]),[.096,.039,.004],.9,.65,.25,.1]
        case 'cape':case 'hood':case 'fold':
          c=mix([36,48,89],[120,145,185],.39+.14*n[1]+.14*cos(9*a+.55)+.11*b+.14*w)
          ao=1-.32*clamp((y-1.065)*13)-.18*bell((y-.999-1.5*x*x)/.028)*clamp(-z*6)
          if(tag==='fold')ao=1.1
          break
        case 'fur':case 'cuff':
          c=mix([186,150,119],[255,249,229],.61+.26*n[1]+.39*b+.32*g+.09*sin(217*X+53*y+8*w))
          ao=1-.16*clamp((y-1.03)*10)-.24*bell(x/.055)*bell((y-1.08)/.047)
          return [c,undefined,ao,0,.91,.53]
        case 'knit':case 'sleeve':case 'rib':case 'wrist':{
          const arm=tag==='sleeve'||tag==='wrist'
          const u=arm?atan2(.84*(x-.33)+.54*(y-.8),z-.019):a
          const row=arm?.84*y-.54*x:y
          const rib=tag==='rib'||tag==='wrist'
          const strand=rib?cos((arm?20:36)*u):cos((arm?12:30)*u+1.6*sin(row*118))
          c=mix([182,134,90],[255,239,199],.7+.24*strand+.08*cos(350*row+strand))
          ao=tag==='rib'?.75:arm?1-.32*clamp((y-.846)*9):1-.21*bell((y-.84)/.027)-.22*clamp((x-.09)*12)
          break
        }
        case 'skirt':{
          const angle=atan2(X*.756,z+.012),d=y-hem(angle)
          c=mix([25,29,61],[85,103,158],.46+.26*cos(12*angle)+.091*b)
          ao=1-.31*clamp((y-.707)*13)
          const u=.25*(angle-Math.round(angle*12/PI)*PI/12),v=d-.054-.009*cos(12*angle)
          if(abs(d-.019)<.003||abs(u)+abs(v)<.012||hypot(abs(u)-.017,v)<.003)
            return [[233,184,93],[.12,.061,.009],1,.28,.46,.18]
          break
        }
        case 'pants':c=[64,62,78];ao=1-.42*clamp((y-.39)*9)-.21*bell((y-.29)/.02);break
        case 'sole':c=y>.022?[106,55,32]:[53,29,23];break
        case 'belt':case 'leather':case 'bag':case 'flap':case 'boot':{
          c=mix([64,32,21],[147,83,47],.43+.18*n[1]+.085*b+.055*sin(88*h))
          if(tag==='belt'){
            ao=1-.42*bell((y-.78)/.006)-.3*bell((y-.837)/.005)-.38*bell(x/.055)*clamp(z*10)
            if(z>0&&cos(16*a)>.944&&abs(y-.81)<.006)c=[46,22,19]
          }
          if(tag==='boot')ao=1-.48*clamp((y-.16)*17)-.36*bell((y-.105-.17*z)/.017)-.24*bell((y-.039)/.008)
          if(tag==='bag')ao=.84-.32*bell((y-.676)/.018)
          if(tag==='flap'){
            const u=(X-.229+.28*(y-.703))*cos(angle)-(z-.091)*sin(angle)
            ao=1.01-.26*bell((y-.687-.2*u)/.01)-.25*bell(u/.021)
            if(abs(y-.699-.2*u)<.0025&&cos(238*u)>.03)c=[155,98,59]
          }
          if(tag==='leather')ao=y<.2?.88:1.02
          return [c,undefined,ao,0,.48,.27]
        }
      }
      return [c,undefined,ao,0,.84,.33]
    }
    const mesh=finish('Star Apprentice',options,paint)
    if(!options)return mesh
    mesh.closed=true
    const {unwrap}=require('@shapeshift-labs/ink-studio/cli/glb-uv')
    // Reserve one high-density chart for the eyes, brows and lips.
    const layout=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const [a,b,c]=face.map(i=>mesh.points[i])
      const n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)))
      if(!face.every(i=>portrait.has(mesh.points[i]))){
        normals.push(n)
        return face
      }
      normals.push([0,0,1])
      return face.map(i=>{
        if(!detail.has(i))detail.set(i,layout.push(V.mul(mesh.points[i],4.5))-1)
        return detail.get(i)
      })
    })
    mesh.uvs=unwrap(layout,charts,normals,{size:2048,margin:.004}).uvs
    mesh.bakeUVs=true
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
      leg:[-.04,.105],shin:[-.128,.128]
    }
    function influence(name,[x,y,z]){
      if(name==='head')return 1
      if(name==='cloak')return clamp((.06-z)*7)*clamp((1.135-y)*5)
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
  return { id: 'star_apprentice_f', name: 'Star Apprentice', seed: 31, build: seed => build(seed), model: (seed, options = {}) => build(seed, options) }
}
