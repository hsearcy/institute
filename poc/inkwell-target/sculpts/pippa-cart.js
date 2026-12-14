const {workshop}=require('./town-cottage.js')
const {PI,sin,cos,abs,max,hypot}=Math

module.exports = kit => {
  const id='pippa-cart', name="Merchant Pippa's Supply Cart"
  function build(seed,options) {
    const {face,box,cast,sweep,beam,hoop,N,finish,range,rect,circle,sides,clamp,mix}=workshop(kit,seed,{
      red:[202,83,47],cream:[255,223,163],roll:[185,136,79],strap:[83,43,28],
      lamp:[255,208,85],elixir:[201,22,43],honey:[245,125,24],orb:[19,133,198],cork:[170,104,55]
    },{red:1.18,cream:1.18,dark:.44,orb:2.45,elixir:2,honey:2,lamp:1.72,brass:1.2,iron:.82})
    function lathe(tag,x,y,z,profile,count=10,side) {
      sweep(tag,profile.map(([h,r])=>range(count,i=>{
        const a=(2*i+1)*PI/count
        return [x+r*sin(a),y+h,z+r*cos(a)]
      })),side)
    }
    const stud=(x,y,z,r=.032)=>cast('brass',circle(x,y,r,6),z,.026)

    // The front and rear wheels share an axle. Flat feet under the handles keep the bed level.
    const hub=.493
    cast('dark',circle(hub,.55,.092,10),0,1.58)
    box('dark',0,.772,0,2.332,.381,1.061)
    box('plank',0,1.222,0,2.457,.102,1.185)
    for(const s of sides) {
      face(s===1?0:PI)
      const x=s*hub
      for(let i=0;i<3;i++)
        box(['trim','plank','trim'][i],0,.737+i*.17,.554,2.35,.163,.072)
      for(const X of [-1.118,-.322,1.118]) box('oak',s*X,.919,.6,.127,.594,.086)
      box('trim',0,1.219,.597,2.544,.142,.166)
      for(const X of [-1.16,1.16]) stud(X,1.22,.686,.041)
      sweep('trim',[[-2.187,.683,.094],[-2.118,.701,.142],[-1.902,.729,.147],
        [-1.671,.706,.134],[-1.449,.611,.146],[-1.21,.557,.15],[1.227,.557,.152]]
        .map(([X,y,h])=>rect(y,.551,h,.165).map(([Y,z])=>[s*X,Y,s>0?z:1.102-z])))
      cast('oak',rect(-1.091*s,.28,.138,.56).map(([X,Y])=>[X+s*Y*.196,Y]),.476,.145)
      beam('trim',-1.029*s,.178,-.731*s,.534,.47,.089,.115)
      box('iron',-.99*s,.563,.633,.439,.133,.047)
      for(const dx of [-.132,.132]) stud((-.99+dx)*s,.563,.661)
      hoop('iron',x,.55,.765,.542,.016,.172,28)
      hoop('trim',x,.55,.765,.478,.087,.188,28)
      hoop('iron',x,.55,.765,.526,.041,.196,28)
      for(let j=0;j<10;j++) {
        const a=j*PI/5
        stud(x+.478*cos(a),.55+.478*sin(a),.86,.019)
        beam('plank',x+.119*cos(a),.55+.119*sin(a),x+.454*cos(a),.55+.454*sin(a),.765,.068,.087)
      }
      cast('oak',circle(x,.55,.15,12),.785,.233)
      cast('iron',circle(x,.55,.116,12),.903,.059)
      cast('bronze',circle(x,.55,.079,10),.941,.04)
      stud(x,.55,.971,.048)
      face(s*PI/2)
      for(let i=0;i<3;i++) box('trim',0,.737+i*.17,1.172,1.133,.162,.072)
      box('oak',0,.571,1.177,1.129,.145,.12)
      box('trim',0,1.213,1.195,1.239,.153,.124)
    }

    // Bent end bows support seven stitched panels. Match the hem to the sag of the canvas.
    const roof=(x,z)=>3.216+.109*(x/1.2)**2-.593*(z/.825)**2
    for(const s of sides) {
      face(0)
      for(const t of sides) {
        const z=.51*t
        sweep('oak',[[1.237,1.134],[2.202,1.099],[2.847,1.183]].map(([y,x])=>
          rect(x*s,-z,.132,.131).map(([X,Z])=>[X,y,-Z])))
        box('bronze',s*1.126,1.337,z,.154,.086,.156)
        box('trim',s*1.18,2.767,z,.179,.178,.174)
        stud(s*1.18,2.767,z+.09)
      }
      face(s*PI/2)
      box('oak',0,2.755,1.19,1.932,.135,.137)
      for(const t of sides) stud(.511*t,2.756,1.27,.039)
      face(0)
      sweep('trim',range(13,i=>{
        const z=.141*(i-6)
        return rect(s*1.184,roof(1.2,z)-.044,.142,.155).map(([x,y])=>[x,y,z])
      }))
      sweep('oak',range(8,i=>{
        const x=2.35*(i/7-.5)
        return rect(roof(x,.825)-.073,s*.75,.108,.074).map(([y,z])=>[x,y,z])
      }))
    }
    const width=2.269/7
    for(let j=0;j<7;j++) {
      const tag=j%2?'cream':'red', x=(j-3)*width
      sweep(tag,range(13,i=>{
        const z=.1375*(i-6)
        return rect(x,-.025,width,.05).map(([X,h])=>[X,roof(X,z)+h,z])
      }))
      for(const s of sides) {
        face(s>0?0:PI)
        const top=X=>roof(X,.825)-.008
        const hem=range(9,i=>{
          const a=i*PI/8, X=x-width/2*cos(a)
          return [X,roof(X,.825)-.128-.152*sin(a)]
        })
        const q=[...hem,...[1,-1].map(t=>[x+t*width/2,top(x+t*width/2)])]
        sweep(tag,[.772,.825].map(z=>q.map(([X,y])=>[x+(X-x)*.987,y,z+.028*clamp((top(X)-y)*3)])))
      }
    }
    face(0)

    // Brass oil lamp on a projecting arm and two interlinked loops.
    const lx=-1.636, lz=.508
    box('oak',-1.412,2.772,lz,.662,.096,.107)
    stud(-1.397,2.772,lz+.058)
    stud(-1.712,2.772,lz+.058,.021)
    box('bronze',lx,2.772,lz,.094,.126,.137)
    hoop('iron',lx,2.663,lz,.074,.027,.032,10)
    face(PI/2)
    hoop('bronze',-lz,2.562,lx,.064,.028,.029,9)
    face(0)
    lathe('bronze',lx,2.36,lz,[[0,.211],[.047,.203],[.133,.071],[.178,.044]],6)
    lathe('brass',lx,2.346,lz,[[0,.208],[.028,.217]],6)
    lathe('lamp',lx,2.072,lz,[[0,.117],[.287,.164]],6)
    lathe('bronze',lx,1.947,lz,[[0,.034],[.044,.063],[.074,.159],[.141,.158]],6)
    lathe('brass',lx,2.04,lz,[[0,.164],[.027,.168]],6)
    for(let i=0;i<6;i++) {
      const a=(2*i+1)*PI/6
      sweep('bronze',[[2.066,.117],[2.358,.166]].map(([y,r])=>
        rect(lx+r*sin(a),-lz-r*cos(a),.024,.024).map(([x,z])=>[x,y,-z])))
    }

    // Braced freight crate, rolled bedroll and twin leather buckles.
    const crate=-.681
    box('oak',crate,1.508,-.187,.731,.496,.628)
    for(const s of sides) {
      face(s>0?0:PI)
      const x=crate*s,z=.316-.187*s
      for(const t of sides) {
        box('trim',x,1.519+t*.202,z,.775,.085,.074)
        box('trim',x+t*.339,1.519,z,.08,.385,.069)
        stud(x+t*.336,1.703,z+.04)
      }
      beam('plank',x-.319,1.331,x+.319,1.703,z,.077,.058)
      face(s*PI/2)
      box('trim',s*.187,1.507,crate*s+.365,.637,.092,.058)
    }
    face(PI/2)
    const roll=(x,r)=>circle(.187,1.897,r,12).map(([u,v])=>[u,v,x])
    sweep('roll',[[-1.069,.137],[-1.011,.176],[-.676,.157],[-.346,.172],[-.292,.13]].map(([x,r])=>roll(x,r)))
    for(const x of [-.856,-.503]) sweep('strap',[roll(x-.038,.174),roll(x+.038,.174)])
    face(0)
    for(const x of [-.856,-.503]) box('brass',x,1.897,-.014,.088,.068,.035)

    // Raked side cheeks and a raised shelf keep both rows visible from the front.
    box('oak',.475,1.473,-.264,1.146,.412,.537)
    box('plank',.475,1.703,-.238,1.189,.091,.558)
    box('trim',.475,1.755,.041,1.174,.111,.064)
    box('trim',.475,1.318,.553,1.186,.116,.074)
    box('trim',.475,1.839,-.494,1.208,.222,.07)
    for(const x of [-.129,1.077]) {
      face(PI/2)
      cast('trim',[[-.584,1.252],[.549,1.252],[.549,1.962],[.328,1.962],[-.584,1.412]],x,.094)
      face(0)
      stud(x,1.335,.595)
    }
    function potion(x,y,z,tag) {
      lathe(tag,x,y,z,[[0,.095],[.041,.138],[.107,.157],[.167,.15],[.222,.126],[.258,.066],[.307,.062]],14)
      lathe('brass',x,y,z,[[.287,.082],[.322,.084]],9)
      lathe('cork',x,y,z,[[.317,.056],[.389,.067],[.403,.054]],8)
    }
    function orb(x,y,z) {
      lathe('orb',x,y,z,range(8,i=>{
        const a=(i-3.5)*PI/8
        return [.172+.177*sin(a),.177*cos(a)]
      }),12)
      lathe('brass',x,y,z,[[.132,.176],[.15,.184],[.194,.184],[.212,.176]],12,(_,i)=>i===2?'strap':'brass')
      cast('bronze',circle(x,y+.172,.066,9),z+.173,.044)
      cast('brass',circle(x,y+.172,.051,9),z+.199,.023)
      cast('orb',circle(x,y+.172,.032,8),z+.218,.018)
    }
    potion(-.858,1.264,.355,'elixir')
    potion(-.462,1.264,.355,'honey')
    potion(.103,1.75,-.185,'honey')
    potion(.474,1.75,-.185,'elixir')
    orb(.852,1.75,-.185)
    for(const x of [.101,.476,.851]) orb(x,1.272,.311)

    return finish(id,name,options,(m,{tag,x,y,z,n,a,b,w,h,edge,wash,dab,grain,stroke})=>{
      const halo=clamp(1-hypot(x-lx,y-2.222,z-lz)*1.48)
      if(tag==='red'||tag==='cream') {
        const u=x/width, fold=cos(2*PI*u)
        const seam=clamp(1-(1+fold)*11)
        const weave=N(x*89,y*18,z*25)
        const drop=roof(x,.825)-y
        const scallop=.128+.152*max(0,cos(PI*(u-Math.round(u))))
        const hem=drop>0?clamp(1-abs(scallop-drop-.029)*72):0
        const stitch=hem*clamp(.7+sin(161*x))
        const foldShadow=clamp(1-abs(abs(x)-1.1)*5)
        m.rgb=mix(m.rgb,tag==='red'?[134,43,31]:[205,145,82],.32*foldShadow+.14*seam+.1*wash)
        m.rgb=mix(m.rgb,tag==='red'?[255,193,110]:[143,72,40],.59*stitch)
        m.light=(.964+.11*wash+.081*grain+.08*stroke+.124*weave+.052*fold-.205*seam)
        m.light*=.7+.3*clamp((y-2.35)*3.8)
        m.dv+=.12*weave
        m.du+=.21*sin(2*PI*u)
        m.roughness=.98
      } else if(tag==='lamp') {
        const hot=clamp(1-abs(y-2.224)*4)
        m.emission=[2.1,.923,.153].map(c=>c*(.245+.755*hot))
        m.roughness=.205
      } else if(['orb','elixir','honey'].includes(tag)) {
        const orb=tag==='orb', back=z<.076, Y=y-(back?1.75:orb?1.272:1.264)
        const center=back?-.185:orb?.311:.355
        const X=x-(orb?(.476+.375*Math.round((x-.476)/.375)):
          x<0?(x<-.66?-.858:-.462):(x<.29?.103:.474))
        const Z=z-center, jewel=orb&&Z>.201
        const bright=clamp(.56+.39*n[1]+.23*dab+.18*stroke)
        const sparkle=clamp(1-hypot(X+.059,Y-(orb?.246:.191),Z-(orb?.135:.122))*29)
        const rim=clamp(1-abs(Y-.183)*78)
        const flare=clamp(1-abs(X+.064)*80)*clamp(1-abs(Y-.156)*13)*clamp(Z*10)
        const caustic=clamp(1-abs(Y-.061)*18)
        if(!orb) {
          m.rgb=mix(m.rgb,[77,22,23],.46*clamp((Y-.118)*23))
          m.rgb=mix(m.rgb,[255,218,164],rim*.36+.61*flare+.28*caustic)
        } else if(!jewel) {
          m.rgb=mix([9,45,113],[49,178,213],.3+.42*bright+.18*dab)
        }
        const glow=jewel?1.23:orb?.094+.28*bright+.25*caustic:.048+.385*caustic+.124*rim
        const light=orb?[.027,.676,1.54]:tag==='elixir'?[1.26,.024,.038]:[1.4,.427,.02]
        m.emission=light.map(c=>glow*c+sparkle**2*2.15+flare*.42)
        m.rgb=mix(m.rgb,[245,255,244],sparkle)
        m.light=.81+.33*bright+.21*wash
        m.roughness=.195
        m.du*=.23
        m.dv*=.23
      } else if(tag==='roll') {
        const angle=Math.atan2(y-1.897,z+.187)
        const ring=sin(hypot(y-1.897,z+.187)*97+angle)
        const pleat=sin(9*angle+.36*sin(x*23))
        m.light*=.99+.15*grain+.19*wash+.085*pleat
        if(abs(n[0])>.96) m.light*=.86+.21*ring
      } else if(tag==='strap'||tag==='cork') {
        m.light*=.937+.29*dab+.26*grain+.13*clamp(1-edge*86)
      }
      if(y<2.48) m.ao=.81+.19*clamp(abs(z)*1.5+.42*n[1])
      if(y<1.1&&abs(z)<.662) m.ao*=.99-.48*clamp((.69-hypot(x-hub,y-.55))*6)
      if(y<1.28&&y>.63&&abs(z)<.6) m.ao*=1-.28*clamp(1-abs(y-1.15)*6)
      if(!m.emission&&halo>0) m.emission=[.44,.146,.018].map(c=>c*halo**2)
    })
  }
  return {id,name,seed:51,build:seed=>build(seed),model:(seed,opts={})=>build(seed,opts)}
}
