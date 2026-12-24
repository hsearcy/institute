const {unwrap}=require('@shapeshift-labs/ink-studio/cli/glb-uv')
const meadow=require('./meadow')
module.exports=kit=>{
  const {KIT:K}=kit
  const {sin,cos,abs,hypot,max,PI,atan2,exp}=Math
  function build(seed,options) {
    const {B,S,V,sweep,loft,oval,stem,finish,bind,mix,clamp}=meadow(kit,seed)
    const tags=K.deform.tags(S),parts={}
    function joint(name,pivot,parent='body') {
      bind(name)
      parts[name]={pivot,parent:name==='body'?undefined:parent,slices:1}
      S.ball(pivot,.06,[1,2,3],{tag:name,res:.029})
    }
    const bell=t=>exp(-t*t)
    const round=t=>Math.sign(t)*abs(t)**.57
    function buckle(x,y,z,w,h,r,angle=0){
      const point=(u,v)=>[x+u*cos(angle),y+v,z-u*sin(angle),r]
      for(const s of [-1,1]){
        stem('brass',4,[point(-w-r*.5,s*h),point(w+r*.5,s*h)])
        stem('brass',4,[point(s*w,-h),point(s*w,h)])
      }
      stem('brass',4,[point(-w,0),point(.12*w,0)])
    }
    joint('body',[0,.694,0])
    loft('coat',35,[[.49,.247,.176],[.506,.253,.184],[.64,.218,.154],[.769,.172,.133],
      [.832,.162,.13],[.952,.193,.145],[1.034,.207,.139],[1.107,.2,.114],[1.155,.099,.084]],
      ([x,y,z],a)=>{
        const f=clamp((.765-y)*4),fold=1+.04*f*cos(10*a)
        return [x*fold,y+f*(.033*sin(a)**2-.024*max(0,cos(a))**12),z*fold]
      })
    loft('skin',16,[[1.101,.091,.098],[1.19,.082,.085],[1.29,.097,.094]])
    const notch=a=>.117*max(0,1-abs(a)/.45)
    loft('collar',32,[[1.087,.133,.132],[1.117,.129,.127],[1.212,.117,.115],
      [1.219,.122,.118],[1.22,.103,.101],[1.163,.099,.095]],([x,y,z],a,i)=>{
        const cut=notch(atan2(x,z))
        return [x,y-cut*[.3,.38,1,1,1,.45][i],z+.24*cut]
      })
    loft('belt',26,[[.74,.187,.148],[.748,.196,.158],[.807,.184,.155],[.815,.171,.14]])
    buckle(0,.777,.16,.038,.026,.007)

    joint('cloak',[0,1.125,-.105])
    // The front corners turn back from the clasp. The back falls below the hood.
    const profile=[[1.165,.138,.116,1],[1.144,.201,.141,.64],[1.106,.255,.158,.24],
      [1.067,.294,.181,.024],[1.022,.312,.19,.153],[.975,.324,.196,.264]]
    function drape([y,w,d,gap],t,inside=0){
      const a=gap+(2*PI-2*gap)*t,f=clamp((1.14-y)*6)
      const pleat=f*(.009*cos(8*a)+.004*sin(6*a))-.015*inside
      return [(w+pleat)*sin(a),y+f*(.115*sin(a)**2-.055*sin(a)**6-.14*max(0,-cos(a))+.006*sin(5*a)),(d+pleat)*cos(a)]
    }
    const arc=Array.from({length:33},(_,i)=>i/32)
    sweep('cape',12,arc,(t,a,i,j)=>drape(profile[j<6?j:11-j],t,+(j>=6)))
    const trim=t=>profile.slice(3,5).map(row=>[...drape(row,t),.009])
    stem('gold',6,[...trim(0),...arc.map(t=>[...drape(profile.at(-1),t),.01]),...trim(1).reverse()])
    loft('hood',20,[[.94,.036,.031,0,-.21],[.96,.101,.057,0,-.213],
      [1.02,.158,.087,0,-.184],[1.094,.189,.107,0,-.164],[1.142,.152,.081,0,-.158]],
      ([x,y,z])=>[x,y+1.68*x*x,z+.007*cos(29*x)])
    stem('fold',8,Array.from({length:17},(_,i)=>{
      const u=i/8-1
      return [.181*u,1.043+.122*u*u,-.265+.128*u*u,.022+.009*cos(3*u)]
    }))
    for(const s of [-1,1]){
      stem('fold',8,[[0,1.066,.164,.023],[s*.076,1.085,.151,.03],[s*.141,1.119,.113,.039],
        [s*.184,1.156,.045,.042],[s*.188,1.163,-.043,.047],[s*.149,1.15,-.133,.051],[0,1.132,-.186,.046]])
      stem('lining',8,[[0,1.074,.164,.012],[s*.072,1.113,.146,.026],[s*.129,1.16,.101,.033],
        [s*.159,1.189,.037,.03],[s*.154,1.193,-.054,.027],[s*.116,1.179,-.145,.029],[0,1.154,-.177,.03]])
    }
    bind('body')
    for(const s of [-1,1]){
      loft('gold',4,[[1.047,.005,.007],[1.068,.034,.014],[1.089,.005,.007]],
        ([x,y,z])=>[s*.063+x,y+.21*s*x,.192+z-.24*s*x])
    }
    const disc=([z,r],a)=>[r*cos(a),1.063+r*sin(a),z]
    sweep('gold',24,[[.172,.037],[.2,.046],[.212,.044],[.213,.041],[.21,.039]],disc)
    sweep('star',16,[[.206,.042],[.215,.039],[.223,.011]],([z,r],a,i,j)=>
      disc([z,r*(j%2?.43:1)],a))
    oval('gold',[0,1.063,.223],[.01,.01,.006],8,4)
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.213,1.051,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...rest])=>[s*x,...rest]))
      joint('forearm'+side,[s*.317,.864,0],'arm'+side)
      arm('sleeve',[[.155,1.077,0,.057],[.187,1.065,0,.084],[.22,1.039,0,.09],[.26,.966,0,.079],
        [.281,.921,0,.078],[.306,.894,0,.081],[.32,.866,.001,.071],[.335,.843,.004,.076],
        [.363,.797,.011,.065],[.4,.736,.024,.051]],12)
      arm('cuff',[[.37,.783,.015,.063],[.376,.776,.016,.069],[.407,.722,.03,.059],[.411,.717,.031,.048]],12)
      arm('skin',[[.38,.769,.019,.039],[.4,.737,.024,.039],[.414,.71,.033,.04,.046],[.432,.683,.037,.045,.057],
        [.452,.651,.046,.04,.058],[.463,.628,.051,.023,.048]],12)
      arm('skin',[[.426,.686,.065,.019],[.419,.671,.085,.024],[.412,.645,.1,.02],
        [.409,.626,.109,.018],[.411,.616,.11,.012]],8)
      for(let i=0;i<4;i++){
        const z=.011+.026*i,y=.556+.006*abs(i-2)+.005*max(0,1-i),x=.515-.005*i
        arm('skin',[[.444,.663,z+.005,.014],[.465-.002*i,.632,z+.004,.021,.016],
          [x-.017,y+.04,z+.007,.018,.014],[x-.003,y+.018,z+.009,.016,.013],
          [x,y+.007,z+.008,.013],[x-.002,y,z+.008,.007]],6)
      }
      joint('leg'+side,[s*.11,.665,0])
      joint('shin'+side,[s*.127,.393,.008],'leg'+side)
      loft('pants',12,[[.285,.072,.074,.134,0],[.331,.092,.09,.131,0],[.36,.095,.096,.13,.004],
        [.392,.096,.092,.127,.008],[.43,.101,.103,.124,.004],[.548,.113,.111,.115,0],[.69,.103,.106,.095,0]].map(([y,w,d,x,z])=>[y,w,d,s*x,z]),
        ([x,y,z],a)=>[x,y+.007*sin(3*a+31*y)*bell((y-.37)/.078),z])
      const foot=(tag,rows,count=12)=>sweep(tag,count,rows,([y,w,d,h=0],a)=>{
        const u=w*round(sin(a)),v=h+d*round(cos(a))
        return [s*(.135+.225*v)+.974*u,y,.974*v-s*.225*u]
      })
      foot('sole',[[0,.078,.14,.048],[.009,.086,.15,.048],[.032,.086,.15,.048],[.039,.081,.145,.048]])
      foot('boot',[[.031,.081,.145,.048],[.062,.083,.145,.048],[.087,.081,.131,.037],
        [.106,.076,.103,.021],[.14,.068,.079,.004],[.165,.067,.075],[.192,.071,.079],
        [.222,.076,.084],[.272,.084,.091],[.308,.084,.091]])
      foot('top',[[.263,.083,.091],[.272,.092,.103],[.316,.093,.103],[.326,.087,.094]])
      foot('strap',[[.136,.069,.081,.007],[.14,.078,.089,.004],[.178,.076,.086],[.184,.069,.078]])
      buckle(s*.21,.161,.067,.023,.017,.0055,s*.91)
    }
    joint('head',[0,1.244,0])
    const portrait=new Set()
    sweep('face',36,[[1.224,.047,.098,0,.068],[1.236,.083,.132,0,.062],[1.258,.122,.155,0,.048],
      [1.283,.14,.171,0,.034],[1.308,.166,.181,0,.03],[1.336,.189,.19,0,.028],
      [1.361,.208,.194,0,.024],[1.382,.213,.195,0,.022],[1.402,.216,.198,0,.019],
      [1.421,.217,.2,0,.018],[1.438,.218,.201,0,.018],[1.457,.219,.202,0,.017],
      [1.476,.22,.203,0,.017],[1.495,.22,.205,0,.016],[1.524,.221,.207,0,.014],
      [1.601,.211,.195,0,.011],[1.659,.18,.16],[1.705,.115,.111]],
      ([y,w,d,,offset=0],a)=>{
        // Concentrate the rings across the eyelids and round the cheek into the temple.
        const u=a-.35*sin(a),x=w*sin(u),z=offset+d*cos(u),dx=abs(x)-.098
        const cheek=bell((abs(x)-.126)/.059)*bell((y-1.371)/.04)
        const socket=hypot(dx/.054,(y-1.438)/.043)
        const lid=.012*bell((socket-1.34)/.35)*clamp((y-1.440)*27)
        const bridge=.014*bell(x/.024)*bell((y-1.386)/.052)
        const lip=.009*bell(x/.059)*bell((y-1.312)/.012)
        const p=[x,y,z+clamp(z*8)*(.012*cheek+lid+bridge+lip+.02*bell(socket/.72)-.012*bell(socket/1.26))]
        if(z>.093)portrait.add(p)
        return p
      })
    loft('nose',14,[[1.346,.012,.009,0,.219],[1.355,.025,.017,0,.228],[1.365,.024,.022,0,.23],
      [1.373,.019,.018,0,.229],[1.398,.015,.013,0,.221],[1.415,.008,.009,0,.212]])
    for(const s of [-1,1])oval('ear',[s*.216,1.391,.06],[.046,.062,.046],12,6,
      ([x,y,z])=>[x+s*(.22*(y-1.390)-.022*bell((z-.072)/.027)*bell((y-1.400)/.037)),y,z-.43*(s*x-.213)])
    loft('hair',28,[[1.283,.139,.159],[1.328,.197,.202],[1.436,.241,.231],[1.548,.249,.241],
      [1.641,.224,.224],[1.714,.166,.176],[1.756,.093,.112],[1.770,.033,.041]],
      ([x,y,z],a,i)=>{
        const ripple=.006*cos(9*a+y*12)+.005*sin(6*a-19*y)
        return [x+ripple*sin(a)-.024*(i/7)**3,y+max(0,cos(a))**1.5*[.351,.315,.228,.146,.075,.024,.006,0][i],
          z-.041+ripple*cos(a)]
      })
    // Shingle two rows of locks over the crown and nape.
    for(const s of [-1,1]){
      for(let i=0;i<6;i++){
        const a=1.59+i*.286,h=1.278+.027*cos(i*3+1)+.008*s
        const lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.041,w]
        stem('hair',6,[lock(a+.09,1.596,.174,.036),lock(a+.08,1.516,.211,.052),
          lock(a,1.447,.217,.058),lock(a-.07,1.380,.206,.049),lock(a-.041,1.337,.197,.036),
          lock(a+.071,h+.026,.201,.019),lock(a+.14,h,.239,.002)])
        stem('hair',6,[lock(a-.53,1.706,.112,.034),lock(a-.32,1.664,.176,.058),
          lock(a-.18,1.593,.212,.064),lock(a,1.531,.23,.05),lock(a+.11,1.470+.021*sin(i*3),.24,.035),
          lock(a+.2,1.419+.026*sin(i*3),.251,.019),lock(a+.29,1.396+.031*sin(i*3),.266,.002)])
      }
      stem('hair',8,[[s*.161,1.622,.086,.061],[s*.197,1.559,.083,.056],
        [s*.205,1.494,.086,.043],[s*.207,1.439,.115,.03],[s*.198,1.379,.116,.002]])
      stem('hair',8,[[s*.18,1.648,.069,.063],[s*.217,1.568,.056,.046],
        [s*.226,1.510,.043,.043],[s*.242,1.456,.026,.031],[s*.28,1.419,.04,.016],
        [s*.277,1.380,.042,.002]])
    }
    const bang=rows=>stem('fringe',8,rows.map(([x,y,z,r])=>[x,y,z,r,.72*r]))
    bang([[.048,1.634,.172,.02],[.027,1.677,.182,.048],[-.032,1.685,.18,.062],
      [-.09,1.643,.184,.062],[-.106,1.589,.216,.039],[-.133,1.536,.218,.023],[-.156,1.483,.178,.002]])
    bang([[.053,1.633,.169,.021],[.033,1.661,.206,.033],[.005,1.637,.221,.028],
      [-.02,1.590,.24,.022],[-.028,1.547,.252,.013],[-.022,1.515,.235,.002]])
    bang([[.036,1.678,.121,.033],[-.04,1.705,.143,.052],[-.113,1.665,.166,.063],
      [-.167,1.595,.157,.055],[-.217,1.573,.111,.04],[-.264,1.561,.076,.024],[-.31,1.57,.068,.002]])
    bang([[.042,1.647,.178,.019],[.008,1.701,.177,.038],[-.051,1.705,.193,.042],
      [-.115,1.664,.201,.035],[-.168,1.624,.181,.019],[-.213,1.626,.136,.002]])
    bang([[.048,1.621,.172,.023],[.071,1.663,.181,.048],[.116,1.659,.179,.052],
      [.144,1.605,.173,.048],[.16,1.547,.202,.021],[.158,1.496,.177,.002]])
    bang([[.046,1.674,.134,.027],[.099,1.700,.137,.043],[.163,1.655,.136,.059],
      [.213,1.588,.117,.047],[.254,1.571,.088,.024],[.312,1.582,.063,.002]])
    bang([[.018,1.701,.091,.035],[.079,1.72,.117,.041],[.105,1.747,.097,.029],
      [.103,1.757,.083,.013],[.059,1.776,.074,.001]])
    bang([[.041,1.714,.031,.025],[-.116,1.706,.091,.037],[-.151,1.749,.079,.017],[-.111,1.776,.079,.001]])

    // Three cords alternately pass over and under one another at each crossing.
    for(let i=0;i<3;i++){
      stem('braid',5,Array.from({length:81},(_,j)=>{
        const a=(j/80-.5)*3.96,t=11*a+i*2*PI/3
        const side=sin(a)**2,r=.006*sin(2*t)-.048*clamp((abs(a)-1.55)/.34)
        return [(.231+.057*side+r)*sin(a),1.554-.064*side+.011*sin(t),
          (.226+r)*cos(a)-.015*side,.0082]
      }))
    }
    const gold=[218,174,92]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.042),up=n[1]
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([174,116,80],[226,166,120],(y-1.247)*6)
          c=mix(c,[225,111,78],.38*exp(-((x-.132)**2/.0022+(y-1.373)**2/.001)))
          if(z>.091){
            const dx=x-.098,dy=y-1.438,u=dx/.047,v=(dy-.086*dx)/.026
            const r=hypot(u*(1+.09*v),v*(v<0?1.21:1))
            c=mix(c,[149,72,47],.72*clamp((1.51-r)*1.95))
            if(r<1){
              const p=(dx+.004)/.029,q=(dy-.001)/.031,iris=hypot(p,q)
              let eye=mix([255,249,238],[171,120,96],(v-.15)*1.16)
              if(iris<1){
                eye=mix([24,132,126],[96,216,196],.12-.76*q+.064*sin(24*atan2(p,q)))
                eye=mix(eye,[11,48,46],(iris-.79)*5)
                eye=mix(eye,[12,24,27],(.56-hypot(p,(q-.046)*.89))*12)
                if(hypot(Math.sign(X)*(dx+.004)+.011,dy-.013)<.007||
                  hypot(Math.sign(X)*(dx+.004)-.013,dy-.005)<.0043)
                  return [[255,255,252],[.63,.61,.54],1,0,.19,0]
              }
              return [eye,undefined,1,0,.2,0]
            }
            if(v>-.08&&r<1.09+.22*v)c=[49,23,17]
            const brow=y-1.494+5.15*(dx+.009)**2-.294*dx
            if(abs(dx)<.058&&abs(brow)<(.0095-.055*dx)*clamp((.058-abs(dx))/.021))c=mix([32,19,17],[78,47,33],.24+.068*sin(dx*480+brow*220+b))
            const lip=y-1.308-2.36*x*x+.026*X
            c=mix(c,[180,83,62],.46*bell(lip/.012)*bell(x/.045))
            if(x<.059&&abs(lip)<.0036-.018*x||hypot(x-.056,lip)<.005)c=[105,39,24]
            else if(x<.041&&abs(lip+.011)<.005)c=mix(c,[255,189,140],.26*bell((lip+.011)/.004))
            ao-=.21*exp(-(x*x/.0009+(y-1.346)**2/.00016))
          }
          ao-=.098+.24*clamp((y-1.485)*7)+.26*clamp((x-.12)*13)
          return [c,undefined,ao,0,.61,.12]
        }
        case 'nose':{
          const nostril=bell((x-.014)/.005)*bell((y-1.355)/.003)
          c=mix([209,144,98],[185,103,69],.62*bell((y-1.357)/.01))
          return [mix(c,[138,66,36],nostril),undefined,.92,0,.64,.12]
        }
        case 'ear':return [mix([200,132,86],[152,67,42],.94*bell((z-.074)/.022)*bell((y-1.400)/.033)),undefined,1,0,.6,.08]
        case 'hair':case 'fringe':{
          const curve=tag==='fringe'?4.8*hypot(X-.044,y-1.430)-.6*x:a+.12*sin(21*y+3*a)
          const strand=sin(37*curve+.9*w)+.64*sin(84*curve+.5*b)+.36*sin(155*curve+g)
          const glint=bell((y-1.585-.063*cos(a*2)-.008*strand)/.029)
          c=mix([42,30,24],[98,74,58],.3+.24*up+.084*strand+.45*glint+.11*b+.08*w)
          return [c,undefined,.84-.33*clamp((1.430-y)*5),0,.6,.16]
        }

        case 'skin':return [[215,149,102],undefined,1-.34*bell((y-.721-.57*(x-.405))/.024)-.32*clamp((y-1.13)*14),0,.64,.12]
        case 'braid':return [mix([155,94,33],[255,213,123],.39+.65*up+.12*b),[.017,.008,.002],1,.42,.38,.08]
        case 'star':return [[241,193,92],[.09,.046,.005],1,.5,.27,.09]
        case 'brass':case 'gold':{
          const r=hypot(x,y-1.063)
          if(z>.19&&r<.04&&z<.219)c=[105,59,28]
          else if(z>.175&&abs(x-.068)+abs(y-1.07)<.009)c=[103,61,36]
          else c=gold
          return [c,[.039,.018,.002],1,.49,.32,.1]
        }
        case 'coat':case 'cape':case 'fold':case 'hood':case 'collar':case 'cuff':
        case 'sleeve':case 'lining':{
          const navy=mix([34,48,80],[62,82,122],.35+.25*up+.17*w+.12*b+.15*cos(9*a+5*y))
          const ivory=mix([192,158,122],[255,245,216],.75+.33*up+.21*w+.17*b)
          c=navy
          if(tag==='coat'){
            const d=x-.065-.085*max(0,.78-y)
            ao=1-.31*bell((y-.789)/.054)-.29*clamp((y-.95)*9)
            if(z>0){
              if(d<0)c=ivory
              if(abs(d)<.006||abs(d-.018)<.003)c=gold
              const v=y-.887-1.19*x
              if(x<.044&&abs(v)<.008||x<.006&&y<.896||x<.004&&y>.91)c=gold
            }
            const angle=atan2(X*.73,z)
            const hem=y-.49-.033*sin(angle)**2+.024*max(0,cos(angle))**12
            if(abs(hem-.024)<.006)c=gold
          }
          if(tag==='collar'){
            const edge=1.219-notch(atan2(X,z))-y
            if(edge<.012||x<.006&&z>0)c=gold
            else if(edge<.022)ao=.62
          }
          if(tag==='cape'){
            const u=atan2(x*.605,z),v=y-.975-.115*sin(u)**2+.055*sin(u)**6+.14*max(0,-cos(u))
            const t=abs(u-.81)
            if(abs(v-.024)<.0035||t<.19&&abs(v-.085+.26*t)<.005||t<.022&&abs(v-.071)<.038)c=gold
            ao=1-.31*clamp((v-.078)*10)
          }
          if(tag==='hood')ao=1-.31*bell((y-1.037-2*x*x)/.036)
          if(tag==='lining'||tag==='sleeve')c=ivory
          if(tag==='lining'){
            ao=.91-.19*clamp(-up)
            if(abs(up-.24)<.13)c=gold
          }
          if(tag==='fold')ao=.87+.12*up
          const d=y-.725-.58*(x-.405)
          if(tag==='sleeve')ao=1-.32*bell((d-.057)/.031)-.22*clamp((y-.98)*11)
          if(tag==='cuff'&&(abs(d-.004)<.005||abs(d-.065)<.005))c=gold
          break
        }
        case 'pants':
          c=mix([26,31,46],[61,72,90],.48+.24*up+.11*sin(78*y+6*a)+w*.18)
          ao=1-.45*clamp((y-.42)*7)-.32*bell((y-.323)/.022)
          break
        case 'sole':c=y<.024?[30,24,25]:[91,59,41];break
        case 'belt':case 'boot':case 'top':case 'strap':{
          c=mix([43,29,28],[109,64,39],.42+.2*up+.1*b+.065*sin(74*y+w))
          if(tag==='boot')ao=1-.44*clamp((y-.235)*23)-.31*bell((y-.038)/.009)-.23*bell((y-.159)/.029)
          if(tag==='top'||tag==='belt'){
            const d=abs(y-(tag==='belt'?.777:.294))
            if(d>.024)ao=.58
            if(abs(d-.019)<.003)c=gold
          }
          if(tag==='strap')c=[43,41,53]
          return [c,undefined,ao,0,.51,.26]
        }
      }
      return [c,undefined,ao,0,.82,.34]
    }
    const mesh=finish('Acolyte Cyrus',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Reserve one high-density chart for the eyes, brows and lips.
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
        if(!detail.has(i))detail.set(i,layout.push(V.mul(mesh.points[i],3.7))-1)
        return detail.get(i)
      })
    })
    mesh.uvs=unwrap(layout,charts,normals,{size:2048,margin:.004}).uvs
    mesh.bakeUVs=true
    S.bake()
    for(const name in parts)parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const phase=t*2*PI/3
      for(const s of [-1,1])pup.pose[s>0?'armL':'armR']={rot:[-.9*sin(phase),0,s*1.1*sin(phase)]}
      pup.pose.head={rot:[1.6*sin(phase),4*sin(phase),0]}
      pup.pose.cloak={rot:[1.6*sin(phase),0,.8*sin(phase)]}
    }
    const puppet=K.puppet(B.finish(),{parts,pose})
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:3,pose}]})
    // Retain the named pivots and discard auxiliary sculpt cells.
    const order=['body','head','cloak','armL','forearmL','armR','forearmR','legL','shinL','legR','shinR']
    const anchors=order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      const parent=parts[joint.name].parent
      return {...joint,parent:parent ? order.indexOf(parent) : null}
    })
    for(const frame of model.animations[0].frames)frame.matrices=anchors.map(i=>frame.matrices[i])
    // Blend along each limb, so a nearby hand cannot influence the coat.
    // The arm coordinate follows the 31 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128]
    }
    function influence(name,[x,y,z]){
      if(name==='cloak')return clamp((.065-z)*7)*clamp((1.192-y)*6)
      if(name==='head')return 1
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind.endsWith('arm') ? .86*(py-y)+.51*(abs(x)-abs(px)):py-y
      const t=clamp((distance-start)/(end-start))
      // A shallower gradient at the hinge leaves room inside a deep bend.
      const smooth=clamp(t*t*(3-2*t))
      return kind==='shin'||kind==='forearm' ? .68*t+.32*smooth : smooth
    }
    model.meshes[0].weights=mesh.partTags.map((name,i)=>{
      const weights=[]
      let rest=1
      while(rest>0){
        const parent=parts[name].parent
        const w=parent?rest*influence(name,mesh.points[i]):rest
        if(w>0)weights.push([order.indexOf(name),w])
        rest-=w
        name=parent
      }
      return weights
    })
    return model
  }
  return {id:'acolyte_cyrus',name:'Acolyte Cyrus',seed:65,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
