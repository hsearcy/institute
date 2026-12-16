const {fade,mix,strokes}=require('./starter-finish')
const guardianEye=require('./guardian-eye')
const {abs,min,max,sign,sin,cos,hypot,PI}=Math

// A single tetrahedron can straddle the very end of a quill. Remove islands
// before simplification, but never silently lose an entire feather or foot.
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
  for(let i=0;i<points.length;i++) counts.set(root(i),(counts.get(root(i))||0)+1)
  const [main,size]=[...counts].sort((a,b)=>b[1]-a[1])[0]
  if(size<.99*points.length) throw new Error('Disconnected Screechwing part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

const colors={
  down:[[55,31,26],[108,64,44]],
  bark:[[60,30,24],[131,71,45]],
  chestnut:[[85,43,32],[162,89,54]],
  copper:[[102,51,31],[196,117,65]],
  cream:[[158,104,70],[255,226,179]],
  ivory:[[206,156,107],[255,243,209]],
  buff:[[118,72,49],[232,186,132]],
  gold:[[158,82,23],[255,187,63]],
  horn:[[33,23,26],[81,65,60]]
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const {V}=K, resolution=.015
  const bounds={min:[-.43,-.046,-.56],max:[.43,1.56,.41]}
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.69,0])
    joint('head',[0,1.06,.077],.15)
    joint('wingL',[.198,.89,-.014],.166)
    joint('wingR',[-.198,.89,-.014],.166)
    joint('tail',[0,.543,-.143],.125)
    joint('legL',[.119,.456,.008],.107)
    joint('legR',[-.119,.456,.008],.107)

    const ball=(tag,tone,p,r)=>Object.assign(S.ball(p,r,{r:[1,2,3,4]},{tag,res:.021}),{tone})
    // Each station gives xyz, half width across the vane and depth at
    // the shaft. Carry this frame into the bake to paint along each barb.
    function vane(tag,tone,rows,across=[1,0,0],kind='feather') {
      const start=rows[0].slice(0,3), tip=rows.at(-1).slice(0,3)
      const axis=V.norm(V.sub(tip,start)), normal=V.norm(V.cross(axis,across)), side=V.cross(normal,axis)
      const mid=V.lerp(start,tip,.5)
      const radius=max(...rows.map(r=>V.dist(r,mid)+max(r[3],r[4])))
      const solid=ball(tag,tone,mid,radius)
      const stations=rows.map(r=>V.dot(V.sub(r,start),axis)), length=stations.at(-1)
      if(stations.some((v,i)=>i && v<=stations[i-1])) throw new Error('Reversed '+kind+' station')
      solid.kind=kind
      solid.axis=axis
      solid.tip=tip
      solid.sd=(x,y,z,paint=false)=>{
        const d=(x-start[0])*axis[0]+(y-start[1])*axis[1]+(z-start[2])*axis[2]
        const cap=max(-d,d-length)
        if(!paint && cap>.04) return cap
        let i=1
        while(i<stations.length-1 && d>stations[i]) i++
        const a=rows[i-1], b=rows[i], f=max(0,min(1,(d-stations[i-1])/(stations[i]-stations[i-1])))
        const dx=x-a[0]-f*(b[0]-a[0]), dy=y-a[1]-f*(b[1]-a[1]), dz=z-a[2]-f*(b[2]-a[2])
        const w=a[3]+f*(b[3]-a[3]), h=a[4]+f*(b[4]-a[4])
        const u=dx*side[0]+dy*side[1]+dz*side[2], v=dx*normal[0]+dy*normal[1]+dz*normal[2]
        if(paint) return {u,v,w,h,t:d/length,remaining:length-d}
        const fold=kind==='feather'||kind==='tail'||kind==='tuft'?.59:.33
        return max(cap,abs(u)+.34*w/h*abs(v)-w,abs(v)+fold*h/w*abs(u)-h)
      }
    }

    // Torso, neck and angular facial disc.
    ball('body','down',[0,.705,-.018],[.185,.343,.194])
    ball('body','bark',[0,.969,.05],[.153,.203,.154])
    ball('head','bark',[0,1.184,.105],[.171,.147,.174])
    vane('head','chestnut',[[0,1.297,.094,.077,.057],[0,1.294,.192,.128,.061],
      [0,1.243,.262,.098,.047],[0,1.185,.304,.012,.012]], [1,0,0],'crown')
    vane('head','horn',[[0,1.191,.272,.024,.021],[0,1.157,.318,.033,.036],
      [0,1.127,.347,.023,.023],[0,1.078,.337,.008,.009]], [1,0,0],'bill')

    // Alternating long central breast feathers and shorter, paired vanes.
    for(const [y,z,w,h,tone] of [
      [.474,.184,.088,.242,'buff'],[.609,.217,.096,.262,'cream'],
      [.731,.233,.09,.245,'bark'],[.796,.253,.098,.267,'ivory'],
      [.862,.27,.105,.248,'bark'],[.921,.281,.117,.222,'ivory']
    ]) {
      vane('body',tone,[[0,y+h,z-.112,w*.51,.037],[0,y+h*.63,z-.035,w,.062],[0,y,z,.009,.011]])
    }
    for(let i=0;i<4;i++) {
      const y=.467+.166*i, z=-.23+.014*i
      vane('body',i%2?'chestnut':'bark',[[0,y+.234,z+.099,.091,.057],
        [0,y+.148,z+.01,.115,.066],[0,y,z-.051,.011,.012]])
    }
    vane('head','bark',[[0,1.298,.05,.125,.051],[0,1.222,-.038,.135,.055],[0,1.038,-.12,.01,.01]])
    vane('tail','chestnut',[[0,.554,-.127,.077,.058],[0,.321,-.32,.091,.062],
      [0,.056,-.453,.01,.011]], [1,0,0],'tail')

    for(const s of [1,-1]) {
      const wing=s>0?'wingL':'wingR', leg=s>0?'legL':'legR'
      const p=(x,y,z)=>[s*x,y,z]
      const plume=(tag,tone,rows,across=[1,0,0],kind)=>vane(tag,tone,
        rows.map(([x,...rest])=>[s*x,...rest]),p(...across),kind)

      ball('head','ivory',p(.067,1.178,.238),[.08,.075,.066])
      ball('head','ivory',p(.094,1.191,.261),[.042,.043,.041])
      plume('head','cream',[[.115,1.212,.22,.04,.035],[.072,1.152,.257,.081,.051],
        [.009,1.07,.296,.008,.01]],[1,0,-.3])
      // The two crests diverge both in elevation and in profile.
      plume('head','chestnut',[[.075,1.219,.181,.048,.038],[.147,1.289,.083,.057,.045],
        [.207,1.395,-.023,.04,.037],[.286,1.492,-.163,.009,.009]],[.83,-.64,0],'tuft')
      plume('head','bark',[[.097,1.203,.13,.056,.045],[.167,1.258,.007,.061,.05],
        [.236,1.299,-.174,.038,.031],[.308,1.37,-.285,.009,.01]],[.45,-1,0],'tuft')
      plume('head','ivory',[[.007,1.181,.316,.01,.014],[.074,1.225,.296,.019,.027],
        [.14,1.255,.237,.021,.026],[.207,1.365,.061,.007,.009]],[-.65,1,0],'brow')
      for(let i=0;i<3;i++) {
        plume('head',i===1?'chestnut':'bark',[[.095,1.253-.053*i,.155,.049,.037],
          [.156,1.204-.056*i,.129,.078,.046],[.219-.018*i,1.157-.066*i,.037-.03*i,.009,.01]], [0,0,1])
      }
      for(let i=0;i<4;i++) {
        const y=.53+.132*i, z=.176+.011*i
        plume('body',i%2?'cream':'buff',[[.065,y+.214,z-.078,.051,.039],
          [.1,y+.136,z-.009,.059,.053],[.074+.032*(i%2),y,z-.003,.009,.01]],[1,0,-.64])
        plume('body','bark',[[.074,y+.208,-.089,.066,.052],[.125,y+.122,-.14,.063,.049],
          [.122,y,-.172,.01,.012]],[1,0,.61])
      }

      // Primaries fan from the shoulder, then sweep back past the hock.
      ball(wing,'bark',p(.226,.849,-.038),[.082,.154,.159])
      for(let i=0;i<5;i++) {
        const x=.212+.022*i, z=.098-.069*i
        plume(wing,['ivory','cream','buff','cream','buff'][i],[
          [x,.841,z,.057,.041],[x+.059,.659,z-.061,.072,.05],
          [x+.069,.485,z-.173,.061,.042],[x+.012,.199+.048*i,z-.389+.017*i,.01,.01]
        ],[.52-.16*i,0,-1])
      }
      // Scalloped mantle, two rows of coverts and a copper shoulder cap.
      for(let i=0;i<4;i++) {
        const z=.136-.095*i, x=.212+.05*sin(.28+.84*i)
        plume(wing,i%2?'chestnut':'bark',[[.212,.909,z*.6,.052,.04],
          [x+.048,.758,z-.031,.077,.053],[x+.091,.622,z-.137,.058,.042],
          [x+.096,.411+.049*i,z-.289,.009,.011]],[.64-.34*i,0,-1])
        plume(wing,i%2?'chestnut':'copper',[[.191,.963,z*.45,.047,.042],
          [x+.034,.842,z,.078,.057],[x+.094,.721,z-.053,.061,.046],
          [x+.122,.563+.043*i,z-.202,.009,.01]],[.91-.49*i,0,-1])
      }
      plume(wing,'chestnut',[[.177,.948,.041,.047,.04],[.246,.839,.129,.081,.049],
        [.369,.59,.043,.009,.011]],[1,0,-.91])
      plume(wing,'bark',[[.172,.864,.041,.046,.04],[.222,.767,.137,.052,.045],
        [.301,.552,.033,.009,.011]],[1,0,-.54])
      plume(wing,'ivory',[[.221,.819,.04,.043,.032],[.251,.664,.08,.051,.041],
        [.238,.448,-.051,.009,.011]],[1,0,-.68])
      plume(wing,'copper',[[.171,.978,.013,.054,.039],[.208,.924,.121,.09,.069],
        [.162,.793,.178,.009,.011]],[1,0,-.6])
      plume(wing,'chestnut',[[.149,.943,.014,.064,.041],[.229,.95,-.038,.092,.057],
        [.307,.841,-.184,.009,.01]],[0,0,1])

      for(let i=0;i<2;i++) {
        const x=.084+.064*i
        plume('tail',i?'bark':'copper',[[.059,.536,-.123,.064,.055],
          [x*.92,.347,-.274,.057,.048],[x*1.2,.177+.099*i,-.405+.045*i,.01,.01]],[1,0,.37],'tail')
      }

      // Breeches, reverse hock, golden tarsus and four splayed digits.
      ball(leg,'down',p(.114,.427,.004),[.085,.154,.114])
      plume(leg,'bark',[[.097,.521,.024,.071,.076],[.123,.402,.064,.08,.092],
        [.129,.268,.037,.016,.022]])
      plume(leg,'down',[[.128,.47,-.011,.074,.092],[.138,.367,-.055,.078,.079],
        [.134,.218,-.046,.022,.027]])
      plume(leg,'gold',[[.121,.347,-.005,.038,.045],[.132,.235,-.023,.032,.036],
        [.143,.137,.015,.031,.034],[.147,.052,.07,.048,.053]],[1,0,0],'scale')
      ball(leg,'gold',p(.147,.049,.072),[.071,.049,.066])
      for(const i of [-1,0,1,2]) {
        const back=i===2, x=back?.138:.15+i*.084, z=back?-.051:.223-.054*abs(i)
        const dx=back?-.012:i*.042, dz=back?-.061:.072
        plume(leg,'gold',[[.147,.055,.063,.044,.041],[(.147+x)/2,.043,(.063+z)/2,.033,.035],
          [x,.057,z,.032,.033]],[1,0,0],'toe')
        ball(leg,'gold',p(x,.055,z),[.033,.036,.035])
        plume(leg,'horn',[[x,.057,z,.022,.022],[x+dx*.42,.062,z+dz*.44,.022,.024],
          [x+dx*.79,.042,z+dz*.84,.016,.019],[x+dx,.009,z+dz,.008,.009]],[1,0,0],'claw')
      }
    }

    const field=S.modelSource().field
    // Close the sampling clearance a little after meshing. Invert this
    // shift for the texture bake so the paint stays on the quills.
    const tuck=y=>.017*fade(.84,.66,y)*fade(.17,.39,y)
    function sampleSurface([X,y,z],n) {
      if(abs(X)>.201-tuck(y)*.5) X+=sign(X)*tuck(y)
      const x=abs(X), s=sign(X)
      const solid=field.renderSurface(X,y,z).body
      const {kind,tone}=solid
      const [dark,light]=colors[tone]
      const warp=B.n3(7*X,7*y,7*z)-.5
      let c, roughness=.76
      // The lower edge of the brow cuts across the top of each iris.
      if(z>.218 && y>1.105 && y<1.286 && x<.155 && kind!=='bill') {
        // Curve the outside of the iris round the orbital bevel.
        const offset=x-.07
        const dx=offset/(1+14*max(0,offset))+.145*(.301-z)
        const dy=y-1.196-.005*fade(.093,.14,x)
        const lid=dy-.68*dx-.009
        const rim=hypot(dx/.046,dy/.041)
        if(lid<0 && kind!=='brow' && z>.24) {
          const eye=guardianEye(s*dx/.041,dy/.038,[196,82,4],[255,166,19],fade,mix)
          if(eye) return {...eye,normal:n,emission:eye.emission.map(a=>a*1.24)}
        }
        if(kind!=='brow' && lid<.015 && z>.237) {
          const socket=max(fade(1.21,.94,rim),fade(.024,.004,abs(lid))*fade(.089,.048,abs(dx)))
          c=mix([255,224,177],[42,22,20],socket)
        }
      }
      let brush=strokes(B,x+.18*z,y,z)*.71
      let value=.8+.061*n[1]
      if(!c && kind) {
        const {u,w,t}=solid.sd(X,y,z,true), a=abs(u)/w
        const ridge=fade(.006,.001,abs(u))
        const edge=fade(.82,1,a)
        const barbs=t-.34*a+.025*warp
        const facet=.13*sign(u)+.095*sign(barbs-.37)+.07*sign(barbs-.58)
        brush=strokes(B,u+.008*warp,t*.29,z)*.76
        c=mix(dark,light,fade(-.26,1.07,t+facet+.22*n[1]))
        if(kind==='tail') c=mix(c,[255,222,175],fade(.646,.675,t-.09*a))
        if(kind==='brow') c=mix([206,145,89],[255,228,177],fade(-.65,.2,n[1]))
        if(kind==='crown') value*=.79
        if(kind==='tuft') c=mix(c,[230,144,73],.51*fade(.65,.99,a))
        if(kind==='claw'||kind==='bill') {
          c=mix(light,dark,fade(.28,.94,t))
          c=mix(c,[154,126,102],.48*ridge)
          roughness=.33
        } else if(kind==='scale'||kind==='toe') {
          const scale=abs(sin(PI*(t*(kind==='toe'?3:7)-.15*a)))
          c=mix(dark,light,.57+.38*n[1])
          value*=.68+.32*fade(0,.43,scale)
        } else {
          value*=.82+.24*fade(.13,.71,t)+.118*ridge+.135*edge
          if(solid.tag.startsWith('wing') && tone!=='ivory') {
            const border=t-.55*(1-a)
            value*=.89+.13*sign(u)+.18*fade(.26,.51,border)
            c=mix(c,[245,161,83],.36*edge*fade(.1,.35,t))
          }
          if(tone==='cream'||tone==='ivory') value-=.034
        }
      }
      if(!c) c=mix(dark,light,fade(-.81,.8,n[1]+.12))
      if(solid.tag==='head' && z>.176 && y<1.15 && kind!=='bill') {
        const border=y-1.054-.62*x
        c=mix(c,[79,42,31],fade(.016,-.002,border))
      }
      if(tone==='gold') {
        c=mix(c,[92,55,36],fade(.168,.184,y+.015*abs(x-.138)))
        value*=.89
      }
      // Two probe lengths capture the narrow feather seams and the wider
      // shadows under the chin and wings.
      const d=field.sdf(X,y,z)
      const shadow=r=>fade(.91,.06,(field.sdf(X+r*n[0],y+r*n[1],z+r*n[2])-d)/r)
      value*=1-.21*shadow(.032)-.19*shadow(.089)
      value*=.77+.23*fade(0,.058,y)
      return {color:c.map(v=>max(0,min(1,v*(value+brush)/255))**2.2),normal:n,roughness,metallic:0,emission:[0,0,0]}
    }

    let mesh
    if(options) {
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        // Leave a continuous air gap from the armpit past the thigh.
        // Round its top so the shoulder can bend through a full flap.
        const gap=.019-hypot(abs(x)-.201,max(0,y-.79,.187-y))
        const d=max(field.sdf(x,y,z),gap)
        return d<0?min(d,-.0002):max(d,.0002)
      },{bounds,resolution,method:'tetrahedra',maxCells:900000}))
      const reduced=K.procedural.geometry.simplifyQEM({points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??14500,minNormal:.18,maxPairs:6200000})
      if(reduced.status!=='ok') throw new Error('Screechwing simplification failed '+reduced.status)
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Screechwing',bounds,resolution,topology,fur:false})
      // The exposed cut faces belong to their own side of the gap, even
      // when the opposite feather was nearest on the uncut field.
      mesh.partTags=mesh.points.map(([x,y],i)=>{
        const tag=mesh.partTags[i]
        if(y>.79 || y<.19) return tag
        if(abs(x)>.201) return x>0?'wingL':'wingR'
        return tag.startsWith('wing')?'body':tag
      })
      mesh.sampleSurface=sampleSurface
      // Relax the short edges left by tetrahedra near the grid corners.
      const neighbors=mesh.points.map(()=>new Set())
      for(const face of mesh.faces) for(const i of face) for(const j of face) if(i!==j) neighbors[i].add(j)
      mesh.points=mesh.points.map((p,i)=>{
        const avg=[0,0,0]
        for(const j of neighbors[i]) for(let k=0;k<3;k++) avg[k]+=mesh.points[j][k]/neighbors[i].size
        return V.lerp(p,avg,.23)
      })
      // Keep enough thickness to sample each tip, then taper the terminal
      // section after decimation. Bring the pads and all talons to one plane.
      mesh.points=mesh.points.map(p=>{
        const solid=field.renderSurface(...p).body
        if(solid.kind && solid.kind!=='scale' && solid.kind!=='toe') {
          const {remaining}=solid.sd(...p,true)
          const f=.8*fade(.034,0,remaining)
          p=V.lerp(p,V.mad(solid.tip,solid.axis,.011),f)
        }
        if(abs(p[0])>.201) p[0]-=sign(p[0])*tuck(p[1])
        p[1]=max(0,p[1]-.013*fade(.05,.013,p[1]))
        return p
      })
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.75,0],dist:3.7,pitch:.12,yaw:.35}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3
      pup.pose.head={rot:[1.8*sin(2*a),6*sin(a),1.3*sin(a)]}
      for(const s of [1,-1]) pup.pose[s>0?'wingL':'wingR']={rot:[1.4*sin(a),0,s*3*(1-cos(2*a))]}
      pup.pose.tail={rot:[4*sin(a),2*sin(2*a),0]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:3,pose}]})
    // Retain only the seven part anchors, in the same order in every frame.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(model.joints.length!==7 || skin.some(row=>!row.length ||
      row.some(([i,w])=>i<0 || i>=7 || !Number.isFinite(w) || w<0) ||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Incomplete Screechwing skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'screechwing',name:'Screechwing',seed:97,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
