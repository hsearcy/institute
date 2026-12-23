const {fade,mix}=require('../sculpt-finish')
const {abs,min,max,hypot,sin,cos,PI,atan2}=Math
const bounds={min:[-.52,-.042,-.985],max:[.52,1.58,1.12]}
const forward=[0,0,1], flank=[1,0,0], back=[0,0,-1]
const dot=(v,x,y,z)=>v[0]*x+v[1]*y+v[2]*z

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
  const torso=points.findIndex(([x,y,z])=>abs(x)<.4 && y>.6 && y<.96 && abs(z)<.25)
  if(torso<0) throw new Error('Missing Glaciadon torso')
  const main=root(torso)
  const kept=[]
  const index=points.map((p,i)=>root(i)===main ? kept.push(p)-1 : -1)
  if(kept.length<=points.length*.99) throw new Error('Detached Glaciadon part')
  return {points:kept,triangles:faces.filter(f=>index[f[0]]>=0).map(f=>f.map(i=>index[i]))}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.68,0])
    joint('head',[0,.97,.355],'body',.21)
    joint('tail',[0,.68,-.624],'body',.115)
    for(const s of [1,-1]) joint(s>0?'earL':'earR',[s*.19,1.047,.463],'head',.079)
    for(const s of [1,-1]) joint(s>0?'legFL':'legFR',[s*.205,.6,.207],'body',.22)
    for(const s of [1,-1]) joint(s>0?'legBL':'legBR',[s*.2,.58,-.404],'body',.21)

    const V=K.V, tips=[]
    function region(tag,s=1,k=.044) {
      const opt={tag,...S.grp(k),res:.04}
      const mirror=([x,y,z])=>[s*x,y,z]
      const mat=(kind='coat')=>({r:[1,2,3,4],kind})
      const ball=(p,r,kind)=>S.ball(mirror(p),r,mat(kind),opt)
      const tube=(path,r,end,kind)=>S.tube(path.map(mirror),r,end,mat(kind),opt)

      // The same longitudinal frame drives the silhouette and the painted facets.
      function blade(kind,root,tip,width,depth,normal=forward,bow=0) {
        const a=mirror(root), b=mirror(tip), len=V.dist(a,b)
        const v=V.norm(V.sub(b,a)), u=V.norm(V.cross(v,mirror(normal))), w=V.cross(u,v)
        const fur=kind==='snow'||kind==='coat', shoulder=fur?.39:.56
        const m=mat(kind)
        m.local=(x,y,z)=>{
          x-=a[0]; y-=a[1]; z-=a[2]
          const t=dot(v,x,y,z)/len
          const r=min((fur?.65:.1)+(fur?.35:.9)*t/shoulder,(1-t)/(1-shoulder))
          return [dot(u,x,y,z)/width,(dot(w,x,y,z)-4*bow*t*(1-t))/depth,t,r]
        }
        const solid=S.ball(mix(a,b,.5),hypot(len/2,max(width,depth+abs(bow)))+.02,m,{tag,res:.041})
        solid.sd=(x,y,z)=>{
          const [i,j,t,r]=m.local(x,y,z), l=abs(i), h=abs(j)
          return max(-t*len,(t-1)*len,(l+.29*h-r)*width,(h+.52*l-r)*depth)
        }
        tips.push({tip:b,base:a})
      }
      return {ball,tube,blade}
    }

    const body=region('body',1,.082)
    body.ball([0,.673,-.105],[.297,.326,.516])
    body.ball([0,.74,.186],[.32,.412,.319])
    body.ball([0,.661,-.384],[.292,.316,.293])
    body.ball([0,.879,.065],[.34,.363,.452],'snow')
    body.ball([0,.806,-.271],[.307,.258,.391],'snow')
    body.ball([0,.743,-.467],[.29,.2,.22],'snow')
    body.blade('snow',[0,.918,.39],[0,.387,.433],.176,.099,forward,.037)

    // Alpine ridge and descending row of keystones.
    for(const [z,y,h,w,d] of [[.09,1.035,1.542,.147,.165],[-.09,.983,1.36,.118,.132],[-.232,.907,1.2,.092,.108]]) {
      body.blade('ice',[0,y,z],[0,h,z-.017],w,d)
      body.blade('rock',[0,y-.08,z+.08],[0,h-.106,z+.094],w*.97,d*.74)
      body.blade('rock',[0,y-.073,z-.064],[0,h-.135,z-.106],w*.93,d*.66)
    }
    for(const [z,y,w] of [[-.315,1.189,.096],[-.422,1.112,.087],[-.529,1.043,.079],[-.613,.953,.067],[-.674,.854,.05]])
      body.blade('rock',[0,y-.186,z-.043],[0,y,z+.034],w,.117,back,.023)

    const head=region('head',1,.037)
    head.ball([0,1.016,.434],[.239,.271,.238],'snow')
    head.ball([0,.987,.535],[.207,.206,.179])
    head.ball([0,.866,.515],[.187,.184,.141],'snow')
    head.tube([[0,.982,.637],[0,.866,.717],[0,.743,.757],[0,.525,.798],
      [0,.321,.836],[0,.247,.823],[0,.198,.784],[0,.176,.716],[0,.207,.677]],
      t=>.111-.078*t+.004*sin(PI*t)+.003*cos(t*PI*22),0,'trunk')
    head.blade('rock',[0,.907,.777],[0,1.254,.59],.133,.089)
    head.blade('ice',[0,1.081,.699],[0,1.339,.63],.079,.083)
    head.blade('ice',[0,1.039,.765],[0,1.144,.755],.034,.043)

    const tail=region('tail')
    tail.tube([[0,.715,-.586],[0,.632,-.681],[0,.445,-.729],[0,.337,-.778],[0,.259,-.835]],.044,.024,'rock')
    for(const [y,z] of [[.66,-.67],[.584,-.697],[.506,-.716],[.432,-.735],[.362,-.767]])
      tail.blade('rock',[0,y+.069,z+.027],[0,y-.079,z-.039],.042,.048,back)
    tail.blade('ice',[0,.387,-.756],[0,.115,-.916],.077,.085,back)

    for(const s of [1,-1]) {
      const side=s>0?'L':'R', mane=region('body',s), face=region('head',s)
      const ear=region('ear'+side,s)
      ear.ball([.237,1.031,.47],[.086,.101,.069],'ear')
      ear.blade('ear',[.145,1.034,.508],[.35,1.039,.441],.09,.068,forward,.033)
      ear.blade('ear',[.214,1.102,.474],[.274,.92,.482],.071,.049,forward,.023)
      face.ball([.115,1.015,.662],[.071,.049,.047])
      face.blade('rock',[.018,.975,.722],[.205,1.229,.533],.079,.058,forward,.018)
      face.blade('rock',[.078,1.028,.681],[.235,1.169,.526],.052,.052,forward,.018)
      face.blade('snow',[.042,1.024,.714],[.211,1.114,.625],.035,.038,forward,.024)
      face.blade('snow',[.111,1.068,.667],[.176,1.154,.622],.03,.028,forward,.017)
      face.blade('snow',[.127,1.002,.592],[.214,.82,.606],.072,.063,forward,.033)
      face.blade('snow',[.121,.927,.619],[.109,.744,.662],.058,.052,forward,.018)
      face.blade('snow',[.169,.99,.512],[.18,.72,.524],.079,.066,flank,.042)
      face.blade('snow',[.164,.984,.551],[.203,.764,.567],.053,.053,forward,.047)
      face.blade('snow',[.05,1.164,.449],[.16,1.202,.263],.078,.074,[0,1,0],.031)

      const tusk=[[.13,.868,.617],[.158,.747,.668],[.197,.645,.747],[.242,.571,.826],
        [.303,.548,.92],[.361,.582,.996],[.39,.664,1.036],[.386,.76,1.034],[.351,.842,1.012],[.309,.899,.973]]
      face.tube(tusk,t=>.056-.012*t-.035*t**5,0,'tusk')
      tips.push({tip:[s*.309,.899,.973],base:[s*.351,.842,1.012],reach:.023})
      const band=face.ball([.184,.68,.721],.097,'band')
      band.sd=(X,y,z)=>{
        const i=s*X-.184,j=y-.68,l=z-.721,h=.309*i-.796*j+.52*l
        const edge=hypot(.932*i+.362*j,-.188*i+.485*j+.854*l)-.067
        return max(edge,abs(h)-.036,edge+abs(h)-.029)
      }

      for(const [z,y,h,x,w] of [[.115,1.014,1.441,.125,.082],[-.077,.95,1.331,.111,.077],[-.222,.901,1.166,.087,.066]]) {
        mane.blade('ice',[x*.58,y,z],[x,h,z-.019],w,.104)
        mane.blade('rock',[x,y-.068,z],[x+.072,h-.116,z-.045],w*1.18,.107,flank)
      }
      mane.blade('rock',[.093,.98,.218],[.181,1.338,.246],.087,.097,flank)
      // Two overlapping rows of snow locks, with darker tips below the cape.
      for(const [z,y,end,x,w] of [[.401,1.094,.666,.286,.104],[.284,1.116,.603,.328,.132],
        [.135,1.101,.728,.352,.124],[-.005,1.051,.702,.331,.113],[-.161,.986,.739,.314,.112],
        [-.3,.943,.674,.332,.109],[-.43,.914,.615,.311,.118],[-.545,.844,.561,.236,.106]]) {
        mane.blade('snow',[x*.67,y,z],[x,end,z-.105],w,.081,flank,.059)
        mane.blade('snow',[x*.59,y+.024,z+.035],[x+.031,end+.091,z-.006],w*.7,.068,flank,.065)
        mane.blade('coat',[x*.74,end+.08,z],[x-.021,end-.132,z-.085],w*.82,.061,flank,.044)
      }
      for(const [x,y,z,w] of [[.235,1.15,.061,.067],[.242,1.08,-.078,.061],[.224,1.024,-.22,.058],
        [.188,.982,-.347,.046],[.158,.948,-.47,.038],[.124,.883,-.566,.03]])
        mane.blade('rock',[x-.045,y+.072,z+.044],[x+.056,y-.092,z-.092],w,w+.006,[1,1,-.6],.022)
      mane.blade('snow',[.13,.913,-.518],[.155,.574,-.683],.115,.069,back,.04)
      mane.blade('snow',[.169,.94,-.446],[.247,.545,-.59],.097,.064,back,.052)
      mane.blade('snow',[.133,.849,.384],[.148,.454,.415],.095,.078,forward,.079)
      mane.blade('snow',[.216,1.02,.333],[.324,.708,.346],.088,.068,flank,.066)
      mane.blade('snow',[.177,.918,.363],[.249,.578,.374],.093,.082,forward,.064)
      mane.blade('coat',[.11,.529,-.092],[.157,.288,-.151],.132,.067,flank,.046)

      for(const front of [true,false]) {
        const leg=region((front?'legF':'legB')+side,s,.039)
        const x=front?.205:.2,z=front?.207:-.404
        leg.ball([x,.51,z],[.144,.238,.165])
        leg.tube([[x,.525,z],[x,.31,z-.016],[x,.108,z]],.139,.088)
        leg.ball([x,.053,z+.024],[.112,.102,.136])
        for(const i of [-1,0,1])
          region((front?'legF':'legB')+side,s).ball([x+.068*i,.019,z+.135-.024*abs(i)],[.037,.048,.044],'toe')
        leg.blade('coat',[x+.066,.609,z-.061],[x+.123,.302,z-.111],.094,.065,flank,.039)
        leg.blade('coat',[x+.065,.535,z+.033],[x+.137,.341,z+.06],.072,.064,flank,.037)
        if(front) {
          const cuff=leg.ball([x,.194,z-.012],.164,'strap')
          cuff.sd=(X,y,Z)=>{
            const r=hypot(s*X-x,Z-z+.012)-.121,h=abs(y-.194)-.046
            return max(r,h,r+h+.012)
          }
          leg.blade('rock',[x,.094,z+.089],[x,.327,z+.11],.105,.065)
          leg.blade('rock',[x,.138,z+.137],[x,.314,z+.127],.074,.051)
        } else {
          leg.blade('rock',[x+.078,.218,z+.01],[x+.135,.421,z+.081],.084,.052,flank)
          leg.blade('rock',[x+.105,.273,z+.03],[x+.152,.423,z+.09],.058,.045,flank)
        }
      }
    }

    let field,mesh
    function sampleSurface([X,y,z],n) {
      const x=abs(X)
      const {material,distance}=field.surfaceAt(X,y,z)
      const {kind,local}=material
      const warp=B.n3(11*x,9*y,10*z)-.5
      const brush=B.n3(80*x+warp*2,17*y,69*z+warp*3)-.5
      const gap=field.sdf(X+.045*n[0],y+.045*n[1],z+.045*n[2])-distance
      const high=fade(-.83,.83,n[1]+.25*n[2]+.21*warp)
      let light=(.87+.09*high+.09*brush)*(1-.29*fade(.041,.001,gap))
      let c=mix([38,55,83],[78,108,145],high),roughness=.76,metallic=0,emission=[0,0,0]
      const [u,v,t,r]=local?local(X,y,z):[0,0,0,1]
      const side=u/max(.13,r), ridge=fade(.13,.015,abs(side))
      const bevel=fade(.6,.81,abs(side))
      if(local) light+=.08*ridge-.13*bevel+.045*Math.sign(X*u)
      if(kind==='snow') {
        c=mix([143,167,197],[243,249,255],.32+.51*high+.17*t)
        light+=.006+.14*brush-.116*bevel-.11*fade(.25,.03,t)
        if(local) light+=.04*cos(17*side+4*warp+2*t)-.055*abs(side)
      }
      if(kind==='ear') {
        const d=hypot((x-.251)/.063,(y-1.023+.2*(x-.251))/.08)
        c=mix([32,46,68],[105,130,155],fade(.65,1,d))
      }
      if(kind==='rock'||kind==='strap'||kind==='toe'||kind==='band') {
        c=mix([34,40,53],[90,102,119],.55*high+.18*t+.18*(v>0)+.09*warp)
        roughness=.43
        metallic=.31
        if(local) light+=.19*ridge-.19*bevel+.095*Math.sign(X*u)
        if(kind==='toe') c=mix([61,67,78],[130,134,140],high)
        if(kind==='strap'||kind==='band') {
          const h=kind==='strap'?abs(y-.194)/.046:abs(.309*(x-.184)-.796*(y-.68)+.52*(z-.721))/.036
          light+=.31*fade(.26,.03,abs(h-.62))-.41*fade(.69,1,h)
          metallic=.55
        }
      }
      if(kind==='ice'||kind==='tusk') {
        const tusk=kind==='tusk'
        const a=atan2(n[1]+n[2]*.4,n[0]*Math.sign(X))
        const f=tusk?cos(7*a):side
        const glint=tusk?fade(.71,1,f):max(ridge,fade(.08,.006,abs(abs(side)-.735)))
        const value=min(1,.13+.2*high+.26*(f>0)+.18*t+.29*glint+.12*fade(.06,.014,abs(abs(side)-.48+.17*t)))
        c=mix([9,94,136],[137,237,248],value)
        c=mix(c,[218,255,255],.6*glint)
        const frost=tusk?fade(.746,.922,z):1
        c=mix(mix([137,122,106],[236,224,194],high),c,frost)
        emission=[.008,.084,.116].map(q=>q*frost*(.46+value))
        light+=.012
        roughness=.24
      }
      if(kind==='trunk') {
        const h=y+.029*abs(sin(25*x))-.4*max(0,.28-y)
        const q=(h-.19)*14.5
        const edge=abs(q-Math.round(q))
        light+=.105*fade(.18,.05,abs(edge-.158))-.56*fade(.12,.039,edge)-.084-.06*fade(.021,.003,abs(x-.056))
      }
      if(x<.203&&z>.598&&y>.94&&y<1.105) {
        const i=(.81*(x-.115)-.587*(z-.703))/.045, j=(y-1.011-.019*i)/.02
        const d=max(hypot(i,j*.85-.15),hypot(i,j*.64+.36))
        const glass=fade(1.02,.84,d),iris=hypot(i*1.64,j+.67*i)
        const shine=fade(.25,.088,hypot(i+.29,j-.37))
        const glow=glass*fade(1.37,.91,iris)
        c=mix(c,[13,20,37],fade(1.64,1.09,d))
        c=mix(c,mix([255,155,17],[255,244,128],fade(.67,-.68,j)),glow)
        c=mix(c,[255,255,255],shine)
        emission=[.38*glow+shine,.138*glow+shine,.012*glow+shine]
        roughness-=.33*glass
      }
      return {color:c.map(a=>max(0,min(1,a*light/255))**2.2),roughness,metallic,emission,normal:n}
    }

    if(options) {
      field=S.modelSource().field
      const resolution=.016
      const raw=K.model.fromSdf((x,y,z)=>{
        let d=field.sdf(x,y,z)
        // Close subcell gaps between the overlapping locks.
        if(abs(d)<.022) {
          const h=resolution*1.12
          d=(3*d+field.sdf(x-h,y,z)+field.sdf(x+h,y,z)+field.sdf(x,y-h,z)+field.sdf(x,y+h,z)
            +field.sdf(x,y,z-h)+field.sdf(x,y,z+h))/9
        }
        d=max(.003-y,d)
        return d<0?min(-.0004,d):max(.0004,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1400000})
      const reduced=K.procedural.geometry.simplifyQEM(connectedSurface(raw),{
        target:options.targetTriangles??15000,minNormal:.45,maxPairs:7800000})
      if(reduced.status!=='ok'||reduced.triangles.length!==15000) throw new Error('Glaciadon reduction failed: '+reduced.status)
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Glaciadon',fur:false,resolution,bounds,topology})
      mesh.sampleSurface=sampleSurface
      // QEM returns immutable positions. Shape the contacts and fur on writable points.
      mesh.points=mesh.points.map(p=>[...p])
      for(const {tip,base,reach=.012} of tips) {
        const axis=K.V.norm(K.V.sub(tip,base))
        for(const p of mesh.points) {
          const t=fade(.017+1.6*reach,.005,K.V.dist(p,tip))
          if(!t) continue
          const along=K.V.dot(K.V.sub(p,tip),axis)
          for(let i=0;i<3;i++) p[i]+=t*(axis[i]*reach+.65*(tip[i]+axis[i]*along-p[i]))
        }
      }
      const height=max(...mesh.points.map(p=>p[1]))
      for(const p of mesh.points) {
        p[1]+=fade(1.44,height,p[1])*(1.51-height)
        p[1]=max(0,p[1]-.009*fade(.06,.009,p[1]))
      }
    }

    function pose(t,dt,pup) {
      const a=t*2*PI/4.8, rise=.005*(1-cos(a))
      pup.pose.body={pos:[0,rise,0]}
      for(const leg of ['legFL','legFR','legBL','legBR']) pup.pose[leg]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.6*sin(a),2.7*sin(a),.86*sin(2*a)]}
      pup.pose.tail={rot:[3*sin(2*a),5*sin(a),8*sin(a)]}
      pup.pose.earL={rot:[0,0,-7*(.5-.5*cos(a))**25]}
      pup.pose.earR={rot:[0,0,6*(.5-.5*cos(a-.48))**24]}
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.725,0],dist:3.6,pitch:.1,yaw:.65}})
    for(const name in parts) parts[name].ids=tags[name]
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:4.8,pose}]})
    const names=Object.keys(parts)
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||anchors.length!==9) throw new Error('Missing Glaciadon anchor')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:names.indexOf(parts[names[j]].parent)}))
    for(const clip of model.animations) for(const frame of clip.frames)
      frame.matrices=anchors.map(i=>frame.matrices[i])
    const rigid=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const weights=K.procedural.geometry.modelSkin.blend(mesh,rigid,weightZones,10).map((row,i)=>{
      // Keep the soles rigid so no part of the breath cycle lifts a foot.
      if(mesh.points[i][1]<.14 && mesh.partTags[i].startsWith('leg')) return rigid[i]
      return row.filter(([,w])=>w!==0)
    })
    const rig=['body','head','tail','earL','earR','legFL','legFR','legBL','legBR']
    if(model.joints.length!==9 || rig.some((name,i)=>model.joints[i].name!==name) || weights.length!==mesh.points.length || weights.some(row=>
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6 ||
      row.some(([i,w])=>!Number.isInteger(i)||i<0||i>=9||!Number.isFinite(w)||w<0)))
      throw new Error('Invalid Glaciadon skin')
    model.meshes[0].weights=weights
    return model
  }
  return {id:'glaciadon',name:'Glaciadon',seed:317,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
