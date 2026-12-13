// Shared by the two upright creatures. All distances are in model units.
function fade(a,b,x) {
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return t*t*(3-2*t)
}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)

function eye(u,v,shadow,light,base,n){
  const r=Math.hypot(u,v)
  if(r>1.38) return
  const lid=fade(-.3,.7,v)
  const rim=fade(.99-.13*lid,.9-.13*lid,r)
  const iris=mix(shadow,light,fade(.35,-.8,v))
  let c=mix([33,18,29],iris,rim)
  c=mix(c,[18,11,24],fade(.72,.64,Math.hypot(u,v-.055)))
  const glint=Math.max(fade(.265,.205,Math.hypot(u+.25,v-.36)),fade(.13,.065,Math.hypot(u-.32,v+.24)))
  const socket=base.map(a=>a*(1-(.19+.48*lid)*fade(1.38,1,r)))
  c=mix(socket,mix(c,[251,248,241],glint),fade(1.04,.97,r))
  return {color:c.map(a=>(a/255)**2.2),normal:n,metallic:0,roughness:.26,
    emission:iris.map(a=>.055*a/255*rim*fade(.66,.76,r)+.08*glint)}
}

function finish(mesh,S,sample,eyeX,eyeY,front){
  mesh.points=mesh.points.map(([x,y,z])=>{
    if(z>front){
      const u=(Math.abs(x)-eyeX)/.073,v=(y-eyeY)/.09
      const r=Math.hypot(u,v)
      // Recess the socket and lift its upper lip.
      z+=fade(front,front+.04,z)*(.018*fade(.2,.95,v)*fade(.42,0,Math.abs(r-1.12))-.014*fade(1.26,.92,r)+.019*fade(.92,0,r))
    }
    return [x,y<.024?0:y,z]
  })
  mesh.sampleSurface=(p,n,f)=>{
    const result=sample(p,n,f)
    if(result.roughness<.3) return result
    const open=h=>fade(0,h,S.sdf(p[0]+h*n[0],p[1]+h*n[1],p[2]+h*n[2]))
    const ao=.45+.29*open(.052)+.26*open(.13)
    result.color=result.color.map(a=>a*ao)
    return result
  }
}
module.exports={fade,mix,eye,finish}
