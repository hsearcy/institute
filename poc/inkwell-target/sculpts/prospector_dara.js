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
    joint('body',[0,.8,0])
    loft('pants',20,[[.604,.169,.103],[.655,.205,.135],[.73,.207,.146],[.812,.168,.125]])
    loft('shirt',25,[[.774,.153,.128],[.9,.159,.135],[1.018,.178,.153],
      [1.096,.184,.14],[1.145,.151,.111],[1.169,.077,.078]])
    loft('skin',14,[[1.085,.069,.073],[1.18,.072,.072],[1.255,.091,.093]])
    // Follow both edges of the open vest from the hem to the shoulders.
    const panels=[[.659,.234,.164,.38],[.674,.235,.168,.37],[.787,.182,.148,.28],
      [.843,.179,.149,.26],[.9,.18,.154,.27],[1.019,.207,.175,.33],
      [1.096,.204,.16,.38],[1.15,.175,.124,.52],[1.171,.126,.091,.74]]
    sweep('vest',48,panels,([y,w,d,gap],a,i,j)=>{
      const inner=j>=24,t=(inner?47-j:j)/23
      const u=gap+(2*PI-2*gap)*t,r=inner?.74:1
      return [w*r*sin(u),y+(i<2?.035*sin(u)**2:0),d*r*cos(u)]
    })
    const round=t=>Math.sign(t)*abs(t)**.48
    for(const s of [-1,1]){
      const pocket=(tag,rows)=>sweep(tag,10,rows,([y,w,d,h],a)=>{
        const u=w*round(sin(a)),v=h+d*round(cos(a))
        return [s*(.121+.53*v)+.85*u,y+.21*abs(u),.13+.85*v-s*.53*u]
      })
      pocket('patch',[[.914,.031,.01,-.008],[.928,.05,.014,-.004],[1.005,.052,.016,.003]])
      pocket('lid',[[.968,.016,.012,.019],[.975,.05,.014,.016],[1.011,.054,.013,.011]])
      oval('brass',[s*.138,.984,.16],[.012,.012,.009],8,4)
      loft('hip',10,[[.706,.028,.016],[.72,.062,.023],[.787,.063,.021]],
        ([x,y,z])=>[s*.149+.66*x+s*.75*z,y+.16*s*x,.111+.66*z-.75*s*x])
      loft('collar',8,[[1.049,.005,.006,s*.097,.164],[1.106,.046,.015,s*.087,.139],
        [1.151,.041,.016,s*.07,.099],[1.184,.018,.01,s*.069,.039]],
        ([x,y,z])=>[x,y,z-.32*(s*x-.09)])
    }
    loft('collar',16,[[1.133,.107,.104],[1.185,.091,.09]],
      ([x,y,z],a)=>[x,y-.064*max(0,cos(a))**6,z-.02*max(0,cos(a))**4])
    for(const y of [.869,.929,.989])oval('button',[0,y,.141+.15*(y-.9)],[.01,.011,.008],8,3)
    stem('brass',6,[[-.097,1.068,.17,.004],[-.087,1.12,.154,.005]])
    stem('brass',6,[[-.116,1.101,.155,.002],[-.09,1.11,.16,.007],[-.068,1.097,.169,.003]])
    loft('belt',28,[[.773,.187,.16],[.78,.197,.173],[.836,.192,.17],[.844,.183,.158]])
    buckle(0,.81,.18,.041,.031,.009)
    const angle=.86
    const bag=([x,y,z])=>[.229+x*cos(angle)+z*sin(angle)-.28*(y-.703),y+.2*x,.091-x*sin(angle)+z*cos(angle)]
    const shape=([x,y,z],a)=>bag([x/max(.001,abs(sin(a)))**.54,y,z/max(.001,abs(cos(a)))**.54])
    loft('bag',16,[[.596,.066,.037],[.614,.088,.054],[.734,.084,.051],[.768,.077,.042]],shape)
    loft('flap',16,[[.682,.064,.049],[.697,.09,.063],[.771,.086,.058],[.781,.066,.038]],shape)
    loft('leather',6,[[.65,.015,.009,0,.057],[.718,.018,.012,0,.065]],bag)
    stem('leather',6,[[.16,.837,.071,.029],[.194,.815,.089,.032],[.223,.753,.099,.029]])
    buckle(...bag([0,.692,.076]),.021,.02,.005,angle,.2)

    joint('cloak',[-.14,.81,-.114])
    loft('scarf',12,[[.458,.017,.009,-.242,-.169],[.514,.069,.013,-.218,-.168],
      [.65,.074,.016,-.178,-.156],[.765,.052,.019,-.149,-.124],[.81,.023,.014,-.131,-.106]],
      ([x,y,z],a)=>[x,y+.023*sin(a),z+.013*sin(3*a+7*y)-.46*(x+.18)])
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.178,1.062,0])
      const arm=(tag,rows,count=8)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      joint('forearm'+side,[s*.266,.904,0],'arm'+side)
      arm('sleeve',[[.126,1.115,0,.052],[.153,1.084,0,.079],[.184,1.052,0,.082],
        [.205,1.008,0,.081],[.225,.959,0,.073],[.257,.917,0,.079],[.287,.873,.004,.072]],12)
      arm('roll',[[.236,.946,0,.077],[.251,.927,0,.095],[.267,.901,.004,.094],
        [.286,.871,.006,.089],[.297,.855,.008,.085],[.305,.843,.01,.067]],14)
      arm('skin',[[.276,.89,0,.054],[.303,.845,.006,.053],[.335,.795,.016,.045],
        [.365,.752,.026,.037],[.379,.731,.031,.038],[.397,.702,.034,.039,.052],
        [.408,.684,.035,.028,.051],[.415,.674,.036,.018,.041]],12)
      arm('skin',[[.391,.716,.049,.02],[.387,.698,.059,.025],[.38,.675,.07,.022],
        [.373,.646,.082,.016],[.372,.636,.082,.012],[.372,.631,.082,.005]],9)
      for(let i=0;i<4;i++){
        const z=-.003+.025*i,y=.575+.006*(i-2)**2,x=.462-.005*i
        arm('skin',[[x-.062,.706,z,.019,.014],[x-.032,.656,z,.023,.016],
          [x-.012,y+.038,z+.004,.018,.014],[x,y+.016,z+.008,.015,.013],
          [x,y+.006,z+.01,.012,.011],[x-.002,y,z+.01,.005,.005]],8)
      }
      joint('leg'+side,[s*.11,.65,0])
      joint('shin'+side,[s*.125,.352,.01],'leg'+side)
      const leg=(tag,rows,count=16)=>loft(tag,count,rows,([x,y,z],a)=>
        [x+.127*s+s*.207*z-s*.031*clamp((y-.34)*3),y+(tag==='cuff'?.009*s*sin(a)-.006*cos(a):tag==='pants'?.009*sin(3*a+y*24)*bell((y-.31)/.06):0),z])
      leg('pants',[[.239,.082,.088],[.283,.103,.103],[.305,.092,.095],
        [.328,.104,.106],[.356,.096,.099],[.401,.094,.102],[.55,.106,.113],[.664,.109,.12],[.734,.091,.107]])
      leg('cuff',[[.209,.082,.082],[.22,.094,.101],[.241,.095,.105],[.267,.097,.105],[.285,.091,.094]])
      leg('sole',[[0,.081,.139,0,.048],[.01,.092,.15,0,.048],[.029,.093,.151,0,.048],[.04,.085,.147,0,.048]])
      leg('boot',[[.029,.089,.147,0,.048],[.057,.09,.148,0,.048],[.082,.084,.137,0,.041],[.103,.077,.118,0,.028],
        [.127,.073,.091,0,.006],[.158,.068,.079],[.21,.076,.083],[.241,.08,.085]])
      for(let i=0;i<3;i++){
        const y=.109+.033*i,z=[.136,.091,.084][i]
        for(const d of [-1,1])stem('lace',5,[-1,0,1].map(t=>{
          const v=z-[.03,.023,.021][i]*t*t-[.029,.011,0][i]*d*t
          return [s*(.127+.207*v)+.045*t,y+.016*d*t,v,.006]
        }))
      }
    }
    joint('head',[0,1.187,0])
    bind('portrait')
    loft('face',62,[[1.19,.021,.037,0,.098],[1.199,.073,.091,0,.081],[1.217,.117,.135,0,.061],
      [1.24,.147,.16,0,.047],[1.26,.169,.173,0,.04],[1.283,.181,.184,0,.033],
      [1.305,.189,.188,0,.029],[1.329,.194,.192,0,.025],[1.351,.196,.197,0,.021],
      [1.375,.198,.2,0,.018],[1.402,.201,.203,0,.014],[1.427,.204,.203,0,.012],
      [1.465,.206,.203,0,.01],[1.53,.194,.19],[1.576,.159,.151]],
      ([x,y,z])=>[x,y,z+clamp(z*8)*(.017*bell((abs(x)-.117)/.075)*bell((y-1.302)/.046)
        +.015*bell((abs(x)-.093)/.06)*bell((y-1.373)/.043)
        +.012*bell(x/.035)*bell((y-1.322)/.039)+.01*bell(x/.062)*bell((y-1.268)/.021))])
    bind('head')
    oval('nose',[0,1.309,.22],[.027,.02,.026],16,6)
    oval('hair',[0,1.402,-.064],[.229,.22,.214],30,12,
      ([x,y,z])=>[x*(1-.1*clamp((1.332-y)*9)),min(y,1.484+.36*z),z+.024*clamp((y-1.29)*11)])
    oval('bun',[0,1.244,-.23],[.145,.112,.116],22,10,([x,y,z],a)=>{
      const curl=.009*sin(7*a+26*y)
      return [x+curl*sin(a),y,z+curl*cos(a)]
    })
    // Tuck the gathered locks into a coil at the nape.
    for(const s of [-1,1]){
      stem('lock',8,Array.from({length:14},(_,i)=>{
        const t=i/13,a=PI*(s*.5+1.32*t),r=.135-.104*t
        return [r*sin(a),1.244+.74*r*cos(a),-.25-.09*Math.sqrt(1-(1-t)**2),.009+.026*sin(PI*t)]
      }))
      oval('ear',[s*.19,1.336,.035],[.046,.058,.052],12,6,
        ([x,y,z])=>[x-.017*s*bell((y-1.342)/.034)*bell((z-.041)/.027),y,z+.52*(.19-s*x)])
      stem('brow',8,[[s*.044,1.439,.209,.004],[s*.055,1.447,.206,.012],
        [s*.084,1.455,.197,.013],[s*.108,1.456,.184,.011],[s*.131,1.452,.17,.009],[s*.156,1.437,.145,.002]])
      stem('lock',9,[[s*.153,1.487,.105,.046],[s*.19,1.462,.112,.049],
        [s*.197,1.431,.109,.042],[s*.193,1.394,.102,.032],[s*.18,1.35,.111,.019],
        [s*.185,1.31,.124,.01],[s*.202,1.286,.119,.002]])
      stem('lock',7,[[s*.198,1.397,.077,.021],[s*.194,1.344,.084,.016],[s*.198,1.306,.097,.014],
        [s*.203,1.262,.12,.011],[s*.211,1.233,.116,.008],[s*.205,1.201,.11,.005],[s*.198,1.189,.11,.002]])
      stem('lock',8,[[s*.192,1.412,-.066,.041],[s*.183,1.34,-.115,.045],
        [s*.141,1.288,-.164,.042],[s*.08,1.249,-.213,.022]])
    }
    stem('lock',12,[[.063,1.539,.129,.05],[.017,1.542,.161,.056],[-.032,1.534,.18,.052],
      [-.077,1.52,.181,.051],[-.126,1.499,.164,.046],[-.164,1.475,.145,.038],
      [-.198,1.45,.141,.024],[-.214,1.418,.106,.003]])
    stem('lock',10,[[.046,1.537,.184,.03],[.012,1.515,.203,.027],[-.035,1.49,.211,.019],
      [-.084,1.478,.204,.012],[-.129,1.463,.189,.008],[-.17,1.438,.162,.002]])
    stem('lock',12,[[.058,1.536,.147,.046],[.095,1.516,.144,.059],[.128,1.487,.14,.055],
      [.161,1.454,.133,.045],[.191,1.428,.118,.034],[.214,1.405,.099,.02],[.224,1.37,.074,.002]])

    // Lift the front edge above the eyes and pinch both sides of the crown.
    const tilt=(x,z)=>.24*z-.053*x+.23*x*x+.009*sin(12*x)*clamp((hypot(x,z)-.26)*8)
    const hat=([x,y,z],a)=>{
      const dent=bell((y-1.652)/.06)*bell((abs(min(a,2*PI-a))-.7)/.36)
      return [x-.038*dent*sin(a),y+tilt(x,z)-.015*dent,z-.024-.032*dent*cos(a)]
    }
    loft('canvas',52,[[1.474,.21,.224],[1.468,.302,.307],[1.449,.381,.375],
      [1.451,.403,.392],[1.459,.41,.398],[1.468,.405,.394],[1.468,.38,.375],
      [1.487,.301,.307],[1.497,.238,.246],[1.59,.231,.233],[1.653,.215,.214],
      [1.69,.19,.18],[1.699,.158,.145],[1.687,.125,.108],[1.658,.082,.07]],hat)
    loft('band',44,[[1.494,.241,.249],[1.501,.248,.257],[1.561,.244,.25],[1.569,.234,.24]],hat)
    for(const a of [-2.24,-.92,.12,1.47,2.92]){
      const x=.245*sin(a),z=.253*cos(a)
      stem('keeper',7,[[x,1.49,z],[x,1.574,z]].map(p=>[...hat(p,a),.017]))
    }
    const lamp=(d,r)=>[.113+.44*d,1.605+.08*d,.201+.895*d,r]
    stem('leather',22,[lamp(-.025,.054),lamp(.004,.067),lamp(.035,.066)])
    stem('brass',24,[lamp(.022,.061),lamp(.031,.069),lamp(.049,.068),lamp(.055,.06),lamp(.053,.05)])
    stem('lens',22,[lamp(.048,.052),lamp(.057,.049),lamp(.066,.036),lamp(.071,.015)])
    stem('brass',7,[[.022,1.593,.23,.009],[.071,1.601,.224,.012]])
    const ink=[47,22,19],chestnut=[78,37,26]
    function paint(tag,[X,y,z],n,w,b,g) {
      const x=abs(X),a=atan2(X,z),h=y+.011*w+.004*b
      let c,ao=1
      switch(tag){
        case 'face': {
          const dx=x-.091,dy=y-1.373,u=dx/.05,v=(dy-.06*dx)/.037
          c=mix([210,128,85],[231,162,121],clamp((y-1.18)*8))
          c=mix(c,[242,115,98],.71*bell((x-.124)/.064)*bell((y-1.302)/.044))
          if(z>.1){
            const r=hypot(u,v*(v<0?1.2:1))
            c=mix(c,[175,86,56],.64*clamp((1.42-r)*2))
            const lash=u>.78&&u<1.37&&abs(v-.42-.55*(u-.94))<.39*(1.37-u)
            if((r<1.16&&v>.08&&r>.92)||lash||r<1.06&&u>.79)c=ink
            else if(r<1){
              const q=(dx+.005)/.034,l=(dy-.001)/.036,rim=hypot(q,l)
              c=mix([255,248,234],[208,161,135],v*1.22)
              if(rim<1.06){
                c=mix([65,30,16],[214,139,53],.28-.78*l+.08*sin(29*atan2(q,l)))
                c=mix(c,ink,(rim-.83)*5)
                c=mix(c,[37,18,15],(1-hypot(q/.59,(l-.046)/.68))*13)
                if(hypot(Math.sign(X)*q+.38,l-.4)<.21||hypot(Math.sign(X)*q-.41,l+.39)<.108)
                  return [[255,255,250],[.45,.43,.41],1,0,.23,0]
              }
              return [c,undefined,1,0,.31,0]
            }
            const lip=y-1.257-2.8*x*x,arc=1-(x/.068)**2
            if(x<.068){
              c=mix(c,[190,74,57],(.026*arc-abs(lip+.004))*155)
              if(abs(lip)<.003+.015*arc)c=[94,32,22]
              if(lip<-.006&&lip>-.016*arc)c=[221,106,84]
              if(lip>-.001*arc&&lip<.013*arc&&x<.056)return [[255,249,231],undefined,1,0,.42,0]
            }
            c=mix(c,[131,55,35],clamp((.006-hypot(x-.067,y-1.27))*300))
          }
          ao=1-.49*clamp((y-1.394)*8)-.16*clamp((x-.139)*14)-.15*bell((y-1.286)/.013)*bell(x/.028)
          return [c,undefined,ao,0,.66,.12]
        }
        case 'nose':
          c=mix([231,155,111],[213,103,75],clamp((1.32-y)*27))
          c=mix(c,[152,63,43],.83*bell((x-.015)/.006)*bell((y-1.298)/.004))
          return [c,undefined,1,0,.54,.12]
        case 'skin':case 'ear':
          c=mix([225,148,106],[213,126,87],clamp((.74-y)*6))
          if(tag==='ear')c=mix([234,145,104],[156,61,43],bell((x-.21)/.016)*bell((y-1.343)/.031))
          ao=y>1.08&&tag==='skin'?.75:1-.34*bell((y-.856+.62*(x-.3))/.039)
          return [c,undefined,ao,0,.66,.12]
        case 'brow':return [chestnut,undefined,1,0,.61,.14]
        case 'hair':case 'lock':case 'bun':{
          const strand=tag==='bun'?31*atan2(X,z+.23)+111*y:tag==='hair'?41*a+24*X*sin(16*y):33*a-134*y+14*sin(3*a)
          const glint=bell((y-1.446+.026*sin(a*4))/.025)
          c=mix([44,20,20],[130,66,43],.36+.22*n[1]+.13*sin(strand+w)+.07*cos(2*strand)+.08*b+.25*glint)
          return [c,undefined,1-.38*clamp((y-1.453)*12),0,.53,.21]
        }
        case 'canvas':{
          const r=hypot(X,z+.024),rise=y-tilt(X,z+.024)
          c=mix([139,95,59],[217,191,145],.63+.31*w+.21*b+.09*g+.09*n[1])
          ao=1-.26*bell((r-.24)/.039)*bell((rise-1.52)/.072)-.12*clamp(-n[1])
          const seam=r+.01*cos(a)**2
          if(abs(seam-.395)<.003||seam>.407)ao*=.7
          if(abs(seam-.387)<.003&&sin(120*a)>0)c=[254,231,178]
          return [c,undefined,ao,0,.85,.35]
        }
        case 'band':case 'keeper':{
          const edge=abs(y-tilt(X,z+.024)-1.531)
          c=mix([73,39,26],[156,98,62],.39+.2*w+.1*b+(tag==='keeper'?.39:0))
          if(edge>.027)ao=.66
          else if(abs(edge-.022)<.0025&&cos(74*a)>0)c=[192,140,91]
          return [c,undefined,ao,0,.52,.29]
        }
        case 'lens':{
          const u=.895*(X-.113)-.44*(z-.201),v=y-1.61
          const core=clamp(1-hypot(u,v+.012)/.06)
          if(hypot(u+.018,v-.019)<.009||hypot(u-.023,v+.022)<.006)return [[255,253,225],[1,.96,.8],1,0,.14,0]
          return [mix([183,83,18],[255,221,112],core),[.19+.46*core,.038+.27*core,.008+.09*core],1,.12,.17,0]
        }
        case 'shirt':case 'collar':case 'sleeve':case 'roll':{
          c=mix([165,124,85],[248,234,207],.69+.21*n[1]+.12*b+.1*cos(10*a+5*h))
          if(tag==='shirt'){
            const neck=y-1.018-2.1*x
            if(z>0&&neck>0)return [[221,141,98],undefined,.95-.2*clamp((y-1.09)*13),0,.67,.1]
            if(y>1.018&&z>0)ao=1-.36*bell(neck/.011)-.16*bell((neck+.033)/.007)
            else if(x<.003||abs(x-.018)<.002)ao=.75
            ao*=1-.3*bell((y-.82)/.05)-.19*clamp((x-.03)*21)
          }
          if(tag==='sleeve')ao=1-.34*bell((y-.94+.62*(x-.243))/.023)-.18*bell((x-.139)/.035)
          if(tag==='roll')ao=1-.28*bell((y-.881+.64*(x-.281))/.01)-.13*bell((y-.851+.64*(x-.3))/.008)
          if(tag==='collar'&&z>.115)ao=1-.35*bell((x-.097+.72*(y-1.06))/.006)
          break
        }
        case 'vest':case 'patch':case 'lid':case 'hip':{
          c=mix([130,59,33],[212,141,89],.57+.18*n[1]+.21*w+.1*b+.065*sin(13*a+6*h))
          let edge
          if(tag==='vest'){
            const opening=.045+.25*max(0,y-.945)+.32*max(0,.78-y)
            edge=min(y-.66-.035*sin(a)**2,z>0?x-opening:abs(y-1.055+.3*x))
            ao=1-.34*bell((y-.81)/.051)-.19*bell((x-.12)/.06)*bell((y-.94)/.065)*clamp(z*15)
            if(z<0&&abs(x-.116)<.005)ao*=.7
          }else{
            const u=abs(.85*(x-.121)-.53*(z-.13))
            edge=tag==='hip'?min(.058-abs(.66*(x-.149)-.75*(z-.111)),y-.709):
              min(.052-u,y-(tag==='lid'?.966:.913)-.3*u)
            if(tag==='patch')ao=1-.49*bell((y-.976)/.023)
            if(tag==='lid')ao=1.08
          }
          if(edge<.005)ao*=.65
          if(abs(edge-.011)<.003&&cos(247*(X+y)+117*z)>-.18)c=[219,152,96]
          return [c,undefined,ao,0,.63,.44]
        }
        case 'brass':return [[186,123,47],[.031,.014,.002],.94+.17*n[1],.58,.29,.14]
        case 'button':c=[160,110,67];break
        case 'scarf':
          c=mix([131,40,27],[227,89,47],.52+.29*sin(96*x+24*y))
          if(abs(y-.526+1.19*(x-.217))<.006)c=[253,186,98]
          break
        case 'pants':case 'cuff':
          c=mix([79,70,53],[165,157,122],.48+.25*n[1]+.15*b+.1*w+(tag==='cuff'?.27:0))
          ao=1-.37*clamp((y-.56)*9)-.29*bell((y-.292-.012*sin(a*4))/.013)
          if(abs(y-.424+.26*abs(x-.13))<.004||abs(y-.339)<.004)ao*=.66
          if(abs(y-.412+.26*abs(x-.13))<.003&&sin(320*x)>0)c=[187,162,118]
          break
        case 'lace':c=[212,156,89];break
        case 'sole':c=y>.022?[106,55,32]:[53,29,23];break
        case 'belt':case 'leather':case 'bag':case 'flap':case 'boot': {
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
    const mesh=finish('Prospector Dara',options,paint)
    if(!options)return mesh
    // Allocate extra texels to the face for lashes, irises and catchlights.
    const {unwrap}=require('@shapeshift-labs/ink-studio/cli/glb-uv')
    const layout=mesh.points.map((p,i)=>mesh.partTags[i]==='portrait'?V.mul(p,3.1):p)
    const normals=mesh.faces.map(([a,b,c])=>V.norm(V.cross(V.sub(layout[b],layout[a]),V.sub(layout[c],layout[a]))))
    mesh.uvs=unwrap(layout,mesh.faces,normals,{size:2048,margin:.004}).uvs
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
        const w=parent?rest*clamp(influence(name,mesh.points[i])):rest
        if(w>0)weights.push([puppet.order.indexOf(name),w])
        rest-=w
        name=parent
      }
      return weights
    })
    return model
  }
  return {id:'prospector_dara',name:'Prospector Dara',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
