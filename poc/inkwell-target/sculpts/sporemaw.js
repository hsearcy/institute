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
  if (size < 0.98 * points.length) throw new Error('Detached Sporemaw part')
  const kept = []
  const ids = points.map((p, i) => (root(i) === main ? kept.push(p) - 1 : -1))
  return { points: kept, faces: faces.filter(f => ids[f[0]] >= 0).map(f => f.map(i => ids[i])), closed: true }
}

// Fierce narrowed glowing acid-lime predator eyes under angular brow ridge
function eye(X, y, z) {
  const u = (0.82 * (abs(X) - 0.132) - 0.57 * (z - 0.665)) / 0.068
  const v = (y - 0.858) / 0.044
  const r = hypot(u, v)
  if (r > 1.15) return
  const lid = fade(0.52, 0.25, v - 0.48 * u)
  if (lid < 0.02) return
  const pupil = hypot((u + 0.05) / 0.24, (v - 0.01) / 0.68)
  const rim = fade(0.82, 1.06, r)
  let c = mix([152, 232, 32], [244, 255, 118], fade(0.45, -0.7, v))
  c = mix(c, [42, 78, 16], rim * 0.85)
  c = mix(c, [20, 12, 24], fade(0.94, 1.12, r))
  c = mix(c, [14, 18, 12], fade(1.04, 0.78, pupil))
  const dx = sign(X) * u
  const glint = fade(0.24, 0.12, hypot(dx + 0.22, v - 0.16))
  c = mix(c, [255, 255, 235], glint * lid)
  const glow = lid * (1 - fade(1.0, 0.76, pupil)) * (1 - rim * 0.65)
  return {
    color: c.map(a => (a / 255) ** 2.2),
    metallic: 0,
    roughness: 0.18,
    emission: [0.44 * glow + 0.28 * glint, 0.78 * glow + 0.28 * glint, 0.1 * glow + 0.2 * glint]
  }
}

