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
  if(size<points.length*.99) throw new Error('Disconnected Rimeshade part')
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
    joint('body',[0,.39,0])
    joint('head',[0,.679,.012])
    joint('tail',[0,.201,-.182])
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.215,.56,0])
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.09,.256,0])

    const coat=kind=>({r:[1,2,3,4],kind})
    const ball=(tag,kind,p,r)=>S.ball(p,r,coat(kind),{tag,res:.014})
    const tube=(tag,kind,path,r,end=r)=>S.tube(path,r,end,coat(kind),{tag,res:.012})
    const bevel=(a,b,k=.007)=>max(a,b,(a+b+k)*.7071)
    function shape(tag,kind,p,r,sd) {
      const part=ball(tag,kind,p,r)
      part.sd=sd
      part.br=hypot(...r)
    }
    const facet=(a,b)=>max(abs(a),abs(b),.72*(abs(a)+abs(b)))

    // A folded hood with a deep opening and an ice border that follows the cheeks.
    const opening=(x,y)=>max(y-.917-.43*x,y-.992+.78*x,
      x-.165+.46*(y-.78),.768-y+1.24*(x-.159),.663+.43*x-y,.66-y+.76*min(x,.045))
    const brow=(x,y)=>.228-1.95*x*x+.22*(y-.818)
    const eye=(x,y)=>{
      const u=x-.07, v=y-.828
      return hypot((.8*u+.6*v)/.038,(.8*v-.6*u)/.023)+.13*abs(.8*u+.6*v)/.038
    }
    shape('head','hood',[0,.85,-.01],[.222,.22,.24],(X,y,z)=>{
      const x=abs(X), h=y-.84
      const r=hypot(x,.93*(z+.008),max(0,h+.017)*.81,min(0,h+.048)*1.32)
      const width=.201-.296*max(-.05,h)+.142*max(0,h-.045)
      return bevel(r-width,z-brow(x,y)+.049,.016)
    })
    tube('head','hood',[[0,.922,-.055],[0,.947,-.13],[0,.932,-.203],
      [0,.904,-.267],[0,.904,-.307],[0,.923,-.35]],t=>.117*(1-t**1.15)+.004,0).k=.045
    shape('head','hood',[0,.808,.124],[.21,.185,.13],(X,y,z)=>{
      const x=abs(X), d=opening(x,y)
      const front=brow(x,y)-max(0,d-.022)*1.14-.037*fade(.004,-.035,d)+.009*fade(1.1,.1,eye(x,y))
      return bevel(d-.037,max(.023-z,z-front),.013)
    })
    const moon=[]
    for(let i=0;i<=22;i++){
      const a=1.45+4.98*i/22
      moon.push([.068*cos(a),1.046+.068*sin(a),.175-.23*.068*sin(a)])
    }
    tube('head','moon',moon,t=>.004+.025*sin(PI*t),0)
    ball('head','ice',[0,.988,.151],[.048,.034,.052])

    // Flare the cloak backwards and lift its rear edge above the tail.
    const gap=y=>.064+.145*(.653-y)+.039*fade(.35,.088,y)
    const hem=(x,z)=>.1+.059*fade(.142,-.243,z)+.079*fade(.238,0,x)
    const cloakEdge=(x,y,z)=>min(y-hem(x,z),max(x-gap(y),-z))
    shape('body','cloak',[0,.397,-.035],[.313,.337,.27],(X,y,z)=>{
      const x=abs(X), h=.665-y, angle=Math.atan2(x,z)
      const fold=.009*cos(8*angle)*fade(.59,.15,y)
      const r=hypot(x,(z+.12*h)*1.13)-.161-.179*h-.053*h*h-fold
      const edge=cloakEdge(x,y,z)
      return bevel(abs(r)-.023-.006*fade(.032,.019,edge),max(-edge,y-.693))
    })
    const capeEdge=(x,y,z)=>min(y-.496-.222*x+.033*fade(.15,.05,z)*fade(.31,.045,x),max(x-.058+.26*(y-.65),-z))
    shape('body','cape',[0,.602,0],[.313,.13,.226],(X,y,z)=>{
      const x=abs(X), d=capeEdge(x,y,z)
      const r=hypot(x,1.363*z)+.93*(y-.57)-.295
      return bevel(r-.009*fade(.04,.022,d),max(-d,y-.704),.012)
    })
    ball('body','night',[0,.637,0],[.204,.069,.196])
    // Alternate long and short icicles along the slope of the mantle.
    for(let i=-8;i<=8;i++){
      const a=i*PI/8.5, u=sin(a), v=cos(a)
      if(i===0) continue
      const long=i%2!==0, tip=(long?.247:.227)+.056*u*u+.018*max(0,-v), start=.129
      const drop=(long?.125:.081)-.056*u*u+.02*max(0,-v)
      shape('body','shard',[.207*u,.65,.18*v],[.108,.096,.106],(x,y,z)=>{
        const r=x*u+z*v, across=x*v-z*u
        const t=(r-start)/(tip-start)
        const h=y-.706+drop*t
        return max(abs(across)+1.04*abs(h)-.047*min(.63+t,(1-t)*1.62),start-r)
      })
    }

    ball('body','night',[0,.408,.012],[.16,.266,.131])
    ball('body','lantern',[0,.448,.068],[.124,.136,.09])
    ball('body','orb',[0,.437,.143],[.06,.062,.051])
    const chest=x=>.18-2.5*x*x
    for(const [level,slope] of [[.602,.275],[.558,.35],[.512,.49],[.445,.47]]) {
      shape('body','rib',[0,level-.019,.134],[.146,.074,.061],(X,y,z)=>{
        const x=abs(X), h=y-level+slope*x-.021*fade(.085,.13,x)
        return bevel(abs(h)-.0125,max(x-.133,max(abs(z-chest(x)+.005)-.017,.05-hypot(x,y-.437))),.008)
      })
    }
    const hipLine=x=>.316+.55*x-.018*fade(.026,0,x)
    shape('body','hip',[0,.354,.109],[.141,.083,.064],(X,y,z)=>{
      const x=abs(X)
      return bevel(abs(y-hipLine(x))-.031,max(x-.129,abs(z-.139+2.27*x*x)-.024),.011)
    })
    function diamond(kind,y,z,w,h,depth) {
      shape('body',kind,[0,y,z],[w,h,depth],(x,Y,Z)=>
        (abs(x)/w+abs(Y-y)/h+abs(Z-z)/depth-1)*w)
    }
    diamond('ice',.565,.19,.042,.086,.036)
    diamond('clasp',.624,.226,.039,.054,.04)

    for(const s of [1,-1]){
      const arm=s>0?'armL':'armR', leg=s>0?'legL':'legR'
      const mirror=([x,y,z])=>[s*x,y,z]
      tube(arm,'sleeve',[[.169,.54,0],[.253,.482,.054],[.291,.411,.108]].map(mirror),.082,.073)
      const cuff=mirror([.296,.402,.111])
      shape(arm,'cuff',cuff,[.115,.102,.114],(X,y,z)=>{
        const x=s*X-.296, h=y-.402, b=z-.111
        const t=.9*h-.36*x-.26*b, r=hypot(x+.38*t,b+.28*t)
        return bevel(r-.083+.105*t,max(-t-.037,t-.032-.022*cos(6*Math.atan2(x,b))),.009)
      })
      ball(arm,'ice',mirror([.316,.333,.143]),[.059,.058,.044])
      for(let i=-1;i<=1;i++){
        const x=.326+.042*i, h=.207+.017*abs(i)
        tube(arm,'ice',[[x,.323,.158],[x+.013,.284,.165],[x+.006,h+.034,.168],
          [x-.014,h,.18]].map(mirror),t=>.005+.019*(1-t**1.45),0)
      }
      tube(arm,'ice',[[.289,.343,.16],[.25,.31,.183],[.261,.265,.196]].map(mirror),.028,.008)

      tube(leg,'night',[[.078,.246,.015],[.112,.164,.013],[.124,.086,0]].map(mirror),.083,.06)
      shape(leg,'boot',mirror([.126,.088,.002]),[.089,.114,.091],(X,y,z)=>{
        const u=s*X-.123+.13*(y-.104), r=facet(u,z)
        const crown=.146+.03*cos(5*Math.atan2(u,z))
        return bevel(r-.061-.19*max(0,y-.071),max(y-crown,-.019-y))
      })
      shape(leg,'toe',mirror([.14,.046,.055]),[.109,.089,.132],(X,y,z)=>{
        const u=s*X-.129-.33*z, v=z-.054, r=facet(u,.63*v)
        return bevel(r-.072+.27*y,max(y-.096+.37*abs(v)+.44*abs(u),-.025-y),.009)
      })
    }
    shape('tail','tail',[0,.18,-.307],[.102,.17,.194],(x,y,z)=>{
      const t=(-z-.123)/.37, h=.116+.32*(t-.68)**2
      return max(z+.123,facet(x,(y-h)*.94)-.097*(1-t*t))
    })
    let field,mesh
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.427,-.032,-.528],max:[.427,1.176,.28]}, resolution=.0105
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(field.sdf(x,y,z),-y)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:850000}))
      const target=options.targetTriangles??14500
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:8000000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Rimeshade reduction failed: '+status)
      const topology={points:points.map(p=>p.slice()),faces:triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Rimeshade',fur:false,bounds,resolution,topology})
      for(const p of mesh.points) if(p[1]<.001) p[1]=0
      mesh.sampleSurface=sampleSurface
    }

    function sampleSurface(p,n) {
      const [X,y,z]=p, x=abs(X)
      const {material:{kind},distance}=field.surfaceAt(X,y,z)
      const brush=strokes(B,x+.27*z,y-.45*x,z+.21*y)
      const light=fade(-.96,.92,n[1]+.21*n[2]-.13*n[0]+brush)
      const ramp=(a,b)=>mix(a,b,light)
      const ice=ramp([62,93,129],[164,201,226])
      const night=ramp([13,17,35],[51,67,100])
      const cloth=ramp([25,29,53],[76,92,138])
      let c=ice, metallic=.24, roughness=.29, emission=[0,0,0], shade=1
      const line=(d,w=.004)=>fade(w+.002,w-.002,abs(d))
      function trim(d,width) {
        const band=fade(width+.002,width-.002,d)
        c=mix(cloth,ice,band)
        metallic=.09+.16*band
        roughness=.59-.29*band
        shade*=1-.51*line(d-width-.003)-.31*line(d-.004,.002)
      }
      if(kind==='night'||kind==='sleeve') {
        c=kind==='night'?night:cloth
        roughness=kind==='night'?.84:.64
        metallic=.025
      }
      if(kind==='boot'||kind==='toe'||kind==='ice'||kind==='cuff') {
        shade*=.94
        emission=[.008,.025,.041]
        const cut=abs(n[0])+.56*n[1]
        shade*=cut>.87?1.08:cut<.39?.89:1
      }
      if(kind==='cape'||kind==='cloak') {
        const cape=kind==='cape', edge=cape?capeEdge(x,y,z):cloakEdge(x,y,z)
        const peak=cape?abs(x-.187):z<0?min(x,abs(x-.158)):abs(x-.231)
        trim(edge,.029+max(0,.032-1.08*peak))
        if(!cape && z<0 && edge>.06) shade*=1-.18*line(x,.003)
        if(n[0]*X+n[2]*z<0) shade*=.63
      }
      if(kind==='hood'){
        const d=opening(x,y), front=z>brow(x,y)-.085
        c=cloth
        roughness=.59
        metallic=.06
        if(front && d>-.01) trim(d,.024+max(0,.021-1.5*abs(x-.125)))
        if(front && d<0) {
          roughness=.86
          const e=eye(x,y)
          const smile=hypot(max(0,x-.035),y-.758-9*x*x)
          const glow=max(fade(2.15,.65,e),.6*fade(.026,0,smile))
          const lens=max(fade(1.09,.87,e),fade(.006,.002,smile))
          const hot=fade(.9,.19,e)
          c=mix([6,12,25],[18,106,135],glow)
          c=mix(c,mix([15,228,241],[165,255,255],hot),lens)
          emission=[.045*lens+.27*hot,.09*glow+.74*lens,.14*glow+.8*lens]
        }
      }
      if(kind==='shard'||kind==='tail'||kind==='clasp') {
        c=ramp([42,92,135],[139,196,225])
        shade*=kind==='tail' ? (abs(n[0])>.84?.86:1.13) : (n[0]*X>0?.89:1.14)
        if(kind==='clasp') {
          c=ramp([16,93,134],[83,209,239])
          emission=[.01,.063,.12]
        }
      }
      if(kind==='hip'){
        const slot=hypot((x-.065)/.027,(y-hipLine(x)-.21*(x-.065))/.012)
        c=mix(ice,night,fade(1.13,.82,slot))
      }
      if(kind==='rib'||kind==='hip') c=mix(c,[255,186,93],.26*fade(.15,.052,hypot(x,y-.438)))
      if(kind==='lantern'||kind==='orb') {
        const orb=kind==='orb', d=hypot(x,y-.437)
        const heat=orb?fade(.069,.008,d):.4*fade(.172,.047,d)
        const core=orb?fade(.04,.031,x+abs(y-.442)*.82):0
        c=mix([123,66,27],[255,194,64],heat)
        emission=[(orb?.39:.064)+.59*heat,.031+.36*heat+.49*core,.004+.036*heat+.25*core]
        metallic=.1
      }
      if(kind==='toe'||kind==='boot') {
        const seam=kind==='toe'?z-.088+.41*(x-.15):y-.079+.43*abs(x-.125)
        shade*=1-.39*line(seam)
        shade*=.65+.35*fade(0,.023,y)
      }
      if(kind==='cuff') shade*=1-.45*line(.9*(y-.402)-.36*(x-.296)-.26*(z-.111)+.024)
      const clearance=field.sdf(X+.046*n[0],y+.046*n[1],z+.046*n[2])-distance
      shade*=(.88+.76*brush)*(1-.41*fade(.044,.002,clearance))
      return {color:c.map(a=>min(1,a*shade/255)**2.2),normal:n,roughness,metallic,emission}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.55,0],dist:2.64,pitch:.1,yaw:.4}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3, rise=.011*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      for(const side of ['L','R']) pup.pose['leg'+side]={pos:[0,-rise,0]}
      pup.pose.head={rot:[2*sin(a-.4),4*cos(a),2.5*sin(a)]}
      pup.pose.tail={rot:[5*cos(a)+3*sin(3*a),12*sin(a),0]}
      const roll=1.7+1.6*cos(a)
      pup.pose.armL={rot:[4*sin(a-.6),0,roll]}
      pup.pose.armR={rot:[-4*sin(a-.6),0,-roll]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips})
    const bones=['body','head','tail','armL','armR','legL','legR']
    const anchors=bones.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)) throw new Error('Missing Rimeshade joint')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    if(model.joints.length!==7||model.joints.some((j,i)=>j.name!==bones[i]||j.parent!==(i?0:null)))
      throw new Error('Unexpected Rimeshade rig')
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    // Smooth transitions in space keep the narrow triangles at the folds from inverting.
    const skin=mesh.points.map(([X,y,z])=>{
      const x=abs(X)
      const head=fade(.685,.764,y)
      const sleeve=fade(.085,.14,z+.6*max(0,y-.24))*fade(.18,.222,y)
      const arm=fade(.159,.302,x+.36*(z-.077))*fade(.624,.49,y)*sleeve
      const tail=fade(-.19,-.345,z)*fade(.28,.18,y)
      const leg=(1-arm-tail)*fade(.296,.165,y)*fade(.239,.16,hypot(x,z)*fade(.066,.158,y))
      const row=[[0,1-head-arm-tail-leg],[1,head],[2,tail],[X>0?3:4,arm],[X>0?5:6,leg]]
      return row.filter(([,w])=>w>0)
    })
    if(skin.length!==mesh.points.length||skin.some(row=>row.some(([i,w])=>!bones[i]||w<=0||!Number.isFinite(w))||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6)) throw new Error('Invalid Rimeshade skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'rimeshade',name:'Rimeshade',seed:127,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
