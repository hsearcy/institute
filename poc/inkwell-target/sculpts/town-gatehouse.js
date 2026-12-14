module.exports = ({makeBuilder, makeSculpt, KIT: K}) => {
  const {sin,cos,PI,min,max,abs,hypot,floor} = Math
  const V=K.V, sides=[-1,1], clamp=t=>min(1,max(0,t))
  const mix=(a,b,t)=>a.map((v,i)=>v+clamp(t)*(b[i]-v))
  const hash=i=>{const h=sin(127.1*i+45.2)*43758.5453; return h-floor(h)}
  const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
  const palette={
    oak:[108,61,40], trim:[141,83,48], deep:[69,38,30], plank:[146,91,55],
    clay:[194,84,48],drum:[152,148,133],stone:[152,148,133],limestone:[195,178,145],mortar:[76,73,66],
    brass:[248,179,67], bronze:[147,86,37], iron:[62,55,58], lamp:[255,212,107],
    emerald:[19,143,102], gold:[226,153,47], shade:[31,25,27],grass:[131,160,57]
  }

  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B))
    S.box([0,2,0],[2,2,2],{r:[1,2,3]})
    const points=[], faces=[], paint=[], charts=[], shadows=[]
    let turn=0, serial=seed
    const rotate=([x,y,z],a)=>[x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a)]
    let pivot=[0,0,0]
    const vertex=p=>points.push(V.add(pivot,rotate(p,turn)))-1
    // Give each broad face its own grain direction. Reserve more texels for the roof and masonry.
    function panel(tag,ids) {
      const pts=ids.map(i=>points[i]), origin=pts[0]
      const u=V.norm(V.sub(pts[1],origin)), n=V.norm(V.cross(u,V.sub(pts.at(-1),origin))), v=V.cross(n,u)
      const xy=pts.map(p=>[V.dot(V.sub(p,origin),u),V.dot(V.sub(p,origin),v)])
      const bounds=xy[0].map((_,i)=>xy.map(p=>p[i]))
      const lo=bounds.map(a=>min(...a)), [w,h]=bounds.map((a,i)=>max(...a)-lo[i])
      if(!(w>0 && h>0)) throw new Error('Empty '+tag+' panel')
      const region={tag,origin,u,v,lo,w,h,key:serial}
      const scale=({emerald:2,clay:1.65,drum:1.56,stone:1.35,mortar:.18,lamp:2,plank:1.4,limestone:1.45}[tag]||1)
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
      if(!turn && max(w,h,d)>.27 && tag!=='mortar')
        shadows.push({p:V.add(pivot,[x,y,z]),r:[w/2,h/2,d/2],key:serial})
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

    // Cut both faces of each through stone. The uneven shoulders catch the light.
    function block(q,d,z=0,tag='stone') {
      const center=q.reduce((a,p)=>a.map((v,i)=>v+p[i]/4),[0,0])
      const bevel=q.map(([x,y],i)=>{
        const dx=center[0]-x,dy=center[1]-y
        const cut=.042+.032*hash(serial*7+i)
        return [x+Math.sign(dx)*min(abs(dx)*.33,cut),y+Math.sign(dy)*min(abs(dy)*.33,cut)]
      })
      const depth=d+.029*hash(serial)
      sweep(tag,[[-1,true],[-1,false],[1,false],[1,true]].map(([s,lip])=>
        (lip?bevel:q).map(([x,y],i)=>[abs(x)>5.899?x:x+.024*(hash(serial*5+i)-.5),
          y===0?0:y+.02*(hash(serial*9+i)-.5),z+s*(depth-(lip?0:.064))])))
    }
    const slab=(a,b,y,Y,d,z,tag)=>block(rect((a+b)/2,(y+Y)/2,b-a,Y-y),d,z,tag)
    function course(l,r,y,Y,n,d,z=0,tag) {
      let a=l
      for(let i=1;i<=n;i++){
        const b=i===n?r:l+(r-l)*(i+.27*sin(7*y)+.24*(hash(serial)-.5))/n
        slab(a,b,y,Y,d,z,tag)
        a=b
      }
    }
    const spring=3.56
    for(const s of sides) {
      const width=s<0?2.99:2.63
      box('mortar',s*(2.86+width/2),spring/2,0,width,spring,1.72)
      for(let j=0;j<8;j++) {
        const y=j*spring/8,Y=(j+1)*spring/8, end=j===0?5.9:5.79
        const joint=3.46+(j%2)*.16
        slab(s<0?-joint:2.82,s<0?-2.82:joint,y,Y,j===0||j===7?1.21:1.103,0,'limestone')
        course(s<0?-end:joint,s<0?-joint:end,y,Y,j%2?2:3,j===0?1.079:.97)
      }
      if(s<0) for(let j=0;j<2;j++)
        course(-5.79,-3.45,spring+.376*j,spring+.376*(j+1),3,.982)
      else for(let j=0;j<2;j++)
        slab(3.426,3.844,spring+.376*j,spring+.376*(j+1),1.037)
    }
    course(-5.88,-3.43,4.29,4.58,3,1.066,0,'limestone')
    for(const x of [-5.51,-4.33]) slab(x-.351,x+.351,4.57,5.078,.434,.579)
    for(const z of [-.635,-.038]) slab(-5.86,-5.16,4.57,5.073,.327,z)

    // Elliptical voussoirs and solid spandrels. The rise keeps both shoulder corners clear.
    const arc=(i,r,h)=>[r*cos(i*PI/13),spring+h*sin(i*PI/13)]
    for(let i=0;i<13;i++){
      const key=i===6, a=arc(i,3.49,2.05),b=arc(i+1,3.49,2.05)
      const inner=j=>arc(j,2.82,key?1.34:1.47)
      block([inner(i),a,b,inner(i+1)],key?1.302:1.142,0,'limestone')
      const p=arc(i,2.94,1.57),q=arc(i+1,2.94,1.57)
      cast('mortar',[p,[p[0],5.64],[q[0],5.64],q],0,1.78)
      if(!key) {
        const l=b[0],r=a[0]
        const Y=max(a[1],b[1])<5.05?5.134:5.665
        cast('stone',[b,a,[r,Y],[l,Y]],0,1.962)
        if(Y<5.6) slab(l,r,Y,5.661,1)
      }
    }
    slab(-.431,.431,5.573,5.671,1.051)
    for(const s of sides){
      for(let i=0;i<3;i++){
        const y=4.3+.45*i
        slab(s<0?-3.907:3.428,s<0?-3.428:3.907,y,y+.45,1.045)
      }
    }
    for(let i=-5;i<=5;i++)
      cast('limestone',rect(i*.706,5.51,.25,.312),1.068,.348)
    course(-4.026,4.026,5.622,5.974,10,1.277,0,'limestone')
    for(let i=-3;i<=3;i++){
      const x=i*1.151
      slab(x-.373,x+.373,5.965,6.546,.448,.833)
    }

    // Balance the eaves against the west footing so the game loader keeps X centered.
    const tx=4.418,tz=.316
    const drum=[[0,1.292],[.41,1.292],[.5,1.205]]
    for(let i=1;i<=13;i++){
      const y=.5+i*.389,r=1.201-.004*i+.023*hash(i)
      drum.push([y-.053,r],[y,r-.066],[y+.047,r])
    }
    post('drum',tx,tz,drum,16)
    post('limestone',tx,tz,[[5.491,1.139],[5.654,1.285],[5.763,1.282]],16)
    post('oak',tx,tz,[[5.702,1.25],[5.792,1.394],[5.983,1.394]],16)
    post('trim',tx,tz,[[5.94,1.421],[6.025,1.421]],16)
    pivot=[tx,0,tz]
    for(let i=0;i<8;i++){
      turn=i*PI/4
      box('oak',0,6.523,1.16,.162,1.174,.168)
      box('oak',0,5.607,1.202,.172,.384,.253)
      turn+=PI/8
      box('trim',0,6.397,1.093,.932,.102,.112)
      box('trim',0,6.192,1.093,.091,.404,.096)
      for(const s of sides) beam('oak',s*.424,6.703,s*.136,7.016,1.077,.102,.104)
    }
    for(const angle of [0,PI/2,PI]){
      turn=angle
      const rear=angle===PI, w=rear?.422:.17,y=rear?3.63:4.292,Y=rear?4.728:4.977
      if(rear) pivot=[tx,0,tz-.113]
      function recess(tag,r,b,z) {
        cast(tag,[[-r,b],[r,b],...range(9,i=>[r*cos(i*PI/8),Y+r*sin(i*PI/8)])],z,tag==='limestone'&&rear?.446:.124)
      }
      recess('limestone',w+.145,y-.103,rear?.993:1.154)
      recess('deep',w+.041,y,1.208)
      recess(rear?'plank':'shade',w,y,1.229)
      box('limestone',0,y-.055,1.272,2*w+.382,.127,.217)
      if(rear) {
        for(const h of [3.879,4.634]) box('iron',0,h,1.302,.838,.083,.049)
        box('brass',.292,4.184,1.325,.089,.12,.127)
      }
    }
    pivot=[0,0,0]; turn=0
    post('deep',tx,tz,[[6.956,1.292],[7.067,1.444]],16)
    const roof=t=>[7.039+1.541*t,1.469*(1-t)**1.31+.019]
    const levels=[]
    for(let i=0;i<7;i++){
      const [y,r]=roof(i/7)
      levels.push([y-.023,r-.062],[y+.031,r])
    }
    levels.push([8.6,.023])
    post('clay',tx,tz,levels,24)

    // The leaves follow the same ellipse as the arch when swung shut.
    function ring(tag,x,y,z,r,t,count=10) {
      const rows=sides.flatMap(s=>[r+s*t,r-s*t].map(R=>range(count,i=>{
        const a=i*2*PI/count
        return vertex([x+R*cos(a),y+R*sin(a),z+s*t])
      })))
      rows.forEach((row,j)=>row.forEach((a,i)=>{
        const next=rows[(j+1)%4],k=(i+1)%count
        panel(tag,[a,row[k],next[k],next[i]])
      }))
    }
    for(const s of sides){
      pivot=[s*2.781,0,1.185]
      turn=Math.atan2(-.994,s*.11)
      const top=x=>3.48+1.344*Math.sqrt(max(0,1-(1-x/2.78)**2))
      for(let i=0;i<8;i++){
        const a=i*.346,b=a+.345
        cast('plank',[[a,.068],[b,.068],[b,top(b)],[a,top(a)]],0,.205+.018*hash(i))
      }
      for(const y of [.38,1.259,3.277]) {
        box('iron',1.341,y,0,2.751,.193,.262)
        for(const x of [.202,.768,1.42,2.084,2.557])
          cast('brass',[[x-.058,y],[x,y-.065],[x+.058,y],[x,y+.065]],0,.315)
      }
      for(const h of [1.259,3.277]){
        box('iron',-.041,h,-s*.122,.324,.184,.325)
        post('bronze',0,-s*.114,[[h-.193,.106],[h+.193,.106]],6)
      }
      box('iron',2.354,2.204,0,.219,.38,.274)
      ring('iron',2.354,2.063,s*.216,.165,.043)
      box('brass',2.354,2.25,s*.167,.146,.128,.146)
    }
    pivot=[0,0,0]; turn=0
    ring('brass',0,5.323,1.336,.279,.032,16)
    cast('emerald',range(16,i=>[.272*cos(i*PI/8),5.323+.272*sin(i*PI/8)]),1.309,.07)
    const rose=range(16,i=>{
      const r=i%2?.079:i%4?.165:.34
      return vertex([r*cos(i*PI/8),5.323+r*sin(i*PI/8),1.356])
    })
    for(const s of sides){
      const tip=vertex([0,5.323,1.356+s*.102])
      rose.forEach((a,i)=>panel(i%2?'brass':'gold',[tip,a,rose[(i+s+16)%16]]))
    }

    // Stairs connect the wall walks to the bridge behind the battlements.
    for(const s of sides) {
      box('plank',s*4.716,3.567,-1.948,2.05,.181,2.18)
      box('oak',s*4.717,3.389,-2.929,2.132,.217,.209)
      for(const x of [3.804,5.607]){
        box('oak',s*x,2.236,-2.93,.19,4.472,.194)
        box('trim',s*x,3.551,-2.064,.185,.184,1.94)
        beam('oak',s*x,2.552,s*(x===3.804?4.591:4.826),3.421,-2.927,.154,.154)
      }
      box('trim',s*4.703,4.289,-2.931,1.9,.127,.123)
      box('oak',s*4.695,3.972,-2.931,.123,.791,.125)
      box('trim',s*5.605,4.289,-2.092,.131,.127,1.699)
      for(const x of [3.805,5.601]) box('oak',s*x,3.936,-1.343,.155,1.013,.157)
      box('oak',s*5.606,1.741,-1.34,.192,3.482,.191)
      for(const z of [-2.875,-1.45]) {
        beam('oak',s*3.812,3.366,s*2.013,5.151,z,.215,.168)
        beam('trim',s*3.813,4.285,s*2.026,6.037,z,.122,.122)
        box('oak',s*2.045,5.599,z,.165,1.181,.17)
        box('oak',s*2.941,4.701,z,.133,1.047,.132)
      }
      for(let j=0;j<8;j++) box('plank',s*(3.615-.211*j),3.792+.212*j,-2.143,.274,.142,1.766)
      beam('oak',s*3.709,3.23,s*2.103,4.794,-2.888,.182,.18)
    }
    box('oak',0,5.109,-2.896,4.346,.255,.211)
    box('plank',0,5.314,-2.023,4.25,.186,2.038)
    box('trim',0,6.049,-2.892,4.204,.125,.136)
    for(let j=-2;j<=2;j++) box('oak',.675*j,5.732,-2.894,.123,.872,.124)

    const lamps=[]
    function lamp(x,y,z) {
      lamps.push([x,y,z])
      post('iron',x,z,[[y+.219,.419],[y+.294,.436],[y+.489,.092],[y+.544,.058]],4)
      ring('bronze',x,y+.594,z,.091,.028,8)
      post('brass',x,z,[[y+.21,.411],[y+.252,.428]],4)
      post('lamp',x,z,[[y-.225,.24],[y+.223,.341]],4)
      post('iron',x,z,[[y-.393,.049],[y-.278,.292],[y-.211,.282]],4)
      for(const s of sides) for(const t of sides)
        sweep('iron',[[-.227,.163],[.23,.245]].map(([h,r])=>
          rect(x+s*r,-z+t*r,.061,.061).map(([X,Z])=>[X,y+h,-Z])))
    }
    for(const s of sides){
      const x=s*4.283
      box('oak',x,3.728,1.306,.251,.782,.868)
      box('trim',x,3.993,1.923,.186,.189,1.568)
      turn=PI/2
      beam('oak',-1.529,3.412,-2.097,3.973,x,.129,.142)
      turn=0
      box('iron',x,3.991,2.551,.217,.218,.142)
      lamp(x,3.313,2.551)
    }
    box('oak',-5.589,4.979,-2.926,.204,1.413,.194)
    box('trim',-5.564,5.571,-3.315,.163,.152,1.044)
    lamp(-5.564,4.907,-3.647)

    // Wind bends the cloth at the pole and lifts the two tails.
    function banner(x,y,z,w,h) {
      post('trim',x,z,[[y-1.518,.067],[y+.538,.054]],6)
      post('brass',x,z,[[y+.478,.121],[y+.59,.121],[y+.813,.018]],6)
      for(const s of sides) {
        sweep('emerald',range(9,i=>rect(.25*s,0,.5,.046).map(([v,d])=>{
          const t=i===8?.805+.39*abs(v):i/9
          return [x+w*t,y+h*v+.121*sin(t*6.7+.37)+.051*t,z+d+.164*sin(t*8.5)]
        })))
        post('gold',x,z,[[y+s*h*.48,.082],[y+s*h*.48+.077,.082]],6)
      }
    }
    banner(-5.535,6.065,.344,1.278,.637)
    banner(-3.083,7.207,.497,1.996,.761)

    // Fan small clumps of grass out of the lower mortar joints.
    for(const [x,y,z] of [[-5.205,0,1.09],[-4.306,0,1.071],[-3.61,0,1.203],
        [3.802,0,1.433],[4.94,0,1.49],[5.472,0,1.077],[-5.002,0,-1.092],[3.632,0,-1.155]]){
      for(let i=-3;i<=3;i++) {
        const h=.193+.26*hash(serial), dx=.094*i, dz=(hash(serial+2)-.5)*.22
        sweep('grass',[[0,0,.052],[.641,.421,.046],[1,1,.006]].map(([t,k,r])=>
          range(3,j=>[x+dx*(.25+k)+r*sin(j*2*PI/3),y+h*t*(1-abs(dx)),z+k*dz+r*cos(j*2*PI/3)])))
      }
    }
    box('mortar',-4.641,3.951,0,2.197,.914,1.72)
    box('mortar',0,5.772,0,7.774,.232,2.191)
    if(!options) {
      const mesh=K.sceneMeshes.create({id:'town-gatehouse',positions:points.flat(),indices:faces.flat(),
        uvs:points.flatMap(()=>[0,0]),materials:Object.entries(palette).map(([id,[r,g,b]])=>({id,color:r*65536+g*256+b})),
        faceMaterials:paint.map(p=>Object.keys(palette).indexOf(p.tag))})
      return B.finish({meshes:[mesh],cam:{target:[0,4.35,0],dist:25,pitch:.14,yaw:-.52}})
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
    if(!density) throw new Error('UV charts exceed the South Gatehouse atlas')
    const bounds=points.map(p=>p[0])
    if(faces.length>11000 || points.some(p=>p[1]<0) || abs(max(...bounds)+min(...bounds))>.001)
      throw new Error('Check triangle count, ground plane and passage center')
    // Clip the projected triangles at head height to test the full Z passage.
    for(const face of faces) {
      const xs=[]
      face.forEach((id,i)=>{
        const [x,y]=points[id], [X,Y]=points[face[(i+1)%3]]
        if(y<=4) xs.push(x)
        if((y-4)*(Y-4)<0) xs.push(x+(X-x)*(4-y)/(Y-y))
      })
      if(min(...xs)<2.5 && max(...xs)>-2.5) throw new Error('Blocked gatehouse passage')
    }
    const mesh=K.model.fromSculpt(S,{name:'South Gatehouse',topology:{points,faces},fur:false,targetTriangles:options.targetTriangles})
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
      const theta=Math.atan2(x-tx,z-tz)/(2*PI)+.5
      if(tag==='stone'||tag==='limestone'||tag==='drum'){
        const drum=tag==='drum',pale=tag==='limestone'
        const row=floor((y-.5)/.389), joint=theta*10+(row%2?.51:0)+mottled*.07
        const seam=drum?clamp(1-abs(joint-Math.round(joint))*16):0
        const tone=drum?hash(47*row+floor(joint))-.5:variation
        const lip=drum?min(abs(joint-Math.round(joint))*.74,D):edge
        const wear=clamp(1-abs(lip-.049+.031*grain)*21)
        const moss=N(x*3.7,4.7*y,z*3.7)+.45*mottled+.26*grain+.41*max(0,.91-y)
          +.14*clamp(1-lip*11)+.17*n[1]-.026*y
        rgb=mix([105,116,126],[188,175,151],(pale?.788:.482)+tone*.563+wash*.5)
        rgb=mix(rgb,[108,132,51],clamp((moss-.204)*5.4))
        const bevel=min(w,h)<.127
        light=(.973+.166*stroke+.212*mottled+.12*grain+.14*wear)*(1-.622*seam)
        if(bevel) light*=.745+.195*n[1]
        else if(!drum) light*=1-.253*clamp(1-edge*18)
        if(y>5&&y<5.66) light*=1-.31*clamp((y-5.28)*3)
        if(abs(x)<2.97&&abs(z)<1.155) light*=.642+.358*clamp(abs(z)*.85)
        du+=.124*mottled+.36*seam*Math.sign(joint-Math.round(joint))
        dv+=.16*wash
      } else if(tag==='grass'){
        rgb=mix([57,87,35],[195,206,77],y*3.23+variation*.31)
      } else if(tag==='clay'){
        const row=clamp((y-7.059)/1.541)*7,k=floor(row)
        const tile=theta*max(6,24-k*3)+k*.5
        const joint=abs(tile-Math.round(tile)),seam=clamp(1-joint*11)
        const toe=clamp(1-(row-k)*6-joint*.36)
        const tone=hash(41*k+floor(tile))
        rgb=mix([166,63,40],[239,131,72],tone*.79+.14+wash*.25)
        light=(.91+.09*grain+.197*mottled+.114*stroke)*(1-.6*seam+.28*toe-.42*(row-k)**4)
        if(n[1]<0) light*=.52
        du+=.48*seam*Math.sign(tile-Math.round(tile))
        dv+=.35*toe
      } else if(tag==='emerald'&&x<-.9){
        const small=x< -3.26, t=small?(x+5.535)/1.278:(x+3.083)/1.996
        const v=abs(y-(small?6.065:7.207)-.121*sin(t*6.7+.37)-.051*t)/(small?.637:.761)
        const star=abs(t-.28)*2.08+v
        const trim=max(v-.39,.049-t,t-.757-.39*v,.293-star)
        rgb=mix(rgb,palette.gold,clamp(.5+trim*46))
        light=.933+.131*sin(t*10)+.124*stroke+.091*grain
      } else if(tag==='lamp'){
        const hot=clamp(1-hypot(a/w-.5,b/h-.49)*1.25)
        rgb=mix([255,139,31],[255,251,175],hot)
        emission=[1.84,.637,.084].map(c=>c*(.46+.65*hot))
        roughness=.287
      } else if(['brass','iron','bronze','gold'].includes(tag)){
        metallic=tag==='iron'?.56:.399
        roughness=.344+.11*grain
        light=1.06+.19*wash+.128*grain+.16*clamp(1-edge*32)
      } else if(['oak','trim','plank','deep'].includes(tag)){
        const plank=tag==='plank',along=w>h
        const long=along?a:b,cross=along?b:a
        const warp=cross+.013*sin(long*6+cross*17)+.019*wash
        const grain=N(warp*44,long*2.7,key), vein=N(16*warp,1.7*long,key)
        const seam=plank?clamp(1-abs(sin(PI*warp/.293))*3.48):0
        light=(.988+.216*variation+.395*grain+.306*vein+.115*wash+.23*clamp(1-edge*27))*(1-.321*seam)
        if(plank&&z>1.15) {
          const strap=min(abs(y-.38),abs(y-1.259),abs(y-3.277))
          light*=(1-.441*clamp(1-A*23))*(1-.371*clamp((.212-strap)*10))
          rgb=[146,83,42]
        }
        du+=.188*grain+.28*clamp(1-A*31)*(a<w/2?-1:1)
        dv+=.181*vein+.24*clamp(1-D*31)*(b<h/2?-1:1)
      }
      let shade=0,halo=0
      for(const box of near) {
        const d=max(0,abs(x-box.p[0])-box.r[0],abs(y-box.p[1])-box.r[1],abs(z-box.p[2])-box.r[2])
        shade=max(shade,.44/(1+10*d))
      }
      for(const [X,Y,Z] of lamps) halo=max(halo,1-hypot(x-X,y-Y,z-Z)*.625)
      const ao=(1-shade)*(.653+.347*clamp(y*1.35))*(.938+.097*n[1])
      if(tag==='iron'||tag==='bronze') halo*=.43
      if(halo>0&&!emission) emission=[.416,.126,.012].map(c=>c*halo**2)
      const color=rgb.map((c,i)=>clamp((c*light*ao+halo**1.75*[163,79,17][i])/255)**2.2)
      return {color,metallic,roughness,emission,normal:V.norm(V.mad(V.mad(n,u,du),v,dv))}
    }
    return mesh
  }
  return {id:'town-gatehouse',name:'South Gatehouse',seed:73,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
