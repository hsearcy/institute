const {fade,mix}=require('../sculpt-finish.js')
const {PI,sin,cos,atan2,hypot,min,max,abs,round}=Math
const turn=2*PI, clamp=t=>max(0,min(1,t))
const ring=(n,fn)=>Array.from({length:n},(_,i)=>fn(turn*i/n,i))

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const id='canyon-cactus-cluster', name='Cindersteppe Cactus Cluster', V=K.V
  function model(seed,{targetTriangles=6800}={}) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B))
    const points=[],faces=[],parts=[]
    const point=p=>points.push(p)-1
    function tri(part,a,b,c) {
      faces.push([a,b,c])
      parts.push(part)
    }
    function bridge(part,lo,hi,skip=()=>false) {
      lo.forEach((v,i)=>{
        if(skip(i)) return
        const j=(i+1)%lo.length
        tri(part,v,lo[j],hi[j])
        tri(part,v,hi[j],hi[i])
      })
      return hi
    }
    function fan(part,row,tip) {
      row.forEach((v,i)=>tri(part,v,row[(i+1)%row.length],tip))
    }
    function sweep(part,base,rows,tip) {
      fan(part,rows[0].slice().reverse(),point(base))
      let last=rows[0]
      for(const next of rows.slice(1)) last=bridge(part,last,next)
      fan(part,last,point(tip))
    }
    const flute=(a,n)=>1-.148*((1-cos(a*n))*.5)**2+.015*sin(3*a+1)
    const trunk={ribs:12,x:0,z:0,h:2.75,step:.196}
    const profile=[[.08,.215],[.32,.242],[.68,.269],[.79,.274],[.9,.278],[1.01,.282],
      [1.12,.286],[1.23,.29],[1.34,.293],[1.45,.296],[1.56,.299],[1.94,.31],[2.28,.323],
      [2.43,.324],[2.54,.307],[2.63,.26],[2.702,.177],[2.738,.09]]
    const arms=[{j:38,k:8,bend:.438,r:.212,h:2.29},{j:15,k:4,bend:.32,r:.186,h:1.72}]
    // Leave an opening for each elbow so the arms and stem share a continuous skin.
    const rows=profile.map(([y,w],k)=>ring(48,(a,j)=>{
      if(arms.some(o=>abs(k-o.k)<2 && abs(j-o.j)<6)) return
      const r=w*flute(a,12)
      return point([r*sin(a),y,r*cos(a)])
    }))
    fan(trunk,rows[0].slice().reverse(),point([0,.08,0]))
    rows.slice(1).forEach((row,i)=>bridge(trunk,rows[i],row,
      j=>arms.some(o=>i>=o.k-2 && i<o.k+2 && j>=o.j-6 && j<o.j+6)))
    fan(trunk,rows.at(-1),point([0,trunk.h,0]))

    for(const arm of arms) {
      const {j,k,bend,r,h}=arm, angle=j*turn/48, s=sin(angle), c=cos(angle)
      const foot=profile[k][0], reach=.38+bend, elbow=foot+bend
      Object.assign(arm,{ribs:8,step:.165,x:s*reach,z:c*reach,s,c,elbow})
      // Trace the shoulder from the bottom centre in the same order as the arm flutes.
      const lower=rows[k-2], upper=rows[k+2]
      let row=[
        ...lower.slice(j,j+7), ...rows.slice(k-1,k+2).map(row=>row[j+6]),
        ...upper.slice(j-6,j+7).reverse(), ...rows.slice(k-1,k+2).reverse().map(row=>row[j-6]),
        ...lower.slice(j-6,j)
      ]
      function section(d,y,b,w) {
        row=bridge(arm,row,ring(32,a=>{
          const radius=w*flute(a,8), u=radius*sin(a), v=radius*cos(a)
          return point([s*(d+v*sin(b))+c*u,y-v*cos(b),c*(d+v*sin(b))-s*u])
        }))
      }
      section(.38,foot,0,r*.94)
      for(let i=1;i<=6;i++) {
        const b=i*PI/12
        section(.38+bend*sin(b),elbow-bend*cos(b),b,r*(.94+.04*sin(b)))
      }
      for(const [y,w] of [[(elbow+h-r)/2,1],[h-r,1.045],[h-.64*r,.976],[h-.31*r,.78],[h-.09*r,.46]])
        section(reach,y,PI/2,r*w)
      fan(arm,row,point([arm.x,h,arm.z]))
    }

    function barrel(x,z,r,h,ribs) {
      const part={x,z,h,ribs,step:h*.16}
      const levels=ribs===12 ? [[0,.5],[.1,.73],[.24,.9],[.41,1],[.57,1.015],[.71,.951],
        [.82,.837],[.91,.643],[.973,.385],[.995,.174]]
        : [[0,.46],[.2,.832],[.47,1],[.68,.969],[.85,.78],[.96,.45],[.993,.21]]
      sweep(part,[x,.04,z],levels.map(([t,w])=>ring(ribs*4,a=>{
        const radius=r*w*flute(a,ribs)
        return point([x+radius*sin(a),.04+t*(h-.04),z+radius*cos(a)])
      })),[x,h,z])
    }
    barrel(.502,.409,.371,.77,12)
    barrel(-.633,.477,.207,.421,8)

    function flower(o,R,az,tilt,petals) {
      const u=[cos(az),0,-sin(az)], n=[sin(az)*sin(tilt),cos(tilt),cos(az)*sin(tilt)]
      const v=V.cross(n,u), part={o,R,n,u,v,petals}
      const at=(a,r,h)=>point(V.mad(V.mad(V.mad(o,u,R*r*cos(a)),v,R*r*sin(a)),n,R*h))
      const cup=ring(petals,a=>at(a+PI/petals,.29,-.17))
      const edge=ring(4*petals,(a,i)=>{
        const r=i%4===0?.384:(i%2?.887:1)*(1+.07*sin(3*a))
        return at(a,r,.09+r*(.43+.123*sin(3*a+az)))
      })
      const disc=ring(petals,a=>at(a+PI/petals,.282,.31))
      fan(part,cup.slice().reverse(),at(0,0,-.34))
      for(let i=0;i<petals;i++) {
        const j=(i+1)%petals
        const arc=edge.slice(i*4,i*4+4).concat(edge[j*4])
        for(let k=0;k<4;k++) {
          tri(part,cup[i],arc[k+1],arc[k])
          tri(part,disc[i],arc[k],arc[k+1])
        }
        tri(part,cup[i],cup[j],arc[4])
        tri(part,disc[i],arc[4],disc[j])
      }
      fan(part,disc,at(0,0,.519))
    }
    flower([.029,2.711,.122],.215,.25,.89,8)
    flower([arms[0].x-.036,2.249,arms[0].z+.094],.158,-.39,.93,7)
    for(const a of [.44,2.57,4.63])
      flower([.502+.143*sin(a),.748,.409+.143*cos(a)],.119+.012*cos(a),a,.81,6)

    function stone(x,z,w,d,h,key,kind) {
      const rock=kind==='rock', sand=kind==='sand'
      const levels=rock?[[0,1],[.23,1.04],[.42,.961],[.48,.836],[.55,.971],[.79,.944],[.96,.759],[1,.574]]
        :sand?[[0,1],[.34,.963],[.85,.77],[1,.56]]:[[0,.9],[.49,1],[.9,.64]]
      const part={kind,h,key}
      sweep(part,[x,0,z],levels.map(([t,r])=>ring(rock?10:sand?24:6,a=>{
        const b=a+key, scale=r*(1+.09*sin(3*a+key)+.071*cos(7*a+key+t))
        const u=scale*sin(b), v=scale*cos(b)
        const y=h*t*(1+.13*sin(key)*u-.084*v+.055*sin(4*a+key))
        return point([x+w*(u+.14*t*cos(key)),y,z+d*v])
      })),[x,h*1.013,z])
    }
    stone(0,0,1.026,.839,.139,.8,'sand')
    stone(-.554,-.144,.48,.404,.526,2,'rock')
    stone(.466,-.384,.424,.352,.379,4,'rock')
    stone(-.212,.507,.34,.288,.264,6,'rock')
    stone(.899,.046,.234,.268,.218,1,'rock')
    for(const [i,[x,z,r]] of [[-.932,.32,.13],[-.97,-.44,.166],[-.47,-.668,.19],[.12,-.8,.123],
      [.73,-.582,.16],[.962,.42,.117],[.63,.775,.094],[.113,.844,.139],[-.411,.81,.098],[-.736,.697,.078]].entries())
      stone(x,z,r,.82*r,.91*r,i+2,'gravel')

    for(const [x,z,h] of [[-.399,.278,.523],[.795,-.271,.465],[-.239,-.583,.432]]) {
      for(let i=0;i<3;i++) {
        const a=i*2.4+x, s=sin(a), c=cos(a), length=h*(1-.138*i)
        const leaf={kind:'leaf',length}
        function blade(t,u,v) {
          const d=h*(t*(.08+.134*i)+t*t*.14+v)
          return [x+d*s+h*u*c,.062+t*length+.003*i,z+d*c-h*u*s]
        }
        sweep(leaf,blade(0,0,0),[.08,.465,.72].map(t=>ring(4,b=>
          point(blade(t,.137*sin(b)*sin(PI*t),.054*cos(b))))),blade(1,0,0))
      }
    }
    if(faces.length>targetTriangles) throw Error(name+' has '+faces.length+' triangles')
    const origin=[0,1,2].map(i=>{
      const values=points.map(p=>p[i])
      return i===1?min(...values):(max(...values)+min(...values))/2
    })
    S.ball([0,1,0],[.3,1,.3],[1,2,3])
    const mesh=K.model.fromSculpt(S,{name,topology:{points:points.map(p=>V.sub(p,origin)),faces,closed:true},fur:false})
    // Preserve the sharp underside of the gravel and the folds at the petal rims.
    const adjacent=points.map(()=>[])
    const normals=faces.map(face=>{
      const [a,b,c]=face.map(i=>points[i])
      const n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)))
      for(const i of face) adjacent[i].push(n)
      return n
    })
    mesh.cornerNormals=faces.map((face,f)=>face.map(i=>
      V.norm(adjacent[i].filter(n=>V.dot(n,normals[f])>.24).reduce(V.add,[0,0,0]))))
    mesh.sampleSurface=(pos,normal,f)=>{
      const p=V.add(pos,origin), [x,y,z]=p, part=parts[f]
      const wash=B.n3(6*x,5*y,6*z)-.5, dab=B.n3(24*x,26*y,25*z)-.5, grain=B.n3(93*x,86*y,92*z)-.5
      let rgb, emission, roughness=.71, light=1+.161*wash+.159*dab+.092*grain
      if(part.ribs) {
        const {h,ribs,step,bend,elbow,s,c}=part
        let a=atan2(x-part.x,z-part.z), t=y
        if(bend) {
          const u=x*c-z*s, v=x*s+z*c-.38
          const b=atan2(max(0,v),max(0,elbow-y))
          a=atan2(u,v*sin(b)+(elbow-y)*cos(b)-bend)
          t=min(v,0)+bend*b+max(0,y-elbow)
        }
        const rib=a*ribs/turn, crest=cos(turn*rib)
        const sun=fade(h-4.3*step,h,y+step*wash)
        rgb=mix([28,72,62],mix([64,128,76],[112,168,84],sun),fade(-1,.78,crest))
        rgb=mix(rgb,[172,115,64],fade(.268,.119,y+.079*dab+.058*wash))
        const row=t/step+.48*(round(rib)%2)+.048*sin(7*a+t*5)
        const dot=hypot((rib-round(rib))*9,(row-round(row))*8)
        const tuft=fade(1.17,.62,dot+.19*grain)*fade(h,h-step*.54,y)*fade(.17,.34,y)
        rgb=mix(rgb,[255,225,146],tuft)
        light*=(.64+.36*fade(.11,.63,y))*(1-.26*fade(1.72,.93,dot)*(1-tuft))
        roughness=.74-.09*sun
      } else if(part.petals) {
        const q=V.sub(p,part.o), u=V.dot(q,part.u), v=V.dot(q,part.v)
        const r=hypot(u,v)/part.R, fold=cos(atan2(v,u)*part.petals)
        rgb=mix([238,108,42],[255,198,48],fade(.276,.62,r-.07*fold))
        const pollen=hypot(r-.185,.079*sin(4*atan2(v,u)))
        rgb=mix(rgb,[255,212,58],fade(.074,.029,pollen))
        rgb=mix(rgb,[255,232,118],fade(.52,.98,r-.088*fold))
        light*=.942-.119*fold*fade(.3,.47,r)
        emission=V.mul([.219,.033,.005],fade(.65,.16,r))
        roughness=.48
      } else if(part.kind==='leaf') {
        rgb=mix([19,76,66],[139,206,139],fade(.082,.082+part.length,y))
      } else {
        const {kind,h,key}=part
        const t=y/h, layer=t+.046*dab+.07*wash+.052*sin(6*x+key)
        const top=fade(.66,1.04,layer+.16*normal[1])
        if(kind==='rock') {
          rgb=mix([176,86,52],[224,158,104],top)
          rgb=mix(rgb,[96,46,36],.85*fade(.117,.018,abs(layer-.466)))
          light*=1+.058*sin(39*layer)+.04*sin(74*layer)+.112*fade(.059,0,abs(layer-.668))
        } else rgb=mix([150,74,36],[231,170,81],clamp(.43*t+.25*normal[1]+.44*wash+.22*dab))
        light*=.55+.38*fade(0,.53,t)
        roughness=.86
      }
      return {color:rgb.map(c=>clamp(c*light/255)**2.2),normal,roughness,metallic:0,emission}
    }
    return mesh
  }
  function build(seed) {
    const {points,faces,sampleSurface}=model(seed)
    const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),uvs:points.flatMap(()=>[0,0]),
      materials:[{id,color:0xffffff}],cornerTints:faces.flatMap((row,f)=>row.flatMap(i=>
        sampleSurface(points[i],[0,1,0],f).color.map(c=>c**(1/2.2))))})
    return makeBuilder(seed).finish({meshes:[mesh],cam:{target:[0,1.4,0],dist:6,pitch:.16,yaw:.35}})
  }
  return {id,name,seed:47,build,model}
}
