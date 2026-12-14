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
    const button=(x,y,z,r=.018)=>oval('brass',[x,y,z],[r,r,r*.79],8,4)
    function buckle(x,y,z,w,h,r,angle=0,tilt=0){
      const point=(u,v)=>[x+u*cos(angle)-v*sin(angle),y+u*sin(angle)+v*cos(angle),z+tilt*v,r]
      for(const s of [-1,1]){
        stem('brass',3,[point(-w-r*.6,s*h),point(w+r*.6,s*h)])
        stem('brass',3,[point(s*w,-h),point(s*w,h)])
      }
      stem('brass',3,[point(-w,0),point(.004,0)])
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
      for(const [x,y,z] of [[.159,.794,.105],[.179,.709,.119],[.201,.623,.13]])button(s*x,y,z,.019)
      loft('pocket',6,[[.748,.047,.014],[.762,.06,.019],[.805,.057,.014]],
        ([x,y,z])=>[s*(.205-.4*(y-.77)+.87*z)+.5*x,y+.16*x*s,.067+.5*z-.87*x*s])
      bind('body')
      const mirror=rows=>rows.map(([x,...row])=>[x*s,...row])
      for(const [x,y,z] of [[.111,.967,.113],[.124,1.043,.124]])button(s*x,y,z,.019)
      const lapel=[[.955,.009,.011,.025,.147],[1.089,.046,.022,.071,.166],
        [1.168,.066,.024,.106,.139],[1.219,.038,.024,.094,.121],[1.265,.018,.016,.087,.091]]
      loft('lapel',6,lapel,([x,y,z],a,i)=>{
        const u=x+(s-1)*lapel[i][3]
        return [u,y,z-.53*(abs(u)-.088)-.025*clamp((1.08-y)*8)]
      })
      stem('brass',4,mirror([[.026,.965,.174,.007],[.165,1.168,.122,.008],[.118,1.207,.14,.007]]))
      stem('collar',5,mirror([[.156,1.204,.123,.008],[.124,1.255,.107,.041],
        [.106,1.267,.034,.045],[.106,1.263,-.06,.04],[0,1.247,-.112,.037]]))
      stem('brass',4,mirror([[.153,1.205,.133,.006],[.12,1.274,.14,.007],[.077,1.226,.15,.006]]))
    }
    // The silk falls in two scalloped tiers under the knot.
    for(const [y,r,z] of [[1.09,.052,.188],[1.148,.073,.204]]){
      loft('silk',20,[[y,r,.024],[y+.013,r*.98,.031],[y+.041,r*.76,.032],[1.241,.029,.018]],
        ([x,h,d],a,i)=>[x,h+.013*cos(5*a)+.38*abs(x),z+d+.014*cos(5*a)-i*.006])
    }
    oval('silk',[0,1.249,.149],[.08,.041,.036],8,3)
    oval('knot',[0,1.244,.187],[.031,.033,.022],7,3)
    stem('strap',6,[[-.13,1.244,.083,.03,.013],[-.116,1.185,.16,.031,.016],
      [-.067,1.104,.197,.032,.015],[.014,1.011,.193,.032,.015],[.094,.917,.143,.03,.014],
      [.188,.803,.099,.03,.015],[.235,.749,.052,.03,.013]])
    stem('strap',6,[[-.14,1.22,.095,.028,.013],[-.143,1.24,.002,.03,.013],
      [-.132,1.2,-.113,.03,.013],[-.017,1.042,-.163,.031,.014],[.056,.972,-.136,.032,.014],[.101,.915,-.127,.032,.014],
      [.156,.849,-.086,.029,.014],[.199,.79,.024,.027,.014]])
    buckle(-.039,1.07,.218,.034,.035,.007,.68)
    button(-.092,1.146,.197,.012)
    // Brass draw tube, leather case and glass eyepiece.
    const tube=(tag,rows)=>stem(tag,11,rows.map(([t,r])=>[.191+.49*t,.916-.84*t,.108-.185*t,r]))
    tube('brass',[[0,.038],[.018,.042],[.024,.034],[.111,.036],[.114,.048],[.134,.05]])
    tube('glass',[[-.004,.025],[.002,.027]])
    tube('case',[[.124,.048],[.142,.054],[.305,.055],[.335,.048]])
    tube('brass',[[.305,.056],[.33,.057],[.341,.051]])
    tube('belt',[[.195,.056],[.226,.057]])
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.196,1.184,0])
      const arm=(tag,rows,count)=>stem(tag,count,rows.map(([x,y,z,...r])=>{
        // Turn the palms inward, with the thumb clear of the index finger.
        const turn=tag==='skin'?-.51*clamp((.85-y)*10):0
        const u=x-.45-.48*(.74-y),v=z-.065
        return [s*(x+u*(cos(turn)-1)+v*sin(turn)),y,z+v*(cos(turn)-1)-u*sin(turn),...r]
      }))
      loft('fringe',26,[[1.15,.083,.095,.203],[1.219,.069,.081,.193]],
        ([x,y,z],a)=>[s*.2+x-.2,y-.23*s*(x-.2)-.005*cos(13*a),z+.006*cos(13*a)])
      oval('epaulet',[s*.194,1.227,0],[.084,.025,.097],12,4,
        ([x,y,z])=>[x,y-.23*(abs(x)-.194),z])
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
      buckle(.172*s,.124,.137,.03,.017,.006,0,-1.38)
      leg('cuff',[[.258,.108,.114,.136,0],[.271,.108,.114,.136,0],
        [.363,.096,.102,.134,0],[.38,.1,.106,.134,0]],16)
    }

    joint('head',[0,1.309,0])
    bind('portrait')
    loft('face',44,[[1.303,.041,.078,0,.071],[1.315,.092,.116,0,.063],[1.335,.132,.149,0,.053],
      [1.348,.147,.16,0,.049],[1.367,.165,.176,0,.041],[1.395,.192,.19,0,.031],[1.414,.2,.196,0,.028],[1.437,.207,.201,0,.025],
      [1.467,.213,.207,0,.021],[1.488,.215,.209,0,.019],[1.51,.216,.21,0,.017],[1.53,.218,.211,0,.014],[1.548,.22,.211,0,.012],
      [1.601,.221,.208,0,.005],[1.688,.198,.172],[1.736,.123,.118]],
      ([x,y,z])=>[x,y,z+clamp(z*8)*(.019*bell((abs(x)-.119)/.074)*bell((y-1.432)/.045)
        +.018*bell((abs(x)-.094)/.055)*bell((y-1.495)/.041)
        +.013*bell(x/.035)*bell((y-1.447)/.043)+.009*bell(x/.056)*bell((y-1.366)/.024))])
    bind('head')
    oval('nose',[0,1.43,.232],[.029,.022,.026],16,6)
    for(const s of [-1,1]){
      oval('ear',[.216*s,1.447,.04],[.044,.062,.046],12,5,
        ([x,y,z])=>[x-.021*s*bell((y-1.445)/.032)*bell((z-.047)/.028),y,z+.4*(.216-s*x)])
      stem('brow',8,[[.039*s,1.56,.221,.006],[.051*s,1.564,.219,.013],[.082*s,1.575,.21,.014],
        [.107*s,1.581,.197,.013],[.128*s,1.581,.184,.011],[.146*s,1.573,.167,.008],[.164*s,1.556,.145,.002]])
    }

    // Subdivide the curl paths and their radii together for rounded bends and tapered ends.
    function lock(rows){
      const path=[rows[0]]
      for(let i=1;i<rows.length;i++){
        path.push(mix(rows[i-1],rows[i],.5))
        const next=rows[i+1]
        path.push(next?mix(rows[i],mix(rows[i-1],next,.5),.25):rows[i])
      }
      stem('curl',8,path)
    }
    loft('hair',15,[[1.14,.126,.07,0,-.174],[1.245,.245,.146,0,-.133],
      [1.441,.237,.203,0,-.082],[1.595,.226,.192,0,-.054],[1.71,.202,.154,0,-.05]])
    for(let i=-4;i<=4;i++){
      const a=i*.383
      lock([[1.61,.17,.078],[1.476,.238,.072],[1.376,.219,.068],[1.292,.266,.07],
        [1.212,.283,.064],[1.152,.257,.057],[1.099,.227,.044],[1.034,.262,.023],
        [1.047,.312,.002]].map(([y,r,w],j)=>{
        const twist=.18*sin(j*1.69+.81*i)+.07*sin(i*3+j)
        return [r*sin(a+twist),y+clamp((1.46-y)*3)*(.109*abs(sin(a))+.036*sin(i*4.35)),
          -.05-r*.81*cos(a+twist)-.035*clamp((1.35-y)*6),w]
      }))
    }
    for(const s of [-1,1]){
      const wave=rows=>lock(rows.map(([x,...r])=>[s*x,...r]))
      wave([[.195,1.566,.023,.056],[.244,1.49,.004,.049],[.226,1.416,.02,.043],
        [.249,1.372,.031,.032],[.284,1.364,.05,.022],[.305,1.378,.049,.013],[.31,1.405,.036,.002]])
      wave([[.213,1.439,-.04,.055],[.214,1.366,-.009,.055],[.247,1.328,.021,.055],
        [.295,1.29,.025,.046],[.3,1.243,.057,.039],[.273,1.201,.061,.026],
        [.294,1.184,.065,.016],[.326,1.212,.072,.002]])
      wave([[.171,1.576,.118,.043],[.206,1.512,.112,.036],[.201,1.457,.132,.028],
        [.177,1.415,.145,.023],[.174,1.385,.147,.02],[.204,1.349,.136,.017],
        [.201,1.315,.122,.013],[.18,1.29,.121,.002]])
      wave([[.027*s+.006,1.666,.166,.039],[.079,1.645+.01*s,.184,.036],[.138,1.618+.009*s,.171,.03],
        [.19,1.576,.133,.03],[.223,1.546,.096,.029],[.257,1.482,.082,.003]])
    }

    // The front notch and two high corners roll out into a low side brim.
    loft('crown',22,[[1.623,.216,.19],[1.682,.239,.234],[1.769,.214,.211],
      [1.824,.149,.151],[1.847,.083,.09],[1.852,.032,.037]])
    const rim=[[0,1.735,.337],[.027,1.742,.334],[.052,1.762,.324],[.066,1.789,.314],[.07,1.841,.304],
      [.082,1.886,.294],[.139,1.861,.277],[.209,1.809,.244],[.273,1.72,.211],
      [.335,1.694,.162],[.367,1.666,.1],[.38,1.639,.027],[.375,1.622,-.065],
      [.36,1.621,-.167],[.341,1.64,-.241],[.313,1.661,-.29],[.235,1.696,-.299],
      [.158,1.721,-.307],[.079,1.74,-.313],[0,1.745,-.315]]
    const brim=rim.concat(rim.slice(1,-1).reverse().map(([x,y,z])=>[-x,y,z]))
    const band=[[0,0],[.77,.22],[1,.87],[1.013,1],[.925,.99],[.81,.72],[0,.12]]
    sweep('brim',brim.length,band,([f,h],a,i,j)=>{
      const [x,y,z]=brim[j],r=hypot(x,z)
      const low=1.547+.095*max(0,z/r)**1.75-.035*max(0,-z/r)
      const k=(.21+.024*max(0,z/r))/r*(1-f)+f
      return [x*k,low+(y-low)*h,z*k+.19*min(0,z)*f]
    })
    stem('brass',6,brim.concat([brim[0]]).map(([x,y,z])=>[x,y,z+.19*min(0,z),.013]))
    // Turn the vane across the corner of the hat so its full curve reads in profile.
    const feather=Array.from({length:21},(_,i)=>{
      const t=i/20,reach=.072*t+.152*t*t
      return [.191+.8*reach,1.711+.321*t-.156*t*t,.28-.6*reach]
    })
    sweep('plume',10,feather,([x,y,z],a,i)=>{
      const t=i/20,angle=atan2(.345-.378*t,.072+.304*t)
      const width=.002+.053*sin(PI*t)**.88
      const u=width*cos(a)*([8,13,17].includes(i)&&cos(a)>0?.54:1),v=.32*width*sin(a)
      return [x+.8*u*sin(angle)-.6*v,y-u*cos(angle),z-.6*u*sin(angle)-.8*v]
    })
    stem('shaft',4,feather.filter((_,i)=>i%2===0).map(([x,y,z],i)=>{
      const lift=.001+.017*sin(PI*i/10)**.88
      return [x+.6*lift,y,z+.8*lift,.005-.0004*i]
    }))
    oval('brass',[.191,1.707,.257],[.036,.041,.034],14,6)
    oval('glass',[.194,1.707,.283],[.022,.027,.015],14,6)

    const ink=[49,22,22],gold=[187,139,78],cream=[244,217,171]
    function paint(tag,[X,y,z],n,w,b,g) {
      const x=abs(X),a=atan2(x,z),h=y+.009*w+.005*b
      const stroke=.12*w+.12*b+.047*g,up=n[1]
      const wool=mix([19,27,47],[66,91,131],.48+.3*up+stroke)
      const teal=mix([18,55,64],[53,128,132],.53+.32*up+stroke)
      const leather=mix([42,24,22],[107,61,40],.5+.34*up+stroke)
      const brass=mix([99,56,27],gold,.65+.51*up+.12*b)
      let c,ao=1
      switch(tag){
        case 'face': {
          const dx=x-.098,dy=y-1.495,u=dx/.054,v=(dy-.09*dx)/.042
          c=mix([182,87,54],[226,137,88],clamp((y-1.294)*8))
          c=mix(c,[230,93,64],.72*bell((x-.134)/.06)*bell((y-1.433)/.034))
          if(z>.087){
            const r=hypot(u,v*(v<0?1.25:1))
            c=mix(c,[161,68,42],.64*clamp((1.49-r)*2))
            const lash=u>.72&&u<1.33&&abs(v-.45-.69*(u-.91))<.43*(1.33-u)+.014
            if(lash||(r<1.17&&v>.06&&r>.918)||(r<1.065&&u>.82))c=[34,14,17]
            else if(r<1){
              const q=(dx+.006)/.034,l=(dy-.001)/.038,rim=hypot(q,l)
              c=mix([255,245,230],[201,154,126],clamp(v*1.28))
              if(rim<1.065){
                c=mix([66,25,17],[190,104,40],.21-.74*l+.075*sin(23*atan2(q,l)))
                c=mix(c,ink,(rim-.83)*5)
                c=mix(c,[28,13,17],(1-hypot(q/.68,(l-.055)/.75))*12)
                if(hypot(Math.sign(X)*q+.37,l-.38)<.22||hypot(Math.sign(X)*q-.39,l+.34)<.144)
                  return [[255,255,251],[.55,.51,.46],1,0,.18,0]
              }
              return [c,undefined,1,0,.26,0]
            }
            const arc=1-(x/.071)**2,lip=y-1.387-2.78*x*x-.018*X
            if(arc>0){
              c=mix(c,[192,70,48],clamp((.022*arc-abs(lip+.011))*184))
              if(lip<.004&&lip>-.005-.021*arc)c=[97,27,24]
              if(lip<.001&&lip>-.01*arc&&arc>.26)c=[253,226,201]
              if(lip<-.019&&lip>-.026*arc&&arc>.75)c=[225,93,76]
            }
            if(hypot(x-.07,lip)<.006)c=[133,45,31]
          }
          ao=1-.47*clamp((y-1.525)*9)-.2*clamp((x-.139)*14)-.17*bell((y-1.411)/.012)*bell(x/.03)
          return [c,undefined,ao,0,.64,.12]
        }
        case 'brow':return [ink,undefined,1,0,.68,.1]
        case 'nose':
          c=mix([237,150,96],[215,97,61],clamp((1.443-y)*28))
          c=mix(c,[133,53,35],.87*bell((x-.015)/.006)*bell((y-1.42)/.004))
          return [c,undefined,1,0,.56,.12]
        case 'ear':case 'skin':
          c=tag==='ear'?mix([212,108,68],[143,57,33],bell((x-.218)/.018)*bell((y-1.447)/.033)):
            mix([233,142,91],[196,99,59],clamp((.8-y)*6))
          return [c,undefined,1-.38*clamp((y-.785)*17),0,.63,.12]
        case 'hair':return [[53,26,22],undefined,1,0,.64,.4]
        case 'curl': {
          const strand=atan2(n[0],n[2])*7+13*y+.85*w
          const sheen=bell((y-1.33+.05*cos(a*8)+.007*sin(strand))/.049)+.72*bell((y-1.505+.026*cos(a*11))/.034)
          const light=.3+.19*up+.17*sin(strand)+.057*cos(2*strand)+.29*sheen+.094*b
          return [mix([36,19,18],[120,73,53],light),undefined,1-.27*clamp((y-1.51)*12),0,.52,.18]
        }
        case 'brim':case 'crown':
          c=mix([25,30,48],[64,83,115],.36+.29*up+stroke+.36*clamp((y-1.544)*5))
          if(tag==='brim'&&z>.15&&abs(x-.156)<.3*(y-1.795))c=brass
          ao=tag==='crown'?.76+.23*clamp((y-1.67)*8):1
          break
        case 'shaft':return [[111,186,159],undefined,1,0,.51,.12]
        case 'plume':{
          const t=clamp((y-1.705)*5.7),barb=sin(224*y+63*X-107*z)
          c=mix([14,61,76],[80,171,152],.25+.46*t+.11*barb+.13*up)
          break
        }
        case 'glass':
          return [mix([6,54,73],[74,196,169],.37+.57*up+.26*n[0]),[.002,.027,.019],1,.15,.18,.1]
        case 'brass':return [brass,[.037,.014,.003],1,.59,.31,.2]
        case 'epaulet':return [y+.23*(x-.194)<1.226?brass:gold,undefined,1,.42,.38,.35]
        case 'fringe':{
          const braid=cos(13*atan2(x-.206,z))
          return [mix([112,55,20],gold,.59+.49*braid),undefined,.93,.41,.4,.42]
        }
        case 'silk':case 'knot':
          c=mix([167,114,71],cream,.71+.44*up+.23*cos(169*x))
          ao=1-.3*bell((y-1.223)/.026)-.2*bell((y-1.144)/.012)
          break
        case 'lapel':case 'collar':case 'turnback':
          c=teal
          if(tag==='turnback'){
            const edge=y-.951-.49*(x-.336)
            if(edge>-.023||edge<-.123)c=brass
            else if(z>.06&&hypot(x-.385,y-.92)<.021)c=[41,56,48]
          }
          if(tag==='lapel'&&x<.028+(y-.98)*.17)c=wool
          ao=1-.32*clamp((y-1.214)*15)
          break
        case 'coat':{
          c=z>0&&x<.028+.32*(y-.95)?teal:wool
          ao=1-.37*bell((y-.91)/.045)-.32*bell((X+.85*(y-1.025))/.042)
          if(z>0&&min(abs(y-.967),abs(y-1.043))<.007&&x>.07&&x<.12)c=gold
          break
        }
        case 'tails': {
          const edge=z>0?x-opening(y):x-.289*max(0,.72-y)
          const base=y-hem(x,z)
          c=z>0&&edge<.077?teal:wool
          if(z>0&&edge>.014&&edge<.056&&y>.58&&abs(sin((y-.709)*PI/.085))<.28)c=brass
          if(base<.024||edge<.018&&(z>0||y<.708))c=gold
          ao=1-.38*clamp((y-.79)*16)-.15*bell((edge-.026)/.013)-.16*bell((edge-.082)/.011)
          break
        }
        case 'pocket':c=y<.762?brass:wool;ao=.83;break
        case 'vest':c=x<.013?[25,43,54]:teal;ao=1-.35*clamp((y-.798)*16);break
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
        case 'strap':{
          const edge=abs(X+.85*(y-1.025))
          c=z>.13&&edge>.033?[64,32,22]:leather
          break
        }
        case 'belt':
          c=abs(y-.887+.009*cos(a)+.006*sin(a))>.026?[55,29,23]:leather
          if(z>0&&hypot(x-.083,y-.879)<.008)c=ink
          break
        case 'band':c=y<.108||y>.144?[57,30,21]:leather;break
        case 'case':c=leather;break
      }
      const hide=['belt','strap','case','band','cuff','boot','sole'].includes(tag)
      return [c,undefined,ao,0,hide?.46:.84,.32]
    }
    const mesh=finish('Captain Mara',options,paint)
    if(!options)return mesh
    // Give the face extra texels for the lashes and paired catchlights.
    const {unwrap}=require('@shapeshift-labs/ink-studio/cli/glb-uv')
    const layout=mesh.points.map((p,i)=>mesh.partTags[i]==='portrait'?V.mul(p,2.85):p)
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
      head:[-.116,-.015],cloak:[0,.24]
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
  return {id:'warden_mara',name:'Captain Mara',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
