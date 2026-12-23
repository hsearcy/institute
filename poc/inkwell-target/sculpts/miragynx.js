const {fade,mix}=require('../sculpt-finish')
const {abs,min,max,hypot,sin,cos,PI,atan2}=Math
const bounds={min:[-.406,-.04,-.998],max:[.406,1.49,.78]}
const tailTip=s=>s>0?[.35,.257,-.879]:[.354,.146,-.623]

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
  const torso=points.findIndex(([x,y,z])=>abs(x)<.25 && y>.6 && y<.96 && abs(z)<.25)
  if(torso<0) throw new Error('Missing Miragynx torso')
  const main=root(torso)
  const kept=[]
  const index=points.map((p,i)=>root(i)===main ? kept.push(p)-1 : -1)
  if(kept.length<=points.length*.99) throw new Error('Detached Miragynx part')
  return {points:kept,triangles:faces.filter(f=>index[f[0]]>=0).map(f=>f.map(i=>index[i]))}
}

// The engraved lines are projected onto both flanks in the same coordinates.
const glyphs=[
  [[.229,.656],[.256,.706],[.33,.623],[.269,.545],[.205,.608],[.252,.661],[.287,.623],[.265,.598],[.247,.619]],
  [[.316,.545],[.27,.487],[.233,.527]],
  [[.227,.786],[.174,.727],[.19,.685],[.164,.655]],
  [[.148,.675],[.116,.64],[.147,.611],[.18,.641],[.148,.675]],
  [[.163,.805],[.067,.705],[-.074,.776],[-.136,.742],[-.17,.77]],
  [[.167,.733],[.078,.652],[-.059,.72],[-.107,.695]],
  [[.091,.606],[.058,.622]],[[.029,.637],[.001,.651]],[[-.025,.664],[-.047,.676]],
  [[-.102,.655],[-.171,.722],[-.276,.595],[-.234,.52],[-.24,.47]],
  [[-.163,.633],[-.183,.611],[-.163,.584],[-.128,.619],[-.167,.668],[-.23,.597],[-.177,.515],[-.189,.459]],
  [[-.287,.541],[-.265,.494],[-.275,.444]]
]
function spiral(z,y) {
  let edge=1
  for(const line of glyphs) for(let i=1;i<line.length;i++) {
    const [a,b]=line[i-1], [c,d]=line[i], u=c-a, v=d-b
    const t=max(0,min(1,((z-a)*u+(y-b)*v)/(u*u+v*v)))
    const width=.011*min(1,.5+i-1+t,.22+line.length-i-t)
    edge=min(edge,hypot(z-a-t*u,y-b-t*v)-width)
  }
  return fade(.002,-.002,edge)
}

// Downward rake toward the chest. Each sector opens into a V above the sunken band.
function collar(x,y,z) {
  const r=hypot(x,z-.394), h=y-.872+.343*(z-.394)-.18*(r-.2)
  const sector=PI/3, angle=abs(atan2(x,z-.394))%sector
  const notch=.014+.39*(r-.188)-r*min(angle,sector-angle)
  const wall=max(.199-r,r-.276,notch)
  const block=max(wall,abs(h)-.025,wall+abs(h)-.017)
  const band=max(.108-r,r-.211,abs(h+.009)-.014)
  return {block,band,wall,h,r}
}

