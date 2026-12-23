// Torin's Forge Sanctum, Cindersteppe Basin. The smith stands on the +Z side.
const {shipyard}=require('./dock-shack')
const {PI,sin,cos,tan,abs,min,max,hypot,atan2,floor}=Math
const id='obsidian-forge-hearth', name="Torin's Forge Sanctum"

module.exports=kit=>{
  function build(seed,options){
    const {face,sweep,post,cast,beam,finish,range,circle,tau,sides,hash,clamp,mix,N}=shipyard(kit,seed,{
      basalt:[110,90,83], joint:[41,31,39], glass:[22,25,46], steel:[45,49,71],
      brass:[210,124,38], gilt:[255,188,62], bronze:[137,62,24], coal:[64,26,35],
      fire:[255,151,19], lava:[255,82,6], sun:[255,219,98], table:[107,94,120]
    },{joint:.22,basalt:.85,fire:.65,table:1.7,steel:1.26,lava:1.42,glass:1.14})
    const bevel=(w,d,b)=>[[-w+b,-d],[w-b,-d],[w,-d+b],[w,d-b],[w-b,d],[-w+b,d],[-w,d-b],[-w,-d+b]]
    const block=(tag,x,z,rows,opts)=>sweep(tag,rows.map(([y,w,d,b])=>
      bevel(w,d,b).map(([u,v])=>[x+u,y,z-v])),opts)
    const disk=(tag,x,y,z,r,d,n=12)=>cast(tag,circle(x,y,r,n),z,d,{round:true})
    const polar=(a,y,r)=>[r*sin(a),y,r*cos(a)]

    // Split the lower slabs at mid face and offset the upper joints by half a slab.
    post('joint',0,0,[[.026,2.51],[.33,2.51],[.34,2.29],[.628,2.29]],8)
    for(let i=0;i<8;i++){
      face(0)
      const a=i*PI/4
      for(const k of [0,1]){
        const y=k?.325:0, R=k?2.26:2.5, cuts=k?[-1,-.52,.52,1]:[-1,0,1]
        for(let j=1;j<cuts.length;j++){
          const key=71*i+13*j+7*k
          sweep('basalt',[[y,-.069],[y+.064,0],[y+.267,-.004],[y+.352,-.081]].map(([h,b],l)=>{
            const r=R+b
            return [[r,cuts[j-1],1],[r,cuts[j],-1],[1.59,cuts[j],-1],[1.59,cuts[j-1],1]].map(([v,t,s],p)=>{
              const x=v*t*tan(PI/8)+s*(.008+(l===3?.047*hash(key+p):0))
              const z=v-(p<2&&l===3?.073*hash(key+8*p)**4:0)
              return [1.04*(x*cos(a)+z*sin(a)),h+(h?.035*(hash(key+5*p+l)-.5):0),z*cos(a)-x*sin(a)]
            })
          }))
        }
      }
      face(a+PI/8)
      const r=2.26/cos(PI/8)*(1+.04*sin(a+PI/8)**2)
      sweep('brass',[[.342,.164],[.402,.22],[.592,.215],[.682,.135]].map(([y,w])=>
        [[-w,-.4*w],[0,0],[w,-.4*w],[w,-.4*w-.16],[-w,-.4*w-.16]].map(([x,z])=>[x,y,r+.04+z])))
      disk('gilt',0,.501,r+.046,.074,.069,6)
    }
    face(0)
    // The rolled bowl lip turns back under the live bed of coals.
    const octagon=(tag,rows,ends)=>sweep(tag,rows.map(([h,r])=>
      range(8,i=>polar((i+.5)*PI/4,h,r/cos(PI/8)))),{ends})
    octagon('glass',[[.63,1.56],[.776,1.759],[.96,1.862],[1.29,1.992],
      [1.55,2.041],[1.55,1.83],[1.417,1.74]],['joint','joint'])
    for(const [y,r] of [[.776,1.868],[1.293,2.091]]){
      face(0)
      octagon('brass',[[y,r-.118],[y+.031,r-.012],[y+.148,r+.026],[y+.182,r-.021]])
      for(let i=0;i<8;i++){
        face(i*PI/4)
        for(const s of sides)sweep('gilt',[[r-.018,.101],[r+.076,.087],[r+.132,.029]].map(([z,R])=>
          circle(s*r*.303,y+.09,R,5).map(([x,h])=>[x,h,z])),{round:true})
      }
    }
    for(let i=0;i<4;i++){
      face(i*PI/2)
      // The sloping grilles follow the batter of the bowl between the two hoops.
      for(const s of sides){
        const vent=(tag,x,w,d)=>sweep(tag,[[.936,1.853],[1.317,2.006]].map(([y,z])=>
          [[-w,d],[w,d],[w,-.064],[-w,-.064]].map(([u,v])=>[x+u,y,z+v])))
        vent('fire',s*.565,.183,.029)
        for(const dx of [-.189,-.063,.063,.189])vent('brass',s*.565+dx,.031,.078)
      }
      disk('bronze',0,1.12,1.941,.368,.315,10)
      disk('gilt',0,1.12,2.097,.345,.072,10)
      disk('glass',0,1.12,2.132,.284,.042,10)
      // The outer flame leans into the wind, with a white heart in relief.
      for(const s of [1,-1]){
        const k=s===1?1:.53
        sweep(s===1?'fire':'sun',[[0,-.221,.051],[-.02,-.139,.15],[.008,-.036,.143],
          [.069,.089,.076],[-.031,.273,.009]].map(([x,y,r])=>range(6,j=>{
            const a=tau*j/6
            return [k*(s*x+r*sin(a)),.909+k*(.22+y),2.158+(s<0?.044:0)+r*.38*cos(a)]
          })),{round:true})
      }
    }

    // Scrolls curl out and back under the rim. The brass follows their outer ridge.
    for(let i=0;i<4;i++){
      face((i+.5)*PI/2)
      const path=[[.599,2.152,.193],[.763,2.143,.176],[.929,2.086,.142],
        ...range(14,j=>{
          const a=-.38+j*.441,r=.359-.017*j
          return [1.214+r*sin(a),2.345-r*cos(a),.123-.005*j]
        })]
      sweep('glass',path.map(([y,z,w],j)=>{
        const [u,v]=path[max(0,j-1)], [U,V]=path[min(path.length-1,j+1)]
        const a=atan2(V-v,U-u)
        return bevel(w*1.47,w,w*.42).map(([x,d])=>[x,y+d*sin(a),z-d*cos(a)])
      }),{side:j=>['bronze','gilt','glass','gilt','brass','gilt','glass','gilt'][j]})
      block('brass',0,2.11,[[.638,.31,.275,.058],[.778,.27,.24,.053]])
      disk('gilt',0,.708,2.38,.063,.116,6)
    }
    face(0)
    octagon('lava',[[1.411,1.811],[1.564,1.86],[1.68,1.17]],['joint','lava'])
    for(const [count,R,offset] of [[19,1.657,0],[11,1.077,.17]]){
      for(let i=0;i<count;i++){
        const t=i+count, a=tau*i/count+offset, r=R+.162*(hash(t)-.5)
        const w=.16+.159*hash(3*t),h=1.651+.068*hash(t*7)
        sweep('coal',[[1.518,.72],[1.605,1],[h,.63]].map(([y,k],l)=>range(5,j=>{
          const b=a+j*tau/5+.28*l, d=w*k*(.78+.45*hash(t*8+j))
          return [r*sin(a)+d*sin(b),y+.039*hash(j+t*9),r*cos(a)+d*cos(b)]
        })),{round:true})
      }
    }

    // A stepped foot supports the narrow waist. The horn rises toward +X.
    const Z=.159
    block('basalt',0,Z,[[1.51,.9,.68,.21],[1.68,.885,.654,.21],[1.79,.747,.539,.154],[1.887,.734,.525,.147]])
    block('brass',0,Z,[[1.763,.786,.567,.151],[1.855,.806,.582,.154],[1.9,.723,.506,.134]])
    block('steel',-.096,Z,[[1.88,.716,.485,.108],[1.952,.708,.478,.111],[1.993,.449,.336,.089],
      [2.065,.279,.234,.089],[2.213,.291,.246,.081],[2.314,.523,.346,.102],
      [2.389,.981,.408,.092],[2.47,1.046,.417,.076]])
    block('brass',-.096,Z,[[2.043,.349,.286,.073],[2.098,.374,.305,.078],[2.169,.346,.289,.077]])
    block('steel',-.234,Z,[[2.363,1.036,.403,.082],[2.432,1.173,.441,.063],
      [2.6,1.176,.442,.064],[2.65,1.128,.401,.05]],{ends:['steel','table']})
    sweep('steel',[[.784,2.452,.195,.41],[.98,2.45,.18,.358],[1.201,2.481,.132,.264],
      [1.455,2.536,.078,.135],[1.726,2.633,.016,.024]].map(([x,y,h,w])=>
      range(12,j=>[x,y+h*sin(tau*j/12),Z-w*cos(tau*j/12)])),{round:true})

    // Carved voussoirs close over two splayed jambs behind the smith's table.
    const back=-1.067, spring=1.942, radius=1.45
    for(const s of sides){
      const x=s*radius
      block('glass',x,back,[[.616,.362,.346,.112],[.864,.326,.313,.096],[1.526,.232,.231,.065],
        [1.876,.221,.215,.06],[2.023,.212,.203,.059]])
      for(const y of [1.49,1.853])block('brass',x,back,[[y,.286,.283,.075],[y+.128,.231,.223,.051]])
    }
    const arch=(tag,a,b,steps,R,w,d,bead,opts)=>sweep(tag,range(steps+1,i=>{
      const t=a+(b-a)*i/steps, k=i===0||i===steps?bead:0
      const section=bead?bevel(w-k,d-k,.045):[[-w,-d],[w,-d],[w,d],[-w,d]]
      return section.map(([u,v])=>[(R+u)*sin(t),spring+(R+u)*cos(t),back+v])
    }),opts)
    arch('bronze',-PI/2,PI/2,15,radius,.181,.179,0)
    for(let i=-5;i<=5;i++){
      const t=i*PI/11
      arch('glass',t-.141,t+.141,3,radius,.216,.222,.036,{side:j=>j%2?'glass':j===6?'bronze':'glass'})
    }
    arch('brass',-PI/2,PI/2,20,1.262,.058,.181,0)
    const Y=3.278
    for(let i=0;i<12;i++){
      const a=i*PI/6,L=i%2?.408:.537
      sweep('gilt',[[-.287,.69],[0,1],[.287,.69]].map(([z,k])=>
        [[0,.147],[.095,.282],[0,L],[-.095,.282]].map(([x,y])=>
          [k*x*cos(a)+y*sin(a),Y+y*cos(a)-k*x*sin(a),back+z])))
    }
    disk('brass',0,Y,back,.297,.596,16)
    for(const s of sides){
      disk('glass',0,Y,back+s*.307,.246,.06)
      disk('sun',0,Y,back+s*.344,.177,.057)
    }

    // A smith's hammer in a pair of bronze clips on the right flank.
    face(.497)
    beam('oak',-.212,.637,.132,1.317,2.118,.082,.087)
    for(const y of [.819,1.132]){
      const x=(y-.637)*.506-.212
      disk('bronze',x,y,2.056,.095,.318,8)
    }
    sweep('steel',[[-.289,.113],[-.226,.137],[-.132,.096],[.166,.094],[.274,.062]].map(([u,h])=>
      bevel(h,.103,.031).map(([v,d])=>[.128+.894*u+.447*v,1.31-.447*u+.894*v,2.158+d])))
    disk('gilt',.128,1.31,2.261,.058,.042,6)
    face(0)
    return finish(id,name,options,(m,{tag,x,y,z,n,edge,variation,wash,dab,grain})=>{
      const r=hypot(x,z),a=atan2(x,z), stroke=N(7*x,34*y+19*z-11*x,8*z+wash)
      const lip=clamp(1-edge*26)
      function hot(t){
        t=clamp(t)
        m.rgb=mix([246,50,4],[255,239,132],t)
        m.emission=[1,.047+.93*t**2,.004+.72*t**5]
        m.roughness=.34
        m.metallic=0
      }
      if(tag==='basalt'){
        const dust=clamp(.28+.59*wash+.27*dab+.29*n[1]+.19*variation)
        m.rgb=mix([65,48,53],[161,130,103],dust)
        m.light+=.27*stroke+.18*variation+.14*lip+.11*grain
        m.light*=.55+.45*clamp(12*min(y,abs(y-.331),abs(y-.678)))
        m.du+=.21*dab
        m.dv+=.23*stroke
      }else if(tag==='glass'||tag==='steel'||tag==='table'){
        const sheen=sin(12*x-9*y+11*z+1.4*wash)
        m.roughness=.4+.079*grain
        m.metallic=tag==='glass'?.13:.54
        m.light+=.24*sheen+.34*wash+.23*stroke+.28*lip+.14*n[1]
        const glow=clamp(1-abs(y-1.614)*3.45)*clamp((2.12-r)*4)
        m.rgb=mix(m.rgb,[255,83,21],glow*.64)
        m.emission=[.29*glow,.036*glow,.006*glow]
        if(tag==='glass'&&z<-.8&&y>spring){
          const u=atan2(x,y-spring)*11, v=hypot(x,y-spring)-radius
          const cut=abs(abs(v)+.125*abs(sin(u))-.102)
          if(cut<.032)m.rgb=cut<.016?[211,121,45]:[19,13,32]
        }
        if(tag==='steel'&&y>1.87&&z>-.4&&z<.7){
          const bounce=clamp((2.41-y)*2.1)*clamp(.58-n[1])
          m.rgb=mix(m.rgb,[193,67,28],bounce*.77)
          m.emission=[.21*bounce,.036*bounce,.003*bounce]
          const u=abs(x+.229),v=abs(y-2.517)
          const rune=min(abs(.65*u+v-.093),max(abs(v-.026),abs(u-.314)-.128))
          if(abs(z-Z)>.419&&rune<.027)hot(.76-rune*14)
        }
        if(tag==='table'){
          const u=abs(x+.234),v=abs(z-Z)
          const rune=min(abs(u*.56+v-.244),max(abs(v-.081),abs(u-.677)-.235),
            abs(abs(u-.718)*.72+v-.136))
          if(rune<.047)hot(.99-rune*10)
          else if(v>.347||u>1.067)m.rgb=[202,133,61]
        }
      }else if(tag==='lava'){
        let first=10,second=10
        const u=x*3+.31*dab,v=z*3+.29*wash
        for(let i=floor(u)-1;i<=floor(u)+1;i++)for(let j=floor(v)-1;j<=floor(v)+1;j++){
          const d=hypot(u-i-hash(i*57+j),v-j-hash(j*79+i+21))
          if(d<first){second=first;first=d}
          else second=min(d,second)
        }
        hot(.126+.796*clamp(1-4*(second-first))+.14*stroke+.18*dab)
        m.light=.73
        m.emission=m.emission.map(c=>c*.83)
      }else if(tag==='coal'){
        const heat=clamp(.76-5*(y-1.58)+variation+.43*wash+.52*dab+.19*grain)
        m.rgb=mix(m.rgb,[255,96,9],heat)
        m.emission=[heat,.21*heat**2,.026*heat**3]
        m.light+=.21*stroke
      }else if(tag==='sun'||tag==='fire'){
        hot((tag==='sun'?(y>3?.82:.65):.31)+.18*wash+.12*dab)
        m.light=y>3?.52:.61
        m.emission=m.emission.map(c=>c*(y>3?.71:.59))
      }
      else if(['brass','gilt','bronze'].includes(tag)){
        const dent=clamp((N(21*x,25*y,21*z)+.29*grain-.14)*6)
        m.metallic=.6
        m.roughness=.38+.12*grain+.06*dent
        m.light=.71+.12*lip+.26*wash+.18*stroke+.21*dab+.14*n[1]-.21*dent
        m.du+=.26*dent
        m.dv+=.18*stroke
      }
    })
  }
  return {id,name,seed:67,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
