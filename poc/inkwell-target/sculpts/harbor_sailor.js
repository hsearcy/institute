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
    const box=(tag,rows)=>sweep(tag,16,rows,([y,w,d,x,z],a)=>[x+w*round(sin(a)),y,z+d*round(cos(a))])
    loft('shirt',18,[[.694,.166,.117],[.76,.18,.14],[.79,.174,.134],[.927,.186,.141],
      [1.047,.202,.139],[1.105,.167,.103],[1.132,.076,.071]],
      ([x,y,z],a)=>[x,y,z+.005*sin(9*a+12*y)*clamp((.93-y)*9)])
    loft('belt',18,[[.677,.185,.139],[.684,.194,.147],[.742,.19,.145],[.75,.174,.127]])
    box('buckle',[[.675,.032,.01,0,.15],[.684,.047,.015,0,.15],
      [.74,.047,.015,0,.15],[.75,.032,.01,0,.15]])
    oval('skin',[0,1.158,0],[.08,.117,.077],10,4)
    // Sweep the open vest around the back, with a flared hem and turned-in edges.
    const panel=[
      [.642,.239,.179,.46],[.642,.22,.159,.46],[.822,.178,.135,.4],
      [1.039,.194,.131,.36],[1.116,.171,.09,.49],[1.139,.183,.101,.5],
      [1.111,.209,.135,.45],[1.034,.219,.166,.36],[.934,.21,.17,.36],
      [.82,.207,.161,.4],[.743,.217,.169,.43],[.659,.241,.18,.46]]
    sweep('vest',panel.length,Array.from({length:25},(_,i)=>i/12-1),(t,_,i,j)=>{
      const [h,w,d,gap]=panel[j],a=PI+t*(PI-gap)
      const side=abs(sin(a)),top=clamp((h-1.02)*9)
      return [w*sin(a),h+.034*side**2*clamp((.79-h)*7)-top*(.023*side+.029*max(0,cos(a))),
        d*cos(a)*(1+.24*side**2)]
    })
    loft('scarf',20,[[1.088,.106,.133],[1.113,.126,.151],[1.152,.113,.129],[1.17,.079,.093]],
      ([x,y,z],a)=>[x,y-.052*max(0,cos(a))**3+.009*sin(2*a),z])
    loft('scarf',16,[[1.058,.012,.009,0,-.157],[1.11,.128,.034,0,-.131],
      [1.144,.132,.038,0,-.112],[1.175,.088,.031,0,-.087]],
      ([x,y,z],a)=>[x,y+.005*sin(3*a),z+.019*(x/.12)**2])
    oval('knot',[0,1.084,.157],[.026,.031,.024],12,5)
    for(const s of [-1,1]){
      sweep('collar',8,[[.163,1.057,.138,.003,.004],[.13,1.092,.137,.04,.018],
        [.119,1.105,.105,.043,.029],[.108,1.114,.052,.037,.042],[.099,1.113,-.059,.034,.039]],
        ([x,y,z,w,h],a)=>[s*x+w*cos(a),y-h*sin(a)-s*.34*w*cos(a),z])
      stem('tail',9,[[s*.012,1.074,.152,.016],[s*.036,1.023,.16,.029,.015],
        [s*.052,.997,.153,.021,.012],[s*.058,.965+s*.004,.146,.002]])
      loft('pocket',14,[[.892,.011,.006],[.91,.038,.011],[.994,.041,.013],[1.003,.04,.009]],
        ([x,y,z])=>[x+s*.148,y,.143+z-.54*s*x-4*x*x])
    }
    for(let i=0;i<4;i++){
      const y=.731+.082*i,x=.091+.081*max(0,.935-y)
      oval('button',[-x,y,.164+.006*cos(i*2)],[.011,.011,.008],8,4)
    }
    // Hang three turns of line from the belt on the left hip.
    joint('cloak',[.198,.702,.054])
    for(let i=-1;i<=1;i++){
      const loop=[]
      for(let j=0;j<=16;j++){
        const a=.08+j*(PI-.08)/8,drop=1-cos(a),u=(.067+.007*i)*sin(a)
        loop.push([.181+.014*drop-.67*u+.011*i,.681-(.097+.008*i)*drop,.085+.74*u+.011*i,.012])
      }
      stem('rope',8,loop)
    }
    stem('rope',6,[[.194,.67,.074,.012],[.162,.592,.128,.012],[.157,.51,.137,.012],[.166,.439,.131,.011]])
    stem('rope',6,[[.193,.664,.073,.012],[.251,.59,.036,.012],[.239,.489,.039,.012],[.253,.423,.042,.011]])
    stem('keeper',8,[[.164,.736,.056,.023],[.19,.693,.074,.026],[.198,.655,.087,.024],[.182,.636,.066,.018]])

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.193,1.04,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.144,1.059,0,.065],[.182,1.036,0,.083],[.223,.99,0,.079],
        [.259,.927,0,.075],[.284,.888,0,.079],[.302,.849,0,.072]],13)
      joint('forearm'+side,[s*.301,.856,0],'arm'+side)
      arm('skin',[[.273,.909,0,.052],[.301,.856,0,.055],[.33,.803,.004,.052],
        [.379,.715,.021,.037],[.393,.684,.03,.041,.048],[.409,.658,.038,.041,.054],
        [.421,.629,.039,.034,.055],[.432,.609,.039,.024,.046]],12)
      arm('roll',[[.285,.894,0,.075],[.292,.881,0,.084],[.305,.857,0,.077],
        [.316,.839,0,.085],[.325,.821,0,.075],[.328,.815,0,.055]],16)
      arm('skin',[[.401,.679,.044,.018],[.389,.655,.063,.024],[.381,.632,.077,.019],
        [.378,.61,.086,.016],[.38,.602,.086,.012],[.383,.599,.085,.006]],8)
      for(let j=0;j<4;j++){
        const z=.004+.023*j,y=.54+.005*abs(j-2)+.009*max(0,1-j),x=.465-.004*j
        arm('skin',[[.412,.651,z,.016,.009],[.426,.625,z,.02,.013],
          [.443,.593,z,.018,.013],[x-.004,y+.024,z,.016,.012],
          [x,y+.008,z,.013,.011],[x-.003,y,z,.006,.006]],8)
      }
      joint('leg'+side,[s*.095,.632,0])
      joint('shin'+side,[s*.12,.39,.008],'leg'+side)
      loft('pants',14,[[.259,.08,.082,.131*s],[.305,.096,.096,.129*s],
        [.331,.083,.084,.124*s],[.349,.091,.092,.123*s],[.381,.098,.102,.122*s,.009],[.415,.094,.099,.117*s,.008],
        [.49,.091,.104,.114*s],[.553,.097,.111,.104*s],[.612,.101,.126,.096*s],
        [.678,.099,.133,.091*s],[.702,.09,.125,.086*s]],
        ([x,y,z],a)=>{
          const inside=-s*sin(a),t=clamp((y-.553)*16),center=clamp((inside-.68)*4.5)
          const fold=clamp(1-abs(y-.341)*10)
          return [x-s*center*t*.007,y+.011*sin(2*a+62*y)*fold,
            z*(1+t*(.064*inside+.139*inside**2+1.43*center))]
        })
      loft('cuff',16,[[.207,.081,.084,.13*s],[.217,.096,.098,.13*s],
        [.275,.098,.099,.129*s],[.291,.086,.09,.128*s]],
        ([x,y,z],a)=>[x,y+.008*s*sin(a)-.005*cos(a),z])
      function boot(tag,rows){
        sweep(tag,18,rows,([y,w,d,z=0],a)=>{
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
    loft('face',40,[[1.175,.036,.061,0,.079],[1.182,.069,.09,0,.072],[1.2,.098,.119,0,.058],
      [1.23,.135,.146,0,.045],[1.254,.157,.16,0,.038],[1.281,.174,.172,0,.03],
      [1.308,.185,.182,0,.024],[1.332,.19,.186,0,.02],[1.35,.192,.188,0,.018],
      [1.369,.194,.189,0,.017],[1.39,.195,.19,0,.017],[1.411,.195,.19,0,.017],
      [1.433,.196,.191,0,.016],[1.46,.197,.19,0,.015],[1.512,.187,.181,0,.012],[1.576,.131,.15]],
      ([x,y,z])=>{
        const dx=abs(x)-.084
        const relief=.014*pad(dx-.024,y-1.305,.056,.036)-.017*pad(dx,y-1.367,.042,.034)
          +.007*pad(dx,y-1.434,.056,.022)+.009*pad(x,y-1.337,.021,.042)
          +.009*pad(x,y-1.254,.064,.019)-.005*pad(dx+.012,y-1.27,.018,.014)
        const p=[x,y,z+clamp(z*9)*relief]
        if(z>.076)portrait.add(p)
        return p
      })
    loft('nose',16,[[1.285,.012,.011,0,.205],[1.29,.028,.021,0,.209],[1.3,.037,.03,0,.211],
      [1.312,.035,.031,0,.212],[1.324,.025,.022,0,.21],[1.34,.014,.012,0,.205],[1.359,.01,.009,0,.2]])
    oval('hair',[0,1.394,-.056],[.213,.205,.182],20,6,
      ([x,y,z])=>{
        const nape=clamp((1.344-y)*10)*clamp(-z*12)
        return [x*(1+.15*nape),y,z+.052*nape]
      })
    for(const s of [-1,1]){
      const lid=a=>[-.044*sin(a),(cos(a)>0?.037:.029)*cos(a)-s*.002*sin(a)]
      sweep('eye',24,[[.82,-.03],[1.04,-.01],[1,.001],[.83,.005],[.55,.009],[.26,.011]],
        ([r,d],a)=>{
          const [u,v]=lid(a),x=s*.084+r*u
          const p=[x,1.367+r*v,front(x)+d]
          eyes.add(p)
          return p
        })
      stem('lash',6,Array.from({length:15},(_,i)=>{
        const a=-s*(i-7)*.251,[u,v]=lid(a),x=s*.084+u
        return [x,1.367+v,front(x)+.001,.001+.0053*max(0,cos(a+.22*s))**.55]
      }))
      stem('brow',8,[[.038,1.431,.003],[.044,1.436,.011],[.063,1.442,.014],
        [.091,1.443,.013],[.117,1.437,.009],[.14,1.424,.002]].map(([x,y,r])=>[s*x,y,front(x)+.006,r,.75*r]))
      oval('ear',[s*.188,1.33,.036],[.043,.058,.049],14,6,([x,y,z])=>{
        const bowl=pad(y-1.335,z-.03,.027,.024)
        return [x+s*(.26*(y-1.335)-.032*bowl),y,z-.013*pad(x-s*.204,y-1.335,.019,.032)]
      })
      for(let i=0;i<5;i++){
        const a=1.72+i*.315,tip=i?1.218+.019*cos(7*a)+.009*s*sin(i):1.252
        const lock=(angle,y,r,w)=>[s*r*sin(angle)*(1-.11*clamp((1.385-y)*8)),y,r*cos(angle)-.045,w]
        stem('hair',8,[lock(a,1.447,.149,.054),lock(a+.05,1.37,.17,.063),
          lock(a+.02,1.315,.167,.053),lock(a-.048,tip+.043,.163,.045),
          lock(a-.118,tip+.014,.172,.023),lock(a-.21,tip,.188,.003)])
      }
      stem('hair',8,[[s*.157,1.469,.014,.052],[s*.18,1.412,.017,.049],
        [s*.195,1.38,.006,.033],[s*.221,1.36,.001,.016],[s*.249,1.368,-.014,.003]])
      stem('hair',9,[[s*.155,1.496,.08,.065],[s*.164,1.425,.079,.055],
        [s*.173,1.389,.089,.036],[s*.173,1.353,.093,.019],[s*.169,1.317,.104,.003]])
      stem('hair',9,[[s*.128,1.493,.116,.05],[s*.15,1.458,.115,.05],
        [s*.18,1.417,.114,.039],[s*.206,1.397,.091,.025],[s*.232,1.395,.081,.014],[s*.251,1.41,.064,.003]])
    }
    // Shape the curl in profile so its tip turns up clear of the brow.
    function fringe(rows){
      const dir=Math.sign(rows.at(-1)[0]-rows[0][0])
      sweep('fringe',10,rows,([x,y,r,d],a)=>[x,y+r*cos(a),.211-2.14*x*x+dir*d*sin(a)])
    }
    fringe([[.034,1.534,.016,.019],[-.013,1.519,.033,.036],[-.058,1.498,.036,.046],
      [-.104,1.482,.034,.042],[-.148,1.47,.025,.033],[-.181,1.481,.016,.024],[-.201,1.509,.002,.003]])
    fringe([[.091,1.556,.012,.011],[.053,1.532,.029,.027],[.015,1.514,.031,.038],
      [-.018,1.499,.032,.036],[-.033,1.485,.027,.031],[-.041,1.467,.018,.021],[-.044,1.447,.002,.005]])
    fringe([[.128,1.53,.025,.022],[.106,1.523,.035,.025],[.083,1.514,.034,.026],
      [.067,1.504,.029,.022],[.052,1.495,.02,.017],[.041,1.485,.011,.012],[.026,1.477,.002,.003]])
    fringe([[.077,1.531,.025,.02],[.104,1.503,.043,.031],[.129,1.484,.042,.032],
      [.148,1.463,.032,.028],[.173,1.45,.022,.019],[.182,1.451,.013,.011],[.193,1.464,.002,.003]])
    // Use four samples per knit rib so the grooves also break the silhouette.
    const tilt=([x,y,z],a)=>{
      const t=clamp((y-1.543)/.177),rib=.0045*cos(24*a)*(1-t)
      return [x+rib*sin(a)+.013*t,y+(.42*z+.024*x+.005*sin(3*a)-.047*max(0,cos(a))**2)*(1-t),z+rib*cos(a)-.027-.032*t]
    }
    loft('cap',96,[[1.546,.22,.238],[1.6,.204,.222],[1.638,.179,.19],
      [1.675,.144,.15],[1.702,.092,.104],[1.72,.027,.029]],tilt)
    loft('brim',96,[[1.456,.21,.23],[1.461,.232,.256],[1.475,.241,.267],
      [1.541,.234,.25],[1.558,.227,.242],[1.565,.215,.228],[1.562,.203,.216]],tilt)

    const brass=[[147,103,53],[.022,.011,.003],1,.61,.4,.14]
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
            const smile=y-1.254-3.42*x*x
            c=mix(c,[255,201,149],.63*pad(x,smile+.011,.046,.006))
            c=mix(c,[131,54,36],clamp((.0037-abs(smile))*510)*clamp((.08-x)*240))
            c=mix(c,[129,50,35],pad(x-.075,smile,.006,.006))
            ao-=.21*pad(x,y-1.289,.031,.014)
          }
          ao-=.31*clamp((y-1.423)*12)+.12*clamp((x-.14)*18)
          return [c,undefined,ao,0,.69,.12]
        }
        case 'eye':{
          const u=(X-Math.sign(X)*.081)/.03,v=(y-1.367)/.032,r=hypot(u,v)
          c=mix([240,230,213],[170,125,104],(v-.24)*.86)
          if(r<1){
            c=mix([65,31,20],[204,127,55],.34-.64*v+.055*sin(23*atan2(u,v)))
            c=mix(c,ink,(r-.82)*5.6)
            c=mix(c,[27,15,14],(.614-hypot(u,(v-.063)*.94))*18)
            if(hypot(u+.31,v-.39)<.148||hypot(u-.41,v+.32)<.083)
              return [[255,255,250],[.58,.56,.52],1,0,.18,0]
          }
          return [c,undefined,1,0,.23,0]
        }
        case 'lash':return [[47,22,16],undefined,1,0,.63,.06]
        case 'brow':return [[78,39,25],undefined,1,0,.67,.15]
        case 'ear':return [mix([241,152,109],[172,66,42],.49*pad(x-.204,y-1.335,.019,.032)
          +.61*pad(z-.034,y-1.335,.023,.029)),undefined,1,0,.67,.12]
        case 'nose':{
          c=mix([238,149,110],[214,110,76],.74*pad(x,y-1.301,.04,.015))
          c=mix(c,[155,69,44],pad(x-.016,y-1.294,.006,.004))
          return [c,undefined,1,0,.61,.12]
        }
        case 'skin':return [[226,146,105],undefined,y>1 ? .76 : 1-.28*clamp(1-abs(y-.831)*27),0,.66,.12]
        case 'fringe':{
          const flow=y-1.48-2.9*(x-.157)**2
          const sheen=pad(flow-.011,x-.115,.012,.071)
          c=mix([53,25,19],[137,76,47],.35+.21*up+.24*sheen+.038*sin(431*flow+2*b))
          return [c,undefined,1-.31*clamp((y-1.486)*24),0,.66,.15]
        }
        case 'hair':{
          const strand=sin(44*a-23*y+3*w)
          const glint=exp(-((y-1.395-.024*cos(a*5)-.008*strand)**2/.001))
          c=mix([52,25,20],[136,75,47],.41+.22*up+.048*strand+.17*glint+.12*b)
          return [c,undefined,1-.36*clamp((y-1.412-.24*z)*14),0,.65,.19]
        }
        case 'brim':case 'cap':{
          const h=y-.42*(z+.027)-.024*X-.005*sin(3*a)+.047*max(0,cos(a))**2
          const t=tag==='cap'?clamp((h-1.54)*5.5):0
          const angle=atan2(X-.013*t,(z+.027+.032*t)*.92)
          const rib=24*angle+.12*sin(31*h)
          const groove=(.5-.5*cos(rib))**3
          c=mix([117,66,29],[200,141,59],.695+.045*up+.055*sin(rib)+.1*w-.43*groove)
          ao=tag==='cap'?1-.3*clamp((1.598-h)*32):1-.29*clamp((1.494-h)*29)
          return [c,undefined,ao,0,.9,.32]
        }
        case 'shirt':case 'sleeve':case 'roll':{
          const shirt=tag==='shirt'
          const h=shirt?y-.36*x*x+.003*sin(43*y+19*X):.862*(y-.856)-.507*(x-.301)+.856
          const stripe=sin(2*PI*(h-.774)/.052+.12*w)
          c=mix([217,197,165],[55,73,91],(stripe-.19)*5)
          if(tag==='roll'){
            c=mix([158,130,100],[232,212,178],.59+.38*up)
            ao=1-.28*clamp(1-abs(h-.855)*90)
          }else if(shirt){
            ao=1-.34*clamp((.787-y)*32)-.34*clamp((y-1.015)*10)-.28*clamp((x-.043)*22)
          }else ao=1-.26*clamp((.931-h)*29)-.28*clamp((.242-x)*14)
          break
        }
        case 'scarf':case 'knot':case 'tail':{
          const fold=tag==='knot'?X+.26*y:tag==='tail'?x+.41*y:y+.048*cos(2*a)
          c=mix([86,26,26],[154,45,36],.61+.21*up+.21*sin(fold*157))
          ao=tag==='knot'?1:1-.27*clamp(1-hypot(X,y-1.08)*16)-.26*clamp((y-1.101)*19)
          break
        }
        case 'vest':case 'pocket':case 'collar':{
          const seam=[25,43,58],worn=[97,128,146]
          const hem=y-.642-.034*(x/.24)**2-.004
          const edge=x-.076-.092*max(0,.96-y)-.36*max(0,y-1.037)
          c=mix([40,58,75],[82,110,131],.48+.15*up+.24*w+.18*b+.43*(y-.9))
          if(tag==='pocket'){
            const u=abs(x-.148),h=y-.961,flap=h+.008-9*u*u
            if(flap>0)c=mix(c,worn,.26)
            if(abs(flap)<.004||u>.034||h<-.057+.35*u)c=seam
            if(hypot(u,h-.012)<.009)return brass
            ao=1-.38*clamp(1-abs(flap+.007)*64)
          }else if(tag==='collar'){
            const edge=abs(x-.163+.66*(y-1.063))
            c=mix(c,worn,.04+.08*up)
            if(abs(edge-.01)<.0035&&z>.109)c=seam
          }
          else{
            c=mix(c,[142,121,95],pad(x-.164,y-.716,.039,.046)*clamp(.31+.61*b+.29*g))
            let d=abs(hem-.016)
            if(z>0){
              d=min(d,abs(edge-.024))
              if(edge<.012)c=mix(c,worn,.34)
              if(y<1.02&&y>.698&&edge<.036){
                const v=(y-.68)%.082-.041
                if(X<0&&hypot(edge-.014,v-.01)<.014)c=seam
                if(X>0&&abs(v)<.004&&abs(edge-.015)<.012)c=seam
              }
              const slit=x-.18+.67*(y-.798)
              if(abs(slit)<.011&&abs(y-.798)<.04)c=abs(slit)>.006?seam:mix(c,worn,.23)
              ao-=.29*clamp((y-1.017)*12)+.26*clamp(1-abs(x-.146)*22)*clamp(1-abs(y-.941)*16)
            }else{
              d=min(d,abs(y-1.017+.21*x*x))
              if(y>1.02)c=mix(c,worn,.14)
              ao-=.36*clamp((y-1.029)*11)
            }
            if(d<.0035)c=seam
            else if(d<.009&&dash(y+X+z))c=mix(c,worn,.61)
          }
          break
        }
        case 'rope':{
          const twist=sin(360*y+190*z+108*X+2.4*n[0]-1.6*n[2])
          c=mix([82,48,25],[166,123,75],.57+.13*up+.31*twist)
          ao=1-.44*clamp((y-.594)*15)-.16*clamp((.212-X)*34)
          break
        }
        case 'pants':case 'cuff':{
          const h=y-.062*(x-.131)+.05*z,side=abs(z)
          c=mix([36,49,64],[90,107,126],.42+.27*up+.24*w+.12*b+.1*sin(71*y+16*x+2*w))
          if(tag==='cuff'){
            c=mix(c,[149,150,154],.43)
            if(abs(h-.221)<.004||side<.006)c=[62,77,89]
          }else{
            const knee=exp(-((y-.398)**2/.0025+(x-.122)**2/.003))
            c=mix(c,[146,151,149],.16*knee)
            ao=1-.35*clamp((y-.56)*10)-.31*clamp((.32-h)*33)-.3*clamp((.06-x)*17)
            const u=abs(x-.1)
            if(z<0&&u<.051&&y>.57+.45*u&&y<.684){
              if(u>.044||y<.578+.45*u)c=[31,45,62]
              else c=mix(c,[104,134,154],.2)
            }
            if(side<.005||z>0&&abs(x-.024)<.004&&y>.592)c=[34,50,65]
          }
          break
        }
        case 'sole':c=y>.026?[94,54,37]:[55,34,28];break
        case 'boot':{
          const u=.912*(x-.137)-.41*z,v=.912*z+.41*(x-.137)
          c=mix([64,35,26],[112,68,43],.39+.21*up+1.32*v+.16*sin(88*y+1.5*w))
          const toe=v-.123+4.4*u*u
          if(abs(toe)<.004||abs(y-.144+3*u*u)<.004&&v>.051)c=[63,32,22]
          if(abs(toe-.009)<.0025&&dash(x+z))c=mix(c,stitch,.51)
          ao=1-.37*clamp((y-.173)*29)-.26*clamp((.064-y)*35)
          break
        }
        case 'button':return brass
        case 'buckle':
          if(x>.035||abs(y-.713)>.025||X<.003&&abs(y-.713)<.0045)return brass
          c=[91,42,23];break
        case 'belt':case 'keeper':
          c=mix([71,31,19],[164,82,37],.54+.28*up+.22*b)
          if(tag==='belt'&&abs(y-.713)>.021)c=[69,34,20]
          break
      }
      const leather=['boot','belt','buckle','keeper','sole'].includes(tag)
      return [c,undefined,ao,0,leather ? .56 : .82,.36]
    }
    const mesh=finish('Harbor Sailor',options,paint)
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
    // Blend along each limb, so a nearby hand cannot influence the rope.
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
  return {id:'harbor_sailor',name:'Harbor Sailor',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
