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
    loft('red',24,[[1.087,.126,.155],[1.118,.142,.168],[1.156,.137,.16],[1.189,.095,.1]],
      ([x,y,z],a,i)=>[x,y-[.126,.113,.084,.052][i]*drop(a),z])
    loft('fold',22,[[1.131,.13,.147],[1.153,.148,.164],[1.179,.128,.139],[1.18,.092,.096]],
      ([x,y,z],a)=>[x,y-.068*drop(a)+.019*sin(2*a-.4),z-.006])

    loft('sling',18,[[.644,.199,.135],[.687,.196,.137]],
      ([x,y,z],a)=>[x,y+.23*x,z*(1+.095*sin(a)**2)])
    loft('belt',20,[[.696,.162,.114],[.703,.17,.127],[.755,.169,.126],[.764,.158,.115]])
    box('buckle',[[.694,.032,.009,0,.131],[.701,.044,.014,0,.131],
      [.756,.044,.014,0,.131],[.764,.032,.009,0,.131]])
    const pouch=([x,y,z])=>[x-.013-.18*(y-.652)-.5*(z-.101),y-.18*(x+.181),z-.023+.58*(x+.181)]
    box('pouch',[[.571,.047,.028,-.181,.101],[.585,.061,.037,-.181,.101],
      [.701,.061,.037,-.181,.101],[.728,.047,.024,-.181,.101]],pouch)
    box('cover',[[.646,.04,.011,-.181,.143],[.66,.061,.017,-.181,.14],
      [.721,.061,.019,-.181,.125],[.735,.046,.018,-.181,.11]],pouch)
    stem('loop',6,[[.14,.739,.053,.012],[.177,.712,.094,.012],[.188,.69,.107,.01]])
    oval('orb',[.195,.664,.097],[.062,.062,.062],14,7)
    oval('catch',[.221,.669,.15],[.024,.024,.012],10,4,([x,y,z])=>[x,y,z-.47*(x-.22)])

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.161,1.037,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,y,...r])=>[s*(x+.084*max(0,.9-y)),y,...r]))
      arm('linen',[[.128,1.056,0,.057],[.167,1.029,0,.074],[.208,.957,0,.065],
        [.228,.937,0,.074],[.241,.919,0,.064],[.262,.886,0,.062]])
      arm('roll',[[.224,.945,0,.066],[.238,.929,0,.076],[.253,.9,0,.07],
        [.265,.887,0,.079],[.275,.869,0,.064]])
      joint('forearm'+side,[s*.259,.887,0],'arm'+side)
      arm('skin',[[.237,.927,0,.051],[.262,.884,0,.052],[.285,.845,.005,.048],
        [.326,.775,.013,.037],[.358,.735,.02,.036]])
      arm('band',[[.318,.78,.014,.044],[.325,.772,.015,.054],
        [.348,.736,.02,.05],[.354,.729,.023,.041]])
      arm('glove',[[.346,.751,.019,.037,.041],[.368,.706,.025,.041,.054],
        [.393,.667,.031,.037,.058],[.404,.637,.033,.031,.054]])
      arm('glove',[[.363,.696,.052,.03],[.353,.662,.078,.023],[.354,.649,.08,.019]],6)
      arm('skin',[[.354,.658,.079,.018],[.355,.624,.087,.016],[.359,.612,.086,.01]],6)
      for(let j=0;j<4;j++){
        const z=-.006+.026*j,y=.561+.008*abs(j-2)+.012*max(0,1-j)
        arm('skin',[[.404,.657,z,.02,.014],[.423,y+.028,z,.016,.013],[.421,y,z,.009,.009]],6)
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
        sweep(tag,12,rows,([y,w,d,z=0],a)=>{
          const u=w*(.63*round(sin(a))+.37*sin(a)),v=z+d*(.65*round(cos(a))+.35*cos(a))
          return [s*(.131+.235*v)+.972*u,y,.972*v-s*.235*u]
        })
      }
      boot('sole',[[0,.077,.141,.048],[.009,.085,.154,.048],[.037,.085,.154,.048],[.044,.08,.151,.048]])
      boot('boot',[[.036,.081,.15,.048],[.076,.08,.148,.047],[.104,.077,.13,.037],
        [.123,.071,.104,.016],[.157,.065,.079],[.232,.066,.072]])
      boot('bootTop',[[.19,.067,.074],[.203,.077,.082],[.251,.077,.081],[.264,.066,.072]])
      for(let i=0;i<4;i++){
        const y=.113+i*.03,z=[.146,.099,.083,.081][i]
        for(const k of [-1,1])stem('lace',5,[-1,0,1].map(t=>{
          const v=z-[.025,.015,.006,.003][i]*t+.01*(1-abs(t))
          return [s*(.131+.235*v)+k*t*.036,y+.015*t,.972*v-s*.235*k*t*.036,.005]
        }))
      }
    }
    joint('cloak',[.018,1.158,-.117])
    oval('red',[.018,1.158,-.151],[.042,.04,.044],8,4)
    for(const s of [-1,1])stem('tail',7,[[.018,1.158,-.13,.022],[s*.069,1.157,-.161,.039,.025],
      [s*.099,1.113+.01*s,-.189,.034,.021],[s*.133,1.049+.017*s,-.183,.003]])
    joint('head',[0,1.167,0])
    const portrait=new Set()
    loft('face',28,[[1.165,.046,.069,0,.055],[1.181,.087,.112,0,.047],
      [1.21,.13,.141,0,.04],[1.248,.156,.16,0,.032],[1.282,.168,.168,0,.027],
      [1.314,.174,.171,0,.024],[1.346,.177,.174,0,.021],[1.383,.18,.176,0,.019],
      [1.43,.182,.178,0,.016],[1.499,.172,.168,0,.012],[1.554,.121,.135]],
      ([x,y,z])=>{
        const cheek=exp(-((abs(x)-.105)**2/.0026+(y-1.286)**2/.0013))
        const eye=exp(-((abs(x)-.085)**2/.0012+(y-1.343)**2/.0012))
        const p=[x,y,z+clamp(z*9)*(.012*cheek+.012*eye)]
        if(z>.066)portrait.add(p)
        return p
      })
    oval('nose',[0,1.277,.194],[.026,.019,.023],10,4)
    oval('hair',[0,1.423,-.048],[.221,.205,.196],18,7,([x,y,z])=>[x,y+.024*clamp((1.33-y)*10),z])
    for(const s of [-1,1]){
      oval('ear',[s*.176,1.311,.026],[.044,.058,.043],9,4,([x,y,z])=>[x+s*.23*(y-1.312),y,z])
      for(let i=0;i<5;i++){
        const a=1.67+i*.33,tip=1.193+.009*cos(7*a)+.008*s*sin(i)+.032*(4-i)/4
        const lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.033,w]
        stem('hair',5,[lock(a,1.48,.163,.054),lock(a+.08,1.383,.183,.065),
          lock(a,i?1.278:1.372,.177,.058),lock(a-.035,i?tip:1.31,i ? .157 : .169,.003)])
      }
      stem('hair',7,[[s*.151,1.511,.049,.047],[s*.179,1.445,.052,.052],
        [s*.168,1.375,.063,.029],[s*.166,1.306,.067,.002]])
    }
    // Preserve the sweep of each lock for the brush strokes in the bake.
    const tuft=rows=>stem(rows,8,rows)
    for(const s of [-1,1]){
      tuft([[s*.07,1.566,-.051,.062],[s*.156,1.563,-.066,.09],
        [s*.21,1.546,-.095,.059],[s*.246,1.557,-.138,.029],[s*.269,1.591,-.186,.002]])
      tuft([[s*.106,1.538,.014,.062],[s*.171,1.476,.016,.077],
        [s*.208,1.436,-.024,.057],[s*.246,1.415,-.067,.029],[s*.282,1.406-.013*s,-.13,.002]])
      tuft([[s*.117,1.531,-.089,.065],[s*.155,1.446,-.139,.08],
        [s*.167,1.408,-.171,.051],[s*.198,1.347,-.242,.002]])
      tuft([[s*.016,1.582,-.074,.073],[s*.05,1.511,-.168,.09],
        [s*.073,1.413,-.208,.069],[s*.046,1.319,-.231,.003]])
    }
    tuft([[.061,1.56,.064,.048],[-.016,1.603,.079,.074],[-.08,1.632,.066,.056],
      [-.115,1.66,.03,.033],[-.133,1.72,-.011,.002]])
    tuft([[.106,1.56,.019,.036],[.069,1.631,.014,.047],
      [.027,1.656,.019,.027],[-.013,1.678,.025,.002]])
    tuft([[.084,1.567,.05,.042],[.119,1.618,.049,.031],
      [.114,1.667,.041,.021],[.067,1.71,.033,.002]])
    tuft([[.08,1.549,.035,.041],[.128,1.592,.042,.036],[.167,1.61,.052,.021],[.214,1.6,.05,.002]])
    tuft([[.031,1.579,.11,.055],[-.071,1.553,.123,.08],
      [-.148,1.524,.109,.069],[-.204,1.474,.097,.04],[-.261,1.437,.067,.002]])
    tuft([[-.023,1.573,.106,.058],[-.095,1.53,.158,.066],[-.146,1.471,.148,.042],
      [-.188,1.378,.125,.003]])
    tuft([[.054,1.578,.112,.053],[.016,1.549,.176,.071],
      [-.036,1.484,.206,.051],[-.079,1.417,.215,.002]])
    tuft([[.081,1.571,.11,.044],[.076,1.534,.177,.058],[.059,1.488,.201,.037],[.011,1.433,.211,.002]])
    tuft([[.094,1.571,.103,.04],[.151,1.536,.122,.063],
      [.198,1.499,.116,.047],[.259,1.471,.1,.003]])
    tuft([[.1,1.567,.122,.034],[.134,1.528,.158,.05],[.15,1.477,.153,.036],[.151,1.413,.151,.002]])

    const brass=[[216,157,81],[.043,.019,.003],1,.54,.32,.15]
    const ink=[48,26,25],thread=[152,101,62],edge=[29,40,56]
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
            strand=V.dot(d,cross)*153+1.6*i+1.6*t
            shine=1.516+.028*cos(5*a+.4)
          }
        }
        const ridge=sin(strand+2*w)+.4*sin(2.4*strand+g)
        const glint=exp(-((y-shine+.008*ridge)**2/.00053))
        c=mix([30,21,28],[126,95,83],.21+.21*up+.084*ridge+.29*glint+.16*b)
        return [c,undefined,1-.25*clamp((1.38-y)*8),0,.5,.36]
      }
      switch(tag){
        case 'face':{
          c=mix([203,105,72],[249,173,116],(y-1.15)*8)
          const blush=exp(-((x-.117)**2/.0017+(y-1.285)**2/.00088))
          c=mix(c,[244,101,78],.66*blush)
          if(z>.086){
            const dx=x-.086,dy=y-1.342,u=dx/.047,v=(dy-.116*dx)/.04
            const r=hypot(u*(1+.08*v),v*(v<0?1.16:1))
            c=mix(c,[153,67,40],(1.36-r)*1.48)
            if(r<1){
              const q=(dx+.005)/.032,p=(dy-.001)/.036,iris=hypot(q,p)
              let eye=mix([255,247,224],[171,120,98],(v-.31)*1.18)
              if(iris<1){
                eye=mix([61,25,17],[217,127,45],.17-.77*p+.073*sin(17*atan2(q,p)))
                eye=mix(eye,ink,(iris-.8)*6)
                eye=mix(eye,[23,13,18],(.69-hypot(q,(p-.074)*.86))*12)
                if(hypot(Math.sign(X)*(dx+.005)+.011,dy-.015)<.0086||
                  hypot(Math.sign(X)*(dx+.005)-.012,dy+.011)<.0041)
                  return [[255,255,252],[.68,.64,.6],1,0,.17,0]
              }
              return [eye,undefined,1,0,.24,0]
            }
            if(v>-.26&&r<1.13+.1*v)c=ink
            const arch=y-1.41-.38*dx+7.8*dx*dx+.035*max(0,-X)
            if(abs(arch)<.011*clamp((.059-abs(dx))/.016))c=[46,25,24]
            const smile=y-1.236-3.49*x*x-.044*X
            if(x<.065&&abs(smile)<.0039-.022*x||hypot(x-.062,smile-.002)<.005)c=[101,39,26]
            else if(x<.042&&abs(smile+.01)<.004)c=mix(c,[255,214,163],.54)
            ao-=.24*exp(-(x*x/.00068+(y-1.262)**2/.00016))
          }
          ao-=.32*clamp((y-1.391)*14)+.14*clamp((x-.129)*17)
          return [c,undefined,ao,0,.62,.043]
        }
        case 'ear':{
          const r=hypot((x-z-.146)/.036,(y-1.316)/.039)
          return [mix([227,134,85],[149,56,32],(1-r)*1.48),undefined,1,0,.65,.06]
        }
        case 'nose':return [hypot(x-.013,y-1.268)<.004?[149,62,39]:[240,143,92],undefined,1,0,.6,.05]
        case 'skin':return [[238,154,99],undefined,y>1 ? .58 : 1-.23*clamp(1-abs(y-.87)*23)-.23*clamp(1-abs(y-.31)*26),0,.61,.13]
        case 'fold':case 'red':case 'tail':{
          const f=y+.09*drop(a)-.018*sin(2*a-.4)
          c=mix([95,18,25],[209,53,40],.5+.45*up+.15*sin(137*f+18*X)+.25*w)
          ao=1-.38*clamp((y-1.115)*14)
          if(tag==='tail')c=mix([122,22,28],[224,56,43],.48+.36*up+.2*sin(176*y-43*x))
          break
        }
        case 'vest':case 'pocket':case 'flap':case 'lapel':{
          const u=x-opening(y),h=y-.764-.52*x*x
          c=mix([40,53,73],[93,122,148],.48+.28*up+.31*w+.2*b)
          if(tag==='vest'){
            const back=y-.977-.22*x
            if(z>0){
              if(u<.009||abs(u-.027)<.004||abs(y-.859+1.16*(x-.137))<.009&&abs(x-.137)<.017)c=edge
              if(X<0&&hypot(u-.018,.038*Math.sin(42*(y-.839)))<.011&&y<1.006)return brass
              if(X>0&&abs(u-.016)<.01&&abs(Math.sin(42*(y-.839)))<.18)c=edge
            }else if(abs(back)<.006||x<.004&&back<0)c=edge
            if(h<.009||abs(h-.026)<.005||x>.155&&y>1.006)c=edge
            if(abs(h-.017)<.004&&dash(X+z))c=[139,149,151]
            ao-=.36*clamp((y-.96)*9)*clamp((.16-x)*12)
          }else if(tag==='flap'){
            if(hypot(x-.117,y-.997)<.011)return brass
            if(y<.986+.21*abs(x-.117))c=edge
          }else if(tag==='pocket'){
            if(abs(x-.117)>.025||abs(x-.117)<.004||y<.941)c=edge
            ao=.84
          }else ao=1.12
          break
        }
        case 'shirt':case 'linen':case 'roll':
          c=mix([175,142,107],[245,221,179],.69+.29*up+.26*w+.09*cos(102*y+24*x))
          if(tag==='shirt')ao-=.25*clamp(x*15)+.3*clamp((y-.925)*13)
          if(tag==='roll'&&abs(y+.57*x-1.048)<.005)c=[184,154,124]
          break
        case 'pants':case 'tab':case 'cargo':{
          const fold=cos(106*y+26*x+2*w)
          c=mix([62,57,49],[126,123,96],.52+.32*up+.31*w+.058*fold)
          if(tag==='tab'&&hypot(x-.218,y-.54)<.012)return brass
          if(tag==='cargo'||tag==='tab'){
            if(abs(.49*(x-.19)-.87*(z-.04))>.05||y<.443||abs(y-.522)<.005)c=[58,54,44]
            if(tag==='cargo')ao=.86
          }else{
            if(x<.005||abs(y-.323)<.006)c=[60,52,42]
            ao-=.16*clamp((y-.606)*12)+.18*clamp(1-x*27)
          }
          break
        }
        case 'orb':{
          const h=y-.664-.28*(X-.195)
          c=abs(h)<.008?[37,25,29]:h>0?[209,37,34]:[233,224,213]
          if(hypot(X-.185,y-.697)<.011&&z>.13)return [[255,246,221],[.4,.31,.3],1,0,.18,0]
          return [c,undefined,1,.12,.24,.04]
        }
        case 'catch':return [hypot(X-.22,y-.669)<.015?[240,230,211]:ink,undefined,1,.23,.28,0]
        case 'loop':case 'lace':return [thread,undefined,1,0,.66,.31]
        case 'sole':return [y>.031?[94,55,39]:[48,32,29],undefined,1,0,.74,.25]
        case 'buckle':
          if(x>.029||abs(y-.729)>.021||X<.012&&abs(y-.729)<.006)return brass
          c=[70,34,21]
          break
        case 'cover':case 'pouch':
          if(tag==='cover'&&hypot(X+.216,y-.668)<.012)return brass
          c=tag==='cover'?[145,78,43]:[95,49,29]
          if(abs(y+.18*(X+.181)-.657)<.005)c=ink
          if(abs(X+.216+.18*(y-.652))<.016&&y>.617)c=[94,46,26]
          break
        case 'belt':case 'sling':case 'band':case 'glove':case 'boot':case 'bootTop':{
          const v=.972*z+.235*(x-.131)
          c=mix([58,30,24],[149,79,44],.43+.34*up+.23*w+.19*b)
          if(tag==='belt'&&(abs(y-.729)>.021||abs(x-.098)<.011))c=ink
          if(tag==='sling'&&abs(y-.23*X-.666)>.014)c=ink
          if(tag==='band'&&abs(y+.6*x-.965)>.019)c=ink
          if(tag==='glove'&&x>.41&&hypot((z-.033)/.024,(y-.702)/.014)<1)c=[217,132,83]
          if(tag==='boot'){
            if(v>.131&&y<.109)c=[126,68,40]
            if(abs(v-.131)<.005||abs(y-.061)<.005&&dash(v+x))c=ink
            if(y>.147&&v<.036)c=[132,45,28]
          }
          if(tag==='bootTop'){
            if(abs(y-.227)>.021)c=ink
            else if(abs(y-.227)>.014&&dash(v+x))c=thread
          }
          break
        }
      }
      const leather=['buckle','belt','sling','pouch','cover','band','glove','boot','bootTop'].includes(tag)
      return [c,undefined,ao,0,leather ? .48 : .84,leather ? .5 : .69]
    }
    const mesh=finish('Rival Flint',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Give the face extra pixels in Ink's atlas without scaling the mesh.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const points=face.map(i=>mesh.points[i])
      const [a,b,c]=points,n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)))
      const scale=points.every(p=>portrait.has(p)) ? 4 : 1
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
