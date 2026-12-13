const { fade, mix, portrait, finish, strokes } = require('./starter-finish')
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const { sin, cos, abs, hypot, pow } = Math
  const eyes=portrait(.137,.867,.071,.085,[23,149,92])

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
    joint('body',[0,.42,0])
    joint('head',[0,.68,0],'body',.22)
    ball('body',[0,.46,0],[.275,.335,.24])
    ball('head',[0,.881,.025],[.356,.293,.297],.048)
    const moss=[], leaves=[]
    // Follow the underlying skull or shoulder, clipping the fleece at a torn hem.
    function drape(tag,center,[rx,ry,rz],height,phase) {
      const hem=(x,z)=>height+.029*sin(23*x+phase+7*z)+.018*cos(51*x-17*z)+.014*sin(48*z+phase)+.009*cos(83*x+23*z)
      function distance(x,y,z) {
        const relief=.009*sin(46*x+18*z+phase)+.006*cos(31*z-27*x)
        const skin=ry*(hypot(x/rx,y/ry,z/rz)-1)-relief
        return Math.max(skin,hem(x,z)-y)
      }
      const sample=(res,f)=>{
        for(let x=-rx;x<rx;x+=res)
          for(let z=-rz;z<rz;z+=res) {
            const y=ry*Math.sqrt(Math.max(0,1-(x/rx)**2-(z/rz)**2))
            if(y>hem(x,z)-res) f(x,y,z)
          }
      }
      S.solid(center,rx+.04,distance,sample,coat,{tag,k:.012,res:.019})
      moss.push((x,y,z)=>distance(x-center[0],y-center[1],z-center[2]))
    }
    drape('head',[0,.881,.025],[.375,.329,.316],.177,1.7)
    for(const s of [-1,1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side, branch='branch'+side
      joint(arm,[s*.255,.56,0],'body',.19)
      joint(leg,[s*.15,.235,0],'body',.17)
      joint(branch,[s*.213,1.04,-.06],'head',.14)
      sweep(leg,[[s*.129,.336,0],[s*.182,.102,0]],.135,.11,.065)
      sweep(leg,[[s*.168,.13,.02],[s*.197,.069,.151],[s*.17,.035,.272],[s*.138,.014,.353]],.109,.013,.032)
      for(const i of [-1,1])
        sweep(leg,[[s*.18,.125,.015],[s*(.18+i*.096),.067,.089],
          [s*(.197+i*.146),.03,.19-.024*i],[s*(.201+i*.172),.015,.238-.036*i]],.086,.012,.022)
      sweep(leg,[[s*.175,.131,0],[s*.255,.039,-.157]],.088,.038)
      sweep(arm,[[s*.244,.563,0],[s*.368,.469,.042],[s*.414,.347,.093]],.116,.071,.05)
      ball(arm,[s*.421,.313,.123],[.115,.094,.067],.025)
      for(const i of [-1,0,1])
        sweep(arm,[[s*(.42+.067*i),.293,.135],[s*(.42+.097*i),.223,.172],
          [s*(.4+.105*i),.149+.035*abs(i),.222-.024*i]],.046,.018,.007)
      drape(arm,[s*.287,.536,.016],[.147,.138,.132],.037,2*s)
      sweep('body',[[s*.091,.624,.183],[s*.154,.44,.183],[s*.083,.238,.151]],.049,.023,.039)
      ball('head',[s*.181,.815,.202],[.107,.093,.074],.092)
      sweep('head',[[s*.058,.956,.285],[s*.132,.972,.271],[s*.207,.949,.239],
        [s*.249,.897,.203]],.017,.012,.065)

      const fork=[s*.396,1.218,-.105], high=[s*.459,1.348+s*.036,-.082]
      sweep(branch,[[s*.184,1.007,-.08],[s*.316,1.105,-.11],fork,high],.082,.024,.017)
      for(const [base,x,y,z,size,tilt] of [[fork,.617,1.251-s*.04,-.065,.91,.32],
        [high,.38,1.47+s*.014,-.04,.81,-.48],[high,.577,1.396+s*.035,-.158,1.1,.47],
        [[s*.302,1.102,-.1],.217,1.336,-.13,.72,-.31]]) {
        const p=[s*x,y,z]
        sweep(branch,[base,[(base[0]+p[0])*.5+.014*s,y*.44+base[1]*.56,z],p],.036,.018,.008)
        for(const i of (x>.55?[-1,0,1]:[-1,1])) {
          const a=i===0?1.24:.41+i*tilt+s*.11+sin(19*y+7*x+i)*.29
          const length=(.186+.032*i*s+.016*cos(37*x))*size, width=(.062+.012*sin(31*y+i))*size
          const dx=s*(i||1)*cos(a), dy=sin(a)
          const ax=[[dx,dy,0],[-dy,dx,0],[0,0,1]]
          const bend=t=>length*.23*t*(t-.36)*s*i
          const arch=t=>.021*sin(t*Math.PI)+(i===0?.095:.041*i)*t
          // Fold the blade about its midrib, then draw both edges to a point.
          const span=t=>width*(.18*(1-t)+1.12*sin(Math.PI*t)*(1-.52*t))
          const depth=(t,v)=>arch(t)-.34*abs(v)+.42*v*sin(19*x+i*2)
          function distance(u,v,w) {
            const t=Math.max(0,Math.min(1,u/length))
            v-=bend(t)
            return Math.max(-u-.008,u-length,hypot(.24*v,w-depth(t,v))-.24*span(t))
          }
          function sample(res,f) {
            for(let j=0;j<=12;j++) {
              const t=j/12
              for(let k=0;k<12;k++) {
                const angle=k*Math.PI/6, v=span(t)*cos(angle)
                f(length*t,bend(t)+v,depth(t,v)+.24*span(t)*sin(angle))
              }
            }
          }
          if(!exportOptions) S.solid(p,length+.04,distance,sample,coat,{ax,tag:branch,k:.009,res:.016})
          leaves.push({p,dx,dy,length,bend,distance,span,depth,branch})
        }
      }
    }

    function sampleSurface([X,y,z],n,ao) {
      const x=abs(X), warp=B.n3(X*6,y*5,z*6)-.5
      const flow=fade(.24,.04,abs(y-.425))*fade(.26,.12,x)*fade(.12,.21,z)
      const u=X+.028*sin(y*12+z*9)+warp*.041-.065*flow*sin((X+.04)*15)
        +.065*sin(9*y+X*7)*fade(.68,1.13,y)
      const grain=strokes(B,u,y,z+.025*cos(y*11))
      const bark=B.n3(u*15,y*3,z*13)
      const groove=fade(.91,1,cos(91*u+13*z+warp*3))
      const brush=grain+warp*.09-.17*groove*flow
      let c=mix([80,39,28],[163,96,53],fade(.16,.87,bark+brush*.5))
      let shade=1
      const knot=hypot((X+.04)/.082,(y-.425)/.117)+.036*warp
      if(z>.13 && knot<1.45) {
        const rings=cos(13*knot+Math.atan2(y-.425,X+.04))
        const heart=mix([63,25,19],[154,86,39],fade(-.88,.86,rings+brush*1.6))
        c=mix(c,mix([61,26,18],heart,fade(1.05,.87,knot)),fade(1.44,1.11,knot)*fade(.13,.21,z))
      }
      if(y>.68 && z>.15) {
        const eye=eyes.paint(X,y,n)
        if(eye) return eye
        const face=fade(.16,.244,z)
        c=mix(c,[59,27,27],face*.47*fade(.72,.84,y)*fade(.989,.94,y))
        shade*=1-eyes.shadow(x,y)*face*.64
        const smile=fade(.018-.09*x,.003,abs(y-.735-2.48*x*x))*fade(.118,.073,x)*face
        c=mix(c,[27,10,15],smile)
        c=mix(c,[181,87,42],.83*fade(1,.37,hypot((x-.204)/.056,(y-.779)/.026))*face)
      }
      let emission=[0,0,0]
      if(y<.31 && x>.27 && z>.11){
        const cut=fade(.237,.167,y-.32*abs(x-.4))
        c=mix(c,[183,107,51],.77*cut)
        shade*=1-.26*fade(.014,0,abs(y-.231-.27*abs(x-.41)))
      }
      if(y>.45) {
        const edge=Math.min(...moss.map(d=>d(X,y,z)))+.033*brush
        const fleck=B.n3(X*55,y*27,z*55)
        const mossColor=mix([25,71,37],[141,162,47],fade(-.31,1.24,n[1]+warp+brush*2+fleck-.46))
        c=mix(c,mossColor,fade(.023,.001,edge))
        shade*=1-.27*fade(.018,.003,abs(edge-.011))
      }
      if(y>1.12) {
        let nearest=.009
        for(const {p,dx,dy,length,bend,distance} of leaves) {
          const a=X-p[0], b=y-p[1], w=z-p[2]
          if(abs(a)>.29 || abs(b)>.29) continue
          const u=a*dx+b*dy,v=b*dx-a*dy,d=distance(u,v,w)
          if(d>=nearest) continue
          nearest=d
          const t=u/length, mid=abs(v-bend(t))
          const rib=fade(.86,1,cos(29*(t-mid*3.7)))
          const vein=fade(.01,.002,mid)+.34*rib*fade(.006,.017,mid)
          c=mix([15,84,53],[143,181,39],fade(.04,1,t+.23*n[1]+brush))
          c=mix(c,[179,194,66],vein*.68)
          const dew=fade(.74,.87,t)
          c=mix(c,[229,211,98],dew)
          emission=[.19*dew,.14*dew,.027*dew]
        }
      }
      shade*=1-.46*fade(.091,0,y)-.41*fade(.137,0,abs(y-.633))*fade(.34,.21,x)
      const light=(.94+.043*n[1]+brush)*shade*ao
      return {color:c.map(a=>pow(Math.min(1,Math.max(0,a*light/255)),2.2)),normal:n,
        roughness:.84,metallic:0,emission}
    }
    // Keep thin edges away from grid corners during simplification.
    const bounds={min:[-.83,-.1,-.45],max:[.83,1.68,.48]}
    const resolution=.019
    let mesh
    if(exportOptions) {
      const {sdf}=S.modelSource().field
      const raw=K.model.fromSdf((x,y,z)=>{
        const d=sdf(x,y,z)
        return d<0 ? Math.min(-.0002,d) : Math.max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:600000})
      // Discard isolated grid samples at the ends of twigs.
      const neighbors=raw.points.map(()=>[])
      for(const [a,b,c] of raw.faces) {
        neighbors[a].push(b,c)
        neighbors[b].push(a,c)
        neighbors[c].push(a,b)
      }
      const stack=[raw.points.findIndex(([x,y,z])=>abs(x)<.21 && y<.55 && z>.16)]
      const indices=raw.points.map(()=>-1), points=[]
      while(stack.length) {
        const i=stack.pop()
        if(indices[i]>=0) continue
        indices[i]=points.push(raw.points[i])-1
        stack.push(...neighbors[i])
      }
      if(points.length<.99*raw.points.length) throw new Error('Detached Twigkin part')
      const faces=raw.faces.filter(f=>indices[f[0]]>=0).map(f=>f.map(i=>indices[i]))
      const topology={points,faces,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Twigkin',fur:false,resolution,bounds,
        topology,simplifyTopology:true,targetTriangles:(exportOptions.targetTriangles??13000)-48*leaves.length})
    }
    if(mesh) finish(mesh,S.modelSource().field,sampleSurface, (x,y,z)=>{
      if(y>.68) return (eyes.depth(x,y)+.012*fade(.064,0,hypot(abs(x)-.115,y-.774)))*fade(.16,.23,z)
      const r=hypot((x+.04)/.082,(y-.425)/.117)
      const curl=cos(13*r+Math.atan2(y-.425,x+.04))
      return fade(.13,.21,z)*fade(1.42,1,r)*(.009*curl*fade(0,.3,r)-.012*fade(.28,0,abs(r-1.1)))
    })
    if(mesh){
      // Closed folded blades retain a sharp tip even below the voxel size.
      mesh.faces=mesh.faces.slice()
      const {points,faces,faceMaterials,partTags}=mesh
      const barkFaces=faces.length, barkSample=mesh.sampleSurface
      for(const {p,dx,dy,length,span,depth,bend,branch} of leaves){
        function vertex(t,v,h){
          const u=t*length, w=depth(t,v)+h
          v+=bend(t)
          partTags.push(branch)
          return points.push([p[0]+dx*u-dy*v,p[1]+dy*u+dx*v,p[2]+w])-1
        }
        function tri(a,b,c){ faces.push([a,b,c]); faceMaterials.push(0) }
        let prev=[vertex(0,0,0)]
        for(const t of [.18,.4,.62,.81,1]){
          const r=span(t)
          const ring=t===1?[vertex(1,0,0)]:Array.from({length:6},(_,j)=>{
            const a=j*Math.PI/3
            return vertex(t,r*sin(a),-.24*r*cos(a))
          })
          for(let j=0;j<6;j++){
            const k=(j+1)%6
            if(prev.length>1) tri(prev[j],prev[k],ring[k]??ring[0])
            if(ring.length>1) tri(prev[j]??prev[0],ring[k],ring[j])
          }
          prev=ring
        }
      }
      mesh.sampleSurface=(p,n,f)=>f<barkFaces?barkSample(p,n,f):sampleSurface(p,n,1)
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.77,0],dist:4,pitch:.13,yaw:.5}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const phase=t*Math.PI*2/2.4
      pup.pose.head={rot:[2*sin(phase),4*cos(phase),1.5*sin(phase)]}
      for(const s of [-1,1]) {
        const side=s>0?'L':'R'
        pup.pose['branch'+side]={rot:[3*cos(phase),0,s*4*sin(phase)]}
        pup.pose['arm'+side]={rot:[s*5*sin(phase),0,s*3*cos(phase)]}
      }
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
    if(model.joints.length!==8 || model.meshes[0].weights.some(row=>row.some(([i])=>i<0)))
      throw new Error('Incomplete Twigkin skin')
    return model
  }
  return {id:'twigkin',name:'Twigkin',seed:31,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}

