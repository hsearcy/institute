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
    const portrait=new Set()
    const bell=t=>exp(-t*t)
    const round=t=>Math.sign(t)*abs(t)**.55
    joint('body',[0,.69,0])
    loft('skin',14,[[1.124,.083,.077],[1.22,.094,.1],[1.359,.112,.109]])
    joint('cloak',[0,.82,0])
    // A continuous wool shell blends into the fixed shoulders above the waist.
    loft('coat',34,[[.305,.268,.201],[.316,.277,.21],[.357,.276,.205],[.55,.258,.19],
      [.742,.216,.162],[.832,.208,.157],[.909,.216,.162],[1.021,.236,.174],
      [1.114,.249,.166],[1.165,.232,.141],[1.217,.15,.101]],([x,y,z],a)=>{
        const f=clamp((.78-y)*2.4),pleat=1+f*(.024*cos(10*a)+.016*cos(7*a))
        return [x*pleat,y+f*(.012*sin(a)**2+.034*max(0,-cos(a))**80),z*pleat-.012*f]
      })
    for(const s of [-1,1]){
      bind('cloak')
      loft('flap',16,[[.607,.046,.009],[.622,.068,.014],[.665,.072,.014],[.673,.067,.009]],
        ([x,y,z],a)=>[s*.174+.8*x+.6*s*z,y+.24*s*x,.13+.8*z-.6*s*x-3*x*x])
      bind('body')
      // Wide lapel with a stepped gorge and a turned outer edge.
      sweep('lapel',16,[[.868,.023,.042],[.955,.049,.127],[1.065,.085,.196],
        [1.088,.098,.207],[1.111,.115,.15],[1.124,.117,.207],[1.187,.105,.171],
        [1.218,.076,.124]],([y,l,r],a)=>{
          const x=(l+r+(r-l)*round(sin(a)))/2
          return [s*x,y,.184-1.65*x*x+.021*round(cos(a))-.52*max(0,y-1.121)-.17*max(0,.997-y)]
        })
      for(const [y,z] of [[.662,.162],[.757,.155],[.852,.153]])
        oval('brass',[s*.072,y,z],[.016,.016,.012],10,4)
    }
    const pin=(u,v,d)=>[.144+.89*u+.456*d,1.032+v,.173+.89*d-.456*u]
    bind('dial')
    sweep('compass',28,[[-.021,.031],[-.008,.04],[.005,.04],[.011,.036],[.011,.032],[.006,.03]],
      ([d,r],a)=>pin(r*cos(a),r*sin(a),d))
    bind('body')
    oval('brass',pin(0,.044,-.006),[.01,.011,.01],8,4)
    loft('tail',16,[[.865,.016,.009,0,.155],[.934,.052,.021,0,.168],[1.067,.081,.032,0,.17],
      [1.161,.088,.038,0,.155]],([x,y,z])=>[x,y,z-1.5*x*x+.004*cos(154*x)])
    loft('scarf',28,[[1.103,.156,.164],[1.142,.197,.191],[1.207,.209,.202],[1.278,.181,.172],[1.302,.124,.123]],
      ([x,y,z],a)=>[x,y-.053*max(0,cos(a))**2-.17*x,z-.007])
    stem('loop',16,[[.127,1.231,-.083,.044],[.17,1.199,.019,.064],[.152,1.169,.11,.07],
      [.091,1.129,.167,.065],[.028,1.079,.192,.061],[-.017,1.052,.194,.053],
      [-.034,1.019,.185,.035],[-.038,1.004,.168,.017]])
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.222,1.105,0])
      joint('forearm'+side,[s*.316,.921,0],'arm'+side)
      const arm=(tag,rows,count=12)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.176,1.16,0,.046],[.211,1.129,0,.086],[.243,1.095,0,.094],
        [.28,1.021,0,.082],[.311,.957,-.004,.077],[.317,.927,-.003,.085],
        [.343,.895,.005,.08],[.373,.814,.025,.065],[.385,.79,.031,.062]])
      arm('cuff',[[.357,.86,.013,.068],[.361,.85,.016,.077],[.384,.797,.031,.074],[.391,.784,.035,.067]])
      arm('skin',[[.375,.828,.022,.039],[.395,.776,.04,.04,.046],[.414,.739,.048,.046,.059],
        [.43,.707,.052,.037,.053],[.438,.693,.055,.027,.048]])
      arm('skin',[[.403,.748,.077,.02],[.395,.728,.097,.024],[.39,.703,.11,.02],
        [.391,.687,.115,.016],[.395,.678,.115,.009]],8)
      for(let i=0;i<4;i++){
        const z=.016+.026*i,y=.621+.005*(i-2)**2,x=.471-.004*i
        arm('skin',[[.419,.724,z,.016],[.437,.698,z,.021,.016],[x,y+.034,z+.004,.018,.014],
          [x+.001,y+.015,z+.007,.016,.013],[x-.005,y+.005,z+.009,.012],[x-.01,y,z+.01,.006]],8)
      }
      joint('leg'+side,[s*.11,.67,0])
      joint('shin'+side,[s*.123,.375,.009],'leg'+side)
      const leg=(tag,rows,count=14)=>loft(tag,count,rows,([x,y,z])=>[x+s*(.126+.18*z),y,z])
      leg('pants',[[.188,.075,.077],[.236,.095,.095],[.255,.091,.093],[.27,.099,.1],
        [.31,.089,.095],[.382,.093,.097],[.659,.094,.103,-s*.025]])
      leg('sole',[[0,.084,.142,0,.049],[.009,.093,.155,0,.049],[.036,.093,.155,0,.049],[.043,.088,.152,0,.049]],18)
      leg('boot',[[.034,.089,.15,0,.049],[.065,.091,.15,0,.049],[.091,.085,.138,0,.044],
        [.114,.076,.115,0,.029],[.147,.071,.084,0,.003],[.165,.078,.086],[.19,.078,.085],[.232,.085,.092]],18)
      leg('welt',[[.184,.078,.087],[.193,.087,.094],[.225,.09,.097],[.236,.086,.09]])
    }
    joint('head',[0,1.277,0])
    sweep('face',48,[[1.259,.047,.098,0,.068],[1.271,.083,.132,0,.062],[1.293,.122,.155,0,.048],
      [1.318,.155,.171,0,.034],[1.343,.18,.181,0,.03],[1.371,.197,.19,0,.028],
      [1.396,.208,.194,0,.024],[1.417,.213,.195,0,.022],[1.437,.216,.198,0,.019],
      [1.456,.217,.2,0,.018],[1.473,.218,.201,0,.018],[1.492,.219,.202,0,.017],
      [1.511,.22,.203,0,.017],[1.530,.22,.205,0,.016],[1.559,.221,.207,0,.014],
      [1.636,.211,.195,0,.011],[1.694,.18,.16],[1.740,.115,.111]],
      ([y,w,d,,offset=0],a)=>{
        // Concentrate the rings across the eyelids and round the cheek into the temple.
        const u=a-.35*sin(a),x=w*sin(u),z=offset+d*cos(u),dx=abs(x)-.098
        const cheek=bell((abs(x)-.126)/.059)*bell((y-1.406)/.04)
        const socket=hypot(dx/.054,(y-1.473)/.043)
        const lid=.012*bell((socket-1.34)/.35)*clamp((y-1.475)*27)
        const bridge=.014*bell(x/.024)*bell((y-1.421)/.052)
        const lip=.009*bell(x/.059)*bell((y-1.347)/.012)
        const p=[x,y,z+clamp(z*8)*(.012*cheek+lid+bridge+lip+.02*bell(socket/.72)-.012*bell(socket/1.26))]
        if(z>.093)portrait.add(p)
        return p
      })
    loft('nose',17,[[1.375,.014,.013,0,.233],[1.383,.036,.027,0,.235],
      [1.395,.043,.036,0,.234],[1.411,.038,.039,0,.231],[1.426,.027,.033,0,.227],
      [1.473,.019,.026,0,.218],[1.504,.012,.013,0,.211]])
    loft('beard',48,[[1.213,.034,.032,0,.149],[1.226,.077,.078,0,.124],
      [1.247,.123,.111,0,.113],[1.274,.155,.137,0,.101],[1.304,.179,.161,0,.075],
      [1.327,.197,.161,0,.055],[1.347,.196,.154,0,.056]],([x,y,z],a,i)=>{
        const t=i/6,f=cos(a),rise=.092*sin(a)**4+.033*sin(2*a)**2+.061*max(0,-f)
        const r=.004*sin(16*a+14*y)+.002*cos(25*a-13*y)
        return [x+r*sin(a),y+t*rise-.04*t**3*max(0,f)**7,z+r*f]
      })
    for(const s of [-1,1]){
      const strand=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      oval('ear',[s*.211,1.431,.06],[.046,.063,.045],14,6,
        ([x,y,z])=>[x+s*(.2*(y-1.43)-.018*bell((z-.078)/.023)*bell((y-1.44)/.035)),y,z])
      strand('beard',[[.132,1.315,.141,.038],[.164,1.342,.116,.037],
        [.181,1.388,.112,.032],[.193,1.429,.103,.025],[.194,1.494,.102,.021]])
      strand('whisker',[[.002,1.372,.226,.012],[.022,1.371,.236,.021],[.048,1.368,.23,.021],
        [.071,1.36,.22,.017],[.092,1.355,.207,.013],[.117,1.358,.195,.008],[.135,1.374,.184,.002]],12)
      strand('brow',[[.036,1.542,.218,.006],[.051,1.553,.215,.014],[.078,1.557,.206,.015],
        [.107,1.555,.192,.014],[.135,1.547,.174,.01],[.161,1.528,.151,.003]],9)
      // The hinge encloses both ends of the open lens rim.
      sweep('rim',8,Array.from({length:37},(_,i)=>PI*((s<0?1:0)+i/18)),(t,a)=>{
        const r=.069+.0062*cos(a),x=s*.094+r*cos(t)
        return [x,1.473+r*sin(t),.234-.17*(abs(x)-.094)-.0062*sin(a)]
      })
      strand('brass',[[.163,1.473,.222,.008],[.183,1.474,.214,.006],
        [.208,1.48,.15,.005],[.223,1.49,.074,.005],[.222,1.476,.023,.005]],8)
    }
    stem('brass',8,[[-.026,1.476,.246,.006],[-.017,1.484,.248,.006],[0,1.488,.249,.006],
      [.017,1.484,.248,.006],[.026,1.476,.246,.006]])
    loft('hair',36,[[1.303,.142,.156],[1.393,.214,.203],[1.49,.241,.226],[1.59,.247,.246],
      [1.672,.222,.225],[1.731,.161,.178],[1.761,.109,.117],[1.77,.04,.054]],
      ([x,y,z],a,i)=>{
        const ripple=.009*cos(9*a+y*12)+.005*sin(6*a-19*y)
        return [x+ripple*sin(a)-.018*(i/7)**3,y+max(0,cos(a))**1.6*[.317,.263,.191,.117,.05,.013,.003,0][i],
          z-.032+ripple*cos(a)]
      })
    for(const s of [-1,1]){
      for(let i=0;i<5;i++){
        const a=1.66+i*.337,h=1.325+.023*cos(i*3+1)+.008*s
        const lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.04,w]
        stem('hair',10,[lock(a-.11,1.681,.157,.043),lock(a-.23,1.601,.203,.065),
          lock(a-.07,1.523,.211,.061),lock(a+.09,1.469,.21,.056),lock(a,1.411,.19,.056),
          lock(a-.026,h+.039,.192,.039),lock(a+.052,h+.012,.215,.02),lock(a+.16,h,.241,.003)])
      }
      stem('hair',10,[[s*.157,1.631,.105,.047],[s*.187,1.573,.108,.05],
        [s*.201,1.521,.104,.04],[s*.201,1.476,.107,.025],[s*.19,1.429,.112,.008]])
      stem('wave',10,[[s*.14,1.641,.141,.026],[s*.184,1.587,.135,.04],
        [s*.213,1.551,.104,.036],[s*.247,1.537,.085,.019],[s*.277,1.55,.061,.002]])
      const lift=s<0?.021:0
      stem('wave',12,[[.034,1.63,.185,.019],[.035+s*.018,1.666,.181,.039],
        [.031+s*.056,1.69+lift,.164,.05],[.022+s*.098,1.69+lift,.151,.062],
        [.012+s*.131,1.663+lift,.15,.062],[s*.177,1.621+lift,.158,.048],
        [s*.211,1.595+lift,.137,.036],[s*.246,1.59+lift,.116,.021],[s*.265,1.602+lift,.097,.003]])
      stem('wave',9,[[s*.03,1.704,.115,.046],[s*.087,1.724,.1,.045],
        [s*.156,1.694,.098,.049],[s*.208,1.664,.083,.035],[s*.239,1.657,.06,.021],[s*.268,1.678,.025,.003]])
    }
    stem('wave',10,[[.036,1.627,.19,.014],[.006,1.682,.202,.04],[-.044,1.677,.216,.044],
      [-.081,1.638,.214,.028],[-.108,1.6,.192,.012],[-.146,1.591,.171,.002]])
    stem('wave',9,[[.049,1.687,.158,.032],[.061,1.728,.135,.041],[.023,1.747,.137,.034],
      [-.042,1.749,.129,.024],[-.094,1.781,.121,.003]])
    const brass=[[201,155,68],[.021,.009,.001],.91,.7,.28,.1]
    const ink=[57,28,22]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z),up=n[1]
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([221,141,108],[247,185,146],(y-1.26)*7)
          c=mix(c,[245,119,95],.61*bell((x-.129)/.06)*bell((y-1.405)/.039))
          if(z>.09){
            const dx=x-.094,dy=y-1.473,u=dx/.046,v=(dy-.048*dx)/.027
            const r=hypot(u*(1+.07*v),v*(v<0?1.31:1))
            c=mix(c,[165,82,54],.62*clamp((1.55-r)*1.65))
            if(r<1){
              const p=(dx+.004)/.026,q=(dy-.003)/.028,iris=hypot(p,q)
              let eye=mix([255,248,236],[185,133,103],(v-.17)*1.26)
              if(iris<1){
                eye=mix([65,30,16],[195,113,49],.22-.78*q+.063*sin(24*atan2(p,q)))
                eye=mix(eye,ink,(iris-.79)*5)
                eye=mix(eye,[29,16,15],(.64-hypot(p,(q-.046)*.89))*12)
                if(hypot(Math.sign(X)*(dx+.005)+.011,dy-.014)<.007||
                  hypot(Math.sign(X)*(dx+.005)-.012,dy+.006)<.0038)
                  return [[255,255,252],[.6,.58,.53],1,0,.19,0]
              }
              return [eye,undefined,1,0,.24,0]
            }
            if(v>-.08&&r<1.08+.21*v)c=ink
            const lip=y-1.339-3.9*x*x-.012*X
            if(x<.067&&abs(lip)<.0037-.018*x||hypot(x-.064,lip)<.0045)c=[112,44,33]
            else if(x<.047)c=mix(c,[234,123,96],.61*bell((lip+.007)/.006))
            const crease=(v<0?1.48:1.55)-r
            const fold=y-1.581+.83*x*x+.002*cos(75*x)
            const line=bell(crease/.091)*bell(dx/.05)+bell((dy+.016+.38*(dx-.053))/.0025)*bell((dx-.06)/.017)
              +bell((x-.068+.78*(y-1.368))/.004)*bell((y-1.372)/.027)
              +.6*(bell(fold/.0024)+bell((fold-.016)/.0021))*bell(x/.083)
            c=mix(c,[148,70,48],.61*line)
            ao-=.19*bell(x/.036)*bell((y-1.375)/.014)
          }
          ao-=.33*clamp((y-1.57)*9)+.21*clamp((x-.134)*12)
          return [c,undefined,ao,0,.64,.1]
        }
        case 'nose':{
          const nostril=bell((x-.022)/.008)*bell((y-1.387)/.005)
          c=mix([249,181,140],[238,124,95],.84*bell((y-1.395)/.025))
          return [mix(c,[141,62,39],nostril),undefined,1,0,.52,.13]
        }
        case 'ear':return [mix([240,158,118],[166,82,55],bell((z-.089)/.019)*bell((y-1.435)/.034)),undefined,1,0,.63,.12]
        case 'skin':return [mix([248,177,132],[232,135,106],clamp((.73-y)*7)),undefined,1-.38*clamp((y-.75)*24),0,.63,.13]
        case 'brow':case 'hair':case 'wave':case 'beard':case 'whisker':{
          const curl=tag==='wave'?hypot(X-.035,y-1.54)*5-.84*x:
            tag==='beard'?atan2(X,z-.041)+.09*sin(26*y+8*X):
            tag==='whisker'||tag==='brow'?5*y+1.06*x+.042*sin(53*x):a+.15*sin(20*y+3*a)
          const strand=.13*sin(41*curl+.8*w)+.079*sin(92*curl+b)+.04*cos(151*curl+g)
          c=mix([121,132,153],[255,249,238],.72+1.22*strand+.06*up+.12*b)
          return [c,undefined,1.04-.26*max(0,up)-.08*clamp(-n[2]),0,.56,.19]
        }
        case 'scarf':case 'tail':case 'loop':{
          // Measure stitches along the wrap so they keep their width at the shoulders.
          const arc=tag==='loop'?.211*a:.194*atan2(X,z+.007)
          const u=tag==='tail'?X:tag==='loop'?.48*arc-.88*(y-1.08):.32*X+.95*(y-1.18)
          const v=tag==='tail'?y:tag==='loop'?.88*arc+.48*y:.95*arc-.32*y
          const rib=2*PI*u/.034,stitch=2*PI*(v-.72*abs(u-.034*Math.round(u/.034)))/.019
          const knit=.16*cos(rib)+.23*sin(stitch)+.067*cos(2*stitch)+.07*g
          c=mix([63,92,119],[164,193,213],.57+knit-.09*up)
          ao=1-.23*bell((y-1.206)/.049)*bell(x/.128)-(tag==='tail'?.16:0)
          break
        }
        case 'compass':{
          const u=.89*(X-.144)-.456*(z-.173),v=y-1.032,r=hypot(u,v),t=atan2(u,v)-.48
          if(r>.029||r<.002)return brass
          const ray=abs(sin(4*t))
          if(r*(1+1.65*ray)<.023+.005*cos(4*t))c=sin(8*t)>0?ink:[161,73,36]
          else if(r>.026||r>.022&&abs(sin(12*t))<.34)c=[102,62,29]
          else c=[249,221,165]
          return [c,undefined,.96,0,.43,.05]
        }
        case 'rim':{
          const edge=abs(hypot(x-.094,y-1.473)-.069)
          return [brass[0],brass[1],.92-.38*clamp((edge-.003)*350),.7,.28,.1]
        }
        case 'brass':return brass
        case 'coat':case 'sleeve':case 'lapel':case 'flap':case 'cuff':{
          c=mix([34,46,69],[82,104,136],.37+.19*up+.15*w+.083*b+.067*cos(11*a+7*y))
          if(tag==='coat'){
            const hem=y-.305-.012*sin(a)**2-.034*max(0,-cos(a))**80
            const seam=z>0?X-.073+.18*max(0,.73-y):X
            ao=1-.4*bell(seam/.008)-.3*clamp((y-.888)*6)*bell(x/.156)
              -.3*bell((x-.167)/.078)*bell((y-.617-.25*(x-.17))/.034)*clamp(z*10)
            if(abs(hem-.024)<.004||abs(seam-.012)<.003)ao+=.23
            if(hem<.009)ao*=.67
          }else if(tag==='lapel'){
            const edge=x-.024-.44*(y-.87)
            c=mix(c,[103,123,152],.27)
            ao=1-.4*bell(edge/.007)-.29*clamp((y-1.102)*10)
            if(abs(edge-.014)<.0035)ao+=.23
          }else if(tag==='flap'){
            ao=y-.24*(x-.174)<.622?.7:1.14
          }else{
            const d=.91*(y-.798)-.4*(x-.384)
            ao=tag==='cuff'?abs(d-.012)<.005?1.14:.72:1-.39*bell((d-.063)/.018)-.16*bell((y-.94)/.025)
          }
          break
        }
        case 'pants':return [[53,55,70],undefined,.88-.38*clamp((y-.24)*15)]
        case 'sole':return [y>.027?[103,63,42]:[43,30,29],undefined,1,0,.64,.19]
        case 'welt':case 'boot':{
          c=mix([52,29,25],[136,79,49],.41+.21*up+.14*b+.09*sin(83*y))
          ao=1-.31*bell((y-.045)/.011)-.32*bell((y-.185)/.012)
          if(tag==='welt')ao=abs(y-.203)<.004?1.32:.83
          if(abs(z-.141+.24*(x-.126))<.005)ao*=.64
          return [c,undefined,ao,0,.39,.18]
        }
      }
      return [c,undefined,ao,0,.84,.34]
    }
    const mesh=finish('Astronomer Soren',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Reserve one high-density chart for the eyes, brows and lips.
    const layout=mesh.points.map((p,i)=>mesh.partTags[i]==='dial'?V.mul(p,5):p)
    mesh.partTags=mesh.partTags.map(name=>name==='dial'?'body':name)
    const detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const [a,b,c]=face.map(i=>mesh.points[i])
      const n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)))
      if(!face.every(i=>portrait.has(mesh.points[i]))){
        normals.push(n)
        return face
      }
      normals.push([0,0,1])
      return face.map(i=>{
        if(!detail.has(i))detail.set(i,layout.push(V.mul(mesh.points[i],3.2))-1)
        return detail.get(i)
      })
    })
    mesh.uvs=unwrap(layout,charts,normals,{size:2048,margin:.004}).uvs
    mesh.bakeUVs=true
    S.bake()
    for(const name in parts)parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const phase=t*2*PI/3
      for(const side of ['L','R'])pup.pose['arm'+side]={rot:[-.9*sin(phase),0,(side==='L'?1:-1)*sin(phase)]}
      pup.pose.head={rot:[1.6*sin(phase),4*sin(phase),0]}
      pup.pose.cloak={rot:[1.2*sin(phase),0,.45*sin(phase)]}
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
    // The arm coordinate follows the 25 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      cloak:[0,.22]
    }
    function influence(name,[x,y]){
      if(name==='head')return 1
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind.endsWith('arm') ? .91*(py-y)+.42*(abs(x)-abs(px)):py-y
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
  return {id:'astronomer_soren',name:'Astronomer Soren',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
