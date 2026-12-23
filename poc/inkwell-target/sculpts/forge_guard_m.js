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
    const round=t=>Math.sign(t)*abs(t)**.49
    const pad=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2))
    const stud=(p,r=.009)=>oval('gold',p,[r,r,r],6,3)
    joint('body',[0,.777,0])
    loft('coat',28,[[.643,.231,.158],[.667,.235,.162],[.797,.197,.142],[.89,.18,.134],
      [.963,.181,.135],[1.056,.202,.153],[1.149,.226,.161],[1.21,.237,.145],
      [1.253,.222,.122],[1.286,.116,.093]],([x,y,z],a)=>{
        const t=clamp((.82-y)*7)
        return [x,y+t*(.022*cos(3*a+.8)+.019*sin(a)),z+.008*t*cos(10*a)]
      })
    loft('skin',16,[[1.221,.105,.107],[1.285,.094,.101],[1.393,.091,.093],[1.445,.101,.098]])
    // Open the two standing collars in a V under the chin.
    for(const s of [-1,1]){
      for(const inner of [true,false]){
        const collar=(t,a,r)=>{
          a+=(inner?.19:.39)*t*max(0,cos(a))**2
          return [s*r*sin(a),1.212+.032*(1-cos(a))+t*(inner?.116:.154)
            -(.051+.043*t)*max(0,cos(a))**7,(r+.036*(1-t)+(inner?.011:0))*cos(a)]
        }
        const arc=Array.from({length:15},(_,i)=>(inner?.005:.015)+i*PI/14)
        sweep(inner?'taupe':'collar',10,arc,(a,b)=>{
          const t=.5-.5*s*round(sin(b))
          return collar(t,a,(inner?.124:.133)+.019*t+.012*round(cos(b)))
        })
        if(!inner)stem('red',6,[[0,1.16,.177,.009],[s*.041,1.208,.17,.009],
          ...arc.map(a=>[...collar(1,a,.158),.009])])
      }
    }
    stem('red',8,[[-.168,.893,.05,.009],[-.153,.99,.085,.011],[-.123,1.064,.128,.011],
      [-.055,1.12,.165,.011],[.014,1.16,.181,.01],[.041,1.208,.169,.01],[.057,1.233,.129,.009]])
    loft('belt',22,[[.806,.19,.142],[.817,.207,.155],[.899,.199,.149],[.912,.181,.135]])
    const badge=(tag,count,y,rows)=>sweep(tag,count,rows,([z,r,h=r],a)=>[r*cos(a),y+h*sin(a),z])
    badge('buckle',8,.858,[[.142,.059,.044],[.158,.075,.055],[.173,.068,.048],[.174,.053,.034],[.167,.046,.028]])
    stem('gold',6,[[-.009,.858,.176,.008],[.052,.858,.176,.008]])
    for(const s of [-1,1]){
      stem('loop',8,[[.109*s,.799,.123,.019,.013],[.104*s,.911,.119,.019,.013]])
      stud([.106*s,.877,.136])
      // Cross the harness on the breastbone and turn both ends over the shoulder.
      sweep('strap',8,[[-.192,.961,.016],[-.163,1.007,.095],[-.103,1.059,.145],
        [0,1.115,.172],[.083,1.158,.163],[.158,1.199,.12],[.184,1.236,.078],
        [.181,1.266,.007],[.156,1.237,-.127]],([x,y,d],a)=>{
          const u=-.021*round(sin(a)),v=.011*s*round(cos(a))
          return [s*(x-.45*u),y+u,d+v+.006*s]
        })
      stud([.085*s,1.158,.175+.006*s],.007)
      stud([.103*s,1.059,.157-.006*s],.007)
      stem('gold',6,[[.108*s,1.145,.166+.006*s,.008],[.132*s,1.19,.149+.006*s,.008]])
    }
    badge('crest',6,1.115,[[.173,.049],[.19,.057],[.198,.052],[.198,.045],[.194,.043]])
    // Lantern handle, peaked roof, amber glass and forged base.
    stud([0,1.143,.199],.007)
    loft('lantern',6,[[1.087,.019,.009,0,.199],[1.093,.023,.012,0,.199],
      [1.098,.016,.01,0,.199],[1.123,.019,.012,0,.199],[1.126,.025,.013,0,.199],
      [1.131,.022,.012,0,.199],[1.139,.008,.009,0,.199]])
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.241,1.195,0])
      const arm=(tag,rows,count=12)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.192,1.219,0,.088],[.249,1.186,0,.106],[.279,1.127,0,.092],
        [.294,1.07,0,.098],[.314,1.008,0,.078],[.317,.99,0,.084],[.331,.949,.004,.069]])
      // Roll the lip over the flared lower edge of the shoulder shell.
      const shell=(y,r,d,a)=>[s*(.265-.37*(y-1.193))+r*sin(a),
        y+.043*s*sin(a)*r/.135+.016*cos(2*a),d*cos(a)]
      sweep('bronze',18,[[1.121,.116,.125],[1.128,.137,.153],[1.155,.137,.155],
        [1.21,.128,.144],[1.257,.106,.121],[1.29,.065,.08],[1.303,.019,.026]],(row,a)=>shell(...row,a))
      sweep('rim',18,[[1.113,.127,.144],[1.119,.145,.16],[1.134,.145,.162],[1.142,.134,.152]],(row,a)=>shell(...row,a))
      for(const t of [-.66,0,.65,1.32,2.06,2.82])stud(shell(1.156,.137,.155,s*t),.011)
      const arch=[[.221,1.129,.145],[.211,1.156,.138],[.195,1.201,.127],
        [.19,1.251,.105],[.196,1.292,.062],[.213,1.313,0]]
      stem('rim',6,arch.concat(arch.slice(0,-1).reverse().map(([x,y,z])=>[x,y,-z]))
        .map(([x,y,z])=>[s*x,y,z,.009]))
      arm('band',[[.297,1.066,0,.097],[.304,1.044,0,.094]])
      joint('forearm'+side,[s*.327,.962,0],'arm'+side)
      arm('leather',[[.316,.993,0,.074],[.333,.938,.009,.083],[.348,.889,.018,.081],
        [.374,.79,.047,.055],[.381,.752,.059,.051]])
      for(const [x,y,z,r] of [[.338,.927,.011,.088],[.371,.801,.045,.064]]){
        arm('band',[[x-.004,y+.016,z-.004,r],[x+.004,y-.016,z+.004,r-.003]])
        stud([x*s,y,z+r])
      }
      arm('rim',[[.332,.96,.006,.08],[.335,.949,.008,.091],[.337,.939,.01,.087]])
      arm('rim',[[.377,.785,.049,.062],[.381,.766,.055,.06]])
      arm('skin',[[.378,.783,.05,.043],[.386,.736,.064,.049,.061],
        [.394,.689,.069,.045,.062],[.394,.664,.071,.029,.055]],10)
      arm('skin',[[.376,.728,.093,.023],[.352,.705,.119,.024],
        [.345,.677,.132,.019],[.349,.656,.131,.011]],8)
      for(let j=0;j<4;j++){
        const z=.026+.029*j,y=.605+.009*abs(j-2)+.008*max(0,1-j)
        arm('skin',[[.399,.693,z,.021,.017],[.407,.661,z,.02,.016],
          [.399,y+.019,z+.002,.018,.015],[.381,y+.003,z+.004,.014],[.371,y,z+.005,.007]],7)
      }
      joint('leg'+side,[s*.107,.768,0])
      const leg=(tag,rows,count=14)=>loft(tag,count,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]))
      leg('pants',[[.354,.084,.083,.141],[.411,.097,.102,.137,.007],[.464,.096,.104,.134,.008],
        [.491,.105,.112,.13],[.514,.101,.105,.128],[.614,.113,.119,.119],[.765,.107,.116,.104]])
      for(const h of [.594,.69]){
        sweep('tasset',12,[[0,.078,.011],[.015,.094,.022],[.101,.085,.024],[.124,.072,.014]],([t,w,d],a)=>{
          const u=w*round(sin(a)),v=d*round(cos(a))-.25*u*u+.193+.24*(.71-h-t)
          return [.77*u+s*.69*v,h+t-.16*s*u,.77*v-.69*s*u]
        })
      }
      joint('shin'+side,[s*.136,.429,.009],'leg'+side)
      const boot=(tag,rows)=>sweep(tag,14,rows,([y,w,d,h=0],a)=>{
        const u=w*(.4*sin(a)+.6*round(sin(a))),v=h+d*(.4*cos(a)+.6*round(cos(a)))
        return [s*(.147+.19*v)+.982*u,y,.982*v-s*.19*u]
      })
      boot('sole',[[0,.082,.149,.045],[.013,.091,.161,.045],[.044,.091,.161,.045],[.05,.085,.157,.045]])
      boot('boot',[[.041,.086,.156,.045],[.077,.087,.156,.045],[.105,.082,.144,.037],
        [.13,.076,.111,.016],[.163,.067,.081],[.224,.073,.077],[.333,.089,.093],[.395,.088,.091]])
      boot('band',[[.144,.074,.094,.009],[.175,.074,.086,.004]])
      boot('band',[[.33,.096,.099],[.367,.097,.101]])
      leg('greave',[[.171,.031,.016,.157,.076],[.204,.059,.024,.156,.073],[.349,.084,.034,.15,.084],
        [.386,.078,.031,.146,.081]],12)
      leg('knee',[[.349,.031,.023,.149,.09],[.377,.078,.041,.145,.09],
        [.434,.092,.053,.141,.086],[.475,.074,.043,.139,.087],[.493,.024,.023,.138,.088]])
    }
    joint('cloak',[0,1.244,-.125])
    const capeWidth=t=>.197+.23*t-.106*t*t
    const capeHem=u=>.562+.044*cos(PI*u)+.069*u**6
    const columns=18
    sweep('cape',columns*2,[1,.966,.81,.53,.27,.12,0],(t,a,i,j)=>{
      const inner=j<columns,u=(inner?j:2*columns-1-j)*2/(columns-1)-1
      const fold=.022*cos(4*PI*u+.44*t)+.008*sin(7*PI*u-t)
      return [u*capeWidth(t),1.271*(1-t)+t*capeHem(abs(u)),
        -.137-.17*t+.068*u*u+t*fold+(inner?.012:-.012)]
    })
    joint('head',[0,1.351,0])
    const portrait=new Set(),eyes=new Set()
    const front=x=>.014+.164*Math.sqrt(max(0,1-(x/.16)**2))
    sweep('face',38,[[1.337,.046,.061,.069],[1.344,.08,.091,.06],[1.363,.119,.124,.039],
      [1.389,.135,.143,.026],[1.417,.137,.148,.023],[1.446,.143,.155,.018],
      [1.474,.151,.16,.016],[1.494,.157,.162,.015],[1.513,.159,.163,.014],
      [1.53,.16,.164,.014],[1.547,.16,.164,.014],[1.562,.161,.165,.013],
      [1.577,.162,.165,.012],[1.599,.163,.164,.011],[1.643,.163,.162,.009],
      [1.686,.152,.154,.006],[1.724,.122,.128,.005],[1.747,.07,.076,.002]],([y,w,d,h],a)=>{
        const u=a-.32*sin(a),x=w*sin(u),z=h+d*cos(u),dx=abs(x)-.067
        const relief=.013*pad(dx-.033,y-1.486,.045,.032)-.011*pad(dx,y-1.529,.041,.022)
          +.014*pad(dx,y-1.558-.16*dx,.056,.019)+.017*pad(x,y-1.503,.019,.054)
          +.008*pad(x,y-1.42,.06,.021)+.013*pad(x,y-1.369,.061,.023)
          +.014*pad(dx-.014,y-1.394,.055,.05)
        const p=[x,y+.034*clamp(-z*8)*clamp((1.46-y)*11),z+clamp(z*10)*relief]
        if(z>.065)portrait.add(p)
        return p
      })
    loft('nose',14,[[1.446,.008,.014,0,.182],[1.452,.024,.024,0,.186],[1.462,.033,.026,0,.19],
      [1.472,.028,.027,0,.192],[1.49,.02,.023,0,.187],[1.534,.016,.016,0,.178],[1.561,.012,.011,0,.174]])
    for(const s of [-1,1]){
      sweep('eye',24,[[1.05,-.021],[1,.002],[.86,.005],[.53,.009],[.19,.01]],([r,d],a,i)=>{
        const u=-r*sin(a),v=r*cos(a),x=s*.067+.04*u
        const p=[x,1.529+.005*s*u+(v>0?.017:.014)*v*(1-.28*abs(u)),front(x)+d]
        if(i>0)eyes.add(p)
        return p
      })
      stem('brow',8,[[.018,1.545,.003],[.026,1.548,.01],[.049,1.555,.012],
        [.081,1.565,.011],[.096,1.566,.009],[.114,1.563,.006],[.127,1.554,.001]]
        .map(([x,y,r])=>[s*x,y+.0015*s,front(x)+.009,r,r*.83]))
      oval('ear',[s*.158,1.493,.02],[.032,.05,.037],12,5,([x,y,z])=>
        [x+s*.19*(y-1.49)-s*.013*pad(z-.028,y-1.502,.019,.029)*clamp((s*x-.158)*50),
          y,z-.014*pad(x-s*.17,y-1.497,.016,.031)*clamp(z*24)])
    }
    // Crop the temples close and raise the front edge above the fringe.
    loft('hair',24,[[1.369,.106,.11],[1.417,.151,.152],[1.5,.171,.172],
      [1.596,.179,.181],[1.68,.177,.18],[1.738,.14,.144],[1.768,.081,.089]],
      ([x,y,z],a,i)=>[x,y+max(0,cos(a))**1.2*[.303,.27,.202,.127,.062,.022,.004][i],
        z-.026+.004*cos(11*a)])
    for(const s of [-1,1]){
      stem('hair',8,[[s*.145,1.648,.082,.042],[s*.15,1.593,.077,.04],
        [s*.146,1.55,.079,.026],[s*.145,1.516,.076,.014],[s*.143,1.496,.078,.002]])
      for(let i=0;i<5;i++){
        const a=1.83+.291*i,tip=1.36+.017*sin(5*a)+.032*(1-i/4)
        const lock=(angle,y,r,w)=>[s*r*sin(angle),y,r*cos(angle)-.028,w]
        stem('hair',6,[lock(a,1.596,.141,.042),lock(a+.07,1.527,.152,.045),
          lock(a+.04,1.46,.15,.04),lock(a-.016,tip+.035,.147,.024),lock(a-.078,tip,.148,.002)])
      }
      for(let i=0;i<4;i++){
        const a=1.08+i*.52,h=1.591+.032*sin(4*a+s)
        const tuft=(t,y,r,w)=>[s*r*sin(t),y,r*cos(t)-.012,w,w*.74]
        stem('hair',8,[tuft(a-.36,1.723,.082,.039),tuft(a-.27,1.698,.136,.055),
          tuft(a-.11,1.655,.166,.049),tuft(a+.04,h+.009,.188,.026),tuft(a+.21,h,.213,.002)])
      }
    }
    for(const [root,tip,h] of [[-.101,-.199,1.614],[-.076,-.151,1.588],[-.063,-.103,1.631],
      [-.062,-.023,1.644],[-.052,.041,1.629],[.008,.092,1.601],[.059,.135,1.613],[.102,.184,1.601]]){
      loft('fringe',7,[[h,.002,.002,tip],[h+.027,.017,.013,.93*tip+.07*root],
        [h+.057,.041,.023,.64*tip+.36*root],[1.722,.052,.032,root],[1.755,.027,.022,root*.73]],
        ([x,y,z])=>[x,y,.185-2.86*x*x+z-.079*clamp((y-1.684)*14)])
    }
    for(const [x,z,h] of [[-.097,.025,1.805],[.018,.054,1.796],[.113,.06,1.801],
      [.166,.017,1.764],[.094,-.045,1.785],[-.059,-.105,1.776]]){
      stem('hair',8,[[x*.38-.036,1.685,z,.044],[x*.59-.04,1.718,z,.048],
        [x*.79-.038,h-.045,z,.038],[x*.95-.022,h-.023,z,.015],[x,h,z,.001]])
    }
    const ink=[43,26,23],red=[134,43,42],gold=[[204,147,72],[.022,.009,.001],1,.65,.32,.2]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.026),up=n[1]
      let c,ao=1
      switch(tag){
        case 'eye':{
          const dx=x-.067,dy=y-1.529-.125*dx
          const u=dx/.04,v=dy/(dy>0?.017:.014)/(1-.28*abs(u))
          if(hypot(u,v)>.935-.13*v)return [ink,undefined,1,0,.55,.04]
          const q=(X-Math.sign(X)*.064)/.017,p=(y-1.531)/.018,iris=hypot(q,p)
          c=mix([255,244,224],[151,95,77],(v-.19)*1.1)
          if(iris<1){
            c=mix([59,29,17],[187,111,51],.17-.73*p+.068*sin(22*atan2(q,p)))
            c=mix(c,ink,(iris-.76)*5.6)
            c=mix(c,[24,14,14],(.6-hypot(q,p-.05))*18)
            if(hypot(q+.35,p-.31)<.205||hypot(q-.35,p+.37)<.09)
              return [[255,255,251],[.6,.58,.53],1,0,.16,0]
          }
          return [c,undefined,1,0,.23,0]
        }
        case 'brow':return [mix([23,17,18],[62,47,38],.4+.23*up+.2*sin(530*x-340*y)),undefined,1,0,.62,.13]
        case 'face':{
          c=mix([186,109,77],[232,161,112],(y-1.325)*7)
          c=mix(c,[213,109,76],.51*pad(x-.105,y-1.484,.049,.035))
          if(z>.047){
            const dx=x-.067,dy=y-1.529-.125*dx
            c=mix(c,[133,68,45],.69*pad(dx,dy-.012,.05,.032))
            const lip=y-1.417+.007*(x/.054)**3+.002*pad(x,0,.012,1)
            const jaw=clamp((1.383+4.45*x*x-y+.012*g)*54)
            const moustache=pad(x-.024,lip-.014,.033,.011)*clamp((1.452-y)*91)
            const bristle=sin(681*x+212*y+29*g)*sin(253*x-302*y+23*b)
            c=mix(c,[85,72,64],max(jaw,moustache)*(.36+.18*g+.26*bristle))
            c=mix(c,[120,61,42],.68*pad(x,lip+.022,.024,.005)+.46*pad(x-.052,lip,.008,.007))
            c=mix(c,[255,182,129],.81*pad(x,lip+.01,.033,.006))
            if(x<.054&&abs(lip)<.003+.001*pad(x-.05,0,.006,1))c=[74,32,24]
            const crease=abs(dy+.021-4*dx*dx)
            if(crease<.0016&&dx>-.012&&dx<.029||
              abs(x-.02+.28*(y-1.57))<.0019&&y>1.554&&y<1.578)c=mix(c,[112,55,36],.32)
            c=mix(c,[142,79,49],.37*pad(x,y-1.597-1.6*x*x,.053,.0018))
            ao-=.27*pad(x,y-1.452,.032,.012)
          }
          ao-=.32*clamp((y-1.58)*11)+.14*clamp((x-.11)*17)
          return [c,undefined,ao,0,.63,.13]
        }
        case 'nose':{
          c=mix([223,151,108],[207,108,73],.58*pad(x,y-1.461,.034,.014))
          c=mix(c,[105,49,32],pad(x-.018,y-1.457,.007,.004))
          return [c,undefined,1,0,.6,.1]
        }
        case 'ear':return [mix([230,149,103],[139,69,46],.9*pad(x-.172,y-1.496,.014,.026)+.76*pad(z-.03,y-1.495,.021,.032)),undefined,1,0,.65,.14]
        case 'skin':return [[219,141,94],undefined,1-.36*clamp((y-1.25)*12)-.29*clamp((y-.719)*19)*clamp((1-y)*8),0,.65,.19]
        case 'hair':case 'fringe':{
          const flow=tag==='fringe'?X+(X<-.055?-.71:.67)*(y-1.663):.14*a+.049*sin(17*y+2*a)
          const grain=sin(304*flow+2*w)+.6*sin(561*flow+2*b)
          const sheen=pad(y-1.677-.023*cos(5*a)-.009*grain,0,.024,1)
          c=mix([22,19,22],[93,85,78],.28+.23*up+.057*grain+.26*sheen+.12*b+.09*w)
          return [c,undefined,1-.32*clamp((1.52-y)*8),0,.56,.17]
        }
        case 'gold':return gold
        case 'lantern':
          if(y>1.097&&y<1.124){
            if(x>.01)return [[109,63,28],undefined,1,.43,.43,.1]
            return [[255,208,99],[.46,.25,.04],1,.15,.3,0]
          }
          return gold
        case 'crest':case 'buckle':
          if(tag==='crest'?max(abs(y-1.115),.866*x+.5*abs(y-1.115))>.038:
            max(x/.049,abs(y-.858)/.031)>.99)return gold
          return [[90,49,26],undefined,1,.39,.48,.2]
        case 'bronze':case 'rim':case 'knee':case 'greave':case 'tasset':{
          const hammer=.5*sin(135*X+8*b)*cos(161*y+83*z+3*g)+g
          const pit=clamp((-hammer-.49)*2)
          let edge=tag==='rim'
          if(tag==='tasset'){
            const u=.77*x-.69*z,h=y+.16*u
            edge=min(abs(h-.607),abs(h-.702),abs(abs(u)-.084))<.009
          }else if(tag==='knee'){
            const r=hypot((x-.143)/.087,(y-.425)/.069)
            edge=r>.81||abs(x-.143)<.007
          }else if(tag==='greave')edge=abs(x-.154)<.009||y<.202
          c=mix([80,47,25],[215,162,90],.51+.16*up+.34*w+.19*b+.19*hammer)
          if(tag!=='bronze')c=mix(c,[52,44,43],.59)
          if(edge)c=mix([117,73,34],[225,172,86],.59+.28*up+.16*w)
          c=mix(c,[74,78,60],.64*pit)
          return [c,undefined,1,.59,.39+.13*pit,.39]
        }
        case 'red':return [red,undefined,1,0,.74,.21]
        case 'taupe':return [[156,115,79],undefined,.88,0,.83,.18]
        case 'collar':case 'cape':case 'coat':case 'sleeve':case 'pants':{
          const fold=cos(58*X+13*y+5*w)
          c=mix([30,27,32],[84,83,87],.49+.25*up+.19*w+.09*b+.11*fold)
          if(tag==='cape'){
            const t=(1.271-y)/.69,q=x/capeWidth(t)
            const edge=min((1-q)*.3,y-capeHem(q))
            if(edge<.026)c=red
            if(abs(edge-.038)<.003)c=[172,110,65]
            ao=1-.35*clamp(n[2]*2)-.22*clamp((y-1.11)*7)
          }else if(tag==='pants'){
            c=mix(c,[89,64,51],.38+.13*sin(101*y+5*a))
            ao=1-.41*clamp((y-.538)*9)
          }else if(tag==='coat'){
            ao=1-.32*clamp(1-abs(y-.857)*10)-.22*clamp((y-1.105)*9)
            if(z>.095&&y>1.157+1.19*x){
              c=y>1.205+2.65*x?[200,127,83]:[128,92,64]
              ao=.92
            }
            if(y<.675+.022*cos(3*a+.8)+.019*sin(a))c=red
          }else if(tag==='sleeve')ao-=.34*clamp((y-1.059)*13)
          break
        }
        case 'sole':c=y>.032?[118,74,43]:[38,28,25];break
        case 'strap':case 'belt':case 'loop':case 'leather':case 'band':case 'boot':{
          c=mix([51,28,21],[148,88,55],.44+.24*up+.19*w+.12*b)
          if(tag==='strap'){
            const d=abs(y-1.115-(y>1.115?.53:-.55)*x)
            if(d>.017&&z>.12)c=[59,34,23]
          }else if(tag==='belt'){
            if(abs(y-.859)>.034)c=ink
            if(abs(y-.859)<.006&&cos(172*x)>.65)c=[34,22,18]
          }else if(tag==='boot'){
            if(z>.127-3*(x-.177)**2&&y<.124){
              const seam=z+3*(x-.177)**2
              return [seam<.14?[155,103,52]:[106,77,52],undefined,1,.51,.42,.28]
            }
            else ao=.73
          }else if(tag==='band'||tag==='leather')ao=tag==='band'?.68:1
          return [c,undefined,ao,0,.52,.33]
        }
      }
      return [c,undefined,ao,0,.82,.31]
    }
    const mesh=finish('Forge Guard',options,paint)
    if(!options)return mesh
    if(mesh.faces.length!==15000)throw new Error('Forge Guard must have 15000 triangles')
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
    // Give the eyes more atlas space than the surrounding face.
    const atlasPoints=mesh.points.slice(),detail=new Map(),normals=[]
    const charts=mesh.faces.map(face=>{
      const points=face.map(i=>mesh.points[i])
      const [a,b,c]=points
      const scale=points.every(p=>eyes.has(p)) ? 5 : points.every(p=>portrait.has(p)) ? 3 : 1
      normals.push(scale>1?[0,0,1]:V.norm(V.cross(V.sub(b,a),V.sub(c,a))))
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
      pup.pose.cloak={rot:[1.1*sin(phase),0,.6*sin(phase)]}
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
    // Follow the slope of each sleeve when blending the arm joints.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      head:[-.048,-.015],cloak:[-.015,.134]
    }
    function influence(name,[x,y]){
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind==='head'?y-py:
        kind.endsWith('arm') ? .96*(py-y)+.28*(abs(x)-abs(px)):py-y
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
  return {id:'forge_guard_m',name:'Forge Guard',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
