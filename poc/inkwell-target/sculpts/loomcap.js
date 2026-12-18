const { fade, mix, portrait, strokes, finish } = require('./starter-finish')
const { abs, atan2, cos, exp, hypot, max, min, PI, sin, sqrt } = Math
const tau = 2 * PI

function connectedSurface({ points, faces }) {
  const parents = points.map((_, i) => i)
  function root(i) {
    while (parents[i] !== i) i = parents[i] = parents[parents[i]]
    return i
  }
  for (const [a, b, c] of faces) {
    const r = root(a)
    parents[root(b)] = r
    parents[root(c)] = r
  }
  const counts = new Map()
  for (let i = 0; i < points.length; i++) counts.set(root(i), (counts.get(root(i)) || 0) + 1)
  const [main, size] = [...counts].sort((a, b) => b[1] - a[1])[0]
  if (size < points.length * 0.99) throw new Error('Disconnected Loomcap part')
  const kept = [], ids = points.map((p, i) => (root(i) === main ? kept.push(p) - 1 : -1))
  return { points: kept, triangles: faces.filter(f => ids[f[0]] >= 0).map(f => f.map(i => ids[i])) }
}

module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  function build(seed, options) {
    const B = makeBuilder(seed), S = K.sculpt(makeSculpt(B)), tags = K.deform.tags(S)
    const V = K.V
    const parts = {}, weightZones = []
    function joint(name, pivot, radius) {
      const parent = name === 'body' ? undefined : 'body'
      parts[name] = { pivot, parent, slices: 1 }
      if (parent) weightZones.push({ a: parent, b: name, center: pivot, radius })
    }
    joint('body', [0,.27,0])
    joint('head', [0,.449,.01], .084)
    joint('tail', [0,.194,-.148], .066)
    for (const s of [1,-1]) joint(s>0?'armL':'armR', [s*.16,.363,0], .083)
    for (const s of [1,-1]) joint(s>0?'legL':'legR', [s*.106,.132,0], .085)

    const res=.019
    const coat=kind=>({r:[1,2,3,4],kind})
    const ball=(tag,p,r,group)=>S.ball(p,r,coat('cream'),{tag,res,...group})
    const tube=(tag,path,r,end,group)=>S.tube(path,r,end,coat('cream'),{tag,res,...group})
    const stem=S.grp(.055), face=S.grp(.049)
    ball('body',[0,.246,0],[.202,.172,.189],stem)
    ball('body',[0,.348,0],[.169,.151,.153],stem)
    ball('head',[0,.616,.013],[.208,.188,.194],face)
    ball('head',[0,.551,.041],[.199,.113,.185],face)
    for (const s of [1,-1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side
      const p=(x,y,z)=>[s*x,y,z]
      ball('head',p(.121,.553,.117),[.082,.079,.082],face)
      tube(leg,[p(.111,.153,0),p(.107,.063,.012)],.077,.058,stem)
      const foot=S.grp(.014)
      ball(leg,p(.11,.042,.034),[.063,.041,.077],foot)
      for (const i of [-1,0,1])
        ball(leg,p(.11+.033*i,.038,.092-.013*abs(i)),[.026,.032,.042],S.grp(.008))
      const hand=S.grp(.016)
      tube(arm,[p(.142,.364,0),p(.214,.323,.014),p(.255,.264,.042),p(.281,.236,.057)],.058,.033,hand)
      ball(arm,p(.249,.24,.069),[.02,.027,.024],S.grp(.006))
    }

    // Lift the brim above the eyes and keep the rear lip rounded.
    const cut=a=>((1-cos(8*a))*.5)**18
    const radius=a=>.44-.014*cos(a)**2
    const rim=a=>.662+.133*cos(a)+.009*cos(2*a)
    const roof=(a,t)=>1-(.291-(rim(a)-.662)*fade(0,.975,t))
      *(.83*(1-exp(-2.55*t*t))+.35*t*t-(.074-.042*cos(a))*fade(.73,1.07,t))
    const flute=(a,t)=>.5+.5*cos(34*a+1.8*t)
    const underside=(a,t)=>.706+(rim(a)-.75)*t**1.66
      +.021*(flute(a,t)**1.6-.6)*fade(.45,.61,t)*fade(.926,.844,t)
    const capZ=-.043
    S.solid([0,.75,capZ],.51,(x,y,z)=>{
      const a=atan2(x,z), r=hypot(x,z), t=r/radius(a)
      const notch=cut(a)*fade(.72,.96,t)
      const edge=r-radius(a)+.019*notch
      const roll=.041-sqrt(max(0,.041**2-max(0,edge+.041)**2))
      return max(edge, y+.75-roof(a,t)+roll+.009*notch, underside(a,t)-y-.75+roll)
    },(step,f)=>{
      for (let a=0;a<tau;a+=step/.44) for (let r=0;r<radius(a);r+=step) {
        const t=r/radius(a)
        for (const h of [roof(a,t),underside(a,t)]) f(r*sin(a),h-.75,r*cos(a))
      }
    },coat('cap'),{tag:'head',res})

    // Seat each enamel spot along the local slope of the crown.
    const height=(x,z)=> {
      const a=atan2(x,z)
      return roof(a,hypot(x,z)/radius(a))
    }
    for (const [a,t,r] of [
      [-.53,.435,.055],[.41,.39,.027],[-.19,.676,.035],[.257,.73,.022],
      [.72,.693,.049],[-.77,.8,.021],[1.32,.42,.041],[-1.29,.48,.028],
      [1.52,.8,.05],[-1.62,.74,.041],[1.95,.59,.019],[-2.08,.38,.047],
      [2.38,.51,.049],[-2.41,.76,.023],[2.78,.78,.045],[-2.8,.68,.026],
      [-3,.45,.017],[2.93,.29,.022],[2.15,.8,.014]
    ]) {
      const x=t*radius(a)*sin(a), z=t*radius(a)*cos(a), h=.001
      const n=V.norm([height(x-h,z)-height(x+h,z),2*h,height(x,z-h)-height(x,z+h)])
      const u=V.norm(V.cross(n,[0,0,1]))
      S.ball(V.mad([x,height(x,z),z+capZ],n,-.085*r),[r,.5*r,r],coat('mint'),
        {tag:'head',res,ax:[u,n,V.cross(u,n)]})
    }

    // Bend the leaf along its midrib and fold the two serrated edges down.
    function leaf(tag,base,a,reach,drop,width) {
      const length=hypot(reach,drop), c=cos(a), s=sin(a)
      const along=V.norm([s*reach,-drop,c*reach]), across=[c,0,-s]
      const ax=[across,along,V.cross(along,across)]
      const center=V.mad(base,along,length/2)
      const arch=(u,t)=>.026*sin(PI*t)-.016*abs(u)/width
      const span=t=>width*(.046+sin(PI*t)**.86*(1.14-.4*t+.113*sin(9*PI*t)))
      const material=coat('leaf')
      const blade=S.solid(center,length*.77,(u,v,w)=>{
        const t=min(1,max(0,v/length+.5))
        return hypot(max(0,abs(u)-span(t)+.011),max(0,abs(v)-length*.5+.012),
          .74*(w-arch(u,t)))-.014
      },(step,f)=>{
        for (let t=0;t<=1;t+=step/length)
          for (let u=-span(t);u<=span(t);u+=step) f(u,length*(t-.5),arch(u,t))
      },material,{tag,res,ax})
      material.local=blade.sourceLocal
      material.length=length
    }
    for (let i=0;i<10;i++) {
      const a=tau*i/10, front=cos(a)**2
      leaf('body',[.091*sin(a),.456,.091*cos(a)],a,.15-.036*front,
        .031+.088*front**2,.068)
    }
    leaf('tail',[0,.218,-.142],PI,.092,.093,.061)

    const vine=coat('vine'), cuff=[]
    for (let i=0;i<=16;i++) {
      const a=tau*i/16
      cuff.push([.25+.036*cos(a),.277+.03*cos(a),.036+.046*sin(a)])
    }
    S.tube(cuff,.014,.014,vine,{tag:'armL',res})
    S.tube([[.272,.237,.065],[.286,.204,.078],[.3,.18,.091]],
      .013,.012,vine,{tag:'armL',res})
    for (const [x,y,z] of [[.304,.353,.05],[.346,.304,.049]])
      S.tube([[.283,.305,.047],[(x+.283)/2,(y+.305)/2,z],[x,y,z]],
        t=>.007+.01*sin(PI*t),0,vine,{tag:'armL',res})
    const lamp=[.3,.136,.091]
    S.ball(lamp,[.041,.048,.041],coat('aqua'),{tag:'armL',res})
    S.tube([[.3,.122,.091],[.3,.078,.091]],.032,.006,coat('aqua'),{tag:'armL',res})
    for (let i=0;i<5;i++) {
      const a=tau*i/5
      S.tube([[.3,.183,.091],[.3+.025*sin(a),.176,.091+.025*cos(a)],
        [.3+.042*sin(a),.158,.091+.042*cos(a)]],t=>.016-.01*t*t,0,vine,{tag:'armL',res})
    }

    const eyes=portrait(.096,.615,.039,.046,[156,85,12])
    const smile=(x,y)=>min(max(abs(y-.537-7*x*x)-.0037,abs(x)-.045),
      hypot(abs(x)-.045,y-.551)-.005)
    function depth(x,y,z) {
      if (y<.48 || y>.69 || z<.136) return 0
      return fade(.136,.18,z)*(eyes.depth(x,y)-.003*fade(.007,-.003,smile(x,y)))
    }
    let mesh, field
    function sampleSurface(p,n,ao) {
      const [X,y,z]=p, x=abs(X), {material,tag}=field.surfaceAt(...p)
      const brush=strokes(B,X+.02*sin(11*y+3*z),y,z)+.4*strokes(B,2*X,2*y,2*z)
      let c, roughness=.64, emission=[0,0,0]
      switch (material.kind) {
        case 'cap': {
          const a=atan2(X,z-capZ), t=hypot(X,z-capZ)/radius(a)
          const h=y-rim(a), groove=cut(a)*fade(.68,.96,t)
          if (t<.934 && y<underside(a,t)+.023) {
            const light=(1-flute(a,t)**1.5)*fade(.937,.86,t)
            c=mix([42,130,134],[124,221,204],light)
            // Linear RGB for #72f2ea, with less light in the grooves.
            const glow=.08+.27*light
            emission=[.168*glow,.888*glow,.823*glow]
            roughness=.38
          } else {
            c=mix([97,38,31],[150,65,43],fade(-.04,.046,h))
            c=mix(c,[175,91,55],.63*fade(.94,.1,t)+.22*fade(.04,.01,abs(h-.021)))
            c=mix(c,[64,26,20],.86*groove)
            roughness=.42
          }
          break
        }
        case 'mint':
          c=mix([41,138,128],[129,205,182],fade(.09,.87,n[1]))
          emission=[.125,.32,.292] // #a8fff5 at 0.32 in linear RGB
          roughness=.26
          break
        case 'aqua': {
          const core=fade(.052,.009,abs(y-.131))*(.84-.16*cos(5*atan2(X-.3,z-.091)))
          c=mix([31,164,164],[127,249,231],core)
          emission=[.22*core,.29+.26*core,.28+.23*core]
          roughness=.2
          break
        }
        case 'vine':
          c=mix([50,72,30],[117,147,56],fade(-.55,.85,n[1]))
          break
        case 'leaf': {
          const [u,v]=material.local(p), t=v/material.length+.5
          const vein=max(fade(.009,.002,abs(u)),.53*fade(.43,.04,abs(sin(15*t-45*abs(u)))))
          c=mix([41,62,30],[109,139,53],fade(-.25,.95,n[1]+.26*t))
          c=mix(c,[39,62,24],.72*vein)
          break
        }
        default: {
          const fiber=B.n3(49*X,9*y,49*z)-.5
          c=mix([161,118,84],[206,181,145],fade(-.73,.42,n[1]+.22*fiber))
          c=mix(c,[219,195,155],.61*fade(.052,.192,z))
          if (tag==='head') {
            const bounce=fade(.617,.714,y)
            c=mix(c,[99,185,174],.75*bounce)
            emission=[.008*bounce,.038*bounce,.035*bounce]
            if (z>.113) {
              const eye=eyes.paint(X,y,n)
              if (eye) {
                const gleam=fade(.72,1,eye.color[2])
                eye.emission=[.013+.31*gleam,.005+.29*gleam,.24*gleam]
                return eye
              }
              c=mix(c,[77,40,21],eyes.shadow(x,y))
              const blush=hypot((x-.144)/.055,(y-.552)/.035)
              c=mix(c,[233,112,90],.82*fade(1.19,.21,blush))
              c=mix(c,[72,32,19],fade(.002,-.001,smile(x,y)))
            }
          } else {
            const bounce=fade(.199,.053,V.dist(p,lamp))
            c=mix(c,[103,225,214],.36*bounce)
            emission=[0,.054*bounce,.05*bounce]
          }
        }
      }
      const shade=(.916+.52*brush)*(.38+.62*ao)*(1-.22*fade(.056,0,y))
      return {color:c.map(q=>min(1,q*shade/255)**2.2),normal:n,roughness,metallic:0,emission}
    }
    if (options) {
      field=S.modelSource().field
      const bounds={min:[-.47,-.02,-.5],max:[.47,1.03,.41]}, resolution=.012
      const raw=K.model.fromSdf((x,y,z)=>{
        const d=max(.0177-y,field.sdf(x,y,z))
        return d<0?min(-.00015,d):max(.00015,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1400000})
      const reduced=K.procedural.geometry.simplifyQEM(connectedSurface(raw),
        {target:options.targetTriangles??14000,minNormal:.18,maxPairs:7600000})
      if (reduced.status!=='ok') throw new Error('Loomcap reduction failed: '+reduced.status)
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Loomcap',fur:false,resolution,bounds,topology})
      finish(mesh,field,sampleSurface,depth)
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.5,0],dist:2.8,pitch:.1,yaw:.45}})
    for (const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*tau/2.8
      pup.pose.head={rot:[1.7*sin(a),3*cos(a),1.8*sin(a)]}
      pup.pose.tail={rot:[5*cos(a),4*sin(a),0]}
      pup.pose.armL={rot:[6*sin(a),0,3*cos(a)]}
      pup.pose.armR={rot:[-5*sin(a),0,-4*cos(a)]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if (!mesh) return world
    const clips=[{name:'Idle',duration:2.8,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for (const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if (model.joints.length!==7 || skin.some(row=>!row.length || row.length>4 ||
      row.some(([i,w])=>i<0 || i>=7 || w<0 || !Number.isFinite(w)) ||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6)) throw new Error('Incomplete Loomcap skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'loomcap',name:'Loomcap',seed:53,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
