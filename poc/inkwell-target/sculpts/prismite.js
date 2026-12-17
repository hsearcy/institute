const guardian = require('../guardian')
const {abs, atan2, cos, floor, hypot, max, min, PI, sin, round} = Math

module.exports = kit => {
  // Reduce the connected surface before skinning so part seams do not lock tiny faces.
  const {KIT:K}=kit
  const modelTools={...K.model,fromSculpt(source,options) {
    const {points,faces}=options.topology
    const result=K.procedural.geometry.simplifyQEM({points,triangles:faces},
      {target:options.targetTriangles,minNormal:.18,maxPairs:7000000})
    if(result.status!=='ok') throw Error('Prismite reduction failed: '+result.status)
    return K.model.fromSculpt(source,{...options,simplifyTopology:false,
      topology:{points:result.points,faces:result.triangles,closed:true}})
  }}
  const creature = guardian({...kit,KIT:{...K,model:modelTools}}, {
    name:'Prismite', seed:193, triangles:14000, tetrahedra:true, resolution:.0152, res:.021,
    bounds:{min:[-.56,-.024,-.608], max:[.56,1.197,.442]},
    carve:(d,x,y,z)=>max(d,.031-y)
  }, sculpt)
  const build = creature.model
  creature.model = (...args) => {
    const model = build(...args)
    // Keep the sole above the ground snap until after mesh reduction.
    for(const p of model.meshes[0].points) if(p[1]<.11 && p[2]>-.1) p[1]=max(0,(p[1]-.031)*.11/.079)
    const weights = model.meshes[0].weights
    if(model.joints.length!==7 || weights.some(row =>
      row.some(([j,w])=>j<0 || j>=7 || w<0 || !Number.isFinite(w)) ||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5))
      throw Error('Invalid Prismite skin')
    return model
  }
  return creature
}

