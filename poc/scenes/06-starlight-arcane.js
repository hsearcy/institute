(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else {
    root.POC_SCENES = root.POC_SCENES || {};
    root.POC_SCENES['06-starlight-arcane'] = factory;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (kit) {
  const { makeBuilder, makeSculpt, KIT: K } = kit;
  return {
    id: '06-starlight-arcane',
    name: 'Starlight Neon & Crystal',
    seed: 606,
    build(seed) {
      const B = makeBuilder(
        seed,
        [
          0x070a18, 0x10102b, 0x191944, 0x171939, 0x343269, 0x514e94, 0x8479dd, 0xc0b4ff, 0x240e26, 0x51112b,
          0x861633, 0xbd2530, 0xef4931, 0xff7032, 0xffad38, 0xffed8a, 0xfffce2, 0x082036, 0x073949, 0x075966,
          0x098985, 0x10bf9a, 0x25ffcb, 0xbaffef, 0x103171, 0x1855aa, 0x258ff2, 0x44ddff, 0xe2ffff, 0x60347f
        ]
      );
      const S = K.sculpt(makeSculpt(B));
      const { sin, cos, PI } = Math,
        tau = 2 * PI,
        yaw = 0.36;
      const at = (x, y, z) => [x * cos(yaw) + z * sin(yaw), y, z * cos(yaw) - x * sin(yaw)];
      S.view = B.norm(at(0, 0.29, 1));
      S.sun = B.norm(at(-0.4, 0.9, 0.55));
      const lit = (c) => ({ r: [c], em: true });
      const dot = (p, r, c, a = 3) => B.iso(...p, r, B.P[c], a, { em: true, nd: true });
      const line = (p, q, w, c, a = 3) => {
        const d = q.map((v, i) => v - p[i]);
        B.stick(...p.map((v, i) => v + d[i] / 2), d, Math.hypot(...d) * 0.42, w, B.P[c], a, {
          em: true,
          nd: true
        });
      };
      function ring(x, y, z, r, w, c, n = 128) {
        for (let i = 0; i < n; i++) {
          const t = (tau * i) / n;
          B.stick(...at(x + r * cos(t), y, z + r * sin(t)), at(-sin(t), 0, cos(t)), (4 * r) / n, w, B.P[c], 3, {
            em: true
          });
        }
      }
      // Dust lanes and diffraction spikes in the distant sky.
      for (let i = 0; i < 375; i++) {
        const x = B.rr(-13, 13),
          y = B.rr(-5, 8),
          p = at(x, y, -10);
        if (i < 100) dot(at(x, 0.18 * x + B.rr(-1.3, 1.3), -11), B.rr(0.5, 1.8), B.pick([4, 25, 29]), 0.074);
        dot(p, B.rr(0.008, 0.022), B.pick([5, 6, 7, 27, 28]));
        if (i % 18 === 0) {
          dot(p, 0.2, 26, 0.23);
          line(at(x, y - 0.2, -10), at(x, y + 0.2, -10), 0.012, 7);
          line(at(x - 0.12, y, -10), at(x + 0.12, y, -10), 0.012, 7);
        }
      }
      // A broken celestial dial above the sanctuary.
      for (let i = 0; i <= 96; i++) {
        const a = (PI * i) / 96;
        const dial = (r) => at(r * cos(a), -0.58 + r * sin(a), -6);
        if (i % 8 !== 4) B.stick(...dial(3.68), at(-sin(a), cos(a), 0), 0.082, 0.015, B.P[5], 2, { em: true });
        if (i % 4 === 0) line(dial(3.78), dial(i % 8 ? 3.87 : 4.05), 0.02, 6);
        if (i % 8 === 0) dot(dial(3.68), 0.048, 7);
      }
      const stone = { r: [1, 1, 2, 2, 3, 4] };
      S.lathe([0, -0.65, 0], 0.65, [4.3, 4.85], stone, { res: 0.21 });
      for (const r of [3.96, 4.06, 4.65, 4.8]) ring(0, 0.085, 0, r, 0.017, r === 4.65 ? 6 : 4, 220);
      for (let i = 0; i < 64; i++) {
        const a = (i * tau) / 64;
        const mark = (r, t = 0) => at(r * cos(a + t), 0.09, r * sin(a + t));
        line(mark(4.14), mark(4.56), 0.014, 5);
        if (i % 2 === 0) {
          for (const s of [-1, 1]) {
            line(mark(4.15, 0.049), mark(4.35, 0.049 + s * 0.026), 0.018, 7);
            line(mark(4.55, 0.049), mark(4.35, 0.049 + s * 0.026), 0.018, 6);
          }
        }
      }
      for (const s of [-1, 1]) {
        const x = 2.17 * s,
          z = -0.09 * s,
          c = s < 0 ? 13 : 22;
        S.lathe(at(x, 0, z), 0.12, [1.66, 1.57], stone, { res: 0.145 });
        ring(x, 0.185, z, 1.51, 0.017, c);
        ring(x, 0.185, z, 1.19, 0.014, c);
        ring(x, 0.185, z, 1.12, 0.01, s < 0 ? 15 : 23);
        for (let i = 0; i < 32; i++) {
          const a = (i * tau) / 32;
          const rune = (r, t) => at(x + r * cos(a + t), 0.185, z + r * sin(a + t));
          line(rune(1.25, -0.04), rune(1.44, 0), 0.017, c);
          line(rune(1.44, 0), rune(1.32, 0.05), 0.017, c);
          if (i % 2) dot(rune(1.28, 0.04), 0.026, 16);
          dot(rune(1.5, 0), 0.24, c, 0.075);
        }
        for (const [u, z0, h] of [
          [5.28, -1.65, 3.09],
          [5.13, -3.45, 1.26]
        ]) {
          const X = s * u;
          S.lathe(at(X, 0, z0), 0.6, [0.56, 0.34], stone, { res: 0.125 });
          ring(X, 0.48, z0, 0.41, 0.028, 6, 44);
          const profile = (t) => 0.32 * Math.min(1, t * 5, (1 - t) * 4);
          S.lathe(at(X, 0.58, z0), h, profile, K.look.glass([4, 6, 27], { a: 0.12 }), {
            res: 0.115,
            ghost: true
          });
          S.lathe(at(X, 0.64, z0), h * 0.92, (t) => profile(t) * 0.64, { r: [3, 4, 25, 26, 27] }, { res: 0.105 });
          for (let j = 0; j < 6; j++) {
            const a = (j * tau) / 6;
            const pt = (t) => at(X + profile(t) * cos(a), 0.58 + t * h, z0 + profile(t) * sin(a));
            for (const [l, r] of [
              [0, 0.2],
              [0.2, 0.75],
              [0.75, 1]
            ])
              line(pt(l), pt(r), 0.015, j % 2 ? 6 : 27);
          }
          dot(at(X, h * 0.75, z0), 0.7, 26, 0.34);
        }
      }
      // Eight-point compass and cut joints between the stone sectors.
      for (let i = 0; i < 16; i++) {
        const a = (i * tau) / 16;
        const ray = (r, t = 0) => at(r * cos(a + t), 0.125, r * sin(a + t));
        if (i % 4 === 0) {
          dot(ray(3.54), 0.068, 7);
          dot(ray(3.54), 0.21, 6, 0.24);
        }
        line(ray(2.6), ray(3.91), 0.016, 1);
        for (const side of [-1, 1]) {
          line(ray(3.86), ray(3.58, side * 0.065), 0.019, 5);
          line(ray(3.58, side * 0.065), ray(3.23), 0.019, 4);
          if (i % 2 === 0) {
            const length = i % 4 === 0 ? 3.13 : 1.9;
            line(ray(length), ray(0.57, (side * PI) / 8), 0.023, 6);
            line(ray(length - 0.18), ray(0.4, (side * PI) / 8), 0.02, 4);
          }
        }
      }
      for (const r of [0.38, 0.76, 2.5, 2.57, 3.16]) ring(0, 0.108, 0, r, 0.02, r < 1 ? 7 : 5);
      S.bake();
      const tags = K.deform.tags(S);
      let tag = 'fox';
      const ball = (p, r, m, res = 0.06, roll = 0, ghost = false) =>
        S.ball(at(...p), r, m, { tag, res: res * 1.21, ax: B.frame(yaw, 0, roll), ghost });
      const tube = (pts, r, end, m, res = 0.055, ghost = false) =>
        S.tube(
          pts.map((p) => at(...p)),
          r,
          end,
          m,
          { tag, res: res * 1.21, ghost }
        );
      const fur = { r: [8, 9, 10, 11, 12] },
        ink = lit(0),
        cream = { r: [11, 13, 14, 15, 16] };
      const flame = K.look.jelly([10, 11, 12, 13, 14], { a: 0.74, glow: [12, 13, 14, 15], k: 0.8, depth: 0.65 });
      ball([-2.25, 0.94, 0.1], [0.72, 0.38, 0.38], fur, 0.065, 0.13);
      for (const s of [-1, 1]) {
        const z = 0.1 + s * 0.31;
        ball([-2.66, 0.83, z], [0.33, 0.35, 0.23], fur);
        for (const x of [-2.74, -1.77]) {
          const foot = x + s * 0.19;
          tube(
            [
              [x, 0.86, z],
              [x - 0.08, 0.52, z],
              [foot, 0.25, z]
            ],
            0.155,
            0.098,
            fur
          );
          ball([foot + 0.06, 0.23, z], [0.2, 0.115, 0.146], { r: [8, 9, 10, 11] }, 0.045);
          ball([foot, 0.36, z], [0.136, 0.045, 0.136], lit(14), 0.035);
        }
      }
      tag = 'tail';
      const plume = [
        [-2.78, 0.84, 0.1],
        [-3.25, 1.03, 0.15],
        [-3.54, 1.46, 0.18],
        [-3.54, 1.96, 0.17],
        [-3.34, 2.29, 0.1],
        [-3.38, 2.66, 0.08]
      ];
      tube(plume, (t) => 0.13 * (1 - t) + 0.35 * sin(PI * t) ** 1.4, 0, flame, 0.055, true);
      tube(plume.slice(0, -1), (t) => 0.08 * (1 - t) + 0.17 * sin(PI * t), 0, lit(15));
      for (const s of [-1, 1])
        tube(
          [
            [-3.45, 1.3, 0.22],
            [-3.53 + s * 0.36, 1.73, 0.28],
            [-3.6 + s * 0.45, 2.14, 0.24],
            [-3.49 + s * 0.32, 2.34, 0.21]
          ],
          0.235,
          0.009,
          flame
        );
      tag = 'head';
      ball([-1.84, 1.17, 0.1], [0.43, 0.51, 0.43], flame);
      for (let i = 0; i < 9; i++) {
        const a = (i * tau) / 9;
        tube(
          [
            [-1.75, 1.31, 0.1],
            [-1.98 + 0.32 * cos(a), 1.09, 0.1 + 0.45 * sin(a)],
            [-2.21 + 0.55 * cos(a), 0.91 + 0.25 * sin(2 * a), 0.1 + 0.55 * sin(a)]
          ],
          0.234,
          0.01,
          i % 2 ? lit(14) : flame
        );
      }
      for (const [x, y, tipX, tipY] of [
        [-1.68, 1.34, -1.47, 0.87],
        [-1.83, 1.29, -1.93, 0.76],
        [-2.02, 1.31, -2.41, 0.97],
        [-2.11, 1.36, -2.63, 1.46]
      ]) {
        tube(
          [
            [x, y, 0.47],
            [(x + tipX) / 2, y - 0.08, 0.61],
            [tipX, tipY, 0.6]
          ],
          0.148,
          0.006,
          flame,
          0.046,
          true
        );
        tube(
          [
            [x, y, 0.6],
            [tipX, tipY, 0.63]
          ],
          0.084,
          0.006,
          lit(15),
          0.037,
          true
        );
      }
      ball([-1.66, 1.68, 0.12], [0.56, 0.49, 0.49], fur, 0.045);
      for (const s of [-1, 1]) {
        const x = -1.73 + s * 0.24,
          z = 0.1 - s * 0.26;
        tube(
          [
            [x, 1.95, z],
            [x - 0.14, 2.56, z + s * -0.16]
          ],
          0.225,
          0.019,
          fur,
          0.04
        );
        tube(
          [
            [x + 0.05, 2.02, z + 0.13],
            [x - 0.1, 2.44, z - s * 0.12 + 0.05]
          ],
          0.116,
          0.006,
          lit(13),
          0.033
        );
      }
      ball([-1.32, 1.54, 0.27], [0.35, 0.175, 0.254], cream, 0.04);
      ball([-1.02, 1.59, 0.32], [0.097, 0.075, 0.116], ink, 0.032);
      tube(
        [
          [-1.49, 1.49, 0.47],
          [-1.86, 1.46, 0.52],
          [-2.2, 1.56, 0.48]
        ],
        0.128,
        0.01,
        cream,
        0.04
      );
      ball([-1.45, 1.75, 0.556], [0.2, 0.126, 0.064], ink, 0.033, -0.32);
      ball([-1.425, 1.75, 0.616], [0.156, 0.089, 0.035], lit(14), 0.024, -0.32);
      ball([-1.36, 1.75, 0.661], [0.034, 0.076, 0.015], ink, 0.018);
      tube(
        [
          [-1.36, 2.09, 0.37],
          [-1.22, 1.91, 0.38]
        ],
        0.066,
        0.012,
        lit(15),
        0.022
      );
      tag = 'moss';
      const moss = { r: [0, 17, 18, 19, 20] },
        belly = { r: [18, 19, 20, 21, 23] };
      const jade = K.look.jelly([18, 19, 20, 21, 22], {
        a: 0.8,
        k: 0.6,
        glow: [20, 21, 22, 23],
        gloss: { c: 28, at: 0.98 }
      });
      ball([2.28, 0.87, -0.08], [0.94, 0.66, 0.75], moss);
      ball([1.86, 0.75, 0.14], [0.6, 0.5, 0.58], belly);
      for (const s of [-1, 1]) {
        const z = -0.08 + s * 0.51;
        ball([2.85, 0.63, z], [0.5, 0.48, 0.35], moss);
        tube(
          [
            [2.05, 0.94, z],
            [2.24, 0.65, z * 1.3],
            [1.97, 0.29, z * 1.48]
          ],
          0.23,
          0.147,
          moss
        );
        for (const x of [1.93, 2.89])
          for (let i = -1; i <= 1; i++) {
            ball([x + i * 0.15, 0.225, z * 1.5], [0.13, 0.097, 0.2], belly, 0.047);
          }
      }
      tag = 'shell';
      ball([2.54, 1.38, -0.16], [0.82, 0.77, 0.74], jade, 0.067);
      for (const [x, y, z, h, w] of [
        [2.36, 1.91, -0.24, 1.06, 0.54],
        [2.97, 1.66, -0.04, 0.81, 0.39],
        [2.63, 1.67, 0.41, 0.43, 0.28]
      ]) {
        tube(
          [
            [x, y - 0.18, z],
            [x, y + h * 0.7, z]
          ],
          0.14,
          0.085,
          belly
        );
        ball([x, y + h * 0.77, z], [w, w * 0.15, w], lit(22), 0.05);
        ball([x, y + h * 0.86, z], [w, w * 0.59, w], jade, 0.05);
        for (let i = 0; i < 5; i++)
          ball(
            [x + w * 0.79 * cos(i * 1.26), y + h * 0.86 + w * 0.39, z + w * 0.79 * sin(i * 1.26)],
            0.062,
            lit(23),
            0.033
          );
      }
      for (const [x, y, z] of [
        [3.08, 0.78, 0.73],
        [2.92, 0.87, 0.81],
        [2.79, 0.82, 0.84],
        [2.27, 0.67, 0.86]
      ]) {
        ball([x, y, z], 0.062, lit(22), 0.036);
      }
      tag = 'face';
      ball([1.61, 1.21, 0.17], [0.73, 0.5, 0.68], moss, 0.055);
      ball([1.46, 1.03, 0.24], [0.59, 0.23, 0.57], belly);
      for (const s of [-1, 1]) {
        const x = 1.43 + s * 0.31,
          z = 0.18 + s * 0.42;
        ball([x, 1.55, z], [0.31, 0.35, 0.31], moss, 0.045);
        ball([x - 0.145, 1.59, z + 0.14], [0.218, 0.21, 0.17], ink, 0.04);
        ball([x - 0.206, 1.59, z + 0.256], [0.171, 0.164, 0.1], lit(22), 0.033);
        ball([x - 0.24, 1.59, z + 0.343], [0.094, 0.039, 0.041], ink, 0.021);
      }
      ball([1.18, 1.27, 0.71], [0.04, 0.033, 0.026], ink, 0.022);
      for (let i = 0; i < 3; i++)
        tube(
          [
            [1.65 + i * 0.11, 1.32, 0.85 - i * 0.023],
            [1.58 + i * 0.11, 1.19, 0.86 - i * 0.023]
          ],
          0.028,
          0.016,
          lit(22),
          0.021
        );
      tube(
        [
          [1.02, 1.12, 0.62],
          [1.27, 1.1, 0.78],
          [1.55, 1.13, 0.83]
        ],
        0.027,
        0.019,
        ink,
        0.028
      );
      tag = 'orb';
      const rim = Array.from({ length: 49 }, (_, i) => [
        0.47 * cos((i * tau) / 48),
        1.95 + 0.45 * sin((i * tau) / 48),
        -0.12 * sin((i * tau) / 48)
      ]);
      tube(rim, 0.021, 0.021, lit(27), 0.028, true);
      ball([0, 1.95, 0], 0.47, K.look.glass([25, 27, 28], { a: 0.12 }), 0.057, 0, true);
      for (const s of [-1, 1]) {
        tube(
          [
            [0, 1.95, 0],
            [0, 1.95 + s * 0.34, 0]
          ],
          0.112,
          0.004,
          lit(16),
          0.032
        );
        tube(
          [
            [0, 1.95, 0],
            [s * 0.26, 1.95, 0]
          ],
          0.081,
          0.005,
          lit(16),
          0.032
        );
      }
      ball([0, 1.95, 0.105], 0.09, lit(16), 0.024);
      const orbit = Array.from({ length: 49 }, (_, i) => [
        0.71 * cos((i * tau) / 48),
        1.95 + 0.09 * cos((i * tau) / 48),
        0.54 * sin((i * tau) / 48)
      ]);
      tube(orbit, 0.026, 0.026, lit(14), 0.032, true);
      S.bake();
      for (const [x, y, z, r, c] of [
        [-3.54, 1.72, 0.55, 0.82, 14],
        [-1.92, 1.12, 0.57, 0.59, 13],
        [2.5, 2, 0.4, 1, 22],
        [0, 1.95, 0.42, 0.63, 26]
      ])
        dot(at(x, y, z), r, c, 0.22);
      const pool = K.pool(B, 220);
      const W = B.finish({
        cam: { target: [0, 1.1, 0], dist: 10.2, yaw, pitch: 0.28 },
        detail: 16,
        dither: 0.18,
        colored: true,
        refract: 2
      });
      const stage = K.stage(W);
      K.puppet(W, {
        parts: {
          fox: { ids: tags.fox, pivot: at(-2, 0.12, 0), slices: 4 },
          head: { ids: tags.head, pivot: at(-1.8, 1.2, 0.1), parent: 'fox' },
          tail: { ids: tags.tail, pivot: at(-2.8, 0.84, 0.1), parent: 'fox' },
          moss: { ids: tags.moss, pivot: at(2, 0.12, 0), slices: 4 },
          face: { ids: tags.face, pivot: at(1.8, 1, 0), parent: 'moss' },
          shell: { ids: tags.shell, pivot: at(2.5, 1.3, 0), parent: 'moss' },
          orb: { ids: tags.orb, pivot: [0, 1.95, 0] }
        },
        pose(t, dt, p) {
          p.pose.fox = { stretch: 1 + 0.026 * sin(t * 3) };
          p.pose.head = { rot: [0, 4 * sin(t * 1.7), 2 * sin(t * 3)] };
          p.pose.tail = { rot: [5 * sin(t * 2), 9 * sin(t * 2.2), 6 * sin(t * 2.5)] };
          p.pose.moss = { stretch: 1 + 0.045 * sin(t * 2) };
          p.pose.face = { rot: [3 * sin(t * 2), 4 * sin(t), 0] };
          p.pose.shell = { rot: [0, 0, 3 * sin(2 * t - 0.5)] };
          p.pose.orb = { pos: [0, 0.1 * sin(t * 2), 0], rot: [9 * sin(t), 0, 8 * sin(t * 1.4)] };
        }
      });
      const ps = stage.add(
        K.particles(stage, pool, { flow: K.flow.sum(K.flow.wind([0.1, 0.62, 0]), K.flow.curl(1, 0.4)) })
      );
      let next = 0;
      stage.add({
        update(dt, t) {
          if (t < next) return;
          next = t + 0.07;
          ps.embers(at(-3.54, 1.98, 0.2), 2, [15, 14, 13]);
          ps.embers([0, 2.15, 0], 1, [16, 15, 27]);
          for (let i = 0; i < 3; i++)
            ps.emit({
              p: at(B.rr(-5, 5), B.rr(0.3, 2.8), B.rr(-4, 2)),
              v: [0, 0.2, 0],
              life: 2,
              size: 0.027,
              cols: [27, 23, 22],
              ride: 0.8,
              glow: true
            });
        }
      });
      return W;
    }
  };
});
