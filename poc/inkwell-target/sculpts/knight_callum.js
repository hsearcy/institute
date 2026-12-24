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
    joint('body',[0,.76,0])
    const round=t=>Math.sign(t)*abs(t)**.55
    const bell=t=>exp(-t*t)
    const chest=[[.76,.213,.157],[.85,.199,.15],[.914,.211,.162],
      [1.015,.253,.194],[1.102,.271,.194],[1.176,.272,.169],[1.218,.222,.135],[1.25,.121,.097]]
    loft('cuirass',32,chest,([x,y,z],a)=>[x,y,z+.012*max(0,cos(a))**18])
    loft('skin',14,[[1.2,.092,.086],[1.414,.103,.09]])
    // Open the front of the high gorget to show the padded collar.
    const collar=([x,y,z],a)=>{
      const front=max(0,cos(a))
      return [x,y-.069*front**3-.014*max(0,1-abs(x)/.042)*front,z+.03*front**2]
    }
    loft('lining',24,[[1.18,.133,.135],[1.297,.115,.116],[1.323,.108,.104]])
    loft('steel',24,[[1.209,.172,.19],[1.239,.155,.178],[1.319,.13,.136],[1.33,.108,.11]],collar)
    loft('gold',24,[[1.315,.133,.14],[1.323,.133,.139],[1.327,.121,.129]],collar)
    loft('gold',24,[[1.203,.17,.192],[1.211,.177,.196],[1.216,.171,.191]],collar)
    const starY=1.024
    // A ridged star with long vertical rays and a short, flared waist.
    function star(cx,cy,cz,w,h,slope=0){
      sweep('star',8,[[1,-.016],[1,.004],[.82,.01],[.09,.032]],([r,d],a,i,j)=>{
        const k=r*(j%2?.37:1),u=-w*sin(a)*k,v=h*cos(a)*k
        return [cx+u,cy+v,cz+d-slope*v-1.9*u*u]
      })
    }
    star(0,starY,.206,.082,.096)
    for(const s of [-1,1]){
      const scroll=rows=>stem('gold',6,rows.map(([x,y,z,r])=>[s*x,y,z,r]))
      scroll([[.002,.909,.177,.004],[.046,.949,.184,.01],[.091,.981,.176,.009],
        [.138,1.005,.165,.01],[.166,1.042,.152,.011],[.167,1.109,.148,.005]])
      scroll([[.083,.978,.183,.006],[.111,1.005,.18,.009],[.115,1.027,.178,.008],
        [.106,1.037,.185,.006],[.093,1.03,.189,.002]])
      scroll([[.127,.887,.122,.006],[.148,.941,.13,.007],[.203,.979,.105,.007],[.247,1.014,.043,.004]])
      // Fold the mantle over each collarbone into a pointed clasp.
      for(let j=0;j<2;j++){
        const x=.161+.047*j
        stem('mantle',8,[[s*(x+.021),1.18,-.175,.051],[s*x,1.253,-.117,.056],
          [s*x,1.272,-.013,.05],[s*x,1.25,.101,.048],[s*(x-.009),1.187,.149,.044],
          [s*.161,1.108,.158,.03]])
      }
      sweep('clasp',16,[[1,-.018],[1,.007],[.81,.014],[.68,.01]],([r,d],a,i,j)=>{
        const radius=r*(j%4===0?1.19:j%2?.94:.79)
        const u=-.045*radius*sin(a),v=.047*radius*cos(a)
        return [s*.158+u,1.113+v,.19+d-s*.39*u]
      })
      oval('gold',[s*.158,1.113,.209],[.017,.019,.011],4,4)
    }
    loft('belt',24,[[.799,.207,.154],[.81,.224,.174],[.88,.216,.169],[.892,.194,.143]])
    sweep('buckle',16,[[.798,.054,.012],[.807,.071,.021],[.883,.071,.021],[.892,.054,.012]],
      ([y,w,d],a)=>[w*round(sin(a)),y,.18+d*round(cos(a))])
    for(const s of [-1,1]){
      oval('gold',[s*.109,.844,.147],[.012,.012,.01],8,4)
      stem('gold',5,[[s*.059,.81,.202,.006],[s*.059,.88,.202,.006]])
    }
    oval('gold',[0,.845,.202],[.025,.031,.011],4,4)
    joint('cloak',[0,1.214,-.152])
    const capeTop=1.245
    const capeWidth=t=>.235+.249*t-.091*t*t
    const capeHem=u=>.226+.063*u**4+.012*cos(4*PI*u)
    const columns=25
    sweep('cape',columns*2,[1,.978,.91,.74,.51,.29,.085,0],(t,a,i,j)=>{
      const inner=j<columns,u=(inner?j:2*columns-1-j)*2/(columns-1)-1
      const fold=.039*cos(4*PI*u+.44*t)+.015*sin(7*PI*u-t)
      return [u*capeWidth(t),capeTop*(1-t)+t*capeHem(u),
        -.203-.164*t+.066*u*u+.02*clamp(1-t/.085)+(.12+.88*t)*fold+(inner?.013:-.013)]
    })
    for(const s of [1,-1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.268,1.161,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      // Each lame follows the outward slope of the upper arm.
      const plate=(tag,rows)=>loft(tag,14,rows.map(([y,w,d,x])=>[y,w,d,s*x]),
        ([x,y,z],a,i)=>[x+s*.029,y+.43*s*(x-s*rows[i][3])-.032*cos(a)**6,z])
      plate('lame',[[.992,.094,.106,.329],[1.002,.098,.111,.328],[1.054,.093,.106,.296]])
      plate('gold',[[.988,.096,.107,.33],[.998,.1,.112,.329]])
      plate('lame',[[1.024,.097,.113,.321],[1.041,.106,.123,.313],[1.13,.104,.117,.271],[1.16,.092,.096,.254]])
      plate('gold',[[1.018,.095,.114,.323],[1.028,.104,.121,.319],[1.04,.106,.123,.314]])
      plate('dome',[[1.095,.139,.151,.292],[1.125,.144,.154,.278],[1.191,.135,.146,.247],
        [1.244,.108,.121,.223],[1.274,.076,.087,.214],[1.288,.037,.042,.21]])
      plate('gold',[[1.085,.136,.15,.297],[1.094,.147,.16,.292],[1.109,.148,.161,.285],[1.116,.14,.154,.282]])
      star(s*.296,1.146,.151,.062,.061,.43)
      for(const a of [-.49,.49,PI-.49,PI+.49]){
        oval('gold',[s*(.298+.142*sin(a)),1.139+.062*sin(a)-.032*cos(a)**6,.151*cos(a)],[.014,.014,.014],6,3)
      }
      arm('belt',[[.361,.966,0,.092],[.372,.944,.004,.095]])
      joint('forearm'+side,[s*.357,.945,.004],'arm'+side)
      bind('sleeve'+side)
      arm('sleeve',[[.226,1.181,0,.085],[.276,1.082,0,.091],[.338,.983,0,.082],
        [.352,.954,.003,.088],[.369,.923,.008,.077],[.406,.86,.015,.062]])
      bind('forearm'+side)
      arm('steel',[[.367,.927,.008,.081],[.384,.895,.014,.088],[.427,.815,.027,.068],[.449,.777,.036,.06]])
      arm('gold',[[.36,.94,.006,.082],[.365,.93,.008,.093],[.374,.914,.01,.093],[.38,.904,.012,.086]])
      arm('gold',[[.437,.8,.031,.066],[.448,.779,.036,.068],[.454,.77,.038,.06]])
      arm('glove',[[.433,.809,.03,.046],[.457,.765,.046,.049,.057],[.477,.722,.057,.043,.062],[.49,.699,.063,.032,.053]])
      arm('steel',[[.454,.78,.045,.039,.053],[.481,.752,.049,.04,.062],[.509,.707,.06,.028,.059]])
      arm('glove',[[.461,.755,.075,.021],[.445,.727,.105,.024],[.44,.695,.122,.019],[.447,.68,.121,.011]],8)
      for(let j=0;j<4;j++){
        const z=.018+.028*j,y=.613+.008*(j-1.7)**2,x=.521-.004*j
        arm('glove',[[.477,.726,z,.016,.014],[x-.013,.684,z+.007,.019,.016],
          [x,y+.028,z+.013,.016,.014],[x-.005,y+.009,z+.019,.014,.012],[x-.013,y,z+.02,.007]],7)
      }
    }
    const hem=x=>.468+.061*(x/.28)**2
    const opening=y=>.006+.119*(.83-y)
    for(const s of [1,-1]){
      const side=s>0?'L':'R'
      joint('leg'+side,[s*.108,.711,0])
      sweep('skirt',24,[[.468,.28,.2],[.497,.278,.197],[.696,.241,.178],[.83,.208,.157]],
        ([y,w,d],a,i,j)=>{
          const v=s>0?j:23-j,t=(v<12?v:23-v)/11,angle=Math.asin(opening(y)/w)
          const u=angle+(PI-2*angle)*t,r=.007*sin(7*u)*(3-i)/3-(v>=12?.02:0)
          const x=(w+r)*sin(u)
          return [s*x,y+(hem(x)-.468)*(3-i)/3,(d+r)*cos(u)]
        })
      joint('shin'+side,[s*.136,.409,.008],'leg'+side)
      const leg=(tag,rows)=>loft(tag,14,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
        ([x,y,z],a)=>[x,y+(tag==='knee'||tag==='gold'?.032*max(0,cos(a))**6:0),z])
      bind('pants'+side)
      leg('pants',[[.289,.075,.077,.14],[.372,.098,.1,.137],[.421,.098,.108,.134],
        [.461,.112,.117,.128],[.543,.111,.12,.122],[.697,.115,.119,.107],[.78,.099,.105,.096]])
      bind('shin'+side)
      leg('steel',[[.141,.075,.086,.145],[.176,.08,.09,.144],[.293,.103,.103,.14],
        [.343,.103,.111,.138],[.382,.095,.105,.137]])
      leg('knee',[[.322,.103,.115,.139],[.339,.109,.119,.138],[.393,.111,.121,.136]])
      leg('gold',[[.384,.111,.121,.136],[.39,.116,.127,.136],[.409,.115,.124,.135],[.415,.102,.113,.135]])
      function boot(tag,rows){
        sweep(tag,14,rows,([y,w,d,z=0],a)=>{
          const u=w*round(sin(a)),v=z+d*round(cos(a))
          return [s*(.145+.2*v)+.98*u,y,.98*v-s*.2*u]
        })
      }
      boot('sole',[[0,.083,.152,.05],[.01,.093,.163,.05],[.041,.093,.162,.05]])
      boot('boot',[[.032,.091,.159,.05],[.077,.087,.149,.043],[.116,.082,.106,.014],
        [.151,.074,.086],[.197,.07,.081]])
      boot('steel',[[.038,.094,.063,.156],[.067,.095,.062,.155],[.092,.086,.057,.148],[.104,.067,.037,.136]])
      boot('boot',[[.134,.078,.09],[.146,.085,.094],[.174,.085,.094]])
    }
    joint('head',[0,1.375,0])
    const portrait=new Set(),eyes=new Set()
    const pad=(x,y,w,h)=>bell(x/w)*bell(y/h)
    const front=x=>.021+.195*Math.sqrt(max(0,1-(x/.195)**2))
    sweep('face',44,[[1.315,.061,.1,.089],[1.326,.099,.138,.07],[1.344,.135,.165,.048],
      [1.381,.155,.178,.035],[1.412,.168,.186,.03],[1.443,.178,.19,.026],
      [1.466,.188,.192,.022],[1.489,.193,.194,.021],[1.51,.195,.195,.021],
      [1.53,.196,.196,.02],[1.55,.197,.198,.019],[1.573,.199,.2,.018],
      [1.61,.2,.203,.015],[1.677,.197,.196,.009],[1.734,.186,.17,0],[1.79,.119,.113,0]],
      ([y,w,d,offset],a)=>{
        const u=a-.36*sin(a),x=w*sin(u),z=offset+d*cos(u),dx=abs(x)-.085
        const relief=.014*pad(dx-.033,y-1.454,.055,.039)-.014*pad(dx,y-1.511,.048,.036)
          +.01*pad(dx,y-1.562,.066,.026)+.013*pad(x,y-1.493,.024,.049)
          +.008*pad(x,y-1.391,.06,.021)+.006*pad(x,y-1.347,.066,.022)
        const p=[x,y,z+clamp(z*8)*relief]
        if(z>.083)portrait.add(p)
        return p
      })
    loft('nose',16,[[1.422,.018,.013,0,.224],[1.433,.033,.025,0,.231],
      [1.447,.029,.03,0,.233],[1.464,.024,.026,0,.23],[1.514,.017,.015,0,.216],[1.54,.014,.009,0,.211]])
    for(const s of [-1,1]){
      sweep('eye',28,[[.76,-.032],[1.06,-.015],[1,.002],[.88,.006],[.63,.01],[.31,.012],[.12,.013]],
        ([r,d],a,i)=>{
          const u=-r*sin(a),v=r*cos(a),x=s*.085+.047*u
          const p=[x,1.509+.005*s*u+(v>0?.021:.017)*v*(1-.29*u*u),front(x)+d]
          if(i>=1)eyes.add(p)
          return p
        })
      stem('brow',9,[[.029,1.548,.006],[.041,1.547,.014],[.071,1.558,.012],
        [.1,1.566,.013],[.12,1.566,.01],[.137,1.56,.006],[.15,1.55,.0015]]
        .map(([x,y,r])=>[s*x,y,front(x)+.009,r,r*.82]))
      oval('ear',[s*.193,1.467,.045],[.043,.061,.047],12,6,([x,y,z])=>
        [x+s*.23*(y-1.47),y,z-.024*pad(x-s*.212,y-1.474,.015,.033)*clamp(24*z)])
    }
    loft('hair',32,[[1.332,.141,.153],[1.4,.177,.196],[1.52,.21,.226],[1.632,.22,.236],
      [1.715,.206,.215],[1.789,.162,.166],[1.83,.107,.103],[1.845,.036,.042]],
      ([x,y,z],a,i)=>{
        const ripple=.005*cos(12*a+17*y)
        return [x+ripple*sin(a)+.025*(i/7)**3,y+max(0,cos(a))**1.6*[.352,.306,.205,.132,.066,.019,0,0][i],
          z-.027+ripple*cos(a)]
      })
    function lock(rows){
      const path=[rows[0]]
      for(let i=1;i<rows.length;i++){
        path.push(mix(rows[i-1],rows[i],.5))
        path.push(rows[i+1]?mix(rows[i],mix(rows[i-1],rows[i+1],.5),.25):rows[i])
      }
      const wave=path.map(([x,y,z,r])=>[-.92*x,y,z,.96*r])
      stem(wave,8,wave)
    }
    for(const s of [-1,1]){
      for(let i=0;i<4;i++){
        const a=1.89+i*.36
        const back=(u,y,r,w)=>[s*r*.92*sin(u),y,r*cos(u)-.033,w]
        stem('hair',8,[back(a-.21,1.725,.174,.041),back(a-.12,1.604,.201,.048),
          back(a,1.487,.193,.041),back(a+.1,1.4,.177,.031),back(a+.17,1.337+.018*sin(i*4),.169,.003)])
      }
      lock([[s*.166,1.69,.082,.052],[s*.203,1.604,.076,.041],
        [s*.211,1.549,.086,.025],[s*.202,1.476,.095,.003]])
      lock([[s*.146,1.717,.124,.046],[s*.21,1.657,.092,.043],[s*.229,1.613,.024,.037],
        [s*.229,1.589,-.069,.026],[s*.217,1.576,-.147,.003]])
    }
    // Sweep the longer side over the part and back past the temple.
    stem('hair',10,[[-.055,1.731,.156,.019],[-.072,1.795,.117,.027],
      [-.068,1.822,.065,.019],[-.042,1.841,.03,.011],[-.012,1.854,.009,.002]])
    lock([[.057,1.695,.167,.029],[.033,1.782,.119,.061],[-.06,1.801,.057,.057],
      [-.154,1.776,-.013,.053],[-.225,1.741,-.044,.018],[-.241,1.766,-.059,.003]])
    lock([[.058,1.69,.178,.019],[.015,1.755,.159,.049],[-.075,1.766,.152,.06],
      [-.158,1.717,.135,.054],[-.23,1.69,.064,.035],[-.272,1.678,-.017,.003]])
    lock([[.054,1.704,.172,.025],[-.018,1.735,.179,.038],[-.106,1.678,.176,.039],
      [-.166,1.615,.15,.025],[-.233,1.62,.087,.003]])
    lock([[.048,1.718,.175,.024],[-.02,1.707,.2,.03],[-.069,1.664,.211,.021],[-.076,1.594,.215,.002]])
    lock([[.06,1.69,.17,.018],[.101,1.76,.125,.045],[.176,1.725,.077,.055],
      [.216,1.662,.029,.046],[.244,1.588,-.061,.004]])
    lock([[.06,1.696,.17,.012],[.114,1.716,.166,.034],[.177,1.685,.132,.034],
      [.214,1.633,.117,.019],[.23,1.58,.109,.002]])
    lock([[.049,1.695,.168,.021],[.126,1.721,.165,.028],[.162,1.661,.168,.023],[.151,1.579,.172,.002]])
    const ink=[23,21,30]
    const gold=[[212,168,74],[.026,.011,.002],1,.62,.30,.12]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),up=n[1],a=atan2(X,z)
      let c,ao=1
      if(Array.isArray(tag)||tag==='hair'){
        let strand=36*atan2(X,z+.045)-17*y,shine=1.672+.031*cos(6*a)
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
            shine=1.708+.028*cos(5*a+.4)
          }
        }
        const ridge=sin(strand+2*w)+.4*sin(2.4*strand+g)
        const glint=exp(-((y-shine+.008*ridge)**2/.00053))
        c=mix([54,34,24],[128,90,62],.11+.19*up+.16*ridge+.39*glint+.105*b)
        return [c,undefined,1-.25*clamp((1.5-y)*8),0,.56,.21]
      }
      switch(tag){
        case 'eye':{
          const dx=x-.085,dy=y-1.509-.094*dx
          const u=dx/.047,v=dy/((dy>0?.021:.017)*(1-.29*u*u)),r=hypot(u,v)
          if(r>.915-.16*v)return [ink,undefined,1,0,.55,.04]
          const q=(X-Math.sign(X)*.082)/.023,p=(y-1.511)/.025,iris=hypot(q,p)
          c=mix([255,253,243],[184,142,119],(v-.22)*.91)
          if(iris<1){
            c=mix([27,65,114],[132,213,255],.52-.68*p+.066*sin(22*atan2(q,p)))
            c=mix(c,ink,(iris-.8)*5.7)
            c=mix(c,[14,20,32],(.59-hypot(q,(p-.073)*.91))*16)
            if(hypot(q+.31,p-.27)<.245||hypot(q-.39,p+.36)<.104)
              return [[255,255,252],[.62,.59,.54],1,0,.17,0]
          }
          return [c,undefined,1,0,.21,0]
        }
        case 'brow':return [mix([39,20,14],[82,46,27],.43+.38*up),undefined,1,0,.64,.12]
        case 'face':{
          c=mix([221,151,118],[244,187,151],(y-1.29)*7)
          c=mix(c,[233,132,104],.34*pad(x-.139,y-1.45,.053,.037))
          // Short warm whiskers fade into the cheeks and leave the lower lip bare.
          const edge=1.368+.147*(x/.19)**3+.006*b
          const jaw=clamp((edge-y+.016)*27)*clamp((z+.02)*19)
          const moustache=bell((y-1.41+1.3*x*x)/.009)*clamp((.077-x)*90)
          const grain=.5+.5*sin(491*x+217*y+3*sin(354*y-813*x)+g)
          c=mix(c,[69,38,24],max(jaw,z>.15?moustache:0)*(.155+.41*grain+.16*b))
          if(z>.084){
            const r=hypot((x-.085)/.055,(y-1.511)/.032)
            c=mix(c,[166,88,62],.62*clamp((1.47-r)*2.1))
            const lip=y-1.39-2.13*x*x-.0006*cos(125*x)
            c=mix(c,[206,115,89],.58*pad(x,lip,.052,.011))
            c=mix(c,[255,223,180],.62*pad(x,lip+.01,.036,.005))
            c=mix(c,[65,30,24],clamp((.0044-.015*x-abs(lip))*560)*clamp((.063-x)*320))
            c=mix(c,[113,57,42],pad(x-.06,lip,.005,.005))
            ao-=.22*pad(x,y-1.423,.03,.012)+.16*pad(x-.08,y-1.557,.058,.019)+.13*pad(x,lip+.02,.031,.007)
          }
          ao-=.28*clamp((y-1.581)*11)+.15*clamp((x-.13)*15)
          return [c,undefined,ao,0,.66,.1]
        }
        case 'ear':c=mix([239,169,128],[154,76,53],pad(x-.212,y-1.47,.014,.035));break
        case 'nose':
          c=mix([234,179,140],[220,131,91],.58*bell((y-1.435)/.012))
          return [mix(c,[135,68,45],pad(x-.017,y-1.435,.006,.004)),undefined,1,0,.61,.11]
        case 'skin':c=[203,139,107];break
        case 'lining':return [[52,38,34]]
        case 'clasp':
          if(abs(x-.158)+abs(y-1.113)<.035)return [[114,65,23],undefined,1,.62,.3,.08]
          return gold
        case 'star':{
          const t=x>.2?atan2(x-.296,y-1.146):atan2(X,y-starY)
          c=mix([151,87,28],[255,211,106],.55+.45*Math.tanh(9*sin(4*t)))
          return [c,[.041,.017,.002],1,.62,.3,.07]
        }
        case 'gold':return gold
        case 'cuirass':case 'steel':case 'knee':case 'lame':case 'dome':{
          const brush=sin(610*y+110*x+3*w)
          const sheen=.43-.18*up+.46*cos(8*n[0]+4*n[2]+.5)+.046*brush+.11*b
          if(tag==='cuirass'&&z>0){
            const line=.046+.25*abs(y-starY)
            ao-=.16*bell((x-line)/.048)*bell((y-starY)/.086)
          }
          c=mix([136,144,158],[224,228,236],sheen)
          if(tag==='dome'||tag==='lame'){
            const rim=y-.43*(x-.314)+.032*(z/.154)**6
            ao-=tag==='dome'?.42*bell((rim-1.115)/.013):.48*clamp((rim-1.02)*17)
          }
          if(tag==='knee')ao-=.36*clamp((.365-y)*29)
          if(tag==='cuirass')ao-=.26*clamp((y-1.07)*14)+.17*bell((y-.89)/.043)
          if(tag==='steel'&&y>1.1){
            ao-=.2*bell((y-1.224+.048*cos(a))/.024)
            if(z>0&&hypot(x-.079,y-1.19)<.009)return gold
          }
          ao*=.9-.19*clamp(up*2)
          return [c,undefined,ao,.62,.28,.14]
        }
        case 'glove':case 'mantle':case 'cape':case 'skirt':{
          c=mix([30,40,78],[62,78,128],.49+.21*up+.14*w+.092*b+.07*cos(67*x+8*y))
          if(tag==='mantle')ao-=.24*clamp((1.194-y)*12)+.15*bell((x-.18)/.016)
          if(tag==='skirt'||tag==='cape'){
            let d=min(x-opening(y),y-hem(x))
            if(tag==='cape'){
              const t=(capeTop-y)/(capeTop-capeHem(1))
              d=min(capeWidth(t)-x,y-capeHem(x/capeWidth(1)))
            }
            if(d<.018)return gold
            if(tag==='cape')ao-=.21*bell((d-.027)/.01)
            else ao-=.18*bell((y-hem(x)-.052)/.02)
            ao*=tag==='cape'?1-.38*clamp(n[2]*2)-.34*clamp((y-1)*4):1-.39*clamp((y-.745)*14)
          }
          break
        }
        case 'pants':case 'sleeve':{
          const u=tag==='pants'?x-.127:x-.35
          const seam=min(abs(sin((u+y)*49)),abs(sin((u-y)*49)))
          c=tag==='pants'?[42,47,64]:[35,43,76]
          ao=.73+.29*clamp(4*seam)-.29*clamp((y-(tag==='pants'?.44:.974))*17)
          break
        }
        case 'buckle':
          if(x>.048||abs(y-.845)>.03)return gold
          c=[51,37,31];break
        case 'sole':c=y>.028?[81,52,37]:[36,27,29];break
        case 'boot':case 'belt':
          c=mix([39,23,24],[114,68,42],.48+.29*up+.16*w+.17*b)
          if(tag==='belt'&&x<.25&&abs(y-.845)>.027)c=[52,30,23]
          return [c,undefined,1,0,.49,.3]
      }
      return [c,undefined,ao,0,.84,.3]
    }
    const mesh=finish('Knight Callum',options,paint)
    if(!options)return mesh
    // Replace the sweep's cap fans with strips so the lining follows the curved hem.
    for(const name of ['cloak','legL','legR']){
      const cloth=mesh.faces.filter(([i])=>mesh.partTags[i]===name)
      const width=name==='cloak'?columns:12
      for(const top of [false,true]){
        const center=top?cloth.at(-1)[0]:cloth[0][0]
        const start=center-2*width,strip=[]
        for(let i=0;i<width-1;i++){
          const a=start+i,b=center-1-i
          if(i===Math.floor(width/2)){
            mesh.points[center]=mix(mesh.points[a],mesh.points[b-1],.5)
            strip.push([a,a+1,center],[a+1,b-1,center],[b-1,b,center],[b,a,center])
          }else strip.push([a,a+1,b-1],[a,b-1,b])
        }
        cloth.filter(f=>f[0]===center).forEach((f,i)=>f.splice(0,3,...(top?strip[i]:strip[i].reverse())))
      }
    }
    mesh.closed=true
    // Give the face extra pixels in Ink's atlas without scaling the mesh.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const points=face.map(i=>mesh.points[i])
      const [a,b,c]=points,n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)))
      const scale=points.every(p=>eyes.has(p)) ? 5 : points.every(p=>portrait.has(p)) ? 3.6 : 1
      normals.push(scale>1?[0,0,1]:n)
      if(scale===1)return face
      return face.map(i=>{
        if(!detail.has(i))detail.set(i,atlasPoints.push(V.mul(mesh.points[i],scale))-1)
        return detail.get(i)
      })
    })
    mesh.uvs=unwrap(atlasPoints,charts,normals,{size:2048,margin:.004}).uvs
    mesh.bakeUVs=true
    const regions=mesh.partTags
    mesh.partTags=regions.map(tag=>tag.replace('sleeve','forearm').replace('pants','shin'))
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
    const order=['body','head','cloak','armL','forearmL','armR','forearmR','legL','shinL','legR','shinR']
    const anchors=order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      const parent=parts[joint.name].parent
      return {...joint,parent:parent ? order.indexOf(parent) : null}
    })
    for(const frame of model.animations[0].frames)frame.matrices=anchors.map(i=>frame.matrices[i])
    // Keep the plates rigid. Blend only the fabric across each hinge.
    model.meshes[0].weights=mesh.partTags.map((name,i)=>{
      const [x,y]=mesh.points[i],index=order.indexOf(name)
      let t=1
      if(regions[i].startsWith('sleeve'))t=clamp((.945-y+.53*(abs(x)-.357)+.108)/.216)
      if(regions[i].startsWith('pants'))t=clamp((.521-y)/.118)
      if(name.startsWith('leg'))t=clamp((.8-y)/.27)
      if(name==='cloak')t=clamp((1.214-y)/.16)
      if(t===1)return [[index,1]]
      const parent=model.joints[index].parent
      return t===0?[[parent,1]]:[[index,t],[parent,1-t]]
    })
    return model
  }
  return {id:'knight_callum',name:'Knight Callum',seed:67,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
