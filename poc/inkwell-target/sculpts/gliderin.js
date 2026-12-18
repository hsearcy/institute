const { fade, mix, strokes } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, pow, PI, sign } = Math

function connectedSurface({ points, faces }) {
  const parent = points.map((_, i) => i)
  function root(i) {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]]
    return i
  }
  for (const [a, b, c] of faces) {
    const r = root(a)
    parent[root(b)] = r
    parent[root(c)] = r
  }
  const counts = new Map()
  for (let i = 0; i < points.length; i++) counts.set(root(i), (counts.get(root(i)) || 0) + 1)
  const [main, size] = [...counts].sort((a, b) => b[1] - a[1])[0]
  if (size < 0.98 * points.length) throw new Error('Detached Gliderin part')
  const kept = []
  const ids = points.map((p, i) => (root(i) === main ? kept.push(p) - 1 : -1))
  return { points: kept, faces: faces.filter(f => ids[f[0]] >= 0).map(f => f.map(i => ids[i])), closed: true }
}

function eye(X, y, z) {
  const u = (0.91 * (abs(X) - 0.095) - 0.415 * (z - 0.216)) / 0.052
  const v = (y - 0.763) / 0.058
  const r = hypot(u, v)
  if (r > 1.1) return
  const iris = hypot((u + 0.05) / 0.82, (v - 0.01) / 0.94)
  const pupil = hypot((u + 0.06) / 0.56, (v - 0.04) / 0.64)
  let c = mix([145, 86, 14], [248, 198, 52], fade(0.42, -0.82, v))
  c = mix(c, [58, 34, 14], fade(0.84, 1.0, iris))
  c = mix(c, [255, 248, 228], fade(0.98, 1.07, iris))
  c = mix(c, [36, 26, 28], fade(0.95, 1.04, r + 0.09 * v))
  c = mix(c, mix([22, 14, 18], [62, 38, 20], fade(0.05, 0.72, v)), fade(1.04, 0.88, pupil))
  const dx = sign(X) * u
  const flash = max(
    fade(0.29, 0.19, hypot(dx + 0.26, v - 0.34)),
    fade(0.16, 0.08, hypot(dx - 0.30, v + 0.32))
  )
  c = mix(c, [255, 255, 255], flash)
  const sheen = 0.08 * fade(1.0, 0.72, iris) * fade(0.92, 1.08, pupil) * fade(0.25, -0.65, v)
  return {
    color: c.map(a => (a / 255) ** 2.2),
    metallic: 0,
    roughness: 0.2,
    emission: [0.28 * flash + sheen, 0.28 * flash + 0.76 * sheen, 0.28 * flash + 0.18 * sheen]
  }
}

