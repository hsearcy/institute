const { fade, mix, strokes, finish } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI } = Math

// A sliver at a gill tip can straddle a single tetrahedron.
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
  if(size<.99*points.length) throw new Error('Detached Lanternox part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports = ({makeBuilder,makeSculpt,KIT:K}) => {
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const coat={r:[1,2,3,4]}, res=.024
    const ball=(tag,p,r,k=.03)=>S.ball(p,r,coat,{tag,k,res})
    const sweep=(tag,p,r,end,k=.02)=>S.tube(p,r,end,coat,{tag,k,res})
    const parts={}, weightZones=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.38,0])
    joint('head',[0,.612,.38],'body',.125)
    joint('tail',[0,.336,-.275],'body',.19)
    ball('body',[0,.385,.044],[.195,.173,.403])
    ball('body',[0,.415,.278],[.183,.204,.191],.065)
    ball('body',[0,.351,-.186],[.186,.158,.202],.074)
    sweep('body',[[0,.424,.295],[0,.653,.395]],.168,.153,.049)

    const tilt=.39, ax=[[1,0,0],[0,cos(tilt),sin(tilt)],[0,-sin(tilt),cos(tilt)]]
    const neck=[0,.574,.358], rim=h=>K.V.mad(neck,ax[1],h)
    S.lathe(rim(-.039),.078,.183,coat,{tag:'collar',ax,k:.006,res})
    for(const h of [-.032,.032])
      S.torus(rim(h),.182,.011,coat,{tag:'collar',ax,k:.004,res})
    for(const a of [-1.22,-.76,-.37,.37,.76,1.22])
      ball('collar',K.V.mad([.183*sin(a),neck[1],neck[2]],ax[2],.183*cos(a)),.013,.003)
    ball('collar',[0,.497,.526],[.052,.043,.03],.005)
    S.torus([0,.448,.55],.033,.014,coat,{tag:'lantern',ax:[[1,0,0],[0,0,1],[0,-1,0]],k:.004,res})
    ball('lantern',[0,.423,.535],[.027,.02,.026],.006)
    const lamp=(y,h,r,tag='lantern')=>S.lathe([0,y,.524],h,r,coat,{tag,k:.004,res})
    lamp(.262,.027,[.028,.059])
    lamp(.281,.018,.067)
    lamp(.296,.096,.053,'glass')
    lamp(.387,.018,.068)
    lamp(.403,.032,[.062,.024])
    for(const s of [-1,1]) for(const t of [-1,1])
      S.lathe([s*.038,.292,.524+t*.038],.103,.011,coat,{tag:'lantern',k:.003,res})

    ball('head',[0,.792,.424],[.225,.181,.212],.045)
    ball('head',[0,.734,.503],[.213,.119,.167],.054)
    ball('head',[0,.737,.603],[.128,.07,.103],.05)
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', ear='ear'+side
      ball('head',[s*.139,.803,.534],[.078,.085,.079],.045)
      ball('head',[s*.14,.744,.518],[.09,.079,.096],.04)
      joint(ear,[s*.179,.807,.393],'head',.104)
      // A swept central ray and shorter scalloped vanes on each gill.
      function frond(path,r) {
        sweep(ear,path.map(([x,y,z])=>[s*x,y,z]),t=>.016+(r-.016)*(1-t**3.38),0,.012)
      }
      frond([[.151,.878,.392],[.218,.92,.323],[.258,.994,.249],[.278,1.096,.159]],.057)
      frond([[.218,.919,.32],[.272,.958,.266],[.315,1.025,.209]],.035)
      frond([[.217,.91,.325],[.258,.926,.273],[.308,.946,.223]],.025)
      frond([[.19,.812,.397],[.266,.809,.33],[.338,.844,.245],[.416,.918,.152]],.053)
      frond([[.246,.81,.335],[.316,.799,.274],[.403,.818,.203]],.036)
      frond([[.246,.808,.334],[.299,.777,.271],[.356,.765,.23]],.025)
      frond([[.18,.754,.39],[.242,.718,.329],[.303,.705,.261],[.376,.703,.177]],.041)
      frond([[.224,.724,.335],[.271,.676,.282],[.336,.66,.224]],.027)
      frond([[.22,.722,.339],[.249,.673,.274],[.282,.647,.249]],.019)

      const front='legF'+side, back='legB'+side
      joint(front,[s*.145,.405,.258],'body',.17)
      joint(back,[s*.159,.315,-.164],'body',.156)
      sweep(front,[[s*.141,.417,.267],[s*.18,.304,.236],[s*.196,.235,.23],
        [s*.183,.158,.263],[s*.163,.069,.315]],t=>.089-.037*t+.008*sin(3*PI*t),0,.044)
      ball(back,[s*.169,.254,-.148],[.122,.135,.119],.036)
      sweep(back,[[s*.175,.227,-.12],[s*.212,.137,-.196],[s*.223,.092,-.211],
        [s*.22,.063,-.18]],.091,.053,.025)
      for(const [tag,x,z,angle] of [[front,.163,.332,.07],[back,.222,-.163,.52]]) {
        ball(tag,[s*x,.054,z],[.071,.046,.07],.019)
        for(const i of [-1.5,-.5,.5,1.5]) {
          const a=angle+i*.59, len=.148-.021*abs(i)
          const toe=(d,y)=>[s*(x+d*sin(a)),y,z+d*cos(a)]
          sweep(tag,[toe(.033,.05),toe(.084,.041),toe(len,.029)],.031,.014,.009)
        }
      }
    }

    const tail=[[0,.343,-.216],[-.032,.321,-.35],[-.093,.293,-.49],[-.173,.265,-.608],
      [-.253,.255,-.691],[-.325,.265,-.744],[-.379,.291,-.769],[-.417,.331,-.767],
      [-.438,.38,-.751],[-.445,.433,-.718],[-.44,.484,-.665],[-.427,.525,-.607]]
    const plume=sweep('tail',tail,t=>.026+.121*(1-t**1.37),0,.048)
    // The scallops turn inward with the curl of the tail.
    const fin=[[0,.586,.19],[0,.578,.115],[0,.565,.04],[0,.56,-.046],[0,.541,-.13],
      [0,.514,-.21],[-.023,.473,-.319],[-.079,.429,-.449],[-.157,.385,-.574],
      [-.24,.356,-.659],[-.308,.35,-.71],[-.366,.359,-.732],[-.405,.393,-.711],[-.43,.438,-.681]]
    const root=fin.map(([x,y,z])=>[x,y-.016,z])
    sweep('crest',root.slice(0,7),.025,.026,.012)
    sweep('tailFin',root.slice(6),.026,.018,.012)
    for(let i=0;i<fin.length-1;i+=2) {
      const [x,y,z]=fin[i+1]
      sweep(i<6?'crest':'tailFin',[fin[i],[x,y+.027,z],fin[i+2]??fin[i+1]],.024,.012,.014)
    }
    ball('flame',[-.422,.533,-.592],[.074,.074,.087],.012)
    sweep('flame',[[-.424,.518,-.611],[-.41,.587,-.557],[-.409,.653,-.517],
      [-.422,.716,-.513],[-.44,.776,-.541]],.079,.006,.016)
    sweep('flame',[[-.426,.52,-.618],[-.447,.586,-.653],[-.445,.638,-.644],[-.43,.699,-.604]],.052,.006,.013)
    sweep('flame',[[-.41,.535,-.57],[-.388,.575,-.508],[-.375,.616,-.455],[-.378,.669,-.428]],.057,.006,.017)
    sweep('flame',[[-.442,.537,-.604],[-.491,.589,-.568],[-.512,.659,-.576]],.041,.006,.012)

    // Share the curved temple coordinates between the socket, lid and iris.
    function orbit(x,y,z) {
      const a=Math.atan2(x-.102,z-.484)-.29
      const u=a/(.383+.238*fade(-.23,.58,a)), v=(y-.804)/.048
      return {u,v,r:hypot(u,v),lid:v-.213-.112*u+.22*u*u}
    }
    const lip=x=>.701-.005*sin(21*x)**2+.025*fade(.092,.166,x)
    const field=S.modelSource().field
    function sdf(X,y,z) {
      const x=abs(X), d=field.sdf(X,y,z)
      if(z<.49 || y<.66 || y>.89) return d
      const {r,lid}=orbit(x,y,z)
      const depth=.015*fade(1.05,.06,r)-.004*fade(.36,0,abs(r-1))
        +.007*fade(.29,0,abs(lid-.075))*fade(1.19,.8,r)
      return d-depth*fade(.49,.528,z)+.0016*fade(.009,0,abs(y-lip(x)))*fade(.19,.145,x)*fade(.55,.6,z)
    }

    const peach=[254,200,153], red=[188,71,43], ink=[61,23,18], aqua=[88,216,220]
    function sampleSurface([X,y,z],n,ao) {
      const x=abs(X), {tag}=field.surfaceAt(X,y,z)
      const brush=strokes(B,x+.024*sin(y*12+z*8),y,z)
      const wash=B.n3(X*7,y*5,z*6)-.5, h=y+.022*brush+.008*wash
      let c=mix([211,83,53],[251,134,81],fade(.04,.61,h+.07*n[1]))
      let roughness=.54, metallic=0, emission=[0,0,0]
      if(tag==='collar'||tag==='lantern') {
        const edge=tag==='collar'?abs(cos(tilt)*(y-.574)+sin(tilt)*(z-.358))/.039:abs(y-.343)/.063
        const glint=.5+.5*cos(8*Math.atan2(n[0],n[2])+.9+brush)
        c=mix([130,71,29],[255,201,106],.36+.36*glint+.23*n[1]+brush*.2)
        c=mix(c,[92,45,21],fade(.45,.69,edge))
        c=mix(c,[255,193,94],fade(.68,.92,edge)*(.65+.33*glint))
        metallic=.65
        roughness=.34
      } else if(tag==='glass') {
        const core=fade(1.25,.21,hypot(x/.035,(h-.343)/.047))
        c=mix(aqua,[247,255,243],core)
        emission=[.035+.37*core,.27+.27*core,.265+.27*core]
        roughness=.2
      } else if(tag==='flame') {
        const heat=fade(.665,.501,h+.03*sin(79*X+32*z)+.028*sin(69*z-11*y)+.034*brush)
        c=mix([246,76,13],[255,241,91],heat)
        emission=[.51,.038+.366*heat,.003+.042*heat]
        roughness=.39
      } else if(tag.startsWith('ear')||tag==='crest'||tag==='tailFin') {
        const t=hypot(x-.175,y-.805,z-.396)
        const vein=sin(136*(y-.42*x)+57*z+brush)
        const tip=tag.startsWith('ear')?fade(.136,.252,t+.031*n[1]+.015*vein+.059*brush):1
        c=mix(c,[255,152,91],fade(.025,.151,t))
        const blue=mix([36,135,147],aqua,fade(.095,.301,t+.027*vein+.042*n[1]))
        c=mix(c,mix(blue,[177,248,224],fade(.32,.47,t+.03*vein)*.62),tip)
        emission=[.003*tip,.032*tip,.034*tip]
        roughness=.42
      } else if(tag==='head') {
        const line=lip(x)
        c=mix(c,peach,fade(line+.006,line-.004,h+.22*max(0,.56-z))*fade(.36,.544,z))
        const crown=h+.108*fade(.435,.201,z)
        const high=fade(.864,.974,crown)
        const stripe=min(x-.032*high,abs(x-.061-.051*high)-.021*high+.026*fade(.91,.868,h))
        const nape=h+.33*x+.017*brush
        const chevron=min(abs(nape-.932),abs(nape-.851),abs(nape-.773))
        const bars=max(fade(.031,.016,x),fade(.031,.012,chevron)*fade(.139,.074,x))
        c=mix(c,red,max(fade(.008,-.004,stripe)*fade(.853,.893,crown),
          bars*fade(.365,.264,z)*fade(.686,.782,nape))*.9)
        if(z>.49) {
          const smile=min(abs(y-line)+max(0,x-.161),hypot(x-.161,y-.725)-.002)
          c=mix(c,ink,fade(.006,.0017,smile)*fade(.549,.58,z))
          const pit=hypot((x-.039)/.011,(y-.747-.46*(x-.039))/.0058)
          c=mix(c,ink,fade(1.3,.56,pit))
          const blush=hypot((x-.188)/.042,(h-.754)/.022)
          c=mix(c,[244,87,55],.67*fade(1.6,.51,blush)*fade(.518,.58,z))
          c=mix(c,peach,fade(.73,.42,blush)*fade(.518,.58,z))
          const {u,v,r,lid}=orbit(x,y,z)
          c=mix(c,[144,49,24],.44*fade(1.48,.91,r))
          c=mix(c,[255,167,96],.83*fade(1,.62,r)*fade(.03,.36,lid))
          const eye=max(r-1,lid)
          if(eye<.24) {
            const iris=hypot((u+.086)/.794,(v+.076)/.912)
            const pupil=hypot((u+.105)/.429,(v+.004)/.558)
            let gold=mix([147,67,13],[255,200,58],fade(.16,-.651,v))
            gold=mix(gold,ink,fade(.8,1,iris))
            gold=mix(gold,[255,220,137],fade(.99,1.1,iris))
            gold=mix(gold,[37,16,14],fade(1.09,.91,pupil))
            gold=mix(gold,[51,20,17],max(fade(-.14,.006,lid),fade(.86,1,r)))
            const dx=Math.sign(X)*u
            const flash=max(fade(.169,.078,hypot(dx+.253,v+.151)),fade(.1,.04,hypot(dx-.29,v+.432)))
            gold=mix(gold,[255,253,238],flash)
            c=mix(c,gold,fade(.119,.006,eye))
            c=mix(c,ink,fade(.154,.044,abs(lid))*fade(1.2,.91,r))
            roughness=.27
            emission=[.3*flash,.27*flash,.2*flash]
          }
        }
      } else if(tag==='tail') {
        const t=plume.along(X,y,z)
        const curl=fade(.46,.94,t)*2.2
        const top=n[1]*cos(curl)+n[2]*sin(curl)+.23*brush
        const band=abs(sin(PI*(t*7.4-.122*top+.038*brush)))
        c=mix(c,red,fade(.53,.16,band-.33*top)*fade(-.24,.31,top)*.88)
        c=mix(c,peach,fade(-.46,-.72,top)*fade(.945,.59,t))
      } else if(tag==='body') {
        const track=z+.327*x+.041*brush
        const band=min(abs(track-.178),abs(track-.062),abs(track+.051),abs(track+.164),abs(track+.263))
        const width=.045-.179*x+.014*fade(.047,.014,x)
        c=mix(c,red,fade(.012,-.005,band-width)*fade(.348,.461,h+.108*x)*.91)
        const bib=fade(.31,.389,z-.58*x+.06*brush)
        c=mix(c,peach,max(bib,fade(.33,.286,h+.32*x)))
      } else {
        const dz=z-(z>0?.26:-.145), dy=h-(z>0?.352:.285)
        const spots=min(hypot((dz-.031)/.018,dy/.023),hypot((dz-.009)/.011,(dy+.042)/.016))
        c=mix(c,red,.66*fade(1.25,.63,spots))
        const fleck=hypot((dz-.051)/.012,(dy-.034)/.016)
        c=mix(c,peach,.69*fade(1.23,.54,fleck))
        c=mix(c,peach,fade(.135,.076,x+.047*brush)*fade(.105,.226,y))
        c=mix(c,[249,128,73],fade(.125,.035,h))
      }
      const light=ao*(.838+.36*brush+.047*wash-.04*n[1])*(.87+.13*fade(0,.075,y))
      return {color:c.map(a=>min(1,a*light/255)**2.2),normal:n,roughness,metallic,emission}
    }

    const bounds={min:[-.563,-.041,-.914],max:[.46,1.159,.752]}, resolution=.012
    let mesh
    if(options) {
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(.018-y,sdf(x,y,z))
        return d<0?min(d,-.0002):max(d,.0002)
      },{bounds,resolution,method:'tetrahedra',maxCells:1700000}))
      const target=options.targetTriangles??14500
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM({points:raw.points,triangles:raw.faces},
        {target,minNormal:.18,maxPairs:6400000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Lanternox simplification failed: '+status)
      mesh=K.model.fromSculpt(S,{name:'Lanternox',bounds,resolution,fur:false,
        topology:{points,faces:triangles,closed:true}})
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.55,0],dist:3.3,pitch:.11,yaw:.48}})
    const owners={collar:'body',lantern:'body',glass:'body',crest:'body',tailFin:'tail',flame:'tail'}
    const owner=tag=>owners[tag]??tag
    for(const name in parts) parts[name].ids=tags.of(...Object.keys(tags).filter(t=>owner(t)===name))
    function pose(t,dt,pup) {
      const a=t*2*PI/3.2, rise=.009*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      for(const name of ['legFL','legFR','legBL','legBR']) pup.pose[name]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.3*sin(a-.4),2.8*sin(a),1.2*cos(a)]}
      pup.pose.tail={rot:[2*cos(a),5*sin(a),1.6*cos(a)]}
      pup.pose.earL={rot:[2*sin(2*a-.4),0,3*sin(2*a)]}
      pup.pose.earR={rot:[2*sin(2*a-.7),0,-3*sin(2*a-.4)]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    finish(mesh,{sdf},sampleSurface,()=>0)
    mesh.partTags=mesh.partTags.map(owner)
    const clips=[{name:'Idle',duration:3.2,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||!model.animations[0]?.frames.length) throw new Error('Missing Lanternox rig')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    mesh.points.forEach(([x,y,z],i)=>{
      if(y<.08) skin[i]=[[puppet.order.indexOf('leg'+(z>0?'F':'B')+(x>0?'L':'R')),1]]
    })
    if(model.joints.length!==9 || skin.some(row=>abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6 ||
      row.some(([i,w])=>i<0 || i>=9 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Lanternox skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'lanternox',name:'Lanternox',seed:88,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
