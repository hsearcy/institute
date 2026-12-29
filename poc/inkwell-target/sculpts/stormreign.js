const { fade, mix, strokes } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, atan2, PI } = Math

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
  if(size<points.length*.99) throw new Error('Disconnected Stormreign part')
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
    joint('body',[0,.64,0])
    joint('head',[0,1.325,.075],.18)
    joint('tail',[0,.641,-.111],.125)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.296,1.151,0],.16)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.131,.584,0],.158)

    const mat=kind=>({r:[1,2,3,4],kind})
    const ball=(tag,kind,p,r,g)=>S.ball(p,r,mat(kind),{tag,res:.019,...g})
    const sweep=(tag,kind,path,r,end,g)=>S.tube(path,r,end,mat(kind),{tag,res:.019,...g})
    const bevel=(a,b,k=.009)=>max(a,b,.7071*(a+b+k))
    // Signed distance to the blade outline, also used for the gauntlet relief.
    function profile(points) {
      const sides=points.map(([x,y],i)=>{
        const [u,v]=points[(i+1)%points.length], dx=u-x, dy=v-y
        return {x,y,dx,dy,len:dx*dx+dy*dy}
      })
      return (u,v)=>{
        let d=1,inside=false
        for(const {x,y,dx,dy,len} of sides) {
          const a=u-x,b=v-y,t=min(1,max(0,(a*dx+b*dy)/len))
          d=min(d,(a-t*dx)**2+(b-t*dy)**2)
          if((b>0)!==(b>dy)&&a<b*dx/dy) inside=!inside
        }
        return (inside?-1:1)*Math.sqrt(d)
      }
    }

    const torso=S.grp(.046)
    ball('body','fur',[0,.654,-.018],[.199,.137,.144],torso)
    ball('body','fur',[0,.827,0],[.193,.271,.144],torso)
    ball('body','fur',[0,1.037,-.015],[.288,.228,.182],torso)
    ball('body','fur',[0,1.252,.021],[.163,.211,.158],torso)
    const muscle=S.grp(.017)
    for(const s of [1,-1]) {
      ball('body','fur',[s*.118,1.078,.113],[.147,.105,.097],muscle)
      for(let i=0;i<3;i++)
        ball('body','fur',[s*.054,.958-i*.078,.118],[.059,.05,.047],muscle)
    }
    sweep('body','bib',[[0,1.25,.121],[0,1.116,.187],[0,1.01,.226],[0,.94,.201]],.136,.013)
    ball('body','cloud',[0,1.235,-.092],[.223,.16,.133])
    ball('body','cloud',[0,1.282,-.144],[.16,.159,.134])
    sweep('body','cloud',[[0,1.285,-.198],[0,1.19,-.24],[0,1.077,-.153]],.122,.014)

    const skull=S.grp(.026)
    ball('head','face',[0,1.465,.096],[.192,.174,.167],skull)
    ball('head','face',[0,1.429,.166],[.168,.119,.114],skull)
    ball('head','chin',[0,1.337,.241],[.091,.053,.077])
    sweep('head','face',[[0,1.478,.242],[0,1.409,.305]],.049,.04)
    ball('head','nose',[0,1.408,.337],[.042,.026,.023])
    for(const s of [1,-1]) {
      const ear=S.grp(.019)
      sweep('head','ear',[[s*.127,1.552,.071],[s*.179,1.64,.052],[s*.208,1.718,.026]],.083,.028,ear)
      sweep('head','ear',[[s*.195,1.677,.039],[s*.222,1.758,.012],[s*.224,1.808,-.01]],.036,.008,ear)
      sweep('head','ear',[[s*.206,1.692,.039],[s*.253,1.766,.008]],.026,.006,ear)
      sweep('head','jaw',[[s*.089,1.396,.18],[s*.153,1.377,.143],[s*.202,1.302,.088]],.079,.008)
      sweep('head','face',[[s*.12,1.445,.133],[s*.172,1.456,.096],[s*.226,1.421,.023]],.065,.009)
      ball('head','muzzle',[s*.042,1.38,.279],[.059,.044,.066])
      sweep('head','brow',[[s*.029,1.482,.262],[s*.088,1.519,.238],[s*.136,1.541,.187],[s*.153,1.587,.132]],.026,.009)

      // A bank of clouds rolls over each shoulder and curls in toward the bib.
      sweep('body','bib',[[s*.089,1.232,.152],[s*.092,1.142,.209],[s*.071,1.027,.226]],.087,.008)
      ball('body','cloud',[s*.15,1.21,.188],[.081,.068,.063])
      const clouds=S.grp(.024)
      ball('body','cloud',[s*.157,1.244,.032],[.145,.102,.142],clouds)
      for(const [x,y,z,r] of [[.184,1.292,-.139,.13],[.282,1.319,-.082,.106],
        [.336,1.279,.016,.092],[.259,1.285,.101,.112],[.211,1.204,.166,.095]])
        ball('body','cloud',[s*x,y,z],r,clouds)
      sweep('body','cloud',[[s*.3,1.257,-.008],[s*.39,1.251,-.01],[s*.425,1.288,-.019],[s*.454,1.363,-.042]],.079,.008,clouds)
      sweep('body','cloud',[[s*.24,1.324,-.093],[s*.312,1.392,-.118],[s*.343,1.455,-.15],[s*.382,1.471,-.164]],.065,.008,clouds)
      for(const [x,y,z,r] of [[.201,1.203,.246,.068],[.172,1.261,-.242,-.082],[.318,1.295,.095,.054]]) {
        const curl=[]
        for(let i=0;i<=14;i++) {
          const a=1.1+i*.46, radius=abs(r)*(1-i*.061)
          curl.push([s*(x+radius*cos(a)),y+radius*sin(a),z+r*i*.02])
        }
        sweep('body','curl',curl,.034,.019)
      }
    }

    const bolt=profile([[.014,.09],[-.05,.009],[-.008,.009],[-.039,-.086],[.052,.02],[.011,.02],[.054,.09]])
    function bracer(x,y,z) {
      const u=x-.468+.067*(y-.763), v=y-.763, w=z-.077
      const h=.898*v-.44*w, f=.898*w+.44*v
      const a=.8*u-.6*f, b=.6*u+.8*f
      const edge=min(h+.112-.21*abs(a),.098-h+.079*fade(.087,0,abs(a))*fade(0,.065,b))
      const d=bolt(a,h-.012)
      const width=.091+.117*h+.012*fade(.032,.016,edge)+.014*fade(.008,-.004,d)*fade(.03,.06,b)
      return {d,edge,b,sd:bevel(hypot(u,f)-width,-edge)}
    }
    function boot(x,y,z) {
      const u=x-.265+.22*(y-.2), h=y-.21,w=z+.024
      const v=.932*h+.362*w, f=.932*w-.362*h
      const edge=min(.098-v,v+.078)
      return {edge,sd:bevel(hypot(u,f)-.088-.014*fade(.033,.014,edge),-edge)}
    }
    function knee(x,y,z) {
      const u=x-.235-.24*(z-.14),v=y-.348
      const edge=.093-.76*abs(u)-.69*abs(v)
      return {edge,sd:bevel(max(-edge,abs(u)-.076),abs(z-.147+.25*abs(u))-.04-.25*edge)}
    }

    for(const s of [1,-1]) {
      const side=s>0?'L':'R',arm='arm'+side,leg='leg'+side
      const upper=S.grp(.027)
      ball(arm,'arm',[s*.295,1.132,-.005],[.124,.13,.137],upper)
      sweep(arm,'arm',[[s*.326,1.102,.002],[s*.438,.893,.003]],.103,.079,upper)
      ball(arm,'arm',[s*.356,1.018,.053],[.087,.116,.078],upper)
      sweep(arm,'arm',[[s*.433,.912,.004],[s*.476,.64,.145]],.078,.063,upper)
      ball(arm,'cuff',[s*.47,.762,.08],.25).sd=(x,y,z)=>bracer(s*x,y,z).sd
      ball(arm,'paw',[s*.477,.593,.173],[.088,.089,.081])
      sweep(arm,'paw',[[s*.429,.597,.196],[s*.39,.546,.234],[s*.411,.502,.249]],.043,.024)
      for(let i=-1;i<=1;i++) {
        const x=.489+i*.047,z=.212-.023*i
        sweep(arm,'paw',[[s*x,.552,z],[s*(x-.01),.486+.01*i,z+.014],[s*(x-.042),.47+.01*i,z]],.033,.025)
        ball(arm,'stud',[s*(x+.012),.538,z+.028],[.02,.023,.018])
        sweep(arm,'claw',[[s*(x-.033),.474+i*.009,z],[s*(x-.084),.434+i*.01,z-.016]],.022,.006)
      }
      const thigh=S.grp(.041)
      sweep(leg,'leg',[[s*.137,.606,-.028],[s*.222,.382,.073]],.132,.099,thigh)
      ball(leg,'leg',[s*.195,.494,.043],[.126,.165,.133],thigh)
      sweep(leg,'paw',[[s*.222,.365,.069],[s*.273,.142,-.054],[s*.287,.069,.023]],.097,.075)
      ball(leg,'boot',[s*.26,.209,-.024],.2).sd=(x,y,z)=>boot(s*x,y,z).sd
      ball(leg,'knee',[s*.232,.348,.141],.163).sd=(x,y,z)=>knee(s*x,y,z).sd
      ball(leg,'paw',[s*.289,.061,.07],[.116,.084,.146])
      for(let i=-1;i<=1;i++) {
        const x=.308+i*.073, z=.204-.03*abs(i)-.018*i
        sweep(leg,'paw',[[s*(x-.02),.06,.084],[s*x,.046,z]],.056,.049)
        sweep(leg,'claw',[[s*x,.048,z+.017],[s*(x+.011),.012,z+.089]],.026,.006)
      }
    }

    sweep('tail','stem',[[0,.642,-.093],[.013,.542,-.24],[.068,.461,-.349],[.162,.41,-.451],
      [.261,.402,-.529],[.386,.449,-.611]],.068,.085)
    const outline=profile([[.415,.384],[.605,.5],[.566,.639],[.65,.587],[.699,.755],
      [.535,.98],[.634,1.231],[.913,1.439],[.789,1.216],[.753,1.037],[.919,.811],
      [.829,.631],[.857,.55],[.766,.468],[.838,.439],[.651,.377],[.471,.356]])
    function blade(x,y,z) {
      const u=.8*x-.6*(z+.31),v=.6*x+.8*(z+.31)
      const edge=-outline(u,y),depth=.031-.019*fade(1.22,1.44,y)
      return {edge,u,sd:bevel(-edge,abs(v)-depth-.44*edge,.011)}
    }
    ball('tail','blade',[.54,.881,-.73],.715).sd=(x,y,z)=>blade(x,y,z).sd

    let mesh,field
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.63,-.045,-.962],max:[.846,1.843,.433]}, resolution=.016
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(field.sdf(x,y,z),-y)
        return d<0?min(-.00014,d):max(.00014,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1500000}))
      const target=options.targetTriangles??15000
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:8000000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Stormreign reduction failed: '+status)
      const topology=connectedSurface({points,faces:triangles})
      const edges=new Map()
      for(const f of triangles) for(let i=0;i<3;i++) {
        const a=f[i], b=f[(i+1)%3], key=min(a,b)*points.length+max(a,b)
        edges.set(key,(edges.get(key)||0)+1)
      }
      if(topology.faces.length!==target||points.length-edges.size+target!==2||[...edges.values()].some(n=>n!==2))
        throw new Error('Invalid Stormreign mesh topology')
      mesh=K.model.fromSculpt(S,{name:'Stormreign',fur:false,bounds,resolution,topology})
      mesh.points=mesh.points.map(([x,y,z])=>[x,y<.003?0:y,z])
      mesh.sampleSurface=sampleSurface
    }

    function sampleSurface([X,y,z],n) {
      const x=abs(X), {material:{kind},distance}=field.surfaceAt(X,y,z)
      const brush=strokes(B,x+.23*z,y-.46*x,z+.24*y)
      const light=fade(-.92,.82,n[1]+.21*n[2]+brush)
      const ramp=(a,b)=>mix(a,b,light)
      const amber=ramp([136,53,14],[232,136,36]), cream=ramp([150,104,68],[252,231,186])
      const dark=ramp([27,22,24],[64,50,48]), ink=[38,23,25]
      const gold=ramp([159,87,20],[255,206,79])
      let c=amber, metallic=0,roughness=.74,emission=[0,0,0], shade=1
      function trim(edge) {
        metallic=.43
        roughness=.34
        c=edge<.022?gold:dark
        if(abs(edge-.023)<.004) c=ink
        if(abs(edge-.012)<.003) c=[255,240,152]
      }
      if(kind==='fur') {
        const a=atan2(x,-z), t=y+.125*min(1,a*.64)+.017*sin(4*a)-.02*fade(1.31,1.8,a)
        const stripe=min(abs(t-.89),abs(t-1.018),abs(t-1.144))
        if(stripe<.029*fade(2.6,.19,a)||a<.127*fade(.698,.89,y)) c=dark
        if(z>0&&x<.104+.12*fade(.84,1.06,y)-.062*fade(.71,.54,y)+.032*sin(y*77)*fade(.8,1.1,y)) c=cream
      }
      if(kind==='leg'||kind==='arm') {
        const arm=kind==='arm'
        const a=atan2(z-(arm?0:.054),x-(arm?.324:.18))
        const h=y+.048*abs(a-.15)-.027*fade(.38,.85,abs(a))
        const stripe=arm?min(abs(h-1.164+.023*abs(a-.38)),abs(h-1.023)):min(abs(h-.574),abs(h-.476))
        if(stripe<.024*fade(1.86,.35,abs(a))&&abs(a)<1.81) c=dark
        if(arm&&y<.784) c=dark
        else if(arm&&z>.05&&x<.335+.47*(1.095-y)&&y<1.082-.51*abs(x-.31)) c=cream
      }
      if(kind==='cloud'||kind==='bib'||kind==='curl') {
        c=cream
        if(kind==='curl') shade=1.06
        if(kind==='cloud'&&z<-.247&&x<.117) {
          const arc=hypot(X+.014,y-1.267)-.046-.012*atan2(y-1.267,X+.014)
          shade*=1-.25*fade(.014,.002,abs(arc))
        }
        const [cx,cy,cz,r]=z<0?[.172,1.261,-.21,.082]:x>.284?[.318,1.295,.08,.054]:[.201,1.203,.2,.068]
        if((z-cz)*cz>0&&kind!=='bib') {
          const a=atan2(y-cy,x-cx)
          const d=hypot(y-cy,x-cx)/r-.13*(1.1-a)
          shade*=1-.43*fade(.2,0,min(abs(d-.56),abs(d+.26)))*fade(1.21,.69,hypot(y-cy,x-cx)/r)
        }
        if(kind==='bib') shade*=.97+.09*cos(98*x-19*y+.65*sin(97*x))
      }
      if(kind==='paw'||kind==='stem') c=dark
      if(kind==='stem'&&X>.276+.04*sin(62*y+8*z)) c=mix(dark,gold,fade(.265,.412,X))
      if(kind==='paw'&&y<.18&&z>0) {
        const band=z-.089+2.6*(x-.29)**2
        if(abs(band)<.016&&y>.055) trim(.016-abs(band))
        if(z>.146&&abs(abs(x-.308)-.036)<.005) shade*=.59
      }
      if(kind==='paw'&&x>.4&&y>.42) {
        if(abs(y-.568+.28*(x-.48))<.01) c=gold
        const finger=x-.489+.22*(.551-y)
        if(y<.533&&z>.204&&abs(abs(finger)-.024)<.005) shade*=.5
      }
      if(kind==='stud') trim(0)
      if(kind==='claw') {c=ink;roughness=.32}
      if(kind==='boot') trim(boot(x,y,z).edge)
      if(kind==='knee') {
        trim(knee(x,y,z).edge)
        if(z>.156&&y>.325+.63*abs(x-.238)) shade*=1.34
      }
      if(kind==='cuff') {
        const {d,edge,b}=bracer(x,y,z)
        trim(edge)
        if(b>.04&&d<.004) c=d<0?gold:ink
        const rail=abs(.8*(x-.468)-.6*(z-.077+.46*(y-.763)))
        if(b>.018&&abs(rail-.076-.085*(y-.76))<.008) c=gold
      }
      if(kind==='blade') {
        const {edge,u}=blade(X,y,z)
        const ridge=y<.8?.803+.42*(y-.8):y<1.014?.803-.77*(y-.8):
          y<1.218?.638+.34*(y-1.014):.707+.93*(y-1.218)
        const bevelLight=(u<ridge)!==(y>.8&&y<1.014)
        c=bevelLight?[255,210,74]:[211,139,26]
        if(edge<.015||abs(u-ridge)<.007) c=[255,231,128]
        roughness=.28
        metallic=.38
        emission=[.032,.016,.001]
      }
      if(kind==='ear') {
        const h=y-.18*(x-.144),u=x-.155-.47*(y-1.597)
        if(z>.06&&abs(u)<.044-.32*(y-1.596)) c=z>.094?cream:[123,57,38]
        if(h>1.657+.01*sin(144*x)) c=dark
      }
      if(kind==='chin'||kind==='muzzle') {
        c=cream
        if(z>.307&&(abs(y-1.354-.009*fade(0,.038,x)+.006*fade(.036,.064,x))<.0045&&x<.068||x<.004&&y>1.355)) c=ink
      }
      if(kind==='nose') c=y>1.415?[115,53,35]:[59,27,24]
      if(kind==='brow') c=gold
      if(kind==='face'||kind==='jaw') {
        const crest=min(x,abs(x-.052+.36*(y-1.58)))
        if(crest<.021*fade(1.523,1.615,y)) c=dark
        if(y<1.405+.067*x&&z>.104) c=cream
        if(abs(y-1.47+.69*(x-.12))<.021&&x>.109) c=dark
        if(z>.163) {
          const spark=abs(x-.14)+.66*abs(y-1.422-.34*(x-.14))
          if(spark<.026) {
            c=[119,222,255]
            emission=[.04+.46*fade(.021,.003,spark),.55,1]
          }
        }
        if(z>.198) {
          const u=x-.077,v=y-1.464
          const eye=max(hypot(u/.046,(v-.41*u)/.028)-1,(v-.54*u-.01)/.027)
          if(eye<.25) {
            const r=hypot((u+.004)/.027,v/.028)
            c=ink
            roughness=.24
            if(eye<-.06) {
              c=r>1?cream:r<.53?ink:mix([255,217,57],[185,77,14],fade(-.022,.018,v))
              if(r<1&&r>.53) emission=[.105,.038,.001]
              if(hypot(u+.009,v-.003)<.0075) {c=[255,255,255];emission=[.6,.6,.6]}
            }
          }
        }
      }
      const open=t=>fade(.06,1,(field.sdf(X+n[0]*t,y+n[1]*t,z+n[2]*t)-distance)/t)
      shade*=(.748+.36*brush)*(.5+.31*open(.023)+.19*open(.082))
      return {color:c.map(a=>min(1,a*shade/255)**2.2),normal:n,metallic,roughness,emission}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.9,0],dist:4.2,pitch:.11,yaw:.37}})
    for(const name in parts) parts[name].ids=tags[name]
    const duration=3.6
    function pose(t,dt,pup) {
      const a=t*2*PI/duration, rise=.015*sin(a)+.003*sin(2*a-.35)
      pup.pose.body={pos:[0,rise,0]}
      for(const side of ['L','R']) pup.pose['leg'+side]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.9*sin(a-.6),3.4*cos(a),.9*sin(a)]}
      pup.pose.tail={rot:[4*sin(a+.7),15*sin(a),4*cos(a)]}
      pup.pose.armL={rot:[-3.5+3*sin(a-.8),-4,2.5+1.9*sin(a)]}
      pup.pose.armR={rot:[-7+2*cos(a),6,-2.5-1.9*sin(a)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    const names=['body','head','tail','armL','armR','legL','legR']
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||!model.animations[0]?.frames.length) throw new Error('Incomplete Stormreign rig')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:0}))
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    const soles=new Set()
    for(const [i,[x,y]] of mesh.points.entries()) if(y===0) {
      const leg=x>0?'legL':'legR'
      if(mesh.partTags[i]!==leg) throw new Error('Invalid boot tag')
      soles.add(leg)
      skin[i]=[[names.indexOf(leg),1]]
    }
    if(soles.size!==2||model.joints.length!==7||skin.some(row=>!row.length||
      row.some(([i,w])=>!names[i]||w<0||!Number.isFinite(w))||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Invalid Stormreign skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'stormreign',name:'Stormreign',seed:149,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
