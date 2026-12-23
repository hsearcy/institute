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
    loft('parka',24,[[.596,.204,.151],[.61,.229,.178],[.676,.228,.178],[.748,.181,.15],
      [.827,.184,.153],[.948,.205,.166],[1.039,.222,.163],[1.113,.195,.124],[1.15,.102,.086]],
      ([x,y,z],a)=>[x,y+.018*sin(a)**2*clamp((.75-y)*8),z+.005*sin(9*a+y*14)])
    oval('skin',[0,1.17,0],[.083,.114,.08],12,4)
    // Dip the storm collar at the chin and roll the lining over the edge.
    const collar=([x,y,z],a)=>[x,y-.118*max(0,cos(a+.09))**5,z+.043*max(0,cos(a))**2]
    loft('collar',24,[[1.112,.147,.132],[1.15,.179,.143],[1.208,.196,.143],[1.219,.185,.133],
      [1.19,.135,.095]],collar)
    loft('fleece',24,[[1.175,.162,.121],[1.227,.184,.134],[1.237,.161,.119],[1.209,.109,.084]],
      (p,a)=>collar([p[0],p[1]+.004*cos(14*a),p[2]],a))
    loft('flap',10,[[.735,.021,.009,0,.148],[.953,.022,.012,0,.166],[1.065,.024,.014,-.012,.177],
      [1.115,.032,.015,-.058,.174],[1.173,.031,.013,-.097,.147],[1.196,.023,.011,-.117,.126]])
    for(const [x,y,z] of [[-.092,1.16,.166],[-.017,1.06,.19],[0,.94,.18],[0,.825,.17]])
      oval('brass',[x,y,z],[.012,.012,.007],7,3)
    loft('belt',24,[[.723,.19,.153],[.73,.202,.166],[.787,.199,.166],[.794,.184,.149]])
    box('buckle',[[.724,.036,.008,0,.17],[.73,.048,.014,0,.17],[.786,.048,.014,0,.17],[.794,.036,.008,0,.17]])
    box('pouch',[[.6,.038,.03,-.182,.104],[.625,.055,.05,-.182,.104],[.716,.053,.047,-.182,.104]])
    loft('welt',12,[[.702,.059,.054,-.182,.104],[.726,.061,.055,-.182,.104],[.736,.056,.051,-.182,.104]])
    stem('brass',6,[[-.095,.77,.16,.007],[-.114,.78,.16,.007],[-.14,.759,.161,.007],[-.151,.708,.16,.007],
      [-.138,.697,.16,.007],[-.115,.704,.16,.007],[-.094,.754,.16,.007],[-.095,.77,.16,.007]])
    stem('strap',8,[[.165,.823,-.16,.024],[.181,.841,.065,.019],[.158,.934,.119,.025],
      [.166,1.058,.125,.025],[.171,1.129,.091,.026],[.166,1.151,.005,.025],[.149,1.098,-.161,.026]])
    box('slider',[[.934,.03,.012,.161,.13],[.989,.03,.012,.163,.133]],8)

    joint('cloak',[0,1.15,-.143])
    box('canvas',[[.737,.119,.056,0,-.216],[.76,.153,.088,0,-.213],[.935,.159,.09,0,-.209],
      [1.061,.142,.082,0,-.199],[1.087,.117,.061,0,-.19]],16)
    box('lid',[[.939,.125,.024,0,-.296],[.959,.152,.032,0,-.29],[1.04,.145,.039,0,-.265]],16)
    for(const s of [-1,1]){
      box('strap',[[.773,.017,.009,s*.094,-.304],[.931,.017,.011,s*.094,-.314],
        [.987,.017,.01,s*.094,-.325],[1.049,.018,.012,s*.094,-.297]],8)
      box('slider',[[.894,.024,.01,s*.094,-.325],[.941,.024,.011,s*.094,-.33]],8)
    }
    oval('hood',[0,1.116,-.171],[.214,.133,.139],20,8,
      ([x,y,z],a)=>[x,y+.046*sin(a)**2,z+.027*sin(31*y)])
    loft('fleece',24,[[1.171,.174,.113,0,-.151],[1.204,.194,.109,0,-.143],
      [1.242,.187,.107,0,-.141],[1.245,.144,.082,0,-.141]],
      ([x,y,z],a)=>[x,y+.006*cos(12*a)+.075*z,z+.015])

    // Four turns follow the shoulder, cross the chest and return over the pack.
    bind('body')
    for(const i of [-1.5,-.5,.5,1.5]){
      const u=.026*i
      stem('rope',7,[[-.112+u,1.008+.46*u,.176-.37*u,.015],
        [-.047+u,.924+.79*u,.184,.016],[.047+u,.858+.91*u,.18,.016],
        [.148+.52*u,.814+u,.16,.016],[.21,.788+u,.1,.016],[.236,.78+u,.036,.016],
        [.235,.781+u,-.066,.016],[.21,.797+u,-.197,.016],[.168,.826+u,-.283,.016],
        [.103+.48*u,.856+.92*u,-.328,.016],[.011+.6*u,.911+.88*u,-.331,.016],
        [-.086+.68*u,.982+.8*u,-.34,.016],[-.151+u,1.049+.57*u,-.309,.016],
        [-.177+u,1.091+.59*u,-.228,.016],[-.184+u,1.121+.69*u,-.126,.016],
        [-.192+u,1.143+.55*u,-.063,.016],[-.196+u,1.155+.51*u,-.005,.016],[-.185+u,1.121+.58*u,.078,.016],
        [-.16+u,1.078+.63*u,.137-.54*u,.016],[-.112+u,1.008+.46*u,.176-.37*u,.015]])
    }
    for(const i of [-1.5,-.5,.5,1.5]){
      const d=i*.019
      stem('binding',5,Array.from({length:13},(_,k)=>{
        const a=k*PI/6,u=.065*round(sin(a))
        return [-.112+u-.49*d,1.008+d+.31*u,.176+.026*round(cos(a))-.37*u-.32*d,.011]
      }))
    }

    for(const s of [1,-1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.19,1.055,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      joint('forearm'+side,[s*.275,.878,0],'arm'+side)
      arm('sleeve',[[.129,1.095,0,.07],[.169,1.07,0,.096],[.2,1.036,0,.094],[.235,.97,0,.083],
        [.26,.917,0,.088],[.277,.884,.003,.077],[.295,.858,.006,.085],[.326,.8,.013,.074],
        [.35,.757,.022,.067],[.359,.746,.024,.053]],14)
      arm('cuff',[[.336,.782,.016,.061],[.343,.767,.019,.07],[.365,.733,.026,.065],[.369,.726,.027,.054]],12)
      arm('glove',[[.348,.764,.018,.05],[.366,.734,.025,.047],[.379,.707,.03,.046,.055],
        [.395,.68,.035,.043,.06],[.41,.65,.04,.029,.052]],12)
      arm('glove',[[.377,.714,.048,.023],[.372,.69,.068,.02],[.364,.663,.081,.016],
        [.365,.641,.084,.014],[.369,.635,.084,.007]],7)
      for(let j=0;j<4;j++){
        const z=.001+.025*j,y=.582+.008*abs(j-2)+.008*max(0,1-j),x=.454-.008*j
        arm('glove',[[.397,.688,z,.02,.014],[.412-.002*j,.66,z,.019,.014],
          [x-.008,y+.031,z+.003,.016,.012],[x,y+.009,z+.004,.013,.011],
          [x-.004,y,z+.004,.007]],7)
      }
    }
    for(const s of [1,-1]){
      const side=s>0?'L':'R'
      joint('leg'+side,[s*.098,.643,0])
      joint('shin'+side,[s*.116,.396,.008],'leg'+side)
      loft('pants',12,[[.22,.08,.087,.121*s],[.284,.095,.098,.122*s],[.322,.083,.088,.119*s],
        [.36,.094,.095,.118*s,.004],[.406,.096,.102,.116*s,.009],[.463,.091,.102,.114*s],
        [.551,.1,.109,.11*s],[.621,.103,.124,.098*s],[.711,.092,.135,.094*s]],
        ([x,y,z],a)=>[x,y+.009*sin(3*a+44*y)*clamp(1-abs(y-.319)*10),z])
      loft('knee',12,[[.332,.05,.015],[.356,.08,.024],[.446,.08,.023],[.469,.056,.014]],
        ([x,y,z])=>[x+s*.116,y,z+.099-5.5*x*x])
      loft('fleece',12,[[.212,.078,.083],[.224,.098,.1],[.266,.1,.105],[.281,.089,.091]],
        ([x,y,z],a)=>[x+s*.121,y+.006*sin(5*a)+.006*s*sin(a),z])
      // Rotate the toe out. Keep the tread flat in the bind pose.
      const shoe=(u,y,v)=>[s*(.121+.19*v)+.982*u,y,.982*v-s*.19*u]
      function boot(tag,rows){
        sweep(tag,14,rows,([y,w,d,z=0],a)=>{
          const u=w*(.39*round(sin(a))+.61*sin(a)),v=z+d*(.44*round(cos(a))+.56*cos(a))
          return shoe(u,y,v)
        })
      }
      boot('sole',[[0,.078,.146,.046],[.01,.085,.155,.046],[.035,.085,.155,.046],[.042,.081,.15,.046]])
      boot('boot',[[.035,.081,.15,.046],[.064,.082,.149,.046],[.085,.079,.144,.044],[.103,.077,.135,.037],[.12,.074,.107,.016],
        [.147,.069,.082,0],[.192,.065,.07],[.23,.067,.072]])
      boot('tongue',[[.103,.048,.024,.109],[.146,.049,.025,.068],[.229,.046,.022,.066],[.25,.031,.014,.071]])
      const throat=[.135,.099,.084,.084]
      for(let i=0;i<throat.length;i++){
        const y=.11+.026*i
        for(const k of [-1,1]){
          oval('brass',shoe(k*.04,y,throat[i]-.002),[.011,.01,.009],4,2)
          if(i)stem('lace',5,[0,.5,1].map(t=>{
            const v=throat[i-1]*(1-t)+throat[i]*t+.017*sin(PI*t)
            return [...shoe(k*(2*t-1)*.04,y+.026*(t-1)+k*.002,v),.006]
          }))
        }
      }
    }
    joint('head',[0,1.162,0])
    const portrait=new Set(),eyes=new Set()
    const pad=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2))
    const front=x=>.02+.187*Math.sqrt(max(0,1-(x/.191)**2))
    loft('face',36,[[1.179,.039,.061,0,.061],[1.185,.063,.081,0,.06],
      [1.197,.092,.112,0,.049],[1.217,.122,.139,0,.042],[1.24,.147,.155,0,.038],
      [1.265,.164,.169,0,.034],[1.287,.176,.177,0,.03],[1.308,.185,.181,0,.027],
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
    loft('nose',12,[[1.287,.009,.011,0,.208],[1.291,.024,.019,0,.212],
      [1.298,.031,.024,0,.213],[1.309,.03,.024,0,.214],[1.318,.024,.019,0,.212],
      [1.335,.014,.012,0,.206],[1.35,.009,.009,0,.201]])
    loft('hair',16,[[1.195,.064,.064,0,-.087],[1.246,.147,.145,0,-.063],
      [1.325,.18,.174,0,-.05],[1.397,.208,.173,0,-.031],[1.46,.196,.157,0,-.01]])
    for(const s of [-1,1]){
      // Recess the rim in the cheek and wrap the cornea around the head.
      sweep('eye',24,[[.76,-.033],[1.04,-.013],[1,.003],[.91,.006],[.69,.009],[.4,.011],[.16,.012]],
        ([r,d],a,i)=>{
          const u=-r*sin(a),v=r*cos(a),x=s*.085+.049*u
          const p=[x,1.358+.004*s*u+(v>0?.042:.031)*v,front(x)+d]
          if(i>=2)eyes.add(p)
          return p
        })
      bind('brow')
      stem('brow',8,[[.04,1.428,.005],[.046,1.432,.011],[.068,1.441,.013],
        [.091,1.446,.012],[.112,1.445,.009],[.132,1.437,.006],[.145,1.422,.0015]]
        .map(([x,y,r])=>[s*x,y-.012+.002*s,front(x)+.005,r*.86,r*.72]))
      bind('head')
      stem('lash',5,[[s*.12,1.383,front(.12)+.006,.006],[s*.134,1.381,front(.134)+.009,.005],
        [s*.148,1.391,front(.148)+.013,.001]])
      for(let i=0;i<4;i++){
        const a=1.32+.51*i,tip=1.129+.024*cos(i*3+s)+.022*i
        const lock=(t,y,r,w)=>[s*r*sin(t),y,r*cos(t)-.027,w]
        stem('hair',7,[lock(a,1.42,.146,.048),lock(a+.08,1.349,.169,.058),
          lock(a,1.277,.176,.054),lock(a-.16,tip+.047,.176,.038),
          lock(a-.19,tip+.013,.201,.018),lock(a-.25,tip,.231,.002)])
      }
      stem('hair',9,[[s*.146,1.483,.104,.046],[s*.182,1.423,.094,.043],
        [s*.174,1.371,.101,.03],[s*.166,1.32,.111,.017],[s*.173,1.293,.11,.009],[s*.192,1.268,.125,.002]])
      stem('hair',8,[[s*.182,1.319,.061,.027],[s*.168,1.265,.074,.029],
        [s*.175,1.219,.09,.022],[s*.201,1.182,.115,.012],[s*.196,1.141,.133,.002]])
      // The outer knit sits inside a wider, scalloped fleece lining.
      for(const lining of [true,false]){
        const edge=lining?.016:0
        loft(lining?'fleece':'earflap',12,[[1.221-edge,.011,.023],[1.241-edge,.026,.056],
          [1.304,.035,.09],[1.388,.037,.107],[1.471,.023,.094]],
          ([x,y,z],a)=>[x+s*(.217+.075*(y-1.35)-(lining?.022:0)-.16*z),
            y+.013*cos(a)+(lining?.003*sin(7*a):0),.023+z*(lining?1.23:1)])
      }
    }
    // Sweep the fringe across the forehead from an off-centre part.
    function fringe(rows){
      const dir=Math.sign(rows.at(-1)[0]-rows[0][0])
      sweep('fringe',10,rows,([x,y,r,d],a)=>[x,y+r*cos(a),.209-2.36*x*x+dir*d*sin(a)])
    }
    fringe([[.054,1.499,.037,.018],[.007,1.487,.034,.027],[-.054,1.48,.032,.037],
      [-.114,1.458,.026,.033],[-.154,1.437,.02,.025],[-.188,1.423,.011,.017],[-.216,1.427,.002,.003]])
    fringe([[.073,1.528,.015,.021],[.043,1.496,.026,.033],[.013,1.466,.019,.031],[-.018,1.445,.009,.02],[-.045,1.438,.002,.003]])
    fringe([[.044,1.479,.029,.022],[.1,1.471,.036,.034],[.151,1.457,.032,.033],
      [.181,1.413,.023,.027],[.202,1.402,.011,.014],[.213,1.342,.002,.003]])

    stem('fringe',8,[[.076,1.512,.183,.025],[.066,1.485,.2,.027],[.052,1.467,.22,.02],
      [.038,1.449,.226,.012],[.021,1.438,.227,.007],[.01,1.432,.226,.002]])

    const tilt=([x,y,z])=>[x,y+.3*z+.018*x,z-.027]
    loft('cap',48,[[1.479,.222,.249],[1.526,.231,.248],[1.588,.213,.225],[1.641,.186,.197],
      [1.685,.15,.155],[1.721,.095,.1],[1.739,.038,.039],[1.74,.015,.015]],tilt)
    loft('brim',80,[[1.411,.219,.247],[1.419,.243,.265],[1.44,.25,.273],
      [1.501,.245,.265],[1.516,.238,.258],[1.52,.222,.239]],
      ([x,y,z],a)=>tilt([x+.004*cos(20*a)*sin(a),y,z+.004*cos(20*a)*cos(a)]))
    loft('fleece',40,[[1.406,.216,.226],[1.411,.231,.24],[1.428,.237,.26]],
      ([x,y,z],a)=>tilt([x,y+.002*sin(20*a),z]))

    const brass=[[167,121,68],[.012,.007,.002],1,.53,.39,.15]
    const stitch=[163,105,61],ink=[58,28,24]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.027),up=n[1]
      const dash=t=>sin(t*335)>.04
      let c,ao=1
      switch(tag){
        case 'eye':{
          const dx=x-.085,dy=y-1.358-.004*dx/.049
          const u=dx/.049,v=dy/(dy>0?.042:.031),r=hypot(u,v)
          if(r>.939-.147*v)return [ink,undefined,1,0,.55,.04]
          const q=(X-Math.sign(X)*.08)/.031,p=(y-1.359)/.034,iris=hypot(q,p)
          c=mix([255,250,238],[166,115,97],(v-.34)*1.1)
          if(iris<1){
            c=mix([22,61,44],[127,191,102],.36-.8*p+.068*sin(22*atan2(q,p)))
            c=mix(c,ink,(iris-.81)*5.6)
            c=mix(c,[13,26,22],(.629-hypot(q,(p-.075)*.93))*18)
            if(hypot(q+.35,p-.41)<.195||hypot(q-.35,p+.29)<.106)
              return [[255,255,251],[.6,.58,.53],1,0,.16,0]
          }
          return [c,undefined,1,0,.23,0]
        }
        case 'brow':return [mix(ink,[135,82,42],.72+.22*up),undefined,1,0,.61,.12]
        case 'face':{
          c=mix([235,153,119],[255,196,157],(y-1.178)*9)
          c=mix(c,[255,114,98],.65*pad(x-.119,y-1.303,.052,.034))
          if(z>.093){
            const dx=x-.085,dy=y-1.358
            const r=hypot(dx/.051,(dy-.08*dx)/.044)
            c=mix(c,[166,78,52],.59*clamp((1.32-r)*2.6))
            if(dx>.037&&dx<.06&&abs(dy-.017-.37*(dx-.044))<.009*clamp((.06-dx)*75))c=ink
            const t=x/.066,lip=y-1.261-.01*t*t-.018*X
            const gap=.033*max(0,1-t*t)
            c=mix(c,[199,84,61],.6*pad(x,lip+gap,.053,.009))
            c=mix(c,[255,207,154],.57*pad(x,lip+gap+.011,.041,.006))
            c=mix(c,[116,45,29],pad(x-.066,lip,.006,.006))
            if(t<1&&lip<.003&&lip>-gap-.002){
              c=[65,23,22]
              if(lip<-.003&&lip>-.015+.01*t*t&&t<.86)c=mix([255,242,226],[196,131,98],t*t)
              else if(lip<-.019-.019*t*t)c=mix([217,102,91],[152,51,51],t)
            }
            ao-=.2*pad(x,y-1.291,.031,.013)
          }
          ao-=.21*clamp((y-1.397)*11)+.15*clamp((x-.138)*17)+.067*pad(x,y-1.372,.13,.06)
          return [c,undefined,ao,0,.68,.12]
        }
        case 'nose':{
          c=mix([252,180,141],[242,110,89],.68*pad(x,y-1.303,.026,.014))
          c=mix(c,[137,60,42],.87*pad(x-.016,y-1.297,.005,.004))
          return [c,undefined,1,0,.61,.12]
        }
        case 'skin':return [[237,159,123],undefined,.8,0,.65,.12]
        case 'lash':return [ink,undefined,1,0,.6,.06]
        case 'fringe':case 'hair':{
          const flow=tag==='fringe'?355*(y-.44*X*(X<.06?1:-1)):49*a+4*sin(y*19+2*a)
          const sheen=pad(y-1.405-.041*cos(a*4),0,.027,1)
          c=mix([139,72,29],[255,216,124],.57+.22*up+.1*sin(flow+2*w)+.21*sheen+.11*b)
          return [c,undefined,1-.21*clamp((y-1.38-.31*z)*19),0,.59,.22]
        }
        case 'brim':case 'cap':case 'earflap':{
          const flap=tag==='earflap',h=flap?y+.12*z:y-.3*(z+.027)-.018*X
          const u=flap?(z-.023)/.107:10*atan2(X,(z+.027)*.92)/PI
          const zig=abs(u-Math.round(u))*2
          const rib=cos(4*PI*u),stitch=cos(374*h+2.7*abs(sin(2*PI*u)))
          const plum=mix([77,39,68],[151,89,123],.58+.17*stitch+.07*b+.21*rib)
          const cream=mix([172,122,112],[250,219,176],.63+.22*stitch+.18*b)
          if(tag==='brim'){
            const stripe=h-1.469+.024*(zig-.5)
            c=abs(stripe)<.009||abs(stripe-.023)<.004?cream:plum
            ao=.94+.09*rib-.23*clamp((abs(h-1.467)-.033)*51)
          }else{
            const v=abs(h-(flap?1.328:1.602)),diamond=zig+v/.041
            const motif=abs(diamond-.82)<.24||diamond<.3||abs(v-.066-.014*zig)<.006
            const creamBand=v<.052&&!flap
            c=creamBand!==motif?cream:plum
            ao=flap?1-.23*clamp((y-1.36)*18):1-.26*clamp((1.552-h)*29)
          }
          return [c,undefined,ao,0,.93,.45]
        }
        case 'fleece':
          c=mix([177,135,94],[249,229,195],.69+.32*g+.25*b+.12*up)
          return [c,undefined,y>1?.87:1,0,.96,1.2]
        case 'rope':case 'binding':{
          const tie=tag==='binding'
          const twist=tie?350*X+152*y+2*n[1]:199*(y-.67*X-.38*z)+2.6*n[0]+1.8*n[1]
          c=mix([86,47,24],[231,185,112],.6+.38*sin(twist)+.07*b+.09*up)
          ao=tie?.92:.95-.29*pad(X+.112,y-1.008,.073,.06)
          break
        }
        case 'parka':case 'sleeve':case 'hood':case 'collar':case 'flap':case 'cuff':{
          c=mix([63,82,50],[145,163,103],.61+.23*up+.14*w+.08*b)
          if(tag==='parka'||tag==='sleeve'){
            const sleeve=tag==='sleeve'
            const u=sleeve?.086*atan2(.87*(x-.275)+.49*(y-.878),z):.188*atan2(X,z)
            const v=sleeve?.87*y-.49*x:y-.55*x*x
            const seam=min(abs(sin(38*(u+v))),abs(sin(38*(u-v))))
            ao=.82+.19*seam-.18*clamp(1-6*seam)
            if(!sleeve){
              if(v<.963&&v>.666){
                c=[247,227,187]
                ao=.99-.3*clamp(1-abs(v-.958)*96)
                const zip=abs(x-.11+.14*(y-.86))
                if(zip<.009&&y<.944&&y>.796&&z>0)c=zip<.004?[60,59,34]:[114,131,74]
              }
              if(z>0){
                if(x<.024)c=[88,108,64]
                const rope=.88-.66*X+1.55*X*X
                ao-=.27*clamp(1-abs(y-rope)*10)
              }
              ao-=.24*clamp(1-abs(y-.756)*14)+.29*clamp((y-1.045)*12)
            }
          }
          if(tag==='flap')ao=abs(X+.84*max(0,y-1.057))>.015?.65:1.09
          if(tag==='hood')ao=.84+.13*cos(y*65-3*cos(2*a))-.25*clamp(1-abs(y-1.1-1.8*x*x)*65)
          if(tag==='cuff')ao=.66+.11*cos(21*atan2(x-.359+.47*(y-.75),z-.023))
          break
        }
        case 'pants':case 'knee':{
          c=mix([45,35,52],[98,91,111],.49+.19*up+.21*b+.09*sin(87*y+32*x))
          ao=1-.36*clamp((y-.53)*13)-.28*clamp((.32-y)*26)
          if(tag==='knee'){
            const edge=min(.068-abs(x-.116),.055-abs(y-.4))
            c=edge<0?[48,39,52]:[76,63,73]
            if(abs(edge)<.003&&dash(x+y))c=stitch
          }
          break
        }
        case 'brass':return brass
        case 'slider':
          if(abs(y-(z>0?.961:.917))>.014||abs(x-(z>0?.162:.094))>.014)return brass
          c=[63,38,26];break
        case 'canvas':case 'lid':case 'pouch':
          c=mix([100,56,33],[189,120,62],.63+.24*up+.16*b+(tag==='lid'?.22:0))
          ao=1-.24*clamp((y-.88)*18)
          if(abs(y-.953)<.005||abs(y-.775)<.005)c=[87,53,36]
          break
        case 'strap':case 'glove':
          c=mix([49,35,25],[127,89,50],.42+.23*up+.18*b)
          if(tag==='glove'&&abs(.87*(y-.69)-.5*(x-.389))<.009)c=stitch
          break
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
        case 'lace':c=[227,173,97];break
        case 'buckle':
          if(x>.03||abs(y-.76)>.021||X<.005&&abs(y-.76)<.004)return brass
          c=[85,37,24];break
        case 'belt':c=abs(y-.76)>.019?[70,33,20]:[112,56,32];break
      }
      const leather=['boot','welt','belt','buckle','strap','glove','slider'].includes(tag)
      return [c,undefined,ao,0,leather ? .5 : .82,.29]
    }
    const mesh=finish('Alpine Hiker',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Project the face and eyes from the front. Keep the sculpted brows in relief.
    const layout=mesh.points.map((p,i)=>mesh.partTags[i]==='brow'?V.mul(p,3):p)
    mesh.partTags=mesh.partTags.map(tag=>tag==='brow'?'head':tag)
    const atlasPoints=layout,detail=new Map(),normals=[]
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
  return { id: 'alpine_hiker_f', name: 'Alpine Hiker', seed: 31, build: seed => build(seed), model: (seed, options = {}) => build(seed, options) }
}
