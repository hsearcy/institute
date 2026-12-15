const { fade, mix, finish, strokes } = require('./starter-finish')

module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const { abs, cos, hypot, max, min, pow, sin, PI } = Math

  // Distance inside the moon. The offset circle leaves two fine, upturned tips.
  const moon = (x,y) => min(.133-hypot(x,y-.465), hypot(x-.066,y-.518)-.113)
  const mouth = (x,y) => hypot(x/max(.02,.027-.14*(y-.845)),(y-.845)/.039)
  const lid = (x,y) => hypot(max(0,abs(x-.16)-.054),y-.938-4.8*(x-.169)**2)
  const brow = (x,y) => hypot(max(0,abs(x-.154)-.034),y-1.111+5.9*(x-.11)**2)

  function relief(X,y,z) {
    const x=abs(X)
    if(z<.1) return 0
    if(y<.68) {
      const d=moon(X,y)
      return fade(.15,.24,z)*(.019*fade(-.006,.012,d)+.018*fade(0,.049,d))
    }
    const cheek=fade(.12,.2,z)
    const eyelid=.015*fade(1.2,.1,hypot((x-.153)/.078,(y-.99)/.08))
    const crease=.006*fade(.026,.003,lid(x,y))-.004*fade(.017,0,lid(x,y+.02))
    return cheek*(eyelid+crease+.009*fade(.027,.005,brow(x,y)))
      -.027*fade(1.19,.32,mouth(x,y))*fade(.29,.35,z)
  }

  function build(seed, exportOptions) {
    const B=makeBuilder(seed)
    const S=K.sculpt(makeSculpt(B))
    const tags=K.deform.tags(S)
    const coat={r:[1,2,3,4]}
    const ball=(tag,p,r,k=.05)=>S.ball(p,r,coat,{tag,k,res:.029})
    const sweep=(tag,pts,r,end,k=.035)=>S.tube(pts,r,end,coat,{tag,k,res:.029})
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.406,0])
    joint('head',[0,.702,.025],.18)
    joint('tail',[0,.316,-.214],.085)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.225,.583,0],.155)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.151,.227,0],.135)

    ball('body',[0,.369,.008],[.3,.258,.272])
    ball('body',[0,.525,0],[.258,.265,.228],.102)
    ball('body',[0,.43,.162],[.219,.225,.151],.083)
    ball('tail',[0,.312,-.274],[.107,.106,.098],.021)
    for(let i=0;i<9;i++) {
      const a=i*2*PI/9
      ball('tail',[.08*cos(a),.312+.079*sin(a),-.285],[.032,.035,.044],.016)
    }

    // A high dome and low broad cheeks give the head its soft pear shape.
    ball('head',[0,.945,.033],[.312,.269,.278],.028)
    ball('head',[0,.831,.034],[.335,.178,.267],.092)
    for(const s of [-1,1]) {
      ball('head',[s*.177,.844,.135],[.143,.141,.135],.073)
      const ear=S.ball([s*.252,1.102,-.061],[.134,.139,.105],coat,{hold:true})
      const hollow=S.ball([s*.268,1.099,.023],[.083,.089,.063],coat,{hold:true})
      S.join('cut',ear,[hollow],{tag:'head',k:.029,r:.016,res:.029})
      sweep('head',[[s*.265,.922,.105],[s*.315,.875,.101],[s*.343,.829,.086]],.052,.007,.03)
      sweep('head',[[s*.278,.844,.082],[s*.323,.803,.069],[s*.323,.768,.058]],.041,.007,.024)

      const arm=s>0?'armL':'armR', leg=s>0?'legL':'legR'
      // Leave clearance below the armpit so each paw moves independently.
      sweep(arm,[[s*.226,.59,0],[s*.348,.524,.058],[s*.405,.44,.112]],
        t=>.078+.014*sin(PI*t),0,.016)
      ball(arm,[s*.402,.421,.115],[.079,.086,.096],.016)
      ball(leg,[s*.161,.247,-.006],[.14,.206,.166],.065)
      ball(leg,[s*.157,.073,.021],[.121,.075,.137],.036)
      for(const i of [-1,0,1]) {
        ball(arm,[s*(.395+i*.049),.388-.014*i+.014*abs(i),.175-.028*i],
          [.039,.055,.045],.009)
        ball(leg,[s*(.157+i*.073),.058,.132-.017*abs(i)-.01*i],
          [.052,.058,.066],.008)
      }
    }
    // Swept cowlick, with two shorter locks curling over the forehead.
    sweep('head',[[-.063,1.178,.068],[-.013,1.224,.061],[.057,1.27,.045]],.05,.011,.021)
    sweep('head',[[-.066,1.179,.041],[-.047,1.229,.023],[-.041,1.272,.01]],.037,.006,.013)
    sweep('head',[[-.032,1.198,.092],[.042,1.218,.096],[.097,1.214,.093]],.035,.007,.012)
    sweep('head',[[-.044,1.185,.12],[0,1.195,.151],[.032,1.164,.194]],.031,.009,.011)
    ball('head',[0,.87,.287],[.126,.12,.101],.025)
    ball('head',[0,.959,.366],[.05,.032,.036],.009)

    function sampleSurface([X,y,z],n,ao) {
      const x=abs(X), head=y>.68
      const warp=B.n3(6*X,6*y,6*z)-.5
      // Fan the cheek strokes outward, then follow the fall of each arm.
      const flow=head? .48*(y-.95) : .66*(y-.54)*fade(.235,.34,x)
      const u=X+Math.sign(X)*flow*fade(.01,.19,x)+.019*warp+.008*sin(14*y+5*z)
      const brush=.53*strokes(B,2.42*u,2.35*y+.5*x,2.2*z+.32*y)
        +.27*strokes(B,3.9*u+warp*.055,3.8*y,3.5*z)+.058*warp
      const h=y+.12*brush
      const honey=head?fade(.695,1.21,h):fade(.07,.652,h)
      let c=mix([111,55,26],[177,101,45],honey)
      let roughness=.79, glow=0, grain=brush, shade=.935+.035*n[1]
      if(head) {
        const ear=hypot((x-.268)/.085,(y-1.099)/.091)
        if(ear<1.35) {
          const hollow=fade(-.067,-.042,z)*fade(.034,.003,z)
          c=mix(c,[104,47,22],hollow*fade(1.28,.8,ear))
          c=mix(c,[212,154,93],hollow*fade(.84,.73,ear+.15*brush))
        }
        if(z>.1) {
          const face=fade(.1,.184,z)
          const orbit=hypot((x-.154)/.078,(y-.98)/.087)
          c=mix(c,[117,50,20],.57*face*fade(1.55,.83,orbit))
          c=mix(c,[191,107,44],.79*face*fade(1.04,.53,orbit))
          const blush=hypot((x-.237)/.062,(y-.863)/.058)
          c=mix(c,[205,84,52],.86*face*fade(1.21,.41,blush+.27*brush))
          c=mix(c,[227,131,79],.38*face*fade(.68,.16,hypot((x-.232)/.054,(y-.885)/.037)))
          const lashes=face*fade(.019,.011,lid(x,y)+.55*abs(x-.157)**2)
          const brows=face*fade(.022,.012,brow(x,y)+.069*(x-.14))
          c=mix(c,[62,26,15],brows)
          c=mix(c,[34,14,10],lashes)
          grain*=1-max(brows,lashes)
          const muzzle=fade(.276,.301,z)*fade(1.025,.964,hypot(x/.127,(y-.87)/.121))
          c=mix(c,mix([154,93,48],[211,159,104],fade(.744,.944,y)),muzzle)
          grain*=1-.72*muzzle
          if(z>.32) {
            const nose=fade(.347,.359,z)*fade(1.08,.92,hypot(x/(.05+.29*(y-.96)),(y-.96)/.033))
            c=mix(c,[72,31,19],fade(.005,.001,x)*fade(.877,.889,y)*fade(.962,.929,y))
            const opening=fade(1.09,.89,mouth(x,y))
            const tongue=fade(1.16,.78,hypot(x/.022,(y-.816)/.014))
            c=mix(c,mix([53,15,12],[225,104,86],tongue),opening)
            c=mix(c,mix([41,16,12],[89,42,19],fade(.94,.985,y)),nose)
            c=mix(c,[251,193,139],nose*fade(1,.17,hypot((X+.014)/.016,(y-.973)/.007)))
            roughness-=.48*nose
          }
        }
      } else if(z>.08 && y>.18) {
        const edge=hypot(x/.211,(y-.436)/.218)+.18*brush
        const bib=fade(1.023,.969,edge)*fade(.1,.19,z)
        c=mix(c,mix([166,107,55],[207,156,99],fade(1.23,.63,edge)),bib)
        grain*=1-.52*bib
        const d=moon(X,y)
        const gold=fade(-.004,.003,d)
        c=mix(c,[138,67,21],.52*fade(-.018,0,d))
        const rim=mix([157,76,11],[215,133,25],fade(-.003,.019,d))
        c=mix(c,mix(rim,[231,162,49],fade(.015,.04,d)*fade(.33,.57,y)),gold)
        grain*=1-.84*gold
        glow=gold*fade(0,.024,d)
        roughness-=.32*gold
      } else if(z<-.223 && y<.5) {
        c=mix(c,[208,119,53],fade(-.23,-.29,z)*fade(.19,.414,h))
      }
      shade*=1-.28*fade(.54,.677,y)*fade(.74,.676,y)*fade(.34,.2,x)
      if(y<.117) c=mix(c,[148,75,32],.72*fade(.117,.068,y))
      const light=(shade+grain)*(.34+.66*ao)*(1-.23*fade(.105,0,y))
      return {color:c.map(a=>pow(min(1,a*light/255),2.2)),normal:n,
        roughness,metallic:0,emission:[.055*glow,.019*glow,.001*glow]}
    }

    let mesh
    if(exportOptions) {
      const bounds={min:[-.51,-.054,-.42],max:[.51,1.335,.46]}, resolution=.019
      const {sdf}=S.modelSource().field
      // Form the relief before simplification so the lip and moon retain their contours.
      const surface=(x,y,z)=>max(.018-y,sdf(x,y,z-relief(x,y,z)))
      const topology=K.model.fromSdf((x,y,z)=>{
        const d=surface(x,y,z)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:600000})
      mesh=K.model.fromSculpt(S,{name:'Nappaw',fur:false,resolution,bounds,
        topology,simplifyTopology:true,targetTriangles:exportOptions.targetTriangles??14000})
      finish(mesh,{sdf:surface},sampleSurface,()=>0)
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.64,0],dist:4,pitch:.13,yaw:.5}})
    for(const name in parts) parts[name].ids=tags[name]
    const duration=3.6
    function pose(t,dt,pup) {
      const phase=t*2*PI/duration
      pup.pose.head={rot:[2.4*sin(phase),1.2*cos(phase),1.7*sin(phase-.6)]}
      pup.pose.armL={rot:[1.5*sin(phase),0,2*cos(phase)]}
      pup.pose.armR={rot:[1.5*sin(phase),0,-2*cos(phase)]}
      pup.pose.tail={rot:[4*sin(phase+.3),3*cos(phase),0]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Keep just the seven puppet anchors and remap every frame to that order.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      return {...joint,parent:joint.parent===null?null:anchors.indexOf(joint.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    model.meshes[0].weights=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(model.joints.length!==7 || model.meshes[0].weights.some(row=>
      row.some(([i,w])=>i<0 || i>=7 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Nappaw skin')
    return model
  }
  return {id:'nappaw',name:'Nappaw',seed:42,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
