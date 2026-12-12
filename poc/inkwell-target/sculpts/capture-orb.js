module.exports = ({ KIT: K, makeBuilder }) => {
  const { sin, cos, PI, abs, hypot, atan2, floor, max, min } = Math
  const tau = 2*PI
  const clamp = x => max(0,min(1,x))
  const mix = (a,b,t) => a.map((c,i) => c+(b[i]-c)*t)
  const line = (d,w) => clamp(1-abs(d)/w)
  function hash(x,y) {
    const v = sin(x*127.1+y*311.7)*43758.5453
    return v-floor(v)-.5
  }
  function noise(x,y) {
    const i=floor(x), j=floor(y), u=x-i, v=y-j
    return (1-v)*((1-u)*hash(i,j)+u*hash(i+1,j)) +
      v*((1-u)*hash(i,j+1)+u*hash(i+1,j+1))
  }
  const gold=[232,166,76], shadow=[48,24,23]
  function paint([x,y,z],n,f,part) {
    const a=atan2(x,z), h=abs(y), r=hypot(x,y), b=atan2(y,x)
    const u=a+.019*sin(25*y+6*a), v=atan2(y,hypot(x,z))
    const broad=noise(9*u,6*v), grain=noise(68*u,13*v)
    const dent=noise(31*a,32*v), fine=noise(141*u,50*v)
    let light=34*broad+26*grain+16*dent+10*fine
    let rgb, emission, metallic=.52, roughness=.45+.2*dent
    let relief=.09*grain+.09*dent
    if(part==='gem') {
      const star=line(min(abs(x),abs(y)),.004+.013*line(r,.045))*clamp((.059-r)*80)
      const facet=.5+.5*cos(f*2.4)
      rgb=mix([7,82,98],[70,248,219],facet)
      rgb=mix(rgb,[255,238,133],star)
      const glow=clamp((z-.446)*21)*(.32+.68*facet)
      emission=mix([.55*glow,1.85*glow,1.55*glow],[2,1.7,.55],star)
      light=relief=metallic=0
      roughness=.21
    } else if(part==='frame') {
      const leaf=cos(8*b)
      const edge=r-.016*max(0,leaf)**2
      rgb=mix(shadow,[139,73,36],clamp((z-.41)*27))
      const etch=r-.103-.009*cos(16*b)
      rgb=mix(rgb,shadow,line(etch,.007))
      rgb=mix(rgb,gold,max(line(r-.079,.009),line(edge-.123,.009),line(etch-.006,.005)))
      rgb=mix(rgb,[26,30,32],clamp((.076-r)*170))
      relief+=.11*sin(16*b)
    } else if(part==='stud') {
      const d=hypot(x,z)
      rgb=mix(shadow,gold,clamp((d-.415)*49))
      rgb=mix(rgb,[102,51,22],line(d-.434,.003))
    } else if(h<.048) {
      rgb=mix([23,15,20],[81,49,34],line(y,.039))
      const flux=line(y,.011)*(.68+.32*cos(24*a))
      emission=[.025,.42,.36].map(c=>c*flux)
      light*=.35
    } else if(h<.072) {
      rgb=mix([80,36,21],gold,line(h-.058,.013))
    } else {
      const copper=y>0
      const flute=8*a+.42*sin(5*v)
      const groove=clamp((cos(flute)-.85)*7)*clamp((.41-h)*14)
      const wear=clamp((.144-h+.025*broad)*14)
      const dab=clamp((dent+.23*grain-.24)*6)
      if(copper) {
        rgb=mix([116,32,25],[195,77,34],clamp(.46+.29*sin(4*a+v*4)+.52*broad+.21*sin(13*y)))
        rgb=mix(rgb,[222,134,68],dab*.58)
        rgb=mix(rgb,[79,32,24],groove*.76)
        relief+=.17*groove*sin(3*flute)
      } else {
        rgb=mix([195,164,126],[228,200,157],dab)
        light*=.75
        roughness=.685+.13*grain
        metallic=0
      }
      rgb=mix(rgb,[90,44,26],.82*wear)
      const arch=h-.092-(copper?.058:.027)*(.5+.5*cos(8*a))
      rgb=mix(rgb,shadow,.7*line(arch,.012))
      rgb=mix(rgb,copper?gold:[181,126,69],line(arch-.006,.007))
      const diamond=abs(h-.111)+.067*abs(sin(4*a))
      rgb=mix(rgb,shadow,line(diamond,.029))
      rgb=mix(rgb,gold,clamp((.018-diamond)*110))
      if(z>0) rgb=mix(rgb,shadow,.86*clamp((.158-r)*34))
    }
    return { color:rgb.map(c=>clamp((c+light)/255)**2.2), roughness, metallic, emission,
      normal:K.V.norm([n[0]+relief*cos(a),n[1]+dent*.06,n[2]-relief*sin(a)]) }
  }

  function model() {
    const points=[], faces=[], parts=[]
    // Sweep from the outer pole to the inner pole in local Y.
    function lathe(part,rows,count,point) {
      let prev
      function tri(i,j,k) {
        faces.push([i,j,k])
        parts.push(part)
      }
      for(const [r,h] of rows) {
        const ring=Array.from({length:r?count:1},(_,j)=>points.push(point(r,h,tau*j/count))-1)
        if(prev) for(let j=0;j<count;j++) {
          const k=(j+1)%count
          if(r) tri(prev[j]??prev[0],ring[j],ring[k])
          if(prev.length>1) tri(prev[j],ring[k]??ring[0],prev[k])
        }
        prev=ring
      }
    }
    const dome=Array.from({length:11},(_,i)=>[.42*sin(.14*i),.42*cos(.14*i)])
    dome.push([.419,.063],[.418,.052],[.407,.044],[.388,.041],[.385,.026])
    lathe('shell',[...dome,...dome.slice().reverse().map(([r,y])=>[r,-y])],48,(r,y,a)=>{
      if(y>.072) r-=.006*max(0,cos(8*a))*(r/.42)
      return [r*sin(a),y,r*cos(a)]
    })
    const front=(r,z,a)=>[r*sin(a),-r*cos(a),z]
    lathe('frame',[[0,.424],[.064,.426],[.072,.448],[.079,.456],[.088,.451],
      [.097,.439],[.113,.434],[.123,.437],[.131,.425],[.132,.392],[0,.37]],32,(r,z,a)=>
      front(r+.016*max(0,cos(8*a))**2*clamp((r-.095)*40),z,a))
    lathe('gem',[[0,.489],[.042,.481],[.073,.45],[.067,.421],[0,.415]],8,front)
    for(let i=0;i<4;i++) {
      const t=(i+.5)*PI/2
      lathe('stud',[[0,.441],[.023,.434],[.027,.424],[.039,.419],[.04,.378],[0,.37]],10,(r,d,a)=>
        [d*sin(t)+r*sin(a)*cos(t),-1.45*r*cos(a),d*cos(t)-r*sin(a)*sin(t)])
    }
    return {meshes:[{name:'Capture Orb',points,faces,closed:true,sampleSurface:(p,n,f)=>paint(p,n,f,parts[f])}]}
  }
  function build(seed) {
    const {points,faces,sampleSurface}=model().meshes[0]
    const cornerTints=faces.flatMap((face,f)=>face.flatMap(i=>sampleSurface(points[i],points[i],f).color))
    const mesh=K.sceneMeshes.create({id:'orb',positions:points.flat(),indices:faces.flat(),
      uvs:new Float32Array(points.length*2),cornerTints,
      materials:[{id:'paint',texture:{width:1,height:1,pixels:new Uint8Array([255,255,255,255])}}]})
    return makeBuilder(seed).finish({meshes:[mesh],cam:{target:[0,0,0],dist:2.35,pitch:.14,yaw:.35}})
  }
  return {id:'capture-orb',name:'Capture Orb',seed:11,build,model}
}
