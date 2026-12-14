const {fade,mix}=require('../sculpt-finish')
const {PI,abs,min,max,round,hypot,sin,cos,atan2}=Math
const range=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const clamp=t=>max(0,min(1,t))
const green=[48,91,69], navy=[39,52,73], brass=[161,115,63]
const colors={green,navy,button:navy,bill:navy,welt:green,lining:[29,47,52],leather:[105,60,40],
  stud:brass,bezel:brass,dial:[190,165,126],north:[155,30,25],south:[38,64,69],pin:brass}
const lift=a=>77*max(0,cos(a))**2+18*min(0,cos(a))
// Dimensions in millimetres, including the outermost studs and the rolled front edge.
const scaleX=.92/950, scaleZ=1.12/1157.4
const taper=z=>.205*clamp((z-85)/550)
const polar=(x,y,r,a)=>[x+r*cos(a),y+r*sin(a)]

// Walk a square opening counterclockwise, starting at the middle of its right edge.
function socket(size,at) {
  return range(8*size,i=>{
    const side=round(i/(2*size)), t=i-2*size*side
    const [u,v]=[[size,t],[-t,size],[-size,-t],[t,-size]][side%4]
    return at(u,v)
  })
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const id='collectible-hat', name='Explorer Cap', V=K.V
  function build(seed,options) {
    const B=makeBuilder(seed), points=[], faces=[], uvs=[], tags=[], ids=new Map()
    // Each patch shares the actual boundary vertices of its neighbour, including at UV cuts.
    function vertex(p) {
      if(!ids.has(p)) ids.set(p,points.push([p[0]*scaleX,p[1]/1000,(p[2]-131.3)*scaleZ])-1)
      return ids.get(p)
    }
    function face(tag,ps,tex) {
      const vs=ps.map(vertex), uv=tex.map(pair=>pair.map(t=>t/1024))
      for(let k=2;k<ps.length;k++) {
        faces.push([vs[0],vs[k-1],vs[k]])
        uvs.push([uv[0],uv[k-1],uv[k]])
        tags.push(tag)
      }
    }
    function join(tag,a,b,u,v) {
      a.forEach((p,i)=>{
        const j=(i+1)%a.length
        face(tag,[p,a[j],b[j],b[i]],[u(i),u(i+1),v(i+1),v(i)])
      })
    }
    function cap(tag,row,centre,uv,mid) {
      row.forEach((p,i)=>face(tag,[p,row[(i+1)%row.length],centre],[uv(i),uv(i+1),mid]))
    }
    // Three unrolled pairs of gores. The first pair straddles the front meridian.
    const ring=f=>range(60,i=>f(i*PI/30,i))
    const at=(row,i)=>row[(i+60)%60]
    function wrap(rows,first,levels,material) {
      for(let k=0;k<3;k++) for(let l=0;l<20;l++) {
        const i=first+k*20+l, u=6+k*339+l*16.5
        for(let j=1;j<rows.length;j++) {
          const tag=material(i,j)
          if(!tag) continue
          const a=rows[j-1], b=rows[j], y=levels[j-1], h=levels[j]
          face(tag,[at(a,i),at(a,i+1),at(b,i+1),at(b,i)],[[u,y],[u+16.5,y],[u+16.5,h],[u,h]])
        }
      }
    }
    const base=[[412,67],[432,69],[440,75],[440,119],[441,130],[454,130],[460,138],
      [460,178],[460,218],[454,226],[445,226]].map(([r,y])=>ring(a=>[r*sin(a),y+lift(a)+max(0,119-y)*.9*fade(.225,0,cos(a)),.94*r*cos(a)]))
    wrap(base,-13,[414,409,404,390,386,381,376,360,344,339,334],(i,j)=>{
      if(j===3&&i<13) return
      if((j===7||j===8)&&(i%5===0||(i+1)%5===0)) return
      return j<=4?'lining':'leather'
    })
    const underside=base[0].slice().reverse()
    cap('lining',underside,[0,108,0],i=>polar(844,843,162,PI/2+(i+1)*PI/30),[844,843])

    // Roll the panels into a shallow channel along each seam.
    const profile=[[445,303],[446,315],[446,354],[444,395],[440,435],[433,475],
      [423,515],[407,555],[386,590],[357,622],[318,655],[271,685],[211,709],[147,728],[90,738],[47,741]]
    const crown=profile.map(([r,y],j)=>j===0?base.at(-1):ring((a,i)=>{
      const f=i%10, s=min(f,10-f)
      const angle=a+Math.sign(5-f)*[0,-.059,-.06,-.043,-.021,0][s]
      const bulge=[-6,1,3,5,6,7][s]*min(1,r/200)
      return [(r+bulge)*sin(angle),y+(lift(angle)-77)*((741-y)/438)**1.5+bulge*(1-r/446),
        .94*(r+bulge)*cos(angle)]
    }))
    wrap(crown,-10,[325,318,299,279,259,239,219,199,180,159,136,111,83,54,27,6],(i,j)=>{
      if(i>=-4&&i<4&&j>1&&j<=9) return
      return abs(cos((i+.5)*PI/30))>.5?'green':'navy'
    })
    const top=crown.at(-1)
    let button=top, buttonUV=i=>polar(340,942,65,i*PI/30)
    for(const [r,y,t] of [[55,747,56],[53,763,45],[41,775,32],[23,779,17]]) {
      const next=ring(a=>[r*sin(a),y,r*cos(a)]), uv=i=>polar(340,942,t,i*PI/30)
      join('button',button,next,buttonUV,uv)
      button=next
      buttonUV=uv
    }
    cap('button',button,[0,780,0],buttonUV,[340,942])

    for(let k=0;k<12;k++) {
      const a=k*PI/6, ca=cos(a), sa=sin(a), cx=814+54*(k%4), cy=460+54*Math.floor(k/4)
      let row=socket(1,(u,v)=>at(base[7+v],k*5+u)), uv=i=>polar(cx,cy,24,i*PI/4)
      for(const [r,d,t] of [[21,0,15],[20,6,12],[14,12,8]]) {
        const next=range(8,i=>{
          const x=r*cos(i*PI/4)
          return [(460+d)*sa+x*ca,178+lift(a)+r*sin(i*PI/4),(.94*460+d)*ca-x*sa]
        })
        const tex=i=>polar(cx,cy,t,i*PI/4)
        join(d?'stud':'leather',row,next,uv,tex)
        row=next
        uv=tex
      }
      cap('stud',row,[475*sa,178+lift(a),(.94*460+15)*ca],uv,[cx,cy])
    }

    // The bill grows directly out of the opening below the leather band.
    const bill=range(2,k=>range(7,j=>range(27,i=>{
      const root=at(base[2+k],i-13)
      if(!j) return root
      const t=j/6, x=root[0], u=abs(x)/(440*sin(13*PI/30))
      const z=root[2]*(1-t)+t*(445+250*max(0,1-u**3.5)**.4)
      const y=40*k+89*max(0,cos(u*PI/2))**1.45
      return [x*(1-taper(z)*clamp((hypot(x,z/.94)-440)/65)),max(0,root[1]*(1-t)+t*y-8*sin(t*PI)-.1*t),z]
    })))
    const rim=[]
    bill.forEach((rows,k)=>{
      const uv=([x,,z])=>k?[226+.49*x,429+.49*(z-70)]:[619+.36*x,429+.36*(z-70)]
      for(let j=1;j<rows.length;j++) for(let i=1;i<27;i++) {
        const a=rows[j-1], b=rows[j], ps=[a[i-1],a[i],b[i],b[i-1]]
        if(i<14) ps.push(ps.shift())
        if(k) ps.splice(1,3,...ps.slice(1).reverse())
        face(k?'bill':'lining',ps,ps.map(uv))
      }
      rim.push([...rows.slice(0,-1).map(r=>r[0]),...rows.at(-1),...rows.slice(0,-1).reverse().map(r=>r.at(-1))])
    })
    const edge=[rim[0],...[[-12,10],[0,15],[12,10]].map(([dy,r])=>rim[0].map(([x,y,z],i,ps)=>{
      if(!i||i===ps.length-1) return ps[i]
      const [dx,,dz]=V.norm(V.sub(ps[i+1],ps[i-1]))
      return [x-r*dz,y+20+dy,z+r*dx]
    })),rim[1]]
    for(let j=1;j<edge.length;j++) for(let i=1;i<rim[0].length;i++) {
      const a=edge[j-1], b=edge[j], q=[[a[i-1],i-1,j-1],[a[i],i,j-1],[b[i],i,j],[b[i-1],i-1,j]].filter(([p],k,q)=>!q.slice(0,k).some(([prev])=>prev===p))
      if(q.length>2) face('welt',q.map(([p])=>p),q.map(([,u,v])=>[6+17*u,751+v*8]))
    }

    // Tilt the brass case to follow the forehead. The four lugs sit behind the rolled lip.
    const badge=(x,y,d)=>[x,467+.96*y+.28*d,421-.28*y+.96*d]
    const circle=(r,d)=>range(32,i=>{
      const a=i*PI/16, R=r+(i%8===0&&d===0?21:0)
      return badge(R*cos(a),R*sin(a),d)
    })
    let bezel=socket(4,(u,v)=>at(crown[5+v],u)), last=i=>[250+12.6*i,793]
    for(const [r,d,v] of [[124,0,811],[125,4,818],[126,8,826],[121,17,835],[113,20,841],[104,17,847],[100,10,855]]) {
      const row=circle(r,d), uv=i=>[250+12.6*i,v]
      join(d?'bezel':'green',bezel,row,last,uv)
      bezel=row
      last=uv
    }
    const dialUV=i=>polar(125,899,112,i*PI/16)
    const diamond=[0,1,2,3].map(i=>{
      const [x,y]=polar(0,0,i%2?23:89,PI/4+i*PI/2)
      return badge(x,y,10)
    })
    const dialPoint=i=>polar(125,899,i%2?25:98,PI/4+i*PI/2)
    for(let i=0;i<4;i++) {
      const a=i*8+4, b=(i+1)%4
      for(let j=a;j<a+8;j++) {
        const k=j<a+4?i:b
        face('dial',[bezel[j%32],bezel[(j+1)%32],diamond[k]],[dialUV(j),dialUV(j+1),dialPoint(k)])
      }
      face('dial',[diamond[i],bezel[(a+4)%32],diamond[b]],[dialPoint(i),dialUV(a+4),dialPoint(b)])
    }
    const pinRow=(r,d)=>range(12,i=>{
      const [x,y]=polar(0,0,r,PI/4+i*PI/6)
      return badge(x,y,d)
    })
    const pinUV=r=>i=>polar(125,899,r,PI/4+i*PI/6)
    const seat=pinRow(14,24), pin=pinRow(12,31), seatUV=pinUV(16), pinTop=pinUV(12)
    for(let i=0;i<4;i++) {
      const t=(i+1)%4, tag=i===0||i===3?'north':'south'
      const mid=3*i+(i%2?1:2)
      face(tag,[diamond[i],diamond[t],seat[mid]],[dialPoint(i),dialPoint(t),seatUV(mid)])
      for(let j=i*3;j<i*3+3;j++) {
        const k=j<mid?i:t
        face(tag,[diamond[k],seat[(j+1)%12],seat[j]],[dialPoint(k),seatUV(j+1),seatUV(j)])
      }
    }
    join('pin',seat,pin,seatUV,pinTop)
    cap('pin',pin,badge(0,0,34),pinTop,[125,899])

    if(!options) {
      const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),uvs:points.flatMap(()=>[0,0]),
        materials:Object.entries(colors).map(([id,[r,g,b]])=>({id,color:r*65536+g*256+b})),
        faceMaterials:tags.map(t=>Object.keys(colors).indexOf(t))})
      return B.finish({meshes:[mesh],cam:{target:[0,.39,0],dist:2.45,pitch:.14,yaw:.35}})
    }
    if(faces.length>options.targetTriangles||min(...points.map(p=>p[1]))!==0||points.length*2!==faces.length+4)
      throw Error(name+' has '+faces.length+' triangles. Check budget, seams and ground.')
    const S=K.sculpt(makeSculpt(B))
    S.box([0,.39,0],[.46,.39,.56],{r:[1,2,3]})
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces},fur:false})
    const normals=points.map(()=>[0,0,0])
    for(const tri of faces) tri.forEach((a,i)=>{
      const u=V.sub(points[tri[(i+1)%3]],points[a]),v=V.sub(points[tri[(i+2)%3]],points[a])
      const cross=V.cross(u,v)
      normals[a]=V.mad(normals[a],V.norm(cross),atan2(V.len(cross),V.dot(u,v)))
    })
    Object.assign(mesh,{uvs,normals:normals.map(n=>V.norm(n)),bakeUVs:true,closed:true})
    mesh.sampleSurface=(p,n,f)=>paint(B,tags[f],p,n)
    return mesh
  }
  return {id,name,seed:97,build:seed=>build(seed),model:(seed,opts={})=>build(seed,opts)}
}

