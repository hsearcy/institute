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
  if(size<.99*points.length) throw new Error('Disconnected Gullpip part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}
module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const resolution=.011
  const bounds={min:[-.363,-.044,-.484],max:[.363,1.1,.462]}
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.323,0])
    joint('head',[0,.489,.025],.123)
    joint('wingL',[.212,.404,-.014],.102)
    joint('wingR',[-.212,.404,-.014],.102)
    joint('tail',[0,.218,-.233],.093)
    joint('legL',[.111,.143,.006],.076)
    joint('legR',[-.111,.143,.006],.076)

    const coat={r:[1,2,3,4]}
    const ball=(tag,tone,p,r,group)=>Object.assign(S.ball(p,r,coat,{tag,res:.018,...group}),{tone})
    const sweep=(tag,tone,path,r,end,group)=>Object.assign(S.tube(path,r,end,coat,{tag,res:.016,...group}),{tone})
    const face=S.grp(.037), down=S.grp(.025)
    ball('body','down',[0,.294,-.029],[.227,.204,.277],down)
    ball('body','down',[0,.25,-.009],[.206,.158,.244],down)
    ball('head','cap',[0,.679,.027],[.24,.22,.227],face)
    ball('head','white',[0,.572,.149],[.207,.113,.122],face)

    // Bend each crest feather along its shaft, with a lifted tip and a low root.
    function crest(tone,x,y,z,w,h,length,drift,lift,drop){
      const feather=ball('head',tone,[x,y,z],[w,h,length])
      const oval=feather.sd
      feather.br+=.062
      feather.sd=(X,Y,Z)=>{
        const t=(z-Z)/length
        return oval(X-drift*t,Y-lift*max(t,0)**4+drop*min(t,0)**2,Z)
      }
    }
    crest('cap',.024,.877,-.045,.101,.052,.193,.03,.045,.031)
    crest('cream',.034,.916,-.035,.074,.044,.155,.04,.012,.046)
    crest('cap',-.01,.962,.054,.048,.043,.14,.054,.071,.122)
    crest('cream',.036,.963,.064,.044,.043,.15,.042,.079,.123)

    sweep('head','cap',[[-.046,.862,.135],[-.085,.906,.123],[-.089,.949,.091]],.037,.011)
    // The top bill curves down over the open lower jaw. Flatten its cutting edge.
    const bill=ball('head','bill',[0,.64,.317],[.09,.088,.098])
    bill.br=.17
    bill.sd=(x,y,z)=>{
      const t=(z-.303)/.099
      const v=y-.605+.035*t*t-.012*(x/.09)**2
      const w=.078-.046*max(t,0)-.34*max(v,0)
      return (hypot(x/max(.02,w),v/(v>0?.117:.019),t)-1)*.05
    }
    ball('head','mouth',[0,.569,.269],[.069,.055,.042])
    const chin=ball('head','jaw',[0,.514,.302],[.051,.017,.056])
    const jaw=chin.sd
    chin.br=.11
    chin.sd=(x,y,z)=>jaw(x,y-.03*(x/.051)**2-.019*(z-.302)/.056,z)
    ball('head','tongue',[0,.537,.311],[.038,.018,.032])

    // The scarf dips at the knot and folds over itself at the back.
    const scarf=ball('body','scarf',[0,.441,0],.268)
    const hem=(x,z)=>.455-.056*fade(.027,.206,z)+.005*cos(27*x)
    scarf.sd=(x,y,z)=>{
      const v=y-hem(x,z)
      const r=hypot(x,z*.966)-.178+.14*v
      return hypot(r,v*.87)-.045-.006*cos(101*v+1.1)
    }
    ball('body','knot',[0,.394,.248],[.037,.039,.036])

    for(const s of [1,-1]){
      const p=(x,y,z)=>[s*x,y,z]
      const mask=ball('head','white',p(.105,.693,.15),[.114,.14,.103],face)
      ball('head','white',p(.139,.591,.13),[.121,.103,.118],face)
      const orbit=ball('head','white',p(.118,.686,.225),[.062,.067,.041],face)
      // Turn the eyes outward so the iris remains visible in profile.
      for(const patch of [mask,orbit]){
        const oval=patch.sd
        patch.br+=.034
        patch.sd=(x,y,z)=>oval(x,y,z+.56*(s*x-.109))
      }
      for(let i=0;i<2;i++)
        sweep('head','white',[p(.178,.62-.027*i,.166),p(.226,.62-.028*i,.12),p(.249,.605-.038*i,.08)],.039,.012,face)
      sweep('head','cap',[p(.016,.855,.164),p(.054,.897,.175),p(.099,.927,.128)],t=>.012+.02*sin(PI*t))
      sweep('head','gold',[p(.004,.711,.272),p(.038,.688,.274),p(.063,.62,.279),p(.082,.599,.263)],.012,.016)
      sweep('head','jaw',[p(.079,.597,.265),p(.053,.556,.302),p(.023,.524,.335)],.013,.011)
      sweep('body','tie',[p(.017,.38,.244),p(.053,.343,.254),p(.086,.293,.241)],t=>.015+.016*sin(2.67*t))

      const wing=s>0?'wingL':'wingR', leg=s>0?'legL':'legR'
      ball(wing,'slate',p(.219,.361,-.035),[.064,.079,.117])
      // Overlapping flight feathers, a white bar, then rounded shoulder coverts.
      for(let i=0;i<4;i++){
        const z=.077-.067*i, y=.346+.011*i, x=.249-.006*(i-1.3)**2
        for(const [tone,dx,dy,dz,thick,width,len,angle] of [
          ['flight',.004,-.081,-.1,.038,.043,.139,1.03],
          ['white',.017,-.042,-.038,.032,.041,.071,.81],
          ['slate',.022,-.013,-.017,.035,.04,.072,.81],
          ['slate',.026,.018,.008,.024,.034,.055,.65]
        ]){
          const center=p(x+dx,y+dy,z+dz)
          const vane=ball(wing,tone,center,[thick,width,len])
          const oval=vane.sd, a=cos(angle), b=sin(angle)
          vane.br+=.04
          vane.sd=(X,Y,Z)=>{
            const v=Y-center[1], u=Z-center[2]
            return oval(X+s*(.076*u+.18*max(0,-Z-.147)),center[1]+b*v-a*u,center[2]+a*v+b*u)
          }
        }
      }

      ball(leg,'white',p(.11,.155,.002),[.058,.062,.082],down)
      const foot=S.grp(.012)
      sweep(leg,'orange',[p(.11,.121,0),p(.113,.051,.008),p(.126,.028,.054)],.026,.034,foot)
      ball(leg,'orange',p(.139,.011,.075),[.071,.016,.072],foot)
      for(let i=-1;i<=1;i++){
        const a=.31+.57*i
        sweep(leg,'orange',[p(.113,.027,.021),p(.113+.077*sin(a),.02,.021+.077*cos(a)),
          p(.113+.137*sin(a),.012,.021+.137*cos(a))],.027,.018,foot)
      }
    }
    for(let i=-2;i<=2;i++){
      const z=-.443+.015*abs(i)
      sweep('tail','flight',[[.025*i,.219,-.197],[.03*i,.259,-.329],[.035*i,.348-.018*abs(i),z]],
        t=>.017+.018*sin(.39+t*2.6))
    }

    const field=S.modelSource().field
    const snow=[250,245,234], cream=[255,236,190], gold=[255,178,35]
    function sampleSurface([X,y,z],n){
      const x=abs(X), {tone,tag}=field.renderSurface(X,y,z).body
      const warp=B.n3(X*9,y*8,z*9)-.5
      let brush=strokes(B,x+.019*warp,y,z+.018*sin(19*y))*.66
      const slate=mix([35,52,79],[97,128,163],.5+.39*n[1]+.1*warp)
      let c=slate, roughness=.75
      if(tag.startsWith('wing')){
        // Follow the overlapping tips across the folded wing.
        const bar=.279-.151*z
        const t=(.022-z)/.067
        const scallop=.072*(t-Math.round(t))**2
        const h=y-bar-scallop
        c=mix([27,42,68],slate,fade(-.07,.074,h))
        c=mix(c,snow,fade(.019,.013,abs(h))*fade(.141,.074,z)*fade(-.239,-.188,z))
        brush+=.045*cos(93*(z-y))
      }else switch(tone){
        case 'cap':
        case 'white': {
          c=tone==='white'?snow:slate
          if(z>.206&&y>.69) c=mix(c,slate,fade(.003,-.003,x-.043*fade(.692,.806,y)))
          if(tone==='cap'&&z<-.068){
            for(let i=0;i<3;i++){
              const t=x/.067+i*.5, u=t-Math.round(t)
              const line=y-.644-.063*i-.149*u*u-1.23*x*x-.026*warp
              c=mix(c,[20,33,57],.33*fade(.013,0,abs(line))*fade(.5,.22,abs(u)))
              c=mix(c,[133,164,192],.18*fade(.026,0,abs(line-.025))*fade(.46,.13,abs(u)))
            }
          }
          if(tag!=='head'||z<.065) break
          const u=(x-.12+.32*(.26-z))/.061, v=(y-.685)/.058
          if(z>.17&&x<.21){
            const eye=guardianEye(sign(X)*u,v,[27,104,164],[100,214,255],fade,mix)
            if(eye) return {...eye,normal:n}
            const rim=hypot(u,v)
            c=mix(c,[42,30,34],fade(1.24,1.07,rim)*fade(-.63,.05,v))
            const arch=y-.786+.24*(x-.128)+10*(x-.128)**2
            c=mix(c,[36,49,70],fade(1.24,.77,hypot((x-.128)/.026,arch/.009)))
          }
          const blush=hypot((x-.18)/.046,(y-.61)/.033)
          c=mix(c,[255,127,111],.76*fade(1.2,.17,blush)*fade(.125,.203,z))
          break
        }
        case 'down': {
          const bib=fade(-.097,-.073,z+.69*(.291-y)+.012*warp)
          c=mix(slate,snow,bib)
          for(let i=0;i<3;i++){
            const t=x/.061+i*.5, u=t-Math.round(t)
            const line=y-.206-.058*i-.106*u*u-.63*x*x-.009*warp
            c=mix(c,[157,116,83],.23*bib*fade(.013,0,abs(line))*fade(.5,.22,abs(u)))
          }
          break
        }
        case 'flight': c=mix([23,35,59],slate,.65); break
        case 'cream': c=cream; break
        case 'scarf':
        case 'tie':
        case 'knot': {
          const stripe=tone==='scarf'?12*Math.atan2(x,z)+3*(y-hem(x,z)):
            tone==='tie'?119*(y-.28-.49*x):92*(X-.29*y+.125)
          c=mix(gold,cream,fade(-.24,.07,cos(stripe)))
          if(tone==='knot') c=mix(c,gold,.46)
          break
        }
        case 'bill': {
          const band=z+.14*(y-.618)
          c=mix(gold,[57,74,98],fade(.296,.3,band))
          c=mix(c,gold,fade(.335,.338,band))
          c=mix(c,[255,92,24],fade(.344,.348,band))
          c=mix(c,[255,175,67],.46*fade(.024,.001,x))
          roughness=.35
          break
        }
        case 'gold': c=gold; break
        case 'tongue': c=[255,116,113]; break
        case 'mouth': c=[85,20,33]; break
        case 'jaw':
        case 'orange':
          c=mix([213,65,15],[255,142,42],.55+.44*n[1])
          roughness=.48
          break
      }
      const d=field.sdf(X,y,z)
      const blocked=r=>fade(.93,.06,(field.sdf(X+r*n[0],y+r*n[1],z+r*n[2])-d)/r)
      const value=(.74+brush)*(1-.23*blocked(.025)-.18*blocked(.073))*(.8+.2*fade(0,.029,y))
      return {color:c.map(v=>min(1,max(0,v*value/255))**2.2),normal:n,roughness,metallic:0,emission:[0,0,0]}
    }

    let mesh
    if(options){
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const gap=.012-hypot(abs(x)-.221,max(0,y-.342,.18-y))
        const d=max(field.sdf(x,y,z),gap)
        return d<0?min(d,-.0002):max(d,.0002)
      },{bounds,resolution,method:'tetrahedra',maxCells:900000}))
      const reduced=K.procedural.geometry.simplifyQEM({points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??14000,minNormal:.18,maxPairs:6200000})
      if(reduced.status!=='ok') throw new Error('Gullpip simplification failed '+reduced.status)
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Gullpip',bounds,resolution,topology,fur:false})
      mesh.sampleSurface=sampleSurface
      mesh.points=mesh.points.map(([x,y,z])=>[x,max(0,y-.005*fade(.025,.005,y)),z])
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.52,0],dist:2.5,pitch:.12,yaw:.35}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup){
      const a=t*2*PI/3
      pup.pose.head={rot:[2*sin(2*a),6*sin(a),4*sin(a)]}
      for(const s of [1,-1]) pup.pose[s>0?'wingL':'wingR']={rot:[1.4*sin(a),0,s*4*(1-cos(2*a))]}
      pup.pose.tail={rot:[5*sin(a),2*sin(2*a),0]}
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
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Incomplete Gullpip skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'gullpip',name:'Gullpip',seed:97,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
