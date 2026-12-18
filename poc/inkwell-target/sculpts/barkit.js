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
  if (size < 0.97 * points.length) throw new Error('Disconnected Barkit part')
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

    joint('body', [0, 0.42, 0])
    joint('head', [0, 0.62, 0.215], 'body', 0.17)
    joint('tail', [0, 0.435, -0.275], 'body', 0.115)
    for (const s of [1, -1]) {
      const side = s > 0 ? 'L' : 'R'
      joint('ear' + side, [s * 0.095, 0.785, 0.245], 'head', 0.095)
      joint('legF' + side, [s * 0.125, 0.41, 0.165], 'body', 0.175)
      joint('legB' + side, [s * 0.125, 0.42, -0.19], 'body', 0.175)
    }

    let group = 0
    const coat = (fur, extra) => ({ r: [1, 2, 3, 4], fur, ...extra })
    function region(tag, s = 1, k = 0.022) {
      const opts = { tag, k, g: ++group, res: 0.02 }
      const mirror = ([x, y, z]) => [s * x, y, z]
      const ball = (p, r, fur) => S.ball(mirror(p), r, coat(fur), opts)
      const tube = (path, r, end, fur) => S.tube(path.map(mirror), r, end, coat(fur), opts)
      function lock(fur, r, ...path) {
        const pts = path.map(mirror), tip = pts.at(-1), base = pts.at(-2)
        tips.push({ tip, base, fur })
        const axis = K.V.norm(K.V.sub(tip, pts[0]))
        const length = K.V.dist(pts[0], tip)
        S.tube(pts, t => 0.007 + (r - 0.007) * (1 - t) * (1 + 0.45 * t), 0,
          coat(fur, { axis, length, tip }), { ...opts, g: ++group, k: min(k, 0.012) })
      }
      return { ball, tube, lock, mirror, opts }
    }

    // Compact sturdy lynx cub torso
    const trunk = region('body', 1, 0.048)
    trunk.ball([0, 0.425, -0.02], [0.136, 0.130, 0.270], 'coat')
    trunk.ball([0, 0.440, 0.132], [0.146, 0.158, 0.155], 'coat')
    trunk.ball([0, 0.432, -0.182], [0.136, 0.138, 0.148], 'coat')
    trunk.tube([[0, 0.470, 0.150], [0, 0.568, 0.205], [0, 0.648, 0.238]], 0.130, 0.104, 'coat')

    // Fluffy layered chest ruff (warm taupe V-bib down the sternum)
    const ruff = region('body', 1, 0.018)
    ruff.ball([0, 0.445, 0.242], [0.112, 0.118, 0.072], 'chest')
    ruff.lock('chest', 0.068, [0, 0.525, 0.268], [0, 0.425, 0.308], [0, 0.322, 0.285])
    ruff.lock('chest', 0.056, [0, 0.455, 0.292], [0, 0.355, 0.312], [0, 0.262, 0.278])
    for (const s of [-1, 1]) {
      const cr = region('body', s, 0.015)
      cr.lock('chest', 0.052, [0.052, 0.530, 0.265], [0.078, 0.445, 0.292], [0.062, 0.352, 0.284])
      cr.lock('chest', 0.044, [0.088, 0.520, 0.248], [0.112, 0.448, 0.262], [0.095, 0.376, 0.258])
      // Nape fur chevrons down back of neck
      cr.lock('coat', 0.042, [0.032, 0.675, 0.155], [0.052, 0.605, 0.122], [0.042, 0.545, 0.115])
    }

    // 3 overlapping emerald moss dorsal scales along upper back behind nape (proudly above spine!)
    const mossSpecs = [
      { z: 0.118, y: 0.585, w: 0.072, len: 0.095, r: 0.028 },
      { z: 0.040, y: 0.578, w: 0.092, len: 0.105, r: 0.032 },
      { z: -0.042, y: 0.562, w: 0.076, len: 0.098, r: 0.028 }
    ]
    for (const { z, y, w, len, r } of mossSpecs) {
      const m = region('body', 1, 0.005)
      // Central raised spine ridge of the moss scale
      m.lock('moss', r, [0, y + 0.018, z + 0.032], [0, y + 0.036, z - len * 0.42], [0, y + 0.026, z - len])
      for (const s of [-1, 1]) {
        const ms = region('body', s, 0.005)
        ms.lock('moss', r * 0.94,
          [0.016, y + 0.010, z + 0.022],
          [w * 0.62, y + 0.006, z - len * 0.34],
          [w, y - 0.018, z - len * 0.80])
        ms.lock('moss', r * 0.78,
          [0.010, y + 0.016, z - 0.004],
          [w * 0.48, y + 0.016, z - len * 0.55],
          [w * 0.62, y + 0.002, z - len * 0.98])
      }
    }

    // Head — round cub-like feline skull with lynx cheeks and short snout
    const skull = region('head', 1, 0.022)
    skull.ball([0, 0.700, 0.258], [0.142, 0.132, 0.144], 'face')
    skull.tube([[0, 0.688, 0.325], [0, 0.654, 0.392], [0, 0.642, 0.426]], 0.076, 0.042, 'face')
    skull.ball([0, 0.592, 0.376], [0.048, 0.029, 0.066], 'chin')
    region('head', 1, 0.008).ball([0, 0.640, 0.447], [0.032, 0.021, 0.022], 'nose')
    // Subtle crown tuft ridge
    skull.lock('crown', 0.034, [0, 0.805, 0.265], [0, 0.822, 0.215], [0, 0.798, 0.165])

    for (const s of [-1, 1]) {
      const side = s > 0 ? 'L' : 'R'
      const hd = region('head', s, 0.016)
      hd.ball([0.078, 0.674, 0.312], [0.070, 0.065, 0.075], 'face')
      hd.ball([0.031, 0.620, 0.408], [0.041, 0.033, 0.046], 'muzzle')
      // Brow ridge framing the intense lynx eyes
      hd.tube([[0.024, 0.728, 0.396], [0.074, 0.748, 0.375], [0.114, 0.736, 0.334]], 0.015, 0.019, 'brow')
      // Swept lynx cheek ruff tufts (3 layered points per side)
      hd.lock('cheek', 0.040, [0.098, 0.688, 0.298], [0.158, 0.676, 0.262], [0.204, 0.648, 0.212])
      hd.lock('cheek', 0.038, [0.092, 0.646, 0.312], [0.158, 0.622, 0.278], [0.198, 0.580, 0.232])
      hd.lock('cheek', 0.032, [0.074, 0.608, 0.304], [0.126, 0.578, 0.274], [0.152, 0.540, 0.244])
      hd.lock('coat', 0.034, [0.074, 0.735, 0.205], [0.118, 0.700, 0.168], [0.145, 0.642, 0.148])

      // Tall pointed tufted lynx ears (cub proportions)
      const ear = region('ear' + side, s, 0.012)
      const shell = S.tube(
        [[0.088, 0.782, 0.246], [0.126, 0.875, 0.236], [0.160, 0.965, 0.228]].map(ear.mirror),
        0.078, 0.012, coat('ear'), { hold: true })
      const inset = S.tube(
        [[0.102, 0.806, 0.298], [0.136, 0.902, 0.264]].map(ear.mirror),
        0.054, 0.022, coat('ear'), { hold: true })
      S.join('cut', shell, [inset], { ...ear.opts, k: 0.011, r: 0.004 })
      tips.push({ tip: ear.mirror([0.160, 0.965, 0.228]), base: ear.mirror([0.126, 0.875, 0.236]), fur: 'eartip' })
      // Iconic black lynx ear-tip tuft
      ear.lock('eartip', 0.019, [0.146, 0.926, 0.232], [0.164, 0.978, 0.226], [0.178, 1.022, 0.218])
      // Inner ear fluff tufts
      ear.lock('tuft', 0.022, [0.095, 0.790, 0.285], [0.122, 0.818, 0.284], [0.144, 0.855, 0.266])

      // Budding cedar-bark shoulder plates (solid faceted diamond-shield bark plate per shoulder)
      const bark = region('body', s, 0.006)
      bark.ball([0.166, 0.478, 0.164], [0.038, 0.056, 0.044], 'bark')
      bark.lock('bark', 0.034, [0.155, 0.445, 0.168], [0.180, 0.505, 0.172], [0.188, 0.562, 0.170])
      bark.lock('bark', 0.028, [0.155, 0.448, 0.142], [0.178, 0.496, 0.136], [0.184, 0.542, 0.132])
      bark.lock('bark', 0.028, [0.162, 0.468, 0.164], [0.174, 0.422, 0.165], [0.168, 0.382, 0.164])

      // Sturdy front & hind legs
      const front = 'legF' + side, back = 'legB' + side
      const arm = region(front, s, 0.026)
      arm.ball([0.122, 0.405, 0.160], [0.088, 0.132, 0.102], 'coat')
      arm.tube([[0.126, 0.392, 0.162], [0.132, 0.258, 0.156], [0.132, 0.090, 0.176]], 0.072, 0.052, 'coat')
      // Small elbow fur tuft at back of foreleg
      arm.lock('coat', 0.028, [0.140, 0.255, 0.132], [0.158, 0.285, 0.105], [0.166, 0.322, 0.086])

      // Thin bramble-vine front paw anklets hugging wrist snugly + tiny thorns
      const vine = region(front, s, 0.004)
      const coilPts = []
      for (let i = 0; i <= 18; i++) {
        const t = i / 18
        const ang = -0.7 + t * 2.25 * PI
        const vy = 0.130 + 0.092 * t
        const vr = 0.055 + 0.005 * t
        const cx = 0.132, cz = 0.169 - 0.008 * t
        coilPts.push([cx + vr * cos(ang), vy, cz + vr * sin(ang)])
      }
      vine.tube(coilPts, 0.011, 0.010, 'vine')
      // Small thorns & sprout leaflets on the bramble anklet
      vine.lock('vine', 0.011, [0.184, 0.200, 0.172], [0.205, 0.222, 0.160], [0.218, 0.242, 0.148])
      vine.lock('vine', 0.010, [0.174, 0.156, 0.208], [0.196, 0.166, 0.220], [0.208, 0.178, 0.228])
      vine.lock('vine', 0.010, [0.172, 0.180, 0.126], [0.192, 0.196, 0.108], [0.204, 0.210, 0.094])

      const thigh = region(back, s, 0.026)
      thigh.ball([0.118, 0.415, -0.195], [0.096, 0.142, 0.124], 'coat')
      thigh.tube([[0.124, 0.415, -0.205], [0.134, 0.302, -0.168], [0.138, 0.195, -0.252]], 0.094, 0.058, 'coat')
      thigh.tube([[0.138, 0.195, -0.252], [0.138, 0.088, -0.232]], 0.056, 0.048, 'coat')

      // Chunky 4-toed lynx paws with small claws
      for (const [tag, px, pz] of [[front, 0.132, 0.184], [back, 0.138, -0.224]]) {
        const foot = region(tag, s, 0.016)
        foot.ball([px, 0.048, pz], [0.078, 0.056, 0.078], 'paw')
        foot.tube([[px, 0.098, pz - 0.016], [px, 0.052, pz + 0.032]], 0.050, 0.055, 'paw')
        for (const i of [-1.5, -0.5, 0.5, 1.5]) {
          const toe = region(tag, s, 0.005)
          const tx = px + 0.036 * i, tz = pz + 0.078 - 0.018 * abs(i)
          toe.ball([tx, 0.034, tz], [0.023, 0.036, 0.040], 'paw')
          toe.lock('claw', 0.013, [tx, 0.035, tz + 0.024], [tx, 0.026, tz + 0.042], [tx, 0.009, tz + 0.056])
        }
      }
    }

    // Stubby lynx tail with clustered emerald sprout-leaf tip
    const tail = region('tail', 1, 0.018)
    tail.tube([[0, 0.440, -0.265], [0, 0.418, -0.335], [0, 0.420, -0.388]], 0.048, 0.032, 'coat')
    const sprout = region('tail', 1, 0.006)
    sprout.lock('sprout', 0.032, [0, 0.418, -0.378], [0, 0.436, -0.438], [0, 0.466, -0.492])
    for (const s of [-1, 1]) {
      const sp = region('tail', s, 0.006)
      sp.lock('sprout', 0.022, [0.010, 0.415, -0.382], [0.034, 0.422, -0.428], [0.046, 0.442, -0.466])
    }

    let field, mesh
    if (options) {
      field = S.modelSource().field
      const bounds = { min: [-0.30, -0.04, -0.55], max: [0.30, 1.12, 0.52] }
      const resolution = 0.0112
      const raw = connectedSurface(K.model.fromSdf((x, y, z) => {
        const d = max(-y, field.sdf(x, y, z))
        return d < 0 ? min(-0.0002, d) : max(0.0002, d)
      }, { bounds, resolution, method: 'tetrahedra', maxCells: 1100000 }))
      const { points, triangles, status } = K.procedural.geometry.simplifyQEM(
        { points: raw.points, triangles: raw.faces },
        { target: options.targetTriangles ?? 9000, minNormal: 0.18, maxPairs: 5500000 })
      if (status !== 'ok') throw new Error('Barkit reduction failed: ' + status)
      const topology = { points: points.map(p => p.slice()), faces: triangles, closed: true }
      mesh = K.model.fromSculpt(S, { name: 'Barkit', fur: false, bounds, resolution, topology })
      for (const { tip, base, fur } of tips) {
        const axis = K.V.norm(K.V.sub(tip, base))
        const reach = fur === 'claw' ? 0.007 : fur === 'eartip' ? 0.020 : fur === 'vine' ? 0.010 : 0.014
        for (const p of mesh.points) {
          const t = fade(reach * 1.9 + 0.007, 0.005, K.V.dist(p, tip))
          if (!t) continue
          const along = K.V.dot(K.V.sub(p, tip), axis)
          for (let i = 0; i < 3; i++) p[i] += t * (axis[i] * reach + 0.68 * (tip[i] + axis[i] * along - p[i]))
        }
      }
      for (const p of mesh.points) p[1] = max(0, p[1] - 0.008 * fade(0.04, 0.008, p[1]))
      mesh.sampleSurface = sampleSurface
    }

    function sampleSurface(p, n) {
      const [X, y, z] = p, x = abs(X)
      const { material, tag, distance } = field.surfaceAt(X, y, z)
      const { fur, axis, tip, length } = material
      const warp = B.n3(8 * X, 7 * y, 8 * z) - 0.5
      const u = x + 0.018 * sin(8 * y + 5 * z) + warp * 0.015
      const brush = strokes(B, u, y + 0.25 * z, z + 0.2 * y)
      const grain = B.n3(62 * u, 28 * y, 48 * z) - 0.5
      const high = fade(-0.7, 0.85, n[1] + 0.22 * n[2] + 0.5 * brush)

      const charcoal = mix([36, 29, 30], [74, 59, 54], high)
      const darkSlate = mix([26, 22, 25], [52, 44, 46], high)
      const warmTaupe = mix([72, 60, 56], [118, 102, 94], high)
      const paleCream = mix([126, 110, 100], [168, 150, 136], high)

      let c = charcoal, roughness = 0.78, emission = [0, 0, 0], shade = 1

      if (fur === 'bark') {
        const barkGrain = B.n3(42 * x, 14 * y, 42 * z) - 0.5
        const facet = fade(-0.4, 0.8, n[1] * 0.65 + n[2] * 0.35 + abs(n[0]) * 0.25)
        c = mix([64, 34, 26], [134, 78, 54], facet + 0.28 * barkGrain)
        const ridge = fade(0.55, 0.92, abs(n[0] * 0.6 + n[1] * 0.8))
        c = mix(c, [168, 106, 74], 0.34 * ridge)
        roughness = 0.84
      } else if (fur === 'moss' || fur === 'sprout') {
        const along = axis ? K.V.dot(axis, K.V.sub(p, tip)) : 0
        const t = length ? fade(-1, 0, along / length) : fade(-0.5, 0.8, n[1])
        c = mix([32, 66, 40], [104, 154, 68], 0.32 + 0.54 * t + 0.2 * high)
        if (fur === 'moss') {
          const midrib = fade(0.018, 0.002, x)
          c = mix(c, [142, 186, 92], 0.45 * midrib)
        }
        roughness = 0.66
      } else if (fur === 'vine') {
        c = mix([30, 62, 36], [92, 138, 62], fade(-0.5, 0.8, n[1] + 0.3 * n[2]))
        roughness = 0.68
      } else if (fur === 'chest') {
        const vGrad = fade(0.28, 0.54, y + 0.04 * brush)
        c = mix([68, 56, 52], [116, 100, 92], 0.30 + 0.50 * vGrad)
        const chev = fade(0.022, 0.003, abs(y - 0.40 - 0.55 * x + 0.02 * brush))
        c = mix(c, charcoal, 0.36 * chev)
      } else if (fur === 'claw') {
        c = mix([74, 58, 48], [142, 122, 100], fade(0.01, 0.036, y))
        roughness = 0.42
      } else if (tag.startsWith('ear')) {
        if (fur === 'eartip') {
          c = darkSlate
        } else if (fur === 'tuft') {
          c = warmTaupe
        } else {
          // Dark charcoal-black outer & upper tips, pale warm taupe inner ear
          const tipDark = fade(0.87, 0.965, y + 0.02 * brush)
          const inner = fade(0.24, 0.275, z) * fade(0.92, 0.80, y) * fade(0.055, 0.01, abs(x - 0.118 - 0.24 * (y - 0.81)))
          c = mix(charcoal, warmTaupe, 0.82 * inner)
          c = mix(c, darkSlate, tipDark)
        }
      } else if (tag === 'head') {
        if (fur === 'nose') {
          c = mix([38, 28, 30], [92, 66, 62], fade(0.625, 0.654, y))
          const nostril = fade(0.010, 0.004, hypot(x - 0.016, y - 0.637))
          c = mix(c, [18, 12, 14], nostril)
          roughness = 0.28
        } else if (fur === 'muzzle' || fur === 'chin') {
          c = mix(warmTaupe, paleCream, 0.45 * fade(0.60, 0.64, y))
          // Dark feline mouth seam & philtrum
          const seam = fade(0.004, 0.001, x) * fade(0.602, 0.628, y) * fade(0.425, 0.448, z)
          const lip = fade(0.006, 0.002, abs(y - (0.600 + 0.35 * x * x))) * fade(0.39, 0.43, z) * fade(0.06, 0.03, x)
          c = mix(c, [22, 16, 18], max(seam, lip))
        } else if (fur === 'cheek') {
          c = mix(charcoal, warmTaupe, fade(0.58, 0.68, y + 0.02 * brush) * fade(0.20, 0.28, z))
        } else if (fur === 'crown') {
          c = darkSlate
        } else {
          // Face shading: lighter warm taupe bridge & cheeks, dark forehead blaze, twin cheek stripes
          const faceTone = fade(0.29, 0.38, z)
          c = mix(charcoal, warmTaupe, 0.68 * faceTone * fade(0.76, 0.62, y))
          // Dark charcoal forehead diamond/triangle blaze
          const blazeW = 0.036 * fade(0.695, 0.79, y) + 0.008
          const blaze = fade(blazeW + 0.008, blazeW - 0.004, x) * fade(0.70, 0.74, y) * fade(0.28, 0.34, z)
          c = mix(c, darkSlate, 0.88 * blaze)
          // Twin dark lynx cheek stripes sweeping back from outer eye & mouth
          const s1 = fade(0.010, 0.003, abs(y - (0.678 - 0.18 * (0.37 - z)))) * fade(0.37, 0.31, z) * fade(0.08, 0.12, x)
          const s2 = fade(0.009, 0.003, abs(y - (0.642 - 0.14 * (0.37 - z)))) * fade(0.38, 0.32, z) * fade(0.075, 0.115, x)
          c = mix(c, darkSlate, 0.82 * max(s1, s2))

          // Intense glowing chartreuse-gold lynx eyes
          if (z > 0.345) {
            const q = x + 0.46 * (0.392 - z)
            const ex = (q - 0.064) / 0.038
            const ey = (y - 0.692 - 0.28 * (q - 0.064)) / 0.022
            const r = hypot(ex, ey)
            // Dark eyeliner & upper lid shadow
            const liner = fade(1.32, 0.96, r)
            c = mix(c, [18, 14, 16], 0.92 * liner)
            if (r < 0.98 && y < 0.708 + 0.38 * (q - 0.05)) {
              const rim = fade(0.72, 0.98, r)
              // Bold dark vertical cat slit pupil
              const pupil = fade(0.56, 0.32, hypot(ex / 0.46, ey / 0.92))
              const dot = fade(0.24, 0.14, hypot(Math.sign(X) * ex + 0.28, ey - 0.34))
              const glint = fade(0.14, 0.06, hypot(Math.sign(X) * ex - 0.30, ey + 0.30))
              let ec = mix([138, 166, 30], [218, 232, 74], fade(0.45, -0.65, ey))
              ec = mix(ec, [14, 12, 12], max(rim, pupil))
              ec = mix(ec, [255, 255, 240], max(dot, glint))
              const glow = 0.22 * (1 - rim) * (1 - pupil)
              return {
                color: ec.map(v => (v / 255) ** 2.2),
                normal: n,
                roughness: 0.18,
                metallic: 0,
                emission: [glow * 0.78 + dot * 0.35, glow * 0.95 + dot * 0.35, glow * 0.16 + dot * 0.3]
              }
            }
          }
        }
      } else {
        // Body, legs, paws, tail stalk: deep charcoal-mahogany with subtle mottled warm brown flanks & dark paws
        const mottle = B.n3(14 * x, 12 * y, 14 * z)
        c = mix(charcoal, [92, 68, 58], 0.38 * fade(0.42, 0.72, mottle) * fade(0.22, 0.50, y))
        // Darker dorsal spine shading
        c = mix(c, darkSlate, 0.42 * fade(0.09, 0.02, x) * fade(0.46, 0.55, y))
        if (fur === 'paw') {
          c = mix(darkSlate, charcoal, 0.45 * fade(0.015, 0.075, y))
        }
      }

      const gap = field.sdf(X + 0.05 * n[0], y + 0.05 * n[1], z + 0.05 * n[2]) - distance
      shade *= 1 - 0.34 * fade(0.052, 0.002, gap)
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
    for (const frame of model.animations[0].frames) frame.matrices = anchors.map(i => frame.matrices[i])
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
