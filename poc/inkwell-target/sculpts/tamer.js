const meadow=require('./meadow')
module.exports=kit=>{
  const {KIT:K}=kit
  const {sin,cos,abs,hypot,max,min,PI}=Math
  function build(seed,options) {
    const {B,S,loft,oval,stem,finish,bind,mix,clamp}=meadow(kit,seed)
    const tags=K.deform.tags(S),parts={}
    function joint(name,pivot,parent='body') {
      bind(name)
      parts[name]={pivot,parent:name==='body'?undefined:parent,slices:1}
      S.ball(pivot,.06,[1,2,3],{tag:name,res:.029})
    }
    joint('body',[0,.68,0])
    loft('tunic',23,[[.52,.208,.151],[.54,.22,.16],[.72,.157,.118],[.95,.213,.145],[1.064,.19,.11],[1.1,.082,.08]],
      ([x,y,z],a)=>[x,y+.018*sin(5*a)*clamp((.71-y)*8),z])
    loft('belt',24,[[.68,.178,.132],[.69,.191,.142],[.756,.187,.14],[.765,.174,.13]])
    oval('skin',[0,1.15,0],[.09,.14,.088])
    // Pleated shoulder mantle and rolled hood
    loft('linen',28,[[.817,.269,.196],[.829,.286,.209],[.88,.282,.195],[1.025,.24,.157],[1.09,.208,.137],[1.132,.118,.112]],
      ([x,y,z],a,i)=>{
        const f=1-i/5, ripple=1+.047*cos(9*a)*f
        return [x*ripple,y+f*(.084*abs(sin(a))-.046*cos(a)+.014*sin(a*4)),z*ripple]
      })
    loft('scarf',28,[[1.029,.166,.145],[1.07,.221,.208],[1.13,.236,.207],[1.202,.19,.178],[1.211,.104,.11]],
      ([x,y,z],a)=>[x,y-.046*cos(a)+.023*sin(2*a),z-.019])
    loft('fold',40,[[1.041,.19,.185],[1.067,.244,.228],[1.108,.241,.226],[1.128,.209,.19]],
      ([x,y,z],a)=>[x,y-.046*cos(a)+.061*sin(a+.3),z-.009])
    stem('fold',14,[[.147,1.154,.126,.034],[.098,1.112,.189,.03],
      [-.013,1.063,.201,.032],[-.13,1.057,.145,.024],[-.19,1.076,.082,.018]])
    // Satchel strap follows the surface over the chest.
    stem('strap',12,[[-.175,1.11,.114,.035,.016],[-.106,1.02,.193,.038,.027],
      [.012,.915,.212,.038,.027],[.145,.824,.194,.038,.026],[.232,.717,.117,.035,.014]])
    const bag=([x,y,z])=>[x-.037+.16*(y-.62),y-.14*(x-.239),z+.007*cos(56*y+14*x)]
    loft('bag',16,[[.48,.082,.049,.24,.105],[.5,.116,.071,.24,.105],[.54,.125,.085,.24,.105],
      [.68,.12,.081,.24,.105],[.719,.098,.063,.24,.105]],bag)
    loft('flap',16,[[.573,.093,.078,.24,.116],[.613,.122,.091,.24,.116],[.703,.125,.093,.24,.116],[.738,.102,.061,.24,.116]],([x,y,z])=>bag([x,y+.024*((x-.24)/.12)**2,z]))
    for(const x of [.131,.349])oval('gusset',[x,.594,.103],[.026,.096,.067],12,6,bag)
    const hardware=(tag,n,rows)=>stem(tag,n,rows.map(([x,...rest])=>[x-.037,...rest]))
    loft('belt',10,[[.553,.022,.01,.203,.194],[.61,.025,.015,.203,.206],[.69,.025,.01,.203,.202]])
    hardware('gold',8,[[.211,.629,.224,.008],[.269,.629,.224,.008]])
    hardware('gold',8,[[.211,.587,.224,.008],[.269,.587,.224,.008]])
    for(const x of [.211,.24,.269])hardware('gold',8,[[x,.582,.224,.008],[x,.634,.224,.008]])
    oval('gold',[-.067,1.015,.217],[.043,.045,.02],10,5)
    loft('gold',10,[[.556,.032,.032,-.076,.169],[.578,.055,.055,-.076,.169],[.677,.052,.052,-.076,.169],[.718,.018,.018,-.076,.169]])
    loft('lamp',10,[[.58,.056,.056,-.076,.169],[.633,.064,.064,-.076,.169],[.67,.054,.054,-.076,.169]])
    for(const s of [-1,1]){
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.204,1,0])
      const arm=(tag,rows)=>stem(tag,14,rows.map(([x,y,z,r])=>[s*x,y,z,r]))
      arm('tunic',[[.183,1.038,0,.065],[.217,1.008,0,.085],[.249,.921,0,.088],[.272,.86,0,.072]])
      arm('linen',[[.253,.916,0,.084],[.259,.901,0,.096],[.28,.851,0,.09],[.284,.842,0,.074]])
      joint('forearm'+side,[s*.304,.76,0],'arm'+side)
      // Continuous elbow rings keep the skin closed through flexion.
      arm('skin',[[.27,.883,0,.066],[.287,.805,0,.061],[.296,.779,0,.06],
        [.304,.76,0,.061],[.313,.738,.004,.061],[.325,.709,.009,.06],
        [.348,.654,.02,.051],[.377,.583,.034,.042]])
      arm('belt',[[.344,.666,.018,.057],[.362,.617,.027,.054],[.372,.595,.031,.047]])
      arm('wrap',[[.361,.625,.026,.056],[.37,.603,.03,.059],[.374,.594,.032,.049]])
      oval('skin',[s*.389,.555,.045],[.051,.065,.054],12,6)
      arm('skin',[[.38,.578,.07,.033],[.353,.546,.093,.028],[.346,.524,.098,.021],[.349,.516,.096,.012]])
      for(let j=-1;j<=1;j++){
        const z=.047+j*.032,y=.463+.011*abs(j)-.006*j
        stem('skin',8,[[s*.395,.538,z,.035,.021],[s*.401,y+.029,z,.03,.02],
          [s*.391,y+.009,z,.023,.018],[s*.381,y,z,.012,.012]])
      }
      joint('leg'+side,[s*.108,.63,0])
      const leg=(tag,rows)=>loft(tag,14,rows.map(([y,w,d,x,z])=>[y,w,d,x*s,z]),
        ([x,y,z],a)=>[x,y+(tag==='cuff'?.018*s*sin(a)-.009*cos(a):tag==='boot'&&y>.16?.009*sin(2*a+45*y):0),z])
      joint('shin'+side,[s*.13,.396,.008],'leg'+side)
      leg('pants',[[.25,.075,.078,.142,0],[.32,.082,.082,.137,0],[.355,.081,.082,.134,.003],
        [.378,.082,.085,.132,.006],[.396,.083,.088,.13,.008],[.419,.085,.088,.128,.008],
        [.45,.088,.09,.125,.006],[.56,.1,.102,.114,0],[.66,.093,.09,.101,0]])
      leg('boot',[[0,.101,.158,.155,.051],[.032,.113,.17,.155,.051],[.082,.111,.165,.155,.052],
        [.122,.102,.146,.153,.041],[.145,.088,.104,.147,.009],[.204,.081,.086,.145,0],[.31,.099,.102,.14,0]])
      leg('sole',[[0,.109,.168,.155,.052],[.012,.116,.177,.155,.052],[.04,.116,.177,.155,.052],[.05,.11,.17,.155,.052]])
      leg('toe',[[.043,.089,.065,.155,.16],[.076,.093,.069,.155,.158],[.11,.082,.061,.155,.147],[.128,.057,.039,.155,.136]])
      leg('boot',[[.197,.084,.09,.145,0],[.216,.097,.098,.145,.004],[.229,.088,.088,.145,0],[.242,.096,.096,.143,-.004],[.259,.086,.09,.142,0]])
      leg('wrap',[[.155,.092,.105,.147,.009],[.164,.098,.109,.147,.009],[.204,.092,.098,.145,0]])
      oval('gold',[.18*s,.18,.106],[.023,.021,.013],8,4)
      leg('cuff',[[.256,.098,.1,.141,0],[.267,.111,.11,.141,0],[.308,.105,.108,.139,0],[.32,.087,.09,.139,0]])
    }
    function capeFold(x,t){
      return cos(7*x/(.18+.16*t)+.7*t)
    }
    joint('cloak',[0,1.087,-.136])
    loft('cape',52,[[.38,.313,.049],[.399,.335,.066],[.47,.322,.071],[.57,.315,.068],[.69,.302,.074],[.81,.277,.076],[.92,.251,.083],[1.023,.221,.063],[1.108,.16,.066]],
      ([x,y,z],a)=>{
        const t=(1.108-y)/.73
        return [x-.064*t*t,y+t*(.065*sin(a)**2+.019*cos(5*a)),z-.122-.206*t*t-.108*t+(.021+.047*t)*capeFold(x,t)+.017*sin(13*x)]
      })
    joint('head',[0,1.162,0])
    // A rounded cheek patch lifts the corners of the smile.
    loft('face',56,[[1.151,.067,.087,0,.045],[1.164,.1,.117,0,.042],[1.183,.137,.148,0,.038],
      [1.206,.169,.17,0,.035],[1.232,.192,.185,0,.031],[1.254,.205,.194,0,.028],
      [1.277,.214,.2,0,.025],[1.302,.221,.205,0,.021],[1.329,.225,.209,0,.017],
      [1.357,.228,.21,0,.014],[1.398,.23,.211,0,.011],[1.44,.226,.208,0,.009],[1.535,.191,.177],[1.584,.11,.118]],
      ([x,y,z])=>[x,y,z+.017*clamp(z*8)*Math.exp(-((abs(x)-.096)**2/.005+(y-1.268)**2/.0022))])
    oval('nose',[0,1.281,.224],[.024,.021,.022],10,5)
    oval('hair',[0,1.407,-.068],[.254,.241,.217],22,9)
    for(const s of [-1,1]){
      oval('skin',[s*.221,1.285,.014],[.045,.063,.047])
      for(let i=0;i<7;i++){
        const a=i*.336+.94
        stem('hair',8,[[s*.194*sin(a),1.478,.19*cos(a)-.014,.084],
          [s*.223*sin(a+.07),1.385,.243*cos(a+.07)-.023,.075],
          [s*.242*sin(a+.04*sin(i)),1.321,.254*cos(a)-.037,.058],
          [s*.26*sin(a-.09),1.274+.03*cos(7*a),.265*cos(a-.06)-.068,.034],
          [s*.277*sin(a-.23),1.216+.06*cos(7*a)+.021*s*sin(i),.264*cos(a-.19)-.079,.004]])
      }
    }
    for(const [x,u,y] of [[-.135,-.206,1.342],[-.048,-.158,1.376],[.053,-.076,1.399],[.135,.178,1.377],[.182,.218,1.313]]){
      stem('hair',10,[[x,1.54,.19-2*x*x,.073],[x-.013,1.477,.218-2*x*x,.062],[(x+u)*.5,1.429,.24-.5*(x+u)**2,.043],[u,y,.235-2*u*u,.005]])
    }
    // Soft peaked cap with a turned leather band and a leaf pin.
    loft('cap',40,[[1.462,.267,.273],[1.509,.293,.301],[1.532,.284,.292],[1.549,.301,.306],[1.592,.296,.292,-.013,-.022],
      [1.644,.255,.26,-.037,-.052],[1.689,.172,.182,-.06,-.082],[1.712,.077,.086,-.07,-.091]],
      ([x,y,z],a)=>{
        const pleat=.021*cos(8*a+14*y)*clamp((1.69-y)*9)
        return [x+pleat*sin(a),y+.09*x+.5*pleat,z+pleat*cos(a)]
      })
    loft('hatband',28,[[1.453,.264,.272],[1.461,.288,.303],[1.511,.297,.313],[1.525,.282,.294]],
      ([x,y,z])=>[x,y+.046*x,z+max(z,0)*.16])
    oval('gold',[.189,1.505,.259],[.043,.049,.028],10,5)
    const plume=[],shaft=[]
    for(let i=0;i<=24;i++){
      const t=i/24,x=.19+.052*t+.128*t*t,y=1.51+.336*t-.099*t*t,z=.262-.069*t
      const width=.005+.049*sin(PI*t)**.8
      plume.push([x,y,z,width*([9,15,19,22].includes(i) ? .72 : 1),.012-.008*t])
      shaft.push([x,y,z+.011,.008-.006*t])
    }
    stem('leaf',8,plume)
    stem('shaft',4,shaft)

    const green=[53,107,85], cream=[183,153,111], gold=[205,135,51]
    function paint(tag,[X,y,z],n,w,b,g) {
      const x=abs(X), h=y+.019*w+.008*b
      let c,ao=1
      switch(tag){
        case 'face': {
          c=mix([191,91,67],[225,151,105],clamp((y-1.144)*8))
          c=mix(c,[223,92,77],.81*Math.exp(-((x-.136)**2/.003+(y-1.27)**2/.0012)))
          if(z>.103){
            const dx=x-.094,dy=y-1.33,u=dx/.044,v=(dy-.075*dx)/.054,r=hypot(u*(1+.09*v),v)
            c=mix(c,[154,67,46],(1.32-r)*1.48)
            if(r<1.05){
              c=mix([67,24,22],[238,143,43],.25-.97*v)
              c=mix(c,[55,20,19],(r-.86)*5)
              c=mix(c,[25,13,20],(1-hypot(u/.65,(v-.074)/.72))*12)
              if(hypot(Math.sign(X)*dx+.012,dy-.018)<.0125||hypot(Math.sign(X)*dx-.012,dy+.014)<.0095)
                return [[255,255,250],[.55,.52,.46],1,0,.21,0]
              return [c,undefined,1,0,.29,0]
            }
            if(v>.14&&r<1.15+.09*v)c=[54,21,20]
            if(hypot(x-.05,y-1.243)<.005)c=[116,40,30]
            if(abs(y-1.411+6*dx*dx)<.008&&abs(dx)<.047)c=[79,32,19]
            if(abs(y-1.226-6.6*X*X)<.009-.094*x&&x<.051)c=[91,29,25]
          }
          ao=1-.51*clamp((y-1.342)*9)-.16*clamp((x-.14)*13)
          return [c,undefined,ao,0,.60,0]
        }
        case 'strap':{
          const seam=abs(X+1.18*(y-.925))
          c=abs(seam-.039)<.007&&cos(108*(X-y))>0?[185,113,52]:[119,52,26]
          break
        }
        case 'skin':return [[221,139,95],undefined,1-.4*clamp(1-abs(y-.595)*27)-.32*clamp(1-abs(y-.84)*21),0,.60,.07]
        case 'nose':return [[219,114,78],undefined,.98,0,.60,0]
        case 'hair': {
          const strand=sin(29*Math.atan2(X,z+.05)+7*y+2*w)
          const glint=Math.exp(-((y-1.342+.012*strand)**2/.00065))
          ao=1-.46*clamp((y-1.368)*11)
          c=mix([68,26,20],[186,84,34],.4+.42*b+.16*strand+.21*glint)
          return [c,undefined,ao,0,.53,.66]
        }
        case 'hatband': c=y-.046*X>1.5?[155,76,36]:[69,49,32];break
        case 'cap': ao=1-.58*clamp(1-abs(y-.046*X-1.533)*49);c=mix([32,75,65],[115,159,99],(h-1.48)*3.8+.12*sin(10*Math.atan2(X,z)));break
        case 'shaft':c=[238,177,77];break
        case 'leaf': {
          const t=clamp((y-1.51)*4.4)
          const barb=sin(155*y-82*X)
          c=mix([127,46,23],[202,138,48],t+.12*barb+.15*n[0])
          break
        }
        case 'linen':case 'cape':{
          const hem=tag==='cape'?y-.38-.68*(X+.06)**2:y-.817-.31*x+.046*z/.2
          c=mix(cream,[161,122,78],.23-.22*n[1]+.38*w)
          if(tag==='cape'){
            const t=(1.108-y)/.73
            ao=1-.16*(1+capeFold(X+.064*t*t,t))
          }
          if(hem<.067)c=green
          ao*=1-.35*clamp((y-.925)*10)-.42*clamp(1-abs(X+1.21*(y-.926))*12)*clamp(z*7)
          if(abs(hem-.075)<.009||abs(hem-.023)<.006&&sin(132*X+35*z)>0)c=gold
          if(tag==='cape'&&z<-.25){
            const r=hypot(X+.018,y-.69)
            const a=Math.atan2(X+.018,y-.69)
            if(abs(r-.133)<.011||r<.033||r<.113&&abs(sin(3*a))<1-abs(r-.072)*21)c=green
            if(r<.025||r>.151&&r<.175&&cos(a*6)>.84)c=gold
          }
          break
        }
        case 'fold': c=mix([23,74,61],[110,161,94],.55+.44*n[1]);ao=1-.58*clamp((y-1.049)*11)-.24*clamp(1-abs(y-1.06-.27*X)*65);break
        case 'scarf': ao=1-.56*clamp((y-1.025)*9);c=mix([30,68,60],[105,157,98],.48+.52*n[1]);break
        case 'tunic':ao=1-.35*clamp(1-abs(y-.769)*22);c=h<.568?[183,107,43]:[46,90,79];break
        case 'pants':c=[65,53,54];break
        case 'gold':return [gold,[.066,.026,.003],1,.64,.30]
        case 'lamp':{
          if(abs(sin(3*Math.atan2(X+.076,z-.169)))<.35||y<.592||y>.662)return [[122,67,26],undefined,1,.65,.30]
          return [[186,114,27],[.47,.17,.016],1,0,.32]
        }
        case 'wrap':c=y<.193?[78,41,29]:[173,89,43];break
        case 'sole':c=y>.032?[101,54,30]:[41,27,26];break
        case 'toe':c=mix([82,38,22],[152,73,34],(z-.11)*9);break
        case 'bag':ao=1-.52*clamp((y-.548)*21);c=[116,55,30];break
        case 'gusset':c=[72,33,22];break
        case 'boot':ao=1-.58*clamp((y-.21)*19);c=y<.048?[48,33,32]:mix([75,38,28],[158,77,38],.4+z*2+.33*sin(71*h));break
        case 'cuff': c=y-.018*(x-.14)/.108+.009*z/.11>.296?gold:mix([78,39,28],[144,73,36],(y-.254)*25);break
        case 'flap':c=y+.14*(X-.202)-.024*((X-.203)/.12)**2<.594?[201,119,51]:[153,74,36];break
        default:c=mix([77,35,25],[158,76,40],.45+.5*n[1]+w)
      }
      const leather=['strap','belt','boot','wrap','toe','cuff','bag','flap','hatband','gusset'].includes(tag)
      return [c,undefined,ao,0,leather ? .46 : .88,.48]
    }
    const mesh=finish('Young Tamer',options,paint)
    if(!options)return mesh
    S.bake()
    for(const name in parts)parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const phase=t*2*PI/3
      pup.pose.head={rot:[1.6*sin(phase),4*sin(phase),0]}
      pup.pose.cloak={rot:[4*sin(phase),0,2*sin(phase)]}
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
    // The arm coordinate follows the 22 degree slope of the sleeve.
    const weightZones={
      arm:[-.068,.082],forearm:[-.116,.116],
      leg:[-.04,.105],shin:[-.128,.128],
      head:[-.056,.052],cloak:[-.015,.134]
    }
    function influence(name,[x,y]){
      const [px,py]=parts[name].pivot
      const kind=name.replace(/[LR]$/,'')
      const [start,end]=weightZones[kind]
      const distance=kind==='head'?y-py:
        kind.endsWith('arm') ? .93*(py-y)+.37*(abs(x)-abs(px)):py-y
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
  return {id:'tamer',name:'Young Tamer',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
