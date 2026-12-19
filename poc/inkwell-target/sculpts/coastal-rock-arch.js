module.exports = ({makeBuilder,makeSculpt,KIT:K})=>{
  const id='coastal-rock-arch', name='Shellwind Beach Sea Glass Arch'
  const {PI,sin,cos,min,max,abs}=Math
  const {V,noise3:N}=K
  const clamp=t=>max(0,min(1,t))
  const mix=(a,b,t)=>V.lerp(a,b,clamp(t))
  const ring=(n,fn)=>Array.from({length:n},(_,j)=>fn(j*2*PI/n))
  // The same fold runs through the rock, the painted beds and the moss.
  const fold=(x,z)=>.114*sin(1.27*x+.44*z)+.047*sin(2.8*x-1.2*z)+.092*z-.048*x

  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B))
    const points=[], faces=[], parts=[]
    const stone={material:0}
    function sweep(rows,part=stone) {
      const count=rows[0].length
      const tri=(a,b,c)=>{
        faces.push([a,b,c])
        parts.push(part)
      }
      let prev
      rows.forEach((row,i)=>{
        const ids=row.map(p=>points.push(p)-1)
        if(prev) for(let j=0;j<count;j++) {
          const k=(j+1)%count
          tri(prev[j],prev[k],ids[k])
          tri(prev[j],ids[k],ids[j])
        }
        if(!i||i===rows.length-1) {
          const c=points.push(V.mul(row.reduce(V.add,[0,0,0]),1/count))-1
          for(let j=0;j<count;j++) tri(c,ids[j],ids[(j+(i?1:-1)+count)%count])
        }
        prev=ids
      })
    }
    const bed=([x,y,z])=>[x,y+fold(x,z)*clamp(y/1.1),z]
    // Outer lip, inner lip, depth and drift of each section, from foot to foot.
    const span=[
      [-4.15,0,-1.95,0,1.22,0],[-4.24,.16,-1.9,.16,1.29,0],
      [-4.12,.44,-2.03,.44,1.17,0],[-4.08,.51,-2.1,.51,1.12,0],
      [-3.94,.58,-2.24,.58,.96,0],[-4,.65,-2.19,.65,1.08,0],
      [-4.04,.83,-2.21,.83,1.12,.02],[-3.88,1.17,-2.39,1.17,.91,.08],
      [-3.9,1.38,-2.38,1.38,.89,.1],[-4.1,1.56,-2.26,1.56,1.1,.12],
      [-4.13,1.7,-2.22,1.7,1.14,.12],[-4,1.8,-2.31,1.8,1.01,.12],
      [-3.94,1.89,-2.28,1.89,.99,.11],[-4.02,2,-2.21,2,1.14,.08],
      [-3.99,2.32,-2.14,2.24,1.12,.03],[-3.88,2.62,-1.93,2.49,1.04,0],
      [-3.8,2.76,-1.77,2.57,.96,-.03],[-3.93,2.87,-1.71,2.65,1.15,-.04],
      [-3.94,3.14,-1.57,2.84,1.18,-.06],[-3.74,3.51,-1.37,3.02,1.14,-.08],
      [-3.52,3.88,-1.14,3.18,1.03,-.1],[-3.33,4.05,-.95,3.24,.93,-.13],
      [-2.88,4.22,-.78,3.33,.99,-.14],[-2.36,4.33,-.64,3.42,1.05,-.17],
      [-1.92,4.4,-.48,3.45,.98,-.18],[-1.41,4.42,-.3,3.48,.85,-.2],
      [-.98,4.45,-.14,3.47,.79,-.21],[-.52,4.47,.08,3.46,.78,-.2],
      [-.12,4.51,.39,3.41,.8,-.16],[.26,4.47,.64,3.36,.83,-.12],
      [.67,4.33,.88,3.25,.87,-.05],[1.08,4.25,1.09,3.14,.95,0],
      [1.47,4.21,1.28,3.05,1,.03],[1.88,4.15,1.49,2.91,1.08,.05],
      [2.42,4.06,1.72,2.67,1.15,.1],[2.83,3.79,1.87,2.48,1.12,.14],
      [3.17,3.56,2,2.32,1.03,.16],[3.48,3.22,2.08,2.16,.99,.19],
      [3.66,2.97,2.13,2.04,1.02,.18],[3.73,2.78,2.12,1.94,1.08,.16],
      [3.61,2.5,2.24,1.83,.94,.14],[3.56,2.25,2.35,1.73,.88,.11],
      [3.71,2.07,2.39,1.57,.89,.07],[3.8,1.79,2.42,1.36,.94,.06],
      [3.86,1.58,2.37,1.18,.99,.03],[3.82,1.42,2.3,1.07,1.05,0],
      [3.72,1.24,2.35,.95,.91,-.01],[3.86,1.08,2.22,.86,1.1,-.03],
      [4.12,.86,2.09,.74,1.22,-.05],[4.18,.65,2.04,.6,1.23,-.06],
      [4.03,.56,2.18,.48,1.12,-.07],[4.17,.42,2.06,.37,1.23,-.07],
      [4.29,.13,1.94,.15,1.32,-.08],[4.26,0,1.98,0,1.3,-.08]
    ]
    S.box([0,3.85,0],[2.7,.42,.8],{r:[1,2,3]})
    sweep(span.map(([ox,oy,ix,iy,d,cz])=>ring(36,a=>{
      const s=sin(a), c=cos(a), scale=(abs(s)**3.7+abs(c)**3.7)**(-1/3.7)
      const flutes=.061*sin(5*a+oy)+.051*cos(9*a+iy*.8)-.16*max(0,cos(7*a+.63*oy))**8
      const t=.5+.5*s*scale*(1+flutes)
      const x=ox+(ix-ox)*t, y=oy+(iy-oy)*t
      const rib=.063*sin(10*y+.74*x)+.038*sin(17*y-1.4*x)
      const fissure=.17*max(0,cos(5*x-1.8*y+.54*sin(4*y)))**12
      return bed([x,y,cz+c*scale*(d*(1+flutes)+rib-fissure)])
    })))

    // Broken shelves with recessed bedding planes and soft caps of sea foam moss.
    function shelf(cx,cz,w,d,base,h,tilt,key,count,moss=0) {
      const layer=(profile,part)=>sweep(profile.map(([y,r])=>ring(count,a=>{
        const s=sin(a),c=cos(a)
        const scallop=.07*sin(3*a+key)+.045*cos(6*a-key)-.12*max(0,sin(5*a+.31*key+y*.72))**6
        const k=r*(1+scallop+.032*cos(8*a+4*y))/(abs(s)**4+abs(c)**4)**.25
        const x=w*(s*k+.12*(y-1)), z=d*c*k
        return bed([cx+x,base+y*(h+tilt*x+.052*sin(3*a+key)*r),cz+z])
      })),part)
      layer([[0,.98],[.12,1.04],[.49,.9],[.55,.96],[.59,.81],[.64,1],[.78,1.03],[.94,.98],[1,.8]],stone)
      if(moss) layer([[-.089,.78],[-.054,.99],[.046,1.01],[.128,.84],[.19,.52]]
        .map(([y,r])=>[1+y/h,r*moss]),{material:1})
    }
    shelf(-2.09,-.22,1.45,.94,3.82,1.11,-.09,4,22,.97)
    shelf(-3.72,.51,.83,.77,0,3.12,.31,2,24,.91)
    shelf(3.65,-.35,.81,.96,0,2.3,-.32,7,22,.89)
    shelf(2.49,.02,.88,.92,3.14,1.02,-.33,1,20,.72)
    shelf(-3.52,1.07,.73,.6,0,.69,.14,12,14)
    shelf(3.12,.96,.91,.62,0,.41,-.05,3,14)
    shelf(-4.28,-.34,.67,.89,0,1.12,.26,8,16)
    shelf(4.25,.22,.64,.75,0,.77,-.11,20,16)
    shelf(2.73,-1.05,.74,.44,0,.41,.04,11,14)

    // Low broken rims seat the glass in the tidal shelves.
    function rim(x,z,w,d,h) {
      sweep([[0,.93],[.21,1],[.52,.94],[.74,1],[.9,.84],[1,.6]].map(([y,r])=>
        ring(12,a=>{
          const radius=r*(1+.12*sin(4*a+x)+.08*cos(3*a+z))
          return bed([x+w*radius*sin(a),h*y*(1+.18*sin(3*a+x)),z+d*radius*cos(a)])
        })))
    }
    rim(-2.69,1.38,.63,.41,.34)
    rim(-3.57,-1.29,.73,.44,.33)
    rim(2.36,1.27,.44,.38,.27)

    function glass(x,y,z,size,side) {
      for(const [offset,depth,lean,h,r] of [
        [0,.08,.13,1,.168],[-.19,0,-.34,.72,.15],[.24,0,.42,.53,.123],[.02,.24,-.17,.49,.11]
      ]) {
        const a=[x+side*offset*size,y,z+depth*Math.sign(z)]
        const b=V.add(a,[side*lean*size,h*size,(offset ? .25 : .38)*size*Math.sign(z)])
        const axis=V.norm(V.sub(b,a)), u=V.norm(V.cross(axis,[0,0,1])), v=V.cross(axis,u)
        const start=points.length
        for(const t of [0,.76]) for(const p of ring(6,angle=>{
          const j=angle+h*4
          return V.mad(V.mad(V.lerp(a,b,t*(1+.09*cos(j*2))),u,r*size*cos(j)),v,r*size*sin(j))
        })) points.push(p)
        const tip=points.push(b)-1, root=points.push(a)-1
        for(let j=0;j<6;j++) {
          const l=start+j, k=start+(j+1)%6
          for(const f of [[root,k,l],[l,k,k+6],[l,k+6,l+6],[l+6,k+6,tip]]) {
            const [p,q,s]=f.map(i=>points[i])
            faces.push(f)
            parts.push({material:2,a,axis,length:V.dist(a,b),normal:V.norm(V.cross(V.sub(q,p),V.sub(s,p))),shade:cos(j*4+h)})
          }
        }
      }
    }
    glass(-2.73,.21,1.28,1.16,1)
    glass(2.83,.28,1.22,.96,-1)
    glass(2.91,.25,-1.21,.87,1)
    glass(-3.43,.18,-1.23,.94,-1)

    if(Math.abs(Math.min(...points.map(p=>p[1])))>=1e-3) throw Error('Arch must rest at y = 0')
    if(!options) {
      const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),
        uvs:points.flatMap(([x,y])=>[clamp(.5+x/11),clamp(y/6)]),
        materials:[{id:'stone',color:0xe4ba8c},{id:'moss',color:0x69bda1},{id:'glass',color:0x4bece8}],
        faceMaterials:parts.map(p=>p.material)})
      return B.finish({meshes:[mesh],cam:{target:[0,2.5,0],dist:20,pitch:.15,yaw:.32}})
    }
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces},fur:false,targetTriangles:options.targetTriangles})
    mesh.sampleSurface=(p,n,f)=>{
      const [x,y,z]=p, part=parts[f]
      const v=y-fold(x,z)*clamp(y/1.1), u=x+.72*z
      const wash=N(2*x,3*v,2*z)-.5, dab=N(11*x,14*y,11*z)-.5
      const grain=N(45*u,68*v,21*z)-.5
      let rgb, emission, roughness=.91, light=0
      if(part.material===2) {
        n=part.normal
        const t=clamp(V.dot(V.sub(p,part.a),part.axis)/part.length)
        const glow=clamp(t+.22*part.shade+.08*dab)
        rgb=mix([5,55,99],[28,201,188],glow*1.27)
        rgb=mix(rgb,[221,255,249],(t-.68)*3+.3*part.shade)
        emission=[.17*t**5,.39*glow**2,.44*glow**2]
        roughness=.14
      } else if(part.material===1) {
        const tuft=N(44*u,9*y,29*z)-.5
        rgb=mix([16,60,58],[101,176,139],.32+.44*n[1]+wash+.36*dab)
        rgb=mix(rgb,[183,213,142],(tuft+wash*.5+.36*dab-.15)*2)
        light=tuft*49+grain*23
      } else {
        const height=v+.055*sin(3*u+1.4*y)+.063*wash
        const stripe=N(.68*u,height*6,.7*z)-.5
        const stroke=N(5*u,47*height,3*z)-.5
        const line=sin(13*height+1.6*sin(4*height)+.18*dab+.43*sin(u*1.7))
        const seam=clamp((-line-.78)*5)
        rgb=mix([142,86,61],[224,201,165],.41+.16*line+stripe*.73+wash*.65+.31*n[1]+.059*y)
        rgb=mix(rgb,[97,54,43],.36*seam)
        rgb=mix([55,72,78],rgb,.19+y*.97)
        light=stroke*37+grain*17+dab*26
        const cleft=clamp((N(7*x-2.1*y,1.6*y,6*z)+.2*dab-.64)*5)
        light+=18*clamp((stroke+.15)*3)-cleft*35-13
        const salt=clamp((stripe+.58*wash+.21*dab+.27*n[1]-.06)*4)
        rgb=mix(rgb,[232,218,191],salt*.64*clamp(y-.32))
        n=V.norm([n[0]+.16*dab,n[1]+.21*stroke,n[2]+.14*grain])
      }
      const ao=(.73+.27*clamp(y*3))*(1-.22*clamp(-n[1]))
      return {color:rgb.map(c=>clamp((c+light)*ao/255)**2.2),normal:n,metallic:0,roughness,emission}
    }
    return mesh
  }
  return {id,name,seed:43,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