// A tapered, hollow front rim around a raised crystal ridge.
function ear(x,y,z) {
  const t=(y-1.089)/.375
  const w=min(.047+.091*t,.1*(1-t))
  const u=x-.099-.022*t-.012*sin(PI*t)
  const h=z-.443+.083*t+.34*u
  const edge=abs(u)-w
  const face=.69*w-.37*abs(u)
  const inset=edge+.014
  const shell=max(-t*.375,edge,-h+.46*abs(u)-.79*w,h-face,min(-inset,h-.18*w))
  const jewel=max(inset,.25-t,h-.71*w+.74*abs(u),-h)
  return {d:min(shell,jewel),t,u,h,inset,w}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.64,.02])
    joint('head',[0,.976,.429],'body',.148)
    joint('tail',[0,.697,-.267],'body',.1)
    for(const s of [1,-1]) joint(s>0?'earL':'earR',[s*.112,1.127,.435],'head',.086)
    for(const s of [1,-1]) joint(s>0?'legFL':'legFR',[s*.101,.618,.27],'body',.169)
    for(const s of [1,-1]) joint(s>0?'legBL':'legBR',[s*.095,.625,-.18],'body',.165)

    const tips=[]
    function region(tag,s=1,k=.026) {
      const opt={tag,...S.grp(k),res:.022}
      const mirror=([x,y,z])=>[s*x,y,z]
      const mat=kind=>({r:[1,2,3,4],kind})
      const ball=(p,r,kind)=>S.ball(mirror(p),r,mat(kind),opt)
      const tube=(path,r,end,kind)=>S.tube(path.map(mirror),r,end,mat(kind),opt)
      function lock(r,a,b,c,kind='ivory') {
        tips.push({tip:mirror(c),base:mirror(b)})
        S.tube([a,b,c].map(mirror),t=>.006+(r-.006)*(1-t)*(1+1.08*t),0,mat(kind),{...opt,...S.grp(0)})
      }
      return {ball,tube,lock}
    }

    const trunk=region('body',1,.046)
    trunk.ball([0,.633,.195],[.119,.151,.226])
    trunk.ball([0,.664,-.003],[.101,.111,.232])
    trunk.ball([0,.646,-.172],[.133,.143,.169])
    trunk.ball([0,.636,.303],[.123,.182,.148])
    trunk.tube([[0,.678,.313],[0,.828,.375],[0,1.039,.432]],.136,.106,'neck')
    trunk.ball([0,.77,.355],[.155,.112,.174],'ivory')
    trunk.lock(.091,[0,.817,.43],[0,.719,.477],[0,.554,.506])
    trunk.lock(.057,[0,.85,.452],[0,.749,.506],[0,.639,.543])
    region('body').ball([0,.872,.394],.31,'gold').sd=(x,y,z)=>{
      const {band,block}=collar(x,y,z)
      return min(band,block)
    }

    const skull=region('head',1,.024)
    skull.ball([0,1.055,.466],[.145,.145,.149],'face')
    skull.tube([[0,1.044,.531],[0,.998,.593],[0,.97,.659]],.088,.045,'face')
    skull.ball([0,.944,.605],[.061,.039,.086],'face')
    const nose=region('head').ball([0,.971,.703],.034,'nose')
    nose.sd=(x,y,z)=>max(abs(x)-.024-.41*(y-.971),abs(y-.971)-.015,
      abs(z-.701)+.35*abs(x)+.27*abs(y-.971)-.02)

    for(const s of [1,-1]) {
      const side=s>0?'L':'R'
      const head=region('head',s,.015)
      head.ball([.035,.96,.636],[.043,.036,.057],'face')
      head.ball([.075,1.052,.566],[.049,.035,.035],'face')
      head.lock(.052,[.046,.98,.586],[.112,1,.522],[.17,1.015,.457],'face')
      head.lock(.037,[.08,1.021,.544],[.133,1.032,.503],[.164,1.048,.465],'face')
      const pinna=region('ear'+side,s)
      pinna.ball([.115,1.273,.407],.216,'ear').sd=(x,y,z)=>ear(s*x,y,z).d
      pinna.lock(.023,[.101,1.127,.467],[.119,1.169,.475],[.107,1.205,.476])
      pinna.lock(.017,[.124,1.139,.459],[.146,1.16,.455],[.158,1.19,.452])

      const mane=region('body',s)
      mane.lock(.039,[.027,.789,.487],[.055,.711,.518],[.035,.635,.517])
      mane.lock(.053,[.056,.831,.441],[.087,.728,.484],[.069,.596,.494])
      mane.lock(.056,[.101,.833,.393],[.142,.759,.414],[.153,.682,.39])
      mane.lock(.047,[.093,.798,.354],[.14,.764,.347],[.173,.728,.308])
      mane.lock(.055,[.084,.837,.337],[.12,.839,.277],[.17,.799,.219])
      mane.lock(.049,[.045,.856,.284],[.085,.829,.229],[.097,.787,.173])
      mane.lock(.043,[.022,.864,.311],[.038,.864,.245],[.013,.822,.189])

      const front='legF'+side, back='legB'+side
      const arm=region(front,s,.032)
      arm.ball([.101,.613,.266],[.073,.135,.103])
      arm.tube([[.098,.586,.266],[.111,.436,.242],[.1,.296,.263]],.066,.039)
      arm.tube([[.103,.343,.259],[.09,.157,.276],[.087,.071,.286]],.04,.03)
      const thigh=region(back,s,.033)
      thigh.ball([.091,.612,-.182],[.085,.15,.111])
      thigh.tube([[.091,.581,-.178],[.107,.453,-.174],[.119,.384,-.214]],.081,.051)
      thigh.tube([[.11,.428,-.19],[.126,.318,-.282],[.129,.271,-.324]],.056,.035)
      thigh.tube([[.129,.271,-.324],[.128,.154,-.319],[.126,.067,-.309]],.034,.029)
      for(const [tag,x,z] of [[front,.087,.301],[back,.126,-.294]]) {
        const foot=region(tag,s,.014)
        foot.ball([x,.04,z],[.051,.052,.057])
        foot.tube([[x,.104,z-.021],[x,.049,z+.011]],.032,.039)
        for(const i of [-1,0,1])
          region(tag,s).ball([x+i*.034,.029,z+.049-.009*abs(i)],[.021,.04,.036],'toe')
      }

      const tail=region('tail',s)
      const [x,y,z]=tailTip(s)
      const curve=s>0
        ? [[.068,.658,-.425],[.088,.6,-.511],[.115,.51,-.594],[.142,.398,-.653],
           [.169,.3,-.711],[.204,.236,-.759],[.251,.202,-.804],[.295,.198,-.842]]
        : [[.068,.637,-.39],[.085,.543,-.431],[.108,.408,-.471],[.131,.275,-.509],
           [.162,.183,-.548],[.198,.119,-.574],[.244,.09,-.597],[.293,.089,-.615]]
      tail.tube([[.032,.706,-.256],[.046,.689,-.339],...curve,
        [x-.017,y-.038,z+.004],[x,y,z-.014]],.03,.019,'tail')
      tail.lock(.029,curve.at(-1),[x-.017,y-.039,z],[x+.024,y+.027,z-.032],'tassel')
      tail.lock(.019,[x-.036,y-.045,z],[x-.033,y-.011,z+.015],[x-.038,y+.019,z+.02],'tassel')
      const bud=region('tail',s).ball([x,y+.053,z-.036],.106,'bud')
      bud.sd=(X,Y,Z)=>{
        const t=(Y-y+.014)/.15, u=abs(s*X-x+.028*t*t), v=abs(Z-z+.014+.058*t*t)
        const r=min(.015+.065*t,.073*(1-t))
        return max(-.15*t,u-r,v-r,.72*(u+v)-.88*r)
      }
    }

    let field,mesh
    function sampleSurface([X,y,z],n) {
      const x=abs(X), s=Math.sign(X)
      const {material,tag,distance}=field.surfaceAt(X,y,z)
      const {kind}=material
      const warp=B.n3(x*10,y*9,z*8)-.5
      const brush=B.n3(67*x+warp*2,16*y,48*z)-.5
      const gap=field.sdf(X+.039*n[0],y+.039*n[1],z+.039*n[2])-distance
      let light=(.789+.054*n[1]+.075*warp+.08*brush)*(1-.24*fade(.038,.003,gap))
      const ivory=[255,236,198], ink=[54,23,32], clay=[178,80,52]
      let c=mix([203,125,67],[249,193,112],fade(.01,.76,y+.09*warp)), metallic=0, roughness=.72, emission=[0,0,0]
      function gild(t) {
        c=mix([117,54,19],[252,184,62],t)
        metallic=.72
        roughness=.26
      }
      function gem(t,u) {
        const facet=u>.8*t-.51?.15:0
        const f=fade(.64,.06,t)*.8+facet+.28*fade(.11,.01,abs(u))
        c=mix([94,21,152],[222,123,233],min(1,f))
        c=mix(c,[255,224,113],fade(.38,.05,t))
        emission=[.094+.142*f,.012+.061*f,.246+.23*facet]
        roughness=.2
      }
      if(kind==='gold') {
        const {block,band,h,wall,r}=collar(x,y,z)
        const edge=max(fade(.011,.003,abs(wall+.01)),fade(.006,.001,abs(abs(h)-.017)))
        gild(block<band?.76+.23*n[1]:.16)
        if(block<band) c=mix(c,[255,240,146],.46*edge+.14*sin(42*r))
      } else if(kind==='ear') {
        const {t,h,u,inset,w}=ear(x,y,z)
        c=mix([175,94,45],[244,180,91],fade(.11,.58,t))
        if(t>.68 || h>0 && inset>0) gild(.89)
        if(h>0 && t>.17 && inset<.006) {
          c=[91,36,52]
          metallic=0
          if(inset<0 && t>.237) gem((t-.24)/.66,u/max(.01,w))
        }
      } else if(kind==='bud') {
        const [tx,ty,tz]=tailTip(s), t=(y-ty+.014)/.15
        gem(t,(x-tx+z-tz+.014+.086*t*t)/.046)
      } else if(tag==='tail') {
        c=mix(c,clay,fade(.207,.359,x))
        if(kind==='tassel') c=[185,89,53]
      } else if(kind==='ivory') {
        c=mix([225,175,126],ivory,fade(-.6,.46,n[1]+n[2]*.42+.32*brush))
      } else if(kind==='neck') {
        c=mix(c,ivory,fade(.005,-.01,x-.066-.21*(.97-y))*fade(.42,.48,z))
      } else if(kind==='nose') {
        c=mix([42,19,22],[101,57,33],fade(.1,.88,n[1]))
        roughness=.29
      } else if(tag==='head') {
        light*=.91
        const cheek=.989+.29*x+.004*brush
        c=mix(c,ivory,fade(.006,-.006,y-cheek))
        if(z>.548) {
          const line=.935+.006*fade(0,.044,x)+.021*fade(.658,.592,z)
          const lip=fade(.004,.0007,abs(y-line))*fade(.585,.611,z)
          const seam=fade(.004,.001,x)*fade(.93,.946,y)*fade(.667,.69,z)
          c=mix(c,ink,max(lip,seam))
          const diamond=x/.038+abs(y-1.142)/.05
          if(y>1.084) c=mix(c,clay,max(fade(.39,.3,diamond),fade(.54,.65,diamond)*fade(1.07,.96,diamond)))
        }
        if(z>.51 && y>1 && y<1.129) {
          const q=.83*(x-.073)-.56*(z-.597)
          const u=q/.049, v=(y-1.054-.015*u)/.022
          const d=max(hypot(u,v*.66+.49),hypot(u,v*.62-.51))
          const brow=hypot((q+.02)/.022,(y-1.105-.64*q+6*(q+.02)**2)/.008)
          c=mix(c,ivory,fade(1.18,.83,brow))
          const wing=max(abs(v-.49)-.29+.16*u,u-1.46,-u-.51)
          c=mix(c,ink,max(fade(1.19,1.045,d),fade(.26,.02,wing)))
          if(d<1.02) {
            const iris=hypot((q+.006)/.024,(y-1.055)/.022)
            const dot=fade(.009,.004,hypot(s*(q+.006)+.008,y-1.061))
            const pupil=fade(.53,.35,iris)
            c=mix([82,24,131],[225,124,241],fade(.3,-.62,v))
            c=mix(c,[250,169,41],fade(.93,.62,iris))
            c=mix(c,ink,pupil)
            c=mix(ink,c,fade(1,.89,d))
            c=mix(c,[255,255,240],dot)
            emission=[.033+.64*dot,.009+.6*dot,.058+.64*dot]
            light=1
            roughness=.18
          }
        }
      } else {
        if(tag==='body') {
          const belly=.549-.21*z-.54*x+.022*cos(12*z)
          c=mix(c,ivory,fade(.015,-.009,y-belly))
        }
        if(y>.42 && y<.81) {
          const a=spiral(z,y+.25*max(0,.09-x))
          c=mix(c,clay,a*fade(.063,.109,x))
        }
        if(y<.36 && y>.147) {
          const front=z>0, dx=x-(front?.094:.127), dz=z-(front?.271:-.318)
          const h=y-(front?.253:.181)-.93*abs(dx)+.39*dz
          const a=abs(h)-.011, b=abs(h+.036)-.008
          const diamond=abs(dx)+abs(h+.063)*.68
          const mark=front?abs(diamond-.016)-.006:1
          c=mix(c,clay,fade(.003,-.002,min(a,b,mark)))
        }
        if(kind==='toe') c=mix(c,[255,203,132],.63)
      }
      return {color:c.map(a=>max(0,min(1,a*light/255))**2.2),roughness,metallic,emission,normal:n}
    }

    if(options) {
      field=S.modelSource().field
      const resolution=.0115
      const raw=K.model.fromSdf((x,y,z)=>{
        const d=max(.003-y,field.sdf(x,y,z))
        return d<0?min(-.0004,d):max(.0004,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1700000})
      const reduced=K.procedural.geometry.simplifyQEM(connectedSurface(raw),{
        target:options.targetTriangles??14500,minNormal:.18,maxPairs:6200000})
      if(reduced.status!=='ok') throw new Error('Miragynx reduction failed: '+reduced.status)
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Miragynx',fur:false,resolution,bounds,topology})
      mesh.sampleSurface=sampleSurface
      // QEM returns immutable positions. Shape the contacts and fur on writable points.
      mesh.points=mesh.points.map(p=>[...p])
      for(const {tip,base} of tips) {
        const axis=K.V.norm(K.V.sub(tip,base))
        for(const p of mesh.points) {
          const t=fade(.035,.005,K.V.dist(p,tip))
          if(!t) continue
          const along=K.V.dot(K.V.sub(p,tip),axis)
          for(let i=0;i<3;i++) p[i]+=t*(axis[i]*.012+.65*(tip[i]+axis[i]*along-p[i]))
        }
      }
      const height=max(...mesh.points.map(p=>p[1]))
      for(const p of mesh.points) {
        p[1]+=fade(1.32,height,p[1])*(1.45-height)
        p[1]=max(0,p[1]-.009*fade(.06,.009,p[1]))
      }
    }

    function pose(t,dt,pup) {
      const a=t*2*PI/3, rise=.005*(1-cos(a))
      pup.pose.body={pos:[0,rise,0]}
      for(const leg of ['legFL','legFR','legBL','legBR']) pup.pose[leg]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.6*sin(a),5*sin(a),.86*sin(2*a)]}
      pup.pose.tail={rot:[3*sin(2*a),6*sin(a),2*sin(a)]}
      pup.pose.earL={rot:[0,0,-7*(.5-.5*cos(a))**25]}
      pup.pose.earR={rot:[0,0,6*(.5-.5*cos(a-.48))**24]}
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.725,0],dist:3.6,pitch:.1,yaw:.65}})
    for(const name in parts) parts[name].ids=tags[name]
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:3,pose}]})
    const names=Object.keys(parts)
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||anchors.length!==9) throw new Error('Missing Miragynx anchor')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:names.indexOf(parts[names[j]].parent)}))
    for(const clip of model.animations) for(const frame of clip.frames)
      frame.matrices=anchors.map(i=>frame.matrices[i])
    const rigid=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const weights=K.procedural.geometry.modelSkin.blend(mesh,rigid,weightZones,10)
    if(model.joints.length!==9 || weights.length!==mesh.points.length || weights.some(row=>
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6 ||
      row.some(([i,w])=>!Number.isInteger(i)||i<0||i>=9||!Number.isFinite(w)||w<0)))
      throw new Error('Invalid Miragynx skin')
    model.meshes[0].weights=weights
    return model
  }
  return {id:'miragynx',name:'Miragynx',seed:213,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
