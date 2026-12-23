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
    const bell=t=>exp(-t*t)
    loft('linen',32,[[.466,.222,.177],[.48,.235,.19],[.536,.219,.18],
      [.669,.204,.161],[.78,.141,.112],[.831,.14,.117],[.954,.161,.133],
      [1.026,.17,.134],[1.088,.157,.107],[1.13,.082,.071]],
      ([x,y,z],a)=>{
        const t=clamp((.78-y)*3.3),r=1+t*(.039*sin(9*a)+.018*cos(6*a))
        return [x*r,y+t*(.024*sin(a)**2+.007*sin(5*a)),z*r-.006*t]
      })
    loft('skin',18,[[1.084,.072,.073],[1.165,.066,.07],[1.246,.079,.085]])
    bind('trim')
    loft('collar',32,[[1.076,.095,.109],[1.103,.094,.108],[1.157,.091,.093],[1.165,.086,.09]],
      ([x,y,z],a)=>[x,y-.082*max(0,cos(a))**10,z+.042*max(0,cos(a))**4])
    bind('body')
    for(const s of [-1,1])loft('rope',32,[[.785,.143,.117],[.792,.159,.133],[.814,.157,.13],[.82,.142,.115]],
      ([x,y,z],a)=>[x,y+.014*s+.01*sin(a)+.003*s*cos(24*a),z])
    oval('knot',[-.069,.799,.12],[.033,.034,.028],10,5)
    for(const s of [-1,1]){
      const x=-.078+s*.026,y=.634+.026*s
      stem('cord',7,[[-.069,.799,.122,.012],[-.08+.014*s,.744,.139,.011],
        [x,y+.042,.152,.01],[x,y+.03,.156,.016],[x-.003,y,.163,.018]])
    }
    const bag=([x,y,z])=>[.172+x*.8+z*.6-.3*(y-.692),y+.18*x,.096-x*.6+z*.8]
    loft('pouch',16,[[.62,.035,.022],[.633,.058,.045],[.678,.066,.051],
      [.742,.059,.041],[.768,.043,.032]],bag)
    loft('flap',14,[[.679,.015,.01,0,.051],[.697,.047,.017,0,.045],
      [.742,.061,.026,0,.029],[.773,.044,.019,0,.009]],bag)
    stem('pouch',8,[[.132,.818,.056,.026],[.15,.793,.08,.029],[.166,.753,.092,.023]])
    oval('brass',bag([0,.698,.064]),[.012,.012,.011],7,4)
    for(const s of [-1,1])stem('herb',7,[bag([.022,.748,0]).concat(.005),
      bag([.033+.014*s,.782,0]).concat(.016),bag([.044+.03*s,.812-.014*s,0]).concat(.002)])

    // Curve the open front edges around the linen neckline.
    const opening=y=>.032+.41*max(0,1.054-y)+.72*max(0,y-1.054)
    const mantleHem=(x,z)=>.933+.246*x*x+.058*clamp(-z*7)
    const trim=new Set()
    const mantle=[[.933,.323,.192],[.946,.329,.198],[1.003,.303,.189],
      [1.058,.265,.171],[1.104,.212,.15],[1.156,.131,.105]]
    bind('mantle')
    sweep('mantle',64,mantle,([y,w,d],a,i,j)=>{
      const front=j<32,u=(front?j:63-j)/31
      const theta=Math.asin(opening(y)/w)
      const angle=theta+u*(2*PI-2*theta)
      const fold=.005*sin(9*angle+.4*i)*(1-i/6)-(front?0:.023)
      const x=(w+fold)*sin(angle),z=(d+fold)*cos(angle)
      const p=[x,y+(mantleHem(x,z)-.933)*(1-i/5),z]
      if(front)trim.add(p)
      return p
    })
    bind('body')
    loft('hood',24,[[.959,.033,.045,0,-.166],[.99,.103,.074,0,-.171],
      [1.056,.172,.103,0,-.157],[1.111,.187,.122,0,-.111],[1.153,.114,.113,0,-.083]],
      ([x,y,z])=>[x,y+1.86*x*x,z])
    bind('trim')
    for(const s of [-1,1]){
      stem('fold',12,[[.031,1.05,.159,.012],[.068,1.083,.157,.029],
        [.117,1.113,.131,.039],[.153,1.145,.059,.04],[.167,1.166,-.027,.046],
        [.159,1.157,-.124,.049],[.117,1.121,-.192,.046],
        [.059,1.101,-.224,.045],[-.009,1.094,-.229,.04]].map(([x,...p])=>[s*x,...p]))
      stem('loop',7,[[-.064,1.052,.189,.006],[0,1.049+s*.009,.207,.006],[.059,1.054,.19,.006]])
      oval('pin',[s*.057,1.052,.179],[.018,.018,.016],10,4)
    }
    loft('toggle',10,[[1.034,.003,.003,.017,.21],[1.046,.024,.01,.043,.216],
      [1.061,.03,.014,.063,.216],[1.078,.016,.009,.079,.208],[1.09,.002,.002,.093,.204]],
      ([x,y,z])=>[x,y,z-.23*(x-.059)])
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.178,1.062,0])
      const arm=(tag,rows,count=8)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.126,1.079,0,.04],[.153,1.066,0,.056],[.184,1.038,0,.067],
        [.205,1.008,0,.071],[.225,.959,0,.068],[.257,.917,0,.079],[.287,.873,.004,.072]],12)
      joint('forearm'+side,[s*.266,.904,0],'arm'+side)
      arm('roll',[[.236,.946,0,.077],[.251,.927,0,.095],[.267,.901,.004,.094],
        [.286,.871,.006,.089],[.297,.855,.008,.085],[.305,.843,.01,.067]],13)
      arm('skin',[[.276,.89,0,.054],[.303,.845,.006,.053],[.335,.795,.016,.045],
        [.365,.752,.026,.037],[.379,.731,.031,.038],[.397,.702,.034,.039,.052],
        [.408,.684,.035,.028,.051],[.415,.674,.036,.018,.041]],12)
      arm('skin',[[.391,.716,.049,.02],[.387,.698,.059,.025],[.38,.675,.07,.022],
        [.373,.646,.082,.016],[.372,.636,.082,.012],[.372,.631,.082,.005]],9)
      for(let i=0;i<4;i++){
        const z=-.003+.025*i,y=.575+.006*(i-2)**2,x=.462-.005*i
        arm('skin',[[x-.062,.706,z,.019,.014],[x-.032,.656,z,.023,.016],
          [x-.012,y+.038,z+.004,.018,.014],[x,y+.016,z+.008,.015,.013],
          [x,y+.006,z+.01,.012,.011],[x-.002,y,z+.01,.005,.005]],6)
      }
      joint('leg'+side,[s*.11,.65,0])
      joint('shin'+side,[s*.112,.352,.01],'leg'+side)
      const leg=(tag,rows,count=12)=>loft(tag,count,rows,([x,y,z],a)=>
        [x*.86+(.112-.023*clamp((y-.51)*7))*s+s*.19*z,y+(tag==='cuff'?.009*s*sin(a)-.006*cos(a):tag==='leather'?.023*cos(a):tag==='pants'?.009*sin(3*a+y*24)*bell((y-.31)/.06):0),.92*z])
      leg('pants',[[.239,.082,.088],[.283,.103,.103],[.305,.092,.095],
        [.328,.104,.106],[.356,.102,.105],[.401,.095,.105],[.55,.088,.094],[.667,.068,.079]])
      leg('cuff',[[.209,.082,.082],[.22,.094,.101],[.241,.095,.105],[.267,.097,.105],[.285,.091,.094]])
      leg('sole',[[0,.081,.139,0,.048],[.01,.092,.15,0,.048],[.029,.093,.151,0,.048],[.04,.085,.147,0,.048]])
      leg('boot',[[.029,.089,.147,0,.048],[.057,.09,.148,0,.048],[.082,.084,.137,0,.041],[.103,.077,.118,0,.028],
        [.127,.073,.091,0,.006],[.158,.068,.079],[.21,.076,.083],[.241,.08,.085]])
      leg('leather',[[.091,.089,.093,0,.016],[.135,.078,.08,0,.006]])
    }
    joint('cloak',[0,1.07,-.129])
    const capeWidth=t=>.19+.305*t-.116*t*t
    const capeHem=u=>.403+.035*sin(.88*u*PI)**2-.067*u**10
    // Two stitched surfaces follow the same folds from the nape to the hem.
    const columns=29
    sweep('cape',columns*2,[1,.981,.912,.74,.51,.29,.13,0],(t,a,i,j)=>{
      const inner=j<columns,u=(inner?j:2*columns-1-j)*2/(columns-1)-1
      const fold=.029*cos(4*PI*u+.44*t)+.01*sin(7*PI*u-t)
      return [u*(capeWidth(t)-.038*clamp((t-.958)*24)),1.11*(1-t)+t*capeHem(abs(u)),
        -.166-.193*t*t+(.062+.18*t*t)*u*u+t*fold-.069*t*abs(u)**12+(inner?.018:-.018)]
    })
    joint('head',[0,1.184,0])
    const portrait=new Set()
    sweep('face',48,[[1.194,.032,.052,.091],[1.204,.066,.094,.074],[1.223,.1,.126,.06],
      [1.245,.129,.148,.046],[1.267,.15,.162,.039],[1.286,.166,.17,.035],
      [1.303,.178,.177,.03],[1.324,.186,.183,.026],[1.347,.19,.187,.022],
      [1.37,.193,.189,.02],[1.392,.195,.191,.018],[1.412,.196,.193,.016],
      [1.434,.198,.196,.014],[1.46,.198,.198,.013],[1.51,.194,.192,.009],
      [1.572,.175,.16,0],[1.617,.122,.113,0]],([y,w,d,h],a)=>{
        const u=a-.35*sin(a),x=w*sin(u),z=h+d*cos(u),dx=abs(x)-.086
        const cheek=bell((abs(x)-.115)/.055)*bell((y-1.311)/.036)
        const socket=hypot(dx/.05,(y-1.389)/.04)
        const bridge=.013*bell(x/.023)*bell((y-1.346)/.044)
        const lip=.007*bell(x/.055)*bell((y-1.269)/.016)
        const p=[x,y,z+clamp(z*8)*(.015*cheek+bridge+lip+.019*bell(socket/.8)-.009*bell(socket/1.26))]
        if(z>.085)portrait.add(p)
        return p
      })
    loft('nose',12,[[1.304,.009,.01,0,.208],[1.309,.018,.014,0,.212],
      [1.318,.022,.018,0,.214],[1.327,.02,.018,0,.214],[1.344,.01,.01,0,.206]])
    for(const s of [-1,1])oval('ear',[s*.194,1.356,.044],[.041,.054,.043],14,6,
      ([x,y,z])=>[x+s*(.18*(y-1.35)-.018*bell((z-.057)/.026)*bell((y-1.36)/.033)),y,z])
    // Rounded bob, with the lower edge tucked in under the back locks.
    loft('hair',40,[[1.22,.162,.14],[1.255,.212,.203],[1.327,.237,.228],
      [1.414,.237,.233],[1.49,.237,.238],[1.559,.225,.227],
      [1.618,.192,.195],[1.662,.142,.15],[1.69,.083,.09],[1.7,.025,.037]],
      ([x,y,z],a,i)=>{
        const ripple=.005*cos(10*a+11*y)+.003*sin(7*a-17*y)
        const rise=max(0,cos(a))**1.4*[.29,.27,.218,.161,.108,.068,.032,.012,.003,0][i]
        return [x+ripple*sin(a),y+rise,z-.031+ripple*cos(a)]
      })
    for(const s of [-1,1]){
      for(let i=0;i<6;i++){
        const a=1.57+i*.29,h=1.208+.017*cos(4*i+s)+.018*(i===0)
        const lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.031,w]
        stem('hair',8,[lock(a+.03,1.569,.177,.036),lock(a+.09,1.477,.194,.055),
          lock(a+.08,1.395,.196,.054),lock(a,1.326,.202,.056),
          lock(a-.052,1.287,.205,.05),lock(a-.055,h+.034,.197,.037),
          lock(a-.043,h+.011,.18,.02),lock(a+.01,h,.163,.003)])
      }
      const l=s<0?.025:0
      stem('hair',10,[[.146,1.553,.107,.042],[.181,1.483,.1,.046],
        [.195,1.421,.099,.037],[.19,1.352,.098,.032-l*.52],
        [.186,1.296+l,.103,.026-l*.49],[.183,1.26+l,.111,.017-l*.42],
        [.157,1.224+l,.12,.002]].map(([x,...p])=>[s*x,...p]))
      stem('hair',8,[[s*.202,1.48,.044,.041],[s*.226,1.412,.028,.027],
        [s*.244,1.339,-.003,.021],[s*.263,1.278,-.009,.015],[s*.253,1.243,.004,.003]])
    }
    // Taper each lock from the off-centre part toward a different brow point.
    for(const [root,tip,h,width,d] of [[-.09,-.214,1.408,.066,0],[-.043,-.145,1.451,.065,.008],
      [.006,-.09,1.463,.049,.015],[.042,-.022,1.446,.041,.02],
      [.077,.032,1.457,.032,.013],[.115,.167,1.426,.047,.009],[.144,.221,1.389,.047,0]]){
      loft('fringe',12,[[0,.034],[.09,.34],[.22,.63],[.4,.9],[.6,1],[.77,.93],[.91,.67],[1,.26]],
        ([x,t,z])=>{
          const u=tip+(root-tip)*sin(t*PI/2)+x*width-.26*root*t**3
          const y=h+(1.66-h)*t
          return [u,y,.216+d+.033*z-2.32*u*u-.151*t**3]
        })
    }
    // Fan paired leaflets out of a curved stem at the right temple.
    const frond=(u,v,h)=>{
      const a=.648+3.79*u,r=.252+.018*bell((u-.071)/.044)+h
      return [-r*sin(a),1.418+v,r*cos(a)-.031]
    }
    const rise=u=>.46*u+2.7*u*u
    // Turn the base of the pin back into the temple lock.
    stem('twig',6,[[...frond(.042,.021,-.042),.005],[...frond(.019,.012,-.009),.005],
      ...[.006,.04,.079,.126].map(u=>[...frond(u,rise(u),.003),.004])])
    for(let i=0;i<6;i++)for(const s of [-1,1]){
      const u=.015+.017*i,v=rise(u),l=.046-.0039*i
      stem('herb',7,[[0,.003],[.35,.008],[.65,.006],[1,.001]].map(([t,r])=>
        [...frond(u+l*t*(s>0?.14:1.12),v+l*t*(s>0?1.13:-.16),.004+.007*sin(PI*t)),r]))
    }

    const ink=[52,25,18],stitch=[208,158,71],brass=[[185,121,45],[.026,.012,.002],1,.42,.38,.13]
    function vine(d,u){
      const phase=u*11-Math.floor(u*11)
      const t=phase*2%1
      const rib=d-.029-.003*sin(2*PI*phase)
      return abs(rib)<.003||abs(rib-(phase<.5?1:-1)*(.003+.021*t))<.007*sin(PI*t)
    }
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.031),up=n[1]
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([232,149,114],[250,188,148],(y-1.194)*8)
          c=mix(c,[248,117,99],.62*bell((x-.116)/.052)*bell((y-1.322)/.036))
          if(z>.088){
            const dx=x-.086,dy=y-1.389,u=dx/.045,v=(dy-.055*dx)/.034
            const r=hypot(u*(1+.055*v),v*(v<0?1.23:1))
            c=mix(c,[182,93,64],.58*clamp((1.41-r)*2.1))
            if(r<1){
              const p=(dx+.004)/.028,q=(dy-.001)/.032,iris=hypot(p,q)
              let eye=mix([255,253,242],[195,145,112],(v-.23)*1.16)
              if(iris<1){
                eye=mix([25,60,34],[170,206,79],.2-.84*q+.081*sin(24*atan2(p,q)))
                eye=mix(eye,[25,39,18],(iris-.77)*5)
                eye=mix(eye,[18,21,13],(.604-hypot(p,(q-.055)*.91))*14)
                if(hypot(Math.sign(X)*p-.34,q-.391)<.228||hypot(Math.sign(X)*p+.37,q+.46)<.116)
                  return [[255,255,252],[.63,.61,.54],1,0,.19,0]
              }
              return [eye,undefined,1,0,.22,0]
            }
            const lash=u>.76&&u<1.36&&abs(v-.4-.61*(u-.94))<.38*(1.36-u)
            if(v>-.1&&r<1.09+.18*v||lash)c=[48,21,15]
            const brow=y-1.46+5.4*(dx+.004)**2-.03*dx
            if(abs(dx)<.053&&abs(brow)<(.0072-.044*dx)*clamp((.053-abs(dx))/.013))c=[107,53,29]
            const lip=y-1.265-3.13*x*x-.009*X
            c=mix(c,[211,104,81],.46*bell(x/.045)*bell((lip+.006)/.009))
            if(x<.054&&abs(lip)<.0035-.02*x||hypot(x-.052,lip)<.0046)c=[110,39,24]
            else if(x<.032&&abs(lip+.01)<.004)c=mix(c,[255,215,171],.49)
            ao-=.19*exp(-(x*x/.0007+(y-1.307)**2/.00014))
          }
          ao-=.35*clamp((y-1.434)*8)+.18*clamp((x-.129)*14)
          return [c,undefined,ao,0,.61,.12]
        }
        case 'nose':{
          const nostril=bell((x-.013)/.005)*bell((y-1.312)/.003)
          c=mix([255,190,149],[233,135,96],.69*bell((y-1.312)/.011))
          return [mix(c,[157,69,46],nostril),undefined,1,0,.59,.12]
        }
        case 'ear':return [mix([244,163,124],[166,75,48],.84*bell((z-.059)/.024)*bell((y-1.36)/.032)),undefined,1,0,.6,.08]
        case 'hair':case 'fringe':{
          const flow=tag==='fringe'?4.3*hypot(X-.046,y-1.405)-.48*x:a+.13*sin(18*y+2*a)
          const strand=sin(39*flow+.9*w)+.64*sin(83*flow+.5*b)+.36*sin(155*flow+g)
          const glint=bell((y-1.514-.045*cos(a*3)-.006*strand)/.026)
          c=mix([63,26,18],[167,94,52],.41+.17*up+.079*strand+.29*glint+.09*b+.08*w)
          return [c,undefined,1-.26*clamp((1.328-y)*6),0,.58,.15]
        }
        case 'twig':c=[157,169,55];break
        case 'herb':return [mix([32,75,25],[140,180,58],.53+.29*up+.13*b),undefined,1,0,.62,.14]
        case 'skin':return [[248,178,138],undefined,1-.29*bell((y-.86)/.04)-.31*clamp((y-1.13)*15),0,.64,.12]
        case 'cape':case 'mantle':case 'hood':case 'fold':{
          c=mix([37,54,28],[128,139,73],.55+.23*up+.16*w+.076*b+.073*cos(X*59+y*5))
          let d=1,u=0
          if(tag==='cape'){
            const t=(1.11-y)/.707,q=x/capeWidth(t)
            const edge=(1-q)*capeWidth(t)
            d=min(edge,y-capeHem(q))
            u=edge<y-capeHem(q)?y:x
            ao=1-.38*clamp(n[2]*2)-.35*clamp((y-.941)*6)
          }else if(tag==='mantle'){
            const edge=z>0?x-opening(y):1,hem=y-mantleHem(x,z)
            d=min(edge,hem)
            u=edge<hem?y:x-.67*z
            ao=1-.33*clamp((y-1.066)*17)
          }else if(tag==='fold'){
            d=y-(z>0?1.002+.83*x:1.039+3*x*x)
            u=x-.48*z
          }else ao=.87-.28*bell((y-1.088-1.64*x*x)/.035)
          if(vine(d,u))return [stitch,[.024,.011,.001],1,.19,.49,.1]
          if(d<.007)c=[61,78,32]
          break
        }
        case 'linen':case 'collar':case 'sleeve':case 'roll':{
          c=mix([185,139,89],[255,237,201],.74+.16*up+.15*w+.046*sin(196*X+4*b))
          if(tag==='linen'||tag==='collar'){
            const neck=y-1.023-3.3*x
            if(neck>0&&z>0)c=[232,154,107]
            if(abs(neck+.01)<.01&&z>0)c=[135,74,41]
            if(tag==='linen'){
              ao=1-.39*bell((y-.804)/.057)-.27*clamp((y-.89)*12)
              const hem=y-.466-.024*sin(a)**2-.007*sin(5*a)
              if(abs(hem-.029)<.004||abs(hem-.017)<.002)c=[178,119,55]
            }
          }else{
            const v=y-.897+.64*(x-.267)
            ao=1-.28*clamp((y-.939)*12)-.21*bell((v+.016)/.009)
            if(tag==='roll'&&abs(v+.032)<.004)c=[194,151,98]
          }
          break
        }
        case 'pin':return hypot(x-.057,y-1.052)>.011?brass:[ink]
        case 'loop':c=[99,48,25];break
        case 'toggle':{
          const v=y-1.047-.69*(X-.043)
          return [abs(v)<.003||abs(abs(v)-.51*((X+.12)%.018))<.0018?[94,46,22]:mix([124,64,28],[226,162,74],.55+.31*up),undefined,1,.22,.41,.11]
        }
        case 'brass':return brass
        case 'rope':case 'cord':case 'knot':{
          const twist=tag==='rope'?atan2(X,z)*29-y*153:y*192-X*88
          c=mix([66,33,21],[159,96,49],.51+.36*sin(twist)+.12*up+.08*sin(twist*3))
          if(tag==='cord'&&abs(y-.676-.99*(X+.078))<.008)return brass
          break
        }
        case 'pouch':case 'flap':{
          const u=.8*(x-.172+.3*(y-.692))-.6*(z-.096)
          const h=y-.18*u
          c=tag==='pouch'?[106,55,31]:[142,81,44]
          if(abs(h-.69-9*u*u)<.0035&&cos(358*u)>-.2)c=stitch
          if(tag==='pouch')ao=1-.35*clamp((h-.657)*22)
          break
        }
        case 'pants':case 'cuff':{
          c=mix([77,42,30],[138,91,57],.43+.23*up+.094*sin(75*y+6*a)+w*.2)
          ao=1-.43*clamp((y-.39)*9)-.29*bell((y-.284)/.024)
          if(tag==='cuff')c=mix(c,[187,120,64],.43)
          break
        }
        case 'sole':c=y<.02?[52,29,22]:[112,58,29];break
        case 'leather':case 'boot':{
          c=mix([79,37,23],[161,90,46],.49+.22*up+.11*b+.057*sin(85*y))
          if(tag==='leather')c=[91,46,27]
          ao=1-.31*clamp((y-.16)*17)-.24*bell((y-.043)/.008)
          break
        }
      }
      const leather=['sole','leather','boot','pouch','flap'].includes(tag)
      return [c,undefined,ao,0,leather?.51:.84,.27+.06*g]
    }
    const mesh=finish('Apprentice Fern',options,paint)
    if(!options)return mesh
    // Replace the sweep's cap fans with strips so the lining follows the curved hem.
    function stitchEdges(tag,columns){
      const faces=mesh.faces.filter(([i])=>mesh.partTags[i]===tag)
      for(const top of [false,true]){
        const center=top?faces.at(-1)[0]:faces[0][0]
        const start=center-2*columns,strip=[]
        for(let i=0;i<columns-1;i++){
          const a=start+i,b=center-1-i
          if(i===Math.floor(columns/2)){
            mesh.points[center]=mix(mesh.points[a],mesh.points[b-1],.5)
            strip.push([a,a+1,center],[a+1,b-1,center],[b-1,b,center],[b,a,center])
          }else strip.push([a,a+1,b-1],[a,b-1,b])
        }
        faces.filter(f=>f[0]===center).forEach((f,i)=>f.splice(0,3,...(top?strip[i]:strip[i].reverse())))
      }
    }
    stitchEdges('cloak',columns)
    stitchEdges('mantle',32)
    mesh.partTags=mesh.partTags.map((tag,i)=>{
      if(tag==='trim')trim.add(mesh.points[i])
      return tag==='mantle'||tag==='trim'?'body':tag
    })
    mesh.closed=true
    // Reserve one high-density chart for the eyes, brows and lips.
    const layout=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const [a,b,c]=face.map(i=>mesh.points[i])
      const n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)))
      const faceDetail=face.every(i=>portrait.has(mesh.points[i]))
      normals.push(faceDetail?[0,0,1]:n)
      if(!faceDetail&&!face.every(i=>trim.has(mesh.points[i])))return face
      return face.map(i=>{
        if(!detail.has(i))detail.set(i,layout.push(V.mul(mesh.points[i],faceDetail?3.2:2.15))-1)
        return detail.get(i)
      })
    })
    mesh.uvs=unwrap(layout,charts,normals,{size:2048,margin:.004}).uvs
    mesh.bakeUVs=true
    S.bake()
    for(const name in parts)parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const phase=t*2*PI/3
      for(const s of [-1,1])pup.pose[s>0?'armL':'armR']={rot:[0,0,s*1.1*sin(phase)]}
      pup.pose.body={rot:[.34*sin(phase),0,0]}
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
    // Blend along each limb, so a nearby hand cannot influence the pouch.
    // The arm coordinate follows the 31 degree slope of the sleeve.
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
  return {id:'apprentice_meadow_f',name:'Apprentice Fern',seed:44,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
