const {shipyard}=require('./dock-shack.js')
const {PI,sin,abs,min,max,hypot,sqrt}=Math

module.exports = kit => {
  const id='coastal-skiff',name='Coastal Adventure Skiff'
  function build(seed,options) {
    const {box,cast,face,sweep,post,line,coil,vertex,grid,finish,N,rect,range,sides,hash,clamp,mix}=shipyard(kit,seed,{
      hull:[164,95,52],teal:[34,134,134],ivory:[245,212,148],spar:[148,85,44],
      canvas:[255,233,182],lining:[255,233,182],hem:[180,125,76],rib:[105,58,35]
    },{hull:1.23,dark:.4,rib:.67,teal:1.55,ivory:1.4,rope:1.74,canvas:1.86,lining:1.86,hem:.7,spar:1.12})
    // The plank edges share a rising sheer and flare out above the keel.
    const stations=range(17,i=>i/8-1)
    const rocker=t=>.19*t**4+.33*max(0,t)**6
    const rail=t=>1.095+.29*t*t+.138*max(0,t)**4
    const breadth=t=>1.044-.54*t*t-.454*max(0,t)**3
    const height=(t,f)=>.116+rocker(t)+(rail(t)-.116-rocker(t))*f
    const width=(t,f)=>.076+(breadth(t)-.076)*sqrt(f)*(1.34-.34*f)
    const length=(t,f)=>t*2.38+.381*max(0,t)**5*f
    const plank=(s,t,f,offset)=>[s*(width(t,f)+offset),height(t,f),length(t,f)]
    sweep('oak',stations.map(t=>rect(0,rocker(t)+.102,.178,.204).map(([x,y])=>[x,y,2.38*t])))
    const levels=[0,.104,.271,.473,.692,.769,.943,1]
    for(const s of sides) {
      for(let j=0;j<7;j++) {
        const lo=levels[j],hi=levels[j+1]+(j===6?0:.004)
        const tag=j===6||j===4?'ivory':j===5?'teal':'hull'
        const over=[.019,.023,.024,.029,.051,.035,.068][j]
        sweep(tag,stations.map(t=>{
          const row=[plank(s,t,lo,-.073),plank(s,t,lo,over),plank(s,t,hi,over-.013),
            plank(s,t,hi,j===6?-.104:-.073)]
          return s>0?row:row.reverse()
        }),{side:k=>k===1?tag:k===3?(j>=5?tag:'oak'):k===(s>0?2:0)?(j===6?'teal':'trim'):'dark'})
      }
      for(const t of [-.825,-.55,-.282,.096,.423,.706]) {
        sweep('rib',levels.slice(0,7).map(f=>{
          const [x,y,z]=plank(s,t,f,-.085)
          return rect(x,-z,.097,.116).map(([X,Z])=>[X,y,-Z])
        }))
      }
    }
    for(let j=0;j<7;j++) {
      const end=(f,s)=>[s*width(-1,f),height(-1,f)]
      const a=levels[j],b=levels[j+1]
      cast(j===6?'ivory':j===5?'teal':'hull',[end(a,-1),end(a,1),end(b,1),end(b,-1)],-2.368,.129)
    }
    // Curved stem, transom, strapped rudder and tiller.
    sweep('trim',[-.065,...levels,1.21].map(f=>{
      const y=height(1,f),z=length(1,f)
      return rect(0,-z,.21+.063*f,.212+.044*f).map(([X,Z])=>[X,y,-Z])
    }))
    box('trim',0,1.401,-2.38,1.26,.11,.187)
    face(PI/2)
    cast('plank',[[2.701,1.077],[2.682,1.608],[2.484,1.61],[2.485,.214],[2.897,.25],[2.825,.904]],0,.134)
    for(const y of [.46,.963]) box('iron',2.567,y,0,.43,.079,.175)
    face(0)
    box('oak',0,1.522,-2.039,.124,.115,1.45)
    box('brass',0,1.524,-1.418,.132,.124,.073)

    for(let i=-3;i<=3;i++)
      box('plank',i*.159,.503,-.07,.151,.086,[3.82,3.63,3.19,2.52][abs(i)])
    for(const z of [-1.73,-.832,.25,1.368]) {
      const y=.851+.049*z*z
      for(const s of sides)
        box('plank',0,y,z+s*.101,2*width((z+s*.101)/2.38,.76)-.154,.102,.194)
      box('oak',0,y-.093,z,2*width(z/2.38,.614)-.14,.124,.151)
    }
    post('spar',0,.25,[[.409,.149],[1.1,.118],[5.39,.076],[5.458,.067]],12)
    for(const y of [.934,1.749,4.05,5.154]) coil(0,y,.25,y>3?.104:.144,3,.026)
    coil(0,1.004,1.432,.253,4,.043)
    coil(0,1.004,1.432,.167,3,.039)
    line([[.17,1.29,1.26],[.36,1.245,1.33],[.635,1.259,1.396],[.803,1.257,1.399],
      [.845,1.12,1.36],[.874,.844,1.298],[.898,.685,1.174],[.939,.647,.999],
      [1.01,.767,.855],[1.045,1.056,.822],[1.019,1.194,.825],[.84,1.181,.829],[.69,.73,.86]],.035)

    // The booms swing to port. The cloth bows away from the mast between its lashings.
    const boom=(u,high)=>high?[.42*u,4.112+1.074*u,.25-1.634*u]:[.57*u,1.831+.244*u,.25-2.299*u]
    for(const high of [false,true]) line([boom(-.031,high),boom(1.064,high)],.064,'spar',9)
    const sail=(jib,u,v)=>{
      const puff=sin(PI*u),bow=sin(PI*v)
      const folds=.031*sin(23*u+2*v)*bow+.029*sin(28*v+3*u)*puff
      if(jib) return [
        -.34*(1-u)*(1-v)+.37*puff*(1-v)+.09*bow+folds*(1-v),
        1.84-.168*u+.166*puff+(3.049-.041*u-.166*puff)*v,
        .489+u*(2.142-2.044*v)-.107*bow*(1-u)]
      const [x,y,z]=mix(boom(u,false),boom(u,true),v)
      return [x+.45*puff*(.48+.52*bow)+.099*bow+folds,
        y+.12-.24*v+.116*puff*(1-2.6*v),z-.143+.236*u+.17*u*bow]
    }
    function canvas(jib) {
      const rows=range(15,i=>range(15,j=>sail(jib,j/14,i/14)))
      const [front,back]=[1,-1].map(s=>rows.map(row=>row.map(([x,y,z])=>vertex([x+s*(jib?-.012:.012),y,z]))))
      grid('canvas',front)
      grid('lining',back.slice().reverse())
      grid('hem',[back[0],front[0]])
      grid('hem',[front.at(-1),back.at(-1)])
      grid('hem',front.map((row,i)=>[back[i][0],row[0]]))
      grid('hem',front.map((row,i)=>[row.at(-1),back[i].at(-1)]))
    }
    canvas(false)
    canvas(true)
    const masthead=[0,5.222,.25]
    line([masthead,[0,4.875,.589],[0,1.678,2.631],[0,1.492,2.759]],.024)
    line([sail(true,0,0),[0,1.752,.25]],.026)
    line([sail(true,0,1),masthead],.022)
    line([masthead,boom(.411,true)],.022)
    line([masthead,boom(.913,true)],.021)
    line([boom(.944,false),[.337,1.278,-1.912]],.026)
    for(const high of [false,true]) for(const u of [.046,.978]) {
      const [x,y,z]=boom(u,high)
      line([[x,y,z],sail(false,u,high?1:0)],.033)
      line(range(17,i=>{
        const a=i*PI/4
        return [x+.076*sin(a),y+.076*Math.cos(a),z+.047-.006*i]
      }),.024)
    }
    coil(0,1.473,2.779,.178,2,.034)
    for(const s of sides) {
      for(const z of [-.376,.327]) {
        const x=s*1.026
        const cleat=[x,1.047,z],block=[x*.918,1.578,z+.026]
        line([masthead,block],.024)
        line([[x,1.013,z-.058],block,[x,1.013,z+.058]],.023)
        post('trim',block[0],block[2],[[1.444,.041],[1.51,.069],[1.604,.052]],7)
        line([[x,1.082,z],[x*1.12,.997,z],[x*1.08,.883,z]],.029,'bronze')
      }
    }
    return finish(id,name,options,(m,{tag,x,y,z,a,b,w,h,A,D,n,key,wash,dab,grain,variation})=>{
      if(tag==='canvas'||tag==='lining') {
        const jib=z>.313
        const u=a/w,v=tag==='lining'?1-b/h:b/h
        const hem=min(A,D)
        const edge=clamp(1-hem*7)
        const stain=N(3*x,3*y,3*z)+.34*dab+.18*grain
        const crease=sin(26*u+4*v+wash)+.54*sin(45*v+u*3)
        m.rgb=mix([181,131,83],[242,219,177],.89+.33*stain-edge*.69)
        m.light=.91+.061*crease+.076*dab+.052*grain+.067*wash
        m.light*=.84+.16*clamp(min(v,1-v)*6)+.05*sin(PI*u)
        m.du+=.06*crease
        m.roughness=.94
        const seam=abs(u-(jib?.358:.531)+wash*.009)*w
        const joint=min(seam,abs(hem-.062))
        const stitch=seam<.052?abs(sin(31*y)):abs(sin(36*(A<D?b:a)))
        const ink=max(clamp(1-joint*79),clamp(1.8-joint*32)*clamp(1.5-3*stitch))
        m.rgb=mix(m.rgb,[113,69,47],ink*.88)
        const patches=jib?[[.106,.134,.151,.113,.043],[.743,.394,.181,.081,-.086]]:
          [[.912,.246,.153,.101,.074],[.968,.872,.124,.155,-.04],[.106,.044,.135,.066,-.041]]
        for(const [U,T,W,H,tilt] of patches) {
          const dx=(u-U)*w,dy=(v-T)*h
          const l=abs(dx-tilt*dy)-W*w,r=abs(dy+tilt*dx)-H*h
          const d=max(l,r)+.008*dab
          if(d>.064) continue
          const thread=clamp(1.4-abs(sin(32*(l>r?dy:dx)))*2.5)*clamp(1.65-abs(d)*28)
          const patch=mix([126,73,91],[206,150,151],.6+.42*stain+.098*crease)
          m.rgb=mix(m.rgb,patch,clamp(.5-d*105))
          m.rgb=mix(m.rgb,[68,39,42],max(thread,clamp(1-abs(d)*63))*.93)
          m.dv+=.35*clamp(1-abs(d)*52)
        }
      } else if(tag==='hull'||tag==='teal'||tag==='ivory') {
        const seam=clamp(1-A*43)
        const joint=abs(b-h*(.27+.49*hash(key))+.008*dab)
        const peg=clamp(1-hypot(joint-.065,A-.051)*60)
        m.light*=.89+.11*clamp(y*2.6)+.13*variation
        m.light*=1-.52*seam-.55*clamp(1-joint*61)-.54*peg
        m.light*=.79+.21*clamp((y-.1)*1.8)
        if(tag==='teal') m.light*=.72+.33*clamp(A*19)
        if(tag==='ivory') m.light+=.08*dab
      }
      if(y<1.32&&abs(x)<.915) m.light*=.6+.4*clamp((y-.47)*1.93)
      if(tag==='spar') m.light*=.84+.16*clamp(abs(y-1.83)*5)
    })
  }
  return {id,name,seed:59,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
