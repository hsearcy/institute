const {abs,min,max,cos,sin,PI,atan2,hypot,round,ceil}=Math
const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const clamp=t=>min(1,max(0,t))
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*clamp(t))
const oval=(x,y,w,h,n=16)=>range(n,i=>[x+w*cos(2*PI*i/n),y+h*sin(2*PI*i/n)])
function rect(x,y,w,h,r,n=4) {
  return range(4,k=>range(n+1,i=>{
    const a=(k+i/n)*PI/2
    return [x+(k===0||k===3?w-r:r-w)+r*cos(a),y+(k<2?h-r:r-h)+r*sin(a)]
  })).flat()
}
const leather=[133,73,55], trim=[157,93,63], red=[162,44,55], gold=[216,166,92]
const colors={hide:leather,pocket:red,flap:leather,binding:trim,strap:leather,handle:leather,
  edge:[96,44,31],tab:trim,keeper:trim,brass:gold,map:[218,186,139],inside:[137,86,46],pouch:[153,51,44]}

module.exports=({KIT:K,makeBuilder,makeSculpt})=>{
  const id='collectible-satchel', name='Explorer Satchel', V=K.V
  function build(seed,options) {
    const B=makeBuilder(seed), points=[], faces=[], tags=[], charts=[], keys=new Map()
    function vertex(p) {
      const key=p.map(v=>round(v*1e5)).join(',')
      if(!keys.has(key)) keys.set(key,points.push(p)-1)
      return keys.get(key)
    }
    function chart(tag,w,h) {
      const uv=[]
      charts.push({start:faces.length,w,h,uv})
      return (tri,coords)=>{
        faces.push(tri)
        tags.push(tag)
        uv.push(coords)
      }
    }
    // Cut out each attachment footprint. Its entire boundary becomes part of the next sweep.
    function panel(tag,outline,place,holes=[],extra=[]) {
      const loops=[outline,...holes], sites=[...loops.flat(),...extra]
      const bounds=[0,1].map(i=>sites.map(p=>p[i]))
      const [x,y]=bounds.map(a=>min(...a))
      const emit=chart(tag,max(...bounds[0])-x,max(...bounds[1])-y)
      const ids=sites.map(p=>vertex(place(...p))), constraints=[]
      let start=0
      for(const loop of loops) {
        loop.forEach((_,i)=>constraints.push([start+i,start+(i+1)%loop.length]))
        start+=loop.length
      }
      const {triangles}=K.procedural.geometry.delaunay(sites,{constraints})
      for(const tri of triangles) {
        const [u,v]=[0,1].map(k=>tri.reduce((s,i)=>s+sites[i][k],0)/3)
        const inside=poly=>{
          let hit=false
          poly.forEach(([a,b],i)=>{
            const [c,d]=poly[(i+1)%poly.length]
            if((b>v)!==(d>v) && u<a+(c-a)*(v-b)/(d-b)) hit=!hit
          })
          return hit
        }
        if(inside(outline)&&!holes.some(inside))
          emit(tri.map(i=>ids[i]),tri.map(i=>[sites[i][0]-x,sites[i][1]-y]))
      }
    }
    function sweep(tag,rows,loop=true) {
      const grid=rows.map(row=>(loop?[...row,row[0]]:row).map(vertex))
      const lengths=lines=>{
        const out=[0]
        for(let i=1;i<lines[0].length;i++)
          out.push(out.at(-1)+lines.reduce((a,line)=>a+V.dist(points[line[i]],points[line[i-1]]),0)/lines.length)
        return out
      }
      const u=lengths(grid), v=lengths(grid[0].map((_,i)=>grid.map(row=>row[i])))
      const emit=chart(tag,u.at(-1),v.at(-1))
      for(let i=1;i<grid.length;i++) for(let j=1;j<grid[i].length;j++) {
        const a=grid[i-1],b=grid[i], l=u[j-1],r=u[j],d=v[i-1],t=v[i]
        emit([a[j-1],a[j],b[j]],[[l,d],[r,d],[r,t]])
        emit([a[j-1],b[j],b[j-1]],[[l,d],[r,t],[l,t]])
      }
    }
    const front=z=>(x,y)=>[x,y,z]
    const row=(outline,place)=>outline.map(p=>place(...p))
    const sides=[-1,1]
    const bag=r=>rect(0,360,466-r,360-r,110-r,6)
    const body=[[-246,54],[-242,33],[-230,16],[-213,4],[-192,0],[110,0],
      [131,4],[148,16],[160,33],[164,54]].map(([z,r])=>row(bag(r),front(z)))
    panel('hide',bag(54),front(-246))
    sweep('hide',body.slice(0,5))
    sweep('hide',body.slice(5))
    for(let k=0;k<4;k++)
      sweep('hide',body.slice(4,6).map(r=>r.slice(7*k,7*k+7)),false)
    const base=[[-356,-192],[356,-192],[356,110],[-356,110]]
    panel('hide',base,(x,z)=>[x,0,z])
    const root=[[-340,-108],[340,-108],[340,87],[-340,87]]
    panel('hide',base,(x,z)=>[x,720,z],[root])
    const pocket=r=>rect(0,340,365-r,267-r,107-r,6)
    panel('hide',bag(54),front(164),[pocket(0)])
    sweep('pocket',[[164,0],[183,0],[211,4],[229,14],[238,29],[241,48]]
      .map(([z,r])=>row(pocket(r),front(z))))
    panel('pocket',pocket(48),front(241))

    // Unroll the lid in (x,t). Bend the hide around the crown and let the centre hang lower.
    const turn=260+145*PI/2, back=turn+242
    const drop=x=>84*(x/435)**2
    const lid=d=>(x,t)=>{
      const a=clamp((t-260)/(turn-260))*PI/2
      if(t>back) {
        const b=(t-back)/180
        return [x,585+(180+d)*cos(b),-126-(180+d)*sin(b)]
      }
      return [x,620+(145+d)*sin(a)+min(0,t-260)+drop(x)*clamp(1-t/260)**2,
        116+(145+d)*cos(a)-max(0,t-turn)]
    }
    const hem=r=>{
      const q=rect(0,341,434-r,421-r,131-r,6)
      // The long edges need samples on the roll and along the curved hem.
      return q.flatMap(([x,y],i)=>{
        const p=[x,y+80]
        if(i===13||i===27) return [p,...(i===13?[665,570,turn,450,412,374,336,298,260,195]:
          [195,260,298,336,374,412,450,turn,570,665]).map(t=>[x,t])]
        if(i===20) return [p,...range(11,j=>[(j-5)*51,r])]
        return [p]
      })
    }
    const feet=s=>rect(250*s,610,78,49,24,3)
    const tongue=rect(0,147,44,34,17,3)
    for(const d of [-14,18]) {
      const fill=[80,152,228,260,298,336,374,412,450,turn,550,685,back,770,804].flatMap(t=>
        [-352,-290,-175,-92,0,92,175,290,352].filter(x=>
          !(d<0&&t>=turn&&abs(x)<341) && !(d>0&&t===152&&x===0)).map(x=>[x,t]))
      panel(d<0?'edge':'flap',hem(13),lid(d),d<0?[root.map(([x,z])=>[x,turn+116-z])]:
        [tongue,...sides.map(feet)],fill)
    }
    sweep('edge',[row(root,(x,z)=>[x,720,z]),row(root,(x,z)=>[x,751,z])])
    sweep('binding',[[-14,13],[-10,4],[-3,0],[8,1],[15,5],[18,13]].map(([d,r])=>row(hem(r),lid(d))))

    // Flattened grip with flared ends. The section twists through the arch, keeping its broad face up.
    const grip=[]
    const arch=[[250,783,78,49],[250,796,76,47],[245,803,63,44],[228,811,42,42],
      [205,825,26,41],[184,847,21,40],[160,873,19,39],[134,895,19,39],
      [104,912,19,39],[71,923,19,39],[36,930,19,39],[0,932,19,39]]
    const path=[...arch.slice(0,-1).map(([x,...p])=>[-x,...p]),...arch.slice().reverse()]
    path.forEach(([x,y,w,h],i)=>{
      const a=path[max(0,i-1)],b=path[min(path.length-1,i+1)]
      const end=[PI/2,PI/2,1.5,1.19,.87,.75][min(i,path.length-1-i)]
      const angle=end?Math.sign(-x)*end:atan2(b[1]-a[1],b[0]-a[0])
      grip.push(row(rect(0,0,w,h,min(w*.65,24),3),(u,v)=>[x+u*sin(angle),y-u*cos(angle),turn+116-610+v]))
    })
    sweep('handle',grip)

    // The free end bends back towards the canvas below the buckle.
    const tab=r=>rect(0,337,71-r,237-r,61-r,6).flatMap((p,i)=>
      i===13?[p,...[440,368,299,226,177].map(y=>[p[0],y])]:
      i===27?[p,...[177,226,299,368,440].map(y=>[p[0],y])]:[p])
    const belt=d=>(x,y)=>[x,y,286+d-34*clamp((334-y)/151)]
    const anchor=row(tongue,lid(18)).map(([x,y])=>[x,y])
    const catchPlate=rect(0,411,38,6,4,2), keeper=rect(0,228,52,15,8,2)
    panel('edge',tab(9),belt(0),[anchor])
    sweep('tab',[row(tongue,lid(18)),row(anchor,belt(0))])
    sweep('tab',[[0,9],[4,1],[17,0],[23,4],[25,10]].map(([d,r])=>row(tab(r),belt(d))))
    panel('tab',tab(10),belt(25),[catchPlate,keeper],[[0,334],[0,299],[0,177]])
    const loop=(w,h)=>rect(0,228,w,h,9,3)
    panel('edge',loop(84,24),belt(30),[keeper])
    sweep('keeper',[row(keeper,belt(25)),row(keeper,belt(30))])
    sweep('keeper',[[30,84,24],[40,85,24],[50,80,21],[52,75,16]].map(([d,w,h])=>row(loop(w,h),belt(d))))
    panel('keeper',loop(75,16),belt(52))

    const buckle=r=>rect(0,335,83+r,76+r,19+r,5)
    const pin=oval(0,411,9,7,10)
    for(const z of [315,341]) panel('brass',buckle(8),front(z),[buckle(-8),z===315?catchPlate:pin])
    sweep('brass',[row(catchPlate,belt(25)),row(catchPlate,front(315))])
    for(const s of sides) sweep('brass',[[315,8],[320,13],[328,15],[336,13],[341,8]]
      .map(([z,r])=>row(buckle(s*r),front(z))))
    const tip=[[411,341,9,7,0],[411,350,11,9,.3],[405,358,11,10,1],
      [391,360,10,9,1.57],[359,354,10,9,1.77],[353,353,6,6,1.77]]
    const prong=tip.map(([y,z,w,h,a])=>row(oval(0,0,w,h,10),(u,v)=>[u,y+v*cos(a),z+v*sin(a)]))
    sweep('brass',prong)
    panel('brass',oval(0,0,6,6,10),(u,v)=>[u,353+v*cos(1.77),353+v*sin(1.77)])

    const gusset=[[-192,110],[110,110],[110,610],[-192,610]]
    const pouchRows=[[138,76,36],[151,103,42],[182,123,45],[230,131,45],
      [348,130,44],[410,125,43],[422,131,44],[445,131,44],[452,126,43]]
    const heights=pouchRows.map(([y])=>y)
    const pouchBase=[...heights.map(y=>[-21,y]),...heights.map(y=>[-177,y]).reverse()]
    for(const s of sides) {
      const side=(z,y)=>[s*466,y,z]
      const mount=rect(54,555,44,36,15,2), toe=rect(54,139,43,19,10,2)
      panel('hide',gusset,side,[mount,toe,...(s>0?[pouchBase]:[])])
      // The two sides of a brass link bridge sockets in the lug and the hanging strap.
      const section=(x,y,a)=>(u,v)=>[s*(x+v*sin(a)),y+v*cos(a),54+u]
      const lug=[[466,555,0,44,36,15],[481,555,.05,45,37,16],[497,550,.35,44,32,15],[511,540,.65,39,36,13]]
      const sling=[[466,139,0,43,19,10],[492,120,.5,44,18,10],[535,98,.35,45,18,10],
        [576,89,.02,47,19,10],[608,95,-.39,48,20,10],[631,113,-.89,48,22,11],
        [641,142,-1.33,46,24,11],[643,178,-1.57,42,28,12],[640,226,-1.74,39,32,12],
        [630,280,-1.87,36,34,12],[611,346,-1.98,34,36,12],[592,380,-2.1,34,37,12],
        [580,396,-2.18,31,39,12]]
      for(const part of [lug,sling]) {
        sweep('strap',part.map(([x,y,a,w,h,r])=>row(rect(0,0,w,h,r,2),section(x,y,a))))
        const [x,y,a,w,h,r]=part.at(-1)
        panel('strap',rect(0,0,w,h,r,2),section(x,y,a),sides.map(t=>oval(10*t,(part===lug?19:-21)*t,11,11,8)))
      }
      for(const t of sides) {
        const link=[[511,540,.65,19],[524,530,.72,30],[534,516,.86,35],[545,499,1.04,36],
          [554,477,1.18,32],[562,453,1.22,26],[568,427,1.12,22],[574,410,1,21],[580,396,PI-2.18,21]]
        sweep('brass',link.map(([x,y,a,r])=>row(oval(t*10,t*r,11,11,8),section(x,y,a))))
      }
    }

    // Right gusset pocket, with an open rolled map and a dark recessed centre.
    const pouch=(w,r)=>[[466,-177],[466,-21],...range(7,i=>{
      const a=(6-i)*PI/12
      return [466+w-r+r*cos(a),-21-r+r*sin(a)]
    }),...range(7,i=>[466+w-r+r*cos(i*PI/12),-177+r-r*sin(i*PI/12)])]
    const level=y=>(x,z)=>[x,y,z]
    sweep('pouch',pouchRows.map(([y,w,r])=>row(pouch(w,r).slice(1).concat([[466,-177]]),level(y))),false)
    panel('pouch',pouch(76,36),level(138))
    const scroll=oval(530,-99,58,54,24)
    panel('edge',pouch(126,43),level(452),[scroll])
    const paper=(h,r)=>(u,v)=>[530+h*.29+u*r,452+h-.29*u*r-.34*v*r*clamp((h-215)/80),-99+v*r]
    const circle=oval(0,0,1,1,24)
    const roll=[[23,56],[36,57],[260,62],[292,64],[297,68],[305,68],[311,64],[312,54],[308,50],[297,48],[299,42],[295,39],[216,35]]
    sweep('map',[row(scroll,level(452)),...roll.slice(0,9).map(p=>row(circle,paper(...p)))])
    sweep('inside',roll.slice(8).map(p=>row(circle,paper(...p))))
    panel('inside',circle.map(([u,v])=>[u*35,v*35]),paper(216,1))

    // Orient the connected surface from the back panel and reject broken or detached seams.
    const edges=new Map(), links=faces.map(()=>[])
    faces.forEach((tri,i)=>tri.forEach((a,j)=>{
      const b=tri[(j+1)%3], key=min(a,b)*points.length+max(a,b)
      if(!edges.has(key)) edges.set(key,[])
      edges.get(key).push([i,a])
    }))
    for(const pair of edges.values()) {
      const [[i,a],[j,b]=[]]=pair
      if(pair.length!==2) throw Error('Open seam on '+tags[i]+' at '+points[a])
      links[i].push([j,a===b])
      links[j].push([i,a===b])
    }
    const flip=[true], queue=[0]
    for(const i of queue) for(const [j,same] of links[i]) if(flip[j]===undefined) {
      flip[j]=flip[i]!==same
      queue.push(j)
    }
    if(queue.length!==faces.length) throw Error('Detached surface')
    faces.forEach((tri,i)=>{if(flip[i]) tri.reverse()})
    // Convert the pattern dimensions to world units, with the buckle facing +Z.
    for(const p of points) {
      p[0]*=.000815
      p[1]*=.00098
      p[2]=(p[2]-59)*.00095
    }
    if(!options) {
      const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),uvs:points.flatMap(()=>[0,0]),
        materials:Object.entries(colors).map(([id,[r,g,b]])=>({id,color:r*65536+g*256+b})),
        faceMaterials:tags.map(t=>Object.keys(colors).indexOf(t))})
      return B.finish({meshes:[mesh],cam:{target:[0,.47,0],dist:2.55,pitch:.14,yaw:.35}})
    }
    if(faces.length>options.targetTriangles||min(...points.map(p=>p[1]))!==0)
      throw Error(name+' has '+faces.length+' triangles. Check budget and ground.')

    const uvs=[]
    charts.sort((a,b)=>min(b.w,b.h)-min(a.w,a.h))
    function pack(density) {
      let x=4,y=4,height=0
      for(const c of charts) {
        const rotate=c.h>c.w
        const w=max(4,ceil(density*max(c.w,c.h))), h=max(4,ceil(density*min(c.w,c.h)))
        if(x+w>1020) { x=4; y+=height+5; height=0 }
        if(x+w>1020||y+h>1020) return false
        c.uv.forEach((tri,i)=>{
          const f=c.start+i
          uvs[f]=tri.map(([u,v])=>[(x+w*(rotate?1-v/c.h:u/c.w))/1024,(y+h*(rotate?u/c.w:v/c.h))/1024])
          if(flip[f]) uvs[f].reverse()
        })
        height=max(height,h)
        x+=w+5
      }
      return true
    }
    let density=.5
    while(density>0&&!pack(density)) density-=.005
    if(density<=0) throw Error('UV atlas overflow')
    const S=K.sculpt(makeSculpt(B))
    S.box([0,.47,0],[.55,.47,.3],{r:[1,2,3]})
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces},fur:false})
    const normals=points.map(()=>[0,0,0])
    for(const tri of faces) tri.forEach((a,i)=>{
      const u=V.sub(points[tri[(i+1)%3]],points[a]),v=V.sub(points[tri[(i+2)%3]],points[a])
      const cross=V.cross(u,v)
      normals[a]=V.mad(normals[a],V.norm(cross),atan2(V.len(cross),V.dot(u,v)))
    })
    Object.assign(mesh,{uvs,normals:normals.map(n=>V.norm(n)),bakeUVs:true,closed:true})
    mesh.sampleSurface=(p,n,f)=>{
      const tag=tags[f], x=p[0]/.000815, y=p[1]/.00098,z=p[2]/.00095+59, a=abs(x)
      const grain=B.n3(x*.28,y*.28,z*.28)-.5, mottling=B.n3(x/72,y/65,z/62)-.5
      const dab=B.n3(x/18,y/13,z/21)-.5
      let rgb=colors[tag],light=.73+.085*grain+.085*mottling+.05*dab,metallic=0,roughness=.49+.14*grain
      const fade=(d,r)=>clamp(1-abs(d)/r)
      // Follow a round corner at constant stitch spacing, including the curved hem.
      function seam(u,v,w,h,r,inset,thread=true) {
        const dx=u-w+r,dy=v-h+r
        const d=r-min(0,max(dx,dy))-hypot(max(0,dx),max(0,dy))
        const along=dx<=0?u:w-r+(dy<=0?PI*r/2-dy:r*atan2(dx,dy))
        const line=d-inset
        light*=1-.48*fade(d,9)+.21*fade(d-9,8)-.27*fade(line,8)
        if(thread) {
          const stitch=clamp(1.35-hypot(max(0,abs(along-31*round(along/31))-6)/4,line/4))
          rgb=mix(rgb,[218,153,104],stitch*.83)
          light+=stitch*.21
        }
        return d
      }
      if(tag==='brass') {
        metallic=.69
        roughness=.245+.08*grain
        light=.57+.3*n[1]+.1*n[2]+.08*mottling+.32*fade(n[1]-.27,.18)
        if(a<16&&z>342) light+=.13
      } else if(tag==='map'||tag==='inside') {
        const v=z+99, h=(y-452+.29*(x-530)+.34*v*clamp((y-664)/77))/1.0841, u=x-530-.29*h
        const angle=atan2(v,u),r=hypot(u,v)
        light=.79+.07*grain+.08*mottling-.32*clamp((78-h)/68)
        if(h>303) light*=1-.6*fade(r-57-1.1*angle,2.7)
        if(tag==='inside') light*=.33+.67*clamp((h-226)/80)+.42*fade(r-44,5)
        if(tag==='map'&&h<305) {
          const seam=u-.21*h+34
          light*=1-.45*fade(seam,5)+.16*fade(seam-6,4)-.15*fade(h-291,3)
          if(abs(h-57)<13) {
            rgb=leather
            light*=.83+.43*fade(h-65,5)
          }
        }
      } else if(tag==='flap') {
        const t=y<620?y-360-drop(x)*clamp((620-y)/260)**2:
          z>116?260+145*atan2(y-620,z-116):z>=-126?turn+116-z:back+180*atan2(-126-z,y-585)
        const rim=seam(a,abs(t-421),434,421,131,32)
        if(rim<24) rgb=trim
        light+=.045*fade(t-120,105)*cos(x/38+t/40)
        const panel=seam(a,abs(t-415-23*(x/245)**2),245,302,98,20)
        if(panel>0) {
          light+=.056+.043*fade(t-287,150)
          n=V.norm([n[0]+.18*Math.sign(x)*fade(panel-7,9),n[1]-.16*fade(panel-7,9),n[2]])
        }
        light*=1-.43*clamp(1-hypot(max(a-25,0),max(y-526,0))/77)
        light*=1-.34*fade(a-250,109)*fade(t-610,95)
        light+=.065*fade(t-365,120)
      } else if(tag==='pocket') {
        const rim=seam(a,abs(y-340),365,267,107,38)
        if(rim<20) rgb=[128,37,39]
        roughness=.84
        const weave=sin(x*.92)*cos(y*.89)
        light+=weave*.029
        light*=.55+.45*clamp((360+drop(x)-y)/99)
        light*=1-.47*clamp(1-hypot(max(0,a-82),max(106-y,0))/41)
        n=V.norm([n[0]+.07*grain,n[1]+.05*weave,n[2]])
      } else if(tag==='hide') {
        if(abs(z+41)>170) {
          const rim=seam(a,abs(y-360),445,341,89,14,z<0)
          if(rim<0) light*=.84
          if(z>0) light*=.58+.45*clamp((hypot(max(a-258,0),max(180-y,0))-105)/58)
        } else {
          light*=.78+.15*fade(z+41,140)
          light*=1-.4*fade(z-54,85)*fade(y-555,70)
          if(x>0) light*=1-.43*fade(z+99,148)*clamp((502-y)/66)
        }
        light*=.77+.23*clamp(y/85)
      } else if(tag==='tab') {
        seam(a,abs(y-337),71,237,61,16)
        const hole=hypot(x,y-287)
        if(hole<14) rgb=mix([34,13,11],trim,clamp((hole-9)/4))
        light*=1-.46*fade(y-405,30)-.35*fade(y-256,27)-.27*fade(y-227,39)
        light*=1-.28*fade(a-10,19)*fade(y-371,54)
      } else if(tag==='keeper') {
        light*=1-.38*fade(abs(y-228)-18,5)
      } else if(tag==='strap') {
        light*=1-.46*fade(abs(z-54)-38,5)+.18*fade(abs(z-54)-32,4)
        if(y>200&&y<377) {
          const u=a-613+(y-342)*.31
          light*=1-.31*fade(abs(u)-26,4)*clamp((z-68)/11)
          const r=hypot(u,y-342)
          if(r<17&&z>68) {rgb=gold;metallic=.5;light=.91-.33*r/17+.16*(y-342)/17}
        }
      } else if(tag==='handle') {
        light*=1-.34*fade(abs(z+6)-31,4)
        if(y<809) {
          light*=.74
          const r=hypot(a-286,z+6)
          if(r<19) {rgb=gold;metallic=.54;light=.89-.31*r/19}
        }
      } else if(tag==='pouch') {
        light*=1-.54*fade(y-424,9)-.27*clamp((y-420)/40)+.12*fade(y-441,5)
        if(y>423) rgb=leather
        if(y<180) light*=.81
      } else if(tag==='edge') light*=.69
      return {color:rgb.map(c=>clamp(c*light/255)**2.2),normal:n,roughness,metallic}
    }
    return mesh
  }
  return {id,name,seed:89,build:seed=>build(seed),model:(seed,opts={})=>build(seed,opts)}
}
