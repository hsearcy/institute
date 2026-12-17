const { fade, mix, strokes, finish } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI, atan2, exp, sqrt } = Math

// A sliver at the tip of a tentacle can straddle a single tetrahedron.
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
  if(size<.99*points.length) throw new Error('Detached Inklet part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,triangles:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i]))}
}

const tau=2*PI
const ink=[32,16,43], pearl=[210,186,213], cyan=[34,238,255]
const sweepBack=y=>.205*fade(.66,1.15,y)**1.6
const brim=a=>.654+.082*cos(a)+.052*cos(3*a)+.034*fade(-.42,-.95,cos(a))
const width=a=>.347-.028*cos(a)**2-.026*max(0,-cos(a))

// Each meridian starts at the rolled, three-cornered lip. The circles
// slide aft as they shrink to a common point above the fins.
function hood(x,y,z) {
  const w=z+sweepBack(y), r=hypot(x,w), a=atan2(abs(x),w)
  const h=y-brim(a), t=max(0,h/(1.05-brim(a)))
  const flare=(width(a)-.229)*exp(-7*t)
  const roof=((max(0,r-flare)/.229)**2+t**1.55-1)*.106
  const underside=-h-.022-.235*(width(a)-r)
  const bevel=max(0,.032-abs(roof-underside))
  return max(roof,underside)+bevel*bevel/.128
}

// Distances in the unwrapped mantle. Each scroll tapers into its centre.
function scroll(u,v,scale) {
  const r=hypot(u,v)/scale
  let a=atan2(v,u)+PI
  if(a<1.3 && r<.025) a+=tau
  const spiral=abs(r-(.047-.0056*a))-.0045-.006*fade(7,2,a)
  const stem=abs(u+.047*scale+.011*sin(47*v)-.009*fade(.06,.175,v))
  return min(spiral+max(0,a-6.95)*.016,v<0?1:stem-.01*scale*fade(.19,.035,v)+max(0,v-.18))
}
function markings(a,x,y) {
  const u=.224*a
  // Project the front and rear curls across the flared rim to keep them round.
  const front=x+.042*fade(.835,1,y)
  let d=scroll(u-.364,y-.774,1)
  if(a<1.14) d=min(d,scroll(front-.136,y-.826,.85))
  if(a>2.05) d=min(d,scroll(x-.147,.661-y,1.1))
  for(const [x,h,r] of [[.061,.927,.014],[.057,.875,.01],[.046,.968,.007],
    [.243,.719,.012],[.253,.858,.014],[.265,.907,.008],[.363,.704,.009],
    [.522,.786,.018],[.537,.841,.009],[.548,.753,.009],[.654,.643,.012],[.45,.666,.009]])
    d=min(d,hypot(u-x,(y-h)*.91)-r)
  return d
}

