const { fade, mix, strokes } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI } = Math

// Keep the main body AND intentional floating crescent rings (discard only tiny stray grid specks).
function keepMainComponents({ points, faces }, minVerts = 35) {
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
  const valid = new Set([...counts].filter(([, sz]) => sz >= minVerts).map(([r]) => r))
  if (!valid.size) throw new Error('Empty Fernwhisk surface')
  const kept = [], ids = points.map((p, i) => (valid.has(root(i)) ? kept.push(p) - 1 : -1))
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

    joint('body', [0, 0.72, 0])
    joint('head', [0, 1.10, 0.305], 'body', 0.165)
    joint('tail', [0, 0.76, -0.335], 'body', 0.115)
    for (const s of [1, -1]) {
      const side = s > 0 ? 'L' : 'R'
      joint('ear' + side, [s * 0.082, 1.245, 0.345], 'head', 0.085)
      joint('legF' + side, [s * 0.125, 0.68, 0.210], 'body', 0.18)
      joint('legB' + side, [s * 0.125, 0.71, -0.265], 'body', 0.18)
    }

    let group = 0
    const coat = (fur, extra) => ({ r: [1, 2, 3, 4], fur, ...extra })
    function region(tag, s = 1, k = 0.022) {
      const opts = { tag, k, g: ++group, res: 0.022 }
      const mirror = ([x, y, z]) => [s * x, y, z]
      const ball = (p, r, fur) => S.ball(mirror(p), r, coat(fur), opts)
      const tube = (path, r, end, fur) => S.tube(path.map(mirror), r, end, coat(fur), opts)
      function lock(fur, r, ...path) {
        const pts = path.map(mirror), tip = pts.at(-1), base = pts.at(-2)
        tips.push({ tip, base, fur })
        const axis = K.V.norm(K.V.sub(tip, pts[0]))
        const length = K.V.dist(pts[0], tip)
        S.tube(pts, t => 0.007 + (r - 0.007) * (1 - t) * (1 + 0.45 * t), 0,
          coat(fur, { axis, length, tip }), { ...opts, g: ++group, k: min(k, 0.011) })
      }
      return { ball, tube, lock, mirror, opts }
    }

    // Graceful slender fawn torso and elegant S-curved neck
    const trunk = region('body', 1, 0.048)
    trunk.ball([0, 0.745, -0.045], [0.122, 0.125, 0.315], 'body')
    trunk.ball([0, 0.725, 0.175], [0.135, 0.165, 0.160], 'body')
    trunk.ball([0, 0.765, -0.245], [0.130, 0.140, 0.155], 'body')
    // Slender graceful S-curved deer neck
    trunk.tube([
      [0, 0.775, 0.205],
      [0, 0.915, 0.265],
      [0, 1.055, 0.305],
      [0, 1.155, 0.335]
    ], t => 0.118 - 0.044 * t, 0, 'body')

    // Layered emerald leaf-petal mantle around chest, neck, shoulders & back
    const mantle = region('body', 1, 0.006)
    // Central downward-pointing emerald leaf-bib on lower chest (leaves pale ivory throat visible above!)
    mantle.lock('leaf', 0.056, [0, 0.815, 0.305], [0, 0.705, 0.345], [0, 0.585, 0.305])
    mantle.lock('leaf', 0.046, [0, 0.845, 0.300], [0, 0.755, 0.342], [0, 0.665, 0.325])

    // Overlapping dorsal leaf cascade descending the back of the neck and down the entire spine
    const neckLeaves = [
      { y: 1.145, z: 0.265, w: 0.056, len: 0.088, r: 0.022 },
      { y: 1.060, z: 0.238, w: 0.068, len: 0.095, r: 0.024 },
      { y: 0.975, z: 0.205, w: 0.082, len: 0.105, r: 0.026 },
      { y: 0.895, z: 0.168, w: 0.105, len: 0.115, r: 0.028 }
    ]
    for (const { y, z, w, len, r } of neckLeaves) {
      const nl = region('body', 1, 0.005)
      nl.lock('leaf', r, [0, y + 0.012, z], [0, y - len * 0.45, z - 0.036], [0, y - len, z - 0.046])
      for (const s of [-1, 1]) {
        const ns = region('body', s, 0.005)
        ns.lock('leaf', r * 0.88, [0.015, y + 0.006, z + 0.008], [w * 0.65, y - len * 0.42, z - 0.012], [w, y - len * 0.88, z - 0.024])
      }
    }

    const backLeaves = [
      { z: 0.145, y: 0.892, w: 0.145, len: 0.138, r: 0.034 },
      { z: 0.048, y: 0.892, w: 0.158, len: 0.144, r: 0.036 },
      { z: -0.052, y: 0.896, w: 0.160, len: 0.146, r: 0.036 },
      { z: -0.152, y: 0.902, w: 0.148, len: 0.142, r: 0.034 },
      { z: -0.248, y: 0.898, w: 0.116, len: 0.134, r: 0.030 }
    ]
    for (const { z, y, w, len, r } of backLeaves) {
      const bl = region('body', 1, 0.006)
      bl.lock('leaf', r * 1.08, [0, y + 0.018, z + 0.034], [0, y + 0.030, z - len * 0.46], [0, y + 0.012, z - len])
      for (const s of [-1, 1]) {
        const bs = region('body', s, 0.006)
        bs.lock('leaf', r * 0.96,
          [0.022, y + 0.010, z + 0.022],
          [w * 0.66, y - 0.018, z - len * 0.36],
          [w, y - 0.082, z - len * 0.84])
        bs.lock('leaf', r * 0.80,
          [0.016, y + 0.016, z - 0.005],
          [w * 0.48, y + 0.004, z - len * 0.54],
          [w * 0.68, y - 0.042, z - len * 0.98])
      }
    }

    // Refined delicate fawn head
    const skull = region('head', 1, 0.020)
    skull.ball([0, 1.185, 0.368], [0.106, 0.104, 0.124], 'face')
    skull.tube([[0, 1.168, 0.425], [0, 1.132, 0.502], [0, 1.116, 0.548]], 0.068, 0.029, 'face')
    skull.ball([0, 1.096, 0.500], [0.036, 0.024, 0.056], 'chin')
    region('head', 1, 0.006).ball([0, 1.118, 0.568], [0.021, 0.015, 0.016], 'nose')

    // Track fern antler & crescent spline centers for clean material painting
    const ribbonL = [], ribbonR = []

    for (const s of [-1, 1]) {
      const side = s > 0 ? 'L' : 'R'
      const hd = region('head', s, 0.016)
      hd.ball([0.054, 1.158, 0.415], [0.054, 0.052, 0.064], 'face')

      // Slender graceful pointed deer ears
      const ear = region('ear' + side, s, 0.011)
      const shell = S.tube(
        [[0.078, 1.242, 0.348], [0.158, 1.298, 0.326], [0.242, 1.368, 0.302]].map(ear.mirror),
        0.054, 0.009, coat('ear'), { hold: true })
      const inset = S.tube(
        [[0.095, 1.248, 0.382], [0.172, 1.308, 0.346]].map(ear.mirror),
        0.036, 0.015, coat('ear'), { hold: true })
      S.join('cut', shell, [inset], { ...ear.opts, k: 0.009, r: 0.004 })
      tips.push({ tip: ear.mirror([0.242, 1.368, 0.302]), base: ear.mirror([0.158, 1.298, 0.326]), fur: 'ear' })

      // Tall curled fiddlehead-fern antlers!
      const fern = region('head', s, 0.005)
      const stemPts = []
      // Rising sweeping fern rachis (0..1)
      for (let i = 0; i <= 14; i++) {
        const t = i / 14
        const fx = 0.048 + 0.135 * sin(t * 1.35) + 0.015 * t
        const fy = 1.258 + 0.305 * t
        const fz = 0.368 - 0.068 * t + 0.025 * sin(t * PI)
        stemPts.push([fx, fy, fz])
      }
      // Tight inward-curling fiddlehead spiral coil at the crown of each antler!
      const cx = 0.148, cy = 1.615, cz = 0.300
      for (let i = 1; i <= 18; i++) {
        const t = i / 18
        const ang = -0.35 + t * 1.92 * PI // curls up, over, inward, and tightly into the fiddlehead scroll!
        const rad = 0.088 * (1 - 0.62 * t)
        const sx = cx + rad * cos(ang)
        const sy = cy + rad * sin(ang)
        const sz = cz + 0.016 * sin(ang)
        stemPts.push([sx, sy, sz])
      }
      fern.tube(stemPts, t => 0.024 - 0.011 * t, 0, 'fern')
      // Paired serrated fern leaflets/pinnae along the rising antler stem
      for (let i = 2; i <= 12; i += 2) {
        const [px, py, pz] = stemPts[i]
        const sc = 0.9 + 0.25 * sin((i / 12) * PI)
        fern.lock('fern', 0.016 * sc, [px, py, pz], [px + 0.036 * sc, py + 0.026 * sc, pz + 0.014], [px + 0.064 * sc, py + 0.048 * sc, pz + 0.018])
        fern.lock('fern', 0.015 * sc, [px, py, pz], [px - 0.028 * sc, py + 0.028 * sc, pz + 0.012], [px - 0.050 * sc, py + 0.052 * sc, pz + 0.016])
      }
      // Tiny outer scroll leaflets along the fiddlehead curl
      for (const idx of [16, 19, 22]) {
        const [px, py, pz] = stemPts[idx]
        fern.lock('fern', 0.013, [px, py, pz], [px + 0.022, py + 0.024, pz], [px + 0.036, py + 0.038, pz])
      }

      // Lush shoulder-collar emerald leaf-petals (framing neck & flaring gracefully upward!)
      const collar = region('body', s, 0.005)
      // Dramatic upright flaring shoulder leaf blades (signature silhouette in Front, Side, and Back views!)
      collar.lock('leaf', 0.044, [0.115, 0.855, 0.240], [0.185, 0.965, 0.205], [0.215, 1.078, 0.165])
      collar.lock('leaf', 0.038, [0.102, 0.890, 0.268], [0.158, 0.985, 0.245], [0.175, 1.068, 0.220])
      collar.lock('leaf', 0.042, [0.122, 0.825, 0.185], [0.195, 0.910, 0.135], [0.225, 0.998, 0.088])
      // Sweeping overlapping front chest-collar leaves curving down into the sternum V
      collar.lock('leaf', 0.046, [0.118, 0.875, 0.275], [0.098, 0.775, 0.325], [0.048, 0.675, 0.335])
      collar.lock('leaf', 0.042, [0.138, 0.835, 0.242], [0.155, 0.735, 0.285], [0.120, 0.635, 0.292])
      collar.lock('leaf', 0.038, [0.135, 0.790, 0.192], [0.175, 0.700, 0.205], [0.168, 0.618, 0.185])
      // Flank mantle leaves draping gracefully over the hips/sides
      collar.lock('leaf', 0.042, [0.112, 0.835, -0.025], [0.168, 0.768, -0.105], [0.188, 0.685, -0.178])
      collar.lock('leaf', 0.040, [0.110, 0.825, -0.145], [0.165, 0.752, -0.225], [0.182, 0.665, -0.295])

      // FLOATING GLOWING AMETHYST-GOLD CRESCENT RINGS orbiting behind/outside shoulders!
      // Front view: brackets bowing outward; Side view: sweeping back & upward behind the shoulder.
      const ring = region('body', s, 0.004)
      const arcPts = []
      for (let i = 0; i <= 24; i++) {
        const t = i / 24
        const a = -0.95 + t * 2.95 // graceful crescent sweep
        const rx = 0.225 + 0.138 * sin(t * PI)
        const ry = 0.965 + 0.185 * sin(a)
        const rz = 0.045 - 0.145 * cos(a) + 0.08 * (1 - t)
        arcPts.push([rx, ry, rz])
      }
      // Thick luminous mid-arc tapering to sharp crescent horns at both ends!
      ring.tube(arcPts, t => 0.010 + 0.017 * sin(t * PI) ** 0.78, 0, 'crescent')

      // Slender graceful fawn legs with dark cloven hooves and delicate ankle tufts
      const front = 'legF' + side, back = 'legB' + side
      const arm = region(front, s, 0.024)
      arm.ball([0.118, 0.695, 0.205], [0.072, 0.145, 0.098], 'body')
      arm.tube([[0.122, 0.665, 0.208], [0.130, 0.375, 0.212], [0.134, 0.105, 0.232]], 0.062, 0.032, 'body')
      arm.ball([0.130, 0.375, 0.218], [0.044, 0.052, 0.046], 'body')
      // Delicate pointed fetlock tuft behind front ankle
      arm.lock('body', 0.022, [0.134, 0.175, 0.215], [0.136, 0.155, 0.188], [0.138, 0.132, 0.168])

      const thigh = region(back, s, 0.024)
      thigh.ball([0.115, 0.725, -0.258], [0.088, 0.165, 0.122], 'body')
      thigh.tube([[0.122, 0.700, -0.260], [0.132, 0.515, -0.192], [0.140, 0.315, -0.358]], 0.086, 0.044, 'body')
      thigh.ball([0.140, 0.315, -0.358], [0.046, 0.054, 0.048], 'body')
      thigh.tube([[0.140, 0.315, -0.358], [0.140, 0.105, -0.322]], 0.042, 0.032, 'body')
      thigh.lock('body', 0.022, [0.140, 0.175, -0.342], [0.142, 0.155, -0.368], [0.142, 0.132, -0.388])

      // Neat dark cloven hooves
      for (const [tag, hx, hz] of [[front, 0.134, 0.232], [back, 0.140, -0.322]]) {
        const hoof = region(tag, s, 0.010)
        hoof.ball([hx, 0.108, hz], [0.038, 0.040, 0.042], 'body')
        hoof.tube([[hx, 0.095, hz], [hx, 0.048, hz + 0.024]], 0.034, 0.044, 'hoof')
        for (const toe of [-1, 1]) {
          hoof.ball([hx + 0.018 * toe, 0.032, hz + 0.040], [0.024, 0.038, 0.048], 'hoof')
        }
      }

      // Bifurcated luminous teal-violet curled ribbon tails (one sweeping curled ribbon per side!)
      const rib = region('tail', s, 0.008)
      const rPts = []
      // Sweeping gracefully down and outward from rump, then curling into a luminous spiral tip!
      const rawR = [
        [0.012, 0.775, -0.328],
        [0.068, 0.705, -0.405],
        [0.145, 0.585, -0.495],
        [0.235, 0.470, -0.562],
        [0.315, 0.442, -0.595],
        [0.355, 0.495, -0.618],
        [0.340, 0.578, -0.625],
        [0.278, 0.608, -0.612],
        [0.242, 0.558, -0.596],
        [0.262, 0.515, -0.588]
      ]
      for (let i = 0; i < rawR.length - 1; i++) {
        for (let j = 0; j < 3; j++) {
          const t = j / 3
          rPts.push(mix(rawR[i], rawR[i + 1], t))
        }
      }
      rPts.push(rawR.at(-1))
      rib.tube(rPts, t => 0.032 * (1 - 0.48 * t) + 0.008 * sin(t * PI), 0, 'ribbon')
      if (s > 0) ribbonL.push(...rPts)
      else ribbonR.push(...rPts)
    }

    let field, mesh
    if (options) {
      field = S.modelSource().field
      const bounds = { min: [-0.46, -0.05, -0.72], max: [0.46, 1.78, 0.64] }
      const resolution = 0.0135
      const raw = keepMainComponents(K.model.fromSdf((x, y, z) => {
        let d = max(-y, field.sdf(x, y, z))
        // Crisp cloven hoof notch at ground level
        if (y < 0.065) {
          const front = z > 0
          const split = abs(abs(x) - (front ? 0.134 : 0.140))
          d = max(d, min(0.008 - split, 0.055 - y, z - (front ? 0.258 : -0.296)))
        }
        return d < 0 ? min(-0.0002, d) : max(0.0002, d)
      }, { bounds, resolution, method: 'tetrahedra', maxCells: 1400000 }), 35)
      const { points, triangles, status } = K.procedural.geometry.simplifyQEM(
        { points: raw.points, triangles: raw.faces },
        { target: options.targetTriangles ?? 9000, minNormal: 0.18, maxPairs: 6500000 })
      if (status !== 'ok') throw new Error('Fernwhisk reduction failed: ' + status)
      const topology = { points: points.map(p => p.slice()), faces: triangles, closed: true }
      mesh = K.model.fromSculpt(S, { name: 'Fernwhisk', fur: false, bounds, resolution, topology })
      for (const { tip, base, fur } of tips) {
        const axis = K.V.norm(K.V.sub(tip, base))
        const reach = fur === 'ear' ? 0.018 : fur === 'fern' ? 0.010 : 0.015
        for (const p of mesh.points) {
          const t = fade(reach * 1.8 + 0.007, 0.005, K.V.dist(p, tip))
          if (!t) continue
          const along = K.V.dot(K.V.sub(p, tip), axis)
          for (let i = 0; i < 3; i++) p[i] += t * (axis[i] * reach + 0.65 * (tip[i] + axis[i] * along - p[i]))
        }
      }
      for (const p of mesh.points) p[1] = max(0, p[1] - 0.010 * fade(0.048, 0.010, p[1]))
      mesh.sampleSurface = sampleSurface
    }

    function ribbonProgress(x, y, z) {
      let bestD = Infinity, bestI = 0
      for (let i = 0; i < ribbonL.length; i++) {
        const [rx, ry, rz] = ribbonL[i]
        const d = hypot(x - rx, y - ry, z - rz)
        if (d < bestD) { bestD = d; bestI = i }
      }
      return bestI / max(1, ribbonL.length - 1)
    }

    function sampleSurface(p, n) {
      const [X, y, z] = p, x = abs(X)
      const { material, tag, distance } = field.surfaceAt(X, y, z)
      const { fur, axis, tip, length } = material
      const warp = B.n3(7 * X, 6 * y, 7 * z) - 0.5
      const u = x + 0.016 * sin(7 * y + 5 * z) + warp * 0.014
      const brush = strokes(B, u, y + 0.25 * z, z + 0.2 * y)
      const grain = B.n3(56 * u, 24 * y, 44 * z) - 0.5
      const high = fade(-0.7, 0.85, n[1] + 0.22 * n[2] + 0.4 * brush)

      const mintJade = mix([124, 170, 144], [186, 218, 196], high)
      const ivory = mix([202, 212, 192], [238, 242, 224], high)
      let c = mintJade, roughness = 0.68, emission = [0, 0, 0], shade = 1

      if (fur === 'crescent') {
        // Luminous amethyst-violet & warm golden orbiting crescent rings (rich color without clipping to white!)
        const swirl = 0.5 + 0.5 * sin(24 * y + 18 * z + 5 * warp)
        const goldRim = max(fade(0.45, 0.90, abs(n[0])), fade(0.60, 0.90, swirl))
        c = mix([142, 72, 228], [218, 162, 252], 0.35 + 0.35 * high)
        c = mix(c, [248, 204, 86], 0.58 * goldRim)
        const emR = 0.36 + 0.30 * goldRim
        const emG = 0.16 + 0.30 * goldRim
        const emB = 0.56 - 0.34 * goldRim
        return {
          color: c.map(v => min(1, v / 255) ** 2.2),
          normal: n,
          roughness: 0.18,
          metallic: 0.1,
          emission: [emR, emG, emB]
        }
      } else if (fur === 'ribbon') {
        // Bifurcated luminous teal -> aqua -> amethyst-violet curled ribbon tails!
        const t = ribbonProgress(x, y, z)
        const teal = mix([38, 128, 122], [96, 206, 214], fade(0.0, 0.45, t))
        const violet = mix([144, 92, 232], [202, 146, 250], fade(0.55, 1.0, t))
        c = mix(teal, violet, fade(0.42, 0.85, t))
        const edge = fade(0.2, 0.85, abs(n[1]) + 0.3 * abs(n[2]))
        c = mix(c, [212, 242, 252], 0.22 * edge)
        const glow = 0.18 + 0.26 * t
        const vMix = fade(0.42, 0.85, t)
        emission = [
          glow * (0.12 + 0.58 * vMix),
          glow * (0.62 - 0.28 * vMix),
          glow * (0.66 + 0.20 * vMix)
        ]
        roughness = 0.28
        shade = 1.0
      } else if (fur === 'leaf') {
        // Layered emerald leaf-petal mantle with crisp lighter midrib & tips!
        const along = axis ? K.V.dot(axis, K.V.sub(p, tip)) : 0
        const t = length ? fade(-1, 0, along / length) : fade(-0.5, 0.8, n[1])
        c = mix([26, 72, 48], [108, 174, 96], 0.28 + 0.56 * t + 0.22 * high)
        // Bright celadon leaf edge / vein highlights
        const vein = fade(0.016, 0.002, abs(sin(22 * x + 14 * y)))
        c = mix(c, [156, 208, 128], 0.28 * vein + 0.18 * fade(0.6, 1.0, t))
        roughness = 0.58
      } else if (fur === 'fern') {
        // Tall curled fiddlehead-fern antlers in fresh forest-emerald
        const tipGrad = fade(1.26, 1.66, y)
        c = mix([32, 84, 52], [116, 182, 92], 0.32 + 0.52 * tipGrad + 0.22 * high)
        roughness = 0.54
      } else if (fur === 'hoof') {
        const split = abs(x - (z > 0 ? 0.134 : 0.140))
        c = mix([24, 34, 36], [56, 70, 68], fade(0.005, 0.036, split) * 0.7 + 0.3 * high)
        roughness = 0.34
      } else if (tag.startsWith('ear')) {
        const inner = fade(0.32, 0.358, z) * fade(0.048, 0.006, abs(y - 1.248 - 0.65 * (x - 0.08)))
        c = mix(mintJade, ivory, 0.85 * inner)
        // Subtle sage tip shading
        c = mix(c, [96, 148, 114], 0.38 * fade(0.18, 0.245, x))
      } else if (tag === 'head') {
        if (fur === 'nose') {
          c = mix([30, 44, 42], [68, 92, 84], fade(1.105, 1.132, y))
          roughness = 0.28
        } else {
          // Pale cream-jade fawn face
          c = mix(mintJade, ivory, 0.62 * fade(0.38, 0.52, z))
          // Subtle emerald crown fade behind ears
          c = mix(c, [66, 126, 84], 0.68 * fade(0.37, 0.30, z) * fade(1.18, 1.26, y))
          // Luminous amethyst-violet crescent forehead crest!
          if (z > 0.42 && y > 1.18) {
            const outerR = hypot(x / 0.028, (y - 1.218) / 0.030)
            const innerR = hypot(x / 0.023, (y - 1.228) / 0.024)
            const crescentMask = fade(1.12, 0.82, outerR) * fade(0.76, 1.05, innerR)
            if (crescentMask > 0.01) {
              c = mix(c, [192, 126, 252], crescentMask)
              emission = [
                emission[0] + 0.48 * crescentMask,
                emission[1] + 0.22 * crescentMask,
                emission[2] + 0.76 * crescentMask
              ]
            }
          }
          // Luminous amethyst-violet almond eyes!
          if (z > 0.405) {
            const q = x + 0.58 * (0.488 - z)
            const ex = (q - 0.056) / 0.036
            const ey = (y - 1.164 - 0.38 * (q - 0.056)) / 0.019
            const r = hypot(ex, ey)
            const lash = fade(1.32, 0.94, r)
            c = mix(c, [72, 34, 108], 0.88 * lash)
            if (r < 0.98) {
              const rim = fade(0.72, 0.98, r)
              const core = fade(0.68, 0.14, hypot(ex / 0.75, (ey + 0.05) / 0.78))
              const dot = fade(0.24, 0.12, hypot(Math.sign(X) * ex + 0.26, ey - 0.28))
              let ec = mix([144, 74, 224], [228, 182, 255], core)
              ec = mix(ec, [68, 30, 102], rim)
              ec = mix(ec, [255, 248, 255], max(dot, core * 0.55))
              const glow = 0.55 * (1 - rim)
              return {
                color: ec.map(v => (v / 255) ** 2.2),
                normal: n,
                roughness: 0.16,
                metallic: 0,
                emission: [glow * 0.72 + dot * 0.3, glow * 0.36 + dot * 0.3, glow * 0.98 + dot * 0.3]
              }
            }
          }
        }
      } else {
        // Pale mint-jade body with cream-ivory throat/chest & subtle lilac shoulder crescent marks
        const throat = fade(0.11, 0.03, x) * fade(0.24, 0.31, z) * fade(0.78, 0.96, y)
        const belly = fade(0.68, 0.56, y) * fade(0.11, 0.03, x)
        c = mix(mintJade, ivory, max(0.85 * throat, 0.45 * belly))
        // Subtle darker celadon shading on lower legs toward hooves
        c = mix(c, [118, 162, 138], 0.42 * fade(0.32, 0.09, y))
        // Subtle amethyst-lavender crescent spirit marking on each pale-jade shoulder
        if (z > 0.10 && z < 0.28 && y > 0.58 && y < 0.78 && x > 0.10) {
          const sr1 = hypot((z - 0.195) / 0.032, (y - 0.685) / 0.032)
          const sr2 = hypot((z - 0.186) / 0.026, (y - 0.692) / 0.026)
          const mark = fade(1.1, 0.8, sr1) * fade(0.75, 1.05, sr2)
          c = mix(c, [186, 148, 238], 0.72 * mark)
          emission = [0.22 * mark, 0.10 * mark, 0.36 * mark]
        }
      }

      const gap = field.sdf(X + 0.05 * n[0], y + 0.05 * n[1], z + 0.05 * n[2]) - distance
      shade *= 1 - 0.30 * fade(0.055, 0.002, gap)
      const light = 0.92 * shade * (1 + 0.65 * brush + 0.06 * grain + 0.05 * warp)
      return {
        color: c.map(v => min(1, max(0, v * light / 255)) ** 2.2),
        normal: n,
        roughness: min(1, max(0.15, roughness + 0.05 * grain)),
        metallic: 0,
        emission
      }
    }

    S.bake()
    const W = B.finish({ cam: { target: [0, 0.86, -0.04], dist: 4.1, pitch: 0.12, yaw: 0.48 } })
    for (const name in parts) parts[name].ids = tags[name]
    function pose(t, dt, pup) {
      const a = t * 2 * PI / 3.0
      pup.pose.head = { rot: [1.8 * sin(a), 3.8 * cos(a), 1.4 * sin(a)] }
      pup.pose.tail = { rot: [4.5 * sin(2 * a), 8.5 * sin(a), 2.5 * cos(a)] }
      pup.pose.earL = { rot: [0, 0, -7 * (0.5 + 0.5 * sin(a)) ** 18] }
      pup.pose.earR = { rot: [0, 0, 6 * (0.5 + 0.5 * sin(a - 0.45)) ** 18] }
    }
    const puppet = K.puppet(W, { parts, pose })
    if (!mesh) return W
    const model = K.model.fromPuppet(mesh, puppet, { clips: [{ name: 'Idle', duration: 3.0, pose }] })
    const anchors = puppet.order.map(name => model.joints.findIndex(j => j.name === name))
    if (anchors.some(i => i < 0)) throw new Error('Missing Fernwhisk joint')
    model.joints = anchors.map(i => {
      const j = model.joints[i]
      return { ...j, parent: j.parent === null ? null : anchors.indexOf(j.parent) }
    })
    for (const frame of model.animations[0].frames) frame.matrices = anchors.map(i => frame.matrices[i])
    const weights = mesh.partTags.map(tag => [[puppet.order.indexOf(tag), 1]])
    const skin = K.procedural.geometry.modelSkin.blend(mesh, weights, weightZones, 8)
    if (model.joints.length !== 9 || skin.some(row => !row.length ||
      row.some(([i, w]) => i < 0 || i >= 9 || !Number.isFinite(w) || w < 0))) {
      throw new Error('Incomplete Fernwhisk skin')
    }
    model.meshes[0].weights = skin
    return model
  }
  return { id: 'fernwhisk', name: 'Fernwhisk', seed: 127, build: seed => build(seed), model: (seed, options = {}) => build(seed, options) }
}
