const { sin, cos, PI, abs, min, max, hypot, floor, atan2 } = Math
const sides = [-1,1]
const range = (n,fn) => Array.from({length:n},(_,i)=>fn(i))
const clamp = t => max(0,min(1,t))
const mix = (a,b,t) => a.map((v,i)=>v+(b[i]-v)*clamp(t))
const hash = i => { const t=sin(127.1*i+45.2)*43758.5453; return t-floor(t) }
const rect = (x,y,w,h) => [[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]]
const square = (x,y,z,w,d=w) => rect(x,-z,w,d).map(([X,Z])=>[X,y,-Z])
const circle = (x,y,r,count) => range(count,i=>[x+r*cos(i*2*PI/count),y+r*sin(i*2*PI/count)])

// Both Beacon Town props use the same oak, hardware and face charts as the Survey Hall.
function workshop({makeBuilder,makeSculpt,KIT:K},seed,colors,scales) {
  const B=makeBuilder(seed), V=K.V, S=K.sculpt(makeSculpt(B))
  const palette={oak:[103,56,34], trim:[152,89,47], plank:[168,105,59], dark:[58,31,24],
    brass:[239,170,68], bronze:[144,82,39], iron:[65,58,58], ...colors}
  const points=[], faces=[], charts=[], paint=[], shadows=[]
  let turn=0, key=seed
  const rotate=([x,y,z])=>[x*cos(turn)+z*sin(turn),y,z*cos(turn)-x*sin(turn)]
  const vertex=p=>points.push(rotate(p))-1
  function panel(tag,ids) {
    const pts=ids.map(i=>points[i]), origin=pts[0]
    const u=V.norm(V.sub(pts[1],origin)), v=V.norm(V.cross(V.cross(u,V.sub(pts.at(-1),origin)),u))
    const xy=pts.map(p=>[V.dot(V.sub(p,origin),u),V.dot(V.sub(p,origin),v)])
    const bounds=xy[0].map((_,i)=>xy.map(p=>p[i]))
    const lo=bounds.map(a=>min(...a)), [w,h]=bounds.map((a,i)=>max(...a)-lo[i])
    const scale=scales[tag]??1
    const chart={tag,key,origin,u,v,w,h,lo,scale,start:faces.length,uv:[]}
    for(let j=1;j<ids.length-1;j++) {
      const tri=[0,j,j+1]
      faces.push(tri.map(i=>ids[i]))
      paint.push(chart)
      chart.uv.push(tri.map(i=>[(xy[i][0]-lo[0])/w,(xy[i][1]-lo[1])/h]))
    }
    charts.push(chart)
  }
  function sweep(tag,rows,side=()=>tag,ends=[tag,tag],loop=false) {
    key++
    const rings=rows.map(row=>row.map(vertex))
    if(!loop) {
      panel(ends[0],rings[0].slice().reverse())
      panel(ends[1],rings.at(-1))
    } else rings.push(rings[0])
    for(let i=1;i<rings.length;i++) {
      const prev=rings[i-1], ring=rings[i]
      ring.forEach((p,j)=>{
        const k=(j+1)%ring.length
        panel(side(j,i),[prev[j],prev[k],ring[k],p])
      })
    }
  }
  const cast=(tag,q,z,d,...args)=>sweep(tag,sides.map(s=>q.map(([x,y])=>[x,y,z+s*d/2])),...args)
  function box(tag,x,y,z,w,h,d) {
    cast(tag,rect(x,y,w,h),z,d)
    if(max(w,h,d)>.17 && min(w,h,d)>.04 && !['plaster','mortar','glass','dark'].includes(tag))
      shadows.push({p:rotate([x,y,z]),r:rotate([w/2,h/2,d/2]).map(abs),key})
  }
  function beam(tag,x,y,X,Y,z,w,d) {
    const a=atan2(Y-y,X-x)
    cast(tag,rect(0,0,hypot(X-x,Y-y),w).map(([u,v])=>
      [(X+x)/2+u*cos(a)-v*sin(a),(Y+y)/2+u*sin(a)+v*cos(a)]),z,d)
  }
  function hoop(tag,x,y,z,r,w,d,count) {
    sweep(tag,range(count,i=>rect(r,z,w,d).map(([R,Z])=>
      [x+R*cos(i*2*PI/count),y-R*sin(i*2*PI/count),Z])),undefined,undefined,true)
  }
  const N=(x,y,z)=>B.n3(x,y,z)-.5
  function finish(id,name,options,shade) {
    if(!options) {
      const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),uvs:points.flatMap(()=>[0,0]),
        materials:Object.entries(palette).map(([id,[r,g,b]])=>({id,color:r*65536+g*256+b})),
        faceMaterials:paint.map(p=>Object.keys(palette).indexOf(p.tag))})
      const height=max(...points.map(p=>p[1]))
      return B.finish({meshes:[mesh],cam:{target:[0,height/2,0],dist:height*2.5,pitch:.14,yaw:-.52}})
    }
    if(faces.length>options.targetTriangles || min(...points.map(p=>p[1]))!==0)
      throw new Error(name+' has '+faces.length+' triangles. Check the budget and ground plane.')
    // Keep each chart upright under rotation and leave room for dilation between islands.
    const uvs=[]
    charts.sort((a,b)=>min(b.w,b.h)*b.scale-min(a.w,a.h)*a.scale)
    function pack(density) {
      let x=5,y=5,row=0
      for(const c of charts) {
        const flip=c.h>c.w
        const w=max(3,Math.ceil(density*c.scale*max(c.w,c.h)))
        const h=max(3,Math.ceil(density*c.scale*min(c.w,c.h)))
        if(x+w>1019) { x=5; y+=row+5; row=0 }
        if(y+h>1019 || x+w>1019) return false
        c.uv.forEach((tri,i)=>uvs[c.start+i]=tri.map(([u,v])=>
          [(x+w*(flip?1-v:u))/1024,(y+h*(flip?u:v))/1024]))
        row=max(row,h)
        x+=w+5
      }
      return true
    }
    let density=120
    while(density && !pack(density)) density--
    if(!density) throw new Error('UV charts exceed the 1024 px atlas')
    S.box([0,1,0],[1,1,1],{r:[1,2,3]})
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces},fur:false,targetTriangles:options.targetTriangles})
    Object.assign(mesh,{uvs,bakeUVs:true,smooth:false,closed:true})
    for(const c of charts) {
      const mid=V.mad(V.mad(c.origin,c.u,c.lo[0]+c.w/2),c.v,c.lo[1]+c.h/2)
      const radius=c.u.map((u,j)=>abs(u)*c.w/2+abs(c.v[j])*c.h/2+.29)
      c.near=shadows.filter(b=>b.key!==c.key && mid.every((a,j)=>abs(b.p[j]-a)<b.r[j]+radius[j]))
    }
    mesh.sampleSurface=(p,n,f)=>{
      const {tag,origin,u,v,lo,w,h,key,near}=paint[f]
      const [x,y,z]=p, q=V.sub(p,origin)
      const a=V.dot(q,u)-lo[0], b=V.dot(q,v)-lo[1]
      const A=min(a,w-a), D=min(b,h-b), edge=min(A,D)
      const wash=N(x*3,y*3,z*3), dab=N(x*10,y*11,z*10), grain=N(x*37,y*43,z*37)
      const stroke=N((x+.37*z)*14,47*y-21*x+z*17,z*13), variation=hash(key)-.5
      const m={rgb:palette[tag],light:1+.12*stroke+.08*grain,metallic:0,roughness:.845+.1*grain,
        du:.1*grain,dv:.14*stroke,ao:1}
      if(['oak','trim','plank','dark'].includes(tag)) {
        const l=w>h?a:b, t=w>h?b:a
        const warp=t+.011*sin(9*l+18*t+key)+.023*wash
        const fiber=N(warp*53,l*3,key), vein=N(19*warp,2*l,key)
        const knot=sin(135*warp+9*vein+fiber*3)
        m.light=.97+.21*variation+.33*fiber+.32*vein+.16*wash+.1*grain+.07*knot+.23*clamp(1-edge*37)
        m.du+=.18*fiber+.27*clamp(1-A*33)*(a<w/2?-1:1)
        m.dv+=.15*vein+.27*clamp(1-D*33)*(b<h/2?-1:1)
      } else if(['brass','bronze','iron'].includes(tag)) {
        m.metallic=.52
        m.roughness=.37+grain*.14
        m.light=1+.25*wash+.17*grain+.22*clamp(1-edge*62)+.19*n[1]
      }
      let shadow=0
      for(const box of near) {
        const d=max(0,abs(x-box.p[0])-box.r[0],abs(y-box.p[1])-box.r[1],abs(z-box.p[2])-box.r[2])
        shadow=max(shadow,.43/(1+16*d))
      }
      shade(m,{tag,x,y,z,n,a,b,w,h,A,D,edge,key,variation,wash,dab,grain,stroke})
      const light=m.light*m.ao*(1-shadow)*(.71+.29*clamp(y*3.4))*(.945+.09*n[1])
      return {color:m.rgb.map(c=>clamp(c*light/255)**2.2),metallic:m.metallic,roughness:m.roughness,
        emission:m.emission,normal:V.norm(V.mad(V.mad(n,u,m.du),v,m.dv))}
    }
    return mesh
  }
  return {face:a=>turn=a,box,cast,sweep,beam,hoop,N,finish,range,rect,square,circle,sides,hash,clamp,mix}
}

