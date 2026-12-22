const {shipyard}=require('./dock-shack.js')
const {PI,cos,sin,abs,hypot,min,max,atan2}=Math

module.exports=kit=>{
  const id='route-barrier-gate', name='Frontier Mechanical Drawbridge'
  function build(seed,options) {
    const {sweep,cast,post,line,beam,finish,N,hash,clamp,mix,range,sides,circle,tau}=shipyard(kit,seed,{
      post:[132,74,43],oak:[178,107,54],cut:[201,149,86],stone:[129,141,140],
      iron:[57,69,85],chain:[67,81,98],brass:[187,111,33],bronze:[117,62,27],
      gold:[236,148,26],bright:[255,201,90],shade:[42,30,37],roof:[28,101,101],
      lamp:[255,162,39],fire:[255,189,38],leaf:[92,132,45]
    },{post:1.45,oak:1.45,stone:1.12,iron:.86,chain:1.15,gold:1.48,fire:2,lamp:1.55})
    const axis=2.68, rail=1.28, lock=.97
    const section=(w,h,c)=>[[-w+c,-h],[w-c,-h],[w,-h+c],[w,h-c],[w-c,h],[-w+c,h],[-w,h-c],[-w,-h+c]]
    const disk=(tag,x,y,z,r,d,n=12)=>cast(tag,circle(x,y,r,n),z,d,{round:true})
    function rock(x,z,y,Y,w,d,key) {
      const q=section(w,d,.35*min(w,d)).map(([u,v],i)=>[u,v+.052*(hash(i+key)-.5)])
      sweep('stone',[[y,.85],[y+.056,1],[Y-.043,.98],[Y,.82]].map(([h,k])=>
        q.map(([u,v],j)=>[x+k*u,h+(h===y||h===Y?0:.031*(hash(j+key)-.5)),z-k*v])))
    }
    function lantern(x) {
      const tier=(tag,levels)=>post(tag,x,0,levels,6)
      tier('brass',[[1.875,.31],[1.93,.374],[1.97,.264]])
      tier('lamp',[[1.95,.217],[2.08,.25],[2.314,.274]])
      for(let i=0;i<6;i++) {
        const a=(i+.5)*tau/6
        line([[x+.223*sin(a),1.946,.223*cos(a)],[x+.286*sin(a),2.32,.286*cos(a)]],.028,'iron',5)
      }
      tier('brass',[[2.275,.316],[2.3,.393],[2.341,.388]])
      tier('roof',[[2.325,.428],[2.368,.341],[2.428,.194],[2.516,.078]])
      tier('brass',[[2.476,.11],[2.54,.111],[2.6,.043]])
    }

    for(const s of sides) {
      const x=axis*s
      rock(x,0,0,.252,.52,.543,35+s)
      for(const t of sides) rock(x+t*.215,0,.245,.482,.216,.45,43+3*s+t)
      rock(x,0,.473,.62,.469,.47,77+s)
      const timber=(tag,rows)=>sweep(tag,rows.map(([y,r])=>
        section(r,r,.24*r).map(([u,v])=>[x+u,y,-v])))
      timber('post',[[.56,.324],[.92,.283],[1.27,.31],[1.83,.274],[1.93,.309]])
      for(const y of [.68,1.82]) {
        timber('iron',[[y-.095,.324],[y-.071,.348],[y+.07,.348],[y+.096,.321]])
        for(const t of sides) disk('brass',x+.156*t,y,.346,.046,.051,6)
      }
      lantern(x)
      for(const t of sides) for(let j=-2;j<=2;j++) {
        const reach=.3+.11*hash(s*27+3*j+t), lean=j*.064
        sweep('leaf',[[0,0,.028],[.66,.44,.047],[1,1,.003]].map(([h,k,r])=>
          range(3,i=>[x+t*.31+k*lean+r*sin(tau*i/3),.16+h*reach,.427+.142*k+.019*j+r*.5*cos(tau*i/3)])))
      }
    }

    // The ends of the beam sit inside the posts.
    sweep('oak',range(17,i=>{
      const x=(i-8)*.32
      return section(.175,.302,.049).map(([z,y],j)=>
        [x,rail+y+.009*sin(7*x+j)+.007*sin(13*x),-z+.006*sin(8*x+j)])
    }),{ends:['cut','cut']})
    for(const s of sides) {
      for(const x of [.51,2.18]) {
        sweep('iron',[-.091,.091].map(u=>section(.21,.335,.065).map(([z,y])=>[u+s*x,y+rail,-z])))
        for(const y of [1.084,1.476]) disk('brass',s*x,y,.216,.055,.042,6)
      }
      disk('iron',s*2.18,1.24,.308,.064,.23)
      disk('brass',s*2.18,1.24,.434,.112,.067,8)
    }
    disk('iron',-axis,rail,.317,.244,.093)
    disk('brass',-axis,rail,.376,.177,.063)
    disk('iron',-axis,rail,.417,.098,.068,6)

    // Follow the sag by arc length so that the end links have the same pitch.
    const sag=t=>.81+.43*t-2.27*t*(1-t)
    const lengths=[0]
    for(let j=1;j<=400;j++) lengths.push(lengths[j-1]+hypot(1.74/400,sag(j/400)-sag((j-1)/400)))
    for(const s of sides) for(let i=0;i<=9;i++) {
      const t=lengths.findIndex(l=>l>=lengths[400]*(i/9))/400
      const x=s*(.44+1.74*t), y=sag(t), slope=atan2(4.54*t-1.84,s*1.74)
      const tilt=i%2?-.23:1.34
      sweep('chain',range(12,j=>{
        const a=tau*j/12
        return range(6,k=>{
          const r=.042*cos(k*tau/6), z=-.042*sin(k*tau/6)
          const u=(.164+r)*cos(a), v=(.112+r)*sin(a)
          const h=v*cos(tilt)-z*sin(tilt)
          return [x+u*cos(slope)-h*sin(slope),y+u*sin(slope)+h*cos(slope),.339+v*sin(tilt)+z*cos(tilt)]
        })
      }),{round:true,loop:true})
    }

    // A six spoke winch with a toothed outer rim and an offset hand crank.
    disk('iron',axis,rail,.307,.374,.065,16)
    disk('bronze',axis,rail,.371,.149,.123)
    disk('iron',axis,rail,-.379,.307,.174)
    disk('oak',axis,rail,-.514,.228,.134)
    disk('brass',axis,rail,-.582,.275,.063)
    disk('iron',axis,rail,-.629,.113,.063,6)
    disk('iron',-axis,rail,-.306,.181,.084)
    disk('brass',-axis,rail,-.366,.106,.062,6)
    for(let i=0;i<6;i++) {
      const a=i*PI/3+.197
      beam('brass',axis,rail,axis+.375*cos(a),rail+.375*sin(a),.405,.082,.086)
    }
    sweep('brass',range(56,i=>{
      const a=tau*i/56, R=i%4<2?.491:.415
      return [[R,.34],[.32,.34],[.32,.475],[R,.475]].map(([r,z])=>[axis+r*cos(a),rail+r*sin(a),z])
    }),{loop:true})
    disk('bronze',axis,rail,.45,.154,.13)
    disk('brass',axis,rail,.528,.114,.056,8)
    disk('iron',axis,rail,.57,.063,.062,6)
    disk('bronze',axis+.235,rail-.268,.522,.058,.183,8)
    disk('iron',axis+.235,rail-.268,.605,.085,.111,8)

    // The shackle clears the top of the crossbar.
    line([[-.263,1.265,.341],...range(15,i=>{
      const a=i*PI/14
      return [-.263*cos(a),1.647+.263*sin(a),.341]
    }),[.263,1.265,.341]],.092,'gold',10)
    for(const s of sides) post('bronze',s*.263,.341,[[1.318,.121],[1.415,.121],[1.444,.094]],10)
    const plate=(tag,levels)=>sweep(tag,levels.map(([z,w,h])=>
      section(w,h,.098).map(([x,y])=>[x,y+lock,z])))
    plate('gold',[[.187,.435,.334],[.24,.502,.399],[.451,.502,.399],[.515,.451,.354]])
    plate('shade',[[.508,.424,.326],[.532,.41,.312]])
    plate('roof',[[.529,.388,.292],[.55,.382,.287]])
    for(const s of sides) for(const t of sides) {
      cast('gold',[[0,-.082],[.069,0],[0,.082],[-.069,0]].map(([u,v])=>[s*.304+u,lock+t*.172+v]),.558,.026)
      disk('bright',s*.304,lock+t*.172,.58,.031,.032,6)
    }
    disk('bronze',0,lock,.556,.281,.034,20)
    disk('bright',0,lock,.577,.254,.034,20)
    disk('shade',0,lock,.594,.218,.029,20)
    disk('fire',0,lock+.062,.61,.091,.024,16)
    cast('fire',[[-.076,lock-.158],[.076,lock-.158],[.021,lock+.015],[-.021,lock+.015]],.607,.024)

    return finish(id,name,options,(m,{tag,x,y,z,n,a,b,w,h,edge,dab,grain,wash,variation})=>{
      const X=abs(x), dx=X-axis
      if(tag==='leaf') {
        m.rgb=mix([38,71,35],[174,196,52],(y-.23)*3+.29*wash)
      } else if(tag==='stone') {
        const bed=min(y,abs(y-.25),abs(y-.48),abs(y-.62))
        const moss=clamp((wash+.42*dab+.25*grain+.34*n[1]+.09-bed*2)*5)
        m.rgb=mix(mix([72,90,112],[184,167,138],.46+variation*.47+.52*wash),
          mix([39,70,40],[138,174,56],.38+.56*dab+.54*n[1]+.27*grain),moss)
        m.light*=.61+.39*clamp(bed*17)+.22*dab+.18*grain
        m.du+=.2*dab
      } else if(tag==='post') {
        const fiber=(abs(n[0])>.7?z:dx)+.017*wash+.008*sin(12*y+dx*15)
        const crack=abs(fiber-.098*sin(axis*4)+.015*sin(6*y))
        m.light*=.58+.42*clamp(min(y-.757,1.74-y)*5)
        m.light+=.41*N(fiber*49,2.8*y,variation*19)-.42*clamp(1-crack*67)
        m.light*=.54+.46*clamp((hypot(dx,y-rail)-(x<0?.226:.38))*10)
        m.rgb=mix(m.rgb,[211,167,112],.25+.45*wash+.24*dab)
      } else if(tag==='oak'&&z>-.2) {
        const v=y-rail, stripe=sin(9.55*(x+.71*v)+.12*grain+.07*dab)
        const paint=clamp((.244-abs(v))*83)*clamp((.367-.52*dab-.45*grain)*4)
        m.rgb=mix(m.rgb,mix([159,38,22],[247,209,140],clamp(.5+stripe*6)),paint)
        const streak=N(2*x,65*v+2*wash,11*z)
        m.light*=.56+.44*clamp((min(abs(X-.51),abs(X-2.18))-.078)*9)
        m.light+=.43*streak-.34*clamp((abs(v)-.221)*60)*clamp((.262-abs(v))*60)
        m.dv+=.22*streak
      } else if(tag==='lamp'||tag==='fire') {
        const hot=tag==='fire'?clamp(1.2-6*hypot(x,y-lock-.04)):clamp(1.26-2*hypot(a/w*6%1-.5,b/h-.47))
        m.rgb=mix([212,59,2],[255,165,26],hot)
        m.emission=[1.3,.115+.38*hot,.01+.033*hot].map(v=>v*(.38+.68*hot))
        m.roughness=.21
      } else if(tag==='shade'&&z>.58) {
        const r=hypot(x,y-lock)
        const heat=clamp(1-r*5)
        m.emission=[.4,.077,.004].map(v=>v*heat)
        m.rgb=mix(m.rgb,[180,87,24],clamp(1-abs(r-.194)*80))
      } else if(['chain','gold','bright','roof'].includes(tag)) {
        const hammer=N(25*x,26*y,24*z)
        m.metallic=.55
        m.roughness=.34+.22*hammer
        m.light+=.34*n[1]+.36*hammer+.21*wash+.17*clamp(1-edge*49)
        m.du+=.24*hammer
        if(tag==='gold') {
          m.light*=.78+.23*clamp(y-lock+.54)
          if(y>1.44) m.light+=.19*clamp(1-abs(z-.407)*45)
        }
        if(tag==='chain') m.light+=.22*clamp(n[1]*3)-.22*clamp((.33-z)*10)
        if(tag==='roof'&&y>2) {
          const rib=abs(sin(3*atan2(dx,z)+PI/2))*hypot(dx,z)
          m.rgb=mix(m.rgb,[225,157,67],clamp(1-rib*26))
        }
      } else if(tag==='brass') {
        m.light*=.72+.21*clamp((z-.36)*8)+.21*dab
        if(x>2.21&&abs(y-rail)<.5&&z>.33) {
          const r=hypot(dx,y-rail)
          m.rgb=mix(m.rgb,[210,143,45],clamp((z-.434)*22))
          m.light*=.83+.17*clamp((r-.385)*20)
          m.light-=.39*clamp(1-abs(r-.36)*76)
        }
      }
      m.light*=.54+.46*clamp(y*4.5)
    })
  }
  return {id,name,seed:64,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
