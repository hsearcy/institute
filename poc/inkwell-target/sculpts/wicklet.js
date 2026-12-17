const { fade, mix, strokes } = require('./starter-finish')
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
  if(size<.99*points.length) throw new Error('Detached Wicklet part')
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
    joint('body',[0,.289,0])
    joint('head',[0,.483,.26],'body',.126)
    joint('tail',[0,.3,-.264],'body',.162)
    ball('body',[0,.282,-.018],[.181,.165,.342])
    ball('body',[0,.301,.176],[.164,.184,.176],.056)
    ball('body',[0,.289,-.185],[.166,.148,.168],.049)
    sweep('body',[[0,.331,.192],[0,.513,.267]],.146,.13,.035)

    // Turn the collar and the wick cap around their respective local axes.
    function band(tag,center,r,h,angle) {
      const a=cos(angle), b=sin(angle)
      const ax=[[1,0,0],[0,a,b],[0,-b,a]]
      S.lathe(K.V.mad(center,ax[1],-h/2),h,t=>r+.005*fade(.27,.42,abs(t-.5)),coat,{tag,ax,k:.005,res})
    }
    band('collar',[0,.437,.236],.158,.058,.39)
    sweep('lantern',[[0,.397,.383],[0,.352,.412],[0,.327,.416]],.016,.014,.005)
    const lamp=(y,h,r,tag='lantern')=>S.lathe([0,y,.416],h,r,coat,{tag,k:.004,res})
    lamp(.207,.026,[.031,.054])
    lamp(.23,.076,.044,'glass')
    lamp(.303,.018,.055)
    lamp(.319,.026,[.051,.018])
    ball('lantern',[0,.347,.416],.019,.004)
    for(let i=0;i<4;i++){
      const a=(i+.5)*PI/2
      S.lathe([.043*sin(a),.227,.416+.043*cos(a)],.083,.0075,coat,{tag:'lantern',k:.002,res})
    }

    ball('head',[0,.635,.31],[.228,.188,.213],.036)
    ball('head',[0,.58,.397],[.208,.113,.161],.049)
    ball('head',[0,.59,.497],[.122,.061,.096],.033)
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', ear='ear'+side
      ball('head',[s*.147,.647,.43],[.077,.079,.081],.046)
      ball('head',[s*.137,.591,.413],[.091,.074,.099],.031)
      joint(ear,[s*.184,.651,.285],'head',.084)
      // Each frond has a fleshy leading edge and a pair of shorter barbs.
      function frond(path,r) {
        sweep(ear,path.map(([x,y,z])=>[s*x,y,.293+(z-.293)*1.49]),t=>.01+(r-.01)*(1-t**3),0,.009)
      }
      frond([[.157,.722,.293],[.222,.765,.253],[.272,.826,.203],[.29,.926,.155]],.052)
      frond([[.213,.765,.248],[.272,.79,.201],[.324,.843,.167]],.033)
      frond([[.224,.76,.248],[.27,.765,.212],[.308,.772,.168]],.025)
      frond([[.182,.661,.291],[.263,.663,.238],[.325,.688,.19],[.374,.746,.149]],.048)
      frond([[.246,.657,.246],[.314,.649,.188],[.367,.67,.158]],.031)
      frond([[.241,.653,.238],[.299,.632,.196],[.339,.617,.17]],.024)
      frond([[.173,.601,.296],[.24,.568,.251],[.286,.555,.217],[.336,.556,.178]],.037)
      frond([[.221,.573,.251],[.258,.536,.218],[.311,.504,.184]],.025)
      frond([[.211,.567,.251],[.226,.534,.232],[.25,.494,.202]],.019)

      const front='legF'+side, back='legB'+side
      joint(front,[s*.123,.291,.162],'body',.136)
      joint(back,[s*.151,.256,-.18],'body',.139)
      sweep(front,[[s*.119,.296,.162],[s*.167,.171,.142],[s*.146,.056,.203]],.084,.055,.033)
      ball(back,[s*.149,.217,-.164],[.104,.121,.109],.026)
      sweep(back,[[s*.156,.201,-.134],[s*.196,.094,-.233],[s*.198,.05,-.206]],.085,.051,.021)
      for(const [tag,x,z,angle] of [[front,.146,.219,.09],[back,.202,-.193,.52]]) {
        ball(tag,[s*x,.036,z],[.066,.047,.062],.016)
        for(const i of [-1,0,1]) {
          const a=angle+i*.77, len=i===0?.119:.108
          const toe=(d,y)=>[s*(x+d*sin(a)),y,z+d*cos(a)]
          sweep(tag,[toe(.032,.033),toe(.077,.023),toe(len,.012)],.03,.018,.007)
        }
      }
    }
    const tail=[[0,.298,-.236],[.059,.274,-.367],[.147,.255,-.468],[.196,.259,-.517],
      [.237,.275,-.557],[.27,.297,-.581],[.294,.326,-.596],[.31,.358,-.602],
      [.319,.39,-.6],[.326,.456,-.582],[.33,.514,-.553]]
    sweep('tail',tail,t=>.041+.078*(1-t**1.5),0,.039)
    band('cuff',[.33,.514,-.553],.05,.051,.5)
    sweep('flame',[[.33,.535,-.543],[.333,.574,-.527],[.332,.607,-.518]],.022,.049,.006)
    ball('flame',[.33,.628,-.522],[.071,.075,.072],.016)
    sweep('flame',[[.331,.626,-.523],[.318,.689,-.509],[.322,.735,-.531],[.358,.784,-.523],[.363,.821,-.49]],.062,.005,.017)
    sweep('flame',[[.334,.609,-.504],[.375,.662,-.457],[.37,.731,-.447]],.042,.006,.009)
    sweep('flame',[[.322,.616,-.544],[.28,.656,-.568],[.268,.708,-.559]],.037,.004,.012)

    const cream=[255,226,178], coral=[204,67,54], ink=[65,29,22]
    function sampleSurface(p,n) {
      const [X,y,z]=p, x=abs(X)
      const {tag,distance}=field.surfaceAt(X,y,z)
      const brush=strokes(B,x+.019*sin(y*13+z*9),y,z)
      let c=mix([202,89,58],[244,143,91],fade(0,.56,y+.08*brush))
      let roughness=.58, metallic=0, emission=[0,0,0]
      if(tag==='collar'||tag==='lantern'||tag==='cuff') {
        const collar=tag==='collar'
        const edge=collar?abs(.925*(y-.437)+.38*(z-.236))/.029:
          tag==='cuff'?abs(.878*(y-.514)+.479*(z+.553))/.0255:abs(y-.267)/.055
        const glint=.5+.5*cos(9*Math.atan2(n[0],n[2])-.8)
        c=mix([127,70,34],[247,187,95],.28+.44*glint+.2*n[1])
        c=mix(c,[82,43,27],fade(.53,.75,edge))
        c=mix(c,[229,170,87],fade(.74,.98,edge))
        if(tag==='lantern') c=mix([97,53,28],[241,177,81],.37+.33*n[1]+.22*glint)
        metallic=.65
        roughness=.35
      } else if(tag==='glass') {
        const core=fade(1.15,.25,hypot(x/.021,(y-.267)/.04))
        c=mix([97,218,205],[255,254,193],core)
        emission=[.38*(126/255)**2.2+.35*core,.38*(242/255)**2.2,.38*(226/255)**2.2]
        roughness=.21
      } else if(tag==='flame') {
        const heat=fade(.725,.593,y+.026*sin(77*X+35*z)+.017*sin(77*z))
        c=mix([248,87,16],[255,245,110],heat)
        emission=[.55,.062+.408*heat,.006+.054*heat]
        roughness=.41
      } else if(tag.startsWith('ear')) {
        const t=hypot(x-.169,y-.646,z-.298)
        const vane=sin(123*(y-.45*x)+56*z)
        const tip=fade(.115,.215,t+.026*n[1]+.011*vane+.063*brush)
        c=mix([202,78,52],[255,161,96],fade(.04,.157,t))
        c=mix(c,mix([58,148,148],[146,224,204],fade(.149,.34,t+.024*vane+.02*n[1])),tip)
      } else if(tag==='head') {
        const lip=.558-.009*sin(22*x)**2+.018*fade(.097,.155,x)
        const jaw=fade(lip+.004,lip-.003,y+.18*max(0,.46-z))*fade(.283,.438,z)
        c=mix(c,cream,jaw)
        const crown=y+.061*fade(.312,.111,z)
        const high=fade(.711,.823,crown)
        const stripe=max(fade(.009,-.003,x-.036*high),
          fade(.008,-.003,abs(x-.059-.043*high)-.019*high)*fade(.733,.765,y))
        c=mix(c,coral,stripe*fade(.717,.749,crown))
        if(z>.354) {
          const smile=min(abs(y-lip)+max(0,x-.146),hypot(x-.145,y-.574)-.0015)
          c=mix(c,ink,fade(.0058,.0018,smile))
          const pit=hypot((x-.036)/.01,(y-.6-.41*(x-.036))/.006)
          c=mix(c,ink,fade(1.25,.66,pit))
          const blush=hypot((x-.187)/.045,(y-.599)/.024)
          c=mix(c,[239,84,64],.65*fade(1.57,.52,blush)*fade(.379,.457,z))
          c=mix(c,cream,fade(.56,.38,blush)*fade(.379,.457,z))
          // Wrap each eye around the temple without stretching its outer corner.
          const angle=Math.atan2(x-.102,z-.391)-.298
          const u=angle/(.452+.34*fade(-.16,.625,angle)), v=(y-.661)/.055
          const r=hypot(u,v)
          const lid=.115-.221*u*u-.048*u
          c=mix(c,[137,54,30],.55*fade(1.38,.91,r))
          c=mix(c,[255,176,105],.76*fade(.97,.52,r)*fade(.12,.5,v))
          const eye=max(r-.99,v-lid)
          if(eye<.11) {
            const iris=hypot((u+.095)/.783,(v+.026)/.938)
            const pupil=hypot((u+.118)/.476,(v-.03)/.638)
            let gold=mix([121,56,12],[255,196,50],fade(.03,-.81,v))
            gold=mix(gold,ink,fade(.81,1,iris))
            gold=mix(gold,[255,221,141],fade(1,1.1,iris))
            gold=mix(gold,[32,14,14],fade(1.1,.94,pupil))
            gold=mix(gold,[49,21,18],max(fade(-.15,.025,v-lid),fade(.86,.996,r)))
            const flash=fade(.181,.088,hypot(Math.sign(X)*u+.261,v+.204))
            gold=mix(gold,[255,251,210],flash)
            c=mix(c,gold,fade(.11,.008,eye))
            roughness=.29
            emission=[.34*flash,.32*flash,.22*flash]
          }
        }
      } else if(tag==='tail') {
        // Follow the bend with the bands, keeping the cream on the outside of the curl.
        const a=Math.atan2(-z-.416,.423-y)
        const radius=hypot(z+.416,y-.423)
        const stripe=min(abs(a+.003),abs(a-.91),abs(a-1.56),abs(a-2.06))
        c=mix(c,coral,fade(.173,.105,stripe+.84*(radius-.19))*fade(.241,.192,radius))
        c=mix(c,cream,fade(.223,.241,radius-.041*fade(.65,-.48,a)+.017*fade(.8,1.95,a)))
      } else if(tag==='body') {
        const stripe=min(abs(z-.087+.32*x),abs(z+.027+.32*x),abs(z+.139+.32*x),abs(z+.243+.32*x))
        const width=.042-.175*x+.012*fade(.033,.008,x)
        c=mix(c,coral,fade(.007,-.002,stripe-width)*fade(.293,.37,y))
        const bib=fade(.227,.293,z-.48*x)
        c=mix(c,cream,max(bib,fade(.24,.208,y+.3*x)))
      } else {
        const dz=z-(z>0?.17:-.145)
        const spots=min(hypot((dz-.037)/.016,(y-.232)/.021),hypot((dz-.015)/.009,(y-.192)/.014))
        c=mix(c,coral,.76*fade(1.1,.7,spots))
        c=mix(c,[255,148,96],fade(.11,.044,y))
      }
      const open=d=>fade(0,d,field.sdf(X+d*n[0],y+d*n[1],z+d*n[2])-distance)
      const ao=.7+.17*open(.024)+.13*open(.071)
      const light=ao*(.824+.34*brush-.033*n[1])*(.88+.12*fade(0,.06,y))
      return {color:c.map(a=>min(1,a*light/255)**2.2),normal:n,roughness,metallic,emission}
    }

    const bounds={min:[-.418,-.045,-.727],max:[.465,.966,.635]}, resolution=.011
    let mesh,field
    if(options) {
      field=S.modelSource().field
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(-y,field.sdf(x,y,z))
        return d<0?min(d,-.0002):max(d,.0002)
      },{bounds,resolution,method:'tetrahedra',maxCells:1450000}))
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM({points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??14000,minNormal:.18,maxPairs:6400000})
      if(status!=='ok') throw new Error('Wicklet simplification failed: '+status)
      mesh=K.model.fromSculpt(S,{name:'Wicklet',bounds,resolution,fur:false,
        topology:{points,faces:triangles,closed:true}})
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.49,0],dist:2.8,pitch:.11,yaw:.48}})
    const owners={collar:'body',lantern:'body',glass:'body',cuff:'tail',flame:'tail'}
    const owner=tag=>owners[tag]??tag
    for(const name in parts) parts[name].ids=tags.of(...Object.keys(tags).filter(t=>owner(t)===name))
    function pose(t,dt,pup) {
      const a=t*2*PI/3.2
      pup.pose.head={rot:[1.5*sin(2*a),2.6*sin(a),1.4*cos(a)]}
      pup.pose.tail={rot:[2*sin(a),6*sin(a),2*cos(a)]}
      pup.pose.earL={rot:[2*sin(2*a-.4),0,7*(.5+.5*sin(a))**10]}
      pup.pose.earR={rot:[2*sin(2*a-.7),0,-6*(.5+.5*sin(a-.5))**10]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    mesh.sampleSurface=sampleSurface
    mesh.points=mesh.points.map(([x,y,z])=>[x,y<.003?0:y,z])
    mesh.partTags=mesh.partTags.map(owner)
    const clips=[{name:'Idle',duration:3.2,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Retain only the anchors. Parent indices and animation matrices share this order.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.some(i=>i<0)) throw new Error('Missing Wicklet joint')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    // Stop the shoulder blend before it reaches the toes.
    mesh.points.forEach((p,i)=>{ if(p[1]<.074) skin[i]=weights[i] })
    model.meshes[0].weights=skin
    if(model.joints.length!==9 || skin.some(row=>!row.length ||
      row.some(([i,w])=>i<0 || i>=9 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Wicklet skin')
    return model
  }
  return {id:'wicklet',name:'Wicklet',seed:87,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
