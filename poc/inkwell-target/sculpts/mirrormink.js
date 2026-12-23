const {fade,mix}=require('../sculpt-finish')
const {abs,min,max,hypot,sin,cos,PI}=Math
const bounds={min:[-.5,-.033,-.72],max:[.27,1.16,.68]}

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
  const torso=points.findIndex(([x,y,z])=>abs(x)<.25 && y>.36 && y<.53 && abs(z)<.25)
  if(torso<0) throw new Error('Missing Mirrormink torso')
  const main=root(torso)
  const kept=[]
  const index=points.map((p,i)=>root(i)===main ? kept.push(p)-1 : -1)
  if(kept.length<=points.length*.99) throw new Error('Detached Mirrormink part')
  return {points:kept,triangles:faces.filter(f=>index[f[0]]>=0).map(f=>f.map(i=>index[i]))}
}

// The inner bowl follows the tilt of the ear and opens toward the muzzle.
function ear(x,y,z) {
  const v=y-1.009, u=x-.13-.31*v, h=z-.351+.32*u+.12*v
  const outer=hypot(u/.062,v/.101,h/.049)
  const bowl=hypot(u/.045,(v-.004)/.079,(h-.051)/.04)
  return {d:max((outer-1)*.049,(1-bowl)*.04),h,bowl}
}

// Hexagonal cross sections with a high shoulder and a pointed crown.
const shards=[
  [-.416,-.585,.909,.065],
  [-.279,-.565,.821,.042],
  [-.423,-.449,.789,.041]
]
function crystal(x,y,z,[tx,tz,top,r]) {
  const t=(y-.59)/(top-.59)
  const u=x+.313-(tx+.313)*t, v=z+.473-(tz+.473)*t
  const w=r*min(.64+.58*t,(1-t)*2.8)
  const ridge=.5*abs(u)+.866*abs(v)
  return {d:max(.59-y,abs(u)-w,ridge-w),t,u,v,ridge}
}

