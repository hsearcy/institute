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

// Huge expressive golden-amber sugar-glider eyes with warm glow and bright double catchlights
function eye(X, y, z) {
  const u = (0.91 * (abs(X) - 0.122) - 0.415 * (z - 0.245)) / 0.072
  const v = (y - 0.855) / 0.084
  const r = hypot(u, v)
  if (r > 1.1) return
  const iris = hypot((u + 0.05) / 0.82, (v - 0.01) / 0.94)
  const pupil = hypot((u + 0.06) / 0.56, (v - 0.04) / 0.64)
  // Rich golden-amber iris gradient: darker amber top -> bright sunlit gold bottom
  let c = mix([145, 86, 14], [248, 198, 52], fade(0.42, -0.82, v))
  // Outer iris dark ring & bright sclera crescent
  c = mix(c, [58, 34, 14], fade(0.84, 1.0, iris))
  c = mix(c, [255, 248, 228], fade(0.98, 1.07, iris))
  // Dark brown-charcoal lash rim around eye
  c = mix(c, [36, 26, 28], fade(0.95, 1.04, r + 0.09 * v))
  // Big glossy warm-black pupil
  c = mix(c, mix([22, 14, 18], [62, 38, 20], fade(0.05, 0.72, v)), fade(1.04, 0.88, pupil))
  // Shared-light crisp white catchlights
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

    // Exact 9-joint biped rig matching voltkit.js
    joint('body', [0, 0.38, 0])
    joint('head', [0, 0.67, 0.04], 'body', 0.18)
    joint('tail', [0, 0.24, -0.17], 'body', 0.14)
    for (const s of [1, -1]) {
      const side = s > 0 ? 'L' : 'R'
      joint('ear' + side, [s * 0.17, 1.0, 0.02], 'head', 0.115)
      joint('arm' + side, [s * 0.17, 0.56, 0.02], 'body', 0.16)
      joint('leg' + side, [s * 0.13, 0.25, 0.0], 'body', 0.14)
    }

    // === CUTE PEAR-SHAPED BIPED BODY ===
    ball('body', [0, 0.35, 0.0], [0.215, 0.225, 0.19], 0.045)
    ball('body', [0, 0.535, 0.02], [0.165, 0.155, 0.15], 0.045)
    // Prominent fluffy cream chest fur tuft (3-lobed ruff hanging down sternum)
    lock('chest', [[0, 0.61, 0.135], [0, 0.52, 0.188], [0, 0.435, 0.185]], 0.078, 0.016)
    for (const s of [1, -1]) {
      lock('chest', [[s * 0.055, 0.615, 0.125], [s * 0.088, 0.535, 0.168], [s * 0.095, 0.475, 0.165]], 0.064, 0.015)
    }

    // === ADORABLE SUGAR-GLIDER HEAD ===
    ball('head', [0, 0.855, 0.04], [0.268, 0.238, 0.238], 0.04)
    // Soft rounded cream muzzle & chin
    ball('head', [0, 0.77, 0.22], [0.15, 0.095, 0.125], 0.034)
    ball('head', [0, 0.725, 0.225], [0.105, 0.062, 0.095], 0.026)
    // Cute coral-pink button nose
    ball('nose', [0, 0.785, 0.342], [0.036, 0.024, 0.024], 0.006)
    // Little playful slate-blue crown hair tufts
    lock('head', [[0.015, 1.06, 0.07], [-0.01, 1.125, 0.08], [-0.03, 1.16, 0.07]], 0.032, 0.01)
    lock('head', [[-0.02, 1.055, 0.08], [-0.055, 1.105, 0.095], [-0.08, 1.12, 0.09]], 0.026, 0.01)
    lock('head', [[0.04, 1.055, 0.05], [0.065, 1.105, 0.045]], 0.024, 0.01)

    for (const s of [1, -1]) {
      const side = s > 0 ? 'L' : 'R'
      const ear = 'ear' + side
      const arm = 'arm' + side
      const leg = 'leg' + side

      // Wide fluffy cream cheeks sweeping out to the sides!
      ball('head', [s * 0.185, 0.765, 0.14], [0.118, 0.092, 0.11], 0.032)
      lock('head', [[s * 0.20, 0.77, 0.12], [s * 0.295, 0.77, 0.085], [s * 0.35, 0.79, 0.055]], 0.056, 0.012)
      lock('head', [[s * 0.195, 0.735, 0.11], [s * 0.275, 0.72, 0.085], [s * 0.315, 0.715, 0.06]], 0.046, 0.012)
      // Slight eye-orbit fullness
      ball('head', [s * 0.115, 0.855, 0.21], [0.075, 0.082, 0.058], 0.025)

      // === TALL LEAF-SHAPED EARS WITH RECESSED PEACH INNER HOLLOW & GOLD TIPS ===
      const earShell = S.tube(
        [
          [s * 0.165, 0.995, 0.02],
          [s * 0.255, 1.145, 0.0],
          [s * 0.325, 1.285, -0.02]
        ],
        t => 0.016 + 0.095 * sin(PI * (0.18 + 0.76 * t)),
        0,
        coat,
        { hold: true }
      )
      const earHollow = S.tube(
        [
          [s * 0.188, 1.03, 0.105],
          [s * 0.252, 1.14, 0.086],
          [s * 0.295, 1.215, 0.068]
        ],
        0.052,
        0.014,
        coat,
        { hold: true }
      )
      S.join('cut', earShell, [earHollow], { tag: ear, k: 0.018, r: 0.008, res: 0.022 })
      // Crisp pointed leaf tip & outer cheek ear-tuft
      sweep(ear, [[s * 0.285, 1.215, -0.005], [s * 0.34, 1.325, -0.025]], 0.042, 0.009, 0.01)
      lock(ear, [[s * 0.225, 1.045, 0.01], [s * 0.305, 1.03, -0.01], [s * 0.345, 1.005, -0.02]], 0.038, 0.01)

      // === OUTSTRETCHED ARMS WITH LITTLE PEACH PAWS ===
      sweep(arm, [
        [s * 0.155, 0.56, 0.02],
        [s * 0.31, 0.505, 0.032],
        [s * 0.455, 0.455, 0.05]
      ], 0.072, 0.044, 0.022)
      // Cute peach hand palm + 3 spread fingers
      ball('hand' + side, [s * 0.485, 0.445, 0.055], [0.052, 0.032, 0.046], 0.01)
      for (const i of [-1, 0, 1]) {
        sweep('hand' + side, [
          [s * 0.50, 0.442 + i * 0.006, 0.055 + i * 0.024],
          [s * 0.555, 0.428 + i * 0.004, 0.058 + i * 0.036]
        ], 0.017, 0.012, 0.005)
      }

      // === GREEN LEAF-VEINED GLIDING MEMBRANE (PATAGIUM) ===
      // Custom SDF triangular scalloped web stretching from underside of outstretched arm to outer hip!
      const wing = S.ball([s * 0.31, 0.39, 0.01], 0.28, coat, { tag: 'wing' + side, k: 0.012, res: 0.018 })
      wing.sd = (X, Y, Z) => {
        const ax = s * X
        // Normalize horizontal reach u in [0, 1] from torso side (0.14) to wrist (0.475)
        const u = (ax - 0.14) / 0.335
        // Top attachment edge follows arm underside linearly from (0.14, 0.54) to (0.475, 0.45)
        const yTop = 0.54 - 0.095 * u
        // Concave scalloped trailing edge arcs generously from hip (0.14, 0.185) out to wrist (0.475, 0.445)
        const yBot = 0.185 + 0.26 * pow(max(0, min(1, u)), 0.92) + 0.012 * sin(PI * u)
        // Slight backward sweep in Z matching arm/body midline
        const zMid = 0.015 + 0.03 * u - 0.018 * sin(PI * u)
        const dx = max(-u * 0.335, (u - 1) * 0.335)
        const dy = max(Y - yTop, yBot - Y)
        const dz = abs(Z - zMid) - (0.017 + 0.006 * (1 - u))
        return max(dx, dy, dz)
      }

      // === CUTE STURDY BIPED LEGS & PEACH SQUIRREL FEET ===
      ball(leg, [s * 0.14, 0.24, 0.005], [0.105, 0.125, 0.11], 0.032)
      sweep(leg, [
        [s * 0.145, 0.215, 0.005],
        [s * 0.148, 0.12, -0.005],
        [s * 0.15, 0.055, 0.025]
      ], 0.075, 0.052, 0.02)
      // Flat peach squirrel foot planted on y = 0 with 3 cute rounded toes
      ball('foot' + side, [s * 0.155, 0.036, 0.075], [0.068, 0.038, 0.092], 0.012)
      for (const i of [-1, 0, 1]) {
        sweep('foot' + side, [
          [s * 0.155 + i * 0.036, 0.032, 0.115],
          [s * 0.155 + i * 0.044, 0.026, 0.172 - 0.015 * abs(i)]
        ], 0.024, 0.02, 0.006)
      }
    }

    // === LUSH FLUFFY STRIPED RUDDER TAIL (CURVING BACK, RIGHT & HIGH UPWARD) ===
    const tailPts = [
      [0.0, 0.23, -0.16],
      [-0.08, 0.20, -0.26],
      [-0.19, 0.225, -0.35],
      [-0.295, 0.32, -0.415],
      [-0.365, 0.47, -0.435],
      [-0.385, 0.645, -0.415],
      [-0.365, 0.79, -0.37],
      [-0.435, 0.855, -0.34]
    ]
    const tailShape = sweep(
      'tail',
      tailPts,
      t => 0.048 + 0.098 * sin(PI * pow(t, 0.72)) * (1 - 0.12 * t) + 0.025 * fade(0.2, 0.75, t) * fade(1.0, 0.85, t),
      0,
      0.025
    )
    // Soft fluffy fur plume tip on tail
    lock('tail', [[-0.38, 0.815, -0.36], [-0.46, 0.86, -0.33], [-0.525, 0.855, -0.31]], 0.068, 0.016)
    lock('tail', [[-0.37, 0.77, -0.38], [-0.45, 0.81, -0.365], [-0.495, 0.795, -0.35]], 0.052, 0.014)

    // === SURFACE PAINTING (EXACT SHEET PALETTE!) ===
    const slateDark = [82, 108, 130]
    const slateMid = [118, 148, 172]
    const slateLight = [148, 176, 198]
    const cream = [242, 229, 204]
    const creamShade = [214, 196, 168]
    const charcoal = [54, 60, 70]
    const tealDark = [54, 102, 94]
    const tealMid = [80, 134, 124]
    const goldMid = [244, 196, 56]
    const goldBright = [255, 232, 112]
    const goldAmber = [218, 146, 36]
    const peach = [226, 164, 138]
    const peachDeep = [194, 124, 104]
    const leafDark = [104, 144, 62]
    const leafMid = [146, 186, 86]

    function sampleSurface(p, n) {
      const [X, y, z] = p
      const x = abs(X)
      const { tag, distance } = field.surfaceAt(X, y, z)
      const wash = B.n3(7 * X, 6 * y, 6 * z) - 0.5
      const flow = x + 0.018 * sin(13 * y + 6 * z) + 0.02 * wash
      const brush = strokes(B, flow, y, z)
      const h = y + 0.032 * brush
      let c = slateMid
      let roughness = 0.78
      let emission = [0, 0, 0]

      if (tag === 'tail') {
        // Parameterize smoothly along the tail curve using height & radial distance from root
        const t = fade(0.08, 0.84, hypot(X + 0.04, (y - 0.2) * 1.15, (z + 0.16) * 0.9) * 1.02)
        // Add zig-zag fur chevron to ring edges!
        const zig = 0.032 * sin(Math.atan2(y - 0.5, z + 0.38) * 6 + X * 26)
        const s = t + zig
        // Alternating cream & forest-teal stripes, ending in glowing golden-yellow tip!
        const band1 = fade(0.14, 0.20, s) * fade(0.36, 0.30, s)
        const band2 = fade(0.45, 0.51, s) * fade(0.67, 0.61, s)
        const band3 = fade(0.73, 0.78, s) * fade(0.87, 0.82, s)
        const tealBand = max(band1, band2, band3)
        c = mix(cream, mix(tealDark, tealMid, fade(-0.3, 0.8, n[1] + 0.2 * wash)), tealBand)
        // Warm golden-yellow fluffy tip!
        const goldTip = fade(0.81, 0.92, s)
        c = mix(c, mix(goldAmber, goldBright, fade(0.82, 0.99, s + 0.06 * wash)), goldTip)
        const glow = 0.16 * goldTip
        emission = [glow, 0.76 * glow, 0.18 * glow]
      } else if (tag === 'wingL' || tag === 'wingR') {
        const ax = x
        const u = (ax - 0.14) / 0.335
        const yTop = 0.54 - 0.095 * u
        const yBot = 0.185 + 0.26 * pow(max(0, min(1, u)), 0.92) + 0.012 * sin(PI * u)
        const v = (y - yBot) / max(0.04, yTop - yBot)
        // Vivid green leaf-veined patagium!
        c = mix(leafDark, leafMid, fade(0.05, 0.92, v + 0.12 * wash))
        // Delicate leaf rib veins radiating downward from arm
        const veinA = fade(0.022, 0.004, abs((u - 0.35) - 0.28 * (1 - v)))
        const veinB = fade(0.022, 0.004, abs((u - 0.62) - 0.22 * (1 - v)))
        c = mix(c, [186, 214, 118], 0.32 * max(veinA, veinB))
        // Crisp glowing yellow lightning chevron across the center of each wing!
        const boltX = u < 0.48
          ? 0.25 + 0.42 * (v - 0.25)
          : 0.55 - 0.35 * (v - 0.35)
        // Clean jagged Z-bolt shape centered around u=0.45, v=0.52
        const seg1 = abs((u - 0.34) - 0.36 * (v - 0.56)) + max(0, 0.50 - v) * 3 + max(0, v - 0.86) * 3
        const seg2 = abs((v - 0.52) + 0.28 * (u - 0.45)) + max(0, 0.28 - u) * 3 + max(0, u - 0.58) * 3
        const seg3 = abs((u - 0.50) - 0.40 * (v - 0.45)) + max(0, 0.16 - v) * 3 + max(0, v - 0.54) * 3
        const bolt = fade(0.055, 0.018, min(seg1, seg2, seg3))
        c = mix(c, [255, 240, 110], bolt)
        roughness = 0.52
        emission = [0.55 * bolt, 0.48 * bolt, 0.08 * bolt]
      } else if (tag === 'nose') {
        c = mix([182, 92, 86], [238, 148, 134], fade(0.76, 0.81, y))
        roughness = 0.3
      } else if (tag.startsWith('hand') || tag.startsWith('foot')) {
        c = mix(peachDeep, peach, fade(-0.2, 0.85, n[1] + 0.12 * wash))
        roughness = 0.64
      } else if (tag === 'earL' || tag === 'earR') {
        c = mix(slateDark, slateLight, fade(0.96, 1.24, h))
        // Warm peach inner ear hollow facing forward
        const inner = fade(0.01, 0.055, z) * fade(1.01, 1.07, y) * fade(1.24, 1.15, y) * fade(0.16, 0.21, x)
        c = mix(c, mix(peachDeep, peach, fade(1.02, 1.2, y)), inner * 0.92)
        // Crackling golden-yellow glowing ear tips!
        const tip = fade(1.16, 1.27, h + 0.16 * (x - 0.26) + 0.035 * sin(x * 75 + y * 55))
        const crackle = fade(0.012, 0.002, abs(sin(y * 78 + x * 42) * 0.03)) * fade(1.10, 1.19, y) * fade(0.0, 0.04, z)
        const goldAmt = max(tip, 0.72 * crackle)
        c = mix(c, mix(goldMid, goldBright, fade(1.18, 1.32, y)), goldAmt)
        const glow = 0.42 * tip + 0.55 * crackle
        emission = [glow, 0.82 * glow, 0.14 * glow]
      } else if (tag === 'chest') {
        c = mix(creamShade, cream, fade(0.43, 0.61, h + 0.06 * wash))
      } else if (tag === 'head') {
        // Base slate-blue fur on head
        c = mix(slateDark, slateLight, fade(0.70, 1.08, h + 0.06 * wash))
        // Fluffy cream cheeks & lower muzzle (wrapping generously out onto the side cheek tufts!)
        const cheekLine = 0.808 - 0.09 * fade(0.05, 0.18, x) + 0.09 * fade(0.16, 0.30, x)
        const creamFace = fade(cheekLine + 0.015, cheekLine - 0.025, h + 0.015 * sin(x * 48)) * fade(-0.04, 0.08, z)
        c = mix(c, mix(creamShade, cream, fade(0.7, 0.82, y)), creamFace)
        // Cream eye-ring brows framing eyes gently
        const browArc = hypot((x - 0.122) / 0.102, (y - 0.865) / 0.106)
        c = mix(c, cream, 0.35 * fade(1.22, 0.94, browArc) * fade(0.14, 0.24, z))
        // Iconic dark charcoal sugar-glider stripe from forehead wedge over crown to back of head!
        const stripeWidth = z > 0.04
          ? 0.058 * fade(0.84, 1.03, y)
          : 0.062
        const foreheadStart = z > 0.04 ? fade(0.85, 0.90, y) : 1
        const stripe = fade(stripeWidth + 0.012, stripeWidth - 0.008, x + 0.01 * wash) * foreheadStart
        c = mix(c, charcoal, stripe * 0.92)

        // Forward facial features: eyes, cheerful smile, tiny blush
        if (z > 0.16) {
          const e = eye(X, y, z)
          if (e) return e
          // Sweet curved smiling mouth
          const smileCurve = 0.728 + 3.8 * x * x
          const smile = abs(y - smileCurve)
          const philtrum = max(x, 0.73 - y, y - 0.772)
          const mouthInk = max(
            fade(0.008, 0.002, smile) * fade(0.095, 0.072, x) * fade(0.28, 0.32, z),
            fade(0.006, 0.0015, philtrum) * fade(0.30, 0.33, z)
          )
          c = mix(c, [66, 40, 44], mouthInk)
        }
      } else {
        // Body, arms, legs: warm slate-blue fur + large cream belly + dorsal charcoal stripe!
        c = mix(slateDark, slateLight, fade(0.14, 0.62, h + 0.06 * wash))
        if (tag === 'body') {
          // Big soft rounded cream belly covering the front torso
          const belly = fade(0.18, 0.12, x - 0.03 * fade(0.32, 0.48, y)) * fade(0.03, 0.13, z) * fade(0.17, 0.25, y)
          c = mix(c, mix(creamShade, cream, fade(0.2, 0.52, y)), belly)
          // Continuous dark charcoal back stripe down the spine from neck to tail base!
          const backStripe = fade(0.06, 0.035, x + 0.008 * wash) * fade(-0.04, -0.14, z) * fade(0.20, 0.30, y)
          c = mix(c, charcoal, backStripe * 0.92)
        }
      }

      const open = d => fade(0, d, field.sdf(X + d * n[0], y + d * n[1], z + d * n[2]) - distance)
      const ao = 0.68 + 0.18 * open(0.032) + 0.14 * open(0.09)
      const light = ao * (0.87 + 0.07 * n[1] + 0.45 * brush * roughness + 0.04 * wash) * (0.88 + 0.12 * fade(0, 0.07, y))
      return {
        color: c.map(v => min(1, max(0, v * light / 255)) ** 2.2),
        normal: n,
        roughness,
        metallic: 0,
        emission
      }
    }

    const bounds = { min: [-0.72, -0.06, -0.68], max: [0.72, 1.48, 0.52] }
    const resolution = 0.0195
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
        { target: options.targetTriangles ?? 9000, minNormal: 0.18, maxPairs: 5400000 }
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
    const world = B.finish({ cam: { target: [0, 0.62, 0], dist: 3.5, pitch: 0.12, yaw: 0.42 } })

    const owners = {
      chest: 'body',
      nose: 'head',
      handL: 'armL',
      handR: 'armR',
      footL: 'legL',
      footR: 'legR',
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
      pup.pose.tail = { rot: [5.0 * sin(a), 11.0 * cos(a), 4.0 * sin(2 * a)] }
      pup.pose.armL = { rot: [0, 0, 5.5 * sin(2 * a)] }
      pup.pose.armR = { rot: [0, 0, -5.5 * sin(2 * a)] }
      pup.pose.earL = { rot: [0, 0, -10 * pow(0.5 + 0.5 * sin(a), 20)] }
      pup.pose.earR = { rot: [0, 0, 8 * pow(0.5 + 0.5 * sin(a - 0.5), 18)] }
    }

    const puppet = K.puppet(world, { parts, pose })
    if (!mesh) return world

    mesh.sampleSurface = sampleSurface
    mesh.points = mesh.points.map(([x, y, z]) => [x, y < 0.005 ? 0 : y, z])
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
        const wArm = fade(0.16, 0.44, abs(p[0])) * fade(0.24, 0.46, p[1])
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
