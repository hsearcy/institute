const {fade, mix, strokes} = require('./starter-finish')
const {abs, min, max, hypot, sin, cos, PI} = Math

// A tetrahedron can catch a single grid sample at an acute tip. Keep the trunk.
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
  if(size<.99*points.length) throw new Error('Detached Elderhorn part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

// One continuous incision, from the heartwood out to the lower point of the bezel.
const spiral=[[.004,.009],[.013,.021],[-.002,.033],[-.031,.01],[-.006,-.023],
  [.038,.005],[.045,.035],[.009,.068],[-.031,.059],[-.077,.01],
  [-.059,-.027],[-.007,-.072],[0,-.124]]
function runeDistance(x,y) {
  let d=1
  for(let i=1;i<spiral.length;i++) {
    const [a,b]=spiral[i-1], u=spiral[i][0]-a, v=spiral[i][1]-b
    const t=max(0,min(1,((x-a)*u+(y-b)*v)/(u*u+v*v)))
    d=min(d,hypot(x-a-u*t,y-b-v*t))
  }
  return d
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const V=K.V
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.71,0])
    joint('head',[0,1.236,.126],.093)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.301,1.072,0],.162)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.13,.652,0],.135)

    // Compensate for the inward shoulder roll in CreatureActor's walk cycle.
    const spread=y=>.077*fade(.994,.525,y)
    const stance=y=>-.034*fade(.69,.45,y)*fade(.125,.34,y)
    let group=0
    const tips=[]
    function region(tag,s=1,k=.018,forward=0) {
      const opts={tag,g:++group,k,res:.026}
      const offset=tag.startsWith('arm')?spread:tag.startsWith('leg')?stance:()=>0
      const mirror=([x,y,z])=>[s*(x+offset(y)),y,z+forward]
      const coat=(kind,extra)=>({r:[1,2,3,4],kind,...extra})
      const ball=(p,r,kind='oak')=>S.ball(mirror(p),r,coat(kind),opts)
      const tube=(path,r,end,kind='oak')=>S.tube(path.map(mirror),r,end,coat(kind),opts)

      // Fold the two faces around a raised spine. Retain enough stock at the
      // point for the grid, then draw it out after triangle reduction.
      function blade(kind,from,to,width,depth,peak=.34,normal=[0,0,1],bow=0) {
        const a=mirror(from), b=mirror(to), len=V.dist(a,b)
        const U=V.norm(V.sub(b,a)), L=V.norm(V.cross([s*normal[0],normal[1],normal[2]],U)), N=V.cross(U,L)
        const ax=[U,L,N], p=mix(a,b,.5)
        const span=t=>min(.58+.42*t/peak,1-.82*(t-peak)/(1-peak))
        const arch=t=>4*bow*t*(1-t)
        function distance(u,v,w) {
          const t=max(0,min(1,.5+u/len)), f=span(t)
          const x=abs(v)/width, z=abs(w-arch(t))/depth
          return max(abs(u)-len*.5,(max(x,z,.79*(x+z))-f)*min(depth,width))
        }
        function sample(res,emit) {
          const steps=Math.ceil(len/res)
          for(let i=0;i<=steps;i++) {
            const t=i/steps
            for(let j=0;j<12;j++) {
              const r=j*PI/6
              emit(len*(t-.5),width*span(t)*cos(r),arch(t)+depth*span(t)*sin(r))
            }
          }
        }
        const local=q=>[V.dot(V.sub(q,a),U)/len,V.dot(V.sub(q,a),L)/width]
        S.solid(p,hypot(len*.5,width,depth+abs(bow)),distance,sample,coat(kind,{local}),
          {...opts,ax,g:++group,k:0})
        tips.push({b,U,tag,kind})
      }

      // Octagonal wood bands with high points over the shin and knuckles.
      function cuff(center,rx,rz,h,angle,tilt=0) {
        const hem=(x,z)=>angle*(.48-abs(x)/rx)+tilt*x
        const radial=(x,z)=>max(abs(x),abs(z),.707*(abs(x)+abs(z)))
        function distance(x,y,z) {
          const v=abs(y-hem(x,z))/h, d=radial(x/rx,z/rz)
          return max((v-1)*h,(d+.078*v-1)*rx)
        }
        function sample(res,emit) {
          for(let i=0;i<40;i++) {
            const a=i*PI/20, r=1/radial(cos(a),sin(a))
            const x=rx*r*cos(a), z=rz*r*sin(a)
            for(const t of [-1,0,1]) emit(x,hem(x,z)+h*t,z)
          }
        }
        const line=([x,y,z])=>(y-center[1]-hem(s*x-center[0]-offset(center[1]),z-center[2]))/h
        S.solid(mirror(center),hypot(rx,rz,h+abs(angle)),distance,sample,coat('trim',{line}),
          {...opts,g:++group,ax:[[s,0,0],[0,1,0],[0,0,1]]})
      }
      return {ball,tube,blade,cuff}
    }

    const trunk=region('body',1,.044)
    trunk.ball([0,.684,-.013],[.206,.145,.143],'iron')
    trunk.ball([0,.846,-.004],[.143,.209,.119],'iron')
    trunk.ball([0,1.055,-.009],[.288,.214,.184])
    trunk.tube([[0,1.114,-.021],[0,1.261,.086]],.163,.097,'iron')
    trunk.cuff([0,.775,0],.17,.145,.037,-.068)
    trunk.blade('trim',[0,.863,.12],[0,.697,.179],.062,.041)
    trunk.blade('leaf',[0,.786,.102],[0,.32,.109],.076,.048,.38,[0,0,1],.045)
    trunk.blade('leaf',[0,.764,.159],[0,.516,.194],.082,.044)
    trunk.blade('leaf',[0,.76,-.12],[0,.247,-.136],.088,.047,.41,[0,0,-1],.048)
    trunk.blade('leaf',[0,.727,-.173],[0,.461,-.204],.094,.043)
    trunk.blade('oak',[0,1.22,-.114],[0,.89,-.173],.154,.078,.35,[0,0,-1],.039)
    trunk.blade('moss',[0,1.249,-.143],[0,1.026,-.262],.074,.056,.42,[0,0,-1],.03)

    // A projecting four-sided keystone with a flat face for the spiral.
    const jewel=trunk.ball([0,1.065,.211],[.148,.179,.094],'bezel')
    jewel.sd=(x,y,z)=>{
      const h=y-1.065, r=abs(x)+(h>0?1.18:-.77)*h
      return max((r-.146)*.7,.138-z,z-.31+.134*r+max(0,r-.112)*.88)
    }

    const helm=region('head',1,.012,.054)
    helm.ball([0,1.328,.126],[.11,.122,.117],'mask')
    helm.blade('oak',[0,1.358,.131],[0,1.213,.252],.094,.054,.28)
    helm.blade('trim',[0,1.344,.224],[0,1.221,.262],.033,.032,.22)
    helm.blade('oak',[0,1.357,.142],[0,1.516,.101],.048,.047)
    helm.blade('trim',[0,1.335,.215],[0,1.456,.172],.036,.033)
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side
      const face=region('head',s,.009,.054)
      face.blade('iron',[.04,1.307,.107],[.166,1.36,.051],.047,.042)
      face.blade('oak',[.072,1.328,.146],[.059,1.227,.158],.043,.048)
      face.blade('trim',[.008,1.338,.239],[.131,1.428,.155],.037,.036,.4)
      face.blade('oak',[.019,1.383,.188],[.083,1.48,.132],.034,.035)
      face.blade('oak',[.034,1.284,.214],[.127,1.349,.136],.025,.026)

      // The main beam hooks back inward. The second fork grows toward the viewer.
      const crown=region('head',s,.012)
      const beam=[[.057,1.383,.182],[.137,1.434,.105],[.238,1.451,.02],
        [.319,1.534,-.055],[.35,1.626,-.119],[.307,1.683,-.159],[.222,1.714,-.189]]
      crown.tube(beam,.043,.019,'branch')
      crown.tube([[.247,1.466,.001],[.352,1.436,-.002],[.423,1.464,.02]],.031,.02,'branch')
      crown.tube([[.313,1.531,-.054],[.407,1.528,-.031],[.421,1.607,-.031]],.031,.02,'branch')
      crown.tube([[.136,1.431,.105],[.19,1.492,.143],[.186,1.551,.169],[.143,1.591,.158]],.032,.019,'branch')
      crown.tube([[.186,1.533,.161],[.237,1.568,.18]],.026,.019,'branch')
      crown.blade('branch',[.318,1.536,-.057],[.277,1.637,-.084],.03,.029)
      crown.blade('oak',[.248,1.45,0],[.219,1.39,-.024],.046,.037)
      for(const [base,tip,w] of [
        [[.227,1.701,-.183],[.18,1.84,-.201],.037],
        [[.227,1.708,-.184],[.086,1.757,-.141],.032],
        [[.302,1.677,-.149],[.279,1.761,-.128],.024],
        [[.418,1.588,-.031],[.402,1.727,-.025],.037],
        [[.404,1.532,-.031],[.53,1.651,-.003],.04],
        [[.398,1.451,.016],[.529,1.505,.066],.039],
        [[.346,1.44,0],[.437,1.374,.012],.029],
        [[.31,1.558,-.083],[.255,1.628,-.141],.028],
        [[.149,1.582,.161],[.148,1.65,.181],.026],
        [[.149,1.578,.155],[.071,1.626,.131],.026],
        [[.224,1.555,.177],[.242,1.657,.227],.029]
      ]) crown.blade('bud',base,tip,w,.029,.46,[.22,0,1],.009)

      const chest=region('body',s,.016)
      chest.tube([[.07,1.141,.003],[.295,1.094,-.008]],.126,.132)
      chest.ball([.137,1.092,.092],[.162,.128,.098])
      chest.blade('oak',[.228,1.153,.078],[.031,.932,.157],.116,.065,.29)
      chest.blade('trim',[.008,1.156,.208],[.191,1.243,.087],.029,.034)
      chest.blade('trim',[.04,.952,.183],[.263,1.069,.137],.031,.032)
      for(const i of [0,1]) {
        chest.blade('oak',[.14,.99-.092*i,.04],[.014,.832-.059*i,.139],.066,.046)
        chest.blade('oak',[.226,1.11-.112*i,-.087],[.02,.927-.096*i,-.177],.083,.052)
      }
      chest.blade('moss',[.068,1.222,-.104],[.102,1.073,-.239],.073,.049,.51,[0,0,-1],.034)
      chest.blade('moss',[.108,1.211,-.094],[.193,1.119,-.18],.055,.045,.46,[0,0,-1],.037)
      for(const d of [1,-1]) {
        const n=[.46,0,d]
        chest.blade('leaf',[.061,.746,.112*d],[.135,.472,.148*d],.069,.042,.34,n,.037)
        chest.blade('leaf',[.11,.755,.072*d],[.256,.553,.106*d],.071,.046,.35,n,.051)
        chest.blade('leaf',[.113,.76,.058*d],[.26,.669,.088*d],.061,.039,.41,n,.031)
        chest.blade('oak',[.139,.686,.044*d],[.263,.501,.048*d],.071,.056)
      }

      // Oak shoulder shells, arched rims and two tiers of hanging foliage.
      const pauldron=region(arm,s,.012)
      pauldron.ball([.341,1.105,-.008],[.189,.171,.19])
      pauldron.ball([.36,1.05,0],[.17,.139,.163],'iron')
      for(const d of [1,-1]) {
        const n=[.18,0,d]
        pauldron.blade('oak',[.228,1.121,.134*d],[.502,.96,.121*d],.098,.06,.35,n,.046)
        pauldron.blade('trim',[.249,1.077,.163*d],[.501,.964,.13*d],.036,.036,.3,n,.033)
        pauldron.blade('oak',[.172,1.076,.172*d],[.293,1.349,.025*d],.084,.057,.54,n,.053)
        pauldron.blade('trim',[.186,1.091,.213*d],[.292,1.336,.047*d],.022,.027,.58,n,.04)
        pauldron.blade('moss',[.132,1.204,.06*d],[.188,1.116,.18*d],.048,.042)
        pauldron.blade('moss',[.289,1.24,.072*d],[.325,.975,.229*d],.058,.043,.42,n,.078)
        pauldron.blade('moss',[.333,1.236,.069*d],[.438,1.056,.202*d],.065,.049,.38,n,.069)
        pauldron.blade('moss',[.387,1.203,.065*d],[.54,1.007,.141*d],.06,.042,.4,n,.054)
        pauldron.blade('moss',[.282,1.26,.033*d],[.397,1.134,.221*d],.059,.047,.52,n,.048)
        pauldron.blade('moss',[.325,1.253,.026*d],[.504,1.119,.164*d],.064,.044,.49,n,.046)
        pauldron.blade('moss',[.407,1.184,.046*d],[.598,.959,.078*d],.067,.048,.45,[1,0,d*.45],.064)
      }
      pauldron.blade('moss',[.385,1.204,0],[.607,1.045,0],.103,.064,.48,[1,0,0],.057)
      pauldron.blade('moss',[.316,1.254,0],[.567,1.135,.02],.104,.054,.46,[1,0,0],.049)
      pauldron.blade('moss',[.462,1.19,.012],[.587,.937,-.008],.068,.049,.44,[1,0,0],.054)

      const upper=region(arm,s,.021)
      upper.tube([[.347,1.078,0],[.449,.842,-.05]],.118,.088,'iron')
      upper.tube([[.368,.992,.061],[.439,.889,.044]],.085,.065,'iron')
      upper.blade('oak',[.391,.911,.079],[.337,1.052,.134],.068,.054)
      const fist=region(arm,s,.009)
      fist.tube([[.451,.854,-.045],[.505,.725,.036],[.526,.625,.117]],.128,.119,'iron')
      fist.cuff([.456,.847,-.033],.159,.167,.035,.092,.11)
      fist.cuff([.522,.624,.094],.154,.181,.033,.076,-.13)
      fist.blade('iron',[.516,.598,.212],[.469,.87,.114],.099,.046,.56)
      fist.blade('trim',[.457,.825,.108],[.486,.987,.137],.066,.049)
      fist.blade('trim',[.567,.735,.026],[.714,.831,.018],.062,.061)
      fist.blade('trim',[.597,.606,.118],[.698,.681,.14],.049,.052)
      fist.blade('trim',[.489,.627,.224],[.522,.728,.321],.05,.053)
      fist.ball([.519,.535,.153],[.125,.127,.128],'iron')
      for(let i=-1;i<=1;i++) {
        const x=.534+.071*i, y=.495+.019*abs(i)+.009*i, z=.25-.025*i
        const finger=region(arm,s,.005)
        finger.tube([[x,y+.033,z],[x-.02,y-.037,z-.018],[x-.046,y-.038,z-.071]],.047,.041,'knuckle')
        const knuckle=finger.ball([x,y+.021,z],[.043,.048,.052],'knuckle')
        knuckle.sd=(X,Y,Z)=>{
          const a=abs(s*X-x-spread(y+.021)-.28*(Y-y)), b=abs(Y-y-.02), c=abs(Z-z)
          return max(a-.038,b-.044,c-.051,.58*(a+b+c)-.059)
        }
      }
      fist.tube([[.432,.567,.167],[.422,.555,.254],[.449,.541,.302]],.062,.048,'knuckle')

      const thigh=region(leg,s,.018)
      thigh.tube([[.125,.662,0],[.209,.408,.046]],.124,.099,'iron')
      thigh.ball([.167,.519,.039],[.095,.152,.107],'iron')
      thigh.blade('oak',[.21,.419,.102],[.114,.628,.119],.069,.06)
      const boot=region(leg,s,.014)
      boot.tube([[.211,.403,.038],[.244,.221,-.049],[.273,.105,0]],.109,.106,'iron')
      boot.blade('oak',[.262,.095,.079],[.223,.429,.131],.092,.064,.64)
      boot.cuff([.215,.366,.022],.126,.148,.033,-.071,.108)
      boot.blade('trim',[.218,.314,.135],[.208,.536,.139],.081,.058,.51)
      boot.blade('oak',[.232,.258,.094],[.328,.47,.063],.062,.062,.56)
      boot.ball([.281,.055,.035],[.153,.12,.168],'iron')
      boot.cuff([.267,.149,.011],.151,.168,.031,.063,.04)
      for(const d of [1,-1]) {
        boot.blade('moss',[.284,.247,.021*d],[.407,.109,.136*d],.047,.042,.41,[.6,0,d],.037)
        boot.blade('moss',[.313,.248,0],[.4,.125,.054*d],.055,.043,.42,[1,0,.3*d],.029)
        boot.blade('moss',[.25,.393,.006*d],[.336,.305,.102*d],.045,.04)
      }
      for(let i=-1;i<=1;i++) {
        const x=.28+.093*i, z=.169-.025*abs(i)-.018*i
        const toe=region(leg,s,.004)
        toe.ball([x,.05,z-.016],[.062,.081,.089],'iron')
        toe.blade('claw',[x,.083,z-.022],[x+.022*i+.018,.003,z+.112],.056,.068,.37,[0,1,0])
      }
    }

    let mesh,field
    if(options) {
      field=S.modelSource().field
      const resolution=.023, bounds={min:[-.828,-.092,-.322],max:[.828,1.909,.414]}
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        // Cut the soles before reduction to keep the ground faces oriented down.
        const d=max(field.sdf(x,y,z),.004-y)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra'}))
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??15000,minNormal:.18,maxPairs:5400000})
      if(status!=='ok') throw new Error('Elderhorn reduction failed: '+status)
      const topology={points:points.map(p=>p.slice()),faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Elderhorn',fur:false,bounds,resolution,topology})
      for(const {b,U,tag,kind} of tips) {
        const foliage=['moss','bud','leaf'].includes(kind)
        const radius=foliage ? .052 : .044
        mesh.points.forEach((p,j)=>{
          if(mesh.partTags[j]!==tag) return
          const t=fade(radius,.005,V.dist(p,b))
          if(!t) return
          const h=V.dot(U,V.sub(p,b))
          for(let i=0;i<3;i++)
            p[i]+=t*(U[i]*(foliage ? .023 : .015)+.48*(b[i]+h*U[i]-p[i]))
        })
      }
      // Relax the sole in its own plane so narrow triangles between claws
      // keep their winding when the bottom is flattened.
      const soles=new Map()
      mesh.points.forEach((p,i)=>{
        if(p[1]<.008) soles.set(i,new Set())
      })
      for(const f of mesh.faces)
        for(const i of f) if(soles.has(i))
          for(const j of f) if(i!==j) soles.get(i).add(j)
      for(let pass=0;pass<3;pass++) {
        for(const [i,neighbors] of soles) {
          const p=mesh.points[i]
          for(const axis of [0,2]) {
            let sum=0
            for(const j of neighbors) sum+=mesh.points[j][axis]
            p[axis]+=.35*(sum/neighbors.size-p[axis])
          }
        }
      }
      for(const p of mesh.points) p[1]=max(0,p[1]-.008*fade(.08,.008,p[1]))
      mesh.sampleSurface=sampleSurface
    }

    function sampleSurface(p,n) {
      const [X,y,z]=p, x=abs(X), {material,tag,distance}=field.surfaceAt(X,y,z)
      const {kind,local,line}=material
      const warp=B.n3(7*X,6*y,8*z)-.5
      const u=x+.024*sin(14*y+7*z)+warp*.024
      const w=z+.024*cos(15*y+x*9)
      const brush=strokes(B,u,y,w)+.06*warp
      const grain=B.n3(87*u,14*y,67*w)-.5
      const bark=B.n3(u*24,4*y,18*w)+brush
      const groove=fade(.8,1,cos(137*u+38*w+warp*3))
      const occlusion=field.sdf(X+.071*n[0],y+.071*n[1],z+.071*n[2])-distance
      let shade=1-.38*fade(.065,.004,occlusion)
      let roughness=.79, emission=[0,0,0]
      const value=.35+.36*n[1]+.23*n[2]+.48*(bark-.45)
      const [t,v]=local?local(p):[0,0]
      const ridge=local?fade(.16,.02,abs(v)):0
      let c=mix([53,30,22],[145,91,54],fade(-.27,1.02,value))
      if(['bud','moss','leaf'].includes(kind)) {
        const bright=kind==='bud', skirt=kind==='leaf'
        const light=fade(-.23,1.06,.17+.43*t+.43*n[1]+.19*n[2]+brush+.12*warp+.13*Math.sign(v))
        const vein=fade(.88,1,cos(26*(t-.31*abs(v))))*fade(.02,.26,abs(v))
        c=mix(bright?[24,103,40]:[25,56,20],bright?[206,240,46]:[148,179,38],light)
        c=mix(c,[215,231,85],.46*ridge+(skirt ? .24 : .1)*vein)
        shade*=1-.24*fade(.71,1,abs(v))
        if(bright) emission=[.046*light,.097*light,.005]
        roughness=.68
      } else {
        if(kind==='iron'||kind==='knuckle'||kind==='mask')
          c=mix([35,23,25],[102,72,56],fade(-.4,1,value))
        if(kind==='branch') {
          const grainLine=y-.46*x-.024*sin(22*x+7*z)+.012*warp
          shade*=1-.18*fade(.81,1,cos(146*grainLine))
          c=mix([52,31,22],[148,99,58],fade(-.4,1,value+.03))
        }
        if(kind==='trim'||kind==='claw') {
          c=mix([116,75,46],[218,170,110],fade(-.4,1,value+.09))
          if(line) {
            const d=line(p)
            c=mix(c,[254,215,159],.45*fade(.49,.83,d))
            shade*=1-.31*fade(-.57,-.94,d)
          }
          roughness=.56
        }
        if(kind==='knuckle') {
          const finger=(x-spread(y)-.534+.28*(.495-y))/.071
          const seam=abs(finger-Math.round(finger))
          shade*=1-.61*fade(.29,.48,seam)*fade(.21,.255,z)
          shade*=1-.44*fade(.011,.002,abs(y-.473-.23*(x-.534)))
        }
        if(tag==='body' && kind==='oak' && y>.78 && y<1.14) {
          const lip=y-.85-.69*x
          const band=abs(lip-.105*Math.round(lip/.105))
          shade*=1-.43*fade(.022,.002,band)+.23*fade(.01,.001,abs(band-.025))
        }
        if(kind==='iron' && tag.startsWith('arm') && y>.58 && y<.89) {
          const flutes=cos(9*Math.atan2(x-spread(y)-.493+.19*(y-.735),z-.036))
          shade*=1+.16*flutes-.22*fade(-.72,-.98,flutes)
        }
        shade*=1+.19*ridge-.116*groove+.089*grain
      }

      // The eye slit crosses the mask and the underside of the swept brow.
      if(tag==='head' && z>.201 && x<.133 && y<1.41) {
        const q=x+.33*(.282-z)
        const h=y-1.319-.61*(q-.054)
        const orbit=hypot((q-.055)/.036,h/.014)
        const socket=fade(2.19,1.24,orbit)
        const glow=fade(1.15,.68,orbit)
        c=mix(c,[15,12,16],socket)
        c=mix(c,[18,131,39],.69*fade(1.72,.88,orbit))
        c=mix(c,mix([65,255,58],[213,255,157],fade(.94,.24,orbit)),glow)
        shade+=.49*glow
        emission=[glow*.076,glow*.28,glow*.031]
      }
      if(z>.193 && y>.868 && y<1.191 && x<.152 && tag==='body') {
        const h=y-1.065, r=x+max(1.18*h,-.77*h)
        const d=runeDistance(X,h)
        const edge=fade(.148,.139,r), inset=fade(.112,.102,r)
        const frame=mix([102,60,31],[208,169,109],fade(-.17,.8,n[1]+.24+.21*Math.sign(X)))
        c=mix(c,frame,edge)
        c=mix(c,[60,39,22],fade(.012,.003,abs(r-.11)))
        c=mix(c,mix([14,36,20],[43,133,25],fade(.032,.008,d)),inset)
        const glow=fade(.013,.0065,d)*inset
        c=mix(c,[156,255,99],glow)
        emission=[.075*glow,.28*glow+.016*inset,.029*glow]
        shade+=.36*glow
        roughness=.42
      }
      if(kind==='claw') shade*=.66+.24*fade(.24,.04,abs(v))
      if(kind==='trim' && local && tag.startsWith('leg')) shade*=.74+.24*fade(.4,0,abs(v))
      const light=.785*shade*(1+brush+.052*grain)
      return {color:c.map(a=>min(1,max(0,a*light/255))**2.2),normal:n,
        roughness:roughness+.071*grain,metallic:0,emission}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.91,0],dist:4.2,pitch:.11,yaw:.39}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3.6
      pup.pose.head={rot:[1.7*sin(a),3.6*cos(a),.9*sin(a)]}
      for(const s of [1,-1])
        pup.pose[s>0?'armL':'armR']={rot:[s*2.3*sin(a),0,s*1.8*cos(a)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3.6,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Discard cell joints in the bind pose, clip and vertex indices together.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    // Prevent diffusion through the neck from flexing the rigid crown.
    const head=puppet.order.indexOf('head')
    mesh.points.forEach((p,i)=>{
      if(p[1]>1.36 || (mesh.partTags[i]==='head' && p[1]>1.292)) skin[i]=[[head,1]]
    })
    if(model.joints.length!==6 || skin.some(row=>!row.length ||
        abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6 ||
        row.some(([i,w])=>i<0 || i>=6 || w<0 || !Number.isFinite(w))))
      throw new Error('Incomplete Elderhorn skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'elderhorn',name:'Elderhorn',seed:73,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
