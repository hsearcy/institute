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
    loft('tunic',28,[[.39,.282,.212],[.404,.294,.221],[.62,.237,.183],[.81,.168,.138],
      [.925,.169,.137],[1.044,.185,.143],[1.125,.194,.135],[1.155,.124,.089]],
      ([x,y,z],a)=>{
        const f=clamp((.81-y)*2.5),p=1+f*(.024*sin(9*a)+.013*cos(6*a))
        return [x*p,y+f*(.029*sin(a)**2+.005*sin(5*a)),z*p-.017*f]
      })
    loft('skin',14,[[1.085,.069,.073],[1.18,.072,.072],[1.255,.091,.093]])
    loft('collar',20,[[1.113,.108,.113],[1.137,.105,.111],[1.177,.09,.092]],
      ([x,y,z],a)=>[x,y-.059*max(0,cos(a))**10,z+.048*max(0,cos(a))**5])
    loft('belt',28,[[.773,.187,.16],[.78,.197,.173],[.836,.192,.17],[.844,.183,.158]])
    buckle(0,.81,.18,.041,.031,.009)
    // Wrap the apron around the skirt. The back panel swings from the belt.
    joint('cloak',[0,.82,-.145])
    for(const s of [-1,1]){
      const profile=[[.45,.293,.226,.96],[.47,.29,.224,.96],[.665,.235,.192,.94],
        [.812,.18,.15,.99],[.886,.198,.161,.96],[1.053,.204,.151,.8]]
      const arc=Array.from({length:12},(_,i)=>i/5.5-1)
      if(s>0)arc.reverse()
      sweep('apron',12,arc,(u,a,i,j)=>{
        const [y,r,d,angle]=profile[j<6?j:11-j],f=clamp((.81-y)*3),theta=u*angle
        const fold=.005*f*cos(8*theta+.4)+.008*bell((y-.85)/.09)*sin(11*theta)
        return [r*sin(theta),y+(f*.027+.006)*u*u+(s<0?.052*clamp((y-.86)*5):0),
          s*((d+fold)*cos(theta)-(j>=6?.024:0))-.014*f]
      })
      bind('body')
      stem('strap',7,[[s*.108,1.016,.129,.016,.01],[s*.11,1.037,.132,.025,.014],
        [s*.114,1.125,.107,.025,.015],[s*.119,1.157,.045,.025,.016],[s*.118,1.16,-.029,.025,.015],
        [s*.114,1.132,-.098,.026,.013],[s*.108,1.078,-.127,.026,.012]])
      oval('brass',[s*.108,1.044,.146],[.016,.016,.011],10,4)
      // Deep rounded pockets curve up at the outer corners.
      loft('pocket',16,[[.532,.038,.02],[.542,.068,.044],[.573,.084,.058],[.651,.088,.064],[.665,.091,.068],[.674,.089,.065]],
        ([x,y,z],a)=>[s*.126+.91*x+.41*s*z,y+.011*sin(a)**2,.166+.91*z-.41*s*x-.14*(y-.6)])
    }
    loft('bib',12,[[.886,.018,.008],[.914,.08,.013],[.997,.084,.015],[1.004,.08,.013]],
      ([x,y,z],a)=>[x,y,z+.159-2*x*x])
    for(const [x,y,z] of [[-.17,.778,.14],[-.105,.747,.173]]){
      loft('glass',10,[[y-.11,.028,.026,x,z-.006],[y-.069,.034,.03,x,z],
        [y-.048,.021,.021,x,z],[y-.029,.02,.02,x,z],[y-.026,.026,.026,x,z],[y-.013,.026,.026,x,z]])
      loft('cork',11,[[y-.014,.019,.019,x,z],[y,.022,.022,x,z]])
    }
    for(const [x,y,z] of [[.1,.685,.192],[.149,.688,.169],[.184,.693,.139],[.136,.707,.148]])
      oval('berry',[x,y,z],[.026,.027,.026],8,5)
    for(const s of [-1,1])stem('leaf',6,[[.139,.701,.161,.009],[.14+s*.029,.73,.16,.021],[.14+s*.053,.75,.158,.002]])
    const angle=.86
    const bag=([x,y,z])=>[.229+x*cos(angle)+z*sin(angle)-.28*(y-.703),y+.2*x,.091-x*sin(angle)+z*cos(angle)]
    const shape=([x,y,z],a)=>bag([x/max(.001,abs(sin(a)))**.54,y,z/max(.001,abs(cos(a)))**.54])
    loft('bag',16,[[.596,.066,.037],[.614,.088,.054],[.734,.084,.051],[.768,.077,.042]],shape)
    loft('flap',16,[[.682,.064,.049],[.697,.09,.063],[.771,.086,.058],[.781,.066,.038]],shape)
    loft('leather',6,[[.65,.015,.009,0,.057],[.718,.018,.012,0,.065]],bag)
    stem('leather',6,[[.16,.837,.071,.029],[.194,.815,.089,.032],[.223,.753,.099,.029]])
    buckle(...bag([0,.692,.076]),.021,.02,.005,angle,.2)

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
      const leg=(tag,rows,count=14)=>loft(tag,count,rows,([x,y,z],a)=>
        [x+.127*s+s*.207*z,y+(tag==='cuff'?.009*s*sin(a)-.006*cos(a):tag==='leather'?.023*cos(a):tag==='pants'?.009*sin(3*a+y*24)*bell((y-.31)/.06):0),z])
      leg('pants',[[.239,.082,.088],[.283,.103,.103],[.305,.092,.095],
        [.328,.104,.106],[.356,.102,.105],[.401,.095,.105],[.55,.095,.105],[.667,.097,.099]])
      leg('cuff',[[.209,.082,.082],[.22,.094,.101],[.241,.095,.105],[.267,.097,.105],[.285,.091,.094]])
      leg('sole',[[0,.081,.139,0,.048],[.01,.092,.15,0,.048],[.029,.093,.151,0,.048],[.04,.085,.147,0,.048]])
      leg('boot',[[.029,.089,.147,0,.048],[.057,.09,.148,0,.048],[.082,.084,.137,0,.041],[.103,.077,.118,0,.028],
        [.127,.073,.091,0,.006],[.158,.068,.079],[.21,.076,.083],[.241,.08,.085]])
      leg('leather',[[.091,.089,.093,0,.016],[.135,.078,.08,0,.006]])
      buckle(.217*s,.119,.068,.022,.017,.006,1.11*s,-.6*s)
    }
    joint('head',[0,1.187,0])
    bind('portrait')
    loft('face',44,[[1.19,.021,.037,0,.098],[1.199,.073,.091,0,.081],[1.217,.117,.135,0,.061],
      [1.24,.147,.16,0,.047],[1.26,.169,.173,0,.04],[1.283,.181,.184,0,.033],
      [1.305,.189,.188,0,.029],[1.329,.194,.192,0,.025],[1.351,.196,.197,0,.021],
      [1.375,.198,.2,0,.018],[1.402,.201,.203,0,.014],[1.427,.204,.203,0,.012],
      [1.465,.206,.203,0,.01],[1.53,.194,.19],[1.576,.159,.151]],
      ([x,y,z])=>[x,y,z+clamp(z*8)*(.017*bell((abs(x)-.117)/.075)*bell((y-1.302)/.046)
        +.015*bell((abs(x)-.093)/.06)*bell((y-1.373)/.043)
        +.012*bell(x/.035)*bell((y-1.322)/.039)+.01*bell(x/.062)*bell((y-1.268)/.021))])
    bind('head')
    oval('nose',[0,1.309,.22],[.031,.024,.029],16,6)
    oval('hair',[0,1.402,-.064],[.229,.22,.214],24,10,
      ([x,y,z])=>[x*(1-.1*clamp((1.332-y)*9)),min(y,1.484+.36*z),z+.024*clamp((y-1.29)*11)])
    for(const s of [-1,1]){
      oval('ear',[s*.19,1.336,.035],[.046,.058,.052],12,6,
        ([x,y,z])=>[x-.017*s*bell((y-1.342)/.034)*bell((z-.041)/.027),y,z+.52*(.19-s*x)])
      stem('brow',8,[[s*.044,1.439,.209,.004],[s*.055,1.447,.206,.012],
        [s*.084,1.455,.197,.013],[s*.108,1.456,.184,.011],[s*.131,1.452,.17,.009],[s*.156,1.437,.145,.002]])
      stem('lock',10,[[s*.153,1.487,.105,.046],[s*.19,1.462,.112,.049],
        [s*.197,1.431,.109,.042],[s*.193,1.394,.102,.032],[s*.184,1.356,.107,.017],[s*.176,1.328,.108,.002]])
      // Three strands cross over and under each other in a figure eight.
      for(let i=0;i<3;i++){
        loft('plait',7,Array.from({length:20},(_,j)=>{
          const f=j/19,phase=2*PI*(i/3+f*1.07),root=clamp((f-.9)*10)
          const r=(.031+.036*f)*(1-.56*root)
          const x=.262-.105*f+.6*r*sin(phase)-.022*root
          return [1.082+.262*f+.022*root,.69*r,.79*r,s*x,-.113+.41*r*sin(2*phase)]
        }))
      }
      stem('tie',10,[[s*.252,1.101,-.108,.04],[s*.256,1.094,-.108,.043],
        [s*.265,1.078,-.108,.041],[s*.271,1.07,-.108,.035]])
      stem('plait',10,[[s*.267,1.085,-.108,.026],[s*.279,1.055,-.111,.039],
        [s*.295,1.028,-.116,.045],[s*.313,1.014,-.12,.033],[s*.334,1.007,-.128,.018],[s*.353,1.012,-.138,.003]])
    }
    stem('lock',12,[[.063,1.539,.129,.05],[.017,1.542,.161,.056],[-.032,1.534,.18,.052],
      [-.077,1.52,.181,.051],[-.126,1.499,.164,.046],[-.164,1.475,.145,.038],
      [-.198,1.45,.141,.024],[-.233,1.431,.134,.003]])
    stem('lock',10,[[.056,1.54,.15,.046],[.043,1.527,.185,.038],[.025,1.503,.206,.031],
      [.004,1.486,.217,.023],[-.02,1.47,.223,.013],[-.044,1.46,.224,.002]])
    stem('lock',12,[[.058,1.536,.147,.046],[.095,1.516,.144,.059],[.128,1.487,.14,.055],
      [.161,1.454,.133,.045],[.191,1.428,.118,.034],[.214,1.405,.099,.02],[.224,1.37,.074,.002]])

    // Roll the brim down at the edge, keeping the brow visible from the front.
    const tilt=(x,z)=>.35*z-.018*x+.021*max(0,z/.42)**3
    const hat=([x,y,z])=>[x,y+tilt(x,z),z-.026]
    loft('straw',45,[[1.46,.208,.225],[1.459,.294,.315],[1.444,.36,.381],
      [1.429,.394,.414],[1.435,.406,.423],[1.448,.4,.416],[1.464,.354,.376],
      [1.48,.293,.314],[1.482,.229,.245],[1.568,.221,.231],[1.629,.208,.215],
      [1.679,.171,.178],[1.717,.117,.121],[1.739,.057,.06],[1.743,.022,.024]],hat)
    loft('ribbon',32,[[1.482,.236,.249],[1.488,.242,.255],[1.52,.24,.25],
      [1.554,.236,.246],[1.563,.226,.236]],hat)
    const flower=[.185,1.614,.176]
    const petal=(u,v,d,r,h)=>[flower[0]+.8*u+.6*d,flower[1]+v,flower[2]-.6*u+.8*d,r,h]
    for(let i=0;i<9;i++){
      const a=i*2*PI/9
      stem('petal',7,[[.012,.007,.01],[.038,.004,.02],[.057,.006,.021],[.069,.011,.015],[.074,.015,.006]].map(([l,d,r])=>
        petal(l*sin(a),l*cos(a),d,r,r*.66)))
    }
    for(const v of [-1,1])stem('leaf',7,[petal(.024,0,-.01,.014),petal(.08,-.02+v*.017,-.022,.029),
      petal(.108,-.024+v*.026,-.028,.023),petal(.135,-.027+v*.039,-.033,.002)])
    oval('pollen',petal(0,0,.02),[.027,.027,.021],12,5)
    const ink=[52,23,18],chestnut=[99,38,22]
    function paint(tag,[X,y,z],n,w,b,g) {
      const x=abs(X),a=atan2(X,z),h=y+.011*w+.004*b
      let c,ao=1
      switch(tag){
        case 'face': {
          const dx=x-.091,dy=y-1.373,u=dx/.05,v=(dy-.06*dx)/.041
          c=mix([230,144,103],[244,181,141],clamp((y-1.18)*8))
          c=mix(c,[242,115,98],.59*bell((x-.124)/.064)*bell((y-1.302)/.044))
          if(z>.1){
            const r=hypot(u,v*(v<0?1.2:1))
            c=mix(c,[175,86,56],.64*clamp((1.42-r)*2))
            const lash=u>.78&&u<1.37&&abs(v-.42-.55*(u-.94))<.32*(1.37-u)
            if((r<1.16&&v>.08&&r>.92)||lash||r<1.06&&u>.79)c=ink
            else if(r<1){
              const q=(dx+.005)/.034,l=(dy-.001)/.036,rim=hypot(q,l)
              c=mix([255,248,234],[208,161,135],v*1.22)
              if(rim<1.06){
                c=mix([65,30,16],[176,107,50],.21-.7*l+.08*sin(29*atan2(q,l)))
                c=mix(c,ink,(rim-.83)*5)
                c=mix(c,[37,18,15],(1-hypot(q/.665,(l-.046)/.732))*13)
                if(hypot(Math.sign(X)*q+.38,l-.4)<.21||hypot(Math.sign(X)*q-.41,l+.39)<.108)
                  return [[255,255,250],[.45,.43,.41],1,0,.23,0]
              }
              return [c,undefined,1,0,.31,0]
            }
            const lip=y-1.259-3.5*x*x
            if(x<.067){
              const arc=1-(x/.067)**2
              c=mix(c,[198,76,58],clamp((.015*arc-abs(lip+.006))*174))
              c=mix(c,[102,37,26],clamp((.002+.008*arc-abs(lip))*420))
              if(lip>.002&&lip<.007*arc&&x<.046)c=[255,226,192]
            }
            c=mix(c,[131,55,35],clamp((.007-hypot(x-.065,y-1.274))*300))
          }
          ao=1-.49*clamp((y-1.394)*8)-.16*clamp((x-.139)*14)-.15*bell((y-1.286)/.013)*bell(x/.028)
          return [c,undefined,ao,0,.66,.12]
        }
        case 'nose':
          c=mix([242,170,130],[230,116,83],clamp((1.32-y)*27))
          c=mix(c,[152,63,43],.83*bell((x-.015)/.006)*bell((y-1.298)/.004))
          return [c,undefined,1,0,.54,.12]
        case 'skin':case 'ear':
          c=mix([238,167,125],[226,138,98],clamp((.74-y)*6))
          if(tag==='ear')c=mix([234,145,104],[156,61,43],bell((x-.21)/.016)*bell((y-1.343)/.031))
          ao=y>1.08&&tag==='skin'?.75:1-.34*bell((y-.856+.62*(x-.3))/.039)
          return [c,undefined,ao,0,.66,.12]
        case 'brow':return [chestnut,undefined,1,0,.61,.14]
        case 'hair':case 'lock':case 'plait': {
          const plait=tag==='plait'
          const strand=tag==='hair'?41*a+24*X*sin(16*y):
            plait?196*x+91*y+2.1*sin(73*y+16*x):33*a-134*y+14*sin(3*a)
          const glint=bell((y-1.478+.026*sin(a*4))/.025)
          c=mix([86,34,19],[171,84,46],.37+.24*n[1]+.124*sin(strand+w)+.055*cos(2*strand)+.06*b+.23*glint+(plait?.14:0))
          ao=1-.45*clamp((y-1.453)*12)-.26*bell((y-1.079)/.028)
          if(plait)ao*=.87+.22*abs(n[2])+.07*sin(80*y+2.9*sin(40*x+18*y))
          return [c,undefined,ao,0,.56,.21]
        }
        case 'straw': {
          const r=hypot(X,z+.026),theta=atan2(X,z+.026)
          const rise=y-tilt(X,z+.026)-1.483
          const t=rise>.009?.23*atan2(r,rise-.033):r
          const row=2*PI*t/.034
          const weave=cos(51*theta+3.2*sin(row*.5))
          c=mix([145,92,46],[227,175,97],.55+.105*weave-.19*cos(row)+.08*g+.055*b)
          ao=1-.31*bell((r-.229)/.043)*bell((rise-.014)/.04)-.14*clamp(-n[1])
          return [c,undefined,ao,0,.85,.26]
        }
        case 'ribbon':{
          const v=y-tilt(X,z+.026)
          c=mix([39,86,77],[114,160,139],.58+.15*sin(74*v)+.1*b)
          if(abs(v-1.522)>.029)ao=.79
          break
        }
        case 'petal':c=mix([219,156,76],[247,235,207],hypot(X-flower[0],y-flower[1])*20);break
        case 'pollen':return [[251,168,29],[.03,.01,0],1,0,.56,.7]
        case 'leaf':c=mix([56,95,43],[155,181,65],.54+.43*n[1]);break
        case 'tunic':case 'collar':case 'sleeve':case 'roll': {
          const hem=y-.39-.029*sin(a)**2-.005*sin(5*a)
          c=mix([52,94,88],[132,159,139],.44+.24*n[1]+.16*b+.12*cos(10*a+5*h)+(tag==='roll'?.2:0))
          if(tag==='tunic'){
            ao=1-.31*bell((y-.79)/.057)-.28*clamp((y-1.072)*12)-.23*bell((y-.45-.58*x*x)/.023)*clamp((abs(z)-.09)*20)
            if(abs(hem-.021)<.004&&sin(80*a)>.04)c=[44,81,70]
            if(hem<.009)ao=.82
          }
          if(tag==='sleeve')ao=1-.34*bell((y-.94+.62*(x-.243))/.023)-.18*bell((x-.139)/.035)
          if(tag==='roll')ao=1-.28*bell((y-.881+.64*(x-.281))/.01)-.13*bell((y-.851+.64*(x-.3))/.008)
          if(tag==='collar'){
            ao=.87
            if(z>.095&&abs(y-1.107-1.02*x)<.003)c=[39,72,66]
            if(z>.13&&abs(hypot(x-.014,1.55*(y-1.067-.39*x))-.012)<.004)c=[128,72,39]
          }
          break
        }
        case 'apron':case 'strap':case 'bib':case 'pocket': {
          c=mix([134,65,42],[199,115,78],.6+.15*n[1]+.07*b+.06*sin(13*a+6*h))
          const edge=y-.45-.04*x*x/.063
          const hem=tag==='apron'?min(edge,(z>0?1.053:1.096)-y):
            tag==='pocket'?min(.674-y+.011*((x-.127)/.078)**2,y-.532-.026*((x-.142)/.072)**2):
            tag==='bib'?min(1.004-y,y-.883-.4*x,.084-x):.026-abs(x-.112)
          if(tag==='apron'){
            ao=1-.32*bell((y-.789)/.05)-.21*bell((y-.842)/.038)
            ao-=.17*bell((y-.85-.18*x-.012*sin(16*a))/.017)*bell(x/.11)
            if(z>0)ao-=.24*bell((x-.113)/.028)*bell((y-1.03)/.023)+.32*bell((x-.128)/.087)*bell((y-.566)/.084)+.25*bell(x/.087)*bell((y-.924)/.043)
          }
          if(tag==='strap')ao*=.8-.35*bell((y-1.04)/.022)
          if(tag==='pocket')ao*=1-.29*clamp((y-.655)*65)*clamp((.217-z)*65)-.16*bell((y-.542)/.024)
          if(hem<.005)ao*=.79
          if(abs(hem-.017)<.0024&&cos(246*X+155*y+99*z)>-.17)c=[126,56,34]
          break
        }
        case 'brass':return [[183,127,56],[.024,.009,.002],.88+.2*n[1],.63,.3,.12]
        case 'berry':return [X>.162?[92,39,75]:[187,49,58],undefined,.92+.23*n[1],0,.3,.15]
        case 'glass':{
          const v=(x>.14?.778:.747)-y
          c=mix([125,147,146],x>.14?[131,55,113]:[15,144,144],clamp((v-.057)*175))
          const gleam=bell((x-(x>.14?.182:.12))/.005)*bell((v-.073)/.022)
          return [mix(c,[249,253,255],gleam),[.01,.023,.02],1,0,.16,.04]
        }
        case 'cork':c=[170,102,53];break
        case 'pants':case 'cuff':
          c=mix([171,127,84],[243,217,173],.64+.24*n[1]+.125*b)
          ao=1-.49*clamp((y-.307)*11)-.29*bell((y-.292-.012*sin(a*4))/.013)
          if(tag==='pants'&&abs(x-.225)<.01&&abs(z)<.002)ao*=.81
          break
        case 'sole':c=y>.022?[106,55,32]:[53,29,23];break
        case 'belt':case 'leather':case 'bag':case 'flap':case 'boot':case 'tie': {
          c=mix([64,32,21],[147,83,47],.43+.18*n[1]+.085*b+.055*sin(88*h))
          if(tag==='belt'){
            ao=1-.42*bell((y-.78)/.006)-.3*bell((y-.837)/.005)-.38*bell(x/.055)*clamp(z*10)
            if(z>0&&cos(16*a)>.944&&abs(y-.81)<.006)c=[46,22,19]
          }
          if(tag==='tie')ao=.83+.17*cos(556*(y+.55*x))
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
    const mesh=finish('Merchant Pippa',options,paint)
    if(!options)return mesh
    // Allocate extra texels to the face for lashes, irises and catchlights.
    const {unwrap}=require('@shapeshift-labs/ink-studio/cli/glb-uv')
    const layout=mesh.points.map((p,i)=>mesh.partTags[i]==='portrait'?V.mul(p,2.5):p)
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
