(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else {
    root.POC_SCENES = root.POC_SCENES || {};
    root.POC_SCENES['05-plush-toybox'] = factory;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (kit) {
  const { makeBuilder, makeSculpt, KIT: K } = kit;
  return {
    id: '05-plush-toybox',
    name: 'Cozy Plush & Felt Toybox',
    seed: 505,
    build(seed) {
      const palette = [0x1b1929];
      const ramp = (...colors) => colors.map((c) => palette.push(c) - 1);
      const orange = ramp(0x802c35, 0xb33d27, 0xde5926, 0xf98131, 0xffaa50, 0xffd582);
      const cream = ramp(0xb66e56, 0xdfa778, 0xffda9d, 0xffedc5, 0xfff8e4);
      const honey = ramp(0xb84924, 0xef7722, 0xffb629, 0xffdf61, 0xfff6ab);
      const mint = ramp(0x185350, 0x318664, 0x62b974, 0x9cdb76, 0xcef58b, 0xf4ffba);
      const pine = ramp(0x172f40, 0x1b504d, 0x26715b, 0x429977, 0x86c888);
      const rose = ramp(0x812846, 0xc53a53, 0xf75f68, 0xff9692, 0xffc2aa);
      const berry = ramp(0x52235d, 0x81388d, 0xb55acf, 0xe88aff, 0xffc6ee);
      const wood = ramp(0x502735, 0x743739, 0x9c5036, 0xc07643, 0xe6a55e);
      const dark = ramp(0x130f21, 0x201525, 0x372233, 0x56303a);
      const B = makeBuilder(seed, palette),
        S = K.sculpt(makeSculpt(B));
      const { sin, cos, PI, hypot } = Math,
        tau = PI * 2,
        yaw = 0.38;
      const point = (x, y, z, a = yaw) => [x * cos(a) + z * sin(a), y, z * cos(a) - x * sin(a)];
      S.sun = K.V.norm(point(-0.48, 0.84, 0.66));
      S.view = point(0, 0.34, 0.94);
      S.amb = 0.22;
      const felt = (r, len = 0.11, comb = [0, -1, 0]) =>
        K.look.fur(
          r.flatMap((c) => [c, c, c]),
          { len, w: 0.015, comb, n: 1, lay: 0.58, droop: 0.18, clump: 0.28, still: true }
        );
      const wax = (r, k = 0.42) => K.look.wax(r, { depth: 0.34, k, gloss: { c: cream[4], at: 0.986 } });
      const lit = (c) => ({ r: [c], em: true });
      const ball = (p, r, m, res, tag, ax) => S.ball(p, r, m, { res: res * 1.11, tag, ax });
      const sides = [-1, 1];

      // Oval embroidery hoop. The two pads are inset into the same cloth.
      const rx = 4.42,
        rz = 2.78,
        pad = 2.13;
      for (let i = 0; i < 200; i++) {
        const a = (tau * i) / 200,
          x = cos(a),
          z = sin(a);
        const tangent = point(-rx * z, 0, rz * x);
        B.stick(...point(rx * x, 0.007, rz * z), tangent, 0.083, 0.032, B.P[wood[4]], 3);
        B.stick(...point(rx * x, -0.46, rz * z), tangent, 0.075, 0.032, B.P[wood[1]], 3);
        if (i % 4 === 0)
          B.stick(...point((rx + 0.053) * x, -0.135, (rz + 0.053) * z), tangent, 0.048, 0.013, B.P[cream[2]], 3);
        for (let j = 0; j < 7; j++) {
          const c = [1, 2, 3, 2, 3, 4, 2][j] - (x > 0.55 ? 1 : 0);
          B.disc(
            ...point(rx * x, -0.52 + j * 0.072, rz * z),
            K.V.norm(point(x / rx, 0, z / rz)),
            0.064,
            0.023,
            B.P[wood[c]],
            3
          );
        }
      }
      for (let x = -rx; x <= rx; x += 0.135)
        for (let z = -rz; z <= rz; z += 0.135) {
          if (hypot(x / rx, z / rz) > 0.977) continue;
          const d = hypot(Math.abs(x) - pad, z);
          const c = d < 0.94 ? pine[1] : d < 1.47 ? mint[2] : pine[3];
          B.disc(...point(x, 0, z), B.UP, 0.076, 0.013, B.P[c], 3);
        }
      function yarn(options, color) {
        const plan = K.textile.stitch({ samples: 2, length: 0.83, arch: 0.5, ...options });
        K.textile.draw(B, plan, { object: 'meadow', sides: 4, ambient: 0.64, light: S.sun, color });
      }
      yarn(
        {
          size: [8.6, 5.2],
          columns: 24,
          rows: 15,
          radius: 0.052,
          chart: (u, v) => point((u - 0.5) * 8.6, 0.066, (0.5 - v) * 5.2),
          mask: (u, v) =>
            Math.max(
              hypot(2 * u - 1, 2 * v - 1) - 0.98,
              1.56 - hypot(Math.abs(u - 0.5) * 8.6 - pad, (v - 0.5) * 5.2)
            ),
          direction: (u) => [Math.floor(u * 28) % 2 ? 0.55 : -0.55, 1]
        },
        ({ index }) => ['#84c887', '#68b68b', '#99d297'][index % 3]
      );
      function border(x, w, h, n, y, r, color) {
        yarn(
          {
            size: [tau * w, 0.2],
            columns: n,
            rows: 1,
            radius: r,
            direction: [1, 0],
            chart: (u, v) => ({
              p: point(x + (w + 0.2 * v - 0.1) * cos(tau * u), y, (h + 0.2 * v - 0.1) * sin(tau * u)),
              n: B.UP
            })
          },
          color
        );
      }
      border(0, rx - 0.17, rz - 0.17, 88, 0.137, 0.048, '#ffdb9e');
      for (const s of sides) border(s * pad, 1.45, 1.45, 35, 0.119, 0.055, '#fff1ba');

      // A compass rose sewn into the middle of the cloth.
      for (let i = 0; i < 8; i++) {
        const a = (i * PI) / 4,
          r = i % 2 ? 0.26 : 0.39;
        B.stick(
          ...point(r * sin(a), 0.151, r * cos(a)),
          point(sin(a), 0, cos(a)),
          r * 0.43,
          0.046,
          B.P[i % 2 ? cream[2] : honey[3]],
          3
        );
      }
      ball(point(0, 0.17, 0), [0.18, 0.091, 0.18], wax(honey), 0.071);
      // Little cut felt trees and toadstools around the rim.
      for (const [x, z, h] of [
        [-3.3, -1.33, 1.35],
        [-2.78, -1.75, 2.12],
        [-1.4, -2.18, 1.44],
        [1.64, -2.07, 1.58],
        [3.24, -1.43, 2.11],
        [3.54, -1.22, 1.18]
      ]) {
        ball(point(x, 0.31, z), [0.13, 0.4, 0.13], { r: wood }, 0.105);
        ball(point(x, h * 0.59 + 0.16, z), [h * 0.28, h * 0.48, h * 0.26], { r: pine }, 0.138);
        for (let j = 0; j < 5; j++)
          ball(point(x, 0.48 + j * h * 0.13, z + h * 0.255), [0.025, 0.052, 0.025], { r: mint }, 0.052);
      }
      for (const [x, z, h] of [
        [-3.59, 0.92, 0.57],
        [-3.22, 1.38, 0.38],
        [3.44, 1.1, 0.66],
        [3.82, 0.76, 0.4],
        [0.58, -2.22, 0.45]
      ]) {
        ball(point(x, h * 0.38, z), [h * 0.21, h * 0.4, h * 0.21], { r: cream }, 0.075);
        ball(point(x, h * 0.77, z), [h * 0.48, h * 0.32, h * 0.48], wax(rose), 0.067);
        for (const a of [-0.9, 0.2, 1.28, 2.35, 3.5])
          ball(point(x + h * 0.33 * sin(a), h * 0.99, z + h * 0.33 * cos(a)), h * 0.092, lit(cream[3]), 0.044);
      }
      for (const [x, z] of [
        [-2.76, 1.8],
        [-1.16, 1.96],
        [0.86, 2.15],
        [1.27, 1.91],
        [2.95, 1.6],
        [-0.65, -1.63]
      ]) {
        for (let j = 0; j < 5; j++) {
          const a = (j * tau) / 5;
          ball(
            point(x + 0.13 * sin(a), 0.14, z + 0.13 * cos(a)),
            [0.084, 0.062, 0.119],
            { r: cream },
            0.062,
            null,
            B.frame(yaw + a)
          );
        }
        ball(point(x, 0.196, z), 0.085, wax(honey), 0.055);
      }
      // Tiny crossed threads scattered across the twilight backdrop.
      for (const [x, y, r] of [
        [-5.16, 2.42, 0.061],
        [-3.99, 2.96, 0.026],
        [-1.13, 2.92, 0.043],
        [-0.55, 2.48, 0.021],
        [0.62, 3.26, 0.065],
        [1.24, 2.72, 0.023],
        [4.26, 2.85, 0.055],
        [4.85, 1.46, 0.026]
      ]) {
        const p = point(x, y, -2.55);
        B.stick(...p, B.UP, r * 1.32, 0.012, B.P[honey[3]], 3);
        B.stick(...p, point(1, 0, 0), r, 0.012, B.P[cream[3]], 3);
      }
      S.bake();
      const tags = K.deform.tags(S);
      // Work in each toy's local frame, with +Z through its nose.
      function toy(x, turn, tag) {
        const a = yaw + turn;
        const at = (u, v, w) => K.V.add(point(x, 0, 0), point(u, v, w, a));
        function puff(p, r, m, res = 0.12, roll = 0, name = tag, tilt = 0) {
          ball(at(...p), r, m, res, name, B.frame(a, tilt, roll));
        }
        function thread(points, r, m, name = tag) {
          S.tube(
            points.map((p) => at(...p)),
            r,
            r,
            m,
            { res: r * 1.55, tag: name }
          );
        }
        function eye(x, y, z) {
          puff([x, y, z], 0.168, wax(dark, 0.08), 0.041);
          puff([x - 0.039, y + 0.073, z + 0.154], 0.049, lit(cream[4]), 0.029);
          puff([x + 0.048, y + 0.001, z + 0.173], 0.022, lit(cream[3]), 0.021);
        }
        return { at, puff, thread, eye };
      }
      const fox = toy(-pad, 0.615, 'fox'),
        moss = toy(pad, -0.61, 'moss');
      const F = fox.puff,
        M = moss.puff;
      F([0, 0.78, -0.09], [0.69, 0.73, 0.63], felt(orange, 0.16));
      F([0, 0.75, 0.405], [0.48, 0.55, 0.24], felt(cream, 0.09), 0.101);
      F([0, 1.63, 0.04], [0.98, 0.82, 0.82], felt(orange, 0.105), 0.091);
      for (const s of sides) {
        const ear = 'ear' + s;
        F([s * 0.67, 2.32, -0.035], [0.374, 0.67, 0.26], felt(orange), 0.097, -s * 0.41, ear);
        F([s * 0.68, 2.37, 0.153], [0.238, 0.461, 0.098], { r: rose }, 0.067, -s * 0.41, ear);
        F([s * 0.48, 0.325, 0.34], [0.31, 0.254, 0.36], felt(wood, 0.08), 0.103);
        F([s * 0.578, 0.871, 0.327], [0.215, 0.39, 0.23], felt(orange), 0.105, s * 0.38);
        F([s * 0.59, 0.641, 0.395], [0.217, 0.202, 0.226], felt(cream, 0.068), 0.098);
        F([s * 0.51, 1.435, 0.556], [0.469, 0.293, 0.273], felt(cream, 0.09), 0.097, s * 0.23);
        F([s * 0.189, 1.485, 0.817], [0.254, 0.193, 0.208], felt(cream, 0.065), 0.083);
        fox.eye(s * 0.422, 1.787, 0.776);
        F([s * 0.646, 1.539, 0.845], [0.141, 0.076, 0.043], { r: rose }, 0.046);
        F([s * 0.4, 2.063, 0.681], [0.126, 0.062, 0.049], { r: cream }, 0.052, s * 0.21);
        fox.thread(
          [
            [0, 1.493, 1.077],
            [s * 0.09, 1.439, 1.1],
            [s * 0.174, 1.49, 1.075]
          ],
          0.022,
          lit(dark[1])
        );
      }
      for (let i = 0; i < 6; i++) {
        const a = 0.41 + i * 0.184;
        F(
          [0, 1.63 + 0.918 * sin(a), 0.04 + 0.928 * cos(a)],
          [0.021, 0.021, 0.05],
          lit(cream[2]),
          0.035,
          0,
          'fox',
          PI / 2 - a
        );
      }
      F([0, 1.6, 1.049], [0.139, 0.091, 0.096], wax(dark), 0.036);
      F([-0.72, 0.825, -0.77], [0.435, 0.88, 0.504], felt(orange, 0.217, [-0.4, 1, 0]), 0.109, 0.77, 'tail');
      F([-1.18, 1.37, -1.105], [0.47, 0.68, 0.44], felt(honey, 0.186, [0, 1, 0]), 0.11, 0.22, 'tail');
      F([-1.162, 1.86, -1.138], [0.295, 0.478, 0.293], felt(cream, 0.145, [0.5, 1, 0]), 0.105, -0.32, 'tail');

      M([0, 1, -0.17], [1.14, 0.967, 1.036], felt(pine, 0.14), 0.106);
      M([0, 1.047, 0.393], [1.04, 0.8, 0.842], felt(mint, 0.095), 0.096);
      M([0, 0.682, 0.699], [0.786, 0.442, 0.534], felt(cream, 0.073), 0.106);
      for (const s of sides) {
        M([s * 0.698, 0.335, 0.62], [0.37, 0.265, 0.399], felt(mint), 0.109);
        M([s * 0.83, 0.324, -0.542], [0.36, 0.266, 0.351], felt(mint), 0.109);
        M([s * 0.544, 1.445, 0.826], [0.387, 0.413, 0.304], felt(mint, 0.08), 0.098);
        moss.eye(s * 0.529, 1.473, 1.107);
        M([s * 0.655, 1.09, 1.067], [0.171, 0.09, 0.063], { r: rose }, 0.051);
        M([s * 0.473, 1.982, -0.041], [0.265, 0.646, 0.166], felt(mint, 0.07), 0.103, -s * 1.01, 'bud');
        for (let i = 0; i < 4; i++)
          M(
            [s * (0.25 + i * 0.154), 1.859 + i * 0.096, 0.162],
            [0.05, 0.024, 0.031],
            lit(cream[2]),
            0.037,
            s * 0.5,
            'bud'
          );
      }
      moss.thread(
        [
          [-0.23, 1.041, 1.226],
          [-0.145, 0.969, 1.253],
          [0, 0.93, 1.294],
          [0.145, 0.969, 1.253],
          [0.23, 1.041, 1.226]
        ],
        0.027,
        { r: dark }
      );
      for (let i = 0; i < 5; i++) {
        const a = 0.24 + 0.205 * i;
        M(
          [0, 1.047 + 0.896 * sin(a), 0.393 + 0.941 * cos(a)],
          [0.021, 0.02, 0.048],
          lit(cream[3]),
          0.036,
          0,
          'moss',
          PI / 2 - a
        );
      }
      M([0, 2.09, -0.16], [0.098, 0.382, 0.098], { r: mint }, 0.069, 0, 'bud');
      M([0, 2.43, -0.16], [0.395, 0.41, 0.385], wax(berry, 0.91), 0.056, 0, 'bud');
      for (const s of sides)
        M([s * 0.15, 2.77, -0.16], [0.115, 0.24, 0.128], { r: mint }, 0.062, -s * 0.99, 'bud');

      const orb = toy(0, 0, 'orb'),
        center = point(0, 1.93, 0);
      ball(center, 0.425, wax(rose, 0.22), 0.046, 'orb');
      ball(point(0, 1.835, 0), [0.417, 0.35, 0.417], wax(cream), 0.049, 'orb');
      S.torus(center, 0.413, 0.046, { r: wood }, { res: 0.041, tag: 'orb' });
      orb.puff([0, 1.93, 0.427], [0.167, 0.167, 0.074], { r: wood }, 0.04);
      orb.puff([0, 1.93, 0.484], [0.127, 0.127, 0.043], wax(honey), 0.037);
      orb.puff([0, 1.93, 0.507], [0.095, 0.095, 0.035], lit(cream[4]), 0.034);
      S.bake();
      const pool = K.pool(B, 80);
      const W = B.finish({
        cam: { target: [0, 1, 0], dist: 9.8, yaw, pitch: 0.34, fov: 0.661, sway: 0 },
        // Gaussian yarn edges keep the colored pass within the renderer's fragment budget.
        look: { splatFootprints: false, pixelSize: 1, splatCoverage: 'continuous', clean: 1 },
        detail: 16,
        dither: 0.14,
        ao: { k: 0.52, range: 0.54 },
        radius: 8,
        fog: { c: 0, start: 1, max: 0 }
      });
      const stage = K.stage(W);
      const parts = {
        fox: { pivot: point(-pad, 0.05, 0) },
        moss: { pivot: point(pad, 0.05, 0) },
        tail: { parent: 'fox', pivot: fox.at(-0.32, 0.56, -0.38) },
        bud: { parent: 'moss', pivot: moss.at(0, 1.8, -0.16) },
        orb: { pivot: center }
      };
      for (const s of sides) parts['ear' + s] = { parent: 'fox', pivot: fox.at(s * 0.48, 2, 0) };
      for (const name in parts) parts[name].ids = tags[name];
      K.puppet(W, {
        parts,
        pose(t, dt, p) {
          for (const s of sides) {
            const beat = sin(t * 3.7) * s,
              k = 0.04 * beat;
            p.pose[s < 0 ? 'fox' : 'moss'] = {
              scale: [1 - k / 2, 1 + k, 1 - k / 2],
              pos: [0, 0.112 * Math.max(0, beat) ** 3, 0]
            };
            p.pose['ear' + s] = { rot: [4 * sin(5 * t + s), 0, 6 * sin(5 * t + s)] };
          }
          p.pose.tail = { rot: [0, 12 * sin(3 * t), 7 * sin(3 * t + 0.7)] };
          p.pose.bud = { rot: [0, 0, 9 * sin(3.7 * t - 0.6)] };
          p.pose.orb = { pos: [0, 0.13 * sin(2.6 * t), 0], rot: [0, 40 * (t - 0.8), -9] };
        }
      });
      const dust = stage.add(K.particles(stage, pool));
      let next = 0,
        i = 0;
      stage.add({
        update(dt, t) {
          if (t < next) return;
          next = t + 0.035;
          const a = i++ * 2.4;
          dust.emit({
            p: point(0.69 * cos(a), 1.89 + 0.64 * sin(a), 0.13 * sin(2 * a)),
            v: [0.16 * cos(a), 0.38, 0.04],
            life: 1.45,
            cols: [cream[4], honey[3], honey[1]],
            size: 0.01 + 0.009 * (i % 3),
            grav: 0,
            fade: 0.55
          });
        }
      });
      return W;
    }
  };
});
