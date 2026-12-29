const { fade, mix, strokes, finish } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI } = Math

// A sliver at the tip of a kelp blade can straddle a single tetrahedron.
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
  if(size<.99*points.length) throw new Error('Detached Kelpstream part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

// The irises face slightly outwards. Both highlights face the same light.
const eyeU=(x,z)=>(.89*(abs(x)-.111)-.456*(z-.625))/.046
const eyeV=y=>(y-.88)/.05
const orbit=(x,y,z)=>hypot(eyeU(x,z),eyeV(y))
function depth(x,y,z) {
  const r=orbit(x,y,z)
  const dome=.012*fade(1.03,0,r)-.005*fade(.42,0,abs(r-1))
  const smile=fade(1.12,.58,hypot(x/.083,(y-.714-4*x*x)/.051))
  return dome*fade(.52,.59,z)-.019*smile*fade(.55,.6,z)
}
function eye(X,y,z,r,n) {
  const u=eyeU(X,z), v=eyeV(y)
  const iris=hypot((u+.08)/.818,(v-.01)/.97)
  const pupil=hypot((u+.09)/.56,(v-.09)/.66)
  let c=mix([78,42,21],[201,124,42],fade(.4,-.85,v))
  c=mix(c,[48,33,22],fade(.84,1,iris))
  c=mix(c,[255,243,209],fade(.99,1.07,iris))
  c=mix(c,[45,21,18],fade(.96,.99,r+.115*v))
  c=mix(c,mix([24,13,16],[75,46,28],fade(.03,.64,v)),fade(1.05,.91,pupil))
  const dx=Math.sign(X)*u
  const flash=max(fade(.237,.172,hypot(dx+.27,v-.36)),fade(.116,.064,hypot(dx-.32,v+.34)))
  c=mix(c,[255,255,255],flash)
  const sheen=.047*fade(1,.73,iris)*fade(.94,1.1,pupil)*fade(.28,-.62,v)
  return {color:c.map(a=>(a/255)**2.2),normal:n,metallic:0,roughness:.24,
    emission:[.28*flash+sheen,.28*flash+.48*sheen,.28*flash+.12*sheen]}
}

module.exports = ({makeBuilder,makeSculpt,KIT:K}) => {
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const coat={r:[1,2,3,4]}, res=.024
    const ball=(tag,p,r,k=.03)=>S.ball(p,r,coat,{tag,k,res})
    const sweep=(tag,p,r,end,k=.02)=>S.tube(p,r,end,coat,{tag,k,res})
    // Leave a full shoulder on each lock before tapering it to a soft point.
    const lock=(tag,p,r,k=.01)=>sweep(tag,p,t=>.008+(r-.008)*(1-t*t),0,k)
    const parts={}, weightZones=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.44,0])
    joint('head',[0,.66,.362],'body',.174)
    joint('tail',[0,.435,-.348],'body',.162)
    for(const s of [1,-1]) joint(s>0?'earL':'earR',[s*.19,.928,.435],'head',.099)

    ball('body',[0,.433,.013],[.207,.216,.463])
    ball('body',[0,.445,.223],[.214,.252,.209],.064)
    ball('body',[0,.45,-.231],[.218,.241,.224],.074)
    sweep('body',[[0,.465,.24],[0,.575,.309],[0,.737,.386]],.204,.169,.061)
    ball('body',[0,.465,.351],[.142,.203,.133],.053)
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', front='legF'+side, back='legB'+side
      joint(front,[s*.154,.407,.239],'body',.19)
      joint(back,[s*.163,.406,-.263],'body',.19)
      ball(front,[s*.154,.353,.231],[.105,.201,.129],.043)
      sweep(front,[[s*.156,.33,.231],[s*.15,.199,.226],[s*.143,.09,.283]],.099,.064,.031)
      ball(back,[s*.158,.332,-.252],[.122,.196,.144],.046)
      sweep(back,[[s*.16,.31,-.231],[s*.176,.15,-.342],[s*.18,.084,-.292]],.108,.062,.029)
      for(const [tag,x,z] of [[front,s*.143,.307],[back,s*.18,-.266]]) {
        ball(tag,[x,.064,z],[.088,.061,.103],.019)
        for(const i of [-1,0,1])
          ball(tag,[x+.058*i,.046,z+.082-.016*abs(i)],[.036,.048,.067],.005)
      }
    }

    // Keep the Kelpup face in local coordinates as the neck grows.
    const face=([x,y,z])=>[x,y+.13,z+.18]
    ball('head',face([0,.73,.229]),[.235,.222,.224],.039)
    ball('head',face([0,.58,.324]),[.165,.104,.153],.046)
    ball('head',face([0,.573,.402]),[.1,.08,.085],.026)
    for(const s of [1,-1]) {
      ball('head',face([s*.112,.649,.336]),[.125,.102,.113],.051)
      lock('head',[[s*.154,.683,.354],[s*.212,.688,.331],[s*.247,.675,.308]].map(face),.044)
      lock('head',[[s*.155,.647,.341],[s*.206,.64,.313],[s*.241,.623,.293]].map(face),.047)
      ball('head',face([s*.104,.752,.391]),[.068,.076,.061],.031)
      ball('head',face([s*.048,.651,.443]),[.084,.06,.077],.039)
      const ear=s>0?'earL':'earR'
      const shell=S.ball(face([s*.206,.809,.257]),[.058,.069,.051],coat,{hold:true})
      const hollow=S.ball(face([s*.229,.811,.299]),[.037,.044,.035],coat,{hold:true})
      S.join('cut',shell,hollow,{tag:ear,k:.012,r:.006,res})
    }
    ball('nose',face([0,.696,.516]),[.05,.031,.031],.007)
    ball('nose',face([0,.682,.518]),[.034,.021,.028],.008)
    lock('head',[[.031,.925,.248],[-.002,.951,.25],[-.037,.993,.234]].map(face),.028)
    lock('head',[[.014,.926,.277],[-.021,.95,.293],[-.067,.963,.296]].map(face),.027)
    lock('head',[[.055,.92,.21],[.04,.947,.205],[.031,.962,.203]].map(face),.022)

    // Each blade has a folded midrib and three overlapping lobes.
    const V=K.V
    ball('kelp',[0,.623,.323],[.218,.059,.217],.015)
    for(let i=0;i<14;i++) {
      const a=i*PI/7, f=max(0,cos(a)), rear=max(0,-cos(a)), stagger=i%2
      const base=[.175*sin(a),.668-.048*cos(a),.328+.166*cos(a)]
      const r=.295-.082*f+.009*stagger, b=a+.083*sin(2*a)
      const tip=[r*sin(b),.507-.139*f**5+.137*rear-.003*stagger,.328+r*cos(b)]
      const axis=V.sub(tip,base), length=V.len(axis), along=V.norm(axis)
      const out=V.norm(V.cross([cos(a),0,-sin(a)],along))
      const across=V.cross(along,out), ax=[across,along,out]
      const mat={...coat,base,across,along,length,stagger}
      for(const [t,w,h] of [[.28,.054,.326],[.55,.061,.218],[.746,.046,.142],[.875,.028,.125]]) {
        const center=V.mad(V.mad(base,axis,t),out,-.014*sin(PI*t)-.013*stagger)
        S.ball(center,[w,length*h,.021],mat,{ax,tag:'kelp',res,k:.006})
      }
    }
    for(const s of [1,-1]) {
      // Two rails spread each ribbon into a blade, then meet at its tip.
      for(const edge of [-1,1]) {
        const path=Array.from({length:13},(_,i)=>{
          const t=i/12, bend=sin(PI*t)
          const x=.127+.175*t+.016*bend+edge*.017*bend
          const y=.704+.022*s*t+.031*sin(2.8*PI*t+.35)+.027*t
          return [s*x,y,.207-.354*t+.011*edge*bend]
        })
        sweep('ribbon',path,t=>.019+.003*sin(PI*t)-.009*t**4,0,.009)
      }
    }

    const tail=[[0,.464,-.304],[-.013,.422,-.394],[-.046,.353,-.488],
      [-.098,.267,-.574],[-.174,.218,-.652],[-.269,.182,-.725],
      [-.371,.164,-.785],[-.468,.16,-.826],[-.544,.173,-.849],[-.603,.195,-.856]]
    const radius=t=>.148-.095*t-.041*t**5
    sweep('tail',tail,radius,0,.049)
    // Tilt the crest up the slope of the tail and curl each blade back.
    const coatField=S.modelSource().field
    const ridge=tail.map(([x,y,z])=>{
      let lo=y, hi=y+.27
      for(let i=0;i<10;i++) {
        const mid=(lo+hi)/2
        if(coatField.sdf(x,mid,z)<0) lo=mid
        else hi=mid
      }
      return [x,lo-.006,z]
    })
    sweep('fin',ridge.slice(1,9),.029,.016,.009)
    for(let i=1;i<8;i++) {
      const [x,y,z]=ridge[i], [u,v,w]=ridge[i+1]
      const lift=.056-.004*i
      lock('fin',[[x,y-.021,z],[(x+u)/2,(y+v)/2+lift*.45,(z+w)/2],
        [u,v+lift+.29*(y-v),w]],.034-.0016*i,.009)
    }

    const cream=[243,216,177], ocean=[44,107,126], aqua=[77,153,164], deep=[29,68,89]
    function sampleSurface(p,n,ao) {
      const [X,y,z]=p, x=abs(X)
      const {material,tag}=field.surfaceAt(X,y,z)
      const wash=B.n3(7*X,6*y,5*z)-.5
      const flow=x+.016*sin(14*y+7*z)+.019*wash
      const brush=tag==='body'||tag==='tail'?strokes(B,y+.17*z+.017*wash,z,X):strokes(B,flow,y,z+.017*sin(9*y+5*X))
      const h=y+.054*brush
      let c, roughness=.79
      if(tag==='kelp'||tag==='ribbon'||tag==='fin') {
        const {base,along,across,length,stagger}=material
        const u=base?V.dot(V.sub(p,base),across):0
        const t=base?V.dot(V.sub(p,base),along)/length:tag==='ribbon'?fade(.2,-.16,z):tag==='fin'?.78+.18*n[1]:0
        c=mix([71,83,38],stagger?[165,144,63]:[143,153,69],fade(.02,1,t))
        if(base) {
          c=mix(c,[74,83,26],.85*fade(.006,.001,abs(u+.007*brush)))
          c=mix(c,[255,226,101],.25*fade(.006,.002,abs(u-.006)))
          c=mix(c,[62,77,28],.47*fade(.026,.058,abs(u))+.31*fade(.46,1,cos(21*t+125*abs(u))))
        }
      } else if(tag==='tail') {
        const t=fade(-.36,-.791,z-.16*x)
        const spine=.42-.257*t
        c=mix(ocean,aqua,fade(-.11,.072,h-spine))
        c=mix(c,cream,fade(-.047,-.068,h-spine-.019*t))
      } else if(tag.startsWith('ear')) {
        c=mix(ocean,aqua,fade(.866,1.01,h))
        const inner=hypot((x-.229)/.034,(y-.941)/.042)
        c=mix(c,mix([242,134,108],[103,48,49],fade(.93,.977,y)),fade(1.16,.82,inner)*fade(.41,.445,z))
      } else if(tag==='nose') {
        c=mix([27,20,29],[83,73,79],fade(.804,.853,y))
        c=mix(c,[13,10,13],fade(1.2,.5,hypot((x-.029)/.011,(y-.821)/.007))*fade(.7,.715,z))
        c=mix(c,[253,219,196],.84*fade(1,.28,hypot((X+.012)/.023,(y-.842)/.006))*fade(.71,.719,z))
        roughness=.26
      } else if(tag==='head') {
        c=mix(ocean,aqua,fade(.69,1.006,h))
        const cheek=fade(.85,.827,h+.105*(z-.55)-.061*x+.003*sin(186*x+61*y))*fade(.394,.497,z+.026*brush+.08*fade(.77,.64,y))
        c=mix(c,cream,cheek)
        if(z>.517) {
          const r=orbit(x,y,z)
          c=mix(c,[67,39,31],.82*fade(1.32,.96,r))
          if(r<1.12) {
            const glass=eye(X,y,z,r,n), rim=fade(1,1.12,r)
            glass.color=mix(glass.color,c.map(v=>(v*ao*.84/255)**2.2),rim)
            glass.roughness+=.55*rim
            return glass
          }
          const brow=hypot((x-.094)/.021,(y-.968-.24*(x-.094)+.006*brush)/.012)
          c=mix(c,[247,225,184],.86*fade(1.25,.64,brow))
          const blush=hypot((x-.166)/.052,(h-.791)/.029)
          c=mix(c,[254,158,107],.37*fade(1,.24,blush))
        }
        if(z>.56 && x<.131) {
          const lip=.741+9.4*(x-.052)**2+.003*brush
          const smile=min(abs(y-lip)+max(0,x-.11),hypot(x-.109,y-.773)-.003)
          const seam=max(x,.766-y,y-.817)
          const mouth=max(y-lip,hypot(x,(y-.759-3*x*x)*.93)-.076)
          const tongue=hypot(x/.057,(y-.684)/.037)
          const inside=mix([85,31,36],[249,124,130],fade(1.1,.89,tongue))
          c=mix(c,[61,31,26],max(fade(.007,.002,smile),fade(.005,.001,seam),fade(.006,.001,mouth)))
          c=mix(c,inside,fade(-.001,-.007,mouth))
          const dots=min(hypot(x-.069,y-.783),hypot(x-.083,y-.774),hypot(x-.086,y-.792))
          c=mix(c,[134,75,45],.71*fade(.0048,.002,dots))
        }
      } else {
        c=mix(ocean,aqua,fade(.136,.53,h))
        const bib=fade(.278,.325,z-.75*x+.096*brush+.13*fade(.55,.7,y))
        const belly=fade(.365,.324,h+.31*x+.012*sin(19*z)+.088*fade(.15,.36,z))
        if(tag==='body') c=mix(c,cream,max(bib,belly))
        else {
          c=mix(c,deep,fade(.235,.074,h))
          const toe=abs(x-(z>0?.143:.18)), front=z-(z>0?.307:-.266)
          const groove=fade(.012,.002,abs(toe-.029))*fade(.052,.103,front)
          c=mix(c,[6,33,46],groove*fade(.094,.05,y))
        }
      }
      const light=ao*(.815-.022*n[1]+.52*brush*roughness+.044*wash)*(.86+.14*fade(0,.085,y))
      return {color:c.map(v=>min(1,v*light/255)**2.2),normal:n,roughness,metallic:0,emission:[0,0,0]}
    }

    const bounds={min:[-.665,-.043,-.944],max:[.386,1.157,.786]}, resolution=.012
    let mesh,field
    if(options) {
      field=S.modelSource().field
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(.017-y,field.sdf(x,y,z))
        return d<0?min(d,-.0002):max(d,.0002)
      },{bounds,resolution,method:'tetrahedra',maxCells:1800000}))
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM({points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??14500,minNormal:.18,maxPairs:6400000})
      if(status!=='ok') throw new Error('Kelpstream simplification failed: '+status)
      mesh=K.model.fromSculpt(S,{name:'Kelpstream',bounds,resolution,fur:false,
        topology:{points,faces:triangles,closed:true}})
    }
    S.bake()
    const world=B.finish({cam:{target:[-.09,.55,-.07],dist:3.15,pitch:.11,yaw:.48}})
    const owners={kelp:'body',fin:'tail',ribbon:'body',nose:'head'}
    const owner=tag=>owners[tag]??tag
    for(const name in parts) parts[name].ids=tags.of(...Object.keys(tags).filter(t=>owner(t)===name))
    function pose(t,dt,pup) {
      const a=t*2*PI/2.4
      const rise=.008*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      for(const leg of ['legFL','legFR','legBL','legBR']) pup.pose[leg]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.6*sin(2*a),3*sin(a),3.4*cos(a)]}
      pup.pose.tail={rot:[1.5*sin(2*a),7*sin(a),1.6*cos(a)]}
      pup.pose.earL={rot:[2*sin(2*a-.4),0,7*(.5+.5*sin(a))**10]}
      pup.pose.earR={rot:[2*sin(2*a-.7),0,-6*(.5+.5*sin(a-.5))**10]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    finish(mesh,field,sampleSurface,depth)
    mesh.partTags=mesh.partTags.map(owner)
    const clips=[{name:'Idle',duration:2.4,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Retain only the anchors. Parent indices and animation matrices share this order.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.some(i=>i<0)) throw new Error('Missing Kelpstream joint')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    // Counter the body rise at the feet without blending in any torso motion.
    mesh.points.forEach(([x,y,z],i)=>{
      if(y>=.08) return
      const leg='leg'+(z>0?'F':'B')+(x>0?'L':'R')
      if(mesh.partTags[i]!==leg) throw new Error('Unexpected part at paw height')
      skin[i]=weights[i]
    })
    model.meshes[0].weights=skin
    if(model.joints.length!==9 || skin.some(row=>!row.length || abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6 ||
      row.some(([i,w])=>i<0 || i>=9 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Kelpstream skin')
    return model
  }
  return {id:'kelpstream',name:'Kelpstream',seed:49,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
