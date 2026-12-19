const {fade,mix}=require('../sculpt-finish.js')
const {PI,sin,cos,atan2,hypot,min,max,abs}=Math
const clamp=t=>max(0,min(1,t))
const ripple=(a,phase)=>.052*sin(5*a+phase)+.039*cos(3*a-phase)+.026*cos(8*a+phase)
const flute=(a,phase)=>.078*sin(4*a-phase)+.076*sin(2*a+phase)
const join=(a,b,k)=>min(a,b)-max(0,k-abs(a-b))**2/(4*k)

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const id='glow-mushroom-cluster', name='Whispering Canopy Mushroom Cluster', V=K.V

  // Sweep the grain along the same bends as the spreading redwood roots.
  const roots=[.38,1.14,1.82,2.59,3.51,4.41,5.23,5.96]
  function mound(x,y,z) {
    const X=x*.76, a=atan2(X,z)
    let wood=hypot(X,(y-.032)*2.5,z)-.598, grain=a*29
    for(const angle of roots) {
      const t=X*sin(angle)+z*cos(angle), u=X*cos(angle)-z*sin(angle)+.082*sin(7*t+angle*3)
      const v=y-.17+.185*t, r=.235-.16*t
      const g=atan2(u,v)*8+.55*sin(15*t+angle)
      const d=hypot(u,v,max(0,t-.64-.086*sin(4*angle),.29-t)) - r +.011*cos(g)
      if(d<wood) grain=g
      wood=join(wood,d,.052)
    }
    const tuft=.016*sin(19*x+7*z)*cos(24*z-4*x)+.007*cos(36*x+29*z)
    const moss=hypot(X,(y-.144)*2.79,z)-.597+.056*sin(6*a+.7)+.034*cos(11*a)+tuft
    return {wood,moss,grain,d:max(-y,join(wood,moss,.028))}
  }

  function model(seed,{targetTriangles=6500}={}) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B))
    const points=[], faces=[], tags=[]
    const point=p=>points.push(p)-1
    function tri(tag,a,b,c) {
      faces.push([a,b,c])
      tags.push(tag)
    }
    function bridge(tag,lo,hi) {
      lo.forEach((a,i)=>{
        const j=(i+1)%lo.length
        tri(tag,a,lo[j],hi[j])
        tri(tag,a,hi[j],hi[i])
      })
      return hi
    }
    function fan(tag,row,tip) {
      row.forEach((p,i)=>tri(tag,p,row[(i+1)%row.length],tip))
    }

    // Feet, cap centers, radius, tilt, bend, dome height and radial divisions.
    function mushroom(bx,bz,cx,cy,cz,R,dx,dz,bend,height,count,warm) {
      const phase=3*cx+7*cz, bud=count===16
      const gills={cx,cy,cz,R,dx,dz,count}
      const cap={...gills,spots:[],warm,height,phase}
      const ring=fn=>Array.from({length:count},(_,i)=>{
        const a=i*2*PI/count
        return point(fn(a,sin(a),cos(a)))
      })
      const foot=.135, neck=cy-.19*R
      const stem=t=>[bx+(cx-bx)*t+bend*sin(PI*t),foot+(neck-foot)*t,bz+(cz-bz)*t-.45*bend*sin(2*PI*t)]
      const stalk={stem,foot,neck}, base=point(stem(0))
      let row
      for(const [t,w] of [[0,.245],[.16,.272],[.38,.219],[.63,.165],[.86,.154],[1,.176]]) {
        const [x,y,z]=stem(t)
        const next=ring((a,s,c)=>{
          const r=R*w*(1+.043*cos(5*a+phase))*(bud?1.16:1)
          return [x+r*s,y,z+r*c]
        })
        if(row) bridge(stalk,row,next)
        else fan(stalk,next.slice().reverse(),base)
        row=next
      }
      function surface(r,h,pleat=0) {
        return ring((a,s,c)=>{
          const radius=r*(1+ripple(a,phase)*r)
          const x=radius*s, z=radius*c
          const y=h+dx*x+dz*z+r*r*flute(a,phase) + pleat*cos(count*a/2)
          return [cx+x*R,cy+y*R,cz+z*R]
        })
      }
      for(const [r,h,p] of [[.258,-.093,.012],[.51,-.104,.044],[.815,-.107,.047],[.97,-.042,.024],[1,.052,0]])
        row=bridge(gills,row,surface(r,h,p))
      const crown=bud ? [[.979,.31],[.786,.712],[.388,.948]]
        : [[.973,.243],[.847,.446],[.651,.706],[.427,.901],[.211,.982]]
      for(const [r,h] of crown) row=bridge(cap,row,surface(r,h*height))
      fan(cap,row,point([cx,cy+R*height,cz]))
      for(const [rad,num,size] of [[.34,bud?3:5,.136],[.708,bud?5:9,.111],[.864,bud?0:15,.049]]) {
        for(let j=0;j<num;j++) {
          const a=2*PI*j/num+phase+rad*5+.105*sin(j*13+phase)
          const r=rad+(rad>.8 ? .024 : .051)*cos(7*j+phase)
          cap.spots.push([r*sin(a),r*cos(a),r,size*(.94+.29*sin(j*5+rad)),(j+num)%3===0 || rad>.8])
        }
      }
    }
    mushroom(-.09,-.11,-.115,1.641,-.16,.727,.124,.143,.148,.683,40,false)
    mushroom(-.43,.026,-.679,.988,.054,.471,-.218,.165,-.077,.728,28,true)
    mushroom(.361,-.025,.651,1.109,-.046,.435,.187,-.068,.096,.826,28,false)
    mushroom(.174,.343,.302,.663,.465,.26,.149,.109,-.036,.952,16,true)
    mushroom(-.158,.324,-.218,.566,.45,.209,-.235,.067,-.017,1.09,16,false)
    mushroom(-.171,-.407,-.277,.655,-.549,.207,-.145,-.124,.018,.966,16,true)

    function fern(x,z,angle,h) {
      for(const side of [-1,0,1]) {
        const a=angle+side*1.03, s=sin(a), c=cos(a)
        const leaf={h}
        const blade=(t,w,d)=>{
          const u=h*(.067+.585*t+(side ? .289 : .048)*t*t+d), v=h*w
          return point([x+u*s+v*c,.146+h*(t*(side?1.35:1.52)-.53*t*t),z+u*c-v*s])
        }
        let row
        for(const [t,w] of [[0,.024],[.24,.031],[.38,.136],[.39,.043],[.56,.172],[.57,.055],[.74,.143],[.75,.039],[.88,.088]]) {
          const next=[blade(t,w,0),blade(t,0,-.047),blade(t,-w,0)]
          if(row) bridge(leaf,row,next)
          else tri(leaf,...next.slice().reverse())
          row=next
        }
        fan(leaf,row,blade(1,0,0))
      }
    }
    fern(-.52,.244,-.55,.499)
    fern(.514,.24,.58,.561)
    fern(-.553,-.249,4.05,.497)
    fern(.305,-.344,2.76,.426)

    const field=(x,y,z)=>mound(x,y,z).d
    S.box([0,.185,0],[1.2,.22,.9],{r:[1,2,3]}).sd=field
    const topology=K.model.fromSdf(field,{bounds:{min:[-1.285,-.057,-.972],max:[1.285,.47,.972]},
      resolution:.038,method:'tetrahedra'})
    const base=K.procedural.geometry.simplifyQEM({points:topology.points,triangles:topology.faces},
      {target:targetTriangles-faces.length,maxPairs:8000000,minNormal:.18})
    const offset=points.length
    for(const [x,y,z] of base.points) point([x,y<.003?0:y,z])
    for(const [a,b,c] of base.triangles) tri(null,a+offset,b+offset,c+offset)
    if(faces.length>targetTriangles || min(...points.map(p=>p[1]))!==0)
      throw new Error(name+' exceeds the triangle budget or is off the ground')
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces,closed:true},fur:false})
    const noise=(x,y,z)=>B.n3(x,y,z)-.5
    mesh.sampleSurface=([x,y,z],n,f)=>{
      const tag=tags[f], wash=noise(5*x,6*y,5*z), dab=noise(23*x,24*y,22*z), grain=noise(91*x,87*y,95*z)
      let rgb, emission, light=1+.136*dab+.074*grain, roughness=.82
      if(!tag) {
        const {moss,wood,grain:g}=mound(x,y,z)
        if(moss<wood+.03*dab) {
          const bloom=clamp(.31+.38*n[1]+.42*wash+.48*dab+.3*grain)
          rgb=mix([13,51,29],[122,155,56],bloom)
          light*=(.61+.39*fade(.08,.3,y))*(.89+.23*fade(.08,.29,dab+.41*grain))
          n=V.norm([n[0]+.29*grain,n[1],n[2]+.26*dab])
        } else {
          rgb=mix([62,27,25],[147,75,43],clamp(.48+.38*wash-.28*cos(g)+.103*cos(3*g+wash*2)+.16*n[1]))
          light*=(.488+.512*fade(0,.157,y))*(1-.36*fade(.69,1,cos(g+.3*dab)))*(.68+.32*fade(0,.086,moss))
        }
      } else if(tag.h) {
        rgb=mix([8,68,54],[143,185,60],clamp((y-.18)/tag.h+.17*n[1]+.24*wash))
      } else if(tag.stem) {
        const t=clamp((y-tag.foot)/(tag.neck-tag.foot)), [u,,v]=tag.stem(t)
        const a=atan2(x-u,z-v)
        rgb=mix([128,80,47],[234,207,162],fade(.209,min(.572,tag.neck-.07),y+.044*dab))
        const cool=fade(.629,1,t)
        rgb=mix(rgb,[61,164,154],cool)
        light*=.918+.069*cos(13*a+wash)+.047*cos(24*a+2*t+dab)+.116*wash
        emission=[.012,.116,.104].map(e=>e*cool)
        roughness=.64
      } else {
        const {cx,cy,cz,R,dx,dz,count,spots,warm,phase}=tag
        const u=(x-cx)/R, v=(z-cz)/R, r=hypot(u,v), a=atan2(u,v), h=(y-cy)/R-dx*u-dz*v
        if(!spots) {
          const fold=count*a/2+.33*sin(4*r)+.16*dab
          const rib=.5+.5*cos(fold)
          const glow=(.243+.603*rib**1.6+.15*cos(2*fold))*(.56+.44*fade(.24,.89,r))
          rgb=mix([10,85,88],[126,249,212],glow)
          emission=[.062,.874,.724].map(e=>e*glow)
          roughness=.42
        } else {
          const brush=.086*cos(13*a+phase+3*h)+.047*sin(28*a+wash*2)
          const t=clamp(.127+.754*h/tag.height+.37*wash+.212*dab+r*brush)
          rgb=warm?mix([62,23,80],[199,91,42],t):mix([19,23,65],[14,132,139],t)
          // Undo the wavy outline so the spots keep their shape near the rolled lip.
          const scale=2/(1+Math.sqrt(1+4*r*ripple(a,phase)))
          const radius=r*scale
          const rim=fade(.17,.048,h-radius*radius*flute(a,phase)+.022*dab)
          rgb=mix(rgb,[59,217,192],rim)
          emission=[.033,.662,.529].map(e=>e*rim)
          for(const [sx,sz,sr,size,gold] of spots) {
            const d=hypot(u*scale-sx,v*scale-sz,1.25*sr*tag.height*(radius-sr))/size+.145*dab
            if(d>2) continue
            const core=fade(1.123,.716,d)*(1-rim), halo=fade(2,.56,d)*(1-rim)
            rgb=mix(rgb,gold?[255,205,79]:[138,248,225],.28*halo+.72*core)
            emission=mix(emission,gold?[1,.476,.058]:[.088,.707,.793],.19*halo+.81*core)
          }
          roughness=.42+.081*dab
        }
      }
      return {color:rgb.map(c=>clamp(c*light/255)**2.2),normal:n,roughness,metallic:0,emission}
    }
    return mesh
  }
  function build(seed) {
    const {points,faces,sampleSurface}=model(seed)
    const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),uvs:points.flatMap(()=>[0,0]),
      materials:[{id,color:0xffffff}],cornerTints:faces.flatMap((row,f)=>row.flatMap(i=>
        sampleSurface(points[i],[0,1,0],f).color.map(c=>c**(1/2.2))))})
    return makeBuilder(seed).finish({meshes:[mesh],cam:{target:[0,1,0],dist:5,pitch:.16,yaw:.35}})
  }
  return {id,name,seed:31,build,model}
}
