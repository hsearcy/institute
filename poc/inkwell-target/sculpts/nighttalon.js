const {fade,mix,strokes}=require('./starter-finish')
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
  if(count<points.length*.99) throw new Error('Disconnected Nighttalon part')
  const hull=[], ids=points.map((p,i)=>root(i)===main?hull.push(p)-1:-1)
  const triangles=faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i]))
  return {points:hull,faces:triangles,closed:true}
}

// Coordinates are in the rest pose. The chest faces +Z and the left wing is +X.
module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const resolution=.018, bounds={min:[-.672,-.08,-.784],max:[.672,1.824,.512]}
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const coat={r:[1,2,3,4]}, parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.87,0])
    joint('head',[0,1.22,.087],.21)
    joint('wingL',[.22,1.074,0],.157)
    joint('wingR',[-.22,1.074,0],.157)
    joint('tail',[0,.738,-.135],.105)
    joint('legL',[.134,.715,0],.107)
    joint('legR',[-.134,.715,0],.107)
    const ball=(tag,p,r)=>S.ball(p,r,coat,{tag,res:.028})
    const tube=(tag,line,r,h)=>S.tube(line,r,h,coat,{tag,res:.028})

    // Folded cross sections, listed from the point to the socket. Each row is
    // [x,y,z,half width,half depth] in the two axes transverse to the sweep.
    // Retain the local coordinates for painting the ridge and both bevels.
    function blade(tag,s,kind,axis,rows,tilt=0) {
      const a=axis===0?1:0, b=axis===2?1:2
      const start=rows[0][axis], length=rows.at(-1)[axis]-start, dir=sign(length)
      const mid=K.V.lerp(rows[0],rows.at(-1),.5)
      const radius=max(...rows.map(r=>K.V.len(K.V.sub(r,mid))+hypot(r[3],r[4]+abs(tilt)*r[3])))
      const solid=ball(tag,[s*mid[0],mid[1],mid[2]],radius)
      solid.kind=kind
      solid.tip=[s*rows[0][0],rows[0][1],rows[0][2]]
      solid.sd=solid.local=(X,y,z,paint=false)=>{
        const x=X*s, station=axis===1?y:axis===2?z:x
        const d=dir*(station-start), cap=max(-d,d-abs(length))
        if(!paint && cap>.04) return cap
        let i=1
        while(i<rows.length-1 && dir*(station-rows[i][axis])>0) i++
        const p=rows[i-1], q=rows[i], f=min(1,max(0,(station-p[axis])/(q[axis]-p[axis])))
        const du=(a===0?x:y)-p[a]-f*(q[a]-p[a])
        const dv=(b===2?z:y)-p[b]-f*(q[b]-p[b])-tilt*du
        const w=p[3]+f*(q[3]-p[3]), h=p[4]+f*(q[4]-p[4])
        const u=du/w, v=dv/h
        if(paint) return {u,v,du,dv,t:d/abs(length),d}
        const l=abs(u), r=abs(v)
        return max(cap,(max(l+.32*r,r+.32*l,.79*(l+r))-1)*min(w,h))
      }
    }

    // The large overlapping shields follow the keel, with the longest point
    // below each preceding row. Shorter blades break up the flanks.
    ball('body',[0,.963,-.012],[.211,.337,.194])
    ball('body',[0,1.106,.02],[.231,.179,.186])
    ball('body',[0,.747,-.057],[.153,.172,.133])
    tube('body',[[0,1.113,.044],[0,1.316,.111]],.147,.115)
    const keel=(kind,y,z,w,h)=>blade('body',1,kind,1,[
      [0,y,z,.014,.016],[0,y+h*.62,z*.87,w,abs(z)*.32],
      [0,y+h,z*.52,w*.81,.076]])
    keel('soot',.581,.122,.134,.28)
    keel('bronze',.713,.172,.153,.251)
    keel('slate',.756,.197,.166,.27)
    keel('soot',.849,.223,.17,.25)
    keel('gold',.957,.252,.154,.204)
    keel('blue',1.02,.269,.139,.189)
    keel('cream',1.113,.283,.097,.177)
    keel('blue',.635,-.201,.151,.294)
    keel('slate',.805,-.224,.199,.29)
    keel('blue',.964,-.246,.173,.253)
    keel('slate',1.083,-.216,.14,.209)

    // Layers on the nape bridge the two swept ear tufts.
    for(let i=0;i<3;i++){
      const y=1.152+i*.094, z=-.24+.011*i
      blade('head',1,i===1?'slate':'blue',1,[[0,y,z,.015,.017],
        [0,y+.104,z+.056,.145-.015*i,.094],[0,y+.186,-.047,.072,.089]])
    }
    // Crown, orbital mask and the downturned upper mandible.
    ball('head',[0,1.373,.124],[.18,.154,.165])
    blade('head',1,'blue',1,[[0,1.586,.045,.017,.021],[0,1.49,.143,.115,.139],
      [0,1.397,.197,.086,.107],[0,1.35,.226,.027,.052]])
    blade('head',1,'beak',1,[[0,1.256,.379,.012,.014],[0,1.296,.382,.028,.033],
      [0,1.334,.346,.046,.058],[0,1.37,.293,.045,.057],[0,1.394,.263,.019,.02]])
    for(const s of [1,-1]) {
      const leg=s>0?'legL':'legR', wing=s>0?'wingL':'wingR'
      const p=(x,y,z)=>[s*x,y,z]
      const head=(kind,axis,rows,tilt)=>blade('head',s,kind,axis,rows,tilt)
      ball('head',p(.083,1.382,.226),[.102,.082,.087])
      // Horn sweeps out from the orbital ridge, turns in and hooks back.
      head('horn',1,[[.132,1.74,-.168,.014,.016],[.18,1.684,-.153,.024,.033],
        [.228,1.618,-.13,.045,.059],[.242,1.563,-.096,.051,.088],[.224,1.51,-.019,.053,.119],
        [.17,1.461,.109,.055,.123],[.112,1.421,.21,.052,.09],
        [.052,1.377,.261,.035,.047]],-.46)
      head('gold',0,[[.009,1.363,.319,.013,.014],[.076,1.421,.283,.019,.047],
        [.15,1.484,.189,.031,.073],[.199,1.5,.096,.033,.064]])
      head('blue',2,[[.082,1.644,-.195,.012,.014],[.117,1.54,-.131,.034,.055],
        [.089,1.493,.069,.061,.065],[.047,1.428,.244,.037,.049]],.42)
      head('slate',2,[[.263,1.444,-.311,.014,.015],[.208,1.399,-.156,.048,.052],
        [.128,1.402,.002,.081,.086],[.096,1.397,.173,.063,.068]],.21)
      head('blue',2,[[.132,1.632,-.337,.014,.016],[.119,1.474,-.246,.04,.054],
        [.147,1.427,-.019,.063,.066],[.116,1.398,.14,.048,.05]])
      for(let i=0;i<3;i++) {
        head(i===1?'slate':'soot',2,[[.17+.023*i,1.197+i*.058,-.178-i*.023,.015,.014],
          [.129,1.258+.05*i,-.03,.068,.061],[.116,1.315+.036*i,.137,.066,.071]],-.33)
        head('cream',1,[[.053+.063*i,1.141+.041*i,.264-.058*i,.013,.013],
          [.047+.044*i,1.26+.033*i,.255-.014*i,.041,.057],
          [.033+.03*i,1.35+.012*i,.226,.044,.062]],-.55)
        blade('body',s,i===2?'blue':'soot',1,[
          [.165+.03*i,.765+.075*i,.051-.072*i,.014,.018],
          [.15+.018*i,.986,.069-.076*i,.069,.106],
          [.128,1.153,.039-.058*i,.064,.088]],-.49)
      }

      // Primary flight feathers. Each successive tip falls farther behind
      // the elbow. A shorter row of coverts overlaps their leading edges.
      ball(wing,p(.253,1.01,-.012),[.122,.154,.159])
      const feather=(kind,rows,tilt=0)=>blade(wing,s,kind,1,rows,tilt)
      const flight=[
        [.349,.545,.06,.048],[.389,.424,-.055,.023],
        [.436,.302,-.15,-.014],[.49,.177,-.256,-.05],
        [.548,.104,-.401,-.094],[.598,.4,-.354,-.131],
        [.594,.632,-.241,-.156],[.532,.883,-.122,-.16]]
      flight.forEach(([x,y,z,root],i)=>{
        const outer=i>=5, bend=outer?.021:i===4?.077:i<2?.06:.046
        const at=(t,w,h)=>[x+(.277-x)*t+bend*4*t*(1-t),y+(1.111-y)*t,
          z+(root-z)*t+.066*sin(PI*t),w,h]
        feather(i===4?'gilt':i===1||i===5?'edge':i%2?'slate':'blue',
          [at(0,.013,.016),at(.26,.045,.072),at(.62,.07,.102),at(1,.056,.071)],-.63)
      })
      for(let i=0;i<3;i++){
        const x=.286+.119*i,y=.747+.067*i,z=.15-.045*i
        feather(i===1?'blue':'slate',[[x,y,z-.097,.014,.015],
          [x*.5+.146,y+.143,z,.062,.079],[.263,1.118,z*.65,.054,.059]],-.54)
      }
      feather('edge',[[.437,.594,.012,.014,.015],[.404,.772,.08,.051,.068],
        [.35,.967,.093,.074,.098],[.272,1.111,.059,.056,.066]],-.67)
      // Pauldron, flared upper spur and overlapping lower lip.
      feather('bronze',[[.23,1.052,.183,.017,.021],[.302,1.142,.036,.123,.187],
        [.254,1.199,-.015,.069,.092]],-.27)
      blade(wing,s,'gold',0,[[.432,1.087,-.178,.014,.016],[.36,1.132,-.066,.042,.124],
        [.285,1.134,.015,.067,.17],[.191,1.096,.079,.034,.073]],-.34)
      feather('gold',[[.386,1.29,-.081,.014,.016],[.316,1.26,-.046,.033,.067],
        [.283,1.179,.033,.073,.128],[.238,1.085,.104,.065,.092],
        [.183,1.036,.165,.016,.02]],-.4)

      // Breeches, the bent hock and two bands around the shin.
      tube(leg,[p(.111,.723,0),p(.201,.54,.084),p(.239,.447,.084)],.109,.071)
      tube(leg,[p(.222,.475,.081),p(.256,.294,-.019),p(.278,.115,.055)],.062,.051)
      for(let i=0;i<3;i++) blade(leg,s,i===1?'blue':'slate',1,[
        [.246+.017*i,.531+.054*i,.162-.111*i,.016,.016],
        [.194,.637+.047*i,.118-.074*i,.074,.089],[.114,.813,0,.047,.083]],-.29)
      for(const [x,y,z,w,h] of [[.234,.329,.087,.093,.207],[.269,.155,.029,.073,.107]]){
        blade(leg,s,'gold',1,[[x-.004,y,z+.058,.018,.024],[x,y+h*.51,z,w,w*1.23],
          [x+.016,y+h*.77,z-.009,w*.92,w*1.03],[x+w*.75,y+h,z,.012,.021]],-.21)
      }
      ball(leg,p(.279,.077,.066),[.113,.079,.116])
      for(const i of [-1,0,1]){
        const x=.286+i*.105, z=.204-abs(i)*.047
        tube(leg,[p(.274+i*.045,.067,.078),p(x,.084,z)],.055,.046)
        ball(leg,p(x,.087,z),[.051,.057,.061])
        blade(leg,s,'claw',2,[[x+i*.067,.007,z+.143,.013,.013],
          [x+i*.054,.072,z+.118,.029,.041],[x+i*.034,.106,z+.068,.041,.046],
          [x,.095,z,.036,.037]],-.12*i)
      }
      blade(leg,s,'claw',2,[[.297,.009,-.118,.014,.015],[.296,.077,-.059,.036,.049],
        [.275,.067,.031,.047,.05]])
    }

    // Central tail blade and two shorter pairs form the fan below the mantle.
    for(let i=-2;i<=2;i++) {
      const j=abs(i)
      blade('tail',sign(i)||1,'tail',1,[[.093*j,.102+.117*j,-.618+.081*j,.015,.017],
        [.069*j,.279+.088*j,-.514+.068*j,.09-.01*j,.062],
        [.046*j,.534+.044*j,-.335+.037*j,.096,.081],[.036*j,.789,-.131,.065,.059]],.29)
    }

    const field=S.modelSource().field
    function sampleSurface([X,y,z],n) {
      const x=abs(X), solid=field.renderSurface(X,y,z).body
      const {kind,tag}=solid
      const {u=0,v=0,t=.5,du=x,dv=z}=solid.local?.(X,y,z,true)??{}
      const up=n[1], side=sign(X)*n[0], ridge=fade(.009,.001,abs(du))
      const wash=B.n3(x*9,y*7,z*9)-.5
      const brush=strokes(B,du+.008*wash,y,dv+.08*y)
      const facet=.31*sign(u)+.34*up+.19*side+.21*wash
      const glint=max(ridge*.72,fade(.76,.99,abs(u)))
      const ink=[22,18,31]
      let light=.79+.075*up+brush*.76, metallic=0, roughness=.62
      let c=mix([32,27,40],[78,69,77],fade(-.62,.72,facet))
      if(tag==='head' && z>.17 && y>1.312 && y<1.463 && kind!=='beak') {
        // Project the eye around the brow so it also reads in profile.
        const a=.109*(Math.atan2(x-.023,z-.16)-.51)
        const b=y-1.38-.335*a
        const r=hypot(a/.056,b/.039)
        const iris=1+.29*fade(.9,.23,r)
        const eye=guardianEye(sign(X)*iris*a/.056,iris*b/.039,[214,86,3],[255,175,18],fade,mix)
        if(eye && b<.013+.26*a) {
          const shadow=.58+.39*fade(.015,-.031,b)
          return {...eye,normal:n,color:eye.color.map(v=>v*shadow),emission:eye.emission.map(v=>v*1.45)}
        }
        if(hypot(a/.071,b/.049)<1 && b<.025+.245*a)
          return {color:[.006,.003,.008],normal:n,roughness:.48,metallic:0,emission:[0,0,0]}
      }
      const border=kind==='tail'?.165:kind==='gilt'?.403:kind==='edge'?.117:0
      const trim=border && t<border+.128*abs(u)
      if(kind==='gold'||kind==='bronze'||kind==='horn'||trim) {
        metallic=.35
        roughness=.36
        const bevel=fade(-.57,.65,facet+.14*sin(17*y-9*z))
        c=mix([117,72,48],[221,164,103],bevel)
        if(kind==='horn'){
          const line=t+.08*u-.064*v
          c=mix(c,[54,39,41],fade(.05,-.38,u)*fade(.08,.38,t))
          c=mix(c,[255,231,168],.66*fade(.026,0,abs(line-.328)))
        }
        c=mix(c,[255,229,171],glint*.69)
        const rim=t-.234-.24*abs(u)
        if(tag.startsWith('leg')||tag.startsWith('wing')&&!trim){
          light*=.71+.29*fade(-.015,.02,rim)
          c=mix(c,[255,223,171],.73*fade(.042,.002,abs(rim)))
        }
        light*=kind==='bronze'?.72:.95
      }else if(kind==='cream'){
        c=mix([134,110,111],[242,222,203],fade(-.68,.64,facet+.32))
        c=mix(c,[255,248,224],ridge*.52)
        light*=.93-.25*fade(.24,.72,t)
      }else if(kind==='beak'||kind==='claw'){
        c=mix([21,17,28],[86,78,91],fade(-.3,.66,facet))
        c=mix(c,[189,171,159],.58*ridge*fade(.06,.3,t))
        roughness=.29
      }else if(kind){
        const blue=kind==='blue'||kind==='tail'||kind==='gilt'
        c=mix(ink,blue?[89,83,144]:kind==='soot'?[65,59,73]:[77,73,115],fade(-.79,.84,facet+.12))
        c=mix(c,[156,147,188],glint*(kind==='soot'?.12:.29))
        const vane=abs(u)+.066*wash
        const seam=fade(.66,.96,vane)
        light*=(1-.34*fade(.36,.81,t))*(1-.29*seam)
        c=mix(c,[173,154,199],.28*fade(.087,0,abs(vane-.61))*fade(.73,.25,t))
        if(border) light*=.59+.41*fade(0,.078,t-border-.128*abs(u))
      }else if(tag.startsWith('leg')){
        light*=.78+.22*fade(.03,.15,y)
      }
      const blocked=field.sdf(X+.058*n[0],y+.058*up,z+.058*n[2])
      light*=.62+.38*fade(.002,.055,blocked)
      return {color:c.map(v=>min(1,max(0,v*light/255))**2.2),normal:n,metallic,roughness,emission:[0,0,0]}
    }

    let mesh
    if(options) {
      const topology=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=field.sdf(x,y,z)
        return d<0?min(d,-.0002):max(d,.0002)
      },{bounds,resolution,maxCells:620000,method:'tetrahedra'}))
      // The folded plumes generate more edge candidates than the default
      // simplifier handles. Reduce the connected hull before assigning tags.
      const reduced=K.procedural.geometry.simplifyQEM({
        points:topology.points,triangles:topology.faces
      },{target:options.targetTriangles??15000,maxPairs:6000000,minNormal:.18})
      if(reduced.status!=='ok') throw new Error('Nighttalon mesh reduction: '+reduced.status)
      mesh=K.model.fromSculpt(S,{name:'Nighttalon',bounds,resolution,fur:false,
        topology:{points:reduced.points,faces:reduced.triangles,closed:true}})
      mesh.sampleSurface=sampleSurface
      // Smooth grid steps before drawing the end rings in to sharp points.
      const neighbors=mesh.points.map(()=>new Set())
      for(const face of mesh.faces) for(const i of face) for(const j of face) if(i!==j) neighbors[i].add(j)
      mesh.points=mesh.points.map((p,i)=>{
        const mean=[0,0,0]
        for(const j of neighbors[i]) for(let k=0;k<3;k++) mean[k]+=mesh.points[j][k]/neighbors[i].size
        const q=K.V.lerp(p,mean,.36), solid=field.renderSurface(...q).body
        if(solid.tip){
          const {d}=solid.local(...q,true)
          const pull=.91*fade(.044,0,d)
          for(let k=0;k<3;k++) q[k]+=(solid.tip[k]-q[k])*pull
        }
        if(q[1]<.02) q[1]=0
        return q
      })
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.87,0],dist:4,pitch:.11,yaw:.4}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3
      pup.pose.head={rot:[1.6*sin(2*a),5*sin(a),1.4*sin(a)]}
      pup.pose.wingL={rot:[1.8*sin(a),0,2.7*(1-cos(a))]}
      pup.pose.wingR={rot:[1.8*sin(a),0,-2.7*(1-cos(a))]}
      pup.pose.tail={rot:[3*sin(a),2*sin(2*a),0]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Remove cell joints from the hierarchy, animation and skin together.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      return {...joint,parent:joint.parent===null?null:anchors.indexOf(joint.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    model.meshes[0].weights=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(model.joints.length!==7 || model.meshes[0].weights.some(row=>
      !row.length || row.some(([i,w])=>i<0 || i>=7 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Nighttalon skin')
    return model
  }
  return {id:'nighttalon',name:'Nighttalon',seed:137,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
