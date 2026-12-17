const {fade, mix, portrait, strokes, finish} = require('./starter-finish')

function connectedSurface({points,faces}) {
  const parent=points.map((_,i)=>i)
  function root(i) {
    while(parent[i]!==i) i=parent[i]=parent[parent[i]]
    return i
  }
  for(const [a,b,c] of faces) {
    const r=root(a)
    parent[root(b)]=r
    parent[root(c)]=r
  }
  const counts=new Map()
  for(let i=0;i<parent.length;i++) counts.set(root(i),(counts.get(root(i))||0)+1)
  const [main,size]=[...counts].sort((a,b)=>b[1]-a[1])[0]
  if(size<points.length*.99) throw new Error('Disconnected Glimstar part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,triangles:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i]))}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const {abs,atan2,cos,hypot,max,min,PI,round,sin,sqrt}=Math
  const tau=2*PI, cy=.46, gemY=.346
  const eyes=portrait(.1,.625,.047,.056,[32,40,85])

  // Fold the crown into ten triangular facets. Measure the bezel from
  // the nearest point on the edge so the gold rolls around each tip.
  function cut(x,y) {
    const angle=atan2(x,y), ray=round(angle*5/tau)
    const a=angle-ray*tau/5, r=hypot(x,y)
    const u=r*sin(abs(a)), v=r*cos(a)
    const dx=.061*sin(PI/5), dy=.061*cos(PI/5)-.098
    const t=max(0,min(1,(u*dx+(v-.098)*dy)/(dx*dx+dy*dy)))
    const h=v-u*dy/dx
    const edge=hypot(u-t*dx,v-.098-t*dy)*(h>.098?1:-1)
    return {edge,h,ray,a}
  }
  function smile(x,y) {
    const u=x/.048
    return max(y-.568-.009*u*u, .571-y-.059*sqrt(max(0,1-u*u)),x-.048)
  }
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const coat={r:[1,2,3,4]}, parts={}, beads=[]
    function joint(name,pivot) {
      parts[name]={pivot,parent:name==='body'?undefined:'body',slices:1}
    }
    joint('body',[0,cy,0])
    joint('head',[0,.5,.04])
    joint('tail',[0,cy,-.165])
    // Ink Studio blends only solids in the same group.
    const pillow={g:'pillow',k:.059,res:.022}
    S.ball([0,cy,0],[.278,.318,.222],coat,{...pillow,tag:'body'})
    S.ball([0,cy,-.171],[.15,.188,.078],coat,{...pillow,tag:'tail'})

    // Taper the pillowy cross sections along each ray. Bend only the
    // crown, leaving the midline of the face and the feet symmetrical.
    function point(tag,dx,dy,width,depth) {
      const length=hypot(dx,dy), ux=dx/length, uy=dy/length
      const half=(length+.1)/2, mid=length-half
      const tilt=v=>tag==='head'?.06*fade(.28,.58,v):0
      const taper=v=>1-.233*(v-mid)/half
      S.solid([0,cy,0],length+.03,(x,y,z)=>{
        x-=tilt(y)
        const v=x*ux+y*uy, u=x*uy-y*ux, k=max(.5,taper(v))
        return .16*(hypot((v-mid)/half,u/(width*k),z/(depth*k))-1)
      },(res,f)=>{
        for(let b=0;b<PI;b+=res/half) {
          const v=mid+half*cos(b), r=taper(v)*sin(b)
          for(let a=0;a<tau;a+=res/(width*r)) {
            const u=width*r*cos(a)
            f(v*ux+u*uy+tilt(v),v*uy-u*ux,depth*r*sin(a))
          }
        }
      },coat,{...pillow,tag})
    }
    point('head',0,.56,.188,.181)
    for(const s of [1,-1]) {
      const side=s>0?'L':'R'
      joint('arm'+side,[s*.217,.544,0])
      joint('leg'+side,[s*.14,.236,0])
      point('arm'+side,s*.46,.185,.171,.166)
      point('leg'+side,s*.283,-.444,.178,.174)
    }

    const body=S.modelSource().field
    function surface(x,y,sign) {
      let lo=0,hi=.32
      for(let i=0;i<14;i++) {
        const m=(lo+hi)/2
        if(body.sdf(x,y,sign*m)<0) lo=m
        else hi=m
      }
      return sign*lo
    }
    function bead(tag,x,y,r,sign,gold=false) {
      const z=surface(x,y,sign)-sign*.19*r
      beads.push({x,y,z,r,gold})
      S.ball([x,y,z],r,coat,{tag,res:.009})
    }
    for(const sign of [1,-1]) {
      const back=sign<0
      if(back) bead('tail',0,.623,.032,sign)
      const crown=back?[[.004,.725,.027],[.014,.811,.022],[.03,.89,.016]]:
        [[.006,.796,.028],[.016,.872,.022],[.033,.935,.016]]
      for(const [x,y,r] of crown) bead('head',x,y,r,sign)
      for(const s of [1,-1]) {
        const side=s>0?'L':'R'
        if(back) {
          bead('tail',s*.154,.518,.031,sign)
          bead('tail',s*.09,.353,.031,sign)
          bead('arm'+side,s*.244,.55,.027,sign)
          bead('leg'+side,s*.144,.269,.026,sign)
        }
        for(const [x,y,r] of [[.27,.562,.026],[.338,.587,.021],[.397,.612,.016]])
          if(!back || x>.28) bead('arm'+side,s*x,y,r,sign)
        for(const [x,y,r] of [[.174,.228,.026],[.207,.162,.021],[.239,.103,.016]])
          if(!back || y<.22) bead('leg'+side,s*x,y,r,sign)
      }
    }
    const base=surface(0,gemY,1)
    const seat=(x,y)=>base+.24*y-1.05*(x*x+y*y)
    for(let i=0;i<5;i++) {
      const a=(i+.5)*tau/5
      bead('body',.107*sin(a),gemY+.107*cos(a),.013,1,true)
    }
    S.solid([0,gemY,base],.15,(x,y,z)=>{
      const {edge,h}=cut(x,y), w=z+base-seat(x,y)
      const gold=hypot(max(0,edge-.008),max(0,w-.018))-.01
      return max(-.047-w,min(gold,max(edge,w-.064+.35*h)))
    },(res,f)=>{
      for(let x=-.12;x<.12;x+=res) for(let y=-.12;y<.12;y+=res) {
        const {edge,h}=cut(x,y)
        if(edge<.018) f(x,y,seat(x,y)-base+max(.026,.064-.35*h))
      }
    },coat,{tag:'body',res:.008})

    function depth(x,y,z) {
      if(z<.12 || y<.48) return 0
      return eyes.depth(x,y)-.009*fade(.006,-.019,smile(abs(x),y))
    }
    function sampleSurface([X,y,z],n,ao) {
      const x=abs(X)
      function paint(c,roughness,glow=0,metallic=0) {
        const color=c.map(q=>min(1,q/255)**2.2)
        return {color,normal:n,roughness,metallic,emission:color.map(q=>q*glow)}
      }
      let shadow=1
      for(const p of beads) {
        if(abs(p.y-y)>.05 || abs(p.x-X)>.05 || abs(p.z-z)>.05) continue
        const u=(X-p.x)/p.r, v=(y-p.y)/p.r
        const r=hypot(u,v,(z-p.z)/p.r)
        if(r<1.08) {
          const c=p.gold?mix([173,87,33],[255,221,123],fade(-.8,.4,v)):
            mix([158,111,118],[197,194,185],fade(-.84,.92,v))
          const glint=fade(.49,.21,hypot(u+.26,v-.43))
          return paint(mix(c,[255,255,255],glint),.18,.012+.35*glint,p.gold?.38:.08)
        }
        shadow=min(shadow,.78+.22*fade(1.05,1.54,r))
      }
      if(z>.11 && x<.128 && abs(y-gemY)<.13) {
        const {edge,h,ray,a}=cut(X,y-gemY), w=z-seat(X,y-gemY)
        if(edge<.021 && w>-.004) {
          if(edge<0 && w>.021) {
            const bright=(a>0?1:-1)*cos(ray*tau/5+.65)
            let c=mix([6,84,116],[64,189,174],.48+.47*bright)
            c=mix(c,[115,232,212],.67*fade(.09,.005,h))
            c=mix(c,[12,91,106],fade(-.009,0,edge))
            return paint(c,.2,.28)
          }
          const gleam=fade(.01,.002,abs(edge-.009))
          return paint(mix([128,69,34],[209,160,80],gleam),.28,.04,.42)
        }
      }

      const brush=strokes(B,X*1.5+.027*sin(11*y),1.24*y,1.55*z)
      const radius=hypot(x,(y-cy)*.93)
      const tip=min(hypot(X-.06,y-1.02),hypot(x-.465,y-.651),hypot(x-.288,y-.005))
      let c=mix([246,138,139],[255,177,157],fade(.04,.21,abs(z)+.14*brush))
      c=mix(c,[148,222,211],fade(.197,.054,tip+.12*brush))
      if(z<0) {
        const ridge=(.5+.5*cos(5*atan2(X,y-cy)))**4
        c=mix(c,[255,223,184],fade(.4,.04,radius)*(.17+.63*ridge*fade(.015,.103,radius)))
      } else {
        const cream=hypot(x/.248,(y-.497)/.349)+.19*brush
        c=mix(c,[255,232,203],fade(1.18,.59,cream)*fade(.045,.14,z))
        const blush=hypot((x-.155)/.058,(y-.548)/.041)
        c=mix(c,[251,125,113],fade(1.32,.14,blush+.15*brush))
        if(z>.11) {
          const u=(x-.1)/.047,v=(y-.625)/.056,r=hypot(u,v)
          if(r<1) {
            const iris=hypot((u+.094)/.847,v)
            const pupil=hypot((u+.09)/.65,(v-.13)/.699)
            let eye=mix([39,41,90],[49,154,154],fade(.09,-.88,v))
            eye=mix(eye,[18,13,39],fade(1.05,.9,pupil))
            eye=mix(eye,[255,246,229],fade(.95,1.05,iris))
            eye=mix(eye,[52,26,52],fade(.87,1,r+.046*v))
            const dx=Math.sign(X)*u
            const light=max(fade(.32,.2,hypot(dx+.22,1.2*(v-.39))),
              fade(.186,.091,hypot(dx-.29,1.2*(v+.31))))
            return paint(mix(eye,[255,255,255],light),.21,.11+.45*light)
          }
          shadow*=1-eyes.shadow(x,y)
          c=mix(c,[66,32,48],fade(1.15,.97,r)*fade(-.68,.43,v))
          const brow=hypot((x-.105)/.024,(y-.73+.24*(x-.105)+10*(x-.105)**2)/.007)
          c=mix(c,[153,79,64],fade(1.24,.64,brow))
          const lip=smile(x,y)
          const tongue=fade(.005,-.001,y-.545+9*x*x)
          const mouth=mix([100,31,46],[255,124,124],tongue*fade(-.001,-.008,lip))
          c=mix(c,mouth,fade(.003,-.002,lip))
        }
      }
      const glint=min(hypot(x-.163,y-.566),hypot(x-.182,y-.559)*1.4,
        hypot(x-.303,(y-.631)*1.6),hypot(x-.327,(y-.635)*1.6)*1.5,
        hypot((x-.107)*1.4,y-.807),hypot((x-.102)*1.7,y-.829)*1.3,
        hypot((x-.239)*1.5,y-.262),hypot((x-.247)*1.6,y-.239)*1.4)
      c=mix(c,[255,250,223],.66*fade(.012,.002,glint)*fade(.04,.11,z))
      const light=(.747+.205*brush+.105*fade(.015,-.15,z))*(.43+.57*ao)*shadow
      return paint(c.map(q=>q*light),.49,.007)
    }

    let mesh
    if(options) {
      const field=S.modelSource().field
      const bounds={min:[-.51,-.05,-.32],max:[.51,1.06,.34]}, resolution=.011
      const raw=K.model.fromSdf((x,y,z)=>{
        const d=field.sdf(x,y,z)
        return d<0?min(-.00015,d):max(.00015,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:650000})
      const reduced=K.procedural.geometry.simplifyQEM(connectedSurface(raw),
        {target:options.targetTriangles??14000,maxPairs:4200000,minNormal:.18})
      if(reduced.status!=='ok') throw new Error('Glimstar reduction: '+reduced.status)
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Glimstar',fur:false,resolution,bounds,topology})
      finish(mesh,field,sampleSurface,depth)
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.51,0],dist:2.9,pitch:.08,yaw:.32}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*tau/2.8
      pup.pose.head={rot:[2*sin(a),3*cos(a),3*sin(a)]}
      pup.pose.tail={rot:[3*cos(a),4*sin(a),0]}
      pup.pose.armL={rot:[6*sin(a),0,5*cos(a)]}
      pup.pose.armR={rot:[6*sin(a),0,-5*cos(a)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:2.8,pose}]})
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      return {...joint,parent:joint.parent===null?null:anchors.indexOf(joint.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])

    // Blend across the whole width of each point and keep the jewel rigid.
    const skin=mesh.points.map(([X,y,z])=>{
      const x=abs(X), side=X>0?'L':'R'
      const arm=fade(.157,.35,x)*fade(.31,.485,y)
      const leg=fade(.315,.098,y)*fade(.025,.158,x)
      const head=fade(.458,.592,y)*fade(-.148,.092,z+max(0,y-.607))
      const tail=fade(-.122,-.228,z)*fade(.31,.09,hypot(x,y-cy))
      const row=[]
      let rest=1
      for(const [name,w] of [['arm'+side,arm],['leg'+side,leg],['tail',tail],['head',head],['body',1]]) {
        if(w*rest>0) row.push([puppet.order.indexOf(name),w*rest])
        rest*=1-w
      }
      return row
    })
    if(model.joints.length!==7 || skin.some(row=>row.some(([i,w])=>i<0 || i>=7 || w<0 || !Number.isFinite(w))))
      throw new Error('Incomplete Glimstar skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'glimstar',name:'Glimstar',seed:42,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