function smile(x,y) {
  const u=abs(x)
  const line=abs(y-.485-6.6*x*x-.026*x)
  const corner=hypot((u-.069)*.73,y-.517+.65*(u-.069)-.026*x)
  return min(max(line-.0039,u-.069),corner-.0054)
}
function eye(X,y,z,n) {
  const u=(.925*(abs(X)-.118)-.38*(z-.209))/.061,v=(y-.598)/.062
  const r=hypot(u,v), lid=.776+.324*u-.102*u*u
  if(r>1.105 || v>lid+.12) return
  const pupil=hypot((u+.105)/.589,(v-.031)/.666)
  let c=mix([146,63,16],[255,194,26],fade(.81,-.3,v))
  c=mix(c,[255,242,118],fade(-.23,-.98,v)*.86)
  c=mix(c,mix([25,13,33],[78,46,76],fade(.16,-.69,v)),fade(1.055,.94,pupil))
  const edge=fade(.9,1.025,max(r+.044*v,1+v-lid))
  c=mix(c,[31,14,33],edge)
  const dx=Math.sign(X)*(u+.105)
  const flash=max(fade(.208,.139,hypot(dx+.235,v-.281)),fade(.108,.049,hypot(dx-.328,v+.331)))
  c=mix(c,[255,255,255],flash)
  const light=.145*(1-edge)*fade(.91,1.1,pupil)*fade(.68,-.37,v)
  return {color:c.map(q=>(q/255)**2.2),roughness:.24,metallic:0,normal:n,
    emission:[light+.52*flash,.6*light+.52*flash,.045*light+.52*flash]}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, coat={r:[1,2,3,4]}, res=.016
    const joint=(name,pivot)=>parts[name]={pivot,parent:name==='body'?undefined:'body',slices:1}
    const ball=(tag,p,r,k=.022)=>S.ball(p,r,coat,{tag,k,res})
    joint('body',[0,.273,0])
    joint('head',[0,.422,.025])
    joint('tail',[0,.172,-.102])
    ball('body',[0,.255,0],[.184,.159,.163])
    ball('body',[0,.366,.008],[.149,.153,.131],.053)
    ball('head',[0,.602,.023],[.233,.207,.215])
    ball('head',[0,.507,.085],[.215,.111,.164],.043)
    const cups=[]
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side
      const p=(x,y,z)=>[s*x,y,z]
      joint(arm,p(.141,.359,.006))
      joint(leg,p(.107,.169,.035))
      ball('head',p(.126,.519,.147),[.094,.078,.086],.04)
      ball('head',p(.114,.597,.169),[.072,.08,.063],.029)
      S.tube([p(.057,.622,.224),p(.094,.652,.214),p(.137,.663,.192),p(.168,.651,.163)],
        .014,.009,coat,{tag:'head',res,k:.009})
      // Three rounded edges fold the fin forwards at the lower corner.
      S.solid(p(.174,.886,-.133),.164,(x,y,z)=>{
        const u=s*x, w=z+.57*y+.34*u
        const a=.6*u+.8*y-.022, b=.53*u-.85*y-.039, c=-.93*u-.37*y-.028
        const edge=hypot(max(0,a),max(0,b),max(0,c))
        return hypot(edge,max(0,.78*abs(w)-.014))-.022
      },(step,f)=>{
        for(let u=-.11;u<.11;u+=step) for(let y=-.096;y<.12;y+=step)
          for(const z of [-.041,.041]) f(s*u,y,z-.57*y-.34*u)
      },coat,{tag:'head',res,k:.012})

      function curl(tag,path,radius,tip,pads) {
        const {sd}=S.tube(path.map(q=>p(...q)),t=>radius-(radius-tip)*t*t,0,coat,{tag,res,k:.024})
        for(const [x,y,z,r] of pads) {
          // Seat each cup in the swept skin, with its rim tangent to the curl.
          const d=(u,v,w)=>sd(s*u,v,w), h=.002
          const normal=K.V.norm([d(x+h,y,z)-d(x-h,y,z),d(x,y+h,z)-d(x,y-h,z),d(x,y,z+h)-d(x,y,z-h)])
          const center=[x,y,z].map((q,i)=>q-normal[i]*(d(x,y,z)+.52*r))
          ball(tag,p(...center),r,.003)
          if(s>0) cups.push([...center,r,...normal])
        }
      }
      curl(arm,[[.122,.359,0],[.166,.343,.01],[.205,.314,.019],[.245,.3,.028],
        [.28,.299,.035],[.31,.31,.042],[.327,.334,.047],[.327,.363,.049],
        [.317,.386,.049],[.302,.401,.044]],.057,.011,
        [[.213,.273,-.017,.014],[.25,.263,-.007,.015],[.289,.267,.002,.014],
         [.326,.292,.009,.013],[.349,.328,.02,.012],[.346,.36,.029,.01],
         [.206,.277,.054,.016],[.247,.264,.065,.018],[.29,.266,.075,.017],
         [.327,.283,.079,.016],[.348,.315,.081,.015],[.347,.35,.074,.013],[.339,.378,.058,.009]])
      curl(leg,[[.086,.153,.067],[.091,.11,.103],[.101,.078,.134],
        [.13,.059,.179],[.154,.063,.2],[.18,.082,.209],[.192,.11,.212],[.185,.146,.21]],.068,.019,
        [[.102,.037,.197,.017],[.136,.036,.228,.019],[.168,.05,.247,.019],
         [.192,.078,.256,.018],[.195,.109,.246,.015],[.19,.135,.23,.011]])
      curl(leg,[[.122,.153,-.024],[.16,.092,-.046],[.195,.064,-.064],[.231,.057,-.076],
        [.26,.068,-.082],[.279,.088,-.087],[.287,.118,-.088],[.284,.149,-.083],
        [.276,.163,-.078]],.061,.012,
        [[.214,.03,-.106,.016],[.254,.039,-.114,.016],[.288,.061,-.118,.015],
         [.305,.094,-.115,.013],[.304,.127,-.104,.011],
         [.208,.029,-.024,.015],[.242,.028,-.042,.016],[.275,.045,-.05,.016],
         [.299,.075,-.058,.015],[.31,.109,-.068,.013],[.305,.14,-.075,.01]])
      curl('tail',[[.065,.177,-.081],[.077,.11,-.129],[.089,.081,-.164],
        [.103,.074,-.201],[.117,.087,-.231],[.126,.115,-.249],[.125,.148,-.251],
        [.116,.166,-.243]],.058,.012,
        [[.068,.047,-.183,.014],[.082,.045,-.219,.016],[.1,.069,-.253,.016],
         [.112,.102,-.277,.014],[.118,.135,-.272,.012]])
    }
    S.solid([0,.76,0],.43,(x,y,z)=>hood(x,y+.76,z),(step,f)=>{
      for(let a=0;a<tau;a+=step/.32) for(let t=0;t<=1;t+=step/.62) {
        const y=brim(a)+(1.05-brim(a))*t
        const r=.229*sqrt(1-t**1.55)+(width(a)-.229)*exp(-7*t)
        f(r*sin(a),y-.76,r*cos(a)-sweepBack(y))
      }
    },coat,{tag:'head',res,k:.009})

    function depth(x,y,z) {
      if(y<.45 || y>.676 || z<.14) return 0
      const eye=hypot((abs(x)-.118)/.058,(y-.598)/.063)
      return fade(.14,.185,z)*(.011*fade(1,0,eye)-.003*fade(.009,-.003,smile(x,y)))
    }
    let mesh
    function sampleSurface([X,y,z],n,ao) {
      const x=abs(X), tag=mesh.tagAt([X,y,z])
      const brush=strokes(B,X+.022*sin(y*23),y,z)+.45*strokes(B,2*X,3*y,2*z)
      let c=mix([48,43,88],[109,55,108],fade(.44,.12,y)), glow=0, roughness=.47
      if(tag==='head') {
        const a=atan2(x,z+sweepBack(y)), h=y-brim(a)
        if(hood(x,y,z)<.006) {
          const band=fade(.135,-.005,h)
          c=mix([37,35,79],[87,55,108],fade(1.043,.698,y))
          c=mix(c,[128,70,127],.67*band)
          c=mix(c,[228,151,199],.23*fade(.013,.001,abs(h-.009)))
          c=mix(c,[33,20,55],fade(.005,-.017,h))
          const d=markings(a,x,y)
          glow=fade(.003,-.002,d)*fade(-.005,.016,h)
          c=mix(c,[39,167,215],.38*fade(.018,0,d)*fade(-.005,.016,h))
          roughness=.42
        } else if(y>.775 && z<0) {
          c=mix([54,41,94],[165,80,136],fade(.982,.809,y))
        } else {
          c=mix([41,34,74],[96,81,133],fade(-.07,.237,z))
          const cheek=hypot((x-.13)/.09,(y-.495)/.067,(z-.168)/.155)
          const chin=y-.558+1.47*x*x
          c=mix(c,pearl,max(fade(1.12,.9,cheek),fade(.011,-.01,chin)*fade(.042,.143,z)))
          c=mix(c,[255,166,184],.44*fade(.076,.012,hypot(x-.154,y-.515))*fade(.112,.195,z))
          if(z>.13) {
            const iris=eye(X,y,z,n)
            if(iris) return iris
            const u=(x-.111)/.062
            const brow=y-.656-.019*u+.022*u*u
            const arch=fade(1.2,.84,abs(u))
            c=mix(c,ink,arch*fade(.019,.009,abs(brow+.011)))
            c=mix(c,[128,103,156],arch*fade(.016,.002,abs(brow-.004)))
            glow=.76*fade(1.2,.65,hypot((x-.083)/.033,(y-.687-.35*(x-.083)+6*(x-.083)**2)/.008))
            c=mix(c,[56,21,47],fade(.002,-.001,smile(X,y)))
          }
        }
      } else if(tag==='body') {
        const bib=hypot(x/.12,(y-.267)/.154)
        c=mix(c,pearl,fade(1.055,.957,bib)*fade(.051,.095,z))
      } else {
        const arm=tag.startsWith('arm')
        c=mix([63,48,97],[122,63,124],fade(.14,.34,x))
        const outward=n[0]*Math.sign(X)
        const underside=arm ? .68*abs(n[2])-.81*n[1]+max(0,outward)*.52 :
          (z<-.154?-n[2]:z<0?abs(n[2]):n[2])*.83-.7*n[1]+.42*outward
        const tip=arm?fade(.154,.215,x):fade(.163,.115,y)
        c=mix(c,[192,151,192],tip*fade(.58,.68,underside))
        for(const [u,v,w,r,i,j,k] of cups) {
          const d=hypot(x-u,y-v,z-w)/r
          if(d>1.6) continue
          const axial=((x-u)*i+(y-v)*j+(z-w)*k)/r
          const radius=sqrt(max(0,d*d-axial*axial))
          c=mix(c,[102,54,103],fade(1.2,.84,radius))
          c=mix(c,[236,195,224],fade(.89,.65,radius))
          c=mix(c,[147,87,142],fade(.51,.26,radius))
        }
        if(arm) {
          const d=min(hypot(x-.18,y-.381)-.015,hypot(x-.213,y-.36)-.011,
            hypot(x-.23,y-.343)-.007,hypot(x-.192,y-.351)-.006)
          glow=fade(.003,-.002,d)
        }
      }
      const light=(.918+.56*brush+.047*n[1])*(.32+.68*ao)
      c=mix(c.map(q=>q*light),cyan,glow)
      return {color:c.map(q=>min(1,q/255)**2.2),normal:n,roughness,metallic:0,
        emission:[.006*glow,.31*glow,.35*glow]}
    }
    if(options) {
      const field=S.modelSource().field
      const bounds={min:[-.385,-.027,-.351],max:[.385,1.085,.34]}, resolution=.009
      const raw=K.model.fromSdf((x,y,z)=>{
        const d=max(.0178-y,field.sdf(x,y,z))
        return d<0?min(-.00015,d):max(.00015,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:900000})
      const reduced=K.procedural.geometry.simplifyQEM(connectedSurface(raw),
        {target:options.targetTriangles??14000,maxPairs:5000000,minNormal:.18})
      if(reduced.status!=='ok') throw new Error('Inklet reduction: '+reduced.status)
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Inklet',fur:false,resolution,bounds,topology})
      finish(mesh,field,sampleSurface,depth)
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.52,0],dist:2.6,pitch:.08,yaw:.35}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*tau/2.8
      pup.pose.head={rot:[2*sin(a),3*cos(a),2*sin(a)]}
      pup.pose.armL={rot:[5*sin(a),0,6*cos(a)]}
      pup.pose.armR={rot:[5*sin(a),0,-6*cos(a+.6)]}
      pup.pose.tail={rot:[2*cos(a),4*sin(a),0]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:2.8,pose}]})
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const skin=mesh.points.map(([X,y,z])=>{
      const x=abs(X), side=X>0?'L':'R'
      const head=fade(.359,.466,y-.055*fade(.211,.281,x))
      const arm=fade(.11,.213,x)*fade(.201,.273,y)*fade(.455,.389,y)
      const tail=fade(-.098,-.16,z)*fade(.188,.129,x)
      const leg=fade(.212,.08,y)*fade(.01,.076,x)
      const row=[]
      let rest=1
      for(const [name,w] of [['head',head],['arm'+side,arm],['tail',tail],['leg'+side,leg],['body',1]]) {
        if(w*rest>0) row.push([puppet.order.indexOf(name),w*rest])
        rest*=1-w
      }
      return row
    })
    if(model.joints.length!==7 || skin.some(row=>!row.length || row.length>4 ||
      row.some(([i,w])=>i<0 || i>=7 || w<0 || !Number.isFinite(w)) ||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6)) throw new Error('Incomplete Inklet skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'inklet',name:'Inklet',seed:42,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
