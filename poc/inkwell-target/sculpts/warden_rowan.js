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
    const round=t=>Math.sign(t)*abs(t)**.57
    loft('linen',20,[[.602,.221,.154],[.636,.223,.159],[.817,.173,.129],[.882,.174,.131],
      [.914,.19,.142],[1.075,.186,.14],[1.182,.19,.109],[1.236,.093,.084]],
      ([x,y,z],a)=>[x,y+.014*sin(a*3)*clamp((.8-y)*6),z+.004*cos(8*a)])
    oval('skin',[0,1.277,0],[.088,.133,.089],11,4)
    const opening=y=>.077+.18*max(0,.888-y)
    const hem=x=>.492+.29*(x-.15)
    for(const s of [-1,1]){
      sweep('coat',12,[[.5,.28,.203],[.523,.279,.206],[.82,.202,.16],[.894,.192,.15],
        [.93,.206,.166],[1.088,.207,.16],[1.19,.186,.131]],([y,r,d],a,i)=>{
          const u=.5+.5*s*round(sin(a)),x=opening(y)+(r-opening(y))*u
          return [s*x,y+(i<2?hem(x)-.5:0),d*(.8-.8*u**2)+.038*round(cos(a))-(i===2||i===3?.025:0)]
        })
      const bag=(tag,rows)=>sweep(tag,10,rows,([y,w,d,h],a)=>{
        const u=w*round(sin(a)),v=h+d*round(cos(a))
        return [s*(.218-.28*(y-.763)+.57*v)+.82*u,y+.15*s*u,.115+.82*v-.57*s*u]
      })
      bag('pouch',[[.676,.038,.028,0],[.692,.058,.044,0],[.745,.061,.047,0],[.819,.055,.035,0],[.845,.039,.028,0]])
      bag('flap',[[.759,.023,.014,.049],[.782,.052,.019,.039],[.836,.057,.023,.02],[.851,.047,.02,0]])
      oval('brass',[s*.257,.778,.169],[.012,.013,.012],6,3)
    }
    for(const s of [-1,1])loft('rope',20,[[.838,.204,.164],[.854,.227,.181],[.873,.225,.178],[.88,.211,.164]],
      ([x,y,z],a)=>[x,y+s*(.023-.014*sin(a)),z])
    oval('knot',[.108,.858,.166],[.041,.044,.038],8,4)
    for(const s of [-1,1]){
      const x=.127+s*.034,y=.594+s*.021
      stem('cord',6,[[.108+.005*s,.86,.17,.019],[.12+.022*s,.784,.176,.017],[x,y+.057,.19,.014],
        [x,y+.045,.19,.021],[x+.004,y,.194,.023]])
    }
    const mantleHem=(x,z)=>1.065+.135*exp(-((x/.172)**2))*clamp(z*10)+.033*clamp(-z*8)
    loft('mantle',28,[[1.064,.326,.185],[1.081,.341,.204],[1.168,.286,.174],
      [1.228,.236,.153],[1.288,.132,.119]],([x,y,z],a,i)=>{
        const t=[1,.95,.58,.23,0][i],r=1+.018*sin(8*a)*t
        return [x*r,y+t*(mantleHem(abs(x),z)-1.065),z*r-.012]
      })
    loft('hood',18,[[1.074,.052,.066,0,-.195],[1.123,.165,.101,0,-.177],
      [1.217,.217,.141,0,-.129],[1.274,.202,.153,0,-.086],[1.315,.147,.109,0,-.05]],
      ([x,y,z])=>[x,y+1.36*x*x,z])
    loft('fold',20,[[1.208,.193,.196],[1.239,.217,.217],[1.279,.19,.196],[1.298,.125,.142]],
      ([x,y,z],a)=>[x,y-.043*cos(a)**2+.012*sin(2*a),z-.057-.027*cos(a)**2])
    stem('brass',6,[[-.073,1.189,.178,.009],[0,1.176,.187,.008],[.073,1.189,.178,.009]])
    loft('sunleaf',6,[[1.129,.003,.003,0,.164],[1.154,.019,.012,0,.179],[1.179,.011,.009,0,.187]])
    for(const s of [-1,1])oval('pin',[s*.069,1.188,.179],[.029,.031,.02],8,4)
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.213,1.131,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...rest])=>[s*x,...rest]))
      arm('sleeve',[[.181,1.153,0,.071],[.22,1.11,0,.084],[.26,1.036,0,.077],
        [.286,1.004,0,.085],[.309,.951,0,.072]])
      joint('forearm'+side,[s*.317,.944,0],'arm'+side)
      arm('skin',[[.281,1.002,0,.052],[.307,.962,0,.058],[.33,.927,.004,.056],[.358,.882,.01,.052],
        [.405,.805,.024,.036],[.427,.762,.036,.041,.052],[.462,.71,.048,.032,.047]])
      arm('roll',[[.281,.999,0,.075],[.289,.985,0,.092],[.311,.954,0,.086],
        [.324,.934,0,.092],[.333,.921,0,.071]],12)
      arm('skin',[[.425,.764,.063,.024],[.418,.719,.098,.02],[.422,.694,.105,.011]],6)
      for(let i=0;i<4;i++){
        const z=.017+.023*i,y=.636+.007*abs(i-2)+.011*max(0,1-i)
        arm('skin',[[.455,.722,z,.022,.015],[.488,y+.032,z+.005,.016,.013],
          [.49,y+.008,z+.007,.014,.011],[.482,y,z+.009,.008]],5)
      }
      joint('leg'+side,[s*.11,.665,0])
      joint('shin'+side,[s*.127,.393,.008],'leg'+side)
      const leg=(tag,rows,count=12)=>loft(tag,count,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
        ([x,y,z],a)=>[x,y+(tag==='cuff'?.009*s*sin(a)-.006*cos(a):0),z])
      leg('pants',[[.297,.072,.074,.134,0],[.331,.107,.097,.131,0],[.36,.103,.103,.13,.004],
        [.392,.096,.092,.127,.008],[.43,.101,.103,.124,.004],[.548,.113,.111,.115,0],[.69,.103,.106,.095,0]])
      leg('cuff',[[.252,.08,.079,.134,0],[.264,.091,.091,.134,0],[.313,.096,.096,.133,0],[.324,.085,.09,.133,0]],9)
      // Local foot axes point the toes slightly out. The soles stay level.
      const foot=(tag,rows,count=12)=>sweep(tag,count,rows,([y,w,d,h=0],a)=>{
        const u=w*round(sin(a)),v=h+d*round(cos(a))
        return [s*(.135+.225*v)+.974*u,y,.974*v-s*.225*u]
      })
      foot('sole',[[0,.078,.14,.048],[.012,.086,.15,.048],[.035,.085,.148,.048]])
      foot('foot',[[.027,.081,.142,.05],[.056,.083,.142,.05],[.08,.079,.116,.024],
        [.114,.064,.087,.009],[.165,.054,.057],[.285,.063,.065]])
      foot('anklet',[[.137,.055,.063],[.151,.061,.069],[.178,.057,.062]],10)
    }
    joint('cloak',[0,1.16,-.129])
    const capeWidth=t=>.234+.334*t-.127*t*t
    const capeHem=u=>.373+.036*sin(.87*u*PI)**2-.06*u**10
    // Two stitched surfaces follow the same folds from the nape to the hem.
    const columns=19
    sweep('cape',columns*2,[1,.981,.912,.74,.51,.29,.13,0],(t,a,i,j)=>{
      const inner=j<columns,u=(inner?j:2*columns-1-j)*2/(columns-1)-1
      const fold=.037*cos(4*PI*u+.44*t)+.016*sin(7*PI*u-t)
      return [u*(capeWidth(t)-.024*clamp((t-.96)*25)),1.198*(1-t)+t*capeHem(abs(u)),
        -.17-.27*t*t+(.099+.217*t*t)*u*u+t*fold+(inner?.018:-.018)]
    })
    joint('head',[0,1.324,0])
    const portrait=new Set()
    loft('face',28,[[1.31,.053,.077,0,.055],[1.326,.096,.119,0,.047],[1.354,.139,.152,0,.039],
      [1.397,.179,.176,0,.032],[1.44,.201,.189,0,.028],[1.475,.209,.196,0,.021],
      [1.515,.214,.2,0,.019],[1.553,.218,.204,0,.018],[1.604,.22,.204,0,.014],
      [1.681,.208,.187,0,.009],[1.739,.18,.16],[1.785,.115,.111]],
      ([x,y,z])=>{
        const cheek=exp(-((abs(x)-.122)**2/.0026+(y-1.451)**2/.0017))
        const eye=exp(-((abs(x)-.097)**2/.0017+(y-1.516)**2/.0015))
        const p=[x,y,z+clamp(z*8)*(.014*cheek+.008*eye)]
        if(z>.093)portrait.add(p)
        return p
      })
    oval('nose',[0,1.442,.217],[.033,.022,.031],10,4)
    for(const s of [-1,1])oval('ear',[s*.211,1.47,.019],[.045,.062,.044],10,4,
      ([x,y,z])=>[x+s*.22*(y-1.47),y,z])
    // Raise the hairline at the forehead and leave the nape long under the wreath.
    loft('hair',24,[[1.33,.17,.178],[1.405,.245,.23],[1.516,.272,.253],[1.628,.269,.257],
      [1.721,.242,.233],[1.794,.18,.182],[1.84,.109,.124],[1.852,.04,.055]],
      ([x,y,z],a,i)=>{
        const ripple=.011*cos(9*a+y*12)+.006*sin(6*a-19*y)
        return [x+ripple*sin(a)-.024*(i/7)**3,y+max(0,cos(a))**1.5*[.375,.312,.23,.159,.077,.027,.006,0][i],
          z-.042+ripple*cos(a)]
      })
    for(const s of [-1,1]){
      for(let i=0;i<5;i++){
        const a=1.645+i*.339,h=1.315+.036*cos(i*3+1)+.008*s-.026*(i===4)
        const lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.048,w]
        stem('hair',6,[lock(a+.09,1.634,.212,.053),lock(a,1.535,.229,.074),
          lock(a-.1,1.45,.216,.067),lock(a+.08,h+.053,.209,.054),lock(a-.046,h+(i===0?.032:0),i===0?.294:.24,.004)])
      }
      stem('hair',7,[[s*.156,1.709,.105,.066],[s*.218,1.632,.093,.072],
        [s*.221,1.543,.087,.053],[s*.196,1.474,.106,.007]])
      stem('hair',7,[[s*.174,1.711,.073,.068],[s*.23,1.626,.064,.058],
        [s*.223,1.553,.05,.055],[s*.269,1.495,.041,.031],[s*.276,1.44,.058,.003]])
      const l=s<0?.019:0
      stem('fringe',9,[[.047+.004*s,1.702,.189,.016],[.043+s*.039,1.739+l,.187,.051],
        [s*.108,1.737+l,.163,.067],[s*.159,1.684+l,.166,.06],[s*.198,1.619+l,.151,.052],
        [s*.254,1.554+l,.116,.029],[s*.312,1.563+l,.087,.003]])
      const radius=a=>.271+.054*clamp((1.265-a)*2.1)
      const sprig=(a,r,y)=>[s*r*sin(a),y,(r-.006)*cos(a)-.041]
      stem('twig',5,Array.from({length:8},(_,i)=>{
        const a=.736+i*(PI-.745)/7
        return [...sprig(a,radius(a),1.654+.048*cos(a)),.01]
      }))
      // Leaves sweep along the crown, with a raised rib and alternating tilt.
      for(let i=0;i<8;i++){
        const a=.794+i*.326,high=i%2===0
        sweep('leaf',5,[[0,.007],[.34,.033],[.65,.028],[1,.002]],([t,w],angle)=>{
          const u=s*w*sin(angle),v=w*(cos(angle)>.99?.7:.33*cos(angle))
          const theta=a-t*(high?.211:.338)+(high?2.62:-1.54)*u
          const r=radius(a)+.01*sin(t*PI)+v+(i<2?-.009:-.014)*t*t
          return sprig(theta,r,1.654+.048*cos(a)+(high?.084:-.039)*t+.011*sin(PI*t)+(high?.65:.87)*u)
        })
      }
    }
    stem('fringe',6,[[.034,1.777,.067,.041],[.07,1.829,.045,.034],[.054,1.863,.041,.016],[.022,1.879,.037,.002]])

    const ink=[60,27,19],stitch=[179,144,77],brass=[[226,154,58],[.07,.032,.004],1,.56,.33,.12]
    function vine(d,u){
      const t=u*12-Math.floor(u*12)-.5
      return abs(d-.019)<.004||abs(d-.031-.028*t)<.0075*(1-4*t*t)
    }
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.042),up=n[1]
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([203,113,78],[249,179,123],(y-1.299)*8)
          c=mix(c,[247,112,82],.78*exp(-((x-.132)**2/.0022+(y-1.453)**2/.001)))
          if(z>.091){
            const dx=x-.097,dy=y-1.515,u=dx/.051,v=(dy-.055*dx)/.04
            const r=hypot(u*(1+.09*v),v*(v<0?1.21:1))
            c=mix(c,[170,82,53],(1.39-r)*1.34)
            if(r<1){
              const p=(dx+.004)/.034,q=(dy-.002)/.038,iris=hypot(p,q)
              let eye=mix([255,242,216],[154,95,74],(v-.31)*1.28)
              if(iris<1){
                eye=mix([67,26,13],[229,131,44],.24-.88*q+.071*sin(16*atan2(p,q)))
                eye=mix(eye,ink,(iris-.79)*5)
                eye=mix(eye,[25,13,16],(.67-hypot(p,(q-.078)*.86))*12)
                if(hypot(Math.sign(X)*(dx+.004)+.011,dy-.015)<.009||
                  hypot(Math.sign(X)*(dx+.004)-.013,dy+.011)<.0048)
                  return [[255,255,252],[.63,.61,.54],1,0,.19,0]
              }
              return [eye,undefined,1,0,.25,0]
            }
            if(v>-.09&&r<1.103+.155*v)c=[47,19,16]
            const brow=y-1.592+5.1*(dx+.007)**2-.05*dx
            if(abs(dx)<.058&&abs(brow)<(.015-.067*dx)*clamp((.058-abs(dx))/.014))c=ink
            const lip=y-1.39-3.55*x*x-.017*X
            if(x<.067&&abs(lip)<.0049-.018*x||hypot(x-.065,lip)<.005)c=[105,39,24]
            else if(x<.041&&abs(lip+.011)<.004)c=mix(c,[255,205,143],.48)
            ao-=.21*exp(-(x*x/.0009+(y-1.426)**2/.00016))
          }
          ao-=.31*clamp((y-1.59)*11)+.15*clamp((x-.143)*18)
          return [c,undefined,ao,0,.61,.06]
        }
        case 'nose':return [hypot(x-.017,y-1.433)<.004?[152,69,40]:[241,143,91],undefined,1,0,.59,.04]
        case 'ear':return [mix([238,144,92],[170,62,38],1-hypot((x-.22)/.025,(y-1.48)/.045)),undefined,1,0,.6,.08]
        case 'hair':case 'fringe':{
          const curve=tag==='fringe'?4.6*hypot(x-.046,y-1.55)-.42*x:a+.155*sin(15*y+3*a)
          const strand=sin(curve*38+1.7*w)+.43*sin(curve*81+.6*b)
          const glint=exp(-((y-1.599-.098*cos(a*2)-.008*strand)**2/.00098))
          c=mix([53,20,17],[162,81,43],.36+.27*up+.073*strand+.22*glint+.19*b+.14*w)
          return [c,undefined,1-.42*clamp((1.496-y)*5),0,.54,.29]
        }
        case 'twig':c=[64,68,22];break
        case 'leaf':{
          const rim=sin(a)*n[0]+cos(a)*n[2]
          c=mix([40,77,30],[163,191,65],.36+.39*up+.23*rim+.2*w)
          return [c,undefined,1,0,.49,.24]
        }
        case 'skin':return [[237,154,100],undefined,1-.34*clamp(1-abs(y-.925)*26)-.35*clamp((y-1.21)*14),0,.64,.1]
        case 'coat':case 'cape':case 'mantle':case 'hood':case 'fold':{
          c=mix([24,52,31],[119,144,66],.48+.35*up+.16*w+.1*b+.088*cos(X*59+y*5))
          let d=1,u=0
          if(tag==='cape'){
            const t=(1.198-y)/.817,q=x/capeWidth(t)
            const edge=(1-q)*.68
            d=min(edge,y-capeHem(q))
            u=edge<y-capeHem(q)?y:x*1.35
            ao=1-.28*clamp(n[2]*2)-.45*clamp((y-.94)*6)
          }else if(tag==='mantle'){
            d=y-mantleHem(x,z+.012)
            u=x-z
            ao=1-.46*clamp((y-1.192)*14)
          }else if(tag==='coat'){
            const edge=x-opening(y)
            d=min(edge,y-hem(x))
            u=edge<y-hem(x)?y:x
            ao=1-.36*clamp(1-abs(y-.862)*12)-.29*clamp((y-1.017)*11)
          }else{
            ao=1-.43*clamp((y-1.235)*16)-.29*clamp(1-abs(y-1.162-.96*x*x)*35)
          }
          if(tag==='mantle'&&z>0&&x<.043+.29*(y-1.18)){
            c=x<.023+.23*(y-1.18)?[220,138,85]:[235,209,164]
            ao=.9-.16*clamp((y-1.22)*16)
          }else if(vine(d,u))c=stitch
          else if(d<.009)c=[43,61,28]
          break
        }
        case 'linen':case 'sleeve':case 'roll':{
          c=mix([184,140,90],[253,230,176],.68+.23*up+.24*w+.071*sin(196*X+4*b))
          if(tag==='linen'){
            ao=1-.4*clamp(1-abs(y-.862)*10)-.26*clamp((x-opening(y)+.022)*45)
            const neck=y-1.085-2.94*x
            if(neck>0&&z>0)c=[202,113,69]
            if(abs(neck+.014)<.013&&z>0||abs(y-.637)<.004)c=[157,99,54]
          }else{
            const v=.85*(y-.96)-.53*(x-.308)
            ao=1-.37*clamp((y-1.022)*12)-.28*clamp(1-abs(v-.039)*53)
            if(tag==='roll'&&abs(v+.014)<.005)c=[194,151,98]
          }
          break
        }
        case 'pin':{
          const u=x-.069,v=y-1.188,r=hypot(u,v)
          if(r<.011||r>.022||abs(sin(4*atan2(u,v)))*r<.006)return brass
          c=[101,62,27];break
        }
        case 'sunleaf':return abs(X-.25*(y-1.155))<.003?[ink]:brass
        case 'brass':return brass
        case 'rope':case 'cord':case 'knot':{
          const twist=tag==='rope'?atan2(X,z)*31-y*142:y*177-X*97
          c=mix([78,41,21],[172,115,56],.5+.37*sin(twist)+.16*up)
          if(tag==='cord'&&abs(y-.644-.54*(x-.127))<.012)return brass
          break
        }
        case 'pouch':case 'flap':{
          const u=.82*(x-.218+.28*(y-.763))-.57*(z-.115)
          const h=y-.15*u
          c=tag==='pouch'?[117,69,38]:[146,90,49]
          if(abs(h-.773-9*u*u)<.004&&sin(314*u)>0||abs(abs(u)-.049)<.003&&sin(301*y)>0)c=stitch
          if(tag==='pouch')ao=1-.44*clamp((h-.732)*22)
          break
        }
        case 'pants':case 'cuff':{
          c=mix([72,37,26],[137,89,51],.44+.23*up+.15*sin(75*y+6*a)+w*.27)
          ao=1-.43*clamp((y-.468)*8)-.33*clamp(1-abs(y-.324)*45)
          if(tag==='cuff')c=mix(c,[174,125,77],.35)
          break
        }
        case 'sole':c=y<.018?[52,29,22]:[112,58,29];break
        case 'anklet':case 'foot':{
          const u=.974*(x-.135)-.225*z,v=.974*z+.225*(x-.135)
          const band=min(abs(v-.092-.5*u),abs(v-.077+.51*u),abs(v+.074-1.04*y))
          if(tag==='anklet'||band<.018&&y<.157){
            c=band>.013||tag==='anklet'&&abs(y-.157)>.012?[76,36,20]:[131,70,35]
          }else{
            c=[239,155,99]
            if(v>.147&&abs(sin((u+.019)*106))<.19)c=[150,71,38]
          }
          ao=1-.36*clamp(1-abs(y-.144)*57)-.37*clamp((y-.212)*23)
          break
        }
      }
      const leather=['sole','anklet','foot','pouch','flap'].includes(tag)
      return [c,undefined,ao,0,leather?.51:.84,.38+.08*g]
    }
    const mesh=finish('Warden Rowan',options,paint)
    if(!options)return mesh
    // Replace the sweep's cap fans with strips so the lining follows the curved hem.
    const capeFaces=mesh.faces.filter(([i])=>mesh.partTags[i]==='cloak')
    for(const top of [false,true]){
      const center=top?capeFaces.at(-1)[0]:capeFaces[0][0]
      const start=center-2*columns,strip=[]
      for(let i=0;i<columns-1;i++){
        const a=start+i,b=center-1-i
        if(i===Math.floor(columns/2)){
          mesh.points[center]=mix(mesh.points[a],mesh.points[b-1],.5)
          strip.push([a,a+1,center],[a+1,b-1,center],[b-1,b,center],[b,a,center])
        }else strip.push([a,a+1,b-1],[a,b-1,b])
      }
      capeFaces.filter(f=>f[0]===center).forEach((f,i)=>f.splice(0,3,...(top?strip[i]:strip[i].reverse())))
    }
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
        if(!detail.has(i))detail.set(i,layout.push(V.mul(mesh.points[i],3.8))-1)
        return detail.get(i)
      })
    })
    mesh.uvs=unwrap(layout,charts,normals,{size:1024,margin:.009}).uvs
    mesh.bakeUVs=true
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
    // Blend along each limb, so a nearby hand cannot influence the pouches.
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
  return {id:'warden_rowan',name:'Warden Rowan',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
