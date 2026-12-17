const { fade, mix, strokes, finish } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI } = Math

// A sliver at a pointed tip can straddle a single tetrahedron.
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
  if(size<.99*points.length) throw new Error('Detached Tuskip part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.305,-.04])
    joint('head',[0,.516,.107],.18)
    joint('tail',[0,.112,-.401],.102)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.236,.36,.084],.146)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.09,.091,-.403],.112)

    const coat=kind=>({kind,r:[1,2,3,4]})
    const ball=(tag,p,r,k=.025,kind)=>S.ball(p,r,coat(kind),{tag,k,res:.018})
    const tube=(tag,path,r,end,k=.018,kind)=>S.tube(path,r,end,coat(kind),{tag,k,res:.015})

    // Clip each domed plate to its outline. Use the same distances for raised
    // rims, hammered studs and their painted recesses.
    function plate(tag,[cx,cy,cz],[a,b,c],edge,stud) {
      const radius=max(a,b,c)
      function distance(x,y,z) {
        const u=abs(x+cx), v=y+cy, w=z+cz
        const e=edge(u,v,w), d=stud(u,v,w)
        const shell=radius*(hypot(x/a,y/b,z/c)-1)
        const face=shell-.006*fade(.021,.008,e)-.011*fade(.018,0,d)
        return max(-e,face)+.004*fade(.016,0,abs(e+face))
      }
      function sample(res,emit) {
        for(let t=0;t<PI;t+=res/radius) for(let p=0;p<2*PI;p+=res/radius) {
          const x=a*sin(t)*cos(p), y=b*cos(t), z=c*sin(t)*sin(p)
          if(distance(x,y,z)<=0) emit(x,y,z)
        }
      }
      S.solid([cx,cy,cz],radius+.025,distance,sample,{...coat('plate'),edge,stud,
        inset:(x,y,z)=>radius*(1-hypot((x-cx)/a,(y-cy)/b,(z-cz)/c))},{tag,k:.003,res:.014})
    }

    ball('body',[0,.283,-.066],[.303,.314,.379])
    ball('body',[0,.301,.071],[.29,.324,.255],.085)
    ball('body',[0,.187,.019],[.276,.232,.289],.092)
    ball('body',[0,.466,.096],[.228,.211,.214],.078)
    ball('tail',[0,.095,-.399],[.119,.088,.112],.038)
    ball('head',[0,.747,.132],[.269,.269,.268],.032)
    ball('head',[0,.653,.139],[.292,.202,.261],.075)
    ball('head',[0,.555,.289],[.16,.092,.112],.045)

    plate('head',[0,.747,.132],[.285,.287,.287],
      (x,y,z)=>min(z-.047-.69*abs(y-.834),.052-abs(.81*(y-.846)-.59*(z-.112)+1.45*(z-.163)**2)),
      (x,y,z)=>hypot(z-.09,y-.831))
    plate('head',[0,.747,.132],[.298,.298,.299],
      (x,y,z)=>min(y-.866-.35*x,.109+.215*(y-.866)-x,z-.039),
      (x,y,z)=>hypot(x-.071,y-.929))

    for(const upper of [false,true]) {
      const h=upper?.399:.303
      plate('body',[0,.283,-.066],upper?[.324,.333,.412]:[.321,.322,.398],
        (x,y,z)=>min(y+x*x-h,h+(upper?.177:.109)-y-x*x,.233-x-.235*abs(y+x*x-h-.074),-z-.116),
        (x,y,z)=>hypot(x-.184,y+x*x-h-(upper && y+x*x>h+.09?.132:.051)))
    }
    ball('body',[0,.484,-.399],[.048,.063,.05],.006,'socket')
    ball('body',[0,.518,-.431],[.031,.053,.058],.008,'fin')
    tube('body',[[0,.526,-.434],[0,.558,-.471],[0,.566,-.512]],.032,.012,.018,'fin')

    for(const s of [1,-1]) {
      const arm=s>0?'armL':'armR', leg=s>0?'legL':'legR'
      const path=pts=>pts.map(([x,y,z])=>[s*x,y,z])
      tube(arm,path([[.231,.391,.063],[.268,.253,.099],[.268,.096,.183]]),
        t=>.093+.015*sin(PI*t)-.02*t*t,0,.024)
      ball(arm,[s*.284,.054,.209],[.082,.058,.094],.036)
      ball(arm,[s*.347,.033,.26],[.108,.034,.078],.025)
      tube(leg,path([[.083,.102,-.371],[.112,.06,-.46]]),.082,.061,.028)
      ball(leg,[s*.15,.03,-.51],[.1,.038,.078],.021)
      for(const i of [-1,0,1]) {
        tube(arm,path([[.281+.033*i,.043,.214-.015*i],[.387+.049*i,.019,.324-.038*i-.012*abs(i)]]),
          .045,.033,.012)
        tube(leg,path([[.113+.033*i,.047,-.454],[.183+.056*i,.019,-.568+.028*i+.014*abs(i)]]),
          .044,.034,.013)
      }
      for(const upper of [false,true]) {
        const h=upper?.398:.31
        const hem=(x,y,z)=>y-h+.36*(x-.29)+2.05*(z-.078)**2
        plate(arm,[s*(upper?.244:.263),upper?.35:.302,.078],upper?[.159,.165,.153]:[.128,.141,.136],
          (x,y,z)=>min(hem(x,y,z),x-.202-.29*abs(z-.078)-.29*abs(y-.433)),
          (x,y,z)=>hypot(hem(x,y,z)-.044,x-(upper?.286:.296)))
      }

      tube('head',path([[.061,.665,.395],[.102,.635,.385]]),.083,.077,.009,'pad')
      tube('head',path([[.108,.598,.408],[.092,.493,.425]]),.035,.017,.006,'ivory')
    }
    ball('head',[0,.728,.463],[.064,.034,.037],.007,'nose')

    const lid=x=>.788+.12*(x-.147)-4.8*(x-.15)**2
    const orbit=(x,y)=>hypot((x-.15)/.058,(y-.773)/.049)
    function depth(X,y,z) {
      const x=abs(X)
      if(z<.218 || y<.702 || y>.873) return 0
      const r=orbit(x,y), l=y-lid(x)
      return fade(.218,.31,z)*(.018*fade(1.19,0,r)-.006*fade(.4,0,abs(r-1))
        +.014*fade(.028,0,abs(l-.018))*fade(1.4,.75,r)
        +.009*fade(1,.24,hypot((x-.134)/.063,(l-.043)/.021)))
    }
    let field
    function sampleSurface([X,y,z],n,ao) {
      const x=abs(X), {material,tag}=field.surfaceAt(X,y,z-depth(X,y,z))
      const {kind}=material
      const warp=B.n3(9*X,8*y,9*z)-.5
      let grain=.24*strokes(B,1.6*x+.29*y+.017*warp,y,z-.29*y)+.055*warp
      let c=mix([67,87,115],[139,168,191],fade(.03,1.03,y+.074*n[1]))
      let roughness=.65, metallic=0, shade=1, emission=[0,0,0]
      if(kind==='plate' || kind==='socket' || kind==='fin') {
        const edge=kind==='plate'?material.edge(x,y,z):.05
        const stud=kind==='plate'?material.stud(x,y,z):1
        const wall=kind==='plate'?fade(.002,.014,material.inset(X,y,z)):0
        const brass=kind==='socket'?1:max(fade(.021,.016,edge),fade(.015,.011,stud))
        const gleam=fade(-.66,.87,.53*n[1]+.38*n[2]-.58*n[0]+.17*warp)
        c=mix([53,56,67],[108,115,127],gleam)
        if(kind==='fin') c=mix([43,53,76],[111,138,160],gleam)
        c=mix(c,mix([111,74,51],[194,145,96],gleam),brass)
        const line=min(abs(edge-.021),abs(stud-.016),abs(edge))
        shade=1-.55*fade(.006,.001,line)+.24*fade(.007,0,min(abs(edge-.012),stud))
        c=mix(c,[81,57,41],wall)
        roughness=.35
        metallic=.65
      } else if(kind==='pad') {
        c=mix([166,135,109],[221,197,167],fade(.552,.714,y+.019*n[1]))
        shade*=1-.36*fade(.016,0,x)
        const whisker=min(abs(y-.654+.2*(x-.127)),abs(y-.632+.63*(x-.12)))
        c=mix(c,[255,242,210],.77*fade(.004,.001,whisker)*fade(.111,.137,x)*fade(.38,.415,z))
        for(const [a,b] of [[.084,.667],[.118,.651],[.093,.635],[.141,.631]])
          c=mix(c,[85,58,50],fade(.006,.002,hypot(x-a,y-b))*fade(.404,.439,z))
      } else if(kind==='ivory') {
        c=mix([243,220,184],[176,128,89],fade(.53,.602,y))
        roughness=.44
      } else if(kind==='nose') {
        c=mix([20,22,43],[65,71,99],fade(.699,.756,y))
        c=mix(c,[7,9,20],fade(1.2,.6,hypot((x-.034)/.012,(y-.721-.5*(x-.034))/.006)))
        roughness=.36
      } else if(tag==='head') {
        c=mix([83,103,130],[116,142,164],fade(.49,.91,y+.042*n[1]))
        if(z>.222) {
          const r=orbit(x,y), l=y-lid(x)
          const ink=[23,21,30]
          shade*=1-.26*fade(1.55,.93,r)
          c=mix(c,[176,200,212],.65*fade(1,.32,hypot((x-.134)/.059,(l-.043)/.016)))
          c=mix(c,ink,fade(.01,.003,abs(l))*fade(1.18,.94,r))
          if(r<1 && l<0) {
            const iris=hypot((x-.144)/.037,(y-.774)/.042)
            const pupil=hypot((x-.142)/.024,(y-.778)/.029)
            const gold=fade(.787,.737,y)
            c=mix([72,42,24],[197,135,56],gold)
            c=mix(c,ink,fade(.805,1,iris))
            c=mix(c,[255,245,223],fade(.99,1.08,iris))
            c=mix(c,[12,14,26],fade(1.09,.92,pupil))
            c=mix(c,ink,max(fade(.89,1,r),fade(-.008,-.003,l)))
            const dot=fade(.008,.004,hypot(X-Math.sign(X)*.142+.009,y-.774))
            c=mix(c,[255,255,255],dot)
            shade=1/ao
            grain=0
            emission=[dot*.47,dot*.47,dot*.47]
            roughness=.26
          }
        }
      } else if(tag==='body') {
        const bib=fade(1.08,.66,hypot(x/.249,(y-.282)/.301))*fade(.065,.242,z)
        c=mix(c,[138,159,171],bib)
      } else {
        const front=tag.startsWith('arm')
        const tip=front?fade(.161,.078,y):fade(.342,.493,-z)
        c=mix(c,[43,55,79],tip)
        const along=front?.78*(x-.29)+.63*(z-.22):.55*(x-.114)-.84*(z+.45)
        const across=front?.63*(x-.29)-.78*(z-.22):.84*(x-.114)+.55*(z+.45)
        const groove=abs(abs(across+(front?.017:.005))-.03)
        shade*=1-.44*fade(.012,.002,groove)*fade(.053,.127,along)
        shade*=1-.21*fade(.065,0,y)
      }
      const light=(.977+grain+.035*n[1])*shade*ao
      return {color:c.map(a=>min(1,a*light/255)**2.2),normal:n,emission,metallic,roughness}
    }
    let mesh
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.5,-.06,-.68],max:[.5,1.104,.54]},resolution=.012
      const sdf=(x,y,z)=>field.sdf(x,y,z-depth(x,y,z))
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(.016-y,sdf(x,y,z))
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1000000}))
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??14000,minNormal:.18,maxPairs:6400000})
      if(status!=='ok') throw new Error('Tuskip reduction failed: '+status)
      const topology={points,faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Tuskip',fur:false,bounds,resolution,topology})
      finish(mesh,{sdf},sampleSurface,()=>0)
      for(const name of ['body','armL','armR','legL','legR']) {
        if(!mesh.points.some((p,i)=>mesh.partTags[i]===name && p[1]===0))
          throw new Error('Ungrounded Tuskip '+name)
      }
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.52,-.05],dist:2.65,pitch:.12,yaw:.5}})
    for(const name in parts) parts[name].ids=tags[name]
    const duration=3.6
    function pose(t,dt,pup) {
      const phase=t*2*PI/duration
      pup.pose.head={rot:[2.2*sin(phase),3*sin(phase)*cos(phase),.8*sin(phase)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Remove cell joints from both the skeleton and its animation.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      return {...joint,parent:joint.parent===null?null:anchors.indexOf(joint.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    model.meshes[0].weights=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(model.joints.length!==7 || model.meshes[0].weights.some(row=>row.some(([i,w])=>i<0 || i>=7 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Tuskip skin')
    return model
  }
  return {id:'tuskip',name:'Tuskip',seed:42,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
