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
    joint('body',[0,.71,0])
    loft('pants',24,[[.573,.16,.109],[.622,.227,.143],[.72,.25,.168],[.812,.237,.165]])
    loft('shirt',32,[[.753,.22,.147],[.775,.241,.163],[.813,.257,.189],
      [.878,.266,.205,0,.006],[.966,.255,.195,0,.006],[1.09,.244,.17],
      [1.164,.231,.141],[1.202,.195,.126],[1.238,.098,.086]],
      ([x,y,z],a)=>[x,y,z+.006*cos(12*a+8*y)*clamp(1.5-abs(z)*8)])
    loft('skin',20,[[1.08,.012,.014,0,.168],[1.146,.058,.08,0,.089],[1.208,.105,.119,0,.026],
      [1.257,.096,.096],[1.36,.113,.111]])
    loft('sash',31,[[.768,.249,.178],[.774,.259,.189],[.821,.27,.203],[.83,.265,.199]],
      ([x,y,z],a)=>[x,y+.009*cos(2*a)+.004*sin(a),z])
    // Mirror the ring centers only, preserving the winding on both sides.
    const paired=(s,tag,count,rows,warp)=>loft(tag,count,
      rows.map(([y,w,d,x,z])=>[y,w,d,s*x,z]),warp)
    for(const s of [-1,1]){
      // The collar opens into a V and turns down over the apron straps.
      stem('placket',8,[[s*.002,1.066,.18,.01],[s*.047,1.14,.166,.018],
        [s*.082,1.181,.132,.022],[s*.096,1.235,.081,.021]])
      paired(s,'collar',12,[[1.106,.005,.006,.144,.155],[1.162,.043,.018,.123,.144],
        [1.204,.047,.023,.109,.115],[1.25,.026,.024,.096,.052],
        [1.263,.019,.026,.09,.004]],([x,y,z])=>[x,y,z-.35*(abs(x)-.11)*clamp(z*10)])
      stem('strap',12,[[s*.135,1.023,.124,.026,.011],[s*.142,1.08,.13,.032,.014],
        [s*.151,1.166,.11,.035,.018],[s*.157,1.207,.075,.034,.018],
        [s*.155,1.219,.008,.034,.019],[s*.153,1.212,-.066,.034,.019],
        [s*.145,1.163,-.114,.035,.017],[s*.12,1.082,-.151,.035,.016],
        [s*.095,.945,-.191,.035,.016],[s*.079,.815,-.18,.034,.014]])
    }
    joint('cloak',[0,.81,0])
    // A continuous canvas panel wraps the belly and flares free below the sash.
    const samples=29
    const apron=[[.403,.299,.216,1.15],[.421,.306,.22,1.16],[.553,.294,.214,1.18],
      [.69,.278,.206,1.22],[.78,.271,.205,1.31],[.829,.279,.217,1.31],
      [.89,.282,.226,1.03],[.975,.27,.213,.814],[1.055,.257,.194,.794],[1.07,.253,.192,.785]]
    const hem=X=>.403+.34*X*X+.006*sin(16*X)
    const top=x=>1.07+.35*x*x
    sweep('apron',2*apron.length,Array.from({length:samples},(_,i)=>1-2*i/(samples-1)),(u,a,i,j)=>{
      const inner=j>=apron.length
      const [y,r,d,arc]=apron[inner?2*apron.length-1-j:j]
      const x=r*sin(arc*u),loose=clamp((.8-y)*2.6)
      const fold=.012*cos(12*u+y*5)+.006*sin(19*u-y*4)
      return [x,y+loose*(hem(x)-.403)+clamp((y-.98)*12)*(top(x)-1.07),
        d*cos(arc*u)+loose*(fold+.056*u*u)-(inner?.012:0)]
    })
    loft('pocket',24,[[.55,.073,.014],[.568,.126,.021],[.603,.15,.027],
      [.729,.151,.03],[.747,.154,.031],[.752,.147,.029]],
      ([x,y,z])=>[x,y+.5*x*x,.222+z-1.28*x*x])
    oval('knot',[0,.805,-.198],[.054,.046,.035])
    for(const s of [-1,1]){
      stem('sash',10,[[s*.009,.8,-.204,.022],[s*.067,.826,-.209,.024],
        [s*.112,.829,-.205,.029],[s*.124,.807,-.206,.025],[s*.087,.79,-.209,.018],[s*.022,.797,-.201,.018]])
      paired(s,'sash',10,[[.506+s*.036,.026,.009,.118,-.183],[.556+s*.03,.034,.012,.104,-.206],
        [.64,.033,.012,.077,-.211],[.737,.031,.014,.068,-.193],[.803,.02,.012,.017,-.204]],
        ([x,y,z],a)=>[x,y+.015*sin(a),z+.005*sin(3*a)])
    }
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.233,1.12,0])
      const arm=(tag,rows,count=14)=>stem(tag,count,rows.map(([x,...rest])=>[s*x,...rest]))
      arm('sleeve',[[.164,1.158,0,.064],[.21,1.122,0,.097],[.248,1.067,0,.102],
        [.275,1.021,0,.092],[.297,.996,0,.099],[.314,.96,0,.088],[.331,.925,0,.079]],12)
      joint('forearm'+side,[s*.337,.931,0],'arm'+side)
      arm('roll',[[.303,.976,0,.088],[.312,.961,0,.104],[.328,.938,0,.094],
        [.336,.923,.002,.101],[.35,.899,.005,.095],[.358,.883,.007,.072]])
      arm('skin',[[.334,.933,0,.063],[.36,.882,.008,.072],[.384,.838,.014,.065],
        [.414,.786,.03,.046],[.425,.765,.032,.045,.05],[.442,.737,.039,.048,.065],
        [.461,.708,.047,.04,.063],[.474,.688,.052,.024,.052]])
      arm('skin',[[.435,.738,.067,.02],[.427,.726,.09,.027],[.419,.7,.104,.022],
        [.416,.68,.114,.019],[.42,.667,.115,.009]],10)
      for(let i=0;i<4;i++){
        const z=.006+.029*i,y=.615+.006*(i-2)**2,x=.523-.005*i
        arm('skin',[[.454,.718,z+.005,.017],[.475-.002*i,.69,z+.004,.022,.018],
          [x-.017,y+.04,z+.007,.02,.016],[x-.003,y+.018,z+.009,.017,.015],
          [x,y+.007,z+.008,.014],[x-.004,y,z+.008,.007]],9)
      }
      joint('leg'+side,[s*.117,.68,0])
      joint('shin'+side,[s*.138,.371,.008],'leg'+side)
      paired(s,'pants',14,[[.246,.087,.085,.148],[.284,.111,.107,.145],[.32,.104,.098,.142],
        [.338,.113,.112,.14],[.373,.104,.103,.138,.007],[.417,.112,.114,.133],
        [.56,.127,.127,.125],[.698,.122,.124,.115]],
        ([x,y,z],a)=>[x,y+.012*sin(3*a+18*y)*bell((y-.31)/.088),z])
      const boot=(tag,rows)=>sweep(tag,16,rows,([y,w,d,h=0],a)=>{
        const u=w*round(sin(a)),v=h+d*round(cos(a))
        return [s*(.148+.205*v)+.979*u,y,.979*v-s*.205*u]
      })
      boot('sole',[[0,.091,.146,.052],[.012,.097,.156,.052],[.035,.097,.155,.052],[.041,.092,.15,.052]])
      boot('boot',[[.033,.093,.152,.052],[.064,.094,.15,.052],[.083,.09,.142,.046],
        [.108,.08,.115,.029],[.143,.076,.084,.005],[.184,.079,.081],[.248,.087,.089]])
      boot('cuff',[[.208,.084,.085],[.221,.096,.096],[.26,.101,.103],[.275,.095,.097]])
      boot('belt',[[.126,.084,.102,.011],[.136,.085,.1,.01],[.161,.082,.09,.003]])
      oval('rivet',[s*.233,.143,.032],[.011,.012,.011],6,4)
    }
    joint('head',[0,1.285,0])
    const portrait=new Set()
    sweep('face',52,[[1.256,.043,.074,.086],[1.264,.081,.112,.074],[1.281,.119,.146,.056],
      [1.31,.153,.168,.039],[1.332,.176,.178,.031],[1.352,.194,.182,.028],
      [1.377,.208,.188,.026],[1.405,.219,.193,.023],[1.432,.226,.197,.021],
      [1.456,.226,.198,.02],[1.477,.224,.199,.019],[1.498,.223,.201,.018],
      [1.52,.222,.202,.017],[1.542,.223,.203,.016],[1.568,.224,.204,.015],
      [1.607,.223,.204,.013],[1.659,.21,.192,.011],[1.714,.175,.158,0],[1.75,.124,.122,0]],
      ([y,w,d,offset],a)=>{
        const u=a-.34*sin(a),x=w*sin(u),z=offset+d*cos(u)
        const cheek=bell((abs(x)-.128)/.061)*bell((y-1.425)/.048)
        const socket=hypot((abs(x)-.091)/.056,(y-1.498)/.043)
        const bridge=.023*bell(x/.031)*bell((y-1.456)/.056)
        const lip=.009*bell(x/.064)*bell((y-1.314)/.012)
        const jaw=.092*clamp((1.422-y)*6)*clamp((.148-z)*4.2)
        const p=[x,y+jaw,z+clamp(z*8)*(.02*cheek+bridge+lip+.026*bell(socket/.82)-.013*bell(socket/1.25))]
        if(z>.084&&y>1.28)portrait.add(p)
        return p
      })
    oval('nose',[0,1.43,.234],[.055,.039,.049],22,9)
    loft('hair',36,[[1.315,.119,.125],[1.355,.179,.17],[1.402,.21,.191],
      [1.475,.231,.2],[1.539,.239,.208],[1.634,.207,.177]],
      ([x,y,z],a,i)=>[x,y+max(0,cos(a))*[.311,.283,.244,.183,.138,.058][i],z-.049+.005*sin(11*a+y*32)])
    for(const s of [-1,1]){
      const lock=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...rest])=>[s*x,...rest]))
      oval('ear',[s*.221,1.449,.045],[.046,.068,.051],16,7,
        ([x,y,z])=>[x+s*(.23*(y-1.45)-.019*bell((z-.055)/.028)*bell((y-1.456)/.039)),y,z+.43*(.22-s*x)])
      lock('brow',[[.038,1.562,.214,.004],[.054,1.574,.213,.014],[.08,1.584,.205,.016],
        [.105,1.581,.192,.014],[.126,1.57,.179,.012],[.145,1.557,.166,.009],[.157,1.544,.152,.002]])
      lock('moustache',[[-.003,1.394,.231,.021],[.023,1.396,.234,.027],[.053,1.395,.229,.03],
        [.077,1.391,.218,.025],[.099,1.387,.207,.019],[.12,1.385,.199,.013],
        [.137,1.396,.195,.008],[.143,1.411,.194,.002]],14)
      lock('hair',[[.158,1.619,.099,.049],[.203,1.562,.087,.045],[.21,1.519,.084,.037],
        [.202,1.478,.102,.025],[.196,1.433,.117,.005]])
      lock('hair',[[.158,1.627,.132,.03],[.194,1.577,.114,.041],
        [.219,1.541,.087,.028],[.245,1.527,.067,.016],[.266,1.531,.048,.003]])
      for(let i=0;i<5;i++){
        const a=1.76+i*.303,y=1.34+.015*cos(i*3+s)
        const curl=(t,h,r,w)=>[r*sin(a+t),h,r*cos(a+t)-.041,w]
        lock('hair',[curl(.01,1.518,.183,.05),curl(0,1.435,.177,.054),curl(.09,1.389,.173,.047),
          curl(.13,y+.023,.174,.033),curl(.09,y,.192,.019),curl(-.012,y-.003,.21,.003)])
      }
    }
    // Gather the kerchief behind the right ear, with the bound edge high above the brows.
    const brim=a=>1.51+.129*max(0,cos(a))**1.55+.016*sin(a)+.008*cos(3*a)
    loft('scarf',48,[[1.51,.228,.253],[1.523,.249,.267],[1.554,.252,.27],[1.585,.246,.264],
      [1.605,.249,.263],[1.664,.232,.246],[1.718,.201,.215],[1.761,.155,.168],
      [1.792,.089,.096],[1.801,.031,.037]],([x,y,z],a,i)=>{
        const f=[1,1,.96,.91,.86,.69,.46,.25,.08,0][i]
        const ripple=f*(.009*sin(8*a+28*y)+.008*cos(14*a-31*y)*sin(a)**2)
        return [x+ripple*sin(a)-.014*(1-f),y+f*(brim(a)-1.51),z-.032+ripple*cos(a)]
      })
    oval('scarf',[-.229,1.505,-.141],[.055,.053,.053],16,7)
    stem('tail',12,[[-.224,1.505,-.143,.019,.016],[-.285,1.508,-.133,.035,.019],
      [-.327,1.493,-.109,.044,.021],[-.373,1.469,-.098,.032,.014],[-.428,1.467,-.118,.004,.004]])
    loft('tail',14,[[1.305,.004,.004,-.338,-.067],[1.344,.031,.014,-.308,-.071],
      [1.394,.045,.021,-.29,-.089],[1.439,.034,.017,-.267,-.122],[1.505,.02,.018,-.225,-.145]],
      ([x,y,z],a)=>[x,y,z+.006*sin(3*a)])
    const ink=[60,27,19],tan=[238,166,116]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z),up=n[1]
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([204,128,87],tan,(y-1.25)*8)
          c=mix(c,[238,104,73],.62*bell((x-.134)/.066)*bell((y-1.426)/.044))
          if(z>0){
            const dx=x-.091,dy=y-1.498,u=dx/.047,v=(dy-.035*dx)/.035
            const r=hypot(u*(1+.09*v),v*(v<0?1.21:1))
            c=mix(c,[149,72,47],.72*clamp((1.51-r)*1.95))
            if(r<1){
              const p=(dx+.004)/.03,q=(dy-.002)/.033,iris=hypot(p,q)
              let eye=mix([255,249,238],[171,120,96],(v-.15)*1.16)
              if(iris<1){
                eye=mix([57,25,14],[194,111,46],.18-.81*q+.064*sin(24*atan2(p,q)))
                eye=mix(eye,ink,(iris-.79)*5)
                eye=mix(eye,[25,13,16],(.64-hypot(p,(q-.046)*.89))*12)
                if(hypot(Math.sign(X)*(dx+.004)+.011,dy-.015)<.007||
                  hypot(Math.sign(X)*(dx+.004)-.013,dy-.007)<.0038)
                  return [[255,255,252],[.63,.61,.54],1,0,.19,0]
              }
              return [eye,undefined,1,0,.2,0]
            }
            if(v>-.08&&r<1.08+.2*v)c=[49,23,17]
            const crease=y-1.385+2.8*(x-.129)**2
            c=mix(c,[159,72,42],.55*bell((x-.131+3*crease*crease)/.004)*bell(crease/.032))
            const jaw=clamp(z*10)*clamp((1.373-y+1.9*x*x)*23)*clamp((hypot(x,y-1.36)-.055)*35)
            const stubble=sin(562*X+3*w+1.7*b+140*y)*cos(489*y+101*x+4*g)
            c=mix(c,[113,86,67],jaw*(.21+.32*clamp((stubble-.61)*3)))
            const fold=dy+.042-4.4*dx*dx
            const temple=abs(dy+.012)-.38*(dx-.055)
            c=mix(c,[139,65,41],.49*bell(fold/.0024)*bell(dx/.034)+.54*bell(temple/.0027)*bell((dx-.065)/.014))
            c=mix(c,[255,216,161],.62*bell((x-.138)/.009)*bell((y-1.446)/.004))
            c=mix(c,[168,87,49],.42*bell((y-1.605-1.85*x*x)/.0028)*bell(x/.056))
            const lip=y-1.367-1.55*x*x,arc=1-(x/.093)**2
            if(arc>0){
              c=mix(c,[167,66,44],.7*bell((lip+.052*arc)/.008))
              if(lip<.005*arc&&lip>-.048*arc){
                c=[74,26,21]
                if(lip<-.028-1.75*x*x)c=mix([161,54,43],[235,126,94],(-lip-.028)*42)
                if(lip>-.016*arc&&lip<.001*arc&&arc>.26)return [[255,247,223],[.17,.15,.12],1,0,.4,0]
              }
            }
            ao-=.23*bell((y-1.4)/.031)*bell(x/.103)+.14*bell((y-1.297)/.006)*bell(x/.035)
          }
          ao-=.22*clamp((y-1.56)*12)+.19*clamp((x-.15)*14)
          return [c,undefined,ao,0,.61,.12]
        }
        case 'nose':
          c=mix(tan,[220,105,66],.76*bell((y-1.417)/.019))
          c=mix(c,[136,59,35],bell((x-.028)/.009)*bell((y-1.413)/.005))
          return [c,undefined,1,0,.55,.1]
        case 'skin':case 'ear':
          c=mix([213,133,87],tan,clamp((y-.62)*4))
          if(tag==='ear'){
            const rim=hypot((x-.234)/.016,(y-1.46)/.039)
            c=mix([228,141,92],[126,54,32],.52*bell(rim)+.58*bell((rim-.92)/.25)*clamp((y-1.426)*25))
          }
          ao=y>1.08&&tag==='skin'?.81:1-.33*bell((y-.891+.61*(x-.36))/.028)
          return [c,undefined,ao,0,.66,.12]
        case 'hair':case 'brow':case 'moustache':{
          const strand=tag==='hair'?39*a+5*sin(17*y+3*a):342*(x+.86*y+5*(x-.058)**2)
          c=mix([60,28,17],[164,93,51],.36+.21*up+.108*sin(strand+w)+.067*cos(2*strand+b)+.09*b)
          if(tag==='hair')ao=1-.22*clamp((y-1.48)*12)
          return [c,undefined,ao,0,.56,.22]
        }
        case 'scarf':case 'tail':{
          const edge=y-brim(atan2(X,z+.032))
          const crease=tag==='tail'?sin(175*(X+y*.44+z)):cos(106*edge+23*X+2*sin(14*X))
          c=mix([153,133,104],[245,237,215],.69+.025*up+.18*crease+.08*b)
          if(tag==='scarf')ao=1-.29*bell((edge-.008)/.005)-.21*bell((edge-.075)/.012)
          break
        }
        case 'shirt':case 'collar':case 'placket':case 'sleeve':case 'roll':{
          c=mix([152,123,91],[241,230,203],.65+.1*up+.13*b+.13*sin(10*a+16*y))
          if(tag==='shirt'){
            ao=1-.26*bell((y-.817)/.053)-.2*bell((x-.15)/.053)
            if(z>0&&y>1.066+1.45*x)c=[209,134,91]
          }
          const v=y-.93-.6*(x-.335)
          if(tag==='sleeve')ao=1-.26*bell((v-.062)/.023)
          if(tag==='roll')ao=1-.23*bell((v-.008)/.01)-.17*bell((v+.057)/.007)
          if(tag==='placket')ao=.86
          break
        }
        case 'strap':case 'sash':case 'knot':case 'apron':case 'pocket':{
          c=mix([107,51,29],[198,116,71],.54+.18*up+.095*b+.075*sin(13*a+5*y))
          if(tag==='strap'||tag==='sash'||tag==='knot'){
            c=mix(c,[79,39,24],.62)
            if(tag==='strap'&&z>0&&abs(abs(x-.155)-.022)<.004&&sin(254*y)>-.1)c=[174,98,56]
          }else{
            const pocket=tag==='pocket'
            const t=pocket?.752+.5*x*x-y:top(x)-y
            const edge=pocket?min(.152-x,y-.55-.5*x*x):min(y-hem(X),.18+.12*t-x+.75*max(0,t-.085))
            const d=min(t,edge)
            if(pocket)ao=1-.23*bell((t-.018)/.009)
            else ao=1-.3*bell((y-.548-.5*x*x)/.03)*clamp((.17-x)*50)-.17*bell((y-.804)/.032)
            const box=max(abs(x-.141),abs(t-.038))
            const tack=!pocket&&box<.028&&(box>.021||abs(abs(x-.141)-abs(t-.038))<.0036)
            if(tack||abs(d-.018)<.0035&&cos(243*(d===edge&&edge<.018&&x>.125?y:X))>-.25)c=[92,42,26]
            if(d<.007)ao*=.77
          }
          break
        }
        case 'pants':
          c=mix([48,39,26],[115,102,69],.54+.18*up+.16*b+.085*cos(83*y+5*a))
          ao=1-.42*clamp((y-.51)*6)-.33*bell((y-.276)/.022)
          break
        case 'sole':c=y>.024?[120,66,36]:[52,30,23];break
        case 'rivet':return [[184,122,54],undefined,1,.53,.38,.18]
        case 'boot':case 'belt':case 'cuff':{
          c=mix([65,31,19],[155,89,51],.42+.2*up+.12*b+.07*sin(107*y+3*w))
          if(tag==='boot'){
            ao=1-.36*bell((y-.211)/.028)-.34*bell((y-.126)/.014)
            if(z>.102&&abs(y-.098+.32*(z-.13))<.004)c=[69,32,18]
          }else if(tag==='cuff'&&abs(y-.242)>.021||tag==='belt')c=mix(c,[167,97,52],.38)
          return [c,undefined,ao,0,.53,.3]
        }
      }
      return [c,undefined,ao,0,.84,.29]
    }
    const mesh=finish('Camp Cook Bramwell',options,paint)
    if(!options)return mesh
    // Replace the sweep's cap fans with strips to close the curved sides of the apron.
    const columns=apron.length
    const startFace=mesh.faces.findIndex(([i])=>mesh.partTags[i]==='cloak')
    const panel=mesh.faces.slice(startFace,startFace+4*columns*samples)
    for(const top of [false,true]){
      const center=top?panel.at(-1)[0]:panel[0][0]
      const start=center-2*columns,strip=[]
      for(let i=0;i<columns-1;i++){
        const a=start+i,b=center-1-i
        if(i===Math.floor(columns/2)){
          mesh.points[center]=mix(mesh.points[a],mesh.points[b-1],.5)
          strip.push([a,a+1,center],[a+1,b-1,center],[b-1,b,center],[b,a,center])
        }else strip.push([a,a+1,b-1],[a,b-1,b])
      }
      panel.filter(f=>f[0]===center).forEach((f,i)=>f.splice(0,3,...(top?strip[i]:strip[i].reverse())))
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
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      const parent=parts[joint.name].parent
      return {...joint,parent:parent ? puppet.order.indexOf(parent) : null}
    })
    for(const frame of model.animations[0].frames)frame.matrices=anchors.map(i=>frame.matrices[i])
    // Blend along each limb, so a nearby hand cannot influence the apron.
    // The arm coordinate follows the 33 degree slope of the sleeve.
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
      const distance=kind.endsWith('arm') ? .84*(py-y)+.54*(abs(x)-abs(px)):py-y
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
  return {id:'camp_cook',name:'Camp Cook Bramwell',seed:59,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
