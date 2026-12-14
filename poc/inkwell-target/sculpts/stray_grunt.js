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
    const bell=t=>exp(-t*t)
    const round=t=>sign(t)*abs(t)**.39
    const box=(tag,rows,warp=p=>p)=>sweep(tag,tag==='keeper'?8:16,rows,([y,w,d,z=0],a)=>
      warp([w*round(sin(a)),y,z+d*round(cos(a))]))
    joint('body',[0,.68,0])
    loft('skin',13,[[1.087,.078,.08],[1.25,.075,.069]])
    loft('pants',14,[[.579,.047,.042],[.628,.134,.081],[.726,.169,.105]])
    loft('shirt',16,[[.628,.159,.136],[.662,.168,.136],[.79,.137,.117],[.857,.147,.126],
      [1.035,.166,.132],[1.12,.112,.092]],([x,y,z],a,i)=>[x,y+(i===0&&z>0?.027*clamp(1-abs(x)/.046):0),z])
    // Recess the front opening behind the shirt. Turn the hem up at the hips.
    const opening=y=>.063+.148*max(0,.855-y)+.031*abs(y-.966)
    const hem=(x,z)=>.517+.05*(x/.235)**2+.037*clamp(-z*9)
    sweep('coat',32,[[.532,.23,.169],[.55,.237,.175],[.706,.196,.149],[.806,.146,.12],
      [.861,.167,.138],[.895,.162,.134],[1.031,.181,.142],[1.105,.166,.107],[1.13,.109,.089]],
      ([y,w,d],a,i,j)=>{
        const edge=Math.asin(opening(y)/w),u=edge+(2*PI-2*edge)*clamp((j-1)/29)
        const r=1+.022*sin(8*u+7*y),inset=j===0||j===31
        const x=w*sin(u)*r*(inset?.52:1),z=inset?.055:d*cos(u)*r
        return [x,y+(i<2?hem(abs(x),z)-.532+(inset?.043:0):0),z]
      })
    loft('belt',30,[[.779,.159,.13],[.787,.168,.137],[.837,.165,.136],[.845,.156,.129]])
    const strapY=(x,z)=>.706+.054*clamp(1-abs(x)/.178)*clamp(z*10)+.082*clamp(-z*13)*clamp(.65-2.65*x)
    // Follow the front overlap and continue diagonally across the back.
    loft('strap',28,[[0,.178,.134],[.004,.204,.163],[.036,.187,.154],[.04,.164,.125]],
      ([x,y,z])=>{
        const h=strapY(x,z),rise=h-.706
        return [x*(1-1.7*rise),y+h,z*(1-1.3*rise)]
      })
    box('buckle',[[.772,.037,.008,.141],[.78,.049,.014,.141],[.845,.049,.014,.141],[.853,.037,.008,.141]])
    stem('brass',6,[[-.048,.812,.158,.006],[-.009,.812,.159,.006]])
    for(const s of [-1,1]){
      box('keeper',[[.778,.012,.011],[.85,.012,.011]],([x,y,z])=>[s*.104+x,y,z+.105-s*.64*x])
      // The flap folds over the gusset and faces outwards.
      const pouch=([u,v,d])=>[s*(.205-.23*v+.963*d)+.27*u,.728+v+.22*d,.02+.27*d-.963*s*u]
      box('bag',[[-.088,.063,.031],[-.076,.079,.045],[.067,.079,.044],[.085,.064,.033]],pouch)
      box('flap',[[.001,.058,.012,.046],[.018,.078,.019,.045],[.078,.078,.039,.021],
        [.091,.066,.036,.008]],([u,v,d])=>pouch([u,v+1.8*u*u,d]))
      box('tab',[[-.035,.014,.009,.047],[.025,.016,.009,.063]],pouch)
      oval('brass',pouch([0,.018,.072]),[.013,.014,.013],7,3)
    }
    const dip=a=>.01*sin(2*a)-.103*max(0,cos(a))**3
    loft('cowl',32,[[1.114,.139,.138],[1.129,.166,.155],[1.153,.18,.17],
      [1.177,.186,.177],[1.198,.165,.154],[1.207,.136,.128],[1.197,.08,.085]],
      ([x,y,z],a,i)=>[x,y+dip(a)*(1-i*.1)+.01*sin(2*a)*sin(i*.8),z-.011])
    loft('fold',32,[[1.12,.151,.148],[1.131,.176,.168],[1.145,.191,.182],
      [1.157,.193,.18],[1.169,.184,.169],[1.175,.151,.14]],
      ([x,y,z],a)=>[x,y+.86*dip(a)+.017*sin(2*a-.34),z-.012])
    joint('cloak',[0,1.144,-.11])
    loft('hood',28,[[.967,.04,.026,0,-.15],[1.004,.116,.061,0,-.139],
      [1.075,.161,.069,0,-.127],[1.111,.176,.082,0,-.118],[1.145,.148,.073,0,-.113]],
      ([x,y,z],a)=>[x,y+.044*sin(a)**2,z+.004*cos(4*a)])

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.175,1.048,0])
      const arm=(tag,rows,count=14)=>stem(tag,count,rows.map(([x,...rest])=>[s*x,...rest]))
      arm('sleeve',[[.136,1.079,0,.048],[.17,1.058,0,.074],[.205,1.017,0,.076],
        [.221,.989,0,.081],[.226,.984,0,.088],[.242,.964,0,.086],[.244,.959,0,.07]])
      joint('forearm'+side,[s*.303,.876,0],'arm'+side)
      arm('stripes',[[.221,.997,0,.062],[.257,.944,0,.058],[.287,.899,0,.055],
        [.303,.876,0,.057],[.322,.849,.002,.054],[.352,.802,.008,.049],[.37,.774,.013,.05],[.383,.753,.016,.046]])
      arm('skin',[[.371,.774,.013,.035],[.39,.74,.018,.036,.04],[.4,.721,.021,.037,.048],
        [.415,.699,.024,.032,.053],[.426,.68,.026,.026,.05],[.433,.666,.027,.017,.044]],12)
      arm('finger',[[.397,.724,.049,.019],[.39,.704,.065,.022],[.385,.686,.078,.02],
        [.38,.659,.084,.016],[.381,.648,.085,.013],[.382,.643,.085,.006]],9)
      for(let i=0;i<4;i++){
        const z=.063-.025*i,y=.586+.006*(i-1)**2,x=.475-.004*i
        arm('finger',[[.414,.7,z,.02,.014],[.435,.667,z,.02,.014],
          [x-.009,y+.044,z,.017,.013],[x,y+.019,z,.015,.012],
          [x-.001,y+.006,z,.012,.01],[x-.004,y,z,.006,.006]],8)
      }
      joint('leg'+side,[s*.096,.638,0])
      joint('shin'+side,[s*.117,.425,.009],'leg'+side)
      loft('pants',16,[[.298,.068,.074,.123*s],[.322,.085,.085,.123*s],[.352,.095,.098,.121*s],
        [.378,.084,.094,.118*s,.004],[.406,.09,.095,.117*s,.007],[.425,.084,.093,.117*s,.009],
        [.461,.087,.095,.115*s,.008],[.566,.102,.109,.099*s],[.685,.106,.117,.084*s]],
        ([x,y,z],a,i)=>{
          const fold=i>0&&i<6?.013*cos(3*a+i*2+s):0
          const thigh=i>=7?.029*clamp(1-abs(x)/.08)*cos(a):0
          return [x+.65*fold*sin(a),y+fold,z+.64*fold*cos(a)+thigh]
        })
      const shoe=([u,y,v])=>[s*(.124+.212*v)+.977*u,y,.977*v-.212*s*u]
      const boot=(tag,rows)=>sweep(tag,16,rows,([y,w,d,z=0],a,i)=>{
        const slit=tag==='cuff'&&i<2?.026*max(0,cos(a))**12-.006*s*sin(a):0
        return shoe([w*(.62*sin(a)+.38*round(sin(a))),y+slit,z+d*(.6*cos(a)+.4*round(cos(a)))])
      })
      boot('sole',[[0,.073,.139,.055],[.01,.081,.149,.055],[.033,.081,.149,.055],[.04,.077,.144,.055]])
      boot('boot',[[.034,.078,.145,.055],[.063,.079,.141,.054],[.087,.073,.132,.049],
        [.113,.065,.104,.029],[.149,.061,.081,.008],[.195,.062,.072],[.245,.068,.074],[.294,.071,.077]])
      boot('cuff',[[.224,.083,.086],[.233,.096,.102],[.29,.087,.092],[.308,.094,.097],[.316,.077,.081]])
      for(let j=0;j<3;j++){
        const h=.131+.034*j,d=[.115,.088,.079][j]
        for(const k of [-1,1])stem('lace',5,[-1,-.5,0,.5,1].map(t=>
          [...shoe([.037*t*k,h+.017*t,d-.011*t*t-[.021,.011,0][j]*t+.004*k]),.0055]))
      }
    }
    joint('head',[0,1.194,0])
    const portrait=new Set()
    // Concentrate the face rings at the nose, keeping its bridge continuous with the cheeks.
    sweep('face',54,[[1.187,.029,.047,0,.083],[1.195,.064,.085,0,.067],
      [1.208,.097,.115,0,.056],[1.224,.126,.139,0,.044],[1.242,.149,.156,0,.036],
      [1.258,.163,.167,0,.032],[1.272,.172,.173,0,.029],[1.28,.176,.176,0,.028],
      [1.287,.179,.178,0,.027],[1.295,.182,.18,0,.026],[1.305,.185,.182,0,.025],
      [1.318,.187,.184,0,.023],[1.333,.188,.185,0,.021],[1.35,.189,.186,0,.019],
      [1.368,.19,.187,0,.018],[1.385,.191,.188,0,.017],[1.405,.192,.189,0,.016],
      [1.43,.194,.19,0,.015],[1.475,.194,.19,0,.012],[1.536,.173,.175],[1.588,.129,.137]],
      ([y,w,d,,offset=0],a)=>{
        const u=a-.48*sin(a)-.095*sin(2*a)
        const x=w*sin(u),z=offset+d*cos(u)
        const cheek=.016*bell((abs(x)-.11)/.056)*bell((y-1.302)/.038)
        const eye=.014*bell((abs(x)-.085)/.049)*bell((y-1.361)/.035)
        const nose=.018*exp(-(hypot(x/.027,(y-1.294)/.018)**2.9))+.007*bell(x/.019)*bell((y-1.313)/.034)
        const lip=.008*bell(x/.064)*bell((y-1.258)/.017)
        const p=[x,y,z+clamp(z*9)*(cheek+eye+nose+lip)]
        if(z>.071)portrait.add(p)
        return p
      })
    oval('hair',[0,1.392,-.053],[.194,.196,.158],24,8)
    for(const s of [-1,1]){
      oval('ear',[s*.184,1.337,.018],[.039,.054,.042],14,7,
        ([x,y,z])=>[x+s*(.18*(y-1.337)-.015*bell((y-1.338)/.029)*bell((z-.023)/.026)),y,z])
      const h=1.412+s*.0025
      stem('brow',8,[[s*.036,h,.204,.005],[s*.042,h+.003,.203,.01,.008],
        [s*.064,h+.011,.198,.011,.009],[s*.09,h+.018,.185,.01,.009],
        [s*.112,h+.019,.172,.008],[s*.13,h+.015,.155,.006],[s*.149,h+.006,.134,.002]])
      stem('hair',10,[[s*.159,1.476,.083,.045],[s*.171,1.406,.085,.035],
        [s*.175,1.343,.078,.029],[s*.174,1.284,.073,.023],[s*.166,1.234,.066,.014],[s*.148,1.186,.058,.002]])
      stem('hair',9,[[s*.154,1.437,.104,.031],[s*.159,1.389,.108,.027],
        [s*.153,1.349,.109,.019],[s*.134,1.298,.119,.002]])
      for(let i=0;i<5;i++){
        const a=1.8+i*.296,lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.025,w]
        stem('hair',8,[lock(a,1.421,.146,.049),lock(a,1.344,.151,.051),
          lock(a+.035,1.286,.154,.048),lock(a+.055,1.246,.153,.035),
          lock(a-.156,1.2+.021*cos(i*3.6+s*.3),i===0?.214:.164,.002)])
      }
    }
    // A long swept fringe frames three shorter points.
    for(const [root,tip,y,w] of [[-.079,-.248,1.398,.058],[-.063,-.174,1.421,.041],
      [-.03,-.065,1.446,.033],[.048,-.035,1.411,.055],[.096,.02,1.43,.038],[.129,.209,1.398,.048]]){
      sweep('hair',10,[1,.86,.66,.45,.22,0],(t,a)=>{
        const r=w*(1.035-t*t),x=root+(tip-root)*t**1.58+r*sin(a)
        const z=.222-2.24*x*x-.84*max(0,abs(x)-.15)
        return [x,1.566+(y-1.566)*t,z+.67*r*cos(a)-.065*(1-t)**3]
      })
    }
    // Roll the brim up above the fringe, then lean the knitted tip backwards.
    const brim=a=>1.376+.115*cos(a)+.026*max(0,cos(a))**3
    loft('wool',56,[[1.413,.218,.217,0,-.013],[1.451,.228,.229,0,-.013],
      [1.51,.222,.219,0,-.016],[1.554,.208,.2,0,-.019],[1.601,.192,.181,0,-.031],
      [1.648,.159,.156,.003,-.049],[1.681,.109,.139,.006,-.078],[1.704,.08,.129,.007,-.103],
      [1.724,.059,.098,.008,-.121],[1.736,.036,.063,.008,-.134],[1.74,.014,.026,.008,-.14]],
      ([x,y,z],a,i)=>{
        const r=(.004*sin(9*a+11*y)+.002*sin(14*a-12*y))*clamp((1.74-y)*20)
        return [x+r*sin(a),y+(brim(a)-1.376)*[1,1,.79,.47,.23,.11,.035,0,0,0,0][i],z+r*cos(a)]
      })
    loft('brim',60,[[0,.214,.218],[.008,.232,.241],[.026,.239,.248],
      [.068,.239,.244],[.09,.232,.235],[.098,.217,.22]],
      ([x,y,z],a)=>[x,brim(a)+y,z-.013])
    const pin=new Set()
    // Sweep from left to right so the front triangles follow both notches.
    const crown=[[-1,.48],[-.44,.13],[0,.82],[.45,.13],[1,.46]]
    const bevel=[[-.52,-.026],[.92,-.026],[1,-.008],[1,.006],[.92,.014],[-.49,.014],[-.58,.006],[-.58,-.008]]
    sweep('crown',8,crown,([column,peak],a,i,j)=>{
      const [h,d]=bevel[j],v=h<0?h:h*peak
      const u=column*(.94+.12*v),angle=.619+.35*u+.11*v,r=.243+d
      const p=[r*sin(angle),1.569+.068*v-.034*u,r*cos(angle)-.013]
      pin.add(p)
      return p
    })
    const ink=[38,22,21],brass=[[153,111,62],[.012,.005,.002],1,.58,.34,.18]
    function paint(tag,[X,y,z],n,w,b,g) {
      const x=abs(X),up=n[1],a=atan2(X,z+.013)
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([185,119,86],[205,146,111],(y-1.185)*8)
          c=mix(c,[224,113,87],.49*bell((x-.115)/.052)*bell((y-1.304)/.032))
          if(z<0)ao-=.32*clamp(-z*12)
          if(z>.077){
            const dx=x-.087,dy=y-1.359,u=dx/.048,v=(dy-.128*dx)/.032
            const r=hypot(u*(1+.08*v),v<0?v*1.23:v)
            c=mix(c,[141,69,51],(1.36-r)*(1.14+.5*clamp(v)))
            if(r<1){
              const p=(dx+.007)/.0305,q=(dy-.002)/.0305,iris=hypot(p,q)
              c=mix([244,236,222],[135,94,78],(v-.2)*1.29)
              if(iris<1){
                c=mix([50,27,23],[165,90,38],.22-.61*q+.05*sin(21*atan2(p,q)))
                c=mix(c,[37,20,19],(iris-.79)*5.6)
                c=mix(c,[22,14,16],(.72-hypot(p,q-.04))*16)
                if(hypot(sign(X)*(dx+.007)+.011,dy-.013)<.0068||
                  hypot(sign(X)*(dx+.007)-.012,dy+.01)<.0036)
                  return [[255,251,244],[.31,.29,.26],1,0,.19,0]
              }
              return [c,undefined,1,0,.28,0]
            }
            if(v>-.39&&r<1.09+.19*v||u>.66&&u<1.29&&abs(v-.59)<.49*(1.29-u))c=ink
            const lip=y-1.253-3.12*x*x-.045*X
            c=mix(c,[163,69,53],.43*bell(lip/.013)*bell(x/.063))
            if(x<.069&&abs(lip)<.0043-.034*x)c=[106,50,36]
            c=mix(c,[109,44,33],bell((x-.065)/.008)*bell(lip/.007))
            c=mix(c,[249,193,146],.52*bell((lip+.011)/.005)*bell(x/.04))
            c=mix(c,[197,89,66],.55*bell(x/.028)*bell((y-1.287)/.013))
            c=mix(c,[121,54,39],.64*bell((x-.016)/.006)*bell((y-1.281)/.0035))
            ao+=.1*bell(x/.025)*bell((y-1.279)/.008)
          }
          ao+=.11*bell((y-1.213)/.038)
          ao-=.37*clamp((y-1.412)*11)+.21*clamp((x-.131)*17)
          return [c,undefined,ao,0,.68,.12]
        }
        case 'ear':{
          const r=hypot((x-.68*z-.169)/.03,(y-1.341)/.039)
          return [mix([223,140,99],[146,57,36],(1-r)*1.85),undefined,.92,0,.62,.14]
        }
        case 'skin':case 'finger':
          c=mix([171,94,68],[221,150,108],.72+.18*up-.21*clamp((.68-y)*11))
          ao=y>1?.62:1-.31*clamp(1-abs(.83*(.753-y)+.557*(x-.383))*29)
          return [c,undefined,ao,0,.66,.12]
        case 'brow':return [mix([47,25,22],[82,47,34],.22+.41*up+.09*sin(285*x)),undefined,1,0,.64,.23]
        case 'hair':{
          const strand=sin(64*atan2(X,z+.032)+(X<.084?-239:191)*max(0,y-1.396)+1.2*w)
          const glint=bell((y-1.46+.014*strand-.29*X)/.033)
          c=mix([26,20,23],[95,68,56],.29+.098*strand+.335*glint+.16*up+.18*b)
          ao=1-.31*clamp((y-brim(a)+.048)*24)
          return [c,undefined,ao,0,.58,.25]
        }
        case 'brim':case 'wool':{
          const roll=tag==='brim',h=y-brim(a)
          const angle=roll?a:atan2(X,z+.013+.13*clamp((y-1.615)*8))
          const rib=cos((roll?62:68)*angle+3*y+.26*sin(274*y)+.6*w)
          const thread=cos(440*y+2*abs(rib))
          c=mix([41,31,42],[110,88,96],.39+.23*up+.18*rib+.045*thread+.12*b+(roll?.09:0))
          ao=roll?.77+.23*clamp(h*42):1-.53*bell((h-.09)/.032)
          if(roll)ao-=.29*bell((X-.143)/.072)*bell((y-1.566+.52*(X-.143))/.043)
          return [c,undefined,ao,0,.92,.57]
        }
        case 'crown':{
          const r=hypot(X,z+.013)
          if(r<.249)return [[86,43,21],undefined,1,.33,.44,.16]
          // Measure the inset border in the tilted plane of the pin.
          const u=abs((.068*(a-.619)-.11*(y-1.569))/.02754)
          const v=(.034*(a-.619)+.35*(y-1.569))/.02754
          const edge=min(.55+v,.94+.12*v-u,max(.45-.84*u-.55*v,.51*u-.86*v-.12))
          if(edge<.075)return [[211,163,88],[.015,.008,.002],1,.48,.31,.12]
          if(edge<.147)return [[121,70,30],undefined,1,.57,.34,.13]
          return [mix([129,83,41],[198,150,78],.52+7*(y-1.572)+1.8*(X-.14)),brass[1],1,.55,.33,.14]
        }
        case 'hood':case 'cowl':case 'fold':case 'cuff':{
          const h=y-.86*dip(a)-.017*sin(2*a-.34)
          c=mix([24,45,51],[83,121,124],.45+.42*up+.18*b+.13*w)
          if(tag==='hood'){
            const seam=y-.991-.52*x
            ao-=.32*bell((seam-.056)/.017)+.24*bell(X/.007)+.22*bell((seam-.101)/.011)
            if(abs(seam-.02)<.005)c=[54,93,98]
          }
          if(tag==='cowl'){
            const crease=y-1.187-.49*dip(a)+.018*sin(2*a)
            ao-=.34*bell((h-1.176)/.016)+.36*bell(crease/.011)
          }
          if(tag==='fold')ao-=.34*bell((h-1.165)/.01)+.19*bell((h-1.14-.008*sin(4*a))/.007)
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
          c=mix([56,37,53],[123,89,103],.46+.34*up+.12*w+.23*b+.077*sin(80*x+6*y))
          if(tag!=='keeper'){
            if(edge<.007||abs(edge-.031)<.004)c=mix(c,[47,29,41],.64)
            else if(edge<.029)c=mix(c,[165,119,125],.23)
            ao-=.34*bell((y-.797)/.061)+.32*clamp((y-1.027)*11)
            if(tag==='coat'){
              ao-=.27*bell((y-strapY(X,z))/.037)
              if(z<0&&n[2]>0)ao*=.35
            }
          }
          break
        }
        case 'stripes':{
          const t=.83*(.961-y)+.557*(x-.244)
          c=cos(103*t+.12*w)>.06?[91,82,81]:[49,43,46]
          ao-=.39*clamp(1-t*18)
          if(t>.225)c=[42,33,39]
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
          const h=tag==='strap'?y-strapY(X,z):y-.779
          c=mix([68,38,28],[126,78,47],.48+.2*up+.39*w+.14*b)
          if(h<.008||h>(tag==='strap'?.032:.058))c=[66,35,27]
          if(z>0&&hypot(x-.073,y-.812)<.007)c=ink
          break
        }
        case 'flap':case 'bag':case 'tab':{
          const u=.27*(x-.205+.23*(y-.728))-.963*(z-.02)
          const depth=.963*(x-.205+.23*(y-.728))+.27*(z-.02)
          const v=y-.728-.21*(x-.205)-.06*(z-.02)
          const edge=min(.078-abs(u),tag==='flap'?v-1.8*u*u:v+.088)
          c=mix([75,43,30],[121,75,47],.49+.25*up+.41*w+.19*b)
          if(edge<.007||tag==='tab')c=[79,43,29]
          else if(edge<.013)c=[149,94,56]
          if(tag==='bag'){
            ao-=.3*clamp((v+.039)*27)
            if(abs(u)>.06){
              const rim=min(.04-abs(depth),.08-abs(v))
              c=mix([75,39,26],[128,77,49],.63+.3*w+.18*up)
              if(rim<.007)c=[70,36,25]
              else if(rim<.014)c=[146,91,58]
            }
          }
          break
        }
        case 'sole':c=y>.025?[88,51,33]:[41,27,25];break
        case 'lace':c=[107,72,48];break
        case 'boot':{
          const u=abs(.977*(x-.124)-.212*z),v=.977*z+.212*(x-.124)
          c=mix([66,38,29],[118,74,51],.51+.28*up+.26*w+.21*b+.12*cos(77*y+3*w))
          ao-=.39*clamp((y-.197)*22)
          if(abs(v-.141+6*u*u)<.006||v>0&&abs(u-.038)<.005&&y>.108)c=[74,37,23]
          if(v>.126)c=mix(c,[154,91,56],.22)
          if(abs(v+.054+.35*(y-.092))<.005)c=[76,42,29]
          break
        }
      }
      const leather=['belt','strap','bag','tab','flap','sole','boot','buckle'].includes(tag)
      return [c,undefined,ao,0,leather?.49:.86,leather?.38:.43]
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
    mesh.uvs=unwrap(atlasPoints,charts,normals,{size:2048,margin:.004}).uvs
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
