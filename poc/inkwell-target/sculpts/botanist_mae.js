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
      stem('brass',4,[point(-w,0),point(w,0)])
    }
    joint('body',[0,.72,0])
    const round=t=>Math.sign(t)*abs(t)**.48
    loft('shirt',22,[[.707,.17,.126],[.8,.155,.123],[.891,.159,.128],
      [.986,.179,.142],[1.049,.186,.141],[1.104,.179,.114],[1.139,.118,.087],[1.15,.069,.065]],
      ([x,y,z],a)=>[x,y,z+.004*sin(11*a+7*y)*clamp((.95-y)*9)])
    loft('skin',14,[[1.1,.065,.07],[1.16,.063,.067],[1.235,.08,.082]])
    loft('collar',18,[[1.118,.099,.096],[1.158,.087,.084],[1.174,.076,.076]],
      ([x,y,z],a)=>[x,y-.098*max(0,cos(a))**4,z+.055*max(0,cos(a))**4])
    loft('neck',10,[[1.031,.004,.004,0,.142],[1.094,.049,.012,0,.128],
      [1.14,.065,.021,0,.091],[1.165,.061,.038,0,.038]])
    loft('canvas',24,[[.667,.159,.104],[.694,.187,.132],[.732,.186,.148],
      [.778,.176,.143],[.836,.168,.137]])
    for(const s of [-1,1]){
      const panel=[[.767,.18,.147,1.52],[.837,.172,.142,1.43],
        [.92,.188,.15,.91],[.992,.198,.157,.77],[1.019,.198,.156,.77]]
      sweep('bib',10,Array.from({length:13},(_,i)=>-s*(i/6-1)),(u,a,i,j)=>{
        const [y,r,d,angle]=panel[j<5?j:9-j],t=u*angle
        return [r*sin(t),y+.006*u*u,s*(d*cos(t)-(j>=5?.022:0))]
      })
      sweep('collar',8,[[.105,1.076,.141,.003,.005],[.076,1.108,.132,.04,.012],
        [.061,1.144,.098,.032,.016],[.064,1.161,.057,.019,.02]],
        ([x,y,z,w,h],a)=>[s*x+w*cos(a),y-h*sin(a)-s*.48*w*cos(a),z])
      stem('strap',8,[[s*.111,.968,.138,.015,.009],[s*.111,.991,.14,.026,.012],
        [s*.115,1.058,.128,.025,.014],[s*.122,1.124,.089,.026,.014],
        [s*.119,1.148,.035,.026,.014],[s*.118,1.15,-.036,.026,.014],
        [s*.108,1.12,-.1,.026,.014],[s*.086,1.04,-.139,.026,.014],[s*.08,.996,-.139,.026,.014]])
      buckle(s*.115,1.046,.144,.031,.019,.0055,s*.32)
      oval('brass',[s*.111,.993,.153],[.015,.015,.009],9,4)
      oval('brass',[s*.071,.969,.168],[.006,.006,.005],6,3)
    }
    loft('pocket',16,[[.868,.022,.009],[.884,.076,.014],[.969,.083,.016],[.981,.081,.015]],
      ([x,y,z])=>[x,y,z+.16-1.94*x*x+.05*(y-.97)])
    stem('wood',4,[[.041,.949,.157,.008],[.055,1.011,.154,.008],[.059,1.026,.152,.001]])
    loft('belt',18,[[.723,.181,.146],[.73,.195,.155],[.775,.19,.152],[.781,.18,.142]])
    buckle(0,.751,.16,.034,.024,.006)

    joint('cloak',[.177,.767,.072])
    stem('leather',7,[[.161,.777,.069,.02],[.186,.758,.089,.021],[.205,.701,.101,.019]])
    const angle=.84
    const bag=([x,y,z])=>[.209+x*cos(angle)+z*sin(angle)-.17*(y-.65),y+.11*x,.101-x*sin(angle)+z*cos(angle)]
    const shape=([x,y,z],a)=>bag([x/max(.001,abs(sin(a)))**.54,y,z/max(.001,abs(cos(a)))**.54])
    loft('bag',16,[[.537,.056,.032],[.55,.083,.048],[.674,.082,.046],[.696,.074,.04]],shape)
    loft('flap',16,[[.608,.054,.046],[.626,.087,.057],[.697,.086,.054],[.71,.066,.035]],shape)
    loft('leather',7,[[.58,.014,.009,0,.052],[.65,.017,.012,0,.061]],bag)
    buckle(...bag([0,.619,.07]),.019,.018,.005,angle,.11)
    for(const k of [-1,0,1])stem('leaf',6,[[.047,.682,.002,.008],[.056+k*.021,.738,.01,.019],
      [.06+k*.041,.788-.022*k*k,.02,.001]].map(([x,y,z,r])=>[...bag([x,y,z]),r,r*.46]))

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.178,1.062,0])
      const arm=(tag,rows,count=8)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      joint('forearm'+side,[s*.266,.904,0],'arm'+side)
      arm('sleeve',[[.126,1.09,0,.052],[.153,1.064,0,.079],[.184,1.038,0,.082],
        [.205,1.008,0,.081],[.225,.959,0,.073],[.257,.917,0,.079],[.287,.873,.004,.072]],10)
      arm('roll',[[.236,.946,0,.077],[.251,.927,0,.084],[.267,.901,.004,.082],
        [.286,.871,.006,.078],[.297,.855,.008,.074],[.305,.843,.01,.067]],12)
      arm('skin',[[.276,.89,0,.054],[.303,.845,.006,.053],[.335,.795,.016,.045],
        [.365,.752,.026,.037],[.379,.731,.031,.038],[.397,.702,.034,.039,.052],
        [.408,.684,.035,.028,.051],[.415,.674,.036,.018,.041]],10)
      arm('skin',[[.391,.716,.049,.02],[.387,.698,.059,.025],[.38,.675,.07,.022],
        [.373,.646,.082,.016],[.372,.636,.082,.012],[.372,.631,.082,.005]],9)
      for(let i=0;i<4;i++){
        const z=-.003+.025*i,y=.575+.006*(i-2)**2,x=.462-.005*i
        arm('skin',[[x-.062,.706,z,.019,.014],[x-.032,.656,z,.023,.016],
          [x-.012,y+.038,z+.004,.018,.014],[x,y+.016,z+.008,.015,.013],
          [x,y+.006,z+.01,.012,.011],[x-.002,y,z+.01,.005,.005]],6)
      }
      joint('leg'+side,[s*.096,.665,0])
      joint('shin'+side,[s*.116,.38,.01],'leg'+side)
      const leg=(tag,rows,count=10)=>loft(tag,count,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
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
    loft('face',36,[[1.179,.039,.061,0,.061],[1.185,.063,.081,0,.06],
      [1.197,.092,.112,0,.049],[1.217,.115,.139,0,.042],[1.24,.138,.155,0,.038],
      [1.265,.156,.169,0,.034],[1.287,.176,.177,0,.03],[1.308,.185,.181,0,.027],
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
    loft('nose',16,[[1.287,.009,.011,0,.208],[1.291,.024,.019,0,.212],
      [1.298,.031,.024,0,.213],[1.309,.03,.024,0,.214],[1.318,.024,.019,0,.212],
      [1.335,.014,.012,0,.206],[1.35,.009,.009,0,.201]])
    loft('hair',24,[[1.198,.076,.066,0,-.087],[1.261,.166,.148,0,-.068],
      [1.354,.209,.192,0,-.051],[1.435,.222,.207,0,-.035],[1.52,.208,.2,0,-.028],
      [1.592,.165,.171,0,-.034],[1.637,.106,.128,0,-.059],[1.657,.039,.058,0,-.077]],
      ([x,y,z],a,i)=>[x,y+max(0,cos(a))**2*[.291,.243,.17,.116,.064,.025,.003,0][i],z])
    for(const s of [-1,1]){
      // Recess the rim in the cheek and wrap the cornea around the head.
      sweep('eye',24,[[.76,-.033],[1.04,-.013],[1,.003],[.91,.006],[.69,.009],[.4,.011],[.16,.012]],
        ([r,d],a,i)=>{
          const u=-r*sin(a),v=r*cos(a),x=s*.085+.049*u
          const p=[x,1.358+.005*s*u+(v>0?.042:.031)*v,front(x)+d]
          if(i>=2)eyes.add(p)
          return p
        })
      stem('brow',6,[[.04,1.428,.004],[.046,1.432,.011],[.068,1.441,.01],
        [.091,1.446,.01],[.112,1.445,.009],[.132,1.437,.006],[.145,1.422,.0015]]
        .map(([x,y,r])=>[s*x,y+.003*s,front(x)+.005,r,r*.75]))
      oval('ear',[s*.189,1.332,.031],[.04,.055,.043],10,6,([x,y,z])=>
        [x+s*.22*(y-1.345)-s*.016*pad(z-.032,y-1.337,.021,.031)*clamp((s*x-.189)*40),y,z-.014*pad(x-s*.198,y-1.34,.017,.03)*clamp(z*22)])
      // Keep both rims ahead of the corneas. The outer hinges turn toward the ears.
      stem('wire',6,Array.from({length:33},(_,i)=>{
        const a=i*PI/16
        return [s*(.089+.067*cos(a)),1.35+.067*sin(a),.211-.021*cos(a),.0045]
      }))
      stem('wire',6,[[s*.154,1.362,.191,.006],[s*.172,1.363,.183,.006],
        [s*.198,1.375,.113,.004],[s*.208,1.379,.049,.005],[s*.21,1.35,.006,.005]])
      stem('lash',5,[[s*.111,1.391,front(.111)+.004,.003],[s*.126,1.383,front(.126)+.006,.006],
        [s*.138,1.384,front(.138)+.005,.004],[s*.151,1.394,front(.151)+.006,.0008]])
      const lock=(rows,count=7)=>stem('curl',count,rows.map(([x,y,z,r])=>[s*x,y+.007*s,z,r]))
      lock([[.144,1.53,.109,.05],[.175,1.469,.108,.048],[.19,1.433,.102,.034],
        [.174,1.39,.112,.026],[.168,1.354,.115,.019],[.188,1.318,.116,.015],
        [.197,1.287,.123,.013],[.18,1.258,.129,.011],[.172,1.234,.134,.008],
        [.181,1.213,.124,.005],[.196,1.222,.112,.001]])
      lock([[.153,1.401,-.086,.048],[.178,1.332,-.076,.036],[.158,1.267,-.055,.024],
        [.127,1.23,-.034,.016],[.131,1.195,-.017,.011],[.15,1.175,-.019,.006],[.165,1.18,-.023,.001]])
      for(let i=0;i<3;i++){
        const h=.048*i
        const back=s>0?[
          [.136,1.45-1.59*h,-.19,.04],[.063,1.458-1.78*h,-.224+.008*i,.043],
          [-.011,1.481-1.75*h,-.231+.006*i,.041],[-.077,1.506-1.52*h,-.229,.041],
          [-.134,1.531-1.13*h,-.208,.038],[-.157,1.561-.69*h,-.164,.025]
        ]:[
          [.183-.013*i,1.477-1.39*h,-.148+.014*i,.042],[.176-.016*i,1.49-1.27*h,-.171+.011*i,.044],
          [.163-.013*i,1.502-1.09*h,-.184,.041],[.144-.01*i,1.521-.87*h,-.191,.04],
          [.13,1.543-.69*h,-.188,.038],[.122,1.575-.42*h,-.163,.033]
        ]
        lock([[.143,1.531-h,.094,.044],[.191,1.499-h,.052,.046],[.209,1.478-h,-.033,.043],
          [.185-.009*i,1.463-1.32*h,-.116+.012*i,.043],...back],6)
      }
    }
    stem('wire',6,[[-.024,1.357,.231,.0045],[-.014,1.366,.235,.0045],[0,1.369,.237,.0045],
      [.014,1.366,.235,.0045],[.024,1.357,.231,.0045]])
    // Part the fringe off centre and sweep it out in two waves.
    for(const s of [-1,1]){
      const fringe=rows=>stem('fringe',9,rows.map(([x,y,z,r])=>[s*x+.013*clamp(1-x*6),y+.008*s,z,r]))
      fringe([[-.008,1.535,.143,.048],[.047,1.562,.14,.058],[.114,1.555,.119,.059],
        [.169,1.523,.096,.052],[.203,1.503,.057,.036],[.23,1.495,.031,.016],[.244,1.52,.013,.002]])
      fringe([[0,1.529,.17,.034],[.032,1.549,.178,.042],[.073,1.545,.181,.045],
        [.106,1.512,.175,.042],[.137,1.478,.155,.038],[.18,1.455,.136,.029],
        [.206,1.427,.12,.019],[.214,1.401,.095,.011],[.201,1.381,.084,.002]])
      fringe([[.004,1.533,.173,.022],[.045,1.54,.198,.024],[.072,1.521,.208,.021],
        [.081,1.488,.211,.015],[.097,1.465,.202,.009],[.121,1.461,.192,.001]])
    }
    oval('bun',[-.175,1.576,-.116],[.162,.142,.151],14,8)
    // Wind the outer locks around a tilted bun.
    for(let i=0;i<7;i++){
      const a=i*2*PI/7
      stem('bun',6,Array.from({length:10},(_,j)=>{
        const t=j/9,q=a+1.6*t,r=.117*sin(t*PI)+.014
        return [-.175+1.07*r*cos(q),1.57+.91*r*sin(q)-.026*cos(q),-.119+.157*cos(t*PI),.022+.026*sin(PI*t)]
      }))
    }
    stem('curl',6,[[-.206,1.617,-.112,.023],[-.277,1.557,-.056,.025],[-.289,1.502,-.032,.018],
      [-.269,1.465,-.033,.014],[-.26,1.436,-.033,.01],[-.273,1.412,-.029,.006],[-.293,1.421,-.023,.001]])
    stem('curl',6,[[-.119,1.663,-.062,.014],[-.124,1.703,-.052,.012],[-.144,1.724,-.046,.009],
      [-.182,1.733,-.04,.006],[-.213,1.727,-.038,.005],[-.244,1.708,-.036,.004],
      [-.255,1.673,-.033,.003],[-.241,1.652,-.026,.001]])
    const frond=t=>[-.189-.14*t,1.534+.153*t-.038*t*t,.087+.028*t]
    stem('stem',5,[0,.5,1].map(t=>[...frond(t),.005-.003*t]))
    for(let i=0;i<7;i++){
      const t=.09+.131*i,[x,y,z]=frond(t),r=1-.65*t
      for(const s of [-1,1])stem('leaf',5,[0,.42,.78,1].map(u=>
        [x+r*u*(-.06+s*.042),y+r*u*(.038+s*.063),z+.015*u,.002+.014*r*sin(u*PI),.004]))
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
            c=mix([21,64,47],[166,213,82],.32-.78*p+.068*sin(22*atan2(q,p)))
            c=mix(c,ink,(iris-.81)*5.6)
            c=mix(c,[26,14,14],(.64-hypot(q,(p-.075)*.93))*18)
            if(hypot(q+.35,p-.41)<.21||hypot(q-.38,p+.32)<.129)
              return [[255,255,251],[.6,.58,.53],1,0,.16,0]
          }
          return [c,undefined,1,0,.23,0]
        }
        case 'brow':return [mix([93,51,24],[163,105,51],.57+.34*up),undefined,1,0,.61,.12]
        case 'face':{
          c=mix([231,149,112],[251,191,151],(y-1.178)*9)
          c=mix(c,[252,116,99],.56*pad(x-.119,y-1.303,.052,.034))
          if(z>.093){
            const dx=x-.085,dy=y-1.358
            const r=hypot(dx/.051,(dy-.08*dx)/.044)
            c=mix(c,[166,78,52],.59*clamp((1.32-r)*2.6))
            if(dx>.03&&dx<.065){
              const lash=dy-.018-.48*(dx-.044)
              if(abs(lash)<.01*clamp((.065-dx)*65)||dx<.055&&abs(lash-.011)<.004)c=ink
            }
            for(let i=0;i<10;i++){
              const u=.049+.011*i+.004*sin(i*17+X),v=1.319+.012*cos(i*8.6+Math.sign(X))
              c=mix(c,[159,73,42],.52*pad(x-u,y-v,.003,.0027))
            }
            const t=x/.063,lip=y-1.264-.005*t*t-.018*X
            const gap=.034*max(0,1-t*t)
            c=mix(c,[199,84,61],.6*pad(x,lip+gap,.053,.009))
            c=mix(c,[255,207,154],.57*pad(x,lip+gap+.011,.041,.006))
            c=mix(c,[116,45,29],pad(x-.061,lip,.006,.006))
            if(t<1&&lip<.003&&lip>-gap-.002){
              c=[65,23,22]
              if(lip<-.003&&lip>-.016+.008*t*t&&t<.86)c=mix([255,242,226],[196,131,98],t*t)
              else if(lip<-.022-.022*t*t)c=mix([220,109,102],[152,51,51],t)
            }
            ao-=.2*pad(x,y-1.291,.031,.013)
          }
          ao-=.15*clamp((y-1.419)*11)+.15*clamp((x-.138)*17)+.067*pad(x,y-1.372,.13,.06)
          return [c,undefined,ao,0,.68,.12]
        }
        case 'ear':return [mix([246,169,129],[162,67,51],.82*pad(x-.205,y-1.34,.014,.032)+.9*pad(z-.036,y-1.336,.022,.035)),undefined,1,0,.66,.12]
        case 'nose':{
          c=mix([249,177,135],[239,129,97],.51*pad(x,y-1.303,.026,.014))
          c=mix(c,[137,60,42],.87*pad(x-.016,y-1.297,.005,.004))
          return [c,undefined,1,0,.61,.12]
        }
        case 'skin':return [[243,175,135],undefined,1-.31*clamp((y-1.118)*14)-.28*clamp(1-abs(y-.859+.6*(x-.3))*23),0,.65,.12]
        case 'neck':return [[242,173,131],undefined,.94,0,.67,.12]
        case 'lash':return [ink,undefined,1,0,.6,0]
        case 'wire':return [[156,99,39],[.014,.006,.001],.95+.32*up,.72,.26,.05]
        case 'brass':return brass
        case 'hair':case 'curl':case 'fringe':case 'bun':{
          const flow=tag==='bun'?atan2(X+.175,y-1.576)+z*4:
            tag==='fringe'?6*(y+.62*x+.017*sin(39*x)):z<.066?6*(y-.27*x+.018*sin(19*z+9*x)):a+.21*sin(25*y)
          const strand=sin(48*flow+2*w)+.35*cos(93*flow+b)
          const glow=bell((y-1.516+.026*sin(a*4))/.024)
          c=mix([135,73,29],[255,222,142],.46+.084*strand+.18*up+.24*glow+.07*b)
          ao=tag==='hair'?.88:1
          return [c,undefined,ao,0,.55,.18]
        }
        case 'stem':case 'leaf':
          c=mix([27,78,36],[125,178,61],.49+.33*up+.16*sin(57*X+42*y))
          break
        case 'wood':c=y>1.021?ink:y>1.01?[225,184,114]:[207,119,37];break
        case 'collar':case 'shirt':case 'roll':case 'sleeve':{
          c=mix([175,131,92],[253,233,199],.68+.21*up+.08*b+.075*cos(14*a+5*y))
          if(tag==='sleeve')ao=1-.24*bell((y-.94+.62*(x-.243))/.024)-.17*bell((x-.139)/.035)
          if(tag==='roll')ao=1-.28*bell((y-.881+.64*(x-.281))/.01)-.13*bell((y-.851+.64*(x-.3))/.008)
          if(tag==='shirt'&&z>.13&&hypot(x,y-1.028)<.007)c=[169,124,71]
          if(tag==='shirt')ao=1-.2*bell((x-.112)/.037)-.22*bell((y-1.013)/.02)
          break
        }
        case 'pants':case 'cuff':case 'canvas':case 'bib':case 'strap':case 'pocket':{
          c=mix([53,72,38],[153,163,87],.5+.19*up+.095*w+.08*b+.05*cos(10*a+6*y))
          let seam=1
          if(tag==='pants'){
            ao=1-.2*clamp((y-.69)*16)-.28*clamp((.321-y)*29)-.22*clamp((.054-x)*18)
            seam=abs(z)
            if(z<0&&abs(x-.096)<.06&&y>.568+.47*abs(x-.096)&&y<.677){
              seam=min(.06-abs(x-.096),y-.568-.47*abs(x-.096),.677-y)
              c=mix(c,[161,163,89],.17)
            }
          }
          if(tag==='cuff'){
            c=mix(c,[182,180,114],.35)
            seam=y-.222-.09*(x-.12)+.05*z
          }
          if(tag==='bib'){
            seam=1.019-y+.31*x*x
            if(z>0)ao-=.29*bell(x/.08)*bell((y-.92)/.067)
          }
          if(tag==='strap')seam=.026-abs(x-(z<-.095?.09:.114))
          if(tag==='pocket'){
            seam=min(.981-y,y-.869-.2*x,.081-x,abs(X-.03))
            c=mix(c,[166,166,88],.21)
          }
          if(seam<.005)ao*=.7
          else if(abs(seam-.011)<.0022&&dash(y+X+z))c=[183,163,100]
          ao*=1-.28*bell((y-.745)/.049)
          break
        }
        case 'belt':case 'leather':case 'bag':case 'flap':{
          c=mix([77,36,20],[172,92,44],.55+.19*up+.14*b+.07*sin(y*73))
          if(tag==='belt'&&abs(y-.752)>.02)ao=.67
          if(tag==='bag')ao=1-.32*bell((y-.614)/.024)
          if(tag==='flap'){
            const u=(X-.209+.17*(y-.65))*cos(angle)-(z-.101)*sin(angle)
            if(abs(y-.627-.11*u)<.003&&dash(u))c=[229,163,93]
            ao=1-.26*bell(u/.022)
          }
          return [c,undefined,ao,0,.48,.27]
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
      }
      return [c,undefined,ao,0,tag==='boot'?.53:.82,.29]
    }
    const mesh=finish('Botanist Mae',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Allocate extra texels to the face and eye fronts.
    const {unwrap}=require('@shapeshift-labs/ink-studio/cli/glb-uv')
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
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
      for(const side of ['L','R'])pup.pose['arm'+side]={rot:[-.9*sin(phase),0,(side==='L'?1:-1)*sin(phase)]}
      pup.pose.head={rot:[1.6*sin(phase),4*sin(phase),0]}
      pup.pose.cloak={rot:[2.6*sin(phase),0,1.6*sin(phase)]}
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
      leg:[-.04,.105],shin:[-.128,.128]
    }
    function influence(name,[x,y]){
      if(name==='head'||name==='cloak')return 1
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
  return {id:'botanist_mae',name:'Botanist Mae',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
