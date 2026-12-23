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
  if(size<points.length*.99) throw new Error('Disconnected Anvilon part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}
module.exports = ({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.735,0])
    joint('head',[0,1.324,.018],.148)
    joint('tail',[0,.807,-.136],.13)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.242,1.207,0],.155)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.124,.699,0],.135)

    const coat=(kind,detail)=>({r:[1,2,3,4],kind,detail})
    const ball=(tag,kind,p,r,detail)=>S.ball(p,r,coat(kind,detail),{tag,res:.018})
    const tube=(tag,kind,path,r,end)=>S.tube(path,r,end,coat(kind),{tag,res:.015})
    const bevel=(a,b,k=.009)=>max(a,b,(a+b+k)*.7071)
    function shell(tag,kind,p,r,sd,detail) {
      const part=ball(tag,kind,p,r,detail)
      part.sd=sd
      part.br=hypot(...r)
    }
    function boss(tag,[a,b,c],r) {
      const radius=(x,y)=>hypot(x-a,y-b)
      shell(tag,'boss',[a,b,c],[r,r,.024],(x,y,z)=>
        bevel(radius(x,y)-r,abs(z-c)-.02,.008),(x,y)=>radius(x,y)/r)
    }

    // The visor sits between the overhanging brow and pointed cheek plates.
    const crown=(x,y,z)=>hypot(x,(z-.021)*.92,max(0,y-1.464)*.94)-.106
    const brow=x=>1.451+.31*min(.087,abs(x))
    ball('body','soot',[0,1.32,0],[.104,.119,.102])
    shell('head','helm',[0,1.459,.018],[.127,.132,.143],(x,y,z)=>
      bevel(crown(x,y,z),max(1.356-y,min(brow(x)-y,z-.049))))
    shell('head','brass',[0,1.474,.089],[.13,.05,.085],(x,y,z)=>
      bevel(crown(x,y,z)-.014,max(abs(y-brow(x)-.014)-.018,.032-z),.006))
    shell('head','crest',[0,1.516,.022],[.023,.096,.152],(x,y,z)=>
      bevel(crown(x,y,z)-.018,max(abs(x)-.021,1.455-y),.007))
    ball('head','visor',[0,1.419,.069],[.099,.089,.083])
    const jawEdge=(x,y)=>min(y-1.306-.49*x,1.405+.38*x-y,.096-x)
    const slit=(x,y)=>min(abs(x-.03),abs(x-.057),abs(x-.081))+.23*max(0,abs(y-1.357-.44*x)-.021)
    shell('head','jaw',[0,1.377,.114],[.11,.079,.075],(X,y,z)=>{
      const x=abs(X), front=.176-.53*x
      return bevel(-jawEdge(x,y),max(.044-z,z-front+max(0,.009-slit(x,y))))
    })

    ball('body','soot',[0,.794,0],[.181,.245,.132])
    for(const y of [.855,.921,.982]) shell('body','bronze',[0,y,0],[.194,.095,.154],(x,Y,z)=>
      bevel(hypot(x,1.3*z)-.174-.18*(Y-.855),abs(Y-y+(z<0?.014:.051)-.32*abs(x))-.053))
    const hem=(x,z)=>z>0?.936+.22*abs(x):1.034-.41*abs(x)
    shell('body','chest',[0,1.15,0],[.28,.239,.223],(x,y,z)=>{
      const plate=hypot(x,1.29*z,1.23*max(0,y-1.16))-.27+.38*max(0,1.16-y)
      return bevel(plate,hem(x,z)-y,.022)
    })
    const collar=(x,z)=>1.326-.088*max(0,z/.212)+.14*abs(x)
    shell('body','collar',[0,1.294,0],[.221,.125,.231],(x,y,z)=>
      bevel(hypot(x,z*.936)-.211,abs(y-collar(x,z))-.035,.011))
    const arch=(x,y)=>min(.138-x,1.185-.57*x-y,y-.941-.426*x)
    const grate=(x,y)=>min(arch(x,y)-.028,.014-abs(x-.042*Math.round(x/.042)))
    shell('body','grate',[0,1.065,.179],[.154,.135,.102],(X,y,z)=>{
      const x=abs(X), face=.261-.275*x-.119*abs(y-1.067)
      return bevel(-arch(x,y),max(.094-z,z-face+max(0,grate(x,y))),.012)
    })

    const waist=x=>.836+.25*abs(x)
    shell('body','belt',[0,.843,0],[.212,.104,.165],(x,y,z)=>
      bevel(hypot(x,1.31*z)-.209,abs(y-waist(x))-.041))
    const hex=(x,y)=>max(x,.865*abs(y-.835)+.5*x)
    shell('body','buckle',[0,.835,.167],[.079,.085,.043],(x,y,z)=>
      bevel(hex(abs(x),y)-.07,abs(z-.167)-.034+.24*abs(x)))
    // The rear lames hang from the belt on the tail pivot.
    for(const dir of [1,-1]) for(let i=0;i<(dir>0?2:3);i++) {
      const front=dir===1, w=front?.102:.146
      const tip=front?.513+i*.109:.557+i*.084
      const edge=(x,y)=>min(w-abs(x),y-tip-(front?.57:.32)*abs(x),tip+(front?.163:.12)-y)
      shell(front?'body':'tail','skirt',[0,tip+.098,.156*dir],[w,.116,.1],(x,y,z)=>
        bevel(-edge(x,y),abs(z*dir-.17+(front?.28:.165)*abs(x)+.275*(y-tip))-.037),edge)
    }

    // Offset the dome axis outwards, then sink the flues along its meridians.
    const dome=(x,y,z)=>{
      const u=.906*(x-.286)-.423*(y-1.191), v=.423*(x-.286)+.906*(y-1.191)
      const angle=Math.atan2(u,abs(z))
      const groove=min(abs(angle-.16),abs(angle-.55),abs(angle-.96),abs(angle-1.37))
      const vent=.016-hypot(.157*groove,max(0,abs(v-.089)-.036))
      return {u,v,vent,side:hypot(u,z*.947,v*.96)-.177}
    }
    // Each hammer has a tapered peen, square cheek, narrow neck and flared shoe.
    const hammer=(x,y,z)=>{
      const u=x-.529+.084*(y-.65), w=z-.112+.24*(y-.65)
      const h=y-.65-.24*(z-.112)-.084*(x-.529)
      const a=abs(.951*u+.309*w), b=abs(.951*w-.309*u)
      const side=max(a,b-.009,.707*(a+b)-.02)
      return {h,side}
    }
    const cuff=(x,y,z)=>{
      const h=y-.744-.345*(x-.38)+.27*(z-.058)
      const r=hypot(x-.382-.112*h,z-.058+.378*h)
      return {h,r}
    }
    const knee=(x,y)=>max(abs(x-.187),.74*abs(y-.437)+.57*abs(x-.187))
    const ankle=(x,z)=>.096+.061*fade(.008,.12,z)-.42*abs(x-.212)

    for(const s of [1,-1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side
      const mirror=([x,y,z])=>[s*x,y,z]
      tube('head','horn',[[.085,1.493,.019],[.125,1.507,.013],[.155,1.532,.011],
        [.161,1.56,.007],[.147,1.591,.006],[.119,1.627,.009],[.112,1.655,.019],
        [.123,1.691,.032]].map(mirror),t=>.004+.036*(1-t**1.43),0)
      tube('head','brass',[[.087,1.495,.017],[.102,1.501,.015]].map(mirror),.047,.044)
      for(const [x,y,z] of [[.032,1.254,-.176],[.034,1.063,-.18],[.133,1.253,-.15],
        [.093,1.254,.201],[.109,.863,.136],[.081,.858,-.148],[.17,.877,.091],[.17,.877,-.091]])
        ball('body','stud',mirror([x,y,z]),.014)

      for(const i of [0,1]) {
        const tip=.569+.109*i
        const edge=(x,y,z)=>min(.106-abs(.625*x-.781*abs(z)-.055),
          y-tip-.41*(.268-x),tip+.186-y)
        shell('body','skirt',mirror([.194,tip+.095,0]),[.119,.121,.169],(X,y,z)=>{
          const x=s*X
          return bevel(-edge(x,y,z),abs(.781*x+.625*abs(z)-.213+.34*(y-tip))-.037)
        },edge)
      }

      tube(arm,'soot',[[.222,1.217,0],[.364,.97,-.04],[.37,.702,.073]].map(mirror),.094,.065)
      tube(arm,'iron',[[.282,1.134,0],[.344,1.025,-.031]].map(mirror),.093,.079)
      ball(arm,'soot',mirror([.362,.969,-.035]),.081)
      shell(arm,'dome',mirror([.286,1.191,0]),[.21,.209,.209],(X,y,z)=>{
        const {u,v,vent,side}=dome(s*X,y,z)
        const lip=side-.015*fade(.045,.016,v)-.024*fade(.036,.017,abs(u+.047))
        return bevel(lip+max(0,vent),-v,.011)
      })
      shell(arm,'under',mirror([.29,1.159,0]),[.183,.14,.17],(X,y,z)=>{
        const {u,v}=dome(s*X,y,z)
        return bevel(hypot(u,z)-.145,abs(v+.014)-.056,.014)
      })
      boss(arm,mirror([.209,1.207,.184]),.053)
      shell(arm,'cuff',mirror([.384,.854,.015]),[.14,.18,.167],(X,y,z)=>{
        const {h,r}=cuff(s*X,y,z)
        const width=.083+.123*h+.011*fade(.043,.028,h)+.017*fade(.155,.187,h)
        return bevel(r-width,max(-h,h-.231),.011)
      })
      tube(arm,'bronze',[[.308,.663,.109],[.522,.652,.111]].map(mirror),.037,.051)
      ball(arm,'soot',mirror([.375,.674,.104]),[.079,.09,.081])
      for(let i=-1;i<=1;i++)
        ball(arm,'iron',mirror([.368+.008*i,.662+.042*i,.15]),[.052,.027,.043])
      ball(arm,'iron',mirror([.331,.693,.116]),[.034,.049,.05])
      shell(arm,'hammer',mirror([.529,.65,.112]),[.201,.271,.216],(X,y,z)=>{
        const {side,h}=hammer(s*X,y,z)
        const peen=bevel(side-.092+.31*max(0,h-.078),max(-h,h-.236),.014)
        const cheek=bevel(side-.107,abs(h-.026)-.081,.014)
        const neck=bevel(side-.082,abs(h+.08)-.063)
        const shoe=bevel(side-.092-.56*min(.062,-h-.099),abs(h+.154)-.06,.014)
        return min(peen,cheek,neck,shoe)
      })
      boss(arm,mirror([.559,.695,.215]),.04)

      tube(leg,'iron',[[.123,.694,0],[.184,.455,.018]].map(mirror),.117,.091)
      ball(leg,'soot',mirror([.184,.433,.016]),.098)
      shell(leg,'knee',mirror([.187,.437,.088]),[.103,.126,.089],(X,y,z)=>{
        const d=knee(s*X,y)
        return bevel(d-.085,max(.009-z,z-.166+.54*d),.012)
      })
      shell(leg,'shin',mirror([.202,.248,0]),[.142,.209,.147],(X,y,z)=>{
        const x=s*X, u=x-.224+.089*y
        const h=y-ankle(x,z)
        const width=.081+.033*fade(.185,.306,y)+.025*fade(.065,.012,h)
        return bevel(hypot(u,z*.93+.018)-width,max(-h,y-.387+.23*abs(u)),.013)
      })
      for(const i of [0,1,2]) {
        const a=.211+.018*i, b=.021+.069*i, height=.154-.028*i
        shell(leg,'boot',mirror([a,.052,b]),[.114,.116,.132],(X,y,z)=>{
          const u=s*X-a-.249*(z-b), v=z-b+.249*(s*X-a)
          return max(hypot(u/.098,v/.116,max(0,y-.012)/height)*.1-.1,-.035-y)
        })
      }
    }

    let field,mesh
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.744,-.054,-.324],max:[.744,1.758,.396]}, resolution=.012
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(field.sdf(x,y,z),-y)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1300000}))
      const target=options.targetTriangles??15000
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:8000000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Anvilon reduction failed: '+status)
      const topology={points:points.map(p=>p.slice()),faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Anvilon',fur:false,bounds,resolution,topology})
      for(const p of mesh.points) if(p[1]<.001) p[1]=0
      mesh.sampleSurface=sampleSurface
    }

    function sampleSurface(p,n) {
      const [X,y,z]=p, x=abs(X)
      const {material,distance}=field.surfaceAt(X,y,z)
      const {kind,detail}=material
      const brush=strokes(B,x+.31*z,y-.49*x,z+.25*y)
      const light=fade(-.93,.86,n[1]+.2*n[2]-.14*n[0]+brush)
      const ramp=(a,b)=>mix(a,b,light)
      const iron=ramp([27,24,28],[83,87,97])
      const brass=ramp([85,48,24],[209,158,83])
      const bronze=ramp([40,27,26],[105,70,51])
      const soot=ramp([15,13,18],[51,50,53])
      let c=iron, emission=[0,0,0], metallic=.64, roughness=.36, shade=1
      function gold() {
        c=brass
        metallic=.72
        roughness=.32
      }
      function trim(d,width) {
        if(d<width) gold()
        shade*=.62+.38*fade(.001,.008,min(d,abs(d-width)))
      }
      function fire(d,t) {
        if(d<-.009) return
        const f=fade(-.004,.004,d), heat=f*t
        c=mix([94,32,15],mix([255,78,6],[255,211,74],heat),f)
        emission=[f,.051*f+.345*heat,.001*f+.023*heat]
        metallic=.08
        roughness=.29
      }
      if(kind==='soot'||kind==='belt'||kind==='visor') {
        c=kind==='belt'?mix(soot,bronze,.55):soot
        metallic=.35
        roughness=.52
      }
      if(kind==='bronze') c=bronze
      if(['brass','crest','collar','stud','boss','buckle'].includes(kind)) gold()
      if(kind==='boss') {
        const r=detail(X,y)
        shade*=1-.65*fade(.16,.04,abs(r-.68))
        if(r<.57) shade*=1-.59*fade(.009,.003,abs(x-(y>1?.209:.559)+y-(y>1?1.207:.695)))
      }
      if(kind==='horn') c=mix(soot,bronze,.41)
      if(kind==='crest') shade*=.67+.33*fade(.021,.011,x)
      if(kind==='collar') shade*=.57+.43*fade(.035,.021,abs(y-collar(x,z)))
      if(kind==='jaw') {
        const slot=min(.0075-slit(x,y),jawEdge(x,y)-.016)
        c=mix(iron,[12,13,21],fade(-.003,.003,max(slot,.011-x)))
        shade*=.6+.4*fade(.001,.009,jawEdge(x,y))
      }
      if(kind==='visor') {
        const u=x-.046, v=y-1.432-.36*u
        const d=hypot(u,.002+2.15*v)-.027
        const gleam=fade(.006,-.004,d), core=fade(-.006,-.027,d)
        c=mix([8,13,23],[78,242,255],gleam)
        emission=[.015*gleam+.21*core,.74*gleam,gleam]
      }
      if(kind==='chest') {
        trim(y-hem(x,z),.026)
        if(z<0) shade*=.52+.48*fade(.001,.008,x)
      }
      if(kind==='grate') {
        const a=arch(x,y)
        trim(a,.022)
        if(a>.022) c=soot
        const d=grate(x,y)
        fire(d,fade(.001,.014,d)*fade(.11,.014,abs(y-1.06)))
      }
      if(kind==='belt') shade*=1-.48*fade(.009,.002,abs(abs(y-waist(x))-.031))
      if(kind==='buckle') {
        const d=hex(x,y)
        if(d<.046) c=bronze
        shade*=.58+.42*fade(.001,.009,abs(d-.047))
      }
      if(kind==='skirt') {
        const edge=detail(x,y,z)
        trim(edge,.017)
        if(edge>.018) shade*=.84+.16*fade(.018,.046,edge)
      }
      if(kind==='dome'||kind==='under') {
        const {u,v,vent}=dome(x,y,z)
        trim(kind==='under'?v+.07:min(v,abs(u+.047)),kind==='under'?.018:.028)
        if(kind==='dome'&&u>0) {
          c=mix(c,[162,67,27],.59*fade(-.029,-.005,vent))
          fire(vent,fade(.002,.014,vent)*.84)
        }
      }
      if(kind==='cuff') {
        const {h}=cuff(x,y,z)
        trim(min(h,.23-h-.08*fade(.048,0,abs(x-.408))),.031)
      }
      if(kind==='hammer') {
        const {h,side}=hammer(x,y,z)
        if(h<-.131) {
          const edge=-.178-h+.031*brush+.019*fade(.033,0,abs(x-.571))
          c=mix(iron,[207,65,16],fade(-.049,.007,edge))
          fire(edge,fade(-.178,-.248,h-.028*fade(.126,.017,side)))
        }
        else if(h<-.053) trim(abs(h+.071),.014)
        else {
          shade*=.58+.42*fade(.002,.013,min(abs(h-.105),abs(h+.051)))
          if(side>.101) c=mix(iron,brass,.054)
        }
      }
      if(kind==='knee') {
        trim(.085-knee(x,y),.019)
        if(y<.437-.38*abs(x-.187)) shade*=.64
      }
      if(kind==='shin') trim(y-ankle(x,z),.023)
      if(kind==='boot') {
        shade*=.79
        const v=z+.26*(x-.215)
        shade*=.51+.49*fade(.001,.009,min(abs(v-.125),abs(v-.193)))
        if(y<.023) c=soot
      }
      const clearance=field.sdf(X+.055*n[0],y+.055*n[1],z+.055*n[2])-distance
      shade*=(.94+.87*brush)*(1-.38*fade(.053,.003,clearance))
      return {color:c.map(a=>min(1,a*shade/255)**2.2),normal:n,roughness,metallic,emission}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.85,0],dist:4,pitch:.1,yaw:.45}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3, rise=.011*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      for(const side of ['L','R']) pup.pose['leg'+side]={pos:[0,-rise,0]}
      pup.pose.head={rot:[2*sin(a-.4),4*cos(a),0]}
      pup.pose.tail={rot:[2*cos(a),1.5*sin(a),0]}
      const roll=1.5+cos(a)
      pup.pose.armL={rot:[3*sin(a-.6),0,roll]}
      pup.pose.armR={rot:[-3*sin(a-.6),0,-roll]}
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
    // Keep the soles rigid where the weight blend reaches the ground.
    for(const [i,p] of mesh.points.entries()) if(p[1]===0) skin[i]=weights[i]
    if(model.joints.length!==7 || skin.some(row=>!row.length || row.some(([i,w])=>i<0 || i>=7 || w<0 || !Number.isFinite(w))))
      throw new Error('Incomplete Anvilon skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'anvilon',name:'Anvilon',seed:103,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
