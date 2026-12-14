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
    oval('skin',[0,1.164,0],[.075,.116,.071],10,4)
    // Flare the coat over the hips and split both hems.
    const hem=(x,z)=>.531+.055*(x/.247)**2+(z>0?.207*clamp((.124-x)/.07):.146*clamp(1-x/.056))
    loft('coat',32,[[.53,.15,.084],[.53,.248,.177],[.751,.165,.122],[.844,.144,.113],
      [.994,.17,.131],[1.083,.176,.11],[1.131,.085,.082]],([x,y,z],a,i)=>{
      if(i<2){
        // Tuck the inner edge inside the trousers to leave the vents open.
        const u=sin(a),front=cos(a)>0
        const edge=front&&abs(u)<.45?.324*u:.248*u
        const depth=front?.161-.46*edge**2-.042*clamp(1-abs(edge)/.113):.17
        return [edge*(i?1:.82),hem(abs(edge),z)+(i?0:.031),depth*cos(a)*(i?1:.52)]
      }
      return [x,y,z+.005*cos(8*a)*sin(18*y)]
    })
    loft('vest',16,[[.673,.084,.037,0,.117],[.757,.097,.036,0,.1],[.881,.065,.035,0,.089],
      [1.012,.087,.042,0,.097],[1.094,.095,.04,0,.081]],([x,y,z],a,i)=>[x,y+(i?0:.043*clamp(1-abs(x)/.07)),z])
    // Crossed leather belts and recessed buckle.
    loft('belt',20,[[.779,.153,.132],[.784,.166,.152],[.853,.156,.145],[.86,.149,.121]])
    for(const s of [-1,1]){
      loft('strap',16,[[.742,.184,.144],[.789,.167,.143]],([x,y,z],a)=>[x,y-.026*s*sin(2*a),z*(1+.018*s)])
      stem('brass',5,[[-.044,.811+.033*s,.149,.008],[.044,.811+.033*s,.149,.008]])
      stem('brass',5,[[s*.042,.777,.149,.008],[s*.042,.846,.149,.008]])
      oval('brass',[0,.933+.034*s,.13+s*.005],[.011,.012,.009],6,3)
      const bag=([u,v,d])=>[s*(.19+.72*s*u+.694*d-.28*(v-.738)),v+.18*s*u,.057-.694*s*u+.72*d]
      const pouch=(tag,rows)=>sweep(tag,8,rows,([y,w,d,offset=0],a)=>
        bag([w*square(sin(a)),y,offset+d*square(cos(a))]))
      pouch('bag',[[.669,.04,.03],[.677,.049,.038],[.781,.048,.037],[.792,.041,.029]])
      pouch('flap',[[.73,.037,.013,.033],[.746,.05,.021,.033],[.789,.05,.036,.012],[.798,.042,.028]])
      oval('brass',bag([0,.753,.055]),[.011,.011,.009],6,3)
      // Lapels angle out at the notch of the standing collar.
      stem('lapel',6,[[s*.053,.841,.111,.006],[s*.071,.94,.119,.016,.008],
        [s*.114,1.03,.106,.03,.014],[s*.065,1.077,.108,.022,.012],[s*.08,1.134,.073,.013]])
    }
    stem('brass',4,[[-.044,.813,.157,.007],[.007,.813,.157,.007]])
    loft('collar',16,[[1.08,.093,.09],[1.127,.124,.104],[1.205,.155,.152],[1.215,.141,.141]],
      ([x,y,z],a,i)=>[x,y-(i*.041)*clamp(1.21*cos(a))**3,z-.02])
    // The mantle falls lower behind the shoulders. Keep the two clasps level.
    joint('cloak',[0,1.134,-.069])
    const mantleHem=a=>1.025+.089*cos(a)-.023*sin(a)**2-.037*max(0,cos(a))**18
    loft('mantle',28,[[0,.272,.181],[.025,.288,.186],[.081,.25,.151],[.13,.179,.124],[.151,.091,.093]],
      ([x,y,z],a,i)=>{
        const t=i/4,ripple=1+.047*cos(8*a+.3)*(1-t)
        return [x*ripple,y+mantleHem(a)*(1-t)+.997*t,z*ripple-.024+.025*cos(a)]
      })
    oval('brass',[-.085,1.102,.181],[.021,.021,.011],8,4)
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.17,1.039,0])
      const arm=(tag,rows,count=9)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      joint('forearm'+side,[s*.277,.904,0],'arm'+side)
      arm('sleeve',[[.146,1.071,0,.044],[.187,1.024,0,.07],[.231,.96,0,.061],
        [.255,.933,0,.069],[.276,.905,0,.058],[.29,.88,.005,.062],[.32,.83,.011,.052]])
      arm('turn',[[.278,.893,0,.07],[.285,.882,0,.083],[.315,.832,.01,.075],
        [.335,.806,.015,.082],[.344,.794,.017,.062]])
      arm('skin',[[.326,.819,.014,.05],[.377,.737,.027,.036],[.4,.694,.036,.04,.055],
        [.424,.647,.042,.029,.051]],8)
      arm('skin',[[.396,.709,.062,.026],[.38,.668,.087,.021],[.387,.641,.093,.012]],6)
      for(let j=0;j<4;j++){
        const z=.006+.024*j,y=.578+.008*(j-2)**2
        arm('skin',[[.414,.669,z,.025,.016],[.461,y+.017,z+.006,.016,.013],[.466,y,z+.011,.009,.009]],5)
      }
      joint('leg'+side,[s*.094,.675,0])
      joint('shin'+side,[s*.117,.414,.007],'leg'+side)
      const leg=(tag,rows,count=12)=>loft(tag,count,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
        ([x,y,z],a,i)=>{
          const slit=tag==='cuff'&&i<2?.068*clamp(1-2.2*abs(sin(a)))*clamp(z*14):0
          return [x+s*.175*max(z,0),y+slit,z]
        })
      leg('pants',[[.313,.069,.074,.12,0],[.372,.076,.082,.12,0],[.389,.086,.091,.119,.003],
        [.41,.075,.083,.117,.007],[.446,.081,.091,.115,.007],[.595,.101,.108,.096,0],[.712,.097,.109,.088,0]],10)
      leg('sole',[[0,.069,.136,.13,.052],[.01,.075,.144,.13,.052],[.034,.074,.141,.13,.052]])
      leg('boot',[[.025,.07,.137,.13,.052],[.068,.072,.138,.13,.052],[.093,.068,.121,.127,.046],
        [.117,.061,.088,.126,.019],[.157,.054,.066,.125,0],[.193,.063,.068,.123,0],[.305,.076,.082,.12,0]])
      leg('wrap',[[.095,.069,.107,.127,.033],[.11,.073,.106,.127,.031],[.146,.063,.082,.124,.012]],10)
      oval('brass',[s*.2,.115,.059],[.009,.017,.022],6,3)
      leg('cuff',[[.252,.093,.095,.122,0],[.265,.103,.104,.122,0],[.344,.09,.094,.12,0],[.36,.077,.081,.12,0]],16)
    }
    joint('head',[0,1.206,0])
    const eyeX=.087,eyeY=1.386
    bind('portrait')
    loft('face',32,[[1.209,.034,.056,0,.092],[1.218,.065,.099,0,.077],[1.243,.11,.137,0,.057],
      [1.276,.149,.164,0,.041],[1.314,.172,.176,0,.028],[1.35,.183,.183,0,.022],
      [1.386,.187,.185,0,.018],[1.42,.19,.19,0,.015],[1.463,.192,.192,0,.012],
      [1.53,.182,.18,0,.009],[1.602,.124,.122]],([x,y,z])=>{
        const cheek=.014*bell((abs(x)-.116)/.058)*bell((y-1.33)/.043)
        const eye=.012*bell((abs(x)-eyeX)/.048)*bell((y-eyeY)/.031)
        return [x,y,z+clamp(z*9)*(cheek+eye)]
      })
    bind('head')
    oval('nose',[0,1.318,.206],[.022,.016,.022],8,4)
    for(const s of [-1,1]){
      oval('ear',[s*.184,1.35,.019],[.037,.052,.036],7,4)
      stem('brow',5,[[.032*s,1.431,.204,.006],[.046*s,1.435,.201,.012],[.09*s,1.456+s*.008,.184,.012],
        [.112*s,1.454+s*.009,.167,.007],[.14*s,1.441,.141,.002]])
    }
    loft('hair',16,[[1.128,.169,.117,0,-.092],[1.235,.23,.183,0,-.064],
      [1.345,.24,.204,0,-.058],[1.475,.222,.212,0,-.039],[1.56,.171,.152,0,-.02]],
      ([x,y,z],a,i)=>[x,y+clamp(.55+.94*cos(a))**2*[.306,.252,.172,.062,0][i],z])
    // Store the transported frame with each lock so the brush strokes follow its bend.
    function lock(path,count=8) {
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
      const a=i*.354, end=1.118-.023*cos(5*a)+.049*abs(sin(a)),s=i%2===0?1:-1
      const wave=(y,r,d,w)=>[r*sin(a+d*s),y,-r*cos(a+d*s)-.047,w]
      lock([wave(1.492,.166,0,.055),wave(1.392,.201,.073,.067),wave(1.307,.235,-.067,.069),
        wave(end+.094,.231,-.1,.058),wave(end+.024,.221,.042,.043),wave(end,.255,.228,.004)],7)
    }
    for(const s of [-1,1]){
      lock([[s*.187,1.49,.039,.06],[s*.215,1.408,.046,.061],[s*.25,1.353,.095,.046],
        [s*.295,1.346,.086,.024],[s*.322,1.372,.021,.003]],7)
      lock([[s*.201,1.444,.002,.052],[s*.22,1.345,.006,.067],[s*.265,1.295,.012,.056],
        [s*.276,1.256,.01,.037],[s*.258,1.213,.034,.026],[s*.264,1.173,.049,.004]],7)
      lock([[s*.166,1.473,.098,.044],[s*.187,1.385,.11,.046],[s*.18,1.331,.088,.035],
        [s*.217,1.275,.096,.046],[s*.193,1.215,.088,.039],[s*.22,1.168,.077,.026],[s*.269,1.192,.071,.003]],7)
    }
    lock([[.04,1.543,.176,.034],[-.033,1.532,.19,.054],[-.107,1.49,.178,.045],
      [-.179,1.43,.144,.036],[-.232,1.412,.084,.022],[-.267,1.43,.068,.003]])
    lock([[.021,1.549,.195,.04],[-.022,1.501,.212,.033],[-.087,1.45,.19,.004]])
    lock([[.028,1.556,.192,.035],[.002,1.508,.213,.024],[-.029,1.473,.216,.003]],6)
    lock([[.008,1.553,.186,.05],[.093,1.519,.187,.048],[.165,1.454,.148,.041],
      [.213,1.426,.078,.029],[.256,1.44,.058,.003]])

    // Turn the brim back inside the hat. Two high peaks frame the exposed teal dome.
    oval('felt',[0,1.596,-.014],[.249,.153,.244],18,7)
    function rim(a){
      const u=abs(sin(a)),c=cos(a)
      if(c<0)return [.367*sin(a),1.53+.078*c*c,.327*c-.01]
      // Gather three samples at each peak to round the notch without widening it.
      const k=min(1,u/.383),r=u-.14*k*(1-u)/.617
      const rise=u<.38?.094+.107*k*k:.235*bell((r-.213)/.485)
      return [.367*sign(sin(a))*r,1.53+rise+.008*sin(3*a),.327*cos(a)-.01]
    }
    sweep('brim',48,[0,.37,.78,1,1,.6,0],(t,a,i)=>{
      const bottom=[.276*sin(a),1.426+.1*max(0,cos(a))**3-.025*max(0,-cos(a)),.297*cos(a)-.019-.02*max(0,-cos(a))]
      const [x,y,z]=mix(bottom,rim(a),t),d=(i>3?-.029:.009*sin(PI*t))
      return [x+d*sin(a),y+(i>3?.011:0),z+d*cos(a)]
    })
    const edge=Array.from({length:49},(_,i)=>[...rim(i*PI/24),.012])
    stem('braid',5,edge)
    // A tilted three-point crown on the right of the front panel.
    function crown(x,y,z,size,tilt){
      const place=(u,v,d)=>[x+size*(u+tilt*v),y+size*(v-tilt*u),z+size*(d-.54*u+.065*v)]
      sweep('brass',12,[0,1],(t,a)=>{
        const u=sin(a),tip=abs(u)<.1?.56:abs(u)>.82?.38:.018
        return place(u*(.339+.148*t),t?tip:-.36,.11*square(cos(a)))
      })
      stem('braid',5,[[...place(-.36,-.34,.102),size*.069],[...place(.36,-.34,.102),size*.069]])
      for(const k of [-1,0,1])oval('braid',place(.488*k,k?.38:.56,k?0:.1),[size*.079,size*.079,size*.079],4,3)
    }
    crown(.166,1.616,.252,.097,.33)
    crown(.084,1.106,.173,.063,.1)
    const ink=[50,24,22],gold=[207,146,67],linen=[232,202,155]
    const brass=[gold,[.044,.018,.004],1,.57,.33,.14]
    const teal=[38,81,89],plum=[101,49,80],leather=[106,55,31]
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
        const line=6*u+1.3*t+.64*w
        const glint=bell((t-.38-.042*sin(line))/.106)
        const light=.41+.14*n[1]+.16*cos(line)+.062*sin(13*u)+.3*glint+.15*b+.035*g
        return [mix([61,21,18],[198,96,43],light),undefined,.84+.17*sin(PI*t),0,.51,.35]
      }
      switch(tag){
        case 'face':{
          const dx=x-eyeX,dy=y-eyeY,u=dx/.047,v=(dy-.104*dx)/.035
          const r=hypot(u,v*(v<0?1.14:1))
          c=mix([216,125,92],[249,177,129],(y-1.209)*7)
          if(z>.085){
            c=mix(c,[246,103,81],.69*bell((x-.123)/.05)*bell((y-1.338)/.031))
            c=mix(c,[146,61,41],.7*bell((r-1.11)/.34)*clamp(.42+.59*v))
            const lash=u>.67&&u<1.37&&abs(v-.48-.72*(u-.92))<.43*(1.38-u)
            if(lash||r<1.04+.25*clamp(v+.19)&&r>.94)c=ink
            else if(r<=.94){
              const q=(dx+.004)/.033,l=(dy-.002)/.036,rim=hypot(q,l)
              c=mix([255,247,220],[171,111,86],.76*v)
              if(rim<1.04){
                c=mix([72,27,16],[244,148,38],.38-.8*l+.07*sin(19*atan2(q,l)))
                c=mix(c,[55,35,21],(rim-.82)*5)
                c=mix(c,[29,17,19],(1-hypot(q/.63,(l-.044)/.72))*12)
                if(hypot(sign(X)*q+.34,l-.39)<.26||hypot(sign(X)*q-.41,l+.38)<.144)
                  return [[255,255,250],[.64,.61,.53],1,0,.19,0]
              }
              return [c,undefined,1,0,.24,0]
            }
            const smile=y-1.274-3.98*x*x-.137*X
            const arc=1-(x/.064)**2
            if(arc>0){
              c=mix(c,[200,77,55],.58*bell((smile+.004)/.014))
              if(abs(smile)<.004+.004*arc)c=smile>-.002*arc&&smile<.003*arc&&x<.045?[255,229,193]:[105,32,24]
            }
            if(hypot(x-.063,smile)<.005)c=[136,49,31]
            if(hypot(x-.112,y-1.34)<.003||hypot(x-.131,y-1.344)<.003)c=[193,92,61]
          }
          ao=1-.32*clamp((y-1.447)*10)-.16*clamp((x-.14)*16)-.15*bell((y-1.308)/.012)*bell(x/.028)
          return [c,undefined,ao,0,.65,.042]
        }
        case 'nose':return [mix([200,79,55],[255,182,134],.55+1.3*n[1]),undefined,1,0,.59,0]
        case 'ear':return [mix([229,143,99],[168,67,47],bell((x-.195)/.016)*bell((y-1.35)/.028)),undefined,1,0,.67,.08]
        case 'brow':return [[81,35,23],undefined,1,0,.66,.15]
        case 'skin':return [[229,147,97],undefined,1-.29*bell((y-.79)/.036)-.38*clamp((y-1.09)*13),0,.64,.1]
        case 'hair':return [[113,46,24],undefined,.88,0,.56,.45]
        case 'brass':return brass
        case 'braid':return [[224,166,86],[.026,.011,.001],1,.33,.42,.26]
        case 'brim':{
          const t=clamp((y-1.444-.072*cos(a)**3)*6)
          c=mix(plum,teal,clamp((-z-.087+.46*(y-1.53))*20)*clamp(-n[2]*6))
          ao=.65+.35*t+.08*sin(8*a+13*h)+.08*n[1]
          break
        }
        case 'felt':c=mix(teal,plum,(-z-.057)*11);ao=.73+.24*n[1];break
        case 'mantle':{
          const u=atan2(x/.284,(z+.024)/.207),d=y-mantleHem(u)
          c=plum
          if(d<.013&&x>.078||z<0&&d<.078&&abs(abs(x-.142)-.36*(.079-d))<.007)c=gold
          ao=.87+.13*cos(8*u)+.14*clamp(d*16)-.29*clamp((y-1.116)*24)
          break
        }
        case 'collar':c=y>1.174?gold:teal;break
        case 'coat':{
          const d=y-hem(x,z)
          c=teal
          if(d<.017&&(x>.052||z<0)||z>.06&&y<.636&&abs(abs(x-.146)-.39*(.645-y))<.008)c=gold
          if(z>0&&y>.848&&abs(x-.056-.23*(y-.85))<.008)c=gold
          ao=1-.35*bell((y-.792)/.09)-.4*clamp((y-.975)*11)+.086*cos(12*a)
          break
        }
        case 'lapel':c=x<.06+.24*(y-.85)?teal:gold;break
        case 'vest':c=y>1.018+.75*x?linen:plum;ao=1-.26*bell(x/.008)-.29*bell((y-.792)/.08);break
        case 'turn':{
          const d=.83*(y-.884)-.556*(x-.284)
          c=d>-.009||abs(d+.086)<.006?gold:teal
          break
        }
        case 'sleeve':c=teal;ao=.92+.14*sin(72*h+18*x)-.4*clamp((y-.941)*13);break
        case 'pants':c=mix([40,30,34],[74,64,63],.48+.11*sin(74*h+28*x)+.22*n[1]);ao=1-.44*clamp((y-.483)*6);break
        case 'sole':c=y>.024?[104,56,34]:[51,30,24];break
        case 'boot':c=mix([72,33,20],[139,73,39],.38+.19*sin(52*h)+.35*n[1]+z*1.6)
          ao=1-.46*clamp((y-.198)*17)-.23*bell((y-.127)/.035);break
        case 'cuff':{
          const u=x-.122-.175*max(z,0),v=y-.252-(z>0?.068*clamp(1-21*abs(u)):0)
          c=v<.009||y>.345?[136,75,42]:leather
          ao=1-.28*bell((v-.016)/.006)-.14*bell((y-.338)/.005)
          break
        }
        case 'wrap':{
          const d=y+.32*z
          c=d>.16||d<.124?[80,40,24]:[120,60,30]
          break
        }
        case 'bag':c=leather;ao=1-.48*clamp((y-.698)*21);break
        case 'flap':c=y<.746?[91,43,24]:[118,62,34];break
        case 'strap':c=leather;ao=1-.29*clamp((y-.753)*24);break
        case 'belt':c=y<.793||y>.846?[81,41,25]:leather
          if(z>.083&&hypot(x-.078,y-.817)<.009)c=ink
          break
      }
      const hide=['belt','strap','flap','bag','wrap','cuff','boot','sole'].includes(tag)
      return [c,undefined,ao,0,hide ? .49 : .84,.52]
    }
    const mesh=finish('Stray Crown Trix',options,paint)
    if(!options)return mesh
    // Reserve more of the atlas for the eye line and catchlights.
    const {unwrap}=require('@shapeshift-labs/ink-studio/cli/glb-uv')
    const layout=mesh.points.map((p,i)=>mesh.partTags[i]==='portrait'?V.mul(p,2.5):p)
    const normals=mesh.faces.map(([a,b,c])=>V.norm(V.cross(V.sub(layout[b],layout[a]),V.sub(layout[c],layout[a]))))
    mesh.uvs=unwrap(layout,mesh.faces,normals,{size:1024,margin:.008}).uvs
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
