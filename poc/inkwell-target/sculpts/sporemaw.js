const {fade,mix}=require('./starter-finish')
const {abs,max,min,hypot,sin,cos,PI}=Math


// In the tetrahedral grid a thin gap between two leaves can turn into a
// one-cell tunnel. Grow the wood from the inside out. Accept a sample if
// it joins separate solids or extends a single patch of each neighbor.
// Revisit deferred samples as the patches grow together.
function solidField(sdf,bounds,resolution) {
  const span=bounds.max.map((v,i)=>v-bounds.min[i])
  const count=span.map(v=>Math.ceil(v/resolution))
  const [width,height,depth]=count.map(n=>n+1), plane=width*height
  const step=span.map((v,i)=>v/count[i])
  const offsets=[1,width,plane,width+1,plane+1,plane+width,plane+width+1]
  const edges=offsets.concat(offsets.map(i=>-i))
  const links=new Map(edges.map(a=>[a,edges.filter(b=>edges.includes(a-b))]))
  const parent=new Int32Array(plane*depth).fill(-1)
  function root(i) {
    while(parent[i]!==i) i=parent[i]=parent[parent[i]]
    return i
  }
  const [x0,y0,z0]=bounds.min
  const values=Float64Array.from(parent,(_,i)=>sdf(x0+i%width*step[0],
    y0+Math.floor(i/width)%height*step[1],z0+Math.floor(i/plane)*step[2]))
  let pending=Array.from(values.keys()).filter(i=>values[i]<0).sort((a,b)=>values[a]-values[b])
  function extend(i) {
    const patch=new Set(edges.filter(a=>parent[i+a]>=0)), owners=new Set()
    while(patch.size) {
      const first=patch.values().next().value, owner=root(i+first)
      if(owners.has(owner)) return false
      owners.add(owner)
      const stack=[first]
      while(stack.length) {
        const a=stack.pop()
        if(patch.delete(a)) stack.push(...links.get(a))
      }
    }
    parent[i]=i
    for(const owner of owners) parent[owner]=i
    return true
  }
  while(pending.length) {
    const next=pending.filter(i=>!extend(i))
    if(next.length===pending.length) break
    pending=next
  }
  for(const i of pending) values[i]=.005
  return (x,y,z)=>{
    const i=Math.round((x-x0)/step[0])+width*Math.round((y-y0)/step[1])+plane*Math.round((z-z0)/step[2])
    const d=values[i]
    return d<0?min(-.0002,d):max(.0002,d)
  }
}

