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
  if(size<=points.length*.99) throw new Error('Disconnected Aetherion part')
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
    for(const s of [1,-1]) joint(s>0?'wingL':'wingR',[s*.15,1.026,-.137],.17)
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
    body.ball('hide',[0,.586,-.029],[.178,.217,.171])
    body.ball('hide',[0,.771,0],[.158,.238,.165])
    body.ball('hide',[0,.978,.02],[.208,.238,.201])
    body.tube('hide',[[0,1.039,.019],[0,1.206,.048],[0,1.38,.121],[0,1.47,.142]],.15,.106)
    // Each overlapping scute curves around the rib cage.
    const scutes=[
      [.375,.071,.062],[.423,.123,.082],[.482,.151,.102],[.55,.175,.112],[.618,.183,.114],
      [.688,.194,.121],[.756,.208,.138],[.83,.23,.158],[.914,.252,.166],
      [1.006,.253,.154],[1.095,.243,.122],[1.175,.229,.108],
      [1.239,.227,.101],[1.3,.249,.098],[1.361,.267,.096]
    ]
    for(const [y,z,w] of scutes) {
      shell('body',1,'ivory',[[y,0,z-.027,w*.88,.032],[y+.026,0,z-.057,w,.073],
        [y+.101,0,z-.101,w*.92,.084]],false,0,.38,.54)
    }
    body.ball('hide',[0,1.125,.06],[.162,.134,.142])
    // The collar rises into a pair of layered, flared shoulder caps.
    shell('body',1,'yoke',[[1.024,0,-.253,.033,.046],[1.089,0,-.148,.226,.129],
      [1.15,0,-.133,.207,.108],[1.174,0,-.082,.146,.092]],false,0,.24)
    shell('body',1,'gorget',[[.835,0,.231,.016,.035],[.94,0,.18,.162,.111],
      [1.016,0,.147,.234,.124],[1.116,0,.156,.214,.099]],false,0,.26,.47)
    for(const [kind,w,h,z] of [['bezel',.081,.123,.314],['jewel',.055,.095,.337]]) {
      shell('body',1,kind,[[.99-h,0,z-.047,.008,.027],[.99,0,z-.026,w,.063],
        [.99+h,0,z-.053,.008,.033]],false,0,.86)
    }
    for(const s of [1,-1]) {
      const trim=region('body',s,.008)
      trim.tube('gold',[[.012,.89,.302],[.066,.99,.315],[.012,1.091,.302]],.014,.015)
      trim.ball('gold',[.067,.99,.318],[.016,.02,.018])
      trim.tube('gold',[[.119,1.035,.177],[.235,1.045,.207],[.333,1.04,.165],[.364,1.038,.03]],.017,.014)
      shell('body',s,'skirt',[[.955,.26,.02,.1,.139],[.987,.258,.02,.103,.154],
        [1.096,.223,.024,.079,.12]],false,0,.29)
      shell('body',s,'mantle',[[1.024,.231,.03,.146,.166],[1.059,.23,.03,.139,.182],
        [1.155,.217,.033,.103,.143],[1.201,.211,.032,.043,.063]],false,0,.27)
      shell('body',s,'fin',[[1.025,.181,.163,.037,.053],[1.095,.168,.145,.05,.077],
        [1.185,.172,.093,.034,.065],[1.248,.19,.056,.01,.021]],false,-.62,.46)
    }

    head.ball('hide',[0,1.491,.174],[.152,.136,.165])
    shell('head',1,'hide',[[.112,0,1.484,.151,.105],[.24,0,1.464,.155,.112],
      [.334,0,1.428,.108,.085],[.404,0,1.413,.084,.072],[.431,0,1.401,.056,.048]],true)
    head.spike('hide',.051,[[0,1.388,.369],[0,1.347,.391],[0,1.327,.384]])
    shell('head',1,'indigo',[[.025,0,1.61,.023,.052],[.128,0,1.617,.045,.107],
      [.225,0,1.606,.044,.075],[.344,0,1.496,.014,.021]],true)
    for(const s of [1,-1]) {
      const face=region('head',s)
      face.ball('hide',[.117,1.495,.17],[.052,.09,.102])
      face.ball('brow',[.119,1.564,.219],[.044,.047,.054])
      const horn=[[.076,1.574,.173],[.122,1.651,.086],[.164,1.702,-.026],
        [.146,1.786,-.111],[.174,1.836,-.15]]
      face.spike('horn',.057,horn,.026)
      for(let i=0;i<3;i++) {
        const a=horn[i], b=horn[i+1]
        face.tube('horn',[V.lerp(a,b,.25),V.lerp(a,b,.39)],.062-.012*i,.059-.012*i)
        const h=1.53-i*.054
        face.spike('ear',.044-i*.004,[[.109,h,.194],[.168,h+.014,.13],
          [.244-i*.019,1.634-i*.102,.041-.008*i]])
      }
      face.spike('gold',.024,[[.112,1.431,.199],[.154,1.406,.144]],.009)
      face.spike('brow',.024,[[.028,1.52,.327],[.098,1.554,.281],[.171,1.628,.182]])
      face.spike('hide',.032,[[.067,1.452,.32],[.145,1.483,.238],[.18,1.499,.159]])
      face.ball('hide',[.053,1.463,.393],[.023,.026,.029])

      const arm=region('body',s,.024), leg=region(s>0?'legL':'legR',s,.03)
      arm.ball('hide',[.207,1.026,.018],[.112,.119,.135])
      arm.tube('hide',[[.227,1.02,.012],[.293,.917,-.007],[.36,.82,-.018]],.092,.057)
      arm.ball('hide',[.299,.909,.023],[.069,.091,.075])
      arm.tube('hide',[[.354,.825,-.022],[.39,.734,.067],[.399,.629,.154]],.073,.047)
      arm.ball('hide',[.395,.594,.165],[.067,.084,.068])
      for(let i=0;i<3;i++) {
        const x=.386+.035*i, y=.511+.011*i, z=.219-.054*i
        arm.tube('hide',[[x,.594,z],[x+.017,y,z+.033]],.024,.019)
        arm.spike('claw',.021,[[x+.017,y,z+.03],[x+.008,y-.032,z+.039],[x-.023,y-.041,z+.038]])
      }
      for(let i=0;i<2;i++) {
        const y=.668+.091*i, z=.127-.088*i
        arm.spike('gold',.029,[[.411,y,z],[.453,y+.024,z-.054],
          [.477-.012*i,y+.055+.04*i,z-.119]],.014)
      }
      arm.tube('hide',[[.368,.616,.174],[.33,.597,.211],[.324,.556,.245]],.034,.022)
      arm.spike('claw',.024,[[.324,.556,.245],[.337,.53,.259]])

      leg.tube('hide',[[.135,.599,-.042],[.192,.483,.051],[.216,.383,.122]],.119,.08)
      leg.ball('hide',[.174,.518,-.014],[.107,.159,.14])
      leg.ball('hide',[.217,.375,.134],[.079,.076,.08])
      leg.tube('hide',[[.214,.373,.116],[.232,.246,-.046],[.247,.097,.029]],.081,.065)
      leg.spike('gold',.034,[[.232,.234,-.066],[.243,.283,-.147]])
      leg.spike('claw',.032,[[.204,.096,.031],[.159,.067,.006],[.146,.026,-.015]])
      leg.ball('hide',[.254,.061,.065],[.099,.067,.112])
      for(const i of [-1,0,1]) {
        const x=.263+.092*i,z=.219-.043*abs(i)
        leg.tube('hide',[[.256+.039*i,.063,.054],[x,.052,z]],.054,.042)
        leg.spike('claw',.041,[[x,.052,z],[x+.017*i,.061,z+.036],[x+.037*i,.032,z+.077],
          [x+.043*i,.013,z+.087]],.011)
      }
    }
    // Sweep the tail to the right so the crystal reads beside the legs.
    const spine=[[0,.575,-.064,.161],[0,.465,-.238,.127],[-.035,.323,-.478,.108],
      [-.139,.227,-.667,.088],[-.281,.172,-.837,.068],[-.434,.168,-.967,.061],
      [-.578,.194,-1.051,.049],[-.668,.271,-1.117,.041]]
    for(let i=1;i<spine.length;i++) {
      const a=spine[i-1], b=spine[i]
      tail.tube('hide',[a.slice(0,3),b.slice(0,3)],a[3],b[3])
      const [x,y,z,r]=b
      tail.spike('indigo',r*.51,[[x,y+r*.74,z-r*.46],[x-r*.51,y+r*1.36,z-r*1.34]],.012)
      if(i<6) {
        const [mx,my,mz]=V.lerp(a,b,.48), mr=(a[3]+r)*.5
        tail.spike('indigo',mr*.49,[[mx,my+mr*.7,mz-mr*.48],[mx-mr*.44,my+mr*1.23,mz-mr*1.25]],.01)
      }
    }
    for(const [y,z,w,h] of [
      [.57,-.194,.065,.1],[.705,-.16,.063,.096],[.839,-.167,.069,.095],
      [.971,-.178,.071,.089],[1.115,-.127,.058,.083],[1.265,-.081,.066,.112],
      [1.392,-.021,.082,.12],[1.508,.018,.068,.115]
    ]) {
      shell(y>1.42?'head':'body',1,'indigo',[[z-h,0,y-.053,.015,.016],
        [z-.039,0,y,w,.084],[z+.071,0,y+.019,w*.87,.097]],true)
    }
    shell('tail',-1,'spear',[[.244,.64,-1.098,.032,.032],[.342,.727,-1.165,.066,.068],
      [.482,.798,-1.232,.009,.009]],false,-.22,.63)
    tail.spike('gold',.042,[[-.639,.249,-1.099],[-.645,.338,-1.115],[-.666,.403,-1.123],[-.663,.449,-1.121]])
    tail.spike('gold',.041,[[-.649,.257,-1.11],[-.757,.279,-1.169],[-.836,.326,-1.166]])
    tail.ball('gold',[-.763,.315,-1.191],[.039,.041,.046])
    tail.spike('gold',.035,[[-.708,.306,-1.193],[-.784,.368,-1.242],[-.81,.465,-1.266],[-.836,.503,-1.277]])

    // Fan coordinates keep each spar on the same cambered surface as its web.
    const fan=y=>fade(.982,1.742,y)
    const span=y=>.636-.608*fan(y)
    const origin=y=>.135+.292*fan(y)
    const depth=(x,y)=>-.151-.49*(x-.135)-.29*(1.13-y)-.036*sin((x-.135)*5)
    const ends=[.84,.899,.807,.746,.672]
    const scallop=(i,v)=>ends[i]+(ends[i+1]-ends[i])*v+.095*Math.sqrt(4*v*(1-v))
    for(const s of [1,-1]) {
      const wing=region(s>0?'wingL':'wingR',s,.012)
      wing.ball('hide',[.16,1.023,-.173],[.074,.125,.082])
      const web=wing.ball('web',[.434,1.112,-.436],.84)
      web.sd=(X,y,z)=>{
        const x=s*X, u=(x-origin(y))/span(y)*4
        const i=max(0,min(3,floor(u))), v=max(0,min(1,u-i))
        const bottom=scallop(i,v)
        const bow=.024*sin(PI*v)*fade(1.55,.91,y)
        return max(.15-x,x-.78,y-1.592,bottom-y,origin(y)-x,x-origin(y)-span(y),
          abs(z-depth(x,y)+bow)-.021)
      }
      wing.tube('hide',[[.112,1.044,-.107],[.205,1.131,-.215],[.259,1.214,-.249],
        [.431,1.576,depth(.431,1.576)]],.066,.039)
      for(let i=0;i<=4;i++) {
        const path=[]
        for(let j=0;j<=8;j++) {
          const y=1.58+(ends[i]-1.58)*j/8, x=origin(y)+i*span(y)/4
          path.push([x,y,depth(x,y)])
        }
        wing.tube('spar',path,i===0||i===4?.041:.026,i===4?.027:.015)
        const [x,y,z]=path.at(-1)
        wing.spike('claw',i===4?.027:.015,[[x,y,z],[x-.018,y-(i===4?.094:i===0?.047:.058),z-.029]])
      }
      const z=depth(.431,1.578)
      wing.ball('hide',[.431,1.578,z],[.06,.063,.061])
      wing.spike('claw',.037,[[.434,1.609,z],[.445,1.68,z+.022],[.513,1.708,z+.023]])
    }
    // Lower the distal arc below the wing talon, including the pointed gold blades.
    const tailDrop=z=>.054*fade(-.81,-1.24,z)
    let field,mesh
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.886,-.051,-1.36],max:[.886,1.921,.51]}, resolution=.017
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(field.sdf(x,y,z),-y)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1800000}))
      if(raw.points.length-raw.faces.length/2!==2) throw new Error('Unexpected Aetherion sculpt topology')
      const target=options.targetTriangles??15000
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:8000000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Aetherion reduction failed: '+status)
      const topology={points:points.map(p=>p.slice()),faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Aetherion',fur:false,bounds,resolution,topology})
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
        p[1]-=tailDrop(p[2])
        if(p[2]>-.25) p[1]=max(0,p[1]-.009*fade(.074,.009,p[1]))
      }
      const height=max(...mesh.points.map(p=>p[1]))
      for(const p of mesh.points) if(p[1]>1.73) p[1]+=(1.87-height)*fade(1.73,height,p[1])
      if(points.length-triangles.length/2!==2) throw new Error('Unexpected Aetherion surface topology')
      mesh.sampleSurface=sampleSurface
    }

    function sampleSurface([X,y,z],n) {
      y+=tailDrop(z)
      const x=abs(X), solid=field.renderSurface(X,y,z).body
      const {tag,mat:{kind}}=solid
      const {u,t}=solid.coords?.(X,y,z,true)??{}
      const warp=B.n3(x*12,y*12,z*12)-.5
      const brush=strokes(B,x+.31*z,y-.37*x,z)
      const lit=fade(-.8,.87,n[1]+.19*n[2]+.24*warp)
      const ink=[12,14,36], gold=[230,180,62], ivory=[239,232,216], night=[27,35,74]
      let c=mix(night,[39,83,117],.46+.54*lit), roughness=.48, metallic=0
      let shade=1+brush, emission=[0,0,0]
      const seam=d=>shade*=1-.48*fade(.008,0,abs(d))+.22*fade(.011,0,abs(d-.009))
      const level=y-.54*x
      const plate=tag==='body' && z>.045 && level<1.39 && scutes.findLast(([h])=>h<=level)
      const breast=plate && x<plate[2]*.87 && z>plate[1]-.079
      if(kind==='web'||kind==='spar') {
        const a=4*(x-origin(y))/span(y), rib=abs(a-Math.round(a))*span(y)/4
        c=mix(night,[39,83,117],.57*lit)
        if(rib>.014 && a>0 && a<4 && y<1.54) {
          const i=floor(a), v=a-i, q=y+.12*i
          const low=scallop(i,v)
          c=mix(night,[143,104,220],fade(1.58,.86,y+.028*warp))
          const twist=.061*sin(36*q)+.15*warp+.046*sin(83*q)
          const vein=v-.49+twist
          const split=1.17+.054*cos(i*2.4)-y
          const branch=abs(vein+(i%2?1:-1)*(2.96*split+.06*sin(51*split)))+max(0,-split,split-.115)
          const fork=abs(vein-(i%2?1:-1)*2.21*(split-.053))+max(0,.053-split,split-.2)
          const star=abs(vein)*.035+abs(split)*.43
          const line=min(abs(vein),branch+.007,fork+.012)*span(y)/4
          const light=fade(low+.035,low+.15,y)*fade(1.48,1.24,y)*fade(.008,0,min(star,line))
          c=mix(c,gold,light)
          emission=[.56*light,.28*light,.042*light]
          metallic=.72*light
          roughness-=.19*light
          shade*=(.59+.41*fade(.014,.04,rib))*(.42+.58*fade(0,.036,y-low))
        }
      } else if(kind==='spear'||kind==='jewel') {
        const d=abs(u), f=2*t-1
        const hot=fade(.96,.04,abs(f)+d*.76)
        c=mix([160,118,242],[232,212,255],hot)
        shade=(f>0?1:.66)*(u>0?.74:1.08)
        const facet=abs(f)>.5*d ? .84 : 1
        c=mix([91,42,167],c,facet)
        emission=[.11+.31*hot,.014+.29*hot,.29+.46*hot]
        roughness=.19
      } else if(kind==='indigo'||kind==='ear'||kind==='brow') {
        c=kind==='ear'?mix(night,[69,147,169],.3+.62*lit):
          kind==='brow'?mix(night,[39,83,117],.65*lit):night
        metallic=.18
        roughness=.34
        if(u!=null) {
          shade*=.72+.24*fade(0,.6,t)+.36*fade(.18,0,abs(u))+.21*fade(.72,1,abs(u))
          seam((t-.22-.19*abs(u))*.16)
        }
      } else if(kind==='ivory'||(kind==='hide' && (breast||(tag==='tail' && n[1]-.4*n[2]<-.36)))) {
        c=mix([158,127,107],ivory,.58+.42*lit)
        shade*=.78+.085*fade(.4,1.31,y)
        if(plate || kind==='ivory') {
          const gap=plate ? level-plate[0] : .101*t
          seam(gap)
          c=mix(c,night,.49*fade(.007,.001,gap))
          shade*=1+.056*fade(.1,0,x)-.19*fade(.72,1,abs(u??x/plate[2]))
        } else seam(.028*sin(34*(z+.45*X+.32*y)))
      } else if(kind!=='hide') {
        c=gold
        metallic=.74
        roughness=.29
        shade*=.64+.29*lit
        if(kind==='claw' && tag==='body') c=mix(night,gold,fade(.535,.449,y))
        if(kind==='horn') {
          const ring=sin(34*(y-.68*z+.32*x))
          seam(.024*ring)
          shade*=.89+.11*fade(0,.39,abs(ring))
        }
        if(u!=null) {
          if(kind==='mantle'||kind==='gorget'||kind==='yoke') {
            const along=(x+.38*abs(z))/.024
            const dx=along-Math.round(along), dy=(t-.21)*7
            const bead=fade(.48,.06,hypot(dx,dy))
            shade*=1+.32*bead
            n=V.norm(V.add(n,[sign(X)*dx*bead,dy*bead,.38*sign(z)*dx*bead]))
          }
          if(kind==='yoke') {
            seam((y-1.062-.46*x)*.83)
            seam(.43*x)
          }
          if(kind==='bezel') shade*=.62+.57*fade(.18,.67,abs(u))
          seam(.18*(t-.13))
          seam(.18*(t-.87))
          if(kind==='mantle'||kind==='gorget'||kind==='fin') {
            const dx=x-(kind==='mantle'?.25:kind==='fin'?.183:.104)
            const dy=y-(kind==='mantle'?1.097:kind==='fin'?1.078:1.072)
            const r=hypot(dx,dy), angle=Math.atan2(dy,dx)
            const line=min(abs(r-.027-.004*angle),abs(r-.052-.004*angle))
            seam(line)
            const bevel=.45*fade(.014,0,line)
            n=V.norm(V.add(n,[sign(X)*bevel*dx/.045,bevel*dy/.045,0]))
          }
        }
      } else {
        const row=(y+.21*z+.005*warp)*23, col=(x+.71*z)*19+.5*(floor(row)%2)
        const side=col-Math.round(col), d=row-floor(row)-.89*abs(side)
        const lip=fade(.19,0,abs(d)), ridge=fade(.19,0,abs(d-.21))
        shade*=.97+.11*ridge-.245*lip
        const lift=.17*(ridge-lip)
        n=V.norm(V.add(n,[lift*sign(X*side),-lift,.63*lift*sign(side)]))
      }

      if(tag==='head' && z>.211) {
        const a=.78*(x-.095)-.63*(z-.292), b=y-1.511-.39*a
        const eye=max(hypot(a/.04,b/.021),b/.015)
        if(eye<1.37) {
          c=ink
          if(eye<.92) {
            const pupil=fade(.013,.005,abs(a)+.28*abs(b))
            const glint=fade(.009,.003,hypot(a+.012,b-.007))
            c=mix(mix([255,204,56],ink,pupil),[255,251,212],glint)
            emission=[.54,.29,.014].map(v=>v*(1-pupil)+.34*glint)
          }
        }
        const lip=y-1.418+.245*(z-.295)-.003*sin(68*x)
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
      const a=t*2*PI/4, rise=.015*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      for(const s of [1,-1]) {
        const side=s>0?'L':'R'
        pup.pose['leg'+side]={pos:[0,-rise,0]}
        pup.pose['wing'+side]={rot:[2*sin(a),s*5*sin(a-.36),s*4*sin(a-.72)]}
      }
      pup.pose.head={rot:[1.7*sin(a+.42),8*sin(a),1.4*sin(a)]}
      pup.pose.tail={rot:[1.9*sin(a),9*sin(a-.8),0]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:4,pose}]})
    const names=puppet.order, anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(names.length!==7 || names.join()!==Object.keys(parts).join() || anchors.includes(-1)) throw new Error('Wrong Aetherion joints '+names)
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:0}))
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map((tag,i)=>{
      const joint=names.indexOf(tag)
      if(!tag.startsWith('wing')) return [[joint,1]]
      const spread=fade(.131,.258,abs(mesh.points[i][0]))
      return [[joint,spread],[0,1-spread]]
    })
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,10)
    if(skin.some(row=>!row.length||row.some(([i,w])=>!names[i]||w<0||!Number.isFinite(w))||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Invalid Aetherion skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'aetherion',name:'Aetherion',seed:97,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
