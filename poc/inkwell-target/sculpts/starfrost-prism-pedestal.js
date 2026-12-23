const {shipyard}=require('./dock-shack.js')
const {PI,sin,cos,tan,atan2,abs,min,hypot}=Math

module.exports=kit=>{
  const id='starfrost-prism-pedestal', name='Starfrost Prism Pedestal'
  function build(seed,options) {
    const slate=[74,90,108], prism=[26,158,198], aurora=[74,248,240]
    const {face,cast,sweep,post,vertex,grid,finish,range,circle,tau,hash,clamp,mix,N}=shipyard(kit,seed,{
      slate, flute:slate, joint:[32,40,54], plate:[29,54,76],
      brass:[214,152,62], gilt:[252,208,106], bronze:[124,78,38], dial:[218,160,72],
      aurora, prism, shard:aurora
    },{slate:1.3,flute:1.25,joint:.3,prism:2.3,shard:1.5,dial:1.65,bronze:.8})
    const polar=(a,y,r)=>[r*sin(a),y,r*cos(a)]
    const tier=(tag,rows,n=24)=>post(tag,0,0,rows,n)
    const octagon=(tag,rows)=>sweep(tag,rows.map(([y,r])=>range(8,i=>polar((i+.5)*PI/4,y,r))))
    const dome=(y,z,r)=>sweep('gilt',[[-.02,1],[.016,.91],[.037,.42]].map(([d,k])=>
      circle(0,y,k*r,6).map(([u,v])=>[u,v,z+d])),{round:true})

    tier('joint',[[.022,1.087],[.305,1.087],[.319,.843],[.592,.843]],8)
    for(let i=0;i<8;i++) {
      for(const k of [0,1]) {
        face((i+.5*k)*PI/4)
        const lo=k?.312:0, hi=k?.62:.32, R=k?.853:1.048
        sweep('slate',[[lo,-.059],[lo+.054,0],[hi-.066,-.009],[hi,-.078]].map(([y,b])=>{
          const z=R+b, w=z*tan(PI/8)-.011
          return [[-w,z],[w,z],[.09,.25],[-.09,.25]].map(([x,d],j)=>
            [x,y===0?0:y+.013*(hash(17*i+4*k+j)-.5),d])
        }))
      }
      face((i+.5)*PI/4)
      sweep('brass',[[.054,1.093,.058],[.12,1.115,.108],[.248,1.11,.108],[.336,1.012,.085],
        [.352,.877,.084],[.506,.872,.088],[.576,.848,.049]].map(([y,z,w])=>
        [[-w,z],[0,z+.043],[w,z],[.79*w,z-.078],[-.79*w,z-.078]].map(([x,d])=>[x,y,d])))
      dome(.187,1.148,.05)
      dome(.451,.908,.042)
    }
    face(0)
    sweep('flute',[[.743,.52,0],[.852,.493,1],[1.314,.428,1],[1.426,.46,0]].map(([y,r,d])=>
      range(48,j=>polar(tau*j/48,y,r-d*[0,.009,.069,.009][j%4]))))
    for(const [y,r] of [[.594,.643],[1.365,.561]]) {
      tier('brass',[[y,r-.05],[y+.035,r],[y+.064,r],[y+.087,r-.036],[y+.143,r-.036],
        [y+.164,r],[y+.202,r-.058]])
      tier('bronze',[[y+.081,r-.024],[y+.148,r-.024]])
      for(let i=0;i<12;i++) {
        face(i*PI/6)
        cast('gilt',circle(0,y+.115,.032,6),r-.021,.054,{round:true})
      }
      face(0)
    }
    for(const a of [0,PI]) {
      face(a)
      sweep('brass',[[.365,.26],[.477,.327],[.531,.327],[.553,.293]].map(([z,r])=>
        circle(0,1.08,r,8).map(([x,y])=>[x,y,z])))
      cast('plate',circle(0,1.08,.269,8),.551,.032)
      for(let i=0;i<8;i++) {
        const t=i*PI/4, r=i%2?.162:.254
        cast(i%2?'aurora':'gilt',[[0,.017],[.049,.083],[0,r],[-.049,.083]].map(([x,y])=>
          [x*cos(t)+y*sin(t),1.08+y*cos(t)-x*sin(t)]),.575,.045)
      }
      cast('aurora',circle(0,1.08,.074,8),.594,.062)
    }
    face(0)
    octagon('slate',[[1.536,.51],[1.605,.728],[1.666,.883],[1.745,.883],[1.781,.835]])
    octagon('brass',[[1.703,.876],[1.739,.959],[1.779,.959],[1.81,.925],[1.853,.925],[1.877,.881]])
    tier('plate',[[1.851,.809],[1.886,.809]],32)
    // A raised annulus leaves the slate face visible below the degree marks.
    sweep('dial',range(32,i=>[[.737,1.871],[.838,1.871],[.85,1.903],[.833,1.924],
      [.751,1.924],[.737,1.905]].map(([r,y])=>polar(-i*tau/32,y,r))),{loop:true})
    for(let i=0;i<8;i++) {
      face(i*PI/4)
      // The gilt lip turns inward to a recessed slate bed.
      const diamond=(w,h)=>[[w,1.778],[0,1.778+h],[-w,1.778],[0,1.778-h]]
      sweep('gilt',[[.837,.158,.066],[.894,.158,.066],[.906,.121,.049],[.894,.105,.04]]
        .map(([z,w,h])=>diamond(w,h).map(([x,y])=>[x,y,z])),{ends:['bronze','plate']})
      cast('aurora',diamond(.068,.026),.895,.012)
      const tip=i%2?.617:.756
      sweep(i%2?'brass':'gilt',[1.874,1.903].map(y=>
        [[0,tip],[.104,.344],[0,.155],[-.104,.344]].map(([x,z])=>[x,y,z])))
      sweep('aurora',[1.894,1.914].map(y=>
        [[0,tip-.046],[.033,.391],[0,.318],[-.033,.391]].map(([x,z])=>[x,y,z])))
      for(let j=1;j<=3;j++) {
        face(i*PI/4+j*PI/16)
        sweep(j===2?'aurora':'brass',[1.875,1.898].map(y=>
          [[-.016,.742],[.016,.742],[.012,.636],[-.012,.636]].map(([x,z])=>[x,y,z])))
      }
    }
    face(0)
    tier('bronze',[[1.87,.33],[1.921,.33],[1.966,.266],[2.038,.244]],16)
    tier('gilt',[[1.987,.255],[2.018,.279],[2.065,.248]],16)

    // The four claws curl back into the lower facets and carry the orbit.
    for(let i=0;i<4;i++) {
      face(i*PI/2)
      sweep('brass',[[1.86,.521,.106],[1.927,.527,.126],[1.976,.536,.102],[2.047,.549,.074],
        [2.129,.544,.059],[2.206,.506,.057],[2.269,.452,.073],[2.321,.402,.081],
        [2.369,.374,.057],[2.419,.357,.019]].map(([y,r,w])=>
        [[-.72,.65],[0,.95],[.72,.65],[1,.27],[.76,-.53],[.41,-.81],[-.41,-.81],[-.76,-.53]]
          .map(([x,z])=>[x*w,y,r+z*w])),{side:j=>['brass','brass','gilt','brass','bronze','bronze','bronze','gilt'][j]})
      dome(1.957,.625,.053)
      dome(2.289,.5,.043)
    }
    face(0)
    // Tilt about the front and rear claw contacts.
    const tilt=.32
    sweep('brass',range(48,i=>{
      const a=-tau*i/48
      return range(6,j=>{
        const [x,y,z]=polar(a,.027*sin(j*PI/3),.478+.027*cos(j*PI/3))
        return [x*cos(tilt)-y*sin(tilt),2.30+x*sin(tilt)+y*cos(tilt),z]
      })
    }),{loop:true,side:j=>j===1?'gilt':'brass'})
    for(let i=0;i<3;i++) {
      face(PI/4+i*PI/2)
      sweep('shard',[[1.927,.235,.067],[2.064,.32,.094],[2.121,.347,.083],[2.234+.052*i,.439,.008]]
        .map(([y,z,r])=>range(6,j=>[r*sin(j*PI/3),y,z+r*cos(j*PI/3)])))
    }
    face(0)
    // Split the strips at each shoulder to preserve hard normals across the crown.
    const levels=[[1.978,.084],[2.336,.379],[2.383,.398],[2.572,.356],[2.616,.325],[3.058,.009]]
    const rings=levels.map(([y,r])=>range(12,j=>polar(Math.floor(j/2)*PI/3+(j%2? .055:-.055),y,r)))
    const facets=rings.map(row=>row.map(vertex))
    for(let i=1;i<facets.length;i++) {
      for(let j=0;j<12;j++) {
        grid('prism',[facets[i-1],facets[i]].map(row=>[row[j],row[(j+1)%12]]))
      }
    }
    for(const row of [facets[0].slice().reverse(),facets.at(-1)]) {
      for(let j=1;j<=9;j+=2) grid('prism',[[row[0],row[j]],[row[j+2],row[j+1]]])
    }

    return finish(id,name,options,(m,{tag,x,y,z,n,edge,wash,dab,grain,variation})=>{
      const a=atan2(x,z)
      if(tag==='slate'||tag==='flute') {
        const chip=N(21*x,76*y+12*x,21*z)
        const frost=clamp(1.48*n[1]+.95*dab+.59*grain+.68*chip-.54)
        m.rgb=mix(mix(slate,[132,154,174],.23+.46*variation+.39*wash),[224,238,248],frost)
        m.light=.66+.09*frost+.16*chip+.13*wash+.12*grain
        m.light*=tag==='flute'?.82+.21*cos(12*a):.69+.31*clamp(17*min(y,abs(y-.319),abs(y-.618)) + frost)
        m.dv+=.19*chip
      } else if(tag==='prism'||tag==='shard'||tag==='aurora') {
        const h=clamp(tag==='shard'?(y-1.94)*3.1:(y-1.978)/1.08)
        const facet=sin(3*atan2(n[0],n[2]))
        const rib=tag==='prism'?clamp(1.3-abs(sin(3*a))*7):0
        const u=abs(a-PI/6)/.24, v=abs(y-2.68)/.084
        const star=tag==='prism'?clamp(3*(1-u-v-6*u*v)):0
        const glow=tag==='aurora'?1:clamp(.21+.56*h+.31*facet+.05*dab+(tag==='shard'?.19:0))
        const mint=tag==='aurora'?0:clamp(5*h-3.98+.12*facet)
        const shine=clamp(mint+.49*rib+star)
        m.rgb=mix(mix(prism,aurora,glow),[226,255,252],shine)
        m.emission=[.14*shine,.024+.083*glow**2+.18*shine,.032+.091*glow**2+.16*shine]
        m.light=.39+.23*glow+.23*shine
        m.roughness=.23-.06*shine
        m.du=m.dv=0
      } else if(tag!=='joint'&&tag!=='plate') {
        if(tag==='dial') {
          const r=hypot(x,z)
          const tick=clamp(1.45-abs(sin(48*a))*3)*clamp((r-.789)*57+(cos(32*a)>.8?2:0))
          const groove=clamp(1.4-abs(r-.763)*135)
          m.rgb=mix(m.rgb,[89,53,26],tick+groove)
        }
        const hammer=N(26*x,26*y,26*z)
        m.light=(tag==='gilt'?.76:.63)+.05*n[1]+.15*wash+.24*hammer+.10*grain+.08*clamp(1-edge*47)
        m.metallic=.62
        m.roughness=.30+.10*clamp(.5-hammer+.6*dab)
        m.du+=.21*hammer
        m.dv+=.09*N(18*x,96*y,18*z)
      }
    })
  }
  return {id,name,seed:83,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
