// Beacon Town's two surveying instruments share a mason's palette and stone profiles.
const {PI,sin,cos,atan2,hypot,min,max,abs,floor}=Math
const tau=2*PI
const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const clamp=t=>min(1,max(0,t))
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*clamp(t))
const rgb=hex=>[hex>>16,(hex>>8)&255,hex&255]

module.exports=({KIT:K,makeBuilder,makeSculpt},spec)=>{
  const {id,name,seed,radius,dial,courses,count,orbit,foot,rim,height,crystals}=spec
  const grand=!crystals, V=K.V
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B))
    S.box([0,.07,0],[radius,.07,radius],{r:[1,2,3]})
    const points=[], faces=[], regions=[], uvs=[]
    const rand=i=>{const t=sin(i*127.1+seed)*43758.5453;return t-floor(t)}
    const vertex=p=>points.push(p)-1
    const polar=(a,r,y,x=0,z=0)=>vertex([x+r*sin(a),y,z+r*cos(a)])
    // Keep the whole pavement on one continuous chart. Unroll each pedestal separately.
    const plan=i=>[400+points[i][0]*394/radius,400+points[i][2]*394/radius]
    function tri(tag,a,b,c,uv=[plan(a),plan(b),plan(c)]) {
      faces.push([a,b,c])
      regions.push(tag)
      uvs.push(uv.map(([u,v])=>[u/1024,v/1024]))
    }
    function join(tag,outside,inside) {
      outside.forEach((v,j)=>{
        const k=(j+1)%outside.length
        tri(tag,v,outside[k],inside[j])
        tri(tag,inside[j],outside[k],inside[k])
      })
    }
    const ring=(r,y)=>range(96,i=>polar(i*tau/96,r,y))
    const mounts=range(count,i=>{
      const a=i*tau/count
      return {x:sin(a)*orbit,z:-cos(a)*orbit,gem:grand?[34,119,117]:rgb(crystals[i])}
    })

    // Eight folded rays meet a cut cabochon. The slate between rays belongs to the
    // same surface, so the shallow relief needs no stacked planes or depth bias.
    const center=vertex([0,grand?.19:.165,0])
    const boss=range(16,j=>polar(j*tau/16,grand?.272:.15,grand?.178:.158))
    const roots=range(16,j=>polar(j*tau/16,grand?.395:.224,grand?.182:.16))
    const star=range(16,j=>{
      const r=j%2?(grand?.84:.435):j%4?(grand?1.81:.87):(grand?2.51:1.51)
      return polar(j*tau/16,r,j%2?.144:(grand?.155:.151))
    })
    const field=ring(grand?2.59:1.63,.14)
    join('boss',roots,boss)
    for(let j=0;j<16;j++) {
      const k=(j+1)%16, ray={kind:'ray',j}
      tri('jewel',boss[j],boss[k],center)
      tri(ray,star[j],star[k],roots[j])
      tri(ray,roots[j],star[k],roots[k])
      // Fan the outer arc from the longer end of each facet.
      const tip=star[j%2?k:j], end=field[(j%2?j:k)*6]
      for(let m=j*6;m<(j+1)*6;m++) tri('field',field[m],field[(m+1)%96],tip)
      tri('field',star[k],star[j],end)
    }
    const fillet=ring(dial-.35*(grand?1:.82),.145)
    const recess=ring(dial-.27*(grand?1:.82),.14)
    const band=ring(dial-.137*(grand?1:.82),.143)
    const bezel=ring(dial-.073,grand?.161:.156)
    const edge=ring(dial,.14)
    join('field',fillet,field)
    join('field',recess,fillet)
    join('field',band,recess)
    join('field',bezel,band)
    join('bezel',edge,bezel)

    // The low mortar lines are shared by adjacent courses. Pull a smaller, chipped
    // outline up from each cell to cut real V grooves into the limestone.
    let inner=edge, start=dial, key=seed
    const tufts=[]
    for(const [course,[end,blocks]] of courses.entries()) {
      const curb=end===radius, span=96/blocks, offset=course%2?1:0
      const outer=ring(end,curb?0:.104)
      const mids=range(blocks,i=>polar((i*span+offset)*tau/96,(start+end)/2,curb?.05:.106))
      for(let i=0;i<blocks;i++) {
        const j=i*span+offset, a0=j*tau/96, a1=(j+span)*tau/96
        const outline=[...range(span+1,k=>outer[(j+k)%96]),mids[(i+1)%blocks],
          ...range(span+1,k=>inner[(j+span-k)%96]),mids[i]]
        const stone={kind:'stone',key:key++,course,curb,start,end,a0,a1}
        const top=outline.map((v,k)=>{
          const [x,,z]=points[v], f=k+stone.key*29
          const side=k===span+1||k===outline.length-1
          const corner=!side&&[0,span,span+2,2*span+2].includes(k)
          const cut=corner?.017+.052*rand(f):0
          const r0=hypot(x,z)
          const r=r0+(side?0:(r0<end-.01?1:-1)*(.03+cut+.024*rand(f+11)))
          const a=atan2(x,z), d=sin((a0+a1)*.5-a)*r0
          const shift=side||corner?Math.sign(d)*(.035+cut+.023*rand(f+15)):0
          return polar(a+shift/r,r,.14*clamp((radius-r)/.52))
        })
        join(stone,outline,top)
        const mid=polar((a0+a1)/2,(start+end)/2,curb?.07:.14)
        top.forEach((v,k)=>tri(stone,v,top[(k+1)%top.length],mid))
        if(curb && rand(718+i)>.65) {
          const r=start+.025+.17*rand(i+7)
          tufts.push([sin(a0)*r,.14*(radius-r)/.52,cos(a0)*r,a0])
          if(rand(25+i)>.48) {
            const s=r+.116
            tufts.push([sin(a0)*s,.14*(radius-s)/.52,cos(a0)*s,a0+.72])
          }
        }
      }
      inner=outer
      start=end
    }
    // Map the hidden underside to a small chart alongside the deck.
    function base(row,x,y,r) {
      const o=vertex([points[row[0]][0],y,points[row[0]][2]-r])
      const uv=a=>[x+11*sin(a),765+11*cos(a)]
      row.forEach((v,i)=>tri('base',row[(i+1)%row.length],v,o,
        [uv((i+1)*tau/row.length),uv(i*tau/row.length),[x,765]]))
    }
    base(inner,838,0,radius)

    // [height, radius, paint, depth of alternate flutes]. Heights scale from the
    // paving surface, leaving the steps bedded in the deck even across a joint.
    const profile=[
      [.095,foot-.035],[.172,foot,'foot'],[.236,foot,'foot'],[.287,foot-.054,'foot'],
      [.294,.476,'step'],[.325,.453,'shadow'],[.358,.459,'gold'],[.39,.428,'lip'],
      [.426,.391,'shaft',.02],[.475,.374,'shaft',.055],[.648,.34,'shaft',.054],
      [.686,.368,'shaft',.018],[.705,.405,'shadow'],[.739,.419,'lip'],
      [.782,.412,'gold'],[.797,.389,'shadow'],[.835,rim,'stoneCap'],
      [.878,rim,'stoneCap'],[.912,rim-.033,'lip'],[.92,.353,'gold'],
      [.916,.324,'lip'],[.872,.307,'well'],[.88,.254,'crystal']
    ]
    mounts.forEach(({x,z,gem},i)=>{
      let previous, v0=0
      const X=6+340*(i%3), Y=810+108*floor(i/3)
      const chart=(j,v)=>[X+j*20.4,Y+v]
      profile.forEach(([h,r,kind,flute=0],layer)=>{
        const y=h+height-.92
        const row=range(16,j=>{
          const octagon=layer<=4&&j%2?cos(PI/8):1
          return polar(j*tau/16,r*octagon-(j%2?flute:0),y,x,z)
        })
        if(!layer) base(row,873+i*28,y,r)
        else {
          const tag={kind,x,z,gem,i}, v=v0+max(3,hypot(r-profile[layer-1][1],h-profile[layer-1][0])*48)
          row.forEach((p,j)=>{
            const k=(j+1)%16
            tri(tag,previous[j],previous[k],p,[chart(j,v0),chart(j+1,v0),chart(j,v)])
            tri(tag,p,previous[k],row[k],[chart(j,v),chart(j+1,v0),chart(j+1,v)])
          })
          v0=v
        }
        previous=row
      })
      const tip=vertex([x,height-.019,z]), tag={kind:'crystal',x,z,gem,i}
      const uv=j=>[847+86*(i%2)+38*sin(j*tau/16),475+86*floor(i/2)+38*cos(j*tau/16)]
      previous.forEach((p,j)=>tri(tag,p,previous[(j+1)%16],tip,[uv(j),uv(j+1),[847+86*(i%2),475+86*floor(i/2)]]))
      for(let j=0;j<4;j++) {
        const a=j*PI/2+.6*rand(i*5+j), r=foot-.015
        tufts.push([x+r*sin(a),.14,z+r*cos(a),a])
      }
    })

    // Folded pointed leaves, sunk into the crevices at both ends of the steps.
    let leaf=0
    tufts.forEach(([x,y,z,a],i)=>{
      const size=.59+.55*rand(i+400)
      for(let k=0;k<4+floor(rand(i+88)*4);k++) {
        const t=a+k*2.4+.4*rand(leaf), h=size*(.055+.095*rand(leaf+2))
        const w=size*(.028+.04*rand(leaf+71)), l=size*(.071+.082*rand(leaf+19))
        const p=(u,v,d)=>vertex([x+u*cos(t)+d*sin(t),y+v,z-u*sin(t)+d*cos(t)])
        const root=p(0,-min(.063,y*.8),0), tip=p(0,h,l)
        const row=[p(0,h*.29,l*.67),p(w,h*.51,l*.42),p(0,h*.68,l*.19),p(-w,h*.51,l*.42)]
        const tag={kind:'leaf',y,h,i}, u=806+12*(leaf%18), v=6+21*floor(leaf/18)
        row.forEach((b,j)=>{
          const c=row[(j+1)%4], q=u+j*2.1
          tri(tag,b,c,tip,[[q,v+8],[q+2.1,v+8],[q+1,v+16]])
          tri(tag,c,b,root,[[q+2.1,v+8],[q,v+8],[q+1,v]])
        })
        leaf++
      }
    })

    // Paint the dark moss bed onto the nearest stones, including across mortar joints.
    for(const stone of new Set(regions)) {
      if(stone.kind!=='stone') continue
      const mid=(stone.a0+stone.a1)/2
      stone.roots=tufts.filter(([x,,z])=>{
        const r=hypot(x,z)
        return r>stone.start-.3 && r<stone.end+.3 &&
          x*sin(mid)+z*cos(mid)>0 && abs(x*cos(mid)-z*sin(mid))<r*(stone.a1-mid)+.3
      })
    }
    if(!options) return B.finish({meshes:[K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),
      uvs:points.flatMap(()=>[0,0]),materials:[{id:'clay',color:0xc89b70}]})]})
    if(points.some(([x,y,z])=>y<0 || y>height+1e-8 || hypot(x,z)>radius+1e-8))
      throw Error(name+' exceeds its ground or height limits')
    if(faces.length>options.targetTriangles || leaf>18*20 || uvs.flat().some(uv=>uv.some(v=>v<0||v>1)))
      throw Error(name+' exceeds its atlas or triangle budget: '+faces.length)
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces},fur:false,targetTriangles:options.targetTriangles})
    Object.assign(mesh,{uvs,bakeUVs:true,smooth:false,closed:true})
    mesh.sampleSurface=(p,n,f)=>paint(B,V,regions[f],p,n,spec,mounts)
    return mesh
  }
  return {id,name,seed,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}

