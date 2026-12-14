const web = require('node:module').createRequire(require.resolve('../../../web/package.json'))
const { ShapeUtils, Vector2 } = web('three')
const { mix, fade } = require('../sculpt-finish.js')
const { sin, cos, PI, abs, min, max, hypot } = Math
const turn = 2*PI
const range = (n,fn) => Array.from({length:n},(_,i)=>fn(i))
const tile = (x,y,w,h) => (u,v) => [(x+5+(w-10)*u)/1024,(y+5+(h-10)*v)/1024]

module.exports = ({KIT:K,makeBuilder,makeSculpt}) => {
  const id='water-reeds', name='Marsh Reeds & Cattails', V=K.V
  function build(seed,options) {
    const B=makeBuilder(seed), points=[], faces=[], uvs=[], regions=[], roots=[], normals=[]
    const bed=.042
    function vertex(p,n) {
      normals.push(n)
      return points.push(p)-1
    }
    function tri(region,face,uv) {
      faces.push(face)
      uvs.push(uv)
      regions.push(region)
    }

    // One continuous strip per shoot, with the seam along the edge of the blade.
    function sweep(rows,tip,chart,region) {
      roots.push(rows[0])
      const n=rows[0].length
      rows.forEach((row,i)=>{
        const next=rows[i+1], part=region(i)
        row.forEach((a,j)=>{
          const k=(j+1)%n, b=row[k], u=j/n, v=(j+1)/n
          const l=chart(u,i), r=chart(v,i)
          if(next) {
            tri(part,[a,b,next[k]],[l,r,chart(v,i+1)])
            tri(part,[a,next[k],next[j]],[l,chart(v,i+1),chart(u,i+1)])
          } else tri(part,[a,b,tip],[l,r,chart(.5,i+1)])
        })
      })
    }

    // Bearing, tip X/Z/Y, arch, half width, roll, yellow pigment.
    const blades=[
      [-90,-.527,.038,.471,1.55,.066,-.84,.82],
      [-133,-.519,-.296,1.015,.29,.061,-.83,.57],
      [-175,-.124,-.51,1.172,.29,.058,-.48,.45],
      [144,.347,-.455,.39,.22,.065,.56,.41],
      [101,.526,-.1,.421,1.49,.067,.87,.63],
      [58,.529,.281,.98,.31,.066,-.65,.31],
      [18,.189,.365,.854,.32,.063,.25,.9],
      [-21,-.061,.51,.844,.19,.059,-.28,.26],
      [-55,-.336,.23,.46,.24,.067,.68,.29]
    ]
    const leafCoords=[]
    blades.forEach(([angle,x,z,h,arch,width,roll,warm],i)=>{
      const a=angle*PI/180, ox=.126*sin(a), oz=.126*cos(a)
      const dx=x-ox, dz=z-oz, side=V.norm([dz,0,-dx])
      const center=t=>[ox+dx*t*t,bed+(h-bed+arch*(1-t))*t,oz+dz*t*t]
      const tangent=t=>V.norm([2*dx*t,h-bed+arch*(1-2*t),2*dz*t])
      const rows=range(14,j=>{
        const t=1-(1-j/14)**1.22, p=center(t), axis=tangent(t)
        const twist=(a-Math.atan2(dx,dz))*(1-fade(.16,.72,t))+roll*fade(.15,.78,t)
        const u=V.add(V.mul(side,cos(twist)),V.mul(V.cross(axis,side),sin(twist)))
        const v=V.cross(axis,u)
        const w=(.033+(width-.033)*fade(.18,.52,t))*(1-.80*fade(.47,1.06,t))
        const d=(.022+.008*sin(PI*t))*(1-.83*fade(.4,1.04,t))
        return range(8,k=>{
          const s=cos(turn*k/8), r=sin(turn*k/8)
          const q=V.mad(V.mad(p,u,s*w),v,r*d+.009*s*s*sin(PI*t))
          const n=V.norm(V.mad(V.mul(u,.62*s),v,r))
          const index=vertex(q,n)
          leafCoords[index]=[t,s]
          return index
        })
      })
      const tip=vertex(center(1),tangent(1))
      leafCoords[tip]=[1,0]
      const uv=tile(i*113,0,113,528)
      const leaf={kind:'leaf',warm}
      sweep(rows,tip,(u,j)=>uv(.5+(u-.5)*(1-.75*fade(8,14,j)),j/14),()=>leaf)
    })

    // The culm, velvet spike and straw point share rings along the same bent axis.
    const stalks=[
      [-.042,.016,-.354,-.018,1.36,.385,.067],
      [0,-.039,.201,.027,1.55,.413,.069],
      [.044,-.004,.387,.049,1.305,.37,.066]
    ]
    stalks.forEach(([ox,oz,x,z,h,length,width],i)=>{
      const bottom=h-length-.094, top=h-.094
      const center=y=>{
        const t=(y-bed)/(h-bed), bend=t*(.32+.68*t)
        return [ox+(x-ox)*bend,y,oz+(z-oz)*bend]
      }
      const tangent=y=>V.norm(V.sub(center(y+.001),center(y-.001)))
      const profile=[
        ...range(7,j=>[bed+(bottom-bed)*j/6,.021-.005*j/6]),
        ...[[.005,.48],[.034,.75],[.089,.93],[.17,1],[.4,1.02],[.69,.99],
          [.828,.966],[.913,.88],[.968,.66],[.996,.39],[1,.225]].map(([t,r])=>[bottom+t*length,width*r]),
        [h-.014,.01]
      ]
      const rows=profile.map(([y,r],j)=>{
        const p=center(y), axis=j?tangent(y):[0,1,0]
        const v=V.norm(V.cross(axis,[1,0,0])), u=V.cross(v,axis)
        const [y0,r0]=profile[j-1]||profile[j], [y1,r1]=profile[j+1]||[h,0]
        return range(12,k=>{
          const a=turn*k/12, radial=V.mad(V.mul(u,cos(a)),v,sin(a))
          return vertex(V.mad(p,radial,r),V.norm(V.mad(radial,axis,(r0-r1)/(y1-y0))))
        })
      })
      const uv=tile(180*i,528,180,496)
      const chart=(u,j)=>uv(.5+(u-.5)*(.39+.61*fade(6,9,j)*fade(18,15,j)),
        j<7?.43*j/6:j<18?.45+.48*(profile[j][0]-bottom)/length:.98+.02*(j-18))
      sweep(rows,vertex(center(h),tangent(h)),chart,j=>({
        kind:j<6?'stem':j<17?'spike':'tip',bottom,top
      }))
    })

    const stones=[
      [-.184,.15,.111,.077,.116],[-.022,.219,.066,.047,.061],
      [.21,.106,.088,.066,.087],[.052,-.194,.091,.056,.079]
    ]
    stones.forEach(([x,z,w,d,h],i)=>{
      const rows=range(6,j=>{
        const a=-.54+2.11*j/6, y=bed+h*(sin(a)+sin(.54))/(1+sin(.54))
        return range(12,k=>{
          const b=turn*k/12, r=cos(a)*(1+.055*sin(3*b+i)+.031*cos(5*b))
          const dx=r*cos(b), dz=-r*sin(b)
          return vertex([x+w*(dx+.12*dz),y+.008*dx*j/6,z+d*dz],
            V.norm([dx/w,1.5*sin(a)/h,dz/d]))
        })
      })
      const uv=i===3?tile(880,666,144,144):tile(540+160*i,810,160,160)
      const stone={kind:'stone',h,i}
      sweep(rows,vertex([x,bed+h,z],[0,1,0]),(u,j)=>
        uv(.5+(.5-j/12)*cos(turn*u),.5+(.5-j/12)*sin(turn*u)),()=>stone)
    })

    // Cut sockets in the mud for all sixteen roots. Share each boundary with its sweep.
    const mud={kind:'mud'}, rim=range(3,j=>range(35,k=>{
      const a=turn*k/35, r=(1.11-.055*j)*(1+.046*sin(5*a)+.03*cos(7*a)+.015*sin(9*a))
      return vertex([.354*r*cos(a),[0,.021,bed][j],-.29*r*sin(a)],
        V.norm([cos(a),[0,.83,3][j],-sin(a)]))
    }))
    const disk=(uv,i)=>uv(.5+points[i][0]/.88,.5+(uv===back?1:-1)*points[i][2]/.74)
    const front=tile(540,528,340,282), back=tile(880,528,144,138)
    const upper=face=>tri(mud,face,face.map(i=>disk(front,i)))
    const project=row=>row.map(i=>new Vector2(points[i][0],-points[i][2]))
    const indices=[...rim[2],...roots.flat()]
    for(const face of ShapeUtils.triangulateShape(project(rim[2]),roots.map(project)))
      upper(face.map(i=>indices[i]))
    const foot=vertex([0,0,0],[0,-1,0])
    rim[0].forEach((a,j)=>{
      const k=(j+1)%rim[0].length
      for(let l=0;l<2;l++) {
        const row=rim[l], next=rim[l+1]
        upper([row[j],row[k],next[k]])
        upper([row[j],next[k],next[j]])
      }
      const face=[rim[0][k],a,foot]
      tri({kind:'sole'},face,face.map(i=>disk(back,i)))
    })

    const rotate=([x,y,z])=>[x*cos(.25)+z*sin(.25),y,z*cos(.25)-x*sin(.25)]
    const rotated=points.map(rotate)
    const scale=[1.05,1.55,.95].map((s,i)=>{
      const values=rotated.map(p=>p[i])
      return s/(max(...values)-min(...values))
    })
    const scaled=rotated.map(p=>p.map((x,i)=>x*scale[i]))
    if(faces.length!==(2*points.length-4) || faces.length>(options?.targetTriangles??4200))
      throw new Error(name+' has '+faces.length+' triangles and '+points.length+' vertices')
    if(!options) {
      const palette={mud:0x776237,sole:0x504124,leaf:0x749238,stem:0x7b963f,spike:0x91512d,tip:0xbb8645,stone:0x918e74}
      const mesh=K.sceneMeshes.create({id,positions:scaled.flat(),indices:faces.flat(),uvs:points.flatMap(()=>[0,0]),
        materials:Object.entries(palette).map(([id,color])=>({id,color})),
        faceMaterials:regions.map(r=>Object.keys(palette).indexOf(r.kind))})
      return B.finish({meshes:[mesh],cam:{target:[0,.775,0],dist:3.4,pitch:.12,yaw:.35}})
    }
    const S=K.sculpt(makeSculpt(B))
    S.ball([0,.5,0],[.5,.5,.5],[1,2,3])
    const mesh=K.model.fromSculpt(S,{name,topology:{points:scaled,faces},fur:false,targetTriangles:options.targetTriangles})
    Object.assign(mesh,{closed:true,uvs,bakeUVs:true})
    const smooth=normals.map(n=>V.norm(rotate(n).map((x,i)=>x/scale[i])))
    mesh.cornerNormals=faces.map((face,f)=>face.map(i=>{
      if(regions[f].kind==='sole') return [0,-1,0]
      if(regions[f]===mud && points[i][1]===bed) return [0,1,0]
      return smooth[i]
    }))

    // Interpolate blade coordinates on the bent surface so the veins follow the fold.
    mesh.sampleSurface=(p,normal,f)=>{
      const [x,y,z]=p, item=regions[f], {kind}=item
      const grain=B.n3(159*x,171*y,162*z)-.5, dab=B.n3(33*x,28*y,31*z)-.5
      let color, roughness=.72, light=1+.063*grain+.055*dab
      if(kind==='leaf') {
        const [a,b,c]=faces[f], ab=V.sub(scaled[b],scaled[a]), ac=V.sub(scaled[c],scaled[a])
        const n=V.cross(ab,ac), q=V.sub(p,scaled[a])
        const u=V.dot(n,V.cross(q,ac))/V.dot(n,n), v=V.dot(n,V.cross(ab,q))/V.dot(n,n)
        const [t,s]=leafCoords[a].map((k,i)=>k*(1-u-v)+u*leafCoords[b][i]+v*leafCoords[c][i])
        const sun=mix([55,96,46],[137,148,62],item.warm)
        color=mix([31,58,31],sun,.13+.87*fade(.01,1,t))
        light*=.9+.26*fade(.12,0,abs(s))+.105*s+.16*abs(s)**6+.021*sin(31*s+2*t)
        light*=.75+.25*fade(.04,.35,y)
        roughness=.6+.13*abs(s)
      } else if(kind==='stem') {
        color=mix([40,63,26],[102,120,54],fade(.22,.96,y))
        light*=.66+.34*fade(0,.052,item.bottom-y)
      } else if(kind==='spike') {
        color=mix([64,37,24],[103,65,42],.28+.62*fade(item.bottom,item.top,y)+.13*dab)
        light*=1+.117*grain
        roughness=.94
      } else if(kind==='tip') {
        color=mix([104,69,38],[153,114,61],fade(0,.094,y-item.top))
      } else {
        const moss=kind==='stone'? (y-bed)/item.h-.57+.19*sin(item.i*4)+.62*dab+.23*grain:
          .16*sin(24*x+17*z)+.68*dab+.23*grain-.065
        const earth=kind==='stone'?[124,120,107]:[127,102,62]
        color=mix(earth,[84,103,40],fade(-.11,.11,moss))
        light*=(.52+.48*fade(.017,.115,y))*(1+.23*dab+.13*grain)
        if(kind==='mud') light*=.68+.62*fade(.11,.31,hypot(x,z))
        roughness=.84
      }
      normal=V.norm(V.add(normal,[grain,dab,-grain].map(c=>c*(kind==='spike'?.14:.075))))
      return {color:color.map(c=>min(1,c*light/255)**2.2),normal,roughness,metallic:0}
    }
    return mesh
  }
  return {id,name,seed:79,build:seed=>build(seed),model:(seed,opts={})=>build(seed,opts)}
}
