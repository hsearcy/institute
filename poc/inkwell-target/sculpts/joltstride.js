const { fade, mix, strokes } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, atan2, PI } = Math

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
  if(size<points.length*.99) throw new Error('Disconnected Joltstride part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}
module.exports = ({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.51,0])
    joint('head',[0,.986,.019],.076)
    joint('tail',[0,.485,-.091],.085)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.166,.843,0],.098)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.102,.45,0],.128)

    const coat={r:[1,2,3,4]}
    const ball=(tag,p,r,k=.024)=>S.ball(p,r,coat,{tag,k,res:.018})
    const sweep=(tag,pts,r,end,k=.018)=>S.tube(pts,r,end,coat,{tag,k,res:.018})
    ball('body',[0,.488,-.007],[.146,.131,.115])
    ball('body',[0,.613,0],[.129,.192,.102],.039)
    ball('body',[0,.803,.002],[.171,.151,.124],.043)
    sweep('body',[[0,.861,.005],[0,1.04,.031]],.102,.084,.042)
    sweep('body',[[0,.854,.099],[0,.794,.146],[0,.67,.176]],.094,.009,.016)
    ball('head',[0,1.129,.032],[.18,.161,.155])
    ball('head',[0,1.052,.097],[.155,.081,.114])
    ball('head',[0,1.033,.172],[.095,.056,.071],.017)
    ball('head',[0,1.058,.238],[.033,.018,.017],.004)
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side
      const p=(x,y,z)=>[s*x,y,z]
      const shell=S.tube([p(.121,1.211,.01),p(.18,1.321,-.004),p(.207,1.408,-.027)],.082,.012,coat,{hold:true})
      const hollow=S.tube([p(.135,1.246,.079),p(.197,1.37,.001)],.052,.012,coat,{hold:true})
      S.join('cut',shell,[hollow],{tag:'head',k:.016,r:.007,res:.015})
      sweep('head',[p(.177,1.325,-.018),p(.211,1.399,-.033),p(.213,1.449,-.053)],.034,.005,.009)
      sweep('head',[p(.179,1.32,-.004),p(.237,1.402,-.012)],.029,.006,.008)
      sweep('head',[p(.115,1.11,.05),p(.18,1.09,.036),p(.232,1.124,.001)],.073,.004,.018)
      sweep('head',[p(.116,1.071,.078),p(.183,1.067,.049),p(.235,1.026,.003)],.063,.006,.012)
      sweep('head',[p(.094,1.045,.069),p(.152,1.032,.05),p(.175,.987,.011)],.048,.005,.011)
      sweep('head',[p(.036,1.148,.178),p(.087,1.174,.151),p(.14,1.178,.103)],.019,.01,.013)
      // The ruff overlaps in three layers, with the central lock lowest.
      sweep('body',[p(.038,.854,.14),p(.078,.807,.16),p(.085,.732,.18)],.055,.006,.009)
      sweep('body',[p(.076,.869,.087),p(.112,.861,.122),p(.149,.804,.137)],.052,.006,.012)
      sweep('body',[p(.068,.896,.063),p(.139,.911,.095)],.052,.005,.013)
      sweep(arm,[p(.17,.844,0),p(.214,.795,.002),p(.287,.697,-.009)],.072,.048,.02)
      sweep(arm,[p(.16,.871,0),p(.233,.89,-.043)],.059,.006,.013)
      sweep(arm,[p(.281,.691,-.009),p(.33,.606,.01),p(.354,.512,.047)],.066,.047,.017)
      sweep(arm,[p(.322,.606,.002),p(.369,.677,-.033)],.048,.005,.009)
      ball(arm,p(.364,.46,.063),[.068,.085,.055],.017)
      sweep(arm,[p(.333,.478,.084),p(.275,.442,.111),p(.278,.396,.127)],.027,.012,.005)
      sweep(leg,[p(.111,.448,0),p(.157,.362,.053),p(.162,.31,.074)],.094,.074,.025)
      sweep(leg,[p(.162,.31,.072),p(.145,.193,-.037)],.074,.053,.016)
      sweep(leg,[p(.144,.212,-.03),p(.173,.069,.004)],.055,.054,.013)
      sweep(leg,[p(.143,.185,-.035),p(.119,.249,-.096)],.042,.005,.012)
      ball(leg,p(.19,.046,.058),[.083,.062,.119],.019)
      for(const i of [-1,0,1]) {
        const dx=i*.055, tip=.359+.014*abs(i)
        sweep(arm,[p(.374+dx*.76,.438,.068),p(.383+dx,tip+.022,.086),p(.372+dx,tip,.105)],.027,.016,.004)
        sweep(arm,[p(.372+dx,tip,.105),p(.359+dx,tip-.023,.128)],.015,.004,.002)
        const toe=.208+i*.058, z=.192-.017*abs(i)
        sweep(leg,[p(toe-.018,.051,.096),p(toe,.037,z)],.042,.038,.007)
        sweep(leg,[p(toe,.039,z+.017),p(toe+.011,.008,z+.064)],.021,.004,.003)
      }
    }

    // The blade lies diagonally across the back so the bolt reads from both axes.
    sweep('tail',[[0,.488,-.091],[.042,.427,-.211],[.178,.401,-.309],[.379,.437,-.415]],.051,.042,.018)
    const bolt=[[.324,.412],[.31,.584],[.44,.685],[.338,.79],[.734,1.043],
      [.568,.799],[.654,.681],[.418,.549],[.404,.419]]
    function edge(u,y) {
      let inside=false,d=1
      for(let i=0;i<bolt.length;i++) {
        const [a,b]=bolt[i], [c,e]=bolt[(i+1)%bolt.length]
        const dx=c-a,dy=e-b
        if((b>y)!==(e>y)&&u<a+(y-b)*dx/dy) inside=!inside
        const t=max(0,min(1,((u-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)))
        d=min(d,hypot(u-a-t*dx,y-b-t*dy))
      }
      return inside?-d:d
    }
    const blade=ball('tail',[.476,.72,-.494],.459,.009)
    blade.sd=(x,y,z)=>{
      const d=edge(.8*(x-.078)-.6*(z+.19),y), w=abs(.6*(x-.078)+.8*(z+.19))
      return max(d,w-.046+.029*fade(.82,1.03,y),.76*(w+d*.54-.012))
    }

    let mesh,field
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.48,-.035,-.668],max:[.704,1.491,.302]}, resolution=.012
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(field.sdf(x,y,z),-y)
        return d<0?min(-.00014,d):max(.00014,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:2000000}))
      const target=options.targetTriangles??14500
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:8000000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Joltstride reduction failed: '+status)
      const topology=connectedSurface({points,faces:triangles})
      const edges=new Map()
      for(const f of triangles) for(let i=0;i<3;i++) {
        const a=f[i], b=f[(i+1)%3], key=min(a,b)*points.length+max(a,b)
        edges.set(key,(edges.get(key)||0)+1)
      }
      if(topology.faces.length!==target||topology.points.length-edges.size+target!==2||[...edges.values()].some(n=>n!==2))
        throw new Error('Invalid Joltstride surface topology')
      mesh=K.model.fromSculpt(S,{name:'Joltstride',fur:false,bounds,resolution,topology})
      mesh.points=mesh.points.map(([x,y,z])=>[x,y<.003?0:y,z])
      mesh.sampleSurface=sampleSurface
    }

    function sampleSurface([X,y,z],n) {
      const x=abs(X), tag=mesh.tagAt([X,y,z])
      const brush=strokes(B,x+.24*z,y-.33*x,z+.26*y)
      const amber=[230,138,36], cream=[245,235,208], dark=[52,38,34], gold=[248,206,70]
      const ink=[38,20,21]
      let c=mix([184,83,22],amber,.42+.58*fade(-.8,.5,n[1]+brush))
      let glow=0,roughness=.76
      const line=(d,w=.003)=>fade(w,-w,d)
      if(tag==='head') {
        const h=y-1.13
        if(y>1.18) {
          const length=h+.29*x
          const stripe=min(x-.32*(length-.036),abs(x-.037-.17*h)-.22*(length-.075))
          if(x<.091) c=mix(c,dark,line(stripe)*fade(1.148,1.216,y))
          const inner=abs(x-.138-.45*(y-1.24))+.29*(y-1.24)
          if(x>.102&&z>-.012&&y>1.211) {
            c=mix(c,[119,55,32],line(inner-.045))
            c=mix(c,[238,165,116],line(inner-.035))
            const tuft=.144+.25*(y-1.24)+.01*cos(216*y)
            c=mix(c,cream,line(max(x-tuft,inner-.031,y-1.294)))
          }
          c=mix(c,dark,fade(1.295,1.348,y+.24*(x-.17)+.012*cos(146*x)+.07*brush))
        }
        if(z>.008) {
          c=mix(c,cream,line(y-1.071+.16*x-.027*fade(.11,.2,x),.007))
          const blush=hypot((x-.127)/.05,(y-1.073-.37*(x-.127))/.035)
          c=mix(c,[217,100,58],fade(1.21,.59,blush)*fade(.064,.1,z))
          const u=abs(x-.126),v=abs(y-1.073)
          const spark=min(max(u,v)+1.9*min(u,v)-.023,hypot(x-.154,y-1.086)-.006)
          glow=.47*line(spark)*fade(.07,.1,z)
          c=mix(c,[255,243,145],glow*2.1)
        }
        if(z>.124) {
          const a=x-.077,b=y-1.122-.46*a
          const eye=hypot(a/.051,b/(b>0?.025:.036))
          const brow=hypot((x-.055)/.012,(y-1.161-1.15*(x-.055))/.022)
          c=mix(c,cream,line(brow-1,.17))
          c=mix(c,ink,line(eye-1.08,.084))
          if(eye<1) {
            const iris=hypot((x-.068)/.03,(y-1.12)/.037)
            let color=mix([255,248,213],ink,line(iris-1,.08))
            color=mix(color,mix([255,194,51],[125,49,14],fade(1.09,1.14,y)),line(iris-.87,.07))
            color=mix(color,ink,line(hypot((x-.066)/.013,(y-1.12)/.024)-1,.12))
            color=mix(color,[255,255,248],line(hypot(X-.01-Math.sign(X)*.066,y-1.128)-.009,.002))
            c=mix(c,color,line(eye-(b>0?.73:.88),.065))
            roughness=.22
          }
          const smile=1.024-.009*sin(53*x)+.019*fade(.04,.069,x)+.09*X
          const mouth=min(abs(y-smile)-.0037,max(x-.003,abs(y-1.036)-.013))
          if(x<.069&&z>.183) {
            const fang=max(abs(X-.052)+.38*(smile-y)-.007,1.012-y,y-smile)
            c=mix(c,ink,line(min(mouth,fang-.002)))
            c=mix(c,[255,250,231],line(fang+.001,.0015))
          }
          if(z>.232) c=mix(c,dark,line(max(y-1.069,1.042+.48*x-y,x-.032)))
        }
      } else if(tag==='tail') {
        const u=.8*(X-.078)-.6*(z+.19)
        c=mix(c,dark,fade(.19,.277,u+.032*cos(100*y)))
        if(y>.516+.029*cos(94*u)) {
          c=mix([214,126,19],gold,fade(.002,.029,-edge(u,y)))
          const ridge=.8*n[0]-.6*n[2]
          c=mix(c,[255,241,149],.55*fade(.78,1.02,y)+.36*fade(.06,.36,n[1]-ridge))
          c=mix(c,[208,117,22],.58*fade(.03,.38,ridge-n[1]))
          glow=.065+.12*fade(.68,1,y)
          roughness=.39
        }
      } else if(tag==='body') {
        const a=atan2(x,-z), h=y+.89*x-.043*fade(.052,.089,x)
        for(const center of [.576,.693,.81,.918]) {
          const d=abs(h-center)-.028*max(0,1-.55*a)
          c=mix(c,dark,line(d)*fade(1.54,1.14,a))
        }
        if(z>0) {
          const flank=y+.82*z
          if(x>.065) c=mix(c,dark,line(min(abs(flank-.605),abs(flank-.701))-.026+.17*z))
          const bib=max(x-.076-.035*fade(.63,.81,y),.404+9*x*x-y,.048-z)
          const ruff=fade(.109,.149,z)*fade(.645,.704,y)
          const ivory=mix([218,178,121],cream,.44+.43*ruff+.2*n[1]-.17*ruff*fade(.176,.125,z))
          c=mix(c,ivory,line(min(bib,max(.105-z,.654-y)),.008))
        }
      } else {
        const arm=tag.startsWith('arm')
        const angle=atan2(x-(arm?.343:.154),z-(arm?.023:-.015))
        const cuff=y-(arm?.585:.17)-.022*(2/PI)*Math.asin(cos(6*angle))
        if(cuff<.019) {
          c=mix(dark,gold,line(-cuff-.016))
          glow=.12*line(abs(cuff)-.014)
        }
        if(arm&&y>.72) {
          const stripe=y+.65*(x-.18)+.32*abs(z)
          const cap=y+.49*(x-.18)+.64*abs(z)-.026*fade(.018,.055,x-.18)
          const band=min(abs(stripe-.836),abs(cap-.909))
          c=mix(c,dark,line(band-.026+.29*abs(z))*fade(.142,.19,x))
        }
        if(!arm&&y>.27) {
          const stripe=y-.87*(x-.14)+.13*z
          const width=.027*fade(.108,.209,x)*fade(.158,.11,z)
          c=mix(c,dark,line(min(abs(stripe-.302),abs(stripe-.387))-width)*fade(.001,.006,width))
        }
        const toe=Math.round((x-.208)/.058)
        const claw=hypot(x-.215-toe*.058,(z-.243+.017*abs(toe))*.56)
        if(arm?y<.38&&z>.115:z>.199&&claw<.015) c=mix([126,92,74],[215,186,144],fade(.008,.05,y))
      }
      const clearance=field.sdf(X+.045*n[0],y+.045*n[1],z+.045*n[2])
      const shade=(.717+.38*brush)*(1-.31*fade(.042,.002,clearance))
      return {color:c.map(a=>min(1,a*shade/255)**2.2),normal:n,roughness,metallic:0,emission:[glow,.56*glow,.068*glow]}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.72,0],dist:3.4,pitch:.1,yaw:.4}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3.2, rise=.007*sin(2*a)+.001*sin(4*a)
      pup.pose.body={pos:[0,rise,0]}
      for(const side of ['L','R']) pup.pose['leg'+side]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.4*sin(2*a-.4),3*sin(a),2*cos(a)]}
      pup.pose.tail={rot:[4*cos(2*a),8*sin(a-.5),3*cos(a)+5*((1+sin(3*a))*.5)**22]}
      pup.pose.armL={rot:[3*sin(a-.6),0,1.5*cos(2*a)]}
      pup.pose.armR={rot:[-3*sin(a-.6),0,-1.5*cos(2*a)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3.2,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    const names=['body','head','tail','armL','armR','legL','legR']
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||!model.animations[0]?.frames.length) throw new Error('Incomplete Joltstride rig')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:0}))
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    const soles=new Set()
    for(const [i,[x,y]] of mesh.points.entries()) if(y===0) {
      const leg=x>0?'legL':'legR'
      if(mesh.partTags[i]!==leg) throw new Error('Invalid paw tag')
      soles.add(leg)
      skin[i]=[[names.indexOf(leg),1]]
    }
    if(soles.size!==2||model.joints.length!==7||skin.some(row=>!row.length||
      row.some(([i,w])=>!names[i]||w<0||!Number.isFinite(w))||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Invalid Joltstride skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'joltstride',name:'Joltstride',seed:22,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
