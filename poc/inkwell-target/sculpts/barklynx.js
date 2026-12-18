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
  if (size < 0.97 * points.length) throw new Error('Disconnected Barklynx part')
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

    joint('body', [0, 0.60, 0])
    joint('head', [0, 0.86, 0.285], 'body', 0.19)
    joint('tail', [0, 0.61, -0.385], 'body', 0.13)
    for (const s of [1, -1]) {
      const side = s > 0 ? 'L' : 'R'
      joint('ear' + side, [s * 0.105, 1.055, 0.315], 'head', 0.10)
      joint('legF' + side, [s * 0.150, 0.58, 0.235], 'body', 0.21)
      joint('legB' + side, [s * 0.145, 0.59, -0.285], 'body', 0.21)
    }

    let group = 0
    const coat = (fur, extra) => ({ r: [1, 2, 3, 4], fur, ...extra })
    function region(tag, s = 1, k = 0.024) {
      const opts = { tag, k, g: ++group, res: 0.022 }
      const mirror = ([x, y, z]) => [s * x, y, z]
      const ball = (p, r, fur) => S.ball(mirror(p), r, coat(fur), opts)
      const tube = (path, r, end, fur) => S.tube(path.map(mirror), r, end, coat(fur), opts)
      function lock(fur, r, ...path) {
        const pts = path.map(mirror), tip = pts.at(-1), base = pts.at(-2)
        tips.push({ tip, base, fur })
        const axis = K.V.norm(K.V.sub(tip, pts[0]))
        const length = K.V.dist(pts[0], tip)
        S.tube(pts, t => 0.008 + (r - 0.008) * (1 - t) * (1 + 0.45 * t), 0,
          coat(fur, { axis, length, tip }), { ...opts, g: ++group, k: min(k, 0.012) })
      }
      return { ball, tube, lock, mirror, opts }
    }

    // Sleek, muscular predator torso with deep chest and tucked athletic waist
    const trunk = region('body', 1, 0.052)
    trunk.ball([0, 0.615, -0.04], [0.152, 0.136, 0.375], 'coat')
    trunk.ball([0, 0.595, 0.195], [0.175, 0.195, 0.195], 'coat')
    trunk.ball([0, 0.610, -0.275], [0.158, 0.162, 0.185], 'coat')
    trunk.tube([[0, 0.650, 0.215], [0, 0.785, 0.278], [0, 0.895, 0.315]], 0.155, 0.118, 'coat')

    // Thick layered grey-taupe chest mane (V-ruff hanging over sternum)
    const ruff = region('body', 1, 0.018)
    ruff.ball([0, 0.625, 0.335], [0.125, 0.145, 0.085], 'chest')
    ruff.lock('chest', 0.075, [0, 0.730, 0.360], [0, 0.585, 0.405], [0, 0.445, 0.375])
    ruff.lock('chest', 0.062, [0, 0.625, 0.390], [0, 0.495, 0.405], [0, 0.370, 0.365])
    for (const s of [-1, 1]) {
      const cr = region('body', s, 0.015)
      cr.lock('chest', 0.056, [0.060, 0.725, 0.352], [0.088, 0.615, 0.382], [0.070, 0.490, 0.368])
      cr.lock('chest', 0.046, [0.095, 0.710, 0.330], [0.120, 0.620, 0.345], [0.100, 0.525, 0.335])
      // Swept nape fur tufts down back of neck
      cr.lock('coat', 0.046, [0.038, 0.915, 0.215], [0.058, 0.835, 0.172], [0.045, 0.765, 0.158])
    }

    // 6 overlapping emerald ridged dorsal scales running boldly from nape all the way to rump!
    const dorsalSpecs = [
      { z: 0.235, y: 0.822, w: 0.095, len: 0.118, r: 0.032 },
      { z: 0.140, y: 0.818, w: 0.130, len: 0.128, r: 0.036 },
      { z: 0.042, y: 0.805, w: 0.138, len: 0.128, r: 0.036 },
      { z: -0.056, y: 0.788, w: 0.128, len: 0.124, r: 0.034 },
      { z: -0.154, y: 0.772, w: 0.108, len: 0.118, r: 0.031 },
      { z: -0.248, y: 0.752, w: 0.082, len: 0.110, r: 0.027 }
    ]
    for (const { z, y, w, len, r } of dorsalSpecs) {
      const m = region('body', 1, 0.005)
      // Prominent raised central keel ridge
      m.lock('moss', r * 1.08, [0, y + 0.024, z + 0.036], [0, y + 0.048, z - len * 0.42], [0, y + 0.036, z - len])
      for (const s of [-1, 1]) {
        const ms = region('body', s, 0.005)
        ms.lock('moss', r * 0.94,
          [0.018, y + 0.012, z + 0.022],
          [w * 0.64, y + 0.006, z - len * 0.34],
          [w, y - 0.026, z - len * 0.78])
        ms.lock('moss', r * 0.80,
          [0.012, y + 0.018, z - 0.006],
          [w * 0.50, y + 0.016, z - len * 0.56],
          [w * 0.66, y - 0.004, z - len * 0.98])
      }
    }

    // Sleek fierce lynx skull
    const skull = region('head', 1, 0.022)
    skull.ball([0, 0.955, 0.335], [0.144, 0.136, 0.158], 'face')
    skull.tube([[0, 0.942, 0.415], [0, 0.902, 0.492], [0, 0.888, 0.535]], 0.082, 0.045, 'face')
    skull.ball([0, 0.835, 0.478], [0.052, 0.031, 0.074], 'chin')
    region('head', 1, 0.008).ball([0, 0.888, 0.558], [0.035, 0.022, 0.024], 'nose')
    skull.lock('crown', 0.038, [0, 1.068, 0.340], [0, 1.095, 0.275], [0, 1.065, 0.210])

    for (const s of [-1, 1]) {
      const side = s > 0 ? 'L' : 'R'
      const hd = region('head', s, 0.016)
      hd.ball([0.076, 0.925, 0.398], [0.072, 0.068, 0.082], 'face')
      hd.ball([0.033, 0.865, 0.512], [0.044, 0.034, 0.050], 'muzzle')
      // Fierce upper canine fang peeking down past the lip (as seen in Front & Side View!)
      hd.lock('fang', 0.015, [0.036, 0.848, 0.526], [0.037, 0.822, 0.525], [0.034, 0.794, 0.518])
      // Heavy fierce brow ridge
      hd.tube([[0.024, 0.985, 0.498], [0.076, 1.012, 0.472], [0.118, 1.000, 0.422]], 0.016, 0.022, 'brow')
      // Swept fierce cheek ruff tufts
      hd.lock('cheek', 0.042, [0.100, 0.942, 0.382], [0.168, 0.930, 0.338], [0.220, 0.900, 0.278])
      hd.lock('cheek', 0.040, [0.095, 0.896, 0.396], [0.165, 0.870, 0.354], [0.212, 0.822, 0.298])
      hd.lock('cheek', 0.034, [0.076, 0.855, 0.386], [0.132, 0.822, 0.352], [0.162, 0.778, 0.314])
      hd.lock('coat', 0.038, [0.078, 0.995, 0.278], [0.128, 0.955, 0.228], [0.156, 0.890, 0.195])

      // Extra-tall pointed tufted lynx ears
      const ear = region('ear' + side, s, 0.012)
      const shell = S.tube(
        [[0.092, 1.050, 0.316], [0.136, 1.168, 0.304], [0.178, 1.292, 0.294]].map(ear.mirror),
        0.078, 0.011, coat('ear'), { hold: true })
      const inset = S.tube(
        [[0.106, 1.078, 0.370], [0.146, 1.198, 0.334]].map(ear.mirror),
        0.056, 0.022, coat('ear'), { hold: true })
      S.join('cut', shell, [inset], { ...ear.opts, k: 0.011, r: 0.004 })
      tips.push({ tip: ear.mirror([0.178, 1.292, 0.294]), base: ear.mirror([0.136, 1.168, 0.304]), fur: 'eartip' })
      ear.lock('eartip', 0.022, [0.162, 1.242, 0.298], [0.184, 1.312, 0.290], [0.204, 1.378, 0.282])
      ear.lock('tuft', 0.024, [0.098, 1.058, 0.358], [0.128, 1.088, 0.356], [0.152, 1.130, 0.336])

      // Heavy multi-layered plated cedar-bark shoulder armor (broad layered pauldrons!)
      const pauldron = region('body', s, 0.006)
      // Core solid faceted upper pauldron body
      pauldron.ball([0.195, 0.655, 0.228], [0.052, 0.088, 0.082], 'bark')
      // Upper jagged redwood shoulder crown rising boldly above the shoulder
      pauldron.lock('bark', 0.046, [0.165, 0.620, 0.228], [0.214, 0.725, 0.232], [0.235, 0.825, 0.224])
      pauldron.lock('bark', 0.038, [0.160, 0.620, 0.278], [0.205, 0.705, 0.285], [0.220, 0.790, 0.278])
      pauldron.lock('bark', 0.038, [0.160, 0.620, 0.170], [0.205, 0.702, 0.164], [0.222, 0.785, 0.158])
      // Middle stepped overlapping bark armor tier wrapping the outer deltoid
      pauldron.tube([[0.175, 0.635, 0.298], [0.242, 0.612, 0.228], [0.228, 0.602, 0.135]], 0.038, 0.034, 'bark')
      pauldron.lock('bark', 0.038, [0.218, 0.635, 0.232], [0.245, 0.562, 0.236], [0.236, 0.478, 0.232])
      pauldron.lock('bark', 0.034, [0.204, 0.622, 0.276], [0.234, 0.556, 0.280], [0.222, 0.488, 0.274])
      pauldron.lock('bark', 0.034, [0.204, 0.622, 0.180], [0.234, 0.556, 0.175], [0.222, 0.488, 0.172])
      // Lower beveled chevron bark point hanging over upper arm
      pauldron.lock('bark', 0.034, [0.204, 0.552, 0.230], [0.226, 0.482, 0.232], [0.214, 0.415, 0.230])
      // Rear trailing jagged cedar bark flank-wing (clearly visible in Side View!)
      pauldron.lock('bark', 0.038, [0.178, 0.625, 0.150], [0.214, 0.596, 0.068], [0.196, 0.566, -0.025])
      pauldron.lock('bark', 0.030, [0.178, 0.568, 0.145], [0.206, 0.545, 0.072], [0.188, 0.522, 0.005])

      // Sleek muscular legs
      const front = 'legF' + side, back = 'legB' + side
      const arm = region(front, s, 0.028)
      arm.ball([0.142, 0.565, 0.230], [0.098, 0.165, 0.118], 'coat')
      arm.tube([[0.148, 0.545, 0.235], [0.155, 0.355, 0.218], [0.158, 0.115, 0.252]], 0.082, 0.056, 'coat')

      // Heavy thorny cedar-bark foreleg gauntlets (vambraces) + coiled green bramble vines!
      const gaunt = region(front, s, 0.005)
      // Main segmented bark shell wrapping forearm from wrist (y=0.12) to below elbow (y=0.39)
      gaunt.tube([[0.158, 0.135, 0.252], [0.160, 0.265, 0.236], [0.158, 0.375, 0.222]], 0.065, 0.076, 'bark')
      // Flared jagged upper gauntlet cuffs pointing up & outward (very iconic in Front & Side views!)
      gaunt.lock('bark', 0.034, [0.182, 0.335, 0.230], [0.225, 0.410, 0.210], [0.248, 0.482, 0.185])
      gaunt.lock('bark', 0.030, [0.172, 0.345, 0.262], [0.210, 0.418, 0.262], [0.230, 0.478, 0.256])
      gaunt.lock('bark', 0.030, [0.170, 0.330, 0.190], [0.205, 0.398, 0.158], [0.222, 0.460, 0.130])
      // Sharp protruding cedar thorns on the outer/back edge of the gauntlet
      gaunt.lock('bark', 0.022, [0.198, 0.285, 0.200], [0.232, 0.312, 0.165], [0.255, 0.338, 0.138])
      gaunt.lock('bark', 0.018, [0.198, 0.205, 0.225], [0.230, 0.222, 0.195], [0.248, 0.240, 0.174])
      // Tightly coiled thorny green bramble vine wrapping diagonally over the gauntlet
      const gVine = region(front, s, 0.004)
      const gCoil = []
      for (let i = 0; i <= 20; i++) {
        const t = i / 20
        const ang = -0.5 + t * 2.4 * PI
        const vy = 0.172 + 0.168 * t
        const vr = 0.069 + 0.010 * t
        const cx = 0.159, cz = 0.246 - 0.020 * t
        gCoil.push([cx + vr * cos(ang), vy, cz + vr * sin(ang)])
      }
      gVine.tube(gCoil, 0.012, 0.011, 'vine')
      gVine.lock('vine', 0.012, [0.220, 0.302, 0.246], [0.248, 0.326, 0.240], [0.264, 0.348, 0.232])
      gVine.lock('vine', 0.011, [0.215, 0.222, 0.278], [0.240, 0.238, 0.292], [0.254, 0.252, 0.302])

      // Powerful feline hindquarters
      const thigh = region(back, s, 0.028)
      thigh.ball([0.136, 0.595, -0.285], [0.112, 0.178, 0.148], 'coat')
      thigh.tube([[0.144, 0.590, -0.300], [0.155, 0.435, -0.248], [0.162, 0.278, -0.395]], 0.114, 0.068, 'coat')
      thigh.tube([[0.162, 0.278, -0.395], [0.162, 0.112, -0.368]], 0.065, 0.054, 'coat')

      // Chunky 4-toed predator paws with sharp pale-tan curved claws
      for (const [tag, px, pz] of [[front, 0.158, 0.262], [back, 0.162, -0.358]]) {
        const foot = region(tag, s, 0.018)
        foot.ball([px, 0.058, pz], [0.090, 0.066, 0.090], 'paw')
        foot.tube([[px, 0.118, pz - 0.020], [px, 0.062, pz + 0.038]], 0.056, 0.062, 'paw')
        for (const i of [-1.5, -0.5, 0.5, 1.5]) {
          const toe = region(tag, s, 0.006)
          const tx = px + 0.044 * i, tz = pz + 0.092 - 0.022 * abs(i)
          toe.ball([tx, 0.040, tz], [0.027, 0.044, 0.048], 'paw')
          toe.lock('claw', 0.018, [tx, 0.042, tz + 0.028], [tx, 0.032, tz + 0.052], [tx, 0.008, tz + 0.072])
        }
      }
    }

    // Long sinuous lynx tail with thorns & flared serrated emerald briar-blade tip!
    const tail = region('tail', 1, 0.018)
    tail.tube([
      [0, 0.615, -0.375],
      [0, 0.515, -0.495],
      [0, 0.395, -0.595],
      [0, 0.345, -0.685],
      [0, 0.392, -0.768]
    ], t => 0.052 - 0.016 * t, 0, 'coat')
    // Tiny emerald briar thorns along the dark tail stalk
    const tThorn = region('tail', 1, 0.005)
    tThorn.lock('vine', 0.014, [0, 0.495, -0.515], [0, 0.525, -0.555], [0, 0.542, -0.585])
    tThorn.lock('vine', 0.014, [0, 0.390, -0.605], [0, 0.422, -0.642], [0, 0.440, -0.672])
    // Flared serrated emerald briar-blade leaf plume at the tail tip
    const blade = region('tail', 1, 0.006)
    blade.lock('moss', 0.048, [0, 0.375, -0.735], [0, 0.468, -0.822], [0, 0.588, -0.908])
    blade.lock('moss', 0.034, [0, 0.355, -0.715], [0, 0.378, -0.805], [0, 0.435, -0.882])
    for (const s of [-1, 1]) {
      const bs = region('tail', s, 0.006)
      bs.lock('moss', 0.032, [0.014, 0.388, -0.745], [0.052, 0.448, -0.808], [0.072, 0.512, -0.858])
      bs.lock('moss', 0.026, [0.012, 0.445, -0.798], [0.044, 0.502, -0.848], [0.052, 0.555, -0.882])
    }

    let field, mesh
    if (options) {
      field = S.modelSource().field
      const bounds = { min: [-0.36, -0.05, -0.98], max: [0.36, 1.44, 0.64] }
      const resolution = 0.0132
      const raw = connectedSurface(K.model.fromSdf((x, y, z) => {
        const d = max(-y, field.sdf(x, y, z))
        return d < 0 ? min(-0.0002, d) : max(0.0002, d)
      }, { bounds, resolution, method: 'tetrahedra', maxCells: 1300000 }))
      const { points, triangles, status } = K.procedural.geometry.simplifyQEM(
        { points: raw.points, triangles: raw.faces },
        { target: options.targetTriangles ?? 9000, minNormal: 0.18, maxPairs: 6000000 })
      if (status !== 'ok') throw new Error('Barklynx reduction failed: ' + status)
      const topology = { points: points.map(p => p.slice()), faces: triangles, closed: true }
      mesh = K.model.fromSculpt(S, { name: 'Barklynx', fur: false, bounds, resolution, topology })
      for (const { tip, base, fur } of tips) {
        const axis = K.V.norm(K.V.sub(tip, base))
        const reach = fur === 'claw' ? 0.009 : fur === 'fang' ? 0.011 : fur === 'eartip' ? 0.024 : fur === 'vine' ? 0.011 : 0.016
        for (const p of mesh.points) {
          const t = fade(reach * 1.9 + 0.008, 0.006, K.V.dist(p, tip))
          if (!t) continue
          const along = K.V.dot(K.V.sub(p, tip), axis)
          for (let i = 0; i < 3; i++) p[i] += t * (axis[i] * reach + 0.70 * (tip[i] + axis[i] * along - p[i]))
        }
      }
      for (const p of mesh.points) p[1] = max(0, p[1] - 0.010 * fade(0.05, 0.010, p[1]))
      mesh.sampleSurface = sampleSurface
    }

    function sampleSurface(p, n) {
      const [X, y, z] = p, x = abs(X)
      const { material, tag, distance } = field.surfaceAt(X, y, z)
      const { fur, axis, tip, length } = material
      const warp = B.n3(7 * X, 6 * y, 7 * z) - 0.5
      const u = x + 0.018 * sin(7 * y + 5 * z) + warp * 0.016
      const brush = strokes(B, u, y + 0.25 * z, z + 0.2 * y)
      const grain = B.n3(60 * u, 26 * y, 46 * z) - 0.5
      const high = fade(-0.7, 0.85, n[1] + 0.22 * n[2] + 0.5 * brush)

      const charcoal = mix([34, 27, 29], [70, 56, 52], high)
      const darkSlate = mix([22, 19, 22], [50, 42, 44], high)
      const warmTaupe = mix([68, 56, 52], [116, 100, 92], high)
      const paleCream = mix([126, 110, 100], [170, 152, 138], high)

      let c = charcoal, roughness = 0.78, emission = [0, 0, 0], shade = 1

      if (fur === 'bark') {
        const barkGrain = B.n3(38 * x, 11 * y, 38 * z) - 0.5
        const facet = fade(-0.45, 0.85, n[1] * 0.60 + n[2] * 0.35 + abs(n[0]) * 0.35)
        c = mix([58, 30, 22], [136, 78, 52], facet + 0.30 * barkGrain)
        // Carved cedar-bark plate edge highlights & dark horizontal tier crevices
        const ridge = fade(0.55, 0.92, abs(n[0] * 0.55 + n[1] * 0.84))
        c = mix(c, [172, 110, 74], 0.36 * ridge)
        const seam = fade(0.016, 0.002, abs((y * 11) - Math.round(y * 11)))
        c = mix(c, [42, 20, 15], 0.36 * seam)
        roughness = 0.82
      } else if (fur === 'moss') {
        const along = axis ? K.V.dot(axis, K.V.sub(p, tip)) : 0
        const t = length ? fade(-1, 0, along / length) : fade(-0.5, 0.8, n[1])
        c = mix([30, 64, 38], [108, 160, 68], 0.30 + 0.54 * t + 0.22 * high)
        const midrib = fade(0.022, 0.003, x)
        c = mix(c, [148, 194, 94], 0.48 * midrib)
        roughness = 0.64
      } else if (fur === 'vine') {
        c = mix([28, 60, 34], [94, 142, 62], fade(-0.5, 0.8, n[1] + 0.3 * n[2]))
        roughness = 0.66
      } else if (fur === 'chest') {
        const vGrad = fade(0.42, 0.74, y + 0.04 * brush)
        c = mix([64, 53, 49], [116, 100, 92], 0.30 + 0.50 * vGrad)
        const chev = fade(0.026, 0.004, abs(y - 0.58 - 0.55 * x + 0.02 * brush))
        c = mix(c, charcoal, 0.36 * chev)
      } else if (fur === 'fang') {
        c = mix([186, 168, 140], [238, 228, 208], fade(0.84, 0.80, y))
        roughness = 0.28
      } else if (fur === 'claw') {
        c = mix([84, 68, 54], [158, 138, 110], fade(0.01, 0.042, y))
        roughness = 0.38
      } else if (tag.startsWith('ear')) {
        if (fur === 'eartip') {
          c = darkSlate
        } else if (fur === 'tuft') {
          c = warmTaupe
        } else {
          const tipDark = fade(1.16, 1.26, y + 0.02 * brush)
          const inner = fade(0.31, 0.348, z) * fade(1.22, 1.07, y) * fade(0.06, 0.01, abs(x - 0.130 - 0.25 * (y - 1.08)))
          c = mix(charcoal, warmTaupe, 0.82 * inner)
          c = mix(c, darkSlate, tipDark)
        }
      } else if (tag === 'head') {
        if (fur === 'nose') {
          c = mix([34, 24, 26], [88, 62, 58], fade(0.872, 0.904, y))
          const nostril = fade(0.011, 0.004, hypot(x - 0.017, y - 0.885))
          c = mix(c, [16, 10, 12], nostril)
          roughness = 0.26
        } else if (fur === 'muzzle' || fur === 'chin') {
          c = mix(warmTaupe, paleCream, 0.48 * fade(0.84, 0.89, y))
          const seam = fade(0.005, 0.001, x) * fade(0.845, 0.875, y) * fade(0.532, 0.558, z)
          const lip = fade(0.007, 0.002, abs(y - (0.845 + 0.32 * x * x))) * fade(0.495, 0.54, z) * fade(0.065, 0.032, x)
          c = mix(c, [20, 14, 16], max(seam, lip))
        } else if (fur === 'cheek') {
          c = mix(charcoal, warmTaupe, fade(0.82, 0.93, y + 0.02 * brush) * fade(0.27, 0.36, z))
        } else if (fur === 'crown') {
          c = darkSlate
        } else {
          const faceTone = fade(0.37, 0.48, z)
          c = mix(charcoal, warmTaupe, 0.68 * faceTone * fade(1.03, 0.86, y))
          const blazeW = 0.040 * fade(0.95, 1.05, y) + 0.009
          const blaze = fade(blazeW + 0.009, blazeW - 0.004, x) * fade(0.95, 1.00, y) * fade(0.36, 0.44, z)
          c = mix(c, darkSlate, 0.90 * blaze)
          const s1 = fade(0.011, 0.003, abs(y - (0.932 - 0.18 * (0.47 - z)))) * fade(0.47, 0.39, z) * fade(0.08, 0.125, x)
          const s2 = fade(0.010, 0.003, abs(y - (0.890 - 0.14 * (0.47 - z)))) * fade(0.48, 0.40, z) * fade(0.075, 0.120, x)
          c = mix(c, darkSlate, 0.84 * max(s1, s2))

          // Fierce narrow glowing yellow-green lynx eyes
          if (z > 0.445) {
            const q = x + 0.48 * (0.498 - z)
            const ex = (q - 0.068) / 0.040
            const ey = (y - 0.948 - 0.32 * (q - 0.068)) / 0.020
            const r = hypot(ex, ey)
            const liner = fade(1.36, 0.96, r)
            c = mix(c, [16, 12, 14], 0.94 * liner)
            if (r < 0.98 && y < 0.962 + 0.42 * (q - 0.052)) {
              const rim = fade(0.72, 0.98, r)
              const pupil = fade(0.54, 0.30, hypot(ex / 0.44, ey / 0.92))
              const dot = fade(0.24, 0.14, hypot(Math.sign(X) * ex + 0.28, ey - 0.34))
              const glint = fade(0.14, 0.06, hypot(Math.sign(X) * ex - 0.30, ey + 0.30))
              let ec = mix([144, 176, 28], [224, 238, 74], fade(0.45, -0.65, ey))
              ec = mix(ec, [14, 12, 12], max(rim, pupil))
              ec = mix(ec, [255, 255, 240], max(dot, glint))
              const glow = 0.24 * (1 - rim) * (1 - pupil)
              return {
                color: ec.map(v => (v / 255) ** 2.2),
                normal: n,
                roughness: 0.18,
                metallic: 0,
                emission: [glow * 0.82 + dot * 0.35, glow * 0.98 + dot * 0.35, glow * 0.15 + dot * 0.3]
              }
            }
          }
        }
      } else {
        const mottle = B.n3(12 * x, 10 * y, 12 * z)
        c = mix(charcoal, [88, 64, 54], 0.36 * fade(0.42, 0.72, mottle) * fade(0.30, 0.72, y))
        c = mix(c, darkSlate, 0.45 * fade(0.10, 0.02, x) * fade(0.64, 0.78, y))
        if (fur === 'paw') {
          c = mix(darkSlate, charcoal, 0.42 * fade(0.015, 0.090, y))
        }
      }

      const gap = field.sdf(X + 0.055 * n[0], y + 0.055 * n[1], z + 0.055 * n[2]) - distance
      shade *= 1 - 0.35 * fade(0.058, 0.002, gap)
      const light = 0.90 * shade * (1 + 0.85 * brush + 0.08 * grain + 0.06 * warp)
      return {
        color: c.map(v => min(1, max(0, v * light / 255)) ** 2.2),
        normal: n,
        roughness: min(1, max(0.15, roughness + 0.06 * grain)),
        metallic: 0,
        emission
      }
    }

    S.bake()
    const W = B.finish({ cam: { target: [0, 0.68, -0.06], dist: 3.6, pitch: 0.12, yaw: 0.5 } })
    for (const name in parts) parts[name].ids = tags[name]
    function pose(t, dt, pup) {
      const a = t * 2 * PI / 2.8
      pup.pose.head = { rot: [1.6 * sin(a), 3.4 * sin(a), 1.3 * sin(2 * a)] }
      pup.pose.tail = { rot: [3.5 * sin(2 * a), 12 * sin(a), 3 * cos(a)] }
      pup.pose.earL = { rot: [0, 0, -10 * (0.5 + 0.5 * sin(a)) ** 22] }
      pup.pose.earR = { rot: [0, 0, 9 * (0.5 + 0.5 * sin(a - 0.52)) ** 22] }
    }
    const puppet = K.puppet(W, { parts, pose })
    if (!mesh) return W
    const model = K.model.fromPuppet(mesh, puppet, { clips: [{ name: 'Idle', duration: 2.8, pose }] })
    const anchors = puppet.order.map(name => model.joints.findIndex(j => j.name === name))
    if (anchors.some(i => i < 0)) throw new Error('Missing Barklynx joint')
    model.joints = anchors.map(i => {
      const j = model.joints[i]
      return { ...j, parent: j.parent === null ? null : anchors.indexOf(j.parent) }
    })
    for (const frame of model.animations[0].frames) frame.matrices = anchors.map(i => frame.matrices[i])
    const weights = mesh.partTags.map(tag => [[puppet.order.indexOf(tag), 1]])
    const skin = K.procedural.geometry.modelSkin.blend(mesh, weights, weightZones, 8)
    if (model.joints.length !== 9 || skin.some(row => !row.length ||
      row.some(([i, w]) => i < 0 || i >= 9 || !Number.isFinite(w) || w < 0))) {
      throw new Error('Incomplete Barklynx skin')
    }
    model.meshes[0].weights = skin
    return model
  }
  return { id: 'barklynx', name: 'Barklynx', seed: 113, build: seed => build(seed), model: (seed, options = {}) => build(seed, options) }
}