// Project the inlay onto the brow, nape and saddle in their own tangent planes.
function jewel(x,y,z) {
  const diamond=(u,v,silver=false)=>({u,v,silver,d:abs(u)+abs(v)})
  if(y>.942 && z>.415) {
    const h=.82*(y-1)+.57*(.505-z)
    if(x<.037) return diamond(x/.029,h/.058)
    if(h>-.009) return diamond((x-.049+.18*(h-.031))/.012,(h-.031)/.026,true)
    return diamond((x-.054-.47*(h+.034))/.01,(h+.034)/.021)
  }
  if(y<.404 || z>.211 || z<-.35 || x>.117) return
  if(y>.641) {
    if(z<.06) return
    const h=y-.811
    if(x>.025) return diamond((x-.047+.36*(h+.068))/.012,(h+.068)/.041,true)
    return diamond(x/.025,h/.068)
  }
  if(y<.495+.31*z) return
  if(x<.042) {
    if(z>.052) return diamond(x/.029,(z-.116)/.055)
    if(z<-.16) return diamond(x/.024,(z+.213)/.048)
    return diamond(x/.041,(z+.055)/.079)
  }
  const h=abs(z+.055)
  if(h<.105) return {silver:true,d:abs(x-.094+.4*h)/.015+max(0,h-.075)/.032}
  return diamond((x-.078+.23*(h-.156))/.014,(h-.163)/.043)
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.414,0])
    joint('head',[0,.825,.327],'body',.114)
    joint('tail',[0,.379,-.314],'body',.083)
    for(const s of [1,-1]) joint(s>0?'earL':'earR',[s*.123,1,.352],'head',.061)
    for(const s of [1,-1]) joint(s>0?'legFL':'legFR',[s*.099,.422,.224],'body',.139)
    for(const s of [1,-1]) joint(s>0?'legBL':'legBR',[s*.117,.359,-.224],'body',.136)

    function region(tag,s=1,k=.024) {
      const opt={tag,...S.grp(k),res:.019}
      const mirror=([x,y,z])=>[s*x,y,z]
      const mat=kind=>({r:[1,2,3,4],kind})
      const ball=(p,r,kind)=>S.ball(mirror(p),r,mat(kind),opt)
      const tube=(path,r,end,kind)=>S.tube(path.map(mirror),r,end,mat(kind),opt)
      const tuft=(a,b,r)=>tube([a,b],t=>.004+(r-.004)*(1-t*t),0)
      return {ball,tube,tuft}
    }
    const trunk=region('body',1,.047)
    trunk.ball([0,.426,.123],[.148,.16,.26])
    trunk.ball([0,.421,-.066],[.127,.146,.245])
    trunk.ball([0,.377,-.196],[.162,.17,.194])
    trunk.ball([0,.464,.253],[.162,.193,.177])
    trunk.tube([[0,.48,.267],[0,.592,.297],[0,.699,.31],[0,.781,.321],[0,.904,.342]],
      t=>.122+.037*(1-t)**3+.011*t**5,0)
    trunk.tuft([0,.547,.375],[0,.313,.366],.069)

    const skull=region('head',1,.028)
    skull.ball([0,.929,.38],[.161,.15,.17])
    skull.ball([0,.886,.417],[.158,.109,.142])
    skull.tube([[0,.918,.458],[0,.885,.515],[0,.856,.568]],.081,.05)
    skull.ball([0,.829,.531],[.074,.041,.077])
    region('head').ball([0,.861,.613],.038,'nose').sd=(x,y,z)=>{
      const h=y-.861
      return max(hypot(x/.031,h/.02,(z-.61)/.021)*.021-.021,abs(x)-.026-.52*h)
    }

    for(const s of [1,-1]) {
      const side=s>0?'L':'R'
      const head=region('head',s,.016)
      head.ball([.032,.849,.565],[.046,.041,.056])
      head.ball([.079,.925,.512],[.051,.037,.031])
      head.tuft([.085,.878,.445],[.177,.899,.358],.054)
      head.tuft([.107,.913,.423],[.174,.937,.356],.035)
      const pinna=region('ear'+side,s,.009)
      pinna.ball([.13,1.009,.351],.12,'ear').sd=(x,y,z)=>ear(s*x,y,z).d
      pinna.tuft([.108,.974,.404],[.146,1.021,.393],.018)
      pinna.tuft([.115,.984,.41],[.128,1.049,.399],.014)
      const bib=region('body',s,.017)
      bib.tuft([.043,.594,.388],[.047,.404,.433],.044)
      bib.tuft([.09,.554,.353],[.105,.387,.375],.046)

      const front='legF'+side, back='legB'+side
      const arm=region(front,s,.033)
      arm.ball([.098,.426,.213],[.078,.163,.117])
      arm.tube([[.098,.394,.21],[.109,.294,.199],[.101,.193,.228],[.081,.075,.26]],.075,.039)
      const thigh=region(back,s,.036)
      thigh.ball([.114,.299,-.222],[.106,.166,.125])
      thigh.tube([[.128,.283,-.203],[.144,.197,-.219],[.154,.113,-.309]],.091,.048)
      thigh.tube([[.154,.119,-.308],[.159,.05,-.261]],.047,.041)
      for(const [tag,x,z] of [[front,.081,.277],[back,.164,-.217]]) {
        const foot=region(tag,s,.018)
        foot.ball([x,.042,z],[.055,.05,.064])
        foot.tube([[x,.092,z-.024],[x,.041,z+.008]],.037,.044)
        for(const i of [-1,0,1]) {
          const toe=region(tag,s,.006)
          const a=x+i*.035, b=z+.051-.008*abs(i)
          toe.ball([a,.028,b],[.022,.037,.04],'toe')
          toe.tube([[a,.029,b+.022],[a,.014,b+.05]],.014,.005,'claw')
        }
      }
    }

    const tail=region('tail')
    tail.tube([[0,.375,-.297],[-.031,.314,-.383],[-.079,.252,-.434],[-.139,.216,-.48],
      [-.204,.208,-.527],[-.269,.221,-.571],[-.326,.262,-.603],[-.359,.324,-.618],
      [-.368,.386,-.605],[-.361,.45,-.571],[-.34,.506,-.529],[-.315,.568,-.49],
      [-.308,.603,-.474],[-.318,.622,-.475]],t=>.061+.019*sin(PI*t*.76),0)
    tail.tuft([-.354,.563,-.509],[-.393,.705,-.526],.038)
    tail.tuft([-.256,.593,-.477],[-.247,.695,-.511],.028)
    tail.tuft([-.318,.581,-.432],[-.328,.701,-.412],.036)
    for(const shard of shards)
      region('tail').ball([-.344,.738,-.512],.214,shard).sd=(x,y,z)=>crystal(x,y,z,shard).d

    let field,mesh
    function sampleSurface([X,y,z],n) {
      const x=abs(X), s=Math.sign(X)
      const {material:{kind},tag,distance}=field.surfaceAt(X,y,z)
      const warp=B.n3(x*13,y*9,z*10)-.5
      const brush=B.n3(75*x+warp*2,19*y,56*z)-.5
      const gap=field.sdf(X+.042*n[0],y+.042*n[1],z+.042*n[2])-distance
      const shade=.45+.29*n[1]+.11*warp+.174*brush
      const ink=[22,21,52], silver=[184,196,212], white=[252,253,255]
      let c=mix([172,179,218],white,fade(-.1,.68,shade))
      let light=.723-.184*fade(.041,.004,gap), roughness=.73, metallic=0, emission=[0,0,0]
      const gem=jewel(x,y,z)
      if(Array.isArray(kind)) {
        light=.72
        const {t,u,v,ridge}=crystal(X,y,z,kind)
        const f=ridge>abs(u)?(u*v>0 ? .23 : 0):-.14
        c=mix([72,226,255],[132,65,218],fade(.34,.79,t)+f)
        c=mix(c,[174,237,255],fade(.71,.99,t))
        c=mix(c,white,.58*fade(.005,0,abs(ridge-abs(u)))+.22*fade(.09,0,abs(t-.639)))
        emission=c.map(a=>.18*a/255)
        roughness=.15
        metallic=.19
      } else if(kind==='ear') {
        const {h,bowl}=ear(x,y,z)
        if(h>.003) c=mix(c,mix([115,83,139],[244,178,201],fade(.956,1.082,y)),fade(1.29,1.05,bowl))
      } else if(kind==='nose') {
        c=mix(ink,[80,84,140],fade(.1,.88,n[1]))
        roughness=.24
      } else if(tag.startsWith('leg')) {
        const dip=fade(.219,.06,y+.026*warp+.01*brush)
        c=mix(c,mix([38,56,104],[71,95,157],fade(0,.106,y)),dip)
        if(kind==='toe') light*=.72+.28*abs(n[2])
        if(kind==='claw') { c=ink; roughness=.32 }
      } else if(gem && gem.d<1.13 && tag!=='tail') {
        const {u,v,d}=gem
        c=mix([41,58,97],silver,fade(1.07,.72,d))
        metallic=.72
        roughness=.21
        if(!gem.silver && d<.81) {
          const f=(u>0 ? .23 : 0)+(v>0 ? .22 : 0)+.26*fade(.8,0,d)
          c=mix([36,92,196],[158,245,255],f)
          if(v>abs(u)) c=mix(c,white,.41)
          metallic=.24
          emission=[.023,.1,.19]
          roughness=.15
        }
      } else if(tag==='head') {
        if(z>.476 && y<.871) {
          const line=.827-.007*fade(0,.03,x)+.023*fade(.602,.534,z)
          const lip=fade(.0045,.001,abs(y-line))*fade(.536,.562,z)*fade(.083,.066,x)
          const seam=fade(.004,.001,x)*fade(.823,.831,y)*fade(.594,.606,z)
          c=mix(c,ink,max(lip,seam))
        }
        if(z>.439 && y>.874 && y<.981) {
          const q=.801*(x-.082)-.599*(z-.537)
          const u=q/.042, v=(y-.924-.015*u)/.026
          const d=max(hypot(u,.59*v+.43),hypot(u,.62*v-.38))
          const wing=max(abs(v-.44)-.27+.18*u,u-1.5,.42-u)
          c=mix(c,[137,146,192],.59*fade(1.53,1,d))
          c=mix(c,ink,max(fade(1.15,1.03,d),fade(.19,0,wing)))
          if(d<1.02) {
            const iris=hypot((q+.006)/.028,(y-.923)/.028)
            const dot=max(fade(.0065,.0038,hypot(s*(q+.006)+.009,y-.933)),
              fade(.004,.0015,hypot(s*(q+.006)-.009,y-.916)))
            c=mix([42,24,73],[152,93,219],fade(.55,-.81,v))
            c=mix(c,[250,177,93],fade(.113,.029,abs(iris-.836))*fade(.4,-.54,v))
            c=mix(c,[16,12,39],fade(.74,.6,iris))
            c=mix(ink,c,fade(1,.85,d))
            c=mix(c,white,dot)
            emission=[.002+.6*dot,.001+.6*dot,.006+.6*dot]
            light=.74
            roughness=.18
          }
        }
      }
      return {color:c.map(a=>max(0,min(1,a*light/255))**2.2),roughness,metallic,emission,normal:n}
    }

    if(options) {
      field=S.modelSource().field
      const resolution=.0106
      const raw=K.model.fromSdf((x,y,z)=>{
        let d=field.sdf(x,y,z)
        if(abs(d)<.022) {
          const gem=jewel(abs(x),y,z)
          if(gem) d-=(gem.silver ? .006 : .014)*max(0,1-gem.d)
        }
        d=max(.003-y,d)
        return d<0?min(-.0004,d):max(.0004,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1700000})
      const reduced=K.procedural.geometry.simplifyQEM(connectedSurface(raw),{
        target:options.targetTriangles??14500,minNormal:.18,maxPairs:6200000})
      if(reduced.status!=='ok') throw new Error('Mirrormink reduction failed: '+reduced.status)
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Mirrormink',fur:false,resolution,bounds,topology})
      mesh.sampleSurface=sampleSurface
      mesh.points=mesh.points.map(([x,y,z])=>[x,max(0,y-.008*fade(.053,.008,y)),z])
    }

    function pose(t,dt,pup) {
      const a=t*2*PI/3, rise=.005*(1-cos(a))
      pup.pose.body={pos:[0,rise,0]}
      for(const leg of ['legFL','legFR','legBL','legBR']) pup.pose[leg]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.6*sin(a),5*sin(a),.86*sin(2*a)]}
      pup.pose.tail={rot:[3*sin(2*a),8*sin(a),4*sin(a)]}
      pup.pose.earL={rot:[0,0,-7*(.5-.5*cos(a))**25]}
      pup.pose.earR={rot:[0,0,6*(.5-.5*cos(a-.48))**24]}
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.55,0],dist:3.6,pitch:.1,yaw:.65}})
    for(const name in parts) parts[name].ids=tags[name]
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:3,pose}]})
    const names=Object.keys(parts)
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||anchors.length!==9) throw new Error('Missing Mirrormink anchor')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:names.indexOf(parts[names[j]].parent)}))
    for(const clip of model.animations) for(const frame of clip.frames)
      frame.matrices=anchors.map(i=>frame.matrices[i])
    const rigid=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const weights=K.procedural.geometry.modelSkin.blend(mesh,rigid,weightZones,10)
    // Keep the heel and digits rigid when the chest rises.
    for(let i=0;i<mesh.points.length;i++) if(mesh.points[i][1]<.06) weights[i]=rigid[i]
    if(model.joints.length!==9 || weights.length!==mesh.points.length || weights.some(row=>
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6 ||
      row.some(([i,w])=>!Number.isInteger(i)||i<0||i>=9||!Number.isFinite(w)||w<0)))
      throw new Error('Invalid Mirrormink skin')
    if(!model.animations.some(clip=>clip.name==='Idle' && clip.frames.length))
      throw new Error('Missing Mirrormink Idle')
    model.meshes[0].weights=weights
    return model
  }
  return {id:'mirrormink',name:'Mirrormink',seed:213,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
