const {fade,mix}=require('../sculpt-finish')
const {abs,min,max,hypot,sin,cos,PI,atan2}=Math
const bounds={min:[-.825,-.04,-1.14],max:[.825,1.81,.78]}
const forward=[0,0,1], flank=[1,0,0], back=[0,0,-1]
const dot=(v,x,y,z)=>v[0]*x+v[1]*y+v[2]*z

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
  const torso=points.findIndex(([x,y,z])=>abs(x)<.4 && y>.6 && y<.96 && abs(z)<.25)
  if(torso<0) throw new Error('Missing Solarex torso')
  const main=root(torso)
  const kept=[]
  const index=points.map((p,i)=>root(i)===main ? kept.push(p)-1 : -1)
  if(kept.length<=points.length*.99) throw new Error('Detached Solarex part')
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
    joint('body',[0,.655,.1])
    joint('head',[0,1.241,.323],'body',.187)
    joint('tail',[0,.62,-.264],'body',.13)
    for(const s of [1,-1]) joint(s>0?'earL':'earR',[s*.099,1.466,.364],'head',.076)
    for(const s of [1,-1]) joint(s>0?'legFL':'legFR',[s*.181,.69,.307],'body',.162)
    for(const s of [1,-1]) joint(s>0?'legBL':'legBR',[s*.155,.596,-.14],'body',.187)

    const V=K.V, tips=[]
    function region(tag,s=1,k=.017,wing=false) {
      const opt={tag,...S.grp(k),res:.04}
      const mirror=([x,y,z])=>[s*x,y,z]
      const mat=(kind='coat')=>({r:[1,2,3,4],kind,wing})
      const ball=(p,r,kind)=>S.ball(mirror(p),r,mat(kind),opt)
      const tube=(path,r,end,kind)=>S.tube(path.map(mirror),r,end,mat(kind),opt)

      // The same longitudinal frame drives the silhouette and the painted facets.
      function blade(kind,root,tip,width,depth,normal=forward,bow=0) {
        const a=mirror(root), b=mirror(tip), len=V.dist(a,b)
        const v=V.norm(V.sub(b,a)), u=V.norm(V.cross(v,mirror(normal))), w=V.cross(u,v)
        const shoulder=.39
        const m=mat(kind)
        m.local=(x,y,z)=>{
          x-=a[0]; y-=a[1]; z-=a[2]
          const t=dot(v,x,y,z)/len
          const r=min(.65+.35*t/shoulder,(1-t)/(1-shoulder))
          return [dot(u,x,y,z)/width,(dot(w,x,y,z)-4*bow*t*(1-t))/depth,t,r]
        }
        const solid=S.ball(mix(a,b,.5),hypot(len/2,max(width,depth+abs(bow)))+.02,m,{tag,res:.041})
        solid.sd=(x,y,z)=>{
          const [i,j,t,r]=m.local(x,y,z), l=abs(i), h=abs(j)
          return max(-t*len,(t-1)*len,(l+.29*h-r)*width,(h+.52*l-r)*depth)
        }
        tips.push({tip:b,base:a})
      }
      function spike(kind,r,path,reach=.014) {
        tips.push({tip:mirror(path.at(-1)),base:mirror(path.at(-2)),reach})
        return S.tube(path.map(mirror),t=>.009+(r-.009)*(1-t)*(1+.62*t),0,mat(kind),{tag,res:.032})
      }
      return {ball,tube,blade,spike}
    }


    const body=region('body',1,.052), head=region('head',1,.023)
    body.ball([0,.615,.105],[.185,.192,.386])
    body.ball([0,.686,.298],[.21,.269,.257])
    body.ball([0,.607,-.126],[.185,.186,.201])
    body.tube([[0,.739,.278],[0,.932,.266],[0,1.125,.285],[0,1.302,.352]],.212,.123)
    body.ball([0,1.16,.248],[.134,.206,.136])

    // The lower edges of the throat shields follow a continuous chevron.
    const plates=[[.415,.31,.108],[.476,.434,.133],[.546,.502,.14],
      [.62,.529,.14],[.701,.536,.136],[.78,.514,.132],[.86,.489,.115],
      [.94,.462,.108],[1.019,.445,.1],[1.094,.445,.092],[1.166,.462,.083],[1.227,.48,.082]]
    const level=(x,y)=>y-.67*x
    for(const [h,z,w] of plates) {
      const plate=region('body').ball([0,h+.07,z-.05],.189,'ivory')
      plate.sd=(x,y,Z)=>{
        const t=level(abs(x),y)-h
        return max(-t,t-.124,abs(x)-w,abs(Z-z+.047+.39*abs(x)+.27*t)-.062+max(0,.018-t))
      }
    }

    function scroll(a,b) {
      return abs(hypot(a,b)-.029-.006*atan2(b,a))
    }

    // Fold the cuirass around the breast, with an upturned rim at the shoulders.
    const breast=(x,y,z)=>{
      const h=y-.601-(.99-.99*x)*x, r=hypot(1.19*x,z-.298)
      const top=.193+.056*(x/.21)**4
      return {h,r,edge:min(h,top-h,.234-x)}
    }
    region('body').ball([0,.81,.431],.39,'armor').sd=(X,y,z)=>{
      const x=abs(X), {h,r,edge}=breast(x,y,z)
      const emboss=.01*fade(.014,.001,scroll(x-.094,y-.797))+.012*fade(.013,.001,abs(edge-.015))
      return max(.297-z,-edge,r-.278+.88*(h-.104)**2+max(0,.014-edge)-emboss,.163-r)
    }

    head.ball([0,1.37,.373],[.147,.139,.172])
    head.ball([0,1.31,.448],[.119,.076,.122])
    head.ball([0,1.396,.473],[.126,.104,.071])
    // Faceted bill with a raised keel, short lower jaw and recurved tip.
    head.ball([0,1.29,.539],[.071,.042,.089],'jaw')
    head.ball([0,1.33,.584],.18,'bill').sd=(x,y,z)=>{
      const t=(z-.46)/.224, h=y-1.336+.094*t**3, w=.094-.084*t**2
      return max(.46-z,z-.684,abs(x)-w,h+.63*abs(x)-.089+.06*t**2,-h+.23*abs(x)-.045)
    }
    head.spike('bill',.036,[[0,1.31,.65],[0,1.266,.669],[0,1.226,.662]])
    head.blade('crest',[0,1.417,.427],[0,1.664,.223],.062,.063,forward,.029)
    head.blade('crest',[0,1.398,.523],[0,1.562,.43],.043,.041,forward,.02)
    for(const [y,z] of [[1.39,.234],[1.312,.172],[1.231,.13],[1.134,.116],[1.04,.102],[.942,.075]])
      region(y>1.29?'head':'body').blade('crest',[0,y+.045,z+.048],[0,y-.077,z-.088],.064,.049,back,.023)

    for(const s of [1,-1]) {
      const side=s>0?'L':'R', face=region('head',s), mane=region('body',s)
      face.ball([.101,1.376,.467],[.069,.048,.075])
      face.ball([.12,1.465,.414],[.041,.063,.056])
      face.ball([.122,1.312,.267],[.056,.066,.098])
      mane.ball([.114,1.036,.167],[.055,.166,.066])
      face.blade('crest',[.024,1.411,.549],[.192,1.539,.369],.037,.036,[.58,.6,1],.024)
      face.blade('crest',[.041,1.451,.403],[.102,1.635,.218],.045,.042,forward,.031)
      face.blade('crest',[.053,1.305,.494],[.253,1.369,.284],.032,.03,[1,0,.8],.026)
      for(const [y,tx,ty,tz,w] of [[1.407,.257,1.531,.16,.055],[1.361,.263,1.414,.113,.058],
        [1.326,.251,1.291,.165,.048],[1.296,.222,1.208,.202,.046],[1.278,.153,1.191,.277,.037]])
        face.blade('crest',[.091,y,.402],[tx,ty,tz],w,.044,flank,.026)
      const horn=region('ear'+side,s)
      const arc=[[.082,1.452,.384],[.13,1.535,.311],[.163,1.582,.227],
        [.16,1.609,.149],[.142,1.649,.097],[.165,1.716,.047]]
      horn.tube(arc,t=>.009+.05*(1-t)*(1+.43*t)+.004*sin(14*PI*t),0,'horn')
      tips.push({tip:arc.at(-1).map((q,i)=>i?q:s*q),base:[s*.142,1.649,.097],reach:.022})

      for(let i=0;i<5;i++) {
        const y=1.304-.093*i, x=.105+.009*i
        mane.blade('crest',[x,y,.28],[x+.034,y-.137,.139-.014*i],.067,.039,flank,.031)
        mane.blade('crest',[x*.57,y+.037,.208-.012*i],[x+.003,y-.113,.061-.009*i],.061,.043,[1,0,-1],.032)
        mane.blade('crest',[x*.69,y,.372],[x+.039,y-.145,.278],.045,.033,flank,.023)
      }
      const pauldron=region('body',s)
      pauldron.ball([.189,.764,.309],.218,'shoulder').sd=(X,y,z)=>{
        const u=s*X-.19,v=z-.313,h=y-.65+.34*abs(u)-.14*v
        const r=hypot(u,v*.81)
        const relief=.011*fade(.014,.002,scroll(.72*(v-u),y-.76))+.009*fade(.013,.002,abs(h-.016))
        return max(-h,max(r-.12+.15*h,hypot(r,(y-.736)*.73)-.122)-relief)
      }
      pauldron.blade('rim',[.173,.765,.34],[.239,1.018,.245],.115,.047,flank,.041)
      pauldron.blade('armor',[.161,.768,.372],[.23,.614,.306],.139,.055,flank,.03)

      const front=region('legF'+side,s,.034), rear=region('legB'+side,s,.041)
      front.ball([.184,.57,.295],[.083,.175,.106])
      front.tube([[.18,.658,.315],[.196,.407,.284],[.188,.087,.356]],.08,.046)
      const guard=region('legF'+side,s)
      guard.ball([.193,.31,.312],.259,'guard').sd=(X,y,z)=>{
        const u=s*X-.192, v=z-.315+.221*(y-.27)
        const h=y-.144-.34*abs(u), r=hypot(u,v*.88)
        return max(-h,h-.243-.46*abs(u),r-.056-.152*h-.012*fade(.153,.24,h))
      }
      guard.blade('guard',[.193,.279,.368],[.197,.484,.344],.077,.044,forward,.014)
      guard.blade('guard',[.226,.289,.285],[.316,.537,.188],.081,.043,flank,.026)
      guard.blade('guard',[.24,.246,.288],[.316,.432,.172],.056,.035,flank,.03)
      rear.ball([.146,.532,-.142],[.121,.187,.151])
      rear.tube([[.148,.541,-.137],[.165,.378,-.129],[.17,.239,-.282]],.12,.058)
      rear.tube([[.17,.246,-.281],[.169,.083,-.263]],.059,.048)
      for(const [leg,x,z] of [[front,.19,.363],[rear,.17,-.252]]) {
        leg.ball([x,.054,z],[.08,.079,.1])
        for(const i of [-1,0,1]) {
          const u=x+.063*i,v=z+.088-.018*abs(i)
          leg.ball([u,.034,v],[.04,.055,.06],'toe')
          leg.spike('talon',.036,[[u,.061,v+.017],[u+.014*i,.059,v+.067],[u+.03*i,.02,v+.113]],.013)
        }
      }
    }


    // Sweep the tail clear of the hocks. Gold vanes overlap a dark dorsal mantle.
    const tail=region('tail',1,.021)
    const sweep=[[0,.657,-.197],[0,.611,-.304],[-.018,.544,-.397],[-.048,.436,-.481],
      [-.103,.329,-.571],[-.183,.239,-.667],[-.263,.185,-.768],[-.345,.173,-.852],[-.424,.201,-.923]]
    tail.tube(sweep,t=>.031+.082*(1-t)**1.42,0,'tail')
    for(const [y,z] of [[.824,.064],[.801,-.035],[.792,-.124],[.766,-.207]])
      body.blade('ridge',[0,y-.052,z+.057],[0,y+.025,z-.119],.053,.044,[0,1,0],.029)
    for(let i=1;i<7;i++) {
      const [x,y,z]=sweep[i], r=.111-.011*i
      tail.blade('ridge',[x,y+.38*r,z],[x-.054,y+.86*r,z-r*1.78],r*.79,r*.56,[0,1,-1],.018)
    }
    tail.spike('flame',.067,[[-.366,.179,-.866],[-.46,.251,-.949],[-.511,.358,-.982],[-.472,.481,-.947]],.024)
    tail.spike('flame',.053,[[-.416,.21,-.91],[-.526,.261,-.974],[-.565,.389,-1.019]])
    tail.spike('flame',.047,[[-.355,.174,-.85],[-.398,.251,-.878],[-.407,.374,-.865]])
    tail.spike('ridge',.046,[[-.391,.178,-.838],[-.481,.235,-.901],[-.511,.342,-.931]])
    tail.spike('flame',.036,[[-.399,.165,-.91],[-.47,.179,-.998],[-.523,.226,-1.049]])

    // Interpolate across the fan from elbow to leading edge. Each digit shares the camber of the web.
    const origin=y=>.14+.172*fade(.864,1.068,y)+.076*fade(1.07,1.457,y)
    const outer=y=>.753-.368*fade(.885,1.586,y)-.104*fade(.818,.431,y)
    const depth=(x,y)=>.031-.895*(x-.17)+.181*(y-1.06)+.057*sin(8*(x-.28))
    const fan=(x,y)=>(x-origin(y))/max(.026,outer(y)-origin(y))
    const ends=[.718,.828,.735,.636,.538,.407]
    for(const s of [1,-1]) {
      const wing=region('body',s,.014,true)
      const frame=(u,y)=>{
        const x=origin(y)+(outer(y)-origin(y))*u
        return [x,y,depth(x,y)]
      }
      wing.ball([.417,.96,-.27],.92,'wing').sd=(X,y,z)=>{
        const x=s*X, u=fan(x,y)*5, i=max(0,min(4,Math.floor(u))), f=min(1,max(0,u-i))
        const bottom=ends[i]+(ends[i+1]-ends[i])*f+.126*Math.sqrt(4*f*(1-f))
        const arch=sin(PI*f)*fade(1.42,.88,y)
        return max(y-1.453,bottom-y,origin(y)-x,x-outer(y),abs(z-depth(x,y)+.02*arch)-.047+.011*abs(sin(2*PI*f))*fade(1.32,.94,y))
      }
      const wrist=frame(0,1.445)
      wing.tube([[.096,.786,.108],[.185,.894,.075],frame(0,1.025),frame(0,1.088),frame(0,1.28),wrist],.081,.047,'arm')
      wing.ball(wrist,.061,'arm')
      wing.spike('talon',.04,[wrist,[.407,1.525,wrist[2]],[.435,1.555,wrist[2]-.007],[.495,1.576,wrist[2]-.027]])
      for(let i=1;i<=5;i++) {
        const path=[]
        for(let j=0;j<=12;j++) path.push(frame(i/5,1.441+(ends[i]-1.441)*j/12))
        wing.tube(path,i===5?.048:.024,i===5?.014:.011,i===5?'edge':'rib')
        tips.push({tip:[s*path.at(-1)[0],...path.at(-1).slice(1)],base:[s*path.at(-2)[0],...path.at(-2).slice(1)],reach:.026})
      }
      wing.spike('arm',.044,[wrist,[.471,1.411,-.086],[.549,1.37,-.162]])
    }

    let field,mesh
    function sampleSurface([X,y,z],n) {
      const x=abs(X), solid=field.renderSurface(X,y,z).body
      const {tag,mat:{kind,local}}=solid
      const warp=B.n3(14*x,13*y,14*z)-.5
      const brush=B.n3(81*x+warp,28*y,66*z)-.5
      const lit=fade(-.87,.82,n[1]+.27*n[2]+.21*warp)
      const gold=mix([150,81,26],[253,193,67],.15+.85*lit)
      const cream=mix([167,126,92],[255,244,209],.27+.73*lit)
      const blue=mix([21,23,52],[64,74,118],lit)
      const ink=[53,27,29]
      let c=gold, roughness=.51, metallic=.08, light=.792+.085*brush, emission=[0,0,0]
      const line=(d,w=.008)=>fade(w,.001,abs(d))
      function seam(d) {
        light*=1-.54*line(d,.011)+.19*line(d-.013)
      }
      function cyan(f) {
        c=mix(c,[58,224,232],f)
        emission=[.03*f,.86*f,.94*f]
        metallic*=1-f
      }
      if(local) {
        const [i,,t,r]=local(X,y,z), u=i/max(.22,r)
        light*=1+.19*line(.065*u)-.32*fade(.56,.94,abs(u))+.042*cos(16*u+2*t)
      }
      if(['wing','rib','edge'].includes(kind)) {
        const a=fan(x,y), u=10*a, q=abs(u-Math.round(u))*fade(1.39,1.16,y)
        const border=.874+.092*sin(PI*a)-.256*q*q+.021*cos(21*a)
        const upper=border+.161+.059*a+.021*sin(10*a)
        c=mix(blue,cream,fade(-.005,.005,y-border))
        c=mix(c,gold,fade(-.005,.005,y-upper))
        seam(y-border)
        seam(y-upper)
        light*=1-.29*fade(.34,.51,q)+.1*fade(.16,0,q)
        if(kind!=='wing'||abs(u/2-Math.round(u/2))<.049&&y>border-.046&&y<1.247) {
          c=mix([104,56,32],gold,fade(.764,1.348,y))
          metallic=.34
        }
      } else if(['armor','shoulder','guard','talon','rim','horn'].includes(kind)) {
        metallic=.62
        roughness=.32
        c=mix([80,36,22],[205,132,65],.18+.82*lit)
        const gilt=[241,172,82]
        function trim(h) {
          seam(h)
          c=mix(c,gilt,line(h-.013,.01))
        }
        function filigree(d) {
          light*=1-.37*line(d-.011)
          c=mix(c,gilt,line(d,.008))
        }
        if(kind==='horn') {
          const t=solid.along(X,y,z)
          seam(.018*sin(7*PI*t))
          c=mix(c,ink,fade(.65,1,t))
        }
        if(kind==='armor'&&z>.403) {
          const {h,edge}=breast(x,y,z)
          trim(edge)
          trim(x)
          trim(x-.45*max(0,.14-h))
          if(x>.032&&x<.16&&y>.718&&y<.884) filigree(scroll(x-.094,y-.797))
          if(x>.025) cyan(line(h-.035,.014))
        }
        if(kind==='shoulder') {
          const u=x-.19,v=z-.313
          const h=y-.65+.34*abs(u)-.14*v
          trim(h)
          cyan(line(h-.033,.012))
          if(h>.046) filigree(scroll(.72*(v-u),y-.76))
        }
        if(kind==='guard') {
          const u=abs(x-.192), h=y-.144-.34*u
          trim(h)
          trim(h-.102+.96*u)
          trim(h-.255+1.19*u)
          if(z>.337) trim(u)
        }
        if(kind==='rim') c=mix(c,gilt,.36)
      } else if(kind==='ivory'||tag==='body'&&x<.104&&y<1.247&&z>.379||
        kind==='coat'&&tag==='body'&&y<.48) {
        c=cream
        light*=.9+.09*fade(0,.1,x)
        const h=level(x,y)
        if(z>.26) seam(plates.reduce((d,[p])=>abs(h-p)<abs(d)?h-p:d,1))
        else seam(.037*sin(33*(z-.47*x)))
      } else if(kind==='tail'||kind==='ridge'||kind==='flame') {
        c=mix(blue,gold,kind==='ridge'?fade(.02,.74,n[1])*.89:kind==='flame'?fade(.243,.35,y+.064*n[1]):fade(-.19,-.62,n[1]))
        if(kind==='tail') seam(.034*sin(37*(z+.39*X+.52*y)))
      } else if(kind==='coat'&&tag!=='head') {
        const row=(y+.27*z+.006*warp)*17, col=(x+.77*z)*17+.5*Math.floor(row)
        const d=row-Math.floor(row)-.92*abs(col-Math.round(col))
        light*=1-.135*line(d*.054)+.085*line((d-.19)*.054)
      }
      if(tag==='head'&&z>.414) {
        if(kind==='bill'||kind==='jaw') {
          c=mix([145,76,26],[255,193,76],fade(1.217,1.388,y))
          light+=.21*line(x,.014)
          const lip=y-1.303+.059*((z-.46)/.224)**3-.14*x
          c=mix(c,ink,line(lip,.009)*fade(.68,.642,z))
          const nostril=hypot((z-.613)/.014,(y-1.346+.53*(z-.613))/.008)
          c=mix(c,ink,fade(1.3,.61,nostril))
        }
        const a=.52*(x-.14)-.854*(z-.511), b=y-1.377-.364*a
        const u=a/.054,v=b/.0195
        const eye=max(hypot(u,.71*v+.29),hypot(u,.72*v-.28))
        if(eye<1.63) {
          c=mix(c,[28,24,33],fade(1.62,1.18,eye))
          const pupil=fade(.245,.07,abs(u+.17*v)+.24*abs(v))
          cyan(fade(1.05,.81,eye)*(1-.87*pupil))
          const shine=fade(.33,.105,hypot(u+.27,v-.29))
          c=mix(c,[255,255,254],shine)
          emission[0]+=shine
          roughness=.21
        }
      }
      const d=field.sdf(X,y,z)
      const shadow=r=>fade(.96,.04,(field.sdf(X+r*n[0],y+r*n[1],z+r*n[2])-d)/r)
      light*=1-.21*shadow(.035)-.17*shadow(.082)
      return {color:c.map(v=>max(0,min(1,v*light/255))**2.2),normal:n,roughness,metallic,emission}
    }

    if(options) {
      field=S.modelSource().field
      const resolution=.016
      const raw=K.model.fromSdf((x,y,z)=>{
        let d=field.sdf(x,y,z)
        // Close subcell gaps between the overlapping locks.
        if(abs(d)<.022) {
          const h=resolution*1.12
          d=(3*d+field.sdf(x-h,y,z)+field.sdf(x+h,y,z)+field.sdf(x,y-h,z)+field.sdf(x,y+h,z)
            +field.sdf(x,y,z-h)+field.sdf(x,y,z+h))/9
        }
        d=max(.003-y,d)
        return d<0?min(-.0004,d):max(.0004,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1900000})
      const reduced=K.procedural.geometry.simplifyQEM(connectedSurface(raw),{
        target:options.targetTriangles??15000,minNormal:.45,maxPairs:7800000})
      if(reduced.status!=='ok'||reduced.triangles.length!==15000) throw new Error('Solarex reduction failed: '+reduced.status)
      if(reduced.points.length-reduced.triangles.length/2!==2) throw new Error('Tunnel in Solarex surface')
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Solarex',fur:false,resolution,bounds,topology})
      mesh.sampleSurface=sampleSurface
      // QEM returns immutable positions. Taper the tips and flatten the soles on writable points.
      mesh.points=mesh.points.map(p=>[...p])
      for(const {tip,base,reach=.012} of tips) {
        const axis=K.V.norm(K.V.sub(tip,base))
        for(const p of mesh.points) {
          const t=fade(.022+1.6*reach,.005,K.V.dist(p,tip))
          if(!t) continue
          const along=K.V.dot(K.V.sub(p,tip),axis)
          for(let i=0;i<3;i++) p[i]+=t*(axis[i]*reach+.65*(tip[i]+axis[i]*along-p[i]))
        }
      }
      const height=max(...mesh.points.map(p=>p[1]))
      for(const p of mesh.points) {
        p[1]+=fade(1.611,height,p[1])*(1.74-height)
        p[1]=max(0,p[1]-.009*fade(.06,.009,p[1]))
      }
    }

    function pose(t,dt,pup) {
      const a=t*2*PI/3, rise=.005*(1-cos(a))
      pup.pose.body={pos:[0,rise,0]}
      for(const leg of ['legFL','legFR','legBL','legBR']) pup.pose[leg]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.6*sin(a),6.5*sin(a),.86*sin(2*a)]}
      pup.pose.tail={rot:[1.6*sin(2*a),10*sin(a),1.2*sin(a)]}
      pup.pose.earL={rot:[0,0,-1.2*sin(2*a)]}
      pup.pose.earR={rot:[0,0,1.2*sin(2*a)]}
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.725,0],dist:3.6,pitch:.1,yaw:.65}})
    for(const name in parts) parts[name].ids=tags[name]
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:3,pose}]})
    const names=Object.keys(parts)
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||anchors.length!==9) throw new Error('Missing Solarex anchor')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:names.indexOf(parts[names[j]].parent)}))
    for(const clip of model.animations) for(const frame of clip.frames)
      frame.matrices=anchors.map(i=>frame.matrices[i])
    const rigid=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const weights=K.procedural.geometry.modelSkin.blend(mesh,rigid,weightZones,10).map((row,i)=>{
      // Prevent leg blending from reaching the wing roots or lifting the toes.
      if(field.renderSurface(...mesh.points[i]).body.mat.wing) return [[0,1]]
      if(mesh.points[i][1]<.14 && mesh.partTags[i].startsWith('leg')) return rigid[i]
      return row.filter(([,w])=>w!==0)
    })
    const rig=['body','head','tail','earL','earR','legFL','legFR','legBL','legBR']
    if(model.joints.length!==9 || rig.some((name,i)=>model.joints[i].name!==name) || weights.length!==mesh.points.length || weights.some(row=>
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6 ||
      row.some(([i,w])=>!Number.isInteger(i)||i<0||i>=9||!Number.isFinite(w)||w<0)))
      throw new Error('Invalid Solarex skin')
    model.meshes[0].weights=weights
    return model
  }
  return {id:'solarex',name:'Solarex',seed:623,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
