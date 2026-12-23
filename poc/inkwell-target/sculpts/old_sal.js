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
    const round=t=>Math.sign(t)*abs(t)**.56
    const sides=[-1,1]
    joint('body',[0,.73,0])
    loft('pants',20,[[.57,.165,.115],[.627,.224,.158],[.78,.213,.16]])
    loft('knit',26,[[.696,.213,.17],[.717,.236,.183],[.762,.232,.187],[.795,.246,.203],
      [.92,.25,.201],[1.04,.24,.18],[1.117,.212,.146],[1.175,.12,.108]],
      ([x,y,z],a)=>[x,y-.012*cos(a)*bell((y-.89)/.165),z+.012])
    oval('skin',[0,1.206,0],[.114,.143,.112],14,5)
    loft('rib',22,[[1.128,.156,.144],[1.145,.153,.139],[1.18,.12,.116],[1.187,.102,.098]],
      ([x,y,z],a)=>[x,y-.052*max(0,cos(a))**2,z+.032+.013*cos(a)])

    joint('head',[0,1.22,0])
    joint('cloak',[0,1.095,-.14])
    // Walk round the coat from one placket to the other, returning up the lining.
    const profile=[[.46,.302,.242,.43],[.483,.306,.245,.42],[.69,.292,.231,.34],
      [.806,.281,.231,.338],[.937,.278,.225,.367],[1.054,.272,.205,.426],
      [1.137,.265,.169,.51],[1.181,.18,.143,.655]]
    const panel=([y,r,d,edge],t,extra=0)=>{
      const a=edge+(PI-edge)*t
      const fold=.009*cos(10*a+3*y)+.005*sin(17*a-4*y)
      const hem=clamp((.7-y)*5)
      return [(r+fold+extra)*sin(a),y+hem*(.016*cos(3*a)+.026*max(0,cos(a))**8),
        (d+fold+extra)*cos(a)+.017*cos(a/2)**2]
    }
    const arc=[0,.037,...Array.from({length:15},(_,i)=>(i+1)/15)]
    sweep('shell',16,[...arc.slice(0,-1).map(t=>-t),...arc.slice().reverse()],(t,a,i,j)=>{
      const p=panel(profile[j<8?j:15-j],abs(t),j<8?0:-.023)
      if(i<16)p[0]*=-1
      return p
    })
    for(const s of sides){
      const line=(t,r)=>profile.map(row=>{
        const [x,y,z]=panel(row,t,.002)
        return [s*x,y,z,r]
      })
      stem('zip',6,line(0,.008))
      stem('seam',5,line(.052,.004))
      for(const i of [1,2,3,4,5]){
        const [x,y,z]=panel(profile[i],.029,.007)
        oval('snap',[s*x,y,z],[.013,.013,.009],6,3)
      }
      const pocket=(tag,rows)=>sweep(tag,12,rows,([y,w,d,h],a)=>{
        const u=w*round(sin(a)),v=h+d*round(cos(a))
        return [s*(.221-.085*(y-.68)+.665*v)+.747*u,y+.17*s*u,.167+.747*v-.665*s*u]
      })
      pocket('pocket',[[.555,.049,.01,0],[.569,.075,.023,0],[.705,.077,.028,0],[.746,.072,.014,0]])
      pocket('flap',[[.678,.024,.012,.037],[.693,.079,.016,.032],[.742,.081,.015,.016],[.755,.073,.011,.005]])
      oval('snap',[s*.254,.701,.204],[.012,.013,.012],8,3)
    }
    loft('hood',22,[[.915,.049,.041,0,-.218],[.964,.161,.085,0,-.218],
      [1.045,.222,.101,0,-.19],[1.123,.264,.124,0,-.13],[1.18,.23,.118,0,-.103],[1.216,.17,.09,0,-.086]],
      ([x,y,z],a)=>[x,y+1.13*x*x,z+.011*sin(7*a+13*y)])
    loft('fold',24,[[1.161,.221,.153],[1.182,.268,.195],[1.214,.253,.184],[1.228,.188,.123]],
      ([x,y,z],a)=>[x,y-.112*max(0,-cos(a))**2,z-.108])
    bind('body')
    for(const s of sides){
      // Each lapel turns out over the shoulder, with a dark lining inside.
      const collar=[[1.008,.009,.013,.119,.217],[1.064,.036,.017,.148,.208],
        [1.12,.076,.022,.186,.19],[1.142,.091,.022,.2,.177],[1.169,.078,.024,.201,.146],
        [1.211,.056,.043,.199,.084],[1.243,.04,.064,.185,.015]]
      sweep('lapel',10,collar,([y,w,d,x,z],a)=>{
        const u=s*w*round(sin(a))
        return [s*(x+u),y+.19*u,z+d*round(cos(a))-.39*u]
      })
      oval('snap',[s*.248,1.147,.183],[.015,.015,.013],8,3)
      const h=.855+.024*s
      stem('string',7,[[s*.211,1.139,.177,.008],[s*.202,1.094,.19,.008],
        [s*.19,1.037,.193,.007],[s*.186,.96,.21,.007],[s*.18,h,.221,.007]])
      oval('knot',[s*.182,h+.038,.218],[.015,.014,.014],8,4)
      stem('tip',7,[[s*.18,h+.019,.22,.009],[s*.18,h,.221,.009]])
    }
    for(const s of sides){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.231,1.096,0])
      joint('forearm'+side,[s*.347,.888,0],'arm'+side)
      const arm=(tag,rows,count=10)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      arm('sleeve',[[.164,1.135,0,.063],[.221,1.099,0,.107],[.262,1.048,0,.112],
        [.302,.972,0,.097],[.314,.941,0,.104],[.336,.91,0,.092],[.354,.87,.007,.101],
        [.387,.791,.026,.082],[.399,.764,.033,.089],[.414,.726,.046,.069]],14)
      arm('roll',[[.389,.782,.026,.075],[.4,.765,.034,.087],[.423,.71,.049,.081],[.426,.702,.05,.068]],12)
      arm('skin',[[.41,.748,.039,.046],[.433,.692,.057,.044,.052],[.449,.66,.068,.052,.066],
        [.456,.623,.076,.044,.063],[.457,.608,.079,.025,.051]],12)
      arm('skin',[[.441,.664,.097,.022],[.422,.643,.12,.026],[.406,.617,.136,.021],
        [.403,.596,.141,.017],[.405,.587,.14,.009]],8)
      for(let i=0;i<4;i++){
        const z=.035+.029*i,y=.53+.005*(i-2)**2,x=.467-.004*i
        arm('skin',[[.451,.641,z,.018,.016],[x+.006,.606,z,.021,.017],
          [x+.012,y+.038,z+.006,.019,.016],[x+.006,y+.014,z+.009,.016,.014],[x,y,z+.009,.009]],8)
      }
      joint('leg'+side,[s*.116,.687,0])
      joint('shin'+side,[s*.137,.368,.008],'leg'+side)
      const leg=(tag,rows,count=14)=>loft(tag,count,rows,([x,y,z],a)=>
        [x+s*(.144-.076*max(0,y-.33)+.164*z),y+(tag==='cuff'?.009*s*sin(a)-.006*cos(a):
          tag==='pants'?.013*sin(3*a+y*23)*bell((y-.348)/.077):0),z])
      leg('pants',[[.281,.084,.083],[.312,.109,.107],[.34,.119,.117],[.365,.107,.102],
        [.394,.116,.106],[.45,.109,.109],[.617,.12,.127],[.694,.119,.121]])
      leg('cuff',[[.223,.088,.088],[.234,.103,.106],[.297,.111,.111],[.308,.104,.106]])
      leg('boot',[[.033,.103,.167,0,.055],[.068,.103,.166,0,.054],[.093,.095,.157,0,.049],
        [.118,.087,.12,0,.021],[.159,.08,.091],[.196,.089,.092],[.248,.091,.098]],16)
      leg('sole',[[.013,.105,.17,0,.055],[.027,.11,.174,0,.055],[.05,.107,.17,0,.055]],18)
      for(let i=-3;i<=3;i++){
        const z=.055+.046*i,w=.104*Math.sqrt(1-(i*.27)**2)
        sweep('tread',6,[0,.023],(y,a)=>[.144*s+.164*s*z+w*round(sin(a)),y,z+.018*round(cos(a))])
      }
    }

    bind('head')
    const portrait=new Set()
    sweep('face',44,[[1.22,.068,.084,.079],[1.247,.129,.141,.056],[1.27,.157,.164,.046],
      [1.29,.181,.176,.041],[1.31,.197,.187,.035],[1.335,.209,.194,.029],
      [1.364,.219,.196,.026],[1.39,.223,.197,.023],[1.412,.225,.2,.02],
      [1.436,.222,.202,.018],[1.46,.221,.204,.016],[1.486,.222,.205,.015],
      [1.514,.224,.208,.014],[1.557,.224,.209,.011],[1.625,.196,.173,0],[1.671,.139,.114,0]],
      ([y,w,d,h],a)=>{
        const u=a-.32*sin(a),x=w*sin(u),z=h+d*cos(u)
        const cheek=bell((abs(x)-.127)/.058)*bell((y-1.38)/.04)
        const socket=hypot((abs(x)-.096)/.053,(y-1.436)/.035)
        const nose=bell(x/.036)*bell((y-1.398)/.057)
        const lip=bell(x/.072)*bell((y-1.308)/.026)
        const p=[x,y,z+clamp(z*8)*(.026*cheek+.026*nose+.01*lip+.023*bell(socket/.73)-.014*bell(socket/1.37))]
        if(z>.093)portrait.add(p)
        return p
      })
    bind('detail')
    loft('nose',16,[[1.343,.019,.017,0,.239],[1.351,.047,.032,0,.241],
      [1.365,.056,.041,0,.243],[1.382,.046,.043,0,.241],[1.401,.034,.032,0,.229],
      [1.446,.025,.018,0,.216],[1.47,.015,.012,0,.208]])
    // A scalloped upper edge leaves the smile and lower lip in view.
    loft('beard',32,[[1.174,.044,.046,0,.132],[1.192,.106,.079,0,.12],[1.223,.164,.116,0,.102],
      [1.257,.203,.148,0,.08],[1.28,.221,.155,0,.068],[1.298,.213,.152,0,.063],
      [1.306,.187,.13,0,.059]],([x,y,z],a,i)=>{
        const edge=.151*(1-max(0,cos(a))**5)-.062-.042*max(0,-cos(a))
        const ripple=.007*cos(14*a+18*y)
        return [x+ripple*sin(a),y+edge*(i/6)**2,z+ripple*cos(a)]
      })
    for(const s of sides){
      const strand=(tag,rows,count=8)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      for(let i=0;i<5;i++){
        const a=.135+.276*i,root=1.243+.129*(1-cos(a)**5),end=1.16+.125*(1-cos(a))+.007*sin(4*i+s)
        const curl=(f,r,offset,twist)=>{
          const u=a+twist
          return [(.218+offset)*sin(u),root+(end-root)*f,.07+(.149+offset)*cos(u),r]
        }
        strand('beard',[curl(0,.021,-.008,0),curl(.22,.04,-.007,.055),
          curl(.52,.038,-.008,.018),curl(.78,.027,-.012,-.061),curl(1,.004,-.023,.009)])
      }
      strand('whisker',[[.001,1.351,.244,.017],[.026,1.352,.245,.026],[.053,1.346,.239,.028],
        [.08,1.335,.227,.027],[.108,1.324,.212,.025],[.137,1.322,.206,.018],
        [.16,1.334,.192,.012],[.178,1.361,.175,.003]],10)
      strand('brow',[[.036,1.486,.218,.004],[.053,1.498,.215,.016],[.084,1.502,.203,.02],
        [.114,1.5,.188,.017],[.142,1.49,.169,.012],[.165,1.473,.149,.003]])
      bind('head')
      oval('ear',[s*.222,1.395,.047],[.05,.069,.051],12,5,
        ([x,y,z])=>[x+s*(.2*(y-1.4)-.022*bell((z-.065)/.027)*bell((y-1.41)/.044)),y,z])
      for(let i=0;i<5;i++){
        const a=1.72+i*.32,h=1.268+.034*cos(4*i+s)
        const lock=(t,y,r,w)=>[r*sin(a+t),y,r*cos(a+t)-.028,w]
        strand('hair',[lock(0,1.54,.187,.058),lock(.07,1.432,.188,.045),
          lock(-.064,1.371,.207,.049),lock(.02,h+.037,.205,.031),lock(.21,h,.249,.004)])
      }
      strand('hair',[[.169,1.538,.094,.046],[.199,1.482,.098,.044],[.217,1.455,.072,.034],
        [.242,1.449,.027,.021],[.275,1.461,.01,.003]])
      strand('hair',[[.178,1.491,.106,.038],[.201,1.437,.108,.035],[.198,1.389,.114,.025],[.19,1.36,.13,.006]])
      bind('detail')
    }
    bind('head')
    oval('hair',[0,1.411,-.074],[.222,.165,.163],17,5)
    const tilt=(x,z)=>.219*z+.055*x
    const hat=([x,y,z])=>[x,y+tilt(x,z),z]
    loft('band',32,[[1.478,.224,.22],[1.484,.247,.244],[1.55,.249,.247],[1.56,.24,.235]],hat)
    loft('crown',36,[[1.533,.236,.237],[1.553,.274,.266],[1.593,.292,.28],
      [1.644,.285,.27],[1.689,.249,.235],[1.718,.202,.188],[1.741,.108,.11],[1.743,.038,.038]],
      ([x,y,z],a,i)=>hat([x-.004*i,y+.066*z+.005*cos(7*a),z-.004*i]))
    // The peak follows the brow and dips down at both temples.
    sweep('visor',8,Array.from({length:23},(_,i)=>i/11-1),(u,a)=>{
      const z=.124+(.178+.067*round(cos(a)))*(1.05-u*u)
      return hat([.228*u,1.493-.015*round(sin(a))-.245*(z-.21)-.034*u*u,z])
    })
    for(const s of sides){
      stem('braid',5,Array.from({length:31},(_,i)=>{
        const a=1.145*(i/15-1),r=.251+s*.005*cos(23*a)
        return [...hat([r*sin(a),1.504+.026*cos(a)+s*.005*sin(23*a),r*cos(a)]),.008]
      }))
      oval('gold',hat([s*.23,1.514,.105]),[.018,.02,.018],10,4)
    }
    const anchor=(x,y,r)=>[x,y+.045*x,.277-.29*abs(y-1.676)-.78*max(0,y-1.718)-2.2*x*x,r]
    stem('gold',7,Array.from({length:15},(_,i)=>{
      const a=2*PI*i/14
      return anchor(.014*cos(a),1.729+.014*sin(a),.005)
    }))
    stem('gold',8,[anchor(0,1.717,.008),anchor(0,1.633,.009)])
    stem('gold',7,[anchor(-.032,1.694,.007),anchor(.032,1.694,.007)])
    for(const s of sides){
      stem('gold',7,[anchor(0,1.631,.009),anchor(s*.023,1.641,.008),anchor(s*.043,1.655,.007),
        anchor(s*.047,1.663,.013),anchor(s*.048,1.68,.001)])
    }

    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z),up=n[1]
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([202,119,83],[237,164,119],(y-1.216)*6)
          c=mix(c,[232,100,73],.5*bell((x-.135)/.061)*bell((y-1.373)/.04))
          if(z>.09){
            const dx=x-.096,dy=y-1.436,u=dx/.046,v=(dy+.06*dx)/.021
            const r=hypot(u,v<0?v*3:v)
            c=mix(c,[151,70,45],.6*clamp((1.56-r)*1.6))
            if(r<1){
              const p=(dx+.005)/.024,q=(dy-.001)/.023,iris=hypot(p,q)
              c=mix([255,248,221],[202,163,132],v*.84)
              if(iris<1.04){
                c=mix([28,54,79],[116,205,238],.43-.74*q+.11*sin(21*atan2(p,q)))
                c=mix(c,[25,34,46],(iris-.78)*5)
                c=mix(c,[17,24,35],(.63-iris)*12)
                if(hypot(Math.sign(X)*p+.4,q-.35)<.235||hypot(Math.sign(X)*p-.43,q+.19)<.12)
                  return [[255,255,250],[.7,.64,.53],1,0,.19,0]
              }
              return [c,undefined,1,0,.21,0]
            }
            if(r<1.13+.14*v&&v>-.27)c=[62,32,25]
            const crease=bell((dy+.018-3*dx*dx)/.0028)*bell(dx/.047)
              +bell((dy-.037+8*dx*dx)/.0022)*bell(dx/.048)
              +bell((dy-.45*(dx-.045))/.002)*bell((dx-.059)/.021)
              +bell((dy+.009+.5*(dx-.045))/.0026)*bell((dx-.057)/.02)
              +bell((x-.086+1.1*(y-1.346))/.0034)*bell((y-1.352)/.024)
              +bell((y-1.509-1.4*x*x)/.0026)*bell(x/.093)
              +bell((y-1.522-.38*x*x)/.0027)*bell(x/.083)
            c=mix(c,[130,54,36],crease*.88)
            const lip=y-1.301-4.35*x*x-.016*X,arc=1-(x/.08)**2
            if(arc>0){
              if(abs(lip)<.029*arc+.002)c=[163,60,41]
              if(abs(lip)<.023*arc+.002){
                c=lip<-.014*arc?[166,66,55]:[65,23,24]
                if(lip>.002*arc&&lip<.021*arc&&x<.068)
                  return [[255,249,224],[.16,.13,.095],.99,0,.4,0]
              }
            }
            ao-=.23*bell(x/.054)*bell((y-1.348)/.022)
          }
          ao-=.28*clamp((y-1.477)*16)+.23*clamp((x-.145)*14)
          return [c,undefined,ao,0,.61,.13]
        }
        case 'nose':
          c=mix([244,172,123],[226,108,78],.85*bell((y-1.362)/.021))
          c=mix(c,[115,50,34],bell((x-.033)/.009)*bell((y-1.354)/.004))
          return [mix(c,[255,218,173],.72*bell((y-1.379)/.006)*bell((X-.012)/.009)),undefined,1,0,.48,.09]
        case 'ear':case 'skin':
          c=mix([240,167,119],[219,127,91],.82*clamp((.691-y)*7))
          if(tag==='ear')c=mix([231,141,100],[137,59,39],bell((x-.237)/.018)*bell((y-1.406)/.041))
          return [c,undefined,y>1&&tag==='skin'?.71:1-.29*bell((y-.702+.39*(x-.426))/.026),0,.64,.13]
        case 'brow':case 'beard':case 'hair':case 'whisker':{
          const phase=tag==='whisker'?346*(y-.77*x)+2.3*sin(x*39):
            tag==='brow'?350*(y-.42*x)+2*sin(29*x):
            tag==='hair'?59*a+4*sin(23*y+2*a):73*atan2(X,z-.042)+2.8*sin(44*y+4*a)
          const strand=sin(phase+w)+.54*cos(2.29*phase+b)+.33*sin(3.51*phase+g)
          const tone=.43+.18*strand+.16*up+.1*b+.14*bell((y-1.23-.44*x)/.024)
          c=tag==='brow'?mix([47,31,24],[140,120,101],tone):
            mix([66,54,46],[213,207,195],tone)
          if(tag==='beard')ao-=.34*bell((y-1.315)/.027)+.21*clamp((1.21-y)*22)
          if(tag==='hair')ao-=.29*clamp((y-1.439)*26)
          return [c,undefined,ao,0,.58,.2]
        }
        case 'band':case 'crown':{
          const h=y-tilt(X,z)
          c=mix([36,53,77],[86,123,158],.5+.21*up+.14*b+.08*w)
          if(tag==='band')ao=.65-.26*bell((h-1.543)/.006)
          else ao=1-.3*bell((h-1.553-.066*z)/.014)-.21*bell(sin(a*4)/.046)
          return [c,undefined,ao,0,.71,.27]
        }
        case 'visor':return [[32,35,44],undefined,1,0,.23,.04]
        case 'braid':return [mix([35,30,32],[95,81,69],.4+.31*sin(73*a-277*y)+.26*up),undefined,1,0,.46,.12]
        case 'gold':return [[255,194,78],[.23,.114,.016],1,.55,.27,.06]
        case 'snap':case 'tip':return [[192,123,39],[.03,.015,.002],1,.56,.31,.08]
        case 'zip':return [sin(392*y)>0?[204,147,65]:[70,42,28],undefined,.92,.32,.4,.1]
        case 'seam':return [[158,91,22],undefined,.9,0,.47,.11]
        case 'knot':case 'string':return [mix([194,143,78],[255,238,187],.72+.21*sin(345*y+214*x)),undefined,1,0,.7,.13]
        case 'knit':case 'rib':{
          const row=y+.013*bell((y-.89)/.165)*cos(a)
          c=tag==='knit'&&row>.773&&row<1.098&&sin((row-.82)*68)>.02?[255,241,208]:[52,80,112]
          if(tag==='rib'||row<.773)ao=.93+.16*cos(43*a)
          ao*=1-.33*clamp((x-.066)*23)-.38*clamp((y-1.078)*14)
          return [c,undefined,ao,0,.84,.25]
        }
        case 'pants':
          return [mix([31,42,60],[78,96,114],.46+.19*up+.12*b+.08*sin(71*y+4*a)),
            undefined,1-.48*clamp((y-.388)*9)-.32*bell((y-.309)/.016),0,.78,.3]
        case 'tread':case 'sole':return [y>.032?[91,63,43]:[36,31,32],undefined,1,0,.55,.23]
        case 'boot':case 'cuff':
          c=mix([42,34,33],[108,78,57],.41+.23*up+.1*b+.08*sin(108*y)+(tag==='cuff'?.23:0))
          ao=1-.37*bell((y-.227)/.015)-.24*bell((y-.054)/.012)
          return [c,undefined,ao,0,.45,.21]
        default:{
          c=mix([218,136,16],[255,207,67],.59+.22*up+.13*w+.09*b+.067*cos(13*a+8*y))
          if(tag==='shell'){
            ao-=.32*clamp((y-1.026)*9)+.22*bell((x-.215)/.078)*bell((y-.633)/.11)
            if(abs(y-.486-.016*cos(3*a)-.026*max(0,cos(a))**8)<.003)ao*=.68
            if(X*n[0]+z*n[2]<-.1)c=[112,101,68]
          }
          if(tag==='hood')ao=1-.42*bell((y-1.064-x*x)/.045)-.19*bell(x/.005)
          if(tag==='fold'&&up>.37)c=mix([107,96,63],[162,148,96],(up-.37)*2)
          if(tag==='lapel'){
            const fold=y-1.14-.19*(x-.2)
            const edge=x-.194-.54*min(0,fold)
            ao=.91-.16*bell((edge+.07)/.008)-.16*bell((edge-.077)/.006)
            if(X*n[0]<-.05&&z<.13)c=[108,99,66]
            ao-=.42*bell((y-1.136-.19*(x-.2))/.005)*clamp((x-.157)*32)
          }
          if(tag==='pocket')ao=1-.43*clamp((y-.644)*22)-.19*bell((y-.579-.22*(x-.22))/.005)
          if(tag==='flap')ao=.94-.33*bell((y-.698-.22*(x-.25))/.004)
          if(tag==='roll'||tag==='sleeve'){
            const d=y-.727+.42*(x-.416)
            ao=1-.31*bell((d-.055)/.012)-.16*bell((d+.009)/.005)-.19*bell((d-.21)/.021)
          }
          return [c,undefined,ao,0,.47,.17]
        }
      }
    }
    const mesh=finish('Old Sal',options,paint)
    if(!options)return mesh
    mesh.closed=true
    const layout=mesh.points.map((p,i)=>mesh.partTags[i]==='detail'?V.mul(p,2.5):p)
    mesh.partTags=mesh.partTags.map(name=>name==='detail'?'head':name)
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
      for(const s of [-1,1])pup.pose[s>0?'armL':'armR']={rot:[0,0,s*1.1*sin(phase)]}
      pup.pose.head={rot:[1.6*sin(phase),4*sin(phase),0]}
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
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      cloak:[0,.46]
    }
    function influence(name,[x,y]){
      if(name==='head')return 1
      if(name==='cloak'&&y>.89)return .42*clamp((1.23-y)*4)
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
        if(w>0)weights.push([order.indexOf(name),w])
        rest-=w
        name=parent
      }
      return weights
    })
    return model
  }
  return {id:'old_sal',name:'Old Sal',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
