const meadow=require('./meadow')
module.exports=kit=>{
  const {KIT:K}=kit
  const {sin,cos,abs,hypot,max,min,PI,exp,atan2}=Math
  function build(seed,options) {
    const {B,S,V,sweep,loft,oval,stem,finish,bind,mix,clamp}=meadow(kit,seed)
    const scale=.926
    const tags=K.deform.tags(S),parts={}
    function joint(name,pivot,parent='body') {
      pivot=V.mul(pivot,scale)
      bind(name)
      parts[name]={pivot,parent:name==='body'?undefined:parent,slices:1}
      S.ball(pivot,.06,[1,2,3],{tag:name,res:.029})
    }
    const bell=t=>exp(-t*t)
    const button=(x,y,z,r=.018)=>oval('brass',[x,y,z],[r,r,r*.79],8,4)
    function buckle(x,y,z,w,h,r){
      const point=(u,v)=>[x+u,y+v,z,r]
      for(const s of [-1,1]){
        stem('brass',4,[point(-w-r*.6,s*h),point(w+r*.6,s*h)])
        stem('brass',4,[point(s*w,-h),point(s*w,h)])
      }
      stem('brass',4,[point(-w,0),point(.004,0)])
    }

    joint('body',[0,.82,0])
    oval('skin',[0,1.297,0],[.078,.103,.077],7,3)
    loft('trousers',8,[[.671,.04,.064],[.732,.167,.114],[.823,.157,.113]])
    loft('vest',14,[[.717,.162,.14],[.811,.184,.144],[.9,.156,.125]],
      ([x,y,z],a,i)=>[x,y+(i===0?.076*bell(x/.039):0),z])
    loft('coat',16,[[.842,.178,.137],[.926,.163,.131],[1.046,.188,.158],[1.126,.207,.153],
      [1.206,.192,.119],[1.25,.092,.092]])
    loft('belt',14,[[.849,.173,.141],[.856,.187,.156],[.917,.177,.149],[.925,.164,.13]],
      ([x,y,z],a)=>[x,y-.009*cos(a)-.006*sin(a),z])
    buckle(0,.879,.163,.045,.039,.01)
    joint('cloak',[0,.877,-.05])
    const opening=y=>.098+.205*(.853-y)
    const hem=(x,z)=>.434+.091*(x/.324)**2+.026*clamp(.5-4*z)
    for(const s of [-1,1]){
      // Shape both edges of the coat from the waist down to the open vent.
      const arc=Array.from({length:13},(_,i)=>i/12)
      if(s<0)arc.reverse()
      bind('cloak')
      sweep('tails',8,arc,(t,a,i,j)=>{
        const [y,w,d,gap]=[[.874,.176,.144,0],[.74,.228,.177,0],[.51,.316,.224,.046],[.434,.33,.232,.065]][j<4?j:7-j]
        const start=Math.asin(opening(y)/w),angle=start+t*(PI-gap/w-start)
        const fold=.009*cos(angle*9)*clamp((.87-y)*3)-(j>=4?.019:0)
        const x=(w+fold)*sin(angle),z=(d+fold)*cos(angle)-.018*clamp((.86-y)*3)
        return [s*x,y+(hem(x,z)-.434)*clamp((.843-y)*2.5),z]
      })
      bind('body')
      const mirror=rows=>rows.map(([x,...row])=>[x*s,...row])
      for(const [y,z] of [[.948,.102],[1.005,.117],[1.062,.127]])button(s*.114,y,z,.017)

      // The inner roll meets a pointed notch under the standing collar.
      const edge=[[0,1.015,.154],[.076,1.081,.173],[.177,1.133,.119],[.124,1.186,.147],[.104,1.251,.112]]
      const inner=[[-.007,1.015,.144],[.018,1.081,.189],[.051,1.133,.192],[.077,1.186,.172],[.085,1.251,.131]]
      sweep('lapel',8,edge,([x,y,z],a,i)=>{
        const [u,,v]=inner[i],t=.5+.5*s*sin(a)
        return [s*(u+t*(x-u)),y,v+t*(z-v)+.019*cos(a)+.024*min(0,cos(a))]
      })
      stem('brass',5,mirror(edge.map(([x,y,z])=>[x,y,z+.003,.007])))
      const rim=[[.16,1.17,.144],[.14,1.233,.151],[.122,1.271,.139],
        [.103,1.279,.118],[.089,1.255,.152],[.075,1.192,.174]]
      stem('collar',8,mirror([[.158,1.172,.134,.008],[.121,1.221,.114,.042],
        [.111,1.244,.082,.044],[.113,1.262,-.016,.042],[.086,1.251,-.089,.043],[0,1.249,-.119,.042]]))
      stem('brass',5,mirror(rim.map(p=>[...p,.007])))
    }
    // Layered folds dip beneath the chin and wrap around the nape.
    loft('silk',12,[[1.038,.016,.014,0,.17],[1.126,.062,.03,0,.168],[1.22,.09,.022,0,.123]])
    for(let i=0;i<3;i++){
      const y=1.169+.042*i,r=.113-.006*i,d=.206-.016*i
      loft('silk',20,[[y,r*.83,d-.021],[y+.014,r,d],[y+.041,r,d-.005],[y+.059,r*.85,d-.019]],
        ([x,h,z],a)=>[x,h-(.074-.012*i)*max(0,cos(a))**3+.12*x*(i===1?-1:1),z*(z<0?.47:1)+.004*cos(9*a)])
    }

    // A tapered lantern cage with a hanging loop and a lit glass insert.
    const pin=([x,y,z])=>[.11+.89*x+.44*z,1.134+y,.18-.44*x+.89*z]
    const rail=rows=>stem('brass',5,rows.map(([x,y,z,r])=>[...pin([x,y,z]),r]))
    loft('light',6,[[-.014,.017,.009],[.012,.013,.009]],pin)
    loft('brass',8,[[-.024,.019,.011],[-.02,.024,.014],[-.014,.018,.011]],pin)
    loft('brass',8,[[.011,.02,.012],[.016,.02,.013],[.024,.009,.008]],pin)
    for(const s of [-1,1])rail([[s*.017,-.017,.007,.004],[s*.014,.014,.007,.004]])
    rail([[-.007,.021,0,.003],[-.008,.03,0,.003],[0,.035,0,.003],[.008,.03,0,.003],[.007,.021,0,.003]])
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.196,1.184,0])
      const arm=(tag,rows,count)=>stem(tag,count,rows.map(([x,y,z,...r])=>{
        // Turn the palms inward, with the thumb clear of the index finger.
        const turn=tag==='skin'?-.51*clamp((.85-y)*10):0
        const u=x-.45-.48*(.74-y),v=z-.065
        return [s*(x+u*(cos(turn)-1)+v*sin(turn)),y,z+v*(cos(turn)-1)-u*sin(turn),...r]
      }))
      loft('epaulet',12,[[1.207,.084,.077],[1.225,.09,.086],[1.236,.079,.073]],
        ([x,y,z])=>[s*.2+x,y-.23*s*x,z])
      oval('brass',[s*.225,1.235,.025],[.018,.012,.018],8,4)
      joint('forearm'+side,[s*.304,1.001,.004],'arm'+side)
      arm('sleeve',[[.177,1.207,0,.061],[.21,1.177,0,.083],[.243,1.105,0,.077],
        [.279,1.037,0,.071],[.301,1.006,.003,.078],[.32,.987,.007,.074],[.364,.918,.015,.068],
        [.39,.858,.026,.053]],10)
      arm('turnback',[[.332,.957,.011,.077],[.34,.946,.013,.099],[.35,.927,.016,.097],
        [.39,.85,.026,.077],[.398,.839,.027,.073]],12)
      button(s*.385,.92,.106,.016)
      arm('skin',[[.38,.869,.023,.048,.048],[.416,.804,.034,.041,.044],
        [.438,.765,.052,.034,.055],[.455,.725,.065,.025,.05]],10)
      arm('skin',[[.429,.784,.069,.024],[.416,.752,.103,.021],[.405,.718,.118,.015],[.41,.706,.118,.008]],8)
      for(let j=0;j<4;j++){
        const z=.019+.028*j,y=.644+.008*(j-1.7)**2
        arm('skin',[[.443,.761,.054+.79*(z-.061),.015,.013],[.466,.707,z+.011,.017,.014],
          [.491,y+.024,z+.021,.015,.013],[.495,y+.008,z+.025,.012,.012],[.493,y,z+.027,.007,.007]],7)
      }

      joint('leg'+side,[s*.104,.71,0])
      joint('shin'+side,[s*.127,.436,.009],'leg'+side)
      function leg(tag,rows,count=14){
        loft(tag,count,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
          ([x,y,z],a,i)=>[x+s*.245*max(0,z)*clamp((.51-y)*8),y+(tag==='cuff'&&i<2?.06*bell((abs(x)-.136)/.021)*max(0,cos(a)):
            tag==='trousers'?.011*sin(3*a+y*70):0),z])
      }
      leg('trousers',[[.337,.078,.087,.135,0],[.385,.084,.091,.134,0],[.407,.103,.106,.131,.003],
        [.444,.091,.096,.129,.009],[.529,.101,.101,.119,.006],[.648,.117,.121,.096,0],[.784,.117,.12,.082,0]])
      leg('sole',[[0,.077,.149,.139,.05],[.012,.085,.157,.139,.05],[.034,.085,.157,.139,.05]])
      leg('boot',[[.026,.082,.152,.139,.05],[.061,.083,.152,.139,.051],[.1,.077,.132,.139,.039],
        [.137,.069,.095,.139,.014],[.17,.061,.071,.138,0],[.197,.071,.077,.136,0],
        [.219,.065,.072,.136,0],[.328,.084,.093,.134,0]])
      leg('band',[[.103,.078,.135,.139,.029],[.149,.073,.094,.139,.009]])
      const strapPoint=(u,v)=>[s*(.218+.42*u-.32*v),.122+v,.111-.8*u-.78*v,.006]
      for(const t of [-1,1]){
        stem('brass',4,[strapPoint(-.026,.017*t),strapPoint(.026,.017*t)])
        stem('brass',4,[strapPoint(.024*t,-.017),strapPoint(.024*t,.017)])
      }
      leg('cuff',[[.258,.108,.114,.136,0],[.271,.108,.114,.136,0],
        [.363,.096,.102,.134,0],[.38,.1,.106,.134,0]],16)
    }

    joint('head',[0,1.309,0])
    bind('portrait')
    loft('face',44,[[1.303,.041,.078,0,.071],[1.315,.073,.116,0,.063],[1.335,.108,.149,0,.053],
      [1.348,.125,.16,0,.049],[1.367,.144,.176,0,.041],[1.395,.17,.19,0,.031],[1.414,.187,.196,0,.028],[1.437,.207,.201,0,.025],
      [1.467,.213,.207,0,.021],[1.488,.215,.209,0,.019],[1.51,.216,.21,0,.017],[1.53,.218,.211,0,.014],[1.548,.22,.211,0,.012],
      [1.601,.221,.208,0,.005],[1.688,.198,.172],[1.736,.123,.118]],
      ([x,y,z])=>[x,y,z+clamp(z*8)*(.019*bell((abs(x)-.119)/.074)*bell((y-1.432)/.045)
        +.018*bell((abs(x)-.094)/.055)*bell((y-1.495)/.041)
        +.013*bell(x/.035)*bell((y-1.447)/.043)+.009*bell(x/.056)*bell((y-1.366)/.024))])
    bind('head')
    loft('nose',16,[[1.414,.008,.009,0,.233],[1.421,.024,.018,0,.235],[1.431,.023,.022,0,.238],
      [1.442,.019,.018,0,.237],[1.458,.014,.012,0,.231],[1.48,.01,.01,0,.219]])
    for(const s of [-1,1]){
      oval('ear',[.216*s,1.447,.04],[.044,.062,.046],12,5,
        ([x,y,z])=>[x-.021*s*bell((y-1.445)/.032)*bell((z-.047)/.028),y,z+.4*(.216-s*x)])
      stem('brow',8,[[.039*s,1.553,.222,.006],[.051*s,1.559,.219,.013],[.082*s,1.572,.21,.012],
        [.107*s,1.577,.197,.011],[.128*s,1.577,.184,.009],[.146*s,1.573,.167,.008],[.164*s,1.556,.145,.002]])
    }

    // The hairline descends from the part to the temples and nape.
    loft('hair',30,[[1.326,.153,.15],[1.423,.223,.233],[1.531,.243,.244],[1.626,.237,.237],
      [1.715,.194,.21],[1.765,.135,.146],[1.79,.065,.074]],([x,y,z],a,i)=>{
      const lift=.355*max(0,cos(a))**1.7+.062*sin(a)**2
      return [x,y+lift*[1,.69,.41,.21,.08,0,0][i],z-.036+.013*max(0,cos(a))]
    })
    for(const s of [-1,1]){
      const wave=rows=>stem('curl',9,rows.map(([x,y,z,r])=>[x*s,y,z,r]))
      // Swept front locks break to either side of an off-centre part.
      wave([[.034*s,1.646,.208,.009],[.035*s+.019,1.665,.21,.022],
        [.061+.022*s,1.687,.201,.04],[.09+.02*s,1.692,.19,.047],[.112+.014*s,1.684,.181,.051],
        [.14+.009*s,1.665+.008*s,.176,.05],
        [.163,1.639+.015*s,.168,.048],[.19,1.59+.012*s,.146,.04],[.212,1.563,.095,.044],
        [.221,1.551,.028,.045],[.216,1.573,-.068,.041],[.165,1.65,-.18,.022]])
      wave([[.034*s,1.65,.2,.011],[.044+.03*s,1.713,.162,.048],[.076+.024*s,1.745,.096,.064],
        [.095,1.746,.018,.074],[.11,1.73,-.075,.062],[.126,1.728,-.17,.036]])
      wave([[.184,1.497,.076,.025],[.218,1.513,.046,.04],[.229,1.528,-.024,.045],
        [.221,1.553,-.108,.041],[.18,1.62,-.18,.045],[.123,1.671,-.216,.03]])
      wave([[.117,1.392,-.01,.033],[.188,1.417,-.051,.041],[.207,1.471,-.115,.042],
        [.178,1.539,-.186,.042],[.12,1.619,-.226,.046],[.077,1.679,-.213,.026]])
      wave([[.041,1.354,-.094,.03],[.099,1.368,-.156,.046],[.117,1.415,-.2,.047],
        [.105,1.493,-.249,.047],[.073,1.564,-.254,.049],[.042,1.65,-.222,.039]])
      wave([[.176,1.62,.142,.023],[.19,1.566,.136,.022],[.197,1.511,.113,.022],
        [.191,1.47,.121,.018],[.177,1.434,.152,.016],[.174,1.396,.166,.012],
        [.188,1.364,.159,.01],[.192,1.337,.148,.007],[.18,1.306,.139,.005],[.186,1.282,.149,.001]])
      wave([[.136,1.415,-.102,.023],[.158,1.378,-.068,.019],[.15,1.338,-.041,.012],
        [.162,1.312,-.024,.009],[.179,1.294,-.026,.006],[.185,1.27,-.043,.001]])
      wave([[.209,1.632,.12,.013],[.24,1.59,.098,.016],[.26,1.552,.078,.011],
        [.262,1.517,.078,.007],[.246,1.494,.091,.001]])

      // Three interlaced strands follow the swept hair into the bun.
      for(let k=0;k<3;k++){
        stem('plait',6,Array.from({length:24},(_,i)=>{
          const t=i/23,a=.86+1.76*t,p=2*PI*(k/3+1.44*t)
          const r=.211+.063*sin(PI*t)+.013*sin(2*p)-.027*t**4
          return [s*r*sin(a),1.683-.077*sin(PI*t)+.045*t*t+.021*sin(p),r*cos(a)-.019,.018*clamp(12*min(t,1-t)+.17)]
        }))
      }
      wave([[.125,1.624,-.226,.017],[.176,1.606,-.213,.015],[.2,1.574,-.209,.01],
        [.201,1.546,-.214,.008],[.189,1.523,-.23,.005],[.193,1.508,-.242,.001]])
    }
    // A plait winds around the base of the knot.
    for(let k=0;k<3;k++){
      stem('plait',6,Array.from({length:34},(_,i)=>{
        const a=2*PI*i/33,p=2*PI*k/3+2*a,r=.165+.014*sin(2*p)
        return [r*sin(a),1.695+.066*cos(a)+.024*sin(p),-.222+.89*r*cos(a),.019]
      }))
    }
    // Spiral ridges wind into the centre of the high knot.
    oval('bun',[0,1.725,-.222],[.171,.157,.155],30,13,([x,y,z],a,i)=>{
      const groove=1+.061*sin(9*a+5*i/12)
      return [x*groove,y,(z+.222)*groove-.222]
    })
    stem('curl',8,Array.from({length:32},(_,i)=>{
      const t=i/31,a=t*PI*2.56,r=.143-.12*t
      return [r*cos(a),1.728+r*sin(a),-.222-.143*Math.sqrt(1-(r/.16)**2),.043-.021*t]
    }))

    const ink=[49,22,22],gold=[220,168,89],cream=[240,217,174]
    function paint(tag,[X,y,z],n,w,b,g) {
      const x=abs(X),a=atan2(x,z),h=y+.009*w+.005*b
      const stroke=.12*w+.12*b+.047*g,up=n[1]
      const wool=mix([19,27,47],[66,91,131],.48+.3*up+stroke)
      const facing=mix([19,32,57],[75,105,140],.54+.32*up+stroke)
      const leather=mix([42,24,22],[107,61,40],.5+.34*up+stroke)
      const brass=mix([99,56,27],gold,.65+.51*up+.12*b)
      let c,ao=1
      switch(tag){
        case 'face': {
          const dx=x-.09,dy=y-1.495,u=dx/.055,v=(dy-.115*dx)/.038
          c=mix([198,113,70],[231,158,104],clamp((y-1.294)*8))
          c=mix(c,[226,99,69],.62*bell((x-.134)/.06)*bell((y-1.433)/.034))
          if(z>.087){
            const r=hypot(u,v*(v<0?1.25:1))
            c=mix(c,[161,68,42],.64*clamp((1.49-r)*2))
            const lash=u>.72&&u<1.33&&abs(v-.45-.69*(u-.91))<.43*(1.33-u)+.014
            if(lash||(r<1.17&&v>.06&&r>.918)||(r<1.065&&u>.82))c=[34,14,17]
            else if(r<1){
              const q=(dx+.004)/.033,l=(dy-.001)/.037,rim=hypot(q,l)
              c=mix([255,245,230],[201,154,126],clamp(v*1.28))
              if(rim<1.065){
                c=mix([66,25,17],[164,91,39],.21-.74*l+.075*sin(23*atan2(q,l)))
                c=mix(c,ink,(rim-.83)*5)
                c=mix(c,[28,13,17],(1-hypot(q/.68,(l-.055)/.72))*12)
                if(hypot(Math.sign(X)*q+.37,l-.38)<.22||hypot(Math.sign(X)*q-.39,l+.34)<.144)
                  return [[255,255,251],[.55,.51,.46],1,0,.18,0]
              }
              return [c,undefined,1,0,.26,0]
            }
            const arc=1-(x/.078)**2,lip=y-1.384-1.6*x*x-.03*X
            if(arc>0){
              c=mix(c,[192,70,48],clamp((.022*arc-abs(lip+.011))*184))
              if(lip<.004&&lip>-.003-.025*arc)c=[97,27,24]
              if(lip<.001&&lip>-.012*arc&&arc>.26)c=[253,226,201]
              if(lip<-.021&&lip>-.028*arc&&arc>.75)c=[225,93,76]
            }
            if(hypot(x-.077,lip)<.006)c=[133,45,31]
          }
          ao=1-.36*clamp((y-1.525)*9)-.2*clamp((x-.139)*14)-.17*bell((y-1.411)/.012)*bell(x/.03)
          return [c,undefined,ao,0,.64,.12]
        }
        case 'brow':return [ink,undefined,1,0,.68,.1]
        case 'nose':
          c=mix([226,149,99],[202,110,74],clamp((1.443-y)*28))
          c=mix(c,[133,53,35],.87*bell((x-.015)/.006)*bell((y-1.42)/.004))
          return [c,undefined,1,0,.56,.12]
        case 'ear':case 'skin':
          c=tag==='ear'?mix([228,142,97],[143,57,33],bell((x-.218)/.018)*bell((y-1.447)/.033)):
            mix([244,171,116],[205,119,73],clamp((.8-y)*6))
          return [c,undefined,1-.23*clamp((y-.785)*17),0,.63,.12]
        case 'hair':case 'curl':case 'bun':case 'plait':{
          const plait=tag==='plait'
          const strand=tag==='bun'?37*atan2(X,z+.222)+43*y:
            tag==='hair'?22*a+35*y:atan2(n[0],n[2])*6+17*y+.7*w
          const sheen=bell((y-1.66+.047*cos(a*5)+.007*sin(strand))/.035)
          const light=.29+.18*up+.13*sin(strand)+.055*cos(2*strand)+.24*sheen+.08*b+(plait?.24:0)
          return [mix([33,19,20],[106,68,50],light),undefined,tag==='hair'?.89:1,0,.48,.19]
        }
        case 'light':return [[255,231,138],[.96,.61,.18],1,.06,.21,0]
        case 'brass':return [brass,[.055,.024,.006],1,.55,.29,.18]
        case 'epaulet':c=y+.23*(x-.2)<1.225?gold:wool;break
        case 'silk':
          c=mix([146,103,65],cream,.74+.43*up+.072*cos(242*x+43*y))
          ao=.86-.15*bell((y-1.22)/.019)-.22*clamp((x-.05)*23)
          break
        case 'lapel':case 'collar':case 'turnback':
          c=facing
          if(tag==='turnback'){
            const edge=y-.951-.49*(x-.336)
            if(edge>-.017||edge<-.123)c=brass
          }
          break
        case 'coat':
          c=wool
          ao=1-.37*bell((y-.91)/.045)-.31*bell((X-.074)/.008)*clamp(z*10)
          break
        case 'tails': {
          const edge=z>0?x-opening(y):x-.289*max(0,.72-y)
          const base=y-hem(x,z)
          c=z>0&&edge<.055?facing:wool
          if(base<.021||edge<.015&&(z>0||y<.708))c=gold
          ao=1-.38*clamp((y-.79)*16)-.15*bell((edge-.026)/.013)-.16*bell((edge-.082)/.011)
          break
        }
        case 'vest':c=x<.013?[25,32,54]:wool;ao=1-.35*clamp((y-.798)*16);break
        case 'sleeve':c=wool;ao=1-.41*clamp((y-1.105)*16)-.22*bell((y-.974)/.027);break
        case 'trousers':c=mix([23,26,39],[62,74,91],.46+.3*up+stroke);ao=1-.35*clamp((y-.578)*6);break
        case 'sole':c=y>.027?[96,54,34]:[43,25,22];break
        case 'boot':
          c=mix(leather,[115,68,45],.26+.16*sin(69*h))
          ao=1-.55*clamp((y-.205)*14)-.22*bell((y-.043)/.005)
          break
        case 'cuff':{
          const edge=y-.258-.06*bell((x-.136)/.021)*max(0,z/.114)
          c=edge<.013||y>.361?[65,34,25]:mix(leather,[131,79,55],.27)
          ao=1-.27*clamp((y-.352)*42)-.26*bell((edge-.02)/.004)
          break
        }
        case 'belt':
          c=abs(y-.887+.009*cos(a)+.006*sin(a))>.026?[55,29,23]:leather
          if(z>0&&hypot(x-.083,y-.879)<.008)c=ink
          break
        case 'band':c=y<.108||y>.144?[57,30,21]:leather;break
      }
      const hide=['belt','band','cuff','boot','sole'].includes(tag)
      return [c,undefined,ao,0,hide?.46:.84,.32]
    }
    const mesh=finish('Harbor Officer',options,paint)
    if(!options){
      const clay=mesh.meshes[0]
      K.sceneMeshes.pose(clay,K.sceneMeshes.geometry(clay).positions.map(v=>v*scale))
      return mesh
    }
    const paintAt=mesh.sampleSurface
    mesh.points=mesh.points.map(p=>V.mul(p,scale))
    mesh.sampleSurface=(p,n,f)=>paintAt(V.mul(p,1/scale),n,f)
    // Give the face extra texels for the lashes and paired catchlights.
    const {unwrap}=require('@shapeshift-labs/ink-studio/cli/glb-uv')
    const layout=mesh.points.map((p,i)=>{
      if(mesh.partTags[i]==='portrait')return V.mul(p,2.85)
      if(mesh.partTags[i]==='cloak')return V.mul(p,1.28)
      return p
    })
    const normals=mesh.faces.map(([a,b,c])=>V.norm(V.cross(V.sub(layout[b],layout[a]),V.sub(layout[c],layout[a]))))
    mesh.uvs=unwrap(layout,mesh.faces,normals,{size:2048,margin:.004}).uvs
    mesh.bakeUVs=true
    mesh.partTags=mesh.partTags.map(name=>name==='portrait'?'head':name)
    S.bake()
    for(const name in parts)parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const phase=t*2*PI/3
      pup.pose.head={rot:[1.4*sin(phase),3.5*sin(phase),.6*sin(phase)]}
      pup.pose.cloak={rot:[1.2*sin(phase),0,.8*sin(phase)]}
      for(const side of ['L','R']){
        pup.pose['arm'+side]={rot:[.8*sin(phase),0,(side==='L'?1:-1)*.9*sin(phase)]}
        pup.pose['forearm'+side]={rot:[-.8*sin(phase),0,0]}
      }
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
    // Blend along each limb, so a nearby hand cannot influence the coat.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      cloak:[0,.24]
    }
    function influence(name,[x,y]){
      if(name==='head')return 1
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind.endsWith('arm') ? .866*(py-y)+.5*(abs(x)-abs(px)):py-y
      const t=clamp((distance/scale-start)/(end-start))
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
  return {id:'coastal_officer_f',name:'Harbor Officer',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
