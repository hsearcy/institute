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
    const bell=t=>exp(-t*t)
    function buckle(x,y,z,w,h,r,angle=0,tilt=0){
      const point=(u,v)=>{
        const t=u*cos(tilt)-v*sin(tilt)
        return [x+t*cos(angle),y+u*sin(tilt)+v*cos(tilt),z-t*sin(angle),r]
      }
      for(const s of [-1,1]){
        stem('brass',4,[point(-w-r*.5,s*h),point(w+r*.5,s*h)])
        stem('brass',4,[point(s*w,-h),point(s*w,h)])
      }
      stem('brass',4,[point(-w,0),point(.12*w,0)])
    }
    joint('body',[0,.776,0])
    const round=t=>Math.sign(t)*abs(t)**.46
    loft('shirt',24,[[.793,.151,.11],[.849,.15,.113],[.874,.155,.121],[.917,.15,.119],
      [1.005,.18,.141,0,.009],[1.046,.189,.139,0,.009],[1.106,.19,.113],[1.148,.13,.086],[1.156,.083,.076]],
      ([x,y,z],a)=>[x,y-.04*max(0,cos(a))**2*clamp((y-1.046)*9),z+.004*sin(9*a+21*y)*clamp((.974-y)*10)])
    loft('skin',14,[[1.092,.094,.092],[1.196,.066,.074],[1.264,.085,.079]])
    loft('belt',28,[[.791,.164,.125],[.798,.171,.133],[.844,.162,.128],[.85,.154,.118]])
    buckle(0,.821,.139,.036,.024,.007)
    for(const s of [-1,1]){
      for(let j=0;j<2;j++)
        oval('brass',[s*(.094-.01*j),.716+.046*j,.139-.019*j],[.012,.012,.008],8,4)
      // The two edges travel from the knot over the shoulder to the back flap.
      const edges=[
        [.002,1.017,.167,.017,1.054,.16,0],
        [.072,1.051,.15,.05,1.109,.121,.35],
        [.143,1.084,.106,.072,1.148,.082,.6],
        [.195,1.123,.055,.081,1.17,.034,1.12],
        [.201,1.134,-.016,.081,1.172,-.026,1.63],
        [.178,1.102,-.094,.067,1.14,-.098,2.67],
        [.167,1.057,-.12,.046,1.062,-.151,PI]]
      function edge([x,y,z,u,v,d,t],f,h){
        return [s*(x+(u-x)*f),y+(v-y)*f+h*sin(t),z+(d-z)*f+h*cos(t)]
      }
      sweep('navy',12,edges,(row,a)=>edge(row,.5-.5*round(cos(a)),s*.013*round(sin(a))))
      for(const offset of [.014,.033])
        stem('trim',6,edges.map(row=>[...edge(row,offset/V.dist(row.slice(0,3),row.slice(3,6)),.014),.0047]))
      stem('silk',9,[[s*.145,1.102,.078,.015],[s*.12,1.061,.11,.021],
        [s*.072,1.031,.144,.022],[s*.025,1.014,.165,.015]])
      stem('tail',10,[[s*.007,1.014,.185,.011],[s*.034,.989,.188,.024,.013],
        [s*.048,.953,.174,.031,.012],[s*.061,.923,.158,.023,.009],
        [s*.091,.902+.013*s,.155,.012,.008],[s*.106,.879+.015*s,.16,.002]])
    }
    loft('navy',20,[[.978,.149,.01],[.984,.167,.016],[1.071,.171,.017],[1.124,.155,.014],[1.164,.097,.014]],
      ([x,y,z],a)=>{
        const u=x/max(.001,abs(sin(a)))**.54
        return [u,y,z-.148+1.14*u*u+.53*max(0,y-1.073)]
      })
    for(const d of [.013,.032]){
      const w=.166-d
      stem('trim',6,[[-w,1.064],[-w,.98+d],[-.07,.98+d],[0,.98+d],[.07,.98+d],[w,.98+d],[w,1.064]]
        .map(([x,y])=>[x,y,-.167+1.14*x*x,.005]))
    }
    loft('knot',12,[[.982,.016,.017],[.99,.03,.026],[1.009,.033,.028],[1.032,.029,.022],[1.039,.016,.014]],
      ([x,y,z])=>[x+.28*(y-1.01),y,.186+z])
    // Keep the strap on the shirt beneath the collar and scarf.
    stem('strap',10,[[-.146,1.144,0,.026,.011],[-.145,1.11,.072,.026,.01],
      [-.134,1.065,.105,.026,.011],[-.106,1.006,.133,.026,.011],[-.071,.953,.131,.026,.011],
      [-.006,.902,.133,.026,.011],[.062,.841,.135,.026,.011],[.118,.785,.103,.026,.011],
      [.174,.742,.093,.026,.011],[.201,.728,.067,.027,.013]])
    buckle(-.097,.987,.148,.029,.029,.006,-.38,.55)
    stem('strap',10,[[-.146,1.144,0,.026,.01],[-.143,1.089,-.087,.026,.01],
      [-.056,.982,-.125,.026,.01],[.032,.884,-.131,.026,.01],[.117,.799,-.107,.026,.01],
      [.169,.757,-.067,.026,.01],[.21,.728,.012,.024,.011]])
    joint('cloak',[.186,.763,.064])
    const angle=.95
    const bag=([x,y,z])=>[.211+x*cos(angle)+z*sin(angle)-.16*(y-.7),y+.12*x,.059-x*sin(angle)+z*cos(angle)]
    const shape=([x,y,z],a)=>bag([x/max(.001,abs(sin(a)))**.54,y,z/max(.001,abs(cos(a)))**.54])
    loft('bag',16,[[.593,.067,.036],[.611,.089,.051],[.737,.086,.049],[.756,.079,.04]],shape)
    loft('flap',16,[[.673,.061,.048],[.69,.092,.061],[.758,.088,.056],[.77,.069,.039]],shape)
    loft('strap',8,[[.635,.014,.009,0,.056],[.708,.016,.012,0,.064]],bag)
    buckle(...bag([0,.678,.073]),.019,.018,.005,angle,.12)

    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.173,1.074,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.129,1.109,0,.042],[.171,1.07,0,.074],[.201,1.033,0,.072],
        [.228,.987,0,.068],[.244,.957,0,.071],[.25,.947,0,.066]],14)
      joint('forearm'+side,[s*.281,.903,0],'arm'+side)
      arm('skin',[[.218,.998,0,.049],[.257,.937,0,.047],[.281,.899,0,.048],[.315,.846,.004,.046],
        [.379,.758,.021,.037],[.393,.727,.03,.041,.048],[.409,.701,.038,.041,.054],
        [.421,.672,.039,.034,.055],[.432,.652,.039,.024,.046]],12)
      arm('skin',[[.401,.722,.044,.018],[.389,.698,.063,.024],[.381,.675,.077,.019],
        [.378,.653,.086,.016],[.38,.645,.086,.012],[.383,.642,.085,.006]],7)
      for(let j=0;j<4;j++){
        const z=.004+.023*j,y=.587+.005*abs(j-2)+.009*max(0,1-j),x=.452-.004*j
        arm('skin',[[.407,.694,z,.016,.009],[.426,.668,z,.02,.013],
          [.437,.636,z,.018,.013],[x-.004,y+.024,z,.016,.012],
          [x,y+.008,z,.013,.011],[x-.003,y,z,.006,.006]],7)
      }
      joint('leg'+side,[s*.087,.715,0])
      joint('shin'+side,[s*.111,.407,.01],'leg'+side)
      loft('pants',16,[[.216,.075,.078,.125*s],[.258,.089,.091,.125*s],
        [.297,.086,.089,.123*s],[.318,.078,.084,.121*s],[.347,.084,.09,.118*s],
        [.389,.08,.086,.114*s,.008],[.418,.086,.094,.11*s,.009],
        [.464,.081,.093,.106*s],[.559,.089,.104,.099*s],[.62,.096,.119,.096*s],
        [.665,.097,.129,.095*s],[.704,.095,.139,.095*s],[.747,.09,.136,.09*s],
        [.783,.082,.125,.082*s],[.826,.076,.112,.076*s]],
        ([x,y,z],a)=>{
          // Flatten the inside of each thigh into a shared seam above the crotch.
          const t=clamp((y-.61)*11),inner=-s*sin(a)
          const seam=clamp((inner-.38)*3)*t
          const u=x*(1-seam)-s*.002*seam
          const thigh=z*(1+t*(.025+.08*inner+.31*inner**2+.24*seam))
          // Fit the top rings inside the oval belt.
          const waist=clamp((y-.699)/.084)
          const radius=.5*(1-inner)*(1-seam)
          const depth=z*Math.sqrt((1-radius**2)/max(inner>0?.5:1e-6,cos(a)**2))
          return [u,y+.009*sin(3*a+54*y)*bell((y-.312)/.068),thigh+(depth-thigh)*waist]
        })
      loft('cuff',14,[[.187,.076,.078,.125*s],[.197,.089,.09,.125*s],
        [.242,.094,.096,.125*s],[.252,.086,.089,.125*s]],
        ([x,y,z],a)=>[x,y+.008*s*sin(a)-.005*cos(a),z])
      const foot=(u,y,v)=>[s*(.126+.28*v)+.96*u,y,.96*v-s*.28*u]
      function boot(tag,rows){
        sweep(tag,16,rows,([y,w,d,z=0],a)=>foot(w*round(sin(a)),y,z+d*round(cos(a))))
      }
      boot('sole',[[0,.068,.129,.044],[.008,.078,.14,.044],[.031,.078,.14,.044],[.037,.075,.137,.044]])
      boot('boot',[[.03,.073,.136,.044],[.052,.076,.138,.044],[.078,.072,.133,.041],
        [.097,.07,.116,.03],[.121,.065,.088,.009],[.148,.063,.074],[.17,.067,.073],[.218,.068,.074]])
      for(let j=0;j<3;j++){
        const y=.106+.023*j,v=[.124,.09,.079][j],drop=[.023,.011,.003][j]
        for(const d of [-1,1])stem('lace',5,[[...foot(-d*.034,y,v-.006),.005],
          [...foot(0,y+.01,v-drop*.5),.005],[...foot(d*.034,y+.021,v-drop-.006),.005]])
      }
    }
    joint('head',[0,1.162,0])
    const portrait=new Set(),eyes=new Set()
    const pad=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2))
    const front=x=>.017+.19*Math.sqrt(max(0,1-(x/.195)**2))
    loft('face',44,[[1.184,.032,.061,0,.079],[1.19,.061,.09,0,.072],[1.205,.092,.119,0,.058],
      [1.23,.129,.146,0,.045],[1.254,.151,.16,0,.038],[1.281,.169,.172,0,.03],
      [1.308,.185,.182,0,.024],[1.332,.19,.186,0,.02],[1.35,.192,.188,0,.018],
      [1.369,.194,.189,0,.017],[1.39,.195,.19,0,.017],[1.411,.195,.19,0,.017],
      [1.433,.196,.191,0,.016],[1.46,.197,.19,0,.015],[1.512,.187,.181,0,.012],[1.576,.131,.15]],
      ([x,y,z])=>{
        const dx=abs(x)-.084
        const relief=.014*pad(dx-.024,y-1.305,.056,.036)-.017*pad(dx,y-1.367,.042,.034)
          +.007*pad(dx,y-1.434,.056,.022)+.009*pad(x,y-1.337,.021,.042)
          +.009*pad(x,y-1.254,.064,.019)-.005*pad(dx+.012,y-1.27,.018,.014)
        const p=[x,y,z+clamp(z*9)*relief]
        if(z>.076)portrait.add(p)
        return p
      })
    loft('nose',14,[[1.288,.012,.01,0,.205],[1.295,.022,.019,0,.21],
      [1.305,.022,.022,0,.214],[1.315,.017,.017,0,.211],[1.338,.009,.01,0,.205]])
    oval('hair',[0,1.394,-.056],[.226,.214,.202],24,9,
      ([x,y,z])=>{
        const nape=clamp((1.344-y)*10)*clamp(-z*12)
        return [x*(1-.12*nape),y,z+.052*nape]
      })
    for(const s of [-1,1]){
      const lid=a=>[-.049*sin(a),(cos(a)>0?.04:.031)*cos(a)-s*.005*sin(a)]
      sweep('eye',24,[[.82,-.03],[1.04,-.01],[1,.001],[.83,.005],[.55,.009],[.26,.011]],
        ([r,d],a)=>{
          const [u,v]=lid(a),x=s*.084+r*u
          const p=[x,1.367+r*v,front(x)+d]
          eyes.add(p)
          return p
        })
      stem('lash',6,Array.from({length:15},(_,i)=>{
        const a=-s*(i-7)*.251,[u,v]=lid(a),x=s*.084+u
        return [x,1.367+v,front(x)+.001,.001+.006*max(0,cos(a+.22*s))**.55]
      }))
      stem('lash',6,[[s*.112,1.398,front(.112)+.004,.004],[s*.13,1.39,front(.13)+.006,.008],
        [s*.151,1.401,front(.151)+.008,.001]])
      stem('brow',7,[[.039,1.424,.003],[.047,1.43,.008],[.068,1.44,.011],
        [.095,1.447,.01],[.116,1.445,.007],[.137,1.435,.001]].map(([x,y,r])=>[s*x,y,front(x)+.006,r,.75*r]))
      oval('ear',[s*.188,1.33,.036],[.043,.058,.049],14,6,([x,y,z])=>{
        const bowl=pad(y-1.335,z-.03,.027,.024)
        return [x+s*(.26*(y-1.335)-.032*bowl),y,z-.013*pad(x-s*.204,y-1.335,.019,.032)]
      })
      const lock=(rows,count=9)=>stem('hair',count,rows.map(([x,...r])=>[s*x,...r]))
      lock([[.136,1.49,.107,.059],[.175,1.443,.1,.048],[.185,1.389,.098,.028],
        [.17,1.343,.107,.02],[.168,1.312,.112,.015],[.189,1.274,.113,.013],
        [.186,1.247,.109,.01],[.171,1.219,.125,.007],[.182,1.196,.13,.001]])
      lock([[.179,1.383,.087,.017],[.183,1.343,.098,.013],[.175,1.307,.113,.009],
        [.161,1.282,.118,.006],[.164,1.264,.118,.001]],7)
      // Sweep both sides from a soft central part back past the ears.
      lock([[.008*s,1.512,.181,.019],[.043,1.532,.184,.039],[.084,1.517,.179,.044],
        [.128,1.49+.011*s,.158,.046],[.169,1.458+.012*s,.12,.05],[.193,1.439,.064,.045],
        [.207,1.423,.005,.032],[.2,1.408,-.064,.016],[.157,1.383,-.119,.002]],12)
      lock([[.01,1.515,.2,.009],[.042,1.524,.209,.021],[.074,1.513,.207,.022],
        [.1,1.482,.193,.019],[.125,1.452,.177,.013],[.162,1.427,.151,.005],[.178,1.429,.117,.001]])
      lock([[.101,1.526,.112,.029],[.161,1.5,.118,.049],[.201,1.466,.085,.044],
        [.226,1.441,.042,.026],[.247,1.436,.013,.012],[.263,1.452,-.004,.002]])
      lock([[.151,1.485,.093,.043],[.199,1.452,.055,.04],[.218,1.421,-.022,.038],
        [.194,1.39,-.102,.036],[.139,1.359,-.177,.035],[.039,1.345,-.219,.019]])
    }
    stem('hair',8,[[.008,1.515,.192,.006],[-.023,1.523,.214,.017],[-.054,1.498,.225,.019],
      [-.068,1.471,.221,.016],[-.095,1.45,.212,.011],[-.116,1.429,.201,.006],[-.134,1.423,.18,.001]])
    stem('navy',14,[[-.041,1.373,-.214,.066],[-.066,1.37,-.249,.074],[-.092,1.367,-.282,.075]])
    // Offset the waves so individual curls separate at the tips.
    for(let i=0;i<7;i++){
      const a=2*PI*i/7,u=cos(a),v=sin(a),tip=.015*sin(3*a)+.055*u
      stem('hair',9,[[-.088+.029*u,1.369,-.26+.029*v,.029],
        [-.131+.052*u,1.392+.025*v,-.304+.044*v,.054],
        [-.19+.068*u,1.354,-.339+.066*v,.062],
        [-.185+.072*u,1.277,-.348+.076*v,.06],
        [-.232+.081*u,1.21+.017*v,-.314+.077*v,.059],
        [-.281+.084*u,1.149+tip*.3,-.29+.066*v,.051],
        [-.268+.077*u,1.077+tip*.6,-.307+.06*v,.043],
        [-.226+.059*u,1.027+tip,-.341+.052*v,.037],
        [-.23+.05*u,.979+tip,-.343+.048*v,.022],
        [-.255+.046*u,.953+tip,-.31+.044*v,.002]])
    }
    stem('hair',7,[[-.173,1.36,-.338,.025],[-.226,1.327,-.301,.037],
      [-.267,1.275,-.27,.032],[-.299,1.236,-.245,.026],
      [-.343,1.218,-.238,.019],[-.383,1.224,-.235,.012],[-.411,1.253,-.242,.001]])
    stem('hair',7,[[-.203,1.239,-.307,.029],[-.256,1.191,-.252,.037],
      [-.318,1.143,-.218,.037],[-.328,1.089,-.21,.028],
      [-.348,1.046,-.223,.021],[-.391,1.021,-.234,.014],[-.422,1.028,-.254,.001]])
    const hat=([x,y,z])=>[x-.012,y+.27*z+.133*x,z-.036]
    loft('navy',36,[[1.478,.209,.228],[1.483,.225,.243],[1.526,.232,.253],[1.536,.211,.236]],hat)
    loft('cap',30,[[1.514,.226,.247],[1.52,.24,.26],[1.535,.252,.271],[1.594,.265,.278],
      [1.604,.261,.274],[1.604,.25,.263],[1.587,.23,.244],[1.61,.219,.228],
      [1.663,.165,.179],[1.702,.097,.109],[1.717,.03,.036]],hat)

    const ivory=[255,249,229],navy=[39,66,101]
    const freckles=[[-.132,1.321],[-.103,1.31],[-.089,1.324],[-.064,1.314],[-.042,1.326],
      [-.019,1.322],[.034,1.323],[.052,1.315],[.071,1.328],[.09,1.313],[.116,1.322],[.135,1.31]]
    function paint(tag,[X,y,z],n,w,b){
      const x=abs(X),a=atan2(X,z+.027),up=n[1]
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([225,139,102],[255,185,138],(y-1.18)*7)
          c=mix(c,[255,104,89],.5*pad(x-.117,y-1.304,.058,.036))
          if(z>.093){
            const r=hypot((x-.084)/.049,(y-1.367)/.039)
            c=mix(c,[165,83,53],.53*clamp((1.46-r)*2))
            if(y>1.30&&y<1.34)for(const [u,v] of freckles)
              c=mix(c,[164,73,43],.64*pad(X-u,y-v,.0026,.0022))
            const arc=1-(x/.062)**2.3,lip=y-1.268-1.62*x*x
            c=mix(c,[217,92,73],.65*pad(x,lip+.042,.042,.01))
            if(arc>0&&lip<.003&&lip>-.038*arc-.003){
              c=[92,33,26]
              if(lip<-.022-2*x*x&&lip>-.035*arc)c=[244,128,108]
              if(lip<-.003&&lip>-.016*arc&&x<.054)c=ivory
            }
            c=mix(c,[110,45,30],pad(x-.061,lip,.006,.005))
            ao-=.2*pad(x,y-1.291,.031,.012)
          }
          ao-=.26*clamp((y-1.434)*12)+.12*clamp((x-.14)*18)
          return [c,undefined,ao,0,.69,.12]
        }
        case 'eye':{
          const u=(X-Math.sign(X)*.081)/.032,v=(y-1.367)/.035,r=hypot(u,v)
          c=mix([255,250,234],[170,125,104],(v-.24)*.86)
          if(r<1){
            c=mix([30,39,58],[139,184,203],.39-.69*v+.055*sin(23*atan2(u,v)))
            c=mix(c,[32,26,31],(r-.82)*5.6)
            c=mix(c,[27,15,14],(.614-hypot(u,(v-.063)*.94))*18)
            if(hypot(u+.31,v-.39)<.196||hypot(u-.41,v+.32)<.108)
              return [[255,255,250],[.58,.56,.52],1,0,.18,0]
          }
          return [c,undefined,1,0,.23,0]
        }
        case 'lash':return [[47,22,16],undefined,1,0,.63,.06]
        case 'brow':return [[62,34,25],undefined,1,0,.67,.15]
        case 'ear':return [mix([241,152,109],[172,66,42],.49*pad(x-.204,y-1.335,.019,.032)
          +.61*pad(z-.034,y-1.335,.023,.029)),undefined,1,0,.67,.12]
        case 'nose':
          c=mix([253,177,130],[231,121,88],.8*pad(x,y-1.3,.032,.012))
          c=mix(c,[147,61,42],pad(x-.014,y-1.297,.005,.003))
          return [c,undefined,1,0,.61,.12]
        case 'skin':return [[241,163,120],undefined,y>1.08?.97-.22*clamp((y-1.12)*16):1-.2*clamp((y-.91)*20),0,.66,.12]
        case 'hair':{
          const strand=z<-.22?153*X+65*z+5*sin(28*y):42*a-45*y+4*sin(a*5)
          const glint=bell((y-1.456-.023*cos(a*4)-.009*sin(strand))/.031)
          c=mix([28,19,23],[97,76,65],.36+.26*up+.074*sin(strand+w)+.28*glint+.08*b)
          return [c,undefined,1-.35*clamp((y-1.445-.26*z)*16),0,.59,.17]
        }
        case 'cap':{
          const h=y-.27*(z+.036)-.133*(X+.012)
          c=mix([163,170,185],ivory,.8+.17*up-.49*bell((h-1.535)/.004))
          ao=1-.28*bell((h-1.589)/.015)*clamp((.264-hypot(X+.012,z+.036))*42)
          break
        }
        case 'shirt':case 'sleeve':{
          const h=tag==='shirt'?y-.23*x*x:.866*(y-.947)-.5*(x-.25)+.947
          c=mix(ivory,[62,94,125],(sin(2*PI*(h-.816)/.068)-.14)*8)
          ao=1-.26*clamp((.877-y)*32)-.22*clamp((y-1.064)*12)
          break
        }
        case 'navy':c=mix(navy,[79,111,146],.25+.35*up+.15*b);break
        case 'trim':c=ivory;break
        case 'silk':case 'knot':case 'tail':{
          const fold=tag==='knot'?X-.28*y:tag==='tail'?x+.48*y:y-.47*x
          c=mix([152,31,28],[255,96,66],.63+.29*up+.22*sin(159*fold))
          ao=tag==='knot'?1:1-.34*pad(x,y-1.01,.05,.039)
          break
        }
        case 'pants':case 'cuff':{
          c=mix([20,35,58],[68,100,137],.4+.31*up+.2*w+.12*b+.09*sin(80*y+19*x))
          if(tag==='cuff'){
            const h=y-.064*(x-.125)+.052*z
            c=mix(c,[122,152,177],.36)
            if(abs(h-.203)<.003)c=navy
          }else{
            ao=1-.33*clamp((.28-y)*36)-.31*clamp((.065-x)*16)-.27*clamp((y-.76)*30)
            if(z>0&&y>.69&&abs(x-.119+.22*(y-.69))<.004||abs(z)<.004)c=[26,40,61]
          }
          break
        }
        case 'brass':return [[198,140,63],[.048,.021,.003],1,.66,.31,.12]
        case 'lace':c=[189,138,87];break
        case 'sole':c=y>.026?[96,55,33]:[46,28,24];break
        case 'boot':case 'strap':case 'belt':case 'bag':case 'flap':{
          c=mix([73,34,22],[164,90,47],.54+.26*up+.16*b+.12*w)
          if(tag==='belt'&&abs(y-.821)>.02)c=[72,35,21]
          if(tag==='strap'&&z>.1&&y>.857&&abs(X+.098-.67*(.99-y))>.023)ao=.64
          if(tag==='bag')ao=.79-.34*bell((y-.677)/.015)
          if(tag==='flap'&&abs(y-.687-.12*(X-.211))<.003&&cos(261*(X-z))>0)c=[218,162,97]
          if(tag==='boot'){
            const v=.96*z+.28*(x-.126)
            ao=.84-.31*clamp((y-.162)*30)-.29*bell((v-.136)/.004)
          }
          return [c,undefined,ao,0,.51,.32]
        }
      }
      return [c,undefined,ao,0,.84,.3]
    }
    const mesh=finish('Sailor Scout Juno',options,paint)
    if(!options)return mesh
    mesh.closed=true
    // Give the face and corneas more atlas area without changing their geometry.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const [a,b,c]=face.map(i=>mesh.points[i])
      const n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)))
      const scale=eyes.has(a)&&n[2]>.35 ? 5 : face.every(i=>portrait.has(mesh.points[i])) ? 2.6 : 1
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
      for(const side of ['L','R'])pup.pose['arm'+side]={rot:[-.9*sin(phase),0,(side==='L'?1:-1)*sin(phase)]}
      pup.pose.head={rot:[1.6*sin(phase),4*sin(phase),0]}
      pup.pose.cloak={rot:[1.2*sin(phase),0,.45*sin(phase)]}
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
    // The arm coordinate follows the 30 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      cloak:[-.014,.082]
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
  return {id:'sailor_female',name:'Sailor Scout Juno',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
