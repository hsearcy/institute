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
    joint('body',[0,.68,0])
    const round=t=>Math.sign(t)*abs(t)**.46
    const box=(tag,rows,warp=p=>p,side=1)=>sweep(tag,12,rows,([y,w,d,x,z],a)=>
      warp([x+side*w*round(sin(a)),y,z+d*round(cos(a))]))
    loft('shirt',14,[[.718,.151,.106],[.775,.163,.124],[.813,.148,.12],
      [.924,.142,.116],[1.047,.163,.12],[1.105,.113,.085]])
    loft('skin',10,[[1.079,.075,.071],[1.219,.078,.08]])
    // Turn both front edges of the denim back into the shirt.
    const opening=y=>.047+.079*abs(y-.977)+.38*max(0,y-1.011)
    sweep('vest',26,[[.764,.178,.135],[.776,.189,.147],[.891,.166,.139],
      [1.013,.177,.144],[1.102,.176,.112],[1.13,.116,.089]],([y,w,d],a,i,j)=>{
      const edge=Math.asin(opening(y)/w)
      if(j===0||j===25)return [(j?-1:1)*opening(y),y,.069]
      const angle=edge+(2*PI-2*edge)*(j-1)/23
      return [w*sin(angle),y+(i<2?.018:0)*sin(angle)**2,d*cos(angle)]
    })
    for(const s of [-1,1]){
      stem('lapel',6,[[s*.053,.979,.132,.004],[s*.089,1.04,.119,.032,.014],[s*.113,1.112,.071,.027,.014]])
      box('pocket',[[.93,.021,.008,.117,.102],[.941,.033,.013,.117,.102],
        [1.014,.034,.014,.117,.106]],([x,y,z])=>[s*x,y,z-.71*(x-.117)],s)
      box('flap',[[.978,.011,.01,.117,.117],[.989,.033,.012,.117,.115],
        [1.016,.035,.011,.117,.112]],([x,y,z])=>[s*x,y,z-.71*(x-.117)],s)
    }
    // Kerchief with a low point at the breast and a climbing diagonal fold.
    const drop=a=>max(0,cos(a))*(1-abs(sin(a)))
    loft('red',32,[[1.087,.122,.146],[1.098,.133,.157],[1.12,.139,.167],
      [1.143,.137,.164],[1.159,.129,.151],[1.18,.095,.1]],
      ([x,y,z],a,i)=>[x,y-[.126,.122,.112,.102,.08,.052][i]*drop(a),z])
    loft('fold',32,[[1.117,.125,.141],[1.133,.14,.166],[1.152,.143,.171],
      [1.166,.135,.163],[1.18,.119,.133],[1.181,.092,.096]],
      ([x,y,z],a)=>[x,y-.058*max(0,cos(a))**4+.017*sin(2*a-.4),z-.006])

    loft('sling',18,[[.644,.199,.135],[.687,.196,.137]],
      ([x,y,z],a)=>[x,y+.23*x,z*(1+.095*sin(a)**2)])
    loft('belt',21,[[.696,.162,.114],[.703,.17,.127],[.755,.169,.126],[.764,.158,.115]])
    box('buckle',[[.694,.032,.009,0,.131],[.701,.044,.014,0,.131],
      [.756,.044,.014,0,.131],[.764,.032,.009,0,.131]])
    const pouch=([x,y,z])=>[x-.003+.18*(y-.652)-.49*(z-.101),y-.18*(x+.181),z-.017+.54*(x+.181)]
    box('pouch',[[.571,.047,.028,-.181,.101],[.585,.061,.037,-.181,.101],
      [.701,.061,.037,-.181,.101],[.728,.047,.024,-.181,.101]],pouch)
    box('cover',[[.646,.04,.011,-.181,.143],[.66,.061,.017,-.181,.14],
      [.721,.061,.019,-.181,.125],[.735,.046,.018,-.181,.11]],pouch)
    stem('loop',6,[[.14,.739,.053,.012],[.177,.712,.094,.012],[.188,.69,.107,.01]])
    oval('orb',[.195,.664,.097],[.062,.062,.062],20,10)
    oval('catch',[.221,.669,.15],[.022,.022,.012],14,5,([x,y,z])=>[x,y,z-.47*(x-.22)])

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.161,1.037,0])
      const arm=(tag,rows,count=12)=>stem(tag,count,rows.map(([x,y,...r])=>[s*(x+.084*max(0,.9-y)),y,...r]))
      arm('linen',[[.128,1.056,0,.057],[.167,1.029,0,.074],[.208,.957,0,.065],
        [.228,.937,0,.074],[.241,.919,0,.064],[.262,.886,0,.062]])
      arm('roll',[[.224,.945,0,.066],[.238,.929,0,.076],[.253,.9,0,.07],
        [.259,.891,0,.078],[.268,.881,0,.077],[.275,.869,0,.064]])
      joint('forearm'+side,[s*.259,.887,0],'arm'+side)
      arm('skin',[[.237,.927,0,.051],[.262,.884,0,.052],[.285,.845,.005,.048],
        [.326,.775,.013,.037],[.358,.735,.02,.036]])
      arm('band',[[.318,.78,.014,.044],[.325,.772,.015,.054],
        [.348,.736,.02,.05],[.354,.729,.023,.041]])
      arm('glove',[[.346,.751,.019,.038,.041],[.369,.705,.025,.043,.054],
        [.39,.669,.031,.039,.058],[.4,.641,.033,.034,.056],[.402,.629,.034,.028,.05]])
      arm('glove',[[.368,.704,.051,.029],[.358,.685,.069,.027],[.347,.659,.078,.022],[.346,.646,.08,.02]],8)
      arm('skin',[[.347,.655,.079,.018],[.346,.628,.086,.017],[.349,.613,.088,.014],[.352,.608,.088,.006]],8)
      for(let j=0;j<4;j++){
        const z=-.006+.026*j,y=.558+.009*abs(j-2)+.008*max(0,1-j)
        const x=.428-.006*j
        arm('skin',[[x-.019,.65,z,.018,.014],[x-.004,.613,z,.016,.013],
          [x,y+.024,z,.014,.012],[x-.003,y+.006,z,.012,.011],[x-.006,y,z,.006,.005]],8)
      }

      joint('leg'+side,[s*.094,.627,0])
      joint('shin'+side,[s*.119,.412,.012],'leg'+side)
      const leg=(tag,rows,count=12)=>loft(tag,count,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
        ([x,y,z],a)=>{
          if(tag!=='pants')return [x,y,z]
          // Each thigh becomes half of the waistband at the centre seam.
          if(y>.56){
            const angle=.75*Math.asin(s*sin(a))+.125*PI
            const r=y>.7 ? .156 : y>.62 ? .178 : .19
            const u=angle<=0 ? -.002+.005*angle : r*sin(angle)
            const v=Math.sign(z)*(y>.7 ? .109 : .119)*cos(angle)
            return mix([x,y,z],[s*u,y,v],(y-.55)*13)
          }
          return [x,y+.01*sin(3*a+63*y)+.006*cos(2*a+52*y),z]
        })
      leg('pants',[[.304,.072,.072,.128,0],[.324,.085,.083,.126,0],[.357,.098,.096,.125,.003],
        [.383,.088,.088,.123,.008],[.412,.095,.1,.119,.01],[.457,.094,.101,.117,.007],
        [.551,.102,.105,.104,0],[.59,.101,.111,.087,0],[.636,.097,.109,.093,0],[.724,.08,.088,.082,0]])
      const cargo=([x,y,z])=>[s*(.19+.49*x+.87*z-.13*(y-.504)),y,.04-.87*x+.49*z]
      box('cargo',[[.431,.043,.016,0,0],[.444,.061,.024,0,0],[.557,.059,.021,0,0]],cargo,s)
      box('tab',[[.516,.038,.012,0,.02],[.524,.062,.014,0,.02],[.565,.064,.012,0,.012]],cargo,s)
      leg('skin',[[.216,.05,.051,.131,0],[.345,.061,.06,.128,0]],10)
      // Turn the toe out around the heel without lifting the tread.
      function boot(tag,rows){
        sweep(tag,16,rows,([y,w,d,z=0],a)=>{
          const u=w*(.63*round(sin(a))+.37*sin(a)),v=z+d*(.65*round(cos(a))+.35*cos(a))
          return [s*(.131+.235*v)+.972*u,y,.972*v-s*.235*u]
        })
      }
      boot('sole',[[0,.077,.141,.048],[.009,.085,.154,.048],[.037,.085,.154,.048],[.044,.08,.151,.048]])
      boot('boot',[[.036,.081,.15,.048],[.069,.082,.15,.047],[.093,.079,.139,.043],[.107,.075,.127,.036],
        [.123,.071,.104,.016],[.157,.065,.079],[.232,.066,.072]])
      boot('bootTop',[[.19,.067,.074],[.203,.077,.082],[.251,.077,.081],[.264,.066,.072]])
      for(let i=0;i<4;i++){
        const y=.113+i*.03,z=[.15,.098,.082,.08][i]
        for(const k of [-1,1])stem('lace',5,[-1,0,1].map(t=>{
          const v=z-[.025,.015,.006,.003][i]*t+.01*(1-abs(t))
          return [s*(.131+.235*v)+k*t*.034,y+.015*t,.972*v-s*.235*k*t*.034,.0058]
        }))
      }
    }
    joint('cloak',[.018,1.158,-.117])
    oval('knot',[.01,1.153,-.183],[.036,.038,.044],12,5)
    for(const s of [-1,1])stem('tail',10,[[.01+s*.013,1.157,-.184,.022],[s*.064,1.137,-.2,.039,.026],
      [s*.088,1.105+.006*s,-.217,.032,.02],[s*.114,1.063+.008*s,-.234,.004]])
    joint('head',[0,1.167,0])
    const portrait=new Set(),eyes=new Set()
    const pad=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2))
    const front=x=>.024+.176*Math.sqrt(max(0,1-(x/.179)**2))
    loft('face',44,[[1.16,.035,.057,0,.079],[1.166,.06,.089,0,.064],
      [1.18,.089,.119,0,.05],[1.203,.126,.143,0,.04],[1.232,.149,.153,0,.037],
      [1.26,.162,.162,0,.031],[1.283,.17,.17,0,.027],[1.304,.176,.173,0,.025],
      [1.324,.178,.175,0,.024],[1.343,.179,.176,0,.024],[1.363,.18,.177,0,.023],
      [1.385,.181,.178,0,.021],[1.404,.183,.179,0,.019],[1.437,.184,.178,0,.016],
      [1.499,.172,.168,0,.012],[1.554,.121,.135]],
      ([x,y,z])=>{
        const dx=abs(x)-.085
        const relief=.016*pad(dx-.026,y-1.281,.056,.039)-.017*pad(dx,y-1.341,.045,.032)
          +.009*pad(dx,y-1.394,.059,.022)+.009*pad(x,y-1.317,.019,.041)+.006*pad(x,y-1.223,.058,.024)
        const p=[x,y,z+clamp(z*9)*relief]
        if(z>.066)portrait.add(p)
        return p
      })
    oval('nose',[0,1.278,.201],[.027,.019,.025],14,5)
    oval('hair',[0,1.423,-.048],[.217,.205,.196],22,9)
    for(const s of [-1,1]){
      // The outer rings tuck into the socket. Only the domed front needs portrait UVs.
      sweep('eye',28,[[.78,-.036],[1.06,-.015],[1,.002],[.89,.006],[.67,.009],[.36,.011],[.14,.012]],
        ([r,d],a,i)=>{
          const u=-r*sin(a),v=r*cos(a),x=s*.085+.05*u
          const p=[x,1.338+.006*s*u+(v>0?.044:.034)*v,front(x)+d]
          if(i>=1)eyes.add(p)
          return p
        })
      stem('brow',9,[[.03,1.391,.005],[.038,1.392,.011],[.057,1.399,.013],
        [.093,1.419,.013],[.111,1.423,.011],[.13,1.419,.007],[.147,1.406,.0015]]
        .map(([x,y,r])=>[s*x,y+.004*s,front(x)+.004,r,r*.82]))
      oval('ear',[s*.177,1.31,.026],[.044,.058,.043],14,6,([x,y,z])=>
        [x+s*.23*(y-1.312),y,z-.015*pad(x-s*.194,y-1.316,.016,.026)*clamp(24*z)])
      for(let i=0;i<5;i++){
        const a=1.67+i*.33,tip=1.193+.009*cos(7*a)+.008*s*sin(i)+.032*(4-i)/4
        const lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.033,w]
        stem('hair',8,[lock(a,1.48,.163,.054),lock(a+.08,1.383,.183,.065),
          lock(a,i?1.29:1.372,.177,.058),lock(a-.03,i?tip+.029:1.329,.169,.028),
          lock(a-.015,i?tip:1.31,.16,.005)])
      }
      stem('hair',9,[[s*.151,1.511,.049,.047],[s*.179,1.445,.052,.052],
        [s*.172,1.375,.063,.029],[s*.167,1.344,.067,.016],[s*.166,1.314,.067,.004]])
    }
    // Subdivide the spine and radius together, keeping the two end points fixed.
    function tuft(rows){
      const curve=[rows[0]]
      for(let i=1;i<rows.length;i++){
        curve.push(mix(rows[i-1],rows[i],.25),mix(rows[i-1],rows[i],.75))
      }
      curve.push(rows.at(-1))
      stem(curve,10,curve)
    }
    for(const s of [-1,1]){
      tuft([[s*.07,1.566,-.051,.062],[s*.151,1.564,-.056,.087],
        [s*.215,1.551,-.071,.066],[s*.262,1.574,-.087,.028],[s*.279,1.619,-.111,.003]])
      tuft([[s*.106,1.538,.014,.062],[s*.171,1.476,.016,.077],
        [s*.209,1.443,-.017,.061],[s*.248,1.414,-.066,.041],[s*.292,1.426-.013*s,-.125,.004]])
      tuft([[s*.117,1.531,-.089,.065],[s*.155,1.446,-.139,.08],
        [s*.184,1.411,-.159,.064],[s*.218,1.361,-.186,.036],[s*.232,1.352,-.248,.003]])
      tuft([[s*.016,1.592,-.074,.073],[s*.047,1.523,-.173,.105],
        [s*.066,1.416,-.226,.079],[s*.017+.018,1.318+.016*s,-.256,.004]])
    }
    tuft([[.061,1.56,.064,.048],[-.016,1.603,.079,.074],[-.081,1.622,.071,.052],
      [-.125,1.658,.049,.032],[-.132,1.72,.017,.003]])
    tuft([[.106,1.56,.019,.036],[.068,1.634,.06,.042],
      [.031,1.655,.068,.023],[-.008,1.677,.076,.003]])
    tuft([[.084,1.567,.05,.042],[.119,1.618,.049,.031],
      [.113,1.663,.037,.022],[.073,1.715,.021,.003]])
    tuft([[.08,1.549,.035,.041],[.128,1.609,.091,.036],[.166,1.635,.122,.021],[.211,1.617,.136,.003]])
    tuft([[.031,1.579,.11,.055],[-.071,1.566,.123,.08],
      [-.151,1.514,.121,.068],[-.205,1.448,.079,.036],[-.274,1.432,.018,.003]])
    tuft([[-.023,1.573,.106,.058],[-.095,1.53,.158,.066],[-.146,1.471,.148,.042],
      [-.188,1.378,.125,.003]])
    tuft([[.054,1.578,.112,.053],[.016,1.549,.176,.071],
      [-.044,1.507,.207,.051],[-.074,1.459,.217,.023],[-.071,1.414,.221,.003]])
    tuft([[.081,1.571,.11,.044],[.076,1.534,.177,.058],[.058,1.48,.201,.03],[.01,1.43,.211,.003]])
    tuft([[.094,1.571,.103,.04],[.151,1.536,.122,.063],
      [.191,1.492,.116,.043],[.265,1.452,.045,.003]])
    tuft([[.1,1.567,.122,.034],[.134,1.528,.158,.05],[.15,1.477,.153,.036],[.151,1.398,.151,.004]])

    const brass=[[191,141,82],[.027,.013,.003],1,.54,.35,.11]
    const ink=[48,26,25],thread=[122,79,49],edge=[29,40,56]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),up=n[1],a=atan2(X,z),dash=t=>cos(330*t)>.02
      let c,ao=1
      if(Array.isArray(tag)||tag==='hair'){
        let strand=36*atan2(X,z+.045)-17*y,shine=1.509+.031*cos(6*a)
        if(Array.isArray(tag)){
          let distance=Infinity
          const p=[X,y,z]
          for(let i=1;i<tag.length;i++){
            const start=tag[i-1],axis=V.sub(tag[i],start),v=V.sub(p,start)
            const t=clamp(V.dot(v,axis)/V.dot(axis,axis)),d=V.sub(v,V.mul(axis,t))
            const r=V.dot(d,d)
            if(r>=distance)continue
            distance=r
            const cross=V.norm(V.cross(axis,[0,0,1]))
            strand=V.dot(d,cross)*169+.36*(i+t)
            shine=1.535+.028*cos(5*a+.4)
          }
        }
        const ridge=sin(strand+2*w)+.4*sin(2.4*strand+g)
        const glint=exp(-((y-shine+.008*ridge)**2/.00053))
        c=mix([30,21,28],[126,95,83],.24+.22*up+.079*ridge+.29*glint+.105*b)
        return [c,undefined,1-.25*clamp((1.38-y)*8),0,.56,.21]
      }
      switch(tag){
        case 'eye':{
          const dx=x-.085,dy=y-1.338-.12*dx
          const u=dx/.05,v=dy/(dy>0?.044:.034),r=hypot(u,v)
          if(r>.922-.14*v)return [ink,undefined,1,0,.55,.04]
          const q=(X-Math.sign(X)*.08)/.031,p=(y-1.338)/.035,iris=hypot(q,p)
          c=mix([255,253,243],[184,142,119],(v-.22)*.91)
          if(iris<1){
            c=mix([61,25,17],[212,121,47],.22-.74*p+.066*sin(22*atan2(q,p)))
            c=mix(c,ink,(iris-.8)*5.7)
            c=mix(c,[27,13,14],(.69-hypot(q,(p-.073)*.91))*16)
            if(hypot(q+.34,p-.36)<.196||hypot(q-.39,p+.36)<.104)
              return [[255,255,252],[.62,.59,.54],1,0,.17,0]
          }
          return [c,undefined,1,0,.21,0]
        }
        case 'brow':return [mix(ink,[76,43,36],.43+.38*up),undefined,1,0,.64,.12]
        case 'face':{
          c=mix([202,116,82],[247,175,123],(y-1.155)*8)
          c=mix(c,[241,111,91],.47*pad(x-.115,y-1.282,.052,.035))
          if(z>.086){
            const r=hypot((x-.085)/.053,(y-1.341)/.042)
            c=mix(c,[157,74,48],.56*clamp((1.36-r)*2.4))
            const smile=y-1.235-3.38*x*x-.052*X
            c=mix(c,[255,211,161],.57*pad(x,smile+.01,.043,.006))
            c=mix(c,[99,39,26],clamp((.0043-.02*x-abs(smile))*570)*clamp((.067-x)*330))
            c=mix(c,[112,42,29],pad(x-.063,smile-.001,.006,.006))
            ao-=.19*pad(x,y-1.261,.028,.012)+.12*pad(x-.08,y-1.393,.054,.017)
          }
          ao-=.26*clamp((y-1.391)*14)+.13*clamp((x-.129)*17)
          return [c,undefined,ao,0,.68,.12]
        }
        case 'ear':return [mix([233,148,99],[149,64,42],.72*pad(z-.026,y-1.312,.021,.032)+
          .78*pad(x-.193,y-1.316,.012,.031)),undefined,1,0,.65,.12]
        case 'nose':{
          c=mix([248,172,116],[218,115,82],.63*pad(x,y-1.27,.037,.013))
          return [mix(c,[139,64,45],pad(x-.014,y-1.268,.005,.004)),undefined,1,0,.63,.12]
        }
        case 'skin':return [[237,155,105],undefined,y>1 ? .58 : 1-.23*clamp(1-abs(y-.87)*23)-.23*clamp(1-abs(y-.31)*26),0,.64,.12]
        case 'knot':return [mix([112,25,29],[188,53,46],.47+.32*cos(215*(X+.22*y))+.2*up),undefined,1,0,.8,.29]
        case 'fold':case 'red':case 'tail':{
          const f=y+.09*drop(a)-.018*sin(2*a-.4)
          c=mix([86,15,22],[178,44,38],.45+.43*up+.17*sin(151*f+16*X)+.21*w)
          ao=1-.44*clamp((y-1.109)*14)-.17*exp(-((f-1.138)**2/.000064))
          if(tag==='tail'){
            c=mix([108,22,25],[193,51,41],.53+.32*up+.21*sin(169*(y+x)))
            ao=1-.19*clamp((y-1.11)*24)
          }
          break
        }
        case 'vest':case 'pocket':case 'flap':case 'lapel':{
          const u=x-opening(y),h=y-.764-.52*x*x
          c=mix([34,46,65],[87,111,139],.5+.23*up+.2*w+.16*b)
          if(tag==='vest'){
            const back=y-.977-.22*x
            if(z>0){
              if(u<.009||abs(u-.027)<.004||abs(y-.859+1.16*(x-.137))<.009&&abs(x-.137)<.017)c=edge
              if(abs(u-.006)<.0025&&dash(y))c=[101,116,132]
              if(X<0&&y<1.006){
                const button=hypot(u-.018,.028*sin(42*(y-.839)))
                if(button<.009)return brass
                if(button<.013)c=edge
              }
              if(X>0&&abs(u-.016)<.01&&abs(Math.sin(42*(y-.839)))<.18)c=edge
            }else if(abs(back)<.006||x<.004&&back<0)c=edge
            if(h<.009||abs(h-.026)<.005||x>.155&&y>1.006)c=edge
            if(abs(h-.017)<.003&&dash(X+z))c=[105,124,143]
            ao-=.36*clamp((y-.96)*9)*clamp((.16-x)*12)
          }else if(tag==='flap'){
            if(hypot(x-.117,y-.997)<.009)return brass
            if(y<.986+.21*abs(x-.117))c=edge
          }else if(tag==='pocket'){
            if(abs(x-.117)>.025||abs(x-.117)<.004||y<.941)c=edge
            ao=.84
          }else ao=1.12
          break
        }
        case 'shirt':case 'linen':case 'roll':
          c=mix([148,117,87],[239,220,183],.7+.24*up+.15*w+.085*cos(122*y+24*x))
          if(tag==='shirt')ao-=.25*clamp(x*15)+.3*clamp((y-.925)*13)
          if(tag==='linen')ao-=.21*clamp((.19-x)*19)+.22*clamp((1.09-y-.57*x)*20)
          if(tag==='roll'){
            const rim=y+.57*x-1.044
            if(abs(rim)<.004)c=[161,127,91]
            ao-=.19*clamp((rim-.015)*64)
          }
          break
        case 'pants':case 'tab':case 'cargo':{
          const fold=cos(106*y+26*x+2*w)
          c=mix([62,57,49],[126,123,96],.52+.32*up+.31*w+.058*fold)
          if(tag==='tab'&&hypot(x-.218,y-.54)<.008)c=[119,84,50]
          if(tag==='cargo'||tag==='tab'){
            if(abs(.49*(x-.19)-.87*(z-.04))>.05||y<.443||abs(y-.522)<.005)c=[58,54,44]
            if(tag==='cargo')ao=.86
          }else{
            const cuff=y-.328-.04*(x-.12)+.006*cos(24*x)
            if(x<.003||abs(cuff)<.004)c=[60,52,42]
            if(cuff<0)ao-=.14
            ao-=.12*pad(x-.078,y-.566+.21*x,.08,.011)
            if(z<-.085&&x>.043&&x<.127&&y>.595+.36*abs(x-.085)&&y<.663){
              if(abs(x-.085)>.038||y<.601+.36*abs(x-.085)||y>.658)c=[57,51,42]
              else ao+=.06
            }
            if(z>.085&&X>0&&abs(x-.027*clamp((y-.569)*35))<.003&&y>.569)c=[58,50,43]
            ao-=.16*clamp((y-.606)*12)+.18*clamp(1-x*27)
          }
          break
        }
        case 'orb':{
          const h=y-.664-.28*(X-.195)
          c=abs(h)<.007?[37,25,29]:h>0?mix([137,17,26],[208,36,39],up):[225,218,211]
          if(hypot(X-.185,y-.697)<.008&&z>.13)return [[255,246,221],[.4,.31,.3],1,0,.18,0]
          return [c,undefined,1,.14,.18,0]
        }
        case 'catch':{
          const r=hypot(X-.223,y-.669)
          c=r<.011?[245,235,225]:r<.015?[149,139,135]:ink
          return [c,undefined,1,.23,.22,0]
        }
        case 'loop':case 'lace':return [thread,undefined,1,0,.66,.31]
        case 'sole':{
          const tread=y<.013&&cos(154*(x+z))>.71
          return [y>.031?[81,48,35]:tread?[23,15,16]:[50,36,34],undefined,1,0,.74,.25]
        }
        case 'buckle':
          if(x>.032||abs(y-.729)>.023||X<.006&&abs(y-.729)<.004)return brass
          c=[70,34,21]
          break
        case 'cover':case 'pouch':
          if(tag==='cover'&&hypot(X+.204,y-.668)<.01)return brass
          c=tag==='cover'?[109,60,38]:[85,46,30]
          if(abs(y+.18*(X+.181)-.657)<.004)c=ink
          if(abs(X+.205-.18*(y-.652))<.016&&y>.617)c=[82,41,26]
          if(abs(abs(X+.205-.18*(y-.652))-.04)<.003&&dash(y))c=thread
          break
        case 'belt':case 'sling':case 'band':case 'glove':case 'boot':case 'bootTop':{
          const v=.972*z+.235*(x-.131)
          c=mix([46,25,21],[122,68,43],.46+.27*up+.18*w+.14*b)
          if(tag==='belt'){
            if(abs(y-.729)>.021||abs(x-.098)<.011)c=ink
            if(abs(x-.098)<.007)c=[113,82,59]
            if(hypot(x-.064,y-.729)<.004)c=ink
          }
          if(tag==='sling'&&abs(y-.23*X-.666)>.014)c=ink
          if(tag==='band'){
            const rim=abs(y+.6*x-.972)
            if(rim>.02)c=ink
            else if(rim>.015&&dash(z+x))c=thread
          }
          if(tag==='glove'){
            if(x>.405&&hypot((z-.033)/.024,(y-.702)/.014)<1)c=[210,128,83]
            if((y<.662&&abs(cos(121*(z+.006)))<.29)||abs(y-.645)<.003)c=ink
          }
          if(tag==='boot'){
            if(v>.131&&y<.109)c=[100,58,37]
            if(abs(v-.131)<.004||abs(y-.054)<.0025&&dash(v+x))c=ink
            if(y>.147&&v<.036)c=[109,41,29]
            if(y>.099&&v>.054){
              const u=abs(.972*(x-.131)-.235*z)
              if(u<.039)ao=.67
              if(abs(u-.044)<.004)c=ink
              if(hypot(u-.035,.012*sin(105*(y-.098)))<.008)c=[150,99,62]
            }
          }
          if(tag==='bootTop'){
            if(abs(y-.227)>.021)c=ink
            else if(abs(y-.227)>.014&&dash(v+x))c=thread
          }
          break
        }
      }
      const leather=['buckle','belt','sling','pouch','cover','band','glove','boot','bootTop'].includes(tag)
      return [c,undefined,ao,0,leather ? .48 : .84,leather ? .29 : .44]
    }
    const mesh=finish('Rival Flint',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Give the face extra pixels in Ink's atlas without scaling the mesh.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const points=face.map(i=>mesh.points[i])
      const [a,b,c]=points,n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)))
      const scale=points.every(p=>eyes.has(p)) ? 5 : points.every(p=>portrait.has(p)) ? 3 : 1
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
    // Blend along each limb, so a nearby hand cannot influence the pouch.
    // The arm coordinate follows the 31 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      head:[-.056,.052],cloak:[0,.132]
    }
    function influence(name,[x,y]){
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind==='cloak'?abs(x-px):kind==='head'?y-py:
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
  return {id:'rival_flint',name:'Rival Flint',seed:67,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
