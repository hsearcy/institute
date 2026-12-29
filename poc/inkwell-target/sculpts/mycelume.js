const { fade, mix, portrait, strokes, finish } = require('./starter-finish')
const { abs, atan2, cos, hypot, max, min, PI, sin, sqrt } = Math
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
  if (size < points.length * 0.99) throw new Error('Disconnected Mycelume part')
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
    joint('body',[0,.46,0])
    joint('head',[0,.721,0],.14)
    joint('tail',[0,.626,-.127],.226)
    for (const s of [1,-1]) joint(s>0?'armL':'armR',[s*.143,.646,0],.094)
    for (const s of [1,-1]) joint(s>0?'legL':'legR',[s*.095,.255,0],.101)

    const res=.016
    const coat=kind=>({r:[1,2,3,4],kind})
    const ball=(tag,p,r,group)=>S.ball(p,r,coat('cream'),{tag,res,...group})
    const tube=(tag,path,r,end,group)=>S.tube(path,r,end,coat('cream'),{tag,res,...group})
    const stem=S.grp(.043), face=S.grp(.038)
    ball('body',[0,.355,0],[.174,.137,.142],stem)
    ball('body',[0,.493,.005],[.158,.162,.129],stem)
    ball('body',[0,.624,0],[.152,.132,.109],stem)
    ball('head',[0,.904,.009],[.193,.186,.179],face)
    ball('head',[0,.838,.029],[.188,.123,.176],face)

    const bark=coat('vine'), moss=coat('moss')
    function bracer(tag,start,end) {
      const axis=V.norm(V.sub(end,start)), u=V.norm(V.cross(axis,[0,0,1])), v=V.cross(axis,u)
      S.tube([start,end],.052,.042,moss,{tag,res})
      const cord=[]
      for (let i=0;i<=32;i++) {
        const t=i/32, a=t*tau*1.85, r=.049-.009*t
        const p=V.lerp(start,end,t)
        cord.push(V.mad(V.mad(p,u,r*cos(a)),v,r*sin(a)))
      }
      S.tube(cord,.011,.009,bark,{tag,res})
    }
    for (const s of [1,-1]) {
      const leg=s>0?'legL':'legR', p=(x,y,z)=>[s*x,y,z]
      const foot=S.grp(.018)
      tube(leg,[p(.087,.289,0),p(.095,.18,.008),p(.1,.071,0)],.067,.047,stem)
      ball(leg,p(.1,.059,.014),[.06,.057,.072],foot)
      for (const i of [-1,0,1])
        tube(leg,[p(.1+.026*i,.052,.034),p(.107+.06*i,.033,.119-.035*abs(i))],
          .036,.029,foot)
      const arm=s>0?'armL':'armR', hand=S.grp(.015)
      const elbow=s>0?p(.239,.523,.033):p(.252,.511,.025)
      const wrist=s>0?p(.305,.546,.153):p(.322,.412,.085)
      tube(arm,[p(.131,.644,0),elbow,wrist],.056,.033,hand)
      bracer(arm,V.lerp(elbow,wrist,.18),V.lerp(elbow,wrist,.83))
      if (s>0) {
        ball(arm,[.351,.556,.185],[.066,.032,.054],hand)
        for (const i of [-1,0,1])
          tube(arm,[[.377,.554,.183+i*.026],[.413,.568,.188+i*.028],
            [.428-.011*abs(i),.59,.189+i*.029]],.017,.012,hand)
        tube(arm,[[.331,.557,.211],[.353,.588,.242]],.021,.014,hand)
      } else {
        ball(arm,p(.329,.383,.1),[.044,.045,.031],hand)
        for (const i of [-1,0,1])
          tube(arm,[p(.333+.023*i,.375,.104),p(.35+.034*i,.32+.014*abs(i),.135-.012*i)],
            .017,.012,hand)
        tube(arm,[p(.302,.39,.104),p(.281,.353,.132)],.018,.012,hand)
      }
    }

    // Each tier has its own rolled edge. The widest brim lifts most over the face.
    const flute=(a,t)=>.5+.5*cos(32*a+2*t)
    function tier(level,R,Y,lift,rise,lip,spots) {
      const Z=-.022-level*.012
      const radius=a=>R*(1-.036*cos(a)**2+.014*sin(5*a+level))
      const notch=(a,t)=>((1-cos((8-level)*a+1.1+level))*.5)**23*fade(.74,.98,t)
      const wave=(a,t)=>(lift*cos(a)+.006*sin(5*a+level))*t*t
      const roof=(a,t)=>Y+wave(a,t)+lip+rise*max(0,1-t*t)**(1.05+.32*level)
      const under=(a,t)=>Y+wave(a,t)-lip*.85+(level ? .026 : .101)*(1-t*t)
        +(level?0:.019*(flute(a,t)-.5)*fade(.4,.55,t)*fade(.95,.87,t))
      const mat={...coat('cap'),Z,radius,notch,under,level}
      S.solid([0,Y,Z],R+.04,(x,y,z)=>{
        const a=atan2(x,z), r=hypot(x,z), t=r/radius(a), cut=notch(a,t)
        const edge=r-radius(a)+.017*cut
        const roll=lip-sqrt(max(0,lip*lip-max(0,edge+lip)**2))
        return max(edge,Y+y-roof(a,t)+roll+.009*cut,under(a,t)-Y-y+roll)
      },(step,f)=>{
        for (let a=0;a<tau;a+=step/R) for (let r=0;r<radius(a);r+=step) {
          const t=r/radius(a)
          for (const h of [roof(a,t),under(a,t)]) f(r*sin(a),h-Y,r*cos(a))
        }
      },mat,{tag:'head',res})
      function height(x,z) {
        const a=atan2(x,z)
        return roof(a,hypot(x,z)/radius(a))
      }
      for (const [a,t,r] of spots) {
        const x=t*radius(a)*sin(a), z=t*radius(a)*cos(a), h=.001
        const n=V.norm([height(x-h,z)-height(x+h,z),2*h,height(x,z-h)-height(x,z+h)])
        const u=V.norm(V.cross(n,[0,0,1]))
        S.ball(V.mad([x,height(x,z),Z+z],n,-.045*r),[r,.57*r,r],coat('mint'),
          {tag:'head',res,ax:[u,n,V.cross(u,n)]})
      }
    }
    tier(0,.409,.91,.083,.155,.036,[
      [-.18,.881,.037],[.32,.884,.022],[.81,.805,.044],[-.69,.87,.027],
      [-1.17,.807,.039],[1.36,.844,.023],[1.77,.831,.035],[-1.75,.81,.02],
      [-2.16,.825,.037],[2.27,.839,.022],[-2.63,.85,.022],[2.82,.79,.043],[-3,.85,.029]
    ])
    tier(1,.291,1.059,.034,.124,.028,[
      [-.45,.804,.036],[.11,.84,.021],[.59,.79,.03],[-1.1,.776,.019],
      [1.19,.76,.034],[-1.64,.79,.031],[1.84,.814,.017],[-2.29,.79,.022],
      [2.43,.79,.031],[-2.96,.768,.034]
    ])
    tier(2,.186,1.176,.017,.094,.021,[
      [-.57,.487,.036],[.42,.618,.018],[1.3,.61,.029],[-1.54,.709,.018],
      [-2.23,.48,.027],[2.54,.52,.021],[3,.79,.017]
    ])

    // Fold each blade about its own curved midrib. Keep the tips thick enough to mesh.
    function leaf(tag,base,a,reach,drop,width,arch=.025) {
      const length=hypot(reach,drop), c=cos(a), s=sin(a)
      const along=V.norm([s*reach,-drop,c*reach]), across=[c,0,-s]
      const ax=[across,along,V.cross(along,across)]
      const center=V.mad(base,along,length/2)
      const fold=(u,t)=>arch*sin(PI*t)-.021*abs(u)/width
      const span=t=>width*(.05+sin(PI*t)**.81*(1.12-.35*t+.136*sin(9*PI*t)))
      const mat={...coat('leaf'),length,width}
      const blade=S.solid(center,length*.8,(u,v,w)=>{
        const t=min(1,max(0,v/length+.5))
        return hypot(max(0,abs(u)-span(t)+.012),max(0,abs(v)-length*.5+.012),
          .78*(w-fold(u,t)))-.015
      },(step,f)=>{
        for (let t=0;t<=1;t+=step/length)
          for (let u=-span(t);u<=span(t);u+=step) f(u,length*(t-.5),fold(u,t))
      },mat,{tag,res,ax})
      mat.local=blade.sourceLocal
    }
    for (let i=0;i<16;i++) {
      const a=tau*i/16, outer=i%2===0, front=cos(a)**2
      leaf('body',[.143*sin(a),.463,.112*cos(a)],a,.128-.045*front,
        outer ? .243+.037*front : .186,.076,outer ? .036 : .017)
    }
    for (const phase of [0,PI]) {
      const path=[]
      for (let i=0;i<=48;i++) {
        const a=tau*i/48, twist=3*a+phase
        path.push([(.172+.009*sin(twist))*sin(a),.443+.019*sin(twist)+.012*sin(2*a),
          (.148+.009*sin(twist))*cos(a)])
      }
      S.tube(path,.016,.016,bark,{tag:'body',res})
    }
    leaf('armR',[-.271,.49,.079],-.98,.091,.082,.038,.012)
    leaf('armL',[.244,.563,.082],1.08,.093,.047,.037,.009)
    for (let i=-2;i<=2;i++) {
      const a=PI-.407*i
      leaf('tail',[.052*i,.695,-.094],a,.194,.355-.035*abs(i)+.019*sin(i*1.6),.081,.027)
      leaf('tail',[.047*i,.722,-.111],a+.19,.186,.216-.024*abs(i)+.014*cos(i*1.8),.071,.045)
    }
    for (let i=0;i<12;i++) {
      const a=tau*i/12, front=cos(a)**2
      leaf('body',[.09*sin(a),.713,.078*cos(a)],a,.183-.094*front,
        .082+.052*front+.017*cos(4*a),.068)
      leaf('body',[.091*sin(a),.727,.08*cos(a)],a+.24,.147-.057*front,.058+.024*front,.06,.034)
    }

    // A pointed six sided bud and two whorls of outward leaning crystal petals.
    const lotus=[.363,.571,.188]
    function petal(a,offset,reach,rise,width,ring) {
      const along=V.norm([reach*sin(a),rise,reach*cos(a)]), across=[cos(a),0,-sin(a)]
      const ax=[across,along,V.cross(across,along)], length=hypot(reach,rise)
      const base=V.add(lotus,[offset*sin(a),0,offset*cos(a)])
      const center=V.mad(base,along,length*.5)
      const span=t=>width*min(.35+1.48*t,1.78*(1-t))
      const mat={...coat('crystal'),ring,length}
      const blade=S.solid(center,length*.69,(u,v,w)=>{
        const t=v/length+.5, z=abs(w)*(ring ? 1.66 : 1)
        return max(abs(u),abs(u)*.5+.866*z)-span(t)
      },(step,f)=>{
        for (let t=0;t<1;t+=step/length)
          for (let i=0;i<12;i++) f(span(t)*sin(i*tau/12),length*(t-.5),span(t)*cos(i*tau/12)/(ring ? 1.66 : 1))
      },mat,{tag:'armL',res,ax})
      mat.local=blade.sourceLocal
    }
    petal(0,0,0,.208,.044,0)
    for (let i=0;i<5;i++) {
      petal(tau*i/5,.012,.054,.166,.036,1)
      petal(tau*(i+.5)/5,.011,.091,.1,.038,2)
    }

    const eyes=portrait(.091,.877,.038,.043,[168,92,16])
    const smile=(x,y)=>min(max(abs(y-.794-6.4*x*x)-.0035,abs(x)-.046),
      hypot(abs(x)-.046,y-.808)-.005)
    function depth(x,y,z) {
      return fade(.11,.153,z)*fade(.74,.78,y)*fade(.954,.928,y)*
        (eyes.depth(x,y)-.003*fade(.007,-.003,smile(x,y)))
    }
    let mesh, field
    function sampleSurface(p,n,ao) {
      const [X,y,z]=p, x=abs(X), {material:m,tag}=field.surfaceAt(...p)
      const brush=strokes(B,X+.02*sin(11*y+3*z),y,z)+.4*strokes(B,2*X,2*y,2*z)
      let c, roughness=.62, emission=[0,0,0]
      switch (m.kind) {
        case 'cap': {
          const a=atan2(X,z-m.Z), t=hypot(X,z-m.Z)/m.radius(a)
          const h=y-m.under(a,t), groove=m.notch(a,t)
          const gill=m.level?0:fade(.942,.897,t)*fade(.029,.009,h)
          const light=(1-flute(a,t)**1.55)*gill
          c=mix([110,41,30],[185,76,49],fade(.011,.068,h))
          c=mix(c,[220,115,74],.55*fade(.98,.44,t)+.14*fade(.1,.01,abs(t-.89)))
          c=mix(c,[91,34,24],.92*groove)
          c=mix(c,mix([40,150,158],[94,226,232],light),gill)
          const glow=.087*gill+.237*light
          emission=[.11*glow,.87*glow,.83*glow]
          roughness=.41
          break
        }
        case 'mint':
          c=mix([40,150,158],[141,226,220],fade(-.17,.85,n[1]))
          emission=[.057,.206,.203]
          roughness=.25
          break
        case 'crystal': {
          const [u,v,w]=m.local(p), t=v/m.length+.5
          const core=(1-.32*m.ring)*(.46+.54*fade(.15,.92,t))
          const shine=fade(.009,0,abs(u))+.34*fade(.02,0,abs(w))
          c=mix([15,100,116],[131,238,230],min(1,core+.145*shine))
          emission=[.125*core,.046+.37*core,.054+.37*core]
          roughness=.23
          break
        }
        case 'vine': {
          const grain=B.n3(53*X,142*y,58*z)
          c=mix([79,45,28],[163,106,54],fade(-.78,.99,n[1]+.55*(grain-.5)))
          break
        }
        case 'leaf': {
          const [u,v]=m.local(p), t=v/m.length+.5, d=abs(u)/m.width
          const rib=fade(.12,.017,d)
          const vein=fade(.43,.048,abs(sin((tag==='tail' ? 23 : 15)*t-3.3*d)))
          const wash=strokes(B,u,t*.18,v)
          const sun=fade(-.49,.93,n[1]+.62*t+wash)
          c=mix([48,72,32],[90,127,60],sun)
          c=mix(c,[142,176,82],.39*fade(.07,.9,d)+.31*sun)
          c=mix(c,[44,66,27],.74*max(rib,.68*vein))
          c=mix(c,[185,201,94],.32*fade(.098,.012,abs(d-.125)))
          if (tag==='tail') {
            const frond=abs(sin(22*t-3.3*d))+.79*(d-.38)**2
            c=mix(c,[145,173,74],.79*fade(.85,.27,frond)*fade(.07,.23,d))
            c=mix(c,[24,60,35],.13+.27*fade(.26,.81,t)+.12*fade(.3,.2,m.length))
          } else c=mix(c,[42,65,26],.24)
          break
        }
        case 'moss':
          c=mix([48,72,32],[124,162,67],fade(-.65,.79,n[1]))
          break
        default: {
          const fiber=B.n3(49*X,9*y,49*z)-.5
          c=mix([191,166,136],[234,215,190],fade(-.76,.39,n[1]+.22*fiber))
          c=mix(c,[240,218,185],.62*fade(.045,.167,z))
          if (tag==='head') {
            const bounce=fade(.893,.979,y)
            c=mix(c,[98,207,201],.71*bounce)
            emission=[.008*bounce,.067*bounce,.064*bounce]
            if (z>.085) {
              const eye=eyes.paint(X,y,n)
              if (eye) {
                const gleam=fade(.72,1,eye.color[2])
                eye.emission=[.013+.31*gleam,.005+.29*gleam,.24*gleam]
                eye.roughness=.27
                return eye
              }
              c=mix(c,[77,40,21],eyes.shadow(x,y))
              const blush=hypot((x-.134)/.052,(y-.819)/.031)
              c=mix(c,[243,120,99],.8*fade(1.19,.21,blush))
              const lash=max(abs(y-.898-26*(x-.124)**2)-.003,abs(x-.131)-.014)
              c=mix(c,[72,32,19],fade(.002,-.001,min(smile(x,y),lash)))
            }
          } else {
            const bounce=fade(.139,.031,V.dist(p,lotus))
            c=mix(c,[103,225,214],.32*bounce)
            emission=[0,.057*bounce,.055*bounce]
          }
        }
      }
      const shade=(.896+.39*brush)*(.4+.6*ao)*(1-.18*fade(.056,0,y))
      return {color:c.map(q=>(min(1,q*shade/255))**2.2),normal:n,roughness,metallic:0,emission}
    }
    if (options) {
      field=S.modelSource().field
      const bounds={min:[-.44,-.02,-.45],max:[.49,1.33,.41]}, resolution=.0105
      const raw=K.model.fromSdf((x,y,z)=>{
        const d=max(.016-y,field.sdf(x,y,z))
        return d<0?min(-.00015,d):max(.00015,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1400000})
      const reduced=K.procedural.geometry.simplifyQEM(connectedSurface(raw),
        {target:options.targetTriangles??14500,minNormal:.18,maxPairs:7600000})
      if (reduced.status!=='ok') throw new Error('Mycelume reduction failed: '+reduced.status)
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Mycelume',fur:false,resolution,bounds,topology})
      finish(mesh,field,sampleSurface,depth)
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.64,0],dist:2.8,pitch:.1,yaw:.45}})
    for (const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*tau/3, rise=.007*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      for (const side of ['L','R']) pup.pose['leg'+side]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.4*sin(a-.4),2.7*cos(a),1.6*sin(a)]}
      pup.pose.tail={rot:[4*cos(a),3*sin(a),0]}
      pup.pose.armL={rot:[2*sin(a),0,2.3*cos(a)]}
      pup.pose.armR={rot:[-3*sin(a),0,-2*cos(a)]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if (!mesh) return world
    const clips=[{name:'Idle',duration:3,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    const idle=model.animations[0]
    if (anchors.includes(-1) || idle?.name!=='Idle' || !idle.frames.length)
      throw new Error('Incomplete Mycelume rig')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for (const frame of idle.frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    // Lock the roots to their legs so breathing cannot lift the toes.
    mesh.points.forEach(([,y],i)=>{
      if (y<.085) skin[i]=weights[i]
    })
    if (model.joints.length!==7 || skin.some(row=>!row.length || row.length>4 ||
      row.some(([i,w])=>i<0 || i>=7 || w<0 || !Number.isFinite(w)) ||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6)) throw new Error('Incomplete Mycelume skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'mycelume',name:'Mycelume',seed:53,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
