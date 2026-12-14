module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const {min,max,abs,sin,floor}=Math, V=K.V
  const id='town-wall-segment', name='Beacon Town Wall Segment'
  const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
  const clamp=t=>min(1,max(0,t))
  const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*clamp(t))
  const palette={stone:[182,165,143],lime:[220,199,163],oak:[127,76,44],post:[110,63,37],deck:[143,89,55]}

  function build(seed,options) {
    const B=makeBuilder(seed), points=[], faces=[], paint=[], light=[]
    const rand=i=>{const h=sin(127.1*i+seed)*43758.5453; return h-floor(h)}
    const vertex=(p,l=1)=>{light.push(l); return points.push(p)-1}
    const tri=(m,a,b,c)=>{faces.push([a,b,c]); paint.push(m)}
    const quad=(m,a,b,c,d)=>{tri(m,a,b,c); tri(m,a,c,d)}
    function cap(m,q) {
      for(let i=1;i<q.length-1;i++) tri(m,q[0],q[i],q[i+1])
    }
    function join(m,a,b) {
      a.forEach((p,i)=>{
        const j=(i+1)%a.length
        quad(m,p,a[j],b[j],b[i])
      })
      return b
    }
    const rect=(x,y,z,w,d,cut,l)=>[
      [-w+cut,d],[w-cut,d],[w,d-cut],[w,-d+cut],
      [w-cut,-d],[-w+cut,-d],[-w,-d+cut],[-w,d-cut]
    ].map(([u,v])=>vertex([x+u,y,z+v],l))

    // Join each square socket to the four broad faces and four cut corners.
    function shoulder(m,q,r,flip=false) {
      for(let i=0;i<4;i++) {
        const [a,b,c,d,e]=[q[i],q[(i+1)%4],r[2*i+1],r[2*i],r[(2*i+7)%8]]
        cap(m,flip?[a,e,d,c,b]:[a,b,c,d,e])
      }
    }
    function corbel(q,x) {
      const m={tag:'lime',key:faces.length}
      for(const [z,w,lo,hi,l] of [[.59,.143,3.001,3.291,.67],[.66,.159,3.021,3.32,.81],
        [.769,.171,3.202,3.345,.91],[.791,.148,3.239,3.339,1]]) {
        q=join(m,q,[[-w,lo],[w,lo],[w,hi],[-w,hi]].map(([u,y])=>vertex([x+u,y,z],l)))
      }
      cap(m,q)
    }

    // The courses share a recessed perimeter, including where the joints change position.
    const grid=new Map()
    function seam(x,y,z) {
      const k=[x,y,z].map(v=>v.toFixed(6)).join(',')
      if(!grid.has(k)) grid.set(k,vertex([x,y,z],y===0?1:.52))
      return grid.get(k)
    }
    const merlons=[-2.12,-1.62,-1.185,-.685,-.25,.25,.685,1.185,1.62,2.12]
    const posts=[-1.94,-.66,.66,1.94]
    const railCuts=[-2.12,...posts.flatMap(x=>[x-.097,x+.097]),2.12]
    const planks=[.16,-.068,-.296,-.524,-.752]
    const heights=[0,.59,.979,1.37,1.76,2.15,2.54,2.93,3.33,3.74,4.09]
    const rows=range(10,i=>{
      const foot=i===0, coping=i===8, parapet=i===9
      const w=foot||coping?2.2:parapet?2.12:2.105
      const front=foot?.684:coping?.823:parapet?.719:.565
      const back=foot||coping?-.76:parapet?.16:-.659
      const cuts=(n,k)=>range(n+1,j=>j===0||j===n?j/n:
        (j+(i%2?.27:-.23)+.47*(rand(k+j)-.5))/n)
      const xs=parapet?merlons.map(x=>(x+w)/(2*w)):foot||coping?range(7,j=>j/6):
        i===7?[0,.093,.256,.419,.581,.744,.907,1]:cuts(7,19*i)
      const zs=parapet?[0,1]:cuts(i%2?3:2,31*i)
      return {w,front,back,cuts:[xs,zs,xs,zs],tag:coping?'lime':'stone'}
    })
    const edge=(row,s,t,inset)=>{
      const {w,front,back}=row, end=t===0||t===1
      const x=(w-(end?inset:0))*(2*t-1), z=front+(back-front)*t+(end?inset*(2*t-1):0)
      return [[x,front-inset],[w-inset,z],[-x,back+inset],[inset-w,front+back-z]][s]
    }
    const rim=(i,s)=>{
      const row=rows[i], prev=rows[i-1]
      if(i===9) return [merlons.map(x=>[x,.719]),[.719,...planks].map(z=>[2.12,z]),
        railCuts.map(x=>[-x,-.752]),[.719,...planks].reverse().map(z=>[-2.12,z])][s]
      const ts=[...new Set([...(row?.cuts[s]||[]),...(prev?.cuts[s]||[])])].sort((a,b)=>a-b)
      const r=i===1||i===8?rows[1]:row||prev
      return ts.map(t=>edge(r,s,t,i===0?.055:i===10?0:.061))
    }
    // Raise small moss cushions directly from the upper bevel, without floating shells.
    const patches=new Set([1,4,102,105,204,304,308,405,406,506,509,611,910])
    function tuft(m,[a,b,c,d]) {
      const ridge=range(4,i=>{
        const t=.15+.21*i+.06*rand(m.key+i)
        const p=mix(mix(points[a],points[b],t),mix(points[d],points[c],t),.41)
        p[2]+=.016+.034*rand(m.key+15*i)
        return vertex(p)
      })
      const [e,f,g,h]=ridge
      cap(m,[a,f,e,d])
      cap(m,[d,e,f,g])
      tri(m,a,b,f)
      tri(m,b,g,f)
      tri(m,c,d,g)
      cap(m,[b,c,h,g])
      tri(m,c,g,h)
    }
    function course(i,s) {
      const row=rows[i], stops=row.cuts[s], lo=heights[i], hi=heights[i+1]
      const wall=i===9, side=s%2, length=side?row.front-row.back:row.w*2
      const blocks=stops.slice(1).map((_,j)=>{
        const key=101*i+21*s+j
        return {tag:row.tag,key,mossY:s===0 && patches.has(key)?hi-.042:null}
      })
      const floorLine=wall?stops.map(t=>edge(row,s,t,0)):rim(i,s)
      const lower=floorLine.map(([x,z])=>seam(x,lo,z))
      const upper=rim(i+1,s).map(([x,z])=>seam(x,hi,z))
      // Each block has two bevels. Unequal cuts and gently tilted beds break up straight rows.
      const rear=s===2
      const layers=[.033,.077,hi-lo-.077,hi-lo-.033].map((h,k)=>{
        const line=[], lip=k===0||k===3
        stops.forEach((t,j)=>{
          const end=j===0||j===blocks.length
          const [x,z]=edge(row,s,t,end?(lip?.046:.023):lip?.054:.064)
          if(rear && lip) {
            if(end) line.push(seam(x,lo+h,z))
            return
          }
          line.push(seam(x,lo+h,z))
          if(j===blocks.length) return
          const key=blocks[j].key, out=.031*(rand(key+923)-.5)
          for(const sign of [1,-1]){
            const a=sign===1?t:stops[j+1], corner=a===0||a===1
            const cut=(lip?.022:.054)+(lip?.019:.057)*rand(key*17+k+sign)+(corner?.036:0)
            const u=a+sign*cut/length
            const [X,Z]=edge(row,s,u,0), d=(lip?.026:0)+(i===8||i===0||wall?0:out)
            const dy=(rand(key*11+sign+3*k)-.5)*(lip||rear?0:.041)
            line.push(vertex([X-[0,1,0,-1][s]*d,lo+h+dy,Z-[1,0,-1,0][s]*d],lip?.86:1))
          }
        })
        return line
      })
      function bed(line,r,top) {
        const axis=side?2:0, dir=s===0||s===3?1:-1
        const pos=v=>dir*points[v][axis]
        let j=0
        for(let p=0;p<r.length-1;p++){
          const m=blocks[floor(p/3)]
          const emit=(a,b,c)=>top?tri(m,c,b,a):tri(m,a,b,c)
          while(j<line.length-1 && (p===r.length-2||pos(line[j])+pos(line[j+1])<pos(r[p])+pos(r[p+1]))){
            emit(line[j],line[j+1],r[p])
            j++
          }
          emit(line[j],r[p+1],r[p])
        }
      }
      if(i===0) for(let j=1;j<lower.length;j++) tri(blocks[0],bottom,lower[j],lower[j-1])
      // The back stones use one bevel. Keep both corner vertices to close the end faces.
      if(rear) {
        lower.push(layers[0][1])
        lower.unshift(layers[0][0])
        upper.push(layers[3][1])
        upper.unshift(layers[3][0])
      }
      bed(lower,layers[rear?1:0],false)
      bed(upper,layers[rear?2:3],true)
      for(let k=rear?1:0;k<(rear?2:3);k++) for(let j=0;j<layers[k].length-1;j++){
        const a=layers[k],b=layers[k+1], block=floor(j/3)
        const q=[a[j],a[j+1],b[j+1],b[j]]
        if(i===7 && s===0 && k===1 && j%3===1 && block>0 && block<6)
          corbel(q,(block-3)*.685)
        else if(k===2 && j%3===1 && blocks[block].mossY) tuft(blocks[block],q)
        else quad(blocks[block],...q)
      }
    }
    const bottom=vertex([0,0,0])
    for(let i=0;i<rows.length;i++) for(let s=0;s<4;s++) course(i,s)

    const cell=(a,b,y,f,r)=>[[a,f],[b,f],[b,r],[a,r]].map(([x,z])=>seam(x,y,z))
    for(let i=0;i<9;i++) {
      const a=merlons[i], b=merlons[i+1], x=(a+b)/2, m={tag:'stone',key:903+i}
      const base=cell(a,b,4.09,.719,.16)
      if(i%2) {cap(m,base); continue}
      let q=rect(x,4.128,.44,.252,.28,.046,.86)
      shoulder(m,base,q)
      for(const [y,w,d,l] of [[4.46,.254,.281,1],[4.51,.228,.253,.6],
        [4.565,.31,.337,1],[4.665,.307,.333,1],[4.7,.273,.301,1.05]]) {
        q=join(y>4.51?{...m,tag:'lime'}:m,q,rect(x,y,.44,w,d,.045,l))
      }
      cap({...m,tag:'lime'},q)
    }

    // The deck, posts and handrail share their sockets. The three openings run through the mesh.
    const sockets=[]
    for(let i=0;i<4;i++) {
      const m={tag:'deck',key:420+i}, f=planks[i], r=planks[i+1]
      const ends=[-2.12,2.12], cuts=i===3?railCuts:ends
      const y=3.798+.012*rand(i)
      const top=[f-.013,r+.013].map(z=>cuts.map(x=>vertex([x,y,z])))
      const edges=[(i?cuts:merlons).map(x=>seam(x,3.74,f)),(i>=2?railCuts:ends).map(x=>seam(x,3.74,r))]
      for(let k=0;k<2;k++) {
        const e=edges[k], t=top[k]
        if(t.length===2) cap(m,k?[t[0],t[1],...e.toReversed()]:[t[1],t[0],...e])
        else for(let j=0;j<9;j++) {
          const [u,v]=k?[j+1,j]:[j,j+1]
          quad(m,e[u],e[v],t[v],t[u])
        }
      }
      for(let j=0;j<cuts.length-1;j++) {
        const q=[top[0][j],top[0][j+1],top[1][j+1],top[1][j]]
        if(j%2) sockets.push(q)
        else cap(m,q)
      }
      for(const [j,u,v] of [[0,1,0],[-1,0,1]]) quad(m,edges[u].at(j),edges[v].at(j),top[v].at(j),top[u].at(j))
    }
    const rail={tag:'oak',key:38}, z=-.638
    const slices=[-2.19,...railCuts,2.19].map(x=>{
      const b=abs(x)>2.15?.026:0, h=.142-b, d=.15-b, c=.031
      return [[-h,d-c],[-h,-d+c],[-h+c,-d],[h-c,-d],[h,-d+c],[h,d-c],[h-c,d],[-h+c,d]]
        .map(([u,v])=>vertex([x,4.497+u,z+v],b?.82:1))
    })
    cap(rail,[...slices[0]].reverse())
    cap(rail,slices.at(-1))
    slices.slice(1).forEach((b,i)=>{
      const a=slices[i]
      for(let j=0;j<8;j++) {
        const k=(j+1)%8
        if(j===0 && i>=2 && i%2===0 && i<=8) {
          const t=i/2-1,x=posts[t],m={tag:'post',key:560+t}
          let q=rect(x,3.84,z,.093,.092,.015,.88)
          shoulder(m,sockets[t],q)
          q=join(m,q,rect(x,4.31,z,.091,.093,.016,.83))
          shoulder(m,[a[0],b[0],b[1],a[1]],q,true)
        } else quad(rail,a[j],a[k],b[k],b[j])
      }
    })

    for(const p of points) {
      const [x,y,z]=p
      if(y>.1 && y<3.29) p[1]+=.016*sin(3*x+5*y+3*z)+.006*sin(6*x-3*y-5*z)
    }
    if(faces.length>5500 || min(...points.map(p=>p[1]))!==0)
      throw new Error('Check the wall triangle count and ground plane')
    if(!options) {
      const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),uvs:points.flatMap(()=>[0,0]),
        materials:Object.entries(palette).map(([id,[r,g,b]])=>({id,color:r*65536+g*256+b})),
        faceMaterials:paint.map(m=>Object.keys(palette).indexOf(m.tag))})
      return B.finish({meshes:[mesh],cam:{target:[0,2.35,0],dist:11,pitch:.26,yaw:.53}})
    }
    const S=K.sculpt(makeSculpt(B))
    S.box([0,2,0],[2,2,2],{r:[1,2,3]})
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces},fur:false,targetTriangles:options.targetTriangles})
    // Soften chipped edges while keeping the joints and the timber grain crisp.
    const normals=faces.map(([a,b,c])=>V.norm(V.cross(V.sub(points[b],points[a]),V.sub(points[c],points[a]))))
    const incident=points.map(()=>[])
    faces.forEach((q,f)=>q.forEach(v=>incident[v].push(f)))
    mesh.cornerNormals=faces.map((q,f)=>q.map(v=>{
      const n=normals[f]
      if(paint[f].tag!=='stone' && paint[f].tag!=='lime') return n
      const sum=incident[v].reduce((a,i)=>V.dot(n,normals[i])>.38?V.add(a,normals[i]):a,n)
      return V.norm(mix(n,V.norm(sum),.76))
    }))
    mesh.closed=true
    // Interpolate contact shadows from the beds and the cut shoulders of the stones.
    const gradients=faces.map(([a,b,c])=>{
      const u=V.sub(points[b],points[a]),v=V.sub(points[c],points[a]),n=V.cross(u,v)
      return V.mul(V.add(V.mul(V.cross(v,n),light[b]-light[a]),V.mul(V.cross(n,u),light[c]-light[a])),1/V.dot(n,n))
    })
    const N=(a,b,c)=>B.n3(a,b,c)-.5
    mesh.sampleSurface=(p,n,f)=>{
      const [x,y,z]=p, {tag,key,mossY}=paint[f], a=faces[f][0], tone=rand(key)-.5
      const ao=light[a]+V.dot(gradients[f],V.sub(p,points[a]))
      const wash=N(3*x,3*y,3*z), dab=N(11*x,12*y,11*z), grit=N(52*x,51*y,53*z)
      const stroke=N(x*14,38*y-21*x+19*z,z*14)
      let rgb=palette[tag], l=ao, roughness=.87+.09*grit, normal=n
      if(tag==='stone'||tag==='lime') {
        const pale=tag==='lime'
        rgb=mix([111,102,96],[188,167,133],(pale?.88:.49)+tone*.61+.32*wash)
        const bed=min(...heights.map(h=>abs(y-h)))
        const moss=N(x*2.6,3.7*y,z*3.1)+.46*dab+.21*grit+.11*clamp(1-y)
          +.09*clamp(1-bed*10)+.14*(1-ao)-.042*y
        const tuft=mossY?clamp(.84-10*abs(y-mossY)+.94*dab+.49*grit+.37*sin(14*x+key)):0
        const growth=max(tuft,clamp((moss-.296)*7)*clamp(1.28-9*bed+1.5*(1-ao)))
        rgb=mix(rgb,mix([43,72,39],[113,133,56],.53+dab+.62*grit),growth)
        l*=(.917+.115*dab+.072*stroke+.049*grit+.087*wash+.039*clamp((dab+wash*.5-.12)*14))*(.78+.22*clamp(y*3))
        if(abs(x)>2.04 && y<3.74) l*=1-.175*abs(n[0])
        if(y<3.33) l*=1-.41*clamp(1-(3.33-y)*2.25)
        normal=V.norm([n[0]+.13*grit,n[1]+.13*stroke,n[2]+.12*dab])
      } else {
        const post=tag==='post', along=post?y:x, cross=post?x+z:y+z
        const wave=cross+.019*wash+.009*sin(along*4+cross*22)
        const grain=N(along*2.3,wave*53,key), vein=N(along*1.2,wave*19,key)
        l*=1+.14*tone+.47*grain+.32*vein+.14*wash
        if(post) l*=1-.26*clamp((y-4.17)*5)
        normal=V.norm([n[0]+.16*vein,n[1]+.16*grain,n[2]+.09*grit])
        roughness=.69+.16*grain
      }
      return {color:rgb.map(c=>clamp(c*l/255)**2.2),normal,metallic:0,roughness}
    }
    return mesh
  }
  return {id,name,seed:73,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
