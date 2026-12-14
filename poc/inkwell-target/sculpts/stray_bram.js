const {unwrap}=require('@shapeshift-labs/ink-studio/cli/glb-uv')
const meadow=require('./meadow')
module.exports=kit=>{
  const {KIT:K}=kit
  const {sin,cos,abs,hypot,min,max,PI,exp,atan2,sign}=Math
  function build(seed,options) {
    const {B,S,V,sweep,loft,oval,stem,finish,bind,mix,clamp}=meadow(kit,seed)
    const tags=K.deform.tags(S),parts={}
    function joint(name,pivot,parent='body') {
      bind(name)
      parts[name]={pivot,parent:name==='body'?undefined:parent,slices:1}
      S.ball(pivot,.06,[1,2,3],{tag:name,res:.029})
    }
    const round=t=>sign(t)*abs(t)**.29
    const box=(tag,rows,warp=p=>p)=>sweep(tag,8,rows,([y,w,d,x=0,z=0],a)=>
      warp([x+w*round(sin(a)),y,z+d*round(cos(a))]))

    const emblems=new Set()
    // The bevel follows the curve of the bandana or the pocket.
    function crown(cx,cy,cz,size,tilt,slope){
      const outline=[[-.82,-.62],[.82,-.62],[1,.49],[.4,.13],[.04,.83],[-.42,.13],[-1,.54]]
      sweep({cx,cy,size,tilt,outline},7,[[1.12,-.017],[1.12,.004],[.98,.011],[.83,.014]],([k,d],a,i,j)=>{
        const [u,v]=outline[j],x=size*k*(u-tilt*v)
        const p=[cx+x,cy+size*k*(v+tilt*u),cz+d-slope*x-2.8*x*x]
        emblems.add(p)
        return p
      })
    }
    joint('body',[0,.73,0])
    loft('shirt',24,[[.7,.232,.166],[.807,.249,.19],[.842,.247,.183],
      [.928,.222,.164],[1.083,.24,.163],[1.162,.214,.135],[1.212,.123,.114]],
      ([x,y,z],a)=>[x,y,z+.004*cos(12*a+13*y)])
    loft('skin',18,[[1.097,.086,.115,0,.039],[1.176,.113,.139,0,.018],[1.26,.129,.121],[1.31,.112,.105]])
    for(const s of [-1,1])stem('placket',8,[[s*.003,1.078,.161,.007],[s*.026,1.147,.162,.012],
      [s*.053,1.19,.14,.016],[s*.093,1.208,.097,.022]])
    const opening=y=>.092+.123*abs(y-.97)+.29*max(0,y-1.11)
    sweep('vest',36,[[.593,.269,.188],[.617,.284,.203],[.734,.253,.18],
      [.831,.275,.203],[.947,.271,.195],[1.073,.283,.189],[1.151,.29,.161],[1.197,.304,.134],[1.249,.185,.119]],
      ([y,w,d],a,i,j)=>{
        const edge=Math.asin(opening(y)/w),angle=edge+(2*PI-2*edge)*clamp((j-1)/33)
        const hem=i<2?.049*sin(angle)**2:0
        const fray=i>=5&&i<=7?.012*sin(j*4+i)*sin(angle)**8:0
        return [(w+fray)*sin(angle),y+hem+fray,j===0||j===35?.087:d*cos(angle)]
      })
    loft('collar',24,[[1.176,.185,.139],[1.232,.197,.154],[1.306,.152,.136]],
      ([x,y,z],a)=>[x,y-.127*max(0,cos(a))**3,z-.016])
    for(const s of [-1,1]){
      sweep('lapel',8,[[1.146,.208,.142,.008],[1.19,.156,.176,.059],[1.225,.162,.144,.057],
        [1.263,.147,.087,.039],[1.277,.124,.013,.028]],([y,x,z,w],a,i)=>{
        const u=round(sin(a))
        return [s*x+w*u,y-(i===1?.025*s*u:0),z+.014*round(cos(a))-.43*s*w*u]
      })
      sweep('fray',9,[[1.042,.242,.107,.019],[1.09,.239,.121,.03],[1.14,.239,.123,.023],
        [1.19,.249,.09,.037],[1.221,.223,.041,.028]],([y,x,z,w],a)=>{
        const u=w*round(sin(a))
        return [s*x+u,y-.21*s*u,z+.014*round(cos(a))-.36*s*u]
      })
      box('pocket',[[1.011,.058,.009,s*.174,.156],[1.031,.068,.015,s*.174,.153],
        [1.135,.067,.014,s*.174,.139]],([x,y,z])=>[x,y+.31*abs(x-s*.174),z-.55*(abs(x)-.174)])
      stem('welt',6,[[s*.199,.858,.143,.011],[s*.231,.919,.111,.015]])
    }
    crown(.174,1.089,.167,.045,-.22,.55)
    loft('belt',32,[[.692,.258,.19],[.701,.273,.207],[.715,.276,.21],[.78,.276,.21],[.79,.272,.207],[.796,.255,.19]])
    box('buckle',[[.68,.058,.017,0,.208],[.694,.076,.022,0,.208],
      [.795,.076,.022,0,.208],[.81,.058,.017,0,.208]])
    stem('gold',6,[[-.066,.745,.231,.009],[-.016,.745,.233,.008]])
    for(const s of [-1,1])box('keeper',[[.689,.016,.016,.16*s,.163],[.796,.016,.016,.16*s,.163]],
      ([x,y,z])=>[x,y,z-.6*(abs(x)-.16)])

    // One continuous leather sling passes over the right shoulder.
    stem('strap',12,[[.287,.714,-.151,.036,.014],[.187,.804,-.151,.04,.015],
      [.047,.963,-.198,.039,.016],[-.098,1.139,-.158,.039,.015],[-.161,1.232,-.108,.04,.019],
      [-.17,1.257,.003,.04,.021],[-.174,1.205,.117,.04,.018],[-.152,1.159,.157,.041,.016],[-.122,1.121,.189,.041,.017],
      [-.06,1.047,.19,.04,.018],[.054,.931,.193,.04,.017],[.187,.802,.186,.041,.019],
      [.284,.72,.139,.039,.02],[.318,.68,.053,.036,.018]])
    const clasp=([x,y,z])=>[-.047+.739*x-.674*y,1.034+.674*x+.739*y,.212+z]
    box('clasp',[[-.057,.042,.012],[-.046,.055,.015],[.047,.055,.015],[.057,.042,.012]],clasp)
    stem('gold',6,[clasp([-.047,.008,.017]).concat(.007),clasp([-.004,.008,.018]).concat(.006)])
    box('keeper',[[-.091,.046,.018],[-.058,.046,.018]],clasp)

    joint('bag',[.311,.762,-.067])
    const bag=([u,v,d])=>[.31+.39*u+.921*d-.114*v,.649+v-.094*u+.107*d,-.102-.921*u+.39*d]
    box('bag',[[-.164,.14,.066],[-.144,.174,.092],[-.075,.183,.101],
      [.104,.165,.086],[.137,.143,.069]],bag)
    box('flap',[[-.021,.14,.041,0,.069],[.002,.172,.049,0,.067],
      [.11,.168,.063,0,.046],[.15,.148,.059,0,.025]],([u,v,d])=>bag([u,v+.79*u*u,d]))
    box('tab',[[-.109,.019,.012,0,.104],[-.09,.036,.012,0,.107],
      [.061,.033,.013,0,.115]],bag)
    box('catch',[[-.062,.041,.011,0,.131],[.002,.041,.012,0,.131]],bag)
    box('gusset',[[-.119,.028,.068,-.149],[.097,.031,.073,-.149]],bag)
    box('tab',[[.003,.018,.032,-.18],[.112,.023,.032,-.179]],bag)
    oval('gold',bag([-.204,.032,0]),[.014,.014,.014],6,3)

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.247,1.119,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('shirt',[[.211,1.17,0,.073],[.24,1.148,0,.103],[.263,1.125,0,.114],
        [.29,1.079,0,.118],[.302,1.044,0,.111],[.321,1.017,0,.114],[.346,.956,0,.096]],14)
      arm('roll',[[.304,1.032,0,.105],[.314,1.017,0,.119],[.324,1.002,0,.125],
        [.345,.97,0,.122],[.356,.951,0,.115],[.36,.944,0,.101]],14)
      joint('forearm'+side,[s*.399,.866,0],'arm'+side)
      arm('skin',[[.336,.992,0,.09],[.37,.918,0,.094],[.399,.866,0,.09],
        [.422,.825,.008,.089],[.459,.765,.03,.073],[.477,.714,.051,.059,.068],
        [.49,.679,.064,.067,.081],[.497,.644,.071,.069,.088],[.499,.618,.074,.062,.085],
        [.497,.597,.076,.049,.07]],16)
      arm('finger',[[.465,.674,.101,.039],[.443,.65,.138,.033],[.43,.628,.152,.029],
        [.427,.608,.158,.025],[.429,.598,.159,.019],[.431,.592,.159,.011]])
      for(let i=0;i<4;i++){
        const z=.139-.042*i,y=.526+.007*(i-1)**2,knuckle=.526-.006*i
        arm('finger',[[knuckle-.012,.64,z,.037,.025],[knuckle,.609,z,.038,.024],
          [knuckle+.003,y+.052,z,.03,.022],[knuckle-.003,y+.028,z,.027,.021],
          [knuckle-.015,y+.011,z,.022,.019],[knuckle-.03,y+.004,z,.016,.016],
          [knuckle-.037,y+.005,z,.009,.01]],8)
      }
      joint('leg'+side,[s*.15,.653,0])
      joint('shin'+side,[s*.161,.424,.008],'leg'+side)
      loft('pants',16,[[.265,.094,.101,.162*s],[.305,.112,.12,.162*s],[.346,.129,.137,.167*s],
        [.383,.115,.136,.162*s,.01],[.428,.121,.142,.16*s,.011],[.487,.136,.149,.153*s],[.536,.136,.151,.144*s],
        [.615,.137,.161,.118*s],[.745,.12,.17,.117*s]],([x,y,z],a,i)=>{
          // Turn each thigh into half of the waistband, with the inner return hidden at the fly.
          if(i>=7){
            const t=clamp(.46+.6*Math.asin(s*sin(a)))
            return [s*(.278*sin(1.52*t)-.018),y,sign(z)*(.16+(i-7)*.01)*cos(1.52*t)*clamp(abs(cos(a))*1.42)]
          }
          const fold=i>0&&i<5?.013*cos(3*a+i*2+s)*(1-.84*max(0,cos(a))):0
          return [x+fold*sin(a),y+fold,z+.4*fold]
        })
      box('patch',[[.355,.048,.009,s*.178,.152],[.366,.056,.011,s*.178,.152],[.461,.055,.014,s*.178,.157]],
        ([x,y,z])=>[x,y+.16*(abs(x)-.178),z-3.7*(abs(x)-.157)**2])
      if(s<0){
        box('cargo',[[.414,.022,.058,-.27],[.429,.029,.066,-.27],[.548,.03,.07,-.27]])
        box('cargo',[[.507,.028,.064,-.281],[.523,.034,.073,-.281],[.567,.026,.07,-.275]])
      }
      const boot=(tag,rows)=>loft(tag,18,rows,([x,y,z],a,i)=>{
        const slit=tag==='cuff'&&i<2?.041*max(0,cos(a))**48:0
        return [x+s*(.165+.237*z),y+slit,z]
      })
      boot('sole',[[0,.112,.168,0,.056],[.012,.123,.181,0,.056],[.043,.123,.181,0,.056],[.05,.117,.174,0,.056]])
      boot('boot',[[.038,.117,.175,0,.057],[.075,.118,.172,0,.056],[.106,.113,.165,0,.051],[.131,.101,.142,0,.04],
        [.158,.089,.11,0,.012],[.183,.095,.109],[.199,.088,.1],[.273,.105,.113]])
      boot('cuff',[[.202,.107,.112],[.213,.123,.129],[.236,.117,.124],[.277,.115,.119],[.293,.12,.124],[.306,.104,.11]])
    }

    joint('head',[0,1.238,0])
    const portrait=new Set()
    loft('face',40,[[1.242,.043,.067,0,.063],[1.248,.079,.1,0,.057],
      [1.262,.114,.129,0,.048],[1.283,.147,.154,0,.039],[1.313,.17,.175,0,.033],
      [1.334,.185,.184,0,.031],[1.354,.193,.187,0,.028],[1.374,.198,.186,0,.025],
      [1.399,.2,.184,0,.022],[1.426,.199,.185,0,.018],[1.454,.197,.186,0,.015],
      [1.478,.196,.187,0,.014],[1.503,.198,.19,0,.014],[1.551,.2,.19,0,.013],
      [1.63,.187,.17],[1.683,.128,.13]],([x,y,z])=>{
        const cheek=exp(-((abs(x)-.121)**2/.0028+(y-1.387)**2/.0016))
        const eye=exp(-((abs(x)-.081)**2/.0013+(y-1.469)**2/.001))
        const lip=exp(-((y-1.35-1.7*x*x)**2/.00024+x*x/.0064))
        const p=[x,y,z+clamp(z*8)*(.026*cheek+.018*eye+.012*lip)]
        if(z>.07)portrait.add(p)
        return p
      })
    loft('nose',20,[[1.381,.019,.019,0,.216],[1.388,.039,.033,0,.22],
      [1.399,.052,.044,0,.222],[1.414,.053,.046,0,.222],[1.43,.046,.043,0,.218],
      [1.442,.032,.031,0,.211],[1.46,.019,.015,0,.184]])
    oval('hair',[0,1.521,-.046],[.208,.208,.18],20,8)
    for(const s of [-1,1]){
      oval('ear',[s*.196,1.433,.012],[.045,.067,.047],14,7,
        ([x,y,z])=>[x+.17*s*(y-1.433),y,z])
      const h=1.53+s*.005
      stem('brow',10,[[s*.028,h+.009,.201,.007],[s*.035,h+.002,.203,.015,.011],
        [s*.054,h+.004,.203,.018,.014],[s*.081,h+.012,.191,.02,.014],
        [s*.103,h+.013,.181,.019,.013],[s*.124,h+.008,.166,.015,.011],
        [s*.141,h-.001,.149,.01,.008],[s*.151,h-.01,.136,.004]])
      stem('hair',9,[[s*.165,1.564,.072,.05],[s*.184,1.508,.071,.034],
        [s*.184,1.466,.08,.023],[s*.176,1.439,.085,.01]])
      for(let i=0;i<5;i++){
        const a=1.88+i*.28,lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.036,w]
        stem('hair',7,[lock(a,1.499,.134,.06),lock(a,1.454,.17,.057),lock(a,1.42,.183,.055),
          lock(a-.04,1.382,.187,.046),lock(a-.12,1.353,.189,.032),lock(a-.23,1.327+.016*sin(i*3.8+s),.198,.009)])
      }
    }
    const dip=a=>.045*(cos(a)-1)+.009*sin(2*a+.4)
    loft('band',36,[[1.578,.202,.206],[1.586,.216,.221],[1.599,.22,.225],
      [1.611,.215,.221],[1.637,.218,.221],[1.66,.224,.224],[1.679,.222,.223],
      [1.708,.202,.208]],([x,y,z],a,i)=>[x,y+dip(a)+.005*sin(3*a+i*.6),z-.012-.017*max(0,-cos(a))**2])
    crown(.094,1.639,.189,.056,-.31,.51)
    oval('knot',[.008,1.521,-.289],[.052,.056,.049],14,6)
    stem('tail',10,[[.033,1.517,-.274,.032,.025],[.09,1.493,-.276,.046,.023],
      [.144,1.465,-.26,.051,.021],[.197,1.427,-.235,.045,.019],[.239,1.397,-.204,.039,.015],
      [.282,1.38,-.178,.026,.013],[.322,1.389,-.159,.007,.007]])
    stem('tail',10,[[-.003,1.512,-.281,.032,.018],[-.037,1.467,-.285,.046,.02],
      [-.073,1.439,-.28,.048,.021],[-.094,1.398,-.264,.044,.017],
      [-.096,1.355,-.25,.033,.014],[-.118,1.308,-.226,.009,.008]])
    // Round each bend before sweeping the lock. Keep its path for the painted strands.
    function tuft(rows){
      const curve=[rows[0]]
      for(let i=1;i<rows.length;i++){
        curve.push(mix(rows[i-1],rows[i],.3),mix(rows[i-1],rows[i],.7))
      }
      const [x,y,z]=rows.at(-1)
      curve.push([x,y,z,.007])
      stem(curve,9,curve)
    }
    oval('hair',[0,1.659,-.034],[.213,.128,.202],22,7)
    for(const s of [-1,1]){
      tuft([[s*.063,1.678,-.052,.079],[s*.153,1.682,-.104,.078],
        [s*.204,1.635,-.119,.051],[s*.226,1.607,-.123,.009]])
      tuft([[s*.027,1.712,-.062,.073],[s*.053,1.696,-.158,.084],
        [s*.089,1.648,-.199,.061],[s*.116,1.594,-.215,.006]])
      tuft([[s*.057,1.716,-.036,.064],[s*.147,1.731,-.021,.053],
        [s*.189,1.722,.022,.03],[s*.219,1.747,.042,.006]])
      tuft([[s*.114,1.702,.043,.064],[s*.171,1.681,.092,.056],
        [s*.211,1.65,.082,.034],[s*.23,1.608,.066,.006]])
    }
    tuft([[.081,1.719,.056,.053],[.022,1.759,.102,.052],
      [-.082,1.776,.125,.032],[-.105,1.817,.129,.007]])
    tuft([[.096,1.69,.06,.041],[.122,1.735,.079,.036],[.117,1.77,.082,.023],[.091,1.794,.088,.007]])
    tuft([[.047,1.722,.087,.054],[-.035,1.742,.123,.052],
      [-.114,1.714,.148,.045],[-.159,1.684,.156,.031],[-.174,1.638,.15,.005]])
    tuft([[.042,1.725,.111,.042],[-.015,1.739,.17,.045],[-.072,1.714,.202,.042],
      [-.109,1.674,.217,.032],[-.123,1.63,.211,.009]])
    tuft([[.078,1.704,.122,.04],[.035,1.726,.181,.042],[-.023,1.705,.218,.026],[-.059,1.668,.221,.007]])
    tuft([[.043,1.694,.092,.051],[.084,1.716,.143,.046],[.122,1.71,.163,.031],[.146,1.688,.16,.008]])
    tuft([[.068,1.696,.091,.053],[.129,1.706,.115,.05],[.175,1.674,.128,.034],[.201,1.635,.119,.007]])

    const ink=[52,24,22],seam=[172,124,73],cream=[210,186,150]
    const gold=[[188,134,56],[.02,.01,.001],1,.55,.39,.14]
    function paint(tag,[X,y,z],n,w,b,g) {
      const x=abs(X),up=n[1],a=atan2(X,z),dash=t=>cos(252*t)>.02
      let c,ao=1
      if(Array.isArray(tag)||tag==='hair'){
        let strand=36*atan2(X,z+.045)+12*y,along=.7
        if(Array.isArray(tag)){
          let distance=Infinity
          for(let i=1;i<tag.length;i++){
            const start=tag[i-1],axis=V.sub(tag[i],start),v=V.sub([X,y,z],start)
            const t=clamp(V.dot(v,axis)/V.dot(axis,axis)),d=V.sub(v,V.mul(axis,t))
            const r=V.dot(d,d)
            if(r>=distance)continue
            distance=r
            const across=V.norm(V.cross(axis,[0,0,1]))
            along=(i-1+t)/(tag.length-1)
            strand=V.dot(d,across)*185+2.2*along
          }
        }
        const ridge=sin(strand+2*w)+.26*cos(2.6*strand+.5*g)
        const shine=exp(-((along-.56+.05*ridge)**2/.017))
        c=mix([62,31,22],[174,113,60],.355+.21*up+.102*ridge+.24*shine+.042*b)
        return [c,undefined,1-.32*clamp((1.56-y)*6),0,.57,.19]
      }
      if(typeof tag==='object'){
        const {cx,cy,size,tilt,outline}=tag
        const scale=size*(1+tilt*tilt)
        const u=(X-cx+tilt*(y-cy))/scale,v=(y-cy-tilt*(X-cx))/scale
        let edge=Infinity
        for(let i=0;i<outline.length;i++){
          const [x0,y0]=outline[i],[x1,y1]=outline[(i+1)%outline.length]
          const dx=x1-x0,dy=y1-y0
          const t=clamp(((u-x0)*dx+(v-y0)*dy)/(dx*dx+dy*dy))
          edge=min(edge,hypot(u-x0-t*dx,v-y0-t*dy))
        }
        if(n[2]<.35||abs(u)>1.01||v<-.63)return [[79,42,23],undefined,1,.18,.6,.12]
        if(edge<.06)return [[236,181,83],undefined,1,.44,.37,.12]
        if(edge<.13)return [[136,80,32],undefined,1,.42,.42,.12]
        return [[196,143,63],undefined,1,.47,.39,.13]
      }
      switch(tag){
        case 'face':{
          c=mix([208,130,87],[220,151,111],(y-1.236)*8.6)
          c=mix(c,[226,97,71],.51*exp(-((x-.132)**2/.0023+(y-1.394)**2/.0012)))
          if(z>.08){
            const dx=x-.08,dy=y-1.469,u=dx/.044,v=(dy-.07*dx)/.037
            const r=hypot(u*(1+.066*v),v*(v<0?1.24:1))
            c=mix(c,[144,66,43],(1.44-r)*1.35)
            if(r<1){
              const q=(dx+.005)/.031,p=(dy-.001)/.033,iris=hypot(q,p)
              let eye=mix([243,233,212],[157,102,77],(v-.26)*1.08)
              if(iris<1){
                eye=mix([60,29,16],[191,113,44],.11-.77*p+.069*sin(22*atan2(q,p)))
                eye=mix(eye,ink,(iris-.82)*6)
                eye=mix(eye,[21,12,12],(.719-hypot(q,p-.05))*18)
                if(hypot(sign(X)*(dx+.005)+.011,dy-.013)<.0074||
                  hypot(sign(X)*(dx+.005)-.012,dy+.009)<.0038)
                  return [[255,255,252],[.57,.52,.46],1,0,.17,0]
              }
              return [eye,undefined,1,0,.24,0]
            }
            if(v>-.29&&r<1.09+.106*v)c=ink
            const lip=y-1.35-1.72*x*x-.068*X,smile=1-(X/.102)**2
            c=mix(c,[130,57,40],.44*exp(-((x-.097)**2/.00012+lip**2/.00009)))
            if(smile>0&&lip<.005&&lip>-.038*smile-.002){
              c=[72,26,21]
              if(lip<-.004&&lip>-.029*smile&&smile>.15)
                c=mix([250,236,213],[152,86,65],.51-.51*smile+15*(lip+.018))
              else if(lip<-.033*smile&&x<.058)c=[167,65,53]
            }
            if(hypot(x-.1,lip-.002)<.005)c=[105,44,28]
            c=mix(c,[132,55,34],.58*exp(-((x-.102+.45*lip)**2/.000019+lip**2/.00017)))
            if(smile>0)c=mix(c,[251,186,133],.56*smile*exp(-((lip+.04*smile+.01)**2/.000018)))
            ao-=.32*exp(-(x*x/.0016+(y-1.383)**2/.00012))
          }
          ao-=.36*clamp((y-1.511)*14)+.14*clamp((x-.14)*17)
          return [c,undefined,ao,0,.66,.12]
        }
        case 'brow':return [mix([55,25,16],[110,60,32],.32+.4*up+.18*sin(333*x+80*y)),undefined,.94,0,.62,.25]
        case 'ear':{
          const r=hypot((x-.68*z-.186)/.034,(y-1.441)/.045)
          return [mix([216,138,97],[142,58,37],(1-r)*1.64+.2*cos(8*r)),undefined,1,0,.65,.09]
        }
        case 'nose':{
          c=mix([181,79,53],[228,142,100],.53+.38*up)
          c=mix(c,[113,47,31],(1.3-hypot((x-.026)/.007,(y-1.394)/.004))*1.35)
          return [c,undefined,1,0,.56,.12]
        }
        case 'skin':case 'finger':
          c=mix([175,84,56],[223,149,105],.71+.24*up+.12*sin(y*22))
          ao=y>1.05?.68:1-.29*clamp(1-abs(y+.47*(x-.35)-.959)*26)
          if(tag==='finger'){
            ao-=.15*clamp((y-.57)*15)
            if(z>.174&&hypot((x-.428)/.015,(y-.613)/.013)<1)c=[225,155,117]
          }
          else if(y<.72)c=mix(c,[228,117,73],.38*clamp((.72-y)*12))
          return [c,undefined,ao,0,.65,.12]
        case 'band':case 'tail':case 'knot':{
          const angle=atan2(X,z+.012),f=y-dip(angle)
          const stripe=tag==='band'?angle+3.2*(f-1.64):14*(y+X)+3*z
          const teal=sin(stripe*2-.6)+.72*cos(3*stripe+2.5)+.71*b+.23*g<-.47
          const fold=tag==='knot'?cos(178*X+22*y):sin(144*f+2*sin(3*angle)+w)
          c=mix(teal?[30,49,53]:[54,30,48],teal?[68,120,110]:[125,72,90],
            .46+.19*up+.16*fold+.18*b)
          if(tag==='band'){
            ao-=.35*clamp((f-1.66)*19)
            if(f<1.598)c=mix(c,[40,23,41],.68)
          }
          break
        }
        case 'gold':return gold
        case 'placket':return [mix([168,132,90],cream,.74+.27*up),undefined,.91,0,.81,.27]
        case 'shirt':case 'roll':{
          const crease=y+.38*(x-.34)+.07*z
          c=mix([157,112,76],cream,.88+.25*up+.14*cos(86*crease+3*w))
          if(x<.18){
            ao-=.34*clamp((x-.061)*24)+.24*clamp((.855-y)*18)
            const neck=.49*(y-1.075)
            if(y>1.075&&x<neck+.006)c=x<neck?[194,120,85]:[157,111,80]
          }else if(tag==='roll'){
            const rim=y+.58*(x-.35)
            c=mix([148,110,78],cream,.87+.19*up-.52*exp(-((rim-.999)**2/.000037)))
          }
          break
        }
        case 'fray':case 'vest':case 'pocket':case 'lapel':case 'collar':case 'welt':{
          const hem=y-.593-.63*x*x,edge=x-opening(y),flap=y-1.011-.31*abs(x-.174)
          c=mix([48,32,42],[101,78,83],.52+.32*up+.35*w+.24*b)
          if(tag==='fray'){
            if(abs(x-.234)<.004&&dash(y))c=seam
          }else if(tag==='vest'){
            ao-=.32*clamp(1-abs(y-.748)*12)+.35*clamp(1-abs(X+1.02*(y-.981))*13)
            if(y>1.044&&x>.229&&abs(x-.24)<.008&&dash(y+z))c=seam
            if(hem<.012||z>0&&edge<.009)c=[39,25,35]
            else if(abs(hem-.026)<.005&&dash(a*.25)||z>0&&abs(edge-.022)<.0045&&dash(y))c=seam
          }else if(tag==='pocket'){
            if(flap<.011)c=[45,25,32]
            else if(abs(flap-.022)<.005&&dash(x)||abs(x-.174)>.052&&dash(y))c=seam
          }else if(tag==='lapel'){
            const edge=y-1.146+.82*(x-.208)
            c=mix([43,31,43],[96,74,82],.59+.21*up+.24*w)
            if(edge<-.004)c=[40,27,35]
            else if(edge<.005)c=[125,93,76]
          }else c=mix(c,[121,89,79],.1+.2*up)
          break
        }
        case 'pants':case 'cargo':{
          c=mix([57,49,35],[112,111,70],.5+.27*up+.19*w+.14*b+.085*sin(71*y+23*x+5*w))
          ao-=.24*clamp((y-.56)*9)+.32*clamp((.353-y)*20)+.12*clamp((.082-x)*11)*clamp((.61-y)*13)
          if(z>.11&&x<.052&&y>.559){
            if(abs(X+.011)<.004||X>-.011&&abs(hypot(X+.011,max(0,.627-y))-.045)<.003)c=[67,54,32]
          }
          if(tag==='cargo'&&y>.503)c=y<.515?[45,35,26]:[115,106,57]
          if(z<0&&X<0&&y<.635&&abs(x-.147)<.062&&y>.551+.18*abs(x-.147)){
            c=y<.56+.18*abs(x-.147)?[66,50,30]:[108,90,56]
          }
          break
        }
        case 'patch':{
          const u=x-.178,v=y-.409-.16*u,d=max(abs(u),abs(v))
          c=mix([82,56,37],[129,93,60],.51+.35*w+.18*b)
          if(d>.045)c=[73,46,29]
          if(d>.037&&cos(142*(abs(u)>abs(v)?v:u))>.64)c=[153,110,68]
          break
        }
        case 'sole':c=y<.032?[49,30,26]:[104,60,37];break
        case 'boot':case 'cuff':{
          const u=x-.165-.237*z
          c=mix([57,32,26],[142,82,50],.43+.21*up+.22*w+.11*b+.88*z)
          if(tag==='cuff'){
            const v=y-.208-.041*max(0,cos(atan2(u,z)))**48
            if(v<.009||y>.286)c=[77,38,24]
            else if(v<.018&&dash(x+z))c=seam
          }else{
            const toe=z-.151-.67*u*u
            if(abs(toe)<.004||abs(y-.161+.24*u)<.004)c=[75,38,23]
            if(abs(y-.142+.21*u)<.006)c=mix(c,[161,94,53],.32)
            if(toe>.008)c=mix(c,[193,118,65],.21)
            ao-=.42*clamp((y-.166)*26)
          }
          break
        }
        case 'bag':case 'flap':case 'gusset':{
          const u=.39*(X-.31)-.921*(z+.102)+.045*(y-.649)
          const d=.921*(X-.31)+.39*(z+.102)+.105*(y-.649)
          const v=y-.649+.094*u-.107*d-.79*u*u
          c=mix([94,59,37],[176,131,82],.64+.23*up+.22*w+.15*b)
          if(tag==='flap'){
            const edge=min(v+.021,.169-abs(u))
            if(edge<.01)c=[101,56,30]
            else if(edge<.022&&dash(u+v))c=[230,179,102]
          }else{
            ao-=.34*clamp(1-abs(v+.024)*22)
            if(abs(u)>.144||v<-.141)c=mix(c,[84,41,22],.47)
          }
          break
        }
        case 'buckle':case 'clasp':case 'catch':{
          const u=.739*(X+.047)+.674*(y-1.034),v=.739*(y-1.034)-.674*(X+.047)
          const frame=tag==='buckle'?((x/.054)**6+((y-.745)/.044)**6)**(1/6):
            tag==='clasp'?((u/.038)**6+(v/.039)**6)**(1/6):
            max(abs(.39*(X-.31)-.921*(z+.102)+.045*(y-.649))/.025,abs(y-.634)/.021)
          if(frame>1.28)return [[95,55,27],undefined,1,.43,.49,.17]
          if(frame>1)return gold
          c=frame>.87?[60,32,21]:[101,55,32]
          if(tag==='buckle'&&hypot(X-.033,y-.745)<.008)c=[45,25,19]
          break
        }
        case 'strap':case 'tab':case 'belt':case 'keeper':{
          c=mix([67,35,23],[143,83,47],.47+.29*up+.41*w+.18*b)
          if(tag==='belt'){
            if(abs(y-.745)>.034)c=[70,33,23]
            if(z>0&&hypot(x-.111,y-.745)<.01)c=[39,23,19]
          }
          if(tag==='strap'&&abs(z)>.108){
            const edge=z>0?abs(X+y-.984):abs(X+.89*(y-1.008))
            if(edge>.048)c=[89,42,24]
            else if(edge>.035&&dash(y-X))c=seam
          }
          break
        }
      }
      const leather=['strap','belt','tab','keeper','boot','cuff','sole','bag','flap','gusset'].includes(tag)
      return [c,undefined,ao,0,leather ? .56 : .84,leather ? .32 : .39]
    }
    const mesh=finish('Stray Crown Bram',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Give the face extra pixels in Ink's atlas without scaling the mesh.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const points=face.map(i=>mesh.points[i])
      const [a,b,c]=points,n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)))
      const faceDetail=points.every(p=>portrait.has(p))
      const scale=faceDetail ? 3.5 : points.some(p=>emblems.has(p)) ? 3 : 1
      normals.push(faceDetail?[0,0,1]:n)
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
      pup.pose.bag={rot:[2*sin(phase),0,1.4*sin(phase)]}
      for(const s of [-1,1]){
        const side=s>0?'L':'R'
        pup.pose['arm'+side]={rot:[s*1.8*sin(phase),0,s*1.3*sin(phase)]}
        pup.pose['forearm'+side]={rot:[-2*sin(phase),0,0]}
      }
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
    // The arm coordinate follows the 29 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      head:[-.056,.052],bag:[-.012,.076]
    }
    function influence(name,[x,y]){
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind==='head'?y-py:
        kind.endsWith('arm') ? .875*(py-y)+.485*(abs(x)-abs(px)):py-y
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
  return {id:'stray_bram',name:'Stray Crown Bram',seed:73,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
