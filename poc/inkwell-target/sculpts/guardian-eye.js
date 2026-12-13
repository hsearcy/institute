// Local eye coordinates run from -1 to 1. Keep both reflections on the same side.
module.exports = function guardianEye(u,v,iris,light,fade,mix,lids=false){
  const r=Math.hypot(u,v)
  if(r>1) return
  const pupil=Math.hypot(u/.635,(v-.025)/.69)
  const rim=lids?fade(.78,.98,r+.135*v):fade(.8,.96,r+.055*v)
  const dark=fade(1.06,.93,pupil)
  let c=mix(iris,light,fade(.32,-.71,v))
  if(lids) c=mix(c,[62,24,22],.78*fade(.06,.75,v))
  const edge=lids?mix([99,49,30],[29,14,24],fade(-.9,.1,v)):[31,17,28]
  c=mix(c,edge,rim)
  c=mix(c,mix([19,10,19],[58,42,54],fade(.05,.62,v)),dark)
  const dot=fade(.285,.22,Math.hypot(u+.28,v-.3))
  const glint=fade(.16,.095,Math.hypot(u-.29,v+.34))
  c=mix(c,[255,255,255],Math.max(dot,glint))
  const shimmer=(.09-(lids?.075*fade(0,.65,v):0))*(1-dark)*(1-rim)*(1-dot)*(1-glint)
  return {color:c.map(a=>(a/255)**2.2),roughness:.22,metallic:0,
    emission:light.map(a=>a/255*shimmer)}
}
