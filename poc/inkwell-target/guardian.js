// Shared Ink Studio export and brush functions for the two seven-joint rigs.
const {pow} = Math
function fade(a,b,x) {
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return t*t*(3-2*t)
}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)

// Remove isolated samples at pointed tips before spending the triangle budget.
function connectedSurface(mesh) {
  const parent=mesh.points.map((_,i)=>i)
  function root(i) {
    while(parent[i]!==i){
      parent[i]=parent[parent[i]]
      i=parent[i]
    }
    return i
  }
  for(const face of mesh.faces){
    const first=root(face[0])
    for(const i of face) parent[root(i)]=first
  }
  const counts=new Map()
  for(const i of parent){
    const key=root(i)
    counts.set(key,(counts.get(key)||0)+1)
  }
  const [main,size]=[...counts].sort((a,b)=>b[1]-a[1])[0]
  if(size<.99*parent.length) throw new Error('Disconnected sculpt part')
  const points=[],indices=parent.map((_,i)=>root(i)===main?points.push(mesh.points[i])-1:-1)
  const faces=mesh.faces.filter(f=>indices[f[0]]>=0).map(f=>f.map(i=>indices[i]))
  return {points,faces,closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K},spec,sculpt)=>{
  const {name,seed,bounds,resolution,triangles}=spec
  function build(seed,exportOptions) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const coat={r:[1,2,3,4]}
    const ball=(tag,p,r,k=.035)=>S.ball(p,r,coat,{tag,k,res:spec.res??.035})
    const sweep=(tag,p,r,end,k=.02)=>S.tube(p,r,end,coat,{tag,k,res:spec.res??.035})
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    function paint(c,n,brush,grain,emission,roughness) {
      const light=(.86+.115*n[1])*(1+brush)
      const color=c.map(v=>pow(Math.max(0,Math.min(1,v*light/255)),2.2))
      const d=grain*.085
      return {color,normal:K.V.norm([n[0]+d,n[1]-d,n[2]+d*.5]),
        roughness:roughness+.09*grain,metallic:0,emission}
    }
    const {sampleSurface,pose}=sculpt({ball,sweep,joint,fade,mix,paint,B})
    // Keep intersections away from grid corners to avoid vanishing triangles on narrow vines.
    let topology
    if(exportOptions){
      const {sdf:base}=S.modelSource().field
      const sdf=spec.carve ? (x,y,z)=>spec.carve(base(x,y,z),x,y,z) : base
      const field=spec.tetrahedra?(...p)=>{
        const d=sdf(...p)
        return d<0?Math.min(d,-.0002):Math.max(d,.0002)
      }:sdf
      topology=connectedSurface(K.model.fromSdf(field,{bounds,resolution,
        method:spec.tetrahedra?'tetrahedra':'auto'}))
    }
    const mesh=exportOptions && K.model.fromSculpt(S,{name,fur:false,resolution,bounds,topology,simplifyTopology:true,
      targetTriangles:exportOptions.targetTriangles??triangles})
    S.bake()
    const W=B.finish({cam:{target:[0,bounds.max[1]*.46,0],dist:bounds.max[1]*2.5,pitch:.13,yaw:.45}})
    for(const part in parts) parts[part].ids=tags[part]
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    mesh.sampleSurface=sampleSurface
    mesh.points=mesh.points.map(([x,y,z])=>[x,y<.027?0:y,z])
    const clips=[{name:'Idle',duration:3,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Discard generated cell bones and remap every frame to the part joints.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    model.meshes[0].weights=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(model.joints.length!==7 || model.meshes[0].weights.some(row=>row.some(([i])=>i<0)))
      throw new Error('Incomplete skin for '+name)
    return model
  }
  return {id:name.toLowerCase(),name,seed,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
