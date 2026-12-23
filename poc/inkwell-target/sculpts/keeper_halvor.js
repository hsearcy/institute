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

    const bell=t=>exp(-t*t)
    const stud=(x,y,z,r=.018)=>oval('brass',[x,y,z],[r,r,.68*r],7,3)
    const loop=(x,y,z,r,w)=>stem('brass',5,Array.from({length:11},(_,i)=>
      [x+r*sin(i*PI/5),y+r*cos(i*PI/5),z,w]))

    joint('body',[0,.81,0])
    loft('coat',28,[[.77,.292,.213],[.841,.277,.204],[.895,.287,.219],
      [.994,.316,.23],[1.093,.325,.217],[1.176,.327,.182],[1.233,.259,.146],[1.274,.163,.124]],
      ([x,y,z],a)=>[x,y,z+.005*sin(12*a+3*y)])
    oval('skin',[0,1.309,0],[.123,.122,.125],8,3)
    loft('linen',8,[[1.015,.035,.013,0,.227],[1.167,.126,.033,0,.17],[1.242,.142,.036,0,.138],[1.28,.118,.026,0,.098]])
    for(const s of [-1,1]){
      const mirror=rows=>rows.map(([x,...r])=>[s*x,...r])
      const lapel=[[.911,-.007,.009],[1.014,.023,.114],[1.083,.069,.222],
        [1.112,.078,.173],[1.123,.086,.216],[1.223,.104,.173],[1.255,.098,.135]]
      const front=(x,y)=>.244-1.12*x*x-.49*max(0,y-1.058)
      sweep('lapel',10,lapel,([y,l,r],a)=>{
        const x=(l+r+s*(r-l)*round(sin(a)))/2
        return [s*x,y,front(x,y)+.015*round(cos(a))]
      })
      stem('pipe',6,mirror(lapel.map(([y,,x])=>[x,y,front(x,y)+.014,.009])))
      for(const [x,y,z] of [[.12,.906,.213],[.149,.978,.207]])stud(s*x,y,z,.021)
      // The cropped ends of the fleece roll forward over the lapel notches.
      stem('fleece',12,mirror([[0,1.267,-.14,.086],[.138,1.272,-.108,.094],
        [.217,1.269,-.029,.097],[.241,1.251,.064,.096],[.236,1.223,.136,.094],
        [.213,1.205,.178,.077],[.175,1.168,.193,.038]]))
      for(let i=0;i<8;i++){
        const a=i*.39+.09,x=.244*sin(a),y=1.245+.022*cos(a)+.012*sin(4*i),z=-.17*cos(a)+.007
        stem('fleece',6,mirror([[x*.83,y+.059,z*.83,.033],[x,y+.025,z,.082],
          [x*1.08,y-.028,z*1.12,.064],[x*1.14-.018,y-.077+.013*sin(4*i+s),z*1.26,.021]]))
      }
    }
    loft('belt',24,[[.778,.289,.217],[.788,.307,.229],[.865,.302,.226],[.875,.287,.217]])
    box('buckle',[[.768,.061,.017,0,.23],[.781,.08,.022,0,.23],
      [.873,.08,.022,0,.23],[.886,.061,.017,0,.23]])
    stem('brass',6,[[-.074,.827,.255,.009],[-.009,.827,.255,.007]])
    for(const s of [-1,1])box('leather',[[.771,.016,.019,s*.15,.196],[.88,.016,.019,s*.15,.196]],
      ([x,y,z])=>[x,y,z-.46*(abs(x)-.15)])
    const bag=([u,v,d])=>[.251+.77*u+.64*d,.746+v+.08*u,.15-.64*u+.77*d]
    box('leather',[[-.102,.065,.042],[-.083,.09,.06],[.063,.086,.05],[.092,.073,.042]],bag)
    box('flap',[[-.033,.05,.012,0,.06],[-.012,.09,.018,0,.06],[.062,.092,.025,0,.044],[.09,.078,.028,0,.026]],bag)
    stud(...bag([0,-.007,.081]))
    box('leather',[[.759,.023,.017,-.212,.175],[.855,.026,.018,-.212,.164]])
    stud(-.212,.82,.188,.012)
    loop(-.212,.737,.193,.043,.008)
    for(const s of [-1,1]){
      const x=-.212+.016*s,y=.686+.018*s
      loop(x,.697,.202,.016,.006)
      stem('brass',6,[[x,.683,.204,.007],[x+.023*s,y-.108,.205,.009]])
      box('brass',[[y-.104,.016,.007,x+.032*s,.205],[y-.08,.017,.007,x+.032*s,.205]])
    }

    // Six ribs follow the bulge of the lantern glass.
    const lamp=(tag,rows)=>loft(tag,12,rows.map(([y,r])=>[y,r,r,-.219,.229]))
    box('leather',[[1.093,.017,.012,-.219,.222],[1.102,.024,.016,-.219,.217],[1.198,.025,.022,-.24,.166]])
    stud(-.222,1.123,.23,.011)
    loop(-.219,1.086,.232,.022,.005)
    lamp('brass',[[.934,.036],[.94,.048],[.952,.048],[.958,.04],[.966,.039]])
    lamp('glass',[[.957,.035],[.981,.045],[1.02,.039],[1.036,.031]])
    for(let j=0;j<6;j++){
      const a=(j+.5)*PI/3
      stem('brass',5,[[.954,.039],[.981,.048],[1.037,.037]].map(([y,r])=>
        [-.219+r*sin(a),y,.229+r*cos(a),.0065]))
    }
    lamp('brass',[[1.03,.041],[1.036,.053],[1.042,.053],[1.054,.03],[1.065,.025],[1.07,.013]])

    joint('cloak',[0,.826,-.137])
    const hem=x=>.508+.53*x*x
    for(const s of [-1,1]){
      const arc=Array.from({length:15},(_,i)=>s>0?i/14:1-i/14)
      sweep('skirts',10,arc,(t,a,i,j)=>{
        const [y,w,d,gap]=[[.835,.288,.212,0],[.745,.309,.228,0],[.625,.33,.235,.018],
          [.53,.359,.247,.059],[.508,.361,.245,.067]][j<5?j:9-j]
        const angle=gap+t*(PI-1.8*gap)
        const fold=.011*sin(11*angle+.6*s)*clamp((.81-y)*4)-(j>=5?.021:0)
        const x=(w+fold)*sin(angle)
        return [s*x,y+(hem(x)-.508)*clamp((.82-y)*3.5),(d+fold)*cos(angle)-.061*clamp((.81-y)*3)]
      })
      stem('pipe',5,[[s*.25,.727,.128,.009],[s*.182,.639,.159,.011]])
    }
    for(const s of [1,-1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.281,1.159,0])
      const arm=(tag,rows,count=8)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      joint('forearm'+side,[s*.408,.927,0],'arm'+side)
      arm('sleeve',[[.228,1.19,0,.084],[.266,1.163,0,.125],[.309,1.126,0,.132],
        [.36,1.041,0,.119],[.386,.972,0,.107],[.408,.927,0,.118],[.425,.909,.005,.11],
        [.438,.87,.018,.117],[.474,.787,.044,.092]],12)
      arm('roll',[[.438,.871,.018,.106],[.447,.857,.022,.125],[.48,.78,.045,.109]],12)
      arm('fleece',[[.463,.817,.032,.105],[.473,.788,.044,.122],[.492,.749,.054,.118],[.497,.738,.056,.092]],12)
      stud(s*.46,.858,.144,.014)
      arm('glove',[[.47,.803,.036,.076],[.495,.732,.057,.071],[.505,.699,.069,.067,.081],
        [.512,.659,.076,.073,.092],[.514,.626,.078,.061,.085],[.512,.606,.081,.05,.073]],10)
      arm('glove',[[.48,.684,.101,.039],[.443,.65,.138,.033],[.43,.628,.152,.029],
        [.427,.608,.158,.025],[.429,.598,.159,.019],[.431,.592,.159,.011]])
      for(let i=0;i<4;i++){
        const z=.139-.042*i,y=.526+.007*(i-1)**2,knuckle=.541-.006*i
        arm('glove',[[knuckle-.012,.64,z,.037,.025],[knuckle,.609,z,.038,.024],
          [knuckle+.003,y+.052,z,.03,.022],[knuckle-.003,y+.028,z,.027,.021],
          [knuckle-.015,y+.011,z,.022,.019],[knuckle-.03,y+.004,z,.016,.016],
          [knuckle-.037,y+.005,z,.009,.01]],6)
      }
    }
    for(const s of [1,-1]){
      const side=s>0?'L':'R'
      joint('leg'+side,[s*.148,.706,0])
      joint('shin'+side,[s*.166,.431,.008],'leg'+side)
      loft('pants',12,[[.311,.101,.118,s*.17],[.361,.118,.129,s*.17],[.399,.131,.138,s*.17],
        [.445,.118,.127,s*.163,.008],[.507,.137,.147,s*.151],[.623,.145,.165,s*.14],[.788,.134,.172,s*.128]],
        ([x,y,z],a)=>[x,y+.011*sin(3*a+46*y),z])
      const boot=(tag,rows)=>loft(tag,14,rows,([x,y,z],a)=>[x+s*(.17+.22*z),
        y+(tag==='fleece'?.008*sin(5*a+s)-.009*cos(a):0),z])
      boot('sole',[[0,.113,.171,0,.053],[.012,.124,.182,0,.053],[.049,.124,.182,0,.053],[.058,.118,.176,0,.053]])
      boot('boot',[[.046,.119,.175,0,.054],[.087,.121,.174,0,.054],[.119,.109,.151,0,.04],
        [.159,.094,.114,0,.015],[.181,.098,.112],[.202,.095,.104],[.284,.119,.127],[.363,.116,.123]])
      boot('leather',[[.163,.098,.116,0,.013],[.172,.106,.122,0,.009],[.204,.103,.114],[.212,.097,.109]])
      stud(.271*s,.184,.073,.017)
      boot('fleece',[[.293,.115,.127],[.306,.135,.144],[.346,.142,.149],[.38,.136,.145],[.387,.117,.119]])
    }
    joint('head',[0,1.307,0])
    const portrait=new Set()
    loft('face',36,[[1.242,.043,.067,0,.063],[1.248,.079,.1,0,.057],
      [1.262,.114,.129,0,.048],[1.283,.147,.154,0,.039],[1.313,.17,.175,0,.033],
      [1.334,.185,.184,0,.031],[1.354,.193,.187,0,.028],[1.374,.198,.186,0,.025],
      [1.399,.2,.184,0,.022],[1.426,.199,.185,0,.018],[1.454,.197,.186,0,.015],
      [1.478,.196,.187,0,.014],[1.503,.198,.19,0,.014],[1.551,.2,.19,0,.013],
      [1.63,.187,.17],[1.683,.128,.13]],([x,y,z])=>{
        const cheek=exp(-((abs(x)-.121)**2/.0028+(y-1.387)**2/.0016))
        const eye=exp(-((abs(x)-.081)**2/.0013+(y-1.469)**2/.001))
        const lip=exp(-((y-1.35-1.7*x*x)**2/.00024+x*x/.0064))
        const p=[x*1.067,y+.058,z+clamp(z*8)*(.026*cheek+.018*eye+.012*lip)]
        if(z>.085&&y>1.283&&y<1.63)portrait.add(p)
        return p
      })
    bind('detail')
    loft('nose',14,[[1.381,.019,.019,0,.216],[1.388,.039,.033,0,.22],
      [1.399,.052,.044,0,.222],[1.414,.053,.046,0,.222],[1.43,.046,.043,0,.218],
      [1.442,.032,.031,0,.211],[1.475,.021,.018,0,.19]],([x,y,z])=>[1.08*x,y+.058,z+.006])
    for(const s of [-1,1]){
      const h=1.592+s*.004
      stem('brow',8,[[s*.026,h+.016,.201,.005],[s*.036,h+.007,.203,.015,.011],
        [s*.059,h+.007,.203,.021,.014],[s*.086,h+.012,.191,.021,.015],
        [s*.113,h+.013,.18,.019,.013],[s*.138,h+.002,.162,.014,.011],
        [s*.164,h-.017,.135,.004]])
      stem('whisker',9,[[s*.001,1.437,.233,.02],[s*.023,1.439,.242,.029],
        [s*.055,1.435,.24,.03],[s*.084,1.43,.229,.026],[s*.114,1.416,.21,.023],
        [s*.141,1.414,.195,.016],[s*.165,1.422,.181,.009],[s*.179,1.446,.168,.002]])
    }
    bind('head')
    loft('beard',20,[[1.216,.045,.047,0,.23],[1.248,.096,.077,0,.182],
      [1.279,.155,.115,0,.115],[1.328,.191,.143,0,.087],[1.369,.201,.14,0,.073],
      [1.405,.196,.117,0,.061],[1.461,.19,.091,0,.046]],
      ([x,y,z],a,i)=>[x,y-(i>3?.074:0)*max(0,cos(a))**4,z+.008*sin(11*a+y*16)])
    for(const s of [-1,1]){
      oval('ear',[s*.208,1.491,.012],[.046,.068,.047],10,5,
        ([x,y,z])=>[x+.17*s*(y-1.491),y,z])
      const curl=rows=>stem('beard',7,rows.map(([x,...r])=>[s*x,...r]))
      curl([[.186,1.536,.08,.022],[.19,1.465,.095,.039],[.176,1.398,.105,.045],
        [.183,1.354,.108,.046],[.162,1.306,.111,.032],[.186,1.28,.106,.004]])
      for(let j=0;j<4;j++){
        const a=.205+j*.36,lock=(angle,y,z,w)=>[.172*sin(angle),y,z+.152*cos(angle),w]
        curl([lock(a,1.35+j*.024,.043,.024),lock(a+.07,1.323+j*.018,.062,.048),
          lock(a,1.285+j*.014,.087,.052),lock(a-.11,1.249+j*.015,.103,.035),
          lock(a-.24,1.209+j*.021+.006*s,.115,.004)])
      }
    }
    stem('beard',10,[[0,1.361,.214,.016],[0,1.324,.228,.041],[.012,1.278,.24,.048],
      [.006,1.251,.253,.032],[-.012,1.216,.265,.006]])
    // Three interwoven locks alternate over and under at each crossing.
    for(let j=0;j<3;j++){
      stem('braid',7,Array.from({length:15},(_,i)=>{
        const t=i/14,a=t*2.2*PI+j*2*PI/3
        return [.045*(1-.55*t)*sin(a),1.265-.132*t,.244+.053*t+.021*sin(2*a),.034-.017*t]
      }))
      stem('beard',8,[[0,1.124,.298,.021],[(j-1)*.018,1.09,.304,.03],
        [(j-1)*.025,1.058+.012*abs(j-1),.312,.026],[(j-1)*.047-.008,1.018+.031*abs(j-1),.302,.003]])
    }
    loft('ring',12,[[1.108,.037],[1.112,.046],[1.12,.046],[1.123,.041],
      [1.141,.041],[1.144,.046],[1.151,.046],[1.155,.038]],([x,y,z])=>[x,y,z+.296])

    loft('hair',20,[[1.372,.179,.156],[1.466,.216,.203],[1.577,.232,.217],[1.679,.225,.226],
      [1.759,.196,.187],[1.801,.143,.135],[1.822,.061,.074]],
      ([x,y,z],a,i)=>[x,y+max(0,cos(a))**1.7*[.288,.243,.173,.102,.047,.013,0][i],z-.033])
    for(const s of [-1,1]){
      for(let i=0;i<5;i++){
        const a=1.81+i*.303,h=1.347+.016*sin(4*i+s)
        const lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.035,w]
        stem('hair',7,[lock(a+.14,1.7,.156,.052),lock(a+.03,1.615,.199,.06),
          lock(a-.065,1.546,.208,.058),lock(a,1.47,.196,.049),
          lock(a+.11,h+.046,.19,.04),lock(a+.04,h,.223,.005)])
      }
      const wave=rows=>{
        const path=rows.map(([x,...r])=>[s*x,...r])
        stem(path,9,path)
      }
      wave([[.137,1.719,.108,.053],[.182,1.659,.113,.056],[.205,1.599,.097,.046],
        [.195,1.542,.085,.031],[.176,1.502,.098,.005]])
      wave([[.115,1.773,.038,.056],[.193,1.728,.04,.062],[.224,1.665,.031,.046],
        [.229,1.621,.021,.038],[.248,1.589,-.007,.022],[.277,1.592,-.021,.003]])
      wave([[.063,1.774,-.011,.066],[.152,1.753,-.09,.062],[.193,1.698,-.13,.054],
        [.206,1.653,-.14,.031],[.232,1.616,-.139,.005]])
      wave([[.034,1.792,-.016,.046],[.059,1.774,-.124,.059],[.098,1.723,-.183,.054],
        [.116,1.649,-.199,.038],[.141,1.596,-.204,.005]])
    }
    const wave=rows=>stem(rows,7,rows)
    wave([[.042,1.694,.149,.038],[.039,1.755,.13,.047],[.009,1.795,.099,.057],
      [-.049,1.812,.07,.042],[-.11,1.81,.041,.028],[-.146,1.822,.02,.016],[-.16,1.858,.009,.003]])
    wave([[.041,1.68,.163,.032],[.026,1.734,.163,.054],[-.01,1.766,.151,.066],
      [-.055,1.776,.14,.069],[-.102,1.767,.129,.063],[-.144,1.741,.113,.056],
      [-.19,1.72,.091,.041],[-.224,1.72,.072,.019],[-.252,1.742,.052,.003]])
    wave([[.031,1.678,.184,.017],[.008,1.711,.197,.031],[-.029,1.73,.192,.042],
      [-.069,1.727,.182,.051],[-.103,1.71,.175,.053],[-.135,1.687,.165,.049],
      [-.171,1.668,.148,.04],[-.209,1.661,.124,.031],[-.242,1.668,.104,.017],[-.263,1.693,.091,.003]])
    wave([[.028,1.678,.19,.014],[.003,1.71,.214,.024],[-.033,1.717,.222,.032],
      [-.066,1.698,.22,.031],[-.081,1.672,.216,.024],[-.09,1.645,.211,.018],
      [-.104,1.623,.2,.011],[-.131,1.616,.184,.002]])
    wave([[.043,1.685,.157,.035],[.064,1.725,.149,.049],[.086,1.764,.129,.047],
      [.103,1.798,.096,.03],[.105,1.823,.071,.021],[.093,1.844,.05,.011],[.073,1.851,.044,.003]])
    wave([[.032,1.675,.187,.016],[.055,1.704,.183,.033],[.089,1.716,.177,.044],
      [.123,1.716,.161,.049],[.155,1.701,.14,.049],[.184,1.675,.124,.042],
      [.208,1.657,.106,.028],[.239,1.651,.094,.018],[.265,1.667,.084,.003]])

    const ink=[52,24,22],cream=[248,230,202],seam=[187,139,91]
    const brass=[[192,133,55],[.018,.008,.001],1,.55,.32,.15]
    function paint(tag,[X,Y,z],n,w,b,g) {
      const x=abs(X),up=n[1],a=atan2(X,z),dash=t=>cos(252*t)>.02
      const y=['face','nose','ear'].includes(tag)?Y-.058:Y
      const frost=()=>clamp((B.n3(X*91,y*98,z*103)-.819)*14)
      let c,ao=1
      if(Array.isArray(tag)||['hair','beard','braid','whisker'].includes(tag)){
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
        if(tag==='whisker')strand=293*(y+.37*x)+2.7*sin(x*47)
        if(tag==='beard'||tag==='braid')strand=227*X+3*sin(y*55+X*16)+4*n[0]
        const ridge=sin(strand+2*w)+.37*cos(2.6*strand+.5*g)
        const shine=bell((along-.56+.05*ridge)/.14)
        c=mix([56,24,19],[182,97,57],.36+.16*up+.147*ridge+.25*shine+.09*b)
        if(tag==='beard'||tag==='braid')c=mix(c,cream,frost()*.84)
        if(x>.175&&y>1.49&&y<1.625)c=mix(c,[191,164,136],.52*bell((y-1.542)/.053)*(.8+.58*ridge))
        return [c,undefined,1-.19*clamp((1.52-y)*6)*clamp((.17-z)*8),0,.58,.22]
      }
      switch(tag){
        case 'face':{
          c=mix([224,146,108],[238,171,128],(y-1.236)*8.6)
          c=mix(c,[226,97,71],.63*exp(-((x-.132)**2/.0023+(y-1.394)**2/.0012)))
          if(z>.08){
            const dx=x-.086,dy=y-1.469,u=dx/.044,v=(dy+.045*dx)/.026
            const r=hypot(u*(1+.066*v),v*(v<0?1.24:1))
            c=mix(c,[144,66,43],(1.44-r)*1.35)
            if(r<1){
              const q=(dx+.005)/.031,p=(dy-.001)/.03,iris=hypot(q,p)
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
            if(v>-.29&&r<1.09+.15*v)c=ink
            const lid=dy+.036-3.9*dx*dx
            c=mix(c,[168,82,49],.48*bell(lid/.003)*bell(dx/.042))
            const laugh=dy+.013+.56*(dx-.056)
            const crease=y-1.565-1.16*x*x+.002*sin(92*X)
            c=mix(c,[152,66,41],.58*bell((dx-.066)/.019)*(bell(laugh/.003)+bell((dy+.004)/.003)))
            c=mix(c,[168,81,48],.49*bell(x/.073)*(bell(crease/.003)+bell((crease-.02)/.003)))
            const lip=y-1.356-1.58*x*x-.023*X,smile=1-(X/.087)**2
            c=mix(c,[130,57,40],.44*exp(-((x-.097)**2/.00012+lip**2/.00009)))
            if(smile>0&&lip<.005&&lip>-.033*smile-.002){
              c=[72,26,21]
              if(lip<-.004&&lip>-.024*smile&&smile>.15)
                c=mix([250,236,213],[152,86,65],.51-.51*smile+15*(lip+.018))
              else if(lip<-.029*smile&&x<.058)c=[167,65,53]
            }
            if(hypot(x-.1,lip-.002)<.005)c=[105,44,28]
            c=mix(c,[132,55,34],.58*exp(-((x-.102+.45*lip)**2/.000019+lip**2/.00017)))
            if(smile>0)c=mix(c,[251,186,133],.56*smile*exp(-((lip+.04*smile+.01)**2/.000018)))
            ao-=.32*exp(-(x*x/.0016+(y-1.383)**2/.00012))
          }
          ao-=.24*clamp((y-1.533)*12)+.14*clamp((x-.14)*17)
          return [c,undefined,ao,0,.66,.12]
        }
        case 'brow':return [mix([55,25,16],[110,60,32],.32+.4*up+.18*sin(333*x+80*y)),undefined,.94,0,.62,.25]
        case 'ear':{
          const r=hypot((x-.68*z-.197)/.034,(y-1.441)/.045)
          return [mix([216,138,97],[142,58,37],(1-r)*1.64+.2*cos(8*r)),undefined,1,0,.65,.09]
        }
        case 'nose':{
          c=mix([190,82,64],[255,175,126],.48+.38*up)
          c=mix(c,[113,47,31],(1.3-hypot((x-.032)/.01,(y-1.399)/.006))*1.35)
          return [c,undefined,1,0,.56,.12]
        }
        case 'skin':return [[191,113,78],undefined,.78,0,.62,.12]
        case 'glass':return [mix([169,66,12],[255,224,124],bell((y-.992)/.027)),[.35,.22,.06],1,0,.2,.05]
        case 'ring':
          if(abs(y-1.132)<.013&&abs(y-1.132)>.008)return [[120,64,22],undefined,1,.48,.34,.1]
          return brass
        case 'brass':return brass
        case 'buckle':{
          const frame=((x/.057)**6+((y-.827)/.041)**6)**(1/6)
          if(frame>1.31)return [[119,72,31],undefined,1,.42,.46,.15]
          if(frame>1)return brass
          c=frame>.84?ink:[96,51,31]
          break
        }
        case 'linen':return [cream,undefined,.9+.06*cos(132*x),0,.8,.43]
        case 'fleece':{
          const puff=sin(122*X+13*w)*cos(118*z+95*y+4*b)
          c=mix([156,125,93],cream,.6+.2*up+.42*b+.29*g+.23*puff)
          return [c,undefined,1,0,.93,.72]
        }
        case 'coat':case 'skirts':case 'sleeve':case 'lapel':case 'roll':{
          const lapel=tag==='lapel',roll=tag==='roll'
          c=mix([36,54,73],[108,138,161],.49+.24*up+.2*w+.15*b+.07*cos(65*X+5*y)+(lapel?.22:0))
          if(tag==='coat'||tag==='skirts'){
            ao-=.36*bell((y-.827)/.078)+.22*clamp((y-1.095)*8)
            const edge=z>0?abs(X-.062*clamp((y-.6)*3)):x
            if(edge<.006||tag==='skirts'&&y-hem(x)<.014)c=[40,49,60]
            else if(abs(edge-.017)<.004&&dash(y))c=[135,144,141]
          }
          if(roll&&y+.42*(x-.446)>.848)c=[79,49,33]
          if(lapel&&abs(y-1.076-.86*(x-.125))<.005&&x>.102&&x<.143)c=ink
          if(y>1.04)c=mix(c,cream,frost()*.77*clamp((y-1.04)*10))
          break
        }
        case 'pants':
          c=mix([40,34,35],[99,80,70],.48+.29*up+.2*w+.17*cos(78*y+6*a))
          ao-=.46*clamp((y-.44)*11)+.25*clamp((.419-y)*25)
          break
        case 'sole':c=y<.039?[36,26,26]:[109,67,45];break
        case 'glove':case 'leather':case 'pipe':case 'flap':case 'boot':case 'belt':{
          c=mix([52,29,24],[148,87,49],.47+.34*up+.24*w+.17*b)
          if(tag==='pipe'||tag==='flap')c=mix(c,seam,.32)
          if(tag==='belt'){
            const edge=abs(y-.827)
            if(edge>.036)c=ink
            else if(edge>.027&&dash(a*.3))c=seam
            if(z>0&&hypot(x-.109,y-.827)<.009)c=ink
          }else if(tag==='boot'){
            const toe=z-.15-.67*(x-.17-.22*z)**2
            if(abs(toe)<.006)c=ink
            if(toe>.009)c=mix(c,seam,.17)
            ao-=.42*clamp((y-.236)*15)
          }else if(tag==='glove')ao-=.3*clamp((y-.69)*16)
          return [c,undefined,ao,0,.56,.39]
        }
      }
      return [c,undefined,ao,0,.85,.51]
    }
    const mesh=finish('Icebridge Keeper Halvor',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Give the face extra pixels in Ink's atlas without scaling the mesh.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const points=face.map(i=>mesh.points[i])
      const [a,b,c]=points,n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)))
      const faceDetail=points.every(p=>portrait.has(p))
      const scale=faceDetail ? 4 : mesh.partTags[face[0]]==='detail' ? 3 : 1
      normals.push(faceDetail?[0,0,1]:n)
      if(scale===1)return face
      return face.map(i=>{
        if(!detail.has(i))detail.set(i,atlasPoints.push(V.mul(mesh.points[i],scale))-1)
        return detail.get(i)
      })
    })
    mesh.uvs=unwrap(atlasPoints,charts,normals,{size:2048,margin:.004}).uvs
    mesh.bakeUVs=true
    mesh.partTags=mesh.partTags.map(name=>name==='detail'?'head':name)
    S.bake()
    for(const name in parts)parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const phase=t*2*PI/3
      for(const s of [-1,1])pup.pose[s>0?'armL':'armR']={rot:[0,0,s*1.1*sin(phase)]}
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
    // Blend along each limb, so a nearby hand cannot influence the coat.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      cloak:[-.015,.134]
    }
    function influence(name,[x,y]){
      if(name==='head')return 1
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind.endsWith('arm') ? .86*(py-y)+.51*(abs(x)-abs(px)):py-y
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
  return { id: 'keeper_halvor', name: 'Icebridge Keeper Halvor', seed: 31, build: seed => build(seed), model: (seed, options = {}) => build(seed, options) }
}
