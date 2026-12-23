const {fade,mix}=require('../sculpt-finish')
const {abs,min,max,hypot,sin,cos,PI}=Math
const bounds={min:[-.402,-.041,-.832],max:[.402,1.253,.91]}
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
  const torso=points.findIndex(([x,y,z])=>abs(x)<.29 && y>.6 && y<.96 && abs(z)<.25)
  if(torso<0) throw new Error('Missing Frosthide torso')
  const main=root(torso)
  const kept=[]
  const index=points.map((p,i)=>root(i)===main ? kept.push(p)-1 : -1)
  if(kept.length<=points.length*.99) throw new Error('Detached Frosthide part')
  return {points:kept,triangles:faces.filter(f=>index[f[0]]>=0).map(f=>f.map(i=>index[i]))}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.586,0])
    joint('head',[0,.83,.32],'body',.17)
    joint('tail',[0,.585,-.524],'body',.09)
    for(const s of [1,-1]) joint(s>0?'earL':'earR',[s*.161,.946,.371],'head',.084)
    for(const s of [1,-1]) joint(s>0?'legFL':'legFR',[s*.186,.548,.204],'body',.205)
    for(const s of [1,-1]) joint(s>0?'legBL':'legBR',[s*.164,.499,-.33],'body',.199)

    const tips=[], V=K.V
    function region(tag,s=1,k=.028) {
      const opt={tag,...S.grp(k),res:.032}
      const mirror=([x,y,z])=>[s*x,y,z]
      const mat=kind=>({r:[1,2,3,4],kind})
      const ball=(p,r,kind)=>S.ball(mirror(p),r,mat(kind),opt)
      const tube=(path,r,end,kind)=>S.tube(path.map(mirror),r,end,mat(kind),opt)
      function lock(a,b,c,r,kind='wool') {
        tips.push({tip:mirror(c),base:mirror(b)})
        S.tube([a,b,c].map(mirror),t=>.008+(r-.008)*(1-t)*(1+1.05*t),0,mat(kind),{...opt,...S.grp(0)})
      }
      // Cut the shield and its sloping rim in the local plane of the hide.
      function plate(p,normal,vertical,w,h,d) {
        const N=V.norm(normal), U=V.norm(V.cross(vertical,N)), T=V.cross(N,U)
        function plane(X,y,z) {
          const a=s*X-p[0], b=y-p[1], c=z-p[2]
          const dot=v=>a*v[0]+b*v[1]+c*v[2]
          const u=dot(U)/w, v=dot(T)/h, f=dot(N)/d
          const edge=max(abs(u)+.09*abs(v),abs(v)+.56*abs(u),.77*abs(u)+.66*abs(v))
          return {u,v,f,edge}
        }
        const shape=ball(p,hypot(w,h,d),'slate')
        shape.mat.plane=plane
        shape.sd=(x,y,z)=>{
          const {u,v,f,edge}=plane(x,y,z)
          return max((edge-1)*min(w,h),d*max(-f-.79,f+.37*abs(u)+.16*abs(v)-1,
            f+1.72*edge-1.96))
        }
      }
      return {ball,tube,lock,plate}
    }

    const body=region('body',1,.068)
    body.ball([0,.538,-.061],[.253,.274,.471])
    body.ball([0,.636,.157],[.248,.351,.296])
    body.ball([0,.555,-.313],[.235,.252,.258])
    body.ball([0,.774,.281],[.201,.256,.223])
    body.ball([0,.494,.289],[.195,.208,.169],'cream')
    body.ball([0,.635,.342],[.173,.169,.131],'cream')
    body.lock([0,.636,.368],[0,.439,.405],[0,.231,.355],.093,'cream')
    body.lock([0,.435,.121],[0,.308,.042],[0,.237,-.002],.083,'cream')
    const stone=region('body',1,0)
    // The spine follows the high withers down to the rump.
    for(const [z,y,slope,w,h,d] of [
      [.168,.995,.02,.099,.103,.091],[.001,.943,.59,.092,.098,.074],
      [-.127,.854,.57,.081,.082,.064],[-.255,.81,.13,.064,.068,.046]
    ]) {
      stone.plate([0,y,z],[0,1,-slope],[0,slope,1],w,h,d)
      for(const s of [1,-1]) region('body',s,0).plate([1.33*w,y-.048,z-.019],
        [.78,1,-slope],[0,slope,1],w*.89,h*.93,d*.85)
    }
    const skull=region('head',1,.024)
    skull.ball([0,.921,.415],[.187,.215,.186])
    skull.ball([0,.773,.46],[.157,.144,.135])
    skull.lock([0,1.066,.437],[0,1.143,.389],[.043,1.196,.304],.074)
    const crown=region('head',1,0)
    crown.plate([0,1.003,.581],[0,.37,1],[0,1,0],.079,.099,.052)
    const nose=region('head',1,0)
    const path=[[0,.838,.561],[0,.778,.613],[0,.717,.647],[0,.635,.67],[0,.539,.676],
      [0,.447,.668],[0,.382,.657],[0,.345,.658],[0,.321,.674],[0,.32,.715],[0,.34,.751]]
    const trunk=nose.tube(path,t=>.041+.043*(1-t)**1.6,0,'trunk')
    const smooth=trunk.sd
    trunk.sd=(x,y,z)=>smooth(x,y,z)+.007*fade(.38,.56,y)*fade(.64,1,cos(113*(y+.32*(z-.67))))
    nose.ball([0,.35,.761],[.056,.046,.039],'nostrils')

    for(const s of [1,-1]) {
      const side=s>0?'L':'R', face=region('head',s,.014)
      face.ball([.104,.909,.539],[.061,.054,.052],'face')
      face.ball([.108,.778,.503],[.068,.103,.078])
      face.lock([.072,.814,.527],[.113,.76,.554],[.126,.657,.542],.052)
      face.lock([.115,.876,.48],[.168,.813,.459],[.179,.719,.44],.054)
      face.lock([.126,.824,.449],[.18,.756,.413],[.16,.638,.401],.065,'cream')
      face.lock([.119,.824,.392],[.171,.755,.355],[.191,.673,.311],.058,'cream')
      face.lock([.043,1.075,.432],[.089,1.127,.378],[.15,1.157,.295],.059)
      face.lock([.09,1.033,.417],[.133,1.081,.366],[.16,1.089,.265],.047)
      const brow=region('head',s,0)
      brow.plate([.092,1.016,.539],[.58,.45,1],[.32,1,0],.049,.071,.039)
      brow.plate([.101,.965,.581],[.47,.21,1],[-.72,1,0],.091,.047,.049)
      const ear=region('ear'+side,s,0)
      ear.ball([.208,.953,.36],.153,'ear').sd=(X,y,z)=>{
        const u=(s*X-.212-.16*(y-.953))/.092, v=(y-.953)/.112
        const r=hypot(u,v), f=z-.366+.49*(s*X-.212)
        return max(.085*(r-1),-f-.052+.028*r,f-.01-.044*fade(.34,.86,r),f+.11*r-.144)
      }
      ear.lock([.202,.931,.348],[.23,.896,.365],[.228,.831,.359],.04)
      ear.lock([.238,.968,.343],[.27,.929,.342],[.282,.873,.325],.035)

      const tusk=region('head',s,0)
      const arc=[[.109,.719,.527],[.132,.637,.595],[.166,.571,.657],[.203,.531,.719],
        [.233,.55,.768],[.248,.583,.806],[.249,.635,.832],[.236,.695,.844]]
      const radius=t=>.045+.005*sin(PI*t)-.036*t**3
      const ice=tusk.tube(arc,radius,0,'ice')
      // Sweep an octagonal section around the bend. The same faces guide the highlights.
      const segments=arc.slice(1).map((end,i)=>{
        const start=arc[i], delta=V.sub(end,start), len=V.dist(start,end)
        const tangent=V.norm(delta), across=V.norm(V.cross(tangent,[1,0,0]))
        return {start,tangent,across,side:V.cross(across,tangent),len}
      })
      const length=segments.reduce((sum,seg)=>sum+seg.len,0)
      ice.sd=(X,y,z)=>{
        let best=Infinity,walk=0
        for(const {start,tangent,across,side,len} of segments) {
          const dot=v=>(s*X-start[0])*v[0]+(y-start[1])*v[1]+(z-start[2])*v[2]
          const a=dot(tangent), t=max(0,min(len,a)), u=abs(dot(across)), v=abs(dot(side))
          const r=max(u,v,.7071*(u+v))
          best=min(best,Math.sqrt(r*r+(a-t)**2)-radius((walk+t)/length))
          walk+=len
        }
        return best
      }
      tips.push({tip:[s*.236,.695,.844],base:[s*.249,.635,.832]})

      const fleece=region('body',s)
      fleece.lock([.095,.713,.381],[.134,.603,.401],[.14,.447,.402],.068,'cream')
      fleece.lock([.053,.631,.418],[.083,.513,.452],[.067,.378,.462],.054,'cream')
      fleece.lock([.046,.354,-.042],[.063,.305,-.102],[.068,.234,-.155],.063,'cream')
      fleece.lock([.069,.605,.355],[.104,.451,.386],[.085,.295,.355],.079,'cream')
      fleece.lock([.114,.564,.319],[.152,.449,.341],[.142,.335,.295],.061,'cream')
      for(const [z,y,x,r] of [[.099,.733,.235,.074],[-.018,.706,.226,.074],[-.137,.673,.214,.069],
        [-.242,.644,.232,.083],[-.36,.616,.245,.083],[-.464,.581,.192,.068]]) {
        fleece.lock([x-.05,y,z],[x,y-.11,z-.016],[x+.04,y-.243,z-.075],r)
        fleece.lock([x-.061,y+.077,z+.046],[x+.003,y-.014,z+.034],[x+.067,y-.123,z-.018],r*.74)
      }
      fleece.lock([.078,.661,-.466],[.119,.531,-.522],[.14,.387,-.546],.071)
      const front='legF'+side, rear='legB'+side
      const arm=region(front,s,.045), leg=region(rear,s,.05)
      arm.ball([.187,.522,.211],[.125,.238,.162])
      arm.tube([[.189,.455,.202],[.196,.276,.201],[.19,.086,.229]],.113,.077)
      leg.ball([.165,.465,-.33],[.129,.228,.18])
      leg.tube([[.17,.412,-.313],[.182,.267,-.395],[.18,.09,-.41]],.119,.076)
      const armor=region(front,s,0)
      armor.plate([.285,.687,.235],[1,.19,.36],[0,1,0],.111,.15,.071)
      armor.plate([.292,.561,.229],[1,.02,.27],[0,1,0],.092,.086,.054)
      for(const j of [-1,1]) armor.plate([.269-j*.032,.61,.226+j*.102],[1,.06,.32+j*.92],
        [0,1,0],.061,.089,.05)
      armor.plate([.203,.21,.303],[.21,.15,1],[0,1,0],.063,.068,.037)

      for(const [tag,x,z] of [[front,.19,.232],[rear,.18,-.407]]) {
        const foot=region(tag,s,.014)
        foot.ball([x,.047,z],[.104,.075,.112],'hoof')
        for(const j of [-1,0,1]) region(tag,s,0).ball([x+j*.061,.022,z+.092-abs(j)*.019],
          [.037,.047,.044],'nail')
        for(let i=0;i<8;i++) {
          const a=i*PI/4, q=sin(a), b=cos(a)
          foot.lock([x+.044*q,.145,z+.044*b],[x+.074*q,.111,z+.076*b],
            [x+.108*q,.073+.009*(i%2),z+.118*b],.04,'cream')
        }
        for(const j of [-1,0,1]) foot.lock([x+.067,.465,z+.076*j],
          [x+.096,.36,z+.071*j],[x+.114,.245+.046*abs(j),z+.086*j-.028],.056)
      }
    }

    const tail=region('tail')
    tail.tube([[0,.637,-.471],[0,.571,-.567],[0,.46,-.601],[0,.386,-.633],[0,.336,-.677]],.039,.022)
    tail.ball([0,.295,-.707],.117,'crystal').sd=(x,y,z)=>{
      const t=.8*(.366-y)+.6*(-.655-z), v=abs(.6*(.366-y)-.8*(-.655-z))
      const r=min(.017+.6*t,.49*(.194-t))
      return max(-t,abs(x)-r,v-r*.82,abs(x)+v-1.31*r)
    }

    let field,mesh
    function sampleSurface([X,y,z],n) {
      const x=abs(X), s=Math.sign(X)
      const {material,tag,distance}=field.surfaceAt(X,y,z)
      const {kind}=material
      const warp=B.n3(x*13,y*9,z*11)-.5
      const brush=B.n3(85*x+warp*2,16*y,79*z+3*warp)-.5
      const gap=field.sdf(X+.041*n[0],y+.041*n[1],z+.041*n[2])-distance
      let light=(.88+.086*n[1]+.11*warp+.14*brush)*(1-.29*fade(.039,.001,gap))
      let roughness=.81, metallic=0, emission=[0,0,0]
      const ink=[23,26,36], wool=[116,141,163]
      let c=mix([72,93,118],[120,148,169],fade(.19,1.13,y+.21*n[1]+.071*warp))
      if(kind==='slate') {
        const {u,v,f,edge}=material.plane(X,y,z)
        c=mix([36,39,51],[100,105,118],fade(-.26,1.08,f))
        const ridge=abs(u+.11*v)
        light+=.105*Math.sign(u+.11*v)+.17*fade(.06,.01,ridge)-.31*fade(.8,.98,edge)
          +.29*fade(.063,.01,abs(edge-.68))+.06*Math.sign(v)
        roughness=.42
        metallic=.16
      } else if(kind==='nail'||kind==='hoof') {
        c=kind==='hoof'?[49,56,69]:[99,108,122]
        roughness=.45
      } else if(kind==='ice'||kind==='crystal') {
        const facet=Math.round((n[1]+.46*s*n[0])*2)/2
        const t=kind==='ice'?fade(.551,.829,z):fade(.36,.212,y)
        const shine=fade(.075,.012,abs(n[2]-.77))
        c=mix([20,98,155],[112,197,230],min(1,max(0,.34+.41*facet+.32*t)))
        c=mix(c,[191,239,255],shine)
        roughness=.17
        emission=[.006,.038,.073]
      } else if(kind==='cream'||tag==='body'&&(y<.38+.12*z-.29*x+.014*warp ||
          z>.318+.38*x && y<.732-.21*x+.02*warp)) {
        c=mix([151,139,126],[213,206,191],fade(-.7,.46,n[1]+.42*n[2]+.23*brush))
        light+=.08*brush-.09*fade(.35,.07,abs(n[2]))
      } else if(kind==='ear') {
        const r=hypot((x-.212-.16*(y-.953))/.092,(y-.953)/.112)
        c=mix([54,77,102],[164,197,219],fade(.45,.88,r))
      } else if(kind==='trunk') {
        const ring=cos(113*(y+.32*(z-.67)))
        c=mix([85,107,128],[91,104,121],fade(.54,.66,y))
        light+=(.13*fade(-.6,.2,ring)-.44*fade(.44,.95,ring))*(.25+.75*fade(.34,.64,y))
      } else if(kind==='nostrils') {
        const r=hypot((x-.022)/.014,(y-.372-.87*(z-.789))/.027)
        c=mix(ink,wool,fade(.68,1.22,r))
      } else if(tag==='head'&&y>.825&&y<.97&&z>.489) {
        const q=.81*(x-.111)-.59*(z-.589)
        const u=q/.044, v=(y-.905)/.033
        const d=max(hypot(u,v),v-.72*u+.51)
        const iris=hypot((q+.003)/.027,(y-.903)/.027)
        c=mix(c,ink,fade(1.49,1,d))
        if(d<1) {
          const dot=fade(.009,.004,hypot(s*(q+.003)+.008,y-.907))
          c=mix([192,73,10],[255,205,63],fade(.47,-.77,v))
          c=mix(ink,c,fade(1.05,.87,iris)*fade(.43,.59,iris)*fade(1,.84,d))
          c=mix(c,[255,255,241],dot)
          emission=[.21*c[0]/255+.44*dot,.09*c[1]/255+.53*dot,.54*dot]
          roughness=.18
          light=1
        }
      }
      return {color:c.map(a=>max(0,min(1,a*light/255))**2.2),roughness,metallic,emission,normal:n}
    }
    if(options) {
      field=S.modelSource().field
      const resolution=.0135
      const raw=K.model.fromSdf((x,y,z)=>{
        const d=max(.003-y,field.sdf(x,y,z))
        return d<0?min(-.0004,d):max(.0004,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1700000})
      const target=options.targetTriangles??14500
      const reduced=K.procedural.geometry.simplifyQEM(connectedSurface(raw),{
        target,minNormal:.18,maxPairs:8000000})
      if(reduced.status!=='ok'||reduced.triangles.length!==target)
        throw new Error('Frosthide reduction failed: '+reduced.status)
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Frosthide',fur:false,resolution,bounds,topology})
      mesh.sampleSurface=sampleSurface
      // QEM returns immutable positions. Shape the contacts and fur on writable points.
      mesh.points=mesh.points.map(p=>[...p])
      for(const {tip,base} of tips) {
        const axis=K.V.norm(K.V.sub(tip,base))
        for(const p of mesh.points) {
          const t=fade(.035,.005,K.V.dist(p,tip))
          if(!t) continue
          const along=K.V.dot(K.V.sub(p,tip),axis)
          for(let i=0;i<3;i++) p[i]+=t*(axis[i]*.012+.65*(tip[i]+axis[i]*along-p[i]))
        }
      }
      for(const p of mesh.points) {
        p[1]=max(0,p[1]-.009*fade(.06,.009,p[1]))
      }
    }

    function pose(t,dt,pup) {
      const a=t*2*PI/3, rise=.008*(1-cos(a))
      pup.pose.body={pos:[0,rise,0]}
      for(const leg of ['legFL','legFR','legBL','legBR']) pup.pose[leg]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.5*sin(a),3*sin(a),.86*sin(2*a)]}
      pup.pose.tail={rot:[3*sin(2*a),10*sin(a),6*sin(a)]}
      pup.pose.earL={rot:[0,0,-7*(.5-.5*cos(a))**25]}
      pup.pose.earR={rot:[0,0,6*(.5-.5*cos(a-.48))**24]}
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.601,0],dist:3.6,pitch:.1,yaw:.65}})
    for(const name in parts) parts[name].ids=tags[name]
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:3,pose}]})
    const names=['body','head','tail','earL','earR','legFL','legFR','legBL','legBR']
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)) throw new Error('Missing Frosthide anchor')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:names.indexOf(parts[names[j]].parent)}))
    for(const clip of model.animations) for(const frame of clip.frames)
      frame.matrices=anchors.map(i=>frame.matrices[i])
    const rigid=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const weights=K.procedural.geometry.modelSkin.blend(mesh,rigid,weightZones,10)
    if(model.joints.length!==9 || weights.length!==mesh.points.length || weights.some(row=>
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6 ||
      row.some(([i,w])=>!Number.isInteger(i)||i<0||i>=9||!Number.isFinite(w)||w<0)))
      throw new Error('Invalid Frosthide skin')
    model.meshes[0].weights=weights
    return model
  }
  return {id:'frosthide',name:'Frosthide',seed:239,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
