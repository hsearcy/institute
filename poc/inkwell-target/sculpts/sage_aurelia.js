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
    joint('body',[0,.81,0])
    const hem=a=>.425+.025*sin(a)**2+.092*max(0,cos(a))**55
    loft('coat',44,[[.425,.288,.215],[.445,.292,.217],[.526,.266,.203],[.68,.225,.174],
      [.788,.186,.147],[.906,.146,.119],[.972,.155,.126],[1.087,.191,.155],[1.151,.205,.145],
      [1.211,.193,.121],[1.247,.098,.087]],([x,y,z],a)=>{
        const f=clamp((.87-y)*2.4),r=1+f*(.041*cos(10*a)+.017*cos(16*a))
        return [x*r,y+f*(hem(a)-.425),z*r-.014*f]
      })
    loft('skin',16,[[1.196,.068,.068],[1.3,.068,.07],[1.378,.091,.093]])
    const collarTop=a=>1.311-.112*max(0,1-1.36*abs(a))
    loft('collar',36,[[1.179,.132,.126],[1.221,.111,.105],[1.285,.098,.095],[1.311,.101,.097]],
      ([x,y,z],a)=>[x,y+(collarTop(min(a,2*PI-a))-1.311)*clamp((y-1.179)/.132),z+.023*max(0,cos(a))**5])
    // The short mantle rises over each shoulder and gathers into the clasp.
    const mantleHem=a=>1.082+.082*sin(a)**2+.026*max(0,cos(a))**9
    loft('mantle',40,[[0,.296,.179],[.16,.297,.184],[.27,.28,.17],[.46,.268,.175],
      [.56,.243,.154],[.73,.213,.158],[.84,.18,.129],[1,.115,.111]],
      ([x,t,z],a)=>{
        const rise=1.254+.022*sin(a)**2
        return [x,mantleHem(a)*(1-t)+t*rise-.071*t*max(0,cos(a))**4,z+.014*cos(a)]
      })
    const clasp=1.151
    sweep('sun',24,[[.161,.047],[.202,.055],[.207,.052]],([z,r],a)=>[r*cos(a),clasp+r*sin(a),z])
    sweep('gold',24,[[.199,.87],[.209,1],[.217,.54]],([z,k],a,i,j)=>{
      const r=k*(j%2?.031:j%4?.061:.073)
      return [r*cos(a),clasp+r*sin(a),z]
    })
    stem('brass',6,rows(23,t=>[.031*cos(2*PI*t),clasp+.031*sin(2*PI*t),.217,.004]))
    oval('gold',[0,clasp,.215],[.026,.026,.021],16,6)
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.194,1.152,0])
      const arm=(tag,rows,count=8)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      joint('forearm'+side,[s*.302,.951,0],'arm'+side)
      arm('sleeve',[[.139,1.173,0,.055],[.184,1.152,0,.081],[.22,1.108,0,.081],
        [.26,1.026,0,.068],[.289,.966,0,.068],[.312,.934,0,.061],[.365,.84,.021,.056],
        [.391,.79,.034,.057]],14)
      arm('cuff',[[.358,.849,.018,.054],[.361,.838,.021,.069],[.382,.802,.032,.073],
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
        [x+s*(.114+.164*z-.051*max(0,y-.42)),y+(tag==='bootTop'?.01*s*sin(a)-.006*cos(a):0),z])
      leg('pants',[[.263,.072,.076],[.36,.083,.089],[.409,.077,.083],[.747,.072,.081]])
      leg('sole',[[0,.071,.132,0,.047],[.012,.079,.139,0,.047],[.042,.078,.138,0,.047]])
      leg('boot',[[.032,.077,.137,0,.047],[.064,.077,.134,0,.046],[.091,.07,.109,0,.029],
        [.126,.062,.078,0,.008],[.17,.058,.065],[.255,.071,.078],[.323,.081,.086]])
      leg('bootTop',[[.291,.078,.086],[.302,.094,.099],[.34,.097,.102],[.357,.087,.092]])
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
        const bridge=.018*bell(x/.022)*bell((y-1.455)/.055)
        const nose=bridge+.015*bell(x/.024)*bell((y-1.437)/.015)+.012*bell((abs(x)-.016)/.009)*bell((y-1.43)/.008)
        const lips=.009*bell(x/.052)*bell((y-1.39)/.016)
        const p=[x,y,z+clamp(9*z)*(cheek+eye+nose+lips)]
        if(z>.083)portrait.add(p)
        return p
      })
    loft('hair',32,[[1.333,.107,.137],[1.369,.172,.193],[1.435,.206,.218],[1.536,.22,.231],
      [1.626,.215,.227],[1.701,.18,.199],[1.752,.117,.132],[1.77,.044,.057]],
      ([x,y,z],a,i)=>{
        const wave=.009*cos(9*a+14*y)
        return [x+wave*sin(a),y+max(0,cos(a))**1.45*[.31,.285,.25,.181,.115,.05,.013,0][i],
          z-.027+wave*cos(a)]
      })
    for(const s of [-1,1]){
      oval('ear',[s*.184,1.462,.035],[.04,.052,.043],10,5,
        ([x,y,z])=>[x+s*(.18*(y-1.46)-.014*bell((z-.041)/.024)*bell((y-1.465)/.032)),y,z+.46*(.184-s*x)])
      const lift=s<0?0:.008
      stem('wave',12,[[.021,1.634,.175,.009],[.021+.009*s,1.663,.181,.021],
        [.02+.026*s,1.686,.179,.033],[.016+.048*s,1.693,.174,.042],
        [.015+.075*s,1.682,.17,.047],[.012+.1*s,1.652,.177,.044],
        [s*.143,1.598+lift,.165,.037],[s*.185,1.574+lift,.121,.035],
        [s*.208,1.569+lift,.055,.026],[s*.205,1.587,-.019,.005]])
      stem('wave',7,[[.021,1.641,.186,.003],[.021+s*.012,1.663,.2,.008],
        [.019+s*.032,1.678,.21,.011],[.015+s*.054,1.675,.216,.013],
        [.011+s*.085,1.645,.218,.014],[s*.142,1.59+lift,.196,.013],
        [s*.177,1.565+lift,.153,.009],[s*.204,1.548+lift,.111,.002]])
    }
    // Keep a dark layer behind the gaps between the separate curls.
    loft('hair',10,[[.99,.03,.022,0,-.306],[1.026,.09,.035,0,-.313],
      [1.074,.145,.048,0,-.303],[1.117,.169,.053,0,-.289],[1.18,.202,.062,0,-.27],
      [1.242,.197,.066,0,-.263],[1.302,.19,.068,0,-.244],[1.363,.185,.072,0,-.216],
      [1.425,.158,.082,0,-.192],[1.489,.109,.058,0,-.16]],
      ([x,y,z])=>[x+.013*sin(23*y),y,z+1.18*x*x])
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
    // Two locks wind together above each ear. A fine curl frames the cheek.
    for(const s of [-1,1]){
      lock([[.168,1.59,.125,.023],[.189,1.536,.105,.025],[.174,1.469,.114,.014],
        [.185,1.422,.126,.011],[.172,1.395,.134,.008],[.182,1.374,.145,.002]].map(([x,...p])=>[s*x,...p]))
      for(const k of [-1,1]){
        lock(rows(10,t=>{
          const a=1.06+2.12*t,r=.224+.017*k*sin(12*t)
          return [s*r*sin(a),1.57-.05*t+.019*k*cos(12*t),r*cos(a)-.018,.033-.008*t]
        }),7)
      }
      for(let i=0;i<5;i++){
        const a=1.78+.3*i,h=.936+.226*(1-i/4)**2+.055*sin(i*4+s)
        lock(rows(10,t=>{
          const curl=clamp((t-.78)/.22),phase=13*t+1.6*i+.64*s
          const angle=a+.117*sin(phase)+.14*t*t-.21*curl*curl
          const r=.191+.075*sin(PI*t*.8)+.021*cos(phase+2)+.036*curl-.067*bell(t/.096)
          const radius=(.063+.008*cos(11*t+i))*(1-.96*t**5)*(.53+.47*clamp(8*t))
          return [s*r*sin(angle),1.52+(h-1.52)*t+.052*curl**3,r*cos(angle)-.05-.069*t,radius]
        }),6)
      }
      lock([[.177,1.483,-.03,.046],[.205,1.39,-.044,.058],[.232,1.329,-.018,.047],
        [.244,1.298,.027,.039],[.287,1.262,.033,.026],[.315,1.295,.022,.002]].map(([x,...p])=>[s*x,...p]))
    }
    // The comb follows the swept lock at the left temple.
    const comb=(a,r,w,d=0)=>{
      const u=r*sin(a),v=r*cos(a)
      return [.171+.71*u+.704*d,1.595+v,.172-.704*u+.71*d,w]
    }
    stem('gold',8,rows(17,t=>comb(-.85+2.32*t,.088,.011)))
    stem('brass',6,rows(15,t=>comb(-.86+2.34*t,.075,.004,.004)))
    for(let i=0;i<11;i++){
      const a=-.78+.215*i
      stem('brass',5,[comb(a,.039,.0025,-.019),comb(a,.08,.004)])
    }
    for(let i=0;i<9;i++){
      const a=-.77+i*.267,r=.126+.015*(i%2)+.013*sin(i*PI/8)
      stem('gold',6,[comb(a,.088,.01),comb(a+.027,.104,.011),comb(a-.03,.115,.007),
        comb(a-.025,r-.008,.0045),comb(a+.022,r,.001)])
    }
    const ink=[44,22,18],brass=[[172,110,44],[.018,.008,.001],.92,.31,.45,.11]
    const gold=[[227,173,72],[.039,.017,.004],.89,.45,.31,.06]
    // A curling vine terminates in a pair of leaves.
    function scroll(u,v){
      const x=u-.025,y=v-.035,r=hypot(x,y),a=atan2(y,x)
      return abs(r-.013+.0027*a)<.0036 || r<.005 ||
        v<.035&&v>0&&abs(u-.003-.009*(1-v/.035)**2)<.0036 ||
        hypot((u-.033-.9*(v-.009))/.007,(v-.009)/.01)<1 ||
        hypot((u-.012-.63*(v-.054))/.006,(v-.054)/.012)<1
    }
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.027),up=n[1]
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
        const light=.36+.13*n[1]+.15*cos(strand)+.05*cos(2*strand)+.23*sheen+.12*cos(16*t+sin(u))
        return [mix([54,34,24],[132,90,62],light),undefined,.86+.14*sin(t*PI),0,.56,.06]
      }
      switch(tag){
        case 'face':{
          c=mix([176,118,86],[224,166,126],(y-1.328)*3.9)
          c=mix(c,[208,99,77],.59*bell((x-.119)/.06)*bell((y-1.452)/.043))
          if(z>.09){
            const dx=x-.078,dy=y-1.504,u=dx/.043,v=(dy-.101*dx)/.023
            const r=hypot(u,v*(v<0?1.2:1))+.18*abs(u*v)
            c=mix(c,[181,92,69],.58*clamp((1.61-r)*1.56))
            const flick=u>.75&&u<1.4&&abs(v-.27-.84*(u-.94))<.47*(1.4-u)
            if((r<1.29&&r>.90&&v>-.035)||flick||r<1.08&&u>.81)c=ink
            else if(r<1.07&&v<0&&r>=1)c=[152,85,68]
            else if(r<1){
              const q=(dx+.004)/.021,l=(dy-.002)/.023,rim=hypot(q,l)
              c=mix([255,253,244],[201,163,152],v*.95)
              if(rim<1.06){
                c=mix([95,46,8],[239,176,50],.51-.61*l+.09*sin(22*atan2(q,l)))
                c=mix(c,[68,32,10],(rim-.74)*4.1)
                c=mix(c,[39,20,10],(.57-hypot(q,l-.045))*13)
                if(hypot(Math.sign(X)*q+.36,l-.35)<.217||hypot(Math.sign(X)*q-.4,l+.42)<.105)
                  return [[255,255,255],[.7,.75,.79],1,0,.17,0]
              }
              return [c,undefined,1,0,.24,0]
            }
            const brow=y-1.558+4.8*(dx-.009)**2-.08*dx
            if(abs(dx)<.054&&abs(brow)<(.0085-.06*dx)*clamp((.054-abs(dx))/.014))
              c=mix([53,29,22],[97,55,33],.45+.18*sin(620*dx+263*brow))
            const lip=y-1.389-2.86*x*x
            if(x<.057){
              const arc=1-(x/.057)**2
              c=mix(c,[171,76,54],clamp((.016*arc-abs(lip+.003)+.003*bell((x-.016)/.009))*245))
              c=mix(c,[242,144,103],.62*bell((lip+.01)/.005)*arc)
              if(abs(lip+.001*cos(162*x))<.0021)c=[98,42,31]
            }
            c=mix(c,[121,52,45],clamp((.005-hypot(x-.055,y-1.398))*340))
            c=mix(c,[207,110,73],.58*bell(x/.029)*bell((y-1.43)/.014))
            c=mix(c,[104,47,30],.91*bell((x-.015)/.007)*bell((y-1.428)/.0035))
            ao-=.24*bell(x/.026)*bell((y-1.421)/.009)
          }
          ao-=.106+.28*clamp((y-1.557)*9)+.13*clamp((x-.129)*17)
          return [c,undefined,ao,0,.64,.09]
        }
        case 'ear':{
          const inset=hypot((x-.205)/.016,(y-1.466)/.032)
          c=mix([211,139,99],[143,68,46],.53*bell((inset-.73)/.27)+.19*bell(inset))
          return [c,undefined,.85,0,.62,.12]
        }
        case 'skin':
          c=mix([218,155,111],[191,111,76],clamp((.767-y)*4))
          return [c,undefined,y>1.18?.71:.86,0,.61,.13]
        case 'hair':case 'wave':{
          const strand=tag==='wave'?193*hypot(X-.019,y-1.522)+11*x:32*a+8*cos(19*y+2*a)
          c=mix([54,34,24],[132,90,62],.35+.16*up+.16*sin(strand+w)+.086*sin(2*strand+b))
          return [c,undefined,1,0,.57,.14]
        }
        case 'gold':return gold
        case 'brass':return brass
        case 'sun':return hypot(x,y-clasp)>.048?brass:[[92,42,18]]
        case 'mantle':case 'cape':{
          const cape=tag==='cape',t=(1.198-y)/.9
          const angle=atan2(.65*x,z)
          const edge=cape?min(capeWidth(t)-x,y-capeHem(x/.455)):y-mantleHem(angle)
          const u=cape?x:.24*angle
          if(edge<.009||abs(edge-.048)<.004)return gold
          if(edge<.05&&scroll(u%.056,(edge-.01)*1.7))return gold
          c=mix([146,74,38],[212,134,76],.32+.12*up+.17*w+.092*b+
            (cape?.18*cos(29*X-3*y):.31*cos(154*edge-5*angle-4*sin(3*angle))))
          ao=cape?1-.31*clamp(n[2]*2)-.25*clamp((y-1)*6):1-.32*bell(x/.056)
          return [c,undefined,ao*(cape?.96:.8),0,.6,.21]
        }
        case 'collar':case 'coat':case 'sleeve':case 'cuff':{
          const angle=atan2(.746*x,z+.014),d=y-hem(angle)
          if(tag==='collar'){
            const u=atan2(x,z-.022),v=collarTop(u)-y
            if(v<.01||scroll((.1*u)%.056,v-.013))return brass
            ao=.87
          }else if(tag==='coat'){
            const seam=x-.014-.29*max(0,.811-y)**1.58
            if(d<.013||abs(d-.085)<.004||z>0&&(abs(seam)<.005||abs(seam-.073)<.004))return brass
            if(scroll((angle*.26)%.059,d-.017)||z>0&&d>.092&&scroll(seam-.008,(y-.5)%.071))return brass
            ao=1-.27*clamp((y-1.044)*14)-.18*bell(x/.024)
          }else{
            const row=y-.52*(x-.37)
            if(tag==='cuff'){
              const u=atan2(x-.37+.52*(y-.822),z-.025)+PI
              if(row<.8||row>.844||scroll((u*.067)%.055,(row-.798)*1.46))return brass
            }else if(abs(row-1.179)<.008||abs(row-1.202)<.004)return brass
          }
          c=mix([214,205,188],[245,239,224],.42+.16*up+.21*w+.18*b+.41*cos(10*angle))
          break
        }
        case 'pants':c=[66,41,30];ao=1-.38*clamp((y-.38)*10);break
        case 'sole':c=y>.027?[99,57,38]:[39,24,21];break
        case 'strap':if(abs(y-.144)>.01)return brass
          c=[111,62,35];break
        case 'bootTop':if(y>.341||y<.307||abs(y-.326)+.33*abs(z-.089)<.012)return gold
          c=[116,61,32];break
        case 'boot':
          c=mix([69,33,23],[147,77,43],.59+.24*up+.08*b+.07*sin(86*y+13*z))
          ao=1-.35*clamp((y-.251)*18)-.22*bell((y-.122)/.016)
          return [c,undefined,ao,0,.47,.24]
      }
      return [c,undefined,ao*.79,0,.83,.28]
    }
    const mesh=finish('Sage Aurelia',options,paint)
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
    const order=['body','head','cloak','armL','forearmL','armR','forearmR','legL','shinL','legR','shinR']
    const anchors=order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      const parent=parts[joint.name].parent
      return {...joint,parent:parent ? order.indexOf(parent) : null}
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
        if(w>0)weights.push([order.indexOf(name),w])
        rest-=w
        name=parent
      }
      return weights
    })
    return model
  }
  return {id:'sage_aurelia',name:'Sage Aurelia',seed:62,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
