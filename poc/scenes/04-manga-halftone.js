(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else {
    root.POC_SCENES = root.POC_SCENES || {};
    root.POC_SCENES['04-manga-halftone'] = factory;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (kit) {
  const { makeBuilder, makeSculpt, KIT: K } = kit;
  return {
    id: '04-manga-halftone',
    name: 'Anime Halftone Print',
    seed: 404,
    build(seed) {
      const B = makeBuilder(seed, [
        0xf6ecd3, 0x182d4d, 0xec5333, 0xf6b82e, 0x198c6e, 0x135877, 0xfff9dd,
        0x962943, 0xff7631, 0xffde52, 0x38bf87, 0xa8db54, 0xe7bd89, 0x67dfcf, 0xffffff
      ]);
      const S = K.sculpt(makeSculpt(B));
      const { sin, cos, PI } = Math;
      Object.assign(S, { pixel: false, amb: .31, sky: .2, sunK: .77, wob: 0,
        fat: .47, aoK: .08, shK: 6, sun: K.V.norm([-.45, .85, .6]) });

      const solid = i => ({ r: [i], screenPrint: false });
      function print(ink, strength, spacing = 6) {
        return K.screenPrint.preset('duotone', {
          paper: '#f6ecd3', space: 'screen', spacing, strength, grain: .04,
          plates: [
            { id: 'color', ink, channel: 'luma', gain: 1.5, angle: PI / 4 },
            { id: 'key', ink: '#182d4d', channel: 'luma', range: [.48, .9],
              shape: 'diamond', angle: .22, offset: [.12, -.07] }
          ]
        });
      }
      const ink = solid(1), cream = solid(6), white = solid(14), gold = solid(3);
      const fire = { r: [7, 2, 2, 8], screenPrint: print('#ec5333', .45) };
      const sun = { r: [2, 3, 9], screenPrint: print('#f6b82e', .38) };
      const jade = { r: [1, 5, 4, 10], screenPrint: print('#198c6e', .44) };
      const lime = { r: [4, 10, 11], screenPrint: print('#198c6e', .41) };
      const sea = { r: [1, 5, 13], screenPrint: print('#135877', .42) };

      const yaw = .34;
      const rotate = ([x, y, z], a) => [x*cos(a) + z*sin(a), y, z*cos(a) - x*sin(a)];
      const world = p => rotate(p, yaw);
      let tag, origin = [0, 0, 0], angle = 0;
      // Model each face in its own forward direction.
      const at = p => world(K.V.add(origin, rotate(p, angle)));
      function ball(p, r, m, res = .065, roll = 0) {
        const ax = [[cos(roll), sin(roll), 0], [-sin(roll), cos(roll), 0], [0, 0, 1]];
        S.ball(at(p), r, m, { tag, res: res*1.24, ax: ax.map(v => rotate(v, yaw + angle)) });
      }
      function stroke(path, a, b, m, res = .055) {
        S.tube(path.map(at), a, b, m, { tag, res: res*1.24 });
      }
      const sides = [-1, 1];
      S.lathe([0, -.53, 0], .25, 4.28, ink, { res: .29 });
      S.lathe([0, -.15, 0], .12, 4.25, cream, { res: .184 });
      S.bake();
      S.torus([0,-.18,0], 4.29, .122, ink, { res: .145 });
      S.torus([0,.025,0], 4.27, .094, ink, { res: .1 });
      S.torus([0,.025,0], 4.04, .046, gold, { res: .1 });
      S.torus(world([0,.04,2.64]), .57, .031, gold, { res: .037 });
      for (const d of [[.29,0,0],[0,0,.29]]) {
        const mid = [0,.056,2.64];
        stroke([K.V.add(mid,d),K.V.sub(mid,d)], .045,.045,ink);
      }
      for (const s of sides) {
        for (let j = 0; j < 3; j++)
          ball([s*(.81+.18*j),.03,2.64], [.053,.022,.055], j ? gold : ink, .035);
        const pad = world([s*2.15, .06, -s*.14]);
        for (const [r, w, m] of [[1.76, .045, ink], [1.58, .082, s < 0 ? fire : jade], [1.36, .025, ink]])
          S.torus(pad, r, w, m, { res: w === .045 ? .063 : .079 });
        ball([s*2.15, .056, -s*.14], [1.13, .055, .65], ink, .11);
        for (let j = 0; j < 5; j++) {
          const x = s*(3.35 + .24*j), y = .4 + .29*(j%3);
          ball([x, .04, -1.6], [.38, y, .39], sea, .12, -.25*s);
          stroke([[x, .2, -1.6], [x+s*.23, y+.31, -1.6], [x+s*.64, y+.65, -1.56]], .19, .01, lime, .09);
        }
      }
      S.bake();
      const tags = K.deform.tags(S);
      tag = 'fox';
      origin = [-2.17, 0, .14];
      ball([-.15, .77, 0], [.81, .54, .49], fire);
      for (const s of sides) {
        ball([-.62, .65, s*.32], [.39, .44, .32], fire);
        stroke([[-.62, .54, s*.32], [-.88, .22, s*.41]], .21, .16, ink);
        ball([-.8, .18, s*.41], [.31, .17, .21], ink);
        stroke([[.31, .8, s*.31], [.65+s*.11, .24, s*.46]], .2, .135, fire);
        ball([.73+s*.11, .18, s*.46], [.31, .18, .21], fire);
        ball([.86+s*.11, .15, s*.48], [.21, .13, .19], cream, .046);
      }
      tag = 'tail';
      stroke([[-.66,.72,0],[-1.13,.97,0],[-1.37,1.43,0],[-1.26,1.95,0],[-1.48,2.43,0]],
        t => .12 + .23*sin(PI*t) - .11*t, 0, fire);
      for (const s of sides) {
        stroke([[-1.37,1.29,0],[-1.39+s*.33,1.64,0],[-1.38+s*.39,2.06,0]], .2, .008, fire);
        stroke([[-1.33,1.24,.21],[-1.33+s*.19,1.55,.245],[-1.38+s*.26,1.89,.14]], .135, .008, sun);
      }
      stroke([[-1.21,1.1,.22],[-1.4,1.49,.3],[-1.29,1.84,.21],[-1.42,2.21,.1]], .13, .01, sun);
      tag = 'fox';
      for (let j = 0; j < 10; j++) {
        const a = j*PI/5;
        stroke([[.18,.93,0],[-.57,.94+.68*cos(a),.77*sin(a)]], .29, .012, j%2 ? sun : cream);
      }
      ball([.38,.85,.29], [.39,.41,.35], cream);
      tag = 'face';
      origin = [-1.78, 1.48, .23];
      angle = .78;
      ball([0,0,0], [.78,.65,.68], fire, .047);
      for (const s of sides) {
        stroke([[s*.47,.29,-.09],[s*.88,1.19,-.22]], .31, .018, ink);
        stroke([[s*.49,.34,.034],[s*.81,1.03,-.13]], .235, .012, fire);
        stroke([[s*.51,.42,.146],[s*.77,.91,-.033]], .145, .008, ink, .034);
        stroke([[s*.42,-.22,.19],[s*.99,.01,.05]], .23, .008, cream);
        stroke([[s*.52,-.06,.12],[s*1.02,.24,.01]], .2, .01, fire);
      }
      stroke([[0,.46,.21],[-.25,.69,.09],[-.56,.79,-.07]], .214, .01, fire);
      ball([0,-.27,.48], [.55,.27,.33], cream, .037);
      ball([0,-.15,.802], [.108,.068,.069], ink, .022);
      stroke([[-.17,-.31,.79],[-.08,-.334,.808],[0,-.301,.81],[.1,-.326,.79]], .015, .012, ink, .019);
      function eye(s, x, y, z, slant, iris) {
        const tilt = -s*slant;
        ball([s*x,y,z], [.202,.25,.106], ink, .032, tilt);
        ball([s*x,y-.008,z+.04], [.17,.209,.102], white, .03, tilt);
        ball([s*x-.012,y,z+.086], [.124,.198,.086], iris, .026, tilt);
        ball([s*x-.012,y+.036,z+.123], [.098,.156,.066], ink, .025, tilt);
        ball([s*x-.052,y+.106,z+.178], .047, white, .018);
        ball([s*x+.035,y-.058,z+.18], .022, white, .015);
      }
      for (const s of sides) {
        eye(s,.365,.004,.553,.31,gold);
        stroke([[s*.115,.085,.714],[s*.389,.202,.706],[s*.655,.32,.47]], .029,.066,ink,.027);
        stroke([[s*.3,.327,.55],[s*.54,.427,.33]], .064,.012,sun,.032);
      }

      tag = 'moss';
      origin = [2.16, 0, -.14];
      angle = -.68;
      ball([0,.99,-.29], [1.02,.99,.9], jade, .074);
      ball([0,.77,.17], [.79,.71,.65], lime);
      for (const s of sides) {
        ball([s*.56,.34,.27], [.4,.34,.47], sea);
        ball([s*.91,.76,.34], [.34,.49,.36], jade, .06, s*.36);
        for (let i = -1; i <= 1; i++)
          stroke([[s*.57+i*.165,.23,.62],[s*.57+i*.18,.14,.92]], .098,.018,cream,.038);
        for (let i = 0; i < 3; i++)
          stroke([[s*.44,1.65-i*.32,-.36],[s*.93,1.48-i*.29,-.35],[s*1.48,1.21-i*.31,-.47]],
            .29,.012,i%2 ? jade : lime,.064);
      }
      tag = 'mask';
      origin = [1.91,1.33,.19];
      ball([0,0,0], [.92,.72,.74], jade,.052);
      ball([0,-.251,.437], [.766,.392,.388], lime,.05);
      for (const s of sides) {
        eye(s,.415,.048,.614,.12,solid(13));
        stroke([[s*.132,.227,.73],[s*.41,.317,.663],[s*.76,.317,.39]], .065,.114,ink,.043);
        stroke([[s*.16,.295,.715],[s*.47,.398,.59],[s*.88,.47,.284]], .083,.022,lime,.04);
        ball([s*.136,-.163,.814], [.038,.055,.023], ink,.018,s*.3);
        for (let j = 0; j < 3; j++)
          ball([s*(.51+j*.074),-.22+.035*(j%2),.732-j*.046],.034,gold,.022);
      }
      stroke([[-.36,-.35,.756],[-.12,-.31,.83],[.12,-.31,.83],[.36,-.35,.756]], .023,.017,ink,.022);
      tag = 'crest';
      for (let i = -1; i <= 1; i++) {
        stroke([[0,.5,-.03],[i*.45,.85,-.17],[i*.74,1.3-.26*Math.abs(i),-.56]], .244,.011,lime);
        stroke([[0,.48,.19],[i*.45,.87,-.035],[i*.71,1.26-.26*Math.abs(i),-.53]], .043,.01,jade,.035);
      }
      ball([0,.55,.456], [.235,.224,.22], ink,.04);
      stroke([[0,.59,.5],[0,.913,.613],[0,1.144,.554]], .19,.012,sun,.037);
      ball([-.054,.69,.671], [.047,.114,.031], white,.023);

      tag = 'orb';
      angle = 0;
      origin = [0,1.95,0];
      ball([0,0,0], .408, { r: [1], screenPrint: false,
        rf: (x,y) => y > 2.01 ? [7,2,2,8] : y < 1.89 ? [6] : [1] },.031);
      ball([0,0,.373], [.193,.193,.09], ink,.028);
      ball([0,0,.438], [.145,.145,.08], gold,.024);
      for (const r of [[.096,.022,.023],[.022,.096,.023]])
        ball([0,0,.521],r,ink,.014);
      ball([-.147,.232,.315], [.072,.038,.033],white,.02,.53);
      S.bake();

      const hover = t => .095*sin(t*4);
      const pool = K.pool(B, 48);
      const effects = K.frameSplats(B, 180, (draw, dt, t) => {
        const y = 1.95+hover(t);
        // Radial pen strokes converge on the throw from beyond the clearing.
        for (let j = 0; j < 58; j++) {
          const a = j*PI/29 + .022*sin(j*13);
          const ray = r => world([r*cos(a),1.27+r*sin(a),-3]);
          if (sin(a) < .12) continue;
          const r = 4.05 + .62*sin(23*j) - 1.27*sin(a) + .14*sin(t*6+j);
          draw.streak(ray(r),ray(r+1.75), { width: j%4 ? .013 : .045,
            color: j%4 ? 1 : 3 });
        }
        draw.vortex([0,y,0], { axis: [-.44,1,.14], radius: [.48,.84], height: .78,
          turns: .68, arms: 2, segments: 32, phase: t*4+1.2, color: 3, width: .017 });
        draw.vortex(world([-3.43,1.62,.14]), { radius: [.48,.22], height: 1.42,
          turns: 1.12, arms: 1, segments: 34, phase: -t*6, color: 3, width: .02 });
        for (const [x,h,size] of [[-2.97,2.52,.13],[3.18,2.38,.17],[-.8,2.59,.12],[.54,1.34,.10],[.96,2.48,.084],[-.47,1.11,.07]]) {
          const r = size*(1+.16*sin(7*t+x));
          for (const [dx,dy] of [[r,0],[0,r*1.45]]) {
            draw.streak(world([x-dx,h-dy,0]),world([x+dx,h+dy,0]), {color: 3,width: r*.18});
          }
        }
        for (let j = 0; j < 24; j++) {
          if (j === 18) continue;
          const a = j*PI/12 + .06*sin(j*7);
          const ray = r => world([r*cos(a),y+r*sin(a),-.48]);
          const r = .68+.1*sin(t*7+j);
          draw.streak(ray(r),ray(r+.11+.17*(j%3===0)), { color: j%3 ? 3 : 1, width: j%3 ? .012 : .016 });
        }
      });
      const W = B.finish({
        cam: { target: [0,1.05,0], dist: 9.8, yaw, pitch: .25 },
        dither: 0, outline: { c: 1, edge: .46 },
        look: { pixelSize: 1, clean: 1, splatCoverage: 'continuous', screenPrint: sea.screenPrint }
      });
      const stage = K.stage(W);
      const particles = K.particles(stage,pool);
      K.puppet(W, {
        parts: {
          fox: { ids: tags.fox, pivot: world([-2.17,0,.14]) },
          face: { ids: tags.face, parent: 'fox', pivot: world([-1.78,1.48,.23]) },
          tail: { ids: tags.tail, parent: 'fox', pivot: world([-2.83,.72,.14]) },
          moss: { ids: tags.moss, pivot: world([2.16,0,-.14]) },
          mask: { ids: tags.mask, parent: 'moss', pivot: world([1.91,1.33,.19]) },
          crest: { ids: tags.crest, parent: 'mask', pivot: world([1.91,1.83,.19]) },
          orb: { ids: tags.orb, pivot: [0,1.95,0] }
        },
        pose(t, dt, actor) {
          const beat = sin(5*t), lunge = Math.max(0,cos(2.5*t))**8;
          actor.pose.fox = { scale: [1,1+.046*beat,1], rot: [0,0,3*beat-8*lunge] };
          actor.pose.face = { rot: [4*cos(5*t),-6*lunge,3*beat] };
          actor.pose.tail = { rot: [10*sin(t*4),0,8*cos(t*5)] };
          actor.pose.moss = { scale: [1,1-.04*beat,1], rot: [0,0,-3*beat] };
          actor.pose.mask = { rot: [5*beat,4*cos(t*3),0] };
          actor.pose.crest = { rot: [9*cos(5*t),0,5*beat] };
          actor.pose.orb = { pos: [0,hover(t),0], rot: [-12, yaw*180/PI, 12*sin(4*t) + 360*Math.min(1,(t%3)*2)] };
        }
      });
      let elapsed = 0;
      stage.add({ update(dt,t) {
        elapsed += dt;
        if (elapsed >= .05) {
          elapsed %= .05;
          particles.emit({ p: world([-3.5+.3*sin(32*t),1.92,.25]), v: [-.32,1.2,.1],
            life: .72, size: .037, cols: [9,3,2], fade: .6 });
        }
      } });
      stage.add(particles);
      stage.add(effects);
      return W;
    }
  };
});
