(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else {
    root.POC_SCENES = root.POC_SCENES || {};
    root.POC_SCENES['02-gouache-storybook'] = factory;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (kit) {
  const { makeBuilder, makeSculpt, KIT: K } = kit;
  const { sin, cos, PI } = Math;
  return {
    id: '02-gouache-storybook',
    name: 'Painted Gouache Meadow',
    seed: 202,
    build(seed) {
      const colors = [0x86d6ed];
      function ramp(hex) {
        return hex.split(' ').map((c) => {
          const rgb = parseInt(c, 16);
          if (!colors.includes(rgb)) colors.push(rgb);
          return colors.indexOf(rgb);
        });
      }
      const turf = ramp('143954 165459 227064 419562 76b854 a5cf59 cede68 f5e881'),
        pine = ramp('172e52 174959 12605c 168065 3d9e62 79b950 b7d854'),
        stone = ramp('263657 584056 975456 c87952 e79e63 f6c780 ffe5a3'),
        sand = ramp('975456 c87952 e79e63 f6c780 ffe3a1 ffedba'),
        cloud = ramp('84bddd abdce8 d2eceb fff6d9 fffde6'),
        haze = ramp('5297a9 69b6b2 8bcaba b2ddbe'),
        red = ramp('69223d a42838 cc3230 ed4823 ff6922 ff962a ffc24c'),
        fire = ramp('ed4823 ff6922 ff962a ffc527 ffe765 fffdea'),
        cream = ramp('975456 c87952 e79e63 ffe3a1 ffedba fffdea'),
        jade = ramp('143954 165459 12605c 169760 56bd66 98dc70 cff48d'),
        mint = ramp('227064 169760 87d494 bde99a cff48d ffedba'),
        gold = ramp('69223d 975456 ff962a ffc527 ffe765 ffedba'),
        blue = ramp('172e52 174959 12605c 099c9f 27d6ca a1fff1'),
        blush = ramp('cc3230 ff7670 ff7670'),
        ink = ramp('211c33'),
        light = ramp('fffdea');
      const B = makeBuilder(seed, colors),
        S = K.sculpt(makeSculpt(B)),
        rand = B.R;
      Object.assign(S, {
        pixel: false,
        sun: K.V.norm([-0.55, 0.85, 0.55]),
        amb: 0.36,
        sky: 0.22,
        sunK: 0.82,
        aoK: 0.2,
      });
      function pigment(r, strength) {
        return (x, y, z, ny, t) => {
          const h = sin(x * 91.7 + y * 173.3 + z * 157.9) * 43758.5453;
          const shade = 0.79 * t + (h - Math.floor(h) - 0.5) * strength;
          return r[Math.max(0, Math.min(r.length - 1, Math.floor(shade * r.length)))];
        };
      }
      const paint = (r, direction = 'curvature', style = 'gouache', strength = 0.155) => ({
        r,
        tex: pigment(r, strength),
        brush: { style, direction, grain: 0.15, seed, bendLimit: 0.85 },
      });
      const solid = (r) => ({ r, brush: false, fat: 0.58 });
      const sky = paint(cloud, 'field', 'bristle');
      Object.assign(sky.brush, { field: (x) => [1, 0.08 * cos(x * 3), -0.2], length: 1.35, width: 0.27 });
      const grass = paint(turf, 'contour'),
        trees = paint(pine),
        rock = paint(stone),
        coat = paint(red),
        silk = paint(cream, 'axis'),
        flame = paint(fire, 'axis'),
        moss = paint(jade),
        belly = paint(mint, 'axis'),
        brass = paint(gold, 'contour'),
        leaf = paint(pine, 'axis'),
        dark = solid(ink),
        white = solid(light);
      // Local x runs across each face. Local z points out through the nose.
      function frame(x, y, z, a) {
        const X = [cos(a), 0, -sin(a)],
          Z = [sin(a), 0, cos(a)];
        const at = (u, v, w) => [x + u * X[0] + w * Z[0], y + v, z + u * X[2] + w * Z[2]];
        function ball(tag, p, r, m, res, tilt = 0) {
          const axis = (b) => [X[0] * cos(b), sin(b), X[2] * cos(b)];
          S.ball(at(...p), r, m, { tag, res: res * 1.25, ax: [axis(tilt), axis(tilt + PI / 2), Z] });
        }
        function line(tag, points, r, end, m, res) {
          S.tube(
            points.map((p) => at(...p)),
            r,
            end,
            m,
            { tag, res: res * 1.25 },
          );
        }
        return { at, ball, line };
      }
      const yaw = 0.24,
        land = frame(0, 0, 0, yaw);
      const { at, ball, line } = land;
      for (const [x, y, w] of [
        [-5, 1.54, 2.1],
        [-3.44, 1.92, 1.16],
        [-2.67, 1.65, 0.81],
        [-3.42, 1.34, 1.74],
        [3.91, 1.11, 2.07],
        [3.86, 1.49, 1.64],
        [5.63, 1.62, 1.77],
      ]) {
        ball(null, [x, y, -7], [w, 0.29 * w, 0.55], sky, 0.21);
      }
      for (const [x, y, w] of [
        [-1.85, 2.18, 1.33],
        [2.2, 1.8, 0.91],
        [1.7, 1.62, 0.56],
        [-4.2, 0.73, 1.62],
      ])
        ball(null, [x, y, -7], [w, 0.096, 0.23], sky, 0.13);
      for (let i = -4; i <= 4; i++)
        ball(null, [i * 1.8, -1.3, -6], [2, 1.31 + 0.46 * sin(i * 2.45), 1.4], paint(haze, 'axis', 'wash'), 0.27);
      ball(null, [0, -1, 0], [5.4, 0.95, 3.38], rock, 0.2);
      for (let i = 0; i < 18; i++) {
        const a = (i * PI) / 9,
          x = 4.65 * cos(a),
          z = 2.8 * sin(a),
          h = 0.12 + rand() * 0.25;
        ball(null, [x, -0.94, z], [0.97, 0.89, 0.75], rock, 0.18);
        ball(null, [x, -0.22, z], [1, h, 0.8], grass, 0.15);
      }
      for (const [x, z, h] of [
        [-4.47, -2, 2.65],
        [-3.88, -2.6, 1.86],
        [4.23, -2.1, 2.92],
      ]) {
        ball(null, [x, 0.06, z], [1.43, 0.47, 1.05], grass, 0.16);
        line(
          null,
          [
            [x, 0.2, z],
            [x + 0.09, h * 0.8, z],
          ],
          0.14,
          0.07,
          rock,
          0.08,
        );
        for (let j = 0; j < 3; j++)
          ball(
            null,
            [x + 0.08 * j, h * (0.52 + 0.18 * j), z],
            [0.65 - 0.15 * j, h * 0.32, 0.52 - 0.1 * j],
            trees,
            0.115,
            -0.11,
          );
      }
      S.bake();
      // Overlapping strokes let the path, cast shadows and grasses share one painted surface.
      const stroke = K.surfaceBrush.prepare({ style: 'gouache', direction: 'axis', seed, variants: 4 });
      function dab(x, y, z, l, w, a, c, upright = false) {
        const tangent = upright
          ? [cos(yaw) * sin(a), cos(a), -sin(yaw) * sin(a)]
          : [cos(yaw + a), 0, -sin(yaw + a)];
        const normal = upright ? at(0, 0, 1) : [0, 1, 0];
        K.surfaceBrush.stamp(
          B,
          {
            point: at(x, y, z),
            normal,
            tangent,
            bitangent: K.V.cross(normal, tangent),
            length: l,
            width: w,
            thickness: 0.008,
          },
          B.P[c],
          stroke,
        );
      }
      const path = (z) => 0.75 * sin(z * 1.7) - 0.25 * z;
      for (let z = -3.3; z < 3.31; z += 0.104)
        for (let x = -5.4; x < 5.4; x += 0.126) {
          if ((x * x) / 29 + (z * z) / 11 > 1) continue;
          const trail = Math.abs(x - path(z)) < 0.61 + 0.12 * z + 0.12 * rand();
          const d = Math.min(Math.hypot(x + 2.05, (z - 0.35) * 1.35), Math.hypot(x - 2.23, (z + 0.18) * 1.18));
          const i = Math.floor(4.3 + 1.7 * rand() + 0.68 * sin(x * 3 + z * 4) + 0.42 * cos(z * 8 - x));
          const c =
            d < 1.14 ? turf[1 + Math.floor(rand() * 2)] : trail ? sand[2 + Math.floor(rand() * 4)] : turf[i];
          dab(x + 0.07 * rand(), 0.022 * rand(), z, 0.44, 0.23, rand() * 0.55 - 0.2, c);
        }
      for (let i = 0; i < 450; i++) {
        const x = rand() * 10 - 5,
          z = rand() * 6.4 - 3.2;
        if (
          (x * x) / 27 + (z * z) / 10 > 1 ||
          Math.abs(x - path(z)) < 0.76 ||
          (Math.abs(x) < 3.25 && Math.abs(z) < 1.18)
        )
          continue;
        const h = 0.07 + 0.17 * rand();
        for (let j = -1; j <= 1; j++)
          dab(x + j * 0.05, h * 0.37, z, h, 0.045, j * 0.51 + 0.15, turf[2 + Math.floor(rand() * 5)], true);
        if (i % 3) continue;
        const c = [light[0], gold[4], blush[1]][(i % 5) % 3];
        for (let j = 0; j < 5; j++) {
          const a = j * PI * 0.4;
          dab(x + 0.044 * sin(a), h + 0.044 * cos(a), z, 0.094, 0.064, a, c, true);
        }
        dab(x, h, z + 0.016, 0.067, 0.065, 0, gold[2], true);
      }
      // Broad foreground leaves and poppies frame the clearing.
      for (const side of [-1, 1])
        for (let i = 0; i < 26; i++) {
          const x = side * (1.65 + rand() * 1.94),
            z = 2.38 + 0.5 * rand(),
            h = 0.14 + 0.35 * rand();
          for (let j = -1; j <= 1; j++)
            dab(
              x + j * 0.09,
              h * 0.27,
              z,
              h,
              0.136,
              j * 0.68 - 0.28 * side,
              pine[1 + Math.floor(rand() * 5)],
              true,
            );
          if (i % 4) continue;
          dab(x, h * 0.48, z, h, 0.038, 0, pine[2], true);
          for (let j = -1; j <= 1; j++)
            dab(x + j * 0.055, h, z, 0.17, 0.128, j * 0.63, side < 0 ? red[4 + j] : gold[4 + j], true);
          dab(x, h - 0.04, z + 0.04, 0.079, 0.06, 0, stone[1], true);
        }
      for (let i = 0; i < 12; i++) {
        const x = (i % 2 ? 1 : -1) * (3.4 + rand() * 1.37);
        ball(
          null,
          [x, 0.04, -1.51 + rand() * 0.8],
          [0.19 + rand() * 0.19, 0.14 + rand() * 0.22, 0.3],
          rock,
          0.107,
        );
      }
      S.bake();
      const tags = K.deform.tags(S);
      const fox = frame(-2, 0, 0.85, yaw + 0.99),
        frog = frame(2, 0, -0.85, yaw - 0.85);
      function eye(f, tag, x, y, z, r) {
        f.ball(tag, [x, y, z], [r, r * 1.28, r * 0.84], dark, r * 0.28);
        f.ball(tag, [x - r * 0.23, y + r * 0.49, z + r * 0.74], r * 0.34, white, r * 0.16);
        f.ball(tag, [x + r * 0.36, y - r * 0.32, z + r * 0.76], r * 0.14, white, r * 0.095);
      }
      fox.ball('fox', [0, 0.68, -0.08], [0.62, 0.68, 0.72], coat, 0.064);
      fox.ball('fox', [0, 0.82, 0.41], [0.53, 0.55, 0.34], silk, 0.052);
      fox.ball('head', [0, 1.58, 0.21], [0.86, 0.74, 0.75], coat, 0.055);
      for (const s of [-1, 1]) {
        for (const z of [-0.42, 0.4]) {
          const x = s * (z < 0 ? 0.46 : 0.35);
          fox.ball('fox', [x, 0.36, z], [0.23, 0.36, 0.24], coat, 0.05);
          fox.ball('fox', [x, 0.15, z + 0.09], [0.238, 0.158, 0.29], silk, 0.044);
        }
        const ear = s < 0 ? 'nearEar' : 'farEar';
        fox.line(
          ear,
          [
            [s * 0.48, 2, 0.2],
            [s * 0.85, 2.74, 0.12],
          ],
          0.323,
          0.045,
          coat,
          0.044,
        );
        fox.line(
          ear,
          [
            [s * 0.53, 2.09, 0.414],
            [s * 0.815, 2.63, 0.215],
          ],
          0.149,
          0.016,
          solid([red[0], red[1], blush[0]]),
          0.034,
        );
        fox.line(
          'head',
          [
            [s * 0.45, 1.36, 0.59],
            [s * 0.98, 1.43, 0.29],
          ],
          0.232,
          0.012,
          silk,
          0.04,
        );
        fox.ball('head', [s * 0.147, 1.404, 0.867], [0.255, 0.187, 0.238], silk, 0.032);
        eye(fox, 'head', s * 0.402, 1.69, 0.837, 0.139);
        fox.ball('head', [s * 0.39, 1.96, 0.77], [0.105, 0.046, 0.048], silk, 0.026, s * 0.23);
        fox.ball('head', [s * 0.54, 1.49, 0.766], [0.104, 0.044, 0.041], solid(blush), 0.028);
        fox.line(
          'fox',
          [
            [s * 0.18, 0.98, 0.49],
            [s * 0.71, 0.68, 0.39],
          ],
          0.24,
          0.015,
          silk,
          0.05,
        );
      }
      fox.ball('head', [0, 1.502, 1.076], [0.115, 0.078, 0.076], dark, 0.025);
      fox.line(
        'head',
        [
          [0, 2.16, 0.22],
          [-0.08, 2.43, 0.11],
          [-0.21, 2.48, 0.09],
        ],
        0.176,
        0.01,
        flame,
        0.04,
      );
      fox.line(
        'tail',
        [
          [0, 0.48, -0.51],
          [-0.19, 0.65, -1.05],
          [-0.28, 1.08, -1.42],
        ],
        0.213,
        0.418,
        coat,
        0.059,
      );
      fox.line(
        'tail',
        [
          [-0.28, 1.12, -1.43],
          [-0.31, 1.52, -1.65],
          [-0.19, 2, -1.52],
        ],
        0.409,
        0.025,
        flame,
        0.05,
      );
      fox.line(
        'tail',
        [
          [-0.27, 1.55, -1.62],
          [-0.28, 1.86, -1.68],
          [-0.14, 2.19, -1.55],
        ],
        0.235,
        0.012,
        { ...paint(fire.slice(3), 'axis'), em: true },
        0.042,
      );
      fox.line(
        'tail',
        [
          [-0.45, 1.05, -1.34],
          [-0.67, 1.69, -1.21],
        ],
        0.224,
        0.01,
        flame,
        0.042,
      );
      frog.ball('frog', [0, 0.862, -0.19], [1.04, 0.89, 1.03], moss, 0.068);
      frog.ball('frog', [0, 0.75, 0.39], [0.904, 0.727, 0.694], belly, 0.063);
      frog.ball('frog', [0, 1.159, 0.455], [0.99, 0.58, 0.74], moss, 0.057);
      for (const s of [-1, 1]) {
        frog.ball('frog', [s * 0.81, 0.39, -0.25], [0.438, 0.401, 0.55], moss, 0.066);
        frog.ball('frog', [s * 0.84, 0.152, 0.066], [0.35, 0.17, 0.42], belly, 0.054);
        frog.ball('frog', [s * 0.58, 0.49, 0.81], [0.213, 0.434, 0.243], moss, 0.052, s * 0.24);
        for (let j = -1; j <= 1; j++)
          frog.ball(
            'frog',
            [s * 0.67 + j * 0.129, 0.12, 0.96 - 0.06 * j * s],
            [0.113, 0.111, 0.205],
            belly,
            0.038,
          );
        frog.ball('frog', [s * 0.56, 1.55, 0.72], [0.379, 0.395, 0.32], moss, 0.046);
        frog.ball('frog', [s * 0.56, 1.59, 0.912], [0.288, 0.301, 0.197], silk, 0.04);
        eye(frog, 'frog', s * 0.537, 1.6, 1.067, 0.177);
        frog.ball('frog', [s * 0.637, 1.222, 1.014], [0.172, 0.084, 0.071], solid(blush), 0.035);
      }
      frog.line(
        'frog',
        [
          [-0.337, 1.206, 1.184],
          [-0.21, 1.14, 1.225],
          [0, 1.13, 1.246],
          [0.21, 1.14, 1.225],
          [0.337, 1.206, 1.184],
        ],
        0.019,
        0.019,
        dark,
        0.015,
      );
      for (const s of [-1, 1])
        for (const [u, y, z, r] of [
          [0.21, 1.61, 0.92, 0.084],
          [0.077, 1.54, 1.004, 0.05],
          [0.309, 1.51, 1.005, 0.045],
        ])
          frog.ball('frog', [s * u, y, z], [r, r * 0.76, r * 0.52], solid(mint.slice(3)), 0.031);
      for (let j = 0; j < 10; j++) {
        const a = (j * PI) / 5;
        const frond = frame(...frog.at(0.72 * sin(a), 1.25, -0.26 + 0.72 * cos(a)), yaw - 0.85 + a);
        frond.ball('frill', [0, 0, 0], [0.337, 0.165, 0.66], j % 2 ? leaf : moss, 0.065);
        frond.line(
          'frill',
          [
            [0, 0.16, 0.08],
            [0, 0.12, 0.43],
            [0, 0.012, 0.7],
          ],
          0.029,
          0.012,
          belly,
          0.036,
        );
      }
      frog.line(
        'bud',
        [
          [0, 1.62, -0.14],
          [0.18, 2.21, -0.17],
        ],
        0.083,
        0.057,
        leaf,
        0.043,
      );
      for (const s of [-1, 1])
        frog.ball('bud', [s * 0.357 + 0.09, 1.971, -0.142], [0.474, 0.174, 0.21], moss, 0.05, s * 0.52);
      for (let i = 0; i < 7; i++) {
        const a = (i * 2 * PI) / 7;
        frog.ball(
          'bud',
          [0.18 + 0.301 * sin(a), 2.37 + 0.301 * cos(a), -0.16],
          [0.178, 0.289, 0.139],
          brass,
          0.045,
          -a,
        );
      }
      frog.ball('bud', [0.18, 2.37, -0.03], 0.267, { ...flame, em: true }, 0.042);
      const center = [0, 1.95, 0];
      ball('orb', [0, 1.95, 0], 0.394, paint(blue, 'contour'), 0.038);
      ball('orb', [0, 2.084, 0], [0.38, 0.294, 0.38], coat, 0.042);
      S.torus(center, 0.39, 0.043, brass, { res: 0.029, tag: 'orb' });
      ball('orb', [0, 1.96, 0.362], [0.181, 0.181, 0.083], brass, 0.028);
      ball('orb', [0, 1.96, 0.428], [0.145, 0.145, 0.048], solid([blue[1]]), 0.024);
      for (const a of [0, PI / 2])
        ball('orb', [0, 1.96, 0.486], [0.108, 0.023, 0.022], { ...white, em: true }, 0.012, a);
      S.bake();
      const pool = K.pool(B, 100);
      const W = B.finish({
        cam: { target: [0, 1.15, 0], dist: 10.2, yaw, pitch: 0.265, fov: 0.51 },
        radius: 20,
        dither: 0,
        fog: { c: 0, start: 1, max: 0 },
        look: { pixelSize: 1, clean: 1, splatCoverage: 'continuous' },
      });
      const stage = K.stage(W),
        particles = stage.add(K.particles(stage, pool));
      let next = 0;
      stage.add({
        update(dt, t) {
          if (t < next) return;
          next = t + 0.05;
          const a = t * 6;
          particles.emit({
            p: at(0.61 * cos(a), 1.95 + 0.26 * sin(a), 0.52 * sin(a)),
            v: [-0.32 * sin(a), 0.47, 0.32 * cos(a)],
            size: 0.012,
            life: 0.86,
            grav: 0,
            cols: [...light, gold[4], fire[2]],
            glow: true,
          });
          particles.emit({
            p: fox.at(-0.24, 1.88, -1.54),
            v: [0.17 * sin(32 * t), 0.85, 0.19 * cos(26 * t)],
            size: 0.012 + 0.009 * cos(18 * t),
            life: 0.83,
            cols: [light[0], gold[4], red[4]],
            streak: 0.03,
          });
        },
      });
      const part = (name, pivot, parent) => ({ ids: tags[name], pivot, parent });
      K.puppet(W, {
        parts: {
          fox: part('fox', fox.at(0, 0, 0)),
          head: part('head', fox.at(0, 1, 0.25), 'fox'),
          nearEar: part('nearEar', fox.at(-0.48, 2, 0.2), 'head'),
          farEar: part('farEar', fox.at(0.48, 2, 0.2), 'head'),
          tail: part('tail', fox.at(0, 0.48, -0.51), 'fox'),
          frog: part('frog', frog.at(0, 0, 0)),
          frill: part('frill', frog.at(0, 1.33, -0.26), 'frog'),
          bud: part('bud', frog.at(0, 1.62, -0.14), 'frog'),
          orb: part('orb', center),
        },
        pose(t, dt, { pose }) {
          const hop = Math.max(0, 1 - (((t % 5) - 2.2) / 0.33) ** 2);
          pose.fox = { pos: [0.45 * hop, 0.38 * hop, -0.18 * hop], scale: [1, 1 + 0.023 * sin(t * 3), 1] };
          pose.head = { rot: [0, 4 * sin(2 * t), 3 * cos(t * 3)] };
          pose.tail = { rot: [0, 14 * sin(3 * t), 7 * cos(4 * t)] };
          pose.nearEar = { rot: [8 * sin(5 * t), 0, 0] };
          pose.farEar = { rot: [6 * sin(5 * t - 0.6), 0, 0] };
          pose.frog = { scale: [1, 1 + 0.035 * sin(2.8 * t + 1), 1] };
          pose.bud = { rot: [5 * sin(t * 3), 0, 9 * cos(3 * t)] };
          pose.frill = { rot: [3 * sin(t * 4), 5 * sin(t * 2), 0] };
          pose.orb = { pos: [0, 0.114 * sin(2 * t), 0], rot: [0, t * 62 - 50, 12 * cos(t)] };
        },
      });
      return W;
    },
  };
});
