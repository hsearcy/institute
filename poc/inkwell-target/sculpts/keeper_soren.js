const {unwrap}=require('@shapeshift-labs/ink-studio/cli/glb-uv')
const meadow=require('./meadow')
module.exports=kit=>{
  const {KIT:K}=kit
  const {sin,cos,abs,hypot,max,min,PI,atan2,exp}=Math
  function build(seed,options) {
    const {B,S,V,sweep,loft,oval,stem,finish,bind,mix,clamp}=meadow(kit,seed)
    const tags=K.deform.tags(S),parts={}
    function joint(name,pivot,parent='body') {
      bind(name)
      parts[name]={pivot,parent:name==='body'?undefined:parent,slices:1}
      S.ball(pivot,.06,[1,2,3],{tag:name,res:.029})
    }
    joint('body',[0,.68,0])
    const round=t=>Math.sign(t)*abs(t)**.57
    const bell=t=>exp(-t*t)
    const portrait=new Set()
    loft('coat',32,[[.813,.184,.144],[.88,.18,.14],[.927,.196,.152],
      [1.043,.209,.156],[1.127,.224,.14],[1.179,.191,.119],[1.21,.101,.084]],
      ([x,y,z],a)=>[x,y,z+.006*cos(9*a)*bell((y-.927)/.083)])
    loft('skin',16,[[1.121,.088,.09],[1.247,.087,.091],[1.36,.109,.104]])
    loft('linen',28,[[1.114,.141,.126],[1.212,.119,.107],[1.257,.111,.109],[1.241,.079,.077]],
      ([x,y,z],a,i)=>{
        const front=max(0,cos(a))
        return [x,y-[.043,.09,.119,.113][i]*front**6,z+[.016,.048,.047,0][i]*front**3]
      })
    loft('belt',28,[[.814,.19,.153],[.823,.2,.162],[.888,.197,.159],[.896,.186,.148]])
    for(const s of [-1,1]){
      stem('brass',6,[[-.053,.856+s*.033,.166,.009],[.053,.856+s*.033,.166,.009]])
      stem('brass',6,[[s*.046,.821,.166,.009],[s*.046,.891,.166,.009]])
    }
    stem('brass',7,[[-.047,.856,.17,.007],[.012,.856,.17,.007]])
    const bag=(tag,rows)=>sweep(tag,16,rows,([y,w,d,h],a)=>{
      const u=w*round(sin(a)),v=h+d*round(cos(a))
      return [.186-.24*(y-.763)+.57*v+.82*u,y+.15*u,.117+.82*v-.57*u]
    })
    bag('pouch',[[.675,.048,.03,0],[.689,.072,.05,0],[.76,.073,.052,0],[.839,.066,.041,0],[.86,.05,.03,0]])
    bag('flap',[[.751,.029,.014,.053],[.782,.064,.019,.047],[.836,.068,.026,.032],[.863,.054,.024,.008]])
    oval('brass',[.223,.775,.17],[.013,.014,.012],8,4)
    joint('cloak',[0,1.215,-.08])
    // The center seam opens over the knees.
    const vent=a=>.123*bell(a/.144)
    loft('skirt',44,[[.519,.25,.177],[.531,.257,.184],[.571,.249,.18],[.711,.214,.162],
      [.802,.19,.148],[.854,.181,.141]],([x,y,z],a,i)=>{
        const t=[1,1,.85,.17,0,0][i],fold=1+t*(.022*sin(9*a)+.012*cos(6*a))
        return [x*fold,y+t*(vent(atan2(x,z))+.014*sin(3*a)),z*fold]
      })
    loft('tail',16,[[.748,.06,.012,-.123,.172],[.774,.069,.022,-.122,.177],
      [.86,.069,.025,-.119,.182],[.97,.069,.024,-.108,.178],[1.045,.065,.024,-.114,.156],
      [1.086,.05,.016,-.112,.125]],([x,y,z],a)=>[x,y-.19*(x+.12),z+.42*(x+.12)+.005*sin(5*a)])
    const drape=a=>.149*max(0,cos(a))**2+.044*max(0,-cos(a))**2-.019*sin(2*a)
    loft('scarf',48,[[1.078,.232,.172],[1.099,.317,.219],[1.138,.335,.228],
      [1.167,.32,.216],[1.185,.315,.232],[1.221,.284,.215],[1.231,.235,.178],
      [1.263,.242,.188],[1.287,.206,.17],[1.272,.138,.135],[1.209,.1,.102]],
      ([x,y,z],a,i)=>{
        const lift=i<4?.014*sin(2*a):i<7?-.029*sin(2*a):.008*sin(3*a)
        return [x,y-drape(a)+lift-.027*sin(a)**2,z-.008]
      })
    bind('body')
    // Raise the shield above the crossed folds and give its face a portrait chart.
    sweep('shield',20,[[-.069,.003],[-.049,.038],[-.032,.051],[.038,.058],[.046,.052],[.066,.004]],
      ([v,w],a)=>{
        const u=w*round(sin(a)),d=.015*round(cos(a))
        const p=[-.129+u-.26*d,1.047+v,.217+.26*u+d]
        if(cos(a)>.001)portrait.add(p)
        return p
      })
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.213,1.131,0])
      const arm=(tag,rows,count=14)=>stem(tag,count,rows.map(([x,...rest])=>[s*x,...rest]))
      arm('sleeve',[[.181,1.153,0,.071],[.22,1.11,0,.084],[.26,1.036,0,.077],
        [.286,1.004,0,.085],[.309,.951,0,.072]])
      arm('panel',[[.175,1.153,0,.055],[.203,1.124,0,.079],[.239,1.073,0,.086],
        [.256,1.045,0,.084]])
      joint('forearm'+side,[s*.317,.944,0],'arm'+side)
      arm('skin',[[.281,1.002,0,.052],[.307,.962,0,.058],[.33,.927,.004,.056],[.358,.882,.01,.052],
        [.4,.817,.024,.039],[.414,.79,.033,.04,.046],[.432,.763,.037,.045,.057],
        [.452,.731,.046,.04,.058],[.463,.708,.051,.023,.048]],12)
      arm('roll',[[.281,.999,0,.075],[.289,.985,0,.092],[.311,.954,0,.086],
        [.324,.934,0,.092],[.333,.921,0,.071]],12)
      arm('skin',[[.426,.766,.065,.019],[.419,.751,.085,.024],[.412,.725,.1,.02],
        [.409,.706,.109,.018],[.411,.696,.11,.012]],8)
      for(let i=0;i<4;i++){
        const z=.011+.026*i,y=.636+.006*abs(i-2)+.005*max(0,1-i),x=.515-.005*i
        arm('skin',[[.444,.743,z+.005,.014],[.465-.002*i,.712,z+.004,.021,.016],
          [x-.017,y+.04,z+.007,.018,.014],[x-.003,y+.018,z+.009,.016,.013],
          [x,y+.007,z+.008,.013],[x-.002,y,z+.008,.007]],8)
      }
      joint('leg'+side,[s*.11,.665,0])
      joint('shin'+side,[s*.127,.393,.008],'leg'+side)
      const leg=(tag,rows,count=16)=>loft(tag,count,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
        ([x,y,z],a)=>[x,y+(tag==='cuff'?.009*s*sin(a)-.006*cos(a):0),z])
      leg('pants',[[.297,.072,.074,.134,0],[.331,.107,.097,.131,0],[.36,.103,.103,.13,.004],
        [.392,.096,.092,.127,.008],[.43,.101,.103,.124,.004],[.548,.113,.111,.115,0],[.69,.103,.106,.095,0]])
      leg('cuff',[[.252,.08,.079,.134,0],[.264,.091,.091,.134,0],[.298,.096,.096,.133,0],[.315,.096,.096,.133,0],[.324,.085,.09,.133,0]])
      // Local foot axes point the toes slightly out. The soles stay level.
      const foot=(tag,rows,count=16)=>sweep(tag,count,rows,([y,w,d,h=0],a)=>{
        const u=w*round(sin(a)),v=h+d*round(cos(a))
        return [s*(.135+.225*v)+.974*u,y,.974*v-s*.225*u]
      })
      foot('sole',[[0,.078,.14,.048],[.012,.086,.15,.048],[.035,.085,.148,.048]])
      foot('boot',[[.026,.083,.146,.048],[.06,.085,.147,.048],[.084,.08,.135,.04],
        [.106,.074,.108,.022],[.135,.069,.081,.004],[.172,.069,.074],[.224,.078,.08],[.29,.086,.086]],16)
      for(let i=0;i<4;i++)for(const dir of [-1,1]){
        const y=.119+.034*i
        stem('lace',6,[-1,0,1].map(t=>{
          const u=.038*t,v=.082+.027*clamp((.154-y-.014*dir*t)*24)-.008*t*t+.004*dir
          return [s*(.135+.225*v+.974*u),y+.014*dir*t,.974*v-.225*u,.006]
        }))
      }
    }
    joint('head',[0,1.284,0])
    sweep('face',52,[[1.264,.047,.098,0,.068],[1.276,.083,.132,0,.062],[1.298,.122,.155,0,.048],
      [1.323,.155,.171,0,.034],[1.348,.18,.181,0,.03],[1.376,.197,.19,0,.028],
      [1.401,.208,.194,0,.024],[1.422,.213,.195,0,.022],[1.442,.216,.198,0,.019],
      [1.461,.217,.2,0,.018],[1.478,.218,.201,0,.018],[1.497,.219,.202,0,.017],
      [1.516,.22,.203,0,.017],[1.535,.22,.205,0,.016],[1.564,.221,.207,0,.014],
      [1.641,.211,.195,0,.011],[1.699,.18,.16],[1.745,.115,.111]],
      ([y,w,d,,offset=0],a)=>{
        // Concentrate the rings across the eyelids and round the cheek into the temple.
        const u=a-.35*sin(a),x=w*sin(u),z=offset+d*cos(u),dx=abs(x)-.098
        const cheek=bell((abs(x)-.126)/.059)*bell((y-1.411)/.04)
        const socket=hypot(dx/.054,(y-1.478)/.043)
        const lid=.012*bell((socket-1.34)/.35)*clamp((y-1.480)*27)
        const bridge=.014*bell(x/.024)*bell((y-1.426)/.052)
        const lip=.009*bell(x/.059)*bell((y-1.352)/.012)
        const p=[x,y,z+clamp(z*8)*(.012*cheek+lid+bridge+lip+.02*bell(socket/.72)-.012*bell(socket/1.26))]
        if(z>.093)portrait.add(p)
        return p
      })
    oval('nose',[0,1.401,.224],[.034,.021,.026],16,6)
    for(const s of [-1,1])oval('ear',[s*.216,1.431,.06],[.048,.063,.052],14,5,
      ([x,y,z])=>[x+s*(.22*(y-1.430)-.022*bell((z-.072)/.027)*bell((y-1.440)/.037)),y,z])
    loft('beard',48,[[1.225,.037,.033,0,.146],[1.232,.082,.078,0,.116],
      [1.252,.128,.115,0,.107],[1.29,.162,.148,0,.084],[1.316,.185,.156,0,.074],
      [1.331,.185,.148,0,.071]],([x,y,z],a,i)=>{
        const t=i/5,f=cos(a),rise=.091*sin(a)**4+.031*sin(2*a)**2+.066*max(0,-f)
        const r=.004*sin(17*a+13*y)*t
        return [x+r*sin(a),y+t*rise-.018*t**3*max(0,f)**8,z+r*f]
      })
    for(const s of [-1,1]){
      stem('beard',10,[[s*.135,1.328,.132,.033],[s*.166,1.355,.112,.029],
        [s*.182,1.393,.106,.025],[s*.191,1.441,.109,.021],[s*.194,1.486,.1,.015]])
      stem('moustache',12,[[s*.002,1.374,.224,.011],[s*.019,1.376,.231,.015],
        [s*.041,1.378,.224,.014],[s*.068,1.374,.216,.012],
        [s*.084,1.359,.202,.008],[s*.098,1.356,.193,.002]])
    }
    loft('hair',32,[[1.309,.143,.156],[1.395,.215,.2],[1.486,.237,.228],[1.589,.248,.246],
      [1.678,.229,.225],[1.744,.172,.181],[1.78,.109,.119],[1.786,.04,.055]],
      ([x,y,z],a,i)=>{
        const ripple=.009*cos(9*a+y*12)+.005*sin(6*a-19*y)
        return [x+ripple*sin(a)-.024*(i/7)**3,y+max(0,cos(a))**1.6*[.32,.27,.202,.126,.051,.015,.003,0][i],
          z-.032+ripple*cos(a)]
      })
    for(const s of [-1,1]){
      for(let i=0;i<5;i++){
        const a=1.66+i*.337,h=1.319+.032*cos(i*3+1)+.009*s
        const lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.04,w]
        stem('hair',12,[lock(a+.08,1.685,.173,.042),lock(a+.06,1.6,.203,.063),
          lock(a,1.514,.212,.061),lock(a-.126,1.462,.198,.058),lock(a-.087,1.413,.189,.055),
          lock(a+.053,h+.046,.182,.042),lock(a+.102,h+.016,.207,.023),
          lock(a+.06,h,.241,.003)])
      }
      stem('silver',10,[[s*.157,1.631,.105,.047],[s*.187,1.573,.108,.05],
        [s*.201,1.521,.104,.04],[s*.201,1.476,.107,.025],[s*.19,1.429,.112,.008]])
      stem('silver',9,[[s*.17,1.581,.141,.023],[s*.197,1.554,.139,.028],
        [s*.229,1.522,.119,.021],[s*.264,1.517,.095,.003]])
      stem('hair',10,[[s*.109,1.717,.015,.052],[s*.173,1.695,.043,.068],
        [s*.224,1.632,.052,.061],[s*.247,1.576,.051,.043],
        [s*.266,1.544,.034,.024],[s*.307,1.57,.012,.003]])
      const l=s<0?.016:0
      stem('fringe',14,[[.049+.004*s,1.632,.2,.009],[.047+s*.016,1.663,.202,.03],
        [.044+s*.043,1.697,.186,.051],[.036+s*.073,1.717+l,.166,.053],
        [.021+s*.114,1.713+l,.152,.058],[.015+s*.149,1.666+l,.151,.061],
        [s*.179,1.606+l,.144,.055],[s*.21,1.577+l,.141,.034],
        [s*.243,1.559+l,.13,.019],[s*.288,1.589+l,.102,.003]])
      stem('hair',9,[[s*.04,1.731,-.067,.037],[s*.115,1.734,-.044,.053],
        [s*.177,1.713,-.021,.048],[s*.229,1.674,-.019,.031],
        [s*.27,1.667,-.033,.02],[s*.304,1.702,-.047,.002]])
    }
    stem('fringe',10,[[.045,1.674,.21,.019],[-.018,1.683,.202,.039],[-.07,1.63,.199,.034],
      [-.117,1.596,.186,.021],[-.157,1.593,.17,.003]])
    stem('hair',8,[[.036,1.741,.064,.041],[.025,1.774,.053,.029],[-.001,1.794,.039,.017],
      [-.063,1.809,.032,.003]])
    const ink=[55,33,24],stitch=[224,181,114],brass=[[213,151,67],[.038,.015,.002],1,.55,.32,.12]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z),up=n[1]
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([211,136,97],[241,180,140],(y-1.299)*8)
          c=mix(c,[236,121,94],.5*exp(-((x-.132)**2/.0022+(y-1.413)**2/.001)))
          if(z>.091){
            const dx=x-.098,dy=y-1.478,u=dx/.048,v=(dy+.058*dx)/.025
            const r=hypot(u*(1+.09*v),v*(v<0?1.21:1))
            c=mix(c,[149,72,47],.72*clamp((1.51-r)*1.95))
            if(r<1){
              const p=(dx+.004)/.025,q=(dy-.002)/.027,iris=hypot(p,q)
              let eye=mix([255,249,238],[171,120,96],(v-.15)*1.16)
              if(iris<1){
                eye=mix([54,53,22],[179,170,70],.42-.7*q+.064*sin(24*atan2(p,q)))
                eye=mix(eye,ink,(iris-.79)*5)
                eye=mix(eye,[25,13,16],(.64-hypot(p,(q-.046)*.89))*12)
                if(hypot(Math.sign(X)*(dx+.004)+.011,dy-.015)<.007||
                  hypot(Math.sign(X)*(dx+.004)-.013,dy-.007)<.0038)
                  return [[255,255,252],[.63,.61,.54],1,0,.19,0]
              }
              return [eye,undefined,1,0,.2,0]
            }
            if(v>-.08&&r<1.08+.2*v)c=[49,23,17]
            const brow=y-1.548+4.7*(dx+.009)**2-.05*dx
            if(abs(dx)<.058&&abs(brow)<(.013-.092*dx)*clamp((.058-abs(dx))/.012))c=mix(ink,[152,118,94],.41+.14*sin(dx*480+brow*320+b))
            const crease=y-1.593-1.5*x*x+.002*cos(64*x)
            const laugh=dy+.017+.22*dx
            const lines=bell(x/.079)*(bell(crease/.002)+bell((crease-.019)/.002))
              +bell((dx-.053)/.023)*(bell(laugh/.002)+bell((laugh+.009+.3*dx)/.002))
            c=mix(c,[158,77,53],.31*lines)
            const lip=y-1.342-3.88*x*x-.01*X
            if(x<.069&&abs(lip)<.0044-.026*x||hypot(x-.065,lip)<.005)c=[83,34,19]
            else if(x<.041&&abs(lip+.011)<.005)c=mix(c,[255,189,140],.26*bell((lip+.011)/.004))
            ao-=.21*exp(-(x*x/.0009+(y-1.386)**2/.00016))
          }
          ao-=.42*clamp((y-1.525)*7)+.26*clamp((x-.12)*13)
          return [c,undefined,ao,0,.61,.12]
        }
        case 'nose':{
          const nostril=bell((x-.017)/.006)*bell((y-1.393)/.004)
          c=mix([244,181,139],[231,134,95],.71*bell((y-1.397)/.013))
          return [mix(c,[138,66,36],nostril),undefined,1,0,.59,.12]
        }
        case 'ear':return [mix([237,165,122],[131,59,38],.94*bell((z-.074)/.022)*bell((y-1.440)/.033)),undefined,1,0,.6,.08]
        case 'skin':return [[234,164,121],undefined,1-.36*bell((y-.92)/.044)-.25*clamp((y-1.17)*9),0,.64,.13]
        case 'hair':case 'fringe':case 'silver':case 'beard':case 'moustache':{
          const beard=tag==='beard',silver=tag==='silver',lip=tag==='moustache'
          const curve=lip?y*6+16*x*x-3*x:beard?atan2(X,z-.04)+.03*sin(47*y+5*a):
            silver?4*y+3*x:tag==='fringe'?4.8*hypot(X-.046,y-1.49)-.63*x:a+.115*sin(21*y+3*a)
          const strand=sin(38*curve+.9*w)+.66*sin(82*curve+.5*b)+.52*sin(149*curve+g)
          const glint=bell((y-1.591-.09*cos(a*2)-.006*strand)/.034)
          const tone=.39+.16*up+.11*strand+.19*glint+.11*b+.08*w
          c=mix([58,34,27],[173,126,88],tone)
          const grey=silver?1:lip?.75:beard?.42+.29*bell(x/.096):0
          c=mix(c,mix([73,61,54],[222,215,201],tone+.055+(silver?.21:0)),grey)
          return [c,undefined,1-.29*clamp((1.42-y)*8)*clamp(-z*9),0,.57,.19]
        }
        case 'linen':{
          const edge=1.257-y-.119*max(0,cos(a))**9
          c=mix([192,142,86],[246,216,168],clamp((z-.062)*17)+.26)
          if(abs(edge-.011)<.004)c=[165,109,60]
          break
        }
        case 'scarf':case 'tail':{
          const theta=atan2(X,z+.018),v=y+drape(theta)+.027*sin(theta)**2
          const u=X+.117+.055*(.9-y)
          const knit=tag==='tail'?cos(215*(y+.86*abs(u% .045)))+.64*cos(285*u):
            cos(74*theta+2.3*sin(v*42))+.41*cos(148*theta-3*sin(v*58))
          c=mix([38,63,39],[103,127,76],.54+.19*up+.16*knit+.12*w+.09*b)
          if(tag==='scarf')ao=1-.34*bell((v-1.165)/.017)-.29*bell((v-1.232)/.015)
          else ao=1-.3*clamp((y-.955)*9)-.23*bell((abs(u)-.051)/.006)
          break
        }
        case 'shield':{
          const u=abs((X+.129+.26*(z-.217))/1.0676),v=y-1.047
          const rim=min(.054-u,.066-v-.44*u,.068+v-.59*u)
          if(rim<.004||abs(rim-.013)<.0025||hypot(u-.037,v-.028)<.005)return brass
          if(rim<.009)return [[102,58,25]]
          if(hypot(u/(1-.34*sin(v*110)),v+.009)<.011)return [[255,211,84],[.72,.34,.04],1,0,.27,.06]
          if((v>-.023&&v<.012&&abs(u-.017+.1*v)<.0035)||
             (abs(v+.028)<.005&&u<.023)||(v>.01&&v<.029&&u<.036-v)||
             abs(hypot(u,v-.031)-.007)<.0028)return [[83,46,21]]
          return [mix([163,92,34],[255,208,110],.55+.32*sin(67*v)),undefined,1,.38,.42,.13]
        }
        case 'coat':case 'skirt':case 'sleeve':case 'panel':case 'roll':{
          const h=y+.52*(x-.25)
          c=mix([122,75,43],[196,151,101],.53+.21*up+.18*w+.14*b+.095*cos(11*a+7*y))
          let edge
          if(tag==='skirt'){
            edge=y-.519-vent(a)-.014*sin(3*a)
            ao=1-.36*bell((y-.82)/.042)
          }else if(tag==='coat'){
            ao=1-.37*clamp((y-.962)*9)-.32*bell((y-.891)/.024)
            if(z>0&&x<.01)c=[121,70,32]
          }else{
            edge=tag==='panel'?h-1.048:h-.965
            if(tag==='panel')ao=.81
            if(tag==='sleeve')ao=1-.32*bell((h-1.054)/.026)-.39*bell((h-1.027)/.019)
            if(tag==='roll')ao=1-.27*bell((h-.991)/.008)
          }
          if(edge<.011)c=[110,67,40]
          if(abs(edge-.021)<.003&&cos(275*X+215*z+61*y)>-.2)c=stitch
          break
        }
        case 'brass':return brass
        case 'pouch':case 'flap':{
          const u=.82*(x-.186+.24*(y-.763))-.57*(z-.117)
          const h=y-.15*u
          c=tag==='pouch'?[90,49,29]:[134,79,43]
          if(abs(h-.765-8*u*u)<.0035&&cos(358*u)>-.2||abs(abs(u)-.057)<.003&&sin(301*y)>0)c=stitch
          if(tag==='pouch')ao=1-.44*clamp((h-.732)*22)
          break
        }
        case 'pants':{
          c=mix([46,40,29],[109,98,64],.46+.25*up+.1*sin(76*y+6*a)+w*.2)
          ao=1-.43*clamp((y-.425)*9)-.33*bell((y-.325)/.017)
          break
        }
        case 'lace':c=[185,131,75];break
        case 'sole':c=y<.021?[47,29,23]:[117,67,39];break
        case 'cuff':case 'belt':case 'boot':{
          c=mix([53,29,22],[138,79,43],.43+.21*up+.17*b+.16*w)
          if(tag==='belt'){
            if(z>0&&cos(16*a)>.948&&abs(y-.856)<.006)c=ink
            ao=1-.36*bell((abs(y-.855)-.029)/.004)
          }else if(tag==='cuff')ao=1.2-.48*bell((y-.27)/.008)
          else {
            const u=.974*(x-.135)-.225*z,v=.974*z+.225*(x-.135)
            ao=1-.37*clamp((y-.221)*28)-.29*bell((v-.141)/.008)
            if(v>.054&&abs(u)<.037&&y>.103)ao*=.69
          }
          return [c,undefined,ao,0,.5,.29]
        }
      }
      return [c,undefined,ao,0,.83,.29]
    }
    const mesh=finish('Keeper Soren',options,paint)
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
      for(const s of [-1,1])pup.pose[s>0?'armL':'armR']={rot:[0,0,s*1.1*sin(phase)]}
      pup.pose.head={rot:[1.6*sin(phase),4*sin(phase),0]}
      pup.pose.cloak={rot:[1.1*sin(phase),0,.6*sin(phase)]}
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
    // Blend along each limb, so a nearby hand cannot influence the pouch.
    // The arm coordinate follows the 31 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      cloak:[-.095,.206]
    }
    function influence(name,[x,y]){
      if(name==='head')return 1
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind.endsWith('arm') ? .86*(py-y)+.51*(abs(x)-abs(px)):py-y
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
  return {id:'keeper_soren',name:'Keeper Soren',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
