const { fade, mix, strokes, portrait } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, atan2, floor, PI } = Math

// Keep only the component attached to the torso, as in guardian.js.
function connectedSurface({points,faces}) {
  const parents=points.map((_,i)=>i)
  function root(i) {
    while(parents[i]!==i) i=parents[i]=parents[parents[i]]
    return i
  }
  for(const [a,b,c] of faces) {
    const r=root(a)
    parents[root(b)]=r
    parents[root(c)]=r
  }
  const counts=new Map()
  for(let i=0;i<points.length;i++) counts.set(root(i),(counts.get(root(i))||0)+1)
  const [main,size]=[...counts].sort((a,b)=>b[1]-a[1])[0]
  if(size<points.length*.99) throw new Error('Disconnected Snowdle part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}
module.exports = ({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.32,0])
    joint('head',[0,.571,.03],.096)
    joint('tail',[0,.167,-.186],.065)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.183,.502,0],.074)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.124,.114,0],.075)

    function solid(tag,kind,center,radius,sd,group) {
      const part=S.ball(center,radius,{r:[1,2,3,4],kind},{tag,res:.014,...group})
      if(sd) part.sd=sd
      return part
    }
    const down=S.grp(.048)
    const eyes=portrait(.097,.713,.031,.035,[74,46,37])
    function mask(x,y) {
      return min(hypot((x-.087)/.081,(y-.69)/.117),
        hypot(x/.182,(y-.663)/.104))
    }
    solid('body','down',[0,.35,0],.345,(x,y,z)=>{
      const v=(y-.35)/.275, r=.255-.042*v
      const bib=.014*fade(.147,.088,abs(x))*fade(.353,.464,y)
      return .22*(hypot(x/r,(z-bib)/(r*.952),v)-1)
    },down)
    solid('head','down',[0,.699,.044],.232,(X,y,z)=>{
      const x=abs(X), v=y-.699
      const cheek=fade(.095,.174,z)*(.008*fade(1.08,.94,mask(x,y))+eyes.depth(x,y))
      return .19*(hypot(x/(.204-.08*v),v/.178,(z-.044-cheek)/.19)-1)
    },down)
    for(const s of [-1,1])
      solid('body','down',[s*.125,.166,0],[.105,.1,.137],null,down)

    // Each sector shares its two rim heights with its neighbours.
    const heights=[.797,.837,.82,.756,.771,.725,.738,.733,.694]
    function cap(x,y,Z) {
      const z=Z-.042, step=PI/8, a=atan2(abs(x),z)
      const i=min(7,floor(a/step)), b=a-(i+.5)*step
      const t=.5+Math.tan(b)/(2*Math.tan(step/2))
      const h=heights[i]+t*(heights[i+1]-heights[i])
      const r=hypot(x,z)*cos(b)/cos(step/2)
      const edge=.22-.24*(h-.71), v=y-h
      const wall=edge-.48*max(0,v-.019)
      const roof=.953-.25*r-.56*max(0,r-.115)
      return {i,t,r,v,roof,d:max(r-wall, y-roof, -v, r-edge+.009-v)}
    }
    solid('head','cap',[0,.819,.042],.275,(x,y,z)=>cap(x,y,z).d)
    solid('head','spire',[0,.952,.019],.073,(x,y,z)=>{
      const r=max(abs(x),abs(z-.019),.707*(abs(x)+abs(z-.019)))
      return max(r-.041+.88*max(0,y-.957)+.25*max(0,.957-y),.918-y)
    })
    const smile=x=>.655+.013*(x/.061)**2-.004*fade(.021,0,x)
    solid('head','bill',[0,.663,.245],.09,(X,y,z)=>{
      const x=abs(X), v=y-smile(x), u=(z-.225)/.07
      const width=.061-.026*u
      return max(.04*(hypot(x/width,u,v/(v>0 ? .041-.34*x : .026))-1),
        x+.47*abs(v)-width)+.006*fade(.006,0,abs(v))
    })
    // Tilt the setting with the breast. The front is a four sided pyramid.
    const gemV=(y,z)=>y-.46-.39*(z-.226)
    solid('body','gem',[0,.46,.222],.093,(x,y,z)=>{
      const v=gemV(y,z), w=z-.225+.39*(y-.46)
      const r=abs(x)/.046+abs(v)/.067
      return max(.038*(r-1),w+.034*r-.039,-w-.034)
    })

    // Use the same section for the flipper outline and the ivory underside.
    function flipper(x,y,z) {
      const t=(.568-y)/.334
      const bend=.017*fade(.25,.5,t)*fade(.92,.52,t)
      const u=x-(.144+.216*t+.03*sin(PI*t)+bend)
      const w=z-.01+.141*t*t
      return {t,u:u-.15*w,w}
    }
    for(const s of [1,-1]) {
      const side=s>0?'L':'R'
      solid('arm'+side,'wing',[s*.263,.398,-.03],.255,(X,y,z)=>{
        const {t,u,w}=flipper(s*X,y,z)
        return .044*(hypot(u/(.057-.016*t-.008*fade(.26,.53,t)),w/(.102-.035*t),2*t-1)-1)
      })
      const foot=S.grp(.012), leg='leg'+side
      solid(leg,'foot',[s*.131,.057,0],[.054,.057,.058],null,foot)
      solid(leg,'foot',[s*.147,.009,.054],[.078,.038,.09],null,foot)
      for(const toe of [-1,0,1]) {
        const a=.27+toe*.47
        solid(leg,'foot',[s*(.134+.079*sin(a)),.006,.014+.079*cos(a)],.102,(X,y,z)=>{
          const x=s*X-.134, w=z-.014
          const v=(x*sin(a)+w*cos(a)-.078)/.083
          return .028*(hypot((x*cos(a)-w*sin(a))/(.033-.011*v),
            (y-.008+.009*v)/.028,v)-1)
        },foot)
      }
    }
    const tail=S.grp(.013)
    for(const s of [0,1,-1]) {
      solid('tail','tail',[s*.044,.149,-.232],.14,(x,y,z)=>{
        const t=(-z-.223)/.115
        return .048*(hypot((x-s*(.043+.026*t))/(.042-.013*t),(y-.14-.018*t*t-.016*abs(s))/(.047-.025*t),t+.22*abs(s))-1)
      },tail)
    }

    let mesh,field
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.419,-.028,-.38],max:[.419,1.035,.338]}, resolution=.0093
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(field.sdf(x,y,z),-y)
        return d<0?min(-.00015,d):max(.00015,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1200000}))
      const target=options.targetTriangles??14000
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:5400000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Snowdle reduction failed: '+status)
      if(points.length-triangles.length/2!==2) throw new Error('Unexpected tunnel in Snowdle surface')
      const topology={points,faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Snowdle',fur:false,bounds,resolution,topology})
      mesh.points=mesh.points.map(([x,y,z])=>[x,y<.002?0:y,z])
      mesh.sampleSurface=sampleSurface
    }

    function sampleSurface([X,y,z],n) {
      const x=abs(X), {material:{kind},distance}=field.surfaceAt(X,y,z)
      const brush=strokes(B,x+.19*z,y-.32*x,z+.15*y)
      const light=fade(-.86,.88,n[1]+.22*n[2]-.2*n[0]+brush)
      const ramp=(a,b)=>mix(a,b,light)
      const slate=ramp([47,63,91],[108,137,162]), ivory=ramp([216,199,184],[255,249,233])
      const frost=ramp([80,141,192],[169,221,250])
      let c=slate, shade=.755, roughness=.76, emission=[0,0,0]
      const line=(d,w=.003)=>fade(w+.002,w-.002,abs(d))
      if(kind==='down') {
        const edge=z-.46*x-.009+.046*brush
        const belly=fade(-.005,.011,edge)*fade(.6,.55,y)
        const face=fade(1.03,.965,mask(x,y)+.053*brush)*fade(.083,.13,z)
        c=mix(slate,ivory,max(belly,face))
        const bib=y-.366-.66*x-1.76*x*x+.107*brush+.006*cos(159*x+11*y)
        shade*=1-.125*line(bib,.013)*belly*fade(.535,.484,y)
        if(z>.136&&y>.57) {
          const eye=eyes.paint(X,y,n)
          if(eye) return eye
          shade*=1-eyes.shadow(X,y)
          c=mix(c,[246,144,148],.63*fade(1.25,.1,hypot((x-.13)/.047,(y-.663)/.028)))
        }
        shade*=1-.26*fade(.035,0,cap(x,y,z).d)*fade(.65,.72,y)
        if(z>.14) shade*=1-.33*fade(1.32,.96,x/.046+abs(gemV(y,z))/.067)
        shade*=1+.39*brush
      } else if(kind==='wing') {
        const {u,w}=flipper(x,y,z)
        const inner=fade(.004,-.006,u-.16*w+.012+brush*.009)
        c=mix(slate,ivory,inner*fade(.553,.456,y))
        const tip=fade(.342,.251,y+.067*brush)
        c=mix(c,mix(frost,[199,240,252],.49),tip)
        shade*=1+.44*brush
      } else if(kind==='tail') {
        const tip=fade(.233,.274,-z+.021*cos(105*x)+.048*brush)
        c=mix(slate,mix(frost,[207,245,255],.4),tip)
      } else if(kind==='foot') {
        const spread=atan2(x-.134,z-.014)-.27
        c=mix(frost,[77,136,178],.52*fade(.088,.012,abs(abs(spread)-.235))*fade(.065,.13,z))
        shade=.65
        roughness=.49
      } else if(kind==='bill') {
        const v=y-smile(x)
        shade=.69
        c=mix([193,102,32],ramp([206,116,31],[255,192,74]),fade(-.005,.005,v))
        c=mix(c,[75,36,31],line(v,.0036))
        roughness=.39
      } else {
        let seam
        if(kind==='cap') {
          const {i,t,r,v,roof}=cap(x,y,z)
          const mid=.874+.024*(1-i/8)-.021*(i%2?t:1-t)
          const band=min(abs(v-.018),abs(y-mid),abs(r-.115)+max(0,roof-y))
          seam=min(min(t,1-t)*r*PI/8,band)
          c=mix([103,165,205],[205,243,254],.13+.2*light+.22*sin(4*i+1)+.17*t)
          const facet=fade(.48,.55,(i%2?t:1-t)+3.8*(y-mid))
          c=mix(c,[216,248,255],.39*facet+.15*fade(.011,0,abs(v-.035)))
          if(v<.018) c=mix([56,92,127],[163,222,244],fade(.002,.018,v))
          if(y>mid) c=mix(c,[220,250,255],.18+.33*(i%2))
          if(r<.115) c=mix(c,[236,253,255],.19)
        } else if(kind==='gem') {
          const v=gemV(y,z), r=x/.046+abs(v)/.067
          c=v>0?(X<0?[206,248,255]:[127,195,230]):(X<0?[83,153,201]:[163,224,246])
          seam=min(x,abs(v),abs(r-.84)*.04)
          if(r>.9) c=[51,99,137]
        } else {
          seam=min(x,abs(x-abs(z-.019))*.707,abs(y-.957))
          c=ramp([88,149,195],[189,233,249])
        }
        shade=kind==='gem' ? .645 : .637
        const shine=line(seam,.0024)
        c=mix(c,[241,254,255],shine*.87)
        roughness=.19
        emission=[.047*shine,.016+.06*shine,.033+.073*shine]
      }
      const clearance=field.sdf(X+.041*n[0],y+.041*n[1],z+.041*n[2])-distance
      shade*=1-.34*fade(.04,.003,clearance)
      return {color:c.map(a=>min(1,a*shade/255)**2.2),normal:n,roughness,metallic:0,emission}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.5,0],dist:2.35,pitch:.1,yaw:.4}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3, rise=.007*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      for(const side of ['L','R']) pup.pose['leg'+side]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.5*sin(a),4*sin(a),2*cos(a)]}
      pup.pose.tail={rot:[4*cos(2*a),7*sin(2*a),0]}
      pup.pose.armL={rot:[3*sin(a),0,2*cos(a)]}
      pup.pose.armR={rot:[3*sin(a),0,-2*cos(a)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    const names=Object.keys(parts)
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||!model.animations[0]?.frames.length) throw new Error('Incomplete Snowdle rig')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:0}))
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    for(const [i,p] of mesh.points.entries()) if(p[1]<.014) {
      if(!mesh.partTags[i].startsWith('leg')) throw new Error('Only feet should touch the ground')
      skin[i]=weights[i]
    }
    if(model.joints.length!==7||skin.some(row=>row.some(([i,w])=>!names[i]||w<0||!Number.isFinite(w))
      || abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6)) throw new Error('Invalid Snowdle skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'snowdle',name:'Snowdle',seed:67,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
