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
    loft('shirt',20,[[.766,.15,.111],[.795,.173,.132],[.831,.166,.127],
      [.94,.174,.137],[1.045,.197,.137],[1.112,.17,.094],[1.146,.081,.069]],
      ([x,y,z],a)=>[x,y,z+.006*sin(9*a+12*y)*clamp((.93-y)*9)])
    loft('belt',20,[[.729,.178,.139],[.736,.185,.145],[.784,.182,.141],[.789,.161,.124]])
    box('buckle',[[.728,.032,.009,0,.148],[.735,.042,.013,0,.148],
      [.785,.042,.013,0,.148],[.792,.032,.009,0,.148]])
    oval('skin',[0,1.17,0],[.077,.122,.078],10,4)
    loft('tie',16,[[1.113,.091,.119],[1.143,.098,.124],[1.167,.086,.096]],
      ([x,y,z],a)=>[x,y-.071*max(0,cos(a))**3,z+.014])
    oval('knot',[0,1.082,.152],[.027,.033,.025],10,5)
    for(const s of [-1,1]){
      stem('collar',8,[[s*.119,1.055,.118,.002],[s*.098,1.089,.119,.026,.014],
        [s*.083,1.117,.114,.032,.016],[s*.082,1.142,.074,.03,.014],
        [s*.083,1.153,.036,.023,.014],[s*.068,1.145,-.066,.009]])
      stem('tie',8,[[s*.011,1.075,.143,.015],[s*.035,1.032,.151,.026,.014],
        [s*.054,.991,.147,.021,.011],[s*.064,.947+s*.007,.137,.002]])
      // Follow the curve of the shirt with a pleated pocket and overlapping flap.
      const pocket=(tag,rows)=>sweep(tag,8,rows,([y,w,d],a)=>{
        const x=s*.098+w*round(sin(a))
        return [x,y+.004*abs(sin(a)),d+.009*round(cos(a))-2.14*x*x]
      })
      pocket('pocket',[[.905,.03,.134],[.913,.042,.14],[.996,.042,.14]])
      pocket('cover',[[.965,.032,.149],[.973,.043,.15],[1.009,.043,.145]])
      stem('loop',6,[[s*.098,.728,.122,.012,.009],[s*.098,.791,.122,.012,.009]])
      stem('strap',8,[[s*.164,1.075,-.159,.022,.013],[s*.135,1.125,-.065,.025,.018],
        [s*.13,1.137,.047,.024,.018],[s*.144,1.095,.102,.024,.014],
        [s*.156,1.037,.111,.023,.014],[s*.162,.913,.077,.021,.013],
        [s*.168,.836,.036,.02,.016],[s*.177,.825,-.129,.021,.018]])
      box('slider',[[1.011,.025,.01,s*.154,.122],[1.06,.025,.01,s*.151,.124]],8)
    }
    // The pack uses the tamer's eleventh pivot, just below the shoulders.
    joint('cloak',[0,1.115,-.133])
    box('canvas',[[.686,.129,.085,0,-.204],[.704,.168,.106,0,-.201],
      [.745,.183,.11,0,-.199],[.91,.179,.111,0,-.194],[1.024,.17,.103,0,-.191],
      [1.091,.138,.078,0,-.19]],16)
    box('lid',[[.933,.119,.026,0,-.299],[.943,.143,.034,0,-.295],
      [.966,.151,.035,0,-.292],[1.052,.152,.042,0,-.278],[1.089,.135,.046,0,-.251]],16)
    box('pouch',[[.719,.106,.028,0,-.308],[.73,.132,.044,0,-.31],
      [.767,.137,.043,0,-.31],[.861,.131,.041,0,-.309],[.877,.112,.036,0,-.305]],16)
    box('flap',[[.804,.114,.014,0,-.351],[.815,.135,.022,0,-.344],
      [.867,.131,.023,0,-.341],[.883,.116,.022,0,-.329]],16)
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
    stem('bedroll',20,[[-.234,1.122,-.209,.065],[-.225,1.122,-.209,.08],[-.13,1.122,-.209,.07],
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
          [x-.004,y,z+.004,.007]],8)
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
    loft('nose',14,[[1.287,.009,.011,0,.208],[1.291,.024,.019,0,.212],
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
        stem('hair',8,[lock(a,1.414,.144,.038),lock(a+.033,tip+.76*length,.171,.058),
          lock(a+.025,tip+.54*length,.184,.061),lock(a-.008,tip+.32*length,.182,.051),
          lock(a-.042,tip+.13*length,.176,.029),lock(a-.083,tip,.19,.003)])
      }
    }
    // Roll the fringe away from the eyes and break up the silhouette at the temples.
    for(const [x,u,y,d] of [[-.134,-.239,1.456,-.012],[-.048,-.19,1.434,-.002],
      [.033,-.041,1.428,.002],[.101,.028,1.459,-.005],[.13,.222,1.414,-.009]]){
      loft('hair',10,[[y,.003,.004,u],[y+.013,.023,.015,.85*u+.15*x],
        [y+.034,.05,.029,.6*u+.4*x],[1.507,.066,.035,.22*u+.78*x],
        [1.537,.055,.033,x],[1.56,.037,.024,.8*x]],
        ([v,h,z])=>[v,h-.56*v*v,.214-2.78*v*v+z+d-.072*clamp((h-1.48)*15)])
    }
    for(const s of [-1,1])stem('hair',8,[[s*.152,1.469,.065,.043],[s*.177,1.431,.063,.051],
      [s*.181,1.392,.075,.033],[s*.173,1.347,.086,.017],[s*.164,1.32,.091,.002]])

    // The turned brim rises above the fringe and falls over the nape.
    const tilt=([x,y,z])=>[x,y+.011+.25*z,z-.027]
    loft('brim',40,[[1.444,.217,.222],[1.433,.272,.29],[1.426,.319,.34],[1.429,.333,.354],
      [1.437,.336,.357],[1.444,.332,.354],[1.451,.278,.294],[1.469,.224,.235]],([x,y,z])=>tilt([x,y+.071*z*z-.043*x*x-.085*max(0,z-.15)+.077*min(0,z),z]))
    loft('hat',32,[[1.448,.214,.225],[1.513,.212,.217],[1.563,.199,.201,0,-.013],
      [1.605,.188,.187,0,-.021],[1.64,.177,.177,0,-.031],
      [1.668,.161,.163,0,-.042],[1.686,.135,.144,0,-.052],[1.68,.101,.11,0,-.052],
      [1.656,.071,.076,0,-.052]],([x,y,z],a)=>{
        const pinch=exp(-((abs(a-PI)-2.34)**2/.072+(y-1.613)**2/.0015))
        return tilt([x-.022*sin(a)*pinch,y-.006*pinch,z-.025*pinch])
      })
    loft('band',28,[[1.461,.214,.229],[1.473,.226,.238],[1.487,.224,.234],[1.525,.217,.228],[1.534,.216,.225],[1.538,.201,.209]],
      ([x,y,z],a)=>tilt([x,y+.004*cos(3*a+.4),z-.005]))
    // The quill sits behind the pin on the scout's left.
    const quill=t=>[.198+.041*t,1.547+.099*t,.1-.136*t]
    loft('feather',8,[[0,.004],[.18,.022],[.34,.031],[.39,.02],[.44,.033],
      [.59,.031],[.67,.022],[.7,.028],[.86,.02],[.96,.01],[1,.002]],
      ([x,t,z])=>{
        const [u,y,v]=quill(t)
        return [u+.64*x-.24*z,y+.18*x,v+.87*x+.16*z]
      })
    stem('quill',4,[[...quill(-.04),.004],[...quill(.52),.0035],[...quill(.98),.001]])
    oval('brass',quill(.035),[.019,.02,.019],8,4)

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
          const q=(X-Math.sign(X)*.08)/.031,p=(y-1.359)/.034,iris=hypot(q,p)
          c=mix([255,250,238],[166,115,97],(v-.34)*1.1)
          if(iris<1){
            c=mix([67,29,19],[201,120,48],.21-.76*p+.068*sin(22*atan2(q,p)))
            c=mix(c,ink,(iris-.81)*5.6)
            c=mix(c,[26,14,14],(.696-hypot(q,(p-.075)*.93))*18)
            if(hypot(q+.35,p-.41)<.195||hypot(q-.35,p+.29)<.106)
              return [[255,255,251],[.6,.58,.53],1,0,.16,0]
          }
          return [c,undefined,1,0,.23,0]
        }
        case 'brow':return [mix(ink,[102,49,32],.57+.34*up),undefined,1,0,.61,.12]
        case 'face':{
          c=mix([211,124,93],[243,174,133],(y-1.178)*9)
          c=mix(c,[250,102,89],.56*pad(x-.119,y-1.303,.052,.034))
          if(z>.093){
            const dx=x-.085,dy=y-1.358
            const r=hypot(dx/.051,(dy-.08*dx)/.044)
            c=mix(c,[166,78,52],.59*clamp((1.32-r)*2.6))
            if(dx>.037&&dx<.06&&abs(dy-.017-.37*(dx-.044))<.009*clamp((.06-dx)*75))c=ink
            const t=x/.068,lip=y-1.261-.01*t*t-.018*X
            const gap=.035*max(0,1-t*t)
            c=mix(c,[199,84,61],.6*pad(x,lip+gap,.053,.009))
            c=mix(c,[255,207,154],.57*pad(x,lip+gap+.011,.041,.006))
            c=mix(c,[116,45,29],pad(x-.066,lip,.006,.006))
            if(t<1&&lip<.003&&lip>-gap-.002){
              c=[65,23,22]
              if(lip<-.003&&lip>-.014+.01*t*t&&t<.86)c=mix([255,242,226],[196,131,98],t*t)
              else if(lip<-.023-.021*t*t)c=mix([217,102,91],[152,51,51],t)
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
        case 'hair':{
          const flow=z>.075?X-(X<.09?.88:-.67)*(y-1.46):a-.105*sin(15*y+2*a)
          const strand=sin((z>.075?211:46)*flow+1.3*w)
          const glint=exp(-((y-1.395-.024*cos(a*5)-.008*strand)**2/.001))
          const curl=clamp((-z-.053)*12)*cos(19*(abs(a)+.76*(y-1.3)))
          c=mix([44,18,16],[151,75,40],.42+.25*up+.071*strand+.28*glint+.12*b+.072*curl)
          return [c,undefined,1-.33*clamp((y-1.397-.235*z)*14)-.14*clamp((1.31-y)*15),0,.58,.17]
        }
        case 'hat':case 'brim':case 'band':{
          const h=y-.011-.25*(z+.027),r=hypot(X,(z+.027)*.94)
          if(tag==='band'){
            const edge=abs(h-1.505-.004*cos(3*a+.4))
            c=mix([45,58,36],[115,129,79],.58+.23*up+.26*w-.44*clamp((edge-.022)*105))
          }else if(tag==='brim'){
            c=mix([124,81,46],[202,160,106],.66+.34*up)
            ao=1-.3*clamp((.271-r)*20)
            if(abs(r-.313)<.004&&dash(.32*a))c=[156,100,55]
          }else{
            const dent=exp(-((abs(a)-.82)**2/.092+(h-1.617)**2/.0016))
            c=mix([126,82,48],[187,152,107],.64+.21*up+.13*w-.47*dent)
            ao=1-.32*clamp((1.573-h)*30)
          }
          break
        }
        case 'brass':return brass
        case 'quill':c=[220,158,87];break
        case 'feather':{
          const t=(y-1.547)/.099,d=z-.1+.136*t
          c=abs(d)<.005?[236,178,98]:mix([76,36,23],[194,131,69],.62-.34*t+.23*sin(337*(y-.24*abs(d))))
          break
        }
        case 'shirt':case 'sleeve':case 'roll':case 'collar':case 'pocket':case 'cover':{
          c=mix([66,86,54],[141,154,105],.52+.25*up+.18*w+.068*cos(70*x+34*y))
          const u=abs(x-.098)
          if(tag==='shirt'){
            ao=1-.28*clamp((.819-y)*32)-.3*clamp((y-1.03)*11)-.34*clamp(1-abs(x-.154)*20)
            if(z>0){
              if(y>1.073+.9*x)c=[207,127,79]
              else if(abs(x-.014)<.002)c=[68,77,48]
              if(y<1.034&&hypot(x,(y-.822+.038)%.076-.038)<.009)return brass
              ao-=.24*clamp(1-abs(x-.031)*17)*clamp((y-.929)*14)
              ao-=.18*clamp((.055-u)*80)*clamp((.06-abs(y-.954))*88)
            }
          }else if(tag==='pocket'||tag==='cover'){
            const h=y-3*u*u
            if(tag==='cover'){
              c=mix(c,[157,164,107],.21)
              if(hypot(u,y-.983)<.009)return brass
            }else{
              if(u<.003)c=[75,84,54]
              ao-=.3*clamp((h-.949)*51)
            }
            if(u>.039||abs(h-(tag==='cover'?.966:.907))<.003)c=[62,70,43]
          }else if(tag==='roll'){
            const q=y-.56*(x-.269)
            c=mix(c,[169,169,117],.28)
            ao=1-.3*clamp(1-abs(q-.901)*114)
          }else if(tag==='sleeve')ao=1-.31*clamp((.963-y)*23)
          else c=mix(c,[172,175,123],.18)
          break
        }
        case 'tie':case 'knot':{
          const fold=tag==='knot'?X+.26*y:y>1.065?y-.57*x:x+.41*y
          c=mix([110,35,29],[181,63,44],.51+.25*up+.19*sin(fold*158))
          ao=tag==='knot'?1:1-.34*clamp(1-hypot(X,y-1.08)*16)
          break
        }
        case 'shorts':case 'cuff':case 'loop':case 'cargo':{
          const h=y-.09*(x-.114)+.046*z
          c=mix([125,93,60],[191,157,110],.55+.21*up+.09*sin(68*y+32*x+2*w)+.16*w)
          if(tag==='cargo'){
            const u=abs(.6*(x-.188-.13*(.62-y))-.8*(z-.055))
            if(y>.59+3*u*u)c=[177,141,95]
            if(abs(y-.59-3*u*u)<.006||abs(u-.052)<.004||abs(y-.51)<.004)c=[115,78,45]
            if(hypot(u,y-.612)<.009)return brass
          }else if(tag==='cuff'){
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
        case 'sock':c=mix([145,111,77],[215,186,144],.58+.23*cos(19*atan2(x-.12,z)));ao=1-.41*clamp((.27-y)*32);break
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
        case 'strap':case 'slider':case 'tab':case 'clasp':{
          const back=tag==='tab'||tag==='clasp'
          const u=back?abs(x-.076):z<-.13?abs(x-.091):abs(x-.153+.102*(y-1.035))
          const dy=y-(back?(y>.89?.954:.796):1.035)
          if(tag==='slider'||tag==='clasp'){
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
          c=mix([56,73,40],[149,159,89],.49+.26*up+.24*w+.08*g)
          ao=1-.33*clamp(1-abs(x-.091)*29)
          if(x>.231){
            const spiral=cos(248*hypot(v,d)-atan2(v,d))
            c=mix([48,60,33],[129,138,76],.5+.48*spiral)
          }
          break
        }
      }
      const leather=['boot','welt','belt','buckle','strap','tab','slider'].includes(tag)
      return [c,undefined,ao,0,leather ? .5 : .82,.29]
    }
    const mesh=finish('Institute Trail Scout',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Keep the eyes, eyebrows and smile together on a high resolution UV island.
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
  return {id:'trail_scout',name:'Institute Trail Scout',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
