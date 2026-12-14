const { PI, sin, cos, abs, min, max, hypot, floor, exp } = Math
const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const clamp=t=>min(1,max(0,t))
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*clamp(t))
const palette={
  post:[103,68,45], rail:[102,67,44], cut:[150,117,78], end:[122,84,51],
  rim:[32,23,22], bolt:[51,46,47], turf:[58,64,25], grass:[101,125,38], stone:[135,111,90],
  split:[61,35,23]
}

module.exports=({KIT:K,makeBuilder,makeSculpt})=>{
  const id='wooden-fence', name='Wildreach Rustic Wooden Fence', V=K.V
  function build(seed,options) {
    const B=makeBuilder(seed), points=[], faces=[], tags=[]
    const rand=i=>{const v=sin(i*127.1+seed)*43758.5453; return v-floor(v)}
    const point=p=>points.push(p)-1
    const center=row=>V.mul(row.reduce((sum,i)=>V.add(sum,points[i]),[0,0,0]),1/row.length)
    function tri(tag,a,b,c) {
      faces.push([a,b,c])
      tags.push(tag)
    }
    function fan(tag,row,p=center(row)) {
      const tip=point(p)
      row.forEach((a,i)=>tri(tag,a,row[(i+1)%row.length],tip))
    }
    // Each fitting takes the place of a face, sharing its boundary with the timber.
    function join(tag,base,row,branch) {
      const count=row.length/base.length
      base.forEach((a,i)=>{
        const b=base[(i+1)%base.length], j=i*count, k=(j+count)%row.length
        if(branch && branch([a,b,row[k],row[j]],i)) return
        for(let t=1;t<count;t++) tri(tag,a,row[j+t],row[j+t-1])
        tri(tag,a,b,row[j+count-1])
        tri(tag,b,row[k],row[j+count-1])
      })
      return row
    }
    const section=(w,d,c)=>[[-w+c,d],[w-c,d],[w,d-c],[w,-d+c],[w-c,-d],[-w+c,-d],[-w,-d+c],[-w,d-c]]
    const postX=.93, levels=[.492,1.091]
    function bolt(q,s) {
      const [x,y,z]=center(q)
      const ring=(r,h)=>range(12,i=>{
        const a=(i-5.5)*PI/6
        return point([x+s*r*cos(a),y+r*sin(a),z+s*h])
      })
      let row=join('post',q,ring(.057,0))
      row=join('rim',row,ring(.054,.009))
      row=join('bolt',row,ring(.045,.022))
      row=join('bolt',row,ring(.029,.031))
      fan('bolt',row,[x,y,z+s*.036])
    }

    function sprout(q,i,j,count,key,stone) {
      const [x,,z]=center(q), dx=[0,1,0,-1][i], dz=[1,0,-1,0][i]
      const at=(u,y,v)=>[x+u*dz+v*dx,y,z-u*dx+v*dz]
      if(stone) {
        const size=i===0?.43:1
        let row=q
        for(const [y,r] of [[0,.91],[.012,1],[.052,.87],[.081,.49]]) {
          row=join('stone',row,range(8,k=>{
            const a=(k-.5)*PI/4, radius=size*r*(.95+.1*rand(key+k))
            return point(at((i===0?.061:.054)*sin(a)*radius,.014+y*size,(i===0?.052:.085)*cos(a)*radius+.012*size))
          }))
        }
        fan('stone',row,at(.007,.014+.088*size,.012))
        return
      }
      const corner=count===1
      const height=corner?.154:(i%2?.146:.076)+.122*rand(key)
      const lean=(j-(count-1)/2)*(i%2?.033:.057)+.026*(rand(key+51)-.5)
      const reach=i%2?.042+.024*rand(key+7):.019
      const root=i%2?.016:0
      let row=q
      const steps=i===0&&x<0?7:6
      for(let k=1;k<steps;k++) {
        const t=k/steps, w=(.025+.008*rand(key+22))*(1-t*t)*min(1,.36+2*t), d=w*.43
        const y=.012+height*t
        const blade=corner?q.map(v=>{
          const [X,,Z]=points[v]
          return point([x+Math.sign(x)*(.012+.066*t*t)+Math.sign(X-x)*w*.45,y,z+(Z-z)*.54*(1-t)])
        }):[[-w,d],[w,d],[w,-d],[-w,-d]].map(([u,v])=>
          point(at(u+lean*t*t,y,root+reach*t*t+v+(i%2?.48*u:0))))
        row=join('grass',row,blade)
      }
      fan('grass',row,corner?[x+.078*Math.sign(x),.166,z]:at(lean,.012+height,reach+root))
    }
    function footing(s,post) {
      const inward=s===1?6:2
      const skirt=section(.184,.173,.059).map(([x,z],i)=>
        point([s*postX+x-(i===inward||i===inward+1?s*.049:0),.003,z]))
      const bottom=[]
      for(let i=0;i<8;i++) {
        const a=post[i], b=post[(i+1)%8], count=i%2?1:i%4?3:4
        const fraction=j=>i===inward?[0,.19,.81][j]:j/count
        const row=range(count,j=>{
          if(!j) return skirt[i]
          const p=mix(points[skirt[i]],points[skirt[(i+1)%8]],fraction(j))
          if(i===inward) p[0]-=s*.094
          if(i%4===0) p[2]+=(i===0?1:-1)*(.007*rand(j+s*8))
          return point(p)
        })
        bottom.push(...row)
        row.push(skirt[(i+1)%8])
        const inner=range(count+1,j=>j===0?a:j===count?b:
          point(V.add(mix(points[a],points[b],fraction(j)),[0,-.006,0])))
        for(let j=1;j<count;j++) tri('post',inner[j-1],inner[j],b)
        for(let j=0;j<count;j++) {
          const q=[row[j],row[j+1],inner[j+1],inner[j]]
          if(i%2 && abs(center(q)[0])<postX) {
            tri('turf',q[0],q[1],q[2])
            tri('turf',q[0],q[2],q[3])
          } else {
            const stone=i===0 && j===(s===1?0:3) || i===inward && j===1
            sprout(q,floor(i/2),j,count,97*s+13*i+j,stone)
          }
        }
      }
      const sole=bottom.map(v=>{
        const [x,,z]=points[v]
        return point([x,0,z])
      })
      join('turf',sole,bottom)
      fan('turf',sole.reverse())
    }

    // The two inner spans run through mortises. The exposed tenons have bevelled, split ends.
    function plank(x,y,s=1,cut=0) {
      const phase=y*13, bend=sin(x*5+phase)*.009+sin(10*x+phase)*.004
      const h=.12-cut+.006*sin(x*8+phase), d=.064-cut+.003*cos(x*7)
      const ring=section(h,d,.018-cut*.45).map(([v,z],j)=>{
        const chip=(j===1 || j===2) && abs(x-(y>1?.29:-.38))<.027?.021:0
        return point([x,y+v+bend-chip,s*z+.004*sin(8*x+y)+.044*v])
      })
      return [ring[0],...ring.slice(1).reverse()]
    }
    function splitEnd(base,s,y) {
      let row=base
      for(const [x,cut,gap] of [[1.122,0,.004],[1.158,.002,.008],[1.181,.018,.014]]) {
        const rim=plank(x*s,y,s,cut)
        const split=rim.map((a,i)=>{
          if(i!==3 && i!==7) return [a]
          const [X,Y,Z]=points[a], [,h]=points[rim[(i+1)%8]]
          return [a,...[-1,0,1].map(t=>point([X-(t?0:s*(gap-.004)*2.2),
            (Y+h)/2+t*gap*(i===3?1:-1),Z]))]
        })
        if(row===base) join('rail',base,rim,([a,b,c],i)=>{
          if(split[i].length===1) return false
          const path=[...split[i],c]
          tri('rail',a,b,path[2])
          for(let j=0;j<4;j++) tri('rail',j<2?a:b,path[j+1],path[j])
          return true
        })
        const next=split.flat()
        if(row!==base) join('rail',row,next)
        row=next
      }
      for(const start of [0,6]) for(let i=start;i<start+4;i++)
        tri('end',row[i],row[i+1],row[start?11:13])
      for(const i of [4,5]) {
        tri('split',row[i],row[i+1],row[16-i])
        tri('split',row[i],row[16-i],row[17-i])
      }
    }
    const spans=[]
    for(const s of [-1,1]) {
      let row
      const rows=[
        [.012,.161,.129],[.137,.157,.131],[.244,.15,.125],
        [.322,.151,.128],[.662,.151,.128],[.752,.149,.127],[.82,.152,.13],
        [.926,.151,.13],[1.256,.151,.13],[1.323,.157,.134],[1.406,.16,.134],
        [1.45,.128,.104]
      ]
      for(const [i,[y,w,d]] of rows.entries()) {
        const shift=.011*sin(y*6+s)-.008*s*y
        const next=section(w,d,i===11?.024:.032).map(([x,z],j)=>{
          const rough=i===0||i===3||i===4||i===7||i===8?0:.011*(rand(i*8+j+35*s)-.5)
          return point([s*postX+x+shift+rough,y+(i>=10?min(rough,1.45-y):0),z+rough])
        })
        if(!row) footing(s,next)
        else join(i===11?'cut':'post',row,next,(q,j)=>{
          if((i!==4 && i!==8) || j%2) return false
          if(j%4===0) bolt(q,j===0?1:-1)
          else {
            const dir=j===2?1:-1, level=i===4?0:1, h=levels[level]
            const start=join('post',q,plank(center(q)[0]+dir*.015,h,dir))
            if(dir===s) splitEnd(start,s,h)
            else if(s<0) spans[level]=start
            else {
              let rail=spans[level]
              for(const x of [-.68,-.57,-.47,-.415,-.38,-.33,-.22,-.1,.03,.15,.25,.29,.35,.48,.6,.69])
                rail=join('rail',rail,plank(x,h))
              join('rail',rail,range(8,k=>start[(11-k)%8]))
            }
          }
          return true
        })
        row=next
      }
      fan('cut',row)
    }
    if(!options) {
      const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),uvs:points.flatMap(()=>[0,0]),
        materials:Object.entries(palette).map(([id,[r,g,b]])=>({id,color:r*65536+g*256+b})),
        faceMaterials:tags.map(tag=>Object.keys(palette).indexOf(tag))})
      return B.finish({meshes:[mesh],cam:{target:[0,.72,0],dist:5,pitch:.2,yaw:-.5}})
    }
    if(faces.length>options.targetTriangles || min(...points.map(p=>p[1]))!==0)
      throw new Error(name+' has '+faces.length+' triangles. Check the budget and ground plane.')
    const S=K.sculpt(makeSculpt(B))
    S.box([0,1,0],[1,1,1],{r:[1,2,3]})
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces},fur:false,targetTriangles:options.targetTriangles})
    Object.assign(mesh,{closed:true,smooth:false,chartGroups:tags})
    const noise=(x,y,z)=>B.n3(x,y,z)-.5
    mesh.sampleSurface=([x,y,z],n,f)=>{
      const tag=tags[f], dx=abs(x)-postX, dy=y-levels[y>.8?1:0]
      const wash=noise(x*5,y*5,z*5), fleck=noise(x*76,y*78,z*71)
      let rgb=palette[tag], light=1+.11*fleck+.17*wash, metallic=0, roughness=.84+.12*fleck
      if(tag==='post'||tag==='rail') {
        const rail=tag==='rail', side=abs(n[rail?1:0])>abs(n[2])
        const t=side?z:rail?dy:dx, l=rail?x:y
        const k=(rail?(y>.8?12:23):x<0?31:47)+(side?3:z<0?6:0)
        const drift=.009*sin(l*8+13*t+k)+.003*sin(15*l+35*t+k)+.013*wash
        const w=t+drift
        const band=noise(29*w,l*2,k), fiber=noise(91*w,4*l,k)
        const vein=sin(w*116+band*4+k)
        const groove=clamp((vein-.77)*5)*clamp(.47+noise(37*w,4*l,k+1)*1.8)
        light+=.31*band+.15*fiber+.048*vein-.32*groove+.087*clamp(1-abs(vein-.63)*5)
        // Tapered checks in the grain, with a narrow sunlit edge.
        const crack=w+.052*sin(2*k)+.004*wash
        const width=.01*clamp(1-abs(l-(rail?.24*sin(k):.72))*(rail?1.9:3.8))
        light-=.41*clamp((width-abs(crack))*180)
        light+=.24*clamp((.005-abs(crack-width))*240)*clamp(width*180)
        const axis=side?[0,0,1]:rail?[0,1,0]:[Math.sign(x),0,0]
        n=V.norm(V.mad(n,axis,.21*fiber+.19*groove))
        if(rail) {
          light*=.51+.49*clamp((abs(dx)-.147)*12)
          light*=.59+.41*clamp((dy+.12)*10)
          light+=.44*clamp(1-abs(dy-.095-.54*drift)*50)
          light*=1-.45*clamp((abs(x)-1.116)*17)*clamp(1-abs(dy)*80)
        } else {
          light*=.68+.32*clamp(y*3.7)
          const gap=side?max(abs(dy)-.122,abs(z)-.065):hypot(dx,dy)-.053
          light*=1-.47*clamp(1-gap*29)
          light+=.23*clamp(1-(1.41-y)*16)+.29*clamp(1-abs(abs(w)-.111)*86)
          const split=dx+.04+.008*sin(26*y+k)
          light-=.56*clamp(1-abs(split)*117)*clamp((y-1.26)*7)
        }
      } else if(tag==='cut'||tag==='end') {
        const r=hypot(tag==='cut'?dx-.034:dy,z*1.3)
        light+=.087*sin(r*178+4*wash)+.05*n[1]
        if(tag==='cut') light-=.46*clamp(1-abs(dx+.04+.014*wash)*112)*clamp((abs(z)-.055)*25)
      } else if(tag==='bolt'||tag==='rim') {
        light+=.31*n[1]+.14*n[2]**2+1.48*exp(-3900*((dx-.013)**2+(dy-.017)**2))
        roughness=.36+.13*fleck
        metallic=.62
      } else if(tag==='grass') {
        rgb=mix([34,49,15],[111,128,42],y*4.6+.29*wash)
        light+=.16*n[1]+.14*n[0]
      } else if(tag==='stone') {
        light+=.09*n[1]-.48*clamp(1-y*21)
      }
      return {color:rgb.map(c=>clamp(c*light/255)**2.2),normal:n,metallic,roughness}
    }
    return mesh
  }
  return {id,name,seed:143,build:seed=>build(seed),model:(seed,opts={})=>build(seed,opts)}
}
