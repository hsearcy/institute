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
    // Tuck the shirt into the waistband. The shoulder seams sit under the webbing.
    loft('shirt',18,[[.766,.15,.111],[.795,.173,.132],[.831,.166,.127],
      [.94,.174,.137],[1.045,.197,.137],[1.112,.17,.094],[1.146,.081,.069]],
      ([x,y,z],a)=>[x,y,z+.006*sin(9*a+12*y)*clamp((.93-y)*9)])
    loft('belt',16,[[.729,.178,.139],[.736,.185,.145],[.784,.182,.141],[.789,.161,.124]])
    box('buckle',[[.728,.032,.009,0,.148],[.735,.042,.013,0,.148],
      [.785,.042,.013,0,.148],[.792,.032,.009,0,.148]])
    loft('skin',14,[[1.079,.095,.117],[1.159,.072,.074],[1.246,.08,.085]])
    loft('neck',16,[[1.11,.096,.11],[1.12,.097,.113],[1.129,.085,.098]],
      ([x,y,z],a)=>[x,y-.031*max(0,cos(a))**3,z+.015])
    // Each front panel runs from the open zipper to the side seam.
    for(const s of [-1,1]){
      const panel=[[.758,.205,.163,.054],[.771,.209,.167,.052],[.851,.19,.159,.04],
        [.943,.194,.165,.044],[1.033,.204,.172,.06],[1.094,.191,.149,.076],
        [1.132,.163,.095,.081],[1.151,.136,.061,.074]]
      sweep('vest',12,panel,([y,r,d,edge],a)=>{
        const u=.5+.5*s*round(sin(a)),x=edge+(r-edge)*u
        return [s*x,y+.014*u*clamp((y-1.08)*18),d*(.85-.96*u**2)+.029*round(cos(a))]
      })
      stem('zip',6,panel.map(([y,,d,x])=>[s*x,y,.85*d+.024,.007]))
      sweep('collar',8,[[.072,1.062,.158,.006],[.102,1.105,.127,.039],
        [.116,1.133,.088,.053],[.105,1.154,.021,.048],
        [.082,1.161,-.062,.045],[0,1.156,-.096,.042]],([x,y,z,h],a,i)=>{
          const v=h*round(sin(a)),u=s*(.44*v-.012*round(cos(a)))
          const angle=[0,.57,1.09,1.54,2.33,PI][i]
          return [s*x+u*sin(angle),y+v,z+s*u*cos(angle)]
        })
      const pocket=(x,y,w,d)=>{
        sweep('pocket',8,[[0,.77],[.011,1],[.077,1],[.086,.96]],([h,f],a)=>{
          const u=w*f*round(sin(a))
          return [s*x+u,y+h+.004*abs(sin(a)),d+.015*round(cos(a))-.84*s*u-4*u*u]
        })
      }
      pocket(.11,.782,.048,.155)
      if(s>0)pocket(.111,.965,.041,.161)
      stem('loop',6,[[s*.098,.728,.122,.012,.009],[s*.098,.791,.122,.012,.009]])
      stem('strap',8,[[s*.164,1.075,-.159,.022,.013],[s*.15,1.135,-.065,.025,.018],
        [s*.148,1.152,.047,.024,.018],[s*.158,1.095,.11,.024,.014],
        [s*.168,1.037,.109,.023,.014],[s*.178,.913,.078,.021,.013],
        [s*.19,.836,.047,.02,.016],[s*.177,.825,-.129,.021,.018]])
    }
    stem('zip',5,[[.096,1.044,.193,.005],[.096,.979,.193,.005]])
    box('brass',[[1.012,.007,.004,.096,.2],[1.039,.008,.005,.096,.199]],6)
    // Three coils wrap around the right shoulder and return behind the left hip.
    for(const k of [-1,0,1]){
      const path=[[-.154,1.082,-.113],[-.156,1.162,-.023],[-.146,1.167,.074],
        [-.113,1.111,.156],[-.054,1.045,.202],[.018,.972,.201],[.089,.896,.201],
        [.155,.832,.174],[.2,.801,.112],[.217,.802,.026],[.192,.843,-.114]]
      stem('rope',7,path.map(([x,y,z],i)=>[x+.016*k,y+(i>2?.014:0)*k,z-.005*k,.012]))
    }
    // The pack uses the tamer's eleventh pivot, just below the shoulders.
    joint('cloak',[0,1.115,-.133])
    box('canvas',[[.686,.129,.085,0,-.204],[.704,.168,.106,0,-.201],
      [.745,.183,.11,0,-.199],[.91,.179,.111,0,-.194],[1.024,.17,.103,0,-.191],
      [1.091,.138,.078,0,-.19]],12)
    box('lid',[[.933,.119,.026,0,-.299],[.943,.143,.034,0,-.295],
      [.966,.151,.035,0,-.292],[1.052,.152,.042,0,-.278],[1.089,.135,.046,0,-.251]],12)
    box('pouch',[[.719,.106,.028,0,-.308],[.73,.132,.044,0,-.31],
      [.767,.137,.043,0,-.31],[.861,.131,.041,0,-.309],[.877,.112,.036,0,-.305]],12)
    box('flap',[[.804,.114,.014,0,-.351],[.815,.135,.022,0,-.344],
      [.867,.131,.023,0,-.341],[.883,.116,.022,0,-.329]],12)
    for(const s of [-1,1]){
      box('side',[[.734,.025,.051,s*.178,-.188],[.747,.043,.074,s*.178,-.188],
        [.835,.043,.076,s*.178,-.188],[.875,.038,.073,s*.178,-.188],[.902,.03,.058,s*.178,-.188]])
      for(const [h,d] of [[.796,-.363],[.954,-.329]]){
        const x=s*.076
        box('tab',[[h-.057,.01,.006,x,d+.019],[h-.046,.017,.009,x,d+.012],
          [h-.017,.018,.009,x,d+.006],[h+.018,.018,.009,x,d-.005],
          [h+(h>.9?.116:.08),.019,.009,x,d+.01]],8)
        box('clasp',[[h-.021,.023,.009,x,d-.014],[h+.021,.023,.009,x,d-.014]],8)
      }
      stem('strap',12,[[s*.073,1.122,-.209,.077],[s*.109,1.122,-.209,.078]])
    }
    stem('bedroll',17,[[-.234,1.122,-.209,.065],[-.225,1.122,-.209,.08],[-.13,1.122,-.209,.07],
      [0,1.122,-.209,.074],[.13,1.122,-.209,.07],[.225,1.122,-.209,.08],[.234,1.122,-.209,.065]])

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.19,1.055,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.138,1.079,0,.07],[.166,1.066,0,.087],[.191,1.038,0,.088],[.227,.985,0,.074],
        [.247,.935,0,.081],[.269,.894,0,.069]])
      joint('forearm'+side,[s*.275,.878,0],'arm'+side)
      arm('skin',[[.244,.933,0,.051],[.275,.878,0,.055],[.298,.839,.003,.05],
        [.343,.768,.016,.036],[.36,.735,.023,.034],[.377,.708,.03,.039,.047],
        [.394,.68,.035,.037,.051],[.406,.659,.038,.028,.047],[.411,.649,.039,.021,.041]],12)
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
      loft('shorts',12,[[.45,.098,.103,.114*s],[.49,.104,.108,.11*s],[.568,.102,.111,.105*s],
        [.61,.103,.12,.098*s],[.683,.097,.138,.093*s],[.753,.082,.114,.079*s]],
        ([x,y,z],a)=>{
          const inside=-s*sin(a),t=clamp((y-.568)/.042)
          const depth=inside>.9?2.59:inside>.7?1.37:inside>0?1.02:1
          return [x-s*(inside>.9?.004*t:0),y,z*(1+t*(depth-1))]
        })
      leg('cuff',[[.433,.097,.099,.114,0],[.439,.108,.111,.114,0],
        [.477,.106,.11,.113,0],[.485,.102,.103,.111,0]])
      // Turn the cargo pocket toward the front seam.
      loft('cargo',10,[[.5,.045,.014],[.514,.065,.023],[.622,.064,.022],[.644,.055,.015]],
        ([x,y,z])=>[s*(.188+.13*(.62-y)+.8*z)+.6*x,y-.13*s*x,.055+.6*z-s*.8*x])
      joint('shin'+side,[s*.116,.396,.008],'leg'+side)
      leg('skin',[[.24,.052,.052,.121,0],[.308,.061,.061,.118,0],[.372,.058,.064,.116,.004],
        [.396,.06,.067,.116,.007],[.46,.065,.07,.114,0]],10)
      leg('sock',[[.201,.058,.061,.12,0],[.252,.062,.063,.12,0],[.293,.067,.067,.119,0],[.302,.06,.062,.119,0]],10)
      // Rotate the toe out. Keep the tread flat in the bind pose.
      const shoe=(u,y,v)=>[s*(.121+.19*v)+.982*u,y,.982*v-s*.19*u]
      function boot(tag,rows){
        sweep(tag,12,rows,([y,w,d,z=0],a)=>{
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
          if(i)stem('lace',4,[0,.5,1].map(t=>{
            const v=throat[i-1]*(1-t)+throat[i]*t+.017*sin(PI*t)
            return [...shoe(k*(2*t-1)*.04,y+.026*(t-1)+k*.002,v),.0047]
          }))
        }
      }
    }
    joint('head',[0,1.198,0])
    const portrait=new Set(),eyes=new Set()
    const pad=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2))
    const front=x=>.02+.187*Math.sqrt(max(0,1-(x/.191)**2))
    sweep('face',36,[[1.215,.039,.061,0,.061],[1.221,.063,.081,0,.06],
      [1.233,.092,.112,0,.049],[1.253,.122,.139,0,.042],[1.276,.147,.155,0,.038],
      [1.301,.164,.169,0,.034],[1.323,.176,.177,0,.03],[1.332,.18,.179,0,.029],[1.344,.185,.181,0,.027],
      [1.353,.187,.183,0,.025],[1.365,.189,.184,0,.024],[1.381,.19,.186,0,.021],[1.401,.191,.187,0,.02],
      [1.422,.192,.188,0,.019],[1.444,.194,.189,0,.018],[1.469,.196,.191,0,.016],
      [1.498,.197,.191,0,.016],[1.548,.187,.181,0,.012],[1.612,.131,.15]],
      ([y,w,d,,o=0],a)=>{
        const angle=a-.47*sin(a),x=w*sin(angle),z=o+d*cos(angle)
        const dx=abs(x)-.085
        const relief=.015*pad(dx-.025,y-1.338,.054,.038)-.016*pad(dx,y-1.396,.048,.034)
          +.008*pad(dx,y-1.455,.055,.02)+.012*pad(x,y-1.366,.025,.043)
          +.019*pad(x,y-1.341,.024,.016)+.005*pad(x,y-1.332,.033,.009)
          +.006*pad(x,y-1.296,.061,.03)-.004*pad(dx+.021,y-1.302,.017,.012)
        const p=[x,y,z+clamp(z*9)*relief]
        if(z>.08)portrait.add(p)
        return p
      })
    for(const s of [-1,1]){
      // Recess the rim in the cheek and wrap the cornea around the head.
      sweep('eye',24,[[.76,-.033],[1.04,-.013],[1,.003],[.91,.006],[.69,.009],[.4,.011],[.16,.012]],
        ([r,d],a,i)=>{
          const u=-r*sin(a),v=r*cos(a),x=s*.085+.049*u
          const p=[x,1.394+.006*s*u+(v>0?.042:.031)*v,front(x)+d]
          if(i>=2)eyes.add(p)
          return p
        })
      stem('brow',8,[[.04,1.464,.005],[.046,1.468,.011],[.068,1.477,.013],
        [.091,1.482,.012],[.112,1.481,.009],[.132,1.473,.006],[.145,1.458,.0015]]
        .map(([x,y,r])=>[s*x,y-.009+.002*s,front(x)+.005,r,r*.75]))
      oval('ear',[s*.185,1.368,.032],[.043,.056,.046],11,6,([x,y,z])=>
        [x+s*.22*(y-1.381)-s*.016*pad(z-.032,y-1.373,.021,.031)*clamp((s*x-.189)*40),y,z-.024*pad(x-s*.198,y-1.376,.017,.03)*clamp(z*22)])
    }
    // Gather the nape toward the right. Keep the cloth visible at both temples.
    loft('hair',24,[[1.236,.081,.085,-.059,-.097],[1.278,.162,.151,-.027,-.078],
      [1.361,.212,.197,0,-.054],[1.441,.221,.219,0,-.034],[1.534,.22,.218,0,-.016],
      [1.601,.204,.203,0,-.014],[1.65,.168,.172,-.012,-.016],[1.685,.11,.102,-.018,-.014],
      [1.697,.045,.049,-.02,-.011]],([x,y,z],a,i)=>{
        const ripple=.006*cos(9*a+17*y)
        return [x+ripple*sin(a),y+[.314,.295,.244,.175,.095,.045,.019,.003,0][i]*max(0,cos(a))**2,z+ripple*cos(a)]
      })
    loft('band',28,[[1.438,.21,.209],[1.444,.23,.234],[1.476,.232,.237],
      [1.517,.228,.231],[1.527,.212,.211]],([x,y,z],a)=>[x,y+.061*cos(a)+.006*sin(3*a),z-.012])
    for(const s of [-1,1]){
      for(let i=0;i<4;i++){
        const a=1.73+i*.407
        const lock=(h,r,w,twist=0)=>[s*r*sin(a+twist)-.074*clamp((1.427-h)*6),h,r*cos(a+twist)-.036,w]
        stem('hair',8,[lock(1.61,.141,.042),lock(1.539,.191,.057),lock(1.463,.201,.056,.068),
          lock(1.381,.207,.061,.085),lock(1.333,.188,.059,.014),lock(1.296,.16,.046,.07),
          lock(1.275+.019*cos(3*i+s),i===0?.197:.166,.022,.14),lock(1.293+.016*cos(i),i===0?.242:.2,.002,.21)])
      }
      stem('lock',8,[[s*.155,1.51,.101,.035],[s*.182,1.458,.107,.036],
        [s*.173,1.408,.116,.022],[s*.171,1.36,.127,.014],[s*.193,1.313,.128,.016],
        [s*.195,1.278,.127,.011],[s*.177,1.246,.136,.007],[s*.193,1.231,.142,.001]])
      stem('lock',8,[[s*.145,1.612,.055,.054],[s*.197,1.566,.077,.048],
        [s*.239,1.518,.07,.029],[s*.258,1.459,.065,.014],[s*.25,1.42,.06,.002]])
      stem('lock',7,[[s*.132,1.612,.052,.047],[s*.188,1.582,.052,.04],
        [s*.24,1.572,.042,.023],[s*.264,1.572,.039,.012],[s*.288,1.589,.036,.002]])
    }
    // The long fringe parts above her left brow.
    stem('fringe',10,[[.079,1.596,.161,.029],[.046,1.627,.17,.045],
      [.001,1.622,.187,.054],[-.043,1.587,.208,.054],[-.084,1.534,.21,.042],
      [-.12,1.494,.197,.027],[-.156,1.478,.177,.015],[-.18,1.48,.156,.002]])
    stem('fringe',8,[[.054,1.624,.177,.025],[.02,1.599,.211,.027],[-.005,1.548,.226,.021],
      [-.019,1.505,.231,.011],[-.043,1.471,.227,.002]])
    stem('fringe',9,[[-.011,1.644,.127,.036],[-.077,1.626,.146,.052],[-.129,1.581,.16,.045],
      [-.158,1.531,.144,.029],[-.192,1.496,.121,.015],[-.215,1.478,.106,.002]])
    stem('fringe',10,[[.068,1.597,.166,.032],[.095,1.617,.154,.047],[.141,1.586,.154,.045],
      [.172,1.541,.146,.037],[.199,1.504,.127,.025],[.213,1.456,.116,.01],[.208,1.428,.116,.002]])
    stem('fringe',8,[[.073,1.598,.181,.023],[.106,1.57,.194,.024],
      [.112,1.519,.2,.015],[.094,1.481,.205,.002]])
    stem('lock',7,[[.07,1.606,.136,.024],[.076,1.661,.115,.016],[.062,1.697,.105,.011],
      [.035,1.714,.1,.006],[.015,1.718,.1,.001]])
    // The plait follows the shoulder as the head turns, then rests against the vest.
    stem('hair',10,[[-.124,1.332,-.119,.077],[-.164,1.288,-.04,.079],
      [-.175,1.25,.067,.064],[-.176,1.227,.122,.053]])
    for(let strand=0;strand<3;strand++){
      sweep('plait',7,Array.from({length:26},(_,i)=>i/25),(t,a)=>{
        const phase=2*PI*(strand/3+1.4*t),r=(.032+.022*t)*(1-.46*clamp((t-.9)*10))
        const bend=clamp((t-.55)/.45)*1.34
        const x=-.13-.05*t+r*(.6*sin(phase)+.69*sin(a))
        const depth=r*(.41*sin(2*phase)+.72*cos(a))
        return [x,.968+.189*min(1,t/.55)+.084*sin(bend)+depth*sin(bend),
          .206-.125*(1-cos(bend))+depth*cos(bend)]
      })
    }
    stem('tie',8,[[-.133,.993,.201,.036],[-.131,.984,.201,.042],
      [-.128,.965,.2,.041],[-.126,.957,.2,.034]])
    stem('plait',9,[[-.128,.968,.2,.03],[-.118,.936,.197,.042],
      [-.11,.898,.191,.037],[-.107,.872,.184,.021],[-.122,.843,.181,.002]])
    stem('plait',6,[[-.116,.947,.211,.017],[-.145,.908,.206,.021],[-.142,.882,.202,.012],[-.123,.87,.198,.002]])

    const freckles=[[.008,1.352],[.021,1.348],[-.014,1.345],[-.027,1.357],
      [-.041,1.341],[-.053,1.347],[-.072,1.336],[-.087,1.343],[-.1,1.33],
      [-.112,1.345],[-.127,1.328],[-.139,1.348],[.039,1.343],[.061,1.338],
      [.079,1.343],[.099,1.333],[.104,1.348],[.126,1.335],[.133,1.347],[.141,1.331]]
    function speckle(c,X,y){
      if(y>1.32&&y<1.364)freckles.forEach(([u,v],i)=>{
        c=mix(c,[145,71,36],.68*pad(X-u,y-v,.0019+.00062*(i%3),.0023))
      })
      return c
    }
    const brass=[[167,121,68],[.012,.007,.002],1,.53,.39,.15]
    const stitch=[163,105,61],ink=[40,17,13]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.027),up=n[1]
      const dash=t=>sin(t*335)>.04
      let c,ao=1
      switch(tag){
        case 'eye':{
          const dx=x-.085,dy=y-1.394-.006*dx/.049
          const u=dx/.049,v=dy/(dy>0?.042:.031),r=hypot(u,v)
          if(r>.898-.135*v)return [ink,undefined,1,0,.55,.04]
          const q=(X-Math.sign(X)*.08)/.031,p=(y-1.395)/.034,iris=hypot(q,p)
          c=mix([255,250,238],[166,115,97],(v-.34)*1.1)
          if(iris<1){
            c=mix([70,31,14],[227,151,42],.26-.83*p+.068*sin(22*atan2(q,p)))
            c=mix(c,ink,(iris-.81)*5.6)
            c=mix(c,[26,14,14],(.613-hypot(q,(p-.075)*.93))*18)
            if(hypot(q+.35,p-.41)<.195||hypot(q-.35,p+.29)<.106)
              return [[255,255,251],[.6,.58,.53],1,0,.16,0]
          }
          return [c,undefined,1,0,.23,0]
        }
        case 'brow':return [mix(ink,[102,49,32],.57+.34*up),undefined,1,0,.61,.12]
        case 'face':{
          c=mix([244,164,120],[255,196,148],(y-1.214)*9)
          c=mix(c,[248,103,73],.7*pad(x-.119,y-1.339,.052,.034))
          if(z>.093){
            const dx=x-.085,dy=y-1.394
            const r=hypot(dx/.051,(dy-.08*dx)/.044)
            c=mix(c,[166,78,52],.59*clamp((1.32-r)*2.6))
            if(dx>.035&&dx<.066&&abs(dy-.016-.61*(dx-.042))<.42*(.066-dx))c=ink
            if(dx>.031&&dx<.057&&abs(dy-.026-.9*(dx-.037))<.31*(.057-dx))c=ink
            const t=x/.063,lip=y-1.295-.012*t*t-.018*X
            const gap=.035*max(0,1-t*t)
            c=mix(c,[199,84,61],.6*pad(x,lip+gap,.053,.009))
            c=mix(c,[255,207,154],.57*pad(x,lip+gap+.011,.041,.006))
            c=mix(c,[116,45,29],pad(x-.062,lip,.006,.006))
            if(t<1&&lip<.003&&lip>-gap-.002){
              c=[65,23,22]
              if(lip<-.003&&lip>-.014+.01*t*t&&t<.86)c=mix([255,242,226],[196,131,98],t*t)
              else if(lip<-.023-.021*t*t)c=mix([217,102,91],[152,51,51],t)
            }
            c=mix(c,[218,102,76],.46*pad(x,y-1.332,.028,.014))
            c=mix(c,[108,47,34],.84*pad(x-.013,y-1.332,.005,.0027))
            ao-=.09*pad(x,y-1.327,.031,.011)
          }
          ao-=.065+.23*clamp((y-1.446)*15)+.15*clamp((x-.138)*17)+.067*pad(x,y-1.408,.13,.06)
          return [z>.09?speckle(c,X,y):c,undefined,ao,0,.68,.12]
        }
        case 'ear':{
          const r=hypot((x-.2)/.017,(y-1.375)/.036,(z-.044)/.026)
          c=mix([247,163,115],[159,64,42],.95*clamp((1.22-r)*1.8))
          return [c,undefined,.96,0,.66,.12]
        }
        case 'skin':return [[250,181,136],undefined,1-.31*clamp((y-1.118)*14)-.28*clamp(1-abs(y-.88)*23)-.2*clamp(1-abs(y-.432)*25),0,.65,.12]
        case 'hair':case 'lock':case 'plait':case 'fringe':{
          const plait=tag==='plait'
          const flow=plait?X+.018*sin(57*y+18*X):tag==='fringe'?hypot(X-.062,y-1.448)-.53*x:
            tag==='lock'?X+.012*sin(32*y):.22*a+.024*sin(17*y+2*a)
          const strand=sin(193*flow+w)+.45*cos(411*flow+g)
          const glint=pad(0,y-1.564-.042*cos(4*a)-.009*strand,1,.025)
          c=mix([71,26,17],[178,83,40],.46+.23*up+.135*strand+.39*glint+.12*b+(plait?.11:0))
          ao=plait?.78+.29*abs(n[2])-.22*pad(0,y-.974,1,.023):1-.23*clamp((1.42-y)*8)
          return [c,undefined,ao,0,.56,.18]
        }
        case 'band':{
          const v=y-.061*cos(atan2(X,z+.012))-.006*sin(3*a)-1.482
          c=mix([32,68,67],[109,161,137],.59+.13*sin(183*v+3*a)+.11*b)
          ao=1-.32*clamp((abs(v)-.033)*97)
          break
        }
        case 'brass':return brass
        case 'shirt':case 'neck':
          c=mix([126,41,25],[214,99,56],.64+.21*up+.1*b+.06*sin(84*y+9*a))
          ao=tag==='neck'?.81:1-.28*clamp((.829-y)*22)-.27*clamp((y-1.042)*17)-.24*clamp((x-.022)*26)
          break
        case 'sleeve':case 'roll':{
          const hem=.866*(y-.904)-.5*(x-.268)
          c=mix([175,122,76],[255,230,183],.72+.13*sin(60*z+21*x)+.21*up+.1*w)
          ao=tag==='roll'?1-.26*clamp(1-abs(hem)*143):1-.32*clamp((.076-hem)*23)-.29*clamp((.225-x)*16)
          break
        }
        case 'vest':case 'pocket':case 'collar':{
          c=mix([126,71,34],[222,173,104],.62+.18*up+.12*w+.07*cos(85*x+14*y))
          if(tag==='pocket'){
            const u=abs(x-.11),h=y-(y>.92?.965:.782)
            const edge=min(h,.084-h,(y>.92?.041:.047)-u)
            if(edge<.006||abs(h-.067)<.003)c=[127,74,36]
            else if(edge<.011&&dash(x+y))c=[252,209,134]
            ao=.97-.2*clamp((h-.057)*39)
          }else if(tag==='vest'){
            ao=1-.34*clamp((y-1.056)*13)-.22*clamp((.097-x)*16)-.27*clamp((.785-y)*34)
            if(abs(y-.78)<.003&&dash(X))c=stitch
          }else{
            const fold=y-1.171+.69*(z-.08)
            ao=.83+.14*up
            if(abs(fold)<.004&&z>.05)c=stitch
          }
          break
        }
        case 'zip':c=n[2]>.46&&sin(y*498)>.02?[186,137,84]:[64,35,25];break
        case 'tie':c=mix([46,22,18],[107,58,30],.46+.4*sin(y*547));break
        case 'rope':{
          const twist=146*(X-y)+2.4*(n[0]+n[1])
          c=mix([80,48,29],[221,184,126],.61+.34*cos(twist)+.06*sin(3*twist)+.09*up)
          ao=.74+.31*abs(n[2])
          break
        }
        case 'shorts':case 'cuff':case 'loop':case 'cargo':{
          const h=y-.09*(x-.114)+.046*z
          c=mix([43,51,37],[117,128,86],.55+.21*up+.09*sin(68*y+32*x+2*w)+.16*w)
          if(tag==='cargo'){
            const u=abs(.6*(x-.188-.13*(.62-y))-.8*(z-.055))
            if(y>.59+3*u*u)c=[97,109,75]
            if(abs(y-.59-3*u*u)<.006||abs(u-.052)<.004||abs(y-.51)<.004)c=[46,56,39]
            if(hypot(u,y-.612)<.009)return brass
          }else if(tag==='cuff'){
            c=mix(c,[157,161,109],.24)
            if(abs(h-.473)<.003&&dash(X+z))c=[91,96,66]
          }else if(tag!=='loop'){
            ao=1-.31*clamp((y-.692)*24)-.28*clamp((.516-h)*32)-.22*clamp((.052-x)*18)*clamp((.665-y)*19)
            if(z>0){
              const fly=hypot(X-.002,max(0,.658-y))
              if(abs(fly-.023)<.0025&&X>0||abs(y-.731+.79*(x-.092)+4*(x-.092)**2)<.004&&x>.09&&y>.638)c=[47,57,38]
            }else{
              const u=abs(x-.096)
              if(u<.054&&y>.631+.24*u&&(u>.05||abs(y-.697)<.004||y<.636+.24*u))c=[46,53,36]
            }
          }
          break
        }
        case 'sock':c=abs(y-.281)<.006||abs(y-.295)<.003?[50,118,107]:mix([195,162,114],[255,236,187],.58+.23*cos(19*atan2(x-.12,z)));ao=1-.41*clamp((.27-y)*32);break
        case 'sole':c=y>.027?[125,77,47]:y<.016&&cos(158*z+22*x)>.28?[32,19,16]:[66,42,32];break
        case 'boot':case 'welt':case 'tongue':{
          const u=x-.121-.19*z,v=z+.19*(x-.121)
          c=mix([91,43,25],[186,111,57],.4+.22*up+.82*v+.09*sin(81*y))
          if(tag==='welt'||tag==='tongue')c=[90,47,31]
          if(tag==='boot'){
            const seam=v<0?min(abs(y-.097+2.9*u*u),abs(abs(u)-.034)):abs(v-.14+5*u*u)
            if(seam<.003)c=[81,41,24]
            else if(seam<.007&&dash(x+y+z))c=stitch
          }
          ao=1-.33*clamp(1-abs(y-.174)*36)-.25*clamp((.068-y)*39)
          break
        }
        case 'lace':c=[226,181,107];break
        case 'buckle':
          if(x>.03||abs(y-.76)>.021||X<.005&&abs(y-.76)<.004)return brass
          c=[85,37,24];break
        case 'belt':c=abs(y-.76)>.019?[70,33,20]:[112,56,32];break
        case 'strap':case 'tab':case 'clasp':{
          const back=tag==='tab'||tag==='clasp'
          const u=back?abs(x-.076):z<-.13?abs(x-.091):abs(x-.168+.102*(y-1.035))
          if(tag==='clasp'){
            const dy=y-(y>.89?.954:.796)
            if(u>.016||abs(dy)>.015||u<.003&&dy<0)return brass
            c=[69,37,25]
          }else{
            c=mix([60,31,23],[147,84,46],.49+.22*up+.11*b)
            if(abs(u-.013)<.0025&&dash(y+z))c=stitch
          }
          break
        }
        case 'canvas':case 'pouch':case 'flap':case 'lid':case 'side':{
          const lid=tag==='lid'||tag==='flap'
          const edge=tag==='side'?min(.066-abs(z+.188),y-.741,abs(y-.836)):
            min(tag==='canvas'?.096-abs(z+.2):(tag==='lid'?.135:.12)-x,
              y-({lid:.937,flap:.807,pouch:.724,canvas:.693}[tag]))
          c=mix([112,68,41],[199,149,90],.54+.18*up+.22*w+.1*b+(lid?.16:0))
          if(abs(edge)<.0035)c=[106,61,35]
          if(abs(edge-.009)<.002&&dash(y+X+z))c=[198,141,83]
          ao=1-.24*clamp((y-1.006)*15)-.21*clamp(1-abs(x-.076)*33)*clamp((-z-.283)*45)
          if(tag==='canvas'||tag==='pouch')ao-=.27*clamp((y-(tag==='canvas'?.908:.774))*25)*clamp((-z-.254)*40)
          if(tag==='side'){
            const u=abs(z+.188)
            if(hypot(y-.858,u)<.01||u<.019&&abs(y-.807)<.016&&(u>.011||abs(y-.807)>.009))return brass
            if(u<.015&&y<.838&&y>.771)c=[102,52,31]
            ao-=.21*pad(u,y-.829,.06,.008)
          }
          break
        }
        case 'bedroll':{
          const v=y-1.122,d=z+.209
          c=mix([29,79,75],[110,172,146],.49+.26*up+.24*w+.08*g)
          ao=1-.33*clamp(1-abs(x-.091)*29)
          if(x>.231){
            const spiral=cos(248*hypot(v,d)-atan2(v,d))
            c=mix([20,69,61],[109,161,137],.5+.48*spiral)
          }
          break
        }
      }
      const leather=['boot','welt','belt','buckle','strap','tab'].includes(tag)
      return [c,undefined,ao,0,leather ? .5 : .82,.29]
    }
    const mesh=finish('Hiker Tessa',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Give the face and corneas separate high resolution charts.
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
      pup.pose.body={rot:[.32*sin(phase),0,0]}
      for(const s of [-1,1])pup.pose[s>0?'armL':'armR']={rot:[-.85*sin(phase),0,s*1.1*sin(phase)]}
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
  return {id:'hiker_female',name:'Hiker Tessa',seed:42,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
