const {fade}=require('../sculpt-finish.js')
const {PI,sin,cos,abs,min,max,hypot}=Math
const clamp=t=>min(1,max(0,t))

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const id='glacier-crystal-cluster', name='Frostspire Glacier Crystal Cluster'
  const {V,noise3:N}=K
  const mix=(a,b,t)=>V.lerp(a,b,clamp(t))
  function model(seed,{targetTriangles=6800}={}) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B))
    const points=[], faces=[], parts=[]
    const point=p=>points.push(p)-1
    function tri(part,...indices) {
      faces.push(indices)
      parts.push(part)
    }

    // Recessed seams split the lower shelves. Round the last two rows into snow pillows.
    const shelf=[[0,.94],[.19,1],[.43,.97],[.5,.84],[.55,.99],[.74,.95],[.83,.89],[.95,.79],[1,.55]]
    const column=[[0,1],[.29,.92],[.57,.94],[.66,.86],[.72,.93],[.84,.91],[.96,.77],[1,.54]]
    const rubble=[[0,.91],[.23,1],[.64,.96],[.78,.88],[.95,.71],[1,.45]]
    function rock(a,d,w,r,h,profile,count) {
      const s=sin(a), c=cos(a)
      let prev
      for(const [t,scale] of profile) {
        const row=Array.from({length:count},(_,j)=>{
          const b=j*2*PI/count, u=sin(b), v=cos(b)
          const chip=.1*sin(3*b+a*7)+.06*cos(5*b-4*a)-.15*max(0,cos(4*b+2*t+a))**6
          const k=scale*(1+chip+.035*sin(9*t+3*b))/(u**4+v**4)**.25
          const across=w*(u*k+.21*t*sin(3*a)), out=d+r*(v*k-.24*t)
          const y=t*h*(1+k*(.19*u*cos(5*a)-.18*v+.05*sin(3*b+a)))
          return point([out*s+across*c,y,out*c-across*s])
        })
        const part={snow:t>=.95}
        const cap=!prev || t===1 ? point(V.mul(row.map(i=>points[i]).reduce(V.add),1/count)) : null
        row.forEach((p,j)=>{
          const k=(j+1)%count
          if(prev) {
            tri(part,prev[j],prev[k],row[k])
            tri(part,prev[j],row[k],p)
          }
          if(!prev) tri(part,cap,row[k],p)
          if(t===1) tri(part,cap,p,row[k])
        })
        prev=row
      }
    }
    rock(0,0,.82,.79,.71,rubble,20)
    for(let i=0;i<8;i++) {
      const a=i*PI/4+.16
      rock(a,.93,.46+.12*cos(3*a),.49+.08*sin(5*a),.46+.15*cos(3*a)+.09*sin(5*a),shelf,14)
    }
    for(let i=0;i<9;i++) {
      const a=i*2*PI/9-.29
      rock(a,.86,.31,.39,.78+.16*cos(5*a)+.06*sin(3*a),column,12)
    }
    for(let i=0;i<12;i++) {
      const a=i*PI/6-.2
      rock(a,1.27,.21+.09*sin(4*a),.23,.27+.14*cos(3*a),rubble,10)
    }
    for(const [axis,span] of [[0,3.12],[2,3.04]]) {
      const coords=points.map(p=>p[axis]), lo=min(...coords), hi=max(...coords)
      for(const p of points) p[axis]=span*((p[axis]-lo)/(hi-lo)-.5)
    }

    // Clip each corner of the hexagon. Separate vertex rows preserve hard facet normals.
    function prism(root,tip,r,phase,dark=false) {
      const axis=V.norm(V.sub(tip,root)), length=V.dist(root,tip)
      const u=V.norm(V.cross(axis,[0,0,1])), v=V.cross(axis,u)
      const ring=(h,width)=>Array.from({length:12},(_,j)=>{
        const a=phase+Math.floor(j/2)*PI/3+(j%2 ? .033 : -.033)
        const z=h ? length-r*(h+.29*cos(2*a+phase)+.21*sin(3*a)) : 0
        return V.mad(V.mad(V.mad(root,axis,z),u,r*width*cos(a)),v,r*width*sin(a))
      })
      const foot=ring(0,1), shoulder=ring(1.73,1), crown=ring(1.54,.93)
      for(let j=0;j<12;j++) {
        const k=(j+1)%12, bevel=j%2===0
        const a=phase+(j/2)*PI/3
        const side=V.add(V.mul(v,cos(a)),V.mul(u,-sin(a)))
        const shade=cos(4*a+phase)*.68+.32*sin(a*3)
        function facet(kind,...row) {
          const normal=V.norm(V.cross(V.sub(row[1],row[0]),V.sub(row[2],row[0])))
          const tag={normal,root,axis,length,r,side,shade,bevel,kind,dark,phase}
          const ids=row.map(point)
          tri(tag,ids[0],ids[1],ids[2])
          if(ids.length===4) tri(tag,ids[0],ids[2],ids[3])
        }
        facet('foot',root,foot[k],foot[j])
        facet('wall',foot[j],foot[k],shoulder[k],shoulder[j])
        facet('lip',shoulder[j],shoulder[k],crown[k],crown[j])
        facet('cap',crown[j],crown[k],tip)
      }
    }
    prism([-.13,.36,.02],[.33,4.14,-.16],.55,.2)
    function spray(a,d,reach,h,r,dark=false) {
      prism([d*sin(a),r<.2 ? .22 : .34,d*cos(a)],[reach*sin(a),h,reach*cos(a)],r,a*1.47,dark)
    }
    spray(-1.45,.38,1.38,3.07,.39)
    spray(-.27,.48,1.29,2.31,.33,true)
    spray(.73,.46,1.43,1.92,.28)
    spray(1.76,.41,1.49,2.63,.344,true)
    spray(3.06,.39,1.36,2.72,.34,true)
    spray(4.12,.47,1.36,1.86,.27)
    for(const a of [-1.85,-.87,.25,1.31,2.47,3.64]) {
      spray(a,.7,1.39,1.33+.23*cos(5*a),.172,sin(3*a)>.5)
      spray(a+.21,.84,1.44,1.15+.11*sin(4*a),.114)
    }

    if(faces.length>targetTriangles || min(...points.map(p=>p[1]))!==0)
      throw Error('Glacier cluster exceeds triangle budget or misses ground')
    S.box([0,.35,0],[.8,.35,.8],{r:[1,2,3]})
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces},fur:false})
    mesh.sampleSurface=(p,n,f)=>{
      const [x,y,z]=p, part=parts[f]
      const wash=N(4*x,5*y,4*z)-.5, dab=N(19*x,17*y,19*z)-.5, grain=N(74*x,86*y,74*z)-.5
      let rgb, emission, roughness=.88
      if(part.axis) {
        const {root,axis,length,r,side,shade,bevel,kind,dark,phase}=part
        n=part.normal
        const d=V.sub(p,root), t=clamp(V.dot(d,axis)/length), u=V.dot(d,side)/r
        const core=fade(.25,.58,t)*fade(.94,.62,t)*fade(.44,.03,abs(u))
        const stria=N(u*2,38*t+u*3,phase)-.5
        const crack=fade(.055,.006,abs(N(4*u,12*t,phase)-.47))*fade(.1,.31,dab)
        const edge=bevel ? 1 : fade(.425,.48,abs(u))
        const cap=kind==='cap' ? 1 : 0
        const bands=sin(24*t+1.7*abs(u+.1)+phase+.53*sin(t*16+shade))
        const step=fade(.37,.03,abs(bands))*fade(.23,.43,t)*fade(.81,.67,t)*fade(-.38,.13,wash)
        const ray=fade(.15,.02,abs(u+.29-.83*(t-.4)))*fade(.24,.62,t)*fade(.88,.69,t)
        const bubble=fade(.79,.94,N(13*x,11*y,13*z))*fade(.19,.53,t)
        const lip=kind==='lip' ? .21+.12*shade : 0
        const glow=.76*t+.36*shade+.09*stria+.16*core+.12*crack+.16*step+.15*ray+.46*bubble
        rgb=dark ? mix([28,62,112],[66,142,208],glow) : mix([26,118,178],[74,224,245],glow)
        const frost=edge*(.14+.33*t)+.68*t**15+.07*cap+.18*bubble+.09*step+lip
        rgb=mix(rgb,[218,254,255],frost+max(0,glow-.85)*.58)
        const socket=fade(1.23,.53,y)
        rgb=mix(rgb,[13,60,111],.48*socket)
        const e=clamp(.07*glow**2+.24*core+.23*edge*t+.07*step+.25*bubble+lip)*(1-socket)
        emission=dark ? [.05*e,.21*e,.49*e] : [.16*e,.64*e,.81*e]
        roughness=(dark ? .22 : .2)+.04*shade
      } else {
        const h=y+.064*sin(4*x+z)+.034*sin(8*z-2*x)+.04*wash
        const stroke=N(4*x,h*39,5*z)-.5
        const line=sin(28*h+sin(9*h)+.3*dab)
        const light=.42+.31*n[1]+.19*line+.42*wash+.35*stroke
        rgb=mix([38,46,62],[76,90,108],light)
        const bounce=fade(1.44,.72,hypot(x,z))*fade(.31,.88,y)
        rgb=mix(rgb,[67,207,244],bounce*(.59+.23*n[1]))
        const cleft=fade(.58,.77,N(8*x-y,2*y,7*z)+.17*dab)
        const ao=(.62+.38*fade(0,.35,y))*(.87+.13*n[1]+.2*dab+.12*grain-.25*fade(-.75,-1,line)-.27*cleft)
        rgb=rgb.map(c=>c*ao)
        const snow=part.snow ? fade(.45,.88,n[1])*fade(.57,.96,n[1]+.35*wash+.22*dab) : 0
        const sparkle=fade(.31,.46,grain)
        rgb=mix(rgb,mix([104,157,194],[228,240,250],n[1]-.38+.48*wash+.27*dab+sparkle),snow)
        roughness-=snow*(.16+.14*sparkle)
        n=V.norm([n[0]+.14*dab,n[1]+.18*stroke,n[2]+.14*grain])
      }
      return {color:rgb.map(c=>clamp(c/255)**2.2),normal:n,roughness,metallic:0,emission}
    }
    return mesh
  }
  function build(seed) {
    const {points,faces,sampleSurface}=model(seed)
    const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),uvs:points.flatMap(()=>[0,0]),
      materials:[{id,color:0xffffff}],cornerTints:faces.flatMap((row,f)=>row.flatMap(i=>
        sampleSurface(points[i],[0,1,0],f).color.map(c=>c**(1/2.2))))})
    return makeBuilder(seed).finish({meshes:[mesh],cam:{target:[0,2.07,0],dist:10,pitch:.14,yaw:.35}})
  }
  return {id,name,seed:43,model,build}
}
