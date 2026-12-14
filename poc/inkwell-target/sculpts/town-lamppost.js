const { PI, sin, cos, abs, min, max, hypot, floor } = Math
const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const clamp=t=>min(1,max(0,t))
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*clamp(t))
const palette={
  oak:[141,90,51], plank:[141,86,54], rail:[131,79,45], stone:[185,164,133],
  soil:[39,61,23], leaf:[111,149,45], coral:[235,64,53], cream:[241,223,178],
  gold:[247,159,16], pollen:[255,193,44], iron:[70,62,60], bolt:[121,110,100],
  bronze:[106,67,37], brass:[191,136,61], glass:[255,183,62]
}

module.exports=({KIT:K,makeBuilder,makeSculpt})=>{
  const id='town-lamppost', name='Beacon Town Lamp Post & Planter', V=K.V
  function build(seed,options) {
    const B=makeBuilder(seed), points=[], faces=[], paint=[]
    const rand=i=>{const t=sin(i*127.1+seed)*43758.5453; return t-floor(t)}
    const point=p=>points.push(p)-1
    function tri(tag,a,b,c) {
      faces.push([a,b,c])
      paint.push(tag)
    }
    function arc(tag,row,tip) {
      for(let i=1;i<row.length;i++) tri(tag,row[i-1],row[i],tip)
    }
    function fan(tag,row,tip) {
      row.forEach((a,i)=>tri(tag,a,row[(i+1)%row.length],tip))
    }
    // A branch replaces one panel and inherits all four of its edges.
    function join(tag,a,b,branch) {
      let i=0,j=0
      while(i<a.length || j<b.length) {
        const x=a[i%a.length], y=b[j%b.length]
        const next=(i+1)*b.length-(j+1)*a.length
        if(next===0 && branch) {
          const q=[x,a[(i+1)%a.length],b[(j+1)%b.length],y]
          if(branch(q,i)) { i++; j++; continue }
        }
        if(next<=0) tri(tag,x,a[++i%a.length],y)
        else tri(tag,x,b[++j%b.length],y)
      }
      return b
    }
    const center=row=>V.mul(row.reduce((s,i)=>V.add(s,points[i]),[0,0,0]),1/row.length)
    const cap=(tag,row)=>fan(tag,row,point(center(row)))
    const rotate=([x,y,z],side)=>[[x,y,z],[z,y,-x],[-x,y,-z],[-z,y,x]][side]
    const four=fn=>range(4,i=>fn(i).map(p=>point(rotate(p,i)))).flat()
    const square=(y,r,c)=>four(()=>[[-r+c,y,r],[r-c,y,r]])

    // The limestone shoes and caps stand proud of the recessed boards.
    let rim
    for(const [y,inset,gap,tag,corner] of [
      [0,.025,.034],[.026,0,.036,'rail'],[.145,0,.036,'rail'],
      [.166,.014,.042,'rail'],[.192,.026,.061,'plank','oak'],
      [.699,.026,.061,'plank','oak'],[.72,.012,.035,'rail','oak'],
      [.74,0,.024,'rail'],[.891,0,.024,'rail'],[.915,.022,.022,'rail']
    ]) {
      const row=four(i=>{
        const x=(i%2?.525:.675)-inset, z=(i%2?.675:.525)-inset
        return [[.21-x,y,z-gap],[x-.21,y,z-gap],[x-.189,y,z],
          [x-.024,y,z],[x,y,z-.024],[x,y,z-.189]]
      })
      if(!rim) {
        const middle=point([0,0,0])
        for(let i=0;i<24;i+=6) {
          tri('rail',row[i+1],row[i],middle)
          arc('stone',[row[(i+6)%24],...row.slice(i+2,i+6).reverse()],row[i+1])
          tri('rail',row[(i+6)%24],row[i+1],middle)
        }
      } else join(corner||'stone',rim,row,([a,b,c,d],j)=>{
        if(j%6) return false
        tri(tag,a,b,c)
        tri(tag,a,c,d)
        return true
      })
      rim=row
    }
    const bed=(y,w,d)=>four(i=>range(6,j=>[(i%2?d:w)*(j/3-1),y,i%2?w:d]))
    const lip=bed(.915,.534,.384)
    for(let i=0;i<24;i+=6) {
      const corner=lip[(i+6)%24]
      arc('rail',[...lip.slice(i,i+6).reverse(),rim[i]],rim[i+1])
      tri('rail',rim[i+1],corner,lip[i+5])
      for(let j=i+1;j<i+6;j++) tri('stone',rim[j],rim[(j+1)%24],corner)
    }

    // Each shoot grows out of a cell in the soil. The blades fold along a central rib.
    function shoot(base,tier,j) {
      const key=tier*24+j, o=center(base)
      const a=Math.atan2(o[0],o[2])+.05*(rand(key)-.5)
      const out=[sin(a),0,cos(a)], side=[cos(a),0,-sin(a)]
      const at=(w,y,d)=>point(V.mad(V.mad(V.add(o,[0,y,0]),out,d),side,w))
      const bud=tier===1 && j%3===1 || tier===3 && j%6===2
      if(!bud) {
        const underBud=tier===0 && j%3===1 || tier===2 && j%6===2
        // Tuck the blades next to the larger blossoms beneath their petals.
        const tuck=[30,32,42,45,81].includes(key)
        const h=underBud?(tier===0?.094:.225):
          [.143,.25,.335,.395][tier]+.09*(rand(key+70)-.5)-(key===26?.052:tuck?.115:0)
        const l=tier===2 && underBud?.132:[30,42,45].includes(key)?.132:[.263,.235,.179,.106][tier]+.066*(rand(key+140)-.5)
        const w=[.065,.052,.043,.032][tier]*(1-.21*sin(a)**6)*(.91+.14*rand(key+240))
        const bend=.031*(rand(key+76)-.5)
        const tag={kind:'leaf',o,side,w,key}
        const blade=(t,width,y,d)=>range(6,i=>{
          const b=(i-1)*PI/3
          return at(w*width*sin(b)+bend*t,y-.016*cos(b),d+(underBud?.012:.023)*cos(b))
        })
        const mid=join(tag,base,blade(.46,1,h*.74,l*.40))
        const end=join(tag,mid,blade(.78,.72,h*.96,l*.76))
        fan(tag,end,at(bend,h-(tier===0?.039:0),l))
        return
      }
      const high=tier===3, pitch=high?.65:.51
      const n=[sin(a)*cos(pitch),sin(pitch),cos(a)*cos(pitch)], up=V.cross(n,side)
      const c=V.add(V.mad(o,out,high?.187:.226),[0,(high?.395:.214)+.05*rand(key),0])
      const kind=high?['cream','coral','gold','cream'][floor(j/6)]:['gold','coral','gold','cream','coral','gold','cream','coral'][floor(j/3)]
      const r=.112+.017*rand(key+46), petal={kind,c,r,n}
      const flower=(count,fn)=>range(count,i=>{
        const [radius,z]=fn(i), b=2*PI*i/count-PI/2
        return point(V.mad(V.mad(V.mad(c,side,radius*cos(b)),up,radius*sin(b)),n,z))
      })
      const stalk=join('leaf',base,flower(6,()=>[.025,-.055]))
      const back=join(petal,stalk,flower(24,i=>[r*(i%4?i%2?.73:.82:.32),i%4?-.017:-.025]))
      const edge=join(petal,back,flower(24,i=>[r*(i%4?i%2?.89:1:.39),i%4?.01+.008*sin(i):-.006]))
      const crown=join(petal,edge,flower(24,i=>[r*(i%4?i%2?.68:.78:.31),i%4?.031:.002]))
      const disc=join(petal,crown,flower(6,()=>[.032,.021]))
      const heart=join('pollen',disc,flower(6,()=>[.025,.043]))
      fan('pollen',heart,point(V.mad(c,n,.052)))
    }
    const layer=t=>range(24,j=>{
      const a=(j-3)*PI/12, k=(sin(a)**4+cos(a)**4)**(-.25)
      return point([(.52-.333*t)*k*sin(a),.92+.04*t,(.37-.183*t)*k*cos(a)])
    })
    let root=join('soil',lip,layer(0))
    for(let i=0;i<4;i++) {
      const t=(i+1)/4
      const row=layer(t)
      root=join('soil',root,row,(q,j)=>{shoot(q,i,j); return true})
    }
    let post=square(.968,.144,.021)
    for(let i=0;i<4;i++) {
      const row=root.slice(i*6,i*6+6), a=post[2*i], b=post[2*i+1]
      arc('soil',row.slice(0,4),a)
      arc('soil',[...row.slice(3),root[(i*6+6)%24]],b)
      tri('soil',row[3],b,a)
      tri('soil',root[(i*6+6)%24],post[(2*i+2)%8],b)
    }
    function bolt(q) {
      const o=center(q), n=V.norm([o[0],0,o[2]]), u=[n[2],0,-n[0]]
      const ring=(r,d)=>range(8,i=>{
        const a=i*PI/4-3*PI/4
        return point(V.add(V.mad(V.mad(o,u,r*cos(a)),n,d),[0,r*sin(a),0]))
      })
      const foot=join('iron',q,ring(.036,.001))
      const head=join('bolt',foot,ring(.031,.018))
      fan('bolt',head,point(V.mad(o,n,.029)))
    }
    let arm
    for(const [y,r,tag] of [
      [1.43,.139],[1.92,.123],[2.46,.13],[2.96,.121],[3.665,.127],
      [3.684,.148,'iron'],[3.704,.153,'iron'],[3.842,.153,'iron'],
      [3.859,.14,'iron'],[3.864,.131,'iron'],[4.078,.145],[4.1,.121]
    ]) {
      const row=square(y,r,.019)
      if(!tag && y<3.6) row.forEach((v,i)=>{
        points[v][0]+=.011*sin(y*5+i*.4)
        points[v][2]+=.008*sin(y*7+i)
      })
      post=join(tag||'oak',post,row,(q,i)=>{
        if(y===3.665 && i===0) {
          const plate=[[-.06,2.98],[.06,2.98],[.06,3.661],[-.06,3.661]].map(([x,Y])=>point([x,Y,.153]))
          const seat=q.map((v,j)=>point([j===0||j===3?-.067:.067,j<2?2.967:3.663,.132]))
          join('oak',q,seat)
          cap('iron',join('iron',seat,plate))
          return true
        }
        if(y!==3.842 || i%2) return false
        if(i===0) arm=q
        else bolt(q)
        return true
      })
    }
    cap('oak',post)

    // Scroll sections keep their width across the bend in the YZ plane.
    const bar=(z,y,t,w,d=w)=>[[-w,-d],[w,-d],[w,d],[-w,d]].map(([x,h])=>
      point([x,y+h*cos(t),z-h*sin(t)]))
    function curl(q,path) {
      let row=q
      for(const [i,[z,y,r]] of path.entries()) {
        const a=path[max(0,i-1)], b=path[min(path.length-1,i+1)]
        row=join('iron',row,bar(z,y,Math.atan2(b[1]-a[1],b[0]-a[0]),r))
      }
      cap('iron',row)
    }
    const scrolls=[
      [.268,.335,[[.298,3.704,.023],[.288,3.65,.022],[.254,3.625,.022],[.217,3.636,.023],
        [.203,3.67,.022],[.219,3.701,.02],[.249,3.698,.016],[.253,3.682,.01]]],
      [.491,.57,[[.456,3.702,.025],[.388,3.651,.025],[.322,3.575,.026],[.263,3.47,.026],
        [.215,3.345,.026],[.202,3.235,.027],[.223,3.164,.027],[.28,3.131,.028],[.338,3.148,.027],
        [.362,3.2,.026],[.346,3.253,.025],[.304,3.271,.024],[.273,3.247,.02],[.275,3.213,.014],[.294,3.207,.009]]],
      [.575,.644,[[.686,3.686,.023],[.724,3.646,.024],[.734,3.596,.024],[.72,3.556,.023],[.686,3.537,.022],
        [.65,3.546,.022],[.63,3.578,.021],[.641,3.607,.019],[.67,3.61,.015],[.68,3.594,.011]]]
    ]
    let hanger
    const lamp=.902
    arm=join('iron',arm,bar(.178,3.773,0,.056))
    for(const z of [.205,.268,.335,.491,.57,.575,.644,.828,.873,.931,.98]) {
      const r=z===.828?.044:z>=.873?.042:.035
      arm=join('iron',arm,bar(z,3.773,0,r),(q,i)=>{
        if(i!==0) return false
        const scroll=scrolls.find(s=>s[1]===z)
        if(scroll) curl(q,scroll[2])
        else if(z===.931) hanger=q
        else return false
        return true
      })
    }
    curl(arm,[[1.043,3.774,.037],[1.104,3.805,.036],[1.138,3.865,.035],
      [1.13,3.934,.034],[1.086,3.979,.033],[1.025,3.989,.031],[.979,3.957,.03],
      [.972,3.909,.028],[1.003,3.88,.026],[1.039,3.889,.019],[1.044,3.911,.013]])

    // A continuous iron link has openings above and below for the arm and roof.
    let link, first, crown
    for(let i=0;i<=12;i++) {
      const a=(i-.5)*PI/6
      const row=i===12?first:bar(lamp+.102*sin(a),3.59+.115*cos(a),-a,.026)
      if(i===0) first=row
      else join('iron',link,row,(q,j)=>{
        if(j!==2) return false
        const socket=[q[1],q[0],q[3],q[2]]
        if(i===1) join('iron',hanger,socket)
        else if(i===7) crown=[q[2],q[3],q[0],q[1]]
        else return false
        return true
      })
      link=row
    }

    // The corner stiles and the recessed glass share a tapered, four-sided section.
    function lantern(y,r) {
      const c=r*.12, s=r*.24
      return range(4,i=>[[-r+s,r*.94],[r-s,r*.94],[r-s*.72,r],[r-c,r],[r,r-c],[r,r-s*.72]]
        .map(([x,z])=>point(V.add(rotate([x,y,-z],(4-i)%4),[0,0,lamp])))).flat()
    }
    for(const [y,r,tag] of [
      [3.51,.036,'bronze'],[3.481,.05,'brass'],[3.428,.033,'bronze'],[3.412,.064,'brass'],[3.369,.064,'bronze'],
      [3.353,.089,'brass'],[3.334,.088,'bronze'],[3.245,.181,'bronze'],
      [3.222,.213,'brass'],[3.184,.213,'bronze'],[3.173,.177,'brass'],
      [3.15,.172,'bronze'],[3.13,.169,'brass'],[2.831,.125,'glass'],
      [2.811,.127,'bronze'],[2.804,.145,'brass'],[2.77,.145,'bronze'],
      [2.751,.119,'brass'],[2.7,.058,'bronze'],[2.682,.042,'brass']
    ]) {
      const row=lantern(y-.066,r)
      crown=join(tag,crown,row,(q,i)=>{
        if(tag!=='glass' || i%6===0) return false
        tri('bronze',q[0],q[1],q[2])
        tri('bronze',q[0],q[2],q[3])
        return true
      })
    }
    const knob=join('brass',crown,range(8,i=>{
      const a=2*PI*i/8-3*PI/4
      return point([.052*cos(a),2.585,lamp+.052*sin(a)])
    }))
    fan('bronze',knob,point([0,2.538,lamp]))

    const tags=paint.map(p=>p.kind||p)
    if(!options) {
      const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),uvs:points.flatMap(()=>[0,0]),
        materials:Object.entries(palette).map(([id,[r,g,b]])=>({id,color:r*65536+g*256+b})),
        faceMaterials:tags.map(t=>Object.keys(palette).indexOf(t))})
      return B.finish({meshes:[mesh],cam:{target:[0,2.05,.26],dist:9,pitch:.28,yaw:-.88}})
    }
    if(faces.length>options.targetTriangles || min(...points.map(p=>p[1]))!==0)
      throw new Error(name+' exceeds the triangle budget or misses the ground')
    const S=K.sculpt(makeSculpt(B))
    S.box([0,1,0],[1,1,1],{r:[1,2,3]})
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces},fur:false,targetTriangles:options.targetTriangles})
    Object.assign(mesh,{closed:true,smooth:false,chartGroups:tags})
    // Blend the petal and iron highlights, keeping hard edges along the joinery.
    const normals=faces.map(([a,b,c])=>V.norm(V.cross(V.sub(points[b],points[a]),V.sub(points[c],points[a]))))
    const incident=points.map(()=>[])
    faces.forEach((face,i)=>face.forEach(v=>incident[v].push(i)))
    mesh.cornerNormals=faces.map((face,i)=>face.map(v=>{
      const n=normals[i], tag=tags[i]
      const round=tag==='iron' && points[v][2]>.17 || tag==='bolt' || tag==='pollen' || paint[i].c
      const limit=round?-.19:tag==='leaf'?.25:.78
      const near=incident[v].filter(j=>tags[j]===tag && V.dot(n,normals[j])>limit)
      return V.norm(near.reduce((sum,j)=>V.add(sum,normals[j]),[0,0,0]))
    }))
    const noise=(x,y,z)=>B.n3(x,y,z)-.5
    mesh.sampleSurface=(p,n,f)=>{
      const [x,y,z]=p, tag=tags[f], item=paint[f]
      const wash=noise(x*6,y*5,z*6), dab=noise(27*x,28*y,26*z), grain=noise(84*x,77*y,85*z)
      let rgb=palette[tag], light=1+.12*dab+.08*grain, roughness=.79, metallic=0, emission
      if(tag==='rail'||tag==='oak'||tag==='plank') {
        const rail=tag==='rail', front=abs(n[2])>abs(n[0])
        const t=front?x:z, l=rail?t:y, s=rail?y:t
        const post=tag==='oak' && y>.95
        const knot=post?hypot((t+.043*sin(4*y))*35,(y-(front?1.79:2.43))*8):10
        const w=s+.012*sin(9*l+14*s)+.025*wash+.007*sin(17*l+29*s)+.019*clamp(1-knot*.49)
        const fiber=noise(95*w,l*4,front?4:7), vein=noise(w*32,l*2,15)
        light+=.23*fiber+.28*vein+.048*sin(206*w+6*vein)+.12*wash
        if(tag==='plank') {
          const u=t/(front?.439:.289)*(front?4:3)+.027*wash
          const seam=abs(sin(PI*u))
          light*=(.93+.22*(rand(floor(u))-.5))*(1-.57*clamp(1-seam*3.5)+.13*clamp(1-abs(seam-.33)*6))
          light*=.54+.46*clamp(min(y-.18,.71-y)*11)
          light*=.76+.24*clamp(((front?.439:.289)-abs(t))*18)
        }
        if(post) {
          light*=.60+.40*clamp(min(y-1.07,abs(y-3.78)-.069)*6)
          light*=1-.38*clamp(1-knot*2.3)-.21*clamp(1-abs(knot-.86)*6)+.11*clamp(1-abs(knot-1.12)*5)
        }
        if(rail) light*=.76+.24*clamp(y*8)
        n=V.norm(V.mad(n,rail?[0,1,0]:front?[1,0,0]:[0,0,1],.21*fiber+.11*vein))
      } else if(tag==='stone') {
        light+=.19*wash+.12*dab+.09*n[1]-.24*clamp(1-y*8)-.08
        n=V.norm(V.add(n,[.13*dab,.12*grain,.12*wash]))
      } else if(tag==='leaf') {
        if(item.o) {
          const {o,side,w,key}=item, q=V.sub(p,o), t=clamp(V.len(q)*3.8)
          const rib=V.dot(q,side)/w
          rgb=mix([22,59,27],mix([43,94,34],[132,167,55],rand(key+45)),t*1.27)
          light+=.23*clamp(1-9*abs(rib))-.09*abs(rib)+.14*n[1]
        } else rgb=[52,93,27]
      } else if(item.c) {
        const q=V.sub(p,item.c), h=V.dot(q,item.n), r=V.len(V.mad(q,item.n,-h))/item.r
        rgb=mix([199,78,19],rgb,(r-.18)*1.9)
        light+=.12+3*h
        roughness=.54
      } else if(tag==='glass') {
        const u=min(abs(x),abs(z-lamp))/(.125+.147*(y-2.765))
        const hot=clamp(1-.92*hypot(u,(y-2.896)*5.1)+.083*dab)
        rgb=mix([225,118,25],[255,221,123],hot)
        emission=[1.05,.44,.068].map(c=>c*(.19+.81*hot))
        roughness=.24
      } else if(['iron','bolt','bronze','brass'].includes(tag)) {
        light+=.23*wash+.19*n[1]+.17*clamp(n[1]*3)*abs(n[0])
        metallic=.54
        roughness=.35+.14*grain
      }
      return {color:rgb.map(c=>clamp(c*light/255)**2.2),normal:n,metallic,roughness,emission}
    }
    return mesh
  }
  return {id,name,seed:143,build:seed=>build(seed),model:(seed,opts={})=>build(seed,opts)}
}
