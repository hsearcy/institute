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
  if(size<points.length*.99) throw new Error('Disconnected Knuckrill part')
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
    joint('body',[0,.39,0])
    joint('head',[0,.78,.042],.114)
    joint('tail',[0,.365,-.121],.101)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.198,.686,.001],.09)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.109,.344,0],.096)

    const V=K.V
    const coat=(kind,detail)=>({r:[1,2,3,4],kind,detail})
    const ball=(tag,kind,p,r,ax,detail)=>S.ball(p,r,coat(kind,detail),{tag,ax,res:.019})
    const tube=(tag,kind,path,r,end)=>S.tube(path,r,end,coat(kind),{tag,res:.015})
    function frame(direction) {
      const v=V.norm(direction), u=V.norm(V.cross(v,[0,0,1]))
      return [u,v,V.cross(u,v)]
    }
    ball('body','joint',[0,.547,0],[.168,.25,.129])
    ball('body','joint',[0,.366,0],[.139,.113,.115])
    tube('body','joint',[[0,.65,0],[0,.829,.06]],.157,.121)

    // Flare each shell towards a chevron lip. The paint follows the same edge.
    function shield(tag,kind,base,z,w,h,d) {
      const edge=(x,y)=>y-base-.29*min(x,w*.52)+.38*max(0,x-w*.52)
      const plate=ball(tag,kind,[0,base+h*.42,z],[w,h*.64,d],null,edge)
      plate.sd=(X,y,Z)=>{
        const x=abs(X), v=edge(x,y), a=x/w, b=abs(Z-z)/d
        const side=(max(a+.19*b,b+.24*a,.77*a+.79*b)-1)*w+(tag==='head'?.66:.24)*v
        return max(-v,v-h,side,(side-v+.017)*.71,(side+v-h+.053)*.71)
      }
    }
    shield('body','shell',.365,-.067,.152,.152,.117)
    shield('body','shell',.455,-.079,.179,.171,.14)
    shield('body','shell',.553,-.081,.198,.18,.153)
    shield('body','trim',.68,-.067,.211,.167,.169)
    shield('body','shell',.794,-.035,.209,.168,.196)
    shield('head','shell',.88,-.039,.208,.096,.193)
    for(const [y,w,z] of [[.298,.095,.067],[.37,.116,.081],[.449,.134,.093],[.53,.148,.104]]) {
      const belly=ball('body','ivory',[0,y,z],[w,.075,.073])
      const sd=belly.sd
      belly.sd=(x,Y,Z)=>{
        const v=Y-y-.42*abs(x)
        return max(sd(x,Y-.42*abs(x),Z),-v-.051,Z-z-.078+.17*abs(x)-.21*v)
      }
    }

    ball('head','mask',[0,.895,.105],[.211,.167,.19])
    ball('head','jaw',[0,.814,.156],[.184,.097,.158])
    const helm=ball('head','helm',[0,.922,.055],[.233,.183,.241])
    helm.sd=(X,y,z)=>{
      const x=abs(X), a=x/.233, b=abs(z-.055)/.266
      const top=y-1.115+.31*x+.21*abs(z-.055)
      const rim=.832+.81*min(x,.145)-1.29*max(0,x-.145)-.5*max(0,.237-z)-y
      const side=(max(a+.12*b,b+.26*a,.717*(a+b))-1)*.225+.24*(y-.907)
      return max(top,side,rim,.82-y,(side+top+.071)*.71,(side+max(.82-y,rim)+.009)*.71)
    }

    // The abdomen bends from a vertical root to a nearly horizontal tail.
    const tailPath=[[0,.373,-.106],[0,.308,-.2],[0,.25,-.318],[0,.216,-.447]]
    tube('tail','ivory',tailPath,.107,.047)
    for(const [y,z,w,slope] of [[.384,-.165,.133,.96],[.321,-.236,.12,.69],
      [.288,-.309,.107,.43],[.267,-.381,.092,.23],[.25,-.445,.075,.16]]) {
      const ax=frame([0,1,-slope])
      const edge=(Y,Z)=>ax[2][1]*(Y-y)+ax[2][2]*(Z-z)+.044
      const scale=ball('tail','scale',[0,y,z],[w,w*.74,.092],ax,edge)
      scale.sd=(x,Y,Z)=>{
        const h=edge(Y,Z), top=ax[1][1]*(Y-y)+ax[1][2]*(Z-z)
        const side=hypot(x,top*1.43)-w+.16*h
        return max(-h,h-.132,side,(side-h+.019)*.707)
      }
    }
    for(let i=-2;i<=2;i++) {
      const angle=i*.44, length=.22-.015*abs(i)
      const axis=[sin(angle),-.565*cos(angle),-.825*cos(angle)]
      const base=[i*.017,.241,-.444]
      const u=[cos(angle),.565*sin(angle),.825*sin(angle)]
      ball('tail','fin',V.mad(base,axis,length*.5),[.04,length*.5,.024],
        [u,axis,V.cross(u,axis)],{axis,base,length,u})
    }

    const feeler=[[.051,.968,.257],[.078,1.055,.244],[.113,1.139,.205],
      [.166,1.214,.134],[.231,1.256,.053],[.282,1.252,-.011],
      [.318,1.231,-.053],[.347,1.202,-.084]]
    for(const s of [-1,1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side
      const mirror=([x,y,z])=>[s*x,y,z]
      const chest=ball('body','chest',mirror([.077,.632,.12]),[.095,.097,.078])
      chest.sd=(X,y,z)=>{
        const x=s*X, v=y-.625-.27*x, side=abs(x-.077)-.084-.11*v
        const front=z-.202+.26*x-.08*v
        return max(side,abs(v)-.072,front,.077-z,(front+abs(v)-.04)*.707,
          (side+front+.025)*.707,(side+abs(v)-.027)*.707)
      }
      ball('head','mask',mirror([.102,.896,.231]),[.082,.074,.062])
      ball('head','jaw',mirror([.121,.831,.204]),[.07,.055,.064])
      tube('head','brow',[[.039,.873,.296],[.094,.94,.277],[.143,.974,.239],
        [.202,.991,.176]].map(mirror),t=>.011+.025*sin(PI*t),0)
      for(let i=1;i<feeler.length;i++) {
        const a=mirror(feeler[i-1]), b=mirror(feeler[i])
        const r=.023-.0015*i
        tube('head','gold',[a,b],r*.81,i===feeler.length-1?.007:r)
      }

      tube(arm,'jade',[[.21,.671,0],[.317,.541,-.021]].map(mirror),.073,.06)
      ball(arm,'shoulder',mirror([.223,.699,-.001]),[.092,.087,.097])
      ball(arm,'joint',mirror([.327,.518,-.009]),.065)
      tube(arm,'bracer',[[.34,.51,.009],[.349,.533,.096],[.335,.594,.197]].map(mirror),.068,.092)
      tube(arm,'blue',[[.374,.54,.068],[.405,.556,-.038],[.407,.575,-.087]].map(mirror),.055,.011)
      const wrist=frame([-.23*s,.68,.74])
      const cuff=ball(arm,'cuff',mirror([.334,.599,.197]),[.103,.052,.103],wrist)
      cuff.sd=(x,y,z)=>{
        const [u,v,w]=cuff.sourceLocal([x,y,z])
        const a=hypot(u,w)-.101, b=abs(v)-.039
        return max(a,b,(a+b+.011)*.707)
      }
      ball(arm,'glove',mirror([.308,.707,.303]),[.115,.142,.114],frame([-.24*s,1,.52]))
      ball(arm,'thumb',mirror([.219,.698,.265]),[.056,.071,.065],frame([.34*s,1,.7]))

      tube(leg,'thigh',[[.121,.347,-.005],[.171,.298,.029],[.215,.222,.073]].map(mirror),.098,.078)
      ball(leg,'joint',mirror([.217,.213,.064]),.068)
      ball(leg,'knee',mirror([.225,.222,.126]),[.05,.056,.048])
      tube(leg,'shin',[[.218,.177,.052],[.224,.121,-.006],[.237,.06,.02]].map(mirror),.071,.056)
      ball(leg,'ankle',mirror([.237,.069,.024]),[.073,.043,.074])
      ball(leg,'blue',mirror([.24,.044,.046]),[.079,.062,.103])
      for(const i of [-1,1]) {
        const x=.253+.036*i, z=.109-.012*i
        tube(leg,'toe',[[x,.034,z],[x+.015,.027,z+.038],[x+.033+.012*i,.009,z+.065]].map(mirror),.037,.012)
      }
    }

    let field,mesh
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.48,-.05175,-.67],max:[.48,1.303,.47]}, resolution=.0115
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(field.sdf(x,y+.012*fade(.065,0,y),z),-y)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1200000}))
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??14000,minNormal:.18,maxPairs:5400000})
      if(status!=='ok') throw new Error('Knuckrill reduction failed: '+status)
      const topology={points:points.map(p=>p.slice()),faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Knuckrill',fur:false,bounds,resolution,topology})
      for(const p of mesh.points) if(p[1]<.001) p[1]=0
      mesh.sampleSurface=sampleSurface
    }

    function sampleSurface(p,n) {
      const [X,y,z]=p, x=abs(X)
      const {material,tag,distance}=field.surfaceAt(X,y,z)
      const {kind,detail}=material
      const brush=strokes(B,x+.28*z,y-.36*x,z+.26*y)
      const light=fade(-.78,.88,n[1]+.2*n[2]-.12*n[0]+brush)
      const ramp=(a,b)=>mix(a,b,light)
      const ink=[17,26,52], navy=ramp([14,21,45],[52,74,106])
      const blue=ramp([22,52,108],[61,147,218])
      const jade=ramp([14,82,96],[62,207,167])
      const cream=ramp([172,118,85],[255,235,196])
      const red=ramp([148,43,22],[255,117,42])
      const gold=ramp([196,79,19],[255,201,67])
      let c=blue, roughness=.32, shade=1
      if(kind==='joint') c=navy
      if(kind==='jade') c=jade
      if(kind==='ivory'||kind==='jaw'||kind==='chest') {
        c=cream
        shade=.93
        if(tag==='tail') c=mix(c,jade,fade(.423,.47,-z)*fade(.177,.224,y))
        if(tag==='body') {
          const rim=kind==='chest'?y-.553-.27*x:(y-.247-.42*x+.008)%.078-.008
          if(kind==='chest') shade*=1-.31*fade(.009,.001,x)
          shade*=1-.32*fade(.01,.001,abs(rim))
          shade*=1-.38*fade(-.48,-.93,n[1])
        }
        roughness=.47
        if(kind==='jaw' && z>.256) {
          const lip=.79+1.77*x*x+.026*X
          const grin=fade(.007,.002,abs(y-lip))*fade(.106,.092,x)
          const corner=fade(.006,.002,abs(y-.808+.63*(x-.098)-.026*X))*fade(.017,.008,abs(x-.098))
          const nose=fade(.005,.001,hypot(x-.026,(y-.834-.55*(x-.026))*.84))
          c=mix(c,[52,21,20],max(grin,corner,nose))
        }
      }
      if(kind==='shell'||kind==='trim') {
        const h=detail(x,y)
        const line=h-.008
        c=mix(blue,jade,fade(.127,.161,x+.27*h)*.92)
        const facet=abs(x-.103)+.28*h
        c=mix(c,jade,.49*fade(.035,.029,facet)*fade(.008,.032,h))
        c=mix(c,kind==='trim'?red:jade,fade(kind==='trim'?.038:.023,.01,line))
        c=mix(ink,c,fade(.001,.009,line))
        shade*=.72+.28*fade(.109,.074,h)
      }
      if(kind==='helm') {
        const band=x+.21*z-.21*(y-.925)
        c=mix(blue,jade,fade(.198,.206,band))
        const lip=y-.832-.56*min(.09,x)
        c=mix(c,navy,fade(.012,.002,lip)*fade(.211,.286,z))
        shade*=1-.17*fade(.006,.001,x)*fade(.89,.98,y)
        shade*=1-.25*fade(.007,.001,abs(y-1.042+.41*x))*fade(.167,.266,z)
      }
      if(kind==='mask'||kind==='brow') {
        c=navy
        if(z>.275 && x<.05) c=mix(c,blue,fade(.842,.859,y-.58*x))
      }
      if(tag==='head' && z>.192 && y>.821 && y<.968 && kind!=='gold') {
        const u=x+.34*(.29-z)-.102, v=y-.892
        const d=hypot(u/.056,v/.058)
        const lid=v-.022-.73*u
        if(d<1.16 && lid<.007 && kind!=='brow') {
          const pupil=hypot((u+.009)/.027,(v-.002)/.039)
          const gleam=max(fade(.015,.009,hypot(u+.008+Math.sign(X)*.012,v-.008)),
            fade(.008,.004,hypot(u-Math.sign(X)*.015,v+.021)))
          c=mix([255,207,48],[204,77,8],fade(-.034,.017,v))
          c=mix(c,[47,18,19],fade(1.12,.89,pupil))
          c=mix(c,[15,13,26],max(fade(.88,1.03,d),fade(-.008,.001,lid)))
          c=mix(c,[255,255,250],gleam)
          const glow=.13*fade(1,.82,d)*fade(.91,1.09,pupil)
          return {color:c.map(a=>(a/255)**2.2),roughness:.22,normal:n,metallic:0,emission:[glow,glow*.54,0]}
        }
      }
      if(kind==='gold') {
        let d=1
        for(const [a,b,e] of feeler.slice(1,-2)) d=min(d,hypot(x-a,y-b,z-e))
        c=mix([109,43,17],gold,fade(.018,.026,d))
      }
      if(kind==='scale') {
        const h=detail(y,z)
        c=mix(blue,jade,fade(.46,.92,abs(n[0])))
        c=mix(c,jade,fade(.024,.012,h))
        c=mix(c,red,fade(.04,-.15,n[1]+.18*n[2]))
        c=mix([24,54,88],c,fade(.001,.011,h))
      }
      if(kind==='fin') {
        const {base,axis,length,u}=detail
        const t=V.dot(V.sub(p,base),axis)/length
        c=mix(jade,red,fade(.59,.66,t))
        c=mix(c,gold,fade(.8,.85,t))
        const rib=abs(V.dot(V.sub(p,base),u))
        c=mix(c,[150,246,183],.31*fade(.008,0,rib)*fade(.71,.52,t))
        shade*=.64+.36*fade(.22,.86,abs(V.dot(n,[0,.825,-.565])))
      }
      if(kind==='shoulder') {
        const h=y-.675-.18*abs(x-.226)+.18*abs(z)
        c=mix(navy,mix(red,blue,fade(.017,.023,h)),fade(-.008,.001,h))
      }
      if(kind==='bracer'||kind==='thigh') {
        const edge=kind==='thigh'?x+.59*y+.14*z-.344:x+.21*z-.379
        c=mix(jade,blue,fade(-.009,.007,edge))
      }
      if(kind==='thigh') {
        const rim=y-.265+.64*abs(x-.222)
        c=mix(navy,c,fade(-.002,.013,rim))
      }
      if(kind==='knee') c=mix(navy,red,fade(.125,.142,z))
      if(kind==='thumb') c=mix([136,41,19],red,fade(.23,.2,x))
      if(kind==='ankle') c=mix(navy,blue,fade(.058,.071,y-.21*abs(x-.237)))
      if(kind==='toe') c=gold
      if(kind==='cuff') {
        const t=abs(-.23*(x-.334)+.68*(y-.599)+.74*(z-.197))
        c=mix(gold,[116,43,13],fade(.029,.039,t))
      }
      if(kind==='glove') {
        const stripe=abs(x-.31+.21*(y-.696))
        c=mix(red,gold,fade(.054,.043,stripe+.32*max(0,.734-y))*fade(.677,.695,y)*fade(.29,.312,z))
        const seam=abs(y-.65-.32*abs(x-.31))
        const crease=fade(.007,.002,seam)*fade(.287,.377,z)*fade(.087,.039,abs(x-.31))
        c=mix(c,[110,31,18],.61*crease)
        const glint=hypot((x-.27)/.02,(y-.772)/.037)
        c=mix(c,[255,233,150],.55*fade(1,.53,glint)*fade(.33,.36,z))
        shade*=1-.33*fade(.263,.224,x)
        roughness=.24
      }
      const clearance=field.sdf(X+.05*n[0],y+.05*n[1],z+.05*n[2])-distance
      shade*=.86*(1+.76*brush)*(1-.34*fade(.046,.002,clearance))
      return {color:c.map(a=>min(1,a*shade/255)**2.2),normal:n,roughness,metallic:0,emission:[0,0,0]}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.64,0],dist:3,pitch:.1,yaw:.45}})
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
    // Keep the soles rigid where the weight blend reaches the ground.
    for(const [i,p] of mesh.points.entries()) if(p[1]===0) skin[i]=weights[i]
    if(model.joints.length!==7 || skin.some(row=>row.some(([i,w])=>i<0 || i>=7 || w<0 || !Number.isFinite(w))))
      throw new Error('Incomplete Knuckrill skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'knuckrill',name:'Knuckrill',seed:47,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
