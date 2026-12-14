const {PI,sin,cos,abs,min,max,hypot,exp,atan2}=Math
const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const clamp=t=>min(1,max(0,t))
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*clamp(t))
const palette={
  front:[73,32,60], back:[83,33,66], edge:[59,20,45], loop:[76,32,62],
  wood:[98,59,36], brass:[145,100,48], bronze:[74,39,22], rope:[116,82,51],
  gold:[181,123,51], bevel:[203,146,69], gem:[176,109,38], lip:[197,137,57]
}

// Crown coordinates follow the tilted lower rim, in hundredths of its width.
const tilt=.24, scale=.00625, cx=.043, cy=1.055
const local=(x,y)=>[((x-cx)*cos(tilt)+(y-cy)*sin(tilt))/scale,((y-cy)*cos(tilt)-(x-cx)*sin(tilt))/scale]
const outline=[
  ...range(17,i=>[-49*cos(i*PI/16),-11*sin(i*PI/16)]),
  [49,15],[55,23],[53,32],[58,49],[65,65],[47,55],[46,47],[42,42],[38,40],
  [35,49],[38,55],[33,65],[25,56],[27,50],[20,43],[16,48],[12,57],[10,65],
  [15,76],[2,94],[-12,74],[-6,65],[-8,55],[-12,46],[-17,40],[-21,49],[-19,56],
  [-28,65],[-32,55],[-29,50],[-32,38],[-37,40],[-42,46],[-43,56],[-62,67],
  [-54,49],[-51,34],[-53,26],[-48,18]
]
function distance(x,y,ring=outline) {
  let d=Infinity, inside=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const [a,b]=ring[j], [u,v]=ring[i], dx=u-a, dy=v-b
    const t=clamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy))
    d=min(d,(x-a-t*dx)**2+(y-b-t*dy)**2)
    if((b>y)!==(v>y) && x<a+dx*(y-b)/dy) inside=!inside
  }
  return Math.sqrt(d)*(inside?-1:1)
}

