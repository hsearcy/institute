const {shipyard}=require('./dock-shack.js')
const {PI,sin,cos,abs,min,max,hypot}=Math

module.exports = kit => {
  const id='coastal-town-gate',name='Saltpray Post Harbor Timber Archway'
  function build(seed,options) {
    const {face,cast,sweep,post,line,finish,N,range,circle,tau,sides,hash,clamp,mix}=shipyard(kit,seed,{
      post:[154,103,69],oak:[133,77,45],trim:[182,120,71],cut:[193,137,84],
      teal:[28,139,142],sea:[14,141,151],deep:[20,67,81],foam:[133,238,216],
      bronze:[94,55,30],brass:[224,146,43],ivory:[255,233,158],rope:[201,151,87],
      stone:[121,136,143],grass:[124,160,64],lamp:[255,195,66]
    },{post:1.35,oak:1.18,stone:1.22,rope:1.8,sea:1.8,lamp:2,deep:.63,dark:.4})
    const axis=2.12, lampX=3.04, lampY=2.634, crest=4.075
    const arch=x=>4.03-.077*x*x+.0039*x**4
    const section=(w,h,c)=>[[-w+c,-h],[w-c,-h],[w,-h+c],[w,h-c],[w-c,h],[-w+c,h],[-w,h-c],[-w,-h+c]]

    // Follow the crown with a separate painted cap and a projecting lower lip.
    function rail(tag,length,offset,h,d,cut) {
      sweep(tag,range(21,i=>{
        const x=(i-10)*length/10
        return section(d,h,cut).map(([z,y])=>[x+.21*y*x/length,arch(x)+offset+y,-z])
      }),{ends:['cut','cut']})
    }
    rail('oak',3.49,0,.275,.324,.056)
    rail('teal',3.56,.313,.072,.374,.033)
    rail('trim',3.44,-.263,.052,.346,.021)

    function rock(x,z,y,Y,w,d,key) {
      const q=section(w,d,.32*min(w,d)).map(([u,v],i)=>
        [u+w*.14*(hash(key+i)-.5),v+d*.16*(hash(3*key+i)-.5)])
      const lip=min(.066,(Y-y)*.28)
      sweep('stone',[[y,.82],[y+lip,1],[Y-lip,.974],[Y,.82]].map(([h,k])=>
        q.map(([u,v],j)=>[x+k*u,h+(h===y||h===Y?0:.04*(hash(j+key)-.5)),z-k*v])))
    }

    function lantern(x) {
      const tier=(tag,levels)=>post(tag,x,0,levels.map(([y,r])=>[lampY+y,r]),6)
      post('bronze',x,0,[[arch(x)-.363,.088],[arch(x)-.341,.146],[arch(x)-.291,.149]],8)
      line([[x,arch(x)-.252,0],[x,lampY+.565,0]],.038,'iron')
      line(range(13,i=>[x+.105*cos(i*PI/6),lampY+.502+.114*sin(i*PI/6),0]),.027,'brass')
      tier('bronze',[[.214,.328],[.27,.328],[.343,.145],[.417,.083]])
      tier('brass',[[.346,.145],[.382,.127]])
      tier('brass',[[.196,.314],[.225,.346],[.257,.342]])
      tier('lamp',[[-.219,.187],[.205,.267]])
      tier('bronze',[[-.403,.036],[-.344,.091],[-.276,.111],[-.242,.24],[-.184,.235]])
      tier('brass',[[-.242,.24],[-.214,.253],[-.18,.242]])
      for(let j=0;j<6;j++) {
        const a=(j+.5)*tau/6
        line([[x+.19*sin(a),lampY-.209,.19*cos(a)],[x+.27*sin(a),lampY+.221,.27*cos(a)]],.032,'bronze',4)
      }
    }

    for(const s of sides) {
      const x=s*axis
      rock(x,0,0,.31,.588,.568,32+s)
      for(const t of sides) rock(x+.241*t,0,.301,.635,.247,.472,63+3*s+t)
      rock(x,0,.628,.874,.537,.532,86+s)
      rock(x+s*.588,.234,0,.218,.193,.241,22+s)
      rock(x-s*.358,.501,0,.149,.151,.181,13+s)
      for(const [dx,z] of [[s*.527,.397],[-s*.351,-.473]]) {
        for(let i=-3;i<=3;i++) {
          const h=.29+.29*hash(i+32*z+s), lean=.109*i, dz=.29*(hash(i+17*s)-.5)
          sweep('grass',[[0,0,.066],[.59,.36,.053],[1,1,.005]].map(([t,k,r])=>
            range(3,j=>[x+dx+lean*(.16+k)+r*sin(tau*j/3),h*t*(1-abs(lean)),z+dz*k+r*cos(tau*j/3)])))
        }
      }

      const upright=(tag,levels)=>sweep(tag,levels.map(([y,r])=>
        section(r,r,.26*r).map(([u,v])=>[x+u,y,-v])),{ends:['dark',tag==='post'?'cut':tag]})
      upright('post',[[.79,.33],[1.356,.292],[2.01,.302],[3.49,.287],[4.223,.308],[4.279,.265]])
      upright('teal',[[.848,.352],[1.151,.328]])
      for(const y of [.895,1.136,4.175]) upright('brass',[[y-.027,.356],[y+.027,.356]])
      sweep('trim',[[x,2.083],[s*.78,3.825]].map(([a,b])=>
        section(.166,.217,.033).map(([u,v])=>[a+.793*u,b+s*.61*u,-v])))
      // The post bindings follow the hewn corners. Lash both faces of the joint.
      for(const y of [1.945,3.128]) {
        const loop=section(.339,.339,.129)
        line(range(25,i=>{
          const [u,v]=loop[(i+2)%8]
          const k=i===0||i===24?.75:1
          return [x+s*k*u,y+.0118*i+.009*sin(i*.79),-k*v]
        }),.05,'rope',6)
      }
      for(const t of sides) for(const k of [-.061,.061]) {
        const l=x-t*.358+k,r=x+t*.358+k
        const low=arch(l),high=arch(r),z=t>0?.473:.371
        line([[l,low-.353,-.04],[l,low-.35,.295],[l,low-.26,.37],
          [x+k,arch(x)+.047,z],[r,high+.312,.419],[r,high+.421,.317],
          [r,high+.421,-.317],[r,high+.312,-.419],[x+k,arch(x)+.047,-z],
          [l,low-.26,-.37],[l,low-.35,-.295],[l,low-.353,.04]],.052,'rope',6)
      }
      lantern(s*lampX)
    }

    // A gilt sailing badge reads from the beach and from the town.
    sweep('deep',[[-.512,.672],[-.43,.693],[-.335,.618],[.335,.618],[.43,.693],[.512,.672]]
      .map(([z,r])=>circle(0,crest,r,32).map(([x,y])=>[x,y,z])),{round:true})
    for(const angle of [0,PI]) {
      face(angle)
      for(const s of sides) {
        cast('brass',circle(s*axis,1.012,.072,8),.349,.05)
        for(const x of [1.36,3.237]) {
          cast('bronze',circle(x*s,arch(x),.102,8),.331,.036)
          cast('brass',circle(x*s,arch(x),.064,6),.361,.056)
        }
        cast('bronze',circle(s*1.572,2.795,.068,6),.222,.054)
        for(const k of [0,1]) {
          const tip=1.23-.22*k,y=.148-.182*k
          const wing=[[.46,y-.21],[tip-.14,y-.131],[tip,y],[.48,y-.033]]
            .map(([x,h])=>[x*s,crest+h])
          cast(k?'brass':'sea',s>0?wing:wing.reverse(),.398,.139)
        }
      }
      const disk=(tag,r,z,d)=>cast(tag,circle(0,crest,r,32),z,d)
      disk('brass',.644,.514,.092)
      disk('sea',.555,.556,.051)
      const relief=(tag,q)=>cast(tag,q.map(([x,y])=>[x,crest+y]),.604,.068)
      relief('ivory',[[-.362,-.06],[-.036,-.024],[-.036,.383]])
      relief('brass',[[.018,-.022],[.343,-.061],[.018,.271]])
      relief('brass',[[-.26,-.238],[.231,-.238],[.402,-.106],[-.403,-.106]])
      relief('ivory',[[.006,.32],[.216,.401],[.006,.46]])
      for(const s of sides) cast('brass',circle(s*.457,crest+.035,.038,6),.59,.052)
      line(range(17,i=>{
        const x=(i-8)*.045
        return [x,crest-.332+.043*sin(15*x)+.45*x*x,.593]
      }),.029,'foam',5)
    }
    const mesh=finish(id,name,options,(m,{tag,x,y,z,a,b,w,h,n,wash,dab,grain,edge,variation})=>{
      const X=abs(x),r=hypot(x,y-crest)
      if(tag==='stone') {
        const stain=N(x*6,y*4,z*6)+.31*dab+.19*grain
        const moss=clamp((.3*n[1]+stain+.17*(1-y)-.176)*8)
        m.rgb=mix(mix([54,75,96],[164,155,139],.47+variation*.58+wash*.47),
          mix([30,62,41],[112,143,52],.38+.55*wash+.37*n[1]+.43*dab),moss)
        const joint=min(y,abs(y-.305),abs(y-.63),abs(y-.873))
        m.light*=.67+.22*clamp(joint*15)+.17*dab+.23*grain+.21*stain
        m.du+=.22*dab
      } else if(tag==='grass') {
        m.rgb=mix([46,82,46],[201,216,91],y*1.95+variation*.43)
      } else if(tag==='cut') {
        const radius=hypot(z+.028,y-arch(x)+.043)
        m.light=.84+.14*sin(94*radius+3*wash+1.36*dab)+.21*dab+.18*grain+.19*clamp(1-edge*33)
      } else if(tag==='post'||tag==='oak'||tag==='trim') {
        const seam=tag==='post'?min(abs(y-2.074)-.133,abs(y-3.26)-.132,y-1.17,3.376-y):
          min(abs(X-axis)-.269,r-.67)
        const streak=N(a*54,b*2.1,variation*39)
        if(tag==='oak') {
          const joint=abs(abs(X-axis)-abs(y-arch(x)-.04))
          m.light*=1-.29*clamp(1-joint*6)
        }
        m.light*=(.87+.23*streak)*(1-.44*clamp(1-seam*5))
        m.rgb=mix(m.rgb,[199,176,143],.16+.36*wash+.25*dab)
      } else if(tag==='deep') {
        const rim=abs(z)
        m.rgb=mix(m.rgb,[217,151,55],clamp(1.8-abs(rim-.302)*48))
        m.light*=.86+.25*clamp((rim-.3)*10)+.19*wash
      } else if(tag==='teal'&&y<1.2) {
        const stripe=abs(y-1.017-.035*cos((X+z)*24))
        m.rgb=mix(m.rgb,[152,229,201],clamp(1.9-stripe*84))
        m.light*=.82
      } else if(tag==='sea') {
        m.rgb=mix([9,49,80],[18,154,150],.62+.75*(y-crest)+.38*wash)
        m.light*=X>.56?1.18:.61+.39*clamp((.554-r)*14)
        m.roughness=.39
      } else if(tag==='foam'||tag==='ivory') {
        m.light+=.11*dab+.13*clamp(1-edge*47)
      } else if(tag==='rope') {
        m.light*=.94+.19*n[1]+.2*grain
      } else if(tag==='brass'||tag==='bronze') {
        m.light*=.86+.13*dab+.13*clamp(edge*36)
      } else if(tag==='lamp') {
        const hot=clamp(1.32-1.93*hypot(a/w*6%1-.5,b/h-.51))
        m.rgb=mix([255,111,12],[255,248,155],hot)
        m.emission=[2.1,.78,.158].map(c=>c*(.18+1.06*hot))
        m.roughness=.24
      }
      if(!m.emission) {
        const glow=clamp(1-hypot(X-lampX,y-lampY,z)*1.22)**2
        if(glow) m.emission=[1.2,.33,.02].map(c=>c*glow*(tag==='bronze'?.13:1))
      }
      m.light*=.58+.42*clamp(y*4.8)
    })
    // Keep the entire width clear even where a brace crosses head height.
    if(options) for(const tri of mesh.faces) {
      const xs=[]
      tri.forEach((id,i)=>{
        const [x,y]=mesh.points[id],[X,Y]=mesh.points[tri[(i+1)%3]]
        if(y<=2.4) xs.push(x)
        if((y-2.4)*(Y-2.4)<0) xs.push(x+(X-x)*(2.4-y)/(Y-y))
      })
      if(min(...xs)<1.35&&max(...xs)>-1.35) throw new Error('Blocked harbor gate passage')
    }
    return mesh
  }
  return {id,name,seed:73,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
