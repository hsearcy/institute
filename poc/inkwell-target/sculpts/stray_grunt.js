const {unwrap}=require('@shapeshift-labs/ink-studio/cli/glb-uv')
const meadow=require('./meadow')
module.exports=kit=>{
  const {KIT:K}=kit
  const {sin,cos,abs,hypot,max,min,PI,atan2,exp,sign}=Math
  function build(seed,options) {
    const {B,S,V,sweep,loft,oval,stem,finish,bind,mix,clamp}=meadow(kit,seed)
    const tags=K.deform.tags(S),parts={}
    function joint(name,pivot,parent='body') {
      bind(name)
      parts[name]={pivot,parent:name==='body'?undefined:parent,slices:1}
      S.ball(pivot,.06,[1,2,3],{tag:name,res:.029})
    }
    const round=t=>sign(t)*abs(t)**.39
    const box=(tag,rows,warp=p=>p)=>sweep(tag,tag==='buckle'?12:8,rows,([y,w,d,z=0],a)=>
      warp([w*round(sin(a)),y,z+d*round(cos(a))]))
    joint('body',[0,.68,0])
    loft('skin',10,[[1.087,.078,.08],[1.25,.075,.069]])
    loft('pants',14,[[.579,.047,.042],[.628,.134,.081],[.726,.169,.105]])
    loft('shirt',16,[[.628,.159,.136],[.662,.168,.136],[.79,.137,.117],[.857,.147,.126],
      [1.035,.166,.132],[1.12,.112,.092]],([x,y,z],a,i)=>[x,y+(i===0&&z>0?.027*clamp(1-abs(x)/.046):0),z])
    // Recess the front opening behind the shirt. Turn the hem up at the hips.
    const opening=y=>.063+.148*max(0,.855-y)+.031*abs(y-.966)
    const hem=(x,z)=>.528+.053*(x/.235)**2+.029*clamp(-z*9)
    sweep('coat',24,[[.532,.23,.169],[.55,.237,.175],[.706,.196,.149],[.806,.146,.12],
      [.861,.167,.138],[.895,.162,.134],[1.031,.181,.142],[1.105,.166,.107],[1.13,.109,.089]],
      ([y,w,d],a,i,j)=>{
        const edge=Math.asin(opening(y)/w),u=edge+(2*PI-2*edge)*clamp((j-1)/21)
        const r=1+.022*sin(8*u+7*y),x=w*sin(u)*r,z=j===0||j===23?.063:d*cos(u)*r
        return [x,y+(i<2?hem(abs(x),z)-.532:0),z]
      })
    loft('belt',22,[[.779,.152,.123],[.785,.165,.134],[.84,.162,.133],[.847,.15,.124]])
    const strapY=(x,z)=>.715+.059*clamp(1-x/.178)*clamp(z*10)+.073*clamp(-z*8)*clamp(1.1-x/.225)
    loft('strap',28,[[0,.199,.151],[.04,.182,.14]],([x,y,z])=>[x,y+strapY(abs(x),z),z])
    box('buckle',[[.772,.037,.008,.141],[.78,.049,.014,.141],[.845,.049,.014,.141],[.853,.037,.008,.141]])
    stem('brass',6,[[-.048,.812,.158,.006],[-.009,.812,.159,.006]])
    for(const s of [-1,1]){
      box('keeper',[[.778,.012,.011],[.85,.012,.011]],([x,y,z])=>[s*.104+x,y,z+.105-s*.64*x])
      // The flap folds over the gusset and faces outwards.
      const pouch=([u,v,d])=>[s*(.216-.23*v+.963*d)+.27*u,.728+v+.22*d,.015+.27*d-.963*s*u]
      box('bag',[[-.088,.063,.031],[-.076,.079,.045],[.067,.079,.044],[.085,.064,.033]],pouch)
      box('flap',[[.001,.058,.012,.046],[.018,.078,.019,.045],[.078,.078,.039,.021],
        [.091,.066,.036,.008]],([u,v,d])=>pouch([u,v+1.8*u*u,d]))
      box('tab',[[-.035,.014,.009,.047],[.025,.016,.009,.063]],pouch)
      oval('brass',pouch([0,.018,.072]),[.013,.014,.013],7,3)
    }
    const dip=a=>.008*sin(2*a)-.102*max(0,cos(a))**3
    loft('cowl',24,[[1.115,.139,.138],[1.14,.181,.167],[1.187,.173,.162],[1.207,.137,.13],[1.194,.079,.088]],
      ([x,y,z],a,i)=>[x,y+dip(a)*(1-i*.135),z-.011])
    loft('fold',24,[[1.122,.16,.152],[1.149,.195,.181],[1.174,.188,.173],[1.19,.151,.143]],
      ([x,y,z],a)=>[x,y+.86*dip(a)+.017*sin(2*a-.34),z-.012])
    joint('cloak',[0,1.144,-.11])
    loft('hood',18,[[.965,.044,.027,0,-.145],[1.004,.116,.061,0,-.139],
      [1.075,.161,.069,0,-.127],[1.108,.173,.082,0,-.118],[1.127,.147,.072,0,-.109]],
      ([x,y,z],a)=>[x,y+.045*sin(a)**2,z+.008*cos(4*a)])

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.175,1.048,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...rest])=>[s*x,...rest]))
      arm('sleeve',[[.136,1.079,0,.048],[.17,1.058,0,.074],[.205,1.017,0,.076],
        [.221,.989,0,.081],[.226,.984,0,.088],[.242,.964,0,.086],[.244,.959,0,.07]])
      joint('forearm'+side,[s*.303,.876,0],'arm'+side)
      arm('stripes',[[.221,.997,0,.062],[.257,.944,0,.058],[.287,.899,0,.055],
        [.303,.876,0,.057],[.322,.849,.002,.054],[.352,.802,.008,.049],[.37,.774,.013,.05],[.383,.753,.016,.046]])
      arm('skin',[[.369,.773,.013,.036],[.398,.725,.02,.038,.048],[.419,.695,.024,.032,.054],
        [.428,.678,.025,.025,.046]],9)
      arm('finger',[[.391,.722,.051,.022],[.386,.688,.079,.021],[.379,.65,.084,.017],[.378,.643,.081,.009]],7)
      for(let i=0;i<4;i++){
        const z=.063-.025*i,y=.591+.006*(i-1)**2
        arm('finger',[[.418,.693,z,.021,.014],[.451,y+.043,z,.018,.014],
          [.464,y+.012,z,.015,.013],[.461,y,z,.008,.009]],6)
      }
      joint('leg'+side,[s*.096,.638,0])
      joint('shin'+side,[s*.117,.425,.009],'leg'+side)
      loft('pants',12,[[.298,.068,.074,.123*s],[.322,.085,.085,.123*s],[.352,.095,.098,.121*s],
        [.378,.084,.094,.118*s,.004],[.406,.09,.095,.117*s,.007],[.425,.084,.093,.117*s,.009],
        [.461,.087,.095,.115*s,.008],[.566,.102,.109,.099*s],[.685,.106,.117,.084*s]],
        ([x,y,z],a,i)=>{
          const fold=i>0&&i<6?.011*cos(3*a+i*2+s):0
          const thigh=i>=7?.029*clamp(1-abs(x)/.08)*cos(a):0
          return [x+.52*fold*sin(a),y+fold,z+.51*fold*cos(a)+thigh]
        })
      const shoe=([u,y,v])=>[s*(.124+.212*v)+.977*u,y,.977*v-.212*s*u]
      const boot=(tag,rows)=>sweep(tag,12,rows,([y,w,d,z=0],a,i)=>{
        const slit=tag==='cuff'&&i<2?.048*max(0,cos(a))**30:0
        return shoe([w*(.62*sin(a)+.38*round(sin(a))),y+slit,z+d*(.6*cos(a)+.4*round(cos(a)))])
      })
      boot('sole',[[0,.073,.139,.055],[.01,.081,.149,.055],[.033,.081,.149,.055],[.04,.077,.144,.055]])
      boot('boot',[[.034,.078,.145,.055],[.063,.079,.141,.054],[.087,.073,.132,.049],
        [.113,.065,.104,.029],[.149,.061,.081,.008],[.195,.062,.072],[.245,.068,.074],[.294,.071,.077]])
      boot('cuff',[[.227,.083,.086],[.236,.096,.102],[.298,.087,.092],[.317,.094,.097],[.322,.077,.081]])
      for(let j=0;j<3;j++){
        const h=.131+.034*j,d=[.115,.088,.079][j]
        for(const k of [-1,1])stem('lace',5,[-1,0,1].map(t=>
          [...shoe([.037*t*k,h+.017*t,d-.01*abs(t)-[.021,.011,0][j]*t+.004*k]),.0055]))
      }
    }
    joint('head',[0,1.194,0])
    const portrait=new Set()
    loft('face',30,[[1.188,.046,.073,0,.062],[1.207,.094,.112,0,.048],
      [1.226,.129,.14,0,.039],[1.254,.161,.163,0,.034],[1.289,.178,.177,0,.028],
      [1.321,.185,.182,0,.024],[1.356,.187,.184,0,.021],[1.39,.189,.187,0,.018],
      [1.427,.192,.19,0,.016],[1.474,.194,.19,0,.012],[1.536,.173,.175],[1.588,.129,.137]],
      ([x,y,z])=>{
        const cheek=exp(-((abs(x)-.108)**2/.0027+(y-1.303)**2/.0016))
        const eye=exp(-((abs(x)-.088)**2/.0014+(y-1.36)**2/.0013))
        const p=[x,y,z+clamp(z*9)*(.018*cheek+.01*eye)]
        if(z>.071)portrait.add(p)
        return p
      })
    oval('nose',[0,1.292,.205],[.029,.021,.026],12,4)
    oval('hair',[0,1.388,-.053],[.194,.202,.158],18,6)
    for(const s of [-1,1]){
      oval('ear',[s*.184,1.337,.018],[.039,.054,.042],8,5,
        ([x,y,z])=>[x+s*.18*(y-1.337),y,z])
      const h=1.408+s*.003
      stem('brow',6,[[s*.033,h,.205,.007],[s*.048,h+.005,.204,.013,.01],
        [s*.092,h+.021,.186,.014,.012],[s*.123,h+.022,.163,.009],[s*.151,h+.011,.131,.002]])
      stem('hair',8,[[s*.159,1.476,.083,.045],[s*.171,1.406,.085,.035],
        [s*.175,1.319,.078,.028],[s*.168,1.247,.066,.017],[s*.147,1.192,.058,.002]])
      stem('hair',7,[[s*.154,1.437,.104,.031],[s*.153,1.359,.109,.024],[s*.134,1.307,.119,.002]])
      for(let i=0;i<5;i++){
        const a=1.8+i*.296,lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.025,w]
        stem('hair',6,[lock(a,1.421,.146,.049),lock(a,1.344,.151,.05),
          lock(a+.055,1.256,.15,.047),lock(a-.156,1.204+.018*cos(i*3.6+s*.3),i===0?.215:.171,.003)])
      }
    }
    // A long swept fringe frames three shorter points.
    for(const [x,u,y,w] of [[-.045,-.239,1.397,.048],[-.021,-.182,1.414,.041],
      [.015,-.067,1.448,.034],[.064,-.043,1.401,.053],[.097,.023,1.432,.041],[.123,.212,1.398,.042]]){
      const bang=(t,h,r,d)=>{
        const v=x+(u-x)*t
        return [v,h,.215-2.27*v*v+d-1.1*max(0,abs(v)-.157),r,.73*r]
      }
      stem('hair',8,[bang(0,1.56,w,-.065),bang(.26,1.504,w,-.024),
        bang(.68,.5*(y+1.488),.56*w,.003),bang(1,y,.003,.005)])
    }
    // Roll the brim up above the fringe, then lean the knitted tip backwards.
    const brim=a=>1.38+.115*cos(a)+.031*max(0,cos(a))**3
    loft('wool',30,[[1.413,.218,.217,0,-.013],[1.451,.228,.229,0,-.013],
      [1.51,.224,.219,0,-.016],[1.554,.203,.199,0,-.018],[1.601,.166,.17,0,-.034],
      [1.646,.123,.131,.004,-.07],[1.691,.076,.098,.009,-.107],[1.731,.039,.059,.01,-.131],
      [1.74,.014,.019,.01,-.141]],([x,y,z],a,i)=>{
        const r=.006*sin(9*a+11*y)+.003*sin(14*a-12*y)
        return [x+r*sin(a),y+(brim(a)-1.38)*[1,1,.83,.55,.28,.13,.04,0,0][i],z+r*cos(a)]
      })
    loft('brim',36,[[0,.216,.218],[.012,.235,.24],[.044,.239,.245],[.087,.236,.24],[.099,.219,.222]],
      ([x,y,z],a)=>[x,brim(a)+y,z-.013])
    const pin=new Set()
    const crown=[[-.88,-.58],[0,-.55],[.87,-.58],[1,.46],[.45,.13],[0,.82],[-.44,.13],[-1,.48]]
    sweep('crown',8,[[1.07,-.033],[1.07,.005],[1,.015],[.83,.019],[.54,.021]],([k,d],a,i,j)=>{
      const [u,v]=crown[j],angle=.619+k*(.35*u+.11*v),r=.243+d
      const p=[r*sin(angle),1.578+k*(.068*v-.034*u),r*cos(angle)-.013]
      pin.add(p)
      return p
    })
    const ink=[48,25,24],brass=[[203,149,73],[.032,.015,.003],1,.58,.34,.18]
    const bell=t=>exp(-t*t)
    function paint(tag,[X,y,z],n,w,b,g) {
      const x=abs(X),up=n[1],a=atan2(X,z+.013)
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([209,130,91],[222,153,111],(y-1.185)*9)
          c=mix(c,[226,100,76],.52*bell((x-.116)/.047)*bell((y-1.302)/.031))
          if(z<0)ao-=.32*clamp(-z*12)
          if(z>.077){
            const dx=x-.088,dy=y-1.363,u=dx/.047,v=(dy-.146*dx)/.034
            const r=hypot(u*(1+.085*v),v<0?v*1.23:v)
            c=mix(c,[143,65,44],(1.38-r)*(1.18+.4*clamp(v)))
            if(r<1){
              const p=(dx+.006)/.031,q=(dy-.001)/.033,iris=hypot(p,q)
              c=mix([251,237,216],[164,105,81],(v-.24)*1.29)
              if(iris<1){
                c=mix([67,31,21],[199,109,40],.24-.73*q+.063*sin(21*atan2(p,q)))
                c=mix(c,ink,(iris-.81)*5.6)
                c=mix(c,[27,15,18],(.71-hypot(p,q-.04))*14)
                if(hypot(sign(X)*(dx+.006)+.011,dy-.013)<.008||
                  hypot(sign(X)*(dx+.006)-.012,dy+.01)<.0038)
                  return [[255,251,244],[.55,.52,.46],1,0,.19,0]
              }
              return [c,undefined,1,0,.24,0]
            }
            if(v>-.38&&r<1.13+.18*v||u>.78&&u<1.25&&abs(v-.58)<.45*(1.25-u))c=ink
            const lip=y-1.254-3.16*x*x-.051*X
            c=mix(c,[166,62,47],.46*bell(lip/.013)*bell(x/.062))
            if(x<.069&&abs(lip)<.0048-.031*x)c=[93,36,28]
            if(hypot(x-.066,lip-.001)<.0058)c=[124,48,34]
            c=mix(c,[255,203,147],.68*bell((lip+.012)/.005)*bell(x/.039))
            ao-=.25*bell(x/.025)*bell((y-1.273)/.009)
          }
          ao+=.135*bell((y-1.213)/.038)
          ao-=.37*clamp((y-1.412)*11)+.21*clamp((x-.131)*17)
          return [c,undefined,ao,0,.63,.07]
        }
        case 'nose':
          c=mix([182,78,50],[238,157,112],.64+.43*up)
          if(hypot(x-.016,y-1.28)<.004)c=[146,67,44]
          return [c,undefined,1,0,.6,.04]
        case 'ear':{
          const r=hypot((x-.68*z-.169)/.03,(y-1.341)/.039)
          return [mix([223,140,99],[146,57,36],(1-r)*1.85),undefined,.92,0,.62,.14]
        }
        case 'skin':case 'finger':
          c=mix([186,92,64],[242,166,117],.72+.18*up-.21*clamp((.68-y)*11))
          ao=y>1?.62:1-.31*clamp(1-abs(.83*(.753-y)+.557*(x-.383))*29)
          return [c,undefined,ao,0,.61,.1]
        case 'brow':return [mix([47,25,22],[82,47,34],.27+.55*up+.13*sin(285*x)),undefined,1,0,.64,.23]
        case 'hair':{
          const strand=sin(41*atan2(X,z+.032)-18*y+1.5*w)
          const glint=bell((y-1.46+.014*strand-.29*X)/.033)
          c=mix([32,22,25],[113,78,59],.29+.16*strand+.28*glint+.19*up+.21*b)
          ao=1-.31*clamp((y-brim(a)+.048)*24)
          return [c,undefined,ao,0,.53,.47]
        }
        case 'brim':case 'wool':{
          const roll=tag==='brim',h=y-brim(a)
          const angle=atan2(X,z+.013+.13*clamp((y-1.615)*8))
          const rib=cos((roll?48:42)*angle+3*y+.46*sin(217*y)+w)
          const thread=cos(440*y+2*abs(rib))
          c=mix([41,31,42],[110,88,96],.39+.23*up+.19*rib+.058*thread+.17*b+(roll?.09:0))
          ao=roll?.77+.23*clamp(h*42):1-.53*bell((h-.09)/.032)
          if(roll)ao-=.29*bell((X-.143)/.072)*bell((y-1.566+.52*(X-.143))/.043)
          return [c,undefined,ao,0,.92,.86]
        }
        case 'crown':{
          const r=hypot(X,z+.013)
          if(r<.249)return [[86,43,21],undefined,1,.33,.44,.16]
          // Measure the inset border in the tilted plane of the pin.
          const u=abs((.068*(a-.619)-.11*(y-1.578))/.02754)
          const v=(.034*(a-.619)+.35*(y-1.578))/.02754
          const edge=min(.55+v,.94+.12*v-u,max(.45-.84*u-.55*v,.51*u-.86*v-.12))
          if(edge<.075)return [[236,181,94],[.04,.016,.002],1,.48,.31,.12]
          if(edge<.147)return [[121,70,30],undefined,1,.57,.34,.13]
          return [mix([148,92,39],[218,168,79],.52+7*(y-1.572)+1.8*(X-.14)),brass[1],1,.55,.33,.14]
        }
        case 'hood':case 'cowl':case 'fold':case 'cuff':{
          const h=y-.86*dip(a)-.017*sin(2*a-.34)
          c=mix([18,46,52],[75,129,131],.45+.42*up+.18*b+.13*w)
          if(tag==='hood'){
            const seam=y-.991-.52*x
            ao-=.32*bell((seam-.056)/.017)+.24*bell(X/.007)
            if(abs(seam-.02)<.005)c=[68,120,117]
          }
          if(tag==='cowl'){
            const crease=y-1.187-.49*dip(a)+.018*sin(2*a)
            ao-=.34*bell((h-1.176)/.016)+.36*bell(crease/.011)
          }
          if(tag==='fold')ao-=.25*bell((h-1.178)/.012)
          if(tag==='cuff'){
            const t=x-.124-.212*z
            if(z>.055&&abs(t)<.019+.13*(y-.22))c=[56,36,29]
            else if(y<.238||y>.308)c=mix(c,[122,155,134],.38)
          }
          break
        }
        case 'shirt':{
          const v=y-.84*x
          c=mix([55,56,67],[108,103,113],.48+.4*up+.3*b)
          if(v>.948)c=v<.958||abs(v-.977)<.004?[36,49,54]:[82,123,125]
          ao-=.28*clamp((x-.037)*32)+.39*clamp((y-1.001)*17)
          if(y<.641+.026*clamp(1-x/.046))c=[47,44,53]
          break
        }
        case 'coat':case 'sleeve':case 'keeper':{
          const under=.83*(.961-y)+.557*(x-.244)
          const edge=tag==='sleeve'?-under:min(y-hem(x,z),z>.052?abs(x-opening(y)):1)
          c=mix([56,37,53],[123,89,103],.47+.37*up+.14*w+.25*b+.085*sin(80*x+6*y))
          if(tag!=='keeper'){
            if(edge<.007||abs(edge-.031)<.004)c=mix(c,[47,29,41],.64)
            else if(edge<.029)c=mix(c,[165,119,125],.23)
            ao-=.34*bell((y-.797)/.061)+.32*clamp((y-1.027)*11)
            if(tag==='coat'){
              ao-=.27*bell((y-strapY(x,z))/.037)
              if(z<0&&n[2]>0)ao*=.35
            }
          }
          break
        }
        case 'stripes':{
          const t=.83*(.961-y)+.557*(x-.244)
          c=cos(108*t+.38*w)>.06?[91,78,80]:[48,41,48]
          ao-=.39*clamp(1-t*18)
          if(t>.234)c=[42,33,39]
          break
        }
        case 'pants':
          c=mix([34,29,31],[84,70,62],.44+.3*up+.28*b+.19*w)
          ao-=.25*clamp((y-.519)*10)+.27*bell((y-.307)/.024)
          break
        case 'brass':return brass
        case 'buckle':{
          const edge=max(x/.034,abs(y-.812)/.027)
          if(edge>1.39)return [[112,63,29],undefined,1,.4,.44,.18]
          if(edge>1)return brass
          c=edge>.82?[51,28,22]:[96,55,32]
          break
        }
        case 'belt':case 'strap':{
          const h=tag==='strap'?y-strapY(x,z):y-.779
          c=mix([75,38,25],[144,83,44],.48+.2*up+.39*w+.14*b)
          if(h<.006||h>(tag==='strap'?.034:.06))c=[66,35,27]
          if(z>0&&hypot(x-.073,y-.812)<.007)c=ink
          break
        }
        case 'flap':case 'bag':case 'tab':{
          const u=.27*(x-.216+.23*(y-.728))-.963*(z-.015)
          const depth=.963*(x-.216+.23*(y-.728))+.27*(z-.015)
          const v=y-.728-.21*(x-.216)-.06*(z-.015)
          const edge=min(.078-abs(u),tag==='flap'?v-1.8*u*u:v+.088)
          c=mix([78,40,25],[145,85,48],.52+.32*up+.41*w+.19*b)
          if(edge<.007||tag==='tab')c=[79,43,29]
          else if(edge<.013)c=[169,102,54]
          if(tag==='bag'){
            ao-=.43*clamp((v+.039)*27)
            if(abs(u)>.06){
              const rim=min(.04-abs(depth),.08-abs(v))
              c=mix([75,39,26],[137,82,49],.68+.3*w+.18*up)
              if(rim<.007)c=[70,36,25]
              else if(rim<.014)c=[164,101,58]
            }
          }
          break
        }
        case 'sole':c=y>.025?[88,51,33]:[41,27,25];break
        case 'lace':c=[118,78,49];break
        case 'boot':{
          const u=abs(.977*(x-.124)-.212*z),v=.977*z+.212*(x-.124)
          c=mix([72,37,24],[137,79,47],.51+.28*up+.26*w+.21*b+.12*cos(77*y+3*w))
          ao-=.39*clamp((y-.197)*22)
          if(abs(v-.141+6*u*u)<.006||v>0&&abs(u-.038)<.005&&y>.108)c=[74,37,23]
          if(v>.126)c=mix(c,[154,91,56],.22)
          if(abs(v+.054+.35*(y-.092))<.005)c=[76,42,29]
          break
        }
      }
      const leather=['belt','strap','bag','tab','flap','sole','boot','buckle'].includes(tag)
      return [c,undefined,ao,0,leather?.49:.86,leather?.48:.65]
    }
    const mesh=finish('Stray Crown Grunt',options,paint)
    if(!options)return mesh
    // Give the face and crown extra pixels in Ink's atlas without scaling the mesh.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const points=face.map(i=>mesh.points[i])
      const [a,b,c]=points,n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)))
      const faceFront=points.every(p=>portrait.has(p))
      const scale=faceFront ? 4 : points.every(p=>pin.has(p)) ? 3 : 1
      normals.push(faceFront?[0,0,1]:n)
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
      pup.pose.cloak={rot:[2*sin(phase),0,1.4*sin(phase)]}
      for(const s of [-1,1]){
        const side=s>0?'L':'R'
        pup.pose['arm'+side]={rot:[s*1.8*sin(phase),0,s*1.3*sin(phase)]}
        pup.pose['forearm'+side]={rot:[-2*sin(phase),0,0]}
      }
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
    // Blend along each limb, so a nearby hand cannot influence the pouches.
    // The arm coordinate follows the 34 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      head:[-.06,-.012],cloak:[0,.142]
    }
    function influence(name,[x,y]){
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind==='head'?y-py:
        kind.endsWith('arm') ? .83*(py-y)+.557*(abs(x)-abs(px)):py-y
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
  return {id:'stray_grunt',name:'Stray Crown Grunt',seed:79,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
