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
  if(size<points.length*.99) throw new Error('Disconnected Clinket part')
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
    joint('body',[0,.24,0])
    joint('head',[0,.47,.012],.075)
    joint('tail',[0,.174,-.125],.053)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.169,.417,0],.068)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.092,.161,0],.067)

    const V=K.V
    const coat=kind=>({r:[1,2,3,4],kind})
    const ball=(tag,kind,p,r,ax)=>S.ball(p,r,coat(kind),{tag,ax,res:.016})
    const tube=(tag,kind,path,r,end=r)=>S.tube(path,r,end,coat(kind),{tag,res:.013})
    const bevel=(a,b,r)=>max(a,b,(a+b+r)*.707)
    function band(tag,kind,y,r,h,taper=0) {
      const ring=ball(tag,kind,[0,y,0],[r,h,r])
      ring.br=r+h
      ring.sd=(x,Y,z)=>bevel(hypot(x,z)-r+taper*(Y-y),abs(Y-y)-h,.006)
    }

    // Bell skirt, rolled lip, and cast iron firebox.
    ball('body','iron',[0,.224,0],[.178,.099,.167])
    const bell=ball('body','bronze',[0,.328,0],[.193,.151,.193])
    bell.br=.24
    bell.sd=(x,y,z)=>bevel(hypot(x,z)-.192+1.06*(y-.225)**2,abs(y-.341)-.126,.014)
    band('body','hem',.222,.201,.016,.12)
    band('body','neck',.462,.136,.025,.39)
    const grate=S.box([0,.308,.167],[.096,.064,.033],coat('grate'),{tag:'body',rd:.018,res:.013})
    const box=grate.sd
    grate.sd=(x,y,z)=>box(x,y,z+1.6*x*x+.16*(y-.308))
    for(const s of [-1,1]) {
      S.box([s*.099,.308,.159],[.023,.025,.022],coat('grate'),{tag:'body',rd:.01,res:.012})
      ball('body','bolt',[s*.108,.308,.181],.01)
    }

    // The brim rises over the eyes and dips behind the ear pivots.
    ball('head','iron',[0,.623,.012],[.191,.165,.177])
    const mask=ball('head','mask',[0,.621,.099],[.163,.115,.103])
    mask.br=.205
    mask.sd=(x,y,z)=>.106*((abs(x/.163)**3+abs((y-.621)/.107)**3+abs((z-.099)/.103)**3)**(1/3)-1)
    for(const s of [-1,1]) {
      ball('head','ear',[s*.175,.593,.02],[.029,.052,.052])
      ball('head','pin',[s*.195,.593,.02],[.017,.032,.032])
    }
    const crown=ball('head','brass',[0,.688,.012],.205)
    const hatHeight=(y,z)=>y-.688-.205*(z-.012)
    crown.br=.274
    crown.sd=(x,y,Z)=>{
      const z=Z-.012, h=hatHeight(y,Z), r=hypot(x,z)
      const ridge=.009*fade(.037,.028,abs(x))
      const shell=hypot(r,max(0,h))-.205-ridge
      const belt=bevel(r-.215,abs(h)-.028,.005)
      const skirt=bevel(r-.21+.93*(h+.024),-h-.072,.01)
      return min(max(shell,-h-.053),belt,max(skirt,h+.019))
    }
    for(let i=0;i<14;i++) {
      const a=2*PI*i/14
      ball('head','rivet',[.214*sin(a),.688+.205*.214*cos(a),.012+.214*cos(a)],.014)
      ball('body','rivet',[.135*sin(a),.462,.135*cos(a)],.011)
    }
    for(const s of [-1,1]) for(const a of [.34,.69,1.04]) {
      const z=s*.212*cos(a)
      ball('head','rivet',[0,.688+.212*sin(a)+.205*z,.012+z],.013)
    }
    const loop=ball('head','loop',[0,.884,.032],[.065,.066,.016])
    loop.br=.073
    loop.sd=(x,y,z)=>hypot(hypot(x,y-.884)-.05,z-.032)-.016

    // Pitch the spring across the back so the loop reads from both sides.
    const curl=[[0,.176,-.113],[.014,.152,-.187],[.012,.135,-.224]]
    for(let i=0;i<=32;i++) {
      const a=i*PI/16
      curl.push([-.0015*i-.04*sin(a),.178-.046*cos(a),-.248-.0015*i-.04*sin(a)])
    }
    curl.push([-.08,.139,-.319],[-.098,.157,-.323])
    tube('tail','iron',curl,.017)

    const wrist=[.27,.338,.024], axis=V.norm([.35,-.8,.47])
    const along=(x,y,z)=>V.dot(axis,[x-wrist[0],y-wrist[1],z-wrist[2]])
    for(const s of [-1,1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side
      const mirror=([x,y,z])=>[s*x,y,z]
      const at=t=>mirror(V.mad(wrist,axis,t))
      ball(arm,'shoulder',mirror([.174,.413,0]),.061)
      tube(arm,'arm',[mirror([.185,.41,0]),mirror(wrist)],.041,.039)
      ball(arm,'elbow',mirror(wrist),.048)
      const v=mirror(axis), u=V.norm(V.cross(v,[0,1,0]))
      const frame=[u,v,V.cross(u,v)]
      const glove=ball(arm,'cuff',at(.065),[.086,.084,.086],frame)
      glove.br=.128
      glove.sd=(x,y,z)=>{
        const [a,t,b]=glove.sourceLocal([x,y,z])
        const r=hypot(a,b)
        return min(bevel(r-.072-.14*t,abs(t)-.064,.01),
          bevel(r-.077,abs(t+.056)-.014,.006),
          bevel(r-.09,abs(t-.057)-.013,.006))
      }
      ball(arm,'glove',at(.153),[.079,.074,.078],frame)
      ball(arm,'thumb',mirror([.251,.226,.126]),[.035,.049,.036],frame)

      tube(leg,'leg',[mirror([.088,.179,0]),mirror([.109,.08,.006])],.056,.05)
      ball(leg,'knee',mirror([.103,.128,.029]),[.044,.042,.039])
      const boot=ball(leg,'boot',mirror([.108,.052,0]),[.061,.068,.067])
      boot.br=.102
      boot.sd=(X,y,z)=>{
        const r=hypot(s*X-.108,z*.94)
        return min(bevel(r-.059-.07*y,abs(y-.045)-.061,.008),
          bevel(r-.068,abs(y-.102)-.011,.005))
      }
      const toe=ball(leg,'toe',mirror([.122,.028,.041]),[.069,.047,.112])
      toe.br=.136
      toe.sd=(X,y,z)=>{
        const r=hypot(s*X-.12-.21*(z-.04),(z-.04)*.61)
        return min(hypot(r,max(0,y-.009))-.072,bevel(r-.075,abs(y-.004)-.012,.004))
      }
    }

    let field,mesh
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.436,-.036,-.368],max:[.436,.98,.292]}, resolution=.008
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(field.sdf(x,y,z),-y)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1200000}))
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??14000,minNormal:.18,maxPairs:5400000})
      if(status!=='ok') throw new Error('Clinket reduction failed: '+status)
      const topology={points:points.map(p=>p.slice()),faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Clinket',fur:false,bounds,resolution,topology})
      const height=max(...mesh.points.map(p=>p[1]))
      for(const p of mesh.points) p[1]=p[1]<.001?0:p[1]*.95/height
      mesh.sampleSurface=sampleSurface
    }

    function sampleSurface(p,n) {
      const [X,y,z]=p, x=abs(X)
      const {material,tag,distance}=field.surfaceAt(X,y,z)
      const {kind}=material
      const brush=strokes(B,x+.26*z,y-.29*x,z+.14*y)
      const light=fade(-.81,.9,n[1]+.23*n[2]-.16*n[0]+brush)
      const ramp=(a,b)=>mix(a,b,light)
      const dark=[43,29,32], iron=ramp([45,39,46],[124,119,119])
      const brass=ramp([115,67,27],[247,206,123])
      const bronze=ramp([111,51,30],[237,158,88])
      const copper=ramp([157,59,36],[255,159,109])
      let c=iron, metallic=.66, roughness=.4, shade=1, emission=[0,0,0]
      const line=(d,w=.005)=>fade(w+.003,w-.002,abs(d))
      if(kind==='mask') {
        const rim=(abs(x/.153)**3+abs((y-.621)/.095)**3)**(1/3)
        c=mix(ramp([40,36,45],[106,108,118]),iron,fade(.915,.975,rim))
        c=mix(c,[190,170,139],.75*line((rim-.952)*.12,.003))
        shade*=1-.58*line((rim-1.02)*.12)
        const u=x-.082, v=y-.602
        const eye=max(hypot(u/.033,v/.045)-1,(v-.024-.5*u)/.032)
        if(z>.155 && eye<.62) {
          const lens=fade(.065,-.06,eye)
          const hot=fade(-.07,-.72,eye)
          const glint=fade(.011,.005,hypot(u+.009,v-.002))
          c=mix(c,[14,26,37],fade(.46,.21,eye))
          c=mix(c,mix([16,214,222],[119,255,255],hot+glint*.25),lens)
          emission=[(.085*hot+.29*glint)*lens,.6*lens,.62*lens]
          roughness=.24
          metallic=.1
        }
      }
      if(kind==='brass'||kind==='loop'||kind==='rivet'||kind==='neck'||kind==='hem') {
        c=brass
        roughness=.31
        if(kind==='brass') {
          const h=hatHeight(y,z)
          const seam=min(abs(h+.028),max(.028-h,.034-x),max(h-.028,x-.034))
          shade*=1-.43*line(seam,.003)
          shade*=1-.56*line(h+.068,.003)
          if(h<-.031) c=mix(c,bronze,.28)
          if(h>.03) shade*=1+.12*fade(.041,.033,x)
        }
        if(kind==='rivet') {
          const d=tag==='body'?hypot(x,z)-.135:hypot(x,z-.012,max(0,hatHeight(y,z)))-.214
          shade*=.56+.62*fade(.001,.009,d)
        }
        if(kind==='hem'||kind==='neck') {
          const rim=kind==='hem'?abs(y-.222)-.013:abs(y-.462)-.021
          shade*=1-.54*line(rim,.003)
          if(kind==='hem') c=mix(brass,bronze,.55)
        }
      }
      if(kind==='bronze') {
        c=bronze
        const seam=x+.19*(y-.235)-.121
        shade*=1-.36*line(seam,.002)*fade(.08,-.06,z)
        if(z<0) {
          const stud=hypot(abs(seam)-.016,abs(y-.336)-.079)
          c=mix(c,brass,fade(.009,.006,stud))
          shade*=1-.56*line(stud-.009,.002)
        }
        shade*=.7+.3*fade(.235,.258,y)*fade(.443,.406,y)
      }
      if(kind==='grate'||kind==='bolt') {
        const v=y-.308
        const rim=hypot(max(0,x-.074),max(0,abs(v)-.041))-.017
        c=mix(iron,[149,122,104],.44)
        shade*=1-.55*line(rim,.003)
        if(kind==='bolt') c=brass
        else if(x<.085) {
          const u=x-.033*Math.round(x/.033)
          const d=hypot(u,max(0,abs(v)-.03))
          const hot=fade(.012,.003,d)*fade(.043,.008,abs(v))
          const fire=fade(.012,.008,d)
          c=mix(dark,c,fade(.012,.017,d))
          c=mix(c,mix([255,75,13],[255,230,83],hot),fire)
          emission=[fire,fire*(.055+.41*hot),fire*.035*hot]
          metallic*=1-fire
        }
      }
      if(kind==='pin'||kind==='ear') {
        const d=hypot(y-.593,z-.02)
        shade*=1-.6*line(d-.032)
      }
      if(kind==='shoulder') shade*=1-.53*line(x-y+.164,.007)
      if(kind==='arm') {
        const t=(x-.186-y+.41)*.707
        shade*=1-.68*line(t-.079,.006)
      }
      if(kind==='cuff'||kind==='thumb'||kind==='glove') {
        const t=along(x,y,z)
        c=copper
        roughness=.32
        shade*=1.11
        if(kind==='cuff') {
          const edge=min(abs(t-.023),abs(t-.107),abs(t-.136))
          shade*=1-.52*line(edge,.004)
          if(t<.023||t>.107) c=mix(c,brass,.22)
        }
        if(kind==='glove') {
          const fold=abs(x-.324)
          shade*=.62+.38*fade(.135,.165,t)
          shade*=1-.54*line(y-.185+.23*fold,.004)*fade(.071,.047,fold)*fade(.103,.139,z)
        }
        if(kind==='thumb') shade*=.64+.42*fade(.279,.23,x)
      }
      if(kind==='toe'||kind==='boot') {
        shade*=.49+.51*fade(.01,.019,y)
        if(kind==='toe') shade*=1-.52*line(z-.084+.3*(x-.12),.003)
        else shade*=1-.49*line(y-.092,.004)
      }
      const clearance=field.sdf(X+.045*n[0],y+.045*n[1],z+.045*n[2])-distance
      shade*=.73*(1+.85*brush)*(1-.42*fade(.043,.002,clearance))
      return {color:c.map(a=>min(1,a*shade/255)**2.2),normal:n,roughness:roughness+.26*brush,metallic,emission}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.475,0],dist:2.3,pitch:.1,yaw:.4}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3
      pup.pose.head={rot:[1.8*sin(a),4*sin(a),0]}
      pup.pose.tail={rot:[6*cos(a),11*sin(a),0]}
      pup.pose.armL={rot:[-3*sin(a),-2*cos(a),2*sin(a)]}
      pup.pose.armR={rot:[-3*sin(a),2*cos(a),-2*sin(a)]}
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
      throw new Error('Incomplete Clinket skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'clinket',name:'Clinket',seed:101,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