// Discard tiny isolated samples along the crests before reducing the mesh.
function connectedSurface({points,faces}) {
  const parent=points.map((_,i)=>i)
  function root(i) {
    while(i!==parent[i]) i=parent[i]=parent[parent[i]]
    return i
  }
  for(const [a,b,c] of faces) {
    const r=root(a)
    parent[root(b)]=parent[root(c)]=r
  }
  const counts=new Map()
  for(let i=0;i<points.length;i++) counts.set(root(i),(counts.get(root(i))||0)+1)
  const [main,size]=[...counts].sort((a,b)=>b[1]-a[1])[0]
  if(size<points.length*.99) throw new Error('Detached Sporemaw part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,triangles:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i]))}
}

const dot=(v,x,y,z)=>v[0]*x+v[1]*y+v[2]*z
const forward=[0,0,1], out=[1,0,0], up=[0,1,0]
const sides=[1,-1]
const period=3.2
function pose(t,dt,pup) {
  const a=2*PI*t/period
  pup.pose.head={rot:[1.8*sin(a*2),3*sin(a),1.2*cos(a)]}
  pup.pose.tail={rot:[3*sin(a*2),9*sin(a-.4),4*sin(a)]}
  pup.pose.earL={rot:[2*sin(2*a),0,8*(.5+.5*sin(a))**20]}
  pup.pose.earR={rot:[2*sin(2*a-.35),0,-7*(.5+.5*sin(a-.52))**20]}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const V=K.V
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[], solids=[], tips=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.73,0])
    joint('head',[0,.929,.444],'body',.208)
    joint('tail',[0,.734,-.563],'body',.142)
    for(const s of sides) {
      const side=s>0?'L':'R'
      joint('ear'+side,[s*.146,1.047,.604],'head',.101)
      joint('legF'+side,[s*.254,.743,.214],'body',.264)
      joint('legB'+side,[s*.181,.628,-.399],'body',.218)
    }

    const coat={r:[1,2,3,4]}
    function region(tag,s=1,k=.036) {
      const mirror=([x,y,z])=>[s*x,y,z]
      const opts={...S.grp(k),tag,res:.035}
      function add(shape,kind) {
        solids.push({shape,kind})
        return shape
      }
      const ball=(p,r,kind='bark')=>add(S.ball(mirror(p),r,coat,opts),kind)
      const tube=(path,r,end,kind='bark')=>add(S.tube(path.map(mirror),r,end,coat,opts),kind)

      // The same folded surface defines the serrations and the painted veins.
      function blade(kind,A,C,N,width,depth,bend=[0,0,0]) {
        const a=mirror(A), c=mirror(C), b=mirror(bend)
        const v=V.norm(V.sub(c,a)), u=V.norm(V.cross(v,mirror(N))), w=V.cross(u,v)
        const len=V.dist(a,c), du=V.dot(u,b), dw=V.dot(w,b)
        const leaf=kind==='leaf', diamond=kind==='diamond'
        const extent=hypot(.54*len,width+abs(du),depth+abs(dw))
        const shape=add(S.ball(mix(a,c,.5),extent,coat,{tag,res:.04}),kind)
        shape.sd=(X,Y,Z,paint=false)=>{
          const x=X-a[0],y=Y-a[1],z=Z-a[2]
          const t=dot(v,x,y,z)/len, arch=max(0,4*t*(1-t))
          const side=(dot(u,x,y,z)-arch*du)/width, h=(dot(w,x,y,z)-arch*dw)/depth
          let r=diamond?1-1.96*abs(t-.5):min(.53+1.31*t,1.16-.5*t,1.79*(1-t)+.052)
          if(leaf) {
            const tooth=(t-.31)*4.4
            r=min(.43+1.55*t,1.35-.61*t,2.16*(1-t)+.03)
            if(tooth>0 && tooth<2) r-=.44*max(0,1-1.65*(tooth-Math.floor(tooth)))
          }
          if(paint===true) return {t,side,h,r}
          const lateral=abs(side), fold=diamond?.94:leaf?.65:.54
          return max(-t*len,(t-1)*len,(lateral-r)*width,
            (max(h,-1.18*h)+fold*lateral-(leaf?max(r,.93-abs(t-.46)*1.23):r))*depth)
        }
        shape.local=p=>shape.sd(...p,true)
        if(!diamond) {
          const tangent=V.norm(V.sub(V.sub(c,a),V.mul(V.add(V.mul(u,du),V.mul(w,dw)),4)))
          tips.push({c,tangent})
        }
      }
      return {ball,tube,blade}
    }

    // The withers rise above the skull. The flank recedes behind the rib cage.
    const torso=region('body',1,.068)
    torso.ball([0,.763,.178],[.295,.334,.372])
    torso.ball([0,.782,-.102],[.222,.215,.375])
    torso.ball([0,.699,-.399],[.216,.21,.238])
    torso.tube([[0,.917,.025],[0,.954,.231],[0,.92,.477]],.221,.195,'moss')
    torso.blade('wood',[0,.785,.414],[0,.425,.359],forward,.179,.111,[0,0,.084])
    torso.blade('moss',[0,.895,.459],[0,.522,.504],forward,.204,.111,[0,0,.066])

    // A chain of faceted scutes between the two rows of fruiting bodies.
    for(const [z,y,w,d] of [[.23,1.156,.106,.093],[.058,1.139,.097,.093],[-.101,1.054,.083,.078],
      [-.237,.974,.069,.071],[-.367,.909,.061,.062],[-.485,.867,.054,.052],[-.581,.81,.041,.045]]) {
      torso.blade('diamond',[0,y+.012,z+w],[0,y-.043,z-w*1.37],up,w,d,[0,.051,0])
    }

    const head=region('head',1,.021)
    head.ball([0,.976,.523],[.205,.174,.174],'plum')
    head.tube([[0,.967,.625],[0,.912,.756],[0,.875,.865]],.119,.084,'plum')
    head.blade('plum',[0,.91,.799],[0,1.205,.493],[0,1,1],.113,.063,[0,.038,.034])
    head.blade('plum',[0,.916,.808],[0,1.188,.604],[0,1,1],.063,.058,[0,.027,.044])
    head.ball([0,.874,.889],[.082,.055,.067],'nose')

    // Keep the back of the mouth recessed, with a raised tongue inside the jaw.
    head.ball([0,.771,.542],[.156,.181,.112],'throat')
    head.tube([[0,.695,.608],[0,.633,.678],[0,.598,.752],[0,.619,.81]],.069,.046,'tongue')
    head.ball([0,.558,.78],[.107,.046,.068],'plum')
    head.blade('moss',[0,.584,.767],[0,.493,.692],forward,.067,.046)
    head.blade('leaf',[0,1.031,.471],[0,1.411,.309],[0,1,1],.129,.052,[0,.006,.054])
    head.blade('leaf',[0,1.035,.359],[0,1.316,.128],[0,1,1],.106,.05,[0,.047,0])

    for(const s of sides) {
      const side=s>0?'L':'R', front='legF'+side, back='legB'+side
      const face=region('head',s,.013)
      face.ball([.109,.957,.669],[.074,.066,.072],'socket')
      face.blade('plum',[.086,.886,.703],[.258,.965,.441],[1,0,1],.068,.052,[.058,-.008,.014])
      face.blade('plum',[.054,.977,.72],[.135,1.164,.562],[1,0,1],.046,.049,[.016,-.011,.025])
      face.blade('brow',[.043,.969,.743],[.218,1.118,.536],[.78,.12,1],.046,.048,[.026,-.012,.035])
      face.blade('brow',[.107,1.016,.689],[.185,1.157,.565],[.78,.12,1],.032,.032)
      face.tube([[.136,.88,.592],[.126,.866,.744],[.086,.854,.863]],.061,.045,'plum')
      face.tube([[.142,.844,.543],[.139,.724,.63],[.105,.586,.739],[.065,.56,.802]],.069,.033,'wood')
      face.blade('wood',[.119,.645,.639],[.208,.848,.407],out,.078,.052,[.018,.023,.028])
      face.tube([[.132,.824,.633],[.12,.704,.675],[.1,.604,.757],[.068,.585,.812]],.025,.018,'gum')
      const fang=region('head',s,.002)
      fang.tube([[.091,.85,.859],[.1,.783,.876],[.09,.716,.846]],.031,.006,'ivory')
      fang.tube([[.031,.839,.905],[.032,.778,.897]],.021,.006,'ivory')
      fang.tube([[.129,.842,.779],[.127,.768,.768]],.023,.006,'ivory')
      fang.tube([[.073,.575,.817],[.08,.619,.85],[.083,.662,.87]],.026,.006,'ivory')
      fang.tube([[.106,.605,.752],[.116,.665,.781]],.021,.007,'ivory')

      // Inner crown and a second fan sweeping back over the shoulder.
      const ear=region('ear'+side,s)
      ear.blade('ear',[.115,.98,.641],[.273,1.237,.493],[.46,.18,1],.078,.047,[.052,-.035,.038])
      face.blade('leaf',[.109,1.021,.473],[.382,1.347,.289],[.46,.48,1],.119,.055,[-.014,.017,.034])
      face.blade('leaf',[.143,.959,.499],[.478,1.067,.254],[1,.18,1],.11,.058,[.012,.052,.036])
      face.blade('leaf',[.127,.908,.498],[.355,.742,.276],[1,0,1],.105,.055,[.044,.024,.046])
      face.blade('leaf',[.09,.841,.495],[.184,.529,.394],[.43,0,1],.087,.053,[.039,0,.069])
      face.blade('leaf',[.08,1.014,.379],[.245,1.287,.161],[.64,.78,.81],.091,.051,[.022,.039,.015])
      face.blade('leaf',[.16,.986,.365],[.414,1.163,.106],[1,.38,.62],.103,.054,[.042,.034,0])
      face.blade('leaf',[.16,.911,.394],[.397,.779,.081],[1,0,.63],.105,.062,[.066,.008,0])
      face.blade('leaf',[.099,.879,.409],[.283,.563,.236],[1,0,.57],.095,.054,[.031,0,.045])

      const flank=region('body',s), sacs=region('body',s,.004)
      for(const [x,y,z,r] of [[.138,1.164,.087,.107],[.237,1.055,.015,.098],[.133,1.062,-.117,.077],
        [.209,.961,-.163,.059],[.109,.951,-.263,.052],[.146,.888,-.347,.037],[.089,.871,-.448,.03]]) {
        flank.ball([x*.83,y-.57*r,z],r*1.18,'moss')
        sacs.ball([x,y,z],[r,r,r*1.09],'sac')
      }
      for(const [z,y,x] of [[.175,1.04,.318],[.038,.955,.278],[-.112,.892,.242],[-.262,.838,.232],[-.407,.812,.272]]) {
        flank.blade('moss',[.084,y+.034,z],[x,y-.136,z-.207],[1,.82,0],.102,.065,[.048,.026,0])
      }

      const arm=region(front,s,.047), thigh=region(back,s,.049)
      const f=.392-.048*s, h=-.566-.059*s
      arm.ball([.253,.765,.184],[.164,.222,.211],'moss')
      arm.tube([[.239,.74,.218],[.293,.602,.207],[.327,.481,.136]],.149,.106)
      arm.ball([.289,.604,.264],[.117,.163,.119])
      arm.tube([[.327,.483,.137],[.327,.364,.231],[.308,.139,f]],.111,.073)
      arm.blade('wood',[.306,.163,f+.025],[.328,.491,.299],forward,.093,.058,[0,0,.062])
      arm.blade('moss',[.313,.211,f],[.39,.483,.166],[1,0,1],.075,.073,[.035,.009,.058])
      arm.blade('wood',[.332,.216,f-.045],[.444,.606,.034],[1,0,.4],.089,.064,[.038,0,.013])
      arm.blade('wood',[.32,.182,f-.063],[.433,.44,.019],out,.069,.058,[.038,0,0])
      arm.blade('horn',[.379,.391,.146],[.49,.65,-.095],out,.074,.058,[.035,-.012,.004])
      arm.blade('horn',[.385,.288,.169],[.481,.441,-.099],out,.058,.045,[.025,-.019,0])
      arm.blade('moss',[.295,.889,.244],[.335,.626,.059],out,.14,.08,[.068,0,0])
      arm.blade('horn',[.355,.789,.12],[.407,.969,.083],out,.047,.043)
      const pustules=region(front,s,.003)
      pustules.ball([.407,.797,.196],.041,'sac')
      pustules.ball([.406,.75,.123],.024,'sac')
      pustules.ball([.397,.779,.264],.021,'sac')

      thigh.ball([.173,.598,-.421],[.149,.225,.18],'moss')
      thigh.tube([[.192,.664,-.432],[.2,.458,-.343],[.207,.315,h-.081]],.127,.073)
      thigh.tube([[.207,.315,h-.081],[.201,.223,h-.044],[.2,.112,h]],.074,.055)
      thigh.blade('moss',[.229,.769,-.464],[.264,.397,-.322],out,.126,.073,[.044,0,0])
      thigh.blade('wood',[.206,.155,h],[.27,.351,h-.125],out,.063,.046)
      const spots=region(back,s,.003)
      spots.ball([.326,.653,-.405],[.039,.055,.039],'sac')
      spots.ball([.329,.573,-.376],.021,'sac')

      for(const [tag,x,z,k] of [[front,.307,f,1],[back,.2,h,.84]]) {
        const foot=region(tag,s,.014)
        foot.ball([x,.077,z+.02],[.119*k,.098*k,.128*k])
        foot.blade('wood',[x,.194,z-.042],[x,.072,z+.137*k],[0,1,1],.087*k,.057*k)
        for(const i of [-1,0,1]) {
          const tx=x+i*.082*k, tz=z+(.108-.021*abs(i))*k
          foot.ball([tx,.05,tz],[.051*k,.075*k,.086*k],'toe')
          const nail=foot.ball([tx,.042,tz+.077*k],.109*k,'claw')
          nail.sd=(X,y,Z)=>{
            const t=(Z-tz)/k, u=abs(s*X-tx-i*.125*t)/k
            return max(.035-t,u-min(.036,.365*(.16-t)),y/k+.62*u-.1+7*max(0,t-.047)**2,-.014-y,t-.16)
          }
        }
      }
    }

    const tail=region('tail',1,.012)
    tail.tube([[0,.752,-.522],[.015,.747,-.666],[.046,.686,-.78],[.089,.557,-.851],
      [.135,.475,-.925],[.206,.451,-1.006],[.279,.479,-1.049],[.33,.55,-1.053],
      [.356,.617,-1.018],[.347,.683,-.945],[.307,.74,-.913],[.282,.828,-.951]],
      t=>.026+.053*(1-t)**3,0,'vine')
    for(const [a,b,r] of [
      [[.014,.759,-.661],[.006,.832,-.776],.046],[[.053,.686,-.779],[.077,.736,-.881],.036],
      [[.09,.554,-.85],[.119,.558,-.953],.029],[[.136,.466,-.925],[.167,.396,-.979],.027],
      [[.236,.463,-1.022],[.266,.409,-1.09],.026],[[.335,.548,-1.046],[.364,.586,-1.111],.024],
      [[.344,.686,-.954],[.358,.765,-.966],.022]]) tail.tube([a,b],r,.007,'horn')
    tail.ball([.28,.858,-.967],[.067,.082,.07],'sac')
    tail.tube([[.281,.868,-.982],[.282,.926,-1.014],[.303,.967,-1.01]],.052,.009,'sac')
    tail.blade('plum',[.286,.774,-.933],[.309,.923,-.875],out,.046,.032,[.01,0,.031])
    tail.blade('plum',[.29,.783,-.948],[.273,.878,-1.075],out,.052,.038,[0,-.028,0])
    tail.blade('plum',[.309,.791,-.943],[.365,.908,-.987],out,.038,.029,[.02,0,0])

    function sampleSurface([X,y,z],n) {
      const x=abs(X)
      let first=Infinity, second=Infinity, owner
      for(const part of solids) {
        const {bc,br,sd}=part.shape
        if((X-bc[0])**2+(y-bc[1])**2+(z-bc[2])**2>(br+.064)**2) continue
        const d=sd(X,y,z)
        if(d<first) {second=first; first=d; owner=part}
        else if(d<second) second=d
      }
      const {kind,shape}=owner
      const warp=B.n3(x*9,y*7,z*8)-.5, seam=fade(.032,.001,second-first)
      const u=x+.032*sin(y*11+z*5)+.014*warp
      const grain=B.n3(u*97,y*17,z*79)-.5, stroke=B.n3(32*u,8*y,27*z)-.5
      let light=.93+.093*n[1]+.18*stroke+.15*grain+.14*warp-.21*seam
      let c, emission=[0,0,0], roughness=.76
      let t=0, a=0, edge=0, ridge=0
      if(shape.local) {
        const p=shape.local([X,y,z])
        t=p.t
        a=abs(p.side)
        ridge=fade(.12,.012,a)
        edge=fade(.64,.98,a/max(.13,p.r))
        light+=.142*ridge-.16*edge+.1*Math.sign(X*p.side)-.14*seam+.17*(B.n3(a*12,t*3,z*6)-.5)
      }
      const shade=fade(-.42,.93,n[1]*.62+.52*t+.39*stroke+.22)
      if(kind==='leaf') {
        c=mix([13,43,38],[63,119,68],fade(.04,.68,t+.12*stroke))
        const vein=fade(.09,.012,abs(sin((t-a*.21)*16)))
        c=mix(c,[173,199,84],.48*ridge+.28*vein+.18*fade(.54,.66,t))
        c=mix(c,[155,42,46],fade(.53,.85,t+.108*a+.048*stroke))
        c=mix(c,[215,89,54],.51*ridge*fade(.57,.9,t))
      } else if(kind==='sac') {
        const glint=fade(.32,.09,hypot(n[0]-.43,n[1]-.77,abs(n[2])-.47))
        c=mix([75,24,117],[175,73,231],fade(-.55,.88,n[1]+.22*warp))
        c=mix(c,[251,209,255],glint)
        roughness=.20
        const glow=.48*fade(.001,.021,second-first)*fade(-.64,.83,n[1]+.34)
        emission=[208,107,255].map(channel=>glow*(channel/255)**2.2)
        light=.94+.12*n[1]-.26*seam+.13*warp
      } else if(kind==='throat'||kind==='tongue'||kind==='gum') {
        const cleft=fade(.015,.002,x)
        const inside=fade(.55,.621,z)*fade(.561,.612,y)
        const power=inside*(kind==='gum'?.03:kind==='tongue'?.26-.16*cleft:1)*fade(.145,.049,x)
        c=kind==='tongue'?mix([110,195,45],[29,90,32],cleft):mix([48,43,25],[108,202,27],power)
        c=mix([49,28,43],c,inside)
        emission=[.075*power,.55*power,.009*power]
        roughness=.38
      } else if(kind==='moss'||kind==='brow'||kind==='vine') {
        c=mix([32,48,37],kind==='brow'?[150,179,70]:[101,127,63],shade)
        if(kind==='vine') c=mix(c,[79,39,77],fade(.124,.331,X))
      } else if(kind==='plum'||kind==='socket'||kind==='diamond'||kind==='nose'||kind==='ear') {
        c=mix([32,18,33],kind==='diamond'?[107,74,79]:[82,47,81],shade)
        if(kind==='ear') c=mix([32,16,36],[105,49,82],fade(.83,.47,a)*fade(.84,.48,t))
        if(shape.local) light+=.25*ridge-.17*edge
        if(kind==='diamond') light-=.23*edge+.16
        roughness=.48
        if(kind==='nose') {
          const pit=hypot((x-.045)/.016,(y-.883-.45*(x-.045))/.009)
          c=mix(c,[19,9,19],fade(1.37,.64,pit))
        }
      } else if(kind==='ivory'||kind==='claw'||kind==='horn') {
        const tip=kind==='ivory'?shape.along(X,y,z):kind==='claw'?1-y*6:t
        c=mix([128,91,56],[248,229,188],fade(-.1,.68,tip))
        if(kind==='horn') c=mix([60,69,37],c,fade(.22,.78,tip))
        roughness=.44
      } else {
        c=mix([42,29,27],kind==='wood'?[115,88,64]:[93,68,54],shade)
        const fissure=fade(.68,.94,sin(127*u+84*z+12*y+7*stroke))
        light-=.16*fissure
        if(kind==='toe') light-=.23*seam
      }

      if(z>.628 && x<.209 && y>.882 && y<1.052) {
        const dx=(.78*(x-.113)-.626*(z-.739))/.062
        const dy=(y-.953-.03*dx)/.032
        const d=max(hypot(dx,dy),dy+.47)
        const pupil=hypot((dx+.09)/.172,(dy+.77*dx)/.82)
        const iris=fade(1.05,.82,d)*fade(.64,1.19,pupil)
        const glint=fade(.23,.09,hypot(dx*Math.sign(X)+.28,dy-.013))
        c=mix(c,[15,14,19],fade(1.57,1.03,d))
        if(d<1.05) {
          c=mix(c,mix([128,231,18],[246,255,76],fade(.54,-.71,dy)),iris)
          c=mix(c,[255,255,223],glint)
          emission=[.27*iris,.55*iris,.012*iris]
          roughness=.18
          light=1
        }
      }
      const color=c.map(v=>min(1,max(0,v*light/255))**2.2)
      return {color,roughness,metallic:0,emission,normal:n}
    }

    let mesh
    if(options) {
      const bounds={min:[-.576,-.043,-1.163],max:[.576,1.47,1.014]}, resolution=.0165
      const {sdf}=S.modelSource().field
      const field=solidField((x,y,z)=>max(-y,sdf(x,y,z)),bounds,resolution)
      const raw=connectedSurface(K.model.fromSdf(field,{bounds,resolution,method:'tetrahedra',maxCells:1200000}))
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(raw,{
        target:options.targetTriangles??14500,minNormal:.18,maxPairs:7600000})
      if(status!=='ok' || triangles.length!==(options.targetTriangles??14500)) throw new Error('Sporemaw reduction failed: '+status)
      mesh=K.model.fromSculpt(S,{name:'Sporemaw',fur:false,bounds,resolution,
        topology:{points,faces:triangles,closed:true}})
      // Taper the blunt sampled caps along their exit tangents after reduction.
      for(const {c,tangent} of tips) for(const p of mesh.points) {
        const dist=(p[0]-c[0])**2+(p[1]-c[1])**2+(p[2]-c[2])**2
        if(dist>.045**2) continue
        const t=fade(.045,.008,Math.sqrt(dist)), d=V.dot(V.sub(p,c),tangent)
        for(let i=0;i<3;i++) p[i]+=t*(.022*tangent[i]+.85*(c[i]+d*tangent[i]-p[i]))
      }
      // Relax compressed triangles between the leaves without rounding the soles.
      const neighbors=mesh.points.map(()=>new Set())
      for(const face of mesh.faces) for(const i of face) for(const j of face) if(i!==j) neighbors[i].add(j)
      mesh.points=mesh.points.map((p,i)=>{
        if(p[1]<.14) return p
        const mean=[0,0,0]
        for(const j of neighbors[i]) for(let k=0;k<3;k++) mean[k]+=mesh.points[j][k]/neighbors[i].size
        return mix(p,mean,.2)
      })
      const height=max(...mesh.points.map(p=>p[1]))
      const front=max(...mesh.points.map(p=>p[2])), rear=min(...mesh.points.map(p=>p[2]))
      mesh.points=mesh.points.map(([x,y,z])=>[x,y<.005?0:y*1.42/height,z*2.05/(front-rear)])
      mesh.sampleSurface=sampleSurface
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.71,-.08],dist:4.3,pitch:.1,yaw:.56}})
    for(const name in parts) parts[name].ids=tags[name]
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:period,pose}],weightZones})
    // Only part anchors belong to the actor. Parent and frame indices use the same order.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.some(i=>i<0)) throw new Error('Missing Sporemaw joint')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(model.joints.length!==9 || skin.some(row=>!row.length ||
      row.some(([i,w])=>i<0 || i>=9 || !Number.isFinite(w) || w<0)))
      throw new Error('Invalid Sporemaw skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'sporemaw',name:'Sporemaw',seed:73,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
