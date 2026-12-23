const meadow=require('./meadow')
module.exports=kit=>{
  const {KIT:K}=kit
  const {sin,cos,abs,hypot,max,min,PI,exp,atan2}=Math
  function build(seed,options) {
    const {B,S,V,sweep,loft,oval,stem,finish,bind,mix,clamp}=meadow(kit,seed)
    const tags=K.deform.tags(S),parts={}
    function joint(name,pivot,parent='body') {
      bind(name)
      parts[name]={pivot,parent:name==='body'?undefined:parent,slices:1}
      S.ball(pivot,.06,[1,2,3],{tag:name,res:.029})
    }
    const bell=t=>exp(-t*t)
    joint('body',[0,.77,0])
    loft('shirt',28,[[.704,.187,.131],[.766,.175,.13],[.813,.188,.139],
      [.889,.179,.133],[1.015,.2,.15],[1.085,.214,.136],[1.136,.19,.109],[1.167,.098,.08]],
      ([x,y,z],a)=>[x,y,z+.006*sin(a*10+5*y)*bell((y-.84)/.1)])
    loft('skin',18,[[1.066,.069,.08,0,.045],[1.142,.078,.083,0,.013],[1.26,.075,.08]])
    for(const s of [-1,1]){
      // Split the standing collar at the throat and turn both edges out.
      stem('collar',8,[[s*.004,1.066,.141,.01,.009],[s*.04,1.116,.121,.023,.014],
        [s*.066,1.164,.082,.024,.015],[s*.09,1.169,.03,.027,.014],
        [s*.088,1.173,-.042,.029,.014],[s*.05,1.177,-.083,.03,.014],[0,1.178,-.09,.03,.014]])
    }
    loft('pants',20,[[.576,.173,.108],[.632,.205,.138],[.727,.197,.143],[.792,.172,.128]])
    loft('belt',28,[[.764,.189,.147],[.772,.2,.157],[.816,.197,.154],[.824,.188,.143]])
    joint('cloak',[0,.793,.144])
    // Carry the same leather panel from the bib down over the knees.
    const profile=[[.379,.225,.179,.074],[.399,.237,.181,.078],[.513,.235,.18,.077],
      [.647,.226,.181,.072],[.756,.2,.175,.076],[.798,.196,.177,.081],
      [.855,.174,.164,.066],[.96,.154,.169,.055],[1.041,.146,.165,.048],[1.052,.143,.161,.047]]
    const arc=Array.from({length:21},(_,i)=>1-i/10)
    bind('apron')
    sweep('apron',profile.length*2,arc,(u,a,i,j)=>{
      const inside=j>=profile.length
      const [y,w,d,curve]=profile[inside?2*profile.length-1-j:j]
      const t=clamp((.774-y)*3)
      return [u*w,y+t*.019*u*u,d-curve*u*u+.006*t*cos(8*u+.4)-(inside?.02:0)]
    })
    for(const s of [-1,1]){
      bind('cloak')
      stem('belt',7,[[0,.801,-.163,.021,.012],[s*.034,.744,-.165,.021,.012],
        [s*.061,.653,-.164,.019,.011],[s*.082,.596+s*.031,-.176,.017,.009]])
      bind('body')
      stem('strap',10,[[s*.118,.989,.14,.013,.01],[s*.118,1.003,.146,.031,.017],
        [s*.118,1.036,.147,.033,.018],[s*.124,1.103,.118,.033,.018],
        [s*.134,1.149,.075,.033,.018],[s*.14,1.165,.014,.033,.018],
        [s*.132,1.155,-.063,.033,.018],[s*.115,1.105,-.116,.032,.016],
        [s*.096,1.026,-.143,.03,.016],[s*.067,.896,-.14,.03,.016],[s*.056,.787,-.139,.03,.015]])
      oval('rim',[s*.117,1.022,.161],[.021,.021,.011],12,4)
      oval('brass',[s*.117,1.022,.17],[.014,.014,.009],12,4)
      oval('brass',[s*.077,.943,.172],[.009,.009,.008],8,4)
    }
    oval('belt',[0,.791,-.166],[.043,.032,.024],10,4)
    loft('pocket',22,[[.836,.044,.01],[.849,.087,.017],[.863,.096,.02],
      [.933,.096,.021],[.952,.097,.023],[.961,.093,.019]],
      ([x,y,z])=>[x,y,z+.171-2.03*x*x])
    // The jaws rest above the loop. The handles move with the apron.
    bind('cloak')
    const tool=(u,y,d)=>[-.162+u*.84-d*.54,y,.17+u*.54+d*.84]
    for(const s of [-1,1]){
      stem('iron',8,[[.034,.484,.014],[.034,.506,.012],[.022,.708,.011],
        [.018,.781,.012],[0,.824,.016],[-.029,.858,.014],[-.038,.884,.013],
        [-.034,.91,.012],[-.021,.929,.011]].map(([u,y,r])=>[...tool(s*u,y,s*.01),r]))
    }
    oval('rim',tool(.004,.824,.012),[.022,.022,.019],10,4)
    oval('brass',tool(.008,.824,.029),[.012,.012,.011],10,4)
    stem('belt',8,[[-.053,-.074],[-.053,.006],[-.041,.035],[.041,.035],[.053,.006],[.053,-.056]]
      .map(([u,d])=>[...tool(u,.748,d),.009,.025]))
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.192,1.071,0])
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.144,1.112,0,.043],[.178,1.09,0,.077],[.207,1.062,0,.088],
        [.233,1.01,0,.079],[.247,.975,0,.087],[.269,.946,0,.074],[.281,.926,0,.08]],16)
      joint('forearm'+side,[s*.293,.905,0],'arm'+side)
      arm('roll',[[.25,.968,0,.08],[.259,.953,0,.098],[.273,.934,0,.092],
        [.278,.926,0,.087],[.286,.918,0,.094],[.299,.898,.002,.089],[.303,.891,.002,.071]],14)
      arm('skin',[[.274,.941,0,.058],[.304,.885,.003,.056],[.326,.843,.011,.055],
        [.344,.804,.025,.052],[.37,.75,.041,.04]],12)
      arm('gauntlet',[[.342,.809,.02,.064],[.347,.8,.023,.079],[.355,.786,.028,.076],
        [.383,.71,.05,.054],[.385,.695,.055,.058],[.391,.683,.06,.052]],14)
      arm('glove',[[.381,.716,.049,.044],[.389,.682,.059,.051,.059],[.398,.647,.066,.055,.071],
        [.405,.614,.07,.05,.068],[.405,.594,.07,.037,.058]],12)
      arm('glove',[[.379,.67,.088,.022],[.369,.648,.118,.03],[.356,.62,.129,.028],
        [.348,.601,.128,.021],[.347,.591,.124,.013]],9)
      for(let i=0;i<4;i++){
        const z=.024+i*.031,y=.532+.006*(i-2)**2,x=.416-i*.004
        arm('finger',[[x-.012,.636,z,.021,.018],[x,.608,z,.025,.019],
          [x+.003,y+.041,z+.003,.023,.019],[x-.006,y+.016,z+.006,.021,.017],
          [x-.021,y+.003,z+.007,.016,.015],[x-.031,y,z+.007,.008,.009]],11)
      }
      joint('leg'+side,[s*.11,.65,0])
      joint('shin'+side,[s*.125,.352,.01],'leg'+side)
      const leg=(tag,rows,count=14)=>loft(tag,count,rows,([x,y,z],a)=>
        [x+s*(.127+.207*z-.039*clamp((y-.395)*3.5)),y+(tag==='cuff'?.009*s*sin(a)-.006*cos(a):tag==='leather'?.023*cos(a):tag==='pants'?.009*sin(3*a+y*24)*bell((y-.31)/.06):0),z])
      leg('pants',[[.239,.082,.088],[.283,.103,.103],[.305,.092,.095],
        [.328,.104,.106],[.356,.102,.105],[.401,.095,.105],[.55,.103,.099],[.686,.105,.098]])
      leg('cuff',[[.209,.082,.082],[.22,.094,.101],[.241,.095,.105],[.267,.097,.105],[.285,.091,.094]])
      leg('sole',[[0,.081,.139,0,.048],[.01,.092,.15,0,.048],[.029,.093,.151,0,.048],[.04,.085,.147,0,.048]])
      leg('boot',[[.029,.089,.147,0,.048],[.057,.09,.148,0,.048],[.082,.084,.137,0,.041],[.103,.077,.118,0,.028],
        [.127,.073,.091,0,.006],[.158,.068,.079],[.21,.076,.083],[.241,.08,.085]])
      leg('leather',[[.091,.089,.093,0,.016],[.135,.078,.08,0,.006]])
      oval('brass',[s*.206,.125,.065],[.011,.012,.012],8,4)
    }
    joint('head',[0,1.187,0])
    const portrait=new Set()
    loft('face',56,[[1.19,.021,.037,0,.112],[1.199,.069,.091,0,.092],[1.217,.107,.135,0,.067],
      [1.24,.139,.16,0,.049],[1.26,.161,.173,0,.041],[1.283,.181,.184,0,.033],
      [1.305,.189,.188,0,.029],[1.329,.194,.192,0,.025],[1.351,.196,.197,0,.021],
      [1.375,.198,.2,0,.018],[1.402,.201,.203,0,.014],[1.427,.204,.203,0,.012],
      [1.465,.206,.203,0,.01],[1.53,.194,.19],[1.576,.159,.151]],
      ([x,y,z])=>{
        const p=[x,y,z+clamp(z*8)*(.017*bell((abs(x)-.117)/.075)*bell((y-1.302)/.046)
        +.015*bell((abs(x)-.093)/.06)*bell((y-1.373)/.043)
        +.012*bell(x/.035)*bell((y-1.322)/.039)+.01*bell(x/.062)*bell((y-1.268)/.021))]
        if(z>.09)portrait.add(p)
        return p
      })
    oval('nose',[0,1.307,.221],[.025,.016,.023],16,6)
    loft('hair',36,[[1.234,.135,.144],[1.287,.185,.192],[1.384,.22,.22],
      [1.486,.235,.23],[1.562,.221,.211],[1.617,.18,.166],[1.653,.113,.117],[1.665,.043,.042]],
      ([x,y,z],a,i)=>{
        const r=.008*sin(9*a+14*y)
        return [x+r*sin(a),y+max(0,cos(a))**1.55*[.3,.28,.218,.142,.078,.033,.01,0][i],z-.043+r*cos(a)]
      })
    for(const s of [-1,1]){
      oval('ear',[s*.19,1.336,.035],[.046,.058,.052],12,6,
        ([x,y,z])=>[x-.017*s*bell((y-1.342)/.034)*bell((z-.041)/.027),y,z+.52*(.19-s*x)])
      stem('brow',8,[[s*.044,1.429,.21,.004],[s*.055,1.441,.207,.011],
        [s*.084,1.452,.198,.013],[s*.108,1.453,.185,.011],[s*.131,1.446,.17,.008],[s*.156,1.426,.145,.002]])
      stem('lock',10,[[s*.153,1.487,.105,.046],[s*.19,1.462,.112,.049],
        [s*.197,1.431,.109,.042],[s*.193,1.394,.102,.032],[s*.184,1.356,.107,.017],[s*.176,1.328,.108,.002]])
      for(let i=0;i<5;i++){
        const theta=1.69+.328*i+.045*s,h=1.281-.014*i+.014*sin(i*4+s)
        const lock=(r,y,offset,w)=>[s*r*sin(theta+offset),y,r*cos(theta+offset)-.041,w]
        stem('lock',9,[lock(.181,1.522,.12,.049),lock(.21,1.439,.08,.067),
          lock(.207,1.37,-.052,.055),lock(.183,h+.06,-.126,.046),
          lock(.206,h+.012,-.034,.024),lock(.25,h+.007,.073,.004)])
      }
      for(let i=0;i<4;i++){
        const theta=1.24+.48*i,h=1.461+.059*sin(4*i+s*.9)+.028*s*(i===1)
        const wave=(r,y,offset,w)=>[s*r*sin(theta+offset),y,r*cos(theta+offset)-.039,w]
        stem('wave',10,[wave(.106,1.601,-.29,.054),wave(.171,1.589,-.18,.068),
          wave(.21,1.545,-.08,.069),wave(.236,h+.048,.02,.05),
          wave(.261,h+.008,.09,.035),wave(.29,h,.134,.019),wave(.321,h+.027,.182,.003)])
      }
    }
    // The forelock splits above his right brow, with a shorter curl underneath.
    stem('fringe',12,[[-.047,1.54,.17,.027],[-.032,1.584,.173,.049],[.002,1.608,.174,.056],
      [.046,1.601,.18,.058],[.079,1.566,.197,.051],[.088,1.524,.21,.041],
      [.077,1.474,.222,.028],[.044,1.413,.23,.002]])
    stem('fringe',10,[[-.046,1.59,.17,.032],[-.024,1.546,.19,.03],[-.003,1.508,.209,.023],
      [.017,1.484,.218,.014],[.033,1.452,.221,.002]])
    stem('wave',12,[[-.049,1.534,.17,.024],[-.071,1.58,.178,.047],[-.111,1.585,.165,.055],
      [-.155,1.554,.149,.057],[-.184,1.508,.141,.051],[-.216,1.478,.131,.032],
      [-.267,1.468,.117,.019],[-.303,1.504,.11,.003]])
    stem('wave',10,[[-.068,1.567,.174,.033],[-.088,1.54,.19,.042],[-.105,1.499,.195,.033],
      [-.127,1.468,.184,.024],[-.169,1.44,.162,.002]])
    stem('fringe',12,[[.011,1.609,.12,.037],[.063,1.607,.142,.056],[.117,1.578,.15,.059],
      [.153,1.544,.154,.06],[.17,1.505,.158,.045],[.17,1.465,.157,.028],[.153,1.427,.155,.002]])
    stem('fringe',10,[[.105,1.579,.114,.033],[.165,1.559,.105,.048],[.205,1.521,.094,.043],
      [.233,1.48,.088,.034],[.244,1.446,.081,.019],[.24,1.409,.075,.002]])
    stem('wave',10,[[-.07,1.607,.104,.041],[-.115,1.642,.083,.038],[-.12,1.674,.067,.032],
      [-.101,1.704,.062,.017],[-.057,1.723,.074,.002]])
    stem('wave',10,[[-.04,1.606,.069,.053],[.03,1.632,.055,.059],[.096,1.643,.03,.043],
      [.142,1.667,.024,.032],[.176,1.721,.038,.002]])
    stem('wave',9,[[-.076,1.594,.1,.036],[-.131,1.629,.092,.026],[-.185,1.63,.08,.019],[-.223,1.603,.081,.002]])
    const ink=[54,26,19]
    function paint(tag,[X,y,z],n,w,b,g) {
      const x=abs(X),a=atan2(X,z+.043),up=n[1]
      let c,ao=1
      switch(tag){
        case 'face':{
          const dx=x-.088,dy=y-1.367,u=dx/.049,v=(dy+.055*dx)/.038
          c=mix([235,156,116],[249,188,147],(y-1.18)*8)
          c=mix(c,[244,119,102],.65*bell((x-.118)/.064)*bell((y-1.313)/.037))
          if(z>.095){
            if(sin(770*x+503*y)>.45)c=mix(c,[209,92,65],.52*bell((x-.111)/.025)*bell((y-1.318)/.007))
            const r=hypot(u,v*(v<0?1.24:1))
            c=mix(c,[178,86,50],.57*clamp((1.48-r)*2))
            if(v>-.03&&r<1.07+.18*v&&r>.94)c=ink
            else if(r<1){
              const q=(dx+.005)/.033,l=(dy-.001)/.036,rim=hypot(q,l)
              c=mix([255,251,242],[200,155,127],v*.97)
              if(rim<1.03){
                c=mix([72,37,19],[204,134,66],.2-.81*l+.062*sin(27*atan2(q,l)))
                c=mix(c,ink,(rim-.8)*5)
                c=mix(c,[35,18,13],(.63-hypot(q,(l-.055)*.91))*12)
                if(hypot(Math.sign(X)*q+.35,l-.4)<.22||hypot(Math.sign(X)*q-.39,l+.42)<.108)
                  return [[255,255,250],[.49,.45,.43],1,0,.23,0]
              }
              return [c,undefined,1,0,.31,0]
            }
            const soot=(X>0?1:.61)*(.63+.58*b+.61*g)
            const smear=y-(X>0?1.283:1.274)-.66*(x-.114)+.014*w+.011*b
            c=mix(c,[62,47,39],soot*bell((x-.119)/.032)*(bell(smear/.011)+.7*bell((smear+.021)/.009)))
            const lip=y-1.259-1.52*x*x+.018*X,arc=1-(x/.069)**2
            c=mix(c,[212,109,79],.6*bell(x/.059)*bell((lip+.03)/.013))
            if(arc>0&&lip<.007&&lip>-.039*arc){
              c=[88,35,29]
              if(lip<.002&&lip>.002-.014*arc&&x<.057)c=[255,249,226]
              if(lip<-.019-5*(X+.009)**2&&lip>-.034*arc)c=[226,113,94]
            }
            if(hypot(x-.066,lip-.003)<.006)c=ink
          }
          ao=1-.53*clamp((y-1.386)*8)-.14*clamp((x-.139)*14)-.15*bell((y-1.286)/.013)*bell(x/.028)
          return [c,undefined,ao,0,.66,.12]
        }
        case 'nose':
          c=mix([242,170,130],[230,116,83],clamp((1.32-y)*27))
          c=mix(c,[152,63,43],.83*bell((x-.015)/.006)*bell((y-1.301)/.003))
          return [c,undefined,1,0,.54,.12]
        case 'skin':case 'ear':
          c=mix([249,182,137],[226,138,98],clamp((.74-y)*6))
          if(tag==='ear')c=mix([234,145,104],[156,61,43],bell((x-.21)/.016)*bell((y-1.343)/.031))
          ao=y>1.08&&tag==='skin'?.75:1-.34*bell((y-.895-.6*(x-.3))/.039)
          return [c,undefined,ao,0,.66,.12]
        case 'brow':return [[87,46,28],undefined,1,0,.61,.14]
        case 'hair':case 'lock':case 'wave':case 'fringe':{
          const curve=tag==='fringe'?hypot(X+.054,y-1.49):
            tag==='wave'?hypot(x-.242,y-1.657):.21*a+.018*sin(23*y+2*a)
          const strand=sin(193*curve+w)+.62*sin(331*curve+b)+.4*sin(546*curve+g)
          const glint=bell((y-1.544-.026*cos(a*5)-.01*strand)/.021)
          c=mix([66,34,24],[169,108,67],.39+.18*up+.092*strand+.46*glint+.1*b+.15*w)
          return [c,undefined,1-.24*clamp((1.437-y)*6),0,.55,.23]
        }
        case 'shirt':case 'sleeve':case 'roll':case 'collar':{
          c=mix([167,124,85],[239,225,197],.73+.16*up+.15*w+.056*cos(117*x+5*b))
          if(tag==='shirt'){
            ao=1-.35*bell((y-.814)/.051)-.25*bell((x-.119)/.04)-.23*clamp((y-1.09)*16)
            if(z>0&&y>1.053+1.12*x)c=[244,169,124]
          }
          if(tag==='collar'){
            const edge=y-1.066-1.39*x
            ao=.83+.12*up-.24*bell((edge+.018)/.006)*clamp(z*10)
          }
          const t=.86*(y-.925)-.51*(x-.28)
          if(tag==='sleeve')ao=.97-.33*bell((t-.057)/.024)-.2*bell((x-.156)/.034)-.19*bell((x+.39*y-.633)/.009)
          if(tag==='roll')ao=1-.41*bell(t/.008)-.12*bell((t+.033)/.007)
          return [c,undefined,ao,0,.85,.32]
        }
        case 'brass':return [[238,168,72],[.051,.021,.004],.98+.12*up,.59,.29,.15]
        case 'iron':return [[78,74,72],undefined,1,.64,.39,.21]
        case 'rim':return [[95,49,24],undefined,.94,.38,.39,.17]
        case 'strap':case 'belt':case 'apron':case 'pocket':{
          const stain=clamp((.532-y)*6+.29*w+.21*b)+.62*bell((y-.857)/.055)
          c=mix([105,54,32],[192,125,78],.56+.12*up+.25*w+.16*b+.067*sin(15*a+7*y))
          let edge
          if(tag==='apron'){
            edge=min(1.052-y,abs(y-.796),y-.379-.39*x*x)
            ao=1-.31*bell((x-.118)/.035)*bell((y-1.024)/.039)-.3*bell((y-.884)/.071)*bell(x/.11)
            c=mix(c,[54,43,40],stain*clamp(.57+1.16*w+.97*b+.46*g))
          }else if(tag==='pocket'){
            edge=min(.961-y,.096-x,y-.836-2.2*x*x)
            ao=1-.24*bell((y-.948)/.006)
          }else if(tag==='strap'){
            const center=z<0?.056+.24*(y-.79):.118+.14*max(0,y-1.04)
            edge=min(.032-abs(x-center),y-.99+(z<0?.25:0))
            ao=.84-.33*bell((y-1.023)/.02)
          }else{
            edge=min(abs(y-.764),abs(y-.824))
            ao=.8
          }
          if(edge<.005)ao*=.69
          if(abs(edge-.012)<.0027&&cos(315*X+291*y+181*z)>-.34)c=[210,146,90]
          return [c,undefined,ao,0,.52,.39]
        }
        case 'finger':case 'glove':case 'gauntlet':{
          const t=.92*(y-.8)-.38*(x-.347)
          c=mix([94,49,31],[183,115,69],.62+.2*up+.24*b+.25*w)
          if(tag==='gauntlet'){
            c=mix(c,[63,42,35],clamp(-t*9)*clamp(.64+w+1.25*b))
            ao=1-.4*bell((t+.104)/.01)
            if(abs(t+.009)<.006)c=[101,52,32]
            if(abs(t+.021)<.003&&sin(297*z+147*x)>-.3)c=[223,159,93]
          }else{
            c=mix(c,[54,38,32],clamp((.64-y)*7)*(.71+.41*b))
            ao=1-.25*bell((y-.68)/.021)-.19*bell((y-.594)/.01)
          }
          return [c,undefined,ao,0,.59,.46]
        }
        case 'pants':
          c=mix([42,31,30],[97,83,76],.55+.17*up+.13*w+.1*cos(7*a+18*y))
          ao=1-.25*bell((y-.283)/.026)-.25*clamp((y-.49)*5)
          return [c,undefined,ao,0,.87,.39]
        case 'sole':c=y>.026?[123,72,40]:[49,31,25];break
        case 'boot':case 'leather':case 'cuff':{
          c=mix([60,32,23],[137,78,44],.46+.2*up+.12*b+.15*w)
          if(tag==='boot'){
            ao=1-.38*bell((y-.217)/.024)-.28*bell((y-.044)/.012)
            if(z>.119+.23*y)c=mix(c,[47,32,28],.58)
            if(abs(z-.115-.23*y)<.004)c=[195,124,71]
          }
          if(tag==='cuff')ao=1-.36*bell((y-.227)/.009)
          if(tag==='leather')ao=1.16
          break
        }
      }
      return [c,undefined,ao,0,.5,.32]
    }
    const mesh=finish('Smith Tavi',options,paint)
    if(!options)return mesh
    const {unwrap}=require('@shapeshift-labs/ink-studio/cli/glb-uv')
    // Replace the sweep's cap fans with strips so the lining follows the curved sides.
    const apronFaces=mesh.faces.filter(([i])=>mesh.partTags[i]==='apron')
    mesh.partTags=mesh.partTags.map(name=>name==='apron'?'cloak':name)
    const columns=profile.length
    for(const top of [false,true]){
      const center=top?apronFaces.at(-1)[0]:apronFaces[0][0]
      const start=center-2*columns,strip=[]
      for(let i=0;i<columns-1;i++){
        const a=start+i,b=center-1-i
        if(i===Math.floor(columns/2)){
          mesh.points[center]=mix(mesh.points[a],mesh.points[b-1],.5)
          strip.push([a,a+1,center],[a+1,b-1,center],[b-1,b,center],[b,a,center])
        }else strip.push([a,a+1,b-1],[a,b-1,b])
      }
      apronFaces.filter(f=>f[0]===center).forEach((f,i)=>f.splice(0,3,...(top?strip[i]:strip[i].reverse())))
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
        if(!detail.has(i))detail.set(i,layout.push(V.mul(mesh.points[i],3.2))-1)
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
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      const parent=parts[joint.name].parent
      return {...joint,parent:parent ? puppet.order.indexOf(parent) : null}
    })
    for(const frame of model.animations[0].frames)frame.matrices=anchors.map(i=>frame.matrices[i])
    // Blend along each limb, so a nearby hand cannot influence the apron.
    // The arm coordinate follows the 33 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      cloak:[0,.18]
    }
    function influence(name,[x,y]){
      if(name==='head')return 1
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
        const w=parent?rest*influence(name,mesh.points[i]):rest
        if(w>0)weights.push([puppet.order.indexOf(name),w])
        rest-=w
        name=parent
      }
      return weights
    })
    return model
  }
  return {id:'smith_tavi',name:'Smith Tavi',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
