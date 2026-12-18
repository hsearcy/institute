const { fade, mix, strokes } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI } = Math

// Keep the continuous skin before spending the triangle budget on its folds.
function connectedSurface({points,faces}) {
  const parent=points.map((_,i)=>i)
  function root(i) {
    while(i!==parent[i]) i=parent[i]=parent[parent[i]]
    return i
  }
  for(const [a,b,c] of faces) {
    const r=root(a)
    parent[root(b)]=parent[root(c)]=r
  }
  const counts=new Map()
  for(let i=0;i<points.length;i++) counts.set(root(i),(counts.get(root(i))||0)+1)
  const [main,size]=[...counts].sort((a,b)=>b[1]-a[1])[0]
  if(size<.99*points.length) throw new Error('Detached Fernwhisk detail')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  function build(seed, options) {
    const B = makeBuilder(seed), S = K.sculpt(makeSculpt(B)), tags = K.deform.tags(S), V = K.V
    const parts = {}, weightZones = []
    function joint(name, pivot, parent, radius) {
      parts[name] = { pivot, parent, slices: 1 }
      if (parent) weightZones.push({ a: parent, b: name, center: pivot, radius })
    }
    joint('body', [0,.76,0])
    joint('head', [0,1.215,.366], 'body', .135)
    joint('tail', [0,.826,-.365], 'body', .108)
    for (const s of [1,-1]) joint(s>0?'earL':'earR', [s*.106,1.385,.375], 'head', .084)
    for (const s of [1,-1]) joint(s>0?'legFL':'legFR', [s*.112,.689,.247], 'body', .18)
    for (const s of [1,-1]) joint(s>0?'legBL':'legBR', [s*.118,.71,-.226], 'body', .192)

    let group = 0
    const coat = (kind, extra) => ({ r:[1,2,3,4], kind, ...extra })
    function region(tag, s=1, k=.026) {
      const opts = { tag, k, g:++group, res:.021 }
      const mirror = ([x,y,z]) => [s*x,y,z]
      const ball = (p,r,kind) => S.ball(mirror(p),r,coat(kind),opts)
      const tube = (pts,r,end,kind) => S.tube(pts.map(mirror),r,end,coat(kind),opts)
      return { ball, tube, mirror }
    }

    // A bowed blade with a keel. Paint the vein in the same frame as the fold.
    function blade(a,b,width,depth,normal,bend=0,kind='leaf',tag='body') {
      const center = mix(a,b,.5), len = V.dist(a,b)/2, axis = V.norm(V.sub(b,a))
      const side = V.norm(V.cross(axis,normal)), out = V.cross(side,axis)
      const profile = t => (1-t*t)*(1-.23*min(1,t))
      const arch = t => bend*(1-t*t)
      const fold = (x,t) => arch(t)-.36*depth*abs(x/width)
      S.solid(center,len+width+abs(bend),(x,y,z)=>{
        const t=y/len
        return (hypot(x/width,(z-fold(x,t))/depth)-profile(t))*depth
      },(res,visit)=>{
        for(let t=-1;t<1;t+=res/len*.55) for(let u=0;u<2*PI;u+=res/width) {
          const x=width*profile(t)*cos(u)
          visit(x,t*len,fold(x,t)+depth*profile(t)*sin(u))
        }
      },coat(kind,{center,len,width,axis,side,out}),{tag,ax:[side,axis,out],g:++group,k:.006,res:.016})
    }
    function curve(path) {
      const pts=[path[0]]
      for(let i=1;i<path.length;i++) for(const t of [.23,.77]) pts.push(mix(path[i-1],path[i],t))
      return [...pts,path.at(-1)]
    }

    const body=region('body',1,.046)
    body.ball([0,.746,.002],[.137,.134,.335])
    body.ball([0,.754,.237],[.156,.181,.183])
    body.ball([0,.777,-.221],[.144,.152,.181])
    body.tube(curve([[0,.795,.262],[0,.95,.327],[0,1.112,.342],[0,1.286,.392]]),t=>.082+.065*(1-t)**2,0)
    body.tube([[0,.982,.387],[0,.866,.41],[0,.742,.417]],.061,.023)
    const skull=region('head',1,.029)
    skull.ball([0,1.33,.421],[.129,.139,.142])
    skull.ball([0,1.282,.448],[.119,.09,.129])
    skull.tube([[0,1.312,.487],[0,1.26,.541],[0,1.215,.585]],.094,.044)
    skull.ball([0,1.199,.56],[.05,.039,.063])
    region('head',1,.005).ball([0,1.221,.619],[.024,.013,.016],'nose')

    // The central pendants overlap two outward facing ranks on the nape and saddle.
    for(let i=0;i<5;i++) {
      const y=1.367-.084*i, z=.338-.022*i
      blade([0,y,z],[0,y-.176,z-.144],.067,.038,[0,0,-1],.036)
    }
    for(let i=0;i<5;i++) {
      const z=.251-.121*i, y=.876+.023*cos(i*1.53)
      blade([0,y-.026,z],[0,y+.039,z-.221],.085,.038,[0,1,0],.021)
    }
    blade([0,.882,.37],[0,.611,.393],.087,.048,[0,0,1],.046)
    blade([0,.88,.407],[0,.711,.466],.078,.032,[0,0,1],.023,'lime')

    const ribbons={}, crescents={}
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', head=region('head',s,.012), {mirror}=head
      const leaf=(a,b,w,d,n,bend,kind,tag)=>blade(mirror(a),mirror(b),w,d,mirror(n),bend,kind,tag)
      head.tube([[.074,1.289,.435],[.121,1.27,.409],[.154,1.296,.376]],.052,.006)
      head.tube([[.081,1.26,.433],[.112,1.241,.4],[.143,1.251,.368]],.035,.006)
      leaf([.061,1.343,.41],[.266,1.532,.268],.054,.035,[.42,0,1],.012,'ear','ear'+side)

      // The stems sweep back above the ears and turn in towards the brow.
      const fern=region('head',s,.004)
      const stem=curve([[.054,1.413,.455],[.078,1.516,.39],[.137,1.558,.31],[.202,1.593,.218],[.232,1.648,.183]])
      for(let i=0;i<=24;i++) {
        const t=i/24, angle=-.22+6.37*t, r=.075-.055*t
        stem.push([.155+r*cos(angle),1.682+r*sin(angle),.187-.034*sin(angle)+.052*t])
      }
      fern.tube(stem,t=>.012+.017*(1-t)**3,0,'fern')
      for(let i=1;i<=8;i++) {
        const a=stem[i]
        const l=1.16-.052*i
        for(const dir of [-1,1]) {
          const b=[a[0]+l*(.026+dir*.046),a[1]+l*(.049-dir*.031),a[2]-l*(.047+dir*.012)]
          leaf(a,b,.019*l,.014*l,[.6,.12,1],.006,dir>0?'fern':'lime','head')
        }
      }
      for(let i=10;i<=16;i+=3) {
        const a=stem[i]
        fern.tube([a,[a[0]+.027-.007*(i-10),a[1]+.042,a[2]-.012]],.012,.003,'fern')
      }

      for(let i=0;i<5;i++) {
        const y=1.32-.085*i, z=.384-.019*i
        leaf([.035,y,z],[.121+.009*i,y-.182,z-.132],.057,.03,[1,0,-.6],.033)
        leaf([.058,y-.012,z+.017],[.112+.01*i,y-.163,z-.042],.041,.026,[1,0,0],.017)
      }
      for(let i=0;i<5;i++) {
        const z=.234-.117*i, y=.889+.017*cos(i*1.54)
        leaf([.014,y,z],[.171,y-.103,z-.182],.068,.035,[.65,1,0],.039)
        leaf([.016,y,z+.026],[.131,y-.014,z-.161],.055,.026,[.5,1,0],.03,'lime')
      }
      leaf([.094,.89,-.167],[.208,.637,-.268],.063,.03,[1,0,0],.044)
      leaf([.097,.902,-.183],[.167,.612,-.402],.069,.037,[1,0,0],.058)
      leaf([.067,.895,-.25],[.134,.721,-.444],.053,.036,[1,0,-.6],.033)

      // Each collar fans up from the point of the V and cups the shoulder.
      leaf([.022,.675,.393],[.169,.964,.324],.064,.041,[.55,0,1],.041)
      leaf([.078,.653,.343],[.19,.867,.255],.056,.034,[1,0,.65],.034)
      leaf([.07,.767,.374],[.184,1.182,.091],.088,.041,[1,0,.6],.061)
      for(let i=0;i<3;i++) {
        const y=.776+.058*i
        leaf([.057,y,.407-.04*i],[.24,y+.078+.045*i,.117],.058,.03,[1,.36,.63],.058)
        leaf([.025,y-.066,.426-.021*i],[.169,y+.157+.047*i,.247-.018*i],.052,.028,[.68,0,1],.029,'lime')
      }

      const arc=[]
      for(let i=0;i<=32;i++) {
        const t=i/32
        const u=1-t
        arc.push([.17*u**3+1.24*u*u*t+1.21*u*t*t+.184*t**3,
          .835*u**3+2.904*u*u*t+3.69*u*t*t+1.249*t**3,
          .238*u**3-.23*u*u*t-.62*u*t*t+.054*t**3])
      }
      crescents[s]=region('body',s,.006).tube(arc,t=>.004+.025*sin(PI*t)**.85,0,'crescent')

      const front='legF'+side, back='legB'+side
      const arm=region(front,s,.028)
      arm.ball([.112,.708,.247],[.079,.149,.103])
      arm.tube([[.115,.674,.256],[.092,.491,.224],[.085,.378,.236]],.065,.037)
      arm.ball([.085,.382,.239],[.042,.051,.045])
      arm.tube([[.085,.369,.236],[.08,.223,.243],[.081,.116,.251]],.036,.029)
      const leg=region(back,s,.03)
      leg.ball([.111,.716,-.224],[.099,.173,.128])
      leg.tube(curve([[.116,.713,-.222],[.12,.572,-.161],[.131,.49,-.235],[.139,.398,-.359]]),.095,.042)
      leg.ball([.139,.39,-.353],[.044,.052,.049])
      leg.tube([[.139,.39,-.353],[.136,.262,-.339],[.131,.117,-.304]],.037,.03)
      for(const [tag,x,z] of [[front,.081,.251],[back,.131,-.304]]) {
        const foot=region(tag,s,.012)
        foot.ball([x,.111,z],[.04,.041,.041])
        foot.tube([[x,.118,z],[x,.058,z+.028]],.032,.038)
        foot.tube([[x,.103,z-.018],[x,.138,z-.053],[x,.172,z-.066]],.021,.005)
        for(const toe of [-1,1]) foot.ball([x+toe*.021,.024,z+.049],[.027,.043,.052])
      }

      // Compress the spiral across its plane to give each streamer a broad face and a fine edge.
      const path=curve([[.018,.861],[.083,.798],[.129,.663],[.201,.514],[.262,.466],[.309,.47]])
      for(let i=0;i<=24;i++) {
        const t=i/24, a=-1.21+t*5.55, r=.119-.085*t
        path.push([.276+.64*r*cos(a),.579+r*sin(a)])
      }
      const ribbon=region('tail',s,.009).tube(path.map(([x,y])=>[x,y,-.342-1.39*x]),
        t=>.012+.022*(1-t)+.017*sin(PI*t)**2,0,'ribbon')
      const distance=ribbon.sd
      ribbon.sd=(x,y,z)=>{
        const h=(1.39*s*x+z+.342)*.278
        return distance(x+s*1.39*h,y,z+h)
      }
      ribbons[s]=ribbon
    }

    function eye(x,y,z) {
      const u=(.79*(x-.081)-.614*(z-.537))/.059
      const v=(y-1.307-.03*u)/.029
      return [u,v,abs(v)+u*u]
    }

    function sampleSurface(p,n) {
      const [X,y,z]=p, x=abs(X), s=X<0?-1:1
      const {material:m,tag,distance}=field.surfaceAt(...p)
      const warp=B.n3(8*x,8*y,8*z)-.5
      let u=x+.014*warp, v=y, w=z+.02*warp
      let along, across
      if(m.axis) {
        const delta=V.sub(p,m.center)
        along=V.dot(delta,m.axis)/m.len
        across=V.dot(delta,m.side)/m.width
        u=.092*across+.012*warp
        v=.15*along
        w=.02*warp
      }
      const brush=strokes(B,u*1.46,v,w*1.5)
      const high=fade(-.8,.9,n[1]+.18*n[2]+brush)
      const mint=mix([81,133,116],[162,193,145],high)
      const cream=mix([138,162,135],[188,198,164],high)
      let c=mint, roughness=.55, emission=[0,0,0]
      if(m.kind==='crescent') {
        const t=crescents[s].along(...p)
        const edge=abs(n[0]*s*.74+n[2]*.67)
        const spark=fade(.18,.01,abs(7*t-Math.round(7*t))+.42*(1-edge))
        const gold=max(fade(.33,.04,edge),spark,fade(.394,.488,abs(t-.5)))
        c=mix([120,75,182],[229,161,65],gold)
        emission=mix([.21,.087,.48],[.54,.32,.062],gold)
        roughness=.34
      } else if(m.kind==='ribbon') {
        const t=ribbons[s].along(...p)
        const edge=abs(n[0]*s*.813+n[2]*.584)
        const tip=fade(.34,.77,t+.047*brush+.057*edge)
        c=mix(mix([27,93,87],[88,191,167],fade(.02,.48,t)),[140,82,191],tip)
        const sheen=fade(.21,.03,abs(edge-.73+.11*sin(12*t)))
        c=mix(c,[215,233,248],.31*fade(.77,1,t)+.24*fade(.5,.03,edge)+.24*sheen)
        emission=mix([.008,.07,.058],[.064,.023,.12],tip)
        roughness=.46
      } else if(m.kind==='ear') {
        const inside=fade(.04,.42,V.dot(n,m.out))*fade(.88,.45,abs(across)+along*along)
        c=mix(mix(mint,cream,.38),[21,67,62],inside)
      } else if(m.axis || m.kind==='fern') {
        const light=m.kind==='lime'
        const base=light?[31,77,44]:[13,47,41], tip=light?[117,161,67]:[61,127,74]
        if(m.axis) {
          const edge=abs(across)+along*along
          const veins=fade(.12,.025,abs(across+.03*warp))
          const fold=fade(.88,.13,edge+.2*brush)
          c=mix(base,tip,.15+.3*high+.32*fold+.18*along)
          c=mix(c,[165,202,87],.51*veins+.15*fade(-.07,.05,s*across)*fold)
          c=mix(c,[10,41,37],.68*fade(.73,.99,edge))
          if(tag==='body' && x<.087 && z>.396) {
            const v=y-.94*x
            c=mix(c,[19,58,44],.85*fade(.014,.002,abs(v-.733)))
            c=mix(c,cream,fade(.806,.816,v))
          }
          if(tag==='body' && z<.29 && y>.941 && x<.073) {
            const row=(y-.77*x-.995)/.084
            const edge=abs(row-Math.round(row))
            c=mix(c,[7,39,34],.8*fade(.17,.02,edge))
            c=mix(c,[153,193,81],.25*fade(.22,.46,edge))
          }
        } else {
          c=mix(base,[125,173,65],.12+.48*high+.25*fade(1.42,1.74,y))
        }
        roughness=.56
      } else if(tag==='head') {
        c=mix(mint,cream,.9*fade(.38,.534,z))
        if(z>.46) {
          const [a,b,d]=eye(x,y,z)
          const wing=fade(.23,.04,abs(b+1.31-.78*a*a))*fade(1.41,.63,abs(a-.24))
          c=mix(c,[111,61,139],max(.79*wing,.61*fade(1.99,.98,d)))
          c=mix(c,[36,16,62],fade(1.35,1.04,d-.11*b))
          if(d<.94) {
            const core=fade(.67,.1,hypot(a*1.21,b*.84))
            const glow=fade(.97,.48,d)
            c=mix(c,mix([118,32,209],[254,211,255],core),glow)
            emission=[.18*glow+.42*core,.024*glow+.23*core,.48*glow+.25*core]
            roughness=.22
          }
          const moon=hypot(x,y-1.386)
          const cut=hypot(x,y-1.397)
          const rune=max(fade(.044,.036,moon)*fade(.028,.035,cut),
            fade(.017,.006,x+.41*abs(y-1.345)))
          c=mix(c,[138,54,178],rune)
          emission=mix(emission,[.18,.032,.29],rune)
          if(z>.563) {
            const lip=fade(.005,.001,abs(y-1.192-9*(x-.016)**2))*fade(.046,.035,x)
            const cleft=fade(.004,.001,x)*fade(1.187,1.196,y)*fade(1.221,1.211,y)
            c=mix(c,[35,50,45],max(lip,cleft))
          }
        }
        if(z>.602) {
          const h=(y-1.22)/.014
          const nose=fade(1.1,.84,hypot(x/(.023+.005*max(-1,h)),h))
          c=mix(c,mix([13,32,33],[52,81,65],high),nose)
          roughness-=.27*nose
        }
      } else {
        const throat=fade(.21,.398,z)*fade(.128,.054,x)*fade(.66,.949,y)
        const bib=y-1.07*x+.035*warp
        c=mix(c,cream,max(throat,.38*fade(.704,.554,y)*fade(.115,.022,x)))
        c=mix(c,[107,134,108],.42*throat*fade(.019,.002,abs(bib-.135*Math.round(bib/.135))))
        if(x>.12 && y>.55) {
          const u=z-(z>0?.244:-.179), v=y-(z>0?.716:.672)
          const mark=fade(.041,.032,hypot(u,v))*fade(.024,.033,hypot(u+.011,v-.012))
          c=mix(c,[166,136,212],mark)
          emission=[.072*mark,.026*mark,.12*mark]
        }
        if(y<.57) {
          const split=abs(x-(z>0?.081:.131))
          c=mix(c,cream,.49*fade(.45,.12,y)*fade(-.3,.85,n[2]))
          const tuft=fade(.016,.048,(z>0?.251:-.304)-z)*fade(.06,.112,y)*fade(.21,.16,y)
          const joint=fade(.059,.012,min(abs(y-.386),abs(y-.116)))
          c=mix(c,[53,111,82],.24*joint+.57*tuft)
          const hoof=fade(.078,.064,y+.31*split)
          c=mix(c,mix([11,26,28],[45,68,57],fade(.006,.033,split)),hoof)
          roughness-=.31*hoof
        }
      }
      const gap=field.sdf(X+.056*n[0],y+.056*n[1],z+.056*n[2])-distance
      const shade=(.92+.58*brush+.059*warp)*(1-.34*fade(.055,.003,gap))
      return { color:c.map(q=>min(1,q*shade/255)**2.2), normal:n, roughness, metallic:0, emission }
    }

    let field, mesh
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.42,-.04,-.91],max:[.42,1.802,.671]}, resolution=.011
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        let d=max(.005-y,field.sdf(x,y,z))
        if(y<.061) {
          const split=abs(abs(x)-(z>0?.081:.131))
          d=max(d,min(.01-split,.055-y,z-(z>0?.28:-.275)))
        }
        if(y>1.24 && y<1.366 && z>.46) {
          const r=eye(abs(x),y,z)[2]
          d+=.003*fade(.4,0,abs(r-1))-.007*fade(.94,0,r)
        }
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:2000000}))
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??15000,minNormal:.18,maxPairs:6500000})
      if(status!=='ok') throw new Error('Fernwhisk reduction failed: '+status)
      const topology={points,faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Fernwhisk',fur:false,bounds,resolution,topology})
      // QEM returns immutable points. Fit the finished surface and sample paint in sculpt space.
      const sy=1.76/max(...points.map(p=>p[1]))
      const zs=points.map(p=>p[2]), sz=1.45/(max(...zs)-min(...zs))
      for(const {pivot} of Object.values(parts)) {
        pivot[1]*=sy
        pivot[2]*=sz
      }
      mesh.points=points.map(([x,y,z])=>[x,sy*max(0,y-.006*fade(.047,.006,y)),sz*z])
      mesh.sampleSurface=([x,y,z],n)=>sampleSurface([x,y/sy,z/sz],n)
    }

    S.bake()
    const W = B.finish({ cam: { target: [0, 0.86, -0.04], dist: 4.1, pitch: 0.12, yaw: 0.48 } })
    for (const name in parts) parts[name].ids = tags[name]
    function pose(t, dt, pup) {
      const a = t * 2 * PI / 3.0
      pup.pose.head = { rot: [1.8 * sin(a), 3.8 * cos(a), 1.4 * sin(a)] }
      pup.pose.tail = { rot: [4.5 * sin(2 * a), 8.5 * sin(a), 2.5 * cos(a)] }
      pup.pose.earL = { rot: [0, 0, -7 * (0.5 + 0.5 * sin(a)) ** 18] }
      pup.pose.earR = { rot: [0, 0, 6 * (0.5 + 0.5 * sin(a - 0.45)) ** 18] }
    }
    const puppet = K.puppet(W, { parts, pose })
    if (!mesh) return W
    const model = K.model.fromPuppet(mesh, puppet, { clips: [{ name: 'Idle', duration: 3.0, pose }] })
    const anchors = puppet.order.map(name => model.joints.findIndex(j => j.name === name))
    if (anchors.some(i => i < 0)) throw new Error('Missing Fernwhisk joint')
    model.joints = anchors.map(i => {
      const j = model.joints[i]
      return { ...j, parent: j.parent === null ? null : anchors.indexOf(j.parent) }
    })
    for (const frame of model.animations[0].frames) frame.matrices = anchors.map(i => frame.matrices[i])
    const weights = mesh.partTags.map(tag => [[puppet.order.indexOf(tag), 1]])
    const skin = K.procedural.geometry.modelSkin.blend(mesh, weights, weightZones, 8)
    if (model.joints.length !== 9 || skin.some(row => !row.length ||
      row.some(([i, w]) => i < 0 || i >= 9 || !Number.isFinite(w) || w < 0))) {
      throw new Error('Incomplete Fernwhisk skin')
    }
    model.meshes[0].weights = skin
    return model
  }
  return { id: 'fernwhisk', name: 'Fernwhisk', seed: 127, build: seed => build(seed), model: (seed, options = {}) => build(seed, options) }
}
