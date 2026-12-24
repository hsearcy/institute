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
    const bell=t=>exp(-t*t)
    const round=t=>Math.sign(t)*abs(t)**.57
    function buckle(x,y,z,w,h,r,angle=0,tilt=0){
      const point=(u,v)=>{
        const t=u*cos(tilt)-v*sin(tilt)
        return [x+t*cos(angle),y+u*sin(tilt)+v*cos(tilt),z-t*sin(angle),r]
      }
      for(const s of [-1,1]){
        stem('silver',4,[point(-w-r*.5,s*h),point(w+r*.5,s*h)])
        stem('silver',4,[point(s*w,-h),point(s*w,h)])
      }
      stem('silver',4,[point(-w,0),point(.12*w,0)])
    }

    const rows=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/(n-1)))
    joint('body',[0,.79,0])
    const split=y=>.017+.23*max(0,.807-y)
    loft('coat',32,[[.477,.271,.179],[.493,.278,.19],[.541,.269,.183],[.672,.239,.164],
      [.806,.188,.143],[.882,.176,.131],[.952,.19,.141],[1.049,.213,.154],
      [1.115,.225,.148],[1.175,.221,.135],[1.209,.195,.11],[1.216,.094,.08]],
      ([x,y,z],a)=>{
        const t=clamp((.815-y)*3),fold=1+t*(.036*cos(8*a)+.018*sin(5*a))
        return [x*fold,y+t*.023*sin(a)**2,z*fold-.009*t-.011*bell(x/split(y))*clamp(z*9)]
      })
    loft('skin',15,[[1.174,.086,.094],[1.269,.072,.076],[1.386,.09,.087]])
    const notch=a=>.097*max(0,1-abs(a)/.61)
    loft('collar',40,[[1.184,.133,.133],[1.21,.125,.123],[1.303,.112,.104],
      [1.311,.097,.092],[1.241,.092,.088]],([x,y,z],a,i)=>{
        const cut=notch(atan2(x,z))
        return [x,y-cut*[.27,.39,1,1,.4][i],z+.36*cut]
      })
    loft('belt',28,[[.786,.195,.152],[.793,.203,.163],[.862,.19,.154],[.869,.178,.14]])
    buckle(0,.828,.164,.043,.028,.007)
    // The short shoulder mantle closes in a point under the moonstone.
    const profile=[[1.251,.143,.122,.81],[1.225,.219,.157,.43],[1.18,.277,.178,.06],
      [1.128,.308,.185,.008],[1.058,.341,.188,.131],[1.013,.356,.192,.227]]
    sweep('mantle',12,rows(31,t=>t),(t,a,i,j)=>{
      const [y,w,d,gap]=profile[j<6?j:11-j]
      const u=gap+(2*PI-2*gap)*t,f=clamp((1.22-y)*5)
      const pleat=.008*f*cos(8*u)-(j>=6?.019:0)
      return [(w+pleat)*sin(u),y+f*(.069*sin(u)**2-.049*max(0,-cos(u))),(d+pleat)*cos(u)]
    })
    loft('hood',20,[[.908,.029,.033,0,-.246],[.952,.116,.071,0,-.227],
      [1.028,.187,.105,0,-.196],[1.132,.211,.116,0,-.186],[1.222,.174,.085,0,-.176]],
      ([x,y,z])=>[x,y+1.41*x*x,z])
    stem('fold',9,rows(19,t=>{
      const u=2*t-1
      return [.206*u,1.074+.139*u*u,-.317+.132*u*u,.036+.009*cos(4*u)]
    }))
    for(const s of [-1,1]){
      const lapel=[[0,1.128,.188,.033],[.056,1.162,.183,.042],[.117,1.187,.161,.047],
        [.177,1.214,.127,.05],[.213,1.246,.059,.051],[.218,1.253,-.026,.049],
        [.2,1.233,-.112,.043],[.165,1.196,-.18,.04],[.11,1.168,-.233,.042],[0,1.143,-.262,.043]]
      stem('lapel',10,lapel.map(([x,...p])=>[x*s,...p]))
      for(const dir of [-1,1]){
        stem('silver',6,[[.025,.004,.231,.007],[.054,.011,.228,.006],[.067,.026,.221,.004],
          [.062,.031,.22,.002]].map(([x,y,z,r])=>[x*s,1.134+y*dir,z,r]))
      }
      sweep('wing',4,[[.033,.011,.009],[.065,.019,.017],[.102,.002,.003]],
        ([x,h,d],a)=>[s*x,1.134+h*cos(a),.221-.18*(x-.03)+s*d*sin(a)])
    }
    sweep('setting',20,[[.19,.031],[.217,.04],[.232,.037],[.239,.029]],
      ([z,r],a)=>[r*cos(a),1.134+r*sin(a),z])
    oval('gem',[0,1.134,.237],[.027,.029,.016],18,8)
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.213,1.131,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...rest])=>[s*x,...rest]))
      joint('forearm'+side,[s*.317,.944,0],'arm'+side)
      arm('sleeve',[[.155,1.157,0,.057],[.187,1.145,0,.084],[.22,1.119,0,.09],[.26,1.046,0,.079],
        [.281,1.001,0,.078],[.306,.974,0,.081],[.32,.946,.001,.071],[.335,.923,.004,.076],
        [.363,.877,.011,.065],[.4,.816,.024,.051]],14)
      arm('cuff',[[.37,.863,.015,.063],[.376,.856,.016,.069],[.407,.802,.03,.059],[.411,.797,.031,.048]],14)
      arm('skin',[[.38,.849,.019,.039],[.4,.817,.024,.039],[.414,.79,.033,.04,.046],[.432,.763,.037,.045,.057],
        [.452,.731,.046,.04,.058],[.463,.708,.051,.023,.048]],12)
      arm('skin',[[.426,.766,.065,.019],[.419,.751,.085,.024],[.412,.725,.1,.02],
        [.409,.706,.109,.018],[.411,.696,.11,.012]],8)
      for(let i=0;i<4;i++){
        const z=.011+.026*i,y=.636+.006*abs(i-2)+.005*max(0,1-i),x=.515-.005*i
        arm('skin',[[.444,.743,z+.005,.014],[.465-.002*i,.712,z+.004,.021,.016],
          [x-.017,y+.04,z+.007,.018,.014],[x-.003,y+.018,z+.009,.016,.013],
          [x,y+.007,z+.008,.013],[x-.002,y,z+.008,.007]],6)
      }
      joint('leg'+side,[s*.11,.665,0])
      joint('shin'+side,[s*.127,.393,.008],'leg'+side)
      loft('pants',12,[[.285,.072,.074,.134,0],[.331,.092,.09,.131,0],[.36,.095,.096,.13,.004],
        [.392,.096,.092,.127,.008],[.43,.101,.103,.124,.004],[.548,.113,.111,.115,0],[.69,.103,.106,.095,0]].map(([y,w,d,x,z])=>[y,w,d,s*x,z]),
        ([x,y,z],a)=>[x,y+.007*sin(3*a+31*y)*bell((y-.37)/.078),z])
      const foot=(tag,rows,count=12)=>sweep(tag,count,rows,([y,w,d,h=0],a)=>{
        const u=w*round(sin(a)),v=h+d*round(cos(a))
        return [s*(.135+.225*v)+.974*u,y,.974*v-s*.225*u]
      })
      foot('sole',[[0,.078,.14,.048],[.009,.086,.15,.048],[.032,.086,.15,.048],[.039,.081,.145,.048]])
      foot('boot',[[.031,.081,.145,.048],[.062,.083,.145,.048],[.087,.081,.131,.037],
        [.106,.076,.103,.021],[.14,.068,.079,.004],[.165,.067,.075],[.192,.071,.079],
        [.222,.076,.084],[.272,.084,.091],[.308,.084,.091]])
      foot('top',[[.263,.083,.091],[.272,.092,.103],[.316,.093,.103],[.326,.087,.094]])

      buckle(s*.192,.294,.094,.026,.016,.005,s*.41)
    }
    joint('cloak',[0,1.16,-.129])
    const capeWidth=t=>.23+.286*t-.128*t*t
    const capeHem=u=>.224+.035*sin(.88*u*PI)**2-.067*u**10
    // Two stitched surfaces follow the same folds from the nape to the hem.
    const columns=21
    sweep('cape',columns*2,[1,.981,.912,.74,.51,.29,.13,0],(t,a,i,j)=>{
      const inner=j<columns,u=(inner?j:2*columns-1-j)*2/(columns-1)-1
      const fold=.036*cos(4*PI*u+.44*t)+.01*sin(7*PI*u-t)
      return [u*(capeWidth(t)-.038*clamp((t-.958)*24)),1.198*(1-t)+t*capeHem(abs(u)),
        -.188-.223*t*t+(.078+.139*t*t)*u*u+t*fold-.069*t*abs(u)**12+(inner?.018:-.018)]
    })

    joint('head',[0,1.339,0])
    const portrait=new Set()
    sweep('face',50,[[1.308,.041,.061,.106],[1.318,.077,.105,.083],[1.338,.112,.145,.058],
      [1.36,.142,.163,.044],[1.385,.156,.176,.036],[1.407,.168,.183,.03],
      [1.43,.181,.187,.025],[1.438,.185,.189,.023],[1.448,.188,.189,.023],
      [1.46,.191,.192,.02],[1.482,.194,.195,.016],[1.505,.196,.198,.013],
      [1.528,.197,.2,.011],[1.547,.199,.2,.011],[1.569,.2,.201,.01],
      [1.6,.202,.2,.009],[1.642,.201,.195,.006],[1.692,.19,.186,.003],
      [1.752,.162,.147,0],[1.783,.102,.091,0]],
      ([y,width,depth,offset],a)=>{
        const u=a-.54*sin(a),x=width*sin(u),z=offset+depth*cos(u),dx=abs(x)-.082
        const cheek=.013*bell((abs(x)-.115)/.056)*bell((y-1.458)/.046)
        const socket=hypot(dx/.052,(y-1.519)/.036)
        const eye=.015*bell(socket/.82)-.01*bell(socket/1.42)+.008*bell(dx/.066)*bell((y-1.554)/.02)
        const bridge=.026*bell(x/.023)*bell((y-1.476)/.058)
        const nose=bridge+.028*bell(x/.019)*bell((y-1.447)/.014)+.014*bell((abs(x)-.021)/.01)*bell((y-1.44)/.009)
        const lips=.009*bell(x/.052)*bell((y-1.391)/.015)
        const p=[x,y,z+clamp(9*z)*(cheek+eye+nose+lips)]
        if(z>.087)portrait.add(p)
        return p
      })
    loft('hair',32,[[1.255,.175,.168],[1.386,.205,.203],[1.502,.226,.22],[1.617,.236,.233],
      [1.705,.218,.22],[1.776,.168,.18],[1.815,.1,.113],[1.829,.037,.046]],
      ([x,y,z],a,i)=>{
        const ripple=.004*cos(11*a+13*y)
        return [x+ripple*sin(a)-.014*(i/7)**3,y+max(0,cos(a))**1.45*[.439,.333,.249,.157,.09,.033,.009,0][i],
          z-.033+ripple*cos(a)]
      })
    for(const s of [-1,1]){
      oval('ear',[s*.198,1.477,.05],[.042,.059,.044],12,6,
        ([x,y,z])=>[x+s*(.2*(y-1.47)-.017*bell((z-.061)/.025)*bell((y-1.481)/.035)),y,z-.47*(s*x-.198)])
      for(let i=0;i<5;i++){
        const a=1.491+i*.367,h=1.274+.022*cos(i*3+1)+.009*s+.012*sin(2*i)
        const lock=(u,y,r,w)=>[s*r*sin(a+u),y,r*cos(a+u)-.031,w]
        stem('hair',7,[lock(.073,1.623,.188,.041),lock(.081,1.523,.213,.054),
          lock(.063,1.427,.209,.052),lock(-.033,1.364,.217,.053),lock(-.087,1.338,.23,.037),
          lock(-.051,h+.018,.248,.018),lock(.076,h,.278+.018*sin(i*4),.002)])
        stem('hair',7,[lock(-.44,1.78,.101,.043),lock(-.31,1.726,.178,.056),
          lock(-.13,1.649,.209,.057),lock(.037,1.571,.225,.047),lock(.18,1.494,.242,.031),
          lock(.26,1.446+.032*cos(3*i),.254,.016),lock(.315,1.431+.04*cos(3*i),.274,.002)])
      }
      const hair=path=>stem('hair',9,path.map(([x,...p])=>[s*x,...p]))
      hair([[.186,1.591,.094,.044],[.195,1.533,.102,.028],[.191,1.486,.106,.012],[.18,1.46,.114,.002]])
      hair([[.196,1.457,.012,.039],[.206,1.39,.043,.044],[.19,1.332,.096,.036],
        [.16,1.294,.123,.024],[.154,1.267,.154,.013],[.166,1.239,.178,.002]])
      hair([[.215,1.492,-.018,.029],[.239,1.412,.003,.033],[.249,1.371,.015,.025],
        [.278,1.329,.018,.014],[.315,1.326,.025,.002]])
      // Both banks of the part sweep away from the brow, exposing the circlet.
      const lift=s*.011
      stem('fringe',12,[[-.018,1.683,.185,.013],[-.018+s*.024,1.719,.187,.03],
        [-.014+s*.06,1.743,.176,.042],[s*.096,1.739,.17,.046],
        [s*.14,1.695+lift,.159,.042],[s*.174,1.625+lift,.139,.041],
        [s*.2,1.575+lift,.11,.033],[s*.225,1.546+lift,.075,.019],[s*.247,1.524,.023,.002]])
      stem('fringe',10,[[-.018,1.708,.141,.028],[s*.046,1.772,.107,.05],
        [s*.116,1.757,.123,.055],[s*.178,1.71,.108,.048],[s*.222,1.639,.069,.042],
        [s*.246,1.57,.022,.027],[s*.254,1.53,-.023,.014],[s*.249,1.486,-.066,.002]])
      stem('fringe',8,[[-.018,1.686,.194,.005],[-.017+s*.036,1.715,.211,.016],
        [s*.081,1.709,.21,.021],[s*.124,1.663+lift,.186,.02],[s*.149,1.599+lift,.163,.014],
        [s*.171,1.552+lift,.15,.009],[s*.195,1.517+lift,.142,.002]])
      for(const k of [-1,1]){
        stem('band',6,rows(11,t=>{
          const u=.127+1.05*t
          return [s*.206*sin(u),1.609+.027*sin(2.39*t)+k*.009*sin(PI*t),.007+.203*cos(u),.0047]
        }))
      }
    }
    stem('moon',10,rows(21,t=>{
      const u=(t-.5)*4.61
      return [.033*sin(u),1.634-.033*cos(u),.213+.004*cos(u),.001+.012*sin(PI*t)]
    }))

    const silver=[[200,208,220],[.066,.073,.084],1,.58,.29,.07]
    const thread=[[187,188,207],[.015,.018,.026],1,.26,.43,.14]
    const star=(u,v,r)=>max(abs(u),abs(v))+2.6*min(abs(u),abs(v))<r
    const repeat=(u,d)=>u-d*Math.round(u/d)
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.031),up=n[1]
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([218,162,138],[248,205,178],(y-1.302)*7.5)
          c=mix(c,[247,134,115],.4*bell((x-.123)/.061)*bell((y-1.461)/.038))
          if(z>.087){
            // Cast a narrow shadow on the forehead under each silver edge.
            if(y>1.578){
              const u=Math.asin(min(1,x/.207)),t=(u-.127)/1.05
              const band=abs(abs(y-1.606-.027*sin(2.39*t))-.009*sin(PI*t))
              const angle=min(2.305,atan2(x,1.631-y))
              const moon=hypot(x-.033*sin(angle),y-1.631+.033*cos(angle))
              ao-=.46*clamp(t*11)*clamp((1-t)*9)*bell(band/.008)
              ao-=.6*bell(moon/(.004+.012*cos(.68*angle)))
            }
            const dx=x-.082,dy=y-1.516,u=dx/.046,v=(dy-.059*dx)/.021
            const r=hypot(u,v*(v<0?1.32:1))+.19*abs(u*v)
            c=mix(c,[167,83,64],.53*clamp((1.67-r)*1.56))
            if(r<1.24&&v>-.06&&r>.91||r<1.09&&u>.81)c=[38,26,32]
            else if(r<1.08&&v<0&&r>=1)c=[146,85,72]
            else if(r<1){
              const q=(dx+.005)/.022,l=(dy-.002)/.022,rim=hypot(q,l)
              c=mix([249,249,253],[176,151,155],v*.94)
              if(rim<1.04){
                c=mix([21,31,73],[114,150,245],.47-.72*l+.097*sin(22*atan2(q,l)))
                c=mix(c,[26,31,57],(rim-.81)*5)
                c=mix(c,[16,20,39],(.57-hypot(q,l-.045))*13)
                if(hypot(Math.sign(X)*q+.35,l-.32)<.248||hypot(Math.sign(X)*q-.4,l+.47)<.12)
                  return [[255,255,255],[.7,.75,.79],1,0,.17,0]
              }
              return [c,undefined,1,0,.23,0]
            }
            const brow=y-1.555+2.36*(dx-.005)**2-.081*dx
            if(abs(dx)<.061&&abs(brow)<(.009-.052*dx)*clamp((.061-abs(dx))/.016))
              c=mix([26,22,31],[67,56,66],.29+.085*sin(620*dx+263*brow))
            const lip=y-1.389-2.06*x*x-.009*X
            if(x<.056){
              const arc=1-(x/.056)**2
              c=mix(c,[207,120,104],.64*clamp((.014*arc-abs(lip+.002)+.003*bell((x-.016)/.009))*245))
              c=mix(c,[255,190,157],.81*bell((lip+.009)/.004)*arc)
              if(abs(lip+.001*cos(162*x))<.0028)c=[105,48,40]
            }
            c=mix(c,[115,54,45],clamp((.0047-hypot(x-.054,lip))*360))
            c=mix(c,[232,139,110],.52*bell(x/.029)*bell((y-1.439)/.013))
            c=mix(c,[142,69,49],.83*bell((x-.017)/.005)*bell((y-1.437)/.003))
            ao-=.21*bell(x/.026)*bell((y-1.43)/.009)
          }
          ao-=.065+.21*clamp((y-1.54)*6)+.16*clamp((x-.136)*16)
          return [c,undefined,ao,0,.64,.09]
        }
        case 'ear':return [mix([241,173,145],[159,79,62],.88*bell((z-.06)/.019)*bell((y-1.48)/.032)),undefined,1,0,.63,.09]
        case 'skin':return [[238,186,158],undefined,y>1.17?.76:1-.26*bell((y-.801+.57*(x-.405))/.024),0,.64,.12]
        case 'hair':case 'fringe':{
          const curve=tag==='fringe'?5*hypot(X+.018,y-1.526)-.42*x:a+.102*sin(16*y+3*a)
          const strand=sin(43*curve+.6*w)+.64*sin(87*curve+.5*b)+.36*sin(155*curve+g)
          const glint=bell((y-1.617-.064*cos(a*2)-.008*strand)/.029)
          c=mix([32,34,48],[84,88,112],.3+.22*up+.145*strand+.53*glint+.11*b+.08*w)
          return [c,undefined,1-.26*clamp((1.51-y)*5),0,.53,.11]
        }
        case 'moon':case 'band':{
          const facing=tag==='moon'?n[2]:n[2]*cos(a)+n[0]*sin(a)
          return [mix([54,54,75],silver[0],(facing-.4)*2.4),undefined,.93,.71,.25,.03]
        }
        case 'gem':{
          const shine=bell((X+.009)/.006)*bell((y-1.145)/.007)
          c=mix([120,224,234],[255,255,255],shine)
          return [c,[.18,.45,.52],.34+.44*n[2]+.29*shine,0,.18,0]
        }
        case 'setting':{
          const r=hypot(x,y-1.134)
          return [mix([46,45,65],silver[0],1-abs(r-.032)*190),undefined,1,.64,.27,.04]
        }
        case 'wing':return [mix([57,55,76],silver[0],abs(y-1.134)*95),undefined,.94,.6,.31,.08]
        case 'silver':return silver
        case 'lapel':case 'hood':case 'fold':case 'mantle':{
          c=mix([64,58,92],[112,104,146],.56+.23*up+.14*w+.12*b+.091*cos(X*59+y*5))
          if(tag==='lapel'&&z>0){
            const u=.235*atan2(x,z)
            const v=y-1.14-.105*sin(u*4.28)
            if(abs(v-.033)<.0047||abs(v+.009-.007*sin(58*u))<.0022||star(repeat(u-.074,.086),v-.005,.016))return thread
            if(v>.039)c=[102,82,126]
            if(v<-.024)ao=.6
            ao*=1-.57*bell((y-1.134)/.027)*bell(x/.095)
          }
          if(tag==='mantle'){
            const v=y-1.013-.069*sin(atan2(.55*x,z))**2+.049*max(0,-cos(a))
            if(abs(v-.013)<.005||z>0&&abs(x-.006-.65*(1.13-y))<.007)return thread
            if(z>0&&(star(x-.097,y-1.087,.021)||abs(x-.224-.76*(1.17-y))<.0045))return thread
            ao=1-.37*clamp((y-1.098)*11)
          }
          if(tag==='fold'){
            const v=y-1.074-3.28*x*x
            if(abs(v-.022)<.005||star(repeat(x,.081),v,.018))return thread
          }
          if(tag==='hood')ao=.81
          break
        }
        case 'cape':{
          const u=x/capeWidth((1.198-y)/.974),edge=y-capeHem(u)
          if(abs(edge-.026)<.005||abs(u-.946)<.013||
            abs(edge-.072-.015*cos(4*PI*u))<.003||star(repeat(u,.221)*.38,edge-.09,.02))return thread
          c=n[2]>0?[102,82,126]:mix([41,37,70],[94,84,135],.49+.18*cos(4*PI*u)+.16*w+.1*b)
          ao=1-.29*clamp((y-.926)*5)
          break
        }
        case 'coat':case 'sleeve':case 'cuff':case 'collar':{
          c=mix([39,37,68],[91,79,123],.49+.19*up+.18*w+.088*b+.085*cos(X*59+y*5))
          if(tag==='coat'){
            const u=x-split(y),v=y-.477-.023*sin(atan2(.69*X,z))**2
            if(z>0&&(abs(u)<.005||star(u-.043,repeat(y-.57,.106),.018)&&abs(y-.828)>.073)||abs(v-.022)<.005)return thread
            if(z>0&&u<0)c=[72,49,89]
            ao=1-.32*bell((y-.826)/.059)-.37*clamp((y-.983)*12)
          }
          if(tag==='collar'){
            if(1.31-notch(atan2(X,z))-y<.011&&y>1.204&&hypot(x,z)>.095)return thread
            c=[49,45,73]
          }
          const d=y-.805+.58*(x-.405)
          if(tag==='sleeve'){
            if(abs(d-.245)<.005)return thread
            ao=1-.31*bell((d-.057)/.031)-.21*clamp((d-.21)*13)
          }
          if(tag==='cuff'){
            if(abs(d-.003)<.006||abs(d-.058)<.005)return silver
            c=[56,47,79]
          }
          break
        }
        case 'pants':c=[42,42,60];ao=1-.39*clamp((y-.426)*8)-.32*bell((y-.323)/.022);break
        case 'sole':c=y<.024?[28,25,37]:[61,53,66];break
        case 'belt':case 'boot':case 'top':{
          c=mix([31,29,45],[73,70,90],.5+.21*up+.12*b+.08*sin(74*y+w))
          if(tag==='boot')ao=1-.4*clamp((y-.235)*23)-.31*bell((y-.038)/.009)
          else{
            const d=abs(y-(tag==='belt'?.828:.294))
            if(abs(d-(tag==='belt'?.029:.021))<.0035)return silver
            if(d>.024)ao=.64
          }
          return [c,undefined,ao,0,.51,.26]
        }
      }
      return [c,undefined,ao,0,.82,.29]
    }
    const mesh=finish('Sage Vesper',options,paint)
    if(!options)return mesh
    // Replace the sweep's cap fans with strips so the lining follows the curved hem.
    const capeFaces=mesh.faces.filter(([i])=>mesh.partTags[i]==='cloak')
    for(const top of [false,true]){
      const center=top?capeFaces.at(-1)[0]:capeFaces[0][0]
      const start=center-2*columns,strip=[]
      for(let i=0;i<columns-1;i++){
        const a=start+i,b=center-1-i
        if(i===Math.floor(columns/2)){
          mesh.points[center]=mix(mesh.points[a],mesh.points[b-1],.5)
          strip.push([a,a+1,center],[a+1,b-1,center],[b-1,b,center],[b,a,center])
        }else strip.push([a,a+1,b-1],[a,b-1,b])
      }
      capeFaces.filter(f=>f[0]===center).forEach((f,i)=>f.splice(0,3,...(top?strip[i]:strip[i].reverse())))
    }
    mesh.closed=true
    // Reserve one high-density chart for the eyes, brows and lips.
    const layout=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const [a,b,c]=face.map(i=>mesh.points[i])
      const n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)))
      if(!face.every(i=>portrait.has(mesh.points[i]))){
        normals.push(n)
        return face
      }
      normals.push([0,0,1])
      return face.map(i=>{
        if(!detail.has(i))detail.set(i,layout.push(V.mul(mesh.points[i],3.8))-1)
        return detail.get(i)
      })
    })
    mesh.uvs=unwrap(layout,charts,normals,{size:2048,margin:.004}).uvs
    mesh.bakeUVs=true
    S.bake()
    for(const name in parts)parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const phase=t*2*PI/3
      for(const s of [-1,1])pup.pose[s>0?'armL':'armR']={rot:[-.9*sin(phase),0,s*1.1*sin(phase)]}
      pup.pose.head={rot:[1.6*sin(phase),2.8*sin(phase),0]}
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
    // Blend along each limb, so a nearby hand cannot influence the coat.
    // The arm coordinate follows the 31 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      head:[-.138,.014],cloak:[-.015,.134]
    }
    function influence(name,[x,y]){
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind==='head'?y-py:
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
        const w=parent?rest*clamp(influence(name,mesh.points[i])):rest
        if(w>0)weights.push([order.indexOf(name),w])
        rest-=w
        name=parent
      }
      return weights
    })
    return model
  }
  return {id:'sage_vesper',name:'Sage Vesper',seed:63,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
