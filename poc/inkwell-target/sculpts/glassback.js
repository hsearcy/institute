const { fade, mix, strokes, finish } = require('./starter-finish')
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
  if(size<points.length*.99) throw new Error('Disconnected Glassback part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const coat={r:[1,2,3,4]}, res=.024
    const ball=(tag,p,r,k=.03)=>S.ball(p,r,coat,{tag,k,res})
    const sweep=(tag,p,r,end,k=.02)=>S.tube(p,r,end,coat,{tag,k,res})
    const parts={}, weightZones=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.46,0])
    joint('head',[0,.99,.38],'body',.24)
    joint('tail',[0,.36,-.45],'body',.21)
    for(const s of [1,-1]) joint(s>0?'earL':'earR',[s*.246,1.125,.411],'head',.106)
    for(const s of [1,-1]) joint(s>0?'legFL':'legFR',[s*.18,.58,.24],'body',.16)
    for(const s of [1,-1]) joint(s>0?'legBL':'legBR',[s*.17,.382,-.332],'body',.185)

    // A deep breast narrows into the throat and the sloping loin.
    sweep('body',[[0,.37,-.383],[0,.422,-.16],[0,.493,.054],[0,.576,.221]],.185,.246,.06)
    ball('body',[0,.47,-.025],[.242,.232,.402],.052)
    sweep('body',[[0,.572,.217],[0,.741,.294],[0,.907,.35],[0,1.103,.393]],.232,.172,.061)
    ball('head',[0,1.177,.439],[.272,.202,.246],.068)
    ball('head',[0,1.134,.565],[.248,.141,.202],.051)
    ball('head',[0,1.12,.696],[.183,.088,.151],.047)
    ball('head',[0,1.061,.621],[.201,.093,.208],.04)
    const claws=[]
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', ear='ear'+side, front='legF'+side, back='legB'+side
      ball('head',[s*.157,1.239,.527],[.107,.122,.132],.037)
      ball('head',[s*.169,1.212,.594],[.098,.095,.099],.025)
      sweep('head',[[s*.078,1.229,.67],[s*.121,1.297,.654],[s*.179,1.32,.627],
        [s*.222,1.312,.591],[s*.249,1.269,.548]],.027,.033,.024)
      ball('head',[s*.193,1.115,.529],[.081,.081,.126],.049)
      for(const [h,x,y,z] of [[1.208,.316,1.254,.362],[1.147,.351,1.164,.332],
        [1.089,.323,1.055,.362],[1.046,.269,.998,.384]]) {
        sweep(ear,[[s*.181,h,.51],[s*(x-.086),h,.447],[s*x,y,z]],
          t=>.01+.06*(1-t*t),0,.014)
      }

      sweep(front,[[s*.176,.582,.233],[s*.259,.474,.19],[s*.339,.336,.143]],.103,.077,.055)
      sweep(front,[[s*.339,.337,.143],[s*.338,.228,.228],[s*.313,.085,.324]],.087,.061,.027)
      sweep(back,[[s*.156,.377,-.346],[s*.264,.312,-.272],[s*.346,.242,-.207]],.131,.099,.044)
      sweep(back,[[s*.346,.242,-.207],[s*.36,.151,-.304],[s*.354,.077,-.4]],.092,.059,.024)
      for(const [tag,x,z,angle] of [[front,.314,.341,.21],[back,.357,-.389,.54]]) {
        ball(tag,[s*x,.058,z],[.091,.068,.091],.019)
        for(const i of [-1.5,-.5,.5,1.5]) {
          const a=angle+.72*i, l=.221-.03*abs(i)
          const toe=(d,h)=>[s*(x+d*sin(a)),h,z+d*cos(a)]
          sweep(tag,[toe(.03,.055),toe(.112,.043),toe(l-.042,.04)],.041,.026,.01)
          sweep(tag,[toe(l-.052,.042),toe(l-.026,.037),toe(l,.017)],.026,.01,.006)
          if(s>0) claws.push(toe(l,.017))
        }
      }
    }
    const coil=[[0,.373,-.34],[0,.336,-.535]]
    for(let i=1;i<=28;i++) {
      const t=i/28, a=t*3.52
      coil.push([-.366*(1-cos(a)),.336-.045*sin(a)+.447*t**3,
        -.535-.407*sin(a)-.424*t])
    }
    const tail=sweep('tail',coil,t=>.15-.102*t+.013*sin(PI*t),0,.053)

    // Cast from inside the bare hide so each setting sinks into its surface.
    const bare=S.modelSource().field.sdf, V=K.V
    function seat(origin,dir) {
      const n=V.norm(dir)
      let p=origin
      for(let i=0;i<12;i++) p=V.mad(p,n,-bare(...p))
      return p
    }
    const jewels=[], beads=[]
    // Cut two pyramids at a shared girdle. Offset the apex for swept fins.
    function cut(tag,p,axis,across,w,h,top,base,lean=0) {
      const n=V.norm(axis), v=V.norm(V.cross(n,across)), u=V.cross(v,n)
      const span=max(w,h,top+abs(lean),base)+.02
      const gem=S.box(p,[span,span,span],coat,{tag,k:.005,res:.032})
      const size=1/hypot(1/w,1/h,1/top)
      function local(x,y,z,paint) {
        const a=x-p[0], b=y-p[1], c=z-p[2]
        const t=n[0]*a+n[1]*b+n[2]*c
        const r=(u[0]*a+u[1]*b+u[2]*c)/w
        const s=(v[0]*a+v[1]*b+v[2]*c-lean*max(0,t/top))/h
        const l=max(t/top,-t/base)
        // Bevel the long ridges but keep a pointed silhouette at the apex.
        const d=(max(abs(r)+abs(s)-1,max(abs(r),abs(s))-.914)+l)*size-.005
        if(paint) return {r,s,l,d}
        return d
      }
      gem.sd=(x,y,z)=>local(x,y,z,false)
      jewels.push({p,span,local})
    }
    const across=[1,0,0]
    function mount(tag,p,dir,w,h,top,lean=0) {
      cut(tag,seat(p,dir),dir,across,w,h,top,.049,lean)
    }
    mount('head',[0,1.21,.507],[0,.9,.43],.062,.078,.09,.024)
    mount('head',[0,1.189,.678],[0,.57,.82],.017,.026,.016)
    for(const s of [1,-1]) {
      mount('head',[s*.054,1.232,.631],[0,.56,.83],.015,.023,.017)
      for(const y of [1.229,1.105]) mount('head',[s*.121,y,.42],[s*.37,0,-1],.025,.045,.026)
    }
    for(const [tag,y,z,dy,dz,w,h,r,lean] of [
      ['head',1.23,.385,.62,-.78,.073,.121,.127,.061],
      ['head',1.154,.38,.13,-1,.064,.098,.116,.056],
      ['head',1.028,.38,0,-1,.052,.079,.093,.055],
      ['body',.912,.331,.16,-1,.042,.068,.073,.038],
      ['body',.59,.142,1,-.32,.062,.073,.118,.065],
      ['body',.51,-.017,1,-.31,.057,.073,.118,.066],
      ['body',.46,-.182,1,-.25,.049,.068,.098,.062],
      ['body',.374,-.34,1,-.22,.046,.066,.087,.051],
      ['tail',.335,-.501,1,0,.039,.053,.063,.042]
    ]) mount(tag,[0,y,z],[0,dy,dz],w,h,r,lean)
    for(const [z,y,w] of [[.115,.556,.038],[-.04,.475,.036],[-.205,.422,.032],[-.354,.38,.025]])
      for(const s of [1,-1]) mount('body',[s*.081,y,z],[s*.49,1,-.19],w,1.71*w,.029)
    for(let i=3;i<=21;i+=3) {
      const p=coil[i], tangent=V.norm(V.sub(coil[i+1],coil[i-1]))
      const side=V.cross(tangent,[0,1,0])
      const n=V.norm(V.cross(side,tangent)), w=.037-.00087*i
      cut('tail',seat(p,n),n,side,w,w*1.8,w*1.44,.04,w*.7)
    }
    cut('tail',V.add(coil.at(-1),[.03,.063,.025]),[.66,.68,.48],[-.6,.7,-.31],.079,.057,.238,.12)
    const collarHeight=a=>.808-.111*cos(a)-.036*fade(.76,1,cos(a))
    for(let i=-8;i<=9;i++) {
      const a=i*PI/9, y=collarHeight(a), n=[sin(a),0,cos(a)]
      const p=V.mad(seat([0,y,.31],n),n,.007)
      if(abs(i)<=2) {
        const w=i===0?.041:.025
        cut('body',p,n,[cos(a),0,-sin(a)],w,1.55*w,1.24*w,.056)
      } else {
        ball('body',p,[.047,.042,.043],.006)
        beads.push(p)
      }
    }

    const field=S.modelSource().field
    function eye(x,y,z) {
      const u=(Math.atan2(abs(x)-.169,z-.594)-.807)/.945
      const v=(y-1.226)/.053-.345*u
      const edge=max(hypot(u,v)-1,v-.431+.295*u*u,(z-.713)*44)
      return {u,v,edge}
    }
    function depth(x,y,z) {
      if(y<1.10 || y>1.34 || z<.531) return 0
      const {edge}=eye(x,y,z)
      return (.012*fade(.04,-.82,edge)-.005*fade(.47,0,abs(edge)))*fade(.531,.593,z)
    }
    let mesh
    if(options) {
      const bounds={min:[-.842,-.031,-1.293],max:[.597,1.56,.892]}, resolution=.018
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(.008-y,field.sdf(x,y,z))
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:900000}))
      const target=options.targetTriangles??14500
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:5500000})
      if(status!=='ok' || triangles.length!==target) throw new Error('Glassback reduction failed: '+status)
      // Each directed edge must occur once with a matching reverse edge.
      const edges=new Set()
      for(const face of triangles) for(let i=0;i<3;i++)
        edges.add(face[i]*points.length+face[(i+1)%3])
      if(edges.size!==3*target || triangles.some(f=>f.some((a,i)=>
        !edges.has(f[(i+1)%3]*points.length+a)))) throw new Error('Open or nonmanifold Glassback')
      mesh=K.model.fromSculpt(S,{name:'Glassback',fur:false,bounds,resolution,
        topology:{points,faces:triangles,closed:true}})
      finish(mesh,field,sampleSurface,depth)
    }

    const cream=[255,226,179], ink=[68,34,22], rust=[179,84,40]
    function sampleSurface(p,n,ao) {
      const [X,y,z]=p, x=abs(X), tag=mesh.tagAt(p)
      const wash=B.n3(X*9,y*9,z*7)-.5
      const brush=strokes(B,x+.015*wash,y+.4*z,z+.3*x)
      const h=y+.011*brush+.006*wash
      let c=mix([199,124,62],[243,177,82],fade(-.84,.54,n[1]+.12*wash))
      let roughness=.7, emission=[0,0,0]
      function paint(light=1) {
        return {color:c.map(v=>min(1,max(0,v*light/255))**2.2),normal:n,metallic:0,roughness,emission}
      }
      let gem
      for(const {p:q,span,local} of jewels) {
        if(abs(y-q[1])>span || abs(X-q[0])>span || abs(z-q[2])>span) continue
        const g=local(X,y,z,true)
        if(g.d<(gem?.d??.007)) gem=g
      }
      if(gem) {
        const {r,s,l,d}=gem
        const shade=.17+.425*fade(-.065,.065,r)+.29*fade(-.07,.07,s)+.096*l
        const glint=max(fade(.092,.014,min(abs(r),abs(s))),fade(.23,.055,hypot(r+.22,s-.39)))
        c=mix([3,90,103],[117,251,229],shade)
        c=mix(c,[225,255,250],glint*.67)
        c=mix(c,[16,73,72],fade(.0005,.007,d))
        const glow=fade(.005,-.005,d)
        emission=[.01*glow,.104*glow*shade,.093*glow*shade]
        roughness=.22
        return paint(.83*ao)
      }
      if(tag==='tail') {
        const t=tail.along(X,y,z)
        const stripe=cos(PI*(t*15+.35+.136*wash+.17*brush))
        c=mix(c,[255,197,108],.49)
        c=mix(c,rust,.79*fade(.052,.53,stripe))
      } else if(tag==='head' && z>.485) {
        const {u,v,edge}=eye(X,y,z)
        const socket=fade(.58,.04,edge)*fade(.51,.589,z)
        c=mix(c,[125,56,22],.6*socket)
        c=mix(c,[255,215,123],.81*fade(.37,.07,abs(v-.99+.33*u*u))*fade(1.19,.83,abs(u)))
        if(edge<.08 && z>.55) {
          const gaze=u+.21-.21*max(0,u+.05)
          const iris=hypot(gaze/.713,(v+.104)/.903)
          const pupil=hypot(gaze/.295,(v+.087)/.724)
          c=mix([10,60,57],[69,213,195],fade(.26,-.59,v))
          c=mix(c,[165,253,212],fade(.48,.88,iris)*fade(-.09,-.72,v))
          c=mix(c,[16,63,53],fade(.85,1,iris))
          c=mix(c,[246,219,164],fade(1,1.08,iris))
          c=mix(c,[16,19,21],fade(1.06,.9,pupil))
          c=mix(c,[42,21,14],fade(-.123,.001,edge+.075*fade(-.4,.23,v)))
          const du=Math.sign(X)*gaze
          const flash=max(fade(.157,.102,hypot(du+.188,v-.059)),fade(.1,.048,hypot(du-.22,v+.504)))
          c=mix(c,[255,255,255],flash)
          const sheen=.096*fade(.91,.69,iris)*fade(.8,1,pupil)
          emission=[.32*flash,.32*flash+sheen,.32*flash+.82*sheen]
          roughness=.24
          return paint()
        }
        const q=x+.56*(.847-z)
        const lip=1.093-.008*sin(q*15)+.031*fade(.215,.35,q)-.011*fade(.35,.39,q)
        c=mix(c,cream,fade(lip+.005,lip-.01,y)*fade(.485,.557,z))
        c=mix(c,ink,fade(.42,.365,q)*fade(.008,.002,abs(y-lip)))
        const pit=hypot((x-.054)/.012,(y-1.131-.49*(x-.054))/.008)
        c=mix(c,ink,fade(1.22,.64,pit)*fade(.79,.818,z))
        for(const [a,b,radius] of [[.179,1.142,.009],[.207,1.128,.012],[.226,1.145,.009],[.242,1.12,.016]])
          c=mix(c,[255,223,146],.82*fade(1.25,.68,hypot(x-a,y-b)/radius))
      } else if(tag.startsWith('ear')) {
        c=mix([174,85,37],[255,197,99],fade(-.6,.5,n[1]+.42*n[2]))
      } else if(tag==='body' || tag==='head') {
        const bib=max(fade(.469,.412,h-.245*z+.445*x),fade(.276,.361,z-.825*x)*fade(1.116,1.019,y))
        const reach=fade(.363,.562,h-.31*z+.16*x)*fade(.207,.114,z)
        const wave=z+.41*x+.016*sin(33*h)+.021*wash+.033*brush
        c=mix(c,rust,.81*reach*fade(.11,.65,cos(PI*(wave*11.5-.28))))
        c=mix(c,cream,bib)
      } else {
        c=mix(c,[244,172,83],fade(.157,.037,y))
        if(y<.1) for(const [a,b,d] of claws)
          c=mix(c,[92,60,46],fade(.057,.042,hypot(x-a,y-b,z-d)))
      }
      const scales=fade(.145,.268,h)*fade(1.112,.956,h)*fade(.088,.195,x)*fade(-.5,-.312,z)
      const spot=B.n3(x*31,y*32,z*30)
      c=mix(c,[150,68,29],.4*scales*fade(.656,.808,spot))
      c=mix(c,[255,226,157],.59*scales*fade(.327,.19,spot))
      if(tag==='body' && z>.266) {
        const angle=Math.atan2(x,z-.31)
        const cord=abs(y-collarHeight(angle))
        c=mix(c,[94,61,42],fade(.012,.005,cord)*fade(1.18,1,angle))
      }
      for(const [a,b,d] of beads) {
        const r=hypot((X-a)/.047,(y-b)/.042,(z-d)/.043)
        c=mix(c,mix([88,59,47],[161,132,104],fade(-.64,.81,n[1]+.31*wash)),fade(1.19,1.04,r))
      }
      return paint(ao*(.805-.057*n[1]+.27*brush+.071*wash))
    }

    S.bake()
    const world=B.finish({cam:{target:[0,.72,-.128],dist:4.4,pitch:.12,yaw:.63}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/2.4
      pup.pose.head={rot:[1.7*sin(2*a),4*sin(a),1.9*sin(a)]}
      pup.pose.tail={rot:[3*sin(2*a),6*sin(a),2*sin(2*a)]}
      pup.pose.earL={rot:[0,0,9*(.5+.5*sin(a))**16]}
      pup.pose.earR={rot:[0,0,-8*(.5+.5*sin(a-.43))**16]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const clips=[{name:'Idle',duration:2.4,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Strip cell bones and use the same anchor order for parents, keys and skin.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.some(i=>i<0)) throw new Error('Missing Glassback joint')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    model.meshes[0].weights=skin
    if(model.joints.length!==9 || skin.some(row=>!row.length ||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6 ||
      row.some(([i,w])=>i<0 || i>=9 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Glassback skin')
    return model
  }
  return {id:'glassback',name:'Glassback',seed:46,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
