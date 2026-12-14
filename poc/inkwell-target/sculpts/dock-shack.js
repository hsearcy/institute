const {sin,cos,PI,abs,min,max,hypot,floor} = Math
const range=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const sides=[-1,1], tau=2*PI
const clamp=t=>min(1,max(0,t))
const hash=i=>{const v=sin(127.1*i+45.2)*43758.5453;return v-floor(v)}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*clamp(t))
const rect=(x,y,w,h)=>[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]]
const circle=(x,y,r,n)=>range(n,j=>[x+r*cos(tau*j/n),y+r*sin(tau*j/n)])

// Both coastal props use the same timber, rope and continuous UV strips.
function shipyard({makeBuilder,makeSculpt,KIT:K},seed,colors,weights) {
  const B=makeBuilder(seed), V=K.V, S=K.sculpt(makeSculpt(B))
  const palette={oak:[120,69,43],trim:[170,106,62],plank:[167,114,73],dark:[66,36,28],
    brass:[213,142,55],bronze:[154,89,41],iron:[70,57,54],rope:[189,143,87],...colors}
  const points=[],faces=[],charts=[],regions=[],cornerNormals=[],shadows=[]
  let turn=0,key=seed
  const rotate=([x,y,z])=>[x*cos(turn)+z*sin(turn),y,z*cos(turn)-x*sin(turn)]
  const vertex=p=>points.push(rotate(p))-1
  const N=(x,y,z)=>B.n3(x,y,z)-.5
  function chart(tag,w,h) {
    const c={tag,key,w,h,start:faces.length,uv:[],scale:weights[tag]??1}
    charts.push(c)
    return (ids,uv)=>{
      const [p,q,r]=ids.map(i=>points[i]), ab=V.sub(q,p),ac=V.sub(r,p),cross=V.cross(ab,ac)
      const normal=V.norm(cross),inv=1/V.len(cross)
      const da=V.mul(V.cross(ac,normal),inv),db=V.mul(V.cross(normal,ab),inv)
      const gradient=i=>V.add(V.mul(da,uv[1][i]-uv[0][i]),V.mul(db,uv[2][i]-uv[0][i]))
      const u=gradient(0),v=gradient(1)
      regions.push({c,p,u,v,U:V.norm(u),T:V.norm(v),offset:uv[0]})
      faces.push(ids)
      c.uv.push(uv)
      cornerNormals.push([normal,normal,normal])
    }
  }
  // A strip with shared vertices also shares its shading normals along the bends.
  function grid(tag,rows) {
    const cols=rows[0].length-1, steps=rows.length-1
    const dist=(a,b)=>V.dist(points[a],points[b])
    const lengths=(n,f)=>{
      const l=[0]
      for(let i=0;i<n;i++) l.push(l[i]+f(i))
      return l
    }
    const x=lengths(cols,j=>rows.reduce((s,row)=>s+dist(row[j],row[j+1]),0)/rows.length)
    const y=lengths(steps,i=>rows[i].reduce((s,p,j)=>s+dist(p,rows[i+1][j]),0)/(cols+1))
    const start=faces.length,tri=chart(tag,x[cols],y[steps]),normals=new Map()
    for(let i=0;i<steps;i++) for(let j=0;j<cols;j++) {
      const a=rows[i],b=rows[i+1],l=x[j],r=x[j+1],d=y[i],t=y[i+1]
      tri([a[j],a[j+1],b[j]],[[l,d],[r,d],[l,t]])
      tri([b[j],a[j+1],b[j+1]],[[l,t],[r,d],[r,t]])
    }
    if(steps>1||cols>1) {
      for(let i=start;i<faces.length;i++) faces[i].forEach((p,j)=>
        normals.set(p,V.add(normals.get(p)||[0,0,0],cornerNormals[i][j])))
      for(let i=start;i<faces.length;i++) cornerNormals[i]=faces[i].map(p=>V.norm(normals.get(p)))
    }
  }
  function cap(tag,ids) {
    const p=points[ids[0]],u=V.norm(V.sub(points[ids[1]],p))
    const v=V.norm(V.cross(V.cross(u,V.sub(points[ids[2]],p)),u))
    const xy=ids.map(i=>[V.dot(V.sub(points[i],p),u),V.dot(V.sub(points[i],p),v)])
    const lo=[0,1].map(j=>min(...xy.map(q=>q[j])))
    const tri=chart(tag,...lo.map((l,j)=>max(...xy.map(q=>q[j]))-l))
    for(let j=1;j<ids.length-1;j++) {
      const t=[0,j,j+1]
      tri(t.map(k=>ids[k]),t.map(k=>[xy[k][0]-lo[0],xy[k][1]-lo[1]]))
    }
  }
  function sweep(tag,rows,{round=false,loop=false,ends=[tag,tag],side=()=>tag}={}) {
    key++
    const rings=rows.map(row=>row.map(vertex))
    if(loop) rings.push(rings[0])
    else {
      cap(ends[0],[rings[0][0],...rings[0].slice(1).reverse()])
      cap(ends[1],rings.at(-1))
    }
    if(round) grid(tag,rings.map(row=>[...row,row[0]]))
    else rings[0].forEach((_,j)=>grid(side(j),rings.map(row=>[row[j],row[(j+1)%row.length]])))
  }
  const cast=(tag,q,z,d,opts)=>sweep(tag,sides.map(s=>q.map(([x,y])=>[x,y,z+s*d/2])),opts)
  function box(tag,x,y,z,w,h,d) {
    cast(tag,rect(x,y,w,h),z,d)
    if(max(w,h,d)>.25&&min(w,h,d)>.055)
      shadows.push({p:rotate([x,y,z]),r:rotate([w/2,h/2,d/2]).map(abs),key})
  }
  function beam(tag,x,y,X,Y,z,w,d) {
    const a=Math.atan2(Y-y,X-x)
    cast(tag,rect(0,0,hypot(X-x,Y-y),w).map(([u,v])=>
      [(x+X)/2+u*cos(a)-v*sin(a),(y+Y)/2+v*cos(a)+u*sin(a)]),z,d)
  }
  function post(tag,x,z,levels,count=10,ends) {
    sweep(tag,levels.map(([y,r])=>range(count,j=>{
      const a=tau*(j+.5)/count
      return [x+r*sin(a),y,z+r*cos(a)]
    })),{round:true,ends})
  }
  function line(path,r,tag='rope',count=5) {
    let u
    sweep(tag,path.map((p,i)=>{
      const axis=V.norm(V.sub(path[i+1]||p,path[i-1]||p))
      const v=V.norm(V.cross(axis,u||(abs(axis[0])>.9?[0,1,0]:[1,0,0])))
      u=V.cross(v,axis)
      return range(count,j=>V.mad(V.mad(p,u,r*cos(tau*j/count)),v,r*sin(tau*j/count)))
    }),{round:true})
  }
  function coil(x,y,z,r,loops,thick=.036) {
    line(range(loops*10+1,i=>{
      const a=tau*i/10,R=r+.009*sin(a*1.4)
      return [x+R*sin(a),y+thick*(1+i/5)+.007*cos(a),z+R*cos(a)]
    }),thick,'rope',4)
  }
  function finish(id,name,options,shade) {
    if(!options) return B.finish({meshes:[K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),
      uvs:points.flatMap(()=>[0,0]),materials:Object.entries(palette).map(([id,[r,g,b]])=>({id,color:r*65536+g*256+b})),
      faceMaterials:regions.map(({c})=>Object.keys(palette).indexOf(c.tag))})]})
    if(faces.length>options.targetTriangles||min(...points.map(p=>p[1]))!==0)
      throw new Error(name+' has '+faces.length+' triangles. Check budget and ground plane.')
    const uvs=[]
    charts.sort((a,b)=>min(b.w,b.h)*b.scale-min(a.w,a.h)*a.scale)
    function pack(density) {
      let x=5,y=5,row=0
      for(const c of charts) {
        const flip=c.h>c.w
        const w=max(4,Math.ceil(density*c.scale*max(c.w,c.h)))
        const h=max(4,Math.ceil(density*c.scale*min(c.w,c.h)))
        if(x+w>1019) {x=5;y+=row+5;row=0}
        if(y+h>1019||x+w>1019) return false
        c.uv.forEach((tri,i)=>uvs[c.start+i]=tri.map(([u,v])=>
          [(x+w*(flip?1-v/c.h:u/c.w))/1024,(y+h*(flip?u/c.w:v/c.h))/1024]))
        row=max(row,h)
        x+=w+5
      }
      return true
    }
    let density=180
    while(density&&!pack(density)) density--
    if(!density) throw new Error('Too many UV charts for 1024 px')
    S.box([0,1,0],[1,1,1],{r:[1,2,3]})
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces},fur:false,targetTriangles:options.targetTriangles})
    Object.assign(mesh,{uvs,bakeUVs:true,cornerNormals,closed:true})
    mesh.sampleSurface=(p,n,f)=>{
      const {c,p:origin,u,v,U,T,offset}=regions[f],{w,h,tag,key}=c
      const [x,y,z]=p,q=V.sub(p,origin)
      const a=offset[0]+V.dot(q,u),b=offset[1]+V.dot(q,v)
      const A=min(a,w-a),D=min(b,h-b),edge=min(A,D)
      const wash=N(3*x,3*y,3*z),dab=N(11*x,11*y,11*z),grain=N(38*x,37*y,40*z)
      const variation=hash(key)-.5
      const m={rgb:palette[tag],light:1+.17*dab+.09*grain,roughness:.82+.12*grain,metallic:0,du:.12*grain,dv:.12*dab}
      if(['oak','trim','plank','dark','paint','hull','teal','post','door','spar'].includes(tag)) {
        const along=w>h&&!['post','spar','paint'].includes(tag)
        const l=along?a:b,t=along?b:a
        const k=hypot((l-max(w,h)*hash(key+5))*.42,t-min(w,h)*.49)
        const knot=clamp(1-k*7),warp=t+.014*sin(6*l+19*t+key)+.025*wash+.052*knot
        const vein=N(warp*17,l*1.8,key),fiber=N(warp*47,l*3.2,key)
        const ring=sin(111*warp+8*vein+fiber*2+key)
        const lip=clamp(1-edge*32)
        m.light=.98+.21*variation+.38*vein+.32*fiber+.12*wash+.08*grain+.078*ring+.2*lip
          +knot*(.21*sin(k*151)-.23)
        m.du+=.16*fiber+.32*clamp(1-A*35)*(a<w/2?-1:1)
        m.dv+=.18*vein+.32*clamp(1-D*35)*(b<h/2?-1:1)
        if(tag==='paint'||tag==='teal') {
          const chip=clamp((vein+.47*fiber+wash*.37+lip*.28-.24)*4)
          m.rgb=mix(m.rgb,[191,136,83],chip*.86)
        }
      } else if(tag==='rope') {
        const twist=sin(tau*(3*a/w+14*b)+wash)
        m.light=.88+.135*twist-.22*clamp(-twist*4-2.6)+.12*grain+.08*dab
        m.du+=.23*twist
      } else if(['brass','bronze','iron'].includes(tag)) {
        m.metallic=.49
        m.roughness=.38+.16*grain
        m.light+=.28*clamp(1-edge*46)+.24*n[1]+.21*wash
      }
      shade(m,{tag,x,y,z,a,b,w,h,A,D,edge,n,key,variation,wash,dab,grain})
      let shadow=0
      for(const box of shadows) if(box.key!==key) {
        const d=max(0,abs(x-box.p[0])-box.r[0],abs(y-box.p[1])-box.r[1],abs(z-box.p[2])-box.r[2])
        shadow=max(shadow,.39/(1+16*d))
      }
      const light=m.light*(1-shadow)*(.94+.11*n[1])
      return {color:m.rgb.map(c=>clamp(c*light/255)**2.2),emission:m.emission,metallic:m.metallic,
        roughness:m.roughness,normal:V.norm(V.mad(V.mad(n,U,m.du),T,m.dv))}
    }
    return mesh
  }
  return {face:a=>turn=a,box,cast,beam,sweep,post,line,coil,vertex,grid,finish,N,
    range,rect,circle,tau,sides,hash,clamp,mix}
}

