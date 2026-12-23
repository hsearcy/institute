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
    const box=(tag,rows,count=12)=>sweep(tag,count,rows,
      ([y,w,d,x,z],a)=>[x+w*round(sin(a)),y,z+d*round(cos(a))])
    loft('shirt',24,[[.591,.214,.148],[.612,.218,.153],[.702,.184,.138],[.765,.164,.12],
      [.805,.177,.134],[.84,.169,.129],[.94,.174,.137],[1.045,.197,.137],
      [1.112,.17,.105],[1.146,.081,.077]],([x,y,z],a)=>{
        const pleat=.008*sin(9*a+12*y)*clamp(abs(y-.762)*12)
        return [x,y+.013*sin(a)**2*clamp((.71-y)*10),z+pleat]
      })
    loft('belt',20,[[.729,.178,.139],[.736,.185,.145],[.784,.182,.141],[.789,.161,.124]])
    box('buckle',[[.728,.032,.009,0,.148],[.735,.042,.013,0,.148],
      [.785,.042,.013,0,.148],[.792,.032,.009,0,.148]])
    oval('skin',[0,1.17,0],[.077,.122,.078],10,4)
    // The leather satchel sits against the left hip, tilted out from the belt.
    const bag=(tag,rows)=>sweep(tag,16,rows,([y,w,d,h],a)=>{
      const u=w*round(sin(a)),v=h+d*round(cos(a))
      return [.173-.24*(y-.704)+.57*v+.82*u,y+.15*u,.093+.82*v-.57*u]
    })
    bag('pouch',[[.606,.041,.028,0],[.621,.063,.044,0],[.684,.065,.047,0],[.747,.059,.036,0],[.77,.042,.03,0]])
    bag('flap',[[.686,.024,.014,.049],[.71,.057,.019,.039],[.76,.061,.023,.02],[.779,.046,.02,0]])
    oval('brass',[.21,.707,.143],[.013,.014,.012],8,4)

    loft('collar',24,[[1.082,.105,.118],[1.117,.1,.105],[1.164,.087,.092],[1.173,.092,.093]],
      ([x,y,z],a)=>[x,y-.061*max(0,cos(a))**10,z+.038*max(0,cos(a))**5])
    // Bring the front edges together at the toggle and let them fall open below it.
    const opening=y=>.018+.45*abs(y-1.04)
    for(const s of [-1,1]){
      const profile=[[1.16,.134,.108],[1.124,.219,.149],[1.07,.268,.17],
        [1.017,.302,.176],[.979,.323,.175],[.962,.325,.17]]
      const arc=Array.from({length:10},(_,i)=>i/9)
      if(s<0)arc.reverse()
      sweep('mantle',12,arc,(u,a,i,j)=>{
        const [y,r,d]=profile[j<6?j:11-j]
        const theta=2.77*u,edge=opening(y)*(1-u)**3
        const fold=.01*cos(16*u+14*y)+(j<6?.013:-.013)
        return [s*(edge+(r+fold)*sin(theta)),y-.012*sin(theta)**2+.009*sin(9*u)*clamp((1.05-y)*12),
          (d+fold)*cos(theta)-.012*u]
      })
      stem('fold',12,[[s*.026,1.042,.173,.017],[s*.063,1.064,.168,.022],
        [s*.133,1.085,.151,.031],[s*.194,1.111,.107,.032],[s*.202,1.143,.022,.033],
        [s*.177,1.142,-.069,.033],[s*.127,1.144,-.148,.036],[s*.056,1.12,-.21,.019]])
    }
    loft('hood',20,[[.933,.034,.052,0,-.18],[.988,.132,.095,0,-.171],
      [1.062,.19,.127,0,-.135],[1.13,.174,.121,0,-.091],[1.17,.123,.093,0,-.062]],
      ([x,y,z])=>[x,y+1.35*x*x,z])
    loft('fold',20,[[1.096,.145,.089],[1.132,.187,.117],[1.164,.158,.109],[1.17,.106,.073]],
      ([x,y,z],a)=>[x,y-.064*max(0,-cos(a))**2+.009*sin(2*a),z-.161])
    stem('twig',10,[[-.099,1.037,.194,.013],[-.091,1.037,.195,.014],[-.042,1.04,.201,.011],
      [.012,1.039,.203,.013],[.058,1.045,.201,.011],[.098,1.049,.194,.012]])
    stem('twig',7,[[-.033,1.039,.201,.009],[-.012,1.052,.199,.007],[-.006,1.061,.197,.004]])
    for(const s of [-1,1]){
      stem('cord',8,Array.from({length:9},(_,i)=>{
        const a=PI*(i/8-.5)
        return [s*.057+.004*sin(a),1.042+.003*s+.018*sin(a),.179+.04*cos(a),.0055]
      }))
    }

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.19,1.055,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.131,1.065,0,.047],[.161,1.046,0,.055],[.19,1.017,0,.06],[.217,.98,0,.066],
        [.237,.936,0,.061],[.269,.887,0,.066]])
      joint('forearm'+side,[s*.275,.878,0],'arm'+side)
      arm('skin',[[.244,.933,0,.051],[.275,.878,0,.055],[.298,.839,.003,.05],
        [.343,.768,.016,.036],[.36,.735,.023,.034],[.377,.708,.03,.039,.047],
        [.394,.68,.035,.037,.051],[.406,.659,.038,.028,.047],[.411,.649,.039,.021,.041]],12)
      arm('roll',[[.26,.909,0,.067],[.267,.897,0,.079],[.276,.879,0,.074],
        [.285,.861,0,.082],[.293,.846,0,.067]])
      arm('skin',[[.377,.714,.048,.023],[.372,.69,.068,.02],[.364,.663,.081,.016],
        [.365,.641,.084,.014],[.369,.635,.084,.007]],8)
      for(let j=0;j<4;j++){
        const z=.001+.025*j,y=.582+.008*abs(j-2)+.008*max(0,1-j),x=.454-.008*j
        arm('skin',[[.397,.688,z,.02,.014],[.412-.002*j,.66,z,.019,.014],
          [x-.008,y+.031,z+.003,.016,.012],[x,y+.009,z+.004,.013,.011],
          [x-.004,y,z+.004,.007]],6)
      }

      joint('leg'+side,[s*.098,.643,0])
      const leg=(tag,rows,count=12)=>loft(tag,count,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
        ([x,y,z],a)=>[x,y+(tag==='cuff'?.01*s*sin(a)-.005*cos(a):0),z])
      leg('pants',[[.272,.073,.078,.119,0],[.301,.097,.101,.118,0],[.327,.103,.101,.117,0],
        [.35,.094,.094,.116,.003],[.393,.098,.103,.116,.008],[.493,.104,.108,.11,0],
        [.568,.102,.111,.105,0],[.642,.101,.12,.098,0]],12)
      joint('shin'+side,[s*.116,.396,.008],'leg'+side)
      leg('cuff',[[.222,.072,.075,.12,0],[.235,.085,.085,.12,0],[.267,.089,.088,.119,0],
        [.29,.092,.092,.119,0],[.301,.083,.086,.119,0]],12)
      // Rotate the toe out. Keep the tread flat in the bind pose.
      const shoe=(u,y,v)=>[s*(.121+.19*v)+.982*u,y,.982*v-s*.19*u]
      function boot(tag,rows){
        sweep(tag,12,rows,([y,w,d,z=0],a)=>{
          const u=w*(.39*round(sin(a))+.61*sin(a)),v=z+d*(.44*round(cos(a))+.56*cos(a))
          return shoe(u,y,v)
        })
      }
      boot('sole',[[0,.078,.146,.046],[.01,.085,.155,.046],[.035,.085,.155,.046],[.042,.081,.15,.046]])
      boot('boot',[[.035,.081,.15,.046],[.064,.082,.149,.046],[.085,.079,.144,.044],[.103,.077,.135,.037],[.12,.074,.107,.016],
        [.147,.069,.082,0],[.192,.065,.07],[.23,.067,.072]])
      boot('welt',[[.172,.066,.073],[.182,.076,.081],[.229,.077,.08],[.24,.069,.074]])
      boot('tongue',[[.103,.048,.024,.109],[.146,.049,.025,.068],[.229,.046,.022,.066],[.25,.031,.014,.071]])
      const throat=[.135,.099,.084,.084,.084]
      for(let i=0;i<throat.length;i++){
        const y=.11+.026*i
        for(const k of [-1,1]){
          oval('brass',shoe(k*.04,y,throat[i]-.002),[.011,.01,.009],4,2)
          if(i)stem('lace',5,[0,.5,1].map(t=>{
            const v=throat[i-1]*(1-t)+throat[i]*t+.017*sin(PI*t)
            return [...shoe(k*(2*t-1)*.04,y+.026*(t-1)+k*.002,v),.0047]
          }))
        }
      }
    }
    joint('cloak',[0,1.066,-.129])
    const capeWidth=t=>.175+.33*t-.123*t*t
    const capeHem=u=>.361+.035*sin(.88*u*PI)**2-.067*u**10
    // Two stitched surfaces follow the same folds from the nape to the hem.
    const columns=25
    sweep('cape',columns*2,[1,.981,.912,.74,.51,.29,.13,0],(t,a,i,j)=>{
      const inner=j<columns,u=(inner?j:2*columns-1-j)*2/(columns-1)-1
      const fold=.029*cos(4*PI*u+.44*t)+.01*sin(7*PI*u-t)
      return [u*(capeWidth(t)-.038*clamp((t-.958)*24)),1.101*(1-t)+t*capeHem(abs(u)),
        -.17-.226*t*t+(.036+.19*t*t)*u*u+t*fold-.069*t*abs(u)**12+(inner?.018:-.018)]
    })
    joint('head',[0,1.162,0])
    const portrait=new Set(),eyes=new Set()
    const pad=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2))
    const front=x=>.02+.187*Math.sqrt(max(0,1-(x/.191)**2))
    loft('face',36,[[1.179,.039,.061,0,.061],[1.185,.063,.081,0,.06],
      [1.197,.092,.112,0,.049],[1.217,.122,.139,0,.042],[1.24,.147,.155,0,.038],
      [1.265,.164,.169,0,.034],[1.287,.176,.177,0,.03],[1.308,.185,.181,0,.027],
      [1.329,.189,.184,0,.024],[1.345,.19,.186,0,.021],[1.365,.191,.187,0,.02],
      [1.386,.192,.188,0,.019],[1.408,.194,.189,0,.018],[1.433,.196,.191,0,.016],
      [1.462,.197,.191,0,.016],[1.512,.187,.181,0,.012],[1.576,.131,.15]],
      ([x,y,z])=>{
        const dx=abs(x)-.085
        const relief=.015*pad(dx-.025,y-1.302,.054,.038)-.016*pad(dx,y-1.36,.048,.034)
          +.008*pad(dx,y-1.419,.055,.02)+.012*pad(x,y-1.33,.021,.043)
          +.006*pad(x,y-1.26,.061,.03)-.004*pad(dx+.021,y-1.266,.017,.012)
        const p=[x,y,z+clamp(z*9)*relief]
        if(z>.08)portrait.add(p)
        return p
      })
    loft('nose',13,[[1.287,.009,.011,0,.208],[1.291,.019,.017,0,.212],
      [1.298,.025,.021,0,.213],[1.309,.023,.021,0,.214],[1.318,.019,.017,0,.212],
      [1.335,.014,.012,0,.206],[1.35,.009,.009,0,.201]])
    loft('hair',16,[[1.195,.064,.064,0,-.087],[1.246,.147,.145,0,-.063],
      [1.325,.18,.174,0,-.05],[1.397,.208,.173,0,-.031],[1.46,.196,.157,0,-.01]])
    for(const s of [-1,1]){
      // Recess the rim in the cheek and wrap the cornea around the head.
      sweep('eye',28,[[.76,-.033],[1.04,-.013],[1,.003],[.91,.006],[.69,.009],[.4,.011],[.16,.012]],
        ([r,d],a,i)=>{
          const u=-r*sin(a),v=r*cos(a),x=s*.085+.049*u
          const p=[x,1.358+.004*s*u+(v>0?.042:.031)*v,front(x)+d]
          if(i>=2)eyes.add(p)
          return p
        })
      stem('brow',8,[[.04,1.428,.005],[.046,1.432,.011],[.068,1.441,.013],
        [.091,1.446,.012],[.112,1.445,.009],[.132,1.437,.006],[.145,1.422,.0015]]
        .map(([x,y,r])=>[s*x,y-.008+.003*s,front(x)+.005,r,r*.75]))
      oval('ear',[s*.193,1.332,.04],[.043,.056,.044],14,6,([x,y,z])=>
        [x+s*.22*(y-1.345)-s*.016*pad(z-.032,y-1.337,.021,.031)*clamp((s*x-.189)*40),y,z-.014*pad(x-s*.198,y-1.34,.017,.03)*clamp(z*22)])
      for(let i=0;i<5;i++){
        const a=1.81+i*.31,tip=1.207+.016*cos(7*a)+.009*s*sin(i)+.046*(1-i/4)
        const lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.038,w]
        const length=1.414-tip
        stem('hair',6,[lock(a,1.414,.144,.038),lock(a+.033,tip+.76*length,.155,.05),
          lock(a+.025,tip+.54*length,.173,.05),lock(a-.008,tip+.32*length,.182,.047),
          lock(a-.042,tip+.13*length,.19,.029),lock(a-.083,tip,.211,.003)])
      }
    }
    for(const s of [-1,1])stem('hair',8,[[s*.152,1.469,.065,.043],[s*.167,1.431,.061,.039],
      [s*.17,1.392,.082,.031],[s*.173,1.347,.086,.017],[s*.164,1.32,.091,.002]])

    const bandY=a=>1.405+.058*cos(a)+.005*sin(3*a+.5)
    loft('band',32,[[0,.208,.226],[.006,.223,.239],[.021,.227,.241],
      [.029,.223,.239],[.052,.229,.245],[.076,.226,.239],[.084,.214,.227]],
      ([x,h,z],a)=>[x,bandY(a)+h+.006*sin(2*a)*sin(PI*h/.084),z-.024])
    oval('knot',[.029,1.385,-.269],[.046,.039,.034],10,6)
    for(const s of [-1,1]){
      stem('tail',9,[[.029,1.39,-.266,.016,.008],[.03+s*.027,1.354,-.284,.026,.01],
        [.023+s*.051,1.306,-.299,.029,.009],[.046+s*.073,1.261+s*.017,-.31,.026,.01],
        [.063+s*.087,1.236+s*.024,-.296,.015,.007]])
    }
    loft('hair',32,[[1.439,.193,.202],[1.479,.227,.227],[1.522,.235,.236],
      [1.594,.219,.212],[1.643,.169,.166],[1.661,.105,.105],[1.668,.047,.055]],
      ([x,y,z],a,i)=>{
        const ripple=.007*cos(9*a+y*12)+.004*sin(6*a-19*y)
        return [x+ripple*sin(a),y+.063*cos(a)*(1-i/6),z-.022+ripple*cos(a)]
      })
    // Each fringe lock bends around the cloth, then turns in toward its tip.
    for(const [angle,root,drop] of [[-1.23,-.69,.064],[-.89,-.39,.042],[-.53,-.09,.019],
      [-.25,.08,.037],[.32,.024,.057],[.56,.108,.012],[.94,.38,.033],[1.26,.61,.058]]){
      const lock=(t,y,r,w,d)=>{
        const a=root+(angle-root)*t
        return [r*sin(a),y,r*cos(a)-.021,w,d]
      }
      const tip=bandY(angle)+drop
      stem('fringe',10,[lock(0,1.622,.119,.041,.029),lock(.28,1.619,.177,.052,.041),
        lock(.63,1.588,.219,.048,.031),lock(.9,tip+.058,.246,.029,.022),
        lock(1,tip+.024,.252,.012,.01),lock(1.04,tip,.246,.002,.002)])
    }
    for(const s of [-1,1]){
      for(let i=0;i<5;i++){
        const a=1.48+.37*i,h=1.491+.043*sin(5*a+s)
        const tuft=(u,y,r,w)=>[s*r*sin(u),y,r*cos(u)-.022,w]
        stem('hair',7,[tuft(a-.32,1.614,.124,.045),tuft(a-.19,1.572,.192,.06),
          tuft(a,1.528,.219,.051),tuft(a+.16,h+.012,.239,.031),
          tuft(a+.27,h,.274,.017),tuft(a+.36,h+.012,.304,.002)])
      }
    }
    stem('hair',12,[[-.104,1.58,.014,.051],[-.055,1.635,.005,.063],[.018,1.67,.016,.051],
      [.083,1.681,.047,.04],[.132,1.708,.061,.021],[.156,1.739,.063,.002]])
    stem('hair',10,[[-.04,1.59,.026,.047],[-.114,1.64,.048,.043],[-.136,1.676,.064,.022],
      [-.132,1.7,.062,.012],[-.121,1.721,.057,.002]])
    for(const s of [-1,1]){
      stem('hair',10,[[s*.026,1.618,-.063,.052],[s*.101,1.634,-.072,.063],
        [s*.175,1.615,-.077,.046],[s*.213,1.614,-.082,.031],[s*.252,1.622+s*.019,-.084,.015],
        [s*.278,1.623+s*.045,-.086,.002]])
    }

    const brass=[[167,121,68],[.012,.007,.002],1,.53,.39,.15]
    const stitch=[163,105,61],ink=[58,28,24]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.027),up=n[1]
      const dash=t=>sin(t*335)>.04
      let c,ao=1
      switch(tag){
        case 'eye':{
          const dx=x-.085,dy=y-1.358-.004*dx/.049
          const u=dx/.049,v=dy/(dy>0?.042:.031),r=hypot(u,v)
          if(r>.939-.147*v)return [ink,undefined,1,0,.55,.04]
          const q=(X-Math.sign(X)*.08)/.029,p=(y-1.359)/.035,iris=hypot(q,p)
          c=mix([255,250,238],[166,115,97],(v-.34)*1.1)
          if(iris<1){
            c=mix([67,29,19],[201,120,48],.27-.77*p+.068*sin(22*atan2(q,p)))
            c=mix(c,ink,(iris-.81)*5.6)
            c=mix(c,[26,14,14],(.592-hypot(q,(p-.075)*.93))*18)
            if(hypot(q+.35,p-.41)<.208||hypot(q-.35,p+.29)<.123)
              return [[255,255,251],[.6,.58,.53],1,0,.16,0]
          }
          return [c,undefined,1,0,.23,0]
        }
        case 'brow':return [mix(ink,[76,39,28],.57+.34*up),undefined,1,0,.61,.12]
        case 'face':{
          c=mix([211,124,93],[243,174,133],(y-1.178)*9)
          c=mix(c,[250,102,89],(.38+.065*cos(486*X+351*y))*pad(x-.119,y-1.303,.049,.029))
          if(z>.093){
            const dx=x-.085,dy=y-1.358
            const r=hypot(dx/.051,(dy-.08*dx)/.044)
            c=mix(c,[166,78,52],.59*clamp((1.32-r)*2.6))
            if(dx>.037&&dx<.06&&abs(dy-.017-.37*(dx-.044))<.009*clamp((.06-dx)*75))c=ink
            const lip=y-1.254-3.3*x*x+.027*X
            c=mix(c,[198,88,61],.42*pad(x,lip+.005,.043,.007))
            c=mix(c,[255,213,163],.56*pad(x,lip+.012,.032,.005))
            if(x<.061&&abs(lip)<.0031||hypot(x-.059,lip)<.0048)c=[90,32,23]
            ao-=.2*pad(x,y-1.291,.031,.013)
          }
          ao-=.34*clamp((y-1.427)*11)+.15*clamp((x-.138)*17)+.067*pad(x,y-1.372,.13,.06)
          return [c,undefined,ao,0,.68,.12]
        }
        case 'ear':return [mix([243,149,111],[164,65,46],.73*pad(x-.197,y-1.34,.017,.029)+.77*pad(z-.03,y-1.336,.021,.032)),undefined,1,0,.66,.12]
        case 'nose':{
          c=mix([233,152,109],[228,122,90],.51*pad(x,y-1.303,.026,.014))
          c=mix(c,[137,60,42],.87*pad(x-.013,y-1.297,.005,.004))
          return [c,undefined,1,0,.61,.12]
        }
        case 'skin':return [[229,151,111],undefined,1-.31*clamp((y-1.118)*14)-.28*clamp(1-abs(y-.88)*23),0,.65,.12]
        case 'hair':case 'fringe':{
          const flow=tag==='fringe'?a+Math.sign(X)*2.9*(y-1.52):a+.12*sin(15*y+2*a)
          const strand=sin(39*flow+1.1*w)+.48*sin(86*flow+b)
          const shine=pad(0,y-1.584-.022*cos(a*4)-.007*strand,1,.026)
          c=mix([39,24,23],[135,87,60],.37+.22*up+.1*strand+.23*shine+.11*b)
          return [c,undefined,1-.25*clamp((1.413-y)*9),0,.56,.18]
        }
        case 'band':case 'knot':case 'tail':{
          const h=tag==='band'?y-bandY(a):y+.58*X
          const crease=.19*sin(171*h+.9*sin(2*a))+.07*cos(254*h)
          c=mix([73,83,55],[164,177,119],.59+.18*up+crease+.12*w)
          if(tag==='band')ao=1-.33*clamp((h-.047)*28)-.23*clamp((.007-h)*140)
          break
        }
        case 'mantle':case 'hood':case 'cape':case 'fold':{
          c=mix([48,61,35],[127,143,82],.54+.24*up+.18*w+.086*b+.117*cos(X*59+y*5+1.6*sin(y*15)))
          if(tag==='cape'){
            const t=(1.101-y)/.74,q=x/capeWidth(t)
            const edge=min((1-q)*.43,y-capeHem(q))
            ao=1-.32*clamp(n[2]*2)-.29*clamp((y-.8)*6)
            if(edge<.013)c=[62,80,39]
            else if(abs(edge-.024)<.003&&dash(y+1.4*x))c=[181,164,89]
          }else if(tag==='mantle'){
            ao=1-.41*clamp((y-1.033)*15)-.31*pad(x-.06,y-1.043,.05,.019)
            const seam=x-opening(y)
            ao-=.27*pad(0,y-1.022-.36*x,1,.017)*clamp(z*9)
            c=mix(c,[43,53,28],.32*pad(0,seam-.023,1,.009)*clamp(z*8))
            if(seam<.009&&z>0)c=[65,77,36]
          }else if(tag==='hood')ao=1-.4*clamp((y-1.02-x*x)*20)
          else {
            const crease=y-1.043-.42*x-.014*sin(23*x)
            ao=1-.25*clamp((y-1.135)*19)-.32*pad(0,crease,1,.006)*clamp(z*10)
          }
          break
        }
        case 'twig':{
          const grain=sin(y*734+z*323+2*sin(X*56))
          c=mix([91,44,23],[212,145,75],.56+.26*up+.18*grain)
          if(x>.097)c=[216,166,103]
          break
        }
        case 'cord':c=mix([67,33,23],[137,78,42],.45+.39*up);break
        case 'shirt':case 'sleeve':case 'roll':case 'collar':{
          c=mix([176,134,87],[255,240,195],.74+.17*up+.14*w+.082*cos(11*a+14*y))
          if(tag==='shirt'||tag==='collar'){
            const slit=x-.21*(y-.98)
            ao=1-.37*clamp(1-abs(y-.76)*14)-.24*clamp((y-.93)*10)
            ao-=.2*clamp((y-.887)*15)*clamp((x-.04)*20)+.15*pad(x-.039,y-.859,.013,.081)
            if(z>0&&slit<0)c=[221,143,98]
            if(z>0&&y>.979)c=mix(c,[138,86,52],.77*clamp(1-abs(slit)*150))
            if(abs(y-.611-.013*sin(a)**2)<.003)c=[184,134,75]
          }else if(tag==='roll'){
            const q=y-.56*(x-.269)
            ao=1-.33*clamp(1-abs(q-.877)*115)
          }else ao=1-.37*clamp((y-.92)*21)
          break
        }
        case 'pants':case 'cuff':{
          c=mix([77,57,32],[148,126,73],.48+.19*up+.09*sin(68*y+32*x+2*w)+.16*w)
          if(tag==='cuff'){
            c=mix(c,[177,149,95],.32)
            if(abs(y-.282-.09*(x-.119)+.046*z)<.003&&dash(X+z))c=stitch
          }else ao=1-.35*clamp((y-.53)*13)-.31*clamp((.347-y)*21)
          break
        }
        case 'brass':return brass
        case 'pouch':case 'flap':{
          const u=.82*(x-.173+.24*(y-.704))-.57*(z-.093)
          const h=y-.15*u
          c=tag==='pouch'?[92,55,32]:[118,78,46]
          if(abs(h-.698-10*u*u)<.0035&&cos(358*u)>-.2||abs(abs(u)-.049)<.003&&sin(301*y)>0)c=stitch
          if(tag==='pouch')ao=1-.44*clamp((h-.66)*22)
          break
        }
        case 'sole':c=y>.027?[125,77,47]:y<.016&&cos(158*z+22*x)>.28?[32,19,16]:[66,42,32];break
        case 'boot':case 'welt':case 'tongue':{
          const u=x-.121-.19*z,v=z+.19*(x-.121)
          c=mix([69,35,24],[144,87,55],.4+.22*up+.82*v+.09*sin(81*y))
          if(tag==='welt'||tag==='tongue')c=[90,47,31]
          if(tag==='boot'){
            const seam=v<0?min(abs(y-.097+2.9*u*u),abs(abs(u)-.034)):abs(v-.14+5*u*u)
            if(seam<.003)c=[81,41,24]
            else if(seam<.007&&dash(x+y+z))c=stitch
          }
          ao=1-.33*clamp(1-abs(y-.174)*36)-.25*clamp((.068-y)*39)
          break
        }
        case 'lace':c=[157,110,65];break
        case 'buckle':
          if(x>.03||abs(y-.76)>.021||X<.005&&abs(y-.76)<.004)return brass
          c=[85,37,24];break
        case 'belt':c=abs(y-.76)>.019?[70,33,20]:[112,56,32];break
      }
      const leather=['boot','welt','belt','buckle','pouch','flap','cord'].includes(tag)
      return [c,undefined,ao,0,leather ? .5 : .82,.29]
    }
    const mesh=finish('Apprentice Jasper',options,paint)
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
    // Give the eyes and the face separate high resolution UV charts.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const points=face.map(i=>mesh.points[i])
      const [a,b,c]=points
      const scale=points.every(p=>eyes.has(p)) ? 5 : points.every(p=>portrait.has(p)) ? 3.2 : 1
      normals.push(scale>1?[0,0,1]:V.norm(V.cross(V.sub(b,a),V.sub(c,a))))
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
      const lift=.004*sin(phase)
      pup.pose.body={pos:[0,lift,0]}
      for(const s of [-1,1]){
        const side=s>0?'L':'R'
        pup.pose['leg'+side]={pos:[0,-lift,0]}
        pup.pose['arm'+side]={rot:[-.8*sin(phase),0,s*1.1*sin(phase)]}
      }
      pup.pose.head={rot:[1.4*sin(phase),4*sin(phase-.4),0]}
      pup.pose.cloak={rot:[1.6*sin(phase-.55),0,.8*sin(phase)]}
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
    // Blend along each limb, so a nearby hand cannot influence the pouch.
    // The arm coordinate follows the 30 degree slope of the sleeve.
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
        kind.endsWith('arm') ? .866*(py-y)+.5*(abs(x)-abs(px)):py-y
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
  return {id:'apprentice_meadow_m',name:'Apprentice Jasper',seed:45,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
