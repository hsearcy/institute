const { fade, mix, strokes } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI } = Math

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
  if(size<points.length*.99) throw new Error('Disconnected Rendmane part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

// Signed edge distance gives the painted markings a fine dark edge.
function marking(path) {
  return (x,y)=>{
    let inside=false, d=Infinity
    for(let i=0,j=path.length-1;i<path.length;j=i++) {
      const [a,b]=path[j], [c,e]=path[i], u=c-a, v=e-b
      if((b>y)!==(e>y) && x<a+(y-b)*u/v) inside=!inside
      const t=max(0,min(1,((x-a)*u+(y-b)*v)/(u*u+v*v)))
      d=min(d,hypot(x-a-u*t,y-b-v*t))
    }
    return inside?d:-d
  }
}
const scar=marking([[.002,1.074],[.139,1.233],[.116,1.167],[.216,1.229],
  [.137,1.136],[.181,1.142],[.025,.984],[.103,1.111],[.072,1.106]])
const cheek=marking([[.087,1.339],[.155,1.401],[.126,1.396],[.229,1.462],
  [.18,1.412],[.206,1.418]])
// Project the shoulder flash around each deltoid, front to back.
const shoulder=marking([[.153,1.254],[.322,1.2],[.295,1.257],[.44,1.167],
  [.426,1.211],[.575,1.078],[.474,1.123],[.487,1.064],[.355,1.186],
  [.38,1.119],[.25,1.191]])
const crack=marking([[-.153,.805],[-.056,.875],[.011,.793],[.107,.93],[.151,.906],
  [.016,.707],[-.041,.799],[-.128,.757]])

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const V=K.V, front=[0,0,1], back=[0,0,-1], up=[0,1,0]
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[], tips=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.694,0])
    joint('head',[0,1.287,.084],.178)
    joint('tail',[0,.678,-.122],.131)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.322,1.144,.004],.17)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.119,.645,0],.135)

    let group=0
    const coat=(kind,local)=>({r:[1,2,3,4],kind,local})
    function region(tag,s=1,k=.026) {
      const mirror=([x,y,z])=>{
        if(tag.startsWith('leg')) x-=.032*fade(.64,.24,y)
        if(tag.startsWith('arm')) x+=.025+.03*fade(1.15,.72,y)
        return [s*x,y,z]
      }
      const direction=([x,y,z])=>[s*x,y,z]
      const opts={tag,g:++group,k,res:.029}
      const ball=(p,r,kind)=>S.ball(mirror(p),r,coat(kind),opts)
      const tube=(path,r,end,kind)=>S.tube(path.map(mirror),r,end,coat(kind),opts)

      // Bow each lock away from the layer below. A raised central ridge
      // breaks the highlight along the full length of the diamond section.
      function spike(kind,start,end,w,h,normal=front,bow=.024) {
        const a=mirror(start), b=mirror(end), len=V.dist(a,b)
        const U=V.norm(V.sub(b,a)), L=V.norm(V.cross(direction(normal),U)), N=V.cross(U,L)
        const arch=t=>4*bow*t*(1-t)
        const span=t=>.112+(.64+1.81*t)*(1-t)
        function distance(u,v,z) {
          const t=max(0,min(1,.5+u/len)), x=abs(v)/w, y=abs(z-arch(t))/h
          return max(abs(u)-len/2,(max(x+.27*y,y+.53*x,.81*(x+y))-span(t))*min(w,h))
        }
        function sample(res,emit) {
          const steps=Math.ceil(len/res)
          for(let i=0;i<=steps;i++) {
            const t=i/steps
            for(let j=0;j<14;j++) {
              const r=j*PI/7
              emit(len*(t-.5),w*span(t)*cos(r),arch(t)+h*span(t)*sin(r))
            }
          }
        }
        const local=p=>[V.dot(V.sub(p,a),U)/len,V.dot(V.sub(p,a),L)/w]
        S.solid(mix(a,b,.5),hypot(len*.5,w,h+abs(bow)),distance,sample,coat(kind,local),
          {...opts,ax:[U,L,N],g:++group,k:0})
        const reach=min(.043,len*.14)
        tips.push({b,U:V.norm(V.sub(U,V.mul(N,2.1*bow/len))),tag,reach})
      }

      // Three offset, hooked blades. The teeth are cut into the inner edge
      // only. The paint follows the same curved cross sections as the mesh.
      function saber(x,y,z,len) {
        const base=[x,y,z], center=mirror([x,y-len/2,z])
        x=abs(center[0])
        function section(t) {
          const bend=sin(PI*t)
          return [x+.058*bend+.009*t,z+.078*bend-.032*t**4]
        }
        function profile(t) {
          const width=1-.81*t*t
          const tooth=max(0,1-abs((t-.19)*6-Math.round((t-.19)*6))*2)*fade(.73,.54,t)*fade(.03,.18,t)
          return [.039*width,.069*width,.052*tooth]
        }
        function local([X,Y,Z]) {
          const t=max(0,min(1,(y-Y)/len)), [cx,cz]=section(t)
          const dx=s*X-cx,dz=Z-cz
          return [t,.8*dx-.6*dz,.6*dx+.8*dz]
        }
        function distance(a,b,c) {
          const [t,u,v]=local([a+center[0],b+center[1],c+center[2]])
          const [w,h,tooth]=profile(t)
          const p=abs(u)/w, q=abs(v)/(v<0?h+tooth:h)
          return max(abs(b)-len/2,w*(max(p+.32*q,q+.55*p,.81*(p+q))-1))
        }
        function sample(res,emit) {
          const steps=Math.ceil(len/res)
          for(let i=0;i<=steps;i++) {
            const t=i/steps,[cx,cz]=section(t),[w,h,tooth]=profile(t)
            for(let j=0;j<14;j++) {
              const u=w*cos(j*PI/7), v=(j>7?h+tooth:h)*sin(j*PI/7)
              emit(s*(cx-x+.8*u+.6*v),len*(.5-t),cz-z-.6*u+.8*v)
            }
          }
        }
        tube([[base[0]-.014,y+.089,z-.034],base],.061,.05,'knuckle')
        S.solid(center,len/2+.15,distance,sample,coat('saber',local),{...opts,g:++group,k:0})
        const [tx,tz]=section(1)
        tips.push({b:direction([tx,y-len,tz]),U:V.norm(direction([-.17,-len,-.37])),tag,reach:.038})
      }
      return {ball,tube,spike,saber}
    }

    const trunk=region('body',1,.048)
    trunk.ball([0,.689,0],[.188,.155,.149])
    trunk.ball([0,.888,-.004],[.163,.231,.136])
    trunk.ball([0,1.095,0],[.265,.224,.182])
    trunk.tube([[0,1.187,0],[0,1.341,.102]],.18,.142,'silver')
    trunk.spike('silver',[0,.76,.09],[0,.412,.126],.107,.079)
    trunk.spike('silver',[0,.859,.105],[0,.539,.168],.095,.057)

    const skull=region('head',1,.02)
    skull.ball([0,1.438,.154],[.178,.164,.17],'face')
    skull.tube([[0,1.41,.222],[0,1.352,.358]],.121,.058,'face')
    skull.ball([0,1.319,.315],[.077,.046,.077],'jaw')
    region('head').ball([0,1.368,.415],[.043,.029,.027],'nose')

    // The high crown follows the head. The lower mane stays on the spine.
    const crown=region('head')
    crown.ball([0,1.462,.01],[.222,.157,.21],'mane')
    crown.spike('crest',[0,1.449,.281],[0,1.695,.222],.072,.061,front,.018)
    crown.spike('crest',[0,1.506,.153],[0,1.73,.012],.099,.091,up,.01)
    crown.spike('crest',[0,1.514,.023],[0,1.722,-.278],.1,.079,up,.002)
    crown.spike('mane',[0,1.474,-.072],[0,1.611,-.493],.134,.081,up,.047)
    const spine=region('body')
    spine.ball([0,1.25,-.12],[.241,.28,.173],'mane')
    for(const [y,z,toY,toZ,w] of [
      [1.533,-.148,1.392,-.487,.137],[1.388,-.202,1.206,-.461,.137],
      [1.236,-.182,1.02,-.392,.125],[1.086,-.141,.88,-.278,.098],
      [.941,-.106,.759,-.211,.076]
    ]) {
      const layer=y>1.5?crown:spine
      layer.spike('mane',[0,y,z],[0,toY,toZ],w,w*.85,back,.024)
      layer.spike('crest',[0,y+.045,z-.064],[0,toY+.026,toZ-.042],w*.65,w*.67,back,.037)
    }

    const tail=region('tail')
    tail.tube([[0,.684,-.103],[0,.558,-.283],[0,.397,-.484],[0,.35,-.623]],.094,.159,'plume')
    tail.spike('plume',[0,.406,-.46],[0,.122,-.753],.148,.124,back,.045)
    tail.spike('mane',[0,.395,-.544],[0,.578,-.807],.163,.11,up,.036)
    tail.spike('crest',[0,.513,-.338],[0,.61,-.605],.107,.091,up,.016)
    tail.spike('crest',[0,.589,-.23],[0,.681,-.456],.093,.076,up,.014)

    for(const s of [1,-1]) {
      const side=s>0?'L':'R',arm='arm'+side,leg='leg'+side
      const pec=region('body',s,.015)
      pec.tube([[.083,1.091,.136],[.187,1.143,.079]],.1,.091,'silver')
      pec.tube([[.091,1.194,.047],[.314,1.162,-.018]],.109,.1,'mantle')
      for(let i=0;i<3;i++) {
        const y=.967-i*.081
        region('body',s).tube([[.031,y,.119],[.088-i*.011,y+.046,.083]],.058,.06,'silver')
      }
      pec.spike('silver',[.207,1.093,.065],[.069,.905,.127],.079,.058)
      pec.spike('silver',[.15,.987,.064],[.053,.825,.117],.066,.052)
      pec.spike('mane',[.115,.765,-.027],[.251,.679,-.091],.071,.059,up)

      const face=region('head',s,.01)
      face.ball([.076,1.417,.238],[.092,.086,.084],'face')
      face.ball([.041,1.346,.362],[.047,.041,.058],'face')
      face.spike('fang',[.057,1.351,.392],[.05,1.255,.39],.022,.021,front,.006)
      face.tube([[.018,1.436,.317],[.091,1.498,.266]],.023,.04,'brow')
      face.spike('brow',[.041,1.452,.289],[.168,1.552,.213],.051,.043,front,.011)
      face.spike('ear',[.107,1.48,.165],[.19,1.571,.14],.073,.046,front,.013)
      face.spike('face',[.091,1.432,.212],[.237,1.486,.142],.052,.052)
      face.spike('face',[.097,1.411,.225],[.263,1.354,.132],.055,.055,front,.04)
      face.spike('face',[.087,1.392,.212],[.203,1.275,.155],.054,.046,front,.036)
      face.spike('mane',[.054,1.484,.205],[.13,1.668,.102],.07,.058)
      face.spike('mane',[.089,1.493,.112],[.247,1.643,.004],.081,.064,up,.018)
      face.spike('crest',[.137,1.48,.06],[.321,1.586,-.074],.076,.063,up,-.019)
      face.spike('mane',[.135,1.448,.092],[.335,1.447,-.028],.088,.055,up,.02)
      face.spike('crest',[.143,1.421,-.074],[.428,1.404,-.18],.096,.072,up,.035)
      face.spike('mane',[.123,1.39,.015],[.438,1.255,-.098],.101,.081,up,.054)
      face.spike('mane',[.144,1.381,.05],[.222,1.168,.112],.07,.061,front,.029)
      const ruff=region('body',s)
      for(const [y,x,z] of [[1.425,.295,-.484],[1.299,.262,-.447],[1.158,.177,-.346],[1.024,.125,-.27]]) {
        ruff.spike('mane',[.092,y,-.138],[x,y-.17,z],.113,.107,[1,0,-1],.046)
      }
      ruff.spike('mane',[.176,1.307,-.103],[.319,1.119,-.303],.105,.097,[1,0,-1],.052)
      const fan=region('tail',s)
      fan.spike('mane',[.041,.531,-.312],[.183,.479,-.532],.092,.087,up,.025)
      fan.spike('plume',[.047,.45,-.449],[.184,.229,-.629],.106,.095,[1,0,0],.023)
      fan.spike('plume',[.063,.381,-.524],[.156,.32,-.81],.09,.092,[1,0,0],.02)
      fan.spike('plume',[.031,.478,-.347],[.123,.185,-.412],.075,.083,front,.028)

      // The actor rolls each arm inward by .22 radians at rest.
      const upper=region(arm,s,.034)
      upper.ball([.311,1.152,.013],[.15,.139,.151],'shoulder')
      upper.tube([[.327,1.13,.005],[.435,.925,-.073]],.116,.088,'arm')
      upper.tube([[.345,1.081,.053],[.409,.986,.039]],.091,.082,'muscle')
      upper.spike('shoulder',[.271,1.198,.015],[.443,1.113,.016],.124,.103,up,.015)
      upper.spike('arm',[.416,.95,-.055],[.493,1.039,-.135],.07,.064,[1,0,0])
      const cuff=region(arm,s,.019)
      cuff.tube([[.445,.922,-.067],[.522,.781,.049],[.576,.666,.138]],.088,.126,'armor')
      cuff.ball([.586,.661,.151],[.132,.114,.127],'palm')
      // Staggered plates, a long elbow spur and a second pointed wrist rim.
      cuff.spike('plate',[.55,.71,.043],[.536,1.057,-.186],.123,.103,[1,0,0],.04)
      cuff.spike('plate',[.493,.744,.09],[.396,1.002,.029],.098,.084,front,.031)
      cuff.spike('plate',[.546,.74,.123],[.544,1.016,.065],.097,.08,front,.048)
      cuff.spike('plate',[.561,.737,.026],[.667,.98,-.155],.092,.079,[1,0,0],.027)
      cuff.spike('plate',[.499,.751,.04],[.406,.863,-.129],.089,.08,back)
      cuff.spike('plate',[.505,.861,.085],[.589,.643,.275],.132,.073,front,.057)
      cuff.spike('plate',[.56,.842,.05],[.715,.63,.158],.113,.072,[1,0,0],.048)
      cuff.spike('plate',[.518,.84,-.028],[.548,.638,.017],.112,.082,back,.041)
      for(const i of [-1,0,1]) {
        region(arm,s,.006).saber(.602+.088*i,.591-.025*i,.196-.068*i,.37-.058*abs(i))
      }

      const thigh=region(leg,s,.035)
      thigh.tube([[.137,.643,0],[.226,.388,.087]],.132,.1,'haunch')
      thigh.ball([.201,.505,.047],[.111,.157,.128],'haunch')
      thigh.spike('skirt',[.082,.731,.067],[.107,.489,.174],.076,.066,front,.017)
      thigh.spike('skirt',[.107,.713,.062],[.244,.441,.155],.083,.078,front,.024)
      thigh.spike('skirt',[.128,.718,.017],[.332,.482,.046],.084,.074,[1,0,0],.026)
      thigh.spike('skirt',[.115,.694,-.048],[.291,.521,-.096],.088,.082,back)
      thigh.spike('skirt',[.107,.684,-.082],[.172,.474,-.144],.084,.068,back)
      thigh.spike('haunch',[.168,.545,.108],[.254,.354,.172],.076,.052,front,.018)
      const shin=region(leg,s,.019)
      shin.tube([[.222,.379,.08],[.255,.214,-.089]],.099,.076,'boot')
      shin.tube([[.252,.215,-.092],[.306,.084,.007]],.069,.089,'boot')
      shin.spike('boot',[.23,.316,-.016],[.265,.218,-.181],.076,.057,up)
      shin.ball([.303,.073,.048],[.136,.091,.136],'boot')
      for(const i of [-1,0,1]) {
        const x=.31+.091*i,z=.148-.024*abs(i)-.019*i
        const toe=region(leg,s,.006)
        toe.ball([x,.059,z],[.056,.075,.079],'boot')
        toe.spike('toe',[x,.056,z+.024],[x+.031+.011*i,.012,z+.137],.047,.046,up,.004)
      }
    }

    let mesh, field
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.89,-.05,-.91],max:[.89,1.82,.51]}, resolution=.016
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(.012-y,field.sdf(x,y,z))
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1250000}))
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??15000,minNormal:.18,maxPairs:8000000})
      if(status!=='ok') throw new Error('Rendmane reduction failed: '+status)
      const topology={points:points.map(p=>p.slice()),faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Rendmane',fur:false,bounds,resolution,topology})
      // Pull the tips into points after tetrahedral sampling and reduction.
      for(const {b,U,tag,reach} of tips) {
        mesh.points.forEach((p,j)=>{
          if(mesh.partTags[j]!==tag) return
          const a=fade(reach*1.94,.008,V.dist(p,b))
          if(!a) return
          const along=V.dot(V.sub(p,b),U)
          for(let i=0;i<3;i++) p[i]+=a*(reach*U[i]+.68*(b[i]+along*U[i]-p[i]))
        })
      }
      for(const p of mesh.points) p[1]=max(0,p[1]-.014*fade(.082,.014,p[1]))
      mesh.sampleSurface=sampleSurface
    }

    function sampleSurface(p,n) {
      const [X,y,z]=p, x=abs(X), {tag,material,distance}=field.surfaceAt(X,y,z)
      const {kind,local}=material
      const [t,u,v]=local?local(p):[0,0,0]
      const warp=B.n3(X*8,y*6,z*7)-.5
      const brush=local?strokes(B,u*.14,t*.25,z+.04*y):
        strokes(B,x+.031*sin(7*y+5*z)+warp*.011,y,z+.26*y)
      const grain=B.n3(81*x,18*y,59*z)-.5
      const top=fade(-.82,.94,n[1]+.24*n[2]+brush)
      const dark=mix([28,22,31],[73,61,75],top)
      const silver=mix([142,121,118],[223,207,197],top)
      const bone=mix([163,126,105],[249,225,198],top)
      const ruby=mix([92,8,28],[169,24,48],top)
      let c=dark, roughness=.77, shade=1, glow=0
      function ink(d,power=1) {
        const fill=fade(-.002,.004,d)
        const hot=fade(.004,.021,d)*power
        c=mix(c,[65,11,27],fade(-.006,.001,d))
        c=mix(c,mix(ruby,[246,67,48],hot),fill)
        glow=max(glow,power*fill*(.018+.12*hot))
      }
      if(kind==='mane'||kind==='crest') {
        if(local) {
          shade*=1-.22*fade(.64,.03,t)+.24*fade(.24,.02,abs(u))
          if(kind==='crest') ink(.17*(t-.44-.22*abs(u)),.34)
        }
      } else if(kind==='fang'||kind==='toe') {
        c=mix(bone,[255,235,209],.32+.22*t)
        roughness=.39
      } else if(tag==='head') {
        const q=x+.61*(.313-z), h=y-1.418
        c=silver
        if(kind==='ear') {
          c=mix(dark,silver,fade(.17,.216,z))
          c=mix(c,[64,42,49],fade(.63,.36,abs(u))*fade(.19,.22,z))
        } else if(kind==='nose'||(z>.39 && y>1.335+.47*x && y<1.394-.2*x)) {
          c=mix([22,14,22],[62,49,54],fade(1.337,1.394,y))
          c=mix(c,[9,5,11],fade(.015,.006,hypot(x-.026,y-1.364)))
          roughness=.34
        } else {
          c=mix(c,dark,fade(-.005,.004,y-1.451-1.26*x))
          if(z>.206 && z<.352 && y>1.352) {
            const a=(q-.08)/.05,b=(h-.55*(q-.08))/.023
            const r=hypot(a,b)
            const mask=max(1.46-r,min((.164-q)*35,(q-.017)*58,1.18-b,b+1.54))
            c=mix(c,[26,14,24],fade(-.17,.06,mask))
            if(r<1.04) {
              const pupil=fade(.54,.39,hypot((q-.078)/.03,(h-.002)/.048))
              const rim=fade(.74,1,r)
              const dot=fade(.01,.004,hypot(Math.sign(X)*(q-.078)+.009,h-.008))
              const glint=fade(.005,.002,hypot(Math.sign(X)*(q-.078)-.011,h+.009))
              const shine=.16*(1-rim)*(1-pupil)*(1-dot)
              c=mix([251,91,3],[255,219,36],fade(.02,-.013,h))
              c=mix(c,[20,10,17],max(pupil,rim))
              c=mix(c,[255,255,238],max(dot,glint))
              return {color:c.map(a=>(a/255)**2.2),normal:n,roughness:.22,metallic:0,emission:[shine,shine*.51,.006*shine]}
            }
          }
          if(z>.118) ink(cheek(q,y),.84)
          if(z>.268) {
            const lip=1.312+.012*fade(.006,.046,x)-.008*fade(.046,.066,x)+.021*fade(.065,.103,x)
            const snarl=fade(.008,.002,abs(y-lip))*fade(.115,.07,x)
            const seam=fade(.006,.002,x)*fade(1.31,1.32,y)*fade(.371,.391,z)
            c=mix(c,[32,18,25],max(snarl,seam))
          }
        }
      } else if(tag==='body') {
        const edge=.106+.61*max(0,y-.85)+.016*cos(64*y)-.41*max(0,.738-y)
        c=mix(dark,silver,fade(-.01,.014,edge-x+.47*(z-.064))*fade(-.061,.042,z))
        if(kind==='silver') c=silver
        if(z>.066) ink(scar(x,y))
        shade*=1-.23*fade(.025,.001,abs(y-.973-.34*x))*fade(.105,.163,z)
        shade*=1-.18*fade(.017,0,x)*fade(.109,.16,z)*fade(1.16,1.033,y)
        if(y<.977 && y>.739) shade*=1-.17*fade(.017,.001,abs((y-.698-.37*x)%.081-.026))
      } else if(kind==='shoulder') {
        const angle=Math.atan2(x-.335,abs(z)+.008)
        ink(shoulder(.335+.15*angle,y),.82)
      } else if(kind==='muscle'||kind==='arm') {
        c=mix(dark,silver,fade(.012,.051,z+.045)*fade(.91,.98,y))
      } else if(kind==='plate'||kind==='armor') {
        const a=x-.54+.39*(y-.78)
        c=bone
        roughness=.48
        shade*=.84+.22*fade(.69,.015,abs(u))
        // Ivory ridge and a fine shadow where the wrist plates overlap.
        const bevel=y-.709-.82*abs(a)+.11*z
        if(z>.05 && y<.84) shade*=1-.35*fade(.017,.002,abs(bevel))+.14*fade(.015,.001,abs(bevel-.016))
        ink(crack(a+.018*cos(22*z),y-.11*z),.57)
      } else if(kind==='knuckle') {
        ink(.6-y-.24*(x-.603)+.025*cos(58*(x-.603)),.54)
      } else if(kind==='saber') {
        c=mix(bone,[253,228,196],.27+.26*t)
        roughness=.35
        shade*=1-.17*fade(.004,.038,abs(v))
        ink(max(-v-.72*u-.007*(1-t),.11*(t-.83),.07*(.1-t)),.8)
      } else if(kind==='skirt') {
        c=silver
        shade*=.77+.27*fade(.72,.04,abs(u))
      } else if(kind==='plume') {
        c=mix(dark,silver,fade(.002,-.007,y-.37-.048*cos(54*x)+.43*(z+.55)))
      }
      const gap=field.sdf(X+.073*n[0],y+.073*n[1],z+.073*n[2])-distance
      shade*=1-.36*fade(.069,.002,gap)
      const light=.826*shade*(1+.68*brush+.056*grain)
      return {color:c.map(a=>min(1,a*light/255)**2.2),normal:n,roughness:roughness+.061*grain,metallic:0,
        emission:[glow,.013*glow,.022*glow]}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.8,0],dist:4,pitch:.1,yaw:.45}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3
      pup.pose.head={rot:[2*sin(a),4*cos(a),sin(a)]}
      pup.pose.tail={rot:[4*cos(a),9*sin(a),0]}
      pup.pose.armL={rot:[3*sin(a),0,2*cos(a)]}
      pup.pose.armR={rot:[-3*sin(a),0,-2*cos(a)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Keep the seven anchors and remap the animation and vertex weights together.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(model.joints.length!==7 || skin.some(row=>!row.length || row.some(([i,w])=>i<0 || i>=7 || w<0 || !Number.isFinite(w))))
      throw new Error('Incomplete Rendmane skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'rendmane',name:'Rendmane',seed:47,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
