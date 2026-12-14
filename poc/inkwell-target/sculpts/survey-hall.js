module.exports = ({makeBuilder, makeSculpt, KIT: K}) => {
  const {sin,cos,PI,min,max,abs,hypot,floor} = Math
  const V=K.V, sides=[-1,1], clamp=t=>min(1,max(0,t))
  const mix=(a,b,t)=>a.map((v,i)=>v+clamp(t)*(b[i]-v))
  const hash=i=>{const h=sin(127.1*i+45.2)*43758.5453; return h-floor(h)}
  const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
  const palette={
    oak:[108,61,40], trim:[141,83,48], deep:[69,38,30], plank:[146,91,55],
    clay:[191,85,53], ridge:[209,108,66], plaster:[246,216,168], mortar:[67,61,52],
    stone:[145,146,126], brass:[239,174,72], bronze:[144,86,37], iron:[62,43,38],
    glass:[255,175,72], lamp:[255,211,115], paper:[239,201,139], bark:[82,46,28], cut:[196,134,77]
  }

  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B))
    S.box([0,2,0],[2,2,2],{r:[1,2,3]})
    const points=[], faces=[], paint=[], charts=[], shadows=[]
    let turn=0, serial=seed
    const rotate=([x,y,z],a)=>[x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a)]
    const vertex=p=>points.push(rotate(p,turn))-1
    // Give each broad face its own grain direction. Reserve more texels for the roof and masonry.
    function panel(tag,ids) {
      const pts=ids.map(i=>points[i]), origin=pts[0]
      const u=V.norm(V.sub(pts[1],origin)), n=V.norm(V.cross(u,V.sub(pts.at(-1),origin))), v=V.cross(n,u)
      const xy=pts.map(p=>[V.dot(V.sub(p,origin),u),V.dot(V.sub(p,origin),v)])
      const bounds=xy[0].map((_,i)=>xy.map(p=>p[i]))
      const lo=bounds.map(a=>min(...a)), [w,h]=bounds.map((a,i)=>max(...a)-lo[i])
      const region={tag,origin,u,v,lo,w,h,key:serial}
      const scale=({plaster:1.25,clay:1.65,stone:1.6,mortar:.2,glass:1.55,plank:1.25}[tag]||1)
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
      if(max(w,h,d)>.27 && !['plaster','mortar','glass'].includes(tag))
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

    // Each exposed foundation stone has a recessed back and a hand-cut front bevel.
    function course(a,b,z,y,height,count,row) {
      let left=a
      for(let i=0;i<count;i++){
        const right=i===count-1?b:a+(b-a)*(i+1+(row%2?.21:-.21)+.23*(hash(serial)-.5))/count
        const x=(left+right)/2,w=right-left-.006, h=height-.007
        const d=z+.018*hash(serial+4), c=y+height/2
        sweep('stone',[[0,z-.158],[0,d-.05],[.043,d]].map(([cut,Z])=>
          rect(x,c,w-2*cut,h-2*cut).map(([X,Y],j)=>[X+.024*(hash(serial+j)-.5),
            Y<.01?0:Y+.023*(hash(serial+j+9)-.5),Z])),(_,i)=>i===1?'mortar':'stone',['mortar','stone'])
        left=right
      }
    }
    box('mortar',0,.526,0,4.08,1.052,4.24)
    box('mortar',0,.29,2.69,4.08,.58,1.26)
    for(const s of sides) {
      turn=s*PI/2
      for(let i=0;i<4;i++) course(i<2&&s>0?-3.34:-2.14,i<2&&s<0?3.34:2.14,2.115,i*.265,.265,i<2?11:9,i)
      turn=s<0?PI:0
      for(let i=0;i<(s<0?4:2);i++) course(-2.08,2.08,s<0?2.20:3.395,i*.27,.27,8,i)
    }
    turn=0
    box('plaster',0,2,0,3.99,2.01,4.16)
    const square=(x,z,y,w,d=w)=>rect(x,-z,w,d).map(([X,Z])=>[X,y,-Z])
    const pitch=t=>[6.56-3.32*t+.73*t*t,2.615*t]
    sweep('plaster',[square(0,0,3.04,4.26,4.38),...range(5,i=>{
      const [y,x]=pitch(.815-i*.202)
      return square(0,0,y-.163,x*2,4.38)
    })])
    for(const s of sides) {
      for(const t of sides) {
        box('oak',2*s,2.02,2.085*t,.245,2.18,.245)
        box('oak',2.13*s,3.56,2.18*t,.205,1.1,.19)
      }
    }
    for(let wall=0;wall<4;wall++) {
      turn=wall*PI/2
      const side=wall%2, z=side?2.14:2.2
      box('oak',0,3.02,z,side?4.58:4.49,.235,.235)
      box('trim',0,3.146,z+.02,side?4.6:4.5,.048,.24)
      box('oak',0,4.016,z,side?4.64:4.49,.176,.2)
      if(wall) box('oak',0,1.08,z-.12,4.19,.13,.175)
      for(const s of sides){
        brace(s*2.07,3.99,z,-s,.74)
        if(!side) {
          box('oak',s*.82,4.11,z,.147,1.96,.148)
          brace(s*.82,4.89,z,s,.65)
          beam('oak',s*.97,4.98,0,6.3,z,.18,.17)
        }
      }
      if(!side) {
        box('oak',0,5.69,z,.169,1.24,.17)
        box('oak',0,5.095,z,2.06,.145,.19)
      } else {
        for(const x of [-.92,.92]) box('oak',x,3.56,z,.143,.91,.165)
        for(let j=-3;j<=3;j++) box('oak',j*.53,2.865,z-.04,.145,.24,.32)
      }
    }

    // Shingle courses have a folded nose. Offset each joint and lift the verge ends.
    function roof(x,half,profile,rows,tiles,lift=0) {
      for(let i=0;i<rows;i++) {
        const [y,z]=profile(i/rows),[Y,Z]=profile((i+1)/rows)
        const count=tiles+i%2
        const strips=range(count+1,j=>{
          const t=j===0?0:j===count?1:(j-(i%2)*.5+.13*(hash(j+serial)-.5))/tiles
          const u=x+half*(2*t-1), rise=lift*(2*t-1)**4
          const h=Y+rise+.042*(hash(j+serial*7)-.5), d=Z+.034*(hash(j+serial*11)-.5)
          return [[u,y+rise-.038,z-.066],[u,h+.023,d-.032],[u,h-.016,d],[u,h-.113,d-.021]]
        })
        sweep('clay',strips,j=>j===3?'deep':'clay')
      }
    }
    turn=0
    sweep('deep',range(9,i=>{
      const [y,x]=pitch(abs(i-4)/4)
      return rect(y-.169,0,.147,4.94).map(([Y,z])=>[i<4?-x:x,Y,z])
    }))
    for(const s of sides) {
      turn=s*PI/2
      roof(0,2.55,pitch,12,13,.083)
      box('oak',0,3.875,2.535,5.1,.156,.175)
      for(let i=0;i<4;i++) {
        const [y,z]=pitch(i/4),[Y,Z]=pitch((i+1)/4)
        for(const t of sides){
          turn=t>0?0:PI
          beam('oak',s*t*z,y-.112,s*t*Z,Y-.112,2.453,.22,.193)
          beam('trim',s*t*z,y-.061,s*t*Z,Y-.061,2.547,.058,.055)
        }
      }
    }
    turn=0
    for(let i=-6;i<=6;i++)
      cast('ridge',[[-.14,6.458],[.14,6.458],[.103,6.607],[0,6.665],[-.103,6.607]]
        .map(([x,y])=>[x,y+.081*(i/6)**4]),i*.398,.403)

    // The flue narrows above the hearth and passes through the east eave.
    for(let j=0;j<32;j++) {
      const y=j*.221, w=(j<8?1.034:j===8?.88:.708)+.036*hash(j)
      const d=w+.12, x=2.072
      sweep('stone',[[0,.067],[.034,0],[.182,.008],[.223,.072]].map(([dy,b])=>
        square(x,-1.025,y+dy,d-b,w-b)),()=> 'stone',['mortar','mortar'])
    }
    box('stone',2.072,7.128,-1.025,.982,.214,.883)
    for(const s of sides) for(const t of sides) box('deep',2.072+s*.277,7.324,-1.025+t*.263,.074,.238,.074)
    sweep('iron',[square(2.072,-1.025,7.4,.96,.9),square(2.072,-1.025,7.62,.12,.11)])

    // Open belfry and stepped hip cap.
    const tower=1.216
    box('plank',0,6.554,tower,.826,.94,.826)
    box('trim',0,7.016,tower,.964,.104,.964)
    for(const s of sides) for(const t of sides) box('oak',s*.354,7.267,tower+t*.354,.127,.562,.127)
    box('deep',0,7.516,tower,1.034,.12,1.034)
    for(let i=0;i<4;i++) {
      const y=7.535+i*.126,w=1.17-i*.258
      sweep('clay',[square(0,tower,y,w),square(0,tower,y+.151,w-.338)])
    }
    post('bronze',0,tower,[[7.99,.124],[8.119,.056],[8.136,.095],[8.18,.043],[8.54,.029]])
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
    turn=-.32
    compass(-tower*sin(turn),8.496,tower*cos(turn),.268)

    function window(x,y,z,w,h,shutters=true) {
      box('deep',x,y,z,w+.15,h+.151,.14)
      box('glass',x,y,z+.075,w,h,.042)
      box('oak',x,y-h/2-.071,z+.034,w+.27,.098,.227)
      if(shutters) for(const s of sides) {
        const X=x+s*(w*.5+.235)
        box('plank',X,y,z+.009,.321,h+.09,.14)
        for(const t of sides) box('trim',X,y+t*h*.39,z+.089,.352,.076,.071)
        beam('oak',X-s*.126,y-.314,X+s*.126,y+.314,z+.086,.053,.046)
      }
    }
    turn=PI/2
    window(-.866,1.883,2.039,.58,.824)
    turn=-PI/2
    for(const x of [-.832,.857]) window(x,1.883,2.039,.546,.829)
    box('plaster',.2,4.882,1.88,1.054,.772,.916)
    cast('plaster',[[-.347,5.232],[.747,5.232],[.2,5.775]],1.865,.956)
    for(const s of sides) {
      box('oak',.2+s*.49,4.872,2.33,.115,.782,.128)
      beam('oak',.2,5.734,.2+s*.683,5.12,2.422,.137,.17)
    }
    sweep('clay',[-1,0,1].map(s=>rect(5.832-abs(s)*.647,1.87,.137,1.327)
      .map(([y,z])=>[.2+s*.706,y,z])))
    window(.2,4.913,2.345,.403,.63,false)
    turn=PI
    window(0,4.536,2.224,.566,.75)
    turn=0
    for(let i=-1;i<=1;i++) window(i*.501,4.589,2.351,.369,.784,false)
    box('oak',0,4.112,2.364,1.793,.14,.585)
    for(const s of sides) box('oak',s*.538,3.889,2.39,.17,.373,.326)

    function awning(x,y,z,w,depth,drop,rows,tiles) {
      roof(x,w/2,t=>[y-t*drop,z+t*depth],rows,tiles)
      box('oak',x,y-drop-.125,z+depth-.062,w,.127,.149)
      for(const s of sides) {
        const a=turn
        turn+=PI/2
        beam('oak',-z,y-.142,-z-depth,y-drop-.142,x+s*(w/2-.082),.175,.141)
        turn=a
      }
    }
    awning(0,5.332,2.119,1.967,.603,.204,2,5)
    awning(0,3.57,2.125,4.776,1.508,.607,4,11)
    box('oak',0,.863,2.119,4.019,.363,.09)
    box('plank',0,.601,2.721,4.352,.202,1.499)
    for(const s of sides) {
      box('oak',s*2.034,1.847,3.316,.177,2.403,.18)
      brace(s*2.034,2.862,3.316,-s,.484)
      box('trim',s*1.442,1.316,3.325,1.318,.117,.145)
      box('oak',s*.831,1.001,3.325,.15,.826,.151)
      for(let j=0;j<3;j++) box('trim',s*(1.13+j*.299),.995,3.325,.082,.617,.083)
      box('trim',s*2.034,1.313,2.724,.142,.113,1.244)
      for(let j=0;j<3;j++) box('oak',s*2.032,1.009,2.417+j*.295,.083,.617,.081)
      turn=PI/2
      beam('trim',-3.32,1.303,-4.132,.691,s*.831,.133,.143)
      box('oak',-4.125,.37,s*.831,.164,.74,.153)
      turn=0
    }
    for(let i=0;i<4;i++) {
      const h=.145*(4-i)
      box('plank',0,h/2,3.524+i*.186,1.69,h,.212)
      box('trim',0,h,3.533+i*.186,1.739,.061,.235)
    }
    // Arched oak door, inset brass rose and carved shop board.
    function arch(tag,r,z) {
      r*=1.088
      cast(tag,[[-r,.692],[r,.692],...range(11,i=>[r*cos(i*PI/10),1.957+r*sin(i*PI/10)])],z,.107)
    }
    arch('deep',.666,2.132)
    arch('trim',.609,2.185)
    arch('deep',.536,2.221)
    arch('plank',.49,2.237)
    compass(0,1.91,2.329,.265)
    box('bronze',.383,1.449,2.317,.094,.253,.06)
    post('brass',.383,2.37,[[1.382,.029],[1.459,.081],[1.524,.026]],6)
    const board=[[-.714,2.989],[.714,2.989],[.763,3.52],[.509,3.632],[.18,3.731],[-.18,3.731],[-.509,3.632],[-.763,3.52]]
    cast('deep',board,3.509,.138)
    cast('trim',board.map(([x,y])=>[.931*x,3.36+.85*(y-3.36)]),3.568,.093)
    compass(0,3.363,3.649,.308)
    box('iron',.955,2.526,2.289,.065,.077,.502)
    post('iron',.955,2.482,[[2.287,.176],[2.35,.187],[2.472,.05],[2.542,.046]],4)
    post('lamp',.955,2.482,[[2.043,.108],[2.299,.159]],4)
    post('bronze',.955,2.482,[[1.954,.033],[2.023,.121],[2.073,.129]],4)
    for(const s of sides) for(const t of sides)
      box('iron',.955+.082*s,2.172,2.482+.082*t,.024,.269,.024)


    turn=PI
    awning(-1.217,1.613,2.086,1.66,1.015,.293,3,4)
    awning(.863,2.588,2.073,2.361,1.265,.417,3,6)
    for(const [x,y,z] of [[-1.913,1.239,2.971],[-.515,1.239,2.971],[-.158,2.079,3.192],[1.882,2.079,3.192]])
      box('oak',x,y/2,z,.132,y,.138)
    for(let j=0;j<4;j++) for(let i=0;i<5-j%2;i++){
      const x=-1.736+i*.246+j%2*.123,y=.136+j*.224
      const end=3.022+hash(serial)*.122
      const log=(z,r)=>range(6,k=>[x+r*cos(k*PI/3+.21),y+r*sin(k*PI/3+.21),z])
      sweep('bark',[log(2.105,.136),log(end,.142)],()=> 'bark',['bark','cut'])
    }
    function crate(x,y,z,w) {
      box('plank',x,y+w/2,z,w,w,w)
      for(const s of sides) {
        box('trim',x,y+w/2+s*(w/2-.047),z,w+.043,.086,w+.057)
        box('trim',x+s*(w/2-.043),y+w/2,z+w/2,.081,w-.079,.071)
      }
      beam('trim',x-w*.393,y+w*.115,x+w*.393,y+w*.885,z+w/2+.013,.094,.055)
    }
    crate(.33,0,2.923,.706)
    crate(1.1,0,2.693,.746)
    crate(1.013,.779,2.663,.561)
    turn=0
    post('plank',1.294,2.5,[[.693,.25],[1.017,.301],[1.29,.252]],6)
    for(const y of [.793,1.193]) post('iron',1.294,2.5,[[y,.293],[y+.057,.291]],6)
    for(const s of sides) post('paper',1.304+s*.107,2.507,[[1.256,.078],[1.622+s*.103,.078]],6)
    turn=PI/2
    for(const s of sides) beam('trim',-2.633+s*.237,.698,-2.633,1.441,-1.245,.068,.065)
    cast('bronze',rect(-2.639,1.498,.552,.129).map(([x,y])=>[x,y+.36*(x+2.639)]),-1.245,.135)
    box('brass',-2.385,1.588,-1.245,.099,.203,.184)
    turn=0


    if(!options) {
      const mesh=K.sceneMeshes.create({id:'survey-hall',positions:points.flat(),indices:faces.flat(),
        uvs:points.flatMap(()=>[0,0]),materials:Object.entries(palette).map(([id,[r,g,b]])=>({id,color:r*65536+g*256+b})),
        faceMaterials:paint.map(p=>Object.keys(palette).indexOf(p.tag))})
      return B.finish({meshes:[mesh],cam:{target:[0,4.35,0],dist:19,pitch:.14,yaw:-.52}})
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
    if(!density) throw new Error('UV charts exceed the Survey Hall atlas')
    if(faces.length>12000 || points.some(p=>p[1]<0)) throw new Error('Check Survey Hall triangle count and ground plane')
    const mesh=K.model.fromSculpt(S,{name:'Survey Hall',topology:{points,faces},fur:false,targetTriangles:options.targetTriangles})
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
      if(tag==='clay'||tag==='ridge') {
        const dormer=x< -1.18 && y>5.11 && y<5.93 && abs(z-.2)<.72 && w>.72
        const tile=tag==='clay'&&w<.65&&abs(u[1])<.3
        const shingle=abs((a+.123*(floor(b/.307+.5)%2))%.246-.123)
        const joint=dormer?min(shingle,abs(b%.307-.153)):tile?A:abs(((a+.007)%.292)-.146)
        const seam=clamp(1-joint*28)
        const rim=clamp(1-abs(joint-.049)*36)
        const toe=clamp(1-D*25)
        const blot=N(x*2.4,y*2.8,z*2.4)+.29*mottled+.16*grain
        const moss=clamp((blot-.155)*5.5)*clamp(.64+toe+.5*seam)
        rgb=mix(rgb,[120,119,49],moss*.83)
        const tone=hash(floor(13*origin[0])+floor(origin[2]*19)+key*13)
        light=(.827+.254*tone+.19*wash+.18*stroke+.11*grain+.16*mottled)*
          (1-.604*seam+.13*rim+.12*toe)*(.73+.27*clamp(h*6))*(.56+.44*clamp(b*9+.06))
        if(h<.1) light=.683+.12*variation+.18*stroke-.25*seam
        du+=(a<w/2?-1:1)*.42*seam
        dv+=.32*toe
      } else if(tag==='stone') {
        const flue=x>1.36&&z<-.47&&y<7.05&&w>.54
        const joint=flue?abs(a-w*(.5+(key%2?.119:-.119)+variation*.209)+mottled*.029):1
        const seam=clamp(1-joint*26)
        const corner=clamp(1-(max(0,A)+max(0,D))*13)
        const wear=clamp(1-abs(edge-.033+.015*grain)*23)
        const patina=N(x*4.2,y*5,z*4.2)+.43*mottled+.24*grain+.28*max(0,.6-y)
        rgb=mix([91,100,106],[165,154,129],.58+variation*.67+wash*.45)
        rgb=mix(rgb,[97,110,54],clamp((patina-.191)*5.5))
        light=(.98+.17*stroke+.22*mottled+.16*grain+.106*wear)*(1-seam*.52)*(1-.47*corner)
        if(h<.092||w<.095) light*=.73+.139*n[1]
        du+=.22*mottled+.39*seam
        dv+=.19*wash
      } else if(tag==='plaster') {
        const stain=N(x*5,y*1.7,z*5)+.28*mottled
        rgb=mix([215,169,117],[255,237,196],.71+.42*stain+.48*wash)
        const eave=clamp((y-2.33)*1.59)*clamp((3.1-y)*9)
        const valley=x< -1.1&&abs(z-.2)<.6&&y>4.3?clamp((5.35-y)*1.3):0
        light=(1+.09*stroke+.04*grain+.059*mottled)*(1-.22*eave-.38*valley)
      } else if(tag==='glass'||tag==='lamp') {
        const lamp=tag==='lamp', bay=z>2.35&&y>4
        const U=a/w-.5, T=b/h-.5
        const bar=bay?abs(abs(U)-abs(((T+1.25)% .5)-.25)*1.85)*.24:
          min(abs(U)*w,abs(abs(T)-1/6)*h)
        const glow=lamp?1:clamp((bar-(bay?.002:.018))*100)*clamp(edge*23)
        const hot=glow*(1-.85*hypot(U,T))
        rgb=mix([83,42,22],rgb,glow)
        emission=[1.21,.451,.072].map(c=>c*hot*(lamp?1.65:1))
        roughness=.372
      } else if(tag==='brass'||tag==='bronze'||tag==='iron') {
        metallic=tag==='iron'?.51:.45
        roughness=.391+grain*.14
        light=1.043+.23*wash+.18*grain+.128*clamp(1-edge*38)
      } else if(tag==='cut') {
        light=.92+.14*sin(110*hypot(a-w/2,b-h/2)+wash)+.21*grain
      } else {
        const plank=tag==='plank'
        const alongU=plank?abs(v[1])<abs(u[1])||abs(n[1])>.9:w>h
        const long=alongU?a:b, cross=alongU?b:a
        const warp=cross+.009*sin(13*long+23*cross)+.016*wash
        const fiber=N(warp*55,long*3,key), vein=N(19*warp,2*long,key)
        const seam=plank?clamp(1-abs(sin(PI*warp/.172))*3.9):0
        const wear=clamp(1-edge*32)
        light=(.984+.19*variation+.38*fiber+.29*vein+.16*wash+.15*grain+.195*wear)*(1-.44*seam)
        if(plank&&z>2.27&&z<2.32) light*=.79
        if(plank&&y>6) light*=.84
        du+=.16*fiber+.24*clamp(1-A*31)*(a<w/2?-1:1)
        dv+=.19*vein+.24*clamp(1-D*31)*(b<h/2?-1:1)
      }
      let shade=0
      for(const box of near) {
        const d=max(0,abs(x-box.p[0])-box.r[0],abs(y-box.p[1])-box.r[1],abs(z-box.p[2])-box.r[2])
        shade=max(shade,.42/(1+12*d))
      }
      const halo=clamp(1-hypot(x-.955,y-2.16,z-2.357)*1.343)
      const shelter=z>2&&y<3?1-.235*clamp((3.5-z)*1.4)*clamp(y*1.5):1
      const ao=shelter*(1-shade)*(.74+.26*clamp(y*3.3))*(.93+.094*n[1])
      if(halo>0&&!emission) emission=[.217,.076,.011].map(c=>c*halo**2)
      const color=rgb.map((c,i)=>clamp((c*light*ao+halo**1.7*[143,63,13][i])/255)**2.2)
      return {color,metallic,roughness,emission,normal:V.norm(V.mad(V.mad(n,u,du),v,dv))}
    }
    return mesh
  }
  return {id:'survey-hall',name:'Survey Hall',seed:43,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
