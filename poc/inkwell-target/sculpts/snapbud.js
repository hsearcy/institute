const { fade, mix, strokes } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI, sign } = Math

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
  return { points: kept, faces: faces.filter((f) => ids[f[0]] >= 0).map((f) => f.map((i) => ids[i])), closed: true }
}

module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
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

    joint('body', [0, 0.35, -0.04])
    joint('head', [0, 0.51, 0.2], 'body', 0.2)
    joint('tail', [0, 0.42, -0.34], 'body', 0.13)
    for (const s of [1, -1]) joint(s > 0 ? 'earL' : 'earR', [s * 0.14, 0.664, 0.337], 'head', 0.086)

    ball('body', [0, 0.344, -0.074], [0.178, 0.174, 0.35])
    ball('body', [0, 0.352, 0.114], [0.193, 0.196, 0.185], 0.05)
    ball('body', [0, 0.342, -0.252], [0.172, 0.166, 0.166], 0.044)
    sweep(
      'body',
      [
        [0, 0.393, 0.122],
        [0, 0.547, 0.24]
      ],
      0.177,
      0.153,
      0.038
    )

    for (const s of [1, -1]) {
      const side = s > 0 ? 'L' : 'R',
        front = 'legF' + side,
        back = 'legB' + side
      joint(front, [s * 0.153, 0.33, 0.129], 'body', 0.183)
      joint(back, [s * 0.133, 0.335, -0.244], 'body', 0.175)
      ball(front, [s * 0.161, 0.313, 0.127], [0.097, 0.144, 0.118], 0.033)
      sweep(
        front,
        [
          [s * 0.167, 0.301, 0.148],
          [s * 0.199, 0.209, 0.103],
          [s * 0.192, 0.082, 0.179]
        ],
        0.083,
        0.061,
        0.022
      )
      ball(front, [s * 0.198, 0.175, 0.139], [0.076, 0.087, 0.073], 0.017)
      ball(back, [s * 0.138, 0.301, -0.249], [0.113, 0.157, 0.134], 0.037)
      sweep(
        back,
        [
          [s * 0.15, 0.26, -0.217],
          [s * 0.16, 0.151, -0.34]
        ],
        0.09,
        0.064,
        0.022
      )
      sweep(
        back,
        [
          [s * 0.16, 0.151, -0.34],
          [s * 0.161, 0.063, -0.304]
        ],
        0.061,
        0.055,
        0.015
      )
      for (const [leg, x, z] of [
        [front, 0.194, 0.196],
        [back, 0.161, -0.281]
      ]) {
        ball(leg, [s * x, 0.043, z], [0.079, 0.059, 0.083], 0.018)
        for (const i of [-1, 0, 1]) {
          const cx = s * x + 0.05 * i,
            cz = z + 0.06 - 0.014 * abs(i)
          ball(leg, [cx, 0.033, cz], [0.032, 0.045, 0.05], 0.005)
          sweep(
            'claw' + leg.slice(3),
            [
              [cx, 0.035, cz + 0.029],
              [cx + i * 0.005, 0.027, cz + 0.056],
              [cx + i * 0.009, 0.003, cz + 0.079]
            ],
            0.021,
            0.006,
            0.003
          )
        }
      }
    }

    // Each blade folds away from the midrib. Two barbs break the taper on both margins.
    function leaf(angle, reach, width, tipZ) {
      const s = sin((angle * PI) / 180),
        c = cos((angle * PI) / 180)
      const span = reach - 0.075
      const center = [s * (reach - span / 2), 0.59 + c * (reach - span / 2), 0.14 + tipZ / 2]
      const blade = S.ball(
        center,
        hypot(span * 0.55, width, 0.1),
        { ...coat, leaf: { s, c, width, span } },
        { tag: 'leaf', k: 0.009, res }
      )
      blade.sd = (x, y, z) => {
        const t = (s * x + c * (y - 0.59) - 0.075) / span
        const u = abs(c * x - s * (y - 0.59)) / width
        const arch = 0.21 + (tipZ - 0.21) * t + 0.055 * 4 * t * (1 - t)
        const h = z - arch + 0.026 * u - 0.008 * fade(0.22, 0, u)
        const edge =
          min(0.39 + 1.68 * t, 1.03, 1.98 * (1 - t) + 0.036) +
          0.2 * max(fade(0.43, 0.515, t) * fade(0.55, 0.515, t), fade(0.62, 0.72, t) * fade(0.75, 0.72, t))
        const depth = 0.03 - 0.012 * t - 0.009 * u
        return max(-t * span, (t - 1) * span, width * (u - edge), abs(h) - depth)
      }
    }
    leaf(0, 0.365, 0.114, 0.073)
    for (const s of [1, -1]) {
      leaf(s * 74, 0.397, 0.1, 0.095)
      leaf(s * 120, 0.36, 0.091, 0.213)
      leaf(s * 151, 0.34, 0.071, 0.344)
    }

    // The upper lip turns up at the hinge. Leave air between the canines and the tongue.
    ball('head', [0, 0.604, 0.319], [0.18, 0.159, 0.151], 0.025)
    ball('snout', [0, 0.551, 0.46], [0.138, 0.067, 0.126], 0.026)
    const nose = S.ball([0, 0.55, 0.547], [0.105, 0.06, 0.064], coat, { hold: true })
    const pits = [1, -1].map((s) => S.ball([s * 0.044, 0.553, 0.604], [0.016, 0.012, 0.019], coat, { hold: true }))
    S.join('cut', nose, pits, { tag: 'snout', k: 0.014, r: 0.004, res })
    ball('mouth', [0, 0.466, 0.387], [0.098, 0.064, 0.062], 0.012)
    ball('jaw', [0, 0.381, 0.441], [0.104, 0.043, 0.094], 0.017)
    sweep(
      'jaw',
      [
        [0, 0.457, 0.323],
        [0, 0.398, 0.405],
        [0, 0.368, 0.476]
      ],
      0.107,
      0.041,
      0.011
    )
    sweep(
      'tongue',
      [
        [0, 0.473, 0.411],
        [0, 0.429, 0.442],
        [0, 0.408, 0.487]
      ],
      0.045,
      0.032,
      0.012
    )
    ball('tongue', [0, 0.408, 0.472], [0.067, 0.03, 0.045], 0.009)
    for (const s of [1, -1]) {
      const path = (pts) => pts.map(([x, y, z]) => [s * x, y, z])
      ball('head', [s * 0.126, 0.563, 0.369], [0.071, 0.074, 0.089], 0.02)
      sweep(
        'snout',
        path([
          [0.143, 0.55, 0.394],
          [0.112, 0.541, 0.466],
          [0.073, 0.535, 0.538]
        ]),
        0.047,
        0.039,
        0.014
      )
      ball('eye', [s * 0.108, 0.615, 0.443], [0.066, 0.055, 0.063], 0.011)
      sweep(
        'brow',
        path([
          [0.053, 0.619, 0.497],
          [0.108, 0.661, 0.48],
          [0.149, 0.674, 0.443],
          [0.166, 0.707, 0.396]
        ]),
        (t) => 0.01 + 0.019 * (1 - t * t),
        0,
        0.009
      )
      const shell = S.tube(
        path([
          [0.133, 0.659, 0.34],
          [0.172, 0.715, 0.326],
          [0.202, 0.77, 0.306]
        ]),
        0.058,
        0.005,
        coat,
        { hold: true }
      )
      const hollow = S.tube(
        path([
          [0.147, 0.68, 0.391],
          [0.189, 0.742, 0.335]
        ]),
        0.039,
        0.012,
        coat,
        { hold: true }
      )
      S.join('cut', shell, hollow, { tag: 'ear' + (s > 0 ? 'L' : 'R'), k: 0.012, r: 0.005, res })
      sweep(
        'jaw',
        path([
          [0.128, 0.492, 0.343],
          [0.114, 0.446, 0.411],
          [0.083, 0.392, 0.491],
          [0.045, 0.365, 0.526],
          [0, 0.36, 0.535]
        ]),
        0.048,
        0.026,
        0.014
      )
      for (const [x, y, z, len, r] of [
        [0.022, 0.505, 0.564, 0.034, 0.016],
        [0.065, 0.507, 0.548, 0.051, 0.021],
        [0.096, 0.513, 0.508, 0.042, 0.016],
        [0.117, 0.523, 0.468, 0.036, 0.015],
        [0.023, 0.379, 0.537, -0.034, 0.014],
        [0.062, 0.392, 0.521, -0.055, 0.019],
        [0.094, 0.427, 0.478, -0.042, 0.016]
      ]) {
        sweep(
          'tooth',
          path([
            [x, y, z],
            [x * 0.94, y - len, z + 0.005]
          ]),
          r,
          0.004,
          0.002
        )
      }
    }

    for (const s of [0, 1, -1]) {
      const x = s * 0.115,
        y = s ? 0.476 : 0.544,
        z = s ? -0.148 : -0.022,
        r = s ? 0.052 : 0.081
      ball('calyx', [x, y - r * 0.55, z], [r * 1.08, r * 0.71, r * 1.06], 0.013)
      ball('pod', [x, y, z], [r, r * 0.94, r], 0.005)
    }

    sweep(
      'tail',
      [
        [0, 0.414, -0.339],
        [0.006, 0.416, -0.445],
        [0.025, 0.431, -0.522],
        [0.046, 0.484, -0.57],
        [0.052, 0.563, -0.578]
      ],
      (t) => 0.024 + 0.033 * (1 - t) ** 2,
      0,
      0.021
    )
    ball('tailbud', [0.052, 0.593, -0.573], [0.044, 0.049, 0.045], 0.007)
    sweep(
      'tailbud',
      [
        [0.052, 0.593, -0.574],
        [0.05, 0.632, -0.56],
        [0.041, 0.667, -0.544],
        [0.038, 0.691, -0.557]
      ],
      0.037,
      0.004,
      0.006
    )
    for (const s of [-1, 1]) {
      sweep(
        'tail',
        [
          [0.052, 0.544, -0.58],
          [0.052 + s * 0.032, 0.568, -0.573],
          [0.052 + s * 0.044, 0.614, -0.565]
        ],
        0.023,
        0.005,
        0.004
      )
    }

    function sampleSurface([X, y, z], n) {
      const x = abs(X)
      const { material, tag, distance } = field.surfaceAt(X, y, z)
      const wash = B.n3(9 * X, 8 * y, 8 * z) - 0.5
      const brush = strokes(B, x + 0.024 * wash + 0.019 * sin(y * 22), y, z + 0.021 * sin(y * 17))
      const h = y + 0.09 * brush + 0.048 * wash
      let c,
        roughness = 0.73,
        emission = [0, 0, 0]

      if (tag === 'leaf') {
        const { s, c: cosine, width, span } = material.leaf
        const t = (s * X + cosine * (y - 0.59) - 0.075) / span
        const u = abs(cosine * X - s * (y - 0.59)) / width
        const heat = t + 0.185 * u + 0.044 * wash + 0.05 * brush
        c = mix([10, 34, 30], [61, 105, 53], fade(0.21, 0.66, t + 0.09 * wash))
        c = mix(c, mix([156, 32, 41], [99, 15, 34], fade(0.82, 1.06, heat)), fade(0.675, 0.88, heat))
        const rib = fade(0.086, 0.012, u)
        const vein = fade(0.048, 0.008, abs(((t - 0.24 * u + 1.1) % 0.2) - 0.1))
        c = mix(c, [175, 185, 102], (0.48 * rib + 0.23 * vein) * fade(0.98, 0.61, heat))
        roughness = 0.58
      } else if (tag === 'pod' || tag === 'tailbud') {
        const up = fade(-0.37, 0.87, n[1] + 0.17 * wash)
        const spots = fade(0.68, 0.8, B.n3(36 * X, 36 * y, 36 * z))
        const shine = fade(0.91, 0.99, -0.44 * n[0] + 0.76 * n[1] + 0.48 * abs(n[2]))
        c = mix([66, 10, 94], [157, 55, 197], up)
        c = mix(c, [255, 203, 255], max(shine, spots * 0.62))
        roughness = 0.22
        const g = 0.42 * (0.095 + 0.905 * up)
        emission = [0.61 * g, 0.115 * g, g]
      } else if (tag === 'tongue' || tag === 'mouth') {
        const light = tag === 'tongue' ? fade(0.403, 0.501, z) : 0.24
        c = mix([57, 103, 16], [156, 245, 42], light)
        c = mix(c, [82, 143, 17], 0.55 * fade(0.01, 0.001, x))
        const g = 0.48 * (0.34 + 0.66 * light)
        emission = [0.245 * g, g, 0.018 * g]
        roughness = 0.3
      } else if (tag === 'tooth' || tag.startsWith('claw')) {
        c = mix([119, 90, 62], [231, 206, 164], tag === 'tooth' ? 0.77 : fade(0.052, 0.012, y))
        roughness = 0.41
      } else if (tag === 'jaw') {
        c = mix([55, 44, 35], [117, 102, 72], fade(0.335, 0.424, h + 0.03 * n[1]))
        c = mix(c, [52, 21, 32], fade(0.381, 0.396, y - 0.68 * max(0, 0.51 - z) - 0.13 * x) * fade(0.44, 0.49, z))
      } else if (tag === 'brow') {
        c = mix([28, 47, 27], [96, 123, 64], fade(-0.65, 0.8, n[1] + 0.37 * wash))
      } else if (tag.startsWith('ear')) {
        const hollow = fade(0.028, 0.01, abs(x - 0.15 - 0.54 * (y - 0.684))) * fade(0.657, 0.691, y)
        c = mix([60, 36, 61], [31, 12, 30], hollow)
        c = mix(c, [86, 106, 53], fade(0.346, 0.312, z) * 0.8)
      } else if (tag === 'head' || tag === 'snout' || tag === 'eye') {
        const u = (0.69 * (x - 0.131) - 0.724 * (z - 0.499)) / 0.046,
          v = (y - 0.613) / 0.042
        const radius = hypot(u, v)
        if (tag === 'eye' && radius < 1.14) {
          const iris = fade(1, 0.77, radius) * fade(0.55, 0.34, v - 0.54 * u)
          const pupil = fade(1.1, 0.84, hypot((u + 0.09) / 0.255, (v + 0.12) / 0.68))
          const glint = fade(0.235, 0.12, hypot(sign(X) * u + 0.28, v - 0.055))
          const glow = iris * (1 - pupil)
          c = mix([22, 12, 24], mix([75, 129, 14], [172, 225, 38], fade(0.49, -0.73, v)), glow)
          c = mix(c, [255, 255, 229], glint)
          return {
            color: c.map((a) => (a / 255) ** 2.2),
            metallic: 0,
            roughness: 0.2,
            normal: n,
            emission: [0.115 * glow + 0.32 * glint, 0.35 * glow + 0.32 * glint, 0.014 * glow + 0.21 * glint]
          }
        }
        c = mix([35, 16, 39], [81, 48, 86], fade(0.48, 0.737, h + 0.086 * n[1]))
        c = mix(c, [29, 14, 34], 0.7 * fade(1.48, 1, radius) * fade(0.39, 0.45, z))
        const pit = hypot((x - 0.044) / 0.019, (y - 0.553 - 0.57 * (x - 0.044)) / 0.012)
        c = mix(c, [18, 7, 18], fade(1.2, 0.63, pit) * fade(0.572, 0.59, z))
        roughness = 0.53
      } else if (tag === 'calyx') {
        c = [50, 34, 51]
      } else if (tag === 'tail') {
        c = mix([37, 44, 30], [78, 111, 51], fade(0.35, 0.57, h))
      } else {
        const grain = B.n3(29 * X, 8 * y, 23 * z) - 0.5
        const patch = B.n3(14 * X, 12 * y, 14 * z) - 0.5
        const moss = fade(0.203, 0.409, h + 0.29 * grain + 0.19 * patch + 0.061 * n[1])
        c = mix([49, 35, 31], [94, 69, 51], fade(0.028, 0.32, h + 0.064 * grain))
        c = mix(c, mix([30, 48, 43], [84, 101, 50], fade(0.25, 0.56, h + 0.24 * grain + 0.15 * patch)), moss)
        const belly = fade(0.38, 0.24, h + 0.58 * x) * fade(-0.21, 0.19, z)
        if (tag === 'body') c = mix(c, [113, 99, 71], belly)
        c = mix(c, [38, 26, 28], 0.3 * fade(0.02, 0.24, grain + 0.07 * sin(x * 114 + z * 97 + wash * 11)))
      }

      const open = (d) => fade(0, d, field.sdf(X + d * n[0], y + d * n[1], z + d * n[2]) - distance)
      const ao = 0.64 + 0.2 * open(0.03) + 0.16 * open(0.088)
      const light =
        ao * (0.86 + 0.07 * n[1] + 1.15 * brush * roughness + 0.05 * wash) * (0.85 + 0.15 * fade(0, 0.075, y))
      return {
        color: c.map((v) => min(1, max(0, (v * light) / 255)) ** 2.2),
        normal: n,
        roughness,
        metallic: 0,
        emission
      }
    }

    const bounds = { min: [-0.425, -0.043, -0.65], max: [0.425, 0.99, 0.65] }
    const resolution = 0.012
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
        { target: options.targetTriangles ?? 14000, minNormal: 0.18, maxPairs: 5200000 }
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
      eye: 'head',
      calyx: 'body',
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
    const owner = (tag) => owners[tag] ?? tag
    for (const name in parts) {
      parts[name].ids = tags.of(...Object.keys(tags).filter((t) => owner(t) === name))
    }

    function pose(t, dt, pup) {
      const a = (t * 2 * PI) / 2.6
      pup.pose.head = { rot: [2.2 * sin(2 * a), 4.5 * sin(a), 2.8 * cos(a)] }
      pup.pose.earL = { rot: [0, 0, -9 * (0.5 + 0.5 * sin(a)) ** 18] }
      pup.pose.earR = { rot: [0, 0, 7 * (0.5 + 0.5 * sin(a - 0.55)) ** 18] }
      pup.pose.tail = { rot: [6 * sin(2 * a), 14 * sin(a), 4 * cos(a)] }
    }

    const puppet = K.puppet(world, { parts, pose })
    if (!mesh) return world

    mesh.sampleSurface = sampleSurface
    mesh.points = mesh.points.map(([x, y, z]) => [x, y < 0.004 ? 0 : y, z])
    mesh.partTags = mesh.partTags.map(owner)
    const clips = [{ name: 'Idle', duration: 2.6, pose }]
    const model = K.model.fromPuppet(mesh, puppet, { clips, weightZones })

    const anchors = puppet.order.map((name) => model.joints.findIndex((j) => j.name === name))
    if (anchors.some((i) => i < 0)) throw new Error('Missing Snapbud joint')
    model.joints = anchors.map((i) => {
      const j = model.joints[i]
      return { ...j, parent: j.parent === null ? null : anchors.indexOf(j.parent) }
    })
    for (const frame of model.animations[0].frames) {
      frame.matrices = anchors.map((i) => frame.matrices[i])
    }
    const weights = mesh.partTags.map((tag) => [[puppet.order.indexOf(tag), 1]])
    const skin = K.procedural.geometry.modelSkin.blend(mesh, weights, weightZones, 8)
    mesh.points.forEach((p, i) => {
      if (p[1] < 0.06) skin[i] = weights[i]
    })
    model.meshes[0].weights = skin
    if (
      model.joints.length !== 9 ||
      skin.some((row) => !row.length || row.some(([i, w]) => i < 0 || i >= 9 || !Number.isFinite(w) || w < 0))
    ) {
      throw new Error('Incomplete Snapbud skin')
    }
    return model
  }

  return {
    id: 'snapbud',
    name: 'Snapbud',
    seed: 61,
    build: (seed) => build(seed),
    model: (seed, options = {}) => build(seed, options)
  }
}
