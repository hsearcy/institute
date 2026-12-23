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
    const pad=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2))
    loft('coat',24,[[.686,.206,.145],[.734,.21,.155],[.829,.183,.139],[.882,.19,.146],
      [1.01,.21,.156],[1.097,.221,.142],[1.162,.192,.11],[1.206,.089,.082]])
    oval('skin',[0,1.227,0],[.083,.134,.081],12,4)
    loft('belt',24,[[.782,.193,.151],[.791,.209,.165],[.843,.203,.158],[.853,.188,.144]])
    box('buckle',[[.777,.032,.009,0,.162],[.787,.046,.014,0,.162],
      [.847,.046,.014,0,.162],[.857,.032,.009,0,.162]])
    // The scarf folds dip at the throat and wrap over the waistcoat.
    loft('scarf',24,[[1.122,.08,.132],[1.15,.112,.147],[1.161,.107,.138],
      [1.18,.126,.15],[1.196,.117,.132],[1.214,.127,.141],[1.243,.101,.107]],
      ([x,y,z],a,i)=>[x,y-(.108-i*.008)*max(0,cos(a))**3+.069*x*sin(i),z+.029])
    const edge=y=>.018+.3*(y-.84)
    const chest=(x,y)=>.165-1.85*x*x-.36*max(0,y-1.035)-.1*max(0,1-y)
    for(const s of [-1,1]){
      const panel=(tag,rows)=>sweep(tag,10,rows,([y,l,r,d],a)=>{
        const x=l+(r-l)*(.5+.5*s*round(sin(a)))
        return [s*x,y,d+chest(x,y)+.014*round(cos(a))]
      })
      panel('lapel',[[.839,.014,.09,0],[.882,.031,.115,.003],[1.044,.079,.18,.008],
        [1.087,.092,.195,.012],[1.118,.101,.131,.016]])
      panel('collar',[[1.077,.178,.195,.013],[1.115,.094,.189,.018],[1.172,.098,.153,.035],
        [1.227,.095,.14,.03],[1.259,.104,.129,-.009]])
      stem('collar',7,[[s*.124,1.202,.103,.032],[s*.12,1.21,.046,.046],
        [s*.105,1.215,-.05,.048],[s*.07,1.218,-.101,.04],[0,1.22,-.123,.039]])
      const braid=path=>stem('braid',6,path.map(([x,y,d])=>[s*x,y,chest(x,y)+d,.006]))
      braid([[.017,.85,.014],[.079,1.044,.022],[.102,1.118,.03],[.131,1.118,.03],
        [.195,1.087,.026],[.18,1.044,.022],[.115,.882,.017],[.095,.847,.01]])
      braid([[.097,1.116,.033],[.098,1.172,.05],[.095,1.227,.045],[.104,1.259,.005],
        [.129,1.259,.005],[.14,1.227,.045],[.153,1.172,.05],[.189,1.115,.033],
        [.194,1.077,.027],[.178,1.077,.027],[.099,1.116,.033]])
      for(let j=0;j<3;j++){
        const y=.906+j*.072,x=.092+.022*j,d=chest(x,y)+.022
        stem('loop',5,[[s*x,y,d-.005,.005],[s*(x-.036),y+.005,d+.005,.005]])
        oval('button',[s*x,y,d],[.018,.018,.012],10,4)
      }
    }
    box('pouch',[[.658,.042,.03,-.176,.115],[.676,.066,.047,-.171,.12],
      [.76,.062,.043,-.165,.115],[.819,.051,.031,-.157,.099]])
    box('flap',[[.727,.024,.012,-.173,.166],[.75,.063,.018,-.17,.159],
      [.802,.06,.021,-.163,.136],[.823,.051,.019,-.157,.115]])
    oval('brass',[-.173,.749,.182],[.013,.013,.006],8,3)
    // Hang a six pane lantern from a bowed wire handle.
    stem('brass',6,Array.from({length:11},(_,i)=>{
      const a=PI*i/10
      return [.169+.04*cos(a),.734+.086*sin(a),.17-.084*sin(a)**2,.006]
    }))
    const lamp=(tag,rows)=>loft(tag,12,rows.map(([y,r])=>[y,r,r,.169,.17]))
    lamp('brass',[[.573,.021],[.59,.056],[.601,.062],[.612,.054],[.701,.046],[.712,.064],
      [.721,.061],[.747,.032],[.76,.023]])
    lamp('glass',[[.607,.05],[.628,.057],[.684,.057],[.709,.049]])
    for(let i=0;i<6;i++){
      const a=i*PI/3
      stem('brass',5,[.603,.711].map(y=>[.169+.058*sin(a),y,.17+.058*cos(a),.0065]))
    }
    joint('cloak',[0,.834,-.105])
    for(const s of [-1,1]){
      // The split tails wrap around the hips and flare behind the knees.
      sweep('tail',24,[1,.94,.58,.24,0],(t,a)=>{
        const u=.5+.5*s*round(sin(a)),angle=.26+.29*t+(PI-.26-.38*t)*u
        const r=.176+.094*t+(.01+.005*t)*round(cos(a))+.012*t*sin(17*u)
        return [s*r*sin(angle),.816-t*(.19+.24*u+.025*sin(7*u)),r*.76*cos(angle)-.07*t*t]
      })
    }
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.202,1.109,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.143,1.129,0,.071],[.184,1.118,0,.092],[.216,1.083,0,.091],
        [.246,1.021,0,.08],[.271,.953,0,.079],[.298,.909,0,.061]],14)
      arm('patch',[[.14,1.137,0,.082],[.177,1.13,0,.098],[.204,1.107,0,.099],
        [.226,1.064,0,.096],[.231,1.056,0,.089]],14)
      joint('forearm'+side,[s*.295,.914,0],'arm'+side)
      arm('sleeve',[[.272,.959,0,.064],[.291,.922,0,.073],[.315,.888,.001,.072],
        [.351,.814,.014,.063],[.381,.76,.024,.049]],12)
      arm('cuff',[[.348,.823,.012,.063],[.35,.816,.014,.074],[.385,.751,.026,.071],
        [.391,.745,.027,.056]],10)
      oval('button',[s*.372,.782,.09],[.014,.014,.01],8,3)
      arm('skin',[[.374,.771,.02,.039],[.39,.734,.027,.039],[.407,.706,.034,.043,.054],
        [.421,.679,.039,.037,.055],[.432,.661,.04,.024,.047]],9)
      arm('skin',[[.401,.713,.058,.021],[.395,.689,.079,.022],[.388,.662,.09,.017],
        [.389,.642,.092,.014],[.394,.635,.09,.008]],7)
      for(let j=0;j<4;j++){
        const z=.002+.026*j,y=.586+.008*abs(j-2)+.008*max(0,1-j),x=.477-.007*j
        arm('skin',[[.417,.687,z,.02,.014],[.434-.002*j,.66,z,.019,.015],
          [x-.009,y+.031,z+.004,.017,.013],[x,y+.009,z+.006,.013,.011],
          [x-.005,y,z+.005,.007]],8)
      }

      joint('leg'+side,[s*.1,.684,0])
      joint('shin'+side,[s*.12,.386,.008],'leg'+side)
      loft('pants',14,[[.264,.07,.07,s*.123],[.308,.093,.089,s*.123],[.334,.097,.094,s*.122],
        [.358,.085,.085,s*.121],[.401,.088,.093,s*.12],[.52,.099,.105,s*.113],
        [.643,.109,.125,s*.105],[.739,.092,.129,s*.097]],
        ([x,y,z],a)=>[x,y+.01*sin(a*3)*clamp((.45-y)*9),z])
      const shoe=(u,y,v)=>[s*(.121+.19*v)+.982*u,y,.982*v-s*.19*u]
      function boot(tag,rows){
        sweep(tag,14,rows,([y,w,d,z=0],a)=>{
          const u=w*(.39*round(sin(a))+.61*sin(a)),v=z+d*(.44*round(cos(a))+.56*cos(a))
          return shoe(u,y,v)
        })
      }
      boot('sole',[[0,.078,.146,.046],[.01,.085,.155,.046],[.035,.085,.155,.046],[.042,.081,.15,.046]])
      boot('boot',[[.035,.081,.15,.046],[.064,.082,.149,.046],[.085,.079,.144,.044],[.103,.077,.135,.037],
        [.12,.074,.107,.016],[.147,.069,.082],[.192,.065,.07],[.276,.078,.082]])
      boot('welt',[[.233,.077,.079],[.247,.087,.092],[.298,.092,.095],[.307,.085,.09]])
      boot('strap',[[.144,.073,.084],[.177,.071,.08]])
      for(const [y,z] of [[.161,.083],[.269,.094]]){
        box('clasp',[[y-.021,.029,.009,s*.143,z],[y+.021,.029,.009,s*.143,z]],8)
      }
    }
    joint('head',[0,1.242,0])
    const portrait=new Set(),eyes=new Set()
    const front=x=>.02+.187*Math.sqrt(max(0,1-(x/.191)**2))
    loft('face',36,[[1.235,.049,.078,0,.073],[1.246,.078,.096,0,.067],
      [1.265,.105,.118,0,.055],[1.29,.129,.139,0,.042],[1.32,.147,.155,0,.038],
      [1.345,.164,.169,0,.034],[1.367,.176,.177,0,.03],[1.388,.185,.181,0,.027],
      [1.409,.189,.184,0,.024],[1.425,.19,.186,0,.021],[1.445,.191,.187,0,.02],
      [1.466,.192,.188,0,.019],[1.488,.194,.189,0,.018],[1.513,.196,.191,0,.016],
      [1.542,.197,.191,0,.016],[1.592,.187,.181,0,.012],[1.656,.131,.15]],
      ([x,y,z])=>{
        const dx=abs(x)-.079
        const relief=.015*pad(dx-.025,y-1.382,.054,.038)-.016*pad(dx,y-1.44,.048,.034)
          +.008*pad(dx,y-1.499,.055,.02)+.012*pad(x,y-1.41,.021,.043)
          +.006*pad(x,y-1.34,.061,.03)-.004*pad(dx+.021,y-1.346,.017,.012)
        const p=[x,y,z+clamp(z*9)*relief]
        if(z>.08)portrait.add(p)
        return p
      })
    loft('nose',14,[[1.367,.009,.011,0,.208],[1.371,.028,.026,0,.219],
      [1.378,.037,.03,0,.223],[1.389,.034,.035,0,.227],[1.398,.028,.029,0,.22],
      [1.415,.019,.022,0,.215],[1.43,.012,.016,0,.208]])
    for(const s of [-1,1]){
      // Recess the rim in the cheek and wrap the cornea around the head.
      sweep('eye',22,[[.76,-.033],[1.04,-.013],[1,.003],[.91,.006],[.69,.009],[.4,.011],[.16,.012]],
        ([r,d],a,i)=>{
          const u=-r*sin(a),v=r*cos(a),x=s*.079+.046*u
          const p=[x,1.44+.004*s*u+(v>0?.027:.019)*v,front(x)+d]
          if(i>=2)eyes.add(p)
          return p
        })
      stem('brow',8,[[.04,1.504,.005],[.046,1.507,.012],[.068,1.517,.014],
        [.091,1.52,.012],[.112,1.519,.009],[.132,1.517,.006],[.145,1.502,.0015]]
        .map(([x,y,r])=>[s*x,y+.004+.003*s,front(x)+.005,r,r*.75]))
      oval('ear',[s*.185,1.412,.024],[.04,.055,.043],14,6,([x,y,z])=>
        [x+s*.22*(y-1.425)-s*.016*pad(z-.032,y-1.417,.021,.031)*clamp((s*x-.189)*40),y,z-.014*pad(x-s*.198,y-1.42,.017,.03)*clamp(z*22)])
      // Tip the round frames back toward the ears.
      stem('rim',6,Array.from({length:29},(_,i)=>{
        const a=2*PI*i/28
        return [s*(.079+.061*sin(a)),1.432+.061*cos(a),.222-.017*sin(a),.0053]
      }))
      stem('rim',5,[[s*.139,1.438,.205,.006],[s*.159,1.44,.196,.0055],
        [s*.197,1.452,.068,.004],[s*.203,1.455,.026,.004],[s*.201,1.436,-.009,.004]])
      oval('brass',[s*.023,1.418,.23],[.006,.012,.009],7,3)
    }
    stem('rim',6,[[-.018,1.435,.239,.005],[-.01,1.443,.242,.005],[0,1.445,.243,.005],
      [.01,1.443,.242,.005],[.018,1.435,.239,.005]])

    loft('hair',28,[[1.281,.109,.111],[1.342,.182,.149],[1.443,.205,.186],[1.535,.221,.213],
      [1.617,.207,.205],[1.668,.156,.171],[1.696,.087,.109],[1.705,.031,.045]],
      ([x,y,z],a,i)=>{
        const wave=.009*cos(10*a+y*20)+.006*sin(6*a-24*y)
        return [x+wave*sin(a),y+max(0,cos(a))**1.2*[.329,.284,.193,.117,.061,.015,0,0][i],z-.036+wave*cos(a)]
      })
    for(const s of [-1,1]){
      for(let i=0;i<5;i++){
        const a=1.76+i*.31,h=1.295+.032*cos(i*2+s)+.067*(i===0)
        const lock=(da,y,r,w)=>[s*r*sin(a+da),y,r*cos(a+da)-.024,w]
        stem('hair',7,[lock(-.08,1.572,.161,.04),lock(.08,1.51,.19,.064),
          lock(.1,1.454,.195,.06),lock(-.058,1.396,.189,.053),lock(-.12,h+.044,.181,.04),
          lock(-.06,h+.012,.176,.026),lock(.08,h,.182,.014),lock(.15,h+.018,.197,.002)])
      }
      const curl=(rows,tag='hair',sides=8)=>stem(tag,sides,rows.map(([x,y,z,r])=>[s*x,y+.008*s,z,r]))
      curl([[.004,1.6,.187,.019],[.033,1.633,.181,.035],[.066,1.644,.172,.043],
        [.098,1.634,.164,.045],[.115,1.6,.164,.039],[.112,1.578,.184,.025],
        [.099,1.557,.192,.015],[.084,1.55,.196,.008],[.072,1.561,.195,.002]],'fringe')
      curl([[.021,1.637,.092,.042],[.086,1.655,.104,.065],[.145,1.631,.115,.06],
        [.163,1.593,.114,.053],[.181,1.56,.119,.045],[.215,1.544,.122,.036],
        [.249,1.551,.113,.021],[.272,1.576,.102,.011],[.257,1.604,.098,.002]])
      curl([[.137,1.607,.055,.043],[.189,1.569,.082,.05],[.204,1.523,.075,.04],
        [.19,1.485,.094,.032],[.17,1.459,.106,.019],[.173,1.428,.097,.004]])
      curl([[.217,1.55,.125,.003],[.211,1.521,.128,.01],[.192,1.501,.125,.014],
        [.168,1.478,.127,.009],[.161,1.445,.12,.001]],'silver')
      for(let i=0;i<4;i++){
        const a=1.34+.5*i,h=.026*sin(3*i+s)
        const wave=(r,y,d,w)=>[r*sin(a+d),y+h,r*cos(a+d)-.018,w]
        curl([wave(.072,1.654,0,.047),wave(.134,1.642,.12,.066),wave(.184,1.604,.05,.064),
          wave(.208,1.56,-.1,.056),wave(.225,1.519,-.13,.04),wave(.248,1.498,-.05,.026),
          wave(.269,1.503,.04,.014),wave(.273,1.528,.08,.002)],'hair',7)
      }
      curl([[.081,1.648,.073,.042],[.144,1.647,.071,.049],[.19,1.639,.058,.034],
        [.222,1.65,.037,.023],[.238,1.681,.022,.011],[.209,1.704,.016,.002]])
    }
    for(let i=0;i<3;i++){
      const x=-.134+.12*i,z=.084+.018*sin(i*3),h=[-.041,0,-.024][i]
      stem('hair',8,[[x,1.651,z,.041],[x+.025,1.685+h*.7,z+.007,.043],[x+.01,1.72+h,z,.025],
        [x-.017,1.742+h,z-.014,.012],[x-.044,1.727+h,z-.024,.002]])
    }
    const brass=[[174,108,36],[.02,.008,.001],1,.52,.32,.12]
    const ink=[53,28,22],gold=[206,151,83],thread=[46,22,29]
    function scroll(u,v){
      const x=u-Math.round(u),y=v-Math.round(v)
      return abs(hypot(x,y)-.26-.055*atan2(y,x))<.051
    }
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.032),up=n[1]
      const dash=t=>sin(t*335)>.04
      let c,ao=1
      switch(tag){
        case 'eye':{
          const dx=x-.079,dy=y-1.44-.004*dx/.046
          const u=dx/.046,v=dy/(dy>0?.027:.019),r=hypot(u,v)
          if(r>.918-.154*v)return [ink,undefined,1,0,.55,.04]
          const q=(X-Math.sign(X)*.076)/.024,p=(y-1.44)/.024,iris=hypot(q,p)
          c=mix([255,238,191],[166,115,97],(v-.34)*1.1)
          if(iris<1){
            c=mix([67,29,19],[241,154,50],.21-.76*p+.068*sin(22*atan2(q,p)))
            c=mix(c,ink,(iris-.81)*5.6)
            c=mix(c,[26,14,14],(.613-hypot(q,(p-.075)*.93))*18)
            if(hypot(q+.35,p-.41)<.195||hypot(q-.35,p+.29)<.106)
              return [[255,255,251],[.6,.58,.53],1,0,.16,0]
          }
          return [c,undefined,1,0,.23,0]
        }
        case 'brow':return [mix(ink,[85,53,37],.57+.34*up),undefined,1,0,.61,.12]
        case 'face':{
          c=mix([196,117,83],[248,179,132],(y-1.22)*8)
          c=mix(c,[241,109,76],.47*pad(x-.116,y-1.384,.057,.035))
          const beard=clamp((1.28+3.7*x*x-y)*48)*clamp((1.405-y)*32)*clamp((z+.012)*22)
          const stubble=sin(660*x-218*y+1.8*b)*sin(239*y+7*g)
          c=mix(c,[74,55,46],(.26+.28*stubble)*beard)
          if(z>.077){
            const dx=x-.079,dy=y-1.44
            const r=hypot(dx/.048,(dy-.08*dx)/.033)
            c=mix(c,[157,77,45],.69*clamp((1.4-r)*2))
            c=mix(c,[255,183,68],.25*clamp((.066-hypot(dx,dy+.006))*170))
            const crease=abs(dy+.036-4*dx*dx)
            const fold=abs(x-.085+9*(y-1.328)**2)
            if(crease<.002&&abs(dx)<.038||fold<.0026&&y>1.307&&y<1.359||
              dx>.044&&dx<.067&&abs(dy+.006+.44*(dx-.045))<.002)c=mix(c,ink,.46)
            if(abs(y-1.565-1.1*x*x)<.002&&x<.067)c=mix(c,ink,.22)
            const t=x/.078,lip=y-1.333-.014*t*t-.023*X
            const gap=.039*max(0,1-t*t)
            c=mix(c,[77,47,35],(.34+.3*stubble)*pad(x,lip-.01,.057,.006))
            c=mix(c,[193,81,54],.64*pad(x,lip+gap,.055,.01))
            c=mix(c,[255,208,161],.62*pad(x,lip+gap+.012,.041,.006))
            c=mix(c,[105,44,26],pad(x-.074,lip,.006,.008))
            if(t<1&&lip<.003&&lip>-gap-.002){
              c=[66,24,21]
              if(lip<-.002&&lip>-.018+.012*t*t&&t<.89)return [mix([255,250,223],[224,167,119],t*t),[.14,.12,.09],1,0,.37,0]
              if(lip<-.028-.02*t*t)c=mix([223,114,85],[152,51,51],t)
            }
            ao-=.23*pad(x,y-1.369,.031,.013)
          }
          ao-=.34*clamp((y-1.5)*9)+.15*clamp((x-.138)*17)
          return [c,undefined,ao,0,.66,.13]
        }
        case 'ear':return [mix([243,149,111],[146,65,46],.76*pad(x-.197,y-1.42,.017,.029)+.77*pad(z-.03,y-1.416,.021,.032)),undefined,1,0,.66,.12]
        case 'nose':{
          c=mix([229,142,98],[206,104,73],.53*pad(x,y-1.383,.032,.015))
          c=mix(c,[104,49,34],pad(x-.021,y-1.374,.007,.004))
          return [c,undefined,1,0,.55,.1]
        }
        case 'skin':return [[226,151,106],undefined,1-.33*clamp((y-1.18)*14)-.26*clamp(1-abs(y-.758)*26),0,.64,.12]
        case 'hair':case 'fringe':case 'silver':{
          const flow=tag==='fringe'?hypot(x-.043,y-1.585):z>.09?x+.022*sin(39*y+8*x):a+.13*sin(27*y+4*a)
          const strand=sin((z>.09?340:68)*flow+1.3*w)+.45*sin(355*y+212*x+2*b)
          const shine=pad(y-1.57-.065*cos(a*4),0,.022,1)
          c=mix([33,21,20],[112,84,70],.37+.21*up+.14*strand+.21*shine+.1*b)
          if(tag==='silver')c=mix([86,74,66],[175,165,147],.55+.3*strand)
          return [c,undefined,1-.29*clamp((1.48-y)*7),0,.55,.19]
        }
        case 'rim':return [[155,88,29],[.019,.007,.001],1,.63,.23,.08]
        case 'button':return n[2]>.42&&n[2]<.78?[ink]:brass
        case 'brass':return brass
        case 'glass':return [[250,165,48],[.7,.25,.025],1,0,.21,.09]
        case 'loop':case 'braid':c=mix([165,98,40],gold,.73+.23*sin(540*(x+y+z)));break
        case 'scarf':{
          const v=y-.53*x+.08*X
          c=mix([86,40,20],[194,124,49],.65+.22*up+.16*sin(v*155)+.1*w)
          if(scroll(X*19,v*23))c=mix(c,gold,.42)
          ao-=.28*clamp((y-1.155)*13)
          break
        }
        case 'coat':case 'tail':case 'lapel':case 'collar':case 'patch':case 'sleeve':case 'cuff':{
          c=mix([59,33,59],[135,69,96],.53+.21*up+.17*w+.09*cos(79*x+22*y))
          if(tag==='patch'){
            const d=y-1.077-.48*(x-.226),u=.9*x-.65*z
            c=scroll(u*16,(y+.3*z)*15)?gold:[128,79,44]
            if(abs(d)<.003||abs(d)<.014&&min(abs(sin(88*(u+d))),abs(sin(88*(u-d))))<.33)c=thread
          }else if(tag==='coat'&&z>0&&x<edge(y)+.012){
            c=scroll(X*21,y*17)?[160,93,54]:[76,38,46]
            if(abs(y-1.011-1.37*x)<.015)c=gold
            if(hypot(x,(y-.844)%.059-.03)<.01)return brass
          }else if(tag==='tail'){
            const u=(abs(atan2(X,z+.034))-.55)/2.76
            const d=y-.626+.24*u+.025*sin(7*u)
            if(abs(d-.024)<.007||u<.028)c=gold
            else if(d<.115&&scroll(u*9,d*16))c=[181,106,67]
          }else if(tag==='collar'){
            if(scroll(x*26,y*24))c=[206,135,81]
          }else if(tag==='cuff'){
            const v=y-.54*(x-.369)
            if(abs(abs(v-.784)-.032)<.006)c=gold
          }else if(tag==='lapel')c=mix(c,[189,104,133],.24)
          else ao-=.23*clamp((y-1.03)*12)
          break
        }
        case 'pouch':case 'flap':
          c=tag==='pouch'?[100,51,30]:[152,83,43]
          if(abs(y-.738-6*(x-.17)**2)<.004&&dash(x))c=gold
          break
        case 'pants':c=mix([45,32,32],[95,72,60],.44+.23*up+.1*sin(75*y+6*a)+w*.2)
          ao=1-.45*clamp((y-.514)*6)-.3*clamp(1-abs(y-.31)*48)
          break
        case 'sole':c=y>.027?[125,77,47]:y<.016&&cos(158*z+22*x)>.28?[32,19,16]:[66,42,32];break
        case 'boot':case 'welt':case 'strap':{
          const u=x-.121-.19*z,v=z+.19*(x-.121)
          c=mix([69,35,24],[144,87,55],.4+.22*up+.82*v+.09*sin(81*y))
          if(tag==='welt'||tag==='strap')c=[90,47,31]
          if(tag==='boot'){
            const seam=v<0?min(abs(y-.097+2.9*u*u),abs(abs(u)-.034)):abs(v-.14+5*u*u)
            if(seam<.003)c=[81,41,24]
            else if(seam<.007&&dash(x+y+z))c=gold
          }
          ao=1-.33*clamp(1-abs(y-.174)*36)-.25*clamp((.068-y)*39)
          break
        }
        case 'buckle':
          if(x>.032||abs(y-.817)>.026||X<.008&&abs(y-.817)<.005)return brass
          c=ink;break
        case 'belt':c=abs(y-.817)>.021?[73,35,23]:[122,63,34];break
        case 'clasp':
          if(abs(x-.143)>.019||abs(y-(y>.22?.269:.161))>.012)return brass
          c=ink;break
      }
      const leather=['belt','boot','welt','strap','pouch','flap'].includes(tag)
      return [c,undefined,ao,0,leather?.5:.83,.29]
    }
    const mesh=finish('Lantern Collector Orlo',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Keep the eyes, eyebrows and smile together on a high resolution UV island.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const points=face.map(i=>mesh.points[i])
      const [a,b,c]=points
      const scale=points.every(p=>eyes.has(p)) ? 5 : points.every(p=>portrait.has(p)) ? 3 : 1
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
      pup.pose.head={rot:[1.6*sin(phase),4*sin(phase),0]}
      pup.pose.cloak={rot:[1.1*sin(phase),0,.6*sin(phase)]}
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
    // Blend along each limb, so a nearby hand cannot influence the lantern.
    // The arm coordinate follows the 30 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      head:[-.038,.008],cloak:[-.015,.134]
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
  return {id:'collector_orlo',name:'Lantern Collector Orlo',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
