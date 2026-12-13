// Closed ring sweeps. Each triangle retains its paint region through the UV bake.
module.exports = ({KIT:K,makeBuilder,makeSculpt},seed) => {
  const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), V=K.V
  const points=[], faces=[], regions=[], bones=[]
  let bone='body'
  const clamp=t=>Math.min(1,Math.max(0,t))
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*clamp(t))
  const {sin,cos,PI}=Math
  function sweep(region,count,rows,place) {
    const vertex=p=>{bones.push(bone);return points.push(p)-1}
    const tri=(...indices)=>{faces.push(indices);regions.push(region)}
    let prev
    rows.forEach((row,i)=>{
      const ring=Array.from({length:count},(_,j)=>vertex(place(row,2*PI*j/count,i,j)))
      const cap=(!i||i===rows.length-1)&&vertex(ring.reduce((c,k)=>V.add(c,V.mul(points[k],1/count)),[0,0,0]))
      ring.forEach((p,j)=>{
        const k=(j+1)%count
        if(prev) {
          tri(prev[j],prev[k],p)
          tri(p,prev[k],ring[k])
        }
        if(!i) tri(cap,ring[k],p)
        if(i===rows.length-1) tri(cap,p,ring[k])
      })
      prev=ring
    })
  }
  function loft(region,count,rows,warp=p=>p) {
    sweep(region,count,rows,([y,w,d=w,x=0,z=0],a,i)=>warp([x+w*sin(a),y,z+d*cos(a)],a,i))
  }
  function oval(region,[x,y,z],[w,h,d],count=12,steps=6,warp) {
    loft(region,count,Array.from({length:steps},(_,i)=>{
      const a=PI*((i+.5)/steps-.5)
      return [y+h*sin(a),w*cos(a),d*cos(a),x,z]
    }),warp)
  }
  function stem(region,count,rows) {
    const path=rows.map(r=>r.slice(0,3))
    let u
    const frames=path.map((p,i)=>{
      const axis=V.norm(V.sub(path[i+1]||p,path[i-1]||p))
      const v=V.norm(V.cross(axis,u||(Math.abs(axis[0])>.9?[0,1,0]:[1,0,0])))
      u=V.cross(v,axis)
      return [u,v]
    })
    sweep(region,count,rows,([,,,r,d=r],a,i)=>V.mad(V.mad(path[i],frames[i][0],r*cos(a)),frames[i][1],d*sin(a)))
  }
  function finish(name,options,paint) {
    if(!options) return B.finish({meshes:[K.sceneMeshes.create({id:name,positions:points.flat(),indices:faces.flat(),
      uvs:points.flatMap(()=>[0,0]),materials:[{id:'clay',color:0xc89b70}]})]})
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces},fur:false,targetTriangles:options.targetTriangles})
    mesh.partTags=bones
    mesh.sampleSurface=(p,n,f)=>{
      const [x,y,z]=p
      const wash=B.n3(x*9,y*10,z*9)-.5
      const u=x+.36*z+.017*sin(y*13)+wash*.032
      const stroke=B.n3(u*42,y*13+z*5,z*37)-.5
      const grain=B.n3(u*112,y*47-x*22,z*86)-.5
      const [rgb,emission,ao=1,metallic=0,roughness=.81,texture=1]=paint(regions[f],p,n,wash,stroke,grain)
      const light=ao*(.88+.125*n[1]+texture*(.21*wash+.22*stroke+.13*grain))
      return {color:rgb.map(v=>clamp(v*light/255)**2.2),emission,metallic,roughness,
        normal:V.norm([n[0]+.09*texture*grain,n[1]+.08*texture*stroke,n[2]-.1*texture*grain])}
    }
    return mesh
  }
  return {B,S,V,sweep,loft,oval,stem,finish,clamp,mix,bind:name=>bone=name}
}
