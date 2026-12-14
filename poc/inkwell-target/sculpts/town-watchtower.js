const {PI, sin, cos, atan2, abs, min, max, hypot, floor} = Math
const range = (n,fn) => Array.from({length:n},(_,i)=>fn(i))
const clamp = t => max(0,min(1,t))
const mix = (a,b,t) => a.map((x,i)=>x+(b[i]-x)*clamp(t))
const tau = 2*PI, bay = PI/3, front = .24
const palette = {
  stone:[206,183,146], corbel:[166,139,107], oak:[116,70,41], brace:[98,57,34],
  rail:[137,85,51], deck:[120,73,42], soffit:[85,45,29],
  tile:[203,86,49], lip:[111,42,28], brass:[193,131,47],
  bronze:[131,75,35], glass:[255,184,63]
}

module.exports = ({KIT:K,makeBuilder,makeSculpt}) => {
  const id='town-watchtower', name='Beacon Town Corner Watchtower', V=K.V
  function build(seed,options) {
    const B=makeBuilder(seed), points=[], faces=[], paint=[]
    const hash=i=>{ const t=sin(127.1*i+seed)*43758.5453; return t-floor(t) }
    const point=(x,y,z,a=front)=>points.push([x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a)])-1
    const polar=(a,y,r)=>point(0,y,r,a+front-bay/2)
    const circle=(n,y,r)=>range(n,i=>polar(tau*i/n,y,r))
    function tri(tag,a,b,c) {
      faces.push([a,b,c])
      paint.push(tag)
    }
    function quad(tag,a,b,c,d) {
      tri(tag,a,b,c)
      tri(tag,a,c,d)
    }
    function band(tag,lo,hi,skip=[]) {
      lo.forEach((v,i)=>{
        const j=(i+1)%lo.length
        if(!skip.includes(i)) quad(tag,v,lo[j],hi[j],hi[i])
      })
      return hi
    }
    // Stitch unequal rings in angular order, including the two hexagonal timber frames.
    function stitch(tag,lo,hi) {
      const angles=row=>row.map((v,i)=>{
        const [x,,z]=points[v], a=atan2(x,z)-front+bay/2
        return i===0 ? 0 : a<0 ? a+tau : a
      }).concat(tau)
      const a=angles(lo), b=angles(hi)
      let i=0,j=0
      while(i<lo.length || j<hi.length) {
        const x=lo[i%lo.length], y=hi[j%hi.length]
        if(j===hi.length || i<lo.length && a[i]+a[i+1]<=b[j]+b[j+1])
          tri(tag,x,lo[++i%lo.length],y)
        else tri(tag,x,hi[++j%hi.length],y)
      }
      return hi
    }
    function cap(tag,row,y) {
      const tip=point(0,y,0)
      row.forEach((v,i)=>tri(tag,v,row[(i+1)%row.length],tip))
    }

    // Each joint is a valley shared by the two adjoining stones.
    let rim=circle(24,0,2.22)
    cap('stone',rim.slice().reverse(),0)
    function course(k,count,y,h,r,end) {
      const shift=k%2 ? 2 : 0
      const edge=top=>range(count*4,i=>{
        const j=(i+shift)%4, key=k*71+floor((i+shift)/4)%count
        const offset=[0,-.163,0,.163][j]+(j ? .078 : 0)*(hash(i+top*33+k*59)-.5)
        const a=(i/4+offset)*tau/count
        const bevel=(k===0||k===7 ? .10 : .064)+.049*(hash(key*19+j+top*11)-.5)
        const radius=r-.018*top+(j ? .049*(hash(key)-.5)+(j===2 ? .025 : 0) : -.079)
        return polar(a,y+(top?h-bevel:bevel),radius)
      })
      const tag={kind:'stone',count,k,y,h}
      rim=stitch(tag,rim,edge(0))
      rim=band(tag,rim,edge(1))
      rim=stitch(tag,rim,range(count*2,i=>polar(PI*i/count,y+h+(k===7 ? 0 : (k ? .047 : .022)*(hash(i+k*41)-.5)),end)))
    }
    course(0,12,0,.66,2.31,2.20)
    rim=stitch('stone',rim,circle(28,.675,1.99))
    for(let i=0;i<5;i++) course(i+1,14,.675+i*.46,.46,2.083-i*.023,1.974-i*.023)

    // Project the corbels out from the neck to carry the coping.
    for(const [y,r,reach] of [[3.01,1.95,.016],[3.11,1.94,.141],[3.41,1.94,.33],[3.48,2.01,.25]]) {
      rim=stitch('corbel',rim,range(60,i=>{
        const j=i%5, t=[0,.235,.335,.665,.765][j]
        return polar((floor(i/5)+t)*tau/12,y,r+(j===2||j===3?reach:0))
      }))
    }
    rim=stitch('corbel',rim,circle(24,3.50,2.25))
    course(7,12,3.50,.58,2.35,2.26)

    // Leave sockets in the deck and soffit. Posts, braces and spindles share their edges.
    const timber=(i,x,y,d)=>point(x,y,Math.sqrt(3)+d,front+i*bay)
    const ends=[-.83,-.52,-.41,-.055,.055,.41,.52,.83]
    function frame(y,roof) {
      const cuts=roof?[-.83,-.55,-.26,.26,.55,.83]:ends
      const sides=range(6,i=>[-1,...cuts].map((x,j)=>{
        const depth=!j || abs(x)===.83 ? .14 : roof ? .088 : .055
        return [depth,-depth].map(d=>timber(i,j?x:x-d/Math.sqrt(3),y,d))
      }))
      const sockets=[], posts=[]
      sides.forEach((row,i)=>{
        const [l,L]=sides[(i+5)%6].at(-1), [c,C]=row[0], [r,R]=row[1]
        posts.push([l,c,r,R,C,L])
        sockets[i]=[]
        for(let j=1;j<row.length-1;j++) {
          const [a,b]=row[j], [d,c]=row[j+1]
          const q=[a,d,c,b]
          if(j%2===0) sockets[i].push(q)
          else quad(roof?'soffit':'deck',...(roof?q.reverse():q))
        }
      })
      const ring=j=>sides.flatMap(row=>row.map(pair=>pair[j]))
      return {posts,sockets,outer:ring(0),inner:ring(1)}
    }
    const deck=frame(4.08,false), roof=frame(6.26,true)
    stitch('stone',rim,deck.outer)
    cap('deck',deck.inner,4.08)
    const rails=[], knees=[]
    deck.posts.forEach((base,i)=>{
      let post=base
      for(const [y,w,slots] of [[4.19,1.02],[4.27,.91],[4.69,.91],[4.90,.91,rails],
        [5.53,.91],[5.81,.91,knees],[6.10,1],[6.18,1.08],[6.26,1]]) {
        const next=y===6.26?roof.posts[i]:base.map(v=>{
          const [x,,z]=points[v], a=front+i*bay-bay/2
          return points.push([x*w+2*(1-w)*sin(a),y,z*w+2*(1-w)*cos(a)])-1
        })
        if(slots) slots[i]=[2,5].map(j=>[post[j],post[(j+1)%6],next[(j+1)%6],next[j]])
        post=band('oak',post,next,slots?[2,5]:[])
      }
    })
    for(let i=0;i<6;i++) {
      const next=(i+1)%6
      let rail=rails[i][0]
      ends.forEach((x,j)=>{
        const row=j===7?[1,0,3,2].map(k=>rails[next][1][k]):
          [.094,-.094,-.094,.094].map((d,k)=>timber(i,x,k<2?4.69:4.90,d))
        if(j%2===0 && j) {
          const foot=deck.sockets[i][j/2-1]
          band('oak',foot,[rail[0],row[0],row[1],rail[1]])
          band('rail',rail,row,[0])
        } else band('rail',rail,row)
        rail=row
      })
      for(const s of [-1,1]) {
        const start=s<0?knees[i][0]:knees[next][1]
        const mid=[1,-1,-1,1].map((d,k)=>timber(i,s*(k<2?.48:.65),k<2?5.89:6.03,-s*d*.095))
        band('brace',start,mid)
        const socket=roof.sockets[i][s<0?0:1]
        band('brace',mid,(s<0?[1,2,3,0]:[3,0,1,2]).map(j=>socket[j]))
      }
    }

    // Hanging brass lamp. The four recessed panes taper toward the pendant.
    let lamp=circle(8,6.26,.047)
    stitch('soffit',lamp,roof.inner)
    lamp.push(lamp.shift()) // Align the hanger with the brass corners.
    for(const [y,r,tag] of [[5.89,.044,'bronze'],[5.86,.095,'brass'],[5.80,.094,'bronze'],
      [5.635,.395,'bronze'],[5.585,.395,'brass'],[5.555,.326,'bronze'],
      [5.135,.254,'glass'],[5.11,.284,'brass'],[5.065,.274,'bronze'],
      [4.98,.098,'brass'],[4.925,.074,'bronze']]) {
      const row=range(8,i=>polar((floor(i/2)+(i%2 ? .92 : .08))*PI/2+bay/2,y,r))
      if(tag==='glass') row.forEach((v,i)=>{
        const j=(i+1)%8
        quad(i%2?'bronze':'glass',v,row[j],lamp[j],lamp[i])
      })
      else band(tag,row,lamp)
      lamp=row
    }
    cap('brass',lamp.reverse(),4.875)

    rim=stitch('soffit',roof.outer,circle(36,6.26,2.51))
    for(const [y,r,tag] of [[6.30,2.59,'oak'],[6.43,2.60,'oak'],[6.46,2.73,'soffit']])
      rim=band(tag,rim,circle(36,y,r))

    // Three profiles per course give each shingle a rolled toe and a recessed side joint.
    const radii=[2.80,2.32,1.90,1.53,1.19,.89,.622,.34]
    for(let k=0;k<7;k++) {
      const count=28-3*k, y=6.49+k*.35
      const row=level=>range(count*4,i=>{
        const j=i%4, a=(floor(i/4)+[0,.105,.5,.895][j])*tau/count
        const lift=[.089,.032,0,.032][j]+.014*(hash(k*47+floor(i/4))-.5)
        const inset=[.073,.019,0,.019][j]
        if(level===2) return polar(a,y+.35,radii[k+1]-.094-(j?0:.014))
        return polar(a,y+lift+.061*level,radii[k]-inset-.017*level)
      })
      rim=stitch('lip',rim,row(0))
      rim=band('lip',rim,row(1))
      rim=band({kind:'tile',count,k,y},rim,row(2))
    }
    for(const [y,r,tag] of [[8.959,.355,'bronze'],[9.012,.368,'brass'],[9.041,.318,'brass'],
      [9.318,.115,'brass'],[9.35,.113,'bronze'],[9.40,.155,'brass'],[9.475,.175,'brass'],
      [9.56,.145,'brass'],[9.61,.081,'brass'],[9.65,.126,'bronze'],[9.69,.12,'brass']])
      rim=stitch(tag,rim,circle(y>9.61?10:12,y,r))
    cap('brass',rim,10.2)

    const tags=paint.map(t=>t.kind||t)
    if(!options) {
      const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),uvs:points.flatMap(()=>[0,0]),
        materials:Object.entries(palette).map(([id,[r,g,b]])=>({id,color:r*65536+g*256+b})),
        faceMaterials:tags.map(t=>Object.keys(palette).indexOf(t))})
      return B.finish({meshes:[mesh],cam:{target:[0,5.1,0],dist:22,pitch:.18,yaw:front}})
    }
    if(faces.length>options.targetTriangles || min(...points.map(p=>p[1]))!==0)
      throw new Error(name+' has '+faces.length+' triangles. Check budget and ground plane.')
    const S=K.sculpt(makeSculpt(B))
    S.box([0,1,0],[1,1,1],{r:[1,2,3]})
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces},fur:false,targetTriangles:options.targetTriangles})
    // Blend normals across the cut facets, preserving hard edges at the joints.
    const around=points.map(()=>[])
    const normals=faces.map(([a,b,c],i)=>{
      for(const v of faces[i]) around[v].push(i)
      return V.norm(V.cross(V.sub(points[b],points[a]),V.sub(points[c],points[a])))
    })
    const cornerNormals=faces.map((face,i)=>face.map(v=>{
      const n=normals[i]
      const near=around[v].filter(j=>tags[j]===tags[i] && V.dot(n,normals[j])>.48)
      return V.norm(near.reduce((sum,j)=>V.add(sum,normals[j]),[0,0,0]))
    }))
    Object.assign(mesh,{closed:true,cornerNormals,chartGroups:tags})
    const N=(x,y,z)=>B.n3(x,y,z)-.5
    mesh.sampleSurface=(p,n,f)=>{
      const [x,y,z]=p, tag=tags[f], item=paint[f]
      const a=atan2(x,z)-front+bay/2, r=hypot(x,z)
      const wash=N(x*3,y*3,z*3), dab=N(x*10,y*12,z*10), grain=N(x*41,y*43,z*41)
      let rgb=palette[tag], light=1+.13*dab+.09*grain, metallic=0, roughness=.84+.09*grain, emission
      if(tag==='stone'||tag==='corbel') {
        const k=item.k??6, count=item.count||12
        const u=(a/tau+1)*count+.5*(k%2), v=item.h?(y-item.y)/item.h:.5
        const dx=.5-abs(u-floor(u)-.5), dy=.5-abs(v-.5)
        const edge=item.h ? min(dx,dy,.69*dx+.56*dy-.04)+.021*dab : .5
        const tone=hash(k*43+floor(u)%count)
        const moss=N(x*1.7,y*2.5,z*1.7)+.48*dab+.21*grain+.26*clamp(1-edge*6)-.029*y
        rgb=mix([125,113,100],[172,154,128],tone*.81+.14+.3*wash)
        if(y<2.94) rgb=mix(rgb,mix([66,74,29],[117,121,49],.5+dab),clamp((moss-.35)*7))
        light*=1+.14*wash+.05*dab+.09*n[1]-.49*clamp(1-edge*10)+.077*clamp(1-abs(edge-.136)*16)
        light*=.74+.26*clamp(y*4)
        if(y<3.51) light*=.68+.32*clamp((3.53-y)*1.57)
        if(tag==='corbel') light*=.76+.52*clamp((r-1.97)*5)
        n=V.norm(V.add(n,[.14*dab,.14*wash,.14*grain]))
      } else if(tag==='tile') {
        const u=(a/tau+1)*item.count, t=u-floor(u), v=(y-item.y)/.35
        const edge=clamp(1-min(t,1-t)*9), tone=hash(item.k*41+floor(u)%item.count)
        rgb=mix([138,52,33],[172,76,45],tone*.79+.16+.24*wash)
        light*=(1-.37*edge+.05*sin(PI*t))*(1-.37*clamp((v-.69)*3.3)+.14*clamp(1-abs(v-.31)*8))
        n=V.norm(V.add(n,[.095*dab,.09*grain,.08*wash]))
      } else if(tag==='oak'||tag==='brace'||tag==='deck'||tag==='rail'||tag==='soffit') {
        const side=front+floor(a/bay)*bay, s=x*cos(side)-z*sin(side)
        const post=tag==='oak'&&y<6.26, t=post?s:tag==='deck'?x:y, l=post?y:s
        const w=t+.016*sin(5*l+17*t)+.026*wash
        const vein=N(23*w,2*l,7), fiber=N(w*61,l*3,9)
        light+=.29*vein+.25*fiber+.064*sin(w*129+9*vein)+.16*wash
        if(post) light*=(.57+.43*clamp(min(y-4.08,6.26-y)*2.7))*(.73+.27*clamp((abs(y-4.8)-.09)*8))
        if(tag==='rail') light*=.72+.28*clamp((.86-abs(s))*5)+.17*clamp((y-4.84)*18)
        if(tag==='brace') light*=.66+.34*clamp((6.26-y)*4)
        if(tag==='deck') light*=1-.44*clamp(1-abs(sin(x*9))*5)
        n=V.norm(V.add(n,[.19*fiber,.12*vein,.13*fiber]))
      } else if(tag==='glass') {
        const hot=clamp(1-1.19*hypot(cos(2*(a-bay/2))*.64,(y-5.33)*3.4))
        rgb=mix([235,125,24],[255,240,154],hot)
        emission=[1.36,.52,.085].map(c=>c*(.22+.78*hot))
        roughness=.27
      } else if(tag==='brass'||tag==='bronze') {
        metallic=.54
        roughness=.34+.13*grain
        light+=.21*n[1]+.13*wash+.24*cos(a*4)-.13-.14*clamp((6-y)*4)
      }
      return {color:rgb.map(c=>clamp(c*light/255)**2.2),normal:n,metallic,roughness,emission}
    }
    return mesh
  }
  return {id,name,seed:143,build:seed=>build(seed),model:(seed,opts={})=>build(seed,opts)}
}
