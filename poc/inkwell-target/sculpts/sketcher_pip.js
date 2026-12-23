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
    loft('shirt',24,[[.747,.153,.12],[.794,.167,.129],[.932,.174,.134],
      [1.045,.197,.137],[1.112,.17,.094],[1.146,.081,.069]])
    oval('skin',[0,1.17,0],[.074,.122,.076],14,5)
    loft('collar',24,[[1.113,.106,.114],[1.137,.098,.108],[1.176,.088,.109]],
      ([x,y,z],a)=>[x,y-.061*max(0,cos(a))**4,z+.046*max(0,cos(a))**3])
    loft('bib',32,[[.716,.179,.142],[.75,.185,.148],[.81,.176,.141],[.917,.183,.145],
      [.994,.199,.148],[1.003,.199,.147]],([x,y,z],a)=>{
        const f=clamp((y-.81)*6)
        return [x,y-.125*f*sin(a)**6+.014*f*sin(a)**2,z+.004*sin(9*a+15*y)*(1-f)]
      })
    for(const s of [-1,1]){
      stem('fold',8,[[s*.104,1.048,.163,.002],[s*.081,1.092,.152,.031,.014],
        [s*.071,1.119,.131,.033,.016],[s*.082,1.142,.074,.03,.014],
        [s*.083,1.16,.036,.023,.014],[s*.068,1.16,-.066,.012]])
      stem('strap',8,[[s*.112,.976,.126,.014,.009],[s*.112,.994,.128,.026,.013],
        [s*.117,1.058,.116,.026,.014],[s*.12,1.115,.079,.026,.014],
        [s*.122,1.149,.018,.027,.014],[s*.12,1.14,-.052,.027,.014],
        [s*.112,1.089,-.1,.026,.014],[s*.079,1.016,-.135,.026,.012],[s*.064,.974,-.127,.022,.011]])
      oval('button',[s*.112,1.001,.143],[.018,.018,.01],10,5)
    }
    // Curve the pocket around the bib, with the pencil shafts behind the lip.
    sweep('pocket',20,[[.804,.052,.009],[.815,.079,.013],[.842,.091,.015],
      [.914,.093,.016],[.928,.094,.018]],([y,w,d],a)=>{
        const x=w*round(sin(a))
        return [x,y+.72*x*x,.154+d*round(cos(a))-2.05*x*x]
      })
    for(const s of [-1,1]){
      const pencil=(y,r)=>[y,r,r,.068+s*(.012+.098*(y-.93)),.146-.006*s]
      const h=s<0?.97:.963
      loft('pencil',8,[pencil(.898,.009),pencil(h,.009),pencil(h+.018,.003),pencil(h+.023,.001)])
    }
    // A continuous leather sling runs over the right shoulder and around the left hip.
    const sling=[[.041,.786,-.175,.8,.6,0],[-.002,.873,-.154,.8,.6,0],
      [-.046,.96,-.157,.8,.6,-.12],[-.111,1.057,-.125,.8,.54,-.2],[-.149,1.121,-.082,.91,.35,-.2],
      [-.151,1.154,-.023,1,0,0],[-.146,1.148,.052,.96,.18,.19],[-.124,1.11,.107,.85,.48,.14],
      [-.084,1.056,.152,.82,.57,.18],[-.039,.993,.166,.82,.57,.09],[.009,.925,.179,.82,.57,0],
      [.063,.85,.167,.78,.59,-.2],[.12,.779,.124,.65,.63,-.42],[.165,.739,.079,.54,.75,-.33],
      [.191,.718,.021,.28,.96,-.14],[.195,.72,-.052,.04,1,.13],[.214,.735,-.155,0,1,.1]]
    sweep('sling',10,sling,(row,a,i)=>{
      const p=row.slice(0,3),u=row.slice(3)
      const axis=V.sub((sling[i+1]||row).slice(0,3),(sling[i-1]||row).slice(0,3))
      const v=V.norm(V.cross(axis,u))
      return V.mad(V.mad(p,u,.031*round(cos(a))),v,.009*round(sin(a)))
    })
    joint('cloak',[.142,.822,-.159])
    const bag=([u,y,v])=>[.132+.916*u-.4*v,y-.08*u,-.18+.4*u+.916*v]
    const panel=(tag,rows)=>sweep(tag,16,rows,([y,w,d,z=0],a)=>bag([w*round(sin(a)),y,z+d*round(cos(a))]))
    panel('bag',[[.553,.105,.043],[.566,.133,.062],[.594,.148,.067],[.769,.146,.063],[.804,.135,.05]])
    panel('folio',[[.773,.118,.024],[.858,.121,.024],[.866,.118,.019]])
    panel('flap',[[.678,.081,.009,-.072],[.697,.129,.016,-.07],[.722,.147,.018,-.064],
      [.79,.147,.024,-.052],[.821,.136,.022,-.044]])
    panel('tab',[[.627,.012,.008,-.068],[.64,.021,.01,-.071],[.705,.022,.01,-.089],[.75,.021,.008,-.082]])
    oval('brass',bag([0,.672,-.096]),[.016,.017,.012],10,4)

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
      const leg=(tag,rows,count=12)=>loft(tag,count,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
        ([x,y,z],a)=>[x,y+(tag==='cuff'?.01*s*sin(a)-.005*cos(a):0),z])
      joint('shin'+side,[s*.116,.396,.008],'leg'+side)
      // Flatten the inner thighs where they meet under the bib.
      loft('pants',20,[[.27,.08,.085,.121*s],[.316,.087,.086,.12*s],[.339,.108,.101,.12*s],
        [.367,.098,.094,.118*s],[.4,.103,.103,.116*s,.007],[.467,.099,.104,.112*s],
        [.556,.105,.112,.107*s],[.61,.103,.12,.098*s],[.683,.097,.138,.093*s],[.753,.082,.114,.079*s]],
        ([x,y,z],a)=>{
          const inside=-s*sin(a),t=clamp((y-.556)/.054)
          const depth=inside>.9?2.59:inside>.7?1.37:inside>0?1.02:1
          return [x-s*(inside>.9?.004*t:0),y+.011*sin(3*a+21*y)*clamp((.49-y)*7)*clamp((y-.32)*28),z*(1+t*(depth-1))]
        })
      leg('cuff',[[.245,.084,.085,.121,0],[.254,.099,.098,.121,0],
        [.296,.104,.103,.12,0],[.311,.105,.104,.12,0],[.32,.096,.095,.12,0]],16)
      leg('sock',[[.201,.058,.061,.12,0],[.252,.062,.063,.12,0],[.293,.067,.067,.119,0],[.302,.06,.062,.119,0]],10)
      // Rotate the toe out. Keep the tread flat in the bind pose.
      const shoe=(u,y,v)=>[s*(.121+.19*v)+.982*u,y,.982*v-s*.19*u]
      function boot(tag,rows){
        sweep(tag,16,rows,([y,w,d,z=0],a)=>{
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
    joint('head',[0,1.162,0])
    const portrait=new Set(),eyes=new Set()
    const pad=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2))
    const front=x=>.02+.187*Math.sqrt(max(0,1-(x/.191)**2))
    loft('face',44,[[1.179,.039,.061,0,.061],[1.185,.063,.081,0,.06],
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
    loft('nose',14,[[1.287,.009,.011,0,.208],[1.291,.024,.019,0,.212],
      [1.298,.031,.024,0,.213],[1.309,.03,.024,0,.214],[1.318,.024,.019,0,.212],
      [1.335,.014,.012,0,.206],[1.35,.009,.009,0,.201]])
    loft('hair',16,[[1.195,.064,.064,0,-.087],[1.246,.147,.145,0,-.063],
      [1.325,.18,.174,0,-.05],[1.403,.218,.191,0,-.031],[1.548,.222,.222,0,.003]])
    for(const s of [-1,1]){
      // Recess the rim in the cheek and wrap the cornea around the head.
      sweep('eye',28,[[.76,-.033],[1.04,-.013],[1,.003],[.91,.006],[.69,.009],[.4,.011],[.16,.012]],
        ([r,d],a,i)=>{
          const u=-r*sin(a),v=r*cos(a),x=s*.085+.049*u
          const p=[x,1.358+.004*s*u+(v>0?.04:.03)*v,front(x)+d]
          if(i>=2)eyes.add(p)
          return p
        })
      stem('brow',8,[[.04,1.428,.005],[.046,1.432,.011],[.068,1.441,.013],
        [.091,1.446,.012],[.112,1.445,.009],[.132,1.437,.006],[.145,1.422,.0015]]
        .map(([x,y,r])=>[s*x,y-.01-.001*s,front(x)+.005,r,r*.75]))
      oval('ear',[s*.188,1.332,.031],[.04,.055,.043],14,6,([x,y,z])=>
        [x+s*.22*(y-1.345)-s*.016*pad(z-.032,y-1.337,.021,.031)*clamp((s*x-.189)*40),y,z-.014*pad(x-s*.198,y-1.34,.017,.03)*clamp(z*22)])
      stem('hair',8,[[s*.16,1.495,.087,.044],[s*.186,1.462,.057,.051],
        [s*.191,1.424,.012,.049],[s*.204,1.411,-.027,.031],[s*.23,1.411,-.05,.002]])
      for(let i=0;i<5;i++){
        const a=1.65+i*.336,tip=1.2+.022*cos(7*a)+.009*s*sin(i)+.046*(1-i/4)
        const lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.038,w]
        const length=1.414-tip
        stem('hair',8,[lock(a,1.414,.144,.038),lock(a+.033,tip+.76*length,.171,.058),
          lock(a+.025,tip+.54*length,.184,.061),lock(a-.008,tip+.32*length,.182,.051),
          lock(a-.042,tip+.13*length,.181,.027),lock(a-.124,tip,.222,.002)])
      }
    }
    // The fringe parts above the right brow. Curl the outer tips away from the temples.
    for(const s of [-1,1]){
      stem('hair',9,[[s*.152,1.469,.065,.043],[s*.18,1.427,.077,.046],
        [s*.182,1.392,.092,.033],[s*.173,1.347,.098,.017],[s*.165,1.326,.109,.002]])
      stem('hair',8,[[s*.149,1.465,.075,.04],[s*.19,1.433,.066,.048],
        [s*.207,1.395,.056,.037],[s*.227,1.368,.046,.018],[s*.261,1.381,.04,.002]])
    }
    stem('hair',10,[[-.056,1.531,.128,.043],[-.074,1.502,.178,.052],[-.102,1.47,.177,.042],
      [-.136,1.442,.155,.033],[-.181,1.417,.14,.018],[-.222,1.418,.132,.002]])
    stem('hair',10,[[-.042,1.544,.15,.034],[-.051,1.51,.187,.036],[-.065,1.477,.205,.027],
      [-.091,1.454,.209,.016],[-.119,1.445,.197,.002]])
    stem('hair',12,[[-.052,1.537,.16,.026],[-.015,1.545,.187,.052],[.02,1.522,.203,.055],
      [.033,1.49,.212,.043],[.038,1.46,.222,.028],[.031,1.436,.234,.014],[.013,1.407,.237,.002]])
    stem('hair',10,[[-.051,1.539,.167,.021],[-.027,1.507,.213,.027],
      [-.012,1.476,.23,.021],[.012,1.451,.238,.002]])
    stem('hair',10,[[.015,1.553,.14,.038],[.066,1.535,.184,.053],[.105,1.499,.179,.046],
      [.131,1.48,.173,.029],[.15,1.446,.154,.015],[.149,1.408,.147,.002]])
    stem('hair',10,[[.087,1.525,.123,.034],[.129,1.505,.137,.054],[.161,1.468,.131,.044],
      [.177,1.425,.13,.035],[.176,1.395,.132,.017],[.158,1.372,.134,.002]])
    stem('hair',9,[[.115,1.517,.106,.034],[.157,1.49,.117,.041],[.192,1.477,.109,.032],
      [.223,1.473,.106,.015],[.258,1.501,.097,.002]])
    stem('hair',8,[[.008,1.526,.192,.02],[.042,1.54,.207,.026],[.089,1.546,.206,.019],
      [.122,1.559,.195,.012],[.144,1.585,.18,.002]])

    // Gather the wool into a narrow band, with the extra fullness on Pip's right.
    const tilt=(x,z)=>.265*x+.335*z
    const beret=([x,y,z],a)=>{
      const pleat=.006*sin(7*a+15*y)+.004*cos(11*a-8*y)
      return [x+pleat*sin(a),y+tilt(x,z)+.5*pleat,z-.028+pleat*cos(a)]
    }
    loft('band',40,[[1.436,.218,.228],[1.443,.237,.248],[1.486,.238,.25],[1.497,.211,.216]],beret)
    loft('wool',48,[[1.468,.214,.216],[1.479,.254,.245,-.021],[1.499,.279,.264,-.034],
      [1.531,.284,.269,-.038],[1.568,.263,.252,-.047],[1.606,.224,.214,-.055],
      [1.637,.178,.177,-.061],[1.665,.115,.113,-.073],[1.68,.05,.054,-.082],[1.68,.019,.018,-.085]],beret)
    stem('nib',9,[[-.121,1.635,.004,.014],[-.128,1.666,.004,.013],
      [-.14,1.683,.004,.014],[-.155,1.687,.004,.012],[-.163,1.683,.004,.006]])
    const leaf=t=>[-.139-.128*t,1.483+.087*t,.174-.018*t+.041*sin(PI*t)]
    sweep('leaf',8,[[.1,.004],[.25,.021],[.45,.033],[.63,.031],[.78,.021],[1,.001]],([t,w],a)=>{
      const [x,y,z]=leaf(t),u=w*sin(a)
      return [x+.55*u,y+.79*u,z+.38*u+w*(.31*cos(a)-.26*abs(sin(a)))]
    })
    stem('vein',5,[[-.124,1.484,.146,.005],[...leaf(.1),.004],[-.197,1.522,.217,.003],[...leaf(.94),.001]])

    const brass=[[167,121,68],[.012,.007,.002],1,.53,.39,.15]
    const stitch=[163,105,61],ink=[58,28,24]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.027),up=n[1]
      const dash=t=>sin(t*335)>.04
      let c,ao=1
      switch(tag){
        case 'eye':{
          const dx=x-.085,dy=y-1.358-.004*dx/.049
          const u=dx/.049,v=dy/(dy>0?.04:.03),r=hypot(u,v)
          if(r>.939-.147*v)return [ink,undefined,1,0,.55,.04]
          const q=(X-Math.sign(X)*.08)/.029,p=(y-1.359)/.032,iris=hypot(q,p)
          c=mix([255,250,238],[166,115,97],(v-.34)*1.1)
          if(iris<1){
            c=mix([75,37,13],[250,182,54],.32-.84*p+.068*sin(22*atan2(q,p)))
            c=mix(c,ink,(iris-.81)*5.6)
            c=mix(c,[26,14,14],(.602-hypot(q,(p-.075)*.93))*18)
            if(hypot(q+.35,p-.41)<.195||hypot(q-.35,p+.29)<.106)
              return [[255,255,251],[.6,.58,.53],1,0,.16,0]
          }
          return [c,undefined,1,0,.23,0]
        }
        case 'brow':return [mix(ink,[102,49,32],.58+.34*up),undefined,1,0,.61,.12]
        case 'face':{
          if(y>1.465+.06*z+.025*X)return [[93,40,24],undefined,.84,0,.6,.14]
          c=mix([230,149,111],[249,188,148],(y-1.178)*9)
          c=mix(c,[250,102,89],.62*pad(x-.119,y-1.303,.057,.032))
          if(z>.093){
            if(X<0){
              const u=X+.118-.46*(y-1.263)+.004*b,v=y-1.263
              const soot=pad(u,v,.017,.019)*(.46+.44*g+.14*sin(549*u+4*b))
              c=mix(c,[69,58,41],soot+.22*pad(u-.019,v+.016,.005,.009))
            }
            const dx=x-.085,dy=y-1.358
            const r=hypot(dx/.051,(dy-.08*dx)/.044)
            c=mix(c,[166,78,52],.59*clamp((1.32-r)*2.6))
            if(dx>.037&&dx<.055&&abs(dy-.017-.37*(dx-.044))<.006*clamp((.055-dx)*92))c=ink
            const t=x/.061,lip=y-1.266-.006*t*t+.019*X
            const gap=.043*max(0,1-t*t)
            c=mix(c,[199,84,61],.6*pad(x,lip+gap,.053,.009))
            c=mix(c,[255,207,154],.57*pad(x,lip+gap+.011,.041,.006))
            c=mix(c,[116,45,29],pad(x-.061,lip,.005,.005))
            if(t<1&&lip<.003&&lip>-gap-.002){
              c=[65,23,22]
              if(lip<-.003&&lip>-.015+.009*t*t&&t<.86)c=mix([255,242,226],[196,131,98],t*t)
              else if(lip<-.021-.016*t*t)c=mix([245,137,120],[152,51,51],t)
            }
            ao-=.2*pad(x,y-1.291,.031,.013)
          }
          ao-=.34*clamp((y-1.382)*11)+.15*clamp((x-.138)*17)+.067*pad(x,y-1.372,.13,.06)
          return [c,undefined,ao,0,.68,.12]
        }
        case 'ear':return [mix([243,149,111],[164,65,46],.73*pad(x-.197,y-1.34,.017,.029)+.77*pad(z-.03,y-1.336,.021,.032)),undefined,1,0,.66,.12]
        case 'nose':{
          c=mix([233,152,109],[228,122,90],.51*pad(x,y-1.303,.026,.014))
          c=mix(c,[137,60,42],.87*pad(x-.016,y-1.297,.005,.004))
          return [c,undefined,1,0,.61,.12]
        }
        case 'skin':return [[229,151,111],undefined,1-.24*clamp((y-1.118)*14)-.28*clamp(1-abs(y-.88)*23),0,.65,.12]
        case 'hair':{
          const flow=z>.1?X+.048*sin(19*y+6*X):a-.105*sin(15*y+2*a)
          const strand=sin((z>.1?164:47)*flow+1.3*w)
          const glint=pad(0,y-1.434-.045*cos(3*a)-.008*strand,1,.024)
          c=mix([69,27,17],[160,80,47],.36+.22*up+.057*strand+.36*glint+.11*b)
          return [c,undefined,1-.25*clamp((y-1.454-.21*z)*14)-.17*clamp((1.31-y)*15),0,.59,.18]
        }
        case 'wool':case 'band':case 'nib':{
          const h=y-tilt(X,z+.028)
          c=mix([153,83,39],[232,178,103],.57+.16*up+.21*w+.08*b+.045*sin(14*a+23*h))
          if(tag==='band')ao=.95-.27*clamp((abs(h-1.461)-.012)*120)
          else ao=1-.18*clamp((1.535-h)*22)
          break
        }
        case 'leaf':{
          const u=y-1.483+.68*(X+.139)
          c=mix([48,85,31],[175,210,67],.74+.12*up-.32*clamp(abs(u)*31)+.11*sin(262*(X-.36*abs(u))))
          if(abs(u)<.004)c=[73,100,27]
          break
        }
        case 'vein':c=[78,93,25];break
        case 'shirt':case 'sleeve':case 'roll':{
          c=mix([189,145,99],[251,229,192],.76+.17*up+.13*w+.065*cos(94*x+46*y))
          const v=y-.56*(x-.269)
          if(tag==='roll')ao=1-.21*clamp(1-abs(v-.901)*114)
          if(tag==='sleeve')ao=1-.26*clamp((.968-v)*27)-.18*clamp((.21-x)*14)
          if(tag==='shirt'){
            ao=1-.23*clamp((y-1.066)*12)
            if(z>0&&abs(y-1.038-2.6*x*x)<.003&&dash(x))c=[151,113,70]
          }
          break
        }
        case 'fold':case 'collar':{
          c=mix([52,76,46],[139,150,101],.53+.2*up+.21*w)
          if(tag==='collar'){
            ao=.77
            if(z>.045&&y>1.067+2.7*x)c=[226,145,99]
          }
          break
        }
        case 'bib':case 'pocket':case 'strap':case 'pants':case 'cuff':{
          c=mix([83,85,47],[171,167,106],.54+.23*up+.15*w+.09*b+.07*cos(13*a+12*y))
          let edge
          if(tag==='pocket'){
            const h=y-.72*x*x
            edge=min(.928-h,h-.804,.094-x)
            ao=1-.18*clamp((.827-h)*40)
          }else if(tag==='strap'){
            edge=.026-abs(x-.114)
            ao=1-.39*pad(x-.112,y-1.001,.024,.023)
          }else if(tag==='bib'){
            edge=min(1.003-y-.125*sin(a)**6+.014*sin(a)**2,y-.716)
            if(z>0)ao=1-.29*pad(x,y-.864,.09,.072)-.31*pad(X+.71*(y-.94),0,.042,1)
          }else if(tag==='cuff'){
            const h=y-.095*(x-.121)+.05*z
            edge=min(.318-h,h-.245)
            c=mix(c,[199,186,126],.38)
          }else{
            ao=1-.34*clamp((y-.69)*28)-.29*clamp((.35-y)*34)-.23*clamp((.059-x)*18)
            if(z>0&&abs(y-.717+.68*(x-.088)+3*(x-.088)**2)<.005&&x>.09&&y>.61)c=[97,84,43]
            if(x>.16&&abs(z)<.004)ao*=.75
          }
          if(edge<.005)ao*=.78
          if(abs(edge-.013)<.003&&dash(X+y+z))c=[87,74,40]
          break
        }
        case 'brass':return brass
        case 'button':{
          const r=hypot(x-.112,y-1.001)
          if(r>.011&&r<.015)c=[106,62,23]
          else return [[227,169,75],[.045,.02,.004],1,.44,.32,.16]
          break
        }
        case 'pencil':{
          const red=X>.067
          const h=y-(red?.955:.968)
          c=h>.014?[48,31,25]:h>0?[255,210,137]:red?[166,62,35]:[242,155,28]
          break
        }
        case 'sling':case 'bag':case 'flap':case 'tab':case 'folio':{
          const u=.916*(X-.132)+.4*(z+.18),h=y+.08*u
          c=mix([79,37,23],[175,101,55],.53+.22*up+.15*b+.09*w)
          if(tag==='folio'){
            c=h>.858||abs(u)>.116?[88,45,28]:mix([189,145,91],[255,229,170],.69+.18*sin(903*h))
          }else if(tag==='sling'){
            const d=abs(X+.72*(y-.937))
            if(z>.109&&abs(d-.023)<.0035&&dash(y))c=[95,46,22]
            if(z>.11&&d>.032)ao=.67
          }else if(tag==='tab')ao=.67
          else{
            const flap=tag==='flap'
            const edge=min(.145-abs(u),flap?h-.678-1.18*u*u:h-.553)
            ao=flap?1.11:1-.39*clamp((h-.64)*17)
            if(edge<.005)ao*=.66
            if(abs(edge-.014)<.003&&dash(h+u))c=[222,154,85]
          }
          return [c,undefined,ao,0,.52,.27]
        }
        case 'sock':c=[208,177,117];break
        case 'sole':c=y>.027?[125,77,47]:y<.016&&cos(158*z+22*x)>.28?[32,19,16]:[66,42,32];break
        case 'boot':case 'welt':case 'tongue':{
          const u=x-.121-.19*z,v=z+.19*(x-.121)
          c=mix([69,35,24],[155,90,54],.4+.22*up+.82*v+.09*sin(81*y))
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
      }
      return [c,undefined,ao,0,.82,.28]
    }
    const mesh=finish('Sketcher Pip',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Reserve separate high density UV charts for the eyes and face.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const points=face.map(i=>mesh.points[i])
      const [a,b,c]=points
      const scale=points.every(p=>eyes.has(p)) ? 5 : points.every(p=>portrait.has(p)) ? 3.2 : 1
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
      const rise=.005*sin(phase)
      pup.pose.body={pos:[0,rise,0]}
      for(const side of ['L','R']){
        pup.pose['leg'+side]={pos:[0,-rise,0]}
        pup.pose['arm'+side]={rot:[-.9*sin(phase),0,(side==='L'?1:-1)*sin(phase)]}
      }
      pup.pose.head={rot:[1.6*sin(phase),4*sin(phase),0]}
      pup.pose.cloak={rot:[2.4*sin(phase),0,1.8*sin(phase)]}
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
    // The arm coordinate follows the 30 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      head:[-.056,.052],cloak:[-.05,.115]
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
  return {id:'sketcher_pip',name:'Sketcher Pip',seed:46,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
