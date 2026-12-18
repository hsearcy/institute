const { fade, mix, strokes } = require('./starter-finish')
const { abs, cos, hypot, max, min, PI, sin } = Math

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
    joint('body', [0,.71,0])
    joint('head', [0,1.206,.11], .145)
    joint('tail', [0,.764,-.153], .096)
    for (const s of [1,-1]) joint(s > 0 ? 'armL' : 'armR', [s*.303,1.119,.002], .146)
    for (const s of [1,-1]) joint(s > 0 ? 'legL' : 'legR', [s*.126,.631,0], .125)

    let group = 0
    const coat = (kind, local) => ({ r:[1,2,3,4], kind, local })
    const opts = (tag,k=.004) => ({ tag, g:++group, k, res:.022 })
    const front = [0,0,1], back = [0,0,-1], up = [0,1,0]
    const tips = []
    // A pitched ridge and two bevels on each side. Paint uses the same
    // longitudinal section as the sculpt, including the bow of the shell.
    function cut(tag,kind,a,b,w,h,normal,span,bow=0,point=false) {
      const axis = V.norm(V.sub(b,a)), len = V.dist(a,b)
      const side = V.norm(V.cross(axis,normal)), face = V.cross(side,axis)
      const arch = t => 4*bow*t*(1-t)
      const edge = (u,v) => max(u+.2*v, v+.45*u, .82*(u+v))
      function distance(x,y,z) {
        const t = max(0,min(1,x/len+.5))
        const d = edge(abs(y)/w,abs(z-arch(t))/h)-span(t)
        return max(abs(x)-len/2, d*min(w,h))
      }
      function sample(res,emit) {
        const steps = Math.ceil(len/res)
        for (let i=0;i<=steps;i++) {
          const t=i/steps
          for (let j=0;j<16;j++) {
            const u=cos(j*PI/8), v=sin(j*PI/8), r=span(t)/edge(abs(u),abs(v))
            emit(len*(t-.5),w*r*u,arch(t)+h*r*v)
          }
        }
      }
      function local(p) {
        const d=V.sub(p,a), t=V.dot(d,axis)/len
        return [t,V.dot(d,side)/w,span(t)]
      }
      S.solid(mix(a,b,.5),hypot(len/2,w,h+abs(bow)),distance,sample,coat(kind,local),
        {...opts(tag,.002), ax:[axis,side,face]})
      if (point) tips.push({tag,b,axis,reach:min(.039,len*.34)})
    }
    const shield = t => min(.54+1.8*t,1.08-.27*t,.115+2.01*(1-t))
    const barrel = t => min(.64+1.6*t,1.075-.24*t,.56+1.55*(1-t))
    const shell = t => min(.47+2*t,1.035-.15*t,.055+1.65*(1-t))
    const flare = t => min(.43+1.36*t,.86+.16*t,.77+2.1*(1-t))
    const sternum = (a,b,w,h,kind='stone',n=front) => cut('body',kind,a,b,w,h,n,shield)
    const core = (tag,p,r,kind='hide') => S.ball(p,r,coat(kind),opts(tag,.018))

    core('body',[0,1.038,0],[.295,.238,.186])
    core('body',[0,.817,-.009],[.184,.246,.14])
    core('body',[0,.641,0],[.174,.122,.129])
    sternum([0,1.356,-.086],[0,1.067,-.218],.249,.113,'stone',back)
    for (let i=0;i<4;i++) {
      const y=.99-i*.091, z=.132-.009*i
      sternum([0,y,z],[0,y-.177,z+.013],.164-.014*i,.081-.006*i,'belly')
    }
    core('tail',[0,.681,-.171],[.118,.155,.089])
    for (let i=0;i<3;i++) {
      const y=.82-i*.091
      cut('tail','stone',[0,y,-.171],[0,y-.206,-.219],.155-.015*i,.112-.009*i,back,shield)
    }

    core('head',[0,1.246,.156],[.167,.159,.153],'mask')
    cut('head','stone',[0,1.421,.109],[0,1.222,.332],.154,.076,[0,1,1],shield)
    cut('head','jaw',[0,1.196,.266],[0,1.086,.299],.109,.066,front,shield)
    for (const s of [1,-1]) {
      const suffix = s>0?'L':'R', arm='arm'+suffix, leg='leg'+suffix
      const m = ([x,y,z]) => [s*x,y,z]
      const plate = (tag,a,b,w,h,n=front,shape=shield,bow=0,kind='stone') =>
        cut(tag,kind,m(a),m(b),w,h,m(n),shape,bow)
      function blade(tag,kind,a,b,w,h,end=.12) {
        const n=abs(b[2]-a[2])>.86*V.dist(a,b)?up:front
        cut(tag,kind,m(a),m(b),w,h,n,t=>1-(1-end)*t,0,end<.3)
      }
      const gem = (tag,a,b,w) => blade(tag,'amber',a,b,w,w)
      const limb = (tag,path,r,end,kind='hide') =>
        S.tube(path.map(m),r,end,coat(kind),opts(tag,.011))

      // Paired breastplates slope down into a central V.
      plate('body',[.166,1.168,.101],[.041,.931,.19],.156,.106,[.34,0,1],shield,.011,'pec')
      plate('body',[.221,1.092,.03],[.137,.847,.061],.095,.086,[1,0,.5])
      gem('body',[.129,1.056,.211],[.189,1.136,.257],.048)
      gem('body',[.099,1.045,.223],[.124,1.087,.251],.026)
      gem('body',[.106,1.23,-.22],[.154,1.298,-.311],.051)

      // Elytra stay on the thorax. The abdomen swings in the gap between them.
      plate('body',[.108,1.178,-.147],[.196,.477,-.393],.149,.09,
        [.29,0,-1],shell,.089,'elytron')
      plate('body',[.148,1.115,-.123],[.359,.522,-.292],.097,.036,
        [.54,0,-1],shell,.044,'wing')

      plate('head',[.099,1.364,.107],[.159,1.205,.218],.08,.057,[1,0,.3])
      plate('head',[.022,1.249,.305],[.155,1.324,.201],.042,.043,front,barrel)
      plate('head',[.128,1.224,.217],[.049,1.102,.288],.049,.047,[.5,0,1])
      blade('head','fang',[.065,1.191,.298],[.033,1.073,.369],.027,.032)
      blade('head','fang',[.021,1.178,.314],[.016,1.135,.36],.018,.022)
      blade('head','stone',[.067,1.289,.268],[.177,1.407,.323],.054,.051,.91)
      blade('head','amber',[.145,1.37,.303],[.213,1.491,.379],.06,.054,.95)
      blade('head','amber',[.205,1.461,.362],[.176,1.624,.348],.057,.049,.66)
      blade('head','amber',[.182,1.59,.354],[.101,1.72,.305],.04,.037,.16)
      blade('head','amber',[.195,1.433,.346],[.085,1.533,.382],.044,.038,.095)
      blade('head','amber',[.192,1.551,.356],[.084,1.638,.355],.035,.031,.096)

      limb(arm,[[.278,1.14,0],[.427,.89,-.04]],.123,.081)
      core(arm,m([.368,.982,.021]),[.088,.117,.093])
      plate(arm,[.294,1.292,.001],[.36,1.023,0],.165,.185,front,flare)
      plate(arm,[.241,1.336,.002],[.259,1.066,0],.065,.17,front,barrel)
      gem(arm,[.367,1.195,.065],[.465,1.354,.124],.081)
      gem(arm,[.342,1.144,.135],[.381,1.209,.235],.054)
      gem(arm,[.377,1.179,-.085],[.453,1.257,-.171],.049)
      gem(arm,[.322,1.135,-.133],[.352,1.189,-.218],.039)

      limb(arm,[[.424,.91,-.042],[.516,.667,.084]],.076,.086)
      plate(arm,[.457,.962,-.045],[.531,.638,.106],.126,.14,front,barrel)
      plate(arm,[.466,.929,.017],[.534,.677,.191],.087,.074,[.53,0,1])
      gem(arm,[.522,.853,.033],[.584,1.023,.079],.064)
      gem(arm,[.555,.765,.044],[.649,.893,.035],.052)
      gem(arm,[.513,.807,.131],[.545,.912,.215],.043)
      core(arm,m([.53,.586,.126]),[.099,.104,.083])
      plate(arm,[.53,.668,.158],[.551,.538,.2],.086,.047,[.36,0,1],shield,0,'glove')
      for (const i of [-1,0,1]) {
        const x=.538+i*.056, y=.521+.019*abs(i), z=.197-i*.045
        limb(arm,[[x,y+.072,z-.036],[x+.011,y,z],[x,y-.057,z+.014]],.04,.032)
        gem(arm,[x,y+.017,z+.017],[x+.021,y+.059,z+.078],.031)
        blade(arm,'claw',[x,y-.039,z+.011],[x-.024,y-.103,z+.047],.032,.03,.74)
        blade(arm,'claw',[x-.015,y-.089,z+.04],[x-.104,y-.125,z+.072],.033,.031)
      }
      limb(arm,[[.479,.61,.147],[.429,.579,.201]],.051,.035)
      blade(arm,'claw',[.432,.585,.2],[.401,.493,.223],.031,.03)

      limb(leg,[[.126,.635,-.015],[.235,.393,.07]],.117,.092)
      plate(leg,[.169,.711,-.004],[.246,.377,.07],.126,.146,[.33,0,1],barrel)
      limb(leg,[[.233,.405,.063],[.269,.22,-.031],[.288,.105,.008]],.091,.073)
      plate(leg,[.245,.39,.048],[.279,.115,-.027],.121,.154,front,barrel)
      plate(leg,[.227,.482,.122],[.251,.312,.142],.087,.078)
      plate(leg,[.274,.221,-.029],[.288,.092,.015],.104,.131,front,flare)
      core(leg,m([.282,.072,.051]),[.129,.091,.157],'boot')
      plate(leg,[.279,.154,.019],[.301,.065,.189],.126,.073,up,barrel)
      for (const i of [-1,0,1]) {
        const x=.292+i*.078,z=.146-.023*abs(i)-i*.022
        limb(leg,[[x,.063,z-.043],[x,.048,z+.04]],.059,.053,'boot')
        blade(leg,'toe',[x,.056,z+.019],[x+.032+i*.019,.009,z+.15],.052,.057)
      }
    }

    let field, mesh
    if (options) {
      field = S.modelSource().field
      const bounds = { min: [-0.72, -0.05, -0.57], max: [0.72, 1.8, 0.45] }
      const resolution = 0.014
      const raw = connectedSurface(K.model.fromSdf((x, y, z) => {
        const d = max(field.sdf(x, y, z), -y)
        return d < 0 ? min(-0.0002, d) : max(0.0002, d)
      }, { bounds, resolution, method: 'tetrahedra', maxCells: 1350000 }))
      const { points, triangles, status } = K.procedural.geometry.simplifyQEM(
        { points: raw.points, triangles: raw.faces },
        { target: options.targetTriangles ?? 14500, minNormal: 0.18, maxPairs: 8000000 }
      )
      if (status !== 'ok') throw new Error('Sapfang reduction failed: ' + status)
      const topology = { points: points.map(p => p.slice()), faces: triangles, closed: true }
      mesh = K.model.fromSculpt(S, { name: 'Sapfang', fur: false, bounds, resolution, topology })
      for (const {tag,b,axis,reach} of tips) {
        mesh.points.forEach((p,i)=>{
          if (mesh.partTags[i]!==tag) return
          const r=V.dist(p,b)
          if (r>reach*1.6) return
          const f=fade(reach*1.6,0,r)
          for (let k=0;k<3;k++) p[k]+=f*(.55*(b[k]-p[k])+.22*reach*axis[k])
        })
      }
      // Decimation can shorten one pincer more than the other.
      for (const {b} of tips) {
        if (b[1]<1.7) continue
        const horn=mesh.points.filter(p=>p[0]*b[0]>0 && p[1]>1.65)
        const top=horn.reduce((a,p)=>p[1]>a[1]?p:a)
        const delta=V.sub(b,top)
        for (const p of horn) {
          const f=fade(1.65,b[1]-delta[1],p[1])
          for (let k=0;k<3;k++) p[k]+=delta[k]*f
        }
      }
      for (const p of mesh.points) if (p[1]<.001) p[1]=0
      mesh.sampleSurface=sampleSurface
    }

    function sampleSurface(p,n) {
      const [X,y,z]=p, x=abs(X)
      const {material,tag,distance}=field.surfaceAt(X,y,z)
      const {kind,local}=material
      const [t,u,width]=local?local(p):[0,0,1]
      const brush=strokes(B,x+.19*z,y-.25*x,z+.21*y)
      const grain=B.n3(99*x,32*y,91*z)-.5
      const light=fade(-.87,.94,n[1]+.22*n[2]+.54*brush)
      const ridge=fade(.13,.01,abs(u))
      const edge=width-abs(u)
      const rim=fade(.095,.008,abs(edge-.19*width))
      const dark=[37,24,24], stone=mix([59,45,41],[143,125,109],light)
      let c=stone, roughness=.71, glow=0, shade=1
      if (kind==='amber'||kind==='claw') {
        const tip=tag==='head'?fade(1.367,1.72,y):fade(.14,.95,t)
        c=mix([143,60,10],[255,180,37],.59*light+.41*tip)
        c=mix(c,[255,236,152],.38*ridge+.26*tip)
        glow=(kind==='claw'?.23:.42)*(.25+.44*light+.31*tip)
        roughness=.2
      } else if (kind==='wing') {
        const vein=abs(abs(u)-.66*width)
        c=mix([189,111,43],[245,212,146],fade(.008,.14,edge))
        shade-=.17*fade(.052,.005,vein)
        glow=.074
        roughness=.32
      } else if (kind==='hide'||kind==='boot'||kind==='mask') {
        c=mix(dark,kind==='hide'?[97,55,46]:[73,51,46],light)
        roughness=.57
      } else if (kind==='toe'||kind==='fang') {
        c=mix([103,79,61],[229,204,160],.7*light+.3*t)
        roughness=.43
      } else {
        if (kind==='belly'||kind==='pec') c=mix(stone,[193,165,130],.15)
        shade+=.16*ridge+.23*rim-.48*fade(.19,0,edge)-.44*fade(.78,1,t)-.32*fade(.16,.005,t)
        const groove = d => .22*fade(.012,.002,abs(d-.014))-.68*fade(.015,.003,abs(d))
        const facet=abs(u)/max(.05,width)
        shade+=.08*fade(.05,.21,facet)-.135*fade(.31,.37,facet)+.14*fade(.055,.004,abs(facet-.32))
        if (kind==='glove') c=mix(dark,stone,.42)
        if (tag==='head' && y>1.258 && y<1.42 && z<.32) {
          const peak=y-1.31-.64*x
          shade+=groove(peak)*fade(.119,.05,x)-.22*fade(.009,0,x)
        } else if (tag==='tail') {
          const band=y-.49*x-.609
          shade+=groove(band-.091*Math.round(band/.091))
        } else if (kind==='belly') {
          const band=y-.52*x-.837
          shade+=groove(band-.091*Math.round(band/.091))-.13*fade(.016,0,x)
        } else if (kind==='pec') {
          shade+=groove(y-.936-.32*x)-.45*fade(.02,.001,x)
        } else if (tag==='body' && z<-.12 && kind==='stone') {
          shade+=groove(y-1.14-.45*x)+groove(y-1.245-.36*x)
        } else if (tag.startsWith('arm')) {
          const lip=y>1 ? y-1.065-.36*abs(x-.355) : y-.691-.26*abs(x-.509)+.23*(z-.139)
          shade+=groove(lip)+.48*groove(lip-.031)
        } else if (tag.startsWith('leg')) {
          if (y>.4) shade+=groove(y-.488-.49*abs(x-.231))-.23*fade(.012,.002,abs(x-.22+.32*(y-.53)))
          shade+=groove(y-.327-.55*abs(x-.242)) + groove(y-.14-.49*abs(x-.284))
        }
        if (kind==='elytron') {
          const fork=min(abs(t-.34-.253*abs(u)),abs(t-.64-.22*abs(u)))
          const d=min(fork,.22*abs(u),.24*abs(edge-.056))
          const vein=fade(.014,.002,d)
          c=mix(c,dark,fade(.027,.009,d))
          c=mix(c,[255,166,35],vein)
          glow=.38*vein
          roughness-=.43*vein
        }
      }
      if (tag==='head' && z>.183 && y<1.312 && kind!=='fang') {
        const q=x+.43*(.303-z), a=(q-.077)/.043, b=(y-1.235-.51*(q-.077))/.022
        const r=hypot(a,b)
        c=mix(c,[22,13,15],fade(1.94,1.14,r))
        if (r<1) {
          const hot=fade(1,.25,r)
          c=mix([234,89,6],[255,240,122],hot)
          return {color:c.map(v=>(v/255)**2.2),normal:n,roughness:.17,metallic:0,emission:[.38+.38*hot,.35*hot,.04*hot]}
        }
        const mouth=abs(y-1.155-.22*x-.017*abs((x*26%1)-.5)*2)
        c=mix(c,[22,12,12],fade(.021,.006,mouth)*fade(.115,.076,x))
      }
      const clearance=field.sdf(X+.05*n[0],y+.05*n[1],z+.05*n[2])-distance
      shade*=.82*(1+.74*brush+.065*grain)*(1-.46*fade(.048,.002,clearance))
      return {color:c.map(v=>min(1,max(0,v*shade/255))**2.2), normal:n, roughness,
        metallic:0, emission:[glow,.51*glow,.035*glow]}
    }

    S.bake()
    const W = B.finish({ cam: { target: [0, 0.82, 0], dist: 4.1, pitch: 0.12, yaw: 0.45 } })
    for (const name in parts) parts[name].ids = tags[name]
    function pose(t, dt, pup) {
      const a = t * 2 * PI / 3.2
      pup.pose.head = { rot: [2.2 * sin(a), 3.5 * cos(a), 1.2 * sin(a)] }
      pup.pose.tail = { rot: [3 * cos(a), 5 * sin(a), 0] }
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
    if (model.joints.length !== 7 || skin.some(row => !row.length ||
      row.some(([i, w]) => !Number.isInteger(i) || i < 0 || i >= 7 || w < 0 || !Number.isFinite(w)))) {
      throw new Error('Incomplete Sapfang skin')
    }
    model.meshes[0].weights = skin
    return model
  }
  return { id: 'sapfang', name: 'Sapfang', seed: 89, build: seed => build(seed), model: (seed, options = {}) => build(seed, options) }
}
