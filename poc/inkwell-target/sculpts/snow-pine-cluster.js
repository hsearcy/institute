const {fade,mix}=require('../sculpt-finish')
const {PI,sin,cos,atan2,min,max,abs,round}=Math
const tau=2*PI, clamp=t=>max(0,min(1,t))

module.exports=({makeBuilder,KIT:K})=>{
  const id='snow-pine-cluster', name='Frostspire Snow Pine', V=K.V
  function model(seed,{targetTriangles=6800}={}) {
    const B=makeBuilder(seed), noise=(x,y,z)=>B.n3(x,y,z)-.5
    const points=[],faces=[],uvs=[],paint=[], count=64
    let prev
    // Continuous skin from the foot of the drift to the crown. Only the UV strips split.
    function ring(point,tier,from,to) {
      const row=Array.from({length:count},(_,j)=>points.push(point(j*tau/count))-1)
      const uv=(j,v)=>[(6+1012*j/count)/1024,(6+(tier+1)*170+158*v)/1024]
      if(prev) row.forEach((p,j)=>{
        const k=(j+1)%count
        function tri(a,b,c,u,w,t,v,end) {
          faces.push([a,b,c])
          uvs.push([uv(u,v),uv(w,v),uv(t,end)])
          const edge=V.norm(V.sub(points[b],points[a])), d=V.sub(points[c],points[a])
          const axis=V.mad(d,edge,-V.dot(d,edge))
          paint.push({tier,v,axis:V.mul(axis,(end-v)/V.dot(axis,axis))})
        }
        tri(prev[j],prev[k],p,j,j+1,j,from,to)
        tri(row[k],p,prev[k],j+1,j,j+1,to,from)
      })
      prev=row
    }
    function cap(top) {
      const pole=points.push(top?[.08,6.8,0]:[0,0,0])-1
      const y=top?1014:6, v=top?1:0
      prev.forEach((p,j)=>{
        const q=prev[(j+1)%count], x=6+1012*j/count
        faces.push(top?[p,q,pole]:[q,p,pole])
        const uv=dx=>[(x+dx)/1024,y/1024]
        uvs.push([uv(0),uv(1012/count),[(x+8)/1024,(y+(top?4:-4))/1024]])
        paint.push({tier:top?4:-1,v})
      })
    }

    const base=[[1.14,0,0],[1.09,.19,.09],[.84,.34,.2],[.614,.36,.3],
      [.423,.257,.38],[.37,.59,.56],[.322,1.07,.78],[.29,1.96,1]]
    base.forEach(([r,y,v],i)=>{
      ring(a=>{
        const roll=.19*sin(3*a+.75)+.084*cos(5*a)+.075*sin(9*a)
        const root=(.5+.5*cos(5*a+.6*sin(3*a)+y))**3
        const d=i<4?r*(1+roll*[1,1,.72,.24][i]):r+[.114,.068,.026,.01][i-4]*root+.02*cos(12*a+y)
        return [d*sin(a),i<5?y*(1+1.45*roll+.17*sin(6*a)):y,d*cos(a)]
      },-1,base[i-1]?.[2],v)
      if(!i) cap(false)
    })

    // Reach, lowest needles, tucked waist, number of sprays, phase in ring steps.
    const tiers=[[2.29,1.39,1.12,16,0,11],[1.96,2.46,.85,16,3,9],
      [1.61,3.42,.61,12,1,8],[1.26,4.36,.36,10,4,7],[.88,5.27,.12,8,2,6]]
    function pillow(b,i) {
      const u=tiers[i][5]*b+.62*sin(3*b+i)+.24*cos(4*b-i)
      return (.5+.5*cos(u))**.46
    }
    tiers.forEach(([radius,low,waist,sprays,phase],i)=>{
      const crown=i===4, scale=1-.103*i
      const height=crown?1.515:tiers[i+1][1]-low+.19*scale
      // Turn under the needles, curl out over the snow lip, then climb the next fold.
      const profile=[
        [radius-.16*scale,.045,1,0,.114],
        [radius,0,1,0,.19],
        [radius-.142*scale,.25,.8,.18,.31],
        [radius-.33*scale,.447,.33,.65,.398],
        [radius-.143*scale,.365,.07,1,.485],
        [radius-.067*scale,.55,.04,1,.59],
        [radius-.25*scale,.799,0,.82,.72],
        [crown?.356:waist+.33*(radius-waist),height*(crown?.58:.71)/scale,0,.38,.865],
        [waist,height/scale,0,0,1]
      ]
      profile.forEach(([r,h,needles,snow,v],k)=>{
        ring(a=>{
          const b=a+phase*tau/count
          const tip=(.5+.5*cos(sprays*b))**.88
          const puff=pillow(b,i)
          const wave=.109*sin(3*a+i*4)+.071*sin(5*a-i)+.058*cos(9*a+i)
          const fold=needles*(1-tip)+snow*(1-puff)
          const d=r+scale*(.58*wave*(needles+snow)-.29*fold+.035*needles*cos(2*sprays*b))
          const y=low+scale*(h+.24*fold-wave*(needles+snow)-.067*snow*puff*sin(4*a+i))
          const angle=a+.038*(needles+snow)*sin(5*b+i)
          return [d*sin(angle)+(crown?.08*v*v:0),y,d*cos(angle)]
        },i,profile[k-1]?.[4]??0,v)
      })
    })
    cap(true)
    if(faces.length>targetTriangles || min(...points.map(p=>p[1]))!==0)
      throw Error('Check snow pine triangle budget and ground plane')

    function sampleSurface(p,n,f) {
      const [x,y,z]=p, a=atan2(x,z), {tier,v:start,axis}=paint[f]
      const v=axis?start+V.dot(axis,V.sub(p,points[faces[f][0]])):start
      const wash=noise(3*x,3*y,3*z), dab=noise(14*x,12*y,14*z), grain=noise(67*x,61*y,67*z)
      let rgb,roughness=.89,bump=.04*grain,light=1+.04*grain
      if(tier<0 && v>=.38) {
        const u=a+.046*sin(5*a+4*y)+.027*cos(9*y-3*a)
        const flute=12*u+y, fiber=noise(21*sin(u),3*y,21*cos(u))
        const ridge=.53+.29*cos(flute)+.77*fiber+.22*wash-.34*fade(-.63,-1,cos(flute))
        rgb=mix([58,38,34],[128,88,66],clamp(ridge))
        rgb=mix(rgb,[175,196,214],fade(.45,.36,v+.15*dab-.054*sin(a)))
        light*=1-.5*fade(.84,1.72,y)
        bump+=.16*sin(flute)+.23*fiber
      } else if(tier>=0 && v<.398) {
        const [,,,sprays,phase]=tiers[tier]
        const u=(a/tau+phase/count)*sprays+.057*wash+.029*sin(7*a+13*v)
        let brush=0,shadow=0
        for(let row=0;row<2;row++) {
          const t=u+.48*row, side=t-round(t)
          for(let j=-1;j<=1;j++) {
            const dy=(v-.207-.085*row-.036*abs(j)+.017*sin(4*a+j))*11
            const dx=(side-j*(.262-.096*dy))*9.4
            const mark=dx*dx+dy*dy
            brush=max(brush,fade(1.19,.31,mark)*(.79-.27*dy+.13*sin(9*a+j)))
            shadow=max(shadow,fade(2,.84,mark)*fade(.1,-.7,dy))
          }
        }
        const tone=fade(.067,.195,v)*fade(.407,.282,v)*(.44+.11*cos(tau*u)+.21*wash+.15*dab+.49*brush-.18*shadow)
        rgb=mix([16,40,42],[34,78,68],fade(.03,.53,tone))
        rgb=mix(rgb,[74,118,94],fade(.52,1,tone))
        bump+=.09*dab
      } else {
        const bank=tier<0
        const b=bank?a:a+tau*tiers[tier][4]/count
        const puff=bank?.5+.5*sin(6*a):pillow(b-.038*sin(5*b+tier),tier)
        const crest=bank?.193:.713+.027*sin(5*b)+.039*wash
        const sun=fade(bank?.015:.46,crest,v)*fade(bank?.39:1,crest,v)
        const tone=sun*(.38+.62*puff)+.16*wash+.092*dab+.037*n[1]+(tier===4?.71*fade(.87,1,v):0)
        rgb=mix([98,128,162],[146,178,212],fade(.015,.59,tone))
        rgb=mix(rgb,[190,218,239],fade(.59,.97,tone))
        rgb=mix(rgb,[244,249,255],fade(.962,1.07,tone+.055*grain))
        roughness=.82+.08*grain
      }
      return {color:rgb.map(c=>clamp(c*light/255)**2.2),metallic:0,roughness,
        normal:V.norm(V.mad(n,[cos(a),0,-sin(a)],bump))}
    }
    return {name,points,faces,uvs,closed:true,bakeUVs:true,sampleSurface}
  }
  function build(seed) {
    const {points,faces,sampleSurface}=model(seed)
    const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),
      uvs:points.flatMap(()=>[0,0]),materials:[{id,color:0xffffff}],
      cornerTints:faces.flatMap((row,f)=>row.flatMap(i=>sampleSurface(points[i],[0,1,0],f).color.map(c=>c**(1/2.2))))})
    return makeBuilder(seed).finish({meshes:[mesh],cam:{target:[0,3.4,0],dist:15,pitch:.12,yaw:.35}})
  }
  return {id,name,seed:17,build,model}
}
