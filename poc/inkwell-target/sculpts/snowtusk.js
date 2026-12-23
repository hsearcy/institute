const {fade,mix,strokes}=require('./starter-finish')
const {abs,min,max,hypot,sin,cos,PI,atan2}=Math
const bounds={min:[-.4,-.034,-.55],max:[.4,.99,.66]}
function connectedSurface({points,faces}) {
  const parent=points.map((_,i)=>i)
  function root(i) {
    while(i!==parent[i]) i=parent[i]=parent[parent[i]]
    return i
  }
  for(const [a,b,c] of faces) {
    const r=root(a)
    parent[root(b)]=parent[root(c)]=r
  }
  const counts=new Map()
  for(let i=0;i<points.length;i++) counts.set(root(i),(counts.get(root(i))||0)+1)
  const [main,size]=[...counts].sort((a,b)=>b[1]-a[1])[0]
  if(size<points.length*.99) throw new Error('Detached Snowtusk part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,triangles:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i]))}
}

// The ear rim rolls forward around a shallow bowl, with small folds at the outer edge.
function pinna(x,y,z) {
  const u=(x-.249-.18*(y-.67))/.106, v=(y-.67)/.13
  const a=atan2(u,v), r=hypot(u,v)+.036*cos(11*a)*fade(.1,.8,u-v*.35)
  const h=z-.198+.57*(x-.249)-.014*v
  const lip=fade(.45,.92,r)
  const d=max((r-1)*.098,h+.008-.044*lip+.028*fade(.9,1,r),-h-.062+.041*r*r)
  return {d,h,r}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[], tips=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.36,0])
    joint('head',[0,.558,.2],'body',.212)
    joint('tail',[0,.399,-.35],'body',.078)
    for(const s of [1,-1]) {
      const ear=s>0?'earL':'earR'
      joint(ear,[s*.174,.68,.232],'head',.107)
      weightZones.push({a:'body',b:ear,center:[s*.19,.55,.2],radius:.09})
    }
    for(const s of [1,-1]) joint(s>0?'legFL':'legFR',[s*.111,.343,.149],'body',.2)
    for(const s of [1,-1]) joint(s>0?'legBL':'legBR',[s*.134,.323,-.195],'body',.158)

    function region(tag,s=1,k=.024) {
      const mirror=([x,y,z])=>[s*x,y,z]
      const opt={tag,...S.grp(k),res:.024}
      const mat=kind=>({r:[1,2,3,4],kind})
      const ball=(p,r,kind)=>S.ball(mirror(p),r,mat(kind),opt)
      const tube=(path,r,end,kind)=>S.tube(path.map(mirror),r,end,mat(kind),opt)
      function lock(r,a,b,c,kind='fleece') {
        tips.push({tip:mirror(c),base:mirror(b),reach:min(.014,r*.52)})
        S.tube([a,b,c].map(mirror),t=>.005+(r-.005)*(1-t)*(1+1.4*t),0,
          mat(kind),{...opt,...S.grp(0)})
      }
      return {ball,tube,lock}
    }

    const body=region('body',1,.058)
    body.ball([0,.364,-.038],[.226,.227,.333])
    body.ball([0,.361,.125],[.205,.235,.184])
    body.ball([0,.351,-.168],[.211,.193,.194])
    body.ball([0,.508,.142],[.181,.127,.192],'fleece')
    const bib=region('body')
    bib.ball([0,.411,.217],[.18,.188,.119],'fleece')
    bib.lock(.078,[0,.467,.276],[0,.326,.289],[0,.158,.26])
    bib.lock(.052,[0,.441,.301],[0,.348,.319],[.006,.222,.3])
    const head=region('head',1,.033)
    head.ball([0,.661,.292],[.204,.211,.2])
    head.ball([0,.565,.333],[.185,.121,.16])
    head.ball([0,.468,.384],[.102,.05,.084])
    head.ball([0,.837,.294],[.159,.058,.154],'fleece')
    head.lock(.061,[0,.86,.342],[.005,.844,.415],[-.008,.733,.47])
    head.lock(.029,[.012,.873,.331],[-.012,.91,.34],[-.066,.932,.35])
    head.lock(.025,[-.008,.875,.301],[.028,.907,.297],[.075,.923,.283])
    head.lock(.027,[.012,.872,.264],[-.024,.904,.243],[-.068,.913,.202])
    head.lock(.026,[.014,.868,.255],[.051,.891,.224],[.095,.881,.178])
    head.lock(.038,[0,.866,.243],[-.013,.844,.173],[.009,.787,.117])

    const tail=region('tail')
    tail.tube([[0,.426,-.318],[0,.384,-.375],[0,.331,-.39],[0,.286,-.409],[0,.241,-.448]],.037,.015)
    tail.lock(.034,[0,.263,-.43],[0,.234,-.456],[0,.205,-.514])
    tail.lock(.021,[0,.256,-.441],[0,.249,-.472],[0,.238,-.501])
    for(const s of [1,-1]) {
      const side=s>0?'L':'R'
      const ear=region('ear'+side,s)
      ear.ball([.25,.67,.198],.175,'ear').sd=(x,y,z)=>pinna(s*x,y,z).d
      ear.lock(.021,[.21,.754,.192],[.237,.779,.182],[.266,.811,.175],'coat')
      const face=region('head',s,.017)
      face.ball([.116,.63,.435],[.047,.045,.039],'eye')
      face.tube([[.085,.693,.471],[.101,.702,.462],[.117,.705,.451],
        [.133,.702,.439],[.145,.694,.428]],t=>.006+.006*sin(PI*t),0,'brow')
      face.ball([.114,.552,.402],[.084,.081,.079])
      face.lock(.042,[.121,.579,.415],[.166,.555,.401],[.205,.496,.355],'coat')
      face.lock(.038,[.121,.54,.432],[.151,.505,.418],[.144,.453,.369],'coat')
      face.lock(.031,[.158,.579,.378],[.187,.561,.355],[.215,.525,.323],'coat')
      face.lock(.028,[.164,.718,.342],[.19,.706,.315],[.217,.686,.281],'coat')

      face.lock(.046,[.036,.871,.35],[.062,.844,.403],[.047,.762,.452])
      face.lock(.039,[.07,.855,.36],[.112,.834,.39],[.11,.766,.419])
      face.lock(.039,[.107,.843,.336],[.15,.811,.353],[.166,.741,.37])
      face.lock(.035,[.114,.853,.285],[.159,.83,.272],[.184,.764,.257])
      face.lock(.036,[.055,.89,.312],[.109,.874,.302],[.17,.85,.307])
      face.lock(.034,[.024,.894,.305],[.066,.884,.352],[.087,.844,.408])
      face.lock(.044,[.082,.855,.258],[.112,.826,.206],[.135,.765,.171])
      face.lock(.044,[.042,.865,.246],[.063,.849,.186],[.05,.765,.136])

      const ivory=region('head',s)
      ivory.tube([[.093,.508,.448],[.102,.483,.477],[.113,.466,.503],
        [.125,.457,.529],[.136,.46,.55],[.144,.471,.565]],.03,.01,'ivory')

      const ruff=region('body',s)
      ruff.lock(.057,[.049,.442,.283],[.079,.363,.284],[.064,.224,.25])
      ruff.lock(.056,[.09,.478,.262],[.127,.406,.267],[.119,.278,.248])
      ruff.lock(.047,[.129,.512,.225],[.164,.431,.236],[.171,.34,.193])
      ruff.lock(.044,[.15,.529,.186],[.185,.478,.18],[.205,.392,.129])
      ruff.lock(.041,[.121,.549,.159],[.164,.521,.114],[.214,.46,.061])
      ruff.lock(.046,[.113,.565,.132],[.148,.547,.072],[.183,.508,.01])
      ruff.lock(.049,[.067,.587,.12],[.097,.584,.062],[.142,.546,-.013])
      ruff.lock(.042,[.012,.599,.116],[.041,.607,.065],[.058,.578,-.015])
      ruff.lock(.036,[.19,.425,.055],[.215,.359,.037],[.223,.283,.014],'coat')
      ruff.lock(.038,[.2,.422,-.016],[.228,.35,-.032],[.216,.247,-.063],'coat')
      ruff.lock(.031,[.196,.383,-.079],[.222,.324,-.089],[.207,.231,-.101],'coat')
      ruff.lock(.033,[.18,.432,-.17],[.222,.373,-.187],[.253,.306,-.201],'coat')
      ruff.lock(.032,[.168,.402,-.23],[.204,.348,-.25],[.218,.266,-.268],'coat')
      ruff.lock(.03,[.116,.392,-.291],[.153,.341,-.307],[.161,.258,-.316],'coat')

      for(const [tag,x,z] of [['legF'+side,.111,.151],['legB'+side,.136,-.195]]) {
        const leg=region(tag,s,.036)
        leg.ball([x,.281,z],[.106,.169,.121])
        leg.tube([[x,.301,z],[x,.17,z-.01],[x,.062,z]],.088,.067)
        leg.ball([x,.042,z+.009],[.078,.081,.083])
        leg.lock(.032,[x+.067,.346,z+.036],[x+.087,.282,z+.045],[x+.096,.209,z+.02],'coat')
        leg.lock(.031,[x+.068,.312,z-.041],[x+.085,.259,z-.049],[x+.079,.173,z-.048],'coat')
        leg.lock(.027,[x+.031,.249,z+.078],[x+.048,.216,z+.066],[x+.049,.149,z+.051],'coat')
        for(const i of [-1,0,1]) region(tag,s).ball([x+.045*i,.009,z+.079-.015*abs(i)],
          [.022,.032-.005*abs(i),.021],'nail')
      }
      const rock=region('body',s,0)
      for(const [x,z,r] of [[.078,-.066,.046],[.067,-.178,.034],[.14,-.023,.026],
        [.145,-.119,.041],[.121,-.222,.024],[.177,-.055,.024],[.168,-.172,.019]]) {
        const y=.364+.227*Math.sqrt(1-(x/.226)**2-((z+.038)/.333)**2)
        const normal=K.V.norm([x/.226**2,(y-.364)/.227**2,(z+.038)/.333**2])
        const across=K.V.norm(K.V.cross(normal,[0,0,1]))
        const along=K.V.cross(across,normal)
        const center=K.V.add([x,y,z],K.V.mul(normal,.004+.007*fade(-.1,-.18,z)))
        const stone=rock.ball(center,r*1.3,'slate')
        stone.sd=(X,Y,Z)=>{
          const p=[s*X-center[0],Y-center[1],Z-center[2]]
          return .49*(hypot(K.V.dot(p,across)/.83,K.V.dot(p,along)/1.12,K.V.dot(p,normal)/.49)-r)
        }
      }
      const plume=region('tail',s)
      plume.lock(.019,[.009,.252,-.436],[.024,.233,-.456],[.029,.193,-.478])
      plume.lock(.016,[.013,.251,-.445],[.029,.242,-.467],[.04,.222,-.491])
    }

    // Curl the tip toward the right cheek and turn the nostrils forward.
    const trunk=region('head',1,.022)
    const path=[[0,.566,.451],[0,.528,.486],[0,.479,.513],[0,.419,.525],
      [0,.364,.524],[-.006,.32,.512],[-.023,.288,.489],[-.046,.273,.467],
      [-.072,.274,.459],[-.091,.293,.464],[-.099,.31,.483]]
    trunk.tube(path,t=>.041+.037*(1-t)**2,0,'trunk')
    const tip=trunk.ball(path.at(-1),.051,'tip')
    function snout(x,y,z) {
      const a=x+.099,b=y-.31,c=z-.483
      const u=.94*a+.34*c,v=.8*b-.6*(.94*c-.34*a),h=.6*b+.8*(.94*c-.34*a)
      return {u,v,h,pit:hypot(abs(u)-.017,v*.73)}
    }
    tip.sd=(x,y,z)=>{
      const {u,v,h}=snout(x,y,z)
      return hypot(u,v*1.1,h*1.18)-.045
    }
    let field,mesh
    function sampleSurface([X,y,z],n) {
      const x=abs(X), s=Math.sign(X)
      const {material,tag,distance}=field.surfaceAt(X,y,z)
      const {kind}=material
      const warp=B.n3(x*14,y*9,z*12)-.5
      const brush=strokes(B,1.9*x+.035*sin(14*y+9*x),1.45*y,1.92*z+.05*warp-.24*y)
      const fine=B.n3(162*x+.8*sin(y*21),23*y,153*z+2*warp)-.5
      const gap=field.sdf(X+.033*n[0],y+.033*n[1],z+.033*n[2])-distance
      const high=fade(-.9,.95,n[1]+.27*n[2]+.24*warp)
      const shade=fade(.033,.004,gap)
      let light=.87-.18*shade, roughness=.78, emission=[0,0,0], normal=n
      if(!kind||kind==='coat'||kind==='fleece') {
        // Brush downward on the sides and along the spine on upward faces.
        const across=.26*fine
        const over=.22*n[1]*(B.n3(151*X+2*warp,137*y,24*z)-.5)
        normal=K.V.norm([n[0]+across*n[2]+over*n[1],n[1]-over*n[0],n[2]-across*n[0]])
        roughness=.87
      }
      if(tag==='head') light-=.16*fade(.43,.69,y)
      let grain=.48*brush+.054*fine
      let c=mix([122,162,193],[208,236,248],.67*high+.33*fade(.04,.63,y))
      const ink=[52,37,40]
      if(kind==='fleece'||tag==='body' && y<.255-.23*x+.015*brush) {
        c=mix([199,178,159],[255,248,225],.26+.74*high)
        if(tag==='body') light-=.1*fade(.25,.46,y)
        if(tag==='head') light+=.055
      } else if(tag==='tail') {
        c=mix(c,[73,118,159],.38*fade(.423,.31,y))
      } else if(kind==='brow') {
        c=mix([123,161,185],[196,224,237],high)
        grain*=.25
      } else if(kind==='ear') {
        const {r,h}=pinna(x,y,z)
        const cup=fade(.92,.74,r)*fade(-.036,-.015,h)
        c=mix(c,mix([129,139,158],[202,192,194],fade(.74,.568,y)),cup)
        light+=.05*fade(.12,0,abs(r-.87))+.07*shade*cup
      } else if(kind==='slate'||kind==='nail') {
        c=mix([48,59,76],[122,138,154],high)
        grain=.045*warp
        roughness=.46
      } else if(kind==='ivory') {
        c=mix([225,193,141],[255,249,222],fade(.44,.574,z))
        light+=.08
        grain=.02*fine
        roughness=.32
      } else if(kind==='tip'||kind==='trunk') {
        grain*=.24
        if(kind==='trunk' && y>.324) {
          const wave=y+1.44*x*x+.005*sin(31*y)
          const ripple=sin(126*wave)
          const fold=fade(.28,.49,z)*fade(.614,.544,y)*fade(.324,.371,y)*fade(.13,.92,n[2])
          const slope=.105*fold*cos(126*wave)
          normal=K.V.norm([n[0]+2.88*X*slope,n[1]+(1+.155*cos(31*y))*slope,n[2]])
          light+=fold*(.035*cos(126*wave)-.09*fade(.52,.99,ripple))
        }
        if(y<.364) {
          const {u,v,h,pit}=snout(X,y,z)
          const rim=fade(.045,.036,hypot(u,v*1.1))*fade(.008,.024,h)
          c=mix(c,[132,143,162],rim)
          c=mix(c,[37,34,45],fade(.014,.008,pit)*fade(.002,.017,h))
        }
      } else if(tag==='head' && z>.348) {
        const smile=.462+.039*fade(.09,.157,x)
        const d=hypot(max(0,x-.153),y-smile)
        c=mix(c,ink,fade(.006,.001,d)*fade(.076,.102,x)*fade(.382,.424,z))
        if(y>.559 && z>.392) {
          const q=.86*(x-.117)-.51*(z-.474)
          const u=q/.037, v=(y-.631-.003*u)/.032
          const r=hypot(u,v)
          light-=.22*fade(1.6,.93,r)*fade(-.7,.48,v)
          if(r<1.1) {
            const iris=hypot(u+.075,v+.034)
            const glint=max(fade(.267,.152,hypot(s*u+.3,v-.34)),fade(.135,.047,hypot(s*u-.34,v+.35)))
            let eye=mix([57,28,24],[148,83,44],fade(.26,-.87,v))
            eye=mix(eye,[34,18,20],fade(.69,.54,iris))
            eye=mix(ink,eye,fade(.99,.85,iris))
            eye=mix(eye,[210,198,180],fade(.94,1.07,iris)*(.25+.45*fade(-.7,.3,v)))
            eye=mix(eye,[34,22,26],fade(.99-.17*v,1.09-.16*v,r))
            c=mix(c,mix(eye,[255,255,246],glint),fade(1.1,.98,r))
            emission=[.59*glint,.57*glint,.54*glint]
            light=1
            grain=0
            normal=n
            roughness=.16
          }
        }
      }
      const color=c.map(a=>max(0,min(1,a*(light+grain)/255))**2.2)
      return {color,roughness,metallic:0,emission,normal}
    }

    if(options) {
      field=S.modelSource().field
      const resolution=.0091
      const raw=K.model.fromSdf((x,y,z)=>{
        let d=max(.003-y,field.sdf(x,y,z))
        if(x<-.052 && y<.36 && z>.418) {
          const {h,pit}=snout(x,y,z)
          // Flare each nostril at the opening and keep the dome between them.
          d=max(d,min(.01+.003*fade(.024,.041,h)-pit,h-.015))
        }
        return d<0?min(-.0005,d):max(.0005,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1600000})
      const reduced=K.procedural.geometry.simplifyQEM(connectedSurface(raw),{
        target:options.targetTriangles??14000,minNormal:.42,maxPairs:7600000})
      if(reduced.status!=='ok'||reduced.triangles.length!==14000) throw new Error('Snowtusk reduction failed: '+reduced.status)
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Snowtusk',fur:false,resolution,bounds,topology})
      mesh.sampleSurface=sampleSurface
      mesh.points=mesh.points.map(p=>[...p])
      for(const {tip,base,reach} of tips) {
        const axis=K.V.norm(K.V.sub(tip,base))
        for(const p of mesh.points) {
          const t=fade(2.1*reach,.25*reach,K.V.dist(p,tip))
          if(!t) continue
          const along=K.V.dot(K.V.sub(p,tip),axis)
          for(let i=0;i<3;i++) p[i]+=t*(axis[i]*reach+.48*(tip[i]+axis[i]*along-p[i]))
        }
      }
      const height=max(...mesh.points.map(p=>p[1]))
      for(const p of mesh.points) {
        p[1]+=fade(.888,height,p[1])*(.94-height)
        p[1]=max(0,p[1]-.006*fade(.037,.006,p[1]))
      }
    }
    function pose(t,dt,pup) {
      const a=t*2*PI/3, rise=.004*(1-cos(a))
      pup.pose.body={pos:[0,rise,0]}
      for(const leg of ['legFL','legFR','legBL','legBR']) pup.pose[leg]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.5*sin(a),2.5*sin(a),.86*sin(2*a)]}
      pup.pose.tail={rot:[2*sin(2*a),9*sin(a),8*sin(a)]}
      pup.pose.earL={rot:[0,0,-7*(.5-.5*cos(a))**25]}
      pup.pose.earR={rot:[0,0,6*(.5-.5*cos(a-.48))**24]}
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.47,.04],dist:2.5,pitch:.1,yaw:.65}})
    for(const name in parts) parts[name].ids=tags[name]
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:3,pose}]})
    const names=Object.keys(parts)
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)) throw new Error('Missing Snowtusk anchor')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:names.indexOf(parts[names[j]].parent)}))
    const expected=['body','head','tail','earL','earR','legFL','legFR','legBL','legBR']
    if(model.joints.length!==expected.length || expected.some((name,i)=>model.joints[i].name!==name))
      throw new Error('Invalid Snowtusk joint order')
    for(const clip of model.animations) for(const frame of clip.frames)
      frame.matrices=anchors.map(i=>frame.matrices[i])
    const rigid=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const weights=K.procedural.geometry.modelSkin.blend(mesh,rigid,weightZones,8)
      .map((row,i)=>mesh.points[i][1]<.075 ? rigid[i] : row.filter(([,w])=>w!==0))
    if(weights.length!==mesh.points.length || weights.some(row=>
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6 ||
      row.some(([i,w])=>!Number.isInteger(i)||i<0||i>=9||!Number.isFinite(w)||w<=0)))
      throw new Error('Invalid Snowtusk skin')
    model.meshes[0].weights=weights
    return model
  }
  return {id:'snowtusk',name:'Snowtusk',seed:213,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
