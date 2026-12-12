module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const { sin, cos, PI, abs, min, max, floor, hypot } = Math
  const clamp = t => max(0,min(1,t))
  const mix = (a,b,t) => a.map((v,i)=>v+(b[i]-v)*t)
  const hash = i => { const v=sin(i*127.1+83)*43758.54; return v-floor(v) }
  function noise(x,y) {
    const i=floor(x), j=floor(y), u=x-i, v=y-j, k=i+317*j
    return (1-v)*((1-u)*hash(k)+u*hash(k+1))+v*((1-u)*hash(k+317)+u*hash(k+318))-.5
  }

  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B))
    const points=[], faces=[], owners=[]
    // Paired lips on either side of the bedding plane form a recessed fracture.
    function ledge(cx,cz,w,l,h,count,key,tilt,grass=true) {
      S.box([cx,h/2,cz],[w,h/2,l],{r:[1,2,3]})
      const split=grass?.36+.32*hash(key):.63
      const rock=[[0,.97],[.08,1.02],[.29,.97],[split-.056,1],[split-.018,.977],
        [split,.893],[split+.022,.984],[split+.06,1.016],[.81,.982],[.93,1],[.978,.97],[1,.89]]
      const sod=[[-.103,.86],[-.088,1.014],[-.038,1.055],[.036,1.047],[.102,.983],[.153,.83],[.183,.54]]
      function layer(profile,moss) {
        const owner={key,h,moss,split,cx,cz,tilt,grass}
        const tri=(a,b,c)=>{faces.push([a,b,c]);owners.push(owner)}
        let last
        const bottom=points.push([cx,moss?h-.09:0,cz])-1
        const top=points.push([cx,moss?h+.19:h,cz])-1
        for(const [height,r] of profile) {
          const ring=Array.from({length:count},(_,j)=>{
            const a=j*2*PI/count, t=moss?1:height
            const gouge=max(0,cos(7*a+key+.4*t))**8
            const ledge=.053*sin(5*a+key)+.032*cos(12*a+t)+.032*sin(3*a+key)
            const radius=r*(1+ledge-(moss?.106:.163)*gouge+.035*sin(9*a+5*t))
            const scale=radius/(abs(sin(a))**5+abs(cos(a))**5)**.2
            const x=w*sin(a)*scale, z=l*cos(a)*scale
            const crown=tilt*x+.052*sin(3*a+key)*r+.026*cos(8*a)*r
            const fault=(key%2?.124:-.086)*x-.042*z+.039*sin(4*a+key)
            const y=moss?h+height+crown-.089*gouge*clamp((.1-height)*6):
              h*t+crown*t+fault*sin(PI*t)
            return points.push([cx+x+(key%2?.138:-.052)*(1-t),max(0,y),cz+z+.04*sin(t*5)*(1-t)])-1
          })
          for(let j=0;j<count;j++) {
            const k=(j+1)%count
            if(last) {tri(last[j],last[k],ring[k]);tri(last[j],ring[k],ring[j])}
            else tri(bottom,ring[k],ring[j])
          }
          last=ring
        }
        for(let j=0;j<count;j++) tri(top,last[j],last[(j+1)%count])
      }
      layer(rock,false)
      if(grass) layer(sod,true)
    }
    ledge(-.47,-.18,1.06,.901,1.97,56,seed,-.066)
    ledge(1.01,-.14,.611,.812,1.48,36,seed+3,.087)
    ledge(.27,.762,.745,.375,1.11,28,seed+6,-.087)
    ledge(-1.12,.756,.42,.342,.73,20,seed+9,.12,false)
    ledge(1.256,.64,.333,.366,.53,18,seed+4,-.14,false)
    if(!options) {
      const mesh=K.sceneMeshes.create({id:'cliff-rock',positions:points.flat(),indices:faces.flat(),
        uvs:points.flatMap(([x,y])=>[clamp(.5+x/4),clamp(y/3.1)]),
        materials:[{id:'slate',color:0x606880},{id:'moss',color:0x617439}],
        faceMaterials:owners.map(part=>part?.moss?1:0)})
      return B.finish({meshes:[mesh],cam:{target:[0,1,0],dist:7,pitch:.32,yaw:.35}})
    }
    const mesh=K.model.fromSculpt(S,{name:'Cliff Rock',topology:{points,faces},fur:false,targetTriangles:options.targetTriangles})
    mesh.sampleSurface=([x,y,z],n,f)=>{
      const {key,h,moss,split,cx,cz,tilt,grass}=owners[f]
      const X=x-cx, Z=z-cz, a=Math.atan2(X,Z)
      const height=y-h-tilt*X
      const u=x+.73*z+.075*y+.027*sin(7*y+4*x)+key
      const v=y-(key%2?.124:-.086)*X+.042*Z
      const wash=noise(u*5,v*3), grain=noise(u*78,v*9)
      const chisel=noise(u*24,v*4), dab=noise(15*u,19*v)
      let rgb,ao,light
      if(moss) {
        const m=x+.48*z-.35*y+.026*sin(10*z)
        const stroke=noise(47*m,11*(z+y)), tip=noise(113*m,19*(z+y))
        const patch=noise(5*m,6*z)+.46*noise(16*m,14*z)
        rgb=mix([45,63,35],[109,127,63],.5+.79*patch+.14*n[1])
        rgb=mix([73,49,35],rgb,clamp((height+.063+patch*.064+stroke*.082)*10))
        light=stroke*47+tip*26+dab*19
        ao=.58+.42*clamp((height+.092)*6.5)
      } else {
        const fault=abs(v-h*split-.039*sin(4*a+key)-tilt*X*split)
        const crack=clamp(1-fault/(.062*h))
        const cleft=clamp((noise(11*u,v*1.4)+grain*.128-.18)*5)
        const ridge=clamp((noise(11*u+.39,v*1.4)-.17)*6)
        const rim=clamp(1-abs(height+.081)/.112)
        rgb=mix([46,51,74],[108,117,144],.358+wash*.69+chisel*.41+.23*n[1]+.18*ridge)
        rgb=mix(rgb,[147,143,145],.32*rim+.25*clamp((chisel+.33*dab-.16)*6))
        light=grain*27+dab*21+noise(9*u,78*v)*12
        ao=(1-(grass?.52:.21)*crack)*(1-.38*cleft)*(grass?1-.61*clamp((height+.378)*4.1):1)*(.69+.31*clamp(y*3))
      }
      return {color:rgb.map(c=>clamp((c+light)*ao/255)**2.2),metallic:0,roughness:.89+.1*grain,
        normal:K.V.norm([n[0]+.21*grain,n[1]+.12*dab,n[2]+.18*chisel])}
    }
    return mesh
  }
  return {id:'cliff-rock',name:'Cliff Rock',seed:23,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
