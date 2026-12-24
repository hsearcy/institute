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
    const hem=a=>.452+.016*sin(a)**2-.012*max(0,-cos(a))
    joint('body',[0,.81,0])
    loft('coat',36,[[.452,.279,.202],[.47,.28,.204],[.562,.261,.191],[.716,.216,.167],
      [.823,.183,.14],[.9,.158,.123],[.965,.161,.132],[1.065,.194,.156],[1.124,.211,.154],
      [1.17,.214,.14],[1.214,.193,.119],[1.245,.103,.09]],([x,y,z],a)=>{
        const f=clamp((.893-y)*2.7),r=1+f*(.036*cos(10*a)+.014*sin(5*a))
        return [x*r,y+f*(hem(a)-.452),z*r-.014*f]
      })
    loft('skin',16,[[1.196,.068,.068],[1.3,.068,.07],[1.378,.091,.093]])
    const collarTop=x=>1.322-.094*max(0,1-x/.054)
    loft('collar',32,[[1.134,.146,.16],[1.193,.137,.146],[1.251,.112,.119],
      [1.322,.099,.103],[1.315,.081,.083]],([x,y,z],a,i)=>
        [x,y+(z>0?(collarTop(abs(x))-1.322)*[0,.19,.52,1,1][i]:0),z])
    // Turn the mantle under at its hem. Both surfaces tuck into the collar.
    const fall=a=>.143*max(0,cos(a))**2+.089*max(0,-cos(a))**2+.033*sin(a)**6
    const shoulder=a=>1.202-fall(a)
    bind('mantle')
    sweep('shawl',48,[[.09,.086,1.25,.6],[.186,.143,1.224,.76],[.261,.174,1.195,.96],
      [.277,.187,1.193,1],[.285,.194,1.202,1],[.276,.19,1.224,.95],
      [.235,.177,1.246,.91],[.161,.15,1.266,.74],[.117,.127,1.279,.62],
      [.086,.091,1.274,.59]],([w,d,y,k],a)=>[w*sin(a),y-k*fall(a),d*cos(a)-.027*max(0,-cos(a))**2])
    bind('body')
    function crescent(y,z,k){
      const point=(x,h,d,r)=>[k*x,y+k*h,z+k*(d-.16*h),k*r]
      stem('gold',10,rows(21,t=>{
        const a=.29*PI+1.42*PI*t,r=.043-.009*sin(PI*t)
        return point(r*cos(a),r*sin(a),0,.002+.014*sin(PI*t))
      }))
      stem('brass',8,[point(-.069,0,0,.005),point(.069,0,0,.005)])
      for(const s of [-1,1]){
        stem('brass',6,[point(.059*s,0,0,.008),point(.055*s,.009,-.05,.007)])
        oval('gold',point(.063*s,0,0),[.009*k,.009*k,.009*k],8,4)
      }
      oval('gold',point(.003,0,.004),[.012*k,.012*k,.011*k],10,5)
    }
    crescent(1.092,.203,1)
    crescent(1.207,.153,.55)
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.194,1.152,0])
      const arm=(tag,rows,count=8)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      joint('forearm'+side,[s*.302,.951,0],'arm'+side)
      arm('sleeve',[[.139,1.173,0,.055],[.184,1.152,0,.081],[.22,1.108,0,.081],
        [.26,1.026,0,.068],[.289,.966,0,.068],[.312,.934,0,.061],[.365,.84,.021,.056],
        [.391,.79,.034,.057]],13)
      arm('cuff',[[.358,.849,.018,.054],[.361,.838,.021,.065],[.382,.802,.032,.063],
        [.397,.778,.037,.06],[.398,.773,.037,.045]],14)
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
      const leg=(tag,profile)=>loft(tag,12,profile,([x,y,z])=>
        [x+s*(.108+.14*z-.062*max(0,y-.42)),y,z])
      leg('pants',[[.142,.061,.067],[.263,.074,.08],[.338,.077,.081],[.408,.07,.076],
        [.478,.075,.083],[.578,.083,.092],[.78,.087,.098]])
      leg('sole',[[0,.057,.059,0,-.03],[.024,.061,.06,0,-.03]])
      leg('sole',[[0,.065,.067,0,.104],[.017,.074,.08,0,.102],[.025,.077,.137,0,.047],
        [.039,.078,.137,0,.047]])
      leg('boot',[[.032,.077,.137,0,.047],[.064,.077,.134,0,.046],[.091,.07,.109,0,.029],
        [.126,.062,.078,0,.008],[.157,.06,.068],[.205,.069,.076]])
      leg('strap',[[.158,.061,.069],[.164,.067,.074],[.192,.073,.08],[.2,.07,.077]])
    }
    joint('cloak',[0,1.16,-.129])
    const capeWidth=t=>.204+.288*t-.104*t*t
    const capeHem=u=>.308+.023*cos(PI*u)-.022*u**8
    // Two stitched surfaces follow the same folds from the nape to the hem.
    const columns=21
    sweep('cape',columns*2,[1,.981,.912,.74,.51,.29,.13,0],(t,a,i,j)=>{
      const inner=j<columns,u=(inner?j:2*columns-1-j)*2/(columns-1)-1
      const fold=.036*cos(4*PI*u+.44*t)+.01*sin(7*PI*u-t)
      return [u*(capeWidth(t)-.011*clamp((t-.958)*24)),1.173*(1-t)+t*capeHem(abs(u)),
        -.148-.17*t-.068*t*t+(.087+.135*t*t)*u*u+t*fold-.069*t*abs(u)**12+(inner?.018:-.018)]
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
        const eye=.006*bell((abs(x)-.073)/.048)*bell((y-1.505)/.031)
        const bridge=.026*bell(x/.022)*bell((y-1.455)/.055)
        const nose=bridge+.018*bell(x/.026)*bell((y-1.439)/.018)+.015*bell((abs(x)-.021)/.012)*bell((y-1.43)/.008)
        const lips=.006*bell(x/.052)*bell((y-1.39)/.016)
        const p=[x,y,z+clamp(9*z)*(cheek+eye+nose+lips)]
        if(z>.083)portrait.add(p)
        return p
      })
    loft('hair',32,[[1.328,.097,.123],[1.36,.163,.184],[1.435,.206,.218],[1.536,.22,.231],
      [1.626,.215,.227],[1.701,.18,.199],[1.752,.117,.132],[1.77,.044,.057]],
      ([x,y,z],a,i)=>{
        const wave=.005*cos(11*a+14*y)
        return [x+wave*sin(a),y+max(0,cos(a))**1.45*[.3,.294,.25,.181,.115,.05,.013,0][i],
          z-.03+wave*cos(a)]
      })
    for(const s of [-1,1]){
      oval('ear',[s*.184,1.462,.035],[.039,.053,.046],10,5,
        ([x,y,z])=>[x+s*(.18*(y-1.46)-.014*bell((z-.041)/.024)*bell((y-1.465)/.032)),y,z+.46*(.184-s*x)])
      stem('lock',9,[[s*.167,1.627,.093,.042],[s*.18,1.55,.078,.032],
        [s*.173,1.501,.082,.015],[s*.169,1.46,.091,.002]])
      const strand=(tag,path,n=9)=>stem(tag,n,path.map(([x,...r])=>[s*x,...r]))
      const h=.006*s
      strand('wave',[[0,1.633,.18,.009],[.012,1.66,.186,.017],[.031,1.675,.179,.029],
        [.061,1.68,.172,.041],[.091,1.664+h,.166,.044],[.127,1.616+h,.164,.037],
        [.166,1.579+h,.135,.032],[.197,1.561+h,.094,.032],[.207,1.568,.032,.019],
        [.193,1.579,-.022,.004]],12)
      strand('wave',[[.001,1.635,.184,.003],[.016,1.657,.205,.009],[.044,1.662,.214,.012],
        [.073,1.645,.213,.013],[.109,1.598+h,.199,.014],[.149,1.567+h,.164,.012],
        [.187,1.554+h,.127,.007],[.21,1.562,.072,.002]],7)
      sweep('rim',6,rows(29,t=>PI*((s<0?1:0)+2*t)),(t,a)=>{
        const r=.056+.0043*cos(a),x=s*.074+r*cos(t)
        return [x,1.493+r*sin(t),.219-.225*(abs(x)-.074)-.0043*sin(a)]
      })
      strand('brass',[[.13,1.493,.206,.006],[.155,1.495,.197,.005],
        [.194,1.503,.119,.004],[.207,1.508,.069,.004],[.207,1.498,.03,.004],[.204,1.48,.019,.003]],7)
    }
    stem('brass',7,[[-.019,1.497,.232,.0045],[-.011,1.504,.225,.0045],[0,1.507,.2225,.0045],
      [.011,1.504,.225,.0045],[.019,1.497,.232,.0045]])
    // A figure eight swaps the depth order of all three strands at each crossing.
    function braid(tag,path,steps,cycles,out){
      for(let i=0;i<3;i++){
        stem(tag,7,rows(steps,t=>{
          const f=t*(path.length-1),j=min(path.length-2,Math.floor(f))
          const [x,y,z,r]=mix(path[j],path[j+1],f-j)
          const phase=2*PI*(i/3+t*cycles),u=.68*r*sin(phase),v=.435*r*sin(2*phase)
          const [a,b,c]=out(t)
          const axis=V.norm(V.sub(path[j+1].slice(0,3),path[j].slice(0,3)))
          const across=V.norm(V.cross(axis,[a,b,c]))
          return [...V.mad(V.mad([x,y,z],across,u),[a,b,c],v),.59*r]
        }))
      }
    }
    braid('crown',[[-.135,1.418,-.147,.013],[-.195,1.483,-.095,.023],[-.219,1.533,-.025,.026],
      [-.221,1.557,.067,.03],[-.193,1.622,.129,.032],[-.147,1.688,.15,.033],
      [-.079,1.728,.155,.033],[0,1.743,.151,.032],[.079,1.728,.155,.033],
      [.147,1.688,.15,.033],[.193,1.622,.129,.032],[.221,1.557,.067,.03],
      [.219,1.533,-.025,.026],[.195,1.483,-.095,.023],[.135,1.418,-.147,.013]],
      65,4.4,t=>[sin((t-.5)*PI*1.27),.58*cos((t-.5)*PI*1.27),.81*cos((t-.5)*PI*1.27)])
    oval('bun',[0,1.389,-.234],[.155,.1,.121],16,8,([x,y,z],a)=>{
      const lobe=.007*sin(9*a+27*(y-1.39))
      return [x+lobe*sin(a),y+.004*cos(8*a),z+lobe*cos(a)]
    })
    stem('coil',8,rows(46,t=>{
      const a=4.7*PI*t,r=.12*(1-t)+.009
      return [.99*r*cos(a),1.389+.71*r*sin(a),-.347+.057*(1-t)**2,.014+.024*(1-t)]
    }))
    const ink=[48,28,31],brass=[[186,132,57],[.022,.01,.002],.95,.52,.34,.1]
    const gold=[[224,182,82],[.038,.019,.003],1,.32,.39,.09]
    const starMaps={
      shawl:[[.053,.052],[.089,.082],[.126,.046],[.178,.067],[.221,.04],[.245,.063],
        [.306,.044],[.361,.058],[.411,.036],[.478,.071],[.537,.046],[.59,.084],[.649,.054],[.71,.088]],
      coat:[[.06,1.11],[.104,1.074],[.146,1.101],[.134,1.018],[.083,.98],[.068,.911],
        [.112,.868],[.084,.797],[.145,.756],[.171,.692],[.105,.664],[.089,.573],[.171,.537],[.194,.607]],
      sleeve:[[.027,1.17],[-.033,1.107],[.013,1.066],[.052,1.096],[.013,1.066],
        [-.018,1.002],[-.066,.967],[-.007,.905],[.028,.929]],
      cape:[[0,1.095],[.082,1.048],[.151,1.086],[.191,1.008],[.136,.947],[.082,1.048],
        [.033,.894],[.087,.808],[.194,.772],[.247,.839],[.194,.772],[.23,.662],
        [.314,.584],[.235,.493],[.163,.535],[.23,.662],[.113,.626],[.046,.548],[0,.418]]
    }
    function constellation(chart,u,y,thread=gold){
      let line=false
      for(let i=0;i<chart.length;i++){
        const [a,b]=chart[i],x=abs(u-a),v=abs(y-b)
        if(i%3===0?max(x,v)+2.35*min(x,v)<.017:x*x+v*v<.000027)return thread
        if(!i)continue
        const dx=chart[i-1][0]-a,dy=chart[i-1][1]-b
        const t=clamp(((u-a)*dx+(y-b)*dy)/(dx*dx+dy*dy))
        if((u-a-t*dx)**2+(y-b-t*dy)**2<.0000035)line=true
      }
      if(line)return chart===starMaps.shawl?thread: [[194,158,95],undefined,1,.14,.51,.1]
    }
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.027),up=n[1]
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([226,148,121],[250,193,161],(y-1.303)*8)
          c=mix(c,[248,124,115],.44*bell((x-.119)/.06)*bell((y-1.452)/.043))
          if(z>.09){
            const dx=x-.074,dy=y-1.504,u=dx/.04,v=(dy-.053*dx)/.019
            const r=hypot(u,v*(v<0?1.2:1))+.18*abs(u*v)
            c=mix(c,[181,92,69],.58*clamp((1.61-r)*1.56))
            const flick=u>.75&&u<1.36&&abs(v-.39-.82*(u-.94))<.41*(1.36-u)
            if((r<1.24&&r>.91&&v>-.035)||flick||r<1.08&&u>.81)c=ink
            else if(r<1.07&&v<0&&r>=1)c=[152,85,68]
            else if(r<1){
              const q=(dx+.003)/.018,l=(dy-.001)/.019,rim=hypot(q,l)
              c=mix([255,253,244],[201,163,152],v*.95)
              if(rim<1.06){
                c=mix([67,34,19],[231,170,71],.51-.61*l+.09*sin(22*atan2(q,l)))
                c=mix(c,[61,34,22],(rim-.8)*5)
                c=mix(c,[36,19,15],(.59-hypot(q,l-.045))*13)
                if(hypot(Math.sign(X)*q+.36,l-.35)<.248||hypot(Math.sign(X)*q-.4,l+.42)<.105)
                  return [[255,255,255],[.7,.75,.79],1,0,.17,0]
              }
              return [c,undefined,1,0,.24,0]
            }
            const brow=y-1.568+4.7*(dx-.004)**2+.046*dx
            if(abs(dx)<.054&&abs(brow)<(.0066-.044*dx)*clamp((.054-abs(dx))/.014))
              c=mix([78,65,62],[182,174,158],.46+.12*sin(620*dx+263*brow))
            const lip=y-1.386-4.8*x*x
            if(x<.057){
              const arc=1-(x/.057)**2
              c=mix(c,[186,96,76],clamp((.013*arc-abs(lip+.004)+.003*bell((x-.016)/.009))*245))
              c=mix(c,[255,181,154],.81*bell((lip+.01)/.005)*arc)
              if(abs(lip+.001*cos(162*x))<.0023)c=[105,50,40]
            }
            c=mix(c,[121,52,45],clamp((.005-hypot(x-.055,y-1.401))*340))
            c=mix(c,[238,133,104],.58*bell(x/.029)*bell((y-1.43)/.014))
            c=mix(c,[142,69,49],.86*bell((x-.019)/.007)*bell((y-1.426)/.003))
            const fold=y-1.596+.71*x*x+.0015*cos(91*x)
            const age=.26*(bell(fold/.0026)+bell((fold-.017)/.0024))*bell(x/.077)
              +.42*bell((r-1.57)/.12)*bell(dx/.04)
              +.46*bell((x-.069+.55*(y-1.389)+14*(y-1.389)**2)/.004)*bell((y-1.4)/.026)
              +.39*bell((dy+.01+.53*(dx-.046))/.0026)*bell((dx-.054)/.014)
              +.29*bell((dy+.004+.15*(dx-.046))/.0023)*bell((dx-.057)/.019)
            c=mix(c,[142,70,49],age)
            c=mix(c,[166,84,52],.32*bell((dy+.03-3.1*dx*dx)/.003)*bell(dx/.032))
            c=mix(c,[163,88,61],.24*bell((x-.082+.46*(y-1.392))/.004)*bell((y-1.386)/.021))
            ao-=.17*bell(x/.026)*bell((y-1.421)/.009)
          }
          ao-=.061+.28*clamp((y-1.557)*9)+.13*clamp((x-.129)*17)
          return [c,undefined,ao,0,.64,.09]
        }
        case 'ear':{
          const inset=hypot((x-.197)/.017,(y-1.466)/.032)
          c=mix([246,171,137],[171,78,60],.53*bell((inset-.73)/.27)+.19*bell(inset))
          return [c,undefined,1,0,.62,.12]
        }
        case 'skin':
          c=mix([249,189,151],[237,132,113],clamp((.767-y)*4))
          return [c,undefined,y>1.18?.79:1,0,.61,.13]
        case 'wave':case 'lock':case 'hair':case 'crown':case 'bun':case 'coil':{
          const strand=tag==='wave'?212*hypot(X,y-1.527)+9*x:
            tag==='bun'||tag==='coil'?228*hypot(x,1.28*(y-1.389))+2*atan2(X,y-1.389):
            tag==='crown'?159*z+4*cos(47*x+19*y):36*a+7*sin(10*y+1.9*a)+4*cos(15*y+a)
          const glint=bell((y-1.63+.054*sin(a*4))/.029)
          c=mix([175,180,188],[246,245,242],.5+.26*sin(strand+w)+.19*sin(2*strand+b)+.15*glint)
          if(tag==='crown'||tag==='coil')ao=.66+.28*abs(n[2])+.07*sin(89*y+3*sin(35*x+18*y))
          if(tag==='hair')ao=.96-.25*clamp((1.56-y)*5)
          return [c,undefined,ao*(.93-.255*max(0,up)),0,.54,.17]
        }
        case 'gold':{
          const h=y-(y>1.16?1.207:1.092)
          const etch=cos(36*atan2(X,h))
          return [[181,127,52],brass[1],.85+.18*etch,.57,.36,.1]
        }
        case 'rim':return [[139,94,50],[.014,.006,.001],.96,.68,.32,.05]
        case 'brass':return brass
        case 'shawl':{
          const depth=z+.027*max(0,-z/.221)**2,angle=atan2(x/.285,depth/.194)
          const d=y-shoulder(angle)+.09*(1-hypot(x/.285,depth/.194))
          const thread=[[154,105,45],undefined,.9,.31,.47,.1]
          if(abs(d-.012)<.004||abs(d-.027)<.0025)return thread
          const mark=constellation(starMaps.shawl,.227*angle,d,thread)
          if(mark)return mark
          c=mix([228,220,202],[248,243,230],.55+.24*sin(angle*16)+.19*b+.1*w)
          ao=.9-.245*max(0,up)-.22*bell(d/.009)-.23*bell(x/.049)*clamp(z*9)
          break
        }
        case 'collar':case 'coat':case 'sleeve':case 'cape':case 'cuff':{
          if(tag==='collar'){
            const edge=(z>0?collarTop(x):1.322)-y
            if(edge<-.009)return [[228,159,125],undefined,.88]
            if(edge<.012||z>0&&x<.005)return brass
          }
          if(tag==='coat'&&z>0){
            const d=x-.009-.052*max(0,1.116-y)
            if(d<0)return [[83,51,39],undefined,.87]
            if(d<.005||abs(d-.025)<.004)return brass
            if(d<.022)return [[242,232,210]]
          }
          const edge=tag==='cape'?min(capeWidth((1.173-y)/.87)-x,y-capeHem(x/.388)):
            tag==='coat'?y-hem(a):tag==='cuff'?y-.773-.53*(x-.398):1
          if(abs(edge-.017)<.005||abs(edge-.034)<.0028)return brass
          const u=tag==='sleeve'?x-.194-.53*(1.152-y):x
          if(starMaps[tag]&&edge>.044){
            const mark=constellation(starMaps[tag],u,y)
            if(mark)return mark
            if(sin(113*u+47*y)*cos(81*y-33*u)>.964)return gold
          }
          c=mix([30,44,72],[54,74,110],.41+.23*up+.16*w+.11*b+.15*sin(65*X+7*y+13*z)+.17*cos(29*z-4*y))
          if(tag==='cape')ao=1-.33*clamp(n[2]*2)-.24*clamp((y-1)*6)
          if(tag==='coat')ao=1-.29*clamp((y-1.09)*8)-.22*bell(x/.05)
          break
        }
        case 'pants':c=[39,46,68];ao=1-.38*clamp((y-.43)*10);break
        case 'sole':c=y>.027?[99,66,50]:[33,29,37];break
        case 'strap':if(abs(y-.18)>.012)return brass
          c=[107,68,49];break
        case 'boot':
          c=mix([38,25,29],[108,65,48],.47+.24*up+.08*b+.07*sin(86*y+13*z))
          ao=1-.38*clamp((y-.187)*18)-.22*bell((y-.122)/.016)
          return [c,undefined,ao,0,.47,.24]
      }
      return [c,undefined,ao,0,.83,.28]
    }
    const mesh=finish('Archivist Celeste',options,paint)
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
    const layout=mesh.points.map((p,i)=>mesh.partTags[i]==='mantle'?V.mul(p,1.7):p)
    mesh.partTags=mesh.partTags.map(name=>name==='mantle'?'body':name)
    const detail=new Map(),normals=[]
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
      cloak:[-.015,.134]
    }
    function influence(name,[x,y]){
      if(name==='head')return 1
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind.endsWith('arm') ? .88*(py-y)+.47*(abs(x)-abs(px)):py-y
      const t=clamp((distance-start)/(end-start))
      // A shallower gradient at the hinge leaves room inside a deep bend.
      const smooth=clamp(t*t*(3-2*t))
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
  return {id:'archivist_celeste',name:'Archivist Celeste',seed:61,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
