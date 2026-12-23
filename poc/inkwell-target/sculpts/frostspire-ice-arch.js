module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const id='frostspire-ice-arch', name='Frostspire Ice Arch'
  const {PI,abs,sin,cos,max,min,sign}=Math
  const {V,noise3:N}=K
  const clamp=t=>max(0,min(1,t))
  const mix=(a,b,t)=>V.lerp(a,b,clamp(t))
  const ring=(count,fn)=>Array.from({length:count},(_,j)=>fn(j*2*PI/count,j))
  const fault=(y,s)=>.072*sin(4*y+s)+.048*sin(8*y-s)

  function model(seed,{targetTriangles=8000}={}) {
    const points=[], faces=[], parts=[]
    const point=p=>points.push(p)-1
    function sweep(rows,part) {
      const count=rows[0].length
      const tri=(...ids)=>{faces.push(ids);parts.push(part)}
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

    function outcrop(x,z,w,d,h,key,count,basalt) {
      const layer=(profile,part)=>sweep(profile.map(([t,r])=>ring(count,a=>{
        const flute=.08*sin(3*a+key)+.064*cos(5*a-key)-.09*max(0,sin(7*a+key+t))**4
        const k=r*(1+flute)/(sin(a)**4+cos(a)**4)**.25
        const u=k*sin(a), v=k*cos(a)
        return [x+w*(u-.17*t*sign(x)),t*(h-.18*u*w*sign(x)+.047*sin(3*a+key)),z+d*v]
      })),part)
      layer([[0,.98],[.21,1],[.56,.88],[.62,.96],[.67,.8],[.73,.94],[.92,.86],[1,.7]],
        basalt?'basalt':'slate')
      layer([[-.1,.71],[-.039,.87],[.071,.75],[.14,.48]].map(([dy,r])=>[1+dy/h,r]),'snow')
    }

    const courses=[[0,1],[.25,1],[.65,.93],[.72,.97],[.82,.96],[.91,.8],
      [1.39,.82],[1.48,.86],[1.54,.78],[1.61,.85],[2.1,.83],[2.2,.88],
      [2.27,.8],[2.33,.87],[2.77,.88],[2.87,.93],[2.96,.85],[3.09,.99],
      [3.28,1],[3.37,.93],[3.47,.99],[3.69,.92]]
    for(const s of [-1,1]) {
      // Cut a channel on both faces. The ice follows the offsets of each course.
      const pier=courses.map(([y,r])=>ring(20,(a,j)=>{
        const u=sin(a),v=cos(a),k=r/(u**6+v**6)**(1/6)
        const x=4.06+.74*u*k+fault(y,s)*v**6
        const z=1.12*v*k*(1+.035*sin(5*a+y+s)-(j%10===0?.175:0))
        return [s*x,y+.035*sin(3*a+s)*sin(y),s*z]
      }))
      sweep(pier,'slate')
      for(const f of [-1,1]) {
        const path=pier.slice(4,18).map(row=>row[f===s?0:10])
        sweep(path.map(([x,y,z],j)=>ring(4,a=>{
          const w=.015+(.115+.027*cos(j*4))*sin(PI*j/(path.length-1))
          return [x+w*sin(a),y,z+f*.053+.126*cos(a)]
        })),'vein')
        outcrop(4.72*s,.62*f,.45,.59,2.34+.54*f*s,3*s+f,12,true)
        outcrop(4.2*s,1.13*f,.56,.39,.67+.11*s*f,6*s-f,10,false)
      }
    }

    // The inner and outer ellipses share radial joints. Recess the dark mortar.
    const arch=(a,r,z)=>[(3.35+1.22*r)*sin(a),3.45+(1.26+1.16*r)*cos(a),z]
    const cut=[[1,.79],[.91,.98],[.77,1],[.18,1],[.07,.94],
      [0,.78],[0,-.78],[.07,-.94],[.18,-1],[.77,-1],[.91,-.98],[1,-.79]]
    const step=PI/13
    sweep(Array.from({length:14},(_,j)=>[[.93,.78],[.07,.78],[.07,-.78],[.93,-.78]]
      .map(([r,z])=>arch((j-6.5)*step,r,z))),'basalt')
    for(let i=-6;i<=6;i++) {
      const depth=.89+.036*cos(i*4)+.17*(i/6)**2
      sweep([[-.495,.9],[-.41,1],[0,1.012],[.41,1],[.495,.9]].map(([t,k])=>
        cut.map(([r,z])=>arch((i+t)*step,.5+(r-.5)*k,z*depth*k))),i%2?'granite':'frost')
    }
    for(const i of [-4.5,-1.5,1.5,4.5]) {
      const depth=.96+.162*(i/6)**2
      sweep([[-.095,.95],[0,1],[.095,.95]].map(([t,k])=>cut.map(([r,z])=>
        arch((i+t)*step,.5+(r-.5)*1.065,z*depth*k))),'brass')
    }
    sweep(Array.from({length:33},(_,j)=>ring(10,b=>{
      const a=(j-16)*.066
      const puff=.195+.056*sin(5*a+b)+.055*cos(16*a-b)
      return arch(a,1.02+puff*cos(b), (1.02+.075*sin(9*a+b))*sin(b))
    })),'snow')

    // Brass compass rose and a cut aurora jewel, visible from either approach.
    for(const f of [-1,1]) {
      function crest(profile,count,part) {
        sweep(profile.map(([z,r])=>ring(count,(a,j)=>{
          const k=count===16 ? (j%2?.4:j%4?.66:1) : 1
          return [r*k*cos(a),5.31+f*1.12*r*k*sin(a),f*z]
        })),part)
      }
      crest([[.78,.69],[.96,.82],[1.05,.75],[1.08,.57]],4,'basalt')
      crest([[.99,.72],[1.1,.83],[1.2,.54]],16,'brass')
      crest([[1.15,.28],[1.21,.26],[1.39,.044]],4,'jewel')
    }

    for(const s of [-1,1]) {
      const spires=[[4.02,0,.11,5.97+.24*s,.5],[4.29,-.18,.83,5.37-.22*s,.32],
        [3.86,.11,-.62,5.66-.18*s,.34],[4.18,.48,.54,5.26-.1*s,.32],
        [3.98,-.57,.07,5.29+.17*s,.29],[4.14,-.66,.52,4.87,.24],
        [3.99,.73,.01,4.86+.14*s,.25]]
      for(const [x,z,lean,top,r] of spires) {
        const base=3.63, phase=3*x+z
        sweep([[0,.87],[.57,1],[.73,.93],[1,.024]].map(([t,w])=>ring(6,a=>{
          const b=a+phase, u=t+.063*sin(2*b+z)*sin(t*PI)
          return [s*(x+lean*u)+r*w*sin(b),base+(top-base)*u,z*(1+.58*u)+r*w*cos(b)]
        })),{base,top})
      }
    }

    const extent=(axis,s)=>max(...points.map(p=>s*p[axis]))
    const left=extent(0,-1),right=extent(0,1),back=extent(2,-1),front=extent(2,1)
    for(const p of points) {
      const [x,,z]=p
      if(abs(x)>4.5) p[0]=sign(x)*(4.5+.7*(abs(x)-4.5)/((x<0?left:right)-4.5))
      p[2]=z*1.5/(z<0?back:front)
    }
    const width=extent(0,-1)+extent(0,1)
    if(abs(extent(1,-1))>1e-4||points.some(([x,y])=>y<=3.4&&abs(x)<.315*width))
      throw Error('Arch misses ground or blocks passage')

    const adjacent=points.map(()=>[])
    const normals=faces.map(face=>{
      const [a,b,c]=face.map(i=>points[i])
      const cross=V.cross(V.sub(b,a),V.sub(c,a))
      if(!(V.len(cross)>1e-9)) throw Error('Invalid arch triangle')
      const n=V.norm(cross)
      for(const i of face) adjacent[i].push(n)
      return n
    })
    const cornerNormals=faces.map((face,f)=>{
      const part=parts[f]
      if(part.top||part==='jewel'||part==='vein') return face.map(()=>normals[f])
      return face.map(i=>V.norm(adjacent[i]
        .filter(n=>V.dot(n,normals[f])>(part==='snow'?.45:.94)).reduce(V.add)))
    })
    const S=K.sculpt(makeSculpt(makeBuilder(seed)))
    S.box([0,5.3,0],[1,.2,.4],{r:[1,2,3]})
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces,cornerNormals},fur:false,targetTriangles})
    mesh.sampleSurface=([x,y,z],n,f)=>{
      const part=parts[f], u=x+.61*z
      const wash=N(2*x,3*y,2*z)-.5, dab=N(15*x,17*y,14*z)-.5
      const bed=y+.05*sin(2*u+y)+.067*wash
      const stroke=N(3*u,42*bed,3*z)-.5
      let rgb, emission, roughness=.87, metallic=0
      if(part.top||part==='vein'||part==='jewel') {
        const t=part.top?clamp((y-part.base)/(part.top-part.base)):.74
        const facet=.25*n[0]+.14*sin(5*n[2]+n[1])
        const light=clamp(t-.21+facet+.07*dab)
        rgb=mix([10,49,110],[47,160,223],light*1.65)
        rgb=mix(rgb,[86,248,240],light**2)
        rgb=mix(rgb,[225,252,255],(t-.85)*5+.58*facet+.32*n[1])
        const core=part.top?sin(PI*t)**2:1
        emission=[.012,.19,.21].map(c=>c*light*(.48+.88*core))
        roughness=.21
      } else if(part==='brass') {
        rgb=mix([155,86,34],[255,209,103],.55+.47*n[1]+.29*stroke+.22*wash)
        metallic=.6
        roughness=.35
      } else if(part==='snow') {
        rgb=mix([157,199,232],[234,244,252],.64+.53*n[1]+.28*wash+.12*dab)
      } else {
        const band=sin(17*bed+sin(5*bed)+.19*dab+.34*stroke)
        const strata=N(.8*u,8*bed,z)-.5
        const tint={basalt:-.38,slate:.24,granite:.49,frost:.78}[part]
        rgb=mix([68,86,108],[146,174,198],tint+.22*band+.62*strata+.39*wash+.33*n[1])
        const cleft=clamp((N(7*x+y,1.4*y,7*z)+.15*dab-.65)*6)
        const channel=part==='slate'?clamp((.28-abs(abs(x)-4.06-fault(y,sign(x))))*6)*clamp(abs(z)*2):0
        rgb=mix(rgb,[34,46,66],.3*cleft+.31*clamp((-band-.76)*5)+.72*channel+
          .65*clamp(-n[1])+.56*clamp(1-y*2)+(part==='basalt'?.44:0))
        rgb=mix(rgb,[234,244,252],(n[1]-.45)*2.8+.47*wash)
        rgb=rgb.map(c=>c+41*stroke+12*dab)
        n=V.norm([n[0]+.13*dab,n[1]+.19*stroke,n[2]+.13*wash])
      }
      return {color:rgb.map(c=>clamp(c/255)**2.2),normal:n,metallic,roughness,emission}
    }
    return mesh
  }
  function build(seed) {
    const {points,faces,cornerNormals,sampleSurface}=model(seed)
    const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),
      uvs:points.flatMap(([x,y])=>[.5+x/11,y/6.5]),materials:[{id,color:0xffffff}],
      cornerTints:faces.flatMap((face,f)=>face.flatMap((i,j)=>
        sampleSurface(points[i],cornerNormals[f][j],f).color.map(c=>c**(1/2.2))))})
    return makeBuilder(seed).finish({meshes:[mesh],cam:{target:[0,3.1,0],dist:24,pitch:.14,yaw:.31}})
  }
  return {id,name,seed:51,model,build}
}
