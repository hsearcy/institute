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
    const pad=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2))
    loft('shirt',16,[[.784,.149,.116],[.854,.149,.115],[.922,.154,.121],
      [1.013,.175,.148],[1.063,.181,.143],[1.124,.168,.104],[1.159,.079,.073]])
    loft('skin',14,[[1.113,.077,.078],[1.216,.07,.072],[1.31,.084,.093]])
    for(const s of [-1,1]){
      // Each vest front wraps around to the back seam.
      const arc=Array.from({length:12},(_,i)=>i/11)
      if(s>0)arc.reverse()
      const seams=[[.759,.19,.146],[.79,.187,.146],[.861,.16,.125],
        [.923,.167,.134],[1.014,.19,.162],[1.07,.197,.154],[1.132,.176,.114]]
      sweep('vest',14,arc,(u,a,i,j)=>{
        const [y,r,d]=seams[j<7?j:13-j],t=.3+2.91*u
        const f=j<7?1:.85
        return [s*r*f*sin(t),y-.022*(1-u)**6*clamp((.81-y)*20),d*f*cos(t)]
      })
      stem('collar',7,[[s*.032,.967,.144,.002],[s*.039,1.022,.146,.023,.012],
        [s*.042,1.085,.132,.026,.011],[s*.061,1.137,.09,.021,.014]])
      stem('strap',6,[[s*.14,1.082,-.159,.021,.012],[s*.132,1.138,-.062,.024,.014],
        [s*.139,1.145,.043,.024,.016],[s*.142,1.087,.109,.022,.014],
        [s*.146,1.012,.107,.021,.014],[s*.149,.921,.066,.019,.013],
        [s*.163,.862,.026,.019,.016],[s*.164,.816,-.132,.021,.016]])
      for(const [y,z] of [[.884,.12],[.954,.134],[1.024,.15]]){
        stem('tab',6,[[s*.049,y,z,.011],[s*.08,y,z-.012,.014],[s*.103,y,z-.024,.009]])
        oval('brass',[s*.086,y,z-.003],[.01,.01,.008],6,3)
      }
    }
    loft('belt',22,[[.769,.187,.151],[.776,.198,.156],[.825,.19,.15],[.832,.174,.138]])
    box('buckle',[[.767,.034,.009,0,.155],[.774,.044,.014,0,.155],
      [.827,.044,.014,0,.155],[.834,.034,.009,0,.155]])
    // A drawstring chalk bag and a telescoping field glass hang from belt loops.
    for(const s of [-1,1])stem('strap',7,[[s*.138,.821,.102,.022,.014],
      [s*.151,.79,.118,.024,.017],[s*.166,.733,.144,.022,.014]])
    loft('pouch',14,[[.615,.03,.026],[.628,.06,.044],[.704,.063,.049],
      [.727,.049,.042],[.751,.058,.048],[.761,.047,.036],[.737,.035,.024]],
      ([x,y,z],a)=>[x-.163+.3*z,y+.004*sin(4*a),.148+z+.33*x])
    stem('cord',6,[[-.181,.733,.181,.007],[-.16,.727,.2,.009],[-.144,.687,.207,.006],[-.15,.655,.2,.008]])
    const glass=(tag,rows)=>stem(tag,10,rows.map(([t,r])=>[.121+.41*t,.834-.905*t,.13+.22*t,r]))
    glass('barrel',[[0,.024],[.104,.029],[.111,.037],[.231,.042],[.24,.039]])
    for(const [t,r,l] of [[0,.032,.018],[.025,.029,.071],[.096,.041,.02],[.219,.048,.023]])
      glass('brass',[[t,r],[t+l,r]])
    glass('lens',[[.241,.037],[.244,.036]])
    glass('strap',[[.128,.043],[.164,.046]])
    oval('brass',[.18,.704,.205],[.01,.01,.008],6,3)
    const trim=new Set()
    const hem=a=>1.109-.124*max(0,cos(a))**3-.05*max(0,-cos(a))**2+.008*sin(3*a)
    // Each successive scarf fold dips farther on one shoulder.
    loft('scarf',40,[[0,.245,.173],[.009,.254,.187],[.051,.236,.176],
      [.067,.213,.167],[.073,.228,.19],[.099,.207,.176],[.121,.165,.136],
      [.127,.202,.18],[.155,.177,.16],[.171,.143,.132],[.162,.07,.081]],
      ([x,d,z],a)=>{
        const u=clamp((d-.045)*8)
        const p=[x,hem(a)+d+u*(.065*cos(a)**2-.04+.022*sin(2*a+39*d)),z]
        if(d<.055)trim.add(p)
        return p
      })
    joint('cloak',[0,1.114,-.133])
    box('canvas',[[.749,.116,.062,0,-.194],[.773,.155,.083,0,-.194],
      [.815,.167,.093,0,-.192],[1.012,.164,.092,0,-.19],[1.084,.139,.081,0,-.182]],16)
    box('lid',[[.971,.133,.026,0,-.271],[.987,.162,.035,0,-.27],
      [1.064,.16,.051,0,-.248],[1.096,.137,.071,0,-.212]],16)
    for(const s of [-1,1]){
      box('strap',[[.772,.018,.009,s*.103,-.275],[.969,.017,.011,s*.103,-.294],
        [1.01,.018,.012,s*.103,-.306],[1.085,.019,.014,s*.103,-.287]],8)
      box('clasp',[[.951,.024,.01,s*.103,-.305],[.991,.024,.011,s*.103,-.311]],8)
    }
    for(let i=0;i<4;i++){
      const r=.061+.023*i
      stem('rope',5,Array.from({length:21},(_,j)=>{
        const a=2*PI*j/20
        return [r*sin(a),.924+(r+.019)*cos(a),-.32-.005*sin(a*2+i),.0128]
      }))
    }
    for(const s of [-1,1])box('wrap',[[.924+s*.112-.05,.022,.04,0,-.309],
      [.924+s*.112+.05,.022,.04,0,-.309]],8)
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.184,1.075,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.138,1.11,0,.066],[.166,1.086,0,.077],[.191,1.056,0,.08],[.227,.985,0,.074],
        [.247,.935,0,.081],[.269,.894,0,.069]])
      joint('forearm'+side,[s*.275,.878,0],'arm'+side)
      arm('skin',[[.244,.933,0,.051],[.275,.878,0,.055],[.298,.839,.003,.05],
        [.343,.768,.016,.036],[.36,.735,.023,.034],[.377,.708,.03,.039,.047],
        [.394,.68,.035,.037,.051],[.406,.659,.038,.028,.047],[.411,.649,.039,.021,.041]],12)
      arm('roll',[[.251,.933,0,.076],[.259,.919,0,.085],[.269,.901,0,.079],
        [.28,.882,0,.087],[.289,.866,0,.071]])
      arm('skin',[[.377,.714,.048,.023],[.372,.69,.068,.02],[.364,.663,.081,.016],
        [.365,.641,.084,.014],[.369,.635,.084,.007]],6)
      for(let j=0;j<4;j++){
        const z=.001+.025*j,y=.582+.008*abs(j-2)+.008*max(0,1-j),x=.446-.007*j
        arm('skin',[[.397,.688,z,.02,.014],[.412-.002*j,.66,z,.019,.014],
          [x-.008,y+.031,z+.003,.016,.012],[x,y+.009,z+.004,.013,.011],
          [x-.004,y,z+.004,.007]],6)
      }

      joint('leg'+side,[s*.095,.692,0])
      joint('shin'+side,[s*.116,.413,.008],'leg'+side)
      const trousers=[[.212,.064,.068,.121],[.256,.077,.08,.12],[.283,.073,.078,.12],
        [.324,.081,.085,.118],[.377,.076,.079,.117,.006],[.423,.081,.089,.115,.007],
        [.493,.088,.092,.113],[.59,.097,.106,.107],[.639,.102,.116,.101],
        [.707,.104,.136,.093],[.794,.093,.131,.085]]
      loft('pants',12,trousers.map(([y,r,d,x,z])=>[y,r,d,s*x,z]),
        ([x,y,z],a)=>{
          const inside=-s*sin(a),t=clamp((y-.63)/.07)
          const depth=inside>.9?2.46:inside>.7?1.32:1
          return [x,y,z*(1+t*(depth-1))]
        })
      loft('harness',12,[[.541,.094,.107],[.55,.102,.113],[.594,.104,.117],[.601,.097,.11]],
        ([x,y,z])=>[s*.107+x,y+.21*s*x,z])
      stem('strap',7,[[s*.162,.805,.082,.023,.011],[s*.189,.716,.061,.024,.014],
        [s*.189,.648,.063,.023,.013],[s*.18,.578,.083,.021,.014]])
      oval('brass',[s*.182,.594,.091],[.011,.011,.007],6,3)
      loft('pad',12,[[.327,.032,.014],[.349,.062,.027],[.413,.073,.034],[.472,.066,.027],[.486,.042,.019]],
        ([x,y,z])=>[s*.119+x,y,.081+z-5*x*x+.006*s*x])
      // Rotate the toe out. Keep the tread flat in the bind pose.
      const shoe=(u,y,v)=>[s*(.121+.19*v)+.982*u,y,.982*v-s*.19*u]
      function boot(tag,rows){
        sweep(tag,12,rows,([y,w,d,z=0],a)=>{
          const u=w*(.39*round(sin(a))+.61*sin(a)),v=z+d*(.44*round(cos(a))+.56*cos(a))
          return shoe(u,y+(tag==='sole'?.01*clamp(1-abs(v-.04)*21)*clamp((.035-y)*39):0),v)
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
    joint('head',[0,1.220,0])
    const portrait=new Set(),eyes=new Set()
    const front=x=>.02+.187*Math.sqrt(max(0,1-(x/.191)**2))
    loft('face',36,[[1.237,.039,.061,0,.061],[1.243,.063,.081,0,.06],
      [1.255,.085,.112,0,.049],[1.275,.113,.139,0,.042],[1.298,.138,.155,0,.038],
      [1.323,.156,.169,0,.034],[1.345,.17,.177,0,.03],[1.366,.185,.181,0,.027],
      [1.387,.189,.184,0,.024],[1.403,.19,.186,0,.021],[1.423,.191,.187,0,.02],
      [1.444,.192,.188,0,.019],[1.466,.194,.189,0,.018],[1.491,.196,.191,0,.016],
      [1.520,.197,.191,0,.016],[1.570,.187,.181,0,.012],[1.634,.131,.15]],
      ([x,y,z])=>{
        const dx=abs(x)-.085
        const relief=.015*pad(dx-.025,y-1.360,.054,.038)-.016*pad(dx,y-1.418,.048,.034)
          +.008*pad(dx,y-1.477,.055,.02)+.012*pad(x,y-1.388,.021,.043)
          +.006*pad(x,y-1.318,.061,.03)-.004*pad(dx+.021,y-1.324,.017,.012)
        const p=[x,y,z+clamp(z*9)*relief]
        if(z>.08)portrait.add(p)
        return p
      })
    loft('nose',10,[[1.345,.009,.011,0,.208],[1.349,.02,.017,0,.212],
      [1.356,.027,.022,0,.213],[1.367,.023,.025,0,.214],[1.376,.02,.017,0,.212],
      [1.393,.014,.012,0,.206],[1.408,.009,.009,0,.201]])
    for(const s of [-1,1]){
      // Recess the rim in the cheek and wrap the cornea around the head.
      sweep('eye',20,[[.76,-.033],[1.04,-.013],[1,.003],[.91,.006],[.69,.009],[.4,.011],[.16,.012]],
        ([r,d],a,i)=>{
          const u=-r*sin(a),v=r*cos(a),x=s*.085+.049*u
          const p=[x,1.416+.004*s*u+(v>0?.036:.026)*v,front(x)+d]
          if(i>=2)eyes.add(p)
          return p
        })
      stem('brow',6,[[.04,1.48,.003],[.046,1.485,.008],[.068,1.495,.01],
        [.091,1.501,.009],[.112,1.502,.007],[.132,1.495,.005],[.145,1.480,.0015]]
        .map(([x,y,r])=>[s*x,y-.009+.002*s,front(x)+.005,r,r*.75]))
      oval('ear',[s*.185,1.390,.024],[.041,.053,.044],10,5,([x,y,z])=>
        [x+s*.22*(y-1.403)-s*.019*pad(z-.032,y-1.395,.024,.036)*clamp((s*x-.184)*45),y,z-.014*pad(x-s*.198,y-1.398,.017,.03)*clamp(z*22)])
      stem('lock',9,[[s*.141,1.597,.094,.046],[s*.181,1.54,.088,.046],
        [s*.184,1.49,.091,.036],[s*.17,1.431,.108,.021],
        [s*.173,1.371,.112,.009],[s*.191,1.333,.11,.0015]])
    }
    // Sweep the crown back from the part to the low gathering point.
    loft('hair',36,[[1.207,.109,.112],[1.235,.171,.17],[1.307,.212,.207],
      [1.403,.23,.231],[1.495,.235,.235],[1.572,.221,.221],
      [1.638,.184,.181],[1.687,.125,.125],[1.714,.066,.066],[1.721,.017,.018]],
      ([x,y,z],a,i)=>{
        const lift=max(0,cos(a))**1.35*[.365,.35,.29,.215,.145,.082,.035,.013,.003,0][i]
        const ridge=.006*sin(10*a+9*y)*sin(PI*i/9)
        return [x-.067*clamp((1.39-y)*6)+ridge*sin(a),y+lift,z-.035+ridge*cos(a)]
      })
    for(const s of [-1,1]){
      const bang=(rows,n=8)=>stem('bang',n,rows.map(([x,y,z,r])=>[s*x+.014*clamp(1-5*x),y-s*.009,z,r]))
      bang([[0,1.549,.193,.007],[.022,1.596,.173,.039],[.061,1.619,.155,.059],
        [.105,1.608,.152,.063],[.146,1.566,.146,.055],[.173,1.526,.139,.042],
        [.204,1.495,.135,.028],[.235,1.478,.12,.014],[.263,1.481,.096,.002]],10)
      bang([[.01,1.625,.131,.022],[.055,1.662,.1,.045],[.121,1.638,.088,.064],
        [.17,1.597,.078,.062],[.207,1.534,.069,.043],[.225,1.486,.046,.025],
        [.224,1.436,.037,.003]])
      bang([[.052,1.61,.199,.014],[.094,1.588,.196,.019],[.121,1.548,.185,.014],
        [.129,1.505,.181,.008],[.129,1.476,.171,.0015]],7)
      for(let i=0;i<3;i++){
        const a=1.74+i*.56
        stem('lock',6,[[1.633,.127,.046],[1.566,.179,.059],[1.492,.197,.052],
          [1.398,.196,.041],[1.306,.176,.039],[1.249,.125,.027],[1.219,.069,.011]].map(([y,r,w])=>{
          const t=clamp((1.46-y)*4)
          return [s*r*sin(a)-t*t*.117,y,r*cos(a)-.042,w]
        }))
      }
    }
    // Three strands weave in a figure eight as the braid turns over the shoulder.
    const braid=[[-.17,1.348,-.116,.056],[-.182,1.275,-.054,.063],[-.18,1.247,.042,.06],
      [-.178,1.201,.139,.055],[-.166,1.113,.178,.053],[-.141,1.015,.195,.044],[-.119,.922,.19,.032]]
    for(let i=0;i<3;i++){
      sweep('plait',6,Array.from({length:31},(_,j)=>j/5),(t,a)=>{
        const k=min(5,Math.floor(t)),[x,y,z,r]=mix(braid[k],braid[k+1],t-k)
        const angle=2*PI*(i/3+t*.285),bend=1.26*exp(-((t-1.94)**2)/2.1)
        const u=.58*sin(angle)+.78*cos(a),v=.39*sin(2*angle)+.8*sin(a)
        return [x+r*u,y+r*v*sin(bend),z+r*v*cos(bend)]
      })
    }
    stem('tie',12,[[-.123,.953,.194,.043],[-.119,.939,.194,.042],[-.115,.917,.19,.038]])
    stem('plait',10,[[-.116,.925,.188,.028],[-.114,.901,.187,.037],
      [-.098,.871,.202,.037],[-.095,.842,.208,.029],[-.098,.817,.215,.015],[-.116,.796,.222,.002]])
    const brass=[[185,132,57],[.012,.007,.002],1,.53,.39,.15]
    const stitch=[163,105,61],ink=[58,28,24]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.027),up=n[1]
      const dash=t=>sin(t*335)>.04
      let c,ao=1
      switch(tag){
        case 'eye':{
          const dx=x-.085,dy=y-1.416-.004*dx/.049
          const u=dx/.049,v=dy/(dy>0?.036:.026),r=hypot(u,v)
          if(r>.932-.16*v)return [ink,undefined,1,0,.55,.04]
          const q=(X-Math.sign(X)*.08)/.029,p=(y-1.417)/.032,iris=hypot(q,p)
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
        case 'brow':return [mix(ink,[66,38,27],.57+.34*up),undefined,1,0,.61,.12]
        case 'face':{
          c=mix([192,109,72],[232,164,114],(y-1.236)*9)
          c=mix(c,[250,102,89],.43*pad(x-.119,y-1.361,.052,.034))
          if(z>.093){
            const dx=x-.085,dy=y-1.416
            const r=hypot(dx/.051,(dy-.08*dx)/.044)
            c=mix(c,[166,78,52],.59*clamp((1.32-r)*2.6))
            if(dx>.037&&dx<.068&&abs(dy-.016-.45*(dx-.044))<.011*clamp((.068-dx)*55))c=ink
            const lip=y-1.309-2.45*x*x-.016*X
            c=mix(c,[190,73,50],.55*pad(x,lip+.004,.048,.01))
            c=mix(c,[255,219,173],.84*pad(x,lip+.011,.024,.003))
            if(x<.061&&abs(lip)<.0031-.017*x||hypot(x-.059,lip)<.004)c=[92,35,23]
            ao-=.2*pad(x,y-1.349,.031,.013)
          }
          ao-=.34*clamp((y-1.440)*11)+.15*clamp((x-.138)*17)+.067*pad(x,y-1.430,.13,.06)
          return [c,undefined,ao,0,.68,.12]
        }
        case 'ear':return [mix([226,139,93],[164,65,46],.78*pad(z-.03,y-1.394,.018,.025)+.47*pad(x-.197,y-1.398,.013,.022)),undefined,1,0,.66,.12]
        case 'nose':{
          c=mix([229,151,99],[228,122,90],.51*pad(x,y-1.361,.026,.014))
          c=mix(c,[137,60,42],.87*pad(x-.016,y-1.355,.005,.004))
          return [c,undefined,1,0,.61,.12]
        }
        case 'skin':return [[219,146,98],undefined,1-.31*clamp((y-1.17)*14)-.28*clamp(1-abs(y-.88)*23),0,.65,.12]
        case 'hair':case 'bang':case 'lock':case 'plait':{
          const plait=tag==='plait'
          const flow=plait?197*x+58*y+2*sin(63*y+15*x):
            tag==='bang'?196*hypot(x-.022,y-1.447)-17*x:46*a+4*sin(14*y+2*a)
          const strand=sin(flow+w)+.55*sin(2.3*flow+b)
          const gleam=pad(0,y-1.536-.056*cos(4*a)-.009*strand,1,.032)
          c=mix([18,13,17],[98,74,60],.29+.18*up+.13*strand+.49*gleam+.09*b+(plait?.09:0))
          return [c,undefined,1-.23*clamp((1.388-y)*7)*(plait?0:1),0,.49,.14]
        }
        case 'scarf':{
          const t=atan2(X*.74,z),d=y-hem(t)
          c=mix([12,54,65],[90,145,131],.4+.21*up+.17*w-.17*cos(102*d+.6*sin(3*t)))
          const wave=Math.acos(cos(22*t))/PI
          if(d<.006)c=[28,76,78]
          else if(abs(d-.011)<.0026||abs(d-.044)<.0026||abs(d-.014-.026*wave)<.0036||
            abs(d-.02)<.003&&wave>.76)c=[216,186,131]
          ao=1-.29*clamp((y-1.136)*13)
          break
        }
        case 'brass':return brass
        case 'lens':return [[32,84,96],[.02,.04,.04],1,.33,.14,.03]
        case 'shirt':case 'collar':case 'roll':case 'sleeve':case 'pouch':{
          c=mix([157,94,57],[247,211,151],.54+.21*up+.16*w+.065*cos(91*x+42*y))
          if(tag==='shirt'||tag==='collar'){
            c=[245,219,173]
            if(tag==='shirt'&&abs(x-.012)<.002)c=[170,116,64]
            ao=1-.27*clamp((y-.917)*15)-.33*clamp((.858-y)*39)
          }else if(tag==='roll'){
            const d=y-.52*(x-.269)
            ao=1-.34*clamp(1-abs(d-.901)*112)
            if(abs(d-.878)<.004)c=[137,77,41]
          }else if(tag==='pouch'){
            if(y>.718)c=y<.748?[38,106,103]:[234,212,170]
            if(y<.65)c=[120,65,39]
          }else ao=1-.27*clamp((.97-y)*22)
          break
        }
        case 'vest':case 'pad':case 'lid':case 'canvas':case 'barrel':{
          c=mix([130,57,36],[230,147,75],.51+.23*up+.12*w+.12*b+.055*sin(10*a+21*y))
          if(tag==='vest'){
            const edge=x-.048
            if(z>0&&edge<.012)c=[107,49,28]
            if(z>0&&abs(edge-.018)<.0025&&dash(y))c=[251,188,109]
            ao=1-.3*clamp((.87-y)*25)-.25*clamp((y-.937)*10)
          }else if(tag==='pad'){
            const r=hypot((x-.119)/.067,(y-.412)/.079)
            if(r>.86)c=[96,47,32]
            else if(r>.76&&dash(X+y))c=[229,156,89]
          }else if(tag==='canvas')c=[93,80,61]
          else if(tag==='barrel')c=[146,74,41]
          break
        }
        case 'pants':{
          c=mix([46,38,41],[118,100,86],.5+.28*up+.11*sin(79*y+5*a+3*w)+.12*b)
          ao=1-.38*clamp((y-.685)*11)-.34*pad(0,y-.57-.18*(x-.104),1,.058)
          if(abs(z)<.005&&x>.17)c=stitch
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
        case 'lace':case 'rope':case 'cord':{
          const h=y-.924,t=atan2(X,h)
          c=mix([158,86,36],[252,210,131],.61+.21*up+.26*sin(44*t+173*hypot(X,h)))
          break
        }
        case 'buckle':if(x>.03||abs(y-.8)>.02||X<.005&&abs(y-.8)<.005)return brass
          c=[85,37,24];break
        case 'clasp':if(abs(x-.103)>.015||abs(y-.971)>.012)return brass
          c=[71,34,24];break
        case 'wrap':c=cos(y*470)>.66?[30,77,78]:[53,142,134];break
        case 'belt':case 'strap':case 'harness':case 'tab':case 'tie':{
          c=mix([61,30,23],[151,82,43],.45+.26*up+.1*b)
          if(tag==='tie'&&cos(590*(y-.34*x))>.45||tag==='belt'&&abs(y-.8)>.022)c=[169,97,47]
          if(tag==='harness'&&abs(y-.573-.21*(x-.107))<.009)c=[159,94,49]
          return [c,undefined,ao,0,.51,.25]
        }
      }
      return [c,undefined,ao,0,.79,.29]
    }
    const mesh=finish('Mesa Climber',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Keep the eyes, eyebrows and smile together on a high resolution UV island.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const points=face.map(i=>mesh.points[i])
      const [a,b,c]=points
      const scale=points.every(p=>eyes.has(p)) ? 5 : points.every(p=>portrait.has(p)) ? 3 : points.every(p=>trim.has(p)) ? 2.4 : 1
      normals.push(scale>=3?[0,0,1]:V.norm(V.cross(V.sub(b,a),V.sub(c,a))))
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
      head:[-.056,.052]
    }
    function influence(name,[x,y]){
      if(name==='cloak')return 1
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
  return {id:'mesa_climber_f',name:'Mesa Climber',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
