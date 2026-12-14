const {unwrap}=require('../../node_modules/@shapeshift-labs/ink-studio/cli/glb-uv.js')
const {PI,sin,cos,abs,min,max,hypot,exp,atan2,round}=Math
const turn=2*PI, clamp=x=>min(1,max(0,x))
const range=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*clamp(t))
const palette={gold:[249,149,14],ruby:[199,34,58],leaf:[89,145,53],cap:[115,147,39],wood:[110,66,39],cut:[189,135,79]}

module.exports=({KIT:K,makeBuilder,makeSculpt})=>{
  const id='collectible-berry',name='Golden Sunberry Cluster',V=K.V
  function build(seed,options) {
    const B=makeBuilder(seed),points=[],faces=[],parts=[],uvs=[],free=[]
    const vertex=p=>points.push(p)-1
    const ring=(n,fn)=>range(n,j=>vertex(fn(turn*j/n,j)))
    const wood={tag:'wood'}
    function tri(part,a,b,c) {
      if(!part.uv) free.push(faces.length)
      faces.push([a,b,c])
      parts.push(part)
      uvs.push(part.uv && [a,b,c].map(i=>part.uv[i]))
    }
    // Match the nearest meridians where two sections have different side counts.
    function join(part,a,b) {
      const m=a.length,n=b.length
      const dist=i=>a.reduce((sum,v,j)=>sum+V.dist(points[v],points[b[(i+round(j*n/m))%n]])**2,0)
      const start=b.reduce((k,_,i)=>dist(i)<dist(k)?i:k,0)
      let j=0,k=start
      while(j<m||k<n+start) {
        const x=a[j%m],y=b[k%n]
        if((j+.5)*n<=(k-start+.5)*m) tri(part,x,a[++j%m],y)
        else tri(part,x,b[++k%n],y)
      }
    }
    function close(part,row,p) {
      const tip=vertex(p)
      row.forEach((i,j)=>tri(part,i,row[(j+1)%row.length],tip))
    }

    // Leave windows in the bent trunk for the two pedicels and three leaf stalks.
    const trunk=[
      [0,486,181,21],[1,525,170,20],[4,580,140,19],[10,629,102,20],
      [16,666,69,23],[23,698,41,25],[32,731,16,28],[42,763,-4,30],
      [53,796,-21,32],[65,826,-31,34,.22],[88,864,-40,36,.54],
      [122,905,-26,39,.79],[134,917,-20,41,.83],[139,922,-17,36,.83]
    ].map(([x,y,z,r,a=0])=>ring(12,t=>{
      const lean=.46*clamp((y-865)/40)*r*sin(t)
      return [x+r*cos(t)*cos(a)+lean*sin(a),y-r*cos(t)*sin(a)+lean*cos(a),z-r*sin(t)]
    }))
    const holes=[[5,0],[6,4],[3,7],[8,5],[7,10]]
    for(let i=0;i<trunk.length-1;i++) {
      const a=trunk[i],b=trunk[i+1]
      for(let j=0;j<12;j++) {
        if(holes.some(([h,s])=>i===h&&(j-s+12)%12<3)) continue
        const k=(j+1)%12
        tri(wood,a[j],a[k],b[j])
        tri(wood,a[k],b[k],b[j])
      }
    }
    close({tag:'cut'},trunk.at(-1),[138,921,-18])
    function branch(index,path,end) {
      const [h,s]=holes[index]
      let row=range(8,j=>trunk[h+(j>=4)][(s+(j<4?j:7-j))%12])
      let u=V.sub(points[row[3]],points[row[0]])
      path.forEach(([x,y,z,r],i)=>{
        const axis=V.norm(V.sub(path[i+1]||end,path[i-1]||points[row[1]]))
        const v=V.norm(V.cross(axis,u))
        u=V.cross(v,axis)
        const next=ring(8,a=>V.mad(V.mad([x,y,z],u,r*cos(a)),v,r*sin(a)))
        join(wood,row,next)
        row=next
      })
      return row
    }

    for(const [i,side] of [0,1,-1].entries()) {
      const gold=!side,tag=gold?'gold':'ruby'
      const cx=side*302,cz=gold?181:-190, height=gold?462:472
      const center=[cx,height/2,cz], neck=[side*241,height+23,cz+22*abs(side)]
      let prev=gold?trunk[0].slice().reverse():branch(i-1,side>0?[
        [65,679,-5,22],[89,618,-51,22],[128,565,-106,21],[180,527,-142,20],[222,509,-161,17]
      ]:[
        [-14,721,-18,22],[-89,680,-70,20],[-156,623,-128,20],[-207,551,-155,19],[-232,518,-165,17]
      ],neck)
      if(!gold) {
        const base=ring(10,a=>[neck[0]+17*cos(a),neck[1],neck[2]+17*sin(a)])
        join(wood,prev,base)
        prev=base
      }
      const cap={tag:'cap',neck},phase=.36+side*.22
      for(const [r,lift,h,curl] of [[49,9,16,10],[84,29,9,24],[96,77,2,72],[83,42,-6,16],[57,9,-9,1]]) {
        const row=ring(30,a=>{
          const t=a+phase, lobe=((1+cos(5*a))/2)**1.4
          const radius=r+lift*lobe
          return [neck[0]+radius*cos(t),height+h+curl*lobe*(1+.19*sin(2*t))+side*.2*radius*cos(t),neck[2]+radius*sin(t)]
        })
        join(cap,prev,row)
        prev=row
      }

      // Two polar charts meet at the widest ring. Keep the dimples continuous across the equator.
      const top={tag,center,side,uv:[]},bottom={tag,center,side,uv:[]}
      function disk(part,row,r,angle=0) {
        row.forEach((v,j)=>{
          const a=turn*j/row.length+angle
          part.uv[v]=[(165+(part===bottom?330:0)+r*cos(a))/1024,(171+i*341+r*sin(a))/1024]
        })
      }
      disk(top,prev,25,phase)
      for(let j=0;j<18;j++) {
        const t=.355+j*(PI-.355)/18, y=cos(t)
        const row=ring(24,a=>{
          const ripple=cos(7*a+.6*cos(5*t)+i)*sin(5*t)+.52*cos(5*a-8*t+i)
          const r=(gold?227:216)*sin(t)**.93*(1+(gold?.128:-.055)*y+(gold?.021:.048)*ripple)
          return [cx-side*61*max(y,0)**2+r*cos(a),height*.5*(1+y)+side*.2*r*cos(a)*max(y,0),
            cz+abs(side)*22*max(y,0)**2+1.058*r*sin(a)]
        })
        if(j<=8) disk(top,row,36+15.6*j)
        if(j>=8) disk(bottom,row,16.08*(18-j))
        join(j<=8?top:bottom,prev,row)
        prev=row
      }
      const pole=vertex([cx,0,cz])
      disk(bottom,[pole],0)
      prev.forEach((v,j)=>tri(bottom,v,prev[(j+1)%prev.length],pole))
    }

    function leaf(index,path,o,tip,width,bow,tilt) {
      const d=V.norm(V.sub(tip,o)),L=V.dist(tip,o)
      const u=V.norm(V.cross([0,tilt,1],d)),n=V.cross(d,u)
      const part={tag:'leaf',o,d,u,L,width,bow}
      let prev=branch(index+2,path,o)
      const front={...part,uv:[]},back={...part,back:true,uv:[]}
      const set=(face,v,t,s)=>face.uv[v]=[(666+351*t)/1024,(56+index*222+(face.back?111:0)+50*s)/1024]
      const profile=[.13,.53,.79,.96,.84,1,.88,.91,.72,.74,.52,.28]
      profile.forEach((w,i)=>{
        const t=[0,.08,.17,.29,.32,.47,.49,.64,.66,.78,.8,.91][i]
        const arch=sin(PI*t)
        const row=ring(12,a=>{
          const s=cos(a)
          const h=arch*(44-34*abs(s)+11*s*(t-.4))+sin(a)*(9+12*arch)
          return V.mad(V.mad(V.mad(o,d,t*L),u,s*width*w+bow*arch),n,h)
        })
        row.forEach((v,j)=>{
          if(j<=6) set(front,v,t,w*cos(j*turn/12))
          if(j===0||j>=6) set(back,v,t,w*cos(j*turn/12))
        })
        if(!i) join(wood,prev,row)
        else for(let j=0;j<12;j++) {
          const f=j<6?front:back,k=(j+1)%12
          tri(f,prev[j],prev[k],row[j])
          tri(f,prev[k],row[k],row[j])
        }
        prev=row
      })
      const end=vertex(tip)
      for(const f of [front,back]) set(f,end,1,0)
      prev.forEach((v,j)=>tri(j<6?front:back,v,prev[(j+1)%12],end))
    }
    leaf(0,[[-21,672,120,12],[-42,700,129,10]],[-65,711,134],[-290,529,123],87,-15,.4)
    leaf(1,[[1,796,-17,16],[-21,771,-14,15]],[-47,752,-10],[-408,868,8],116,-26,.32)
    leaf(2,[[89,769,27,15],[101,730,40,14]],[111,693,54],[476,661,75],100,20,.44)

    const scaled=points.map(p=>p.map(x=>x*.001))
    if(!options) {
      const mesh=K.sceneMeshes.create({id,positions:scaled.flat(),indices:faces.flat(),uvs:points.flatMap(()=>[0,0]),
        materials:Object.entries(palette).map(([id,[r,g,b]])=>({id,color:r*65536+g*256+b})),
        faceMaterials:parts.map(p=>Object.keys(palette).indexOf(p.tag))})
      return B.finish({meshes:[mesh],cam:{target:[0,.475,0],dist:2.45,pitch:.14,yaw:.28}})
    }
    if(faces.length>options.targetTriangles || min(...scaled.map(p=>p[1]))!==0)
      throw Error(name+' has '+faces.length+' triangles. Check budget and ground.')
    const small=free.map(i=>faces[i])
    const normals=small.map(([a,b,c])=>V.norm(V.cross(V.sub(points[b],points[a]),V.sub(points[c],points[a]))))
    unwrap(points,small,normals,{size:356,margin:.015}).uvs.forEach((face,j)=>{
      uvs[free[j]]=face.map(([x,y])=>[(664+356*x)/1024,(667+356*y)/1024])
    })
    const S=K.sculpt(makeSculpt(B))
    S.box([0,.475,0],[.53,.475,.43],{r:[1,2,3]})
    const mesh=K.model.fromSculpt(S,{name,topology:{points:scaled,faces},fur:false})
    Object.assign(mesh,{uvs,bakeUVs:true,closed:true})
    mesh.sampleSurface=(pos,normal,f)=>{
      const p=V.mul(pos,1000),[x,y,z]=p
      const item=parts[f],{tag}=item
      const dab=B.n3(x*.029,y*.029,z*.029)-.5,grain=B.n3(x*.18,y*.18,z*.18)-.5
      let rgb=palette[tag],roughness=.56,emission,light=1+.07*grain+.11*dab
      if(item.center) {
        const gold=tag==='gold'
        const [a,b,c]=V.mul(V.sub(p,item.center),1/222)
        const core=clamp(1.1-hypot(a+.05,b-.06))
        const warm=.1+.5*core+.05*b+.075*dab+.06*cos(6*a+3*b)*cos(8*b)
        rgb=gold?mix([106,36,3],[245,170,5],warm):mix([95,12,38],[193,41,51],warm)
        // Layer reflected light over the warm, refracted crescent near the base.
        const crescent=hypot(a+.11,b-.08)-.85+.06*sin(6*a-4*b)
        const glow=exp(-66*crescent*crescent)*clamp((a-b)*1.4)
        const cells=clamp(.54+.25*cos(9*a+3*b)+.27*sin(11*b-5*a)+.17*dab)
        const flare=glow*(.36+.68*cells)+.34*cells*core
        rgb=mix(rgb,gold?[255,216,54]:[253,106,48],flare*(gold?.84:.54))
        const gleam=(u,v,w,h)=>clamp(1.52-1.08*hypot((a-u+1.34*u*(b-v))/w,(b-v)/h))
        const glint=max(gleam(-.4,.47,.216,.232),gleam(-.12,.71,.112,.049),
          gleam(.53,.47,.05,.119)*.55,gleam(-.8,.06,.03,.079)*.58)*clamp(abs(c)*2)
        const angle=atan2(c,a),lat=9*b+.41*cos(4*angle+item.side)+.25*sin(6*angle)
        const lon=9*angle+.84*cos(9*b+item.side)
        const lobe=(.5+.5*cos(lat))*(.5+.5*cos(lon))
        const bump=(gold?.12:.31)*clamp(1.2-abs(b))
        rgb=mix(rgb,gold?[255,211,64]:[251,127,106],bump*lobe*1.24)
        light*=1+bump*.28*(sin(lat)-.5*sin(lon))
        const rim=clamp((hypot(a,b)-.78)*4)
        rgb=mix(rgb,gold?[255,180,46]:[230,103,128],.52*rim)
        rgb=mix(rgb,[255,247,223],glint*.76)
        light*=.92-.28*clamp((b-.62)*3)
        roughness=.18+.028*dab
        if(gold) {
          const e=.026+.13*core+.21*flare+.145*gleam(0,.12,.32,.39)
          emission=[e,e*.51,e*.009]
        }
        light*=.72+.28*clamp(y/108)
      } else if(tag==='leaf') {
        const {d,u,L,width,o,bow,back}=item,q=V.sub(p,o)
        const t=clamp(V.dot(q,d)/L),s=(V.dot(q,u)-bow*sin(PI*t))/width
        const phase=4.8*t-1.55*abs(s)+.52*s*s
        const rib=clamp(1-abs(s)*14),vein=clamp(1-abs(phase-round(phase))*10)
        rgb=mix([16,55,25],[121,151,61],.13+.66*t+.14*s+.16*dab)
        rgb=mix(rgb,[161,188,78],.47*rib+.44*vein*(1-abs(s)))
        light*=(back?.71:1)*(.96-.087*cos(phase*turn)-.13*s*s)
        normal=V.norm(V.mad(V.mad(normal,d,.19*sin(phase*turn)),u,Math.sign(s)*.17*rib))
      } else if(tag==='cap') {
        const t=V.dist(p,item.neck)/164
        rgb=mix([29,58,13],[125,143,33],t)
      } else if(tag==='wood') {
        const streak=sin(11*atan2(normal[2],normal[0])+2*dab)
        rgb=mix([58,29,18],[133,87,49],.42+.3*normal[1]+.13*streak+.25*dab)
      } else light*=.66+.12*cos(.45*hypot(x-139,y-922,z+17))
      return {color:rgb.map(c=>clamp(c*light/255)**2.2),normal,roughness,emission,metallic:0}
    }
    return mesh
  }
  return {id,name,seed:127,build:seed=>build(seed),model:(seed,opts={})=>build(seed,opts)}
}
