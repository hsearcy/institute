const {fade,mix,strokes}=require('./starter-finish')
const {abs,min,max,sign,sin,cos,hypot,PI}=Math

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
  for(let i=0;i<points.length;i++) counts.set(root(i),(counts.get(root(i))||0)+1)
  const [main,size]=[...counts].sort((a,b)=>b[1]-a[1])[0]
  if(size<=.99*points.length) throw new Error('Disconnected Celestallion part ('+(size/points.length).toFixed(3)+')')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const {V}=K, resolution=.017
  const bounds={min:[-.846,-.047,-1.052],max:[.846,1.94,.863]}
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.79,0])
    joint('head',[0,1.325,.397],.155)
    joint('tail',[0,.918,-.533],.117)
    for(const s of [1,-1]) joint(s>0?'wingL':'wingR',[s*.149,.952,.173],.151)
    for(const s of [1,-1]) joint(s>0?'legFL':'legFR',[s*.132,.747,.292],.179)
    for(const s of [1,-1]) joint(s>0?'legBL':'legBR',[s*.129,.768,-.319],.19)

    const coat={r:[1,2,3,4]}
    const ball=(tag,tone,p,r,grp)=>Object.assign(S.ball(p,r,coat,{tag,res:.026,...grp}),{tone})
    const sweep=(tag,tone,path,r,end,grp)=>Object.assign(S.tube(path,r,end,coat,{tag,res:.022,...grp}),{tone})
    function curve(path) {
      const pts=[path[0]]
      for(let i=1;i<path.length;i++) for(const t of [.22,.78]) pts.push(mix(path[i-1],path[i],t))
      return [...pts,path.at(-1)]
    }

    // Keep the stone and its stepped bezel in the same local coordinates.
    function jewel(tag,p,normal,w,h,depth,cut) {
      const out=V.norm(normal), side=V.norm(V.cross([0,1,0],out)), up=V.cross(out,side)
      const stone=ball(tag,'jewel',p,max(w,h)+depth)
      stone.cut=cut
      stone.sd=(x,y,z,paint=false)=>{
        const u=x-p[0],v=y-p[1],q=z-p[2]
        const dot=a=>a[0]*u+a[1]*v+a[2]*q
        const a=dot(side)/w,b=dot(up)/h,d=dot(out)/depth,r=abs(a)+abs(b)
        if(paint) return {a,b,d,r}
        return max((r-1)*w,(abs(d)-.78+.57*r-.56*max(0,1-r/cut))*depth)
      }
    }

    const trunk=S.grp(.064), skull=S.grp(.027)
    ball('body','coat',[0,.777,-.024],[.196,.195,.498],trunk)
    ball('body','coat',[0,.799,-.327],[.19,.218,.25],trunk)
    ball('body','coat',[0,.799,.269],[.206,.254,.245],trunk)
    sweep('body','coat',curve([[0,.856,.294],[0,1.069,.333],[0,1.252,.329],[0,1.386,.445]]),
      t=>.123+.081*(1-t)**2,0,trunk)
    for(let i=0;i<5;i++) {
      const y=.977+.08*i
      ball('body','scale',[0,y,.444+.049*(1-i/4)**2+.049*(i/4)**6],[.126-.008*i,.101,.067])
    }
    ball('head','face',[0,1.407,.473],[.127,.144,.161],skull)
    ball('head','face',[0,1.36,.512],[.113,.104,.125],skull)
    sweep('head','face',[[0,1.423,.536],[0,1.36,.641],[0,1.298,.734]],.108,.063,skull)
    ball('head','face',[0,1.294,.73],[.072,.065,.077],skull)
    sweep('head','face',[[0,1.318,.541],[0,1.256,.714]],.068,.046,skull)

    const lock=(tag,tone,path,r)=>sweep(tag,tone,curve(path),t=>.008+r*(1-t**3),0)
    lock('head','mane',[[0,1.494,.483],[0,1.598,.418],[0,1.611,.329],[0,1.575,.251],[0,1.613,.18]],.077)
    for(let i=0;i<4;i++) {
      const y=1.514-.119*i,z=.354-.088*sin(i*.94)
      lock(i?'body':'head','mane',[[0,y,z],[0,y-.034,z-.106],[0,y-.145,z-.156],[0,y-.16,z-.246],[0,y-.124,z-.299]],.087)
    }
    ball('body','mane',[0,1.103,.17],[.112,.145,.141])
    const tail=[[0,.918,-.478],[.018,.967,-.649],[.058,.872,-.776],[-.039,.674,-.801],
      [.054,.512,-.753],[.228,.377,-.822],[.341,.334,-.95],[.371,.457,-1.012]]
    lock('tail','mane',tail,.091)
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', wing='wing'+side, front='legF'+side, back='legB'+side
      const p=(x,y,z)=>[s*x,y,z]
      const horn=S.grp(.014)
      const tine=(path,r)=>sweep('head','gold',curve(path.map(v=>p(...v))),r,.009,horn)
      tine([[.064,1.498,.525],[.119,1.612,.502],[.222,1.694,.297],[.224,1.808,.19],[.184,1.889,.161]],.039)
      tine([[.122,1.614,.491],[.095,1.688,.48],[.103,1.772,.46]],.027)
      tine([[.177,1.66,.382],[.282,1.696,.333],[.302,1.787,.285]],.028)
      tine([[.215,1.72,.267],[.168,1.743,.272],[.144,1.821,.265]],.024)
      ball('head','ear',p(.104,1.483,.412),[.058,.067,.08])
      ball('head','gold',p(.068,1.521,.525),[.052,.052,.061])
      sweep('head','ear',[p(.084,1.457,.437),p(.159,1.526,.377),p(.226,1.608,.314)],
        t=>.007+.05*sin(.69+2.45*t),0)
      for(let i=0;i<2;i++) sweep('head','face',[p(.075,1.415-i*.06,.494),
        p(.137,1.398-i*.05,.413),p(.183,1.423-i*.065,.334)],.052,.008)
      sweep('head','face',[p(.043,1.441,.607),p(.104,1.482,.536),p(.129,1.481,.458)],.019,.015,skull)
      sweep('head','gold',[p(0,1.466,.612),p(.084,1.509,.559),p(.091,1.537,.493)],.023,.025)
      for(let i=0;i<3;i++) {
        const y=1.487-.138*i,z=.354-.074*sin(i*1.24)
        lock(i?'body':'head',i===1?'aqua':'mane',[p(.049,y,z),p(.101,y-.048,z-.066),
          p(.1,y-.115,z-.146),p(.124-.015*i,y-.125,z-.199),p(.146-.023*i,y-.099,z-.231)],.048)
      }
      lock('tail',s>0?'aqua':'mane',tail.map(([x,y,z],i)=>[x+s*.076*sin(.3+i*.41),y+.044*cos(i*.8),z+.047*sin(i*.83)]),.049)
      lock('tail','mane',[[0,.935,-.56],[s*.068,1,-.721],[s*.103,.925,-.827],
        [s*.122,.878,-.88],[s*.133,.906,-.935]],.04)

      // The two rims of the gorget run up from the sternum to the withers.
      for(const dy of [0,.064,.114]) sweep('body','gold',curve([p(0,.733+dy,.506),p(.144,.834+dy,.446),
        p(.205,.95+dy*.7,.357),p(.124,1.041+dy*.4,.266)]),.043,.03)
      ball('body','gold',p(.152,.978,.304),[.07,.09,.095])
      ball('body','coat',p(.14,.932,.165),[.089,.107,.135],trunk)
      jewel('body',p(.216,.836,.316),p(1,.12,.26),.145,.169,.061,.39)
      const thigh=S.grp(.027)
      ball(front,'coat',p(.13,.749,.286),[.103,.202,.13],thigh)
      sweep(front,'coat',[p(.134,.723,.297),p(.135,.542,.273),p(.136,.392,.301)],.091,.049,thigh)
      ball(front,'coat',p(.136,.394,.301),[.054,.073,.059],thigh)
      ball(back,'coat',p(.124,.798,-.341),[.126,.219,.183],thigh)
      sweep(back,'coat',curve([p(.13,.746,-.341),p(.143,.591,-.24),p(.151,.382,-.445)]),.122,.051,thigh)
      ball(back,'coat',p(.151,.38,-.445),[.057,.062,.067],thigh)
      for(const [tag,x,z,knee] of [[front,.136,.311,.301],[back,.15,-.396,-.445]]) {
        sweep(tag,'pearl',[p(x,.397,knee),p(x,.143,z),p(x,.065,z+.036)],t=>.039+.013*(2*t-1)**2,0,thigh)
        ball(tag,'gold',p(x,.155,z),[.067,.052,.066])
        jewel(tag,p(x,.158,z+.054),p(.19,0,1),.06,.079,.022,.55)
        for(let i=0;i<2;i++) sweep(tag,'gold',[p(x+.022,.14,z-.022),p(x+.05,.171+i*.023,z-.078),
          p(x+.069,.19+i*.067,z-.116+i*.016)],.029,.007)
        const hoof=ball(tag,'hoof',p(x,.044,z+.046),.11)
        hoof.sd=(X,y,Z)=>max(y-.088,(hypot(X-s*x,(Z-z-.064+.29*y)*.78)-.074+.255*y))
      }

      // Fold both ranks of feathers over one curved surface.
      const plane=(y,z)=>.178+.485*(.19-z)+.092*(y-.97)+.018*(.19-z)**2
      const root=(y,z)=>p(plane(y,z),y,z)
      const edge=[[.95,.192],[1.063,.065],[1.209,-.021],[1.457,-.083],[1.527,-.17],[1.492,-.319]]
      sweep(wing,'pearl',curve(edge.map(v=>root(...v))),.082,.044)
      function feather(tone,y0,z0,y1,z1,w,h,bow) {
        const dy=y1-y0,dz=z1-z0,len=hypot(dy,dz)
        const a=root(y0,z0),b=root(y1,z1)
        const f=ball(wing,tone,mix(a,b,.5),V.dist(a,b)/2+w+.052)
        f.sd=(X,y,z,paint=false)=>{
          const d=((y-y0)*dy+(z-z0)*dz)/len,cap=max(-d,d-len)
          if(!paint && cap>.025) return cap
          const t=max(0,min(1,d/len)),u=((z-z0)*dy/len-(y-y0)*dz/len-4*bow*t*(1-t))/w
          if(paint) return {t,u}
          const v=(s*X-plane(y,z))/h
          return max(cap,(Math.sqrt(u*u+v*v+.99*t**7+.88*max(0,1-4*t)**2)-1)*min(w,h))
        }
      }
      const tips=[[.881,-.232],[.889,-.336],[.91,-.448],[.949,-.56],[1.016,-.681],
        [1.094,-.775],[1.21,-.854],[1.373,-.923],[1.563,-.943],[1.749,-.858]]
      tips.forEach(([y,z],i)=>{
        const y0=.984+.059*i,z0=.148-.042*i
        feather('flight',y0,z0,y,z,.066+.0021*i,.042,-.041)
        feather('middle',y0+.011,z0+.023,.44*y0+.56*y-.033,.44*z0+.56*z,.072,.067,-.03)
        feather('cover',y0+.028,z0+.022,.72*y0+.28*y-.047,.72*z0+.28*z,.066,.09,-.023)
      })
      jewel(wing,p(plane(1.476,-.222)+.065,1.476,-.222),p(.9,.37,.59),.146,.103,.064,.54)
    }
    jewel('head',[0,1.539,.577],[0,.63,1],.067,.109,.041,.55)
    jewel('body',[0,.871,.547],[0,.04,1],.154,.185,.068,.52)
    const field=S.modelSource().field

    const scroll=[]
    for(const [z,y,r,dir] of [[-.383,.81,.112,1],[-.054,.807,.076,-1],[.08,.862,.054,1]]) {
      for(let i=0;i<=52;i++) {
        const a=i*.14-.84,d=r*(1-.016*i)
        scroll.push([y+d*sin(a),z+dir*d*cos(a)])
      }
    }
    for(let i=0;i<=48;i++) {
      const t=i/48
      scroll.push([.727+.024*t-.032*sin(2*PI*t),-.308+.203*t])
      scroll.push([.807+.068*sin(PI*t),.007+.11*t])
    }
    function sampleSurface([X,y,z],n) {
      const x=abs(X),solid=field.renderSurface(X,y,z).body,{tone,tag}=solid
      const brush=strokes(B,x+y*.24,y,z), high=fade(-.68,.61,n[1]+.18*n[2]+brush)
      const pearl=mix([214,205,202],[248,242,233],high),ink=[32,21,46]
      const gold=mix([173,113,38],[245,184,75],high), blue=[83,213,230]
      const indigo=mix([30,34,80],[60,67,133],high), violet=mix([95,59,165],[166,120,232],high)
      let c=pearl,value=.793+.36*brush,emission=[0,0,0],roughness=.51,metallic=0
      if(tone==='gold'||tone==='hoof'||tone==='jewel') {
        c=gold
        value*=.96+.054*sin(48*y+25*x+19*z)
        metallic=.61
        roughness=.31
        if(tone==='jewel') {
          const {a,b,r,d}=solid.sd(X,y,z,true)
          if(r<solid.cut && d>0) {
            c=mix([12,118,173],[150,250,254],.51+.26*sign(b)+.19*sign(a))
            value*=1+.27*fade(.084,.01,abs(a))
            emission=[.012,.182,.229]
            metallic=0
            roughness=.18
          } else value*=1-.52*fade(.106,.017,min(abs(r-solid.cut),abs(r-.87)))
        }
        if(tone==='hoof') {
          const groove=abs(x-(z>0?.136:.15))
          value*=(.67+.33*fade(.006,.017,y))*(1-.47*fade(.009,.002,groove)*fade(.01,.053,z-(z>0?.36:-.35)))
        }
        if(tag==='body' && tone==='gold') {
          const band=y-.72-.79*x-.51*(.49-z)
          value*=1-.44*fade(.012,.003,abs(band-.081))+.13*fade(.016,.004,abs(band-.11))
        }
      } else if(tone==='coat') {
        const belly=fade(.708,.625,y+.035*cos(z*8)+.08*brush)*fade(.174,.114,x)*fade(.375,.247,abs(z))
        const sock=fade(.526,.394,y+.049*cos(24*z)+brush*.15)
        c=mix(indigo,pearl,max(belly,sock))
        if(x>.105 && y>.66 && y<.98 && z<.164) {
          let d=1
          for(const [a,b] of scroll) d=min(d,(y-a)**2+(z-b)**2)
          const star=min(abs(y-.775)+1.3*abs(z+.227),abs(y-.707)+1.3*abs(z-.029))
          const line=max(fade(.011,.004,Math.sqrt(d)),fade(.024,.01,star))
          c=mix(c,[252,197,94],line)
          metallic=.57*line
          roughness-=.21*line
        }
        if(x>.098 && y>1.044 && y<1.326 && z>.241) {
          const v=(y-1.044)/.282
          const arc=abs(z-.322-.038*sin(v*7))
          const star=abs(y-1.201)+1.5*abs(z-.395)
          const line=max(fade(.012,.004,arc)*sin(PI*v)**.5,fade(.022,.009,star))
          c=mix(c,[252,197,94],line)
          metallic=.58*line
          roughness-=.21*line
        }
      } else if(tone==='scale') {
        const row=(y-.942-.47*x)/.08
        value*=1-.36*fade(.13,.026,abs(row-Math.round(row)))
      } else if(tone==='mane'||tone==='aqua') {
        const t=solid.along?.(X,y,z)??.36,tail=tag==='tail'
        const wave=sin((tail?33*z+16*X+6*y+5*t:49*x+19*y+13*z+5*t)+brush)
        const light=tone==='aqua'?.53+.43*wave:fade(.66,1,wave)*fade(.06,.73,t)
        c=mix(mix(indigo,violet,.58+.34*sin(27*x+10*y+3*t)+.26*t),blue,max(light,tail?fade(.71,1,t):0))
        value*=1+.14*wave+.067*sin(119*z+53*x+18*y+20*t)
        emission=[.01,.122*light,.162*light]
        roughness=.38
      } else if(tone==='ear') {
        c=mix(indigo,[178,139,222],fade(.13,.83,n[2])*fade(.213,.157,x))
      } else if(tone==='face') {
        const u=(.75*(x-.095)-.66*(z-.565))/.054,v=(y-1.423-.023*u)/.022
        const rim=abs(v)+u*u
        if(z>.493 && rim<1.52) {
          c=mix(pearl,ink,fade(1.51,1.15,rim))
          const iris=fade(.94,.66,rim)*fade(.15,.35,hypot(u,v*.4))
          const glint=fade(.24,.08,hypot(u+.22,v-.22))
          c=mix(mix(c,[255,180,42],iris),[255,255,249],glint)
          emission=[.31*iris+glint,.117*iris+glint,glint]
          roughness=.19
        } else if(z>.633) {
          const nostril=hypot((x-.047)/.011,(y-1.31+.48*(x-.047))/.016)
          const lip=abs(y-1.254-.265*(.761-z)+.005*sin(29*(z-.62)))
          c=mix(c,ink,max(fade(1.17,.59,nostril)*fade(.748,.77,z),fade(.005,.001,lip)*fade(.653,.702,z)))
        }
      } else if(tone==='flight'||tone==='middle'||tone==='cover') {
        const {t,u}=solid.sd(X,y,z,true),edge=abs(u)
        if(tone==='flight') c=mix(pearl,violet,fade(.6,.99,t+.15*edge))
        if(tone==='middle') {
          const glow=fade(.21,.95,t)
          c=mix(pearl,mix(blue,violet,fade(1.1,1.48,y)),.82*glow)
          emission=[.012,.094*glow,.11*glow]
        }
        value*=1-.36*fade(.49,.83,edge)-.15*t*t+.17*fade(.15,.025,edge)
      }
      if(tone==='face'||tone==='scale'||tone==='pearl') value*=.89
      const d=field.sdf(X,y,z)
      const blocked=h=>fade(.9,.08,(field.sdf(X+h*n[0],y+h*n[1],z+h*n[2])-d)/h)
      value*=1-.28*blocked(.028)-.22*blocked(.083)
      return {color:c.map(v=>max(0,min(1,v*value/255))**2.2),normal:n,roughness,metallic,emission}
    }

    let mesh
    if(options) {
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        // Open the notch between the two longest primaries before the web gets thinner than a cell.
        const notch=min(-z-.67,min(.042,.012-.42*(z+.67))-abs(y-1.562+.37*(z+.67)))
        const d=max(field.sdf(x,y,z),.004-y,notch)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:2000000}))
      if(raw.points.length-raw.faces.length/2!==2) throw new Error('Tunnel in Celestallion surface')
      const target=15000
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:8000000})
      if(status!=='ok'||triangles.length!==target||points.length!==target/2+2) throw new Error('Celestallion reduction failed '+status)
      const topology={points,faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Celestallion',bounds,resolution,topology,fur:false})
      const neighbors=mesh.points.map(()=>new Set())
      for(const f of mesh.faces) for(const i of f) for(const j of f) if(i!==j) neighbors[i].add(j)
      mesh.points=mesh.points.map((p,i)=>{
        const avg=[0,0,0]
        for(const j of neighbors[i]) for(let k=0;k<3;k++) avg[k]+=mesh.points[j][k]/neighbors[i].size
        return V.lerp(p,avg,.29)
      })
      for(const p of mesh.points) p[1]=max(0,p[1]-.011*fade(.06,.012,p[1]))
      mesh.sampleSurface=sampleSurface
    }

    S.bake()
    const world=B.finish({cam:{target:[0,.9,-.1],dist:4.2,pitch:.1,yaw:.36}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/4, rise=.009*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      pup.pose.head={rot:[2.4*sin(a-.5),6*sin(a),1.6*cos(a)]}
      pup.pose.tail={rot:[3*sin(a+.45),9*sin(a-.8),0]}
      for(const s of [1,-1]) {
        const side=s>0?'L':'R'
        for(const leg of ['legF','legB']) pup.pose[leg+side]={pos:[0,-rise,0]}
        pup.pose['wing'+side]={rot:[2*sin(a),s*5*cos(a),s*4*sin(a-.4)]}
      }
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:4,pose}]})
    const names=['body','head','tail','wingL','wingR','legFL','legFR','legBL','legBR']
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)) throw new Error('Missing Celestallion joint')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    if(model.joints.length!==9 || model.joints.some((j,i)=>j.name!==names[i] || j.parent!==(i===0?null:0)))
      throw new Error('Invalid Celestallion joint hierarchy')
    const weights=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(skin.length!==mesh.points.length || skin.some(row=>!row.length ||
      row.some(([i,w])=>i<0 || i>=9 || !Number.isFinite(w) || w<0) ||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Incomplete Celestallion skin')
    const planted=new Set()
    mesh.points.forEach(([x,y,z],i)=>{
      if(y!==0) return
      const leg=names.indexOf((z>0?'legF':'legB')+(x>0?'L':'R'))
      if(skin[i].length!==1 || skin[i][0][0]!==leg || skin[i][0][1]!==1) throw new Error('Loose hoof')
      planted.add(leg)
    })
    if(planted.size!==4 || !model.animations[0].frames.length) throw new Error('Incomplete Celestallion pose')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'celestallion',name:'Celestallion',seed:73,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