function sculpt({joint,ball,sweep,B,mix,fade}) {
  joint('body',[0,.413,0])
  joint('head',[0,.614,.135],.125)
  joint('tail',[0,.274,-.329],.115)
  joint('wingL',[.181,.621,-.219],.078)
  joint('wingR',[-.181,.621,-.219],.078)
  joint('legL',[.164,.219,.026],.092)
  joint('legR',[-.164,.219,.026],.092)

  // Keep the paint on its own solid where plates overlap.
  const parts=[]
  function add(kind,shape,sd) {
    if(sd) shape.sd=sd
    parts.push({kind,shape})
    return shape
  }
  const seam=(x,y)=>{
    const h=y-.78*x*x-.018*fade(0,.047,x)
    return min(x,abs(h-.226),abs(h-.322),abs(h-.421),abs(h-.523))
  }
  const belly=add('belly',ball('body',[0,.419,.048],[.28,.285,.25],.016))
  const base=belly.sd
  belly.sd=(x,y,z)=>base(x,y,z)+.003*fade(.018,0,seam(abs(x),y))*fade(.06,.2,z)
  // Stagger the planes in each row of sapphire. Use the same plane for its tint.
  function sapphire(x,y,z,tint=false) {
    const a=atan2(x,z), r=hypot(x,z), row=round(atan2(y,r)*5/PI)
    let plane=-Infinity, tone
    for(let j=max(-2,row-1);j<=min(2,row+1);j++) {
      const b=j*PI/5, step=2*PI/round(16*cos(b)), i=round(a/step-.47*j)
      const d=r*cos(a-(i+.47*j)*step)*cos(b)+y*sin(b)
      if(d>plane) { plane=d; tone=sin(47*i+76*j) }
    }
    return tint ? tone : .56*hypot(r,y)+.44*max(plane,abs(y))*1.016
  }
  add('hood',ball('head',[0,.755,.103],.28,.023),(x,y,z)=>
    sapphire(x,(y-.755)*1.205,(z-.103)*1.13)-.27)
  add('hood',ball('head',[0,.707,.187],[.26,.173,.208],.045))

  // Local vertical and depth axes on the tilted lantern shell.
  const up=(y,z)=>.906*(y-.426)+.423*(z+.063)
  const back=(y,z)=>.423*(y-.426)-.906*(z+.063)
  const frame=(x,v,w)=>[x,.426+.906*v+.423*w,-.063+.423*v-.906*w]
  add('shell',ball('body',[0,.426,-.063],.35,.005),(x,y,z)=>{
    const v=up(y,z),w=back(y,z)
    return max(sapphire(x,v,w*1.17)-.325,-w-.015)
  })
  add('brass',ball('body',[0,.426,-.063],.36,.004),(x,y,z)=>
    hypot(hypot(x,up(y,z))-.318,back(y,z))-.023)
  const dome=(a,b,h=0)=>frame((.325+h)*sin(a)*cos(b),(.325+h)*sin(b),(.278+h)*cos(a)*cos(b))
  const arc=(fn,count=20)=>Array.from({length:count+1},(_,i)=>fn(i/count))
  for(const a of [0,-.69,.69])
    add('brass',sweep('body',arc(t=>dome(a,-.93+1.91*t,-.003)),a===0?.033:.021,a===0?.033:.021,.004))
  for(const b of [-.79,.84]){
    add('brass',sweep('body',arc(t=>dome(PI*(t-.5),b,-.003)),.025,.025,.005))
    for(const a of [0,-.69,.69,-1.47,1.47])
      add('stud',ball('body',dome(a,b,.022),.016,.002))
  }
  for(const b of [-.19,.46])
    add('stud',ball('body',dome(0,b,.029),.016,.002))

  // The bezel and the cut stone share a downward-pointing optical axis.
  const axial=(y,z)=>-.678*(y-.274)-.735*(z+.329)
  const radial=(y,z)=>.735*(y-.274)-.678*(z+.329)
  add('collar',ball('tail',[0,.274,-.329],.213,.006),(x,y,z)=>{
    const t=axial(y,z), r=hypot(x,radial(y,z))
    return max(r-.16+.145*t,abs(t+.015)-.085+.42*r*r)-.007
  })
  const cut=(x,v)=>hypot(x,v)*cos(atan2(v,x)-PI/4*round(atan2(v,x)*4/PI))
  add('gem',ball('tail',[0,.157,-.449],.18,.003),(x,y,z)=>{
    const t=axial(y,z), v=radial(y,z), r=cut(x,v)
    return max(.037-t,r-.086-.185*t,r+.86*t-.27,
      .78*cut(.924*x-.383*v,.383*x+.924*v)+t-.302)
  })

  // Each wing has a raised central ridge and five sloping panes.
  const outline=[[.156,.628],[.354,.811],[.535,.864],[.456,.675],[.331,.597]]
  const panes=outline.map(([x,y],i)=>{
    const [a,b]=outline[(i+1)%outline.length], dx=a-x,dy=b-y
    const h=(.37-x)*dy-(.719-y)*dx
    return (u,v)=>((u-x)*dy-(v-y)*dx)/h
  })
  const wingZ=x=>-.219-.32*(x-.17)
  for(const s of [1,-1]){
    const side=s>0?'L':'R', leg='leg'+side
    add('brass',ball('body',[s*.174,.616,-.223],[.048,.053,.052],.005))
    add('stud',ball('body',[s*.177,.595,-.266],.015,.002))
    add('brass',sweep('body',arc(t=>dome(s*1.36,-.8+1.67*t,-.005)),.015,.015,.003))
    for(const b of [-.78,.78])
      add('stud',ball('body',dome(s*1.36,b,.018),.016,.002))
    add('wing',ball('wing'+side,[s*.343,.712,-.275],.255,.003),(X,y,z)=>{
      const x=X*s, h=min(...panes.map(f=>f(x,y)))
      return max(-.075*h,abs(z-wingZ(x))-.013-.041*h)
    })
    add('hood',ball('head',[s*.117,.766,.275],[.126,.129,.103],.069))
    const tip=[s*.222,1.119,.202]
    const bolt=[[s*.09,.905,.208],[s*.129,1.049,.205],[s*.163,1.006,.203],tip]
    for(let i=0;i<3;i++)
      add('brass',sweep('head',bolt.slice(i,i+2),.017,.015,.002))
    add('orb',ball('head',tip,.043,.002))

    add('armor',sweep('body',[[s*.201,.492,.169],[s*.221,.438,.218]],.053,.044,.004))
    add('armor',sweep('body',[[s*.23,.428,.23],[s*.178,.378,.276]],.05,.048,.003))
    add('armor',ball('body',[s*.147,.351,.301],[.042,.039,.037],.003))
    for(const i of [-1,1])
      add('armor',sweep('body',[[s*.144,.35,.31],[s*(.105+.012*i),.343+.021*i,.328]],.021,.015,.003))

    add('armor',sweep(leg,[[s*.16,.218,.018],[s*.175,.153,.056]],.075,.071,.009))
    add('armor',sweep(leg,[[s*.176,.119,.047],[s*.165,.068,.052]],.054,.05,.004))
    add('armor',ball(leg,[s*.184,.034,.09],[.066,.044,.088],.004))
  }

  function sampleSurface([X,y,z],n) {
    const x=abs(X)
    let d=Infinity, next=Infinity, kind
    for(const {kind:k,shape:{sd,bc,br}} of parts) {
      if((X-bc[0])**2+(y-bc[1])**2+(z-bc[2])**2>(br+.05)**2) continue
      const dist=sd(X,y,z)
      if(dist<d) { next=d; d=dist; kind=k }
      else next=min(next,dist)
    }
    const grain=B.n3(57*X,23*y,42*z)-.5
    const stroke=B.n3(19*X,11*y,23*z)-.5
    let shade=.97+.08*grain+.12*stroke-.34*fade(.016,.001,next-d)
    let c,roughness=.28,metallic=0,emission=[0,0,0]
    const light=n[1]*.7+n[2]*.13-n[0]*.28
    if(kind==='hood'||kind==='shell') {
      const h=kind==='hood'?y-.755:up(y,z)
      const facet=kind==='hood' ? sapphire(X,h*1.205,(z-.103)*1.13,true)
        : sapphire(X,h,back(y,z)*1.17,true)
      c=mix([23,35,70],[75,121,163],fade(-.47,1.1,light+.27*facet+.45*h))
      if(kind==='hood' && z>.21) {
        const rim=z-.263-.072*fade(.131,0,x)*fade(.774,.859,y)-.79*max(0,y-.836)
        const face=fade(-.003,.003,rim)
        const u=(x-.12)/.059, v=(y-.754)/.069, r=hypot(u,v)
        let ivory=mix([223,157,108],[234,210,172],fade(.57,.752,y))
        ivory=mix(ivory,[108,54,34],.38*fade(1.17,.98,r))
        ivory=mix(ivory,[236,139,91],.32*fade(1,0,hypot((x-.169)/.067,(y-.682)/.025)))
        const mouth=fade(.007,.002,hypot(max(0,x-.031),y-.657-1.5*x*x))
        ivory=mix(ivory,[60,31,27],mouth)
        shade=(.94-.04*fade(.705,.562,y))*(1-.46*fade(.013,0,abs(rim)))
        c=mix(c,ivory,face)
        roughness+=.36*face
        if(r<1.04 && face>.5) {
          const iris=fade(.96,.84,r+.06*v)
          const pupil=fade(1.07,.94,hypot((u+.045)/.64,(v-.093)/.66))
          c=mix([23,19,36],mix([11,71,112],[59,214,224],fade(.13,-.94,v)),iris)
          c=mix(c,mix([5,17,36],[13,65,92],fade(.15,-.57,v)),pupil)
          const a=u*Math.sign(X)
          const glint=max(fade(.26,.19,hypot(a+.27,v-.35)),fade(.129,.07,hypot(a-.34,v-.12)))
          c=mix(c,[255,255,255],glint)
          const glow=.086*(1-pupil)*iris
          emission=[glint*.6,glint*.6+glow,glint*.6+glow]
          shade=1
          roughness=.2
        }
      }
    } else if(kind==='belly') {
      c=mix([206,144,96],[231,201,163],fade(.115,.43,y))
      const line=seam(x,y)
      c=mix(c,[157,92,60],.52*fade(.008,.001,line))
      shade*=1-.26*fade(.47,.567,y)+.09*fade(.014,.002,abs(line-.015))
      roughness=.57
    } else if(kind==='armor') {
      c=mix([17,26,57],[69,100,146],fade(-.63,.88,light))
      shade*=1-.26*fade(.07,.01,y)
      if(y<.19) shade*=1-.4*fade(.009,0,abs(y-.109+.17*z))
    } else if(kind==='wing') {
      const edges=panes.map(f=>f(x,y)), h=min(...edges)
      const i=edges.indexOf(h)
      const ridge=edges.sort((a,b)=>a-b)[1]-h
      c=mix([48,132,157],[171,225,228],[.57,.91,.32,.55,.1][i])
      c=mix(c,[241,255,250],.8*fade(.1,0,ridge))
      roughness=.2
      emission=[.035,.18,.18]
      if(i<2 && h<.152) kind='brass'
    } else if(kind==='orb') {
      c=mix([13,155,211],[141,255,252],fade(-.7,.8,light))
      c=mix(c,[255,255,255],fade(.016,.006,hypot(X-Math.sign(X)*.222+.012,y-1.135)))
      emission=[.022,.41,.45]
      roughness=.18
    } else if(kind==='gem') {
      const v=radial(y,z), a=atan2(v,X), t=axial(y,z)
      const flash=cos(9*floor(a*4/PI+.5)+4*(t>.156)+2*(t>.213))
      c=mix([240,120,9],[255,245,142],.57+.38*flash)
      emission=[.48,.306,.031]
      roughness=.2
    }
    if(kind==='brass'||kind==='stud'||kind==='collar') {
      c=mix([146,76,32],[255,210,113],fade(-.67,.83,light))
      metallic=.65
      roughness=.35
      emission=[0,0,0]
      if(kind==='stud') shade*=.82+.34*light
      if(kind==='collar') {
        const edge=abs(axial(y,z)-.034)
        shade*=1-.48*fade(.009,0,abs(edge-.015))
        if(edge<.01) {
          c=[86,246,255]
          emission=[.04,.37,.41]
          metallic=0
        }
      }
    }
    return {color:c.map(a=>min(1,a*shade/255)**2.2),normal:n,metallic,roughness,emission}
  }

  function pose(t,dt,pup) {
    const a=2*PI*t/3
    pup.pose.head={rot:[2*sin(a),4*sin(a),2*cos(a)]}
    pup.pose.wingL={rot:[0,0,5*sin(2*a)]}
    pup.pose.wingR={rot:[0,0,-5*sin(2*a)]}
    pup.pose.tail={rot:[4*cos(a),0,0]}
  }
  return {sampleSurface,pose}
}
