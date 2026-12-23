const {fade, mix, strokes, finish} = require('./starter-finish')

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
  const counts=new Map()
  for(let i=0;i<parent.length;i++) counts.set(root(i),(counts.get(root(i))||0)+1)
  const [main,size]=[...counts].sort((a,b)=>b[1]-a[1])[0]
  if(size<=points.length*.99) throw new Error('Disconnected Cindermole part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,triangles:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i]))}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const {abs,atan2,cos,hypot,max,min,PI,round,sin}=Math
  const repeat=(u,step)=>abs(u-step*round(u/step))
  // The central scutes are wider. Round the corners where four bevels meet.
  function seam(a,b) {
    const r=.022
    return r-hypot(max(0,r-a),max(0,r-b))+max(0,min(a,b)-r)
  }
  // Shorten the underside so the shell clears the ground as the body breathes.
  const shellY=y=>y-.119*fade(.46,.1,y)
  const shellZ=(y,z)=>z-.074*fade(.48,.93,y)
  function back(X,y,z) {
    const u=abs(X)/.334, v=(shellY(y)-.475)/.467, w=-(shellZ(y,z)+.044)/.302
    const a=atan2(v,hypot(u,w)), b=atan2(u,w)
    const row=.41*repeat(a+.16+.315*u*u+.014*cos(10*b),.312)
    const col=.31*max(.44,cos(a))*repeat(max(-.228,b-.38+.009*sin(19*a)),.456)
    return seam(row,col)
  }
  function crown(X,y,z) {
    const x=abs(X), v=(y-.755)/.238, w=(z-.192)/.249
    const a=atan2(v,w), b=atan2(x/.238,hypot(v,w))
    const row=.24*repeat(a+.047-.15*b*b,.352)
    const col=.233*repeat(max(-.19,b-.125-.14*sin(a)-.33*fade(.38,.04,a)),.38)
    return seam(row,col)
  }
  function eye(x,y,z) {
    return hypot((.79*(x-.124)-.614*(z-.365))/.042,(y-.74)/.051)
  }
  const smile=x=>.601+.018*(x/.093)**4+.003*cos(68*x)

  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.41,0])
    joint('head',[0,.636,.114],.188)
    joint('tail',[0,.191,-.213],.135)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.205,.495,.093],.125)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.164,.204,0],.145)

    let group=0
    function region(tag,s=1,k=.02) {
      const opts={tag,g:++group,k,res:.019}
      const mirror=([x,y,z])=>[s*x,y,z]
      const coat=kind=>({r:[1,2,3,4],kind})
      const ball=(kind,p,r)=>S.ball(mirror(p),r,coat(kind),opts)
      const tube=(kind,path,r,end)=>S.tube(path.map(mirror),r,end,coat(kind),opts)
      return {ball,tube}
    }
    const body=region('body',1,.046)
    body.ball('torso',[0,.396,.032],[.269,.329,.238])
    body.ball('belly',[0,.35,.118],[.21,.257,.183])
    body.ball('belly',[0,.537,.132],[.162,.192,.15])

    const shell=region('body').ball('shell',[0,.475,-.044],[.334,.467,.302])
    const dome=shell.sd
    shell.sd=(x,y,z)=>{
      const d=dome(x,shellY(y),shellZ(y,z))
      if(d>.05) return d
      const f=back(x,y,z)
      const rim=z-.061-.27*(y-.47)
      return max(d+.013*fade(.047,.004,f)+.015*fade(.015,-.002,f),rim)
    }

    const head=region('head',1,.032)
    head.ball('face',[0,.755,.192],[.222,.214,.213])
    head.ball('face',[0,.669,.236],[.226,.139,.171])
    head.tube('face',[[0,.68,.281],[0,.648,.39],[0,.66,.438]],.122,.054)
    region('head').ball('nose',[0,.666,.479],[.048,.033,.03])
    const cap=region('head').ball('crown',[0,.755,.192],[.238,.238,.249])
    const vault=cap.sd
    cap.sd=(X,y,z)=>{
      const d=vault(X,y,z)
      if(d>.04) return d
      const x=abs(X), f=crown(x,y,z)
      const edge=.708+.173*fade(.028,.142,x)-y+.19*max(0,.18-z)
      const h=d+.008*fade(.026,0,f)+.006*fade(.009,-.002,f)
      return max(h,edge*.7,(h+edge*.7+.012)*.707)
    }
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side
      // Turn the open side of each ear toward the viewer and out to the side.
      const ear=region('head',s).ball('ear',[.223,.914,.117],[.079,.093,.074])
      ear.sd=(X,y,z)=>{
        const x=s*X-.223, h=y-.914, d=z-.117
        const u=.83*x-.56*d, v=.56*x+.83*d
        const a=.82*u-.572*h, b=.572*u+.82*h
        return max(.054*(hypot(a/.057,b/.1,v/.049)-1),
          .04*(1-hypot(a/.041,(b-.009)/.075,(v-.047)/.042)))
      }

      const hand=region(arm,s,.03)
      hand.tube('hide',[[.191,.506,.101],[.235,.435,.166],[.212,.388,.239]],.079,.095)
      hand.ball('hide',[.206,.381,.253],[.089,.092,.087])
      const thigh=region(leg,s,.024)
      thigh.ball('hide',[.182,.176,.016],[.12,.145,.142])
      thigh.ball('hide',[.194,.073,.055],[.101,.077,.127])
      for(const i of [-1,0,1]) {
        const x=.206+.055*i, y=.333-.028*i, z=.335-.033*i-.013*abs(i)
        region(arm,s).tube('gold',[[x,.376-.016*i,z-.05],[x,y,z],
          [x-.024,y-.056,z+.022],[x-.062,y-.099+.017*abs(i),z+.027]],
          t=>.006+.022*(1-t*t),0)
        const tx=.195+.058*i, tz=.172-.018*abs(i)-.013*i
        region(leg,s).tube('toe',[[tx,.047,tz-.022],[tx+.004,.036,tz+.015],
          [tx+.014,.014,tz+.038]],.03,.012)
      }
    }

    const tail=region('tail')
    const path=[[0,.204,-.17],[-.029,.149,-.29],[-.102,.103,-.393],
      [-.187,.096,-.473],[-.268,.121,-.523],[-.313,.157,-.54]]
    tail.tube('under',path,.083,.044)
    const band=region('tail').tube('band',path.map(([x,y,z])=>[x,y+.021,z]),.091,.049)
    const mantle=band.sd
    const ring=(x,y,z)=>repeat(.73*x-.71*z+.18*y,.107)
    band.sd=(x,y,z)=>mantle(x,y,z)+.008*fade(.02,0,ring(abs(x),y,z))
    const fire=region('tail',1,.024)
    fire.ball('fire',[-.317,.185,-.542],[.057,.061,.054])
    fire.tube('fire',[[-.333,.192,-.549],[-.36,.24,-.567],[-.361,.28,-.569],
      [-.349,.317,-.559]],t=>.009+.04*(1-t*t),0)

    function depth(X,y,z) {
      if(z<.255 || y<.57 || y>.83) return 0
      const x=abs(X), r=eye(x,y,z)
      const lip=fade(.104,.084,x)*fade(.013,0,abs(y-smile(x)))
      return .017*fade(1,0,r)-.005*fade(.52,0,abs(r-1))-.004*lip
    }

    let mesh,field
    function sampleSurface([X,y,z],n,ao) {
      const x=abs(X), {material:{kind}}=field.surfaceAt(X,y,z)
      const brush=strokes(B,1.65*X+.055*sin(8*y+4*z),y+.41*X,1.8*z+.6*y)
      const grain=B.n3(97*X,53*y,83*z)-.5
      const light=fade(-.82,.76,n[1]+.23*n[2]+brush)
      const clay=mix([139,56,33],[207,111,72],light)
      const cream=mix([192,138,87],[251,218,164],light)
      let c=clay,roughness=.67,emission=[0,0,0],shade=.79*(.42+.58*ao)
      if(kind==='shell'||kind==='crown') {
        const shell=kind==='shell', f=shell?back(x,y,z):crown(x,y,z)
        c=mix([100,39,24],mix([154,65,41],[213,112,76],light),fade(.001,shell ? .019 : .012,f))
        c=mix(c,[251,165,105],.25*fade(.008,.001,abs(f-.018))*light)
        if(shell) {
          const flare=fade(.18,.75,.45+.38*cos(36*y+17*x+9*z)+.24*sin(46*z+11*y))
          const heat=fade(.015,.001,f)*fade(.093,-.022,z)*fade(.22,.38,y)*fade(.85,.66,y)*(.088+.912*flare)
          const core=heat*fade(.01,.002,f)
          emission=[1.05*heat+.18*core,.084*heat+.325*core,.016*core]
        }
      } else if(kind==='torso'||kind==='belly') {
        c=mix(clay,cream,fade(.058,.106,z-.52*x+.038*fade(.405,.56,y)))
      } else if(kind==='under') {
        c=mix(clay,cream,.68)
      } else if(kind==='face') {
        const u=(.79*(x-.124)-.614*(z-.365))/.042, v=(y-.74)/.051
        const r=hypot(u,v)
        c=mix(clay,cream,max(fade(.731,.696,y+.046*fade(.29,.18,z)),fade(1.72,1.5,r)*fade(.25,.30,z)))
        if(z>.255) {
          c=mix(c,[234,128,82],.29*fade(1,.1,hypot((x-.167)/.051,(y-.666)/.027)))
          shade*=1-.3*fade(1.36,.98,r)
          if(r<1.035) {
            const iris=fade(.13,-.95,v)*fade(1,.81,r)
            c=mix([44,23,16],[230,134,35],iris)
            c=mix(c,[27,15,14],fade(.79,.66,hypot(u+.045,(v-.14)*.97)))
            const glint=fade(.345,.175,hypot(Math.sign(X)*u+.21,(v-.36)*1.13))
            c=mix(c,[255,255,244],glint)
            emission=[.48*glint,.48*glint,.45*glint]
            shade=1
            roughness=.18
          }
          const lip=fade(.0056,.0012,abs(y-smile(x)))*fade(.103,.088,x)
          c=mix(c,[75,33,22],lip)
        }
      } else if(kind==='ear') {
        const u=.83*(x-.223)-.56*(z-.117), h=y-.914
        const bowl=hypot((.82*u-.572*h)/.043,(.572*u+.82*h-.009)/.078)
        c=mix(clay,[126,49,32],fade(1.09,.53,bowl)*fade(-.004,.008,.56*(x-.223)+.83*(z-.117)))
      } else if(kind==='nose') {
        c=mix([177,72,47],[255,159,116],light)
        c=mix(c,[81,35,26],fade(.01,.004,hypot(x-.024,y-.664))*fade(.485,.498,z))
        roughness=.39
      } else if(kind==='gold'||kind==='toe') {
        c=kind==='toe'?mix([184,122,71],[255,229,173],light):mix([158,80,27],[242,177,73],light)
        roughness=.33
      } else if(kind==='band') {
        c=mix([100,39,24],clay,fade(.002,.014,ring(x,y,z)))
      } else if(kind==='fire') {
        const h=y+.32*(x-.32)+.015*sin(108*x+68*z)+.041*brush
        const spark=fade(.012,.004,hypot(x-.347,y-.248))
        const glow=max(spark,fade(.24,.17,h)), core=fade(.21,.16,h)
        c=mix([47,29,33],[255,107,10],glow)
        emission=[glow,.186*glow+.54*core,.055*core]
      }
      const value=shade*(1+.53*brush+.067*grain)
      return {color:c.map(q=>min(1,q*value/255)**2.2),roughness,metallic:0,normal:n,emission}
    }

    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.43,-.043,-.646],max:[.36,1.041,.544]}, resolution=.0104
      const raw=K.model.fromSdf((x,y,z)=>{
        const d=max(.0178-y,field.sdf(x,y,z))
        return d<0?min(-.00014,d):max(.00014,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:990000})
      const target=options.targetTriangles??14000
      const reduced=K.procedural.geometry.simplifyQEM(connectedSurface(raw),
        {target,maxPairs:5600000,minNormal:.18})
      if(reduced.status!=='ok'||reduced.triangles.length!==target)
        throw new Error('Cindermole reduction: '+reduced.status)
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Cindermole',fur:false,resolution,bounds,topology})
      finish(mesh,field,sampleSurface,depth)
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.5,0],dist:2.8,pitch:.1,yaw:.45}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3, rise=.008*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      for(const side of ['L','R']) pup.pose['leg'+side]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.6*sin(a),4*cos(a),sin(a)]}
      pup.pose.tail={rot:[3*cos(a),6*sin(a),0]}
      pup.pose.armL={rot:[3*sin(a),0,1.6*cos(a)]}
      pup.pose.armR={rot:[-3*sin(a),0,-1.6*cos(a)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    const names=Object.keys(parts)
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)) throw new Error('Missing Cindermole joint')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:0}))
    if(model.joints.length!==7) throw new Error('Expected seven Cindermole joints')
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,10)
    // Keep the whole sole fixed through the full breathing stroke.
    for(const [i,p] of mesh.points.entries()) if(p[1]<.012) {
      if(!mesh.partTags[i].startsWith('leg')) throw new Error('Only feet should touch the floor')
      skin[i]=weights[i]
    }
    if(skin.some(row=>!row.length||row.some(([i,w])=>!names[i]||w<0||!Number.isFinite(w))))
      throw new Error('Invalid Cindermole skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'cindermole',name:'Cindermole',seed:53,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
