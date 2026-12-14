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
    const vestEdge=y=>.049+.041*clamp((.81-y)*8)
    joint('body',[0,.68,0])
    loft('vest',32,[[.685,.199,.133],[.707,.204,.139],[.816,.153,.116],[.865,.168,.127],
      [.89,.165,.128],[1.01,.19,.139],[1.105,.188,.112],[1.15,.079,.07]],
      ([x,y,z],a)=>[x,y+.023*clamp((.77-y)*14)*max(0,cos(a))**6+.049*clamp((.81-y)*9)*max(0,cos(a))**115,z-.012*clamp((vestEdge(y)-abs(x))*120)*clamp(z*9)])
    loft('belt',20,[[.797,.172,.13],[.804,.178,.135],[.852,.17,.132],[.858,.16,.123]])
    oval('skin',[0,1.177,0],[.081,.106,.079],8,4)
    function buckle(cx,y,z,w,h,r,place=p=>p){
      const bar=(x1,y1,x2,y2)=>stem('brass',4,[[...place([cx+x1,y+y1,z]),r],[...place([cx+x2,y+y2,z]),r]])
      for(const s of [-1,1]){
        bar(-w-.65*r,s*h,w+.65*r,s*h)
        bar(s*w,-h,s*w,h)
      }
      bar(-w,0,.005,0)
    }
    buckle(0,.827,.14,.039,.031,.007)
    for(const s of [-1,1]){
      stem('loop',6,[[-.105,.793,s*.111,.012,.007],[-.101,.862,s*.108,.012,.007]])
      oval('brass',[.103,.849+s*.08,s>0?.11:.108],[.013,.014,.01],8,4)
    }
    const strap=(tag,rows)=>sweep(tag,8,rows,([x,y,z],a)=>{
      const u=box(sin(a)),turn=clamp((x-.025)*8)
      return [x-.015*u,y-.012*u,z+.006*box(cos(a))+sign(z)*.012*turn*u]
    })
    strap('strap',[[-.12,1.143,.092],[-.091,1.085,.119],[-.07,1.035,.134],
      [-.034,.992,.14],[-.005,.958,.146],[.009,.943,.132],[.023,.923,.125],[.059,.876,.124],[.083,.85,.124],
      [.128,.801,.1],[.168,.767,.064],[.223,.738,.052]])
    const bag=([u,y,d])=>[.252+.34*u+.94*d+.14*(y-.68),y-.12*u,-.084-.94*u+.34*d+.16*(y-.68)]
    const pouch=(tag,rows)=>sweep(tag,16,rows,([y,w,d,offset=0],a)=>bag([w*box(sin(a)),y,offset+d*box(cos(a))]))
    pouch('bag',[[.56,.086,.043],[.567,.108,.058],[.584,.12,.065],[.61,.123,.067],[.75,.118,.059],[.779,.105,.047]])
    pouch('flap',[[.658,.087,.021,.055],[.664,.109,.028,.056],[.682,.121,.032,.053],[.755,.124,.036,.046],
      [.782,.12,.058,.011],[.795,.108,.062],[.799,.095,.048]])
    for(const s of [-1,1]){
      stem('tab',6,[.607,.615,.647,.674,.728,.737].map(y=>[...bag([s*.064,y,y>.66?.087:.068]),y===.607?.008:.016,.011]))
      buckle(s*.064,.666,.097,.019,.014,.0045,bag)
      oval('brass',bag([s*.064,.716,.098]),[.006,.006,.006],6,3)
    }
    stem('tab',8,[[.216,.757,.056,.019,.01],[.224,.717,.048,.018,.011],[.223,.692,.044,.013,.009]])
    buckle(.213,.748,.068,.019,.013,.0045)
    oval('brass',[.224,.713,.057],[.006,.006,.005],6,3)
    loft('scarf',24,[[1.109,.105,.099],[1.126,.137,.13],[1.14,.146,.142],[1.153,.144,.139],
      [1.166,.15,.144],[1.184,.143,.133],[1.207,.114,.112],[1.217,.086,.081]],
      ([x,y,z],a)=>[x,y-.034*max(0,cos(a))**6-.015*max(0,-cos(a))**6+.009*sin(a*2),z])
    oval('knot',[0,1.121,.161],[.03,.037,.027],12,6,([x,y,z])=>[x,y,z-.004*cos(x*281)])
    for(const s of [-1,1])stem('scarf',9,[[.012*s,1.112,.168,.016,.012],[.034*s,1.087,.179,.027,.015],
      [.051*s,1.057,.177,.028,.016],[.066*s,1.026,.166,.016,.01],[.08*s,1.005+s*.005,.158,.002]])

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.204,1,0])
      const arm=(tag,rows,count=12)=>stem(tag,count,rows.map(([x,y,z,...r])=>[s*x,y,z,...r]))
      arm('linen',[[.173,1.072,0,.043],[.196,1.03,0,.062],[.241,.942,0,.066],[.253,.917,0,.071],
        [.27,.899,0,.063],[.277,.872,0,.072],[.297,.834,0,.063]])
      joint('forearm'+side,[s*.304,.76,0],'arm'+side)
      arm('roll',[[.261,.902,0,.06],[.267,.89,0,.075],[.276,.875,0,.077],[.287,.851,0,.074],
        [.298,.833,0,.08],[.302,.821,0,.071],[.304,.816,0,.052]])
      arm('skin',[[.284,.865,0,.049],[.298,.815,.006,.052],[.312,.788,.013,.051],[.327,.762,.02,.047],
        [.344,.736,.028,.042],[.36,.712,.036,.036],[.373,.688,.054,.031],[.381,.67,.059,.028]])
      arm('skin',[[.369,.694,.05,.028,.028],[.382,.668,.059,.032,.041],[.395,.648,.064,.033,.051],
        [.403,.628,.066,.027,.048],[.41,.617,.067,.022,.043]],10)
      arm('skin',[[.381,.663,.088,.021],[.368,.642,.105,.017],[.359,.631,.109,.014],
        [.356,.622,.11,.011],[.358,.615,.109,.005]],8)
      for(let j=0;j<4;j++){
        const z=.03+.024*j,y=.58+.005*(j-2)**2,offset=.005*(j-1)
        arm('skin',[[.396+offset,.642,z,.02,.015],[.41+offset,.626,z,.016,.014],
          [.419+offset,y+.026,z,.014,.013],[.421+offset,y+.011,z,.012,.012],
          [.419+offset,y+.004,z,.01,.01],[.414+offset,y,z,.005,.006]],6)
      }
      joint('leg'+side,[s*.108,.63,0])
      const leg=(tag,rows,count=14)=>loft(tag,count,rows.map(([y,w,d,x,z])=>[y,w,d,s*x,z]),
        ([x,y,z],a)=>{
          if(tag==='shorts'){
            // Flatten the inner thigh into a shared centre seam above the inseam.
            const inner=clamp((-s*sin(a)-.38)*1.8)*clamp((y-.539)*12)
            return [x-.004*s*inner,y+.016*s*sin(a),z+.067*inner*sign(z)]
          }
          return [x+s*.17*max(z,0),y+(tag==='cuff'?.009*cos(2*a+.5):0),z]
        })
      leg('shorts',[[.455,.115,.116,.124,0],[.465,.119,.123,.124,0],[.508,.116,.121,.122,0],
        [.517,.109,.112,.116,0],[.614,.11,.116,.101,0],[.704,.092,.105,.089,0]],12)
      joint('shin'+side,[s*.13,.396,.008],'leg'+side)
      leg('tights',[[.219,.055,.059,.135,0],[.294,.066,.066,.134,-.005],[.352,.06,.062,.132,.003],
        [.38,.061,.065,.131,.006],[.396,.063,.069,.13,.008],[.427,.066,.067,.127,.006],[.491,.076,.077,.12,0]],12)
      leg('sole',[[0,.079,.129,.136,.045],[.009,.084,.136,.136,.045],[.037,.084,.136,.136,.045],[.043,.078,.131,.136,.045]])
      leg('boot',[[.034,.081,.131,.136,.045],[.066,.081,.132,.136,.045],[.091,.076,.121,.136,.039],
        [.103,.071,.109,.136,.034],[.127,.064,.082,.136,.012],[.169,.058,.067,.136,0],
        [.19,.063,.067,.136,0],[.248,.065,.069,.135,0]])
      leg('cuff',[[.187,.067,.071,.135,0],[.197,.085,.086,.135,0],[.209,.082,.083,.135,0],[.256,.079,.08,.135,0],[.27,.083,.084,.135,0],[.277,.069,.071,.135,0]])
      for(const [y,z,dz] of [[.105,.137,.04],[.136,.09,.021],[.167,.069,-.003],[.196,.084,.002]]){
        for(const k of [-1,1])arm('lace',[[.105,y,.92*z,.0038],[.139,y+.014,z-.6*dz+.004,.0041],
          [.17,y+.026,.95*(z-dz),.0038]].map(([x,...rest])=>[.138+k*(x-.138)+.17*z,...rest]),4)
      }
      for(const k of [-1,1])arm('lace',[[.15+k*.001,.222,.078,.004],[.15+k*.022,.243,.084,.004],
        [.15+k*.035,.235,.081,.004],[.15+k*.029,.22,.085,.004],[.15-k*.002,.221,.084,.004]],4)
    }

    joint('cloak',[0,1.087,-.136])
    const hem=a=>.95+.078*sin(a)**2+.009*max(0,cos(a))**16
    loft('cape',48,[[0,.257,.152],[.045,.268,.163],[.115,.263,.159],[.51,.229,.146],[.79,.186,.125],[1,.113,.099]],
      ([x,t,z],a)=>{
        const base=hem(a),pleat=1+.016*cos(8*a)*(1-t)
        const opening=clamp((.093-abs(x))*22)*clamp(z*10)
        return [x*pleat,base+(1.162-base)*t,z*pleat-.023*opening]
      })
    strap('backStrap',[[-.106,1.158,-.082],[-.115,1.119,-.116],[-.096,1.082,-.132],[-.041,1.009,-.155],
      [.006,.956,-.168],[.017,.944,-.156],[.034,.929,-.135],[.073,.875,-.119],[.095,.851,-.119],
      [.133,.804,-.1],[.166,.791,-.105],[.215,.783,-.14],[.266,.753,-.162]])
    joint('head',[0,1.162,0])
    const eyeY=1.382,eyeX=.078
    loft('face',50,[[1.211,.032,.051,0,.105],[1.218,.064,.089,0,.085],[1.232,.099,.12,0,.065],
      [1.253,.13,.145,0,.051],[1.278,.152,.161,0,.04],[1.302,.168,.172,0,.032],
      [1.323,.175,.178,0,.026],[1.344,.177,.182,0,.019],[1.363,.183,.186,0,.014],
      [1.382,.184,.189,0,.012],[1.403,.186,.19,0,.011],[1.426,.188,.194,0,.009],
      [1.452,.192,.194,0,.008],[1.49,.193,.19,0,.007],[1.543,.175,.161],[1.598,.105,.104]],
      ([x,y,z])=>{
        const dx=abs(x)-eyeX
        const cheek=.012*bell((dx-.025)/.064)*bell((y-1.324)/.039)
        const socket=.016*bell(dx/.04)*bell((y-eyeY)/.03)-.007*bell(dx/.061)*bell((y-eyeY)/.049)
        const bridge=.01*bell(x/.026)*bell((y-1.349)/.049)
        return [x,y,z+clamp(z*9)*(cheek+socket+bridge)]
      })
    loft('nose',14,[[1.31,.012,.009,0,.207],[1.316,.024,.017,0,.206],[1.325,.027,.022,0,.207],
      [1.335,.024,.021,0,.207],[1.345,.017,.013,0,.203],[1.358,.009,.009,0,.2]])
    // Curve the ridges toward the braid at the nape.
    loft('hair',40,[[1.228,.073,.071,-.047,-.065],[1.24,.129,.111,-.032,-.059],[1.261,.165,.138,-.021,-.056],
      [1.293,.189,.16,-.012,-.052],[1.334,.201,.176,-.005,-.051],[1.38,.208,.18,0,-.05],
      [1.42,.208,.177,0,-.045],[1.464,.209,.181,0,-.035],[1.54,.17,.15,0,-.028]],
      ([x,y,z],a)=>{
        const flow=.73*clamp((1.435-y)/.19)**2
        const ridge=.009*cos(9*a-9*flow)*clamp(-z*10)
        return [x+ridge*sin(a),y,z+ridge*cos(a)]
      })
    for(const s of [-1,1]){
      oval('ear',[s*.186,1.355,.048],[.031,.052,.038],12,6,
        ([x,y,z])=>[x-s*.012*bell((y-1.357)/.029)*bell((z-.056)/.02),y,z])
      stem('hair',10,[[.152*s,1.5,.095,.049],[.167*s,1.438,.1,.042],[.162*s,1.38,.113,.028],
        [.158*s,1.328,.12,.026],[.158*s,1.281,.127,.021],[.152*s,1.244,.132,.014],[.14*s,1.221,.14,.003]])
      stem('hair',9,[[.143*s,1.484,.1,.036],[.166*s,1.446,.075,.042],[.179*s,1.43,.033,.039],
        [.181*s,1.41,-.019,.039],[.177*s,1.379,-.072,.017]])
    }
    stem('hair',10,[[.16,1.414,-.12,.043],[.142,1.365,-.146,.044],[.103,1.319,-.167,.043],
      [.036,1.277,-.186,.042],[-.035,1.262,-.183,.037],[-.105,1.254,-.156,.018]])
    stem('bang',12,[[.054,1.548,.152,.032],[.022,1.53,.174,.044,.033],[-.022,1.512,.185,.044,.036],
      [-.071,1.505,.181,.042,.036],[-.12,1.47,.163,.039,.037],[-.162,1.434,.136,.034,.032],
      [-.199,1.419,.12,.021,.024],[-.229,1.419,.11,.009,.013],[-.244,1.427,.105,.002]])
    stem('bang',10,[[.052,1.536,.176,.028],[.039,1.504,.195,.03,.021],[.02,1.476,.205,.023,.017],
      [-.007,1.462,.204,.014,.01],[-.039,1.449,.199,.002]])
    stem('bang',12,[[.042,1.54,.149,.039],[.085,1.519,.173,.04,.035],[.119,1.485,.163,.036,.035],
      [.152,1.446,.143,.032,.033],[.183,1.419,.12,.026,.026],[.207,1.416,.108,.015,.02],[.226,1.423,.095,.003]])
    // The transverse axis swings from vertical at the nape to horizontal on the chest.
    const path=[[.046,1.308,-.156],[-.024,1.274,-.193],[-.108,1.251,-.165],[-.151,1.232,-.093],
      [-.16,1.209,-.012],[-.159,1.182,.073],[-.149,1.155,.137],[-.138,1.118,.169],[-.134,1.082,.181]]
    for(let k=0;k<3;k++){
      const rows=[]
      for(let j=0;j<=32;j++){
        const t=j/32,i=min(7,Math.floor(j/4)),[x,y,z]=mix(path[i],path[i+1],j/4-i)
        const a=2*PI*(1.37*t+k/3),turn=PI/2*clamp((t-.56)*2.7),arc=PI*clamp((t-.09)*1.36)
        const u=.034*sin(a),v=.017*sin(2*a)
        rows.push([x-v*sin(arc)+u*sin(turn),y+u*cos(turn),z-v*cos(arc),.035-.008*t])
      }
      stem('braid',8,rows)
    }
    stem('hair',10,[[-.134,1.092,.185,.019],[-.135,1.052,.185,.029],[-.139,1.02,.184,.039],
      [-.14,.992,.178,.036],[-.135,.961,.164,.023],[-.141,.937,.156,.012],[-.154,.925,.15,.002]])
    loft('tie',12,[[1.059,.033,.034,-.135,.185],[1.067,.04,.037,-.134,.185],[1.084,.038,.036,-.134,.185]])
    const brim=(x,z)=>.026*x+.142*z+.054*max(0,z/.23)**2
    loft('band',40,[[1.456,.215,.224],[1.463,.223,.231],[1.505,.224,.232],[1.511,.218,.225]],
      ([x,y,z])=>[x,y+brim(x,z),z+min(0,z)*.027])
    loft('cap',48,[[1.498,.211,.219],[1.517,.23,.234],[1.533,.245,.246],[1.554,.249,.25],
      [1.586,.235,.245],[1.622,.215,.226],[1.656,.181,.196],[1.686,.124,.144],[1.7,.047,.057]],
      ([x,y,z],a)=>{
        const t=clamp((1.704-y)/.182),fold=.005*t*cos(6*a)
        return [x+fold*sin(a)-.018*(1-t),y+t*brim(x,z)-.017*t*max(0,z/.25)**2,z+fold*cos(a)-.024*(1-t)]
      })
    oval('cap',[-.018,1.699,-.024],[.031,.012,.031],8,4)
    const pin=([u,v,d])=>[.146+.82*u+.57*d,1.57+v,.188-.57*u+.82*d]
    sweep('pin',28,[[-.02,.036],[.002,.047],[.016,.044],[.019,.037],[.016,.033]],([d,r],a)=>pin([r*sin(a),-r*cos(a),d]))
    oval('brass',pin([0,.047,.004]),[.01,.012,.01],6,3)
    const dark=[53,27,20],gold=[179,122,58],cream=[226,205,173],teal=[47,91,91]
    const brass=[gold,[.026,.012,.003],1,.56,.36,.1]
    function face(X,y,z){
      const x=abs(X),dx=x-eyeX,dy=y-eyeY,u=dx/.045,v=(dy-.065*dx)/.03
      const r=hypot(u,v*(1+.26*u*u))
      let c=mix([218,146,108],[249,191,145],(y-1.2)*6)
      if(z>.083){
        const blush=bell((x-.115)/.049)*bell((y-1.329)/.031)
        c=mix(c,[246,118,90],.47*blush)
        c=mix(c,[154,80,55],.46*bell((r-1)/.38)*clamp(.65+.49*v))
        if(r<1){
          const ix=(dx+.003)/.029,iy=(dy-.001)/.033,d=hypot(ix,iy)
          c=mix([255,248,227],[175,123,98],v*.72)
          if(d<1){
            c=mix([50,23,17],[235,158,57],.2-.86*iy+.058*cos(21*atan2(ix,iy)))
            c=mix(c,dark,(d-.8)*5)
            c=mix(c,[29,16,16],(1-hypot(ix/.67,(iy-.08)/.7))*8)
          }
          if(hypot(sign(X)*(dx+.003)+.011,dy-.013)<.0067||hypot(sign(X)*(dx+.003)-.01,dy+.012)<.0034)
            return [[255,254,246],[.74,.73,.69],1,0,.16,0]
          return [c,undefined,1,0,.22,0]
        }
        if(r<1.014+.27*clamp(v+.19)||u>.8&&u<1.34&&abs(v-.54-.55*(u-1))<.46*(1.34-u))
          c=dark
        const brow=y-1.449+6.2*(dx-.003)**2
        if(abs(dx)<.05&&abs(brow)<(.01-.069*dx)*clamp((.05-abs(dx))*64))c=[77,39,26]
        for(const [fx,fy] of [[.042,1.329],[.072,1.338],[.097,1.332],[.119,1.338],[.11,1.322],[.134,1.328]])
          c=mix(c,[155,72,47],.38*bell(hypot(x-fx,y-fy)/.0031))
        const smile=y-1.28-3.6*x*x
        if(x<.068){
          c=mix(c,[203,93,68],.47*bell((smile+.006)/.011))
          c=mix(c,[126,54,35],.82*bell(smile/.003)*clamp((.064-x)*145))
          c=mix(c,[149,65,43],.68*bell(hypot(x-.055,smile-.002)/.005))
        }
      }
      return [c,undefined,1.04-.35*clamp((y-1.401)*9)-.14*clamp((x-.136)*16),0,.73,.12]
    }
    function paint(tag,[X,y,z],n,w,b){
      const x=abs(X),a=atan2(X,z),h=y+.01*w+.005*b
      let c,ao=1
      switch(tag){
        case 'face':return face(X,y,z)
        case 'ear':return [mix([243,158,109],[174,81,51],.76*bell((x-.202)/.016)*bell((y-1.354)/.027)*bell((z-.055)/.022)),undefined,1,0,.7,.08]
        case 'skin':return [mix([235,162,115],[234,146,105],clamp((.68-y)*8)),undefined,1-.36*clamp(1-abs(y-.836)*22)-.2*clamp((y-1.13)*13),0,.72,.12]
        case 'nose':return [mix([184,91,61],[251,181,134],.62+.62*n[1]-.31*bell((x-.014)/.006)*bell((y-1.318)/.003)),undefined,1,0,.61,0]
        case 'braid':case 'hair':case 'bang':{
          const angle=tag==='bang'?y+.59*abs(X-.047):tag==='braid'?X+.024*sin(42*y):atan2(X,z+.048)*.17-.11*clamp((1.435-y)/.19)**2
          const streak=sin(196*angle+w)+.41*sin(358*angle)
          const glint=bell((y-1.429-.021*sin(25*X)+.005*streak)/.03)
          c=mix([49,22,21],[152,80,51],.4+.115*streak+.28*glint+.33*n[1]+.08*b)
          return [c,undefined,1-.41*clamp((y-1.46)*14),0,.52,.16]
        }
        case 'band':{
          const edge=y-brim(X,z)-1.456
          c=abs(edge-.016)<.0024&&sin(67*a)>.05?[174,113,74]:edge<.008||edge>.044?[83,38,23]:[112,61,41]
          break
        }
        case 'cap':{
          const t=h-clamp((1.71-y)/.18)*brim(X,z)
          const panel=abs(cos(3*a))
          c=mix([39,80,63],[81,121,76],(t-1.507)*4+.065*cos(6*a)+.1*w)
          ao=1-.29*bell((t-1.519)/.022)-.31*bell(panel/.076)+.14*bell((panel-.14)/.08)
          if(abs(panel-.086)<.014&&cos(276*y)>.1)ao*=.69
          break
        }
        case 'pin':{
          const u=.82*(X-.146)-.57*(z-.188),v=y-1.57,r=hypot(u,v)
          if(r>.034)return brass
          const star=atan2(v,u)-.36
          c=r>.031||r*(1+2.9*abs(sin(star*2)))<.032||r*(1+1.7*abs(sin(star*4)))<.019?[104,49,26]:[239,210,153]
          return [c,undefined,1,0,.4,0]
        }
        case 'brass':return brass
        case 'scarf':case 'knot':
          c=mix([132,59,32],[210,119,70],.52+.34*n[1]+.13*sin(y*161+X*34))
          ao=1-.33*clamp((y-1.13)*18)-.22*bell((x+.58*(y-1.12)-.017)/.006)*clamp(z*8)
          break
        case 'cape':{
          const angle=atan2(X/.268,z/.163),edge=y-hem(angle)
          const split=.039+.044*clamp((1.12-y)*6)
          if(z>0&&x<split)c=x<.002?[176,141,101]:cream
          else {
            c=mix(teal,[79,125,115],.21+.27*n[1]+.14*w)
            if(edge<.009||z>0&&x<split+.009)c=[26,69,66]
            if(abs(edge-.025)<.0028&&cos(51*angle)>-.11&&!(z>0&&x<split+.02))c=[192,169,129]
          }
          ao=1-.44*clamp((y-1.055)*11)-.28*bell((X+.78*(y-1.005)+.042)/.031)*clamp(-z*8)
          break
        }
        case 'vest':{
          const edge=x-vestEdge(y)
          c=z>0&&edge<0?cream:teal
          if(z>0&&(abs(edge-.009)<.004||abs(edge-.068)<.003||x<.003))ao=.66
          if(z<0&&abs(abs(a)-2.48)<.023)ao=.77
          if(y<.707&&c===teal)c=[34,73,72]
          if(z>0&&x<.044&&y<.777-1.8*x)ao*=.8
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
          if(edge<.514)c=[66,76,95]
          if(x<.004||abs(edge-.468)<.004||abs(x-.14)<.003&&edge>.523)ao*=.68
          break
        }
        case 'tights':c=[140,117,102];ao=1-.51*clamp((y-.407)*19)-.37*clamp((.292-y)*23);break
        case 'lace':c=[144,97,62];break
        case 'sole':
          c=y>.028?[91,57,37]:[47,34,27]
          if(y<.017&&cos(z*176)>.55)ao=.56
          break
        case 'boot':case 'cuff':{
          const u=abs(x-.136-.17*max(0,z))
          c=mix([60,34,24],[132,79,54],.39+1.8*z+.13*sin(h*126)+.19*n[1])
          if(tag==='cuff')c=y>.26||y<.204?[95,52,33]:[121,72,47]
          if(z>.04&&u<.041&&y>.095)c=[75,39,27]
          if(z>.04&&abs(u-.04)<.004&&y>.092||abs(y-.061)<.003)ao=.64
          if(abs(z-.129)<.004&&y<.102||abs(y-.053)<.003)c=[71,35,25]
          break
        }
        case 'strap':case 'backStrap':{
          const u=X+.82*(y-.95)+(tag==='strap'?.004:-.009)
          c=abs(abs(u)-.018)<.0026?[83,42,29]:[111,62,41]
          break
        }
        case 'bag':case 'flap':case 'tab':{
          const u=.34*(X-.252-.14*(y-.68))-.94*(z+.084-.16*(y-.68)),v=y+.12*u
          c=tag==='bag'?[94,50,33]:tag==='tab'?[83,42,27]:[125,68,42]
          if(abs(v-.676)<.003&&sin(u*254)>0||abs(v-.58)<.003)c=[173,111,69]
          if(tag==='bag')ao=1-.52*clamp((v-.62)*20)
          if(tag==='tab'||abs(abs(u)-.109)<.003||abs(v-.668)<.003)ao*=.74
          break
        }
        case 'tie':c=[104,54,30];break
        case 'belt':c=abs(y-.827)<.023&&(z<0||hypot(x-.072,y-.827)>.005)?[104,56,35]:[64,34,23];break
      }
      const leather=['strap','backStrap','belt','band','bag','flap','tab','boot','cuff','tie'].includes(tag)
      return [c,undefined,ao,0,leather ? .57 : .86,.25]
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
