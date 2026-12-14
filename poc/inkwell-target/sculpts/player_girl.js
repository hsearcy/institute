const meadow=require('./meadow')
module.exports=kit=>{
  const {KIT:K}=kit
  const {sin,cos,abs,hypot,max,min,PI,atan2,exp,sign}=Math
  function build(seed,options) {
    const {B,S,sweep,loft,oval,stem,finish,bind,mix,clamp}=meadow(kit,seed)
    const tags=K.deform.tags(S),parts={}
    function joint(name,pivot,parent='body') {
      bind(name)
      parts[name]={pivot,parent:name==='body'?undefined:parent,slices:1}
      S.ball(pivot,.06,[1,2,3],{tag:name,res:.029})
    }
    const bell=t=>exp(-t*t)
    const box=v=>sign(v)*abs(v)**.42
    const vestEdge=y=>.052+.04*clamp((.81-y)*8)
    joint('body',[0,.68,0])
    loft('vest',20,[[.685,.199,.133],[.707,.204,.139],[.816,.153,.116],[.865,.168,.127],
      [.89,.161,.123],[1.01,.19,.138],[1.105,.188,.112],[1.15,.079,.07]],
      ([x,y,z],a)=>[x,y+.026*clamp((.77-y)*14)*max(0,cos(a))**9,z-.012*clamp((vestEdge(y)-abs(x))*120)*clamp(z*9)])
    loft('belt',16,[[.797,.172,.13],[.804,.178,.135],[.852,.17,.132],[.858,.16,.123]])
    oval('skin',[0,1.177,0],[.081,.106,.079],8,4)
    function buckle(cx,y,z,w,h,r,place=p=>p){
      const bar=(x1,y1,x2,y2)=>stem('brass',4,[[...place([cx+x1,y+y1,z]),r],[...place([cx+x2,y+y2,z]),r]])
      for(const s of [-1,1]){
        bar(-w,s*h,w,s*h)
        bar(s*w,-h,s*w,h)
      }
      bar(-w,0,.005,0)
    }
    buckle(0,.827,.14,.039,.031,.007)
    for(const s of [-1,1]){
      stem('loop',6,[[s*.105,.793,.109,.015,.009],[s*.101,.862,.106,.015,.009]])
      oval('brass',[.106,.831+s*.076,.106],[.013,.014,.009],7,3)
    }
    // The strap follows the shoulder and terminates at each side of the bag.
    const strap=(tag,rows)=>sweep(tag,6,rows,([x,y,z],a)=>[x-.017*box(sin(a)),y-.013*box(sin(a)),z+.007*box(cos(a))])
    strap('strap',[[-.127,1.147,.067],[-.087,1.078,.15],[-.053,1.026,.161],
      [.008,.952,.178],[.035,.921,.181],[.063,.892,.135],[.108,.84,.12],[.147,.8,.105],[.2,.75,.105]])
    const bag=([u,y,d])=>[.244+.56*u+.828*d+.12*(y-.68),y-.14*u,.006-.828*u+.56*d]
    const pouch=(tag,rows)=>sweep(tag,12,rows,([y,w,d,offset=0],a)=>bag([w*box(sin(a)),y,offset+d*box(cos(a))]))
    pouch('bag',[[.561,.09,.044],[.578,.118,.064],[.611,.122,.065],[.752,.117,.058],[.782,.107,.048]])
    pouch('flap',[[.664,.091,.021,.053],[.68,.117,.033,.052],[.755,.122,.034,.046],[.791,.115,.068],[.798,.096,.052]])
    for(const s of [-1,1]){
      stem('tab',6,[.617,.64,.732].map(y=>[...bag([s*.061,y,y>.66?.086:.067]),.016,.014]))
      buckle(s*.061,.672,.093,.019,.014,.0048,bag)
      oval('brass',bag([s*.061,.715,.099]),[.007,.007,.007],6,3)
    }
    // Squashed, folded cloth at the throat and two tapered ends.
    loft('scarf',16,[[1.092,.118,.115],[1.112,.15,.149],[1.144,.159,.151],[1.151,.149,.148],
      [1.171,.152,.146],[1.197,.127,.12],[1.206,.087,.086]],
      ([x,y,z],a)=>[x,y-.029*cos(a)+.009*sin(a*2),z])
    oval('knot',[0,1.11,.165],[.034,.042,.03],10,5)
    for(const s of [-1,1])stem('scarf',7,[[.012*s,1.1,.174,.016,.012],[.036*s,1.069,.183,.03,.016],
      [.057*s,1.035,.178,.024,.015],[.081*s,1.002+s*.009,.165,.003,.003]])

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.204,1,0])
      const arm=(tag,rows,count=9)=>stem(tag,count,rows.map(([x,y,z,...r])=>[s*x,y,z,...r]))
      arm('linen',[[.173,1.072,0,.043],[.196,1.03,0,.062],[.241,.942,0,.066],[.253,.917,0,.074],
        [.27,.899,0,.063],[.277,.872,0,.072],[.297,.834,0,.063]])
      joint('forearm'+side,[s*.304,.76,0],'arm'+side)
      arm('roll',[[.269,.893,0,.063],[.273,.884,0,.078],[.291,.84,0,.079],[.301,.823,0,.068],[.302,.815,0,.051]])
      arm('skin',[[.282,.876,0,.049],[.298,.81,0,.052],[.304,.779,0,.052],[.312,.758,.003,.049],
        [.323,.735,.006,.045],[.35,.69,.018,.04],[.376,.651,.029,.031]])
      arm('skin',[[.366,.666,.025,.029,.03],[.39,.622,.037,.035,.046],[.409,.588,.04,.028,.043]],8)
      arm('skin',[[.381,.632,.062,.022],[.375,.601,.08,.019],[.377,.582,.086,.014],[.38,.575,.086,.006]],6)
      for(let j=0;j<4;j++){
        const z=.007+.022*j,y=.526+.005*(j-2)**2
        arm('skin',[[.4,.601,z,.024,.015],[.418,y+.023,z,.018,.012],[.417,y+.006,z,.012,.011],[.412,y,z,.006,.006]],4)
      }
      joint('leg'+side,[s*.108,.63,0])
      const leg=(tag,rows,count=10)=>loft(tag,count,rows.map(([y,w,d,x,z])=>[y,w,d,s*x,z]),
        ([x,y,z],a)=>{
          if(tag==='shorts'){
            // Flatten the inner thigh into a shared centre seam above the inseam.
            const inner=clamp((-s*sin(a)-.38)*1.8)*clamp((y-.539)*12)
            return [x-.004*s*inner,y+.012*s*sin(a),z+.067*inner*sign(z)]
          }
          return [x+s*.09*max(z,0),y+(tag==='cuff'?.008*cos(2*a+.5):0),z]
        })
      leg('shorts',[[.455,.108,.115,.119,0],[.461,.116,.124,.119,0],[.508,.113,.122,.116,0],
        [.517,.104,.112,.116,0],[.614,.106,.116,.101,0],[.704,.092,.105,.089,0]])
      joint('shin'+side,[s*.13,.396,.008],'leg'+side)
      leg('tights',[[.219,.055,.059,.135,0],[.294,.066,.066,.134,-.005],[.352,.06,.062,.132,.003],
        [.38,.061,.065,.131,.006],[.396,.063,.069,.13,.008],[.427,.066,.067,.127,.006],[.491,.076,.077,.12,0]])
      leg('sole',[[0,.079,.129,.136,.045],[.009,.084,.136,.136,.045],[.037,.084,.136,.136,.045],[.043,.078,.131,.136,.045]])
      leg('boot',[[.034,.081,.131,.136,.045],[.066,.081,.132,.136,.045],[.091,.076,.121,.136,.039],
        [.103,.071,.109,.136,.034],[.127,.064,.082,.136,.012],[.169,.058,.067,.136,0],
        [.19,.063,.067,.136,0],[.248,.065,.069,.135,0]])
      leg('cuff',[[.187,.067,.071,.135,0],[.197,.082,.083,.135,0],[.25,.08,.08,.135,0],[.264,.066,.07,.135,0]])
      for(const [y,z,dz] of [[.105,.137,.04],[.136,.09,.021],[.167,.069,-.003],[.196,.081,0]]){
        for(const k of [-1,1])arm('lace',[[.105,y,.86*z,.0045],[.139,y+.014,z-.6*dz+.003,.005],
          [.17,y+.026,.91*(z-dz),.0045]].map(([x,...rest])=>[.138+k*(x-.138)+.09*z,...rest]),4)
      }
    }

    joint('cloak',[0,1.087,-.136])
    const hem=a=>.928+.089*sin(a)**2+.018*max(0,cos(a))**16
    loft('cape',32,[[0,.262,.157],[.06,.276,.169],[.48,.246,.148],[.81,.193,.127],[1,.113,.099]],
      ([x,t,z],a)=>{
        const base=hem(a), pleat=1+.027*cos(8*a)*(1-t)
        return [x*pleat,base+(1.162-base)*t,z*pleat]
      })
    strap('backStrap',[[-.106,1.158,-.082],[-.114,1.12,-.114],[-.101,1.083,-.135],[-.042,1.005,-.16],[.025,.921,-.179],
      [.054,.887,-.141],[.113,.828,-.117],[.195,.775,-.105],[.285,.75,-.086]])
    joint('head',[0,1.162,0])
    const eyeY=1.368,eyeX=.079
    loft('face',34,[[1.198,.043,.068,0,.071],[1.211,.089,.116,0,.05],[1.23,.123,.14,0,.043],
      [1.261,.159,.165,0,.033],[1.299,.181,.178,0,.027],[1.325,.19,.184,0,.022],
      [1.36,.194,.188,0,.017],[1.395,.197,.193,0,.014],[1.431,.2,.194,0,.011],
      [1.478,.2,.191,0,.009],[1.54,.181,.166],[1.602,.105,.104]],
      ([x,y,z])=>{
        const dx=abs(x)-eyeX
        const cheek=.013*bell((dx-.035)/.062)*bell((y-1.304)/.043)
        const socket=.006*bell(dx/.045)*bell((y-eyeY)/.032)
        return [x,y,z+clamp(z*9)*(cheek+socket)]
      })
    oval('nose',[0,1.312,.205],[.025,.018,.021],10,5)
    oval('hair',[0,1.419,-.058],[.218,.218,.175],16,6)
    for(const s of [-1,1]){
      oval('ear',[s*.2,1.334,.021],[.043,.056,.039],8,4)
      stem('hair',8,[[.154*s,1.511,.096,.061],[.171*s,1.435,.107,.044],[.176*s,1.351,.101,.029],
        [.164*s,1.278,.111,.02],[.147*s,1.218,.131,.002]])
      stem('hair',7,[[.155*s,1.482,.093,.044],[.183*s,1.437,.068,.049],
        [.191*s,1.419,.016,.051],[.187*s,1.403,-.047,.045],[.181*s,1.361,-.086,.009]])
      for(let i=0;i<3;i++){
        const a=1.69+.53*i
        stem('hair',6,[[s*.148*sin(a),1.462,.155*cos(a)-.027,.05],[s*.169*sin(a),1.382,.174*cos(a)-.03,.06],
          [s*.18*sin(a-.16),1.3,.178*cos(a-.16)-.044,.052],[s*.157*sin(a-.28*s)-.044,1.249,.165*cos(a-.28*s)-.053,.038],
          [s*.085-.043,1.236,.121*cos(a)-.024,.017]])
      }
    }
    // Broad, overlapping locks curl away from an off-centre part.
    stem('bang',10,[[.048,1.551,.151,.046,.034],[.005,1.508,.186,.057,.035],[-.069,1.483,.185,.052,.039],
      [-.144,1.444,.154,.042,.041],[-.201,1.413,.119,.022,.027],[-.247,1.42,.108,.003,.004]])
    stem('bang',8,[[.062,1.546,.174,.03],[.039,1.504,.201,.032,.021],[.011,1.467,.209,.02,.014],[-.041,1.433,.201,.002,.003]])
    stem('bang',10,[[.042,1.54,.149,.039],[.09,1.494,.179,.044,.035],[.145,1.444,.146,.042,.035],
      [.201,1.407,.115,.023,.027],[.23,1.411,.096,.003,.003]])
    // Interweave three strands in a frame that turns from the nape over the right shoulder.
    const path=[[.033,1.305,-.138],[-.061,1.266,-.18],[-.132,1.236,-.144],[-.168,1.21,-.071],
      [-.172,1.187,.013],[-.161,1.16,.101],[-.149,1.131,.177],[-.14,1.082,.207],[-.14,1.025,.21]]
    for(let k=0;k<3;k++){
      const rows=[]
      for(let j=0;j<=24;j++){
        const t=j/24,i=min(7,Math.floor(j/3)),[x,y,z]=mix(path[i],path[i+1],j/3-i)
        const a=2*PI*(1.8*t+k/3),turn=PI/2*clamp((t-.49)*3)
        const u=.031*sin(a),v=.016*sin(2*a)
        rows.push([x+v*cos(turn)+u*sin(turn),y+u*cos(turn),z+v*sin(turn),.032-.007*t])
      }
      stem('braid',6,rows)
    }
    stem('hair',8,[[-.14,1.038,.21,.019],[-.136,.989,.215,.037],[-.129,.948,.204,.027],[-.146,.912,.192,.003]])
    loft('tie',8,[[1.014,.035,.035,-.14,.21],[1.022,.044,.04,-.14,.21],[1.038,.039,.038,-.14,.21]])
    const brim=(x,z)=>.048*x+.077*z+.039*max(0,z/.225)**2
    const tilt=([x,y,z])=>[x,y+brim(x,z),z+min(0,z)*.08]
    loft('band',24,[[1.467,.221,.23],[1.474,.235,.239],[1.516,.235,.241],[1.525,.218,.23]],tilt)
    loft('cap',28,[[1.499,.214,.23],[1.519,.252,.258],[1.555,.264,.269],[1.608,.244,.253],
      [1.657,.193,.205,-.01,-.012],[1.693,.125,.139,-.015,-.016],[1.705,.047,.056,-.019,-.022]],
      ([x,y,z],a)=>{
        const t=clamp((1.705-y)/.19),fold=.009*t*cos(8*a)
        return [x+fold*sin(a),y+t*brim(x,z),z+fold*cos(a)]
      })
    oval('cap',[-.019,1.705,-.022],[.033,.015,.033],8,4)
    const pin=([u,v,d])=>[.15+.8*u+.6*d,1.549+v,.198-.6*u+.8*d]
    sweep('pin',16,[[-.02,.036],[.002,.047],[.016,.044],[.019,.037],[.016,.033]],([d,r],a)=>pin([r*sin(a),-r*cos(a),d]))
    oval('brass',pin([0,.047,.004]),[.01,.012,.01],6,3)
    const dark=[51,25,24],gold=[207,139,58],cream=[218,193,152],teal=[42,111,108]
    const brass=[gold,[.048,.02,.004],1,.62,.31,.22]
    function face(X,y,z){
      const x=abs(X),dx=x-eyeX,dy=y-eyeY,u=dx/.049,v=(dy-.063*dx)/.036
      const r=hypot(u,v*(1+.075*u*u))
      let c=mix([215,128,91],[245,177,128],(y-1.194)*7)
      if(z>.083){
        const blush=bell((x-.119)/.045)*bell((y-1.31)/.027)
        c=mix(c,[248,100,76],.8*blush)
        c=mix(c,[149,63,45],.44*bell((r-1)/.33)*clamp(.55+.48*v))
        if(r<1){
          const ix=(dx+.004)/.036,iy=(dy-.002)/.04,d=hypot(ix,iy)
          c=mix([255,245,216],[168,111,87],v*.76)
          if(d<1){
            c=mix([60,29,22],[224,151,43],.23-.82*iy+.06*cos(18*atan2(ix,iy)))
            c=mix(c,dark,(d-.79)*6)
            c=mix(c,[29,16,21],(1-hypot(ix/.62,(iy-.08)/.68))*9)
          }
          if(hypot(sign(X)*(dx+.004)+.011,dy-.014)<.0095||hypot(sign(X)*(dx+.004)-.012,dy+.013)<.005)
            return [[255,254,241],[.68,.66,.61],1,0,.19,0]
          return [c,undefined,1,0,.24,0]
        }
        if(r<1.035+.26*clamp(v+.24)||u>.78&&u<1.33&&abs(v-.56-.46*(u-1))<.43*(1.34-u))
          c=dark
        if(abs(dx)<.05&&abs(y-1.444+8*(dx-.005)**2)<.012-.13*abs(dx)-.042*dx)c=[73,33,22]
        if(hypot(x-.099,y-1.319)<.004||hypot(x-.122,y-1.324)<.0038||hypot(x-.112,y-1.309)<.0037)c=[187,93,58]
        const smile=y-1.265-4.9*x*x
        if(x<.06){
          c=mix(c,[207,69,51],.5*bell(smile/.014))
          if(abs(smile+.004)<.009-.095*x)c=smile>.001&&x<.038?[255,232,194]:[101,32,25]
          if(hypot(x-.056,smile)<.005)c=[153,55,35]
        }
      }
      return [c,undefined,1.03-.39*clamp((y-1.402)*9)-.16*clamp((x-.132)*17),0,.66,.04]
    }
    function paint(tag,[X,y,z],n,w,b){
      const x=abs(X),a=atan2(X,z),h=y+.01*w+.005*b
      let c,ao=1
      switch(tag){
        case 'face':return face(X,y,z)
        case 'ear':return [mix([243,158,109],[184,76,47],bell((x-.21)/.017)*bell((y-1.334)/.029)),undefined,1,0,.7,.08]
        case 'skin':return [[228,150,99],undefined,1-.36*clamp(1-abs(y-.836)*22)-.2*clamp((y-1.13)*13),0,.69,.08]
        case 'nose':return [mix([202,85,56],[251,173,120],.5+1.4*n[1]),undefined,1,0,.61,0]
        case 'braid':case 'hair':case 'bang':{
          const angle=tag==='bang'?y+.54*abs(X-.047):tag==='braid'?X+.042*sin(55*y):atan2(X,z+.048)*.17+.36*y
          const streak=sin(227*angle+2*w)+.53*sin(392*angle)
          const glint=bell((y-1.435-.028*sin(25*X)+.01*streak)/.026)
          c=mix([61,25,23],[164,77,42],.37+.16*streak+.28*glint+.19*n[1]+.22*b)
          return [c,undefined,1-.46*clamp((y-1.464)*13),0,.5,.39]
        }
        case 'band':{
          const edge=y-brim(X,z)-1.467
          c=abs(edge-.014)<.004&&sin(67*a)>.05?[218,156,95]:edge<.008||edge>.043?[83,38,23]:[132,70,39]
          break
        }
        case 'cap':{
          const t=h-clamp((1.71-y)/.18)*brim(X,z)
          const panel=abs(sin(4*a+.22))
          c=mix([24,85,65],[101,164,90],(t-1.507)*4+.15*cos(8*a)+.14*w)
          ao=1-.35*bell((t-1.519)/.022)-.29*bell(panel/.076)+.12*bell((panel-.14)/.08)
          break
        }
        case 'pin':{
          const u=.8*(X-.15)-.6*(z-.198),v=y-1.549,r=hypot(u,v)
          if(r>.034)return brass
          const star=atan2(v,u)-.36
          c=r>.031||r*(1+2.45*abs(sin(star*2)))<.031?[104,49,26]:[239,210,153]
          return [c,undefined,1,0,.4,0]
        }
        case 'brass':return brass
        case 'scarf':case 'knot':
          c=mix([135,52,26],[208,106,55],.52+.4*n[1]+.15*sin(y*161+X*34))
          ao=1-.44*clamp((y-1.12)*18)
          break
        case 'cape':{
          const angle=atan2(X/.276,z/.169),edge=y-hem(angle)
          const split=.042+.019*clamp((1.12-y)*6)
          if(z>0&&x<split)c=cream
          else {
            c=mix(teal,[70,143,126],.19+.27*n[1]+.24*w)
            if(edge<.014||z>0&&x<split+.009)c=[26,69,66]
            if(abs(edge-.028)<.0045&&cos(48*angle)>-.11)c=[224,178,101]
          }
          ao=1-.44*clamp((y-1.055)*11)-.26*bell((X+.78*(y-1.005)+.042)/.036)*clamp(-z*8)
          break
        }
        case 'vest':{
          const edge=x-vestEdge(y)
          c=z>0&&edge<0?cream:teal
          if(z>0&&(abs(edge-.009)<.004||abs(edge-.068)<.003||x<.003))ao=.66
          if(z<0&&abs(abs(a)-2.48)<.023)ao=.77
          if(y<.707&&c===teal)c=[24,73,72]
          ao*=1-.35*bell((y-.827)/.056)-.41*clamp((y-.879)*16)
          break
        }
        case 'loop':c=[38,83,77];break
        case 'linen':case 'roll':
          c=mix([176,132,93],cream,.68+.26*n[1]+.17*sin(180*y+x*79))
          ao=1-.43*clamp((y-.929)*12)
          break
        case 'shorts':{
          const edge=y-.102*(x-.119),fold=sin(38*x+1.8*sin(38*y))
          c=mix([42,43,60],[88,100,120],.52+.14*fold+.15*b)
          ao=1-.42*clamp((y-.63)*14)-.32*bell((edge-.52)/.012)
          if(edge<.514)c=[76,89,111]
          if(x<.004||abs(edge-.468)<.004||abs(x-.14)<.003&&edge>.523)ao*=.68
          break
        }
        case 'tights':c=[150,122,104];ao=1-.51*clamp((y-.407)*19)-.37*clamp((.292-y)*23);break
        case 'lace':c=[164,105,57];break
        case 'sole':c=y>.028?[104,61,37]:[52,36,30];break
        case 'boot':case 'cuff':{
          const u=abs(x-.136-.09*max(0,z))
          c=mix([71,35,26],[168,91,48],.39+1.8*z+.13*sin(h*126)+.19*n[1])
          if(tag==='cuff')c=y>.248||y<.207?[111,56,31]:[151,84,45]
          if(z>.04&&u<.041&&y>.095)c=[81,40,27]
          if(abs(z-.129)<.004&&y<.102||abs(y-.053)<.003)c=[71,35,25]
          break
        }
        case 'strap':case 'backStrap':{
          const u=X+.84*(y-.96)+(tag==='strap'?-.002:.01)
          c=abs(abs(u)-.018)<.004&&cos(226*y)>.1?[199,130,72]:[127,63,34]
          break
        }
        case 'bag':case 'flap':case 'tab':{
          const u=.56*(X-.244-.12*(y-.68))-.828*(z-.006),v=y+.14*u
          c=tag==='bag'?[111,54,29]:tag==='tab'?[93,40,24]:[151,78,42]
          if(abs(v-.685)<.004&&sin(u*254)>0||abs(v-.581)<.004)c=[213,141,74]
          if(tag==='bag')ao=1-.52*clamp((v-.62)*20)
          break
        }
        case 'tie':c=[104,54,30];break
        case 'belt':c=abs(y-.827)<.023?[115,55,29]:[80,38,25];break
      }
      const leather=['strap','backStrap','belt','band','bag','flap','tab','boot','cuff','tie'].includes(tag)
      return [c,undefined,ao,0,leather ? .51 : .86,.53]
    }
    const mesh=finish('Girl Player Explorer',options,paint)
    if(!options)return mesh
    S.bake()
    for(const name in parts)parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const phase=t*2*PI/3
      pup.pose.head={rot:[1.6*sin(phase),4*sin(phase),0]}
      pup.pose.cloak={rot:[4*sin(phase),0,2*sin(phase)]}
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
    // The arm coordinate follows the 22 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      head:[-.056,.052],cloak:[-.015,.134]
    }
    function influence(name,[x,y,z]){
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind==='head'?y-py:
        kind.endsWith('arm') ? .93*(py-y)+.37*(abs(x)-abs(px)):py-y
      const t=clamp((distance-start)/(end-start))
      // A shallower gradient at the hinge leaves room inside a deep bend.
      const smooth=t*t*(3-2*t)
      // Feather the back hem into the fixed chest and lower strap.
      if(kind==='cloak')return smooth*clamp(-z*9)*clamp((y-.884)*26)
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
  return {id:'player_girl',name:'Girl Player Explorer',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
