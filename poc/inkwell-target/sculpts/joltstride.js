const { fade, mix, strokes, finish } = require('./starter-finish')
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
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.183,.843,0],.118)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.113,.45,0],.144)

    const coat={r:[1,2,3,4]}
    const ball=(tag,p,r,k=.024)=>S.ball(p,r,coat,{tag,k,res:.018})
    const sweep=(tag,pts,r,end,k=.018)=>S.tube(pts,r,end,coat,{tag,k,res:.018})
    ball('body',[0,.473,-.017],[.163,.131,.129])
    sweep('body',[[0,.488,-.004],[0,.62,-.012],[0,.785,-.006]],.145,.154,.051)
    ball('body',[0,.811,.001],[.201,.165,.145],.058)
    sweep('body',[[0,.862,.005],[0,1.047,.031]],.13,.099,.054)
    sweep('body',[[0,.888,.107],[0,.79,.17],[0,.672,.197]],.108,.012,.026)
    ball('head',[0,1.133,.032],[.195,.169,.161])
    ball('head',[0,1.057,.097],[.164,.088,.119])
    ball('head',[0,1.039,.172],[.105,.063,.08],.02)
    ball('head',[0,1.065,.246],[.033,.019,.018],.005)
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side
      const p=(x,y,z)=>[s*x,y,z]
      const shell=S.tube([p(.132,1.218,.01),p(.19,1.327,-.004),p(.211,1.408,-.027)],.093,.012,coat,{hold:true})
      const hollow=S.tube([p(.144,1.246,.079),p(.2,1.37,.013)],.057,.012,coat,{hold:true})
      S.join('cut',shell,[hollow],{tag:'head',k:.016,r:.007,res:.015})
      sweep('head',[p(.185,1.325,-.018),p(.214,1.399,-.033),p(.219,1.465,-.053)],.039,.005,.009)
      sweep('head',[p(.179,1.32,-.004),p(.246,1.402,-.012)],.033,.006,.008)
      sweep('head',[p(.135,1.111,.055),p(.194,1.092,.036),p(.246,1.128,.004)],.066,.005,.023)
      sweep('head',[p(.122,1.071,.083),p(.193,1.068,.053),p(.246,1.026,.012)],.067,.005,.014)
      sweep('head',[p(.102,1.045,.069),p(.164,1.032,.05),p(.186,.983,.011)],.054,.006,.012)
      sweep('head',[p(.042,1.157,.186),p(.093,1.183,.157),p(.145,1.188,.111)],.018,.009,.018)
      // Overlapping locks frame the throat and taper down the breast.
      sweep('body',[p(.042,.876,.158),p(.092,.808,.181),p(.064,.729,.191)],.064,.008,.016)
      sweep('body',[p(.079,.882,.109),p(.122,.858,.147),p(.154,.805,.164)],.062,.007,.02)
      sweep('body',[p(.065,.901,.077),p(.155,.919,.114)],.065,.006,.017)
      sweep('body',[p(.025,.899,.163),p(.054,.856,.198),p(.037,.801,.222)],.052,.009,.019)
      ball(arm,p(.184,.844,-.004),[.093,.092,.092],.038)
      sweep(arm,[p(.181,.844,0),p(.242,.779,.012),p(.299,.693,-.012)],.089,.06,.034)
      sweep(arm,[p(.178,.874,0),p(.261,.905,-.043)],.063,.006,.016)
      sweep(arm,[p(.298,.687,-.012),p(.342,.614,.014),p(.365,.513,.047)],.078,.054,.022)
      sweep(arm,[p(.341,.603,.002),p(.389,.692,-.033)],.056,.006,.01)
      ball(arm,p(.369,.46,.063),[.074,.088,.061],.021)
      sweep(arm,[p(.335,.478,.084),p(.275,.442,.111),p(.278,.396,.127)],.031,.014,.006)
      sweep(leg,[p(.117,.45,0),p(.162,.365,.053),p(.166,.31,.074)],.102,.082,.031)
      sweep(leg,[p(.166,.31,.072),p(.15,.199,-.037)],.082,.061,.021)
      sweep(leg,[p(.15,.212,-.03),p(.179,.079,.004)],.06,.06,.016)
      sweep(leg,[p(.15,.19,-.035),p(.123,.257,-.096)],.047,.007,.013)
      ball(leg,p(.19,.058,.058),[.089,.066,.119],.019)
      for(const i of [-1,0,1]) {
        const dx=i*.055, tip=.359+.014*abs(i)
        sweep(arm,[p(.374+dx*.76,.438,.068),p(.383+dx,tip+.022,.086),p(.372+dx,tip,.105)],.03,.017,.004)
        sweep(arm,[p(.372+dx,tip,.105),p(.359+dx,tip-.023,.128)],.015,.004,.002)
        const toe=.208+i*.058, z=.192-.017*abs(i)
        sweep(leg,[p(toe-.018,.064,.096),p(toe,.053,z)],.044,.041,.007)
        sweep(leg,[p(toe,.056,z+.017),p(toe+.011,.025,z+.064)],.022,.004,.003)
      }
    }

    // The blade lies diagonally across the back so the bolt reads from both axes.
    sweep('tail',[[0,.488,-.091],[.042,.427,-.211],[.213,.395,-.309],[.446,.434,-.406]],.061,.056,.026)
    const bolt=[[.303,.406],[.296,.59],[.431,.681],[.309,.794],[.777,1.054],[.787,1.042],
      [.583,.807],[.694,.672],[.432,.539],[.419,.416]]
    const along=(x,z)=>.8*(x-.158)-.6*(z+.19)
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
    const blade=ball('tail',[.573,.72,-.501],.49,.017)
    blade.sd=(x,y,z)=>{
      const d=edge(along(x,z),y), w=abs(.6*(x-.158)+.8*(z+.19))
      const thickness=.077-.049*fade(.8,1.066,y)
      return max(d,w-thickness,.8*(w+.69*d-.023))
    }

    // Tilt the orbital rim with the brow. Raise the cornea inside the socket.
    function orbit(x,y) {
      const u=x-.081,v=y-1.129-.41*u
      return hypot(u/.055,v/(v>0?.031:.041))
    }
    function depth(x,y,z) {
      const r=orbit(abs(x),y)
      return fade(.096,.141,z)*(.015*fade(1.04,0,r)-.005*fade(.54,0,abs(r-1)))
    }

    let mesh
    if(options) {
      const field=S.modelSource().field
      const bounds={min:[-.5,-.035,-.735],max:[.86,1.515,.302]}, resolution=.012
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        // Cut the soles just below the .018 grounding offset in finish.
        const d=max(field.sdf(x,y,z),.0179-y)
        return d<0?min(-.00014,d):max(.00014,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:2000000}))
      if(raw.points.length-raw.faces.length/2!==2) throw new Error('Invalid Joltstride source topology')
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
      finish(mesh,field,sampleSurface,depth)
      for(const p of mesh.points) if(p[1]<.002) p[1]=0
    }

    function sampleSurface([X,y,z],n,ao) {
      const x=abs(X), tag=mesh.tagAt([X,y,z])
      const wash=B.n3(X*7,y*6,z*8)-.5
      const flow=tag==='tail'?y-.65*x:x+.028*sin(11*y+4*z)+.14*z
      const brush=strokes(B,flow+.02*wash,y-.33*x,z+.26*y)+.1*wash
      const h=y+.052*brush
      const amber=[230,138,36], cream=[245,235,208], dark=[52,38,34], gold=[248,206,70]
      const ink=[38,20,21]
      const sun=fade(-.54,.62,n[1]+.44*(h-.55)+brush)
      let c=mix([177,77,24],amber,.32+.68*sun)
      c=mix(c,[251,177,50],.43*sun*fade(.32,1.19,h+wash*.2))
      let glow=0,roughness=.78,gloss=0
      const line=(d,w=.006)=>fade(w,-w,d)
      if(tag==='head') {
        const length=h-1.13+.29*x
        const stripe=min(x-.32*(length-.036),abs(x-.037-.17*(h-1.13))-.22*(length-.075))
        c=mix(c,dark,line(stripe+.026*brush)*fade(1.16,1.225,h)*fade(.099,.084,x)*fade(-.055,.028,z))
        const inner=abs(x-.145-.45*(h-1.24))+.29*(h-1.24)
        const ear=fade(.098,.126,x)*fade(-.014,.009,z)*fade(1.218,1.258,h)
        c=mix(c,[119,55,32],ear*line(inner-.05))
        c=mix(c,[238,165,116],ear*line(inner-.038))
        const tuft=.166+.23*(h-1.24)+.014*cos(229*h)
        const fuzz=fade(-.019,.007,z)*fade(.109,.131,x)*fade(1.231,1.258,h)
        c=mix(c,cream,fuzz*line(max(x-tuft,inner-.041,h-1.314),.004))
        c=mix(c,dark,fade(1.294,1.37,h+.24*(x-.17)+.012*cos(146*x)+.05*brush)*fade(.095,.134,x))
        c=mix(c,cream,line(h-1.08+.16*x-.026*fade(.11,.2,x),.014)*fade(-.047,.043,z))
        const blush=hypot((x-.137)/.054,(h-1.081-.37*(x-.137))/.034)
        c=mix(c,[217,100,58],fade(1.36,.42,blush)*fade(.055,.1,z))
        const u=abs(x-.137),v=abs(y-1.081)
        const spark=min(max(u,v)+1.9*min(u,v)-.022,hypot(x-.164,y-1.092)-.006)
        const mark=line(spark,.005)*fade(.083,.109,z)
        c=mix(c,[255,232,123],mark)
        glow=.17*mark
        if(z>.09) {
          const front=fade(.09,.121,z), r=orbit(x,y)
          const shadow=fade(1.57,1,r)*(.32+.46*fade(1.105,1.16,y))
          c=mix(c,[103,41,17],front*shadow)
          const brow=hypot((x-.056)/.013,(h-1.173-1.15*(x-.056))/.023)
          c=mix(c,cream,line(brow-1,.29)*front)
          c=mix(c,ink,line(r-1.06,.09)*front)
          const iris=hypot((x-.078)/.036,(y-1.128)/.039)
          const pupil=hypot((x-.077)/.017,(y-1.129)/.025)
          let eye=mix([238,211,157],ink,line(iris-1,.08))
          let honey=mix([248,165,32],[112,43,13],fade(1.093,1.144,y))
          honey=mix(honey,[255,212,69],.55*line(abs(iris-.72)-.086,.1)*fade(1.13,1.1,y))
          eye=mix(eye,honey,line(iris-.9,.075))
          eye=mix(eye,[24,12,17],line(pupil-1,.12))
          const dx=X-Math.sign(X)*.077
          const glint=min(hypot(dx+.01,y-1.137)-.01,hypot(dx-.011,y-1.114)-.005)
          eye=mix(eye,[255,255,250],line(glint,.0025))
          gloss=front*line(r-.89+.20*fade(1.118,1.15,y-.41*(x-.081)),.07)
          c=mix(c,eye,gloss)
          roughness-=.52*gloss
          glow+=gloss*(.23*line(glint,.003)+.018*line(abs(iris-.76)-.1,.1))
          const smile=1.03-.009*sin(53*x)+.019*fade(.04,.074,x)+.09*X
          const mouth=min(abs(y-smile)-.004,max(x-.003,abs(y-1.042)-.013))
          const fang=max(abs(X-.055)+.37*(smile-y)-.009,1.014-y,y-smile)
          c=mix(c,ink,line(min(mouth,fang-.002),.0026)*fade(.078,.071,x)*fade(.18,.207,z))
          c=mix(c,[255,250,231],line(fang+.001,.0015)*fade(.18,.207,z))
          c=mix(c,dark,line(max(y-1.077,1.049+.48*x-y,x-.032),.003)*fade(.23,.247,z))
        }
      } else if(tag==='tail') {
        const u=along(X,z), ridge=.8*n[0]-.6*n[2]
        c=mix(c,dark,fade(.114,.258,u+.026*cos(100*h)+.08*brush))
        const charge=fade(.504,.572,h+.019*cos(94*u))
        let boltColor=mix([192,92,18],gold,fade(.002,.073,-edge(u,y)))
        boltColor=mix(boltColor,[255,244,152],.34*fade(.86,1.08,h)+.38*fade(.075,.52,n[1]-ridge))
        boltColor=mix(boltColor,[189,99,17],.72*fade(.03,.42,ridge-n[1]))
        c=mix(c,boltColor,charge)
        glow=charge*(.012+.093*fade(.74,1.04,y))
        roughness-=.36*charge
      } else if(tag==='body') {
        const a=atan2(x,-z), back=h+.89*x-.051*fade(.052,.093,x)
        for(const center of [.576,.693,.81,.918]) {
          const d=abs(back-center)-.028*max(0,1-.54*a)
          c=mix(c,dark,line(d)*fade(1.55,1.15,a))
        }
        const flank=h+.82*z
        c=mix(c,dark,line(min(abs(flank-.605),abs(flank-.701))-.027+.17*z)*fade(.065,.097,x)*fade(-.01,.021,z))
        const bib=max(x-.08-.024*fade(.62,.81,h)+.07*brush,.406+8*x*x-h,.055-z)
        const ruff=fade(.116,.169,z)*fade(.646,.72,h)
        const ivory=mix([216,169,109],cream,.51+.28*ruff+.18*n[1]-.23*ruff*fade(.191,.135,z))
        const fringe=max(.111-z+.06*brush,.653+.31*x-h)
        c=mix(c,ivory,line(min(bib,fringe),.02))
      } else {
        const arm=tag.startsWith('arm')
        const angle=atan2(x-(arm ? .348 : .163),z-(arm ? .023 : -.015))
        const cuff=h-(arm ? .585 : .182)-.023*(2/PI)*Math.asin(cos(6*angle))
        const paw=mix([41,28,27],[77,54,44],fade(-.149,.048,cuff+.042*n[1]))
        c=mix(paw,c,fade(-.016,.024,cuff))
        c=mix(c,gold,line(abs(cuff)-.014,.007))
        glow=.067*line(abs(cuff)-.014,.007)
        if(arm) {
          const stripe=h+.65*(x-.18)+.22*abs(z)
          const cap=h+.49*(x-.18)+.28*abs(z)-.026*fade(.018,.055,x-.18)
          const band=min(abs(stripe-.84),abs(cap-.925))
          c=mix(c,dark,line(band-.032+.22*abs(z))*fade(.153,.202,x)*fade(.696,.739,h))
        } else {
          const stripe=h-.87*(x-.14)+.13*z
          const width=.027*fade(.108,.209,x)*fade(.158,.11,z)
          c=mix(c,dark,line(min(abs(stripe-.302),abs(stripe-.387))-width)*fade(.001,.008,width)*fade(.255,.305,h))
        }
        const toe=Math.round((x-.208)/.058)
        const claw=hypot(x-.215-toe*.058,(z-.246+.017*abs(toe))*.65)
        const nail=arm?fade(.386,.359,y)*fade(.106,.122,z):line(claw-.014,.004)
        c=mix(c,mix([138,93,63],[227,194,148],fade(.004,.061,y)),nail)
      }
      const shade=ao*(.74+.52*brush+.13*gloss-.054*max(0,n[1]))
      return {color:c.map(a=>min(1,a*shade/255)**2.2),normal:n,roughness,metallic:0,emission:[glow,.61*glow,.105*glow]}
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
    for(const [i,[x,y]] of mesh.points.entries()) {
      if(y<=.08&&!mesh.partTags[i].startsWith('leg')) throw new Error('Invalid Joltstride clearance')
      if(y!==0) continue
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
