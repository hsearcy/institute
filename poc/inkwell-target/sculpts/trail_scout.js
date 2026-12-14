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
    const box=(tag,rows)=>sweep(tag,12,rows,([y,w,d,x,z],a)=>[x+w*round(sin(a)),y,z+d*round(cos(a))])
    // Tuck the shirt into the waistband. The shoulder seams sit under the webbing.
    loft('shirt',20,[[.766,.15,.111],[.795,.173,.132],[.831,.166,.127],
      [.94,.174,.137],[1.045,.197,.137],[1.112,.17,.094],[1.146,.081,.069]],
      ([x,y,z],a)=>[x,y,z+.006*sin(9*a+12*y)*clamp((.93-y)*9)])
    loft('belt',20,[[.729,.178,.139],[.736,.185,.145],[.784,.182,.141],[.789,.161,.124]])
    box('buckle',[[.728,.032,.009,0,.148],[.735,.042,.013,0,.148],
      [.785,.042,.013,0,.148],[.792,.032,.009,0,.148]])
    oval('skin',[0,1.17,0],[.077,.122,.078],10,4)
    loft('tie',16,[[1.113,.091,.119],[1.143,.098,.124],[1.174,.082,.098]],
      ([x,y,z],a)=>[x,y-.066*max(0,cos(a))**3,z+.014])
    oval('knot',[0,1.082,.152],[.03,.032,.024],8,4)
    for(const s of [-1,1]){
      stem('collar',6,[[s*.117,1.064,.118,.002],[s*.089,1.108,.112,.039,.014],
        [s*.086,1.15,.041,.026,.014],[s*.082,1.154,-.034,.015]])
      stem('tie',7,[[s*.011,1.075,.143,.015],[s*.04,1.024,.149,.028,.014],
        [s*.056,.99,.144,.022,.011],[s*.066,.948+s*.007,.138,.002]])
      stem('loop',6,[[s*.098,.728,.122,.012,.009],[s*.098,.791,.122,.012,.009]])
      stem('strap',8,[[s*.164,1.075,-.159,.022,.013],[s*.135,1.128,-.065,.025,.014],
        [s*.13,1.141,.047,.024,.014],[s*.144,1.095,.102,.024,.014],
        [s*.156,1.037,.111,.023,.014],[s*.162,.913,.077,.021,.013],
        [s*.168,.836,.036,.02,.016],[s*.177,.825,-.129,.021,.018]])
      stem('slider',6,[[s*.154,1.013,.114,.029,.016],[s*.15,1.062,.113,.029,.016]])
    }
    // The pack uses the tamer's eleventh pivot, just below the shoulders.
    joint('cloak',[0,1.115,-.133])
    box('canvas',[[.686,.129,.085,0,-.204],[.704,.173,.106,0,-.201],
      [.767,.186,.11,0,-.199],[1.024,.168,.103,0,-.191],[1.091,.138,.078,0,-.19]])
    box('lid',[[.933,.119,.026,0,-.299],[.952,.151,.035,0,-.292],
      [1.052,.152,.042,0,-.278],[1.089,.135,.046,0,-.251]])
    box('pouch',[[.719,.106,.028,0,-.308],[.73,.132,.044,0,-.31],
      [.861,.131,.041,0,-.309],[.877,.112,.036,0,-.305]])
    box('flap',[[.804,.117,.014,0,-.351],[.815,.135,.022,0,-.344],
      [.867,.131,.023,0,-.341],[.883,.116,.022,0,-.329]])
    for(const s of [-1,1]){
      box('side',[[.734,.025,.051,s*.178,-.188],[.747,.043,.074,s*.178,-.188],
        [.875,.038,.073,s*.178,-.188],[.902,.03,.058,s*.178,-.188]])
      for(const [h,d] of [[.783,-.362],[.944,-.327]]){
        const x=s*.076
        stem('tab',6,[[x,h-.048,d+.018,.011,.006],[x,h-.03,d+.009,.018,.009],
          [x,h+.029,d-.005,.018,.009],[x,h+(h>.9?.123:.095),d+.008,.019,.009]])
      }
      stem('strap',12,[[s*.073,1.122,-.209,.077],[s*.109,1.122,-.209,.078]])
    }
    stem('bedroll',14,[[-.234,1.122,-.209,.065],[-.225,1.122,-.209,.08],[-.13,1.122,-.209,.07],
      [0,1.122,-.209,.074],[.13,1.122,-.209,.07],[.225,1.122,-.209,.08],[.234,1.122,-.209,.065]])

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.19,1.055,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.138,1.079,0,.064],[.18,1.058,0,.093],[.227,.985,0,.074],
        [.247,.935,0,.081],[.269,.894,0,.069]])
      joint('forearm'+side,[s*.275,.878,0],'arm'+side)
      arm('skin',[[.244,.933,0,.051],[.275,.878,0,.055],[.298,.839,.003,.05],
        [.352,.753,.019,.035],[.376,.707,.03,.041,.047],[.4,.661,.034,.03,.045]])
      arm('roll',[[.251,.933,0,.076],[.259,.919,0,.085],[.269,.901,0,.079],
        [.28,.882,0,.087],[.289,.866,0,.071]])
      arm('skin',[[.368,.717,.051,.022],[.354,.682,.078,.019],[.358,.64,.086,.011]],6)
      for(let j=0;j<4;j++){
        const z=.004+.022*j,y=.585+.008*abs(j-2)+.008*max(0,1-j)
        arm('skin',[[.389,.676,z,.023,.014],[.419,y+.022,z,.017,.013],[.421-.004*j,y,z,.009]],6)
      }

      joint('leg'+side,[s*.098,.643,0])
      const leg=(tag,rows,count=12)=>loft(tag,count,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
        ([x,y,z],a)=>[x,y+(tag==='cuff'?.01*s*sin(a)-.005*cos(a):0),z])
      // Flatten the inner thigh above the crotch so both halves meet along the fly.
      loft('shorts',16,[[.45,.098,.103,.114*s],[.49,.104,.108,.11*s],[.568,.102,.111,.105*s],
        [.61,.103,.12,.098*s],[.683,.097,.138,.093*s],[.753,.082,.114,.079*s]],
        ([x,y,z],a)=>{
          const inside=-s*sin(a),t=clamp((y-.568)/.042)
          const depth=inside>.9?2.59:inside>.7?1.37:inside>0?1.02:1
          return [x-s*(inside>.9?.004*t:0),y,z*(1+t*(depth-1))]
        })
      leg('cuff',[[.433,.097,.099,.114,0],[.439,.108,.111,.114,0],
        [.477,.106,.11,.113,0],[.485,.102,.103,.111,0]])
      // Turn the cargo pocket toward the front seam.
      loft('cargo',10,[[.5,.045,.014],[.514,.065,.023],[.622,.064,.022],[.644,.055,.015]],
        ([x,y,z])=>[s*(.188+.13*(.62-y)+.8*z)+.6*x,y-.13*s*x,.055+.6*z-s*.8*x])
      joint('shin'+side,[s*.116,.396,.008],'leg'+side)
      leg('skin',[[.24,.052,.052,.121,0],[.308,.061,.061,.118,0],[.372,.058,.064,.116,.004],
        [.396,.06,.067,.116,.007],[.46,.065,.07,.114,0]],10)
      leg('sock',[[.201,.058,.061,.12,0],[.252,.062,.063,.12,0],[.293,.067,.067,.119,0],[.302,.06,.062,.119,0]],10)
      // Rotate the toe out. Keep the tread flat in the bind pose.
      function boot(tag,rows){
        sweep(tag,12,rows,([y,w,d,z=0],a)=>{
          const u=w*(.74*round(sin(a))+.26*sin(a)),v=z+d*(.75*round(cos(a))+.25*cos(a))
          return [s*(.121+.19*v)+.982*u,y,.982*v-s*.19*u]
        })
      }
      boot('sole',[[0,.076,.143,.046],[.01,.085,.155,.046],[.035,.085,.155,.046],[.042,.081,.15,.046]])
      boot('boot',[[.035,.081,.15,.046],[.077,.08,.148,.046],[.103,.077,.135,.037],[.12,.074,.107,.016],
        [.147,.069,.082,0],[.192,.065,.07],[.23,.067,.072]])
      boot('welt',[[.172,.066,.073],[.182,.076,.081],[.229,.077,.08],[.24,.069,.074]])
      for(let i=0;i<3;i++){
        const y=.12+i*.032,depths=[[.146,.13,.088],[.088,.089,.07],[.072,.086,.07]][i]
        for(const k of [-1,1])stem('lace',4,[-1,0,1].map(t=>{
          const v=depths[t+1]
          return [s*(.121+.19*v)+k*t*.042,y+.017*t,.982*v-s*.19*k*t*.042,.0058]
        }))
      }
    }
    joint('head',[0,1.162,0])
    // Keep the eye sockets shallow so the upper lids read beneath the brim.
    const portrait=new Set()
    loft('face',28,[[1.178,.046,.068,0,.053],[1.196,.092,.111,0,.049],[1.228,.135,.146,0,.041],
      [1.265,.164,.169,0,.034],[1.31,.184,.181,0,.027],[1.339,.19,.184,0,.022],
      [1.367,.193,.187,0,.019],[1.401,.195,.189,0,.018],[1.449,.197,.191,0,.016],
      [1.512,.187,.181,0,.012],[1.576,.131,.15]],
      ([x,y,z])=>{
        const cheek=exp(-((abs(x)-.111)**2/.003+(y-1.306)**2/.0013))
        const eye=exp(-((abs(x)-.084)**2/.0013+(y-1.367)**2/.0012))
        const p=[x,y,z+clamp(z*9)*(.012*cheek+.009*eye)]
        if(z>.076)portrait.add(p)
        return p
      })
    oval('nose',[0,1.309,.207],[.03,.023,.026],10,4)
    oval('hair',[0,1.394,-.056],[.213,.213,.177],18,5)
    for(const s of [-1,1]){
      oval('ear',[s*.192,1.335,.024],[.042,.056,.039],10,4,([x,y,z])=>[x+s*.22*(y-1.348),y,z])
      stem('hair',5,[[s*.161,1.471,.035,.036],[s*.183,1.436,.031,.037],
        [s*.211,1.417,.01,.033],[s*.249,1.391,-.01,.004]])
      for(let i=0;i<5;i++){
        const a=1.513+i*.368,tip=1.223+.018*cos(7*a)+.011*s*sin(i)
        const lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.038,w]
        stem('hair',6,[lock(a,1.423,.153,.044),lock(a+.04,1.363,.178,.064),
          lock(a,i===0?1.354:1.275,.173,.055),lock(a-.12,i===0?1.311:tip,.187,.005)])
      }
    }
    // Separate tapered locks give the fringe its swept, asymmetric silhouette.
    for(const [x,u,y] of [[-.123,-.241,1.44],[-.048,-.19,1.439],[.048,-.04,1.429],
      [.098,.028,1.463],[.126,.219,1.411]]){
      loft('hair',7,[[y,.004,.005,u],[y+.024,.042,.027,.55*u+.45*x],
        [1.511,.06,.034,x],[1.554,.043,.023,.81*x]],
        ([v,h,d])=>{
          const t=clamp((h-1.488)*18)
          return [v,h-.68*v*v,.215-2.79*v*v+d-.066*t]
        })
    }
    for(const s of [-1,1])stem('hair',4,[[s*.155,1.465,.061,.042],[s*.175,1.431,.06,.054],[s*.176,1.314,.081,.004]])

    // The turned brim rises above the fringe and falls over the nape.
    const tilt=([x,y,z])=>[x,y+.303*z,z-.027]
    loft('brim',32,[[1.444,.217,.222],[1.426,.319,.34],[1.43,.333,.354],
      [1.443,.332,.354],[1.469,.224,.235]],([x,y,z])=>tilt([x,y+.071*z*z-.043*x*x-.085*max(0,z-.15),z]))
    loft('hat',28,[[1.448,.214,.225],[1.513,.212,.217],[1.605,.188,.187,0,-.021],
      [1.668,.161,.163,0,-.042],[1.692,.135,.144,0,-.052],[1.688,.101,.11,0,-.052],
      [1.668,.071,.076,0,-.052]],([x,y,z],a)=>{
        const pinch=exp(-((abs(a-PI)-2.34)**2/.072+(y-1.613)**2/.0015))
        return tilt([x-.022*sin(a)*pinch,y,z-.023*pinch])
      })
    loft('band',24,[[1.461,.214,.229],[1.473,.226,.238],[1.536,.218,.23],[1.541,.201,.209]],
      ([x,y,z],a)=>tilt([x,y+.004*cos(3*a+.4),z-.005]))
    loft('feather',8,[[1.547,.005,.004],[1.581,.026,.008],[1.595,.016,.008],
      [1.6,.032,.007],[1.624,.028,.007],[1.649,.014,.006],[1.66,.002,.002]],
      ([x,y,z])=>{
        const t=(y-1.547)/.113
        return [.191+.053*t+.52*x-.85*z,y+.55*x,.095-.119*t+.85*x+.52*z]
      })
    oval('brass',[.196,1.552,.096],[.018,.019,.018],6,3)

    const brass=[[192,134,67],[.054,.024,.004],1,.58,.32,.15]
    const stitch=[181,113,57],ink=[58,28,24]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.027),up=n[1]
      const dash=t=>sin(t*335)>.04
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([207,109,80],[252,182,131],(y-1.175)*8)
          const blush=exp(-((x-.118)**2/.0016+(y-1.304)**2/.00078))
          c=mix(c,[255,105,87],.67*blush)
          if(z>.093){
            const dx=x-.084,dy=y-1.367,u=dx/.045,v=(dy-.071*dx)/.036
            const r=hypot(u*(1+.13*v),v*(v<0?1.23:1))
            c=mix(c,[182,85,52],(1.39-r)*1.47)
            if(r<1.013){
              const q=(dx+.003)/.032,p=(dy-.001)/.034,iris=hypot(q,p)
              let eye=mix([248,230,199],[164,112,93],(v-.33)*1.1)
              if(iris<1){
                eye=mix([67,28,20],[197,118,46],.19-.71*p+.063*sin(17*atan2(q,p)))
                eye=mix(eye,ink,(iris-.79)*5.8)
                eye=mix(eye,[24,14,19],(.712-hypot(q,(p-.086)*.88))*11)
                if(hypot(Math.sign(X)*(dx+.003)+.011,dy-.015)<.0087||
                   hypot(Math.sign(X)*(dx+.003)-.011,dy+.01)<.0048)
                  return [[255,255,251],[.64,.62,.56],1,0,.19,0]
              }
              return [eye,undefined,1,0,.26,0]
            }
            if(v>-.15&&r<1.113+.19*v)c=[52,23,19]
            const brow=y-1.438+5.6*(dx-.002)**2
            if(abs(dx)<.05&&abs(brow)<.011*clamp((.053-abs(dx))/.017))c=ink
            const smile=y-1.253-3.37*x*x
            if(x<.068&&abs(smile)<.0042-.02*x||hypot(x-.066,smile)<.005)c=[124,50,30]
            else if(x<.051&&abs(smile+.009)<.005)c=mix(c,[255,197,137],.49)
            ao-=.22*exp(-(x*x/.00075+(y-1.292)**2/.00021))
          }
          ao-=.35*clamp((y-1.395)*11)+.12*clamp((x-.14)*18)
          return [c,undefined,ao,0,.63,.05]
        }
        case 'ear':return [mix([249,151,100],[186,67,39],1-hypot((x-.202)/.024,(y-1.34)/.044)),undefined,1,0,.64,.08]
        case 'nose':return [hypot(x-.014,y-1.298)<.004?[158,67,42]:[248,147,97],undefined,1,0,.56,.04]
        case 'skin':return [[238,157,110],undefined,1-.31*clamp((y-1.118)*14)-.28*clamp(1-abs(y-.88)*23)-.2*clamp(1-abs(y-.432)*25),0,.6,.1]
        case 'hair':{
          const strand=sin(44*a-23*y+3*w)
          const glint=exp(-((y-1.395-.024*cos(a*5)-.008*strand)**2/.001))
          c=mix([44,18,16],[151,75,40],.39+.17*up+.14*strand+.24*glint+.25*b)
          return [c,undefined,1-.36*clamp((y-1.404-.25*z)*14),0,.54,.28]
        }
        case 'hat':case 'brim':case 'band':{
          const h=y-.303*(z+.027),r=hypot(X,(z+.027)*.94)
          if(tag==='band'){
            const edge=abs(h-1.505-.004*cos(3*a+.4))
            c=mix([49,68,38],[123,151,80],.58+.23*up+.26*w-.44*clamp((edge-.022)*105))
          }else if(tag==='brim'){
            c=mix([135,84,43],[218,177,119],.66+.34*up)
            ao=1-.3*clamp((.271-r)*20)
            if(abs(r-.313)<.004&&dash(.32*a))c=[156,100,55]
          }else{
            const dent=exp(-((abs(a)-.82)**2/.092+(h-1.617)**2/.0016))
            c=mix([150,96,54],[222,183,126],.61+.26*up+.15*w-.44*dent)
            ao=1-.32*clamp((1.573-h)*30)
          }
          break
        }
        case 'brass':return brass
        case 'feather':{
          const t=(y-1.547)/.113,d=z-.095+.119*t
          c=abs(d)<.004?[255,215,136]:mix([102,52,32],[222,154,82],.62-.34*t+.22*sin(241*(y-.55*abs(d))))
          break
        }
        case 'shirt':case 'sleeve':case 'roll':case 'collar':{
          c=mix([70,97,58],[151,166,107],.5+.27*up+.24*w+.09*cos(70*x+34*y))
          if(tag==='shirt'){
            ao=1-.35*clamp((.819-y)*32)-.3*clamp((y-1.03)*11)-.34*clamp(1-abs(x-.154)*20)
            if(z>0){
              const u=abs(x-.097),h=y-.956
              if(y>1.067+.87*x)c=[207,127,79]
              else if(abs(x-.014)<.003)c=[72,84,48]
              if(u<.043&&h<.055&&h>-.049+4*u*u){
                const edge=min(.043-u,h+.049-4*u*u,.055-h)
                if(edge<.005||abs(h-.015-5*u*u)<.005||u<.004&&h<.016)c=[72,81,44]
                else if(h>.015)c=[157,167,102]
              }
              if(hypot(u,h-.033)<.009||y<1.034&&hypot(x,(y-.822+.038)%.076-.038)<.01)return brass
              ao-=.24*clamp(1-abs(x-.031)*17)*clamp((y-.929)*14)
            }
          }else if(tag==='roll'){
            const q=y-.56*(x-.269)
            c=mix(c,[184,183,122],.32)
            ao=1-.3*clamp(1-abs(q-.901)*114)
          }else if(tag==='sleeve')ao=1-.31*clamp((.963-y)*23)
          else c=mix(c,[200,205,136],.27)
          break
        }
        case 'tie':case 'knot':{
          const fold=tag==='knot'?X+.26*y:y>1.065?y-.57*x:x+.41*y
          c=mix([138,35,29],[209,74,44],.51+.25*up+.19*sin(fold*158))
          ao=tag==='knot'?1:1-.34*clamp(1-hypot(X,y-1.08)*16)
          break
        }
        case 'shorts':case 'cuff':case 'loop':case 'cargo':{
          const h=y-.09*(x-.114)+.046*z
          c=mix([132,96,60],[203,166,112],.57+.23*up+.13*sin(68*y+32*x+2*w)+.28*w)
          if(tag==='cargo'){
            const u=abs(.6*(x-.188-.13*(.62-y))-.8*(z-.055))
            if(y>.59+3*u*u)c=[203,158,98]
            if(abs(y-.59-3*u*u)<.006||abs(u-.052)<.004||abs(y-.51)<.004)c=[115,78,45]
            if(hypot(u,y-.612)<.009)return brass
          }else if(tag==='cuff'){
            c=mix(c,[212,179,122],.36)
            if(abs(h-.473)<.003&&dash(X+z))c=[153,108,68]
          }else if(tag!=='loop'){
            ao=1-.31*clamp((y-.692)*24)-.28*clamp((.516-h)*32)-.22*clamp((.052-x)*18)*clamp((.665-y)*19)
            if(z>0&&(abs(x-.023)<.003&&y>.631||abs(y-.731+.79*(x-.092)+4*(x-.092)**2)<.005&&x>.09&&y>.638))c=[125,85,49]
          }
          break
        }
        case 'sock':c=mix([173,129,84],[255,227,174],.62+.34*cos(19*atan2(x-.12,z)));ao=1-.41*clamp((.27-y)*32);break
        case 'sole':c=y>.027?[125,77,47]:y<.016&&cos(158*z+22*x)>.28?[32,19,16]:[66,42,32];break
        case 'boot':case 'welt':{
          const u=x-.121-.19*z,v=z+.19*(x-.121)
          c=mix([79,37,24],[169,94,53],.38+.27*up+.9*v+.12*sin(81*y))
          if(tag==='welt'||v>.05&&abs(u)<.048&&y>.106)c=[102,48,27]
          if(v>.05&&hypot(abs(u)-.042,(y-.103+.016)%.032-.016)<.008)return brass
          if(abs(v-.126+.91*u*u)<.004&&dash(x)||tag==='welt'&&abs(y-.221)<.003&&dash(x+z))c=stitch
          ao=1-.33*clamp(1-abs(y-.174)*36)-.25*clamp((.068-y)*39)
          break
        }
        case 'lace':c=[184,119,63];break
        case 'buckle':
          if(x>.029||abs(y-.76)>.02||X<.005&&abs(y-.76)<.004)return brass
          c=[85,37,24];break
        case 'belt':c=abs(y-.76)>.019?[70,33,20]:[112,56,32];break
        case 'strap':case 'slider':case 'tab':{
          const u=tag==='tab'?abs(x-.076):z<-.13?abs(x-.091):abs(x-.156+.102*(y-1.025))
          const h=abs(y-(tag==='slider'?1.037:y>.89?.963:.806))
          if(tag==='slider'&&(u>.018||h>.015)||tag==='tab'&&h<.021&&(h>.013||u>.011||u<.003))return brass
          c=mix([65,31,22],[160,86,45],.55+.28*up+.14*b)
          if(abs(u-.013)<.003&&dash(y+z))c=stitch
          break
        }
        case 'canvas':case 'pouch':case 'flap':case 'lid':case 'side':{
          const lid=tag==='lid'||tag==='flap'
          const edge=tag==='side'?min(.066-abs(z+.188),y-.741,abs(y-.836)):
            min((tag==='lid'?.147:tag==='canvas'?.172:.13)-x,
              y-({lid:.937,flap:.807,pouch:.724,canvas:.693}[tag]))
          c=mix([130,74,41],[226,165,91],.53+.29*up+.29*w+.11*b+(lid?.16:0))
          if(abs(edge)<.005)c=[108,58,32]
          if(abs(edge-.013)<.003&&dash(y+X+z))c=[223,158,90]
          ao=1-.24*clamp((y-1.006)*15)
          if(tag==='canvas'||tag==='pouch')ao-=.27*clamp((y-(tag==='canvas'?.908:.774))*25)
          if(tag==='side'){
            const u=abs(z+.188)
            if(hypot(y-.858,u)<.012||u<.019&&abs(y-.807)<.016&&(u>.011||abs(y-.807)>.009))return brass
            if(u<.015&&y<.838&&y>.771)c=[102,52,31]
          }
          break
        }
        case 'bedroll':{
          const v=y-1.122,d=z+.209
          c=mix([64,87,44],[174,184,92],.52+.29*up+.27*w+.1*g)
          ao=1-.33*clamp(1-abs(x-.091)*29)
          if(x>.231){
            const spiral=cos(248*hypot(v,d)-atan2(v,d))
            c=mix([53,67,33],[146,156,81],.5+.48*spiral)
          }
          break
        }
      }
      const leather=['boot','welt','belt','buckle','strap','tab','slider'].includes(tag)
      return [c,undefined,ao,0,leather ? .5 : .82,.49]
    }
    const mesh=finish('Institute Trail Scout',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Keep the eyes, eyebrows and smile together on a high resolution UV island.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const [a,b,c]=face.map(i=>mesh.points[i])
      if(!face.every(i=>portrait.has(mesh.points[i]))){
        normals.push(V.norm(V.cross(V.sub(b,a),V.sub(c,a))))
        return face
      }
      normals.push([0,0,1])
      return face.map(i=>{
        if(!detail.has(i))detail.set(i,atlasPoints.push(V.mul(mesh.points[i],3.6))-1)
        return detail.get(i)
      })
    })
    mesh.uvs=unwrap(atlasPoints,charts,normals,{size:1024,margin:.007}).uvs
    mesh.bakeUVs=true
    S.bake()
    for(const name in parts)parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const phase=t*2*PI/3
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
  return {id:'trail_scout',name:'Institute Trail Scout',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
