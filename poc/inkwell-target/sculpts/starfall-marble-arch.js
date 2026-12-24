module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const id='starfall-marble-arch', name='Starfall Marble Arch'
  const {PI,sin,cos,abs,min,max,atan2}=Math
  const {V,noise3:N}=K
  const clamp=t=>min(1,max(0,t))
  const mix=(a,b,t)=>V.lerp(a,b,clamp(t))
  const range=(n,fn)=>Array.from({length:n},(_,j)=>fn(j))
  const ring=(n,fn)=>range(n,j=>fn(2*PI*j/n,j))
  const crystal=part=>['cyan','violet','prism'].includes(part)

  function model(seed,{targetTriangles=8200}={}) {
    const points=[], faces=[], parts=[]
    const point=p=>points.push(p)-1
    function sweep(part,rows) {
      const tri=(...ids)=>{faces.push(ids);parts.push(part)}
      const count=rows[0].length
      let last
      rows.forEach((row,i)=>{
        const ids=row.map(point)
        if(last) for(let j=0;j<count;j++) {
          const k=(j+1)%count
          tri(last[j],last[k],ids[k])
          tri(last[j],ids[k],ids[j])
        }
        if(!i||i===rows.length-1) {
          const c=point(V.mul(row.reduce(V.add,[0,0,0]),1/count))
          for(let j=0;j<count;j++) tri(c,ids[j],ids[(j+(i?1:-1)+count)%count])
        }
        last=ids
      })
    }

    const sides=[-1,1]
    for(const s of sides) {
      const x=4.02*s
      const step=(part,rows)=>sweep(part,rows.map(([y,w,d])=>
        [[-.7,1],[.7,1],[1,.72],[1,-.72],[.7,-1],[-.7,-1],[-1,-.72],[-1,.72]]
          .map(([u,v])=>[x+w*u,y,d*v])))
      const tier=(part,rows,n=16,offset=0)=>sweep(part,rows.map(([y,r])=>
        ring(n,a=>[x+s*offset+r*sin(a),y,1.32*r*cos(a)])))
      step('slate',[[0,.88,1.35],[.16,.88,1.35],[.24,.82,1.24],[.28,.8,1.19]])
      step('marble',[[.24,.8,1.18],[.32,.83,1.21],[.57,.83,1.21],[.66,.73,1.08]])
      step('gold',[[.37,.84,1.22],[.43,.84,1.22],[.46,.82,1.2]])
      tier('gold',[[.62,.73],[.72,.79],[.8,.79],[.88,.66]])
      sweep('flute',[[.79,.65,0],[1,.65,.098],[2.61,.59,.094],[2.8,.61,0]].map(([y,r,d])=>
        ring(48,(a,j)=>{
          const k=r-d*[1,.18,0,.18][j%4]
          return [x+k*sin(a),y,k*1.32*cos(a)]
        })))
      tier('gold',[[1.55,.62],[1.59,.67],[1.69,.67],[1.73,.62]])
      tier('gold',[[2.64,.59],[2.72,.68],[2.81,.68],[2.85,.61]])
      tier('marble',[[2.8,.62],[2.91,.66],[3.11,.79],[3.17,.8]])
      step('slate',[[3.1,.77,1.01],[3.19,.88,1.21],[3.36,.88,1.21],[3.4,.82,1.16]])
      step('gold',[[3.29,.89,1.22],[3.38,.89,1.22],[3.42,.83,1.15]])
      step('marble',[[3.4,.82,1.15],[3.49,.88,1.23],[3.57,.86,1.2],[3.67,.75,1.07]])
      // Octagonal lantern socket above the springing line.
      tier('slate',[[3.57,.61],[3.81,.64],[4.19,.51],[4.36,.55]],8,.24)
      tier('gold',[[4.17,.52],[4.29,.63],[4.42,.63],[4.52,.48],[4.63,.4]],8,.24)
      tier('prism',[[4.41,.25],[5.04,.46],[5.16,.44],[6.07,.015]],8,.24)
      for(let i=0;i<4;i++) {
        const a=i*PI/2
        sweep('gold',[[4.3,.51,.18],[4.64,.44,.156],[5.26,.4,.012]].map(([y,r,w])=>
          ring(4,b=>[x+.24*s+r*sin(a)+w*sin(a+b),y,1.32*(r*cos(a)+w*cos(a+b))])))
      }
    }

    // The radial courses share an inset slate bed along the whole barrel.
    const pitch=PI/13
    const arch=(i,r,z)=>[(3.27+1.38*r)*sin(i*pitch),3.5+(1.29+1.14*r)*cos(i*pitch),z]
    const barrel=(part,cut,rows)=>sweep(part,rows.map(([i,k,d])=>
      cut.map(([r,z])=>arch(i,.5+k*(r-.5),z*d))))
    barrel('slate',[[1,1],[0,1],[0,-1],[1,-1]],range(14,j=>[j-6.5,.89,.73]))
    const cut=[[1,.78],[.9,1],[.13,1],[0,.8],[0,-.8],[.13,-1],[.9,-1],[1,-.78]]
    for(let i=-6;i<=6;i++) {
      const d=.91+.07*(i/6)**2
      barrel(i%2?'marble':'ash',cut,[[-.495,.92],[-.425,1],[0,1],[.425,1],[.495,.92]]
        .map(([t,k])=>[i+t,k,k*d]))
    }
    for(const i of [-4.5,-2.5,-.5,.5,2.5,4.5])
      barrel('gold',cut,[[i-.1,1.01,1],[i,1.09,1.07],[i+.1,1.01,1]])
    for(const r of [.11,.91]) for(const f of sides)
      sweep('gold',range(27,j=>[[.054,.034],[0,.076],[-.054,.034],[-.054,-.085],[.054,-.085]]
        .map(([u,v])=>arch(f*(j-13)/2,r+u,f*(.923+.068*((j-13)/13)**2+v)))))

    sweep('slate',[[-1.091,.91],[-1.025,1],[-.88,.96],[-.6,.73],[.6,.73],
      [.88,.96],[1.025,1],[1.091,.91]].map(([z,r])=>
      ring(8,a=>[r*cos(a),5.56+.94*r*sin(a),z])))
    for(const f of sides) {
      const relief=(part,x,y,a,w,h,rows,n=4)=>sweep(part,rows.map(([z,k])=>
        ring(n,(b,j)=>{
          const ray=n===16?(j%2?.34:j%4?.63:1):1
          const u=w*k*ray*cos(b),v=f*h*k*ray*sin(b)
          return [x+u*cos(a)+v*sin(a),y+v*cos(a)-u*sin(a),f*z]
        })))
      for(let i=-5;i<=5;i++) if(i) {
        const [x,y,d]=arch(abs(i)===1?i*1.125:i,.51,.91+.07*(i/6)**2)
        const a=i*pitch
        const panel=(part,rows)=>sweep(part,rows.map(([z,w,h])=>
          [[-w,-h],[w,-h],[w,h],[-w,h]].map(([u,v])=>arch(i+u,.51+f*v,f*(d+z)))))
        panel('slate',[[-.12,.4,.3],[.052,.383,.293],[.061,.326,.231],[.026,.305,.21]])
        relief('gold',x,y,a,.235,.249,[[d,.92],[d+.091,1],[d+.13,.78]])
        relief(i%2?'violet':'cyan',x,y,a,.156,.17,[[d+.096,1],[d+.14,.97],[d+.218,.24]])
      }
      for(const s of sides) {
        const x=4.02*s
        relief('slate',x,1.64,0,.29,.57,[[.63,.85],[.89,1],[.96,.83]])
        relief('gold',x,1.64,0,.234,.478,[[.91,1],[.99,1],[1.04,.79]])
        relief('violet',x,1.64,0,.144,.265,[[1,.94],[1.06,1],[1.16,.17]])
        relief('gold',x,3.27,0,.31,.272,[[1.11,1],[1.24,1],[1.31,.68]])
        relief('cyan',x,3.27,0,.16,.138,[[1.28,1],[1.36,.17]])
      }
      relief('gold',0,5.81,0,.685,.69,[[1,.95],[1.14,1],[1.216,.8]],16)
      relief('prism',0,5.81,0,.252,.368,[[1.14,1],[1.24,.94],[1.35,.24]])
      // Taper the crescent from a broad keel to two upturned horns.
      sweep('gold',range(21,j=>{
        const a=f*(j-10)*.205, w=.018+.132*cos(a*.755)
        return [[-1,.032],[-.32,.115],[.67,.093],[1,.031],[.92,-.12],[-1,-.12]]
          .map(([u,v])=>{
            const r=.784+.076*cos(a)+u*w
            return [r*sin(a),5.79-r*cos(a),f*(1.146+v)]
          })
      }))
    }

    const width=max(...points.map(p=>p[0]))-min(...points.map(p=>p[0]))
    const clear=2*min(...points.filter(p=>p[1]<=3).map(p=>abs(p[0])))
    if(abs(min(...points.map(p=>p[1])))>=1e-4||clear<.6*width)
      throw Error('Starfall arch misses ground or blocks the passage')
    const adjacent=points.map(()=>[])
    const normals=faces.map(face=>{
      const [a,b,c]=face.map(i=>points[i])
      const cross=V.cross(V.sub(b,a),V.sub(c,a))
      if(!(V.len(cross)>1e-9)) throw Error('Invalid arch triangle')
      const n=V.norm(cross)
      for(const i of face) adjacent[i].push(n)
      return n
    })
    const cornerNormals=faces.map((face,f)=>face.map(i=>crystal(parts[f])?normals[f]:
      V.norm(adjacent[i].filter(n=>V.dot(n,normals[f])>.89).reduce(V.add))))
    const S=K.sculpt(makeSculpt(makeBuilder(seed)))
    S.box([0,5.3,0],[1,.2,.4],{r:[1,2,3]})
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces,cornerNormals},fur:false,targetTriangles})
    mesh.sampleSurface=([x,y,z],n,f)=>{
      const part=parts[f], u=abs(x)-4.02
      const wash=N(2*x,2*y,2*z)-.5, dab=N(16*x,13*y,17*z)-.5
      const grain=N(6*x,76*y+9*x+3*wash,6*z)-.5
      let rgb,emission,metallic=0,roughness=.79
      if(crystal(part)) {
        const h=abs(x)<1?(y-5.43)/.76:(y-4.41)/1.66
        const facet=.39*n[0]+.31*n[1]+.09*dab
        const t=part==='prism'?clamp(2*h-.57+facet):Number(part==='cyan')
        rgb=mix(mix([142,74,218],[216,152,255],.45+facet),
          mix([54,186,232],[158,246,255],.42+facet),t)
        const glow=clamp(.48+facet+.29*wash)
        emission=V.mul(mix([.12,.014,.26],[.012,.17,.28],t),.48+.92*glow)
        rgb=V.mul(rgb,.62+.22*glow)
        roughness=.2
      } else if(part==='gold') {
        const t=.39+.39*n[1]+.29*wash+.24*grain+.2*dab
        rgb=mix(mix([122,82,36],[212,164,66],t*1.8),[248,208,108],2*t-1)
        metallic=.62
        roughness=.38-.08*clamp(t+.22*dab)
      } else {
        const vein=clamp(1-abs(sin(7*y+3*x+2*z+2*wash+.15*dab))*8)
        const t=.34+.59*wash+.25*dab+.34*grain+.42*n[1]-.24*vein
        const slate=mix([52,62,92],[78,92,122],t)
        rgb=part==='slate'?slate:mix([126,142,168],[184,192,206],t+(part==='ash'?-.48:.07))
        if(part==='ash') rgb=mix(rgb,slate,.44)
        if(part==='flute') rgb=mix(rgb,slate,1.5*cos(12*atan2(u,z/1.32))-.08)
        rgb=V.mul(rgb,.83-.4*clamp(1-y*3)-.17*clamp(-n[1]))
        n=V.norm([n[0]+.07*dab,n[1]+.13*grain,n[2]+.07*wash])
      }
      return {color:rgb.map(c=>clamp(c/255)**2.2),normal:n,metallic,roughness,emission}
    }
    return mesh
  }
  function build(seed) {
    const {points,faces,cornerNormals,sampleSurface}=model(seed)
    const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),
      uvs:points.flatMap(([x,y])=>[.5+x/10,y/6.6]),materials:[{id,color:0xffffff}],
      cornerTints:faces.flatMap((face,f)=>face.flatMap((i,j)=>
        sampleSurface(points[i],cornerNormals[f][j],f).color.map(c=>c**(1/2.2))))})
    return makeBuilder(seed).finish({meshes:[mesh],cam:{target:[0,3.2,0],dist:23,pitch:.14,yaw:.31}})
  }
  return {id,name,seed:61,model,build}
}
