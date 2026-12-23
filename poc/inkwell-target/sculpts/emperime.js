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
  if(size<points.length*.99) throw new Error('Disconnected Emperime part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}
module.exports = ({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}
    function joint(name,pivot) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
    }
    joint('body',[0,.735,0])
    joint('head',[0,1.236,.043])
    joint('tail',[0,.85,-.186])
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.31,1.076,0])
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.188,.286,0])

    const coat=(kind,detail)=>({r:[1,2,3,4],kind,detail})
    const ball=(tag,kind,p,r,detail)=>S.ball(p,r,coat(kind,detail),{tag,res:.018})
    const tube=(tag,kind,path,r,end)=>S.tube(path,r,end,coat(kind),{tag,res:.015})
    const bevel=(a,b,k=.009)=>max(a,b,(a+b+k)*.7071)
    function shell(tag,kind,p,r,sd,detail) {
      const part=ball(tag,kind,p,r,detail)
      part.sd=sd
      part.br=hypot(...r)
    }
    // The beak curves down along its keel. The steel diadem follows the brow.
    ball('body','ivory',[0,1.148,.04],[.186,.17,.175])
    ball('head','face',[0,1.316,.06],[.169,.185,.168])
    const brow=x=>1.356+.355*x
    shell('head','brow',[0,1.405,.163],[.17,.053,.096],(x,y,z)=>
      bevel(hypot(x,z-.064)-.174,max(abs(y-brow(abs(x)))-.022,.082-z),.008))
    const bill=z=>1.287-.044*((z-.218)/.158)**2
    shell('head','beak',[0,1.272,.277],[.084,.065,.119],(x,y,z)=>{
      const d=z-.197, v=y-bill(z)
      return max(.173-z,abs(x)+1.39*abs(v)-.082+.436*d,abs(v)-.039+.187*d)
    })
    function shard(p,[a,b,c],w,d,kind='ice') {
      const [x0,y0,z0]=p
      const dx=a-x0, dy=b-y0, dz=c-z0
      const r=hypot(dx,dy), mid=[x0+dx/2,y0+dy/2,z0+dz/2]
      shell('head',kind,mid,[abs(dx)/2+w,dy/2+w,abs(dz)/2+d],(x,y,z)=>{
        const t=((x-x0)*dx+(y-y0)*dy)/(r*r)
        const u=abs((x-x0)*dy-(y-y0)*dx)/r, v=abs(z-z0-dz*t)*w/d
        return max(u,v,.78*(u+v))-w*min(t*3.4,(1-t)*1.48)
      })
    }
    shard([0,1.382,.205],[0,1.667,.073],.047,.046)
    shard([0,1.326,.232],[0,1.502,.18],.058,.033,'crest')

    ball('body','ivory',[0,.52,.004],[.31,.336,.265])
    const hem=x=>.787+.67*abs(x)
    const belt=x=>.544+.51*min(.176,abs(x))
    const ridge=(x,z)=>max(hypot(x,1.04*z),.4*abs(x)+1.04*z+.018)
    shell('body','ribs',[0,.76,0],[.31,.272,.31],(x,y,z)=>
      bevel(ridge(x,z)-.303-.115*(y-.68),max(belt(x)-.021-y,y-1.002),.016))
    shell('body','belt',[0,.61,0],[.336,.14,.33],(x,y,z)=>
      bevel(max(hypot(x,z),.265*abs(x)+z+.01)-.337,abs(y-belt(x))-.05,.013))
    shell('body','chest',[0,1.01,0],[.361,.251,.341],(x,y,z)=>{
      const side=ridge(x,z)-.356+.16*abs(y-.993)
      return bevel(side,max(hem(x)-y,y-1.163-.24*abs(x)),.02)
    })
    const collar=(x,z)=>1.172+.089*fade(.163,-.137,z)+.35*abs(x)
    shell('body','collar',[0,1.237,0],[.228,.132,.239],(x,y,z)=>
      bevel(hypot(x,z*.93)-.213,abs(y-collar(x,z))-.051,.012))
    const star=(x,y)=>{
      const u=abs(x), v=abs(y-.986)*.86
      return max(.14-max(u,v)-2.8*min(u,v),.074-u-v)
    }
    shell('body','star',[0,.988,.317],[.146,.17,.072],(x,y,z)=>
      bevel(-star(x,y)*.45,max(.232-z,z-.388+.49*max(abs(x),.86*abs(y-.986))+.57*min(abs(x),abs(y-.986))),.006))

    // Feather rows flare from the spine. Each quill has a thick root and a pointed lower vane.
    ball('body','navy',[0,.55,-.151],[.303,.375,.171])
    const cape=(x,y)=>-.396+.19*y+.54*x*x
    shell('tail','navy',[0,.691,-.225],[.47,.534,.25],(x,y,z)=>
      bevel(abs(z-cape(x,y)-.02)-.083,max(abs(x)-.465+.17*y,.245+.075*fade(.18,.4,abs(x))-y,y-1.169),.028))
    for(const [row,tip,count,width] of [[0,.18,4,.112],[1,.425,4,.094],[2,.671,4,.084]]) {
      for(let i=0;i<=count;i++) {
        const end=tip+(i===count?-.068:.051*(i%2))
        const vein=(x,y)=>abs(x)-width*i*(1-.67*(y-end))
        const back=(x,y)=>cape(x,y)-.058-.023*row+.155*(y-end)
        const edge=(x,y)=>min(y-end-1.64*abs(vein(x,y)),width*.67-abs(vein(x,y)))
        shell(row===2?'body':'tail','feather',[0,end+.217,-.29],[width*(i+1),.26,.233],(x,y,z)=>{
          const u=abs(vein(x,y))
          return bevel(max(-edge(x,y),y-end-.468),abs(z-back(x,y))+.47*u-.06,.012)
        },(x,y)=>[edge(x,y),abs(vein(x,y)),y-end])
      }
    }
    shell('tail','navy',[0,.253,-.343],[.14,.2,.167],(x,y,z)=>
      hypot(x,z+.409-.42*(y-.1))-.132+.73*abs(y-.25))
    for(const i of [0,1]) {
      const line=x=>.801+.17*i+.71*abs(x)-.083*fade(.247,.34,abs(x))
      shell('body','mantle',[0,1.053+.113*i,-.24],[.341,.27,.176],(x,y,z)=>
        bevel(max(abs(x)-.337,line(x)-y,y-1.182-.022*i-.088*fade(.374,0,abs(x))),
          abs(z-cape(x,y)+.122+.038*i-.31*(y-line(x)))-.058,.018),
        (x,y)=>y-line(x))
    }
    const guard=(x,y,z)=>{
      const a=x-.49+.125*(y-.68), b=z-.096+.28*(y-.68)
      const u=.853*a-.522*b, v=.522*a+.853*b
      const edge=min(.112-abs(u),.19-abs(y-.68-.33*u)-.63*abs(u))
      return {u,v,edge}
    }
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side
      const mirror=([x,y,z])=>[s*x,y,z]
      ball('head','navy',mirror([.123,1.431,.015]),[.055,.049,.071])
      for(const [a,b,w] of [
        [[.084,1.374,.115],[.217,1.628,-.089],.038],
        [[.087,1.357,.109],[.242,1.511,-.156],.036],
        [[.055,1.376,.121],[.114,1.555,.014],.033]
      ]) shard(mirror(a),mirror(b),w,.041)

      // Three lames wrap the flank, with a raised rim at the lower edge.
      for(const i of [0,1,2]) {
        const edge=(x,y,z)=>min(y-.314-.095*i+.66*(x-.323),
          .128-abs(.71*x-.704*max(.016,z)-.132),z+.098)
        shell('body','tasset',mirror([.254,.436+i*.095,0]),[.146,.177,.251],(X,y,z)=>{
          const x=X*s, h=y-.315-.095*i
          return bevel(max(-edge(x,y,z),h-.217),
            abs(hypot(x,z)-.326+.35*h+.01*i)-.04,.012)
        },edge)
      }

      ball(arm,'navy',mirror([.321,.969,-.063]),[.112,.119,.118])
      tube(arm,'navy',[[.286,1.055,0],[.437,.828,.01],[.496,.568,.125],[.5,.389,.17]].map(mirror),
        t=>.125-.101*t*t,0)
      for(const i of [0,1]) {
        const top=i===1
        const edge=(x,y,z)=>y-(top?1.037:.912)-.22*abs(z)-.47*abs(x-.352)
        shell(arm,'pauldron',mirror([.355,1.076+.055*i,0]),[.194,.206,.245],(X,y,z)=>{
          const x=s*X, h=edge(x,y,z), u=x-.36
          const dome=hypot(u,.79*z)-.161+.5*h+.17*max(0,h-.077)
          const lip=top?.046*fade(.025,.131,u)+.044*fade(.061,.026,abs(u+.088)):0
          return bevel(dome-lip,max(-h,h-.128-.37*abs(u)+.11*abs(z)-lip),.012)
        },edge)
      }
      shell(arm,'stud',mirror([.22,1.071,.237]),[.078,.077,.067],(X,y,z)=>{
        const x=X*s-.22, h=y-1.071
        return bevel(max(abs(x-.34*h),abs(h+.34*x))-.051,abs(z-.237+.52*x)-.036)
      })
      for(const y of [.617,.743]) {
        const p=t=>mirror([.487-.206*(t-.62),t,.102-.39*(t-.62)])
        tube(arm,'strap',[p(y-.009),p(y+.009)],.096,.096)
      }
      shell(arm,'guard',mirror([.558,.68,.171]),[.152,.233,.184],(X,y,z)=>{
        const {u,v,edge}=guard(s*X,y,z)
        return bevel(-edge,max(.014-v,v-.15+.51*abs(u)),.016)
      })
      shell(arm,'blade',mirror([.544,.43,.205]),[.104,.203,.114],(X,y,z)=>{
        const h=y-.262, dx=s*X-.489-.428*h+.89*h*h, dz=z-.246+.293*h
        const width=min(.062,.26*h)
        return max(h-.313,abs(dx-.34*dz)+.57*abs(dz)-width,abs(dz)-width)
      })

      ball(leg,'ivory',mirror([.188,.235,.015]),[.123,.16,.143])
      ball(leg,'boot',mirror([.203,.069,.048]),[.117,.087,.164])
      for(let i=-1;i<=1;i++) {
        const len=i===0?.31:.264
        const toe=(x,z)=>x-.206-.056*i-(.164+.23*i)*(z-.1)
        shell(leg,'toe',mirror([.236+.079*i,.039,.17]),[.096,.082,.175],(X,y,z)=>
          max(hypot(toe(s*X,z),.92*max(0,y-.028+.09*(z-.15)))-.053+.043*fade(.156,len+.012,z),
            .06-z,z-len,-y-.053+.29*max(0,z-.239)))
      }
    }

    let field,mesh
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.738,-.053,-.541],max:[.738,1.722,.443]}, resolution=.018
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(field.sdf(x,y,z),-y)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:550000}))
      const target=options.targetTriangles??15000
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:8000000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Emperime reduction failed: '+status+' '+triangles.length)
      const topology={points:points.map(p=>p.slice()),faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Emperime',fur:false,bounds,resolution,topology})
      for(const p of mesh.points) if(p[1]<.001) p[1]=0
      mesh.sampleSurface=sampleSurface
    }

    function sampleSurface([X,y,z],n) {
      const x=abs(X)
      const {material:{kind,detail},distance}=field.surfaceAt(X,y,z)
      const brush=strokes(B,x+.27*z,y-.34*x,z+.22*y)
      const light=fade(-.92,.91,n[1]+.22*n[2]-.14*n[0]+brush)
      const ramp=(a,b)=>mix(a,b,light)
      const silver=ramp([65,78,101],[165,182,203])
      const dark=ramp([22,28,49],[88,105,136])
      const navy=ramp([15,20,40],[58,77,110])
      const gold=ramp([103,59,31],[216,155,66])
      const ivory=ramp([124,145,176],[223,232,241])
      let c=silver, metallic=.86, roughness=.31, emission=[0,0,0], shade=1
      function rim(d,w) {
        if(d<w) c=silver
        shade*=.51+.49*fade(0,.009,min(abs(d),abs(d-w)))
      }
      function ice(t=.25) {
        c=ramp([14,83,136],[87,192,228])
        emission=[.04*t,.66*t,t]
        metallic=.19
        roughness=.15
      }
      if(['face','ivory','navy','feather'].includes(kind)) {
        c=kind==='ivory'?ivory:navy
        metallic=0
        roughness=.64
      }
      if(kind==='face') {
        const stripe=z-.058-.58*(y-1.291)
        if(y<1.371 && stripe<.093 && z>-.032) {
          c=mix(navy,gold,fade(.085,.062,stripe)*fade(1.37,1.337,y))
          c=mix(c,ivory,fade(1.305,1.242,y+.24*stripe))
        }
        if(z>.135) {
          const u=x-.072,v=y-1.336-.29*u
          const eye=hypot(u,1.53*v)
          if(eye<.041 && v<.015) {
            c=[10,14,32]
            if(eye<.031 && v<.008) {
              c=hypot(u+.005,v)<.016?[17,14,23]:[235,154,44]
              if(hypot(u+.012,v-.002)<.008) c=[255,255,255]
              emission=c.map(a=>.14*a/255)
              roughness=.2
            }
          }
        }
      }
      if(kind==='beak') {
        c=gold
        shade*=.78
        shade*=.24+.76*fade(.002,.008,abs(y-bill(z)+.008))
        metallic=.44
      }
      if(kind==='brow') {
        if(y<brow(x)-.007) c=gold
        rim(brow(x)+.022-y,.008)
      }
      if(kind==='crest') {
        const d=x+.54*abs(y-1.404)
        if(d<.032) ice()
        shade*=.49+.51*fade(0,.008,abs(d-.032))
      }
      if(kind==='ice'||kind==='blade') {
        ice(.18+.09*abs(n[0]))
        c=mix(c,ivory,.34*fade(.52,.9,abs(n[0])))
        shade*=.73+.27*fade(-.51,.32,n[0]*Math.sign(X))
      }
      if(kind==='star') {
        const d=star(x,y)
        c=dark
        if(d>.021) ice(.24)
        if(d>.049) c=mix(c,ivory,.46)
        if(x>.86*abs(y-.986) ? y<.986 : X<0) shade*=.77
        rim(d,.011)
      }
      if(kind==='stud') {
        const a=x-.22,h=y-1.071
        const r=max(abs(a-.34*h),abs(h+.34*a))
        c=dark
        if(r<.032) ice(.28)
        rim(.051-r,.012)
      }
      if(kind==='chest') {
        rim(y-hem(x),.026)
        shade*=.68+.32*fade(.002,.01,abs(.635*x+z-.337))
      }
      if(kind==='ribs') {
        c=mix(silver,dark,.39)
        const d=x-.116-.465*(y-.732)
        if(z>.07) {
          shade*=.54+.46*fade(0,.016,abs(d))
          if(abs(d)<.015*fade(.658,.871,y)) ice(.28)
        }
      }
      if(kind==='belt') {
        c=mix(dark,silver,.49)
        if(z>.12) shade*=.58+.42*fade(.001,.007,min(x,abs(x-.131-.29*(y-.61))))
        rim(.05-abs(y-belt(x)),.015)
      }
      if(kind==='pauldron'||kind==='tasset'||kind==='mantle') {
        c=dark
        if(kind==='pauldron' && y>1.02) {
          rim(abs(x-.272),.028)
          if(x>.45) c=mix(c,silver,.57*fade(.474,.537,x))
        }
        rim(detail(x,y,z),kind==='pauldron'?.033:.023)
      }
      if(kind==='collar') {
        c=navy
        rim(.051-abs(y-collar(x,z)),.021)
      }
      if(kind==='feather') {
        const [edge,u,h]=detail(x,y)
        c=mix(navy,[102,143,181],.61*fade(.174,.012,h+u))
        shade*=.52+.48*fade(.002,.023,edge)
        shade*=1-.19*fade(.009,0,u)
      }
      if(kind==='strap') {
        c=ramp([44,28,31],[98,70,52])
        roughness=.59
        metallic=.09
      }
      if(kind==='guard') {
        const {u,edge}=guard(x,y,z), h=y-.68
        c=dark
        const rune=min(abs(u-.021*sin(37*h))-.008,
          abs(u+.052+.012*sin(47*h))+.2*abs(h-.034)-.016,
          abs(u-.052+.012*sin(47*h))+.2*abs(h+.034)-.016)
        if(edge>.033) {
          shade*=.6+.4*fade(.001,.008,abs(rune))
          if(rune<0) ice(.39)
        }
        rim(edge,.022)
      }
      if(kind==='boot'||kind==='toe') {
        c=dark
        const split=z+.21*(x-.21)
        if(split>.222) c=mix(navy,[11,13,20],.52)
        else if(kind==='toe') c=mix(dark,silver,.27)
        rim(abs(split-.14),.012)
        shade*=.51+.49*fade(.002,.009,abs(split-.222))
      }
      const clearance=field.sdf(X+.055*n[0],y+.055*n[1],z+.055*n[2])-distance
      shade*=(.91+.51*brush)*(1-.37*fade(.053,.003,clearance))
      return {color:c.map(a=>min(1,a*shade/255)**2.2),normal:n,roughness,metallic,emission}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.85,0],dist:4,pitch:.1,yaw:.45}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3, rise=.011*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      for(const side of ['L','R']) pup.pose['leg'+side]={pos:[0,-rise,0]}
      pup.pose.head={rot:[2*sin(a-.4),4*cos(a),0]}
      pup.pose.tail={rot:[2*cos(a),1.5*sin(a),0]}
      const roll=1.2*cos(a)
      pup.pose.armL={rot:[3*sin(a-.6),0,roll]}
      pup.pose.armR={rot:[-3*sin(a-.6),0,-roll]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips})
    // Keep the seven anchors and remap the animation and vertex weights together.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    // Smooth joint influence across fused armor and feather seams.
    const skin=mesh.points.map(([X,y,z])=>{
      const x=abs(X), left=X>0
      const head=fade(1.202,1.316,y)*fade(.25,.15,x)*fade(-.18,-.04,z)
      const tail=fade(-.12,-.32,z-.48*x*x*fade(.12,.275,y))*fade(1.02,.58,y)
      const leg=(1-tail)*fade(.33,.136,y)*fade(0,.1,x)*fade(.46,.37,x)
      const shoulder=fade(.25,.414,x-.082*fade(.95,.775,y))
      const arm=(1-head-tail-leg)*shoulder*fade(-.205,-.05,z+.14*fade(.75,1,y))
      return [[0,1-head-tail-leg-arm],[1,head],[2,tail],[left?3:4,arm],[left?5:6,leg]].filter(([,w])=>w>0)
    })
    if(model.joints.length!==7 || model.joints.map(j=>j.name).join()!=='body,head,tail,armL,armR,legL,legR' ||
        !model.animations[0].frames.length)
      throw new Error('Incomplete Emperime rig')
    for(const row of skin) {
      if(abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6 ||
          row.some(([i,w])=>i<0 || i>=7 || w<0 || !Number.isFinite(w)))
        throw new Error('Invalid Emperime skin weights')
    }
    model.meshes[0].weights=skin
    return model
  }
  return {id:'emperime',name:'Emperime',seed:175,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