module.exports = kit => {
  const id='dock-shack',name='Saltpray Post Dock Shack'
  function build(seed,options) {
    const {face,box,cast,beam,sweep,post,line,coil,finish,N}=shipyard(kit,seed,{
      paint:[61,128,141],slate:[89,105,128],patch:[155,113,79],cut:[204,149,89],
      post:[140,90,55],door:[155,86,44],lit:[255,182,60],night:[30,58,74],
      jade:[37,181,129],aqua:[42,163,204],amber:[229,118,36],lamp:[255,217,111]
    },{dark:.26,paint:1.58,slate:1.4,patch:1.5,rope:1.9,plank:1.12,door:1.42,
      cut:1.4,lit:1.7,jade:2.6,aqua:2.6,amber:2.6,lamp:2,night:1.55})

    // Pier stringers and a short finger pier in front of the door.
    for(const z of [-2.26,-.12,2.14]) box('oak',0,1.09,z,5.94,.23,.19)
    for(const x of [-.9,.93]) box('oak',x,1.09,2.91,.18,.22,1.88)
    for(let i=0;i<18;i++)
      box('plank',(i-8.5)*5.8/18,1.28+.014*hash(i+7),-.06,-.012+5.8/18,.164,4.86+.065*hash(i+1))
    for(let j=0;j<5;j++) box('plank',0,1.27+.018*hash(j),2.534+j*.303,2.04+.05*hash(j),.16,.293)
    for(const s of sides) {
      for(const z of [-2.27,-.12,2.14,3.79]) {
        const x=s*(z>2.2?.94:2.76),top=1.89+.23*hash(x+z)-(z>2.2?.27:0)
        post('post',x,z,[[0,.146],[1.28,.129],[top-.036,.149],[top,.126]],9,['dark','cut'])
        coil(x,top-(z<2.2?.269:.166),z,.17,z<2.2?2:1,.034)
      }
      const X=s*2.76
      for(const z of [-2.27,-.12]) {
        const span=z< -1?2.15:2.26
        line(range(8,i=>[X,1.78-.24*sin(PI*i/7),z+span*i/7]),.033)
      }
      face(s*PI/2)
      beam('oak',-2.12,.39,.15,1.13,2.72,.143,.153)
      beam('oak',.12,1.13,2.27,.39,2.72,.143,.153)
      face(0)
      beam('oak',s*2.74,.51,s*1.49,1.12,2.12,.142,.146)
    }
    coil(-1.92,1.369,1.929,.296,4,.047)
    line([[-1.92,1.419,2.216],[-1.72,1.42,2.36],[-1.68,1.34,2.455],
      [-1.61,1.07,2.49],[-1.44,.98,2.47],[-1.337,1.1,2.46],[-1.31,1.36,2.422],[-1.21,1.408,2.22]],.041)

    // Blue siding, with the peaks cut to the gable rake.
    const peak=x=>5.13-.747*abs(x)
    cast('dark',[[-1.74,1.33],[1.74,1.33],[1.74,3.81],[0,5.125],[-1.74,3.81]],-.32,3.237)
    for(const s of sides) {
      face(s>0?0:PI)
      const z=1.344+(1-s)*.32
      for(let i=0;i<14;i++) {
        const l=-1.76+i*.252,r=l+.247
        cast('paint',[[l,1.358],[r,1.358],[r,peak(r)+.09],[l,peak(l)+.09]],z+.016*hash(i),.116)
      }
      for(const t of sides) {
        box('trim',1.759*t,2.612,z,.213,2.57,.234)
        beam('trim',-.065*t,5.247,2.233*t,3.538,z+.318,.192,.196)
      }
      box('trim',0,3.767,z+.041,3.66,.182,.18)
      face(s*PI/2)
      for(let i=0;i<13;i++) box('paint',.32*s+(i-6)*.25,2.576,1.737+hash(i)*.018,.244,2.454,.12)
      box('oak',.32*s,3.706,1.824,4.086,.172,.196)
      for(let j=-3;j<=3;j++) box('oak',.32*s+j*.595,3.622,1.938,.123,.16,.415)
      face(0)
    }

    // Dipped ridge, split slate courses and corrugated repairs.
    const roof=(x,z)=>5.265-.75*x+.037*(z+.32)**2
    for(const s of sides) {
      const tile=(tag,x,X,rows,base,lip)=>{
        sweep(tag,rows.map(z=>{
          const a=roof(x,z)+base,b=roof(X,z)+base
          const row=[[s*x,a,z],[s*X,b,z],[s*X,b+lip,z],[s*x,a+.038,z]]
          return s>0?row:row.reverse()
        }),{side:j=>j===(s>0?2:0)?tag:'dark',ends:['oak','oak']})
      }
      tile('oak',-.045,2.19,range(5,k=>-2.34+1.01*k),-.162,.138)
      for(let i=0;i<7;i++) {
        const count=9+i%2
        const cuts=range(count+1,j=>j===0?-2.35:j===count?1.71:
          -2.35+4.06*(j-.5*(i%2)+.19*(hash(i*19+j)-.5))/9)
        for(let j=0;j<count;j++) {
          const x=.31*i
          tile('slate',x,x+.358+.056*hash(j+11*i),[cuts[j],cuts[j+1]-.007],
            .006+.02*hash(j+8*i),.091+.022*hash(i+j))
        }
      }
      for(const [x,z] of [[.31,.47*s-.32],[1.23,-.99*s-.32]]) {
        for(let j=0;j<7;j++) tile('patch',x,x+.649+.035*hash(j),[z+j*.096,z+(j+1)*.096],
          .111+.032*(j%2),.069)
      }
    }
    sweep('trim',range(9,i=>{
      const z=-2.45+i*.533
      return rect(0,roof(0,z)+.104,.297,.247).map(([x,y])=>[x,y,z])
    }))

    // Door hardware, shutters and the hanging light under the gable.
    box('dark',-.761,2.385,1.445,1.25,2.06,.13)
    for(let j=0;j<5;j++) box('door',-1.174+.206*j,2.37,1.514,.199,2.018,.096)
    for(const s of sides) box('trim',-.761+s*.6,2.411,1.52,.14,2.102,.217)
    box('plank',-.76,3.445,1.54,1.438,.18,.237)
    const pin=(x,y,z,r=.033)=>cast('brass',circle(x,y,r,r<.04?4:7),z,.043)
    for(const y of [1.7,3.046]) {
      box('iron',-.872,y,1.577,.935,.122,.065)
      for(const x of [-1.228,-.907,-.501]) pin(x,y,1.619)
    }
    box('iron',-.392,2.267,1.583,.134,.276,.071)
    pin(-.392,2.303,1.646,.071)
    line(range(11,i=>[-.392+.076*sin(i*tau/10),2.219+.102*cos(i*tau/10),1.678]),.023,'bronze')
    const window=(x,y,z)=>{
      box('oak',x,y,z,1.006,1.184,.204)
      box('lit',x,y,z+.103,.799,.964,.054)
      box('trim',x,y,z+.132,.066,1.016,.068)
      box('trim',x,y,z+.135,.831,.068,.066)
      for(const s of sides) {
        box('plank',x,y+s*.588,z+.058,1.129,.131,.274)
        const X=x+s*.611
        box('door',X,y,z+.079,.316,.966,.105)
        for(const t of sides) box('plank',X,y+t*.32,z+.15,.35,.095,.054)
        beam('trim',X-.116*s,y-.291,X+.116*s,y+.296,z+.151,.078,.061)
      }
    }
    window(.847,2.662,1.465)
    face(PI)
    window(0,2.64,2.093)
    face(0)
    box('iron',0,4.502,1.636,.074,.075,.501)
    box('bronze',0,4.431,1.435,.193,.295,.084)
    line([[0,4.52,1.846],[0,4.379,1.846]],.031,'iron')
    post('bronze',0,1.846,[[4.227,.258],[4.282,.25],[4.398,.077]],6)
    post('lamp',0,1.846,[[3.859,.149],[4.233,.21]],6)
    post('bronze',0,1.846,[[3.767,.065],[3.844,.196],[3.901,.201]],6)
    for(let i=0;i<6;i++) {
      const a=(i+.5)*tau/6
      line([[.15*sin(a),3.857,1.846+.15*cos(a)],[.218*sin(a),4.249,1.846+.218*cos(a)]],.02,'iron',4)
    }

    for(const s of sides) {
      face(s*PI/2)
      for(const t of sides) {
        const x=.32*s+.664*t
        cast('oak',circle(x,2.617,.487,20),1.812,.126)
        cast(t===s?'lit':'night',circle(x,2.617,.366,20),1.883,.046)
        sweep('brass',range(20,j=>rect(.409,1.9,.115,.118).map(([r,z])=>
          [x+r*cos(j*tau/20),2.617-r*sin(j*tau/20),z])),{loop:true})
        for(let j=0;j<6;j++) pin(x+.407*cos(j*PI/3),2.617+.407*sin(j*PI/3),1.964,.029)
      }
      for(const [dx,y,r,tag] of [[-1.369,2.952,.228,'aqua'],[-1.144,3.235,.166,'amber'],[1.346,2.892,.249,'jade']]) {
        const x=(.32+dx)*s
        line([[x,3.742,2.042],[x,y+r,2.042]],.026)
        post('bronze',x,2.042,[[y+.81*r,.089],[y+1.14*r,.058]],6)
        post(tag,x,2.042,range(7,j=>{
          const a=(j-3)*.472
          return [y+r*sin(a),r*cos(a)]
        }),9)
      }
    }
    face(0)
    function crate(x,y,z,w) {
      box('door',x,y,z,w,w,w)
      for(const j of [0,1,3]) {
        face(j*PI/2)
        const X=[x,-z,-x,z][j],Z=[z,x,-z,-x][j]+w/2+.015
        for(const s of sides) {
          box('plank',X,y+s*(w/2-.04),Z,w,.078,.052)
          box('trim',X+s*(w/2-.04),y,Z,.078,w-.154,.053)
        }
        beam('plank',X-w*.386,y-w*.386,X+w*.386,y+w*.386,Z,.077,.052)
      }
      face(0)
    }
    crate(1.58,1.672,1.858,.61)
    crate(2.25,1.7,1.742,.665)
    crate(2.044,2.314,1.753,.585)
    crate(-2.234,1.69,-1.437,.644)

    return finish(id,name,options,(m,{tag,x,y,z,a,b,w,h,edge,n,variation,wash,dab,grain})=>{
      if(tag==='paint') {
        m.rgb=mix(m.rgb,[148,184,167],.16+.34*variation+.26*wash)
        m.light*=.69+.32*clamp(edge*19)
        m.light*=.45+.55*clamp(min(y-1.34,abs(y-3.76)-.065)*2.12)
        if(abs(x)>1.7) m.light*=1-.37*clamp(1-abs(hypot(abs(z+.32)-.664,y-2.617)-.45)*5)
      } else if(tag==='slate'||tag==='patch') {
        const rim=clamp(1-edge*29),blotch=N(x*5,y*6,z*4)+.5*dab
        m.rgb=tag==='slate'?mix([49,65,90],[147,165,177],.46+variation*.61+wash*.25):
          mix([105,71,55],[181,186,179],.5+blotch)
        m.rgb=mix(m.rgb,[183,120,75],clamp((blotch-.18)*3)*.72)
        m.light=(.95+.23*dab+.12*grain+.16*rim)*(.68+.32*clamp((abs(x)%.31)*12+.04))
        m.du+=.28*rim
      } else if(tag==='cut') {
        m.light+=.13*sin(128*hypot(a-w/2,b-h/2)+2*dab)
      } else if(tag==='post') {
        m.rgb=mix([55,62,46],m.rgb,clamp(y*1.71+wash*.45))
      } else if(tag==='lit'||tag==='lamp') {
        const hot=tag==='lamp'?1:clamp(1.2-1.52*hypot(a/w-.5,b/h-.5))
        m.emission=[2.1,.82,.126].map(c=>c*hot)
        m.roughness=.28
      } else if(tag==='night') {
        m.rgb=mix(m.rgb,[141,204,209],clamp(.34+.53*(b-a)-.7*abs(sin(9*a-6*b))))
        m.roughness=.21
      } else if(['aqua','jade','amber'].includes(tag)) {
        const net=min(abs(sin((a/w*5+b/h*3)*PI)),abs(sin((a/w*5-b/h*3)*PI)))
        const shine=clamp((.95-hypot(n[0]-.74,n[1]-.54,n[2]-.42))*1.3)
        m.rgb=mix(m.rgb,[255,255,227],shine**7+.4*max(n[1],0))
        m.rgb=mix(m.rgb,[226,171,99],clamp(1.61-net*3.4))
        m.roughness=.22
        m.light*=1.02+.24*n[1]
      }
      if(!m.emission) {
        const glow=clamp(1-hypot(x,y-4.07,z-1.82)*1.27)**2
        if(glow) m.emission=[1.04,.342,.042].map(c=>c*glow)
      }
      if(tag==='plank'&&y<1.44) m.light*=.51+.49*clamp(max(abs(x)-1.78,abs(z+.32)-1.69)*2)
      if(y<1.19) m.light*=.68+.34*clamp(y)
    })
  }
  return {id,name,seed:73,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
module.exports.shipyard=shipyard
