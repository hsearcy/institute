const {unwrap}=require('@shapeshift-labs/ink-studio/cli/glb-uv')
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
    joint('body',[0,.72,0])
    const round=t=>Math.sign(t)*abs(t)**.56
    loft('shirt',24,[[.633,.254,.174],[.7,.267,.18],[.839,.253,.189],[.924,.267,.196],
      [1.05,.29,.2],[1.132,.314,.178],[1.195,.275,.14],[1.237,.163,.103]],
      ([x,y,z],a)=>[x,y,z+.005*cos(9*a+7*y)])
    loft('skin',14,[[1.147,.113,.117],[1.258,.112,.11],[1.361,.127,.12]])
    loft('collar',20,[[1.177,.17,.146],[1.23,.163,.13],[1.275,.128,.12]],
      ([x,y,z],a)=>[x,y-.091*max(0,cos(a))**4,z+.051*max(0,cos(a))**3])
    loft('belt',28,[[.775,.27,.194],[.782,.284,.218],[.853,.284,.219],[.862,.269,.2]])
    buckle(0,.818,.226,.053,.033,.01)
    joint('cloak',[0,.826,-.184])
    for(const s of [-1,1]){
      // Fold the two layers around the hips and taper the bib to the buckles.
      const profile=[[s>0?.397:.498,.336,.222,1.06],[.59,.322,.219,1.11],
        [.687,.308,.213,1.22],[.812,.277,.208,1.32],[.91,.286,.212,1.03],[1.066,.305,.218,.73]]
      const rows=s>0?profile:profile.slice(0,4)
      const arc=Array.from({length:17},(_,i)=>-s*(i/8-1))
      sweep('apron',2*rows.length,arc,(u,a,i,j)=>{
        const inner=j>=rows.length
        const [y,r,d,angle]=rows[inner?2*rows.length-1-j:j]
        const t=u*angle,f=clamp((.8-y)*3)
        return [r*sin(t),y+(.014+.031*f)*u*u,
          s*((d+.011*f*cos(9*t+.4))*cos(t)-(inner?.022:0))]
      })
      bind('body')
      stem('strap',8,[[s*.164,1.005,.19,.025,.012],[s*.165,1.032,.19,.038,.016],
        [s*.177,1.112,.16,.038,.016],[s*.192,1.203,.095,.038,.017],[s*.195,1.232,.013,.039,.016],
        [s*.19,1.215,-.081,.038,.016],[s*.168,1.149,-.146,.038,.016],
        [s*.094,.99,-.2,.036,.016],[s*.027,.846,-.197,.034,.015]])
      buckle(s*.172,1.092,.19,.041,.026,.008,s*.43,-s*.14)
      oval('brass',[s*.165,1.036,.209],[.014,.014,.008],8,4)
      loft('collar',8,[[1.105,.003,.006,s*.151,.17],[1.164,.044,.022,s*.121,.16],
        [1.244,.033,.026,s*.112,.098],[1.266,.019,.015,s*.107,.072]])
    }
    // Smith's tongs sit in an open leather holster.
    const pouch=([x,y,z])=>[.244+.66*x+.75*z-.17*(y-.73),y,.127-.75*x+.66*z]
    loft('bag',12,[[.589,.048,.033],[.611,.078,.045],[.746,.085,.05],[.764,.088,.053]],pouch)
    loft('belt',12,[[.723,.09,.055],[.757,.092,.057]],pouch)
    for(const s of [-1,1]){
      stem('steel',7,[[.037*s,.676,0],[0,.802,0],[-.041*s,.873,0],[-.018*s,.909,0]]
        .map(p=>[...pouch(p),.012]))
      oval('brass',pouch([s*.047,.74,.05]),[.009,.01,.009],6,3)
    }
    oval('brass',pouch([0,.802,.012]),[.017,.017,.017],8,4)
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.278,1.129,0])
      const arm=(tag,rows,count=12)=>stem(tag,count,rows.map(([x,...rest])=>[s*x,...rest]))
      arm('sleeve',[[.207,1.153,0,.074],[.269,1.122,0,.116],[.312,1.082,0,.122],
        [.35,1.015,0,.107],[.365,.992,0,.114],[.383,.953,0,.093]])
      joint('forearm'+side,[s*.392,.942,0],'arm'+side)
      arm('roll',[[.354,1.01,0,.103],[.361,.996,0,.122],[.381,.963,0,.115],
        [.39,.95,0,.121],[.407,.922,0,.11],[.412,.91,0,.093]],14)
      arm('skin',[[.375,.984,0,.075],[.409,.913,.003,.082],[.428,.884,.01,.086],
        [.451,.833,.022,.075],[.478,.775,.041,.05],[.493,.746,.05,.054,.062],
        [.508,.715,.058,.059,.073],[.522,.687,.064,.043,.069],[.527,.672,.068,.031,.055]])
      arm('skin',[[.484,.736,.082,.025],[.47,.71,.111,.029],[.46,.68,.133,.024],
        [.464,.653,.139,.019],[.47,.644,.137,.011]],8)
      for(let i=0;i<4;i++){
        const z=.015+.032*i,y=.588+.007*(i-2)**2,x=.56-.006*i
        arm('skin',[[.51,.709,z,.022,.018],[x-.022,.668,z+.004,.024,.019],
          [x,y+.041,z+.008,.021,.017],[x-.007,y+.014,z+.012,.019,.016],
          [x-.022,y,z+.013,.011]],8)
      }
      joint('leg'+side,[s*.136,.664,0])
      joint('shin'+side,[s*.153,.367,.01],'leg'+side)
      const leg=(tag,rows)=>sweep(tag,14,rows,([y,w,d,h=0],a)=>{
        const square=tag==='sole'||tag==='boot'
        const u=w*(square?round(sin(a)):sin(a)),v=h+d*(square?round(cos(a)):cos(a))
        return [s*(.161+.18*v-.06*max(0,y-.31))+.984*u,y,.984*v-s*.18*u]
      })
      leg('pants',[[.244,.098,.102],[.286,.124,.121],[.31,.113,.109],[.338,.122,.12],
        [.39,.11,.111],[.523,.13,.138],[.693,.148,.149]])
      leg('sole',[[0,.102,.176,.06],[.012,.11,.181,.06],[.046,.108,.18,.06]])
      leg('boot',[[.039,.105,.174,.06],[.079,.105,.171,.059],[.104,.099,.155,.045],
        [.123,.09,.122,.02],[.159,.083,.092],[.25,.091,.099]])
      leg('cuff',[[.205,.092,.102],[.218,.105,.115],[.261,.108,.12],[.272,.102,.114]])
    }
    joint('head',[0,1.29,0])
    const portrait=new Set()
    sweep('face',48,[[1.304,.047,.098,0,.068],[1.316,.083,.132,0,.062],[1.338,.122,.155,0,.048],
      [1.363,.155,.171,0,.034],[1.388,.18,.181,0,.03],[1.416,.197,.19,0,.028],
      [1.441,.208,.194,0,.024],[1.462,.213,.195,0,.022],[1.482,.216,.198,0,.019],
      [1.501,.217,.2,0,.018],[1.518,.218,.201,0,.018],[1.537,.219,.202,0,.017],
      [1.556,.22,.203,0,.017],[1.575,.22,.205,0,.016],[1.604,.221,.207,0,.014],
      [1.681,.211,.195,0,.011],[1.739,.18,.16],[1.785,.115,.111]],
      ([y,w,d,,offset=0],a)=>{
        // Concentrate the rings across the eyelids and round the cheek into the temple.
        const u=a-.35*sin(a),x=w*sin(u),z=offset+d*cos(u),dx=abs(x)-.098
        const cheek=bell((abs(x)-.126)/.059)*bell((y-1.451)/.04)
        const socket=hypot(dx/.054,(y-1.518)/.043)
        const lid=.012*bell((socket-1.34)/.35)*clamp((y-1.52)*27)
        const bridge=.029*bell(x/.032)*bell((y-1.466)/.052)
        const lip=.009*bell(x/.059)*bell((y-1.392)/.012)
        const p=[x,y-.025,z+clamp(z*8)*(.012*cheek+lid+bridge+lip+.02*bell(socket/.72)-.012*bell(socket/1.26))]
        if(z>.093)portrait.add(p)
        return p
      })
    loft('nose',14,[[1.39,.017,.018,0,.231],[1.397,.044,.03,0,.236],
      [1.411,.048,.04,0,.237],[1.43,.034,.032,0,.232],[1.486,.019,.018,0,.214]])
    loft('hair',28,[[1.303,.147,.15],[1.394,.226,.216],[1.539,.247,.236],
      [1.652,.25,.243],[1.733,.225,.211],[1.784,.153,.158],[1.803,.065,.077]],
      ([x,y,z],a,i)=>{
        const wave=.009*sin(9*a+19*y)+.005*cos(6*a-y*16)
        return [x+wave*sin(a),y+max(0,cos(a))**1.4*[.354,.306,.196,.122,.05,.014,0][i],z-.034+wave*cos(a)]
      })
    loft('beard',22,[[1.156,.057,.048,0,.236],[1.195,.103,.08,0,.206],
      [1.25,.154,.109,0,.163],[1.301,.181,.104,0,.135],[1.315,.183,.085,0,.122]],
      ([x,y,z],a)=>[x,y+.069*sin(a)**2,z])
    for(const s of [-1,1]){
      oval('ear',[s*.219,1.445,.048],[.047,.061,.05],12,5,
        ([x,y,z])=>[x+s*(.2*(y-1.45)-.021*bell((z-.06)/.024)*bell((y-1.45)/.04)),y,z])
      const lock=(tag,rows,count=8)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      for(let i=0;i<4;i++){
        const a=1.69+i*.418,h=1.31+.024*sin(3*i+s)+.041*(i===0)
        const curl=(t,y,r,w)=>[r*sin(a+t),y,r*cos(a+t)-.034,w]
        lock('hair',[curl(-.08,1.62,.191,.044),curl(.04,1.524,.214,.066),
          curl(0,1.443,.214,.062),curl(-.09,h+.051,.198,.056),
          curl(-.04,h+.019,.218,.028),curl(.05,h,.249,.003)])
      }
      lock('hair',[[.203,1.648,.081,.055],[.211,1.566,.089,.053],[.202,1.504,.105,.038],
        [.196,1.446,.109,.032],[.181,1.393,.115,.025]])
      lock('hair',[[.194,1.571,.104,.035],[.215,1.537,.107,.031],
        [.235,1.515,.084,.021],[.26,1.495,.056,.002]])
      lock('silver',[[.18,1.56,.143,.002],[.206,1.54,.143,.008],
        [.235,1.529,.13,.011],[.252,1.524,.096,.009],[.256,1.529,.066,.002]])
      lock('silver',[[.193,1.535,.139,.002],[.22,1.515,.134,.006],
        [.242,1.505,.115,.006],[.247,1.503,.088,.002]],7)
      lock('brow',[[.036,1.543,.219,.008],[.053,1.549,.216,.017],[.09,1.561,.199,.017],
        [.124,1.558,.177,.016],[.156,1.54,.15,.004]])
      lock('beard',[[.196,1.46,.103,.023],[.178,1.38,.121,.049],[.162,1.315,.135,.049],
        [.155,1.273,.144,.029],[.169,1.25,.152,.003]])
      lock('beard',[[.165,1.367,.14,.031],[.137,1.308,.181,.051],
        [.131,1.261,.19,.043],[.108,1.216,.201,.025],[.112,1.192,.214,.003]])
      lock('beard',[[.102,1.34,.186,.029],[.093,1.292,.218,.047],
        [.08,1.245,.231,.044],[.044,1.194,.248,.034],[.048,1.163,.261,.006]])
      lock('beard',[[.018,1.31,.225,.011],[.026,1.287,.247,.038],
        [.032,1.247,.252,.043],[.021,1.203,.266,.032],[.002,1.17,.268,.013]])
      lock('mustache',[[-.004,1.385,.243,.017],[.025,1.391,.245,.026],
        [.057,1.387,.234,.026],[.092,1.369,.224,.019],
        [.122,1.364,.217,.013],[.15,1.374,.205,.009],[.161,1.402,.197,.002]],10)
      lock('beard',[[.065,1.296,.221,.017],[.053,1.259,.258,.029],
        [.055,1.225,.264,.024],[.033,1.196,.28,.021],[.019,1.171,.281,.018],[.009,1.141,.282,.002]])
      lock('fringe',[[.029,1.746,.082,.049],[.071,1.778,.063,.05],[.122,1.793,.041,.043],
        [.17,1.787-.017*s,.042,.028],[.197,1.79-.019*s,.031,.016],[.225,1.813-.02*s,.025,.002]])
      lock('fringe',[[.028,1.698,.165,.039],[.07,1.749,.143,.059],
        [.124,1.751,.134,.058],[.19,1.714,.112,.051],[.23,1.672,.088,.042],
        [.269,1.675,.083,.025],[.308,1.71,.081,.003]])
      lock('hair',[[.167,1.725,.033,.044],[.224,1.686,.017,.052],
        [.25,1.633,-.022,.04],[.26,1.607,-.066,.023],[.31,1.629,-.091,.004]])
    }
    stem('fringe',10,[[.069,1.719,.143,.042],[.014,1.767,.136,.054],
      [-.054,1.786,.101,.051],[-.128,1.769,.069,.039],[-.19,1.77,.033,.021],[-.219,1.797,.013,.003]])
    stem('fringe',8,[[.034,1.736,.127,.034],[.025,1.786,.157,.04],
      [-.016,1.806,.16,.027],[-.059,1.812,.154,.016],[-.076,1.836,.153,.003]])
    // Three continuous locks cross alternately in front and behind the braid.
    for(let i=0;i<3;i++){
      loft('plait',7,Array.from({length:18},(_,j)=>{
        const t=j/17,a=2*PI*(i/3+t*.92),r=.028+.027*t
        return [1.038+.174*t,r*.67,r*.69,.71*r*sin(a),.271+.45*r*sin(2*a)-.052*t**6]
      }))
    }
    loft('clasp',15,[[1.015,.037],[1.021,.042],[1.027,.038],[1.047,.038],
      [1.053,.042],[1.059,.039]].map(([y,r])=>[y,r,r,0,.271]))
    stem('beard',10,[[0,1.027,.271,.026],[.004,.993,.275,.042],
      [.009,.955,.277,.038],[.006,.926,.28,.023],[-.013,.899,.281,.004]])
    // Seat each goggle on a tilted local axis that follows the forehead.
    loft('band',36,[[1.562,.268,.264],[1.569,.28,.275],[1.605,.281,.276],[1.614,.269,.264]],
      ([x,y,z],a)=>[x,y+.068*cos(a),z-.033])
    stem('band',8,[[-.053,1.688,.222,.019],[0,1.696,.226,.021],[.053,1.688,.222,.019]])
    for(const s of [-1,1]){
      const lens=(u,v,d)=>[s*.097+.91*u+s*.415*d,1.679+.948*v+.318*d,
        .199-s*.415*u-.318*v+.85*d]
      const rim=(tag,rows)=>sweep(tag,20,rows,([d,r],a)=>lens(r*sin(a),-r*cos(a),d))
      rim('band',[[-.054,.074],[-.02,.09],[.002,.091],[.009,.081]])
      rim('brass',[[.003,.082],[.011,.084],[.017,.083],[.023,.073],[.032,.071],
        [.036,.074],[.044,.073],[.048,.067],[.048,.056]])
      rim('glass',[[.044,.057],[.049,.056],[.053,.052],[.06,.038],[.064,.016]])
      for(const u of [-.078,.078]){
        oval('brass',lens(u,0,.021),[.008,.008,.008],6,3)
        oval('brass',lens(u*.86,-.037,.021),[.006,.006,.006],6,3)
      }
      buckle(s*.25,1.622,.104,.031,.026,.006,s*1.09,s*.21)
    }
    const ink=[55,29,22]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.034),up=n[1]
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([202,121,84],[241,177,130],(y-1.268)*8)
          c=mix(c,[227,105,73],.51*bell((x-.132)/.056)*bell((y-1.429)/.034))
          if(z>.091){
            const dx=x-.093,dy=y-1.493,u=dx/.048,v=(dy-.052*dx)/.025
            const r=hypot(u,v*(v<0?1.39:1))
            c=mix(c,[160,81,56],.58*clamp((1.55-r)*1.92))
            if(r<1){
              const p=(dx+.005)/.026,q=(dy-.002)/.028,iris=hypot(p,q)
              let eye=mix([255,249,228],[174,124,98],(v-.15)*1.16)
              if(iris<1){
                eye=mix([64,36,19],[193,120,55],.21-.85*q+.08*sin(24*atan2(p,q)))
                eye=mix(eye,ink,(iris-.8)*5)
                eye=mix(eye,[29,17,14],(.63-hypot(p,(q-.046)*.89))*12)
                if(hypot(Math.sign(X)*(dx+.005)+.008,dy-.011)<.006||
                  hypot(Math.sign(X)*(dx+.005)-.01,dy+.006)<.003)
                  return [[255,255,250],[.53,.49,.42],1,0,.19,0]
              }
              return [eye,undefined,1,0,.22,0]
            }
            if(v>-.03&&r<1.12+.17*v)c=ink
            const crease=abs(dy+.009+.51*(dx-.05))
            if(dx>.044&&dx<.069&&crease<.002||dx>.052&&dx<.078&&abs(dy-.18*(dx-.05))<.002||
              x<.083&&abs(y-1.593-.003*cos(67*x))<.002)c=mix(c,[140,61,37],.38)
            if(dx>.015&&dx<.055)c=mix(c,[156,74,45],.35*bell((dy+.032-4*dx*dx)/.0027))
            const lip=y-1.35-2.85*x*x
            if(x<.072){
              const arc=1-(x/.072)**2
              if(abs(lip)<.002+.005*arc)c=[101,42,27]
              if(lip>0&&lip<.004*arc)c=[255,223,184]
              if(abs(lip+.013)<.004*arc)c=[222,129,93]
            }
          }
          ao-=.33*clamp((y-1.546)*8)+.21*clamp((x-.139)*17)
          return [c,undefined,ao,0,.64,.13]
        }
        case 'nose':
          c=mix([240,167,118],[217,109,77],.75*bell((y-1.404)/.016))
          c=mix(c,[126,56,37],bell((x-.026)/.008)*bell((y-1.402)/.006))
          return [c,undefined,1,0,.56,.13]
        case 'ear':case 'skin':
          c=mix([226,149,100],[191,99,66],.38*clamp((.87-y)*5)+.16*w)
          if(tag==='ear')c=mix(c,[151,64,43],bell((z-.06)/.028)*bell((y-1.45)/.038))
          ao=1-.28*bell((y-.919+.56*(x-.405))/.04)
          return [c,undefined,ao,0,.66,.21]
        case 'silver':c=mix([87,67,56],[158,152,144],.75+.24*sin(643*y+251*x));break
        case 'brow':case 'hair':case 'fringe':case 'beard':case 'plait':case 'mustache':{
          const curve=tag==='fringe'?4.9*hypot(X-.021,y-1.54):
            tag==='mustache'||tag==='brow'?5*y+1.09*x+.04*cos(43*x):
            tag==='beard'?5*X*(1+.8*cos(y*20)*x)+.04*sin(58*y+32*x):
            tag==='plait'?6*x+3*y+.043*sin(81*y+13*x):a+.14*sin(22*y+3*a)
          const strand=sin(42*curve+w)+.58*sin(97*curve+b)+.35*sin(168*curve+g)
          const glint=bell((y-1.699-.06*cos(a*2)-.005*strand)/.033)
          c=mix([38,23,19],[132,91,64],.4+.17*up+.114*strand+.21*glint+.08*b+.08*w)
          if(tag==='hair'&&x>.18&&z>.058){
            const silver=bell((y-1.524-.48*(z-.093))/.012)
            c=mix(c,[158,152,144],silver*(.73+.15*strand))
          }
          return [c,undefined,tag==='brow'?.77:1,0,.58,.19]
        }
        case 'glass':{
          const u=.91*(x-.097)-.415*(z-.199),v=y-1.696
          const edge=hypot(u/.053,v/.052)
          const gleam=bell((u+.019+.73*(v-.023))/.014)*bell((v-.026)/.027)
          c=mix([86,46,24],[238,163,57],.52-8*v+.14*sin(55*(u+v)))
          c=mix(c,[80,43,21],clamp((edge-.84)*6))
          return [mix(c,[255,246,203],gleam),[.037+.42*gleam,.031+.37*gleam,.004+.27*gleam],1,.23,.17,0]
        }
        case 'clasp':case 'brass':
          c=tag==='clasp'&&abs(y-1.037)>.01&&abs(y-1.037)<.014?[133,77,28]:[207,160,68]
          if(y>1.56&&z>.12){
            const depth=.415*(x-.097)+.318*(y-1.679)+.85*(z-.199)
            if(abs(depth-.031)<.007)c=[107,62,27]
            else if(depth<.022)c=[176,122,52]
          }
          return [c,[.031,.015,.002],.91+.17*up,.59,.31,.13]
        case 'shirt':case 'sleeve':case 'collar':case 'roll':{
          const t=y-.956+.55*(x-.39)
          c=mix([49,48,47],[137,142,137],.46+.16*up+.22*w+.12*b+.09*sin(14*a+8*y)+(tag==='roll'?.21:0))
          if(tag==='roll')ao-=.31*bell(t/.007)+.28*bell((t+.036)/.007)
          if(tag==='shirt')ao-=.32*bell((y-1.08)/.034)*bell(x/.17)
          break
        }
        case 'apron':case 'strap':case 'bag':{
          const soot=clamp(.16-.74*w-.71*b-.47*g+.23*bell((y-.61)/.11))
          c=mix([139,83,50],[181,117,72],.66+.18*up+.32*w+.19*b)
          c=mix(c,[51,40,34],soot*.69)
          let d=.03-abs(x-.174),u=y-.56*z
          if(tag==='apron'){
            d=min(y-(z>0?.397:.498)-.51*x*x,1.066-y+.36*x*x)
            u=X
            ao=1-.44*bell((y-.816)/.065)-.27*bell(x/.083)*clamp((y-.89)*8)
          }
          if(tag==='bag')d=y-.59
          if(tag==='strap'&&z<0&&y<1.15){
            d=.037-abs(x-.027-.46*(y-.846))
            u=y
          }
          if(d<.006)ao*=.7
          if(abs(d-.016)<.003&&cos(248*u)>-.3)c=[234,175,107]
          break
        }
        case 'pants':
          c=mix([37,34,35],[84,83,83],.47+.24*up+.17*sin(76*y+5*a)+.16*w)
          ao-=.44*clamp((y-.41)*6)
          break
        case 'sole':c=y<.029?[39,29,24]:[107,62,37];break
        case 'boot':case 'steel':{
          const toe=.984*z+.18*(x-.161)
          if(tag==='steel'||toe>.143+.07*y)
            return [[107,111,111],undefined,1,.67,.39,.26]
          c=abs(y-.139-.13*z)<.014?[119,69,39]:[73,43,31]
          ao-=.35*bell((y-.204)/.029)
          break
        }
        case 'cuff':case 'band':case 'belt':
          c=mix([61,32,24],[137,76,42],.47+.24*up+.17*w+.12*b)
          if(tag==='belt'&&z>.16&&cos(21*a)>.93&&abs(y-.819)<.008)c=ink
          if(tag==='cuff'&&abs(y-.242)>.018)ao=.71
          break
      }
      return [c,undefined,ao,0,.74,.42]
    }
    const mesh=finish('Forgemaster Torin',options,paint)
    if(!options)return mesh
    mesh.closed=true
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
        if(!detail.has(i))detail.set(i,layout.push(V.mul(mesh.points[i],3.2))-1)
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
    // Blend along each limb, so a nearby hand cannot influence the holster.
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
  return {id:'forgemaster_torin',name:'Forgemaster Torin',seed:41,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
