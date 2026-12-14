const {fade,mix}=require('../sculpt-finish.js')
const {abs,min,max,sin,cos,atan2,hypot,PI,exp}=Math
const clamp=t=>min(1,max(0,t))
const join=(a,b,k)=>min(a,b)-max(0,k-abs(a-b))**2/(4*k)
const bell=x=>exp(-x*x)

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const V=K.V, id='downed-log', name='Mossy Downed Log'

  // Share the wandering grain lines between the bark relief and the broken end cuts.
  function trunk(x,y,z) {
    const Y=y-.646-.024*sin(2*x), Z=z-.035*sin(1.7*x+.6)
    const a=atan2(Z,Y), r=hypot(Y,Z)
    const grain=11*a+.73*sin(3*a+1.9*x)+.56*sin(3*x-2*a)+.25*sin(6*x+a)+.34*x
    const cleft=(.5+.5*cos(grain))**5
    const swell=.023*sin(3*a+x)+.016*cos(5*a-2*x)+.035*fade(1.5,2.33,abs(x))
    const outer=r-(.693+swell-.065*cleft-.005*cos(grain))
    const inner=.475+.64*swell+.012*sin(8*a+x)-r
    const cut=abs(x)-2.331-.034*sin(4*a+x)-.032*cos(3*a-2*x)+.063*cleft
    const wall=max(inner,outer), d=max(wall,cut,(wall+cut+.042)*.707)
    return {a,r,grain,outer,inner,cut,d}
  }
  function branch(x,y,z) {
    const X=x+.57, Y=y-1.135
    const t=.72*Y-.694*X, u=.72*X+.694*Y-.08*sin(4*t), v=z+.08-.18*t
    const a=atan2(u,v), r=hypot(u,v), grain=7*a+.82*sin(3*a+6*t)+t
    const outer=r-.236-.157*fade(.61,.03,t)+.024*(.5+.5*cos(grain))**4
    const inner=min(.134+.009*cos(4*a)-r,t-.41)
    const cut=t-.855+.024*sin(3*a)+.018*cos(5*a)
    const wall=max(outer,inner)
    const twig=max(hypot(x+.76+.09*(y-1.6),z+.185)-.072+.1*(y-1.6),y-1.863+.21*(x+.76))
    return {grain,inner,outer,cut,d:max(.06-t,join(max(wall,cut,.707*(wall+cut+.018)),twig,.082))}
  }
  function moss(x,y,z,{a,r}) {
    const hem=.64+.17*sin(4*x)+.11*sin(7*x-1)+.053*cos(14*x)+.682*bell((x-.31)/.34)+.149*bell((x+1.23)/.25)
    const edge=max((a-hem)*.54,(-a-.84-.21*sin(4*x+1)-.12*sin(9*x))*.6,
      x-1.65+.128*sin(5*a)+.05*cos(12*a),-2.24-x+.16*sin(4*a-.5))
    const tufts=.017*sin(13*x+5*z)*cos(17*z-9*y)+.008*cos(29*x-8*y)*sin(26*z+12*y)
    const top=r-.814-.029*sin(3*x+5*z)+tufts
    return max(.527-r,hypot(max(0,edge+.085),max(0,top+.085))-.085+min(0,max(edge,top)))
  }

  const shelves=[[1.049,.928,.765,.289],[.831,.568,.748,.213],[1.501,.679,.726,.184]]
  function mushroom(x,y,z,[cx,cy,cz,s]) {
    const X=(x-cx)/s, Z=(z-cz)/s, Y=(y-cy)/s-.075*X+.08*Z
    const r=hypot(X,Z*1.24), a=atan2(Z,X)
    const cap=max(hypot(r,Y*1.95)-1+.032*sin(5*a),-.16-Y+.088*r*r)
    const stem=max(hypot(X+.09+.09*Y,Z-.07-.63*Y)-.227+.09*Y,-.83-Y,Y+.05)
    return {r,a,Y,d:s*join(cap,stem,.15)}
  }
  const roots=[-1.29,1.458]
  function wood(x,y,z,b) {
    let d=b.d
    if(y>1.05 && x<0) d=join(d,branch(x,y,z).d,.089)
    if(y>.57) d=join(d,moss(x,y,z,b),.034)
    if(z>.44 && x>.45) for(const m of shelves) d=join(d,mushroom(x,y,z,m).d,.052)
    if(y<.2 && z>.2) for(const cx of roots)
      d=join(d,hypot((x-cx)*.89,y*1.76,(z-.482)*.71)-.222,.054)
    return max(-y,d)
  }
  function model(seed,{targetTriangles=5000}={}) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B))
    const field=(x,y,z)=>wood(x,y,z,trunk(x,y,z))
    S.box([0,1,0],[2.5,1.1,1.2],{r:[1,2,3]}).sd=field
    const bounds={min:[-2.53,-.076,-.96],max:[2.53,2.12,1.21]}
    const topology=K.model.fromSdf((...p)=>{
      const d=field(...p)
      return d<0?min(-.001,d):max(.001,d)
    },{bounds,resolution:.052,method:'tetrahedra'})
    // Reserve 96 faces per clover and 14 per blade after replacing the root faces.
    const body=K.procedural.geometry.simplifyQEM({points:topology.points,triangles:topology.faces},
      {target:targetTriangles-3*96-13*14,maxPairs:8000000,minNormal:.18})
    const mesh=K.model.fromSculpt(S,{name,topology:{points:body.points,faces:body.triangles,closed:true},fur:false})
    const points=mesh.points.map(([x,y,z])=>[x,y<.003?0:y,z])
    const faces=mesh.faces=mesh.faces.slice(), shoots=new Map(), clovers=[]
    // Replace one outward triangle per sprout, leaving no loose leaves or buried caps.
    function sprout(at,dir,clover=0) {
      let root,best=Infinity
      const up=clover?[0,0,1]:[0,1,0]
      faces.forEach(([a,b,c],i)=>{
        if(shoots.has(i)) return
        const p=points[a],q=points[b],r=points[c]
        const n=V.norm(V.cross(V.sub(q,p),V.sub(r,p)))
        const mid=V.mul(V.add(V.add(p,q),r),1/3)
        const dist=V.dist(mid,at)+(clover ? .26*max(V.dist(p,mid),V.dist(q,mid),V.dist(r,mid)) : 0)
        if(V.dot(up,n)>.55 && dist<best) {root=i; best=dist}
      })
      const base=faces[root]
      const center=V.mul(base.reduce((p,i)=>V.add(p,points[i]),[0,0,0]),1/3)
      let green=!clover
      const tri=(a,b,c)=>{
        const i=root??faces.length
        root=undefined
        faces[i]=[a,b,c]
        if(green) shoots.set(i,{center,clover})
        mesh.faceMaterials[i]=0
      }
      function bridge(row,next) {
        row.forEach((p,j)=>{
          const k=(j+1)%row.length
          tri(p,row[k],next[k])
          tri(p,next[k],next[j])
        })
      }
      function close(row,p) {
        const tip=points.push(p)-1
        row.forEach((a,j)=>tri(a,row[(j+1)%row.length],tip))
      }
      if(!clover) {
        let prev=base
        for(const t of [.24,.63]) {
          const row=base.map(i=>{
            const q=V.lerp(center,points[i],t<.3?.69:.39)
            return points.push(V.add(q,[dir[0]*t*t,dir[1]*t,dir[2]*t]))-1
          })
          bridge(prev,row)
          prev=row
        }
        return close(prev,V.add(center,dir))
      }
      const collar=base.map(i=>points.push(V.lerp(center,points[i],.124))-1)
      bridge(base,collar)
      green=true
      const [x,y,z]=V.add(center,dir)
      clovers.push([x,y,clover])
      // Match all three corners to prevent a twist where the stem leaves the bark.
      const axis=base.reduce(([u,v],i,j)=>{
        const [dx,dy]=V.sub(points[i],center), a=j*2*PI/3
        return [u+dx*cos(a)+dy*sin(a),v+dy*cos(a)-dx*sin(a)]
      },[0,0])
      const angle=atan2(axis[1],axis[0])
      const ring=h=>base.map((_,j)=>{
        const a=angle+j*2*PI/3
        return points.push([x+.015*cos(a),y+.015*sin(a),z+h])-1
      })
      const lower=ring(-.034), upper=ring(.012)
      bridge(collar,lower)
      tri(...upper)
      for(let j=0;j<3;j++) {
        const k=(j+1)%3, a=angle+(2*j+1)*PI/3
        const leaf=(u,w,h)=>[x+clover*(u*cos(a)-w*sin(a)),y+clover*(u*sin(a)+w*cos(a)),z+h+.036*u]
        let row=[lower[j],lower[k],upper[k],upper[j]]
        for(const [u,w] of [[.45,.33],[.76,.407],[.945,.242]]) {
          const next=[[-w,-.024],[w,-.024],[w,.007],[-w,.007]].map(([v,h])=>points.push(leaf(u,v,h))-1)
          bridge(row,next)
          row=next
        }
        close(row,leaf(1,0,-.01))
      }
    }
    for(const [x,y,s] of [[-1.054,.78,.186],[-1.286,.539,.153],[-.852,.411,.142]])
      sprout([x,y,.683],[0,.024,.154],s)
    for(const x of roots) for(let j=-2;j<=2;j++)
      sprout([x+j*.068,.1,.677],[.082*j,.386-.084*abs(j)+.043*sin(j*4+x),.092+.032*cos(4*j)])
    for(let j=-1;j<=1;j++) sprout([1+j*.071,1.46,-.083],[.136*j,.223-.055*abs(j),.009])
    if(faces.length>targetTriangles || min(...points.map(p=>p[1]))!==0)
      throw new Error(`Downed log has ${faces.length} triangles, minimum Y = ${min(...points.map(p=>p[1]))}`)

    const N=(x,y,z)=>B.n3(x,y,z)-.5
    // Keep the trunk round while fitting the branch and shelf caps inside the prop bounds.
    mesh.points=points.map(([x,y,z])=>[x,y*.81+.107*max(0,y-1.48),z*.84])
    mesh.sampleSurface=([x,Y,Z],n,f)=>{
      const y=Y>1.48*.81 ? (Y+.107*1.48)/.917 : Y/.81, z=Z/.84
      const b=trunk(x,y,z), m=moss(x,y,z,b), stub=branch(x,y,z)
      const twig=stub.d<b.d, bark=twig?stub:b
      const wash=N(x*4,y*5,z*4), dab=N(x*19,y*21,z*19), grain=N(x*77,y*73,z*79)
      const leaf=shoots.get(f)
      let cap
      if(x>.46 && z>.44) for(const s of shelves) {
        const q=mushroom(x,y,z,s)
        if(!cap || q.d<cap.d) cap=q
      }
      let rgb,light=1,normal=n,roughness=.86+.1*grain
      if(leaf) {
        const t=leaf.clover?hypot(x-leaf.center[0],y-leaf.center[1])/leaf.clover:y-leaf.center[1]
        rgb=mix([38,65,21],[106,142,46],clamp(.11+t*(leaf.clover ? .71 : 1.85)+.18*dab+.08*n[1]))
      } else if(y<.14 && z>.45 && roots.some(u=>abs(u-x)<.252)) {
        rgb=mix([39,36,17],[79,103,29],clamp(6*y+.33*dab))
        light=.68+.28*n[1]
      } else if(cap && cap.d<min(m,b.d)) {
        const {a,r,Y}=cap
        const gold=fade(.012,.385,Y+.028*sin(a*19)*r+.085*dab)
        rgb=mix([201,177,135],[144,85,34],gold)
        light=(1+.047*cos(27*a)*r+.11*dab)*(.64+.36*fade(-.93,-.06,Y))
        roughness=.65
      } else if(m<bark.d+.024*dab) {
        const bloom=clamp(.25+.48*n[1]+.31*wash+.29*dab+.12*sin(4*x+6*z))
        rgb=mix([39,65,24],[130,151,38],bloom)
        light=(.79+.21*fade(0,.099,bark.d))*(.936+.148*fade(.08,.32,dab+.43*grain)+.165*grain)
        normal=V.norm([n[0]+.33*grain,n[1]+.22*dab,n[2]+.29*N(68*x,63*y,69*z)])
      } else {
        const {outer,inner,cut,grain:g}=bark
        const along=twig?y-x:x
        const fiber=N(2*along,4*cos(g),4*sin(g))
        const ridge=.51-.064*cos(g)+.45*fiber+.29*wash+.13*n[1]
        rgb=mix([57,32,23],[133,84,52],clamp(ridge))
        light=(1+.078*dab+.049*grain)*(.66+.34*fade(0,.23,y))*(.68+.32*fade(0,.093,m))
        if(inner>outer) {
          rgb=mix([72,37,22],[127,78,46],clamp(.46+.54*fiber+.21*cos(g)))
          light*=.115+.885*fade(twig ? -.28 : -.43,.065,cut)
        } else light*=1-(.225+.39*fade(1.56,1.93,abs(x))+.24*wash)*fade(.78,.996,cos(g))
        const rim=fade(-.041,.012,cut-max(inner,outer))
        const rings=sin((outer-inner)*52+wash*2)
        rgb=mix(rgb,[158,114,78],rim)
        light+=rim*(.08+.059*rings)
        if(z>.475 && outer>inner) {
          for(const [cx,cy,s] of clovers) {
            const t=fade(.15,cy,y)
            const stem=abs(x-(-1.29+(cx+1.29)*t+.017*sin(17*y)))
            const shade=fade(1.17,.16,hypot(x-cx,y-cy+.032)/s)
            light*=1-.37*shade
            if(y<cy) rgb=mix(rgb,[83,104,35],fade(.021,.006,stem))
          }
          for(const [cx,cy,,s] of shelves)
            light*=1-.48*fade(1.3,.4,hypot(x-cx,(y-cy+.088)*1.28)/s)
        }
        const slope=.15*fiber+.092*sin(g)
        normal=V.norm([n[0],n[1]+n[2]*slope,n[2]-n[1]*slope])
      }
      return {color:rgb.map(c=>clamp(c*light/255)**2.2),normal,roughness,metallic:0}
    }
    return mesh
  }
  function build(seed) {
    const {points,faces,sampleSurface}=model(seed)
    const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),
      uvs:points.flatMap(()=>[0,0]),materials:[{id,color:0xffffff}],
      cornerTints:faces.flatMap((row,f)=>row.flatMap(i=>sampleSurface(points[i],[0,1,0],f).color.map(c=>c**(1/2.2))))})
    return makeBuilder(seed).finish({meshes:[mesh],cam:{target:[0,.86,0],dist:9,pitch:.3,yaw:-.76}})
  }
  return {id,name,seed:23,build,model}
}
