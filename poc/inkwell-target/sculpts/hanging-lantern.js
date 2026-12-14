const { PI, sin, cos, abs, min, max, hypot, atan2 } = Math
const range = (n,fn) => Array.from({length:n},(_,i)=>fn(i))
const clamp = t => max(0,min(1,t))
const mix = (a,b,t) => a.map((c,i)=>c+(b[i]-c)*clamp(t))
const palette = {
  iron:[59,53,53], steel:[83,75,71], soot:[29,20,19], brass:[125,88,48],
  gilt:[177,132,78], bronze:[85,49,26], glass:[255,192,69], light:[251,155,49]
}

module.exports = ({KIT:K,makeBuilder,makeSculpt}) => {
  const id='hanging-lantern', name='Wildreach Brass Hanging Lantern', V=K.V
  function build(seed,options) {
    const B=makeBuilder(seed), points=[], faces=[], tags=[]
    const point=p=>points.push(p)-1
    function tri(tag,a,b,c) {
      faces.push([a,b,c])
      tags.push(tag)
    }
    function fan(tag,row,tip) {
      row.forEach((a,i)=>tri(tag,a,row[(i+1)%row.length],tip))
    }
    function join(tag,lo,hi,detail) {
      lo.forEach((a,i)=>{
        const j=(i+1)%lo.length, b=lo[j], c=hi[j], d=hi[i]
        if(detail && detail([a,b,c,d],i)) return
        tri(tag,a,b,c)
        tri(tag,a,c,d)
      })
      return hi
    }
    const at=(angle,x,y,z)=>point([x*cos(angle)+z*sin(angle),y,z*cos(angle)-x*sin(angle)])
    const round=(y,r)=>range(16,i=>at(i*PI/8,0,y,r))
    // Pairs of vertices keep the arrises narrow as the square foot opens into the cage.
    const section=(y,r,bevel=.006,cut=.4142)=>range(4,i=>{
      const k=r*cut, a=i*PI/2
      return [[-k+bevel,r],[k-bevel,r],[k+bevel*.707,r-bevel*.707],[r-bevel*.707,k+bevel*.707]]
        .map(([x,z])=>at(a,x,y,z))
    }).flat()
    let rim=section(0,.139,.007,.55)
    fan('soot',rim.slice().reverse(),point([0,0,0]))
    function courses(rows,shape=section) {
      for(const [tag,...dims] of rows) rim=join(tag,rim,shape(...dims))
    }
    courses([
      ['bronze',.006,.147,.007,.55],['brass',.033,.147,.007,.55],['gilt',.04,.141,.007,.55],
      ['bronze',.042,.13,.007,.55],['soot',.046,.127,.007,.55],['iron',.056,.127,.007,.55],
      ['steel',.062,.122,.007,.55],['iron',.074,.103,.006,.51],['iron',.096,.082,.005,.47],
      ['iron',.119,.07],['soot',.126,.071],['bronze',.13,.081],['brass',.143,.081],
      ['gilt',.148,.076],['soot',.153,.072],['iron',.17,.095],['iron',.196,.121],
      ['steel',.211,.131],['soot',.216,.133],['bronze',.219,.153],['brass',.225,.16],
      ['brass',.249,.16],['gilt',.255,.154],['bronze',.256,.143],['iron',.264,.144],
      ['steel',.271,.144]
    ])

    // Each corner post splits around a narrow light. The arches share the cage edges.
    const radius=y=>.144+.055*(y-.271)/.29
    function window([a,b,c,d],i) {
      if(i%2) return false
      const angle=i*PI/8, panel=(x,y,depth=0)=>at(angle,x,y,radius(y)-depth)
      const half=y=>radius(y)*.4142-.011
      const steps=6
      function arch(inset,depth) {
        const bottom=.28+inset, w=half(bottom)-inset
        return [panel(-w,bottom,depth),panel(w,bottom,depth),...range(2*steps+1,j=>{
          const t=(1-j/steps)*PI/2, s=sin(t)
          const y=.458+(.09-inset)*cos(t)*(1-.32*abs(s))
          return panel((half(y)-inset)*s,y,depth)
        })]
      }
      const frame=arch(0,0), peak=frame[steps+2]
      tri('iron',a,b,frame[1])
      tri('iron',a,frame[1],frame[0])
      tri('iron',b,c,frame[2])
      tri('iron',b,frame[2],frame[1])
      tri('iron',d,a,frame[0])
      tri('iron',d,frame[0],frame.at(-1))
      tri('iron',c,d,peak)
      for(const s of [-1,1]) {
        const corner=s>0?c:d
        const edge=range(steps+1,j=>frame[steps+2-s*j])
        const pane=[panel(s*.061,.547,.006),...range(steps+1,j=>{
          const t=.23+.78*j/steps, y=.458+.09*cos(t)*(1-.32*sin(t))
          return panel(s*((half(y)*sin(t))+.008),y+.008,.006)
        })]
        // Mirror the diagonal too, so it stays inside the concave lower corner.
        const border=[corner,...edge]
        const mirror=(tag,a,b,c)=>s>0?tri(tag,a,b,c):tri(tag,a,c,b)
        border.forEach((v,j)=>{
          const k=(j+1)%border.length
          mirror('iron',v,border[k],pane[j])
          mirror('iron',border[k],pane[k],pane[j])
          if(j>1) mirror('light',pane[0],pane[j-1],pane[j])
        })
      }
      const lip=join('steel',frame,arch(.004,.003))
      const seal=join('bronze',lip,arch(.008,.012))
      const glass=join('gilt',seal,arch(.011,.014))
      fan('glass',glass,panel(0,.391,.009))
      return true
    }
    rim=join('steel',rim,section(.561,.199),window)
    courses([
      ['iron',.57,.201],['soot',.575,.205],['bronze',.579,.231,.013],
      ['brass',.585,.24,.015],['brass',.61,.24,.015],['gilt',.616,.234,.015]
    ])
    rim=join('brass',rim,section(.616,.201,.013),([a,b,c,d],i)=>{
      if(i%2===0) return false
      const tip=at(i*PI/8,0,.656,.239)
      fan('brass',[a,b,c,d],tip)
      return true
    })
    courses([
      ['soot',.624,.198],['steel',.629,.186],['iron',.643,.163],['iron',.672,.132],
      ['iron',.684,.113],['steel',.689,.095],['soot',.691,.086]
    ])
    // The chimney slots are recessed into the drum and closed at the back.
    courses([['iron',.695,.085]],round)
    rim=join('iron',rim,round(.73,.085),(q,i)=>{
      const slot=depth=>range(8,j=>{
        const t=(j-3)*PI/4, end=j<3?-.005:j>3 && j<7?.005:0
        return at((i+.5)*PI/8,.009*cos(t),.7125+.009*sin(t)+end,.085*cos(PI/16)-depth)
      })
      const edge=slot(0)
      q.forEach((v,j)=>{
        const k=2*j
        tri('iron',v,edge[(k+1)%8],edge[k])
        tri('iron',v,edge[k],edge[(k+7)%8])
        tri('iron',v,q[(j+1)%4],edge[(k+1)%8])
      })
      const back=join('soot',edge,slot(.009))
      fan('soot',back,at((i+.5)*PI/8,0,.7125,.074))
      return true
    })
    courses([
      ['soot',.734,.086],['bronze',.737,.102],['brass',.749,.102],['gilt',.753,.099],
      ['iron',.757,.09],['iron',.773,.057],['iron',.788,.035],['bronze',.79,.034],
      ['brass',.796,.033],['gilt',.799,.029],['bronze',.801,.026]
    ],round)

    // Two sockets in the brass button join the ends of the iron ring without hidden caps.
    const lower=rim, upper=round(.833,.027)
    const middle=range(16,i=>i%8>2 && i%8<6 ? null : at(i*PI/8,0,.817,.032))
    const socket=(_,i)=>i%8>=2 && i%8<6
    join('brass',lower,middle,socket)
    join('brass',middle,upper,socket)
    rim=upper
    courses([['brass',.842,.018],['gilt',.846,.009]],round)
    fan('gilt',rim,point([0,.847,0]))
    const port=i=>[...lower.slice(i,i+5),middle[i+4],...upper.slice(i,i+5).reverse(),middle[i]]
    let ring=port(2)
    const segments=32
    for(let i=0;i<=segments;i++) {
      const a=.59+(2*PI-1.18)*i/segments
      ring=join('iron',ring,range(12,j=>{
        const t=(j-2)*PI/6, r=.065+.014*cos(t)
        return point([r*sin(a),.871-r*cos(a),-.014*sin(t)])
      }))
    }
    const end=port(10)
    join('iron',ring,range(12,j=>end[(16-j)%12]))

    if(!options) {
      const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),uvs:points.flatMap(()=>[0,0]),
        materials:Object.entries(palette).map(([id,[r,g,b]])=>({id,color:r*65536+g*256+b})),
        faceMaterials:tags.map(tag=>Object.keys(palette).indexOf(tag))})
      return B.finish({meshes:[mesh],cam:{target:[0,.475,0],dist:2.1,pitch:.12,yaw:.18}})
    }
    if(faces.length>options.targetTriangles || min(...points.map(p=>p[1]))!==0)
      throw new Error(name+' has '+faces.length+' triangles. Check the budget and ground plane.')
    const S=K.sculpt(makeSculpt(B))
    S.box([0,.45,0],[.2,.45,.2],{r:[1,2,3]})
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces},fur:false,targetTriangles:options.targetTriangles})
    Object.assign(mesh,{closed:true,chartGroups:tags.map(t=>t==='glass'||t==='light')})
    const normals=faces.map(([a,b,c])=>V.norm(V.cross(V.sub(points[b],points[a]),V.sub(points[c],points[a]))))
    const incident=points.map(()=>[])
    faces.forEach((face,i)=>face.forEach(v=>incident[v].push(i)))
    mesh.cornerNormals=faces.map((face,i)=>face.map(v=>{
      const n=normals[i], limit=points[v][1]>.79?.48:.87
      const near=incident[v].filter(j=>tags[j]===tags[i] && V.dot(n,normals[j])>limit)
      return V.norm(near.reduce((sum,j)=>V.add(sum,normals[j]),[0,0,0]))
    }))
    const noise=(x,y,z)=>B.n3(x,y,z)-.5
    mesh.sampleSurface=([x,y,z],n,f)=>{
      const tag=tags[f], r=hypot(x,z), angle=atan2(x,z)
      const lateral=sin(angle-Math.round(angle*4/PI)*PI/4)
      const wash=noise(17*x,19*y,17*z), dab=noise(57*x,63*y,57*z), grain=noise(124*x,277*y,124*z)
      if(tag==='glass'||tag==='light') {
        const t=r*abs(lateral)/(.4142*radius(y)-.022)
        const heat=tag==='light'?.095:clamp(1-hypot(t*.68,(y-.381)*7.85)+.084*wash+.036*dab)
        const rgb=mix([181,109,40],[255,219,135],heat*1.25)
        const emission=[.24+1.03*heat,.118+.71*heat**1.68,.028+.42*heat**2.65]
        return {color:rgb.map(c=>(c/255)**2.2),roughness:.27,metallic:0,normal:n,emission}
      }
      const gold=['brass','gilt','bronze'].includes(tag)
      const shine=abs(sin(4*angle))**16
      let light=.92+.19*wash+.1*dab+.08*grain+.14*n[1]+.21*shine
      if(gold) {
        const edge=min(...[.006,.033,.13,.143,.225,.249,.585,.61,.737,.749].map(h=>abs(h-y)))
        light*=.62+.38*clamp(edge*210)+.16*clamp(n[1])
        light+=.23*clamp(1-abs(lateral+.28)*28)
        if(y>.616 && y<.66) {
          const ridge=abs(sin(angle*4))
          light*=.54+.41*ridge**48+.16*clamp((y-.616)*37)
        }
      }
      if(y>.79) {
        const glint=clamp(V.dot(n,[-.36,.56,.74]))
        light=.65+.26*n[1]+.12*dab+1.91*glint**16+.39*glint**2
      }
      if(tag==='iron' && (y>.62 && y<.69 || y<.127))
        light*=.83+.17*clamp((.691-y)*48)+.18*shine+.53*shine**8
      if(y>.27 && y<.57) light*=.69+.27*clamp(min(y-.27,.57-y)*16)
      if(y>.69 && y<.736) light*=.73
      const rgb=palette[tag]
      return {color:rgb.map(c=>clamp(c*light/255)**2.2),metallic:gold?.63:.5,roughness:(gold?.34:.41)+.12*grain,
        normal:V.norm(V.add(n,[.04*dab,.062*grain,.04*wash]))}
    }
    return mesh
  }
  return {id,name,seed:143,build:seed=>build(seed),model:(seed,opts={})=>build(seed,opts)}
}
