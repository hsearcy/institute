const {shipyard}=require('./dock-shack.js')
const {PI,sin,cos,tan,abs,min,hypot,atan2}=Math

module.exports=kit=>{
  const id='cinder-bellows-pedestal', name='Cinder Forge Bellows'
  function build(seed,options) {
    const {face,cast,sweep,post,vertex,grid,finish,range,circle,tau,sides,hash,clamp,mix,N}=shipyard(kit,seed,{
      basalt:[75,70,70], flute:[75,70,70], joint:[38,29,35], brass:[214,142,50],
      gilt:[255,202,92], bronze:[118,66,30], iron:[51,45,53], walnut:[90,50,32],
      hide:[118,52,32], ember:[255,106,13]
    },{basalt:1.3,flute:1.3,joint:.3,walnut:1.4,hide:1.55,ember:2,bronze:.8})
    const tier=(tag,rows,n=16)=>post(tag,0,0,rows,n)
    const disk=(tag,y,z,r,d,n=12)=>cast(tag,circle(0,y,r,n),z,d,{round:true})
    const stud=(x,y,z,r)=>sweep('gilt',[[z-.018,r],[z+.034,r*.78]].map(([d,w])=>
      circle(x,y,w,6).map(([u,v])=>[u,v,d])),{round:true})
    const dome=place=>sweep('gilt',[[-.014,.043],[.021,.037],[.038,.016]].map(([d,r])=>
      circle(0,0,r,5).map(([u,v])=>place(u,v,d))),{round:true})

    // Each strap follows the step between the staggered courses.
    tier('joint',[[.018,1.02],[.307,1.02],[.316,.86],[.581,.86]],8)
    for(let i=0;i<8;i++) {
      for(const k of [0,1]) {
        face((i+k*.5)*PI/4)
        const lo=k?.315:0, hi=k?.62:.32, R=k?.872:1.055
        sweep('basalt',[[lo,-.06],[lo+.062,0],[hi-.064,-.012],[hi,-.081]].map(([y,b])=>{
          const z=R+b, w=z*tan(PI/8)-.012
          return [[-w,z],[w,z],[.094,.27],[-.094,.27]].map(([x,d],j)=>
            [x,y===0?0:y+.018*(hash(i*24+k*4+j)-.5),d])
        }))
      }
      face((i+.5)*PI/4)
      sweep('brass',[[.091,1.117,.072],[.14,1.117,.112],[.257,1.112,.112],[.34,1.014,.092],
        [.348,.886,.085],[.515,.88,.085],[.565,.874,.054]].map(([y,z,w])=>
        [[-w,z],[0,z+.047],[w,z],[w*.76,z-.068],[-w*.76,z-.068]].map(([x,d])=>[x,y,d])))
      stud(0,.461,.909,.042)
    }
    face(0)
    sweep('flute',[[.75,.518,0],[.867,.502,1],[1.302,.435,1],[1.421,.438,0]].map(([y,r,d])=>
      range(48,j=>{
        const t=tau*j/48, R=r-d*[0,.008,.068,.008][j%4]
        return [R*sin(t),y,R*cos(t)]
      })))
    for(const [y,r] of [[.597,.618],[1.36,.543]]) {
      tier('brass',[[y,r-.046],[y+.036,r],[y+.181,r],[y+.223,r-.061]],24)
      tier('bronze',[[y+.055,r+.004],[y+.156,r+.004]],24)
      for(let i=0;i<12;i++) {
        face(i*PI/6)
        dome((u,v,d)=>[u,y+.106+v,r+d])
      }
      face(0)
    }
    // The anvil and floating coal are set in an octagonal escutcheon.
    for(const a of [0,PI]) {
      face(a)
      disk('brass',1.089,.462,.325,.155,8)
      disk('iron',1.089,.543,.277,.046,8)
      cast('gilt',[[-.115,.992],[.138,.992],[.225,1.076],[-.188,1.076]],.578,.06)
      cast('brass',[[-.144,.9],[.133,.9],[.059,.998],[-.079,.998]],.577,.059)
      sweep('ember',[[.551,1],[.609,1],[.648,.58]].map(([z,r])=>
        [[0,-.086],[.084,0],[0,.138],[-.084,0]].map(([x,y])=>[r*x,1.197+r*y,z])))
    }
    face(0)
    tier('iron',[[1.556,.444],[1.616,.408],[1.737,.283],[1.816,.269]])
    sweep('brass',range(17,i=>{
      const t=(i-8)*.189
      return [[-.074,-.109],[-.048,-.142],[.048,-.142],[.074,-.109],
        [.074,.109],[.048,.142],[-.048,.142],[-.074,.109]].map(([b,z])=>
        [(.693+b)*sin(t),1.902-(.292+b)*cos(t),-z])
    }),{side:j=>['gilt','brass','gilt','bronze'][j%4]})
    face(PI/2)
    disk('iron',1.902,0,.106,1.713,8)
    for(const s of sides) {
      face(s*PI/2)
      disk('bronze',1.902,.701,.184,.171,12)
      disk('brass',1.902,.797,.155,.087,12)
      disk('iron',1.902,.841,.102,.041,10)
      disk('gilt',1.902,.868,.068,.052,6)
    }
    face(0)

    // The paddles converge at the throat. Fold creases keep independent normals.
    const pear=t=>[.708*sin(t)*(1-.36*cos(t)),-.028+.702*cos(t)]
    const board=(s,z)=>2.335-.145*z+s*(.319-.131*z)
    const outline=(s,r,h)=>range(28,i=>{
      const [x,z]=pear(i*tau/28)
      return [x*r,board(s,z*r)+s*h,z*r]
    })
    let first,last
    for(let i=0;i<=10;i++) {
      const t=i/5-1, row=outline(t,i%2?1.038+.012*sin(PI*i/10):i===0||i===10?.775:.858,0).map(vertex)
      if(last) grid('hide',[[...last,last[0]],[...row,row[0]]])
      else first=row
      last=row
    }
    grid('joint',[[...last,last[0]],[...first,first[0]]])
    for(const s of sides) {
      const slab=(tag,rows)=>sweep(tag,rows.map(([r,h])=>{
        const row=outline(s,r,h)
        return s>0?row:row.reverse()
      }),{round:true})
      slab('walnut',[[.988,-.032],[1.084,.012],[1.084,.106],[1.018,.148]])
      slab('brass',[[1.072,.011],[1.094,.022],[1.094,.049],[1.071,.055]])
      for(let i=0;i<12;i++) {
        const [x,z]=pear(i*PI/6)
        sweep('gilt',[[.131,.047],[.182,.033]].map(([h,r])=>
          range(5,j=>{
            const a=s*j*tau/5, d=.894*z+r*cos(a)
            return [.894*x+r*sin(a),board(s,d)+s*h,d]
          })),{round:true})
      }
      sweep('brass',[[-.716,.085],[-.532,.066],[-.301,.138],[-.077,.083],[.234,.126],[.642,.082]]
        .map(([z,w])=>[[-w,.119],[w,.119],[w,.162],[0,.191],[-w,.162]].map(([x,h])=>
          [s*x,board(s,z)+s*h,z])),{side:j=>j===2||j===3?'brass':'bronze'})
    }
    const barrel=(tag,rows,axis,n=16,ends)=>sweep(tag,rows.map(([z,r])=>
      circle(0,axis(z),r,n).map(([x,y])=>[x,y,z])),{round:true,ends})
    for(const s of sides) {
      sweep('brass',[[-.499,.388,.023],[-.298,.226,.05],[-.194,.183,.047],
        [-.088,.211,.039],[.143,.382,.021]].map(([z,x,w])=>
        [[-w,.137],[w,.137],[w,.166],[-w,.166]].map(([u,v])=>[s*x+u,board(1,z)+v,z])))
    }
    for(const [tag,r,h] of [['brass',.226,.196],['iron',.182,.212],['ember',.104,.242]]) {
      sweep(tag,[h-.058,h].map(u=>range(8,i=>{
        const a=i*PI/4, z=-.187+1.23*r*cos(a)
        return [r*sin(a),board(1,z)+u,z]
      })))
    }
    const grip=z=>2.702-.187*z
    barrel('walnut',[[-1.117,.117],[-1.044,.094],[-.953,.078],[-.884,.084],[-.778,.138],[-.601,.115]],grip,12)
    barrel('brass',[[-1.209,.076],[-1.17,.138],[-1.123,.138],[-1.102,.112]],grip,12)
    barrel('brass',[[-.842,.111],[-.797,.149],[-.72,.149]],grip,12)

    const bore=z=>2.335-.185*z
    barrel('brass',[[.399,.318],[.579,.344],[.698,.321]],bore)
    barrel('bronze',[[.615,.339],[.665,.361],[.71,.353]],bore)
    barrel('iron',[[.931,.206],[.981,.221],[1.094,.194],[1.127,.225],[1.186,.225],[1.209,.198],
      [1.209,.144],[1.16,.109]],bore,16,['iron','ember'])
    const vents=[[.692,.325],[.79,.278],[.977,.224]]
    barrel('ember',vents,bore,16,['iron','iron'])
    for(let i=0;i<8;i++) {
      // Seat the heads on the bevel between vents, clear of the paddle tips.
      const t=i*PI/4, b=t+PI/8
      dome((u,v,d)=>{
        const z=.685+v+.32*d, r=.358+d-.32*v
        return [r*cos(b)-u*sin(b),bore(z)+r*sin(b)+u*cos(b),z]
      })
      sweep('iron',vents.map(([z,r])=>
        [[-.28,.032],[.28,.032],[.32,-.045],[-.32,-.045]].map(([a,d])=>{
          return [(r+d)*cos(t+a),bore(z)+(r+d)*sin(t+a),z]
        })))
    }
    barrel('brass',[[.946,.247],[.965,.261],[.997,.253],[1.012,.219]],bore)

    return finish(id,name,options,(m,{tag,x,y,z,n,edge,wash,dab,grain,variation})=>{
      const a=atan2(x,z)
      if(tag==='basalt'||tag==='flute') {
        const dust=clamp((.35*wash+.35*dab+.22*grain+.27*n[1]+.043-.14*y)*2)
        const chip=N(x*18,y*73+x*11,z*18)
        const stain=mix([106,98,92],[172,81,43],clamp(1.2-2.7*y))
        m.rgb=mix(m.rgb,stain,dust)
        m.light+=.29*variation+.22*wash+.18*chip+.16*n[1]
        m.light*=tag==='flute'?.79+.22*cos(12*a):.62+.38*clamp(15*min(y,abs(y-.316),abs(y-.62)))
        m.dv+=.21*chip
      } else if(tag==='hide') {
        const t=(y-2.335+.145*z)/(.319-.131*z), ridge=.5-.5*cos(5*PI*(1+t))
        const wear=clamp(1.33*ridge+.39*wash+.41*dab+.29*grain-.79)
        m.rgb=mix(m.rgb,[168,92,52],wear)
        m.light=.49+.51*ridge+.18*dab+.24*wash+.16*grain
        m.roughness=.68
        m.du+=.21*grain
      } else if(tag==='walnut') {
        const fiber=N(58*x+3*wash,41*y+4*dab,3*z)
        m.light+=.38*fiber+.14*sin(91*x+5*wash+2*sin(5*z))+.13*wash
        m.du+=.22*fiber
        m.roughness=.51
      } else if(tag==='ember') {
        const heat=clamp(z>.69&&z<1?.49:.67+.15*dab-(z>1?4*hypot(x,y-bore(z)):2*abs(x)))
        m.rgb=mix([255,65,6],[255,193,44],heat)
        m.emission=[1,.043+.53*heat**2,.012+.16*heat**4]
        m.roughness=.24
      } else if(tag!=='joint') {
        const hammer=N(24*x,24*y,24*z)
        m.light=(tag==='gilt'?.91:.765)+.115*n[1]+.21*wash+.2*hammer+.13*grain+.126*clamp(1-edge*49)
        m.metallic=.57
        m.roughness=.32+.12*clamp(.5+hammer+.7*dab)
        m.du+=.17*hammer
        m.dv+=.14*dab
      }
    })
  }
  return {id,name,seed:73,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