module.exports = kit => {
  const id='town-cottage', name='Beacon Town Village Cottage'
  function build(seed,options) {
    const {face,box,cast,sweep,beam,hoop,N,finish}=workshop(kit,seed,{
      plaster:[242,211,159],mortar:[66,58,49],stone:[134,139,123],tile:[179,80,46],
      lip:[142,66,36],brick:[172,80,51],glass:[255,172,61],leaf:[91,134,40],
      rose:[232,55,58],daisy:[255,238,198],buttercup:[255,184,33]
    },{mortar:.16,dark:.48,plaster:.86,tile:1.78,lip:.8,stone:1.36,brick:1.48,glass:1.64,plank:1.32})

    // Split courses around the door, with chipped shoulders and a darker mortar bed.
    function course(l,r,y,z,h,count,shift) {
      let left=l
      for(let i=0;i<count;i++) {
        const k=i+floor(z*31+y*91+l*7)
        const right=i===count-1?r:l+(r-l)*(i+1+shift+.26*(hash(k)-.5))/count
        const w=right-left-.009, c=(left+right)/2, front=z+.041*hash(k+83)
        sweep('stone',[[z-.22+.011*hash(k+141),.006],[front-.065,0],[front,.055]].map(([Z,cut])=>
          rect(c,y+h/2,w-cut*2,h-.006-cut*2).map(([X,Y],j)=>
            [X+.039*(hash(k+j)-.5),Y<.012?(Z<z-.12?.014:0):Y+.033*(hash(139*k+j)-.5),Z])),
          (_,i)=>i===1?'mortar':'stone',['mortar','stone'])
        left=right
      }
    }
    box('mortar',0,.394,0,4.65,.768,4.09)
    for(let i=0;i<4;i++) {
      face(i*PI/2)
      for(let j=0;j<2;j++) {
        const y=j*.39, shift=j?.22:-.22
        if(!i) {
          course(-2.405,-1.32,y,2.143,.39,2,shift)
          course(.22,2.405,y,2.143,.39,4,shift)
        } else if(i===2) course(-2.405,2.405,y,2.143,.39,8,shift)
        else course(-2.005,2.005,y,2.407,.39,7,shift)
      }
    }
    face(0)
    for(let i=0;i<2;i++) {
      const front=2.805-.299*i
      const joints=[-1.366,-.88+.137*i,-.225+.093*i,.266]
      for(let j=0;j<3;j++) {
        const x=(joints[j]+joints[j+1])/2, w=joints[j+1]-joints[j]-.008
        const h=.181*(i+1), d=i?.475:.331
        sweep('stone',[[i*.006,.016],[h-.034,0],[h,.056]].map(([y,c])=>square(x,y,front-d/2,w-c,d-c)))
      }
    }

    // A concave roof line continues through the gable and the carved verge boards.
    const height=t=>5.64-3.52*t+.985*t*t
    const rise=x=>.098*(x/2.5)**4
    sweep('plaster',[square(0,.71,0,4.56,4),...range(6,i=>{
      const t=.825-.163*i
      return square(0,height(t)-.165,0,5.52*t,4)
    })],undefined,['mortar','dark'])
    for(const s of sides) for(const t of sides) box('oak',s*2.25,1.905,t*1.975,.265,2.37,.255)
    function brace(x,y,z,s,L) {
      sweep('oak',range(5,i=>{
        const a=PI*i/8
        return rect(0,z,.145,.13).map(([r,Z])=>[x+s*L*(1-cos(a))-r*cos(a),y-L*(1-sin(a))+s*r*sin(a),Z])
      }))
    }
    for(let i=0;i<4;i++) {
      face(i*PI/2)
      const z=i%2?2.29:2.015
      box('oak',0,2.926,z,i%2?4.32:4.93,i%2?.229:.246,.255)
      box('trim',0,3.044,z+.059,i%2?4.27:4.9,i%2?.043:.049,.173)
      for(const s of sides) brace(s*(i%2?1.92:2.19),2.89,z,-s,i%2?.564:.58)
      if(i%2) continue
      box('oak',0,4.16,z,.175,2.45,.18)
      for(const s of sides) {
        brace(.546*s,3.99,z,s,.9)
        for(let j=0;j<4;j++) {
          const x=s*j*.69, X=x+s*.69
          const y=height(j/4), Y=height((j+1)/4)
          const offset=.008*j+.004*s
          beam('oak',x,y-.187,X,Y-.187,2.029+offset,.194,.18)
          beam('oak',x,y-.086,X,Y-.086,2.375+offset,.245,.195)
          beam('trim',x,y-.028,X,Y-.028,2.466+offset,.071,.05)
        }
      }
    }
    face(0)
    sweep('dark',range(9,i=>rect(height(abs(i-4)/4)-.152,0,.131,4.83)
      .map(([y,z])=>[(i-4)*.69,y,z])))

    // Individually lapped tiles. The eaves curl up slightly at the two gable ends.
    for(const s of sides) {
      face(s*PI/2)
      box('oak',0,2.975,2.657,4.96,.16,.174)
      for(let i=0;i<10;i++) {
        const count=9+i%2, end=2.5+.015*(i%2)+.004*s
        const joints=range(count+1,j=>j===0?-end:j===count?end:
          -2.5+5/9*(j-.5*(i%2))+.071*(hash(i*31+j)-.5))
        for(let j=0;j<count;j++) {
          const k=i*27+j+53*s, t=i/10, T=t+.1
          const delta=.055*(hash(k)-.5), lift=.046*(hash(k+61)-.5)
          sweep('tile',[joints[j]+.003,joints[j+1]-.003].map((x,b)=>{
            const y=height(t)+rise(x)-.035, Y=height(T)+rise(x)+.058+lift+.028*(hash(k+b+19)-.5)
            const z=t*2.76-.086, Z=T*2.76+delta
            return [[x,y,z],[x,Y,Z-.025],[x,Y-.052,Z],[x,Y-.126,Z-.009],[x,y-.092,z]]
          }),j=>j===0?'tile':j===3?'mortar':'lip',['lip','lip'])
        }
      }
    }
    face(0)
    for(let i=-5;i<=5;i++)
      cast('lip',[[-.185,5.541],[.185,5.541],[.146,5.729],[0,5.795],[-.146,5.729]]
        .map(([x,y])=>[x,y+rise(.45*i)]),.456*i,.459)

    // Tapered fired-brick stack, stone coping and a soot-black throat.
    const cx=-1.585, cz=-.79
    for(let i=-2;i<10;i++) {
      const y=3.901+i*.207,w=.921-.024*i
      sweep(i<2?'stone':'brick',[[0,.05],[.031,0],[.18,.012],[.211,.06]].map(([d,b])=>
        square(cx,y+d,cz,w-b,w-.045-b)),undefined,['mortar','mortar'])
    }
    sweep('stone',[[5.96,.79],[6.01,.91],[6.217,.91],[6.245,.817]].map(([y,w])=>square(cx,y,cz,w)))
    sweep('brick',[[6.21,.274],[6.4,.239]].map(([y,r])=>circle(cx,-cz,r,9).map(([x,z])=>[x,y,-z])),
      undefined,['dark','mortar'])

    function arch(tag,x,y,base,z,r,d) {
      cast(tag,[[x-r,base],[x+r,base],...range(11,i=>[x+r*cos(i*PI/10),y+r*sin(i*PI/10)])],z,d)
    }
    for(const s of sides) {
      face(s===1?0:PI)
      arch('oak',0,4.064,3.497,2.114,.405,.143)
      arch('glass',0,4.064,3.566,2.185,.292,.04)
      box('trim',0,3.93,2.219,.049,.866,.052)
      box('trim',0,3.922,2.223,.621,.06,.046)
      box('trim',0,3.497,2.164,.907,.126,.291)
    }
    face(0)
    const door=-.55
    arch('dark',door,1.78,.327,2.071,.808,.169)
    arch('trim',door,1.78,.334,2.121,.764,.172)
    arch('dark',door,1.78,.352,2.172,.63,.105)
    arch('plank',door,1.78,.36,2.208,.587,.067)
    for(const y of [.755,1.655]) {
      box('iron',-.907,y,2.262,.551,.086,.052)
      box('iron',-1.164,y,2.264,.079,.201,.08)
      cast('iron',circle(-.666,y,.074,6),2.266,.054)
      for(const x of [-1.056,-.666]) cast('brass',circle(x,y,.026,5),2.303,.029)
    }
    cast('iron',circle(-.142,1.202,.114,8),2.264,.061)
    cast('brass',circle(-.142,1.208,.052,7),2.32,.083)
    hoop('bronze',-.142,1.11,2.353,.101,.039,.04,10)

    function window(x,z,w) {
      const y=1.892
      box('oak',x,y,z,w+.176,1.087,.16)
      box('glass',x,y,z+.086,w,.91,.048)
      box('oak',x,y,z+.116,.062,.934,.054)
      box('oak',x,y,z+.12,w+.029,.065,.055)
      box('trim',x,2.414,z+.05,w+.321,.15,.226)
      for(const s of sides) {
        const X=x+s*(w/2+.175)
        box('trim',X,y,z,.187,1.004,.119)
        for(const t of sides) box('oak',X,y+t*.345,z+.052,.201,.065,.055)
      }
      sweep('trim',[square(x,1.019,z+.164,w+.198,.298),square(x,1.316,z+.164,w+.344,.405)])
      box('oak',x,1.318,z+.162,w+.419,.087,.428)
      for(let i=0;i<7;i++) {
        const X=x+(i-3)*(w+.216)/7, k=i+floor(x*37)
        const Y=1.433+.149*hash(k), Z=z+.252+.078*sin(k*4)
        sweep('leaf',[square(X,1.339+.005*(i%2),Z,.259,.245),square(X+.056*sin(k),Y,Z,.066)])
        const r=.066+.035*hash(k+47)
        cast(['daisy','rose','buttercup','daisy'][i%4],circle(X,Y,r,5),Z+.068,.091)
      }
    }
    window(1.083,2.036,.851)
    for(let i=1;i<=3;i++) {
      face(i*PI/2)
      for(const s of sides) window(s*(i===2?1.034:.866),i===2?2.036:2.326,.731)
    }
    return finish(id,name,options,(m,{tag,x,y,z,n,a,b,w,h,A,D,edge,key,variation,wash,dab,grain,stroke})=>{
      if(tag==='tile'||tag==='lip') {
        const tone=hash(key*17)
        const clay=mix([148,58,35],[222,124,72],tone)
        m.rgb=tone<.147?mix([70,67,75],[139,126,112],tone*6):clay
        const toe=clamp(1-D*24), joint=clamp(1-A*27)
        const moss=N(x*2.26,y*1.84,z*2.67)+.39*dab+.21*grain+.12*joint+.08*toe
        m.rgb=mix(m.rgb,mix([74,87,32],[157,155,57],.55+dab+.54*stroke),clamp((moss-.173)*7))
        m.light=(1+.18*wash+.21*stroke+.13*dab+.11*grain)
        if(tag==='tile') {
          m.light*=(.49+.51*clamp(b*5.6))*(1-.43*joint+.146*toe)
          m.du+=.45*joint*(a<w/2?-1:1)
        } else m.light*=y>5.5?1:.73+.24*n[1]
      } else if(tag==='stone'||tag==='brick') {
        const brick=tag==='brick'
        m.rgb=brick?mix([133,55,38],[205,113,77],.51+variation):
          mix([86,96,105],[161,157,130],.52+variation*.81+wash*.44)
        const patina=N(x*3.9,y*4.2,z*4)+.46*dab+.18*grain+.32*max(0,.5-y)
        if(y<4.9) m.rgb=mix(m.rgb,[113,130,46],clamp((patina-.15)*5.8))
        const wear=clamp(1-abs(edge-.036+.023*grain)*24)
        m.light=(.99+.17*stroke+.26*dab+.14*grain+.137*wear)
        if(brick && w>.5) {
          const d=a-w*(.5+(key%2?.131:-.131))+.017*dab
          const seam=clamp(1-abs(d)*26)
          m.light*=1+.24*(hash(key+(d>0?73:31))-.5)
          m.rgb=mix(m.rgb,[165,128,96],max(seam,clamp(1-D*51)))
          m.du+=.4*seam
        }
        if(h<.1||w<.109) m.light*=(brick?.84:.72)+.155*n[1]
        if(y>6.26) m.light*=.56
        m.dv+=.27*dab
      } else if(tag==='plaster') {
        const stain=N(x*5,y*1.8,z*5)+.28*dab
        m.rgb=mix([197,139,84],[255,232,188],.73+.47*stain+.46*wash)
        const eave=clamp((y-2.135)*1.31)*clamp((3.1-y)*8)
        const verge=clamp(1-(height(abs(x)/2.76)-y-.19)*2.65)
        m.light*=1-.31*max(eave,verge)
        if(z>1.96) m.light*=.59+.41*clamp((hypot(x+.55,max(0,y-1.78))-.705)*3.5)
      } else if(tag==='glass') {
        const hot=clamp(.9-.56*hypot(a/w-.5,b/h-.5)+.18*dab)*(.41+.59*clamp(edge*12))
        m.rgb=mix([213,89,24],[255,221,119],hot)
        m.emission=[1.44,.573,.089].map(c=>c*hot)
        m.roughness=.322
      } else if(tag==='plank') {
        const d=abs(sin((x+.55)*PI/.196+.064*wash))
        const r=hypot(x+.55,max(0,y-1.78))
        m.light*=(1-.72*clamp(1-3.3*d)+.17*clamp(1-abs(d-.42)*5))*(.61+.39*clamp((.61-r)*7))
        m.du+=.36*clamp(1-d*2.5)
      } else if(tag==='leaf') {
        m.rgb=mix([39,80,29],[151,175,39],.49+dab+.35*variation+n[1]*.38)
      } else if(['daisy','rose','buttercup'].includes(tag)) {
        const r=hypot(a/w-.5,b/h-.5)
        m.rgb=mix([255,152,12],m.rgb,clamp((r-.15)*9))
        m.light*=1.08
      }
    })
  }
  return {id,name,seed:143,build:seed=>build(seed),model:(seed,opts={})=>build(seed,opts)}
}
module.exports.workshop=workshop
