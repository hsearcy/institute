const {fade, mix, strokes, finish} = require('./starter-finish')
const {abs, min, max, cos, sin, PI, hypot} = Math

// Keep the continuous skin before spending the triangle budget on its folds.
function connectedSurface({points,faces}) {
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
  if(size<.99*points.length) throw new Error('Detached Velvetail detail')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

// Split on a grid plane just outside the crown. QEM keeps open boundaries
// fixed, so one reduced ribbon can share its root with either side of the head.
function mirroredEars(raw,simplify,target) {
  const rootX=.168, onRoot=x=>abs(abs(x)-rootX)<1e-7
  const ribbonPoint=raw.points.map(([x,y,z])=>abs(x)>=rootX-1e-7 && (y>1.015 || (z<.2 && y>.88)))
  const rest=[], left=[]
  for(const face of raw.faces) {
    if(!face.every(i=>ribbonPoint[i])) rest.push(face)
    else if(raw.points[face[0]][0]>0) left.push(face)
  }
  function reduce(faces,target) {
    const points=[], ids=new Map()
    const triangles=faces.map(f=>f.map(i=>{
      if(!ids.has(i)) ids.set(i,points.push(raw.points[i])-1)
      return ids.get(i)
    }))
    const result=simplify({points,triangles},{target,minNormal:.18,maxPairs:6200000})
    if(result.status!=='ok') throw new Error('Velvetail reduction failed: '+result.status)
    return result
  }
  const ear=reduce(left,Math.round(target*.112))
  const body=reduce(rest,target-2*ear.triangles.length)
  const points=body.points.map(p=>p.slice()), faces=body.triangles.slice()
  const key=(x,y,z)=>[x,y,z].map(v=>Math.round(v*1e7)).join('/')
  const seam=new Map()
  points.forEach(([x,y,z],i)=>{if(onRoot(x)) seam.set(key(x,y,z),i)})
  for(const s of [1,-1]) {
    const ids=ear.points.map(([x,y,z])=>{
      if(!onRoot(x)) return points.push([s*x,y,z])-1
      const id=seam.get(key(s*x,y,z))
      if(id===undefined) throw new Error('Unmatched Velvetail ear root')
      return id
    })
    for(const [a,b,c] of ear.triangles)
      faces.push(s>0?[ids[a],ids[b],ids[c]]:[ids[a],ids[c],ids[b]])
  }
  return {points,faces,closed:true}
}

// One crown-to-tip profile for both ears. X, height, breadth, depth, roll.
const ribbon=[
  [.098,1.111,.037,.032,.60],
  [.209,1.151,.074,.051,.79],
  [.281,1.214,.080,.046,.97],
  [.335,1.264,.077,.043,1.09],
  [.378,1.266,.082,.043,1.17],
  [.421,1.210,.099,.046,1.16],
  [.459,1.124,.116,.049,1.09],
  [.481,1.048,.123,.051,1.02],
  [.462,1.014,.111,.047,.96],
  [.397,1.041,.059,.032,.75],
  [.333,1.148,.013,.011,.54]
]
function section(z) {
  const q=max(0,min(10,(.404-z)*10)), i=min(9,Math.floor(q)), t=q-i
  const a=ribbon[max(0,i-1)], b=ribbon[i], c=ribbon[i+1], d=ribbon[min(10,i+2)]
  function cubic(j) {
    const l=.5*(c[j]-a[j]), r=.5*(d[j]-b[j]), diff=c[j]-b[j]
    return b[j]+t*(l+t*(3*diff-2*l-r+t*(l+r-2*diff)))
  }
  const angle=cubic(4)
  return {x:cubic(0),y:cubic(1),w:cubic(2),h:cubic(3),a:cos(angle),b:sin(angle),q}
}
function ribbonUV(x,y,r) {
  const dx=x-r.x, dy=y-r.y, u=(r.a*dx+r.b*dy)/r.w
  const v=(r.a*dy-r.b*dx)/r.h
  return [u,v]
}
const cup=(u,q)=>.69*max(0,1-1.59*u*u)**2*fade(.4,1.4,q)*fade(8.8,4.7,q)
function orbit(x,y,z) {
  const u=(.79*(abs(x)-.087)-.613*(z-.509))/.048
  const v=(y-1.009-.015*u)/.045
  return [u,v,hypot(u,v*(1+.135*u*u))]
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.565,0])
    joint('head',[0,.896,.379],'body',.146)
    joint('tail',[0,.597,-.384],'body',.135)
    for(const s of [1,-1]) joint(s>0?'earL':'earR',[s*.123,1.116,.386],'head',.106)
    for(const s of [1,-1]) joint(s>0?'legFL':'legFR',[s*.11,.542,.274],'body',.184)
    for(const s of [1,-1]) joint(s>0?'legBL':'legBR',[s*.121,.558,-.214],'body',.202)

    const coat=(kind,extra)=>({r:[1,2,3,4],kind,...extra})
    let group=0
    function region(tag,s=1,k=.029) {
      const opts={tag,k,g:++group,res:.022}
      const mirror=([x,y,z])=>tag==='head'?[s*x,y+.014,z+.035]:[s*x,y,z]
      const ball=(p,r,kind)=>S.ball(mirror(p),r,coat(kind),opts)
      const tube=(path,r,end,kind)=>S.tube(path.map(mirror),r,end,coat(kind),opts)
      const tuft=(r,...path)=>S.tube(path.map(mirror),t=>.006+(r-.006)*(1-t*t),0,
        coat('tuft'),{...opts,g:++group,k:.009})
      return {ball,tube,tuft}
    }

    // Pointed, convex petals with a raised midrib. The same frame defines the brush direction.
    const V=K.V
    function petal(tag,kind,start,end,width,depth,across,bend) {
      const center=V.mul(V.add(start,end),.5), len=V.dist(start,end)*.5
      const axis=V.norm(V.sub(end,start)), out=V.norm(V.cross(across,axis)), side=V.cross(axis,out)
      const arc=t=>-bend*(1-t*t)
      const profile=t=>1.01-.39*t*t-.62*abs(t)**1.48
      S.solid(center,len+width,(x,y,z)=>{
        const t=y/len
        return (hypot(x/width,(z-arc(t))/depth)-profile(t))*depth
      },(res,visit)=>{
        for(let t=-1;t<=1;t+=res/len*.5) for(let a=0;a<2*PI;a+=res/width) {
          visit(width*profile(t)*cos(a),t*len,arc(t)+depth*profile(t)*sin(a))
        }
      },coat(kind,{center,len,axis,side,width}),{tag,ax:[side,axis,out],k:.008,g:++group,res:.018})
    }

    const body=region('body',1,.048)
    body.ball([0,.568,-.005],[.148,.138,.358])
    body.ball([0,.543,.232],[.174,.202,.189])
    body.ball([0,.56,-.214],[.168,.171,.19])
    body.tube([[0,.595,.261],[0,.733,.319],[0,.906,.356]],.158,.102)
    body.tuft(.081,[0,.529,.381],[0,.457,.399],[0,.401,.408],[0,.329,.391])
    // Fill the bases of the two whorls where the petals meet the neck.
    body.ball([0,.755,.319],[.166,.068,.169])
    const head=region('head',1,.032)
    head.ball([0,1.009,.389],[.159,.148,.16])
    head.ball([0,.957,.411],[.153,.099,.146])
    head.ball([0,.933,.495],[.087,.061,.085])
    head.tuft(.041,[0,1.111,.464],[0,1.118,.495],[0,1.084,.519],[0,1.057,.526])
    head.tuft(.037,[0,1.113,.455],[0,1.166,.448],[0,1.213,.411])

    for(const s of [1,-1]) {
      const side=s>0?'L':'R'
      const face=region('head',s,.021)
      face.ball([.043,1.137,.437],[.036,.044,.038])
      face.ball([.032,.937,.551],[.044,.036,.052])
      face.tuft(.042,[.104,.962,.452],[.151,.959,.414],[.182,.965,.382],[.202,.982,.352])
      face.tuft(.036,[.101,.944,.441],[.145,.937,.394],[.198,.946,.326])
      face.tuft(.029,[.111,.934,.411],[.146,.916,.368],[.178,.911,.315])
      face.tuft(.044,[.039,1.118,.383],[.05,1.201,.35],[.059,1.276,.296],
        [.085,1.327,.251],[.107,1.355,.193])
      face.tuft(.037,[.057,1.15,.372],[.085,1.229,.344],[.102,1.274,.311],
        [.14,1.288,.284],[.157,1.276,.256])
      face.tuft(.029,[.06,1.135,.411],[.089,1.194,.37],[.131,1.214,.334])
      face.tuft(.024,[.024,1.111,.475],[.045,1.146,.464],[.053,1.177,.443])

      const ear='ear'+side
      S.solid([s*.285,1.08,-.096],.65,(X,Y,Z)=>{
        const x=s*X+.285, y=Y+1.08, z=Z-.096
        const r=section(z), [u,v]=ribbonUV(x,y,r)
        const w=v<0?v/(1-cup(u,r.q)):v
        return max(abs(Z)-.5,(hypot(u,w)-1)*r.h)
      },(res,visit)=>{
        for(let z=.404;z>=-.596;z-=res*.45) {
          const r=section(z)
          for(let a=0;a<2*PI;a+=res/r.w*.6) {
            const u=cos(a), v=sin(a)*(1-(sin(a)<0?cup(u,r.q):0))
            visit(s*(r.x-.285+r.a*u*r.w-r.b*v*r.h),r.y-1.08+r.b*u*r.w+r.a*v*r.h,z+.096)
          }
        }
      },coat('ribbon'),{tag:ear,g:++group,k:.014,res:.019})

      const chest=region('body',s)
      chest.tuft(.056,[.054,.548,.365],[.072,.462,.394],[.099,.38,.38])
      chest.tuft(.042,[.102,.571,.358],[.143,.507,.343],[.186,.446,.313])
      chest.tuft(.041,[.063,.806,.253],[.102,.828,.207],[.144,.866,.164])

      const front='legF'+side, back='legB'+side
      const arm=region(front,s,.029)
      arm.ball([.114,.496,.259],[.088,.154,.115])
      arm.tube([[.108,.486,.267],[.098,.348,.257],[.084,.203,.272],[.078,.095,.305]],.078,.049)
      const leg=region(back,s,.035)
      leg.ball([.119,.526,-.221],[.114,.175,.156])
      leg.tube([[.119,.53,-.198],[.125,.436,-.192]],.12,.101)
      leg.tube([[.124,.44,-.194],[.131,.379,-.261],[.139,.326,-.341],[.143,.281,-.388]],.103,.059)
      leg.tube([[.143,.287,-.381],[.148,.17,-.443],[.145,.091,-.451]],.061,.049)
      for(const [tag,x,z] of [[front,.078,.312],[back,.145,-.441]]) {
        const paw=region(tag,s,.015)
        paw.ball([x,.06,z],[.063,.059,.072])
        paw.tube([[x,.12,z-.013],[x,.059,z+.025]],.048,.054)
        for(const i of [-1,0,1])
          region(tag,s,.005).ball([x+i*.04,.045,z+.067-.011*abs(i)],[.026,.04,.048],'toe')
      }
    }
    region('head',1,.006).ball([0,.955,.599],[.028,.017,.016],'nose')

    // Two staggered whorls, with a single pendant over the breastbone.
    for(const upper of [false,true]) {
      const count=upper?8:10
      for(let i=0;i<count;i++) {
        const a=(i+(upper?.5:0))*2*PI/count, x=sin(a), z=cos(a)
        const r=upper?.252:.249-.054*max(0,z)**12
        const y=upper?.767-.053*z:.669-.054*z-.085*max(0,z)**12
        petal('body',upper?'cream':'gold',[.05*x,.832,.322+.05*z],
          [r*x,y,.322+r*z],upper?.067:.071,upper?.039:.046,[z,0,-x],upper?.019:.029)
      }
    }
    body.tube([[0,.58,-.313],[0,.608,-.501]],.079,.072,'stem')
    const tail=region('tail',1,.013)
    tail.ball([.024,.626,-.514],[.097,.098,.08],'starCore')
    for(let i=0;i<5;i++) {
      const a=i*2*PI/5, x=sin(a), y=cos(a)
      petal('tail','star',[.037-.038*x,.626-.042*y,-.555-.016*x],
        [.037+.189*x,.626+.206*y,-.504+.083*x-.023*y],.075,.097,[.917*y,-x,.399*y],.021)
    }

    const sparks=[[-.207,.567,.084,.109],[-.136,.633,.025,.033],
      [-.268,.635,.021,.028],[-.289,.482,.036,.05],[-.153,.493,.013,.019]]

    function sampleSurface(p,n,ao) {
      const {tag,material:m}=field.surfaceAt(...p)
      const [X,y,z]=tag==='head'?[p[0],p[1]-.014,p[2]-.035]:p, x=abs(X)
      const warp=B.n3(8*(m.kind==='ribbon'?x:X),7*y,6*z)-.5
      let u=x+.027*warp+.016*sin(7*y+5*z), v=y, w=z+.021*warp
      let along,across,r
      if(m.kind==='ribbon') {
        r=section(z)
        ;[across,along]=ribbonUV(x,y,r)
        u=.11*across+.013*warp
        v=z
        w=.036*along
      } else if(m.axis) {
        const d=V.sub(p,m.center)
        along=V.dot(d,m.axis)/m.len
        across=V.dot(d,m.side)/m.width
        u=.087*across+.015*warp
        v=.16*along
        w=.01*warp
      } else if(z<.22 && y>.37 && y<.75) {
        w=y+.15*z+.036*warp
        v=z
      }
      const brush=strokes(B,1.54*u,1.23*v,1.51*w)+.083*warp
      const light=fade(-.92,.84,n[1]+.14*n[2]+.5*brush)
      const ivory=mix([186,140,122],[212,186,161],light)
      const coral=mix([205,92,76],[236,148,121],light)
      let c=ivory, roughness=.78, emission=[0,0,0]
      if(r) {
        const lip=abs(across)
        const feather=.68*sin(15*across+1.3)+.36*sin(23*across)+1.5*brush
        const tip=fade(5.1,7.5,r.q-.6*feather-.8*lip)
        c=mix(ivory,coral,tip)
        const edge=6.1+feather+.52*lip-.35*along
        c=mix(c,coral,.81*fade(edge-.13,edge+.18,r.q))
        const flash=fade(4.9,5.5,r.q)*fade(7.9,6.1,r.q)
        c=mix(c,ivory,.77*flash*fade(.08,.015,abs(across-.47+.24*(r.q-6)+.2*brush)))
        const bowl=fade(.79,.54,lip+.13*brush)*fade(0,.21,-along)*fade(.47,1.18,r.q)*fade(6.9,4.1,r.q)
        c=mix(c,mix([153,66,59],[224,124,102],fade(1,6,r.q)),bowl)
      } else if(m.axis || tag==='tail') {
        const gold=mix([170,90,36],[230,158,64],light)
        c=gold
        if(m.axis) {
          const ridge=fade(.96,.02,abs(across)+.29*brush)
          const core=fade(.96,.22,along+.45*abs(across)+brush)
          c=mix(gold,[254,214,137],.4*ridge+.28*core)
          c=mix(c,[255,229,167],.38*fade(.11,.02,abs(across+.025*warp)))
          if(tag==='body') {
            const border=m.kind==='cream'?.42:-.18
            c=mix(c,ivory,fade(border+.18,border-.11,along+.48*abs(across)+.77*brush))
          }
        }
        if(tag==='tail') {
          roughness=.52
          emission=[.083,.039,.006]
        }
      } else if(tag==='head') {
        const [a,b,d]=orbit(X,y,z)
        if(y>1.128) c=mix(c,coral,.63*fade(1.17,1.37,y+.27*brush))
        if(z>.399 && y<1.135) {
          const cheek=hypot((x-.122)/.045,(y-.957-.15*(x-.13)+.087*brush)/.022)
          c=mix(c,[232,126,102],fade(1.26,.57,cheek))
          const ink=[55,22,24]
          const brow=hypot((a+.05)/.53,(b-1.42+.37*a*a)/.124)
          c=mix(c,[166,88,59],fade(1.21,.71,brow))
          c=mix(c,ink,.26*fade(1.41,1,d)*fade(-.83,.69,b))
          const rim=d-.094*b
          c=mix(c,ink,fade(1.15,1.02,rim))
          for(const h of [.03,.32]) {
            const lash=abs(b-.33-h-1.29*(a-.89+h*.35))
            c=mix(c,ink,fade(.175,.037,lash)*fade(.65,.92,a+h*.46)*fade(1.58,1.24,a+h*.64))
          }
          if(d<1.035) {
            const iris=hypot((a+.061)/.848,b), pupil=hypot((a+.086)/.576,(b-.062)/.735)
            const gold=fade(.07,-.91,b)
            let ruby=mix([99,28,38],[235,127,25],gold)
            ruby=mix(ruby,[255,204,75],.69*fade(.69,.86,iris)*gold)
            ruby=mix(ruby,mix([34,12,18],[103,44,45],fade(.17,1,b)),fade(1.1,.94,pupil))
            ruby=mix(ruby,ink,fade(.89,1,iris))
            c=mix([251,212,177],ruby,fade(1.06,.98,iris))
            c=mix(c,ink,fade(.89,1.025,d+.082*b))
            const dx=Math.sign(X)*a
            const sparkle=max(fade(.301,.17,hypot(dx+.273,b-.394)),
              fade(.153,.053,hypot(dx-.291,b+.526)))
            c=mix(c,[255,252,239],sparkle)
            const glow=.32*sparkle+.112*gold*fade(.93,1.15,pupil)
            return {color:c.map(q=>(q/255)**2.2),normal:n,roughness:.23,metallic:0,emission:c.map(q=>q/255*glow)}
          }
          if(z>.534) {
            const smile=abs(y-.915-14*(x-.031)**2)
            const lip=fade(.006,.001,smile)*fade(.073,.057,x)
            const cleft=fade(.0045,.001,x)*fade(.917,.93,y)*fade(.96,.943,y)
            c=mix(c,[82,35,27],max(lip,cleft))
            if(y>.93 && z>.573) {
              const nose=hypot(x/(.026+.52*(y-.955)),(y-.955)/.016)
              c=mix(c,mix([150,55,50],[248,143,126],fade(.939,.967,y)),fade(1.18,.83,nose))
              c=mix(c,[255,226,194],fade(.008,.002,hypot(X+.009,y-.961)))
            }
          }
        }
      } else {
        const front=z>0
        if(y<.395) {
          const angle=Math.atan2(x-(front?.089:.144),z-(front?.27:-.395))
          const h=y+.032*sin(8*angle+.7)+.018*sin(13*angle)+.096*brush-(front?0:.026)
          const band=fade(.146,.173,h)*fade(.318,.257,h)
          c=mix(c,coral,.98*band)
          const toe=abs(abs(x-(front?.078:.145))-.02)
          const seam=fade(.008,.002,toe)*fade(.049,.09,z-(front?.312:-.441))*fade(.091,.054,y)
          c=mix(c,[125,64,42],.67*seam)
        }
        if(x>.153 && z<-.055 && y>.397) {
          for(const [cz,cy,rx,ry] of sparks) {
            const a=(z-cz-.138*(y-cy))/rx, b=(y-cy)/ry
            const d=abs(a)**.59+abs(b)**.59
            const t=fade(1.15,.94,d)*fade(.153,.182,x)
            const tint=mix([191,91,18],[255,190,51],fade(1,.77,d))
            c=mix(c,mix(tint,[255,224,127],fade(.76,.28,d)),t)
            emission=[max(emission[0],.09*t),max(emission[1],.034*t),0]
          }
        }
      }
      const shade=(.954+.605*brush)*(.29+.71*ao)*(1-.23*fade(.064,0,y))
      return {color:c.map(q=>min(1,q*shade/255)**2.2),normal:n,roughness,metallic:0,emission}
    }

    let field,mesh
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.6,-.044,-.742],max:[.6,1.44,.701]}, resolution=.012
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=field.sdf(x,y,z)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1600000}))
      const topology=mirroredEars(raw,K.procedural.geometry.simplifyQEM,options.targetTriangles??14500)
      mesh=K.model.fromSculpt(S,{name:'Velvetail',fur:false,resolution,bounds,topology})
      finish(mesh,field,sampleSurface,(x,y,z)=>{
        if(z<.398 || y<.92 || y>1.11) return 0
        const d=orbit(x,y-.014,z-.035)[2]
        return .008*fade(1.1,0,d)-.002*fade(.4,0,abs(d-1))
      })
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.69,0],dist:3.5,pitch:.1,yaw:.42}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3.2
      pup.pose.head={rot:[1.4*sin(a),2.6*sin(a),1.4*cos(a)]}
      pup.pose.tail={rot:[5*sin(2*a),7*cos(a),3*sin(a)]}
      for(const s of [1,-1]) {
        const sway=sin(a-.22*s)
        pup.pose[s>0?'earL':'earR']={rot:[1.8*sway,1.2*s*cos(a),1.4*s*sway]}
      }
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3.2,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Keep only anatomical anchors, in the same order for skin and animation.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      return {...joint,parent:joint.parent===null?null:anchors.indexOf(joint.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    model.meshes[0].weights=skin
    if(model.joints.length!==9 || skin.some(row=>row.some(([i,w])=>i<0 || i>=9 || w<0 || !Number.isFinite(w))))
      throw new Error('Incomplete Velvetail skin')
    return model
  }
  return {id:'velvetail',name:'Velvetail',seed:42,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
