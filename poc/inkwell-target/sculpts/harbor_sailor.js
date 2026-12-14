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
    const box=(tag,rows)=>sweep(tag,12,rows,([y,w,d,x,z],a)=>[x+w*round(sin(a)),y,z+d*round(cos(a))])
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
    oval('knot',[0,1.084,.157],[.029,.034,.026],8,4)
    for(const s of [-1,1]){
      stem('collar',6,[[s*.163,1.068,.109,.002],[s*.117,1.107,.123,.047,.016],
        [s*.106,1.155,.039,.028,.014],[s*.089,1.147,-.045,.023]])
      stem('tail',7,[[s*.012,1.074,.152,.016],[s*.036,1.023,.16,.029,.015],
        [s*.052,.997,.153,.021,.012],[s*.062,.957+s*.009,.141,.002]])
      loft('pocket',10,[[.892,.011,.006],[.91,.038,.011],[.994,.041,.013],[1.003,.04,.009]],
        ([x,y,z])=>[x+s*.146,y,.141+z-.54*s*x-4*x*x])
    }
    // Hang three turns of line from the belt on the left hip.
    joint('cloak',[.198,.702,.054])
    for(let i=-1;i<=1;i++){
      const loop=[]
      for(let j=0;j<=16;j++){
        const a=j*PI/8,drop=1-cos(a),u=(.079+.009*i)*sin(a)
        loop.push([.211+.016*drop-.62*u+.013*i,.692-(.101+.009*i)*drop,.054+.78*u+.012*i,.012])
      }
      stem('rope',6,loop)
    }
    stem('rope',6,[[.202,.68,.059,.012],[.196,.593,.112,.012],[.199,.51,.113,.012],[.208,.439,.11,.011]])
    stem('rope',6,[[.21,.674,.055,.012],[.28,.59,-.02,.012],[.279,.489,-.024,.012],[.293,.423,-.016,.011]])
    stem('keeper',8,[[.183,.736,.046,.022],[.22,.712,.057,.026],[.224,.653,.057,.022],[.196,.649,.047,.015]])

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.193,1.04,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.149,1.071,0,.059],[.187,1.041,0,.086],[.223,.99,0,.079],
        [.259,.927,0,.075],[.284,.888,0,.079],[.302,.849,0,.072]])
      joint('forearm'+side,[s*.301,.856,0],'arm'+side)
      arm('skin',[[.273,.909,0,.052],[.301,.856,0,.055],[.33,.803,.004,.052],
        [.385,.705,.023,.036],[.404,.671,.032,.043,.048],[.428,.624,.039,.029,.044]])
      arm('roll',[[.285,.894,0,.075],[.292,.881,0,.084],[.305,.857,0,.077],
        [.316,.839,0,.085],[.325,.821,0,.075],[.328,.815,0,.055]],12)
      arm('skin',[[.396,.681,.057,.022],[.379,.645,.079,.019],[.379,.614,.088,.014],[.384,.608,.086,.009]],6)
      for(let j=0;j<4;j++){
        const z=.006+.022*j,y=.543+.008*abs(j-2)+.008*max(0,1-j)
        arm('skin',[[.421,.642,z,.022,.014],[.448+.005*j,y+.029,z,.017,.013],[.441+.005*j,y+.007,z,.014,.011],[.434+.005*j,y,z,.008]],6)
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
      loft('cuff',12,[[.207,.081,.084,.13*s],[.217,.096,.098,.13*s],
        [.275,.098,.099,.129*s],[.291,.086,.09,.128*s]],
        ([x,y,z],a)=>[x,y+.008*s*sin(a)-.005*cos(a),z])
      function boot(tag,rows){
        sweep(tag,14,rows,([y,w,d,z=0],a)=>{
          const u=w*(.74*round(sin(a))+.26*sin(a)),v=z+d*(.75*round(cos(a))+.25*cos(a))
          return [s*(.132+.24*v)+.971*u,y,.971*v-s*.24*u]
        })
      }
      boot('sole',[[0,.078,.142,.047],[.009,.087,.151,.047],[.03,.087,.151,.047],[.036,.084,.148,.047]])
      boot('boot',[[.03,.083,.148,.047],[.071,.083,.146,.047],[.099,.079,.134,.037],[.116,.075,.11,.019],
        [.137,.07,.083,.004],[.153,.076,.084],[.17,.068,.073],[.234,.073,.077]])
    }
    joint('head',[0,1.162,0])
    // Keep the eye sockets shallow so the upper lids read beneath the brim.
    const portrait=new Set()
    loft('face',28,[[1.178,.046,.068,0,.053],[1.196,.092,.111,0,.049],[1.228,.135,.146,0,.041],
      [1.265,.164,.169,0,.034],[1.31,.184,.181,0,.027],[1.339,.19,.184,0,.022],
      [1.367,.193,.187,0,.019],[1.401,.195,.189,0,.018],[1.449,.197,.191,0,.016],
      [1.512,.187,.181,0,.012],[1.576,.131,.15]],
      ([x,y,z])=>{
        const cheek=exp(-((abs(x)-.111)**2/.003+(y-1.306)**2/.0013))
        const eye=exp(-((abs(x)-.084)**2/.0013+(y-1.367)**2/.0012))
        const p=[x,y,z+clamp(z*9)*(.012*cheek+.009*eye)]
        if(z>.076)portrait.add(p)
        return p
      })
    oval('nose',[0,1.309,.207],[.03,.023,.026],10,4)
    oval('hair',[0,1.394,-.056],[.213,.213,.182],18,5,
      ([x,y,z])=>{
        const nape=clamp((1.344-y)*10)*clamp(-z*12)
        return [x*(1+.15*nape),y,z+.052*nape]
      })
    for(const s of [-1,1]){
      oval('ear',[s*.192,1.334,.022],[.048,.057,.042],10,4,([x,y,z])=>[x+s*.22*(y-1.348),y,z])
      for(let i=0;i<5;i++){
        const a=1.51+i*.36,tip=1.226+.016*cos(7*a)+.009*s*sin(i)
        const lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.049,w]
        stem('hair',6,[lock(a,1.447,.149,.052),lock(a+.05,1.37,.166,.053),
          lock(a-.02,i?1.306:1.356,.164,.05),lock(a-.095,i?tip+.027:1.345,.156,.035),
          lock(a-.22,i?tip:1.359,i ? .172 : .215,.004)])
      }
      stem('hair',6,[[s*.166,1.469,.014,.052],[s*.19,1.412,.017,.053],
        [s*.218,1.375,.001,.024],[s*.244,1.382,-.014,.003]])
      stem('hair',6,[[s*.159,1.496,.068,.061],[s*.18,1.411,.066,.051],[s*.184,1.353,.079,.021],[s*.175,1.319,.085,.003]])
      stem('hair',6,[[s*.163,1.481,.103,.047],[s*.205,1.422,.074,.043],[s*.222,1.402,.053,.02],[s*.254,1.419,.037,.003]])
    }
    // Bend each fringe lock out from under the brim and turn the tips back up.
    for(const [x,u,y,lift] of [[-.081,-.224,1.511,.033],[.009,-.182,1.489,.014],
      [.065,-.046,1.452,-.034],[.11,.03,1.481,-.014],[.129,.221,1.474,.016]]){
      const lock=(v,h,r)=>[v,h,.208-2.55*v*v,r,r*.66]
      stem('hair',8,[lock(x,1.561,.044),lock(x,1.533,.054),lock(.47*x+.53*u,y-lift+.024,.042),
        lock(.22*x+.78*u,y-lift,.029),lock(u,y,.003)])
    }
    const tilt=([x,y,z],a)=>{
      const t=clamp((y-1.531)/.189)
      return [x+.013*t,y+(.39*z+.024*x+.005*sin(3*a))*(1-t),z-.027-.032*t]
    }
    loft('cap',32,[[1.513,.207,.226],[1.553,.221,.24],[1.613,.203,.222],
      [1.67,.162,.172],[1.705,.101,.116],[1.72,.035,.044]],tilt)
    loft('brim',32,[[1.456,.213,.231],[1.468,.241,.268],[1.485,.243,.268],
      [1.549,.233,.249],[1.567,.221,.234],[1.564,.204,.216]],tilt)

    const brass=[[192,134,67],[.054,.024,.004],1,.58,.32,.15]
    const stitch=[181,113,57],ink=[58,28,24]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.027),up=n[1]
      const dash=t=>sin(t*335)>.04
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([207,109,80],[252,182,131],(y-1.175)*8)
          const blush=exp(-((x-.118)**2/.0016+(y-1.304)**2/.00078))
          c=mix(c,[255,105,87],.54*blush)
          if(z>.093){
            const dx=x-.084,dy=y-1.367,u=dx/.045,v=(dy-.062*dx)/.036
            const r=hypot(u*(1+.13*v),v*(v<0?1.23:1))
            c=mix(c,[182,85,52],(1.39-r)*1.47)
            if(r<1.013){
              const q=(dx+.003)/.03,p=(dy-.001)/.034,iris=hypot(q,p)
              let eye=mix([248,230,199],[164,112,93],(v-.33)*1.1)
              if(iris<1){
                eye=mix([67,28,20],[197,118,46],.19-.71*p+.063*sin(17*atan2(q,p)))
                eye=mix(eye,ink,(iris-.79)*5.8)
                eye=mix(eye,[24,14,19],(.66-hypot(q,(p-.086)*.88))*11)
                if(hypot(Math.sign(X)*(dx+.003)+.011,dy-.015)<.0087||
                   hypot(Math.sign(X)*(dx+.003)-.011,dy+.01)<.0048)
                  return [[255,255,251],[.64,.62,.56],1,0,.19,0]
              }
              return [eye,undefined,1,0,.26,0]
            }
            if(v>-.15&&r<1.087+.202*v)c=[52,23,19]
            const brow=y-1.441+5.6*(dx-.002)**2
            if(abs(dx)<.05&&abs(brow)<.013*clamp((.053-abs(dx))/.017))c=ink
            const smile=y-1.252-3.5*x*x
            if(x<.075&&abs(smile)<.0038-.018*x||hypot(x-.074,smile)<.005)c=[121,48,32]
            else if(x<.042&&abs(smile+.011)<.005)c=mix(c,[255,209,150],.46)
            ao-=.22*exp(-(x*x/.00075+(y-1.292)**2/.00021))
          }
          ao-=.35*clamp((y-1.395)*11)+.12*clamp((x-.14)*18)
          return [c,undefined,ao,0,.63,.05]
        }
        case 'ear':return [mix([249,151,100],[186,67,39],1-hypot((x-.202)/.024,(y-1.34)/.044)),undefined,1,0,.64,.08]
        case 'nose':return [hypot(x-.014,y-1.298)<.004?[158,67,42]:[248,147,97],undefined,1,0,.56,.04]
        case 'skin':return [[235,148,102],undefined,y>1 ? .76 : 1-.28*clamp(1-abs(y-.831)*27),0,.6,.1]
        case 'hair':{
          const strand=sin(44*a-23*y+3*w)
          const glint=exp(-((y-1.395-.024*cos(a*5)-.008*strand)**2/.001))
          c=mix([44,18,16],[151,75,40],.39+.17*up+.14*strand+.24*glint+.25*b)
          return [c,undefined,1-.36*clamp((y-1.404-.25*z)*14),0,.54,.28]
        }
        case 'brim':case 'cap':{
          const h=y-.39*(z+.027)-.024*X-.005*sin(3*a)
          const t=tag==='cap'?clamp((h-1.54)*5.5):0
          const angle=atan2(X-.013*t,(z+.027+.032*t)*.932)
          const rib=28*angle+.25*sin(31*h)+.19*b
          const groove=(.5+.5*cos(rib))**4
          c=mix([113,50,15],[229,153,41],.76+.14*up+.09*sin(rib)+.16*w-.48*groove)
          ao=tag==='cap'?1-.39*clamp((1.596-h)*32):1-.37*clamp((1.495-h)*29)
          return [c,undefined,ao,0,.89,.39]
        }
        case 'shirt':case 'sleeve':case 'roll':{
          const shirt=tag==='shirt'
          const h=shirt?y-.36*x*x+.003*sin(43*y+19*X):.862*(y-.856)-.507*(x-.301)+.856
          const stripe=sin(2*PI*(h-.774)/.052+.12*w)
          c=mix([229,208,171],[50,72,97],(stripe+.05)*5)
          if(tag==='roll'){
            c=mix([178,146,105],[253,232,195],.59+.38*up)
            ao=1-.28*clamp(1-abs(h-.855)*90)
          }else if(shirt){
            ao=1-.34*clamp((.787-y)*32)-.34*clamp((y-1.015)*10)-.28*clamp((x-.043)*22)
          }else ao=1-.26*clamp((.931-h)*29)-.28*clamp((.242-x)*14)
          break
        }
        case 'scarf':case 'knot':case 'tail':{
          const fold=tag==='knot'?X+.26*y:tag==='tail'?x+.41*y:y+.048*cos(2*a)
          c=mix([116,22,28],[198,47,36],.61+.26*up+.17*sin(fold*157))
          ao=tag==='knot'?1:1-.27*clamp(1-hypot(X,y-1.08)*16)-.26*clamp((y-1.101)*19)
          break
        }
        case 'vest':case 'pocket':case 'collar':{
          const seam=[33,55,74],worn=[104,138,158]
          const hem=y-.642-.034*(x/.24)**2-.004
          const edge=x-.076-.092*max(0,.96-y)-.36*max(0,y-1.037)
          c=mix([35,67,99],[91,133,158],.48+.22*up+.24*w+.18*b+.43*(y-.9))
          if(tag==='pocket'){
            const u=abs(x-.146),h=y-.961,flap=h+.006-6*u*u
            if(flap>0)c=mix(c,worn,.26)
            if(abs(flap)<.004||u>.032||h<-.057+.35*u)c=seam
            if(hypot(u,h-.016)<.01)return brass
            ao=1-.38*clamp(1-abs(flap+.007)*64)
          }else if(tag==='collar')c=mix(c,worn,.21+.29*up)
          else{
            let d=abs(hem-.016)
            if(z>0){
              d=min(d,abs(edge-.024))
              if(edge<.012)c=mix(c,worn,.34)
              if(y<1.02&&y>.698&&edge<.036){
                const v=(y-.68)%.081-.041
                if(X<0&&hypot(edge-.014,v)<.011)return brass
                if(X>0&&abs(v)<.004&&abs(edge-.015)<.012)c=seam
              }
              const slit=x-.18+.67*(y-.798)
              if(abs(slit)<.011&&abs(y-.798)<.04)c=abs(slit)>.006?seam:worn
              ao-=.29*clamp((y-1.017)*12)+.26*clamp(1-abs(x-.146)*22)*clamp(1-abs(y-.941)*16)
            }else{
              d=min(d,abs(y-1.017+.21*x*x))
              if(y>1.02)c=mix(c,worn,.14)
              ao-=.36*clamp((y-1.029)*11)
            }
            if(d<.004)c=seam
            else if(d<.009&&dash(y+X+z))c=mix(c,worn,.61)
          }
          break
        }
        case 'rope':{
          const twist=sin(295*y+182*z+112*X+3*n[0]-1.6*n[2])
          c=mix([100,53,25],[198,143,80],.62+.21*up+.31*twist)
          ao=1-.44*clamp((y-.594)*15)-.16*clamp((.212-X)*34)
          break
        }
        case 'pants':case 'cuff':{
          const h=y-.062*(x-.131)+.05*z,side=abs(z)
          c=mix([33,51,73],[98,126,147],.42+.27*up+.24*w+.12*b+.1*sin(71*y+16*x+2*w))
          if(tag==='cuff'){
            c=mix(c,[156,169,176],.43)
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
        case 'sole':c=y>.024?[117,65,40]:[57,34,28];break
        case 'boot':{
          const u=.971*(x-.132)-.24*z,v=.971*z+.24*(x-.132)
          c=mix([80,37,24],[141,77,43],.39+.21*up+1.32*v+.16*sin(88*y+1.5*w))
          const toe=v-.124+4.4*u*u
          if(abs(toe)<.004||abs(y-.144+3*u*u)<.004&&v>.051)c=[77,36,23]
          if(abs(toe-.009)<.003&&dash(x+z))c=stitch
          ao=1-.37*clamp((y-.173)*29)-.26*clamp((.064-y)*35)
          break
        }
        case 'buckle':
          if(x>.032||abs(y-.713)>.022||X<.006&&abs(y-.713)<.0055)return brass
          c=[91,42,23];break
        case 'belt':case 'keeper':
          c=mix([71,31,19],[164,82,37],.54+.28*up+.22*b)
          if(tag==='belt'&&abs(y-.713)>.021)c=[69,34,20]
          break
      }
      const leather=['boot','belt','buckle','keeper','sole'].includes(tag)
      return [c,undefined,ao,0,leather ? .5 : .82,.49]
    }
    const mesh=finish('Harbor Sailor',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Keep the eyes, eyebrows and smile together on a high resolution UV island.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const [a,b,c]=face.map(i=>mesh.points[i])
      if(!face.every(i=>portrait.has(mesh.points[i]))){
        normals.push(V.norm(V.cross(V.sub(b,a),V.sub(c,a))))
        return face
      }
      normals.push([0,0,1])
      return face.map(i=>{
        if(!detail.has(i))detail.set(i,atlasPoints.push(V.mul(mesh.points[i],3.6))-1)
        return detail.get(i)
      })
    })
    mesh.uvs=unwrap(atlasPoints,charts,normals,{size:1024,margin:.007}).uvs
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
