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
    function buckle(x,y,z,w,h,r,angle=0,tilt=0){
      const point=(u,v)=>{
        const t=u*cos(tilt)-v*sin(tilt)
        return [x+t*cos(angle),y+u*sin(tilt)+v*cos(tilt),z-t*sin(angle),r]
      }
      for(const s of [-1,1]){
        stem('brass',4,[point(-w-r*.5,s*h),point(w+r*.5,s*h)])
        stem('brass',4,[point(s*w,-h),point(s*w,h)])
      }
      stem('brass',4,[point(-w,0),point(.12*w,0)])
    }
    joint('body',[0,.772,0])
    const round=t=>Math.sign(t)*abs(t)**.48
    loft('skin',14,[[1.11,.076,.072],[1.22,.065,.068],[1.30,.091,.089]])
    loft('shirt',18,[[.766,.155,.12],[.901,.147,.117],[1.026,.182,.145,0,.012],
      [1.091,.184,.131,0,.009],[1.152,.148,.093],[1.18,.079,.076]])
    loft('rib',16,[[1.154,.106,.107],[1.164,.11,.111],[1.18,.084,.081]],
      ([x,y,z],a)=>[x,y-.044*max(0,cos(a))**3,z+.028*max(0,cos(a))**3])
    // Turn both front edges of the vest back onto the lining.
    const panel=[
      [.754,.171,.139,.23],[.87,.146,.114,.22],[1.031,.179,.133,.27],
      [1.134,.16,.084,.51],[1.17,.175,.099,.56],[1.145,.199,.126,.47],
      [1.092,.204,.154,.35],[1.026,.198,.168,.285],[.957,.183,.154,.25],
      [.86,.165,.137,.22],[.77,.184,.155,.23],[.753,.183,.151,.23]]
    sweep('vest',panel.length,Array.from({length:21},(_,i)=>i/10-1),(t,_,i,j)=>{
      const [h,w,d,gap]=panel[j],a=PI+t*(PI-gap),top=clamp((h-1.06)*10)
      return [w*sin(a),h-top*(.024*sin(a)**2+.026*max(0,cos(a))),
        d*cos(a)*(1+.21*sin(a)**2)+.011*clamp((h-.89)*8)]
    })
    loft('belt',18,[[.728,.184,.149],[.737,.194,.16],[.802,.188,.159],[.809,.174,.142]])
    buckle(0,.77,.163,.038,.028,.01)
    for(const s of [-1,1]){
      sweep('collar',8,[[.145,1.074,.157,.003,.004],[.108,1.123,.14,.043,.017],
        [.093,1.158,.102,.04,.024],[.089,1.18,.044,.027,.036],[.093,1.173,-.055,.028,.04],
        [.058,1.16,-.084,.06,.034]],([x,y,z,w,h],a)=>[s*x+w*cos(a),y-h*sin(a)-s*.48*w*cos(a),z])
      const pocket=([x,y,z])=>[s*.101+x,y+4*x*x,z+.169-.42*s*x-3.6*x*x+.19*(y-1)]
      loft('pocket',10,[[.941,.021,.009],[.959,.045,.014],[1.026,.046,.017]],pocket)
      loft('flap',10,[[.989,.018,.016],[1,.047,.022],[1.032,.048,.019]],pocket)
      oval('brass',[s*.101,1.009,.194],[.01,.01,.008],8,3)
      const loop=[]
      for(let i=0;i<=12;i++){
        const a=i*PI/6,u=.023*sin(a)*(1+.22*cos(a))
        loop.push([s*(.137+u+.009*cos(a)),.739+.048*cos(a),.131-.64*u,.006])
      }
      stem('brass',5,loop)
      stem('keeper',6,[[s*.116,.806,.122,.016],[s*.122,.781,.143,.017],[s*.127,.755,.139,.015]])
    }
    for(let i=0;i<3;i++)oval('brass',[.054,.848+.066*i,.141+.01*i],[.008,.008,.006],7,3)

    // Separate coils follow the chest, turn at the left hip and return over the right shoulder.
    for(let i=-1;i<=1;i++){
      const d=.026*i
      stem('rope',7,[[-.147+d,1.181,0],[-.139+d,1.16,.089],[-.115+d,1.105,.161],
        [-.079+d,1.046,.192],[-.025+d,.983,.19],[.042+d,.922,.168],[.114+d,.864,.136],
        [.165+.44*d,.829,.091],[.196,.816,0],[.171+.42*d,.824,-.087],[.119+d,.858,-.122],
        [.035+d,.92,-.15],[-.045+d,.997,-.16],[-.116+d,1.08,-.129],[-.144+d,1.148,-.089],[-.147+d,1.181,0]]
        .map(([x,y,z])=>[x,y+d*.57,z-.28*d*Math.sign(z),.013]))
    }
    joint('cloak',[.18,.78,0])
    stem('keeper',7,[[.163,.802,.086,.018],[.187,.759,.09,.022],[.195,.712,.107,.02]])
    for(let i=-1;i<=1;i++){
      const loop=[]
      for(let j=0;j<=14;j++){
        const a=j*PI/7,u=(.042+.005*i)*sin(a)
        loop.push([.188+.63*u+.009*i,.724-(.086+.006*i)*(1-cos(a)),.108-.78*u+.009*i,.009])
      }
      stem('rope',6,loop)
    }
    stem('rope',6,[[.189,.725,.113,.01],[.161,.634,.16,.009],[.17,.543,.153,.009],[.158,.509,.162,.009]])
    stem('keeper',7,[[.171,.797,-.044,.024],[.196,.712,-.053,.019]])
    const bag=([x,y,z],a)=>[.203+x+.006*sin(7*a),y-.21*x,-.055+z+.004*cos(7*a)]
    loft('pouch',14,[[.565,.037,.038],[.583,.068,.069],[.643,.064,.072],[.698,.051,.055]],bag)
    loft('rim',14,[[.676,.059,.065],[.687,.065,.069],[.712,.06,.066],[.715,.042,.047],[.68,.039,.041]],bag)

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.182,1.103,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.14,1.117,0,.052],[.184,1.088,0,.078],[.217,1.049,0,.077],[.252,.982,0,.069]],12)
      arm('rib',[[.238,1.006,0,.073],[.249,.99,0,.077],[.26,.97,0,.075],[.265,.963,0,.063]],12)
      joint('forearm'+side,[s*.299,.897,0],'arm'+side)
      arm('skin',[[.24,1.024,0,.056],[.273,.956,0,.055],[.299,.897,0,.049],[.324,.849,.005,.051],
        [.363,.769,.024,.038],[.39,.72,.03,.033]],12)
      arm('keeper',[[.362,.776,.025,.04],[.369,.768,.026,.047],[.392,.716,.031,.041],[.396,.71,.031,.036]])
      arm('glove',[[.386,.731,.03,.034],[.4,.695,.036,.041,.051],[.416,.665,.039,.033,.051],[.423,.65,.041,.028,.044]])
      arm('skin',[[.395,.704,.053,.017],[.381,.675,.072,.021],[.373,.648,.083,.016],[.377,.631,.088,.009]],7)
      for(let j=0;j<4;j++){
        const z=.006+.023*j,y=.581+.006*abs(j-2)+.008*max(0,1-j),x=.453-.004*j
        arm('skin',[[.416,.674,z,.017,.011],[.427,.642,z,.019,.013],
          [x,y+.024,z,.015,.012],[x,y+.008,z+.004,.012,.011],[x-.006,y,z+.007,.006,.006]],6)
      }
      joint('leg'+side,[s*.093,.697,0])
      joint('shin'+side,[s*.119,.407,.008],'leg'+side)
      loft('pants',14,[[.236,.069,.077,.13*s],[.292,.085,.09,.129*s],
        [.332,.076,.081,.124*s],[.356,.084,.09,.122*s],[.4,.085,.095,.119*s,.009],[.454,.084,.093,.116*s,.008],
        [.534,.09,.104,.11*s],[.618,.098,.117,.098*s],[.706,.101,.135,.091*s],
        [.75,.095,.138,.086*s],[.774,.083,.121,.085*s]],
        ([x,y,z],a)=>{
          const inside=-s*sin(a),t=clamp((y-.613)*16),center=clamp((inside-.68)*4.5)
          const fold=clamp(1-abs(y-.341)*10)
          return [x-s*center*t*.007,y+.011*sin(2*a+62*y)*fold,
            z*(1+t*(.064*inside+.139*inside**2+1.43*center))]
        })
      loft('patch',10,[[.342,.033,.012],[.357,.055,.016],[.433,.062,.016],[.46,.046,.012]],
        ([x,y,z])=>[s*.12+x,y+.1*s*x,.096+z-5*x*x-2.9*(y-.404)**2])
      loft('belt',12,[[.565,.098,.115],[.574,.104,.12],[.604,.106,.122],[.611,.099,.116]],
        ([x,y,z])=>[x+s*.103,y+.29*s*x,z])
      stem('keeper',6,[[s*.148,.756,.104,.018],[s*.166,.68,.105,.018],[s*.171,.604,.087,.019]])
      loft('cuff',12,[[.207,.077,.08],[.22,.09,.095],[.261,.093,.098],[.273,.083,.09]],
        ([x,y,z])=>[x+.13*s,y+.009*s*x/.09-.05*z,z])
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
      for(let i=0;i<4;i++){
        const v=[.14,.105,.085,.081][i],u=i%2?.036:-.036
        const lace=(x,y,z)=>[s*(.137+.41*z)+.912*x,y,.912*z-s*.41*x,.005]
        stem('lace',5,[lace(u,.089+.028*i,v),lace(0,.103+.028*i,v+.007),lace(-u,.117+.028*i,v-.022)])
      }
    }
    joint('head',[0,1.222,0])
    const portrait=new Set(),eyes=new Set()
    const pad=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2))
    const front=x=>.017+.19*Math.sqrt(max(0,1-(x/.195)**2))
    loft('face',32,[[1.235,.036,.061,0,.079],[1.242,.069,.09,0,.072],[1.26,.098,.119,0,.058],
      [1.290,.135,.146,0,.045],[1.314,.157,.16,0,.038],[1.341,.174,.172,0,.03],
      [1.368,.185,.182,0,.024],[1.392,.19,.186,0,.02],[1.410,.192,.188,0,.018],
      [1.429,.194,.189,0,.017],[1.450,.195,.19,0,.017],[1.471,.195,.19,0,.017],
      [1.493,.196,.191,0,.016],[1.520,.197,.19,0,.015],[1.572,.187,.181,0,.012],[1.636,.131,.15]],
      ([x,y,z])=>{
        const dx=abs(x)-.084
        const relief=.014*pad(dx-.024,y-1.365,.056,.036)-.017*pad(dx,y-1.427,.042,.034)
          +.007*pad(dx,y-1.494,.056,.022)+.009*pad(x,y-1.397,.021,.042)
          +.009*pad(x,y-1.314,.064,.019)-.005*pad(dx+.012,y-1.330,.018,.014)
        const p=[x,y,z+clamp(z*9)*relief]
        if(z>.076)portrait.add(p)
        return p
      })
    loft('nose',8,[[1.346,.01,.01,0,.199],[1.352,.019,.016,0,.205],[1.36,.023,.022,0,.208],
      [1.369,.022,.023,0,.21],[1.377,.017,.018,0,.21],[1.392,.012,.013,0,.204],[1.419,.01,.009,0,.2]])

    loft('hair',24,[[1.265,.115,.062,0,-.098],[1.299,.176,.101,0,-.102],
      [1.377,.209,.148,0,-.088],[1.459,.228,.18,0,-.073],[1.523,.23,.228,0,-.022],
      [1.584,.218,.218,0,-.014],[1.649,.195,.198,0,-.017],[1.704,.142,.147,0,-.015],
      [1.732,.087,.093,0,-.012],[1.741,.029,.028,0,-.014]],([x,y,z],a)=>{
        const groove=.005*sin(14*a+13*y)
        return [x+groove*sin(a),y-.009*clamp((y-1.64)*16)*Math.exp(-900*x*x),z+groove*cos(a)]
      })
    for(const s of [-1,1]){
      const lid=a=>[-.047*sin(a),(cos(a)>0?.037:.029)*cos(a)-s*.002*sin(a)]
      sweep('eye',20,[[.82,-.03],[1.04,-.01],[1,.001],[.83,.005],[.55,.009],[.26,.011]],
        ([r,d],a)=>{
          const [u,v]=lid(a),x=s*.084+r*u
          const p=[x,1.427+r*v,front(x)+d]
          eyes.add(p)
          return p
        })
      stem('lash',4,Array.from({length:13},(_,i)=>{
        const a=-s*(i-6)*.289,[u,v]=lid(a),x=s*.084+u
        return [x,1.427+v,front(x)+.001,.001+.0064*max(0,cos(a+.22*s))**.55]
      }))
      stem('lash',4,[[s*.12,1.445,front(.12)+.005,.007],[s*.133,1.446,front(.133)+.007,.006],
        [s*.147,1.454,front(.147)+.012,.001]])
      stem('brow',6,[[.038,1.484,.002],[.044,1.489,.008],[.063,1.494,.01],
        [.091,1.497,.01],[.117,1.493,.007],[.14,1.484,.002]].map(([x,y,r])=>[s*x,y,front(x)+.006,r,.75*r]))
      oval('ear',[s*.188,1.390,.036],[.043,.058,.049],9,5,([x,y,z])=>{
        const bowl=pad(y-1.395,z-.03,.027,.024)
        return [x+s*(.26*(y-1.395)-.032*bowl),y,z-.013*pad(x-s*.204,y-1.395,.019,.032)]
      })

      for(let i=0;i<3;i++){
        const a=1.59+i*.59
        const lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.027,w]
        stem('hair',6,[lock(a,1.59,.16,.054),lock(a,1.471,.189,.046),lock(a-.05,1.387,.183,.048),
          lock(a-.21,1.328,.158,.047),[s*.153,1.296,-.021,.03]])
      }
      stem('fringe',8,[[s*.16,1.536,.102,.049],[s*.182,1.478,.106,.038],[s*.181,1.419,.106,.021],
        [s*.176,1.362,.111,.012],[s*.182,1.322,.119,.009],[s*.169,1.291,.134,.001]])
      stem('fringe',7,[[s*.18,1.513,.102,.029],[s*.208,1.48,.076,.026],
        [s*.222,1.458,.061,.014],[s*.248,1.452,.046,.001]])
      // Gather the hair below each ear, then weave it in front of the collar.
      stem('hair',9,[[s*.163,1.352,-.046,.051],[s*.171,1.301,.022,.049],
        [s*.163,1.267,.088,.043],[s*.163,1.234,.143,.033]])
      for(let i=0;i<3;i++){
        loft('plait',6,Array.from({length:20},(_,j)=>{
          const t=j/19,phase=2*PI*(i/3+1.28*t),r=.026+.013*t-.01*clamp((t-.91)*11)
          const x=.154+.008*t+.61*r*sin(phase)+.009*sin(t*PI)
          return [1.029+.232*t,.7*r,.8*r,s*x,.236-.129*t**3+.44*r*sin(2*phase)]
        }))
      }
      stem('tie',8,[[s*.154,1.046,.236,.033],[s*.153,1.032,.237,.035],[s*.152,1.013,.236,.031]])
      stem('plait',8,[[s*.152,1.024,.236,.024],[s*.148,.994,.233,.037],[s*.149,.965,.227,.034],
        [s*.161,.932,.228,.02],[s*.156,.903,.219,.002]])
      stem('plait',6,[[s*.121,1,.22,.013],[s*.123,.965,.222,.017],[s*.133,.927,.22,.002]])
    }
    // Curve the fringe along the forehead below the eyecups.
    function fringe(rows){
      const dir=Math.sign(rows.at(-1)[0]-rows[0][0])
      sweep('fringe',8,rows,([x,y,r,d],a)=>[x,y+r*cos(a),.221-2.14*x*x+dir*d*sin(a)])
    }
    fringe([[.034,1.564,.016,.019],[-.013,1.569,.033,.036],[-.058,1.553,.03,.046],
      [-.104,1.532,.025,.042],[-.148,1.509,.019,.033],[-.181,1.49,.014,.024],[-.201,1.496,.002,.003]])
    fringe([[.059,1.594,.012,.011],[.041,1.565,.029,.027],[.019,1.539,.031,.038],
      [-.007,1.527,.024,.036],[-.025,1.515,.016,.031],[-.048,1.505,.009,.021],[-.078,1.492,.002,.003]])
    fringe([[.048,1.584,.025,.022],[.059,1.561,.035,.025],[.055,1.543,.034,.026],
      [.044,1.522,.029,.022],[.031,1.503,.02,.017],[.015,1.488,.01,.012],[-.008,1.471,.001,.002]])
    fringe([[.068,1.574,.025,.02],[.096,1.549,.045,.031],[.13,1.537,.037,.032],
      [.156,1.515,.027,.028],[.176,1.488,.022,.019],[.194,1.48,.013,.011],[.216,1.483,.002,.003]])

    // A pitched strap passes behind the ears and under the two padded eyecups.
    loft('strap',32,[[1.464,.225,.242],[1.47,.251,.26],[1.509,.251,.26],[1.517,.222,.242]],
      ([x,y,z])=>[x,y+.45*z,z-.014])
    stem('bridge',8,[[-.046,1.62,.22,.018],[0,1.633,.227,.02],[.046,1.62,.22,.018]])
    for(const s of [-1,1]){
      buckle(s*.227,1.54,.099,.031,.027,.006,s*1.12,-.38*s)
      const lens=(u,v,d)=>[s*.101+.92*u+s*(.392*d-.177*v),1.626+.887*v+.462*d,
        .179-.43*s*u+.819*d-.42*v]
      const disc=(tag,rows)=>sweep(tag,20,rows,([r,d],a)=>lens(r*cos(a),r*.94*sin(a),d))
      disc('bridge',[[.079,-.042],[.105,-.014],[.106,.001],[.095,.014]])
      disc('brass',[[.09,.004],[.096,.012],[.094,.037],[.088,.043],[.076,.043],[.073,.032]])
      disc('glass',[[.077,.032],[.073,.039],[.052,.047],[.025,.051]])
      for(let i=0;i<4;i++){
        const a=i*PI/2+PI/4
        oval('stud',lens(.091*cos(a),.086*sin(a),.035),[.007,.007,.007],5,3)
      }
    }
    const brass=[[196,133,50],[.025,.012,.002],1,.66,.29,.1]
    const stitch=[149,92,53],ink=[58,28,24]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.027),up=n[1]
      const dash=t=>sin(t*335)>.04
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([208,121,89],[241,171,128],(y-1.231)*7)
          c=mix(c,[236,111,94],.69*pad(x-.116,y-1.37,.061,.037))
          if(z>.093){
            const r=hypot((x-.084)/.051,(y-1.427)/.039)
            c=mix(c,[171,88,59],.55*clamp((1.46-r)*2))
            c=mix(c,[255,211,162],.58*pad(x,y-1.397,.015,.027))
            const u=x/.06,top=1.323+.007*u*u,h=top-y,open=.037*(1-u*u)
            c=mix(c,[201,85,62],pad(x,h-.028,.054,.015))
            if(u<1&&h>-.003&&h<open+.003){
              c=[87,35,29]
              if(h>.002&&h<.014*(1-u*u)&&u<.84)c=[255,249,228]
              if(h>.023+.02*u*u&&h<open)c=[229,123,106]
            }
            c=mix(c,[118,48,36],pad(x-.062,h,.006,.005))
            ao-=.21*pad(x,y-1.349,.031,.014)
          }
          ao-=.31*clamp((y-1.483)*12)+.12*clamp((x-.14)*18)
          return [c,undefined,ao,0,.69,.12]
        }
        case 'eye':{
          const u=(X-Math.sign(X)*.08)/.031,v=(y-1.427)/.034,r=hypot(u,v)
          c=mix([240,230,213],[170,125,104],(v-.24)*.86)
          if(r<1){
            c=mix([65,31,20],[242,148,51],.34-.64*v+.055*sin(23*atan2(u,v)))
            c=mix(c,ink,(r-.82)*5.6)
            c=mix(c,[27,15,14],(.614-hypot(u,(v-.063)*.94))*18)
            if(hypot(u+.31,v-.39)<.176||hypot(u-.41,v+.32)<.1)
              return [[255,255,250],[.58,.56,.52],1,0,.18,0]
          }
          return [c,undefined,1,0,.23,0]
        }
        case 'lash':return [[47,22,16],undefined,1,0,.63,.06]
        case 'brow':return [[78,39,25],undefined,1,0,.67,.15]
        case 'ear':return [mix([241,152,109],[172,66,42],.49*pad(x-.204,y-1.395,.019,.032)
          +.61*pad(z-.034,y-1.395,.023,.029)),undefined,1,0,.67,.12]
        case 'nose':{
          c=mix([242,173,130],[228,121,86],.55*pad(x,y-1.361,.04,.015))
          c=mix(c,[155,69,44],pad(x-.016,y-1.354,.006,.004))
          return [c,undefined,1,0,.61,.12]
        }

        case 'skin':return [[238,161,113],undefined,y>1.11?.83:1-.21*pad(x-.258,y-.957,.044,.036),0,.64,.12]
        case 'hair':case 'plait':case 'fringe':{
          const flow=tag==='hair'?39*a+23*y:tag==='fringe'?247*(y-2.6*(x-.171)**2):202*x+79*y+2*sin(69*y)
          const glint=pad(y-1.54+.027*cos(a*5),0,.026,1)
          c=mix([39,20,16],[129,79,51],.39+.22*up+.1*sin(flow+2*w)+.17*glint+.12*b)
          ao=1-.25*clamp(1-abs(y-1.49-.45*z)*19)-.3*clamp(1-abs(y-1.03)*22)
          return [c,undefined,ao,0,.55,.18]
        }
        case 'brass':
          if(y>1.42&&z>.15){
            const bevel=.92*(x-.101)-.43*(z-.179)
            const r=hypot(bevel,1.19*(y-1.645))
            if(r<.079||r>.09)return [[146,91,39],undefined,1,.63,.36,.11]
          }
          return brass
        case 'stud':return [[118,68,32],undefined,1,.72,.25,.1]
        case 'glass':{
          const u=.92*(x-.101)-.43*(z-.179),v=y-1.646
          const d=Math.sign(X)*u-.71*v
          c=mix([37,31,31],[153,154,149],.45-6*v)
          c=mix(c,[255,251,220],.68*clamp((.016-abs(d+.018))*260)+.44*clamp((.005-abs(d-.007))*340))
          return [c,[.018,.016,.012],1,.31,.115,0]
        }
        case 'shirt':case 'sleeve':case 'rib':
          c=mix([203,161,116],[255,244,212],.88+.16*up+.15*b)
          if(tag==='rib')ao=.9+.09*sin(58*a)
          if(tag==='shirt')ao=1-.28*clamp((x-.024)*20)
          break
        case 'vest':case 'pocket':case 'flap':case 'collar':{
          const u=abs(x-.101),h=y-4*u*u
          c=mix([156,59,31],[243,135,68],.53+.21*up+.17*b+.085*sin(15*a+14*y))
          let seam
          if(tag==='vest'){
            seam=z>0?x-.037-.1*max(0,y-.86)-.39*max(0,y-1.034):abs(y-1.044+.55*x*x)
            if(seam<.016)c=mix(c,[128,48,25],.43)
            if(z>0)ao-=.29*pad(u,y-.988,.05,.069)
            ao-=.26*pad(X+1.12*(y-.967),0,.074,1)+.26*clamp((.853-y)*20)
          }else if(tag==='collar'){
            seam=abs(x-.14+.7*(y-1.09))
            c=mix(c,[246,141,79],.24)
          }else{
            seam=min(.046-u,h-(tag==='flap'?.99:.944))
            if(tag==='pocket')ao=1-.4*clamp((h-.973)*47)
          }
          if(seam<.004)c=[123,48,26]
          else if(seam<.009&&dash(x+y))c=[251,171,99]
          break
        }
        case 'rope':{
          const twist=y>.79?260*(y-X*.68)+174*z+2.5*n[0]+1.6*n[2]:331*y+182*z+2*n[0]
          c=mix([86,48,22],[219,173,100],.57+.13*up+.35*sin(twist)+.09*g)
          break
        }
        case 'pants':case 'belt':case 'pouch':{
          c=mix([36,55,37],[130,144,74],.48+.25*up+.16*w+.14*b+.07*sin(61*y+15*x))
          if(tag==='belt'){
            const h=y>.68?abs(y-.768):abs(y-.588-.29*(x-.103))+.014
            c=h>.028?[83,45,27]:[53,74,47]
            if(h>.022&&h<.028&&dash(a*.2))c=[139,109,62]
          }
          if(tag==='pants'){
            ao-=.32*clamp((.066-x)*15)+.26*clamp((.319-y)*19)+.24*clamp((y-.68)*14)
            if(abs(z)<.004)c=[40,55,35]
          }
          if(tag==='pouch'){
            c=mix([162,63,28],[233,151,67],.5+.29*up+.22*b)
            if(abs(y-.614+.21*(X-.203))<.012)c=[250,207,134]
          }
          break
        }
        case 'patch':{
          const edge=min(.055-abs(x-.12),.059-abs(y-.402-.1*(x-.12)))
          c=edge<.006?[95,63,38]:edge<.011&&dash(x+y)?[209,166,98]:[155,115,68]
          break
        }
        case 'lace':return [[225,173,97],undefined,1,0,.7,.26]
        case 'sole':c=y>.026?[131,73,37]:cos(183*z+48*x)>.4?[38,26,22]:[61,40,29];break
        case 'boot':{
          const u=.912*(x-.137)-.41*z,v=.912*z+.41*(x-.137)
          c=mix([64,35,26],[157,78,38],.39+.21*up+1.32*v+.16*sin(88*y+1.5*w))
          const toe=v-.123+4.4*u*u
          if(abs(toe)<.004||abs(y-.144+3*u*u)<.004&&v>.051)c=[63,32,22]
          if(abs(toe-.009)<.0025&&dash(x+z))c=mix(c,stitch,.51)
          ao=1-.37*clamp((y-.2)*29)-.26*clamp((.064-y)*35)
          break
        }
        case 'strap':case 'bridge':case 'tie':case 'keeper':case 'glove':case 'rim':case 'cuff':{
          c=mix([58,28,20],[149,82,44],.48+.2*up+.12*b+.09*sin(143*y+67*x))
          if(tag==='strap')ao=1-.4*clamp((abs(y-1.496-.45*z)-.01)*90)
          if(tag==='tie'||tag==='keeper')ao=.82+.17*sin(514*(y-.38*x))
          if(tag==='bridge'||tag==='glove')ao=.71
          return [c,undefined,ao,0,.48,.28]
        }
      }
      return [c,undefined,ao,0,tag==='boot'?.5:.81,.33]
    }
    const mesh=finish('Canopy Climber',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Give the face and corneas more atlas area without changing their geometry.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const [a,b,c]=face.map(i=>mesh.points[i])
      const n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)))
      const scale=eyes.has(a)&&n[2]>.35 ? 5 : face.every(i=>portrait.has(mesh.points[i])) ? 2.6 : 1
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
      for(const side of ['L','R'])pup.pose['arm'+side]={rot:[-.9*sin(phase),0,(side==='L'?1:-1)*sin(phase)]}
      pup.pose.head={rot:[1.1*sin(phase),3*sin(phase),0]}
      pup.pose.cloak={rot:[3*sin(phase),0,1.8*sin(phase)]}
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
    // Blend within each limb so the hands cannot influence the hip gear.
    // The arm coordinate follows the 30 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      cloak:[-.02,.082]
    }
    function influence(name,[x,y]){
      if(name==='head')return 1
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind.endsWith('arm') ? .866*(py-y)+.5*(abs(x)-abs(px)):py-y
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
  return {id:'canopy_climber_f',name:'Canopy Climber',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
