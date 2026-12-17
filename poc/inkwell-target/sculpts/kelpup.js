const { fade, mix, strokes } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI } = Math

// A sliver at the tip of a kelp blade can straddle a single tetrahedron.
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
  if(size<.99*points.length) throw new Error('Detached Kelpup part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

// The irises face slightly outwards. Both highlights face the same light.
function eye(X,y,z) {
  const u=(.89*(abs(X)-.111)-.456*(z-.445))/.05, v=(y-.75)/.054
  const r=hypot(u,v)
  if(r>1.08) return
  const iris=hypot((u+.08)/.818,(v-.01)/.97)
  const pupil=hypot((u+.09)/.56,(v-.09)/.66)
  let c=mix([78,42,21],[219,138,44],fade(.4,-.85,v))
  c=mix(c,[48,33,22],fade(.84,1,iris))
  c=mix(c,[255,243,209],fade(.99,1.07,iris))
  c=mix(c,[45,21,18],fade(.96,.99,r+.115*v))
  c=mix(c,mix([24,13,16],[75,46,28],fade(.03,.64,v)),fade(1.05,.91,pupil))
  const dx=Math.sign(X)*u
  const flash=max(fade(.237,.172,hypot(dx+.27,v-.36)),fade(.116,.064,hypot(dx-.32,v+.34)))
  c=mix(c,[255,255,255],flash)
  const sheen=.061*fade(1,.73,iris)*fade(.94,1.1,pupil)*fade(.28,-.62,v)
  return {color:c.map(a=>(a/255)**2.2),metallic:0,roughness:.24,
    emission:[.28*flash+sheen,.28*flash+.48*sheen,.28*flash+.12*sheen]}
}

module.exports = ({makeBuilder,makeSculpt,KIT:K}) => {
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const coat={r:[1,2,3,4]}, res=.024
    const ball=(tag,p,r,k=.03)=>S.ball(p,r,coat,{tag,k,res})
    const sweep=(tag,p,r,end,k=.02)=>S.tube(p,r,end,coat,{tag,k,res})
    // Leave a full shoulder on each lock before tapering it to a soft point.
    const lock=(tag,p,r,k=.01)=>sweep(tag,p,t=>.008+(r-.008)*(1-t*t),0,k)
    const parts={}, weightZones=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.31,0])
    joint('head',[0,.518,.208],'body',.177)
    joint('tail',[0,.36,-.245],'body',.131)
    for(const s of [1,-1]) joint(s>0?'earL':'earR',[s*.19,.798,.255],'head',.099)

    ball('body',[0,.301,-.007],[.182,.171,.329])
    ball('body',[0,.342,.174],[.18,.201,.179],.058)
    ball('body',[0,.3,-.155],[.182,.17,.163],.047)
    sweep('body',[[0,.352,.18],[0,.54,.213]],.173,.152,.052)
    ball('body',[0,.358,.28],[.127,.158,.106],.044)
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', front='legF'+side, back='legB'+side
      joint(front,[s*.118,.309,.172],'body',.164)
      joint(back,[s*.135,.284,-.163],'body',.157)
      ball(front,[s*.117,.271,.167],[.094,.156,.111],.037)
      sweep(front,[[s*.119,.259,.169],[s*.118,.16,.165],[s*.111,.066,.199]],.083,.059,.025)
      ball(back,[s*.131,.248,-.16],[.107,.14,.119],.037)
      sweep(back,[[s*.133,.251,-.141],[s*.153,.121,-.228],[s*.157,.065,-.201]],.088,.053,.024)
      for(const [tag,x,z] of [[front,s*.111,.219],[back,s*.157,-.18]]) {
        ball(tag,[x,.041,z],[.078,.054,.087],.017)
        for(const i of [-1,0,1])
          ball(tag,[x+.051*i,.026,z+.075-.013*abs(i)],[.032,.042,.059],.004)
      }
    }

    ball('head',[0,.73,.229],[.235,.222,.224],.039)
    ball('head',[0,.604,.315],[.166,.097,.146],.048)
    for(const s of [1,-1]) {
      ball('head',[s*.112,.649,.336],[.125,.102,.113],.051)
      lock('head',[[s*.154,.683,.354],[s*.212,.688,.331],[s*.247,.675,.308]],.044)
      lock('head',[[s*.155,.647,.341],[s*.206,.64,.313],[s*.241,.623,.293]],.047)
      ball('head',[s*.104,.752,.391],[.068,.076,.061],.031)
      ball('head',[s*.048,.651,.443],[.084,.06,.077],.039)
      const ear=s>0?'earL':'earR'
      const shell=S.ball([s*.206,.809,.257],[.058,.069,.051],coat,{hold:true})
      const hollow=S.ball([s*.229,.811,.299],[.037,.044,.035],coat,{hold:true})
      S.join('cut',shell,hollow,{tag:ear,k:.012,r:.006,res})
    }
    ball('nose',[0,.696,.516],[.05,.031,.031],.007)
    ball('nose',[0,.682,.518],[.034,.021,.028],.008)
    lock('head',[[.031,.925,.248],[-.002,.951,.25],[-.026,.977,.239]],.028)
    lock('head',[[.014,.926,.277],[-.021,.95,.293],[-.056,.952,.302]],.027)
    lock('head',[[.055,.92,.21],[.04,.947,.205],[.031,.962,.203]],.022)

    // Each blade has a folded midrib and three overlapping lobes.
    const V=K.V
    ball('kelp',[0,.503,.201],[.193,.061,.185],.013)
    for(let i=0;i<14;i++) {
      const a=i*PI/7, f=max(0,cos(a)), stagger=i%2
      const base=[.157*sin(a),.53,.201+.15*cos(a)]
      const r=.241-.023*f+.008*stagger, b=a+.072*sin(2*a)
      const tip=[r*sin(b),.445-.115*f**5-.005*stagger,.201+r*cos(b)]
      const axis=V.sub(tip,base), length=V.len(axis), along=V.norm(axis)
      const out=V.norm(V.cross([cos(a),0,-sin(a)],along))
      const across=V.cross(along,out), ax=[across,along,out]
      const mat={...coat,base,across,along,length,stagger}
      for(const [t,w,h] of [[.287,.047,.325],[.584,.045,.267],[.796,.031,.204]]) {
        const center=V.mad(V.mad(base,axis,t),out,t>.7?-.008:0)
        S.ball(center,[w,length*h,.023],mat,{ax,tag:'kelp',res,k:.006})
      }
    }
    for(const s of [1,-1]) {
      // Two rails spread each ribbon into a blade, then meet at its tip.
      for(const edge of [-1,1]) {
        const path=Array.from({length:13},(_,i)=>{
          const t=i/12, bend=sin(PI*t)
          const x=.12+.218*t+.016*bend+edge*.014*bend
          const y=.508+.048*s*fade(.17,.85,t)+.025*sin(2.6*PI*t+.35)-.035*t
          return [s*x,y,.091-.276*t+.011*edge*bend]
        })
        sweep('ribbon',path,t=>.019+.003*sin(PI*t)-.011*t**4,0,.009)
      }
    }

    // The inner curl turns back under the crest, leaving a channel of air.
    sweep('tail',[[0,.343,-.225],[0,.347,-.328],[0,.37,-.408],[0,.413,-.479],
      [0,.479,-.537],[0,.549,-.56],[0,.603,-.555]],t=>.067+.033*sin(t*PI),0,.024)
    sweep('tail',[[0,.568,-.559],[0,.619,-.545],[0,.66,-.518],[0,.688,-.479],
      [0,.694,-.435],[0,.68,-.395],[0,.652,-.373],[0,.618,-.374],
      [0,.598,-.397],[0,.604,-.421],[0,.624,-.425],[0,.628,-.413]],
      t=>.066-.052*t,0,.01)
    for(const s of [1,-1]) {
      lock('tail',[[s*.025,.67,-.49],[s*.055,.645,-.527],[s*.074,.562,-.541]],.039)
      lock('tail',[[s*.021,.601,-.585],[s*.038,.655,-.568],[s*.039,.713,-.526]],.031)
      sweep('tail',[[s*.043,.603,-.511],[s*.06,.648,-.498],[s*.053,.67,-.463],
        [s*.047,.666,-.415],[s*.037,.636,-.384],[s*.024,.606,-.395]],.025,.017,.009)
      lock('tail',[[s*.036,.569,-.579],[s*.048,.603,-.598],[s*.047,.644,-.609]],.025)
    }

    const cream=[239,206,158], ocean=[41,92,108], aqua=[79,157,165], deep=[28,70,87]
    function sampleSurface(p,n) {
      const [X,y,z]=p, x=abs(X)
      const {material,tag,distance}=field.surfaceAt(X,y,z)
      const wash=B.n3(7*X,6*y,5*z)-.5
      const flow=x+.016*sin(14*y+7*z)+.019*wash
      const brush=tag==='body'?strokes(B,y+.17*z+.017*wash,z,X):strokes(B,flow,y,z+.017*sin(9*y+5*X))
      const h=y+.054*brush
      let c, roughness=.79
      if(tag==='kelp'||tag==='ribbon') {
        const {base,along,across,length,stagger}=material
        const u=base?V.dot(V.sub(p,base),across):0
        const t=base?V.dot(V.sub(p,base),along)/length:tag==='ribbon'?fade(.087,-.21,z):0
        c=mix([55,78,33],stagger?[182,151,52]:[142,155,53],fade(.02,1,t))
        if(base) {
          c=mix(c,[74,83,26],.85*fade(.005,.001,abs(u)))
          c=mix(c,[255,226,101],.25*fade(.006,.002,abs(u-.006)))
          c=mix(c,[62,77,28],.57*fade(.028,.046,abs(u))+.19*fade(.64,1,cos(20*t-118*abs(u))))
        }
      } else if(tag==='tail') {
        c=mix(ocean,aqua,fade(.31,.62,h))
        c=mix(c,cream,fade(.308,.325,hypot(z+.303,y-.626)-.074*x+.04*brush))
        const edge=h+.027*sin(x*83+z*43)+.032*sin(z*62-x*19)
        const foam=max(fade(.565,.61,edge),fade(-.49,-.419,z)*fade(.525,.58,y))
        c=mix(c,mix([122,192,192],[212,242,232],fade(.561,.707,h)),foam)
        const spray=min(hypot((z+.554)/.011,(y-.53)/.019),hypot((z+.519)/.008,(y-.567)/.013))
        c=mix(c,[174,229,224],fade(1.18,.66,spray)*fade(.057,.071,x))
        roughness=.46
      } else if(tag.startsWith('ear')) {
        c=mix(ocean,aqua,fade(.736,.88,h))
        const inner=hypot((x-.229)/.034,(y-.811)/.042)
        c=mix(c,mix([242,134,108],[103,48,49],fade(.8,.847,y)),fade(1.16,.82,inner)*fade(.23,.265,z))
      } else if(tag==='nose') {
        c=mix([27,19,22],[74,55,50],fade(.674,.723,y))
        c=mix(c,[13,10,13],fade(1.2,.5,hypot((x-.029)/.011,(y-.691)/.007))*fade(.52,.535,z))
        c=mix(c,[253,219,196],.84*fade(1,.28,hypot((X+.012)/.023,(y-.712)/.006))*fade(.53,.539,z))
        roughness=.26
      } else if(tag==='head') {
        c=mix(ocean,aqua,fade(.579,.915,h))
        const cheek=fade(.72,.697,h+.105*(z-.37)-.061*x+.003*sin(186*x+61*y))*fade(.177,.31,z)
        c=mix(c,cream,cheek)
        if(z>.337) {
          const u=.89*(x-.111)-.456*(z-.445)
          const socket=hypot(u/.061,(y-.754)/.064)
          c=mix(c,[21,58,64],.68*fade(1.35,.8,socket))
          const e=eye(X,y,z)
          if(e) return e
          const brow=hypot((x-.094)/.021,(y-.844-.45*(x-.094))/.012)
          c=mix(c,[255,229,173],fade(1.19,.82,brow))
          const blush=hypot((x-.166)/.052,(h-.661)/.029)
          c=mix(c,[254,158,107],.44*fade(1,.24,blush))
        }
        if(z>.415 && x<.131) {
          const lip=.607+9.4*(x-.052)**2
          const smile=min(abs(y-lip)+max(0,x-.11),hypot(x-.109,y-.639)-.003)
          const seam=max(x,.632-y,y-.687)
          c=mix(c,[65,33,24],max(fade(.0065,.0015,smile),fade(.005,.001,seam)))
          const dots=min(hypot(x-.069,y-.653),hypot(x-.083,y-.644),hypot(x-.086,y-.662))
          c=mix(c,[134,75,45],.71*fade(.004,.002,dots))
        }
      } else {
        c=mix(ocean,aqua,fade(.116,.412,h))
        const bib=fade(.202,.25,z-.87*x+.11*brush)
        const belly=fade(.247,.211,h+.36*x+.03*fade(.09,.22,z))
        if(tag==='body') c=mix(c,cream,max(bib,belly))
        else {
          c=mix(c,deep,fade(.179,.033,h))
          const toe=abs(x-(z>0?.111:.157)), front=z-(z>0?.219:-.18)
          const groove=fade(.012,.002,abs(toe-.025))*fade(.052,.103,front)
          c=mix(c,[6,33,46],groove*fade(.083,.042,y))
        }
      }
      const open=d=>fade(0,d,field.sdf(X+d*n[0],y+d*n[1],z+d*n[2])-distance)
      const ao=.65+.2*open(.028)+.15*open(.082)
      const light=ao*(.825+.032*n[1]+.73*brush*roughness+.054*wash)*(.86+.14*fade(0,.085,y))
      return {color:c.map(v=>min(1,v*light/255)**2.2),normal:n,roughness,metallic:0,emission:[0,0,0]}
    }

    const bounds={min:[-.38,-.043,-.69],max:[.38,1.023,.6]}, resolution=.012
    let mesh,field
    if(options) {
      field=S.modelSource().field
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(-y,field.sdf(x,y,z))
        return d<0?min(d,-.0002):max(d,.0002)
      },{bounds,resolution,method:'tetrahedra',maxCells:1000000}))
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM({points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??14000,minNormal:.18,maxPairs:6400000})
      if(status!=='ok') throw new Error('Kelpup simplification failed: '+status)
      mesh=K.model.fromSculpt(S,{name:'Kelpup',bounds,resolution,fur:false,
        topology:{points,faces:triangles,closed:true}})
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.49,0],dist:2.8,pitch:.11,yaw:.48}})
    const owners={kelp:'body',ribbon:'body',nose:'head'}
    const owner=tag=>owners[tag]??tag
    for(const name in parts) parts[name].ids=tags.of(...Object.keys(tags).filter(t=>owner(t)===name))
    function pose(t,dt,pup) {
      const a=t*2*PI/2.4
      pup.pose.head={rot:[1.6*sin(2*a),3*sin(a),3.4*cos(a)]}
      pup.pose.tail={rot:[4*sin(4*a),12*sin(2*a),6*cos(2*a)]}
      pup.pose.earL={rot:[2*sin(2*a-.4),0,7*(.5+.5*sin(a))**10]}
      pup.pose.earR={rot:[2*sin(2*a-.7),0,-6*(.5+.5*sin(a-.5))**10]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    mesh.sampleSurface=sampleSurface
    mesh.points=mesh.points.map(([x,y,z])=>[x,y<.003?0:y,z])
    mesh.partTags=mesh.partTags.map(owner)
    const clips=[{name:'Idle',duration:2.4,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Retain only the anchors. Parent indices and animation matrices share this order.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.some(i=>i<0)) throw new Error('Missing Kelpup joint')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    // Stop the shoulder blend before it reaches the webbing.
    mesh.points.forEach((p,i)=>{ if(p[1]<.074) skin[i]=weights[i] })
    model.meshes[0].weights=skin
    if(model.joints.length!==9 || skin.some(row=>!row.length ||
      row.some(([i,w])=>i<0 || i>=9 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Kelpup skin')
    return model
  }
  return {id:'kelpup',name:'Kelpup',seed:49,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
