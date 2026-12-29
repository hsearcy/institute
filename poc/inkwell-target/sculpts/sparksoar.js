const { fade, mix, portrait, strokes, finish } = require('./starter-finish')
const { abs, cos, hypot, max, min, PI, sin, sign } = Math
const tau = 2 * PI

function connectedSurface({ points, faces }) {
  const parents = points.map((_, i) => i)
  function root(i) {
    while (parents[i] !== i) i = parents[i] = parents[parents[i]]
    return i
  }
  for (const [a, b, c] of faces) {
    const r = root(a)
    parents[root(b)] = r
    parents[root(c)] = r
  }
  const counts = new Map()
  for (let i = 0; i < points.length; i++) counts.set(root(i), (counts.get(root(i)) || 0) + 1)
  const [main, size] = [...counts].sort((a, b) => b[1] - a[1])[0]
  if (size < points.length * 0.99) throw new Error('Disconnected Sparksoar part')
  const kept = [], ids = points.map((p, i) => (root(i) === main ? kept.push(p) - 1 : -1))
  return { points: kept, triangles: faces.filter(f => ids[f[0]] >= 0).map(f => f.map(i => ids[i])) }
}

module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  function build(seed, options) {
    const B = makeBuilder(seed), S = K.sculpt(makeSculpt(B)), tags = K.deform.tags(S)
    const parts = {}, weightZones = []
    function joint(name, pivot, radius) {
      const parent = name === 'body' ? undefined : 'body'
      parts[name] = { pivot, parent, slices: 1 }
      if (parent) weightZones.push({ a: parent, b: name, center: pivot, radius })
    }
    joint('body',[0,.45,0])
    joint('head',[0,.807,.056],.092)
    joint('tail',[0,.392,-.1],.102)
    for (const s of [1,-1]) joint(s>0?'armL':'armR',[s*.117,.738,.01],.102)
    for (const s of [1,-1]) joint(s>0?'legL':'legR',[s*.099,.367,0],.108)

    const coat={r:[1,2,3,4]}, res=.019
    const body=S.grp(.037), face=S.grp(.022), bib=S.grp(.012), tail=S.grp(.014)
    const ball=(tag,p,r,group)=>S.ball(p,r,coat,{tag,res,...group})
    const sweep=(tag,path,r,end,group)=>S.tube(path,r,end,coat,{tag,res,...group})
    const lock=(tag,path,r)=>sweep(tag,path,t=>.006+(r-.006)*(1-t*t),0,
      tag==='chest'?bib:tag==='tail'?tail:undefined)
    ball('body',[0,.424,-.016],[.128,.134,.12],body)
    ball('body',[0,.546,0],[.11,.188,.105],body)
    ball('body',[0,.697,.019],[.136,.132,.122],body)
    sweep('body',[[0,.74,.024],[0,.862,.074]],.085,.074,body)
    lock('chest',[[0,.76,.123],[0,.701,.163],[0,.598,.148]],.059)
    lock('chest',[[0,.76,.159],[0,.731,.193],[0,.683,.211]],.029)

    ball('head',[0,.966,.072],[.154,.151,.145],face)
    ball('head',[0,.91,.135],[.135,.085,.098],face)
    ball('head',[0,.888,.197],[.076,.061,.056],face)
    ball('nose',[0,.922,.264],[.025,.014,.016])
    lock('crest',[[-.022,1.089,.09],[.001,1.123,.071],[.017,1.156,.04]],.028)
    lock('crest',[[-.016,1.091,.106],[.02,1.119,.096],[.054,1.126,.062]],.029)
    lock('crest',[[.003,1.085,.125],[.03,1.099,.133],[.065,1.098,.126]],.021)

    const hollow={}
    const hem=(x,y)=>.29-hypot(.46-x,y-.272)
    const camber=(x,y)=>.024+.07*(x-.22)-.041*fade(.646,.42,y)+.056*fade(.435,.302,y)-.012*sin(16*(x-.12))
    for (const s of [1,-1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side, ear='ear'+side
      const p=(x,y,z)=>[s*x,y,z]
      ball('head',p(.076,.98,.186),[.064,.078,.043],face)
      ball('head',p(.032,.909,.236),[.046,.031,.031],face)
      ball('head',p(.102,.91,.135),[.064,.055,.08],face)
      lock('head',[p(.116,.912,.145),p(.153,.924,.119),p(.19,.949,.081)],.034)
      lock('head',[p(.115,.898,.124),p(.151,.898,.104),p(.18,.914,.072)],.031)
      lock('head',[p(.117,.949,.03),p(.17,.947,.008)],.024)
      const shell=S.tube([p(.121,1.017,.056),p(.153,1.083,.03),p(.183,1.157,.009),p(.198,1.233,-.011)],
        t=>.008+.059*sin(PI*(.31+.69*t)),0,coat,{hold:true})
      hollow[ear]=S.tube([p(.145,1.036,.113),p(.166,1.093,.077),p(.187,1.155,.051),p(.196,1.212,.021)],
        t=>.009+.04*sin(PI*(.38+.62*t)),0,coat,{hold:true})
      S.join('cut',shell,[hollow[ear]],{tag:ear,k:.012,r:.007,res})
      lock(ear,[p(.182,1.067,.008),p(.213,1.084,0),p(.232,1.125,-.013)],.031)
      lock(ear,[p(.196,1.136,0),p(.22,1.165,-.012),p(.221,1.203,-.024)],.02)

      lock('chest',[p(.04,.75,.128),p(.066,.699,.155),p(.057,.633,.168)],.037)
      lock('chest',[p(.059,.757,.121),p(.09,.726,.133),p(.102,.68,.126)],.031)
      lock('body',[p(.088,.747,-.006),p(.13,.776,-.015),p(.165,.78,-.022)],.031)
      sweep(arm,[p(.102,.742,.011),p(.196,.68,.014),p(.289,.629,.025),p(.4,.577,.038)],
        t=>.054-.028*t+.005*sin(PI*max(0,3*t-1)),0,body)
      lock(arm,[p(.235,.664,.011),p(.278,.66,.012),p(.313,.648,.017)],.027)
      const paw=S.grp(.009)
      ball(arm,p(.427,.572,.04),[.043,.034,.029],paw)
      sweep(arm,[p(.417,.588,.046),p(.443,.62,.055),p(.47,.615,.067)],.018,.01,paw)
      for (const i of [-1,0,1]) {
        sweep(arm,[p(.448+.014*i,.561+.015*i,.041),p(.483+.035*i,.54+.032*i,.048),
          p(.493+.046*i,.515+.038*i,.065)],.017,.01,paw)
      }

      // Round the solid cross section into a rolled trailing edge.
      const web=ball('wing'+side,p(.245,.503,0),.29,body)
      web.sd=(X,y,z)=>{
        const x=s*X
        const edge=max(.087-x,x-.403,.299-y,y-.744+.54*(x-.1),hem(x,y))
        const depth=abs(z-camber(x,y))-.024-.004*fade(-.039,-.014,edge)
        return hypot(max(0,edge+.019),max(0,depth+.019))+min(0,max(edge,depth)+.019)-.019
      }

      sweep(leg,[p(.093,.382,-.025),p(.134,.319,.031),p(.154,.248,.079)],.063,.05,body)
      ball(leg,p(.138,.303,.041),[.059,.078,.066],body)
      sweep(leg,[p(.153,.251,.073),p(.153,.206,.016),p(.141,.154,-.06)],.048,.033,body)
      sweep(leg,[p(.142,.151,-.057),p(.153,.093,-.029),p(.17,.052,.004)],.032,.041,body)
      const foot=S.grp(.012)
      ball(leg,p(.177,.048,.034),[.059,.043,.073],foot)
      for (const i of [-1,0,1]) {
        const tip=.143-.018*abs(i)-.01*i
        sweep(leg,[p(.18+.031*i,.047,.057),p(.194+.045*i,.042,tip-.034),
          p(.199+.054*i,.025,tip)],.027,.014,foot)
      }
    }

    sweep('tail',[[0,.394,-.091],[-.015,.357,-.191],[-.048,.284,-.273],[-.108,.208,-.362],
      [-.18,.162,-.445],[-.263,.151,-.527],[-.335,.182,-.601],[-.379,.26,-.65],
      [-.381,.326,-.673],[-.337,.382,-.681]],t=>.052+.024*fade(0,.64,t)-.069*fade(.72,1,t),0,tail)
    lock('tail',[[-.324,.189,-.591],[-.406,.217,-.643],[-.45,.318,-.681]],.053)
    lock('tail',[[-.337,.224,-.607],[-.335,.274,-.633],[-.296,.324,-.628]],.039)
    lock('tail',[[-.259,.128,-.544],[-.342,.134,-.625],[-.426,.19,-.688]],.035)
    lock('tail',[[-.145,.173,-.401],[-.213,.207,-.46],[-.237,.247,-.476]],.038)
    lock('tail',[[-.09,.198,-.345],[-.136,.13,-.414],[-.178,.104,-.464]],.046)

    const eyes=portrait(.076,.978,.037,.044,[212,132,29])
    const faceX=(X,z)=>sign(X)*(.076+.915*(abs(X)-.076)-.4*(z-.229))
    const lip=x=>.885+4.8*x*x
    const opening=(x,y)=>max(y-lip(x),.851+18*x*x-y)
    function depth(X,y,z) {
      if (z<.14 || y<.81 || y>1.07) return 0
      return fade(.14,.19,z)*(eyes.depth(faceX(X,z),y)-.006*fade(.005,-.01,opening(X,y)))
    }

    // Signed distance to a branching, tapered brush stroke.
    function bolt(x,y,path) {
      let d=1
      for (let i=1;i<path.length;i++) {
        const [a,b,r]=path[i-1], [c,e,w]=path[i], dx=c-a, dy=e-b
        const t=min(1,max(0,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)))
        d=min(d,hypot(x-a-t*dx,y-b-t*dy)-r-t*(w-r))
      }
      return d
    }
    const veins=[
      [[.146,.618,0],[.2,.541,.005],[.21,.568,.0045],[.241,.529,.004],[.269,.523,0]],
      [[.24,.53,.004],[.257,.555,.003],[.293,.544,0]],
      [[.199,.548,0],[.219,.501,.004],[.19,.481,.0035],[.171,.426,0]],
      [[.193,.486,.003],[.183,.491,.002],[.16,.523,0]]
    ]
    const sparks=[
      [[.154,1.065,0],[.188,1.122,.005],[.171,1.12,.004],[.202,1.19,0]],
      [[.181,1.138,.003],[.201,1.144,.002],[.216,1.17,0]]
    ]
    const cream=[244,232,212], navy=[38,46,66], gold=[246,190,46]
    let mesh,field
    function sampleSurface([X,y,z],n,ao) {
      const x=abs(X), {tag}=field.surfaceAt(X,y,z)
      const wash=B.n3(X*9,y*9,z*9)-.5
      let brush=strokes(B,X*1.6+.02*sin(11*y+3*z),y,1.6*z)+.36*strokes(B,3*X,2*y,3*z)
      const h=y+.053*brush
      const down=mix([203,184,157],cream,fade(-.95,.14,n[1]+.32*wash))
      const fur=mix([61,81,105],[133,161,189],fade(-.87,.94,n[1]+.33*wash+.23*(h-.55)))
      let c=fur, roughness=.72, glow=0, line=1
      if (tag.startsWith('wing')) {
        const front=fade(-.018,.018,z-camber(x,y)+.008*n[2])
        const rim=fade(-.032,-.014,hem(x,y)+.013*brush)
        const light=fade(.58,.385,h+.24*(x-.2))
        const olive=mix([92,122,48],[157,188,88],light)
        c=mix(mix(navy,[51,64,90],light),olive,front*(1-rim))
        // Carry the cuff and hip fur across the ends of the rolled hem.
        const cuff=fade(.332,.38,x+.04*brush)
        const hip=fade(.396,.341,h)
        c=mix(mix(c,navy,cuff),fur,hip)
        line=min(...veins.map(path=>bolt(x,y,path)))
      } else if (tag.startsWith('ear')) {
        const bowl=fade(.011,.001,hollow[tag].sd(X,y,z))*fade(-.019,.004,z)
        c=mix(c,mix([170,91,88],[249,169,122],fade(1.03,1.15,h)),bowl)
        const tip=fade(1.108,1.185,h+.21*(x-.18)+.013*sin(203*(x-.41*y)))
        c=mix(c,gold,tip)
        glow=.106*tip
        line=min(...sparks.map(path=>bolt(x,y,path)))
      } else if (tag==='tail') {
        const along=.65*x-.76*z, cross=.76*x+.65*z
        brush=strokes(B,cross*2,along+y,y-.6*along)
        c=mix(c,down,fade(-.14,-.42,n[1]+.35*brush))
        const t=along+.66*y+.031*sin(111*cross+18*y)+.024*sin(73*y-37*along)+.08*brush
        const tip=fade(.729,.792,t)
        c=mix(c,mix([216,138,30],gold,fade(.76,.934,t)),tip)
        glow=.12*tip
      } else if (tag==='head' || tag==='crest' || tag==='nose') {
        brush=strokes(B,1.8*y-.36*x+.018*wash,X,1.45*z)
        const u=faceX(X,z)
        const mask=hypot((abs(u)-.076+.08*(y-.98))/.057,(y-.977)/.081)
        const cheeks=fade(.947,.931,y-.013*fade(.08,.16,x)+.04*brush)*fade(-.012,.04,z)
        c=mix(c,down,max(cheeks,fade(1.09,.91,mask+.17*brush)*fade(.143,.188,z)))
        const width=min(.051,.465*(y-1.008+.028*fade(.085,-.056,z)))
        c=mix(c,navy,fade(width+.006,width-.004,x+.047*brush)*(tag==='crest' ? fade(1.112,1.085,y+.21*X) : 1))
        if (z>.151) {
          const eye=eyes.paint(u,y,n)
          if (eye) return {...eye,roughness:.26}
          c=mix(c,[79,42,21],eyes.shadow(u,y))
          const brow=hypot((abs(u)-.078)/.041,(y-1.034+10*(abs(u)-.079)**2)/.0045)
          c=mix(c,navy,fade(1.2,.7,brow))
          const d=opening(x,y), lipLine=abs(y-lip(x))
          const smile=max(fade(.005,.001,d),fade(.006,.002,lipLine)*fade(.07,.059,x),
            fade(.006,.003,hypot(x-.064,y-.903)),fade(.005,.001,x)*fade(.879,.888,y)*fade(.927,.903,y))
          c=mix(c,[66,29,31],smile*fade(.19,.215,z))
          const tongue=fade(.877,.861,y+15*x*x)
          c=mix(c,mix([141,49,55],[255,166,156],tongue),fade(-.002,-.008,d)*fade(.19,.215,z))
          const nose=hypot(x/.028,(y-.922)/.016)+.22*fade(.922,.907,y)
          const pink=fade(1.11,.85,nose)*fade(.25,.263,z)
          c=mix(c,mix([133,54,58],[249,153,145],fade(.906,.936,y)),pink)
          roughness-=.39*pink
        }
      } else if (tag==='chest') {
        c=down
      } else if (tag.startsWith('arm')) {
        brush=strokes(B,1.6*y+.86*x,x,z*2)
        c=mix(c,down,fade(.713,.69,h+.54*(x-.1))*fade(.003,.04,z))
        c=mix(c,navy,fade(.336,.408,x+.056*brush))
        c=mix(c,[168,143,115],max(fade(.051,.066,z)*fade(.433,.453,x),fade(.451,.469,x)*fade(.604,.616,y)))
      } else {
        const belly=fade(.1,.075,x+.04*brush+.048*fade(.46,.29,y))*fade(.301,.361,y)*fade(.017,.063,z)
        const thigh=fade(.097,.05,x+.04*brush)*fade(.196,.31,h)*fade(-.055,.019,z)
        c=mix(c,down,max(belly,thigh))
        if (tag.startsWith('leg')) {
          c=mix(c,navy,fade(.246,.139,h+.25*z))
          c=mix(c,[168,143,115],fade(.105,.133,z+.39*abs(x-.199))*fade(.056,.029,y))
        }
      }
      const spark=fade(.002,-.002,line+.004*brush)
      c=mix(c,gold,.36*fade(.019,0,line))
      c=mix(c,[255,240,153],spark)
      glow+=.34*spark+.07*fade(.017,0,line)
      const shade=(.81+.52*brush+.052*wash)*(.38+.62*ao)*(1-.18*fade(.06,0,y))
      return {color:c.map(q=>min(1,q*shade/255)**2.2),normal:n,roughness,metallic:0,
        emission:[glow,.57*glow,.07*glow]}
    }

    if (options) {
      field=S.modelSource().field
      const bounds={min:[-.566,-.021,-.759],max:[.566,1.28,.322]}, resolution=.0105
      const raw=K.model.fromSdf((x,y,z)=>{
        const d=max(.0177-y,field.sdf(x,y,z))
        return d<0?min(-.00015,d):max(.00015,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1800000})
      const target=options.targetTriangles??14500
      const reduced=K.procedural.geometry.simplifyQEM(connectedSurface(raw),
        {target,minNormal:.18,maxPairs:7600000})
      if (reduced.status!=='ok' || reduced.triangles.length!==target)
        throw new Error('Sparksoar reduction failed: '+reduced.status)
      // A closed triangular surface without handles has V - F/2 = 2.
      if (reduced.points.length-target/2!==2) throw new Error('Unexpected Sparksoar mesh topology')
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Sparksoar',fur:false,resolution,bounds,topology})
      finish(mesh,field,sampleSurface,depth)
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.62,-.14],dist:3.1,pitch:.1,yaw:.45}})
    const owners={chest:'body',nose:'head',crest:'head',earL:'head',earR:'head',wingL:'body',wingR:'body'}
    const owner=tag=>owners[tag]??tag
    for (const name in parts) parts[name].ids=tags.of(...Object.keys(tags).filter(t=>owner(t)===name))
    const duration=2.5
    function pose(t,dt,pup) {
      const a=t*tau/duration
      pup.pose.head={rot:[2.6*sin(a),3.7*cos(a),2.1*sin(a)]}
      pup.pose.tail={rot:[5*cos(a),9*sin(a),3.5*sin(2*a)]}
      pup.pose.armL={rot:[1.2*cos(a),0,3*sin(a)]}
      pup.pose.armR={rot:[1.2*cos(a),0,-3*sin(a)]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if (!mesh) return world
    mesh.partTags=mesh.partTags.map(owner)
    const clips=[{name:'Idle',duration,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    const names=Object.keys(parts)
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if (anchors.includes(-1)) throw new Error('Missing Sparksoar joint')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    const idle=model.animations.find(clip=>clip.name==='Idle')
    if (!idle?.frames.length) throw new Error('Missing Sparksoar Idle')
    for (const frame of idle.frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    mesh.points.forEach(([X,y],i)=>{
      // Use the same blend on both sides of the wing and across the arm seam.
      if (abs(X)<.09 || y<.288 || y>.793 || mesh.partTags[i]==='tail') return
      const side=X>0?'L':'R'
      const span=fade(.09,.184,abs(X))
      const arm=span*fade(.369,.707-.48*(abs(X)-.1),y)
      const leg=fade(.476,.298,y)*(1-arm)*fade(.05,.134,abs(X))
      skin[i]=[[0,1-arm-leg],[names.indexOf('arm'+side),arm],[names.indexOf('leg'+side),leg]]
    })
    if (model.joints.length!==7 || skin.some(row=>!row.length || row.length>4 ||
      row.some(([i,w])=>i<0 || i>=7 || w<0 || !Number.isFinite(w)) ||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6)) throw new Error('Incomplete Sparksoar skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'sparksoar',name:'Sparksoar',seed:91,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
