const meadow=require('./meadow')
module.exports=kit=>{
  const {KIT:K}=kit
  const {sin,cos,abs,hypot,max,min,PI,exp,atan2,sign}=Math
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
    const square=t=>sign(t)*abs(t)**.44
    loft('skin',16,[[1.08,.077,.082],[1.164,.069,.07],[1.247,.088,.087]])
    // Flare the coat over the hips and split both hems.
    const hem=(x,z)=>.531+.055*(x/.247)**2+(z>0?.207*clamp((.124-x)/.07):.146*clamp(1-x/.056))
    loft('coat',40,[[.53,.15,.084],[.53,.248,.177],[.751,.165,.122],[.844,.144,.113],
      [.994,.17,.131],[1.083,.176,.11],[1.113,.061,.059]],([x,y,z],a,i)=>{
      if(i<2){
        // Tuck the inner edge inside the trousers to leave the vents open.
        const u=sin(a),front=cos(a)>0
        const edge=front&&abs(u)<.45?.324*u:.248*u
        const depth=front?.161-.46*edge**2-.042*clamp(1-abs(edge)/.113):.17
        return [edge*(i?1:.82),hem(abs(edge),z)+(i?0:.031),depth*cos(a)*(i?1:.52)]
      }
      return [x,y,z+.003*cos(8*a)*sin(18*y)]
    })
    loft('vest',16,[[.673,.084,.037,0,.117],[.757,.097,.036,0,.1],[.881,.065,.035,0,.089],
      [1.012,.087,.042,0,.097],[1.094,.095,.04,0,.081]],([x,y,z],a,i)=>[x,y+(i?0:.043*clamp(1-abs(x)/.07)),z])
    // Crossed leather belts and recessed buckle.
    loft('belt',20,[[.779,.153,.132],[.784,.166,.152],[.853,.156,.145],[.86,.149,.121]])
    for(const s of [-1,1]){
      loft(s>0?'strap':'understrap',28,[[.727,.188,.155],[.784,.174,.148]],([x,y,z],a)=>
        [x,y-.034*s*sin(2*a),z*(1+.033*s)])
      stem('brass',5,[[-.044,.811+.033*s,.149,.008],[.044,.811+.033*s,.149,.008]])
      stem('brass',5,[[s*.042,.777,.149,.008],[s*.042,.846,.149,.008]])
      oval('brass',[0,.933+.034*s,.13+s*.005],[.011,.012,.009],6,3)
      const bag=([u,v,d])=>[s*(.193+.72*s*u+.694*d-.28*(v-.738)),v+.18*s*u,.07-.694*s*u+.72*d]
      const pouch=(tag,rows)=>sweep(tag,12,rows,([y,w,d,offset=0],a)=>
        bag([w*square(sin(a)),y,offset+d*square(cos(a))]))
      pouch('bag',[[.669,.04,.03],[.677,.049,.038],[.781,.048,.037],[.792,.041,.029]])
      pouch('flap',[[.73,.037,.013,.033],[.746,.05,.021,.033],[.789,.05,.036,.012],[.798,.042,.028]])
      oval('brass',bag([0,.753,.055]),[.011,.011,.009],8,3)
      // Lapels angle out at the notch of the standing collar.
      stem('lapel',8,[[s*.054,.84,.113,.007],[s*.065,.937,.122,.015,.009],
        [s*.103,1.026,.12,.034,.013],[s*.066,1.073,.115,.024,.012],[s*.08,1.134,.073,.013]])
    }
    stem('brass',6,[[-.044,.813,.157,.007],[.007,.813,.157,.007]])
    loft('collar',32,[[1.076,.092,.097],[1.13,.112,.106],[1.212,.163,.157],[1.217,.145,.136],[1.14,.084,.082]],
      ([x,y,z],a,i)=>[x,y-[0,.042,.132,.132,.056][i]*max(0,cos(a))**5,z-.012-.025*max(0,cos(a))**10])
    // The mantle falls lower behind the shoulders. Keep the two clasps level.
    joint('cloak',[0,1.134,-.069])
    const mantleHem=a=>1.025+.089*cos(a)-.023*sin(a)**2-.037*max(0,cos(a))**18
    loft('mantle',40,[[.02,.226,.133],[0,.277,.179],[.018,.281,.181],[.071,.247,.155],[.124,.177,.127],[.155,.091,.093]],
      ([x,y,z],a,i)=>{
        const t=max(0,i-1)/4,ripple=1+.029*cos(8*a+.3)*(1-t)
        return [x*ripple,y+mantleHem(a)*(1-t)+.997*t-.063*t*max(0,cos(a))**10,z*ripple-.024+.025*cos(a)]
      })
    oval('brass',[-.085,1.102,.17],[.021,.021,.016],10,5)
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.17,1.039,0])
      const mirroredStem=(tag,rows,count=12)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      joint('forearm'+side,[s*.277,.904,0],'arm'+side)
      mirroredStem('sleeve',[[.146,1.071,0,.044],[.187,1.024,0,.07],[.231,.96,0,.061],
        [.255,.933,0,.069],[.276,.905,0,.058],[.29,.88,.005,.062],[.32,.83,.011,.052]])
      mirroredStem('turn',[[.278,.893,0,.07],[.285,.882,0,.083],[.315,.832,.01,.075],
        [.335,.806,.015,.082],[.344,.794,.017,.062]])
      mirroredStem('skin',[[.326,.819,.014,.05],[.354,.774,.021,.046],[.382,.73,.029,.034,.036],
        [.401,.697,.038,.038,.054],[.421,.659,.044,.029,.053],[.427,.65,.045,.022,.045]])
      mirroredStem('skin',[[.402,.705,.059,.024],[.39,.686,.078,.024],[.383,.662,.092,.019],
        [.384,.646,.098,.015],[.387,.639,.098,.008]],8)
      for(let j=0;j<4;j++){
        const f=j-1.5,z=.044+.025*f,x=.471-.009*f,y=.578+.006*f*f
        mirroredStem('skin',[[.415-.006*f,.672,z,.019,.014],[.441-.009*f,.63,z+.002,.015,.013],
          [x-.003,y+.016,z+.006,.013,.012],[x,y+.005,z+.009,.011,.01],[x-.001,y,z+.01,.006]],7)
      }
      joint('leg'+side,[s*.094,.675,0])
      joint('shin'+side,[s*.117,.414,.007],'leg'+side)
      const leg=(tag,rows,count=16)=>loft(tag,count,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
        ([x,y,z],a,i)=>{
          const slit=tag==='cuff'&&i<2?.068*clamp(1-2.2*abs(sin(a)))*clamp(z*14):0
          return [x+s*.175*max(z,0),y+slit,z]
        })
      leg('pants',[[.313,.069,.074,.12,0],[.372,.076,.082,.12,0],[.389,.086,.091,.119,.003],
        [.41,.075,.083,.117,.007],[.446,.081,.091,.115,.007],[.595,.101,.108,.096,0],[.712,.097,.109,.088,0]],10)
      leg('sole',[[0,.069,.136,.13,.052],[.01,.075,.144,.13,.052],[.034,.074,.141,.13,.052]])
      leg('boot',[[.025,.07,.137,.13,.052],[.068,.072,.138,.13,.052],[.093,.068,.121,.127,.046],
        [.117,.061,.088,.126,.019],[.157,.054,.066,.125,0],[.193,.063,.068,.123,0],[.305,.076,.082,.12,0]])
      leg('wrap',[[.087,.07,.111,.127,.037],[.102,.074,.113,.127,.034],[.14,.066,.086,.124,.014]],10)
      // Cross the laces over the instep and follow the outward angle of the toes.
      for(const [y,z,rise,run] of [[.106,.147,.015,.017],[.125,.124,.014,.017],[.139,.093,.017,.025]]){
        for(const d of [-1,1]){
          mirroredStem('lace',[[.126+.175*z-.028*d,y,z-.009,.0045],[.126+.175*z,y+rise/2,z-run/2+.003*d,.0045],
            [.126+.175*(z-run)+.028*d,y+rise,z-run-.014,.0045]],5)
        }
      }
      loft('shoeBuckle',6,[[.095,.007,.02],[.113,.01,.028],[.133,.007,.02]],
        ([x,y,z])=>[s*.202+x,y-.49*z,.06+z])
      leg('cuff',[[.252,.093,.095,.122,0],[.265,.103,.104,.122,0],[.344,.09,.094,.12,0],[.36,.077,.081,.12,0]],16)
    }
    joint('head',[0,1.206,0])
    const eyeX=.087,eyeY=1.386
    bind('portrait')
    loft('face',48,[[1.205,.028,.055,0,.1],[1.213,.058,.098,0,.08],[1.229,.088,.122,0,.067],[1.248,.118,.14,0,.058],
      [1.275,.148,.161,0,.042],[1.298,.165,.171,0,.034],[1.319,.175,.177,0,.029],
      [1.34,.181,.181,0,.024],[1.36,.184,.184,0,.021],
      [1.386,.187,.185,0,.018],[1.406,.189,.188,0,.016],[1.427,.19,.19,0,.015],[1.463,.192,.192,0,.012],
      [1.53,.182,.18,0,.009],[1.602,.124,.122]],([x,y,z])=>{
        const cheek=.014*bell((abs(x)-.116)/.058)*bell((y-1.33)/.043)
        const eye=.014*bell((abs(x)-eyeX)/.046)*bell((y-eyeY)/.031)
        const bridge=.015*bell(x/.025)*bell((y-1.34)/.037)
        const lip=.006*bell(x/.047)*bell((y-1.272)/.014)
        return [x,y,z+clamp(z*9)*(cheek+eye+bridge+lip)]
      })
    bind('head')
    oval('nose',[0,1.317,.209],[.02,.015,.018],14,6)
    for(const s of [-1,1]){
      oval('ear',[s*.21,1.348,.056],[.038,.056,.047],12,5)
      stem('brow',8,[[.032*s,1.431,.204,.005],[.042*s,1.434,.202,.011],[.065*s,1.444+s*.004,.194,.012],
        [.092*s,1.455+s*.008,.182,.011],[.108*s,1.456+s*.008,.171,.009],[.124*s,1.45+s*.005,.16,.006],
        [.139*s,1.439,.145,.002]])
    }
    loft('hair',16,[[1.128,.169,.117,0,-.092],[1.235,.242,.192,0,-.058],
      [1.345,.24,.204,0,-.058],[1.475,.222,.212,0,-.039],[1.56,.171,.152,0,-.02]],
      ([x,y,z],a,i)=>[x,y+clamp(.55+.94*cos(a))**2*[.306,.252,.172,.062,0][i],z])
    // Store the transported frame with each lock so the brush strokes follow its bend.
    function lock(controls,count=10) {
      // Interpolate the radii with the curves to keep the tips soft.
      const path=[]
      for(let i=0;i<controls.length-1;i++){
        const a=controls[i-1]||controls[i],b=controls[i],c=controls[i+1],d=controls[i+2]||c
        path.push(b,b.map((v,j)=>(9*(v+c[j])-a[j]-d[j])/16))
      }
      path.push(controls.at(-1))
      let u
      const frames=path.map((p,i)=>{
        const axis=V.norm(V.sub(path[i+1]||p,path[i-1]||p))
        const v=V.norm(V.cross(axis,u||(abs(axis[0])>.9?[0,1,0]:[1,0,0])))
        u=V.cross(v,axis)
        return [u,v]
      })
      sweep({path,frames},count,path,([x,y,z,r],a,i)=>
        V.mad(V.mad([x,y,z],frames[i][0],r*cos(a)),frames[i][1],r*sin(a)))
    }
    // Overlapping waves around the back, with a shorter curl over each ear.
    for(let i=-4;i<=4;i++){
      const a=i*.354, end=1.141-.026*cos(5*a)+.038*abs(sin(a)),s=i<0?-1:1
      const wave=(y,r,d,w)=>[r*sin(a+d*s),y,-r*cos(a+d*s)-.047,w]
      lock([wave(1.492,.169,0,.058),wave(1.401,.209,.089,.067),wave(1.32+.02*cos(i*3),.243,-.052,.066),
        wave(end+.099,.232,-.105,.055),wave(end+.033,.226,.026,.037),wave(end,.26,.248,.004)],9)
    }
    for(const s of [-1,1]){
      lock([[s*.177,1.49,.056,.06],[s*.209,1.423,.079,.051],[s*.246,1.373,.108,.039],
        [s*.288,1.353,.117,.021],[s*.32,1.381,.107,.003]])
      lock([[s*.194,1.444,-.001,.054],[s*.212,1.356,-.026,.059],[s*.252,1.302,-.005,.053],
        [s*.273,1.258,.023,.044],[s*.25,1.218,.048,.032],[s*.266,1.178,.061,.004]])
      lock([[s*.161,1.476,.101,.046],[s*.181,1.397,.134,.038],[s*.171,1.337,.13,.029],
        [s*.217,1.273,.115,.043],[s*.2,1.211,.098,.037],[s*.211,1.172,.085,.025],[s*.259,1.182,.068,.003]])
    }
    lock([[.04,1.543,.176,.034],[-.033,1.532,.19,.054],[-.107,1.49,.178,.045],
      [-.179,1.444,.144,.034],[-.232,1.412,.084,.022],[-.267,1.43,.068,.003]])
    lock([[.021,1.549,.195,.04],[-.027,1.502,.219,.033],[-.083,1.457,.199,.004]])
    lock([[.028,1.556,.192,.035],[.008,1.501,.226,.024],[-.039,1.466,.217,.003]],6)
    lock([[.008,1.553,.186,.05],[.093,1.519,.187,.048],[.165,1.468,.148,.038],
      [.213,1.426,.078,.029],[.256,1.44,.058,.003]])

    // Turn the brim back inside the hat. Two high peaks frame the exposed teal dome.
    oval('felt',[0,1.592,-.014],[.251,.156,.244],24,9)
    function rim(a){
      const u=abs(sin(a)),c=cos(a)
      if(c<0)return [.367*sin(a),1.54+.053*c*c,.327*c-.01]
      // Cluster points on each side of the U-shaped notch.
      const k=min(1,u/.383),r=u-.155*k*(1-u)/.617
      const rise=u<.38?.075+.153*k**2.6:.228*bell((r-.183)/.493)
      return [.367*sign(sin(a))*r,1.536+rise+.005*sin(3*a),.327*c-.01-.05*k*(1-u)]
    }
    sweep('brim',64,[0,.15,.46,.81,1,1,.6,0],(t,a,i)=>{
      const bottom=[.276*sin(a),1.426+.103*max(0,cos(a))**3-.025*max(0,-cos(a)),.297*cos(a)-.019-.02*max(0,-cos(a))]
      const [x,y,z]=mix(bottom,rim(a),t),d=(i>4?-.029:.013*sin(PI*t))
      return [x+d*sin(a),y+(i>4?.011:0),z+d*cos(a)]
    })
    // Overlap the gold cord at the back to avoid a shared vertex at the end caps.
    const edge=Array.from({length:65},(_,i)=>[...rim((i-32)*PI/32+(i===0?-.009:i===64?.009:0)),.012])
    stem('braid',7,edge)
    // A tilted three-point crown on the right of the front panel.
    function crown(x,y,z,size,tilt){
      const place=(u,v,d)=>[x+size*(u+tilt*v),y+size*(v-tilt*u),z+size*(d-.43*u-.065*v)]
      // Sweep across the crown so each prong has a solid bevel, including the side points.
      sweep('brass',8,[-1,-.58,-.46,-.04,.04,.46,.58,1],(u,a)=>{
        const tip=abs(u)<.1?.52:abs(u)>.9?.36:.064
        const t=.5+.5*square(cos(a))
        return place(u*(.339+.148*t),-.36+(tip+.36)*t,.119*square(sin(a)))
      })
      stem('braid',5,[[...place(-.36,-.34,.102),size*.069],[...place(.36,-.34,.102),size*.069]])
      for(const k of [-1,0,1])oval('braid',place(.488*k,k?.36:.52,.025),[size*.079,size*.079,size*.079],6,3)
    }
    crown(.157,1.613,.249,.092,.31)
    crown(.084,1.1,.166,.064,.1)
    const ink=[48,22,17],gold=[198,141,69],linen=[232,202,155]
    const brass=[gold,[.034,.014,.003],.94,.57,.33,.14]
    const teal=[39,77,83],plum=[102,54,84],leather=[102,57,34]
    function paint(tag,[X,y,z],n,w,b,g) {
      const x=abs(X),a=atan2(x,z),h=y+.009*w+.004*b
      let c,ao=1
      if(tag.path){
        let nearest=Infinity,u=0,t=0
        for(let i=1;i<tag.path.length;i++){
          const p=tag.path[i-1],d=V.sub(tag.path[i],p),r=V.sub([X,y,z],p)
          const f=clamp(V.dot(d,r)/V.dot(d,d)),v=V.mad(r,d,-f)
          const dist=V.dot(v,v)
          if(dist>=nearest)continue
          nearest=dist
          const [U,W]=tag.frames[i-1], [P,Q]=tag.frames[i]
          u=atan2(V.dot(mix(W,Q,f),v),V.dot(mix(U,P,f),v))
          t=(i-1+f)/(tag.path.length-1)
        }
        const line=5*u+1.25*t+.36*w
        const glint=bell((t-.39-.021*sin(line))/.098)+.54*bell((t-.72)/.078)
        const light=.39+.14*n[1]+.125*cos(line)+.048*sin(11*u)+.31*glint+.071*b+.015*g
        return [mix([60,21,16],[205,112,58],light),undefined,.84+.17*sin(PI*t),0,.48,.16]
      }
      switch(tag){
        case 'face':{
          const dx=x-eyeX,dy=y-eyeY,u=dx/.049,v=(dy-.112*dx)/.036
          const r=hypot(u,v*(v<0?1.14:1))
          c=mix([224,139,104],[249,180,133],(y-1.209)*6.5)
          if(z>.085){
            c=mix(c,[246,103,81],.5*bell((x-.123)/.05)*bell((y-1.338)/.031))
            c=mix(c,[146,61,41],.7*bell((r-1.11)/.34)*clamp(.42+.59*v))
            const wing=u-.82
            const lash=u>.68&&(
              abs(v-.53-.68*wing-1.1*wing*wing)<.53*(1.31-u)||
              abs(v-.33-.29*wing-.7*wing*wing)<.37*(1.39-u))
            if(lash||r<.986+.24*clamp(v+.2)&&r>.934)c=ink
            else if(r<=.94){
              const q=(dx+.005)/.035,l=(dy-.002)/.037,rim=hypot(q,l)
              c=mix([255,247,220],[171,111,86],.76*v)
              if(rim<1.04){
                c=mix([76,33,12],[245,154,36],.4-.74*l+.087*sin(19*atan2(q,l)))
                c=mix(c,[55,35,21],(rim-.82)*5)
                c=mix(c,[29,17,19],(1-hypot(q/.635,(l-.044)/.69))*12)
                if(hypot(sign(X)*q+.33,l-.4)<.232||hypot(sign(X)*q-.43,l+.36)<.127)
                  return [[255,255,250],[.64,.61,.53],1,0,.19,0]
              }
              return [c,undefined,1,0,.24,0]
            }
            const smile=y-1.274-3.59*x*x-.107*X
            const arc=1-(x/.064)**2
            if(arc>0){
              c=mix(c,[200,77,55],.58*bell((smile+.004)/.014))
              if(abs(smile)<.002+.006*arc)c=abs(smile+.001)<.0027*arc?[255,237,210]:[107,40,29]
            }
            if(hypot(x-.063,smile)<.005)c=[136,49,31]
          }
          ao=1-.42*clamp((y-1.419)*9)-.21*clamp((x-.132)*17)-.15*bell((y-1.308)/.012)*bell(x/.028)
          return [c,undefined,ao,0,.64,.12]
        }
        case 'nose':return [mix([205,106,77],[247,164,123],.5+.76*n[1]),undefined,1,0,.59,.12]
        case 'ear':return [mix([229,143,99],[168,67,47],bell((z-.063)/.023)*bell((y-1.349)/.032)),undefined,1,0,.67,.08]
        case 'brow':return [[81,35,23],undefined,1,0,.66,.15]
        case 'skin':return [[233,152,104],undefined,1-.29*bell((y-.79)/.036)-.38*clamp((y-1.09)*13),0,.64,.12]
        case 'hair':return [[113,46,24],undefined,.88,0,.56,.45]
        case 'brass':return brass
        case 'shoeBuckle':return abs(y-.113+.49*(z-.06))<.01&&abs(z-.06)<.015?[leather]:brass
        case 'braid':return [[195,141,72],[.018,.007,.001],1,.33,.42,.19]
        case 'brim':{
          const t=clamp((y-1.444-.072*cos(a)**3)*6)
          c=mix(plum,teal,clamp((-z-.087+.46*(y-1.53))*20)*clamp(-n[2]*6))
          ao=.74+.26*t+.06*sin(8*a+13*h)+.08*n[1]
          break
        }
        case 'felt':c=mix(teal,plum,(-z-.057)*11);ao=.87+.19*n[1];break
        case 'mantle':{
          const u=atan2(x/.277,(z+.024)/.204),d=y-mantleHem(u)
          c=plum
          if(d<.016&&(z<0||x>.078)||z<0&&d<.078&&abs(abs(x-.142)-.36*(.079-d))<.007)c=gold
          ao=.87+.13*cos(8*u)+.14*clamp(d*16)-.29*clamp((y-1.116)*24)
          break
        }
        case 'collar':c=y+.132*max(0,cos(a))**5>1.2?gold:teal;break
        case 'coat':{
          const d=y-hem(x,z)
          c=teal
          if(d<.017&&(x>.052||z<0)||z>.06&&y<.636&&abs(abs(x-.146)-.39*(.645-y))<.008)c=gold
          if(z>0&&y>.848&&abs(x-.056-.23*(y-.85))<.008)c=gold
          ao=1-.35*bell((y-.792)/.09)-.4*clamp((y-.975)*11)+.086*cos(12*a)
          break
        }
        case 'lapel':{
          const edge=.054+.4*(y-.89)+.02*bell((y-1.025)/.027)-1.05*max(0,y-1.027)
          c=x<edge?teal:gold
          ao=1-.28*bell((x-edge+.006)/.005)
          break
        }
        case 'vest':c=y>1.018+.75*x?linen:plum;ao=1-.26*bell(x/.008)-.29*bell((y-.792)/.08);break
        case 'turn':{
          const d=.83*(y-.884)-.556*(x-.284)
          const notch=.032*clamp(1-36*abs(.83*(x-.284)+.556*(y-.884)))*clamp(20*z)
          c=abs(d+notch)<.008||abs(d+.086)<.005?gold:teal
          break
        }
        case 'sleeve':c=teal;ao=.92+.14*sin(72*h+18*x)-.4*clamp((y-.941)*13);break
        case 'pants':c=mix([40,30,34],[74,64,63],.48+.11*sin(74*h+28*x)+.22*n[1]);ao=1-.44*clamp((y-.483)*6);break
        case 'sole':c=y>.024?[104,56,34]:[51,30,24];break
        case 'boot':c=mix([72,33,20],[139,73,39],.38+.19*sin(52*h)+.35*n[1]+z*1.6)
          ao=1-.46*clamp((y-.198)*17)-.23*bell((y-.127)/.035);break
        case 'cuff':{
          const u=x-.122-.175*max(z,0),v=y-.252-(z>0?.068*clamp(1-21*abs(u)):0)
          c=v<.009||y>.345?[136,75,42]:mix(leather,[151,92,57],.4*bell((x-.14)/.043))
          ao=1-.28*bell((v-.016)/.006)-.14*bell((y-.338)/.005)
          break
        }
        case 'lace':return [[136,83,45],undefined,1,0,.63,.22]
        case 'wrap':{
          const d=y+.32*z
          c=d>.16||d<.124?[80,40,24]:[120,60,30]
          ao=1-.41*bell((d-.15)/.004)-.32*bell((d-.127)/.005)
          break
        }
        case 'bag':c=leather;ao=1-.48*clamp((y-.698)*21);break
        case 'flap':{
          const d=y-.736-.25*(x-.228)
          c=mix([69,32,19],[121,68,37],clamp(d*110))
          ao=1-.34*bell((d-.011)/.004)
          break
        }
        case 'strap':case 'understrap':{
          const d=y+.034*(tag==='strap'?1:-1)*sin(2*atan2(X/.18,z/.15))
          c=leather
          ao=.93-.23*clamp((y-.753)*24)-.3*bell((d-.735)/.005)
          break
        }
        case 'belt':c=y<.793||y>.846?[81,41,25]:leather
          if(z>.083&&hypot(x-.078,y-.817)<.009)c=ink
          break
      }
      const hide=['belt','strap','understrap','flap','bag','wrap','cuff','boot','sole'].includes(tag)
      return [c,undefined,ao,0,hide ? .49 : .84,.52]
    }
    const mesh=finish('Stray Crown Trix',options,paint)
    if(!options)return mesh
    // Reserve more of the atlas for the eye line and catchlights.
    const {unwrap}=require('@shapeshift-labs/ink-studio/cli/glb-uv')
    const layout=mesh.points.map((p,i)=>mesh.partTags[i]==='portrait'?V.mul(p,2.5):p)
    const normals=mesh.faces.map(([a,b,c])=>V.norm(V.cross(V.sub(layout[b],layout[a]),V.sub(layout[c],layout[a]))))
    mesh.uvs=unwrap(layout,mesh.faces,normals,{size:2048,margin:.004}).uvs
    mesh.closed=true
    mesh.bakeUVs=true
    mesh.partTags=mesh.partTags.map(name=>name==='portrait'?'head':name)
    S.bake()
    for(const name in parts)parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const phase=t*2*PI/3
      for(const side of ['L','R']){
        const swing=sin(phase)*(side==='L'?1:-1)
        pup.pose['arm'+side]={rot:[0,0,1.1*swing]}
        pup.pose['forearm'+side]={rot:[-.9*sin(phase),0,.45*swing]}
      }
      pup.pose.head={rot:[1.6*sin(phase),4*sin(phase),-1.5*sin(phase)]}
      pup.pose.cloak={rot:[2*sin(phase),0,1.2*sin(phase)]}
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
    // Blend along each limb, so a nearby hand cannot influence a pouch.
    // The arm coordinate follows the 34 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      head:[-.095,-.061],cloak:[0,.148]
    }
    function influence(name,[x,y]){
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind==='head'?y-py:
        kind.endsWith('arm') ? .83*(py-y)+.56*(abs(x)-abs(px)):py-y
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
  return {id:'stray_trix',name:'Stray Crown Trix',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
