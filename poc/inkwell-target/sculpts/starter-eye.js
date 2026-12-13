// Project both eyes in face space so the catchlights share one light source.
module.exports = function eye(X,y,cx,cy,rx,ry,iris) {
  const u=(Math.abs(X)-cx)/rx, v=(y-cy)/ry
  const r=Math.hypot(u,v)
  if(r>1) return
  const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*Math.min(1,Math.max(0,t)))
  const d=Math.hypot(u+.07,v-.055)
  let c=mix(iris,[iris[0]+36,iris[1]+34,iris[2]+12],(-v-.44)*1.8)
  c=mix(c,[19,14,26],(v+.15)*1.2)
  c=mix(c,[30,17,27],(r-.9+.035*v)*11)
  c=mix(c,[17,11,21],(.695-d)*14)
  const dx=Math.sign(X)*u
  c=mix(c,[255,255,255],(.16-Math.hypot(dx-.32,(v+.4)*1.16))*13)
  c=mix(c,[255,255,255],(.29-Math.hypot(dx+.28,(v-.34)*1.16))*12)
  const shimmer=d>.69 && r<.8 ? .08 : 0
  return {color:c.map(a=>(a/255)**2.2),roughness:.21,metallic:0,
    emission:iris.map(a=>a/255*shimmer)}
}
