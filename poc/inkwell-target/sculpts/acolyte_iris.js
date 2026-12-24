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
    const rows=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/(n-1)))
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
    function star(place,r,points){
      sweep('gold',points*2,[[-.31,.7],[0,1],[.12,.87],[.32,.16]],([z,k],a,i,j)=>{
        const ray=r*k*(j%2?.44:1)
        return place([-ray*sin(a),ray*cos(a),z*r])
      })
    }
    joint('body',[0,.8,0])
    loft('bodice',24,[[.754,.16,.129],[.84,.174,.147],[.866,.183,.151],[.931,.171,.14],
      [1.025,.189,.149],[1.102,.177,.122],[1.166,.109,.104]])
    loft('skin',14,[[1.085,.069,.073],[1.18,.072,.072],[1.255,.091,.093]])
    const collar=(a,t)=>[(.116-.026*t)*sin(a),1.103+.113*t-.077*max(0,cos(a))**9*t,
      (.116-.023*t)*cos(a)+.025*max(0,cos(a))**6]
    sweep('collar',26,[0,.58,1],(t,a)=>collar(a,t))
    stem('brass',5,rows(37,t=>[...collar(2*PI*t,1),.006]))
    for(const s of [-1,1]){
      stem('brass',5,[[0,1.138,.119,.005],[.017*s,1.106,.141,.005],[.018*s,1.06,.141,.005],
        [.021*s,1.024,.149,.005],[.021*s,.931,.14,.005],[.021*s,.824,.154,.005]])
    }
    const hem=a=>.463+.021*sin(a)**2+.005*sin(5*a)
    loft('skirt',60,[[0,.264,.207],[.018,.275,.215],[.056,.265,.207],[.187,.227,.188],[.33,.177,.144],[.362,.168,.138]],
      ([x,y,z],a)=>{
        const f=clamp(1-y*2.7),fold=1+f*(.054*cos(12*a)+.015*sin(24*a))
        return [x*fold,hem(a)+y,z*fold-.012*f]
      })
    loft('belt',24,[[.773,.187,.16],[.78,.197,.173],[.836,.192,.17],[.844,.183,.158]])
    buckle(0,.81,.18,.034,.025,.007)
    joint('cloak',[0,1.135,-.102])
    // The scalloped front corners of the mantle fall below the sleeves.
    const profile=[[1.165,.138,.117,1.08],[1.138,.207,.145,.51],[1.094,.263,.165,.054],
      [1.052,.296,.181,.155],[1.009,.318,.19,.226],[.964,.336,.196,.258],[.921,.349,.202,.26]]
    function drape([y,w,d,gap],t,inside=0){
      const a=gap+(2*PI-2*gap)*t,f=clamp((1.135-y)*4.7)
      const pleat=f*(.009*cos(9*a+.55)+.006*sin(6*a))-.016*inside
      return [(w+pleat)*sin(a),y+f*(.083*sin(a)**2-.056*max(0,-cos(a))+.039*abs(sin(2*PI*t))**.54-.014*max(0,-cos(a))*cos(7*a+.35)),
        (d+pleat)*cos(a)]
    }
    const arc=rows(35,t=>t)
    sweep('cape',14,arc,(t,a,i,j)=>drape(profile[j<7?j:13-j],t,+(j>=7)))
    const edge=t=>profile.slice(1,-1).map(row=>[...drape(row,t),.006])
    stem('brass',5,[...edge(0),...arc.map(t=>[...drape(profile.at(-1),t),.008]),...edge(1).reverse()])
    loft('hood',18,[[.904,.022,.025,0,-.214],[.949,.101,.072,0,-.208],
      [1.018,.151,.108,0,-.18],[1.089,.17,.109,0,-.157],[1.124,.15,.08,0,-.156]],
      ([x,y,z])=>[x,y+1.5*x*x,z])
    stem('fold',8,rows(17,t=>{
      const u=2*t-1
      return [.181*u,1.041+.105*u*u,-.286+.146*u*u,.025+.01*cos(3*u)]
    }))
    for(const s of [-1,1]){
      const mirror=path=>path.map(([x,...r])=>[s*x,...r])
      stem('lining',9,mirror([[0,1.094,.153,.025],[.074,1.125,.13,.034],[.122,1.15,.072,.039],
        [.135,1.168,.002,.037],[.122,1.166,-.082,.036],[.089,1.14,-.159,.043],[0,1.119,-.182,.041]]))
      stem('fold',9,mirror([[.018,1.092,.161,.017],[.092,1.11,.147,.021],[.151,1.139,.1,.027],
        [.184,1.151,.024,.031],[.166,1.154,-.081,.033],[.107,1.134,-.171,.032],[0,1.105,-.209,.034]]))
      stem('brass',5,mirror([[.023,1.1,.171,.005],[.091,1.129,.161,.006],[.147,1.162,.117,.006],
        [.173,1.18,.029,.006],[.158,1.184,-.081,.006],[.099,1.165,-.171,.005],[0,1.136,-.216,.006]]))
      // Gold tendrils follow the slope of the lapels.
      const scroll=path=>stem('brass',5,path.map(([k,u,r=.005])=>{
        const i=Math.floor(k)
        const t=u/(arc.length-1)
        return drape(mix(profile[i],profile[i+1],k-i),s>0?t:1-t,-.26).concat(r)
      }))
      scroll([[5.84,.03],[5.34,.24],[4.93,.76],[4.62,1.23],[4.14,1.46],[3.86,1.35],
        [3.92,1.12],[4.2,1.11,.008]])
      scroll([[5.03,.65],[4.46,.38],[4.13,.44,.008]])
      scroll([[5.98,3.15,.006],[4.34,3.25,.006],[3.13,3.58,.008],[3.94,4.36,.006],[4.77,5.55,.006]])
    }
    bind('body')
    const clasp=1.09
    for(const s of [-1,1]){
      // Turn the silk back under the top fold to leave a visible loop.
      sweep('bow',8,rows(13,t=>t),(t,a)=>{
        const f=sin(PI*t),width=.011+.021*f
        return [s*(.012+.081*f+width*.44*cos(a)+s*.007*sin(a)*f),clasp-.036*f+.012*cos(PI*t)+width*cos(a),
          .211+.023*sin(2*PI*t)+.007*s*sin(a)*cos(PI*t)-.019*t]
      })
      sweep('tail',8,[[.018,1.089,.204,.011],[.03,1.043,.204,.018],[.039,.996,.207,.021],
        [.056,.952,.202,.023],[.052,.914,.184,.023]],([x,y,z,r],a,i)=>
        [s*(x+r*cos(a)),y+(i===4?.014*cos(a)+.013*abs(sin(a))+.009*s:0),z+.006*s*sin(a)+.007*cos(a)**2])
    }
    sweep('dial',20,[[.148,.026],[.235,.034],[.24,.031]],([z,r],a)=>[r*cos(a),clasp+r*sin(a),z])
    stem('brass',6,rows(21,t=>[.031*cos(2*PI*t),clasp+.031*sin(2*PI*t),.24,.005]))
    star(([x,y,z])=>[x,clasp+y,.248+z],.03,4)
    for(const s of [1,-1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.178,1.062,0])
      const arm=(tag,rows,count=8)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      joint('forearm'+side,[s*.266,.904,0],'arm'+side)
      arm('sleeve',[[.126,1.115,0,.052],[.153,1.084,0,.079],[.184,1.052,0,.082],
        [.225,.959,0,.067],[.257,.917,0,.067],[.285,.875,.004,.063],[.301,.845,.006,.059],
        [.343,.781,.019,.052],[.352,.768,.022,.048]],10)
      arm('wrist',[[.331,.8,.016,.052],[.338,.789,.018,.06],[.368,.743,.027,.052],[.374,.737,.03,.041]],10)
      arm('skin',[[.335,.795,.016,.045],
        [.365,.752,.026,.037],[.379,.731,.031,.038],[.397,.702,.034,.039,.052],
        [.408,.684,.035,.028,.051],[.415,.674,.036,.018,.041]],9)
      arm('skin',[[.391,.716,.049,.02],[.387,.698,.059,.025],[.38,.675,.07,.022],
        [.373,.646,.082,.016],[.372,.636,.082,.012],[.372,.631,.082,.005]],7)
      for(let i=0;i<4;i++){
        const z=-.003+.025*i,y=.575+.006*(i-2)**2,x=.462-.005*i
        arm('skin',[[x-.062,.706,z,.019,.014],[x-.032,.656,z,.023,.016],
          [x-.012,y+.038,z+.004,.018,.014],[x,y+.016,z+.008,.015,.013],
          [x,y+.006,z+.01,.012,.011],[x-.002,y,z+.01,.005,.005]],6)
      }
    }
    for(const s of [1,-1]){
      const side=s>0?'L':'R'
      joint('leg'+side,[s*.11,.65,0])
      joint('shin'+side,[s*.125,.352,.01],'leg'+side)
      const leg=(tag,profile)=>loft(tag,14,profile,([x,y,z])=>[x+s*(.112+.164*z),y,z])
      leg('pants',[[.146,.055,.062],[.215,.064,.07],[.304,.077,.082],[.364,.073,.08],[.415,.079,.086],
        [.54,.089,.095],[.689,.092,.099]])
      leg('sole',[[0,.071,.132,0,.047],[.012,.079,.139,0,.047],[.037,.078,.138,0,.047]])
      leg('boot',[[.029,.078,.137,0,.047],[.062,.078,.134,0,.046],[.091,.07,.109,0,.029],
        [.123,.062,.078,0,.008],[.155,.061,.066],[.194,.068,.075]])
      leg('strap',[[.131,.063,.076,0,.008],[.136,.068,.082,0,.008],[.169,.07,.078],[.175,.066,.074]])
      buckle(.163*s,.154,.064,.022,.017,.005,.72*s)
    }
    joint('head',[0,1.229,0])
    const portrait=new Set()
    sweep('face',40,[[1.226,.033,.048,0,.115],[1.234,.066,.091,0,.09],[1.253,.1,.124,0,.071],
      [1.279,.13,.152,0,.052],[1.303,.149,.165,0,.043],[1.331,.166,.178,0,.033],
      [1.339,.17,.18,0,.031],[1.347,.174,.181,0,.03],[1.360,.18,.183,0,.027],[1.385,.185,.187,0,.022],[1.403,.186,.189,0,.02],
      [1.420,.187,.192,0,.017],[1.442,.189,.195,0,.015],[1.468,.192,.195,0,.014],
      [1.500,.193,.196,0,.012],[1.561,.183,.183,0,.007],[1.618,.144,.139],[1.648,.074,.082]],
      ([y,width,depth,,offset=0],a)=>{
        const u=a-.52*sin(a),x=width*sin(u),z=offset+depth*cos(u)
        const cheek=.012*bell((abs(x)-.114)/.053)*bell((y-1.361)/.041)
        const eye=.011*bell((abs(x)-.083)/.048)*bell((y-1.415)/.031)
        const bridge=.023*bell(x/.019)*bell((y-1.365)/.055)
        const nose=bridge+.022*bell(x/.018)*bell((y-1.347)/.012)+.012*bell((abs(x)-.016)/.009)*bell((y-1.340)/.008)
        const lips=.009*bell(x/.052)*bell((y-1.300)/.016)
        const p=[x,y,z+clamp(9*z)*(cheek+eye+nose+lips)]
        if(z>.083&&y<1.56)portrait.add(p)
        return p
      })
    loft('hair',24,[[1.228,.107,.137],[1.279,.172,.193],[1.345,.206,.218],[1.446,.22,.231],
      [1.536,.215,.227],[1.625,.18,.199],[1.672,.119,.137],[1.697,.052,.069]],
      ([x,y,z],a,i)=>{
        const wave=.005*cos(11*a+14*y)
        return [x+wave*sin(a),y+max(0,cos(a))**1.45*[.31,.285,.25,.181,.115,.05,.013,0][i],
          z-.027+wave*cos(a)]
      })
    for(const s of [-1,1]){
      oval('ear',[s*.184,1.372,.035],[.04,.052,.043],10,5,
        ([x,y,z])=>[x+s*(.18*(y-1.370)-.014*bell((z-.041)/.024)*bell((y-1.375)/.032)),y,z+.46*(.184-s*x)])
    }
    // Round the lock paths with Catmull-Rom midpoints, including the taper.
    function lock(path,count=8) {
      const rows=[path[0]]
      for(let i=1;i<path.length;i++){
        const a=path[i-2]||path[i-1],d=path[i+1]||path[i]
        rows.push(path[i].map((v,j)=>(9*(path[i-1][j]+v)-a[j]-d[j])/16),path[i])
      }
      // Transport the highlight direction along each curl without changing axes.
      let across=[1,0,0]
      const frames=rows.map((p,i)=>{
        const axis=V.norm(V.sub(rows[i+1]||p,rows[i-1]||p))
        const up=V.norm(V.cross(axis,across))
        across=V.cross(up,axis)
        return {across,up}
      })
      stem({path:rows,frames},count,rows)
    }
    // The bob ends at the jaw, with lifted tips above the hood.
    for(const s of [-1,1]){
      for(let i=0;i<5;i++){
        const a=1.52+.361*i,h=1.251+.018*cos(3*i+s),bend=.02*sin(2*i+s)
        const curl=(u,y,r,w)=>[s*r*sin(a+u),y,r*cos(a+u)-.023,w]
        lock([curl(.13,1.613,.148,.046),curl(.05,1.52,.207,.059),curl(-.049,1.423+bend,.216,.057),
          curl(.044,1.347+bend,.229+bend*.48,.054),curl(.158,h+.04,.219,.04),curl(.094,h,.24,.019),
          curl(-.028,h+.021+bend*.5,.273+bend*.5,.002)],7)
      }
      lock([[s*.179,1.542,.09,.038],[s*.19,1.454,.101,.036],[s*.175,1.39,.107,.017],
        [s*.184,1.352,.107,.002]],7)
      lock([[s*.207,1.466,.038,.027],[s*.225,1.403,.054,.03],[s*.267,1.346,.05,.022],
        [s*.276,1.301,.043,.012],[s*.254,1.278,.047,.002]],6)
      if(s>0)lock([[.193,1.517,.102,.034],[.199,1.441,.117,.036],[.182,1.375,.117,.028],
        [.212,1.321,.116,.03],[.193,1.265,.126,.018],[.214,1.247,.12,.002]])
    }
    // Side part and feathered fringe.
    lock([[.065,1.614,.13,.042],[-.026,1.637,.151,.051],[-.121,1.58,.154,.049],
      [-.164,1.52,.145,.034],[-.194,1.483,.111,.015],[-.212,1.47,.058,.003]])
    lock([[.06,1.616,.156,.045],[-.011,1.601,.178,.051],[-.079,1.543,.193,.044],
      [-.131,1.504,.179,.025],[-.181,1.48,.151,.003]])
    lock([[.061,1.611,.17,.029],[.047,1.584,.19,.043],[.012,1.535,.21,.035],[-.069,1.476,.212,.002]])
    lock([[.053,1.619,.135,.042],[.116,1.593,.158,.056],[.169,1.527,.141,.045],
      [.205,1.477,.115,.035],[.237,1.449,.076,.019],[.252,1.465,.063,.003]])
    lock([[.062,1.604,.169,.022],[.077,1.576,.192,.026],[.063,1.524,.209,.023],[.017,1.48,.218,.002]])
    // A figure eight swaps the depth order of all three strands at each crossing.
    function braid(tag,path,steps,cycles,out){
      for(let i=0;i<3;i++){
        stem(tag,6,rows(steps,t=>{
          const f=t*(path.length-1),j=min(path.length-2,Math.floor(f))
          const [x,y,z,r]=mix(path[j],path[j+1],f-j)
          const phase=2*PI*(i/3+t*cycles),u=.63*r*sin(phase),v=.39*r*sin(2*phase)
          const [a,b,c]=out(t)
          const axis=V.norm(V.sub(path[j+1].slice(0,3),path[j].slice(0,3)))
          const across=V.norm(V.cross(axis,[a,b,c]))
          return [...V.mad(V.mad([x,y,z],across,u),[a,b,c],v),.59*r]
        }))
      }
    }
    braid('braid',[[.014,1.668,.074,.014],[-.057,1.667,.136,.025],[-.117,1.634,.177,.032],
      [-.164,1.586,.181,.034],[-.197,1.546,.155,.031],[-.213,1.501,.125,.025],
      [-.226,1.466,.034,.014]],29,1.55,t=>V.norm([-.85*t,.93-t,.72]))
    const pin=([x,y,z])=>[-.213+.817*x-.577*z,1.499+y,.142+.577*x+.817*z]
    for(const y of [-.011,.008])stem('brass',6,[[-.018,y+.007,.01],[.062,y-.023,.022]].map(p=>[...pin(p),.004]))
    star(p=>pin([p[0],p[1],p[2]+.023]),.036,5)
    const ink=[49,25,33],brass=[[201,143,54],[.055,.025,.003],1,.4,.38,.1]
    const freckles=Array.from({length:43},(_,i)=>[
      .149*sin(4.86*i+.7),1.367+.012*cos(i*1.83)-.009*sin(i*2.19),.0012+.0011*cos(2.93*i)**2])
    function paint(tag,[X,y,z],n,w,b,g) {
      const x=abs(X),a=atan2(X,z),up=n[1]
      let c,ao=1
      if(tag.path){
        let best=Infinity,u=0,t=0
        const path=tag.path
        for(let i=1;i<path.length;i++){
          const p=path[i-1],d=V.sub(path[i],p),r=V.sub([X,y,z],p)
          const f=clamp(V.dot(d,r)/V.dot(d,d)),v=V.mad(r,d,-f)
          const dist=V.dot(v,v)
          if(dist>=best)continue
          best=dist
          const a=tag.frames[i-1],b=tag.frames[i]
          u=atan2(V.dot(mix(a.up,b.up,f),v),V.dot(mix(a.across,b.across,f),v))
          t=(i-1+f)/(path.length-1)
        }
        const strand=7*u+1.2*t
        const sheen=bell((t-.38-.04*cos(strand))/.13)
        const light=.32+.12*n[1]+.169*cos(strand)+.065*cos(2*strand)+.29*sheen
        return [mix([64,46,42],[138,108,96],light),undefined,.86+.14*sin(t*PI),0,.56,.06]
      }
      switch(tag){
        case 'face':{
          c=mix([235,155,122],[255,201,166],(y-1.213)*8)
          c=mix(c,[248,124,115],.55*bell((x-.119)/.06)*bell((y-1.362)/.043))
          if(z>.09){
            const dx=x-.083,dy=y-1.414,u=dx/.048,v=(dy-.085*dx)/.027
            const r=hypot(u,v*(v<0?1.2:1))+.18*abs(u*v)
            c=mix(c,[181,92,69],.58*clamp((1.61-r)*1.56))
            const flick=u>.75&&u<1.36&&abs(v-.39-.82*(u-.94))<.41*(1.36-u)
            if((r<1.21&&r>.91&&v>-.035)||flick||r<1.08&&u>.81)c=ink
            else if(r<1.07&&v<0&&r>=1)c=[152,85,68]
            else if(r<1){
              const q=(dx+.003)/.023,l=(dy-.002)/.026,rim=hypot(q,l)
              c=mix([255,253,244],[201,163,152],v*.95)
              if(rim<1.06){
                c=mix([88,48,142],[184,126,232],.51-.61*l+.09*sin(22*atan2(q,l)))
                c=mix(c,[53,30,74],(rim-.8)*5)
                c=mix(c,[33,20,44],(.59-hypot(q,l-.045))*13)
                if(hypot(Math.sign(X)*q+.36,l-.35)<.217||hypot(Math.sign(X)*q-.4,l+.42)<.105)
                  return [[255,255,255],[.7,.75,.79],1,0,.17,0]
              }
              return [c,undefined,1,0,.24,0]
            }
            const brow=y-1.469+4.8*(dx-.009)**2-.08*dx
            if(abs(dx)<.054&&abs(brow)<(.0069-.058*dx)*clamp((.054-abs(dx))/.014))
              c=mix([55,32,30],[102,69,54],.45+.18*sin(620*dx+263*brow))
            const arc=1-(x/.061)**2,lip=y-1.312+.006*arc
            if(arc>0){
              const top=.008*arc+.003*bell((x-.017)/.01)
              c=mix(c,[202,91,81],clamp((top-lip)*450)*clamp((lip+.042*arc)*310))
              c=mix(c,[255,168,144],.85*bell((lip+.036*arc)/.004)*arc)
              if(lip<.002&&lip>-.031*arc-.001){
                c=[99,36,36]
                if(lip<-.002&&lip>-.014*arc)c=[255,251,243]
                if(lip<-.018-.92*x*x&&lip>-.029*arc)c=[234,115,105]
              }
            }
            if(hypot(x-.061,y-1.312)<.004)c=[113,45,39]
            c=mix(c,[240,137,105],.63*bell(x/.029)*bell((y-1.34)/.014))
            c=mix(c,[142,69,49],.86*bell((x-.014)/.005)*bell((y-1.338)/.003))
            if(y>1.345&&y<1.391)for(const [fx,fy,r] of freckles){
              c=mix(c,[152,78,46],.62*clamp((r+.0006-hypot(X-fx,y-fy))*900))
            }
            ao-=.21*bell(x/.026)*bell((y-1.331)/.009)
          }
          ao-=.28*clamp((y-1.467)*9)+.13*clamp((x-.129)*17)
          return [c,undefined,ao,0,.64,.09]
        }
        case 'ear':{
          const inset=hypot((x-.205)/.016,(y-1.376)/.032)
          c=mix([246,171,137],[171,78,60],.53*bell((inset-.73)/.27)+.19*bell(inset))
          return [c,undefined,1,0,.62,.12]
        }
        case 'skin':
          c=mix([249,189,151],[237,132,113],clamp((.767-y)*4))
          return [c,undefined,y>1.18?.79:1,0,.61,.13]
        case 'hair':case 'braid':{
          const strand=36*a+8*sin(10*y+1.9*a)+4*cos(15*y+a)
          const light=tag==='braid'?.62+.22*up+.14*n[2]:.25+.25*up+.14*sin(strand)+.09*cos(2*strand)
          c=mix([64,46,42],[138,108,96],light)
          return [c,undefined,tag==='hair'?1-.27*clamp((1.53-y)*6):1,0,.55,.16]
        }
        case 'brass':return brass
        case 'gold':return [mix([197,119,37],[255,232,128],.73+.53*up),[.15,.07,.009],1,.53,.25,.1]
        case 'dial':return [[35,65,83],undefined,.94,.28,.35,.04]
        case 'bow':case 'tail':
          c=mix([54,132,140],[124,202,208],.34+.29*up+.31*sin(188*x+32*y)+.14*w)
          return [c,undefined,.9-.33*clamp((.21-z)*53),0,.42,.1]
        case 'cape':case 'hood':case 'fold':case 'collar':case 'sleeve':
          c=mix([218,210,196],[245,240,228],.45+.24*up+.22*cos(9*a+.55)+.14*b+.11*w)
          if(tag==='sleeve')ao=.91-.27*clamp((y-.876)*8)-.18*bell((y-.79-.61*(x-.337))/.028)
          if(tag==='fold')ao=.87
          if(tag==='cape')ao=.84-.19*clamp((y-1.051)*12)-.17*bell(x/.108)
          if(tag==='hood')ao=.86-.3*bell((y-1.04-1.58*x*x)/.031)
          if(tag==='collar')ao=.88-.16*clamp((y-1.14)*12)
          break
        case 'lining':case 'bodice':case 'wrist':case 'belt':
          if(tag==='wrist'&&abs(y-.767-.64*(x-.354))>.024)return brass
          if(tag==='belt'&&abs(y-.809)>.023)return brass
          if(tag==='bodice'&&z>0&&x<.021)return [[245,234,208]]
          c=mix([22,30,58],[68,85,132],.47+.25*up+.19*cos(12*a)+.17*w)
          break
        case 'skirt':{
          const angle=atan2(X*.78,z+.012),d=y-hem(angle)
          c=mix([20,24,53],[73,89,140],.49+.33*cos(12*angle)+.091*b)
          ao=1-.31*clamp((y-.707)*13)
          const u=.25*(angle-Math.round(angle*12/PI)*PI/12),v=d-.055-.009*cos(12*angle)
          if(abs(d-.019)<.007||max(abs(u),abs(v))+2*min(abs(u),abs(v))<.015||hypot(abs(u)-.019,v)<.003)
            return brass
          break
        }
        case 'pants':c=[48,48,75];ao=1-.48*clamp((y-.385)*10);break
        case 'sole':c=y>.022?[81,52,50]:[35,27,38];break
        case 'strap':case 'boot':
          if(tag==='strap'&&abs(y-.153)>.015||tag==='boot'&&y>.186)return brass
          c=mix([32,28,51],[84,70,98],.53+.27*up+.12*b+.082*sin(83*y+21*z))
          if(tag==='boot')ao=1-.32*bell((y-.13)/.02)-.24*bell((y-.039)/.008)
          return [c,undefined,ao,0,.47,.2]
      }
      return [c,undefined,ao,0,.81,.26]
    }
    const mesh=finish('Acolyte Iris',options,paint)
    if(!options)return mesh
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
      for(const side of ['L','R'])pup.pose['arm'+side]={rot:[-.9*sin(phase),0,(side==='L'?1:-1)*sin(phase)]}
      pup.pose.head={rot:[1.6*sin(phase),4*sin(phase),0]}
      pup.pose.cloak={rot:[1.2*sin(phase),0,.45*sin(phase)]}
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
    // Blend along each limb, so a nearby hand cannot influence the skirt.
    // The arm coordinate follows the 33 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128]
    }
    function influence(name,[x,y,z]){
      if(name==='head')return 1
      if(name==='cloak')return clamp((.1-z)*6)*clamp((1.19-y)*6)
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind.endsWith('arm') ? .84*(py-y)+.54*(abs(x)-abs(px)):py-y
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
  return {id:'acolyte_iris',name:'Acolyte Iris',seed:66,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
