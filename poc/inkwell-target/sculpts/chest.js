module.exports = ({makeBuilder,makeSculpt,KIT:K})=>{
  const {PI,abs,sin,cos,atan2,min,max,hypot}=Math
  const N=K.noise3, clamp=t=>max(0,min(1,t))
  const mix=(a,b,t)=>a.map((v,i)=>v+clamp(t)*(b[i]-v))
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B))
    S.box([0,.2,0],[.5,.2,.332],[1,2,3],{rd:.025,res:.025})
    if(!options){
      S.tube([[-.49,.417,0],[.49,.417,0]],.33,.33,[1,2,3],{res:.035})
      S.bake()
      return B.finish()
    }
    const mesh=K.model.fromSculpt(S,{name:'Oak coffer',fur:false,resolution:.024,
      bounds:{min:[-.56,-.06,-.4],max:[.56,.46,.4]},targetTriangles:(options.targetTriangles??4500)-2700})
    mesh.points=mesh.points.map(([x,y,z])=>[x*(.94+.15*y),max(0,y),z*(.92+.2*y)])
    mesh.faces=mesh.faces.slice()
    const {points,faces,partTags,faceMaterials}=mesh
    const parts=[]
    // Sweep a counterclockwise outline with a small chamfer on both ends.
    function cast(tag,outline,depth,place,bevel=.007) {
      const vertex=p=>{partTags.push(tag);return points.push(p)-1}
      const tri=(...ids)=>{parts[faces.length]=tag;faces.push(ids);faceMaterials.push(0)}
      let prev
      const center=outline.reduce(([x,y],[u,v])=>[x+u/outline.length,y+v/outline.length],[0,0])
      for(const [offset,shrink] of [[-depth,.055],[-depth+bevel,0],[depth-bevel,0],[depth,.055]]) {
        const ring=outline.map(([x,y])=>vertex(place(x+(center[0]-x)*shrink,y+(center[1]-y)*shrink,offset)))
        const cap=shrink && vertex(place(...center,offset))
        for(let j=0;j<ring.length;j++) {
          const k=(j+1)%ring.length
          if(prev) {
            tri(prev[j],prev[k],ring[k])
            tri(prev[j],ring[k],ring[j])
          }
          if(shrink) {
            if(prev) tri(cap,ring[j],ring[k])
            else tri(cap,ring[k],ring[j])
          }
        }
        prev=ring
      }
    }
    const arch=r=>Array.from({length:19},(_,i)=>[.418+(r-.024)*sin(i*PI/18),-r*cos(i*PI/18)])
    const across=x=>(y,z,d)=>[x+d,y,z]
    const band=(tag,y,h,width,z)=>cast(tag,[[y-h,-z],[y+h,-z],[y+h,z],[y-h,z]],width,across(0))
    cast('lid',arch(.351),.517,across(0),.014)
    band('light',.407,.012,.496,.334)
    band('iron',.375,.025,.509,.346)
    band('iron',.444,.029,.528,.363)
    band('iron',.036,.036,.485,.324)
    const disc=Array.from({length:8},(_,i)=>[.017*cos(i*PI/4),.017*sin(i*PI/4)])
    for(const s of [-1,1]){
      // A hinged ring and a diamond-shaped mounting plate on each end.
      cast('iron',[[.19,-.09],[.305,0],[.19,.09],[.135,0]],.022,across(.482*s))
      cast('stud',disc.map(([u,v])=>[.239+1.6*u,1.6*v]),.021,across(.507*s))
      const start=points.length
      for(let j=0;j<20;j++) for(let k=0;k<8;k++) {
        const a=j*PI/10, b=k*PI/4, r=.072+.014*cos(b)
        points.push([s*(.519+.014*sin(b)),.161+r*cos(a),s*r*sin(a)])
        partTags.push('ring')
        const id=(u,v)=>start+(u%20)*8+v%8
        parts[faces.length]=parts[faces.length+1]='ring'
        faces.push([id(j,k),id(j+1,k),id(j+1,k+1)],[id(j,k),id(j+1,k+1),id(j,k+1)])
        faceMaterials.push(0,0)
      }
      const x=.404*s
      cast('iron',arch(.368),.049,across(x))
      cast('iron',[[.024,-.323],[.397,-.349],[.397,.349],[.024,.323]],.048,across(x))
      for(const side of [-1,1]){
        for(const y of [.105,.318,.507,.646]){
          const a=max(0,Math.asin((y-.418)/.344))
          const z=y<.4?.321+.07*y:.367*cos(a)
          cast('stud',disc,.011,(u,v,d)=>[x+side*u,y+v*cos(a)+d*sin(a),side*(z+d*cos(a)-v*sin(a))],.007)
        }
      }
    }
    const plate=[[-.116,.042],[-.065,0],[-.062,-.069],[0,-.117],[.062,-.069],
      [.065,0],[.116,.042],[.066,.091],[0,.119],[-.066,.091]]
    cast('iron',plate,.034,(x,y,d)=>[x*1.13,.394+y*1.1,.357+d])
    cast('gold',plate,.017,(x,y,d)=>[x,.394+y,.396+d])
    for(const p of points) p[2]*=.925
    mesh.sampleSurface=([x,y,z],n,f)=>{
      z/=.925
      const tag=parts[f], dx=abs(x)
      let rgb,roughness=.68,metallic=0,emission
      const grain=N(67*x,73*y,67*z), patina=N(19*x,25*y,19*z)
      if(tag==='light') {
        rgb=[201,109,36]
        emission=[.78,.31,.054]
      } else if(tag==='iron'||tag==='ring'||tag==='stud'||tag==='gold') {
        const gold=tag==='gold'
        metallic=gold?.73:.65
        roughness=gold?.34:.42
        rgb=gold?mix([160,89,31],[249,199,99],grain*.49+patina*.58):
          tag==='ring'?mix([70,44,30],[169,117,58],patina):tag==='stud'?[168,119,69]:mix([39,31,36],[107,80,59],grain*.35+patina*.65)
        if(gold) {
          const v=y-.394
          if(hypot(x,v-.015)<.024||(v<.012&&v>-.046&&dx<.01-.21*v)) rgb=[30,17,19]
          else if(z<.411||abs(dx+abs(v-.042)-.081)<.006) rgb=[252,201,108]
        } else if(tag==='iron') {
          const rim=min(abs(abs(dx-.404)-.044),abs(y-.47),abs(y-.353),abs(y-.065))
          rgb=mix(rgb,[180,127,76],clamp(1-rim*145)*.66)
        }
      } else {
        const lid=tag==='lid', end=dx>(lid?.504:.466+.075*y)
        const u=end?z:x, v=lid&&!end?.35*atan2(y-.418,z):y
        const knot=hypot((u+.147)*.32,v-.256)
        const warp=v+.009*sin(13*u+v*22)+.013*sin(56*knot)*clamp(1-knot*9)
        const fiber=N(8*u,warp*114,3), brush=N(4*u,warp*37,5)
        const seam=abs(sin((v+.0015*sin(u*18))*(lid&&!end?7/.35:PI/.133)))
        const ao=.53+.47*clamp(seam*4)
        rgb=mix([71,36,25],[148,92,58],.41*brush+.41*fiber+.18*patina+.072*sin(24*v))
        rgb=rgb.map(c=>c*ao*(.73+.27*clamp(abs(dx-.404)*13))+(grain-.5)*14)
        if(seam>.16&&seam<.31) rgb=mix(rgb,[191,126,75],.37)
        n=K.V.norm([n[0],n[1]+.17*(fiber-.5),n[2]])
      }
      return {color:rgb.map(c=>clamp(c/255)**2.2),normal:n,roughness,metallic,emission}
    }
    return mesh
  }
  return {id:'chest',name:'Oak coffer',seed:39,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
