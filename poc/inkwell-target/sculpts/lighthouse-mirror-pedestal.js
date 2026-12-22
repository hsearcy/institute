const {shipyard}=require('./dock-shack.js')
const {PI,sin,cos,min,max,hypot,abs,atan2}=Math

module.exports=kit=>{
  const id='lighthouse-mirror-pedestal', name='Driftglass Coast Astrolabe Mirror'
  function build(seed,options) {
    const {face,cast,sweep,post,finish,range,circle,tau,sides,hash,clamp,mix,N}=shipyard(kit,seed,{
      stone:[188,166,134], flute:[221,198,159], joint:[59,57,46], shell:[241,140,82],
      chalk:[239,218,187], rope:[158,94,45], brass:[214,139,48], bronze:[124,67,29],
      gilt:[255,194,83], oxide:[47,146,130], navy:[17,59,73], scale:[161,92,30],
      glass:[42,212,196], gem:[36,228,190]
    },{stone:1.25,flute:1.4,joint:.3,rope:1.15,glass:2.15,scale:1.7,bronze:.75,navy:.8})
    const Y=3.23, tilt=.235
    const polar=(a,y,r)=>[r*sin(a),y,r*cos(a)]
    const tier=(tag,rows,n=24)=>post(tag,0,0,rows,n)
    const disk=(tag,x,y,z,r,d,n=10)=>cast(tag,circle(x,y,r,n),z,d,{round:true})

    // Stagger the two courses of wedge stones around a recessed mortar bed.
    tier('joint',[[.02,.86],[.277,.86],[.28,.714],[.49,.71]],8)
    for(let i=0;i<8;i++) {
      for(const k of [0,1]) {
        face((i+.5*k)*PI/4)
        const bottom=k?.276:0, top=k?.525:.288, R=k?.775:.957
        sweep('stone',[[bottom,-.06],[bottom+.053,0],[top-.062,-.008],[top,-.081]].map(([h,b])=>{
          const r=R+b,w=r*Math.tan(PI/8)-.006
          return [[-w,r],[w,r],[.091,.24],[-.091,.24]].map(([x,z],j)=>
            [x,h+(h===0?0:.021*(hash(i*43+j+k*8)-.5)),z])
        }))
      }
      face(i*PI/4)
      if(i%2===0) {
        // Radiating, fluted scallop shells.
        for(let j=-3;j<=3;j++) {
          const ray=(a,r)=>[r*sin(a),.079+r*cos(a)]
          const a=j*.299, r=.18-.007*abs(j)
          cast('shell',[ray(a,.015),ray(a+.141,r*.9),ray(a,r),ray(a-.141,r*.9)],.968,.072-.009*abs(j))
        }
      } else {
        for(const [x,y,r] of [[-.18,.138,.088],[-.082,.19,.055],[.173,.11,.056],[.265,.145,.072]]) {
          sweep('chalk',[[.922,r],[.988,r*.79],[1.006,r*.49]].map(([z,R])=>
            circle(x,y,R,6).map(([u,v])=>[u,v,z])),{ends:['joint','joint']})
        }
      }
    }
    face(0)
    tier('stone',[[.496,.67],[.55,.689],[.643,.51],[.785,.454]],16)
    // Three strands twist together around the foot of the shaft.
    for(let j=0;j<3;j++) sweep('rope',range(50,i=>{
      const a=tau*i/50, twist=8*a+j*tau/3
      return range(4,k=>{
        const t=-tau*k/4
        return polar(a,.641+.049*sin(twist)+.054*sin(t),.557+.049*cos(twist)+.054*cos(t))
      })
    }),{round:true,loop:true})

    function collar(y) {
      tier('bronze',[[y,.46],[y+.036,.533],[y+.164,.533],[y+.2,.46]])
      tier('oxide',[[y+.045,.539],[y+.155,.539]])
      for(const h of [y+.032,y+.168]) tier('brass',[[h-.019,.536],[h+.019,.536]])
      for(let i=0;i<12;i++) {
        face(i*PI/6)
        disk('gilt',0,y+.1,.539,.035,.049,6)
      }
      face(0)
    }
    collar(.733)
    collar(1.632)
    sweep('flute',[[.914,.47,0],[1.008,.447,1],[1.542,.415,1],[1.654,.451,0]].map(([y,r,d])=>
      range(48,j=>polar(tau*j/48,y,r-d*[0,.012,.063,.012][j%4]))))
    for(const a of [0,PI]) {
      face(a)
      disk('brass',0,1.281,.436,.294,.123,16)
      disk('navy',0,1.281,.499,.25,.047,16)
      for(let i=0;i<8;i++) {
        const t=i*PI/4, r=i%2?.167:.32
        const q=[[0,.012],[.057,.067],[0,r],[-.057,.067]]
        cast(i%2?'brass':'gilt',q.map(([x,y])=>[x*cos(t)+y*sin(t),1.281+y*cos(t)-x*sin(t)]),.538,.058)
      }
      disk('gem',0,1.281,.573,.065,.064,8)
    }
    face(0)
    tier('stone',[[1.8,.451],[1.894,.615],[1.968,.623],[2.018,.57]],16)
    tier('brass',[[2.004,.528],[2.063,.511],[2.11,.328],[2.209,.263]])

    // The yoke stays upright. Only the mirror inclines about its two trunnions.
    const lens=(x,y,z)=>[x,Y+y*cos(tilt)+z*sin(tilt),z*cos(tilt)-y*sin(tilt)]
    const section=(r,w,d,b)=>[[r-w,-d+b],[r-w+b,-d],[r+w-b,-d],[r+w,-d+b],
      [r+w,d-b],[r+w-b,d],[r-w+b,d],[r-w,d-b]]
    sweep('brass',range(33,i=>{
      const a=(i-16)*.121
      return section(1.114,.082,.117,.031).map(([r,z])=>[r*sin(a),Y-r*cos(a),-z])
    }),{side:j=>['gilt','scale','gilt','bronze'][j%4]})
    for(const s of sides) {
      face(s*PI/2)
      disk('bronze',0,Y,1.04,.121,.41,12)
      disk('brass',0,Y,1.212,.194,.114,12)
      disk('oxide',0,Y,1.277,.139,.058,12)
      disk('gilt',0,Y,1.311,.082,.068,8)
      face(0)
      disk('brass',s*1.052,Y+.393,0,.112,.274)
      for(const f of sides) disk('gem',s*1.052,Y+.393,f*.14,.068,.043,8)
    }
    sweep('brass',range(40,i=>{
      const a=tau*i/40
      return section(.817,.092,.116,.026).map(([r,z])=>lens(r*sin(a),-r*cos(a),-z))
    }),{loop:true,side:j=>['gilt','scale','gilt','oxide','gilt','scale','gilt','navy'][j]})
    // A raised north pointer has two short rays on either side of the jewel.
    const ray=(tag,t,base,w,tip,d)=>{
      sweep(tag,[[-d,.68],[0,1],[d,.68]].map(([z,k])=>
        [[0,base],[w,.85],[0,tip],[-w,.85]].map(([x,y])=>{
          const h=.85+(y-.85)*k
          return lens(k*x*cos(t)+h*sin(t),h*cos(t)-k*x*sin(t),z)
        })))
    }
    for(const s of sides) {
      ray('brass',s*.204,.777,.074,1.063,.13)
      ray('gilt',s*PI/4,.665,.092,.98,.128)
    }
    ray('gilt',0,.623,.154,1.23,.154)
    ray('oxide',0,.694,.1,1.109,.164)
    ray('gem',0,.778,.055,.987,.177)
    ray('gilt',PI,.671,.097,1.004,.135)
    for(let i=0;i<8;i++) {
      const t=(i+.5)*PI/4
      for(const s of sides) sweep('gilt',[.108,.146].map(d=>
        circle(.819*sin(t),.819*cos(t),.033,4).map(([x,y])=>lens(x,y,s*d))).map(q=>s>0?q:q.reverse()))
    }
    sweep('glass',[[-.235,.46],[-.192,.646],[-.094,.773],[.094,.773],[.192,.646],[.235,.46]]
      .map(([z,r])=>circle(0,0,r,16).map(([x,y])=>lens(x,y,z))))

    return finish(id,name,options,(m,{tag,x,y,z,n,edge,wash,dab,grain,variation})=>{
      const r=hypot(x,z), a=atan2(x,z)
      const v=(y-Y)*cos(tilt)-z*sin(tilt), R=hypot(x,v)
      if(tag==='stone'||tag==='flute') {
        const stain=N(x*6,y*5,z*6)+.39*dab+.28*grain
        const moss=clamp((stain+.24*n[1]+.15*sin(5*a+3*y)+.11-.48*min(y,1))*6)
        const stroke=N(25*x,81*y+14*x,25*z)
        m.rgb=mix(m.rgb,mix([26,64,39],[145,170,49],.41+.47*wash+.32*n[1]+.6*dab),moss)
        m.light*=.97+.16*variation+.18*wash+.21*stain+.13*stroke+.16*n[1]
        if(tag==='flute') m.light*=.79+.2*cos(12*a)+.11*clamp(min(y-.913,1.658-y)*8)
        else m.light*=.59+.41*clamp(18*min(y,abs(y-.283),abs(y-.52),abs(y-1.837)))
        m.du+=.19*dab
        m.dv+=.17*stroke
      } else if(tag==='glass'||tag==='gem') {
        const t=atan2(v,x), band=R+.013*dab
        const facet=sin(3.8*Math.floor(t*8/PI)+.6)
        const rim=clamp((R-.429)*25), bevel=clamp(1-abs(band-.627)*72)
        const sun=clamp(1-abs(x-.57*v+.404)*23)*clamp((v-.1)*13)
        const glint=clamp(1-abs(x-.57*v+.32)*48)*clamp((v-.24)*18)*clamp((.48-v)*20)
        const star=clamp(1-R*(3.1+5*abs(sin(t*4))))**2
        const fire=tag==='gem'?.72:clamp(.81-.86*R+.12*wash+.09*sin(t*7+4*R)
          +rim*(.165*facet+.13*v)+.24*bevel+.72*sun+.5*glint+.64*star)
        m.rgb=mix([3,50,84],[91,248,201],fire)
        m.emission=[.012+.77*fire**5,.062+.86*fire**2,.077+.51*fire**2]
        m.roughness=.14
        m.du=m.dv=0
      } else if(tag==='rope') {
        m.light=.85+.1*n[1]+.13*grain+.09*dab-.32*clamp((.556-r)*13)
      } else if(tag==='chalk'||tag==='shell') {
        m.light*=.88+.34*variation+.18*n[1]
        if(tag==='shell') m.rgb=mix(m.rgb,[255,229,163],clamp((y-.112)*7)+variation*.51)
      } else if(tag!=='joint') {
        if(tag==='scale') {
          const outer=hypot(x,y-Y)>1, t=atan2(x,outer?Y-y:-v)
          const rad=outer?hypot(x,y-Y)-1.114:R-.817
          const major=cos(12*t)>.9
          const tick=clamp(1.62-abs(sin(36*t))*4.5)*clamp(.68+rad*28+(major?.92:0))
          m.rgb=mix(m.rgb,major?[255,221,121]:[63,35,21],tick)
        }
        const oxide=clamp((.69*wash+.48*dab+.21*grain-.184-.16*n[1])*6)
        if(tag!=='navy') m.rgb=mix(m.rgb,[43,132,119],oxide*.68)
        m.light=(tag==='gilt'?1.02:.86)+.15*n[1]+.19*wash+.14*dab+.1*grain+.1*clamp(1-edge*48)
        m.metallic=tag==='oxide'?.31:.54
        m.roughness=.32+.14*dab+.21*oxide
        if(tag==='brass'||tag==='gilt') {
          m.light*=y<2.21?.8:.91
          m.roughness+=.06
        }
      }
    })
  }
  return {id,name,seed:59,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
