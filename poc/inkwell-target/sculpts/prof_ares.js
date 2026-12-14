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
    const brass=(x,y,z,r=.022)=>oval('brass',[x,y,z],[r,r,r*.61],6,3)
    joint('body',[0,.76,0])
    loft('shirt',10,[[.68,.151,.112],[.845,.147,.127],[1.02,.18,.149],[1.157,.172,.109],[1.226,.084,.078]])
    loft('pants',8,[[.62,.142,.096],[.687,.181,.129],[.849,.155,.119]])
    loft('belt',8,[[.798,.164,.132],[.807,.175,.146],[.87,.174,.146],[.881,.162,.132]])
    loft('scarf',13,[[1.165,.095,.103],[1.186,.104,.118],[1.224,.096,.098],[1.24,.103,.103],[1.278,.094,.095]],
      ([x,y,z],a)=>[x,y-.014*cos(a)+.007*sin(2*a),z+.014])
    // A rectangular buckle with rounded corners and a raised compass boss.
    function buckle(x,y,z,w,h,r,angle=0){
      const point=(u,v)=>[x+u*cos(angle),y+v,z-u*sin(angle),r]
      for(const s of [-1,1]){
        stem('brass',4,[point(-w-r*.5,s*h),point(w+r*.5,s*h)])
        stem('brass',4,[point(s*w,-h),point(s*w,h)])
      }
    }
    buckle(0,.84,.154,.041,.039,.008)
    oval('compass',[0,.84,.158],[.033,.033,.013],9,3)
    // Each half of the coat runs from the open front to the centre back vent.
    joint('cloak',[0,.885,-.06])
    const profile=[
      [1.228,.116,.114,.76],[1.174,.195,.137,.53],[1.04,.18,.168,.37],
      [.919,.174,.15,.38],[.838,.184,.15,.37],[.68,.226,.166,.345],
      [.433,.304,.218,.37],[.415,.295,.21,.38]
    ]
    for(const s of [-1,1]){
      const arc=Array.from({length:11},(_,i)=>i/10)
      if(s<0)arc.reverse()
      bind('panel')
      sweep('coat',16,arc,(t,a,i,j)=>{
        const [y,w,d,start]=profile[j<8?j:15-j]
        const vent=.048*clamp((.82-y)*2.5)
        const theta=start+(PI-vent-start)*t
        const f=clamp((.85-y)*2.4),pleat=.01*f*cos(8*theta+.4*s)-.025*(j>=8)
        return [s*(w+pleat)*sin(theta),y-(j===15 ? .029 : 0)+f*(.031*sin(theta)**2+.008*sin(5*theta)),
          (d+pleat)*cos(theta)-f*.023*max(0,-cos(theta))]
      })
      bind('body')
      // Folded notched lapel and a piped collar.
      const mirror=rows=>rows.map(([x,...row])=>[x*s,...row])
      loft('lapel',8,[[.958,.008,.012,.063,.148],[1.062,.045,.022,.1,.15],
        [1.108,.058,.025,.121,.133],[1.147,.044,.021,.107,.121],[1.208,.016,.012,.086,.099]],
        ([x,y,z],a,i)=>{
          const u=[.063,.1,.121,.107,.086][i]
          return [s*u+x-u,y,z-.61*s*(x-u)]
        })
      stem('piping',4,mirror([[.063,.962,.159,.006],[.18,1.107,.105,.007]]))
      stem('piping',4,mirror([[.18,1.107,.105,.007],[.136,1.143,.125,.007]]))
      stem('collar',6,mirror([[.164,1.154,.113,.014],[.129,1.184,.106,.046],
        [.12,1.208,.036,.05],[.105,1.213,-.067,.045],[.063,1.211,-.117,.041],[0,1.21,-.13,.036]]))
      for(const [x,y,z] of [[.096,.979,.138],[.108,.861,.127],[.119,.742,.135],[.134,.626,.144]])
        brass(s*x,y,z,.024)
      bind('cloak')
      const pocket=([x,y,z])=>[s*(.231-.32*(y-.574)+z*.835)+x*.55,y,.101-s*x*.835+z*.55]
      loft('pocket',7,[[.542,.057,.015],[.558,.075,.026],[.706,.071,.026],[.729,.063,.015]],pocket)
      loft('flap',7,[[.663,.054,.023,0,.017],[.678,.076,.029,0,.016],[.728,.075,.022,0,.012]],pocket)
      brass(...pocket([0,.688,.046]),.013)
      brass(s*.082,.883,-.174,.02)
    }
    bind('body')
    stem('tab',8,[[-.154,.882,-.074,.035],[-.103,.882,-.125,.041],[0,.882,-.145,.041],[.103,.882,-.125,.041],[.154,.882,-.074,.035]])
    const strap=[[-.121,1.219,.112,.028],[-.09,1.139,.161,.03],[-.018,1.034,.175,.029],
      [.058,.939,.17,.028],[.134,.843,.149,.028],[.218,.746,.119,.027],[.267,.662,.08,.026]]
    stem('strap',6,strap.map(row=>[...row,.013]))
    stem('strap',6,[[-.121,1.219,.12,.028,.014],[-.13,1.245,.033,.029,.013],
      [-.125,1.243,-.079,.028,.014],[-.088,1.167,-.147,.028,.015],[.014,1.019,-.18,.028,.014],
      [.106,.89,-.181,.028,.015],[.202,.77,-.091,.027,.014],[.292,.664,-.066,.026,.014]])
    brass(-.071,1.112,.18,.012)
    brass(.05,.951,.183,.012)

    // The field satchel sits diagonally across the left hip.
    const angle=1.23
    function bag([x,y,z]) {
      return [.291+cos(angle)*x+sin(angle)*z-.14*(y-.57),y+.09*x,.026-sin(angle)*x+cos(angle)*z]
    }
    const caseShape=([x,y,z],a)=>bag([x/max(.001,abs(sin(a)))**.54,y,z/max(.001,abs(cos(a)))**.54])
    loft('bag',12,[[.43,.096,.044],[.445,.123,.059],[.474,.131,.065],[.674,.123,.065],[.705,.109,.055]],caseShape)
    loft('lid',12,[[.566,.104,.063],[.586,.127,.076],[.687,.126,.074],[.716,.11,.057]],caseShape)
    loft('strap',5,[[.477,.018,.009,0,.066],[.5,.027,.013,0,.072],[.626,.019,.01,0,.076]],bag)
    buckle(...bag([0,.542,.088]),.027,.03,.006,angle)
    brass(...bag([0,.604,.086]),.012)
    loft('atlas',8,[[.668,.077,.019],[.69,.087,.023],[.815,.087,.023],[.824,.08,.019]],([x,y,z],a)=>
      bag([x/max(.001,abs(sin(a)))**.58-.032,y,z/max(.001,abs(cos(a)))**.58+.033]))
    for(const [x,h,z] of [[.308,.884,-.143],[.248,.855,.009]]){
      const base=[.281,.655,z*.42],top=[x,h,z]
      stem({scroll:top},10,[[...base,.033],[...mix(base,top,.9),.041],[...top,.045]])
    }
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.176,1.133,0])
      const arm=(tag,rows,count=7)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      joint('forearm'+side,[s*.305,.938,.006],'arm'+side)
      arm('sleeve',[[.144,1.167,0,.052],[.183,1.135,0,.079],[.224,1.063,0,.077],
        [.268,.994,.001,.07],[.29,.96,.004,.074],[.305,.938,.006,.076],
        [.324,.917,.009,.073],[.36,.867,.015,.07],[.382,.835,.022,.057]],9)
      arm('roll',[[.31,.931,.008,.072],[.319,.92,.009,.095],[.35,.881,.013,.092],
        [.37,.854,.017,.099],[.384,.837,.02,.081]],9)
      arm('skin',[[.35,.882,.017,.057],[.39,.82,.026,.053],[.432,.758,.043,.04],[.448,.733,.052,.04]])
      joint('hand'+side,[.44*s,.746,.048],'forearm'+side)
      arm('skin',[[.425,.769,.041,.039,.04],[.451,.726,.055,.043,.056],[.472,.681,.064,.034,.056],[.479,.667,.065,.026,.044]])
      arm('skin',[[.436,.718,.085,.021],[.429,.686,.113,.021],[.425,.666,.118,.013]],6)
      for(let j=0;j<4;j++){
        const z=.023+.027*j, y=.61+.009*(j-1.5)**2,spread=.011*(j-1.5)
        arm('skin',[[.467,.69,z,.019,.016],[.494,y+.025,z+.006+spread*.6,.016,.014],[.495,y,z+.011+spread,.009,.009]],5)
      }

      joint('leg'+side,[s*.108,.702,0])
      joint('shin'+side,[s*.123,.408,.009],'leg'+side)
      function leg(tag,rows){
        loft(tag,9,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
          ([x,y,z],a)=>[x+s*.09*max(0,z),y+(tag==='cuff'?.009*sin(a)*s-.008*cos(a):
            tag==='pants'?.008*sin(3*a+y*66):0),z])
      }
      leg('pants',[[.268,.082,.083,.139,0],[.332,.086,.092,.132,0],[.365,.104,.099,.13,0],
        [.393,.092,.093,.125,.005],[.419,.096,.101,.123,.008],[.458,.095,.099,.119,.009],
        [.53,.1,.105,.117,0],[.65,.104,.114,.103,0],[.746,.086,.089,.087,0]])
      leg('sole',[[0,.086,.15,.144,.047],[.011,.095,.163,.144,.047],[.039,.095,.163,.144,.047],[.047,.091,.156,.144,.047]])
      leg('boot',[[.032,.091,.154,.144,.047],[.067,.094,.161,.144,.047],[.105,.086,.147,.144,.04],
        [.131,.079,.115,.142,.024],[.163,.071,.084,.14,0],[.19,.077,.086,.14,0],
        [.229,.074,.087,.14,0],[.316,.091,.099,.136,0]])
      leg('band',[[.137,.081,.094,.14,.007],[.146,.088,.101,.14,.006],[.188,.083,.09,.14,.002],[.196,.078,.086,.14,.002]])
      leg('cuff',[[.254,.09,.095,.138,0],[.267,.113,.115,.137,0],[.324,.116,.116,.134,0],[.344,.103,.104,.133,0]])
      buckle(s*.194,.166,.089,.024,.021,.006,s*.62)
      for(const d of [-1,1])arm('lace',[[.12,.198+d*.01,.091,.005],[.16,.217-d*.009,.09,.005]],5)
    }
    joint('head',[0,1.274,0])
    const bell=t=>exp(-t*t)
    bind('portrait')
    loft('face',32,[[1.265,.057,.079,0,.073],[1.277,.099,.122,0,.059],[1.297,.135,.153,0,.048],
      [1.321,.17,.173,0,.04],[1.354,.195,.19,0,.032],[1.39,.211,.202,0,.024],
      [1.423,.219,.209,0,.018],[1.46,.224,.212,0,.014],[1.502,.226,.214,0,.009],
      [1.547,.227,.211,0,.005],[1.606,.219,.2],[1.674,.171,.155],[1.705,.108,.102]],
      ([x,y,z])=>[x,y,z+clamp(z*8)*(.015*bell((abs(x)-.112)/.08)*bell((y-1.401)/.036)
        +.012*bell((abs(x)-.092)/.051)*bell((y-1.46)/.036))])
    bind('head')
    oval('nose',[0,1.392,.227],[.032,.023,.027],10,4)
    for(const s of [-1,1]){
      oval('ear',[s*.216,1.396,.005],[.047,.063,.043],8,4)
      stem('brow',6,[[.039*s,1.526,.218,.009],[.054*s,1.528,.218,.016],[.103*s,1.541,.2,.014],
        [.131*s,1.539,.181,.011],[.163*s,1.519,.153,.003]])
    }
    // Keep a path with each lock so the painted grooves follow its curl.
    function lock(path,count=6) {
      stem({path},count,path)
    }
    oval('hair',[0,1.551,-.064],[.266,.26,.233],15,6)
    oval('hair',[.018,1.717,-.303],[.149,.153,.144],8,3)
    lock([[0,1.313,-.267,.012],[-.014,1.407,-.281,.054],[.013,1.525,-.283,.063],
      [.018,1.615,-.276,.054],[.013,1.71,-.272,.034]])
    lock([[.044,1.69,.155,.058],[.019,1.753,.067,.071],[.015,1.768,-.041,.073],
      [.024,1.756,-.162,.072],[.04,1.736,-.236,.049]],8)
    for(let i=0;i<7;i++){
      const a=i*2*PI/7
      lock([[.07,-.197,.054],[.13,-.271,.061],[.123,-.365,.064],[.075,-.427,.051],[.012,-.44,.033]]
        .map(([r,z,w],j)=>[.018+r*sin(a+.26*j),1.717+r*cos(a+.26*j),z,w]),7)
    }
    for(const s of [-1,1]){
      // Draw the hair up from the nape into the bun.
      for(let i=0;i<3;i++){
        const a=.54*i+.145
        lock([[s*.234*sin(a),1.293+.021*i,-.214*cos(a)-.04,.012],
          [s*.25*sin(a+.055),1.365+.016*i,-.218*cos(a+.055)-.042,.052],
          [s*.246*sin(a+.08),1.458+.013*i,-.236*cos(a+.08)-.032,.075],
          [s*.221*sin(a+.04),1.564+.014*i,-.25*cos(a+.04)-.036,.074],
          [s*.143*sin(a),1.652+.016*i,-.238,.059],[s*.06,1.717,-.288,.038]],6)
      }
      for(let i=0;i<3;i++){
        lock([[.059,1.655+.033*i,.155-.045*i,.059],
          [s*(.176-.033*i),1.59+.072*i,.125-.043*i,.076],
          [s*(.238-.05*i),1.531+.106*i,.007-.02*i,.065],
          [s*(.234-.047*i),1.546+.101*i,-.103,.067],
          [s*(.157-.023*i),1.618+.07*i,-.202,.063],[s*.067,1.717,-.245,.041]],7)
      }
      lock([[s*.194,1.553,.103,.046],[s*.211,1.471,.115,.048],[s*.192,1.396,.132,.039],
        [s*.176,1.349,.136,.031],[s*.195,1.302,.122,.026],[s*.217,1.26,.115,.019],[s*.199,1.218,.11,.005]])
      lock([[s*.235,1.523,.021,.044],[s*.25,1.447,.064,.034],[s*.286,1.413,.056,.023],[s*.266,1.365,.045,.005]],6)
    }
    lock([[.063,1.649,.138,.05],[.021,1.697,.161,.068],[-.081,1.689,.173,.084],
      [-.158,1.635,.159,.084],[-.211,1.57,.126,.069],[-.262,1.541,.086,.045],[-.292,1.583,.055,.005]],10)
    lock([[.074,1.652,.162,.041],[.021,1.673,.211,.056],[-.048,1.65,.233,.054],
      [-.11,1.594,.226,.05],[-.176,1.533,.201,.046],[-.241,1.499,.162,.035],
      [-.294,1.501,.119,.022],[-.318,1.528,.092,.005]],10)
    lock([[.054,1.658,.141,.047],[.098,1.643,.207,.052],[.15,1.578,.205,.053],
      [.196,1.506,.169,.045],[.249,1.475,.111,.036],[.277,1.437,.063,.005]],10)

    const ink=[47,23,21],gold=[227,155,63],leather=[113,61,35],ivory=[237,207,164]
    function paint(tag,[X,y,z],n,w,b,g) {
      const x=abs(X), a=atan2(x,z), h=y+.009*w+.004*b
      const shadow=bell((X+.78*(y-.999))/.047)*clamp((y-.73)*12)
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
          const axis=V.norm(d)
          const across=V.norm(V.cross(axis,abs(axis[2])>.88?[0,1,0]:[0,0,1]))
          u=atan2(V.dot(across,v),V.dot(V.cross(axis,across),v))
          t=(i-1+f)/(path.length-1)
        }
        const strand=6*u+1.7*t+.6*w
        const sheen=bell((t-.36-.035*cos(strand))/.135)
        const light=.37+.19*n[1]+.21*cos(strand)+.065*sin(2*strand)+.075*cos(13*u)+.24*sheen+.14*b
        return [mix([34,20,17],[138,81,46],light),undefined,.92+.08*sin(t*PI),0,.52,.35]
      }
      if(tag.scroll){
        const [u,v,q]=tag.scroll, r=hypot(X-u,z-q)
        c=n[1]>.45&&y>v-.024 ? (r<.024||abs(r-.035)<.004?[132,70,32]:ivory)
          :mix([242,198,127],[171,101,48],.7*bell(sin(65*y+42*z+sin(90*X))*6))
        return [c,undefined,.7+.3*clamp((y-.71)*14),0,.83,.44]
      }
      switch(tag){
        case 'face': {
          const dx=x-.098,dy=y-1.456,u=dx/.059,v=(dy-.12*dx)/.04
          c=mix([202,111,65],[255,185,115],clamp((y-1.25)*9))
          c=mix(c,[245,113,79],.68*bell((x-.136)/.062)*bell((y-1.392)/.033))
          if(z>.094){
            const r=hypot(u,v*(v<0?1.28:1))
            c=mix(c,[162,70,43],.75*clamp((1.47-r)*1.8))
            const wing=u>.63&&u<1.39&&abs(v-.42-.7*(u-.93))<.38*(1.39-u)+.023
            if((r<1.175&&v>.02&&r>.918)||wing||r<1.06&&u>.76)c=ink
            else if(r<1){
              const q=(dx+.006)/.035,l=(dy-.001)/.038,rim=hypot(q,l)
              c=mix([255,239,202],[185,139,110],clamp(v*1.4))
              if(rim<1.08){
                c=mix([76,32,18],[226,136,49],.23-.84*l)
                c=mix(c,ink,(rim-.83)*5)
                c=mix(c,[28,15,19],(1-hypot(q/.64,(l-.055)/.75))*9)
                if(hypot(Math.sign(X)*q+.34,l-.37)<.253||hypot(Math.sign(X)*q-.36,l+.34)<.136)
                  return [[255,255,251],[.61,.56,.5],1,0,.22,0]
              }
              return [c,undefined,1,0,.24,0]
            }
            const lip=y-1.334-3.05*x*x
            if(x<.073){
              const arc=1-(x/.073)**2
              c=mix(c,[188,71,46],clamp((.019*arc-abs(lip+.005))*225))
              if(abs(lip)<.004+.004*arc)c=[101,32,22]
              if(lip>-.004*arc&&lip<.004*arc&&x<.05)c=[255,225,192]
            }
            if(hypot(x-.07,y-1.351)<.006)c=[125,46,26]
            if(hypot(x-.139,y-1.398)<.003||hypot(x-.126,y-1.405)<.0025)c=[194,91,57]
          }
          ao=1-.27*clamp((y-1.515)*11)-.21*clamp((x-.147)*14)-.12*bell((y-1.37)/.012)*bell(x/.031)
          return [c,undefined,ao,0,.61,.05]
        }
        case 'brow':return [ink,undefined,1,0,.66,.1]
        case 'hair':return [[63,32,24],undefined,1,0,.56,.3]
        case 'nose':return [y<1.387&&abs(x-.016)<.005&&z>.242?[166,68,36]:[245,147,85],undefined,1,0,.59,0]
        case 'ear':case 'skin':
          c=tag==='ear'?[230,126,69]:mix([250,163,92],[227,118,65],clamp((.7-y)*9))
          return [c,undefined,tag==='ear' ? .97 : 1-.38*clamp((y-.78)*14),0,.62,.12]
        case 'compass': {
          const r=hypot(X,y-.84),angle=atan2(X,y-.84)
          if(r<.027&&abs(sin(4*angle))>1-r*34)return [ink,undefined,1,0,.45]
        }
        case 'brass':return [mix([172,94,28],gold,.66+.4*n[1]),[.085,.035,.003],1,.68,.28,.14]
        case 'piping':case 'lace':return [[179,111,49],undefined,1,0,.52,.35]
        case 'shirt':c=[122,57,35];ao=1-.39*shadow-.22*clamp((y-1.06)*10);break
        case 'scarf':c=mix([38,44,38],[85,88,65],.43+.19*cos(104*X+39*z)+.28*n[1]);ao=1-.32*clamp((y-1.2)*16);break
        case 'pants':c=mix([43,35,36],[76,68,66],.59+.21*sin(6*a)+.18*b);ao=1-.32*clamp((y-.348)*10);break
        case 'coat':{
          const f=clamp((.85-y)*2.4)
          const hem=y-.415-f*(.031*sin(a)**2+.008*sin(5*a))
          const edge=x-(.061+.049*f)
          c=mix([194,141,90],ivory,.83+.15*cos(8*a+.4*Math.sign(X))+.18*w+.1*b)
          if(hem<.033||edge<.015&&z>0||z<0&&x<.005)c=[209,147,77]
          if(abs(hem-.033)<.004||abs(edge-.016)<.004&&z>0||abs(a-2.46)<.022)c=[164,109,64]
          ao=1-.38*shadow-.17*bell((y-.833)/.026)*clamp(-z*10)-.2*clamp((y-.955)*6)*bell((x-.16)/.045)
          if(z<0&&x<.012)ao*=.68
          break
        }
        case 'pocket':case 'tab':case 'flap':case 'lapel':case 'collar':case 'roll':case 'sleeve':
          c=ivory
          if(tag==='pocket')ao=1-.32*clamp((y-.61)*18)
          if(tag==='sleeve')ao=1-.29*bell((y-.926)/.04)-.09*bell((y-.99-.34*z)/.012)
          if(tag==='roll'&&abs(y-.85-.77*(x-.377))<.013)c=[224,173,108]
          if(tag==='lapel'||tag==='collar')ao=1-.32*shadow
          if(tag==='flap'&&y<.676||tag==='tab'&&y<.852||tag==='collar'&&n[1]<-.17)c=[172,103,50]
          break
        case 'sole':c=y<.029?[53,31,24]:[125,70,35];break
        case 'boot':
          c=mix([66,36,28],[148,84,44],.41+.34*n[1]+.24*b+.19*bell((h-.081)/.026))
          if(abs(z-.115+.24*abs(x-.15))<.005&&y<.15)c=ink
          ao=1-.37*clamp((y-.208)*22);break
        case 'cuff':c=mix([80,43,28],[147,94,55],.64+.18*b+.25*n[1]);break
        case 'band':c=y<.15||y>.184?[176,104,42]:leather;break
        case 'belt':c=[85,44,28];break
        case 'strap':{
          const d=abs(X+.78*(y-.999))
          c=z>.108&&abs(d-.025)<.005&&sin(152*(X-y))>0?[209,133,62]:leather
          break
        }
        case 'atlas':{
          const u=(X-.291+.14*(y-.57))*cos(angle)-(z-.026)*sin(angle)+.032
          const v=y-.755-.09*(u-.032)
          const r=hypot(u,v)
          if(n[1]>.55)return [ivory,undefined,1,0,.8]
          c=abs(u)>.074||abs(r-.028)<.003||r<.046&&abs(sin(4*atan2(u,v)))<1-r*21?gold:[94,43,23]
          return [c,undefined,1,0,.46,.26]
        }
        case 'lid':case 'bag':{
          const local=(X-.291+.14*(y-.57))*cos(angle)-(z-.026)*sin(angle)
          const u=y-.09*local
          c=tag==='bag'?[92,47,29]:leather
          if(tag==='lid'&&abs(u-.592)<.004&&sin(240*local)>0)c=[223,150,74]
          if(tag==='bag')ao=1-.47*clamp((u-.513)*16)
          break
        }
      }
      const hide=['sole','boot','band','cuff','bag','lid','belt','strap'].includes(tag)
      return [c,undefined,ao,0,hide ? .46 : .83,hide ? .45 : .34]
    }
    const mesh=finish('Professor Ares',options,paint)
    if(!options)return mesh
    // Close the long curved coat edges with short strips instead of a triangle fan.
    const caps=new Map()
    mesh.faces.forEach((face,i)=>{
      const v=face[0]
      if(mesh.partTags[v]!=='panel')return
      if(!caps.has(v))caps.set(v,[])
      caps.get(v).push(i)
    })
    for(const [center,faces] of caps){
      if(faces.length!==16)continue
      const start=center-16,reverse=mesh.faces[faces[0]][1]!==start
      const strip=[]
      for(let i=0;i<7;i++){
        const a=start+i,b=start+15-i
        if(i===3){
          mesh.points[center]=mix(mesh.points[a],mesh.points[b-1],.5)
          strip.push([a,a+1,center],[a+1,b-1,center],[b-1,b,center],[b,a,center])
        }else strip.push([a,a+1,b-1],[a,b-1,b])
      }
      faces.forEach((f,i)=>mesh.faces[f]=reverse?strip[i].reverse():strip[i])
    }
    mesh.closed=true
    // Give the face extra texels for the lashes and paired catchlights.
    const {unwrap}=require('@shapeshift-labs/ink-studio/cli/glb-uv')
    const layout=mesh.points.map((p,i)=>mesh.partTags[i]==='portrait'?V.mul(p,2.35):p)
    const normals=mesh.faces.map(([a,b,c])=>V.norm(V.cross(V.sub(layout[b],layout[a]),V.sub(layout[c],layout[a]))))
    mesh.uvs=unwrap(layout,mesh.faces,normals,{size:1024,margin:.008}).uvs
    mesh.bakeUVs=true
    mesh.partTags=mesh.partTags.map(name=>name==='panel'?'cloak':name==='portrait'?'head':name)
    S.bake()
    for(const name in parts)parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const phase=t*2*PI/3
      pup.pose.body={rot:[.56*sin(phase),0,0]}
      for(const side of ['L','R']){
        pup.pose['leg'+side]={rot:[-.56*sin(phase),0,0]}
        pup.pose['arm'+side]={rot:[0,0,(side==='L'?1:-1)*.82*sin(phase)]}
      }
      pup.pose.head={rot:[1.6*sin(phase),4*sin(phase),0]}
      pup.pose.cloak={rot:[1.2*sin(phase),0,.6*sin(phase)]}
    }
    function wave(t,dt,pup) {
      const rise=clamp(min(t,1.8-t)/.45),lift=rise*rise*(3-2*rise)
      const beat=sin((t-.45)*4*PI)
      pup.pose.armR={rot:[-9*lift,0,-53*lift]}
      pup.pose.forearmR={rot:[-11*lift,0,(-67+10*beat)*lift]}
      pup.pose.handR={turn:K.M.rot(V.norm([-.55,-.82,.17]),1.43*lift)}
      pup.pose.head={rot:[-3*lift,-7*lift,5*lift]}
      pup.pose.armL={rot:[-9*lift,0,2*lift]}
      pup.pose.forearmL={rot:[-18*lift,0,0]}
    }
    const puppet=K.puppet(B.finish(),{parts,pose})
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:3,pose},{name:'Wave',duration:1.8,pose:wave}]})
    // Retain the named pivots and discard auxiliary sculpt cells.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      const parent=parts[joint.name].parent
      return {...joint,parent:parent ? puppet.order.indexOf(parent) : null}
    })
    for(const clip of model.animations){
      for(const frame of clip.frames)frame.matrices=anchors.map(i=>frame.matrices[i])
    }
    // Blend along each limb, so a nearby hand cannot influence the satchel.
    const weightZones={
      arm:[-.064,.085],forearm:[-.085,.085],hand:[-.042,.042],
      leg:[-.04,.105],shin:[-.128,.128],
      head:[-.032,.043],cloak:[0,.24]
    }
    function influence(name,[x,y]){
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind==='head'?y-py:
        kind.endsWith('arm')||kind==='hand' ? .83*(py-y)+.56*(abs(x)-abs(px)):py-y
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
  return {id:'prof_ares',name:'Professor Ares',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
