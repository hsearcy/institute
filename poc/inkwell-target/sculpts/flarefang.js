const { fade, mix, strokes } = require('./starter-finish')
const { abs, min, max, hypot, sin, PI } = Math

const rearStep=(tag,y)=>tag==='legBR' ? .139*fade(.394,.085,y) : 0

// Remove stray grid samples before decimation so only the main skin uses triangles.
function connectedSurface({points, faces}) {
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
  if(size<.99*points.length) throw new Error('Disconnected Flarefang part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

// Positive inside. Use the same outlines for carved flame edges and painted slashes.
function outline(path) {
  const edges=path.map(([a,b],i)=>{
    const [c,d]=path[(i+1)%path.length], u=c-a,v=d-b
    return {a,b,d,u,v,len:u*u+v*v}
  })
  return (x,y)=>{
    let inside=false, distance=Infinity
    for(const {a,b,d,u,v,len} of edges) {
      if((b>y)!==(d>y) && x<a+(y-b)*u/v) inside=!inside
      const t=max(0,min(1,((x-a)*u+(y-b)*v)/len))
      distance=min(distance,(x-a-t*u)**2+(y-b-t*v)**2)
    }
    return (inside?1:-1)*Math.sqrt(distance)
  }
}

// Side profile in (-Z,Y). The upper hook leans back toward the ears.
const plume=outline([[.383,.716],[.414,.794],[.449,.856],[.461,.965],[.504,.88],
  [.55,.95],[.536,1.101],[.603,1.048],[.652,.982],[.653,1.108],[.607,1.194],
  [.706,1.136],[.685,1.258],[.582,1.431],[.756,1.308],[.843,1.235],[.916,1.065],
  [.86,1.093],[.89,.967],[.868,.825],[.813,.888],[.756,.912],[.717,.74],
  [.651,.781],[.557,.785],[.62,.721],[.516,.735],[.44,.698]])
const bolt=outline([[.448,.762],[.543,.857],[.591,.989],[.674,.901],[.706,1.08],
  [.806,1.023],[.766,1.19],[.657,1.351],[.789,1.229],[.848,1.045],[.843,.953],
  [.741,1.027],[.699,.834],[.603,.925],[.568,.828]])
const rearBolt=outline([[0,.787],[-.014,.908],[-.055,.973],[-.009,.943],
  [.01,1.028],[-.036,1.079],[.006,1.07],[-.006,1.167],[.002,1.319],
  [.024,1.192],[.045,1.035],[.021,1.049],[.042,.895],[.011,.913]])
const blaze=outline([[.017,1.046],[.024,1.121],[.084,1.227],[.062,1.117],[.07,1.098],[.049,1.103]])
const liner=outline([[.017,.973],[.028,1.018],[.038,1.005],[.102,1.059],[.162,1.085],
  [.131,1.037],[.158,1.044],[.111,.982],[.066,.969],[.033,.986]])
const cheekStripe=outline([[.092,.956],[.149,1.006],[.183,1.026],[.146,.978]])
const foreStripe=outline([[.273,.644],[.217,.569],[.163,.538],[.174,.561],[.108,.488],
  [.133,.561],[.171,.604],[.16,.579],[.204,.663]])
const stripes=[
  [[.33,.831],[.217,.781],[.283,.712],[.312,.631],[.4,.559],[.377,.681]],
  [[.081,.708],[.163,.611],[.227,.585],[.326,.456],[.306,.581],[.218,.662],[.231,.628]],
  [[.12,.546],[.208,.477],[.221,.49],[.277,.392],[.183,.443]],
  [[.184,.857],[.07,.829],[.027,.705],[.064,.73],[.118,.589],[.156,.728]],
  [[-.031,.853],[-.131,.841],[-.084,.743],[-.061,.762],[.016,.572],[.019,.717]],
  [[-.256,.883],[-.364,.827],[-.275,.737],[-.284,.749],[-.143,.575],[-.173,.693]],
  [[-.549,.67],[-.449,.74],[-.317,.687],[-.351,.692],[-.213,.5],[-.351,.613],[-.337,.583],[-.445,.648]],
  [[-.574,.519],[-.463,.588],[-.369,.545],[-.295,.395],[-.468,.497],[-.454,.464]],
  [[-.589,.382],[-.508,.456],[-.453,.421],[-.443,.329],[-.511,.379]]
].map(outline)

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[], tips=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.61,0])
    joint('head',[0,.93,.331],'body',.21)
    joint('tail',[0,.733,-.451],'body',.153)
    for(const s of [1,-1]) {
      const ear=s>0?'earL':'earR', center=[s*.121,1.132,.4]
      joint(ear,center,'head',.112)
      // The backs of the ears also meet the body-bound mane.
      weightZones.push({a:'body',b:ear,center,radius:.142})
    }
    for(const s of [1,-1]) {
      joint(s>0?'legFL':'legFR',[s*.153,.598,.26],'body',.249)
      joint(s>0?'legBL':'legBR',[s*.149,.606,-.326],'body',.236)
    }

    // Blend adjacent muscles together. Give every overlapping lock its own edge.
    let group=0
    const coat=(fur,extra)=>({r:[1,2,3,4],fur,...extra})
    function region(tag,s=1,k=.026) {
      const opts={tag,k,g:++group,res:.024}
      // Stagger the rear feet below the hock without moving the hip pivots.
      const mirror=([x,y,z])=>[s*x,y,z+rearStep(tag,y)]
      const ball=(p,r,fur)=>S.ball(mirror(p),r,coat(fur),opts)
      const tube=(path,r,end,fur)=>S.tube(path.map(mirror),r,end,coat(fur),opts)
      function lock(fur,r,...path) {
        const pts=path.map(mirror), tip=pts.at(-1), base=pts.at(-2)
        tips.push({tip,base,fur})
        const axis=K.V.norm(K.V.sub(tip,pts[0]))
        const length=K.V.dist(pts[0],tip)
        S.tube(pts,t=>.008+(r-.008)*(1-t)*(1+.53*t),0,
          coat(fur,{axis,length,tip}),{...opts,g:++group})
      }
      return {ball,tube,lock,mirror,opts}
    }

    const trunk=region('body',1,.058)
    trunk.ball([0,.635,-.055],[.168,.153,.465])
    trunk.ball([0,.598,.201],[.192,.218,.239])
    trunk.ball([0,.621,-.31],[.184,.18,.196])
    trunk.tube([[0,.65,.23],[0,.868,.313],[0,1.011,.369]],.203,.152)
    trunk.lock('belly',.105,[0,.578,.345],[0,.469,.361],[0,.363,.333])
    trunk.lock('sun',.108,[0,.838,.414],[0,.687,.497],[0,.558,.517])
    trunk.lock('bib',.071,[0,.887,.51],[0,.793,.548],[0,.697,.549])
    trunk.lock('bib',.062,[0,.915,.495],[0,.84,.547],[0,.767,.574])

    const skull=region('head',1,.024)
    skull.ball([0,1.034,.443],[.155,.149,.168],'face')
    skull.tube([[0,1.033,.51],[0,.967,.585],[0,.938,.654]],.099,.047,'face')
    skull.ball([0,.888,.588],[.069,.046,.107],'chin')
    region('head').ball([0,.935,.692],[.046,.03,.033],'nose')
    skull.lock('crown',.048,[0,1.121,.484],[0,1.183,.466],[0,1.264,.441])

    // Dorsal fire sweeps from the nape down over the withers.
    trunk.lock('ember',.133,[0,1.038,.348],[0,1.131,.226],[0,1.218,.133])
    trunk.lock('gold',.142,[0,1.013,.236],[0,1.073,.099],[0,1.162,-.012])
    trunk.lock('ember',.15,[0,.946,.175],[0,.946,.032],[0,1.01,-.098])
    trunk.lock('red',.115,[0,.87,.108],[0,.84,-.024],[0,.856,-.145])
    for(const s of [-1,1]) {
      const side=s>0?'L':'R'
      const head=region('head',s,.019)
      head.ball([.068,1.007,.532],[.072,.073,.077],'face')
      head.ball([.038,.917,.641],[.052,.043,.06],'muzzle')
      head.tube([[.029,1.011,.6],[.099,1.057,.568],[.137,1.076,.52]],.017,.027,'brow')
      head.lock('fang',.019,[.049,.897,.669],[.05,.87,.667],[.046,.835,.656])
      head.lock('cheek',.046,[.078,.935,.561],[.159,.953,.502],[.23,.983,.394])
      head.lock('cheek',.039,[.071,.929,.536],[.148,.906,.5],[.208,.891,.391])
      head.lock('cinder',.057,[.101,1.006,.465],[.176,1.017,.392],[.24,1.081,.278])
      head.lock('cinder',.036,[.035,1.132,.45],[.053,1.195,.404],[.069,1.231,.369])

      const ear=region('ear'+side,s)
      const shell=S.tube([[.116,1.126,.405],[.169,1.241,.358],[.215,1.39,.293]].map(ear.mirror),
        .091,.01,coat('ear'),{hold:true})
      const inset=S.tube([[.135,1.156,.485],[.178,1.287,.391]].map(ear.mirror),
        .069,.028,coat('ear'),{hold:true})
      S.join('cut',shell,[inset],{...ear.opts,k:.014,r:.005})
      tips.push({tip:ear.mirror([.215,1.39,.293]),base:ear.mirror([.169,1.241,.358]),fur:'ear'})
      ear.lock('ear',.038,[.175,1.222,.355],[.197,1.269,.318],[.228,1.34,.261])
      ear.lock('tuft',.032,[.132,1.115,.467],[.166,1.147,.462],[.197,1.194,.426])
      ear.lock('tuft',.026,[.147,1.101,.466],[.18,1.125,.453],[.215,1.147,.399])

      const mane=region('body',s)
      mane.lock('red',.1,[.062,1.052,.297],[.116,1.129,.193],[.163,1.206,.1])
      mane.lock('ember',.114,[.091,1.016,.269],[.183,1.064,.141],[.24,1.12,.04])
      mane.lock('gold',.117,[.12,.936,.215],[.216,.955,.074],[.288,1.012,-.11])
      mane.lock('ember',.123,[.111,.835,.218],[.21,.829,.067],[.289,.855,-.119])
      mane.lock('red',.103,[.083,.8,.237],[.173,.783,.111],[.241,.729,-.053])
      mane.lock('gold',.084,[.117,.973,.362],[.219,.985,.322],[.294,1.025,.255])
      mane.lock('ember',.073,[.124,.926,.399],[.204,.957,.366],[.255,1.009,.313])
      mane.lock('ember',.088,[.143,.912,.371],[.247,.912,.317],[.332,.861,.24])
      mane.lock('red',.088,[.144,.84,.348],[.24,.788,.311],[.319,.699,.254])
      mane.lock('ember',.071,[.131,.87,.428],[.195,.822,.426],[.252,.756,.399])
      mane.lock('red',.074,[.124,.832,.374],[.176,.738,.393],[.193,.634,.355])
      mane.lock('sun',.068,[.057,.837,.48],[.098,.725,.507],[.083,.613,.496])
      mane.lock('gold',.06,[.088,.872,.451],[.135,.781,.472],[.146,.686,.459])
      mane.lock('belly',.061,[.048,.59,.349],[.069,.49,.339],[.069,.394,.313])

      const front='legF'+side, back='legB'+side
      const arm=region(front,s,.036)
      arm.ball([.142,.584,.257],[.115,.195,.139])
      arm.tube([[.15,.565,.27],[.164,.413,.228],[.168,.324,.235]],.106,.084)
      arm.tube([[.168,.363,.232],[.173,.213,.276],[.173,.111,.314]],.089,.063)
      arm.lock('cuff',.056,[.179,.29,.23],[.218,.343,.186],[.258,.412,.133])
      arm.lock('boot',.048,[.197,.208,.263],[.222,.258,.211],[.257,.329,.155])
      const thigh=region(back,s,.036)
      thigh.ball([.133,.577,-.336],[.125,.194,.163])
      thigh.tube([[.141,.588,-.358],[.16,.444,-.302]],.139,.113)
      thigh.tube([[.16,.444,-.314],[.172,.342,-.459],[.18,.272,-.541]],.112,.074)
      thigh.tube([[.18,.282,-.54],[.18,.164,-.576],[.18,.09,-.563]],.074,.058)
      thigh.lock('cuff',.042,[.194,.282,-.528],[.206,.328,-.553],[.207,.386,-.554])
      thigh.lock('boot',.044,[.196,.211,-.544],[.218,.26,-.565],[.224,.302,-.582])

      for(const [tag,x,z] of [[front,.173,.327],[back,.18,-.549]]) {
        const foot=region(tag,s,.023)
        foot.ball([x,.063,z],[.103,.078,.103],'boot')
        foot.tube([[x,.132,z-.026],[x,.066,z+.042]],.064,.071,'boot')
        for(const i of [-1.5,-.5,.5,1.5]) {
          const toe=region(tag,s,.007), a=x+.052*i, b=z+.109-.027*abs(i)
          toe.ball([a,.044,b],[.033,.052,.058],'boot')
          toe.lock('claw',.023,[a,.049,b+.034],[a+.002*i,.041,b+.06],[a+.005*i,.011,b+.084])
        }
      }
    }

    const tail=region('tail')
    tail.tube([[0,.687,-.398],[0,.737,-.463],[0,.797,-.513]],.067,.045,'stem')
    // A beveled, double-sided flame. The facet ridges follow the distance to each notch.
    const width=(u,y)=>{
      const d=plume(u,y)
      return d<0?d:.088*d/(.05+d)+.238*d
    }
    S.solid([0,1.05,-.65],.48,(x,y,z)=>abs(x)-width(.65-z,y+1.05),(res,visit)=>{
      for(let y=.68;y<1.44;y+=res*.65) for(let u=.38;u<.93;u+=res*.65) {
        const w=width(u,y)
        if(w>0) for(const s of [-1,1]) visit(s*w,y-1.05,.65-u)
      }
    },coat('flame'),{tag:'tail',g:++group,res:.021})

    let field, mesh
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.414,-.052,-.967],max:[.414,1.486,.797]}, resolution=.0125
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=field.sdf(x,y,z)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1350000}))
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??14500,minNormal:.18,maxPairs:6200000})
      if(status!=='ok') throw new Error('Flarefang reduction failed: '+status)
      const topology={points:points.map(p=>p.slice()),faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Flarefang',fur:false,bounds,resolution,topology})
      // Keep enough width to sample small tips, then draw them out along their tangents.
      for(const {tip,base,fur} of tips) {
        const axis=K.V.norm(K.V.sub(tip,base))
        const reach=fur==='claw'?.009:fur==='fang'?.013:fur==='ear'?.024:
          ['gold','red','ember','sun'].includes(fur)?.034:.018
        for(const p of mesh.points) {
          const t=fade(reach*1.9+.008,.006,K.V.dist(p,tip))
          if(!t) continue
          const along=K.V.dot(K.V.sub(p,tip),axis)
          for(let i=0;i<3;i++) p[i]+=t*(axis[i]*reach+.71*(tip[i]+axis[i]*along-p[i]))
        }
      }
      for(const p of mesh.points) p[1]=max(0,p[1]-.014*fade(.078,.014,p[1]))
      mesh.sampleSurface=sampleSurface
    }

    function sampleSurface(p,n) {
      const [X,y,z]=p, x=abs(X), {material,tag,distance}=field.surfaceAt(X,y,z)
      const {fur,axis,tip,length}=material
      const warp=B.n3(7*X,6*y,7*z)-.5
      const u=x+.021*sin(7*y+4*z)+warp*.017
      const vertical=y<.42 || tag==='tail' || tag.startsWith('ear')
      const along=axis?K.V.dot(axis,K.V.sub(p,tip)):0
      const brush=axis?strokes(B,u-axis[0]*along*Math.sign(X),along,y-axis[1]*along+.42*(z-axis[2]*along)):
        strokes(B,u,vertical?y:z,vertical?z+.25*y:y+.18*z-.28*x)
      const grain=B.n3(65*u,29*y,47*z)-.5
      const high=fade(-.75,.95,n[1]+.23*n[2]+brush)
      const dark=mix([33,20,25],[83,57,48],high)
      const cream=mix([159,115,87],[255,228,188],high)
      const orange=mix([150,47,13],[244,118,19],high)
      const ink=[31,16,19]
      let c=orange, roughness=.76, emission=[0,0,0], shade=1
      if(tag==='tail') {
        const d=plume(-z,y), core=bolt(-z,y)
        // Wrap a narrow gold vein around the rear ridge, inside the red edge.
        const back=fade(-.014,.007,rearBolt(X,y)+.016*brush)*fade(.07,.49,-n[2])
        const heat=max(.95*back,fade(-.016,.011,core+.024*brush))
        c=mix([149,32,13],[255,99,4],fade(-.012,.062,d+.04*brush+.026*max(0,-n[2])))
        c=mix(c,[255,206,27],heat)
        const glow=fade(.737,.866,y)*(.08+.22*fade(0,.08,d)+.7*heat)
        emission=[glow*.75,glow*(.066+.34*heat),.013*glow]
        if(fur==='stem') c=mix(dark,c,fade(.722,.795,y))
      } else if(['gold','ember','red','sun','cinder'].includes(fur)) {
        const t=fade(-.97,0,along/length+.13*brush)
        const fire=fur==='sun'||fur==='gold'
        const base=fur==='sun'?[185,68,11]:fur==='red'?[83,19,15]:[134,33,11]
        const end=fire?[255,199,29]:fur==='red'?[205,53,12]:[255,128,10]
        const middle=fire?[255,131,7]:fur==='red'?[159,35,8]:[218,60,6]
        c=mix(mix(base,middle,fade(.03,.6,t+.22*high)),end,fade(.31,1,t+.16*high))
        // A light stroke breaks across the planes of the swept locks.
        const facet=abs(n[1]-.36*n[2]-.19)
        shade*=(.72+.32*high)*(.95+.19*fade(.32,.03,facet+.29*brush))
        if(fire) emission=[.077*t,.028*t,.001*t]
      } else if(fur==='bib'||fur==='belly'||fur==='cheek'||fur==='crown'||fur==='tuft') {
        c=cream
        if(fur==='cheek') shade*=.88+.08*fade(.905,.99,y)
      } else if(tag.startsWith('ear')) {
        const inner=.051-.305*(y-1.15)-abs(x-.134-.34*(y-1.15))
        const front=fade(.391,.424,z+.53*(y-1.15))
        c=mix(dark,[161,65,17],fade(1.34,1.158,y)*front)
        c=mix(c,cream,front*fade(.001,.012,inner+.027*brush)*fade(1.134,1.183,y))
      } else if(tag==='head') {
        const q=x+.57*(.601-z)
        if(fur==='fang') {
          c=mix([186,141,109],[255,245,217],fade(.901,.86,y))
          roughness=.34
        } else if((fur==='nose'||z>.684) && y>.906+.44*x && y<.964-.21*x) {
          c=mix([22,15,21],[73,49,43],fade(.927,.956,y))
          c=mix(c,[10,5,9],fade(.01,.005,hypot(x-.026,y-.937)))
          roughness=.24
        } else {
          const cheek=fade(.008,-.004,y-.941-.24*x+.04*brush)
          c=mix(c,cream,max(cheek,fur==='muzzle'||fur==='chin'?1:0))
          if(z>.494) {
            const h=y-1.009
            c=mix(c,dark,fade(-.003,.003,blaze(x,y)))
            c=mix(c,dark,fade(-.004,.003,cheekStripe(q,y)))
            c=mix(c,ink,fade(-.004,.002,liner(q,y)))
            const a=(q-.08)/.048, b=(h-.42*(q-.08))/.024
            const r=hypot(a,b)
            if(r<1.04 && y<1.011+.76*(q-.055)) {
              const rim=fade(.77,1.015,r)
              const pupil=fade(.022,.016,hypot(q-.08,.77*(h-.008)))
              const dot=fade(.007,.004,hypot(Math.sign(X)*(q-.08)+.009,h-.009))
              const glint=fade(.005,.002,hypot(Math.sign(X)*(q-.08)-.012,h+.01))
              const light=.15*(1-rim)*(1-pupil)*(1-dot)
              c=mix([220,61,1],[255,186,20],fade(.012,-.017,h))
              c=mix(c,[20,9,13],max(rim,pupil))
              c=mix(c,[255,255,241],max(dot,glint))
              return {color:c.map(a=>(a/255)**2.2),normal:n,roughness:.21,metallic:0,emission:[light,.5*light,.012*light]}
            }
          }
          if(z>.56) {
            const line=.88+.009*fade(.015,.052,x)+.024*fade(.658,.581,z)-.012*fade(.601,.568,z)
            const lip=fade(.008,.003,abs(y-line))*fade(.559,.598,z)
            const seam=fade(.005,.001,x)*fade(.874,.89,y)*fade(.68,.697,z)
            c=mix(c,ink,max(lip,seam))
          }
        }
      } else if(fur==='claw') {
        const heat=fade(.059,.008,y)
        c=mix([186,42,3],[255,143,11],heat*.7+high*.3)
        emission=[.215+.158*heat,.021+.069*heat,.002]
        roughness=.36
      } else {
        const belly=.56+.12*z-.43*x+.017*sin(27*z+25*x)
        if(tag==='body') c=mix(c,cream,fade(.005,-.011,y-belly+.075*brush))
        const rear=fade(-.41,-.51,z)
        const h=y+.018*brush+.23*max(0,.147-x)+rear*(.05-.74*abs(x-.166))
        if(h>.297) {
          let d=-1
          for(const stripe of stripes) d=max(d,stripe(z+.014*brush,h))
          if(z>.297 && tag!=='body') {
            const slash=.034-abs(h-.449-1.12*(x-.19))-.38*abs(x-.201)
            d=max(d,max(slash,foreStripe(x,h))-max(0,.338-z)*.72)
          }
          if(tag==='body' && z<-.3) d=min(d,x-.072+.72*(y-.61))
          c=mix(c,dark,fade(-.004,.004,d))
        }
        const heel=rearStep(tag,y)
        const boot=.293+.046*sin(66*x+14*z)+.18*(x-.17)-.28*(z-heel-(z>0?.24:-.54))
        if(fur==='boot') c=dark
        else if(fur!=='cuff' && y<.41) c=mix(c,dark,fade(.007,-.005,y-boot+.05*brush))
      }
      const gap=field.sdf(X+.06*n[0],y+.06*n[1],z+.06*n[2])-distance
      shade*=1-.35*fade(.061,.002,gap)
      const light=.89*shade*(1+1.19*brush+.09*grain+.075*warp)
      return {color:c.map(a=>min(1,a*light/255)**2.2),normal:n,roughness:roughness+.066*grain,metallic:0,emission}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.71,-.09],dist:3.9,pitch:.11,yaw:.53}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3
      pup.pose.head={rot:[1.8*sin(a),3.4*sin(a),1.2*sin(2*a)]}
      pup.pose.tail={rot:[2.5*sin(2*a),10*sin(a),3*sin(a)]}
      pup.pose.earL={rot:[0,0,-11*(.5+.5*sin(a))**25]}
      pup.pose.earR={rot:[0,0,8*(.5+.5*sin(a-.56))**24]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:3,pose}]})
    // Keep only the anchor joints. Remap the hierarchy, animation and skin together.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,10)
    if(model.joints.length!==9 || skin.some(row=>
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6 ||
      row.some(([i,w])=>i<0 || i>=9 || w<0 || !Number.isFinite(w))))
      throw new Error('Incomplete Flarefang skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'flarefang',name:'Flarefang',seed:81,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
