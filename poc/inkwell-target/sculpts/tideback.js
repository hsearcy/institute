const { fade, mix, strokes } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI } = Math

// A sliver at the tip of a fin can straddle a single tetrahedron.
function connectedSurface({points,faces}) {
  const parent=points.map((_,i)=>i)
  function root(i) {
    while(parent[i]!==i) i=parent[i]=parent[parent[i]]
    return i
  }
  for(const [a,b,c] of faces) {
    const r=root(a)
    parent[root(b)]=r
    parent[root(c)]=r
  }
  const counts=new Map()
  for(let i=0;i<points.length;i++) counts.set(root(i),(counts.get(root(i))||0)+1)
  const [main,size]=[...counts].sort((a,b)=>b[1]-a[1])[0]
  if(size<.99*points.length) throw new Error('Detached Tideback part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const V=K.V
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[], tips=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.685,0])
    joint('head',[0,1.02,.246],.127)
    joint('tail',[0,.418,-.251],.128)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.297,.889,.076],.133)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.167,.445,-.006],.123)

    let group=0
    function region(tag,s=1,k=.023) {
      const opts={tag,g:++group,k,res:.026}
      // The forward reach also keeps the fingers clear of the knees during shoulder roll.
      function mirror([x,y,z]) {
        if(tag==='head') return [s*x,y-.027-.086*(z-.25),z+.062]
        if(tag.startsWith('arm')) {
          const t=fade(.87,.512,y)
          return [s*(x-.029*t),y,z+.052*t]
        }
        if(tag.startsWith('leg')) x-=.012*fade(.186,.339,y)
        return [s*x,y,z]
      }
      const coat=(kind,extra)=>({r:[1,2,3,4],kind,...extra})
      const ball=(p,r,kind='scale',ax)=>S.ball(mirror(p),r,coat(kind),{...opts,ax})
      const tube=(path,r,end,kind='scale')=>S.tube(path.map(mirror),r,end,coat(kind),opts)
      // Intersect supporting planes of a small set of hand-placed corners.
      // Preserve the planes for the normal bake, including the fold on each scute.
      function plate(kind,corners,bevel=.004) {
        const verts=corners.map(mirror)
        const center=V.mul(verts.reduce(V.add,[0,0,0]),1/verts.length)
        const vs=verts.map(p=>V.sub(p,center)), planes=[], facets=[]
        const radius=max(...vs.map(p=>V.len(p)))+bevel*3
        for(let i=0;i<vs.length;i++) for(let j=0;j<i;j++) for(let l=0;l<j;l++) {
          const a=vs[i], b=vs[j], c=vs[l]
          const cross=V.cross(V.sub(b,a),V.sub(c,a))
          if(V.len(cross)<1e-8) continue
          const n=V.norm(cross)
          if(V.dot(n,a)<0) for(let h=0;h<3;h++) n[h]*=-1
          const d=V.dot(n,a)
          if(vs.some(p=>V.dot(n,p)>d+1e-7)) continue
          facets.push([a,b,c])
          if(!planes.some(p=>V.dot(p,n)>.999999)) planes.push([...n,d+bevel])
        }
        function distance(x,y,z) {
          let d=-Infinity
          for(let i=0;i<planes.length;i++) {
            const p=planes[i]
            d=max(d,p[0]*x+p[1]*y+p[2]*z-p[3])
          }
          return d
        }
        function sample(res,emit) {
          for(const [a,b,c] of facets) {
            const count=Math.ceil(max(V.dist(a,b),V.dist(a,c),V.dist(b,c))/res)
            for(let i=0;i<=count;i++) for(let j=0;j<=count-i;j++)
              emit(...V.mad(V.mad(a,V.sub(b,a),i/count),V.sub(c,a),j/count))
          }
        }
        S.solid(center,radius,distance,sample,coat(kind,{planes,center}),{...opts,g:++group,k:0})
      }
      function claw(...path) {
        tube(path,t=>.009+.037*(1-t)*(1+.58*t),0,'claw')
        const tip=mirror(path.at(-1)), dir=V.norm(V.sub(tip,mirror(path.at(-2))))
        tips.push({tip,dir})
      }
      return {ball,tube,plate,claw}
    }

    const body=region('body',1,.04)
    body.ball([0,.646,.003],[.247,.343,.217],'hide')
    body.ball([0,.814,.024],[.303,.23,.195],'hide')
    body.tube([[0,.848,.129],[0,1.037,.276]],.148,.138,'throat')

    // Tilt the shell so its lower rim clears the tail and the top wraps the shoulders.
    const up=[0,.894,.448], back=[0,.448,-.894], origin=[0,.825,-.087]
    const shell=(x,h,d)=>V.add(origin,V.add([x,0,0],V.add(V.mul(up,h),V.mul(back,d))))
    const dome=region('body')
    dome.ball(shell(0,0,.089),[.387,.482,.274],'deep',[[1,0,0],up,back])
    // Each overlapping row has a raised keel and a pointed lower edge.
    for(const s of [-1,1]) {
      const carapace=region('body',s)
      // The two outer scutes rise over the rim, above the deltoids.
      carapace.plate('shell',[[.084,1.207,.025],[.135,1.235,.159],[.259,1.29,.089],
        [.288,1.172,.092],[.209,1.152,.142],[.185,1.12,-.134],[.159,1.25,-.109]])
      carapace.plate('flank',[[.216,1.147,.082],[.31,1.163,.057],[.404,1.115,-.023],
        [.444,1.012,-.034],[.311,1.06,.079],[.251,1.027,-.193],[.26,1.149,-.145]])
      const edge=a=>shell(.4*sin(a),.49*cos(a),-.005)
      for(let i=0;i<7;i++) {
        const a=i*PI/7, b=(i+1)*PI/7
        const band=[]
        for(const t of [a,b]) {
          const p=edge(t)
          for(const [r,d] of [[-.046,-.032],[.009,-.055],[.046,-.021],[.043,.037],[-.022,.064]])
            band.push(V.add(p,V.sub(shell(r*sin(t),r*cos(t),d),origin)))
        }
        band.push(shell(.46*sin((a+b)/2),.543*cos((a+b)/2),-.012))
        carapace.plate('rim',band,.006)
      }
      for(const [top,mid,low,w] of [[.495,.37,.214,.72],[.346,.184,-.012,.91],
          [.135,-.027,-.23,.93],[-.08,-.238,-.399,.73],[-.276,-.404,-.49,.47]]) {
        function scute(x,h,r) {
          const u=x*w
          const d=.36*Math.sqrt(max(0,1-(u/.408)**2-(h/.51)**2))
          return shell(u,h,d+r)
        }
        carapace.plate('shell',[scute(.078,top,0),scute(.25,top-.025,.016),
          scute(.361,mid,.045),scute(.324,low+.029,.074),scute(.176,low-.031,.128),
          scute(.06,low+.03,.066),scute(.04,mid,-.015),scute(.209,mid,.086),
          scute(.24,mid,-.143)])
        carapace.plate('flank',[scute(.26,top-.035,-.038),scute(.406,mid+.038,.042),
          scute(.451,low+.027,.079),scute(.334,low,.055),scute(.32,mid,.051),
          scute(.275,mid,-.13)])
      }
    }
    // Thick crystal blades, with a dark socket beneath each luminous tip.
    for(const [y,z,ty,tz,w] of [[1.235,.009,1.452,-.152,.116],[1.166,-.217,1.339,-.444,.102],
        [1.037,-.396,1.092,-.623,.086],[.864,-.452,.787,-.652,.073],
        [.69,-.446,.565,-.552,.051]]) {
      const a=[0,y,z], tip=[0,ty,tz], dir=V.norm(V.sub(tip,a))
      const cross=[0,-dir[2],dir[1]]
      const p=(x,t,h)=>V.mad(V.add(V.lerp(a,tip,t),[w*x,0,0]),cross,w*h)
      for(const base of [true,false]) {
        const r=base?1.5:1, t=base?.01:.29
        const corners=[p(0,-.54,0),p(0,t,1.16*r),p(0,t,-1.25*r),p(0,base?.435:1,0)]
        for(const s of [-1,1]) corners.push(p(s*r,t,.2),p(s*.63*r,t,-.83))
        dome.plate(base?'keel':'crystal',corners,.006)
      }
    }

    // Fold both halves of each plastron plate over a common ventral ridge.
    for(const s of [-1,1]) {
      const chest=region('body',s)
      for(const [y,z,w,h] of [[.69,.324,.213,.177],[.575,.303,.188,.149],
          [.46,.275,.162,.149],[.354,.218,.135,.149],[.292,.15,.096,.108]]) {
        chest.plate('belly',[[0,y,z-.02],[0,y+.036,z],[0,y+h,z-.019],
          [w*.77,y+.097,z-.048],[w,y+.132,z-.109],[w*.82,y+h+.085,z-.088],
          [w*.61,y+h+.059,z-.05],[0,y+.054,z-.134],[w*.74,y+.096,z-.165]],.005)
      }
      chest.tube([[.158,.886,.194],[.213,1.003,.143],[.287,1.072,.046]],.033,.047,'rim')
    }
    const head=region('head',1,.014)
    head.ball([0,1.136,.303],[.149,.125,.139],'face')
    head.ball([0,1.084,.357],[.129,.076,.101],'face')
    head.plate('jaw',[[0,.973,.471],[0,1.06,.503],[0,.985,.352],
      ...[-1,1].flatMap(s=>[[s*.131,1.026,.416],[s*.12,1.079,.36],[s*.068,1.069,.478]])])
    head.plate('beak',[[0,.968,.538],[0,1.036,.567],[0,1.077,.551],[0,1.128,.496],[0,1.095,.431],
      ...[-1,1].flatMap(s=>[[s*.058,1.076,.477],[s*.04,1.052,.514],[s*.031,1.101,.493]])],.003)
    head.plate('forehead',[[0,1.118,.505],[0,1.209,.453],[0,1.307,.189],[0,1.197,.234],
      ...[-1,1].flatMap(s=>[[s*.056,1.229,.403],[s*.045,1.16,.455],[s*.075,1.265,.282]])])
    for(const s of [-1,1]) {
      const cheek=region('head',s)
      cheek.plate('face',[[.016,1.095,.48],[.039,1.157,.483],[.114,1.184,.422],
        [.144,1.145,.372],[.117,1.078,.407],[.053,1.064,.458],[.056,1.136,.326]])
      cheek.plate('brow',[[.028,1.136,.496],[.047,1.173,.483],[.112,1.224,.413],
        [.164,1.268,.308],[.114,1.182,.417],[.082,1.154,.453],[.062,1.162,.411]],.004)
      cheek.plate('crown',[[.041,1.158,.448],[.072,1.236,.394],[.122,1.318,.17],
        [.155,1.228,.243],[.114,1.183,.373],[.067,1.16,.275]])
      cheek.plate('ear',[[.098,1.095,.333],[.119,1.179,.356],[.218,1.222,.164],
        [.173,1.128,.244],[.154,1.102,.292],[.188,1.159,.312]])
      cheek.plate('scale',[[.095,1.009,.371],[.152,1.105,.34],[.183,1.058,.22],
        [.147,1.035,.269],[.121,1.036,.324]])
      for(let i=0;i<3;i++) {
        const x=.04+i*.029, y=1.026+i*.014, z=.484-i*.027
        cheek.plate('jaw',[[x,y,z],[x+.01,y+.041,z+.003],[x+.057,y+.052,z-.049],
          [x+.043,y+.01,z-.025],[x+.016,y-.007,z-.045],[x,y+.026,z-.042]])
      }
    }

    const tail=region('tail',1,.019)
    tail.tube([[0,.439,-.211],[0,.289,-.394],[0,.191,-.596],[0,.164,-.711],[0,.191,-.793]],
      t=>.145*(1-t*t)+.012,0,'tail')
    for(const [y,z,w] of [[.355,-.371,.138],[.262,-.489,.125],[.206,-.598,.102],[.171,-.698,.064]]) {
      tail.plate('shell',[[0,y,z+.102],[0,y+1.34*w,z+.026],[0,y+.72*w,z-.133],
        ...[-1,1].flatMap(s=>[[s*w,y+.47*w,z+.025],[s*w*.76,y+.21*w,z-.09],[s*.6*w,y-.33*w,z]])])
    }
    for(const s of [-1,1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side
      const thigh=region(leg,s,.034)
      thigh.tube([[.157,.449,-.014],[.244,.32,.101]],.127,.107,'hide')
      thigh.ball([.212,.391,.075],[.132,.164,.134])
      thigh.ball([.253,.325,.118],[.103,.097,.106])
      thigh.plate('knee',[[.264,.413,.216],[.211,.337,.214],[.269,.269,.194],
        [.318,.334,.194],[.268,.328,.251],[.253,.335,.143]])
      const shin=region(leg,s)
      shin.tube([[.243,.32,.07],[.288,.169,-.019],[.294,.083,.04]],.092,.098,'hide')
      shin.ball([.292,.193,-.002],[.102,.119,.107])
      shin.ball([.298,.067,.056],[.148,.098,.16])
      shin.plate('scale',[[.22,.163,.082],[.292,.256,.097],[.37,.17,.083],
        [.302,.119,.169],[.295,.1,.01]])
      for(const i of [-1,0,1]) {
        const x=.302+.1*i, z=.177-.027*abs(i)-.018*i
        const toe=region(leg,s,.008)
        toe.ball([x,.055,z-.039],[.065,.086,.092])
        toe.plate('toe',[[x,.118,z],[x+.018,.094,z+.056],[x+.031,.057,z+.108],[x+.036,.003,z+.138],
          [x+.059,-.015,z+.071],[x-.037,-.015,z+.073],[x-.05,.043,z+.034],
          [x+.055,.034,z+.022],[x,.022,z-.026]])
      }

      const upper=region(arm,s,.028)
      upper.tube([[.283,.899,.076],[.434,.73,.061]],.131,.097,'hide')
      upper.ball([.319,.909,.102],[.14,.133,.15])
      upper.tube([[.342,.846,.166],[.41,.752,.14]],.096,.087)
      const fist=region(arm,s,.026)
      fist.tube([[.434,.718,.045],[.506,.637,.171],[.529,.511,.258]],.092,.094,'hide')
      fist.ball([.529,.507,.26],[.124,.105,.111])
      for(const i of [-1,0,1]) {
        const x=.532+.089*i, y=.45+.016*abs(i)-.013*i, z=.318-.044*i-.019*abs(i)
        const finger=region(arm,s,.009)
        finger.tube([[x-.024*i,.52,z-.052],[x,y,z]],.061,.051)
        const nail=region(arm,s,.004)
        nail.claw([x,y+.003,z],[x+.013*i,y-.057,z+.019],
          [x-.01,y-.104,z+.019],[x-.044-.013*i,y-.14+.014*abs(i),z+.007])
      }

      // Water wraps from the elbow under the palm and breaks in two scrolls.
      const surf=region(arm,s,.012)
      surf.tube([[.458,.714,.083],[.505,.622,.18],[.519,.579,.232]],.113,.12,'water')
      surf.tube([[.388,.591,.222],[.417,.671,.269],[.482,.713,.269],
        [.58,.744,.229],[.628,.808,.186],[.614,.869,.18],[.563,.887,.192],[.535,.859,.211],[.549,.835,.221]],
        t=>.01+.036*sin(PI*t),0,'foam')
      surf.tube([[.4,.557,.251],[.453,.603,.344],[.534,.635,.36],[.615,.646,.301],
        [.652,.692,.245],[.654,.734,.211],[.618,.764,.201],[.601,.746,.214]],
        t=>.012+.025*sin(PI*t),0,'foam')
      surf.tube([[.556,.562,.335],[.635,.573,.275],[.662,.618,.202],[.634,.656,.113],
        [.552,.705,.051],[.536,.773,.009],[.569,.808,.005]],.026,.012,'foam')
      surf.tube([[.397,.609,.24],[.389,.666,.274],[.365,.706,.263],[.371,.742,.247]],.037,.012,'foam')
      surf.tube([[.44,.599,.118],[.46,.643,.053],[.511,.682,.006],[.582,.694,.014],
        [.624,.728,.056],[.612,.769,.082]],.036,.014,'foam')
      // Broad faces under the white lips give the waves a hollow, darker underside.
      surf.plate('spray',[[.387,.594,.229],[.452,.679,.289],[.566,.73,.256],
        [.62,.813,.182],[.61,.708,.181],[.528,.657,.299],[.469,.628,.231]])
      surf.plate('spray',[[.409,.547,.27],[.475,.585,.355],[.545,.625,.36],
        [.624,.65,.298],[.651,.704,.22],[.622,.593,.278],[.553,.546,.33],[.51,.56,.25]])
      surf.tube([[.61,.601,.207],[.651,.665,.161],[.651,.685,.104],
        [.63,.712,.071],[.626,.748,.059],[.64,.768,.084],[.652,.752,.109]],
        t=>.013+.014*(1-t),0,'foam')
    }

    let mesh, field
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.736,-.074,-.856],max:[.736,1.546,.664]}, resolution=.016
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=field.sdf(x,y,z)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1000000}))
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??14500,minNormal:.18,maxPairs:6400000})
      if(status!=='ok') throw new Error('Tideback reduction failed: '+status)
      const topology={points:points.map(p=>p.slice()),faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Tideback',fur:false,bounds,resolution,topology})
      for(const p of mesh.points) {
        for(const {tip,dir} of tips) {
          const t=fade(.05,.007,V.dist(p,tip))
          if(!t) continue
          const along=V.dot(V.sub(p,tip),dir)
          for(let i=0;i<3;i++) p[i]+=t*(.016*dir[i]+.6*(tip[i]+dir[i]*along-p[i]))
        }
        p[1]=max(0,p[1]-.014*fade(.071,.014,p[1]))
      }
      mesh.sampleSurface=sampleSurface
    }

    function sampleSurface(p,n) {
      const [X,y,z]=p, x=abs(X)
      const {material,tag,distance}=field.surfaceAt(X,y,z)
      const {kind,planes,center}=material
      let edge=1
      if(planes) {
        const q=V.sub(p,center)
        let best=-Infinity, next=-Infinity, normal
        for(const plane of planes) {
          const d=V.dot(q,plane)-plane[3]
          if(d>best) { next=best; best=d; normal=plane }
          else next=max(next,d)
        }
        edge=best-next
        if(V.dot(n,normal)>.35) n=V.norm(mix(n,normal,.78))
      }
      const warp=B.n3(X*8,y*7,z*8)-.5
      const u=x+.028*sin(y*8+z*6)+.019*warp
      const v=y-.32*x+.26*z+.012*warp
      const brush=strokes(B,u,v,z+.19*y)+.092*warp
      const grain=B.n3(78*u,21*v,59*z)-.5
      const light=fade(-.83,.91,n[1]+.17*n[2]+brush)
      const ivory=mix([133,114,94],[213,193,164],light)
      const teal=mix([11,49,54],[37,120,122],light)
      let c=teal, shade=1, roughness=.7, emission=[0,0,0]
      // Continue the crown's front facet over the raised socket above the ivory rim.
      if(kind==='crystal' || (kind==='keel' && y>1.311+.28*x && z>-.208)) {
        const f=fade(.111,.008,x)+.22*light
        c=mix([0,117,111],[10,245,207],min(1,f))
        const flash=fade(.01,.001,edge)*.39+.21*fade(.016,0,x)
        c=mix(c,[172,255,249],flash)
        emission=[.014*flash,.08+.22*f,.045+.133*f]
        roughness=.23
      } else if(['shell','keel','deep','flank'].includes(kind)) {
        c=mix([9,33,39],[42,111,115],light)
        shade=kind==='deep'?.61:kind==='flank'?.88:1
        c=mix(c,[79,186,173],.16*fade(.009,.001,edge)*light)
      } else if(['rim','belly','knee','throat'].includes(kind)) {
        c=ivory
        if(kind==='belly') {
          shade*=.77+.22*fade(.296,.842,y)
          shade*=1-.18*fade(.008,0,x)
          c=mix(c,[255,239,207],.26*fade(.007,.001,edge))
        }
        if(kind==='throat') shade=.74
      } else if(tag==='head') {
        const height=y+.027+.086*(z-.312)
        const q=x+.61*(.539-z), h=height-1.13
        if(['jaw','beak','brow'].includes(kind)) {
          c=ivory
          if(kind==='beak') {
            const nostril=hypot((x-.023)/.006,(height-1.084+.72*(x-.023))/.009)
            c=mix(c,[38,31,27],fade(1.23,.61,nostril)*fade(.55,.575,z))
          }
          if(kind==='jaw') {
            shade*=1.18
            const lip=1.041+.239*(q-.038)+.006*sin(q*97)
            shade*=1-.79*fade(.009,.002,abs(height-lip))*fade(.205,.125,q)
          }
        } else if(kind==='face' && z>.363 && height>1.064) {
          const a=(q-.084)/.037, b=(h-.5*(q-.084))/.021
          const orbit=max(hypot(a,b),b+.27)
          const ring=fade(1.95,1.33,orbit)
          c=mix(teal,[3,19,27],ring)
          if(orbit<1) {
            const glint=fade(.011,.003,hypot(q-.079,h+.003))
            const iris=fade(1,.8,orbit)
            c=mix(c,mix([6,231,247],[226,255,255],glint),iris)
            emission=[.02*iris,.22*iris,.22*iris]
            return {color:c.map(a=>(a/255)**2.2),normal:n,roughness:.21,metallic:0,emission}
          }
        } else if(kind==='ear') {
          c=mix(c,[24,41,42],fade(1,.6,hypot((x-.161)/.03,(height-1.146-.6*(x-.161))/.026)))
        }
      } else if(kind==='water'||kind==='foam'||kind==='spray') {
        const foam=mix([84,144,144],[180,201,192],light)
        const wave=mix([6,67,80],[18,134,135],light)
        c=kind==='foam'?foam:kind==='spray'?mix(wave,foam,.39+.18*light):wave
        roughness=.29
      } else if(kind==='toe'||kind==='claw') {
        c=mix([28,23,26],[76,61,55],light)
        c=mix(c,[162,133,107],.16*fade(.006,0,edge)*light)
        roughness=.41
      } else if(kind==='tail') {
        const line=.108+.77*max(0,z+.615)-.106*fade(-.694,-.803,z)
        c=mix(ivory,teal,fade(-.003,.004,y-line))
        shade*=1-.25*fade(.11,.03,abs(sin(z*34)))
      } else {
        // Stagger the scale borders around the bulge of each muscle.
        const row=(y-.21*x+.11*z+.006*warp)*13
        const col=(x+.44*z)*12+.5*Math.floor(row)
        const dx=abs(col-Math.round(col)), dy=row-Math.floor(row)
        const cut=min(.5-dx,abs(dy-.61*dx))
        shade*=1-.2*fade(.057,.006,cut)+.086*fade(.09,.02,abs(dy-.61*dx-.09))
        if(kind==='hide') shade*=.79
      }
      const blocked=field.sdf(X+.067*n[0],y+.067*n[1],z+.067*n[2])-distance
      shade*=1-.34*fade(.065,.001,blocked)
      const value=.85*shade*(1+.8*brush+.076*grain)
      return {color:c.map(a=>min(1,a*value/255)**2.2),normal:n,roughness:roughness+.048*grain,metallic:0,emission}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.73,-.078],dist:4,pitch:.1,yaw:.42}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3
      pup.pose.head={rot:[2.4*sin(a),4*cos(a),sin(a)]}
      pup.pose.tail={rot:[3*cos(a),9*sin(a),0]}
      pup.pose.armL={rot:[3*sin(a),0,2*cos(a)]}
      pup.pose.armR={rot:[-3*sin(a),0,-2*cos(a)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Discard the automatic cell bones. Remap the hierarchy and every keyframe together.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(model.joints.length!==7 || skin.some(row=>!row.length || row.some(([i,w])=>i<0 || i>=7 || w<0 || !Number.isFinite(w))))
      throw new Error('Incomplete Tideback skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'tideback',name:'Tideback',seed:42,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
