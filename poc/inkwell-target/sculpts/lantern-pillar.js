const {fade,mix}=require('../sculpt-finish')
const {PI,sin,cos,abs,hypot,atan2,min,max,round}=Math
const sector=PI/3, range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const clamp=t=>min(1,max(0,t))
const palette={
  stone:[134,133,122], moss:[103,139,52], leaf:[73,124,47], cedar:[124,60,34], heart:[76,42,32],
  bronze:[119,69,37], gilt:[196,132,59], dark:[59,36,29], patina:[38,85,67],
  flame:[255,180,42]
}

module.exports=({KIT:K,makeBuilder,makeSculpt})=>{
  const id='lantern-pillar', name='Whispering Canopy Lantern Pillar', V=K.V
  function build(seed,options) {
    const B=makeBuilder(seed), points=[], faces=[], tags=[]
    const point=p=>points.push(p)-1
    const at=(a,x,y,z)=>point([x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a)])
    const tri=(tag,a,b,c)=>{faces.push([a,b,c]);tags.push(tag)}
    const fan=(tag,row,tip)=>row.forEach((a,i)=>tri(tag,a,row[(i+1)%row.length],tip))
    // Start each row at the same hexagon corner, even where the sample count changes.
    function join(tag,a,b) {
      let i=0,j=0
      while(i<a.length || j<b.length) {
        const x=a[i%a.length], y=b[j%b.length]
        if((2*i+1)*b.length<=(2*j+1)*a.length) tri(tag,x,a[++i%a.length],y)
        else tri(tag,x,b[++j%b.length],y)
      }
      return b
    }
    const ring=(count,fn)=>range(count,i=>fn((i*6/count-.5)*sector,i))
    const circle=(y,r,n=36)=>ring(n,a=>at(a,0,y,r))
    const hex=(y,r)=>circle(y,r,6)
    let rim
    const lift=(tag,row)=>rim=join(tag,rim,row)
    function courses(rows,n=36) {
      for(const [tag,y,r] of rows) lift(tag,circle(y,r,n))
    }

    // The two stone courses have staggered joints and a chipped outer bevel.
    function slab(y,r,offset) {
      const row=ring(72,(a,i)=>{
        const k=(i+offset)%12, joint=k===0||k===6
        const dent=.036*max(0,sin(i*7.4+14*y))**5
        const rough=.011*sin(7*a+offset)+.009*cos(i*7+y*4)
        const h=y===0?0:y+rough-(joint?.012:0)
        return at(a,0,h,r*(1+.037*cos(6*a))+rough-dent-(joint?.054:0))
      })
      if(!rim) fan('stone',row.slice().reverse(),point([0,0,0]))
      else join('stone',rim,row)
      rim=row
    }
    for(const [y,r] of [[0,.868],[.062,.942],[.235,.93],[.307,.863],[.314,.767]]) slab(y,r,0)
    for(const [y,r] of [[.359,.803],[.511,.796],[.578,.728]]) slab(y,r,3)
    // Fold short leaves along their midribs where the moss spills over the step.
    const shoots=new Map([[2,-1],[4,1],[10,1],[13,-1],[15,1],[27,-1],
      [30,1],[38,-1],[40,1],[52,-1],[54,1],[66,-1]])
    function leaf(q,i,side) {
      const a=(i-5.5)*PI/36
      const [x,y,z]=V.mul(q.reduce((s,v)=>V.add(s,points[v]),[0,0,0]),.25)
      const reach=.195+.047*cos(i*4), height=.18+.073*sin(i*5)
      const blade=(t,w,h,d)=>range(6,j=>{
        const angle=(j-1)*PI/3
        const u=side*.109*t+w*sin(angle)
        return at(a,u,y+h-.017*cos(angle),hypot(x,z)+d+.023*cos(angle))
      })
      const stem=join('leaf',q,blade(.15,.024,.064,.039))
      const belly=join('leaf',stem,blade(.5,.081,height*.89,reach*.46))
      const end=join('leaf',belly,blade(.81,.054,height,reach*.8))
      fan('leaf',end,at(a,side*.109,y+height*.87,hypot(x,z)+reach*1.16))
    }
    for(const [y,r,size] of [[.596,.664,0],[.623,.704,.85],[.656,.679,1],[.68,.582,.62],[.659,.494,0]]) {
      const row=ring(72,(a,i)=>{
        const tuft=.021*sin(a*9)+.018*cos(a*17)+.009*sin(i*4.3)
        const patch=fade(-.54,.62,sin(3*a+.7)+.76*cos(5*a-1)+.25*sin(15*a))
        return at(a,0,y+size*(patch*(tuft+.026)-.02),r+size*(patch*(.096+tuft)-.049))
      })
      if(y===.68) {
        for(let i=0;i<72;i++) {
          const j=(i+1)%72, q=[rim[i],rim[j],row[j],row[i]]
          if(shoots.has(i)) leaf(q,i,shoots.get(i))
          else {
            tri('moss',q[0],q[1],q[2])
            tri('moss',q[0],q[2],q[3])
          }
        }
        rim=row
      } else lift(size?'moss':'stone',row)
    }
    courses([['stone',.726,.52],['stone',.833,.475],['stone',.87,.421]])
    function band(y) {
      courses([['dark',y,.427],['gilt',y+.021,.465],['bronze',y+.065,.465],
        ['dark',y+.077,.452]])
      const top=circle(y+.181,.452)
      for(let i=0;i<36;i++) {
        const j=(i+1)%36, q=[rim[i],rim[j],top[j],top[i]]
        if(i%3!==1) {
          tri('bronze',q[0],q[1],q[2])
          tri('bronze',q[0],q[2],q[3])
          continue
        }
        const a=(i-2.5)*PI/18
        const stud=(r,z)=>range(8,k=>{
          const t=(k-3)*PI/4
          return at(a,r*cos(t),y+.129+r*sin(t),z)
        })
        const seat=join('dark',q,stud(.038,.454))
        const head=join('bronze',seat,stud(.034,.471))
        fan('gilt',head,at(a,0,y+.129,.487))
      }
      rim=top
      courses([['gilt',y+.198,.469],
        ['bronze',y+.228,.469],['gilt',y+.248,.433]])
    }
    band(.88)
    lift('cedar',hex(1.153,.449))
    // Recess the six rune panels between the ridges of the timber.
    const upper=hex(2.397,.449)
    for(let i=0;i<6;i++) {
      const j=(i+1)%6
      let row=[rim[i],rim[j],upper[j],upper[i]]
      const panel=(w,h,z)=>[[-w,-h],[0,-h-.125],[w,-h],[w,h],[0,h+.125],[-w,h]]
        .map(([x,y])=>at(i*sector,x,1.775+y,z))
      row=join('cedar',row,panel(.164,.458,.389))
      row=join('dark',row,panel(.143,.44,.357))
      row=join('bronze',row,panel(.127,.426,.357))
      fan('heart',row,at(i*sector,0,1.775,.352))
    }
    rim=upper
    band(2.422)
    courses([['stone',2.679,.419],['stone',2.715,.504],['stone',2.802,.517],
      ['stone',2.888,.599],['dark',2.904,.635],['bronze',2.956,.723],
      ['gilt',2.995,.731],['dark',3.01,.66]])
    lift('bronze',hex(3.056,.716))

    // Open arches connect the outside wall to the inside wall of the lantern.
    const roof=hex(4.245,.796), floor=hex(3.056,.632), ceiling=hex(4.245,.712)
    for(let i=0;i<6;i++) {
      const j=(i+1)%6
      const arch=(inset,d)=>{
        const w=.31-inset, t=.093+inset
        return [[-w,t],[-.155,.04+inset],[0,.021+inset],[.155,.04+inset],[w,t],
          [w+.03,.68],[w+.025,.825],[w*.92,.922],[w*.55,.997],[0,1.16-inset],
          [-w*.55,.997],[-w*.92,.922],[-w-.025,.825],[-w-.03,.68]]
          .map(([x,h])=>at(i*sector,x,3.056+h,.62+.058*h+d))
      }
      const frame=(q,hole,inside)=>{
        const ends=[0,4,7,11,14]
        for(let k=0;k<4;k++) {
          const edge=range(ends[k+1]-ends[k]+1,l=>hole[(l+ends[k])%14])
          const mid=k===1?1:2
          const a=q[k], b=q[(k+1)%4]
          const face=(x,y,z)=>inside?tri('dark',x,z,y):tri('bronze',x,y,z)
          face(a,b,edge[mid])
          for(let l=1;l<edge.length;l++) face(l<=mid?a:b,edge[l],edge[l-1])
        }
      }
      const outer=arch(0,0)
      frame([rim[i],rim[j],roof[j],roof[i]],outer,false)
      const lip=join('gilt',outer,arch(.014,.015))
      const inner=join('bronze',lip,arch(.026,-.073))
      frame([floor[i],floor[j],ceiling[j],ceiling[i]],inner,true)
    }
    fan('dark',ceiling.slice().reverse(),point([0,4.26,0]))
    rim=floor
    courses([['bronze',3.075,.388],['dark',3.113,.271],['gilt',3.154,.308],['bronze',3.18,.221]],18)
    // Off-centre rings curl the faceted flame towards the tip.
    for(const [y,r,dx,dz,turn] of [[3.19,.16,0,0,0],[3.31,.334,-.024,0,.21],
      [3.51,.386,-.038,.01,0],[3.734,.253,.056,-.019,.27],
      [3.898,.122,.125,-.037,.04],[4.035,.056,.038,.008,.28]]) {
      lift('flame',ring(9,(a,i)=>point([dx+r*sin(a+turn),y+.15*r*sin(i*4),dz+r*cos(a+turn)])))
    }
    fan('flame',rim,point([-.062,4.142,.057]))

    rim=roof
    courses([['dark',4.27,.746],['bronze',4.31,.805],['gilt',4.347,.806]],36)
    // Each roof leaf has a raised spine, a hollow on either side and a swept tip.
    for(const [tag,y,r,bend] of [
      ['dark',4.345,.874,.25],['bronze',4.349,.96,.82],['gilt',4.391,.976,1],
      ['bronze',4.424,.91,.73],['patina',4.47,.761,.5],['patina',4.543,.58,.34],
      ['patina',4.67,.398,.21],['bronze',4.804,.248,.1],['gilt',4.838,.213,0]
    ]) lift(tag,ring(48,(a,i)=>{
      const k=abs(i%8-4), tip=[1,.38,.05,-.22,-.29][k]
      return at(a,0,y+bend*[.181,.05,.008,.006,-.026][k],r+bend*.15*tip)
    }))
    courses([['dark',4.86,.17],['bronze',4.908,.187],['gilt',4.934,.17],
      ['dark',4.961,.113],['bronze',5.039,.149],['gilt',5.093,.141],['bronze',5.161,.084]],18)
    fan('bronze',rim,point([0,5.307,0]))

    if(min(...points.map(p=>p[1]))!==0 || faces.length>options?.targetTriangles)
      throw new Error(name+' has '+faces.length+' triangles. Check the budget and ground plane.')
    if(!options) {
      const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),uvs:points.flatMap(()=>[0,0]),
        materials:Object.entries(palette).map(([id,[r,g,b]])=>({id,color:r*65536+g*256+b})),
        faceMaterials:tags.map(tag=>Object.keys(palette).indexOf(tag))})
      return B.finish({meshes:[mesh],cam:{target:[0,2.65,0],dist:12,pitch:.14,yaw:.35}})
    }
    const S=K.sculpt(makeSculpt(B))
    S.box([0,2.65,0],[1,2.65,1],{r:[1,2,3]})
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces},fur:false,targetTriangles:options.targetTriangles})
    Object.assign(mesh,{closed:true,smooth:false,chartGroups:tags})
    const normals=faces.map(([a,b,c])=>V.norm(V.cross(V.sub(points[b],points[a]),V.sub(points[c],points[a]))))
    const incident=points.map(()=>[])
    faces.forEach((face,i)=>face.forEach(v=>incident[v].push(i)))
    mesh.cornerNormals=faces.map((face,i)=>face.map(v=>{
      const limit=tags[i]==='flame'?.99:tags[i]==='stone'?.42:.76
      const near=incident[v].filter(j=>tags[j]===tags[i] && V.dot(normals[i],normals[j])>limit)
      return V.norm(near.reduce((sum,j)=>V.add(sum,normals[j]),[0,0,0]))
    }))
    const noise=(x,y,z)=>B.n3(x,y,z)-.5
    mesh.sampleSurface=([x,y,z],n,f)=>{
      const tag=tags[f], a=atan2(x,z), theta=a-sector*round(a/sector), r=hypot(x,z)
      const u=abs(r*sin(theta)), v=y-1.775
      const wash=noise(x*5,y*4,z*5), dab=noise(x*21,y*22,z*19), grain=noise(x*75,y*88,z*72)
      let rgb=palette[tag], light=1+.1*dab+.07*grain, roughness=.8, metallic=0, emission
      if(tag==='flame') {
        const hot=clamp(.89-abs(y-3.49)*1.72+.23*n[1]+.14*sin(5*a+6*y)+.06*dab)
        rgb=mix([222,66,7],[255,191,68],hot)
        emission=[.75+.25*hot,.072+.66*hot**2,.005+.23*hot**4]
        roughness=.21
      } else if(tag==='leaf') {
        const sun=clamp((r-.56)*2.2+.24*n[1]+.38*wash)
        rgb=mix([23,57,33],[130,173,53],sun)
        light+=.21*dab+.1*grain
        roughness=.62
      } else if(tag==='stone'||tag==='moss') {
        const seam=abs(sin(6*a+(y<.33?0:PI/2)))
        const bed=min(abs(y-.308),abs(y-.616),abs(y-.865),abs(y-2.69))
        const moss=tag==='moss'?1:fade(.48,.72,.3+.64*wash+.42*dab+.25*grain+.18*n[1]+.25*fade(.12,0,bed)+.12*sin(5*a+y*7))
        rgb=mix(rgb,mix([30,53,26],[103,134,43],clamp(.53+.34*n[1]+.56*wash+.45*dab)),moss)
        light+=.29*wash+.21*dab+.1*n[1]-.31*fade(.12,0,y)-.33*fade(.083,0,bed)
        if(y<.58) {
          const split=abs(sin(4*a+4.7*y+.33*sin(16*y)+.06*dab))
          light*=(.56+.44*fade(0,.26,seam))*(1-.36*fade(.085,0,split)*fade(.025,.16,y))
        }
        n=V.norm(V.mad(n,[dab,grain,wash],.15+.27*moss))
      } else if(tag==='cedar'||tag==='heart') {
        const fiber=noise(94*x+2*wash,3*y,94*z+2*wash)
        light+=.41*fiber+.14*sin(74*a+2*sin(8*y+3*a))+.29*wash
        light*=.59+.41*fade(.63,.42,abs(v))
        if(tag==='heart') {
          const diamond=abs(u+.64*abs(v-.09)-.103)
          const branch=abs(v+.152-1.12*u)*.67
          const stroke=min(diamond,max(u,abs(v+.22)-.16),max(branch,u-.103),
            max(abs(v-.273-.92*u)*.73,u-.091))
          const gold=max(fade(.06,.012,hypot(u,v-.09)),fade(.042,.015,hypot(u,v+.402)))
          const glow=fade(.032,.009,stroke)
          light*=1-.7*fade(.053,.022,stroke)
          rgb=mix(rgb,[58,238,154],glow)
          rgb=mix(rgb,[255,212,62],gold)
          emission=[.065*glow+.96*gold,.71*glow+.59*gold+.07*fade(.075,0,stroke),.32*glow+.04*gold]
        }
        n=V.norm(V.mad(n,[cos(a),0,-sin(a)],.22*fiber))
      } else {
        metallic=.63
        roughness=.36+.15*grain+.13*wash
        light+=.24*wash+.18*n[1]+.18*dab+.11*cos(12*a)
        if(tag==='bronze' && y>3.056 && y<4.245) {
          const edge=abs(theta)/sector
          light*=.55+.37*fade(.5,.42,edge)+.32*fade(.46,.5,edge)
          light*=.65+.35*fade(4.245,4.08,y)
          const jewel=r*(sector*.5-abs(theta))+.53*abs(y-4.076)
          rgb=mix(rgb,palette.gilt,fade(.091,.065,jewel))
          rgb=mix(rgb,palette.patina,fade(.062,.045,jewel))
          light+=.24*fade(.05,.012,jewel)
        }
        const oxide=fade(.24,.48,wash+.4*dab-.27*n[1])
        rgb=mix(rgb,palette.patina,.66*oxide)
        if(tag==='patina') {
          const vein=min(u,abs(r-.576-1.11*u),abs(r-.423-1.14*u),abs(r-.302-1.28*u))
          const rib=fade(.043,.012,vein)
          rgb=mix(rgb,palette.gilt,rib)
          light*=1-.47*fade(.073,.017,abs(vein-.048))+.26*rib
        }
        if(y>3 && y<4.36) {
          const glow=fade(.74,.31,r)*.55
          emission=[glow,.32*glow,.04*glow]
        }
        n=V.norm(V.mad(n,[grain,dab,wash],.13))
      }
      return {color:rgb.map(c=>clamp(c*light/255)**2.2),normal:n,metallic,roughness,emission}
    }
    return mesh
  }
  return {id,name,seed:83,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
