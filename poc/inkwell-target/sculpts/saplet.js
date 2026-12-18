const { fade, mix, strokes } = require('./starter-finish')
const { abs, cos, hypot, max, min, PI, sin, sign } = Math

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
  if (size < points.length * 0.99) throw new Error('Disconnected Saplet part')
  const kept = [], ids = points.map((p, i) => (root(i) === main ? kept.push(p) - 1 : -1))
  return { points: kept, faces: faces.filter(f => ids[f[0]] >= 0).map(f => f.map(i => ids[i])), closed: true }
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
    joint('body', [0,.45,0])
    joint('head', [0,.727,.093], .108)
    joint('tail', [0,.389,-.175], .15)
    for (const s of [1,-1]) joint(s>0?'armL':'armR', [s*.222,.685,0], .109)
    for (const s of [1,-1]) joint(s>0?'legL':'legR', [s*.121,.342,0], .104)

    const solids = []
    const coat = kind => ({r:[1,2,3,4],kind})
    const opts = tag => ({tag, k:.005, g:solids.length+1, res:.019})
    function keep(solid) {
      solids.push(solid)
      return solid
    }
    const ball = (tag,kind,p,r) => keep(S.ball(p,r,coat(kind),opts(tag)))
    const tube = (tag,kind,path,r,end) => keep(S.tube(path,r,end,coat(kind),opts(tag)))

    // Cut the corners and bevel the lip of each shield in its own sloping frame.
    function plate(tag,kind,p,r,tilt=0,slope=0,taper=0,lean=0) {
      const [w,h,d] = r, [x,y,z] = p
      const block = keep(S.box(p,r,coat(kind),opts(tag)))
      block.sd = (X,Y,Z) => {
        const u = X-x, a = abs(u), v = Y-y-tilt*u-slope*(a-.45*w)
        const b = abs(v), c = abs(Z-z+lean*v)+.18*a+.12*b
        const side = a-w-taper*v, top = b-h, front = c-d
        return max(side,top,front,.707*(side+top+.64*min(w,h)),
          .707*(side+front+.44*min(w,d)),.707*(top+front+.45*min(h,d)),
          .577*(side+top+front+1.04*min(w,h,d)))
      }
      return block
    }

    ball('body','chitin',[0,.736,.027],[.198,.102,.137])
    ball('body','chitin',[0,.565,0],[.202,.213,.143])
    ball('body','chitin',[0,.392,0],[.154,.122,.122])
    for (const [y,w,h,z] of [[.339,.092,.052,.084],[.41,.113,.047,.104],
      [.473,.134,.049,.116],[.532,.15,.048,.124]]) {
      plate('body','breast',[0,y,z],[w,h,.063],0,.47,.21,-.1)
    }

    // The two wing covers share a convex dome and meet under the overhanging cap.
    function dome(X,y,z) {
      const a=abs(X)/.252, b=abs(y-.548)/.31, c=abs(z+.123)/.215
      const planes=max(.56*a+.83*c,.82*a+.57*c,.53*b+.85*c,.86*b+.51*c,
        .75*a+.66*b,.51*a+.52*b+.685*c,.37*a+.22*b+.903*c)
      return .215*max(hypot(a,b,c)-1,planes-.957)
    }
    const rim = x => .678+.38*x-.82*max(0,x-.102)
    function cracks(X,y) {
      const x=abs(X), offset=sign(X)*.043, v=y-.535-offset
      const fork=abs(x-.151+.48*max(v,0)-.63*min(v,0)-1.15*max(0,-v-.098))
      const spur=max(abs(v-.42*(x-.151)),.151-x)
      const root=max(abs(v-.58*(x-.151)),x-.151)
      return min(fork,spur,root)
    }
    const shell = ball('body','shell',[0,.548,-.123],[.252,.31,.215])
    shell.sd = (X,y,z) => {
      const x=abs(X), d=dome(X,y,z), h=y-rim(x)
      if (z>=-.123) return d
      const cut=max(.023-1.1*x,.009-.68*cracks(X,y),.019-abs(h))
      return d+max(0,cut)*fade(-.123,-.184,z)*fade(.018,0,h)
    }
    const cap=ball('body','cap',[0,.753,-.123],[.247,.128,.218])
    cap.sd = (X,y,z) => {
      const h=y-rim(abs(X)), d=dome(X,y,z)-.015
      return max(d,-h,.71*(d-h+.014))
    }
    ball('tail','chitin',[0,.292,-.145],[.075,.048,.062])
    for (const [x,y,r] of [[.151,.578,.029],[-.151,.492,.032],[.158,.39,.014]]) {
      const drop=ball('body','amber',[x,y,-.287],[r*1.4,r*1.9,.069])
      drop.sd = (X,Y,z) => {
        const v=Y-y, u=abs(X-x-.18*v), d=dome(X,Y,z)
        const edge=max(u+.59*v,u-.86*v,-v)-r
        return max(z+.2,edge,-d-.038,d-.013+.39*edge+.22*r)
      }
    }

    const mouth = x => .738+.13*x+.024*abs((x/.035)%1-.5)*2
    plate('head','stone',[0,.816,.109],[.154,.119,.152],0,-.19,.04)
    plate('head','jaw',[0,.747,.175],[.138,.058,.115],0,.38,.12,-.28)
    plate('head','mask',[0,.799,.204],[.138,.053,.092],0,.28,.15)
    const helm = ball('head','stone',[0,.898,.134],[.165,.077,.21])
    helm.sd = (X,y,z) => {
      const x=abs(X), v=y-.902, a=abs(z-.125)
      const peak=v-.078+.45*x+.27*a
      const lip=.81-y+.61*min(x,.114)-.28*max(0,x-.114)-.36*max(0,.216-z)
      const outer=x-.162+.18*v, front=a-.176+.50*x+.44*v
      return max(peak,lip,outer,front,.7*(outer+front+.052),.7*(peak+front+.045),
        .7*(lip+front+.017),.7*(peak+outer+.032))
    }

    for (const s of [1,-1]) {
      const arm=s>0?'armL':'armR', leg=s>0?'legL':'legR'
      const p=(x,y,z)=>[s*x,y,z]
      plate('head','stone',p(.132,.806,.136),[.04,.04,.096],s*.34,0,-.25)
      plate('head','socket',p(.089,.899,.228),[.048,.044,.048],s*.53)
      // A curved hexagonal tine with a short, inward facing spur.
      const horn = ball('head','horn',p(.132,1.005,.262),[.066,.128,.07])
      horn.sd = (X,y,z) => {
        const t=y-.899
        const u=abs(s*X-.083-.82*t+.45*max(0,t-.058)+.52*max(0,t-.098)+.28*max(0,t-.155))
        const v=abs(z-.231-.39*t+.74*max(0,t-.113))
        const r=.034+.063*t-.275*max(0,t-.087)-.1*max(0,t-.168)
        return max(.89-y,y-1.12,u-r,.51*u+.87*v-r)
      }
      tube('head','horn',[p(.14,.993,.266),p(.081,1.052,.281)],.025,.006)

      plate('body','breast',p(.093,.619,.109),[.092,.076,.104],s*.36,0,-.05,-.16)
      plate('body','stone',p(.146,.556,.041),[.064,.059,.09],s*.62)
      tube(arm,'chitin',[p(.201,.686,0),p(.33,.529,.001)],.081,.058)
      ball(arm,'chitin',p(.271,.604,.026),[.071,.078,.068])
      plate(arm,'rim',p(.258,.679,0),[.107,.028,.121],-s*.23,0,-.26)
      plate(arm,'stone',p(.253,.718,0),[.094,.078,.116],-s*.43,0,-.27)
      // Allow for CreatureActor turning both arms inward at rest.
      tube(arm,'chitin',[p(.33,.54,.001),p(.398,.355,.158)],.059,.056)
      plate(arm,'stone',p(.388,.49,.074),[.078,.101,.097],s*.48,0,-.1,.68)
      plate(arm,'rim',p(.408,.412,.137),[.088,.027,.102],-s*.22,0,-.23,.48)
      plate(arm,'fist',p(.404,.339,.171),[.084,.079,.084],-s*.18)
      plate(arm,'fist',p(.349,.335,.228),[.033,.05,.045],s*.54)
      for (const i of [-1,0,1]) {
        const x=.414+i*.046, y=.31-.013*i, z=.247-.014*i-.009*abs(i)
        plate(arm,'fist',p(x,y,z),[.027,.053,.041],-s*.28)
        plate(arm,'amber',p(x+.004,y+.011,z+.036),[.016,.021,.018],s*.55,0,.08)
      }

      tube(leg,'chitin',[p(.112,.362,0),p(.179,.207,.031)],.077,.067)
      plate(leg,'stone',p(.144,.309,.022),[.075,.091,.094],s*.53,0,.04,-.26)
      plate(leg,'stone',p(.183,.144,.004),[.08,.078,.086],-s*.13,0,.12,-.32)
      plate(leg,'rim',p(.188,.088,-.001),[.069,.029,.079],-s*.19,0,-.23)
      plate(leg,'stone',p(.184,.214,.09),[.056,.051,.053],-s*.28,-.28)
      plate(leg,'fist',p(.194,.043,.034),[.084,.054,.108],0,0,-.1)
      for (const i of [-1,0,1]) {
        const x=.202+i*.055, z=.119-.018*abs(i)-.012*i
        tube(leg,'claw',[p(x,.033,z),p(x+.014,.027,z+.038),p(x+.029+.011*i,.004,z+.081)],.032,.008)
      }
    }

    let field, mesh
    if (options) {
      field = S.modelSource().field
      const bounds = { min: [-0.58, -0.05, -0.44], max: [0.58, 1.20, 0.42] }
      const resolution = 0.0105
      const raw = connectedSurface(K.model.fromSdf((x, y, z) => {
        const d = max(field.sdf(x, y, z), -y)
        return d < 0 ? min(-0.0002, d) : max(0.0002, d)
      }, { bounds, resolution, method: 'tetrahedra', maxCells: 1250000 }))
      const target = options.targetTriangles ?? 14000
      const { points, triangles, status } = K.procedural.geometry.simplifyQEM(
        { points: raw.points, triangles: raw.faces },
        { target, minNormal: 0.18, maxPairs: 5400000 }
      )
      if (status !== 'ok' || triangles.length !== target) throw new Error('Saplet reduction failed: ' + status)
      const topology = { points: points.map(p => p.slice()), faces: triangles, closed: true }
      mesh = K.model.fromSculpt(S, { name: 'Saplet', fur: false, bounds, resolution, topology })
      for (const [i,[,y,z]] of mesh.points.entries()) {
        if (y<.001) mesh.points[i][1]=0
        if (z<-.123 && y<.377 && mesh.partTags[i]==='body') mesh.partTags[i]='tail'
      }
      mesh.sampleSurface = sampleSurface
    }

    function sampleSurface([X,y,z], n) {
      const x=abs(X), {owner}=field.renderSurface(X,y,z)
      const {kind}=owner.mat, tag=owner.tag
      const d=owner.sd(X,y,z), h=.0025
      const plane=V.norm([owner.sd(X+h,y,z)-owner.sd(X-h,y,z),
        owner.sd(X,y+h,z)-owner.sd(X,y-h,z),owner.sd(X,y,z+h)-owner.sd(X,y,z-h)])
      n=V.norm(V.lerp(n,plane,.76))
      const brush=strokes(B,X+.22*z,y-.34*x,z+.3*y)
      const grain=B.n3(98*X,96*y,101*z)-.5
      const light=fade(-.95,.9,n[1]+.22*n[2]-.18*n[0]+brush)
      const ink=[34,21,22]
      let c=mix([62,45,44],[156,136,120],light)
      let roughness=.68, emission=[0,0,0]
      if (kind==='amber' || kind==='horn') {
        const horn=kind==='horn'
        const hot=horn ? fade(.956,1.11,y) : 1
        const t=.54*light+.46*hot
        c=mix([112,51,19],[255,177,34],t)
        c=mix(c,[255,238,158],fade(.88,1,t))
        const glow=(horn ? .42 : .45)*hot*(.17+.83*light**1.6)
        emission=[glow,glow*(.21+.32*t),glow*.026]
        roughness=.22
      } else {
        if (kind==='chitin') c=mix([41,23,23],[111,59,51],light)
        if (kind==='fist'||kind==='socket') c=mix([48,30,30],[112,79,65],light)
        if (kind==='jaw'||kind==='breast'||kind==='claw') c=mix(c,[211,188,153],kind==='claw' ? .42 : .14)
        if (kind==='cap' && z<-.137) {
          const bevel=abs(x-.101+.38*(y-.72))
          c=mix(c,ink,.72*fade(.008,.001,bevel))
        }
        if (kind==='shell' && z<-.123) {
          const groove=min(x,cracks(X,y),abs(y-rim(x)))
          c=mix(c,ink,fade(.012,.002,groove)*fade(-.123,-.17,z))
        }
        let gap=.05
        for (const other of solids) {
          if (other===owner || abs(other.bc[1]-y)>other.br+.05 || abs(other.bc[0]-X)>other.br+.05) continue
          gap=min(gap,other.sd(X,y,z)-d)
        }
        if (kind==='rim') c=mix(c,[58,39,32],.23)
        if (kind==='breast' && y<.55) c=mix(c,[76,56,44],.48*fade(.006,0,x))
        if (tag==='head' && kind!=='socket' && y<.804 && z>.216) gap=.05
        const edge=fade(.024,.011,gap)
        c=mix(c,[211,180,145],.12*edge)
        c=mix(c,ink,.92*fade(.011,.001,gap))
        if (tag==='head' && z>.205 && x<.146) {
          if (y>.827+.49*x && kind==='stone') {
            c=mix(c,ink,.65*fade(.006,.001,x))
            c=mix(c,[197,172,139],.35*fade(.018,.005,abs(y-.833-.55*x)))
          }
          const lip=abs(y-mouth(x))
          c=mix(c,ink,fade(.009,.003,lip)*fade(.138,.104,x))
          const u=(x-.077)/.041, v=(y-.819-.45*(x-.077))/.018
          const eye=max(hypot(u,v),v+.25)
          c=mix(c,[24,11,12],fade(1.76,1.18,eye))
          if (eye<1) {
            const core=fade(1,.23,eye)
            c=mix([221,73,5],[255,224,95],core)
            const glow=.16+.39*core
            emission=[glow,glow*(.23+.35*core),glow*.04]
            roughness=.17
          }
        }
      }
      const clear=field.sdf(X+.052*n[0],y+.052*n[1],z+.052*n[2])-d
      const shade=emission[0] ? 1 : (.858+.89*brush+.064*grain)*(1-.33*fade(.048,.003,clear))
      return {color:c.map(a=>min(1,a*shade/255)**2.2),normal:n,roughness,metallic:0,emission}
    }

    S.bake()
    const W = B.finish({ cam: { target: [0, 0.55, 0], dist: 3.1, pitch: 0.12, yaw: 0.45 } })
    for (const name in parts) parts[name].ids = tags[name]
    function pose(t, dt, pup) {
      const a = t * 2 * PI / 2.8
      pup.pose.head = { rot: [2.5 * sin(a), 4 * cos(a), 1.5 * sin(a)] }
      pup.pose.tail = { rot: [1.6*sin(a), 2*cos(a), 0] }
      pup.pose.armL = { rot: [4 * sin(a), 0, 2.5 * cos(a)] }
      pup.pose.armR = { rot: [-4 * sin(a), 0, -2.5 * cos(a)] }
    }
    const puppet = K.puppet(W, { parts, pose })
    if (!mesh) return W
    const clips = [{ name: 'Idle', duration: 2.8, pose }]
    const model = K.model.fromPuppet(mesh, puppet, { clips, weightZones })
    const anchors = puppet.order.map(name => model.joints.findIndex(j => j.name === name))
    model.joints = anchors.map(i => {
      const j = model.joints[i]
      return { ...j, parent: j.parent === null ? null : anchors.indexOf(j.parent) }
    })
    for (const frame of model.animations[0].frames) frame.matrices = anchors.map(i => frame.matrices[i])
    const weights = mesh.partTags.map(tag => [[puppet.order.indexOf(tag), 1]])
    const skin = K.procedural.geometry.modelSkin.blend(mesh, weights, weightZones, 8)
    for (const [i, p] of mesh.points.entries()) if (p[1] === 0) skin[i] = weights[i]
    if (model.joints.length !== 7 || skin.some(row => row.some(([i, w]) => i < 0 || i >= 7 || w < 0 || !Number.isFinite(w)))) {
      throw new Error('Incomplete Saplet skin')
    }
    model.meshes[0].weights = skin
    return model
  }
  return { id: 'saplet', name: 'Saplet', seed: 73, build: seed => build(seed), model: (seed, options = {}) => build(seed, options) }
}
