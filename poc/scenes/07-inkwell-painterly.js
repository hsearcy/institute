(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else {
    root.POC_SCENES = root.POC_SCENES || {};
    root.POC_SCENES['07-inkwell-painterly'] = factory;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (kit) {
  const { makeBuilder, makeSculpt, KIT: K } = kit;
  const { sin, cos, PI } = Math;
  return {
    id: '07-inkwell-painterly',
    name: 'Inkwell Living-World Fantasy',
    seed: 707,
    build(seed) {
      const B = makeBuilder(
        seed,
        [
          0x28303b, 0x201c30, 0x333549, 0x474c63, 0x63697b, 0x888594, 0xd7a17e, 0x243638, 0x364b3c, 0x49573d, 0x5b693e,
          0x747f48, 0xa1aa59, 0xe1d68a, 0x3e2b36, 0x60403b, 0x79503e, 0x986a4d, 0xd69c63, 0xffd692, 0xfff4cd, 0x712637,
          0xaf3724, 0xdf521e, 0xff8127, 0xffb832, 0xffeb68, 0xfffce2, 0x482668, 0x8c37de, 0xc964ff, 0xffcaff, 0x116666,
          0x23c699, 0x66ffe6, 0xdffffb,
        ],
      );
      const S = K.sculpt(makeSculpt(B)),
        rand = B.R,
        yaw = 0.36,
        tau = 2 * PI;
      Object.assign(S, {
        pixel: false,
        sun: K.V.norm([-0.5, 0.85, 0.55]),
        amb: 0.36,
        sky: 0.22,
        sunK: 0.78,
        aoK: 0.24,
        shSteps: 1,
      });
      const solid = (...r) => ({ r, fat: 0.58 });
      const lit = (...r) => ({ r, em: true, fat: 0.56 });
      const paint = (r, style = 'wash', direction = 'axis') => ({
        r,
        brush: { style, direction, length: 0.155, width: 0.091, grain: 0.09, seed, bendLimit: 0.8 },
        tex: (x, y, z, ny, t) => S.pick(r, 0.78 * t + 0.055 * sin(7 * x + 3 * y + 5 * z) + 0.03 * sin(16 * y - 8 * z)),
      });
      const stone = {
          ...solid(2, 3, 4, 5),
          tex: (x, y, z, ny, t) =>
            S.pick([2, 2, 3, 3, 4, 5], 0.74 * t + 0.105 * sin(8 * x + 1.7 * y + 3 * z) + 0.04 * cos(14 * y)),
        },
        masonry = solid(2, 3, 4, 4, 5, 6),
        grass = solid(7, 8, 9, 10, 11),
        leaves = {
          ...solid(7, 8, 9, 10, 11),
          brush: { style: 'wash', direction: 'contour', length: 0.48, width: 0.26, seed },
          tex: (x, y, z, ny, t) =>
            S.pick([7, 8, 8, 9, 10, 11], 0.74 * t + 0.082 * sin(x * 6 + z * 4) + 0.055 * cos(y * 10 - z * 3)),
        },
        bark = solid(14, 15, 16, 17),
        wood = solid(14, 15, 15, 16, 17),
        gold = solid(15, 17, 25, 19),
        coat = paint([21, 22, 23, 24, 18, 25], 'gouache'),
        silk = paint([16, 17, 18, 19, 20]),
        dark = solid(1),
        jade = paint([7, 32, 8, 10, 11, 12]);
      // Local x runs across each face. Local z points out through the nose.
      function frame(x, y, z, a, k = 1) {
        const X = [cos(a), 0, -sin(a)],
          Z = [sin(a), 0, cos(a)];
        const at = (u, v, w) => [x + k * (u * X[0] + w * Z[0]), y + k * v, z + k * (u * X[2] + w * Z[2])];
        function ball(tag, p, r, m, res, tilt = 0) {
          const axis = (b) => [X[0] * cos(b), sin(b), X[2] * cos(b)];
          S.ball(at(...p), Array.isArray(r) ? r.map((v) => v * k) : r * k, m, {
            tag,
            ghost: !tag,
            res: res * 1.55,
            ax: [axis(tilt), axis(tilt + PI / 2), Z],
          });
        }
        function line(tag, points, r, end, m, res) {
          S.tube(
            points.map((p) => at(...p)),
            r * k,
            end * k,
            m,
            { tag, ghost: !tag, res: res * 1.56 },
          );
        }
        function box(p, r, m, res, rd = 0.05, tilt = 0) {
          const axis = (b) => [X[0] * cos(b), sin(b), X[2] * cos(b)];
          S.box(at(...p), r, m, { rd, ghost: true, res: res * 1.2, ax: [axis(tilt), axis(tilt + PI / 2), Z] });
        }
        return { at, ball, line, box };
      }
      const land = frame(0, 0, 0, yaw),
        { at, ball, line, box } = land;
      const up = [0, 1, 0],
        front = at(0, 0, 1);
      S.pre = (x, y, z) =>
        y > -0.15 && Math.abs(x * cos(yaw) - z * sin(yaw)) < 6.8 && y < 3.1 - 0.32 * (x * sin(yaw) + z * cos(yaw) + 4);
      // Terraced ridge and the stair cut through its lower shelf.
      for (let i = -19; i <= 19; i++) {
        const x = i * 0.52;
        for (let j = 0; j < 4; j++)
          B.stick(
            ...at(x, 2.21 - 0.59 * j + 0.34 * sin(0.67 * x + j) + 0.16 * sin(1.66 * x), -10 + j * 0.74),
            at(1, 0.12 * cos(x + j), 0),
            1.14,
            0.54,
            B.P[[6, 5, 4, 3][j]],
            3,
          );
      }
      for (let i = -6; i <= 6; i++) {
        const x = i * 1.33,
          h = i === -2 ? 0.22 : 1.16 + 0.41 * cos(i * 1.8),
          z = -7 + rand();
        box([x, h / 2, z], [0.91, h / 2, 1.04], stone, 0.255, 0.18, 0.09 * sin(i));
        box([x, h, z], [0.92, 0.1, 1.06], grass, 0.245, 0.074);
      }
      for (const x of [-5.3, -1.4, -0.42, 0.69, 3.35, 4.53, 5.6]) {
        const z = -4.25 + rand() * 0.62,
          h = 0.78 + 0.25 * cos(x * 1.5);
        box([x, h / 2, z], [0.62, h / 2, 0.78], stone, 0.2, 0.13, 0.14 * sin(5 * x));
        box([x, h, z], [0.64, 0.079, 0.81], grass, 0.149, 0.062);
      }
      for (let i = 0; i < 6; i++)
        box([2.08, 0.08 + i * 0.135, -2.65 - 0.29 * i], [0.73, 0.12, 0.24], masonry, 0.13, 0.044, 0.018 * sin(i));
      const seam = (x, y, z, dx, dy, w, c) => B.stick(...at(x, y, z), at(dx, dy, 0), Math.hypot(dx, dy), w, B.P[c], 3);
      for (const side of [-1, 1]) {
        const x = -2.99 + side * 1.02;
        for (let i = 0; i < 4; i++)
          box(
            [x, 0.21 + i * 0.39, -3.87],
            [i ? 0.29 : 0.4, 0.19, i ? 0.34 : 0.46],
            masonry,
            0.115,
            0.055,
            0.04 * cos(i),
          );
        for (let i = 1; i <= 3; i++) seam(x, i * 0.39, -3.435, 0.15, 0.005, 0.016, 3);
        box([x, 1.53, -3.87], [0.38, 0.096, 0.41], stone, 0.105);
        ball(null, [x + 0.12, 1.64, -3.83], [0.34, 0.1, 0.4], grass, 0.095);
      }
      for (let i = -4; i <= 4; i++) {
        const a = (i * PI) / 9,
          x = -2.99 + 1.02 * sin(a),
          y = 1.61 + 1.02 * cos(a);
        box([x, y, -3.87], [0.184, i ? 0.285 : 0.38, i ? 0.34 : 0.41], masonry, 0.093, 0.035, -a);
        if (i < 4) {
          const b = a + PI / 18;
          seam(-2.99 + 1.02 * sin(b), 1.61 + 1.02 * cos(b), -3.41, 0.149 * sin(b), 0.149 * cos(b), 0.013, 3);
        }
        if (i === -3 || i === -2 || i === 3) ball(null, [x, y + 0.26, -3.83], [0.29, 0.095, 0.355], grass, 0.097);
      }
      for (const [x, z, h] of [
        [4.5, -2.6, 2.8],
        [-5.61, -2.25, 2.46],
        [-6.72, -5.1, 2.64],
      ]) {
        line(
          null,
          [
            [x, 0, z],
            [x - 0.18, h * 0.51, z],
            [x + 0.09, h, z],
          ],
          0.23,
          0.083,
          bark,
          0.103,
        );
        for (const s of [-1, 1]) {
          line(
            null,
            [
              [x - 0.14, h * 0.44, z],
              [x + 0.52 * s, h * 0.63, z],
              [x + 0.76 * s, h * 0.84, z],
            ],
            0.11,
            0.045,
            bark,
            0.07,
          );
          line(
            null,
            [
              [x, 0.51, z],
              [x + s * 0.48, 0.07, z + 0.27],
            ],
            0.156,
            0.048,
            bark,
            0.088,
          );
        }
        for (let j = 0; j < 7; j++) {
          const a = j * 2.4,
            r = 0.93 - 0.04 * j;
          ball(
            null,
            [x + r * cos(a), h * 0.79 + 0.165 * j, z + r * sin(a)],
            [0.74, 0.56, 0.65],
            leaves,
            0.155,
            0.24 * cos(a),
          );
        }
      }
      for (const [x, z, r] of [
        [-4.5, -1.9, 0.6],
        [-4, -1.55, 0.35],
        [-1.97, -2.8, 0.5],
        [5.46, -1, 0.55],
        [4.96, -0.41, 0.23],
        [-4, 2.46, 0.46],
        [4.05, 2.48, 0.55],
      ]) {
        box([x, r * 0.38, z], [r, r * 0.68, r * 0.82], stone, 0.135, r * 0.37, 0.34 * sin(x));
        ball(null, [x - 0.1, r, z], [r * 0.88, r * 0.18, r * 0.72], grass, 0.14);
      }
      const chest = frame(...at(4.09, 0.11, -0.57), yaw - 0.23);
      chest.box([0, 0.25, 0], [0.59, 0.26, 0.35], wood, 0.081);
      chest.box([0, 0.585, 0], [0.6, 0.19, 0.36], wood, 0.063, 0.13);
      for (const s of [-1, 1]) {
        B.stick(...chest.at(s * 0.396, 0.412, 0.446), up, 0.208, 0.037, B.P[14], 3);
        chest.box([s * 0.396, 0.27, 0], [0.041, 0.27, 0.38], solid(14, 15), 0.052);
        chest.box([s * 0.396, 0.59, 0], [0.038, 0.216, 0.39], solid(14, 15), 0.041, 0.034);
      }
      chest.box([0, 0.45, 0.394], [0.58, 0.025, 0.024], dark, 0.038);
      chest.box([0, 0.47, 0.433], [0.091, 0.107, 0.04], gold, 0.031, 0.018);
      chest.ball(null, [0, 0.48, 0.479], 0.038, dark, 0.02);

      const crown = [];
      function crystal(f, tag, x, y, z, h, lean, green = false) {
        const [a, b, c, d] = green ? [7, 32, 33, 34] : [28, 29, 30, 31];
        const p = (v, u = 0, w = 0) => f.at(x + h * (lean * v + u), y + h * v, z + h * w);
        const rim = (i, v) => p(v, 0.19 * cos((i * tau) / 5), 0.19 * sin((i * tau) / 5));
        for (let i = 0; i < 5; i++) {
          const u = rim(i, 0.64),
            v = rim(i + 1, 0.64);
          for (const [end, color] of [
            [p(1), [c, d, c, b, c][i]],
            [p(-0.12), [b, c, b, a, b][i]],
          ]) {
            for (let j = 0; j <= 7; j++) {
              const t = j / 7,
                q = u.map((n, k) => n + (v[k] - n) * t);
              const axis = end.map((n, k) => n - q[k]);
              if (tag) crown.push(B.count());
              B.stick(
                ...q.map((n, k) => n + axis[k] * 0.46),
                axis,
                Math.hypot(...axis) * 0.29,
                0.016 * h,
                B.P[color],
                3,
                { em: true },
              );
            }
          }
        }
      }
      for (const [x, z] of [
        [-1.31, -2.29],
        [3.31, 1.26],
        [-3.46, 1.95],
      ]) {
        for (let i = -1; i <= 1; i++)
          crystal(land, null, x + 0.18 * i, 0.065, z, 0.86 - 0.38 * Math.abs(i), 0.42 * i + 0.06);
      }
      S.bake();
      S.pre = null;
      // Paint the trail, surface light and contact shadows in one pass.
      const wash = K.surfaceBrush.prepare({ style: 'wash', seed });
      const blade = K.surfaceBrush.prepare({ style: 'bristle', seed, grain: 0.12 });
      const path = (z) => 1.08 * sin(1.27 * z + 0.2) + Math.min(0, z + 1) * 1.78;
      const hill = (x, z) =>
        0.14 * Math.max(0, Math.abs(x) - 3) * (0.65 + 0.35 * cos(2 * z + x)) + 0.06 * Math.max(0, -z - 1);
      function dab(x, y, z, l, w, a, c, tuft = false) {
        const normal = tuft ? front : up,
          tangent = tuft ? at(sin(a), cos(a), 0) : at(cos(a), 0, sin(a));
        K.surfaceBrush.stamp(
          B,
          {
            point: at(x, y, z),
            normal,
            tangent,
            bitangent: K.V.cross(normal, tangent),
            length: l,
            width: w,
            thickness: 0.012,
          },
          B.P[c],
          tuft ? blade : wash,
        );
      }
      for (let z = -5.1; z < 4.96; z += 0.154)
        for (let x = -6.7; x < 6.7; x += 0.177) {
          if (Math.abs(x) > 5.46 - z * 0.42) continue;
          const trail = Math.abs(x - path(z)) < 0.77 + 0.07 * z + 0.22 * rand();
          const light = 0.64 * sin(2 * x + z * 3) + 0.3 * cos(7 * z - x * 4) + 0.75 * rand();
          const shade = Math.floor(light + 0.5);
          const shadow = Math.hypot(Math.abs(x) - 2.2, (z + 0.15) * 1.22) < 1.14;
          const heat = Math.hypot(x + 3.6, z);
          let c = trail ? 16 + shade : 10 + shade;
          if (z < -2 || Math.abs(x) > 4.35) c--;
          if (shadow) c = trail ? 14 : 7;
          if (heat < 0.85) c = heat < 0.24 ? 18 : heat < 0.44 ? 17 : heat < 0.62 ? 15 : 14;
          const y = hill(x, z);
          dab(x, y + 0.012 * rand(), z, 0.59, 0.33, 0.27 * light, c);
          if (!trail && !shadow && heat > 0.8 && rand() < 0.4) {
            for (let i = -1; i <= 1; i++)
              dab(
                x + 0.048 * i,
                y + 0.061,
                z,
                0.11 + rand() * 0.2,
                0.048,
                0.58 + 0.31 * i + 0.25 * sin(z * 3 + x),
                c + (i === 0 ? 1 : 0),
                true,
              );
          }
        }
      for (let j = 0; j < 155; j++) {
        const z = 1.32 + rand() * 3.12,
          x = path(z) + (rand() - 0.5) * 1.92;
        dab(x, 0.024, z, 0.09 + 0.26 * rand(), 0.058, 0.12 * sin(4 * z), j % 3 ? 16 : 17);
      }
      // Swept tufts catch the last light along the path.
      for (let i = 0; i < 230; i++) {
        const z = 1.12 + rand() * 3.16,
          x = path(z) + (i % 2 ? 1 : -1) * (1.06 + rand() * 2.22);
        const h = 0.13 + rand() * 0.21,
          y = hill(x, z);
        for (let j = -1; j <= 1; j++)
          dab(x + j * 0.044, y + 0.086, z, h, 0.049, 0.46 + 0.31 * j + 0.22 * sin(4 * x + z), j === 0 ? 12 : 10, true);
      }
      for (const [x, z] of [
        [-2.58, 2.43],
        [-2.32, 2.35],
        [2.57, 2.12],
        [-1.07, -1.77],
      ]) {
        const r = 0.11 + 0.06 * rand();
        ball(null, [x, 0.104, z], [0.046, r, 0.048], silk, 0.039);
        ball(null, [x, 0.13 + r, z], [r, 0.58 * r, r], solid(15, 16, 17, 18), 0.043);
      }
      // Inlaid slate dais with broken arcs and four diamond seals.
      ball(null, [0, -0.095, 0], [1.36, 0.21, 1.36], solid(2, 3, 3), 0.083);
      S.bake();
      for (let i = 0; i < 120; i++) {
        const a = (i * tau) / 120;
        if (i % 30 < 4 || i % 30 > 26) continue;
        for (const r of [0.84, 1.09])
          B.stick(...at(r * cos(a), 0.142, r * sin(a)), at(-sin(a), 0, cos(a)), 0.038, 0.012, B.P[r < 1 ? 33 : 34], 3, {
            em: true,
          });
      }
      for (let i = 0; i < 4; i++) {
        const a = (i * PI) / 2;
        for (let j = 0; j < 12; j++) {
          const u = j / 12;
          B.stick(
            ...at(0.52 * ((1 - u) * cos(a) - u * sin(a)), 0.158, 0.52 * ((1 - u) * sin(a) + u * cos(a))),
            at(-cos(a) - sin(a), 0, cos(a) - sin(a)),
            0.045,
            0.015,
            B.P[33],
            3,
            { em: true },
          );
        }
        for (const s of [-1, 1])
          for (const t of [-1, 1])
            B.stick(
              ...at(
                (0.96 + 0.09 * s) * cos(a) - t * 0.086 * sin(a),
                0.142,
                (0.96 + 0.09 * s) * sin(a) + t * 0.086 * cos(a),
              ),
              at(s * cos(a) + t * sin(a), 0, s * sin(a) - t * cos(a)),
              0.09,
              0.019,
              B.P[34],
              3,
              { em: true },
            );
      }
      const tags = K.deform.tags(S);
      const fox = frame(-2, 0, 0.85, yaw + 0.77, 0.84),
        moss = frame(2, 0, -0.85, yaw - 0.73, 0.86);
      const eyes = [];
      function eye(f, tag, s, x, y, z, r) {
        f.ball(tag, [s * x, y, z], [r, r * 1.22, r * 0.83], dark, r * 0.32);
        eyes.push([tag, f.at(s * x, y, z), r * 0.85]);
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
          solid(14, 21, 22),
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
        eye(fox, 'head', s, 0.382, 1.69, 0.837, 0.161);
        fox.ball('head', [s * 0.39, 1.96, 0.77], [0.105, 0.046, 0.048], silk, 0.026, s * 0.23);
        fox.ball('head', [s * 0.54, 1.49, 0.766], [0.104, 0.044, 0.041], solid(22, 23), 0.028);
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
        'tail',
        [
          [0, 0.48, -0.51],
          [-0.45, 0.55, -1.02],
          [-0.79, 0.87, -1.32],
        ],
        0.19,
        0.396,
        coat,
        0.067,
      );
      for (const [x, h, w] of [
        [-3.83, 1.61, 0.24],
        [-3.5, 2.18, 0.405],
        [-3.23, 1.48, 0.21],
      ]) {
        for (let j = 0; j < 3; j++) {
          const p = (dx, y) => [x + dx, y, -0.28 + j * 0.134];
          line(
            'tail',
            [p(0.07, 0.78), p(-0.09, 0.99), p(0.097, h - j * 0.13 - 0.24), p(-0.074, h - j * 0.13)],
            w * (1 - 0.31 * j),
            0.009,
            lit([23, 24, 26][j]),
            0.048,
          );
        }
      }
      for (const x of [-3.76, -3.49, -3.25])
        line(
          'tail',
          [
            [x, 0.77, 0.087],
            [x - 0.052, 0.93, 0.107],
            [x + 0.05, x === -3.49 ? 1.46 : 1.16, 0.069],
          ],
          0.096,
          0.006,
          lit(27),
          0.033,
        );
      moss.ball('body', [0, 0.99, -0.23], [1.13, 0.96, 1.08], bark, 0.088);
      moss.ball('body', [0, 1.39, -0.22], [1.126, 0.74, 1.095], leaves, 0.076);
      for (let i = 0; i < 11; i++) {
        const a = (i * tau) / 11,
          x = 0.92 * sin(a),
          z = 0.91 * cos(a) - 0.23;
        moss.ball('body', [x, 1.26 + 0.08 * sin(i * 4), z], [0.31, 0.34, 0.33], leaves, 0.078);
        for (let j = -1; j <= 1; j++)
          moss.line(
            'body',
            [
              [x, 1.51, z],
              [x + 0.14 * j, 1.78 + 0.1 * cos(i + j), z + 0.13],
            ],
            0.082,
            0.008,
            leaves,
            0.052,
          );
      }
      moss.ball('face', [0, 1, 0.81], [0.84, 0.667, 0.624], jade, 0.061);
      moss.ball('face', [0, 0.786, 1.074], [0.651, 0.38, 0.41], paint([8, 9, 10, 11, 12, 13]), 0.058);
      for (const s of [-1, 1]) {
        for (const z of [-0.6, 0.54]) {
          moss.ball('body', [s * 0.74, 0.414, z], [0.349, 0.424, 0.374], jade, 0.066);
          for (let i = -1; i <= 1; i++)
            moss.ball('body', [s * 0.74 + i * 0.14, 0.144, z + 0.24], [0.115, 0.136, 0.165], silk, 0.05);
        }
        eye(moss, 'face', s, 0.426, 1.117, 1.304, 0.162);
        moss.ball('face', [s * 0.42, 1.39, 1.213], [0.14, 0.054, 0.065], leaves, 0.035, s * 0.22);
        moss.line(
          'face',
          [
            [s * 0.62, 1.12, 0.81],
            [s * 1.04, 1.52, 0.98],
          ],
          0.217,
          0.016,
          jade,
          0.045,
        );
        crystal(moss, 'body', s * 0.4, 1.86, -0.25, 0.77, s * 0.43, true);
      }
      crystal(moss, 'body', 0, 1.96, -0.23, 1.08, 0.08);
      crystal(moss, 'body', 0.18, 1.86, 0.18, 0.64, 0.3);
      const center = [0, 1.9, 0];
      ball('orb', [0, 1.9, 0], 0.42, stone, 0.045);
      S.torus(center, 0.423, 0.047, gold, { res: 0.037, tag: 'orb' });
      for (const [r, w, m, z] of [
        [0.564, 0.025, lit(34), 0],
        [0.226, 0.041, gold, 0.381],
        [0.167, 0.02, lit(34), 0.415],
      ])
        S.torus(at(0, 1.9, z), r, w, m, { ax: [at(1, 0, 0), front, up], res: 0.037, tag: 'orb' });
      ball('orb', [0, 1.9, 0.421], [0.15, 0.15, 0.085], lit(34), 0.029);
      ball('orb', [0, 1.9, 0.505], 0.074, lit(27), 0.021);
      for (let j = 0; j < 8; j++) {
        const a = (j * PI) / 4;
        ball('orb', [0.56 * sin(a), 1.9 + 0.56 * cos(a), 0], [0.048, 0.105, 0.052], gold, 0.027, -a);
      }
      S.bake();
      tags.body.push(...crown);
      // Set the iris and catchlight on the visible hemisphere of each eye.
      for (const [tag, origin, r] of eyes) {
        for (const [u, v, w, size, c] of [
          [0, 0.28, 0.85, 0.42, 25],
          [0, 0.36, 1.04, 0.3, 1],
          [-0.18, 0.61, 1.28, 0.134, 27],
        ]) {
          tags[tag].push(B.count());
          B.iso(...K.V.add(origin, at(u * r, v * r, w * r)), size * r, B.P[c], 3, { em: c !== 1 });
        }
      }
      for (let i = -8; i <= 8; i++) {
        const u = i / 8;
        tags.face.push(B.count());
        B.iso(...moss.at(0.182 * u, 0.869 + 0.055 * u * u, 1.505 - 0.021 * u * u), 0.011, B.P[1], 3);
      }
      const pool = K.pool(B, 220);
      const W = B.finish({
        cam: { target: [0, 1, 0], dist: 10.6, yaw, pitch: 0.414, fov: 0.59 },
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
          next = t + 0.041;
          const a = t * 5;
          particles.emit({
            p: at(0.73 * cos(a), 1.9 + 0.69 * sin(a), 0.25 * sin(a)),
            v: [-0.23 * sin(a), 0.32, 0.15 * cos(a)],
            size: 0.018,
            life: 0.76,
            grav: 0,
            cols: [35, 34, 25],
            glow: true,
          });
          particles.emit({
            p: at(-3.66 + 0.34 * sin(t * 37), 1.38 + 0.41 * cos(t * 14), 0),
            v: [0.28 * cos(t * 19), 1.35, 0.06],
            size: 0.023,
            life: 1,
            grav: 0,
            cols: [26, 25, 23],
            streak: 0.05,
            glow: true,
          });
          particles.emit({
            p: moss.at(0.57 * sin(t * 19), 2.1, -0.26),
            v: [0.16 * cos(a), 0.64, 0.06],
            size: 0.018,
            life: 1.3,
            grav: 0,
            cols: [31, 30, 29],
            glow: true,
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
          body: part('body', moss.at(0, 0, 0)),
          face: part('face', moss.at(0, 1, 0.45), 'body'),
          orb: part('orb', center),
        },
        pose(t, dt, { pose }) {
          const hop = Math.max(0, 1 - (((t % 5) - 2.2) / 0.33) ** 2);
          pose.fox = { pos: [0.38 * hop, 0.39 * hop, -0.16 * hop], scale: [1, 1 + 0.023 * sin(t * 3), 1] };
          pose.head = { rot: [0, 4 * sin(2 * t), 3 * cos(t * 3)] };
          pose.tail = { rot: [0, 9 * sin(3 * t), 6 * cos(5 * t)] };
          pose.nearEar = { rot: [8 * sin(5 * t), 0, 0] };
          pose.farEar = { rot: [6 * sin(5 * t - 0.6), 0, 0] };
          pose.body = { scale: [1, 1 + 0.034 * sin(2.8 * t + 1), 1] };
          pose.face = { rot: [4 * cos(3 * t), 5 * sin(2 * t), 0] };
          pose.orb = { pos: [0, 0.124 * sin(2 * t), 0], rot: [0, 12 * sin(2 * t), 12 * cos(t)] };
        },
      });
      return W;
    },
  };
});
