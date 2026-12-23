const { fade, mix, strokes } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI, sign, floor } = Math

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
  if(size<=points.length*.99) throw new Error('Disconnected Volcadrake part')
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
    joint('body',[0,.72,0])
    joint('head',[0,1.368,.112],.121)
    joint('tail',[0,.564,-.157],.147)
    for(const s of [1,-1]) joint(s>0?'wingL':'wingR',[s*.15,1.058,-.137],.104)
    for(const s of [1,-1]) {
      const leg=s>0?'legL':'legR'
      joint(leg,[s*.136,.581,0],.17)
      // The back of each thigh touches the tail directly below the pelvis.
      weightZones.push({a:leg,b:'tail',center:[s*.12,.47,-.15],radius:.15})
    }

    const V=K.V, tips=[]
    let group=0
    function region(tag,s=1,k=.018) {
      const opts={tag,g:++group,k,res:.024}
      const point=([x,y,z])=>[s*x,y,z]
      const coat=kind=>({kind,r:[1,2,3,4]})
      const ball=(kind,p,r)=>S.ball(point(p),r,coat(kind),opts)
      const tube=(kind,path,r,end)=>S.tube(path.map(point),r,end,coat(kind),opts)
      function spike(kind,r,path,length=.018) {
        const pts=path.map(point)
        // Leave the neighbouring fingers outside the tip adjustment.
        const hand=kind==='claw' && tag==='body'
        tips.push({tip:pts.at(-1),axis:V.norm(V.sub(pts.at(-1),pts.at(-2))),
          length:hand?.007:length,radius:hand?.023:.044})
        S.tube(pts,t=>.009+(r-.009)*(1-t)*(1+.48*t),0,coat(kind),{...opts,g:++group})
      }
      return {ball,tube,spike}
    }


    // Piecewise linear sections form a folded shell. Each row gives the
    // station, centre across the two other axes and the two half widths.
    // Z sections run from the back toward the face.
    function shell(tag,s,finish,rows,alongZ=false,tilt=0,corner=.33,chevron=0) {
      const start=rows[0][0], end=rows.at(-1)[0]
      const center=[s*rows[1][1],(start+end)/2,rows[1][2]]
      const size=[0,(end-start)/2,0]
      for(const [,a,b,w,h] of rows) {
        size[0]=max(size[0],abs(s*a-center[0])+w)
        size[2]=max(size[2],abs(b-center[2])+h+abs(tilt)*w)
      }
      const orient=([x,y,z])=>alongZ?[x,z,y]:[x,y,z]
      const solid=region(tag).ball(finish,orient(center),orient(size))
      solid.br=hypot(...size)+abs(chevron)*size[0]
      const section=(X,Y,Z,paint=false)=>{
        const t=alongZ?Z:Y-chevron*abs(X)
        if(!paint && (t<start-.04 || t>end+.04)) return max(start-t,t-end)
        let i=1
        while(i<rows.length-1 && t>rows[i][0]) i++
        const a=rows[i-1], b=rows[i], f=max(0,min(1,(t-a[0])/(b[0]-a[0])))
        const dx=s*X-a[1]-f*(b[1]-a[1])
        const dz=(alongZ?Y:Z)-a[2]-f*(b[2]-a[2])-tilt*dx
        const w=a[3]+f*(b[3]-a[3]), h=a[4]+f*(b[4]-a[4])
        const u=dx/w, v=dz/h
        if(paint) return {u,v,t:(t-start)/(end-start),dx,dz:dz+tilt*dx,w,h}
        const rim=max(abs(u)+corner*abs(v),abs(v)+corner*abs(u),.76*(abs(u)+abs(v)))
        return max(start-t,t-end,(rim-1)*min(w,h))
      }
      solid.sd=section
      solid.coords=section
    }


    const body=region('body',1,.044), head=region('head'), tail=region('tail',1,.03)
    body.ball('hide',[0,.586,-.029],[.197,.217,.184])
    body.ball('hide',[0,.771,0],[.176,.238,.171])
    body.ball('hide',[0,.978,.02],[.226,.248,.208])
    body.tube('hide',[[0,1.039,.019],[0,1.206,.048],[0,1.38,.121],[0,1.47,.142]],.169,.117)
    // Each overlapping scute curves around the rib cage.
    const scutes=[
      [.375,.071,.062],[.423,.123,.082],[.482,.151,.102],[.55,.175,.112],[.618,.183,.114],
      [.688,.194,.121],[.756,.208,.138],[.83,.23,.158],[.914,.252,.166],
      [1.006,.253,.154],[1.095,.243,.122],[1.175,.229,.108],
      [1.239,.227,.101],[1.3,.249,.098],[1.361,.267,.096]
    ]
    for(const [y,z,w] of scutes) {
      shell('body',1,'gold',[[y,0,z-.027,w*.88,.032],[y+.026,0,z-.057,w,.073],
        [y+.101,0,z-.101,w*.92,.084]],false,0,.38,.66)
    }
    body.ball('hide',[0,1.125,.06],[.177,.134,.144])
    head.ball('hide',[0,1.491,.174],[.152,.136,.165])
    shell('head',1,'hide',[[.112,0,1.484,.151,.105],[.24,0,1.464,.155,.112],
      [.334,0,1.428,.108,.085],[.404,0,1.413,.084,.072],[.431,0,1.401,.056,.048]],true)
    head.spike('hide',.065,[[0,1.388,.369],[0,1.347,.391],[0,1.303,.384]])
    shell('head',1,'rock',[[.025,0,1.61,.023,.052],[.128,0,1.609,.065,.081],
      [.225,0,1.59,.054,.067],[.344,0,1.496,.014,.021]],true)
    for(const s of [1,-1]) {
      const face=region('head',s)
      face.ball('hide',[.117,1.495,.17],[.052,.09,.102])
      face.ball('brow',[.119,1.564,.219],[.044,.047,.054])
      face.spike('horn',.057,[[.076,1.565,.162],[.116,1.652,.066],[.172,1.711,-.051],
        [.146,1.784,-.139],[.176,1.831,-.191]],.023)
      for(let i=0;i<3;i++) {
        const x=.078+.032*i, y=1.581+.055*i, z=.147-.094*i
        face.spike('rock',.044-i*.006,[[x,y,z],[x+.059,y+.065,z-.055]])
        face.spike('rock',.047-i*.006,[[.108,1.526-.061*i,.189],[.167,1.542-.062*i,.1],
          [.215-.016*i,1.602-.097*i,.026-.01*i]])
      }
      face.spike('brow',.028,[[.024,1.512,.331],[.097,1.56,.282],[.16,1.622,.195]])
      face.spike('hide',.032,[[.067,1.452,.32],[.145,1.483,.238],[.18,1.499,.159]])
      face.ball('hide',[.053,1.463,.393],[.023,.026,.029])

      const arm=region('body',s,.024), leg=region(s>0?'legL':'legR',s,.03)
      arm.ball('hide',[.207,1.026,.018],[.112,.119,.135])
      arm.tube('hide',[[.227,1.02,.012],[.293,.917,-.007],[.36,.82,-.018]],.092,.057)
      arm.ball('hide',[.299,.909,.023],[.069,.091,.075])
      arm.tube('hide',[[.354,.825,-.022],[.39,.734,.067],[.399,.629,.154]],.073,.047)
      arm.ball('hide',[.395,.594,.165],[.065,.076,.055])
      for(let i=0;i<3;i++) {
        const x=.383+.036*i, y=.491+.011*i, z=.211-.05*i
        arm.tube('hide',[[x,.594,z],[x+.017,y,z+.033]],.024,.02)
        arm.spike('claw',.021,[[x+.017,y,z+.03],[x+.008,y-.032,z+.039],[x-.023,y-.041,z+.038]])
        const h=.641+i*.071
        shell('body',s,'rock',[[h,.412,.144-.057*i,.023,.045],[h+.065,.425,.09-.054*i,.047,.068],
          [h+.147,.464,.029-.061*i,.013,.015]],false,-.36)
        const l=.447+.071*i
        shell(s>0?'legL':'legR',s,'rock',[[l,.228,.173-.049*i,.022,.026],
          [l+.062,.22,.127-.05*i,.063,.064],[l+.147,.204,.059-.041*i,.019,.019]],false,-.77)
      }
      arm.tube('hide',[[.368,.616,.174],[.311,.597,.193],[.299,.551,.209]],.034,.022)
      arm.spike('claw',.024,[[.299,.552,.209],[.312,.527,.206]])
      for(const [x,y,z,r] of [[.221,1.075,.13,.036],[.259,1.043,.124,.024],[.21,1.018,.146,.019],
        [.274,1.086,.086,.02],[.236,.986,.131,.015]]) arm.ball('rock',[x,y,z],[r,r*1.12,r*.61])

      leg.tube('hide',[[.135,.599,-.042],[.192,.483,.051],[.216,.383,.122]],.126,.08)
      leg.ball('hide',[.174,.518,-.014],[.115,.159,.14])
      leg.ball('hide',[.217,.375,.134],[.079,.076,.08])
      leg.tube('hide',[[.214,.373,.116],[.232,.246,-.046],[.247,.097,.029]],.077,.056)
      leg.spike('rock',.044,[[.232,.234,-.066],[.243,.283,-.147]])
      for(const h of [.126,.178]) {
        const z=.1-.47*h
        shell(s>0?'legL':'legR',s,'rock',[[h,.258,z+.023,.018,.025],
          [h+.04,.267,z,.045,.042],[h+.092,.268,z-.049,.025,.018]],false,-.48)
      }
      leg.ball('hide',[.254,.061,.065],[.099,.067,.112])
      for(const i of [-1,0,1]) {
        const x=.263+.092*i,z=.219-.043*abs(i)
        leg.tube('hide',[[.256+.039*i,.063,.054],[x,.052,z]],.054,.042)
        leg.spike('claw',.041,[[x,.052,z],[x+.017*i,.061,z+.036],[x+.037*i,.032,z+.077],
          [x+.043*i,.013,z+.087]],.011)
      }
    }
    // Sweep the tail to the right so the fire reads beside the legs.
    const spine=[[0,.575,-.064,.161],[0,.465,-.238,.127],[-.035,.323,-.478,.108],
      [-.139,.227,-.667,.088],[-.281,.172,-.837,.068],[-.421,.178,-.969,.054],
      [-.549,.213,-1.065,.044],[-.602,.275,-1.132,.034]]
    for(let i=1;i<spine.length;i++) {
      const a=spine[i-1], b=spine[i]
      tail.tube('hide',[a.slice(0,3),b.slice(0,3)],a[3],b[3])
      const [x,y,z,r]=b
      tail.spike('rock',r*.69,[[x,y+r*.78,z-r*.4],[x-r*.46,y+r*1.38,z-r*1.16]],.009)
    }
    for(const [y,z,w,h] of [
      [.57,-.194,.085,.112],[.705,-.16,.091,.114],[.839,-.167,.094,.119],
      [.981,-.178,.102,.129],[1.126,-.141,.101,.129],[1.266,-.081,.088,.122],
      [1.392,-.021,.082,.12],[1.508,.018,.068,.115]
    ]) {
      shell(y>1.42?'head':'body',1,'rock',[[z-h,0,y-.053,.015,.016],
        [z-.039,0,y,w,.084],[z+.071,0,y+.019,w*.87,.097]],true)
    }
    tail.tube('fire',[[-.602,.277,-1.132],[-.623,.363,-1.174]],.028,.079)
    tail.spike('fire',.081,[[-.623,.365,-1.174],[-.655,.439,-1.224],
      [-.617,.517,-1.234],[-.63,.575,-1.207],[-.669,.619,-1.213]])
    tail.spike('fire',.052,[[-.593,.353,-1.146],[-.533,.403,-1.119],[-.551,.462,-1.093],[-.53,.505,-1.092]])
    tail.spike('fire',.052,[[-.658,.349,-1.166],[-.735,.39,-1.173],[-.749,.471,-1.203]])
    tail.spike('fire',.046,[[-.631,.356,-1.202],[-.612,.404,-1.265],[-.64,.478,-1.299]])

    // Fan coordinates keep each spar on the same cambered surface as its web.
    const fan=y=>fade(.982,1.742,y)
    const span=y=>.597-.566*fan(y)
    const origin=y=>.135+.265*fan(y)
    const depth=(x,y)=>-.157-.61*(x-.135)-.29*(1.13-y)-.056*sin((x-.135)*5)
    const ends=[.833,.898,.792,.721,.666]
    for(const s of [1,-1]) {
      const wing=region(s>0?'wingL':'wingR',s,.012)
      wing.ball('hide',[.16,1.023,-.173],[.074,.125,.082])
      const web=wing.ball('web',[.434,1.112,-.436],.84)
      web.sd=(X,y,z)=>{
        const x=s*X, u=(x-origin(y))/span(y)*4
        const i=max(0,min(3,floor(u))), v=max(0,min(1,u-i))
        const bottom=ends[i]+(ends[i+1]-ends[i])*v+.12*Math.sqrt(4*v*(1-v))
        const bow=.024*sin(PI*v)*fade(1.55,.91,y)
        return max(.15-x,x-.728,y-1.592,bottom-y,origin(y)-x,x-origin(y)-span(y),
          abs(z-depth(x,y)+bow)-.029)
      }
      wing.tube('hide',[[.112,1.044,-.107],[.205,1.131,-.215],[.259,1.214,-.249],
        [.401,1.576,depth(.401,1.576)]],.066,.039)
      for(let i=0;i<=4;i++) {
        const path=[]
        for(let j=0;j<=8;j++) {
          const y=1.58+(ends[i]-1.58)*j/8, x=origin(y)+i*span(y)/4
          path.push([x,y,depth(x,y)])
        }
        wing.tube('spar',path,i===0||i===4?.041:.034,i===4?.027:.018)
        const [x,y,z]=path.at(-1)
        wing.spike('claw',i===4?.027:.018,[[x,y,z],[x-.018,y-(i===4?.1:.047),z-.029]])
      }
      const z=depth(.411,1.578)
      wing.ball('hide',[.411,1.578,z],[.06,.063,.061])
      wing.spike('claw',.037,[[.414,1.609,z],[.445,1.68,z+.022],[.498,1.708,z+.023]])
    }
    let field,mesh
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.816,-.051,-1.36],max:[.816,1.921,.51]}, resolution=.017
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(field.sdf(x,y,z),-y)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1500000}))
      const target=options.targetTriangles??15000
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:8000000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Volcadrake reduction failed: '+status)
      const topology={points:points.map(p=>p.slice()),faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Volcadrake',fur:false,bounds,resolution,topology})
      for(const {tip,axis,length,radius} of tips) {
        for(const p of mesh.points) {
          const t=fade(radius,.005,V.dist(p,tip))
          if(!t) continue
          const along=V.dot(V.sub(p,tip),axis)
          for(let i=0;i<3;i++) p[i]+=t*(length*axis[i]+.61*(tip[i]+along*axis[i]-p[i]))
        }
      }
      // Relax short edges after tapering to prevent folds at spike roots.
      const neighbors=mesh.points.map(()=>new Set())
      for(const [a,b,c] of mesh.faces) {
        neighbors[a].add(b)
        neighbors[b].add(c)
        neighbors[c].add(a)
      }
      mesh.points=mesh.points.map((p,i)=>{
        const mean=[0,0,0]
        for(const j of neighbors[i]) for(let k=0;k<3;k++) mean[k]+=mesh.points[j][k]/neighbors[i].size
        return V.lerp(p,mean,.28*fade(.015,.06,p[1]))
      })
      for(const p of mesh.points) {
        if(p[2]>-.25) p[1]=max(0,p[1]-.009*fade(.074,.009,p[1]))
      }
      const height=max(...mesh.points.map(p=>p[1]))
      for(const p of mesh.points) if(p[1]>1.73) p[1]+=(1.85-height)*fade(1.73,height,p[1])
      if(points.length-triangles.length/2!==2) throw new Error('Unexpected Volcadrake surface topology')
      mesh.sampleSurface=sampleSurface
    }

    function sampleSurface([X,y,z],n) {
      const x=abs(X), solid=field.renderSurface(X,y,z).body
      const {tag,mat:{kind}}=solid
      const {u,t}=solid.coords?.(X,y,z,true)??{}
      const warp=B.n3(x*12,y*12,z*12)-.5
      const brush=strokes(B,x+.31*z,y-.37*x,z)
      const lit=fade(-.8,.87,n[1]+.19*n[2]+.24*warp)
      const ink=[38,21,27], coal=mix([24,18,25],[70,58,65],lit)
      let c=mix([109,37,27],[191,77,44],lit), roughness=.55, metallic=0
      let shade=1+brush, emission=[0,0,0]
      const seam=d=>shade*=1-.44*fade(.009,0,abs(d))+.17*fade(.009,0,abs(d-.012))
      // Keep the gold continuous where the torso meets overlapping plates.
      const level=y-.66*x
      const plate=tag==='body' && z>.045 && level<1.39 &&
        scutes.findLast(([h])=>h<=level)
      const breast=plate && x<plate[2]*.87 && z>plate[1]-.079
      if(kind==='web'||kind==='spar') {
        const a=4*(x-origin(y))/span(y), rib=abs(a-Math.round(a))*span(y)/4
        if(rib>.018 && a>0 && a<4 && y<1.53) {
          c=mix([43,29,38],[98,76,78],.48*lit+.49*fade(1.49,.74,y))
          const v=a-floor(a), q=y+.11*floor(a)
          const branch=v-.51+.081*sin(33*q)+.24*warp+.045*sin(94*q)
          const crack=min(abs(branch),abs(abs(branch)-2.76*(1.21-y))+.38*max(0,1.05-y))
          const heat=fade(.86,1.117,y)*fade(1.48,1.204,y)*fade(.011,.0005,crack*.129)
          c=mix(c,[229,129,43],heat)
          emission=[.54*heat,.136*heat**2,.018*heat]
          shade*=.65+.35*fade(.017,.052,rib)
        }
      } else if(kind==='fire') {
        const d=hypot((X+.632+.024*sin(34*y))/.089,(z+1.168)/.093)
        const hot=fade(.479,.33,y+.14*(d-1)+.075*warp)
        c=mix([242,53,4],[255,213,102],hot)
        emission=[.72,.043+.64*hot**2,.005+.41*hot**5]
        shade=1
      } else if(kind==='gold'||breast||(tag==='tail' && n[1]<-.47)) {
        c=mix([123,66,34],[219,161,79],.21+.43*lit+.18*fade(.5,1,y))
        shade*=.84+.16*fade(.42,.947,y)
        if(kind==='gold'||breast) {
          seam(plate ? level-plate[0] : .101*t)
          shade*=1+.056*fade(.1,0,x)-.19*fade(.72,1,abs(u??x/plate[2]))
        } else seam(.029*sin(36*(z+.45*X)))
      } else if(kind!=='hide') {
        c=coal
        metallic=.21
        roughness=.33
        if(u!=null) {
          shade*=.72+.24*fade(0,.6,t)+.36*fade(.18,0,abs(u))+.21*fade(.72,1,abs(u))
          seam((t-.22-.19*abs(u))*.16)
        }
        if(kind==='horn') seam(.034*sin(25*(y-.81*z+.63*x)))
      } else {
        const row=(y+.22*z+.005*warp)*26, col=(x+.63*z)*21+.5*(floor(row)%2)
        const side=col-Math.round(col), d=row-floor(row)-.89*abs(side)
        const lip=fade(.19,0,abs(d)), ridge=fade(.19,0,abs(d-.21))
        shade*=.93+.1*ridge-.28*lip
        const lift=.21*(ridge-lip)
        n=V.norm(V.add(n,[lift*sign(X*side),-lift,.63*lift*sign(side)]))
      }

      if(tag==='head' && z>.211) {
        const a=.78*(x-.095)-.63*(z-.292), b=y-1.512-.44*a
        const eye=max(hypot(a/.051,b/.026),b/.016)
        if(eye<1.42 && kind!=='brow') {
          c=ink
          if(eye<.92) {
            const pupil=fade(.014,.006,abs(a)+.31*abs(b))
            c=mix([255,174,18],ink,pupil)
            emission=[1,.45,.024].map(v=>v*(1-pupil))
          }
        }
        const lip=y-1.423+.33*(z-.295)-.009*sin(88*x)
        if(y<1.47 && z>.248) c=mix(c,ink,fade(.011,.003,abs(lip)))
        if(z>.392 && y>1.418) c=mix(c,ink,fade(1.19,.61,hypot((x-.052)/.014,(y-1.451)/.018)))
      }
      const d=field.sdf(X,y,z)
      const shadow=r=>fade(.96,.04,(field.sdf(X+r*n[0],y+r*n[1],z+r*n[2])-d)/r)
      shade*=1-.24*shadow(.033)-.21*shadow(.092)
      return {color:c.map(v=>max(0,min(1,v*shade/255))**2.2),normal:n,roughness,metallic,emission}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.92,0],dist:4.2,pitch:.1,yaw:.4}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/4, rise=.017*sin(2*a)
      pup.pose.body={pos:[0,rise,0]}
      for(const s of [1,-1]) {
        const side=s>0?'L':'R'
        pup.pose['leg'+side]={pos:[0,-rise,0]}
        pup.pose['wing'+side]={rot:[2*sin(2*a),s*5*sin(a),s*3*sin(2*a-.52)]}
      }
      pup.pose.head={rot:[1.9*sin(2*a),7*sin(a),1.2*sin(a)]}
      pup.pose.tail={rot:[2*sin(2*a),10*sin(a-.6),0]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:4,pose}]})
    const names=puppet.order, anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(names.join()!==Object.keys(parts).join() || anchors.includes(-1)) throw new Error('Wrong Volcadrake joints '+names)
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:0}))
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,10)
    if(skin.some(row=>!row.length||row.some(([i,w])=>!names[i]||w<0||!Number.isFinite(w))||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Invalid Volcadrake skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'volcadrake',name:'Volcadrake',seed:97,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