module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  function build(seed, options) {
    const B = makeBuilder(seed)
    const S = K.sculpt(makeSculpt(B))
    const tags = K.deform.tags(S)
    const coat = { r: [1, 2, 3, 4] }
    const res = 0.022
    const ball = (tag, p, r, k = 0.036) => S.ball(p, r, coat, { tag, k, res })
    const sweep = (tag, p, r, end, k = 0.022) => S.tube(p, r, end, coat, { tag, k, res })
    const lock = (tag, p, r, k = 0.01) => sweep(tag, p, t => 0.008 + (r - 0.008) * (1 - t * t), 0, k)

    const parts = {}
    const weightZones = []
    function joint(name, pivot, parent, radius) {
      parts[name] = { pivot, parent, slices: 1 }
      if (parent) weightZones.push({ a: parent, b: name, center: pivot, radius })
    }

    joint('body', [0,.35,0])
    joint('head', [0,.59,.03], 'body', .116)
    joint('tail', [0,.226,-.104], 'body', .106)
    for (const s of [1,-1]) joint(s>0?'earL':'earR', [s*.156,.835,.016], 'head', .08)
    for (const s of [1,-1]) joint(s>0?'armL':'armR', [s*.112,.539,.012], 'body', .102)
    for (const s of [1,-1]) joint(s>0?'legL':'legR', [s*.111,.227,0], 'body', .091)

    ball('body',[0,.292,0],[.157,.155,.145])
    ball('body',[0,.435,.008],[.127,.194,.116],.058)
    lock('chest',[[0,.54,.112],[0,.475,.153],[0,.402,.143]],.065)
    ball('head',[0,.765,.036],[.194,.177,.178],.024)
    ball('head',[0,.677,.137],[.152,.086,.099],.046)
    ball('head',[0,.665,.197],[.086,.061,.063],.031)
    ball('nose',[0,.694,.266],[.029,.017,.017],.005)
    lock('head',[[.024,.927,.071],[-.006,.953,.077],[-.023,.988,.073]],.023)
    lock('head',[[.019,.927,.077],[-.016,.938,.104],[-.057,.957,.108]],.022)
    lock('head',[[.019,.924,.108],[-.025,.916,.139]],.021)

    // Each arc ends at a rib on the trailing edge.
    function hem(x) {
      const inner=x<.246, u=inner?(x-.16)/.086:(x-.246)/.091
      return (inner?.156:.312)+(inner?.156:.106)*u+(inner?.024:.015)*sin(PI*u)
    }
    const hollow={}
    for (const s of [1,-1]) {
      const side=s>0?'L':'R', ear='ear'+side, arm='arm'+side, leg='leg'+side
      lock('chest',[[s*.043,.54,.105],[s*.068,.494,.146],[s*.072,.451,.143]],.039,.007)
      lock('chest',[[s*.053,.548,.096],[s*.085,.526,.12],[s*.102,.497,.115]],.032,.007)

      ball('head',[s*.096,.765,.176],[.074,.086,.047],.029)
      ball('head',[s*.034,.676,.23],[.052,.038,.04],.012)
      ball('head',[s*.136,.688,.119],[.076,.064,.085],.044)
      lock('head',[[s*.148,.7,.117],[s*.192,.711,.092],[s*.222,.73,.061]],.04)
      lock('head',[[s*.151,.684,.117],[s*.197,.693,.091],[s*.231,.698,.052]],.046)
      lock('head',[[s*.134,.657,.095],[s*.209,.654,.053]],.038)

      const shell=S.tube([[s*.152,.836,.017],[s*.188,.898,.009],[s*.23,.965,0],[s*.258,1.041,-.016]],
        t=>.009+.076*sin(PI*(.3+.7*t)),0,coat,{hold:true})
      hollow[ear]=S.tube([[s*.187,.845,.089],[s*.21,.909,.064],[s*.234,.961,.042],[s*.252,1.012,.021]],
        t=>.013+.047*sin(PI*(.39+.61*t)),0,coat,{hold:true})
      S.join('cut',shell,[hollow[ear]],{tag:ear,k:.015,r:.008,res:.017})
      lock(ear,[[s*.225,.863,-.026],[s*.254,.885,-.023],[s*.273,.918,-.023]],.026)
      lock(ear,[[s*.233,.948,-.023],[s*.26,.98,-.026],[s*.269,1.018,-.026]],.022)
      lock('head',[[s*.156,.795,.082],[s*.194,.839,.097]],.025)

      sweep(arm,[[s*.104,.543,.012],[s*.215,.469,.02],[s*.329,.407,.035]],.052,.029,.02)
      lock(arm,[[s*.117,.559,.01],[s*.17,.561,0]],.029)
      lock(arm,[[s*.195,.486,.018],[s*.265,.475,.017]],.023)
      ball(arm,[s*.35,.399,.037],[.04,.025,.035],.009)
      for(const i of [-1,0,1]) {
        sweep(arm,[[s*.359,.397+i*.007,.036+i*.019],[s*(.396-.009*abs(i)),.384+i*.01,.038+i*.027],
          [s*(.403-.01*abs(i)),.364+i*.011,.04+i*.029]],.015,.01,.004)
      }
      sweep(arm,[[s*.34,.402,.057],[s*.35,.374,.083]],.016,.01,.005)

      const web=S.ball([s*.214,.345,.014],.25,coat,{tag:'wing'+side,k:.012,res:.016})
      web.sd=(X,y,z)=>{
        const x=s*X, u=(x-.109)/.228
        const edge=max(.109-x,.154-y,x-.337, y-.532+.56*(x-.109), (hem(x)-y)*.59)
        const mid=.01+.023*u-.03*sin(PI*u)*fade(.47,.28,y)
        const depth=abs(z-mid)-.014-.004*cos(PI*u)
        return hypot(max(0,edge+.009),max(0,depth+.009))+min(0,max(edge,depth)+.009)-.009
      }

      ball(leg,[s*.126,.178,.001],[.068,.099,.085],.026)
      sweep(leg,[[s*.138,.159,.007],[s*.125,.099,-.01],[s*.117,.052,.005]],.058,.039,.012)
      ball(leg,[s*.137,.026,.043],[.056,.034,.075],.012)
      for(const i of [-1,0,1])
        sweep(leg,[[s*(.149+i*.029),.023,.068],[s*(.158+i*.038),.016,.121-.012*abs(i)-.013*i]],.024,.022,.004)
    }

    // Sweep the brush through a low bend, then flare it behind the wrist.
    sweep('tail',[[0,.225,-.103],[.073,.19,-.185],[.147,.164,-.253],
      [.216,.16,-.305],[.28,.181,-.345],[.326,.23,-.366],[.349,.296,-.374],
      [.351,.368,-.371],[.34,.435,-.377],[.335,.492,-.4],[.345,.541,-.441],
      [.368,.571,-.498],[.389,.577,-.559],[.407,.546,-.63]],
      t=>.046+.044*fade(0,.62,t)-.082*fade(.74,1,t),0,.022)
    lock('tail',[[.337,.506,-.427],[.344,.577,-.464],[.359,.643,-.511]],.066)
    lock('tail',[[.358,.547,-.473],[.382,.603,-.535],[.397,.596,-.604]],.054)
    lock('tail',[[.364,.532,-.471],[.391,.537,-.541],[.409,.515,-.58]],.048)
    lock('tail',[[.262,.183,-.338],[.321,.185,-.394],[.367,.23,-.425]],.046)
    lock('tail',[[.337,.411,-.376],[.308,.49,-.333],[.315,.554,-.35]],.045)

    const cream=[249,228,193], peach=[232,159,126], charcoal=[53,54,65]
    const gold=[255,199,53]
    // Bolt widths taper to a point at both ends.
    function bolt(x,y,path) {
      let d=1
      for(let i=1;i<path.length;i++) {
        const [a,b,r]=path[i-1], [c,e,w]=path[i], dx=c-a, dy=e-b
        const t=min(1,max(0,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)))
        d=min(d,hypot(x-a-t*dx,y-b-t*dy)-r-t*(w-r))
      }
      return fade(.0025,-.0015,d)
    }

    function sampleSurface([X,y,z],n) {
      const x=abs(X)
      const {tag,distance}=field.surfaceAt(X,y,z)
      const wash=B.n3(8*X,8*y,8*z)-.5
      const flow=x+.019*sin(14*y+7*z)+.024*wash
      let brush=strokes(B,flow*1.8,1.3*y,1.6*z-.4*y)
      const h=y+.056*brush
      let c=mix([83,104,127],[136,167,190],fade(.12,.88,h+.09*wash))
      let roughness=.77, glow=0

      if(tag==='tail') {
        // Measure the lower bend as a quarter circle so the bands turn with the tail.
        const along=.78*X-.626*(z+.103), cross=.626*X+.78*(z+.103)
        const bend=Math.atan2(max(0,along-.27),max(0,.325-y))
        const t=min(along,.27)+.165*bend+max(0,y-.325)+.45*fade(.4,.53,y)*(along-.46)
        brush=strokes(B,cross*2,t,along-y*.3)
        const u=t+.016*sin(141*cross+4*t)+.006*sin(96*(along-y))+.03*brush
        const band=fade(-.19,.19,cos((min(u,.65)-.201)*PI/.111))
        c=mix(cream,mix([52,101,99],[84,148,139],fade(-.75,.85,n[1]+wash)),band)
        c=mix([98,122,145],c,fade(.092,.165,u))
        const tip=fade(.711,.732,u)
        c=mix(c,mix([231,150,32],[255,211,74],fade(.7,.96,t+.09*n[1])),tip)
        glow=.12*tip
      } else if(tag.startsWith('wing')) {
        const edge=y-hem(x)
        const rib=min(abs(y-.736+1.72*x),abs(y-.605+.788*x),abs(y-.901+2.96*x))
        c=mix([159,190,87],[92,130,65],fade(.32,.458,h+.3*(x-.21)))
        c=mix(c,[77,105,55],max(.63*fade(.014,.002,edge),.46*fade(.009,.001,rib)))
        const mark=max(bolt(x,y,[[.149,.459,0],[.194,.377,.009],[.208,.4,.008],[.252,.347,0]]),
          bolt(x,y,[[.165,.369,0],[.177,.321,.005],[.184,.335,.004],[.194,.3,0]]))
        c=mix(c,[255,223,77],mark)
        glow=.25*mark
      } else if(tag.startsWith('ear')) {
        const bowl=fade(.009,.001,hollow[tag].sd(X,y,z))*fade(-.019,-.006,z)
        c=mix(c,mix([189,106,85],peach,fade(.82,.951,y)),bowl)
        const tip=fade(.953,.98,h+.27*(x-.222)+.013*sin(222*(x-.53*y)))
        const spark=bolt(x,y,[[.207,.886,0],[.233,.929,.004],[.216,.929,.004],[.253,.985,.001]])*fade(0,.02,z)
        c=mix(c,gold,tip)
        c=mix(c,[255,239,149],spark)
        glow=.30*max(spark,tip)
      } else if(tag==='nose') {
        c=mix([148,66,61],[229,134,110],fade(.676,.707,y))
        c=mix(c,cream,fade(.009,.003,hypot(X+.009,2*(y-.701))))
        roughness=.33
      } else if(tag==='chest') {
        c=mix([218,182,141],cream,fade(.4,.49,h))
      } else if(tag.startsWith('arm') || tag.startsWith('leg')) {
        const arm=tag.startsWith('arm')
        const paw=arm?fade(.308,.334,x+.038*brush):fade(.073,.049,h)
        if(arm) c=mix(c,cream,fade(.518,.502,h+.59*(x-.11)))
        c=mix(c,peach,paw)
        const fold=arm?abs(abs(z-.038)-.014):abs(abs(x-.153)-.019)
        c=mix(c,[146,77,59],.59*fade(.007,.001,fold)*(arm?fade(.352,.389,x):fade(.079,.118,z)))
      } else {
        if(tag==='body') {
          const belly=hypot(x/(.115-.027*fade(.304,.478,y)),(h-.341)/.218)
          c=mix(c,cream,fade(1.04,.94,belly+.14*brush)*fade(.015,.072,z))
        } else if(z>.008) {
          brush=strokes(B,1.9*y-.51*x+.025*wash,X,z)
          const mask=hypot((x-.093+.11*(y-.758))/.073,(y-.751)/.104)
          const line=.704+.045*fade(.03,.19,x)+.055*brush
          const cheeks=fade(line+.009,line-.009,y)*fade(.012,.069,z)
          c=mix(c,cream,max(cheeks,fade(1.04,.94,mask)*fade(.1,.165,z)))
          if(z>.128) {
            const e=eye(X,y,z)
            if(e) return {...e,normal:n}
            const brow=hypot((x-.101)/.041,(y-.856+7*(x-.098)**2)/.008)
            c=mix(c,charcoal,fade(1.18,.73,brow))
            const lip=abs(y-.646-11*(x-.03)**2)
            const smile=max(fade(.007,.002,lip)*fade(.08,.067,x),
              fade(.004,.001,x)*fade(.651,.658,y)*fade(.694,.68,y),
              fade(.006,.002,hypot(x-.071,y-.663+.26*(x-.071))))
            c=mix(c,[64,33,24],smile*fade(.201,.234,z))
          }
        }
        const width=.034+.019*fade(.61,.875,y)-.009*fade(.42,.284,y)
        const wedge=min(width,.385*(y-.793))
        const stripe=fade(.012,-.034,z)+fade(-.034,.012,z)*fade(.785,.811,y)
        const limit=width+(wedge-width)*fade(.026,.104,z)
        c=mix(c,charcoal,fade(limit+.006,limit-.004,x+.049*brush)*stripe*fade(.238,.312,h-.85*x))
        if(y>.905 && z>.044) c=mix(c,[105,132,155],fade(.935,.948,y+.19*(z-.071)-.14*X))
      }
      const open=d=>fade(0,d,field.sdf(X+d*n[0],y+d*n[1],z+d*n[2])-distance)
      const ao=.71+.16*open(.029)+.13*open(.082)
      const light=ao*(.807+.032*n[1]+.65*brush+.066*wash)*(.87+.13*fade(0,.066,y))
      return {color:c.map(v=>min(1,max(0,v*light/255))**2.2),normal:n,roughness,metallic:0,
        emission:[glow,.59*glow,.055*glow]}
    }

    const bounds = { min: [-.46, -.045, -.69], max: [.51, 1.09, .34] }
    const resolution = .0115
    let mesh, field
    if (options) {
      field = S.modelSource().field
      const raw = connectedSurface(
        K.model.fromSdf(
          (x, y, z) => {
            const d = max(-y, field.sdf(x, y, z))
            return d < 0 ? min(d, -0.00022) : max(d, 0.00022)
          },
          { bounds, resolution, method: 'tetrahedra', maxCells: 960000 }
        )
      )
      const { points, triangles, status } = K.procedural.geometry.simplifyQEM(
        { points: raw.points, triangles: raw.faces },
        { target: options.targetTriangles ?? 14000, minNormal: 0.18, maxPairs: 5400000 }
      )
      if (status !== 'ok') throw new Error('Gliderin simplification failed: ' + status)
      mesh = K.model.fromSculpt(S, {
        name: 'Gliderin',
        bounds,
        resolution,
        fur: false,
        topology: { points, faces: triangles, closed: true }
      })
    }

    S.bake()
    const world = B.finish({ cam: { target: [0, 0.525, -.1], dist: 2.8, pitch: 0.12, yaw: 0.42 } })

    const owners = {
      chest: 'body',
      nose: 'head',
      wingL: 'body',
      wingR: 'body'
    }
    const owner = tag => owners[tag] ?? tag
    for (const name in parts) {
      parts[name].ids = tags.of(...Object.keys(tags).filter(t => owner(t) === name))
    }

    function pose(t, dt, pup) {
      const a = t * 2 * PI / 2.4
      pup.pose.head = { rot: [2.2 * sin(a), 3.2 * cos(a), 2.0 * sin(a)] }
      pup.pose.tail = { rot: [3.0 * sin(a), 6.0 * cos(a), 4.0 * sin(2 * a)] }
      pup.pose.armL = { rot: [0, 0, 2.6 * sin(a)] }
      pup.pose.armR = { rot: [0, 0, -2.6 * sin(a)] }
      pup.pose.earL = { rot: [0, 0, -10 * pow(0.5 + 0.5 * sin(a), 20)] }
      pup.pose.earR = { rot: [0, 0, 8 * pow(0.5 + 0.5 * sin(a - 0.5), 18)] }
    }

    const puppet = K.puppet(world, { parts, pose })
    if (!mesh) return world

    mesh.sampleSurface = sampleSurface
    const height = Math.max(...mesh.points.map(p => p[1]))
    mesh.points = mesh.points.map(([x,y,z]) => [x, y < .002 ? 0 : y + (1.05-height)*fade(.99,height,y), z])
    const rawTags = mesh.partTags.slice()
    mesh.partTags = mesh.partTags.map(owner)
    const clips = [{ name: 'Idle', duration: 2.4, pose }]
    const model = K.model.fromPuppet(mesh, puppet, { clips, weightZones })

    const anchors = puppet.order.map(name => model.joints.findIndex(j => j.name === name))
    if (anchors.some(i => i < 0)) throw new Error('Missing Gliderin joint')
    model.joints = anchors.map(i => {
      const j = model.joints[i]
      return { ...j, parent: j.parent === null ? null : anchors.indexOf(j.parent) }
    })
    for (const frame of model.animations[0].frames) {
      frame.matrices = anchors.map(i => frame.matrices[i])
    }

    const bodyIdx = puppet.order.indexOf('body')
    const armLIdx = puppet.order.indexOf('armL')
    const armRIdx = puppet.order.indexOf('armR')
    const weights = mesh.partTags.map(tag => [[puppet.order.indexOf(tag), 1]])
    const skin = K.procedural.geometry.modelSkin.blend(mesh, weights, weightZones, 8)
    // Smooth linear patagium blend between torso and outstretched arms!
    mesh.points.forEach((p, i) => {
      if (p[1] < 0.06) {
        skin[i] = weights[i]
      } else if (rawTags[i] === 'wingL' || rawTags[i] === 'wingR') {
        const wArm = fade(.117, .232, abs(p[0])) * fade(.205, .41, p[1])
        const armIdx = rawTags[i] === 'wingL' ? armLIdx : armRIdx
        skin[i] = wArm < 0.02
          ? [[bodyIdx, 1]]
          : wArm > 0.98
            ? [[armIdx, 1]]
            : [[bodyIdx, 1 - wArm], [armIdx, wArm]]
      }
    })
    model.meshes[0].weights = skin
    if (
      model.joints.length !== 9 ||
      skin.some(row => !row.length || row.some(([i, w]) => i < 0 || i >= 9 || !Number.isFinite(w) || w < 0))
    ) {
      throw new Error('Incomplete Gliderin skin')
    }
    return model
  }

  return {
    id: 'gliderin',
    name: 'Gliderin',
    seed: 89,
    build: seed => build(seed),
    model: (seed, options = {}) => build(seed, options)
  }
}
