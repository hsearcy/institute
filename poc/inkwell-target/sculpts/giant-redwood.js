const {fade,mix}=require('../sculpt-finish')
const {PI,sin,cos,min,max,abs,floor,hypot,atan2}=Math
const tau=2*PI, clamp=t=>min(1,max(0,t))
const radial=(a,r,y,w=0)=>[r*sin(a)+w*cos(a),y,r*cos(a)-w*sin(a)]

module.exports=({makeBuilder,KIT:K})=>{
  const id='giant-redwood', name='Whispering Canopy Ancient Redwood', V=K.V
  function model(seed,{targetTriangles=8500}={}) {
    const B=makeBuilder(seed), noise=(x,y,z)=>B.n3(x,y,z)-.5
    const points=[], faces=[], uvs=[], paint=[]

    // Each closed ring sweep gets a rectangle in the atlas, with a fan at either end.
    function sweep(count,[left,top,width,height],rows,point,shade) {
      const uv=(j,v)=>[(left+5+(width-10)*j/count)/1024,(top+5+(height-10)*v)/1024]
      let prev
      rows.forEach((v,i)=>{
        const pole=!i || i===rows.length-1
        const row=Array.from({length:pole?1:count},(_,j)=>points.push(point(tau*j/count,i,v))-1)
        if(prev) for(let j=0;j<count;j++) {
          const k=(j+1)%count, last=rows[i-1]
          function tri(a,b,c,u,w,t,from,to) {
            faces.push([a,b,c])
            uvs.push([uv(u,from),uv(w,from),uv(t,to)])
            // Interpolate the height along a folded profile for the painted edges.
            const edge=V.norm(V.sub(points[b],points[a])), d=V.sub(points[c],points[a])
            const axis=V.mad(d,edge,-V.dot(d,edge))
            const along=V.mul(edge,(w-u)/V.dist(points[b],points[a]))
            const across=V.mul(axis,1/V.dot(axis,axis))
            paint.push({shade,from,axis:V.mul(across,to-from),u,
              angle:V.mad(along,across,t-u-V.dot(d,along)),count})
          }
          if(prev.length>1) tri(prev[j],prev[k],row[j]??row[0],j,j+1,pole?j+.5:j,last,v)
          if(!pole) tri(row[k],row[j],prev[k]??prev[0],j+1,j,i===1?j+.5:j+1,v,last)
        }
        prev=row
      })
    }
    const finish=(rgb,light,normal,roughness=.9)=>({
      color:rgb.map(c=>clamp(c*light/255)**2.2),normal,roughness,metallic:0
    })

    // Shelf positions use the same angular coordinates as the root ridges.
    const fungi=[[.55,2.66,.67],[.8,2.17,.48],[.46,1.83,.36],
      [-.66,3.85,.53],[-.45,3.47,.39],[2.06,2.95,.7],[2.38,2.38,.43],
      [3.96,1.92,.61],[4.24,1.58,.41]]
    // Six broad feet narrow into twisting ribs above the root collar.
    function bark(a,y) {
      const u=a+.064*sin(.57*y+2*a)+.024*sin(1.26*y-3*a)
      const ridge=.5+.5*cos(6*u-.95+.52*sin(3*a)+.48*fade(3,0,y))
      const root=fade(.12,1,ridge)**1.55
      const flute=18*u+.64*sin(5*a+.47*y)
      const flare=3.25*(1-.14*sin(a*3+1)+.09*cos(2*a))*(.27*fade(1.32,.15,y)+.73*fade(6.4,-1.4,y))
      const r=2.68-.071*y+.66*fade(4,0,y)+flare*root
        +(.29-.009*y)*(cos(flute)+.42*sin(7*u)+.28*cos(12*u))
      return {r,root,flute,u}
    }
    const levels=[0,.27,.55,.87,1.32,2.17,3.3,4.6,6.1,7.65,9.15,10.7,12.2,13.8,16.1,19.8,24]
    sweep(72,[0,552,624,472],[0,...levels.map(y=>.025+.039*y),1],(a,i)=>{
      if(!i) return [0,0,0]
      if(i>levels.length) return [0,24.3,0]
      const y=levels[i-1]
      return radial(a,bark(a,y).r,y)
    },([x,y,z],n)=>{
      const a=atan2(x,z), {u,root,flute}=bark(a,y)
      const wash=noise(x*1.3,y*.8,z*1.3), dab=noise(x*6,y*6,z*6)
      const grain=noise(x*17,y*16,z*17)
      const hem=.51+root*(2.53+1.13*sin(4*a+1))+.31*cos(9*a)+.8*wash+.38*dab+.16*sin(22*a)
      const moss=fade(-.07,.06,hem-y)
      const t=u+.023*sin(2*y+7*a)+.011*cos(y*3-9*a)+.019*wash
      const fiber=noise(57*sin(t),y*1.2,57*cos(t))
      const split=cos(18*t+.64*sin(5*a+.47*y))
      const shade=.47+.18*cos(flute)+.13*split+.83*fiber+.27*wash
      let rgb=mix([62,26,28],[168,73,42],clamp(shade))
      const crack=fade(-.72,-.97,split)
      let light=(.96-.31*crack+.11*grain)*(1-.53*fade(8,14,y))
      for(const [angle,height,size] of [[.24,6.9,.42],[-1.18,4.85,.32],[2.43,8.4,.49],[4.15,6,.37]]) {
        const dy=(y-height)*.56/size
        if(abs(dy)>1.8) continue
        const dx=(5*sin((a-angle)*.5)+.14*sin(dy*2))/size
        const knot=hypot(dx*(1+.17*dy),dy)+.14*wash
        const ring=clamp(.42+.23*sin(15*knot)+.22*dx+.4*fiber)
        rgb=mix(rgb,mix([47,20,21],[178,85,43],ring*fade(.34,.61,knot)),fade(1.65,.92,knot))
      }
      let normal=V.norm(V.mad(n,radial(a,0,0,1),.16*sin(flute)+.31*fiber))
      if(moss>0) {
        const bloom=clamp(.19+.35*n[1]+.23*root+.51*wash+.47*dab+.18*grain)
        rgb=mix(rgb,mix([10,52,41],[79,137,59],bloom),moss)
        normal=V.norm(mix(normal,[n[0]+.29*dab,n[1]+.28*grain,n[2]+.23*wash],moss))
        light=.99+.19*grain+.17*dab+.13*fade(.19,.33,dab)
      }
      if(y<4.4) for(const [angle,height,size] of fungi) {
        const distance=hypot(6*sin((a-angle)*.5),1.5*(y-height+.27*size))
        light*=1-.55*fade(1.35,.36,distance/size)
      }
      return finish(rgb,light*(.57+.43*fade(0,.54,y))*(1-.32*fade(.26,.02,y-hem)*(1-moss)),normal)
    })

    // Cream rims and concentric amber bands on small families of shelf fungi.
    fungi.forEach(([a,y,s],i)=>{
      const r=bark(a,y).r+.07*s
      sweep(10,[624+i*44,944,44,80],[0,.29,.49,.67,1],(b,j)=>{
        const d=s*[0,.81,1,.91,0][j]*(1+.07*cos(3*b))
        return radial(a,r+d*.86*cos(b),y+s*[-.33,-.16,0,.15,.39][j]-.08*d*sin(b),d*sin(b))
      },([x,y,z],n,v)=>{
        const band=v+.043*noise(7*x,7*y,7*z)
        const rgb=mix([255,223,150],[174,67,27],fade(.56,.69,band))
        return finish(rgb,(.57+.43*fade(.12,.51,v))*(.95+.145*sin(46*band)),n,.7)
      })
    })

    // Height of skirt, horizontal reach, rise, number of boughs, rotation.
    const tiers=[[15.6,9.55,4.31,6,.12],[18.89,8.34,4.49,5,.8],
      [21.65,6.37,4.18,4,-.1],[23.65,4.18,5.3,1,0]]
    let index=0
    tiers.forEach(([base,span,rise,count,phase],tier)=>{
      const crown=tier===3
      for(let j=0;j<count;j++,index++) {
        const a=phase+tau*j/count+.08*sin(3*j), key=index*4.3
        const y=base+(crown?0:1.06*sin(key)+.29*cos(2*a))
        const reach=span*(1+.09*cos(key)), center=crown?0:reach*.53
        const width=crown?span:reach*[.373,.45,.525][tier]
        if(!crown) {
          const path=[[.1,-4.86,1.09],[1.27,-3.84,.95],[2.6,-2.62,.74],[4.1,-1.92,.53],
            [5.46,-.83,.39],[6.03,.57,.29],[6.3,1.14,0]]
          const scale=span/9.55
          sweep(8,[624+index%3*132,552+floor(index/3)*78,132,78],[0,.14,.35,.54,.7,.9,1],(b,i)=>{
            const [r,h,s]=path[i], pitch=[.58,.72,.56,.39,.78,1.12,1.3][i]
            return radial(a,scale*(r+s*cos(b)*sin(pitch)),y+scale*(h-s*cos(b)*cos(pitch)),
              scale*(s*sin(b)+.39*sin(r)))
          },([x,h,z],n,v,azimuth)=>{
            const b=tau*azimuth+.14*sin(9*v+key)
            const fiber=noise(7*cos(b),v*3,7*sin(b))
            const groove=5*b+1.1*sin(6*v+3*b)+.53*noise(x,h,z)
            const tone=clamp(.47+.72*fiber+.16*n[1]+.21*cos(groove))
            return finish(mix([58,25,26],[162,75,42],tone),
              .49+.49*sin(v*PI),V.norm(V.mad(n,radial(a,0,0,1),.14*sin(groove))))
          })
        }

        const box=crown?[0,432,1024,120]:[index%5*204,floor(index/5)*144,204,144]
        const profile=crown?[[0,0],[.63,-.051],[1,0],[.69,.21],[.73,.24],[.4,.51],[.43,.54],[.17,.85],[0,1]]
          :[[0,.01],[.68,-.041],[1,0],[.89,.19],[.61,.43],[.36,.78],[0,1]]
        const lobes=crown?16:8
        sweep(crown?48:24,box,crown?[0,.12,.22,.34,.49,.64,.78,.91,1]:[0,.12,.22,.36,.59,.81,1],(b,i,v)=>{
          const [r,h]=profile[i], tip=cos(lobes*b+(i>3?2.3:0))
          const wave=.081*sin(3*b+key)+.061*sin(5*b-key)
          const d=r*(.93+.133*tip+wave)
          const u=d*cos(b), w=d*sin(b)
          const length=crown?span:reach*.51
          const sweep=crown?.88*h+.42*sin(PI*h):-(.36*h+.12*h*h)*length
          return radial(a,center+length*u+sweep,y+rise*(h+r*(wave-.069*tip)-.065*u+.075*u*u),
            width*w+.42*sin(key)*h)
        },([x,h,z],n,v,azimuth)=>{
          const wash=noise(x*.88,h*.89,z*.88), grain=noise(x*8,h*7,z*8)
          const u=azimuth*lobes+.1*wash+.083*sin(8*v+key)
          let needles=0,shadow=0
          for(let k=0;k<4;k++) {
            const t=u+k*.47, dx=t-floor(t)-.5
            const dy=(v-.34-k*.167+.049*cos(5*floor(t)+key))*6
            for(let side=-1;side<=1;side++) {
              const l=(dx-side*(.26-.071*dy))*6.3, m=dy-.27*abs(side)
              const d=l*l+m*m
              needles=max(needles,fade(1.06,.54,d)*(.68-.27*m+.17*cos(t*4)))
              shadow=max(shadow,fade(1.75,.8,d)*fade(0,-.8,m))
            }
          }
          const sun=fade(.17,.64,v)
          const underside=fade(.27,.1,v)*(.5+.5*cos(tau*(2*u+v*3)+wash))**3
          const tone=clamp(.09+.426*sun+.036*tier+.26*wash+.31*needles
            +.083*cos(u*tau)-.21*shadow*(1-needles)+.18*underside)
          let rgb=mix([11,44,41],[38,105,70],fade(0,.65,tone))
          rgb=mix(rgb,[156,173,86],fade(.57,1.04,tone))
          return finish(rgb,(.97+.105*grain)*(crown?1:1-.39*fade(.66,1,v)),n)
        })
      }
    })
    if(faces.length>targetTriangles || min(...points.map(p=>p[1]))!==0)
      throw new Error('Check redwood triangle budget and ground plane')
    function sampleSurface(p,n,f) {
      const {shade,from,axis,u,angle,count}=paint[f], d=V.sub(p,points[faces[f][0]])
      return shade(p,n,from+V.dot(axis,d),(u+V.dot(angle,d))/count)
    }
    return {name,points,faces,uvs,closed:true,bakeUVs:true,sampleSurface}
  }
  function build(seed) {
    const {points,faces,sampleSurface}=model(seed)
    const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),
      uvs:points.flatMap(()=>[0,0]),materials:[{id,color:0xffffff}],
      cornerTints:faces.flatMap((row,f)=>row.flatMap(i=>sampleSurface(points[i],[0,1,0],f).color.map(c=>c**(1/2.2))))})
    return makeBuilder(seed).finish({meshes:[mesh],cam:{target:[0,14,0],dist:65,pitch:.12,yaw:.35}})
  }
  return {id,name,seed:17,build,model}
}
