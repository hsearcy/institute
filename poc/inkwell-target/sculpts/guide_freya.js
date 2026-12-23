const {unwrap}=require('@shapeshift-labs/ink-studio/cli/glb-uv')
const meadow=require('./meadow')
module.exports=kit=>{
  const {KIT:K}=kit
  const {sin,cos,abs,hypot,max,min,PI,atan2,exp}=Math
  function build(seed,options) {
    const {B,S,V,sweep,loft,oval,stem,finish,bind,mix,clamp}=meadow(kit,seed)
    const tags=K.deform.tags(S),parts={}
    function joint(name,pivot,parent='body') {
      bind(name)
      parts[name]={pivot,parent:name==='body'?undefined:parent,slices:1}
      S.ball(pivot,.06,[1,2,3],{tag:name,res:.029})
    }
    joint('body',[0,.68,0])
    const round=t=>Math.sign(t)*abs(t)**.48
    const box=(tag,rows,count=12)=>sweep(tag,count,rows,
      ([y,w,d,x,z],a)=>[x+w*round(sin(a)),y,z+d*round(cos(a))])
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
    joint('head',[0,1.162,0])
    joint('cloak',[0,.81,-.04])
    loft('parka',24,[[.56,.204,.151],[.579,.229,.178],[.655,.228,.178],[.748,.181,.15],
      [.827,.184,.153],[.948,.205,.166],[1.039,.222,.163],[1.113,.195,.124],[1.15,.102,.086]],
      ([x,y,z],a)=>[x,y+.018*sin(a)**2*clamp((.75-y)*8),z+.005*sin(9*a+y*14)])
    bind('body')
    oval('skin',[0,1.17,0],[.083,.114,.08],12,4)
    loft('knit',12,[[1.002,.074,.058,0,.119],[1.094,.117,.099,0,.065],[1.154,.091,.097,0,.014]])
    // The hood opens below the chin. Turn the wool lining out over both lapels.
    for(const s of [-1,1]){
      const path=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...rest])=>[s*x,...rest]))
      path('hood',[[.005,.979,.164,.019],[.063,1.045,.143,.049],[.132,1.088,.082,.081],
        [.166,1.117,.004,.092],[.151,1.136,-.114,.086],[.095,1.111,-.172,.087],[0,1.1,-.195,.084]])
      path('fleece',[[.024,1.035,.169,.012],[.066,1.086,.147,.041],[.122,1.127,.109,.051],
        [.157,1.166,.045,.059],[.169,1.186,-.04,.06],[.138,1.189,-.119,.062],[.084,1.178,-.174,.056],[0,1.165,-.194,.054]])
      for(let i=0;i<6;i++){
        const t=i/5
        oval('fleece',[s*(.06+.131*sin(1.92*t)),1.084+.112*sin(1.81*t)+.012*cos(i*3+s),.171-.216*t],
          [.034+.01*t,.035+.014*t,.038+.014*t],6,4,
          ([x,y,z],a,j)=>[x,y+.004*sin(2*a+i+j)*sin(PI*j/3),z])
      }
      path('cord',[[.086,1.069,.181,.009],[.085,1.023,.18,.009],[.078,.96,.181,.009],
        [.081,.9+.013*s,.173,.009],[.088,.851+.013*s,.164,.007]],6)
      oval('cord',[s*.081,.894+.013*s,.172],[.016,.015,.015],7,3)
      path('brass',[[.086,.863+.013*s,.166,.009],[.089,.845+.013*s,.163,.009]],6)
      path('strap',[[.142,.793,-.196,.022,.012],[.182,.791,-.081,.024,.014],[.188,.79,.021,.026,.013],
        [.164,.816,.086,.026,.014],[.138,.879,.131,.028,.015],[.144,.991,.141,.033,.018],
        [.168,1.074,.119,.033,.018],[.173,1.12,.065,.032,.018],[.175,1.146,-.042,.032,.018],
        [.158,1.087,-.16,.032,.016],[.137,1.004,-.211,.027,.014]])
      buckle(.142*s,.949,.16,.032,.025,.006,s*.27)
      bind('cloak')
      path('welt',[[.071,.613,.166,.008],[.14,.7,.127,.013],[.168,.735,.087,.008]],7)
      bind('body')
    }
    oval('brass',[-.067,1.041,.193],[.016,.016,.009],10,4)
    bind('cloak')
    loft('flap',6,[[.58,.02,.009,0,.18],[.654,.022,.012,0,.18],[.749,.022,.012,0,.152],
      [.83,.024,.013,0,.154],[.955,.024,.011,0,.167],[.989,.019,.013,0,.169]])

    bind('body')
    // Leather keepers run from the canvas pack around the rolled mat.
    box('canvas',[[.684,.133,.063,0,-.208],[.71,.162,.092,0,-.213],[.911,.171,.093,0,-.215],
      [1.037,.16,.082,0,-.202],[1.055,.133,.067,0,-.195]],16)
    box('lid',[[.877,.117,.018,0,-.301],[.902,.165,.037,0,-.286],[.99,.172,.052,0,-.26],
      [1.032,.15,.044,0,-.246]],16)
    stem('mat',16,[[-.226,1.048,-.309,.065],[-.216,1.048,-.309,.077],
      [.216,1.048,-.309,.077],[.226,1.048,-.309,.065]])
    for(const s of [-1,1]){
      box('strap',[[.738,.015,.009,.102*s,-.309],[.844,.019,.009,.102*s,-.314],
        [.906,.019,.01,.102*s,-.325],[1.014,.019,.011,.102*s,-.32]],8)
      stem('strap',16,[-.02,.02].map(d=>[.102*s+d,1.048,-.309,.084]))
      buckle(.102*s,.849,-.327,.024,.021,.005)
    }

    for(const s of [1,-1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.19,1.055,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      joint('forearm'+side,[s*.275,.878,0],'arm'+side)
      arm('sleeve',[[.129,1.095,0,.07],[.169,1.07,0,.096],[.2,1.036,0,.094],[.235,.97,0,.083],
        [.26,.917,0,.088],[.277,.884,.003,.077],[.295,.858,.006,.085],[.326,.8,.013,.074],
        [.35,.757,.022,.059],[.359,.746,.024,.053]],14)
      arm('cuff',[[.331,.788,.016,.069],[.34,.773,.019,.077],[.365,.733,.026,.065],[.369,.726,.027,.054]],12)
      arm('glove',[[.348,.764,.018,.05],[.366,.734,.025,.047],[.379,.707,.03,.046,.055],
        [.395,.68,.035,.043,.06],[.41,.65,.04,.029,.052]],12)
      arm('glove',[[.377,.714,.048,.023],[.372,.69,.068,.02],[.364,.663,.081,.016],
        [.365,.641,.084,.014],[.369,.635,.084,.007]],7)
      for(let j=0;j<4;j++){
        const z=.001+.025*j,y=.582+.008*abs(j-2)+.008*max(0,1-j),x=.454-.008*j
        arm('glove',[[.397,.688,z,.02,.014],[.412-.002*j,.66,z,.019,.014],
          [x-.008,y+.031,z+.003,.016,.012],[x,y+.009,z+.004,.013,.011],
          [x-.004,y,z+.004,.007]],6)
      }
    }
    for(const s of [1,-1]){
      const side=s>0?'L':'R'
      joint('leg'+side,[s*.098,.643,0])
      joint('shin'+side,[s*.116,.396,.008],'leg'+side)
      loft('pants',12,[[.22,.08,.087,.121*s],[.284,.095,.098,.122*s],[.322,.083,.088,.119*s],
        [.36,.094,.095,.118*s,.004],[.406,.096,.102,.116*s,.009],[.463,.091,.102,.114*s],
        [.551,.1,.109,.11*s],[.621,.103,.124,.098*s],[.711,.092,.135,.094*s]],
        ([x,y,z],a)=>[x,y+.009*sin(3*a+44*y)*clamp(1-abs(y-.319)*10),z])
      loft('knee',8,[[.332,.05,.015],[.356,.08,.024],[.446,.08,.023],[.469,.056,.014]],
        ([x,y,z])=>[x+s*.116,y,z+.099-5.5*x*x])
      loft('fleece',12,[[.212,.078,.083],[.224,.098,.1],[.266,.1,.105],[.281,.089,.091]],
        ([x,y,z],a)=>[x+s*.121,y+.006*sin(5*a)+.006*s*sin(a),z])
      // Rotate the toe out. Keep the tread flat in the bind pose.
      const shoe=(u,y,v)=>[s*(.121+.19*v)+.982*u,y,.982*v-s*.19*u]
      function boot(tag,rows){
        sweep(tag,14,rows,([y,w,d,z=0],a)=>{
          const u=w*(.39*round(sin(a))+.61*sin(a)),v=z+d*(.44*round(cos(a))+.56*cos(a))
          return shoe(u,y,v)
        })
      }
      for(let i=0;i<6;i++){
        const z=-.077+i*.049,w=i===0||i===5?.058:.078
        sweep('sole',8,[0,.017],(y,a)=>shoe(w*round(sin(a)),y,z+.019*round(cos(a))))
      }
      boot('sole',[[.011,.08,.146,.046],[.018,.085,.155,.046],[.035,.085,.155,.046],[.042,.081,.15,.046]])
      boot('boot',[[.035,.081,.15,.046],[.064,.082,.149,.046],[.085,.079,.144,.044],[.103,.077,.135,.037],[.12,.074,.107,.016],
        [.147,.069,.082,0],[.192,.065,.07],[.23,.067,.072]])
      boot('tongue',[[.103,.048,.024,.109],[.146,.049,.025,.068],[.229,.046,.022,.066],[.25,.031,.014,.071]])
      const throat=[.135,.099,.084,.084]
      for(let i=0;i<throat.length;i++){
        const y=.11+.026*i
        for(const k of [-1,1]){
          oval('brass',shoe(k*.04,y,throat[i]-.002),[.011,.01,.009],4,2)
          if(i)stem('lace',5,[0,.5,1].map(t=>{
            const v=throat[i-1]*(1-t)+throat[i]*t+.017*sin(PI*t)
            return [...shoe(k*(2*t-1)*.04,y+.026*(t-1)+k*.002,v),.006]
          }))
        }
      }
    }
    bind('head')
    const portrait=new Set(),eyes=new Set()
    const pad=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2))
    const front=x=>.02+.187*Math.sqrt(max(0,1-(x/.191)**2))
    loft('face',37,[[1.179,.039,.061,0,.061],[1.185,.063,.081,0,.06],
      [1.197,.092,.112,0,.049],[1.217,.122,.139,0,.042],[1.24,.147,.155,0,.038],
      [1.265,.164,.169,0,.034],[1.287,.176,.177,0,.03],[1.308,.185,.181,0,.027],
      [1.329,.189,.184,0,.024],[1.345,.19,.186,0,.021],[1.365,.191,.187,0,.02],
      [1.386,.192,.188,0,.019],[1.408,.194,.189,0,.018],[1.433,.196,.191,0,.016],
      [1.462,.197,.191,0,.016],[1.512,.187,.181,0,.012],[1.576,.131,.15]],
      ([x,y,z])=>{
        const dx=abs(x)-.085
        const relief=.015*pad(dx-.025,y-1.302,.054,.038)-.016*pad(dx,y-1.36,.048,.034)
          +.008*pad(dx,y-1.419,.055,.02)+.012*pad(x,y-1.33,.021,.043)
          +.006*pad(x,y-1.26,.061,.03)-.004*pad(dx+.021,y-1.266,.017,.012)
        const p=[x,y,z+clamp(z*9)*relief]
        if(z>.08)portrait.add(p)
        return p
      })
    loft('nose',12,[[1.287,.009,.011,0,.208],[1.291,.024,.019,0,.212],
      [1.298,.031,.024,0,.213],[1.309,.03,.024,0,.214],[1.318,.024,.019,0,.212],
      [1.335,.014,.012,0,.206],[1.35,.009,.009,0,.201]])
    loft('hair',16,[[1.195,.064,.064,0,-.087],[1.246,.147,.145,0,-.063],
      [1.325,.18,.174,0,-.05],[1.397,.208,.173,0,-.031],[1.46,.196,.157,0,-.01]])
    for(const s of [-1,1]){
      // Recess the rim in the cheek and wrap the cornea around the head.
      sweep('eye',24,[[.76,-.033],[1.04,-.013],[1,.003],[.91,.006],[.69,.009],[.4,.011],[.16,.012]],
        ([r,d],a,i)=>{
          const u=-r*sin(a),v=r*cos(a),x=s*.085+.049*u
          const p=[x,1.358+.004*s*u+(v>0?.042:.031)*v,front(x)+d]
          if(i>=2)eyes.add(p)
          return p
        })
      bind('brow')
      stem('brow',8,[[.04,1.428,.005],[.046,1.432,.011],[.068,1.441,.013],
        [.091,1.446,.012],[.112,1.445,.009],[.132,1.437,.006],[.145,1.422,.0015]]
        .map(([x,y,r])=>[s*x,y-.012+.002*s,front(x)+.005,r*.86,r*.72]))
      bind('head')
      stem('lash',5,[[s*.12,1.383,front(.12)+.006,.006],[s*.134,1.381,front(.134)+.009,.005],
        [s*.148,1.391,front(.148)+.013,.001]])
      oval('ear',[s*.186,1.33,.025],[.038,.052,.044],9,5,
        ([x,y,z])=>[x-.014*s*pad(z-.038,y-1.333,.024,.032),y,z+.32*(.19-s*x)])
      for(let i=0;i<5;i++){
        const a=1.455+.385*i,h=1.19+.018*cos(i*3+s)+.007*i
        const curl=(t,y,r,w)=>[s*r*sin(a+t),y,r*cos(a+t)-.027,w]
        stem('hair',7,[curl(0,1.445,.174,.052),curl(.072,1.364,.177,.061),
          curl(.148,1.315,.173,.054),curl(.047,1.268,.19,.045),curl(-.057,h+.042,.211,.032),
          curl(.01,h+.009,.206,.019),curl(.158,h,.193,.003)])
      }
      stem('hair',8,[[s*.148,1.466,.086,.046],[s*.181,1.427,.068,.045],
        [s*.186,1.372,.077,.031],[s*.174,1.326,.093,.02],[s*.187,1.278,.107,.014],
        [s*.195,1.239,.108,.009],[s*.178,1.202,.099,.002]])
    }
    stem('fringe',10,[[.052,1.514,.154,.044],[-.01,1.51,.164,.043],[-.067,1.488,.177,.039],
      [-.125,1.451,.153,.029],[-.173,1.418,.125,.021],[-.211,1.39,.099,.002]])
    stem('fringe',9,[[.035,1.513,.183,.03],[.01,1.482,.204,.026],
      [-.024,1.461,.208,.016],[-.06,1.449,.205,.003]])
    stem('fringe',10,[[.033,1.529,.17,.038],[.079,1.481,.169,.036],[.129,1.447,.155,.031],
      [.173,1.415,.122,.025],[.216,1.39,.106,.016],[.205,1.35,.102,.002]])
    stem('fringe',7,[[.032,1.505,.195,.021],[.047,1.471,.207,.014],[.093,1.444,.19,.0015]])

    // The folded cuff and goggle strap share the same slope above the brow.
    const hat=([x,y,z],a)=>{
      const t=clamp((y-1.51)*4),rib=.004*cos(24*a)*(1-t)
      return [x+rib*sin(a)-.031*t*t,y+.067*cos(a)*(1-t),z-.021+rib*cos(a)-.036*t]
    }
    loft('cap',48,[[1.447,.216,.231],[1.521,.237,.248],[1.585,.226,.239],
      [1.639,.201,.216],[1.691,.17,.184],[1.736,.112,.129],[1.755,.064,.071],[1.76,.023,.028]],hat)
    loft('brim',48,[[1.41,.229,.246],[1.423,.247,.265],[1.459,.248,.266],
      [1.513,.247,.259],[1.526,.233,.247]],hat)
    loft('band',24,[[1.476,.246,.259],[1.482,.256,.268],[1.531,.255,.266],[1.537,.242,.256]],
      ([x,y,z],a)=>[x,y+.067*cos(a),z-.021])
    stem('band',8,[[-.06,1.56,.237,.02],[0,1.59,.253,.023],[.06,1.56,.247,.02]])
    stem('brass',6,[[-.034,1.575,.264,.009],[0,1.59,.269,.01],[.034,1.575,.264,.009]])
    for(const s of [-1,1]){
      buckle(s*.226,1.54,.111,.029,.031,.006,1.07*s,.2*s)
      // Use a common optical axis for the padded cups, stepped rims and convex glass.
      const cup=(tag,rows)=>sweep(tag,18,rows,([r,d],a)=>{
        const u=.096*r*Math.sign(cos(a))*abs(cos(a))**.82
        const v=.066*r*Math.sign(sin(a))*abs(sin(a))**.82
        return [s*(.1+.4*d)+.916*u,1.567+v+.18*d-.14*s*u,.207+.9*d-.4*s*u-.18*v]
      })
      cup('gasket',[[.91,-.021],[1.07,.001],[1.06,.026],[.97,.035]])
      cup('brass',[[.97,.026],[1,.035],[.975,.053],[.91,.059],[.795,.059],[.77,.05]])
      cup('lens',[[.83,.049],[.809,.06],[.68,.071],[.42,.078],[.15,.081]])
    }
    const freckles=[[.011,1.328],[.028,1.318],[.044,1.324],[.059,1.31],[.076,1.319],
      [.086,1.299],[.098,1.312],[.109,1.305],[.123,1.317],[.136,1.301],[.147,1.314]]
    const brass=[[194,135,63],[.024,.011,.002],1,.63,.3,.12]
    const stitch=[163,105,61],ink=[58,28,24]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.027),up=n[1]
      const dash=t=>sin(t*335)>.04
      let c,ao=1
      switch(tag){
        case 'eye':{
          const dx=x-.085,dy=y-1.358-.004*dx/.049
          const u=dx/.049,v=dy/(dy>0?.042:.031),r=hypot(u,v)
          if(r>.939-.147*v)return [ink,undefined,1,0,.55,.04]
          const q=(X-Math.sign(X)*.08)/.031,p=(y-1.359)/.034,iris=hypot(q,p)
          c=mix([255,250,238],[166,115,97],(v-.34)*1.1)
          if(iris<1){
            c=mix([65,28,15],[212,124,49],.36-.8*p+.068*sin(22*atan2(q,p)))
            c=mix(c,ink,(iris-.81)*5.6)
            c=mix(c,[37,15,11],(.629-hypot(q,(p-.075)*.93))*18)
            if(hypot(q+.35,p-.41)<.195||hypot(q-.35,p+.29)<.106)
              return [[255,255,251],[.6,.58,.53],1,0,.16,0]
          }
          return [c,undefined,1,0,.23,0]
        }
        case 'brow':return [mix(ink,[119,52,29],.72+.22*up),undefined,1,0,.61,.12]
        case 'face':{
          c=mix([235,153,119],[255,196,157],(y-1.178)*9)
          c=mix(c,[255,114,98],.65*pad(x-.119,y-1.303,.052,.034))
          if(z>.093){
            const dx=x-.085,dy=y-1.358
            const r=hypot(dx/.051,(dy-.08*dx)/.044)
            c=mix(c,[166,78,52],.59*clamp((1.32-r)*2.6))
            if(dx>.037&&dx<.06&&abs(dy-.017-.37*(dx-.044))<.009*clamp((.06-dx)*75))c=ink
            if(y>1.29&&y<1.337)freckles.forEach(([u,v],i)=>{
              const r=.00195+.00085*cos(i*4)
              const d=hypot(x-u-.003*sin(i+X*31),y-v-.003*cos(X*23+i))
              c=mix(c,[137,59,36],.72*clamp((r+.001-d)*700))
            })
            const t=x/.066,lip=y-1.261-.01*t*t-.018*X
            const gap=.036*max(0,1-t*t)
            c=mix(c,[199,84,61],.6*pad(x,lip+gap,.053,.009))
            c=mix(c,[255,207,154],.57*pad(x,lip+gap+.011,.041,.006))
            c=mix(c,[116,45,29],pad(x-.066,lip,.006,.006))
            if(t<1&&lip<.003&&lip>-gap-.002){
              c=[65,23,22]
              if(lip<-.003&&lip>-.017+.01*t*t&&t<.86)c=mix([255,242,226],[196,131,98],t*t)
              else if(lip<-.019-.019*t*t)c=mix([217,102,91],[152,51,51],t)
            }
            ao-=.2*pad(x,y-1.291,.031,.013)
          }
          ao-=.21*clamp((y-1.397)*11)+.15*clamp((x-.138)*17)+.067*pad(x,y-1.372,.13,.06)
          return [c,undefined,ao,0,.68,.12]
        }
        case 'nose':{
          c=mix([252,180,141],[242,110,89],.68*pad(x,y-1.303,.026,.014))
          c=mix(c,[137,60,42],.87*pad(x-.016,y-1.297,.005,.004))
          return [c,undefined,1,0,.61,.12]
        }
        case 'ear':{
          const hollow=pad(z-.037,y-1.334,.021,.028)
          return [mix([238,146,103],[130,50,34],hollow),undefined,.92,0,.69,.12]
        }
        case 'skin':return [[237,159,123],undefined,.8,0,.65,.12]
        case 'lash':return [ink,undefined,1,0,.6,.06]
        case 'hair':case 'fringe':{
          const flow=tag==='fringe'?238*(y+.41*abs(X-.032)):47*a+4*sin(y*27+2*a)
          const shine=pad(y-1.357-.044*cos(4*a),0,.027,1)
          c=mix([87,31,19],[194,97,53],.51+.21*up+.13*sin(flow+w)+.055*sin(2*flow)+.21*shine+.1*b)
          return [c,undefined,1-.26*clamp((y-1.38-.29*z)*17),0,.53,.23]
        }
        case 'cap':case 'brim':{
          const angle=atan2(X+.031*clamp((y-1.51)*4)**2,z+.021+.036*clamp((y-1.51)*4))
          const rib=cos(24*angle+.16*sin(190*y)+.4*w)
          c=mix([42,75,79],[125,164,160],.58+.21*rib-.092*cos(48*angle)+.055*sin(y*322+3*abs(rib))+.076*b+.06*g)
          return [c,undefined,1-.3*pad(y-1.51-.067*cos(a),0,.047,1),0,.91,.49]
        }
        case 'lens':{
          const u=(x-.131)/.064,v=(y-1.579+.15*(x-.131))/.055
          const shine=pad(u+.34*Math.sign(X)+.33*v,v-.42,.23,.34)
          c=mix([78,36,17],[236,159,56],.53-.46*v+.1*cos(5*u)+.09*cos(9*u+6*v))
          c=mix(c,[255,232,164],.25*pad(v+.48,0,.13,1)+shine)
          if(shine>.55||hypot(u-.42,v-.32)<.105)return [[255,249,216],[.52,.37,.16],1,.16,.18,0]
          return [c,[.015,.006,0],.98,.23,.18,0]
        }
        case 'gasket':return [[68,34,24],undefined,1,0,.51,.17]
        case 'band':case 'strap':case 'glove':{
          c=mix([62,31,23],[167,98,54],.53+.2*up+.15*b)
          if(tag==='glove')c=mix(c,[48,27,24],.46)
          const u=tag==='band'?abs(y-1.506-.067*cos(a)):abs(x-(z>0?.14:.102))
          if(tag!=='glove'&&u>.019&&u<.024&&dash(y+x+z))c=[215,156,95]
          if(tag==='strap'&&z>.1&&u<.005&&abs(y-.94)<.08&&cos(176*(y-.949))>.67)c=[44,24,16]
          return [c,undefined,1,0,.49,.26]
        }
        case 'parka':case 'sleeve':case 'hood':case 'flap':case 'welt':{
          const h=y-.019*sin(a)**2+.007*w
          c=mix([129,42,34],[216,95,71],.59+.25*up+.13*b+.07*cos(11*a+8*y))
          if(tag==='parka'){
            if(abs(h-.881)<.08)c=[222,197,157]
            const seam=min(abs(abs(h-.881)-.08),abs(h-.594),abs(h-.724))
            ao-=.32*pad(seam,0,.006,1)+.3*clamp((y-1.011)*12)
            if(z>0){
              ao-=.27*pad(x-.14,y-.947,.039,.134)+.22*pad(x,0,.036,1)
              ao-=.42*pad(y-.504-1.25*x,x-.111,.015,.057)+.25*pad(x-.082,y-.926,.013,.069)
            }
          }
          if(tag==='sleeve'){
            const seam=cos(64*(y-.57*x+.023*z))
            ao-=.29*clamp((seam-.77)*5)+.16*clamp((.247-x)*13)
          }
          if(tag==='hood')ao=.85-.2*pad(y-1.024-.55*x,0,.012,1)
          if(tag==='welt')ao=.79+.19*up
          if(tag==='flap'){
            ao=x>.016?.68:1.04
            if(X<-.01&&dash(y))c=[224,146,99]
          }
          break
        }
        case 'knit':case 'cord':case 'fleece':{
          const wool=tag==='fleece'
          c=mix([184,135,90],[255,241,207],.78+.28*g+.2*b+.14*up)
          if(wool)ao=.83+.2*b+.14*g-.16*clamp(-up)-.12*pad(y-1.18,x-.1,.024,.068)
          if(tag==='knit')ao=.72+.09*cos(391*X)
          if(tag==='cord')ao=.86+.12*sin(392*y+2*n[0])
          return [c,undefined,ao,0,.94,wool?1.1:.29]
        }
        case 'mat':{
          const r=hypot(y-1.048,z+.309)
          const spiral=cos(r*274-atan2(y-1.048,z+.309))
          c=mix([39,75,75],[115,157,148],x>.22?.49+.44*spiral:.64+.083*cos(X*331))
          break
        }
        case 'canvas':case 'lid':
          c=mix([131,74,42],[214,148,81],.58+.24*up+.16*b+(tag==='lid'?.22:0))
          ao=1-.27*pad(x-.102,0,.028,1)-.29*clamp((y-.948)*14)
          if(abs(y-.9)<.006||y<.721)c=[102,56,35]
          if(z<-.29){
            const badge=abs(y-.94)+.8*x
            if(badge<.036)c=badge>.031||abs(x-.009)<.004&&abs(y-.94)<.012?[85,45,27]:[152,85,43]
            if(abs(y-.735)<.003&&dash(X))c=[229,167,106]
          }
          break
        case 'cuff':c=[64,37,26];ao=.85+.14*cos(21*atan2(x-.359+.47*(y-.75),z-.023));break
        case 'pants':case 'knee':{
          c=mix([30,36,49],[77,88,105],.49+.19*up+.21*b+.09*sin(87*y+32*x))
          ao=1-.36*clamp((y-.53)*13)-.28*clamp((.32-y)*26)
          if(tag==='knee'){
            const edge=min(.068-abs(x-.116),.055-abs(y-.4))
            c=edge<0?[31,34,42]:[58,66,79]
            if(abs(edge)<.003&&dash(x+y))c=stitch
          }
          break
        }
        case 'brass':{
          if(y>1.48&&z>.155&&x>.023){
            const u=(x-.12)/.088,v=(y-1.577+.15*(x-.12))/.066
            const rim=abs(u)**2.4+abs(v)**2.4
            if(rim<.69)return [[86,46,25],undefined,1,.43,.42,.15]
          }
          return brass
        }
        case 'sole':c=y>.027?[125,77,47]:y<.017?[32,19,16]:[66,42,32];break
        case 'boot':case 'tongue':{
          const u=x-.121-.19*z,v=z+.19*(x-.121)
          c=mix([69,35,24],[144,87,55],.4+.22*up+.82*v+.09*sin(81*y))
          if(tag==='tongue')c=[90,47,31]
          if(tag==='boot'){
            const seam=v<0?min(abs(y-.097+2.9*u*u),abs(abs(u)-.034)):abs(v-.14+5*u*u)
            if(seam<.003)c=[81,41,24]
            else if(seam<.007&&dash(x+y+z))c=stitch
          }
          ao=1-.33*clamp(1-abs(y-.174)*36)-.25*clamp((.068-y)*39)
          break
        }
        case 'lace':c=[227,173,97];break
      }
      return [c,undefined,ao,0,tag==='boot'?.51:.84,.29]
    }
    const mesh=finish('Guide Freya',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Project the face and eyes from the front. Keep the sculpted brows in relief.
    const atlasPoints=mesh.points.map((p,i)=>mesh.partTags[i]==='brow'?V.mul(p,3):p)
    mesh.partTags=mesh.partTags.map(tag=>tag==='brow'?'head':tag)
    const detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const points=face.map(i=>mesh.points[i])
      const [a,b,c]=points
      const scale=points.every(p=>eyes.has(p)) ? 3.2 : points.every(p=>portrait.has(p)) ? 3 : 1
      normals.push(scale>1?[0,0,1]:V.norm(V.cross(V.sub(b,a),V.sub(c,a))))
      if(scale===1)return face
      return face.map(i=>{
        if(!detail.has(i))detail.set(i,atlasPoints.push(V.mul(mesh.points[i],scale))-1)
        return detail.get(i)
      })
    })
    mesh.uvs=unwrap(atlasPoints,charts,normals,{size:2048,margin:.004}).uvs
    mesh.bakeUVs=true
    S.bake()
    for(const name in parts)parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const phase=t*2*PI/3
      for(const side of ['L','R'])pup.pose['arm'+side]={rot:[-.9*sin(phase),0,(side==='L'?1:-1)*sin(phase)]}
      pup.pose.head={rot:[1.6*sin(phase),4*sin(phase),0]}
      pup.pose.cloak={rot:[1.1*sin(phase),0,.6*sin(phase)]}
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
    // Blend along each limb, so a nearby hand cannot influence the pack.
    // The arm coordinate follows the 30 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      head:[-.056,.052],cloak:[-.015,.134]
    }
    function influence(name,[x,y]){
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind==='head'?y-py:
        kind.endsWith('arm') ? .866*(py-y)+.5*(abs(x)-abs(px)):py-y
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
  return { id: 'guide_freya', name: 'Guide Freya', seed: 31, build: seed => build(seed), model: (seed, options = {}) => build(seed, options) }
}
