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
    joint('body',[0,.697,0])
    const round=t=>Math.sign(t)*abs(t)**.57
    loft('skin',14,[[1.127,.113,.107],[1.265,.11,.11],[1.369,.131,.121]])
    loft('vest',36,[[.665,.223,.167],[.676,.244,.182],[.72,.245,.187],[.812,.254,.197],
      [.91,.25,.192],[1.014,.238,.176],[1.111,.237,.151],[1.174,.211,.121],[1.214,.116,.082]],
      ([x,y,z],a,i)=>[x,y+(i<2?.036*max(0,cos(a))**36+.017*sin(a)**2:0),z+.015*bell((y-.86)/.23)])
    for(const [y,z] of [[.726,.2],[.799,.212],[.875,.212],[.951,.202]])
      oval('wood',[0,y,z],[.018,.018,.01],10,4)
    // The shirt front follows the curve of the waistcoat.
    const bib=[[.974,.006,.201],[1.016,.04,.193],[1.113,.112,.163],[1.168,.131,.127],[1.186,.098,.094]]
    loft('shirt',24,bib.map(([y,w,z])=>[y,w,.012,0,z]),([x,y,z],a)=>[x,y,z-1.48*x*x])
    for(const s of [-1,1]){
      stem('binding',7,bib.map(([y,w,z])=>[s*w,y,z-1.48*w*w,.008]))
      loft('pocket',16,[[.735,.042,.01],[.747,.067,.016],[.816,.069,.017],[.82,.074,.022],[.84,.071,.021]],
        ([u,y,v])=>[s*.129+u,y+.152*s*u,.211-1.85*(.129+s*u)**2+v+.085*(y-.805)])
      loft('collar',14,[[1.063,.006,.005,.163,.147],[1.109,.038,.018,.144,.155],
        [1.162,.063,.023,.116,.145],[1.192,.046,.021,.115,.106],[1.198,.032,.021,.108,.045]].map(([y,w,d,x,z])=>[y,w,d,s*x,z]),
        ([x,y,z])=>[x,y,z-.37*(s*x-.116)])
    }
    loft('scarf',30,[[1.174,.117,.134],[1.193,.133,.155],[1.226,.138,.154],[1.236,.13,.149],
      [1.25,.136,.15],[1.274,.124,.131]],([x,y,z],a)=>[x,y-.078*max(0,cos(a))**3+.1*x,z+.024])
    for(const s of [-1,1]){
      loft('tail',12,[[.95+.035*s,.004,.004,.067,.206],[1.012+.018*s,.032,.013,.056,.212],
        [1.063,.036,.018,.043,.212],[1.111,.022,.014,.019,.202],[1.141,.012,.009,.01,.19]].map(([y,w,d,x,z])=>[y,w,d,s*x,z]),
        ([x,y,z],a)=>[x,y,z+.006*sin(3*a)])
    }
    oval('knot',[0,1.123,.201],[.044,.046,.039],14,7,
      ([x,y,z])=>[x+.29*(y-1.123),y,z+.005*cos(139*x-63*y)])
    joint('cloak',[0,.72,-.157])
    const panel=[[.404,.18,.165],[.422,.207,.166],[.552,.204,.159],[.669,.19,.171],[.723,.167,.16]]
    sweep('canvas',10,Array.from({length:19},(_,i)=>i/9-1),(u,a,i,j)=>{
      const [y,w,d]=panel[j<5?j:9-j],t=clamp((.72-y)*3.2)
      const h=y+.035*u*u*t+.008*t*sin(u*6)
      return [u*w,h,-d+.044*u*u+.012*t*cos(u*10)+(j>=5?.016:0)]
    })
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.213,1.141,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...rest])=>[s*x,...rest]))
      arm('sleeve',[[.147,1.157,0,.052],[.191,1.136,0,.084],[.229,1.105,0,.098],[.264,1.043,0,.088],
        [.286,1.004,0,.085],[.309,.951,0,.072]],16)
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
      leg('pants',[[.229,.081,.088,.138,0],[.265,.101,.1,.138,0],[.293,.116,.115,.135,0],
        [.314,.104,.102,.133,0],[.365,.113,.114,.13,.005],[.405,.104,.108,.127,.01],
        [.46,.112,.12,.125,.003],[.55,.121,.127,.113,0],[.622,.133,.131,.102,0],[.693,.122,.132,.107,0]],16)
      leg('cuff',[[.212,.092,.094,.138,0],[.227,.109,.108,.138,0],[.266,.111,.112,.137,0],[.277,.104,.107,.137,0]],16)
      const foot=(tag,rows)=>sweep(tag,16,rows,([y,w,d,h=0],a)=>{
        const u=w*round(sin(a)),v=h+d*round(cos(a))
        return [s*(.138+.18*v)+.984*u,y,.984*v-s*.18*u]
      })
      foot('sole',[[0,.089,.15,.051],[.009,.095,.156,.051],[.031,.095,.156,.051],[.04,.09,.153,.051]])
      foot('boot',[[.034,.089,.152,.051],[.063,.092,.152,.052],[.087,.088,.147,.05],
        [.104,.081,.137,.043],[.116,.074,.108,.023],[.144,.071,.092,.007],[.183,.077,.085],[.241,.084,.091]])
      foot('strap',[[.135,.074,.096,.006],[.142,.078,.099,.005],[.172,.081,.094],[.178,.077,.088]])
      oval('stud',[s*.208,.154,.072],[.012,.012,.012],8,3)
    }
    joint('head',[0,1.282,0])
    const portrait=new Set()
    sweep('face',48,[[1.304,.047,.098,0,.068],[1.316,.083,.132,0,.062],[1.338,.122,.155,0,.048],
      [1.363,.155,.171,0,.034],[1.388,.18,.181,0,.03],[1.416,.197,.19,0,.028],
      [1.441,.208,.194,0,.024],[1.462,.213,.195,0,.022],[1.482,.216,.198,0,.019],
      [1.501,.217,.2,0,.018],[1.518,.218,.201,0,.018],[1.537,.219,.202,0,.017],
      [1.556,.22,.203,0,.017],[1.575,.22,.205,0,.016],[1.604,.221,.207,0,.014],
      [1.647,.199,.171,0,.003],[1.675,.154,.119],[1.696,.089,.075]],
      ([y,w,d,,offset=0],a)=>{
        // Concentrate the rings across the eyelids and round the cheek into the temple.
        const u=a-.35*sin(a),x=w*sin(u),z=offset+d*cos(u),dx=abs(x)-.098
        const cheek=bell((abs(x)-.126)/.059)*bell((y-1.451)/.04)
        const socket=hypot(dx/.054,(y-1.518)/.043)
        const lid=.012*bell((socket-1.34)/.35)*clamp((y-1.52)*27)
        const bridge=.019*bell(x/.034)*bell((y-1.466)/.052)
        const lip=.009*bell(x/.059)*bell((y-1.392)/.012)
        const p=[x,y-.04,z+clamp(z*8)*(.012*cheek+lid+bridge+lip+.02*bell(socket/.72)-.012*bell(socket/1.26))]
        if(z>.093)portrait.add(p)
        return p
      })
    loft('nose',22,[[1.39,.014,.013,0,.244],[1.395,.036,.026,0,.244],
      [1.409,.05,.035,0,.241],[1.427,.043,.036,0,.239],[1.451,.029,.029,0,.227],
      [1.475,.026,.021,0,.215],[1.503,.022,.013,0,.205]])
    for(const s of [-1,1]){
      oval('ear',[s*.22,1.433,.059],[.047,.069,.045],16,8,
        ([x,y,z])=>[x+s*(.22*(y-1.43)-.021*bell((z-.074)/.025)*bell((y-1.44)/.04)),y,z+.36*(.22-s*x)])
      const lock=(tag,rows,count=9)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      lock('brow',[[.035,1.528,.215,.007],[.049,1.536,.214,.016],[.077,1.541,.206,.018],
        [.107,1.536,.191,.014],[.136,1.525,.174,.011],[.158,1.51,.15,.002]])
      lock('moustache',[[0,1.376,.235,.021,.02],[.022,1.379,.24,.024,.022],
        [.052,1.381,.23,.021,.018],[.079,1.373,.215,.02,.016],
        [.097,1.358,.201,.012],[.119,1.354,.182,.002]],12)
      lock('hair',[[.176,1.592,.088,.034],[.201,1.534,.095,.032],
        [.2,1.48,.106,.022],[.195,1.419,.099,.024],[.177,1.366,.104,.011]])
      for(let i=0;i<2;i++)lock('hair',[[.157,1.584,.102,.04],[.203,1.563-.023*i,.092,.04],
        [.234,1.532-.024*i,.064,.029],[.259,1.512-.026*i,.039,.016],[.285-.008*i,1.52-.024*i,.02,.002]])
      for(let i=0;i<5;i++){
        const a=1.71+.314*i,h=1.312+.024*cos(i*4)+s*.006
        const tuft=(l,y,r,w)=>[r*sin(l),y,r*cos(l)-.018,w]
        lock('hair',[tuft(a,1.565,.193,.043),tuft(a,1.48,.201,.05),tuft(a-.08,1.398,.19,.046),
          tuft(a-.11,h+.04,.178,.036),tuft(a-.048,h+.011,.193,.021),tuft(a+.05,h,.22,.003)],8)
      }
    }
    loft('hair',30,[[1.304,.133,.137],[1.365,.199,.187],[1.448,.226,.214],[1.527,.232,.224],[1.605,.21,.204]],
      ([x,y,z],a,i)=>[x,y+max(0,cos(a))**1.6*[.293,.244,.169,.1,.032][i],z-.026])
    // Sweep the beard up the jaw, leaving bare skin around the smile.
    loft('beard',44,[[1.229,.052,.067,0,.124],[1.237,.113,.121,0,.097],[1.257,.151,.151,0,.079],
      [1.283,.18,.169,0,.068],[1.307,.198,.177,0,.061],[1.318,.202,.176,0,.05],[1.321,.19,.164,0,.038]],
      ([x,y,z],a,i)=>{
        const rise=sin(a)**4*[.01,.028,.048,.072,.101,.128,.155][i]
        const strand=.0035*sin(21*a+22*y)
        return [x+strand*sin(a)+.017*sin(a)**5,y+rise+.056*max(0,-cos(a)),z+strand*cos(a)-.039*sin(a)**6]
      })
    for(let i=-5;i<=5;i++){
      const a=i*.213,h=1.228+.09*a*a+.003*cos(16*a)
      const curl=(r,y,w)=>[r*sin(a),y,.069+r*cos(a),w]
      stem('beard',8,[curl(.126,h+.072,.009),curl(.148,h+.046,.024),
        curl(.138,h+.023,.02),curl(.121,h+.006,.012),curl(.11,h,.003)])
    }
    const tilt=(x,z)=>.191*z-.034*x
    loft('band',30,[[1.52,.217,.211],[1.529,.227,.22],[1.561,.239,.23],[1.581,.23,.221]],
      ([x,y,z])=>[x,y+tilt(x,z),z])
    loft('visor',34,[[1.59,.171,.093,0,.156],[1.592,.2,.137,0,.181],
      [1.6,.206,.145,0,.181],[1.608,.201,.141,0,.181],[1.615,.164,.091,0,.156]],
      ([x,y,z])=>[x,y-1.22*x*x-.108*(z-.17),z])
    loft('cap',40,[[1.541,.224,.224],[1.549,.251,.247],[1.565,.268,.27,0,.006],
      [1.593,.273,.281,0,.009],[1.631,.259,.267,0,.008],[1.678,.236,.218,0,-.009],
      [1.719,.175,.165,0,-.029],[1.752,.108,.104,0,-.045],[1.766,.037,.038,0,-.052]],
      ([x,y,z],a,i)=>{
        const panel=1-.022*cos(8*a),t=i/8
        return [x*panel-.013*t,y+tilt(x,z)*(1-t)-.036*max(0,cos(a))**3*sin(PI*t),z*panel]
      })
    oval('cap',[-.013,1.769,-.052],[.028,.016,.027],18,4)
    const ink=[60,27,19]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.042),up=n[1]
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([194,113,81],[215,149,109],(y-1.299)*8)
          c=mix(c,[216,104,74],.64*bell((x-.134)/.055)*bell((y-1.416)/.037))
          if(z>.091){
            const dx=x-.094,dy=y-1.478,u=dx/.043,v=(dy+.07*dx)/.021
            const r=hypot(u*(1+.12*v),v*(v<0?1.49:1))
            c=mix(c,[149,72,47],.74*clamp((1.61-r)*1.83))
            if(r<1){
              const p=(dx+.003)/.025,q=(dy-.001)/.024,iris=hypot(p,q)
              let eye=mix([240,219,193],[149,100,76],(v+.09)*.92)
              if(iris<1){
                eye=mix([57,25,14],[194,111,46],.18-.81*q+.064*sin(24*atan2(p,q)))
                eye=mix(eye,ink,(iris-.79)*5)
                eye=mix(eye,[25,13,16],(.64-hypot(p,(q-.046)*.89))*12)
                if(hypot(Math.sign(X)*(dx+.003)+.009,dy-.009)<.0056||
                  hypot(Math.sign(X)*(dx+.003)-.012,dy-.005)<.0029)
                  return [[255,255,252],[.39,.36,.32],1,0,.19,0]
              }
              return [eye,undefined,1,0,.38,0]
            }
            if(v>-.08&&r<1.12+.22*v)c=ink
            const lip=y-1.34-2.15*x*x-.02*X
            if(x<.077){
              c=mix(c,[189,81,55],.55*bell((lip+.006)/.009))
              if(abs(lip)<.0039-.017*x||hypot(x-.073,lip)<.005)c=[92,39,25]
              else if(x<.043)c=mix(c,[255,200,154],.42*bell((lip+.011)/.004))
            }
            const crease=(d,t)=>c=mix(c,[142,65,39],t*bell(d/.0021))
            crease(dy+.028-4*dx*dx,.78*bell(dx/.046))
            crease(dy-.034+5*dx*dx,.78*bell(dx/.045))
            for(const k of [-1,1]){
              crease(dy+.008+k*.38*(dx-.051),.73*bell((dx-.059)/.019))
              crease(y-1.559-.006*k+.004*cos(41*x),.68*bell(x/.098))
            }
            crease(y-1.406+1.05*(x-.055),.71*bell((x-.081)/.028))
          }
          ao-=.22*clamp((y-1.525)*14)+.19*clamp((x-.13)*13)
          return [c,undefined,ao,0,.61,.12]
        }
        case 'nose':{
          c=mix([209,144,102],[204,104,74],.82*bell((y-1.408)/.024))
          c=mix(c,[129,58,37],bell((x-.028)/.009)*bell((y-1.401)/.006))
          return [c,undefined,1,0,.58,.13]
        }
        case 'ear':return [mix([222,145,104],[144,67,44],bell((z-.074)/.022)*bell((y-1.44)/.038)),undefined,1,0,.6,.11]
        case 'hair':case 'beard':case 'brow':case 'moustache':{
          const curve=tag==='brow'?y+.36*x:tag==='moustache'?y+.55*x+2*x*x:
            .2*atan2(X,z-.05)+.008*sin(32*y+3*a)
          const strand=sin(395*curve+w)+.59*sin(726*curve+b)
          c=mix([130,119,103],[248,244,231],.65+.06*up+.126*strand+.15*b)
          ao=tag==='hair'?1-.3*clamp((y-1.49)*13):.92-.15*up
          return [c,undefined,ao,0,.65,.17]
        }
        case 'cap':case 'visor':case 'band':{
          const theta=atan2(X+.013*clamp((y-1.55)*5),z+.052*clamp((y-1.55)*5))
          const seam=bell(sin(4*theta)/.071)
          const weave=sin(441*X+378*y)*cos(352*z-367*y)
          c=mix([74,62,44],[150,129,88],.54+.15*up+.3*w+.19*b+.08*weave)
          if(tag==='cap')ao=1-.37*seam
          if(tag==='band')ao=.74
          if(tag==='visor')ao=.9+.18*up
          break
        }
        case 'skin':return [[225,149,106],undefined,1-.3*clamp((y-.875)*15),0,.64,.17]
        case 'scarf':case 'knot':case 'tail':{
          const fold=tag==='scarf'?y-.1*X+.078*max(0,cos(atan2(X,z-.024)))**3:
            tag==='knot'?X-.42*(y-1.123):x+.42*(y-1.06)
          c=mix([104,37,29],[194,88,64],.48+.15*up+.25*cos(fold*138)+.11*b)
          ao=tag==='scarf'?.84:1-.29*bell((y-1.083)/.021)
          if(tag==='knot')ao-=.29*bell((fold-.019)/.007)+.23*bell((fold+.024)/.006)
          break
        }
        case 'shirt':case 'collar':case 'sleeve':case 'roll':
          c=mix([167,137,103],[247,235,211],.73+.07*up+.21*w+.13*sin(132*x+68*y+2*b))
          if(tag==='sleeve')ao-=.25*bell((x-.219)/.034)+.31*bell((y-1+.6*(x-.285))/.021)
          if(tag==='roll')ao-=.21*bell((y-.961+.61*(x-.31))/.01)
          if(tag==='shirt')ao=.91
          break
        case 'wood':case 'stud':{
          const r=hypot(x,(y-.726)-.075*Math.round((y-.726)/.075))
          c=tag==='stud'?[178,129,64]:mix([76,39,21],[163,102,55],.52+.34*cos(r*329)+.14*b)
          return [c,undefined,ao,0,.49,.15]
        }
        case 'vest':case 'pocket':case 'binding':case 'canvas':{
          const canvas=tag==='canvas'
          c=canvas?[193,166,125]:mix([122,84,47],[200,157,104],.61+.12*up+.26*w+.1*b)
          if(tag==='vest'){
            if(z>0)ao-=.26*bell((X+.021)/.004)+.38*bell((x-.129)/.076)*bell((y-.78)/.06)
            ao-=.24*clamp((y-1.09)*9)+.31*bell((y-.688-.023*sin(a)**2)/.005)
          }
          if(tag==='pocket')ao-=.36*bell((y-.815-.152*(x-.129))/.005)
          if(tag==='binding')ao=.71
          if(canvas)ao-=.32*clamp((y-.59)*11)+.31*bell((y-.429-.035*(x/.202)**2)/.005)
          const dust=canvas?.44:bell((x-.145)/.094)*(.85*bell((y-.781-.19*X)/.072)+.65*bell((y-1.014+.33*X)/.061))
          c=mix(c,[255,244,222],dust*(tag==='vest'&&z<0?.29:1)*clamp(.07+1.46*b+1.66*g+.57*w))
          break
        }
        case 'pants':case 'cuff':
          c=mix([76,47,34],[134,91,61],.54+.24*up+.18*w+.09*cos(395*x+12*y)+.1*sin(73*y+6*a))
          ao=1-.38*clamp((y-.55)*8)-.33*bell((y-.282)/.015)
          if(tag==='cuff')c=mix(c,[166,128,88],.33)
          break
        case 'sole':c=y<.022?[54,33,26]:[118,70,43];break
        case 'strap':case 'boot':
          c=mix([64,33,22],[147,82,43],.52+.26*up+.22*b+.21*w)
          if(tag==='strap')c=abs(y-.156)>.014?[70,38,24]:[137,78,44]
          else ao-=.42*clamp((y-.165)*16)+.31*bell((y-.137)/.01)
          c=mix(c,[187,155,118],clamp(.23+.76*b+g)*bell((y-.06)/.04))
          return [c,undefined,ao,0,.52,.34]
      }
      return [c,undefined,ao,0,.84,.31]
    }
    const mesh=finish('Old Miller Hale',options,paint)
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
        if(!detail.has(i))detail.set(i,layout.push(V.mul(mesh.points[i],3.6))-1)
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
    // Blend along each limb, so a nearby hand cannot influence the vest.
    // The arm coordinate follows the 31 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      cloak:[0,.179]
    }
    function influence(name,[x,y]){
      if(name==='head')return 1
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind.endsWith('arm') ? .86*(py-y)+.51*(abs(x)-abs(px)):py-y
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
  return {id:'miller_hale',name:'Old Miller Hale',seed:53,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
