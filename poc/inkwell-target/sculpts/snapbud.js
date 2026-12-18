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
  if (size < 0.98 * points.length) throw new Error('Detached Snapbud part')
  const kept = []
  const ids = points.map((p, i) => (root(i) === main ? kept.push(p) - 1 : -1))
  return { points: kept, faces: faces.filter(f => ids[f[0]] >= 0).map(f => f.map(i => ids[i])), closed: true }
}

// Fierce mischievous glowing acid-lime eye with slanted furrowed upper lid.
function eye(X, y, z) {
  const u = (0.86 * (abs(X) - 0.108) - 0.51 * (z - 0.435)) / 0.056
  const v = (y - 0.548) / 0.05
  const r = hypot(u, v)
  if (r > 1.12) return
  // Fierce brow slant cutting across the top-inner corner
  const lid = fade(0.56, 0.34, v - 0.42 * u)
  if (lid < 0.02) return
  const pupil = hypot((u + 0.04) / 0.36, (v - 0.02) / 0.62)
  const rim = fade(0.84, 1.04, r)
  let c = mix([145, 224, 34], [234, 255, 96], fade(0.55, -0.75, v))
  c = mix(c, [46, 86, 18], rim * 0.85)
  c = mix(c, [24, 15, 28], fade(0.95, 1.12, r))
  c = mix(c, [18, 22, 14], fade(1.06, 0.84, pupil))
  const dx = sign(X) * u
  const glint = max(
    fade(0.28, 0.16, hypot(dx + 0.25, v - 0.24)),
    fade(0.15, 0.07, hypot(dx - 0.28, v + 0.28))
  )
  c = mix(c, [255, 255, 230], glint * lid)
  const glow = lid * (1 - fade(1.02, 0.84, pupil)) * (1 - rim * 0.7)
  return {
    color: c.map(a => (a / 255) ** 2.2),
    metallic: 0,
    roughness: 0.2,
    emission: [0.36 * glow + 0.24 * glint, 0.62 * glow + 0.24 * glint, 0.08 * glow + 0.18 * glint]
  }
}

