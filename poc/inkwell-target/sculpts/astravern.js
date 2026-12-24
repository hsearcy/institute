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
  if(size<=points.length*.99) throw new Error('Disconnected Astravern part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const {V}=K, resolution=.0125
  const bounds={min:[-.733,-.05,-1.01],max:[.733,1.603,.493]}
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(radius) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.5,0])
    joint('head',[0,1.122,.083],.124)
    joint('tail',[0,.472,-.123],.178)
    for(const s of [1,-1]) joint(s>0?'wingL':'wingR',[s*.105,.877,-.064],.108)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.132,.468,-.009],.164)

    for(const s of [1,-1]) weightZones.push({a:s>0?'legL':'legR',b:'tail',center:[s*.105,.397,-.135],radius:.121})

    const coat={r:[1,2,3,4]}
    function region(tag,s=1,k=.016) {
      const opts={tag,...S.grp(k),res:.023}
      const point=([x,y,z])=>[s*x,y,z]
      const ball=(kind,p,r)=>Object.assign(S.ball(point(p),r,coat,opts),{kind})
      const tube=(kind,path,r,end)=>Object.assign(S.tube(path.map(point),r,end,coat,opts),{kind})
      // Keep a printable end cap through meshing. Pull it to a point after reduction.
      function spike(kind,r,path,reach=.013) {
        const solid=tube(kind,path,t=>.009+(r-.009)*(1-t)*(1+.48*t))
        const tip=point(path.at(-1)), axis=V.norm(V.sub(tip,point(path.at(-2))))
        solid.tip=tip
        solid.point=V.mad(tip,axis,reach)
        return solid
      }
      return {ball,tube,spike}
    }

    const body=region('body',1,.042)
    body.ball('torso',[0,.49,-.034],[.145,.154,.153])
    body.ball('torso',[0,.639,.027],[.114,.208,.128])
    body.ball('torso',[0,.786,.097],[.146,.169,.163])
    body.tube('torso',[[0,.816,.098],[0,.928,.071],[0,1.035,.034],[0,1.11,.061],[0,1.184,.126]],.112,.079)

    const face=region('head',1,.021)
    face.ball('face',[0,1.232,.147],[.128,.127,.149])
    face.tube('face',[[0,1.222,.198],[0,1.187,.291],[0,1.168,.359]],.092,.055)
    face.ball('face',[0,1.147,.31],[.069,.045,.091])
    face.ball('face',[0,1.17,.367],[.059,.052,.054])
    face.spike('gem',.041,[[0,1.302,.217],[0,1.366,.178],[0,1.427,.126]],.026)
    face.spike('gem',.027,[[0,1.273,.269],[0,1.332,.261],[0,1.396,.215]])

    const tail=region('tail',1,.016)
    const sweep=[[0,.48,-.077],[0,.407,-.209],[-.012,.302,-.34],[-.049,.218,-.475],
      [-.123,.163,-.61],[-.221,.136,-.722],[-.321,.143,-.798],[-.401,.179,-.843],[-.45,.249,-.85]]
    const radius=t=>.027+.108*(1-t)**1.54
    tail.tube('tail',sweep,radius)
    for(const [y,z,h] of [[1.292,.045,.096],[1.214,.014,.09],[1.135,-.014,.078],
      [1.063,-.041,.071],[.99,-.041,.066],[.914,-.028,.071],[.83,-.044,.085],
      [.737,-.063,.079],[.653,-.081,.074],[.571,-.146,.079],[.497,-.197,.084]]) {
      const crystal=region(y>1.13?'head':'body',1,.009).spike('gem',.029,[[0,y,z+.01],[0,y,z-.021],[0,y-.022,z-h]])
      // An elongated diamond at the root tapers to a swept point.
      crystal.sd=(X,Y,Z)=>{
        const t=fade(z-.009,z-h,Z)
        const diamond=abs(X)+.68*abs(Y-y+.022*t)
        return max(diamond-.028+.02*t,Z-z-.024,z-h-Z)
      }
    }
    for(let i=1;i<8;i++) {
      const [x,y,z]=sweep[i], r=radius(i/8)
      const dx=i>4?-.023:0
      tail.spike('gem',.03-.002*i,[[x,y+.63*r,z-.42*r],[x+dx,y+r+.041-i*.004,z-.69*r-.039]],.009)
    }
    // The two gold blades share a solid core with the lozenge.
    const spear=region('tail',1,.007)
    spear.tube('gem',[sweep.at(-1),[-.482,.343,-.821]],.023,.059)
    spear.spike('gem',.06,[[-.482,.343,-.821],[-.519,.433,-.774],[-.565,.491,-.719]],.025)
    for(const s of [1,-1]) {
      const mid=[-.482+s*.058,.343+s*.015,-.821-s*.022]
      spear.tube('gold',[[-.439,.224,-.851],[-.46+s*.034,.286,-.842-s*.02],mid],.021,.022)
      spear.spike('gold',.023,[mid,[-.515+s*.041,.415+s*.014,-.781-s*.023],[-.56,.49,-.723]])
      spear.spike('gold',.022,[mid,[mid[0]+s*.037,mid[1]+.068,mid[2]-.015]])
    }

    // Each bay follows the same camber as its two enclosing spars.
    const tips=[.648,.717,.694,.645,.572]
    const inner=y=>.046+.195*fade(.84,.971,y)+.11*fade(.9,1.284,y)
    const outer=y=>.697-.062*fade(.59,.998,y)-.272*fade(.8,1.35,y)
    const rib=(y,i)=>inner(y)+(outer(y)-inner(y))*i/4
    const panel=(x,y)=>4*(x-inner(y))/max(.012,outer(y)-inner(y))
    const depth=(x,y)=>-.07-.59*(x-.112)-.245*(.91-y)-.029*sin((x-.085)*9)
    for(const s of [1,-1]) {
      const cheek=region('head',s,.011)
      cheek.ball('face',[.081,1.229,.244],[.049,.054,.059])
      cheek.tube('face',[[.024,1.242,.296],[.083,1.277,.254],[.125,1.309,.175]],.018,.022)
      cheek.tube('face',[[.065,1.155,.289],[.115,1.183,.178]],.022,.031)
      cheek.spike('horn',.039,[[.078,1.302,.127],[.112,1.362,.053],[.149,1.413,-.034],
        [.14,1.463,-.081],[.161,1.517,-.118]],.021)
      cheek.spike('gem',.023,[[.035,1.315,.151],[.054,1.388,.094]])
      for(let i=0;i<3;i++) {
        const y=1.253-i*.041
        cheek.spike('fin',.038,[[.087,y,.164],[.145-i*.008,y+.014-i*.01,.115],
          [.204-i*.009,y+.067-i*.051,.017+i*.014]],.021)
      }

      const wing=region(s>0?'wingL':'wingR',s,.009)
      const membrane=wing.ball('web',[.36,.883,-.321],.647)
      membrane.sd=(X,y,z)=>{
        const x=X*s, d=z-depth(x,y)
        if(abs(d)>.087 || y<.49 || y>1.31) return max(abs(d)-.046,.536-y,y-1.25)
        const u=panel(x,y), i=max(0,min(3,Math.floor(u))), v=min(1,max(0,u-i))
        const bottom=tips[i]+v*(tips[i+1]-tips[i])+.095*Math.sqrt(4*v*(1-v))
        const fold=.013*sin(PI*v)*fade(1.15,.82,y)
        return max(abs(d+fold)-.017,inner(y)-x,x-outer(y),y-1.25,bottom-y)
      }
      for(let i=0;i<=4;i++) {
        const path=[]
        for(let j=0;j<=14;j++) {
          const y=1.247+(tips[i]-1.247)*j/14, x=rib(y,i)
          path.push([x,y,depth(x,y)])
        }
        const [x,y,z]=path.at(-1)
        wing.tube('strut',path,i===0?.048:i===4?.032:.023,i===0?.034:i===4?.017:.012)
        if(i) wing.spike('gold',i===4?.018:.014,[[x,y+.012,z],[x-.005,y-.031,z-.016],[x-.017,y-(i===4?.076:.048),z-.019]])
      }
      const z=depth(.355,1.25)
      wing.ball('strut',[.355,1.25,z],.041)
      wing.spike('gold',.025,[[.355,1.268,z],[.371,1.311,z+.015],[.409,1.332,z+.018]])

      const arm=region('body',s,.009)
      arm.ball('arm',[.143,.823,.103],[.068,.081,.076])
      arm.tube('arm',[[.154,.798,.103],[.197,.697,.055],[.217,.632,.059]],.053,.038)
      arm.tube('arm',[[.217,.634,.059],[.199,.588,.13],[.15,.504,.231]],.048,.034)
      arm.spike('gold',.024,[[.219,.612,.085],[.272,.675,.025]])
      arm.spike('gold',.017,[[.211,.562,.126],[.256,.599,.094]])
      arm.ball('arm',[.145,.479,.247],[.046,.042,.038])
      for(const i of [-1,0,1]) {
        const x=.145+.049*i, y=.411+.009*abs(i), z=.271-.017*i
        arm.tube('arm',[[.146+.029*i,.477,.247],[x,y+.025,z],[x,y,z]],.022,.016)
        arm.spike('claw',.017,[[x,y+.006,z],[x-.004,y-.016,z-.006],[x-.015,y-.029,z-.024]],.01)
      }
      const leg=region(s>0?'legL':'legR',s,.021)
      leg.ball('leg',[.138,.448,-.011],[.084,.114,.098])
      leg.tube('leg',[[.137,.449,-.011],[.185,.314,.105]],.086,.06)
      leg.ball('leg',[.185,.314,.105],[.056,.058,.063])
      leg.tube('leg',[[.185,.31,.105],[.151,.189,-.061],[.178,.08,.015]],.055,.045)
      leg.ball('leg',[.156,.176,-.046],[.05,.056,.06])
      leg.ball('leg',[.181,.051,.047],[.069,.055,.094])
      leg.spike('claw',.024,[[.151,.078,.012],[.121,.067,-.024],[.113,.04,-.046]])
      for(const i of [-1,0,1]) {
        const x=.197+.073*i, z=.195-.036*abs(i)-.018*i
        leg.tube('leg',[[.18+.029*i,.055,.058],[x,.042,z]],.04,.032)
        leg.spike('claw',.029,[[x,.045,z],[x+.016*i+.005,.049,z+.027],
          [x+.031*i+.01,.018,z+.058]],.014)
      }
    }

    const field=S.modelSource().field
    let mesh
    if(options) {
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        // Skip empty space outside the wing sheets, tail and body.
        const wing=y>.42 && y<1.38 && abs(z-depth(abs(x),y))<.126
        const trunk=abs(x)<.365 && z>-.305 && z<.46
        const rear=x<.16 && y<.58 && z<-.163
        if(!wing&&!trunk&&!rear) return .02
        const d=field.sdf(x,y,z)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:2000000}))
      const target=options.targetTriangles??14500
      const reduced=K.procedural.geometry.simplifyQEM({points:raw.points,triangles:raw.faces},
        {target,minNormal:.18,maxPairs:6200000})
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      if(topology.faces.length!==target) throw new Error('Astravern reduction failed '+reduced.status)
      // Each edge of a closed triangle mesh belongs to two faces.
      if(topology.points.length-topology.faces.length/2!==2) throw new Error('Astravern surface has a tunnel '+(topology.points.length-topology.faces.length/2))
      mesh=K.model.fromSculpt(S,{name:'Astravern',bounds,resolution,topology,fur:false})
      const neighbors=mesh.points.map(()=>new Set())
      for(const f of mesh.faces) for(const i of f) for(const j of f) if(i!==j) neighbors[i].add(j)
      mesh.points=mesh.points.map((p,i)=>{
        const avg=[0,0,0]
        for(const j of neighbors[i]) for(let k=0;k<3;k++) avg[k]+=mesh.points[j][k]/neighbors[i].size
        p=V.lerp(p,avg,.31)
        const solid=field.renderSurface(...p).body
        if(solid.tip) {
          const taper=solid.kind==='claw'?.71:.94
          p=V.lerp(p,solid.point,taper*fade(.038,.004,V.dist(p,solid.tip)))
        }
        return p
      })
      const top=max(...mesh.points.map(p=>p[1]))
      // Only the lowest point of each curved talon touches the pad plane.
      function talon([x,y,z]) {
        const i=abs(x)<.151?-1:abs(x)>.255?1:0
        if(y<.065 && z>.212-.036*abs(i)-.018*i) return Math.sign(x)*(2+i)
      }
      const soles=new Map()
      for(const p of mesh.points) {
        const key=talon(p)
        if(key) soles.set(key,min(p[1],soles.get(key)??Infinity))
      }
      if(soles.size!==6) throw new Error('Missing Astravern talon')
      for(const p of mesh.points) {
        const drop=soles.get(talon(p))??.015
        p[1]=max(0,p[1]-drop*fade(.055,.02,p[1]))+(1.54-top)*fade(1.414,top,p[1])
      }
      mesh.sampleSurface=sampleSurface
    }

    S.bake()
    const world=B.finish({cam:{target:[0,.77,-.1],dist:3.85,pitch:.1,yaw:.36}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/4, rise=.012*sin(2*a)
      pup.pose.body={pos:[0,rise,0]}
      pup.pose.head={rot:[2.8*sin(2*a-.5),8*sin(a),2*cos(a)]}
      pup.pose.tail={rot:[3*sin(2*a+.45),9*sin(a-.8),0]}
      for(const s of [1,-1]) {
        const side=s>0?'L':'R'
        pup.pose['leg'+side]={pos:[0,-rise,0]}
        pup.pose['wing'+side]={rot:[2*sin(2*a),s*6*cos(2*a),s*5*sin(2*a-.4)]}
      }
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:4,pose}]})
    const names=puppet.order
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||names.join()!=='body,head,tail,wingL,wingR,legL,legR') throw new Error('Missing Astravern joint')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:0}))
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    // Keep the low edge attached to the flank as the wrist opens.
    const weights=mesh.partTags.map((tag,i)=>{
      const joint=names.indexOf(tag)
      if(!tag.startsWith('wing')) return [[joint,1]]
      const spread=fade(.085,.235,abs(mesh.points[i][0]))
      return [[joint,spread],[names.indexOf('body'),1-spread]]
    })
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,9)
    for(const [i,p] of mesh.points.entries()) {
      const tag=mesh.partTags[i]
      if(tag.startsWith('leg') && p[1]<.12) skin[i]=[[names.indexOf(tag),1]]
      if(tag==='tail' && p[2]<-.28) {
        const t=fade(-.28,-.48,p[2])
        skin[i]=skin[i].map(([j,w])=>[j,w*(1-t)+(names[j]==='tail'?t:0)])
      }
    }
    if(skin.some(row=>!row.length || row.some(([i,w])=>!names[i]||!Number.isFinite(w)||w<0)
      || abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Invalid Astravern skin')
    model.meshes[0].weights=skin
    return model

    function sampleSurface([X,y,z],n) {
      const x=abs(X), solid=field.renderSurface(X,y,z).body
      const {kind,tag}=solid
      const teal=[38,78,112], indigo=[31,38,77], gold=[235,184,68], violet=[143,104,220], cream=[240,232,213]
      const ink=[10,15,40], warp=B.n3(17*x,16*y,18*z)-.5
      const lit=fade(-.78,.83,n[1]+.22*n[2]+.3*warp)
      let c=mix(indigo,teal,.39+.61*lit), value=.94+.16*lit+.67*strokes(B,x,y,z)
      let roughness=.51, metallic=0, emission=[0,0,0]
      function gild(t) {
        c=mix(c,gold,t)
        emission=[.3*t,.16*t,.025*t]
        roughness-=.18*t
        metallic=.32*t
      }
      // Use a staggered scatter in the local plane of each painted area.
      function dust(u,v,spacing) {
        u/=spacing
        v/=spacing
        const i=Math.floor(u),j=Math.floor(v)
        const a=sin(71*i+317*j+2)*4321.7,b=sin(227*i+91*j)*8456.7
        const dx=abs(u-i-.2-.6*(a-Math.floor(a)))
        const dy=abs(v-j-.2-.6*(b-Math.floor(b)))
        const q=sin(131*i+43*j)
        if(q<-.36) return 0
        const r=q>.89?.14:.081
        return fade(r+.042,r-.04,q>.89?min(dx*2+dy*.67,dy*2+dx):hypot(dx,dy))
      }
      if(tag.startsWith('wing') && kind!=='gold') {
        const u=panel(x,y), i=Math.floor(u), v=u-i, w=(outer(y)-inner(y))/4
        const ribDist=min(v,1-v)*w
        if(u>0 && u<4 && ribDist>.01 && y<1.224 && kind==='web') {
          const wash=fade(1.16,.72,y+.025*warp+.022*i)
          c=mix(indigo,violet,wash)
          value*=.64+.36*fade(.011,.043,ribDist)
          const dx=(v-.525)*w, dy=y-(i<2?.859:.96-.046*i)
          const moon=i>1?fade(.038,.033,hypot(dx,dy))*fade(.028,.033,hypot(dx+.012,dy-.007)):0
          const star=fade(.022,.013,min(abs(dx)+1.7*abs(dy),1.78*abs(dx)+.54*abs(dy)))
          gild(max(i<2?star:moon,.75*dust(x,y,.056)))
        }
      } else if(kind==='gem') {
        const facet=n[0]-.32*n[1]+.21*n[2]
        c=mix(violet,[211,157,255],.52*fade(.05,.12,facet))
        value*=.57+.14*lit+.12*fade(.24,.01,abs(facet))
        if(x<.033 && z<.075) value*=1.13+.18*fade(.009,0,x)
        if(tag==='head' && z>.075) {
          const edge=abs(x-.009-.12*(y-1.32))
          value*=.77+.27*fade(.011,.002,edge)
          c=mix(c,indigo,.42*fade(.017,.026,x))
        }
        if(tag==='tail' && y>.26 && x>.385) {
          const ridge=X+.482+.42*(y-.343)
          value*=.91+.21*fade(.012,0,abs(ridge))
          c=mix(c,gold,fade(.035,.045,abs(ridge)))
        }
        emission=[.055,.014,.158]
        roughness=.2
        metallic=.24
      } else if(kind==='fin') {
        const line=abs(n[1])
        c=mix(violet,teal,fade(.33,.81,line))
        value*=.78
      } else if(kind==='gold'||kind==='horn'||kind==='claw') {
        c=mix([132,81,39],gold,.34+.5*lit)
        if(kind==='horn') {
          c=mix(gold,cream,.62+.38*lit)
          value*=.37+.26*fade(.035,.49,abs(sin(15*solid.along(X,y,z)+.3*n[2])))
        }
        if(kind==='claw') value*=.57
        roughness=.31
        metallic=kind==='horn'?.06:.54
      } else if(kind==='torso'||kind==='tail') {
        const width=.063+.045*fade(1,.796,y)-.036*fade(.734,.511,y)
        const belly=kind==='tail'?fade(.39,.58,-n[1]+.41*n[2]):
          fade(.052,.076,z+.07*fade(.56,.35,y))*fade(width+.005,width-.004,x)
        const phase=kind==='tail'?10*(y+z+.32*X):13.8*(y-.61*x+.06*z)
        const p=phase-Math.floor(phase)
        c=mix(c,mix([180,143,108],cream,fade(.01,.48,p)),belly)
        value*=1+belly*(-.36-.3*fade(.092,.012,min(p,1-p)))
      } else if(kind==='face') {
        const lip=1.142+.039*fade(.365,.215,z)+.009*fade(.044,.098,x)-.004*cos(75*x)+.006*fade(.049,.1,X)
        const jaw=fade(.127,.202,z)
        c=mix(c,cream.map(v=>v*.72),jaw*fade(.003,-.004,y-lip))
        c=mix(c,ink,jaw*fade(.006,.0015,abs(y-lip)))
        if(z>.386) {
          const nose=hypot((x-.038)/.01,(y-1.191-.45*(x-.038))/.008)
          c=mix(c,ink,fade(1.2,.73,nose))
        }
        if(z>.19 && z<.348 && y>1.184) {
          const u=(.788*(x-.085)-.616*(z-.282))/.04, v=(y-1.231)/.022-.74*u
          const rim=max(hypot(u,v*(1+.51*u*u)),v-.14*u+.17)
          const iris=fade(1,.82,rim), pupil=fade(1,.68,hypot((u+.1)/.26,(v+.56*u)/.88))
          const glint=fade(.243,.099,hypot(u+.235,(v-.32)*.6))
          c=mix(c,ink,fade(1.49,1.17,rim))
          c=mix(c,gold,iris*(1-pupil))
          c=mix(c,[255,255,245],glint)
          if(rim<1.14) {
            emission=[.32,.105,.007].map(a=>a*iris*(1-pupil)+.81*glint)
            roughness=.18
            value=1
          }
        }
      }
      if((kind==='arm'&&y>.714)||(kind==='leg'&&y>.345)||
        (kind==='torso'&&z<.033&&x>.034)||(kind==='tail'&&y>.24&&n[1]>.15)) {
        const along=abs(n[0])>abs(n[2])?z:x
        gild(.78*dust(along,y+.15*z,kind==='arm'?.036:.045))
      }
      const d=field.sdf(X,y,z)
      const blocked=h=>fade(.88,.08,(field.sdf(X+h*n[0],y+h*n[1],z+h*n[2])-d)/h)
      value*=1-.18*blocked(.032)-.14*blocked(.082)
      return {color:c.map(v=>max(0,min(1,v*value/255))**2.2),normal:n,roughness,metallic,emission}
    }
  }
  return {id:'astravern',name:'Astravern',seed:97,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