function paint(B,tag,p,n) {
  const x=p[0]/scaleX, y=p[1]*1000, z=p[2]/scaleZ+131.3
  const a=atan2(x,z/.94), radius=hypot(x,z/.94), h=y-130-lift(a)
  const grain=B.n3(x*.32,y*.32,z*.32)-.5, wash=B.n3(x/66,y/54,z/71)-.5
  let rgb=colors[tag], light=1+.12*grain+.12*wash, metallic=0, roughness=.8+.1*grain
  let bump=.09*grain
  function stitch(d,t,color) {
    const thread=fade(3.1,1,abs(d))*fade(-.82,-.16,cos(t))
    rgb=mix(rgb,color,thread)
    light*=1-.25*fade(5,2,abs(d))+.21*thread
    bump+=.35*thread
  }
  if(tag==='green'||tag==='navy') {
    const offset=a-round(a*3/PI)*PI/3, d=abs(offset)*radius
    const arc=y-.64*radius
    const groove=fade(7,0,d), ridge=fade(12,1,abs(d-12))
    light*=1-.46*groove+.13*ridge-.09*fade(550,270,y)
    bump+=.35*Math.sign(offset)*sin(min(PI,d*.19))
    stitch(d-14,arc*.35,tag==='green'?[82,114,81]:[78,95,102])
    const eye=hypot((PI/6-abs(offset))*radius,(y-608-.22*lift(a))*1.35)
    light*=1-.78*fade(14,9,eye)+.34*fade(6,1,abs(eye-19))-.22*fade(5,0,abs(eye-26))
    light*=.64+.36*fade(95,126,h)
    if(z>240) light*=.52+.48*fade(120,154,hypot(x,(y-467)*1.04))
    light*=.67+.33*fade(44,81,radius)
  } else if(tag==='leather') {
    const d=min(h,96-h)
    light*=.96+.13*wash+.08*grain+.15*fade(6,0,abs(d-7))-.46*fade(7,0,d)
    const stud=hypot((a-round(a*6/PI)*PI/6)*454,h-48)
    light*=.55+.45*fade(22,34,stud)
    stitch(d-13,a*156,[153,103,65])
    roughness=.49+.17*grain
  } else if(tag==='bill') {
    const side=abs(x)/(430*(1-taper(z))), depth=max(0,(z-445)/250)
    const d=303*(1-(side**3.5+depth**2.5)**.34)
    rgb=mix(navy,green,.72*fade(128,0,d))
    light*=.63+.37*fade(435,510,radius)
    for(const seam of [27,48,69]) stitch(d-seam,(x+Math.sign(x)*(695-z)*fade(0,160,abs(x)))*.32,[85,112,95])
  } else if(tag==='lining'||tag==='welt'||tag==='button') {
    light*=tag==='welt'?.81:tag==='button'?1.1:.72
  } else {
    const v=.96*(y-467)-.28*(z-421), r=hypot(x,v), t=atan2(v,x)
    metallic=.64
    roughness=.28+.09*grain
    light=1+.32*n[1]+.04*n[2]+.05*grain
    if(tag==='stud') {
      const d=hypot((a-round(a*6/PI)*PI/6)*454,h-48)
      light*=.53+.49*fade(22,14,d)+.29*fade(9,2,hypot(d-8,h-54))
    }
    if(tag==='bezel') light*=.62+.16*cos(2*t-2)+.48*fade(7,0,abs(r-115))-.29*fade(4,0,abs(r-104))
    if(tag==='dial') {
      metallic=.08
      roughness=.55
      const angle=t-round(t*4/PI)*PI/4
      const rose=abs(r*sin(angle))+(r*cos(angle)-93)*.26
      rgb=mix(rgb,angle>0?[140,99,55]:[91,55,31],fade(1,-1,rose))
      light=.93-.31*fade(82,101,r)-.29*fade(2,0,abs(r-89))
      if(r>82&&r<90) light*=1-.43*fade(.45,.1,abs(sin(16*t)))
    } else if(tag==='north'||tag==='south') {
      const w=(x-v)*.707, d=23*(1-abs(x+v)*.707/89)-abs(w)
      metallic=.36
      light=.93+.22*Math.sign(w)-.56*fade(5,1,d)
    } else if(tag==='pin') {
      light*=.53+.69*fade(14,6,r)
    }
  }
  return {color:rgb.map(c=>clamp(c*light/255)**2.2),roughness,metallic,
    normal:[n[0]+bump*cos(a),n[1]+grain*.08,n[2]-bump*sin(a)]}
}
