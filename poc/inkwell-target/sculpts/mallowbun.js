const { fade, mix, portrait, finish, strokes } = require('./starter-finish')

module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const { PI, sin, cos, abs, hypot, max, min, atan2 } = Math
  const eyes = portrait(.128,.851,.066,.083,[126,44,40])
  const starY = .254

  // The ear's broad axis rolls towards the viewer. The cup faces inwards.
  const earX = v => .377-.332*v-1.12*v*v
  const earZ = v => -.046+.05*v+.34*v*v
  const earMap = s => ({
    fwd: ([u,v,w]) => [s*(earX(v)+.56*u-.828*w),.748+v,earZ(v)+.828*u+.56*w],
    inv: ([X,y,z]) => {
      const v=y-.748, x=s*X-earX(v), d=z-earZ(v)
      return [.56*x+.828*d,v,-.828*x+.56*d]
    }
  })
  const ears = { earL:earMap(1), earR:earMap(-1) }

  function build(seed, exportOptions) {
    const B = makeBuilder(seed)
    const S = K.sculpt(makeSculpt(B))
    const tags = K.deform.tags(S)
    const coat = { r:[1,2,3,4] }
    const ball = (tag,p,r,k=.035) => S.ball(p,r,coat,{tag,k,res:.026})
    const sweep = (tag,pts,r,end,k=.024) => S.tube(pts,r,end,coat,{tag,k,res:.026})
    const parts = {}
    const weightZones = []
    function joint(name,pivot,parent,radius) {
      parts[name] = {pivot,parent,slices:1}
      if (parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.332,0])
    joint('head',[0,.588,.045],'body',.18)
    joint('earL',[.215,.99,.003],'head',.18)
    joint('earR',[-.215,.99,.003],'head',.18)
    joint('tail',[0,starY,-.215],'body',.14)

    ball('body',[0,.284,-.012],[.248,.242,.249])
    ball('body',[0,.441,.018],[.207,.207,.193],.105)
    ball('head',[0,.835,.058],[.285,.255,.286],.032)
    ball('head',[0,.743,.119],[.289,.166,.246],.088)
    for (const s of [-1,1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side, ear='ear'+side
      joint(arm,[s*.145,.505,.106],'body',.155)
      joint(leg,[s*.163,.225,-.02],'body',.188)
      ball('head',[s*.16,.73,.183],[.122,.117,.133],.099)
      ball('head',[s*.038,.75,.33],[.063,.047,.053],.047)

      const shell=S.ball([0,0,0],[.161,.294,.104],coat,{hold:true})
      const cup=S.ball([0,-.027,.125],[.115,.252,.107],coat,{hold:true})
      const paddle=S.join('cut',shell,cup,{r:.016,hold:true})
      S.warp(paddle,{map:ears[ear]},{tag:ear,k:.02,res:.026})

      sweep(arm,[[s*.143,.499,.093],[s*.164,.448,.181],[s*.108,.412,.24]],.088,.087,.023)
      ball(arm,[s*.105,.403,.245],[.089,.086,.084],.023)
      for (const i of [-1,0,1]) {
        const a=abs(i)
        sweep(arm,[[s*(.103+i*.046),.403+.015*i,.275-.008*a],
          [s*(.095+i*.046),.351+.012*i+.01*a,.301-.009*a]],.043,.036,.012)
      }

      ball(leg,[s*.196,.224,-.031],[.139,.175,.203],.034)
      ball(leg,[s*.19,.065,.067],[.119,.079,.169],.022)
      for (const i of [-1,0,1])
        ball(leg,[s*(.196+i*.068),.053,.18-.022*abs(i)-.009*i],[.053,.066,.099],.009)
    }
    ball('head',[0,.786,.38],[.033,.022,.021],.009)
    // Large turned-back curl and overlapping forelock.
    sweep('head',[[-.012,1.061,.079],[-.015,1.118,.063],[.006,1.158,.045],
      [.04,1.188,.038],[.06,1.179,.043],[.068,1.148,.051]],
      t=>.011+.051*(1-t*t)+.006*sin(PI*t),0,.017)
    sweep('head',[[-.007,1.081,.13],[-.066,1.1,.119],[-.102,1.086,.094],[-.115,1.063,.083]],.047,.015,.015)
    sweep('head',[[.02,1.063,.095],[.071,1.088,.078],[.091,1.121,.074]],.042,.015,.01)
    sweep('head',[[.016,1.067,.156],[-.011,1.041,.222],[-.016,1.009,.258],[0,.966,.284]],
      t=>.009+.046*(1-t*t),0,.012)
    sweep('head',[[.022,1.065,.163],[.062,1.035,.208],[.067,1.006,.23]],.036,.013,.012)
    sweep('head',[[0,1.08,.005],[.019,1.054,-.069],[.01,1.002,-.121]],.053,.012,.016)

    // Stretch a single puff radially. Ease the five creases into the centre.
    const puff=S.ball([0,0,0],[.163,.163,.137],coat,{hold:true})
    function starScale(x,y,z) {
      const fold=.5-.5*cos(5*atan2(x,y))
      return 1+(.265-.46*fold**.76)*fade(.137,.086,abs(z))
    }
    S.warp(puff,{map:{
      fwd: ([x,y,z]) => {
        const k=starScale(x,y,z)
        return [k*x,starY+k*y,z-.321]
      },
      inv: ([x,y,z]) => {
        const k=starScale(x,y-starY,z+.321)
        return [x/k,(y-starY)/k,z+.321]
      }
    }},{tag:'tail',k:.016,res:.026})

    function sampleSurface([X,y,z],n,ao) {
      const x=abs(X), tag=mesh.tagAt([X,y,z])
      const warp=B.n3(7*X,6*y,7*z)-.5
      let u=X+.027*warp+.043*sin(6*y+3*z)*X, v=y, w=z+.027*warp
      if (ears[tag]) {
        [u,v,w]=ears[tag].inv([X,y,z])
      } else if(tag==='tail') {
        const a=atan2(X,y-starY), d=hypot(X,y-starY)
        u=d*sin(5*a)*.235
        v=d
      }
      const brush=strokes(B,1.18*u+.012*warp,1.37*v,1.19*w)+.07*warp
      const h=y+.155*brush
      let c=mix([161,113,87],[206,172,139],fade(.025,.53,h))
      const roughness=.79
      if (ears[tag]) {
        const tip=fade(.195,-.015,v+.36*brush-.15*abs(u))
        c=mix([211,179,146],mix([220,139,113],[205,108,91],fade(.015,-.29,v)),tip)
        const bowl=hypot(u/.111,(v+.027)/.237)
        const pink=fade(1.08,.92,bowl+.09*brush)*fade(-.008,.024,w)
        c=mix(c,mix([148,52,56],[221,104,91],fade(.145,-.242,v+.05*brush)),pink)
      } else if (tag==='tail') {
        const fold=.5-.5*cos(5*atan2(X,y-starY))
        const crease=fold**3*fade(.015,.121,v)
        c=mix([201,129,62],[225,171,86],fade(.065,.44,h+.13*n[1]))
        c=mix(c,[171,83,37],crease*.38)
        c=mix(c,[245,205,134],.58*fade(.05,.16,v)*(1-fold))
      } else if (tag==='head') {
        c=mix([193,146,112],[193,162,132],fade(.596,.885,h))
        if (z>.184) {
          const face=fade(.191,.252,z)
          const blush=hypot((x-.204)/.062,(y-.724+.095*brush)/.052)
          c=mix(c,[208,106,84],face*fade(1.24,.7,blush))
          c=mix(c,[255,198,157],fade(.008,.003,hypot(x-.187,y-.746))*.86)
          const a=(x-.128)/.066, b=(y-.851)/.083, r=hypot(a,b)
          const lash=fade(1.135,.967,r-.054*b)*fade(-.87,.44,b)
          c=mix(c,[66,30,25],max(eyes.shadow(x,y),.95*lash))
          if (r<1.03 && z>.231) {
            const iris=hypot((a+.074)/.878,b)
            const pupil=hypot((a+.074)/.679,(b-.052)/.75)
            const dark=fade(1.04,.93,pupil)
            const ring=fade(1.04,.934,iris)
            let ruby=mix([67,21,25],[197,69,59],fade(-.17,-.98,b))
            ruby=mix(ruby,mix([30,14,12],[68,40,29],fade(.25,.76,b)),dark)
            c=mix([212,172,139],ruby,ring)
            c=mix(c,[48,20,19],fade(.87,.995,r+.084*b))
            const dx=Math.sign(X)*a
            const light=max(fade(.31,.216,hypot(dx+.234,(b-.366)*1.2)),
              fade(.166,.085,hypot(dx-.376,(b+.439)*1.18)))
            c=mix(c,[255,255,255],light)
            const glow=.067*ring*(1-dark)+.32*light
            return {color:c.map(q=>(q/255)**2.2),normal:n,roughness:.21,
              metallic:0,emission:c.map(q=>q/255*glow)}
          }
          for (const t of [0,.014]) {
            const lashLine=abs(y-.868-t-1.21*(x-.19))
            c=mix(c,[57,26,21],fade(.007,.002,lashLine)*fade(.211-t*.36,.19-t*.36,x)*fade(.18,.187,x))
          }
          const brow=hypot((x-.136)/.036,(y-.985+.35*(x-.136)+6*(x-.136)**2)/.013)
          c=mix(c,[92,43,30],fade(1.17,.79,brow))
          if (z>.33) {
            const smile=abs(y-.711-11.5*(x-.035)**2)
            const lip=fade(.007,.001,smile)*fade(.08,.068,x)
            const cleft=fade(.005,.001,x)*fade(.719,.727,y)*fade(.79,.76,y)
            c=mix(c,[81,38,28],max(lip,cleft))
            const nose=hypot(x/(.031+.35*(y-.786)),(y-.786)/.02)
            c=mix(c,mix([151,56,50],[236,139,116],fade(.767,.802,y)),fade(1.14,.82,nose))
            c=mix(c,[255,225,201],fade(.007,.001,hypot(X+.01,y-.794)))
          }
        }
      } else if (tag.startsWith('leg')) {
        const spot=hypot((z+.026)/.178,(y-.259+.14*brush)/.088)
        c=mix(c,[218,125,98],fade(1.16,.89,spot)*fade(.247,.269,x))
        c=mix(c,[207,166,125],fade(.145,.09,y))
        const seam=abs(abs(x-.196)-.034)
        c=mix(c,[130,76,52],.34*fade(.012,.001,seam)*fade(.184,.257,z))
      } else if (tag.startsWith('arm')) {
        c=mix([171,119,82],[209,172,133],fade(.306,.474,h))
      } else {
        c=mix(c,[214,181,147],fade(.075,.235,z))
      }
      const light=(.955-.022*n[1]+.54*brush)*(.12+.88*ao)*(1-.26*fade(.075,0,y))
      return {color:c.map(q=>min(1,q*light/255)**2.2),normal:n,roughness,metallic:0,emission:[0,0,0]}
    }

    const bounds={min:[-.57,-.064,-.49],max:[.57,1.27,.46]}
    const resolution=.018
    let mesh
    if (exportOptions) {
      const field=S.modelSource().field
      const topology=K.model.fromSdf((x,y,z)=>{
        const d=field.sdf(x,y,z)
        return d<0 ? min(-.0002,d) : max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:600000})
      mesh=K.model.fromSculpt(S,{name:'Mallowbun',fur:false,resolution,bounds,
        topology,simplifyTopology:true,targetTriangles:exportOptions.targetTriangles??14000})
      finish(mesh,field,sampleSurface,(x,y,z)=>eyes.depth(x,y)*fade(.17,.236,z))
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.61,0],dist:3.5,pitch:.1,yaw:.35}})
    for (const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const phase=t*2*PI/2.8
      pup.pose.head={rot:[1.6*sin(phase),3*sin(phase),1.6*cos(phase)]}
      pup.pose.tail={rot:[4*sin(2*phase),0,6*cos(phase)]}
      for (const s of [-1,1]) {
        const side=s>0?'L':'R'
        const flick=(.5+.5*sin(phase+.31*s))**18
        pup.pose['ear'+side]={rot:[2*cos(phase)+4*flick,0,s*(1.3*sin(phase)+6*flick)]}
        pup.pose['arm'+side]={rot:[2*sin(phase),0,s*cos(phase)]}
      }
    }
    const puppet=K.puppet(W,{parts,pose})
    if (!mesh) return W
    const clips=[{name:'Idle',duration:2.8,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Retain only anatomical anchors in the skeleton and every animation frame.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      return {...joint,parent:joint.parent===null?null:anchors.indexOf(joint.parent)}
    })
    for (const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    model.meshes[0].weights=skin
    if (model.joints.length!==9 || skin.some(row=>row.some(([i,w])=>i<0 || i>=9 || w<0 || !Number.isFinite(w))))
      throw new Error('Incomplete Mallowbun skin')
    return model
  }
  return {id:'mallowbun',name:'Mallowbun',seed:42,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
