module.exports = ({makeBuilder, makeSculpt, KIT: K}) => {
  const {sin,cos,PI,min,max,abs,hypot,floor} = Math
  const V=K.V, sides=[-1,1], clamp=t=>min(1,max(0,t))
  const mix=(a,b,t)=>a.map((v,i)=>v+clamp(t)*(b[i]-v))
  const hash=i=>{const h=sin(127.1*i+45.2)*43758.5453; return h-floor(h)}
  const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
  const palette={
    oak:[108,61,40], trim:[141,83,48], deep:[69,38,30], plank:[146,91,55],
    woodfloor:[176,112,61], rug:[92,134,100], plaster:[246,216,168], mortar:[67,61,52],
    stone:[145,146,126], brass:[239,174,72], bronze:[144,86,37], iron:[62,43,38],
    glass:[255,175,72], lamp:[255,211,115], paper:[239,201,139], slate:[34,77,78], map:[251,211,143],
    book:[168,54,44], blue:[49,93,147], amber:[207,126,40], green:[49,111,85],
    mint:[86,214,181], leaf:[142,176,65], chalk:[255,245,206], felt:[54,51,53]
  }

  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B))
    S.box([0,2,0],[2,2,2],{r:[1,2,3]})
    const points=[], faces=[], paint=[], charts=[], shadows=[]
    let turn=0, serial=seed
    const rotate=([x,y,z],a)=>[x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a)]
    const vertex=p=>points.push(rotate(p,turn))-1
    // Give each broad face its own grain direction. Give the teaching surfaces the largest charts.
    function panel(tag,ids) {
      const pts=ids.map(i=>points[i]), origin=pts[0]
      const u=V.norm(V.sub(pts[1],origin)), n=V.norm(V.cross(u,V.sub(pts.at(-1),origin))), v=V.cross(n,u)
      const xy=pts.map(p=>[V.dot(V.sub(p,origin),u),V.dot(V.sub(p,origin),v)])
      const bounds=xy[0].map((_,i)=>xy.map(p=>p[i]))
      const lo=bounds.map(a=>min(...a)), [w,h]=bounds.map((a,i)=>max(...a)-lo[i])
      const region={tag,origin,u,v,lo,w,h,key:serial}
      const scale=({slate:n[2]>.99?3.8:.3, map:3, rug:n[1]>.99?2.25:.14,
        woodfloor:n[1]>.99?1.7:.26, plaster:.78, mortar:.16, deep:.54, glass:1.4, stone:.92}[tag]||1)
      const chart={start:faces.length,w:w*scale,h:h*scale,uv:[]}
      for(let j=1;j<ids.length-1;j++) {
        const tri=[0,j,j+1]
        faces.push(tri.map(i=>ids[i]))
        paint.push(region)
        chart.uv.push(tri.map(i=>[(xy[i][0]-lo[0])/w,(xy[i][1]-lo[1])/h]))
      }
      charts.push(chart)
    }
    // The rings advance along their outward normal. Share edges even at hard shading seams.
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
    const cast=(tag,q,z,d)=>sweep(tag,sides.map(s=>q.map(([x,y])=>[x,y,z+s*d/2])))
    function box(tag,x,y,z,w,h,d) {
      cast(tag,rect(x,y,w,h),z,d)
      if(max(w,h,d)>.27 && !['plaster','mortar','glass','woodfloor'].includes(tag))
        shadows.push({p:rotate([x,y,z],turn),r:rotate([w/2,h/2,d/2],turn).map(abs),key:serial})
    }
    function beam(tag,x,y,X,Y,z,w,d) {
      const a=Math.atan2(Y-y,X-x)
      cast(tag,rect(0,0,hypot(X-x,Y-y),w).map(([u,v])=>
        [(X+x)/2+u*cos(a)-v*sin(a),(Y+y)/2+u*sin(a)+v*cos(a)]),z,d)
    }
    function post(tag,x,z,levels,count=8) {
      sweep(tag,levels.map(([y,r])=>range(count,i=>{
        const a=(2*i+1)*PI/count
        return [x+r*sin(a),y,z+r*cos(a)]
      })))
    }
    function brace(x,y,z,s,size,depth=.15) {
      const rows=[0,.33,.63,1].map(t=>{
        const a=PI*t/2, X=x+s*size*(1-cos(a)), Y=y-size*(1-sin(a))
        return rect(0,z,.13,depth).map(([r,Z])=>[X-r*cos(a),Y+s*r*sin(a),Z])
      })
      sweep('oak',rows)
    }

    const square=(x,z,y,w,d=w)=>rect(x,-z,w,d).map(([X,Z])=>[X,y,-Z])
    const bevel=(tag,x,y,z,w,h,d,b)=>sweep(tag,[[0,b],[b,0],[h-b,0],[h,b]]
      .map(([dy,c])=>square(x,z,y+dy,w-2*c,d-2*c)))
    const disc=(tag,x,y,z,r,d,count=10)=>cast(tag,range(count,i=>
      [x+r*cos(i*2*PI/count),y+r*sin(i*2*PI/count)]),z,d)
    const leather=['book','blue','amber','green']
    box('woodfloor',0,-.12,-.1,13.6,.24,9)
    sweep('rug',[square(0,.05,.001,9,5.1),square(0,.05,.015,8.974,5.074)])
    const deckEnd=faces.length

    function wall(left,right,z,top,posts) {
      const w=right-left, x=(left+right)/2
      box('mortar',x,.525,z,w,1.05,.1)
      box('plaster',x,(top+1.05)/2,z,w,top-1.05,.1)
      for(let row=0;row<3;row++){
        let a=left
        while(a<right){
          let b=a+(row===1 && a===left ? .44 : .76+.27*hash(serial))
          if(right-b<.36) b=right
          const front=z+.128+.027*hash(serial)
          sweep('stone',[[z+.036,0],[front-.034,0],[front,.036]].map(([Z,c])=>
            rect((a+b)/2,.175+row*.35,b-a-.008-2*c,.339-2*c).map(([X,Y])=>[X,Y,Z])))
          a=b
        }
      }
      box('oak',x,1.075,z+.12,w-.15,.137,.21)
      box('trim',x,1.164,z+.13,w-.12,.053,.245)
      box('oak',x,top-.22,z+.14,w-.13,.34,.26)
      box('trim',x,top-.414,z+.154,w-.1,.065,.3)
      for(const p of posts){
        box('oak',p,top/2,z+.17,.276,top-.12,.3)
        for(const y of [.2,top-.56]){
          box('trim',p,y,z+.18,.36,.39,.36)
          box('deep',p,y+.186,z+.18,.38,.065,.38)
          disc('bronze',p,y,z+.365,.053,.036,6)
        }
        for(const s of sides) if(p+s*.9>left && p+s*.9<right)
          brace(p+s*.08,top-.337,z+.181,s,.93,.216)
      }
    }
    wall(-6.8,6.8,-4.55,5.4,[-6.45,-3.35,3.35,6.45])
    for(const s of sides){
      turn=s*PI/2
      wall(s===1?-4.2:-4.5,s===1?4.5:4.2,-6.75,5.2,[-4*s,-1.05*s,2.04*s])
      const x=s*.6
      function arch(tag,r,z){
        cast(tag,[[x-r,1.36],[x+r,1.36],...range(15,i=>[x+r*cos(i*PI/14),2.91+r*sin(i*PI/14)])],z,.106)
      }
      arch('oak',1.18,-6.635)
      arch('trim',1.085,-6.57)
      arch('deep',1.026,-6.538)
      arch('glass',.954,-6.503)
      for(let i=1;i<=5;i++){
        const u=cos(i*PI/6),v=sin(i*PI/6)
        beam('oak',x+.114*u,2.91+.114*v,x+.98*u,2.91+.98*v,-6.427,.055,.082)
      }
      for(const t of [-1,0,1]) box('oak',x+t*.48,2.133,-6.417,.072,1.56,.104)
      for(const y of [2.1,2.91]) box('oak',x,y,-6.406,2.02,.092,.105)
      disc('brass',x,2.915,-6.326,.128,.072)
      bevel('trim',x,1.284,-6.466,2.54,.153,.494,.035)
      for(const t of sides) box('oak',x+t*.8,1.24,-6.49,.16,.18,.24)
    }
    turn=0
    for(let j=-4;j<=4;j++) box('oak',1.49*j,5.231,-2.852,.22,.308,3.304)
    for(const z of [-3.84,-1.44]){
      box('oak',0,4.922,z,13.35,.338,.355)
      box('trim',0,4.749,z,13.31,.068,.315)
      for(const s of sides){
        box('oak',6.38*s,4.37,z,.308,.984,.31)
        brace(s*6.39,4.829,z,-s,1.248,.239)
      }
    }

    function compass(x,y,z,r) {
      const circle=range(16,i=>[cos(i*PI/8),sin(i*PI/8)])
      const rings=[[-.07,.72],[-.07,.88],[.07,.88],[.07,.72]].map(([d,k])=>
        circle.map(([u,v])=>vertex([x+r*k*u,y+r*k*v,z+r*d])))
      rings.forEach((row,j)=>row.forEach((a,i)=>{
        const next=rings[(j+1)%4], k=(i+1)%16
        panel('brass',[a,row[k],next[k],next[i]])
      }))
      const outline=circle.map(([u,v],j)=>{
        const R=r*(j%2?.245:j%4?.684:1.19)
        return vertex([x+R*u,y+R*v,z])
      })
      for(const s of sides){
        const tip=vertex([x,y,z+s*r*.298])
        outline.forEach((a,i)=>panel(i%2?'bronze':'brass',[tip,a,outline[(i+16+s)%16]]))
      }
    }
    const lights=[]
    function lantern(x,y,z,k){
      lights.push(rotate([x,y+.47*k,z],turn))
      const lathe=(tag,levels)=>post(tag,x,z,levels.map(([h,r])=>[y+h*k,r*k]),8)
      lathe('bronze',[[0,.18],[.07,.268],[.16,.22]])
      lathe('brass',[[.126,.247],[.19,.251]])
      lathe('lamp',[[.178,.206],[.677,.257]])
      lathe('iron',[[.651,.302],[.717,.311],[.881,.113],[.957,.087]])
      lathe('brass',[[.69,.318],[.744,.304]])
      for(const s of sides)for(const t of sides)
        beam('bronze',x+s*.15*k,y+.153*k,x+s*.185*k,y+.693*k,z+t*.166*k,.038*k,.048*k)
      disc('brass',x,y+.954*k,z,.071*k,.112*k)
    }
    function jar(x,y,z,k,tag='mint'){
      const lathe=(t,levels)=>post(t,x,z,levels.map(([h,r])=>[y+k*h,k*r]),10)
      lathe(tag,[[0,.126],[.061,.178],[.282,.178],[.357,.105],[.42,.11]])
      lathe('brass',[[.344,.126],[.399,.137]])
      lathe('oak',[[.398,.103],[.474,.12]])
      box('paper',x,y+.193*k,z+.17*k,.175*k,.1*k,.019*k)
      box('chalk',x-.088*k,y+.277*k,z+.149*k,.035*k,.091*k,.02*k)
    }
    // Raised rails, stepped gilt corners and a compass rose like the Hall's weathervane.
    function frame(tag,x,y,z,w,h) {
      box('oak',x,y,z,w,h,.198)
      box('bronze',x,y,z+.095,w-.185,h-.186,.066)
      box(tag,x,y,z+.126,w-.282,h-.282,.041)
      for(const s of sides){
        box('trim',x+s*(w/2-.064),y,z+.121,.111,h-.014,.09)
        box('trim',x,y+s*(h/2-.067),z+.124,w-.23,.108,.091)
        for(const t of sides){
          const X=x+s*(w/2-.081), Y=y+t*(h/2-.081)
          box('brass',X-s*.102,Y,z+.179,.329,.072,.034)
          box('brass',X,Y-t*.104,z+.181,.075,.327,.035)
          disc('bronze',X,Y,z+.202,.051,.037,8)
        }
      }
    }
    frame('slate',0,2.65,-4.25,4.6,2.15)
    bevel('oak',0,1.493,-4.083,4.84,.134,.547,.029)
    box('trim',0,1.528,-3.836,4.74,.065,.069)
    for(let j=0;j<4;j++) box(['chalk','mint','book','amber'][j],-1.84+.302*j,1.612,-3.946,.25,.101,.092)
    box('felt',1.473,1.644,-3.967,.471,.168,.204)
    bevel('trim',1.473,1.728,-3.967,.472,.067,.211,.016)
    disc('oak',0,3.911,-4.23,.495,.218,16)
    disc('deep',0,3.911,-4.108,.405,.058,16)
    compass(0,3.92,-4.038,.41)
    for(const s of sides){
      box('oak',s*1.809,1.391,-4.235,.169,.223,.437)
      beam('trim',0,4.085,s*1.38,3.659,-4.228,.127,.134)
      box('oak',s*2.85,3.125,-4.37,.264,.88,.321)
      box('iron',s*2.85,3.54,-4.134,.094,.099,.675)
      lantern(s*2.85,2.691,-3.952,.885)
    }
    frame('map',-4.633,2.77,-4.302,2.094,2.526)
    bevel('trim',4.613,2.027,-3.99,2.245,.152,.717,.032)
    for(const s of sides) {
      box('oak',4.613+s*.71,1.812,-4.21,.157,.507,.259)
      turn=PI/2
      beam('oak',4.245,1.644,3.764,2.067,4.613+s*.71,.12,.108)
      turn=0
    }
    lantern(5.288,2.179,-3.99,.823)
    jar(4.671,2.179,-3.924,1.36,'blue')
    jar(4.092,2.179,-4,1.79)
    jar(4.359,2.179,-3.785,.73,'amber')

    function stack(x,y,z,count) {
      for(let j=0;j<count;j++){
        const X=x+.104*(hash(serial)-.5), Y=y+j*.139, c=leather[(j+1)%4]
        box('paper',X,Y+.068,z,.611,.092,.408)
        for(const t of [0,.11]) box(c,X,Y+t+.014,z,.656,.029,.455)
        box(c,X,Y+.071,z+.212,.647,.092,.046)
        for(const s of sides) box('brass',X+s*.239,Y+.07,z+.239,.027,.079,.015)
      }
    }
    // Atlas case faces the rug. Local X points to the back of the room.
    turn=PI/2
    box('deep',3.1,1.89,-6.476,2.219,3.78,.139)
    for(const s of sides){
      box('oak',3.1+s*1.055,1.918,-6.132,.151,3.833,.725)
      box('trim',3.1+s*1.055,1.893,-5.764,.085,3.554,.064)
    }
    for(let i=0;i<=5;i++){
      const y=.132+.718*i
      bevel('trim',3.1,y-.123,-6.106,2.309,.124,.826,.021)
      if(i===5)break
      let x=2.157
      if(i===1){jar(2.437,y,-5.972,1.293);x=2.79}
      if(i===3){stack(2.513,y,-6.041,3); x=2.923}
      if(i===4){
        for(let j=0;j<3;j++){
          const u=2.351+.249*j
          post('paper',u,-6.051,[[y,.101],[y+.579-.07*j,.102]])
          post('book',u,-6.051,[[y+.22,.115],[y+.293,.115]])
        }
        x=3.003
      }
      while(x<3.902){
        const w=.131+.094*hash(serial), h=.394+.186*hash(serial+1)
        const lean=x+w>3.688?max(0,min(.18,4.062-x-w)):0
        const z=-6.052+.076*hash(serial+4), tag=leather[floor(hash(serial+10)*4)]
        const spine=(t,a,b,d,depth)=>cast(t,rect(x+w/2,y+a,d?w-.014:w,b).map(([u,v])=>[u+lean*(v-y)/h,v]),z+d,depth)
        spine(tag,h/2,h,0,.447)
        for(const a of [.069,h-.083]) spine('brass',a,.023,.224,.018)
        x+=w+.011+lean
      }
    }
    bevel('oak',3.1,3.727,-6.107,2.392,.146,.883,.036)
    turn=0

    function crate(x,z,w,h,d){
      box('plank',x,h/2,z,w,h,d)
      for(const s of sides){
        box('oak',x,h/2+s*(h/2-.061),z,w+.048,.113,d+.049)
        box('trim',x+s*(w/2-.058),h/2,z+d/2,.108,h-.116,.103)
      }
      beam('trim',x-w*.389,.109,x+w*.389,h-.112,z+d/2,.095,.068)
    }
    turn=-PI/2
    crate(-1.989,-5.663,.832,.666,.811)
    for(const s of sides){
      for(const t of sides){
        const x=-2.2+s*1.083, z=-5.75+t*.431
        post('oak',x,z,[[0,.151],[.13,.151],[.207,.104],[.6,.116],[.719,.172],[.846,.173]])
        post('bronze',x,z,[[.127,.153],[.164,.148]])
      }
      box('oak',-2.2,.742,-5.75+s*.425,2.368,.19,.165)
      box('trim',-2.2+s*1.088,.714,-5.75,.136,.224,.97)
    }
    bevel('plank',-2.2,.795,-5.75,2.645,.155,1.213,.036)
    stack(-1.388,.95,-5.59,3)
    box('map',-2.251,.961,-5.576,.851,.019,.723)
    lantern(-3.131,.95,-5.886,.778)
    jar(-1.533,.95,-6.065,1.076)
    post('bronze',-2.355,-6.075,[[.95,.244],[1.02,.23],[1.092,.068],[1.263,.045]])
    compass(-2.355,1.561,-6.075,.36)
    crate(1.7,-5.896,1.669,.461,.73)
    bevel('green',1.7,.46,-5.895,1.759,.223,.807,.084)
    turn=0
    for(const s of sides)for(const t of sides)
      post('oak',-5.923+.25*s,1.78+.25*t,[[0,.082],[.512,.062]])
    post('trim',-5.923,1.78,[[.492,.421],[.537,.468],[.651,.468],[.676,.41]],12)
    post('plank',-5.895,.885,[[0,.276],[.403,.396]],12)
    for(const y of [.079,.37])post('bronze',-5.895,.885,[[y,.322+.28*y],[y+.063,.344+.28*y]],12)
    for(let i=0;i<13;i++){
      const a=i*2.4, r=.079*Math.sqrt(i), y=.471-r*.313
      post(i%4?'book':'blue',-5.895+r*cos(a),.885+r*sin(a),[[y-.083,.073],[y,.106],[y+.092,.058]],6)
    }

    // The survey team's pennants hang on a slack cord above the specimen shelf.
    const sag=x=>3.69+.218*(x-4.8)**2
    for(let i=0;i<5;i++){
      const x=3.68+i*.56, y=sag(x)
      beam('deep',x-.28,sag(x-.28),x+.28,sag(x+.28),-4.357,.034,.051+.006*(i%2))
      cast(leather[(i+1)%4],[[x,y-.53],[x+.245,sag(x+.245)],[x-.245,sag(x-.245)]],-4.299,.077)
      cast('brass',[[x,y-.334],[x+.076,y-.189],[x,y-.045],[x-.076,y-.189]],-4.25,.03)
    }
    function herb(x,y,z,k){
      post('book',x,z,[[y,.178*k],[y+.318*k,.249*k]])
      post('amber',x,z,[[y+.26*k,.268*k],[y+.356*k,.271*k]])
      for(let j=0;j<11;j++){
        const a=j*2.4, reach=k*(.491-.036*j), rise=k*(.143+.041*j)
        sweep(j%3?'leaf':'green',[[0,0,.029],[.47,.64,.102],[.76,.91,.084],[1,1,.009]].map(([t,h,r])=>
          rect(t*reach,0,.041*k,r*k*2).map(([u,v])=>
            [x+u*cos(a)+v*sin(a),y+.33*k+h*rise,z+u*sin(a)-v*cos(a)])))
      }
    }
    herb(-6.024,3.873,-2.369,1.079)
    for(const s of sides) herb(6.35*s,1.437,.292,.785)
    stack(-5.995,3.873,-3.313,2)

    if(!options) {
      const mesh=K.sceneMeshes.create({id:'workshop-interior',positions:points.flat(),indices:faces.flat(),
        uvs:points.flatMap(()=>[0,0]),materials:Object.entries(palette).map(([id,[r,g,b]])=>({id,color:r*65536+g*256+b})),
        faceMaterials:paint.map(p=>Object.keys(palette).indexOf(p.tag))})
      return B.finish({meshes:[mesh],cam:{target:[0,1.5,-.8],dist:10.5,pitch:.22,yaw:0}})
    }
    // Pack long strips horizontally, with a two-texel gutter on each side even on the smallest fittings.
    const uvs=[]
    charts.sort((a,b)=>min(b.w,b.h)-min(a.w,a.h))
    function pack(density) {
      let x=5,y=5,row=0
      for(const c of charts) {
        const flip=c.h>c.w
        const w=max(3,Math.ceil(density*max(c.w,c.h))),h=max(3,Math.ceil(density*min(c.w,c.h)))
        if(x+w>1019) { x=5; y+=row+4; row=0 }
        if(y+h>1019) return false
        c.uv.forEach((tri,i)=>uvs[c.start+i]=tri.map(([u,v])=>
          [(x+w*(flip?1-v:u))/1024,(y+h*(flip?u:v))/1024]))
        row=max(row,h)
        x+=w+4
      }
      return true
    }
    let density=48
    while(density>0 && !pack(density)) density--
    if(!density) throw new Error('UV charts exceed the Field Workshop atlas')
    if(faces.length>22000) throw new Error('Workshop triangle budget exceeded')
    for(const face of faces.slice(deckEnd)){
      const tri=face.map(i=>points[i])
      if(!tri.every(p=>p[0]<-4.6) && !tri.every(p=>p[0]>4.6) && !tri.every(p=>p[2]<-2.7)
          && !tri.every(p=>p[1]>4.5)) throw new Error('Workshop stage obstructed')
    }
    const mesh=K.model.fromSculpt(S,{name:'Field Workshop',topology:{points,faces},fur:false,targetTriangles:options.targetTriangles})
    Object.assign(mesh,{uvs,bakeUVs:true,smooth:false,closed:true})
    for(const r of new Set(paint)) {
      const mid=V.mad(V.mad(r.origin,r.u,r.lo[0]+r.w/2),r.v,r.lo[1]+r.h/2)
      const radius=r.u.map((u,j)=>abs(u)*r.w/2+abs(r.v[j])*r.h/2+.38)
      r.near=shadows.filter(b=>b.key!==r.key && mid.every((a,j)=>abs(b.p[j]-a)<b.r[j]+radius[j]))
    }
    mesh.sampleSurface=(p,n,f)=>{
      const {tag,origin,u,v,lo,w,h,key,near}=paint[f]
      const [x,y,z]=p, q=V.sub(p,origin)
      const a=V.dot(q,u)-lo[0], b=V.dot(q,v)-lo[1]
      const A=min(a,w-a), D=min(b,h-b), edge=min(A,D)
      const N=(i,j,k)=>B.n3(i,j,k)-.5
      const wash=N(x*3,y*3,z*3), mottled=N(x*9,y*11,z*9), grain=N(x*37,y*43,z*37)
      const stroke=N((x+.37*z)*14,47*y-21*x+z*17,z*13)
      let rgb=palette[tag], light=1, metallic=0,roughness=.858+.1*grain, emission
      let du=.12*grain,dv=.14*stroke
      const variation=hash(key)-.5
      if(tag==='woodfloor'){
        const row=floor((z+4.6)*3), t=(z+4.6)*3-row
        const end=(x+9+hash(row)*3)%3.25
        const seam=min(min(t,1-t)/3,end,3.25-end)
        const fiber=N(x*1.6,z*53+.7*sin(x*4+row),row)
        light=(1+.165*(hash(row*17+floor((x+9+hash(row)*3)/3.25))-.5)+.31*fiber+.14*wash+.08*grain)
          *(1-.57*clamp(1-seam*42)+.132*clamp(1-abs(seam-.043)*39))
        du+=.32*clamp(1-seam*34)*(t>.5?1:-1)
        if(y<-.01) rgb=palette.trim
      } else if(tag==='rug'){
        const X=abs(x), Z=abs(z-.05), e=min(4.5-X,2.55-Z)
        const gold=[211,147,54], ink=[34,79,69], cream=[247,211,143]
        const along=4.5-X<2.55-Z?Z:X
        const diamond=abs((along+.245)%.49-.245)+abs(e-.311)*1.18
        if(e<.067) rgb=ink
        else if(e<.136 || e>.484&&e<.54) rgb=gold
        else if(e<.484) rgb=diamond<.057?cream:diamond<.153?gold:ink
        else if(e<.622) rgb=ink
        else if(e<.678 && along%.144<.092) rgb=cream
        else {
          const r=hypot(X,Z), angle=Math.atan2(Z,X)
          const star=min(max(X,Z)+min(X,Z)*3.6,(X+Z+abs(X-Z)*3)*.953)
          if(abs(r-1.351)<.044 || abs(r-1.481)<.024 || r>1.34&&r<1.48&&cos(angle*32)>.7)
            rgb=[190,174,95]
          if(star<1.694) rgb=mix(rgb,X>Z?gold:ink,.47)
          if(r<.213)rgb=gold
          if(abs(X-3.36)+abs(Z-1.408)<.286)rgb=gold
        }
        light=.94+.112*wash+.135*grain+.043*sin(x*126)*cos(z*115)
        du+=.16*sin(z*158)
        dv+=.16*sin(x*147)
      } else if(tag==='slate'){
        const dust=N(x*4,y*23,z)+.49*grain
        light=.966+.195*dust+.245*wash+.24*clamp(1-edge*5)
        const marks=[
          [[-1.51,2.82],[-1.44,2.91],[-1.25,2.91],[-1.19,2.78],[-1.49,2.42],[-1.16,2.42]],
          [[-.895,2.664],[-.615,2.664]],[[-.755,2.8],[-.755,2.515]],
          [[-.355,2.89],[-.035,2.89],[-.213,2.686],[-.068,2.681],[.012,2.53],[-.09,2.42],[-.353,2.42]],
          [[.291,2.722],[.603,2.722]],[[.291,2.575],[.603,2.575]],
          [[1.291,2.911],[.981,2.911],[.945,2.691],[1.216,2.691],[1.298,2.593],[1.255,2.44],[.93,2.411]],
          [[-1.667,2.21],[-.13,2.164],[1.568,2.228]]
        ]
        let line=1
        for(const path of marks) for(let j=1;j<path.length;j++){
          const [X,Y]=path[j-1], dx=path[j][0]-X, dy=path[j][1]-Y
          const t=clamp(((x-X)*dx+(y-Y)*dy)/(dx*dx+dy*dy))
          line=min(line,hypot(x-X-t*dx,y-Y-t*dy))
        }
        const spark=abs(abs(x)-1.761)+abs(y-3.147)*.728
        rgb=mix(rgb,x>.81||spark<.18?[252,210,108]:palette.chalk,clamp(1.71-35*min(line,abs(spark-.131))+.32*dust))
      } else if(tag==='map'){
        const X=a/w-.5,Y=b/h-.5
        const island=hypot(X,Y*1.19)+.206*N(X*7,Y*7,0)+.14*N(X*14,Y*14,4)
        rgb=island>.384?[92,165,161]:island>.35?[247,208,126]:[161,179,95]
        if(abs(Y-.121*sin(X*11))<.014)rgb=[67,145,162]
        for(const i of [-1,0,1]){
          const peak=.238-.063*abs(i)-1.49*abs(X-.114*i)
          if(Y<peak&&Y>.081)rgb=Y>peak-.046?palette.chalk:palette.oak
        }
        if(hypot(X-.138,Y+.162)<.043)rgb=palette.book
        if(min(A/w,D/h)<.058) rgb=palette.paper
        light=1+.126*mottled+.118*grain
      } else if(tag==='stone'){
        rgb=mix([103,112,115],[187,167,135],.49+.569*variation+.32*wash)
        light=1+.19*mottled+.16*grain+.152*clamp(1-edge*32)
        if(min(w,h)<.082)light*=.697+.206*n[1]
        du+=.23*mottled
      } else if(tag==='plaster'){
        rgb=mix([209,158,105],[255,237,191],.668+.51*wash+.21*mottled)
        light=1+.08*stroke+.073*grain
      } else if(tag==='glass'||tag==='lamp'||tag==='mint'){
        const lamp=tag==='lamp', mint=tag==='mint'
        const hot=lamp?.71-.35*abs(b/h-.45):mint?.23:.86-.27*abs(y-2.58)
        rgb=mix(rgb,palette.chalk,hot*.617)
        emission=(mint?[.051,.874,.667]:[1.21,.516,.128]).map(c=>c*hot)
        roughness=.253
      } else if(['brass','bronze','iron'].includes(tag)){
        metallic=tag==='iron'?.51:.45
        roughness=.391+grain*.14
        light=1.086+.23*wash+.18*grain+.128*clamp(1-edge*38)
      } else if(['oak','trim','plank','deep'].includes(tag)){
        const long=w>h?a:b, cross=w>h?b:a
        const warp=cross+.009*sin(13*long+23*cross)+.016*wash
        const fiber=N(warp*41,long*3,key), vein=N(17*warp,2*long,key)
        const seam=tag==='plank'?clamp(1-abs(sin(PI*warp/.225))*3.9):0
        light=(1.032+.163*variation+.399*fiber+.31*vein+.161*wash+.14*grain+.196*clamp(1-edge*32))*(1-.44*seam)
        du+=.16*fiber+.24*clamp(1-A*31)*(a<w/2?-1:1)
        dv+=.19*vein+.24*clamp(1-D*31)*(b<h/2?-1:1)
      } else {
        light=1.064+.185*variation+.199*grain+.185*clamp(1-edge*29)
      }
      let shade=0
      for(const box of near) {
        const d=max(0,abs(x-box.p[0])-box.r[0],abs(y-box.p[1])-box.r[1],abs(z-box.p[2])-box.r[2])
        shade=max(shade,.436/(1+11*d))
      }
      let halo=0
      if(z>-4.54) for(const [X,Y,Z] of lights) halo=max(halo,clamp(1-hypot(x-X,y-Y,z-Z)/1.69))
      if(tag==='woodfloor'||tag==='rug'){
        const ray=6.58-abs(x), pane=z+.6-.27*ray
        const sun=clamp(4.75-ray)*clamp(ray-1.15)*clamp(3.15-3*abs(pane))
        const bars=clamp(abs(sin(pane*PI/.48))*2)*clamp(abs(ray-2.85)*4)
        light*=.93+.067*clamp(5-abs(x))+.265*sun*(.31+.69*bars)
      }
      const corner=clamp(1-min(6.65-abs(x),4.49+z)*.713)
      const ao=(1-shade)*(1-.22*corner)*(.84+.16*clamp(y*2.8+n[1]))*(.94+.078*n[1])
      if(halo>0&&!emission) emission=[.111,.035,.005].map(c=>c*halo**2)
      const color=rgb.map((c,i)=>clamp((c*light*ao+halo**1.7*[91,46,12][i])/255)**2.2)
      return {color,metallic,roughness,emission,normal:V.norm(V.mad(V.mad(n,u,du),v,dv))}
    }
    return mesh
  }
  return {id:'workshop-interior',name:'Field Workshop',seed:43,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
