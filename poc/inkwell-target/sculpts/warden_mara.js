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
    const button=(x,y,z,r=.018)=>oval('brass',[x,y,z],[r,r,r*.79],5,3)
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
    const hem=(x,z)=>.434+.091*(x/.324)**2+(z<0?.026:0)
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
      for(const [x,y,z] of [[.145,.794,.12],[.171,.709,.132],[.195,.623,.145]])button(s*x,y,z,.021)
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
      stem('brass',4,mirror([[.026,.965,.164,.007],[.165,1.168,.115,.008],[.118,1.207,.132,.007]]))
      stem('collar',5,mirror([[.156,1.204,.123,.008],[.124,1.255,.107,.041],
        [.106,1.267,.034,.045],[.106,1.263,-.06,.04],[0,1.247,-.112,.037]]))
      stem('brass',4,mirror([[.153,1.205,.133,.006],[.12,1.274,.14,.007],[.077,1.226,.15,.006]]))
    }
    // The silk falls in two scalloped tiers under the knot.
    for(const [y,r,z] of [[1.09,.052,.188],[1.148,.073,.204]]){
      loft('silk',10,[[y,r,.024],[y+.017,r*.97,.032],[1.241,.029,.018]],
        ([x,h,d],a,i)=>[x,h+.013*cos(5*a)+.38*abs(x),z+d+.012*cos(5*a)-i*.009])
    }
    oval('silk',[0,1.249,.149],[.08,.041,.036],8,3)
    oval('knot',[0,1.244,.187],[.031,.033,.022],7,3)
    stem('strap',6,[[-.13,1.244,.083,.03,.013],[-.116,1.185,.16,.031,.016],
      [-.067,1.104,.197,.032,.015],[.014,1.011,.193,.032,.015],[.094,.917,.143,.03,.014],
      [.188,.803,.099,.03,.015],[.235,.749,.052,.03,.013]])
    stem('strap',6,[[-.14,1.22,.095,.028,.013],[-.143,1.24,.002,.03,.013],
      [-.132,1.2,-.113,.03,.013],[-.017,1.042,-.163,.031,.014],[.094,.922,-.12,.032,.016],
      [.185,.797,-.063,.026,.013]])
    buckle(-.039,1.07,.218,.034,.035,.007,.68)
    button(-.092,1.146,.197,.012)
    // Brass draw tube, leather case and glass eyepiece.
    const tube=(tag,rows)=>stem(tag,8,rows.map(([t,r])=>[.191+.49*t,.916-.84*t,.108-.185*t,r]))
    tube('brass',[[0,.038],[.018,.042],[.024,.034],[.111,.036],[.114,.048],[.134,.05]])
    tube('glass',[[-.004,.025],[.002,.027]])
    tube('case',[[.124,.048],[.142,.054],[.305,.055],[.335,.048]])
    tube('brass',[[.305,.056],[.33,.057],[.341,.051]])
    tube('belt',[[.195,.056],[.226,.057]])
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.196,1.184,0])
      const arm=(tag,rows,count=8)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      loft('fringe',16,[[1.15,.083,.095,.203],[1.219,.069,.081,.193]],
        ([x,y,z],a)=>[s*.2+x-.2,y-.23*s*(x-.2),z+.006*cos(10*a)])
      oval('epaulet',[s*.194,1.227,0],[.084,.025,.097],10,3,
        ([x,y,z])=>[x,y-.23*(abs(x)-.194),z])
      joint('forearm'+side,[s*.304,1.001,.004],'arm'+side)
      arm('sleeve',[[.177,1.207,0,.061],[.21,1.177,0,.083],[.243,1.105,0,.077],
        [.279,1.037,0,.071],[.301,1.006,.003,.078],[.32,.987,.007,.074],[.364,.918,.015,.068],
        [.39,.858,.026,.053]],8)
      arm('turnback',[[.332,.957,.011,.077],[.34,.946,.013,.099],[.35,.927,.016,.097],
        [.39,.85,.026,.077],[.398,.839,.027,.073]],9)
      button(s*.385,.92,.106,.016)
      arm('skin',[[.38,.869,.023,.048,.048],[.416,.804,.034,.036,.042],
        [.438,.765,.048,.034,.054],[.454,.729,.061,.027,.05]])
      arm('skin',[[.421,.786,.072,.022],[.414,.752,.103,.021],[.404,.717,.118,.015],[.41,.709,.117,.009]],6)
      for(let j=0;j<4;j++){
        const z=.022+.026*j,y=.645+.008*(j-1.7)**2
        arm('skin',[[.447,.748,z,.02,.016],[.487,y+.024,z+.022,.016,.014],
          [.49,y,z+.034,.009,.008]],5)
      }

      joint('leg'+side,[s*.104,.71,0])
      joint('shin'+side,[s*.127,.436,.009],'leg'+side)
      function leg(tag,rows,count=10){
        loft(tag,count,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
          ([x,y,z],a,i)=>[x+s*.21*max(0,z)*clamp((.51-y)*8),y+(tag==='cuff'&&i<2?.06*bell((abs(x)-.136)/.025)*max(0,cos(a)):
            tag==='trousers'?.011*sin(3*a+y*70):0),z])
      }
      leg('trousers',[[.337,.078,.087,.135,0],[.385,.084,.091,.134,0],[.407,.103,.106,.131,.003],
        [.444,.091,.096,.129,.009],[.529,.101,.101,.119,.006],[.648,.117,.121,.096,0],[.784,.117,.12,.082,0]])
      leg('sole',[[0,.076,.145,.139,.05],[.012,.084,.155,.139,.05],[.034,.084,.155,.139,.05]])
      leg('boot',[[.026,.081,.15,.139,.05],[.061,.081,.151,.139,.051],[.1,.077,.132,.139,.039],
        [.137,.069,.095,.139,.014],[.17,.061,.071,.138,0],[.197,.071,.077,.136,0],
        [.219,.065,.072,.136,0],[.328,.084,.093,.134,0]])
      leg('band',[[.103,.078,.135,.139,.029],[.149,.073,.094,.139,.009]])
      buckle(.166*s,.124,.137,.027,.017,.006,0,-1.38)
      leg('cuff',[[.258,.108,.114,.136,0],[.271,.108,.114,.136,0],
        [.363,.096,.102,.134,0],[.38,.1,.106,.134,0]],12)
    }

    joint('head',[0,1.309,0])
    bind('portrait')
    loft('face',32,[[1.303,.05,.079,0,.071],[1.315,.092,.116,0,.063],[1.335,.132,.149,0,.053],
      [1.361,.164,.17,0,.043],[1.395,.192,.19,0,.031],[1.431,.207,.201,0,.025],
      [1.467,.213,.207,0,.021],[1.501,.217,.21,0,.017],[1.548,.22,.211,0,.012],
      [1.601,.221,.208,0,.005],[1.688,.198,.172],[1.736,.123,.118]],
      ([x,y,z])=>[x,y,z+clamp(z*8)*(.016*bell((abs(x)-.114)/.076)*bell((y-1.438)/.032)
        +.012*bell((abs(x)-.091)/.053)*bell((y-1.497)/.037))])
    bind('head')
    oval('nose',[0,1.433,.227],[.03,.022,.025],10,4)
    for(const s of [-1,1]){
      oval('ear',[.216*s,1.447,.028],[.044,.062,.041],7,3)
      stem('brow',6,[[.039*s,1.556,.221,.009],[.054*s,1.559,.218,.015],[.103*s,1.575,.199,.014],
        [.132*s,1.574,.179,.011],[.163*s,1.557,.145,.003]])
    }

    // Overlapping S curls fan out across the shoulders.
    const lock=rows=>stem('curl',6,rows)
    loft('hair',9,[[1.128,.157,.082,0,-.177],[1.245,.266,.161,0,-.133],
      [1.441,.237,.203,0,-.082],[1.595,.226,.192,0,-.054],[1.71,.202,.154,0,-.05]])
    for(let i=-4;i<=4;i++){
      const a=i*.395
      lock([[1.614,.17,.076],[1.461,.231,.072],[1.351,.244,.067],[1.248,.279,.076],
        [1.17,.279,.062],[1.11,.246,.041],[1.034,.281,.004]].map(([y,r,w],j)=>{
        const twist=.092*sin(j*1.77+1.2*i)
        return [r*sin(a+twist),y+clamp((1.4-y)*3)*(.105*abs(sin(a))+.036*sin(i*4.35)),
          -.05-r*.81*cos(a+twist)-.035*clamp((1.35-y)*6),w]
      }))
    }
    for(const s of [-1,1]){
      const wave=rows=>lock(rows.map(([x,...r])=>[s*x,...r]))
      wave([[.2,1.559,.023,.056],[.242,1.48,.004,.046],[.229,1.401,.009,.042],
        [.253,1.369,.024,.033],[.297,1.371,.039,.019],[.313,1.405,.033,.003]])
      wave([[.216,1.406,-.02,.047],[.22,1.356,.018,.051],[.284,1.29,.018,.044],
        [.291,1.237,.067,.034],[.28,1.199,.072,.025],[.323,1.216,.072,.004]])
      wave([[.176,1.569,.117,.043],[.201,1.502,.113,.034],[.192,1.44,.129,.026],
        [.171,1.389,.137,.023],[.187,1.344,.135,.019],[.202,1.321,.121,.015],[.181,1.284,.12,.003]])
      wave([[.007,1.663,.16,.042],[.087,1.644,.17,.042],[.15,1.619,.155,.042],
        [.193,1.574,.125,.038],[.234,1.528,.099,.024],[.257,1.482,.082,.004]])
    }

    // The front notch and two high corners roll out into a low side brim.
    loft('crown',14,[[1.623,.216,.19],[1.682,.239,.234],[1.769,.214,.211],
      [1.824,.143,.143],[1.848,.065,.068]])
    const rim=[[0,1.736,.337],[.04,1.753,.328],[.064,1.784,.316],[.076,1.837,.303],
      [.085,1.885,.294],[.139,1.866,.277],[.209,1.809,.244],[.273,1.72,.211],
      [.335,1.687,.162],[.37,1.646,.1],[.379,1.621,.027],[.366,1.605,-.065],
      [.34,1.619,-.167],[.323,1.639,-.241],[.3,1.667,-.29],[.235,1.685,-.299],
      [.158,1.705,-.307],[.079,1.722,-.313],[0,1.728,-.315]]
    const brim=rim.concat(rim.slice(1,-1).reverse().map(([x,y,z])=>[-x,y,z]))
    const band=[[0,0],[.77,.22],[1,.87],[1.013,1],[.925,.99],[.81,.72],[0,.12]]
    sweep('brim',brim.length,band,([f,h],a,i,j)=>{
      const [x,y,z]=brim[j],r=hypot(x,z)
      const low=1.512+.126*max(0,z/r)**2.45-.021*max(0,-z/r)
      const k=(.21+.024*max(0,z/r))/r*(1-f)+f
      return [x*k,low+(y-low)*h,z*k+.19*min(0,z)*f]
    })
    stem('brass',4,brim.concat([brim[0]]).map(([x,y,z])=>[x,y,z+.19*min(0,z),.015]))
    const feather=[],shaft=[]
    for(let i=0;i<=12;i++){
      const t=i/12,x=.191+.061*t+.119*t*t,y=1.711+.299*t-.134*t*t,z=.265+.008*t
      feather.push([x,y,z,.004+.052*sin(PI*t)**.75*([4,7,10].includes(i)?.66:1),.011])
      shaft.push([x,y,z+.011,.006-.005*t])
    }
    stem('plume',6,feather)
    stem('shaft',4,shaft.filter((_,i)=>i%2===0))
    oval('brass',[.191,1.707,.252],[.042,.045,.033],10,4)
    oval('glass',[.191,1.707,.28],[.026,.029,.016],10,4)

    const ink=[49,22,22],gold=[223,158,76],cream=[244,217,171]
    function paint(tag,[X,y,z],n,w,b,g) {
      const x=abs(X),a=atan2(x,z),h=y+.009*w+.005*b
      const stroke=.17*w+.22*b+.09*g,up=n[1]
      const wool=mix([19,27,47],[66,91,131],.48+.3*up+stroke)
      const teal=mix([14,65,74],[57,157,155],.53+.32*up+stroke)
      const leather=mix([59,30,25],[147,84,50],.5+.34*up+stroke)
      const brass=mix([149,79,29],gold,.76+.48*up+.12*b)
      let c,ao=1
      switch(tag){
        case 'face': {
          const dx=x-.096,dy=y-1.495,u=dx/.057,v=(dy-.096*dx)/.04
          c=mix([199,95,59],[248,169,109],clamp((y-1.294)*8))
          c=mix(c,[237,96,67],.72*bell((x-.134)/.06)*bell((y-1.433)/.034))
          if(z>.087){
            const r=hypot(u,v*(v<0?1.19:1))
            c=mix(c,[161,68,42],.76*clamp((1.52-r)*1.9))
            const lash=u>.54&&u<1.41&&abs(v-.45-.73*(u-.9))<.38*(1.41-u)+.03
            if((r<1.2&&v>.05&&r>.9)||lash||r<1.075&&u>.72)c=ink
            else if(r<1){
              const q=(dx+.005)/.035,l=(dy-.002)/.039,rim=hypot(q,l)
              c=mix([255,241,221],[181,130,105],clamp(v*1.36))
              if(rim<1.08){
                c=mix([67,26,21],[216,119,42],.23-.78*l)
                c=mix(c,ink,(rim-.84)*5)
                c=mix(c,[28,13,18],(1-hypot(q/.65,(l-.078)/.74))*10)
                if(hypot(Math.sign(X)*q+.34,l-.37)<.244||hypot(Math.sign(X)*q-.37,l+.36)<.126)
                  return [[255,255,251],[.55,.51,.46],1,0,.22,0]
              }
              return [c,undefined,1,0,.26,0]
            }
            const arc=1-(x/.073)**2,lip=y-1.387-2.6*x*x-.024*X
            if(arc>0){
              c=mix(c,[188,61,43],clamp((.022*arc-abs(lip+.011))*184))
              if(lip<.005&&lip>-.005-.017*arc)c=[97,27,24]
              if(lip<.001&&lip>-.01*arc&&arc>.26)c=[255,238,213]
              if(lip<-.018&&lip>-.023*arc&&arc>.75)c=[225,93,76]
            }
            if(hypot(x-.07,lip)<.006)c=[133,45,31]
          }
          ao=1-.32*clamp((y-1.535)*10)-.2*clamp((x-.139)*14)-.17*bell((y-1.411)/.012)*bell(x/.03)
          return [c,undefined,ao,0,.61,.05]
        }
        case 'brow':return [ink,undefined,1,0,.68,.1]
        case 'nose':return [y<1.429&&abs(x-.016)<.006&&z>.241?[157,66,41]:[233,127,80],undefined,1,0,.59,0]
        case 'ear':case 'skin':
          c=tag==='ear'?[220,110,69]:mix([243,152,96],[208,106,63],clamp((.8-y)*6))
          return [c,undefined,1-.38*clamp((y-.785)*17),0,.61,.16]
        case 'hair':return [[53,26,22],undefined,1,0,.64,.4]
        case 'curl': {
          const strand=atan2(n[0],n[2])*6+12*y+1.1*w
          const sheen=bell((y-1.341+.03*cos(a*9)+.01*sin(strand))/.054)
          const light=.32+.23*up+.24*sin(strand)+.069*cos(2*strand)+.23*sheen+.16*b
          return [mix([34,16,17],[123,69,42],light),undefined,1-.42*clamp((y-1.51)*12),0,.53,.42]
        }
        case 'brim':case 'crown':
          c=mix([24,29,48],[67,91,130],.31+.31*up+stroke+.37*clamp((y-1.544)*5))
          ao=tag==='crown'?.76+.23*clamp((y-1.67)*8):1
          break
        case 'shaft':return [[176,242,205],undefined,1,0,.51,.12]
        case 'plume':{
          const t=clamp((y-1.705)*5.7),barb=sin(247*y-48*X)
          c=mix([15,99,114],[109,232,191],.15+.6*t+.12*barb+.16*up)
          break
        }
        case 'glass':
          return [mix([9,101,123],[77,252,212],.57+.42*up+.25*n[0]),[.006,.135,.09],1,.15,.18,.1]
        case 'brass':return [brass,[.083,.034,.006],1,.59,.31,.2]
        case 'epaulet':return [y+.23*(x-.194)<1.226?brass:gold,undefined,1,.42,.38,.35]
        case 'fringe':{
          const braid=cos(11*atan2(x-.206,z))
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
          if(tag==='lapel'&&x<.032+(y-.98)*.17)c=cream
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
          if(z>0&&edge>.014&&edge<.067&&abs(sin((y-.706)*PI/.085))<.24)c=brass
          if(base<.024||edge<.018&&(z>0||y<.708))c=gold
          ao=1-.38*clamp((y-.79)*16)-.15*bell((edge-.026)/.013)-.16*bell((edge-.082)/.011)
          break
        }
        case 'pocket':c=y<.762?brass:wool;ao=.83;break
        case 'vest':c=x<.013?[25,43,54]:teal;ao=1-.35*clamp((y-.798)*16);break
        case 'sleeve':c=wool;ao=1-.41*clamp((y-1.105)*16)-.22*bell((y-.974)/.027);break
        case 'trousers':c=mix([23,26,39],[62,74,91],.46+.3*up+stroke);ao=1-.35*clamp((y-.578)*6);break
        case 'sole':c=y>.027?[96,54,34]:[43,25,22];break
        case 'boot':c=mix(leather,[145,85,53],.31+.22*sin(69*h));ao=1-.55*clamp((y-.205)*14);break
        case 'cuff':{
          const edge=y-.258-.06*bell((x-.136)/.025)*max(0,z/.114)
          c=edge<.014||y>.361?[76,37,26]:mix(leather,[158,94,60],.33)
          ao=1-.27*clamp((y-.352)*42)
          break
        }
        case 'strap':{
          const edge=abs(X+.85*(y-1.025))
          c=z>.13&&edge>.027&&cos((X-y)*123)>0?[199,126,68]:leather
          break
        }
        case 'belt':
          c=abs(y-.887+.009*cos(a)+.006*sin(a))>.026?[76,39,27]:leather
          if(z>0&&hypot(x-.083,y-.879)<.008)c=ink
          break
        case 'band':case 'case':c=leather;break
      }
      const hide=['belt','strap','case','band','cuff','boot','sole'].includes(tag)
      return [c,undefined,ao,0,hide?.48:.84,.58]
    }
    const mesh=finish('Captain Mara',options,paint)
    if(!options)return mesh
    // Give the face extra texels for the lashes and paired catchlights.
    const {unwrap}=require('@shapeshift-labs/ink-studio/cli/glb-uv')
    const layout=mesh.points.map((p,i)=>mesh.partTags[i]==='portrait'?V.mul(p,2.35):p)
    const normals=mesh.faces.map(([a,b,c])=>V.norm(V.cross(V.sub(layout[b],layout[a]),V.sub(layout[c],layout[a]))))
    mesh.uvs=unwrap(layout,mesh.faces,normals,{size:1024,margin:.008}).uvs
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
