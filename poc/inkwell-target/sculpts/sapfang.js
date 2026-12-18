const { fade, mix, strokes } = require('./starter-finish')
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
  if (size < points.length * 0.99) throw new Error('Disconnected Sapfang part')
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
    joint('body', [0, 0.58, 0])
    joint('head', [0, 1.03, 0.09], 0.145)
    for (const s of [1, -1]) joint(s > 0 ? 'armL' : 'armR', [s * 0.315, 0.94, 0.01], 0.135)
    for (const s of [1, -1]) joint(s > 0 ? 'legL' : 'legR', [s * 0.165, 0.47, 0.01], 0.135)

    let group = 0
    const coat = (kind, detail) => ({ r: [1, 2, 3, 4], kind, detail })
    const ball = (tag, kind, p, r, opts = {}) =>
      S.ball(p, r, coat(kind, opts.detail), { tag, k: opts.k ?? 0.016, g: opts.g ?? ++group, res: 0.02, ax: opts.ax })
    const tube = (tag, kind, path, r, end, opts = {}) =>
      S.tube(path, r, end, coat(kind, opts.detail), { tag, k: opts.k ?? 0.016, g: opts.g ?? ++group, res: 0.018 })

    function frame(dir) {
      const v = V.norm(dir)
      const ref = abs(v[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]
      const u = V.norm(V.cross(v, ref))
      return [u, v, V.cross(u, v)]
    }

    // Faceted amber crystal spike helper (tapered hexagonal/faceted crystal cone)
    function spike(tag, base, tip, r) {
      const dir = V.sub(tip, base)
      const len = V.len(dir)
      const ax = frame(dir)
      const mid = V.lerp(base, tip, 0.5)
      const sp = ball(tag, 'amber', mid, [r * 1.15, len * 0.56, r * 1.15], { k: 0.005, ax })
      sp.sd = (x, y, z) => {
        const [u, v, w] = sp.sourceLocal([x, y, z])
        const t = (v + len * 0.5) / len
        const rad = r * max(0.08, 1.0 - 0.88 * max(0, t - 0.12) / 0.88)
        // Hexagonal prism facet cross-section
        const au = abs(u), aw = abs(w)
        const hex = max(au, au * 0.5 + aw * 0.866) - rad
        return max(hex, -v - len * 0.52, v - len * 0.5)
      }
      return sp
    }

    // --- UNDER-CHITIN TORSO CORE ---
    const coreG = ++group
    ball('body', 'chitin', [0, 0.80, 0.005], [0.248, 0.235, 0.185], { g: coreG, k: 0.035 })
    ball('body', 'chitin', [0, 0.56, 0.005], [0.182, 0.175, 0.155], { g: coreG, k: 0.035 })
    ball('body', 'chitin', [0, 0.98, 0.04], [0.205, 0.145, 0.172], { g: coreG, k: 0.03 })

    // --- UPPER BACK PRONOTUM ARMOR COLLAR + 2 AMBER SPIKES ---
    const backCollar = ball('body', 'armor', [0, 1.02, -0.09], [0.295, 0.165, 0.185], { k: 0.015 })
    backCollar.sd = (X, y, z) => {
      const x = abs(X)
      const d = hypot(x / 0.29, (y - 1.015) / 0.155, (z + 0.075) / 0.175) - 1
      return max(d * 0.16, 0.88 - y - 0.22 * x, z - 0.02)
    }
    for (const s of [-1, 1]) {
      spike('body', [s * 0.135, 1.01, -0.185], [s * 0.175, 1.095, -0.265], 0.034)
    }

    // --- FOLDED AMBER-VEINED ELYTRA WING COVERS + TRANSLUCENT GOLDEN INNER WINGS ---
    for (const s of [-1, 1]) {
      // Pointed armored elytron wing-cover sweeping down the back!
      const el = ball('body', 'elytra', [s * 0.145, 0.72, -0.22], [0.165, 0.34, 0.155], {
        k: 0.01,
        ax: frame([s * 0.16, 0.96, 0.22])
      })
      el.sd = (X, y, z) => {
        const [u, v, w] = el.sourceLocal([X, y, z])
        // Taper sharply toward bottom tip (v < 0) and top shoulder (v > 0)
        const vn = v / 0.315
        const width = 0.138 * max(0.12, 1.0 - 0.82 * vn * vn - 0.16 * max(0, -vn))
        const thick = 0.068 * max(0.28, 1.0 - 0.65 * vn * vn)
        const shellDist = hypot(u / width, vn, (w + 0.025) / thick) - 1
        // Slight outward arch + bevel
        return max(shellDist * 0.095, -w - 0.078)
      }

      // Translucent pale-golden inner wing blade peeking out beneath lower elytra!
      const wing = ball('body', 'wing', [s * 0.255, 0.64, -0.165], [0.095, 0.255, 0.065], {
        k: 0.008,
        ax: frame([s * 0.36, 0.91, 0.18])
      })
      wing.sd = (X, y, z) => {
        const [u, v, w] = wing.sourceLocal([X, y, z])
        const vn = v / 0.24
        const width = 0.088 * max(0.14, 1.0 - 0.85 * vn * vn)
        const d = hypot(u / width, vn, w / 0.026) - 1
        return d * 0.032
      }
    }

    // --- FRONT ARMOR PLATES (broad V-tapered granite-chitin torso + collarbone amber inlays) ---
    for (const s of [-1, 1]) {
      const pec = ball('body', 'armor', [s * 0.142, 0.855, 0.165], [0.162, 0.106, 0.090], { k: 0.011 })
      pec.sd = (X, y, z) => {
        const x = s * X - 0.140
        const v = y - 0.86 - 0.28 * x
        const side = abs(x) - 0.152 + 0.15 * max(0, -v)
        const front = z - 0.248 + 0.22 * abs(x) + 0.14 * abs(v)
        return max(side, abs(v) - 0.088, front, 0.08 - z,
          (front + abs(v) - 0.045) * 0.707, (side + front + 0.028) * 0.707)
      }
      // Small glowing golden amber diamond crystal inlaid on upper pectoral/collarbone
      ball('body', 'amber', [s * 0.202, 0.925, 0.218], [0.032, 0.024, 0.026], {
        k: 0.004,
        ax: frame([s * 0.5, 0.86, 0.12])
      })
    }
    const absRows = [
      [0.735, 0.182, 0.205, 0.064, 0.086],
      [0.625, 0.166, 0.172, 0.062, 0.082],
      [0.520, 0.148, 0.138, 0.064, 0.078],
      [0.425, 0.125, 0.106, 0.068, 0.076]
    ]
    for (const [cy, cz, w, h, d] of absRows) {
      const plate = ball('body', 'armor', [0, cy, cz], [w + 0.024, h + 0.024, d + 0.024], { k: 0.01 })
      plate.sd = (X, y, z) => {
        const x = abs(X)
        const v = y - cy - 0.52 * x
        const side = x - w + 0.36 * max(0, -v)
        const front = z - cz - d + 0.38 * x + 0.22 * abs(v)
        return max(side, abs(v) - h, front, cz - 0.08 - z,
          (front + abs(v) - 0.028) * 0.707, (side + front + 0.02) * 0.707)
      }
    }

    // --- HEAD (angular granite-chitin war-helm + MASSIVE serrated golden-amber stag mandibles!) ---
    const headG = ++group
    ball('head', 'helm', [0, 1.115, 0.125], [0.195, 0.155, 0.185], { g: headG, k: 0.018 })
    // Forehead ridge / V brow
    const brow = ball('head', 'helm', [0, 1.165, 0.225], [0.185, 0.092, 0.132], { g: headG, k: 0.012 })
    brow.sd = (X, y, z) => {
      const x = abs(X)
      const ridge = y - 1.148 - 0.38 * x
      const top = y - 1.258 + 0.28 * x + 0.36 * max(0, z - 0.17)
      const front = z - 0.328 + 0.45 * x - 0.2 * max(0, ridge)
      return max(x - 0.188, top, -ridge - 0.055, front, 0.09 - z, (front + top + 0.016) * 0.707)
    }
    // Jagged angular jaw + sharp fangs
    const jaw = ball('head', 'helm', [0, 1.022, 0.205], [0.148, 0.078, 0.128], { g: headG, k: 0.01 })
    jaw.sd = (X, y, z) => {
      const x = abs(X)
      const side = x - 0.145 + 0.45 * max(0, 1.03 - y)
      const front = z - 0.305 + 0.48 * x + 0.25 * max(0, 1.03 - y)
      const bot = 0.955 + 0.24 * x - y
      const top = y - 1.088
      return max(side, front, bot, top, 0.09 - z, (side + front + 0.015) * 0.707)
    }
    for (const s of [-1, 1]) {
      ball('head', 'helm', [s * 0.168, 1.095, 0.138], [0.068, 0.065, 0.095], { g: headG, k: 0.014 })
      // Recessed fierce eye sockets + glowing eye bulges
      S.ball([s * 0.078, 1.108, 0.296], [0.046, 0.025, 0.036], coat('eye'), {
        neg: true, k: 0.006, res: 0.016, ax: frame([s * 0.36, 0.93, 0])
      })
      ball('head', 'eye', [s * 0.074, 1.106, 0.276], [0.042, 0.023, 0.026], { k: 0.005, ax: frame([s * 0.36, 0.93, 0]) })

      // MASSIVE TOWERING SERRATED GOLDEN-AMBER STAG MANDIBLES!
      const hornG = ++group
      const stagPath = [
        [s * 0.088, 1.165, 0.215],
        [s * 0.188, 1.245, 0.268],
        [s * 0.245, 1.365, 0.278],
        [s * 0.228, 1.505, 0.245],
        [s * 0.155, 1.625, 0.195]
      ]
      tube('head', 'amber', stagPath, t => 0.048 * (1 - 0.78 * t) + 0.012 * sin(PI * t), 0.010, { g: hornG, k: 0.007 })
      // Lower inward serrated tooth barb on inner curve of stag mandible
      tube('head', 'amber', [
        [s * 0.225, 1.355, 0.272],
        [s * 0.145, 1.388, 0.285]
      ], 0.028, 0.009, { g: hornG, k: 0.005 })
      // Upper inward serrated tooth barb near upper third of stag mandible
      tube('head', 'amber', [
        [s * 0.222, 1.465, 0.255],
        [s * 0.142, 1.495, 0.262]
      ], 0.024, 0.008, { g: hornG, k: 0.005 })
      // Outer subtle bevel spur at elbow of mandible
      tube('head', 'amber', [
        [s * 0.218, 1.315, 0.274],
        [s * 0.268, 1.348, 0.275]
      ], 0.022, 0.009, { g: hornG, k: 0.005 })
    }

    // --- MASSIVE SPIKED PAULDRONS, GAUNTLETED ARMS & HEAVY CLAWED LEGS ---
    for (const s of [-1, 1]) {
      const side = s > 0 ? 'L' : 'R', arm = 'arm' + side, leg = 'leg' + side
      const mir = ([x, y, z]) => [s * x, y, z]

      // Huge layered armored shoulder pauldron
      const pauldron = ball(arm, 'armor', mir([0.355, 0.965, 0.01]), [0.168, 0.145, 0.172], { k: 0.014 })
      pauldron.sd = (X, y, z) => {
        const x = s * X - 0.355, dy = y - 0.965, dz = z - 0.01
        const r = hypot(x / 0.165, dy / 0.142, dz / 0.168) - 1
        const cap = -dy - 0.105 - 0.24 * x
        const ridge = dy - 0.132 + 0.28 * abs(dz) + 0.14 * max(0, x)
        return max(r * 0.13, cap, ridge)
      }
      // Lower pauldron rim skirt
      ball(arm, 'armor', mir([0.405, 0.875, 0.01]), [0.118, 0.056, 0.128], { k: 0.01 })

      // Faceted glowing amber crystal spikes studded on the pauldron!
      spike(arm, mir([0.365, 1.035, 0.02]), mir([0.445, 1.185, 0.035]), 0.046)
      spike(arm, mir([0.442, 0.955, 0.095]), mir([0.525, 1.015, 0.155]), 0.034)
      spike(arm, mir([0.452, 0.945, -0.075]), mir([0.535, 1.005, -0.135]), 0.034)

      // Muscular reddish-brown chitin upper arm
      tube(arm, 'chitin', [mir([0.345, 0.91, 0.01]), mir([0.445, 0.72, 0.025])], 0.095, 0.084, { k: 0.02 })

      // Heavy angular armored forearm gauntlet
      const bracerG = ++group
      tube(arm, 'armor', [mir([0.445, 0.735, 0.02]), mir([0.495, 0.515, 0.095])], 0.105, 0.115, { g: bracerG, k: 0.016 })
      ball(arm, 'armor', mir([0.505, 0.715, -0.015]), [0.068, 0.095, 0.082], { g: bracerG, k: 0.012 })

      // 3 sharp faceted glowing amber spikes jutting along outer forearm!
      spike(arm, mir([0.515, 0.725, 0.015]), mir([0.625, 0.815, 0.005]), 0.038)
      spike(arm, mir([0.548, 0.635, 0.055]), mir([0.648, 0.695, 0.055]), 0.034)
      spike(arm, mir([0.558, 0.545, 0.085]), mir([0.635, 0.585, 0.095]), 0.028)

      // Armored hand + knuckle studs + curved golden amber claws!
      const fistG = ++group
      ball(arm, 'armor', mir([0.502, 0.425, 0.115]), [0.105, 0.095, 0.105], { g: fistG, k: 0.012 })
      for (const [ky, kz] of [[0.452, 0.155], [0.415, 0.168], [0.382, 0.145]]) {
        ball(arm, 'amber', mir([0.578, ky, kz]), [0.026, 0.024, 0.024], { k: 0.004 })
      }
      // 3 long curved golden-amber finger claws + inner thumb claw
      for (const i of [-1, 0, 1]) {
        const fx = 0.518 + i * 0.026, fz = 0.148 - i * 0.048
        tube(arm, 'amber', [
          mir([fx, 0.375, fz]),
          mir([fx - 0.022, 0.305, fz + 0.024]),
          mir([fx - 0.068, 0.258, fz + 0.028])
        ], 0.026, 0.008, { k: 0.005 })
      }
      // Curved golden thumb claw
      tube(arm, 'amber', [
        mir([0.428, 0.425, 0.165]),
        mir([0.395, 0.365, 0.185]),
        mir([0.415, 0.315, 0.175])
      ], 0.028, 0.009, { k: 0.005 })

      // --- HEAVY ARMORED LEGS ---
      tube(leg, 'chitin', [mir([0.165, 0.48, 0.01]), mir([0.235, 0.30, 0.032])], 0.115, 0.095, { k: 0.022 })
      // Faceted granite thigh armor plate
      const thigh = ball(leg, 'armor', mir([0.232, 0.395, 0.045]), [0.118, 0.142, 0.118], { k: 0.014 })
      thigh.sd = (X, y, z) => {
        const x = s * X - 0.232, dy = y - 0.395, dz = z - 0.045
        return max(hypot(x / 0.116, dy / 0.142, dz / 0.116) - 1, abs(x) - 0.106) * 0.115
      }
      // Angular diamond knee guard
      ball(leg, 'armor', mir([0.258, 0.265, 0.115]), [0.078, 0.075, 0.062], { k: 0.009 })
      // Heavy flared shin greave
      tube(leg, 'armor', [mir([0.255, 0.265, 0.025]), mir([0.278, 0.082, 0.032])], 0.098, 0.112, { k: 0.015 })
      // Broad armored foot + 3 dark granite claws
      ball(leg, 'armor', mir([0.285, 0.058, 0.068]), [0.118, 0.065, 0.142], { k: 0.012 })
      for (const i of [-1, 0, 1]) {
        const cx = 0.288 + i * 0.062, cz = 0.178 - 0.022 * abs(i)
        tube(leg, 'claw', [mir([cx, 0.050, cz]), mir([cx + i * 0.025, 0.016, cz + 0.075])], 0.034, 0.010, { k: 0.005 })
      }
    }

    let field, mesh
    if (options) {
      field = S.modelSource().field
      const bounds = { min: [-0.72, -0.05, -0.45], max: [0.72, 1.70, 0.45] }
      const resolution = 0.0185
      const raw = connectedSurface(K.model.fromSdf((x, y, z) => {
        const d = max(field.sdf(x, y + 0.014 * fade(0.07, 0, y), z), -y)
        return d < 0 ? min(-0.0002, d) : max(0.0002, d)
      }, { bounds, resolution, method: 'tetrahedra', maxCells: 950000 }))
      const { points, triangles, status } = K.procedural.geometry.simplifyQEM(
        { points: raw.points, triangles: raw.faces },
        { target: options.targetTriangles ?? 9000, minNormal: 0.18, maxPairs: 5400000 }
      )
      if (status !== 'ok') throw new Error('Sapfang reduction failed: ' + status)
      const topology = { points: points.map(p => p.slice()), faces: triangles, closed: true }
      mesh = K.model.fromSculpt(S, { name: 'Sapfang', fur: false, bounds, resolution, topology })
      for (const p of mesh.points) if (p[1] < 0.001) p[1] = 0
      mesh.sampleSurface = sampleSurface
    }

    function sampleSurface(p, n) {
      const [X, y, z] = p, x = abs(X)
      const { material, tag, distance } = field.surfaceAt(X, y, z)
      const kind = material.kind
      const warp = B.n3(X * 7, y * 7, z * 7) - 0.5
      const brush = strokes(B, x + 0.24 * z, y - 0.22 * x, z + 0.22 * y) + 0.06 * warp
      const grain = B.n3(38 * X, 38 * y, 38 * z) - 0.5
      const light = fade(-0.78, 0.85, n[1] + 0.24 * n[2] - 0.1 * n[0] + brush * 0.7)

      const stoneDark = [54, 44, 40]
      const stoneMid = [94, 79, 70]
      const stoneLight = [136, 119, 105]
      const ink = [28, 22, 20]
      const chitinDark = [72, 39, 32]
      const chitinLight = [118, 69, 54]
      const amberDeep = [194, 98, 14]
      const amberMid = [248, 174, 32]
      const amberTip = [255, 234, 158]

      let c = mix(stoneDark, stoneLight, light)
      let roughness = 0.70, shade = 1, emission = [0, 0, 0]

      if (kind === 'amber') {
        const h = tag === 'head' ? fade(1.16, 1.61, y) : fade(-0.35, 0.85, n[1] + 0.35 * n[2])
        const facet = fade(0.32, 0.68, B.n3(X * 22, y * 22, z * 22))
        c = mix(amberDeep, amberMid, h * 0.72 + facet * 0.28)
        c = mix(c, amberTip, fade(0.62, 0.96, h) * 0.72 + fade(0.5, 0.92, n[1] + 0.3 * n[2]) * 0.28)
        roughness = 0.18
        const glow = tag === 'head' ? 0.16 + 0.16 * h : 0.22 + 0.14 * facet
        return {
          color: c.map(a => min(1, a / 255) ** 2.2),
          normal: n,
          roughness,
          metallic: 0.08,
          emission: [glow, glow * 0.58, glow * 0.08]
        }
      }

      if (kind === 'wing') {
        // Translucent warm golden-parchment inner beetle wing
        const vein = fade(0.015, 0.003, abs(sin((x * 32 - y * 18) + warp * 0.8)))
        c = mix([172, 128, 66], [224, 192, 126], light * 0.65 + 0.25)
        c = mix(c, [142, 92, 32], vein * 0.45)
        roughness = 0.38
        emission = [0.025, 0.016, 0.004]
        return { color: c.map(a => min(1, a / 255) ** 2.2), normal: n, roughness, metallic: 0, emission }
      }

      if (kind === 'elytra') {
        // Armored slate-brown elytra scored with glowing branching golden-amber veins!
        const lx = x - 0.145, ly = y - 0.72
        const mainVein = abs(lx + 0.18 * ly)
        const branch1 = abs(ly - 0.08 - 1.15 * lx)
        const branch2 = abs(ly + 0.11 + 1.05 * lx)
        const branch3 = abs(ly - 0.02 + 1.25 * lx)
        const veinDist = min(mainVein, branch1, branch2, branch3)
        const isVein = fade(0.014, 0.003, veinDist)
        const rimDark = fade(0.022, 0.005, veinDist)
        c = mix(stoneDark, stoneMid, light * 0.65 + 0.2)
        c = mix(c, stoneLight, fade(0.55, 0.92, light) * 0.55)
        c = mix(c, ink, rimDark * 0.75)
        c = mix(c, amberMid, isVein * 0.95)
        c = mix(c, amberTip, fade(0.006, 0.001, veinDist) * 0.7)
        emission = [isVein * 0.38, isVein * 0.22, isVein * 0.03]
        roughness = 0.68 + (0.22 - 0.68) * isVein
      } else if (kind === 'chitin') {
        c = mix(chitinDark, chitinLight, light)
        roughness = 0.62
        const rib = fade(0.012, 0.002, abs(((y * 14 + warp * 0.3) % 1) - 0.5))
        shade *= 1 - 0.18 * rib
      } else if (kind === 'claw') {
        c = mix([65, 55, 50], [154, 136, 118], fade(0.065, 0.014, y) * 0.5 + light * 0.5)
        roughness = 0.42
      } else if (kind === 'armor' || kind === 'helm') {
        const facetNoise = B.n3(X * 14, y * 14, z * 14)
        c = mix(stoneDark, stoneMid, light * 0.65 + facetNoise * 0.35)
        c = mix(c, stoneLight, fade(0.58, 0.94, light) * 0.72)
        const edgeHi = fade(0.45, 0.85, n[1]) * fade(0.42, 0.7, facetNoise)
        c = mix(c, [186, 170, 152], edgeHi * 0.32)
        const cr = abs(sin(X * 22 + y * 17 + warp * 1.4) + cos(y * 20 - z * 16))
        c = mix(c, ink, fade(0.08, 0.015, cr) * 0.38)
        roughness = 0.68

        if (tag === 'head' && z > 0.18) {
          const toothWave = 0.019 * (1 - 2 * abs(((x * 24) % 1) - 0.5))
          const mouthY = 1.042 + 0.18 * x + toothWave
          const mouth = fade(0.012, 0.002, abs(y - mouthY)) * fade(0.142, 0.102, x) * fade(0.21, 0.27, z)
          c = mix(c, [24, 17, 17], mouth * 0.95)
          const browLine = abs(y - 1.128 - 0.38 * x)
          c = mix(c, ink, fade(0.015, 0.003, browLine) * fade(0.145, 0.075, x) * fade(0.22, 0.28, z) * 0.78)
        }
      }

      // Fierce glowing golden-orange eyes
      if (tag === 'head' && z > 0.21 && y > 1.065 && y < 1.155 && kind !== 'amber') {
        const ex = (x - 0.076) / 0.042
        const ey = (y - 1.106 - 0.36 * (x - 0.076)) / 0.018
        const ed = hypot(ex, ey)
        if (ed < 1.32) {
          c = mix(c, [24, 16, 16], fade(1.32, 0.96, ed))
          if (ed < 0.98) {
            const core = fade(0.95, 0.22, ed)
            const eyeC = mix([232, 92, 12], [255, 228, 96], core)
            const glow = 0.58 * core + 0.20
            return {
              color: eyeC.map(a => min(1, a / 255) ** 2.2),
              normal: n,
              roughness: 0.18,
              metallic: 0,
              emission: [glow, glow * 0.58, glow * 0.06]
            }
          }
        }
      }

      const clearance = field.sdf(X + 0.055 * n[0], y + 0.055 * n[1], z + 0.055 * n[2]) - distance
      shade *= 0.86 * (1 + 0.45 * brush + 0.06 * grain) * (1 - 0.38 * fade(0.052, 0.003, clearance))
      if (y < 0.07) shade *= 1 - 0.28 * fade(0.065, 0.002, y)

      return {
        color: c.map(a => min(1, max(0, a * shade / 255)) ** 2.2),
        normal: n,
        roughness: max(0.15, min(0.95, roughness + 0.06 * grain)),
        metallic: 0,
        emission
      }
    }

    S.bake()
    const W = B.finish({ cam: { target: [0, 0.82, 0], dist: 4.1, pitch: 0.12, yaw: 0.45 } })
    for (const name in parts) parts[name].ids = tags[name]
    function pose(t, dt, pup) {
      const a = t * 2 * PI / 3.2
      pup.pose.head = { rot: [2.2 * sin(a), 3.5 * cos(a), 1.2 * sin(a)] }
      pup.pose.armL = { rot: [3.2 * sin(a), 0, 2 * cos(a)] }
      pup.pose.armR = { rot: [-3.2 * sin(a), 0, -2 * cos(a)] }
    }
    const puppet = K.puppet(W, { parts, pose })
    if (!mesh) return W
    const clips = [{ name: 'Idle', duration: 3.2, pose }]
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
      throw new Error('Incomplete Sapfang skin')
    }
    model.meshes[0].weights = skin
    return model
  }
  return { id: 'sapfang', name: 'Sapfang', seed: 89, build: seed => build(seed), model: (seed, options = {}) => build(seed, options) }
}
