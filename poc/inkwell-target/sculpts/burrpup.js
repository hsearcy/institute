const {fade,mix,strokes} = require('./starter-finish')
const {sin,cos,abs,hypot,max,min,PI} = Math

// The irises face slightly outwards. Both highlights face the same light.
function eye(X,y,z) {
  const u=(.89*(abs(X)-.115)-.456*(z-.46))/.066, v=(y-.861)/.078
  const r=hypot(u,v)
  if(r>1.08) return
  const iris=hypot((u+.08)/.818,(v-.01)/.97)
  const pupil=hypot((u+.09)/.56,(v-.09)/.66)
  let c=mix([57,63,25],[134,162,53],fade(.4,-.85,v))
  c=mix(c,[48,33,22],fade(.84,1,iris))
  c=mix(c,[255,243,209],fade(.99,1.07,iris))
  c=mix(c,[45,21,18],fade(.96,.99,r+.115*v))
  c=mix(c,mix([24,13,16],[75,46,28],fade(.03,.64,v)),fade(1.05,.91,pupil))
  const dx=Math.sign(X)*u
  const flash=max(fade(.276,.192,hypot(dx+.27,v-.36)),fade(.15,.079,hypot(dx-.32,v+.34)))
  c=mix(c,[255,255,255],flash)
  const sheen=.043*fade(1,.73,iris)*fade(.94,1.1,pupil)*fade(.28,-.62,v)
  return {color:c.map(a=>(a/255)**2.2),metallic:0,roughness:.24,
    emission:[.28*flash+sheen,.28*flash+sheen,.28*flash+.25*sheen]}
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
    joint('body',[0,.37,0])
    joint('head',[0,.63,.218],'body',.255)
    joint('tail',[0,.446,-.296],'body',.16)
    for(const s of [-1,1]) joint(s>0?'earL':'earR',[s*.21,.986,.23],'head',.244)

    ball('body',[0,.374,-.012],[.176,.164,.343])
    ball('body',[0,.36,.159],[.191,.208,.18],.059)
    ball('body',[0,.375,-.174],[.181,.167,.18],.047)
    sweep('ruff',[[0,.463,.176],[0,.664,.225]],.178,.163,.054)
    for(const s of [-1,1]) {
      const side=s>0?'L':'R', front='legF'+side, back='legB'+side
      joint(front,[s*.14,.359,.177],'body',.205)
      joint(back,[s*.14,.367,-.192],'body',.202)
      ball(front,[s*.139,.312,.181],[.101,.161,.119],.042)
      sweep(front,[[s*.142,.308,.19],[s*.148,.177,.184],[s*.15,.086,.208]],.086,.067,.027)
      ball(back,[s*.13,.315,-.186],[.114,.152,.128],.043)
      sweep(back,[[s*.14,.302,-.155],[s*.15,.184,-.261]],.098,.07,.026)
      sweep(back,[[s*.15,.184,-.261],[s*.15,.073,-.24]],.067,.059,.018)
      for(const [tag,z] of [[front,.222],[back,-.216]]) {
        ball(tag,[s*.15,.054,z],[.091,.068,.091],.022)
        for(const i of [-1,0,1])
          ball(tag,[s*.15+.058*i,.04,z+.076-.014*abs(i)],[.038,.057,.063],.005)
      }
    }

    // Two staggered rings of cream fur. The longest locks hang over the sternum.
    ball('ruff',[0,.542,.192],[.207,.131,.19])
    ball('ruff',[0,.421,.303],[.172,.134,.111])
    for(let i=0;i<14;i++) {
      const a=i*PI/7, f=max(0,cos(a)), length=.142*f**4+.014*(i%2)
      const at=(r,h,b)=>[r*sin(a+b),h,.19+r*cos(a+b)]
      lock('ruff',[at(.131,.556,0),at(.215,.482-.48*length,.012),
        at(.266-.058*f,.424-length,.067*sin(3*a))],.075)
      const b=PI/14
      lock('ruff',[at(.142,.596,b),at(.22,.55,b),at(.261,.492-.08*f,b+.045)],.054)
    }
    lock('ruff',[[0,.558,.361],[.003,.474,.426],[0,.385,.46]],.06)

    // Round skull, recessed mouth, raised lower lip and a curling tongue.
    const skull=S.ball([0,.85,.255],[.248,.235,.222],coat,{hold:true})
    const cavity=S.ball([0,.699,.472],[.109,.088,.113],coat,{hold:true})
    S.join('cut',skull,cavity,{tag:'head',k:.041,r:.012,res})
    ball('head',[0,.65,.318],[.149,.062,.094],.023)
    ball('head',[0,.612,.417],[.072,.032,.073],.012)
    ball('throat',[0,.708,.389],[.1,.085,.06],.021)
    ball('muzzle',[0,.806,.453],[.086,.067,.066],.027)
    for(const s of [-1,1]) {
      ball('head',[s*.147,.734,.345],[.111,.101,.102],.034)
      lock('head',[[s*.159,.735,.336],[s*.214,.712,.306],[s*.241,.659,.271]],.061)
      lock('head',[[s*.141,.723,.306],[s*.193,.684,.292],[s*.206,.632,.253]],.052)
      sweep('head',[[s*.096,.725,.401],[s*.069,.648,.427],[s*.035,.609,.445]],.036,.023,.018)
      ball('head',[s*.109,.863,.421],[.08,.091,.064],.022)
      sweep('brow',[[s*.099,.996,.416],[s*.131,.99,.405],[s*.169,.966,.38]],.018,.012,.007)
      ball('muzzle',[s*.046,.777,.49],[.066,.052,.078],.019)
      ball('tooth',[s*.052,.721,.51],[.013,.019,.015],.004)
    }
    ball('nose',[0,.819,.558],[.055,.036,.037],.01)
    ball('tongue',[0,.65,.454],[.052,.04,.059],.009)
    ball('tongue',[0,.637,.491],[.047,.033,.037],.013)

    // A swept forelock and a second fan which follows the back of the skull.
    lock('crest',[[.038,1.042,.282],[-.006,1.111,.282],[-.026,1.174,.298]],.057)
    lock('crest',[[.038,1.054,.292],[-.046,1.099,.348],[-.115,1.11,.394]],.052)
    lock('crest',[[.003,1.033,.32],[-.019,1.068,.398],[-.048,1.001,.446]],.044)
    lock('crest',[[.026,1.041,.308],[.058,1.064,.28],[.073,1.109,.251]],.04)
    lock('crest',[[0,1.064,.254],[.009,1.043,.146],[.002,.964,.072],[-.006,.866,.029]],.058)
    for(const s of [-1,1]) {
      lock('crest',[[0,1.036,.214],[s*.058,1.02,.132],[s*.078,.947,.069]],.046)
      const ear=s>0?'earL':'earR'
      sweep(ear,[[s*.197,.985,.245],[s*.263,.999,.233],[s*.301,.931,.215],
        [s*.338,.813,.184],[s*.351,.743,.171]],t=>.065+.031*sin(PI*t),0,.021)
      ball(ear,[s*.338,.803,.18],[.078,.13,.115],.019)
      const strand=(p,r)=>lock(ear,p.map(([x,y,z])=>[s*x,y,z]),r,.012)
      strand([[.233,1.017,.261],[.292,.984,.303],[.31,.859,.331],[.302,.752,.342]],.049)
      strand([[.281,.963,.26],[.343,.86,.294],[.36,.774,.273],[.342,.695,.248]],.06)
      strand([[.293,.958,.23],[.365,.886,.251],[.417,.806,.241],[.422,.747,.202]],.041)
      strand([[.302,.956,.211],[.364,.907,.181],[.438,.838,.13]],.042)
      strand([[.348,.883,.18],[.402,.821,.123],[.422,.754,.084]],.045)
      strand([[.306,.889,.127],[.385,.831,.084],[.373,.72,.06]],.053)
      strand([[.275,.961,.165],[.304,.902,.091],[.333,.83,.038],[.349,.762,.022]],.055)
      strand([[.245,.994,.175],[.289,.937,.088],[.322,.89,.029],[.343,.84,-.004]],.039)
      strand([[.209,.987,.201],[.238,1.042,.211],[.288,1.063,.2]],.033)
    }

    // Fan the plume up and curl its leading edge back towards the spine.
    sweep('tail',[[0,.458,-.283],[0,.433,-.387],[.012,.463,-.456],[.018,.559,-.494]],
      .058,.101,.025)
    lock('tail',[[.012,.499,-.477],[.008,.625,-.48],[-.003,.734,-.447],[-.022,.789,-.401],[-.026,.813,-.355]],.095,.021)
    lock('tail',[[.009,.511,-.493],[.021,.576,-.564],[.032,.65,-.581],[.028,.708,-.576]],.067)
    lock('tail',[[0,.436,-.423],[0,.434,-.546],[.012,.464,-.598],[.025,.519,-.638]],.062)
    for(const s of [-1,1]) {
      lock('tail',[[0,.438,-.38],[s*.073,.45,-.465],[s*.092,.505,-.538],[s*.088,.565,-.59]],.058)
      lock('tail',[[0,.529,-.467],[s*.063,.587,-.412],[s*.075,.676,-.349]],.055)
      lock('tail',[[s*.036,.536,-.49],[s*.084,.61,-.52],[s*.066,.705,-.478],[s*.049,.765,-.449]],.05)
    }

    // Unequal slopes give the edges of the markings a combed direction.
    function zig(t) {
      const f=t-Math.floor(t)
      return min(f/.68,(1-f)/.32)
    }
    const cream=[231,189,133], honey=[178,93,39], saddle=[91,43,27]
    function sampleSurface(p,n) {
      const [X,y,z]=p, x=abs(X), tag=mesh.tagAt(p)
      const wash=B.n3(7*X,6*y,5*z)-.5
      const flow=x+.016*sin(14*y+7*z)+.019*wash
      const across=z+.025*sin(9*y+5*X)
      const brush=tag==='body'?strokes(B,y+.17*z+.017*wash,z,X):
        strokes(B,flow,y,across)
      const h=y+.036*brush
      let c=cream, roughness=.8
      if(tag==='body'||tag.startsWith('leg')) {
        const leg=tag!=='body', ankle=leg?(z>0?.191:.21):.295
        const angle=Math.atan2(z-(z>0?.186:-.19),x-.144)
        const edge=zig(leg?1.58*angle+.8*y:14*z+3*x)
        c=mix(cream,honey,fade(ankle,ankle+.01,h-.042*edge))
        const fringe=zig(-14*z+4*x+.09*sin(34*z))
        const line=.356+.061*fade(.005,.17,z)+.045*fade(-.16,-.31,z)
        c=mix(c,saddle,fade(line,line+.009,h-.037*fringe))
        if(y<.113) {
          const toe=abs(x-.15), groove=fade(.012,.002,abs(toe-.029))
          c=mix(c,[144,76,34],.6*groove*fade(.109,.047,y)*fade(.059,.108,z-(z>0?.222:-.216)))
        }
      } else if(tag==='tail') {
        const edge=zig(12*z-4*y+7*x+.065*wash)
        const tip=fade(.514,.527,h-.29*(z+.46)-.063*edge-.28*x)
        c=mix(mix(saddle,[135,65,31],fade(.409,.57,h)),cream,tip)
      } else if(tag.startsWith('ear')) {
        const streak=sin(118*(flow+.36*y)+52*(across-.37*y)+wash*3)
        c=mix([82,35,21],[141,65,32],fade(.653,1.092,h)+.18*streak)
      } else if(tag==='head') {
        c=mix([133,60,28],[199,111,49],fade(.705,1.054,h))
        const blaze=.04+.039*fade(.86,1.061,y)+.024*fade(.853,.77,y)
        const cheeks=fade(.773,.752,h-.018*zig(17*x+10*z)+.143*x)*fade(.11,.246,z)
        c=mix(c,cream,max(cheeks,fade(blaze+.008,blaze-.003,x+.014*brush)*fade(.235,.36,z)))
        if(z>.36) {
          const socket=hypot((x-.12)/.087,(y-.87)/.101)
          c=mix(c,[76,31,17],.88*fade(1.38,.82,socket))
          const e=eye(X,y,z)
          if(e) return e
          const blush=hypot((x-.181)/.05,(h-.746+.36*(x-.181))/.038)
          c=mix(c,[255,120,79],fade(1.29,.56,blush+.12*sin(x*315+y*209)))
        }
        if(z>.337 && x<.132) {
          const lip=.607+10.4*x*x
          const open=fade(lip-.006,lip+.004,y)*fade(.77,.754,y-.08*x)*fade(.116,.105,x)
          c=mix(c,mix([87,26,26],[40,11,18],fade(.628,.734,y)),open)
        }
      } else if(tag==='muzzle') {
        c=mix(cream,[93,41,26],fade(.008,.001,x)*fade(.798,.777,y))
        const freckles=min(hypot(x-.069,y-.778),hypot(x-.082,y-.768))
        c=mix(c,[139,75,46],.68*fade(.004,.002,freckles))
      } else if(tag==='throat') c=[55,12,15]
      else if(tag==='tooth') c=[255,235,194]
      else if(tag==='brow') c=[78,35,21]
      else if(tag==='nose') {
        c=mix([43,20,18],[92,50,31],fade(.808,.85,y))
        const nostril=hypot((x-.031)/.013,(y-.814)/.009)
        c=mix(c,[20,9,12],fade(1.18,.52,nostril)*fade(.567,.578,z))
        c=mix(c,[249,195,146],.78*fade(1,.28,hypot((X+.012)/.024,(y-.837)/.006))*fade(.569,.578,z))
        roughness=.31
      } else if(tag==='tongue') {
        c=mix([167,46,52],[255,126,111],fade(.423,.506,z))
        c=mix(c,[156,47,47],.62*fade(.006,.001,x)*fade(.53,.485,z))
        roughness=.41
      }
      const open=d=>fade(0,d,sdf(X+d*n[0],y+d*n[1],z+d*n[2]))
      const ao=.62+.21*open(.034)+.17*open(.097)
      const light=ao*(.849+.065*n[1]+brush*roughness+.059*wash)*(.86+.14*fade(0,.085,y))
      return {color:c.map(v=>min(1,v*light/255)**2.2),normal:n,roughness,metallic:0,emission:[0,0,0]}
    }

    const bounds={min:[-.48,-.05,-.66],max:[.48,1.23,.64]}
    const resolution=.019, {sdf}=S.modelSource().field
    // Keep the sole plane and fine fur tips clear of sampling grid corners.
    let mesh
    if(options) {
      const raw=K.model.fromSdf((x,y,z)=>{
        const d=max(-y,sdf(x,y,z))
        return d<0?min(d,-.00025):max(d,.00025)
      },{bounds,resolution,method:'tetrahedra'})
      // Simplify before sampling the coat so paint boundaries do not lock vertices.
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM({points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??14000,minNormal:.18,maxPairs:3200000})
      if(status!=='ok') throw new Error('Burrpup simplification failed: '+status)
      const parent=points.map((_,i)=>i)
      function root(i) {
        while(parent[i]!==i) {
          parent[i]=parent[parent[i]]
          i=parent[i]
        }
        return i
      }
      for(const [a,b,c] of triangles) {
        parent[root(b)]=root(a)
        parent[root(c)]=root(a)
      }
      if(points.some((_,i)=>root(i)!==root(0))) throw new Error('Disconnected Burrpup surface')
      mesh=K.model.fromSculpt(S,{name:'Burrpup',bounds,resolution,fur:false,
        topology:{points,faces:triangles,closed:true}})
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.59,0],dist:3,pitch:.11,yaw:.48}})
    const owners={ruff:'body',throat:'head',tongue:'head',tooth:'head',nose:'head',
      muzzle:'head',brow:'head',crest:'head'}
    const owner=tag=>owners[tag]??tag
    for(const name in parts) parts[name].ids=tags.of(...Object.keys(tags).filter(t=>owner(t)===name))
    function pose(t,dt,pup) {
      const a=t*2*PI/2.4
      pup.pose.head={rot:[1.6*sin(2*a),3*sin(a),3.4*cos(a)]}
      pup.pose.tail={rot:[4*sin(4*a),17*sin(2*a),6*cos(2*a)]}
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
    if(anchors.some(i=>i<0)) throw new Error('Missing Burrpup joint')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    model.meshes[0].weights=skin
    if(model.joints.length!==9 || skin.some(row=>!row.length ||
      row.some(([i,w])=>i<0 || i>=9 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Burrpup skin')
    return model
  }
  return {id:'burrpup',name:'Burrpup',seed:37,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
