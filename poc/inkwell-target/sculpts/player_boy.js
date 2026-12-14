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
    // Split skirt, fitted waist and the open front edges of the waistcoat.
    const hem=(x,z)=>.632+.085*abs(x)+.058*clamp(1-abs(x)/.065)*clamp(z*10)
    loft('linen',24,[[.64,.218,.168],[.668,.212,.163],[.762,.169,.126],[.9,.166,.124],
      [1.045,.18,.134],[1.113,.144,.092],[1.143,.082,.069]],
      ([x,y,z],a,i)=>[x*(i<2?1+.2*cos(a)**2:1),y+(i<2?hem(x,z)-.64:0),z+.004*cos(8*a)])
    const opening=y=>.059+.12*abs(y-.928)+max(0,y-1.008)*.34
    sweep('vest',26,[[.786,.186,.143],[.8,.191,.147],[.918,.169,.134],[1.037,.192,.143],
      [1.103,.187,.112],[1.138,.153,.076]],([y,w,d],a,i,j)=>{
      const edge=Math.asin(opening(y)/w)
      const angle=edge+(2*PI-2*edge)*(j-1)/23
      if(j===0||j===25)return [(j?-1:1)*opening(y),y,.058]
      return [w*sin(angle),y+.021*abs(sin(angle))*(i===0?1:0),d*cos(angle)]
    })
    loft('belt',20,[[.741,.176,.137],[.748,.187,.145],[.799,.185,.144],[.806,.174,.133]])
    box('buckle',[[.733,.039,.009,0,.146],[.739,.047,.014,0,.146],[.807,.047,.014,0,.146],[.813,.039,.009,0,.146]])
    oval('skin',[0,1.177,0],[.087,.126,.083],12,4)
    for(const s of [-1,1]){
      for(const [y,z] of [[.844,.119],[.909,.115],[.974,.119]])
        oval('brass',[s*(opening(y)+.023),y,z],[.014,.015,.01],6,3)
      stem('collar',6,[[s*.021,1.013,.141,.004],[s*.054,1.064,.127,.034,.015],[s*.087,1.116,.085,.026,.016]])
    }
    // Both sides of the strap run to the gussets. The flat section turns over the shoulder.
    sweep('strap',8,[[.211,.717,.122,.85,.52,1],[.164,.773,.136,.75,.66,1],[.084,.866,.147,.75,.66,1],
      [0,.953,.152,.74,.67,1],[-.09,1.054,.141,.77,.63,1],[-.138,1.117,.091,.93,.36,.8],
      [-.144,1.143,0,1,0,0],[-.134,1.121,-.09,.96,.27,-.8],[-.088,1.04,-.137,.78,.62,-1],
      [.006,.941,-.147,.72,.69,-1],[.16,.805,-.115,.78,.62,-1],[.263,.713,-.104,.85,.52,-1]],
      ([x,y,z,u,v,f],a)=>{
        const w=.022*round(sin(a)),d=.008*round(cos(a))
        return [x+w*u,y+w*v+d*(1-abs(f)),z+d*f]
      })
    // Local u runs across the bag, d points out from the hip.
    function satchel(tag,rows){
      sweep(tag,12,rows,([h,w,t,offset=0,center=0],a)=>{
        const u=center+w*round(sin(a)),d=offset+t*round(cos(a))
        return [.246+.43*u+.903*d-.11*h,.639+h+.09*u,-.018-.903*u+.43*d+.17*h]
      })
    }
    satchel('bag',[[-.123,.112,.04],[-.11,.137,.056],[.082,.132,.058],[.112,.11,.039]])
    satchel('flap',[[.004,.108,.028,.046],[.025,.137,.035,.043],[.115,.132,.046,.019],[.127,.114,.036]])
    for(const u of [-.071,.071])
      satchel('tab',[[-.072,.013,.009,.061,u],[-.06,.021,.012,.061,u],[.038,.024,.012,.084,u],[.082,.02,.008,.073,u]])
    // A double fold dips into a point at the breast.
    const drape=([x,y,z],a)=>[x,y-.069*max(0,cos(a))**4+.012*sin(2*a),z]
    loft('scarf',22,[[1.112,.109,.136],[1.129,.142,.158],[1.176,.148,.153],[1.213,.114,.113],[1.213,.084,.081]],drape)
    loft('fold',22,[[1.142,.146,.157],[1.163,.157,.169],[1.194,.136,.141],[1.2,.115,.121]],
      ([x,y,z],a)=>drape([x,y+.023*sin(a+.6),z],a))

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.185,1.049,0])
      const arm=(tag,rows,count=12)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.148,1.07,0,.063],[.18,1.049,0,.082],[.222,1.004,0,.073],
        [.25,.951,0,.081],[.264,.932,0,.073],[.284,.902,0,.069]])
      joint('forearm'+side,[s*.279,.899,0],'arm'+side)
      arm('skin',[[.245,.961,0,.05],[.265,.93,0,.055],[.279,.899,0,.053],[.295,.868,.003,.052],
        [.312,.839,.007,.049],[.349,.772,.023,.036],[.373,.722,.031,.042,.049],[.396,.675,.039,.033,.046]])
      arm('roll',[[.254,.947,0,.072],[.266,.932,0,.084],[.281,.908,0,.081],
        [.29,.892,0,.086],[.299,.877,0,.078],[.301,.872,0,.061]])
      arm('skin',[[.367,.721,.056,.024],[.351,.689,.086,.019],[.35,.663,.094,.012]],6)
      for(let j=0;j<4;j++){
        const z=.005+.023*j,y=.599+.009*abs(j-2)+.008*max(0,1-j)
        arm('skin',[[.392,.685,z,.022,.014],[.412,y+.03,z,.018,.013],[.408,y+.006,z,.014,.011],[.401,y,z,.007]],6)
      }

      joint('leg'+side,[s*.108,.63,0])
      joint('shin'+side,[s*.13,.396,.008],'leg'+side)
      const leg=(tag,rows,count=14)=>loft(tag,count,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
        ([x,y,z],a)=>[x,y+(tag==='cuff'?.013*s*sin(a)-.006*cos(a):0),z])
      leg('shorts',[[.394,.092,.09,.129,0],[.434,.099,.101,.128,0],[.477,.111,.111,.123,.005],
        [.503,.102,.105,.12,.006],[.572,.108,.11,.11,0],[.674,.093,.103,.095,0],[.735,.078,.085,.083,0]])
      leg('cuff',[[.368,.092,.095,.126,0],[.377,.109,.11,.125,0],[.424,.108,.11,.123,0],
        [.45,.114,.113,.121,0],[.456,.097,.101,.12,0]])
      leg('skin',[[.226,.051,.053,.135,0],[.307,.061,.064,.131,0],[.352,.059,.064,.129,.005],
        [.395,.063,.068,.128,.006],[.44,.065,.067,.126,0]],12)
      leg('sock',[[.203,.059,.063,.134,0],[.262,.066,.071,.132,0],[.287,.069,.072,.131,0],[.295,.063,.067,.131,0]],10)
      // Rotate the toe out. Keep the tread flat in the bind pose.
      function boot(tag,rows){
        sweep(tag,12,rows,([y,w,d,z=0],a)=>{
          const u=w*(.74*round(sin(a))+.26*sin(a)),v=z+d*(.75*round(cos(a))+.25*cos(a))
          return [s*(.136+.19*v)+.982*u,y,.982*v-s*.19*u]
        })
      }
      boot('sole',[[0,.076,.143,.046],[.01,.085,.155,.046],[.035,.085,.155,.046],[.042,.081,.15,.046]])
      boot('boot',[[.035,.081,.15,.046],[.077,.08,.148,.046],[.103,.077,.135,.037],[.12,.074,.107,.016],
        [.147,.069,.082,0],[.192,.065,.07],[.23,.067,.072]])
      boot('welt',[[.172,.066,.073],[.182,.076,.081],[.229,.077,.08],[.24,.069,.074]])
      for(let i=0;i<3;i++){
        const y=.12+i*.032,z=[.126,.093,.086][i]
        for(const k of [-1,1])stem('lace',5,[-1,0,1].map(t=>{
          const v=z-.013*t+.009*(1-abs(t))
          return [s*(.136+.19*v)+k*t*.042,y+.017*t,.982*v-s*.19*k*t*.042,.005]
        }))
      }
    }
    joint('cloak',[0,1.116,-.136])
    loft('scarf',10,[[.993,.009,.006,-.096,-.17],[1.037,.041,.017,-.065,-.166],[1.144,.035,.024,-.029,-.122]])
    joint('head',[0,1.162,0])
    // Keep the eye sockets shallow so the upper lids read beneath the visor.
    const portrait=new Set(),dial=new Set()
    loft('face',28,[[1.191,.052,.076,0,.053],[1.205,.095,.117,0,.049],[1.239,.142,.15,0,.041],
      [1.274,.17,.17,0,.034],[1.316,.187,.181,0,.027],[1.347,.19,.184,0,.022],
      [1.376,.193,.187,0,.019],[1.406,.195,.189,0,.018],[1.449,.197,.191,0,.016],
      [1.512,.187,.181,0,.012],[1.576,.131,.15]],
      ([x,y,z])=>{
        const cheek=exp(-((abs(x)-.111)**2/.003+(y-1.319)**2/.0013))
        const eye=exp(-((abs(x)-.084)**2/.0013+(y-1.375)**2/.0012))
        const p=[x,y,z+clamp(z*9)*(.012*cheek+.009*eye)]
        if(z>.076)portrait.add(p)
        return p
      })
    oval('nose',[0,1.319,.207],[.03,.023,.026],10,4)
    oval('hair',[0,1.415,-.062],[.217,.197,.184],18,5)
    for(const s of [-1,1]){
      oval('ear',[s*.192,1.345,.024],[.042,.056,.039],10,4,([x,y,z])=>[x+s*.22*(y-1.348),y,z])
      stem('hair',5,[[s*.164,1.511,.035,.036],[s*.192,1.455,.031,.046],
        [s*.211,1.417,.01,.033],[s*.249,1.391,-.01,.004]])
      for(let i=0;i<5;i++){
        const a=1.513+i*.368,tip=1.222+.021*cos(7*a)+.011*s*sin(i)
        const lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.038,w]
        stem('hair',7,[lock(a,1.464,.158,.048),lock(a+.04,1.39,.177,.061),
          lock(a,i===0?1.354:1.319,.171,.056),lock(a-.12,i===0?1.311:tip,.176,.005)])
      }
    }
    // Separate tapered locks give the fringe its swept, asymmetric silhouette.
    for(const [x,u,y] of [[-.146,-.244,1.421],[-.095,-.175,1.428],[.035,-.058,1.458],[.11,.03,1.475],[.14,.214,1.427]]){
      const lock=(v,h,r)=>[v,h,.207-2.46*v*v,r,r*.7]
      stem('hair',8,[lock(x,1.538,.041),lock(x-.007,1.513,.053),lock((x+u)*.5,1.476,.046),lock(u,y,.004)])
    }
    for(const s of [-1,1])stem('hair',6,[[s*.155,1.521,.061,.059],[s*.175,1.431,.06,.054],[s*.176,1.342,.081,.004]])

    const slope=([x,y,z])=>[x,y+.298*z,z-.029]
    loft('cap',28,[[1.475,.216,.22],[1.522,.243,.247],[1.551,.257,.258],[1.596,.219,.227],
      [1.638,.176,.183],[1.68,.104,.117],[1.698,.036,.037]],slope)
    loft('band',24,[[1.478,.231,.236],[1.486,.247,.253],[1.534,.253,.258],[1.54,.24,.244]],slope)
    oval('cap',[0,1.702,-.015],[.033,.018,.033],10,3)
    sweep('visor',20,[[.12,.21,.009],[.205,.212,.016],[.274,.169,.014],[.318,.103,.011],[.342,.045,.006]],
      ([z,w,d],a)=>{
        const x=-w*sin(a)
        return [x,1.557-.095*(z-.23)-1.71*x*x+d*cos(a),z-.73*x*x]
      })
    sweep('compass',20,[[-.017,.043],[-.007,.055],[.01,.055],[.017,.049],[.017,.043]],
      ([d,r],a)=>{
        const p=[-r*sin(a),1.616+r*cos(a),.239+d-.29*r*cos(a)]
        if(d===.017)dial.add(p)
        return p
      })

    const brass=[[213,140,56],[.064,.026,.004],1,.58,.32,.15]
    const stitch=[215,154,86],ink=[58,28,24]
    function paint(tag,[X,y,z],n,w,b){
      const x=abs(X),a=atan2(X,z+.029),up=n[1]
      const dash=t=>sin(t*335)>.04
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([207,109,80],[255,184,130],(y-1.175)*8)
          const blush=exp(-((x-.118)**2/.0016+(y-1.317)**2/.00078))
          c=mix(c,[255,105,87],.81*blush)
          if(z>.093){
            const dx=x-.084,dy=y-1.375,u=dx/.047,v=(dy-.054*dx)/.041
            const r=hypot(u*(1+.075*v),v*(v<0?1.15:1))
            c=mix(c,[182,85,52],(1.39-r)*1.47)
            if(r<1.013){
              const q=(dx+.003)/.034,p=(dy-.001)/.037,iris=hypot(q,p)
              let eye=mix([247,237,215],[164,112,93],(v-.33)*1.1)
              if(iris<1){
                eye=mix([67,28,20],[226,130,47],.19-.71*p+.063*sin(17*atan2(q,p)))
                eye=mix(eye,ink,(iris-.79)*5.8)
                eye=mix(eye,[24,14,19],(.71-hypot(q,(p-.086)*.88))*11)
                if(hypot(Math.sign(X)*(dx+.003)+.011,dy-.015)<.0087||
                   hypot(Math.sign(X)*(dx+.003)-.011,dy+.01)<.0048)
                  return [[255,255,251],[.64,.62,.56],1,0,.19,0]
              }
              return [eye,undefined,1,0,.26,0]
            }
            if(v>-.15&&r<1.087+.145*v)c=[52,23,19]
            const brow=y-1.445+5.6*(dx-.002)**2
            if(abs(dx)<.05&&abs(brow)<.012*clamp((.053-abs(dx))/.017))c=ink
            const smile=y-1.263-3.94*x*x
            if(x<.064&&abs(smile)<.0054-.02*x||hypot(x-.061,smile)<.005)c=[112,41,26]
            else if(x<.042&&abs(smile+.011)<.005)c=mix(c,[255,209,150],.46)
            ao-=.22*exp(-(x*x/.00075+(y-1.302)**2/.00021))
          }
          ao-=.35*clamp((y-1.421)*13)+.12*clamp((x-.14)*18)
          return [c,undefined,ao,0,.63,.05]
        }
        case 'ear':return [mix([249,151,100],[186,67,39],1-hypot((x-.202)/.024,(y-1.35)/.044)),undefined,1,0,.64,.08]
        case 'nose':return [hypot(x-.014,y-1.308)<.004?[158,67,42]:[248,147,97],undefined,1,0,.56,.04]
        case 'skin':return [[247,164,112],undefined,1-.28*clamp(1-abs(y-.88)*23)-.2*clamp(1-abs(y-.368)*25),0,.6,.1]
        case 'hair':{
          const strand=sin(44*a-23*y+3*w)
          const glint=exp(-((y-1.395-.024*cos(a*5)-.008*strand)**2/.001))
          c=mix([44,18,16],[151,75,40],.36+.19*up+.082*strand+.24*glint+.22*b)
          return [c,undefined,1-.48*clamp((y-1.435-.17*z)*14),0,.54,.28]
        }
        case 'cap':{
          const h=y-.298*(z+.029)
          const seam=abs(sin(3*a))*hypot(X,z+.029)
          c=mix([26,81,58],[108,158,87],(h-1.5)*3.94+.105*cos(6*a)+.24*w)
          if(seam<.01)c=[38,88,54]
          if(abs(seam-.028)<.006&&dash(y+1.3*h))c=[163,182,106]
          ao=1-.45*clamp((1.568-h)*34)
          break
        }
        case 'visor':c=up<-.23?[27,64,43]:up<.48?[134,159,76]:[56,129,72];break
        case 'band':{
          const h=abs(y-.298*(z+.029)-1.509)
          if(abs(x-.195)<.014&&z>.075&&h<.017)return brass
          c=h>.022?ink:h>.014&&dash(.23*a)?[170,104,56]:[106,51,27]
          break
        }
        case 'compass':{
          const v=y-1.616,r=hypot(X,v),angle=atan2(X,v)
          if(r>.043||n[2]<.5)return brass
          c=r>.038||abs(sin(4*angle))<.11&&r>.028?ink:[255,230,166]
          if(abs(sin(2*angle))*r<.004&&r<.028)c=[145,89,55]
          if(abs(sin(angle-.65))*r<.008*(1-r/.037))c=v>0?[194,50,24]:[43,41,39]
          if(r<.005)return brass
          return [c,undefined,1,0,.37,.06]
        }
        case 'brass':return brass
        case 'scarf':case 'fold':{
          const f=y+.069*max(0,cos(atan2(X,z)))**4-.012*sin(2*atan2(X,z))
          c=mix([142,60,13],[227,141,42],.51+.49*up+.23*sin(124*f+24*X))
          ao=tag==='fold'?1:1-.24*clamp((f-1.128)*38)
          break
        }
        case 'vest':{
          const edge=z>0?x-opening(y):y-1.02-.54*x*x
          c=mix([89,79,39],[160,158,80],.44+.31*up+.22*w+.17*sin(42*X+3*y))
          if(abs(edge)<.007||y<.8||x>.114&&x<.173&&abs(y-.909+.6*x)<.006&&z>0)c=[72,59,28]
          if(abs(edge-.014)<.003&&dash(y+X)||abs(y-.807)<.003&&dash(X))c=[203,179,106]
          ao=1-.3*clamp((y-1.047)*11)-.23*clamp(1-abs(X+.92*(y-.95))*15)
          break
        }
        case 'linen':case 'sleeve':case 'collar':case 'roll':{
          c=mix([204,161,113],[244,219,176],.63+.34*up+.12*cos(y*85+x*53))
          if(tag==='linen'){
            if(abs(y-hem(x,z)-.018)<.003&&dash(X+z))c=[159,109,69]
            ao=1-.33*clamp(1-abs(y-.76)*21)-.22*clamp(1-abs(x-opening(y))*27)*clamp((y-.8)*12)
            if(abs(y-.989)<.005&&x<.015)c=[153,96,47]
          }
          if(tag==='roll')ao=1-.29*clamp(1-abs(y-.909-.56*(x-.28))*124)
          if(tag==='sleeve')ao=1-.31*clamp((.985-y)*21)
          break
        }
        case 'shorts':case 'cuff':{
          const h=y-.013*(x-.124)/.109+.006*z/.11
          c=tag==='cuff'?mix([65,82,104],[151,165,173],.49+.36*up+.19*sin(h*62)):
            mix([42,55,71],[94,116,133],.52+.24*up+.1*sin(56*y+32*x)+w*.29)
          if(abs(h-.439)<.004&&tag==='cuff'&&dash(X+z))c=[181,173,140]
          ao=tag==='cuff'?1:1-.29*clamp((y-.591)*15)-.28*clamp((.481-y)*33)
          break
        }
        case 'sock':c=mix([173,129,84],[255,227,174],.62+.34*cos(19*atan2(x-.132,z)));ao=1-.41*clamp((.27-y)*32);break
        case 'sole':c=y>.027?[125,77,47]:y<.016&&cos(158*z+22*x)>.28?[32,19,16]:[66,42,32];break
        case 'boot':case 'welt':{
          const u=x-.136-.19*z,v=z+.19*(x-.136)
          c=mix([79,37,24],[169,94,53],.38+.27*up+.9*v+.12*sin(81*y))
          if(tag==='welt'||v>.05&&abs(u)<.048&&y>.106)c=[102,48,27]
          if(abs(v-.126+.91*u*u)<.004&&dash(x)||tag==='welt'&&abs(y-.221)<.003&&dash(x+z))c=stitch
          ao=1-.33*clamp(1-abs(y-.174)*36)-.25*clamp((.068-y)*39)
          break
        }
        case 'lace':c=[172,105,54];break
        case 'buckle':
          if(x>.032||abs(y-.773)>.025||X<.009&&abs(y-.773)<.005)return brass
          c=[85,37,24];break
        case 'belt':c=abs(y-.773)>.022?[69,29,19]:[110,50,26];break
        case 'strap':{
          const side=abs(X+.923*(y-.952))
          c=abs(side-.022)<.004&&dash(X-y)?stitch:side>.026?[74,31,22]:[113,56,33]
          break
        }
        case 'bag':case 'flap':case 'tab':{
          const u=.43*(X-.246)-.903*(z+.018)+.201*(y-.639),h=y-.639-.09*u
          if(tag==='tab'){
            const r=abs(abs(u)-.071)
            if(abs(h-.009)<.024&&(abs(h-.009)>.015||r>.013||r<.003))return brass
            c=[78,37,23]
          }else{
            c=tag==='bag'?[116,54,30]:[150,75,40]
            const seam=min(.12-abs(u),h-(tag==='bag'?-.099:.022))
            if(abs(seam)<.003&&dash(h+u))c=stitch
            ao=1-.42*clamp((h+.04)*21)*(tag==='bag'?1:0)
          }
          break
        }
      }
      const leather=['boot','welt','belt','buckle','strap','bag','flap','tab','band'].includes(tag)
      return [c,undefined,ao,0,leather ? .5 : .82,.42]
    }
    const mesh=finish('Boy Player Explorer',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Give the eyes and compass extra pixels in Ink's atlas without scaling the mesh.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const points=face.map(i=>mesh.points[i])
      const [a,b,c]=points,n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)))
      const scale=points.every(p=>portrait.has(p)) ? 3.8 :
        n[2]>.8&&points.filter(p=>dial.has(p)).length>=2 ? 5 : 1
      normals.push(scale>1?[0,0,1]:n)
      if(scale===1)return face
      return face.map(i=>{
        if(!detail.has(i))detail.set(i,atlasPoints.push(V.mul(mesh.points[i],scale))-1)
        return detail.get(i)
      })
    })
    mesh.uvs=unwrap(atlasPoints,charts,normals,{size:1024,margin:.009}).uvs
    mesh.bakeUVs=true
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
    function influence(name,[x,y]){
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind==='head'?y-py:
        kind.endsWith('arm') ? .93*(py-y)+.37*(abs(x)-abs(px)):py-y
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
  return {id:'player_boy',name:'Boy Player Explorer',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
