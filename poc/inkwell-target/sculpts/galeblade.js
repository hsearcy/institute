const {fade,mix}=require('./starter-finish')
const guardianEye=require('./guardian-eye')
const {abs,min,max,hypot,sin,cos,PI,sign}=Math

// A single tetrahedron can catch on the far side of a point. Keep only the
// connected hull and fail if the discarded samples could be a whole part.
function connectedSurface({points,faces}) {
  const parent=points.map((_,i)=>i)
  function root(i) {
    while(parent[i]!==i) {
      parent[i]=parent[parent[i]]
      i=parent[i]
    }
    return i
  }
  for(const [a,b,c] of faces) {
    parent[root(b)]=root(a)
    parent[root(c)]=root(a)
  }
  const counts=new Map()
  for(let i=0;i<points.length;i++) counts.set(root(i),(counts.get(root(i))||0)+1)
  const [main,count]=[...counts].sort((a,b)=>b[1]-a[1])[0]
  if(count<points.length*.99) throw new Error('Disconnected Galeblade part')
  const hull=[], ids=points.map((p,i)=>root(i)===main?hull.push(p)-1:-1)
  const triangles=faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i]))
  // For this closed triangular hull, Euler's formula reduces to V - F/2 = 2.
  if(hull.length-triangles.length/2!==2) throw new Error('Hole in Galeblade surface')
  return {points:hull,faces:triangles,closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const resolution=.022, bounds={min:[-.66,-.066,-.55],max:[.66,1.738,.55]}
  const {V}=K
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const coat={r:[1,2,3,4]}, parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.817,0])
    joint('head',[0,1.275,.061],.082)
    for(const s of [1,-1]) joint(s>0?'wingL':'wingR',[s*.066,1.158,-.111],.079)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.136,1.123,.018],.088)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.103,.761,-.027],.106)

    const ball=(tag,p,r)=>S.ball(p,r,coat,{tag,res:resolution})
    function link(tag,a,b,r,end) {
      S.tube([a,b],r,end,coat,{tag,res:resolution})
    }

    // Piecewise linear sections form a folded shell. Each row gives the
    // station, centre across the two other axes and the two half widths.
    // Z sections run from the back toward the face.
    function shell(tag,s,finish,rows,alongZ=false,tilt=0,corner=.38) {
      const start=rows[0][0], end=rows.at(-1)[0]
      const center=[s*rows[1][1],(start+end)/2,rows[1][2]]
      const size=[0,(end-start)/2,0]
      for(const [,a,b,w,h] of rows) {
        size[0]=max(size[0],abs(s*a-center[0])+w)
        size[2]=max(size[2],abs(b-center[2])+h+abs(tilt)*w)
      }
      const orient=([x,y,z])=>alongZ?[x,z,y]:[x,y,z]
      const solid=ball(tag,orient(center),orient(size))
      solid.br=hypot(...size)
      const chevron=tag==='body' && start>.63
      const section=(X,Y,Z,paint=false)=>{
        const t=alongZ?Z:Y-(chevron ? .48*abs(X) : 0)
        if(!paint && (t<start-.04 || t>end+.04)) return max(start-t,t-end)
        let i=1
        while(i<rows.length-1 && t>rows[i][0]) i++
        const a=rows[i-1], b=rows[i], f=max(0,min(1,(t-a[0])/(b[0]-a[0])))
        const dx=s*X-a[1]-f*(b[1]-a[1])
        const dz=(alongZ?Y:Z)-a[2]-f*(b[2]-a[2])-tilt*dx
        const w=a[3]+f*(b[3]-a[3]), h=a[4]+f*(b[4]-a[4])
        const u=dx/w, v=dz/h
        if(paint) return {u,v,t:(t-start)/(end-start),dx,dz:dz+tilt*dx}
        const rim=max(abs(u)+corner*abs(v),abs(v)+corner*abs(u),.76*(abs(u)+abs(v)))
        return max(start-t,t-end,(rim-1)*min(w,h))
      }
      solid.sd=section
      solid.finish=finish
      solid.coords=section
    }

    // The upper and lower leaves share a socket. Their span and chord
    // directions also define the coordinates of the veins on both faces.
    function wing(tag,s,tip,chord,width) {
      const start=[.066,1.16,-.121], span=V.sub(tip,start), length=V.len(span)
      const axis=V.norm(span), normal=V.norm(V.cross(axis,chord)), across=V.cross(normal,axis)
      const mid=V.lerp(start,tip,.5)
      const solid=ball(tag,[s*mid[0],mid[1],mid[2]],length*.55)
      solid.finish='wing'
      solid.coords=solid.sd=(X,y,z,paint=false)=>{
        const p=[s*X-start[0],y-start[1],z-start[2]]
        const t=V.dot(p,axis)/length
        const a=min(1,max(0,t)), curve=4*a*(1-a)
        const w=.023+width*curve*(1.12-.24*a)
        const u=V.dot(p,across)-.022*curve
        const d=V.dot(p,normal)-.028*curve+.14*abs(u)
        if(paint) return {u,t,w,length,offset:V.sub(p,V.mul(span,t))}
        return max(-t*length,(t-1)*length,abs(u)-w,abs(d)-.026+.007*(u/w)**2)
      }
    }

    // Flexible core, thoracic shield and three overlapping sternites.
    link('body',[0,.777,-.041],[0,1.124,.021],.071,.086)
    ball('body',[0,1.09,.01],[.123,.139,.097])
    link('body',[0,1.158,.009],[0,1.326,.084],.066,.059)
    ball('body',[0,.749,-.042],[.144,.117,.114])
    shell('body',1,'green',[[.403,0,-.191,.012,.012],[.627,0,-.144,.093,.091],
      [.765,0,-.095,.122,.106],[.859,0,-.052,.071,.055]])
    for(let i=0;i<3;i++) {
      const y=.879+i*.067, r=.064+i*.029, z=.085+.022*i
      shell('body',1,'chest',[[y,0,z,.012,.018],[y+.044,0,z-.034,r,.073],
        [y+.096,0,z-.065,r*.86,.061]])
    }
    shell('body',1,'green',[[1.094,0,.149,.012,.017],[1.135,0,.076,.127,.103],
      [1.172,0,.008,.11,.087]])
    shell('body',1,'green',[[1.004,0,-.089,.015,.014],[1.124,0,-.05,.119,.0865],
      [1.229,0,-.034,.028,.02]])
    for(let i=0;i<2;i++) {
      const y=.651+i*.098
      shell('body',1,i?'green':'chest',[[y,0,.06,.014,.013],[y+.057,0,.02,.104,.087],
        [y+.113,0,-.01,.081,.063]])
    }

    // Sloping mask with a keel at the beak and a second crest on top.
    shell('head',1,'mask',[[1.232,0,.225,.02,.021],[1.31,0,.14,.097,.129],
      [1.396,0,.102,.139,.152],[1.464,0,.078,.102,.118],[1.511,0,.044,.044,.062]])
    shell('head',1,'crown',[[1.303,0,.26,.014,.023],[1.415,0,.154,.113,.116],
      [1.483,0,.065,.082,.118],[1.555,0,-.028,.013,.022]])
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side, fan='wing'+side
      const p=(x,y,z)=>[s*x,y,z]
      const plate=(tag,rows,tilt=0)=>shell(tag,s,'green',rows,false,tilt)
      shell('head',s,'horn',[[-.332,.096,1.656,.027,.029],[-.22,.15,1.629,.032,.034],
        [-.11,.167,1.566,.038,.044],[.013,.151,1.5,.041,.046],
        [.121,.107,1.451,.052,.048],[.201,.054,1.403,.039,.035],[.259,.013,1.342,.014,.02]],true,.39)
      shell('head',s,'green',[[-.212,.15,1.473,.02,.022],[-.096,.127,1.398,.031,.039],
        [.025,.104,1.355,.046,.061],[.144,.074,1.317,.029,.035]],true,.36)
      ball('body',p(.066,1.157,-.094),[.048,.054,.051])
      wing(fan,s,[.321,1.399,-.37],[.33,-1,0],.081)
      wing(fan,s,[.201,.527,-.361],[1,0,.03],.076)

      // The elbow bends back, then the blade arcs past the knee in front.
      link(arm,p(.126,1.122,.02),p(.263,.946,-.006),.049,.034)
      ball(arm,p(.254,.953,-.006),[.048,.051,.047])
      link(arm,p(.255,.957,-.006),p(.38,.827,.146),.046,.064)
      plate(arm,[[1.093,.225,.017,.046,.05],[1.121,.163,.029,.112,.104],
        [1.251,.137,-.024,.019,.022]],-.18)
      plate(arm,[[.736,.342,.143,.02,.034],[.856,.376,.104,.096,.113],
        [.935,.341,.061,.088,.106],[1.059,.282,.072,.021,.027]],-.32)
      plate(arm,[[.708,.526,.143,.019,.022],[.861,.405,.138,.085,.093],
        [1.031,.289,.08,.018,.022]],.16)
      shell(arm,s,'blade',[[.216,.412,.433,.039,.041],[.311,.478,.428,.044,.043],
        [.415,.512,.409,.052,.047],[.506,.521,.371,.067,.049],
        [.591,.511,.317,.079,.054],[.68,.479,.252,.083,.061],
        [.792,.404,.167,.063,.058],[.857,.374,.124,.051,.056]],false,.41,.47)

      // Wide hips, bent knees and reverse hocks. The three front claws
      // spread independently from the pad to a common ground plane.
      link(leg,p(.103,.762,-.037),p(.186,.489,.103),.084,.053)
      plate(leg,[[.462,.189,.134,.023,.035],[.611,.175,.083,.082,.113],
        [.729,.162,.005,.078,.12],[.841,.151,-.022,.015,.025]],-.27)
      plate(leg,[[.548,.248,.009,.014,.025],[.673,.193,-.011,.068,.103],
        [.808,.191,-.061,.018,.031]])
      ball(leg,p(.19,.466,.098),[.057,.07,.066])
      link(leg,p(.189,.471,.094),p(.242,.358,-.06),.047,.041)
      link(leg,p(.241,.361,-.061),p(.275,.13,.012),.044,.039)
      plate(leg,[[.133,.272,.022,.062,.077],[.245,.254,-.008,.052,.075],
        [.356,.239,-.04,.077,.091],[.473,.269,-.083,.018,.023]],-.21)
      plate(leg,[[.237,.238,.018,.019,.048],[.34,.222,.004,.058,.072],[.423,.161,.009,.018,.024]])
      link(leg,p(.272,.149,.007),p(.285,.063,.048),.038,.051)
      ball(leg,p(.285,.062,.056),[.085,.06,.083])
      for(const i of [-1,0,1]) {
        const x=.285+.072*i,z=.153-.054*abs(i)
        link(leg,p(.285+.038*i,.059,.055),p(x,.057,z),.041,.037)
        shell(leg,s,'claw',[[z-.012,x,.059,.031,.029],[z+.026,x+.015*i,.062,.033,.037],
          [z+.071,x+.032*i,.041,.023,.031],[z+.098,x+.047*i,.009,.013,.015]],true)
      }
    }

    const field=S.modelSource().field
    function sampleSurface([X,y,z],n) {
      const x=abs(X), solid=field.renderSurface(X,y,z).body
      const kind=solid.finish
      const warp=B.n3(X*6,y*7,z*6)-.5
      const flow=x+.18*y-.27*z+.018*warp
      const dab=B.n3(flow*37,y*11,z*24)-.5, grain=B.n3(flow*94,y*28,z*63)-.5
      const brush=.14*dab+.078*warp+.061*grain+.019*cos(241*flow+5*warp)
      const up=n[1], side=n[0]*sign(X)
      const {u,v,t,dx,w,length}=solid.coords?.(X,y,z,true)??{}
      const bone=[222,193,157], pearl=[244,233,205], ink=[23,19,29]
      let c=mix([37,30,39],[90,77,77],fade(-.61,.8,up+.27*side+brush))
      let emission=[0,0,0],roughness=.56, light=.94+.103*up+brush
      if(kind==='wing') {
        const edge=w-abs(u), mid=abs(u)
        const branches=t*length-1.16*mid-.15*mid*sign(u)
        const pitch=length>.55?.108:.084
        const seam=abs(branches-pitch*Math.round(branches/pitch))
        const vein=max(fade(.008,.001,mid),fade(.01,.002,edge),
          fade(.007,.001,seam)*fade(.04,.12,t)*fade(.98,.83,t))
        c=mix([52,95,67],[138,180,108],fade(-.08,.85,t+.17*u/w+.11*warp))
        c=mix(c,[87,136,91],.3*fade(.011,.04,mid)*fade(.06,.015,seam))
        c=mix(c,[196,225,159],vein)
        emission=[.023+.071*vein,.052+.09*vein,.016+.051*vein]
        light=1+brush*.62+.055*up
        roughness=.37
      } else if(kind==='blade') {
        const ridge=abs(u-.064), bevel=fade(-.59,-.78,u)
        c=mix([81,76,84],[148,141,142],fade(-.08,-.68,u))
        c=mix(c,mix([172,144,125],bone,fade(.02,.75,u)),fade(.022,.1,u))
        c=mix(c,pearl,max(bevel,.92*fade(.11,.01,ridge),fade(.82,.99,u)))
        light=.92+.067*up+brush*.61-.29*fade(.73,.98,t)
        roughness=.33
      } else if(kind==='claw'||kind==='chest') {
        c=mix([155,119,89],bone,fade(-.64,.43,up+.49*abs(v)))
        c=mix(c,pearl,.66*fade(.012,0,abs(dx)))
        if(kind==='chest') {
          light*=.46+.56*fade(.69,.22,t)
          light*=.83+.16*fade(.04,.22,t)
        }
      } else if(kind) {
        const ridge=fade(.009,.001,abs(dx))
        const gleam=fade(.92,.99,abs(u))
        const facet=.32*sign(u)+.34*up+.12*side+.18*warp
        c=mix([14,37,35],[58,97,53],fade(-.66,.65,facet))
        c=mix(c,[143,169,86],.4*ridge+.48*gleam)
        light*=.8+.24*fade(0,.37,t)
        const joint=solid.tag
        if(kind==='green' && joint!=='head') {
          const line=joint==='body'?t-.14-.08*abs(u):joint.startsWith('arm')?
            t-.32-.32*abs(u):t-.23-.34*abs(u)
          c=mix(c,[134,159,84],.55*fade(.05,0,abs(line)))
          light*=.68+.32*fade(-.045,.04,line)
        }
        roughness=.39
        if(joint==='body' && y<.84 && z<-.068) {
          const arc=(y-.32*x)*10
          const seam=arc-Math.floor(arc)
          c=mix(c,[149,148,68],.46*fade(.16,0,seam))
          light*=.63+.35*fade(1,.47,seam)
        }
        if(kind==='horn') {
          c=mix(c,bone,fade(-.086,-.108,z+.057*v))
          light+=.12
        }
        if(kind==='mask'||kind==='crown'||kind==='horn') {
          if(kind==='crown') {
            const peak=abs(abs(x)-.47*(y-1.304))
            c=mix(c,[19,40,33],.8*fade(.01,.001,peak))
          }
          // Wrap the slashed eye around the bevel of each cheek.
          const a=.75*(x-.068)-.66*(z-.201)
          const b=y-1.352-.53*a
          if(z>.111 && y<1.43 && y>1.21) {
            const iris=guardianEye(sign(X)*a/.056,b/.025,[226,107,9],[255,213,35],fade,mix)
            if(iris && b<.018+.091*a) return {...iris,normal:n,emission:iris.emission.map(v=>v*1.77)}
            const rim=hypot(a/.069,b/.034)
            const arch=abs(b-.037-.13*a)
            c=mix(c,[140,164,74],.79*fade(.009,.001,arch)*fade(.104,.05,abs(a)))
            const chin=fade(-.02,-.037,b+.57*max(0,.051-x))*fade(.13,.19,z)
            c=mix(c,mix([164,132,105],bone,fade(.12,.236,z)),chin)
            c=mix(c,ink,fade(1.28,.89,rim)*fade(.036,.019,b-.09*a))
          }
        }
      } else {
        const segment=abs(sin(46*(y-.51*x-.24*z)))
        c=mix(c,ink,.63*fade(.34,.045,segment))
        if(y<.154) light*=.74+.25*fade(0,.104,y)
        if(x<.12 && y<.79 && z<-.09) c=mix(c,[51,82,44],.65)
      }
      return {color:c.map(v=>max(0,min(1,v*light/255))**2.2),roughness,metallic:0,emission,normal:n}
    }

    let mesh
    if(options) {
      const topology=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=field.sdf(x,y,z)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra'}))
      mesh=K.model.fromSculpt(S,{name:'Galeblade',bounds,resolution,topology,fur:false,
        simplifyTopology:true,targetTriangles:options.targetTriangles??14500})
      mesh.sampleSurface=sampleSurface
      // Sample robust sections first. Taper the extremities only after
      // simplification so the sampling grid cannot punch through them.
      const neighbors=mesh.points.map(()=>new Set())
      for(const f of mesh.faces) for(const i of f) for(const j of f) if(i!==j) neighbors[i].add(j)
      for(let pass=0;pass<2;pass++) mesh.points=mesh.points.map((p,i)=>{
        const adjacent=neighbors[i]
        const mean=[0,0,0]
        for(const j of adjacent) for(let k=0;k<3;k++) mean[k]+=mesh.points[j][k]/adjacent.size
        return V.lerp(p,mean,abs(p[0])>.365 || p[2]<-.19?.52:.24)
      })
      mesh.points=mesh.points.map(([x,y,z])=>{
        const s=sign(x), solid=field.renderSurface(x,y,z).body
        const {t,dx,dz,offset}=solid.coords?.(x,y,z,true)??{}
        if(solid.finish==='blade') {
          const taper=1-.94*Math.exp(-max(0,t)*10)
          return [x-s*dx*(1-taper),y-.016*(1-taper),z-dz*(1-taper)]
        }
        if(solid.finish==='horn') {
          const taper=.97*Math.exp(-max(0,t)*12)
          return [x-s*dx*taper,y-dz*taper,z-.026*taper]
        }
        if(solid.finish==='wing') {
          const taper=.965*fade(.81,1,t)
          return [x-s*offset[0]*taper,y-offset[1]*taper,z-offset[2]*taper]
        }
        if(solid.finish==='claw') {
          const taper=fade(.46,1,t)*.88
          return [x-s*dx*taper,max(0,y-dz*taper-.025*taper),z+.018*taper]
        }
        return [x,y<.016?0:y,z]
      })
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.821,0],dist:4,pitch:.11,yaw:.4}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3
      pup.pose.head={rot:[2*sin(a),5*sin(a),cos(a)]}
      for(const s of [1,-1]) {
        const side=s>0?'L':'R'
        pup.pose['wing'+side]={rot:[3*sin(2*a),s*4*cos(a),s*6*sin(a*2)]}
        pup.pose['arm'+side]={rot:[2*s*cos(a),0,s*2*sin(a)]}
      }
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Keep the anchor tracks in the same order as the skin indices.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      return {...joint,parent:joint.parent===null?null:anchors.indexOf(joint.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    model.meshes[0].weights=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(model.joints.length!==8 || model.meshes[0].weights.some(row=>
      !row.length || row.some(([i,w])=>i<0 || i>=8 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Galeblade skin')
    return model
  }
  return {id:'galeblade',name:'Galeblade',seed:89,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
