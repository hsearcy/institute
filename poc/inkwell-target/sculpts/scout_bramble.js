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
    // Tuck the shirt into the waistband. The shoulder seams sit under the hood.
    loft('shirt',20,[[.766,.15,.111],[.795,.173,.132],[.831,.166,.127],
      [.94,.174,.137],[1.045,.197,.137],[1.112,.17,.094],[1.146,.081,.069]],
      ([x,y,z],a)=>[x,y,z+.006*sin(9*a+12*y)*clamp((.93-y)*9)])
    loft('belt',20,[[.729,.178,.139],[.736,.185,.145],[.784,.182,.141],[.789,.161,.124]])
    box('buckle',[[.728,.032,.009,0,.148],[.735,.042,.013,0,.148],
      [.785,.042,.013,0,.148],[.792,.032,.009,0,.148]])
    oval('skin',[0,1.17,0],[.077,.122,.078],10,4)
    // A split poncho drapes over the linen shirt and the top of the sleeves.
    const hem=a=>.813+.174*abs(sin(a))**3+.032*max(0,cos(a))**9+.014*sin(5*a)
    const seams=new Set()
    loft('mantle',40,[[0,.324,.18],[.014,.329,.184],[.39,.304,.17],[.72,.254,.149],[1,.098,.098]],
      ([x,t,z],a)=>{
        const fold=1+(.032*cos(10*a+.6*t)+.014*sin(15*a))*(1-t)
        const p=[x*fold,hem(a)*(1-t)+1.147*t,z*fold]
        if(z>.035)seams.add(p)
        return p
      })
    loft('hood',20,[[.954,.039,.024,0,-.196],[.991,.132,.076,0,-.166],
      [1.064,.187,.092,0,-.157],[1.133,.2,.097,0,-.127],[1.172,.132,.076,0,-.104]],
      ([x,y,z])=>[x,y+1.34*x*x,z])
    for(const s of [-1,1]){
      const path=(tag,rows)=>stem(tag,8,rows.map(([x,...v])=>[s*x,...v]))
      path('fold',[[.003,1.017,.158,.014],[.049,1.065,.152,.037],[.134,1.093,.113,.042],
        [.188,1.116,.045,.04],[.191,1.14,-.059,.048],[.131,1.148,-.147,.046],[0,1.127,-.201,.038]])
      path('fold',[[.011,1.047,.157,.012],[.058,1.108,.121,.03],[.118,1.147,.072,.041],
        [.147,1.158,-.027,.046],[.132,1.17,-.108,.039],[.072,1.161,-.162,.028],[0,1.153,-.171,.021]])
      path('loop',[[.098,.728,.122,.012,.009],[.098,.791,.122,.012,.009]])
      path('cord',[[.09,1.049,.143,.007],[.067,1.039,.176,.006],[.008,1.029,.193,.007]])
    }
    stem('toggle',10,[[-.053,1.004,.187,.011],[-.047,1.007,.187,.016],
      [0,1.028,.187,.014],[.046,1.048,.187,.017],[.052,1.051,.187,.012]])
    stem('cord',6,[[-.014,1.043,.179,.006],[-.014,1.038,.201,.006],
      [.001,1.021,.207,.006],[.017,1.017,.194,.006],[.018,1.016,.178,.006]])
    // A leather belt pouch with a folded flap and a brass stud.
    const bag=(tag,rows)=>sweep(tag,12,rows,([y,w,d,h],a)=>{
      const u=w*round(sin(a)),v=h+d*round(cos(a))
      return [-.164+.81*u-.59*v,y-.13*u,.109+.59*u+.81*v]
    })
    bag('pouch',[[.618,.048,.032,0],[.633,.071,.052,0],[.684,.075,.056,0],
      [.753,.066,.046,0],[.782,.052,.035,0]])
    bag('flap',[[.683,.024,.01,.057],[.708,.068,.019,.05],[.764,.068,.022,.03],[.788,.049,.021,0]])
    oval('brass',[-.206,.705,.168],[.014,.014,.011],8,4)
    joint('cloak',[0,1.1,-.133])
    loft('cape',28,[[.609,.265,.043],[.629,.278,.048],[.78,.241,.04],[.913,.226,.036],[1.091,.186,.039]],
      ([x,y,z],a)=>{
        const t=(1.1-y)*2
        return [x,y+t*(1.37*x*x+.014*sin(x*38)),z-.15-.112*t*t+1.55*x*x+t*.018*cos(49*x)]
      })
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.19,1.055,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.138,1.079,0,.07],[.166,1.066,0,.087],[.191,1.038,0,.088],[.227,.985,0,.074],
        [.247,.935,0,.081],[.269,.894,0,.069]])
      joint('forearm'+side,[s*.275,.878,0],'arm'+side)
      arm('skin',[[.244,.933,0,.051],[.275,.878,0,.055],[.298,.839,.003,.05],
        [.343,.768,.016,.036],[.36,.735,.023,.034],[.377,.708,.03,.039,.047],
        [.394,.68,.035,.037,.051],[.406,.659,.038,.028,.047],[.411,.649,.039,.021,.041]])
      arm('roll',[[.251,.933,0,.076],[.259,.919,0,.085],[.269,.901,0,.079],
        [.28,.882,0,.087],[.289,.866,0,.071]])
      arm('skin',[[.377,.714,.048,.023],[.372,.69,.068,.02],[.364,.663,.081,.016],
        [.365,.641,.084,.014],[.369,.635,.084,.007]],8)
      for(let j=0;j<4;j++){
        const z=.001+.025*j,y=.582+.008*abs(j-2)+.008*max(0,1-j),x=.454-.008*j
        arm('skin',[[.397,.688,z,.02,.014],[.412-.002*j,.66,z,.019,.014],
          [x-.008,y+.031,z+.003,.016,.012],[x,y+.009,z+.004,.013,.011],
          [x-.004,y,z+.004,.007]],7)
      }

      joint('leg'+side,[s*.098,.643,0])
      const leg=(tag,rows,count=12)=>loft(tag,count,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
        ([x,y,z],a)=>[x,y+(tag==='cuff'?.01*s*sin(a)-.005*cos(a):0),z])
      // Flatten the inner thigh above the crotch so both halves meet along the fly.
      loft('shorts',16,[[.45,.098,.103,.114*s],[.49,.104,.108,.11*s],[.568,.102,.111,.105*s],
        [.61,.103,.12,.098*s],[.683,.097,.138,.093*s],[.753,.082,.114,.079*s]],
        ([x,y,z],a)=>{
          const inside=-s*sin(a),t=clamp((y-.568)/.042)
          const depth=inside>.9?2.59:inside>.7?1.37:inside>0?1.02:1
          return [x-s*(inside>.9?.004*t:0),y,z*(1+t*(depth-1))]
        })
      leg('cuff',[[.433,.097,.099,.114,0],[.439,.108,.111,.114,0],
        [.477,.106,.11,.113,0],[.485,.102,.103,.111,0]])
      joint('shin'+side,[s*.116,.396,.008],'leg'+side)
      leg('skin',[[.24,.052,.052,.121,0],[.308,.061,.061,.118,0],[.372,.058,.064,.116,.004],
        [.396,.06,.067,.116,.007],[.46,.065,.07,.114,0]],10)
      leg('sock',[[.201,.058,.061,.12,0],[.264,.066,.066,.12,0],[.306,.072,.071,.119,0],[.316,.062,.063,.119,0]],10)
      // Rotate the toe out. Keep the tread flat in the bind pose.
      const shoe=(u,y,v)=>[s*(.121+.19*v)+.982*u,y,.982*v-s*.19*u]
      function boot(tag,rows){
        sweep(tag,16,rows,([y,w,d,z=0],a)=>{
          const u=w*(.39*round(sin(a))+.61*sin(a)),v=z+d*(.44*round(cos(a))+.56*cos(a))
          return shoe(u,y+(tag==='sole'?.017*clamp(1-abs(v-.04)*21)*clamp((.035-y)*39):0),v)
        })
      }
      boot('sole',[[0,.078,.146,.046],[.01,.085,.155,.046],[.035,.085,.155,.046],[.042,.081,.15,.046]])
      boot('boot',[[.035,.081,.15,.046],[.064,.082,.149,.046],[.085,.079,.144,.044],[.103,.077,.135,.037],[.12,.074,.107,.016],
        [.147,.069,.082,0],[.192,.065,.07],[.23,.067,.072]])
      boot('welt',[[.172,.066,.073],[.182,.076,.081],[.229,.077,.08],[.24,.069,.074]])
      boot('tongue',[[.103,.048,.024,.109],[.146,.049,.025,.068],[.229,.046,.022,.066],[.25,.031,.014,.071]])
      const throat=[.135,.099,.084,.084,.084]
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
    loft('face',40,[[1.179,.039,.061,0,.061],[1.185,.063,.081,0,.06],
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
    loft('nose',12,[[1.287,.009,.011,0,.208],[1.291,.024,.019,0,.212],
      [1.298,.031,.024,0,.213],[1.309,.03,.024,0,.214],[1.318,.024,.019,0,.212],
      [1.335,.014,.012,0,.206],[1.35,.009,.009,0,.201]])
    loft('hair',16,[[1.195,.064,.064,0,-.087],[1.246,.147,.145,0,-.063],
      [1.325,.18,.174,0,-.05],[1.397,.208,.173,0,-.031],[1.46,.196,.157,0,-.01]])
    for(const s of [-1,1]){
      // Recess the rim in the cheek and wrap the cornea around the head.
      sweep('eye',28,[[.76,-.033],[1.04,-.013],[1,.003],[.91,.006],[.69,.009],[.4,.011],[.16,.012]],
        ([r,d],a,i)=>{
          const u=-r*sin(a),v=r*cos(a),x=s*.085+.049*u
          const p=[x,1.358+.004*s*u+(v>0?.042:.031)*v,front(x)+d]
          if(i>=2)eyes.add(p)
          return p
        })
      stem('brow',8,[[.04,1.428,.005],[.046,1.432,.011],[.068,1.441,.013],
        [.091,1.446,.012],[.112,1.445,.009],[.132,1.437,.006],[.145,1.422,.0015]]
        .map(([x,y,r])=>[s*x,y-.008+.003*s,front(x)+.005,r,r*.75]))
      oval('ear',[s*.185,1.332,.024],[.04,.055,.043],14,6,([x,y,z])=>
        [x+s*.22*(y-1.345)-s*.016*pad(z-.032,y-1.337,.021,.031)*clamp((s*x-.189)*40),y,z-.014*pad(x-s*.198,y-1.34,.017,.03)*clamp(z*22)])
      stem('hair',8,[[s*.16,1.458,.087,.039],[s*.186,1.432,.057,.049],
        [s*.191,1.424,.012,.049],[s*.204,1.411,-.027,.031],[s*.23,1.411,-.05,.002]])
      for(let i=0;i<5;i++){
        const a=1.65+i*.336,tip=1.207+.016*cos(7*a)+.009*s*sin(i)+.046*(1-i/4)
        const lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.038,w]
        const length=1.414-tip
        stem('hair',6,[lock(a,1.414,.144,.038),lock(a+.033,tip+.76*length,.171,.058),
          lock(a+.025,tip+.54*length,.184,.061),lock(a-.008,tip+.32*length,.182,.051),
          lock(a-.042,tip+.13*length,.176,.029),lock(a-.083,tip,.19,.003)])
      }
      stem('hair',8,[[s*.153,1.47,.078,.038],[s*.188,1.442,.082,.048],
        [s*.212,1.405,.064,.033],[s*.233,1.388,.042,.015],[s*.259,1.392,.021,.002]])
      stem('hair',7,[[s*.161,1.328,-.081,.039],[s*.188,1.302,-.076,.037],
        [s*.208,1.263,-.064,.022],[s*.237,1.246,-.043,.002]])
    }
    // Each lock turns out at the tip, leaving a gap for the brows.
    for(const [x,u,y,d] of [[-.15,-.245,1.417,-.02],[-.102,-.179,1.382,-.006],
      [-.052,-.134,1.423,.004],[.005,-.014,1.391,.008],[.085,.157,1.41,.005],[.142,.254,1.42,-.018]]){
      loft('hair',10,[[y,.002,.002,u],[y+.019,.019,.016,.71*u+.29*x+.013],
        [y+.048,.046,.031,.35*u+.65*x+.015],[1.508,.062,.038,x],[1.545,.046,.026,.87*x]],
        ([v,h,z])=>[v,h,.211-2.92*v*v+z+d-.056*clamp((h-1.479)*16)])
    }
    for(const s of [-1,1])stem('hair',8,[[s*.147,1.481,.091,.049],[s*.179,1.432,.092,.045],
      [s*.18,1.389,.093,.038],[s*.162,1.344,.111,.018],[s*.168,1.318,.12,.002]])

    // The pleats run from the hairline to the rolled edge of the cap.
    const brim=(r,a)=>{
      const radius=r*(1+.036*sin(3*a+.72)+.016*cos(7*a))
      const x=radius*sin(a),z=radius*.91*cos(a)
      const wave=.018*sin(3*a+.45)+.01*cos(5*a-.3)+.006*sin(7*a)
      return [x,1.413+.179*x+.236*z+wave*(r/.414)**2,z-.027]
    }
    sweep('gills',96,[[.154,.017,0],[.224,.018,.006],[.32,.011,.009],[.392,.001,.004],
      [.404,0,0],[.405,.017,0],[.198,.041,0]],([r,h,d],a)=>{
        const [x,y,z]=brim(r,a)
        return [x,y+h+d*cos(32*a),z]
      })
    // Swing the last few rings over to the left to form a drooping point.
    const crown=[[.133,.106],[.373,.046],[.402,-.005],[.415,-.004],[.421,.01],
      [.407,.033],[.367,.058],[.304,.094],[.248,.136,-.027],[.195,.18,-.069],
      [.146,.211,-.108,.09],[.106,.226,-.149,.29],[.073,.224,-.184,.77],
      [.054,.217,-.224,1.35],[.038,.192,-.259,1.92],[.022,.17,-.294,2.02],[.006,.169,-.323,1.44]]
    function cap([r,h,cx=0,turn=0],a){
      const [x,y,z]=brim(r,a),t=clamp((r-.105)/.26)
      return [cx+x*cos(turn),1.413+h+(y-1.413)*t+x*sin(turn),z]
    }
    sweep('cap',48,crown,cap)
    const spots=[[6,-1.64,.021],[6,-.91,.038],[6,-.29,.017],[6,.27,.039],[6,1.06,.019],
      [6,1.84,.046],[6,2.66,.021],[6,-2.68,.032],[7,-2.05,.049],[7,.79,.034],
      [7,-.58,.015],[7,2.28,.015],[8,-1.28,.038],[8,-.32,.047],[8,.154,.018],
      [8,1.44,.043],[8,2.9,.052],[9,-2.5,.025],[9,.68,.049],[9,1.96,.026],
      [10,-.96,.022],[10,.04,.018],[10,-1.87,.042],[11,.75,.046],[11,2.84,.03],
      [12,-.55,.015],[14,-.68,.017]].map(([i,a,r])=>[...cap(crown[i],a),r])
    const brass=[[167,121,68],[.012,.007,.002],1,.53,.39,.15]
    const stitch=[163,105,61],ink=[58,28,24]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.027),up=n[1]
      const dash=t=>sin(t*335)>.04
      let c,ao=1
      switch(tag){
        case 'eye':{
          const dx=x-.085,dy=y-1.358-.004*dx/.049
          const u=dx/.049,v=dy/(dy>0?.042:.031),r=hypot(u,v)
          if(r>.939-.147*v)return [ink,undefined,1,0,.55,.04]
          const q=(X-Math.sign(X)*.079)/.032,p=(y-1.358)/.035,iris=hypot(q,p)
          c=mix([255,250,238],[166,115,97],(v-.34)*1.1)
          if(iris<1){
            c=mix([67,29,19],[252,173,50],.28-.81*p+.068*sin(22*atan2(q,p)))
            c=mix(c,ink,(iris-.81)*5.6)
            c=mix(c,[26,14,14],(.61-hypot(q,(p-.075)*.93))*18)
            if(hypot(q+.35,p-.37)<.195||hypot(q-.37,p+.26)<.106)
              return [[255,255,251],[.6,.58,.53],1,0,.16,0]
          }
          return [c,undefined,1,0,.23,0]
        }
        case 'brow':return [mix(ink,[102,49,32],.57+.34*up),undefined,1,0,.61,.12]
        case 'face':{
          c=mix([237,153,116],[255,197,153],(y-1.178)*9)
          c=mix(c,[251,110,93],.71*pad(x-.119,y-1.303,.052,.034))
          if(z>.093){
            const dx=x-.085,dy=y-1.358
            const r=hypot(dx/.051,(dy-.08*dx)/.044)
            c=mix(c,[166,78,52],.59*clamp((1.32-r)*2.6))
            if(dx>.037&&dx<.06&&abs(dy-.017-.37*(dx-.044))<.009*clamp((.06-dx)*75))c=ink
            for(const [u,h] of [[.032,1.317],[.051,1.305],[.067,1.314],[.084,1.296],[.1,1.308],[.116,1.299],[.13,1.311],[.137,1.293]]){
              if(hypot(x-u,y-h-.004*sin(112*X))<.0022)c=[174,85,46]
            }
            const t=x/.069,lip=y-1.262-.005*t*t-.018*X
            const gap=.048*max(0,1-t*t)
            c=mix(c,[199,84,61],.6*pad(x,lip+gap,.053,.009))
            c=mix(c,[255,207,154],.57*pad(x,lip+gap+.011,.041,.006))
            c=mix(c,[116,45,29],pad(x-.066,lip,.006,.006))
            if(t<1&&lip<.003&&lip>-gap-.002){
              c=[65,23,22]
              if(lip<-.003&&lip>-.015+.009*t*t&&t<.86)c=mix([255,242,226],[196,131,98],t*t)
              else if(lip<-.026-.016*t*t&&lip>-.044+.046*t*t)c=mix([254,144,125],[193,69,68],t)
            }
            ao-=.2*pad(x,y-1.291,.031,.013)
          }
          ao-=.34*clamp((y-1.382)*11)+.15*clamp((x-.138)*17)+.067*pad(x,y-1.372,.13,.06)
          return [c,undefined,ao,0,.68,.12]
        }
        case 'ear':return [mix([243,149,111],[164,65,46],.73*pad(x-.197,y-1.34,.017,.029)+.77*pad(z-.03,y-1.336,.021,.032)),undefined,1,0,.66,.12]
        case 'nose':{
          c=mix([251,179,135],[228,122,90],.51*pad(x,y-1.303,.026,.014))
          c=mix(c,[137,60,42],.72*pad(x-.016,y-1.297,.005,.003))
          return [c,undefined,1,0,.61,.12]
        }
        case 'skin':return [[247,175,130],undefined,1-.39*clamp((y-1.118)*13)-.28*clamp(1-abs(y-.88)*23)-.2*clamp(1-abs(y-.432)*25),0,.65,.12]
        case 'hair':{
          const flow=z>.075?X-(X<.09?.88:-.67)*(y-1.46):a-.105*sin(15*y+2*a)
          const strand=sin((z>.075?211:46)*flow+1.3*w)
          const glint=exp(-((y-1.395-.024*cos(a*5)-.008*strand)**2/.001))
          const curl=clamp((-z-.053)*12)*cos(19*(abs(a)+.76*(y-1.3)))
          c=mix([58,24,16],[176,92,47],.42+.25*up+.105*strand+.27*glint+.12*b+.072*curl)
          return [c,undefined,1-.33*clamp((y-1.397-.235*z)*14)-.14*clamp((1.31-y)*15),0,.58,.17]
        }
        case 'gills':{
          const r=hypot(X,(z+.027)/.91),angle=atan2(X,(z+.027)/.91)
          c=mix([169,103,62],[255,231,181],.61-.35*cos(32*angle)+.12*sin(64*angle+.8)+.1*w)
          return [c,undefined,.82+.26*clamp((r-.21)*7),0,.77,.24]
        }
        case 'cap':{
          const edge=y-brim(hypot(X,(z+.027)/.91),a)[1]
          c=mix([111,51,28],[196,134,81],.41+.36*up+.23*w+.16*b+.08*sin(18*a+15*y))
          for(const [u,h,v,r] of spots){
            const d=hypot((X-u)*.91,y-h,(z-v)*1.08)/r+.09*b+.08*w
            if(d>1.15)continue
            c=mix(c,[115,55,28],clamp((1.15-d)*6))
            c=mix(c,mix([214,159,103],[255,239,193],.74+.18*up+.13*b-.33*d*d),clamp((1-d)*14))
            break
          }
          ao=1-.23*clamp((.014-edge)*45)
          break
        }
        case 'brass':return brass
        case 'shirt':c=[248,223,174];break
        case 'mantle':case 'hood':case 'fold':case 'cape':case 'sleeve':case 'roll':{
          c=mix([58,68,35],[144,152,89],.48+.24*up+.22*w+.11*b+.074*cos(68*x+23*y))
          if(tag==='mantle'){
            const angle=atan2(X/.324,z/.18),h=y-hem(angle)
            const seam=x-.176-.48*(1.1-y)
            if(z>0){
              if(abs(seam)<.004)c=[56,44,25]
              const v=((y+.004)%.04)-.02
              const thread=abs(abs(seam+.54*v)-abs(v)*1.23)
              if(thread<.006&&abs(v)<.014)c=thread<.0036?[193,147,85]:[86,53,28]
              const opening=x-.31*abs(y-1.028)
              if(opening<0)c=y>1.106+.48*x?[226,143,94]:[240,211,166]
              else if(opening<.006||abs(opening-.015)<.003&&dash(y))c=[69,63,35]
            }
            ao=1-.43*clamp((y-1.034-.38*x)*19)
            if(h<.009)c=[80,81,40]
          }else if(tag==='roll'){
            c=mix(c,[199,187,119],.3)
            ao=1-.3*clamp(1-abs(y-.56*(x-.269)-.901)*114)
          }else if(tag==='cape'){
            const edge=y-.609-1.37*x*x-.014*sin(38*X)
            if(edge<.012||abs(edge-.024)<.003&&dash(X))c=[198,159,87]
            ao=1-.38*clamp((y-.824)*8)
          }else if(tag==='fold')c=mix(c,[158,162,100],.15)
          else ao=1-.36*clamp((y-(tag==='hood'?1.06:.945))*21)
          break
        }
        case 'toggle':{
          const grain=sin(531*(y-.44*X)+1.7*sin(91*X))
          c=mix([83,38,22],[195,124,65],.51+.18*up+.18*grain)
          if(x>.045)c=[219,158,95]
          break
        }
        case 'cord':c=mix([119,74,37],[233,186,120],.57+.28*sin(392*X+241*y));break
        case 'pouch':case 'flap':{
          const u=.81*(X+.164)+.59*(z-.109),h=y+.13*u
          c=tag==='pouch'?[139,75,38]:[174,102,51]
          if(abs(h-.69-5*u*u)<.004&&dash(u)||abs(abs(u)-.06)<.003&&dash(h))c=[229,173,97]
          if(tag==='pouch')ao=1-.42*clamp((h-.658)*21)
          break
        }
        case 'shorts':case 'cuff':case 'loop':{
          const h=y-.09*(x-.114)+.046*z
          c=mix([83,45,28],[158,98,54],.55+.21*up+.09*sin(68*y+32*x+2*w)+.16*w)
          if(tag==='cuff'){
            c=mix(c,[198,167,116],.24)
            if(abs(h-.473)<.003&&dash(X+z))c=[153,108,68]
          }else if(tag!=='loop'){
            ao=1-.31*clamp((y-.692)*24)-.28*clamp((.516-h)*32)-.22*clamp((.052-x)*18)*clamp((.665-y)*19)
            if(z>0){
              const fly=hypot(X-.002,max(0,.658-y))
              if(abs(fly-.023)<.0025&&X>0||abs(y-.731+.79*(x-.092)+4*(x-.092)**2)<.004&&x>.09&&y>.638)c=[117,82,49]
            }else{
              const u=abs(x-.096)
              if(u<.054&&y>.631+.24*u&&(u>.05||abs(y-.697)<.004||y<.636+.24*u))c=[114,81,48]
            }
          }
          break
        }
        case 'sock':c=mix([194,152,107],[255,234,187],.58+.23*cos(19*atan2(x-.12,z)));ao=1-.41*clamp((.27-y)*32);break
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
        case 'lace':c=[222,167,93];break
        case 'buckle':
          if(x>.03||abs(y-.76)>.021||X<.005&&abs(y-.76)<.004)return brass
          c=[85,37,24];break
        case 'belt':c=abs(y-.76)>.019?[70,33,20]:[112,56,32];break
      }
      const leather=['boot','welt','belt','buckle','flap','pouch'].includes(tag)
      return [c,undefined,ao,0,leather ? .5 : .82,.29]
    }
    const mesh=finish('Mushroom Scout Bramble',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Give the face, eyes and embroidery extra space in the atlas.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const points=face.map(i=>mesh.points[i])
      const [a,b,c]=points
      const scale=points.every(p=>eyes.has(p)) ? 5 : points.every(p=>portrait.has(p)) ? 3 : points.every(p=>seams.has(p)) ? 2.4 : 1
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
    // Blend along each limb, so a nearby hand cannot influence the cape.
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
  return {id:'scout_bramble',name:'Mushroom Scout Bramble',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
