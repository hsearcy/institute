const {unwrap}=require('@shapeshift-labs/ink-studio/cli/glb-uv')
const meadow=require('./meadow')
module.exports=kit=>{
  const {KIT:K}=kit
  const {sin,cos,abs,hypot,max,min,PI,exp,atan2,sign}=Math
  function build(seed,options) {
    const {B,S,V,sweep,loft,oval,stem,finish,bind,mix,clamp}=meadow(kit,seed)
    const tags=K.deform.tags(S),parts={}
    function joint(name,pivot,parent='body') {
      bind(name)
      parts[name]={pivot,parent:name==='body'?undefined:parent,slices:1}
      S.ball(pivot,.06,[1,2,3],{tag:name,res:.029})
    }
    joint('body',[0,.68,0])
    const bell=t=>exp(-t*t)
    const square=t=>sign(t)*abs(t)**.44
    const opening=y=>.043+.09*(y-.79)
    loft('skin',12,[[1.052,.066,.069],[1.174,.072,.073],[1.246,.091,.094]])
    loft('shirt',20,[[.726,.144,.107],[.79,.15,.11],[.898,.145,.115],
      [1.016,.166,.126],[1.099,.168,.101],[1.14,.081,.073]],
      ([x,y,z],a)=>[x,y,z+.004*sin(9*a+14*y)])
    // Turn both leather edges in over the linen.
    loft('vest',36,[[.746,.159,.119],[.791,.173,.132],[.83,.163,.127],[.933,.168,.139],
      [1.023,.183,.144],[1.09,.184,.115],[1.127,.124,.086]],([x,y,z],a)=>{
      if(z>0&&cos(a)>.92){
        if(cos(a)>.98)return [sign(x)*opening(y)*.67,y,z-.052]
        x=sign(x)*opening(y)
      }
      return [x,y,z]
    })
    for(const s of [-1,1]){
      stem('strap',10,[[.14*s,.916,.064,.02,.01],[.143*s,.953,.084,.033,.02],
        [.15*s,1.026,.096,.034,.021],[.158*s,1.098,.075,.035,.024],
        [.16*s,1.119,.027,.036,.023],[.158*s,1.119,-.03,.036,.023],
        [.146*s,1.084,-.082,.033,.021],[.128*s,.958,-.096,.031,.016],[.125*s,.891,-.078,.016,.01]])
      oval('brass',[s*.143,.964,.103],[.011,.011,.009],8,3)
      for(const y of [.838,.895,.952]){
        const x=opening(y)+.011
        oval('brass',[s*x,y,.13],[.01,.011,.008],7,3)
        if(y<.95)stem('lace',5,[[s*x,y,.138,.005],[0,y+.028,.137,.005],[-s*(opening(y+.057)+.011),y+.057,.139,.005]])
      }
    }
    loft('belt',24,[[.716,.178,.135],[.725,.186,.145],[.786,.183,.144],[.796,.164,.129]])
    sweep('buckle',12,[[.721,.036,.01],[.728,.046,.014],[.783,.046,.014],[.79,.036,.01]],
      ([y,w,d],a)=>[w*square(sin(a)),y,.149+d*square(cos(a))])
    for(const s of [-1,1])stem('keeper',6,[[s*.094,.715,.119,.014],[s*.093,.795,.118,.015]])
    const bag=([u,v,d])=>[.193+.72*u+.694*d+.17*(v-.655),v-.12*u,.048-.694*u+.72*d]
    const pouch=(tag,rows)=>sweep(tag,12,rows,([y,w,d,offset=0],a)=>
      bag([w*square(sin(a)),y,offset+d*square(cos(a))]))
    pouch('bag',[[.577,.047,.038],[.588,.06,.046],[.707,.06,.044],[.719,.053,.036]])
    pouch('flap',[[.651,.046,.016,.042],[.664,.06,.023,.04],[.718,.062,.043,.017],[.731,.053,.038]])
    stem('keeper',6,[[...bag([0,.612,.048]),.014,.008],[...bag([0,.677,.066]),.014,.009]])
    oval('brass',bag([0,.666,.073]),[.01,.011,.01],6,3)
    for(const s of [-1,1])oval('brass',bag([s*.044,.69,.063]),[.007,.007,.006],6,3)
    // Cross the handles at a brass pivot, with the jaws pointing down.
    stem('keeper',8,[[-.151,.782,.087,.023],[-.18,.718,.106,.026],[-.188,.692,.113,.022]])
    for(const s of [-1,1]){
      const tong=(u,y,r)=>[-.19+s*u+.17*(y-.65),y,.114+s*(.006+.59*u),r]
      stem('iron',7,[tong(.032,.802,.01),tong(.028,.775,.009),tong(0,.665,.012),
        tong(-.026,.618,.009),tong(-.021,.599,.009),tong(-.008,.588,.012)])
    }
    oval('brass',[-.198,.665,.131],[.017,.017,.013],8,4)
    stem('keeper',6,[[-.212,.727,.114,.012],[-.199,.72,.143,.013],[-.151,.719,.15,.012],[-.134,.723,.113,.012]])

    loft('scarf',32,[[1.087,.123,.134],[1.101,.156,.156],[1.133,.161,.16],[1.157,.124,.12]],
      ([x,y,z],a,i)=>[x,y-[.11,.106,.085,.062][i]*max(0,cos(a))**4-.017*sin(2*a),z])
    loft('fold',30,[[1.103,.115,.132],[1.13,.145,.161],[1.171,.132,.135],[1.186,.108,.102]],
      ([x,y,z],a)=>[x,y-.058*cos(a)+.019*sin(2*a),z+.009])
    loft('tail',12,[[.832,.032,.014,-.084,.147],[.852,.048,.021,-.091,.147],
      [.941,.042,.022,-.102,.143],[1.03,.044,.024,-.117,.121],[1.102,.029,.021,-.13,.088]],
      ([x,y,z],a)=>[x,y-.014*sin(a),z+.008*cos(4*a)+.34*(x+.1)])
    joint('cloak',[0,.75,-.13])
    // Curve the split work flap around the seat.
    loft('apron',24,[[.438,.155,.016],[.46,.19,.023],[.589,.202,.028],[.723,.172,.021]],
      ([x,y,z],a)=>[x,y+(.044*bell(x/.035)+.014*sin(a)**2)*clamp((.724-y)*7),z-.17+1.86*x*x+.087*(y-.44)+.008*cos(51*x)])

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.171,1.046,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.144,1.081,0,.054],[.181,1.041,0,.073],[.204,.973,0,.071],
        [.209,.932,0,.068],[.215,.917,0,.056],[.226,.899,0,.063],[.244,.876,0,.054]])
      arm('roll',[[.21,.924,0,.055],[.218,.916,0,.073],[.243,.876,0,.072],[.249,.862,0,.055]],10)
      joint('forearm'+side,[s*.256,.848,0],'arm'+side)
      arm('skin',[[.23,.894,0,.048],[.248,.862,0,.047],[.258,.845,.001,.047],
        [.273,.824,.004,.046],[.296,.791,.009,.043],[.332,.743,.019,.033]])
      arm('glove',[[.315,.757,.016,.038],[.345,.715,.024,.036,.04],[.363,.684,.028,.038,.052],
        [.379,.652,.032,.034,.055],[.386,.632,.033,.029,.052]],10)
      arm('band',[[.309,.771,.014,.042],[.313,.765,.015,.047],[.335,.732,.021,.045],[.338,.727,.022,.038]],10)
      arm('glove',[[.354,.702,.046,.022],[.345,.681,.067,.025],[.34,.662,.077,.022],[.338,.641,.082,.018]],8)
      arm('skin',[[.339,.652,.08,.016],[.337,.635,.084,.016],[.338,.619,.085,.015],
        [.341,.61,.085,.012],[.344,.605,.084,.006]],8)
      for(let j=0;j<4;j++){
        const z=-.004+.025*j,y=.559+.006*(j-2)**2,x=.431-.011*j
        arm('skin',[[.389-.005*j,.65,z,.017,.014],[x-.015,.616,z,.016,.013],
          [x,y+.021,z,.014,.012],[x+.002,y+.009,z,.013,.011],[x,y,z,.007,.006]],7)
      }

      joint('leg'+side,[s*.098,.65,0])
      joint('shin'+side,[s*.116,.392,.008],'leg'+side)
      loft('pants',14,[[.261,.067,.072,.12*s],[.302,.083,.086,.12*s],[.327,.091,.091,.119*s],
        [.343,.08,.083,.118*s],[.38,.084,.091,.116*s,.007],[.415,.08,.087,.114*s],
        [.511,.098,.107,.109*s],[.571,.103,.114,.105*s],[.63,.102,.12,.097*s],
        [.682,.094,.13,.091*s],[.752,.082,.108,.079*s]],([x,y,z],a)=>{
          const inside=-s*sin(a),t=clamp((y-.571)/.059)
          const depth=inside>.9?2.55:inside>.7?1.34:1
          return [x-s*(inside>.9?.004*t:0),y+.009*sin(3*a+24*y)*bell((y-.346)/.064),z*(1+t*(depth-1))]
        })
      const shoe=(u,y,v)=>[s*(.121+.19*v)+.982*u,y,.982*v-s*.19*u]
      function boot(tag,rows){
        sweep(tag,12,rows,([y,w,d,z=0],a)=>{
          const u=w*(.39*square(sin(a))+.61*sin(a)),v=z+d*(.44*square(cos(a))+.56*cos(a))
          return shoe(u,y,v)
        })
      }
      boot('sole',[[0,.078,.146,.046],[.01,.085,.155,.046],[.035,.085,.155,.046],[.042,.081,.15,.046]])
      boot('boot',[[.035,.081,.15,.046],[.064,.082,.149,.046],[.085,.079,.144,.044],[.103,.077,.135,.037],[.12,.074,.107,.016],
        [.147,.069,.082,0],[.192,.065,.07],[.285,.078,.081]])
      boot('cuff',[[.24,.078,.08],[.251,.089,.093],[.294,.09,.095],[.303,.081,.084]])
      boot('band',[[.154,.07,.079],[.164,.077,.083],[.201,.075,.08],[.206,.067,.073]])
      for(const k of [-1,1]){
        stem('brass',5,[[...shoe(s*.018,.18+.019*k,.084),.005],[...shoe(s*.059,.18+.019*k,.061),.005]])
        stem('brass',5,[[...shoe(s*(.039+.021*k),.159,.073-.012*k),.005],
          [...shoe(s*(.039+.021*k),.201,.073-.012*k),.005]])
      }
    }
    joint('head',[0,1.162,0])
    const portrait=new Set(),eyes=new Set()
    const pad=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2))
    const front=x=>.02+.187*Math.sqrt(max(0,1-(x/.191)**2))
    loft('face',36,[[1.179,.039,.061,0,.061],[1.185,.063,.081,0,.06],
      [1.197,.092,.112,0,.049],[1.217,.122,.139,0,.042],[1.24,.147,.155,0,.038],
      [1.265,.164,.169,0,.034],[1.287,.176,.177,0,.03],[1.308,.185,.181,0,.027],
      [1.329,.189,.184,0,.024],[1.345,.19,.186,0,.021],[1.365,.191,.187,0,.02],
      [1.386,.192,.188,0,.019],[1.408,.194,.189,0,.018],[1.433,.196,.191,0,.016],
      [1.462,.197,.191,0,.016],[1.512,.187,.181,0,.012],[1.576,.131,.15]],
      ([x,y,z])=>{
        const dx=abs(x)-.085
        const relief=.015*pad(dx-.025,y-1.302,.054,.038)-.016*pad(dx,y-1.36,.048,.034)
          +.008*pad(dx,y-1.419,.055,.02)+.012*pad(x,y-1.33,.021,.043)
          +.006*pad(x,y-1.26,.061,.03)-.004*pad(dx+.021,y-1.266,.017,.012)
        const p=[x,y,z+clamp(z*9)*relief]
        if(z>.08)portrait.add(p)
        return p
      })
    loft('nose',14,[[1.287,.009,.011,0,.208],[1.291,.024,.019,0,.212],
      [1.298,.031,.024,0,.213],[1.309,.03,.024,0,.214],[1.318,.024,.019,0,.212],
      [1.335,.014,.012,0,.206],[1.35,.009,.009,0,.201]])
    for(const s of [-1,1]){
      // Recess the rim in the cheek and wrap the cornea around the head.
      sweep('eye',24,[[.76,-.033],[1.04,-.013],[1,.003],[.91,.006],[.69,.009],[.4,.011],[.16,.012]],
        ([r,d],a,i)=>{
          const u=-r*sin(a),v=r*cos(a),x=s*.085+.051*u
          const p=[x,1.358+.004*s*u+(v>0?.039:.029)*v,front(x)+d]
          if(i>=2)eyes.add(p)
          return p
        })
      stem('brow',8,[[.043,1.42,.003],[.051,1.425,.009],[.068,1.436,.011],
        [.091,1.445,.01],[.112,1.445,.009],[.132,1.437,.006],[.145,1.422,.0015]]
        .map(([x,y,r])=>[s*x,y-.008+.003*s,front(x)+.005,r,r*.75]))
      oval('ear',[s*.185,1.332,.024],[.04,.055,.043],14,6,([x,y,z])=>
        [x+s*.22*(y-1.345)-s*.016*pad(z-.032,y-1.337,.021,.031)*clamp((s*x-.189)*40),y,z-.014*pad(x-s*.198,y-1.34,.017,.03)*clamp(z*22)])
    }
    loft('hair',26,[[1.196,.072,.085,0,-.05],[1.229,.137,.141,0,-.055],[1.316,.195,.209,0,-.04],
      [1.397,.222,.224,0,-.031],[1.472,.227,.235,0,-.028],[1.541,.214,.22,0,-.022],
      [1.6,.185,.19,0,-.025],[1.645,.131,.143,0,-.033],[1.664,.048,.055,0,-.041]],
      ([x,y,z],a,i)=>[x,y+[.29,.266,.202,.135,.086,.049,.022,.008,0][i]*clamp(.32+.88*cos(a))**2,z])
    for(const s of [-1,1]){
      for(let i=0;i<6;i++){
        const a=1.66+.275*i,tip=1.211+.037*cos(5*a+2*s)+.092*(1-i/5)**2
        const curl=(u,y,r,w)=>[s*r*sin(u),y,r*cos(u)-.049,w]
        const flare=i%2?.024:.061
        stem('hair',8,[curl(a+.18,1.431,.137,.036),curl(a+.13,1.379,.174,.058),
          curl(a+.084,tip+.08,.197,.051),curl(a,tip+.036,.201,.036),
          curl(a-.046,tip+.009,.186+flare,.018),curl(a-.137,tip+.009*sin(a*8),.216+flare,.002)])
      }
      stem('hair',8,[[s*.151,1.478,.091,.037],[s*.179,1.435,.085,.042],
        [s*.187,1.385,.09,.036],[s*.174,1.334,.103,.021],[s*.18,1.304,.114,.002]])
      stem('fringe',8,[[s*.12,1.466,.129,.032],[s*.161,1.441,.126,.03],
        [s*.199,1.408,.114,.021],[s*.228,1.396,.103,.012],[s*.26,1.406,.094,.002]])
      for(let i=0;i<4;i++){
        const a=1.892+.354*i,tip=1.495+.047*cos(7*a+s)
        const flick=(u,y,r,w)=>[s*r*sin(u),y,r*cos(u)-.029,w]
        stem('hair',8,[flick(a+.21,1.611,.11,.044),flick(a+.15,1.583,.164,.057),
          flick(a+.075,1.551,.201,.058),flick(a-.04,tip+.028,.229,.041),
          flick(a-.15,tip,.254,.023),flick(a-.267,tip+.009+s*.019,.282,.002)])
      }
    }
    stem('hair',10,[[-.084,1.611,-.101,.052],[-.12,1.648,-.147,.043],
      [-.16,1.661,-.172,.025],[-.219,1.643,-.194,.002]])
    stem('hair',9,[[-.06,1.61,-.091,.04],[-.091,1.645,-.112,.036],
      [-.105,1.675,-.136,.021],[-.084,1.721,-.152,.002]])
    // Short, uneven fringe with a longer point between the brows.
    for(const [x,u,y,d] of [[-.09,-.201,1.447,-.007],[-.024,-.161,1.458,.004],
      [-.041,-.016,1.417,.006],[-.009,.002,1.389,.024],[.062,.103,1.46,.004],[.114,.199,1.428,-.003]]){
      loft('fringe',10,[[y,.002,.003,u],[y+.019,.021,.014,.76*u+.24*x+.018*bell(u/.012)],
        [y+.045,.034,.024,.48*u+.52*x+.027*bell(u/.012)],[1.526,.061,.036,x],[1.572,.04,.026,.75*x]],
        ([v,h,z])=>[v,h-.47*v*v,.211-2.26*v*v+z+d-.078*clamp((h-1.492)*13)])
    }
    loft('band',32,[[1.397,.224,.245],[1.404,.241,.257],[1.457,.242,.259],[1.466,.224,.243]],
      ([x,y,z])=>[x,y+.376*max(z,0)+.085*min(z,0),z-.018])
    // Sweep the shield from hinge to hinge. Inset the two slots only across the brow.
    const profile=[[0,-.018],[.5,-.018],[1,-.018],[1.024,-.009],[1,.006],
      [.94,.005],[.93,0],[.79,0],[.76,-.013],[.625,-.013],[.598,0],
      [.423,0],[.395,-.013],[.26,-.013],[.23,0],[.057,0],[.05,.006],[0,.006],[-.022,-.006]]
    const shield=(a,t,d)=>{
      const f=cos(a),rise=.072+.131*f,bulge=.021*sin(PI*t)
      return [(.242+d+bulge*.35)*sin(a),1.394+.114*f+t*rise+d*.76*f,
        .008-.041*t+(.287-.154*t+bulge+d)*f]
    }
    const angles=Array.from({length:33},(_,i)=>PI*(i/32-.5))
    sweep('copper',profile.length,angles,(a,_,i,j)=>{
      const [t,d]=profile[j]
      return shield(a,t,d===-.013?d*clamp((.79-abs(a))*12):d)
    })
    for(const s of [-1,1]){
      stem('iron',14,[[.227*s,1.43,.008,.037],[.252*s,1.43,.008,.04]])
      stem('brass',14,[[.249*s,1.43,.008,.031],[.26*s,1.43,.008,.029],[.265*s,1.43,.008,.019]])
    }
    const brass=[[218,155,73],[.012,.007,.002],1,.53,.39,.15]
    const stitch=[163,105,61],ink=[58,28,24]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.027),up=n[1]
      const dash=t=>sin(t*335)>.04
      let c,ao=1
      switch(tag){
        case 'eye':{
          const dx=x-.085,dy=y-1.358-.004*dx/.051
          const u=dx/.051,v=dy/(dy>0?.039:.029),r=hypot(u,v)
          if(r>.939-.147*v)return [ink,undefined,1,0,.55,.04]
          const q=(X-Math.sign(X)*.08)/.03,p=(y-1.359)/.031,iris=hypot(q,p)
          c=mix([255,250,238],[166,115,97],(v-.34)*1.1)
          if(iris<1){
            c=mix([67,29,19],[201,120,48],.31-.76*p+.068*sin(22*atan2(q,p)))
            c=mix(c,ink,(iris-.81)*5.6)
            c=mix(c,[26,14,14],(.626-hypot(q,(p-.075)*.93))*18)
            if(hypot(q+.35,p-.41)<.211||hypot(q-.38,p+.33)<.125)
              return [[255,255,251],[.6,.58,.53],1,0,.16,0]
          }
          return [c,undefined,1,0,.23,0]
        }
        case 'brow':return [mix(ink,[142,55,32],.57+.34*up),undefined,1,0,.61,.12]
        case 'face':{
          c=mix([211,124,93],[251,187,145],(y-1.178)*9)
          c=mix(c,[250,102,89],.58*pad(x-.119,y-1.303,.052,.034)+.27*pad(x,y-1.311,.102,.029))
          if(z>.093){
            const dx=x-.085,dy=y-1.358
            const r=hypot(dx/.051,(dy-.08*dx)/.044)
            c=mix(c,[166,78,52],.59*clamp((1.32-r)*2.6))
            if(dx>.037&&dx<.06&&abs(dy-.017-.37*(dx-.044))<.009*clamp((.06-dx)*75))c=ink
            const t=x/.071,lip=y-1.263-.008*t*t+.046*X
            const gap=.041*max(0,1-t*t)
            c=mix(c,[199,84,61],.6*pad(x,lip+gap,.053,.009))
            c=mix(c,[255,207,154],.57*pad(x,lip+gap+.011,.041,.006))
            c=mix(c,[116,45,29],pad(x-.066,lip,.006,.006))
            if(t<1&&lip<.003&&lip>-gap-.002){
              c=[65,23,22]
              if(lip<-.003&&lip>-.016+.012*t*t&&t<.86)c=mix([255,242,226],[196,131,98],t*t)
              else if(lip<-.024-.017*t*t)c=mix([217,102,91],[152,51,51],t)
            }
            ao-=.2*pad(x,y-1.291,.031,.013)
          }
          ao-=.34*clamp((y-1.382)*11)+.15*clamp((x-.138)*17)+.067*pad(x,y-1.372,.13,.06)
          return [c,undefined,ao,0,.68,.12]
        }
        case 'ear':return [mix([243,149,111],[164,65,46],.73*pad(x-.197,y-1.34,.017,.029)+.77*pad(z-.03,y-1.336,.021,.032)),undefined,1,0,.66,.12]
        case 'nose':{
          c=mix([233,152,109],[228,122,90],.51*pad(x,y-1.303,.026,.014))
          c=mix(c,[137,60,42],.87*pad(x-.016,y-1.297,.005,.004))
          return [c,undefined,1,0,.61,.12]
        }
        case 'skin':return [[229,151,111],undefined,1-.31*clamp((y-1.118)*14)-.28*clamp(1-abs(y-.88)*23)-.2*clamp(1-abs(y-.432)*25),0,.65,.12]
        case 'hair':case 'fringe':{
          const strand=tag==='fringe'?202*(X+(X<-.045?-.91:X>.078?.96:.24)*(y-1.46)):43*a+4*sin(14*y+2*a)
          const line=cos(strand+1.4*w)
          const glint=bell((y-1.447-.043*sin(4*a)-.007*line)/.024)
          c=mix([83,23,19],[204,85,42],.46+.24*up+.093*line+.33*glint+.12*b)
          ao=1-.35*bell((y-1.402-.37*z)/.053)-.16*clamp((1.31-y)*12)
          return [c,undefined,ao,0,.54,.22]
        }
        case 'copper':{
          const f=Math.sqrt(max(0,1-(x/.247)**2))
          const t=(y-1.394-.114*f)/(.072+.131*f)
          const slot=min(abs(t-.322),abs(t-.687))
          if(x<.17&&slot<.082)return [[44,25,22],undefined,.76,.46,.46,.15]
          const patina=.37+.68*w+.53*b+.38*g+.09*up
          c=mix([95,52,39],[192,113,67],patina)
          c=mix(c,[67,52,49],(.28-patina)*3)
          if(x<.178&&slot<.116)c=mix(c,[212,141,84],.58)
          if(t<.07||t>.921)c=mix(c,[207,139,82],.55)
          return [c,undefined,1,.54,.39+.14*b,.45]
        }
        case 'scarf':case 'fold':case 'tail':{
          const v=tag==='tail'?X+.17*y:y+(tag==='fold'?-.22*X:.19*X)-.45*x*clamp(z*9)
          const u=tag==='tail'?y-.16*X:.145*a+.22*y
          const plaid=.13*cos(241*u)+.154*cos(225*v)+.055*sin(417*(v+u))
          c=mix([121,37,19],[238,128,45],.48+.23*up+plaid+.13*b+.07*cos(v*92))
          if(tag==='fold')ao=1-.33*clamp((y-1.115)*15)
          if(tag==='scarf')ao=1-.31*bell((y+.058*cos(a)-.019*sin(2*a)-1.112)/.014)
          if(tag==='tail')ao=1-.38*clamp((y-.985)*14)
          break
        }
        case 'sleeve':case 'roll':case 'shirt':{
          const h=y+.009*w+.004*b,pleat=tag==='shirt'?sin(92*h+53*x):sin(174*h+94*x)
          c=mix([155,109,78],[255,231,185],.69+.22*n[1]+.095*pleat+.1*b)
          ao=tag==='shirt'?1-.32*bell((x-opening(y))/.029)-.25*bell((y-.777)/.027)
            :1-.31*clamp((y-.961)*10)-.25*bell((x-.167)/.034)
          if(tag==='shirt'&&z>.09){
            const neck=y-.944-1.96*x
            if(neck>0)c=[237,152,108]
            if(abs(neck)<.008)c=[104,53,33]
          }
          if(tag==='sleeve')ao*=1-.31*bell((y+.53*x-1.048)/.012)
          break
        }
        case 'brass':
          if(y>1.38){
            const r=hypot(z-.008,y-1.43)
            if(abs(r-.021)<.003)return [[121,65,29],undefined,1,.55,.43,.14]
          }
          return brass
        case 'buckle':{
          const d=abs(y-.755)
          if(x>.036||d>.025||x+d<.017)return brass
          return [[141,81,38],undefined,1,.56,.36,.21]
        }
        case 'iron':return [[84,72,69],undefined,.91+.24*up,.58,.39,.4]
        case 'sole':c=y>.027?[119,69,39]:[44,32,30];break
        case 'pants':{
          c=mix([53,41,36],[112,94,79],.5+.23*up+.11*sin(66*x+22*y)+.2*b)
          ao=1-.33*bell((y-.303)/.026)-.39*clamp((y-.645)*13)-.31*clamp((.037-x)*32)
          if(abs(z)<.004&&x>.15)ao*=.64
          break
        }
        case 'bag':case 'flap':{
          const u=.72*(X-.193-.17*(y-.655))-.694*(z-.048),v=y+.12*u
          c=tag==='bag'?[109,53,30]:[130,66,40]
          const seam=min(abs(v-.663),abs(v-.591),abs(abs(u)-.048))
          if(seam<.002&&sin((u+v)*368)>0)c=[170,109,66]
          if(tag==='bag')ao=1-.48*clamp((v-.624)*24)
          return [c,undefined,ao,0,.54,.34]
        }
        case 'boot':{
          const v=z+.19*(x-.121),u=x-.121-.19*z
          const edge=v-.139+4*u*u
          if(edge>0)return [mix([50,39,36],[116,106,97],.42+.33*up+.29*b),undefined,edge<.006?.65:1,.56,.42,.29]
          c=mix([59,31,23],[127,67,39],.47+.25*up+.091*sin(96*y))
          ao=1-.36*bell((y-.149)/.018)-.23*bell(edge/.01)
          return [c,undefined,ao,0,.48,.3]
        }
        case 'vest':case 'strap':case 'belt':case 'keeper':case 'glove':case 'band':
        case 'cuff':case 'apron':case 'lace':{
          const trim=tag==='strap'||tag==='band'||tag==='cuff'||tag==='lace'
          c=mix([52,26,20],[159,92,52],.36+.24*up+.15*b+.08*w+(trim?.26:0))
          let seam
          if(tag==='vest'){
            seam=z>0?x-opening(y)-.012:y-.943-.29*x
            ao=1-.32*clamp((y-1.017)*11)-.36*bell((y-.789)/.029)-.27*bell((x-.144)/.031)
          }
          if(tag==='strap')seam=abs(x-.154+.098*(1.057-y))-.021
          if(tag==='apron')seam=y-.454-.044*bell(x/.035)-.014*(x/.155)**2
          if(tag==='belt')seam=abs(y-.755)-.024
          if(tag==='cuff')seam=abs(y-.272)-.016
          if(tag==='band'&&y>1)seam=abs(y-1.439-.376*max(z,0)-.085*min(z,0))-.019
          if(seam!==undefined){
            ao*=1-.48*bell(seam/.006)
            if(abs(seam)<.0036&&dash(X+y-z))return [stitch,undefined,1,0,.77,.13]
          }
          return [c,undefined,ao,0,.51,.34]
        }
      }
      return [c,undefined,ao,0,.82,.31]
    }
    const mesh=finish('Forge Apprentice',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Give the eyes five times the linear UV density and the front of the face three times.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const points=face.map(i=>mesh.points[i])
      const [a,b,c]=points
      const scale=points.every(p=>eyes.has(p)) ? 5 : points.every(p=>portrait.has(p)) ? 3 : 1
      normals.push(scale>1?[0,0,1]:V.norm(V.cross(V.sub(b,a),V.sub(c,a))))
      if(scale===1)return face
      return face.map(i=>{
        if(!detail.has(i))detail.set(i,atlasPoints.push(V.mul(mesh.points[i],scale))-1)
        return detail.get(i)
      })
    })
    mesh.uvs=unwrap(atlasPoints,charts,normals,{size:2048,margin:.004}).uvs
    mesh.bakeUVs=true
    S.bake()
    for(const name in parts)parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const phase=t*2*PI/3
      for(const side of ['L','R'])pup.pose['arm'+side]={rot:[-.9*sin(phase),0,(side==='L'?1:-1)*sin(phase)]}
      pup.pose.head={rot:[1.6*sin(phase),4*sin(phase),0]}
      pup.pose.cloak={rot:[1.1*sin(phase),0,.6*sin(phase)]}
    }
    const puppet=K.puppet(B.finish(),{parts,pose})
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:3,pose}]})
    // Retain the named pivots and discard auxiliary sculpt cells.
    const order=['body','cloak','armL','forearmL','armR','forearmR','legL','shinL','legR','shinR','head']
    const anchors=order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      const parent=parts[joint.name].parent
      return {...joint,parent:parent ? order.indexOf(parent) : null}
    })
    model.animations[0].duration=3
    for(const frame of model.animations[0].frames)frame.matrices=anchors.map(i=>frame.matrices[i])
    // Blend along each limb, so a nearby hand cannot influence the pouch.
    // The arm coordinate follows the 30 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      head:[-.056,.052],cloak:[0,.19]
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
        if(w>0)weights.push([order.indexOf(name),w])
        rest-=w
        name=parent
      }
      return weights
    })
    return model
  }
  return {id:'forge_apprentice_f',name:'Forge Apprentice',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
