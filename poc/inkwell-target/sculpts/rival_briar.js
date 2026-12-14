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
    const opening=y=>.066-.09*(y-.8)
    const hem=x=>.788+.16*x
    oval('skin',[0,1.126,0],[.069,.105,.07],8,4)
    loft('shirt',20,[[.716,.145,.103],[.776,.155,.111],[.823,.143,.107],
      [.945,.152,.119],[1.045,.165,.102],[1.09,.08,.076]],
      ([x,y,z],a)=>[x,y,z+.006*sin(6*a+19*y)])
    // Pull the centre of the vest in to expose the linen between the plackets.
    loft('vest',40,[[.788,.155,.122],[.799,.168,.133],[.923,.159,.135],
      [1,.171,.134],[1.078,.162,.106],[1.111,.081,.083]],([x,y,z],a,i)=>{
      const edge=opening(y)
      if(z>0&&abs(x)<.1&&i<5){
        // Leave room for the bottom cap inside the folded placket.
        if(cos(a)>.98)return [sign(x)*edge*.53,y+(i<2?.16*edge:0),z-.05]
        if(cos(a)>.95)x=sign(x)*edge
      }
      return [x,y+(i<2?.16*abs(x):i===4?-.085*abs(x):0),z]
    })
    loft('belt',24,[[.694,.165,.128],[.704,.169,.131],[.77,.158,.122],[.78,.149,.117]])
    for(const s of [-1,1]){
      loft(s>0?'sling':'strap',18,[[.669,.184,.129],[.707,.176,.128]],([x,y,z],a)=>
        [x*(1+.022*s),y+.031*s*sin(2*a),z*(1+.03*s)])
      for(const k of [-1,1])stem('keeper',5,[[.092*s,.698,.111*k,.013,.009],[.087*s,.775,.106*k,.013,.009]])
      const y=s>0?.765:.708
      stem('brass',8,[[-.038,y,.13,.007],[.038,y,.13,.007]])
      stem('brass',8,[[s*.038,.706,.13,.007],[s*.038,.768,.13,.007]])
      oval('brass',[s*.117,.977,.097],[.01,.01,.009],8,4)
    }
    stem('brass',8,[[-.038,.737,.135,.006],[.007,.737,.135,.006]])
    for(const y of [.86,.918,.977])oval('brass',[opening(y)+.013,y,.124],[.01,.011,.008],8,4)

    const bag=([u,v,d])=>[.193+.72*u+.694*d+.17*(v-.655),v-.12*u,.048-.694*u+.72*d]
    const pouch=(tag,rows)=>sweep(tag,12,rows,([y,w,d,offset=0],a)=>
      bag([w*square(sin(a)),y,offset+d*square(cos(a))]))
    pouch('bag',[[.577,.047,.038],[.588,.06,.046],[.707,.06,.044],[.719,.053,.036]])
    pouch('flap',[[.651,.046,.016,.042],[.664,.06,.023,.04],[.718,.062,.043,.017],[.731,.053,.038]])
    stem('keeper',6,[[...bag([0,.612,.048]),.014,.008],[...bag([0,.677,.066]),.014,.009]])
    oval('brass',bag([0,.666,.073]),[.01,.011,.01],6,3)
    stem('keeper',6,[[-.15,.72,.075,.015],[-.19,.661,.099,.013]])
    oval('orb',[-.196,.645,.11],[.057,.057,.057],20,10)
    oval('stud',[-.219,.653,.158],[.023,.023,.015],17,6)

    // The lower ring falls to a point on the breastbone.
    loft('scarf',32,[[1.061,.112,.13],[1.075,.131,.146],[1.114,.134,.147],[1.146,.103,.102]],
      ([x,y,z],a,i)=>[x,y-[.108,.102,.054,.027][i]*max(0,1-abs(sin(a)))**1.35*clamp(z*9)+.011*sin(2*a),z])
    loft('fold',28,[[1.084,.11,.126],[1.103,.128,.14],[1.141,.122,.126],[1.158,.095,.088]],
      ([x,y,z],a)=>[x,y-.039*cos(a)-.019*sin(a*2),z])
    oval('knot',[.116,1.119,-.071],[.041,.042,.044],12,6)
    joint('cloak',[.12,1.117,-.073])
    for(const s of [-1,1])stem('tail',10,[[.123,1.12+s*.006,-.075,.016,.012],[.158,1.122+s*.018,-.084,.031,.015],
      [.198,1.125+s*.032,-.091,.021,.013],[.236,1.142+s*.037,-.097,.003,.002]])

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.151,1.031,0])
      const arm=(tag,rows,count=12)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.135,1.052,0,.031],[.16,1.024,0,.057],[.189,.955,0,.062],
        [.209,.932,0,.068],[.215,.917,0,.056],[.226,.899,0,.063],[.244,.876,0,.054]])
      arm('roll',[[.21,.924,0,.055],[.218,.916,0,.073],[.243,.876,0,.072],[.249,.862,0,.055]],12)
      joint('forearm'+side,[s*.256,.848,0],'arm'+side)
      arm('skin',[[.23,.894,0,.048],[.248,.862,0,.047],[.258,.845,.001,.047],
        [.273,.824,.004,.046],[.296,.791,.009,.043],[.332,.743,.019,.033]])
      arm('glove',[[.315,.757,.016,.038],[.345,.715,.024,.036,.04],[.363,.684,.028,.038,.052],
        [.379,.652,.032,.034,.055],[.386,.632,.033,.029,.052]],10)
      arm('band',[[.309,.771,.014,.042],[.313,.765,.015,.047],[.335,.732,.021,.045],[.338,.727,.022,.038]],12)
      arm('glove',[[.354,.702,.046,.022],[.345,.681,.067,.025],[.34,.662,.077,.022],[.338,.641,.082,.018]],8)
      arm('skin',[[.339,.652,.08,.016],[.337,.635,.084,.016],[.338,.619,.085,.015],
        [.341,.61,.085,.012],[.344,.605,.084,.006]],8)
      for(let j=0;j<4;j++){
        const z=-.004+.025*j,y=.559+.006*(j-2)**2,x=.431-.011*j
        arm('skin',[[.389-.005*j,.65,z,.017,.014],[x-.015,.616,z,.016,.013],
          [x,y+.021,z,.014,.012],[x+.002,y+.009,z,.013,.011],[x,y,z,.007,.006]],7)
      }

      joint('leg'+side,[s*.089,.659,0])
      const leg=(tag,rows,count=14)=>loft(tag,count,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
        ([x,y,z],a)=>{
          if(tag==='shorts'){
            // Form a single oval waist above the inseam.
            const t=clamp((y-.54)*12),u=s*sin(a)
            const hip=(y>.66?.166:.188)*max(0,(u+.865)/1.865)
            const depth=(y>.66?.114:.121)*Math.sqrt(max(0,1-(hip/.19)**2))
            return [x*(1-t)+s*(hip-.001)*t,y+.013*u*(1-t),
              z*(1-t)+(abs(cos(a))<.01?0:sign(z)*depth*t)]
          }
          return [x+s*.2*max(z,0),y+(tag==='cuff'?.009*sin(a*s-.6):0),z]
        })
      leg('shorts',[[.481,.089,.099,.105,0],[.489,.1,.111,.105,0],[.531,.101,.11,.104,0],
        [.539,.094,.1,.104,0],[.627,.098,.102,.093,0],[.706,.081,.083,.081,0]],16)
      joint('shin'+side,[s*.109,.372,.007],'leg'+side)
      leg('tights',[[.237,.055,.058,.117,0],[.302,.062,.064,.114,-.005],[.35,.057,.062,.111,.003],
        [.372,.059,.065,.109,.007],[.401,.062,.065,.107,.006],[.504,.077,.08,.103,0]])
      leg('sole',[[0,.073,.12,.128,.044],[.007,.078,.126,.128,.044],[.029,.079,.127,.128,.044],[.036,.072,.12,.128,.044]],16)
      leg('boot',[[.029,.076,.123,.128,.044],[.063,.077,.125,.128,.044],[.092,.072,.114,.127,.037],
        [.109,.065,.093,.126,.023],[.15,.057,.066,.123,.001],[.21,.064,.068,.12,0],[.284,.069,.072,.116,0]],16)
      leg('cuff',[[.213,.065,.071,.12,0],[.222,.081,.084,.12,0],[.276,.079,.081,.117,0],[.288,.067,.072,.117,0]])
      for(const [y,z,dz] of [[.099,.141,.04],[.127,.099,.027],[.156,.069,0],[.185,.067,-.002]]){
        for(const k of [-1,1])arm('lace',[[.122+.2*z-.029*k,y,.9*z,.005],[.122+.2*z,y+.014,z-.55*dz+.005,.005],
          [.122+.2*(z-dz)+.03*k,y+.028,.91*(z-dz),.0045]],4)
      }
    }

    joint('head',[0,1.147,0])
    const eyeX=.083,eyeY=1.317
    bind('portrait')
    sweep('face',52,[[1.141,.025,.046,0,.106],[1.149,.063,.091,0,.081],[1.165,.097,.125,0,.058],
      [1.187,.129,.15,0,.046],[1.208,.151,.165,0,.042],[1.227,.165,.173,0,.032],
      [1.24,.172,.177,0,.027],[1.249,.176,.179,0,.025],[1.258,.18,.18,0,.024],
      [1.267,.183,.181,0,.022],[1.281,.186,.182,0,.02],[1.297,.188,.184,0,.017],
      [1.316,.189,.185,0,.016],[1.335,.19,.188,0,.015],[1.353,.191,.19,0,.014],
      [1.371,.192,.191,0,.014],[1.405,.192,.192,0,.012],[1.454,.185,.184,0,.009],
      [1.521,.152,.147],[1.561,.096,.094]],([y,width,depth,,centre=0],a)=>{
        // Keep the rings aligned and concentrate samples at the nose.
        const angle=a-.48*sin(a),x=width*sin(angle),z=centre+depth*cos(angle)
        const cheek=.012*bell((abs(x)-.112)/.061)*bell((y-1.257)/.041)
        const socket=hypot((abs(x)-eyeX)/.058,(y-eyeY)/.043)
        const eye=.013*bell(socket/.81)-.005*bell((socket-1)/.36)
        const nose=.016*bell(x/.024)*bell((y-1.255)/.018)+.006*bell(x/.019)*bell((y-1.271)/.038)
        return [x,y,z+clamp(z*9)*(cheek+eye+nose)]
      })
    bind('head')
    for(const s of [-1,1]){
      oval('ear',[s*.184,1.286,.003],[.037,.052,.035],12,6)
      stem('brow',8,[[.039*s,1.371,.2,.004],[.048*s,1.376,.198,.01],[.074*s,1.387+s*.003,.19,.011],
        [.096*s,1.391+s*.004,.178,.009],[.117*s,1.388+s*.004,.163,.006],[.14*s,1.375,.143,.002]])
    }
    // Sweep shallow ridges over a rounded crown into the hair tie.
    loft('crown',36,[[1.163,.066,.077,0,-.046],[1.19,.122,.125,0,-.048],[1.23,.164,.17,0,-.042],
      [1.286,.191,.204,0,-.038],[1.354,.208,.229,0,-.033],[1.416,.22,.238,0,-.028],
      [1.474,.217,.225,0,-.023],[1.523,.2,.203,0,-.021],[1.563,.166,.176,0,-.023],
      [1.588,.124,.134,0,-.025],[1.605,.077,.087,0,-.025],[1.613,.029,.037,0,-.025]],([x,y,z],a,i)=>{
        const lift=clamp(.27+.96*cos(a))**2
        const wave=.005*cos(12*a+17*y)*sin(PI*i/11)
        return [x+wave*sin(a),y+lift*[.3,.28,.251,.209,.163,.114,.079,.051,.026,.011,.004,0][i],z+wave*cos(a)]
      })
    // Store the transported frame with each lock so the brush strokes follow its bend.
    function lock(controls,count=10) {
      // Catmull-Rom midpoints smooth the centreline and the taper together.
      const path=[controls[0]]
      for(let i=1;i<controls.length;i++){
        const p=controls[i-1],q=controls[i],a=controls[i-2]||p,b=controls[i+1]||q
        path.push(p.map((v,j)=>(9*(v+q[j])-a[j]-b[j])/16),q)
      }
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
    for(const s of [-1,1]){
      lock([[s*.116,1.502,.115,.052],[s*.16,1.477,.088,.056],[s*.174,1.429,.012,.06],
        [s*.157,1.444,-.09,.062],[s*.119,1.494,-.172,.043],[s*.036,1.535,-.216,.026]])
      lock([[s*.16,1.433,.094,.041],[s*.177,1.357,.096,.034],[s*.18,1.284,.092,.025],
        [s*.177,1.218,.094,.021],[s*.16,1.164,.105,.012],[s*.141,1.134,.12,.002]])
      lock([[s*.177,1.39,.062,.035],[s*.185,1.277,.062,.019],[s*.193,1.223,.049,.011],
        [s*.2,1.191,.04,.002]],8)
    }
    // Swept fringe, with the part just above her left eyebrow.
    lock([[.063,1.514,.141,.035],[.012,1.55,.124,.056],[-.078,1.546,.117,.065],
      [-.154,1.508,.098,.055],[-.211,1.476,.056,.031],[-.26,1.48,.046,.002]])
    lock([[.067,1.507,.154,.041],[.016,1.523,.171,.064],[-.047,1.493,.192,.069],
      [-.119,1.441,.177,.056],[-.18,1.38,.142,.041],[-.222,1.343,.117,.023],[-.262,1.334,.089,.002]],12)
    lock([[.072,1.517,.163,.026],[.041,1.493,.198,.042],[.01,1.438,.215,.034],
      [-.021,1.403,.216,.015],[-.046,1.384,.211,.002]])
    lock([[.052,1.517,.138,.038],[.106,1.523,.129,.051],[.165,1.48,.097,.053],
      [.208,1.422,.055,.035],[.252,1.409,.019,.002]])
    lock([[.052,1.512,.16,.026],[.093,1.483,.183,.047],[.136,1.42,.172,.048],
      [.18,1.379,.137,.039],[.217,1.353,.101,.021],[.255,1.36,.078,.002]],12)

    stem('tie',19,[[0,1.505,-.185,.073],[0,1.518,-.208,.092],[0,1.534,-.226,.093],
      [0,1.552,-.247,.089],[0,1.56,-.254,.072]])
    for(const s of [-1,1]){
      stem('ribbon',8,[[.035*s,1.536,-.214,.022,.013],[.053*s,1.486,-.267,.031,.014],
        [.063*s,1.418,-.285,.04,.012],[.066*s,1.348,-.271,.041,.011],[.094*s,1.268-.012*s,-.221,.036,.008]])
    }
    // Sweep the ponytail to one side to expose the knot and both ribbon ends.
    lock([[0,1.55,-.233,.054],[.012,1.593,-.292,.073],[.033,1.59,-.366,.087],
      [.074,1.532,-.412,.093],[.113,1.453,-.416,.08],[.143,1.376,-.4,.06],
      [.161,1.305,-.401,.042],[.173,1.267,-.43,.024],[.171,1.258,-.463,.012],[.163,1.264,-.486,.002]],14)
    lock([[-.042,1.554,-.255,.032],[-.045,1.593,-.336,.054],[-.018,1.562,-.413,.062],
      [.017,1.514,-.45,.057],[.04,1.448,-.467,.046],[.062,1.389,-.48,.033],
      [.091,1.355,-.501,.017],[.119,1.361,-.529,.002]],12)
    lock([[.037,1.559,-.24,.035],[.072,1.584,-.315,.056],[.118,1.542,-.377,.056],
      [.145,1.469,-.383,.05],[.16,1.406,-.374,.034],[.177,1.354,-.39,.018],[.19,1.33,-.424,.002]])
    lock([[0,1.552,-.259,.04],[.012,1.626,-.299,.061],[.037,1.645,-.365,.048],
      [.072,1.628,-.424,.032],[.104,1.615,-.463,.017],[.138,1.628,-.49,.002]])
    lock([[-.024,1.555,-.249,.029],[-.036,1.631,-.246,.042],[-.016,1.663,-.269,.026],
      [.024,1.687,-.301,.013],[.062,1.69,-.337,.002]],9)

    const ink=[48,23,21],gold=[199,143,67],linen=[237,213,175]
    const brass=[gold,[.023,.009,.002],1,.68,.32,.1]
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
        const line=6*u+1.6*t+.36*w
        const glint=bell((t-.38-.032*sin(line))/.092)
        const light=.37+.13*n[1]+.12*cos(line)+.043*sin(12*u)+.36*glint+.07*b+.02*g
        return [mix([53,21,17],[176,94,54],light),undefined,.82+.18*sin(PI*t),0,.54,.16]
      }
      switch(tag){
        case 'face':{
          const dx=x-eyeX,dy=y-eyeY,u=dx/.048,v=(dy-.103*dx)/.036
          const r=hypot(u,v*(v<0?1.12:1))
          c=mix([220,144,108],[238,179,138],clamp((y-1.14)*7))
          if(z>.085){
            const blush=bell((x-.117)/.052)*bell((y-1.262)/.03)
            c=mix(c,[241,107,92],.61*blush)
            c=mix(c,[153,70,51],.59*bell((r-1.09)/.35)*clamp(.47+.64*v))
            const wing=u>.78&&u<1.32&&abs(v-.49-.53*(u-.92)-1.1*(u-.92)**2)<.32*(1.32-u)
            const lash=u>.69&&u<1.12&&abs(v-.71-.52*(u-.79)-1.25*(u-.79)**2)<.33*(1.12-u)
            if(wing||lash||r<.981+.235*clamp(v+.18)&&r>.946)c=ink
            else if(r<=.946){
              const q=(dx+.004)/.033,l=(dy-.001)/.036,rim=hypot(q,l)
              c=mix([255,248,229],[163,107,85],.69*v)
              if(rim<1.04){
                const rays=.06*sin(23*atan2(q,l))
                c=mix([38,31,19],[114,132,61],.47-.85*l+rays)
                c=mix(c,[224,177,72],(-l-.28)*1.36+rays)
                c=mix(c,[57,34,21],(rim-.8)*5)
                c=mix(c,[29,17,19],(1-hypot(q/.61,(l-.056)/.69))*14)
                if(hypot(sign(X)*q+.36,l-.4)<.239||hypot(sign(X)*q-.44,l+.37)<.129)
                  return [[255,255,250],[.64,.61,.53],1,0,.19,0]
              }
              return [c,undefined,1,0,.34,0]
            }
            const smile=y-1.209-3.19*x*x-.055*X
            const arc=1-(x/.059)**2
            if(arc>0){
              c=mix(c,[203,83,63],.58*bell((smile+.005)/.014))
              if(smile<.002+.007*arc&&smile>-.002-.01*arc){
                c=smile>-.005*arc&&smile<.005*arc&&x<.051?[255,241,218]:[119,43,31]
              }
            }
            c=mix(c,[137,55,36],bell(hypot(x-.057,smile)/.004))
            if(blush>.3){
              const spot=min(hypot(x-.103,y-1.266),hypot(x-.122,y-1.271),hypot(x-.133,y-1.26))
              c=mix(c,[167,73,46],.54*bell(spot/.003))
            }
            c=mix(c,[229,107,78],.61*bell(x/.027)*bell((y-1.248)/.014))
            c=mix(c,[153,66,44],.74*bell((x-.012)/.005)*bell((y-1.245)/.003))
          }
          ao=1-.31*clamp((y-1.378)*10)-.16*clamp((x-.14)*16)-.11*bell((y-1.237)/.01)*bell(x/.027)
          return [c,undefined,ao+.37*bell(x/.022)*bell((y-1.246)/.011),0,.69,.12]
        }
        case 'ear':{
          const rim=hypot((z-.01)/.021,(y-1.287)/.03)
          return [mix([230,145,103],[158,66,46],.73*bell(rim/.89)),undefined,1,0,.67,.12]
        }
        case 'skin':return [[231,157,112],undefined,1-.32*bell((y-.861)/.033)-.24*bell((y-.754)/.03)-.31*clamp((y-1.093)*20),0,.69,.12]
        case 'brow':return [[81,35,23],undefined,1,0,.66,.15]
        case 'crown':{
          const angle=atan2(X,y-1.535-.46*(z+.21))
          const strand=z<-.08?angle*22:atan2(X,z+.04)*21+12*y+39*min(0,z)
          c=mix([62,23,18],[162,80,44],.45+.105*cos(strand+w)+.04*sin(strand*2)+.17*n[1]+.09*b)
          return [c,undefined,1-.36*clamp((1.32-y)*7),0,.56,.17]
        }
        case 'scarf':case 'fold':case 'tail':case 'tie':case 'ribbon':case 'knot':{
          const fold=tag==='scarf'?y-.57*x:y+.27*X
          c=mix([82,13,19],[170,42,36],.54+.24*n[1]+.14*sin(fold*130+.75*w)+.085*b)
          if(tag==='scarf')ao=1-.45*bell((y+.25*X-1.062)/.025)
          if(tag==='fold')ao=1-.41*clamp((y-1.078)*14)
          if(tag==='ribbon'){
            const edge=abs(x-.045-.19*(1.50-y))
            c=mix([115,21,26],[196,48,39],.72+.2*cos(123*edge))
            ao=1-.4*clamp((y-1.398)*8)-.27*bell((edge-.035)/.005)
          }
          if(tag==='scarf'&&z>.09)ao*=1-.33*bell((y-.962-.68*x)/.009)
          break
        }
        case 'sleeve':case 'roll':case 'shirt':{
          const pleat=tag==='shirt'?sin(92*h+53*x):sin(174*h+94*x)
          c=mix([155,109,78],linen,.69+.22*n[1]+.095*pleat+.1*b)
          ao=tag==='shirt'?1-.32*bell((x-opening(y))/.029)-.25*bell((y-.777)/.027)
            :1-.31*clamp((y-.961)*10)-.25*bell((x-.167)/.034)
          if(tag==='sleeve')ao*=1-.31*bell((y+.53*x-1.048)/.012)
          if(x>.228){
            const tab=hypot(z,max(0,y-.975))
            if(tab<.022)c=tab>.018?[151,112,79]:linen
            if(hypot(z,y-.973)<.009)return brass
          }
          break
        }
        case 'vest':{
          const edge=x-opening(y),bottom=y-hem(x)
          const pocket=abs(x-.116),flap=y-.954-.39*pocket
          c=mix([42,56,77],[100,125,146],.44+.27*n[1]+.13*cos(51*x+7*y)+.2*b)
          let seam=min(abs(bottom-.016),abs(a-1.45)*.12)
          if(z>0){
            seam=min(seam,abs(edge-.025))
            if(edge<.007||bottom<.008)ao=.62
            if(pocket<.028&&y>.912+.29*pocket&&y<1){
              seam=min(seam,abs(pocket-.026),abs(flap),abs(y-.913-.29*pocket),abs(y-.994))
              if(flap>0)c=mix(c,[143,156,171],.25)
            }
          }else{
            const yoke=y-.97-.27*x
            seam=min(seam,abs(yoke),abs(x-.088-.067*(y-.81)))
            if(yoke>0)c=mix(c,[121,145,166],.24)
          }
          ao*=1-.48*bell(seam/.004)+.17*bell((seam-.007)/.003)-.38*clamp((y-1.006)*12)
          break
        }
        case 'brass':return brass
        case 'orb':{
          const band=y-.645+.25*(X+.196)
          c=abs(band)<.006?[56,36,28]:band>0?gold:[149,148,146]
          c=mix(c,[255,255,240],.93*bell((X+.206)/.012)*bell((y-.681)/.008)*clamp((z-.12)*42))
          return [c,undefined,1,.67,.19,.035]
        }
        case 'stud':return [hypot(X+.219,y-.653)<.013?[252,241,213]:[72,52,38],undefined,1,.38,.3,.1]
        case 'belt':case 'sling':case 'strap':{
          const mid=tag==='belt'?.737:.688+(tag==='sling'?.031:-.031)*sin(2*atan2(X/.18,z/.13))
          const d=abs(y-mid)
          c=d>(tag==='belt'?.028:.014)?[83,40,24]:[106,56,35]
          if(tag==='belt'&&z>0&&abs(X-.063)<.006&&d<.006)c=ink
          break
        }
        case 'bag':case 'flap':{
          const u=.72*(X-.193-.17*(y-.655))-.694*(z-.048),v=y+.12*u
          c=tag==='bag'?[109,53,30]:[130,66,40]
          const seam=min(abs(v-.663),abs(v-.591),abs(abs(u)-.048))
          if(seam<.002&&sin((u+v)*368)>0)c=[170,109,66]
          if(tag==='bag')ao=1-.48*clamp((v-.624)*24)
          break
        }
        case 'glove':case 'band':case 'keeper':
          c=mix([69,32,22],[148,76,43],.36+.33*n[1]+.12*b+(tag==='band'?.23:0))
          if(tag==='band')ao=1-.43*bell((abs(y+.65*x-.959)-.02)/.004)
          if(tag==='glove'&&x>.376){
            const patch=hypot((z-.03)/.022,(y-.675)/.016)
            if(patch<1.25)c=patch<1?[203,126,81]:[82,39,26]
          }
          break
        case 'shorts':{
          const edge=y-.13*(x-.104)
          c=mix([48,38,36],[91,79,70],.42+.19*cos(57*x+2*sin(35*h))+.17*b)
          if(edge<.535)c=[99,84,73]
          ao=1-.34*bell((edge-.54)/.009)-.48*clamp((y-.635)*14)
          if(x<.004||abs(edge-.492)<.004||abs(x-.122)<.003&&edge>.54)ao*=.68
          if(z<0&&y>.568+.45*abs(x-.084)&&y<.645&&abs(x-.084)<.046){
            if(abs(x-.084)>.041||y<.574+.45*abs(x-.084)||y>.636)ao*=.61
          }
          break
        }
        case 'tights':c=[62,53,48];ao=1-.48*clamp((y-.418)*15)-.38*clamp((.307-y)*23);break
        case 'lace':c=[117,73,44];break
        case 'sole':c=y>.021?[99,54,34]:[49,31,26];break
        case 'boot':case 'cuff':{
          const u=abs(x-.122-.2*max(z,0))
          c=mix([65,32,24],[146,79,47],.43+1.25*z+.13*sin(h*111)+.23*n[1])
          if(tag==='cuff'){
            const v=y-.1*(x-.12)
            c=v<.235?[122,37,30]:[117,62,38]
            if(abs(v-.236)<.004||abs(v-.27)<.003)ao=.64
          }
          if(z>.035&&u<.037&&y>.097)c=y>.216?[109,53,30]:[78,37,23]
          if(z<-.04&&u<.021&&tag==='boot')ao*=.8+.22*bell(u/.012)
          if(tag==='cuff'&&z>.05&&abs(u-.038)<.005)ao*=.57
          if(z>.04&&abs(u-.028)<.006&&y>.099&&y<.218&&cos(222*(y-.1))>.4)c=[59,33,24]
          if(abs(z-.126)<.004&&y<.109||abs(y-.046)<.003||abs(u-.039)<.004&&z>.036&&y>.097)c=[65,31,23]
          ao*=1-.36*bell((y-.21)/.012)
          break
        }
      }
      const leather=['belt','sling','strap','bag','flap','glove','band','keeper','boot','cuff'].includes(tag)
      return [c,undefined,ao,0,leather ? .55 : .86,leather ? .23 : .31]
    }
    const mesh=finish('Rival Briar',options,paint)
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
      pup.pose.head={rot:[1.6*sin(phase),4*sin(phase),0]}
      pup.pose.cloak={rot:[0,6*sin(phase),4*sin(phase)]}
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
    // The arm coordinate follows the 28 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      head:[-.038,.008],cloak:[0,.06]
    }
    function influence(name,[x,y]){
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind==='head'?y-py:kind==='cloak'?x-px:
        kind.endsWith('arm') ? .88*(py-y)+.47*(abs(x)-abs(px)):py-y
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
  return {id:'rival_briar',name:'Rival Briar',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
