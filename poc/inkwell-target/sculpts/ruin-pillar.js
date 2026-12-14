const {fade,mix}=require('../sculpt-finish.js')
const {PI,abs,min,max,sin,cos,atan2,hypot}=Math
const tau=2*PI, clamp=t=>max(0,min(1,t))
const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const polar=(a,y,r)=>[r*sin(a),y,r*cos(a)]

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const id='ruin-pillar', name='Mossy Ruin Pillar', V=K.V
  const stone={color:0xc8b99c}, moss={color:0x91ad39}, vine={color:0x4e722c}
  function build(seed,options) {
    const B=makeBuilder(seed), points=[], faces=[], paint=[], light=[]
    const vertex=(p,l=1)=>{light.push(l);return points.push(p)-1}
    const tri=(m,a,b,c)=>{faces.push([a,b,c]);paint.push(m)}
    const quad=(m,a,b,c,d)=>{tri(m,a,b,c);tri(m,a,c,d)}
    // Stitch rings with different sample counts at the shoulders and stem.
    function join(m,a,b) {
      const n=a.length,k=b.length
      let i=0,j=0
      while(i<n || j<k) {
        if((2*i+1)*k<=(2*j+1)*n) {
          tri(m,a[i%n],a[(i+1)%n],b[j%k])
          i++
        } else {
          tri(m,a[i%n],b[(j+1)%k],b[j%k])
          j++
        }
      }
      return b
    }
    const cap=(m,q,c)=>q.forEach((v,i)=>tri(m,v,q[(i+1)%q.length],c))
    let rim, root
    const lift=(q,m=stone)=>{rim=join(m,rim,q)}
    function slab(y,w,l) {
      const ring=range(24,i=>{
        const a=i*tau/24, k=i%6
        const u=[0,.39,.82,.945,1,1][k], v=[1,1,1,.945,.82,.39][k]
        const r=w*hypot(u,v)-.014*abs(sin(i*13.8+21*y))
        const tilt=y===0?0:.008*sin(3*a+5*y)+.006*sin(i*5.2+16*y)
        const chip=(k===2||k===4)?.063*max(0,sin(i*7+19*y))**6:0
        const turn=a-k*tau/24+atan2(u,v)
        if(y<=.288 && k===5) {
          const gap=.048+.021*cos(7*i+y*19)
          const joint=turn+.077*sin(i)+.041*sin(i*3+y*13)
          return [-1,0,1].map(side=>{
            const angle=joint+side*gap
            const width=w-(side?0:.033)
            return vertex(polar(angle,y+tilt,width/max(abs(cos(angle)),abs(sin(angle)))),side?l:.58)
          })
        }
        const tuft=y>=3.971&&(i===23||i===5)
        const wear=y===.225||y===4.148?-.034*max(0,cos(i*8+y*7))**4:0
        return vertex(polar(turn,y+tilt+wear,r-chip+(tuft?.037:0)),l)
      }).flat()
      if(!rim) cap(stone,[...ring].reverse(),vertex([0,0,0]))
      else if(y===.225) {
        root=[rim[0],rim[1],ring[1],ring[0]]
        for(let i=1;i<ring.length;i++) quad(stone,rim[i],rim[(i+1)%ring.length],ring[(i+1)%ring.length],ring[i])
      } else join(stone,rim,ring)
      rim=ring
    }
    function molding(rows) {
      for(const [y,r,l] of rows) lift(range(24,i=>{
        const a=tau*i/24
        return vertex(polar(a,y+.005*sin(3*a+4*y),r+.005*cos(5*a-2*y)),l)
      }))
    }

    slab(0,.719,.77)
    slab(.052,.775,.94)
    slab(.225,.775,1)
    slab(.288,.718,1.04)
    slab(.295,.611,.66)
    slab(.328,.646,.87)
    slab(.449,.647,1)
    slab(.504,.599,1.04)
    molding([[.511,.542,.67],[.555,.613,.88],[.61,.62,1],[.658,.578,1.04],
      [.67,.521,.68],[.716,.56,.95],[.772,.564,1],[.826,.503,.94],[.85,.485,.82]])

    // Flutes have scooped, arched ends. Carry their profile through both mortar beds.
    const seam=(a,h)=>h+.017*sin(3*a+h*6)+.008*cos(a*8-h)+.005*sin(15*a)
    // Scale the same profile at both ends so the UV unwrap keeps long flute faces together.
    function drum(y,depth,shade,arch=0,bed=0) {
      lift(range(65,i=>{
        const a=tau*i/65, groove=[1,.62,0,0,.62][i%5]
        const chip=y===bed?.022*max(0,sin(i*17+y*3))**6:0
        const h=(bed?seam(a,bed)+y-bed:y)+arch*(groove**.46)
        const recess=y===bed?.02:0
        const r=(.494-depth*groove+.005*sin(4*a))*(1-.019*(y-.85))-recess-chip
        return vertex(polar(a,h,r),shade*(1-7.45*groove*depth))
      }))
    }
    drum(.932,0,1,-.056)
    drum(.982,.055,1,-.058)
    for(const y of [1.58,2.49]) {
      drum(y-.021,.055,1,0,y)
      drum(y,.055,.57,0,y)
      drum(y+.021,.055,.98,0,y)
    }
    drum(3.115,.055,1,.061)
    drum(3.164,0,1,.068)
    molding([[3.265,.471,.77],[3.294,.524,.95],[3.336,.549,1],[3.387,.537,1.02],
      [3.415,.486,.66],[3.48,.534,.88],[3.63,.562,.93],[3.686,.616,.72]])
    slab(3.712,.569,.74)
    slab(3.767,.625,.93)
    slab(3.863,.627,1)
    slab(3.882,.602,.64)
    slab(3.911,.698,.89)
    slab(3.971,.738,1)
    slab(4.148,.738,1)
    slab(4.216,.678,1.05)

    // Curl the turf over the lip in two places, leaving the cut corners exposed.
    const spill=a=>max(fade(.26,0,abs(a+.36)),fade(.29,0,abs(a-1.26)))
    for(const [k,h,l] of [[1,0,.77],[1.062,.054,.9],[.928,.111,1],[.65,.149,1],[.32,.153,1]]) {
      lift(range(48,i=>{
        const a=tau*i/48, drape=spill(a)
        const r=.58+.046*cos(5*a+.24)+.039*sin(9*a)+.023*sin(17*a)
        const y=4.231+h+.016*sin(i*1.7+k*15)*k+.015*cos(6*a-k*13)*k
        return vertex(polar(a,h?y:4.239,k*(r+(.684-r)*drape)),l)
      }),h?moss:stone)
    }
    cap(moss,rim,vertex([0,4.398,0]))

    // The stem starts in a socket on the front step, then follows the round shaft.
    const path=[[.19,.126,.789],[.198,.16,.832],[.201,.266,.809],[.23,.328,.752],
      [.269,.345,.702],[.28,.402,.694],[.316,.49,.68],[.36,.537,.629],
      [.419,.582,.568],[.48,.634,.478],[.49,.717,.381],[.508,.808,.304]]
    for(let i=0;i<=46;i++) {
      const t=i/46, a=1.16+7.46*t+.069*sin(14*t)
      const y=.89+2.29*t-.363*sin(t*PI)+.032*sin(16*t)
      path.push(polar(a,y,.555-.019*t+.009*cos(18*t)))
    }
    const leaves=new Map([[9,1],[13,-1],[16,1],[21,1],[24,-1],[28,1],[31,-1],
      [36,-1],[38,1],[42,-1],[44,1],[48,-1],[50,1],[53,-1],[56,1]])
    function leaf(socket,i,side) {
      const origin=V.lerp(path[i-1],path[i],.5)
      const along=V.norm(V.sub(path[i],path[i-1]))
      const angle=atan2(origin[0],origin[2])
      const turn=i===36||i===38?.96:i===53?-.58:i===56||i===16?-.82:0
      const out=polar(angle+turn,0,1)
      const slope=atan2(along[1],hypot(along[0],along[2]))+(i<14?0:.31*cos(i*4))
      const dir=V.mul(V.add([0,cos(slope),0],polar(angle+turn-PI/2,0,sin(slope))),side)
      const width=V.cross(dir,out)
      const size=i<14?.78:1.02+.18*sin(4*i)
      const blade={origin,dir,width,size}
      const p=(u,v,d)=>{
        const offset=V.add(V.mul(dir,v*size),V.mul(width,u*size))
        return vertex(V.add(origin,V.mad(offset,out,d+abs(turn)*.094*fade(.05,.14,v))))
      }
      let q=socket
      if(side<0) q=[socket[1],socket[2],socket[3],socket[0]]
      q=join(vine,q,[p(-.012,.056,-.006),p(-.012,.056,.013),p(.012,.056,.013),p(.012,.056,-.006)])
      for(const [w,v,c,d] of [[.055,.047,.095,.022],[.098,.05,.115,.031],[.123,.08,.13,.043],
        [.12,.148,.161,.052],[.081,.18,.21,.061],[.045,.224,.252,.058]]) {
        q=join(blade,q,[p(-w,v,d),p(0,c,d+.032),p(w,v,d+.007),p(0,c,d-.023)])
      }
      cap(blade,q,p(0,.302,.044))
    }
    let stem
    path.forEach((p,i)=>{
      const t=i===0?[0,0,1]:V.norm(V.sub(path[i+1]||p,path[i-1]||p))
      const u=i<8?V.norm(V.cross([0,-t[2],t[1]],t)):V.norm(V.cross([p[0],0,p[2]],t))
      const r=V.cross(t,u), radius=i===0?.013:.032-.008*i/path.length
      const ring=range(6,j=>{
        const a=(j-.5)*tau/6
        return vertex(V.add(p,V.mul(V.add(V.mul(u,cos(a)),V.mul(r,sin(a))),radius)))
      })
      if(!stem) join(stone,root,[ring[1],ring[2],ring[3],ring[4],ring[5],ring[0]])
      else for(let j=0;j<6;j++) {
        const k=(j+1)%6,q=[stem[j],stem[k],ring[k],ring[j]],side=leaves.get(i)
        if(side && j===(side>0?0:3)) leaf(q,i,side)
        else quad(vine,...q)
      }
      stem=ring
    })
    cap(vine,stem,vertex(polar(8.77,3.234,.534)))

    if(faces.length>5200 || min(...points.map(p=>p[1]))!==0)
      throw new Error('Check pillar triangle count and ground plane')
    if(!options) {
      const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),uvs:points.flatMap(()=>[0,0]),
        materials:[stone,moss,vine,{color:0x608e2e}].map(({color},i)=>({id:String(i),color})),
        faceMaterials:paint.map(m=>m===stone?0:m===moss?1:m===vine?2:3)})
      return B.finish({meshes:[mesh],cam:{target:[0,2.2,0],dist:10,pitch:.26,yaw:.6}})
    }
    const S=K.sculpt(makeSculpt(B))
    S.box([0,2,0],[.7,2,.7],{r:[1,2,3]})
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces},fur:false,targetTriangles:options.targetTriangles})
    mesh.closed=true
    const incident=points.map(()=>[]), gradients=[]
    const normals=faces.map(([a,b,c],f)=>{
      for(const v of [a,b,c]) incident[v].push(f)
      const u=V.sub(points[b],points[a]),v=V.sub(points[c],points[a]),n=V.cross(u,v)
      gradients.push(V.mul(V.add(V.mul(V.cross(v,n),light[b]-light[a]),V.mul(V.cross(n,u),light[c]-light[a])),1/V.dot(n,n)))
      return V.norm(n)
    })
    mesh.cornerNormals=faces.map((q,f)=>q.map(v=>{
      const n=normals[f]
      const sum=incident[v].reduce((a,i)=>V.dot(n,normals[i])>.38?V.add(a,normals[i]):a,[0,0,0])
      return V.norm(sum)
    }))
    const N=(x,y,z)=>B.n3(x,y,z)-.5
    mesh.sampleSurface=(p,n,f)=>{
      const [x,y,z]=p, m=paint[f], a=atan2(x,z), first=faces[f][0]
      const wash=N(x*4,y*4,z*4),dab=N(x*17,y*19,z*17),grain=N(x*79,y*73,z*81)
      const stroke=N(x*14,36*y-21*x+17*z,z*14)
      let rgb,normal=n,roughness=.86+.11*grain
      let l=light[first]+V.dot(gradients[f],V.sub(p,points[first]))
      if(m===stone || m===moss) {
        // Short diagonal fractures fork outward from the bedding planes.
        const split=(base,angle,length,lean)=>{
          const t=(y-base)/length
          if(t<0||t>1) return 0
          const d=.48*(a-angle)-lean*t-.024*sin(t*6)-.013*dab
          return fade(1,.61,t)*(fade(.012,.002,abs(d))-.45*fade(.011,0,abs(d-.016)))
        }
        const crack=split(1.59,.48,-.63,.36)+split(1.41,.74,-.089,-.053)
          +split(2.48,-.18,.56,.34)+split(2.63,.066,.14,-.075)
          +split(2.5,2.14,-.58,.23)+split(1.59,-2,.38,.26)
          +split(4.22,.9,-.265,.165)+split(4.22,.25,-.18,-.091)+split(.516,.39,-.218,.142)
        const bed=min(abs(y-.29),abs(y-.515),abs(y-.679),abs(y-3.41),abs(y-3.88))
        const turf=max(fade(.26,0,bed)*(.37+1.32*wash+.54*dab)+.15*fade(1,0,y),
          fade(3.72,4.22,y)*1.72*spill(a)+.29*dab)+.16*grain
        const cover=m===moss?1:fade(.54,.74,turf)
        const bloom=clamp(.42+.4*n[1]+.6*wash+.45*dab+.24*grain)
        const green=mix([39,61,25],[117,142,46],bloom)
        const limestone=mix([115,106,91],[175,165,142],clamp(.62+.37*wash+.27*n[1]+.22*stroke))
        rgb=mix(limestone,green,cover)
        l*=(1+.09*wash+.09*dab+.075*grain+.16*cover*fade(.12,.29,dab+grain*.6))*(.81+.19*fade(0,.42,y))
        if(m===stone) {
          let distance=.031
          for(const [u,h,v] of path) {
            if(abs(h-y)<.18) distance=min(distance,(x-u)**2+(y-h)**2+(z-v)**2)
          }
          l*=(1-.38*crack)*(.62+.38*fade(.002,.026,distance))*(.87+.13*fade(3.66,3.05,y)+.13*fade(3.72,4,y))
        }
        if(y<.75) l*=1-.28*cover
        const bump=.083+.28*cover
        normal=V.norm([n[0]+bump*grain,n[1]+bump*stroke,n[2]+bump*dab])
      } else if(m===vine) {
        rgb=mix([33,50,20],[93,119,42],.48+.5*wash+.21*n[1])
      } else {
        const delta=V.sub(p,m.origin), u=abs(V.dot(delta,m.width))/m.size,v=V.dot(delta,m.dir)/m.size
        const rib=max(fade(.012,.002,u),.7*fade(.011,.001,abs(v-.1-u*.43)),
          .57*fade(.009,0,abs(v-.168-u*.54)))
        rgb=mix([29,60,24],[100,137,43],clamp(.27+v+.21*n[1]+.38*wash+.16*dab+.4*rib))
        roughness=.61
      }
      return {color:rgb.map(c=>clamp(c*l/255)**2.2),normal,roughness,metallic:0}
    }
    return mesh
  }
  return {id,name,seed:73,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
