const {shipyard}=require('./dock-shack.js')
const {PI,sin,cos,abs,min}=Math

module.exports=kit=>{
  const id='starfall-balustrade-wall', name='Starfall Balustrade Wall'
  function build(seed,options) {
    const marble=[184,192,206], slate=[82,96,126], gold=[212,164,66], gilt=[248,208,108]
    const {face,vertex,grid,sweep,cast,post,finish,range,tau,sides,mix,clamp,N}=shipyard(kit,seed,{
      marble,slate,gold,gilt,bed:[46,54,86],bronze:[118,78,34],crystal:[64,196,238],violet:[148,78,224]
    },{bed:1.4,gold:1.2,crystal:1.6,violet:1.6})
    const bevel=(u,v,c)=>[[-u+c,v],[u-c,v],[u,v-c],[u,c-v],[u-c,-v],[c-u,-v],[-u,c-v],[-u,v-c]]
    function tier(tag,x,levels) {
      sweep(tag,levels.map(([y,w,d,c])=>bevel(w,d,c).map(([u,z])=>[x+u,y,z])))
    }
    function block(tag,x,lo,hi,w,d,b) {
      tier(tag,x,[[lo,w-b,d-b,b],[lo+b,w,d,b],[hi-b,w,d,b],[hi,w-b,d-b,b]])
    }
    function bezel(x,y,z,w,h) {
      const rim=bevel(w,h,.62*min(w,h)).reverse()
      sweep('gold',rim.map(([u,v])=>[[.85,-.02],[.85,.028],[.91,.045],[1,.028],[1,-.02]]
        .map(([k,d])=>[x+u*k,y+v*k,z+d])),{loop:true,side:i=>i===1?'gilt':'gold'})
      cast('bed',rim.map(([u,v])=>[x+.93*u,y+.93*v]),z-.015,.044)
    }
    function star(tag,x,y,z,w,h,d) {
      const ring=(scale,depth)=>range(8,j=>{
        const a=(j-1)*PI/4, r=scale*(j%2?1:.39)
        return vertex([x-w*r*sin(a),y+h*r*cos(a),z+depth])
      })
      const lower=ring(1,-.014), upper=ring(.91,.014)
      const base=vertex([x,y,z-.014]), peak=vertex([x,y,z+d])
      for(let j=0;j<8;j+=2) {
        const k=(j+2)%8
        grid(tag,[[lower[j],lower[j+1],lower[k]],[upper[j],upper[j+1],upper[k]]])
        grid(tag,[[upper[j],upper[j+1]],[peak,upper[k]]])
        grid(tag,[[lower[k],lower[j+1]],[base,lower[j]]])
      }
    }

    // Recess the mortar behind the chamfered ashlar and its projecting water table.
    block('bed',0,.003,.346,1.58,.288,.014)
    for(let j=-3;j<=3;j++) block('slate',j*.448,0,.299,.221,.307,.02)
    block('gold',0,.274,.332,1.57,.302,.012)
    block('marble',0,.32,.432,1.575,.325,.028)
    block('marble',0,1.337,1.494,1.57,.284,.037)
    block('bronze',0,1.449,1.51,1.57,.304,.013)
    tier('gold',0,[[1.479,1.57,.3,.018],[1.506,1.57,.329,.021],[1.55,1.57,.329,.021],[1.58,1.57,.295,.02]])

    for(const s of sides) {
      const x=1.76*s
      tier('slate',x,[[0,.229,.38,.04],[.023,.24,.4,.042],[.164,.24,.4,.042],
        [.211,.223,.364,.04],[.343,.223,.364,.04],[.39,.21,.341,.046]])
      block('gold',x,.346,.42,.24,.384,.018)
      block('marble',x,.406,.505,.235,.373,.027)
      block('marble',x,.472,1.343,.186,.305,.036)
      for(const a of [0,PI/2,PI,3*PI/2]) {
        face(a)
        const front=abs(cos(a))>.5, w=front?.15:.269, d=front?.305:.186
        sweep('marble',range(13,j=>{
          const u=w*(j/6-1), r=[.03,.028,.002,.028][j%4]
          return [[.484,-.023],[1.326,-.023],[1.326,r],[.484,r]]
            .map(([y,v])=>[x*cos(a)+u,y,x*sin(a)+d+v])
        }))
      }
      face(0)
      block('gold',x,1.298,1.39,.226,.358,.021)
      tier('marble',x,[[1.372,.21,.342,.041],[1.421,.24,.395,.048],[1.49,.24,.395,.048],[1.516,.227,.374,.045]])
      block('gold',x,1.501,1.594,.24,.4,.022)
      block('marble',x,1.58,1.646,.221,.355,.024)
      post('bronze',x,0,[[1.624,.18],[1.661,.19],[1.696,.109]],12)
      sweep('gold',[[1.645,.12,0],[1.672,.184,.065],[1.698,.092,0]].map(([y,r,l])=>
        range(16,j=>[x+r*sin(j*PI/8),y+(j%2)*l,r*cos(j*PI/8)])))
      post('crystal',x,0,[[1.677,.081],[1.736,.111],[1.798,.025]],8)

      for(let i=0;i<3;i++) {
        const u=s*(.747+i*.322)
        post('marble',u,0,[[.408,.134],[.477,.134],[.559,.098],
          [.648,.118],[.706,.113],[.806,.075],[.944,.058],[1.076,.069],
          [1.185,.115],[1.23,.115],[1.275,.14],[1.367,.14]],10)
        for(const y of [.522,1.171]) post('gold',u,0,[[y-.029,.11],[y,.128],[y+.028,.11]],8)
        // A pair of curving haunches above each turned shaft.
        sweep('marble',range(9,j=>{
          const t=(j-4)/4, lo=1.195+.137*Math.sqrt(1-(1-abs(t))**2)
          return [[lo,-.17],[1.38,-.17],[1.38,.17],[lo,.17]].map(([y,z])=>[u+.161*t,y,z])
        }))
      }
    }

    block('marble',0,.392,1.37,.592,.244,.047)
    for(const angle of [0,PI]) {
      face(angle)
      for(const s of sides) {
        const x=s*1.76
        bezel(x,.926,.339,.155,.271)
        star('gilt',x,.926,.35,.11,.202,.039)
        cast('crystal',[[x,.868],[x+.031,.926],[x,.984],[x-.031,.926]],.38,.034)
        star('gilt',s*.938,1.526,.33,.067,.041,.022)
      }
      bezel(0,.883,.251,.54,.455)
      // Trace two arcs from horn to horn, with a gilded ridge on the moon.
      sweep('gold',range(25,i=>{
        const t=i/24, a=1.08+t*(tau-2.16), b=1.59+t*(tau-3.18)
        const outer=[.344*cos(a)-.054,.344*sin(a)]
        const inner=[.107+.279*cos(b),.29*sin(b)]
        return [[0,.245],[0,.312],[.36,.354],[.83,.341],[1,.308],[1,.245]]
          .map(([k,z])=>{const [x,y]=mix(inner,outer,k);return [x*.94-y*.342,.883+y*.94+x*.342,z]})
      }),{side:i=>i===2?'gilt':i===4?'marble':'gold'})
      star('gilt',.122,.934,.265,.215,.26,.087)
      for(const s of sides) star('violet',.298,.905+s*.161,.265,.048,.069,.045)
    }
    return finish(id,name,options,(m,{tag,x,y,z,n,edge,variation,wash,dab,grain})=>{
      const stroke=N(x*14,39*y-17*x+9*z,z*14)
      if(tag==='marble'||tag==='slate'||tag==='bed') {
        const vein=clamp(1-abs(sin(16*y+5*x+6*z+3*wash+.4*dab))*9)
        if(tag==='marble') m.rgb=mix([126,142,168],marble,.68+.52*wash+.33*variation)
        if(tag==='slate') m.rgb=mix([46,54,86],slate,.69+.54*wash+.44*variation)
        m.light=((tag==='marble'?.75:.84)+.14*dab+.1*stroke+.08*grain+.085*vein+.08*clamp(1-edge*58))
          *(.59+.41*clamp(y*5))*(1-.17*clamp(1-abs(y-1.34)*6))
        if(tag==='marble'&&abs(x)>1.54&&y>.5&&y<1.3) {
          const dx=abs(abs(x)-1.76)
          const flute=abs(z)>.303&&dx<.151 ? (.335-abs(z))/.028 :
            dx>.184&&abs(z)<.27 ? (.216-dx)/.028 : 0
          m.light*=1-.36*clamp(flute)
        }
        if(tag==='marble'&&abs(x)<1.55) {
          const shoulder=min(abs(y-.432),abs(y-1.171),abs(y-.522))
          m.light*=1-.19*clamp(1-shoulder*14)
        }
        if(tag==='bed'&&y>.5) m.rgb=mix([33,36,70],[66,73,121],.36+wash+.4*grain)
        m.dv+=.12*stroke
        m.roughness=.68+.13*grain
      } else if(tag==='violet'||tag==='crystal') {
        m.light=.7+.14*grain
        m.emission=tag==='violet'?[.09,.02,.23]:[.025,.19,.31]
        m.roughness=.21
        m.du=m.dv=0
      } else {
        const hammer=N(x*26,y*26,z*26)
        m.light=(tag==='gilt'?.83:.78)+.13*wash+.16*hammer+.1*stroke+.07*clamp(1-edge*46)+.04*n[1]
        if(tag==='gold'&&y>1.47&&abs(x)<1.55) {
          const groove=clamp(1.5-abs(abs(z)-.231)*95)*clamp((y-1.55)*55)
          const u=abs(x/.48-Math.round(x/.48)), v=abs(z)/.48
          const diamond=clamp(1.5-abs(u+v-.39)*36)
          const spark=clamp(2-11*(u+v+9*u*v))
          const top=clamp((y-1.571)*120)
          m.rgb=mix(m.rgb,[118,78,34],groove+.66*top*diamond)
          m.rgb=mix(m.rgb,gilt,top*spark)
          m.dv+=.23*top*diamond
        }
        m.metallic=.62
        m.roughness=.3+.08*clamp(.5-hammer)
        m.du+=.12*hammer
      }
    })
  }
  return {id,name,seed:67,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
