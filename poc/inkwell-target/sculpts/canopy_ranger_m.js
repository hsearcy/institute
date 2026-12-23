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
    loft('shirt',20,[[.773,.165,.121],[.84,.18,.139],[.98,.181,.139],[1.086,.213,.15],
      [1.149,.209,.135],[1.204,.163,.095],[1.232,.082,.072]],
      ([x,y,z],a)=>[x,y,z+.005*sin(9*a+15*y)*clamp((1.05-y)*6)])
    loft('belt',20,[[.77,.184,.141],[.779,.196,.15],[.831,.194,.15],[.84,.184,.141]])
    box('buckle',[[.769,.041,.009,0,.157],[.776,.05,.014,0,.157],
      [.832,.05,.014,0,.157],[.84,.041,.009,0,.157]])
    oval('skin',[0,1.268,0],[.091,.132,.089],12,4)
    const opening=y=>.047+.24*max(0,y-.944)+.21*max(0,.904-y)
    for(const s of [-1,1]){
      sweep('coat',12,[[.745,.217,.162],[.761,.232,.171],[.852,.21,.162],[.879,.219,.17],
        [.934,.21,.168],[1.07,.246,.18],[1.15,.254,.161],[1.201,.208,.105],[1.228,.118,.072]],
        ([y,r,d],a,i)=>{
          const u=(1+s*round(sin(a)))*.5,x=opening(y)+(r-opening(y))*u
          return [s*x,y+(i<2?.037*(1-u):0),d*(.89-.95*u*u)+.033*round(cos(a))+.005*sin(48*x+11*y)]
        })
      // The upper collar overlaps the point of the lower lapel.
      const panel=(tag,rows)=>sweep(tag,8,rows,([y,lo,hi,d],a)=>{
        const x=(lo+hi+(hi-lo)*s*round(sin(a)))/2
        return [s*x,y,d-2.6*x*x+.016*round(cos(a))]
      })
      panel('lapel',[[.91,.046,.05,.173],[1.033,.06,.148,.212],[1.099,.074,.193,.229],
        [1.134,.084,.141,.208],[1.18,.095,.125,.169]])
      panel('collar',[[1.077,.178,.187,.238],[1.132,.099,.179,.228],[1.191,.081,.159,.188],
        [1.237,.084,.13,.134],[1.25,.077,.118,.034]])
      oval('brass',[s*.14,1.084,.189],[.012,.012,.008],8,3)
      stem('epaulet',8,[[s*.126,1.216,0,.012,.041],[s*.204,1.215,0,.015,.052],
        [s*.263,1.189,0,.015,.052],[s*.285,1.16,0,.01,.042]])
      oval('brass',[s*.183,1.229,.009],[.011,.007,.011],6,3)
      const bag=(tag,rows)=>sweep(tag,10,rows,([y,w,d,h],a)=>{
        const u=w*round(sin(a)),v=h+d*round(cos(a))
        return [s*(.194+.61*v)+.79*u,y+.09*s*u,.113+.79*v-.61*s*u]
      })
      bag('field',[[.66,.044,.029,0],[.675,.064,.042,0],[.763,.066,.044,0],[.805,.054,.034,0]])
      bag('cover',[[.714,.017,.014,.048],[.737,.061,.017,.04],[.792,.064,.022,.026],[.812,.054,.021,.01]])
      oval('brass',[s*.232,.736,.161],[.012,.012,.012],6,3)
    }
    // Fold the neckerchief into a low point under the chin.
    loft('scarf',24,[[1.167,.096,.131],[1.182,.123,.151],[1.205,.134,.159],
      [1.216,.121,.142],[1.235,.137,.165],[1.249,.12,.143],[1.265,.132,.153],[1.282,.096,.114]],
      ([x,y,z],a,i)=>{
        const v=max(0,cos(a))
        return [x,y-(.145-.013*i)*v**(i<2?5:2)+.015*sin(2*a+.35*i+.45),z+.039*v]
      })
    const strap=(tag,rows)=>sweep(tag,8,rows,([x,y,z,tilt,depth,w=.029,span=1],a,i)=>{
      const axis=V.sub((rows[i+1]||rows[i]).slice(0,3),(rows[i-1]||rows[i]).slice(0,3))
      const across=[span,tilt,depth]
      const normal=V.norm(V.cross(across,axis))
      return V.mad(V.mad([x,y,z],across,w*round(sin(a))),normal,.011*round(cos(a)))
    })
    strap('sling',[[.149,.833,-.178,1,0,.033,0],[.219,.86,.013,1,-.1,.033,.05],
      [.161,.897,.132,1,-.58,.029,.65],
      [.1,.947,.176,1,-.46],[.046,.994,.196,1,-.16],[0,1.04,.209,1,0],[-.064,1.1,.223,1,.04],
      [-.134,1.162,.192,.72,.31],[-.176,1.206,.102,.26,.21],[-.17,1.228,0,0,0],[-.131,1.186,-.174,0,0]])
    strap('slider',[[.066,.978,.207,1,-.2,.037],[.019,1.021,.222,1,-.08,.037]])
    joint('cloak',[0,1.222,-.162])
    box('canvas',[[.752,.129,.085,0,-.23],[.77,.168,.106,0,-.227],
      [.811,.183,.11,0,-.225],[.976,.179,.111,0,-.22],[1.09,.17,.103,0,-.217],
      [1.157,.138,.078,0,-.216]],12)
    box('lid',[[.999,.119,.026,0,-.325],[1.009,.143,.034,0,-.321],
      [1.032,.151,.035,0,-.318],[1.118,.152,.042,0,-.304],[1.155,.135,.046,0,-.277]],12)
    box('pouch',[[.785,.106,.028,0,-.334],[.796,.132,.044,0,-.336],
      [.833,.137,.043,0,-.336],[.927,.131,.041,0,-.335],[.943,.112,.036,0,-.331]],12)
    box('flap',[[.87,.114,.014,0,-.377],[.881,.135,.022,0,-.37],
      [.933,.131,.023,0,-.367],[.949,.116,.022,0,-.355]],12)
    for(const s of [-1,1]){
      box('side',[[.8,.025,.051,s*.178,-.214],[.813,.043,.074,s*.178,-.214],
        [.901,.043,.076,s*.178,-.214],[.941,.038,.073,s*.178,-.214],[.968,.03,.058,s*.178,-.214]])
      for(const [h,d] of [[.862,-.389],[1.02,-.355]]){
        const x=s*.076
        box('tab',[[h-.057,.01,.006,x,d+.019],[h-.046,.017,.009,x,d+.012],
          [h-.017,.018,.009,x,d+.006],[h+.018,.018,.009,x,d-.005],
          [h+(h>.95?.116:.08),.019,.009,x,d+.01]],8)
        box('clasp',[[h-.021,.023,.009,x,d-.014],[h+.021,.023,.009,x,d-.014]],8)
      }
      stem('strap',12,[[s*.073,1.188,-.235,.077],[s*.109,1.188,-.235,.078]])
    }
    stem('bedroll',18,[[-.234,1.188,-.235,.065],[-.225,1.188,-.235,.08],[-.13,1.188,-.235,.07],
      [0,1.188,-.235,.074],[.13,1.188,-.235,.07],[.225,1.188,-.235,.08],[.234,1.188,-.235,.065]])

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.221,1.149,0])
      const arm=(tag,rows,count=12)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.169,1.157,0,.063],[.212,1.135,0,.094],[.243,1.104,0,.098],
        [.28,1.044,0,.084],[.297,1.004,0,.088],[.313,.979,0,.077],[.329,.949,0,.08],[.336,.938,0,.072]])
      joint('forearm'+side,[s*.331,.944,0],'arm'+side)
      arm('sleeve',[[.306,.989,0,.063],[.328,.951,0,.071],[.344,.93,0,.081],
        [.354,.91,.002,.075],[.365,.892,.005,.079],[.394,.833,.017,.067],[.418,.791,.027,.059]])
      arm('cuff',[[.391,.841,.015,.063],[.399,.827,.018,.072],[.427,.773,.03,.064],[.431,.765,.031,.054]])
      oval('brass',[s*.429,.801,.083],[.01,.01,.008],6,3)
      arm('skin',[[.414,.792,.026,.042],[.436,.754,.036,.04],[.452,.726,.039,.045,.056],
        [.469,.694,.044,.04,.059],[.478,.675,.046,.029,.052]])
      arm('skin',[[.446,.736,.061,.023],[.435,.71,.084,.023],[.428,.683,.097,.019],
        [.43,.663,.1,.015],[.436,.656,.097,.008]],8)
      for(let j=0;j<4;j++){
        const z=.007+.027*j,y=.596+.007*abs(j-2)+.01*max(0,1-j),x=.518-.006*j
        arm('skin',[[.467,.709,z,.02,.016],[.481-.002*j,.68,z,.021,.016],
          [x-.008,y+.033,z+.006,.018,.014],[x-.003,y+.009,z+.006,.015,.013],
          [x-.012,y,z+.005,.008]],8)
      }
      joint('leg'+side,[s*.098,.696,0])
      loft('pants',14,[[.305,.069,.074,.12*s],[.344,.084,.085,.12*s],[.357,.091,.091,.119*s],
        [.385,.083,.084,.118*s,.006],[.417,.082,.089,.116*s,.011],[.445,.088,.088,.114*s],
        [.565,.104,.105,.109*s],[.64,.103,.116,.102*s],[.678,.103,.124,.098*s],
        [.742,.101,.139,.093*s],[.795,.088,.124,.081*s]],
        ([x,y,z],a)=>{
          const inside=-s*sin(a),t=clamp((y-.64)/.038)
          const depth=inside>.9?2.59:inside>.7?1.37:inside>0?1.02:1
          return [x-s*(inside>.9?.004*t:0),y,z*(1+t*(depth-1))]
        })
      joint('shin'+side,[s*.116,.417,.011],'leg'+side)
      // Rotate the toe out. Keep the tread flat in the bind pose.
      const shoe=(u,y,v)=>[s*(.121+.19*v)+.982*u,y,.982*v-s*.19*u]
      function boot(tag,rows){
        sweep(tag,14,rows,([y,w,d,z=0],a)=>{
          const u=w*(.39*round(sin(a))+.61*sin(a)),v=z+d*(.44*round(cos(a))+.56*cos(a))
          return shoe(u,y+(tag==='sole'?.017*clamp(1-abs(v-.04)*21)*clamp((.035-y)*39):0),v)
        })
      }
      boot('sole',[[0,.078,.146,.046],[.01,.085,.155,.046],[.035,.085,.155,.046],[.042,.081,.15,.046]])
      boot('boot',[[.035,.081,.15,.046],[.064,.082,.149,.046],[.085,.079,.144,.044],[.103,.077,.135,.037],[.12,.074,.107,.016],
        [.147,.069,.082,0],[.192,.065,.07],[.256,.074,.078],[.321,.079,.081]])
      boot('welt',[[.28,.075,.079],[.289,.089,.09],[.332,.09,.091],[.344,.082,.083]])
      boot('tongue',[[.103,.048,.024,.109],[.146,.049,.025,.068],[.254,.046,.022,.072],[.296,.04,.014,.079]])
      const throat=[.135,.096,.084,.087,.09,.093]
      for(let i=0;i<throat.length;i++){
        const y=.11+.032*i
        for(const k of [-1,1]){
          oval('brass',shoe(k*.04,y,throat[i]-.002),[.011,.01,.009],4,2)
          if(i)stem('lace',5,[0,.5,1].map(t=>{
            const v=throat[i-1]*(1-t)+throat[i]*t+.017*sin(PI*t)
            return [...shoe(k*(2*t-1)*.04,y+.032*(t-1)+k*.002,v),.0047]
          }))
        }
      }
    }
    joint('head',[0,1.263,0])
    const portrait=new Set(),eyes=new Set()
    const pad=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2))
    const front=x=>.021+.177*Math.sqrt(max(0,1-(x/.184)**2))
    loft('face',44,[[1.274,.05,.078,0,.064],[1.283,.078,.107,0,.061],
      [1.299,.102,.128,0,.054],[1.326,.135,.148,0,.043],[1.349,.152,.158,0,.036],
      [1.366,.159,.166,0,.03],[1.39,.165,.171,0,.027],[1.417,.171,.173,0,.025],
      [1.438,.179,.175,0,.024],[1.461,.182,.176,0,.022],[1.484,.184,.177,0,.021],
      [1.503,.184,.178,0,.02],[1.523,.185,.179,0,.019],[1.546,.185,.179,0,.018],
      [1.587,.183,.178,0,.014],[1.633,.175,.169,0,.012],[1.686,.146,.143],[1.715,.09,.105]],
      ([x,y,z])=>{
        const dx=abs(x)-.078
        const relief=.013*pad(dx-.027,y-1.437,.05,.034)-.012*pad(dx,y-1.484,.047,.027)
          +.011*pad(dx,y-1.524,.068,.022)+.016*pad(x,y-1.45,.024,.054)
          +.009*pad(x,y-1.359,.057,.014)-.006*pad(dx+.015,y-1.369,.013,.014)
          +.012*pad(x,y-1.315,.07,.023)
        const p=[x,y,z+clamp(z*9)*relief]
        if(z>.074)portrait.add(p)
        return p
      })
    loft('nose',16,[[1.39,.013,.012,0,.214],[1.396,.032,.024,0,.217],
      [1.405,.037,.029,0,.218],[1.416,.032,.031,0,.219],[1.43,.023,.027,0,.217],
      [1.462,.019,.022,0,.202],[1.515,.013,.01,0,.191]])
    for(const s of [-1,1]){
      sweep('eye',24,[[.76,-.027],[1.04,-.012],[1,.001],[.9,.004],[.61,.008],[.25,.01]],
        ([r,d],a,i)=>{
          const u=-r*sin(a),v=r*cos(a),x=s*.078+.041*u
          const p=[x,1.484+.004*s*u+(v>0?.021:.015)*v*(1-.42*u*u),front(x)+d]
          if(i>=2)eyes.add(p)
          return p
        })
      stem('brow',8,[[.023,1.518,.003],[.032,1.522,.011],[.061,1.529,.013],
        [.094,1.533,.012],[.114,1.535,.008],[.14,1.521,.002]]
        .map(([x,y,r])=>[s*x,y+.002*s,front(x)+.009,r,r*.7]))
      oval('ear',[s*.185,1.445,.029],[.036,.055,.037],12,6,([x,y,z])=>
        [x+s*.2*(y-1.452)-s*.016*pad(z-.032,y-1.451,.021,.031)*clamp((s*x-.185)*40),
          y,z-.012*pad(x-s*.198,y-1.45,.017,.03)*clamp(z*22)])
      stem('moustache',8,[[s*.002,1.385,.199,.006],[s*.017,1.382,.201,.009],
        [s*.043,1.38,.194,.011],[s*.061,1.376,.182,.008],[s*.076,1.36,.17,.002]])
    }
    // Use a low nape and lift the hairline at the off centre part.
    loft('hair',32,[[1.325,.121,.129],[1.402,.178,.185],[1.49,.202,.202],[1.582,.211,.214],
      [1.65,.206,.214],[1.706,.169,.18],[1.746,.113,.132],[1.763,.048,.071]],
      ([x,y,z],a,i)=>{
        const v=max(0,cos(a)),wave=.008*cos(9*a-16*y)
        return [x+wave*sin(a)+.023*(i/7)**2,y+v**1.36*[.304,.248,.189,.124,.081,.037,.007,0][i],
          z-.026+wave*cos(a)+.026*v*v]
      })
    for(const s of [-1,1]){
      for(let i=0;i<5;i++){
        const a=1.74+i*.314,tip=1.324+.019*sin(i*4+s)+.04*(1-i/4)
        const lock=(t,y,r,w)=>[s*r*sin(t),y,r*cos(t)-.028,w]
        stem('hair',8,[lock(a-.23,1.645,.162,.042),lock(a-.09,1.558,.185,.06),
          lock(a,1.482,.183,.055),lock(a+.04,tip+.06,.172,.046),lock(a+.11,tip+.022,.174,.023),
          lock(a+.18,tip,.201,.002)])
      }
      stem('hair',8,[[s*.147,1.603,.081,.041],[s*.168,1.536,.072,.039],
        [s*.173,1.482,.072,.027],[s*.163,1.426,.082,.004]])
      for(let j=0;j<3;j++){
        const h=1.663-.061*j+.008*s+.015*cos(4*j+s)
        stem('hair',8,[[s*.108,h+.054,.09,.024],[s*.159,h,.063,.05],
          [s*.183,h-.049,.041,.049],[s*.199,h-.074,-.049,.039],
          [s*.221,h-.066,-.103,.017],[s*(.241-.004*j+.009*s),h-.051+.014*j,-.143,.002]])
      }
    }
    // Each lock sweeps away from the part and curls to a fine tip.
    const fringe=rows=>stem('fringe',10,rows.map(([x,y,z,r])=>[-x,y,z,r,.72*r]))
    fringe([[-.041,1.636,.18,.012],[-.012,1.68,.192,.036],[.046,1.689,.192,.057],
      [.12,1.666,.168,.057],[.157,1.608,.147,.046],[.208,1.58,.095,.026],[.255,1.606,.051,.002]])
    fringe([[-.045,1.632,.181,.011],[-.021,1.674,.197,.026],[.013,1.68,.206,.032],
      [.058,1.655,.209,.031],[.092,1.609,.19,.023],[.115,1.541,.16,.002]])
    fringe([[-.038,1.646,.184,.013],[.014,1.668,.21,.024],[.041,1.637,.212,.019],[.032,1.556,.202,.002]])
    fringe([[-.041,1.633,.182,.01],[-.074,1.672,.185,.031],[-.118,1.665,.161,.039],
      [-.157,1.624,.132,.036],[-.174,1.578,.108,.023],[-.155,1.518,.124,.002]])
    fringe([[-.064,1.657,.153,.019],[-.133,1.683,.121,.043],[-.182,1.657,.078,.036],
      [-.205,1.62,.045,.02],[-.235,1.615,.013,.002]])
    fringe([[-.049,1.68,.141,.021],[-.003,1.73,.127,.04],[.083,1.724,.122,.046],
      [.152,1.689,.111,.041],[.231,1.706,.064,.002]])
    fringe([[-.062,1.693,.112,.023],[-.077,1.746,.086,.023],[-.073,1.777,.105,.012],[-.046,1.797,.126,.002]])
    fringe([[-.068,1.71,.101,.023],[-.039,1.753,.073,.025],[.028,1.739,.115,.03],[.138,1.775,.078,.002]])

    const brass=[[226,170,85],[.036,.022,.005],1,.51,.36,.12]
    const stitch=[199,145,87],ink=[49,26,22]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.027),up=n[1]
      const dash=t=>sin(t*335)>.04
      let c,ao=1
      switch(tag){
        case 'eye':{
          const dx=x-.078,dy=y-1.484-.004*dx/.041
          const u=dx/.041,v=dy/(dy>0?.021:.015)/max(.6,1-.42*u*u),r=hypot(u,v)
          if(r>.918-.185*v)return [ink,undefined,1,0,.55,.04]
          const q=(X-Math.sign(X)*.075)/.02,p=(y-1.484)/.019,iris=hypot(q,p)
          c=mix([241,226,199],[158,104,81],(v-.16)*1.15)
          if(iris<1){
            c=mix([67,29,19],[192,125,59],.35-.7*p+.068*sin(22*atan2(q,p)))
            c=mix(c,ink,(iris-.81)*5.6)
            c=mix(c,[26,14,14],(.58-hypot(q,(p-.075)*.93))*18)
            if(hypot(q+.35,p-.41)<.195||hypot(q-.35,p+.29)<.106)
              return [[255,255,251],[.6,.58,.53],1,0,.16,0]
          }
          return [c,undefined,1,0,.23,0]
        }
        case 'brow':case 'moustache':return [mix(ink,[124,79,51],.42+.24*up+.16*sin(520*X+340*y)),undefined,1,0,.61,.14]
        case 'face':{
          c=mix([188,109,76],[227,157,107],(y-1.27)*9)
          c=mix(c,[231,117,83],.46*pad(x-.115,y-1.429,.051,.032))
          const dx=x-.078,dy=y-1.484
          if(z>.072){
            const r=hypot(dx/.046,(dy-.09*dx)/.022)
            c=mix(c,[162,84,50],.56*clamp((1.48-r)*2.4))
            c=mix(c,[144,69,43],.3*pad(dx,dy-.023,.049,.015)+.42*pad(x-.021,y-1.448,.008,.042))
            const crease=min(abs(dy+.026-4*dx*dx),abs(dy+.034-5*dx*dx))
            if(crease<.0017&&dx>0&&dx<.052)c=mix(c,[148,74,39],.55)
            if(abs(y-1.568-1.1*x*x)<.0015||abs(y-1.589-.8*x*x)<.0016)c=mix(c,[171,87,53],.6*clamp(1-x*10))
            const lip=y-1.355-3.25*x*x-.03*X
            c=mix(c,[163,61,39],.65*pad(x,lip,.049,.007))
            c=mix(c,[255,203,148],.6*pad(x,lip+.009,.04,.006))
            if(x<.061&&abs(lip)<.003||hypot(x-.059,lip)<.004)c=[84,33,24]
            ao-=.23*pad(x,y-1.394,.037,.012)
          }
          const beard=1.321+4.2*x*x+.08*clamp((.118-z)*15)+.048*pad(x,y-1.372,.07,.047)
            +.036*pad(x,y-1.325,.024,.014)-.049*pad(x,y-1.36,.052,.026)
          const grain=sin(128*abs(a)-273*y+5*b)+.6*sin(79*abs(a)-154*y+4*g)
          const stubble=clamp((beard-y+.005*grain)*45)
          c=mix(c,mix([54,33,24],[163,115,81],.45+.2*up+.11*grain+.2*b),stubble)
          ao-=.31*clamp((y-1.528)*10)+.14*clamp((x-.134)*19)
          return [c,undefined,ao,0,.66,.14]
        }
        case 'ear':return [mix([214,132,89],[139,62,39],.73*pad(x-.194,y-1.45,.017,.029)+.77*pad(z-.03,y-1.45,.021,.032)),undefined,1,0,.66,.12]
        case 'nose':{
          c=mix([225,153,102],[222,123,85],.66*pad(x,y-1.403,.042,.017))
          c=mix(c,[115,52,36],.95*pad(x-.021,y-1.401,.007,.005))
          return [c,undefined,1-.14*clamp((x-.008)*52),0,.61,.12]
        }
        case 'skin':return [[224,148,99],undefined,1-.36*clamp((y-1.18)*10)-.29*clamp(1-abs(y-.78)*23),0,.65,.12]
        case 'hair':case 'fringe':{
          const flow=tag==='hair'?a+.13*sin(15*y+3*a):5*hypot(X-.04,y-1.502)-.6*X
          const strand=sin(43*flow+1.3*w)+.63*sin(98*flow+b)+.35*sin(153*flow+g)
          const glint=pad(0,y-1.604-.076*cos(2*a)-.006*strand,1,.028)
          c=mix([38,23,20],[140,95,63],.36+.22*up+.061*strand+.24*glint+.15*b+.1*w)
          return [c,undefined,1-.28*clamp((1.46-y)*7),0,.58,.16]
        }
        case 'scarf':{
          const fold=y-.72*x+.016*sin(32*X+47*y)
          c=mix([16,43,29],[104,132,65],.49+.26*up+.12*sin(fold*109)+.2*w)
          ao=1-.24*clamp((y-1.185)*11)
          break
        }
        case 'shirt':
          c=mix([164,131,89],[245,223,181],.83+.15*w)
          if(z<0)c=[115,68,39]
          else if(abs(x-.017)<.003)c=[166,124,82]
          else if(hypot(x,y-.904)<.009||hypot(x,y-.983)<.009)return brass
          ao=1-.32*clamp((x-opening(y)+.024)*38)-.3*clamp((y-1.014)*9)
          break
        case 'coat':case 'lapel':case 'collar':case 'sleeve':case 'epaulet':case 'cuff':{
          const edge=tag==='coat'?min(x-opening(y),y-.793+.21*x):
            tag==='lapel'?min(x-opening(y),.74*(y-.91)-x+.046):
            tag==='collar'?min(.181-x-.26*(y-1.11),y-1.091-.48*(.18-x)):
            tag==='cuff'?abs(y-.801-.51*(x-.412))-.017:tag==='epaulet'?.049-abs(z):abs(z+.025)
          const worn=clamp(1-abs(edge)*57)
          c=mix([76,39,26],[183,118,71],.5+.21*up+.23*w+.14*b+.12*worn+.08*sin(69*x+33*y+4*w))
          if(tag==='lapel'||tag==='collar')c=mix(c,[147,91,58],.27)
          if(tag==='cuff')c=mix(c,ink,.36)
          if(abs(edge)<.005)c=[77,40,28]
          else if(abs(edge-.01)<.0025&&dash(x+y+z))c=stitch
          if(tag==='coat')ao=1-.36*clamp((y-.94)*7)-.32*clamp(1-abs(y-.8)*22)
          if(tag==='sleeve')ao=1-.3*clamp((y-1.11)*10)-.28*clamp(1-abs(y-.844)*41)
          break
        }
        case 'field':case 'cover':{
          const u=.79*(x-.194)-.61*(z-.113)
          c=tag==='cover'?[154,91,46]:[101,56,32]
          if(abs(y-.726-6*u*u)<.0035&&dash(u)||abs(abs(u)-.053)<.003&&dash(y))c=stitch
          if(tag==='field')ao=1-.43*clamp((y-.69)*24)
          break
        }
        case 'pants':{
          c=mix([42,45,34],[110,112,76],.46+.2*up+.22*w+.097*sin(93*y+37*x+2*b))
          ao=1-.35*clamp((y-.64)*9)-.33*clamp((.39-y)*20)-.2*clamp((.062-x)*18)
          if(abs(z+.013)<.004)c=[54,51,36]
          break
        }
        case 'brass':return brass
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
          ao=1-.33*clamp(1-abs(y-.286)*36)-.25*clamp((.068-y)*39)
          break
        }
        case 'lace':c=[189,137,81];break
        case 'buckle':
          if(x>.036||abs(y-.805)>.022||X<.006&&abs(y-.805)<.005)return brass
          c=[85,37,24];break
        case 'belt':c=abs(y-.805)>.022?[60,32,20]:[103,57,33];break
        case 'sling':case 'slider':{
          const u=.71*(X+y-1.041),v=.71*(y-X-.957)
          if(tag==='slider'&&(abs(u)>.026||abs(v)>.022||abs(u)<.004&&v<0))return brass
          c=mix([51,26,19],[121,71,40],.39+.29*up+.23*w)
          if(abs(abs(u)-.021)<.003&&dash(v))c=stitch
          break
        }
        case 'strap':case 'tab':case 'clasp':{
          const u=abs(x-(tag==='strap'?.091:.076))
          const dy=y-(y>.95?1.02:.862)
          if(tag==='clasp'){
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
          const edge=tag==='side'?min(.066-abs(z+.214),y-.807,abs(y-.902)):
            min(tag==='canvas'?.096-abs(z+.226):(tag==='lid'?.135:.12)-x,
              y-({lid:1.003,flap:.873,pouch:.79,canvas:.759}[tag]))
          c=mix([112,68,41],[199,149,90],.54+.18*up+.22*w+.1*b+(lid?.16:0))
          if(abs(edge)<.0035)c=[106,61,35]
          if(abs(edge-.009)<.002&&dash(y+X+z))c=[198,141,83]
          ao=1-.24*clamp((y-1.072)*15)-.21*clamp(1-abs(x-.076)*33)*clamp((-z-.309)*45)
          if(tag==='canvas'||tag==='pouch')ao-=.27*clamp((y-(tag==='canvas'?.974:.84))*25)*clamp((-z-.28)*40)
          if(tag==='side'){
            const u=abs(z+.214)
            if(hypot(y-.924,u)<.01||u<.019&&abs(y-.873)<.016&&(u>.011||abs(y-.873)>.009))return brass
            if(u<.015&&y<.904&&y>.837)c=[102,52,31]
            ao-=.21*pad(u,y-.895,.06,.008)
          }
          break
        }
        case 'bedroll':{
          const v=y-1.188,d=z+.235
          c=mix([56,73,40],[149,159,89],.49+.26*up+.24*w+.08*g)
          ao=1-.33*clamp(1-abs(x-.091)*29)
          if(x>.231){
            const spiral=cos(248*hypot(v,d)-atan2(v,d))
            c=mix([48,60,33],[129,138,76],.5+.48*spiral)
          }
          break
        }
      }
      const leather=['boot','welt','belt','buckle','strap','tab','slider','sling','coat','sleeve','cuff','lapel','collar','epaulet','field','cover'].includes(tag)
      return [c,undefined,ao,0,leather ? .5 : .82,.29]
    }
    const mesh=finish('Canopy Ranger',options,paint)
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
      head:[-.046,.011]
    }
    function influence(name,[x,y]){
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      if(kind==='cloak')return 1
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
  return {id:'canopy_ranger_m',name:'Canopy Ranger',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
