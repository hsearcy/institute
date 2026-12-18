const { fade, mix, strokes } = require('./starter-finish')
const eyePaint = require('./starter-eye')
const { abs, atan2, cos, hypot, max, min, PI, sin } = Math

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
  if (size < points.length * 0.99) throw new Error('Disconnected Loomcap part')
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
    joint('body', [0, 0.28, 0])
    joint('head', [0, 0.45, 0.01], 0.115)
    for (const s of [1, -1]) joint(s > 0 ? 'armL' : 'armR', [s * 0.175, 0.375, 0.01], 0.085)
    for (const s of [1, -1]) joint(s > 0 ? 'legL' : 'legR', [s * 0.095, 0.135, 0.01], 0.085)

    let group = 0
    const coat = (kind, detail) => ({ r: [1, 2, 3, 4], kind, detail })
    const ball = (tag, kind, p, r, opts = {}) =>
      S.ball(p, r, coat(kind, opts.detail), { tag, k: opts.k ?? 0.022, g: opts.g ?? ++group, res: 0.016, ax: opts.ax })
    const tube = (tag, kind, path, r, end, opts = {}) =>
      S.tube(path, r, end, coat(kind, opts.detail), { tag, k: opts.k ?? 0.018, g: opts.g ?? ++group, res: 0.014 })

    function frame(dir) {
      const v = V.norm(dir)
      const ref = abs(v[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]
      const u = V.norm(V.cross(v, ref))
      return [u, v, V.cross(u, v)]
    }

    // --- CHUBBY PALE BIRCH-CREAM BODY (plump pear-shaped mushroom stem torso) ---
    const bodyG = ++group
    ball('body', 'stem', [0, 0.255, 0.005], [0.215, 0.175, 0.195], { g: bodyG, k: 0.045 })
    ball('body', 'stem', [0, 0.375, 0.005], [0.168, 0.125, 0.158], { g: bodyG, k: 0.045 })

    // --- LEAFY GREEN MOSS NECK COLLAR (10 overlapping lush pointed woodland leaves) ---
    const leafCount = 10
    for (let i = 0; i < leafCount; i++) {
      const angle = (i / leafCount) * 2 * PI + 0.08
      const ca = cos(angle), sa = sin(angle)
      const isFront = ca > 0.45
      const len = isFront ? 0.135 : 0.122
      const droop = isFront ? -0.62 : -0.48
      const base = [sa * 0.128, 0.448, ca * 0.126]
      const dir = V.norm([sa * 0.88, droop, ca * 0.88])
      const ax = frame(dir)
      const mid = V.mad(base, dir, len * 0.52)
      const lf = ball('body', 'leaf', mid, [0.085, len * 0.62, 0.032], { k: 0.008, ax })
      lf.sd = (x, y, z) => {
        const [u, v, w] = lf.sourceLocal([x, y, z])
        const t = (v + len * 0.5) / len
        // Broad overlapping pointed leaf silhouette
        const width = 0.072 * max(0.08, sin(PI * min(1, max(0, t * 0.94 + 0.04))) ** 0.68)
        const thick = 0.022 * (1 - 0.42 * max(0, t))
        return max(hypot(u / width, w / thick) - 1, -v - len * 0.52, v - len * 0.5) * 0.030
      }
    }
    // Inner leaf collar ring base so there are never cream gaps between leaf roots
    ball('body', 'leaf', [0, 0.438, 0.005], [0.185, 0.038, 0.175], { k: 0.014 })

    // --- CHUBBY BIRCH-CREAM HEAD / FACE ---
    const headG = ++group
    ball('head', 'face', [0, 0.545, 0.015], [0.188, 0.145, 0.175], { g: headG, k: 0.025 })
    // Subtle chubby lower cheeks
    for (const s of [-1, 1]) {
      ball('head', 'face', [s * 0.095, 0.515, 0.095], [0.092, 0.072, 0.082], { g: headG, k: 0.032 })
    }

    // --- WIDE FLUTED TERRACOTTA-MAHOGANY MUSHROOM CAP + LUMINOUS TURQUOISE GILLS ---
    const capTilt = 0.145
    const ct = cos(capTilt), st = sin(capTilt)
    function capLocal(x, y, z) {
      const dy = y - 0.650, dz = z + 0.020
      return [x, dy * ct - dz * st, dy * st + dz * ct]
    }
    const capR = 0.452
    const cap = ball('head', 'cap', [0, 0.76, -0.02], [0.49, 0.30, 0.48], { k: 0.014 })
    cap.sd = (x, y, z) => {
      const [lx, ly, lz] = capLocal(x, y, z)
      const r = hypot(lx, lz)
      const ang = atan2(lx, lz)
      const rn = r / capR
      const scallop = 0.012 * cos(ang * 9 + 0.3) * fade(0.45, 0.95, rn)
      // Wide cozy bell-parasol dome curving down cleanly to a plump rounded rim
      const domeTop = 0.278 * (1 - rn * rn * 0.92) + 0.036 * cos(PI * min(1, rn)) - 0.012 * rn + scallop * 0.4
      const gillBottom = -0.042 + 0.072 * (1 - rn * rn) - 0.014 * fade(0.75, 1.0, rn)
      const radialFlute = 0.006 * sin(ang * 24) * fade(0.28, 0.86, rn) * fade(0.05, -0.04, ly - gillBottom)
      const outer = r - (capR + scallop)
      const dTop = ly - domeTop
      const dBot = gillBottom - ly + radialFlute
      const lipRound = hypot(max(0, outer + 0.036), max(0, dTop + 0.036), max(0, dBot + 0.026)) - 0.036
      return max(lipRound, dTop, dBot, outer) * 0.72
    }

    // Separate sculpted luminous turquoise gill underside tucked STRICTLY underneath the cap dome!
    const gills = ball('head', 'gill', [0, 0.64, -0.015], [0.395, 0.115, 0.385], { k: 0.008 })
    gills.sd = (x, y, z) => {
      const [lx, ly, lz] = capLocal(x, y, z)
      const r = hypot(lx, lz)
      const ang = atan2(lx, lz)
      const rn = r / 0.385
      const ridge = 0.008 * sin(ang * 26) * fade(0.22, 0.88, rn)
      // Stay well below the terracotta cap top so cyan NEVER pokes through the top rim!
      const top = ly - (0.048 * (1 - rn * rn) - 0.008)
      const bot = (-0.046 + 0.074 * (1 - rn * rn)) - ly + ridge
      return max(r - 0.385, top, bot) * 0.75
    }

    // Glowing pale cyan-teal bulbous spots dotted across the terracotta cap!
    const spotDefs = [
      // [azimuth, radialFraction, radiusU, radiusV]
      [0.42, 0.38, 0.056, 0.044],
      [-0.58, 0.54, 0.060, 0.048],
      [1.22, 0.62, 0.054, 0.044],
      [-1.38, 0.42, 0.042, 0.035],
      [2.15, 0.56, 0.060, 0.048],
      [-2.25, 0.58, 0.056, 0.044],
      [2.92, 0.44, 0.046, 0.036],
      [-0.12, 0.76, 0.036, 0.030],
      [0.85, 0.80, 0.034, 0.028],
      [-1.02, 0.76, 0.040, 0.032],
      [1.75, 0.78, 0.034, 0.028],
      [-2.85, 0.72, 0.038, 0.030]
    ]
    const spotCenters = []
    for (const [ang, rn, ru, rv] of spotDefs) {
      const r = rn * capR
      const lx = sin(ang) * r
      const lz = cos(ang) * r
      const ly = 0.278 * (1 - rn * rn * 0.92) + 0.036 * cos(PI * min(1, rn)) - 0.012 * rn - 0.008
      const wy = 0.650 + ly * ct + lz * st
      const wz = -0.020 - ly * st + lz * ct
      spotCenters.push([lx, wy, wz, ru])
      const normalDir = V.norm([lx * 1.4, 0.40, lz * 1.4])
      ball('head', 'spot', [lx, wy, wz], [ru, rv * 0.50, ru], { k: 0.005, ax: frame(normalDir) })
    }

    // --- STUBBY ARMS & LEGS ---
    for (const s of [-1, 1]) {
      const side = s > 0 ? 'L' : 'R', arm = 'arm' + side, leg = 'leg' + side
      const mir = ([x, y, z]) => [s * x, y, z]

      // Chubby tapered stub arm angled gently outward-downward
      tube(arm, 'stem', [mir([0.165, 0.375, 0.015]), mir([0.245, 0.295, 0.035]), mir([0.285, 0.225, 0.048])],
        0.068, 0.038, { k: 0.022 })

      // Stubby root leg + flat planted cute foot
      tube(leg, 'stem', [mir([0.102, 0.145, 0.008]), mir([0.108, 0.052, 0.022])], 0.072, 0.062, { k: 0.018 })
      ball(leg, 'stem', mir([0.112, 0.035, 0.045]), [0.068, 0.042, 0.088], { k: 0.014 })
    }

    // --- LEFT WRIST VINE + GLOWING TURQUOISE SPORE-LANTERN BUD (armL, +X side!) ---
    const vineG = ++group
    // Green vine cuff wrapped solidly around left wrist
    tube('armL', 'vine', [
      [0.245, 0.285, 0.008],
      [0.285, 0.278, 0.055],
      [0.298, 0.258, 0.085],
      [0.272, 0.242, 0.022]
    ], 0.016, 0.016, { g: vineG, k: 0.008 })
    // Cute tiny sprout leaf sticking up from wrist vine
    tube('armL', 'leaf', [[0.288, 0.275, 0.058], [0.335, 0.318, 0.068]], 0.020, 0.008, { g: vineG, k: 0.006 })
    // Sturdy little vine hanger descending directly from wrist to lantern bud (thick enough for watertight mesh!)
    tube('armL', 'vine', [
      [0.286, 0.252, 0.062],
      [0.298, 0.198, 0.072]
    ], 0.018, 0.016, { g: vineG, k: 0.006 })
    // Little green leafy calyx cap on top of the spore-lantern bud
    ball('armL', 'leaf', [0.298, 0.188, 0.072], [0.038, 0.022, 0.038], { g: vineG, k: 0.006 })
    // Glowing pale turquoise teardrop spore-lantern bud!
    const lantern = ball('armL', 'lantern', [0.298, 0.142, 0.072], [0.044, 0.052, 0.044], { k: 0.006 })
    lantern.sd = (x, y, z) => {
      const dx = x - 0.298, dy = y - 0.142, dz = z - 0.072
      const r = hypot(dx, dz)
      const ang = atan2(dx, dz)
      const petal = 0.003 * cos(ang * 5)
      const taper = 1 - 0.25 * max(0, -dy / 0.052)
      return (hypot(r / (0.043 * taper + petal), dy / 0.052) - 1) * 0.045
    }

    let field, mesh
    if (options) {
      field = S.modelSource().field
      const bounds = { min: [-0.52, -0.05, -0.52], max: [0.52, 1.05, 0.50] }
      const resolution = 0.0135
      const raw = connectedSurface(K.model.fromSdf((x, y, z) => {
        const d = max(field.sdf(x, y + 0.010 * fade(0.05, 0, y), z), -y)
        return d < 0 ? min(-0.0002, d) : max(0.0002, d)
      }, { bounds, resolution, method: 'tetrahedra', maxCells: 950000 }))
      const { points, triangles, status } = K.procedural.geometry.simplifyQEM(
        { points: raw.points, triangles: raw.faces },
        { target: options.targetTriangles ?? 9000, minNormal: 0.18, maxPairs: 5400000 }
      )
      if (status !== 'ok') throw new Error('Loomcap reduction failed: ' + status)
      const topology = { points: points.map(p => p.slice()), faces: triangles, closed: true }
      mesh = K.model.fromSculpt(S, { name: 'Loomcap', fur: false, bounds, resolution, topology })
      for (const p of mesh.points) if (p[1] < 0.001) p[1] = 0
      mesh.sampleSurface = sampleSurface
    }

    function sampleSurface(p, n) {
      const [X, y, z] = p, x = abs(X)
      const { material, tag, distance } = field.surfaceAt(X, y, z)
      const kind = material.kind
      const warp = B.n3(X * 7, y * 7, z * 7) - 0.5
      const brush = strokes(B, x * 1.1 + 0.15 * z, y * 1.4, z * 1.1 + 0.15 * y) + 0.05 * warp
      const grain = B.n3(44 * X, 44 * y, 44 * z) - 0.5
      const light = fade(-0.78, 0.85, n[1] + 0.22 * n[2] - 0.08 * n[0] + brush * 0.65)

      // Exact Loomcap character sheet palette!
      const creamShadow = [174, 146, 114]
      const creamLight = [234, 218, 192]
      const capDark = [78, 28, 20]
      const capMid = [148, 56, 36]
      const capHi = [184, 86, 52]
      const leafDark = [54, 82, 36]
      const leafLight = [110, 144, 62]
      const cyanDeep = [72, 202, 196]
      const cyanBright = [182, 246, 238]

      let c = mix(creamShadow, creamLight, light)
      let roughness = 0.72, shade = 1, emission = [0, 0, 0]

      if (kind === 'spot') {
        // Glowing pale cyan-teal cap spot (soft luminous aqua, not blown out pure white)
        const glow = 0.14 + 0.14 * fade(-0.2, 0.85, n[1])
        c = mix([92, 208, 200], [186, 246, 240], 0.45 + 0.50 * light)
        roughness = 0.30
        return {
          color: c.map(a => min(1, a / 255) ** 2.2),
          normal: n,
          roughness,
          metallic: 0,
          emission: [glow * 0.32, glow * 0.94, glow * 0.90]
        }
      }

      if (kind === 'lantern') {
        // Luminous glowing turquoise spore-lantern bud!
        const dy = (y - 0.142) / 0.052
        const core = fade(0.9, -0.3, abs(dy))
        c = mix([94, 224, 212], [228, 255, 250], 0.48 + 0.45 * core)
        // Subtle petal seam lines on lantern bud
        const ang = atan2(X - 0.298, z - 0.072)
        const rib = fade(0.08, 0.01, abs(sin(ang * 2.5)))
        c = mix(c, [72, 182, 172], rib * 0.35)
        const glow = 0.42 + 0.28 * core
        return {
          color: c.map(a => min(1, a / 255) ** 2.2),
          normal: n,
          roughness: 0.20,
          metallic: 0,
          emission: [glow * 0.32, glow * 0.98, glow * 0.92]
        }
      }

      if (kind === 'gill' || (kind === 'cap' && n[1] < -0.35)) {
        // Luminous turquoise fluted gills underneath the cap!
        const [lx, , lz] = capLocal(X, y, z)
        const r = hypot(lx, lz)
        const ang = atan2(lx, lz)
        const flute = 0.5 + 0.5 * sin(ang * 26)
        const rimFade = fade(0.41, 0.22, r)
        c = mix([58, 180, 176], cyanBright, flute * 0.52 + rimFade * 0.40)
        // Mahogany rim border right at the very outer cap edge
        const edgeLip = fade(0.385, 0.435, r)
        c = mix(c, capDark, edgeLip * 0.92)
        const glow = (1 - edgeLip) * (0.16 + 0.16 * rimFade + 0.08 * flute)
        return {
          color: c.map(a => min(1, a / 255) ** 2.2),
          normal: n,
          roughness: 0.42,
          metallic: 0,
          emission: [glow * 0.28, glow * 0.94, glow * 0.90]
        }
      }

      if (kind === 'cap') {
        // Warm terracotta-mahogany fluted mushroom cap with soft cyan halo around spots
        const [lx, ly, lz] = capLocal(X, y, z)
        const r = hypot(lx, lz)
        const ang = atan2(lx, lz)
        const radialStripes = 0.5 + 0.5 * sin(ang * 14 + warp * 1.2)
        const topGrad = fade(0.42, 0.08, r)
        c = mix(capDark, capMid, fade(-0.25, 0.72, n[1]) * 0.68 + topGrad * 0.32)
        c = mix(c, capHi, fade(0.55, 0.92, light) * 0.55 + radialStripes * 0.12)
        // Dark mahogany outline near outer scalloped rim
        c = mix(c, [72, 26, 20], fade(0.36, 0.43, r) * 0.55)
        // Subtle glowing aqua rim bleed around each cap spot
        let nearSpot = 1
        for (const [sx, sy, sz, sr] of spotCenters) {
          nearSpot = min(nearSpot, hypot(X - sx, y - sy, z - sz) - sr)
        }
        const halo = fade(0.032, 0.002, nearSpot)
        c = mix(c, [120, 224, 214], halo * 0.38)
        emission = [halo * 0.04, halo * 0.14, halo * 0.13]
        roughness = 0.56
      } else if (kind === 'leaf' || kind === 'vine') {
        const vein = fade(0.015, 0.002, abs(sin((X * 26 + z * 26) + warp)))
        c = mix(leafDark, leafLight, light * 0.78 + 0.18)
        c = mix(c, [58, 84, 42], vein * 0.32)
        roughness = 0.64
      } else if (kind === 'face' || kind === 'stem') {
        // Soft organic vertical mushroom-stem fiber texture
        const fiber = B.n3(X * 42, y * 10, z * 42) - 0.5
        c = mix(creamShadow, creamLight, light * 0.78 + 0.16 + fiber * 0.12)
        // Soft luminous turquoise bounce light on upper head from the glowing gills above!
        if (tag === 'head') {
          const gillBounce = fade(0.54, 0.65, y)
          c = mix(c, [168, 240, 232], gillBounce * 0.35)
          emission = [gillBounce * 0.02, gillBounce * 0.07, gillBounce * 0.068]
        }
        // Subtle turquoise bounce on left lower tummy near the glowing spore-lantern!
        const lanternDist = hypot(X - 0.298, y - 0.142, z - 0.072)
        const lanternBounce = fade(0.22, 0.06, lanternDist)
        c = mix(c, [152, 238, 228], lanternBounce * 0.35)
        emission = [
          emission[0] + lanternBounce * 0.03,
          emission[1] + lanternBounce * 0.10,
          emission[2] + lanternBounce * 0.095
        ]

        // Cute face details: big glossy warm amber-gold eyes, rosy cheeks, sweet curved smile!
        if (tag === 'head' && z > 0.105 && y > 0.45 && y < 0.62) {
          // Big expressive warm amber-gold eyes using starter-eye
          const eye = eyePaint(X, y, 0.068, 0.542, 0.036, 0.042, [216, 134, 24])
          if (eye) return { ...eye, normal: n, roughness: 0.18 }

          // Rosy peach-pink blush cheeks below and outside the eyes
          const blush = fade(1, 0.15, hypot((x - 0.112) / 0.046, (y - 0.502) / 0.028))
          c = mix(c, [224, 128, 114], blush * 0.78)

          // Sweet friendly curved smile centered between the cheeks!
          const smileCurve = 0.504 + 2.8 * x * x
          const smile = fade(0.0065, 0.0015, abs(y - smileCurve)) * fade(0.044, 0.032, x) * fade(0.145, 0.168, z)
          c = mix(c, [94, 52, 42], smile * 0.92)
        }
        // Subtle root-toe crease lines on feet
        if (y < 0.075 && z > 0.075) {
          const toeCrease = fade(0.008, 0.002, abs(x - 0.112)) * fade(0.055, 0.015, y)
          c = mix(c, [136, 108, 82], toeCrease * 0.45)
        }
        roughness = 0.72
      }

      const clearance = field.sdf(X + 0.045 * n[0], y + 0.045 * n[1], z + 0.045 * n[2]) - distance
      shade *= 0.90 * (1 + 0.35 * brush + 0.05 * grain) * (1 - 0.30 * fade(0.042, 0.003, clearance))
      if (y < 0.04) shade *= 1 - 0.22 * fade(0.038, 0.002, y)

      return {
        color: c.map(a => min(1, max(0, a * shade / 255)) ** 2.2),
        normal: n,
        roughness: max(0.18, min(0.95, roughness + 0.05 * grain)),
        metallic: 0,
        emission
      }
    }

    S.bake()
    const W = B.finish({ cam: { target: [0, 0.48, 0], dist: 2.8, pitch: 0.1, yaw: 0.45 } })
    for (const name in parts) parts[name].ids = tags[name]
    function pose(t, dt, pup) {
      const a = t * 2 * PI / 2.6
      pup.pose.head = { rot: [3 * sin(a), 5 * cos(a), 2.5 * sin(a)] }
      pup.pose.armL = { rot: [6 * sin(a), 0, 5 * cos(a)] }
      pup.pose.armR = { rot: [-5 * sin(a), 0, -4 * cos(a)] }
    }
    const puppet = K.puppet(W, { parts, pose })
    if (!mesh) return W
    const clips = [{ name: 'Idle', duration: 2.6, pose }]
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
      throw new Error('Incomplete Loomcap skin')
    }
    model.meshes[0].weights = skin
    return model
  }
  return { id: 'loomcap', name: 'Loomcap', seed: 53, build: seed => build(seed), model: (seed, options = {}) => build(seed, options) }
}
