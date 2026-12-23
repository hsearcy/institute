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
    // Tuck the shirt into the waistband.
    loft('shirt',20,[[.766,.15,.111],[.795,.173,.132],[.831,.166,.127],
      [.94,.174,.137],[1.045,.197,.137],[1.112,.17,.094],[1.146,.081,.069]],
      ([x,y,z],a)=>[x,y,z+.006*sin(9*a+12*y)*clamp((.93-y)*9)])
    loft('belt',18,[[.729,.178,.139],[.736,.185,.145],[.784,.182,.141],[.789,.161,.124]])
    box('buckle',[[.728,.032,.009,0,.148],[.735,.042,.013,0,.148],
      [.785,.042,.013,0,.148],[.792,.032,.009,0,.148]])
    oval('skin',[0,1.17,0],[.077,.122,.078],10,4)
    // Draw the front of each fold down to the point of the neckerchief.
    loft('scarf',19,[[1.12,.103,.112],[1.137,.121,.137],[1.155,.125,.141],
      [1.161,.118,.134],[1.179,.13,.139],[1.198,.12,.124],[1.2,.102,.099]],
      ([x,y,z],a,i)=>{
        const drop=max(0,cos(a))**3
        return [x,y-.013-drop*[.116,.093,.073,.065,.05,.04,.038][i]+.009*sin(2*a+i*.56),z+.014+.049*drop*(1-i/6)]
      })
    oval('knot',[-.117,1.17,-.069],[.04,.035,.039],8,4)
    for(const s of [-1,1]){
      stem('tail',8,[[-.119,1.17,-.069,.016,.012],[-.168,1.173+s*.018,-.082,.028,.013],
        [-.209,1.178+s*.036,-.087,.032,.012],[-.25,1.179+s*.046,-.072,.019,.009],
        [-.29+.016*s,1.19+s*.067,-.058,.002,.002]])
      loft('collar',8,[[1.014,.003,.004,.173*s,.12],[1.043,.05,.012,.117*s,.142],
        [1.096,.06,.017,.098*s,.137],[1.135,.041,.019,.102*s,.08],[1.153,.022,.019,.089*s,0]],
        ([x,y,z])=>[x,y,z-1.68*x*x+.023])
      // Follow the curve of the shirt with a pleated pocket and overlapping flap.
      const pocket=(tag,rows)=>sweep(tag,8,rows,([y,w,d],a)=>{
        const x=s*.098+w*round(sin(a))
        return [x,y+.004*abs(sin(a)),d+.009*round(cos(a))-2.14*x*x]
      })
      pocket('pocket',[[.905,.03,.134],[.913,.042,.14],[.996,.042,.14]])
      pocket('cover',[[.965,.032,.149],[.973,.043,.15],[1.009,.043,.145]])
      stem('loop',6,[[s*.098,.728,.122,.012,.009],[s*.098,.791,.122,.012,.009]])
      // Field pouches sit clear of the arm and above the cargo pockets.
      box('field',[[.673,.035,.023,s*.158,.09],[.686,.048,.036,s*.158,.091],
        [.763,.046,.037,s*.156,.092],[.779,.04,.028,s*.156,.092]],8)
      box('cap',[[.721,.037,.012,s*.158,.128],[.745,.049,.017,s*.158,.124],
        [.78,.045,.018,s*.156,.112]],8)
    }
    // Follow the shoulder and the pocket flaps, then turn around the belt to the pack.
    stem('sling',8,[[-.13,1.06,-.16,.03,.016],[-.14,1.13,-.074,.032,.014],
      [-.149,1.146,.009,.033,.014],[-.158,1.119,.082,.032,.014],
      [-.126,1.079,.104,.033,.013],[-.055,1.012,.157,.032,.012],
      [0,.957,.159,.033,.012],[.054,.903,.149,.033,.012],[.113,.844,.115,.032,.012],
      [.155,.801,.087,.032,.014],[.179,.794,.018,.031,.014],[.17,.79,-.12,.03,.014]])
    for(const [x,y,z] of [[-.042,.999,.17],[.012,.945,.171],[.072,.884,.152]])
      oval('brass',[x,y,z],[.009,.009,.007],6,3)
    // Bind the entire load to the cloak pivot.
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
        [.835,.043,.076,s*.178,-.188],[.875,.038,.073,s*.178,-.188],[.902,.03,.058,s*.178,-.188]],8)
      for(const [h,d] of [[.796,-.363],[.954,-.329]]){
        const x=s*.076
        box('tab',[[h-.057,.01,.006,x,d+.019],[h-.046,.017,.009,x,d+.012],
          [h-.017,.018,.009,x,d+.006],[h+.018,.018,.009,x,d-.005],
          [h+(h>.9?.116:.08),.019,.009,x,d+.01]],6)
        box('clasp',[[h-.021,.023,.009,x,d-.014],[h+.021,.023,.009,x,d-.014]],6)
      }
      stem('strap',12,[[s*.073,1.122,-.209,.077],[s*.109,1.122,-.209,.078]])
    }
    stem('bedroll',16,[[-.234,1.122,-.209,.065],[-.225,1.122,-.209,.08],[-.13,1.122,-.209,.07],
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
      // Flatten the inner thigh above the crotch so both halves meet along the fly.
      joint('shin'+side,[s*.116,.396,.008],'leg'+side)
      loft('pants',16,[[.215,.059,.063,.121*s],[.248,.073,.071,.121*s],[.266,.087,.086,.121*s],
        [.29,.079,.081,.12*s],[.339,.092,.085,.119*s],[.37,.085,.087,.118*s,.004],
        [.397,.089,.098,.116*s,.009],[.45,.098,.103,.114*s],[.49,.104,.108,.11*s],[.568,.102,.111,.105*s],
        [.61,.103,.12,.098*s],[.683,.097,.138,.093*s],[.753,.082,.114,.079*s]],
        ([x,y,z],a)=>{
          const inside=-s*sin(a),t=clamp((y-.568)/.042)
          const depth=inside>.9?2.59:inside>.7?1.37:inside>0?1.02:1
          return [x-s*(inside>.9?.004*t:0),y+.009*sin(2*a+y*51)*clamp((.5-y)*11),z*(1+t*(depth-1))]
        })
      bind('leg'+side)
      // Turn the cargo pocket toward the front seam.
      loft('cargo',10,[[.5,.045,.014],[.514,.065,.023],[.622,.064,.022],[.644,.055,.015]],
        ([x,y,z])=>[s*(.188+.13*(.62-y)+.8*z)+.6*x,y-.13*s*x,.055+.6*z-s*.8*x])
      bind('shin'+side)
      // Rotate the toe out. Keep the tread flat in the bind pose.
      const shoe=(u,y,v)=>[s*(.121+.19*v)+.982*u,y,.982*v-s*.19*u]
      function boot(tag,rows){
        sweep(tag,tag==='welt'||tag==='tongue'?12:14,rows,([y,w,d,z=0],a)=>{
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
    joint('head',[0,1.162,0])
    const portrait=new Set(),eyes=new Set(),lenses=new Set()
    const pad=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2))
    const front=x=>.02+.187*Math.sqrt(max(0,1-(x/.191)**2))
    loft('face',36,[[1.173,.032,.063,0,.085],[1.18,.052,.085,0,.075],
      [1.194,.079,.11,0,.064],[1.217,.109,.139,0,.048],[1.24,.137,.155,0,.038],
      [1.265,.158,.169,0,.034],[1.287,.176,.177,0,.03],[1.308,.185,.181,0,.027],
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
    loft('nose',13,[[1.287,.009,.011,0,.208],[1.291,.02,.019,0,.212],
      [1.298,.026,.024,0,.213],[1.309,.023,.024,0,.214],[1.318,.02,.019,0,.212],
      [1.335,.014,.012,0,.206],[1.35,.009,.009,0,.201]])
    loft('hair',24,[[1.195,.064,.064,0,-.087],[1.246,.147,.145,0,-.063],
      [1.325,.18,.174,0,-.05],[1.397,.208,.199,0,-.031],[1.477,.222,.218,0,-.013],
      [1.555,.228,.224,0,-.018],[1.613,.213,.205,0,-.017],[1.664,.159,.163,0,-.015],
      [1.681,.077,.081,0,-.01]],([x,y,z],a,i)=>{
        const r=.008*cos(10*a+13*y)+.005*sin(7*a-15*y)
        return [x+r*sin(a),y+max(0,cos(a))**2*([.298,.259,.19,.131,.067,.017][i]||0),z+r*cos(a)]
      })
    for(const s of [-1,1]){
      // Recess the rim in the cheek and wrap the cornea around the head.
      sweep('eye',28,[[.76,-.033],[1.04,-.013],[1,.003],[.91,.006],[.69,.009],[.4,.011],[.16,.012]],
        ([r,d],a,i)=>{
          const u=-r*sin(a),v=r*cos(a),x=s*.085+.049*u
          const p=[x,1.358+.004*s*u+(v>0?.037:.026)*v,front(x)+d]
          if(i>=2)eyes.add(p)
          return p
        })
      stem('brow',7,[[.04,1.428,.005],[.046,1.432,.011],[.068,1.441,.013],
        [.091,1.446,.012],[.112,1.445,.009],[.132,1.437,.006],[.145,1.422,.0015]]
        .map(([x,y,r])=>[s*x,y-.008+.003*s,front(x)+.005,r*.84,r*.66]))
      oval('ear',[s*.185,1.332,.024],[.04,.055,.043],12,6,([x,y,z])=>
        [x+s*.22*(y-1.345)-s*.016*pad(z-.032,y-1.337,.021,.031)*clamp((s*x-.189)*40),y,z-.014*pad(x-s*.198,y-1.34,.017,.03)*clamp(z*22)])
      for(let i=0;i<5;i++){
        const a=1.65+i*.336,tip=1.207+.016*cos(7*a)+.009*s*sin(i)+.046*(1-i/4)
        const lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.038,w]
        const length=1.414-tip
        stem('hair',6,[lock(a,1.414,.144,.038),lock(a+.033,tip+.76*length,.171,.058),
          lock(a+.025,tip+.54*length,.184,.061),lock(a-.008,tip+.32*length,.182,.051),
          lock(a-.042,tip+.13*length,.176,.029),lock(a-.13,tip,.22,.002)])
      }
    }
    // Roll the fringe away from the eyes and break up the silhouette at the temples.
    for(const [x,u,y,d] of [[-.134,-.239,1.459,-.012],[-.048,-.207,1.444,-.002],
      [.033,-.016,1.401,.008],[.097,.025,1.424,-.005],[.13,.222,1.414,-.009]]){
      loft('bang',8,[[y,.003,.004,u],[y+.019,.016,.011,.91*u+.09*x],
        [y+.043,.042,.025,.67*u+.33*x],[1.507,.066,.035,.22*u+.78*x],
        [1.537,.055,.033,x],[1.56,.037,.024,.8*x]],
        ([v,h,z])=>[v,h-.56*v*v,.214-2.78*v*v+z+d-.072*clamp((h-1.48)*15)])
    }
    for(const s of [-1,1])stem('hair',8,[[s*.152,1.469,.065,.043],[s*.177,1.431,.063,.051],
      [s*.179,1.392,.088,.03],[s*.17,1.347,.104,.017],[s*.154,1.303,.121,.002]])

    // Sweep the crown locks across the part, with shorter kicks above the ears.
    for(const [x,y,z,dx,dy,dz,r] of [
      [-.125,1.598,.128,.066,.149,.022,.031],[-.14,1.606,.12,.155,.119,.023,.043],
      [-.082,1.618,.097,.248,.128,-.035,.054],[-.036,1.61,-.016,.172,.108,-.071,.053],
      [.041,1.612,.068,.226,.08,.024,.053],[-.034,1.605,-.064,-.172,.056,-.046,.055],
      [-.057,1.615,.04,-.185,.045,.035,.041],
      ...[-1,1].flatMap(s=>[[.117*s,1.606,.065,.171*s,-.054+.015*s,.006,.045],
        [.143*s,1.59,-.027,.124*s,-.153-.012*s,-.031,.059],[.146*s,1.548,-.1,.109*s,-.16,-.049,.05],
        [.112*s,1.58,-.109,.079*s,-.098,-.122,.066],[.174*s,1.465,.061,.076*s,-.118+.021*s,.015,.033]])
    ]){
      const bend=dy>0 ? .028 : dy>-.09 ? .049 : -.012
      stem('hair',7,[[x,y,z,r*.68],[x+.24*dx,y+.36*dy+.013,z+.3*dz,r],
        [x+.51*dx,y+.61*dy+.005,z+.65*dz,r*.76],
        [x+.78*dx,y+.84*dy-bend*.55,z+.89*dz,r*.35],[x+dx,y+dy,z+dz,.0015]])
    }
    // Angle the band and cups up from the nape to the forehead.
    const bandHeight=z=>1.473+.353*z
    loft('band',28,[[0,.213,.219],[.006,.239,.248],[.053,.239,.248],[.059,.213,.219]],
      ([x,y,z])=>[x,y-.029+bandHeight(z),z-.017])
    stem('bridge',9,[[-.063,1.523,.229,.022],[-.034,1.546,.25,.021],
      [0,1.559,.256,.021],[.034,1.546,.25,.021],[.063,1.523,.229,.022]])
    for(const s of [-1,1]){
      oval('stud',[s*.016,1.555,.275],[.006,.006,.005],4,2)
      box('slider',[[1.473,.016,.026,s*.221,.081],[1.535,.016,.026,s*.221,.081]],8)
      // Both lenses use the same local frame for the bevels and the painted reflections.
      const cup=(u,v,d)=>[s*.101+.928*u+s*.372*(.947*d-.32*v),
        1.55+.947*v+.32*d,.202-s*.372*u+.928*(.947*d-.32*v)]
      sweep('goggle',24,[[.073,-.046],[.089,-.022],[.09,.005],[.083,.019],
        [.074,.021],[.074,.045],[.068,.052],[.058,.052],[.055,.043],[.041,.049],[.018,.055]],
        ([r,d],a,i)=>{
          const p=cup(-r*sin(a),r*cos(a),d)
          if(i>=6)lenses.add(p)
          return p
        })
      for(const u of [-.079,.079])oval('brass',cup(u,-.009,.019),[.008,.008,.008],6,3)
    }

    const brass=[[181,126,61],[.012,.007,.002],1,.53,.39,.15]
    const stitch=[163,105,61],ink=[58,28,24]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.027),up=n[1]
      const dash=t=>sin(t*335)>.04
      let c,ao=1
      switch(tag){
        case 'eye':{
          const dx=x-.085,dy=y-1.358-.004*dx/.049
          const u=dx/.049,v=dy/(dy>0?.037:.026),r=hypot(u,v)
          if(r>.934-.178*v)return [ink,undefined,1,0,.55,.04]
          const q=(X-Math.sign(X)*.08)/.025,p=(y-1.362)/.028,iris=hypot(q,p)
          c=mix([255,250,238],[166,115,97],(v-.34)*1.1)
          if(iris<1){
            c=mix([81,45,20],[238,167,67],.35-.74*p+.068*sin(22*atan2(q,p)))
            c=mix(c,ink,(iris-.81)*5.6)
            c=mix(c,[26,14,14],(.61-hypot(q,(p-.075)*.93))*18)
            if(hypot(q+.35,p-.41)<.195||hypot(q-.35,p+.29)<.106)
              return [[255,255,251],[.6,.58,.53],1,0,.16,0]
          }
          return [c,undefined,1,0,.23,0]
        }
        case 'brow':return [mix(ink,[118,79,37],.74+.34*up),undefined,1,0,.61,.12]
        case 'face':{
          c=mix([225,143,102],[253,192,146],(y-1.178)*9)
          c=mix(c,[246,119,95],.53*pad(x-.119,y-1.306,.048,.032))
          if(z>.093){
            const dx=x-.085,dy=y-1.358
            const r=hypot(dx/.051,(dy-.08*dx)/.044)
            c=mix(c,[166,78,52],.59*clamp((1.32-r)*2.6))
            if(dx>.037&&dx<.052&&abs(dy-.016)<.006*clamp((.052-dx)*110))c=ink
            const t=x/.061,lip=y-1.253-.008*t*t-.018*X
            const gap=.032*max(0,1-t*t)
            c=mix(c,[199,84,61],.6*pad(x,lip+gap,.053,.009))
            c=mix(c,[255,207,154],.57*pad(x,lip+gap+.011,.041,.006))
            c=mix(c,[116,45,29],pad(x-.06,lip,.006,.006))
            if(t<1&&lip<.003&&lip>-gap-.002){
              c=[65,23,22]
              if(lip<-.003&&lip>-.014+.01*t*t&&t<.86)c=mix([255,255,248],[225,183,142],t*t)
              else if(lip<-.021-.019*t*t)c=mix([217,102,91],[152,51,51],t)
            }
            ao-=.2*pad(x,y-1.291,.031,.013)
          }
          ao-=.34*clamp((y-1.382)*11)+.15*clamp((x-.138)*17)+.067*pad(x,y-1.372,.13,.06)
          return [c,undefined,ao,0,.68,.12]
        }
        case 'ear':{
          const inset=hypot((z-.029)/.024,(y-1.336)/.032)
          c=mix([243,158,115],[157,64,42],.72*pad(x-.197,y-1.34,.017,.029)+.72*pad(inset-.65,0,.33,1))
          return [c,undefined,1,0,.66,.12]
        }
        case 'nose':{
          c=mix([233,152,109],[228,122,90],.51*pad(x,y-1.303,.026,.014))
          c=mix(c,[137,60,42],.87*pad(x-.016,y-1.297,.005,.004))
          return [c,undefined,1,0,.61,.12]
        }
        case 'skin':return [[237,166,121],undefined,1-.31*clamp((y-1.118)*14)-.28*clamp(1-abs(y-.88)*23),0,.65,.12]
        case 'hair':case 'bang':{
          const flow=tag==='bang'?193*(X-(X<.09?.88:-.67)*(y-1.46)):
            y>1.58?137*(y-.35*X+1.65*X*X-.31*z):35*(a-.21*sin(17*y+2*a))
          const strand=sin(flow+1.3*w)+.47*sin(2.7*flow+.5*b)
          const glint=exp(-((y-1.414-.024*cos(a*5)-.011*strand)**2/.0007))
          c=mix([121,71,30],[245,208,134],.62+.13*up+.068*strand+.21*glint+.17*b)
          return [c,undefined,1-.22*clamp((1.35-y)*14)-.17*clamp(1-abs(y-bandHeight(z))*16),0,.56,.17]
        }
        case 'band':case 'bridge':{
          const edge=abs(y-bandHeight(z+.017))
          if(tag==='bridge'&&abs(y-1.56+13*x*x)<.011)return brass
          c=mix([61,28,20],[154,84,45],.52+.24*up+.16*b)
          if(tag==='band'&&abs(edge-.02)<.003&&dash(.24*a))c=stitch
          break
        }
        case 'goggle':{
          const h=.372*(x-.101)+.928*(z-.202)
          const u=Math.sign(X)*(.928*(x-.101)-.372*(z-.202)),v=.947*(y-1.55)-.32*h
          const d=.947*h+.32*(y-1.55),r=hypot(u,v)
          if(d<.021&&r>.074){
            c=mix([52,24,19],[139,77,46],.39+.38*up+.14*b)
            if(abs(d-.005)<.0025&&sin(34*atan2(u,v))>0)c=stitch
            return [c,undefined,1,0,.52,.23]
          }
          if(d<.041||r>.054){
            if(d<.026||r<.06||abs(d-.036)<.002)return [[83,43,23],undefined,1,.45,.45,.16]
            return brass
          }
          const shine=pad(u-.016+.81*v,v-.025,.011,.03)
          c=mix([78,42,18],[225,142,40],.43-9*v+.14*b)
          c=mix(c,[255,198,94],.55*pad(u-.005,v+.029,.035,.015))
          c=mix(c,[255,249,217],1.46*shine+.44*pad(u-.025,v-.033,.026,.009))
          return [c,[.024+.42*shine,.01+.34*shine,.003+.24*shine],1,.33,.17,.03]
        }
        case 'stud':return [[96,57,27],undefined,1,.45,.5,.1]
        case 'brass':return brass
        case 'shirt':case 'sleeve':case 'roll':case 'collar':case 'pocket':case 'cover':{
          c=mix([118,87,53],[229,200,156],.54+.14*up+.19*w+.068*cos(70*x+34*y))
          const u=abs(x-.098)
          if(tag==='shirt'){
            ao=1-.28*clamp((.819-y)*32)-.3*clamp((y-1.03)*11)-.31*clamp(1-abs(X+y-.957)*15)*clamp(z*12)
            if(z>0){
              if(y>.979+1.24*x)c=[207,127,79]
              else if(abs(x-.014)<.002)c=[122,78,43]
              if(y<1.034&&hypot(x,(y-.822+.038)%.076-.038)<.009)return brass
              ao-=.24*clamp(1-abs(x-.031)*17)*clamp((y-.929)*14)
              ao-=.18*clamp((.055-u)*80)*clamp((.06-abs(y-.954))*88)
            }
          }else if(tag==='pocket'||tag==='cover'){
            const h=y-3*u*u
            if(tag==='cover'){
              c=mix(c,[253,228,187],.21)
              if(hypot(u,y-.983)<.009)return brass
            }else{
              if(u<.003)c=[148,94,52]
              ao-=.3*clamp((h-.949)*51)
            }
            if(u>.039||abs(h-(tag==='cover'?.966:.907))<.003)c=[138,88,45]
          }else if(tag==='roll'){
            const q=y-.56*(x-.269)
            c=mix(c,[252,226,180],.28)
            ao=1-.3*clamp(1-abs(q-.901)*114)
          }else if(tag==='sleeve')ao=1-.31*clamp((.963-y)*23)
          else{
            const edge=min(y-1.014-.263*(.173-x),.173-.23*(y-1.014)-x)
            c=mix(c,[215,187,138],.19)
            if(abs(edge-.011)<.003)c=[139,95,53]
          }
          break
        }
        case 'scarf':case 'knot':case 'tail':{
          const fold=tag==='scarf'?y-.45*x+.035*z:tag==='tail'?y+.014*sin(38*X):X+.26*y
          c=mix([129,55,11],[237,158,41],.62+.09*up+.127*sin(fold*165)+.18*b)
          if(tag==='scarf')ao-=.23*clamp((y-1.118)*15)
          break
        }
        case 'field':case 'cap':{
          const u=x-.157
          if(tag==='cap'&&hypot(u,y-.739)<.01)return brass
          c=mix([72,35,20],[177,104,52],.39+.2*up+.16*b+(tag==='cap'?.22:0))
          if(abs(abs(u)-.038)<.003&&dash(y))c=stitch
          break
        }
        case 'pants':case 'loop':case 'cargo':{
          c=mix([90,52,31],[175,124,74],.58+.25*up+.09*sin(68*y+32*x+2*w)+.16*w)
          if(tag==='cargo'){
            const u=abs(.6*(x-.188-.13*(.62-y))-.8*(z-.055))
            if(y>.59+3*u*u)c=[177,141,95]
            if(abs(y-.59-3*u*u)<.006||abs(u-.052)<.004||abs(y-.51)<.004)c=[115,78,45]
            if(hypot(u,y-.612)<.009)return brass
          }else if(tag!=='loop'){
            ao=1-.31*clamp((y-.692)*24)-.28*clamp((.285-y)*32)-.22*clamp((.052-x)*18)*clamp((.665-y)*19)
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
        case 'sling':case 'strap':case 'slider':case 'tab':case 'clasp':{
          const u=tag==='sling'?abs(X+y-.957)*.707:tag==='strap'?abs(x-.091):
            tag==='slider'?abs(z-.081):abs(x-.076)
          const dy=y-(tag==='slider'?1.504:y>.89?.954:.796)
          if(tag==='slider'||tag==='clasp'){
            if(u>.016||abs(dy)>(tag==='slider'?.023:.015)||u<.003&&dy<0)return brass
            c=[69,37,25]
          }else{
            c=mix([61,32,24],[168,98,55],.51+.22*up+.22*b+.1*w)
            if(abs(u-(tag==='sling'?.022:.013))<.003&&dash(y+z))c=[203,150,86]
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
          c=mix([119,44,26],[244,133,59],.49+.26*up+.24*w+.08*g)
          ao=1-.33*clamp(1-abs(x-.091)*29)
          if(x>.231){
            const spiral=cos(248*hypot(v,d)-atan2(v,d))
            c=mix([108,45,28],[222,107,55],.5+.48*spiral)
          }
          break
        }
      }
      const leather=['boot','welt','belt','buckle','strap','tab','slider','sling','cap','field','band','bridge'].includes(tag)
      return [c,undefined,ao,0,leather ? .5 : .82,.29]
    }
    const mesh=finish('Canyon Scout',options,paint)
    if(!options)return mesh
    if(mesh.faces.length!==15000)throw new Error('Canyon Scout requires 15000 triangles')
    mesh.closed=true
    // Reserve larger UV islands for the eyes and face.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const points=face.map(i=>mesh.points[i])
      const [a,b,c]=points
      const scale=points.every(p=>eyes.has(p)) ? 5 : points.every(p=>portrait.has(p)) ? 3 :
        points.every(p=>lenses.has(p)) ? 2.4 : 1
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
  return {id:'canyon_scout_m',name:'Canyon Scout',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
