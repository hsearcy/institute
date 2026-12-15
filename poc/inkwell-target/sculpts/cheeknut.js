const { fade, mix, portrait, finish, strokes } = require('./starter-finish')

module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const { abs, atan2, cos, hypot, max, min, PI, round, sin, sqrt } = Math
  const tau = 2*PI
  const eyes = portrait(.15,.889,.074,.086,[144,65,13])

  // Keep the catchlights on the same side in both eyes. The irises look
  // slightly inward, leaving a crescent of ivory by the outer lid.
  function eyePaint(u,v,side,n) {
    const rim=hypot(u,v)
    if(rim>1) return
    const iris=hypot((u+.075)/.921,v)
    const pupil=hypot((u+.085)/.707,(v-.068)/.744)
    let c=mix([76,34,12],[201,104,22],fade(.19,-.84,v))
    c=mix(c,mix([28,12,6],[58,33,20],fade(-.39,.61,v)),fade(1.04,.94,pupil))
    c=mix(c,[57,24,10],fade(.855,.96,iris))
    c=mix(c,[255,229,186],fade(.99,1.046,iris))
    c=mix(c,[45,20,10],fade(.91,1,rim+.046*v))
    const dot=fade(.302,.238,hypot(side*u+.29,(v-.354)*1.16))
    const glint=fade(.152,.092,hypot(side*u-.37,(v+.42)*1.16))
    c=mix(c,[255,255,255],max(dot,glint))
    const glow=.079*fade(.94,.83,iris)*fade(.93,1.04,pupil)*fade(.19,-.63,v)
    return {color:c.map(a=>(a/255)**2.2),normal:n,roughness:.3,metallic:0,emission:[glow,.38*glow,.06*glow]}
  }

  // Stagger the rows around the dome. The two nearest seeds define both
  // the relief of each scale and the narrow painted groove around it.
  const rows = [20,20,18,16,13,10,6,1]
  function scales(angle,latitude,paint) {
    const row = (latitude-.146)/.202
    let first=10, second=10
    for(let i=max(0,round(row)-1); i<=min(7,round(row)+1); i++) {
      const u = angle*rows[i]/tau + .5*(i%2)
      const dx = u-round(u), dy = row-i
      const dist = dx*dx*2.6 + dy*dy
      if(dist<first) {
        second=first
        first=dist
        if(paint) {
          paint.u=dx
          paint.v=dy
          paint.tint=cos(round(u)*tau*3/rows[i]+i*8)
        }
      } else second=min(second,dist)
      if(rows[i]>1) second=min(second,dist+2.6*(1-2*abs(dx)))
    }
    const edge = second-first
    if(paint) paint.edge=edge
    return (.009*fade(0,.46,edge)+.012*fade(.85,0,first))*fade(-.02,.096,latitude)
  }
  function cap(x,y,z,paint) {
    const h=y-.36*z-.017*fade(.21,.35,z), radial=hypot(x,z)
    const lat=atan2(h/.304,radial/.354)
    let d=.33*(hypot(radial/.354,h/.304)-1)
    if(abs(d)<.06 && h>-.025) d-=scales(atan2(x,z),lat,paint)
    // Round the lower edge back under the brim.
    const bevel=max(0,.085-abs(d+h))
    return max(d,-h)+bevel*bevel/.34
  }

  // A flattened, tapered sweep in the sagittal plane. Use its moving
  // cross-section as the paint coordinates, including inside the spiral.
  const curl = [
    [.216,-.155,.113],[.17,-.261,.135],[.18,-.332,.148],
    [.235,-.383,.164],[.333,-.41,.183],[.468,-.437,.199],
    [.58,-.469,.212],[.665,-.524,.22],[.721,-.599,.222],
    [.737,-.681,.213],[.712,-.765,.195],[.652,-.827,.173],
    [.576,-.861,.154],[.496,-.854,.132],[.426,-.816,.108],
    [.395,-.758,.084],[.408,-.698,.065],[.452,-.671,.045],[.492,-.693,.029]
  ]
  // Cut the corners of the guide curve and interpolate the radii with it.
  const path=[curl[0]]
  for(let i=1;i<curl.length;i++) {
    for(const t of [.25,.75]) path.push(mix(curl[i-1],curl[i],t))
  }
  path.push(curl[curl.length-1])
  const segments=path.slice(1).map(([y,z,r],i)=>{
    const [a,b,w]=path[i], dy=y-a, dz=z-b, dr=r-w
    const len=hypot(dy,dz)
    return {a,b,w,dy,dz,dr,len,slope:dr/sqrt(len*len-dr*dr)}
  })
  function plume(x,y,z,paint) {
    x/=1.46
    let d=2, total=0, across=0, radius=0
    for(const seg of segments) {
      const {a,b,w,dy,dz,dr,len,slope}=seg
      const along=((y-a)*dy+(z-b)*dz)/len
      const cross=((y-a)*dz-(z-b)*dy)/len
      const radial=sqrt(x*x+cross*cross)
      // Closest point on the sloping side of a tapered capsule.
      const t=min(1,max(0,(along+radial*slope)/len))
      const r=w+t*dr
      const dist=sqrt(radial*radial+(along-t*len)**2)-r
      if(paint) {
        // Blend the local frames across a joint so the bands turn smoothly.
        const weight=len*Math.exp(-dist/.007)
        across+=cross*weight
        radius+=r*weight
        total+=weight
      }
      d=min(d,dist)
    }
    if(paint) {
      paint.angle=atan2(across/total,abs(x))
      paint.r=radius/total
    }
    return d
  }

  function build(seed, exportOptions) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const coat={r:[1,2,3,4]}
    const ball=(tag,p,r,k=.035)=>S.ball(p,r,coat,{tag,k,res:.027})
    const sweep=(tag,path,r,end,k=.025)=>S.tube(path,r,end,coat,{tag,k,res:.027})
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.354,0])
    joint('head',[0,.616,.08],.164)
    joint('tail',[0,.212,-.192],.142)
    ball('body',[0,.315,.014],[.301,.279,.292])
    ball('body',[0,.499,.024],[.241,.217,.215],.078)
    ball('head',[0,.883,.082],[.335,.307,.301],.046)
    ball('head',[0,.76,.211],[.286,.198,.202],.091)
    ball('head',[0,.695,.292],[.148,.124,.132],.046)
    for(const s of [-1,1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side
      joint(arm,[s*.207,.511,.108],.124)
      joint(leg,[s*.192,.242,0],.134)
      ball(leg,[s*.224,.235,.01],[.163,.192,.216],.035)
      ball(leg,[s*.218,.071,.108],[.095,.077,.15],.02)
      for(const i of [-1,0,1])
        ball(leg,[s*(.22+i*.069),.045,.218-.022*abs(i)-.018*i],[.047,.053,.081],.008)

      sweep(arm,[[s*.191,.522,.083],[s*.223,.477,.186],[s*.205,.492,.261],
        [s*.145,.51,.309]],.09,.077,.024)
      for(const i of [-1,0,1])
        sweep(arm,[[s*(.139+i*.041),.51,.316],[s*(.114+i*.047),.471,.35],
          [s*(.112+i*.048),.423+.015*abs(i),.345-.014*i]],.041,.031,.009)

      ball('head',[s*.256,.727,.237],[.15,.146,.167],.077)
      ball('head',[s*.141,.889,.322],[.11,.12,.072],.065)
      ball('head',[s*.05,.789,.417],[.061,.046,.054],.016)
    }
    ball('head',[0,.831,.467],[.045,.028,.032],.009)

    S.solid([0,.916,.076],.43,cap,(res,f)=>{
      for(let a=0;a<tau;a+=res/.37) for(let b=0;b<PI/2;b+=res/.34) {
        const r=.354+scales(a,b), z=r*cos(b)*cos(a)
        f(r*cos(b)*sin(a),(r-.05)*sin(b)+.36*z+.017*fade(.21,.35,z),z)
      }
    },coat,{tag:'head',k:.009,res:.021})
    for(const s of [-1,1]) {
      const ear=S.ball([s*.243,1.176,.056],[.099,.117,.086],coat,{hold:true})
      const cup=S.ball([s*.257,1.181,.142],[.069,.082,.057],coat,{hold:true})
      S.join('cut',ear,[cup],{tag:'head',k:.012,r:.012,res:.021})
    }
    const stem=S.tube([[0,1.211,.082],[.015,1.286,.081],[.046,1.341,.08],
      [.091,1.383,.079],[.16,1.42,.077]],.033,.054,coat,{hold:true})
    const cut=S.ball([.323,1.539,.08],.216,coat,{hold:true})
    S.join('cut',stem,[cut],{tag:'head',k:.014,r:.009,res:.019})

    S.solid([0,.46,-.58],.68,(x,y,z)=>plume(x,y+.46,z-.58),(res,f)=>{
      for(const {a,b,w,dy,dz,dr,len} of segments)
        for(let t=0;t<1;t+=res/len) for(let h=0;h<tau;h+=res/(w*1.46)) {
          const r=w+dr*t, offset=r*sin(h)/len
          f(1.46*r*cos(h),a+dy*t+dz*offset-.46,b+dz*t-dy*offset+.58)
        }
    },coat,{tag:'tail',k:.03,res:.026})

    // Project the smile between the two muzzle pads. Its corners rise
    // past the teeth, and the lower lip curves around the tongue.
    function smile(x,y) {
      const top=.771-.024*sin(32*x)+.018*fade(.068,.108,x)
      const lower=.611+.155*(1-sqrt(max(0,1-(x/.107)**2)))
      return max(y-top,lower-y,x-.107)
    }
    function depth(x,y,z) {
      if(y<.57 || y>1.02 || z<.234) return 0
      const lip=smile(abs(x),y)
      return fade(.234,.326,z)*(eyes.depth(x,y)-.026*fade(.011,-.034,lip)
        +.006*fade(.022,.005,abs(lip-.009)))
    }
    let mesh
    function sampleSurface([X,y,z],n,ao) {
      const x=abs(X), tag=mesh.tagAt([X,y,z])
      const warp=B.n3(X*7,y*6,z*6)-.5
      const flow=1.35*X+.043*sin(y*8+z*6)+.026*warp
      let brush=.68*strokes(B,flow,y,.9*z-.24*y)+.59*strokes(B,2.5*flow,2*y,2*z-.5*y)
      let roughness=.72, shade=1
      let c=mix([128,51,19],[175,79,27],fade(.02,.59,y+.14*brush))
      if(tag==='tail') {
        const p={}
        plume(X,y,z,p)
        const u=p.angle*p.r
        brush=strokes(B,u*1.65+.013*warp,.65*y-.5*z,x+.3*u)
        const angle=p.angle+.046*brush+.025*warp
        // Taper the bands at the root, where the returning tip overlaps.
        const root=fade(-.72,-.535,z)*fade(.45,.21,y)
        const back=fade(.248,.173,abs(abs(angle)-1.106-.121*root))
        const flank=fade(.209,.132,abs(angle-.399))
        const band=max(back,flank)*fade(.045,.114,p.r)
        c=mix(mix([117,43,15],[164,69,23],fade(.08,.82,y)),[230,178,117],band)
      } else if(tag==='head') {
        const p={}, shell=cap(X,y-.916,z-.076,p)
        const ear=hypot((x-.253)/.064,(y-1.181)/.081)
        if(y>1.219 && x<.206 && z<.15 && shell>.005) {
          const grain=sin(194*z+8*y+warp*3)
          const end=fade(.222,.215,hypot(X-.323,y-1.539,z-.08))
          c=mix([137+grain*13,65+grain*7,24],[221,138,67],end)
        } else if(shell<.006 && y>.79) {
          const edge=fade(.025,.29,p.edge??0)
          const glint=fade(.33,.02,hypot((p.u??0)+.15,(p.v??0)-.21))
          c=mix([80,38,14],[167,93,35],edge)
          c=mix(c,[245,173,82],glint*.45*edge)
          shade=(.78+.24*fade(.88,1.22,y))*(1+.087*(p.tint??0)+.14*(p.v??0))
          brush*=.48
          roughness=.54
        } else if(y>1.071 && x>.145 && z<.155) {
          c=mix([148,65,23],[85,29,14],fade(1.23,.94,ear)*fade(.064,.089,z))
          c=mix(c,[245,126,91],fade(.94,.69,ear)*fade(.072,.09,z))
        } else if(z>.067) {
          const fan=1.23*y+.38*x+.019*warp
          brush=.69*strokes(B,fan,X-.27*y,z+.08*sin(x*12))+.52*strokes(B,2.6*fan,2*X,2*z)
          const h=y+.075*brush
          const mask=hypot((x-.157+.25*(h-.894))/.118,(h-.892)/.199)
          const puff=hypot((x-.259)/.174,(h-.718)/.168,(z-.256)/.257)
          const cream=max(fade(1.05,.96,mask)*fade(.225,.297,z),
            fade(1.08,.94,puff),fade(.843,.82,h)*fade(.12,.245,z))
          c=mix(mix(c,[116,50,18],.62*fade(.808,.948,y)),[225,182,128],cream)
          const cheekAngle=atan2((x-.256)/.15,(z-.237)/.167)
          const blush=hypot((cheekAngle-.377)/.692,(y-.735+.087*brush)/.078)
          c=mix(c,[229,101,66],fade(1.18,.72,blush))
          if(z>.272) {
            const u=(x-.15)/.074,v=(y-.889)/.086
            const eye=eyePaint(u,v,Math.sign(X),n)
            if(eye) return eye
            shade*=1-eyes.shadow(x,y)-.22*fade(.981,1.056,y)
            const lid=fade(1.145,1.026,hypot(u,v))*fade(-.36,.4,v)
            const lash=fade(.021,.005,abs(y-.908-1.24*(x-.222)))*fade(.253,.224,x)*fade(.207,.218,x)
            c=mix(c,[54,24,11],max(lid,lash))
            const brow=hypot((x-.136)/.034,(y-1.002+.29*(x-.136))/.012)
            c=mix(c,[86,37,13],fade(1.22,.74,brow))
            if(x<.124 && y<.87 && z>.34) {
              const lip=smile(x,y)
              let mouth=mix([128,31,23],[54,13,11],fade(.6,.745,y))
              const tongue=hypot((x-.014)/.048,(y-.632)/.047)
              mouth=mix(mouth,[255,112,88],fade(1.07,.93,tongue))
              const tooth=hypot(max(0,abs(x-.017)-.006),max(0,abs(y-.743)-.024))
              mouth=mix(mouth,[255,244,207],fade(.011,.007,tooth))
              c=mix(c,[142,68,28],fade(.018,.002,lip)*.65)
              c=mix(c,mouth,fade(.004,-.002,lip))
              const freckles=min(hypot(x-.063,y-.798),hypot(x-.082,y-.784),hypot(x-.049,y-.781))
              c=mix(c,[127,61,25],fade(.005,.002,freckles))
              shade*=1-.25*fade(.004,0,x)*fade(.766,.78,y)*fade(.827,.814,y)
              if(z>.452 && y>.8) {
                const nose=hypot(x/(.043+min(0,y-.832)*.7),(y-.834)/.027)
                c=mix(c,[52,21,10],fade(1.09,.93,nose))
                c=mix(c,[241,166,97],fade(.012,.005,hypot(X+.014,2*(y-.845))))
                roughness=.37
              }
            }
          }
        }
      } else if(tag==='body') {
        const bib=hypot(x/.218,(y-.329)/.315)
        c=mix(c,[225,181,125],fade(1.035,.96,bib+.123*brush)*fade(.046,.145,z))
      } else {
        const arm=tag.startsWith('arm')
        const fold=arm?abs(abs(x-.113)-.024):abs(abs(x-.22)-.032)
        const fingers=arm?fade(.515,.445,y)*fade(.327,.36,z):fade(.12,.068,y)*fade(.17,.259,z)
        shade*=1-.36*fingers*fade(.012,.003,fold)
        c=mix(c,[128,49,14],arm?fade(.536,.387,y):fade(.139,.045,y))
      }
      const light=(.876+.063*n[1]+1.04*brush+.073*warp)*shade*ao*(1-.34*fade(.102,0,y))
      return {color:c.map(a=>min(1,a*light/255)**2.2),normal:n,roughness,metallic:0,emission:[0,0,0]}
    }

    if(exportOptions) {
      const bounds={min:[-.46,-.07,-1.12],max:[.46,1.51,.56]}, resolution=.018
      const field=S.modelSource().field
      const raw=K.model.fromSdf((x,y,z)=>{
        const d=field.sdf(x,y,z)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:600000})
      // Discard tiny enclosed pockets where the paws fold against the chest.
      const neighbors=raw.points.map(()=>[])
      for(const [a,b,c] of raw.faces) {
        neighbors[a].push(b,c)
        neighbors[b].push(a,c)
        neighbors[c].push(a,b)
      }
      const stack=[raw.points.findIndex(([x,y,z])=>abs(x)<.1 && y<.4 && z>.25)]
      const remap=raw.points.map(()=>-1), points=[]
      while(stack.length) {
        const i=stack.pop()
        if(remap[i]>=0) continue
        remap[i]=points.push(raw.points[i])-1
        stack.push(...neighbors[i])
      }
      if(points.length<.99*raw.points.length) throw new Error('Disconnected Cheeknut part')
      const triangles=raw.faces.filter(f=>remap[f[0]]>=0).map(f=>f.map(i=>remap[i]))
      // The scale relief needs a finer starting grid than the default
      // simplification budget supports. Assign part tags after reduction.
      const reduced=K.procedural.geometry.simplifyQEM({points,triangles},
        {target:exportOptions.targetTriangles??14000,maxPairs:4200000,minNormal:.18})
      if(reduced.status!=='ok') throw new Error('Cheeknut reduction: '+reduced.status)
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Cheeknut',fur:false,resolution,bounds,topology})
      finish(mesh,field,sampleSurface,depth)
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.7,-.14],dist:4,pitch:.12,yaw:.5}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const phase=t*tau/2.4
      pup.pose.head={rot:[2*sin(phase),3*cos(phase),1.5*sin(phase)]}
      pup.pose.armL={rot:[4*sin(phase),0,2*cos(phase)]}
      pup.pose.armR={rot:[4*sin(phase),0,-2*cos(phase)]}
      pup.pose.tail={rot:[2*cos(phase),3*sin(phase),0]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:2.4,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Retain the seven anchors and apply the same remap to every Idle frame.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      return {...joint,parent:joint.parent===null?null:anchors.indexOf(joint.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    model.meshes[0].weights=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(model.joints.length!==7 || model.meshes[0].weights.some(row=>row.some(([i,w])=>i<0 || i>=7 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Cheeknut skin')
    return model
  }
  return {id:'cheeknut',name:'Cheeknut',seed:42,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
