// The Leaning Lighthouse, Driftglass Coast. Local +Z runs out through the door.
module.exports = ({makeBuilder,makeSculpt,KIT:K}) => {
  const {PI,sin,cos,abs,min,max,floor,hypot,atan2}=Math, tau=2*PI, V=K.V
  const clamp=t=>max(0,min(1,t))
  const mix=(a,b,t)=>a.map((v,i)=>v+clamp(t)*(b[i]-v))
  const hash=i=>{const x=sin(127.1*i+71)*43758.5453; return x-floor(x)}
  const range=(n,f)=>Array.from({length:n},(_,i)=>f(i))
  const turn=([x,y,z],a)=>[x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a)]
  const colors={
    plaster:[248,225,184], brick:[180,67,53], chalk:[205,180,145], stone:[152,144,123],
    arch:[171,158,132], mortar:[62,55,49], shell:[244,219,174], grass:[157,181,55],
    oak:[133,70,37], trim:[151,91,53], staves:[137,76,43], blue:[47,116,147],
    rope:[165,123,74], iron:[69,64,68], bronze:[140,78,34], brass:[212,151,70],
    pane:[40,65,81], copper:[51,156,148], crystal:[255,179,38], glass:[157,191,185]
  }

  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B))
    S.box([0,8,0],[2,8,2],{r:[1,2,3]})
    const points=[],faces=[],regions=[],charts=[],shadows=[]
    const tilt=PI/30, c=cos(tilt), s=sin(tilt)
    let serial=seed, angle=0, origin=[0,0,0], upright=false
    // The plinth absorbs the tilt across its courses. Its entire bottom stays level.
    function vertex(p) {
      const [x,y,z]=V.add(origin,turn(p,angle))
      const t=upright?0:clamp(y/2.14)
      return points.push([x+t*((c-1)*x-s*(y-1.4)),y+t*(s*x+(c-1)*(y-1.4)),z])-1
    }
    function panel(tag,ids) {
      const o=points[ids[0]], delta=ids.map(i=>V.sub(points[i],o))
      const u=V.norm(delta[1]), v=V.norm(V.cross(V.cross(u,delta.at(-1)),u))
      const xy=delta.map(p=>[V.dot(p,u),V.dot(p,v)])
      const bounds=[0,1].map(i=>xy.map(p=>p[i]))
      const lo=bounds.map(b=>min(...b)), [w,h]=bounds.map((b,i)=>max(...b)-lo[i])
      const scale=({plaster:1.68,stone:1.32,blue:1.7,crystal:1.7,copper:1.42,staves:1.42,
        mortar:.26,iron:.72,glass:.65}[tag]||1)
      const chart={start:faces.length,w:w*scale,h:h*scale,uv:[]}
      const region={tag,o,u,v,lo,w,h,key:serial}
      for(let j=1;j<ids.length-1;j++){
        const tri=[0,j,j+1]
        faces.push(tri.map(i=>ids[i]))
        regions.push(region)
        chart.uv.push(tri.map(i=>[(xy[i][0]-lo[0])/w,(xy[i][1]-lo[1])/h]))
      }
      charts.push(chart)
    }
    // Rings are counterclockwise as seen from the far end of the sweep.
    function sweep(tag,rows,side=()=>tag,ends=[tag,tag]) {
      serial++
      let prev
      rows.forEach((row,i)=>{
        const ring=row.map(vertex)
        if(!i) panel(ends[0],ring.slice().reverse())
        else ring.forEach((p,j)=>{
          const k=(j+1)%ring.length
          panel(side(j,i),[prev[j],prev[k],ring[k],p])
        })
        if(i===rows.length-1) panel(ends[1],ring)
        prev=ring
      })
    }
    const rect=(x,y,w,h)=>[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]]
    const cast=(tag,q,z,d)=>sweep(tag,[z-d/2,z+d/2].map(Z=>q.map(([x,y])=>[x,y,Z])))
    const box=(tag,x,y,z,w,h,d)=>cast(tag,rect(x,y,w,h),z,d)
    const circle=(n,r,y,x=0,z=0,offset=0)=>range(n,i=>[x+r*sin(tau*i/n+offset),y,z+r*cos(tau*i/n+offset)])
    const lathe=(tag,n,rows,x=0,z=0,side)=>sweep(tag,rows.map(([y,r])=>circle(n,r,y,x,z)),side)
    const stud=(tag,x,y,z,r,d)=>cast(tag,range(6,i=>[x+r*cos(i*PI/3),y+r*sin(i*PI/3)]),z,d)
    function tube(tag,path,r,n) {
      let u
      sweep(tag,path.map((p,i)=>{
        const axis=V.norm(V.sub(path[i+1]||p,path[i-1]||p))
        const v=V.norm(V.cross(axis,u||[0,1,0]))
        u=V.cross(v,axis)
        return range(n,j=>V.mad(V.mad(p,u,r*cos(tau*j/n)),v,r*sin(tau*j/n)))
      }))
    }
    function block(tag,q,back,front,bevel) {
      const mid=q.reduce(([x,y],[a,b])=>[x+a/4,y+b/4],[0,0])
      sweep(tag,[[back,0],[front-bevel,0],[front,bevel]].map(([z,b])=>
        q.map(([x,y])=>[x+Math.sign(mid[0]-x)*b,y+Math.sign(mid[1]-y)*b,z])),
        (_,i)=>i===1&&tag!=='arch'&&tag!=='stone'&&tag!=='chalk'&&tag!=='brick'? 'mortar':tag,['mortar',tag])
    }
    const radius=y=>2.41-.063*y
    sweep('mortar',[[0,2.52],[2.15,2.32]].map(([y,r])=>circle(24,r,y).map(([x,Y,z])=>[x,Y,min(2.275-.065*x*x,z)])))
    lathe('plaster',32,[[1.96,radius(1.96)],[11.69,radius(11.69)]])
    for(let row=0;row<4;row++){
      const count=16, step=tau/count, r=[2.69,2.57,2.52,2.61][row]
      for(let i=0;i<count;i++){
        angle=(i+.5*(row%2))*step
        if(abs(sin(angle))*r<.75 && cos(angle)>0) continue
        const y=[0,.61,1.13,1.66,2.17], front=r*cos(step/2)+.077*(hash(serial)-.5)
        const cut=cos(angle)>.91?.506:0
        const q=rect(Math.sign(sin(angle))*cut/2,(y[row]+y[row+1])/2,2*r*sin(step/2)-cut,y[row+1]-y[row])
        block('stone',q.map(([x,Y],j)=>[x+.054*(hash(serial+j)-.5),Y?Y+.063*(hash(serial+j+9)-.5):0]),
          2.148,front,.093)
      }
    }
    // Keep the jambs deep enough to bridge the step from stone to plaster.
    function opening(a,y,r,h,b,depth,door=false) {
      angle=a
      const top=y+h, z=depth
      const arch=R=>[[-R,y],[R,y],...range(11,i=>[R*cos(i*PI/10),top+R*sin(i*PI/10)])]
      cast('mortar',arch(r+.04),z-.067,.16)
      cast(door?(y<1?'blue':'trim'):'pane',arch(r-.045),z+.018,.038)
      const count=y<1?5:1
      for(const sign of [-1,1]) for(let j=0;j<count;j++){
        block('arch',rect(sign*(r+b/2),y+h*(j+.5)/count,b,h/count-.009),
          z-(y<1?.62:.31),z+.147+.035*hash(serial),b*.11)
      }
      const n=y<1?9:5
      for(let i=0;i<n;i++){
        const key=i===(n-1)/2
        const p=(j,R)=>[R*cos(j*PI/n),top+R*sin(j*PI/n)]
        const R=r+b*(key?1.17:1)
        block('arch',[p(i+.012,r),p(i+.012,R),p(i+.988,R),p(i+.988,r)],
          z-(y<1?.62:.33),z+(key?.193:.155),b*.072)
      }
      if(!door) {
        box('bronze',0,y+h*.7,z+.058,r*2,.072,.073)
        block('arch',rect(0,y-.053,2*(r+b)+.096,.19),z-.26,z+.269,.032)
      }
      shadows.push({a,y,w:r+b,top,r:r+b})
    }
    opening(0,.36,.79,1.93,.425,2.322,true)
    for(const y of [1.01,2.12]){
      box('bronze',.65,y,2.417,.12,.28,.11)
      box('brass',.218,y,2.39,.924,.172,.073)
      cast('brass',[[-.47,y],[-.24,y-.15],[-.24,y+.15]],2.39,.076)
      for(const x of [-.2,.49]) stud('bronze',x,y,2.44,.042,.04)
    }
    stud('bronze',-.52,1.53,2.425,.126,.14)
    tube('brass',range(12,i=>[-.52+.145*cos(i*.545+1.72),1.41+.145*sin(i*.545+1.72),2.52]),.038,5)
    upright=true
    for(let j=0;j<2;j++) for(let i=-1;i<=1;i++)
      block('stone',rect(i*.793,.095+j*.18,.788,.19),2.188,3.164-j*.34,.042)
    upright=false
    for(const [a,y] of [[-1.19,4.45],[2.74,4.38],[.12,6.37],[-2.36,6.35],[1.62,6.32]])
      opening(a,y,.293,.76,.159,radius(y)+.045)
    opening(0,10.04,.376,.77,.133,1.794,true)

    for(const [a,y,sign] of [[-.87,2.53,1],[.83,2.86,-1],[1.91,2.42,1],[-2.66,3.46,-1],
      [-.46,5.64,1],[.93,4.44,-1],[1.98,5.68,-1],[-2.09,4.59,1],[-.76,7.46,1],
      [2.69,7.42,1],[.8,8.21,1],[-1.94,9.14,-1],[1.9,10.53,1],[-.9,10.91,-1],[-2.9,11.27,-1]]){
      const stones=hash(serial+2)>.5?3:2
      for(let j=0;j<stones;j++){
        angle=a+(j===2?.296:j*.142)*sign
        const Y=y-(j%2)*.367, w=.41+.267*hash(serial), z=radius(Y)
        const tag=Y<4.04||Y>5.94&&Y<7.83?'chalk':'brick'
        block(tag,rect(0,Y,w,.318+.047*hash(serial+5)),z-.094,z+.072,.033)
        shadows.push({a:angle,y:Y-.16,w:w/2,top:Y+.16,r:0})
      }
    }
    // Lookout deck, diagonal knees, iron straps and continuous handrail.
    angle=0
    lathe('oak',24,[[9.56,2.54],[9.68,2.764],[10.01,2.764],[10.065,2.71]],0,0,(_,i)=>i===2?'trim':'oak')
    for(let i=0;i<12;i++){
      angle=(i+.5)*tau/12
      box('oak',0,9.51,2.22,.302,.235,1.05)
      box('oak',0,9.015,1.903,.29,1.065,.215)
      sweep('trim',[[8.66,1.966],[9.48,2.592]].map(([y,z])=>
        rect(0,0,.212,.23).map(([x,t])=>[x,y+t*.58,z-t*.815])))
      stud('iron',0,8.612,2.025,.085,.098)
      lathe('iron',6,[[10.03,.106],[10.15,.106],[10.17,.067],[11.02,.067],[11.071,.101],[11.15,.059]],0,2.576)
      box('iron',0,10.906,2.576,.183,.139,.184)
      angle+=PI/12
      box('iron',0,10.915,2.488,1.349,.108,.109)
    }
    angle=0
    // Lantern, brass sill and suspended double-terminated crystal.
    lathe('bronze',24,[[11.45,1.67],[11.535,1.795],[11.79,1.795],[11.845,1.706]],0,0,(_,i)=>i===2?'brass':'bronze')
    lathe('brass',16,[[11.825,.693],[11.936,.613],[11.98,.392]])
    lathe('crystal',6,[[12.008,.046],[12.397,.493],[12.92,.473],[13.308,.035]])
    const mullions=[.64,1.442,PI-1.442,PI-.64,PI+.64,PI+1.442,tau-1.442,tau-.64]
    for(const a of mullions){
      angle=a
      box('bronze',0,12.649,1.564,.119,1.736,.164)
      box('brass',-.025,12.649,1.649,.053,1.706,.03)
      stud('brass',0,11.646,1.805,.079,.116)
    }
    angle=0
    lathe('bronze',24,[[13.411,1.635],[13.491,1.76],[13.593,1.76],[13.633,1.853]])
    lathe('copper',24,[[13.599,1.838],[13.659,1.89],[13.79,1.89],[13.836,1.777]])
    const dome=[[13.797,1.69],[14.169,1.531],[14.542,1.216],[14.84,.724],[14.969,.278]]
    lathe('copper',24,dome)
    for(let i=0;i<8;i++){
      angle=(i+.5)*tau/8
      sweep('bronze',dome.map(([y,r],j)=>rect(0,0,.065,.104).map(([x,t])=>
        [x,y-t*sin(.36*j),r-t*cos(.36*j)])))
    }
    angle=0
    lathe('bronze',10,[[14.934,.449],[15.031,.379],[15.111,.139],[15.247,.211],[15.331,.195],[15.406,.084]])
    cast('brass',[[-.065,15.367],[.069,15.367],[-.032,15.832],[-.268,15.992]],0,.125)
    cast('brass',[[-.268,15.992],[-.032,15.832],[.255,15.771],[.027,15.946]],0,.125)
    cast('brass',[[.027,15.946],[.255,15.771],[-.098,16.585]],0,.125)

    upright=true
    function crate(x,y,z,w,a){
      origin=[x,y+w/2,z]
      angle=a
      box('staves',0,0,0,w,w,w)
      for(const sign of [-1,1])
        box('trim',0,sign*(w-.116)/2,0,w+.086,.116,w+.085)
      for(let i=0;i<4;i++){
        angle=a+i*PI/2
        box('trim',w/2-.046,0,w/2-.046,.162,w-.206,.162)
        cast('trim',rect(0,0,1.06*w,.121).map(([u,v])=>[.707*(u-v),.707*(v+u)]),w*.5,.082)
      }
    }
    crate(-3.45,0,1.25,1.075,.21)
    crate(-3.07,0,2.49,1.06,-.23)
    crate(-3.27,1.075,1.89,.977,.36)
    origin=[0,0,0]
    angle=0
    const barrel=[[0,.54],[.37,.623],[.91,.668],[1.44,.622],[1.84,.53]]
    lathe('staves',14,barrel,3.068,1.09)
    lathe('oak',14,[[1.79,.564],[1.868,.558],[1.868,.48],[1.82,.471]],3.068,1.09)
    for(const y of [.287,1.551]) lathe('iron',14,[[y-.094,.65],[y+.094,.65]],3.068,1.09)
    function coil(x,z,r,n){
      const path=range(n*16+1,i=>{
        const a=i*PI/8, radius=r+.017*sin(a*3)+.015*cos(a*1.82)
        return [x+radius*cos(a),.089+.157*(n-i/16),z+radius*sin(a)]
      })
      path.push([x+r+.22,.093,z+.33],[x+r+.5,.089,z+.383])
      tube('rope',path,.088,5)
    }
    coil(2.647,2.497,.49,5)
    coil(-2.13,3.015,.379,2)
    upright=false
    for(const a of [-.675,.808,-1.74,2.66,-2.97]){
      for(let j=0;j<6;j++){
        angle=a+.276*(hash(serial+1)-.5)
        const y=.695+.823*hash(serial), r=.079+.081*hash(serial+8), z=y>1.13?2.492:2.536
        sweep('shell',[[z-.122,r],[z+.104,r*.82],[z+.158,r*.523]].map(([Z,R])=>
          range(5,i=>[R*cos(i*tau/5),y+R*sin(i*tau/5),Z])),()=> 'shell',['mortar','mortar'])
      }
    }
    upright=true
    for(const a of [-.629,.663,1.76,-2.032,2.9]){
      angle=a
      for(let j=-3;j<=3;j++){
        const h=.57+.194*hash(serial)-.081*abs(j), z=2.722+.098*hash(serial+6)
        sweep('grass',[[.007,.099],[h*.53,.084],[h,.004]].map(([y,w])=>
          [[-w,.023],[w,.023],[0,-w]].map(([x,d])=>[x+j*(.046+.144*y),y,z+d+y*y*.457])))
      }
    }
    angle=0
    upright=false
    // The clear center stays open. Catch the sky along the cut edges of each pane.
    mullions.forEach((a,i)=>{
      const half=((mullions[i+1]??mullions[0]+tau)-a)/2
      angle=a+half
      const x=1.565*sin(half)-.068,z=1.565*cos(half)
      cast('glass',[[-x,11.84],[-x+.039,11.84],[-x+.019,13.44],[-x,13.44]],z,.024)
      cast('glass',[[x-.225,13.115],[x-.206,13.115],[x-.042,13.382],[x-.109,13.382]],z,.014)
      cast('glass',[[x-.199,12.975],[x-.177,12.975],[x-.088,13.121],[x-.139,13.121]],z,.012)
    })
    if(!options){
      const mesh=K.sceneMeshes.create({id:'leaning-lighthouse',positions:points.flat(),indices:faces.flat(),
        uvs:points.flatMap(()=>[0,0]),materials:Object.entries(colors).map(([id,[r,g,b]])=>({id,color:r*65536+g*256+b})),
        faceMaterials:regions.map(p=>Object.keys(colors).indexOf(p.tag))})
      return B.finish({meshes:[mesh],cam:{target:[0,8.3,0],dist:36,pitch:.12,yaw:.31}})
    }
    if(faces.length>(options.targetTriangles||12000)||points.some(p=>p[1]<0))
      throw Error(`Check lighthouse budget (${faces.length}) and ground plane (${min(...points.map(p=>p[1]))})`)

    // Pack the projected panels into the same 1024 px atlas as Survey Hall.
    const uvs=[]
    charts.sort((a,b)=>min(b.w,b.h)-min(a.w,a.h))
    function pack(density){
      let x=5,y=5,row=0
      for(const chart of charts){
        const flip=chart.h>chart.w
        const w=max(3,Math.ceil(density*max(chart.w,chart.h))),h=max(3,Math.ceil(density*min(chart.w,chart.h)))
        if(x+w>1019){x=5;y+=row+4;row=0}
        if(y+h>1019) return false
        chart.uv.forEach((tri,i)=>uvs[chart.start+i]=tri.map(([u,v])=>
          [(x+w*(flip?1-v:u))/1024,(y+h*(flip?u:v))/1024]))
        row=max(row,h)
        x+=w+4
      }
      return true
    }
    let density=40
    while(density>0&&!pack(density)) density--
    if(!density) throw Error('Lighthouse atlas overflow')
    const mesh=K.model.fromSculpt(S,{name:'The Leaning Lighthouse',topology:{points,faces},fur:false,targetTriangles:options.targetTriangles})
    // Blend adjacent facets on the plaster, dome and rounded fittings only.
    const around=points.map(()=>[])
    const normals=faces.map(([i,j,k])=>{
      const a=points[i], n=V.norm(V.cross(V.sub(points[j],a),V.sub(points[k],a)))
      for(const id of [i,j,k]) around[id].push(n)
      return n
    })
    const cornerNormals=faces.map((face,f)=>face.map(i=>{
      const n=normals[f]
      if(regions[f].tag==='crystal') return n
      return V.norm(around[i].filter(m=>V.dot(m,n)>.831).reduce(V.add,[0,0,0]))
    }))
    Object.assign(mesh,{uvs,bakeUVs:true,cornerNormals,closed:true})

    const N=(x,y,z)=>B.n3(x,y,z)-.5
    mesh.sampleSurface=(p,n,f)=>{
      const {tag,o,u,v,lo,w,h,key}=regions[f], q=V.sub(p,o)
      const a=V.dot(q,u)-lo[0], b=V.dot(q,v)-lo[1]
      const edge=min(a,w-a,b,h-b)
      const x=p[0]*c+(p[1]-1.4)*s,y=1.4+(p[1]-1.4)*c-p[0]*s,z=p[2]
      const phi=atan2(x,z), variation=hash(key)-.5
      const wash=N(2.21*x,2.4*y,2.21*z), dab=N(6*x,7*y,6*z), grain=N(23*x,27*y,23*z)
      const stroke=N(11*x,36*y+7*x-5*z,11*z)
      let rgb=colors[tag],light=1,roughness=.856+.087*grain,metallic=0,emission
      let du=.117*grain,dv=.12*stroke
      if(tag==='plaster'){
        const brush=.091*dab+.052*grain+.056*wash+.012*sin(phi*17)
        const Y=y+brush, red=Y>7.83||Y>4.04&&Y<5.94
        const seam=min(abs(Y-4.04),abs(Y-5.94),abs(Y-7.83))
        const flake=clamp((dab+.37*grain+.27*wash-.363)*12)
        const stain=N(7*x,1.62*y,7*z)+.58*wash
        rgb=red?mix([143,46,39],[214,88,64],.55+.56*wash+.37*stain):
          mix([181,149,112],[228,210,177],.79+.44*wash+.39*stain)
        rgb=mix(rgb,[232,190,137],flake*(red?.29:.55)+clamp(1-seam*10)*(.42+.74*grain))
        let shade=0
        for(const item of shadows){
          const dx=abs(sin(phi-item.a))*radius(y)
          if(dx>item.w+.46 || cos(phi-item.a)<0) continue
          const d=y>item.top&&item.r?hypot(dx,y-item.top)-item.r:max(dx-item.w,y-item.top,item.y-y)
          shade=max(shade,(item.r?.52:.33)*clamp(1-d*3.93)**3)
        }
        if(y>8.16&&y<9.63) shade=max(shade,.42*clamp(1-abs(cos(phi*6))*2.65)*clamp((y-8.16)*3.3))
        light=(1+.122*dab+.083*grain+.092*stroke)*(1-shade)
        light*=1-.54*clamp(1-abs(9.765-y)*.831)-.32*clamp((y-11.059)*2.32)-.27*clamp((2.5-y)*3)
        dv+=.088*dab+.15*flake
      }else if(['stone','arch','chalk','brick'].includes(tag)){
        const moss=tag==='stone'?clamp((.54*wash+.68*dab+.29*grain+.48*n[1]+.245*clamp(1.32-y)-.246)*5.1):0
        rgb=mix(rgb,[123,146,57],moss)
        light=(.975+.257*variation+.226*wash+.221*dab+.174*grain+.113*stroke)
        light*=1-.153*clamp(1-edge*24)+.075*clamp(1-abs(edge-.074)*21)
        if(tag==='brick'||tag==='chalk') light*=.742+.254*clamp(n[0]*sin(phi)+n[2]*cos(phi)+.39*n[1])
        if(tag==='stone'||tag==='arch'){
          const facing=n[0]*sin(phi)+n[2]*cos(phi)
          light*=.68+.32*clamp(facing+.54*n[1])
          if(tag==='stone'&&z<2.7) light*=.76+.24*clamp((hypot(x,z)-2.4)*6)
        }
        du+=.19*dab
        dv+=.24*wash
      }else if(tag==='crystal'){
        const rim=clamp(1-edge*19), facet=.5+.5*sin(3*phi+.46)
        const fire=clamp(1-abs(y-12.643)*1.65)
        rgb=mix([255,137,14],[255,243,139],fire*.47+rim*.55+facet*.28)
        emission=[2.15+fire, .51+.4*facet+.46*fire+.63*rim, .021+.18*fire+.43*rim]
        roughness=.18
      }else if(tag==='glass'){
        light=.78+.132*wash+.117*n[1]
        roughness=.15
      }else if(tag==='pane'){
        light=.68+.47*b/h+.28*clamp(1-abs(a/w-b/h*.31-.32)*8)
        roughness=.24
        metallic=.16
      }else if(['copper','iron','brass','bronze'].includes(tag)){
        metallic=tag==='iron'?.51:.53
        roughness=.334+.106*dab
        const shine=clamp(1-edge*24)
        light=.913+.21*wash+.124*grain+.097*variation+.185*shine
        if(tag==='copper'){
          const verdi=clamp(.59+.88*wash+.44*dab+.21*grain+.344*(y-14))
          rgb=mix([121,78,48],[66,154,142],verdi)
          metallic=.6-.37*verdi
          roughness+=.19*verdi
          light+=.091*stroke+.09*dab
        }
        if(tag==='brass') light+=.123*sin(phi*8+.6)+.127*sin(20*y)
      }else if(tag==='rope'){
        const twist=sin(71*a+42*b)
        light=(1+.191*twist+.144*dab-.175*clamp(1-edge*43))*(.797+.26*n[1])
        dv+=.32*twist
      }else if(tag==='grass'||tag==='shell'||tag==='mortar'){
        light=tag==='grass'?.53+1.03*y+.37*variation:.89+.26*variation+.15*dab
      }else{
        const door=tag==='blue', barrel=tag==='staves'&&p[0]>0
        const board=tag==='staves'||door
        const across=door?x:barrel?atan2(p[0]-3.068,z-1.09)*.64:w>h&&!board?b:a
        const along=door||barrel?y:w>h&&!board?a:b
        const warp=across+.019*wash+.009*sin(7*along+14*across)
        const fiber=N(29*warp,along*2.7,key), veins=N(10*warp,along*1.4,key)
        const t=barrel?across*7/.64:door?(x+.746)*PI/.249:across*PI/.221
        const seam=board?clamp(1-abs(sin(t)) * 3.4):0
        const wear=clamp(1-edge*28)
        light=(1+.27*variation+.43*fiber+.349*veins+.13*grain+.11*stroke+.152*wear)*(1-.61*seam)
        if(barrel&&n[1]>.9) light=.67+.112*sin(31*p[0])+.18*wash
        if(door) light*=(.62+.38*clamp((y-.36)*1.6))*(.53+.47*clamp((.75-hypot(x,max(0,y-2.29)))*5))
        if(y>8.1&&y<10.5) light*=.8+.2*clamp((hypot(x,z)-1.92)*1.35)
        du+=.26*seam+.156*fiber
        dv+=.157*veins
      }
      const halo=clamp(1-hypot(x,y-12.65,z)*.483)
      if(!emission&&halo>0) emission=[.99,.336,.041].map(a=>a*halo)
      const shade=(.701+.299*clamp(p[1]*2.17))*(.951+.116*n[1])
      return {color:rgb.map(v=>clamp(v*light*shade/255)**2.2),roughness,metallic,emission,
        normal:V.norm(V.mad(V.mad(n,u,du),v,dv))}
    }
    return mesh
  }
  return {id:'leaning-lighthouse',name:'The Leaning Lighthouse',seed:47,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
