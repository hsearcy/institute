module.exports = ({makeBuilder, KIT:K}) => {
  const id='pine-tree', name='Evergreen Pine'
  const {sin,cos,PI,abs,max,min,floor}=Math, tau=2*PI
  const clamp=t=>max(0,min(1,t))
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*clamp(t))
  const count=80, V=K.V
  // Radius, skirt height, frond count, phase in ring steps, inner radius.
  const tiers=[
    [2.14,1.59,20,1,1.31],
    [1.9,2.72,16,3,1.06],
    [1.56,3.72,16,0,.76],
    [1.17,4.64,10,5,.51],
    [.84,5.38,10,1,.063]
  ]
  function build(seed,options) {
    const B=makeBuilder(seed), points=[], faces=[], uvs=[], paint=[]
    const noise=(x,y,z)=>B.n3(x,y,z)-.5
    const uv=(x,y)=>[x/1024,y/1024]
    let prev
    // Each strip shares its first ring with the previous strip. Only UVs split at the seam.
    function ring(point,tier,x,width,y0,y1,v0,v1) {
      const row=Array.from({length:count},(_,j)=>points.push(point(tau*j/count,j))-1)
      if(prev) row.forEach((p,j)=>{
        const k=(j+1)%count, u=x+width*j/count, w=x+width*(j+1)/count
        function triangle(a,b,c,tex,from,to) {
          faces.push([a,b,c])
          uvs.push(tex)
          // Project the sample onto the triangle altitude to follow the sweep through the rolled lip.
          const edge=V.norm(V.sub(points[b],points[a])), h=V.sub(points[c],points[a])
          const axis=V.sub(h,V.mul(edge,V.dot(h,edge)))
          paint.push({tier,from,axis:V.mul(axis,(to-from)/V.dot(axis,axis))})
        }
        triangle(prev[j],prev[k],p,[uv(u,y0),uv(w,y0),uv(u,y1)],v0,v1)
        triangle(row[k],p,prev[k],[uv(w,y1),uv(u,y1),uv(w,y0)],v1,v0)
      })
      prev=row
    }
    function cap(top) {
      const center=points.push(top?[.047,6.8,0]:[0,0,0])-1
      const tex=i=>top ? uv(948+550*(points[i][0]-.047),974-550*points[i][2])
        : uv(948+90*points[i][0],866+90*points[i][2])
      prev.forEach((p,j)=>{
        const q=prev[(j+1)%count], face=top?[center,p,q]:[center,q,p]
        faces.push(face)
        uvs.push(face.map(tex))
        paint.push({tier:top?4:-1,from:1})
      })
    }
    const trunk=[[0,.42,.32,805],[.09,.406,.21,826],[.29,.378,.057,864],[1.66,.308,.008,1018]]
    trunk.forEach(([y,r,flare,v],i)=>{
      ring(a=>{
        const root=(.5+.5*cos(5*a-1.37+.4*sin(3*a)+y))**3
        const d=r+flare*root+.014*sin(9*a+y*2)+.008*sin(14*a-y*3)
        return [d*sin(a),y,d*cos(a)]
      },-1,582,285,trunk[i-1]?.[3],v,0,0)
      if(!i) cap(false)
    })
    tiers.forEach(([radius,base,lobes,phase,neck],i)=>{
      const top=i===4, height=top?1.376:tiers[i+1][1]-base+.025
      const scale=1-.097*i, span=radius-neck
      const y0=i*200+5, width=[1014,1014,965,804,565][i]
      // Underside, rolled edge, then a concave sweep back up to the next skirt.
      const profile=[
        [0,0,0,0],
        [radius-.15*scale,-.083,.93,.14],
        [radius,.015,1,.22],
        [radius-.077*scale,.066,.94,.31],
        [radius-span*.51,height*(top?.29:.25),.63,.54],
        [radius-span*.81,height*.64,.26,.79],
        [neck,height,0,1]
      ]
      for(let k=1;k<profile.length;k++) {
        const [r,h,fold,v]=profile[k], last=profile[k-1][3]
        ring((a,j)=>{
          const u=(j+phase)*lobes/count
          const tip=sin(PI*(u-floor(u)))**.48
          const wave=.052*sin(a*7+i*4)+.041*cos(3*a-i)+.037*sin(11*a+i)
          // Shorter sprays sit in the valleys between the long fronds.
          const spray=k===4 ? scale*(1-tip)*(.083+.042*sin(9*a+i)) : 0
          const d=r+scale*fold*(.165*(tip-1)-.28*wave)+spray
          const y=base+h+scale*fold*(.183*(1-tip)+wave)-spray
          const angle=a+fold*(.036*sin(5*a+i*2)+.019*cos(a*9-i))
          return [d*sin(angle)+(top?.047*v*v:0),y,d*cos(angle)]
        },i,5,width,y0+188*last,y0+188*v,last,v)
      }
    })
    cap(true)
    if(!options) {
      const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),uvs:points.flatMap(()=>[0,0]),
        materials:[{id:'bark',color:0x884932},{id:'spruce',color:0x427650}],faceMaterials:paint.map(p=>p.tier<0?0:1)})
      return B.finish({meshes:[mesh],cam:{target:[0,3.4,0],dist:15,pitch:.12,yaw:.35}})
    }
    if(faces.length>options.targetTriangles || min(...points.map(p=>p[1]))!==0)
      throw new Error('Check pine triangle budget and ground plane')
    function sampleSurface(p,n,f) {
      const [x,y,z]=p, a=Math.atan2(x,z), {tier,from,axis}=paint[f]
      const v=axis?from+V.dot(axis,V.sub(p,points[faces[f][0]])):from
      const grain=noise(x*46,y*39,z*46)
      let rgb,light,stroke
      if(tier<0) {
        const u=a+.055*sin(6*y+3*a)+.032*cos(10*y-5*a)
        const band=noise(7*sin(u),1.6*y,7*cos(u))
        stroke=noise(23*sin(u),4*y,23*cos(u))
        const crack=clamp(1-abs(sin(u*8+.6*sin(u*5)))*6)
        rgb=mix([60,32,32],[151,87,55],.55+.95*band+.5*stroke-.38*crack)
        light=(.69+.31*clamp(y*6))*(1-.62*clamp((y-.5)*1.17))+.07*grain
      } else {
        const [,,lobes,phase]=tiers[tier]
        const azimuth=tier===4 ? Math.atan2(x-.047*v*v,z) : a
        const angle=azimuth-(1-v*v)*(.036*sin(a*5+tier*2)+.019*cos(a*9-tier))
        const u=(angle/tau+phase/count)*lobes
        const swell=sin((u-floor(u))*PI)
        const wash=noise(x*2.5,y*2.8,z*2.5)
        const s=u+.052*sin(5*v+u*tau)+.072*wash
        stroke=noise(3*lobes*sin(s*tau/lobes),v*6,3*lobes*cos(s*tau/lobes))
        let brush=0,shadow=0
        for(let row=0;row<3;row++) {
          const t=s+row*.48, key=tau*floor(t)/lobes
          const drop=.437+row*.208+.048*sin(7*key+row)+.036*cos(3*key-tier)
          const b=(v-drop)*6.6
          const side=t-floor(t)-.5
          for(let j=-1;j<=1;j++) {
            const dx=(side-j*(.256-.063*b))*7.15
            const dy=b-.31*abs(j)+.18*sin(8*key+j)
            const shape=dx*dx+dy*dy
            brush=max(brush,clamp((1-shape)*3)*(.71-.23*dy+.24*sin(key*4+j)))
            if(row) shadow=max(shadow,clamp((1.84-shape)*2)*clamp(-dy*1.5))
          }
        }
        const sun=clamp((v-.168)*6.5)*(tier===4?1:clamp((1-v)*2.4))
        const detail=tier===4 ? clamp((1-v)*3.6) : 1
        const green=sun*(.32+.21*wash+.022*tier+.28*(1-detail)+detail*(.153*swell+.11*stroke+.25*brush))
        rgb=mix([17,43,40],[43,89,68],green*1.9)
        rgb=mix(rgb,[113,149,81],(green-.5)*1.68)
        light=.97+.052*grain+detail*(.14*swell-.11+.11*stroke-.26*shadow*(1-brush))
      }
      return {color:rgb.map(c=>clamp(c*light/255)**2.2),metallic:0,roughness:.92+.1*stroke,
        normal:V.norm(V.mad(n,[cos(a),0,-sin(a)],.13*stroke+.043*grain))}
    }
    return {name,points,faces,uvs,closed:true,bakeUVs:true,sampleSurface}
  }
  return {id,name,seed:17,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
