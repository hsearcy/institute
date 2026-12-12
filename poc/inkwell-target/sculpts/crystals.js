module.exports = ({makeBuilder,makeSculpt,KIT:K})=>{
  const {PI,sin,cos,max,min,abs}=Math
  const N=K.noise3, V=K.V, clamp=t=>min(1,max(0,t))
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*clamp(t))
  // Root, tip and radius for each growth axis.
  const crystals=[
    [[-.04,.14,-.06],[.074,1.35,-.12],.203],
    [[-.21,.11,0],[-.54,.96,.09],.149],
    [[.2,.12,-.04],[.55,.85,.02],.151],
    [[.03,.13,.16],[-.11,.74,.38],.122],
    [[-.19,.12,-.15],[-.34,.65,-.42],.117],
    [[-.3,.1,.14],[-.43,.46,.33],.075],
    [[.23,.1,.16],[.39,.51,.32],.089]
  ]
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B))
    const rock=(p,r)=>S.box(p,r,[1,2,3],{rd:.044,res:.028,k:.012,g:1})
    rock([0,.09,0],[.4,.11,.29])
    for(let j=0;j<11;j++){
      const a=j*2*PI/11
      rock([.41*sin(a),.065,.299*cos(a)],[.115+.028*sin(j*5),.112+.063*cos(4*a),.102])
    }
    if(!options) {
      for(const [a,b,r] of crystals) S.tube([a,b],r,.02,[4,5,6],{res:.04})
      S.bake()
      return B.finish()
    }
    const mesh=K.model.fromSculpt(S,{name:'Amethyst',fur:false,resolution:.026,
      bounds:{min:[-.64,-.16,-.5],max:[.64,.31,.5]},targetTriangles:(options.targetTriangles??3500)-252})
    mesh.points=mesh.points.map(p=>p.slice())
    mesh.faces=mesh.faces.slice()
    const {points,faces,faceMaterials,partTags}=mesh
    for(const p of points) {
      const [x,y,z]=p
      p[0]+=.036*sin(z*22+3*y)+.1*y
      p[2]+=.029*cos(21*x-5*y)
      p[1]=max(0,y*(1+.23*sin(17*x+13*z)+.13*cos(z*28)))
    }
    const facets=[]
    crystals.forEach(([a,b,r],i)=>{
      const axis=V.norm(V.sub(b,a)), u=V.norm(V.cross(axis,[0,0,1])), v=V.cross(axis,u)
      const at=t=>V.lerp(a,b,t)
      const vertex=p=>{partTags.push('gem');return points.push(p)-1}
      let prev=[vertex(a)]
      for(const [height,width] of [[.02,.71],[.3,.96],[.78,1],[1,0]]) {
        const ring=width?Array.from({length:6},(_,j)=>{
          const angle=i*1.74+j*PI/3
          const t=height+(height===.78?.06*cos(angle*2+i):0)
          return vertex(V.mad(V.mad(at(t),u,r*width*cos(angle)),v,r*width*sin(angle)))
        }):[vertex(b)]
        for(let j=0;j<6;j++) {
          const k=(j+1)%6
          function tri(...ids) {
            const [p,q,s]=ids.map(id=>points[id])
            const normal=V.norm(V.cross(V.sub(q,p),V.sub(s,p)))
            facets[faces.length]={normal,a,axis,length:V.dist(a,b),u,v,r,angle:i*1.74+(j+.5)*PI/3,shade:N(i,j,1)}
            faces.push(ids)
            faceMaterials.push(0)
          }
          if(prev.length>1) tri(prev[j],prev[k],ring[k]??ring[0])
          if(ring.length>1) tri(prev[j]??prev[0],ring[k],ring[j])
        }
        prev=ring
      }
    })
    for(const p of points) p[0]*=.95
    mesh.sampleSurface=(p,n,f)=>{
      const [x,y,z]=p, facet=facets[f]
      const grain=N(43*x,52*y,43*z)
      let rgb, emission, roughness=.88
      if(facet) {
        const {normal,a,axis,length,u,v,r,angle,shade}=facet
        n=normal
        const d=V.sub([x/.95,y,z],a), t=V.dot(d,axis)/length
        const side=abs(V.dot(d,v)*cos(angle)-V.dot(d,u)*sin(angle))/r
        const edge=clamp((side-.433)*19)
        const vein=N(side*6,t*26+side*5,angle)
        const core=clamp(1-abs(t-.58)*3.3)
        const glow=clamp(.29*core+.65*t+.79*(shade-.5)+.19*(vein-.5))
        rgb=mix([30,10,65],[145,48,231],glow)
        rgb=mix(rgb,[239,204,255],(t-.79)*3.9+.55*(shade-.42)+edge*.45)
        const e=glow*(.12+.36*core)+edge*.17
        emission=[e*.41+t**11*.39,e*.045+t**11*.21,e+t**6*.54]
        roughness=.16+.12*shade
      } else {
        const light=clamp(y*3.6+.2*n[1]+.25*(grain-.5))
        rgb=mix([23,19,34],[87,83,112],light)
        rgb=mix(rgb,[96,110,50],(N(x*11,y*13,z*11)+.34*grain-.61)*4*light)
      }
      return {color:rgb.map(c=>clamp(c/255)**2.2),normal:n,metallic:0,roughness,emission}
    }
    return mesh
  }
  return {id:'crystals',name:'Amethyst',seed:28,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
