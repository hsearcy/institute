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
    const bell=t=>exp(-t*t)
    const round=t=>Math.sign(t)*abs(t)**.57
    joint('body',[0,.72,0])
    loft('pants',24,[[.626,.149,.102],[.679,.198,.135],[.817,.174,.123]])
    const chest=[[.762,.19,.139],[.841,.173,.129],[.885,.178,.137],[.947,.193,.146],
      [1.045,.214,.155],[1.111,.223,.151],[1.168,.222,.136],[1.203,.195,.108],[1.237,.104,.086]]
    loft('coat',30,chest,([x,y,z],a)=>[x,y,z+.005*sin(8*a+y*24)*bell((y-.92)/.068)])
    loft('skin',18,[[1.178,.094,.112,0,.016],[1.264,.085,.088],[1.37,.104,.094]])
    // The standing collar dips into a V at the clasp.
    const notch=a=>.101*max(0,1-abs(a)/.56)
    loft('collar',40,[[1.188,.139,.134],[1.207,.132,.129],[1.29,.122,.116],[1.303,.125,.12],
      [1.305,.109,.105],[1.238,.101,.098]],([x,y,z],a,i)=>{
        const cut=notch(atan2(x,z))
        return [x,y-cut*[.32,.37,1,1,1,.45][i],z+.24*cut]
      })
    // Carry the same woven band across both faces of the coat and over the shoulder.
    const strapX=y=>.094-.92*(min(y,1.111)-.847)-.031*clamp((y-1.111)/.057)
    const path=chest.slice(1,7).map(([y,r,d])=>[y,r,d,strapX(y)])
    const shoulder=[[1.204,.265,.133,-.18],[1.222,.265,.099,-.18],[1.233,.26,.052,-.18]]
    const front=path.concat(shoulder)
    sweep('sash',20,[...front,[1.236,.25,0,-.177],...front.slice().reverse().map(([y,r,d,x])=>[y,r,-d,x])],
      ([y,r,d,c],a)=>{
        const t=clamp((y-1.166)/.067),u=sin(a),v=round(cos(a)),x=c+(.069-.019*clamp((y-1.111)/.093))*u
        const h=.01+.011*v
        const depth=d*Math.sqrt(max(.04,1-(x/r)**2))
        const sleeve=.093*bell((x+.218)/.13)*bell((y-1.123)/.139)
        return [x,y+t*(h+.25*(x-c)),Math.sign(d)*(max(abs(depth),sleeve*clamp(abs(d)*9))+(1-t)*h)]
      })
    loft('belt',34,[[.786,.196,.155],[.794,.207,.167],[.859,.197,.164],[.867,.186,.15]])
    for(const s of [-1,1]){
      stem('brass',6,[[-.046,.826+s*.029,.165,.008],[.046,.826+s*.029,.165,.008]])
      stem('brass',6,[[s*.041,.798,.166,.008],[s*.041,.854,.166,.008]])
    }
    stem('brass',6,[[-.041,.826,.167,.005],[.012,.826,.174,.005]])
    // Two flared tails meet at the belt and part at the spine.
    joint('cloak',[0,.829,-.132])
    for(const s of [-1,1]){
      const rows=[[.82,.189,.151],[.772,.211,.159],[.694,.235,.17],[.58,.263,.191],[.493,.286,.205]]
      const arc=Array.from({length:19},(_,i)=>i/18)
      if(s<0)arc.reverse()
      sweep('tail',10,arc,(u,a,i,j)=>{
        const [y,r,d]=rows[j<5?j:9-j],t=(.82-y)/.327
        const theta=s*(.065+.27*t+u*(PI-.065-.38*t))
        const f=1+.045*t*cos(6*theta+.58*t)-(j>=5?.085:0)
        return [r*f*sin(theta),y+t*(.083*cos(theta)+.046*u**8),d*f*cos(theta)-.015*t]
      })
    }
    bind('body')
    stem('brass',8,[[-.063,1.19,.142,.006],[0,1.188,.157,.007],[.063,1.19,.142,.006]])
    for(const s of [-1,1])loft('finial',4,[[1.171,.004,.006],[1.19,.021,.013],[1.209,.004,.006]],
      ([x,y,z])=>[s*.058+x,y,.144+z-s*.36*x])
    stem('brass',8,[[0,1.196,.152,.008],[0,1.196,.171,.009],[0,1.168,.182,.007]])
    const lamp=(tag,rows)=>sweep(tag,6,rows,([y,r],a)=>[r*sin(a+PI/6),y,.182+r*cos(a+PI/6)])
    lamp('brass',[[1.146,.033],[1.153,.035],[1.167,.015],[1.172,.009]])
    lamp('light',[[1.096,.025],[1.149,.029]])
    lamp('brass',[[1.074,.005],[1.089,.027],[1.096,.031],[1.101,.029]])
    for(let i=0;i<6;i++){
      const a=i*PI/3+PI/6
      stem('brass',6,[[.026*sin(a),1.097,.182+.026*cos(a),.0045],[.03*sin(a),1.149,.182+.03*cos(a),.005]])
    }
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.213,1.131,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...rest])=>[s*x,...rest]))
      joint('forearm'+side,[s*.317,.944,0],'arm'+side)
      arm('sleeve',[[.155,1.157,0,.057],[.187,1.145,0,.084],[.22,1.119,0,.09],[.26,1.046,0,.079],
        [.281,1.001,0,.078],[.306,.974,0,.081],[.32,.946,.001,.071],[.335,.923,.004,.076],
        [.363,.877,.011,.065],[.4,.816,.024,.051]],14)
      arm('cuff',[[.37,.863,.015,.063],[.376,.856,.016,.069],[.407,.802,.03,.059],[.411,.797,.031,.048]],14)
      arm('skin',[[.38,.849,.019,.039],[.4,.817,.024,.039],[.414,.79,.033,.04,.046],[.432,.763,.037,.045,.057],
        [.452,.731,.046,.04,.058],[.463,.708,.051,.023,.048]],12)
      arm('skin',[[.426,.766,.065,.019],[.419,.751,.085,.024],[.412,.725,.1,.02],
        [.409,.706,.109,.018],[.411,.696,.11,.012]],8)
      for(let i=0;i<4;i++){
        const z=.011+.026*i,y=.636+.006*abs(i-2)+.005*max(0,1-i),x=.515-.005*i
        arm('skin',[[.444,.743,z+.005,.014],[.465-.002*i,.712,z+.004,.021,.016],
          [x-.017,y+.04,z+.007,.018,.014],[x-.003,y+.018,z+.009,.016,.013],
          [x,y+.007,z+.008,.013],[x-.002,y,z+.008,.007]],8)
      }
      joint('leg'+side,[s*.11,.665,0])
      joint('shin'+side,[s*.127,.393,.008],'leg'+side)
      loft('pants',12,[[.285,.072,.074,.134,0],[.331,.092,.09,.131,0],[.36,.095,.096,.13,.004],
        [.392,.096,.092,.127,.008],[.43,.101,.103,.124,.004],[.548,.113,.111,.115,0],[.69,.103,.106,.095,0]].map(([y,w,d,x,z])=>[y,w,d,s*x,z]),
        ([x,y,z],a)=>[x,y+.007*sin(3*a+31*y)*bell((y-.37)/.078),z])
      const foot=(tag,rows,count=16)=>sweep(tag,count,rows,([y,w,d,h=0],a)=>{
        const u=w*round(sin(a)),v=h+d*round(cos(a))
        return [s*(.135+.225*v)+.974*u,y,.974*v-s*.225*u]
      })
      foot('sole',[[0,.078,.14,.048],[.009,.086,.15,.048],[.032,.086,.15,.048],[.039,.081,.145,.048]])
      foot('boot',[[.031,.081,.145,.048],[.062,.083,.145,.048],[.087,.081,.131,.037],
        [.106,.076,.103,.021],[.14,.068,.079,.004],[.165,.067,.075],[.192,.071,.079],
        [.222,.076,.084],[.272,.084,.091],[.308,.084,.091]])
      foot('top',[[.263,.083,.091],[.272,.092,.103],[.316,.093,.103],[.326,.087,.094]])
      for(const [y,z] of [[.119,.111],[.15,.081],[.185,.078],[.22,.084],[.251,.09]]){
        for(const dir of [-1,1]){
          stem('lace',6,[-1,0,1].map(t=>{
            const u=t*.037,v=z+.005-.017*t*t-.015*dir*t*clamp((.169-y)*22)
            return [s*(.135+.225*v+.974*u),y+.013*dir*t,.974*v-.225*u,.0045]
          }))
        }
      }
    }
    joint('head',[0,1.324,0])
    const portrait=new Set()
    sweep('face',48,[[1.304,.047,.098,0,.068],[1.316,.083,.132,0,.062],[1.338,.122,.155,0,.048],
      [1.363,.14,.171,0,.034],[1.388,.166,.181,0,.03],[1.416,.189,.19,0,.028],
      [1.441,.208,.194,0,.024],[1.462,.213,.195,0,.022],[1.482,.216,.198,0,.019],
      [1.501,.217,.2,0,.018],[1.518,.218,.201,0,.018],[1.537,.219,.202,0,.017],
      [1.556,.22,.203,0,.017],[1.575,.22,.205,0,.016],[1.604,.221,.207,0,.014],
      [1.681,.211,.195,0,.011],[1.739,.18,.16],[1.785,.115,.111]],
      ([y,w,d,,offset=0],a)=>{
        // Concentrate the rings across the eyelids and round the cheek into the temple.
        const u=a-.35*sin(a),x=w*sin(u),z=offset+d*cos(u),dx=abs(x)-.098
        const cheek=bell((abs(x)-.126)/.059)*bell((y-1.451)/.04)
        const socket=hypot(dx/.054,(y-1.518)/.043)
        const lid=.012*bell((socket-1.34)/.35)*clamp((y-1.52)*27)
        const bridge=.014*bell(x/.024)*bell((y-1.466)/.052)
        const lip=.009*bell(x/.059)*bell((y-1.392)/.012)
        const p=[x,y,z+clamp(z*8)*(.012*cheek+lid+bridge+lip+.02*bell(socket/.72)-.012*bell(socket/1.26))]
        if(z>.093)portrait.add(p)
        return p
      })
    loft('nose',16,[[1.426,.012,.009,0,.219],[1.435,.025,.017,0,.228],[1.445,.024,.022,0,.23],
      [1.453,.019,.018,0,.229],[1.478,.015,.013,0,.221],[1.495,.008,.009,0,.212]])
    for(const s of [-1,1])oval('ear',[s*.216,1.471,.06],[.046,.062,.046],16,7,
      ([x,y,z])=>[x+s*(.22*(y-1.47)-.022*bell((z-.072)/.027)*bell((y-1.48)/.037)),y,z-.43*(s*x-.213)])
    loft('hair',36,[[1.363,.139,.159],[1.408,.197,.202],[1.516,.241,.231],[1.628,.249,.241],
      [1.721,.224,.224],[1.794,.166,.176],[1.836,.093,.112],[1.85,.033,.041]],
      ([x,y,z],a,i)=>{
        const ripple=.006*cos(9*a+y*12)+.005*sin(6*a-19*y)
        return [x+ripple*sin(a)-.024*(i/7)**3,y+max(0,cos(a))**1.5*[.351,.315,.228,.146,.075,.024,.006,0][i],
          z-.041+ripple*cos(a)]
      })
    // Shingle two rows of locks over the crown and nape.
    for(const s of [-1,1]){
      for(let i=0;i<6;i++){
        const a=1.59+i*.286,h=1.34+.028*cos(i*3+1)+.008*s
        const lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.041,w]
        stem('hair',8,[lock(a+.09,1.676,.174,.036),lock(a+.08,1.596,.211,.052),
          lock(a,1.527,.217,.058),lock(a-.07,1.46,.206,.049),lock(a-.041,1.417,.197,.036),
          lock(a+.071,h+.026,.201,.019),lock(a+.14,h,.239,.002)])
        stem('hair',8,[lock(a-.53,1.786,.112,.034),lock(a-.32,1.744,.176,.058),
          lock(a-.18,1.673,.212,.064),lock(a,1.611,.234,.052),lock(a+.11,1.55+.021*sin(i*3),.24,.035),
          lock(a+.2,1.499+.026*sin(i*3),.251,.019),lock(a+.29,1.476+.031*sin(i*3),.266,.002)])
      }
      stem('hair',10,[[s*.161,1.702,.086,.061],[s*.206,1.639,.097,.059],
        [s*.218,1.574,.097,.05],[s*.207,1.519,.115,.03],[s*.198,1.459,.116,.002]])
      stem('hair',10,[[s*.18,1.728,.069,.063],[s*.231,1.648,.068,.055],
        [s*.25,1.59,.054,.047],[s*.262,1.536,.045,.032],[s*.28,1.499,.04,.016],
        [s*.277,1.46,.042,.002]])
    }
    const bang=rows=>stem('fringe',12,rows.map(([x,y,z,r])=>[x,y,z,r,.72*r]))
    bang([[.048,1.714,.172,.02],[.027,1.757,.182,.048],[-.032,1.765,.18,.062],
      [-.09,1.723,.184,.062],[-.126,1.666,.175,.047],[-.151,1.617,.163,.028],[-.19,1.58,.142,.002]])
    bang([[.053,1.713,.169,.021],[.033,1.741,.206,.033],[.005,1.717,.221,.028],
      [-.02,1.67,.226,.022],[-.028,1.627,.222,.013],[-.022,1.595,.219,.002]])
    bang([[.036,1.758,.121,.033],[-.04,1.785,.143,.052],[-.113,1.745,.166,.063],
      [-.167,1.675,.157,.055],[-.218,1.622,.129,.04],[-.266,1.591,.099,.024],[-.335,1.598,.08,.002]])
    bang([[.042,1.727,.178,.019],[.008,1.781,.177,.038],[-.051,1.785,.193,.042],
      [-.115,1.744,.201,.035],[-.168,1.704,.181,.019],[-.213,1.706,.136,.002]])
    bang([[.048,1.701,.172,.023],[.071,1.743,.181,.048],[.116,1.739,.179,.052],
      [.15,1.685,.165,.047],[.161,1.627,.158,.029],[.151,1.575,.162,.002]])
    bang([[.046,1.754,.134,.027],[.099,1.78,.137,.043],[.163,1.735,.136,.059],
      [.213,1.668,.117,.047],[.253,1.635,.088,.024],[.312,1.639,.063,.002]])
    bang([[.018,1.781,.091,.035],[.075,1.806,.067,.041],[.137,1.792,.059,.034],
      [.193,1.78,.056,.024],[.265,1.801,.067,.002]])
    bang([[.041,1.794,.031,.025],[-.043,1.819,.048,.03],[-.139,1.826,.058,.021],[-.228,1.793,.082,.002]])

    const ink=[54,28,17],stitch=[177,140,76]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.042),up=n[1]
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([224,139,96],[250,187,144],(y-1.299)*8)
          c=mix(c,[247,123,89],.46*exp(-((x-.132)**2/.0022+(y-1.453)**2/.001)))
          if(z>.091){
            const dx=x-.098,dy=y-1.518,u=dx/.044,v=(dy-.065*dx)/.031
            const r=hypot(u*(1+.09*v),v*(v<0?1.21:1))
            c=mix(c,[149,72,47],.72*clamp((1.51-r)*1.95))
            if(r<1){
              const p=(dx+.004)/.029,q=(dy-.001)/.031,iris=hypot(p,q)
              let eye=mix([255,249,238],[171,120,96],(v-.15)*1.16)
              if(iris<1){
                eye=mix([91,48,14],[244,178,53],.29-.87*q+.064*sin(24*atan2(p,q)))
                eye=mix(eye,ink,(iris-.79)*5)
                eye=mix(eye,[25,13,16],(.59-hypot(p,(q-.046)*.89))*12)
                if(hypot(Math.sign(X)*(dx+.004)+.011,dy-.013)<.007||
                  hypot(Math.sign(X)*(dx+.004)-.013,dy-.005)<.0043)
                  return [[255,255,252],[.63,.61,.54],1,0,.19,0]
              }
              return [eye,undefined,1,0,.2,0]
            }
            if(v>-.08&&r<1.09+.22*v)c=[49,23,17]
            const brow=y-1.578+3.65*(dx+.009)**2-.15*dx
            if(abs(dx)<.058&&abs(brow)<(.0095-.055*dx)*clamp((.058-abs(dx))/.021))c=mix([21,36,25],[70,89,41],.24+.068*sin(dx*480+brow*220+b))
            const lip=y-1.388-1.85*x*x-.01*X
            if(x<.059&&abs(lip)<.0036-.018*x||hypot(x-.056,lip)<.005)c=[105,39,24]
            else if(x<.041&&abs(lip+.011)<.005)c=mix(c,[255,189,140],.26*bell((lip+.011)/.004))
            ao-=.21*exp(-(x*x/.0009+(y-1.426)**2/.00016))
          }
          ao-=.24*clamp((y-1.565)*7)+.26*clamp((x-.12)*13)
          return [c,undefined,ao,0,.61,.12]
        }
        case 'nose':{
          const nostril=bell((x-.014)/.005)*bell((y-1.435)/.003)
          c=mix([245,177,133],[224,123,91],.62*bell((y-1.437)/.01))
          return [mix(c,[138,66,36],nostril),undefined,1,0,.59,.12]
        }
        case 'ear':return [mix([239,159,108],[152,67,42],.94*bell((z-.074)/.022)*bell((y-1.48)/.033)),undefined,1,0,.6,.08]
        case 'hair':case 'fringe':{
          const curve=tag==='fringe'?4.8*hypot(X-.044,y-1.51)-.6*x:a+.12*sin(21*y+3*a)
          const strand=sin(37*curve+.9*w)+.64*sin(84*curve+.5*b)+.36*sin(155*curve+g)
          const glint=bell((y-1.646-.063*cos(a*2)-.008*strand)/.029)
          c=mix([19,34,29],[96,115,65],.3+.24*up+.084*strand+.45*glint+.11*b+.08*w)
          return [c,undefined,1-.33*clamp((1.51-y)*5),0,.6,.16]
        }
        case 'skin':return [[238,166,122],undefined,1-.34*bell((y-.801+.57*(x-.405))/.024)-.32*clamp((y-1.21)*14),0,.64,.12]
        case 'coat':case 'tail':case 'sleeve':case 'cuff':case 'collar':{
          c=mix([39,45,49],[103,109,99],.5+.27*up+.15*w+.085*b+.071*cos(X*59+y*5))
          if(tag==='coat'){
            ao=1-.3*bell((y-.849)/.052)-.34*bell((X-strapX(y))/.078)-.29*clamp((y-1.148)*12)
            if(x<.006&&z>0)ao*=.57
          }
          if(tag==='collar'){
            const edge=1.303-notch(atan2(X,z))-y
            ao=.84
            if(edge<.007)c=[42,38,32]
            else if(edge<.015)c=[158,137,94]
          }
          if(tag==='tail'){
            const angle=abs(atan2(X,z+.014))
            const edge=y-.493-.083*cos(angle)-.046*(angle/PI)**8
            ao=1-.38*clamp((y-.716)*12)-.2*clamp(-n[2]*z*9)
            if(edge<.04)c=[42,67,60]
            if(abs(edge-.029)<.004)c=stitch
          }
          const d=y-.805+.58*(x-.405)
          if(tag==='sleeve')ao=1-.33*bell((d-.057)/.031)
          if(tag==='cuff')c=abs(d-.011)<.005||abs(d-.055)<.004?stitch:[45,70,60]
          break
        }
        case 'sash':{
          const u=(X-strapX(y))*(1+.38*clamp((y-1.111)/.093))
          const v=(y-.86)*1.46-.86*u+.73*max(0,.1-abs(z))*clamp((y-1.154)*13)
          const lattice=min(abs(sin(PI*(v+.55*u)/.09)),abs(sin(PI*(v-.55*u)/.09)))
          c=mix([37,89,69],[84,157,108],.48+.13*w+.09*sin(541*u))
          if(lattice<.18||abs(u)>.057)c=[201,162,85]
          else if(lattice<.38||abs(u)>.051)c=[34,66,52]
          break
        }
        case 'light':return [[255,210,86],[.55,.42,.15],1,0,.28,0]
        case 'finial':case 'brass':
          if(tag==='finial'&&abs(x-.058)+abs(y-1.19)<.009)return [[115,67,25]]
          return [[212,165,72],[.039,.018,.002],1,.56,.33,.12]
        case 'pants':
          c=mix([40,46,38],[91,97,65],.41+.24*up+.11*sin(78*y+6*a)+w*.18)
          ao=1-.45*clamp((y-.47)*7)-.32*bell((y-.323)/.022)
          break
        case 'sole':c=y<.024?[43,29,24]:[107,61,35];break
        case 'lace':return [[179,128,71],undefined,1,0,.64,.2]
        case 'belt':case 'boot':case 'top':{
          const u=.974*(x-.135)-.225*z,v=.974*z+.225*(x-.135)
          c=mix([54,30,24],[135,79,44],.45+.2*up+.1*b+.09*sin(74*y+w))
          if(tag==='boot'){
            ao=1-.44*clamp((y-.235)*23)-.31*bell((y-.038)/.009)
            if(v>.138)ao*=.74
            if(v>.056&&abs(u)<.032&&y>.107)ao*=.59
          }
          if(tag==='top'||tag==='belt'){
            const d=abs(y-(tag==='belt'?.826:.294))
            if(d>.024)ao=.58
            if(abs(d-.019)<.003&&cos(326*X+277*z)>-.21)c=stitch
          }
          return [c,undefined,ao,0,.51,.26]
        }
      }
      return [c,undefined,ao,0,.82,.34]
    }
    const mesh=finish('Warden Kael',options,paint)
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
      for(const s of [-1,1])pup.pose[s>0?'armL':'armR']={rot:[-.9*sin(phase),0,s*1.1*sin(phase)]}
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
  return {id:'warden_kael',name:'Warden Kael',seed:37,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
