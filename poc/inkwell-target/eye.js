// Both catchlights face the same light source, even on the mirrored half.
module.exports = function eye(x,y,iris,fade,mix) {
  const d=Math.hypot(x,y)
  let rgb=mix([39,18,28],iris,fade(.90,.78,d)*(.62+.38*fade(.5,-.5,y)))
  rgb=mix(rgb,[20,11,20],fade(.735,.645,Math.hypot(x,y-.075)))
  const light=Math.max(fade(.31,.21,Math.hypot(x+.23,y-.41)),
    fade(.145,.07,Math.hypot(x-.33,y+.2)))
  return {rgb:mix(rgb,[255,255,255],light), alpha:fade(1.08,.98,d),
    emission:rgb.map(v=>.08*v/255+.06*light)}
}
