const { fade, mix, strokes, finish } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI } = Math

// A sliver at the tip of a kelp blade can straddle a single tetrahedron.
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
  if(size<.99*points.length) throw new Error('Detached Tidewarden part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

// The irises face slightly outwards. Both highlights face the same light.
const eyeU=(x,z)=>(.89*(abs(x)-.102)-.456*(z-.66))/.037
const eyeV=y=>(y-1.189)/.036
const orbit=(x,y,z)=>hypot(eyeU(x,z),eyeV(y))
function depth(x,y,z) {
  const r=orbit(x,y,z)
  return (.009*fade(1.03,0,r)-.005*fade(.46,0,abs(r-1)))*fade(.565,.626,z)
}
function eye(X,y,z,r,n) {
  const u=eyeU(X,z), v=eyeV(y)
  const iris=hypot((u+.08)/.818,(v-.01)/.97)
  const pupil=hypot((u+.09)/.586,(v-.09)/.68)
  let c=mix([78,42,21],[228,142,42],fade(.4,-.85,v))
  c=mix(c,[48,33,22],fade(.84,1,iris))
  c=mix(c,[255,243,209],fade(.99,1.07,iris))
  c=mix(c,[45,21,18],fade(.96,.99,r+.115*v))
  c=mix(c,mix([24,13,16],[75,46,28],fade(.03,.64,v)),fade(1.05,.91,pupil))
  const dx=Math.sign(X)*u
  const flash=max(fade(.254,.18,hypot(dx+.27,v-.36)),fade(.142,.087,hypot(dx-.32,v+.34)))
  c=mix(c,[255,255,255],flash)
  const sheen=.047*fade(1,.73,iris)*fade(.94,1.1,pupil)*fade(.28,-.62,v)
  return {color:c.map(a=>(a/255)**2.2),normal:n,metallic:0,roughness:.24,
    emission:[.28*flash+sheen,.28*flash+.48*sheen,.28*flash+.12*sheen]}
}

module.exports = ({makeBuilder,makeSculpt,KIT:K}) => {
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const coat={r:[1,2,3,4]}, res=.024
    const ball=(tag,p,r,k=.03)=>S.ball(p,r,coat,{tag,k,res})
    const sweep=(tag,p,r,end,k=.02)=>S.tube(p,r,end,coat,{tag,k,res})
    // Leave a full shoulder on each lock before tapering it to a soft point.
    const lock=(tag,p,r,k=.01)=>sweep(tag,p,t=>.008+(r-.008)*(1-t*t),0,k)
    const parts={}, weightZones=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.56,0])
    joint('head',[0,.974,.436],'body',.202)
    joint('tail',[0,.535,-.46],'body',.18)
    for(const s of [1,-1]) joint(s>0?'earL':'earR',[s*.19,1.234,.498],'head',.094)

    ball('body',[0,.555,0],[.243,.244,.566])
    ball('body',[0,.593,.29],[.26,.326,.267],.082)
    ball('body',[0,.558,-.302],[.246,.25,.263],.081)
    sweep('body',[[0,.594,.31],[0,.79,.37],[0,1.067,.441]],.24,.176,.066)
    ball('body',[0,.609,.415],[.188,.273,.184],.058)
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', front='legF'+side, back='legB'+side
      joint(front,[s*.187,.54,.31],'body',.205)
      joint(back,[s*.184,.52,-.323],'body',.216)
      lock('body',[[s*.135,.996,.42],[s*.168,.928,.403],[s*.212,.884,.378]],.053,.021)
      lock('body',[[s*.094,.918,.517],[s*.125,.861,.53],[s*.129,.796,.57]],.049,.017)
      ball(front,[s*.184,.49,.304],[.12,.224,.153],.053)
      sweep(front,[[s*.191,.45,.295],[s*.185,.27,.301],[s*.18,.091,.335]],.114,.066,.027)
      ball(back,[s*.181,.444,-.326],[.14,.219,.166],.055)
      sweep(back,[[s*.181,.381,-.304],[s*.202,.208,-.421],[s*.202,.094,-.365]],.119,.071,.03)
      for(const [tag,x,z] of [[front,s*.18,.368],[back,s*.202,-.327]]) {
        ball(tag,[x,.066,z],[.098,.065,.116],.022)
        for(const i of [-1.5,-.5,.5,1.5]) {
          ball(tag,[x+.059*i,.047,z+.097-.023*abs(i)],[.035,.046,.073],.006)
          lock(tag,[[x+.059*i,.052,z+.14-.023*abs(i)],[x+.063*i,.03,z+.187-.023*abs(i)]],.018,.004)
        }
        // Flare the plate towards the elbow and roll both edges outwards.
        const fore=tag===front
        function plate(X,y,Z) {
          const u=s*(X-x), v=Z-(fore?.323-.139*(y-.127):-.381-.316*(y-.127))
          const a=Math.atan2(u,v), wave=cos(a-.62)
          const high=(fore?.329:.243)+(fore?.044:.014)*wave+.009*cos(2*a-1.24)
          const low=.126-.009*wave
          return {u,v,a,high,low}
        }
        S.box([x,fore?.25:.194,fore?.312:-.402],[.165,.169,.176],{...coat,plate},
          {tag:tag.replace('leg','greave'),res,k:.004}).sd=(X,y,Z)=>{
          const {u,v,a,high,low}=plate(X,y,Z)
          const edge=min(high-y,y-low), t=fade(low,high,y)
          const radius=.083+(fore?.035:.021)*t+.005*fade(.019,.007,edge)+.009*fade(.43,0,abs(a))
          const d=hypot(u,v*(fore?.95:1.01))-radius
          return hypot(max(0,d+.009),max(0,.009-edge))+min(0,max(d,-edge)+.009)-.009
        }
      }
    }

    ball('head',[0,1.145,.478],[.213,.19,.203],.052)
    ball('head',[0,1.066,.591],[.165,.095,.153],.046)
    ball('head',[0,1.049,.671],[.103,.065,.106],.022)
    for(const s of [1,-1]) {
      ball('head',[s*.105,1.099,.574],[.111,.088,.12],.042)
      for(const [y,dy,x] of [[1.135,.026,.263],[1.103,-.007,.267],[1.076,-.042,.237]])
        lock('head',[[s*.154,y,.597],[s*.204,y,.56],[s*x,y+dy,.49]],.036,.009)
      ball('head',[s*.096,1.195,.618],[.061,.059,.046],.042)
      ball('head',[s*.05,1.082,.694],[.082,.057,.089],.035)
      const ear=s>0?'earL':'earR'
      const shell=S.ball([s*.188,1.224,.501],[.053,.059,.046],coat,{hold:true})
      const hollow=S.ball([s*.208,1.225,.536],[.034,.04,.031],coat,{hold:true})
      S.join('cut',shell,hollow,{tag:ear,k:.012,r:.006,res})
    }
    ball('nose',[0,1.129,.776],[.052,.031,.032],.007)
    ball('nose',[0,1.115,.778],[.034,.022,.026],.008)
    lock('head',[[.031,1.304,.49],[.004,1.331,.472],[-.039,1.364,.437]],.027)
    lock('head',[[.016,1.303,.533],[-.021,1.328,.52],[-.065,1.34,.486]],.026)

    // Fit the cord to the actual chest before adding the mantle.
    const skinField=S.modelSource().field
    const cord=Array.from({length:33},(_,i)=>{
      const a=(i-16)*.095, y=.723+.118*(1-cos(a))
      let lo=0,hi=.41
      for(let j=0;j<12;j++) {
        const r=(lo+hi)/2
        if(skinField.sdf(r*sin(a),y,.36+r*cos(a))<0) lo=r
        else hi=r
      }
      return [(lo+.008)*sin(a),y,.36+(lo+.008)*cos(a)]
    })
    sweep('cord',cord,.018,.018,.005)
    for(const i of [-2,-1,0,1,2]) {
      const [x,y,z]=cord[16+i*5], a=i*.475, size=[.072,.055,.046][abs(i)]
      function shell(X,Y,Z) {
        const u=((X-x)*cos(a)-(Z-z)*sin(a))/size, v=(y-Y)/size+.31
        const w=((X-x)*sin(a)+(Z-z)*cos(a)-.016)/size
        const flute=cos(18*Math.atan2(u,max(.06,v)))
        return {u,v,w,flute}
      }
      S.box([x,y-.46*size,z],[.113,.106,.11],{...coat,shell},{tag:'shells',res,k:.004}).sd=(X,Y,Z)=>{
        const {u,v,w,flute}=shell(X,Y,Z)
        const width=.36+.55*fade(-.29,1.08,v)
        return size*.5*(hypot(u/width,v-.76,w/.52)-1-.068*flute*fade(.24,1,v))
      }
    }

    // Lay a scalloped blade in its own curved frame, with a raised fold down the middle.
    const V=K.V
    function blade(base,tip,normal,arch,width,phase) {
      const axis=V.sub(tip,base), length=V.len(axis), along=V.norm(axis)
      const across=V.norm(V.cross(along,normal)), out=V.cross(across,along)
      function leaf(x,y,z) {
        const X=x-base[0], Y=y-base[1], Z=z-base[2]
        const dot=d=>X*d[0]+Y*d[1]+Z*d[2]
        const t=dot(along)/length, f=max(0,min(1,t))
        const ripple=sin(f*PI*5+phase)
        const u=dot(across)-.011*ripple
        const v=dot(out)-arch*sin(f*PI)-.01*sin(f*PI*4+phase)-.009*fade(.025,0,abs(u))
        const w=width*(.79+.14*sin(PI*f)+.122*cos(8*PI*f+phase))*(1-.84*fade(.58,1,f))
        return {t,u,v,w}
      }
      const center=V.mad(base,axis,.5)
      S.box(center,axis.map(d=>abs(d)*.5+.159),{...coat,leaf,phase},{tag:'kelp',res,k:.009}).sd=(x,y,z)=>{
        const {t,u,v,w}=leaf(x,y,z)
        const end=length*max(0,-t,t-1)
        return hypot(max(0,abs(u)-w+.016),v,end)-.022
      }
    }
    for(const s of [-1,1]) {
      const rows=[
        [.181,.836,.466, .322,.449,.376, .84,.54,.044,.05],
        [.191,.853,.393, .387,.518,.212, 1,.38,.077,.059],
        [.184,.869,.327, .352,.503,.016, 1,.32,.072,.065],
        [.156,.892,.275, .291,.614,-.167, .91,.51,.062,.068],
        [.115,.902,.241, .222,.681,-.278, .75,.74,.047,.063],
        [.061,.921,.219, .135,.76,-.32, .51,.96,.023,.059],
        [.174,.868,.427, .408,.727,.127, .96,.42,.053,.049],
        [.145,.915,.294, .311,.788,-.112, .76,.63,.054,.053]
      ]
      rows.forEach(([x,y,z,X,Y,Z,nx,ny,b,w],i)=>
        blade([s*x,y,z],[s*X,Y,Z],[s*nx,ny,0],b,w,i*1.83+.3*s))
    }
    blade([0,.938,.211],[0,.81,-.4],[0,1,0],.011,.067,1.5)

    const tail=[[0,.546,-.411],[-.014,.486,-.546],[-.063,.389,-.663],
      [-.134,.295,-.76],[-.226,.237,-.851],[-.327,.212,-.925],
      [-.431,.207,-.978],[-.527,.23,-1.009],[-.6,.283,-1.021],
      [-.636,.37,-1.017],[-.621,.464,-1.001],[-.575,.54,-.962]]
    sweep('tail',tail,t=>.156-.096*t-.048*t**6,0,.047)
    const ridge=tail.slice(1,8).map(([x,y,z],i)=>[x,y+.164-.013*i,z])
    sweep('fin',ridge,.039,.019,.014)
    for(let i=0;i<6;i++){
      const [x,y,z]=ridge[i], [u,v,w]=ridge[i+1]
      lock('fin',[[x,y-.038,z],[(x+u)/2,y+.019,(z+w)/2],[u,v+.052,w]],.041-.002*i)
    }
    lock('foam',[[-.337,.153,-.956],[-.518,.167,-1.029],[-.628,.214,-1.066],[-.719,.301,-1.074]],.049)
    lock('foam',[[-.518,.224,-1.052],[-.627,.283,-1.065],[-.686,.38,-1.074],[-.704,.463,-1.061]],.065)
    lock('foam',[[-.624,.324,-1.037],[-.646,.442,-1.033],[-.609,.543,-.982],[-.548,.606,-.936]],.063)
    lock('foam',[[-.603,.328,-.99],[-.577,.405,-.962],[-.525,.456,-.919]],.042)

    const cream=[225,219,195], ocean=[37,89,114], aqua=[61,130,145], deep=[26,57,80]
    function sampleSurface(p,n,ao) {
      const [X,y,z]=p, x=abs(X)
      const {material,tag}=field.surfaceAt(X,y,z)
      const wash=B.n3(7*X,6*y,5*z)-.5
      const flow=x+.016*sin(14*y+7*z)+.019*wash
      const brush=tag==='body'||tag==='tail'?strokes(B,y+.17*z+.017*wash,z,X):strokes(B,flow,y,z+.017*sin(9*y+5*X))
      const h=y+.067*brush
      let c, roughness=.76, metallic=0
      if(tag==='kelp') {
        const {t,u,w}=material.leaf(...p), edge=abs(u+.012*brush)
        c=mix([67,93,37],[146,169,73],fade(-.1,1,t+.09*sin(material.phase)))
        c=mix(c,[36,61,29],.52*fade(w-.017,w+.006,edge)+.21*fade(.44,1,cos(33*t-125*edge)))
        c=mix(c,[208,207,92],.46*fade(.012,.002,edge))
        c=mix(c,[46,62,23],.74*fade(.006,.001,abs(u-.006+.009*brush)))
        roughness=.62
      } else if(tag==='shells') {
        const {v,flute}=material.shell(...p)
        c=mix([164,124,86],[230,219,193],fade(-.12,.87,v))
        c=mix(c,[147,106,78],.56*fade(-.21,-1,flute+brush)*fade(.17,.62,v))
        c=mix(c,[242,236,221],.65*fade(0,1,flute+brush))
        roughness=.35
      } else if(tag==='cord') {
        c=mix([69,46,26],[193,145,81],fade(-1,1,sin(89*Math.atan2(X,z-.36)+181*y)+brush))
      } else if(tag.startsWith('greave')) {
        const {a,high,low}=material.plate(...p)
        const edge=min(high-y,y-low)+.006*brush
        const line=min(edge,abs(high-y-.078+.027*cos(3*a)))
        c=mix([22,44,67],[68,99,128],fade(-.37,.974,cos(3*a-.5)+brush))
        c=mix(c,[12,26,48],fade(.008,.001,abs(line-.016)))
        c=mix(c,[129,164,189],.65*max(fade(.012,.003,line),fade(.098,.009,abs(a))))
        metallic=.29+.16*fade(.02,0,edge)
        roughness=.4
      } else if(tag==='fin') {
        c=mix([64,91,37],[157,173,70],fade(-.2,1,n[1]+brush))
      } else if(tag==='tail'||tag==='foam') {
        const t=fade(-.41,-.888,z-.16*x)
        const spine=.529-.32*t+.046*fade(.44,.61,x)
        c=mix(ocean,aqua,fade(-.11,.091,h-spine))
        c=mix(c,cream,fade(-.049,-.073,h-spine-.008*t))
        const wave=x+.032*sin(54*y+22*z)+.029*sin(52*z)+.14*brush
        const foam=max(fade(.375,.687,wave),fade(.328,.452,wave)*fade(.238,.142,h))
        c=mix(c,mix([132,200,201],cream,fade(.157,.424,h-.09*sin(42*z+26*x))),foam)
        roughness=.64-.18*foam
      } else if(tag.startsWith('ear')) {
        c=mix(ocean,aqua,fade(1.16,1.28,h))
        const inner=hypot((x-.208)/.034,(y-1.225)/.04)
        c=mix(c,deep,fade(1.16,.82,inner)*fade(.469,.512,z))
      } else if(tag==='nose') {
        c=mix([12,21,33],[62,83,98],fade(1.107,1.16,y))
        c=mix(c,[9,13,19],fade(1.2,.5,hypot((x-.029)/.011,(y-1.123)/.007))*fade(.781,.795,z))
        c=mix(c,[204,233,245],.84*fade(1,.28,hypot((X+.012)/.023,(y-1.144)/.006))*fade(.789,.8,z))
        roughness=.26
      } else if(tag==='head') {
        c=mix(ocean,aqua,fade(1.024,1.306,h))
        const cheek=fade(1.158,1.132,h+.105*(z-.66)-.061*x+.004*sin(186*x+61*y))*fade(.431,.531,z+.104*brush+.011*sin(167*y+31*z)+.035*fade(1.07,.98,y))
        c=mix(c,cream,cheek)
        if(z>.575) {
          const r=orbit(x,y,z)
          c=mix(c,[68,46,32],.85*fade(1.41,.96,r))
          if(r<1.12) {
            const glass=eye(X,y,z,r,n), rim=fade(1,1.12,r)
            glass.color=mix(glass.color,c.map(v=>(v*ao*.84/255)**2.2),rim)
            glass.roughness+=.5*rim
            return glass
          }
          const brow=hypot((x-.089)/.029,(y-1.239-.4*(x-.089)+9*(x-.089)**2+.012*brush)/.013)
          c=mix(c,cream,fade(1.25,.64,brow))
        }
        const lip=1.033+6.2*(x-.053)**2+.003*brush
        const smile=min(abs(y-lip)+max(0,x-.123),hypot(x-.12,y-1.062)-.003)
        const seam=max(x,1.05-y,y-1.113)
        c=mix(c,[43,31,25],max(fade(.007,.002,smile),fade(.005,.001,seam))*fade(.674,.707,z))
        const dots=min(hypot(x-.069,y-1.083),hypot(x-.083,y-1.074),hypot(x-.09,y-1.092))
        c=mix(c,[108,83,56],.78*fade(.005,.002,dots)*fade(.69,.73,z))
      } else {
        c=mix(ocean,aqua,fade(.264,.847,h))
        const fringe=.016*sin(109*x+38*y)+.019*sin(143*y-52*z)+.175*brush
        const bib=fade(.361,.425,z-.78*x+fringe+.046*fade(.42,.71,y)-.039*fade(.79,1,y))
        const belly=fade(.445,.391,h+.29*x+.012*sin(19*z)+.056*fade(.15,.36,z))
        if(tag==='body') {
          c=mix(c,ocean,fade(.8,1.04,h))
          c=mix(c,cream,max(bib,belly))
        }
        else {
          c=mix(c,deep,fade(.217,.082,h))
          const toe=abs(x-(z>0?.18:.202)), front=z-(z>0?.368:-.327)
          const groove=fade(.011,.002,min(toe,abs(toe-.059)))*fade(.043,.1,front)
          c=mix(c,[6,23,35],groove*fade(.092,.051,y))
          c=mix(c,[102,121,125],fade(.157,.181,front+.38*toe)*fade(.066,.032,y))
        }
      }
      const light=ao*(.835-.022*n[1]+.64*brush*roughness+.052*wash)*(.86+.14*fade(0,.085,y))
      return {color:c.map(v=>min(1,v*light/255)**2.2),normal:n,roughness,metallic,emission:[0,0,0]}
    }

    const bounds={min:[-.81,-.043,-1.237],max:[.52,1.42,.86]}, resolution=.0135
    let mesh,field
    if(options) {
      field=S.modelSource().field
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(.017-y,field.sdf(x,y,z))
        return d<0?min(d,-.0002):max(d,.0002)
      },{bounds,resolution,method:'tetrahedra',maxCells:2000000}))
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM({points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??15000,minNormal:.18,maxPairs:6400000})
      if(status!=='ok') throw new Error('Tidewarden simplification failed: '+status)
      mesh=K.model.fromSculpt(S,{name:'Tidewarden',bounds,resolution,fur:false,
        topology:{points,faces:triangles,closed:true}})
    }
    S.bake()
    const world=B.finish({cam:{target:[-.12,.68,-.14],dist:4,pitch:.11,yaw:.48}})
    const owners={kelp:'body',fin:'tail',foam:'tail',shells:'body',cord:'body',nose:'head'}
    const owner=tag=>owners[tag]??tag.replace('greave','leg')
    for(const name in parts) parts[name].ids=tags.of(...Object.keys(tags).filter(t=>owner(t)===name))
    function pose(t,dt,pup) {
      const a=t*2*PI/3.2
      const rise=.008*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      for(const leg of ['legFL','legFR','legBL','legBR']) pup.pose[leg]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.25*sin(a-.3),2.6*sin(a),1.35*cos(a)]}
      pup.pose.tail={rot:[1.5*sin(2*a),7*sin(a),1.6*cos(a)]}
      pup.pose.earL={rot:[2*sin(2*a-.4),0,7*(.5+.5*sin(a))**10]}
      pup.pose.earR={rot:[2*sin(2*a-.7),0,-6*(.5+.5*sin(a-.5))**10]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    finish(mesh,field,sampleSurface,depth)
    mesh.partTags=mesh.partTags.map(owner)
    const clips=[{name:'Idle',duration:3.2,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Retain only the anchors. Parent indices and animation matrices share this order.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.some(i=>i<0)) throw new Error('Missing Tidewarden joint')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    // Counter the body rise at the feet without blending in any torso motion.
    mesh.points.forEach(([x,y,z],i)=>{
      if(y>=.09) return
      const leg='leg'+(z>0?'F':'B')+(x>0?'L':'R')
      if(mesh.partTags[i]!==leg) throw new Error('Unexpected part at paw height')
      skin[i]=weights[i]
    })
    model.meshes[0].weights=skin
    if(model.joints.length!==9 || skin.some(row=>!row.length || abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6 ||
      row.some(([i,w])=>i<0 || i>=9 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Tidewarden skin')
    return model
  }
  return {id:'tidewarden',name:'Tidewarden',seed:49,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
