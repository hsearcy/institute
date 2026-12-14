const {abs,min,max,PI,sin,cos,hypot,floor,round}=Math
const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const clamp=t=>min(1,max(0,t))
const mix=(a,b,t)=>a.map((v,i)=>v+clamp(t)*(b[i]-v))
const palette={plank:[144,100,64],rail:[98,64,45],brace:[104,68,47],
  iron:[63,59,61],brass:[179,131,68]}
const rotate=(i,x,y)=>[[x,y],[-y,x],[-x,-y],[y,-x]][i]
const axes=[
  [[1,0,0],[0,1,0],[0,0,1]], [[0,0,-1],[0,1,0],[1,0,0]],
  [[-1,0,0],[0,1,0],[0,0,-1]], [[0,0,1],[0,1,0],[-1,0,0]],
  [[1,0,0],[0,0,-1],[0,1,0]], [[1,0,0],[0,0,1],[0,-1,0]]
]

module.exports=({KIT:K,makeBuilder,makeSculpt})=>{
  const id='supply-crate', name='Explorer Supply Crate', V=K.V
  function build(seed,options) {
    const B=makeBuilder(seed), points=[], faces=[], paint=[], uvs=[], welded=new Map()
    const rand=i=>{const t=sin(127.1*i+seed)*43758.5453; return t-floor(t)}

    // Each cube face is one UV island. The relief on its perimeter is shared with its neighbours.
    axes.forEach(([U,W,N],side)=>{
      const sites=[], constraints=[], vertices=[], lookup=new Map(), studs=[]
      function vertex(x,y,h) {
        const key=x+','+y
        if(lookup.has(key)) return lookup.get(key)
        const i=sites.push([x,y])-1
        lookup.set(key,i)
        const edge=abs(x)===500 || abs(y)===500
        const d=edge?h-(h===470?10:11):h
        const a=abs(x)===500?x*d/500:x, b=abs(y)===500?y*d/500:y
        const p=U.map((u,j)=>u*a+W[j]*b+N[j]*d)
        const k=p.join(',')
        if(!welded.has(k)) welded.set(k,points.push([p[0]*.00103,(p[1]+490)/1000,p[2]*.00103])-1)
        vertices.push({index:welded.get(k),h})
        return i
      }
      function line(row,loop=false) {
        const ids=row.map(p=>vertex(...p))
        if(loop) ids.push(ids[0])
        for(let i=1;i<ids.length;i++) constraints.push([ids[i-1],ids[i]])
      }
      for(let corner=0;corner<4;corner++) {
        const turn=([x,y,h])=>[...rotate(corner,x,y),h]
        vertex(...turn([500,500,490]))
        // Rolled iron shoulders step down onto the long chamfer of the oak rails.
        const k=4*side+corner
        line([[-248,450,470],[round(300*rand(k)-150),444,463+round(rand(k+25)*10)],[248,450,470]].map(turn))
        for(const [s,h] of [[0,470],[7,484],[15,490]]) {
          const arm=[[248+s,500],[248+s,450],[248+s,389+s],[262+s,370+s],[325+s,369+s],[346+s,365+s]]
          const profile=[...arm,...arm.slice().reverse().map(([x,y])=>[y,x])]
          line(profile.map(([x,y])=>turn([x,y,h])))
        }
        line([[263,465,490],[465,465,490],[465,263,490]].map(turn))
        if(side===5) continue
        const bolts=side<4?[[405,405,29],[310,415,20],[415,310,20]]:[[402,402,34]]
        for(const [x,y,r] of bolts) {
          const [a,b]=rotate(corner,x,y), count=r>25?10:8
          studs.push([a,b,r])
          for(const [scale,h] of [[1,490],[.74,503]]) {
            line(range(count,j=>{
              const angle=2*PI*j/count
              return [a+round(scale*r*cos(angle)),b+round(scale*r*sin(angle)),h]
            }),true)
          }
          vertex(a,b,r>25?510:507)
        }
      }
      const braced=side<4, panel=braced?418:443
      for(const [w,h] of [[352,470],[339,458],[330,panel]])
        line(range(4,j=>[...rotate(j,w,w),braced && w===330 && j%2===0?457:h]),true)

      // End each plank groove at the diagonal batten, leaving the batten unbroken.
      for(const x of [-198,-66,66,198]) {
        if(braced) for(const s of [-1,1]) vertex(x,x+s*89,448)
        for(const offset of [-9,0,9]) {
          const a=x+offset, h=offset?panel:panel-8
          if(braced) {
            line([[a,-330,h],[a,a-102,h]])
            line([[a,a+102,h],[a,330,h]])
          } else line([[a,-330,h],[a,330,h]])
        }
      }
      if(braced) for(const s of [-1,1]) {
        for(const [w,h] of [[102,panel],[89,448],[72,461]])
          line([[-330*s,(w-330)*s,h],[(330-w)*s,330*s,h]])
      }
      const {triangles}=K.procedural.geometry.delaunay(sites,{constraints})
      for(const tri of triangles) {
        const xy=tri.map(i=>sites[i])
        const [x,y]=[0,1].map(j=>(xy[0][j]+xy[1][j]+xy[2][j])/3)
        const h=max(...tri.map(i=>vertices[i].h))
        const tag=h>490?'brass':h>=484?'iron':max(abs(x),abs(y))>330?'rail':
          braced && abs(x-y)<102?'brace':'plank'
        faces.push(tri.map(i=>vertices[i].index))
        paint.push({side,tag,studs,stud:tag==='brass' && studs.find(([a,b,r])=>hypot(a-x,b-y)<=r)})
        uvs.push(xy.map(([a,b])=>[(side%3+.5+a/1040)/3,(floor(side/3)+.5+b/1024)/2]))
      }
    })
    if(!options) {
      const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),uvs:points.flatMap(()=>[0,0]),
        materials:Object.entries(palette).map(([id,[r,g,b]])=>({id,color:r*65536+g*256+b})),
        faceMaterials:paint.map(({tag})=>Object.keys(palette).indexOf(tag))})
      return B.finish({meshes:[mesh],cam:{target:[0,.5,0],dist:2.65,pitch:.31,yaw:.65}})
    }
    if(faces.length>options.targetTriangles || min(...points.map(p=>p[1]))!==0 || points.length*2-4!==faces.length)
      throw new Error(name+' has '+faces.length+' triangles and '+points.length+' vertices. Check budget, seams and ground.')
    const S=K.sculpt(makeSculpt(B))
    S.box([0,.5,0],[1,1,1],{r:[1,2,3]})
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces},fur:false,targetTriangles:options.targetTriangles})
    Object.assign(mesh,{uvs,bakeUVs:true,smooth:false,closed:true})
    const noise=(x,y,z)=>B.n3(x,y,z)-.5
    mesh.sampleSurface=(p,n,f)=>{
      const {side,tag,stud,studs}=paint[f], [U,W,N]=axes[side]
      const q=[p[0]/.00103,p[1]*1000-490,p[2]/.00103]
      const x=V.dot(q,U), y=V.dot(q,W), h=V.dot(q,N), edge=max(abs(x),abs(y))
      const dab=noise(x/23,y/21,side), grain=noise(x/5,y/5,side)
      let rgb=palette[tag], light=1, metallic=0, roughness=.78+.1*grain
      if(stud) {
        const [a,b,r]=stud, u=(x-a)/r, v=(y-b)/r, d=hypot(u,v)
        rgb=mix([85,53,32],rgb,.94-d*.59+v*.64)
        light=.94+.83*clamp(1-hypot(u+.29,v-.34)*2.7)-.51*clamp((d-.72)*4)
        n=V.norm(V.mad(V.mad(N,U,u),W,v))
        metallic=.57
        roughness=.29
      } else if(tag==='iron') {
        light=1+.21*dab+.1*grain+.18*n[1]-.7*clamp((484-h)/11)+.4*clamp(1-abs(h-486)/4)
        for(const [a,b,r] of studs) light*=1-.68*clamp(1-(hypot(x-a,y-b)-r)/8)
        metallic=.48
        roughness=.43+.14*grain
        n=V.norm(V.mad(V.mad(n,U,.12*dab),W,.08*grain))
      } else {
        const plank=tag==='plank', brace=tag==='brace', upright=plank || (!brace && abs(x)>abs(y))
        const l=brace?(x+y)*.707:upright?y:x, t=brace?(y-x)*.707:upright?x:y
        const board=plank?round(t/132):0
        const key=side*17+(plank?board+4:brace?9:(upright?12:14)+(t>0?1:0))
        const across=plank?t-board*132:brace?t:t-Math.sign(t)*405
        const knotX=across-68*(rand(key+38)-.5), knotY=(l-510*(rand(key+9)-.5))*.32
        const radius=hypot(knotX,knotY)
        const warp=t+6*sin(l*.016+t*.025+key)+13*noise(t/91,l/142,key)
          +knotX*clamp(1-radius/62)**2*2
        const stripe=noise(warp/23,l/215,key), fiber=noise(warp/8,l/136,key)
        const line=sin(warp*.175+stripe*3.2+key)
        const split=clamp((fiber+.46*stripe-.22)*6)
        light=1+.15*(rand(key)-.5)+.19*stripe+.08*fiber+.025*line+.035*grain+.07*dab
          -.19*split+.08*clamp((line-.76)*5)
        if(rand(key+79)>.54)
          light*=1-.55*clamp((10-radius)/4)-.22*clamp(1-abs(radius-15)/3)+.15*clamp(1-abs(radius-20)/4)
        if(plank) {
          const seam=66-abs(across)
          const dist=min(330-edge,side<4?abs(x-y)*.707-72:500)
          light*=(1-.76*clamp(1-seam/10)+.1*clamp(1-abs(seam-11)/5))*(1-.58*clamp(1-dist/58)**2)
          if(side%2) light*=.85
          if(side===0) {
            // Compass stencil with a broken rim, four short points and a punched hub.
            const a=abs(x-148), b=abs(y+150), r=hypot(a,b), u=max(a,b), v=min(a,b)
            const mark=max(113-u-4.6*v,52-u-1.6*(u-v),min(82-r,r-71,v-17))
            const ink=max(min(mark,r-13),6-r)
            rgb=mix(rgb,[78,44,26],clamp(.5+ink*.39))
          }
        } else {
          const bevel=brace?52-abs(t):min(edge-352,451-edge)
          const nick=clamp(1-abs(bevel-9-8*stripe)/5)*clamp(5*dab)
          light*=1+.37*nick+.28*clamp(1-abs(bevel+3)/10)-.58*clamp((-bevel-6)/10)
          if(!brace) {
            light*=1-.5*clamp((min(abs(x),abs(y))-209)/44)
            light*=1-.59*clamp((edge-447)/8)
          }
        }
        const acrossAxis=brace?V.mul(V.sub(W,U),.707):upright?U:W
        n=V.norm(V.mad(n,acrossAxis,.12*fiber+.05*line+.1*split))
      }
      light*=(.86+.14*clamp(p[1]*4))*(side%2?.84:1)
      return {color:rgb.map(c=>clamp(c*light/255)**2.2),normal:n,metallic,roughness}
    }
    return mesh
  }
  return {id,name,seed:143,build:seed=>build(seed),model:(seed,opts={})=>build(seed,opts)}
}
