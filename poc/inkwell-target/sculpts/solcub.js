const {fade,mix}=require('../sculpt-finish')
const {abs,min,max,hypot,sin,cos,PI}=Math
const bounds={min:[-.43,-.034,-.66],max:[.37,1.16,.54]}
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
  const torso=points.findIndex(([x,y,z])=>abs(x)<.25 && y>.3 && y<.55 && abs(z)<.25)
  if(torso<0) throw new Error('Missing Solcub torso')
  const main=root(torso)
  const kept=[]
  const index=points.map((p,i)=>root(i)===main ? kept.push(p)-1 : -1)
  if(kept.length<=points.length*.99) throw new Error('Detached Solcub part')
  return {points:kept,triangles:faces.filter(f=>index[f[0]]>=0).map(f=>f.map(i=>index[i]))}
}

// The pinna leans outwards and opens towards the front of the skull.
function ear(x,y,z) {
  const t=(y-.934)/.126, u=(x-.19-.049*t)/(.107-.046*max(-1,min(1,t)))
  const v=(z-.18+.041*t+.044*u)/.068
  const r=hypot(u,t)
  return {d:.068*max(hypot(r,v)-1,.7-hypot(u,t,(v-.76)*.84)),r,v}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.39,0])
    joint('head',[0,.644,.172],'body',.126)
    joint('tail',[0,.416,-.263],'body',.071)
    for(const s of [1,-1]) joint(s>0?'earL':'earR',[s*.185,.88,.189],'head',.065)
    for(const s of [1,-1]) joint(s>0?'legFL':'legFR',[s*.122,.367,.133],'body',.119)
    for(const s of [1,-1]) joint(s>0?'legBL':'legBR',[s*.119,.37,-.177],'body',.125)

    const tips=[]
    function region(tag,s=1,k=.023) {
      const opt={tag,...S.grp(k),res:.026}
      const mirror=([x,y,z])=>[s*x,y,z]
      const mat=kind=>({r:[1,2,3,4],kind})
      const ball=(p,r,kind)=>S.ball(mirror(p),r,mat(kind),opt)
      const tube=(path,r,end,kind)=>S.tube(path.map(mirror),r,end,mat(kind),opt)
      function lock(kind,r,a,b,c) {
        const path=[a,b,c].map(mirror)
        S.tube(path,t=>.006+(r-.006)*(1-t)*(1+.85*t),0,mat(kind),{tag,res:.025})
        tips.push({base:path[1],tip:path[2]})
      }
      return {ball,tube,lock}
    }

    const body=region('body',1,.048)
    body.ball([0,.387,-.022],[.181,.17,.323])
    body.ball([0,.407,.125],[.187,.207,.184])
    body.ball([0,.4,-.177],[.176,.152,.168])
    body.ball([0,.553,.153],[.182,.219,.169])
    body.ball([0,.557,.234],[.163,.136,.094],'bib')
    body.lock('bib',.086,[0,.55,.263],[0,.433,.304],[0,.317,.322])
    body.lock('bib',.058,[0,.563,.315],[0,.502,.361],[0,.391,.355])
    body.lock('bib',.038,[0,.59,.341],[0,.548,.365],[0,.481,.397])

    const head=region('head',1,.034)
    head.ball([0,.799,.199],[.24,.218,.213],'face')
    head.ball([0,.716,.243],[.239,.124,.155],'face')
    head.ball([0,.671,.307],[.144,.078,.091],'chin')
    head.lock('crest',.058,[-.012,.975,.25],[.005,1.033,.237],[.033,1.105,.175])
    head.lock('crest',.038,[-.065,.963,.239],[-.076,1.02,.226],[-.053,1.063,.214])
    head.lock('crest',.042,[.053,.968,.212],[.077,1.008,.18],[.104,1.053,.142])

    head.lock('amber',.077,[0,.849,.061],[0,.774,-.015],[0,.719,-.088])
    head.lock('amber',.081,[0,.755,.043],[0,.681,-.014],[0,.587,-.077])

    // A broad upper bill narrows to a curved hook over the lower mandible.
    const bill=region('head',1,.014)
    bill.ball([0,.704,.389],[.101,.05,.05],'bill')
    bill.tube([[0,.733,.377],[0,.719,.413],[0,.699,.441],[0,.672,.453],[0,.631,.451]],
      t=>.057-.048*t*t,0,'bill')
    region('head').ball([0,.669,.393],[.078,.034,.051],'bill')

    for(const s of [1,-1]) {
      const side=s>0?'L':'R'
      const pinna=region('ear'+side,s)
      pinna.ball([.19,.934,.18],.18,'ear').sd=(x,y,z)=>ear(s*x,y,z).d
      pinna.lock('down',.03,[.175,.883,.245],[.208,.923,.219],[.24,.95,.201])
      pinna.lock('down',.022,[.186,.876,.241],[.221,.893,.218],[.249,.904,.194])

      head.ball([s*.111,.797,.345],[.08,.069,.051],'face')
      head.ball([s*.103,.85,.326],[.082,.057,.063],'face')
      const face=region('head',s)
      face.tube([[.061,.827,.404],[.084,.853,.401],[.119,.88,.375],[.157,.906,.343]],.021,.006,'brow')
      face.lock('brow',.017,[.078,.85,.39],[.126,.87,.368],[.168,.884,.327])
      face.lock('amber',.052,[.176,.817,.226],[.24,.799,.203],[.281,.814,.164])
      face.lock('gold',.065,[.166,.762,.248],[.245,.739,.215],[.316,.742,.163])
      face.lock('ruff',.076,[.135,.704,.271],[.227,.679,.23],[.294,.623,.182])
      face.lock('ruff',.067,[.116,.682,.292],[.191,.644,.253],[.235,.578,.209])
      face.lock('ruff',.049,[.083,.676,.319],[.139,.623,.304],[.142,.536,.264])
      face.lock('ruff',.048,[.112,.711,.326],[.186,.7,.307],[.255,.652,.281])
      for(const [y,z,w] of [[.913,-.064,.063],[.81,-.1,.083],[.697,-.087,.077],[.608,-.073,.06]]) {
        face.lock('amber',w,[.046,y+.006,.08],[.081,y-.046,.026],[.135,y-.079,z+.012])
        face.lock('amber',w,[.132,y-.032,.122],[.178,y-.077,.079],[.229,y-.126,z+.085])
      }
      const mane=region('body',s)
      mane.lock('bib',.067,[.069,.563,.284],[.086,.475,.309],[.053,.363,.321])
      mane.lock('bib',.058,[.119,.587,.24],[.145,.506,.253],[.141,.411,.237])
      mane.lock('bib',.05,[.052,.567,.324],[.075,.504,.347],[.054,.414,.359])
      mane.lock('bib',.039,[.084,.577,.302],[.127,.537,.313],[.123,.463,.318])
      mane.lock('amber',.059,[.115,.584,.151],[.179,.55,.117],[.202,.479,.094])

      // Overlapping flights and coverts wrap around the shoulder.
      const wing=region('body',s,.012)
      wing.ball([.166,.484,-.063],[.076,.089,.171],'wing')
      for(const [y,z,len,x,r] of [
        [.541,-.055,.218,.172,.041],[.512,-.055,.247,.194,.043],
        [.476,-.047,.227,.202,.041],[.449,-.034,.196,.195,.036],
        [.546,.004,.137,.193,.031],[.518,.007,.161,.215,.032],
        [.484,.013,.156,.228,.032],[.454,.017,.127,.225,.029],
        [.527,.04,.092,.216,.033],[.494,.052,.098,.228,.033],[.464,.044,.083,.227,.03]
      ]) {
        const end=[x-(len>.18?.027:.004),y-.034,z-len]
        const feather=region('body',s,0)
        feather.tube([[x-.026,y+.004,z],[x,y-.012,z-.41*len],end],
          t=>r*(1-.27*t-.55*t**4)+.004,0,len>.18?'flight':'wing')
      }

      const front=region('legF'+side,s,.041)
      front.ball([.12,.365,.129],[.091,.145,.105])
      front.tube([[.128,.334,.125],[.135,.234,.111],[.124,.092,.145],[.123,.051,.153]],.076,.058)
      const rear=region('legB'+side,s,.041)
      rear.ball([.118,.324,-.193],[.096,.151,.114])
      rear.tube([[.122,.317,-.173],[.141,.228,-.202],[.159,.149,-.264]],.088,.052)
      rear.tube([[.159,.167,-.264],[.158,.056,-.257]],.055,.049)
      for(const [leg,tag,x,z] of [[front,'legF',.123,.16],[rear,'legB',.158,-.245]]) {
        leg.ball([x,.045,z],[.073,.061,.077])
        for(const i of [-1,0,1]) {
          const toe=region(tag+side,s,0)
          const a=x+i*.049,b=z+.058-.012*abs(i)
          toe.ball([a,.027,b],[.031,.051,.05],'toe')
          toe.tube([[a,.026,b+.039],[a,.009,b+.059]],.016,.008,'claw')
        }
      }
    }

    const tail=region('tail',-1,.01)
    tail.tube([[0,.421,-.27],[.026,.402,-.361],[.059,.347,-.395],[.093,.278,-.427],
      [.14,.23,-.466],[.197,.203,-.509],[.257,.2,-.54],[.3,.218,-.559],[.324,.25,-.566]],.029,.018,'tail')
    tail.lock('plume',.052,[.314,.243,-.564],[.353,.291,-.591],[.347,.386,-.562])
    tail.lock('plume',.031,[.328,.249,-.571],[.371,.262,-.605],[.394,.306,-.621])
    tail.lock('plume',.027,[.325,.255,-.563],[.314,.294,-.547],[.321,.335,-.526])

    let field,mesh
    function sampleSurface([X,y,z],n) {
      const x=abs(X), s=Math.sign(X)
      const {material,tag,distance}=field.surfaceAt(X,y,z)
      const {kind}=material
      const warp=B.n3(x*10,y*9,z*8)-.5
      const brush=B.n3(75*x+warp*3,18*y,59*z)-.5
      const gap=field.sdf(X+.032*n[0],y+.032*n[1],z+.032*n[2])-distance
      const high=fade(-.79,.86,n[1]+.24*n[2]+.24*warp)
      let light=(.718+.064*high+.085*brush)*(1-.27*fade(.031,.002,gap))
      const cream=mix([229,180,125],[255,243,211],.28+.72*high)
      const navy=mix([34,32,61],[74,83,135],high)
      const ink=[50,25,24]
      let c=mix([191,98,43],[248,169,68],.17+.83*high), roughness=.74, emission=[0,0,0]
      if(kind==='ear') {
        const {r,v}=ear(x,y,z)
        if(v>.04) {
          c=mix([110,51,33],[195,110,61],fade(.2,.84,r))
          c=mix(c,[255,172,74],fade(.69,.79,r))
        }
      } else if(kind==='bill') {
        const smile=.677+.031*fade(.055,.097,x)+.014*fade(.416,.45,z)
        c=mix([113,54,32],[239,154,64],high)
        c=mix(c,[255,202,110],fade(.718,.779,y))
        const nostril=hypot((x-.039)/.007,(y-.742+.44*(x-.039))/.011)
        const lip=fade(.0065,.0015,abs(y-smile))*fade(.463,.438,z)
        c=mix(c,ink,max(lip,fade(1.14,.6,nostril)))
        roughness=.39
      } else if(kind==='brow'||kind==='down'||kind==='chin'||kind==='bib'||kind==='ruff') {
        c=cream
        if(kind==='brow') light-=.012
        if(kind==='bib') light+=.055+.026*cos(130*x+41*y)
        if(kind==='bib'||kind==='ruff') light+=.068*brush-.065*fade(.46,-.24,n[1])
        if(kind==='ruff') c=mix(c,[248,172,81],fade(.673,.748,y+.016*brush))
      } else if(tag==='head') {
        if(kind==='crest') c=mix(c,[255,208,94],.41)
        const cheek=.725+.13*x+.014*sin(68*x+19*z)+.01*brush
        c=mix(c,cream,fade(.012,-.016,y-cheek)*fade(.17,.292,z))
        if(z>.301&&y>.727&&y<.874) {
          const q=.88*(x-.111)-.47*(z-.396)
          const u=q/.058, v=(y-.795-.008*u)/.046
          const d=max(hypot(u,v),.87*v-.29*u+.12)
          const lash=max(abs(v-.56+.4*(u-.87))-.14+.32*(u-.87),u-1.4,.45-u)
          const rim=min(d-1.08-.095*v,lash)
          c=mix(c,[38,19,22],fade(.087,-.017,rim))
          if(d<1) {
            const a=(q+.008)/.044,b=(y-.798)/.046,r=hypot(a,b)
            const shine=max(fade(.29,.155,hypot(s*a+.27,b-.37)),fade(.141,.065,hypot(s*a-.38,b+.31)))
            const iris=fade(1.04,.93,r)
            const blue=fade(.63,-.7,b)
            let teal=mix([15,53,73],[57,230,233],blue)
            teal=mix(teal,[12,24,37],fade(.51,.38,hypot(a,b*.78)))
            teal=mix([14,36,46],teal,fade(1,.83,r))
            c=mix(c,mix([255,247,219],teal,iris),fade(1,.89,d))
            c=mix(c,[255,255,252],shine)
            light=.95
            roughness=.19
            emission=[.005+.66*shine,.065*blue*iris+.66*shine,.078*blue*iris+.65*shine]
          }
        }
      } else if(kind==='plume') {
        const u=.7*(x-.341)-.71*(z+.578), h=y-.284
        const edge=h>.002?.51*h-.011:.51*h+.011
        const bolt=fade(.015,.009,abs(u-edge)+.23*abs(h))*fade(.051,.038,abs(h))
        c=mix(navy,[255,202,81],bolt)
        emission=[.31*bolt,.18*bolt,.046*bolt+.018]
      } else if(kind==='flight'||kind==='wing') {
        const row=(y-.16*z)*28
        const band=abs(row-Math.round(row))
        const scale=16*z-1.47*band*band+.5*Math.round(row)
        const scallop=cos(2*PI*scale)
        light+=.05-.11*fade(.32,.49,band)
        if(kind==='wing'||z>-.15) light+=.041*sin(2*PI*scale)-.19*fade(.63,1,scallop)
        if(kind==='flight') c=mix(c,navy,fade(-.139,-.203,z+.014*scallop))
        else c=mix(c,[255,187,90],.23)
      } else if(kind==='claw'||y<.008) {
        c=mix([112,58,36],[192,110,58],high)
        roughness=.45
      } else if(kind==='toe') c=mix(c,[250,191,112],.47)
      else if(tag==='body') c=mix(c,cream,fade(.024,-.018,y-.288+.31*x-.23*z))
      return {color:c.map(a=>max(0,min(1,a*light/255))**2.2),roughness,metallic:0,emission,normal:n}
    }
    if(options) {
      field=S.modelSource().field
      const resolution=.0116
      const raw=K.model.fromSdf((x,y,z)=>{
        let d=field.sdf(x,y,z)
        // Close narrow gaps behind the feathers and brow tufts.
        if(abs(d)<.015 && y>.36) {
          const h=resolution
          d=(3*d+field.sdf(x-h,y,z)+field.sdf(x+h,y,z)+field.sdf(x,y-h,z)+field.sdf(x,y+h,z)
            +field.sdf(x,y,z-h)+field.sdf(x,y,z+h))/9
        }
        d=max(.003-y,d)
        return d<0?min(-.0004,d):max(.0004,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1700000})
      const reduced=K.procedural.geometry.simplifyQEM(connectedSurface(raw),{
        target:options.targetTriangles??14000,minNormal:.18,maxPairs:6200000})
      if(reduced.status!=='ok'||reduced.triangles.length!==14000) throw new Error('Solcub reduction failed: '+reduced.status)
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Solcub',fur:false,resolution,bounds,topology})
      mesh.sampleSurface=sampleSurface
      // QEM returns immutable positions. Shape the contacts and fur on writable points.
      mesh.points=mesh.points.map(p=>[...p])
      for(const {tip,base} of tips) {
        const axis=K.V.norm(K.V.sub(tip,base))
        for(const p of mesh.points) {
          const t=fade(.03,.006,K.V.dist(p,tip))
          if(!t) continue
          const along=K.V.dot(K.V.sub(p,tip),axis)
          for(let i=0;i<3;i++) p[i]+=t*(axis[i]*.012+.65*(tip[i]+axis[i]*along-p[i]))
        }
      }
      for(const p of mesh.points) p[1]=max(0,p[1]-.007*fade(.04,.007,p[1]))
    }
    function pose(t,dt,pup) {
      const a=t*2*PI/3, rise=.005*(1-cos(a))
      pup.pose.body={pos:[0,rise,0]}
      for(const leg of ['legFL','legFR','legBL','legBR']) pup.pose[leg]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.6*sin(a),2.7*sin(a),.86*sin(2*a)]}
      pup.pose.tail={rot:[3*sin(2*a),5*sin(a),8*sin(a)]}
      pup.pose.earL={rot:[0,0,-7*(.5-.5*cos(a))**25]}
      pup.pose.earR={rot:[0,0,6*(.5-.5*cos(a-.48))**24]}
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.55,0],dist:2.7,pitch:.1,yaw:.65}})
    for(const name in parts) parts[name].ids=tags[name]
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:3,pose}]})
    const names=Object.keys(parts)
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||anchors.length!==9) throw new Error('Missing Solcub anchor')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:names.indexOf(parts[names[j]].parent)}))
    for(const clip of model.animations) for(const frame of clip.frames)
      frame.matrices=anchors.map(i=>frame.matrices[i])
    const rigid=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const weights=K.procedural.geometry.modelSkin.blend(mesh,rigid,weightZones,10).map((row,i)=>{
      // Keep the soles rigid so no part of the breath cycle lifts a foot.
      if(mesh.points[i][1]<.14 && mesh.partTags[i].startsWith('leg')) return rigid[i]
      return row.filter(([,w])=>w!==0)
    })
    const rig=['body','head','tail','earL','earR','legFL','legFR','legBL','legBR']
    if(model.joints.length!==9 || rig.some((name,i)=>model.joints[i].name!==name) || weights.length!==mesh.points.length || weights.some(row=>
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6 ||
      row.some(([i,w])=>!Number.isInteger(i)||i<0||i>=9||!Number.isFinite(w)||w<0)))
      throw new Error('Invalid Solcub skin')
    model.meshes[0].weights=weights
    return model
  }
  return {id:'solcub',name:'Solcub',seed:618,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
