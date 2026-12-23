const {fade}=require('../sculpt-finish.js')
const {PI,sin,cos,abs,min,max,hypot}=Math
const clamp=t=>min(1,max(0,t))

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const id='amber-crystal-spire', name='Amber Gorge Sunspire'
  const {V,noise3:N}=K
  const mix=(a,b,t)=>V.lerp(a,b,clamp(t))
  function model(seed,{targetTriangles=7200}={}) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B))
    const points=[], faces=[], parts=[]
    const point=p=>points.push(p)-1
    function tri(part,...indices) {
      faces.push(indices)
      parts.push(part)
    }

    // Sandstone beds split along radial joints. Basalt rises through their inner edges.
    const bed=[[0,.94],[.12,1],[.41,.95],[.48,1],[.54,.82],[.61,.97],[.77,1],[.93,.89],[1,.72]]
    const column=[[0,1],[.51,.93],[.73,.99],[.86,.87],[.96,.81],[1,.65]]
    function rock(a,d,w,r,h,profile,count,basalt=false) {
      const part={basalt}, s=sin(a), c=cos(a)
      let prev
      for(const [t,scale] of profile) {
        const row=Array.from({length:count},(_,j)=>{
          const b=j*2*PI/count, u=sin(b), v=cos(b)
          const chip=.09*sin(3*b+a*7)+.06*cos(5*b-4*a)-.11*max(0,cos(4*b+2*t+a))**6
          const k=scale*(1+chip+.036*sin(9*t+3*b))/(u**4+v**4)**.25
          const across=w*(u*k+.22*t*sin(3*a)), out=d+r*(v*k-.17*t)
          const y=t*h*(1+.26*u*cos(5*a)-.18*v+.08*sin(3*b+a))
          return point([out*s+across*c,y,out*c-across*s])
        })
        const cap=!prev || t===1 ? point(V.mul(row.map(i=>points[i]).reduce(V.add),1/count)) : null
        row.forEach((p,j)=>{
          const k=(j+1)%count
          if(prev) {
            tri(part,prev[j],prev[k],row[k])
            tri(part,prev[j],row[k],p)
          }
          if(!prev) tri(part,cap,row[k],p)
          if(t===1) tri(part,cap,p,row[k])
        })
        prev=row
      }
    }
    rock(0,0,.82,.78,.71,column,24,true)
    for(let i=0;i<8;i++) {
      const a=i*PI/4+.13
      rock(a,.92,.44+.13*cos(3*a),.46+.08*sin(5*a),.44+.19*cos(3*a)+.08*sin(5*a),bed,16)
    }
    for(let i=0;i<9;i++) {
      const a=i*2*PI/9-.29
      rock(a,.81,.31,.37,.8+.13*cos(5*a),column,12,true)
    }
    for(let i=0;i<10;i++) {
      const a=i*PI/5-.2
      rock(a,1.21,.21+.09*sin(4*a),.22,.26+.16*cos(3*a),column,10,i%3===1)
    }
    for(const p of points) p[1]-=.25*max(0,p[1]-.8)
    for(const [axis,span] of [[0,2.98],[2,2.78]]) {
      const coords=points.map(p=>p[axis]), lo=min(...coords), hi=max(...coords)
      for(const p of points) p[axis]=span*((p[axis]-lo)/(hi-lo)-.5)
    }

    // Clip each corner of the hexagon. Separate vertex rows preserve hard facet normals.
    function prism(root,tip,r,phase,dark=false) {
      const axis=V.norm(V.sub(tip,root)), length=V.dist(root,tip)
      const u=V.norm(V.cross(axis,[0,0,1])), v=V.cross(axis,u)
      const ring=(h,width)=>Array.from({length:12},(_,j)=>{
        const a=phase+Math.floor(j/2)*PI/3+(j%2 ? .033 : -.033)
        const z=h ? length-r*(h+.29*cos(2*a+phase)+.21*sin(3*a)) : 0
        return V.mad(V.mad(V.mad(root,axis,z),u,r*width*cos(a)),v,r*width*sin(a))
      })
      const foot=ring(0,1), shoulder=ring(1.63,1), crown=ring(1.43,.92)
      for(let j=0;j<12;j++) {
        const k=(j+1)%12, bevel=j%2===0
        const a=phase+(j/2)*PI/3
        const side=V.add(V.mul(v,cos(a)),V.mul(u,-sin(a)))
        const shade=cos(4*a+phase)*.68+.32*sin(a*3)
        function facet(kind,...row) {
          const normal=V.norm(V.cross(V.sub(row[1],row[0]),V.sub(row[2],row[0])))
          const tag={normal,root,axis,length,r,side,shade,bevel,kind,dark,phase}
          const ids=row.map(point)
          tri(tag,ids[0],ids[1],ids[2])
          if(ids.length===4) tri(tag,ids[0],ids[2],ids[3])
        }
        facet('foot',root,foot[k],foot[j])
        facet('wall',foot[j],foot[k],shoulder[k],shoulder[j])
        facet('lip',shoulder[j],shoulder[k],crown[k],crown[j])
        facet('cap',crown[j],crown[k],tip)
      }
    }
    prism([-.13,.41,.03],[.32,4.26,-.14],.536,.18)
    function spray(a,d,reach,h,r,dark=false) {
      prism([d*sin(a),r<.2 ? .21 : .38,d*cos(a)],[reach*sin(a),h,reach*cos(a)],r,a*1.47,dark)
    }
    spray(-1.34,.36,1.2,3.06,.35)
    spray(.16,.41,1.21,2.29,.296)
    spray(1.28,.38,1.42,2.39,.316)
    spray(3.07,.38,1.24,2.87,.328)
    spray(4.01,.43,1.35,1.91,.25)
    spray(-.69,.56,1.39,2.07,.26,true)
    spray(.71,.56,1.42,1.64,.233,true)
    spray(2.13,.53,1.38,2.18,.24,true)
    spray(3.54,.59,1.37,1.52,.2,true)
    spray(4.35,.55,1.43,1.79,.237,true)
    for(const a of [-1.68,-.24,1.03,2.56]) {
      spray(a,.77,1.27,1.38+.11*cos(5*a),.158)
      spray(a+.18,.82,1.33,1.09,.116)
      spray(a-.17,.91,1.38,.94,.099)
    }

    if(faces.length>targetTriangles || min(...points.map(p=>p[1]))!==0)
      throw Error('Sunspire exceeds triangle budget or misses ground')
    S.box([0,.35,0],[.8,.35,.8],{r:[1,2,3]})
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces},fur:false})
    mesh.sampleSurface=(p,n,f)=>{
      const [x,y,z]=p, part=parts[f]
      const wash=N(4*x,5*y,4*z)-.5, dab=N(19*x,17*y,19*z)-.5, grain=N(74*x,86*y,74*z)-.5
      let rgb, emission, roughness=.89, metallic=0
      if(part.axis) {
        const {root,axis,length,r,side,shade,bevel,kind,dark,phase}=part
        n=part.normal
        const d=V.sub(p,root), t=clamp(V.dot(d,axis)/length), u=V.dot(d,side)/r
        const core=fade(.2,.58,t)*fade(.98,.62,t)*fade(.5,.04,abs(u))
        const stria=N(u*2,38*t+u*3,phase)-.5
        const crack=fade(.055,.006,abs(N(4*u,12*t,phase)-.47))*fade(.1,.31,dab)
        const edge=bevel ? 1 : fade(.41,.47,abs(u))
        const cap=kind==='cap' ? 1 : 0
        const glow=clamp(.81*t+.24*shade+.11*stria+.31*core+.13*crack)
        if(dark) {
          rgb=mix([24,20,30],[78,66,72],glow+.2*shade+.18*cap)
          rgb=mix(rgb,[246,175,93],edge*(.12+.58*t)+.11*crack+.12*cap*t)
          roughness=.2+.04*shade
          metallic=.24
        } else {
          const growth=abs(sin(33*t+1.6*abs(u+.1)+phase+.94*sin(t*16+shade)))
          const step=fade(.37,.04,growth)*fade(.29,.52,t)*fade(.8,.69,t)*fade(-.28,.22,wash)
          const ray=fade(.19,.02,abs(u+.29-.83*(t-.4)))*fade(.24,.62,t)*fade(.88,.69,t)
          const bubble=fade(.79,.94,N(13*x,11*y,13*z))*fade(.19,.53,t)
          const light=glow+.09*step+.14*crack+.16*ray+.48*bubble-.06*(1-t)
          rgb=mix([138,52,12],[236,146,26],light*1.28)
          rgb=mix(rgb,[255,232,144],(light-.74)*1.32+.47*edge+.35*t**14+.18*bubble)
          const lip=kind==='lip' ? .16+.08*shade : 0
          const e=.18*light**2+.28*core+.28*edge*t+.06*step+.26*bubble+lip
          emission=[e,e*(.16+.26*t),e*.036]
          roughness=.18+.04*shade
        }
      } else {
        const h=y+.065*sin(4*x+z)+.03*sin(8*z-2*x)+.04*wash
        const stroke=N(4*x,h*39,5*z)-.5
        const line=sin(28*h+sin(9*h)+.3*dab)
        const light=clamp(.34+.36*n[1]+.21*line+.46*wash+.35*stroke)
        rgb=part.basalt?mix([31,24,32],[90,72,67],light):mix([168,78,46],[218,158,102],light)
        const bounce=fade(1.26,.65,hypot(x,z))*fade(.35,.92,y)
        rgb=mix(rgb,[255,143,48],bounce*(.39+.24*n[1]))
        const cleft=fade(.58,.77,N(8*x-y,2*y,7*z)+.17*dab)
        const ao=(.56+.44*fade(0,.39,y))*(.84+.13*n[1]+.23*dab+.14*grain-.26*fade(-.75,-1,line)-.28*cleft)
        rgb=rgb.map(c=>c*ao)
        n=V.norm([n[0]+.18*dab,n[1]+.24*stroke,n[2]+.19*grain])
      }
      return {color:rgb.map(c=>clamp(c/255)**2.2),normal:n,roughness,metallic,emission}
    }
    return mesh
  }
  function build(seed) {
    const {points,faces,sampleSurface}=model(seed)
    const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),uvs:points.flatMap(()=>[0,0]),
      materials:[{id,color:0xffffff}],cornerTints:faces.flatMap((row,f)=>row.flatMap(i=>
        sampleSurface(points[i],[0,1,0],f).color.map(c=>c**(1/2.2))))})
    return makeBuilder(seed).finish({meshes:[mesh],cam:{target:[0,2.13,0],dist:10,pitch:.14,yaw:.35}})
  }
  return {id,name,seed:43,model,build}
}
