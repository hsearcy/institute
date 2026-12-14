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
    const brass=(x,y,z,r=.022)=>oval('brass',[x,y,z],[r,r,r*.68],10,4)
    joint('body',[0,.702,0])
    loft('shirt',10,[[.68,.151,.112],[.845,.147,.127],[1.02,.18,.149],[1.157,.172,.109],[1.226,.084,.078]])
    loft('pants',8,[[.62,.142,.096],[.687,.181,.129],[.849,.155,.119]])
    loft('belt',16,[[.798,.164,.132],[.807,.175,.146],[.87,.174,.146],[.881,.162,.132]])
    loft('scarf',20,[[1.165,.095,.103],[1.186,.104,.118],[1.224,.096,.098],[1.24,.103,.103],[1.291,.094,.095]],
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
    oval('compass',[0,.84,.158],[.033,.033,.013],12,4)
    // Each half of the coat runs from the open front to the centre back vent.
    joint('cloak',[0,.885,-.06])
    const profile=[
      [1.228,.116,.114,.76],[1.174,.195,.137,.53],[1.04,.18,.168,.37],
      [.919,.174,.15,.38],[.838,.184,.15,.37],[.68,.226,.166,.345],
      [.439,.327,.226,.347],[.419,.321,.219,.35]
    ]
    const buttons=[[.096,.984,.149],[.1,.869,.136],[.112,.75,.149],[.125,.635,.158]]
    for(const s of [-1,1]){
      const arc=Array.from({length:15},(_,i)=>i/14)
      if(s<0)arc.reverse()
      bind('panel')
      sweep('coat',16,arc,(t,a,i,j)=>{
        const [y,w,d,start]=profile[j<8?j:15-j]
        const vent=.009*clamp((.82-y)*2.5)
        const theta=start+(PI-vent-start)*t
        const f=clamp((.85-y)*2.4),pleat=.007*f*cos(8*theta+.4*s)-.025*(j>=8)
        return [s*(w+pleat)*sin(theta),y-(j===15 ? .029 : 0)+f*(.034*sin(theta)**2+.005*sin(5*theta)),
          (d+pleat)*cos(theta)-f*.023*max(0,-cos(theta))]
      })
      bind('body')
      // Folded notched lapel and a piped collar.
      const mirror=rows=>rows.map(([x,...row])=>[x*s,...row])
      loft('lapel',10,[[.958,.008,.012,.063,.148],[1.062,.045,.022,.1,.15],
        [1.108,.058,.025,.121,.133],[1.147,.044,.021,.107,.121],[1.208,.016,.012,.086,.099]],
        ([x,y,z],a,i)=>{
          const u=[.063,.1,.121,.107,.086][i]
          return [s*u+x-u,y,z-.61*s*(x-u)]
        })
      stem('piping',4,mirror([[.063,.962,.159,.006],[.18,1.107,.105,.007]]))
      stem('piping',4,mirror([[.18,1.107,.105,.007],[.136,1.143,.125,.007]]))
      stem('collar',9,mirror([[.164,1.154,.113,.014],[.129,1.184,.106,.046],
        [.12,1.208,.036,.05],[.105,1.213,-.067,.045],[.063,1.211,-.117,.041],[0,1.21,-.13,.036]]))
      for(const [x,y,z] of buttons)
        brass(s*x,y,z,.024)
      bind('cloak')
      const pocket=([x,y,z])=>[s*(.24-.31*(y-.574)+z*.77)+x*.64,y,.115-s*x*.77+z*.64]
      loft('pocket',10,[[.542,.057,.015],[.558,.075,.026],[.706,.071,.026],[.729,.063,.015]],pocket)
      loft('flap',10,[[.663,.054,.023,0,.017],[.678,.076,.029,0,.016],[.728,.075,.022,0,.012]],pocket)
      brass(...pocket([0,.688,.046]),.013)
      brass(s*.079,.883,-.169,.022)
      stem('tab',6,mirror([[.149,.834,-.098,.016],[.149,.931,-.098,.016]]))
    }
    bind('body')
    stem('tab',8,[[-.154,.882,-.074,.035],[-.103,.882,-.125,.041],[0,.882,-.145,.041],[.103,.882,-.125,.041],[.154,.882,-.074,.035]])
    // Lay each edge against the local slope of the collar, lapels and waist.
    const strap=[[-.133,1.203,.147,.04],[-.09,1.139,.169,.18],[-.055,1.086,.184,-.22],
      [-.018,1.034,.161,0],[.058,.939,.163,-.23],[.134,.843,.142,-.53],
      [.218,.746,.111,-.49],[.272,.674,.094,-.3]]
    sweep('strap',8,strap,([x,y,z,slope],a)=>{
      const u=.028*max(-1,min(1,1.35*cos(a)))
      return [x+.81*u,y+.586*u,z+.011*sin(a)+u*slope]
    })
    stem('strap',6,[[-.133,1.203,.147,.028,.012],[-.13,1.252,.033,.029,.013],
      [-.125,1.243,-.079,.028,.014],[-.088,1.167,-.132,.028,.015],[.014,1.019,-.174,.028,.014],
      [.068,.946,-.155,.028,.014],
      [.106,.89,-.18,.028,.015],[.162,.82,-.1,.027,.014],[.227,.744,-.1,.027,.014],[.329,.664,-.134,.026,.014]])
    brass(-.071,1.112,.185,.009)
    brass(.05,.951,.173,.009)

    // The field satchel sits diagonally across the left hip.
    const angle=1.13
    function bag([x,y,z]) {
      return [.316+cos(angle)*x+sin(angle)*z-.16*(y-.57),y+.12*x,-.035-sin(angle)*x+cos(angle)*z]
    }
    const caseShape=([x,y,z],a)=>bag([x/max(.001,abs(sin(a)))**.54,y,z/max(.001,abs(cos(a)))**.54])
    loft('bag',16,[[.43,.096,.044],[.445,.123,.059],[.474,.131,.065],[.674,.123,.065],[.705,.109,.055]],caseShape)
    loft('lid',16,[[.566,.104,.063],[.586,.127,.076],[.687,.126,.074],[.716,.11,.057]],caseShape)
    loft('strap',5,[[.477,.018,.009,0,.066],[.5,.027,.013,0,.072],[.626,.019,.01,0,.076]],bag)
    buckle(...bag([0,.542,.088]),.027,.03,.006,angle)
    brass(...bag([0,.604,.086]),.012)
    loft('atlas',10,[[.668,.077,.019],[.69,.087,.023],[.808,.087,.023],[.818,.08,.019]],([x,y,z],a)=>
      bag([x/max(.001,abs(sin(a)))**.58-.032,y,z/max(.001,abs(cos(a)))**.58+.033]))
    for(const [u,top] of [[.083,[.331,.914,-.196]],[-.041,[.245,.872,.019]]]){
      const base=bag([u,.676,-.017])
      stem({scroll:top},12,[[...base,.033],[...mix(base,top,.9),.041],[...top,.045]])
    }
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.176,1.133,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      joint('forearm'+side,[s*.305,.938,.006],'arm'+side)
      arm('sleeve',[[.14,1.17,0,.049],[.175,1.148,0,.073],[.194,1.121,0,.078],[.224,1.063,0,.073],
        [.268,.994,.001,.07],[.29,.96,.004,.074],[.305,.938,.006,.076],
        [.324,.917,.009,.073],[.36,.867,.015,.07],[.382,.835,.022,.057]],11)
      arm('roll',[[.31,.931,.008,.072],[.319,.92,.009,.095],[.35,.881,.013,.092],
        [.37,.854,.017,.099],[.384,.837,.02,.081],[.381,.84,.02,.06]],12)
      arm('skin',[[.35,.882,.017,.066],[.39,.82,.026,.056],[.432,.758,.043,.041],[.448,.733,.052,.038]],9)
      joint('hand'+side,[.44*s,.746,.048],'forearm'+side)
      arm('skin',[[.425,.769,.041,.039,.04],[.45,.728,.054,.041,.05],
        [.466,.694,.062,.038,.062],[.478,.665,.065,.029,.057]])
      arm('skin',[[.44,.726,.08,.02],[.434,.702,.1,.023],[.423,.682,.121,.02],
        [.416,.666,.133,.016],[.416,.661,.135,.009]],6)
      for(let j=0;j<4;j++){
        const z=.023+.027*j, y=.609+.009*(j-1.6)**2,spread=.01*(j-1.5)
        arm('skin',[[.467,.691,z,.018,.016],[.49,y+.039,z+.004+spread*.4,.017,.016],
          [.509,y+.013,z+.008+spread,.015,.014],[.509,y+.004,z+.009+spread,.012],
          [.508,y,z+.01+spread,.007]],6)
      }

      joint('leg'+side,[s*.108,.702,0])
      joint('shin'+side,[s*.123,.408,.009],'leg'+side)
      function leg(tag,rows){
        loft(tag,12,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
          ([x,y,z],a)=>[x+s*.09*max(0,z),y+(tag==='cuff'?.009*sin(a)*s-.008*cos(a):
            tag==='pants'?.013*sin(3*a+y*66):tag==='sole'&&y<.02?.024*clamp((.074-z)*13):0),z])
      }
      leg('pants',[[.268,.082,.083,.139,0],[.332,.086,.092,.132,0],[.365,.104,.099,.13,0],
        [.393,.092,.093,.125,.005],[.419,.096,.101,.123,.008],[.458,.095,.099,.119,.009],
        [.53,.1,.105,.117,0],[.65,.104,.114,.103,0],[.746,.086,.089,.087,0]])
      leg('sole',[[0,.086,.15,.144,.047],[.011,.092,.163,.144,.047],[.039,.092,.163,.144,.047],[.047,.091,.156,.144,.047]])
      leg('heel',[[0,.075,.058,.144,-.052],[.015,.083,.062,.144,-.052],[.038,.085,.064,.144,-.052]])
      leg('boot',[[.032,.089,.154,.144,.047],[.067,.091,.161,.144,.047],[.105,.083,.147,.144,.04],
        [.131,.079,.115,.142,.024],[.163,.071,.084,.14,0],[.19,.077,.086,.14,0],
        [.229,.074,.087,.14,0],[.316,.091,.099,.136,0]])
      leg('band',[[.137,.081,.094,.14,.007],[.146,.088,.101,.14,.006],[.188,.083,.09,.14,.002],[.196,.078,.086,.14,.002]])
      leg('cuff',[[.254,.09,.095,.138,0],[.267,.108,.111,.137,0],[.329,.112,.114,.134,0],[.355,.099,.101,.133,0]])
      buckle(s*.203,.166,.079,.024,.021,.006,s*.8)
      for(const d of [-1,1])arm('lace',[[.12,.198+d*.01,.091,.005],[.16,.217-d*.009,.09,.005]],5)
    }
    joint('head',[0,1.274,0])
    const bell=t=>exp(-t*t)
    bind('portrait')
    loft('face',36,[[1.283,.046,.084,0,.087],[1.292,.081,.114,0,.078],[1.305,.115,.15,0,.056],
      [1.325,.15,.17,0,.042],[1.355,.18,.188,0,.034],[1.39,.202,.2,0,.026],
      [1.423,.219,.209,0,.018],[1.46,.224,.212,0,.014],[1.502,.226,.214,0,.009],
      [1.547,.227,.211,0,.005],[1.606,.219,.2],[1.674,.171,.155],[1.705,.108,.102]],
      ([x,y,z])=>[x,y,z+clamp(z*8)*(.015*bell((abs(x)-.112)/.08)*bell((y-1.401)/.036)
        +.011*bell((abs(x)-.092)/.056)*bell((y-1.466)/.041)+.016*bell(x/.052)*bell((y-1.355)/.018))])
    bind('head')
    oval('nose',[0,1.403,.227],[.031,.02,.027],13,6)
    for(const s of [-1,1]){
      oval('ear',[s*.214,1.426,.036],[.046,.057,.054],12,6)
      stem('brow',8,[[.04*s,1.535,.216,.009],[.05*s,1.538,.215,.015],[.079*s,1.548,.208,.015],
        [.109*s,1.554,.192,.013],[.129*s,1.553,.181,.01],[.159*s,1.538,.156,.003]])
    }
    // Round the lock paths with Catmull-Rom midpoints, including the taper.
    function lock(path,count=9) {
      const rows=[path[0]]
      for(let i=1;i<path.length;i++){
        const a=path[i-2]||path[i-1],d=path[i+1]||path[i]
        rows.push(path[i].map((v,j)=>(9*(path[i-1][j]+v)-a[j]-d[j])/16),path[i])
      }
      // Transport the highlight direction along each curl without changing axes.
      let across=[1,0,0]
      const frames=rows.map((p,i)=>{
        const axis=V.norm(V.sub(rows[i+1]||p,rows[i-1]||p))
        const up=V.norm(V.cross(axis,across))
        across=V.cross(up,axis)
        return {across,up}
      })
      stem({path:rows,frames},count,rows)
    }
    oval('hair',[0,1.553,-.077],[.27,.251,.236],14,6)
    oval('hair',[.024,1.744,-.307],[.158,.156,.149],10,5)
    lock([[-.064,1.607,-.393,.034],[-.035,1.681,-.438,.067],[.023,1.758,-.448,.061],
      [.086,1.809,-.396,.052],[.124,1.793,-.334,.026]])
    lock([[.044,1.713,.15,.057],[.019,1.725,.067,.084],[.015,1.747,-.041,.074],
      [.024,1.756,-.162,.072],[.04,1.736,-.236,.049]],8)
    for(let i=0;i<6;i++){
      const a=i*PI/3
      lock([[.068,-.192,.051],[.109,-.264,.071],[.107,-.362,.073],[.062,-.426,.065],[.015,-.446,.043]]
        .map(([r,z,w],j)=>[.024+r*sin(a+.47*j),1.725+r*cos(a+.47*j),z+.016*sin(a),w*(1+.13*cos(2*a))]),9)
    }
    for(const s of [-1,1]){
      // Draw the hair up from the nape into the bun.
      for(let i=0;i<3;i++){
        const a=.54*i+.145
        lock([[s*.198*sin(a+.28),1.31+.022*i,-.164*cos(a)-.031-.058*i,.008],
          [s*.222*sin(a-.08),1.385+.012*i,-.196*cos(a-.08)-.04-.023*i,.061],
          [s*.216*sin(a+.14),1.46+.012*i,-.207*cos(a+.14)-.03,.087],
          [s*.221*sin(a+.04),1.564+.014*i,-.25*cos(a+.04)-.036,.074],
          [s*.143*sin(a),1.652+.016*i,-.238,.059],[s*.06,1.717,-.288,.038]],8)
      }
      for(let i=0;i<3;i++){
        lock([[.059,1.689+.021*i,.151-.048*i,.051],
          [s*(.176-.033*i),1.619+.05*i,.127-.043*i,.074],
          [s*(.238-.05*i),1.566+.075*i,.007-.02*i,.071],
          [s*(.234-.047*i),1.567+.078*i,-.103,.079],
          [s*(.157-.023*i),1.625+.059*i,-.202,.069],[s*.067,1.717,-.245,.041]])
      }
      lock([[s*.047,1.691,-.285,.068],[s*.138,1.586,-.265,.071],
        [s*.217,1.55,-.21,.051],[s*.259,1.594,-.158,.008]],9)
      lock([[s*.194,1.553,.095,.046],[s*.211,1.481,.092,.041],[s*.189,1.41,.116,.039],
        [s*.182,1.362,.115,.032],[s*.201,1.32,.085,.026],[s*.215,1.268,.088,.017],[s*.187,1.233,.112,.003]])
      lock([[s*.235,1.561,.021,.044],[s*.267,1.52,.076,.034],[s*.299,1.473,.04,.021],[s*.298,1.416,.004,.004]],8)
    }
    lock([[.063,1.705,.138,.05],[.021,1.733,.161,.074],[-.081,1.704,.173,.079],
      [-.158,1.658,.159,.079],[-.211,1.594,.126,.061],[-.262,1.541,.086,.045],[-.292,1.583,.055,.005]],10)
    lock([[.074,1.66,.162,.035],[.021,1.722,.211,.056],[-.048,1.689,.233,.05],
      [-.11,1.629,.226,.043],[-.176,1.561,.201,.042],[-.241,1.522,.162,.035],
      [-.294,1.524,.119,.022],[-.318,1.559,.092,.005]],10)
    lock([[.054,1.69,.141,.041],[.104,1.679,.207,.05],[.167,1.613,.205,.049],
      [.217,1.553,.156,.042],[.269,1.516,.101,.034],[.286,1.472,.033,.005]],10)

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
          const a=tag.frames[i-1],b=tag.frames[i]
          u=atan2(V.dot(mix(a.up,b.up,f),v),V.dot(mix(a.across,b.across,f),v))
          t=(i-1+f)/(path.length-1)
        }
        const strand=7*u+1.2*t
        const sheen=bell((t-.38-.04*cos(strand))/.13)
        const light=.32+.13*n[1]+.139*cos(strand)+.055*cos(2*strand)+.31*sheen
        return [mix([34,19,16],[152,90,51],light),undefined,.86+.14*sin(t*PI),0,.56,.06]
      }
      if(tag.scroll){
        const [u,v,q]=tag.scroll, r=hypot(X-u,z-q)
        c=n[1]>.45&&y>v-.024 ? (r<.024||abs(r-.035)<.004?[132,70,32]:ivory)
          :mix([242,198,127],[171,101,48],.44*bell(sin(65*y+42*z+sin(90*X))*6)+.32*bell(sin(90*z+42*y+sin(130*X))*7))
        return [c,undefined,.7+.3*clamp((y-.71)*14),0,.83,.44]
      }
      switch(tag){
        case 'face': {
          const dx=x-.101,dy=y-1.468,u=dx/.059,v=(dy-.13*dx)/.04
          c=mix([216,129,78],[255,183,108],clamp((y-1.25)*9))
          c=mix(c,[245,113,79],.66*bell((x-.136)/.062)*bell((y-1.397)/.034))
          if(z>.094){
            const r=hypot(u,v*(v<0?1.37:1))
            c=mix(c,[162,70,43],.75*clamp((1.47-r)*1.8))
            const wing=u>.63&&u<1.37&&abs(v-.43-.82*(u-.93))<.44*(1.37-u)
            if((r<1.25&&v>.02&&r>.903)||wing||r<1.06&&u>.76)c=ink
            else if(r<1){
              const q=(dx+.006)/.034,l=(dy-.002)/.037,rim=hypot(q,l)
              c=mix([255,254,246],[218,181,148],clamp(v*1.15))
              if(rim<1.08){
                c=mix([82,36,12],[239,150,49],.25-.92*l)
                c=mix(c,ink,(rim-.83)*5)
                c=mix(c,[28,15,19],(1-hypot(q/.68,(l-.055)/.75))*9)
                if(hypot(Math.sign(X)*q+.34,l-.37)<.206||hypot(Math.sign(X)*q-.37,l+.32)<.147)
                  return [[255,255,251],[.61,.56,.5],1,0,.22,0]
              }
              return [c,undefined,1,0,.66,0]
            }
            const lip=y-1.355-2.9*x*x
            if(x<.073){
              const arc=1-(x/.073)**2
              c=mix(c,[201,79,52],clamp((.016*arc-abs(lip+.005))*240))
              if(abs(lip)<.0028+.0013*arc)c=[102,35,22]
            }
            if(hypot(x-.07,y-1.37)<.005)c=[137,57,29]
            if(hypot(x-.139,y-1.398)<.003||hypot(x-.126,y-1.405)<.0025)c=[194,91,57]
          }
          ao=1-.27*clamp((y-1.515)*11)-.21*clamp((x-.147)*14)-.12*bell((y-1.382)/.012)*bell(x/.031)
          return [c,undefined,ao,0,.63,.12]
        }
        case 'brow':return [ink,undefined,1,0,.66,.1]
        case 'hair':return [[63,32,24],undefined,1,0,.56,.3]
        case 'nose':return [y<1.397&&abs(x-.016)<.004&&z>.238?[166,68,36]:[245,147,85],undefined,1,0,.59,0]
        case 'ear':return [mix([245,155,80],[173,68,38],bell((y-1.433)/.034)*bell((z-.032)/.032)),undefined,1,0,.65,.12]
        case 'skin':
          c=mix([250,163,92],[227,118,65],clamp((.7-y)*9))
          return [c,undefined,1-.31*clamp((y-.78)*14),0,.62,.12]
        case 'compass': {
          const r=hypot(X,y-.84),angle=atan2(X,y-.84)
          if(r<.027&&abs(sin(4*angle))>1-r*34)return [ink,undefined,1,0,.45]
        }
        case 'brass':return [mix([172,94,28],gold,.66+.4*n[1]),[.085,.035,.003],1,.68,.28,.14]
        case 'piping':case 'lace':return [[179,111,49],undefined,1,0,.52,.35]
        case 'shirt':c=[112,54,35];ao=1-.39*shadow-.22*clamp((y-1.06)*10);break
        case 'scarf':c=mix([42,47,41],[86,95,78],.43+.22*cos(159*X+49*z)+.28*n[1]);ao=1-.32*clamp((y-1.2)*16);break
        case 'pants':
          c=mix([49,45,45],[92,82,78],.55+.16*sin(6*a)+.12*b+.2*cos(77*y+3*a))
          ao=1-.11*clamp((y-.348)*10)
          if(x>.191&&abs(z)<.005||x<.022&&y>.68&&abs(x-.019)<.003)ao*=.69
          break
        case 'coat':{
          const f=clamp((.85-y)*2.4)
          const hem=y-.419-f*(.034*sin(a)**2+.005*sin(5*a))
          const edge=x-(.061+.049*f)
          c=mix([194,141,90],ivory,.89+.11*cos(8*a+.4*Math.sign(X))+.065*w+.06*b)
          if(hem<.033||edge<.015&&z>0||z<0&&x<.005)c=[209,147,77]
          if(abs(hem-.042)<.002&&sin(90*a)>0)c=[195,133,72]
          if(abs(hem-.033)<.004||abs(edge-.016)<.004&&z>0||abs(a-2.46)<.016)c=[170,115,68]
          ao=1-.19*shadow-.17*bell((y-.833)/.026)*clamp(-z*10)-.2*clamp((y-.955)*6)*bell((x-.16)/.045)
          if(z<0&&x<.006)ao*=.7
          if(z>0)for(const [bx,by] of buttons)ao*=1-.32*bell((x-bx)/.029)*bell((y-by+.009)/.024)
          break
        }
        case 'pocket':case 'tab':case 'flap':case 'lapel':case 'collar':case 'roll':case 'sleeve':
          c=mix([194,141,90],ivory,.96+.08*w+.08*b)
          if(tag==='pocket'){
            ao=1-.32*clamp((y-.61)*18)
            if(y<.554||abs((x-.24+.31*(y-.574))*.64-(z-.115)*.77)>.064)c=[194,132,72]
          }
          if(tag==='sleeve')ao=1-.29*bell((y-.926)/.04)-.12*bell((y-.99-.34*z)/.012)
            -.09*bell((y-1.006+.21*z)/.014)-.07*bell((y-1.122+.4*z)/.009)
          if(tag==='roll'){
            const rim=y-.85-.77*(x-.377)
            if(abs(rim)<.012)c=[222,178,117]
            ao=1-.12*bell((rim-.042)/.01)
          }
          if(tag==='lapel'||tag==='collar'){
            ao=1-.27*shadow
            if(tag==='lapel'&&abs(x-.054-.79*(y-.962))<.003&&sin(235*y)>0)c=[180,112,46]
          }
          if(tag==='flap'&&y<.678||tag==='tab'&&y<.852||tag==='collar'&&n[1]<-.17)c=[172,103,50]
          break
        case 'heel':case 'sole':c=y<.029?[53,31,24]:[125,70,35];break
        case 'boot':
          c=mix([66,36,28],[148,84,44],.41+.34*n[1]+.24*b+.19*bell((h-.081)/.026))
          if(abs(z-.115+.24*abs(x-.15))<.005&&y<.15)c=ink
          ao=1-.37*clamp((y-.208)*22);break
        case 'cuff':c=mix([72,45,32],[136,89,55],.64+.18*b+.25*n[1]);break
        case 'band':c=y<.15||y>.184?[176,104,42]:leather;break
        case 'belt':c=[85,44,28];break
        case 'strap':{
          const d=abs(X+.78*(y-1.011))
          c=leather
          if(y>.7){
            if(d>.029)c=[81,41,23]
            if(abs(d-.023)<.0023&&sin(193*(X-y))>0)c=[208,145,85]
            const keeper=min(abs(y-.958-.72*(X-.045)),abs(y-1.172-.72*(X+.106)))
            if(z>0&&keeper<.035)c=keeper>.026?gold:[91,46,24]
          }
          break
        }
        case 'atlas':{
          const u=(X-.316+.16*(y-.57))*cos(angle)-(z+.035)*sin(angle)+.032
          const v=y-.763-.12*(u-.032)
          const r=hypot(u,v)
          if(n[1]>.55)return [ivory,undefined,1,0,.8]
          c=abs(u)>.074||abs(r-.028)<.003||r<.046&&abs(sin(4*atan2(u,v)))<1-r*21?gold:[94,43,23]
          return [c,undefined,1,0,.46,.26]
        }
        case 'lid':case 'bag':{
          const local=(X-.316+.16*(y-.57))*cos(angle)-(z+.035)*sin(angle)
          const u=y-.12*local
          c=tag==='bag'?[92,47,29]:[101,53,31]
          if(tag==='lid'){
            if(abs(u-.589)<.003&&sin(240*local)>0)c=[223,150,74]
            if(abs(local)>.11||u<.58)c=[77,39,21]
          }
          if(tag==='bag'){
            ao=1-.47*clamp((u-.513)*16)
            if(abs(local)>.107||u<.456)c=[119,62,31]
            if(abs(abs(local)-.103)<.003&&sin(u*250)>0)c=[203,132,63]
          }
          break
        }
      }
      const hide=['sole','heel','boot','band','cuff','bag','lid','belt','strap'].includes(tag)
      return [c,undefined,ao,0,hide ? .46 : .83,hide ? .23 : .16]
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
    const layout=mesh.points.map((p,i)=>mesh.partTags[i]==='portrait'?V.mul(p,3.1):mesh.partTags[i]==='panel'?V.mul(p,1.48):p)
    const normals=mesh.faces.map(([a,b,c])=>V.norm(V.cross(V.sub(layout[b],layout[a]),V.sub(layout[c],layout[a]))))
    mesh.uvs=unwrap(layout,mesh.faces,normals,{size:2048,margin:.004}).uvs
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
      pup.pose.armR={rot:[-17*lift,0,-57*lift]}
      pup.pose.forearmR={rot:[-20*lift,0,(-59+12*beat)*lift]}
      pup.pose.handR={turn:K.M.rot(V.norm([-.55,-.82,.17]),1.86*lift)}
      pup.pose.head={rot:[-3*lift,-4*lift,4*lift]}
      pup.pose.armL={rot:[-10*lift,0,-6*lift]}
      pup.pose.forearmL={rot:[-29*lift,0,-9*lift]}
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
