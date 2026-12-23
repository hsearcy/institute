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
    const hem=a=>.51+.04*sin(a)**2-.046*max(0,-cos(a))
    const drape=([x,y,z],a)=>{
      const f=clamp((.893-y)*2.7),r=1+f*(.027*cos(8*a)+.017*sin(5*a))
      return [x*r,y+f*(hem(a)-.51),z*r-.014*f]
    }
    joint('body',[0,.81,0])
    loft('coat',32,[[.51,.267,.193],[.568,.257,.19],[.739,.206,.158],[.827,.168,.13],
      [.898,.147,.119],[.965,.16,.131],[1.093,.195,.156],[1.161,.211,.139],
      [1.214,.193,.119],[1.245,.098,.088]],drape)
    loft('fur',36,[[.486,.261,.194],[.496,.281,.206],[.53,.279,.205],[.547,.259,.19]],
      ([x,y,z],a)=>drape([x,y+.005*sin(15*a),z],a))
    loft('skin',16,[[1.196,.068,.068],[1.3,.068,.07],[1.378,.091,.093]])
    loft('collar',24,[[1.194,.112,.112],[1.286,.095,.092],[1.296,.092,.09]],
      ([x,y,z],a)=>[x,y-.087*max(0,cos(a))**8,z+.047*max(0,cos(a))**6])
    for(const s of [-1,1]){
      stem('fur',9,[[.008,1.176,.138,.025],[.015,1.09,.154,.022],[.014,.973,.13,.021],
        [.013,.898,.119,.02],[.014,.83,.13,.022],[.028,.735,.158,.021],
        [.055,.62,.17,.022],[.092,.524,.166,.026],[.098,.504,.165,.016]].map(([x,...r])=>[x*s,...r]))
      const ruff=[[.005,1.182,.141,.03],[.079,1.206,.132,.041],[.156,1.244,.089,.06],
        [.188,1.271,.012,.068],[.163,1.286,-.084,.068],[.091,1.284,-.145,.061],[0,1.281,-.165,.057]]
      stem('fur',10,ruff.map(([x,...r])=>[s*x,...r]))
      for(let i=1;i<6;i++){
        const [x,y,z,r]=ruff[i]
        stem('fur',7,[[s*x,y,z,.8*r],[s*(x+.031),y+.008,z+.01,.82*r],
          [s*(x+.056),y+.021,z+.013,.58*r],[s*(x+.085),y+.041,z+.026,.002]])
      }
    }
    // Raised astrolabe with a graduated dial behind its openwork rings.
    const clasp=1.169
    sweep('dial',24,[[.15,.052],[.186,.062],[.194,.057]],([z,r],a)=>[r*cos(a),clasp+r*sin(a),z])
    for(const r of [.056,.035]){
      stem('brass',6,rows(23,t=>[r*cos(t*2*PI),clasp+r*sin(t*2*PI),.196,r>.04?.006:.004]))
    }
    for(const s of [-1,1]){
      const bar=s>0?.006:.003
      stem('brass',6,[[-.041,clasp-.041*s,.2,bar],[.041,clasp+.041*s,.2,bar]])
      stem('brass',5,[[s*.054,clasp,.18,.008],[s*.086,clasp,.159,.009]])
      for(const i of [-1,0,1])oval('brass',[s*(i?.074:.088),clasp+i*.012,.17],[.011,.011,.011],7,3)
    }
    oval('brass',[0,clasp,.202],[.014,.014,.011],7,6)
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.194,1.152,0])
      const arm=(tag,rows,count=8)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      joint('forearm'+side,[s*.302,.951,0],'arm'+side)
      arm('sleeve',[[.139,1.173,0,.055],[.184,1.152,0,.081],[.22,1.108,0,.081],
        [.26,1.026,0,.068],[.289,.966,0,.068],[.312,.934,0,.061],[.365,.84,.021,.056],
        [.391,.79,.034,.057]],14)
      arm('fur',[[.358,.849,.018,.054],[.361,.838,.021,.069],[.382,.802,.032,.073],
        [.397,.778,.037,.067],[.398,.773,.037,.045]],14)
      arm('skin',[[.383,.804,.03,.033],[.402,.766,.04,.032],[.42,.733,.045,.033,.046],
        [.433,.71,.05,.024,.044],[.438,.7,.052,.018,.035]],10)
      arm('skin',[[.413,.746,.065,.016],[.404,.717,.083,.019],[.4,.691,.092,.015],[.405,.677,.095,.007]])
      for(let i=0;i<4;i++){
        const z=.017+.022*i,y=.623+.005*(i-2)**2,x=.473-.003*i
        arm('skin',[[x-.048,.728,z,.014,.012],[x-.029,.687,z,.016,.013],
          [x-.008,y+.027,z+.005,.014,.011],[x-.005,y+.01,z+.009,.011],[x-.009,y,z+.01,.005]],7)
      }
      joint('leg'+side,[s*.097,.772,0])
      joint('shin'+side,[s*.111,.416,.008],'leg'+side)
      const leg=(tag,profile)=>loft(tag,14,profile,([x,y,z],a)=>
        [x+s*(.114+.164*z-.051*max(0,y-.42)),y+(tag==='fur'?.01*s*sin(a)-.006*cos(a):0),z])
      leg('pants',[[.263,.072,.076],[.36,.083,.089],[.409,.077,.083],[.458,.081,.091],
        [.578,.091,.096],[.78,.094,.099]])
      leg('sole',[[0,.071,.132,0,.047],[.012,.079,.139,0,.047],[.042,.078,.138,0,.047]])
      leg('boot',[[.032,.077,.137,0,.047],[.064,.077,.134,0,.046],[.091,.07,.109,0,.029],
        [.126,.062,.078,0,.008],[.17,.058,.065],[.255,.071,.078],[.323,.081,.086]])
      leg('fur',[[.291,.078,.086],[.302,.094,.099],[.34,.097,.102],[.357,.087,.092]])
      leg('strap',[[.126,.064,.082,0,.008],[.134,.067,.083,0,.008],[.155,.063,.073],[.16,.058,.068]])
    }
    joint('cloak',[0,1.16,-.129])
    const capeWidth=t=>.22+.37*t-.132*t*t
    const capeHem=u=>.298+.035*sin(.88*u*PI)**2-.067*u**10
    // Two stitched surfaces follow the same folds from the nape to the hem.
    const columns=25
    sweep('cape',columns*2,[1,.981,.912,.74,.51,.29,.13,0],(t,a,i,j)=>{
      const inner=j<columns,u=(inner?j:2*columns-1-j)*2/(columns-1)-1
      const fold=.036*cos(4*PI*u+.44*t)+.01*sin(7*PI*u-t)
      return [u*(capeWidth(t)-.038*clamp((t-.958)*24)),1.198*(1-t)+t*capeHem(abs(u)),
        -.17-.263*t*t+(.099+.2*t*t)*u*u+t*fold-.069*t*abs(u)**12+(inner?.018:-.018)]
    })
    joint('head',[0,1.34,0])
    const portrait=new Set()
    sweep('face',48,[[1.316,.033,.048,0,.115],[1.324,.066,.091,0,.09],[1.343,.1,.124,0,.071],
      [1.369,.13,.152,0,.052],[1.393,.149,.165,0,.043],[1.421,.166,.178,0,.033],
      [1.429,.17,.18,0,.031],[1.437,.174,.181,0,.03],[1.45,.18,.183,0,.027],[1.475,.185,.187,0,.022],[1.493,.186,.189,0,.02],
      [1.51,.187,.192,0,.017],[1.532,.189,.195,0,.015],[1.558,.192,.195,0,.014],
      [1.59,.193,.196,0,.012],[1.651,.183,.183,0,.007],[1.708,.144,.139],[1.738,.074,.082]],
      ([y,width,depth,,offset=0],a)=>{
        const u=a-.52*sin(a),x=width*sin(u),z=offset+depth*cos(u)
        const cheek=.012*bell((abs(x)-.114)/.053)*bell((y-1.451)/.041)
        const eye=.011*bell((abs(x)-.083)/.048)*bell((y-1.505)/.031)
        const bridge=.023*bell(x/.019)*bell((y-1.455)/.055)
        const nose=bridge+.022*bell(x/.018)*bell((y-1.437)/.012)+.012*bell((abs(x)-.016)/.009)*bell((y-1.43)/.008)
        const lips=.009*bell(x/.052)*bell((y-1.39)/.016)
        const p=[x,y,z+clamp(9*z)*(cheek+eye+nose+lips)]
        if(z>.083)portrait.add(p)
        return p
      })
    loft('hair',32,[[1.318,.107,.137],[1.369,.172,.193],[1.435,.206,.218],[1.536,.22,.231],
      [1.626,.215,.227],[1.701,.18,.199],[1.752,.117,.132],[1.77,.044,.057]],
      ([x,y,z],a,i)=>{
        const wave=.005*cos(11*a+14*y)
        return [x+wave*sin(a),y+max(0,cos(a))**1.45*[.31,.285,.25,.181,.115,.05,.013,0][i],
          z-.027+wave*cos(a)]
      })
    for(const s of [-1,1]){
      oval('ear',[s*.184,1.462,.035],[.04,.052,.043],10,5,
        ([x,y,z])=>[x+s*(.18*(y-1.46)-.014*bell((z-.041)/.024)*bell((y-1.465)/.032)),y,z+.46*(.184-s*x)])
      stem('lock',9,[[s*.167,1.627,.093,.042],[s*.189,1.55,.083,.033],
        [s*.178,1.501,.088,.018],[s*.174,1.465,.093,.002]])
      const lift=s<0?0:.025
      stem('wave',12,[[.021,1.64,.175,.009],[.021+.009*s,1.663,.181,.021],
        [.02+.026*s,1.686,.179,.033],[.016+.048*s,1.693,.174,.042],
        [.015+.075*s,1.682,.17,.047],[.012+.1*s,1.652,.177,.044],
        [s*.143,1.598+lift,.165,.037],[s*.185,1.574+lift,.121,.035],
        [s*.208,1.569+lift,.055,.026],[s*.205,1.587,-.019,.005]])
      stem('wave',7,[[.021,1.641,.186,.003],[.021+s*.012,1.663,.2,.008],
        [.019+s*.032,1.678,.21,.011],[.015+s*.054,1.675,.216,.013],
        [.011+s*.085,1.645,.218,.014],[s*.142,1.59+lift,.196,.013],
        [s*.177,1.565+lift,.153,.009],[s*.204,1.548+lift,.111,.002]])
    }
    // A figure eight swaps the depth order of all three strands at each crossing.
    function braid(tag,path,steps,cycles,out){
      for(let i=0;i<3;i++){
        stem(tag,8,rows(steps,t=>{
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
    function star(x,y,z,r,turn=0){
      sweep('gold',10,[[-.021,.34],[0,1],[.006,.57]],([d,k],a,i,j)=>{
        const u=k*r*(j%2?.45:1)
        return [x-u*sin(a)*cos(turn)+d*sin(turn),y+u*cos(a),z+u*sin(a)*sin(turn)+d*cos(turn)]
      })
    }
    braid('crown',[[.036,1.737,.061,.018],[-.039,1.749,.094,.036],[-.105,1.719,.128,.04],
      [-.166,1.668,.148,.042],[-.208,1.607,.117,.039],[-.216,1.565,.027,.034],
      [-.216,1.521,-.047,.032],[-.179,1.464,-.112,.03],[-.137,1.408,-.138,.019]],
      40,2.1,t=>[-sin(PI*t)*.87,.69*cos(PI*t),.56*cos(PI*t)])
    star(-.125,1.714,.181,.02,-.31)
    star(-.182,1.646,.184,.028,-.65)
    braid('plait',[[-.139,1.412,-.12,.043],[-.191,1.397,-.045,.056],[-.208,1.371,.045,.056],
      [-.208,1.349,.123,.056],[-.185,1.292,.181,.055],[-.157,1.231,.206,.051],
      [-.132,1.164,.213,.044],[-.121,1.098,.2,.03]],43,2.15,
      t=>[-cos(t*PI/2),0,sin(t*PI/2)])
    star(-.201,1.316,.233,.021,-.43)
    bind('body')
    star(-.158,1.233,.261,.024,-.22)
    star(-.127,1.152,.257,.018)
    stem('wrap',12,[[-.124,1.118,.205,.034],[-.12,1.111,.203,.037],
      [-.115,1.086,.199,.033],[-.113,1.08,.198,.026]])
    stem('plait',10,[[-.115,1.096,.199,.022],[-.112,1.065,.203,.031],[-.098,1.029,.211,.042],
      [-.088,.996,.219,.03],[-.089,.964,.219,.017],[-.105,.938,.206,.002]])
    const ink=[48,28,31],brass=[[207,160,74],[.035,.017,.003],1,.52,.34,.1]
    const gold=[[224,182,82],[.038,.019,.003],1,.32,.39,.09]
    const starMaps={
      coat:[[.06,1.11],[.104,1.074],[.146,1.101],[.134,1.018],[.083,.98],[.068,.911],
        [.112,.868],[.084,.797],[.145,.756],[.171,.692],[.105,.664],[.145,.756]],
      sleeve:[[.027,1.17],[-.033,1.107],[.013,1.066],[.052,1.096],[.013,1.066],
        [-.018,1.002],[-.066,.967],[-.007,.905],[.028,.929]],
      cape:[[0,1.095],[.082,1.048],[.151,1.086],[.191,1.008],[.136,.947],[.082,1.048],
        [.033,.894],[.087,.808],[.194,.772],[.247,.839],[.194,.772],[.23,.662],
        [.314,.584],[.235,.493],[.163,.535],[.23,.662],[.113,.626],[.046,.548],[0,.418]]
    }
    function constellation(chart,u,y){
      let line=false
      for(let i=0;i<chart.length;i++){
        const [a,b]=chart[i],x=abs(u-a),v=abs(y-b)
        if(i%3===0?max(x,v)+3*min(x,v)<.024:x*x+v*v<.000045)return gold
        if(!i)continue
        const dx=chart[i-1][0]-a,dy=chart[i-1][1]-b
        const t=clamp(((u-a)*dx+(y-b)*dy)/(dx*dx+dy*dy))
        if((u-a-t*dx)**2+(y-b-t*dy)**2<.000006)line=true
      }
      if(line)return [[194,158,95],undefined,1,.14,.51,.1]
    }
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.027),up=n[1]
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([226,148,121],[250,193,161],(y-1.303)*8)
          c=mix(c,[248,124,115],.55*bell((x-.119)/.06)*bell((y-1.452)/.043))
          if(z>.09){
            const dx=x-.083,dy=y-1.504,u=dx/.045,v=(dy-.101*dx)/.023
            const r=hypot(u,v*(v<0?1.2:1))+.18*abs(u*v)
            c=mix(c,[181,92,69],.58*clamp((1.61-r)*1.56))
            const flick=u>.75&&u<1.36&&abs(v-.39-.82*(u-.94))<.41*(1.36-u)
            if((r<1.24&&r>.91&&v>-.035)||flick||r<1.08&&u>.81)c=ink
            else if(r<1.07&&v<0&&r>=1)c=[152,85,68]
            else if(r<1){
              const q=(dx+.004)/.021,l=(dy-.002)/.023,rim=hypot(q,l)
              c=mix([255,253,244],[201,163,152],v*.95)
              if(rim<1.06){
                c=mix([32,61,102],[118,206,255],.51-.61*l+.09*sin(22*atan2(q,l)))
                c=mix(c,[28,42,64],(rim-.8)*5)
                c=mix(c,[17,26,43],(.59-hypot(q,l-.045))*13)
                if(hypot(Math.sign(X)*q+.36,l-.35)<.217||hypot(Math.sign(X)*q-.4,l+.42)<.105)
                  return [[255,255,255],[.7,.75,.79],1,0,.17,0]
              }
              return [c,undefined,1,0,.24,0]
            }
            const brow=y-1.558+4.8*(dx-.009)**2-.08*dx
            if(abs(dx)<.054&&abs(brow)<(.0075-.069*dx)*clamp((.054-abs(dx))/.014))
              c=mix([87,55,42],[168,132,84],.45+.18*sin(620*dx+263*brow))
            const lip=y-1.389-2.86*x*x
            if(x<.057){
              const arc=1-(x/.057)**2
              c=mix(c,[206,103,91],clamp((.015*arc-abs(lip+.004)+.003*bell((x-.016)/.009))*245))
              c=mix(c,[255,181,154],.81*bell((lip+.01)/.005)*arc)
              if(abs(lip+.001*cos(162*x))<.0026)c=[116,49,43]
            }
            c=mix(c,[121,52,45],clamp((.005-hypot(x-.055,y-1.398))*340))
            c=mix(c,[238,133,104],.58*bell(x/.029)*bell((y-1.43)/.014))
            c=mix(c,[142,69,49],.86*bell((x-.014)/.005)*bell((y-1.428)/.003))
            ao-=.21*bell(x/.026)*bell((y-1.421)/.009)
          }
          ao-=.28*clamp((y-1.557)*9)+.13*clamp((x-.129)*17)
          return [c,undefined,ao,0,.64,.09]
        }
        case 'ear':{
          const inset=hypot((x-.205)/.016,(y-1.466)/.032)
          c=mix([246,171,137],[171,78,60],.53*bell((inset-.73)/.27)+.19*bell(inset))
          return [c,undefined,1,0,.62,.12]
        }
        case 'skin':
          c=mix([249,189,151],[237,132,113],clamp((.767-y)*4))
          return [c,undefined,y>1.18?.79:1,0,.61,.13]
        case 'wave':case 'lock':case 'hair':case 'crown':case 'plait':{
          const strand=tag==='wave'?192*hypot(X-.017,y-1.528)+12*x:
            tag==='plait'?202*x+55*y+2.8*sin(72*y+15*x):36*a+8*sin(10*y+1.9*a)+4*cos(15*y+a)
          const glint=bell((y-1.63+.054*sin(a*4))/.029)
          c=mix([134,117,99],[242,232,212],.56+.09*up+.113*sin(strand+w)+.066*sin(2*strand+b)+.14*glint)
          if(tag==='crown'||tag==='plait')ao=.72+.25*abs(n[2])+.093*sin(89*y+3*sin(35*x+18*y))
          if(tag==='hair')ao=.99-.31*clamp((1.56-y)*5)
          return [c,undefined,ao,0,.54,.17]
        }
        case 'gold':return gold
        case 'brass':return brass
        case 'dial':{
          const r=hypot(x,y-clasp)
          const angle=atan2(X,y-clasp)
          if(abs(r-.021)<.003||abs(sin(14*angle))<.26&&r>.037||abs(sin(5*angle))<.25&&r<.032)return brass
          return [[87,55,36],undefined,.93,.31,.46,.08]
        }
        case 'wrap':return cos(506*(y-.26*X))>.05?brass:[[95,55,31]]
        case 'fur':{
          const tuft=sin(173*X+61*z+44*y+3*w)+.65*cos(128*y+4*b+194*z)
          c=mix([159,149,144],[253,248,237],.7+.054*up+.19*tuft+.17*b)
          return [c,undefined,1,0,.9,.4]
        }
        case 'collar':case 'coat':case 'sleeve':case 'cape':{
          if(tag==='collar'&&z>.065&&abs(y-1.208-1.69*x)<.006)return brass
          const edge=tag==='cape'?min(capeWidth((1.198-y)/.9)-x,y-capeHem(x/.452)):
            tag==='coat'?y-hem(a)-.047:tag==='sleeve'?y-.836-.53*(x-.37):1.294-y-.087*max(0,cos(a))**8
          if(abs(edge-.019)<.004||tag==='coat'&&z>0&&abs(x-.046-.182*max(0,.826-y))<.0035)return brass
          const u=tag==='sleeve'?x-.194-.53*(1.152-y):x
          if(starMaps[tag]&&edge>.026){
            const mark=constellation(starMaps[tag],u,y)
            if(mark)return mark
            if(sin(113*u+47*y)*cos(81*y-33*u)>.979)return gold
          }
          c=mix([27,40,67],[66,90,129],.44+.2*up+.14*w+.09*b+.13*sin(65*X+7*y+13*z)+.13*cos(29*z-4*y))
          if(tag==='cape')ao=1-.33*clamp(n[2]*2)-.24*clamp((y-1)*6)
          if(tag==='coat')ao=1-.29*clamp((y-1.09)*8)-.32*bell(x/.05)
          break
        }
        case 'pants':c=[39,46,68];ao=1-.38*clamp((y-.43)*10);break
        case 'sole':c=y>.027?[99,66,50]:[33,29,37];break
        case 'strap':if(abs(y-.144)>.011)return brass
          c=[107,68,49];break
        case 'boot':
          c=mix([34,34,47],[82,86,103],.47+.24*up+.08*b+.07*sin(86*y+13*z))
          ao=1-.38*clamp((y-.251)*18)-.22*bell((y-.122)/.016)
          return [c,undefined,ao,0,.47,.24]
      }
      return [c,undefined,ao,0,.83,.28]
    }
    const mesh=finish('Warden Astrid',options,paint)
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
      for(const s of [-1,1])pup.pose[s>0?'armL':'armR']={rot:[0,0,s*1.1*sin(phase)]}
      pup.pose.head={rot:[1.6*sin(phase),2.6*sin(phase),0]}
      pup.pose.cloak={rot:[1.6*sin(phase),0,.8*sin(phase)]}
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
    // Blend along each limb, so a nearby hand cannot influence the coat.
    // The arm coordinate follows the 28 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      head:[-.102,.041],cloak:[-.015,.134]
    }
    function influence(name,[x,y]){
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind==='head'?y-py:
        kind.endsWith('arm') ? .88*(py-y)+.47*(abs(x)-abs(px)):py-y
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
        if(w>0)weights.push([puppet.order.indexOf(name),w])
        rest-=w
        name=parent
      }
      return weights
    })
    return model
  }
  return {id:'warden_astrid',name:'Warden Astrid',seed:43,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
