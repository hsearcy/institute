const { fade, mix, strokes } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI } = Math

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
  if(size<=points.length*.99) throw new Error('Disconnected Nebuleap part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const {V}=K, resolution=.011
  const bounds={min:[-.42,-.035,-.52],max:[.42,1.11,.51]}
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(radius) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.416,0])
    joint('head',[0,.651,.207],.145)
    joint('tail',[0,.493,-.217],.083)
    for(const s of [1,-1]) joint(s>0?'wingL':'wingR',[s*.125,.516,.07],.094)
    for(const s of [1,-1]) joint(s>0?'legFL':'legFR',[s*.092,.37,.143],.135)
    for(const s of [1,-1]) joint(s>0?'legBL':'legBR',[s*.105,.38,-.144],.138)
    const coat={r:[1,2,3,4]}
    const ball=(tag,tone,p,r,grp)=>Object.assign(S.ball(p,r,coat,{tag,res:.019,...grp}),{tone})
    const sweep=(tag,tone,path,r,end,grp)=>Object.assign(S.tube(path,r,end,coat,{tag,res:.018,...grp}),{tone})
    function curve(points) {
      const path=[points[0]]
      for(let i=1;i<points.length;i++) for(const t of [.24,.76]) path.push(mix(points[i-1],points[i],t))
      return [...path,points.at(-1)]
    }
    function lock(tag,path,r,tip=.006) {
      return sweep(tag,'silk',curve(path),t=>tip+(r-tip)*(1-t*t)+.22*r*sin(PI*t),0)
    }

    const barrel=S.grp(.054), skull=S.grp(.026)
    ball('body','coat',[0,.415,-.015],[.137,.131,.23],barrel)
    ball('body','coat',[0,.425,.136],[.147,.151,.147],barrel)
    ball('body','coat',[0,.431,-.136],[.138,.143,.143],barrel)
    sweep('body','coat',curve([[0,.445,.149],[0,.565,.191],[0,.71,.202]]),.129,.087,barrel)
    ball('head','coat',[0,.779,.258],[.144,.149,.155],skull)
    ball('head','coat',[0,.717,.288],[.139,.098,.124],skull)
    sweep('head','coat',[[0,.742,.326],[0,.676,.377]],.093,.066,skull)
    const lips=S.grp(.012)
    ball('head','muzzle',[0,.665,.402],[.071,.053,.066],lips)
    ball('head','muzzle',[0,.634,.394],[.061,.035,.065],lips)
    lock('body',[[0,.568,.243],[0,.523,.286],[0,.452,.286],[0,.389,.269]],.057)
    lock('body',[[0,.469,.262],[0,.417,.279],[0,.331,.247]],.059)

    // The forelock winds around the horn, then flicks away from the eyes.
    ball('head','silk',[-.012,.863,.382],[.048,.057,.055])
    lock('head',[[.036,.901,.201],[.008,.946,.279],[-.06,.926,.356],
      [-.052,.863,.411],[.008,.846,.435],[.023,.813,.445]],.043)
    lock('head',[[-.042,.912,.245],[.043,.937,.311],[.078,.897,.343],[.07,.856,.369]],.036)
    lock('head',[[.046,.906,.267],[0,.96,.242],[-.063,.978,.249],[-.076,1.012,.264]],.03)
    sweep('head','silk',[[0,.877,.157],[0,.776,.092],[0,.598,.044]],.074,.065)
    for(let i=0;i<4;i++){
      const y=.927-.082*i, z=.21-.054*min(i,1)-.018*i, d=i%2?1:-1
      lock('head',[[0,y-.032,z],[d*.032,y+.016,z-.052],[d*.028,y-.046,z-.106],
        [-d*.012,y-.108,z-.112],[-d*.036,y-.121,z-.166],[-d*.044,y-.095,z-.193]],.047)
    }
    lock('tail',[[0,.49,-.214],[-.019,.558,-.291],[-.033,.513,-.39],
      [.015,.426,-.353],[.045,.344,-.348],[0,.317,-.413],[-.044,.346,-.438],[-.051,.404,-.43]],.063)
    for(const s of [1,-1]) {
      lock('tail',[[s*.02,.513,-.231],[s*.033,.531,-.33],[s*.055,.478,-.383],
        [s*.06,.437,-.338],[s*.049,.46,-.317]],.035)
    }

    // Cut a continuous helical groove into a cone in its own axial frame.
    function spiral(x,y,z) {
      const t=.8*(y-.898)+.6*(z-.369), v=.8*(z-.369)-.6*(y-.898)
      return [t,hypot(x,v),(.5+.5*cos(2*PI*t/.055-Math.atan2(v,x)))**4]
    }
    const horn=ball('head','gold',[0,.966,.42],.116)
    horn.sd=(x,y,z)=>{
      const [t,r,g]=spiral(x,y,z)
      return max(-.026-t,t-.179,r-(.039-.194*t)*(1-.26*g))
    }

    for(const s of [1,-1]){
      const p=(x,y,z)=>[s*x,y,z], side=s>0?'L':'R'
      const ear=ball('head','ear',p(.135,.932,.224),.127)
      ear.sd=(X,y,z)=>{
        const t=(y-.93)/.112, u=s*X-.136-.034*t, v=z-.221+.016*t+.31*u
        const outer=(hypot(u/.047,v/.036)-1+.61*t*t+.42*max(t,0)**2)*.036
        return max(outer,.03*(1-hypot(u/.032,(v-.041)/.031,(t-.02)/.755)))
      }
      ball('head','eye',p(.075,.757,.357),[.044,.044,.042])
      lock('head',[p(.029,.89,.159),p(.077,.83,.127),p(.082,.755,.113),
        p(.074,.728,.082),p(.067,.751,.056)],.04)
      lock('body',[p(.029,.543,.253),p(.058,.465,.269),p(.067,.405,.246)],.035)
      const front='legF'+side, back='legB'+side
      ball(front,'coat',p(.093,.365,.148),[.062,.102,.071],barrel)
      sweep(front,'coat',[p(.093,.352,.147),p(.077,.219,.133),p(.077,.09,.143)],t=>.034+.021*(1-t)**2,0,barrel)
      ball(front,'coat',p(.077,.201,.137),[.039,.045,.039],barrel)
      ball(back,'coat',p(.101,.389,-.15),[.076,.118,.094],barrel)
      sweep(back,'coat',curve([p(.101,.376,-.13),p(.105,.305,-.126),p(.118,.22,-.216)]),.077,.041,barrel)
      sweep(back,'coat',[p(.118,.222,-.216),p(.108,.093,-.185)],.039,.033,barrel)
      for(const [tag,x,z] of [[front,.077,.145],[back,.108,-.186]]){
        const hoof=ball(tag,'gold',p(x,.031,z+.018),.079)
        hoof.sd=(X,y,Z)=>max(.005-y,y-.069,hypot(s*X-x,.79*(Z-z-.03+.32*y))-.048+.18*y)
        ball(tag,'silk',p(x,.083,z),[.05,.053,.051])
        lock(tag,[p(x,.074,z-.012),p(x+.021,.088,z-.065),p(x+.023,.115,z-.103),p(x+.013,.166,z-.11)],.037)
        lock(tag,[p(x+.023,.073,z-.015),p(x+.046,.113,z-.054),p(x+.053,.12,z-.019),p(x+.057,.087,z-.018)],.021)
        lock(tag,[p(x,.107,z),p(x,.075,z+.04),p(x,.042,z+.056)],.032)
      }

      const wing='wing'+side
      sweep(wing,'silk',curve([p(.113,.514,.09),p(.19,.557,.039),p(.21,.618,.014),p(.257,.68,-.055)]),.05,.008)
      // Sweep the feather fan back as it rises, then overlay the short coverts.
      const fan=S.grp(.013)
      for(let i=0;i<6;i++){
        const f=i/5, start=p(.145+.027*f,.542+.052*f,.078-.033*f)
        const tip=p(.213+.161*sin(f*1.59),.505+.29*f**1.65,-.041-.202*sin(f*1.61))
        const axis=V.norm(V.sub(tip,start)), len=V.dist(tip,start)
        const across=V.norm(V.cross(p(.73,0,.68),axis)), out=V.cross(axis,across)
        function feather(scale,offset,width,depth) {
          const center=V.lerp(start,tip,.5*scale)
          const blade=ball(wing,scale===1?'flight':'silk',center,len*.5*scale+.079,fan)
          blade.profile=(x,y,z)=>{
            const dx=x-start[0],dy=y-start[1],dz=z-start[2]
            const dot=v=>dx*v[0]+dy*v[1]+dz*v[2]
            const t=dot(axis)/(len*scale), bow=sin(PI*t)
            const u=(dot(across)+s*.021*bow)/width, v=(dot(out)-offset)/depth
            return [t,u,v]
          }
          blade.sd=(x,y,z)=>{
            const [t,u,v]=blade.profile(x,y,z)
            return (hypot(u,v)-1+max(0,(t-.41)/.61)**1.65+max(0,-t*5)**2)*depth
          }
        }
        feather(1,0,.033+.008*f,.024)
        for(const d of [-1,1]) feather(.605,d*.021,.022,.016)
      }
    }

    const field=S.modelSource().field
    let mesh
    if(options) {
      const target=options.targetTriangles??14000
      if(target!==14000) throw new Error('Nebuleap requires 14000 triangles')
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=field.sdf(x,y,z)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1900000}))
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:6500000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Nebuleap reduction failed '+status)
      if(points.length-triangles.length/2!==2) throw new Error('Tunnel in Nebuleap surface')
      const topology={points,faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Nebuleap',bounds,resolution,topology,fur:false})
      mesh.points=points.map(([x,y,z])=>[x,max(0,y-.007*fade(.035,.007,y)),z])
      mesh.sampleSurface=sampleSurface
    }

    S.bake()
    const world=B.finish({cam:{target:[0,.52,0],dist:2.5,pitch:.1,yaw:.36}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/4, rise=.006*sin(2*a)
      pup.pose.body={pos:[0,rise,0]}
      pup.pose.head={rot:[2*sin(2*a-.5),4*sin(a),3*cos(a)]}
      pup.pose.tail={rot:[4*sin(2*a+.45),13*sin(3*a-.8),0]}
      for(const side of ['L','R']){
        const s=side==='L'?1:-1
        for(const leg of ['legF','legB']) pup.pose[leg+side]={pos:[0,-rise,0]}
        pup.pose['wing'+side]={rot:[2*sin(2*a),s*4*cos(2*a),s*(5*sin(2*a-.4)+2*sin(8*a))]}
      }
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:4,pose}]})
    const names=['body','head','tail','wingL','wingR','legFL','legFR','legBL','legBR']
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)) throw new Error('Missing Nebuleap joint')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:0}))
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,9)
    // Keep the entire pastern rigid below the knee.
    const legAt=(x,z)=>'leg'+(z>0?'F':'B')+(x>0?'L':'R')
    mesh.points.forEach(([x,y,z],i)=>{
      if(y<.16) skin[i]=[[names.indexOf(legAt(x,z)),1]]
    })
    const planted=new Set()
    if(model.joints.length!==9||skin.length!==mesh.points.length) throw new Error('Incomplete Nebuleap rig')
    skin.forEach((row,i)=>{
      if(!row.length||row.some(([j,w])=>!names[j]||!Number.isFinite(w)||w<0)
        || abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5) throw new Error('Invalid Nebuleap skin')
      const [x,y,z]=mesh.points[i]
      if(y===0) {
        const leg=legAt(x,z)
        if(row.length!==1||names[row[0][0]]!==leg||row[0][1]!==1) throw new Error('Loose hoof')
        planted.add(leg)
      }
    })
    if(planted.size!==4) throw new Error('Unplanted hoof')
    model.meshes[0].weights=skin
    return model

    function curl(u,v) {
      const angle=Math.atan2(v,u)
      const r=hypot(u,v)
      return fade(.19,.045,abs(r-.62-.135*angle))*fade(-PI,-2.3,angle)*fade(PI,2.45,angle)
    }
    function sampleSurface([X,y,z],n) {
      const x=abs(X),s=Math.sign(X), solid=field.renderSurface(X,y,z).body
      const {tag,tone}=solid
      const ink=[44,45,92], ivory=[244,236,224], blush=[220,143,225]
      const brush=strokes(B,x*1.72+.011*sin(36*y+12*z),y,z*1.56), light=fade(-.8,.95,n[1]+brush)
      const silk=mix([179,146,193],ivory,fade(-.78,.32,n[1]+brush))
      let c=mix([99,93,158],[153,146,207],light), roughness=.57, metallic=0, emission=[0,0,0]
      let value=.82+.42*brush
      const finish=()=>({color:c.map(v=>max(0,min(1,v*value/255))**2.2),normal:n,roughness,metallic,emission})
      if(tone==='gold'){
        c=mix([180,127,45],[248,204,105],.37+.42*light+.18*cos(153*x))
        if(tag==='head') c=mix(c,[115,63,28],.88*spiral(X,y,z)[2])
        roughness=.34
        metallic=.42
        value=.76+.13*brush
      } else if(tone==='silk'){
        c=silk
        value=.703+.38*brush
        if(tag==='tail'||tag.startsWith('leg')){
          const swirl=tag==='tail'
            ? curl((z+.376)/.05,(y-.484)/.047)
            : curl((z-(z>0?.111:-.22))/.033,(y-.092)/.03)
          c=mix(c,[114,73,143],.69*swirl*fade(.15,.65,n[0]*s))
        }
        if(tag==='head'){
          const stream=x+.018*sin(36*y+14*z)
          const groove=.5+.5*cos(141*stream+27*y)
          c=mix(c,[143,104,163],.24*groove**4)
          value-=.045*fade(.32,.41,z)
        }
        if(solid.profile){
          const [t,u]=solid.profile(X,y,z)
          c=mix(c,[102,71,137],.61*fade(.49,.96,hypot(u,t*.95)))
        }
      } else if(tone==='flight'){
        const [t,u]=solid.profile(X,y,z)
        value=.73+.34*brush
        c=mix(silk,blush,fade(.46,.94,t))
        c=mix(c,[122,91,153],.59*fade(.4,.78,abs(u)))
      } else if(tone==='ear'){
        const t=(y-.93)/.112, u=x-.136-.034*t, v=z-.221+.016*t+.31*u
        const r=hypot(u/.033,(t-.02)/.755)
        c=mix(c,mix(ink,blush,fade(1,.34,r)),fade(1.13,.91,r)*fade(0,.012,v))
      } else if(tag==='head' && z>.295){
        const u=(.8*(x-.08)-.6*(z-.37))/.041, v=(y-.757)/.043, r=hypot(u,v)
        c=mix(c,silk,max(fade(.717,.686,y)*fade(.338,.381,z),fade(.01,.002,x-.33*(y-.78))*fade(.712,.782,y)))
        if(tone==='muzzle'){
          value=.72+.25*brush
          c=mix([236,192,176],ivory,fade(.617,.69,y))
          const nose=hypot((x-.035-.46*(y-.677))/.0065,(y-.677)/.011)
          const smile=abs(y-.632-.021*(x/.062)**3)
          c=mix(c,[76,46,59],max(fade(1.26,.71,nose)*fade(.429,.447,z),
            fade(.0046,.001,smile)*fade(.4,.417,z)*fade(.062,.057,x)))
        } else {
          c=mix(c,blush,.59*fade(1.2,.1,hypot((x-.113)/.042,(y-.702)/.024)))
          const brow=fade(.144,.04,abs(v-1.62+.48*(u-.05)**2))*fade(.81,.37,abs(u-.05))
          const lash=max(fade(.17,.035,abs(v-.52-.61*(u-1))),fade(.12,.03,abs(v-.3-.42*(u-1))))*fade(1.49,1.12,u)*fade(.76,.96,u)
          c=mix(c,ink,max(brow,lash,fade(1.14,1.02,r-.075*v)))
          if(r<1.01){
            const iris=hypot(u+.105,v-.013)
            c=mix([86,42,36],[255,190,69],fade(.27,-.82,v))
            c=mix(c,[47,25,39],fade(.73,.85,iris))
            c=mix(c,[255,246,225],fade(.82,.91,iris)*fade(.67,.12,v))
            c=mix(c,[34,20,37],fade(.57,.47,hypot(u+.11,v-.07)))
            const glint=max(fade(.22,.129,hypot(s*u+.29,v-.36)),fade(.115,.05,hypot(s*u-.29,v+.38)))
            c=mix(c,[255,255,255],glint)
            emission=[glint+.024,glint+.009,glint+.003]
            value=1
            roughness=.2
            return finish()
          }
        }
      } else {
        const bib=fade(.112,.043,x)*fade(.204,.28,z)
        c=mix(c,silk,max(bib,fade(.362,.307,y)*fade(.154,.073,x)*fade(.152,.09,abs(z))))
        if(z<-.065 && y>.36 && x>.092) {
          for(const [a,b,r] of [[-.153,.471,.017],[-.184,.452,.008],[-.115,.447,.006],[-.201,.49,.011],[-.134,.504,.007],[-.168,.512,.004],[-.09,.462,.005]]){
            const spark=fade(1,.47,Math.sqrt(abs(z-a)/r)+Math.sqrt(abs(y-b)/r))
            c=mix(c,ivory,spark)
            emission=mix(emission,[.37,.23,.19],spark)
          }
        }
      }
      const d=field.sdf(X,y,z)
      const blocked=h=>fade(.91,.13,(field.sdf(X+h*n[0],y+h*n[1],z+h*n[2])-d)/h)
      value*=1-.25*blocked(.022)-.17*blocked(.061)
      return finish()
    }
  }
  return {id:'nebuleap',name:'Nebuleap',seed:139,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
