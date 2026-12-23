module.exports = ({makeBuilder,makeSculpt,KIT:K}) => {
  const id='terracotta-mesa-arch', name='Cindersteppe Basin Mesa Arch'
  const {PI,sin,cos,abs,min,max,sign}=Math
  const {V,noise3:N}=K
  const clamp=t=>max(0,min(1,t))
  const mix=(a,b,t)=>V.lerp(a,b,clamp(t))
  const ring=(n,fn)=>Array.from({length:n},(_,j)=>fn(2*PI*j/n,j))
  const dip=(x,z)=>.047*sin(1.61*x+.51*z)+.019*sin(3.8*x-z)+.031*z-.017*x
  const fault=(h,side)=>.135*sin(h*2+side)+.068*sin(h*5)

  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B))
    const points=[], faces=[], parts=[]
    function sweep(rows,part=0) {
      const count=rows[0].length
      const tri=(a,b,c)=>{faces.push([a,b,c]);parts.push(part)}
      let last
      rows.forEach((row,i)=>{
        const ids=row.map(p=>points.push(p)-1)
        if(last) for(let j=0;j<count;j++) {
          const k=(j+1)%count
          tri(last[j],last[k],ids[k])
          tri(last[j],ids[k],ids[j])
        }
        if(!i||i===rows.length-1) {
          const c=points.push(V.mul(row.reduce(V.add,[0,0,0]),1/count))-1
          for(let j=0;j<count;j++) tri(c,ids[j],ids[(j+(i?1:-1)+count)%count])
        }
        last=ids
      })
    }

    // A narrow inlay follows the cut in the sandstone, including the recessed beds.
    function seam(rows,j,side) {
      const path=rows.slice(2,16).map(row=>row[j])
      sweep(path.map(([x,y,z],i)=>{
        const w=.008+(.046+.015*sin(i*4))*sin(PI*i/13)
        return ring(4,a=>[x+w*sin(a),y,z+.086*cos(a)])
      }),1)
      const [x,y,z]=path[path[0][0]*side>0?9:5]
      for(const [dx,h,lean] of [[0,.46,.13],[-.09,.31,-.13],[.096,.23,.15]]) {
        sweep([[0,.076],[.69,.085],[1,.009]].map(([t,r])=>ring(5,a=>
          [x+dx+t*lean+r*sin(a),y-.05+t*h,z+side*(.02+t*.29)+r*cos(a)])),2)
      }
    }

    const pillar=[
      [0,1.06],[.18,1.08],[.53,.96],[.64,.89],[.72,.96],[.86,.94],
      [.96,.81],[1.14,.78],[1.48,.76],[1.63,.81],[1.69,.74],[1.76,.89],
      [1.9,.91],[2,.83],[2.28,.8],[2.57,.9],[2.64,.85],[2.71,.97],
      [2.86,.99],[3.13,1],[3.31,1.1],[3.42,.98],[3.54,1.16],[3.98,1.17]
    ]
    for(const side of [-1,1]) {
      const rows=pillar.map(([h,r])=>ring(28,(a,j)=>{
        const cut=j===0||j===14
        const rib=.059*cos(6*a+side)+.049*sin(9*a+h)+.047*cos(4*a+2*h)
        const k=r*(1+rib-(cut?.12:0))/(sin(a)**4+cos(a)**4)**.25
        const lean=fault(h,side)
        const x=side*(4.02-.21*clamp(h-2.9))+lean+.76*sin(a)*k
        const z=1.14*cos(a)*k+.083*side*sin(h)
        return [side*max(h<3?3.18:2.8,side*x),h+dip(x,z)*clamp(h),z]
      }))
      sweep(rows)
      seam(rows,0,1)
      seam(rows,14,-1)
    }

    // Vary the arch soffit separately from the nearly level cap rock.
    const stations=[-4.42,-4.33,-4.03,-3.78,-3.54,-3.33,-3.19,-3.04,-2.76,-2.65,
      -2.39,-2.21,-1.75,-1.61,-1.51,-1.18,-.81,-.48,-.17,.29,.52,.6,.73,1.11,
      1.46,1.86,2.13,2.39,2.63,2.78,2.92,3.1,3.26,3.52,3.88,4.17,4.31]
    const wall=[[0,.48],[.075,.79],[.17,.96],[.33,1],[.42,.92],[.47,.81],
      [.55,1.02],[.71,1.06],[.88,1.03],[.96,.95],[1,.74]]
    sweep(stations.map((x,i)=>{
      const u=abs(x-.09)
      const bottom=3.96-.049*u*u-.69*clamp((u-2.34)/1.09)**2+.061*sin(4*x)
      const top=4.66+.055*sin(x*1.4)-.054*x
      const d=.83+.29*clamp((u-1.4)/2)+.067*cos(3.9*x)
      function edge([t,r],s) {
        const split=[9,13,21,29].includes(i)?.22:0
        const z=s*(d*r-split+.045*sin(8*x+t*4+s)+.043*cos(3*x+s))+.1*sin(1.9*x)
        return [x,bottom+(top-bottom)*t+dip(x,z),z]
      }
      return [...wall.map(p=>edge(p,-1)),...wall.slice().reverse().map(p=>edge(p,1))]
    }))

    function mesa(cx,cz,w,d,base,h,tilt,key,count,profile) {
      sweep(profile.map(([t,r])=>ring(count,a=>{
        const flute=.059*sin(3*a+key)+.054*cos(7*a+key+t)-.16*max(0,sin(5*a+key))**8
        const k=r*(1+flute*(base?.64:1))/(sin(a)**6+cos(a)**6)**(1/6)
        const x=cx+w*(sin(a)*k+.12*(1-t)*cos(key)), z=cz+d*k*cos(a)
        const drift=(base?.21:1)*dip(x,z)+tilt*(x-cx)+.016*sin(4*a+key)
        return [x,base+h*t+drift*(base?1:t),z]
      })))
    }
    const ledge=[[0,.93],[.23,1],[.35,.96],[.41,.78],[.51,1.03],[.61,1.11],[.88,1.09],[.96,1.04],[1,.92]]
    const cap=[[0,.86],[.45,.95],[.52,1],[.56,.96],[.61,.8],[.68,.82],[.72,1.13],[.77,1.17],[.96,1.16],[1,1.09]]
    mesa(-2.87,.03,1.61,1.12,4.13,1.44,.005,3,26,cap)
    mesa(-.98,.1,1.36,.83,4.41,.61,-.019,7,20,ledge)
    mesa(3.31,-.06,1.07,1.06,4.01,.95,-.012,13,20,cap)
    for(const [x,z,w,d,h,key] of [
      [-4.57,.62,.48,.78,3.37,9],[-4.43,-.88,.51,.55,2.14,4],
      [4.54,-.61,.51,.74,2.85,6],[4.53,.86,.44,.51,1.81,11]
    ]) mesa(x,z,w,d,0,h,-sign(x)*.31,key,14,ledge)
    const rubble=[[0,1],[.29,1.04],[.85,.81],[1,.59]]
    for(const s of [-1,1]) for(const f of [-1,1]) {
      mesa(s*4.26,f*1.24,.47,.41,0,.66+.25*f*s,.44*s,6*s+f,8,rubble)
      mesa(s*4.91,f*.69,.29,.54,0,.46-.13*f*s,-.42*s,3*s-f,8,rubble)
      mesa(s*3.86,f*1.37,.21,.24,0,.22+.08*s,.22*f,8*s+f,7,rubble)
    }

    const extent=(axis,s=1)=>max(...points.map(p=>s*p[axis]))
    const left=extent(0,-1),right=extent(0),height=extent(1),back=extent(2,-1),front=extent(2)
    for(const p of points) {
      const [x,y,z]=p
      if(abs(x)>3.6) p[0]=sign(x)*(3.6+(abs(x)-3.6)*1.55/((x<0?left:right)-3.6))
      p[1]=y*5.6/height
      p[2]=z*1.6/(z<0?back:front)
      if(p[1]<=2.8&&abs(p[0])<3.15) throw Error('Obstructed passage')
    }
    if(!options) {
      const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),
        uvs:points.flatMap(([x,y])=>[.5+x/11,y/6]),
        materials:[{id:'sandstone',color:0xb25230},{id:'amber',color:0xffac23},{id:'quartz',color:0xffd768}],
        faceMaterials:parts})
      return B.finish({meshes:[mesh],cam:{target:[0,2.8,0],dist:24,pitch:.14,yaw:.31}})
    }
    S.box([0,4.3,0],[2,.2,.6],{r:[1,2,3]})
    // Smooth shallow chisel marks while keeping the shelf rims and crystal facets sharp.
    const adjacent=points.map(()=>[])
    const normals=faces.map(face=>{
      const [a,b,c]=face.map(i=>points[i])
      const n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)))
      for(const i of face) adjacent[i].push(n)
      return n
    })
    const cornerNormals=faces.map((face,f)=>face.map(i=>V.norm(adjacent[i]
      .filter(n=>V.dot(n,normals[f])>(parts[f]?.98:.69)).reduce(V.add))))
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces,cornerNormals},fur:false,targetTriangles:options.targetTriangles})
    mesh.sampleSurface=([x,y,z],n,f)=>{
      const v=y*height/5.6-dip(x,z), u=x+.69*z
      const wash=N(2*x,3*v,2*z)-.5, dab=N(13*x,16*y,12*z)-.5
      if(parts[f]) {
        const glint=clamp(.21+.42*n[1]+.32*n[0]+.4*dab+(parts[f]===2?.28:0))
        return {color:mix([.62,.14,.005],[1,.67,.14],glint),normal:n,metallic:0,roughness:.34,
          emission:[.09+.21*glint,.026+.11*glint,.006*glint]}
      }
      const bed=v+.025*sin(u*3+v)+.08*wash
      const stripe=N(.83*u,8*bed,.83*z)-.5, stroke=N(4*u,59*bed,4*z)-.5
      const band=sin(bed*12+1.3*sin(bed*3.9)+.34*sin(u*2)+.21*dab)
      const cleft=clamp((N(8*x+.64*sin(y*3),1.35*y,7*z)+.18*dab-.63)*6)
      const dust=clamp(-.24+.31*band+.66*stripe+.53*wash+.86*n[1])
      let rgb=mix([178,82,48],[206,108,62],.24+.47*band+stripe+.51*wash)
      const iron=clamp(.42-.57*band-.54*stripe+.22*sin(6*bed))
      rgb=mix(rgb,[137,45,28],.78*iron)
      rgb=mix(rgb,[234,184,126],dust)
      rgb=mix(rgb,[242,212,162],.67*clamp(n[1]+.62*stroke))
      const crack=abs(abs(x-fault(v,sign(x)))-4.02)
      const fissure=clamp((.26-crack)*5)*clamp((2.9-v)*3)*clamp(v*3)*clamp(abs(z)*3)
      const ao=.14+.46*cleft+.48*clamp((-band-.78)*5)+.63*clamp(-n[1])+.54*clamp(1-y*2)+.86*fissure
      rgb=mix(rgb,[92,42,34],ao)
      const light=37*stroke+19*dab+12*wash
      return {color:rgb.map(c=>clamp((c+light)/255)**2.2),metallic:0,roughness:.9+.1*wash,
        normal:V.norm([n[0]+.14*dab,n[1]+.21*stroke,n[2]+.14*wash])}
    }
    return mesh
  }
  return {id,name,seed:47,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
