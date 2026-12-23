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
    function buckle(x,y,z,w,h,r,tilt=0){
      const point=(u,v)=>{
        const t=u*cos(tilt)-v*sin(tilt)
        return [x+t,y+u*sin(tilt)+v*cos(tilt),z,r]
      }
      for(const s of [-1,1]){
        stem('brass',4,[point(-w-r*.5,s*h),point(w+r*.5,s*h)])
        stem('brass',4,[point(s*w,-h),point(s*w,h)])
      }
      stem('brass',4,[point(-w,0),point(.12*w,0)])
    }
    joint('body',[0,.752,0])
    const round=t=>Math.sign(t)*abs(t)**.48
    const box=(tag,rows,count=12)=>sweep(tag,count,rows,
      ([y,w,d,x,z],a)=>[x+w*round(sin(a)),y,z+d*round(cos(a))])
    const pad=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2))
    const opening=y=>.046+.032*clamp((y-1.01)*5)+.017*clamp((.95-y)*9)
    const chest=[[.84,.196,.147],[.86,.205,.153],[.92,.2,.151],[1.04,.225,.165],
      [1.135,.245,.166],[1.193,.244,.142],[1.231,.2,.107],[1.261,.103,.083]]
    loft('shirt',24,chest,([x,y,z],a)=>[x,y,z+.006*sin(11*a+21*y)*clamp((.99-y)*9)])
    box('placket',[[1.015,.016,.007,0,.166],[1.023,.021,.009,0,.166],
      [1.134,.021,.01,0,.166],[1.18,.02,.01,0,.151]],8)
    for(const y of [1.043,1.088])oval('button',[0,y,.176],[.01,.01,.005],8,3)
    loft('belt',24,[[.787,.19,.146],[.793,.205,.158],[.848,.204,.157],[.855,.194,.148]])
    buckle(0,.821,.165,.045,.03,.009)
    oval('skin',[0,1.298,0],[.092,.123,.096],14,5)
    for(const s of [-1,1]){
      // Fold the two panels around the flanks, leaving the placket exposed.
      const arc=Array.from({length:13},(_,i)=>i/12)
      if(s>0)arc.reverse()
      sweep('vest',16,arc,(t,a,i,j)=>{
        const outer=j<8,[y,w,d]=chest[outer?j:15-j]
        const theta=Math.asin(opening(y)/w)*(1-t)+t*PI
        const r=outer?.017:-.012
        return [s*(w+r)*sin(theta),y+.011*sin(PI*t),(d+r)*cos(theta)]
      })
      stem('zip',6,chest.slice(0,6).map(([y,w,d])=>
        [s*(opening(y)+.004),y,(d+.017)*Math.sqrt(1-(opening(y)/w)**2),.008]))
      sweep('collar',10,[[1.101,.004,.005,.065,.177],[1.158,.04,.014,.101,.166],
        [1.185,.031,.015,.097,.153],[1.213,.051,.02,.115,.135],
        [1.255,.039,.019,.118,.088],[1.298,.02,.016,.104,-.034]],
        ([y,w,d,x,z],a)=>[s*x+w*sin(a),y,z+d*cos(a)-.49*s*w*sin(a)])
      const pocket=(tag,rows)=>sweep(tag,12,rows,([y,w,d],a)=>{
        const u=w*round(sin(a)),x=s*.114+u
        return [x,y+.28*abs(u),d+.011*round(cos(a))-1.6*x*x]
      })
      pocket('pocket',[[.942,.033,.171],[.95,.046,.174],[1.044,.047,.187],[1.058,.046,.184]])
      pocket('cover',[[1.002,.041,.199],[1.009,.05,.199],[1.049,.05,.195]])
      oval('brass',[s*.114,1.024,.19],[.011,.011,.006],8,3)
      box('loop',[[.782,.014,.01,s*.117,.126],[.859,.014,.011,s*.117,.128]],8)
      stem('strap',10,[[s*.149,1.163,-.187,.029,.018],[s*.164,1.235,-.094,.031,.021],
        [s*.166,1.247,-.021,.031,.019],[s*.169,1.234,.065,.031,.019],
        [s*.179,1.199,.114,.03,.019],[s*.19,1.133,.139,.029,.018],
        [s*.195,1.044,.127,.028,.018],[s*.2,.948,.087,.026,.017],
        [s*.211,.886,.019,.024,.018],[s*.208,.866,-.142,.023,.019]])
      box('keeper',[[1.154,.034,.014,s*.187,.148],[1.177,.034,.014,s*.184,.143]],8)
      buckle(s*.193,1.088,.153,.029,.027,.006,s*.059)
    }
    // Wrap the scarf over the lapels, then drop the front into a pointed bib.
    loft('scarf',24,[[1.211,.114,.13],[1.227,.126,.15],[1.253,.127,.164],
      [1.266,.124,.144],[1.285,.129,.163],[1.303,.116,.145],[1.313,.092,.099]],
      ([x,y,z],a,i)=>{
        const t=max(0,cos(a)),fall=t*t*(1-.8*abs(sin(a)))
        return [x+.013*fall,y-[.096,.088,.079,.07,.06,.05,.046][i]*fall+.05*x,z+.057*t*t]
      })
    oval('knot',[-.129,1.281,-.07],[.047,.04,.04],10,5)
    for(const s of [-1,1])stem('tail',8,[[-.138,1.28,-.074,.017],
      [-.176,1.287+s*.022,-.073,.026,.013],[-.211,1.295+s*.034,-.062,.028,.012],
      [-.24,1.3+s*.04,-.057,.017,.009],[-.263,1.307+s*.051,-.052,.002]])
    // The pack uses the cloak pivot, just below the shoulders.
    joint('cloak',[0,1.221,-.157])
    box('canvas',[[.792,.129,.085,0,-.228],[.81,.168,.106,0,-.225],
      [.851,.183,.11,0,-.223],[1.016,.179,.111,0,-.218],[1.13,.17,.103,0,-.215],
      [1.197,.138,.078,0,-.214]],10)
    box('lid',[[1.039,.119,.026,0,-.323],[1.049,.143,.034,0,-.319],
      [1.072,.151,.035,0,-.316],[1.158,.152,.042,0,-.302],[1.195,.135,.046,0,-.275]],10)
    box('pouch',[[.825,.106,.028,0,-.332],[.836,.132,.044,0,-.334],
      [.873,.137,.043,0,-.334],[.967,.131,.041,0,-.333],[.983,.112,.036,0,-.329]],10)
    box('flap',[[.91,.114,.014,0,-.375],[.921,.135,.022,0,-.368],
      [.973,.131,.023,0,-.365],[.989,.116,.022,0,-.353]],10)
    for(const s of [-1,1]){
      box('side',[[.84,.025,.051,s*.178,-.212],[.853,.043,.074,s*.178,-.212],
        [.941,.043,.076,s*.178,-.212],[.981,.038,.073,s*.178,-.212],[1.008,.03,.058,s*.178,-.212]])
      for(const [h,d] of [[.902,-.387],[1.06,-.353]]){
        const x=s*.076
        box('tab',[[h-.057,.01,.006,x,d+.019],[h-.046,.017,.009,x,d+.012],
          [h-.017,.018,.009,x,d+.006],[h+.018,.018,.009,x,d-.005],
          [h+(h>1.006?.116:.08),.019,.009,x,d+.01]],8)
        box('clasp',[[h-.021,.023,.009,x,d-.014],[h+.021,.023,.009,x,d-.014]],8)
      }
      stem('strap',12,[[s*.073,1.228,-.233,.077],[s*.109,1.228,-.233,.078]])
    }
    stem('bedroll',20,[[-.234,1.228,-.233,.065],[-.225,1.228,-.233,.08],[-.13,1.228,-.233,.07],
      [0,1.228,-.233,.074],[.13,1.228,-.233,.07],[.225,1.228,-.233,.08],[.234,1.228,-.233,.065]])

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.244,1.186,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...rest])=>[s*x,...rest]))
      arm('sleeve',[[.212,1.208,0,.071],[.251,1.165,0,.097],[.291,1.091,0,.089],
        [.317,1.059,0,.093],[.34,1.006,0,.072]])
      joint('forearm'+side,[s*.348,.999,0],'arm'+side)
      arm('skin',[[.312,1.057,0,.052],[.338,1.017,0,.058],[.361,.982,.004,.056],[.389,.937,.01,.052],
        [.431,.872,.024,.039],[.445,.845,.033,.04,.046],[.463,.818,.037,.045,.057],
        [.483,.786,.046,.04,.058],[.494,.763,.051,.023,.048]],11)
      arm('roll',[[.312,1.054,0,.075],[.32,1.04,0,.092],[.342,1.009,0,.086],
        [.355,.989,0,.092],[.364,.976,0,.071]],12)
      arm('skin',[[.457,.821,.065,.019],[.45,.806,.085,.024],[.443,.78,.1,.02],
        [.44,.761,.109,.018],[.442,.751,.11,.012]],8)
      for(let i=0;i<4;i++){
        const z=.011+.026*i,y=.691+.006*abs(i-2)+.005*max(0,1-i),x=.546-.005*i
        arm('skin',[[.475,.798,z+.005,.014],[.496-.002*i,.767,z+.004,.021,.016],
          [x-.017,y+.04,z+.007,.018,.014],[x-.003,y+.018,z+.009,.016,.013],
          [x,y+.007,z+.008,.013],[x-.002,y,z+.008,.007]],6)
      }

      joint('leg'+side,[s*.108,.726,0])
      const leg=(tag,rows)=>loft(tag,12,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
        ([x,y,z],a)=>{
          const t=clamp((y-.61)/.064),inside=-s*sin(a)
          const depth=inside>.9?2.59:inside>.7?1.37:inside>0?1.02:1
          return [x-s*(inside>.9?.004*t:0),y+.008*sin(a*3+y*26)*clamp((.56-y)*6),z*(1+t*(depth-1))]
        })
      leg('pants',[[.406,.091,.095,.13,.007],[.455,.098,.101,.127,.007],[.496,.101,.106,.123,.005],
        [.58,.11,.119,.116,0],[.646,.11,.126,.108,0],[.735,.105,.147,.101,0],[.82,.093,.139,.09,0]])
      joint('shin'+side,[s*.13,.436,.008],'leg'+side)
      leg('pants',[[.229,.067,.072,.134,0],[.298,.094,.095,.134,0],[.322,.1,.101,.133,0],
        [.35,.092,.097,.132,.003],[.39,.097,.102,.131,.005],[.419,.099,.101,.13,.008],
        [.453,.094,.098,.127,.007],[.477,.089,.092,.125,.006]])
      leg('cuff',[[.211,.073,.077,.134,0],[.23,.088,.089,.134,0],[.27,.093,.094,.134,0],[.286,.088,.091,.134,0]])
      // Rotate the toe out. Keep the tread flat in the bind pose.
      const shoe=(u,y,v)=>[s*(.134+.19*v)+.982*u,y,.982*v-s*.19*u]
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
          if(i)stem('lace',5,[0,.5,1].map(t=>{
            const v=throat[i-1]*(1-t)+throat[i]*t+.017*sin(PI*t)
            return [...shoe(k*(2*t-1)*.04,y+.026*(t-1)+k*.002,v),.0047]
          }))
        }
      }
    }
    joint('head',[0,1.287,0])
    const portrait=new Set()
    // Grow the beard from the jaw rings so the lower edge follows the chin.
    function beard(x,y,z){
      const jaw=1.309+3.31*x*x+.046*clamp((.111-z)*13)
      const lip=1.402-.48*max(0,x-.043)-.004*clamp((x-.068)*85)
      const rim=hypot(x/.08,(y-1.36)/(y>1.36?.022:.041))
      const moustache=min(lip-y,(rim-1)*.046,.093-x)
      return max(min(jaw-y,(rim-1)*.046),moustache,
        min(.026-x,y-1.312,1.333-y))
    }
    sweep('face',48,[[1.277,.042,.061,.075],[1.284,.077,.096,.063],
      [1.297,.111,.128,.051],[1.317,.144,.151,.041],[1.333,.164,.162,.034],
      [1.351,.175,.171,.031],[1.367,.183,.178,.028],[1.382,.191,.181,.026],
      [1.396,.196,.184,.025],[1.409,.201,.186,.023],[1.433,.207,.19,.02],
      [1.459,.21,.193,.019],[1.48,.212,.195,.018],[1.5,.213,.196,.017],
      [1.52,.214,.197,.017],[1.541,.215,.198,.016],[1.56,.216,.199,.015],
      [1.585,.218,.2,.014],[1.628,.216,.197,.012],[1.694,.192,.179,0],[1.749,.119,.116,0]],
      ([y,w,d,h],a)=>{
        const u=a-.39*sin(a),x=w*sin(u),z=h+d*cos(u),dx=abs(x)-.092
        const rise=.013*clamp(.5+beard(abs(x),y,z)*39)*clamp((z+.038)*16)
        const relief=.014*pad(dx-.028,y-1.449,.064,.043)-.009*pad(dx,y-1.499,.05,.034)
          +.008*pad(dx,y-1.55,.063,.021)+.021*pad(x,y-1.461,.025,.049)
          +.01*pad(x,y-1.375,.066,.031)+.011*pad(x,y-1.392,.072,.012)
        const p=[x+rise*sin(u),y,z+rise*cos(u)+clamp(z*8)*relief]
        if(z>.056)portrait.add(p)
        return p
      })
    loft('nose',15,[[1.398,.011,.013,0,.216],[1.404,.029,.024,0,.221],
      [1.414,.036,.029,0,.224],[1.427,.031,.031,0,.226],[1.438,.024,.026,0,.224],
      [1.46,.017,.019,0,.217],[1.488,.012,.012,0,.209]])
    loft('hair',32,[[1.322,.13,.118],[1.39,.195,.184],[1.476,.223,.218],
      [1.567,.232,.231],[1.647,.221,.218],[1.711,.19,.191],[1.748,.13,.136],[1.765,.06,.076]],
      ([x,y,z],a,i)=>{
        const r=.006*sin(10*a+y*14)+.004*cos(7*a-y*17)
        return [x+r*sin(a),y+max(0,cos(a))**1.35*[.33,.284,.227,.166,.096,.05,.014,0][i],
          z-.032+r*cos(a)]
      })
    for(const s of [-1,1]){
      oval('ear',[s*.214,1.461,.045],[.047,.065,.047],14,7,([x,y,z])=>
        [x+s*.23*(y-1.463)-s*.018*pad(z-.052,y-1.467,.024,.036)*clamp((s*x-.21)*36),
          y,z-.019*pad(x-s*.229,y-1.467,.022,.038)*clamp(z*21)])
      stem('hair',9,[[s*.163,1.647,.073,.039],[s*.193,1.595,.096,.054],
        [s*.199,1.535,.093,.041],[s*.192,1.485,.094,.024],[s*.188,1.436,.091,.005]])
      for(let i=0;i<5;i++){
        const a=1.65+i*.326,h=1.328+.022*sin(7*a)+.092*(1-i/4)**2
        const lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.035,w]
        stem('hair',6,[lock(a,1.609,.17,.049),lock(a,1.551,.181,.055),
          lock(a+.06,1.476,.184,.054),lock(a+.068,h+.041,.173,.035),lock(a+.11,h,.174,.003)])
      }
      stem('hair',9,[[s*.1,1.72,.086,.057],[s*.163,1.692,.075,.071],
        [s*.203,1.643,.071,.059],[s*.244,1.618+.019*s,.055,.029],[s*.293,1.64+.028*s,.034,.002]])
      stem('hair',9,[[s*.15,1.685,.014,.054],[s*.204,1.627,.008,.056],
        [s*.236,1.576,-.008,.043],[s*.254,1.536,-.021,.022],[s*.247,1.501,-.034,.002]])
    }
    // Sweep unequal locks out of a part just to Owen's right.
    for(const [root,tip,h,d] of [[-.108,-.263,1.591,-.025],[-.067,-.228,1.594,.001],
      [-.034,-.093,1.596,.006],[-.038,.064,1.616,.011],[.016,.117,1.601,.006],
      [.079,.193,1.578,-.003],[.126,.232,1.556,-.026]]){
      loft('fringe',9,[[h,.002,.003,tip],[h+.023,.011,.01,tip],
        [h+.05,.03,.024,.84*tip+.16*root],[1.698,.05,.039,.46*tip+.54*root],
        [1.728,.055,.045,root],[1.744,.039,.037,root*.86],[1.752,.014,.022,root*.72]],
        ([x,y,z])=>[x,y-.47*x*x,.215-2.48*x*x+z+d-.117*clamp((y-1.645)*9)**2])
    }
    stem('hair',10,[[-.097,1.703,.078,.044],[-.042,1.741,.073,.046],
      [.043,1.76,.067,.024],[.092,1.782,.06,.013],[.108,1.809,.055,.002]])
    stem('hair',9,[[-.084,1.68,.056,.031],[-.138,1.73,.058,.024],
      [-.151,1.763,.059,.013],[-.135,1.79,.062,.002]])
    stem('hair',10,[[.033,1.698,.018,.049],[.118,1.718,.019,.053],
      [.196,1.705,.023,.029],[.244,1.73,.032,.002]])
    const ink=[55,25,17],stitch=[192,132,80],brass=[[206,154,81],[.033,.019,.004],1,.48,.35,.11]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.032),up=n[1]
      const dash=t=>sin(t*335)>.04
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([218,138,98],[239,175,132],(y-1.28)*7)
          c=mix(c,[243,123,92],.57*pad(x-.13,y-1.449,.061,.035))
          if(z>-.035){
            const whisker=y>1.374&&x<.092
            const flow=whisker?y+.28*x:.21*abs(a)+.29*y
            const stroke=sin(flow*469+3*w+1.57*sin(134*x+73*y)+1.2*b)+.55*sin(flow*713+3*b)
            const edge=beard(x,y,z)+(whisker?.001:.002)*stroke
            if(edge>0){
              c=mix([62,30,23],[161,90,53],.5+.2*up+.126*stroke+.15*b+.063*sin(153*flow))
              return [c,undefined,1-.17*clamp((.006-edge)*180),0,.64,.17]
            }
            ao-=.17*clamp(1+edge*78)
          }
          if(z>.094){
            const dx=x-.092,dy=y-1.498,u=dx/.048,v=(dy-.071*dx)/.028
            const r=hypot(u,v*(v<0?1.24:1))
            c=mix(c,[162,83,54],.52*clamp((1.5-r)*2))
            if(r<1){
              const p=(dx+.006)/.025,q=(dy-.001)/.028,iris=hypot(p,q)
              let eye=mix([255,250,237],[175,125,95],(v-.27)*1.2)
              if(iris<1){
                eye=mix([64,30,17],[202,120,51],.21-.78*q+.068*sin(24*atan2(p,q)))
                eye=mix(eye,ink,(iris-.79)*5)
                eye=mix(eye,[25,12,11],(.64-hypot(p,(q-.054)*.91))*15)
                if(hypot(Math.sign(X)*p+.35,q-.4)<.224||hypot(Math.sign(X)*p-.38,q+.34)<.101)
                  return [[255,255,254],[.62,.6,.54],1,0,.19,0]
              }
              return [eye,undefined,1,0,.24,0]
            }
            if(v>-.13&&r<1.09+.16*v)c=ink
            const brow=y-1.559+4.4*(dx+.004)**2+.012*dx-.012*X
            if(abs(dx)<.062&&abs(brow)<(.012-.061*dx)*clamp((.062-abs(dx))/.019))
              c=mix(ink,[124,66,36],.41+.085*sin(dx*454-brow*306+b)+brow*16)
            const lip=y-1.355-2.69*x*x-.016*X
            c=mix(c,[255,221,176],.63*pad(x,lip+.012,.038,.005))
            if(x<.064&&abs(lip)<.0032-.015*x||hypot(x-.063,lip)<.0036)c=[83,32,22]
            ao-=.18*pad(x,y-1.403,.034,.016)
          }
          ao-=.27*clamp((y-1.554)*10)+.13*clamp((x-.137)*14)
          return [c,undefined,ao,0,.68,.1]
        }
        case 'ear':return [mix([242,163,122],[156,71,46],.74*pad(x-.231,y-1.467,.02,.033)+.81*pad(z-.05,y-1.466,.02,.034)),undefined,1,0,.66,.12]
        case 'nose':{
          c=mix([247,177,128],[224,123,90],.58*pad(x,y-1.417,.032,.016))
          c=mix(c,[131,61,39],.91*pad(x-.019,y-1.409,.006,.004))
          return [c,undefined,1,0,.62,.1]
        }
        case 'skin':return [[239,166,120],undefined,1-.29*clamp((y-1.18)*12)-.29*clamp(1-abs(y-1+.6*(x-.35))*24),0,.65,.12]
        case 'hair':case 'fringe':{
          const curve=tag==='fringe'?4.7*hypot(X+.036,y-1.539)-.58*x:a+.15*sin(18*y+3*a)
          const strand=sin(40*curve+1.6*w)+.64*sin(91*curve+.5*b)+.38*sin(147*curve+g)
          const glint=exp(-(((y-1.614-.059*cos(2*a)-.007*strand)/.031)**2))
          c=mix([51,24,17],[146,88,53],.43+.2*up+.102*strand+.31*glint+.13*b+.08*w)
          return [c,undefined,1-.28*clamp((1.546-y)*5),0,.61,.16]
        }
        case 'brass':return brass
        case 'shirt':case 'sleeve':case 'roll':case 'placket':{
          c=mix([166,123,84],[246,218,183],.73+.21*up+.11*w+.11*sin(102*x+43*y+2*b))
          if(tag==='shirt')ao-=.27*clamp((x-opening(y)+.017)*44)+.23*clamp((.927-y)*14)
          if(tag==='sleeve')ao-=.3*clamp((1.075-y)*19)
          if(tag==='roll')ao-=.32*clamp(1-abs(y-1.009-.6*(x-.343))*101)
          if(tag==='placket'&&(x>.016||y<1.02))c=[139,89,50]
          break
        }
        case 'button':c=[140,92,54];break
        case 'zip':c=sin(586*y)>0?[114,87,48]:[49,36,25];break
        case 'vest':case 'collar':case 'pocket':case 'cover':{
          c=mix([46,54,39],[115,123,85],.54+.2*up+.16*w+.065*cos(x*75+y*18))
          const u=abs(x-.114),h=y-.28*u
          if(tag==='vest'){
            ao-=.32*clamp(1-abs(x-.19)*22)+.24*clamp((y-1.155)*12)
            if(y<.858||abs(y-1.082)<.003&&dash(x))c=[56,60,39]
          }else if(tag==='collar'){
            const edge=x-.065-.36*(y-1.101)
            c=mix(c,[144,136,99],.38+.14*b)
            if(abs(edge+.018)<.004||abs(edge-.018)<.002&&dash(y))c=[68,63,42]
            if(hypot(x-.104,y-1.162)<.009)return brass
          }
          else{
            if(tag==='cover')c=mix(c,[175,158,110],.34)
            else ao-=.29*clamp((h-.986)*42)
            if(u>.042||abs(h-(tag==='cover'?1.005:.948))<.004||tag==='pocket'&&u<.003)c=[57,58,40]
          }
          break
        }
        case 'scarf':case 'knot':case 'tail':{
          const fold=tag==='scarf'?y-.55*abs(X-.012):tag==='tail'?y-.18*x:X+.4*y
          c=mix([109,34,22],[197,83,45],.54+.27*up+.23*sin(150*fold+1.3*w)+.07*b)
          ao-=.19*clamp((y-1.247)*19)
          break
        }
        case 'pants':case 'cuff':{
          c=mix([52,42,34],[111,101,78],.49+.2*up+.13*sin(76*y+3*a)+.15*w)
          ao-=.29*clamp((y-.738)*18)+.18*clamp(1-abs(y-.28)*42)+.21*clamp((.073-x)*15)
          if(tag==='cuff')c=mix(c,[142,119,89],.3)
          if(abs(z)<.005&&x>.155)c=[61,46,34]
          break
        }
        case 'sole':c=y>.027?[125,77,47]:y<.016&&cos(158*z+22*x)>.28?[32,19,16]:[66,42,32];break
        case 'boot':case 'welt':case 'tongue':{
          const u=x-.134-.19*z,v=z+.19*(x-.134)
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

        case 'loop':case 'belt':c=abs(y-.821)>.023?[70,33,20]:[112,56,32];break
        case 'strap':case 'keeper':case 'tab':case 'clasp':{
          const back=tag==='tab'||tag==='clasp'
          const u=back?abs(x-.076):z<-.15?abs(x-.091):abs(x-.193+.064*(y-1.088))
          const dy=y-(y>.996?1.06:.902)
          if(tag==='clasp'){
            if(u>.016||abs(dy)>.015||u<.003&&dy<0)return brass
            c=[69,37,25]
          }else{
            c=mix([64,32,21],[143,82,47],.58+.22*up+.11*b)
            if(tag==='keeper')c=abs(y-1.165)>.008?[84,43,24]:[162,96,52]
            else if(abs(u-(back?.013:.021))<.0025&&dash(y+z))c=stitch
            if(!back&&z>.1&&u<.004&&cos((y-1.105)*216)>.52)c=ink
          }
          break
        }
        case 'canvas':case 'pouch':case 'flap':case 'lid':case 'side':{
          y-=.106;z+=.024
          const lid=tag==='lid'||tag==='flap'
          const edge=tag==='side'?min(.066-abs(z+.188),y-.741,abs(y-.836)):
            min(tag==='canvas'?.096-abs(z+.2):(tag==='lid'?.135:.12)-x,
              y-({lid:.937,flap:.807,pouch:.724,canvas:.693}[tag]))
          c=mix([126,86,51],[218,180,122],.54+.18*up+.22*w+.1*b+(lid?.16:0))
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
          const v=y-1.228,d=z+.233
          c=mix([56,73,40],[149,159,89],.49+.26*up+.24*w+.08*g)
          ao=1-.33*clamp(1-abs(x-.091)*29)
          if(x>.231){
            const spiral=cos(248*hypot(v,d)-atan2(v,d))
            c=mix([48,60,33],[129,138,76],.5+.48*spiral)
          }
          break
        }
      }
      const leather=['boot','welt','belt','strap','tab','keeper'].includes(tag)
      return [c,undefined,ao,0,leather ? .5 : .82,.29]
    }
    const mesh=finish('Bridgekeeper Owen',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Reserve one high-density chart for the eyes, brows, smile and beard.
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
      const rise=.005*sin(phase)
      pup.pose.body={pos:[0,rise,0]}
      for(const side of ['L','R']){
        pup.pose['leg'+side]={pos:[0,-rise,0]}
        pup.pose['arm'+side]={rot:[-.8*sin(phase),0,(side==='L'?1:-1)*sin(phase)]}
      }
      pup.pose.head={rot:[1.6*sin(phase),4*sin(phase),0]}
      pup.pose.cloak={rot:[1.6*sin(phase),0,.8*sin(phase)]}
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
    // The arm coordinate follows the 31 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      head:[-.056,.052],cloak:[-.099,.106]
    }
    function influence(name,[x,y]){
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind==='head'?y-py:
        kind.endsWith('arm') ? .86*(py-y)+.51*(abs(x)-abs(px)):py-y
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
  return { id: 'bridgekeeper_owen', name: 'Bridgekeeper Owen', seed: 43, build: seed => build(seed), model: (seed, options = {}) => build(seed, options) }
}