function paint(B,V,tag,[x,y,z],n,spec,mounts) {
  const {radius,dial,crystals,height,foot}=spec, grand=!crystals
  const kind=tag.kind||tag
  const noise=(u,v,w)=>B.n3(u,v,w)-.5
  const wash=noise(x*3.6,y*5,z*3.6), dab=noise(x*11,y*13,z*11)
  const stroke=noise(x*6+z*3,y*42+z*33-x*17,16*z+wash)
  const grain=noise(x*44,y*58,z*47)
  const dx=x-(tag.x||0), dz=z-(tag.z||0), r=hypot(dx,dz), a=atan2(dx,dz)
  const line=(d,w)=>clamp((w+.008-abs(d))*68)
  let color=[54,54,55], light=1+.155*wash+.125*dab+.17*stroke+.096*grain
  let emission,metallic=0,roughness=.85+.11*grain,texture=1
  function brass(t) {
    color=mix([104,48,22],[232,157,52],t*1.53)
    color=mix(color,[255,231,140],(t-.64)*2.6)
    metallic=.43
    roughness=.365+.16*grain
    texture=.51
    emission=[.081,.034,.003].map(c=>c*clamp(t))
  }
  function gem(c,power) {
    color=mix(c,[244,255,230],power*.2)
    emission=c.map(v=>max(0,power)*(v/255)**2.2)
    roughness=.196
    texture=.25
  }
  if(kind==='stone') {
    const {a0,a1,start,end,key,course,curb}=tag
    const u=atan2(sin(a-(a0+a1)/2),cos(a-(a0+a1)/2))*r
    const side=(a1-a0)*r/2-abs(u), edge=min(side,end-r,r-start)
    const seam=clamp(1-(edge+.016*dab)*23)
    const wear=clamp(1-abs(edge-.062+.037*dab+.019*stroke)*23)
    const tone=.5+.5*sin(key*74.7)
    const slate=grand?course===0:course===0||course===3
    color=slate?mix([75,98,108],[137,141,126],tone):
      mix([134,123,108],grand?[187,162,125]:[199,178,144],tone)
    if(curb) color=mix([94,99,93],[167,151,122],tone)
    color=mix(color,[246,224,170],wear*(.27+.21*stroke))
    const d=min(...mounts.map(m=>hypot(m.x-x,m.z-z)))-foot
    const damp=max(clamp(1-d*4),clamp((r-radius+1.06)*1.7))
    const moss=clamp((wash+.58*dab+.31*stroke+.14*grain+.25*seam+.36*damp-.42)*5)
    color=mix(color,mix([54,79,45],[152,161,72],.55+dab+stroke),moss*damp)
    light*=(1-.61*seam)*(.49+.51*clamp(d*3.9))*(.865+.135*n[1])
    for(const [u,,v] of tag.roots) {
      const dist=hypot(x-u,z-v)
      color=mix(color,[88,111,48],clamp((.207-dist+.15*dab+.075*grain)*8))
      light*=.45+.55*clamp(dist*6.4)
    }
    // Small lozenge keys bind the inner course to the instrument.
    if(course===0 && key%3===0) {
      const k=abs(u)+.66*abs(r-(start+end)/2)
      if(k<.146) color=[44,70,74]
      if(k<.105) brass(u<0?.94:.53)
    }
  } else if(kind==='leaf') {
    color=mix([25,59,33],[149,184,59],(y-tag.y)/tag.h+.2*dab+.15*sin(tag.i*13))
    light*=.87+.16*n[1]
  } else if(kind==='jewel'||kind==='boss') {
    if(kind==='boss') brass(.72+.23*cos(8*a)+.18*sin(3*a))
    else {
      gem(grand?[12,139,151]:[255,172,49],.24+.21*cos(7*a)+.19*sin(4*a))
      if(max(abs(x),abs(z))+2.8*min(abs(x),abs(z))<(grand?.207:.121)) brass(.98)
    }
    if(abs(r-(grand?.272:.15))<.021) {color=[82,47,26];emission=undefined}
  } else if(kind==='ray') {
    const primary=(tag.j+1)%4<2, bright=tag.j%2===0
    brass((bright?.92:.46)-(primary?0:.15)+.075*sin(4*r))
    if(!grand&&bright) color=[255,239,185]
    // Engrave a tapered stroke parallel to each long ridge.
    const side=r*abs(sin(4*a))*.25, length=primary?(grand?2.51:1.51):(grand?1.81:.87)
    const border=(length-r)*(grand?.32:.166)/(length-(grand?.776:.402))
    if(side<.042*(1-r/length)&&r<length*.88) color=[255,241,151]
    if(side>border-.055 && side<border-.021) light*=.69
    light*=.79+.21*clamp((r-(grand?.39:.22))*5)
  } else if(kind==='bezel') {
    brass(.59+.23*sin(5*a)+.27*n[1])
    light*=.81
  } else if(kind==='field') {
    const t=r/dial
    const patina=noise(4*x,7*z,3)+.28*stroke
    color=grand?mix([20,42,67],[39,103,118],.24+.43*t+.72*patina):
      mix([46,86,86],[149,161,133],.51+.66*patina)
    const split=abs(sin(12*a))*.083*r
    light*=1-.28*line(split,.01)+.06*cos(floor(a*12/PI)*71)
    const scale=grand?1:.82
    const rim=dial-r, angle=abs(sin(a*4))
    const tick=abs(sin(a*48))*r/48
    const major=abs(sin(a*12))*r/12
    const axis=abs(sin(a*2))*r/2
    // Incised scale, double fillet and eight luminous compass bearings.
    if(rim<.35*scale) {
      color=grand?[29,65,78]:[59,90,88]
      if(rim<.134*scale||abs(rim-.314*scale)<.026) brass(.73+.14*sin(7*a)+.11*cos(66*r))
      if(tick<.016 && rim<.115*scale) color=[99,55,30]
      if((major<.024||tick<.015&&rim<.208*scale)&&rim>.12*scale) brass(.78)
      if(.54*abs(rim-.212*scale)+angle*r/4<.068) gem([50,232,214],grand?.57:.25)
    } else {
      const orbit=abs(r-(grand?1.48:1.18))
      const arc=abs(r-(grand?2.16:1.57))
      const oblique=abs(hypot(x*.81+z*.58,(z*.81-x*.58)*1.87)-1.49)
      const d=min(orbit,arc,grand?10:min(axis,oblique*.68))
      if(d<.055) light*=.44
      if(d<.023) {brass(.64);light*=2.06}
      const spark=abs(r-(grand?2.25:1.35))*.53+abs(cos(a*4))*r/4
      if(spark<.10) brass(.9)
      if(spark<.05) gem([75,228,213],.54)
      if(!grand) {
        // Three matching jewels on the survey circle indicate the starter basins.
        mounts.forEach(m=>{
          const d=hypot(x-m.x*.505,z-m.z*.505)
          if(d<.149) color=[58,79,76]
          if(d<.124) brass(.83)
          if(d<.081) gem(m.gem,.52)
        })
      }
    }
  } else if(kind!=='base') {
    const h=y+.92-height
    if(kind==='well'||kind==='shadow') color=[64,51,43]
    else if(kind==='crystal') {
      const facet=.5+.5*cos(floor(a*8/PI)*53)
      const bloom=clamp(1-r*3.4+.13*dab+.22*facet)
      gem(tag.gem,grand?.04+.12*bloom:.08+.45*bloom)
      light*=(grand?.3:.38)+.24*facet+.17*bloom
      light*=.43+.57*clamp((.31-r)*13)
      if(line(r-.204,.012)>.5||abs(dx)+abs(dz)<.078) gem(tag.gem,grand?.53:1)
      if(!grand && hypot(dx+.105,dz+.087)<.038) gem([255,250,220],.85)
    } else if(kind==='gold'||kind==='lip') {
      brass((kind==='lip'?.81:.46)+.19*cos(a*8)+.105*sin(a*3))
    } else {
      const shaft=kind==='shaft', flute=abs(sin(4*a))
      color=mix([75,81,91],[177,159,123],.57+.46*wash+.24*n[1])
      if(shaft) {
        light*=.59+.41*(1-flute**3)
        const notch=abs(h-.549)*.69+abs(cos(4*a))*.093
        if(notch<.077) color=[41,63,67]
        if(notch<.053) brass(.82)
        if(notch<.031) gem(tag.gem,.27)
      }
      const shadow=min(abs(h-.324),abs(h-.696),abs(h-.795))
      const moss=clamp((wash+.58*dab+.34*stroke+.38-h)*5)
      color=mix(color,mix([44,66,29],[134,157,58],.46+dab+stroke),moss*clamp((.45-h)*5))
      light*=(.55+.45*clamp((y-.12)*10))*(.59+.41*clamp(shadow*18))*(.94+.12*n[1])
    }
  }
  return {color:color.map(c=>clamp(c*light/255)**2.2),roughness,metallic,emission,
    normal:V.norm(V.add(n,[.13*texture*dab,.14*texture*stroke,.115*texture*grain]))}
}
