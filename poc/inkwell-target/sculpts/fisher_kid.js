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
    joint('body',[0,.62,0])
    const round=t=>Math.sign(t)*abs(t)**.48
    loft('shirt',22,[[.635,.168,.127],[.739,.179,.139],[.844,.174,.133],
      [.953,.188,.13],[1.018,.171,.111],[1.035,.073,.064]],
      ([x,y,z],a)=>[x,y-.044*max(0,cos(a))**4*clamp((y-.955)*14),z+.005*sin(9*a+12*y)*clamp((.92-y)*9)])
    loft('skin',14,[[.986,.075,.074],[1.08,.068,.068],[1.128,.084,.085]])
    loft('collar',22,[[1.009,.108,.101],[1.018,.112,.105],[1.046,.085,.084],[1.042,.064,.059]],
      ([x,y,z],a)=>[x,y-.032*max(0,cos(a))**3,z+.024*max(0,cos(a))**3*clamp((1.05-y)*29)])
    // Wrap the bib around the shirt, dipping under the arms.
    loft('bib',32,[[.591,.179,.138],[.652,.19,.157],[.704,.19,.155],[.788,.191,.154],
      [.895,.197,.148],[.905,.19,.142]],([x,y,z],a)=>{
        const dip=clamp((y-.704)*5)*clamp((abs(sin(a))-.642)*3.9)
        return [x-.009*sin(a)*dip,y-.19*dip+.012*sin(a)**2,z*(1+.085*sin(a)**2)]
      })
    loft('waist',24,[[.608,.184,.15],[.614,.193,.16],[.664,.193,.161],[.67,.188,.157]])
    loft('pocket',16,[[.707,.015,.006],[.727,.078,.013],[.746,.087,.013],
      [.84,.09,.015],[.85,.089,.012]],([x,y,z])=>[x,y+.006*(x/.09)**2,.158+z-1.94*x*x])
    for(const s of [-1,1]){
      oval('brass',[s*.076,.839,.162],[.008,.008,.006],8,4)
      // Fold the straps over the shoulders and taper into the back panel.
      sweep('strap',12,[[.111,.878,.129],[.108,.914,.127],[.111,.968,.114],
        [.117,1.014,.093],[.12,1.034,.049],[.12,1.034,-.048],
        [.11,1.015,-.099],[.097,.974,-.129],[.079,.913,-.147],[.076,.876,-.145]],
        ([x,y,z],a,i)=>{
          const u=.029*round(cos(a)),v=-.014*round(sin(a)),b=PI*clamp((i-2)/5)
          return [s*x+u,y-(v+.16*s*u)*sin(b),z+(v-.44*s*u)*cos(b)]
        })
      const buckle=(u,v)=>[s*(.11+u+.09*v),.955+v,.132-.5*u-.28*v,.0055]
      for(const d of [-1,1]){
        stem('brass',6,[buckle(-.036,d*.019),buckle(.036,d*.019)])
        stem('brass',6,[buckle(d*.032,-.019),buckle(d*.032,.019)])
      }
      stem('brass',6,[buckle(-.031,0),buckle(.031,0)])
      oval('brass',[s*.108,.89,.143],[.019,.02,.012],12,5)
      stem('loop',8,[[s*.149,.679,.092,.016],[s*.154,.666,.101,.018],
        [s*.154,.613,.102,.018],[s*.147,.602,.089,.015]])
    }
    joint('cloak',[.16,.637,.103])
    const bag=([x,y,z])=>[.199+.68*x+.73*z,y+.11*x,.102-.73*x+.68*z]
    const canvas=(tag,rows)=>sweep(tag,16,rows,([y,w,d],a)=>bag([w*round(sin(a)),y,d*round(cos(a))]))
    stem('leather',8,[[.15,.656,.097,.019],[.17,.634,.123,.021],[.197,.58,.122,.021]])
    canvas('bag',[[.445,.05,.028],[.457,.07,.042],[.56,.076,.043],[.596,.063,.031]])
    canvas('flap',[[.518,.057,.052],[.537,.078,.054],[.59,.075,.046],[.606,.064,.033]])
    oval('brass',bag([0,.542,.055]),[.013,.013,.012],10,4)
    stem('cord',6,[[.156,.61,.169,.005],[.162,.57,.199,.005],[.149,.486,.197,.005]])
    stem('float',10,[[.15,.515,.196,.006],[.15,.5,.196,.018],[.146,.47,.195,.015],
      [.143,.454,.193,.006],[.14,.433,.191,.004]])

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.18,.963,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.123,.988,0,.046],[.158,.966,0,.078],[.193,.929,0,.081],
        [.223,.877,0,.076],[.243,.844,0,.08],[.251,.83,0,.078],[.254,.825,0,.058]],16)
      joint('forearm'+side,[s*.288,.778,0],'arm'+side)
      arm('skin',[[.231,.865,0,.053],[.286,.778,0,.05],[.315,.727,.005,.048],
        [.361,.64,.02,.034],[.376,.613,.03,.039,.043],[.392,.588,.037,.038,.05],
        [.403,.558,.038,.032,.05],[.41,.542,.038,.024,.043]],12)
      arm('skin',[[.385,.609,.044,.018],[.371,.585,.063,.022],[.364,.562,.077,.018],
        [.361,.54,.086,.015],[.363,.532,.086,.011],[.366,.529,.085,.006]],8)
      for(let j=0;j<4;j++){
        const z=.005+.022*j,y=.478+.005*(j-2)**2,x=.44-.004*j
        arm('skin',[[.394,.578,z,.016,.009],[.407,.555,z,.02,.013],
          [.421,.523,z,.017,.013],[x-.003,y+.023,z,.015,.012],
          [x,y+.008,z,.012,.011],[x-.003,y,z,.006,.006]],8)
      }
      joint('leg'+side,[s*.09,.581,0])
      joint('shin'+side,[s*.114,.346,.008],'leg'+side)
      loft('pants',16,[[.214,.079,.082,.121*s],[.263,.096,.096,.12*s],
        [.285,.084,.086,.119*s],[.306,.094,.096,.117*s],[.341,.098,.103,.115*s,.009],[.382,.095,.101,.113*s,.008],
        [.445,.092,.107,.108*s],[.503,.098,.115,.102*s],[.567,.103,.132,.095*s],
        [.62,.1,.136,.09*s],[.643,.09,.126,.086*s]],
        ([x,y,z],a)=>{
          const inside=-s*sin(a),t=clamp((y-.503)*16),center=clamp((inside-.68)*4.5)
          const fold=clamp(1-abs(y-.295)*10)
          return [x-s*center*t*.007,y+.011*sin(2*a+62*y)*fold,
            z*(1+t*(.064*inside+.139*inside**2+1.43*center))]
        })
      loft('cuff',16,[[.165,.081,.084,.121*s],[.174,.096,.098,.121*s],
        [.239,.098,.099,.12*s],[.25,.086,.09,.12*s]],
        ([x,y,z],a)=>[x,y+.008*s*sin(a)-.005*cos(a),z])
      const shoe=([u,y,v])=>[s*(.124+.32*v)+.947*u,y,.947*v-s*.32*u]
      function boot(tag,rows){
        sweep(tag,20,rows,([y,w,d,z=0],a)=>{
          const u=w*(.64*round(sin(a))+.36*sin(a)),v=z+d*(.68*round(cos(a))+.32*cos(a))
          return shoe([u,y+.012*clamp((v-.143)*20)**2,v])
        })
      }
      boot('sole',[[0,.077,.133,.048],[.008,.086,.143,.048],[.035,.086,.143,.048],[.043,.083,.14,.048]])
      boot('boot',[[.037,.082,.14,.048],[.068,.082,.141,.048],[.089,.079,.135,.043],
        [.104,.076,.119,.033],[.122,.071,.09,.014],[.145,.072,.079],[.156,.066,.071]])
      loft('sock',12,[[.134,.061,.063,s*.124],[.206,.064,.067,s*.121]])
      for(let j=0;j<3;j++)stem('lace',6,[-1,0,1].map(t=>
        [...shoe([.046*t,.137-.01*j-.013*t*t,.093+.023*j-.006*t*t]),.006]))
    }
    joint('head',[0,1.072,0])
    const portrait=new Set(),eyes=new Set()
    const pad=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2))
    const front=x=>.017+.19*Math.sqrt(max(0,1-(x/.195)**2))
    loft('face',46,[[1.085,.036,.061,0,.079],[1.092,.069,.09,0,.072],[1.110,.098,.119,0,.058],
      [1.140,.135,.146,0,.045],[1.164,.157,.16,0,.038],[1.191,.174,.172,0,.03],
      [1.218,.185,.182,0,.024],[1.242,.19,.186,0,.02],[1.260,.192,.188,0,.018],
      [1.279,.194,.189,0,.017],[1.300,.195,.19,0,.017],[1.321,.195,.19,0,.017],
      [1.343,.196,.191,0,.016],[1.370,.197,.19,0,.015],[1.422,.187,.181,0,.012],[1.486,.131,.15]],
      ([x,y,z])=>{
        const dx=abs(x)-.084
        const relief=.011*pad(dx-.024,y-1.215,.056,.036)-.017*pad(dx,y-1.277,.042,.034)
          +.007*pad(dx,y-1.344,.056,.022)+.009*pad(x,y-1.247,.021,.042)
          +.006*pad(x,y-1.164,.064,.019)-.005*pad(dx+.012,y-1.180,.018,.014)
        const p=[x,y,z+clamp(z*9)*relief]
        if(z>.076)portrait.add(p)
        return p
      })
    loft('nose',16,[[1.195,.012,.011,0,.205],[1.200,.028,.021,0,.209],[1.210,.031,.024,0,.211],
      [1.222,.029,.025,0,.212],[1.234,.025,.022,0,.21],[1.250,.014,.012,0,.205],[1.269,.01,.009,0,.2]])
    oval('hair',[0,1.304,-.056],[.207,.201,.18],22,6,
      ([x,y,z])=>{
        const nape=clamp((1.254-y)*10)*clamp(-z*12)
        return [x*(1+.15*nape),y,z+.052*nape]
      })
    for(const s of [-1,1]){
      const lid=a=>[-.048*sin(a),(cos(a)>0?.04:.031)*cos(a)-s*.002*sin(a)]
      sweep('eye',24,[[.82,-.03],[1.04,-.01],[1,.001],[.83,.005],[.55,.009],[.26,.011]],
        ([r,d],a)=>{
          const [u,v]=lid(a),x=s*.084+r*u
          const p=[x,1.277+r*v,front(x)+d]
          eyes.add(p)
          return p
        })
      stem('lash',6,Array.from({length:15},(_,i)=>{
        const a=-s*(i-7)*.251,[u,v]=lid(a),x=s*.084+u
        return [x,1.277+v,front(x)+.001,.001+.0053*max(0,cos(a+.22*s))**.55]
      }))
      stem('brow',8,[[.038,1.341,.003],[.044,1.346,.009],[.063,1.352,.011],
        [.091,1.353,.01],[.117,1.347,.009],[.14,1.334,.002]].map(([x,y,r])=>[s*x,y,front(x)+.006,r,.75*r]))
      oval('ear',[s*.188,1.240,.036],[.043,.058,.049],14,6,([x,y,z])=>{
        const bowl=pad(y-1.245,z-.03,.027,.024)
        return [x+s*(.26*(y-1.245)-.032*bowl),y,z-.013*pad(x-s*.204,y-1.245,.019,.032)]
      })
      for(let i=0;i<5;i++){
        const a=1.72+i*.315,tip=i?1.107+.026*cos(7*a)+.012*s*sin(i):1.144
        const lock=(angle,y,r,w)=>[s*r*sin(angle)*(1-.11*clamp((1.295-y)*8)),y,r*cos(angle)-.045,w]
        stem('hair',8,[lock(a,1.357,.149,.054),lock(a+.05,1.280,.177,.059),
          lock(a+.02,1.225,.167,.053),lock(a-.048,tip+.043,.164,.04),
          lock(a-.118,tip+.012,.186,.02),lock(a-.21,tip+.009,.207,.002)])
      }
      stem('hair',8,[[s*.157,1.379,.014,.052],[s*.18,1.322,.017,.049],
        [s*.195,1.290,.006,.033],[s*.221,1.270,.001,.016],[s*.249,1.278,-.014,.003]])
      stem('hair',9,[[s*.144,1.39,.068,.043],[s*.164,1.335,.079,.055],
        [s*.173,1.299,.089,.036],[s*.173,1.263,.093,.019],[s*.169,1.227,.104,.003]])
      stem('hair',9,[[s*.117,1.397,.111,.037],[s*.145,1.362,.112,.047],
        [s*.18,1.327,.114,.039],[s*.206,1.307,.091,.025],[s*.232,1.305,.081,.014],[s*.251,1.320,.064,.003]])
    }
    // Taper the bangs to uneven points between and beside the brows.
    const fringe=rows=>loft('fringe',10,rows.reverse().map(([x,y,r,d])=>
      [y,r,d,x,.218-2.8*x*x-.057*clamp((y-1.363)*15)]))
    fringe([[-.031,1.453,.044,.021],[-.003,1.409,.052,.032],[.025,1.367,.033,.028],
      [.023,1.337,.018,.018],[-.003,1.305,.002,.003]])
    fringe([[-.027,1.449,.047,.022],[-.061,1.405,.049,.032],[-.103,1.375,.036,.029],
      [-.139,1.346,.018,.017],[-.138,1.318,.003,.004]])
    fringe([[-.094,1.43,.038,.025],[-.124,1.391,.042,.027],[-.159,1.359,.029,.024],
      [-.186,1.347,.015,.014],[-.211,1.35,.002,.003]])
    fringe([[.038,1.444,.047,.024],[.073,1.408,.05,.031],[.107,1.385,.034,.029],
      [.129,1.355,.016,.02],[.132,1.328,.002,.004]])
    fringe([[.115,1.425,.04,.024],[.145,1.395,.04,.025],[.176,1.373,.027,.022],
      [.199,1.365,.016,.012],[.218,1.361,.002,.003]])

    const tilt=(x,z,a)=>.23*z+.103*x+.011*sin(3*a+.4)+.004*sin(5*a)
    const hat=([x,y,z],a)=>{
      const t=clamp((y-1.425)*5),fold=.006*sin(7*a+14*y)+.003*cos(4*a)
      return [x+fold*sin(a)+.017*t,y+tilt(x,z,a)*(1-.78*t),z+fold*cos(a)-.02-.017*t]
    }
    loft('hat',48,[[1.375,.206,.231],[1.366,.255,.273],[1.338,.301,.319],
      [1.306,.336,.353],[1.308,.344,.361],[1.321,.343,.36],[1.359,.301,.318],
      [1.386,.26,.279],[1.395,.225,.247],[1.511,.222,.233],[1.564,.205,.22],
      [1.598,.19,.201],[1.618,.164,.178],[1.626,.092,.096],[1.624,.026,.028]],hat)
    loft('band',40,[[1.391,.228,.25],[1.395,.238,.261],[1.405,.238,.261],
      [1.456,.232,.252],[1.464,.225,.246]],hat)
    for(const s of [-1,1]){
      oval('grommet',[s*.217+.007,1.509+s*.01,-.013],[.01,.016,.016],12,5)
    }
    const bob=[-.166,1.478,.194]
    oval('bobber',bob,[.042,.042,.042],20,10)
    const pin=(t,r)=>[bob[0]+.37*t,bob[1]+t,bob[2]-.14*t,r]
    stem('pin',8,[pin(-.089,.003),pin(-.068,.0045),pin(.07,.0045),pin(.074,.002)])
    stem('red',10,[pin(.038,.011),pin(.052,.009)])
    stem('pin',6,[pin(-.089,.003),[-.207,1.389,.203,.003],[-.21,1.367,.196,.002]])

    const brass=[[176,122,59],[.037,.017,.004],1,.58,.34,.12]
    const ink=[52,24,18],seam=[46,72,94],cream=[250,233,197]
    const freckles=[[.027,1.233],[.045,1.218],[.058,1.23],[.073,1.212],[.089,1.224],
      [.107,1.205],[.117,1.222],[.13,1.213],[.137,1.232],[.148,1.226]]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.02),up=n[1]
      const dash=t=>sin(t*335)>.04
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([234,158,119],[247,186,144],(y-1.086)*7)
          c=mix(c,[240,113,90],.58*pad(x-.115,y-1.212,.061,.04))
          if(z>.093){
            const r=hypot((x-.084)/.05,(y-1.277)/.041)
            c=mix(c,[192,106,70],.54*clamp((1.4-r)*2))
            c=mix(c,[255,213,165],.55*pad(x,y-1.245,.015,.027))
            if(y>1.19&&y<1.25)freckles.forEach(([u,v],i)=>{
              const d=hypot(x-u-.004*sin(i*5+X*15),y-v-.004*cos(3*i+X*21))
              c=mix(c,[157,80,49],(.0034+.0006*sin(i)-d)*333)
            })
            const arc=1-(x/.075)**2,lip=y-1.181-1.02*x*x
            c=mix(c,[199,98,76],.64*pad(x,lip+.051*arc,.068,.007))
            if(arc>0&&lip<.003&&lip>-.05*arc-.003){
              c=[78,30,26]
              if(lip<-.027-3*x*x&&lip>-.05*arc+.002)c=[246,131,111]
              if(lip<-.002&&lip>-.019*arc&&(x>.003+.08*(-lip)||lip>-.004)&&x<.065)c=[255,247,223]
            }
            c=mix(c,ink,pad(x-.074,lip,.006,.006))
            ao-=.18*pad(x,y-1.199,.031,.014)
          }
          ao-=.26*clamp((y-1.333)*12)+.12*clamp((x-.14)*18)
          return [c,undefined,ao,0,.69,.12]
        }
        case 'eye':{
          const u=(X-Math.sign(X)*.08)/.033,v=(y-1.277)/.035,r=hypot(u,v)
          c=mix([255,248,229],[193,145,115],(v-.24)*.86)
          if(r<1){
            c=mix([76,38,19],[252,190,67],.34-.77*v+.064*sin(23*atan2(u,v)))
            c=mix(c,ink,(r-.82)*5.6)
            c=mix(c,[30,16,13],(.59-hypot(u,(v-.063)*.94))*18)
            if(hypot(u+.31,v-.39)<.176||hypot(u-.41,v+.32)<.099)
              return [[255,255,250],[.58,.56,.52],1,0,.18,0]
          }
          return [c,undefined,1,0,.23,0]
        }
        case 'lash':return [ink,undefined,1,0,.63,.06]
        case 'brow':return [[129,78,37],undefined,1,0,.67,.15]
        case 'ear':return [mix([247,169,126],[176,76,51],.57*pad(x-.204,y-1.245,.019,.032)
          +.61*pad(z-.034,y-1.245,.023,.029)),undefined,1,0,.67,.12]
        case 'nose':{
          c=mix([247,185,144],[230,133,91],.74*pad(x,y-1.211,.04,.015))
          c=mix(c,[155,69,44],pad(x-.016,y-1.204,.006,.004))
          return [c,undefined,1,0,.61,.12]
        }
        case 'skin':return [[244,170,126],undefined,y>.99 ? .79 : 1-.25*clamp(1-abs(y-.827+.58*(x-.25))*27),0,.66,.12]
        case 'fringe':case 'hair':{
          const strand=sin(52*a-28*y+3*w+5*sin(a*3+11*y))
          const glint=exp(-((y-1.353-.024*cos(a*5)-.008*strand)**2/.001))
          c=mix([143,78,28],[255,220,126],.54+.22*up+.115*strand+.21*glint+.12*b)
          return [c,undefined,1-.23*clamp((y-1.33-.24*z)*14),0,.6,.19]
        }
        case 'hat':case 'band':{
          const h=y-tilt(X,z+.02,a),r=hypot(X,(z+.02)*.95)
          c=mix([48,70,95],[141,174,188],.48+.18*up+.13*w+.11*b+.06*sin(11*a+34*y))
          if(tag==='band'){
            const edge=abs(h-1.427)
            if(edge>.026)c=seam
            else if(edge>.02&&sin(72*a)>0)c=[140,157,162]
          }else if(r>.24){
            const line=cos((r-.33)*225)
            if(line>.72)c=mix(c,seam,.52)
            ao=.83+.17*up
          }else{
            if(abs(sin(3*a+.5))<.055)c=mix(c,seam,.45)
            ao=1-.18*clamp((1.505-h)*22)
          }
          break
        }
        case 'grommet':return [hypot(y-1.509-.01*Math.sign(X),z+.013)<.009?[20,31,41]:[61,78,92],undefined,1,.53,.38,.12]
        case 'bobber':case 'red':return [y>bob[1]?[252,39,25]:[255,251,233],undefined,1,0,.18,0]
        case 'pin':return [[128,116,102],undefined,1,.79,.29,.08]
        case 'shirt':case 'sleeve':{
          const shirt=tag==='shirt'
          const h=shirt?y+.25*x*x+.003*sin(43*y+19*X):.866*(y-.83)-.5*(x-.251)+.83
          const stripe=sin(2*PI*(h-.847)/.067+.12*w)
          c=mix([235,224,204],[108,148,165],(stripe-.1)*6)
          ao=shirt?1-.2*clamp((.94-y)*22)-.19*pad(x-.109,y-.974,.036,.092):1-.2*clamp((.198-x)*16)
          break
        }
        case 'collar':c=mix([65,101,131],[117,152,173],.5+.21*sin(a*50));break
        case 'bib':case 'pocket':case 'strap':case 'waist':case 'loop':case 'pants':case 'cuff':{
          const worn=[146,178,194]
          c=mix([46,73,105],[113,151,179],.52+.21*up+.24*w+.17*b+.09*sin(71*y+16*x+2*w))
          let d
          if(tag==='pants'){
            c=mix(c,worn,.28*pad(x-.115,y-.35,.08,.061))
            ao=1-.21*clamp((y-.56)*15)-.29*clamp((.284-y)*30)-.24*clamp((.06-x)*17)
            d=abs(z)
            if(z<0&&abs(x-.098)<.06&&y>.467+.46*abs(x-.098)&&y<.586){
              d=min(.06-abs(x-.098),y-.467-.46*abs(x-.098),.586-y)
              c=mix(c,worn,.21)
            }
            if(z>0&&y>.49)d=min(d,abs(x-.096+.72*(y-.61)))
          }else if(tag==='cuff'){
            c=mix(c,worn,.77)
            d=min(abs(y-.18-.08*(x-.121)+.05*z),abs(z))
          }else if(tag==='waist')d=abs(abs(y-.639)-.02)
          else if(tag==='strap')d=abs(x-(z<0?.076+.28*clamp(y-.89):.11+.08*(y-.94)))-.021
          else if(tag==='pocket'){
            d=min(.084-x,y-.711-.25*x,abs(y-.832))
            c=mix(c,worn,.19)
          }else if(tag==='bib'){
            d=.897-y+.31*x*x
            if(z>0)ao-=.24*pad(x,y-.773,.098,.09)
          }else d=1
          if(abs(d)<.0035)c=seam
          else if(abs(d)<.009&&dash(y+X+z))c=mix(c,[211,181,128],.48)
          break
        }
        case 'brass':return brass
        case 'cord':case 'lace':case 'sock':c=cream;break
        case 'bag':case 'flap':
          c=mix([144,82,38],[236,190,112],.65+.12*sin(259*y)+.08*sin(205*(X-z))+.16*b)
          if(tag==='bag')ao=1-.4*clamp((y-.483)*28)
          else if(abs(y-.533-.11*(.68*(X-.199)-.73*(z-.102)))<.004&&dash(X-z))c=[109,62,33]
          break
        case 'float':c=y>.497?[213,55,26]:y>.485?cream:[171,92,40];break
        case 'sole':c=abs(y-.023)<.003?[138,81,46]:cream;break
        case 'leather':case 'boot':{
          const u=.947*(x-.124)-.32*z,v=.947*z+.32*(x-.124)
          c=mix([89,46,31],[174,100,56],.45+.18*up+1.16*v+.16*sin(88*y+1.5*w))
          const toe=v-.138+3*u*u
          if(tag==='boot'&&(toe>0||y>.132||v<-.046))c=cream
          if(abs(toe)<.005)c=[79,36,22]
          return [c,undefined,1,0,.57,.33]
        }
      }
      return [c,undefined,ao,0,.82,.36]
    }
    const mesh=finish('Fisher Kid',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Give the face and corneas more atlas area without changing their geometry.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const [a,b,c]=face.map(i=>mesh.points[i])
      const n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)))
      const scale=eyes.has(a)&&n[2]>.35 ? 5 : face.every(i=>portrait.has(mesh.points[i])) ? 3.1 : 1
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
      const breath=.48*sin(phase)
      pup.pose.body={rot:[breath,0,0]}
      for(const side of ['L','R']){
        pup.pose['arm'+side]={rot:[-.9*sin(phase),0,(side==='L'?1:-1)*sin(phase)]}
        pup.pose['leg'+side]={rot:[-breath,0,0]}
      }
      pup.pose.head={rot:[1.6*sin(phase),4*sin(phase),0]}
      pup.pose.cloak={rot:[2.1*sin(phase),0,.9*sin(phase)]}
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
      cloak:[0,.104]
    }
    function influence(name,[x,y]){
      if(name==='head')return 1
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind.endsWith('arm') ? .866*(py-y)+.5*(abs(x)-abs(px)):py-y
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
  return {id:'fisher_kid',name:'Fisher Kid',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
