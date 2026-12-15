const { fade, mix, strokes } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI } = Math

// Keep only the component attached to the torso, as in guardian.js.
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
  if(size<points.length*.99) throw new Error('Disconnected Gritclaw part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

// Signed edge distance gives the painted markings a fine dark edge.
function marking(path) {
  return (x,y)=>{
    let inside=false, d=Infinity
    for(let i=0,j=path.length-1;i<path.length;j=i++) {
      const [a,b]=path[j], [c,e]=path[i], u=c-a, v=e-b
      if((b>y)!==(e>y) && x<a+(y-b)*u/v) inside=!inside
      const t=max(0,min(1,((x-a)*u+(y-b)*v)/(u*u+v*v)))
      d=min(d,hypot(x-a-u*t,y-b-v*t))
    }
    return inside?d:-d
  }
}
const scar=marking([[-.133,.889],[.045,1.092],[.027,1.013],[.192,1.148],
  [.102,.963],[.115,1.013],[-.037,.852],[-.002,.982]])
const flash=marking([[.215,1.345],[.111,1.268],[.139,1.26],[.095,1.210],[.182,1.269],[.151,1.281]])
const bracer=marking([[.392,.614],[.424,.807],[.456,.762],[.498,.877],
  [.517,.691],[.477,.732],[.466,.64],[.438,.703]])

module.exports = ({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[], tips=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.624,0])
    joint('head',[0,1.212,.071],.118)
    joint('tail',[0,.643,-.108],.115)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.219,.988,.005],.121)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.105,.593,0],.122)

    // Each group blends its muscle masses. Overlapping fur locks keep their own edges.
    let group=0
    function region(tag,s=1,k=.026) {
      const opts={tag,g:++group,k,res:.027}
      // Allow for the inward roll in CreatureActor's biped swing.
      function mirror([x,y,z]) {
        if(tag.startsWith('arm')) {
          x+=.16*max(0,1.04-y)
          y+=.106*max(0,x-.219)
        }
        if(tag.startsWith('leg')) x-=.016*fade(.65,.32,y)
        return [s*x,y,z]
      }
      const coat=fur=>({r:[1,2,3,4],fur})
      const ball=(p,r,fur)=>S.ball(mirror(p),r,coat(fur),opts)
      const tube=(path,r,end,fur)=>S.tube(path.map(mirror),r,end,coat(fur),opts)
      function lock(fur,r,...path) {
        const pts=path.map(mirror)
        tips.push({tip:pts.at(-1),base:pts.at(-2),fur})
        S.tube(pts,t=>.009+(r-.009)*(1-t)* (1+.52*t),0,coat(fur),{...opts,g:++group})
      }
      return {ball,tube,lock}
    }

    const trunk=region('body',1,.046)
    trunk.ball([0,.628,-.008],[.147,.139,.12])
    trunk.ball([0,.781,0],[.123,.215,.109])
    trunk.ball([0,.979,.006],[.211,.191,.145])
    trunk.tube([[0,1.064,-.006],[0,1.245,.075]],.15,.113)
    trunk.lock('bib',.081,[0,.69,.056],[0,.602,.068],[0,.521,.06])
    const skull=region('head',1,.023)
    skull.ball([0,1.335,.118],[.152,.147,.161],'face')
    skull.tube([[0,1.293,.167],[0,1.253,.282],[0,1.238,.337]],.113,.046,'face')
    skull.ball([0,1.213,.288],[.057,.039,.064],'face')
    skull.ball([0,1.281,.278],[.051,.035,.068],'face')
    region('head').ball([0,1.252,.354],[.034,.026,.024],'nose')

    // High crest, swept crown and the staggered scales down the spine.
    const crown=region('head')
    crown.ball([0,1.365,-.025],[.174,.166,.158],'mane')
    crown.lock('mane',.089,[0,1.387,.192],[0,1.498,.122],[0,1.595,.026])
    crown.lock('mane',.109,[0,1.419,.028],[0,1.523,-.05],[0,1.588,-.16])
    crown.lock('mane',.128,[0,1.4,-.048],[0,1.478,-.149],[0,1.523,-.295])
    const back=region('body')
    back.ball([0,1.167,-.098],[.19,.24,.129],'mane')
    for(const [h,z,r] of [[1.419,-.344,.126],[1.261,-.311,.132],[1.082,-.264,.12],[.946,-.172,.089]]) {
      const layer=h>1.3?crown:back
      layer.lock('mane',r,[0,h,-.11],[0,h-.062,z+.064],[0,h-.166,z+.018])
    }
    const tail=region('tail')
    tail.tube([[0,.65,-.09],[0,.55,-.238],[0,.5,-.34],[0,.383,-.408]],.081,.128)
    tail.lock('plume',.128,[0,.439,-.367],[0,.311,-.438],[0,.145,-.438])
    tail.lock('mane',.094,[0,.548,-.265],[0,.578,-.384],[0,.563,-.506])
    tail.lock('mane',.074,[0,.559,-.177],[0,.625,-.263],[0,.702,-.318])

    for(const s of [-1,1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side
      const chest=region('body',s,.018)
      chest.tube([[.048,.991,.099],[.152,1.042,.067]],.079,.067,'bib')
      chest.tube([[.073,1.082,.039],[.224,1.045,-.013]],.089,.075,'mantle')
      for(let i=0;i<3;i++)
        chest.ball([.038,.873-.075*i,.092-.005*i],[.054-.004*i,.06,.044],'bib')
      chest.lock('bib',.063,[.129,1.004,.074],[.102,.92,.074],[.059,.856,.084])
      chest.lock('mane',.061,[.099,.675,-.03],[.152,.667,-.011],[.216,.634,-.005])

      const head=region('head',s,.014)
      head.ball([.062,1.298,.205],[.082,.075,.072],'face')
      head.ball([.032,1.236,.302],[.039,.034,.053],'face')
      head.tube([[.019,1.319,.28],[.084,1.373,.242],[.129,1.418,.171]],.025,.032,'brow')
      head.lock('ear',.069,[.094,1.38,.158],[.125,1.418,.152],[.172,1.481,.12])
      head.lock('face',.065,[.081,1.306,.169],[.148,1.33,.121],[.202,1.352,.055])
      head.lock('face',.061,[.104,1.29,.152],[.158,1.305,.084],[.225,1.271,.002])
      head.lock('face',.061,[.089,1.264,.14],[.125,1.254,.092],[.183,1.213,.041])
      head.lock('mane',.079,[.066,1.4,.13],[.078,1.473,.083],[.125,1.522,.051])
      head.lock('mane',.085,[.086,1.39,.013],[.13,1.457,-.076],[.208,1.449,-.153])
      head.lock('mane',.089,[.109,1.352,-.039],[.154,1.387,-.118],[.249,1.33,-.196])
      head.lock('mane',.113,[.084,1.33,-.083],[.121,1.32,-.199],[.147,1.238,-.339])
      const ruff=region('body',s)
      ruff.lock('mane',.108,[.103,1.243,-.025],[.156,1.25,-.107],[.239,1.177,-.134])
      ruff.lock('mane',.122,[.087,1.191,-.119],[.128,1.18,-.209],[.171,1.069,-.305])
      ruff.lock('mane',.102,[.079,1.098,-.092],[.124,1.032,-.167],[.148,.907,-.206])
      const fan=region('tail',s)
      fan.lock('mane',.071,[.056,.561,-.221],[.097,.527,-.323],[.137,.449,-.365])
      fan.lock('mane',.088,[.051,.5,-.284],[.076,.513,-.386],[.127,.437,-.493])
      fan.lock('plume',.092,[.045,.444,-.309],[.099,.388,-.368],[.143,.299,-.416])
      fan.lock('plume',.074,[.054,.427,-.241],[.096,.353,-.265],[.099,.259,-.282])

      const upper=region(arm,s,.03)
      upper.ball([.234,1.019,.003],[.096,.099,.101],'shoulder')
      upper.tube([[.25,1.003,0],[.342,.823,-.052]],.079,.057,'bicep')
      upper.tube([[.27,.968,.022],[.315,.878,.023]],.064,.053,'bicep')
      const gauntlet=region(arm,s,.02)
      gauntlet.tube([[.345,.827,-.056],[.402,.707,.026],[.453,.613,.113]],.072,.097,'armor')
      gauntlet.ball([.454,.6,.126],[.103,.096,.102],'armor')
      gauntlet.lock('armor',.071,[.362,.716,.004],[.352,.805,.015],[.322,.881,-.076])
      gauntlet.lock('cuff',.082,[.422,.676,.058],[.424,.777,.016],[.405,.906,-.077])
      gauntlet.lock('cuff',.071,[.448,.661,.032],[.483,.759,-.021],[.491,.858,-.099])
      gauntlet.lock('cuff',.056,[.394,.686,.09],[.392,.755,.093],[.345,.843,.059])
      gauntlet.lock('cuff',.057,[.411,.696,-.046],[.408,.793,-.091],[.369,.857,-.152])
      // Spread each arc in depth as well as in X to separate the tips in profile.
      for(const i of [-1,0,1]) {
        const x=.461+i*.074, y=.492-.027*i+.021*abs(i), z=.175-.061*i
        const hook=i<0?.01:i===0?.026:.012
        const hand=region(arm,s,.007)
        hand.tube([[x-.014*i,.601,z-.038],[x,y,z]],.052,.039,'socket')
        hand.lock('ivory',.037,[x,y,z],[x+.011,y-.066,z+.009],
          [x+.016,.348+.038*abs(i)-.009*i,z+.045],
          [x+.012,.3+.044*abs(i)-.004*i,z+.089],
          [x-hook,.255+.051*abs(i)+.003*i,z+.155+.008*i])
      }

      const thigh=region(leg,s,.027)
      thigh.tube([[.119,.567,-.001],[.181,.388,.056]],.116,.089,'haunch')
      thigh.ball([.164,.499,.056],[.089,.138,.092],'haunch')
      thigh.lock('haunch',.082,[.163,.574,0],[.212,.539,.007],[.279,.456,.006])
      thigh.lock('haunch',.081,[.139,.571,-.04],[.185,.481,-.065],[.223,.395,-.111])
      thigh.lock('haunch',.079,[.146,.524,.074],[.194,.452,.089],[.211,.35,.1])
      const shin=region(leg,s,.021)
      shin.tube([[.178,.381,.05],[.218,.201,-.09]],.086,.061,'boot')
      shin.tube([[.217,.214,-.09],[.262,.083,-.005]],.056,.079,'boot')
      shin.lock('boot',.062,[.206,.243,-.025],[.223,.215,-.084],[.226,.183,-.147])
      shin.ball([.269,.061,.039],[.11,.079,.113],'boot')
      for(const i of [-1,0,1]) {
        const x=.27+.074*i, z=.136-.027*abs(i)-.017*i
        const toe=region(leg,s,.005)
        toe.ball([x,.048,z],[.046,.057,.069],'boot')
        toe.lock('toe',.039,[x,.047,z+.038],[x+.008,.043,z+.078],[x+.035,.009,z+.128])
      }
    }

    let mesh, field
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.707,-.066,-.602],max:[.707,1.672,.438]}, resolution=.0156
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=field.sdf(x,y,z)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:810000}))
      // Reduce before skinning. The fine tetrahedral grid exceeds the default pair budget.
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??14500,minNormal:.18,maxPairs:5400000})
      if(status!=='ok') throw new Error('Gritclaw reduction failed: '+status)
      const topology={points:points.map(p=>p.slice()),faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Gritclaw',fur:false,bounds,resolution,topology})
      // Draw the rounded ends into points after the grid has sampled their full width.
      for(const {tip,base,fur} of tips) {
        const axis=K.V.norm(K.V.sub(tip,base))
        const reach=fur==='toe'?.01:fur==='mane'?.039:.024
        const radius=fur==='mane'?.079:.053
        for(const p of mesh.points) {
          const t=fade(radius,.006,K.V.dist(p,tip))
          if(!t) continue
          const along=K.V.dot(K.V.sub(p,tip),axis)
          for(let i=0;i<3;i++)
            p[i]+=t*(axis[i]*reach+.64*(tip[i]+axis[i]*along-p[i]))
        }
      }
      for(const p of mesh.points) p[1]=max(0,p[1]-.015*fade(.07,.015,p[1]))
      mesh.sampleSurface=sampleSurface
    }

    function sampleSurface([X,y,z],n) {
      const x=abs(X), {material,tag,distance}=field.surfaceAt(X,y,z)
      const fur=material.fur
      const warp=B.n3(X*7,y*6,z*7)-.5
      const swept=tag==='head' || tag==='tail'
      const u=x+.037*sin(8*y+5*z)+warp*.015
      const v=y-.28*x+.1*z+.02*warp
      const brush=strokes(B,u,swept?z:y,swept?v:z+.31*y)+.08*warp
      const grain=B.n3(78*u,16*y,54*z)-.5
      const frost=mix([143,118,107],[206,190,177],fade(-.78,.62,n[1]+.32*n[2]+brush))
      const dark=mix([35,28,32],[79,66,70],fade(-.7,.94,n[1]+.18*n[2]+brush))
      const red=mix([111,21,32],[189,45,44],fade(-.83,.68,n[1]+.3*n[2]+brush))
      let c=dark, roughness=.77, shade=1
      const ink=(d)=>mix(mix(c,[78,18,29],fade(-.005,.001,d)),red,fade(-.002,.005,d))
      if(tag==='head' && fur!=='mane') {
        const q=x+.55*(.272-z)
        const h=y-1.31
        c=frost
        if(fur==='ear') {
          const inner=.023-.25*abs(y-1.422)-abs(x-.126-.72*(y-1.41))
          c=mix(dark,frost,fade(.11,.142,z))
          c=mix(c,[66,43,45],fade(-.006,.003,inner)*fade(.126,.16,z))
        } else if((fur==='nose' || z>.333) && y>1.221+.59*x && y<1.275-.13*x) {
          c=mix([22,15,23],[65,49,52],fade(1.237,1.274,y))
          c=mix(c,[10,6,12],fade(.013,.006,hypot(x-.022,y-1.251)))
          roughness=.38
        } else {
          c=mix(c,dark,fade(-.004,.005,y-1.338-1.31*x))
          if(z>.155 && y>1.261 && z<.302) {
            const eyeX=(q-.071)/.045, eyeY=(h-.52*(q-.071))/.022
            const orbit=hypot(eyeX,eyeY)
            const mask=max(1.34-orbit,min((.136-q)*38,(q-.02)*56,.78-eyeY,eyeY+1.18))
            c=mix(c,[28,17,25],fade(-.14,.04,mask))
            if(orbit<1.04) {
              const pupil=fade(.43,.28,hypot((q-.07)/.032,(h-.005)/.043))
              const rim=fade(.74,1,orbit)
              const dot=fade(.009,.004,hypot(Math.sign(X)*(q-.068)+.009,h-.008))
              const glint=fade(.005,.002,hypot(Math.sign(X)*(q-.068)-.01,h+.009))
              const glow=.15*(1-rim)*(1-pupil)*(1-dot)
              c=mix([247,95,6],[255,201,29],fade(.016,-.016,h))
              c=mix(c,[20,11,18],max(pupil,rim))
              c=mix(c,[255,255,239],max(dot,glint))
              return {color:c.map(a=>(a/255)**2.2),roughness:.24,normal:n,metallic:0,emission:[glow,glow*.47,glow*.03]}
            }
          }
          if(z>.04) c=ink(flash(q,y))
          if(z>.24) {
            const lip=1.202+.012*fade(.005,.043,x)-.011*fade(.043,.065,x)+.012*fade(.064,.09,x)
            const snarl=fade(.005,.001,abs(y-lip))*fade(.089,.067,x)
            const seam=fade(.006,.002,x)*fade(1.2,1.21,y)*fade(.32,.34,z)
            c=mix(c,[34,19,25],max(snarl,seam))
          }
        }
      } else if(tag==='tail') {
        const line=.451-.048*cos(79*x)+.19*(z+.4)+.04*brush
        c=mix(dark,frost,fade(.005,-.005,y-line))
      } else if(tag==='body' && fur!=='mane') {
        const bib=.089+.61*max(0,y-.825)-.46*max(0,.71-y)+.014*cos(55*y)
        c=mix(dark,frost,fade(-.007,.009,bib-x+.43*(z-.07))*fade(-.08,.023,z))
        if(z>.044) c=ink(scar(X,y))
        const fold=abs(y-.921-.36*x)
        shade*=1-.21*fade(1.026,1.17,y)*fade(.185,.069,x)
        shade*=1-.28*fade(.028,.001,fold)*fade(.076,.135,z)
        const absFold=abs((y-.705-.32*x+.075)% .075-.018)
        if(y<.907 && y>.7) shade*=1-.13*fade(.021,0,absFold)*fade(.09,.126,z)
        shade*=1-.16*fade(.011,0,x)*fade(.114,.143,z)*fade(1.1,.99,y)
      } else if(fur==='shoulder'||fur==='bicep') {
        const angle=Math.atan2(x-.239,abs(z)+.001)
        const line=1.036+.035*(1-2*abs((angle*1.6+3)%2-1))-.012*angle
        c=mix(frost,dark,fade(.001,.012,y-line-.021)*fade(.05,-.054,z))
        c=ink(.032-abs(y-line))
      } else if(fur==='cuff') {
        c=frost
        c=ink(bracer(x-.16*(1.07-y),y-.03))
      } else if(fur==='socket') {
        const knuckle=x-.54
        c=mix(dark,red,fade(.632,.563,y+.24*knuckle-.04*cos(84*knuckle)))
      } else if(fur==='ivory'||fur==='toe') {
        const t=fur==='toe'?fade(.074,.01,y):fade(.555,.309,y)
        c=mix([177,128,95],[248,223,185],t*.67+.33*fade(-.9,.6,n[1]))
        roughness=.38
      } else if(fur==='haunch') {
        c=mix(dark,frost,fade(-.006,.01,y-.378-.051*cos(61*(x-.144))-.08*brush))
      }
      const occlusion=field.sdf(X+.071*n[0],y+.071*n[1],z+.071*n[2])-distance
      shade*=1-.32*fade(.068,.002,occlusion)
      const light=.832*shade*(1+.81*brush+.072*grain)
      return {color:c.map(a=>min(1,a*light/255)**2.2),normal:n,roughness:roughness+.075*grain,metallic:0,emission:[0,0,0]}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.8,0],dist:4,pitch:.1,yaw:.45}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3
      pup.pose.head={rot:[2*sin(a),4*cos(a),sin(a)]}
      pup.pose.tail={rot:[4*cos(a),9*sin(a),0]}
      pup.pose.armL={rot:[3*sin(a),0,2*cos(a)]}
      pup.pose.armR={rot:[-3*sin(a),0,-2*cos(a)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Keep the seven anchors and remap the animation and vertex weights together.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(model.joints.length!==7 || skin.some(row=>row.some(([i,w])=>i<0 || i>=7 || w<0 || !Number.isFinite(w))))
      throw new Error('Incomplete Gritclaw skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'gritclaw',name:'Gritclaw',seed:47,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
