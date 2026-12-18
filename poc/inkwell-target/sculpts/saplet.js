const { fade, mix, strokes } = require('./starter-finish')
const { abs, atan2, cos, hypot, max, min, PI, sin, sign } = Math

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
    joint('body', [0, 0.44, 0])
    joint('head', [0, 0.72, 0.08], 0.13)
    for (const s of [1, -1]) joint(s > 0 ? 'armL' : 'armR', [s * 0.255, 0.65, 0.01], 0.115)
    for (const s of [1, -1]) joint(s > 0 ? 'legL' : 'legR', [s * 0.135, 0.34, 0.01], 0.115)

    let group = 0
    const coat = (kind, detail) => ({ r: [1, 2, 3, 4], kind, detail })
    const ball = (tag, kind, p, r, opts = {}) =>
      S.ball(p, r, coat(kind, opts.detail), { tag, k: opts.k ?? 0.014, g: opts.g ?? ++group, res: 0.018, ax: opts.ax })
    const tube = (tag, kind, path, r, end, opts = {}) =>
      S.tube(path, r, end, coat(kind, opts.detail), { tag, k: opts.k ?? 0.014, g: opts.g ?? ++group, res: 0.016 })

    function frame(dir) {
      const v = V.norm(dir)
      const ref = abs(v[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]
      const u = V.norm(V.cross(v, ref))
      return [u, v, V.cross(u, v)]
    }

    // --- UNDER-CHITIN TORSO CORE ---
    const coreG = ++group
    ball('body', 'chitin', [0, 0.56, 0.005], [0.205, 0.20, 0.155], { g: coreG, k: 0.03 })
    ball('body', 'chitin', [0, 0.40, 0.005], [0.148, 0.145, 0.132], { g: coreG, k: 0.03 })
    ball('body', 'chitin', [0, 0.70, 0.04], [0.172, 0.118, 0.145], { g: coreG, k: 0.025 })

    // --- BACK STONE-CHITIN SHELL DOME (rounded beetle carapace) ---
    const shell = ball('body', 'shell', [0, 0.545, -0.145], [0.295, 0.315, 0.215], { k: 0.018 })
    shell.sd = (X, y, z) => {
      const x = abs(X)
      const dy = (y - 0.545) / 0.305
      const dx = x / (0.292 - 0.065 * max(0, -dy) - 0.055 * max(0, dy))
      const dz = (z + 0.115) / 0.245
      // Convex dome facing -Z, tapered smoothly at bottom and top
      const dome = hypot(dx, dy, dz) - 1
      // Center vertical elytra suture groove + subtle scutellum V at top
      const seamGroove = 0.0085 * fade(0.018, 0, x) * fade(-0.14, -0.24, z) * fade(0.75, 0.67, y)
      const topV = 0.007 * fade(0.016, 0, abs(y - 0.71 + 0.65 * x)) * fade(-0.10, -0.20, z)
      // Subtle faceted stone planar flattening
      const facet = 0.005 * sin(x * 22 + y * 14) * cos(y * 19 - x * 11)
      return max(dome * 0.23 + seamGroove + topV + facet, z - 0.01)
    }

    // Upper pronotum shoulder collar connecting shell to neck
    const collar = ball('body', 'armor', [0, 0.77, -0.06], [0.245, 0.125, 0.175], { k: 0.016 })
    collar.sd = (X, y, z) => {
      const x = abs(X)
      const d = hypot(x / 0.238, (y - 0.765) / 0.115, (z + 0.045) / 0.165) - 1
      return max(d * 0.14, 0.675 - y - 0.18 * x)
    }

    // Glowing golden amber droplets nestled cleanly on the back shell dome surface!
    const droplets = [
      [-0.145, 0.625, -0.312, [0.038, 0.056, 0.034], [0.15, 1, -0.25]],
      [0.148, 0.505, -0.326, [0.040, 0.060, 0.034], [-0.22, 1, -0.18]],
      [-0.132, 0.395, -0.285, [0.028, 0.038, 0.028], [0.35, 0.9, -0.2]],
      [0.092, 0.715, -0.278, [0.028, 0.036, 0.026], [-0.15, 0.95, 0.25]]
    ]
    for (const [dx, dy, dz, rad, dir] of droplets) {
      ball('body', 'amber', [dx, dy, dz], rad, { k: 0.004, ax: frame(dir) })
    }

    // --- FRONT ARMOR PLATES (pectorals, chevron abs, pelvis) ---
    for (const s of [-1, 1]) {
      const pec = ball('body', 'armor', [s * 0.112, 0.605, 0.142], [0.132, 0.088, 0.078], { k: 0.01 })
      pec.sd = (X, y, z) => {
        const x = s * X - 0.110
        const v = y - 0.608 - 0.24 * x
        const side = abs(x) - 0.122 + 0.14 * max(0, -v)
        const front = z - 0.214 + 0.22 * abs(x) + 0.12 * abs(v)
        return max(side, abs(v) - 0.072, front, 0.07 - z,
          (front + abs(v) - 0.038) * 0.707, (side + front + 0.025) * 0.707)
      }
    }
    // 3 chevron abdominal armor plates + pelvis shield (broader wrap across front torso)
    const absRows = [
      [0.505, 0.155, 0.168, 0.056, 0.076],
      [0.422, 0.140, 0.138, 0.054, 0.072],
      [0.338, 0.118, 0.105, 0.060, 0.070]
    ]
    for (const [cy, cz, w, h, d] of absRows) {
      const plate = ball('body', 'armor', [0, cy, cz], [w + 0.02, h + 0.02, d + 0.02], { k: 0.009 })
      plate.sd = (X, y, z) => {
        const x = abs(X)
        const v = y - cy - 0.46 * x
        const side = x - w + 0.35 * max(0, -v)
        const front = z - cz - d + 0.38 * x + 0.2 * abs(v)
        return max(side, abs(v) - h, front, cz - 0.07 - z,
          (front + abs(v) - 0.025) * 0.707, (side + front + 0.018) * 0.707)
      }
    }

    // --- HEAD (faceted rock-chitin helm, peaked crown, fierce angled brow, tapered jagged jaw) ---
    const headG = ++group
    ball('head', 'helm', [0, 0.815, 0.115], [0.188, 0.148, 0.175], { g: headG, k: 0.018 })
    // Peaked central stone crown crest between horns
    ball('head', 'helm', [0, 0.935, 0.145], [0.095, 0.078, 0.118], { g: headG, k: 0.015 })
    // Forehead ridge / nasal V crest
    const brow = ball('head', 'helm', [0, 0.858, 0.215], [0.185, 0.092, 0.128], { g: headG, k: 0.012 })
    brow.sd = (X, y, z) => {
      const x = abs(X)
      const ridge = y - 0.842 - 0.36 * x
      const top = y - 0.968 + 0.36 * x + 0.34 * max(0, z - 0.15)
      const front = z - 0.315 + 0.44 * x - 0.22 * max(0, ridge)
      return max(x - 0.185, top, -ridge - 0.052, front, 0.08 - z, (front + top + 0.015) * 0.707)
    }
    // Lower faceted jaw tapering cleanly into V chin
    const jaw = ball('head', 'helm', [0, 0.715, 0.188], [0.152, 0.076, 0.125], { g: headG, k: 0.01 })
    jaw.sd = (X, y, z) => {
      const x = abs(X)
      const side = x - 0.152 + 0.68 * max(0, 0.735 - y)
      const front = z - 0.295 + 0.52 * x + 0.26 * max(0, 0.735 - y)
      const bot = 0.654 + 0.34 * x - y
      const top = y - 0.778
      return max(side, front, bot, top, 0.08 - z, (side + front + 0.015) * 0.707)
    }
    // Cheek rock flares
    for (const s of [-1, 1]) {
      ball('head', 'helm', [s * 0.172, 0.785, 0.132], [0.068, 0.064, 0.092], { g: headG, k: 0.014 })
      // Back-side neck armor crest
      ball('head', 'helm', [s * 0.135, 0.855, 0.025], [0.085, 0.072, 0.085], { g: headG, k: 0.015 })
    }
    // Recessed dark eye sockets (subtle negative carve under brow!)
    for (const s of [-1, 1]) {
      S.ball([s * 0.082, 0.798, 0.285], [0.048, 0.026, 0.036], coat('eye'), {
        neg: true, k: 0.006, res: 0.016, ax: frame([s * 0.32, 0.94, 0])
      })
      // Eye bulge nestled inside socket for crisp glowing amber eye
      ball('head', 'eye', [s * 0.078, 0.795, 0.264], [0.044, 0.024, 0.028], { k: 0.005, ax: frame([s * 0.34, 0.94, 0]) })
    }

    // Twin curved serrated golden amber brow horns!
    for (const s of [-1, 1]) {
      const hornG = ++group
      // Main curved golden horn sweeping up and slightly inward
      const hPath = [
        [s * 0.115, 0.875, 0.185],
        [s * 0.172, 0.955, 0.205],
        [s * 0.186, 1.045, 0.202],
        [s * 0.168, 1.125, 0.185]
      ]
      tube('head', 'amber', hPath, t => 0.044 * (1 - 0.76 * t) + 0.008 * sin(PI * t), 0.009, { g: hornG, k: 0.006 })
      // Secondary short jagged inner tine/notch on each horn
      tube('head', 'amber', [
        [s * 0.158, 0.955, 0.198],
        [s * 0.132, 1.028, 0.215]
      ], 0.024, 0.008, { g: hornG, k: 0.005 })
    }

    // --- ARMS & LEGS (symmetrical) ---
    for (const s of [-1, 1]) {
      const side = s > 0 ? 'L' : 'R', arm = 'arm' + side, leg = 'leg' + side
      const mir = ([x, y, z]) => [s * x, y, z]

      // Large overlapping faceted stone shoulder pauldron
      const pauldron = ball(arm, 'armor', mir([0.295, 0.675, 0.008]), [0.128, 0.105, 0.132], { k: 0.012 })
      pauldron.sd = (X, y, z) => {
        const x = s * X - 0.295, dy = y - 0.675, dz = z - 0.008
        const r = hypot(x / 0.125, dy / 0.102, dz / 0.126) - 1
        const cap = -dy - 0.072 - 0.22 * x
        const ridge = dy - 0.095 + 0.28 * abs(dz) + 0.15 * max(0, x)
        return max(r * 0.11, cap, ridge)
      }
      // Secondary lower pauldron skirt lip
      ball(arm, 'armor', mir([0.332, 0.605, 0.008]), [0.092, 0.048, 0.098], { k: 0.008 })

      // Reddish-brown leathery bicep peeking between pauldron and forearm bracer
      tube(arm, 'chitin', [mir([0.275, 0.64, 0.01]), mir([0.365, 0.51, 0.02])], 0.076, 0.068, { k: 0.018 })

      // Heavy angular stone forearm bracer
      const bracerG = ++group
      tube(arm, 'armor', [mir([0.365, 0.525, 0.015]), mir([0.405, 0.375, 0.078])], 0.088, 0.096, { g: bracerG, k: 0.014 })
      // Elbow guard flare on outer forearm
      ball(arm, 'armor', mir([0.415, 0.505, -0.015]), [0.056, 0.082, 0.068], { g: bracerG, k: 0.01 })

      // Chunky armored brawler fist
      const fistG = ++group
      ball(arm, 'armor', mir([0.408, 0.305, 0.095]), [0.095, 0.088, 0.092], { g: fistG, k: 0.012 })
      // Curled fingers / thumb forming solid fist silhouette
      ball(arm, 'chitin', mir([0.375, 0.258, 0.115]), [0.068, 0.052, 0.062], { g: fistG, k: 0.01 })
      tube(arm, 'armor', [mir([0.342, 0.315, 0.145]), mir([0.325, 0.265, 0.155])], 0.036, 0.028, { g: fistG, k: 0.008 })

      // 3 glowing golden amber knuckle studs along outer fist!
      for (const [ky, kz] of [[0.332, 0.135], [0.296, 0.148], [0.268, 0.125]]) {
        ball(arm, 'amber', mir([0.478, ky, kz]), [0.028, 0.025, 0.025], { k: 0.004 })
      }

      // --- LEGS ---
      // Hip joint under-chitin
      tube(leg, 'chitin', [mir([0.135, 0.35, 0.01]), mir([0.195, 0.22, 0.025])], 0.092, 0.078, { k: 0.02 })
      // Faceted stone thigh armor plate
      const thigh = ball(leg, 'armor', mir([0.195, 0.285, 0.035]), [0.098, 0.105, 0.095], { k: 0.012 })
      thigh.sd = (X, y, z) => {
        const x = s * X - 0.195, dy = y - 0.285, dz = z - 0.035
        return max(hypot(x / 0.098, dy / 0.105, dz / 0.096) - 1, abs(x) - 0.088) * 0.095
      }
      // Angular knee guard
      ball(leg, 'armor', mir([0.215, 0.195, 0.088]), [0.066, 0.056, 0.052], { k: 0.008 })
      // Armored shin / greave
      tube(leg, 'armor', [mir([0.215, 0.195, 0.02]), mir([0.232, 0.068, 0.028])], 0.082, 0.092, { k: 0.014 })
      // Broad armored foot
      ball(leg, 'armor', mir([0.238, 0.048, 0.058]), [0.102, 0.056, 0.118], { k: 0.012 })
      // 3 stubby dark stone foot claws
      for (const i of [-1, 0, 1]) {
        const cx = 0.242 + i * 0.052, cz = 0.145 - 0.02 * abs(i)
        tube(leg, 'claw', [mir([cx, 0.042, cz]), mir([cx + i * 0.022, 0.014, cz + 0.062])], 0.028, 0.009, { k: 0.005 })
      }
    }

    let field, mesh
    if (options) {
      field = S.modelSource().field
      const bounds = { min: [-0.58, -0.05, -0.44], max: [0.58, 1.20, 0.42] }
      const resolution = 0.0145
      const raw = connectedSurface(K.model.fromSdf((x, y, z) => {
        const d = max(field.sdf(x, y + 0.012 * fade(0.06, 0, y), z), -y)
        return d < 0 ? min(-0.0002, d) : max(0.0002, d)
      }, { bounds, resolution, method: 'tetrahedra', maxCells: 950000 }))
      const { points, triangles, status } = K.procedural.geometry.simplifyQEM(
        { points: raw.points, triangles: raw.faces },
        { target: options.targetTriangles ?? 9000, minNormal: 0.18, maxPairs: 5400000 }
      )
      if (status !== 'ok') throw new Error('Saplet reduction failed: ' + status)
      const topology = { points: points.map(p => p.slice()), faces: triangles, closed: true }
      mesh = K.model.fromSculpt(S, { name: 'Saplet', fur: false, bounds, resolution, topology })
      for (const p of mesh.points) if (p[1] < 0.001) p[1] = 0
      mesh.sampleSurface = sampleSurface
    }

    function sampleSurface(p, n) {
      const [X, y, z] = p, x = abs(X)
      const { material, tag, distance } = field.surfaceAt(X, y, z)
      const kind = material.kind
      const warp = B.n3(X * 8, y * 8, z * 8) - 0.5
      const brush = strokes(B, x + 0.25 * z, y - 0.22 * x, z + 0.24 * y) + 0.06 * warp
      const grain = B.n3(42 * X, 42 * y, 42 * z) - 0.5
      const light = fade(-0.78, 0.85, n[1] + 0.24 * n[2] - 0.1 * n[0] + brush * 0.7)

      // Exact Saplet character sheet palette (rich earthy slate-brown stone chitin)
      const stoneDark = [56, 46, 41]
      const stoneMid = [96, 81, 72]
      const stoneLight = [138, 121, 107]
      const ink = [30, 23, 21]
      const chitinDark = [76, 41, 34]
      const chitinLight = [122, 72, 57]
      const amberDeep = [194, 98, 14]
      const amberMid = [245, 170, 30]
      const amberTip = [255, 230, 152]

      let c = mix(stoneDark, stoneLight, light)
      let roughness = 0.72, shade = 1, emission = [0, 0, 0]

      if (kind === 'amber') {
        // Faceted glowing golden amber (horns, shell droplets, knuckle studs)
        const h = tag === 'head' ? fade(0.87, 1.11, y) : fade(-0.4, 0.7, n[1] + 0.35 * n[2])
        const facet = fade(0.35, 0.65, B.n3(X * 24, y * 24, z * 24))
        c = mix(amberDeep, amberMid, h * 0.75 + facet * 0.25)
        c = mix(c, amberTip, fade(0.68, 0.98, h) * 0.75 + fade(0.55, 0.92, n[1] + 0.3 * n[2]) * 0.25)
        roughness = 0.20
        const glow = tag === 'head' ? 0.14 + 0.14 * h : 0.26 + 0.16 * facet
        emission = [glow * 1.0, glow * 0.58, glow * 0.08]
        return { color: c.map(a => min(1, a / 255) ** 2.2), normal: n, roughness, metallic: 0.06, emission }
      }

      if (kind === 'chitin') {
        c = mix(chitinDark, chitinLight, light)
        roughness = 0.62
        // Subtle segmented muscle crease on under-chitin
        const rib = fade(0.012, 0.002, abs(((y * 16 + warp * 0.3) % 1) - 0.5))
        shade *= 1 - 0.18 * rib
      } else if (kind === 'claw') {
        c = mix([68, 57, 51], [156, 138, 118], fade(0.055, 0.012, y) * 0.5 + light * 0.5)
        roughness = 0.44
      } else if (kind === 'shell') {
        // Polygonal rock-chitin fracture seams across back dome
        const crack1 = abs(sin(X * 14 + y * 11 + warp * 1.8) + cos(y * 16 - X * 9))
        const crack2 = abs(sin(X * 21 - y * 15 + 1.2) + sin(y * 12 + z * 14))
        const seam = max(
          fade(0.018, 0.003, x) * fade(0.74, 0.66, y),
          fade(0.016, 0.003, abs(y - 0.71 + 0.65 * x)),
          fade(0.11, 0.02, min(crack1, crack2)) * 0.68
        )
        const patch = fade(0.32, 0.68, B.n3(X * 11, y * 11, z * 11))
        c = mix(stoneDark, stoneMid, light * 0.7 + patch * 0.3)
        c = mix(c, stoneLight, fade(0.55, 0.92, light) * 0.55)
        // Warm amber glow bleed around back shell droplets
        let nearDrop = 1
        for (const [dx, dy, dz] of droplets) nearDrop = min(nearDrop, hypot(X - dx, y - dy, z - dz))
        const warmBleed = fade(0.088, 0.032, nearDrop)
        c = mix(c, [215, 138, 36], warmBleed * 0.45)
        emission = [warmBleed * 0.09, warmBleed * 0.045, warmBleed * 0.005]
        c = mix(c, ink, seam * 0.82)
        roughness = 0.76
      } else if (kind === 'armor' || kind === 'helm') {
        // Faceted rock armor with dark stone plate bevels and subtle cracks
        const facetNoise = B.n3(X * 16, y * 16, z * 16)
        c = mix(stoneDark, stoneMid, light * 0.65 + facetNoise * 0.35)
        c = mix(c, stoneLight, fade(0.58, 0.94, light) * 0.7)
        // Subtle bevel highlight on upward edges
        const edgeHi = fade(0.45, 0.85, n[1]) * fade(0.42, 0.7, facetNoise)
        c = mix(c, [186, 170, 152], edgeHi * 0.32)
        // Dark cracks
        const cr = abs(sin(X * 26 + y * 19 + warp * 1.5) + cos(y * 23 - z * 17))
        c = mix(c, ink, fade(0.08, 0.015, cr) * 0.38)
        roughness = 0.70

        if (tag === 'head' && z > 0.16) {
          // Dark jagged interlocking jaw/teeth line!
          const toothWave = 0.017 * (1 - 2 * abs(((x * 26) % 1) - 0.5))
          const mouthY = 0.735 + 0.16 * x + toothWave
          const mouth = fade(0.011, 0.002, abs(y - mouthY)) * fade(0.145, 0.105, x) * fade(0.20, 0.255, z)
          c = mix(c, [24, 18, 17], mouth * 0.95)
          // Center nasal bridge highlight + dark brow crease
          const browLine = abs(y - 0.818 - 0.35 * x)
          c = mix(c, ink, fade(0.014, 0.003, browLine) * fade(0.15, 0.08, x) * fade(0.21, 0.27, z) * 0.75)
        }
      }

      // Fierce glowing golden-orange almond eyes!
      if (tag === 'head' && z > 0.20 && y > 0.755 && y < 0.845 && kind !== 'amber') {
        const ex = (x - 0.082) / 0.044
        const ey = (y - 0.795 - 0.34 * (x - 0.082)) / 0.019
        const ed = hypot(ex, ey)
        if (ed < 1.32) {
          c = mix(c, [24, 16, 16], fade(1.32, 0.96, ed))
          if (ed < 0.98) {
            const core = fade(0.95, 0.22, ed)
            const eyeC = mix([228, 92, 12], [255, 224, 92], core)
            const glow = 0.55 * core + 0.18
            return {
              color: eyeC.map(a => min(1, a / 255) ** 2.2),
              normal: n,
              roughness: 0.18,
              metallic: 0,
              emission: [glow, glow * 0.56, glow * 0.06]
            }
          }
        }
      }

      // Crevice ambient occlusion from SDF clearance
      const clearance = field.sdf(X + 0.048 * n[0], y + 0.048 * n[1], z + 0.048 * n[2]) - distance
      shade *= 0.86 * (1 + 0.45 * brush + 0.06 * grain) * (1 - 0.38 * fade(0.046, 0.003, clearance))
      if (y < 0.06) shade *= 1 - 0.28 * fade(0.055, 0.002, y)

      return {
        color: c.map(a => min(1, max(0, a * shade / 255)) ** 2.2),
        normal: n,
        roughness: max(0.15, min(0.95, roughness + 0.06 * grain)),
        metallic: 0,
        emission
      }
    }

    S.bake()
    const W = B.finish({ cam: { target: [0, 0.55, 0], dist: 3.1, pitch: 0.12, yaw: 0.45 } })
    for (const name in parts) parts[name].ids = tags[name]
    function pose(t, dt, pup) {
      const a = t * 2 * PI / 2.8
      pup.pose.head = { rot: [2.5 * sin(a), 4 * cos(a), 1.5 * sin(a)] }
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
    if (model.joints.length !== 6 || skin.some(row => row.some(([i, w]) => i < 0 || i >= 6 || w < 0 || !Number.isFinite(w)))) {
      throw new Error('Incomplete Saplet skin')
    }
    model.meshes[0].weights = skin
    return model
  }
  return { id: 'saplet', name: 'Saplet', seed: 73, build: seed => build(seed), model: (seed, options = {}) => build(seed, options) }
}
