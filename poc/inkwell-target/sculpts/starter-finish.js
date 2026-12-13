const eyePaint = require('./starter-eye')
const { abs, hypot, max, min } = Math
function fade(a,b,x) {
  const t=max(0,min(1,(x-a)/(b-a)))
  return t*t*(3-2*t)
}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)

function portrait(cx,cy,rx,ry,iris) {
  const radius=(x,y)=>hypot((abs(x)-cx)/rx,(y-cy)/ry)
  return {
    // Recess the orbital rim around a slightly convex eye.
    depth(x,y) {
      const r=radius(x,y)
      return .009*fade(1.1,0,r)-.002*fade(.55,0,abs(r-1))
    },
    shadow(x,y) {
      return fade(1.52,1,radius(x,y))*(.08+.19*fade(cy-.05,cy+.06,y))
    },
    paint(x,y,n) {
      const eye=eyePaint(x,y,cx,cy,rx,ry,iris)
      if(eye) return {...eye,roughness:.36,normal:n}
    }
  }
}

// Sample the original smooth field before decimation. Short probes shade
// creases, while longer probes pick up nearby overhangs.
function finish(mesh,field,sample,depth) {
  const {sdf}=field
  mesh.points=mesh.points.map(([x,y,z])=>[x,max(0,y-.018*fade(.08,.018,y)),z+depth(x,y,z)])
  mesh.sampleSurface=([x,y,z],fallback)=>{
    const h=.006
    const d=(a,b,c)=>sdf(a,b,c-depth(a,b,c))
    const dx=d(x+h,y,z)-d(x-h,y,z), dy=d(x,y+h,z)-d(x,y-h,z), dz=d(x,y,z+h)-d(x,y,z-h)
    const len=hypot(dx,dy,dz)
    const n=len>.001 ? [dx/len,dy/len,dz/len] : fallback
    const offset=d(x,y,z)
    const blocked=t=>fade(1,.12,(d(x+t*n[0],y+t*n[1],z+t*n[2])-offset)/t)
    const ao=1-.23*blocked(.042)-.25*blocked(.127)
    return sample([x,y,z],n,ao)
  }
}
// Layer broken, tapered strokes in local coordinates, with a narrow
// highlight on the leading edge of each loaded brush.
function strokes(B,u,v,w) {
  const broad=B.n3(u*23,v*5,w*19)
  const tips=B.n3(u*51,v*10,w*33)
  const paint=broad+.16*(tips-.5)
  return .13*(paint-.5)+.078*fade(.56,.62,paint)-.048*fade(.4,.34,paint)
    +.054*fade(.65,.72,tips)-.017
}
module.exports={fade,mix,portrait,finish,strokes}

