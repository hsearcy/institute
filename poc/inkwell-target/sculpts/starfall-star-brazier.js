const {shipyard}=require('./dock-shack.js')
const {PI,sin,cos,abs,atan2,hypot}=Math

module.exports=kit=>{
  const id='starfall-star-brazier', name='Starfall Star Brazier'
  function build(seed,options) {
    const marble=[126,142,168], slate=[42,48,80], amber=[255,186,56], violet=[152,72,226]
    const {face,sweep,post,cast,range,circle,tau,finish,mix,N,clamp,vertex,grid}=shipyard(kit,seed,{
      marble,flute:marble,slate,bronze:[112,72,34],brass:[212,164,66],gilt:[250,210,110],
      petal:[190,116,42],heart:amber,tongue:violet,ember:amber
    },{heart:2.3,tongue:1.8,ember:1.4,flute:1.3,bronze:.75})
    const polar=(a,y,r)=>[r*sin(a),y,r*cos(a)]
    const tier=(tag,rows,n=24,ends)=>post(tag,0,0,rows,n,ends)
    const oct=(tag,rows)=>sweep(tag,rows.map(([y,r])=>range(8,j=>polar((j+.5)*PI/4,y,r/cos(PI/8)))))
    const stud=(y,z,r)=>sweep('gilt',[[-.6,1],[.32,.97],[.74,.52]].map(([d,k])=>
      circle(0,y,k*r,6).map(([x,h])=>[x,h,z+d*r])),{round:true})
    function star(y,z,r) {
      for(let j=0;j<4;j++) {
        const a=j*PI/2
        cast('gilt',[[0,0],[.27,.27],[0,1],[-.27,.27]].map(([x,h])=>
          [r*(x*cos(a)+h*sin(a)),y+r*(h*cos(a)-x*sin(a))]),z,.026)
      }
    }

    oct('slate',[[0,.584],[.04,.61],[.112,.61],[.154,.573]])
    oct('brass',[[.136,.566],[.155,.587],[.184,.587],[.204,.551]])
    oct('marble',[[.18,.576],[.23,.576],[.285,.495],[.6,.495],[.633,.536],[.686,.536],[.74,.442]])
    oct('slate',[[.665,.541],[.697,.541],[.745,.467],[.785,.461]])
    oct('gilt',[[.742,.471],[.767,.471]])
    for(let i=0;i<8;i++) {
      face((i+.5)*PI/4)
      sweep('brass',[[.142,.599,.039],[.193,.609,.068],[.242,.608,.074],[.29,.556,.063],[.481,.536,.038],
        [.569,.548,.058],[.62,.567,.069],[.672,.562,.055]].map(([y,z,w])=>
        [[-w,z],[0,z+.032],[w,z],[.74*w,z-.068],[-.74*w,z-.068]].map(([u,v])=>[u,y,v])))
      stud(.2,.635,.033)
      stud(.611,.589,.027)
      if(i%2) continue
      face(i*PI/4)
      sweep('brass',[[.475,.18],[.516,.18],[.529,.156],[.512,.142]].map(([z,r])=>
        circle(0,.448,r,8).map(([x,y])=>[x,y,z])),{ends:['bronze','slate']})
      star(.448,.524,.132)
    }
    face(0)
    tier('brass',[[.772,.364],[.806,.402],[.848,.402],[.884,.355],[.905,.309],[.954,.306]])
    tier('gilt',[[.914,.304],[.935,.335],[.962,.328],[.976,.288]])
    sweep('flute',[[.93,.298,0],[1.013,.296,1],[1.68,.247,1],[1.813,.26,0]].map(([y,r,d])=>
      range(48,j=>polar(tau*j/48,y,r-d*[0,.009,.046,.009][j%4]))))
    tier('slate',[[1.29,.27],[1.31,.297],[1.438,.297],[1.46,.265]])
    for(const h of [1.305,1.421]) tier('brass',[[h,.298],[h+.012,.311],[h+.028,.3]])
    for(let i=0;i<8;i++) {
      face(i*PI/4)
      star(1.377,.302,.06)
    }
    face(0)
    tier('brass',[[1.734,.236],[1.755,.286],[1.789,.29],[1.82,.267]])
    tier('marble',[[1.794,.251],[1.881,.286],[1.953,.381],[2.014,.412]],16)
    tier('brass',[[1.973,.397],[2.006,.437],[2.045,.437],[2.068,.387]])
    for(let i=0;i<4;i++) {
      face(i*PI/2)
      const curl=[[1.62,.209,.033],[1.71,.289,.048],[1.85,.318,.061],[1.962,.381,.055],
        [1.969,.455,.046],[1.925,.493,.041],[1.871,.486,.035],[1.848,.449,.028],[1.872,.425,.019]]
      sweep('brass',curl.map(([y,z,r],j)=>{
        const [Y,Z]=curl[j+1]||curl[j], [h,d]=curl[j-1]||curl[j], a=atan2(Z-d,Y-h)
        return range(6,k=>[1.26*r*sin(k*PI/3),y-r*cos(k*PI/3)*sin(a),z+r*cos(k*PI/3)*cos(a)])
      }),{side:j=>j===0||j===5?'gilt':'bronze'})
    }
    face(0)
    // Fold the edges of each petal behind its neighbours and lift a gilt central rib.
    sweep('slate',[[2.036,.321,0],[2.13,.442,.026],[2.29,.526,.024],[2.389,.54,0]].map(([y,r,d])=>
      range(32,j=>polar(j*PI/16,y,r-d*(j%2)))))
    tier('bronze',[[2.363,.542],[2.415,.553],[2.446,.508],[2.448,.405],[2.418,.38]],32,['bronze','slate'])
    tier('brass',[[2.381,.55],[2.403,.565],[2.427,.542]],32)
    for(let i=0;i<8;i++) {
      face((i+.5)*PI/4)
      sweep('brass',[[2.045,.353,.094],[2.13,.446,.202],[2.246,.52,.237],
        [2.337,.55,.186],[2.414,.577,.112],[2.503,.622,.012]].map(([y,z,w])=>
          [[-1,-.32],[-.74,-.125],[-.115,.17],[0,.225],[.115,.17],[.74,-.125],[1,-.32],[0,-.47]]
            .map(([x,d])=>[x*w,y,z+w*d])),{side:j=>['gilt','petal','gilt','gilt','petal','gilt','bronze','bronze'][j]})
      if(i%2) continue
      face(i*PI/4)
      sweep('gilt',[[2.18,.485,.022],[2.355,.551,.066],[2.407,.565,.136],[2.464,.58,.054],
        [2.592,.597,.009]].map(([y,z,w])=>[[0,z+.35*w],[w,z],[0,z-.63*w],[-w,z]].map(([u,v])=>[u,y,v])))
      cast('slate',[[0,2.345],[.048,2.407],[0,2.476],[-.048,2.407]],.6,.034)
    }
    face(0)
    tier('slate',[[2.391,.384],[2.433,.389],[2.467,.307]],24)

    function flame(tag,rows,n) {
      const rings=rows.map(([y,x,z,r,t])=>range(n,j=>{
        const a=t+j*tau/n
        return vertex([x+r*sin(a),y,z+r*cos(a)])
      }))
      // Split normals at each bend so the twisting facets catch light independently.
      for(let i=1;i<rings.length;i++) for(let j=0;j<n;j++) {
        grid(tag,[rings[i-1],rings[i]].map(row=>[row[j],row[(j+1)%n]]))
      }
      for(const row of [rings[0].slice().reverse(),rings.at(-1)]) {
        for(let j=1;j<n-2;j+=2) grid(tag,[[row[0],row[j]],[row[j+2],row[j+1]]])
      }
    }
    flame('heart',[[2.406,0,0,.143,0],[2.56,0,0,.227,.12],[2.738,.044,0,.213,.44],
      [2.942,-.043,.023,.146,.76],[3.088,-.051,.018,.094,.98],[3.28,.102,-.022,.005,1.22]],8)
    for(let i=0;i<6;i++) {
      face(i*PI/3+.21)
      const h=[.45,.56,.39,.52,.41,.59][i]
      flame('tongue',[[2.406,0,.193,.08,0],[2.51,.027,.245,.116,.23],
        [2.44+h*.5,.003,.311,.101,.48],[2.44+h*.77,-.099,.323,.066,.72],
        [2.44+h,-.145,.232,.005,.95]],6)
      face(i*PI/3+.71)
      flame('ember',[[2.402,0,.322,.054,0],[2.507,0,.369,.064,.1],
        [2.641+.041*cos(i*2),.049,.413,.005,.23]],6)
    }

    return finish(id,name,options,(m,{tag,x,y,z,n,edge,wash,dab,grain,variation})=>{
      const a=atan2(x,z)
      if(tag==='marble'||tag==='flute'||tag==='slate') {
        const stroke=N(18*x,57*y+13*x,18*z)
        const tint=clamp(.47+.4*n[1]+.56*wash+.33*dab+.5*stroke+.32*variation)
        m.rgb=tag==='slate'?mix(slate,[76,88,118],tint):mix(marble,[184,192,206],tint)
        m.light=.76+.12*grain+.12*stroke+.08*clamp(1-42*edge)
        if(tag==='flute') m.light*=.87+.17*cos(12*a)
        m.dv+=.19*stroke
      } else if(tag==='heart'||tag==='tongue'||tag==='ember') {
        const h=clamp((y-2.42)/(tag==='heart'?.86:tag==='tongue'?.51:.22))
        const facet=sin(3.5*atan2(n[0],n[2])+2*n[1])
        const purple=tag==='heart'?clamp(9*h-7.8):clamp(5*h-1.31+.48*facet)
        const fire=clamp(.43+.49*facet+.1*dab+.23*clamp(1-edge*70))
        m.rgb=mix(mix(amber,[255,240,162],fire),mix(violet,[216,134,255],fire),purple)
        m.emission=mix([.44+.55*fire,.084+.4*fire,.009+.074*fire],
          [.109+.26*fire,.012+.059*fire,.41+.58*fire],purple)
        m.roughness=.2+.02*facet
        m.light=.54+.15*fire
        m.du=m.dv=0
      } else {
        const hammer=N(39*x,37*y,39*z), bounce=clamp(9*(y-2.324))*clamp(3.6-5*hypot(x,z))
        m.rgb=mix(m.rgb,mix([255,158,55],[212,108,248],.5+.5*sin(6*a)),bounce*.44)
        m.emission=[.18*bounce,.047*bounce,.061*bounce]
        m.metallic=.6
        m.roughness=.3+.08*clamp(.5-hammer+.45*dab)
        const gilt=tag==='gilt'&&y>2.04
        m.light=(gilt?.96:tag==='gilt'?.81:.68)+.14*wash+.24*hammer+.11*grain+.09*clamp(1-54*edge)
        if(tag==='petal') m.light+=.16*sin(10*(y-2.16))
        m.du+=.21*hammer
      }
    })
  }
  return {id,name,seed:61,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
