const { fade, mix, strokes } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI } = Math

function connectedSurface({ points, faces }) {
  const parent = points.map((_, i) => i)
  function root(i) {
    while (i !== parent[i]) i = parent[i] = parent[parent[i]]
    return i
  }
  for (const [a, b, c] of faces) {
    const r = root(a)
    parent[root(b)] = parent[root(c)] = r
  }
  const counts = new Map()
  for (let i = 0; i < points.length; i++) counts.set(root(i), (counts.get(root(i)) || 0) + 1)
  const [main, size] = [...counts].sort((a, b) => b[1] - a[1])[0]
  if (size < 0.99 * points.length) throw new Error('Disconnected Barkit part')
  const kept = [], ids = points.map((p, i) => (root(i) === main ? kept.push(p) - 1 : -1))
  return { points: kept, faces: faces.filter(f => ids[f[0]] >= 0).map(f => f.map(i => ids[i])), closed: true }
}

module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  function build(seed, options) {
    const B = makeBuilder(seed), S = K.sculpt(makeSculpt(B)), tags = K.deform.tags(S)
    const parts = {}, weightZones = [], tips = []
    function joint(name, pivot, parent, radius) {
      parts[name] = { pivot, parent, slices: 1 }
      if (parent) weightZones.push({ a: parent, b: name, center: pivot, radius })
    }

    joint('body', [0, .48, 0])
    joint('head', [0, .677, .327], 'body', .165)
    joint('tail', [0, .49, -.39], 'body', .102)
    for (const s of [1, -1]) joint(s > 0 ? 'earL' : 'earR', [s*.109, .828, .364], 'head', .091)
    for (const s of [1, -1]) joint(s > 0 ? 'legFL' : 'legFR', [s*.11, .464, .21], 'body', .17)
    for (const s of [1, -1]) joint(s > 0 ? 'legBL' : 'legBR', [s*.105, .49, -.268], 'body', .17)

    const coat = (fur, extra) => ({ r: [1, 2, 3, 4], fur, ...extra })
    function region(tag, s = 1, k = .021) {
      const opts = { tag, ...S.grp(k), res: .019 }
      const mirror = ([x, y, z]) => [s*x, y, z]
      const ball = (p, r, fur) => S.ball(mirror(p), r, coat(fur), opts)
      const tube = (path, r, end, fur) => S.tube(path.map(mirror), r, end, coat(fur), opts)
      function lock(fur, r, a, b, c) {
        const path = Array.from({ length: 6 }, (_, i) => {
          const t = i/5
          return mirror(a.map((v, j) => v*(1-t)**2 + 2*b[j]*t*(1-t) + c[j]*t*t))
        })
        tips.push({ tip: path[5], base: path[3], fur })
        S.tube(path, t => .0065 + (r-.0065)*(1-t)*(1+.64*t), 0, coat(fur),
          { tag, k: min(.009, k), res: .018 })
      }
      return { ball, tube, lock, mirror, opts }
    }

    // Long loin, tucked belly, deep chest and a high nape.
    const trunk = region('body', 1, .052)
    trunk.ball([0,.489,-.028], [.125,.136,.365])
    trunk.ball([0,.448,.094], [.15,.164,.223])
    trunk.ball([0,.478,-.256], [.142,.147,.177])
    trunk.ball([0,.46,.222], [.143,.18,.145])
    trunk.tube([[0,.496,.205],[0,.626,.283],[0,.729,.357]], .155,.119)
    const bib = region('body')
    bib.lock('bib',.105, [0,.531,.292],[0,.379,.386],[0,.285,.311])
    bib.lock('bib',.089, [0,.604,.35],[0,.488,.419],[0,.387,.391])
    bib.lock('bib',.058, [0,.652,.386],[0,.581,.444],[0,.503,.436])
    for (const s of [1,-1]) {
      const mane = region('body', s)
      mane.lock('bib',.056, [.058,.547,.325],[.122,.455,.391],[.082,.36,.382])
      mane.lock('bib',.047, [.05,.588,.351],[.109,.513,.422],[.073,.451,.432])
      mane.lock('mane',.056, [.075,.597,.293],[.143,.551,.345],[.136,.461,.373])
      mane.lock('mane',.06, [.066,.726,.309],[.109,.672,.23],[.121,.651,.145])
      mane.lock('mane',.047, [.068,.765,.312],[.115,.706,.244],[.113,.714,.185])
    }

    // Each shingle folds over the spine and projects over the next one.
    for (const [z0,y0,w] of [[.109,.683,.079],[.033,.649,.088],[-.043,.628,.074]]) {
      const plate = S.box([0,y0,z0],[.1,.09,.1],coat('scale',{z0,w}),{tag:'body',k:.004,res:.016})
      plate.sd = (X,y,z) => {
        const x = abs(X), dz = z-z0, h = y-y0+.49*x-.23*dz
        const edge = max(x-w+.33*abs(dz), .72*x-dz-.088, dz-.071)
        return max(edge, abs(h)-.024+.08*x, .7*(edge+abs(h)-.013))
      }
    }

    const head = region('head', 1, .023)
    head.ball([0,.769,.404], [.146,.142,.159], 'face')
    head.ball([0,.726,.446], [.128,.094,.115], 'face')
    head.tube([[0,.771,.505],[0,.714,.563],[0,.693,.589]], .062,.034,'bridge')
    head.ball([0,.641,.535],[.059,.038,.065],'chin')
    head.ball([0,.653,.516],[.084,.045,.071],'chin')
    head.lock('blaze',.034,[0,.865,.441],[0,.924,.391],[0,.908,.331])
    const nose = S.box([0,.693,.612],[.036,.024,.026],coat('nose'),{tag:'head',k:.004,res:.012})
    nose.sd = (x,y,z) => max(hypot(x*.51,z-.606)-.019, y-.702, .72*abs(x)+.674-y)-.003
    for (const s of [1,-1]) {
      const side = s > 0 ? 'L' : 'R'
      const face = region('head',s,.014)
      face.ball([.071,.754,.495],[.066,.061,.065],'face')
      face.ball([.031,.673,.562],[.041,.039,.057],'muzzle')
      face.tube([[.03,.775,.558],[.067,.799,.544],[.106,.802,.516],[.134,.783,.47]],.017,.012,'brow')
      face.lock('ruff',.047,[.105,.786,.473],[.155,.787,.4],[.167,.757,.342])
      face.lock('ruff',.053,[.102,.738,.477],[.167,.746,.418],[.181,.696,.356])
      face.lock('ruff',.052,[.092,.705,.475],[.17,.703,.434],[.16,.644,.38])
      face.lock('ruff',.045,[.075,.681,.482],[.143,.675,.451],[.13,.615,.43])
      face.lock('mane',.061,[.096,.747,.366],[.143,.717,.324],[.154,.673,.295])
      face.lock('mane',.038,[.085,.795,.356],[.139,.753,.309],[.145,.744,.261])

      const ear = region('ear'+side,s,.009)
      const shell = S.tube([[.101,.827,.364],[.135,.895,.353],[.168,.976,.321]].map(ear.mirror),
        t => .012+.066*(1-t)*(1+.68*t),0,coat('ear'),{hold:true})
      const hollow = S.tube([[.121,.84,.427],[.142,.901,.392],[.163,.959,.349]].map(ear.mirror),
        .059,.016,coat('ear'),{hold:true})
      S.join('cut',shell,hollow,{...ear.opts,r:.004})
      ear.lock('eartip',.019,[.158,.942,.335],[.182,.987,.31],[.18,1.026,.302])
      ear.lock('eartip',.013,[.165,.947,.332],[.185,.961,.323],[.191,.985,.313])
      ear.lock('tuft',.021,[.096,.832,.413],[.128,.861,.403],[.148,.904,.375])
      ear.lock('tuft',.017,[.11,.834,.415],[.121,.847,.418],[.14,.855,.414])

      const front = 'legF'+side, back = 'legB'+side
      const f = s > 0 ? .228 : .27, h = s > 0 ? -.384 : -.30
      const arm = region(front,s,.033)
      arm.ball([.104,.436,.212],[.081,.155,.105])
      arm.tube([[.107,.457,.22],[.113,.303,.188],[.116,.158,f-.025],[.119,.072,f]],.079,.043)
      arm.ball([.116,.247,.2],[.061,.087,.064])
      arm.lock('coat',.036,[.15,.227,.182],[.179,.261,.157],[.181,.306,.141])
      arm.lock('coat',.032,[.135,.227,.174],[.154,.254,.145],[.15,.28,.105])
      const thigh = region(back,s,.035)
      thigh.ball([.098,.455,-.27],[.098,.164,.136])
      const knee = h+.148
      thigh.tube([[.098,.49,-.285],[.11,.38,knee],[.111,.304,knee]],.106,.08)
      thigh.tube([[.111,.304,knee],[.111,.218,h+.016],[.11,.189,h-.028]],.08,.046)
      thigh.tube([[.11,.19,h-.028],[.11,.131,h-.022],[.11,.065,h]],.047,.043)
      thigh.lock('coat',.048,[.112,.497,-.347],[.139,.437,-.392],[.132,.386,-.411])

      // A split chestnut chip with a high ridge and two short side facets.
      const chip = S.box([s*.174,.541,.222],[.067,.1,.09],coat('chip'),{tag:front,k:.005,res:.016})
      chip.sd = (X,y,z) => {
        const v = y-.538, u = z-.22+.24*v, d = s*X-.18-.21*v
        const crown = max(1.15*abs(u)+v-.084, abs(u)-.044)
        const sides = max(abs(u)-.066, .61*abs(u)-.045+v)
        return max(min(crown,sides),  .76*abs(u)-v-.071, abs(d)+.32*abs(u)+.19*abs(v)-.036)
      }

      // A sloped vine around the carpus, with the thorns growing off the coil.
      const cuff = region(front,s,.005)
      const ring = Array.from({length:25}, (_,i) => {
        const a = i*PI/12, dx = .058*cos(a), dz = .057*sin(a)
        const y = .201+.65*dx-.37*dz
        return [.116+dx,y,f-.025+max(0,y-.158)*(.213-f)/.145+dz]
      })
      cuff.tube(ring,.013,.013,'vine')
      for (const [i,dx,dy,dz] of [[0,.016,.047,-.009],[4,.007,.027,.013],[7,.004,-.025,.013],[21,.012,.025,-.022]]) {
        const [x,y,z] = ring[i]
        cuff.lock('vine',.011,ring[i],[x+dx,y+dy*.4,z+dz],[x+dx,y+dy,z+dz])
      }

      for (const [tag,px,pz] of [[front,.119,f],[back,.11,h]]) {
        const foot = region(tag,s,.008)
        foot.ball([px,.04,pz+.008],[.061,.057,.071],'paw')
        for (const i of [-1.5,-.5,.5,1.5]) {
          const tx = px+.034*i, tz = pz+.083-.015*abs(i)
          foot.ball([tx,.026,tz],[.021,.045,.047],'toe')
          foot.tube([[tx,.029,tz+.033],[tx,.021,tz+.047],[tx,.007,tz+.053]],.009,.004,'claw')
        }
      }
    }

    const tail = region('tail',1,.018)
    tail.tube([[0,.497,-.363],[0,.464,-.436],[0,.43,-.495],[0,.433,-.535]],.05,.037)
    tail.lock('leaf',.042,[0,.428,-.5],[0,.399,-.561],[0,.467,-.612])
    for (const s of [1,-1]) {
      const fan = region('tail',s)
      fan.lock('leaf',.032,[.012,.433,-.505],[.04,.385,-.554],[.043,.391,-.584])
      fan.lock('coat',.026,[.018,.458,-.456],[.049,.421,-.485],[.048,.389,-.502])
    }

    let field, mesh
    if (options) {
      field = S.modelSource().field
      const bounds = { min: [-.252, -.034, -.68], max: [.252, 1.1, .675] }
      const resolution = .009
      const raw = connectedSurface(K.model.fromSdf((x, y, z) => {
        const d = max(-y, field.sdf(x, y, z))
        return d < 0 ? min(-0.0002, d) : max(0.0002, d)
      }, { bounds, resolution, method: 'tetrahedra', maxCells: 1400000 }))
      const { points, triangles, status } = K.procedural.geometry.simplifyQEM(
        { points: raw.points, triangles: raw.faces },
        { target: options.targetTriangles ?? 14000, minNormal: 0.18, maxPairs: 5500000 })
      if (status !== 'ok') throw new Error('Barkit reduction failed: ' + status)
      const topology = { points: points.map(p => p.slice()), faces: triangles, closed: true }
      mesh = K.model.fromSculpt(S, { name: 'Barkit', fur: false, bounds, resolution, topology })
      for (const { tip, base, fur } of tips) {
        const axis = K.V.norm(K.V.sub(tip, base))
        const reach = fur === 'eartip' || fur === 'ruff' ? .021 : fur === 'vine' ? .01 : .014
        for (const p of mesh.points) {
          const t = fade(reach * 1.9 + 0.007, 0.005, K.V.dist(p, tip))
          if (!t) continue
          const along = K.V.dot(K.V.sub(p, tip), axis)
          for (let i = 0; i < 3; i++) p[i] += t * (axis[i] * reach + 0.78 * (tip[i] + axis[i] * along - p[i]))
        }
      }
      const top = max(...mesh.points.map(p => p[1]))
      const depth = mesh.points.map(p => p[2])
      const length = max(...depth) - min(...depth)
      for (const p of mesh.points) {
        p[1] = p[1] < .003 ? 0 : p[1]*1.05/top
        p[2] *= 1.25/length
      }
      mesh.sampleSurface = sampleSurface
    }

    function sampleSurface([X,y,z], n) {
      const x = abs(X)
      const { material, tag, distance } = field.surfaceAt(X,y,z)
      const { fur } = material
      const warp = B.n3(8*X,7*y,8*z)-.5
      const flow = x+.014*sin(13*y+7*z)+.018*warp
      const brush = z < .15 && y > .33 ? strokes(B,y+.12*z,z,flow) : strokes(B,flow,y,z+.13*y)
      const h = y+.021*brush
      const ink = [31,21,24], coal = [46,39,40], espresso = [65,47,46], taupe = [133,110,102]
      const high = fade(-.7,.86,n[1]+.17*n[2]+.3*brush)
      let c = mix([44,32,35],[77,57,57],high), roughness = .81

      if (fur === 'chip') {
        const v = y-.538, u = z-.22+.24*v
        const side = abs(u)
        const ridge = fade(.01,.001,abs(u+.005))
        c = mix([87,44,34],[166,91,63],fade(-.05,.061,v+.31*u))
        c = mix(c,[229,158,106],.76*ridge+.23*fade(.004,.016,u))
        c = mix(c,[66,35,29],.8*max(fade(.034,.04,side),fade(.172,.159,x)))
        roughness = .59
      } else if (fur === 'scale' || fur === 'leaf' || fur === 'vine') {
        const leaf = fur === 'leaf'
        c = mix([33,49,32],[105,133,63],.12+.79*high)
        if (fur === 'scale') {
          const dz = z-material.z0
          const rim = min(.088+dz-.72*x,material.w-x-.33*abs(dz))
          c = mix(c,[147,169,83],.58*fade(.007,.001,x)+.21*fade(.015,.005,rim))
          c = mix(c,[34,46,29],max(fade(.008,.002,rim),.66*fade(-.028,.009,dz)))
        } else if (leaf) {
          c = mix(coal,c,fade(-.504,-.548,z+.2*x+.02*brush))
          c = mix(c,[163,191,99],.64*fade(-.544,-.614,z))
        } else c = mix(c,[39,62,30],.22)
        roughness = .68
      } else if (tag.startsWith('ear')) {
        const v = y-.831, u = x-.113-.41*v
        const inner = fade(.004,.014,.057-.31*v-abs(u))*fade(.37,.398,z+.37*v)
        c = mix(coal,[23,18,22],fade(.867,.976,h))
        c = mix(c,mix([92,58,53],[138,95,82],high),inner)
        if (fur === 'tuft') c = mix(espresso,taupe,fade(.827,.89,h))
      } else if (tag === 'head') {
        const face = fade(.355,.492,z)
        c = mix(c,[121,93,84],face*.54)
        const crown = fade(.005,-.003,x-.006-.47*(h-.78)+.009*sin(88*h))*fade(.764,.8,y)
        c = mix(c,coal,fur === 'blaze' ? 1 : crown)
        const cheek = fade(.049,.079,x)*fade(.791,.732,h)
        const sweep = h-.53*(x-.09)-.41*(z-.488)+.012*cos(41*x)
        const stripe = max(fade(.02,.009,abs(sweep-.684)),fade(.015,.004,abs(sweep-.744)))
          * fade(.38,.458,z)
        c = mix(c,mix(taupe,ink,stripe),cheek*fade(.347,.486,z))
        if (fur === 'ruff') c = mix(c,taupe,.55*high*(1-stripe))
        const brow = hypot((x-.049)/.016,(y-.804-1.28*(x-.049))/.026)
        c = mix(c,[164,130,111],face*fade(1.11,.65,brow))
        if (z > .476 && y > .712) {
          const u = (.85*(x-.069)-.526*(z-.56))/.043
          const v = (y-.756)/.028
          const lid = v-.415*u
          const r = max(hypot(u,lid),lid+.41+.2*u*u)
          c = mix(c,ink,.96*fade(1.4,1,r))
          if (r < 1.04) {
            const iris = hypot((u+.03)/.78,v/1.09)
            const pupil = hypot((u+.036)/.205,(v-.05)/.825)
            const dark = max(fade(.77,1,r),fade(.82,1,iris),fade(1.13,.81,pupil))
            const dot = hypot((u+.036)*Math.sign(X)+.193,v-.205)
            const spark = hypot((u+.036)*Math.sign(X)-.26,v+.427)
            const shine = max(fade(.22,.116,dot),fade(.127,.053,spark))
            let eye = mix([97,119,14],[203,225,47],fade(.52,-.61,v))
            eye = mix(mix(eye,[17,12,14],dark),[255,255,249],shine)
            const glow = .081*(1-dark)*fade(.64,-.24,v)
            return { color: eye.map(a => (a/255)**2.2), normal:n, roughness:.24, metallic:0,
              emission:[.84*glow+.42*shine,glow+.42*shine,.035*glow+.39*shine] }
          }
        }
        if (y < .72 && z > .496) {
          const muzzle = max(fade(.076,.043,x)*fade(.721,.681,h),fade(.531,.591,z)*fade(.71,.692,y))
          c = mix(c,taupe,fur === 'muzzle' || fur === 'chin' ? 1 : muzzle)
          const line = .647-.006*fade(.001,.027,x)+.005*fade(.03,.071,x)
          const lip = fade(.006,.001,abs(y-line))*fade(.509,.554,z)
          const cleft = fade(.005,.001,x)*fade(.641,.651,y)*fade(.586,.601,z)
          c = mix(c,ink,max(lip,cleft))
        }
        if (fur === 'nose') {
          c = mix(ink,[120,84,76],fade(.678,.705,y))
          c = mix(c,[20,12,14],fade(1,.45,hypot((x-.021)/.01,(y-.69)/.005)))
          roughness = .32
        }
      } else if (fur === 'bib') {
        const v = h-.98*x+.007*sin(111*x+18*y)
        const chevron = fade(.021,.004,min(abs(v-.418),abs(v-.49),abs(v-.35)))*fade(.101,.047,x)
        c = mix(espresso,taupe,fade(.284,.431,v)*fade(.628,.524,y))
        c = mix(c,[54,39,39],chevron*.6)
      } else if (fur === 'claw') {
        c = [175,147,116]
        roughness = .46
      } else if (y < .09) {
        const px = z > 0 ? .119 : .11
        const groove = fade(.54,.94,cos((x-px)*2*PI/.034))
        c = mix(c,ink,.84*groove*fade(.079,.041,y))
      } else {
        const flank = fade(.29,.42,y)*fade(.253,.09,z)
        const mantle = fade(.145,.018,x)*fade(.47,.6,h)
        c = mix(c,[94,72,67],.39*flank*fade(.22,.73,B.n3(x*12,y*14,z*14)))
        c = mix(c,coal,.58*mantle)
      }
      const gap = field.sdf(X+.06*n[0],y+.06*n[1],z+.06*n[2])-distance
      const light = (.52+.34*fade(.004,.06,gap))*(1+1.21*brush+.09*warp)
      return { color:c.map(v => min(1,v*light/255)**2.2), normal:n, roughness, metallic:0, emission:[0,0,0] }
    }

    S.bake()
    const W = B.finish({ cam: { target: [0, 0.52, -0.02], dist: 2.7, pitch: 0.12, yaw: 0.5 } })
    for (const name in parts) parts[name].ids = tags[name]
    function pose(t, dt, pup) {
      const a = t * 2 * PI / 2.6
      pup.pose.head = { rot: [1.8 * sin(a), 3.6 * sin(a), 1.4 * sin(2 * a)] }
      pup.pose.tail = { rot: [4 * sin(2 * a), 11 * sin(a), 2.5 * cos(a)] }
      pup.pose.earL = { rot: [0, 0, -9 * (0.5 + 0.5 * sin(a)) ** 20] }
      pup.pose.earR = { rot: [0, 0, 8 * (0.5 + 0.5 * sin(a - 0.5)) ** 20] }
    }
    const puppet = K.puppet(W, { parts, pose })
    if (!mesh) return W
    const model = K.model.fromPuppet(mesh, puppet, { clips: [{ name: 'Idle', duration: 2.6, pose }] })
    const anchors = puppet.order.map(name => model.joints.findIndex(j => j.name === name))
    if (anchors.some(i => i < 0)) throw new Error('Missing Barkit joint')
    model.joints = anchors.map(i => {
      const j = model.joints[i]
      return { ...j, parent: j.parent === null ? null : anchors.indexOf(j.parent) }
    })
    const idle = model.animations[0]
    if (idle.name !== 'Idle' || !idle.frames.length) throw new Error('Missing Barkit Idle')
    for (const frame of idle.frames) frame.matrices = anchors.map(i => frame.matrices[i])
    const weights = mesh.partTags.map(tag => [[puppet.order.indexOf(tag), 1]])
    const skin = K.procedural.geometry.modelSkin.blend(mesh, weights, weightZones, 8)
    if (model.joints.length !== 9 || skin.some(row => !row.length ||
      row.some(([i, w]) => i < 0 || i >= 9 || !Number.isFinite(w) || w < 0))) {
      throw new Error('Incomplete Barkit skin')
    }
    model.meshes[0].weights = skin
    return model
  }
  return { id: 'barkit', name: 'Barkit', seed: 109, build: seed => build(seed), model: (seed, options = {}) => build(seed, options) }
}
