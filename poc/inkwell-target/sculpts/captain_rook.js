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
    function buckle(x,y,z,w,h,r,angle){
      const point=(u,v)=>[x+u*cos(angle),y+v,z-u*sin(angle),r]
      for(const s of [-1,1]){
        stem('brass',4,[point(-w-r*.5,s*h),point(w+r*.5,s*h)])
        stem('brass',4,[point(s*w,-h),point(s*w,h)])
      }
      stem('brass',4,[point(-w,0),point(.12*w,0)])
    }
    const round=t=>Math.sign(t)*abs(t)**.53
    joint('body',[0,.79,0])
    loft('pants',20,[[.711,.146,.10],[.766,.179,.13],[.873,.164,.121],[.915,.154,.115]])
    loft('coat',28,[[.81,.181,.136],[.901,.168,.127],[.99,.172,.13],[1.15,.219,.155],
      [1.225,.245,.146],[1.275,.232,.121],[1.311,.128,.089]])
    oval('skin',[0,1.35,0],[.084,.132,.085],14,5)
    // The two faces of the wool follow the same pleats around the open front.
    function wrap(tag,count,profile,place){
      const rows=Array.from({length:count},(_,i)=>2*i/(count-1)-1)
      const m=profile.length
      sweep(tag,2*m,rows,(u,a,i,j)=>place(profile[j<m?j:2*m-1-j],u,j<m))
    }
    const hem=u=>.117*u**6+.027*cos(3*PI*u)**2+.087*u**24
    joint('cloak',[0,.901,-.126])
    wrap('tails',39,[[.29,.357,.275,.99],[.311,.356,.274,.98],[.397,.334,.254,.93],
      [.555,.282,.207,.79],[.728,.227,.168,.53],[.83,.192,.151,.29],[.91,.169,.129,.21]],
      ([y,w,d,gap],u,inner)=>{
        const t=(.91-y)/.62,a=PI+(PI-gap)*u
        const fold=.022*t*cos(6*PI*u+.28*t)+.007*t*sin(11*PI*u)
        const r=fold-(inner?.018:0)
        return [(w+r)*sin(a),y+t*hem(u),
          (d+r)*cos(a)-.114*t*t]
      })
    bind('body')
    loft('belt',28,[[.861,.178,.14],[.871,.192,.151],[.929,.185,.145],[.939,.173,.134]])
    sweep('plate',12,[[.859,.042],[.87,.059],[.93,.059],[.941,.042]],([y,w],a)=>
      [w*round(sin(a)),y,.154+.014*round(cos(a))])
    loft('vest',14,[[.928,.027,.012,0,.129],[1.032,.066,.021,0,.13],[1.173,.109,.023,0,.143],
      [1.258,.099,.024,0,.118]],([x,y,z])=>[x,y,z-1.42*x*x])
    for(const s of [-1,1]){
      oval('brass',[s*.136,.902,.101],[.01,.011,.011],8,4)
      for(const [x,y,z] of [[.089,.98,.115],[.127,1.057,.111],[.166,1.134,.1]])
        oval('brass',[s*x,y,z],[.014,.014,.013],8,4)
      // Double turn at the notch, with a rolled edge against the chest.
      sweep('lapel',12,[[.948,.026,.04,.139],[1.057,.048,.098,.16],[1.166,.074,.156,.178],
        [1.201,.083,.134,.175],[1.219,.088,.193,.171],[1.291,.109,.161,.142],[1.341,.121,.148,.102]],
        ([y,l,r,d],a)=>{
          const u=.5+.5*s*round(sin(a)),x=l+(r-l)*u
          return [s*x,y,d-1.65*x*x+.016*round(cos(a))+.008*(1-u)]
        })
    }
    wrap('collar',26,[[1.222,.157,.134],[1.294,.168,.151],[1.388,.192,.17],[1.402,.186,.164]],
      ([y,w,d],u,inner)=>{
        const a=PI+2.47*u
        return [(w-(inner?.023:0))*sin(a),y-.082*u**6,(d-(inner?.024:0))*cos(a)-.021]
      })
    loft('silk',12,[[1.023,.021,.008,.04,.14],[1.09,.033,.012,.049,.154],
      [1.178,.036,.014,.038,.181],[1.24,.033,.017,.013,.19]],
      ([x,y,z],a)=>[x,y,z+.004*cos(a*3)-1.6*x*x])
    for(let i=0;i<3;i++){
      const h=1.269+i*.046
      loft('scarf',32,[[h-.044,.12,.136],[h-.019,.139,.155],[h+.012,.142,.16],[h+.039,.119,.148]],
        ([x,y,z],a)=>{
          const f=max(0,cos(a))
          return [x,y-(.079-.006*i)*f*f+(i===1?-.021:.019)*sin(2*a),z+(.069-.016*i)*f*f]
        })
    }
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.233,1.226,0])
      const arm=(tag,rows,count=12)=>stem(tag,count,rows.map(([x,...r])=>[s*x,...r]))
      joint('forearm'+side,[s*.347,.997,0],'arm'+side)
      arm('sleeve',[[.197,1.258,0,.068],[.23,1.218,0,.096],[.251,1.165,0,.092],
        [.289,1.093,0,.077],[.319,1.051,0,.083],[.333,1.018,0,.074],
        [.356,.989,0,.083],[.374,.946,.009,.079],[.39,.906,.018,.062]])
      arm('glove',[[.423,.843,.032,.05],[.449,.792,.045,.047,.054],
        [.47,.747,.056,.049,.064],[.479,.717,.062,.037,.055]])
      arm('glove',[[.452,.774,.08,.025],[.437,.739,.106,.026],[.429,.714,.122,.019],[.432,.699,.126,.01]],8)
      for(let i=0;i<4;i++){
        const z=.021+.029*i,y=.638+.006*(i-2)**2,x=.507-.005*i
        arm('glove',[[.472,.738,z,.018,.016],[x,.704,z,.02,.016],
          [x+.003,y+.032,z+.006,.018,.015],[x-.011,y+.007,z+.012,.014],[x-.02,y,z+.015,.007]],8)
      }
      arm('bracer',[[.369,.959,.005,.076],[.374,.948,.008,.089],[.382,.927,.011,.085],
        [.39,.916,.014,.076],[.432,.83,.033,.056],[.443,.807,.04,.063],[.45,.794,.043,.053]])
      // Tilt each shoulder board forward so the crest is visible below the rim.
      bind('arm'+side)
      const board=([x,y,z])=>[s*.249+x,1.292+y-.36*s*x-.48*z,z+.012]
      const panel=(tag,rows)=>sweep(tag,16,rows,([h,w,d],a)=>board([w*round(sin(a)),h,d*round(cos(a))]))
      panel('brass',[[-.051,.084,.092],[-.026,.09,.098],[-.006,.09,.098],[.003,.082,.09]])
      panel('bronze',[[0,.077,.083],[.008,.074,.081]])
      oval('brass',board([0,.01,-.052]),[.017,.013,.017],10,4)
      const crown=(x,z)=>[...board([x,.013,z]),.007]
      stem('gold',6,[crown(-.038,.049),crown(-.049,.002),crown(-.021,.021),crown(0,-.014),
        crown(.021,.021),crown(.049,.002),crown(.038,.049)])
      stem('gold',6,[crown(-.042,.05),crown(.042,.05)])

      joint('leg'+side,[s*.101,.787,0])
      joint('shin'+side,[s*.13,.441,.009],'leg'+side)
      loft('pants',16,[[.347,.069,.071,.14*s],[.395,.074,.08,.139*s],[.419,.08,.089,.132*s,.011],
        [.45,.086,.092,.129*s,.013],[.513,.088,.094,.123*s],[.654,.101,.109,.107*s],
        [.762,.099,.104,.094*s],[.802,.083,.094,.092*s]])
      loft('strap',14,[[.553,.095,.105,s*.117],[.595,.101,.111,s*.114]],
        ([x,y,z])=>[x,y+.21*(s*x-.115),z])
      const foot=(tag,rows)=>sweep(tag,17,rows,([y,w,d,h=0],a)=>{
        const u=w*round(sin(a)),v=h+d*round(cos(a))
        return [s*(.148+.18*v)+.984*u,y,.984*v-s*.18*u]
      })
      foot('sole',[[0,.073,.134,.049],[.01,.082,.146,.049],[.034,.081,.145,.049],[.041,.076,.138,.049]])
      foot('boot',[[.032,.079,.141,.049],[.06,.08,.141,.049],[.082,.075,.127,.037],
        [.105,.068,.102,.019],[.148,.062,.073],[.182,.06,.069],[.27,.076,.081],[.371,.081,.085]])
      foot('strap',[[.119,.073,.092,.01],[.15,.069,.079,.004]])
      foot('cuff',[[.327,.081,.086],[.339,.089,.091],[.383,.095,.099],[.398,.093,.097]])
      buckle(.22*s,.361,.082,.021,.015,.006,.65*s)
      buckle(.205*s,.137,.082,.019,.013,.006,.65*s)
    }
    joint('head',[0,1.382,0])
    const portrait=new Set()
    sweep('face',52,[[1.36,.055,.074,.092],[1.371,.08,.108,.079],[1.397,.116,.136,.059],
      [1.429,.139,.146,.046],[1.457,.154,.156,.038],[1.48,.166,.162,.032],
      [1.501,.175,.172,.025],[1.525,.183,.18,.019],[1.546,.187,.181,.017],
      [1.564,.188,.182,.016],[1.58,.189,.183,.015],[1.597,.19,.185,.014],
      [1.617,.191,.187,.013],[1.642,.193,.189,.01],[1.698,.189,.179,.01],
      [1.756,.166,.158,.005],[1.804,.113,.11,0]],([y,w,d,h],a)=>{
        const u=a-.4*sin(a),x=w*sin(u),z=d*cos(u)+h
        const socket=hypot((abs(x)-.084)/.051,(y-1.561)/.032)
        const cheek=.013*bell((abs(x)-.114)/.054)*bell((y-1.516)/.032)
        const ridge=.018*bell((abs(x)-.084)/.062)*bell((y-1.597-.21*(abs(x)-.081))/.021)
        const nose=bell(x/.023)*(.036*bell((y-1.514)/.065)+.016*bell((y-1.491)/.02))
        const lip=.009*bell(x/.057)*bell((y-1.439)/.016)
        const p=[x,y,z+clamp(z*9)*(cheek+ridge+nose+lip+.021*bell(socket/.78)-.014*bell(socket/1.35))]
        if(z>.086)portrait.add(p)
        return p
      })
    for(const s of [-1,1]){
      oval('ear',[s*.187,1.522,.039],[.042,.057,.041],14,6,
        ([x,y,z])=>[x+s*(.24*(y-1.52)-.016*bell((z-.05)/.023)*bell((y-1.529)/.03)),y,z-.5*(s*x-.187)])
    }
    loft('hair',32,[[1.396,.126,.134],[1.474,.194,.194],[1.556,.217,.209],[1.656,.23,.223],
      [1.731,.219,.207],[1.802,.172,.17],[1.844,.106,.114],[1.86,.042,.061]],
      ([x,y,z],a,i)=>{
        const r=.008*sin(10*a+16*y)+.005*cos(7*a-13*y)
        return [x+r*sin(a)-.022*(i/7)**3,y+max(0,cos(a))**1.55*[.304,.237,.177,.13,.09,.04,.008,0][i],
          z-.027+r*cos(a)]
      })
    for(const s of [-1,1]){
      for(let i=0;i<5;i++){
        const a=1.69+.328*i,h=1.447-.053*i/4+.015*sin(8*i+s)
        const tuft=(t,y,r,w)=>[s*r*sin(a+t),y,r*cos(a+t)-.025,w]
        stem('hair',8,[tuft(-.14,1.699,.181,.048),tuft(-.1,1.605,.197,.063),
          tuft(.03,1.535,.194,.061),tuft(.18,h+.05,.174,.042),
          tuft(.19,h+.018,.188,.022),tuft(.14,h-.011,.222,.002)])
        stem('hair',8,[tuft(-.29,1.788,.109,.045),tuft(-.28,1.744,.179,.056),
          tuft(-.19,1.673,.212,.063),tuft(.036,1.597,.218,.045),
          tuft(.21,1.554+.023*sin(i*3),.226,.034),tuft(.49,1.541+.036*sin(i*3),.258,.002)])
      }
      stem('hair',9,[[s*.152,1.716,.085,.056],[s*.19,1.635,.078,.049],[s*.184,1.555,.083,.03],
        [s*.178,1.504,.088,.003]])
      stem('hair',9,[[s*.122,1.76,.063,.046],[s*.172,1.734,.098,.066],[s*.217,1.681,.088,.054],
        [s*.233,1.635,.066,.046],[s*.255,1.609,.032,.027],[s*.297,1.624,-.028,.002]])
      const lift=s<0?.017:0
      stem('fringe',11,[[.042,1.697,.168,.014],[.041+s*.022,1.744,.169,.037],
        [.034+s*.057,1.772,.156,.049],[.03+s*.089,1.777+lift,.146,.061],
        [.02+s*.126,1.748+lift,.145,.06],[s*.167,1.694+lift,.135,.054],
        [s*.19,1.639+lift,.131,.04],[s*.21,1.593+lift,.111,.022],
        [s*(s<0?.258:.205),1.559+lift,.094,.002]])
    }
    stem('fringe',10,[[.044,1.711,.166,.015],[.009,1.752,.175,.038],[-.034,1.754,.182,.043],
      [-.072,1.714,.186,.044],[-.106,1.665,.178,.041],[-.142,1.631,.156,.024],[-.19,1.613,.142,.002]])
    stem('fringe',9,[[.044,1.745,.172,.021],[-.002,1.733,.195,.027],[-.026,1.696,.202,.02],
      [-.038,1.651,.204,.013],[-.029,1.613,.211,.002]])
    stem('fringe',10,[[.035,1.734,.158,.034],[-.013,1.789,.139,.055],[-.081,1.793,.126,.065],
      [-.154,1.753,.132,.06],[-.206,1.716,.116,.045],[-.246,1.711,.097,.028],[-.294,1.737,.066,.002]])
    stem('hair',10,[[.077,1.772,.015,.041],[.023,1.812,.037,.059],[-.054,1.829,.042,.053],
      [-.129,1.842,.032,.036],[-.168,1.863,.019,.019],[-.203,1.896,.013,.002]])
    stem('fringe',9,[[.045,1.733,.149,.034],[.07,1.782,.134,.036],[.096,1.834,.103,.021],
      [.062,1.864,.078,.012],[.018,1.888,.065,.002]])
    stem('fringe',8,[[.098,1.773,.14,.029],[.132,1.735,.177,.037],[.15,1.685,.182,.025],
      [.153,1.64,.17,.014],[.136,1.597,.154,.002]])
    stem('hair',6,[[-.126,1.642,.123,.031],[-.195,1.597,.112,.039],[-.247,1.581,.079,.023],[-.292,1.59,.026,.002]])
    const ink=[37,27,27],brass=[[174,126,64],[.026,.012,.002],1,.53,.36,.21]
    const gold=[[234,182,86],[.063,.032,.005],1,.48,.31,.12]
    function paint(tag,[X,y,z],n,w,b,g){
      const x=abs(X),a=atan2(X,z+.026),up=n[1]
      let c,ao=1
      switch(tag){
        case 'face':{
          c=mix([191,118,80],[234,174,128],(y-1.348)*7)
          c=mix(c,[210,107,71],.41*bell((x-.119)/.057)*bell((y-1.512)/.034))
          if(z>.086){
            const dx=x-.084,dy=y-1.561,u=dx/.048,v=(dy-.132*dx)/.0195
            const r=hypot(u,v*(v<0?1.12:1))+.29*abs(u*v)
            c=mix(c,[143,75,49],.65*clamp((1.63-r)*1.7))
            if(r<1){
              const p=(dx+.005)/.022,q=(dy-.003)/.024,iris=hypot(p,q)
              let eye=mix([255,250,234],[190,138,102],(v-.1)*1.17)
              if(iris<1){
                eye=mix([95,48,15],[236,162,47],.44-.69*q+.07*sin(24*atan2(p,q)))
                eye=mix(eye,ink,(iris-.75)*5)
                eye=mix(eye,[26,18,19],(.57-hypot(p,q-.06))*18)
                if(hypot(Math.sign(X)*p+.37,q-.32)<.22||hypot(Math.sign(X)*p-.39,q+.39)<.106)
                  return [[255,255,245],[.57,.52,.41],1,0,.2,0]
              }
              return [eye,undefined,1,0,.26,0]
            }
            if(r<1.13+.21*v&&v>-.12||u>.88&&u<1.23&&abs(v-.28-.7*(u-1))<.16)c=ink
            const brow=y-1.606-.33*dx+14*max(0,dx-.009)**2+.004*bell((dx+.042)/.016)
            if(abs(dx)<.064&&abs(brow)<(.0097-.048*dx)*clamp((.064-abs(dx))/.017))
              c=mix(ink,[78,60,48],.14+.09*sin(522*dx+277*brow+b))
            const furrow=bell((x-.021-1.1*(y-1.599))/.003)*bell((y-1.601)/.009)
            c=mix(c,[129,69,42],.64*furrow)
            const nose=bell((y-1.489)/.017)*bell(x/.034)
            c=mix(c,[205,107,77],.61*nose)
            c=mix(c,[101,49,36],.89*bell((x-.016)/.006)*bell((y-1.481)/.0035))
            c=mix(c,[255,228,178],.57*bell((y-1.501)/.003)*bell(x/.009))
            const beard=clamp((1.402+.68*x-y)*58)+.45*bell((y-1.457)/.008)*bell(x/.046)
            const fleck=sin(846*X+261*y+2*b)*cos(y*536+5*g)
            c=mix(c,[84,62,49],clamp((z-.087)*22)*beard*(.119+.185*clamp(4*fleck-2)+.085*g))
            const lip=y-1.437-1.58*x*x+.117*X
            if(x<.061&&abs(lip)<.0034-.018*x||hypot(x-.058,lip)<.0047)c=[84,36,25]
            else if(abs(lip+.009)<.005&&x<.032)c=mix(c,[255,201,150],.57)
            ao-=.2*bell((lip+.019)/.004)*bell(x/.023)+.2*bell((y-1.473)/.007)*bell(x/.022)
          }
          ao-=.32*clamp((y-1.599)*8)+.23*clamp((x-.132)*14)
          return [c,undefined,ao,0,.65,.12]
        }
        case 'skin':case 'ear':
          c=mix([214,142,99],[132,65,44],tag==='ear'?bell((z-.054)/.021)*bell((y-1.529)/.034):.18)
          return [c,undefined,1,0,.64,.15]
        case 'hair':case 'fringe':{
          const u=tag==='fringe'?5*hypot(X-.043,y-1.562)-.87*x:a+.14*sin(17*y+2*a)
          const strand=sin(38*u+w)+.66*sin(85*u+b)+.38*cos(146*u+g)
          const gleam=bell((y-1.724-.042*cos(3*a)-.008*strand)/.028)
          c=mix([24,23,29],[89,91,99],.32+.22*up+.13*strand+.39*gleam+.13*b+.1*w)
          return [c,undefined,1-.34*clamp((1.569-y)*6),0,.56,.17]
        }
        case 'brass':return brass
        case 'gold':return gold
        case 'bronze':return [[105,69,38],undefined,.94,.43,.41,.23]
        case 'plate':{
          const h=y-.9
          if(x>.047||abs(h)>.031||abs(x+abs(h)-.024)<.005)return gold
          return [[120,74,36],undefined,1,.46,.39,.2]
        }
        case 'scarf':case 'silk':{
          const fold=tag==='silk'?sin(251*X+16*y):sin(154*y+5*sin(2*a))
          c=mix([103,56,25],[221,153,73],.558+.32*up+.073*fold+.13*w+.083*b)
          ao=1-.26*clamp((y-1.309)*21)
          break
        }
        case 'coat':case 'tails':case 'sleeve':case 'collar':case 'lapel':{
          const edge=tag==='lapel'||tag==='collar'
          c=mix([35,32,43],[106,92,99],.39+.19*up+.15*w+.08*b+.065*cos(11*a+6*y)+(edge?.23:0))
          if(tag==='tails'){
            const u=clamp((PI-atan2(x/.357,(z+.114)/.275))/(PI-.99))
            const h=y-.29-hem(u)
            ao=(n[2]*z+n[0]*X<0?.62:1)-.29*clamp((y-.735)*7)
            if(abs(h-.032)<.005)c=[143,105,69]
            if(z<0&&abs(x-.105+.12*(y-.29))<.005)ao*=.66
          }
          if(tag==='sleeve'){
            const v=y+.48*(x-.286)
            if(abs(v-1.108)<.007||abs(v-1.087)<.003)return brass
            ao=1-.32*clamp((v-1.124)*11)-.16*bell((v-1.036)/.016)
          }
          if(tag==='coat')ao=1-.36*bell((y-.906)/.063)-.31*clamp((y-1.17)*11)
          if(tag==='lapel'){
            const seam=x-.026-.216*(y-.948)
            if(seam<.007)c=[53,41,45]
            else if(seam<.013)c=[114,95,84]
            if(abs(y-1.138-.55*(x-.111))<.004&&abs(x-.111)<.016)c=ink
          }
          break
        }
        case 'pants':case 'vest':
          c=mix([30,28,36],[84,79,84],.49+.23*up+.12*b+.11*cos(71*y+4*a))
          ao=1-.38*clamp((y-.61)*6)*clamp((.99-y)*12)
          if(tag==='vest'&&abs(X+.34*(y-1.058))<.006)c=[34,27,27]
          break
        case 'sole':c=y<.026?[32,24,26]:[95,59,40];break
        case 'bracer':case 'boot':case 'belt':case 'glove':case 'strap':case 'cuff':{
          const band=['belt','strap','cuff'].includes(tag)
          c=mix([38,26,30],[111,73,54],.35+.15*up+.1*w+.1*b+.066*cos(79*y+5*a)+(band?.29:0))
          if(tag==='bracer'){
            const v=y+.47*(x-.373)
            if(abs(v-.94)<.009||abs(v-.842)<.006)return brass
          }
          if(tag==='cuff'&&abs(y-.383)<.006)return brass
          if(tag==='belt'&&abs(y-.9)>.028)c=[59,36,33]
          if(tag==='boot')ao=1-.3*bell((y-.148)/.038)-.29*clamp((y-.292)*22)
          return [c,undefined,ao,0,.51,.31]
        }
      }
      return [c,undefined,ao,0,.79,.39]
    }
    const mesh=finish('Captain Rook',options,paint)
    if(!options)return mesh
    mesh.closed=true
    const {unwrap}=require('@shapeshift-labs/ink-studio/cli/glb-uv')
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
        if(!detail.has(i))detail.set(i,layout.push(V.mul(mesh.points[i],3.65))-1)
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
      pup.pose.head={rot:[1.1*sin(phase),2.4*sin(phase),0]}
      pup.pose.cloak={rot:[1.2*sin(phase),0,.8*sin(phase)]}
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
    // Blend along each limb, so a nearby hand cannot influence the belt.
    // The arm coordinate follows the 26 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      head:[-.055,.024],cloak:[.012,.188]
    }
    function influence(name,[x,y]){
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind==='head'?y-py:
        kind.endsWith('arm') ? .898*(py-y)+.44*(abs(x)-abs(px)):py-y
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
  return {id:'captain_rook',name:'Captain Rook',seed:47,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
