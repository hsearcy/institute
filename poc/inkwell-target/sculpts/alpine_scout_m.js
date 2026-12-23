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
    loft('wool',12,[[.751,.158,.12],[.819,.164,.132],[.963,.166,.135],
      [1.052,.181,.139],[1.109,.134,.114],[1.148,.084,.081]])
    loft('skin',9,[[1.098,.075,.072],[1.232,.081,.083]])
    loft('rib',16,[[1.102,.109,.119],[1.114,.115,.123],[1.157,.099,.103],[1.16,.088,.092]],
      ([x,y,z],a)=>[x,y-.035*max(0,cos(a))**3,z+.015])
    // Fold the placket into the sweater. Quilt in circumferential coordinates.
    const opening=y=>.029+.055*abs(y-.91)+.46*max(0,y-.99)
    const quilt=(a,y)=>min(abs(sin(7*a+37*y)),abs(sin(7*a-37*y)))
    sweep('vest',36,[[.771,.18,.141],[.79,.2,.157],[.832,.192,.159],
      [.877,.195,.163],[.925,.203,.167],[.973,.213,.17],[1.017,.226,.171],
      [1.071,.222,.161],[1.111,.197,.138],[1.141,.131,.106]],([y,w,d],a,i,j)=>{
      const edge=Math.asin(opening(y)/w)
      if(j===0||j===35)return [(j?-1:1)*opening(y),y,.075]
      const u=edge+(2*PI-2*edge)*(j-1)/33,puff=.009*quilt(u,y)
      return [(w+puff)*sin(u),y,(d+puff)*cos(u)]
    })
    loft('belt',16,[[.722,.18,.138],[.73,.19,.146],[.777,.188,.144],[.787,.172,.133]])
    box('brass',[[.72,.032,.01,0,.148],[.727,.044,.014,0,.148],
      [.78,.044,.014,0,.148],[.787,.032,.01,0,.148]],8)
    box('leather',[[.738,.03,.006,0,.16],[.769,.03,.006,0,.16]],8)
    stem('brass',5,[[-.036,.754,.165,.005],[.007,.754,.165,.005]])
    const pouch=([x,y,z])=>[-.165+.78*x-.626*z,y+.12*x,.102+.626*x+.78*z]
    loft('leather',10,[[.609,.05,.038],[.62,.074,.047],[.746,.074,.045],[.767,.059,.039]],pouch)
    loft('flap',10,[[.677,.053,.052],[.693,.078,.058],[.751,.077,.057],[.772,.065,.042]],pouch)
    oval('compass',[0,.7,.058],[.036,.036,.011],12,5,pouch)

    // The hood hangs from the back seam, with a raised rim around the neck.
    joint('cloak',[0,1.151,-.129])
    loft('hood',18,[[.892,.05,.027,0,-.168],[.918,.116,.049,0,-.165],
      [.981,.17,.071,0,-.151],[1.051,.2,.087,0,-.142],[1.117,.211,.092,0,-.123],
      [1.181,.194,.078,0,-.117],[1.218,.165,.052,0,-.111]],
      ([x,y,z],a)=>[x,y+.038*sin(a)**2,z+.012*sin(6*a+13*y)])
    bind('body')
    for(const s of [-1,1]){
      const mirrored=(tag,rows,count=8)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      mirrored('edge',[[.034,.777,.147,.012],[.033,.833,.158,.014],
        [.03,.919,.166,.014],[.034,.99,.169,.015],[.058,1.04,.164,.016],[.097,1.107,.127,.019]])
      for(const [x,y,z] of [[.045,.814,.165],[.041,.888,.171],[.045,.968,.178]])
        oval('snap',[s*x,y,z],[.009,.01,.007],6,3)
      mirrored('hood',[[.046,1.025,.147,.019],[.1,1.078,.125,.044],
        [.167,1.12,.063,.061],[.19,1.147,-.021,.064],[.16,1.172,-.109,.076]],10)
      const trim=[[.046,1.043,.163,.016],[.075,1.087,.153,.032],[.121,1.136,.121,.043],
        [.167,1.17,.07,.046],[.192,1.194,.006,.052],[.187,1.212,-.067,.051],
        [.16,1.229,-.132,.047],[.097,1.242,-.171,.047],[0,1.247,-.176,.046]]
      mirrored('fur',trim,10)
      for(let i=1;i<trim.length;i++){
        const [x,y,z,r]=mix(trim[i-1],trim[i],.5)
        oval('fur',[s*x,y+.007,z],[r*1.21,r*1.14,r*1.23],5,3)
      }
      oval('snap',[s*.134,1.085,.145],[.017,.017,.009],8,3)
      mirrored('cord',[[.134,1.085,.15,.007],[.137,1.054,.156,.007],
        [.143,.999,.151,.006],[.139,.945,.15,.006],[.142,.909,.143,.006]],6)
      oval('cord',[s*.139,.943,.15],[.012,.012,.012],7,3)
      mirrored('brass',[[.142,.918,.144,.007],[.142,.899,.142,.006]],6)
      // Three overlapping flight feathers on either side of the bird.
      for(let i=0;i<3;i++){
        const h=.982+.016*i
        mirrored('brass',[[.009,h-.008,.179,.009],[.036,h,.18,.014,.01],
          [.057+.012*i,h+.009,.179,.012,.009],[.066+.017*i,h+.024+.006*i,.175,.002]],7)
      }
    }
    loft('brass',8,[[.961,.006,.008,0,.182],[.987,.029,.016,0,.185],
      [1.008,.018,.014,0,.186],[1.027,.014,.012,0,.186],[1.04,.024,.013,0,.186],
      [1.054,.004,.005,0,.186]])
    oval('ink',[-.005,1.041,.199],[.004,.004,.003],5,2)
    stem('brass',8,[[-.016,1.038,.186,.011],[-.032,1.032,.186,.002]])
    stem('brass',10,[[-.02,.953,.189,.019],[.019,.953,.189,.019]])
    loft('whistle',10,[[.881,.016,.016,.016,.211],[.888,.019,.018,.015,.211],
      [.899,.016,.016,.012,.209],[.944,.016,.016,.002,.2],[.958,.019,.019,0,.195]])
    box('ink',[[.914,.01,.004,.009,.221],[.929,.01,.004,.006,.22]],6)

    for(const s of [1,-1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.19,1.055,0])
      const arm=(tag,rows,count=12)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('fur',[[.158,1.069,0,.084],[.183,1.055,0,.107],[.203,1.042,0,.113],
        [.22,1.031,0,.105],[.231,1.02,0,.089]],12)
      joint('forearm'+side,[s*.275,.878,0],'arm'+side)
      arm('sleeve',[[.177,1.059,0,.076],[.214,1.016,0,.094],[.24,.969,0,.087],
        [.26,.915,0,.077],[.275,.885,0,.084],[.289,.858,.003,.073],[.304,.837,.007,.079],
        [.32,.806,.011,.069],[.338,.777,.016,.067],[.346,.767,.018,.05]],14)
      // Raised cables follow the pitch of the sleeve.
      for(const k of [-1,1])arm('wool',Array.from({length:12},(_,i)=>{
        const t=i/11,u=.012*k+.007*sin(17*t)
        return [.212+.132*t+u,1.016-.24*t+.53*u,.076+.016*max(0,1-2.5*t)+.003*t,.009]
      }),4)
      arm('rib',[[.33,.791,.014,.059],[.342,.767,.016,.062],[.359,.736,.019,.051]])
      arm('leather',[[.348,.751,.018,.052],[.362,.724,.022,.056],[.37,.711,.024,.05]])
      arm('glove',[[.346,.751,.019,.038,.041],[.369,.705,.025,.043,.054],
        [.39,.669,.031,.039,.058],[.4,.641,.033,.034,.056],[.402,.629,.034,.028,.05]],10)
      arm('glove',[[.368,.704,.051,.029],[.358,.685,.069,.027],[.347,.659,.078,.022],[.346,.646,.08,.02]],6)
      arm('skin',[[.347,.655,.079,.018],[.346,.628,.086,.017],[.349,.613,.088,.014],[.352,.608,.088,.006]],6)
      for(let j=0;j<4;j++){
        const z=-.006+.026*j,y=.558+.009*abs(j-2)+.008*max(0,1-j)
        const x=.428-.006*j
        arm('skin',[[x-.019,.65,z,.018,.014],[x-.004,.613,z,.016,.013],
          [x,y+.024,z,.014,.012],[x-.003,y+.006,z,.012,.011],[x-.006,y,z,.006,.005]],6)
      }
    }
    for(const s of [1,-1]){
      const side=s>0?'L':'R'
      joint('leg'+side,[s*.094,.627,0])
      joint('shin'+side,[s*.119,.412,.012],'leg'+side)
      const leg=(tag,rows,count=12)=>loft(tag,count,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
        ([x,y,z],a)=>{
          if(tag!=='pants')return [x,y,z]
          // Each thigh becomes half of the waistband at the centre seam.
          if(y>.56){
            const angle=.75*Math.asin(s*sin(a))+.125*PI
            const r=y>.7 ? .173 : y>.62 ? .178 : .19
            const u=angle<=0 ? -.002+.005*angle : r*sin(angle)
            const v=Math.sign(z)*(y>.7 ? .133 : .119)*cos(angle)
            return mix([x,y,z],[s*u,y,v],(y-.55)*13)
          }
          return [x,y+.01*sin(3*a+63*y)+.006*cos(2*a+52*y),z]
        })
      leg('pants',[[.304,.072,.072,.128,0],[.324,.085,.083,.126,0],[.357,.098,.096,.125,.003],
        [.383,.088,.088,.123,.008],[.412,.095,.1,.119,.01],[.457,.094,.101,.117,.007],
        [.551,.102,.105,.104,0],[.59,.101,.111,.087,0],[.636,.097,.109,.093,0],[.761,.08,.088,.082,0]])
      leg('sock',[[.219,.074,.076,.122,0],[.246,.079,.081,.122,0],
        [.274,.084,.086,.124,0],[.305,.089,.091,.126,0],[.318,.081,.084,.127,0]],12)
      // Rotate the toe out. Keep the tread flat in the bind pose.
      const shoe=(u,y,v)=>[s*(.121+.19*v)+.982*u,y,.982*v-s*.19*u]
      function boot(tag,rows){
        sweep(tag,tag==='tongue'?8:12,rows,([y,w,d,z=0],a)=>{
          const u=w*(.39*round(sin(a))+.61*sin(a)),v=z+d*(.44*round(cos(a))+.56*cos(a))
          return shoe(u,y,v)
        })
      }
      boot('sole',[[.013,.078,.146,.046],[.019,.085,.155,.046],[.035,.085,.155,.046],[.042,.081,.15,.046]])
      for(const v of [-.072,-.014,.044,.102,.16]){
        const w=abs(v-.044)>.09?.062:.081
        sweep('sole',8,[[0,w-.003],[.017,w]],([y,r],a)=>shoe(r*round(sin(a)),y,v+.023*round(cos(a))))
      }
      boot('boot',[[.035,.081,.15,.046],[.064,.082,.149,.046],[.085,.079,.144,.044],[.103,.077,.135,.037],[.12,.074,.107,.016],
        [.147,.069,.082,0],[.192,.065,.07],[.23,.067,.072]])
      boot('welt',[[.172,.066,.073],[.182,.076,.081],[.229,.077,.08],[.24,.069,.074]])
      boot('tongue',[[.103,.048,.024,.109],[.146,.049,.025,.068],[.229,.046,.022,.066],[.25,.031,.014,.071]])
      const throat=[.135,.099,.084,.084,.084]
      for(let i=0;i<throat.length;i++){
        const y=.11+.026*i
        for(const k of [-1,1]){
          oval('brass',shoe(k*.04,y,throat[i]-.002),[.011,.01,.009],4,2)
          if(i)stem('lace',4,[0,.5,1].map(t=>{
            const v=throat[i-1]*(1-t)+throat[i]*t+.017*sin(PI*t)
            return [...shoe(k*(2*t-1)*.04,y+.026*(t-1)+k*.002,v),.0055]
          }))
        }
      }
    }
    joint('head',[0,1.162,0])
    const portrait=new Set(),eyes=new Set()
    const pad=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2))
    const front=x=>.02+.187*Math.sqrt(max(0,1-(x/.191)**2))
    loft('face',40,[[1.179,.039,.061,0,.061],[1.185,.063,.081,0,.06],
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
    loft('nose',12,[[1.287,.009,.011,0,.208],[1.291,.024,.019,0,.212],
      [1.298,.031,.024,0,.213],[1.309,.03,.024,0,.214],[1.318,.024,.019,0,.212],
      [1.335,.014,.012,0,.206],[1.35,.009,.009,0,.201]])
    oval('hair',[0,1.436,-.038],[.219,.229,.205],18,8)
    for(const s of [-1,1]){
      // Recess the rim in the cheek and wrap the cornea around the head.
      sweep('eye',28,[[.76,-.033],[1.04,-.013],[1,.003],[.91,.006],[.69,.009],[.4,.011],[.16,.012]],
        ([r,d],a,i)=>{
          const u=-r*sin(a),v=r*cos(a),x=s*.085+.049*u
          const p=[x,1.358+.004*s*u+(v>0?.034:.024)*v,front(x)+d]
          if(i>=2)eyes.add(p)
          return p
        })
      bind('brow')
      stem('brow',8,[[.031,1.423,.003],[.044,1.424,.01],[.068,1.431,.013],
        [.091,1.44,.013],[.112,1.441,.01],[.132,1.437,.006],[.145,1.422,.0015]]
        .map(([x,y,r])=>[s*x,y-.008+.003*s,front(x)+.005,r,r*.75]))
      bind('head')
      oval('ear',[s*.185,1.332,.024],[.04,.055,.043],10,6,([x,y,z])=>
        [x+s*.22*(y-1.345)-s*.016*pad(z-.032,y-1.337,.021,.031)*clamp((s*x-.189)*40),y,z-.014*pad(x-s*.198,y-1.34,.017,.03)*clamp(z*22)])
      for(let i=0;i<5;i++){
        const a=1.69+i*.33,tip=1.213+.023*cos(7*a)+.009*s*sin(i)+.051*(1-i/4)
        const lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.038,w]
        stem('hair',6,[lock(a,1.449,.147,.048),lock(a+.06,1.39,.18,.064),
          lock(a+.03,tip+.072,.179,.052),lock(a-.04,tip+.029,.188,.031),lock(a-.12,tip,.201,.002)])
      }
      stem('hair',8,[[s*.146,1.503,.083,.045],[s*.182,1.439,.069,.049],
        [s*.185,1.394,.078,.034],[s*.174,1.351,.091,.016],[s*.165,1.316,.095,.002]])
    }
    // Use the same curved spine for the lock and the painted strands.
    function tuft(rows){
      const curve=[rows[0]]
      for(let i=1;i<rows.length-1;i++){
        curve.push(mix(rows[i-1],rows[i],.75),mix(rows[i],rows[i+1],.25))
      }
      curve.push(rows.at(-1))
      stem(curve,curve[0][2]<.05?7:8,curve)
    }
    for(const s of [-1,1]){
      tuft([[s*.089,1.59,-.075,.068],[s*.178,1.554,-.086,.08],
        [s*.221,1.485,-.121,.046],[s*.249,1.418,-.141,.003]])
      tuft([[s*.122,1.518,.037,.056],[s*.186,1.46,.044,.064],
        [s*.205,1.394,-.013,.04],[s*.24,1.367,-.052,.023],[s*.271,1.384,-.084,.002]])
      tuft([[s*.087,1.581,-.118,.052],[s*.125,1.493,-.175,.081],
        [s*.152,1.384,-.185,.054],[s*.209,1.358,-.225,.002]])
      tuft([[s*.034,1.599,-.075,.062],[s*.037,1.543,-.177,.089],
        [s*.049,1.43,-.212,.063],[s*.011,1.331+.022*s,-.239,.002]])
    }
    tuft([[.039,1.534,.131,.038],[-.002,1.619,.096,.086],[-.093,1.661,.04,.059],
      [-.147,1.679,.017,.021],[-.159,1.739,-.017,.002]])
    tuft([[.029,1.535,.157,.031],[.069,1.61,.128,.055],[.078,1.67,.065,.03],
      [.046,1.712,.023,.014],[-.011,1.721,.005,.002]])
    tuft([[.053,1.549,.133,.041],[.129,1.605,.106,.064],[.194,1.608,.056,.038],
      [.23,1.642,.014,.017],[.217,1.69,-.016,.002]])
    tuft([[.041,1.536,.15,.035],[-.037,1.596,.14,.075],[-.133,1.588,.108,.07],
      [-.211,1.573,.069,.033],[-.249,1.61,.028,.002]])
    tuft([[.043,1.525,.169,.029],[-.04,1.581,.171,.062],[-.131,1.529,.142,.061],
      [-.207,1.48,.104,.035],[-.26,1.435,.061,.002]])
    tuft([[-.043,1.555,.166,.039],[-.095,1.512,.171,.043],[-.168,1.472,.136,.027],[-.219,1.494,.122,.002]])
    tuft([[.059,1.541,.147,.032],[.119,1.572,.143,.052],[.191,1.538,.103,.049],
      [.225,1.479,.082,.023],[.222,1.423,.088,.002]])
    tuft([[.071,1.54,.135,.03],[.154,1.57,.116,.042],[.227,1.554,.065,.022],[.262,1.513,.012,.002]])
    // Loose locks cross the hairline but leave the brows clear.
    tuft([[.018,1.548,.177,.025],[-.029,1.562,.21,.029],[-.082,1.52,.219,.019],
      [-.102,1.471,.208,.01],[-.092,1.44,.205,.002]])
    tuft([[.055,1.541,.166,.024],[.091,1.55,.193,.022],[.128,1.509,.183,.015],
      [.131,1.477,.172,.008],[.116,1.449,.178,.002]])

    const brass=[[192,132,60],[.028,.012,.002],1,.56,.33,.12]
    const ink=[46,24,21],stitch=[166,104,60]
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
        c=mix([29,19,19],[113,83,67],.26+.21*up+.12*ridge+.35*glint+.105*b)
        return [c,undefined,1-.25*clamp((1.38-y)*8),0,.56,.21]
      }
      switch(tag){
        case 'eye':{
          const dx=x-.085,dy=y-1.358-.004*dx/.049
          const u=dx/.049,v=dy/(dy>0?.034:.024),r=hypot(u,v)
          if(r>.939-.147*v)return [ink,undefined,1,0,.55,.04]
          const q=(X-Math.sign(X)*.08)/.026,p=(y-1.359)/.029,iris=hypot(q,p)
          c=mix([255,250,238],[166,115,97],(v-.34)*1.1)
          if(iris<1){
            c=mix([24,53,81],[125,195,230],.32-.68*p+.068*sin(22*atan2(q,p)))
            c=mix(c,ink,(iris-.81)*5.6)
            c=mix(c,[13,27,40],(.588-hypot(q,(p-.075)*.93))*18)
            if(hypot(q+.35,p-.41)<.195||hypot(q-.35,p+.29)<.106)
              return [[255,255,251],[.6,.58,.53],1,0,.16,0]
          }
          return [c,undefined,1,0,.23,0]
        }
        case 'brow':return [mix(ink,[74,41,30],.49+.34*up),undefined,1,0,.61,.12]
        case 'face':{
          c=mix([211,124,93],[250,189,150],(y-1.178)*9)
          c=mix(c,[250,102,89],.55*pad(x-.119,y-1.303,.052,.034)+.29*pad(x,y-1.317,.038,.024))
          if(z>.093){
            const blush=pad(x-.116,y-1.303,.031,.012)
            c=mix(c,[209,89,66],.27*blush*max(0,cos(347*(X+.72*y))))
            const dx=x-.085,dy=y-1.358
            const r=hypot(dx/.051,(dy-.08*dx)/.044)
            c=mix(c,[166,78,52],.59*clamp((1.32-r)*2.6))
            if(dx>.037&&dx<.06&&abs(dy-.017-.37*(dx-.044))<.005*clamp((.06-dx)*75))c=ink
            const t=x/.074,lip=y-1.26-.009*t*t-.032*X
            const gap=.028*max(0,1-t*t)
            c=mix(c,[199,84,61],.6*pad(x,lip+gap,.053,.009))
            c=mix(c,[255,207,154],.57*pad(x,lip+gap+.011,.041,.006))
            c=mix(c,[116,45,29],pad(x-.066,lip,.006,.006))
            if(t<1&&lip<.003&&lip>-gap-.002){
              c=[65,23,22]
              if(lip<-.003&&lip>-.023+.023*t*t&&t<.86)c=mix([255,242,226],[196,131,98],t*t)
            }
            ao-=.2*pad(x,y-1.291,.031,.013)
          }
          ao-=.21*clamp((y-1.411)*11)+.15*clamp((x-.138)*17)+.067*pad(x,y-1.372,.13,.06)
          return [c,undefined,ao,0,.68,.12]
        }
        case 'ear':return [mix([243,149,111],[164,65,46],.73*pad(x-.197,y-1.34,.017,.029)+.77*pad(z-.03,y-1.336,.021,.032)),undefined,1,0,.66,.12]
        case 'nose':{
          c=mix([254,174,126],[228,122,90],.83*pad(x,y-1.309,.029,.019))
          c=mix(c,[137,60,42],.87*pad(x-.016,y-1.297,.005,.004))
          return [c,undefined,1,0,.61,.12]
        }
        case 'skin':return [[229,151,111],undefined,1-.31*clamp((y-1.118)*14),0,.65,.12]
        case 'ink':return [ink,undefined,1,0,.6,0]
        case 'brass':{
          if(z>.168&&y>.96){
            const gem=x+abs(y-.99)*.76
            if(gem<.013||up<-.26)return [[136,72,29],undefined,1,.44,.39,.12]
          }
          return brass
        }
        case 'whistle':return y<.891||y>.938?brass:[[167,109,47],undefined,1,.51,.39,.14]
        case 'snap':return [[151,94,52],undefined,1,.48,.38,.2]
        case 'vest':case 'edge':case 'hood':{
          const seam=y-.943-.15*x,u=x-opening(y),blue=tag==='vest'&&seam>0&&(z<0||u>.019)
          const q=quilt(atan2(X,z/.82),y)
          const t=.63+.23*up+.12*w+.13*b+(tag==='vest'?.24*q-.49*clamp(1-q*4):0)
          c=blue?mix([32,46,66],[87,113,135],t):mix([100,26,30],[192,68,51],t)
          if(tag==='vest'){
            if(abs(seam)<.004||y<.786||z>0&&abs(u-.022)<.004)ao=.54
            if(z>0&&abs(u-.013)<.003&&dash(y))c=[238,144,89]
            ao-=.21*clamp((y-1.01)*12)
          }else if(tag==='hood')ao=.84+.13*sin(47*x+54*y+4*w)
          break
        }
        case 'fur':{
          const curl=cos(163*y+97*x+133*z+8*w+5*b)
          c=mix([119,84,58],[232,215,184],.64-.04*up+.19*curl+.24*g+.37*b)
          return [c,undefined,1,0,.92,.65]
        }
        case 'wool':case 'sleeve':case 'rib':case 'sock':{
          const sleeve=x>.16&&y>.65,h=y+.54*x
          const u=sleeve?atan2(x-.214+.53*(y-1.016),z-.06*(1-y)):
            tag==='sock'?atan2(x-.125,z):a
          const rib=cos((sleeve?18:25)*u)
          const cable=cos(11*u+1.26*sin(h*104))+.38*cos(22*u-1.5*sin(102*h))
          c=mix([134,96,67],[238,220,187],.65+.09*up+.09*b+
            (tag==='sock'||tag==='rib'?.23*rib:.175*cable+.07*cos(162*h+4*cos(11*u))))
          if(tag==='wool'&&!sleeve)ao=1-.32*clamp(x*24)
          if(sleeve)ao-=.23*clamp((h-1.087)*30)
          break
        }
        case 'cord':c=mix([130,80,42],[246,201,140],.62+.36*sin(428*y+124*z));break
        case 'compass':{
          const u=.78*(X+.165)+.626*(z-.102),v=y-.7-.12*u
          if(hypot(u,v)>.026)return brass
          c=abs(u-.39*v)<.009-abs(v)*.27?v>0?[211,53,35]:ink:[247,219,164]
          break
        }
        case 'leather':case 'flap':case 'belt':case 'glove':{
          c=mix([49,28,24],[148,81,45],.46+.23*up+.13*b+(tag==='flap'?.2:tag==='glove'?-.24:0))
          if(tag==='belt'&&abs(y-.754)>.02||tag==='flap'&&y<.69)c=ink
          if(tag==='glove'&&y<.667&&abs(cos(121*(z+.006)))<.32)c=ink
          break
        }
        case 'pants':{
          const fold=cos(106*y+26*x+2*w)
          c=mix([27,32,49],[84,107,130],.47+.24*up+.21*w+.093*fold)
          if(abs(z)<.005&&x>.179||x<.004)c=[29,36,51]
          ao-=.21*clamp((y-.665)*15)+.18*clamp(1-x*27)+.22*clamp((.356-y)*25)
          break
        }
        case 'sole':c=y>.03?[113,68,42]:y<.016?[30,27,31]:[56,47,47];break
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
        case 'lace':c=[235,191,133];break
      }
      const leather=['boot','welt','belt','glove','leather','flap'].includes(tag)
      return [c,undefined,ao,0,leather ? .5 : .82,.29]
    }
    const mesh=finish('Alpine Scout',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Enlarge portrait charts without changing the model or flattening the brow tubes.
    const atlasPoints=mesh.points.map((p,i)=>{
      if(mesh.partTags[i]!=='brow')return p
      mesh.partTags[i]='head'
      return V.mul(p,3)
    })
    const detail=new Map(),normals=[]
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
    // Blend along each limb, so a nearby hand cannot influence the hood.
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
  return { id: 'alpine_scout_m', name: 'Alpine Scout', seed: 31, build: seed => build(seed), model: (seed, options = {}) => build(seed, options) }
}
