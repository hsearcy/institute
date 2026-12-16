const {fade,mix,finish,strokes}=require('./starter-finish')
const guardianEye=require('./guardian-eye')
const {abs,min,max,hypot,sin,cos,PI,sign}=Math

// Discard isolated grid samples at the very ends of the coat.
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
  if(size<points.length*.99) throw new Error('Detached Grumbear part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

const moon=(x,y)=>min(.16-hypot(x,y-.608),hypot(x-.075,y-.673)-.128)
const frown=(x,y)=>hypot(max(0,x-.069),y-1.001+8.55*x*x)
const lid=x=>1.098+.44*(x-.082)+.75*(x-.105)**2
const socket=(x,y)=>hypot((x-.105)/.072,(y-1.114)/.055)

function relief(X,y,z) {
  if(z<.14) return 0
  if(y<.82) {
    const d=moon(X,y)
    return fade(.2,.28,z)*(.021*fade(-.005,.012,d)+.022*fade(.002,.054,d))
  }
  const x=abs(X)
  const orbit=fade(1.48,.84,socket(x,y))
  return fade(.18,.255,z)*orbit*(-.017+.018*fade(1,.26,socket(x,y)))
    -.012*fade(.017,.002,frown(x,y))*fade(.345,.385,z)
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const V=K.V
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[], tips=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={parent,pivot,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.54,0])
    joint('head',[0,.914,.061],.25)
    joint('tail',[0,.375,-.269],.103)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.327,.802,.005],.193)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.19,.318,-.014],.19)

    let group=0
    const coat=(kind,local)=>({r:[1,2,3,4],kind,local})
    function region(tag,s=1,k=.03) {
      const mirror=([x,y,z])=>[s*x,y,z]
      const opts={tag,g:++group,res:.027,k}
      const ball=(p,r,kind)=>S.ball(mirror(p),r,coat(kind),opts)
      const tube=(path,r,end,kind)=>S.tube(path.map(mirror),r,end,coat(kind),opts)

      // A bowed, flattened lock. The local axes also direct the brush along the fur.
      function lock(kind,start,end,w,h,normal=[0,0,1],bow=.023) {
        const a=mirror(start), b=mirror(end), len=V.dist(a,b)
        const U=V.norm(V.sub(b,a)), L=V.norm(V.cross(mirror(normal),U)), N=V.cross(U,L)
        const arch=t=>4*bow*t*(1-t)
        const span=t=>.119+(.641+1.65*t)*(1-t)
        function distance(u,v,z) {
          const t=max(0,min(1,.5+u/len)), x=v/w, y=(z-arch(t))/h
          return max(abs(u)-len/2,(Math.sqrt(x*x+y*y+.36*abs(x*y))-span(t))*min(w,h))
        }
        function sample(res,emit) {
          const steps=Math.ceil(len/res)
          for(let i=0;i<=steps;i++) {
            const t=i/steps
            for(let j=0;j<14;j++) {
              const r=j*PI/7
              emit(len*(t-.5),w*span(t)*cos(r),arch(t)+h*span(t)*sin(r))
            }
          }
        }
        const local=p=>[V.dot(V.sub(p,a),U)/len,V.dot(V.sub(p,a),L)/w]
        S.solid(mix(a,b,.5),hypot(len*.5,w,h+abs(bow)),distance,sample,coat(kind,local),
          {...opts,ax:[U,L,N],g:++group,k:0})
        tips.push({b,U,tag,reach:kind==='ruff'?.035:.021})
      }
      function claw(path,r,foot=false) {
        const pts=path.map(mirror), b=pts.at(-1)
        S.tube(pts,t=>.009+(r-.009)*(1-t)*(1+.62*t),0,coat('claw'),{...opts,g:++group,k:0})
        tips.push({b,U:V.norm(V.sub(b,pts.at(-2))),tag,reach:foot?.01:.018})
      }
      return {ball,tube,lock,claw}
    }

    const trunk=region('body',1,.082)
    trunk.ball([0,.522,-.015],[.347,.345,.305])
    trunk.ball([0,.749,-.038],[.327,.292,.263])
    trunk.ball([0,.563,.15],[.291,.325,.206])
    const tail=region('tail',1,.014)
    tail.ball([0,.376,-.348],[.113,.114,.115])
    for(let i=0;i<10;i++) {
      const a=i*PI/5
      tail.ball([.085*cos(a),.376+.084*sin(a),-.375],[.033,.036,.054])
    }

    const mantle=region('body',1,.045), back=[0,0,-1]
    mantle.ball([0,.874,-.057],[.4,.164,.265],'ruff')
    mantle.lock('ruff',[0,.977,-.198],[0,.61,-.345],.137,.092,back,.038)
    mantle.lock('ruff',[0,1.019,-.225],[0,.806,-.395],.108,.065,back)
    trunk.lock('cream',[0,.892,.184],[0,.798,.302],.069,.039)
    const head=region('head',1,.064)
    head.ball([0,1.101,.066],[.277,.224,.259])
    head.ball([0,1.016,.081],[.297,.15,.239])
    head.lock('fur',[0,1.21,-.087],[0,1.012,-.301],.095,.075,back)
    head.lock('fur',[-.053,1.279,.092],[.048,1.444,.004],.055,.048,[-1,.2,0],.02)
    head.lock('fur',[-.041,1.279,.058],[-.102,1.394,.038],.034,.037)
    head.lock('fur',[.002,1.291,.052],[.145,1.396,-.054],.055,.044,[0,1,0])
    head.lock('fur',[-.033,1.314,.106],[.011,1.211,.271],.052,.039,[0,1,0])
    region('head').ball([0,1.002,.319],[.122,.105,.106],'muzzle')
    region('head').ball([0,1.078,.399],[.054,.034,.04],'nose')

    for(const s of [-1,1]) {
      const side=s>0?'L':'R'
      const skull=region('head',s,.023)
      const ear=S.ball([s*.213,1.246,-.022],[.113,.119,.094],coat('ear'),{hold:true})
      const cup=S.ball([s*.227,1.244,.056],[.071,.076,.063],coat('ear'),{hold:true})
      S.join('cut',ear,[cup],{tag:'head',g:++group,k:0,r:.016,res:.027})
      skull.ball([.158,1.019,.192],[.131,.115,.11])
      skull.lock('fur',[.205,1.157,.103],[.337,1.09,.05],.065,.053,[1,0,0])
      skull.lock('fur',[.213,1.101,.135],[.339,1.017,.057],.069,.06,[1,0,0])
      skull.lock('fur',[.22,1.057,.194],[.291,.949,.204],.051,.044,[1,0,1])
      skull.lock('fur',[.158,1.039,.235],[.21,.92,.227],.055,.044)
      skull.lock('fur',[.132,1.188,-.07],[.299,1.058,-.249],.073,.051,back)
      skull.lock('fur',[.071,1.168,-.12],[.153,.995,-.29],.086,.064,back)
      skull.lock('fur',[.204,1.112,.007],[.257,1.01,-.184],.076,.05,[1,0,0])
      skull.lock('fur',[.072,1.176,-.107],[.136,1.11,-.311],.07,.052,back)
      const brow=region('head',s,.01)
      brow.tube([[.04,1.115,.314],[.081,1.132,.312],[.14,1.166,.286],[.163,1.18,.261]],.018,.031,'brow')
      brow.tube([[.08,1.14,.309],[.143,1.202,.26]],.021,.015,'brow')

      // Short upper fringe over long shoulder points and a double row down the back.
      const cape=region('body',s)
      cape.lock('cream',[.021,.886,.211],[.115,.817,.264],.045,.035)
      cape.lock('fur',[.058,.913,.197],[.174,.84,.24],.046,.036)
      cape.lock('ruff',[.143,.923,.183],[.198,.736,.254],.072,.042)
      cape.lock('ruff',[.122,.935,.151],[.305,.689,.205],.095,.066,[.35,0,1])
      cape.lock('ruff',[.215,.915,.101],[.428,.761,.153],.093,.063,[.4,.3,1])
      cape.lock('ruff',[.237,.904,.018],[.495,.846,.024],.092,.073,[0,1,0])
      cape.lock('ruff',[.178,.942,-.013],[.421,.992,-.012],.087,.055,[0,1,0])
      cape.lock('ruff',[.285,.864,.009],[.46,.777,.073],.074,.056,[1,.2,.3])
      cape.lock('ruff',[.212,.895,-.117],[.46,.755,-.152],.106,.07,[.6,0,-1])
      cape.lock('ruff',[.136,.931,-.175],[.326,.717,-.25],.112,.079,back)
      cape.lock('ruff',[.056,.941,-.199],[.183,.668,-.334],.105,.079,back)
      cape.lock('ruff',[.083,.993,-.205],[.241,.842,-.326],.088,.062,back)
      cape.lock('ruff',[.19,.996,-.134],[.375,.895,-.239],.091,.064,back)

      // Leave room for CreatureActor to rotate the forearms inward.
      const arm=region('arm'+side,s,.044)
      arm.tube([[.34,.788,0],[.421,.666,.033],[.473,.546,.117]],.145,.132)
      arm.ball([.479,.501,.131],[.141,.171,.157])
      arm.lock('fur',[.48,.67,.06],[.609,.582,.07],.084,.052,[1,.55,0])
      const leg=region('leg'+side,s,.049)
      leg.ball([.209,.273,-.022],[.177,.228,.201])
      leg.ball([.221,.075,.023],[.155,.098,.177])
      for(let i=-1;i<=1;i++) {
        const digit=region('arm'+side,s,.009)
        const x=.479+.085*i, y=.417-.022*i+.016*i*i, z=.215-.043*i-.024*i*i
        digit.ball([x,y,z],[.061,.083,.078])
        digit.claw([[x,y-.019,z+.045],[x-.002,y-.058,z+.083],
          [x-.018,y-.094,z+.091],[x-.053,y-.127,z+.074]],.041)
        const toe=region('leg'+side,s,.008)
        const tx=.221+.092*i, tz=.147-.016*i*i-.014*i
        toe.ball([tx,.062,tz],[.063,.075,.089])
        toe.claw([[tx,.06,tz+.058],[tx+.004,.043,tz+.088],[tx+.009,.013,tz+.109]],.031,true)
      }
    }

    let mesh,field
    function sampleSurface(p,n,ao) {
      const [X,y,z]=p, x=abs(X)
      const {tag,material}=field.surfaceAt(X,y,z-relief(X,y,z))
      const {kind,local}=material
      const face=tag==='head', warp=B.n3(7*X,6*y,7*z)-.5
      const flow=face?.55*(y-1.12):.46*(y-.56)*fade(.26,.4,x)
      const u=X+sign(X)*flow*fade(.02,.21,x)+.016*sin(15*y+7*z)+.024*warp
      const [t,v]=local?local(p):[0,0]
      const brush=local ? .8*strokes(B,v*.19+.025*warp,t*.38,z)+.07*warp :
        .72*strokes(B,1.72*u,2.3*y+.52*x,1.8*z+.46*y)+.31*strokes(B,3.7*u,3.1*y,3.6*z)+.076*warp
      const h=y+.16*brush
      const honey=face?fade(.867,1.3,h):tag==='tail'?fade(.259,.465,h):fade(.06,.705,h)
      let c=mix([116,56,23],[165,90,37],honey)
      let roughness=.78, glow=0, grain=brush, shade=.935+.05*n[1]
      if(local) {
        const strand=cos(24*v+5*t+4*warp)
        shade+=.061*fade(.4,.04,abs(v))-.12*fade(.47,.95,abs(v))
        grain+=.054*fade(.68,1,strand)*fade(.1,.38,t)
      }
      if(kind==='cream') {
        c=mix([171,111,58],[224,172,111],fade(0,.88,t))
      } else if(kind==='ruff'||kind==='brow') {
        const light=.28+.34*n[1]+.25*t+.1*n[2]+1.12*brush
        c=mix([53,26,16],[105,55,34],fade(-.19,1,light))
        grain*=.83
        roughness=.94
      } else if(kind==='claw'||kind==='nose') {
        const light=fade(-.44,.91,n[1]+.1*n[2])
        c=mix([30,15,12],[86,45,29],light)
        grain=0
        roughness=.36
        if(kind==='nose') {
          c=mix(c,[28,12,9],fade(1.2,.42,hypot((x-.033)/.012,(y-1.078)/.008)))
          c=mix(c,[255,196,135],fade(1,.28,hypot((X+.013)/.019,(y-1.094)/.006)))
        }
      } else if(face) {
        if(kind==='ear') {
          const r=hypot((x-.227)/.073,(y-1.244)/.08)
          const inside=fade(-.031,-.003,z)
          c=mix(c,[85,37,17],inside*fade(1.3,.88,r))
          c=mix(c,[219,161,100],inside*fade(.89,.73,r+brush*.2))
        }
        if(z>.164) {
          const d=socket(x,y), line=y-lid(x)
          c=mix(c,[98,40,15],.8*fade(1.46,.94,d))
          c=mix(c,[74,31,14],.68*fade(.007,0,abs(x-.018+.24*(y-1.174)))*fade(1.206,1.139,y)*fade(1.12,1.14,y))
          if(d<1.06 && line<.012) {
            const eye=guardianEye(sign(X)*(x-.094)/.062,(y-1.107)/.053,[168,65,2],[239,145,17],fade,mix,true)
            const edge=fade(1.015,.796,d)*fade(.004,-.01,line)
            const base=mix([34,13,7],[178,91,14],edge)
            let color=mix(base.map(a=>(a/255)**2.2),eye?.color||[.42,.116,.005],edge).map(a=>a*(.54+.31*fade(1.107,1.066,y)))
            const gleam=fade(.007,.003,hypot(X-sign(X)*.105+.012,y-1.094))
            color=mix(color,[1,.96,.81],gleam*edge)
            return {color,normal:n,roughness:.46,metallic:0,emission:[.061*edge,.019*edge,0]}
          }
          const blush=hypot((x-.192)/.064,(y-1.053)/.031)
          c=mix(c,[211,83,44],fade(1.28,.24,blush+.27*brush))
          for(let j=-1;j<=1;j++) {
            const v=y-1.053-.004*j
            c=mix(c,[228,107,59],.88*fade(1.14,.58,hypot((x-.194-.021*j-1.1*v)/.011,v/.013)))
          }
          const muzzle=fade(.293,.327,z)*fade(1.06,.968,hypot(x/.122,(y-1.002)/.105))
          c=mix(c,mix([157,98,56],[221,171,114],fade(.9,1.026,y)),muzzle)
          grain*=1-.79*muzzle
          if(z>.355) {
            const lip=fade(.0078,.003,frown(x,y))
            const seam=fade(.0048,.001,x)*fade(1.002,1.009,y)
            c=mix(c,[48,18,10],max(lip,seam))
          }
        }
      } else if(tag==='body' && z>.1) {
        const angle=Math.atan2(x,y-.556)
        const fringe=abs(sin(14*angle+2.7*y+warp*.53))
        const edge=hypot(x/.263,(y-.556)/.318)+brush*.19+.073*fringe-.024
          +.075*fade(.43,.249,y)*fade(0,.11,x)
        const bib=fade(.139,.211,z)*fade(1.013,.975,edge)
        c=mix(c,mix([157,97,51],[211,158,99],fade(1.12,.61,edge)),bib)
        grain*=1-.34*bib
        const d=moon(X,y)
        const gold=fade(-.004,.004,d)
        c=mix(c,[125,61,16],.66*fade(-.021,0,d))
        const rim=mix([161,74,7],[221,135,16],fade(-.004,.02,d))
        c=mix(c,mix(rim,[242,179,45],fade(.007,.049,d)*fade(.445,.696,y)),gold)
        glow=gold*fade(0,.024,d)
        grain*=1-.87*gold
        roughness-=.34*gold
      }
      const light=(shade+grain)*(.34+.66*ao)*(1-.22*fade(.092,0,y))
      return {color:c.map(a=>min(1,a*light/255)**2.2),normal:n,roughness,metallic:0,
        emission:[.055*glow,.018*glow,.001*glow]}
    }

    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.714,-.054,-.522],max:[.714,1.53,.504]}, resolution=.018
      const surface=(x,y,z)=>max(.018-y,field.sdf(x,y,z-relief(x,y,z)))
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=surface(x,y,z)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:600000}))
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??14500,minNormal:.18,maxPairs:5400000})
      if(status!=='ok') throw new Error('Grumbear reduction failed: '+status)
      const topology={points:points.map(p=>p.slice()),faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Grumbear',fur:false,bounds,resolution,topology})
      // Draw out the tips after reduction so the grid cannot round them off.
      for(const {b,U,tag,reach} of tips) {
        mesh.points.forEach((p,j)=>{
          if(mesh.partTags[j]!==tag) return
          const a=fade(reach*2.1,.009,V.dist(p,b))
          if(!a) return
          const along=V.dot(V.sub(p,b),U)
          for(let i=0;i<3;i++) p[i]+=a*(reach*U[i]+.68*(b[i]+along*U[i]-p[i]))
        })
      }
      finish(mesh,{sdf:surface},sampleSurface,()=>0)
      // Remove sub-grid height differences left by reduction on the sole plane.
      for(const p of mesh.points) if(p[1]<.001) p[1]=0
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.73,0],dist:4,pitch:.1,yaw:.35}})
    for(const name in parts) parts[name].ids=tags[name]
    const duration=3.8
    function pose(t,dt,pup) {
      const phase=t*2*PI/duration
      pup.pose.head={rot:[2.1*sin(phase),2.7*cos(phase),1.3*sin(phase-.65)]}
      pup.pose.armL={rot:[1.8*sin(phase),0,1.6*cos(phase)]}
      pup.pose.armR={rot:[1.8*sin(phase-.4),0,-1.6*cos(phase)]}
      pup.pose.tail={rot:[5*sin(phase+.4),4*cos(phase*2),0]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration,pose}],weightZones})
    // Remove Ink Studio's cell bones from both the bind pose and the clip.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      return {...joint,parent:joint.parent===null?null:anchors.indexOf(joint.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(model.joints.length!==7 || skin.some(row=>!row.length ||
      row.some(([i,w])=>i<0 || i>=7 || !Number.isFinite(w) || w<0)))
      throw new Error('Invalid Grumbear skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'grumbear',name:'Grumbear',seed:42,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
