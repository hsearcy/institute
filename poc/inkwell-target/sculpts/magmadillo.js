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
  if(size<=points.length*.99) throw new Error('Disconnected Magmadillo part')
  console.log('Connected vertices',size,'/',points.length)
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
    joint('body',[0,.61,0])
    joint('head',[0,1.238,.276],.18)
    joint('tail',[0,.541,-.266],.19)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.37,1.157,.028],.18)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.189,.547,0],.168)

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


    // Convex armour with eight sloping side faces and a broken bevel.
    const oct=(u,v)=>max(abs(u),abs(v),.72*(abs(u)+abs(v)))
    function rock(tag,s,p,r,kind,slope=0) {
      const [a,b,c]=p, [w,h,d]=r
      const local=(x,y,z)=>[abs(x-a)/w,(y-b+slope*(x-a))/h,abs(z-c)/d]
      const block=region(tag,s).ball(kind,p,hypot(w,h,d),local)
      block.sd=(X,y,z)=>{
        const [u,v,t]=local(s*X,y,z)
        return min(w,h,d)*(max(oct(u,t),oct(v,t),oct(u,v),.603*(u+abs(v)+t))-1)
      }
    }

    const body=region('body',1,.046)
    body.ball('hide',[0,.714,0],[.279,.329,.234])
    body.ball('hide',[0,1.049,.021],[.37,.323,.293])
    body.tube('hide',[[0,1.15,.112],[0,1.241,.342]],.25,.181)
    for(let i=0;i<4;i++) {
      const h=.841-.116*i, d=.237-.027*i
      const edge=(x,y)=>y-h-.43*x
      const plate=region('body').ball('rib',[0,h,d],.348,edge)
      plate.sd=(X,y,z)=>{
        const x=abs(X), v=edge(x,y), u=x/(.265-.025*i), w=z-d+.55*x*u
        return max(x-.263+.026*i-.35*v,abs(v)-.079,abs(w)-.091,
          .71*(w+abs(v)-.135),.63*(w+x+.026*i-.247))
      }
    }

    // Measure the gap to the next cell on the dome for both relief and heat.
    const cells=[]
    for(let col=0;col<=5;col++) {
      const a=col*PI/5
      for(let j=-2+(col%2)*.5;j<=2;j++) {
        const lat=.493*j+.029*cos(3*a)
        cells.push([sin(a)*cos(lat),sin(lat),-cos(a)*cos(lat)])
      }
    }
    cells.push([0,1,0],[0,-1,0])
    function fault(u,v,w) {
      let first=-2, second=-2
      for(const cell of cells) {
        const d=u*cell[0]+v*cell[1]+w*cell[2]
        if(d>first) {second=first;first=d}
        else if(d>second) second=d
      }
      return first-second
    }
    const shellFault=(x,y,z)=>fault(x/.431,(y-1.044-.41*min(x,.18))/.557,(z+.137)/.41)
    const shell=region('body').ball('shell',[0,1.044,-.137],[.431,.557,.41])
    const hull=shell.sd
    shell.sd=(X,y,z)=>{
      const d=hull(X,y,z)
      if(abs(d)>.054) return d
      const f=shellFault(abs(X),y,z)
      return d+.021*fade(.029,.005,f)+.024*fade(.093,.015,f)
    }
    for(const [a,h,sweep] of [[-.33,.134,.061],[.047,.161,.096],[.523,.149,.079],[.975,.13,.071],[1.382,.096,.061]]) {
      const y=1.044+.54*cos(a), z=-.137-.41*sin(a)
      const profile=(Y,Z)=>{
        const t=((Y-y)*cos(a)-(Z-z)*sin(a))/h
        return [t,(Y-y)*sin(a)+(Z-z)*cos(a)+sweep*t]
      }
      const fin=region('body').ball('fire',[0,y,z],.27,profile)
      fin.sd=(x,Y,Z)=>{
        const [t,along]=profile(Y,Z)
        const width=1-.9*t-.13*sin(PI*t)
        return max(-.089-h*t,h*(t-1),oct(x,along*.62)-.078*width)
      }
      tips.push({tip:[0,y+h*cos(a)-sweep*sin(a),z-h*sin(a)-sweep*cos(a)],
        axis:V.norm([0,h*cos(a)-sweep*sin(a),-h*sin(a)-sweep*cos(a)]),length:.019})
    }

    const head=region('head',1,.022)
    head.ball('hide',[0,1.281,.366],[.187,.19,.188])
    head.ball('jaw',[0,1.164,.437],[.17,.123,.163])
    head.tube('jaw',[[0,1.187,.459],[0,1.128,.604],[0,1.119,.669]],.131,.077)
    head.ball('jaw',[0,1.088,.621],[.096,.061,.103])
    region('head').ball('nose',[0,1.164,.704],[.064,.042,.047])

    // Shingled nasal bridge.
    for(const [y,z,w,h,d] of [[1.193,.66,.067,.052,.069],[1.255,.599,.072,.069,.067],
      [1.324,.523,.106,.081,.081],[1.388,.44,.152,.093,.103],[1.412,.334,.174,.087,.127]]) {
      const edge=(x,Y,Z)=>.74*(Y-y)-.67*(Z-z)+.53*x
      const plate=region('head').ball('helm',[0,y,z],[w,h,d],edge)
      plate.sd=(X,Y,Z)=>{
        const x=abs(X), a=edge(x,Y,Z), b=.67*(Y-y)+.74*(Z-z)+.39*x
        const side=x-w-.25*a
        return max(side,abs(a)-h*.79,abs(b)-d*.73,
          (.69*(abs(a)+b)-.41*(h+d)),.71*(side+b-.45*d))
      }
    }


    const curve=[[0,.562,-.172],[0,.432,-.341],[0,.296,-.507],[0,.242,-.687],[0,.245,-.866]]
    region('tail').tube('under',curve,.14,.066)
    for(let i=0;i<8;i++) {
      const j=i>>1, [x,y,z]=mix(curve[j],curve[j+1],(i%2)*.5)
      const r=.151-.012*i
      rock('tail',1,[x,y+.032,z-.031],[r,.865*r,.99*r],'band')
    }
    const core=[0,.266,-.955]
    const tail=region('tail')
    tail.ball('mace',core,.15)
    for(let i=0;i<6;i++) {
      const a=i*PI/3+PI/6, axis=[sin(a),cos(a),0]
      tail.spike('spike',.068,[V.mad(core,axis,.106),V.mad(core,axis,.219)],.018)
    }
    for(const axis of [[0,0,-1],[1,0,0],[-1,0,0],[0,1,0]])
      region('tail').ball('stud',V.mad(core,axis,.14),.042)

    // The fault lines wrap around the forearm as it pitches forward.
    const bracer=(x,y,z)=>[x-.598-.09*(.746-y),.844*(y-.746)-.536*(z-.133),.536*(y-.746)+.844*(z-.133)]
    const crack=(u,v,w)=>{
      const a=Math.atan2(u,w)*.16+.23*v
      const mid=abs((a+1.132)% .251-.1255)
      const d=abs(mid-.051-.42*min(.123,abs(v-.024)))
      return min(d,max(mid-.054,abs(v-.024-.36*mid)))
    }
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side
      const pec=region('body',s,.022)
      pec.tube('chest',[[.095,1.003,.247],[.245,1.093,.171]],.122,.113)
      pec.ball('chest',[.173,1.059,.206],[.169,.132,.136])
      region('body',s).spike('blaze',.083,[[.163,1.396,.056],[.203,1.497,.028],[.226,1.576,-.021]])

      const cheek=region('head',s)
      cheek.ball('jaw',[.111,1.163,.484],[.071,.079,.103])
      cheek.ball('eye',[.113,1.244,.533],[.067,.061,.067])
      region('head',s).tube('brow',[[.052,1.231,.608],[.108,1.287,.584],
        [.166,1.346,.485],[.173,1.365,.387]],.032,.037)
      const ear=region('head',s).ball('ear',[.183,1.391,.361],.159)
      ear.sd=(X,y,z)=>{
        const t=(y-1.298)/.2, x=s*X-.148-.082*t, depth=z-.41+.077*t
        const r=.04+.036*sin(PI*t)-.032*t
        return max(-t*.2,(t-1)*.2,hypot(x,depth*1.36)-r,
          min(r-.021-abs(x),depth-.011,(t-.16)*.18))
      }

      const upper=region(arm,s,.028)
      upper.tube('muscle',[[.38,1.151,.026],[.531,.857,-.011]],.153,.117)
      upper.ball('muscle',[.482,.984,.054],[.147,.177,.129])
      for(let i=0;i<2;i++) {
        const cx=.445+.026*i, cy=1.057+.061*i
        const rim=(x,y,z)=>y-cy+.27*(x-cx)-.57*abs(x-cx)+.31*abs(z)
        const cap=region(arm,s).ball('cap',[cx,cy+.1,0],.39,rim)
        cap.sd=(X,y,z)=>{
          const x=s*X, t=rim(x,y,z), a=x-cx
          const d=oct(a,z*.94)-.17-.031*i+.24*t
          return max(-t,d,t-.253,.73*(d+t-.171),.7*(d-t+.023))
        }
      }
      region(arm,s).spike('spike',.081,[[.478,1.296,.052],[.587,1.422,.067]])
      region(arm,s).spike('spike',.078,[[.551,1.228,-.082],[.695,1.287,-.144]])
      for(const p of [[.443,1.232,.175],[.387,1.142,.196],[.593,1.153,.129],[.446,1.231,-.187]])
        rock(arm,s,p,[.037,.037,.037],'stud')

      upper.tube('muscle',[[.546,.872,-.033],[.605,.544,.252]],.112,.128)
      const guard=region(arm,s).ball('guard',[.598,.746,.133],.365)
      guard.sd=(X,y,z)=>{
        const [u,v,w]=bracer(s*X,y,z)
        const d=oct(u,w)-.165-.043*v+.022*fade(.041,.002,crack(u,v,w))
        return max(d,-v-.2+.4*abs(u),v-.18,.72*(d-v-.15),.72*(d+v-.134))
      }
      for(const [x,y,z,r] of [[.666,.793,.053,.097],[.559,.776,.191,.084],[.71,.715,.125,.063]]) {
        region(arm,s).spike('guard',r,[[x,y,z],[x+.022,y+.085,z-.011],[x+.051,y+.17,z-.047]],.026)
      }
      const palm=region(arm,s,.013)
      palm.ball('hide',[.591,.503,.287],[.142,.11,.123])
      palm.tube('hide',[[.514,.532,.316],[.476,.515,.394]],.071,.049)
      palm.spike('gold',.041,[[.476,.527,.397],[.437,.491,.437],[.43,.405,.447]])
      for(const i of [-1,0,1]) {
        const x=.603+.084*i, y=.412-.018*i+.013*abs(i), z=.36-.061*i
        const finger=region(arm,s)
        finger.tube('finger',[[x-.018*i,.502,z-.067],[x,y,z]],.063,.055)
        finger.spike('gold',.047,[[x,y,z],[x-.003,y-.081,z+.035],
          [x-.042,y-.148+.016*abs(i),z+.06],[x-.113,y-.203+.036*abs(i),z+.088]])
      }

      const legMass=region(leg,s,.03)
      legMass.tube('muscle',[[.164,.537,-.024],[.312,.343,.084]],.15,.11)
      legMass.ball('muscle',[.252,.462,.004],[.141,.16,.16])
      legMass.tube('hide',[[.301,.346,.087],[.326,.207,-.041],[.336,.096,.005]],.117,.116)
      rock(leg,s,[.272,.469,.136],[.104,.149,.083],'thigh',.42)
      rock(leg,s,[.316,.344,.16],[.096,.098,.075],'knee')
      rock(leg,s,[.324,.213,.003],[.153,.14,.162],'boot',.13)
      rock(leg,s,[.326,.211,.106],[.126,.119,.086],'boot',.08)
      legMass.ball('hide',[.343,.064,.061],[.147,.098,.156])
      for(const i of [-1,0,1]) {
        const x=.35+i*.09, z=.155-.024*abs(i)-.019*i
        const toe=region(leg,s)
        toe.ball('hide',[x,.048,z],[.057,.068,.075])
        toe.spike('toe',.053,[[x,.043,z+.023],[x+.019,.031,z+.083],
          [x+.041+.014*i,.003,z+.132]],.006)
      }
    }
    let field,mesh
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.858,-.057,-1.19],max:[.858,1.83,.819]}, resolution=.017
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(field.sdf(x,y,z),-y)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1600000}))
      const target=options.targetTriangles??15000
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:8000000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Magmadillo reduction failed: '+status)
      const topology={points:points.map(p=>p.slice()),faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Magmadillo',fur:false,bounds,resolution,topology})
      for(const {tip,axis,length} of tips) {
        for(const p of mesh.points) {
          const t=fade(.044,.005,V.dist(p,tip))
          if(!t) continue
          const along=V.dot(V.sub(p,tip),axis)
          for(let i=0;i<3;i++) p[i]+=t*(length*axis[i]+.61*(tip[i]+along*axis[i]-p[i]))
        }
      }
      for(const p of mesh.points) {
        if(p[2]>-.25) p[1]=max(0,p[1]-.009*fade(.074,.009,p[1]))
      }
      mesh.sampleSurface=sampleSurface
    }

    function sampleSurface(p,n) {
      const [X,y,z]=p, x=abs(X)
      const {material,tag,distance}=field.surfaceAt(X,y,z)
      const {kind,detail}=material
      const brush=strokes(B,x+.29*z,y-.39*x,z+.24*y)
      const light=fade(-.82,.94,n[1]+.26*n[2]-.13*n[0]+brush)
      const ramp=(a,b)=>mix(a,b,light)
      const ink=[35,17,26], clay=ramp([94,40,34],[177,91,63])
      const iron=ramp([56,36,42],[149,93,79])
      const coal=ramp([38,27,36],[109,94,98])
      let c=clay, shade=1, roughness=.62, metallic=0, emission=[0,0,0]
      function lava(d,heat=1) {
        const rim=heat*fade(.038,.006,d), fire=heat*fade(.014,.004,d)
        c=mix(mix(c,[235,56,7],rim),[255,193,34],fire)
        emission=[.28*rim+.72*fire,.01*rim+.31*fire**2,.006*fire]
      }
      const line=d=>shade*=1-.47*fade(.009,.001,abs(d))+.17*fade(.008,.001,abs(d-.011))
      if(kind==='shell'||kind==='guard'||kind==='mace') {
        let d
        if(kind==='shell') d=shellFault(x,y,z)
        if(kind==='guard') d=crack(...bracer(x,y,z))
        if(kind==='mace') {
          // Six square faces meet eight hexagons along straight seams.
          const [u,v,w]=V.sub(p,core).map(abs)
          const gap=max(u,v,w)-(u+v+w)/Math.sqrt(3)
          d=1.48*min(abs(gap),max(gap,1.155*min(u,v,w)))
        }
        c=mix(iron,coal,fade(0,.069,d))
        shade*=.75+.25*fade(0,.057,d)
        lava(d,kind==='shell'?.33+.67*fade(.655,1.05,y):1)
        metallic=.14*fade(.01,.038,d)
        roughness=.47-.06*light
      }
      if(kind==='fire'||kind==='blaze') {
        const [t,along]=kind==='fire'?detail(y,z):[(y-1.431)/.178,x-.201]
        const edge=t+8*abs(along)
        const gold=fade(.63,.16,edge)
        const burn=max(fade(.67,1.02,edge),fade(.15,-.09,t))
        c=mix(mix([246,65,8],[255,175,25],gold),iron,burn)
        emission=[(.48+.42*gold)*(1-burn),(.025+.15*gold**2)*(1-burn),0]
      }
      if(kind==='rib'||kind==='chest') {
        c=kind==='rib'?mix(iron,coal,.52):coal
        if(kind==='rib') line(detail(x,y)+.051)
        shade*=1-.27*fade(.021,.001,x)
        if(y>.748&&z>.093) {
          const v=y-.88-.19*x
          const star=abs(v)+.36*x-.027-.068*max(0,1-x/.056)
          const seam=abs(v+.042*fade(.125,.166,x))-.007
          const fork=abs(x-.154-.66*(y-.801))-.003
          const d=min(star,max(seam,x-.215),max(fork,y-.865))
          lava(d)
        }
        if(kind==='chest'&&z>.241)
          lava(max(abs(y-.959-.81*(x-.163))-.002,abs(x-.19)-.026),.64)
      }
      if(kind==='cap') {
        const t=detail(x,y,z)
        metallic=.16
        roughness=.46-.08*light
        c=mix([156,85,67],coal,fade(.02,.075,t))
        line(t-.045)
        line(t-.218)
      }
      if(['stud','spike','finger','thigh','knee','boot','band','brow','helm'].includes(kind)) {
        c=mix(coal,iron,kind==='finger'?.68:.24)
        roughness=.46
        if(kind==='stud') {metallic=.39;roughness=.32}
        if(['spike','thigh','knee','boot','band'].includes(kind)) {
          metallic=.14
          roughness-=.07*light
        }
        if(kind==='helm') {line(detail(x,y,z)+.042);line(x);c=coal}
        if(kind==='boot') line(y-.147-.44*abs(x-.324))
        if(kind==='band') line(z+.65*y+.21*x+.11)
        if(typeof detail==='function'&&kind!=='helm') {
          const [u,v,w]=detail(x,y,z)
          const bevel=max(oct(u,v),oct(w,v),oct(u,w))-.603*(u+abs(v)+w)
          shade*=1+.19*fade(.134,.005,abs(bevel))
          if(kind==='stud') shade*=.74+.39*light
          if(kind==='band') line(.078*(abs(v)-.67))
        }
      }
      if(kind==='muscle'||kind==='hide') {
        const u=x+.49*z, v=y-.55*x+.26*z
        const row=Math.floor(v/.065)
        const d=hypot(((u+.041*(row%2)+1.64)%.082-.041)/.044,(v/.065-row-.54)*2)
        shade*=1-.11*fade(.6,.91,d)*fade(1.08,.96,d)*fade(.7,.23,v/.065-row)
      }
      if(tag.startsWith('arm')&&kind==='hide') c=mix(iron,clay,.33)
      if(kind==='ear') {
        const t=(y-1.298)/.2
        const rim=.019+.036*sin(PI*t)-.032*t-abs(x-.148-.082*t)
        c=mix(iron,mix(ink,[205,85,48],t),fade(-.008,.007,rim)*fade(.41,.428,z+.077*t))
      }
      if(kind==='nose') {
        c=mix(iron,clay,.47)
        c=mix(c,ink,fade(.014,.006,hypot(x-.033,y-1.155-.54*(x-.033))))
        roughness=.39
      }
      if(kind==='jaw'&&z>.424) {
        const u=x+.46*(.732-z)
        const lip=1.082+.016*fade(.02,.056,u)-.011*fade(.056,.093,u)+.07*fade(.096,.239,u)
        c=mix(c,ink,fade(.009,.003,abs(y-lip))*fade(.251,.219,u))
      }
      if(tag==='head'&&z>.427&&y>1.183&&kind!=='brow'&&kind!=='helm') {
        const u=x+.62*(.592-z)-.111, v=y-1.243
        const orbit=hypot(u/.054,(v-.38*u)/.031)
        const lid=v-.012-.73*u
        if(orbit<1.53) {
          const pupil=fade(.017,.009,hypot(u+.005,.66*v))
          const gleam=fade(.009,.004,hypot(u+.013,v-.002))
          const glow=fade(1.04,.83,orbit)*fade(.004,-.006,lid)*(1-pupil)
          c=mix(ink,mix([255,234,82],[255,99,7],fade(-.023,.018,v)),glow)
          c=mix(c,[255,255,241],gleam)
          return {color:c.map(a=>(a/255)**2.2),normal:n,roughness:.24,metallic:0,emission:[.67*glow,.29*glow,0]}
        }
      }
      if(kind==='gold'||kind==='toe') {
        const tip=kind==='toe'?fade(.084,.012,y):fade(.452,.214,y)
        c=mix([174,71,22],kind==='toe'?[255,228,164]:[255,218,54],.17+.46*tip+.37*light)
        if(kind==='gold') emission=[.57*tip,.134*tip,.003]
        roughness=.33
      }
      const blocked=t=>fade(t,.002,field.sdf(X+t*n[0],y+t*n[1],z+t*n[2])-distance)
      shade*=.84*(1+.8*brush)*(1-.25*blocked(.045)-.26*blocked(.124))
      return {color:c.map(a=>min(1,a*shade/255)**2.2),normal:n,roughness,metallic,emission}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.86,0],dist:3.5,pitch:.1,yaw:.45}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3.2, rise=.021*sin(a)-.004*sin(2*a)
      pup.pose.body={pos:[0,rise,0]}
      for(const side of ['L','R']) pup.pose['leg'+side]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.9*sin(a),4*cos(a),sin(a)]}
      pup.pose.tail={rot:[1.6*cos(a),9*sin(a),0]}
      pup.pose.armL={rot:[3*sin(a),0,1.6*cos(a)]}
      pup.pose.armR={rot:[-3*sin(a),0,-1.6*cos(a)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3.2,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    const names=Object.keys(parts)
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)) throw new Error('Missing Magmadillo joint')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:0}))
    if(model.joints.length!==7) throw new Error('Expected seven Magmadillo joints')
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,10)
    for(const [i,p] of mesh.points.entries()) if(p[1]<.18 && p[2]>-.25) skin[i]=weights[i]
    if(skin.some(row=>!row.length||row.some(([i,w])=>!names[i]||w<0||!Number.isFinite(w))))
      throw new Error('Invalid Magmadillo skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'magmadillo',name:'Magmadillo',seed:47,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
