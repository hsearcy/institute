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
    const round=t=>Math.sign(t)*abs(t)**.48
    const box=(tag,rows,count=12)=>sweep(tag,count,rows,
      ([y,w,d,x,z],a)=>[x+w*round(sin(a)),y,z+d*round(cos(a))])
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
    loft('blouse',24,[[.76,.155,.12],[.815,.162,.126],[.884,.15,.125],[.988,.183,.151],
      [1.043,.19,.14],[1.108,.156,.105],[1.129,.096,.076]],
      ([x,y,z],a)=>[x,y,z+.004*sin(a*13+5*y)])
    loft('skin',16,[[1.047,.085,.106],[1.104,.086,.085],[1.139,.073,.074],[1.218,.071,.074]])
    const neck=x=>1.066+3.6*x*x-.055*clamp(1-x/.023)
    stem('ruffle',7,Array.from({length:27},(_,i)=>{
      const x=(i-13)*.007,y=neck(abs(x))
      return [x,y+.004*cos(i*2.6),.135-3.2*x*x+.29*(1.066-y),.009+.002*cos(i*2.6)]
    }))
    loft('belt',24,[[.726,.181,.141],[.734,.197,.154],[.786,.184,.147],[.794,.165,.132]])
    box('buckle',[[.728,.032,.009,0,.155],[.735,.042,.013,0,.155],
      [.785,.042,.013,0,.15],[.792,.032,.009,0,.15]])
    // The vest wraps around the back. Bring each front edge inside the blouse.
    const opening=y=>.043+.17*(y-.8)
    const panels=[[.779,.165,.137],[.803,.183,.153],[.877,.169,.145],[.981,.203,.172],
      [1.048,.203,.161],[1.108,.178,.122],[1.144,.148,.068],[1.151,.113,.037]]
    sweep('vest',32,panels,([y,r,d],a,i,j)=>{
      const inner=j>=16,u=(inner?31-j:j)/15,edge=Math.asin(opening(y)/r)
      const t=edge+(2*PI-2*edge)*u
      return [(r-(inner?.026:0))*sin(t),y,(d-(inner?.031:0))*cos(t)]
    })
    for(const s of [-1,1]){
      const pocket=(tag,rows)=>sweep(tag,10,rows,([y,w,d],a)=>{
        const x=s*.117+w*round(sin(a))
        return [x,y+.011*sin(a)**2,d+.012*round(cos(a))-2.4*x*x]
      })
      pocket('pocket',[[.88,.028,.153],[.89,.042,.171],[.985,.043,.179]])
      pocket('flap',[[.949,.034,.189],[.961,.046,.193],[.996,.044,.183]])
      oval('brass',[s*.117,.97,.174],[.011,.011,.009],8,4)
      for(const y of [.827,.903])oval('brass',[s*(opening(y)+.011),y,.145+(y-.83)*.13],[.008,.008,.007],6,3)
    }
    // Carry the strap over the right shoulder and into both ends of the basket.
    bind('webbing')
    stem('braid',10,[[.253,.755,-.024,.027,.011],[.225,.797,.031,.032,.012],
      [.183,.823,.089,.032,.012],[.126,.871,.141,.032,.013],[.079,.92,.167,.032,.013],
      [.014,.988,.184,.032,.013],[-.06,1.065,.151,.032,.013],[-.114,1.107,.094,.032,.014],
      [-.134,1.138,.043,.032,.014],[-.134,1.143,-.031,.032,.014],[-.111,1.109,-.094,.032,.014],
      [-.039,1.035,-.162,.032,.013],[.012,.981,-.177,.032,.013],[.096,.888,-.139,.032,.013],
      [.141,.824,-.149,.032,.013],[.151,.764,-.189,.03,.012]])
    bind('body')
    buckle(.045,.956,.192,.036,.026,.006,0,.765)
    joint('cloak',[.199,.825,-.12])
    const basket=([x,y,z])=>[.208-.77*x+.638*z,y-.11*x,-.126-.638*x-.77*z]
    loft('willow',20,[[.523,.091,.058],[.538,.128,.082],[.596,.153,.094],
      [.733,.171,.108],[.776,.163,.103]],basket)
    loft('rim',20,[[.736,.166,.103],[.747,.18,.117],[.779,.178,.115],[.79,.161,.103],[.769,.151,.093]],basket)
    for(const s of [-1,1]){
      stem('tab',7,[[...basket([s*.084,.546,.061]),.018,.009],[...basket([s*.084,.597,.081]),.018,.009],
        [...basket([s*.084,.744,.099]),.019,.01],[...basket([s*.084,.781,.099]),.017,.011]])
      oval('brass',basket([s*.084,.746,.107]),[.011,.011,.011],6,3)
    }
    for(let i=0;i<9;i++){
      const a=i*2.4,t=.12*sin(a),h=.864+.047*cos(4*a)
      stem('herb',5,[[...basket([t*.39,.738,0]),.01],[...basket([t,.802,.056*cos(a)]),.034,.014],
        [...basket([1.3*t,h-.025,.079*cos(a)]),.026,.01],[...basket([1.55*t,h,.091*cos(a)]),.002]])
    }
    for(let i=0;i<5;i++)oval('berry',basket([.037*i-.074,.796+.009*sin(4*i),.057]),[.023,.024,.023],7,4)
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.19,1.055,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.127,1.092,0,.058],[.159,1.072,0,.087],[.19,1.045,0,.091],
        [.218,.997,0,.08],[.232,.969,0,.069]],12)
      arm('roll',[[.213,1.002,0,.078],[.221,.989,0,.086],[.234,.967,0,.081],[.241,.954,0,.068]],12)
      joint('forearm'+side,[s*.275,.878,0],'arm'+side)
      arm('skin',[[.217,.999,0,.057],[.246,.936,0,.056],[.275,.878,0,.055],[.298,.839,.003,.05],
        [.343,.768,.016,.036],[.36,.735,.023,.034],[.377,.708,.03,.039,.047],
        [.394,.68,.035,.037,.051],[.406,.659,.038,.028,.047],[.411,.649,.039,.021,.041]],12)
      arm('skin',[[.377,.714,.048,.023],[.372,.69,.068,.02],[.364,.663,.081,.016],
        [.365,.641,.084,.014],[.369,.635,.084,.007]],6)
      for(let j=0;j<4;j++){
        const z=.001+.025*j,y=.582+.008*abs(j-2)+.008*max(0,1-j),x=.454-.008*j
        arm('skin',[[.397,.688,z,.02,.014],[.412-.002*j,.66,z,.019,.014],
          [x-.008,y+.031,z+.003,.016,.012],[x,y+.009,z+.004,.013,.011],
          [x-.004,y,z+.004,.007]],6)
      }

      joint('leg'+side,[s*.098,.643,0])
      joint('shin'+side,[s*.116,.396,.008],'leg'+side)
      const leg=(tag,rows,count=12)=>loft(tag,count,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
        ([x,y,z],a)=>[x,y+(tag==='cuff'?.01*s*sin(a)-.005*cos(a):0),z])
      // Flatten the inner thigh above the crotch so both halves meet along the fly.
      loft('pants',16,[[.238,.073,.075,.12*s],[.29,.093,.094,.12*s],
        [.326,.097,.098,.119*s],[.353,.086,.088,.117*s],[.392,.093,.096,.116*s],[.45,.098,.103,.114*s],[.49,.104,.108,.11*s],[.568,.102,.111,.105*s],
        [.61,.103,.12,.098*s],[.683,.097,.138,.093*s],[.753,.082,.114,.079*s]],
        ([x,y,z],a)=>{
          const inside=-s*sin(a),t=clamp((y-.568)/.042)
          const depth=inside>.9?2.59:inside>.7?1.37:inside>0?1.02:1
          return [x-s*(inside>.9?.004*t:0),y,z*(1+t*(depth-1))]
        })
      leg('cuff',[[.222,.077,.079,.12,0],[.232,.093,.095,.12,0],
        [.277,.096,.098,.12,0],[.289,.09,.09,.12,0]])
      // Rotate the toe out. Keep the tread flat in the bind pose.
      const shoe=(u,y,v)=>[s*(.121+.19*v)+.982*u,y,.982*v-s*.19*u]
      function boot(tag,rows){
        sweep(tag,12,rows,([y,w,d,z=0],a)=>{
          const u=w*(.39*round(sin(a))+.61*sin(a)),v=z+d*(.44*round(cos(a))+.56*cos(a))
          return shoe(u,y,v)
        })
      }
      boot('sole',[[0,.078,.146,.046],[.01,.085,.155,.046],[.035,.085,.155,.046],[.042,.081,.15,.046]])
      boot('boot',[[.035,.081,.15,.046],[.064,.082,.149,.046],[.085,.079,.144,.044],[.103,.077,.135,.037],[.12,.074,.107,.016],
        [.147,.069,.082,0],[.192,.065,.07],[.23,.067,.072]])
      boot('welt',[[.172,.066,.073],[.182,.076,.081],[.229,.077,.08],[.24,.069,.074]])
      boot('tongue',[[.103,.048,.024,.109],[.146,.049,.025,.068],[.229,.046,.022,.066],[.25,.031,.014,.071]])
      const throat=[.135,.099,.084,.084]
      for(let i=0;i<throat.length;i++){
        const y=.11+.026*i
        for(const k of [-1,1]){
          oval('brass',shoe(k*.04,y,throat[i]-.002),[.011,.01,.009],4,2)
          if(i)stem('lace',5,[0,.5,1].map(t=>{
            const v=throat[i-1]*(1-t)+throat[i]*t+.017*sin(PI*t)
            return [...shoe(k*(2*t-1)*.04,y+.026*(t-1)+k*.002,v),.0047]
          }))
        }
      }
    }
    joint('head',[0,1.162,0])
    const portrait=new Set(),eyes=new Set()
    const pad=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2))
    const front=x=>.02+.187*Math.sqrt(max(0,1-(x/.191)**2))
    loft('face',38,[[1.179,.039,.061,0,.061],[1.185,.063,.081,0,.06],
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
    loft('nose',17,[[1.287,.009,.011,0,.208],[1.291,.024,.019,0,.212],
      [1.298,.031,.024,0,.213],[1.309,.03,.024,0,.214],[1.318,.024,.019,0,.212],
      [1.335,.014,.012,0,.206],[1.35,.009,.009,0,.201]])
    loft('hair',24,[[1.198,.076,.066,0,-.087],[1.261,.166,.148,0,-.068],
      [1.354,.209,.192,0,-.051],[1.435,.222,.207,0,-.035],[1.52,.208,.2,0,-.028],
      [1.592,.165,.171,0,-.034],[1.637,.106,.128,0,-.059],[1.657,.039,.058,0,-.077]],
      ([x,y,z],a,i)=>[x,y+max(0,cos(a))**2*[.301,.262,.196,.142,.078,.025,.003,0][i],z])
    // Wrap the kerchief on a diagonal plane from crown to nape.
    const kerchief=([x,y,z])=>[x,1.43+.72*y+.694*z,-.016-.694*y+.72*z]
    bind('kerchief')
    loft('band',36,[[-.062,.203,.219],[-.058,.235,.253],[-.036,.235,.252],
      [.021,.237,.255],[.057,.238,.255],[.062,.211,.224]],kerchief)
    oval('knot',[-.19,1.272,-.11],[.053,.046,.055],10,5,
      ([x,y,z])=>[x+.008*sin(132*y+29*z),y,z+.27*(y-1.272)])
    for(const s of [-1,1]){
      loft(s<0?'tail':'tip',8,[[0,.003,.003],[.24,.032,.008],[.49,.041,.013],
        [.77,.025,.012],[1,.021,.016]],([x,t,z])=>{
          const f=1-t
          return [-.19+x+.011*s*t-(.089-.063*s)*f,1.275+.004*s*t-(.159+.028*s)*f-.19*x*(1-s),-.105+z-.05*f+.01*s*t-.017*sin(t*7)+.31*s*x]
        })
    }
    bind('head')
    // A ring of rolling curls breaks into smaller corkscrews at the ends.
    oval('hair',[0,1.466,-.33],[.204,.188,.183],16,7)
    for(let i=0;i<13;i++){
      const a=2*PI*i/13,phase=2.4*i,drop=.084+.047*sin(phase)
      stem('curl',6,Array.from({length:12},(_,j)=>{
        const t=j/11,q=10*t+phase,r=.082+.12*sin(t*2.21)+.027*sin(q)
        const u=a+.143*sin(q)+.26*t
        const w=.065+.008*sin(q+.5)-.065*t**4
        return [r*sin(u),1.512+.81*r*cos(u)-drop*t*t,-.185-.283*t-.042*sin(PI*t)+.019*cos(q),max(.004,w)]
      }))
    }
    for(let i=0;i<4;i++){
      const a=i*PI/2
      stem('curl',6,Array.from({length:8},(_,j)=>{
        const t=j/7,u=a+1.27*t,r=.13-.089*t+.022*sin(t*7+i)
        return [r*sin(u),1.437+r*cos(u),-.391-.125*sin(2*t),.066-.061*t**3]
      }))
    }
    for(const s of [-1,1]){
      stem('curl',6,[[s*.133,1.558,-.33,.031],[s*.201,1.54,-.349,.037],
        [s*.236,1.49,-.364,.032],[s*.225,1.423,-.373,.026],[s*.236,1.388,-.374,.02],
        [s*.26,1.385,-.366,.014],[s*.273,1.406,-.35,.008],[s*.267,1.422,-.34,.002]])
      // Recess the rim in the cheek and wrap the cornea around the head.
      sweep('eye',24,[[.76,-.033],[1.04,-.013],[1,.003],[.91,.006],[.69,.009],[.4,.011],[.16,.012]],
        ([r,d],a,i)=>{
          const u=-r*sin(a),v=r*cos(a),x=s*.085+.049*u
          const p=[x,1.358+.005*s*u+(v>0?.042:.031)*v,front(x)+d]
          if(i>=2)eyes.add(p)
          return p
        })
      stem('brow',6,[[.04,1.428,.005],[.046,1.432,.011],[.068,1.441,.013],
        [.091,1.446,.012],[.112,1.445,.009],[.132,1.437,.006],[.145,1.422,.0015]]
        .map(([x,y,r])=>[s*x,y-.008+.003*s,front(x)+.005,r,r*.75]))
      oval('ear',[s*.189,1.332,.031],[.04,.055,.043],14,6,([x,y,z])=>
        [x+s*.22*(y-1.345)-s*.016*pad(z-.032,y-1.337,.021,.031)*clamp((s*x-.189)*40),y,z-.014*pad(x-s*.198,y-1.34,.017,.03)*clamp(z*22)])
      const lock=rows=>stem('curl',7,rows.map(([x,y,z,r])=>[s*x,y+.008*s,z,r]))
      lock([[.002,1.54,.175,.032],[.038,1.561,.185,.045],[.076,1.556,.193,.043],
        [.095,1.526,.201,.033],[.091,1.496,.212,.024],[.071,1.476,.224,.017],
        [.069,1.457,.224,.012],[.083,1.447,.213,.007],[.101,1.455,.204,.002]])
      lock([[.064,1.547,.145,.043],[.121,1.534,.159,.051],[.146,1.504,.158,.046],
        [.161,1.468,.149,.041],[.193,1.453,.132,.032],[.224,1.454,.12,.019],[.248,1.479,.109,.003]])
      lock([[.135,1.507,.113,.046],[.172,1.475,.116,.045],[.18,1.43,.105,.04],
        [.164,1.401,.119,.027],[.174,1.364,.127,.021],[.192,1.337,.118,.018],
        [.187,1.31,.119,.015],[.169,1.29,.125,.013],[.171,1.264,.13,.012],
        [.193,1.239,.124,.009],[.191,1.219,.121,.006],[.177,1.21,.12,.002]])
    }

    const brass=[[193,139,72],[.012,.007,.002],1,.53,.39,.15]
    const stitch=[163,105,61],ink=[58,28,24]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.027),up=n[1]
      const dash=t=>sin(t*335)>.04
      let c,ao=1
      switch(tag){
        case 'eye':{
          const dx=x-.085,dy=y-1.358-.005*dx/.049
          const u=dx/.049,v=dy/(dy>0?.042:.031),r=hypot(u,v)
          if(r>.93-.18*v)return [ink,undefined,1,0,.55,.04]
          const q=(X-Math.sign(X)*.08)/.031,p=(y-1.359)/.034,iris=hypot(q,p)
          c=mix([255,250,238],[166,115,97],(v-.34)*1.1)
          if(iris<1){
            c=mix([67,29,19],[248,163,62],.21-.76*p+.068*sin(22*atan2(q,p)))
            c=mix(c,ink,(iris-.81)*5.6)
            c=mix(c,[26,14,14],(.64-hypot(q,(p-.075)*.93))*18)
            if(hypot(q+.35,p-.41)<.21||hypot(q-.38,p+.32)<.129)
              return [[255,255,251],[.6,.58,.53],1,0,.16,0]
          }
          return [c,undefined,1,0,.23,0]
        }
        case 'brow':return [mix(ink,[69,35,24],.57+.34*up),undefined,1,0,.61,.12]
        case 'face':{
          c=mix([171,86,57],[190,123,84],(y-1.178)*9)
          c=mix(c,[225,87,65],.56*pad(x-.119,y-1.303,.052,.034))
          if(z>.093){
            const dx=x-.085,dy=y-1.358
            const r=hypot(dx/.051,(dy-.08*dx)/.044)
            c=mix(c,[166,78,52],.59*clamp((1.32-r)*2.6))
            if(dx>.03&&dx<.065){
              const lash=dy-.018-.48*(dx-.044)
              if(abs(lash)<.01*clamp((.065-dx)*65)||dx<.055&&abs(lash-.011)<.004)c=ink
            }
            const t=x/.061,lip=y-1.264-.005*t*t-.018*X
            const gap=.041*max(0,1-t*t)
            c=mix(c,[199,84,61],.6*pad(x,lip+gap,.053,.009))
            c=mix(c,[255,207,154],.57*pad(x,lip+gap+.011,.041,.006))
            c=mix(c,[116,45,29],pad(x-.061,lip,.006,.006))
            if(t<1&&lip<.003&&lip>-gap-.002){
              c=[65,23,22]
              if(lip<-.003&&lip>-.013+.007*t*t&&t<.86)c=mix([255,242,226],[196,131,98],t*t)
              else if(lip<-.022-.022*t*t)c=mix([220,109,102],[152,51,51],t)
            }
            ao-=.2*pad(x,y-1.291,.031,.013)
          }
          ao-=.34*clamp((y-1.382)*11)+.15*clamp((x-.138)*17)+.067*pad(x,y-1.372,.13,.06)
          return [c,undefined,ao,0,.68,.12]
        }
        case 'ear':return [mix([194,112,76],[127,50,33],.82*pad(x-.205,y-1.34,.014,.032)+.9*pad(z-.036,y-1.336,.022,.035)),undefined,1,0,.66,.12]
        case 'nose':{
          c=mix([191,121,82],[202,102,65],.51*pad(x,y-1.303,.026,.014))
          c=mix(c,[137,60,42],.87*pad(x-.016,y-1.297,.005,.004))
          return [c,undefined,1,0,.61,.12]
        }
        case 'skin':return [[181,113,76],undefined,1-.31*clamp((y-1.118)*14)-.28*clamp(1-abs(y-.962-.5*(x-.24))*23),0,.65,.12]
        case 'hair':case 'curl':{
          const flow=z<-.21?atan2(X,y-1.5)+.13*sin(34*z+4*a):a+.1*sin(44*y+5*a)
          const strands=sin(38*flow+w)+.54*sin(75*flow+2*b)
          const sheen=pad(up-.53,.02*sin(flow*5)+.005*strands,.22,.014)
          c=mix([29,18,21],[87,61,50],.33+.23*up+.07*strands+.27*sheen+.13*b)
          return [c,undefined,1,0,.52,.19]
        }
        case 'band':case 'tail':case 'tip':case 'knot':{
          const band=tag==='band',s=tag==='tail'?-1:1
          const u=band?.24*atan2(X,.694*(y-1.43)+.72*(z+.016)):1.275-y
          const v=band?.72*(y-1.43)-.694*(z+.016):X+.19+u*(.089-.063*s)/(.159+.028*s)
          const d=v-.009*sin(46*u),t=u-.061*Math.round(u/.061)
          c=mix([62,79,53],[142,162,110],.56+.18*up+.12*b+.11*cos(145*v))
          if(tag!=='knot'&&(abs(d)<.0027||hypot((t-.86*abs(d)+.014)/.01,(abs(d)-.018)/.014)<1))c=[207,208,152]
          if(band&&abs(v)>.051)ao=.73
          if(tag==='knot')ao=.83+.17*cos(132*y+29*z)
          break
        }
        case 'brass':return brass
        case 'blouse':case 'ruffle':case 'sleeve':case 'roll':{
          c=mix([170,123,82],[249,232,198],.73+.21*up+.12*cos(164*x+20*y)+.15*w)
          if(tag==='blouse'){
            if(z>0&&y>neck(x))c=[182,113,76]
            ao=1-.29*clamp((x-opening(y)+.021)*48)-.22*clamp((.837-y)*20)-.16*clamp(1-abs(y-neck(x))*54)
            if(z>0&&y>neck(x))ao*=1-.17*pad(x,y-1.115-.25*x,.066,.009)
          }
          if(tag==='ruffle')ao=.87+.085*sin(X*304)
          if(tag==='sleeve')ao=1-.26*clamp((1.022-y)*26)
          if(tag==='roll'&&abs(y-.966-.52*(x-.234))<.004)c=[177,128,82]
          break
        }
        case 'vest':case 'pocket':case 'flap':{
          const u=abs(x-.117),h=y-5*u*u
          const d=tag==='vest'?(z>0?x-opening(y):abs(y-1.048)):min(.043-u,h-(tag==='flap'?.949:.88))
          c=mix([70,78,39],[166,167,93],.54+.17*up+.12*b+.1*sin(71*x+4*y)+(tag==='flap'?.18:0))
          if(tag==='pocket')ao=1-.32*clamp((h-.922)*37)-.18*clamp(1-u*180)
          if(tag==='vest')ao=1-.28*clamp((.846-y)*16)-.27*pad(X+y-.997,0,.051,1)
          if(d<.005)c=[72,67,36]
          else if(abs(d-.011)<.0025&&dash(y+X+z))c=[200,176,109]
          if(X<0&&z>0&&(hypot(x-.14,y-.909)<.012||hypot(x-.128,y-.899)<.007||hypot(x-.105,y-1.015)<.009||hypot(x-.119,y-1.028)<.005))c=[120,67,55]
          break
        }
        case 'braid':{
          const u=.72*X+.693*(y-.999),v=.72*y-.693*X+.44*z
          const ridge=cos(318*(v+.88*abs(u)))
          c=mix([92,50,25],[212,159,96],.6+.23*ridge+.08*b)
          if(z>.115&&abs(u)>.024)c=[122,65,30]
          else if(z>.115&&abs(u)<.002)c=[145,86,41]
          break
        }
        case 'willow':case 'rim':{
          const theta=atan2(-.77*(X-.208)-.638*(z+.126),1.55*(.638*(X-.208)-.77*(z+.126)))
          const h=y+.017*sin(theta)
          const weave=tag==='rim'?sin(48*theta+218*h):.67*cos(352*h)+.49*sin(32*theta+2*cos(176*h))
          c=mix([103,51,21],[229,164,82],.52+.28*weave+.13*up+.12*b)
          ao=1-.36*pad(h-.733,0,.014,1)
          break
        }
        case 'tab':c=[107,52,27];break
        case 'herb':c=mix([46,84,43],[164,197,74],.42+.34*up+.19*sin(68*X));break
        case 'berry':return [[174,42,68],undefined,1,0,.36,.19]
        case 'pants':case 'cuff':{
          c=mix([64,44,32],[126,103,66],.51+.21*up+.14*w+.048*cos(y*92+4*a))
          if(tag==='cuff')c=mix(c,[174,138,88],.39)
          else ao=1-.27*clamp((y-.673)*16)-.28*clamp((.321-y)*29)-.22*clamp((.054-x)*18)
          if(abs(y-.265-.09*(x-.12)+.045*z)<.003&&dash(X+z))c=[92,61,35]
          break
        }
        case 'sole':c=y>.027?[125,77,47]:y<.016&&cos(158*z+22*x)>.28?[32,19,16]:[66,42,32];break
        case 'boot':case 'welt':case 'tongue':{
          const u=x-.121-.19*z,v=z+.19*(x-.121)
          c=mix([69,35,24],[144,87,55],.4+.22*up+.82*v+.09*sin(81*y))
          if(tag==='welt'||tag==='tongue')c=[90,47,31]
          if(tag==='boot'){
            const seam=v<0?min(abs(y-.097+2.9*u*u),abs(abs(u)-.034)):abs(v-.14+5*u*u)
            if(seam<.003)c=[81,41,24]
            else if(seam<.007&&dash(x+y+z))c=stitch
          }
          ao=1-.33*clamp(1-abs(y-.174)*36)-.25*clamp((.068-y)*39)
          break
        }
        case 'lace':c=[157,110,65];break
        case 'buckle':
          if(x>.03||abs(y-.76)>.021||X<.005&&abs(y-.76)<.004)return brass
          c=[85,37,24];break
        case 'belt':c=abs(y-.76)>.019?[70,33,20]:[112,56,32];break
      }
      const leather=['boot','welt','belt','buckle','braid','tab'].includes(tag)
      return [c,undefined,ao,0,leather ? .5 : .82,.29]
    }
    const mesh=finish('Forager Nia',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Give the printed fabric and braid extra texels before packing the portrait charts.
    const atlasPoints=mesh.points.map((p,i)=>{
      const tag=mesh.partTags[i]
      if(tag!=='kerchief'&&tag!=='webbing')return p
      mesh.partTags[i]=tag==='kerchief'?'head':'body'
      return V.mul(p,1.8)
    })
    const detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const points=face.map(i=>mesh.points[i])
      const [a,b,c]=points
      const scale=points.every(p=>eyes.has(p)) ? 5 : points.every(p=>portrait.has(p)) ? 3.2 : 1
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
      const rise=.004*sin(phase)
      pup.pose.body={pos:[0,rise,0]}
      for(const s of [-1,1]){
        pup.pose[s>0?'legL':'legR']={pos:[0,-rise,0]}
        pup.pose[s>0?'armL':'armR']={rot:[-.9*sin(phase),0,s*1.1*sin(phase)]}
      }
      pup.pose.head={rot:[1.6*sin(phase),4*sin(phase),0]}
      pup.pose.cloak={rot:[1.1*sin(phase),0,.6*sin(phase)]}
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
    // Blend along each limb, so a nearby hand cannot influence the pack.
    // The arm coordinate follows the 30 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      head:[-.056,.052],cloak:[-.015,.134]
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
  return {id:'forager_female',name:'Forager Nia',seed:41,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
