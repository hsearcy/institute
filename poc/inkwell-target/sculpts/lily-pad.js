const web = require('node:module').createRequire(require.resolve('../../../web/package.json'))
const { ShapeUtils, Vector2 } = web('three')
const { sin,cos,PI,min,max,abs,hypot,atan2,floor } = Math
const turn=2*PI
const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const clamp=t=>min(1,max(0,t))
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*clamp(t))

module.exports = ({KIT:K,makeBuilder,makeSculpt}) => {
  const id='lily-pad', name='Lily Pad & Lotus', V=K.V
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B))
    const points=[], faces=[], regions=[], uvs=[], normals=[]
    const vertex=(x,y,z,n)=>{normals.push(n); return points.push([x,y,z])-1}
    const uv=(x,y)=>[x/1024,y/1024]
    const circle=(x,y,z,r,n,phase=0)=>range(n,i=>{
      const a=phase+i*turn/n
      return vertex(x+r*sin(a),y,z+r*cos(a))
    })
    function tri(part,face,chart) {
      faces.push(face)
      regions.push(part)
      uvs.push(chart)
    }
    function band(part,a,b,at) {
      a.forEach((p,i)=>{
        const j=(i+1)%a.length
        const l=at(i,0,i), r=at(i+1,0,i), s=at(i,1,i), t=at(i+1,1,i)
        tri(part,[p,a[j],b[j]],[l,r,t])
        tri(part,[p,b[j],b[i]],[l,t,s])
      })
    }
    function cap(part,rim,holes,project,back=false) {
      const plane=loop=>loop.map(i=>new Vector2(points[i][0],-points[i][2]))
      const ids=[rim,...holes].flat()
      for(const indices of ShapeUtils.triangulateShape(plane(rim),holes.map(plane))) {
        const face=indices.map(i=>ids[i])
        if(back) face.reverse()
        tri(part,face,face.map(project))
      }
    }

    // The small contact patch joins the two leaves underneath the raised lip.
    const fx=.32, fz=-.028, step=turn/8
    const foot=circle(fx,.035,fz,.047,24,0)
    const low=circle(.114,.035,.055,.033,8)
    const high=circle(.114,.054,.055,.033,8)
    const green={kind:'stem'}
    band(green,low,high,(i,j)=>uv(810+20*i,522+22*j))
    function pad(x,z,r,notch,left) {
      const part={kind:'pad',x,z,r,left}
      const outline=[]
      function edge(a,t) {
        const b=notch+a, d=r*t*(1+.021*sin(5*b)+.014*cos(9*b))
        outline.push([d*sin(b),d*cos(b)])
      }
      for(const t of [.15,.32,.56,.8,.94]) edge(.234-.047*(1-t),t)
      for(let i=0;i<36;i++) edge(.303+(turn-.606)*i/35,i===0||i===35?.99:1)
      for(const t of [.94,.8,.56,.32,.15]) edge(-.234+.047*(1-t),t)
      edge(0,.12)
      const rings=[[.023,0,-1],[.005,.005,-.73],[0,.017,0],[.005,.03,.68],[.023,.035,1]]
      const loops=rings.map(([inset,height,ny])=>outline.map(([u,v],i)=>{
        const side=j=>{
          const [a,b]=outline[(i+j+outline.length)%outline.length]
          return V.norm([j*(v-b),0,j*(a-u)])
        }
        const [nx,,nz]=V.norm(V.add(side(-1),side(1)))
        const dx=u-inset*nx, dz=v-inset*nz
        const curl=(1-inset/.023)*(.009+.006*sin(6*atan2(u,v)+x*9))
        const lift=left?.054*clamp((dx*.87+dz*.49+.06)/.32):0
        const h=Math.sqrt(1-ny*ny)
        return vertex(x+dx,lift+height+curl,z+dz,[nx*h,ny,nz*h])
      }))
      for(const back of [true,false]) {
        const size=back?220:512, offset=left?0:size
        const project=i=>uv(offset+size*(.5+.47*(points[i][0]-x)/r),
          (back?512:0)+size*(.5+.47*(points[i][2]-z)/r))
        const holes=left?(back?[high]:[]):(back?[]:[low,foot])
        const surface={...part,back}
        cap(surface,loops[back?0:4],holes,project,back)
        for(const j of back?[0,1]:[2,3]) {
          band(surface,loops[j],loops[j+1],(i,k)=>project(loops[j+k][i%outline.length]))
        }
      }
    }
    pad(-.22,-.134,.463,-.59,true)
    pad(.341,.188,.352,.77,false)

    // Adjacent petals share their root edges. Sweep ten-sided sections up and out.
    const outer=circle(fx,.104,fz,.083,24)
    band(green,foot,outer,(i,j)=>uv(602+8*i,522+32*j))
    function whorl(inner,lower,phase) {
      const upper=circle(fx,inner?.195:.149,fz,inner?.059:.087,24,phase)
      const mid=circle(fx,inner?.174:.122,fz,inner?.078:.09,8,phase)
      for(let k=0;k<8;k++) {
        const a=phase+step*(k+.5), dx=sin(a), dz=cos(a)
        const length=(inner?.296-.095*max(0,dz)**5:.429-.052*max(0,dz))+.012*sin(3*a+.8)
        const height=(inner?.402-.067*dz-.023*max(0,dz)**5:.251-.091*dz)+.013*sin(5*a)
        const part={kind:'petal',inner,dx,dz,length,height}
        const base=(loop,j)=>loop[(3*k+j)%24]
        let prev=[mid[(k+1)%8],base(upper,3),base(upper,2),base(upper,1),base(upper,0),
          mid[k],base(lower,0),base(lower,1),base(lower,2),base(lower,3)]
        const start=inner?.174:.122
        const p=(t,s,c)=>{
          const y=start+(height-start)*(inner?.68*t+.32*t*t:.08*t+.92*t*t)
          const root=inner?.078:.09, cup=inner?.107*max(0,dz)**5:0
          const r=root+(length-root)*t+cup*t*(1-t)
          const bend=atan2((height-start)*(inner?.68+.64*t:.08+1.84*t),length-root+cup*(1-2*t))
          const roll=(inner?.018:.016)*s*s*sin(PI*t)
          const h=roll+c*(.019+.014*sin(PI*t))*(1-t**6)
          const d=r-h*sin(bend)-.012*s*s*sin(PI*t)
          const w=.408*d*(1-.96*t**(inner?6:5))
          return vertex(fx+dx*d+dz*s*w,y+h*cos(bend),fz+dz*d-dx*s*w)
        }
        let from=0
        const chart=(j,t,side)=>uv((k+(inner?8:0))*64+32+28*cos(turn*j/10)*(.97-.47*(2*t-1)**2),
          741+135*t+(side>=5?144:0))
        for(const t of [.19,.38,.56,.73,.88,.964]) {
          const loop=range(10,j=>p(t,cos(turn*j/10),sin(turn*j/10)))
          band(part,prev,loop,(j,b,i)=>chart(j,b?t:from,i))
          prev=loop
          from=t
        }
        const tip=p(1,0,0)
        prev.forEach((v,j)=>tri(part,[v,prev[(j+1)%10],tip],[chart(j,from,j),chart(j+1,from,j),chart(2.5,1,j)]))
      }
      return upper
    }
    const shoulder=whorl(false,outer,0)
    const inner=circle(fx,.159,fz,.084,24,step/3)
    const pink={kind:'heart'}
    band(pink,[...shoulder.slice(1),shoulder[0]],inner,(i,j)=>uv(602+8*i,564+12*j))
    const throat=whorl(true,inner,step/3)
    const gold={kind:'gold'}
    const disc=circle(fx,.245,fz,.092,24,step/3)
    band(gold,throat,disc,(i,j)=>uv(602+8*i,586+48*j))
    const roots=[]
    for(let k=0;k<15;k++) {
      const a=k*turn/(k<10?10:5)+.26, d=k<10?.073:.034
      const h=(k<10?.083:.109)+.012*sin(k*7)
      const ring=(t,r)=>circle(fx+sin(a)*d*(1+.24*t),.245+h*t,fz+cos(a)*d*(1+.24*t),r,6)
      const bulb=[ring(0,.012),ring(.57,.014),ring(.78,.021),ring(.946,.015)]
      roots.push(bulb[0])
      const chart=(j,r)=>uv(463+(k%3)*48+r*sin(j*turn/6),534+floor(k/3)*40+r*cos(j*turn/6))
      for(let i=0;i<3;i++) band(gold,bulb[i],bulb[i+1],(j,b)=>chart(j,17-4*(i+b)))
      const tip=vertex(fx+sin(a)*d*1.24,.245+h,fz+cos(a)*d*1.24)
      bulb[3].forEach((v,j)=>tri(gold,[v,bulb[3][(j+1)%6],tip],[chart(j,5),chart(j+1,5),chart(0,0)]))
    }
    cap(gold,disc,roots,i=>uv(904+884*(points[i][0]-fx),638+884*(points[i][2]-fz)))

    const bounds=[0,1,2].map(i=>points.map(p=>p[i]))
    const origin=bounds.map((a,i)=>i===1?min(...a):(max(...a)+min(...a))/2)
    const scale=bounds.map((a,i)=>[1.35,.46,1.15][i]/(max(...a)-min(...a)))
    const scaled=points.map(p=>p.map((v,i)=>(v-origin[i])*scale[i]))
    const palette={pad:0x78a43e,stem:0x46682d,petal:0xffacc2,heart:0xe3798b,gold:0xffc22a}
    if(!options) {
      const mesh=K.sceneMeshes.create({id,positions:scaled.flat(),indices:faces.flat(),uvs:points.flatMap(()=>[0,0]),
        materials:Object.entries(palette).map(([id,color])=>({id,color})),
        faceMaterials:regions.map(r=>Object.keys(palette).indexOf(r.kind))})
      return B.finish({meshes:[mesh],cam:{target:[0,.2,0],dist:2.8,pitch:.46,yaw:.1}})
    }
    if(faces.length>options.targetTriangles || faces.length!==2*points.length-4)
      throw new Error(name+' has '+faces.length+' triangles and '+points.length+' vertices')
    S.ball([0,.12,0],[.6,.12,.5],[1,2,3])
    const mesh=K.model.fromSculpt(S,{name,topology:{points:scaled,faces},fur:false,targetTriangles:options.targetTriangles})
    Object.assign(mesh,{closed:true,uvs,bakeUVs:true})
    const sums=points.map(()=>[0,0,0])
    for(const face of faces) {
      const [a,b,c]=face.map(i=>scaled[i])
      const n=V.norm(V.cross(V.sub(b,a),V.sub(c,a)))
      for(const i of face) sums[i]=V.add(sums[i],n)
    }
    mesh.normals=sums.map((n,i)=>normals[i]||V.norm(n))
    mesh.sampleSurface=(pos,normal,f)=>{
      const [x,y,z]=pos.map((q,i)=>q/scale[i]+origin[i])
      const part=regions[f], {kind}=part
      const grain=B.n3(x*93,y*83,z*93)-.5, dab=B.n3(26*x,21*y,26*z)-.5
      let color, roughness=.49, light=1+.042*grain+.044*dab
      if(kind==='pad') {
        const u=(x-part.x)/part.r, v=(z-part.z)/part.r, r=hypot(u,v)
        const a=atan2(u,v), angle=10*a+.28*sin(3*a)+.2*r
        const vein=(.5+.5*cos(angle))**18*(1-r*.82)
        const edge=clamp((r-.9)*11)
        color=mix([26,71,44],part.left?[103,143,52]:[132,149,52],.47+.38*r-.29*u+.11*dab)
        color=mix(color,[155,179,76],.57*clamp(2-r*17)+.46*edge)
        light*=1+.2*vein+.055*sin(angle)-.13*edge**3
        light*=.4+.6*clamp((hypot(x-fx,z-fz)-.115)*3.5)
        if(!part.left) light*=.56+.44*clamp((hypot(x+.22,z+.134)-.45)*14)
        if(part.back) light*=.65
        normal=V.norm(V.add(normal,[.085*vein*cos(a),0,-.085*vein*sin(a)]))
        roughness=.31+.05*dab
      } else if(kind==='petal') {
        const {dx,dz,inner,length,height}=part
        const r=(x-fx)*dx+(z-fz)*dz, s=(x-fx)*dz-(z-fz)*dx
        const t=clamp((r-.08)/(length-.08)), side=s/max(.03,.39*r)
        const warm=clamp(.8*t+.2*(y-.12)/(height-.12))
        color=mix([174,46,81],inner?[239,132,161]:[233,118,149],warm*1.53)
        color=mix(color,[255,215,220],.58*warm**3+.55*side**2)
        light*=(.86+.14*warm)+.015*sin(24*side+t*4)-.06*side**2
        roughness=.42
      } else if(kind==='gold') {
        color=mix([205,94,5],[238,153,10],(y-.212)*13)
        color=mix(color,[255,209,63],(y-.305)*17)
        roughness=.39
      } else color=kind==='stem'?[56,93,34]:[184,59,88]
      return {color:color.map(c=>clamp(c*light/255)**2.2),normal,roughness,metallic:0}
    }
    return mesh
  }
  return {id,name,seed:143,build:seed=>build(seed),model:(seed,opts={})=>build(seed,opts)}
}
