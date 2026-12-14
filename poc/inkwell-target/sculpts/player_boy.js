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
    const hem=(x,z)=>.634+.016*clamp(-z*9)+.115*abs(x)*clamp(z*9)+.105*clamp(1-abs(x)/.044)*clamp(z*10)
    loft('linen',32,[[.64,.21,.16],[.658,.208,.158],[.762,.178,.132],[.9,.166,.124],
      [1.045,.18,.134],[1.113,.144,.092],[1.143,.082,.069]],
      ([x,y,z],a,i)=>[x*(i<2?1+.09*cos(a)**2:1),y+(i<2?hem(x,z)-.64:0),z+.003*cos(8*a)-(i<2?.028*clamp(1-abs(x)/.04)*clamp(z*8):0)])
    const opening=y=>.054+.22*abs(y-.927)+max(0,y-1.005)*.35
    sweep('vest',26,[[.786,.186,.143],[.8,.191,.147],[.918,.169,.134],[1.037,.192,.143],
      [1.105,.191,.114],[1.145,.17,.075]],([y,w,d],a,i,j)=>{
      const edge=Math.asin(opening(y)/w)
      const angle=edge+(2*PI-2*edge)*(j-1)/23
      if(j===0||j===25)return [(j?-1:1)*opening(y),y,.058]
      return [w*sin(angle),y+.021*abs(sin(angle))*(i===0?1:0),d*cos(angle)]
    })
    loft('belt',20,[[.741,.176,.137],[.748,.187,.145],[.799,.185,.144],[.806,.174,.133]])
    box('buckle',[[.733,.039,.009,0,.146],[.739,.047,.014,0,.146],[.807,.047,.014,0,.146],[.813,.039,.009,0,.146]])
    for(const s of [-1,1]){
      stem('brass',6,[[s*.039,.741,.16,.006],[s*.039,.805,.16,.006]])
      stem('brass',6,[[-.038,.773+s*.032,.16,.006],[.038,.773+s*.032,.16,.006]])
    }
    stem('brass',6,[[-.04,.773,.164,.004],[.003,.773,.164,.004]])
    oval('skin',[0,1.177,0],[.083,.126,.08],10,4)
    for(const s of [-1,1]){
      for(const [y,z] of [[.85,.116],[.915,.117],[.98,.117]])
        oval('brass',[s*(opening(y)+.026),y,z],[.013,.014,.01],8,3)
      stem('collar',6,[[s*.021,1.015,.13,.005],[s*.054,1.064,.121,.024,.012],[s*.087,1.116,.085,.022,.016]])
    }
    // Ease the leather over the collar, chest and belt, turning the edges in at the ribs.
    sweep('strap',8,[[.216,.705,.087,-.23],[.166,.771,.089,-.28],[.127,.815,.108,-.41],
      [.076,.867,.125,-.27],[.036,.912,.127,-.08],[0,.954,.133,0],[-.054,1.013,.134,.11],
      [-.096,1.061,.11,.33],[-.126,1.102,.092,.41],[-.147,1.136,.05,.33],
      [-.149,1.142,0,0,0],[-.14,1.131,-.055,-.27,-.65],[-.116,1.089,-.098,-.38,-1],
      [-.082,1.045,-.129,-.28,-1],[-.025,.978,-.139,-.1,-1],[.031,.917,-.135,.14,-1],
      [.087,.857,-.123,.27,-1],[.152,.786,-.095,.29,-1],
      [.225,.765,-.171,-.16,-1],[.271,.721,-.186,-.17,-1]],
      ([x,y,z,tilt,f=1],a)=>{
        const w=.022*round(sin(a)),turn=clamp((y-1.085)*18)
        const inset=f>0?.004+.009*clamp((y-1)*15):0
        const d=.011*round(cos(a))-inset*max(0,-cos(a))
        return [x+w*(.746+.254*turn),y+w*.666*(1-turn)+d*(1-abs(f)),z+d*f+w*tilt]
      })
    // Local u runs across the bag, d points out from the hip.
    function satchel(tag,rows){
      sweep(tag,12,rows,([h,w,t,offset=0],a)=>{
        const u=w*round(sin(a)),d=offset+t*round(cos(a))
        return [.255+.23*u+.973*d-.147*h,.655+h+.083*u,-.049-.973*u+.23*d+.15*h]
      })
    }
    satchel('bag',[[-.123,.112,.04],[-.11,.14,.056],[.082,.138,.058],[.112,.121,.039]])
    satchel('flap',[[.004,.108,.028,.046],[.025,.137,.035,.043],[.115,.132,.046,.019],[.127,.114,.036]])
    satchel('tab',[[-.072,.012,.009,.061],[-.061,.022,.012,.061],[.035,.024,.012,.084],[.06,.021,.009,.073]])
    satchel('clasp',[[-.012,.029,.009,.089],[.037,.029,.009,.092]])
    for(const s of [-1,1]){
      const x=.244+s*.032,z=s>0?-.184:.097
      stem('tab',6,[[x+.014,.672,z,.024,.017],[x,.732,z+.003,.022,.015]])
      stem('brass',6,[[x-.019,.722,z-s*.011,.006],[x+.019,.737,z-s*.011,.006]])
    }
    // A double fold dips into a point at the breast.
    const drape=([x,y,z],a)=>[x,y-.013-.062*max(0,cos(a))**2.5+.006*sin(2*a)+.005*max(0,-cos(a)),z]
    loft('scarf',22,[[1.112,.109,.136],[1.129,.142,.158],[1.176,.148,.153],[1.211,.122,.121],[1.208,.084,.085]],drape)
    loft('fold',22,[[1.139,.138,.153],[1.152,.149,.163],[1.174,.146,.161],[1.19,.136,.146],[1.195,.112,.114]],
      ([x,y,z],a)=>drape([x,y+.014*sin(a+.6),z],a))

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.185,1.049,0])
      const arm=(tag,rows,count=12)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.144,1.082,0,.06],[.167,1.068,0,.074],[.19,1.045,0,.081],[.222,1.004,0,.073],
        [.25,.951,0,.081],[.264,.932,0,.073],[.284,.902,0,.069]])
      joint('forearm'+side,[s*.279,.899,0],'arm'+side)
      arm('skin',[[.245,.961,0,.05],[.265,.93,0,.055],[.279,.899,0,.053],[.295,.868,.003,.052],
        [.312,.839,.007,.046],[.355,.767,.025,.034],[.377,.732,.033,.037,.045],
        [.392,.704,.038,.038,.052],[.401,.678,.041,.03,.05],[.408,.651,.041,.017,.04]])
      bind('arm'+side)
      arm('roll',[[.254,.947,0,.072],[.266,.932,0,.084],[.281,.908,0,.081],
        [.29,.892,0,.086],[.299,.877,0,.078],[.301,.872,0,.061]])
      bind('forearm'+side)
      arm('skin',[[.375,.721,.055,.024],[.364,.693,.074,.02],[.36,.655,.084,.016],[.364,.645,.087,.009]],8)
      for(let j=0;j<4;j++){
        const z=.003+.024*j,y=.59+.007*abs(j-2)+.009*max(0,1-j),x=.441-.006*j
        arm('skin',[[.393,.701,z,.02,.014],[.411-.002*j,.662,z,.019,.014],[x-.006,y+.032,z,.016,.012],
          [x-.003,y+.008,z,.012,.011],[x-.008,y,z,.007]],7)
      }

      joint('leg'+side,[s*.108,.63,0])
      joint('shin'+side,[s*.13,.396,.008],'leg'+side)
      const leg=(tag,rows,count=14)=>loft(tag,count,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
        ([x,y,z],a)=>[x,y+(tag==='cuff'?.009*s*sin(a)-.006*cos(a)+.005*cos(a*3+y*35):0),z])
      leg('shorts',[[.394,.092,.09,.129,0],[.434,.099,.101,.128,0],[.474,.108,.114,.122,.005],
        [.501,.106,.109,.115,.006],[.572,.107,.115,.105,0],[.661,.098,.099,.083,0],[.735,.088,.087,.074,0]])
      leg('cuff',[[.36,.092,.095,.123,0],[.369,.109,.111,.12,0],[.39,.111,.114,.12,0],[.419,.108,.11,.12,0],
        [.45,.113,.113,.122,0],[.456,.097,.101,.12,0]])
      leg('skin',[[.226,.051,.053,.135,0],[.307,.061,.064,.131,0],[.352,.059,.064,.129,.005],
        [.395,.063,.068,.128,.006],[.44,.065,.067,.126,0]],12)
      leg('sock',[[.203,.059,.063,.134,0],[.262,.066,.071,.132,0],[.287,.069,.072,.131,0],[.295,.063,.067,.131,0]],10)
      // Rotate the toe out. Keep the tread flat in the bind pose.
      const shoe=(u,y,v)=>[s*(.128+.267*v)+.964*u,y,.964*v-s*.267*u]
      function boot(tag,rows){
        sweep(tag,12,rows,([y,w,d,z=0],a)=>{
          const u=w*(.35*round(sin(a))+.65*sin(a)),v=z+d*(.39*round(cos(a))+.61*cos(a))
          const arch=tag==='sole'?.014*clamp(1-abs(v-.046)*19)*clamp((.035-y)*40):0
          return shoe(u,y+arch,v)
        })
      }
      boot('sole',[[0,.076,.143,.046],[.01,.085,.155,.046],[.035,.085,.155,.046],[.042,.081,.15,.046]])
      boot('boot',[[.035,.081,.15,.046],[.064,.082,.149,.046],[.087,.079,.145,.044],[.105,.074,.13,.035],[.12,.074,.107,.016],
        [.147,.069,.082,0],[.192,.065,.07],[.23,.067,.072]])
      boot('welt',[[.172,.066,.073],[.182,.076,.081],[.229,.077,.08],[.24,.069,.074]])
      boot('tongue',[[.105,.059,.032,.108],[.145,.053,.025,.068],[.229,.053,.022,.066],[.249,.032,.013,.071]])
      const throat=[.13,.091,.081,.081,.081]
      for(let i=0;i<throat.length;i++){
        const y=.111+i*.026
        for(const k of [-1,1]){
          oval('eyelet',shoe(k*.04,y,throat[i]),[.009,.009,.007],5,2)
          if(i>0)stem('lace',5,[0,.5,1].map(t=>{
            const v=throat[i-1]*(1-t)+throat[i]*t+.018*sin(PI*t)
            return [...shoe(k*(2*t-1)*.04,y+.026*(t-1)+.002*(2*t-1),v),.0046]
          }))
        }
      }
    }
    joint('cloak',[0,1.116,-.136])
    loft('scarf',12,[[1.121,.038,.009,-.033,-.122],[1.145,.06,.02,0,-.131],[1.158,.042,.02,.03,-.121]])
    joint('head',[0,1.162,0])
    // The brow and cheek pads frame a recessed socket. The eye follows the turn of the cheek.
    const portrait=new Set(),dial=new Set(),eyes=new Set()
    const pad=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2))
    const front=x=>.018+.19*Math.sqrt(max(0,1-(x/.194)**2))
    loft('face',40,[[1.193,.038,.068,0,.082],[1.2,.066,.099,0,.068],[1.213,.091,.121,0,.056],
      [1.235,.122,.148,0,.044],[1.262,.151,.168,0,.033],[1.295,.174,.176,0,.028],
      [1.32,.182,.182,0,.024],[1.342,.186,.187,0,.018],[1.36,.189,.189,0,.017],
      [1.38,.192,.19,0,.016],[1.405,.194,.19,0,.017],[1.424,.195,.19,0,.018],
      [1.446,.197,.191,0,.016],[1.49,.195,.187,0,.011],[1.55,.168,.168]],
      ([x,y,z])=>{
        const dx=abs(x)-.086
        const relief=.013*pad(dx-.022,y-1.317,.057,.038)-.016*pad(dx,y-1.375,.044,.036)
          +.009*pad(dx,y-1.437,.059,.021)+.009*pad(x,y-1.345,.022,.045)+.008*pad(x,y-1.262,.057,.016)
        const p=[x,y,z+clamp(z*8)*relief]
        if(z>.08)portrait.add(p)
        return p
      })
    loft('nose',14,[[1.299,.012,.01,0,.201],[1.305,.023,.017,0,.207],[1.316,.03,.026,0,.21],
      [1.328,.027,.023,0,.21],[1.343,.017,.014,0,.207],[1.374,.012,.008,0,.199]])
    oval('hair',[0,1.43,-.044],[.201,.19,.19],16,5)
    for(const s of [-1,1]){
      const lid=a=>{
        const u=-sin(a),v=cos(a)
        return [.043*u,(v>0?.038:.029)*v+.002*s*u]
      }
      sweep('eye',24,[[.83,-.031],[1.05,-.012],[1,-.002],[.82,.002],[.55,.005],[.26,.007]],
        ([r,d],a)=>{
          const [u,v]=lid(a),x=s*.086+r*u
          const p=[x,1.375+r*v,front(x)+d]
          eyes.add(p)
          return p
        })
      stem('lash',6,Array.from({length:13},(_,i)=>{
        const a=-s*(i-6)*.283,[u,v]=lid(a),x=s*.086+u
        return [x,1.375+v,front(x)-.001,.001+.0056*max(0,cos(a+.25*s))**.5]
      }))
      stem('brow',8,[[.037,1.435,.006],[.044,1.439,.011],[.067,1.446,.012],
        [.091,1.448,.012],[.116,1.444,.009],[.137,1.432,.002]].map(([x,y,r])=>[s*x,y,front(x)+.006,r,r*.78]))
      oval('ear',[s*.19,1.343,.022],[.039,.056,.05],12,6,([x,y,z])=>{
        const bowl=pad(y-1.349,z-.022,.026,.023)
        return [x+s*(.24*(y-1.343)-.03*bowl),y,z]
      })
      // Stagger the nape and the shorter locks over it.
      for(let i=0;i<5;i++){
        const a=1.84+i*.29,tip=i===0?1.305:1.226+.013*cos(6*a)+.007*s*sin(i)
        const lock=(angle,y,r,w)=>[s*r*sin(angle)*(1-.15*clamp((1.41-y)*7)),y,r*cos(angle)-.026,w,w*.83]
        stem('hair',8,[lock(a,1.45,.15,.048),lock(a+.04,1.389,.168,.063),
          lock(a+.08,1.348,.167,.055),lock(a+.07,tip+.048,.162,.043),
          lock(a+.01,tip+.017,.163,.021),lock(a-.06,tip,.178,.005)])
        const b=a-(i===0?.26:.095)
        stem('hair',8,[lock(b,1.48,.17,.041),lock(b,1.418,.184,.056),
          lock(b+.06,i===0?1.403:1.369,.193,.046),lock(b+.12,i===0?1.389:1.337,.199,.027),
          lock(b+(i===0?.4:.01),i===0?1.362:1.3+.021*sin(i*4),.211,.005)])
      }
      stem('hair',9,[[s*.165,1.506,.066,.049],[s*.179,1.446,.051,.053],
        [s*.178,1.396,.077,.032],[s*.164,1.326,.098,.005]])
    }
    // Lay the roots under the band and turn the temple tips out above the ears.
    for(const s of [-1,1]){
      stem('hair',10,[[s*.121,1.49,.102,.029],[s*.151,1.47,.103,.039],
        [s*.175,1.445,.103,.039],[s*.199,1.425,.095,.025],
        [s*.226,1.415,.079,.014],[s*.246,1.42,.065,.004]])
    }
    for(const [x,u,y,bend] of [[-.041,-.164,1.422,-.016],[.085,.151,1.447,.005],
      [.082,.028,1.464,.017],[.025,-.052,1.436,.018]]){
      const lock=(t,h,w,d)=>{
        const v=x+(u-x)*t+bend*sin(PI*t)
        return [v,h,.194-2.57*v*v+.022*sin(PI*t),w,d]
      }
      stem('hair',8,[lock(0,1.537,.04,.019),lock(.15,1.526,.048,.026),lock(.39,1.507,.045,.031),
        lock(.68,y+.029,.026,.027),lock(.9,y+.009,.012,.016),lock(1,y,.004,.004)])
    }

    const crown=h=>clamp((h-1.518)/.177)
    const slope=([x,h,z])=>[x,h+.006+(.425-.2*crown(h))*z,z-.023-.052*crown(h)]
    loft('cap',36,[[1.478,.209,.221],[1.506,.23,.232],[1.533,.237,.242],[1.554,.235,.24],
      [1.588,.217,.223],[1.62,.194,.206],[1.646,.168,.181],[1.668,.123,.13],[1.686,.067,.073],[1.695,.024,.026]],
      ([x,y,z],a)=>{
        const f=1-.025*max(0,cos(6*a))**8
        return slope([x*f,y,z*f])
      })
    loft('band',30,[[1.461,.219,.231],[1.468,.23,.246],[1.51,.235,.251],[1.518,.228,.242]],slope)
    for(const s of [-1,1])oval('brass',[s*.194,1.556,.117],[.014,.015,.014],8,4)
    oval('cap',[0,1.702,-.066],[.033,.018,.033],12,4)
    sweep('visor',12,Array.from({length:19},(_,i)=>i/9-1),(t,a)=>{
      const x=.205*t,depth=.078-.068*t*t
      return [x,1.582-.089*t*t+.014*round(cos(a))-.011*sin(a),.248-.135*t*t+depth*round(sin(a))]
    })
    sweep('compass',28,[[-.025,.041],[-.009,.052],[.006,.052],[.013,.047],[.013,.042],[.009,.04]],
      ([d,r],a)=>{
        const p=[-r*sin(a),1.643+r*cos(a),.214+d-.59*r*cos(a)]
        if(d===.009)dial.add(p)
        return p
      })

    const brass=[[185,134,75],[.01,.005,.001],1,.56,.42,.12]
    const stitch=[144,92,56],ink=[58,28,24]
    function paint(tag,[X,y,z],n,w,b){
      const x=abs(X),a=atan2(X,z+.023),up=n[1]
      const dash=t=>sin(t*335)>.04
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([218,137,100],[255,188,141],(y-1.173)*7)
          c=mix(c,[246,132,106],.46*pad(x-.116,y-1.316,.062,.04))
          if(z>.093){
            const r=hypot((x-.086)/.046,(y-1.375)/.04)
            c=mix(c,[170,86,59],.56*clamp((1.45-r)*2))
            c=mix(c,[255,216,162],.6*pad(x,y-1.34,.014,.028))
            const smile=y-1.262-3.4*x*x
            c=mix(c,[255,213,165],.64*pad(x,smile+.01,.046,.006))
            c=mix(c,[160,77,53],clamp((.0036-abs(smile))*540)*clamp((.063-x)*240))
            c=mix(c,[158,78,54],pad(x-.059,smile,.005,.005))
            ao-=.19*pad(x,y-1.302,.029,.014)
          }
          ao-=.26*clamp((y-1.423)*13)+.1*clamp((x-.14)*18)
          return [c,undefined,ao,0,.7,.12]
        }
        case 'eye':{
          const u=(X-Math.sign(X)*.081)/.029,v=(y-1.375)/.032,r=hypot(u,v)
          c=mix([255,247,234],[172,133,115],(v-.24)*.83)
          if(r<1){
            c=mix([63,30,19],[218,138,63],.31-.67*v+.045*sin(24*atan2(u,v)))
            c=mix(c,[48,24,18],(r-.77)*5.2)
            c=mix(c,[26,14,13],(.65-hypot(u,(v-.062)*.94))*18)
            if(hypot(u+.32,v-.39)<.163||hypot(u-.38,v+.36)<.091)
              return [[255,255,252],[.6,.58,.56],1,0,.18,0]
          }
          return [c,undefined,1,0,.28,0]
        }
        case 'lash':return [[53,24,16],undefined,1,0,.62,.06]
        case 'brow':return [[80,41,27],undefined,1,0,.68,.16]
        case 'ear':return [mix([249,166,120],[185,82,52],pad(x-.205,y-1.35,.02,.035)*.46+.73*pad(z-.022,y-1.349,.021,.027)),undefined,1,0,.64,.1]
        case 'nose':{
          c=mix([253,179,129],[233,130,90],.7*pad(x,y-1.313,.036,.014))
          c=mix(c,[178,89,57],pad(x-.014,y-1.307,.005,.003))
          return [c,undefined,1,0,.58,.1]
        }
        case 'skin':return [[248,176,125],undefined,1-.31*clamp((y-1.08)*10)-.26*clamp(1-abs(y-.88)*23)-.2*clamp(1-abs(y-.368)*25),0,.65,.12]
        case 'hair':{
          const strand=sin(44*a-23*y+3*w)
          const glint=exp(-((y-1.395-.024*cos(a*5)-.008*strand)**2/.001))
          c=mix([46,24,18],[136,73,42],.36+.19*up+.04*strand+.16*glint+.11*b)
          return [c,undefined,1-.48*clamp((y-1.435-.17*z)*14),0,.63,.22]
        }
        case 'cap':{
          const h=y-.006-.425*(z+.023)
          const center=z+.023+.052*crown(h)
          const seam=abs(sin(3*atan2(X,center)))*hypot(X,center)
          c=mix([46,83,57],[104,137,83],(h-1.5)*3.94+.105*cos(6*a)+.24*w)
          if(seam<.008)c=[42,83,52]
          if(abs(seam-.028)<.006&&dash(y+1.3*h))c=[114,142,85]
          ao=1-.22*clamp((1.56-h)*32)
          break
        }
        case 'visor':c=up<-.23?[27,64,43]:up<.48?[106,134,74]:[72,113,64];break
        case 'band':{
          const h=abs(y-.425*(z+.023)-1.496)
          c=h>.019?ink:h>.014&&dash(.23*a)?stitch:[108,61,39]
          break
        }
        case 'compass':{
          const v=y-1.643,r=hypot(X,v),angle=atan2(X,v)
          if(r>.04||n[2]<.5)return brass
          c=r>.038||abs(sin(4*angle))<.11&&r>.028?ink:[255,239,197]
          if(abs(sin(2*angle))*r<.004&&r<.028)c=[145,89,55]
          if(abs(sin(angle-.65))*r<.008*(1-r/.037))c=v>0?[194,50,24]:[43,41,39]
          if(r<.005)return brass
          return [c,undefined,1,0,.37,.06]
        }
        case 'brass':case 'eyelet':return brass
        case 'scarf':case 'fold':{
          const f=y+.062*max(0,cos(atan2(X,z)))**2.5-.006*sin(2*atan2(X,z))
          c=mix([154,80,30],[221,151,62],.51+.41*up+.18*sin(145*f+22*X)+.075*sin(250*f+31*X))
          ao=tag==='fold'?1:1-.23*clamp((f-1.119)*39)-.25*clamp((.136-hypot(x,z))*19)
          break
        }
        case 'vest':{
          const edge=z>0?x-opening(y):y-1.02-.54*x*x
          c=mix([83,76,41],[147,143,83],.44+.31*up+.22*w+.17*sin(42*X+3*y))
          if(abs(edge)<.004||abs(edge-.014)<.002||y<.798||x>.114&&x<.173&&abs(y-.909+.6*x)<.004&&z>0)c=[69,58,30]
          if(abs(edge-.009)<.002&&dash(y+X)||abs(y-.805)<.002&&dash(X))c=[87,72,39]
          ao=1-.3*clamp((y-1.047)*11)-.23*clamp(1-abs(X+.92*(y-.95))*15)
          break
        }
        case 'linen':case 'sleeve':case 'collar':case 'roll':{
          c=mix([187,157,121],[242,223,190],.63+.34*up+.15*cos(y*85+x*53)+.085*sin(y*133-x*74))
          if(tag==='linen'){
            if(abs(y-hem(x,z)-.016)<.002||abs(x-.059+.36*(y-.634))<.002&&z>.106&&y<.75)c=[181,148,112]
            ao=1-.33*clamp(1-abs(y-.76)*21)-.22*clamp(1-abs(x-opening(y))*27)*clamp((y-.8)*12)
            if(abs(y-.995)<.005&&x<.015||abs(y-1.008-1.5*x)<.004&&x<.024)c=[137,87,49]
          }
          if(tag==='roll')ao=1-.29*clamp(1-abs(y-.909-.58*(x-.28))*124)
          if(tag==='sleeve')ao=1-.31*clamp((.985-y)*21)
          break
        }
        case 'shorts':case 'cuff':{
          const h=y-.009*(x-.124)/.109+.006*z/.11
          c=tag==='cuff'?mix([67,83,98],[139,153,163],.49+.36*up+.19*sin(h*62)):
            mix([53,66,80],[103,122,137],.52+.24*up+.1*sin(56*y+32*x)+w*.29)
          if(tag==='shorts'){
            const crease=y-.574+.26*x
            c=mix(c,[42,54,62],.34*pad(x-.059,crease,.062,.009))
            c=mix(c,[127,138,146],.29*pad(x-.088,crease+.017,.077,.014))
          }else if(abs(x-.12)<.002&&z<0)c=[72,82,89]
          ao=tag==='cuff'?1-.18*pad(h-.43,x-.16,.008,.099):1-.23*clamp((y-.586)*15)-.23*clamp((.481-y)*33)
          if(x<.004&&y>.552)c=[48,55,62]
          break
        }
        case 'sock':c=mix([165,133,97],[241,215,178],.62+.23*cos(19*atan2(x-.132,z)));ao=1-.41*clamp((.27-y)*32);break
        case 'sole':c=y>.027?[125,77,47]:y<.016&&cos(158*z+22*x)>.28?[32,19,16]:[66,42,32];break
        case 'boot':case 'welt':case 'tongue':{
          const u=.964*(x-.128)-.267*z,v=.964*z+.267*(x-.128)
          c=mix([78,42,28],[151,90,57],.38+.27*up+.9*v+.12*sin(81*y))
          if(tag==='welt'||tag==='tongue'||v>.05&&abs(u)<.048&&y>.106)c=[97,53,33]
          if(abs(v-.126+.91*u*u)<.003||tag==='welt'&&abs(y-.221)<.002&&dash(x+z))c=[82,42,28]
          ao=1-.33*clamp(1-abs(y-.174)*36)-.25*clamp((.068-y)*39)
          break
        }
        case 'lace':c=[133,86,53];break
        case 'buckle':
          if(x>.032||abs(y-.773)>.025||X<.009&&abs(y-.773)<.005)return brass
          c=[91,46,28];break
        case 'belt':c=abs(y-.773)>.022||hypot(x-.069,y-.773)<.006?[67,32,23]:[105,54,34];break
        case 'strap':{
          const side=abs(X+.87*(y-.954))
          c=abs(side-.022)<.0025&&dash(X-y)?stitch:side>.026?[83,41,28]:[115,63,41]
          break
        }
        case 'bag':case 'flap':case 'tab':case 'clasp':{
          const u=.23*(X-.255)-.973*(z+.049)+.18*(y-.655),h=y-.655-.083*u
          if(tag==='clasp'&&(abs(h-.012)>.015||abs(u)>.02||abs(u)<.003))return brass
          if(tag==='tab'||tag==='clasp'){
            c=[78,37,23]
          }else{
            c=tag==='bag'?[108,61,39]:[128,71,44]
            const seam=min(.12-abs(u),h-(tag==='bag'?-.099:.022))
            if(abs(seam)<.003&&dash(h+u))c=stitch
            ao=1-.42*clamp((h+.04)*21)*(tag==='bag'?1:0)
          }
          break
        }
      }
      const leather=['boot','welt','belt','buckle','strap','bag','flap','tab','band'].includes(tag)
      return [c,undefined,ao,0,leather ? .59 : .82,.49]
    }
    const mesh=finish('Boy Player Explorer',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Give the eyes and compass extra pixels in Ink's atlas without scaling the mesh.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const points=face.map(i=>mesh.points[i])
      const [a,b,c]=points,n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)))
      const scale=points.every(p=>eyes.has(p)) && n[2]>.35 ? 5 :
        points.every(p=>portrait.has(p)) ? 2 :
        n[2]>.8&&points.filter(p=>dial.has(p)).length>=2 ? 5 : 1
      normals.push(scale>1?[0,0,1]:n)
      if(scale===1)return face
      return face.map(i=>{
        if(!detail.has(i))detail.set(i,atlasPoints.push(V.mul(mesh.points[i],scale))-1)
        return detail.get(i)
      })
    })
    mesh.uvs=unwrap(atlasPoints,charts,normals,{size:2048,margin:.004}).uvs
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
      arm:[-.068,.082],forearm:[-.06,.069],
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
