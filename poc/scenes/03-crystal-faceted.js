(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else {
    root.POC_SCENES = root.POC_SCENES || {};
    root.POC_SCENES['03-crystal-faceted'] = factory;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (kit) {
  const { makeBuilder, makeSculpt, KIT: K } = kit;
  const { sin, cos, PI } = Math,
    tau = 2 * PI;
  const { add, sub, mul } = K.V;
  const rgb = (c) => [c >> 16, (c >> 8) & 255, c & 255];
  const yaw = 0.42;
  function turn([x, y, z], a = yaw) {
    return [x * cos(a) + z * sin(a), y, z * cos(a) - x * sin(a)];
  }

  return {
    id: '03-crystal-faceted',
    name: 'Faceted Jewel-Craft',
    seed: 303,
    build(seed) {
      const B = makeBuilder(
        seed,
        [
          0x131a2c, 0xffe498, 0x70ffdf, 0xff9651, 0xffffff, 0xfff9c8, 0xffce77, 0xffda38, 0x21182f, 0x292445, 0x34305c,
          0x433a74, 0x514797, 0x59558b, 0x7553c5, 0xb795ff, 0x49355a, 0x664060, 0x9e6175, 0xd28a71, 0xffbd84, 0xffd694,
          0xe59550, 0xff7385, 0x71203f, 0x982338, 0xc82f2a, 0xf24530, 0xff6720, 0xff812d, 0xffac42, 0xffdf95, 0x103e52,
          0x085c61, 0x007877, 0x039485, 0x26bfa9, 0x00e9c0, 0x49cf99, 0x66ebb1, 0x62c955, 0xdcff8a, 0x384574, 0x588eae,
          0x4660cc, 0xa6caff, 0x65efff, 0x283a9d
        ]
      );
      const S = K.sculpt(makeSculpt(B));
      const gold = 0xffcd68,
        pearl = 0xfff5c4,
        ink = 0x231734;
      const ids = [],
        bid = [];
      let bone = -1;
      function attach(indices) {
        if (bone < 0) return;
        for (const i of indices) {
          ids.push(i);
          bid.push(bone);
        }
      }
      function tri(a, b, c, color) {
        const patch = K.surfacePatches.triangle(B, [turn(a), turn(b), turn(c)], {
          color: rgb(color),
          animation: { em: color === 0xfff9a1 || color === 0xdcff8a || color === 0x39ffcf }
        });
        if (patch.end > patch.first) attach([patch.first]);
      }
      function quad(a, b, c, d, color) {
        tri(a, b, c, color);
        tri(a, c, d, color);
      }
      function sculpt(at, half, color, size = 0.18, round = null, emissive = false) {
        const p = turn(at),
          mat = { r: [1] };
        const shape =
          round === null ? S.ball(p, half, mat, { hold: true }) : S.box(p, half, mat, { hold: true, rd: round });
        const plan = K.facets.fromSdf(shape, {
          bounds: { min: sub(p, half), max: add(p, half) },
          size,
          method: round === null ? 'surfaceNets' : 'dualContour'
        });
        attach(
          K.facets.draw(B, plan, {
            color: rgb(color),
            grouping: 'normal',
            shadeSteps: 7,
            ambient: 0.36,
            variation: 0.04,
            light: [0.25, 0.72, 0.86],
            emissive,
            seed
          }).ids
        );
      }
      // Cut stones have a girdle, a sloped crown and a single pointed tip.
      function gem(base, delta, r, colors, n = 5) {
        const ring = (i, h, w) =>
          add(add(base, mul(delta, h)), [r * w * cos((i * tau) / n), 0, r * w * sin((i * tau) / n)]);
        for (let i = 0; i < n; i++) {
          const a = ring(i, 0, 0.74),
            b = ring(i + 1, 0, 0.74),
            c = ring(i + 1, 0.64, 1),
            d = ring(i, 0.64, 1);
          tri(a, b, c, colors[i % 3]);
          tri(a, c, d, colors[(i + 1) % 3]);
          tri(d, c, add(base, delta), colors[3 - (i % 2)]);
          tri(a, b, base, colors[0]);
        }
      }
      const violet = [0x393478, 0x7553c5, 0x5141a0, 0xb795ff];
      const jade = [0x008c91, 0x00e9c0, 0x39ffcf, 0xdcff8a];
      const fire = [0xff4931, 0xff9925, 0xffda38, 0xfff9a1];
      function band([x, y, z], rx, rz, h, w, color, n = 32, gap = 0, tilt = 0) {
        const point = (i, s, t) => [
          x + (rx - (s * rx) / rz) * cos((i * tau) / n),
          y + t + tilt * sin((i * tau) / n),
          z + (rz - s) * sin((i * tau) / n)
        ];
        for (let i = 0; i < n; i++) {
          const j = i + 1 - gap;
          if (w === rz) tri(point(i, 0, 0), point(j, 0, 0), [x, y, z], color);
          else if (w) quad(point(i, 0, 0), point(j, 0, 0), point(j, w, 0), point(i, w, 0), color);
          if (h)
            quad(
              point(i, 0, 0),
              point(j, 0, 0),
              point(j, 0, -h),
              point(i, 0, -h),
              color === gold ? 0xe59550 : i % 3 === 0 ? 0x433a74 : 0x34305c
            );
        }
      }
      function leaf(a, b, side, c, d) {
        const m = mul(add(a, b), 0.5);
        tri(a, add(m, side), b, c);
        tri(a, b, sub(m, side), d);
      }
      function tuft(x, y, z, s, flower) {
        for (let i = 0; i < 6; i++) {
          const a = i * 2.4,
            r = s * (0.5 + (i % 3) * 0.22);
          leaf(
            [x, y, z],
            [x + r * cos(a), y + s * (1.2 - i * 0.12), z + r * sin(a)],
            [-sin(a) * s * 0.21, s * 0.08, cos(a) * s * 0.21],
            i % 2 ? 0x26bfa9 : 0x588eae,
            i % 2 ? 0x167376 : 0x384574
          );
        }
        if (flower) {
          const p = [x, y + s, z];
          for (let i = 0; i < 5; i++) {
            const a = (i * tau) / 5;
            leaf(
              p,
              add(p, [0.21 * cos(a), 0.1, 0.21 * sin(a)]),
              [-0.08 * sin(a), 0.06, 0.08 * cos(a)],
              0xff7385,
              0xffbe7e
            );
          }
          gem(p, [0, 0.16, 0], 0.065, fire);
        }
      }

      // Four-point stars beyond the rim.
      for (let i = 0; i < 144; i++) {
        const x = 9 * sin(i * 23.51),
          y = 1.5 + 4.96 * cos(i * 7.41),
          z = -4 - (i % 4);
        const r = i % 7 ? 0.043 : 0.103;
        const p = [x, y, z];
        const tint = i % 7 ? 0x588eae : gold;
        leaf(add(p, [0, -r * 1.65, 0]), add(p, [0, r * 1.65, 0]), [r * 0.32, 0, 0], tint, tint);
        if (i % 7 === 0) leaf(add(p, [-r, 0, 0]), add(p, [r, 0, 0]), [0, r * 0.35, 0], pearl, pearl);
      }
      // A broken celestial dial frames the prism between the two towers.
      function dial(a, r) {
        return [r * cos(a), 0.98 + r * sin(a), -3.12];
      }
      for (let i = 0; i < 40; i++) {
        const a = (i * PI) / 40,
          b = a + 0.072;
        quad(dial(a, 2.55), dial(b, 2.55), dial(b, 2.572), dial(a, 2.572), 0x7553c5);
        if (i % 2 === 0) {
          const p = dial(a, 2.56);
          const r = i % 5 ? 0.056 : 0.135;
          leaf(add(p, [0, -r, 0]), add(p, [0, r, 0]), [r * 0.59, 0, 0], gold, pearl);
        }
      }

      // Floating observatory and twin sunstone seals.
      band([0, -0.36, 0], 5, 3.15, 0.46, 0, 0x9670a5, 12);
      band([0, -0.28, 0], 5.04, 3.18, 0.08, 0.12, gold, 12);
      band([0, -0.16, 0], 5, 3.15, 0.13, 3.15, 0x59558b, 12);
      band([0, -0.15, 0], 4.79, 2.94, 0, 0.035, 0xc8a0aa, 12);
      band([0, -0.76, 0], 5.02, 3.17, 0.04, 0.025, gold, 12);
      {
        for (const side of [-1, 1]) {
          leaf([side * 0.21, -0.13, 2.21], [side * 1.29, -0.13, 2.21], [0, 0, 0.082], 0x9670a5, gold);
        }
        leaf([0, -0.12, 1.68], [0, -0.12, 2.74], [0.26, 0, 0], 0x7553c5, 0x65efff);
        leaf([0, -0.16, 3.17], [0, -1.13, 3.17], [0.4, 0, -0.05], gold, 0xe59550);
        leaf([0, -0.245, 3.2], [0, -0.984, 3.2], [0.277, 0, -0.05], 0x7553c5, 0x65efff);
      }
      band([0, -0.14, 0], 1.06, 1.06, 0, 0.05, gold, 24, 0.18);
      for (let i = 0; i < 8; i++) {
        const a = (i * PI) / 4;
        leaf([0, -0.13, 0], [0.85 * cos(a), -0.13, 0.85 * sin(a)], [-0.12 * sin(a), 0, 0.12 * cos(a)], gold, 0xb47667);
      }
      for (const sign of [-1, 1]) {
        const x = sign * 2.17;
        band([x, 0.02, 0], 1.77, 1.77, 0.18, 0.06, 0xad7475, 16);
        band([x, 0.065, 0], 1.74, 1.74, 0.045, 1.74, 0xffd694, 16);
        band([x, 0.071, 0], 1.62, 1.62, 0, 0.12, sign < 0 ? 0xdb6752 : 0x248591, 16);
        band([x, 0.078, 0], 1.59, 1.59, 0, 0.06, pearl, 32, 0.16);
        for (let i = 0; i < 8; i++) {
          const a = (i * PI) / 4;
          leaf(
            [x + 1.26 * cos(a), 0.085, 1.26 * sin(a)],
            [x + 1.69 * cos(a), 0.085, 1.69 * sin(a)],
            [-0.11 * sin(a), 0, 0.11 * cos(a)],
            pearl,
            0xe59550
          );
        }
        band([x + 0.12, 0.082, -0.12], 1.07, 0.66, 0, 0.66, 0xd28a71, 20);
        band([x, 0.09, 0], 0.79, 0.44, 0, 0.44, 0xa75c60, 20);
        for (let i = 0; i < 4; i++) {
          const u = sign * (3.43 + i * 0.357),
            z = -1.91 + i * 0.34,
            h = [0.86, 1.55, 2.37, 1.16][i];
          sculpt([u, h * 0.5 - 0.18, z], [0.306, h * 0.5, 0.31], 0x514d89, 0.36, 0.09);
          gem([u, h - 0.21, z], [sign * 0.21, h * 0.81, 0.08], 0.345, violet);
          tuft(u, -0.12, z + 0.53, 0.38 + (i % 2) * 0.19, i % 2);
        }
        for (let i = 0; i < 6; i++) {
          const u = sign * (1.53 + i * 0.52),
            z = 2.61 - i * 0.247;
          sculpt([u, -0.17, z], [0.39, 0.235, 0.33], 0x7661a0, 0.22);
          tuft(u, 0, z, 0.28 + 0.13 * (i % 3), i % 3 === 1);
          if (i % 2 === 0) gem([u + 0.23, 0, z], [0.14, 0.5, 0.05], 0.16, violet);
        }
      }

      const fox = [-1.8, 1.52, 0.12],
        moss = [1.54, 1.09, 0.31];
      function face(center, sign) {
        const local = (x, y, z) => add(center, turn([x, y, z], sign * 0.55));
        for (const side of [-1, 1]) {
          const eye = local(side * 0.328, 0.162, 0.617);
          sculpt(eye, [0.126, 0.163, 0.126], ink, 0.052, null, true);
          sculpt(add(eye, [-0.026, 0.076, 0.111]), [0.045, 0.049, 0.044], 0xffffff, 0.024, null, true);
          sculpt(
            local(side * 0.49, 0.002, 0.504),
            [0.109, 0.055, 0.083],
            sign > 0 ? 0xff6246 : 0xff9277,
            0.041,
            null,
            true
          );
        }
        if (sign > 0) {
          sculpt(local(0, -0.052, 0.59), [0.32, 0.19, 0.235], pearl, 0.09);
          sculpt(local(0, 0.044, 0.805), [0.103, 0.074, 0.083], ink, 0.038, null, true);
        } else {
          const a = local(-0.142, 0.025, 0.698),
            b = local(0.142, 0.025, 0.698);
          tri(a, b, local(0, -0.096, 0.712), ink);
        }
      }
      bone = 0;
      sculpt([-2.36, 0.79, 0], [0.77, 0.67, 0.62], 0xff592e);
      for (const s of [-1, 1]) {
        for (const x of [-2.76, -1.95]) {
          sculpt([x, 0.46, s * 0.35], [0.216, 0.31, 0.2], 0xcd392d, 0.12, 0.1);
          sculpt([x + 0.055, 0.239, s * 0.35], [0.26, 0.15, 0.216], 0xffcc7e, 0.11, 0.09);
        }
        const p = add(fox, turn([s * 0.43, 0.35, 0], 0.55));
        const ear = (x, y, z) => add(p, turn([x, y, z], 0.55));
        const a = ear(-0.35, 0, 0.13),
          b = ear(0.35, 0, 0.13),
          c = ear(s * 0.37, 1.04, -0.115),
          d = ear(0, 0.04, -0.33);
        tri(a, b, c, 0xff9b37);
        tri(a, d, c, 0xd43330);
        tri(b, d, c, 0xff5a24);
        tri(ear(-0.206, 0.12, 0.133), ear(0.24, 0.12, 0.133), ear(s * 0.312, 0.846, -0.035), 0x982338);
        sculpt(ear(s * 0.185, -0.31, 0.21), [0.22, 0.132, 0.168], 0xffdf95, 0.088);
      }
      for (let i = 0; i < 8; i++) {
        const a = (i * tau) / 8;
        const root = [-2.04 + 0.38 * cos(a), 1.24, 0.41 * sin(a)];
        const tip = [-2.04 + 0.77 * cos(a), 0.53 + 0.14 * cos(a * 3), 0.76 * sin(a)];
        leaf(root, tip, [-0.35 * sin(a), 0, 0.35 * cos(a)], pearl, 0xffb04e);
      }
      sculpt(fox, [0.77, 0.69, 0.696], 0xff792f, 0.186);
      face(fox, 1);
      bone = 1;
      sculpt([-3.03, 0.87, 0], [0.52, 0.415, 0.4], 0xf24530, 0.16);
      sculpt([-3.43, 1.26, 0], [0.48, 0.55, 0.426], 0xff6720, 0.16);
      gem([-3.36, 1.27, 0], [-0.38, 1.11, 0], 0.389, fire);
      gem([-3.4, 1.28, 0.12], [-0.71, 0.615, 0.14], 0.237, fire);
      gem([-3.48, 1.36, 0.21], [0.17, 0.65, 0.13], 0.182, fire);
      bone = 2;
      for (const x of [1.87, 2.95])
        for (const z of [-0.462, 0.462]) sculpt([x, 0.353, z], [0.3, 0.263, 0.254], 0x49cf99, 0.12, 0.126);
      sculpt([2.46, 0.85, 0], [1.076, 0.584, 0.894], 0xfbd46b, 0.19);
      sculpt([2.48, 1.161, 0], [1.063, 0.886, 0.874], 0x039485, 0.236);
      for (let i = 0; i < 8; i++) {
        const a = (i * tau) / 8;
        gem(
          [2.53 + 0.65 * cos(a), 1.31, 0.583 * sin(a)],
          [0.473 * cos(a), 0.66 + (i % 2) * 0.22, 0.433 * sin(a)],
          0.235,
          i % 3 ? jade : fire
        );
      }
      gem([2.56, 1.74, 0], [0.187, 1.17, -0.05], 0.416, jade);
      sculpt(moss, [0.72, 0.615, 0.69], 0x66ebb1, 0.19);
      for (const s of [-1, 1])
        leaf(add(moss, [0, 0.49, 0]), add(moss, [s * 0.5, 0.885, 0.08]), [0.12, 0.12, 0.075], 0xdafa58, 0x62c955);
      face(moss, -1);

      bone = 3;
      const orb = [0, 1.95, 0];
      sculpt(orb, [0.308, 0.308, 0.308], 0xfff598, 0.11, null, true);
      for (const s of [-1, 1]) {
        const rim = (a) => add(orb, [0.412 * cos(a), s * 0.15, 0.412 * sin(a)]);
        for (let i = 0; i < 8; i++) {
          tri(
            rim((i * PI) / 4),
            rim(((i + 1) * PI) / 4),
            add(orb, [0, s * 0.645, 0]),
            [0x4660cc, 0xa6caff, 0x65efff, 0x7553c5][i % 4]
          );
        }
        band(add(orb, [0, s * 0.112, 0]), 0.438, 0.438, 0.048, 0.146, gold, 12, 0.095);
      }
      band(orb, 0.889, 0.719, 0, 0.045, pearl, 32, 0.05, 0.49);
      for (let i = 0; i < 6; i++) {
        const a = (i * tau) / 6;
        gem(add(orb, [0.874 * cos(a), 0.49 * sin(a) - 0.12, 0.71 * sin(a)]), [0, 0.24, 0], 0.086, fire, 4);
      }
      const pool = K.pool(B, 48);
      // Keep the full island inside the native plane renderer’s fragment budget.
      const W = B.finish({
        cam: { target: [0, 1.05, 0], dist: 10.2, yaw, pitch: 0.34, fov: 0.95 },
        radius: 20,
        dither: 0,
        fog: { c: 0, start: 1, max: 0 },
        look: { pixelSize: 1, clean: 1, splatCoverage: 'continuous' }
      });
      const M = new Float32Array(48);
      const rig = K.bones.bind(W, {
        ids,
        bid,
        M,
        pose(t) {
          function move(i, pivot, axis, angle, lift) {
            const p = turn(pivot),
              R = K.M.rot(turn(axis), angle);
            M.set([...R, ...add(sub(p, K.M.app(R, p)), [0, lift, 0])], 12 * i);
          }
          const hop = 0.19 * Math.max(0, sin(4 * t)) ** 2;
          move(0, [-2, 0.1, 0], [0, 0, 1], 0.035 * sin(4 * t), hop);
          move(1, [-2.7, 0.78, 0], [1, 0, 0], 0.33 * sin(5 * t), hop);
          move(2, [2.45, 0.25, 0], [0, 0, 1], 0.043 * sin(2.8 * t), 0.026 * sin(2.8 * t));
          move(3, orb, [0, 1, 0], 1.42 * t, 0.144 * sin(2.4 * t));
        }
      });
      const stage = K.stage(W);
      // The renderer reads skinning data from the active stage.
      stage.bones = M;
      stage.boned = rig.boned;
      stage.add(rig);
      const sparks = K.particles(stage, pool);
      let last = -1;
      stage.add({
        update(dt, t) {
          const i = Math.floor(t * 18);
          if (i === last) return;
          last = i;
          const a = i * 2.4;
          const p = [orb, [-3.57, 1.94, 0], [2.76, 2.39, 0]][i % 3];
          sparks.emit({
            p: turn(add(p, [0.6 * cos(a), 0.28 * sin(a), 0.55 * sin(a)])),
            v: [0.06, 0.61, 0],
            size: 0.024,
            life: 1.95,
            cols: [[1, 3, 2][i % 3]]
          });
        }
      });
      stage.add(sparks);
      return W;
    }
  };
});