module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const V = K.V

  function build(seed, options) {
    const B = makeBuilder(seed)
    const S = K.sculpt(makeSculpt(B))
    const tags = K.deform.tags(S)
    const coat = { r: [1, 2, 3, 4] }
    const res = 0.028
    const ball = (tag, p, r, k = 0.036) => S.ball(p, r, coat, { tag, k, res })
    const sweep = (tag, p, r, end, k = 0.024) => S.tube(p, r, end, coat, { tag, k, res })

    const parts = {}
    const weightZones = []
    function joint(name, pivot, parent, radius) {
      parts[name] = { pivot, parent, slices: 1 }
      if (parent) weightZones.push({ a: parent, b: name, center: pivot, radius })
    }

    // Exact 7-joint quadruped rig
    joint('body', [0, 0.58, 0])
    joint('head', [0, 0.78, 0.36], 'body', 0.28)
    joint('tail', [0, 0.55, -0.45], 'body', 0.16)
    for (const s of [1, -1]) {
      const side = s > 0 ? 'L' : 'R'
      joint('legF' + side, [s * 0.255, 0.59, 0.22], 'body', 0.24)
      joint('legB' + side, [s * 0.22, 0.53, -0.31], 'body', 0.22)
    }

    // Ragged serrated leaf blade for Sporemaw's wide fierce mane
    function leafBlade(tag, base, tip, normal, width, depth, arch = 0.042, teeth = 24) {
      const axis = V.sub(tip, base)
      const length = V.len(axis)
      const v = V.norm(axis)
      const u = V.norm(V.cross(v, normal))
      const w = V.cross(u, v)
      const center = V.mad(mix(base, tip, 0.5), w, arch * 0.35)
      const rad = hypot(length * 0.56, width * 1.15, depth + abs(arch))
      const frame = { base, u, v, w, width, depth, length, arch }
      const shape = S.ball(center, rad, { ...coat, leaf: frame }, { tag, k: 0.01, res: 0.025 })
      shape.sd = (X, Y, Z) => {
        const dx = X - base[0], dy = Y - base[1], dz = Z - base[2]
        const t = (v[0] * dx + v[1] * dy + v[2] * dz) / length
        const q = (u[0] * dx + u[1] * dy + u[2] * dz) / width
        const h = w[0] * dx + w[1] * dy + w[2] * dz - arch * 4 * t * (1 - t)
        const lat = abs(q)
        const serrate = 0.12 * sin(t * teeth) * fade(0.14, 0.35, t) * fade(0.96, 0.74, t)
        const env = (0.34 + 0.94 * sin(PI * min(1, max(0, pow(max(0, t), 0.68))))) * (1 - 0.22 * t) + serrate
        const thick = depth * (0.45 + 0.62 * (1 - t * 0.78)) * max(0.26, 1 - 0.45 * lat)
        return max(-t * length, (t - 1) * length, width * (lat - env), abs(h) - thick)
      }
      return shape
    }

    // === LEAN MUSCULAR PREDATOR BODY (HUNCHED SHOULDERS -> TUCKED WAIST) ===
    // High powerful shoulder & ribcage hump
    ball('body', [0, 0.68, 0.17], [0.295, 0.275, 0.27], 0.06)
    ball('body', [0, 0.61, -0.06], [0.245, 0.215, 0.31], 0.055)
    // Tucked narrow waist & strong sloping pelvis
    ball('body', [0, 0.55, -0.32], [0.215, 0.195, 0.22], 0.05)
    // Broad deep sternum chest & thick muscular neck
    ball('body', [0, 0.48, 0.28], [0.21, 0.165, 0.17], 0.045)
    sweep('body', [[0, 0.66, 0.24], [0, 0.79, 0.39]], 0.215, 0.195, 0.05)

    // Central spinal row of dark armored osteoderm ridges (from shoulders to rump)
    const spinePts = [
      [0, 0.93, 0.16, 0.055],
      [0, 0.89, 0.02, 0.052],
      [0, 0.82, -0.11, 0.048],
      [0, 0.75, -0.23, 0.044],
      [0, 0.68, -0.34, 0.04],
      [0, 0.61, -0.44, 0.036]
    ]
    for (const [sx, sy, sz, sr] of spinePts) {
      ball('spine', [sx, sy, sz], [sr * 0.85, sr * 0.95, sr * 1.15], 0.01)
      sweep('spine', [[sx, sy, sz], [sx, sy + sr * 0.95, sz - sr * 0.7]], sr * 0.5, 0.008, 0.006)
    }

    // === 4 POWERFUL ARMORED LEGS WITH BARK GAUNTLETS, SPURS & BIG CLAWS ===
    for (const s of [1, -1]) {
      const side = s > 0 ? 'L' : 'R'
      const front = 'legF' + side
      const back = 'legB' + side

      // Massive armored shoulder pauldron + bark shoulder thorns
      ball(front, [s * 0.295, 0.635, 0.21], [0.145, 0.17, 0.16], 0.038)
      sweep('hornF' + side, [[s * 0.37, 0.73, 0.21], [s * 0.43, 0.81, 0.17]], 0.03, 0.008, 0.006)
      sweep('hornF' + side, [[s * 0.40, 0.63, 0.25], [s * 0.46, 0.66, 0.26]], 0.024, 0.007, 0.006)
      // Glowing violet shoulder pod on pauldron
      ball('podF' + side, [s * 0.415, 0.64, 0.175], [0.042, 0.046, 0.048], 0.008)

      // Long muscular foreleg sloping forward into heavy bark-armored forearm
      sweep(front, [
        [s * 0.305, 0.56, 0.205],
        [s * 0.315, 0.35, 0.26],
        [s * 0.31, 0.115, 0.34]
      ], t => 0.118 - 0.04 * t, 0, 0.026)
      // Gnarled bark forearm bracer + sharp elbow spur pointing up & back
      sweep(front, [
        [s * 0.335, 0.37, 0.245],
        [s * 0.375, 0.435, 0.165],
        [s * 0.405, 0.495, 0.11]
      ], 0.044, 0.01, 0.01)
      sweep(front, [
        [s * 0.34, 0.25, 0.29],
        [s * 0.38, 0.31, 0.22]
      ], 0.036, 0.009, 0.008)

      // Broad front paw + 3 big curved ivory claws
      ball(front, [s * 0.31, 0.072, 0.375], [0.11, 0.068, 0.118], 0.018)
      for (const i of [-1, 0, 1]) {
        const cx = s * 0.31 + i * 0.066
        const cz = 0.445 - 0.016 * abs(i)
        ball(front, [cx, 0.052, cz], [0.036, 0.044, 0.056], 0.01)
        sweep('clawF' + side, [
          [cx, 0.05, cz + 0.032],
          [cx + i * 0.014, 0.036, cz + 0.095],
          [cx + i * 0.02, 0.014, cz + 0.125]
        ], 0.024, 0.006, 0.004)
      }

      // Strong hind haunch, thigh spore pod, angular hock & clawed hind paw
      ball(back, [s * 0.235, 0.51, -0.32], [0.135, 0.185, 0.175], 0.04)
      ball('podB' + side, [s * 0.345, 0.47, -0.32], [0.036, 0.048, 0.042], 0.008)
      sweep(back, [
        [s * 0.245, 0.46, -0.295],
        [s * 0.265, 0.295, -0.45],
        [s * 0.255, 0.11, -0.395]
      ], t => 0.105 - 0.038 * t, 0, 0.024)
      // Back paw + 3 ivory claws
      ball(back, [s * 0.255, 0.066, -0.365], [0.096, 0.062, 0.108], 0.016)
      for (const i of [-1, 0, 1]) {
        const cx = s * 0.255 + i * 0.056
        const cz = -0.30 - 0.014 * abs(i)
        ball(back, [cx, 0.046, cz], [0.032, 0.038, 0.048], 0.009)
        sweep('clawB' + side, [
          [cx, 0.044, cz + 0.028],
          [cx + i * 0.012, 0.03, cz + 0.078],
          [cx + i * 0.016, 0.012, cz + 0.102]
        ], 0.021, 0.005, 0.004)
      }
    }

    // === WIDE RAGGED MULTI-LAYERED CRIMSON-EDGED LEAF MANE ===
    // Center tall jagged crown leaf
    leafBlade('leaf', [0, 0.90, 0.40], [0, 1.40, 0.22], [0, 0.35, 1], 0.165, 0.028, 0.038, 22)
    for (const s of [1, -1]) {
      // Upper-diagonal jagged leaves (outer layer)
      leafBlade('leaf',
        [s * 0.13, 0.88, 0.38],
        [s * 0.37, 1.25, 0.18],
        [s * 0.22, 0.36, 1], 0.15, 0.026, 0.038, 24)
      // Broad sweeping lateral mane leaves (widest silhouette!)
      leafBlade('leaf',
        [s * 0.18, 0.80, 0.41],
        [s * 0.56, 0.96, 0.24],
        [s * 0.3, 0.18, 1], 0.155, 0.026, 0.04, 24)
      // Mid-lower diagonal collar leaves framing cheeks & shoulders
      leafBlade('leaf',
        [s * 0.19, 0.71, 0.43],
        [s * 0.48, 0.61, 0.33],
        [s * 0.38, -0.1, 1], 0.13, 0.024, 0.032, 22)
      // Lower chest/neck crimson-tipped leaves draping under throat
      leafBlade('leaf',
        [s * 0.13, 0.62, 0.46],
        [s * 0.28, 0.41, 0.45],
        [s * 0.28, -0.25, 1], 0.095, 0.022, 0.022, 18)
      // Secondary inner jagged cheek ruff leaves
      leafBlade('leaf',
        [s * 0.10, 0.59, 0.49],
        [s * 0.14, 0.42, 0.53],
        [s * 0.15, -0.3, 1], 0.068, 0.018, 0.015, 16)
    }

    // === FIERCE PREDATORY HEAD & MASSIVE ROARING THORNY JAW ===
    const cranium = S.ball([0, 0.84, 0.49], [0.23, 0.205, 0.24], coat, { hold: true })
    const upperSnout = S.ball([0, 0.82, 0.72], [0.17, 0.115, 0.21], coat, { hold: true })
    const upperHead = S.join('union', cranium, upperSnout, { k: 0.042, hold: true })
    // Deep roaring jaw cavity cut out
    const cavA = S.ball([0, 0.66, 0.74], [0.15, 0.135, 0.19], coat, { hold: true })
    const cavB = S.ball([0, 0.70, 0.62], [0.135, 0.115, 0.13], coat, { hold: true })
    const mouthCut = S.join('union', cavA, cavB, { k: 0.03, hold: true })
    S.join('cut', upperHead, mouthCut, { tag: 'head', k: 0.022, r: 0.012, res })

    // Jagged dark-plum dorsal head crest plates
    sweep('head', [[0, 0.99, 0.54], [0, 1.11, 0.46]], 0.055, 0.012, 0.012)
    sweep('head', [[0, 0.95, 0.64], [0, 1.03, 0.58]], 0.045, 0.012, 0.012)
    // Snout tip & wide nostril bridge
    ball('snout', [0, 0.815, 0.865], [0.125, 0.072, 0.095], 0.022)
    for (const s of [1, -1]) {
      ball('snout', [s * 0.05, 0.825, 0.925], [0.032, 0.026, 0.026], 0.008)
      // Sharp angular mossy-green brow armor plates
      sweep('brow', [
        [s * 0.04, 0.87, 0.78],
        [s * 0.125, 0.935, 0.71],
        [s * 0.215, 0.92, 0.59]
      ], 0.048, 0.032, 0.016)
      // Swept-back fierce pointed ears
      sweep('head', [
        [s * 0.165, 0.96, 0.47],
        [s * 0.245, 1.075, 0.41],
        [s * 0.29, 1.135, 0.36]
      ], t => 0.012 + 0.052 * (1 - t * 0.86), 0, 0.012)
      // Shaggy pale-sage cheek/jaw beard tufts
      sweep('beard', [[s * 0.17, 0.72, 0.57], [s * 0.25, 0.65, 0.51]], 0.048, 0.012, 0.01)
      sweep('beard', [[s * 0.15, 0.66, 0.62], [s * 0.22, 0.56, 0.58]], 0.042, 0.01, 0.01)
    }

    // Wide roaring lower jaw + spiky chin beard
    sweep('jaw', [
      [-0.17, 0.695, 0.56],
      [-0.135, 0.565, 0.72],
      [0, 0.53, 0.815],
      [0.135, 0.565, 0.72],
      [0.17, 0.695, 0.56]
    ], 0.054, 0.054, 0.018)
    ball('jaw', [0, 0.535, 0.725], [0.125, 0.052, 0.11], 0.022)
    sweep('beard', [[0, 0.52, 0.79], [0, 0.43, 0.81]], 0.038, 0.01, 0.01)

    // Glowing acid-lime roaring throat & curled tongue tucked inside roaring jaw
    ball('mouth', [0, 0.685, 0.605], [0.13, 0.105, 0.098], 0.018)
    sweep('tongue', [
      [0, 0.645, 0.615],
      [0, 0.605, 0.705],
      [0, 0.59, 0.77]
    ], t => 0.05 - 0.022 * t, 0, 0.012)

    // Massive curved ivory fangs & serrated predator teeth!
    for (const s of [1, -1]) {
      // Huge upper saber canines
      sweep('tooth', [
        [s * 0.082, 0.772, 0.88],
        [s * 0.084, 0.658, 0.896]
      ], 0.026, 0.005, 0.003)
      // Upper mid fangs
      sweep('tooth', [
        [s * 0.125, 0.76, 0.805],
        [s * 0.126, 0.692, 0.812]
      ], 0.02, 0.005, 0.003)
      // Upper rear fangs
      sweep('tooth', [
        [s * 0.145, 0.75, 0.725],
        [s * 0.145, 0.698, 0.728]
      ], 0.017, 0.005, 0.003)
      // Upper front incisors
      sweep('tooth', [
        [s * 0.032, 0.768, 0.918],
        [s * 0.032, 0.716, 0.922]
      ], 0.015, 0.005, 0.003)

      // Prominent upward-curving lower fangs standing proud in front of glowing throat
      sweep('tooth', [
        [s * 0.072, 0.562, 0.806],
        [s * 0.075, 0.654, 0.822]
      ], 0.023, 0.005, 0.003)
      // Lower central incisors
      sweep('tooth', [
        [s * 0.026, 0.556, 0.822],
        [s * 0.026, 0.605, 0.828]
      ], 0.014, 0.005, 0.003)
      // Lower side teeth
      sweep('tooth', [
        [s * 0.118, 0.585, 0.735],
        [s * 0.119, 0.642, 0.742]
      ], 0.018, 0.005, 0.003)
      sweep('tooth', [
        [s * 0.142, 0.615, 0.665],
        [s * 0.142, 0.658, 0.668]
      ], 0.015, 0.005, 0.003)
    }

    // === GLOWING VIOLET SPORE POD CLUSTERS STUDDING SHOULDERS & BACK ===
    for (const s of [1, -1]) {
      const backPods = [
        { p: [s * 0.155, 0.865, 0.15], r: [0.095, 0.088, 0.105] },  // Big upper shoulder pod
        { p: [s * 0.22, 0.775, 0.045], r: [0.074, 0.068, 0.078] },  // Outer flank shoulder pod
        { p: [s * 0.125, 0.77, -0.075], r: [0.068, 0.06, 0.072] },  // Mid-back pod
        { p: [s * 0.105, 0.685, -0.21], r: [0.052, 0.046, 0.054] }  // Lower-back pod
      ]
      for (const pod of backPods) {
        ball('body', [pod.p[0], pod.p[1] - 0.02, pod.p[2]], [pod.r[0] * 1.14, pod.r[1] * 0.72, pod.r[2] * 1.14], 0.018)
        ball('pod', pod.p, pod.r, 0.009)
      }
    }

    // === LONG SINUOUS THORNY VINE TAIL WITH GLOWING PURPLE SPORE BULB ===
    const tailPts = [
      [0, 0.555, -0.42],
      [0, 0.50, -0.56],
      [0, 0.40, -0.68],
      [0, 0.285, -0.78],
      [0, 0.235, -0.89],
      [0, 0.28, -0.99],
      [0, 0.415, -1.035],
      [0, 0.565, -1.015]
    ]
    sweep('tail', tailPts, t => 0.068 - 0.036 * t, 0, 0.02)
    // Sharp vine thorns along the tail curve
    const thorns = [
      [[0, 0.51, -0.56], [0, 0.57, -0.60]],
      [[0, 0.41, -0.68], [0, 0.46, -0.73]],
      [[0, 0.29, -0.78], [0, 0.34, -0.84]],
      [[0, 0.22, -0.90], [0, 0.16, -0.95]],
      [[0, 0.34, -1.02], [0, 0.33, -1.09]]
    ]
    for (const [a, b] of thorns) {
      sweep('tail', [a, b], 0.02, 0.005, 0.004)
    }
    // Glowing purple lotus spore bulb at tail tip cupped by sepals
    ball('tail', [0, 0.575, -1.015], [0.056, 0.038, 0.056], 0.01)
    ball('tailbud', [0, 0.655, -1.01], [0.072, 0.095, 0.072], 0.01)
    sweep('tailbud', [[0, 0.695, -1.01], [0, 0.785, -0.995]], 0.044, 0.008, 0.008)
    for (const s of [1, -1]) {
      sweep('tailbud', [[s * 0.03, 0.635, -1.01], [s * 0.075, 0.715, -1.005]], 0.026, 0.007, 0.006)
    }

    // === SURFACE PAINTING ===
    const barkDark = [50, 36, 28]
    const barkMid = [92, 68, 50]
    const mossDark = [40, 72, 36]
    const mossBright = [82, 118, 54]
    const bellyTan = [138, 124, 96]
    const plumDark = [46, 26, 56]
    const plumMid = [82, 48, 96]
    const crimson = [152, 34, 30]
    const crimsonTip = [106, 18, 22]
    const ivory = [242, 230, 196]

    function sampleSurface(p, n) {
      const [X, y, z] = p
      const x = abs(X)
      const { material, tag, distance } = field.surfaceAt(X, y, z)
      const wash = B.n3(5.5 * X, 5 * y, 5 * z) - 0.5
      const barkGrain = B.n3(14 * X, 9 * y + 3.5 * wash, 12 * z) - 0.5
      const mossPatch = B.n3(4.2 * X + 1.1, 4.2 * y - 0.5, 4.2 * z + 1.7)
      const brush = strokes(B, x * 0.8 + 0.03 * wash, y * 0.8, z * 0.8)
      let c = barkMid
      let roughness = 0.78
      let emission = [0, 0, 0]

      if (tag === 'leaf') {
        const lf = material && material.leaf
        let t = 0.5, q = 0
        if (lf) {
          const dx = X - lf.base[0], dy = y - lf.base[1], dz = z - lf.base[2]
          t = (lf.v[0] * dx + lf.v[1] * dy + lf.v[2] * dz) / lf.length
          q = (lf.u[0] * dx + lf.u[1] * dy + lf.u[2] * dz) / lf.width
        }
        const green = mix([38, 74, 38], [90, 128, 56], fade(0.06, 0.62, t + 0.14 * wash))
        const edgeRed = fade(0.58, 0.92, t + 0.36 * abs(q) + 0.08 * wash)
        c = mix(green, mix(crimson, crimsonTip, fade(0.76, 1.02, t)), edgeRed)
        const midrib = fade(0.085, 0.015, abs(q)) * fade(0.94, 0.12, t)
        const veins = fade(0.75, 0.98, cos((t * 24 - abs(q) * 14) * PI * 0.5)) * fade(0.14, 0.38, abs(q)) * fade(0.88, 0.45, t)
        c = mix(c, [156, 172, 92], 0.44 * midrib + 0.16 * veins)
        roughness = 0.56
      } else if (tag === 'pod' || tag === 'tailbud' || tag.startsWith('podF') || tag.startsWith('podB')) {
        const up = fade(-0.2, 0.85, n[1] + 0.2 * wash)
        const spots = fade(0.66, 0.78, B.n3(24 * X, 24 * y, 24 * z))
        c = mix([102, 24, 176], [204, 106, 246], up)
        c = mix(c, [246, 198, 255], 0.48 * spots)
        roughness = 0.25
        const g = 0.38 + 0.35 * up + 0.22 * spots
        emission = [0.44 * g, 0.11 * g, 0.7 * g]
      } else if (tag === 'mouth' || tag === 'tongue') {
        const bright = tag === 'tongue' ? fade(0.62, 0.86, z) : fade(0.54, 0.7, z)
        c = mix([106, 196, 22], [224, 255, 78], 0.38 + 0.62 * bright + 0.14 * wash)
        if (tag === 'tongue') {
          const groove = fade(0.015, 0.002, x) * fade(0.65, 0.8, z)
          c = mix(c, [94, 160, 22], 0.5 * groove)
        }
        roughness = 0.26
        const em = tag === 'tongue' ? 0.66 : 0.54
        emission = [0.38 * em, 0.76 * em, 0.08 * em]
      } else if (tag === 'tooth' || tag.startsWith('claw') || tag.startsWith('horn')) {
        c = mix([168, 152, 120], ivory, tag === 'tooth' ? 0.75 : 0.58)
        roughness = 0.4
      } else if (tag === 'spine') {
        c = mix([44, 34, 48], [92, 74, 88], fade(0.55, 0.96, y + 0.12 * n[1]))
        roughness = 0.54
      } else if (tag === 'beard') {
        c = mix([124, 134, 96], [186, 188, 146], fade(0.45, 0.72, y + 0.08 * wash))
        roughness = 0.72
      } else if (tag === 'head' || tag === 'snout' || tag === 'brow' || tag === 'jaw') {
        if (z > 0.58 && y > 0.76 && y < 0.94) {
          const e = eye(X, y, z)
          if (e) return e
        }
        if (tag === 'jaw') {
          c = mix([68, 86, 48], [134, 148, 96], fade(0.52, 0.68, y) * 0.6 + fade(0.56, 0.82, z) * 0.4)
          c = mix(c, [54, 44, 38], fade(0.58, 0.50, y))
        } else if (tag === 'brow') {
          c = mix(mossDark, mossBright, fade(0.82, 0.96, y + 0.06 * wash))
          c = mix(c, plumMid, fade(0.075, 0.02, x))
        } else {
          c = mix(plumDark, plumMid, fade(0.74, 1.06, y + 0.08 * n[1] + 0.06 * wash))
          const nos = hypot((x - 0.05) / 0.02, (y - 0.825) / 0.016, (z - 0.948) / 0.022)
          c = mix(c, [22, 10, 28], fade(1.15, 0.5, nos))
          const sock = hypot((0.82 * (x - 0.132) - 0.57 * (z - 0.665)) / 0.092, (y - 0.858) / 0.062)
          c = mix(c, [24, 14, 30], 0.72 * fade(1.35, 0.85, sock) * fade(0.56, 0.65, z))
          roughness = 0.54
        }
      } else {
        // Gnarled mossy-bark hide on body, armored legs, thorny vine tail
        c = mix(barkDark, barkMid, fade(0.12, 0.78, y + 0.1 * barkGrain))
        const barkLine = fade(0.52, 0.78, sin(x * 58 + z * 46 + barkGrain * 8))
        c = mix(c, [38, 28, 22], 0.28 * barkLine)
        const mossMask = fade(0.53, 0.73, mossPatch + 0.16 * n[1] + 0.08 * fade(0.35, 0.78, y))
        c = mix(c, mix(mossDark, mossBright, fade(0.28, 0.78, y + 0.08 * wash)), mossMask * 0.78)
        if (tag === 'body') {
          const belly = fade(0.52, 0.36, y + 0.42 * x) * fade(-0.28, 0.24, z)
          c = mix(c, bellyTan, belly * 0.86)
        }
        if (tag === 'tail') {
          c = mix([44, 66, 36], [78, 108, 52], fade(0.22, 0.56, y + 0.08 * wash))
        }
        if (tag.startsWith('leg')) {
          c = mix(c, [40, 30, 24], fade(0.18, 0.05, y) * 0.58)
        }
      }

      const open = d => fade(0, d, field.sdf(X + d * n[0], y + d * n[1], z + d * n[2]) - distance)
      const ao = 0.64 + 0.2 * open(0.042) + 0.16 * open(0.12)
      const light = ao * (0.86 + 0.07 * n[1] + 0.52 * brush * roughness + 0.05 * wash) * (0.85 + 0.15 * fade(0, 0.1, y))
      return {
        color: c.map(v => min(1, max(0, v * light / 255)) ** 2.2),
        normal: n,
        roughness,
        metallic: 0,
        emission
      }
    }

    const bounds = { min: [-0.66, -0.05, -1.14], max: [0.66, 1.48, 1.02] }
    const resolution = 0.0245
    let mesh, field
    if (options) {
      field = S.modelSource().field
      const raw = connectedSurface(
        K.model.fromSdf(
          (x, y, z) => {
            const d = max(-y, field.sdf(x, y, z))
            return d < 0 ? min(d, -0.00025) : max(d, 0.00025)
          },
          { bounds, resolution, method: 'tetrahedra', maxCells: 980000 }
        )
      )
      const { points, triangles, status } = K.procedural.geometry.simplifyQEM(
        { points: raw.points, triangles: raw.faces },
        { target: options.targetTriangles ?? 9000, minNormal: 0.18, maxPairs: 5600000 }
      )
      if (status !== 'ok') throw new Error('Sporemaw simplification failed: ' + status)
      mesh = K.model.fromSculpt(S, {
        name: 'Sporemaw',
        bounds,
        resolution,
        fur: false,
        topology: { points, faces: triangles, closed: true }
      })
    }

    S.bake()
    const world = B.finish({ cam: { target: [0, 0.68, -0.04], dist: 3.6, pitch: 0.12, yaw: 0.45 } })

    const owners = {
      leaf: 'head',
      snout: 'head',
      brow: 'head',
      beard: 'head',
      jaw: 'head',
      mouth: 'head',
      tongue: 'head',
      tooth: 'head',
      spine: 'body',
      pod: 'body',
      tailbud: 'tail',
      podFL: 'legFL',
      podFR: 'legFR',
      podBL: 'legBL',
      podBR: 'legBR',
      hornFL: 'legFL',
      hornFR: 'legFR',
      clawFL: 'legFL',
      clawFR: 'legFR',
      clawBL: 'legBL',
      clawBR: 'legBR'
    }
    const owner = tag => owners[tag] ?? tag
    for (const name in parts) {
      parts[name].ids = tags.of(...Object.keys(tags).filter(t => owner(t) === name))
    }

    function pose(t, dt, pup) {
      const a = t * 2 * PI / 2.8
      pup.pose.head = { rot: [2.0 * sin(2 * a), 3.6 * sin(a), 1.8 * cos(a)] }
      pup.pose.tail = { rot: [5.5 * sin(2 * a), 12 * sin(a), 3.5 * cos(a)] }
    }

    const puppet = K.puppet(world, { parts, pose })
    if (!mesh) return world

    mesh.sampleSurface = sampleSurface
    mesh.points = mesh.points.map(([x, y, z]) => [x, y < 0.005 ? 0 : y, z])
    mesh.partTags = mesh.partTags.map(owner)
    const clips = [{ name: 'Idle', duration: 2.8, pose }]
    const model = K.model.fromPuppet(mesh, puppet, { clips, weightZones })

    const anchors = puppet.order.map(name => model.joints.findIndex(j => j.name === name))
    if (anchors.some(i => i < 0)) throw new Error('Missing Sporemaw joint')
    model.joints = anchors.map(i => {
      const j = model.joints[i]
      return { ...j, parent: j.parent === null ? null : anchors.indexOf(j.parent) }
    })
    for (const frame of model.animations[0].frames) {
      frame.matrices = anchors.map(i => frame.matrices[i])
    }
    const weights = mesh.partTags.map(tag => [[puppet.order.indexOf(tag), 1]])
    const skin = K.procedural.geometry.modelSkin.blend(mesh, weights, weightZones, 8)
    mesh.points.forEach((p, i) => {
      if (p[1] < 0.08) skin[i] = weights[i]
    })
    model.meshes[0].weights = skin
    if (
      model.joints.length !== 7 ||
      skin.some(row => !row.length || row.some(([i, w]) => i < 0 || i >= 7 || !Number.isFinite(w) || w < 0))
    ) {
      throw new Error('Incomplete Sporemaw skin')
    }
    return model
  }

  return {
    id: 'sporemaw',
    name: 'Sporemaw',
    seed: 73,
    build: seed => build(seed),
    model: (seed, options = {}) => build(seed, options)
  }
}
