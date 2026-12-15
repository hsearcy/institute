const {fade,mix,strokes}=require('./starter-finish')
const {abs,atan2,cos,hypot,max,min,PI,pow,sin}=Math

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options){
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,parent,radius){
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.392,0])
    joint('head',[0,.579,.182],'body',.28)
    joint('tail',[0,.467,-.329],'body',.132)
    for(const s of [1,-1]) joint(s>0?'earL':'earR',[s*.239,.741,.261],'head',.123)

    const paint=kind=>({r:[1,2,3,4],kind})
    const wool=paint('wool'), skin=paint('skin'), hoof=paint('hoof')
    const ball=(tag,p,r,mat=wool,group)=>S.ball(p,r,mat,{tag,res:.022,...group})
    const fleece=S.grp(.024)
    const puff=(p,r,tag='body')=>ball(tag,p,r,wool,fleece)

    // The same spiral guides both the groove in the clay and the loaded brush.
    // Turn each puff's local Z axis out from the chest, flank, or rump.
    function curl(tag,[cx,cy,cz],r,yaw,phase,hand=1,stretch=1){
      const a=sin(yaw), b=cos(yaw)
      function spiral(x,y,z){
        const u=(b*(x-cx)-a*(z-cz))/r, v=(y-cy)/(r*stretch)
        const depth=(a*(x-cx)+b*(z-cz))/r
        if(depth<.26) return 0
        const d=hypot(u,v)
        const t=10.1*d+hand*atan2(v,u)+phase
        return fade(.26,.6,depth)*fade(.03,.18,d)*fade(.92,.56,d)*pow(.5+.5*cos(t),4)
      }
      const m={...wool,spiral}
      const p=ball(tag,[cx,cy,cz],[r,r*stretch,r],m,fleece)
      const sphere=p.sd
      p.sd=(x,y,z)=>sphere(x,y,z)+r*.103*spiral(x,y,z)
    }

    puff([0,.388,-.018],[.324,.259,.365])
    puff([0,.553,-.082],[.211,.142,.191])
    puff([0,.592,-.245],[.148,.108,.111])
    puff([0,.302,.254],[.164,.142,.126])
    puff([0,.272,-.265],[.169,.122,.116])
    puff([0,.515,-.254],[.198,.138,.116])
    for(const s of [-1,1]){
      puff([s*.055,.387,.331],[.071,.1,.082])
      puff([s*.04,.285,.298],[.095,.082,.087])
      puff([s*.074,.464,-.302],[.113,.114,.105])
      puff([s*.17,.273,.093],[.158,.126,.185])
      puff([s*.168,.275,-.126],[.159,.136,.157])
      puff([s*.198,.502,.128],[.153,.119,.14])
      puff([s*.225,.483,-.084],[.142,.128,.134])
      puff([s*.152,.53,-.216],[.128,.138,.142])
      curl('body',[s*.2,.383,.298],.13,s*.43,2.55,s,1.08)
      curl('body',[s*.267,.373,.037],.11,s*1.52,1.3,-s,1.05)
      curl('body',[s*.24,.381,-.179],.118,s*1.92,2.34,s)
      curl('body',[s*.166,.363,-.271],.124,s*2.67,1.9,-s,1.06)
    }
    curl('tail',[0,.485,-.414],.141,PI,2.15,-1,1.04)
    for(const s of [-1,1]) curl('tail',[s*.052,.487,-.417],.102,s*1.61,2.4,s,1.07)

    // Hood, chin tufts, and layered bangs.
    puff([0,.75,.186],[.302,.243,.223],'head')
    puff([0,.906,.213],[.176,.139,.166],'head')
    curl('head',[0,.901,.386],.132,.08,1.88,-1,.84)
    curl('head',[0,.876,.051],.15,PI,1.5,1,.88)
    for(const s of [-1,1]){
      puff([s*.18,.807,.121],[.138,.15,.165],'head')
      puff([s*.195,.701,.18],[.111,.14,.123],'head')
      puff([s*.224,.546,.272],[.088,.085,.093],'head')
      puff([s*.184,.621,.109],[.112,.111,.122],'head')
      curl('head',[s*.204,.838,.356],.099,s*.68,1.7,s,1.05)
      curl('head',[s*.233,.746,.075],.11,s*2.05,3,-s,1.07)
    }

    const face=S.grp(.047)
    ball('head',[0,.689,.275],[.257,.225,.212],skin,face)
    for(const s of [-1,1]){
      ball('head',[s*.102,.594,.333],[.143,.112,.134],skin,face)
      ball('head',[s*.038,.594,.44],[.067,.063,.076],skin,face)
    }
    ball('head',[0,.623,.51],[.03,.018,.019],paint('nose'))

    for(const s of [-1,1]){
      // Taper the gold along a hook that bends back and then curls inwards.
      const path=[]
      for(let i=0;i<=10;i++){
        const t=i/10
        path.push([s*(.165+.04*sin(PI*t)-.029*t**5),.9+.195*sin(1.51*t),.222-.087*t*t])
      }
      S.tube(path,t=>.065-.04*t*t+.0025*sin(21*t),0,paint('horn'),{tag:'head',res:.016})

      // Fold the lip of the ear around a concave inner surface.
      function cup(x,y,z){
        const u=(s*x-.338)/.137
        const v=(y-.675+.082*u-.021*u*u)/(.085+.017*u)
        const w=z-.251+.095*u
        return {d:hypot(u,v),w,v}
      }
      const ear=ball(s>0?'earL':'earR',[s*.338,.675,.251],[.201,.106,.072],{...paint('ear'),cup})
      ear.sd=(x,y,z)=>{
        const {d,w}=cup(x,y,z)
        const hollow=fade(.91,.14,d)
        return .06*(hypot(d,(w+.025*hollow)/(.064-.027*hollow))-1)
      }

      const side=s>0?'L':'R'
      for(const front of [true,false]){
        const tag=(front?'legF':'legB')+side, x=s*(front?.143:.152), z=front?.172:-.17
        joint(tag,[x,.279,z],'body',.144)
        const cuff=S.grp(.017)
        ball(tag,[x,.202,z],[.098,.134,.107],wool,cuff)
        for(let i=0;i<7;i++){
          const a=i*2*PI/7
          ball(tag,[x+.064*sin(a),.145+.006*cos(3*a),z+.072*cos(a)],[.037,.057,.038],wool,cuff)
        }
        // Two rounded toes meet at the heel. The split narrows above the sole.
        const foot=ball(tag,[x,.062,z+.014],[.091,.085,.109],hoof)
        foot.sd=(X,y,Z)=>{
          const dx=abs(X-x), dz=Z-z-.014
          const block=.072*(pow((dx/.079)**3.2+(abs(y-.057)/.082)**3.2+(abs(dz)/.091)**3.2,1/3.2)-1)
          return max(-y,block,min(.011-.148*y-dx,dz-.049,.063-y))
        }
      }
    }

    // Four paired lobes lie in a plane oblique to both the front and side views.
    const center=[.338,.895,.316]
    const clover=paint('leaf')
    function leafSpace(x,y,z){
      const u=.76*(x-center[0])-.65*(z-center[2]), v=y-center[1]
      const w=.65*(x-center[0])+.76*(z-center[2])
      const a=.98*u-.199*v, b=.199*u+.98*v
      return [max(abs(a),abs(b)),min(abs(a),abs(b)),w]
    }
    const leaves=ball('head',center,.146,clover)
    leaves.sd=(x,y,z)=>{
      const [u,v,w]=leafSpace(x,y,z)
      const lobe=.009+.017*fade(.023,.108,u)
      return .03*(hypot((u-.064)/.058,(v-lobe)/.032,(w-.006*sin(18*u))/.03)-1)
    }
    ball('head',center,.031,clover)
    ball('head',[.354,.895,.331],.022,paint('bud'))
    ball('head',[.27,.875,.27],[.098,.091,.093])

    function pose(t,dt,pup){
      const a=t*2*PI/3
      pup.pose.head={rot:[2*sin(a),3*sin(a),1.6*sin(2*a)]}
      pup.pose.tail={rot:[5*sin(2*a),9*sin(2*a),0]}
      pup.pose.earL={rot:[0,0,-10*pow(.5+.5*sin(a),16)]}
      pup.pose.earR={rot:[0,0,9*pow(.5+.5*sin(a-.47),16)]}
    }

    const field=S.modelSource().field
    // Project the eyes around the temples, with a recessed rim and raised cornea.
    function eyeSpace(x,y,z){
      return [(.88*(abs(x)-.131)-.475*(z-.451))/.071,(y-.692-.064*(abs(x)-.131))/.079]
    }
    function surface(x,y,z){
      const d=field.sdf(x,y,z)
      if(y<.54 || z<.353 || y>.8) return d
      const r=hypot(...eyeSpace(x,y,z))
      return d+(.007*fade(.34,0,abs(r-1))-.016*fade(1,0,r))*fade(.353,.402,z)
    }
    function pigment(c,normal,roughness=.8,emission=[0,0,0]){
      return {color:c.map(v=>pow(min(1,max(0,v/255)),2.2)),normal,roughness,metallic:0,emission}
    }
    function portrait(X,y,z,n,ao){
      const [u,v]=eyeSpace(X,y,z), r=hypot(u,v), x=abs(X)
      if(r<1 && z>.36){
        const pupil=hypot((u+.05)/.694,(v-.065)/.714)
        const amber=fade(-.17,-.84,v)
        let iris=mix([68,102,17],[182,121,29],amber)
        iris=mix(iris,[50,25,15],fade(-.27,.58,v))
        iris=mix(iris,[255,230,150],fade(.88,.991,u)*fade(.55,-.02,v))
        const rim=fade(.81,.97,r+.084*v)
        const ink=fade(1.06,.93,pupil)
        let c=mix(iris,[54,26,13],rim)
        c=mix(c,mix([24,12,10],[67,38,21],fade(-.19,.63,v)),ink)
        const dx=Math.sign(X)*u
        const flash=max(fade(.312,.226,hypot(dx+.276,(v-.326)*1.1)),fade(.166,.094,hypot(dx-.38,v+.435)))
        c=mix(c,[255,255,254],flash)
        const glow=.062*(1-ink)*(1-rim)
        return pigment(c,n,.19,[glow+flash*.3,glow*.86+flash*.3,glow*.17+flash*.3])
      }
      let c=mix([218,141,82],[255,202,142],fade(.49,.69,y)+.04*n[1])
      c=mix(c,[255,221,163],.71*fade(.111,.045,x)*fade(.369,.466,z))
      const blush=hypot((x-.18)/.056,(y-.579)/.05)
      c=mix(c,[255,106,83],.94*fade(1.13,.65,blush)*fade(.337,.391,z))
      if(z>.35){
        c=mix(c,[140,66,28],fade(1.44,.98,r)*(.25+.53*fade(-.53,.36,v)))
        const brow=hypot((x-.126)/.024,(y-.804+.23*(x-.129))/.012)
        const lash=min(hypot(.69*(u-1.01),v-.455-.83*(u-1.01)),hypot(.73*(u-1.113),v-.17-.65*(u-1.113)))
        c=mix(c,[68,27,11],max(fade(1.19,.68,brow),fade(1.137,1,r)*fade(-.32,.25,v),fade(.155,.058,lash)))
      }
      if(z>.455){
        const smile=abs(y-.564-13.3*(x-.034)**2)
        const lip=min(hypot(x,max(0,.571-y,y-.626)),hypot(smile,max(0,x-.07)))
        c=mix(c,[84,34,19],fade(.006,.0025,lip))
      }
      return pigment(c.map(a=>a*(.786+.02*n[1])*(1-.53*ao)),n,.66)
    }

    function sampleSurface([x,y,z],fallback){
      const {material}=field.surfaceAt(x,y,z)
      const h=.005, d=surface(x,y,z)
      const n=K.V.norm([surface(x+h,y,z)-surface(x-h,y,z),surface(x,y+h,z)-surface(x,y-h,z),
        surface(x,y,z+h)-surface(x,y,z-h)],fallback)
      const blocked=t=>fade(1,.1,(surface(x+t*n[0],y+t*n[1],z+t*n[2])-d)/t)
      const ao=.21*blocked(.038)+.22*blocked(.116)
      const warp=B.n3(x*8,y*8,z*8)-.5
      let c, rough=.79, brush=0
      switch(material.kind){
        case 'skin': return portrait(x,y,z,n,ao)
        case 'nose':
          c=mix([185,56,39],[255,136,110],fade(.611,.637,y))
          c=mix(c,[255,222,179],fade(.011,.004,hypot(x+.009,1.6*(y-.631))))
          rough=.27
          break
        case 'ear': {
          const {d,w,v}=material.cup(x,y,z)
          c=mix([232,150,87],[255,211,150],fade(-.8,.64,v))
          c=mix(c,mix([255,133,112],[171,54,47],fade(-.72,.34,v)),fade(.84,.66,d)*fade(-.032,-.008,w))
          break
        }
        case 'horn': {
          const t=atan2(y-.97,abs(x)-.122)
          const ring=abs(sin(6.6*t+.59))
          c=mix([199,102,17],[252,181,44],fade(.908,1.086,y))
          c=mix(c,[122,53,9],.77*fade(.245,.03,ring))
          brush=.105*fade(.26,.03,abs(abs(x)-.182)*19)
          rough=.28
          break
        }
        case 'leaf': {
          const [u,v,w]=leafSpace(x,y,z)
          const tip=fade(.027,.126,u+.24*w)
          c=mix([34,75,13],[150,197,32],tip)
          c=mix(c,[37,88,9],.54*fade(.009,.001,v))
          brush=.13*sin(163*v+1.8*u)
          rough=.47
          break
        }
        case 'bud': c=[223,206,53]; rough=.32; break
        case 'hoof': {
          const toe=abs(abs(x)-(z>0?.143:.152))
          c=mix([117,48,15],[199,99,29],fade(0,.094,y))
          c=mix(c,[63,25,9],fade(.018,.004,toe)*fade(.032,.068,z-(z>0?.172:-.17)))
          brush=.075*sin(135*toe+warp)
          rough=.28
          break
        }
        default: {
          const groove=material.spiral?.(x,y,z)??0
          const flow=y+.024*sin(21*x+13*z)+warp*.041
          brush=.52*strokes(B,flow,x+.36*y,z+.026*sin(22*y))+.076*warp
          c=mix([214,163,116],[255,233,206],fade(.12,.74,y)*.32+.69*fade(-.84,.61,n[1])+.07)
          c=mix(c,[139,76,32],.43*groove+ao*.8)
          if(y<.23) c=mix(c,[237,175,107],.55*fade(.221,.133,y))
        }
      }
      return pigment(c.map(a=>a*(.79+.008*n[1]+brush)*(1-.67*ao)),n,rough)
    }

    let mesh
    if(options){
      const resolution=.016, bounds={min:[-.52,-.05,-.58],max:[.52,1.17,.57]}
      const topology=K.model.fromSdf((x,y,z)=>{
        const d=surface(x,y,z)
        return d<0?min(-.0002,d):max(.0002,d)
      },{resolution,bounds,method:'tetrahedra',maxCells:600000})
      // This dense tetrahedral field needs more edge candidates than the default.
      const {points,triangles}=K.procedural.geometry.simplifyQEM(
        {points:topology.points,triangles:topology.faces},
        {target:options.targetTriangles??14000,maxPairs:4000000,minNormal:.18})
      mesh=K.model.fromSculpt(S,{name:'Pipwool',fur:false,resolution,bounds,
        topology:{points,faces:triangles,closed:true}})
      mesh.points=mesh.points.map(([x,y,z])=>[x,y<.003?0:y,z])
      mesh.sampleSurface=sampleSurface
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.56,0],dist:2.68,pitch:.12,yaw:.39}})
    for(const name in parts) parts[name].ids=tags[name]
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:3,pose}],weightZones})
    // Keep the part anchors and remap all animation samples before skinning.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const rigid=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const weights=K.procedural.geometry.modelSkin.blend(mesh,rigid,weightZones,8)
    if(model.joints.length!==9 || weights.some(row=>row.some(([i,w])=>i<0 || i>=9 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Pipwool skin')
    model.meshes[0].weights=weights
    return model
  }
  return {id:'pipwool',name:'Pipwool',seed:47,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
