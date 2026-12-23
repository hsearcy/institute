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
  if(size<=points.length*.99) throw new Error('Disconnected Coalback part')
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
    joint('body',[0,.48,0])
    joint('head',[0,1.052,.202],.245)
    joint('tail',[0,.435,-.219],.2)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.283,.924,.075],.266)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.174,.394,0],.195)
    for(const side of ['L','R']) {
      weightZones.push({a:'head',b:'arm'+side,center:parts.head.pivot,radius:.25})
      weightZones.push({a:'tail',b:'leg'+side,center:parts.tail.pivot,radius:.18})
    }

    const V=K.V, tips=[]
    let group=0
    function region(tag,s=1,k=.018) {
      const opts={tag,g:++group,k,res:.024}
      const point=([x,y,z])=>[s*x,y,z]
      const coat=(kind,detail)=>({kind,detail,r:[1,2,3,4]})
      const ball=(kind,p,r,detail)=>S.ball(point(p),r,coat(kind,detail),opts)
      const tube=(kind,path,r,end)=>S.tube(path.map(point),r,end,coat(kind),opts)
      function spike(kind,r,path,length=.018) {
        const pts=path.map(point)
        tips.push({tip:pts.at(-1),axis:V.norm(V.sub(pts.at(-1),pts.at(-2))),length})
        S.tube(pts,t=>.009+(r-.009)*(1-t)*(1+.48*t),0,coat(kind),{...opts,g:++group})
      }
      return {ball,tube,spike}
    }

    const body=region('body',1,.05)
    body.ball('hide',[0,.649,.021],[.274,.372,.244])
    body.ball('hide',[0,.846,.023],[.326,.276,.238])
    body.tube('hide',[[0,.919,.084],[0,1.1,.248]],.237,.197)
    body.ball('belly',[0,.634,.118],[.224,.329,.168])

    // Stagger rings on the ellipsoid. The bisectors cut both the stone and the lava channels.
    const cells=[]
    for(let col=0;col<=6;col++) {
      const a=col*PI/6
      for(let j=-2+(col%2)*.5;j<=2;j++) {
        const lat=.55*j+.04*cos(3*a)
        cells.push([sin(a)*cos(lat),sin(lat),-cos(a)*cos(lat)])
      }
    }
    cells.push([0,1,0],[0,-1,0])
    function fault(X,y,z) {
      const u=abs(X)/.398, v=(y-.835-.028*fade(.03,.18,abs(X)))/.494, w=(z+.126)/.383
      let best=-2, next=-2
      for(const cell of cells) {
        const d=u*cell[0]+v*cell[1]+w*cell[2]
        if(d>best) {next=best;best=d}
        else if(d>next) next=d
      }
      return .78*(best-next)
    }
    const shell=region('body').ball('basalt',[0,.835,-.126],[.398,.494,.383])
    const hull=shell.sd
    shell.sd=(x,y,z)=>{
      const d=hull(x,y,z)
      if(abs(d)>.06) return d
      const f=fault(x,y,z)
      return d+.022*fade(.032,.004,f)+.02*fade(.118,.014,f)
    }

    for(const [a,h,sweep] of [[-.4,.109,.048],[.015,.134,.091],[.48,.115,.076],[.95,.099,.061],[1.34,.067,.044]]) {
      const y=.835+.494*cos(a), z=-.126-.383*sin(a)
      const profile=(Y,Z)=>((Y-y)*cos(a)-(Z-z)*sin(a))/h
      const fin=region('body').ball('fire',[0,y,z],[.07,.192,.17],profile)
      fin.sd=(x,Y,Z)=>{
        const t=profile(Y,Z)
        const along=(Y-y)*sin(a)+(Z-z)*cos(a)+sweep*t
        const width=1-.94*t-.18*sin(PI*t)
        return max(-.072-h*t,h*(t-1),hypot(x,along*.55)-.058*width)
      }
      tips.push({tip:[0,y+h*cos(a)-sweep*sin(a),z-h*sin(a)-sweep*cos(a)],
        axis:V.norm([0,h*cos(a)-sweep*sin(a),-h*sin(a)-sweep*cos(a)]),length:.019})
    }

    const head=region('head',1,.031)
    head.ball('hide',[0,1.112,.284],[.205,.193,.207])
    head.ball('jaw',[0,1.019,.368],[.186,.129,.158])
    head.tube('jaw',[[0,1.03,.398],[0,.97,.535],[0,.947,.607]],.133,.072)
    head.ball('jaw',[0,.925,.56],[.092,.057,.098])
    region('head').ball('nose',[0,.95,.66],[.065,.039,.036])
    region('head').spike('blaze',.081,[[0,1.269,.299],[0,1.348,.302],[0,1.444,.279]],.021)

    // Overlap the chevrons from the bridge of the nose to the crown.
    for(const [y,z,w,h,d] of [[1.021,.586,.062,.048,.064],[1.082,.534,.071,.066,.068],
      [1.151,.462,.106,.078,.081],[1.214,.38,.152,.093,.103],[1.235,.27,.191,.084,.127]]) {
      const edge=(x,Y,Z)=>.74*(Y-y)-.67*(Z-z)+.53*x
      const plate=region('head').ball('helm',[0,y,z],[w,h,d],edge)
      plate.sd=(X,Y,Z)=>{
        const x=abs(X), a=edge(x,Y,Z), b=.67*(Y-y)+.74*(Z-z)+.39*x
        const side=x-w-.25*a
        return max(side,abs(a)-h*.79,abs(b)-d*.73,
          (.69*(abs(a)+b)-.41*(h+d)),.71*(side+b-.45*d))
      }
    }

    const tail=region('tail')
    const curve=[[0,.46,-.16],[.014,.344,-.278],[.046,.242,-.418],[.111,.184,-.551],[.201,.174,-.69]]
    tail.tube('under',curve,.134,.065)
    for(let i=0;i<8;i++) {
      const j=i>>1, [x,y,z]=mix(curve[j],curve[j+1],(i%2)*.5)
      const r=.143-.012*i
      region('tail').ball('band',[x,y+.031,z-.028],[r,.83*r,.875*r],i)
    }
    const core=[.238,.186,-.746]
    tail.ball('mace',core,.106)
    for(let i=0;i<8;i++) {
      const a=i*PI/4, axis=V.norm([sin(a),cos(a),i%2?.58:-.58])
      tail.spike('mace',.046,[V.mad(core,axis,.071),V.mad(core,axis,.135)],.014)
    }
    tail.spike('mace',.05,[[.25,.187,-.814],[.286,.19,-.869]])
    const studs=[[1,.36,-.65],[-.46,.78,-1],[-1,-.38,-.56],[.28,-.92,-1],[.37,1,.59],[1,-.42,.38]]
      .map(axis=>V.mad(core,V.norm(axis),.102))
    for(const center of studs) region('tail',1,.006).ball('cinder',center,.041)

    for(const s of [1,-1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side
      const pec=region('body',s,.034)
      pec.ball('chest',[.109,.797,.201],[.157,.116,.108])
      pec.ball('chest',[.183,.858,.156],[.111,.119,.124])
      for(let i=0;i<3;i++)
        region('body',s).tube('rib',[[.21,.69-.081*i,.17],[.278-.014*i,.782-.081*i,.038]],.038,.052)

      const cheek=region('head',s)
      cheek.ball('jaw',[.126,1.003,.419],[.073,.076,.099])
      cheek.ball('eye',[.12,1.066,.46],[.07,.06,.064])
      region('head',s).tube('brow',[[.052,1.054,.537],[.114,1.1,.506],
        [.165,1.163,.425],[.185,1.17,.366]],.032,.041)
      const ear=region('head',s).ball('ear',[.218,1.277,.272],[.092,.164,.075])
      ear.sd=(X,y,z)=>{
        const t=(y-1.173)/.214, x=s*X-.154-.129*t, depth=z-.314+.095*t
        const r=.042+.045*sin(PI*t)-.032*t
        return max(-t*.214,(t-1)*.214,hypot(x,depth*1.36)-r,
          min(r-.023-abs(x),depth-.011,(t-.16)*.18))
      }
      tips.push({tip:[s*.283,1.387,.219],axis:V.norm([s*.4,1,-.36]),length:.02})

      const upper=region(arm,s,.028)
      upper.tube('hide',[[.296,.926,.081],[.462,.614,.018]],.123,.094)
      upper.ball('muscle',[.397,.76,.118],[.114,.138,.1])
      upper.ball('hide',[.412,.742,.022],[.105,.148,.113])
      const rim=(x,y,z)=>y-.872+.53*(x-.337)-.22*abs(z-.076)
      const cap=region(arm,s).ball('cap',[.335,.943,.076],[.186,.182,.187],rim)
      cap.sd=(X,y,z)=>{
        const x=s*X, a=x-.335, b=z-.076, t=rim(x,y,z)
        const d=max(abs(a),abs(b),.72*(abs(a)+abs(b)))-.162+.29*t
        return max(-t,d,t-.213,.75*(d+t-.129),.7*(d-t+.016))
      }
      for(const p of [[.353,.949,.214],[.423,.989,.159],[.468,.896,.06]])
        region(arm,s).ball('stud',p,.032)

      const wrist=region(arm,s)
      wrist.tube('wrap',[[.46,.618,.021],[.506,.45,.191]],.099,.11)
      for(const [x,y,z,r] of [[.547,.574,.069,.087],[.557,.496,.156,.085],[.522,.508,.239,.079],[.481,.536,.214,.061]]) {
        wrist.spike('guard',r,[[x,y,z],[x+.023,y+.084,z-.013],[x+.031,y+.173,z-.054]],.031)
      }
      const palm=region(arm,s,.013)
      palm.ball('hide',[.497,.4,.258],[.121,.103,.123])
      palm.tube('hide',[[.431,.426,.286],[.382,.415,.343]],.066,.046)
      palm.spike('gold',.036,[[.382,.418,.354],[.354,.382,.385],[.356,.316,.39]])
      for(const i of [-1,0,1]) {
        const x=.518+.077*i, y=.342-.017*i+.017*abs(i), z=.328-.051*i
        const finger=region(arm,s)
        finger.tube('finger',[[x-.011*i,.411,z-.068],[x,y,z]],.057,.047)
        finger.spike('gold',.041,[[x,y,z],[x-.005,y-.062,z+.032],
          [x-.024,y-.111+.017*abs(i),z+.049],[x-.059,y-.166+.035*abs(i),z+.063]])
      }

      const thigh=region(leg,s,.029)
      thigh.tube('muscle',[[.181,.396,-.012],[.295,.237,.086]],.141,.106)
      thigh.ball('muscle',[.254,.355,.042],[.137,.136,.143])
      thigh.ball('knee',[.295,.241,.135],[.093,.097,.078])
      thigh.tube('hide',[[.294,.229,.074],[.281,.107,-.016],[.283,.07,.016]],.099,.095)
      thigh.ball('hide',[.308,.064,.063],[.129,.087,.131])
      for(const i of [-1,0,1]) {
        const x=.331+i*.078, z=.147-.022*abs(i)-.023*i
        const toe=region(leg,s)
        toe.ball('finger',[x,.048,z],[.05,.057,.065])
        toe.spike('toe',.042,[[x,.044,z+.023],[x+.024,.042,z+.068],
          [x+.052+.01*i,.002,z+.117]],.009)
      }
    }

    let field,mesh
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.69,-.051,-.94],max:[.69,1.54,.762]}, resolution=.014
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(field.sdf(x,y,z),-y)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1500000}))
      const target=options.targetTriangles??14500
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:6500000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Coalback reduction failed: '+status)
      const topology={points:points.map(p=>p.slice()),faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Coalback',fur:false,bounds,resolution,topology})
      for(const {tip,axis,length} of tips) {
        for(const p of mesh.points) {
          const t=fade(.044,.005,V.dist(p,tip))
          if(!t) continue
          const along=V.dot(V.sub(p,tip),axis)
          for(let i=0;i<3;i++) p[i]+=t*(length*axis[i]+.61*(tip[i]+along*axis[i]-p[i]))
        }
      }
      for(const p of mesh.points) if(p[1]<.001) p[1]=0
      mesh.sampleSurface=sampleSurface
    }

    function sampleSurface(p,n) {
      const [X,y,z]=p, x=abs(X)
      const {material,tag,distance}=field.surfaceAt(X,y,z)
      const {kind,detail}=material
      const brush=strokes(B,x+.29*z,y-.39*x,z+.24*y)
      const light=fade(-.81,.92,n[1]+.26*n[2]-.13*n[0]+brush)
      const ramp=(a,b)=>mix(a,b,light)
      const ink=[54,24,29], clay=ramp([113,44,34],[197,94,53])
      const cream=ramp([159,103,69],[244,216,162])
      const iron=ramp([65,36,38],[142,79,68])
      const coal=ramp([49,34,39],[124,99,96])
      let c=clay, shade=1, roughness=.61, emission=[0,0,0]
      const seam=d=>mix(ink,c,fade(.001,.011,abs(d)))
      if(kind==='basalt'||kind==='mace'||kind==='cinder') {
        let f
        if(kind==='basalt') f=fault(X,y,z)
        else if(kind==='cinder') f=abs(V.dist(p,core)-.112)
        else {
          const [a,b,d]=V.sub(p,core)
          const rim=min(...studs.map(center=>V.dist(p,center)))-.041
          f=min(abs(rim),abs(a+.37*b-.026),abs(b-.23*a+.021),abs(d+.41*b-.01))
        }
        const hot=kind==='basalt'?.55+.45*fade(.446,.855,y):1
        const glow=fade(.012,.0025,f)*hot
        c=mix(ink,coal,fade(.004,.032,f))
        c=mix(c,[223,66,16],hot*fade(.04,.005,f))
        c=mix(c,[255,142,25],glow)
        emission=[glow,glow*.192,glow*.014]
        roughness=.48
      }
      if(kind==='fire') {
        const heat=fade(1,.02,detail(y,z)+.35*x/.053)
        c=mix([198,48,12],[255,202,38],heat)
        emission=[.18+.59*heat,.008+.21*heat*heat,.002]
      }
      if(kind==='blaze') {
        const gold=fade(1.41,1.319,y+1.22*x)
        c=mix(mix([255,89,9],[177,19,10],fade(1.38,1.455,y)),[255,212,48],gold)
        emission=[.11+.78*gold+.29*fade(1.449,1.384,y),.005+.36*gold,.002]
      }
      if(kind==='under'||kind==='band') {
        c=kind==='under'?mix(cream,iron,.44):mix(coal,iron,fade(3,7,detail))
        shade*=.7+.3*fade(-.23,.5,n[1])
        const band=(.51*y-.81*z+.31*X)%.093
        c=mix(c,ink,.62*fade(.009,0,abs(band-.045)))
      }
      if(kind==='belly'||kind==='chest'||kind==='jaw') c=cream
      if(tag==='body'&&kind==='hide') {
        const bib=.232-.17*abs(y-.78)-x
        c=mix(c,cream,fade(-.008,.013,bib)*fade(.103,.179,z)*fade(1.004,.923,y))
      }
      if(kind==='chest') {
        shade*=1-.24*fade(.021,.001,x)
        shade*=1-.31*fade(-.33,-.88,n[1])
      }
      if(kind==='rib'||kind==='wrap') {
        c=iron
        if(kind==='wrap') c=seam((y-.69*z+.7)%.089-.044)
      }
      if(kind==='cap') {
        const t=detail(x,y,z)
        c=mix(iron,clay,.25)
        c=seam(t-.022)
        shade*=.72+.28*fade(.004,.018,t)
      }
      if(kind==='stud'||kind==='guard'||kind==='helm'||kind==='brow'||kind==='band') {
        const slate=ramp([37,29,40],[88,77,86])
        if(kind==='stud') c=coal
        if(kind==='guard') {
          c=mix(mix(iron,clay,.61),slate,.36)
          c=seam((y-.81*abs(x-.535)+.22*z)%.112-.06)
        }
        if(kind==='helm'||kind==='brow') c=mix(iron,slate,.37)
        shade*=.62+.38*fade(-.67,.16,n[1])
        if(kind==='helm') {
          c=seam(detail(x,y,z)+.042)
          shade*=1-.19*fade(.006,0,x)
        }
        roughness=.43
      }
      if(kind==='muscle'||kind==='hide'&&tag!=='head') {
        const u=x+.49*z, v=y-.55*x+.26*z
        const row=Math.floor(v/.051)
        const d=hypot(((u+.033*(row%2)+1.32)%.066-.033)/.037,(v/.051-row-.54)*2)
        const scales=fade(.6,.91,d)*fade(1.08,.96,d)*fade(.7,.23,v/.051-row)
        shade*=1-.21*scales
      }
      if(tag==='head'&&kind==='hide'&&y>1.181&&z>.168) {
        c=mix(clay,iron,fade(1.181,1.233,y))
        const arch=abs(y-1.289+.37*x+.32*(z-.31))
        shade*=1-.4*fade(.009,.001,arch)
      }
      if(kind==='ear') {
        const t=(y-1.173)/.214
        const rim=.019+.041*sin(PI*t)-.031*t-abs(x-.154-.129*t)
        c=mix(clay,mix(ink,[174,74,59],t),fade(-.009,.007,rim)*fade(.308,.324,z+.095*t))
      }
      if(kind==='nose') {
        c=ramp([173,75,60],[255,161,125])
        c=mix(c,ink,fade(.012,.005,hypot(x-.033,y-.949-.54*(x-.033))))
        roughness=.35
      }
      if(kind==='jaw'&&z>.395) {
        const u=x+.53*(.661-z)
        const lip=.901+.067*fade(.045,.235,u)+.061*X
        const corner=.963-.38*(u-.235)+.061*X
        const grin=fade(.007,.001,abs(y-lip))*fade(.249,.23,u)
        const end=fade(.006,.001,abs(y-corner))*fade(.033,.015,abs(u-.249))
        c=mix(c,ink,max(grin,end))
      }
      if(tag==='head'&&z>.37&&y>1.004&&kind!=='brow'&&kind!=='helm') {
        const u=x+.59*(.52-z)-.129, v=y-1.064
        const orbit=hypot(u/.058,v/.047)
        const lid=v-.007-.69*u
        if(orbit<1.21 && lid<.014) {
          const pupil=hypot((u-.002)/.026,(v+.004)/.033)
          const gleam=fade(.014,.007,hypot(u-.002+.01*Math.sign(X),v-.001))
          c=mix([255,221,71],[211,92,12],fade(-.036,.018,v))
          c=mix(c,[31,13,16],max(fade(1.11,.89,pupil),fade(.87,1.03,orbit),fade(-.008,.003,lid)))
          c=mix(c,[255,255,241],gleam)
          const glow=.18*fade(1,.88,orbit)*fade(.92,1.08,pupil)
          return {color:c.map(a=>(a/255)**2.2),normal:n,roughness:.24,metallic:0,emission:[glow,.59*glow,0]}
        }
      }
      if(kind==='gold'||kind==='toe') {
        const tip=kind==='toe'?fade(.074,.012,y):fade(.363,.203,y)
        c=mix([164,83,36],kind==='toe'?[255,226,169]:[255,212,76],.28+.34*tip+.38*light)
        roughness=.32
      }
      const blocked=t=>fade(t,.002,field.sdf(X+t*n[0],y+t*n[1],z+t*n[2])-distance)
      shade*=.83*(1+.55*brush)*(1-.21*blocked(.04)-.22*blocked(.114))
      return {color:c.map(a=>min(1,a*shade/255)**2.2),normal:n,roughness,metallic:0,emission}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.72,0],dist:3.5,pitch:.1,yaw:.45}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3, rise=.013*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      for(const side of ['L','R']) pup.pose['leg'+side]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.9*sin(a),4*cos(a),sin(a)]}
      pup.pose.tail={rot:[3*cos(a),9*sin(a),0]}
      pup.pose.armL={rot:[3*sin(a),0,1.6*cos(a)]}
      pup.pose.armR={rot:[-3*sin(a),0,-1.6*cos(a)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    const names=Object.keys(parts)
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)) throw new Error('Missing Coalback joint')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:0}))
    if(model.joints.length!==7) throw new Error('Expected seven Coalback joints')
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,10)
    for(const [i,p] of mesh.points.entries()) if(p[1]===0) skin[i]=weights[i]
    if(skin.some(row=>!row.length||row.some(([i,w])=>!names[i]||w<0||!Number.isFinite(w))))
      throw new Error('Invalid Coalback skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'coalback',name:'Coalback',seed:47,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
