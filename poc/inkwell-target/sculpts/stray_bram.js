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

    // The bevel follows the curve of the bandana or the pocket.
    function crown(cx,cy,cz,size,tilt,slope){
      const outline=[[-.82,-.62],[.82,-.62],[1,.49],[.4,.13],[.04,.83],[-.42,.13],[-1,.54]]
      sweep({cx,cz,slope},7,[[1.14,-.017],[1.14,.001],[.95,.009],[.79,.012]],([k,d],a,i,j)=>{
        const [u,v]=outline[j],x=size*k*(u-tilt*v)
        return [cx+x,cy+size*k*(v+tilt*u),cz+d-slope*x-2.8*x*x]
      })
    }
    joint('body',[0,.73,0])
    loft('pants',16,[[.548,.103,.075],[.618,.227,.141],[.703,.242,.165],[.76,.225,.157]])
    loft('shirt',18,[[.7,.232,.166],[.807,.249,.19],[.842,.247,.183],
      [.928,.222,.164],[1.083,.24,.163],[1.162,.214,.135],[1.212,.123,.114]])
    loft('skin',12,[[1.117,.103,.12],[1.31,.112,.105]])
    const opening=y=>.092+.123*abs(y-.97)+.29*max(0,y-1.11)
    sweep('vest',30,[[.593,.269,.188],[.617,.284,.203],[.734,.253,.18],
      [.831,.275,.203],[.947,.271,.195],[1.073,.283,.189],[1.197,.292,.134],[1.249,.185,.119]],
      ([y,w,d],a,i,j)=>{
        const edge=Math.asin(opening(y)/w),angle=edge+(2*PI-2*edge)*clamp((j-1)/27)
        const hem=i<2?.049*sin(angle)**2:0
        return [w*sin(angle),y+hem,j===0||j===29?.087:d*cos(angle)]
      })
    loft('collar',18,[[1.166,.192,.15],[1.225,.19,.152],[1.283,.154,.13]],
      ([x,y,z],a)=>[x,y-.127*max(0,cos(a))**3,z-.016])
    for(const s of [-1,1]){
      stem('lapel',6,[[s*.097,1.081,.173,.004],[s*.116,1.18,.143,.036,.018],
        [s*.146,1.237,.089,.041,.02],[s*.144,1.254,.022,.032,.014]])
      box('pocket',[[1.011,.058,.009,s*.174,.156],[1.031,.068,.015,s*.174,.153],
        [1.135,.067,.014,s*.174,.139]],([x,y,z])=>[x,y+.31*abs(x-s*.174),z-.55*(abs(x)-.174)])
      stem('welt',6,[[s*.199,.858,.143,.011],[s*.231,.919,.111,.015]])
    }
    crown(.174,1.089,.167,.045,-.22,.55)
    loft('belt',26,[[.695,.253,.186],[.706,.271,.204],[.781,.27,.205],[.795,.252,.188]])
    box('buckle',[[.68,.058,.017,0,.208],[.694,.076,.022,0,.208],
      [.795,.076,.022,0,.208],[.81,.058,.017,0,.208]])
    stem('gold',6,[[-.066,.745,.231,.009],[-.016,.745,.233,.008]])
    for(const s of [-1,1])box('keeper',[[.689,.016,.016,.16*s,.163],[.796,.016,.016,.16*s,.163]],
      ([x,y,z])=>[x,y,z-.6*(abs(x)-.16)])

    // One continuous leather sling passes over the right shoulder.
    stem('strap',8,[[.287,.714,-.151,.036,.014],[.187,.804,-.151,.04,.015],
      [.047,.963,-.198,.039,.016],[-.098,1.139,-.158,.039,.015],[-.161,1.232,-.108,.04,.019],
      [-.17,1.257,.003,.04,.021],[-.163,1.198,.127,.04,.021],[-.125,1.126,.179,.041,.019],
      [-.06,1.047,.19,.04,.018],[.054,.931,.193,.04,.017],[.187,.802,.186,.041,.019],
      [.284,.72,.139,.039,.02],[.318,.68,.053,.036,.018]])
    const clasp=([x,y,z])=>[-.047+.739*x-.674*y,1.034+.674*x+.739*y,.212+z]
    box('clasp',[[-.057,.042,.012],[-.046,.055,.015],[.047,.055,.015],[.057,.042,.012]],clasp)
    stem('gold',6,[clasp([-.047,.008,.017]).concat(.007),clasp([-.004,.008,.018]).concat(.006)])
    box('keeper',[[-.091,.046,.018],[-.058,.046,.018]],clasp)

    joint('bag',[.311,.762,-.067])
    const bag=([u,v,d])=>[.299+.39*u+.921*d-.114*v,.646+v-.094*u+.107*d,-.096-.921*u+.39*d]
    box('bag',[[-.155,.124,.061],[-.135,.164,.092],[-.075,.176,.095],
      [.104,.165,.086],[.137,.143,.069]],bag)
    box('flap',[[-.021,.14,.041,0,.069],[.002,.172,.049,0,.067],
      [.11,.168,.063,0,.046],[.15,.148,.059,0,.025]],([u,v,d])=>bag([u,v+.79*u*u,d]))
    box('tab',[[-.109,.019,.012,0,.104],[-.09,.036,.012,0,.107],
      [.061,.033,.013,0,.115]],bag)
    box('catch',[[-.062,.041,.011,0,.131],[.002,.041,.012,0,.131]],bag)
    box('gusset',[[-.119,.028,.068,-.149],[.097,.031,.073,-.149]],bag)
    box('tab',[[.003,.018,.032,-.18],[.112,.023,.032,-.179]],bag)
    oval('gold',bag([-.204,.032,0]),[.014,.014,.014],7,3)

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.247,1.119,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('shirt',[[.218,1.159,0,.08],[.251,1.122,0,.112],[.29,1.07,0,.115],
        [.301,1.033,0,.114],[.342,.959,0,.101]],11)
      arm('roll',[[.302,1.035,0,.108],[.314,1.017,0,.125],
        [.342,.97,0,.118],[.352,.958,0,.101]])
      joint('forearm'+side,[s*.399,.866,0],'arm'+side)
      arm('skin',[[.336,.992,0,.09],[.373,.914,0,.088],[.399,.866,0,.085],
        [.423,.821,.007,.084],[.462,.753,.028,.07],[.477,.705,.048,.061,.066],
        [.486,.661,.055,.069,.084],[.488,.625,.06,.062,.085],[.482,.604,.063,.041,.067]])
      arm('finger',[[.464,.674,.095,.04],[.443,.642,.133,.032],[.433,.614,.142,.026],[.433,.6,.144,.014]],7)
      for(let i=0;i<4;i++){
        const z=.124-.041*i,y=.531+.007*(i-1)**2
        arm('finger',[[.491,.633,z,.041,.025],[.504,y+.049,z,.038,.024],
          [.49,y+.012,z,.028,.022],[.465,y,z,.014,.015]],6)
      }
      joint('leg'+side,[s*.15,.653,0])
      joint('shin'+side,[s*.161,.424,.008],'leg'+side)
      loft('pants',12,[[.265,.094,.101,.162*s],[.305,.115,.121,.162*s],[.354,.128,.137,.167*s],
        [.385,.115,.137,.162*s,.01],[.428,.121,.142,.16*s,.011],[.537,.135,.153,.145*s],
        [.632,.137,.147,.118*s],[.708,.12,.136,.117*s]],([x,y,z],a,i)=>{
          const fold=i>0&&i<5?.014*cos(3*a+i*2+s)*(1-.84*max(0,cos(a))):0
          return [x+fold*sin(a),y+fold,z+.4*fold]
        })
      box('patch',[[.355,.048,.009,s*.178,.152],[.366,.056,.011,s*.178,.152],[.461,.055,.014,s*.178,.157]],
        ([x,y,z])=>[x,y+.16*(abs(x)-.178),z-3.7*(abs(x)-.157)**2])
      if(s<0)box('cargo',[[.412,.026,.067,-.27],[.541,.031,.069,-.27],[.565,.025,.066,-.27]])
      const boot=(tag,rows)=>loft(tag,12,rows,([x,y,z],a,i)=>{
        const slit=tag==='cuff'&&i<2?.049*max(0,cos(a))**48:0
        return [x+s*(.172+.24*z),y+slit,z]
      })
      boot('sole',[[0,.112,.168,0,.056],[.012,.123,.181,0,.056],[.043,.123,.181,0,.056],[.053,.117,.174,0,.056]])
      boot('boot',[[.038,.117,.175,0,.057],[.084,.116,.17,0,.056],[.127,.102,.148,0,.042],
        [.158,.089,.11,0,.012],[.197,.087,.099],[.273,.105,.113]])
      boot('cuff',[[.202,.107,.112],[.213,.123,.129],[.284,.115,.119],[.306,.104,.11]])
    }

    joint('head',[0,1.238,0])
    const portrait=new Set()
    loft('face',30,[[1.244,.064,.086,0,.047],[1.256,.101,.118,0,.045],
      [1.281,.143,.153,0,.038],[1.32,.173,.173,0,.032],[1.36,.19,.181,0,.028],
      [1.393,.198,.185,0,.023],[1.433,.196,.186,0,.019],[1.467,.195,.186,0,.017],
      [1.503,.198,.19,0,.016],[1.551,.201,.19,0,.013],[1.63,.187,.17],[1.683,.128,.13]],
      ([x,y,z])=>{
        const cheek=exp(-((abs(x)-.123)**2/.0028+(y-1.379)**2/.0017))
        const eye=exp(-((abs(x)-.082)**2/.00145+(y-1.47)**2/.0011))
        const p=[x,y,z+clamp(z*8)*(.021*cheek+.011*eye)]
        if(z>.07)portrait.add(p)
        return p
      })
    oval('nose',[0,1.412,.214],[.05,.034,.038],12,5)
    oval('hair',[0,1.521,-.046],[.208,.208,.18],18,7)
    for(const s of [-1,1]){
      oval('ear',[s*.196,1.433,.012],[.044,.065,.046],10,5,
        ([x,y,z])=>[x+.17*s*(y-1.433),y,z])
      const h=1.531+s*.007
      stem('brow',7,[[s*.028,h,.201,.009],[s*.046,h+.004,.203,.019,.013],
        [s*.087,h+.012,.188,.021,.013],[s*.121,h+.007,.164,.015,.011],[s*.153,h-.012,.135,.003]])
      stem('hair',7,[[s*.165,1.564,.072,.05],[s*.186,1.502,.069,.033],[s*.18,1.413,.075,.004]])
      for(let i=0;i<5;i++){
        const a=1.88+i*.28,lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.036,w]
        stem('hair',6,[lock(a,1.53,.163,.066),lock(a,1.429,.187,.061),
          lock(a-.07,1.375,.176,.045),lock(a-.2,1.338+.025*sin(i*3.8+s),.21,.003)])
      }
    }
    const dip=a=>.048*(cos(a)-1)+.009*sin(2*a+.4)
    loft('band',32,[[1.581,.205,.206],[1.592,.221,.224],[1.619,.216,.218],
      [1.67,.226,.227],[1.715,.199,.202]],([x,y,z],a)=>[x,y+dip(a),z-.012])
    crown(.097,1.641,.198,.059,-.34,.49)
    oval('knot',[.068,1.546,-.267],[.067,.059,.056],10,5)
    stem('tail',8,[[.083,1.548,-.253,.032,.025],[.161,1.521,-.252,.05,.025],
      [.194,1.454,-.234,.051,.02],[.261,1.426,-.211,.034,.016],[.335,1.401,-.217,.003,.005]])
    stem('tail',8,[[.055,1.534,-.261,.032,.018],[-.001,1.479,-.284,.049,.021],
      [-.062,1.427,-.277,.046,.017],[-.092,1.376,-.263,.032,.014],[-.114,1.328,-.231,.004]])
    // Use each lock's path as its own brush direction.
    const tuft=rows=>stem(rows,7,rows)
    oval('hair',[0,1.659,-.034],[.213,.128,.202],18,6)
    for(const s of [-1,1]){
      tuft([[s*.063,1.678,-.052,.079],[s*.153,1.682,-.104,.078],
        [s*.204,1.635,-.119,.051],[s*.253,1.582,-.123,.003]])
      tuft([[s*.027,1.712,-.062,.073],[s*.053,1.696,-.158,.084],
        [s*.089,1.629,-.199,.058],[s*.116,1.567,-.215,.003]])
      tuft([[s*.057,1.716,-.036,.064],[s*.147,1.731,-.021,.053],
        [s*.201,1.715,-.012,.035],[s*.249,1.748,-.019,.002]])
      tuft([[s*.114,1.702,.043,.064],[s*.174,1.691,.087,.066],
        [s*.206,1.656,.082,.039],[s*.246,1.596,.049,.002]])
    }
    tuft([[.085,1.719,.012,.061],[.021,1.761,.024,.058],
      [-.072,1.766,.014,.039],[-.14,1.818,-.018,.002]])
    tuft([[.096,1.69,.06,.041],[.122,1.74,.044,.034],[.116,1.781,.032,.021],[.079,1.811,.024,.002]])
    tuft([[.049,1.709,.066,.062],[-.037,1.731,.117,.069],
      [-.113,1.709,.145,.056],[-.163,1.675,.156,.04],[-.193,1.621,.127,.003]])
    tuft([[.042,1.725,.111,.042],[-.015,1.737,.168,.053],[-.072,1.712,.202,.047],
      [-.109,1.674,.217,.032],[-.119,1.616,.221,.002]])
    tuft([[.078,1.704,.122,.04],[.041,1.724,.175,.046],[-.017,1.705,.21,.027],[-.062,1.664,.226,.003]])
    tuft([[.043,1.694,.092,.051],[.084,1.716,.143,.046],[.122,1.71,.163,.031],[.149,1.685,.166,.003]])
    tuft([[.068,1.696,.091,.053],[.129,1.706,.115,.05],[.175,1.674,.128,.034],[.206,1.625,.105,.002]])

    const ink=[52,24,22],seam=[159,105,61],cream=[212,183,139]
    const gold=[[205,137,44],[.035,.013,.001],1,.51,.32,.17]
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
        const ridge=sin(strand+2*w)+.4*cos(2.6*strand+g)
        const shine=exp(-((along-.56+.05*ridge)**2/.017))
        c=mix([66,27,20],[213,139,62],.39+.21*up+.113*ridge+.19*shine+.13*b)
        return [c,undefined,1-.32*clamp((1.56-y)*6),0,.53,.42]
      }
      if(typeof tag==='object'){
        const dx=X-tag.cx,depth=z-tag.cz+tag.slope*dx+2.8*dx*dx
        if(depth<.005)return [[92,43,24],undefined,1,.24,.55,.12]
        if(depth<.008)return [[255,193,86],[.06,.03,.004],1,.48,.32,.12]
        return gold
      }
      switch(tag){
        case 'face':{
          c=mix([192,90,58],[239,158,109],(y-1.236)*7.6)
          c=mix(c,[241,94,68],.78*exp(-((x-.132)**2/.0023+(y-1.394)**2/.0012)))
          if(z>.08){
            const dx=x-.082,dy=y-1.467,u=dx/.048,v=(dy-.085*dx)/.039
            const r=hypot(u*(1+.066*v),v*(v<0?1.24:1))
            c=mix(c,[151,62,35],(1.38-r)*1.57)
            if(r<1){
              const q=(dx+.006)/.034,p=(dy-.001)/.036,iris=hypot(q,p)
              let eye=mix([255,249,224],[170,104,78],(v-.32)*1.22)
              if(iris<1){
                eye=mix([62,24,14],[227,134,41],.14-.81*p+.085*sin(17*atan2(q,p)))
                eye=mix(eye,ink,(iris-.82)*6)
                eye=mix(eye,[26,13,16],(.68-hypot(q,p-.06))*12)
                if(hypot(sign(X)*(dx+.006)+.012,dy-.014)<.0087||
                  hypot(sign(X)*(dx+.006)-.013,dy+.011)<.0043)
                  return [[255,255,252],[.67,.62,.55],1,0,.17,0]
              }
              return [eye,undefined,1,0,.24,0]
            }
            if(v>-.34&&r<1.105+.14*v)c=ink
            const lip=y-1.352-1.82*x*x-.079*X,smile=1-(X/.099)**2
            if(smile>0&&lip<.005&&lip>-.037*smile-.004){
              c=[82,30,24]
              if(lip<-.005&&lip>-.028*smile&&smile>.18)
                c=mix([255,243,213],[179,108,74],.46-.62*smile+24*(lip+.02))
              else if(lip<-.034*smile&&x<.053)c=[196,75,61]
            }
            if(hypot(x-.096,lip-.002)<.007)c=[132,51,32]
            if(abs(lip+.037*smile+.011)<.003&&x<.055)c=mix(c,[255,213,150],.51)
            ao-=.32*exp(-(x*x/.0016+(y-1.383)**2/.00012))
          }
          ao-=.36*clamp((y-1.511)*14)+.14*clamp((x-.14)*17)
          return [c,undefined,ao,0,.62,.046]
        }
        case 'brow':return [mix([68,26,17],[128,66,28],.32+.4*up+.18*sin(333*x+80*y)),undefined,.94,0,.62,.25]
        case 'ear':{
          const r=hypot((x-.74*z-.183)/.035,(y-1.441)/.044)
          return [mix([236,142,93],[154,55,32],(1-r)*1.6),undefined,1,0,.65,.09]
        }
        case 'nose':{
          c=mix([208,85,56],[249,149,99],.62+.37*up)
          if(hypot(x-.026,y-1.394)<.0045)c=[140,53,32]
          return [c,undefined,1,0,.57,.05]
        }
        case 'skin':case 'finger':
          c=mix([197,91,59],[238,154,99],.71+.24*up+.12*sin(y*22))
          ao=y>1.05?.68:1-.29*clamp(1-abs(y+.47*(x-.35)-.959)*26)
          if(tag==='finger')ao-=.19*clamp((y-.57)*15)
          else if(y<.72)c=mix(c,[228,117,73],.38*clamp((.72-y)*12))
          return [c,undefined,ao,0,.61,.115]
        case 'band':case 'tail':case 'knot':{
          const angle=atan2(X,z+.012),f=y-dip(angle)
          const stripe=tag==='band'?angle+3.2*(f-1.64):14*(y+X)+3*z
          const teal=sin(stripe*2-.6)+.72*cos(3*stripe+2.5)+.71*b+.23*g<-.47
          const fold=sin(144*f+2*sin(3*angle)+w)
          c=mix(teal?[25,55,57]:[60,29,52],teal?[66,136,123]:[141,77,102],
            .46+.21*up+.13*fold+.24*b)
          if(tag==='band'){
            ao-=.35*clamp((f-1.66)*19)
            if(f<1.598)c=mix(c,[40,23,41],.68)
          }
          break
        }
        case 'gold':return gold
        case 'shirt':case 'roll':{
          const crease=y+.38*(x-.34)+.07*z
          c=mix([157,112,76],cream,.88+.25*up+.14*cos(86*crease+3*w))
          if(x<.18){
            ao-=.34*clamp((x-.061)*24)+.24*clamp((.855-y)*18)
            const neck=.49*(y-1.075)
            if(y>1.075&&x<neck+.006)c=x<neck?[203,117,73]:[161,103,66]
          }else if(tag==='roll'&&abs(crease-.997)>.025)c=[195,153,108]
          break
        }
        case 'vest':case 'pocket':case 'lapel':case 'collar':case 'welt':{
          const hem=y-.593-.63*x*x,edge=x-opening(y),flap=y-1.011-.31*abs(x-.174)
          c=mix([48,32,42],[101,78,83],.52+.32*up+.35*w+.24*b)
          if(tag==='vest'){
            ao-=.32*clamp(1-abs(y-.748)*12)+.35*clamp(1-abs(X+1.02*(y-.981))*13)
            if(y>1.044&&x>.229&&abs(x-.24)<.008&&dash(y+z))c=seam
            if(hem<.012||z>0&&edge<.009)c=[39,25,35]
            else if(abs(hem-.026)<.005&&dash(a*.25)||z>0&&abs(edge-.022)<.0045&&dash(y))c=seam
          }else if(tag==='pocket'){
            if(flap<.011)c=[45,25,32]
            else if(abs(flap-.022)<.005&&dash(x)||abs(x-.174)>.052&&dash(y))c=seam
          }else c=mix(c,[145,96,77],.19+.24*up)
          break
        }
        case 'pants':case 'cargo':{
          c=mix([55,49,32],[130,131,76],.44+.32*up+.3*w+.25*b+.13*sin(71*y+23*x+5*w))
          ao-=.24*clamp((y-.56)*9)+.32*clamp((.353-y)*20)+.19*clamp((.082-x)*11)
          if(z>.11&&x<.052&&y>.568){
            if(abs(X+.011)<.004||X>-.011&&abs(hypot(X+.011,max(0,.627-y))-.045)<.003)c=[67,54,32]
          }
          if(tag==='cargo'&&y>.503)c=y<.515?[45,35,26]:[115,106,57]
          if(z<0&&abs(y-.523-.19*abs(x-.155))<.007&&abs(x-.155)<.073)c=[53,40,26]
          break
        }
        case 'patch':{
          const u=x-.178,v=y-.409-.16*u,d=max(abs(u),abs(v))
          c=mix([88,56,36],[149,106,65],.55+.5*w+.25*b)
          if(d>.045)c=[73,46,29]
          if(d>.039&&dash(abs(u)>abs(v)?v:u))c=seam
          break
        }
        case 'sole':c=y<.032?[49,30,26]:[104,60,37];break
        case 'boot':case 'cuff':{
          const u=x-.172-.24*z
          c=mix([63,33,27],[157,88,49],.41+.21*up+.38*w+.19*b+.95*z)
          if(tag==='cuff'){
            const v=y-.208-.049*max(0,cos(atan2(u,z)))**48
            if(v<.009||y>.286)c=[77,38,24]
            else if(v<.018&&dash(x+z))c=seam
          }else{
            const toe=z-.151-.67*u*u
            if(abs(toe)<.004||abs(y-.161+.3*u)<.005)c=[75,38,23]
            if(toe>.008)c=mix(c,[193,118,65],.21)
            ao-=.42*clamp((y-.166)*26)
          }
          break
        }
        case 'bag':case 'flap':case 'gusset':{
          const u=.39*(X-.299)-.921*(z+.096)+.045*(y-.646)
          const d=.921*(X-.299)+.39*(z+.096)+.105*(y-.646)
          const v=y-.646+.094*u-.107*d-.79*u*u
          c=mix([87,49,31],[184,129,73],.57+.25*up+.35*w+.3*b)
          if(tag==='flap'){
            const edge=min(v+.021,.169-abs(u))
            if(edge<.01)c=[101,56,30]
            else if(edge<.022&&dash(u+v))c=[230,179,102]
          }else{
            ao-=.48*clamp(1-abs(v+.024)*17)
            if(abs(u)>.144||v<-.141)c=mix(c,[84,41,22],.47)
          }
          break
        }
        case 'buckle':case 'clasp':case 'catch':{
          const frame=tag==='buckle'?max(x/.053,abs(y-.745)/.043):
            tag==='clasp'?max(abs(.739*(X+.047)+.674*(y-1.034))/.038,abs(.739*(y-1.034)-.674*(X+.047))/.039):
            max(abs(.39*(X-.299)-.921*(z+.096))/.026,abs(y-.63)/.019)
          if(frame>1.27)return [[147,82,34],undefined,1,.52,.39,.17]
          if(frame>1)return gold
          c=frame>.8?[63,30,18]:[109,56,32]
          break
        }
        case 'strap':case 'tab':case 'belt':case 'keeper':{
          c=mix([80,37,23],[167,91,45],.47+.29*up+.41*w+.18*b)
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
      return [c,undefined,ao,0,leather ? .49 : .85,leather ? .56 : .73]
    }
    const mesh=finish('Stray Crown Bram',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Give the face extra pixels in Ink's atlas without scaling the mesh.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const points=face.map(i=>mesh.points[i])
      const [a,b,c]=points,n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)))
      const scale=points.every(p=>portrait.has(p)) ? 4 : 1
      normals.push(scale>1?[0,0,1]:n)
      if(scale===1)return face
      return face.map(i=>{
        if(!detail.has(i))detail.set(i,atlasPoints.push(V.mul(mesh.points[i],scale))-1)
        return detail.get(i)
      })
    })
    mesh.uvs=unwrap(atlasPoints,charts,normals,{size:1024,margin:.009}).uvs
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
