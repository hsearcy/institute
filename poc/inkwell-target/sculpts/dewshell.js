const { fade, mix, portrait, finish, strokes } = require('./starter-finish')
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const { sin, cos, abs, hypot, pow } = Math
  const eyes=portrait(.149,1.066,.073,.087,[23,128,155])

  function build(seed, exportOptions) {
    const B = makeBuilder(seed)
    const S = K.sculpt(makeSculpt(B))
    const tags = K.deform.tags(S)
    const coat = { r:[1,2,3,4] }
    const ball = (tag,p,r,k=.05) => S.ball(p,r,coat,{tag,k,res:.029})
    const sweep = (tag,pts,r,end,k=.035) => S.tube(pts,r,end,coat,{tag,k,res:.029})
    const parts = {}
    const weightZones = []
    function joint(name,pivot,parent,radius) {
      parts[name] = {pivot,parent,slices:1}
      if (parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.47,0])
    joint('head',[0,.757,.076],'body',.15)
    joint('tail',[.074,.274,-.244],'body',.12)
    ball('body',[0,.498,.012],[.342,.354,.286])
    ball('body',[0,.51,-.11],[.356,.363,.247],.035)
    ball('body',[0,.51,-.075],[.377,.386,.058],.015)
    const plates=[[0,.51,-.337,.202,.202,.076]]
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4
      plates.push([.255*sin(a),.51+.257*cos(a),-.221,.098,.099,.06])
    }
    for(const [a,b,d,r,h,w] of plates) ball('body',[a,b,d],[r,h,w],.017)
    ball('body',[0,.737,.082],[.184,.17,.173],.059)
    ball('head',[0,1.103,.11],[.322,.259,.299],.042)
    ball('head',[0,1.012,.172],[.327,.149,.238],.095)
    for(const s of [-1,1]) {
      const side=s>0?'L':'R', leg='leg'+side, arm='arm'+side
      joint(leg,[s*.177,.254,.015],'body',.136)
      joint(arm,[s*.29,.633,.04],'body',.13)
      sweep(leg,[[s*.162,.28,.016],[s*.224,.117,.044]],.144,.118,.026)
      ball('head',[s*.213,.976,.242],[.12,.087,.119],.106)
      sweep('head',[[s*.065,1.145,.388],[s*.15,1.168,.361],[s*.225,1.139,.31],
        [s*.256,1.094,.283]],.018,.012,.046)
      ball(leg,[s*.228,.076,.089],[.134,.09,.141],.039)
      for(const i of [-1,0,1])
        sweep(leg,[[s*(.228+i*.071),.074,.145],[s*(.234+i*.093),.039,.272-.043*abs(i)-.015*i]],.061,.043,.012)
      sweep(arm,[[s*.268,.628,.038],[s*.398,.504,.069],[s*.463,.518,.191]],t=>.103-.048*t+.011*sin(Math.PI*t),0,.045)
      ball(arm,[s*.461,.496,.239],[.123,.055,.108],.039)
      for(const i of [-1,0,1])
        sweep(arm,[[s*(.461+i*.068),.49+i*.014,.245],[s*(.459+i*.104),.461+i*.019,.368-.048*abs(i)]],.048,.03,.024)
    }
    // The lip rolls inward. A second ridge folds over its outer edge.
    sweep('tail',[[.065,.274,-.223],[.23,.226,-.368],[.405,.268,-.424],
      [.515,.365,-.438],[.569,.482,-.444],[.562,.589,-.45],
      [.506,.668,-.461],[.435,.696,-.472],[.36,.678,-.476],
      [.314,.618,-.47],[.32,.557,-.459],[.367,.527,-.448],[.406,.55,-.435]],
      t=>.104+.012*sin(t*5)-.091*t**4,0,.022)
    sweep('tail',[[.593,.433,-.468],[.613,.55,-.49],[.578,.65,-.495],
      [.51,.716,-.502],[.426,.74,-.504],[.349,.719,-.49],[.266,.65,-.465]],.051,.009,.041)
    sweep('tail',[[.552,.566,-.509],[.5,.644,-.535],[.425,.672,-.546],
      [.362,.649,-.536],[.319,.593,-.512]],.036,.012,.028)

    const seam=(x,y)=>Math.min(abs(y-.41-.86*x*x),abs(y-.58-.86*x*x),abs(x))
    function sampleSurface([X,y,z],n,ao) {
      const x=abs(X), warp=B.n3(X*6,y*6,z*6)-.5
      const u=X+.024*sin(y*10+z*6)+.029*warp
      const brush=y>.82
        ? .83*strokes(B,.68*y-.34*x+.92*x*x+.025*warp,X,.46*z+.26*y)+warp*.09
        : .86*strokes(B,.7*u+.14*z+.23*x*sin(y*9),y+.4*x,.65*z+.05*sin(y*7))+warp*.09
      const h=y+.13*brush
      let c=mix([9,71,88],[50,146,130],fade(.02,1.26,h))
      let shade=1, roughness=.72
      if(z<-.21 && mesh.tagAt([X,y,z])==='tail') {
        const arc=hypot(X-.421,y-.54)
        const ripple=sin(arc*119+7*y+warp*2)
        const foam=fade(.49,.651,h+.021*ripple+.45*(.56-X))
        c=mix([15,66,127],[17,148,169],fade(.17,.53,h))
        c=mix(c,mix([84,155,186],[177,200,209],fade(-.88,.65,n[1]+brush+.27*ripple)),foam)
        roughness=.39
      } else if(y>.776 && mesh.tagAt([X,y,z])==='head') {
        for(const [a,b,r] of [[.04,1.264,.031],[.103,1.242,.021],[.144,1.226,.012]])
          c=mix(c,[15,92,109],fade(r,r*.72,hypot(x-a,y-b))*fade(.18,.29,z)*.66)
        if(z>.21) {
          const eye=eyes.paint(X,y,n)
          if(eye) return eye
          c=mix(c,[182,145,94],fade(.995,.947,h-.154*x)*fade(.211,.359,z))
          shade*=1-eyes.shadow(x,y)*fade(.93,1.13,y)*.85
          const smile=abs(y-.902-1.69*x*x)
          c=mix(c,[65,30,31],fade(.016-.068*x,.002,smile)*fade(.133,.092,x))
          c=mix(c,[194,92,61],fade(1,.27,hypot((x-.231)/.078,(y-.956-.18*(x-.25))/.029)))
          for(const [a,b,r] of [[.222,.973,.009],[.25,.983,.009],[.047,.99,.009]])
            c=mix(c,a<.1?[29,78,79]:[197,159,105],fade(r,r*.55,hypot(x-a,y-b)))
        }
      } else if(z<-.016 && (y>.32 || z<-.147 || x<.15)) {
        c=[12,38,68]
        for(const [a,b,d,r,l,w] of plates) {
          const dx=(X-a)/r, dy=(y-b)/l, dz=(z-d)/w, radius=hypot(dx,dy)
          const edge=fade(1.15,1.01,hypot(dx,dy,dz))
          if(!edge) continue
          let enamel=mix([13,67,124],[34,146,154],fade(1,.28,radius))
          if(r>.2) {
            const curl=cos(10*radius+Math.atan2(dy,dx)+brush*.55)
            enamel=mix([9,67,134],[57,180,155],fade(-.24,.65,curl)*fade(1,.82,radius))
          }
          c=mix(c,enamel,edge)
        }
        c=mix(c,[184,117,42],fade(.058,.022,abs(z+.075+brush*.027)))
      } else if(x>.354 && y>.36) {
        for(const [a,b,r] of [[.426,.544,.015],[.472,.54,.015],[.451,.518,.011]])
          c=mix(c,[100,161,139],fade(r,r*.65,hypot(x-a,y-b))*fade(.21,.26,z))
      } else if(z>0 && y>.164 && x<.33) {
        const belly=fade(1,.92,hypot(x/.321,(y-.48)/.312))*fade(.035,.127,z)
        let cream=mix([148,82,35],[194,146,79],fade(.117,.279,z))
        cream=mix(cream,[106,53,29],.64*fade(.025,.002,seam(x,y)))
        c=mix(c,cream,belly)
      }
      if(y<.87) shade*=1-.39*fade(.63,.83,y)*fade(.38,.22,x)*fade(.898,.81,y)
      if(z<0 && z>-.32 && y<.88 && y>.14 && x<.41) shade*=1-.32*fade(.054,.006,abs(abs(z+.075)-.053))
      if(y<.15) shade*=1-.4*fade(.103,.008,y)
      const light=(.94+.046*n[1]+brush)*shade*ao*(1-.32*fade(.133,0,y))
      return {color:c.map(a=>pow(a*light/255,2.2)),normal:n,roughness,metallic:0,emission:[0,0,0]}
    }
    // Keep thin edges away from grid corners during simplification.
    const bounds={min:[-.68,-.08,-.65],max:[.73,1.46,.58]}
    const resolution=.023
    let mesh
    if(exportOptions) {
      const {sdf}=S.modelSource().field
      const topology=K.model.fromSdf((x,y,z)=>{
        const d=sdf(x,y,z)
        return d<0 ? Math.min(-.0002,d) : Math.max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:600000})
      mesh=K.model.fromSculpt(S,{name:'Dewshell',fur:false,resolution,bounds,
        topology,simplifyTopology:true,targetTriangles:exportOptions.targetTriangles??13000})
    }
    if(mesh) finish(mesh,S.modelSource().field,sampleSurface, (x,y,z)=>{
      if(y>.81) {
        // Project the snout from the cheek plane without a hard join.
        const muzzle=.067*fade(1,0,hypot(x/.208,(y-.946)/.135))
        return (eyes.depth(x,y)+muzzle)*fade(.2,.315,z)
      }
      return -.012*fade(.032,0,seam(x,y))*fade(.12,.22,z)*fade(.18,.28,y)*fade(.76,.68,y)*fade(.34,.27,abs(x))
    })
    S.bake()
    const W=B.finish({cam:{target:[0,.66,0],dist:4,pitch:.13,yaw:.5}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const phase=t*Math.PI*2/2.4
      pup.pose.head={rot:[3*sin(phase),5*cos(phase),2*sin(phase)]}
      pup.pose.armL={rot:[5*sin(phase),0,4*cos(phase)]}
      pup.pose.armR={rot:[-5*sin(phase),0,-4*cos(phase)]}
      pup.pose.tail={rot:[3*cos(phase),0,6*sin(phase)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:2.4,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Ink Studio adds cell bones even for rigid parts and only applies weightZones in fromCreature.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      return {...joint,parent:joint.parent===null?null:anchors.indexOf(joint.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    model.meshes[0].weights=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(model.joints.length!==7 || model.meshes[0].weights.some(row=>row.some(([i])=>i<0)))
      throw new Error('Incomplete Dewshell skin')
    return model
  }
  return {id:'dewshell',name:'Dewshell',seed:42,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}