module.exports=({KIT:K,makeBuilder,makeSculpt})=>{
  const id='stray-banner', name='Wildreach Stray Crown Banner', V=K.V
  function build(seed,options) {
    const B=makeBuilder(seed), points=[], faces=[], tags=[]
    const point=p=>points.push(p)-1
    function tri(tag,a,b,c) {
      faces.push([a,b,c])
      tags.push(tag)
    }
    function quad(tag,a,b,c,d) {
      tri(tag,a,b,c)
      tri(tag,a,c,d)
    }
    function join(tag,row,next,skip=()=>false) {
      row.forEach((v,i)=>{
        const j=(i+1)%row.length
        if(!skip(i)) quad(tag,v,row[j],next[j],next[i])
      })
      return next
    }
    function cap(tag,row,tip) {
      row.forEach((v,i)=>tri(tag,v,row[(i+1)%row.length],tip))
    }
    // Hold the cloth taut under the badge, gathering it into the two sleeves.
    const width=.574, cols=28, rows=25, tab=5, bar=2.3
    const hem=x=>.418*(1-abs(x)/width)+.018*(1-x/width)
    const top=x=>2.176-.039*clamp(1-(x/.46)**2)**2
    const edge=y=>width-.014*sin(y*PI/2.17)**2+.006*sin(y*6.5)*sin(y*PI/2.17)
    function drape(x,y) {
      const fold=x+.017*sin(4*y+6*x), gather=clamp((y-1.47)*1.65)
      const roll=.038*sin(16*fold+1.1*y)+.009*cos(29*fold-2*y)
      const cowl=.023*cos(18*(y-1.21*x*x))+.007*sin(36*(abs(x)-.23*y))
      const taut=clamp((hypot(x*2.1,(y-1.27)*1.42)-.53)*2.5)
      return -.011+((.23+.77*taut)*roll+gather*(cowl-roll*.55))*clamp((2.18-y)*6)
    }
    const cloth=(x,y,s)=>point([x,y,drape(x,y)+s*.012])
    const bottom=range(cols+1,i=>{
      let x=(i*2/cols-1)*width
      const nick=i<cols/2?7:21
      if(abs(i-nick)===1) x=(nick-cols/2)*width*2/cols+(i-nick)*.014
      return [x,hem(x)+(i===nick?(i===7?.055:.084):0)]
    })
    const samples=[]
    const panels=[1,-1].map(s=>{
      const grid=range(rows+1,j=>range(cols+1,i=>{
        const u=i*2/cols-1, t=j===1?.059:j/rows
        const y=j===0?bottom[i][1]:hem(u*width)*(1-t)+top(u*width)*t
        const x=j===0?bottom[i][0]:u*edge(y)+.009*sin(y*4)*sin(t*PI)
        if(s>0 && i>3 && i<cols-3 && j>6 && j<21) {
          if(distance(...local(x,y))>3.5) samples.push(cloth(x,y,s))
          return
        }
        return cloth(x,y,s)
      }))
      for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) {
        if(s>0 && i>=3 && i<cols-3 && j>=6 && j<21) continue
        const a=grid[j], b=grid[j+1]
        if(s>0) quad('front',a[i],a[i+1],b[i+1],b[i])
        else quad('back',a[i],b[i],b[i+1],a[i+1])
      }
      return grid
    })
    const [front,back]=panels
    for(let i=0;i<cols;i++) {
      quad('edge',front[0][i+1],front[0][i],back[0][i],back[0][i+1])
      if(i>=tab && i<cols-tab) quad('edge',front[rows][i],front[rows][i+1],back[rows][i+1],back[rows][i])
    }
    for(let j=0;j<rows;j++) {
      quad('edge',front[j][0],front[j+1][0],back[j+1][0],back[j][0])
      quad('edge',front[j+1][cols],front[j][cols],back[j][cols],back[j+1][cols])
    }

    // Replace the central patch with a continuous bevel, domed face and cut stones.
    const patch=[...front[6].slice(3,-3),...range(14,i=>front[7+i][cols-3]),
      ...front[21].slice(3,-3).reverse(),...range(14,i=>front[20-i][3])]
    const badge=([u,v],h=0)=>{
      const x=cx+scale*(u*cos(tilt)-v*sin(tilt)), y=cy+scale*(v*cos(tilt)+u*sin(tilt))
      return point([x,y,drape(x,y)+.012+h])
    }
    const dome=u=>.096-.000016*u*u
    const foot=outline.map(p=>badge(p))
    // Constrain both seams and keep the cloth samples between them for the folds.
    const ids=[...patch,...foot,...samples]
    const xy=i=>points[i].slice(0,2), boundary=patch.map(xy)
    const links=(ring,start)=>ring.map((_,i)=>[i+start,(i+1)%ring.length+start])
    const {triangles}=K.procedural.geometry.delaunay(ids.map(xy),{
      constraints:[...links(patch,0),...links(foot,patch.length)]
    })
    for(const t of triangles) {
      const vertices=t.map(i=>ids[i])
      const [x,y]=V.mul(vertices.reduce((sum,i)=>V.add(sum,points[i]),[0,0,0]),1/3)
      if(distance(x,y,boundary)>0) continue
      if(distance(...local(x,y))>0) tri('front',...vertices)
    }
    const wall=join('bronze',foot,outline.map(p=>badge(p,dome(p[0])-.016)))
    const inset=outline.map(([x,y],i)=>{
      const normal=([a,b])=>[(y-b)/hypot(x-a,y-b),(a-x)/hypot(x-a,y-b)]
      const a=normal(outline[(i+1)%outline.length]), b=normal(outline.at(i-1))
      const k=1.72/max(.48,1-a[0]*b[0]-a[1]*b[1])
      return [x+k*(a[0]-b[0]),y+k*(a[1]-b[1])]
    })
    const face=join('bevel',wall,inset.map(p=>badge(p,dome(p[0]))))
    const holes=[]
    for(const [x,y,w,h] of [[1,32,9,13],[2,76,5.5,8],[-45,26,3,6],[46,25,3,6]]) {
      const diamond=(r,d)=>[[x,y-h*r],[x+w*r,y],[x,y+h*r],[x-w*r,y]].map(p=>badge(p,dome(p[0])+d))
      const base=diamond(1,0)
      holes.push(base)
      const rim=join('bronze',base,diamond(.78,.009))
      cap('gem',rim,badge([x,y],dome(x)+.033))
    }
    const oval=(w,h,d)=>range(32,i=>{
      const a=i*PI/16, u=w*cos(a)
      return badge([u,1+h*sin(a)],dome(u)+d)
    })
    const band=oval(46,9.5,0)
    holes.push(band)
    const lip=join('lip',band,oval(44,7,.016))
    const fillet=join('lip',lip,oval(43,6,.016))
    const shadow=join('bronze',fillet,oval(41,4.7,.009))
    cap('bronze',shadow,badge([0,1],dome(0)+.002))
    const rings=[face,...holes], gold=rings.flat()
    for(const t of K.procedural.geometry.triangulatePolygon(rings.map(r=>r.map(xy))).triangles)
      tri('gold',...t.map(i=>gold[i]))

    // The lower quarter of each sleeve and rope collar opens into its hanging part.
    function tassel(root,s) {
      const knot=1.635-.043*s
      let row=root
      const center=y=>s*(.641+.015*(bar-y)**2)
      for(const [y,r] of [[2.18,.026],[1.94,.022],[knot+.049,.022],[knot+.031,.04],
        [knot+.008,.044],[knot-.006,.036],[knot-.018,.045],[knot-.039,.042],[knot-.05,.033]]) {
        row=join('rope',row,range(10,i=>{
          const a=(i-2)*PI/5
          return point([center(y)-r*cos(a),y,-r*sin(a)])
        }))
      }
      // Divide the knot into three closed roots for the splayed fringe.
      for(const [k,ids] of [[-1,[0,1,2,3,4]],[0,[9,0,4,5]],[1,[5,6,7,8,9]]]) {
        let strand=ids.map(i=>row[i])
        const end=knot-.21+.045*abs(k)+.013*s*k
        for(const [t,r] of [[.23,.014],[.76,.016],[.94,.011]]) {
          strand=join('rope',strand,ids.map((_,i)=>{
            const a=2*PI*(i-(k<0?2:k>0?-0.5:1.5))/ids.length
            return point([center(end)+k*(.024+.026*t)-r*cos(a),knot-.05+(end-knot+.05)*t,
              -r*sin(a)+(k?-.006:.016)*t])
          }))
        }
        cap('rope',strand,point([center(end)+k*.049,end,k?-.006:.016]))
      }
    }
    const shaft=(x,r)=>range(16,i=>point([x,bar-r*cos(i*PI/8),-r*sin(i*PI/8)]))
    const profile=[[.355,.061,'wood'],[.368,.06,'bronze'],[.375,.085,'loop'],[.58,.087,'loop'],
      [.589,.061,'loop'],[.6,.062,'wood'],[.614,.083,'brass'],[.668,.084,'rope'],
      [.677,.066,'brass'],[.691,.066,'bronze'],[.706,.099,'brass'],[.716,.095,'brass'],[.755,.1,'brass'],
      [.782,.075,'brass'],[.793,.039,'bronze']]
    let prev
    for(const s of [-1,1]) for(const [i,[x,r]] of (s<0?[...profile.entries()].reverse():profile.entries())) {
      const ring=shaft(x*s,r), j=s<0?i+1:i
      if(!prev) cap('brass',ring.slice().reverse(),point([-.801,bar,0]))
      else {
        const open=j===3||j===7
        join(profile[j][2],prev,ring,k=>open && (k<2 || k>=14))
        if(open) {
          const arc=a=>[14,15,0,1,2].map(k=>a[k])
          if(j===7) tassel([...arc(prev),...arc(ring).reverse()],s)
          else {
            const start=s<0?0:cols-tab
            const strip=grid=>grid[rows].slice(start,start+tab+1)
            const sleeve=[...strip(back),...strip(front).reverse()]
            const rim=[...arc(prev),...arc(ring).reverse()]
            const mid=sleeve.map((v,k)=>{
              const t=(k<=tab?k:11-k)/tab
              return point([points[prev[0]][0]+.205*t,bar-.096,(k<=tab?-1:1)*(.046+.005*sin(PI*t))])
            })
            for(const [k,a] of [[0,11],[5,5]]) {
              const lo=mid[a], hi=mid[(a+1)%12]
              tri('loop',rim[k+2],hi,lo)
              for(let h=0;h<4;h++) tri('loop',rim[k+h],rim[k+h+1],h<2?lo:hi)
              const l=rim[k+4], r=rim[(k+5)%10], m=(a+1)%12
              tri('loop',l,r,mid[m+2])
              for(let h=0;h<tab;h++) tri('loop',h<2?l:r,mid[m+h+1],mid[m+h])
            }
            join('loop',mid,sleeve)
          }
        }
      }
      prev=ring
    }
    cap('brass',prev,point([.801,bar,0]))

    if(!options) {
      const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),uvs:points.flatMap(()=>[0,0]),
        materials:Object.entries(palette).map(([id,[r,g,b]])=>({id,color:r*65536+g*256+b})),
        faceMaterials:tags.map(t=>Object.keys(palette).indexOf(t))})
      return B.finish({meshes:[mesh],cam:{target:[0,1.2,0],dist:5.3,pitch:.1,yaw:.25}})
    }
    if(faces.length>options.targetTriangles || min(...points.map(p=>p[1]))!==0)
      throw new Error(name+' has '+faces.length+' triangles. Check budget and ground plane.')
    const S=K.sculpt(makeSculpt(B))
    S.box([0,1,0],[1,1,1],{r:[1,2,3]})
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces},fur:false,targetTriangles:options.targetTriangles})
    Object.assign(mesh,{closed:true,smooth:false,chartGroups:tags})
    const normals=faces.map(([a,b,c])=>V.norm(V.cross(V.sub(points[b],points[a]),V.sub(points[c],points[a]))))
    const incident=points.map(()=>[])
    faces.forEach((face,i)=>face.forEach(v=>incident[v].push(i)))
    mesh.cornerNormals=faces.map((face,i)=>face.map(v=>{
      const n=normals[i]
      if(tags[i]==='gem') return n
      const near=incident[v].filter(j=>tags[j]===tags[i] && V.dot(n,normals[j])>.63)
      return V.norm(near.reduce((sum,j)=>V.add(sum,normals[j]),[0,0,0]))
    }))
    const noise=(x,y,z)=>B.n3(x,y,z)-.5
    mesh.sampleSurface=([x,y,z],n,f)=>{
      const tag=tags[f], wash=noise(x*6,y*6,z*6), grain=noise(x*117,y*113,z*119)
      let rgb=palette[tag], light=1+.09*wash+.1*grain, metallic=0, roughness=.8
      if(tag==='front'||tag==='back'||tag==='loop') {
        const weave=sin(500*x)*sin(508*y)
        const side=edge(y)-abs(x-.009*sin(4*y)*sin(PI*y/2.17))
        const dist=min(side,(y-hem(x))*.81,top(x)-y)
        const line=abs(dist-.079)
        const thread=sin(498*(x+y))
        const gather=clamp((y-1.36)*1.65)
        light+=.035*weave+.135*sin(16*x+1.1*y)+.105*cos(18*(y-1.21*x*x))*gather
        light+=.067*sin(32*(abs(x)-.51*(y-1.38)))*gather
        light*=.83+.17*clamp(y*.91)
        n=V.norm(V.add(n,[.042*weave,.068*grain,0]))
        if(tag==='loop') {
          light*=1-.21*clamp((abs(abs(x)-.4775)-.084)*54)
        } else {
          light*=1-.36*clamp(1-dist*64)-.23*clamp(1-line*31)
          light*=1-.17*clamp(1-abs(dist-.018)*175)-.24*clamp(1-(top(x)-y)*17)
          if(line<.019) {
            const stitch=clamp((.019-line)*250)
            rgb=mix(rgb,[137,94,50],stitch)
            light+=(1.07-.23*(line/.018)**2+.075*thread+.08*grain-light)*stitch
            metallic=.32*stitch
            roughness-=.25*stitch
          }
          const [u,v]=local(x,y)
          if(abs(u)<85 && v>-32 && v<110) {
            const d=distance(u,v)
            if(tag==='front') light*=1-.4*clamp(1-d/7)-.24*clamp(1-d/2)
            else {
              const stitch=clamp(1.7-abs(d)*1.4)*clamp(.8+.65*sin(220*x+330*y))
              rgb=mix(rgb,[177,95,107],stitch)
              light+=.14*clamp(1-abs(d+1)*.94)-.19*clamp(1-abs(d-1)*.87)
              n=V.norm(V.add(n,[0,.22*stitch,0]))
            }
          }
        }
      } else if(tag==='wood') {
        const w=y+.006*sin(x*13+26*y)+.002*sin(x*26)
        light+=.23*noise(4*x,w*61,7)+.082*sin(287*w)+.15*n[1]-.4*clamp((abs(x)-.297)*15)
      } else if(tag==='rope') {
        const phase=3*atan2(z,abs(x)-.641-.015*(bar-y)**2)+y*131
        light+=.16*sin(phase)-.21*clamp(1-abs(sin(phase*.5))*5)+.15*n[1]
        n=V.norm(V.add(n,[0,.19*cos(phase),0]))
      } else if(tag!=='edge') {
        metallic=.58
        roughness=.33+.08*grain
        const [u,v]=local(x,y)
        const a=y>2.18?(abs(x)-.719)*81:(u+.13*v+12)*.101
        light+=.14*n[1]+.12*cos(a)+.18*exp(-((cos(a)-.95)**2)*45)
        if(tag==='brass') {
          const ridge=abs(x)-.71
          light+=.22*exp(-((ridge-.002)**2)*19000)-.32*exp(-((ridge-.009)**2)*51000)
          light-=.21*clamp((.702-abs(x))*28)
        }
        if(tag==='gold'||tag==='bevel') {
          const rear=abs(u-(u>0?30:-25))
          const valley=v-(u>0?34:32)-.041*rear*rear
          if(rear<14 && valley>0) rgb=tag==='gold'?[109,65,31]:[128,82,39]
          light+=.18*clamp(1-abs(valley+1)*.6)*clamp((14-rear)*.5)
          const rim=v-1-11*Math.sqrt(max(0,1-(u/47)**2))
          light-=.25*clamp(1-abs(rim-1)*.27)+.18*clamp((abs(u)-31)*.064)
          light+=.2*clamp(1-abs(rim-4)*.57)
          if(tag==='bevel') light-=.32*clamp(-n[1]*2)
        }
        if(tag==='gem') light+=.44*n[0]+.35*n[1]-.13
      }
      return {color:rgb.map(c=>clamp(c*light/255)**2.2),normal:n,metallic,roughness}
    }
    return mesh
  }
  return {id,name,seed:143,build:seed=>build(seed),model:(seed,opts={})=>build(seed,opts)}
}
