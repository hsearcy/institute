const { fade, mix, strokes, finish, portrait } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, atan2, round, PI } = Math

// Discard only tiny enclosed components left by the overlapping layers.
function connectedSurface({points,faces}) {
  const parents=points.map((_,i)=>i)
  function root(i) {
    while(parents[i]!==i) i=parents[i]=parents[parents[i]]
    return i
  }
  for(const [a,b,c] of faces) {
    const r=root(a)
    parents[root(b)]=r
    parents[root(c)]=r
  }
  const counts=new Map()
  for(let i=0;i<points.length;i++) counts.set(root(i),(counts.get(root(i))||0)+1)
  const [main,size]=[...counts].sort((a,b)=>b[1]-a[1])[0]
  if(size<points.length*.99) throw new Error('Disconnected Albacrest part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

const guardianEye=require('./guardian-eye')
const navy=[43,62,94], white=[244,242,236], gold=[230,182,71], orange=[226,113,54]
const eyes=portrait(.098,1.048,.036,.039,[91,164,217])
const eyeX=(x,z)=>.098+.74*(abs(x)-.098)+.69*(.242-z)
const depth=(x,y,z)=>eyes.depth(eyeX(x,z),y)*fade(.18,.236,z)*fade(.3,.274,z)
const sides=[1,-1]
const names=['body','head','tail','wingL','wingR','legL','legR']
const side=s=>s>0?'L':'R'

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.5,0])
    joint('head',[0,.84,.093],.21)
    joint('tail',[0,.304,-.193],.156)
    for(const s of sides) joint('wing'+side(s),[s*.224,.65,.048],.238)
    for(const s of sides) joint('leg'+side(s),[s*.125,.256,0],.146)

    const coat={r:[1,2,3,4]}
    const ball=(tag,tone,p,r,group)=>Object.assign(S.ball(p,r,coat,{tag,res:.018,...group}),{tone})
    const tube=(tag,tone,path,r,end,group)=>Object.assign(S.tube(path,r,end,coat,{tag,res:.014,...group}),{tone})
    const down=S.grp(.052), face=S.grp(.023)
    const body=ball('body','down',[0,.514,.013],[.24,.318,.313],down)
    const oval=body.sd
    body.br+=.08
    body.sd=(x,y,z)=>oval(x,y,z-.33*(y-.52))
    ball('body','down',[0,.621,.103],[.225,.22,.226],down)
    ball('body','down',[0,.329,-.137],[.184,.121,.201],down)
    ball('body','mantle',[0,.75,.068],[.2,.119,.202],down)
    ball('head','cap',[0,.889,.094],[.157,.191,.17],face)
    ball('head','cap',[0,1.012,.108],[.152,.171,.166],face)

    // Curl the crest away from the forehead and lift the free ends.
    function lock(tone,x,y,z,w,h,length,drift,bend,lift){
      const tuft=ball('head',tone,[x,y,z],[w,h,length])
      const shape=tuft.sd
      tuft.br+=.105
      tuft.sd=(X,Y,Z)=>{
        const t=(z-Z)/length
        return shape(X-drift*t,Y+bend*min(t,0)**2+.063*max(t,0)**2-lift*max(t,0)**5,Z)
      }
    }
    lock('cap',.018,1.158,.032,.115,.052,.194,.046,.048,.09)
    lock('cap',.037,1.174,.022,.083,.041,.203,.06,.065,.11)
    lock('plume',.041,1.207,.028,.073,.041,.217,.05,.104,.119)
    lock('plume',.028,1.245,.111,.045,.046,.148,.042,.116,.144)
    lock('cap',-.04,1.19,.13,.044,.046,.114,-.02,.06,.099)
    lock('plume',-.009,1.219,.137,.034,.04,.099,-.011,.076,.092)
    lock('plume',-.015,1.208,.001,.043,.038,.165,.027,.066,.091)

    const bill=ball('head','bill',[0,.972,.314],[.065,.099,.113])
    const band=(y,z)=>z+.22*(y-.962)-2.2*(y-.962)**2
    const seam=(y,z)=>y-.947+.136*(z-.259)+1.75*(z-.312)**2-.017*fade(.299,.254,z)
    bill.br=.18
    bill.sd=(x,y,z)=>{
      const t=(z-.309)/.137, v=seam(y,z)
      const groove=.004*fade(.006,0,abs(band(y,z)-.337))+.003*fade(.005,0,abs(band(y,z)-.366))
      const w=.057-.03*t-.22*max(v,0)-groove-.005*fade(.005,0,abs(v))
      return (hypot(x/max(.012,w),v/(v>0?.126-.029*t:.058-.023*t),t)-1)*.049
    }

    // Two soft rolls share the same dipping hem and continuous check weave.
    const hem=(x,z)=>.833-.107*fade(.014,.314,z)+.01*sin(13*x)
    const scarf=ball('body','scarf',[0,.789,.083],.301)
    scarf.sd=(x,y,z)=>{
      const v=y-hem(x,z), r=hypot(x,(z-.097)*.94)-.188+.22*v
      return hypot(r,v*.83)-.071-.012*cos(82*v+PI)
    }
    const fold=ball('body','fold',[.004,.72,.354],[.084,.078,.057])
    fold.sd=(x,y,z)=>(Math.cbrt(abs((x-.004+.15*(y-.72))/.084)**3+
      abs((y-.719-.95*x*x)/.074)**3+abs((z-.354+1.66*x*x)/.055)**3)-1)*.06

    for(const s of sides){
      const p=(x,y,z)=>[s*x,y,z], wing='wing'+side(s), leg='leg'+side(s)
      const mask=ball('head','mask',p(.085,1.025,.18),[.072,.104,.085],face)
      const shape=mask.sd
      mask.br+=.043
      mask.sd=(x,y,z)=>shape(x,y,z+.77*(s*x-.085))
      ball('head','mask',p(.081,.97,.166),[.085,.079,.103],face)
      for(let i=0;i<2;i++)
        tube('head','mask',[p(.116,.989-.027*i,.174),p(.148,.996-.033*i,.124),
          p(.158,.988-.036*i,.062)],.032,.009,face)
      tube('head','cere',[p(.004,1.067,.27),p(.033,1.041,.269),p(.057,.964,.268),
        p(.068,.952,.249)],.009,.012)
      ball('head','cere',p(.064,.952,.251),[.019,.018,.023])

      // Coordinates run along and across the folded wing. The primaries
      // turn inward behind the rump while the shoulder joins the mantle.
      const coverts=S.grp(.01)
      function vane(tone,u,v,x,l,w,h){
        const center=p(x,.64-.6*u-.8*v,.04-.8*u+.6*v)
        const feather=ball(wing,tone,center,[h,w,l],coverts)
        const shape=feather.sd
        feather.br+=.088
        feather.sd=(X,Y,Z)=>{
          const a=.6*(.64-Y)+.8*(.04-Z), b=.8*(.64-Y)-.6*(.04-Z)
          const curve=.66*max(0,a-.29)**2+1.07*b*b+.043*fade(.67,.803,Y)
          const d=shape(X+s*curve,center[1]+b-v,center[2]+a-u)
          const inner=.253-.19*fade(-.17,-.43,Z)-.15*fade(.49,.617,Y)
          return max(d,inner-s*X)
        }
      }
      vane('wing',.055,0,.233,.193,.135,.084)
      vane('wing',.213,0,.281,.25,.153,.054)
      for(let i=-2;i<=2;i++){
        const v=i*.063
        vane('primary',.382-.017*i*i,v,.28,.316-.023*i*i,.045,.039)
        vane('covert',.192-.006*i*i,v,.304,.149-.007*i*i,.046,.034)
        vane('wing',.1-.007*i*i,v,.312,.118-.007*i*i,.043,.029)
      }
      for(let i=-1;i<=1;i++) vane('wing',.005,i*.066,.303,.099,.047,.034)

      ball(leg,'thigh',p(.125,.263,.006),[.075,.105,.099],down)
      for(let i=-1;i<=1;i++)
        tube(leg,'thigh',[p(.127+i*.024,.227,.054),p(.127+i*.023,.174+.012*abs(i),.031)],.033,.011,down)
      const foot=S.grp(.014)
      tube(leg,'foot',[p(.125,.206,.003),p(.126,.082,.024),p(.135,.047,.063)],.026,.033,foot)
      tube(leg,'foot',[p(.127,.06,.031),p(.125,.032,-.029)],.026,.013,foot)
      ball(leg,'foot',p(.149,.028,.099),[.101,.025,.077],foot)
      for(let i=-1;i<=1;i++){
        const a=.239+.677*i, len=.165-.024*abs(i)
        const toe=(d,y)=>p(.126+d*sin(a),y,.032+d*cos(a))
        tube(leg,'foot',[toe(0,.058),toe(.077,.038),toe(len,.031)],.027,.018,foot)
        tube(leg,'claw',[toe(len-.003,.037),toe(len+.017,.035),toe(len+.028,.019)],.017,.008)
      }
    }
    for(let i=-2;i<=2;i++){
      const feather=ball('tail','primary',[.051*i,.238,-.328],[.049,.036,.17-.008*abs(i)])
      const shape=feather.sd
      feather.br+=.063
      feather.sd=(x,y,z)=>shape(x+.18*i*(z+.328),y-.54*(z+.328)+.015*abs(i),z)
    }

    function sample([X,y,z],n,ao){
      const x=abs(X), {tone,tag}=field.renderSurface(X,y,z).body
      const wash=B.n3(9*X,8*y,11*z)-.5
      let brush=strokes(B,X+.012*wash,y,z+.012*sin(14*y))
      const slate=mix(navy,[94,126,157],.28+.26*n[1]+.14*wash)
      let c=slate, roughness=.72
      const paint=(color,t)=>{c=mix(c,color,t)}
      if(tag.startsWith('wing')){
        const u=.6*(.64-y)+.8*(.04-z), v=.8*(.64-y)-.6*(.04-z)
        const t=v/.063, i=round(t), f=t-i
        const edge=u+.013*t*t+.113*f*f+.006*wash
        brush=strokes(B,v,u,x)+.044*cos(156*v)
        c=mix(slate,[22,36,60],fade(.26,.62,u))
        paint([18,30,52],.65*fade(.014,0,abs(edge-.344)))
        paint(gold,fade(.287,.299,edge)*fade(.344,.334,edge)*fade(.17,.145,abs(v)))
        const quill=fade(.33,.4,u)
        paint([14,26,45],.87*quill*fade(.32,.49,abs(f)))
        paint([123,145,175],.29*quill*fade(.37,.03,abs(f+.14)))
        for(const row of [.084,.206,.284]){
          const line=edge-row
          paint([16,28,55],.56*fade(.012,0,abs(line))*fade(.55,.3,abs(f)))
          paint([132,158,182],.34*fade(.027,0,abs(line+.024))*fade(.45,.1,abs(f)))
        }
      }else switch(tone){
        case 'down':
        case 'thigh': {
          const bib=tone==='thigh'?1:fade(-.092,-.07,z+.62*(.49-y)+.019*wash)
          paint(white,bib)
          for(let i=0;i<4;i++){
            const t=x/.061+i*.5, f=t-round(t)
            const line=y-.354-.066*i-.134*f*f-.99*x*x-.041*wash
            paint([139,112,87],.27*bib*fade(.011,0,abs(line))*fade(.48,.14,abs(f+.11)))
            paint([20,34,56],.21*(1-bib)*fade(.014,0,abs(line))*fade(.48,.14,abs(f)))
          }
          break
        }
        case 'mask':
        case 'cap': {
          const r=hypot((x-.081)/.101,(y-1.006)/.12)
          const cheek=hypot((z-.183)/.124,(y-.976)/.081)
          const mask=min(r+1.36*fade(.202,.071,z),cheek+.33*fade(.143,.071,x))
          paint(white,fade(1.062,.966,mask+.036*wash))
          const plumeEdge=y-1.147-.52*(z+.16)-1.4*(X-.061)**2
          paint(white,fade(0,.008,plumeEdge)*fade(-.084,-.157,z))
          if(z>.176&&y>.96){
            const u=(eyeX(x,z)-.098)/.036, v=(y-1.048)/.039
            const rim=hypot(u,v)
            const eye=guardianEye(Math.sign(X)*u,v,[37,94,149],[91,164,217],fade,mix)
            if(eye) return {...eye,normal:n}
            paint([132,79,51],eyes.shadow(eyeX(x,z),y))
            paint([24,40,65],fade(1.22,1.03,rim)*fade(-.65,.15,v))
            const arch=v-1.38+.21*u+.36*u*u
            paint(navy,fade(1.2,.6,hypot(u/.95,arch/.16)))
            paint(navy,.68*fade(.09,0,abs(v+.84-.13*(u-1)))*fade(.34,.8,u)*fade(2.05,1,u))
          }
          break
        }
        case 'plume':
          c=mix([192,184,166],white,fade(-.55,.75,n[1]))
          brush=strokes(B,X,z,y)+.062*sin(132*X+23*z)
          break
        case 'primary': {
          const fan=x/(.051-.18*(z+.328))
          c=mix(navy,[18,32,58],.35)
          paint([101,130,156],.46*fade(.31,0,abs(fan-round(fan)))*fade(-.308,-.441,z))
          break
        }
        case 'scarf':
        case 'fold': {
          const fold=tone==='fold', h=y-hem(X,z)
          const u=fold?76*(X+.24*h):17*atan2(X,z-.097)+4*h
          const v=fold?62*(y-.713+.48*X):80*h+.65*sin(u*.24)
          const warp=fade(.28,.69,cos(u+.12*wash)), weft=fade(-.24,.72,cos(v+.14*wash))
          c=mix([177,103,28],[243,191,78],.31+.69*weft)
          paint(white,warp*(.61+.39*weft)+.23*weft*(1-warp))
          brush=.48*brush+.042*cos(6*u+sin(4*v))+.025*sin(7*v)
          roughness=.86
          break
        }
        case 'cere':
        case 'bill': {
          const t=band(y,z)+.002*wash, line=seam(y,z)
          c=gold
          if(tone==='bill'){
            paint(navy,fade(.259,.269,t))
            paint(gold,fade(.317,.323,t))
            paint(orange,fade(.334,.34,t))
            paint([255,162,61],.56*fade(.011,0,abs(t-.358)))
            paint([159,65,29],.43*fade(.006,0,abs(t-.367)))
            paint([202,64,23],.66*fade(.367,.414,t))
          }
          paint([77,33,27],fade(.005,.001,abs(line)))
          roughness=.38
          break
        }
        case 'foot':
        case 'claw':
          c=mix(orange,[255,156,68],.54*fade(.02,.8,n[1]))
          if(tone==='claw') paint([67,43,39],fade(.054,.042,y))
          roughness=.48
          break
      }
      const shade=(.845+.39*brush-.088*max(0,n[1])-.108*fade(185,240,c[2])*fade(-.36,.64,n[2]))*ao
      return {color:c.map(v=>min(1,max(0,v*shade/255))**2.2),normal:n,roughness,metallic:0,emission:[0,0,0]}
    }
    let mesh,field
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.407,-.027,-.572],max:[.407,1.37,.47]}, resolution=.011
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(.017-y,field.sdf(x,y,z))
        return d<0?min(-.00012,d):max(.00012,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1800000}))
      const target=options.targetTriangles ?? 14500
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:8000000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Albacrest reduction failed: '+status)
      const topology=connectedSurface({points,faces:triangles})
      const edges=new Map()
      for(const f of triangles) for(let i=0;i<3;i++) {
        const a=f[i], b=f[(i+1)%3], key=min(a,b)*points.length+max(a,b)
        edges.set(key,(edges.get(key)||0)+1)
      }
      if(topology.faces.length!==target||topology.points.length-edges.size+target!==2||
        [...edges.values()].some(n=>n!==2))
        throw new Error('Open, disconnected or perforated Albacrest mesh')
      mesh=K.model.fromSculpt(S,{name:'Albacrest',fur:false,bounds,resolution,topology})
      finish(mesh,field,sample,depth)
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.64,0],dist:3,pitch:.1,yaw:.4}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3.2, rise=.009*sin(2*a)+.002*sin(4*a)
      pup.pose.body={pos:[0,rise,0]}
      for(const s of sides) {
        pup.pose['leg'+side(s)]={pos:[0,-rise,0]}
        pup.pose['wing'+side(s)]={rot:[1.4*sin(2*a),0,s*2.7*(1-cos(2*a))]}
      }
      pup.pose.head={rot:[2*sin(2*a),7*sin(a),2*sin(a)]}
      pup.pose.tail={rot:[4*sin(2*a),3*sin(a),0]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3.2,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips})
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||!model.animations[0]?.frames.length) throw new Error('Incomplete Albacrest rig')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:0}))
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    // Keep only the seven anchors. Ink Studio also exports a cell for each part.
    const weights=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,14)
    const soles=new Set()
    for(const [i,[x,y]] of mesh.points.entries()) if(y===0) {
      const leg=x>0?'legL':'legR'
      if(mesh.partTags[i]!==leg) throw new Error('Invalid foot tag')
      soles.add(leg)
      skin[i]=[[names.indexOf(leg),1]]
    }
    if(soles.size!==2||model.joints.length!==7||model.joints.some((j,i)=>j.name!==names[i])||skin.some(row=>!row.length||
      row.some(([i,w])=>!names[i]||w<0||!Number.isFinite(w))||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Invalid Albacrest skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'albacrest',name:'Albacrest',seed:421,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
