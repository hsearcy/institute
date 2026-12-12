(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else {
    root.POC_SCENES = root.POC_SCENES || {};
    root.POC_SCENES['01-pixel-hd2d'] = factory;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (kit) {
  const { makeBuilder, makeSculpt, KIT: K } = kit;
  return {
    id: '01-pixel-hd2d',
    name: 'HD-2D Pixel Diorama',
    seed: 101,
    build(seed) {
      const B = makeBuilder(seed, [
        0x243b5a, 0x241c36, 0x603044, 0xa45843, 0xdb9052, 0xffc76a, 0xffe4a0, 0xfff7d8,
        0x123c46, 0x116050, 0x218758, 0x52b944, 0x98d940, 0xd8f54f, 0xffda30, 0xffffff,
        0x982746, 0xdd3534, 0xff6323, 0xff9c20, 0xffed67, 0xff8690, 0xb98465, 0xeeae72,
        0x066563, 0x099381, 0x12c59c, 0x64edab, 0xafffc9, 0x057fba, 0x25edff, 0xdfffff
      ]);
      const S = K.sculpt(makeSculpt(B));
      const { sin, cos, hypot, PI } = Math;
      const up = [0, 1, 0], sides = [-1, 1], yaw = .36;
      const axes = a => [[cos(a), 0, -sin(a)], up, [sin(a), 0, cos(a)]];
      const view = (x,y,z) => [x*cos(yaw)+z*sin(yaw), y, z*cos(yaw)-x*sin(yaw)];
      const glow = c => ({ r: [c], em: true });
      const grass = [8,9,10,11,12], leaf = [8,9,10,11,12,13], bark = [2,3,4,5];
      const fur = [16,17,18,18,19], cream = [22,23,6,7], jade = [8,24,25,26,27];
      const pads = [[-2,.85],[2,-.85]];
      S.sun = B.norm([-.33,.81,.52]);
      S.shSteps = 7;
      S.amb = .19;
      S.wob = .025;
      // Bake the rim separately because the ground field buries all solids below it.
      for (let i=0;i<56;i++) {
        const a=i*PI/28;
        S.box([5.26*cos(a),-.60,4.14*sin(a)],[.398,.335,.29], [8,9,10,11],
          {ax:axes(-a),rd:.09,res:.28});
      }
      S.bake();
      S.ground({ r: grass, mod: (x,y,z) => .46*(B.n3(x*1.76,0,z*1.76)-.721) },
        { rad: 5.7, zs: 1.26, y: -.15, edge: .045, res: .17 });
      for (const [x,z] of pads) {
        S.lathe([x,-.18,z],.28,[1.62,1.55], {
          r: bark, rf(u,y,v) {
            const d = hypot(u-x,v-z);
            if (y < .08) return bark;
            if (d < .92) return [3,22];
            return d < 1.25 ? [5,6] : d < 1.4 ? [4] : [6,7];
          }
        }, {res:.115});
        S.torus([x,.09,z],1.48,.055,cream,{res:.09});
      }
      for (const side of sides) {
        S.box(view(side*2.65,-.14,-2.55),[2.05,.36,1.05],grass,
          {ax:axes(yaw),rd:.21,res:.24});
        for (const [u,v,h] of [[4.26,-2.1,1.65],[3.84,-3,.79],[4.55,-1.05,.66]]) {
          const x = side*u, y = h + (side === 1 ? .23 : 0);
          S.lathe(view(x,-.15,v),y,[.29,.16],bark,{res:.17});
          for (let i=0;i<3;i++) {
            const w = (.94-i*.22)*(.55+.3*h);
            S.box(view(x,y+i*.41,v),[w,.48,w],i===2 ? [9,10,11,12] : [8,8,9,10,10,11],
              {ax:axes(yaw+.21*i),rd:.33,res:.21});
          }
        }
        for (const [u,v,h] of [[3.65,-1.12,1.76],[4.12,-1.08,1.51],[3.98,-1.22,2.16]]) {
          S.ball(view(side*(u+(side === 1 ? .22 : .59)),h+.23,v),.104,[16,17,18,19],{res:.065});
        }
        for (let i=0;i<7;i++) {
          S.ball(view(side*(1.05+i*.5),.1,-3.28+.26*sin(i*3)),[.63,.42+.19*sin(i*5),.6],[8,9,10,11],{res:.17});
        }
      }
      // Small meadow details use individual splats to keep the silhouettes clean.
      for (let i=0;i<318;i++) {
        const x=B.R()*10-5, z=B.R()*8-4;
        if (hypot(x,z*1.26)>5.16 || pads.some(([u,v])=>hypot(x-u,z-v)<1.73)) continue;
        if (i%9===0) S.ball([x,-.13,z],[.16,.1,.13],cream,{res:.11});
        for (const s of sides) B.stick(x+s*.04,-.07,z,[s*.41,1,0],.093,.021,B.P[i%3?11:13],3);
        if (i%7===0) {
          for (let j=0;j<5;j++) {
            const a=j*PI*.4;
            B.iso(x+.064*cos(a),.06+.06*sin(a),z,.038,B.P[i%3?7:21],3);
          }
          B.iso(x,.06,z+.04,.031,B.P[14],3);
        }
      }
      S.bake();
      const tags = K.deform.tags(S);
      // Local +Z points out of each face.
      function model([x,z], angle, tag) {
        const ax = axes(angle);
        const p = (u,y,v) => [x+u*ax[0][0]+v*ax[2][0],y,z+u*ax[0][2]+v*ax[2][2]];
        const ball = (u,y,v,r,m,res=.078) => S.ball(p(u,y,v),r,m,{ax,res,tag});
        const tube = (path,r,end,m,res=.07) => S.tube(path.map(q=>p(...q)),r,end,m,{res,tag});
        function eye(u,y,v) {
          ball(u,y,v,[.158,.205,.115],[1],.045);
          ball(u,y-.092,v+.077,[.104,.079,.05],[29],.041);
          ball(u-.04,y+.078,v+.1,.058,glow(15),.034);
          ball(u+.049,y-.055,v+.124,.025,[31],.025);
        }
        return {p,ball,tube,eye};
      }
      const fox = model(pads[0],yaw+.89,'fox');
      fox.ball(-.12,.75,-.15,[.56,.57,.8],fur);
      fox.ball(.04,.85,.43,[.46,.51,.34],cream);
      for (const s of sides) {
        for (const f of sides) {
          const x=s*.35-.07, z=f*.48-.08;
          fox.ball(x,.46,z,[.217,.335,.23],fur);
          fox.ball(x,.246,z+.065,[.22,.16,.26],cream);
        }
        fox.tube([[0,.99,.45],[s*.6,1.06,.39]],.29,.025,cream);
      }
      const head = model([ -1.68,.77 ],yaw+.61,'head');
      head.ball(0,1.51,0,[.794,.692,.67],fur);
      for (const s of sides) {
        head.tube([[s*.45,1.87,-.04],[s*.68,2.58,-.15]],.32,.025,[2,16,17,18]);
        head.tube([[s*.48,1.975,.14],[s*.65,2.47,-.063]],.173,.017,[16,21,21]);
        head.tube([[s*.37,1.29,.22],[s*.9,1.31,.16]],.267,.02,cream);
        head.ball(s*.19,1.325,.505,[.296,.226,.239],cream,.059);
        head.eye(s*.37,1.596,.558);
        head.ball(s*.549,1.38,.465,[.1,.057,.049],[21],.043);
      }
      head.ball(0,1.438,.755,[.109,.075,.075],[1],.04);
      head.tube([[0,2.04,.356],[0,1.807,.612]],.11,.018,cream,.042);
      const tail = model(pads[0],yaw,'tail');
      tail.tube([[-.45,.61,-.1],[-1.02,.68,-.22],[-1.39,1.06,-.22]],.19,.37,fur);
      tail.tube([[-1.39,1.02,-.22],[-1.57,1.5,-.2],[-1.28,1.99,-.22],[-1.3,2.24,-.2]],.375,.016,[17,18,19,14]);
      tail.tube([[-1.39,1.21,.035],[-1.51,1.54,.023],[-1.34,1.89,-.06]],.18,.015,glow(20));
      tail.tube([[-1.5,1.17,-.22],[-1.92,1.75,-.19]],.27,.021,[18,19,14]);

      const moss = model(pads[1],yaw-.93,'moss');
      moss.ball(0,.89,-.21,[.97,.83,1.04],[8,9,24,25]);
      moss.ball(0,.64,-.11,[1,.31,1.01],[9,11,12,13]);
      for (let i=0;i<8;i++) {
        const a=i*PI/4;
        moss.ball(.66*cos(a),1.18,.71*sin(a)-.21,[.393,.35,.41],i%2?leaf:[9,10,11,12]);
      }
      moss.ball(0,1.489,-.21,[.68,.345,.73],leaf);
      for (const s of sides) for (const f of sides) {
        moss.ball(s*.59,.343,f*.57-.12,[.326,.265,.36],jade);
        for (const j of sides) moss.ball(s*.59+j*.119,.211,f*.57+.111,[.115,.093,.135],[11,12,13]);
      }
      const face = model([1.38,-.53],yaw-.6,'moss');
      face.ball(0,.976,0,[.816,.598,.645],jade);
      face.ball(0,.745,.208,[.717,.352,.518],[10,12,27,28]);
      for (const s of sides) {
        face.ball(s*.47,1.268,.225,[.325,.361,.33],jade);
        face.eye(s*.451,1.318,.511);
        face.ball(s*.584,.99,.477,[.137,.081,.057],[14],.046);
      }
      face.tube([[-.24,.975,.668],[0,.91,.711],[.24,.975,.668]],.027,.027,[1],.032);
      const sprout = model(pads[1],yaw-.93,'crest');
      const pivot = sprout.p(0,1.674,-.21);
      for (const s of sides) sprout.tube([[0,1.71,-.21],[s*.44,2.051,-.53]],.161,.024,leaf);
      S.regular('d8',sprout.p(0,2.12,-.21),.236,[24,25,26,26,27,30],{ax:axes(yaw+.14),tag:'crest',res:.045});
      for (const s of sides) {
        S.regular('d8',view(2.33+s*.321,1.925,-.23),.124,[24,26,27,28],{tag:'crest',res:.055});
      }
      S.tube([view(2.34,2.12,.247),view(2.34,2.51,-.134)],.041,.012,glow(31),{tag:'crest',res:.035});

      const orb = model([0,0],yaw,'orb'), center = [0,1.95,0];
      orb.ball(0,1.95,0,.412,{r:cream,rf:(x,y)=>y>1.95?[16,17,18,19]:[22,6,7,15]},.051);
      S.torus(center,.383,.062,[1],{tag:'orb',res:.05});
      S.torus(center,.438,.021,glow(30),{tag:'orb',res:.038});
      orb.ball(0,1.95,.421,[.192,.192,.07],[1],.042);
      orb.ball(0,1.95,.479,[.16,.16,.048],[0],.038);
      for (const size of [[.021,.124,.014],[.124,.021,.014]]) {
        S.box(orb.p(0,1.95,.538),size,glow(31),{ax:axes(yaw),tag:'orb',res:.022});
      }
      S.bake();
      const pool = K.pool(B,72);
      const W = B.finish({
        cam:{target:[0,.94,0],dist:10.65,yaw,pitch:.33},
        fog:{c:0,start:.72,max:.26}, detail:16, dither:.28, look:{pixelSize:2,clean:1}
      });
      const stage = K.stage(W), rig = K.rig.fromGroups(stage,tags);
      const sparks = stage.add(K.particles(stage,pool,{flow:K.flow.wind([0,.55,0])}));
      let next = 0;
      stage.add({update(dt,t) {
        const hop = Math.max(0,1-((t%3.8-2.1)/.29)**2);
        const breath = .037*sin(t*4.1)+.06*hop;
        const squash = k => [1-k*.45,0,0,0,1+k,0,0,0,1-k*.45];
        rig.set('fox',squash(breath),fox.p(0,.1,0),fox.p(0,.1+.44*hop,.23*hop));
        rig.child('head','fox',K.M.rot(up,.067*sin(3*t)),head.p(0,1,0));
        rig.child('tail','fox',K.M.rot(up,.25*sin(t*4)),tail.p(-.45,.61,-.1));
        rig.set('moss',squash(.046*sin(t*3.4+1)),moss.p(0,.1,0),moss.p(0,.1,0));
        rig.child('crest','moss',K.M.rot([0,0,1],.138*sin(t*3)),pivot);
        const y=2.04+.138*sin(t*2.55);
        rig.set('orb',K.M.rot(up,.26*sin(t*1.4-.84)),center,[0,y,0]);
        rig.apply();
        if(t>=next) {
          sparks.embers(view(.69*cos(14*t),y-.25,.53*sin(14*t)),1,[30,14,31]);
          next=t+.081;
        }
      }});
      return W;
    }
  };
});
