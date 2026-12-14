const web = require('node:module').createRequire(require.resolve('../../../web/package.json'))
const { unwrap } = require('../../node_modules/@shapeshift-labs/ink-studio/cli/glb-uv.js')
const { Vector3 } = web('three')
const { ConvexHull } = web('three/addons/math/ConvexHull.js')
const { sin, cos, PI, min, max, abs, hypot, floor } = Math
const turn = 2*PI
const clamp = x => max(0,min(1,x))
const mix = (a,b,t) => a.map((v,i)=>v+(b[i]-v)*clamp(t))
const range = (n,fn) => Array.from({length:n},(_,i)=>fn(i))

module.exports = ({KIT:K,makeBuilder,makeSculpt}) => {
  const id='meadow-bush', name='Flowering Meadow Bush', V=K.V
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B))
    const points=[], faces=[], regions=[], roots=[], buds=[]
    const vertex=p=>points.push(p)-1
    function tri(region,a,b,c) {
      faces.push([a,b,c])
      regions.push(region)
    }
    function fan(region,loop,tip) {
      loop.forEach((a,i)=>tri(region,a,loop[(i+1)%loop.length],tip))
    }
    function join(region,a,b) {
      let i=0,j=0
      while(i<a.length || j<b.length) {
        const x=a[i%a.length], y=b[j%b.length]
        if((i+1)*b.length <= (j+1)*a.length) tri(region,x,a[++i%a.length],y)
        else tri(region,x,b[++j%b.length],y)
      }
    }
    const rand=i=>{const v=sin(seed+103.7*i)*47517; return v-floor(v)}
    function tier(types,start,radius,height,pitch) {
      Array.from(types).forEach((kind,i)=>{
        const k=buds.length, a=start+turn*i/types.length+.07*(rand(k)-.5)
        const bloom=kind!=='R'
        const b=pitch+.22*(rand(k+41)-.5)+(k<9 && bloom?.19:0)
        const n=[sin(a)*cos(b),sin(b),cos(a)*cos(b)], u=[cos(a),0,-sin(a)], v=V.cross(n,u)
        const o=[radius*sin(a),height+.079*(rand(72+k)-.5)+(k<9 && bloom?.034:0)+({8:.079,9:.043,10:-.025,18:-.036,23:.012}[k]||0),radius*cos(a)]
        const phase=rand(31+k)*turn
        const radial=t=>V.add(V.mul(u,cos(t)),V.mul(v,sin(t)))
        const at=(x,y,z)=>vertex(V.mad(V.mad(V.mad(o,u,x),v,y),n,z))
        const ring=(count,r,h)=>range(count,j=>{
          const angle=phase+turn*j/count
          return at(r*cos(angle),r*sin(angle),h)
        })
        const count=kind==='D'?8:7
        const base=ring(count,.055,0)
        roots.push(...base.map(index=>Object.assign(new Vector3(...V.sub(points[index],[0,.38,0])).normalize(),{index,k})))
        buds.push({kind,k,n,o,u,v,phase,radial,at,ring,count,base})
      })
    }
    // Stagger the whorls. Daisies, buttercups and berries share the same leaf sockets.
    tier('YRRDRYRRD',.58,.493,.249,-.15)
    tier('RRYDRRDRY',.165,.51,.536,.192)
    tier('DRRDRY',.845,.334,.779,.63)
    tier('R',0,0,.861,PI/2)

    // Remove the caps from the hull so each whorl grows from a hole in one closed skin.
    for(let j=0;j<14;j++) {
      const a=turn*j/14
      roots.push(Object.assign(new Vector3(.54*sin(a),-.85,.54*cos(a)),{index:vertex([.35*sin(a),0,.35*cos(a)])}))
    }
    for(const face of new ConvexHull().setFromPoints(roots).faces) {
      const [a,b,c]=[face.edge,face.edge.next,face.edge.prev].map(e=>e.head().point)
      if(a.k===undefined || a.k!==b.k || a.k!==c.k) tri({kind:'core'},a.index,b.index,c.index)
    }

    // Reserve a square for the shaded hull. Keep each leaf face and each bloom on a single island.
    const hullNormals=faces.map(([a,b,c])=>V.norm(V.cross(V.sub(points[b],points[a]),V.sub(points[c],points[a]))))
    const uvs=unwrap(points,faces,hullNormals,{size:400,margin:.014}).uvs.map(face=>
      face.map(([x,y])=>[x*400/1024,(624+y*400)/1024]))
    let blades=0, berries=0, flowers=0
    function tile(i,x,y,cols,w,h) {
      const coords=new Map()
      const set=(id,s,t)=>coords.set(id,[(x+(i%cols)*w+3+(w-6)*s)/1024,(y+floor(i/cols)*h+3+(h-6)*t)/1024])
      const circle=(ring,r)=>ring.forEach((id,j)=>set(id,.5+r*cos(turn*j/ring.length),.5+r*sin(turn*j/ring.length)))
      function finish() {
        while(uvs.length<faces.length) uvs.push(faces[uvs.length].map(v=>coords.get(v)))
      }
      return {set,circle,finish}
    }

    // Tuck the crowded tips underneath the neighboring whorl, and lift its outer blades.
    const raised=[10,21,80,95,100,115,126,133,135,143,144,174,176,190,191,195,217,223,232]
    const tucked=[1,2,12,22,32,56,61,62,63,86,94,96,104,105,125,152,154,162,173,180,205,211,225,234]
    for(const bud of buds) {
      const {k,kind,o,n,phase,radial,at,ring,count,base}=bud
      const inner=ring(count,.033,.088)
      for(let j=0;j<count;j++) {
        const key=k*10+j, angle=phase+turn*(j+.5)/count
        const d=radial(angle), side=V.cross(n,d)
        const L=[11,50,84,116,153].includes(key)?.146:tucked.includes(key)?.179:.235+.046*rand(key+520)
        const w=L*Math.tan(PI/count)*(.483+.053*rand(key+910))
        const lift=raised.includes(key)?.163:[34,35,203].includes(key)?.015:
          (k===24?.105:.024)+.127*rand(key+300)
        const leaf={kind:'leaf',o,n,d,side,L,w,key,lift}
        const p=(t,s,z)=>vertex(V.mad(V.mad(V.mad(o,d,L*t),side,s*w),n,z))
        const l=p(.54,-1,.042+.36*lift), r=p(.54,1,.042+.36*lift)
        const end=p(1,0,lift)
        const edge=[l,p(.85,-.74,.024+.72*lift),end,p(.85,.74,.024+.72*lift),r]
        const next=(j+1)%count
        const top=tile(blades,0,0,16,64,36), back=tile(blades++,0,432,24,42,24)
        const ridge=p(.57,0,.077+.4*lift), spine=p(.57,0,.017+.38*lift)
        for(const chart of [top,back]) {
          chart.set(l,.54,0)
          chart.set(edge[1],.83,.095)
          chart.set(end,1,.5)
          chart.set(edge[3],.83,.905)
          chart.set(r,.54,1)
        }
        top.set(ridge,.57,.5)
        top.set(inner[j],0,.34)
        top.set(inner[next],0,.66)
        top.set(base[j],0,0)
        top.set(base[next],0,1)
        fan(leaf,[inner[j],...edge,inner[next]],ridge)
        tri(leaf,base[j],l,inner[j])
        tri(leaf,base[next],inner[next],r)
        top.finish()
        back.set(spine,.57,.5)
        back.set(base[j],0,.27)
        back.set(base[next],0,.73)
        fan({...leaf,back:true},[base[next],...edge.reverse(),base[j]],spine)
        back.finish()
      }
      if(kind==='R') {
        const sides=k<18?8:7
        const belly=ring(sides,.043,.117), crown=ring(sides,.031,.147)
        join(bud,inner,belly)
        join(bud,belly,crown)
        const tip=at(0,0,.159)
        fan(bud,crown,tip)
        const chart=tile(berries++,400,874,7,88,75)
        chart.circle(inner,.5)
        chart.circle(belly,.345)
        chart.circle(crown,.176)
        chart.set(tip,.5,.5)
        chart.finish()
      } else {
        const petals=kind==='D'?8:5
        const rim=range(4*petals,i=>{
          const a=phase+turn*i/(4*petals), notch=i%4===0
          const r=notch?.041:(i%2?.083:.093)*(1+.065*sin(floor(i/4)*13+k))
          return at(r*cos(a),r*sin(a),notch?.121:.15+.008*sin(3*a))
        })
        const disc=ring(petals,.029,.147)
        join({...bud,back:true},inner,rim)
        const back=tile(flowers,400,824,12,52,50)
        back.circle(inner,.16)
        back.circle(rim,.5)
        back.finish()
        join(bud,rim,disc)
        const pollen=at(0,0,.164)
        fan(bud,disc,pollen)
        const front=tile(flowers++,400,624,6,104,100)
        front.circle(rim,.5)
        front.circle(disc,.144)
        front.set(pollen,.5,.5)
        front.finish()
      }
    }
    for(const p of points) if(p[1]<.065 && p[1]!==0) p[1]=.029+.55*p[1]
    const bounds=[0,1,2].map(i=>points.map(p=>p[i]))
    const scales=bounds.map((a,i)=>(i===1?1.05:1.45)/(max(...a)-min(...a)))
    const origin=bounds.map((a,i)=>i===1?min(...a):(max(...a)+min(...a))/2)
    const scaled=points.map(p=>p.map((x,i)=>(x-origin[i])*scales[i]))
    const palette={core:0x264623,leaf:0x709935,D:0xffefc2,Y:0xffbf18,R:0xe3402d}
    if(!options) {
      const mesh=K.sceneMeshes.create({id,positions:scaled.flat(),indices:faces.flat(),uvs:points.flatMap(()=>[0,0]),
        materials:Object.entries(palette).map(([id,color])=>({id,color})),
        faceMaterials:regions.map(r=>Object.keys(palette).indexOf(r.kind))})
      return B.finish({meshes:[mesh],cam:{target:[0,.52,0],dist:3.2,pitch:.14,yaw:.2}})
    }
    if(faces.length>options.targetTriangles || faces.length!==2*points.length-4)
      throw new Error(name+' has '+faces.length+' triangles and '+points.length+' vertices')
    S.ball([0,.5,0],[.55,.5,.55],[1,2,3])
    const mesh=K.model.fromSculpt(S,{name,topology:{points:scaled,faces},fur:false,targetTriangles:options.targetTriangles})
    Object.assign(mesh,{closed:true,uvs,bakeUVs:true})
    // Separate the lighting on the top and underside of each blade at its thin rim.
    mesh.cornerNormals=faces.map((face,f)=>face.map(i=>{
      const {kind,o,n,d,side,L,w,lift,back}=regions[f], p=points[i]
      if(kind==='core') return p[1]===0?[0,-1,0]:V.norm(V.sub(p,[0,.38,0]))
      const q=V.sub(p,o)
      if(kind==='R') return V.norm(V.mad(q,n,-.117))
      if(kind!=='leaf') return back?V.norm(V.mad(q,n,-.175)):V.norm(V.mad(q,n,.026))
      const t=V.dot(q,d)/L, s=V.dot(q,side)/w
      const roll=V.mad(V.mul(n,back?-1:1),side,s*1.17)
      return V.norm(V.mad(roll,d,(t-.5)*1.68+(.09-lift)/L))
    }))
    mesh.sampleSurface=(pos,normal,f)=>{
      const p=pos.map((x,i)=>x/scales[i]+origin[i])
      const [x,y,z]=p, item=regions[f], {kind,o,n,u,v}=item
      const grain=B.n3(76*x,79*y,63*z)-.5, dab=B.n3(24*x,19*y,27*z)-.5
      let color, roughness=.76, light=1+.086*grain+.08*dab
      if(kind==='core') {
        // A second, offset spray shows through the gaps between the raised leaves.
        color=[15,42,27]
        let best=0
        for(const b of buds) {
          const q=V.sub(p,b.o)
          if(V.dot(q,q)>.11) continue
          const a=V.dot(q,b.u), h=V.dot(q,b.v)
          const j=Math.round((Math.atan2(h,a)-b.phase)*b.count/turn)
          const angle=b.phase+turn*j/b.count
          const t=(a*cos(angle)+h*sin(angle))/.265
          const s=(h*cos(angle)-a*sin(angle))/.061
          const depth=1-((t-.52)*2)**2-s*s
          if(depth<=best) continue
          best=depth
          color=mix([14,39,29],[50,82,36],(.28+.47*t+.22*y+.13*s+.1*dab)*clamp(depth*3))
          normal=V.norm(V.mad(b.n,b.radial(angle+PI/2),s*.65))
        }
      } else if(kind==='leaf') {
        const {d,side,L,w,key}=item, q=V.sub(p,o)
        const t=clamp(V.dot(q,d)/L), s=V.dot(q,side)/w
        const rib=clamp(1-abs(s)*10), edge=clamp(s*s+((t-.56)*2.1)**2)
        const warm=.36*y+.41*rand(key+82)+.13*n[1]+.1*dab
        color=mix([19,59,33],mix([47,94,49],[168,189,65],warm),t*1.31)
        light*=(.97+.195*rib+.092*s-.24*edge**3+.018*sin(35*t-7*abs(s)))*(.73+.27*clamp(y*2.3))
        light*=.72+.28*clamp((t-.19)*4)
        if(item.back) light*=.71
        const roll=V.mad(V.mul(n,item.back?-1:1),side,.8*s+.055*grain)
        const bend=(t-.52)*1.21+(.09-item.lift)/L
        normal=V.norm(V.add(V.mul(normal,.37),V.mad(roll,d,bend)))
      } else {
        const q=V.sub(p,o), a=V.dot(q,u), b=V.dot(q,v), h=V.dot(q,n)
        const r=hypot(a,b)
        if(kind==='R') {
          color=mix([112,15,25],[241,64,39],.47+10*b+7*(h-.12))
          color=mix(color,[255,245,211],clamp(1.65-155*hypot(a+.014,b-.022))*clamp(50*(h-.128)))
          const stem=hypot(a,b-.031)
          color=mix(color,[91,32,21],clamp(1.5-230*stem)*clamp(100*(h-.13)))
          normal=V.norm(V.mad(q,n,-.117))
          roughness=.24
        } else {
          const cream=kind==='D'
          const angle=Math.atan2(b,a), petal=(angle-item.phase)*(cream?8:5)
          const crease=Math.cos(petal)
          color=mix([226,110,6],cream?[255,237,187]:[252,186,10],(r-.02)*33)
          if(!item.back && r<.029) {
            color=mix([181,83,6],[255,193,31],1.21-r*34+grain*.66)
            normal=V.norm(V.mad(q,n,-.132))
          } else if(!item.back) {
            const curl=V.mad(n,item.radial(angle+PI/2),-.42*sin(petal))
            normal=V.norm(V.mad(curl,item.radial(angle),(r-.077)*13))
            light*=.92-.11*crease-.09*clamp((.056-r)*50)
          } else light*=.79
          roughness=.59
        }
      }
      return {color:color.map(c=>clamp(c*light/255)**2.2),normal,roughness,metallic:0}
    }
    return mesh
  }
  return {id,name,seed:143,build:seed=>build(seed),model:(seed,opts={})=>build(seed,opts)}
}
