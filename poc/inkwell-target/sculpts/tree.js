module.exports = ({makeBuilder, makeSculpt, KIT: K}) => {
  const {sin, cos, PI, max, min} = Math
  const N = K.noise3, clamp = t => min(1,max(0,t))
  const mix = (a,b,t) => a.map((v,i)=>v+(b[i]-v)*clamp(t))
  const boughs = [
    [-1.04,2.36,.09,.56,.45,.56],[-.72,2.57,-.29,.63,.56,.55],
    [-.67,2.38,.44,.52,.4,.53],[-1.18,2.24,.43,.34,.29,.31],
    [.83,2.78,-.3,.66,.51,.62],[1.13,2.57,.2,.48,.4,.47],
    [.59,2.73,.42,.56,.46,.5],[.32,2.72,-.7,.55,.42,.46],
    [-.16,3.23,-.39,.76,.61,.68],[.36,3.38,.04,.7,.57,.68],
    [-.53,3.27,.22,.59,.52,.62],[-.04,3.25,.55,.58,.48,.51],
    [.01,3.68,.02,.66,.54,.59],[.48,3.58,-.32,.46,.41,.5],
    [.28,3.05,.81,.32,.27,.31],[-1.02,3.03,-.13,.36,.3,.37]
  ]
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B))
    function limb(path) {
      for(let i=1;i<path.length;i++) {
        const a=path[i-1], b=path[i]
        S.tube([a.slice(0,3),b.slice(0,3)],a[3],b[3],[1,2,3],{g:1,k:.092,res:.055})
      }
    }
    limb([[0,0,0,.34],[-.12,.56,0,.223],[-.09,.91,-.03,.19],[.12,1.48,0,.165],
      [.08,1.78,.01,.147],[-.22,2.35,-.09,.116],[-.14,2.68,0,.093],[.09,3.42,.06,.06]])
    limb([[0,1.23,0,.14],[-.35,1.67,.08,.11],[-.88,1.94,.09,.087],[-1,2.45,.14,.054]])
    limb([[-.74,1.88,.08,.065],[-.62,2.33,.47,.04]])
    limb([[.06,1.62,0,.142],[.39,2.01,-.14,.12],[.87,2.26,-.08,.088],[1.04,2.76,.18,.05]])
    limb([[.56,2.1,-.11,.08],[.55,2.53,.42,.05]])
    limb([[-.18,2.48,0,.082],[-.62,2.83,.16,.07],[-.78,3.2,.21,.046]])
    for(let i=0;i<7;i++) {
      const a=i*.898+.21, r=.64+.16*sin(4*a)
      limb([[-.1,.49,0,.137],[.32*sin(a)-.05,.138,.32*cos(a),.126],
        [r*sin(a+.23),-.022,r*cos(a+.23),.062]])
    }
    if(!options) {
      for(const row of boughs) S.ball(row.slice(0,3),row.slice(3),[4,5,6],{res:.1})
      S.bake()
      return B.finish()
    }
    const mesh=K.model.fromSculpt(S,{name:'Cedar',fur:false,resolution:.05,
      bounds:{min:[-1.3,-.4,-.95],max:[1.3,3.6,.95]},
      targetTriangles:(options.targetTriangles??7500)-320*boughs.length})
    mesh.points=mesh.points.map(p=>p.slice())
    mesh.faces=mesh.faces.slice()
    const {points,faces,faceMaterials,partTags}=mesh
    points.forEach(p=>p[1]=max(0,p[1]))
    const start=faces.length
    boughs.forEach(([x,y,z,w,h,d],i)=>{
      let prev
      for(let j=0;j<=9;j++) {
        const b=j*PI/9
        const ring=Array.from({length:j===0||j===9?1:20},(_,k)=>{
          const a=k*PI/10+i+.12*sin(b*3)
          const u=sin(b)*sin(a), v=cos(b), t=sin(b)*cos(a)
          const fold=sin(6*a+i+2*b)*sin(b)**2
          const r=1+.24*(N(2*u+i,2*v,2*t)-.5)+.106*fold-.086*max(0,-fold)**2
          partTags.push('leaves')
          return points.push([x+w*r*u,y+h*(r*v+.137*fold+.12*u*sin(i)),z+d*r*t])-1
        })
        if(prev) for(let k=0;k<20;k++) {
          const l=(k+1)%20
          if(j<9) faces.push([prev[k]??prev[0],ring[k],ring[l]])
          if(j>1) faces.push([prev[k],ring[l]??ring[0],prev[l]])
        }
        prev=ring
      }
    })
    while(faceMaterials.length<faces.length) faceMaterials.push(0)
    for(const p of points) p[0]*=.94
    mesh.sampleSurface=([x,y,z],n,f)=>{
      let rgb,stroke
      if(f<start) {
        const u=x+.046*sin(6*y+z*5), v=z+.039*cos(7*y+x*6)
        const grain=N(36*u,3*y,36*v), bark=N(12*u,y*2,12*v)
        rgb=mix([60,36,32],[128,91,69],bark*.72+grain*.48-.1)
        rgb=mix(rgb,[91,105,49],(N(x*17,y*12,z*17)-.54)*5*clamp(1.5-y*2))
        rgb=rgb.map(c=>c*(.42+.58*clamp(y*4))*(1-.33*clamp(y-1.6)))
        stroke=(grain-.5)*.31
      } else {
        const [cx,cy,cz,w,h,d]=boughs[Math.floor((f-start)/320)]
        const up=(y-cy)/h
        n=K.V.norm([(x/.94-cx)/w,up,(z-cz)/d])
        const dab=N(9*x+6*y,15*y,9*z-6*y), grain=N(32*x,41*y,32*z)
        const light=.36+.4*up+.13*(cy-3)+.47*(N(x*5,y*6,z*5)-.5)
        rgb=mix([37,54,35],[83,109,56],light*1.7)
        rgb=mix(rgb,[126,153,80],(light-.52)*2)
        rgb=mix(rgb,[158,169,83],clamp((dab+.24*grain-.77)*6)*clamp(light)*.73)
        rgb=rgb.map(c=>c+21*(grain+dab-1))
        stroke=(dab-.5)*.35
      }
      return {color:rgb.map(c=>clamp(c/255)**2.2),metallic:0,roughness:.88+stroke*.2,
        normal:K.V.norm([n[0]+stroke,n[1],n[2]-stroke])}
    }
    return mesh
  }
  return {id:'tree',name:'Cedar',seed:17,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
