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
    oval('skin',[0,1.277,0],[.088,.133,.089],12,4)
    const opening=y=>.077+.18*max(0,.888-y)
    const hem=x=>.492+.29*(x-.15)
    for(const s of [-1,1]){
      sweep('coat',12,[[.5,.28,.203],[.523,.279,.206],[.82,.202,.16],[.894,.192,.15],
        [.93,.206,.166],[1.088,.207,.16],[1.19,.186,.131]],([y,r,d],a,i)=>{
          const u=.5+.5*s*round(sin(a)),x=opening(y)+(r-opening(y))*u
          return [s*x,y+(i<2?hem(x)-.5:0),d*(.8-.8*u**2)+.038*round(cos(a))-(i===2||i===3?.025:0)]
        })
      const bag=(tag,rows)=>sweep(tag,14,rows,([y,w,d,h],a)=>{
        const u=w*round(sin(a)),v=h+d*round(cos(a))
        return [s*(.215-.24*(y-.763)+.57*v)+.82*u,y+.15*s*u,.115+.82*v-.57*s*u]
      })
      bag('pouch',[[.676,.038,.028,0],[.692,.058,.044,0],[.745,.061,.047,0],[.819,.055,.035,0],[.845,.039,.028,0]])
      bag('flap',[[.759,.023,.014,.049],[.782,.052,.019,.039],[.836,.057,.023,.02],[.851,.047,.02,0]])
      oval('brass',[s*.257,.778,.169],[.012,.013,.012],6,3)
    }
    for(const s of [-1,1])loft('rope',20,[[.838,.204,.164],[.854,.227,.181],[.873,.225,.178],[.88,.211,.164]],
      ([x,y,z],a)=>[x,y+s*(.02-.009*sin(a)),z])
    oval('knot',[.108,.858,.166],[.041,.044,.038],10,4)
    for(const s of [-1,1]){
      const x=.123+s*.034,y=.598+s*.021
      stem('cord',6,[[.108+.005*s,.86,.17,.019],[.12+.022*s,.784,.185,.017],[x,y+.057,.19,.014],
        [x,y+.045,.19,.021],[x+.004,y,.194,.023]])
    }
    const mantleHem=(x,z)=>1.065+.135*exp(-((x/.172)**2))*clamp(z*10)+.033*clamp(-z*8)
    loft('mantle',36,[[1.064,.326,.185],[1.081,.341,.204],[1.168,.286,.174],
      [1.228,.236,.153],[1.288,.132,.119]],([x,y,z],a,i)=>{
        const t=[1,.95,.58,.23,0][i],r=1+.028*sin(8*a)*t
        return [x*r,y+t*(mantleHem(abs(x),z)-1.065),z*r-.012]
      })
    loft('hood',18,[[1.069,.04,.053,0,-.181],[1.135,.157,.107,0,-.164],
      [1.217,.217,.141,0,-.129],[1.274,.202,.153,0,-.086],[1.315,.147,.109,0,-.05]],
      ([x,y,z])=>[x,y+1.68*x*x,z])
    loft('fold',20,[[1.236,.181,.184],[1.265,.234,.223],[1.299,.209,.205],[1.315,.137,.154]],
      ([x,y,z],a)=>[x,y-(z<0?.094:.034)*cos(a)**2+.009*sin(2*a),z-.063-.023*cos(a)**2])
    stem('brass',10,[[-.073,1.189,.178,.009],[0,1.176,.187,.008],[.073,1.189,.178,.009]])
    loft('sunleaf',10,[[1.124,.003,.003,-.006,.16],[1.139,.015,.008,-.004,.176],
      [1.153,.021,.011,0,.185],[1.168,.017,.01,.003,.188],[1.182,.006,.007,.002,.188]],
      ([x,y,z])=>[x,y,z-.31*abs(x)])
    for(const s of [-1,1])oval('pin',[s*.069,1.188,.179],[.023,.024,.019],10,4)
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.213,1.131,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...rest])=>[s*x,...rest]))
      arm('sleeve',[[.181,1.153,0,.071],[.22,1.11,0,.084],[.26,1.036,0,.077],
        [.286,1.004,0,.085],[.309,.951,0,.072]])
      joint('forearm'+side,[s*.317,.944,0],'arm'+side)
      arm('skin',[[.281,1.002,0,.052],[.307,.962,0,.058],[.33,.927,.004,.056],[.358,.882,.01,.052],
        [.4,.817,.024,.039],[.414,.79,.033,.04,.046],[.432,.763,.037,.045,.057],
        [.452,.731,.046,.04,.058],[.463,.708,.051,.023,.048]],12)
      arm('roll',[[.281,.999,0,.075],[.289,.985,0,.092],[.311,.954,0,.086],
        [.324,.934,0,.092],[.333,.921,0,.071]],12)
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
      const leg=(tag,rows,count=12)=>loft(tag,count,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
        ([x,y,z],a)=>[x,y+(tag==='cuff'?.009*s*sin(a)-.006*cos(a):0),z])
      leg('pants',[[.297,.072,.074,.134,0],[.331,.107,.097,.131,0],[.36,.103,.103,.13,.004],
        [.392,.096,.092,.127,.008],[.43,.101,.103,.124,.004],[.548,.113,.111,.115,0],[.69,.103,.106,.095,0]])
      leg('cuff',[[.252,.08,.079,.134,0],[.264,.091,.091,.134,0],[.298,.096,.096,.133,0],[.315,.096,.096,.133,0],[.324,.085,.09,.133,0]])
      // Local foot axes point the toes slightly out. The soles stay level.
      const foot=(tag,rows,count=12)=>sweep(tag,count,rows,([y,w,d,h=0],a)=>{
        const u=w*round(sin(a)),v=h+d*round(cos(a))
        return [s*(.135+.225*v)+.974*u,y,.974*v-s*.225*u]
      })
      foot('sole',[[0,.078,.14,.048],[.012,.086,.15,.048],[.035,.085,.148,.048]])
      foot('foot',[[.027,.081,.142,.05],[.056,.083,.142,.05],[.08,.079,.116,.024],
        [.114,.064,.087,.009],[.165,.054,.057],[.285,.063,.065]])
      // Cross the leather straps over the instep and bury both ends in the sole.
      for(const dir of [-1,1]){
        sweep('strap',7,Array.from({length:8},(_,i)=>PI*(i/7-.5)),(t,a)=>{
          const r=.086+.01*cos(a),u=(r-.02*sin(t)**8)*sin(t),y=.02+(r+.007+.006*dir)*cos(t)
          const v=.116+.49*dir*u+.028*s*sin(a)
          return [s*(.135+.225*v+.974*u),y,.974*v-.225*u]
        })
      }
      foot('anklet',[[.137,.055,.063],[.151,.061,.069],[.178,.057,.062]],10)
    }
    joint('cloak',[0,1.16,-.129])
    const capeWidth=t=>.22+.37*t-.132*t*t
    const capeHem=u=>.371+.035*sin(.88*u*PI)**2-.067*u**10
    // Two stitched surfaces follow the same folds from the nape to the hem.
    const columns=29
    sweep('cape',columns*2,[1,.981,.912,.74,.51,.29,.13,0],(t,a,i,j)=>{
      const inner=j<columns,u=(inner?j:2*columns-1-j)*2/(columns-1)-1
      const fold=.029*cos(4*PI*u+.44*t)+.01*sin(7*PI*u-t)
      return [u*(capeWidth(t)-.038*clamp((t-.958)*24)),1.198*(1-t)+t*capeHem(abs(u)),
        -.17-.226*t*t+(.099+.2*t*t)*u*u+t*fold-.069*t*abs(u)**12+(inner?.018:-.018)]
    })
    joint('head',[0,1.324,0])
    const portrait=new Set()
    const bell=t=>exp(-t*t)
    sweep('face',48,[[1.304,.047,.098,0,.068],[1.316,.083,.132,0,.062],[1.338,.122,.155,0,.048],
      [1.363,.155,.171,0,.034],[1.388,.18,.181,0,.03],[1.416,.197,.19,0,.028],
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
    oval('nose',[0,1.441,.224],[.034,.021,.026],14,6)
    for(const s of [-1,1])oval('ear',[s*.216,1.471,.06],[.048,.063,.052],12,5,
      ([x,y,z])=>[x+s*(.22*(y-1.47)-.022*bell((z-.072)/.027)*bell((y-1.48)/.037)),y,z])
    // Raise the hairline at the forehead and leave the nape long under the wreath.
    loft('hair',32,[[1.33,.17,.178],[1.405,.245,.23],[1.516,.272,.253],[1.628,.269,.257],
      [1.721,.242,.233],[1.794,.18,.182],[1.84,.109,.124],[1.85,.04,.055]],
      ([x,y,z],a,i)=>{
        const ripple=.009*cos(9*a+y*12)+.005*sin(6*a-19*y)
        return [x+ripple*sin(a)-.024*(i/7)**3,y+max(0,cos(a))**1.5*[.375,.312,.23,.159,.077,.027,.006,0][i],
          z-.042+ripple*cos(a)]
      })
    const leaves=[]
    for(const s of [-1,1]){
      for(let i=0;i<5;i++){
        const a=1.65+i*.337,h=1.341+.032*cos(i*3+1)+.009*s-.066*(i===4)
        const lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.048,w]
        stem('hair',9,[lock(a+.08,1.714,.184,.047),lock(a+.06,1.625,.218,.071),
          lock(a,1.541,.232,.074),lock(a-.126,1.477,.221,.069),lock(a-.087,1.427,.21,.063),
          lock(a+.053,h+.049,.207,.046),lock(a+.102,h+.02,i===0?.239:.228,.029),
          lock(a+.048,h,i===0?.271:.246,.009)])
      }
      stem('hair',9,[[s*.156,1.709,.105,.066],[s*.206,1.639,.097,.069],
        [s*.222,1.574,.085,.059],[s*.211,1.531,.106,.04],[s*.194,1.478,.119,.012]])
      stem('hair',9,[[s*.174,1.711,.073,.068],[s*.23,1.626,.064,.058],
        [s*.241,1.565,.035,.053],[s*.267,1.532,.001,.042],[s*.276,1.487,-.014,.028],
        [s*.265,1.454,-.016,.011]])
      const l=s<0?.019:0
      stem('fringe',12,[[.042+.005*s,1.701,.173,.014],[.04+s*.014,1.729,.18,.036],
        [.036+s*.038,1.755,.17,.05],[.031+s*.069,1.771+l*.56,.151,.058],
        [.024+s*.098,1.763+l,.15,.062],[.016+s*.128,1.739+l,.164,.066],
        [.008+s*.155,1.69+l,.169,.065],[s*.18,1.632+l,.155,.063],
        [s*.211,1.584+l,.144,.05],[s*.248,1.566+l,.129,.033],
        [s*.282,1.555+l,.106,.019],[s*.308,1.568+l,.091,.007]])
      // Pair cupped leaves on both sides of the vine. Keep the midrib in leaf coordinates.
      const radius=a=>.307+.018*clamp((1.28-a)*2.6)
      const sprig=(a,r,y)=>[s*r*sin(a),y,r*cos(a)-.042]
      const vineHeight=a=>1.636+.061*cos(a)
      stem('twig',6,Array.from({length:16},(_,i)=>{
        const a=.772+i*(PI-.772)/15
        return [...sprig(a,radius(a)-.003,vineHeight(a)),.009]
      }))
      for(let i=0;i<12;i++){
        const a=.839+i*.209,high=i%2===0
        const span=high?.286:.389,rise=high?.084:-.043
        const tilt=high?.74:-.39,base=vineHeight(a)
        const tag=leaves.length
        leaves.push((angle,y)=>{
          const t=(a-angle+tilt*(y-base)/.29)/(span+tilt*rise/.29)
          return [t,y-base-rise*t]
        })
        sweep(tag,8,[[0,.006],[.19,.02],[.41,.028],[.61,.026],[.84,.016],[1,.004]],([t,w],angle)=>{
          const u=s*w*sin(angle),theta=a-span*t+tilt*u/.29
          const r=radius(theta)+.01*sin(t*PI)+w*(.38*cos(angle)-.21*abs(sin(angle)))-t*t*(i===0?.049:i===2?.047:high?.019:.004)
          return sprig(theta,r,base+rise*t+(high?.68:.92)*u)
        })
      }
    }
    stem('fringe',8,[[.037,1.784,.067,.039],[.065,1.824,.046,.031],[.06,1.85,.04,.022],
      [.046,1.867,.037,.013],[.025,1.875,.036,.005]])

    const ink=[60,27,19],stitch=[168,134,72],brass=[[190,133,51],[.031,.014,.002],1,.56,.33,.12]
    function vine(d,u){
      const t=u*12-Math.floor(u*12)-.5
      return abs(d-.019)<.0024||abs(d-.031-.029*t)<.0056*(1-4*t*t)
    }
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.042),up=n[1]
      let c,ao=1
      if(typeof tag==='number'){
        const [t,v]=leaves[tag](abs(a),y)
        const vein=bell(v/.0023)
        const tone=.44+.17*up+.17*sin(PI*t)+.24*vein-.32*clamp(abs(v)*43)+.1*w
        return [mix([29,55,23],[143,168,74],tone),undefined,.85+.15*t,0,.53,.19]
      }
      switch(tag){
        case 'face':{
          c=mix([178,98,66],[207,139,94],(y-1.299)*8)
          c=mix(c,[216,104,74],.46*exp(-((x-.132)**2/.0022+(y-1.453)**2/.001)))
          if(z>.091){
            const dx=x-.098,dy=y-1.518,u=dx/.048,v=(dy-.045*dx)/.037
            const r=hypot(u*(1+.09*v),v*(v<0?1.21:1))
            c=mix(c,[149,72,47],.72*clamp((1.51-r)*1.95))
            if(r<1){
              const p=(dx+.004)/.034,q=(dy-.002)/.038,iris=hypot(p,q)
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
            const brow=y-1.598+4.7*(dx+.009)**2-.05*dx
            if(abs(dx)<.058&&abs(brow)<(.015-.074*dx)*clamp((.058-abs(dx))/.012))c=mix(ink,[112,57,30],.24+.068*sin(dx*480+brow*220+b))
            const lip=y-1.388-3.25*x*x-.01*X
            if(x<.069&&abs(lip)<.0036-.018*x||hypot(x-.065,lip)<.005)c=[105,39,24]
            else if(x<.041&&abs(lip+.011)<.005)c=mix(c,[255,189,140],.26*bell((lip+.011)/.004))
            ao-=.21*exp(-(x*x/.0009+(y-1.426)**2/.00016))
          }
          ao-=.42*clamp((y-1.565)*7)+.26*clamp((x-.12)*13)
          return [c,undefined,ao,0,.61,.12]
        }
        case 'nose':{
          const nostril=bell((x-.017)/.006)*bell((y-1.433)/.004)
          c=mix([206,139,97],[206,110,69],.71*bell((y-1.437)/.013))
          return [mix(c,[138,66,36],nostril),undefined,1,0,.59,.12]
        }
        case 'ear':return [mix([194,120,76],[131,59,38],.94*bell((z-.074)/.022)*bell((y-1.48)/.033)),undefined,1,0,.6,.08]
        case 'hair':case 'fringe':{
          const curve=tag==='fringe'?4.8*hypot(X-.044,y-1.51)-.6*x:a+.12*sin(21*y+3*a)
          const strand=sin(37*curve+.9*w)+.64*sin(84*curve+.5*b)+.36*sin(155*curve+g)
          const glint=bell((y-1.628-.088*cos(a*2)-.005*strand)/.032)
          const shade=bell((y-1.636-.05*cos(a))/.065)*clamp((abs(a)-.55)*5)
          c=mix([54,24,17],[148,79,46],.38+.18*up+.073*strand+.21*glint+.11*b+.08*w)
          return [c,undefined,1-.34*clamp((1.496-y)*5)-.3*shade,0,.57,.16]
        }
        case 'twig':c=[64,68,22];break
        case 'skin':return [[201,126,81],undefined,1-.34*clamp(1-abs(y-.925)*26)-.35*clamp((y-1.21)*14),0,.64,.12]
        case 'coat':case 'cape':case 'mantle':case 'hood':case 'fold':{
          c=mix([18,43,28],[102,128,65],.49+.25*up+.11*w+.062*b+.074*cos(X*59+y*5))
          let d=1,u=0
          if(tag==='cape'){
            const t=(1.198-y)/.817,q=x/capeWidth(t)
            const edge=(1-q)*.68
            d=min(edge,y-capeHem(q))
            u=edge<y-capeHem(q)?y:x*1.35
            ao=1-.39*clamp(n[2]*2)-.36*clamp((y-.94)*6)
          }else if(tag==='mantle'){
            d=y-mantleHem(x,z+.012)
            u=x-.56*z
            ao=1-.41*clamp((y-1.182)*14)
          }else if(tag==='coat'){
            const edge=x-opening(y)
            d=min(edge,y-hem(x))
            u=edge<y-hem(x)?y:x
            ao=1-.36*clamp(1-abs(y-.862)*12)-.29*clamp((y-1.017)*11)
          }else{
            ao=1-.43*clamp((y-1.235)*16)-.29*clamp(1-abs(y-1.162-.96*x*x)*35)
          }
          if(tag==='mantle'&&z>0&&x<.043+.29*(y-1.18)){
            c=x<.023+.23*(y-1.18)?[183,109,68]:[210,184,149]
            ao=.9-.16*clamp((y-1.22)*16)
          }else if(vine(d,u))c=stitch
          else if(d<.009)c=[43,61,28]
          break
        }
        case 'linen':case 'sleeve':case 'roll':{
          c=mix([153,111,77],[223,198,160],.67+.19*up+.16*w+.032*sin(196*X+4*b))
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
          if(r<.011||r>.016||abs(sin(4*atan2(u,v)))*r<.004)return brass
          c=[101,62,27];break
        }
        case 'sunleaf':return abs(X-.25*(y-1.155))<.003?[ink]:brass
        case 'brass':return brass
        case 'rope':case 'cord':case 'knot':{
          const twist=tag==='rope'?atan2(X,z)*31-y*142:y*177-X*97
          c=mix([68,43,25],[144,106,62],.49+.36*sin(twist)+.12*up+.08*sin(twist*3))
          if(tag==='cord'&&abs(y-.644-.54*(x-.127))<.012)return brass
          break
        }
        case 'pouch':case 'flap':{
          const u=.82*(x-.215+.24*(y-.763))-.57*(z-.115)
          const h=y-.15*u
          c=tag==='pouch'?[92,55,32]:[118,78,46]
          if(abs(h-.772-10*u*u)<.0035&&cos(358*u)>-.2||abs(abs(u)-.049)<.003&&sin(301*y)>0)c=stitch
          if(tag==='pouch')ao=1-.44*clamp((h-.732)*22)
          break
        }
        case 'pants':case 'cuff':{
          c=mix([66,38,26],[120,84,56],.43+.23*up+.094*sin(75*y+6*a)+w*.2)
          ao=1-.43*clamp((y-.468)*8)-.33*clamp(1-abs(y-.324)*45)
          if(tag==='cuff')c=mix(c,[154,119,85],.35)
          break
        }
        case 'strap':{
          const u=.974*(x-.135)-.225*z,v=.974*z+.225*(x-.135)
          const edge=abs(abs(v-.116)-.49*abs(u))
          c=edge>.021?[78,39,24]:[122,73,43]
          break
        }
        case 'sole':c=y<.018?[52,29,22]:[112,58,29];break
        case 'anklet':case 'foot':{
          const u=.974*(x-.135)-.225*z,v=.974*z+.225*(x-.135)
          const band=min(abs(v+.074-1.04*y),abs(v-.072+.99*y))
          if(tag==='anklet'||band<.018&&y<.157){
            c=band>.013||tag==='anklet'&&abs(y-.157)>.012?[76,36,20]:[131,70,35]
          }else{
            c=[201,126,81]
            if(v>.151&&abs(sin((u+.016)*96))<.14)c=[150,71,38]
          }
          ao=1-.36*clamp(1-abs(y-.144)*57)-.37*clamp((y-.212)*23)
          break
        }
      }
      const leather=['sole','strap','anklet','foot','pouch','flap'].includes(tag)
      return [c,undefined,ao,0,leather?.51:.84,.27+.06*g]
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
