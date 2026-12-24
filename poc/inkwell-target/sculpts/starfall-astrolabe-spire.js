const {shipyard}=require('./dock-shack.js')
const {PI,sin,cos,abs,min,hypot,atan2}=Math

module.exports=kit=>{
  const id='starfall-astrolabe-spire', name='Starfall Astrolabe Spire'
  function build(seed,options) {
    const marble=[126,142,168], night=[38,46,78], brass=[212,164,66], gilt=[248,208,108]
    const cyan=[56,192,238], amethyst=[140,72,220]
    const {face,sweep,post,cast,circle,range,sides,tau,finish,mix,clamp,N,grid,vertex}=shipyard(kit,seed,{
      marble,flute:marble,night,dial:night,trimGold:brass,meridian:brass,brass,gilt,bronze:[120,78,34],band:brass,
      core:cyan,gem:cyan,shard:amethyst
    },{night:.62,bronze:.65,marble:1.18,meridian:1.42,dial:1.65,band:1.55,core:2.4,shard:1.4})
    const polar=(a,y,r)=>[r*sin(a),y,r*cos(a)]
    const tier=(tag,rows,n=12)=>post(tag,0,0,rows,n)
    const oct=(tag,rows)=>sweep(tag,rows.map(([y,r])=>range(8,i=>polar((i+.5)*PI/4,y,r))))
    const stud=(tag,y,z,r,d)=>cast(tag,circle(0,y,r,6),z,d,{round:true})
    const star=(y,z,r)=>{
      for(let i=0;i<8;i++) {
        const t=i*PI/4, l=i%2?.63:1
        cast(i%2?'brass':'gilt',[[0,0],[.156,.31],[0,l],[-.156,.31]].map(([u,v])=>
          [r*(u*cos(t)+v*sin(t)),y+r*(v*cos(t)-u*sin(t))]),z,i%2?.026:.046)
      }
      stud('gem',y,z+.023,r*.235,.054)
    }

    // Recess the joint behind both bevels. Fold the straps over the step.
    oct('night',[[.09,1.31],[.287,1.31],[.31,1.093],[.48,1.093]])
    for(const [y,r] of [[0,1.397],[.291,1.144]]) {
      oct('marble',[[y,r-.071],[y+.066,r],[y+.215,r],[y+.27,r-.078]])
    }
    for(let i=0;i<8;i++) {
      face((i+.5)*PI/4)
      sweep('brass',[[.051,1.356,.064],[.109,1.375,.115],[.211,1.375,.115],[.287,1.294,.091],
        [.303,1.124,.091],[.461,1.129,.083],[.529,1.068,.045]].map(([y,z,w])=>
        [[-w,z],[0,z+.054],[w,z],[w*.73,z-.08],[-w*.73,z-.08]].map(([x,d])=>[x,y,d])))
      stud('gilt',.157,1.424,.056,.059)
      stud('gilt',.406,1.177,.042,.048)
    }
    face(0)
    oct('night',[[.548,.926],[.629,.832],[.691,.706]])
    oct('brass',[[.591,.858],[.644,.845],[.706,.706]])
    sweep('flute',[[.675,.705,0],[.793,.629,1],[1.283,.565,1],[1.419,.681,0]].map(([y,r,k])=>
      range(48,i=>polar(i*tau/48,y,r-k*[0,.085,0][i%3]))))
    oct('brass',[[1.329,.63],[1.392,.76],[1.462,.778]])
    oct('marble',[[1.432,.747],[1.554,1.043],[1.655,1.043],[1.704,.99]])
    oct('trimGold',[[1.633,1.034],[1.666,1.066],[1.72,1.026],[1.739,.962]])
    tier('dial',[[1.716,.897],[1.756,.897]],32)
    for(let i=0;i<4;i++) {
      face(i*PI/2)
      cast('brass',circle(0,1.03,.322,8),.553,.232)
      cast('night',circle(0,1.03,.279,8),.672,.038)
      star(1.03,.701,.268)
    }
    for(let i=0;i<8;i++) {
      face(i*PI/4)
      sweep('gilt',[1.746,1.771].map(y=>[[0,i%2?.692:.804],[.122,.32],[0,.142],[-.122,.32]]
        .map(([x,z])=>[x,y,z])))
    }

    // The four marble ribs have gilded leading edges and a common bronze socket.
    for(let i=0;i<4;i++) {
      face(PI/4+i*PI/2)
      sweep('marble',[[1.732,.7,.136],[1.804,.709,.153],[1.912,.681,.111],[2.043,.587,.085],
        [2.115,.493,.096],[2.184,.394,.136],[2.262,.384,.097]].map(([y,z,w])=>
        [[-1,.35],[-.41,.85],[.41,.85],[1,.35],[.6,-.8],[-.6,-.8]].map(([u,v])=>[u*w,y,z+v*w])),
        {side:j=>['marble','gilt','marble','brass','bronze','brass'][j]})
      stud('gem',1.834,.806,.054,.067)
    }
    face(0)
    tier('bronze',[[1.735,.351],[1.831,.304],[1.971,.185],[2.123,.336],[2.206,.32]])
    tier('brass',[[2.079,.338],[2.157,.531],[2.294,.531],[2.34,.435]])
    tier('bronze',[[2.189,.542],[2.269,.542]])
    tier('gilt',[[2.303,.486],[2.356,.441],[2.386,.285]])
    for(let i=0;i<8;i++) {
      face(i*PI/4)
      stud('gem',2.23,.533,.052,.059)
      const h=i%2?.295:.184
      sweep('shard',[[2.306,.351,.054],[2.389,.419,.088],[2.389+h,.483,.009]].map(([y,z,r])=>
        range(5,j=>[r*sin(tau*j/5),y,z+r*cos(tau*j/5)])))
    }
    face(0)
    const center=3.105
    tier('brass',[[2.29,.174],[2.462,.115],[2.513,.053],[3.829,.053],[3.942,.11],[4.168,.086]])
    tier('gilt',[[2.548,.076],[2.61,.127],[2.69,.111]],8)
    tier('gilt',[[3.52,.111],[3.6,.127],[3.662,.076]],8)

    // Each frame uses two in-plane directions and their normal for the bevels and raised marks.
    const X=[1,0,0],Y=[0,1,0],Z=[0,0,1], e=28*PI/180, c=-34*PI/180
    function orbit(radius,u,v,width,depth,count,marked=false) {
      const n=kit.KIT.V.cross(u,v)
      const point=(a,r,d)=>u.map((x,j)=>Y[j]*center+r*(x*cos(a)+v[j]*sin(a))+n[j]*d)
      const profile=radius===.56?[[-1,-1],[-1,1],[1,1],[1,-1]]:
        [[-1,-.68],[-1,.68],[-.67,1],[.67,1],[1,.68],[1,-.68],[.67,-1],[-.67,-1]]
      const rim=marked?'meridian':'bronze'
      const finishTags=['bronze','gilt',rim,'gilt',marked?'band':'brass','gilt',rim,'gilt']
      sweep('brass',range(count,i=>profile.map(([r,d])=>point(i*tau/count,radius+r*width,d*depth))),
        {loop:true,side:j=>finishTags[j]})
      if(marked) for(let i=0;i<24;i++) {
        const a=i*PI/12
        if(i%12===0) continue
        const major=i%4===0
        if(major) for(const s of sides) {
          sweep('gilt',[width-.017,width+.026].map(h=>
            [[1,0],[0,1],[-1,0],[0,-1]].map(([t,d])=>point(a+t*.025,radius+h,(s+d)*depth*.69))))
        }
        sweep('gilt',[width-.012,width+(major?.036:.018)].map(h=>
          [[1,0],[0,1],[-1,0],[0,-1]].map(([t,d])=>point(a+t*(major?.088:.022),radius+h,d*depth*.9))))
      }
    }
    orbit(.98,X,Y,.072,.095,48,true)
    orbit(.86,X,[0,sin(e),cos(e)],.052,.072,44,true)
    orbit(.72,Z,[cos(c),sin(c),0],.04,.049,40)
    orbit(.56,X,Z,.034,.044,32)

    // Through pins run from the inner ring to the opposing gimbal bearings.
    for(let i=0;i<4;i++) {
      face(i*PI/2)
      const r=i%2?.98:.72
      stud('brass',center,(.53+r)/2,.046,r-.53)
      cast('bronze',circle(0,center,.115,10),r,.207,{round:true})
      cast('gilt',circle(0,center,.129,10),r+.092,.059,{round:true})
      sweep('gem',[[.099,.082],[.132,.082],[.17,.045]].map(([d,w])=>
        circle(0,center,w,6).map(([x,y])=>[x,y,r+d])))
      face(PI/4+i*PI/2)
      sweep('brass',[[2.327,.146,.077],[2.5,.217,.059],[2.735,.453,.053],[2.94,.547,.038],
        [3.101,.549,.063],[3.174,.469,.046],[3.206,.357,.041],[3.263,.266,.012]].map(([y,z,w])=>
        [[-1,.28],[0,1],[1,.28],[.62,-.81],[-.62,-.81]].map(([u,v])=>[w*u,y,z+w*v])),
        {side:j=>j<2?'gilt':'brass'})
    }
    face(0)
    for(const s of sides) {
      sweep('brass',[[.685,.067],[.768,.079],[.792,.048],[.915,.048],[.95,.097],[1.055,.097],[1.083,.056]]
        .map(([r,w])=>circle(0,0,w,8).map(([u,v])=>
          [s*(r*cos(c)-u*sin(c)),center+s*(r*sin(c)+u*cos(c)),v])),{round:true})
    }

    // Keep the crown and pavilion facets independent at each shoulder.
    const levels=[[2.553,.024],[2.926,.353],[3.115,.397],[3.299,.352],[3.657,.023]]
    const rows=levels.map(([y,r])=>range(8,j=>vertex(polar(j*PI/4,y,r))))
    for(let i=1;i<rows.length;i++) for(let j=0;j<8;j++) {
      grid('core',[rows[i-1],rows[i]].map(row=>[row[j],row[(j+1)%8]]))
    }
    for(const row of [rows[0].slice().reverse(),rows.at(-1)]) {
      for(let j=1;j<=5;j+=2) grid('core',[[row[0],row[j]],[row[j+2],row[j+1]]])
    }

    // A rising crescent cups the lower ray of the polar star.
    sweep('gilt',range(23,i=>{
      const t=(i-11)*.19,w=.009+.055*cos((i-11)*PI/22)
      return range(6,j=>{
        const r=.254+w*cos(j*PI/3)
        return [r*sin(t),4.395-r*cos(t),-1.34*w*sin(j*PI/3)]
      })
    }),{side:j=>j===0||j===5?'brass':'gilt'})
    star(4.381,0,.196)

    return finish(id,name,options,(m,{tag,x,y,z,n,a,b,w,h,edge,wash,dab,grain,variation})=>{
      const angle=atan2(x,z),r=hypot(x,z)
      if(tag==='marble'||tag==='flute') {
        const vein=N(x*8,42*y+7*x,11*z)
        const cloud=clamp(.35+.72*wash+.33*dab+.57*vein+.28*n[1])
        m.rgb=mix(marble,[184,192,206],cloud)
        m.light=.86+.13*grain+.13*variation+.07*clamp(1-edge*32)
        m.light*=tag==='flute'?.79+.21*cos(16*angle+.69):.73+.27*clamp(12*min(y,abs(y-.28),abs(y-.566)))
        if(y<.255) {
          const lozenge=abs(y-.14)+.21*abs(sin(4*angle))
          m.rgb=mix(m.rgb,night,clamp(1.6-65*abs(lozenge-.084)))
          m.rgb=mix(m.rgb,brass,clamp(2-36*lozenge))
        }
        m.dv+=.15*vein
        m.roughness=.59+.09*dab
      } else if(tag==='night'||tag==='dial') {
        m.rgb=mix(night,[76,90,118],.38+.45*dab+.28*n[1])
        if(tag==='dial') {
          const tick=clamp(1.6-4*abs(sin(32*angle)))*clamp((r-.823)*70+(cos(16*angle)>.8?4:0))
          m.rgb=mix(m.rgb,gilt,tick+clamp(1.4-120*min(abs(r-.775),abs(r-.876),abs(r-.542))))
        }
      } else if(tag==='core'||tag==='shard'||tag==='gem') {
        const facet=sin(3*atan2(n[0],n[2])+n[1]*5)
        const violet=tag==='shard'?1:tag==='gem'?0:clamp(5*abs(y-center)-.64+.51*facet)
        const rib=tag==='core'?clamp(1-abs(sin(4*angle))*5):0
        const glow=clamp(.38+.44*facet+.16*dab+rib+.2*n[1])
        m.rgb=mix(mix(cyan,[172,248,255],glow),mix(amethyst,[218,152,255],glow),violet)
        m.light=.52+.28*glow
        m.emission=mix([.008,.22,.45],[.19,.022,.44],violet).map(v=>v*(.47+.97*glow))
        m.roughness=.22-.04*glow
        m.du=m.dv=0
      } else {
        if(tag==='meridian') {
          const groove=clamp(1.55-4*abs(a/w-.5))
          const mark=clamp(1.7-6*abs(sin(24*PI*b/h)))
          m.rgb=mix(mix(brass,night,.9*groove),gilt,mark)
        }
        if(tag==='band') {
          const tick=clamp(1.5-4*abs(sin(72*PI*b/h)))*clamp(1.36-13*a)
          m.rgb=mix(brass,night,tick)
        }
        if(tag==='trimGold') {
          const cut=abs(y-1.687)+.061*abs(sin(8*angle))
          m.rgb=mix(brass,night,clamp(2-43*cut))
        }
        const hammer=N(x*29,y*28,z*29)
        m.light=(tag==='gilt'?.77:.673)+.075*n[1]+.16*wash+.26*hammer+.1*grain+.105*clamp(1-41*edge)
        if(y<1.73) m.light*=.78+.22*clamp(28*min(abs(y-.29),abs(y-.56),abs(y-1.424)))
        m.metallic=.63
        m.roughness=.28+.08*clamp(.5+hammer+dab)
        m.du+=.17*hammer
        m.dv+=.1*grain
      }
    })
  }
  return {id,name,seed:97,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