module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const V = K.V

  function build(seed, options) {
    const B = makeBuilder(seed)
    const S = K.sculpt(makeSculpt(B))
    const tags = K.deform.tags(S)
    const coat = { r: [1, 2, 3, 4] }
    const res = 0.022
    const ball = (tag, p, r, k = 0.028) => S.ball(p, r, coat, { tag, k, res })
    const sweep = (tag, p, r, end, k = 0.02) => S.tube(p, r, end, coat, { tag, k, res })

    const parts = {}
    const weightZones = []
    function joint(name, pivot, parent, radius) {
      parts[name] = { pivot, parent, slices: 1 }
      if (parent) weightZones.push({ a: parent, b: name, center: pivot, radius })
    }

    // Exact 7-joint quadruped rig matching brimhorn / guardian conventions
    joint('body', [0, 0.31, 0])
    joint('head', [0, 0.48, 0.2], 'body', 0.21)
    joint('tail', [0, 0.34, -0.25], 'body', 0.12)
    for (const s of [1, -1]) {
      const side = s > 0 ? 'L' : 'R'
      joint('legF' + side, [s * 0.165, 0.3, 0.145], 'body', 0.17)
      joint('legB' + side, [s * 0.16, 0.29, -0.155], 'body', 0.165)
    }

    // Custom sculptural serrated leaf blade with curved midrib and pointed tip
    const leaves = []
    function leafBlade(tag, base, tip, normal, width, depth, arch = 0.032) {
      const axis = V.sub(tip, base)
      const length = V.len(axis)
      const v = V.norm(axis)
      const u = V.norm(V.cross(v, normal))
      const w = V.cross(u, v)
      const center = V.mad(mix(base, tip, 0.5), w, arch * 0.4)
      const rad = hypot(length * 0.55, width * 1.1, depth + abs(arch))
      const frame = { base, u, v, w, width, depth, length, arch }
      const shape = S.ball(center, rad, { ...coat, leaf: frame }, { tag, k: 0.008, res: 0.02 })
      shape.sd = (X, Y, Z) => {
        const dx = X - base[0], dy = Y - base[1], dz = Z - base[2]
        const t = (v[0] * dx + v[1] * dy + v[2] * dz) / length
        const q = (u[0] * dx + u[1] * dy + u[2] * dz) / width
        const h = w[0] * dx + w[1] * dy + w[2] * dz - arch * 4 * t * (1 - t)
        const lat = abs(q)
        // Broad leaf silhouette with subtle serration notches and crisp pointed tip
        const serrate = 0.075 * sin(t * 21) * fade(0.18, 0.4, t) * fade(0.95, 0.72, t)
        const env = (0.38 + 0.92 * sin(PI * min(1, max(0, pow(max(0, t), 0.72))))) * (1 - 0.18 * t) + serrate
        const thick = depth * (0.45 + 0.65 * (1 - t * 0.75)) * max(0.28, 1 - 0.45 * lat)
        const ridge = 0.008 * expBell(lat, 0.2) * (1 - t * 0.5)
        return max(
          -t * length,
          (t - 1) * length,
          width * (lat - env),
          abs(h - ridge) - thick
        )
      }
      leaves.push({ shape, frame })
      return shape
    }
    function expBell(x, s) {
      return Math.exp(-(x * x) / (s * s))
    }

    // === COMPACT STOCKY BODY ===
    ball('body', [0, 0.31, -0.02], [0.205, 0.17, 0.285], 0.045)
    ball('body', [0, 0.34, 0.13], [0.215, 0.185, 0.17], 0.05)
    ball('body', [0, 0.30, -0.165], [0.19, 0.16, 0.16], 0.045)
    // Broad chest & thick neck bridge
    ball('body', [0, 0.25, 0.18], [0.16, 0.115, 0.13], 0.04)
    sweep('body', [[0, 0.38, 0.15], [0, 0.48, 0.22]], 0.165, 0.155, 0.04)

    // === 4 STURDY MUSCULAR LEGS WITH 3 CLAWS EACH ===
    for (const s of [1, -1]) {
      const side = s > 0 ? 'L' : 'R'
      const front = 'legF' + side
      const back = 'legB' + side

      // Stocky bowed bulldog-style front leg
      ball(front, [s * 0.185, 0.285, 0.145], [0.105, 0.125, 0.11], 0.032)
      sweep(front, [
        [s * 0.195, 0.27, 0.15],
        [s * 0.215, 0.165, 0.165],
        [s * 0.195, 0.068, 0.195]
      ], 0.088, 0.068, 0.022)
      // Forepaw + 3 claws
      ball(front, [s * 0.195, 0.045, 0.215], [0.082, 0.052, 0.088], 0.014)
      for (const i of [-1, 0, 1]) {
        const cx = s * 0.195 + i * 0.048
        const cz = 0.268 - 0.012 * abs(i)
        ball(front, [cx, 0.036, cz], [0.028, 0.034, 0.042], 0.008)
        sweep('clawF' + side, [
          [cx, 0.034, cz + 0.024],
          [cx + i * 0.01, 0.024, cz + 0.064],
          [cx + i * 0.014, 0.01, cz + 0.084]
        ], 0.019, 0.005, 0.003)
      }

      // Muscular haunch & back leg
      ball(back, [s * 0.175, 0.275, -0.155], [0.108, 0.132, 0.125], 0.034)
      sweep(back, [
        [s * 0.182, 0.255, -0.145],
        [s * 0.19, 0.155, -0.22],
        [s * 0.182, 0.065, -0.19]
      ], 0.086, 0.062, 0.022)
      // Hind paw + 3 claws
      ball(back, [s * 0.182, 0.044, -0.17], [0.076, 0.05, 0.082], 0.014)
      for (const i of [-1, 0, 1]) {
        const cx = s * 0.182 + i * 0.044
        const cz = -0.12 - 0.012 * abs(i)
        ball(back, [cx, 0.034, cz], [0.026, 0.032, 0.038], 0.008)
        sweep('clawB' + side, [
          [cx, 0.032, cz + 0.022],
          [cx + i * 0.008, 0.022, cz + 0.056],
          [cx + i * 0.012, 0.01, cz + 0.074]
        ], 0.017, 0.005, 0.003)
      }
    }

    // === 5 BIG CRIMSON-TIPPED COLLAR LEAVES + 2 LOWER CHIN SEPALS ===
    // 1. Top center leaf: rises straight up and sweeps slightly back
    leafBlade('leaf', [0, 0.58, 0.21], [0, 0.91, 0.11], [0, 0.35, 1], 0.125, 0.022, 0.025)
    // 2 & 3. Upper-lateral leaves flaring wide behind ears
    for (const s of [1, -1]) {
      leafBlade('leaf',
        [s * 0.14, 0.53, 0.22],
        [s * 0.42, 0.67, 0.12],
        [s * 0.25, 0.25, 1], 0.115, 0.021, 0.026)
      // 4 & 5. Lower-lateral collar leaves framing lower cheeks & shoulders
      leafBlade('leaf',
        [s * 0.14, 0.42, 0.23],
        [s * 0.34, 0.31, 0.19],
        [s * 0.32, -0.12, 1], 0.095, 0.019, 0.02)
      // Small lower neck/chest sepal leaf tucking under jaw
      leafBlade('leaf',
        [s * 0.075, 0.34, 0.27],
        [s * 0.14, 0.22, 0.29],
        [s * 0.2, -0.25, 1], 0.052, 0.015, 0.012)
    }

    // === OVERSIZED SNAPPING HEAD & OPEN GLOWING PITCHER JAW ===
    const cranium = S.ball([0, 0.54, 0.275], [0.205, 0.175, 0.185], coat, { hold: true })
    const upperSnout = S.ball([0, 0.525, 0.425], [0.165, 0.095, 0.145], coat, { hold: true })
    const upperHead = S.join('union', cranium, upperSnout, { k: 0.038, hold: true })
    // Deep recessed mouth cavity carved cleanly into the underside of the snout
    const cavityA = S.ball([0, 0.415, 0.455], [0.135, 0.095, 0.14], coat, { hold: true })
    const cavityB = S.ball([0, 0.435, 0.39], [0.12, 0.088, 0.105], coat, { hold: true })
    const mouthCut = S.join('union', cavityA, cavityB, { k: 0.025, hold: true })
    S.join('cut', upperHead, mouthCut, { tag: 'head', k: 0.018, r: 0.01, res })

    // Broad dark-plum upper lip ridge & snout tip
    ball('snout', [0, 0.515, 0.515], [0.118, 0.058, 0.075], 0.02)
    for (const s of [1, -1]) {
      // Nostril bulges
      ball('snout', [s * 0.044, 0.525, 0.558], [0.026, 0.022, 0.022], 0.008)
      // Furrowed angry green brow ridges
      sweep('brow', [
        [s * 0.035, 0.562, 0.49],
        [s * 0.105, 0.605, 0.455],
        [s * 0.168, 0.592, 0.385]
      ], 0.036, 0.028, 0.014)
      // Expressive cheek bulges
      ball('cheek', [s * 0.155, 0.495, 0.365], [0.072, 0.068, 0.078], 0.024)
      // Small pointed dark-plum pup ears swept slightly outward & back
      sweep('head', [
        [s * 0.145, 0.635, 0.275],
        [s * 0.195, 0.69, 0.25],
        [s * 0.225, 0.72, 0.225]
      ], t => 0.01 + 0.036 * (1 - t * 0.88), 0, 0.01)
    }

    // Open lower jaw (U-shaped mandible)
    sweep('jaw', [
      [-0.142, 0.435, 0.345],
      [-0.112, 0.365, 0.445],
      [0, 0.342, 0.502],
      [0.112, 0.365, 0.445],
      [0.142, 0.435, 0.345]
    ], 0.042, 0.042, 0.015)
    ball('jaw', [0, 0.345, 0.44], [0.106, 0.038, 0.088], 0.018)

    // Glowing acid-lime inner throat & curled tongue tucked neatly inside the open jaw
    ball('mouth', [0, 0.432, 0.375], [0.108, 0.078, 0.078], 0.016)
    sweep('tongue', [
      [0, 0.415, 0.38],
      [0, 0.392, 0.435],
      [0, 0.382, 0.478]
    ], t => 0.042 - 0.018 * t, 0, 0.01)

    // Sharp ivory teeth lining both upper and lower jaws!
    for (const s of [1, -1]) {
      // Prominent upper front fangs
      sweep('tooth', [
        [s * 0.068, 0.482, 0.535],
        [s * 0.07, 0.428, 0.542]
      ], 0.019, 0.004, 0.002)
      // Upper mid fangs
      sweep('tooth', [
        [s * 0.105, 0.478, 0.482],
        [s * 0.106, 0.438, 0.486]
      ], 0.015, 0.004, 0.002)
      // Upper rear tooth
      sweep('tooth', [
        [s * 0.122, 0.472, 0.432],
        [s * 0.122, 0.444, 0.434]
      ], 0.013, 0.004, 0.002)
      // Small upper central incisors
      sweep('tooth', [
        [s * 0.026, 0.482, 0.556],
        [s * 0.026, 0.452, 0.559]
      ], 0.012, 0.004, 0.002)

      // Prominent lower front fangs pointing up clearly in front of the glowing tongue
      sweep('tooth', [
        [s * 0.062, 0.365, 0.504],
        [s * 0.064, 0.418, 0.51]
      ], 0.017, 0.004, 0.002)
      // Lower central teeth
      sweep('tooth', [
        [s * 0.024, 0.362, 0.514],
        [s * 0.024, 0.394, 0.518]
      ], 0.011, 0.004, 0.002)
      // Lower side teeth
      sweep('tooth', [
        [s * 0.102, 0.378, 0.456],
        [s * 0.103, 0.416, 0.46]
      ], 0.014, 0.004, 0.002)
    }

    // === 3 GLOWING VIOLET SPORE PODS ON MOSSY-BARK BACK ===
    const pods = [
      { p: [0, 0.495, -0.005], r: [0.095, 0.072, 0.098] },      // Large front-center pod
      { p: [0.115, 0.435, -0.105], r: [0.062, 0.052, 0.064] },  // Left mid-back pod
      { p: [-0.115, 0.435, -0.105], r: [0.062, 0.052, 0.064] }  // Right mid-back pod
    ]
    for (const pod of pods) {
      // Dark plum mossy rim around base of each pod
      ball('body', [pod.p[0], pod.p[1] - 0.018, pod.p[2]], [pod.r[0] * 1.12, pod.r[1] * 0.72, pod.r[2] * 1.12], 0.016)
      ball('pod', pod.p, pod.r, 0.008)
    }

    // === SHORT VINE TAIL WITH GLOWING PURPLE BUD TIP ===
    sweep('tail', [
      [0, 0.335, -0.24],
      [0, 0.315, -0.33],
      [0, 0.335, -0.41],
      [0, 0.395, -0.46],
      [0, 0.465, -0.475]
    ], t => 0.044 - 0.019 * t, 0, 0.016)
    // Tiny sepal cup + glowing purple bud at tip
    ball('tail', [0, 0.47, -0.475], [0.036, 0.025, 0.036], 0.008)
    ball('tailbud', [0, 0.515, -0.48], [0.046, 0.062, 0.046], 0.008)
    sweep('tailbud', [[0, 0.54, -0.48], [0, 0.59, -0.472]], 0.028, 0.006, 0.006)

    // === SURFACE PAINTING ===
    const barkDark = [54, 39, 30]
    const barkMid = [96, 72, 54]
    const mossDark = [42, 74, 38]
    const mossBright = [84, 118, 56]
    const bellyTan = [138, 126, 98]
    const plumDark = [48, 28, 56]
    const plumMid = [84, 50, 98]
    const crimson = [152, 34, 32]
    const crimsonTip = [108, 18, 22]
    const ivory = [242, 232, 200]

    function sampleSurface(p, n) {
      const [X, y, z] = p
      const x = abs(X)
      const { material, tag, distance } = field.surfaceAt(X, y, z)
      const wash = B.n3(7 * X, 6 * y, 6 * z) - 0.5
      const barkGrain = B.n3(18 * X, 11 * y + 4 * wash, 16 * z) - 0.5
      const mossPatch = B.n3(5.2 * X + 1.3, 5.2 * y - 0.7, 5.2 * z + 2.1)
      const brush = strokes(B, x + 0.03 * wash, y, z)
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
        // Forest green base -> olive-green middle -> deep crimson outer edges & tip!
        const green = mix([40, 76, 40], [92, 128, 58], fade(0.08, 0.65, t + 0.14 * wash))
        const edgeRed = fade(0.62, 0.94, t + 0.34 * abs(q) + 0.08 * wash)
        c = mix(green, mix(crimson, crimsonTip, fade(0.78, 1.02, t)), edgeRed)
        // Central pale leaf midrib & angled lateral veins
        const midrib = fade(0.085, 0.015, abs(q)) * fade(0.94, 0.15, t)
        const veins = fade(0.76, 0.98, cos((t * 22 - abs(q) * 14) * PI * 0.5)) * fade(0.15, 0.4, abs(q)) * fade(0.9, 0.5, t)
        c = mix(c, [154, 170, 92], 0.44 * midrib + 0.16 * veins)
        roughness = 0.58
      } else if (tag === 'pod' || tag === 'tailbud') {
        const up = fade(-0.15, 0.85, n[1] + 0.25 * wash)
        const spots = fade(0.66, 0.78, B.n3(28 * X, 28 * y, 28 * z))
        c = mix([102, 24, 174], [206, 108, 246], up)
        c = mix(c, [246, 198, 255], 0.48 * spots)
        roughness = 0.26
        const g = 0.36 + 0.34 * up + 0.22 * spots
        emission = [0.42 * g, 0.11 * g, 0.68 * g]
      } else if (tag === 'mouth' || tag === 'tongue') {
        const bright = tag === 'tongue' ? fade(0.36, 0.53, z) : fade(0.32, 0.44, z)
        c = mix([102, 188, 22], [218, 255, 76], 0.35 + 0.65 * bright + 0.15 * wash)
        if (tag === 'tongue') {
          const groove = fade(0.012, 0.002, x) * fade(0.42, 0.5, z)
          c = mix(c, [94, 154, 22], 0.5 * groove)
        }
        roughness = 0.28
        const em = tag === 'tongue' ? 0.58 : 0.48
        emission = [0.34 * em, 0.68 * em, 0.06 * em]
      } else if (tag === 'tooth' || tag.startsWith('claw')) {
        const tipGrad = tag === 'tooth' ? fade(0.49, 0.43, y) : fade(0.04, 0.012, y)
        c = mix([175, 160, 128], ivory, 0.4 + 0.6 * tipGrad)
        roughness = 0.38
      } else if (tag === 'head' || tag === 'snout' || tag === 'brow' || tag === 'cheek' || tag === 'jaw') {
        // Check eye projection first on forward face
        if (z > 0.36 && y > 0.48 && y < 0.63) {
          const e = eye(X, y, z)
          if (e) return e
        }
        if (tag === 'jaw') {
          c = mix([72, 92, 52], [136, 152, 98], fade(0.34, 0.43, y) * 0.6 + fade(0.35, 0.51, z) * 0.4)
          // Darker mossy underside under chin
          c = mix(c, [58, 52, 40], fade(0.38, 0.32, y))
        } else if (tag === 'brow' || tag === 'cheek') {
          c = mix(mossDark, mossBright, fade(0.46, 0.62, y + 0.06 * wash))
          // Blend into plum near upper forehead/snout bridge
          c = mix(c, plumMid, fade(0.06, 0.015, x) * fade(0.54, 0.6, y))
        } else {
          // Dark plum skull & snout with glossy sheen and nostril accents
          c = mix(plumDark, plumMid, fade(0.46, 0.66, y + 0.08 * n[1] + 0.06 * wash))
          // Green moss patch over brow area & temples
          const greenZone = fade(0.065, 0.135, x) * fade(0.48, 0.59, y) * fade(0.65, 0.58, y) * fade(0.28, 0.44, z)
          c = mix(c, mossBright, 0.72 * greenZone)
          // Dark nostril pits
          const nos = hypot((x - 0.044) / 0.016, (y - 0.525) / 0.013, (z - 0.576) / 0.018)
          c = mix(c, [24, 12, 30], fade(1.15, 0.55, nos))
          // Subtle eye socket darkening
          const sock = hypot((0.86 * (x - 0.108) - 0.51 * (z - 0.435)) / 0.075, (y - 0.548) / 0.068)
          c = mix(c, [30, 18, 36], 0.65 * fade(1.3, 0.85, sock) * fade(0.35, 0.42, z))
          roughness = 0.56
        }
      } else {
        // Body, legs, tail: gnarled mossy-bark hide + pale olive-tan underbelly
        c = mix(barkDark, barkMid, fade(0.08, 0.44, y + 0.08 * barkGrain))
        // Vertical bark crevices
        const barkLine = fade(0.55, 0.78, sin(x * 75 + z * 55 + barkGrain * 9))
        c = mix(c, [44, 32, 24], 0.25 * barkLine)
        // Mossy forest-green patches on shoulders, upper back, flanks, and outer thighs (keeping rich brown bark dominant!)
        const mossMask = fade(0.54, 0.74, mossPatch + 0.14 * n[1] + 0.08 * fade(0.22, 0.44, y))
        c = mix(c, mix(mossDark, mossBright, fade(0.18, 0.46, y + 0.08 * wash)), mossMask * 0.78)
        // Lighter olive-tan belly & chest
        if (tag === 'body') {
          const belly = fade(0.28, 0.18, y + 0.35 * x) * fade(-0.18, 0.14, z)
          c = mix(c, bellyTan, belly * 0.85)
        }
        // Dark mossy vine tint on tail
        if (tag === 'tail') {
          c = mix([48, 62, 38], [76, 98, 52], fade(0.3, 0.48, y))
        }
        // Slightly darker paws near ground
        if (tag.startsWith('leg')) {
          c = mix(c, [44, 34, 26], fade(0.11, 0.03, y) * 0.55)
        }
      }

      const open = d => fade(0, d, field.sdf(X + d * n[0], y + d * n[1], z + d * n[2]) - distance)
      const ao = 0.64 + 0.2 * open(0.03) + 0.16 * open(0.088)
      const light = ao * (0.86 + 0.07 * n[1] + 0.55 * brush * roughness + 0.05 * wash) * (0.85 + 0.15 * fade(0, 0.075, y))
      return {
        color: c.map(v => min(1, max(0, v * light / 255)) ** 2.2),
        normal: n,
        roughness,
        metallic: 0,
        emission
      }
    }

    const bounds = { min: [-0.48, -0.04, -0.56], max: [0.48, 0.96, 0.62] }
    const resolution = 0.0155
    let mesh, field
    if (options) {
      field = S.modelSource().field
      const raw = connectedSurface(
        K.model.fromSdf(
          (x, y, z) => {
            const d = max(-y, field.sdf(x, y, z))
            return d < 0 ? min(d, -0.00022) : max(d, 0.00022)
          },
          { bounds, resolution, method: 'tetrahedra', maxCells: 950000 }
        )
      )
      const { points, triangles, status } = K.procedural.geometry.simplifyQEM(
        { points: raw.points, triangles: raw.faces },
        { target: options.targetTriangles ?? 9000, minNormal: 0.18, maxPairs: 5200000 }
      )
      if (status !== 'ok') throw new Error('Snapbud simplification failed: ' + status)
      mesh = K.model.fromSculpt(S, {
        name: 'Snapbud',
        bounds,
        resolution,
        fur: false,
        topology: { points, faces: triangles, closed: true }
      })
    }

    S.bake()
    const world = B.finish({ cam: { target: [0, 0.44, 0.04], dist: 2.5, pitch: 0.12, yaw: 0.45 } })

    const owners = {
      leaf: 'head',
      snout: 'head',
      brow: 'head',
      cheek: 'head',
      jaw: 'head',
      mouth: 'head',
      tongue: 'head',
      tooth: 'head',
      pod: 'body',
      tailbud: 'tail',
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
      const a = t * 2 * PI / 2.6
      pup.pose.head = { rot: [2.2 * sin(2 * a), 4.5 * sin(a), 2.8 * cos(a)] }
      pup.pose.tail = { rot: [6 * sin(2 * a), 14 * sin(a), 4 * cos(a)] }
    }

    const puppet = K.puppet(world, { parts, pose })
    if (!mesh) return world

    mesh.sampleSurface = sampleSurface
    mesh.points = mesh.points.map(([x, y, z]) => [x, y < 0.004 ? 0 : y, z])
    mesh.partTags = mesh.partTags.map(owner)
    const clips = [{ name: 'Idle', duration: 2.6, pose }]
    const model = K.model.fromPuppet(mesh, puppet, { clips, weightZones })

    const anchors = puppet.order.map(name => model.joints.findIndex(j => j.name === name))
    if (anchors.some(i => i < 0)) throw new Error('Missing Snapbud joint')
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
      if (p[1] < 0.06) skin[i] = weights[i]
    })
    model.meshes[0].weights = skin
    if (
      model.joints.length !== 7 ||
      skin.some(row => !row.length || row.some(([i, w]) => i < 0 || i >= 7 || !Number.isFinite(w) || w < 0))
    ) {
      throw new Error('Incomplete Snapbud skin')
    }
    return model
  }

  return {
    id: 'snapbud',
    name: 'Snapbud',
    seed: 61,
    build: seed => build(seed),
    model: (seed, options = {}) => build(seed, options)
  }
}
