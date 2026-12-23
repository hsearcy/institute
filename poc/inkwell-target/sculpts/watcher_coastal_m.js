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
    const box=(tag,rows,count=12)=>sweep(tag,count,rows,([y,w,d,x,z],a)=>[x+w*round(sin(a)),y,z+d*round(cos(a))])
    loft('skin',12,[[1.073,.076,.074],[1.177,.079,.078],[1.232,.091,.087]])
    loft('shirt',16,[[.946,.144,.137],[1.061,.157,.139],[1.131,.093,.096],[1.146,.079,.082]],
      ([x,y,z],a)=>[x,y-.043*max(0,cos(a))**4,z+.014])
    // Turn the two sides of the zipper inwards at the open throat.
    const gap=y=>.006+.66*max(0,y-.961)
    sweep('coat',30,[[.7,.185,.137],[.739,.203,.156],[.773,.193,.153],
      [.824,.207,.16],[.895,.212,.166],[.961,.221,.174],[1.024,.229,.168],
      [1.083,.22,.146],[1.13,.168,.111]],([y,w,d],_,i,j)=>{
      const start=Math.asin(gap(y)/w)
      if(!j||j===29)return [(j?-1:1)*gap(y),y,.067]
      const a=start+(2*PI-2*start)*(j-1)/27
      return [w*sin(a),y,d*cos(a)+.005*sin(9*a+14*y)*sin(a)**2]
    })
    loft('belt',20,[[.676,.187,.146],[.684,.2,.157],[.737,.202,.158],[.745,.191,.142]])
    box('buckle',[[.675,.033,.01,0,.16],[.683,.045,.014,0,.16],
      [.737,.045,.014,0,.16],[.744,.033,.01,0,.16]])
    stem('zip',6,[[0,.735,.152,.009],[0,.815,.161,.01],[0,.961,.174,.01]])
    box('brass',[[.921,.01,.006,0,.188],[.954,.013,.008,0,.187],[.969,.009,.006,0,.181]],8)
    box('pack',[[.701,.13,.054,0,-.21],[.731,.176,.083,0,-.21],[.952,.178,.083,0,-.204],
      [1.043,.164,.069,0,-.19]],16)
    box('flap',[[.865,.133,.021,0,-.283],[.89,.175,.023,0,-.282],
      [.961,.182,.032,0,-.268],[1.049,.164,.059,0,-.217]],16)
    stem('tarp',14,[[-.222,.771,-.308,.047],[-.212,.771,-.308,.063],
      [-.128,.771,-.308,.058],[0,.771,-.308,.065],[.128,.771,-.308,.058],
      [.212,.771,-.308,.063],[.222,.771,-.308,.047]])
    loft('hood',18,[[.952,.052,.034,0,-.31],[.997,.144,.058,0,-.285],
      [1.065,.201,.09,0,-.245],[1.137,.206,.085,0,-.132],[1.199,.174,.053,0,-.108]],
      ([x,y,z],a)=>[x,y+.032*sin(a)**2,z+.004*sin(5*a+17*y)])
    for(const s of [-1,1]){
      const path=(tag,rows,count=8)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      path('leather',[[.087,.771,-.308,.069],[.12,.771,-.308,.069]],10)
      path('leather',[[.102,.811,-.31,.019,.011],[.093,.898,-.309,.021,.013],
        [.1,.975,-.297,.023,.012],[.119,1.03,-.238,.024,.013]])
      oval('brass',[s*.093,.899,-.323],[.012,.012,.006],6,3)
      loft('pocket',10,[[.754,.042,.011],[.769,.059,.022],[.85,.056,.022],[.86,.047,.014]],
        ([x,y,z])=>[x+s*.132,y+.21*x*s,.122+z-.65*s*x-4*x*x])
      path('strap',[[.154,.733,.092,.016,.01],[.135,.814,.143,.018,.012],
        [.114,.911,.151,.02,.012],[.127,.953,.148,.028,.014],[.152,1.035,.129,.028,.014],
        [.176,1.096,.079,.029,.015],[.178,1.121,0,.03,.016],[.161,1.098,-.127,.03,.016],
        [.137,1.025,-.196,.026,.014]])
      loft('tab',8,[[.879,.013,.009],[.89,.025,.012],[.94,.028,.013],[.947,.023,.01]],
        ([x,y,z])=>[x+s*(.115+.18*(y-.912)),y,.164+z-.41*x*s])
      path('hood',[[.034,.998,.154,.017],[.095,1.058,.145,.042],[.162,1.091,.093,.061],
        [.185,1.133,.011,.061],[.179,1.157,-.081,.068],[.136,1.153,-.141,.063]],8)
      const trim=[[.041,1.024,.156,.014],[.08,1.079,.145,.029],[.128,1.124,.114,.039],
        [.157,1.159,.059,.045],[.163,1.179,-.011,.048],[.152,1.197,-.081,.049],
        [.104,1.205,-.135,.047],[0,1.206,-.158,.042]]
      path('fleece',trim)
      for(let i=1;i<trim.length;i++){
        const [x,y,z,r]=mix(trim[i-1],trim[i],.54)
        oval('fleece',[s*x,y+.006,z+.005],[r*1.32,r*1.25,r*1.29],6,3)
      }
      path('edge',[[.015,.741,.155,.007],[.015,.838,.16,.009],[.015,.961,.174,.009],
        [.055,1.018,.168,.014],[.103,1.058,.169,.018],[.164,1.09,.134,.022]])
      for(const [x,y,z] of [[.071,1.001,.163],[.136,1.077,.171]])
        oval('snap',[s*x,y,z],[.011,.011,.008],7,3)
    }
    // The spyglass case swings from its belt loop.
    joint('cloak',[.192,.732,.043])
    stem('leather',8,[[.174,.743,.04,.021],[.215,.711,.055,.023],[.226,.663,.063,.021]])
    const tube=(tag,rows)=>loft(tag,12,rows,([x,y,z])=>[x+.232+.14*(.67-y),y,z+.068+.24*(.67-y)])
    tube('case',[[.48,.041],[.49,.051],[.647,.05],[.657,.056],[.698,.056],[.707,.046]])
    for(const y of [.49,.633,.686])tube('brass',[[y,.057],[y+.012,.057]])

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.193,1.04,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      joint('forearm'+side,[s*.301,.856,0],'arm'+side)
      arm('sleeve',[[.144,1.06,0,.071],[.182,1.039,0,.096],[.226,.986,0,.091],
        [.264,.915,0,.084],[.285,.889,0,.089],[.301,.855,.002,.076],[.316,.827,.006,.081],
        [.345,.776,.013,.073],[.365,.741,.02,.068],[.372,.729,.022,.054]],10)
      arm('roll',[[.356,.758,.019,.06],[.362,.747,.021,.068],[.384,.709,.027,.056],[.386,.704,.028,.044]])
      arm('skin',[[.355,.756,.018,.039],[.379,.715,.021,.037],[.393,.684,.03,.041,.048],
        [.409,.658,.038,.041,.054],[.421,.629,.039,.034,.055],[.432,.609,.039,.024,.046]],10)
      arm('skin',[[.401,.679,.044,.018],[.389,.655,.063,.024],[.381,.632,.077,.019],
        [.378,.61,.086,.016],[.38,.602,.086,.012],[.383,.599,.085,.006]],8)
      for(let j=0;j<4;j++){
        const z=.004+.023*j,y=.54+.005*abs(j-2)+.009*max(0,1-j),x=.465-.004*j
        arm('skin',[[.412,.651,z,.016,.009],[.426,.625,z,.02,.013],
          [.443,.593,z,.018,.013],[x-.004,y+.024,z,.016,.012],
          [x,y+.008,z,.013,.011],[x-.003,y,z,.006,.006]],6)
      }
      joint('leg'+side,[s*.095,.632,0])
      joint('shin'+side,[s*.12,.39,.008],'leg'+side)
      loft('pants',12,[[.259,.08,.082,.131*s],[.305,.096,.096,.129*s],
        [.331,.083,.084,.124*s],[.349,.091,.092,.123*s],[.381,.098,.102,.122*s,.009],[.415,.094,.099,.117*s,.008],
        [.49,.091,.104,.114*s],[.553,.097,.111,.104*s],[.612,.101,.126,.096*s],
        [.678,.099,.133,.091*s],[.702,.09,.125,.086*s]],
        ([x,y,z],a)=>{
          const inside=-s*sin(a),t=clamp((y-.553)*16),center=clamp((inside-.68)*4.5)
          const fold=clamp(1-abs(y-.341)*10)
          return [x-s*center*t*.007,y+.011*sin(2*a+62*y)*fold,
            z*(1+t*(.064*inside+.139*inside**2+1.43*center))]
        })
      loft('cuff',12,[[.207,.081,.084,.13*s],[.217,.096,.098,.13*s],
        [.275,.098,.099,.129*s],[.291,.086,.09,.128*s]],
        ([x,y,z],a)=>[x,y+.008*s*sin(a)-.005*cos(a),z])
      function boot(tag,rows){
        sweep(tag,14,rows,([y,w,d,z=0],a)=>{
          const u=w*(.74*round(sin(a))+.26*sin(a)),v=z+d*(.75*round(cos(a))+.25*cos(a))
          const arch=tag==='sole'&&y<.02&&abs(v)<.045 ? .016 : 0
          return [s*(.137+.41*v)+.912*u,y+arch,.912*v-s*.41*u]
        })
      }
      boot('sole',[[0,.078,.142,.047],[.009,.087,.151,.047],[.03,.087,.151,.047],[.036,.084,.148,.047]])
      boot('boot',[[.03,.083,.148,.047],[.039,.086,.149,.047],[.071,.083,.146,.047],[.099,.079,.134,.037],[.116,.075,.11,.019],
        [.137,.07,.083,.004],[.153,.076,.084],[.17,.068,.073],[.234,.073,.077]])
    }
    joint('head',[0,1.162,0])
    const portrait=new Set(),eyes=new Set()
    const pad=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2))
    const front=x=>.017+.19*Math.sqrt(max(0,1-(x/.195)**2))
    loft('face',36,[[1.175,.036,.061,0,.079],[1.182,.069,.09,0,.072],[1.2,.098,.119,0,.058],
      [1.23,.135,.146,0,.045],[1.254,.157,.16,0,.038],[1.281,.174,.172,0,.03],
      [1.308,.185,.182,0,.024],[1.332,.19,.186,0,.02],[1.35,.192,.188,0,.018],
      [1.369,.194,.189,0,.017],[1.39,.195,.19,0,.017],[1.411,.195,.19,0,.017],
      [1.433,.196,.191,0,.016],[1.46,.197,.19,0,.015],[1.512,.187,.181,0,.012],[1.576,.131,.15]],
      ([x,y,z])=>{
        const dx=abs(x)-.084
        const relief=.014*pad(dx-.024,y-1.305,.056,.036)-.012*pad(dx,y-1.367,.042,.034)
          +.007*pad(dx,y-1.434,.056,.022)+.009*pad(x,y-1.337,.021,.042)
          +.009*pad(x,y-1.254,.064,.019)-.005*pad(dx+.012,y-1.27,.018,.014)
        const p=[x,y,z+clamp(z*9)*relief]
        if(z>.076)portrait.add(p)
        return p
      })
    loft('nose',16,[[1.285,.008,.009,0,.205],[1.29,.021,.016,0,.209],[1.3,.03,.026,0,.211],
      [1.312,.028,.027,0,.212],[1.324,.025,.022,0,.21],[1.34,.014,.012,0,.205],[1.359,.01,.009,0,.2]])
    oval('hair',[0,1.394,-.056],[.213,.205,.182],20,6,
      ([x,y,z])=>{
        const nape=clamp((1.344-y)*10)*clamp(-z*12)
        return [x*(1+.15*nape),y,z+.052*nape]
      })
    for(const s of [-1,1]){
      const lid=a=>[-.044*sin(a),(cos(a)>0?.027:.021)*cos(a)*(1-.23*sin(a)**2)-s*.003*sin(a)]
      sweep('eye',20,[[.82,-.03],[1.04,-.01],[1,.001],[.83,.005],[.55,.009],[.26,.011]],
        ([r,d],a)=>{
          const [u,v]=lid(a),x=s*.084+r*u
          const p=[x,1.367+r*v,front(x)+d]
          eyes.add(p)
          return p
        })
      stem('lash',5,Array.from({length:15},(_,i)=>{
        const a=-s*(i-7)*.251,[u,v]=lid(a),x=s*.084+u
        return [x,1.367+v,front(x)+.001,.001+.0058*max(0,cos(a+.22*s))**.55]
      }))
      stem('brow',8,[[.039,1.417,.003],[.046,1.424,.011],[.063,1.432,.013],
        [.091,1.436,.012],[.117,1.433,.009],[.148,1.417,.002]].map(([x,y,r])=>[s*x,y,front(x)+.006,r,.75*r]))
      oval('ear',[s*.188,1.33,.036],[.043,.058,.049],12,6,([x,y,z])=>{
        const bowl=pad(y-1.335,z-.03,.027,.024)
        return [x+s*(.26*(y-1.335)-.032*bowl),y,z-.013*pad(x-s*.204,y-1.335,.019,.032)]
      })
      for(let i=0;i<5;i++){
        const a=1.72+i*.315,tip=i?1.218+.019*cos(7*a)+.009*s*sin(i):1.252
        const lock=(angle,y,r,w)=>[s*r*sin(angle)*(1-.11*clamp((1.385-y)*8)),y,r*cos(angle)-.045,w]
        stem('hair',6,[lock(a,1.447,.149,.054),lock(a+.05,1.37,.17,.063),
          lock(a+.02,1.315,.167,.053),lock(a-.048,tip+.043,.163,.045),
          lock(a-.122,tip+.012,.185,.025),lock(a-.26,tip+.018,.222,.002)])
      }
      stem('hair',8,[[s*.157,1.469,.014,.052],[s*.18,1.412,.017,.049],
        [s*.195,1.38,.006,.033],[s*.221,1.36,.001,.016],[s*.249,1.368,-.014,.003]])
      stem('hair',9,[[s*.155,1.496,.08,.065],[s*.164,1.425,.079,.055],
        [s*.173,1.389,.089,.036],[s*.173,1.353,.093,.019],[s*.169,1.317,.104,.003]])
      stem('hair',9,[[s*.128,1.493,.116,.05],[s*.15,1.458,.115,.05],
        [s*.18,1.417,.114,.039],[s*.206,1.397,.091,.025],[s*.241,1.395,.081,.014],[s*.273,1.419,.064,.002]])
    }
    // A swept crown, with shorter locks turning out over the goggle band.
    loft('hair',24,[[1.439,.203,.202,0,-.01],[1.5,.228,.229,0,-.013],
      [1.571,.215,.221,0,-.022],[1.628,.179,.185,0,-.028],
      [1.674,.122,.133,0,-.035],[1.692,.064,.074,0,-.04]],
      ([x,y,z],a)=>[x,y+.018*sin(4*a)+.013*sin(a),z+.007*cos(7*a)])
    for(let i=0;i<12;i++){
      const a=i*PI/6+.15,tip=1.515+.029*cos(5*a)+.05*cos(a)+(i===1?.05:0)
      const lock=(angle,y,r,w)=>[r*sin(angle),y,r*cos(angle)-.027,w]
      stem('hair',6,[lock(a-.67,1.644,.093,.055),lock(a-.38,1.616,.156,.069),
        lock(a-.11,1.574,.202,.058),lock(a+.085,tip+.041,.228,.04),
        lock(a+.255,tip+.006,.254,.019),lock(a+.48,tip+.011,.28,.0015)])
    }
    for(const [x,y,z,d] of [[-.105,1.746,.069,.024],[-.069,1.706,.128,.114],
      [.038,1.751,.109,.101],[.109,1.694,.043,.132],[-.093,1.657,-.026,-.139]]){
      stem('hair',6,[[x-.065,1.576,z-.028,.05],[x-.041,1.621,z,.062],
        [x,y-.061,z+.012,.043],[x+.77*d,y-.041,z,.019],[x+d,y,z-.008,.001]])
    }
    const bang=rows=>stem('fringe',8,rows.map(([x,y,r])=>[x,y,.215-2.17*x*x,r,.77*r]))
    bang([[.026,1.569,.041],[.045,1.506,.044],[.027,1.456,.031],[-.003,1.419,.014],[-.034,1.395,.002]])
    bang([[-.019,1.554,.043],[-.053,1.503,.041],[-.095,1.474,.031],[-.143,1.445,.016],[-.166,1.413,.002]])
    bang([[.073,1.545,.047],[.103,1.494,.043],[.142,1.466,.032],[.182,1.431,.016],[.198,1.401,.002]])
    bang([[.059,1.525,.034],[.069,1.477,.028],[.06,1.45,.016],[.038,1.424,.002]])
    const bandY=z=>1.491+.28*z
    loft('band',32,[[-.034,.226,.237],[-.029,.249,.262],[.029,.249,.262],[.034,.225,.239]],
      ([x,y,z])=>[x,y+bandY(z-.013),z-.013])
    const lenses=new Set()
    for(const s of [-1,1]){
      // Tilt both eyecups up and out to follow the curve of the forehead.
      const lens=([u,v,d])=>[s*.091+.93*u+s*.367*d,1.552+v+.18*d,.241-s*.367*u+.93*d-.18*v]
      const cup=(tag,rows)=>sweep(tag,20,rows,([r,d],a)=>{
        const p=lens([.082*r*cos(a),.063*r*sin(a),d])
        if(tag==='glass')lenses.add(p)
        return p
      })
      cup('pad',[[.84,-.059],[1.1,-.041],[1.13,-.019],[1.02,-.007]])
      cup('rim',[[1,-.012],[1.025,.005],[.986,.024],[.914,.03],[.814,.029],[.785,.023]])
      cup('glass',[[.81,.023],[.75,.031],[.49,.041],[.19,.046]])
      for(const v of [-.019,.019])oval('rivet',lens([s*.07,v,.029]),[.005,.005,.005],6,3)
      const side=(a,h,d)=>[s*(.249+d)*sin(a),bandY(.262*cos(a)-.013)+h,(.262+d)*cos(a)-.013]
      for(const h of [-1,1]){
        stem('brass',5,[side(1.014,.026*h,.008),side(1.26,.026*h,.008)].map(p=>[...p,.006]))
        const a=1.137+.121*h
        stem('brass',5,[side(a,-.026,.008),side(a,.026,.008)].map(p=>[...p,.006]))
      }
      stem('leather',8,[[s*.153,1.546,.211,.023],[s*.189,1.537,.176,.022],
        [s*.219,1.525,.128,.019]])
    }
    stem('leather',8,[[-.037,1.553,.253,.016],[0,1.563,.266,.017],[.037,1.553,.253,.016]])
    stem('brass',6,[[-.029,1.557,.267,.007],[0,1.568,.279,.007],[.029,1.557,.267,.007]])

    const brass=[[184,128,62],[.018,.009,.003],1,.58,.32,.14]
    const stitch=[149,92,53],ink=[58,28,24]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.027),up=n[1]
      const dash=t=>sin(t*335)>.04
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([208,121,89],[241,171,128],(y-1.171)*7)
          c=mix(c,[236,111,94],.58*pad(x-.117,y-1.304,.058,.04))
          if(z>.093){
            const r=hypot((x-.084)/.046,(y-1.367)/.039)
            c=mix(c,[171,88,59],.55*clamp((1.46-r)*2))
            c=mix(c,[255,211,162],.58*pad(x,y-1.337,.015,.027))
            const smile=y-1.254-1.74*x*x
            c=mix(c,[255,201,149],.63*pad(x,smile+.011,.046,.006))
            c=mix(c,[131,54,36],clamp((.0035-abs(smile))*510)*clamp((.071-x)*240))
            c=mix(c,[129,50,35],pad(x-.067,smile,.006,.006))
            ao-=.21*pad(x,y-1.289,.031,.014)
          }
          ao-=.31*clamp((y-1.423)*12)+.12*clamp((x-.14)*18)
          return [c,undefined,ao,0,.69,.12]
        }
        case 'eye':{
          const u=(X-Math.sign(X)*.082)/.026,v=(y-1.368)/.028,r=hypot(u,v)
          c=mix([240,230,213],[170,125,104],(v-.24)*.86)
          if(r<1){
            c=mix([69,37,24],[197,122,51],.43-.62*v+.055*sin(23*atan2(u,v)))
            c=mix(c,ink,(r-.82)*5.6)
            c=mix(c,[27,15,14],(.538-hypot(u,(v-.063)*.94))*18)
            if(hypot(u+.31,v-.39)<.18||hypot(u-.41,v+.32)<.121)
              return [[255,255,250],[.58,.56,.52],1,0,.18,0]
          }
          return [c,undefined,1,0,.23,0]
        }
        case 'lash':return [[47,22,16],undefined,1,0,.63,.06]
        case 'brow':return [[78,39,25],undefined,1,0,.67,.15]
        case 'ear':return [mix([241,152,109],[172,66,42],.49*pad(x-.204,y-1.335,.019,.032)
          +.61*pad(z-.034,y-1.335,.023,.029)),undefined,1,0,.67,.12]
        case 'nose':{
          c=mix([238,149,110],[221,121,87],.51*pad(x,y-1.301,.04,.015))
          c=mix(c,[126,55,36],pad(x-.015,y-1.296,.006,.004))
          return [c,undefined,1,0,.61,.12]
        }
        case 'skin':return [[226,146,105],undefined,y>1 ? .76 : 1-.28*clamp(1-abs(y-.831)*27),0,.66,.12]
        case 'hair':case 'fringe':{
          const flow=tag==='hair'?41*a+29*y+3*w:276*(y-2.6*(x-.153)**2)
          const shine=pad(y-1.626+.025*cos(4*a),0,.021,1)
          c=mix([43,25,22],[140,91,64],.32+.24*up+.22*shine+.095*sin(flow)+.13*b)
          return [c,undefined,1-.23*clamp((1.36-y)*8),0,.61,.21]
        }
        case 'glass':{
          const u=(x-.091)*.93-(z-.241)*.367,v=y-1.552-.18*((x-.091)*.367+(z-.241)*.93)
          const r=hypot(u/.065,v/.05),stripe=Math.sign(X)*u+.61*v
          c=mix([65,33,18],[216,136,44],.58-11*v+.08*b)
          c=mix(c,[255,225,159],.4*pad(v-.019,u,.016,.061))
          if(abs(stripe+.008)<.008||abs(stripe-.018)<.003)c=mix(c,[255,242,194],.46)
          c=mix(c,[64,34,20],(r-.84)*7)
          if(hypot(Math.sign(X)*u-.026,v-.023)<.009)return [[255,252,219],[.45,.38,.23],1,0,.13,0]
          return [c,[.029,.014,.003],1,.24,.12,.02]
        }
        case 'pad':return [[61,35,25],undefined,1,0,.58,.22]
        case 'rivet':return [[255,208,123],undefined,1,.64,.22,.1]
        case 'snap':if(n[2]<.55)return [ink];return brass
        case 'rim':{
          const d=(x-.091)*.367+(z-.241)*.93+.18*(y-1.552)
          if(d<.002||abs(d-.02)<.003)return [[87,51,27],undefined,1,.39,.43,.16]
          return brass
        }
        case 'brass':return brass
        case 'shirt':return [[52,47,44],undefined,.86,0,.92,.36]
        case 'fleece':{
          const curl=sin(229*y+4*b)*cos(181*X+205*z+3*w)
          c=mix([162,124,84],[255,242,218],.61+.12*up+.31*curl+.39*g)
          return [c,undefined,1,0,.94,.6]
        }
        case 'zip':return sin(542*y)>0?brass:[[70,57,47]]
        case 'coat':case 'edge':case 'sleeve':case 'roll':case 'hood':case 'pocket':case 'tarp':{
          const seam=[45,62,73],worn=[153,166,159]
          c=mix([50,71,89],[117,144,150],.48+.23*up+.24*w+.14*b+.06*sin(65*X+18*y+3*w))
          c=mix(c,worn,clamp(1.4*w+.8*b+.4*g-.43))
          if(tag==='coat'){
            if(z>0){
              const d=x-gap(y)
              if(d<.015||abs(d-.029)<.003)c=seam
              ao-=.23*pad(x-.128,y-.92,.045,.207)+.26*clamp((y-1.022)*11)
            }else ao=.74
          }
          if(tag==='edge')c=mix(c,worn,.32)
          if(tag==='pocket'){
            const u=x-.132,v=y-.823-.21*u,flap=v-5*u*u
            if(flap>0)c=mix(c,worn,.29)
            if(abs(flap)<.005||abs(u)>.049)c=seam
            if(hypot(u,v-.012)<.009)return brass
          }
          if(tag==='hood'){
            const hem=y-.964-.57*x
            if(z<-.26&&abs(hem)<.004)c=seam
            if(z<-.269&&abs(hem-.012)<.003&&dash(X))c=worn
            ao=.9+.09*sin(y*96+12*a)
          }
          if(tag==='sleeve'||tag==='roll'){
            const t=.866*(y-.72)-.5*(x-.38)
            if(abs(t-.323)<.003||abs(t-.038)<.004)c=seam
            ao=1-.25*clamp((.254-x)*17)-.15*pad(t-.17,0,.018,1)
            if(tag==='roll')ao*=.73
          }
          if(tag==='tarp'){
            c=mix([45,76,75],[113,145,133],.51+.4*up+.11*b)
            if(x>.217&&sin(hypot(y-.771,z+.308)*335+atan2(z+.308,y-.771))>.1)ao=.58
          }
          break
        }
        case 'strap':case 'tab':case 'leather':case 'band':case 'case':case 'flap':case 'pack':{
          c=mix([68,34,23],[158,96,56],.55+.18*up+.23*w+.12*b)
          if(tag==='band'){
            c=mix(c,[209,148,86],.39)
            const h=abs(y-bandY(z))
            if(h>.024)c=ink
            else if(h>.018&&dash(a*.22))c=[176,119,72]
          }
          if(tag==='pack')c=mix([80,65,47],[160,124,81],.49+.36*w)
          if(tag==='flap'&&abs(y-.887-1.15*x*x)<.005)c=ink
          if(tag==='tab'){
            const u=abs(x-.115-.18*(y-.912)),v=abs(y-.912)
            if(u>.021||v>.027)c=ink
            else if(abs(u-.76*v)<.004)c=[245,188,118]
          }
          if(tag==='strap'&&z>0&&abs(x-.115-.29*(y-.911))>.02)ao=.67
          return [c,undefined,ao,0,.56,.36]
        }
        case 'pants':case 'cuff':{
          const h=y-.062*(x-.131)+.05*z,side=abs(z)
          c=mix([41,35,34],[97,86,76],.47+.27*up+.21*w+.1*b+.09*sin(71*y+16*x+2*w))
          if(tag==='cuff'){
            c=mix([58,32,24],[140,87,52],.56+.18*up+.16*b)
            if(abs(h-.224)<.005||abs(h-.272)<.004)c=ink
          }else{
            const seam=abs(y-.423+2.1*(x-.118)**2)
            if(side<.005||z>0&&seam<.005)c=[36,29,27]
            if(z>0&&abs(seam-.009)<.003&&dash(x))c=stitch
            ao=1-.35*clamp((y-.56)*10)-.31*clamp((.32-h)*33)-.3*clamp((.06-x)*17)
          }
          break
        }
        case 'sole':c=y>.029?[124,78,48]:[40,33,32];break
        case 'boot':{
          const u=.912*(x-.137)-.41*z,v=.912*z+.41*(x-.137)
          c=mix([64,35,26],[112,68,43],.39+.21*up+1.32*v+.16*sin(88*y+1.5*w))
          const toe=v-.123+4.4*u*u
          if(abs(toe)<.004||abs(y-.144+3*u*u)<.004&&v>.051)c=[63,32,22]
          if(abs(toe-.009)<.0025&&dash(x+z))c=mix(c,stitch,.51)
          ao=1-.37*clamp((y-.173)*29)-.26*clamp((.064-y)*35)
          break
        }
        case 'buckle':
          if(x>.035||abs(y-.71)>.025||X<.003&&abs(y-.713)<.0045)return brass
          c=[91,42,23];break
        case 'belt':
          c=mix([71,31,19],[164,82,37],.54+.28*up+.22*b)
          if(tag==='belt'&&abs(y-.713)>.021)c=[69,34,20]
          break
      }
      const leather=['boot','belt','buckle','sole'].includes(tag)
      return [c,undefined,ao,0,leather ? .56 : .82,.36]
    }
    const mesh=finish('Tide Watcher Eli',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Give the face and corneas more atlas area without changing their geometry.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const [a,b,c]=face.map(i=>mesh.points[i])
      const n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)))
      const scale=eyes.has(a)&&n[2]>.35 ? 5 : lenses.has(a)&&n[2]>.5 ? 2.6 : face.every(i=>portrait.has(mesh.points[i])) ? 2.6 : 1
      normals.push(scale>1?[0,0,1]:n)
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
      pup.pose.cloak={rot:[2.1*sin(phase),0,.9*sin(phase)]}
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
    // Blend along each limb, so a nearby hand cannot influence the case.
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
  return {id:'watcher_coastal_m',name:'Tide Watcher Eli',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
