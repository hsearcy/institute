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
    loft('pants',16,[[.609,.239,.151],[.676,.263,.174],[.81,.253,.182]])
    loft('skin',16,[[1.126,.111,.115],[1.258,.112,.11],[1.361,.127,.12]])
    const torso=[[.746,.259,.184],[.851,.262,.19],[.938,.266,.192],
      [1.055,.293,.194],[1.135,.308,.174],[1.195,.276,.139],[1.238,.202,.105]]
    loft('shirt',24,torso,([x,y,z],a)=>[x,y,z+.004*cos(12*a+7*y)])
    const opening=y=>.054+.39*max(0,y-1.085)
    const around=Array.from({length:29},(_,i)=>i/28)
    sweep('vest',torso.length*2,around,(u,a,i,j)=>{
      const inner=j>=torso.length
      const [y,w,d]=torso[inner?2*torso.length-1-j:j]
      const pad=inner?-.007:.014
      const edge=Math.asin(opening(y)/(w+pad)),t=edge+(1-u)*2*(PI-edge)
      return [(w+pad)*sin(t),y,(d+pad)*cos(t)]
    })
    loft('collar',22,[[1.169,.166,.139],[1.23,.154,.129],[1.272,.131,.116]],
      ([x,y,z],a)=>[x,y-.107*max(0,cos(a))**5,z+.055*max(0,cos(a))**3])
    for(const s of [-1,1]){
      // The left collar point turns out over the shoulder strap.
      const left=s>0
      loft('collar',10,[[1.13,.005,.006,s*(left?.119:.16),left?.23:.18],
        [1.177,.048,.022,s*.106,left?.192:.164],
        [1.235,.043,.024,s*.095,.114],[1.263,.022,.015,s*.093,.086]])
    }
    for(const [y,z,side] of [[.919,.211,1],[1.108,.202,-1]]){
      loft('tab',10,[[y-.018,.106,.008],[y-.012,.118,.01],[y+.012,.118,.01],[y+.018,.105,.008]],
        ([x,h,d])=>[x,h,z+d-1.26*x*x])
      buckle(side*.041,y,z+.013,.021,.02,.006,side*.12)
      for(const s of [-1,1])oval('brass',[s*.092,y,z],[.008,.008,.005],6,3)
    }
    // Follow the shoulder from the right hip across the chest and down the back.
    const strapX=y=>.94*(y-1.01)
    const route=[[.815,.17],[.873,.198],[.953,.234],[1.015,.232],[1.09,.228],
      [1.132,.208],[1.187,.15],[1.221,.092],[1.236,.016],[1.223,-.071],
      [1.19,-.139],[1.127,-.183],[1.044,-.213],[.94,-.207],[.866,-.183],[.809,-.158]]
    sweep('strap',12,route,([y,z],a,i)=>{
      const u=.049*round(sin(a)),v=.013*round(cos(a))
      const [y0,z0]=route[i-1]||route[i],[y1,z1]=route[i+1]||route[i]
      const l=hypot(y1-y0,z1-z0),dy=(y1-y0)/l,dz=(z1-z0)/l
      const k=.94*dy,f=1/hypot(1,k)
      const slope=u*clamp((y-1.1)*9)
      return [strapX(y)+f*u,y-k*f*u*dy-v*dz+.32*slope*dz,z-k*f*u*dz+v*dy-.38*slope*dy]
    })
    buckle(.061,1.075,.252,.053,.038,.01,.11,-.754)
    stem('keeper',12,[[-.006,1.004,.247,.056,.011],[.011,1.022,.247,.056,.011]])
    oval('brass',[-.104,.9,.23],[.012,.012,.008],8,4)
    loft('belt',28,[[.762,.269,.202],[.773,.288,.217],[.845,.288,.22],[.858,.27,.205]])
    buckle(0,.81,.23,.046,.031,.009)
    joint('cloak',[0,.826,-.184])
    const apron=[[.461,.318,.204],[.487,.32,.208],[.599,.309,.204],[.738,.293,.199],[.793,.282,.198]]
    sweep('apron',apron.length*2,around,(u,a,i,j)=>{
      const inner=j>=apron.length
      const [y,w,d]=apron[inner?2*apron.length-1-j:j]
      const t=.86+(1-u)*(2*PI-1.72),fold=(.8-y)*.024*cos(9*t)-(inner?.019:0)
      return [(w+fold)*sin(t),y+.071*sin(t)**2,(d+fold)*cos(t)]
    })
    // A pair of small tongs rides in the side pouch.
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
          [x-.022,y,z+.013,.011]],7)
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
      [1.406,.048,.039,0,.237],[1.417,.044,.04,0,.237],[1.428,.035,.035,0,.234],
      [1.456,.025,.027,0,.223],[1.49,.017,.019,0,.213]])
    loft('hair',28,[[1.303,.147,.15],[1.394,.226,.216],[1.539,.247,.236],
      [1.652,.25,.243],[1.733,.225,.211],[1.784,.153,.158],[1.803,.065,.077]],
      ([x,y,z],a,i)=>{
        const wave=.009*sin(9*a+19*y)+.005*cos(6*a-y*16)
        return [x+wave*sin(a),y+max(0,cos(a))**1.4*[.354,.306,.196,.122,.05,.014,0][i],z-.034+wave*cos(a)]
      })
    loft('beard',44,[[1.216,.044,.046,0,.156],[1.232,.084,.085,0,.132],
      [1.257,.129,.119,0,.116],[1.282,.158,.143,0,.104],[1.304,.179,.161,0,.075],
      [1.327,.197,.161,0,.055],[1.347,.196,.154,0,.056]],([x,y,z],a,i)=>{
        const t=i/6,f=cos(a),rise=.092*sin(a)**4+.033*sin(2*a)**2+.061*max(0,-f)
        const r=.004*sin(16*a+14*y)+.002*cos(25*a-13*y)
        return [x+r*sin(a),y+t*rise-.046*t**3*max(0,f)**7,z+r*f]
      })
    for(const s of [-1,1]){
      oval('ear',[s*.219,1.445,.048],[.047,.061,.05],12,5,
        ([x,y,z])=>[x+s*(.2*(y-1.45)-.021*bell((z-.06)/.024)*bell((y-1.45)/.04)),y,z])
      const lock=(tag,rows,count=8)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      for(let i=0;i<4;i++){
        const a=1.69+i*.418,h=1.322+.029*sin(3*i+s)+.041*(i===0)
        const curl=(t,y,r,w)=>[r*sin(a+t),y,r*cos(a+t)-.034,w]
        lock('hair',[curl(-.08,1.62,.191,.044),curl(.04,1.524,.214,.066),
          curl(0,1.443,.214,.062),curl(-.12,h+.051,.203,.054),
          curl(-.044,h+.019,.221,.029),curl(.086,h+.009,.256,.003)])
      }
      lock('hair',[[.203,1.648,.081,.055],[.211,1.566,.089,.053],[.202,1.504,.105,.038],
        [.196,1.446,.109,.032],[.181,1.393,.115,.025]])
      lock('hair',[[.194,1.571,.104,.035],[.215,1.537,.107,.031],
        [.235,1.515,.084,.021],[.26,1.495,.056,.002]])
      lock('silver',[[.18,1.56,.143,.002],[.206,1.54,.143,.008],
        [.235,1.529,.13,.011],[.252,1.524,.096,.009],[.256,1.529,.066,.002]])
      lock('silver',[[.193,1.535,.139,.002],[.22,1.515,.134,.006],
        [.242,1.505,.115,.006],[.247,1.503,.088,.002]],7)
      lock('brow',[[.032,1.552,.218,.007],[.052,1.558,.213,.016],[.09,1.562,.2,.017],
        [.122,1.555,.181,.013],[.156,1.54,.15,.003]])
      lock('beard',[[.121,1.31,.157,.033],[.16,1.343,.126,.038],
        [.181,1.388,.112,.033],[.193,1.429,.103,.024],[.194,1.477,.102,.02]])
      lock('mustache',[[-.003,1.381,.24,.011],[.026,1.385,.242,.02],
        [.056,1.384,.233,.022],[.086,1.377,.22,.016],[.109,1.371,.207,.011],
        [.134,1.375,.192,.008],[.151,1.392,.177,.002]],12)
      lock('fringe',[[.029,1.746,.082,.049],[.071,1.778,.063,.05],[.122,1.793,.041,.043],
        [.17,1.787-.017*s,.042,.028],[.197,1.79-.019*s,.031,.016],[.225,1.802-.014*s,.025,.002]])
      lock('fringe',[[.028,1.698,.165,.039],[.07,1.749,.143,.059],
        [.124,1.751,.134,.058],[.19,1.714,.112,.051],[.23,1.672,.088,.042],
        [.269,1.675,.083,.025],[.284,1.697,.067,.003]])
      lock('hair',[[.167,1.725,.033,.044],[.224,1.686,.017,.052],
        [.25,1.633,-.022,.04],[.26,1.607,-.066,.023],[.285,1.622,-.086,.004]])
    }
    stem('fringe',10,[[.069,1.719,.143,.042],[.014,1.767,.136,.054],
      [-.054,1.786,.101,.051],[-.128,1.769,.069,.039],[-.19,1.77,.033,.021],[-.219,1.797,.013,.003]])
    stem('fringe',8,[[.034,1.736,.127,.034],[.025,1.786,.157,.04],
      [-.016,1.801,.16,.027],[-.059,1.812,.154,.016],[-.076,1.833,.153,.003]])
    // Seat each goggle on a tilted local axis that follows the forehead.
    loft('band',36,[[1.56,.268,.265],[1.568,.28,.281],[1.607,.281,.282],[1.615,.269,.265]],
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
          c=mix([213,129,92],[244,179,138],(y-1.268)*8)
          c=mix(c,[232,103,79],.61*bell((x-.132)/.056)*bell((y-1.429)/.034))
          if(z>.091){
            const dx=x-.093,dy=y-1.493,u=dx/.048,v=(dy-.032*dx)/.023
            const r=hypot(u,v*(v<0?1.53:1))
            c=mix(c,[160,81,56],.58*clamp((1.55-r)*1.92))
            if(r<1){
              const p=(dx+.005)/.026,q=(dy-.002)/.028,iris=hypot(p,q)
              let eye=mix([255,249,228],[174,124,98],(v-.15)*1.16)
              if(iris<1){
                eye=mix([64,36,19],[153,88,42],.21-.85*q+.08*sin(24*atan2(p,q)))
                eye=mix(eye,ink,(iris-.8)*5)
                eye=mix(eye,[29,17,14],(.63-hypot(p,(q-.046)*.89))*12)
                if(hypot(Math.sign(X)*(dx+.005)+.008,dy-.011)<.007||
                  hypot(Math.sign(X)*(dx+.005)-.01,dy+.006)<.003)
                  return [[255,255,250],[.53,.49,.42],1,0,.19,0]
              }
              return [eye,undefined,1,0,.22,0]
            }
            if(v>-.03&&r<1.12+.17*v)c=ink
            const crease=abs(dy+.009+.51*(dx-.05))
            if(dx>.044&&dx<.069&&crease<.002||dx>.052&&dx<.078&&abs(dy-.18*(dx-.05))<.002||
              x<.083&&abs(y-1.593-.003*cos(67*x))<.002)c=mix(c,[140,61,37],.38)
            if(dx>.015&&dx<.055)c=mix(c,[156,74,45],.52*bell((dy+.029-4*dx*dx)/.003))
            const lip=y-1.345-3.21*x*x,arc=1-(x/.087)**2
            const smile=bell((x-.082+.54*(y-1.376))/.004)*bell((y-1.374)/.031)
            c=mix(c,[157,71,46],.55*smile)
            if(arc>0){
              if(abs(lip)<.003+.018*arc)c=[85,33,24]
              if(lip>-.003*arc&&lip<.014*arc&&x<.074)
                return [[255,250,227],[.17,.15,.11],1,0,.39,0]
              if(abs(lip+.024*arc)<.005*arc)c=[217,113,85]
            }
          }
          ao-=.048+.33*clamp((y-1.546)*8)+.21*clamp((x-.139)*17)
          return [c,undefined,ao,0,.64,.13]
        }
        case 'nose':
          c=mix([240,167,118],[217,109,77],.75*bell((y-1.413)/.022))
          c=mix(c,[126,56,37],bell((x-.026)/.008)*bell((y-1.402)/.006))
          return [c,undefined,.96-.12*max(0,up),0,.56,.13]
        case 'ear':case 'skin':
          c=mix([238,163,119],[191,99,66],.38*clamp((.87-y)*5)+.16*w)
          if(tag==='ear')c=mix(c,[151,64,43],bell((z-.06)/.028)*bell((y-1.45)/.038))
          ao=1-.28*bell((y-.919+.56*(x-.405))/.04)
          return [c,undefined,ao,0,.66,.21]
        case 'silver':c=mix([87,67,56],[158,152,144],.75+.24*sin(643*y+251*x));break
        case 'brow':case 'hair':case 'fringe':case 'beard':case 'mustache':{
          const curve=tag==='fringe'?4.9*hypot(X-.021,y-1.54):
            tag==='mustache'||tag==='brow'?5*y+1.09*x+.04*cos(43*x):
            tag==='beard'?atan2(X,z-.05)+.064*sin(37*y+13*X):
            a+.14*sin(22*y+3*a)
          const strand=sin(42*curve+w)+.58*sin(97*curve+b)+.35*sin(168*curve+g)
          const glint=bell((y-1.699-.06*cos(a*2)-.005*strand)/.033)
          c=mix([76,48,32],[154,108,72],.38+.15*up+.166*strand+.21*glint+.08*b+.08*w)
          if(tag==='beard'){
            const fleck=bell((x-.06)/.052)*bell((y-1.267)/.03)*clamp(strand-.66)
            c=mix(c,[194,170,143],.41*fleck)
          }
          if(tag==='hair'&&x>.18&&z>.058){
            const silver=bell((y-1.524-.48*(z-.093))/.012)
            c=mix(c,[158,152,144],silver*(.73+.15*strand))
          }
          return [c,undefined,tag==='brow'?.69:1,0,.58,.19]
        }
        case 'glass':{
          const u=.91*(x-.097)-.415*(z-.199),v=y-1.696
          const edge=hypot(u/.053,v/.052)
          const gleam=bell((u+.017+.72*(v-.022))/.01)*bell((v-.021)/.027)
          c=mix([54,68,78],[182,209,218],.44-8*v+.15*sin(55*(u+v)))
          c=mix(c,[50,36,25],clamp((edge-.77)*6))
          return [mix(c,[255,255,251],gleam),[.037+.42*gleam,.031+.37*gleam,.004+.27*gleam],1,.23,.17,0]
        }
        case 'brass':
          c=[204,151,73]
          if(y>1.56&&z>.12){
            const depth=.415*(x-.097)+.318*(y-1.679)+.85*(z-.199)
            if(abs(depth-.031)<.007)c=[107,62,27]
            else if(depth<.022)c=[176,122,52]
          }
          return [c,[.031,.015,.002],.91+.17*up,.59,.31,.13]
        case 'vest':{
          const edge=z>0?x-opening(y):x
          c=mix([54,78,106],[102,130,162],.47+.17*up+.19*w+.18*b+.11*cos(15*a-9*y))
          ao=1-.3*bell(edge/.009)-.34*bell((X-strapX(y))/.075)
          if(abs(edge-.016)<.004)ao+=.24
          break
        }
        case 'shirt':case 'sleeve':case 'collar':case 'roll':{
          const t=y-.956+.55*(x-.39)
          c=mix([208,196,174],[244,236,218],.51+.18*up+.28*w+.14*b+.12*sin(14*a+8*y))
          ao=.85-.12*max(0,up)-.06*cos(13*a+7*y)
          if(tag==='collar')ao-=.19*bell((x-.085)/.014)+.08*clamp((.185-z)*20)
          if(tag==='roll')ao-=.27*bell(t/.007)+.22*bell((t+.036)/.007)
          if(z>.1&&x<.13&&y>1.07){
            const v=x-.6*(y-1.088)
            c=mix(c,[214,128,84],clamp(-v*180))
            ao-=.46*bell(v/.009)+.22*bell((x-.015)/.006)*clamp((1.119-y)*30)
          }
          if(tag==='shirt')ao-=.32*bell((x-opening(y))/.016)
          break
        }
        case 'apron':case 'strap':case 'bag':case 'tab':{
          c=mix([102,60,34],[164,104,62],.56+.21*up+.35*w+.21*b+.12*g)
          let d=.049-abs(X-strapX(y))*.73,u=y+.45*X
          if(tag==='apron'){
            d=y-.461-.071*sin(atan2(.65*X,z))**2
            u=.32*a
            ao=.89-.32*bell((y-.762)/.038)+.066*cos(9*a+3*y)
            const seam=abs(x-.163+.09*(y-.55))
            if(z<0&&seam<.013)ao*=seam<.006?.68:1.23
          }
          if(tag==='bag'){
            d=y-.59
            ao-=.36*bell((y-.72)/.016)
          }
          if(tag==='tab')d=.018-min(abs(y-1.108),abs(y-.919))
          if(tag==='strap'&&z>0){
            ao-=.22*bell((y-1.074)/.048)
            if(abs(X-strapX(y))<.008&&cos(157*(y-1.075))>.73&&y<1.19)ao*=.45
          }
          if(d<.006)ao*=.68
          if(abs(d-.012)<.0026&&cos(256*u)>-.14)c=[230,171,103]
          break
        }
        case 'pants':
          c=mix([33,38,48],[75,87,101],.47+.24*up+.17*sin(76*y+5*a)+.16*w)
          ao-=.44*clamp((y-.41)*6)
          break
        case 'sole':c=y<.029?[39,29,24]:[107,62,37];break
        case 'steel':return [[107,111,111],undefined,1,.67,.39,.26]
        case 'boot':{
          const toe=.984*z+.18*(x-.161)
          c=mix([62,37,29],[149,90,55],.37+.26*up+.24*w+.31*b+.15*bell((toe-.201)/.056))
          if(abs(y-.139-.13*z)<.013)c=[121,70,41]
          if(abs(toe-.146)<.005)ao*=.63
          ao-=.35*bell((y-.204)/.029)
          break
        }
        case 'keeper':case 'cuff':case 'band':case 'belt':
          c=mix([61,32,24],[137,76,42],.47+.24*up+.17*w+.12*b)
          if(tag==='belt'&&y>.76){
            if(z>.16&&cos(21*a)>.93&&abs(y-.811)<.008)c=ink
            if(z<0&&hypot(x-.141,y-.81)<.013)return [[194,137,61],undefined,1,.55,.34,.1]
            if(abs(y-.811)>.028)ao*=.76
          }
          if(tag==='cuff'&&abs(y-.242)>.018)ao=.71
          break
      }
      return [c,undefined,ao,0,.74,.42]
    }
    const mesh=finish('Cloudsmith Orin',options,paint)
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
        if(!detail.has(i))detail.set(i,layout.push(V.mul(mesh.points[i],3.5))-1)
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
    const order=['body','head','cloak','armL','forearmL','armR','forearmR','legL','shinL','legR','shinR']
    const anchors=order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      const parent=parts[joint.name].parent
      return {...joint,parent:parent ? order.indexOf(parent) : null}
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
      const smooth=clamp(t*t*(3-2*t))
      return kind==='shin'||kind==='forearm' ? .68*t+.32*smooth : smooth
    }
    model.meshes[0].weights=mesh.partTags.map((name,i)=>{
      const weights=[]
      let rest=1
      while(rest>0){
        const parent=parts[name].parent
        const w=parent?rest*influence(name,mesh.points[i]):rest
        if(w>0)weights.push([order.indexOf(name),w])
        rest-=w
        name=parent
      }
      return weights
    })
    return model
  }
  return {id:'cloudsmith_orin',name:'Cloudsmith Orin',seed:64,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
