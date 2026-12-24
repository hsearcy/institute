const {shipyard}=require('./dock-shack.js')
const {PI,cos,sin,abs,min}=Math

module.exports=kit=>{
  const id='starfall-prism-obelisk', name='Starfall Prism Obelisk'
  const {V}=kit.KIT
  function build(seed,options) {
    const slate=[58,70,98], marble=[184,192,206], ink=[38,46,76]
    const gold=[212,164,66], bronze=[116,76,34], gilt=[248,206,106]
    const cyan=[44,180,232], violet=[138,64,218]
    const {sweep,face,circle,finish,range,tau,clamp,mix,hash,N}=shipyard(kit,seed,{
      slate,marble,ink,gold,bronze,gilt,cyan,violet,band:gold,dial:ink,vein:cyan,iris:violet
    },{slate:.85,marble:1.5,band:1.6,dial:1.8,cyan:1.45,violet:1.45,vein:1.6,iris:1.6})
    const radius=y=>.51-.063*y
    const octagon=(tag,rows)=>sweep(tag,rows.map(([y,r])=>
      [[-.65,1],[.65,1],[1,.65],[1,-.65],[.65,-1],[-.65,-1],[-1,-.65],[-1,.65]]
        .map(([x,z])=>[x*r,y,z*r])))

    // Offset the radial joints of the two broken plinth courses.
    for(const tier of [0,1]) for(let i=0;i<8;i++) {
      face((i+.5*tier)*PI/4)
      const low=tier?.35:0, high=(tier?.71:.38)+.052*hash(i+12*tier)
      const r=(tier?.62:.86)+.08*hash(i+5)
      sweep(tier?'marble':'slate',[[low,-.067],[low+.057,0],[high-.09,-.016],
        [high-.052,.004],[high,-.056]].map(([y,d])=>{
        const z=r+d, w=z*.414-.01
        return [[-w,z],[w,z],[.077,.19],[-.077,.19]].map(([x,f])=>[x,y,f])
      }))
    }
    for(let i=0;i<11;i++) {
      const a=i*tau/11+.15
      face(a)
      const h=.37+.56*hash(i+31), w=.22+.17*hash(i+9)
      const d=.802+.032*sin(3*a)
      sweep('slate',[[0,.91],[.18,1],[.54,.94],[.61,1],[.91,.89],[1,.62]].map(([t,r])=>
        range(8,j=>{
          const b=tau*j/8, k=r*(.87+.17*hash(i*9+j))
          return [w*(sin(b)*k+.21*t*cos(4*a)),h*t*(1-.27*cos(b)+.13*sin(b+3*a)),d+.307*k*cos(b)-.053*t]
        })))
    }
    face(0)
    octagon('slate',[[0,.52],[.78,.52],[.83,.556],[.914,.556],[1,.47],[1.34,.43]])
    octagon('marble',[[1.2,radius(1.2)],[3.268,radius(3.268)],[3.357,.275],[3.89,.046]])
    octagon('gold',[[3.248,.292],[3.28,.334],[3.323,.318],[3.37,.264]])
    octagon('gilt',[[3.626,.154],[3.674,.186],[3.812,.105]])
    const bands=[1.25,2.24,3.128]
    for(const y of bands) {
      face(0)
      octagon('band',[[-.128,-.018],[-.096,.062],[-.067,.062],[-.049,.039],
        [.049,.039],[.067,.062],[.096,.062],[.128,-.018]].map(([t,d])=>[y+t,radius(y+t)+d]))
      for(let i=0;i<4;i++) {
        face((i+.5)*PI/2)
        sweep('gold',[[-.196,.036],[-.113,.081],[.113,.081],[.196,.036]].map(([t,w])=>{
          const r=radius(y+t)*1.65/Math.SQRT2
          return [[-w,.078],[0,.105],[w,.078],[w,-.024],[-w,-.024]].map(([x,d])=>[x,y+t,r+d])
        }))
        face(i*PI/2)
        for(const side of [-1,1]) {
          const x=radius(y)*.53*side
          sweep('gilt',[[.026,.038],[.055,.04],[.076,.021]].map(([d,r])=>
            circle(x,y,r,6).map(([u,v])=>[u,v,radius(v)+d])),{round:true})
        }
      }
    }

    // The spine and the compass follow the same taper as the stone.
    for(let side=0;side<4;side++) {
      face(side*PI/2)
      const relief=(tag,outline,depths)=>sweep(tag,depths.map(d=>
        outline.map(([x,y])=>[x,y,radius(y)+d])))
      for(const s of [-1,1]) {
        const x=y=>s*radius(y)*.47
        const flute=[[1.33,.014],[1.47,.042],[2.96,.03],[3.08,.01]]
        relief('slate',[...flute.map(([y,w])=>[x(y)+w,y]),
          ...flute.reverse().map(([y,w])=>[x(y)-w,y])],[-.021,.009])
      }
      for(const [y,h] of [[1.75,.42],[2.7,.38]]) {
        const lozenge=w=>[[0,y-h],[w,y-h+.095],[w,y+h-.095],[0,y+h],[-w,y+h-.095],[-w,y-h+.095]]
        relief('ink',lozenge(.082),[-.022,.013])
        relief(side%2?'iris':'vein',lozenge(.034),[.009,.021])
      }
      const y=2.24
      sweep('gold',[[.014,.197],[.083,.249],[.114,.234],[.114,.201],[.096,.188]].map(([d,r])=>
        circle(0,y,r,16).map(([x,v])=>[x,v,radius(v)+d])),{round:true,ends:['bronze','dial']})
      for(let i=0;i<8;i++) {
        const a=i*PI/4, r=i%2?.167:i%4?.27:.358, w=i%2?.032:.064
        relief(i%2?'vein':'gilt',[[0,.022],[w,.092],[0,r],[-w,.092]].map(([x,v])=>
          [x*cos(a)+v*sin(a),y+v*cos(a)-x*sin(a)]),[.091,i%2?.12:.14])
      }
      sweep('iris',[[.092,.081],[.151,.081],[.19,.024]].map(([d,r])=>
        circle(0,y,r,8).map(([x,v])=>[x,v,radius(v)+d])))
    }

    face(0)
    const roots=[]
    function prism(tag,root,tip,r,angle) {
      const delta=V.sub(tip,root), axis=V.norm(delta), length=V.len(delta)
      const u=V.norm(V.cross(axis,[0,0,1])), v=V.cross(axis,u)
      roots.push({tag,root,delta,length,r})
      sweep(tag,[[0,.76],[length-1.58*r,1],[length-1.39*r,.94],[length,.034]].map(([d,w])=>
        range(12,j=>{
          const a=angle+Math.floor(j/2)*PI/3+(j%2?.049:-.049)
          const h=d>0&&d<length?d+r*.21*cos(a*2+angle):d
          return V.mad(V.mad(V.mad(root,axis,h),u,r*w*cos(a)),v,r*w*sin(a))
        })))
    }
    prism('cyan',[0,3.725,0],[0,4.136,0],.111,.16)
    function spray(a,d,y,R,Y,r,twist) {
      const polar=(a,y,r)=>[sin(a)*r,y,cos(a)*r]
      const root=polar(a,y,d)
      prism('violet',root,polar(a+twist,Y,R),r,a)
      prism('cyan',root,polar(a-.34,Y-.34,R+.074),r*.68,a+.38)
      prism('violet',root,polar(a+.42,Y-.51,R+.056),r*.51,a+.86)
    }
    spray(-1.38,.23,1.36,1.03648,3.055,.19,-.05)
    spray(1.98,.21,1.34,1.04,2.63,.18,.12)
    spray(-.71,.46,.29,1.04,1.74,.19,.09)
    spray(.94,.47,.26,1.06,2.01,.204,-.03)
    spray(2.66,.48,.26,.98,1.58,.176,.03)
    spray(3.99,.44,.32,1.07,1.88,.19,.1)

    prism('cyan',[.04,.31,.67],[.24,1.083,1.1],.117,.28)
    prism('violet',[.04,.29,.67],[-.14,.872,1.065],.095,.12)
    prism('cyan',[-.13,.3,-.68],[-.34,1.21,-1.08049],.129,.37)

    return finish(id,name,options,(m,{tag,x,y,z,a,b,w,h,n,edge,variation,wash,dab,grain})=>{
      const stroke=N(5*x,46*y+7*x-4*z,6*z)
      const lip=clamp(1-edge*55)
      if(tag==='violet'||tag==='cyan'||tag==='vein'||tag==='iris') {
        const gem=tag==='violet'||tag==='cyan', blue=tag==='cyan'||tag==='vein'
        const t=gem?clamp(b/h):.69
        const facet=sin(4*n[0]+7*n[2]+variation)
        const shine=gem?clamp(.67*t+.34*facet+.28*lip+.12*stroke):.74
        m.rgb=mix(blue?cyan:violet,blue?[168,248,255]:[216,150,255],shine)
        m.light=gem?.48+.31*t+.2*facet+.08*lip:.76
        const e=gem?.014+.11*shine**2+.03*lip*t:.13
        m.emission=blue?[.07*e,.72*e,e]:[.41*e,.084*e,e]
        m.roughness=.2+.04*grain
        m.du=m.dv=0
      } else if(tag==='slate'||tag==='marble') {
        const light=tag==='marble'
        const strata=sin(34*y+4*x-3*z+3*wash+1.4*dab)
        const vein=clamp(-6*strata-4.8)*clamp(.58+wash+stroke)
        const tone=.51+.5*wash+.51*stroke+.35*variation+.21*n[1]+.13*strata
        m.rgb=light?mix([126,142,168],marble,tone):mix(slate,[112,128,156],tone)
        m.light=(light?.83:1)+.12*lip+.14*dab+.13*grain-.23*vein-.22*clamp(1-3*y)
        m.dv+=.17*stroke+.09*vein
        for(const {root,delta,r,length,tag} of roots) {
          const q=V.sub([x,y,z],root)
          const dist=V.len(V.mad(q,delta,-clamp(V.dot(q,delta)/length**2)))
          if(dist<r+.25) m.rgb=mix(m.rgb,tag==='cyan'?cyan:violet,.48*clamp(1-4*(dist-r)))
        }
      } else if(tag==='ink'||tag==='dial') {
        m.light=.66+.22*wash
      } else {
        const hammer=N(32*x,37*y,32*z)
        const dy=min(abs(y-bands[0]),abs(y-bands[1]),abs(y-bands[2]))
        const ticks=tag==='band'?clamp(2-abs(sin(42*(a-w/2)))*4)*clamp(2-34*dy):0
        m.rgb=mix(m.rgb,gilt,.7*lip+.36*n[1]+.37*hammer)
        m.rgb=mix(m.rgb,bronze,ticks+.24*clamp(-n[1]*2))
        m.light=.74+.19*wash+.26*hammer+.12*grain+.06*lip
        m.metallic=.61
        m.roughness=.34+.08*hammer
        m.du+=.15*hammer
      }
    })
  }
  return {id,name,seed:67,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
