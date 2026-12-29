const { fade, mix, strokes, finish } = require('./starter-finish')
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
  if(size<.99*points.length) throw new Error('Detached Pharosoul part')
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
    joint('body',[0,.602,0])
    joint('head',[0,1.174,.424],'body',.33)
    joint('tail',[0,.595,-.416],'body',.208)
    ball('body',[0,.599,.023],[.225,.21,.519])
    ball('body',[0,.625,.32],[.245,.27,.257],.08)
    ball('body',[0,.599,-.318],[.209,.202,.239],.07)
    sweep('body',[[0,.657,.358],[0,.827,.373],[0,1.015,.437],[0,1.14,.45],[0,1.26,.499]],
      t=>.154+.08*(1-t)**2+.018*t**5,0,.064)

    // A dipped front point on the gorget and upswept ends on the saddle.
    function collar(x,y,z) {
      const a=Math.atan2(x,z-.382)
      return {a,v:y-.866+.46*(z-.382)+.044*fade(.91,0,abs(a))}
    }
    function saddle(x,y,z) {
      const a=Math.atan2(x,y-.607)
      return {a,v:z+.077,w:.214-.076*fade(.31,1.39,abs(a))}
    }
    function rolled(d,edge) {
      d-=.011*fade(.023,.006,edge)
      return hypot(max(0,d+.009),max(0,.009-edge))+min(0,max(d,-edge)+.009)-.009
    }
    S.box([0,.85,.38],[.29,.25,.29],coat,{tag:'collar',res,k:.006}).sd=(x,y,z)=>{
      const {v}=collar(x,y,z)
      return rolled(hypot(x,z-.382)-.21+.21*v,.071-abs(v))
    }
    ball('collar',[0,.72,.61],[.052,.049,.027],.006)
    sweep('collar',[[0,.721,.612],[0,.652,.599]],.039,.01,.006)
    S.box([0,.771,-.077],[.28,.216,.261],coat,{tag:'saddle',res,k:.006}).sd=(x,y,z)=>{
      const {a,v,w}=saddle(x,y,z)
      const lift=.052*fade(.126,.222,abs(v))
      return rolled(hypot(x,y-.607)-.242-lift,min(w-abs(v),.254*(1.342-abs(a))-.055*(v/w)**2))
    }

    const lamp=(y,h,r,tag='lantern')=>S.lathe([0,y,-.077],h,r,coat,{tag,k:.005,res})
    lamp(.821,.104,[.112,.125])
    lamp(.897,.037,.143)
    lamp(.922,.222,.105,'glass')
    for(let i=0;i<6;i++) {
      const a=i*PI/3
      S.lathe([.106*sin(a),.923,.106*cos(a)-.077],.22,t=>.016+.009*fade(.34,.5,abs(t-.5)),
        coat,{tag:'lantern',res,k:.004})
    }
    lamp(1.129,.035,.143)
    ball('lantern',[0,1.149,-.077],[.126,.106,.126],.006)
    lamp(1.234,.038,[.055,.032])
    ball('lantern',[0,1.279,-.077],.033,.005)
    lamp(1.293,.081,[.027,.007])

    ball('head',[0,1.338,.462],[.199,.177,.207],.052)
    ball('head',[0,1.26,.587],[.173,.102,.207],.049)
    ball('head',[0,1.253,.728],[.105,.069,.115],.039)
    ball('head',[0,1.203,.695],[.115,.054,.138],.022)
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', ear='ear'+side
      ball('head',[s*.119,1.346,.582],[.077,.084,.09],.04)
      ball('head',[s*.12,1.281,.559],[.084,.078,.115],.035)
      sweep('head',[[s*.069,1.396,.654],[s*.114,1.411,.638],[s*.17,1.419,.579],
        [s*.19,1.422,.52]],.022,.009,.023)
      joint(ear,[s*.165,1.338,.435],'head',.14)
      // The lowest gill also meets the neck below the cheek.
      weightZones.push({a:'body',b:ear,center:parts[ear].pivot,radius:.14})
      function frond(path,r) {
        sweep(ear,path.map(([x,y,z])=>[s*x,y,z]),t=>.01+(r-.01)*(1-t**3.5),0,.013)
      }
      frond([[.137,1.411,.43],[.216,1.481,.35],[.283,1.581,.257],[.309,1.72,.174]],.054)
      frond([[.19,1.458,.37],[.283,1.516,.294],[.344,1.609,.213]],.037)
      frond([[.216,1.473,.348],[.273,1.48,.295],[.329,1.512,.244]],.028)
      frond([[.165,1.35,.438],[.265,1.348,.354],[.362,1.389,.247],[.449,1.49,.155]],.051)
      frond([[.235,1.344,.381],[.342,1.34,.271],[.427,1.387,.201]],.034)
      frond([[.23,1.342,.391],[.309,1.306,.31],[.379,1.312,.247]],.024)
      frond([[.157,1.29,.45],[.244,1.243,.358],[.322,1.223,.271],[.407,1.23,.195]],.04)
      frond([[.214,1.257,.393],[.287,1.196,.323],[.357,1.182,.246]],.03)
      frond([[.208,1.253,.397],[.252,1.193,.335],[.293,1.161,.287]],.022)

      const front='legF'+side, back='legB'+side
      joint(front,[s*.193,.609,.316],'body',.25)
      joint(back,[s*.173,.545,-.313],'body',.18)
      ball(front,[s*.204, .62,.31],[.119,.181,.142],.044)
      sweep(front,[[s*.201,.552,.311],[s*.256,.378,.248],[s*.261,.322,.26],
        [s*.251,.196,.313],[s*.25,.084,.352]],t=>.108-.043*t+.011*sin(4*PI*t),0,.034)
      ball(back,[s*.179,.506,-.298],[.136,.196,.147],.041)
      sweep(back,[[s*.182,.46,-.269],[s*.197,.36,-.242],[s*.221,.248,-.403],
        [s*.23,.191,-.426],[s*.23,.079,-.38]],.11,.061,.031)
      for(const [tag,x,z,angle] of [[front,.25,.359,.07],[back,.23,-.367,.24]]) {
        ball(tag,[s*x,.07,z],[.089,.069,.099],.021)
        for(const i of [-1.5,-.5,.5,1.5]) {
          const a=angle+i*.577, len=.161-.021*abs(i)
          const toe=(d,y)=>[s*(x+d*sin(a)),y,z+d*cos(a)]
          sweep(tag,[toe(.036,.067),toe(len-.019,.052),toe(len,.043)],.042,.031,.01)
          sweep(tag,[toe(len-.006,.05),toe(len+.02,.044),toe(len+.043,.019)],.026,.009,.005)
        }
        const ax=[[1,0,0],[0,.94,-.341],[0,.341,.94]]
        S.lathe([s*x,.123,z-(tag===front?.021:.03)],.092,
          t=>.082+.012*t+.011*fade(.26,.42,abs(t-.5)),coat,{tag:tag.replace('leg','bracer'),ax,res,k:.004})
      }
      for(const [x,y,z,r] of [[.215,.738,.306,.047],[.262,.718,.272,.032],[.274,.353,.213,.036]])
        sweep('spines',[[s*x,y,z],[s*(x+.027),y+.049,z-.03],[s*(x+.047),y+2.6*r,z-.055]],r,.008,.009)
    }

    const tail=[[0,.607,-.351],[-.02,.586,-.533],[-.067,.529,-.708],[-.117,.441,-.83],
      [-.188,.335,-.907],[-.267,.271,-.917],[-.37,.224,-.837],[-.473,.199,-.688],
      [-.55,.19,-.488],[-.604,.183,-.286],[-.651,.19,-.123]]
    const plume=sweep('tail',tail,t=>.043+.126*(1-t)**1.28,0,.049)
    sweep('spines',[[0,1.466,.615],[0,1.524,.601],[0,1.592,.582]],.031,.006,.008)
    for(const [y,z,r] of [[1.496,.433,.041],[1.441,.326,.044],
      [1.343,.285,.042],[1.227,.297,.038],[1.122,.301,.035],[1.024,.267,.029],
      [.78,-.344,.047],[.75,-.458,.04]])
      sweep('spines',[[0,y,z],[0,y+r,z-.036],[0,y+1.76*r,z-.093]],r,.007,.011)
    for(let i=1;i<8;i++) {
      const [x,y,z]=tail[i], r=.043+.126*(1-i/10)**1.28
      const a=[0,.19,.46,.79,1.29,1.96,2.57,2.96][i]
      const roll=1.76*fade(3,7,i)
      const top=(d,b)=>[x-.41*b-sin(roll)*d,y+cos(a)*cos(roll)*d-sin(a)*b,z-sin(a)*cos(roll)*d-cos(a)*b]
      sweep('tailFin',[top(r*.83,0),top(r*1.13,.023),top(r*1.32,.06)],.26*r,.007,.009)
    }
    sweep('flame',[tail.at(-1),[-.69,.224,-.034],[-.73,.279,.078],[-.764,.351,.177],
      [-.757,.463,.235]],t=>.008+.065*(1-t**1.92),0,.015)
    sweep('flame',[[-.683,.217,-.026],[-.693,.301,-.037],[-.677,.367,.011],[-.64,.414,.074]],.051,.008,.012)
    sweep('flame',[[-.7,.235,.008],[-.728,.23,.112],[-.73,.257,.213],[-.713,.323,.284]],.054,.007,.012)
    sweep('flame',[[-.697,.251,.013],[-.78,.294,.063],[-.833,.382,.105]],.041,.007,.012)

    // The lids and paint wrap around the curved cheek in the same coordinates.
    function orbit(x,y,z) {
      const a=Math.atan2(x-.088,z-.541)-.307
      const u=a/(.321+.228*fade(-.22,.58,a)), v=(y-1.338)/.041
      return {u,v,r:hypot(u,v),lid:v-.63-.14*u+.4*u*u}
    }
    const lip=x=>1.219-.005*sin(24*x)**2+.038*fade(.073,.161,x)
    const nostril=(x,y)=>hypot((x-.038)/.011,(y-1.256-.49*(x-.038))/.0068)
    const field=S.modelSource().field
    function sdf(X,y,z) {
      const x=abs(X), d=field.sdf(X,y,z)
      if(z<.55 || y<1.15 || y>1.45) return d
      const {r,lid}=orbit(x,y,z)
      const depth=.011*fade(1.05,.06,r)-.004*fade(.35,0,abs(r-1))
        +.004*fade(.32,0,abs(lid-.075))*fade(1.19,.8,r)
      return d-depth*fade(.55,.59,z)+.0025*fade(.01,0,abs(y-lip(x)))*fade(.18,.145,x)*fade(.6,.66,z)
        +.004*fade(1.4,0,nostril(x,y))*fade(.76,.8,z)
    }

    const cream=[244,215,171], red=[163,52,41], ink=[43,24,39], aqua=[85,235,225]
    function line(u,v,path) {
      let d=1
      for(let i=2;i<path.length;i+=2) {
        const x=u-path[i-2], y=v-path[i-1], dx=path[i]-path[i-2], dy=path[i+1]-path[i-1]
        const t=min(1,max(0,(x*dx+y*dy)/(dx*dx+dy*dy)))
        d=min(d,hypot(x-t*dx,y-t*dy))
      }
      return d
    }
    function sampleSurface([X,y,z],n,ao) {
      const x=abs(X), {tag}=field.surfaceAt(X,y,z)
      const brush=strokes(B,x+.024*sin(y*12+z*8),y,z)
      const wash=B.n3(X*7,y*5,z*6)-.5, h=y+.013*brush+.006*wash
      let c=mix([193,64,43],[233,106,70],fade(.06,.91,h+.13*n[1]))
      let roughness=.53, metallic=0, emission=[0,0,0]
      const cuff=tag.startsWith('bracer'), leg=tag.startsWith('leg')
      if(tag==='collar'||tag==='saddle'||tag==='lantern'||cuff) {
        let edge=0, scroll=0
        if(tag==='collar'||tag==='saddle') {
          const neck=tag==='collar'
          const {a,v,w}=neck?collar(x,y,z):saddle(x,y,z)
          edge=neck?abs(v)/.071:max(abs(v)/w,fade(.89,1.265,a+.181*(v/w)**2))
          const u=neck?sin(5*a):v/.077, t=neck?v/.043:(a-.864)*4.2
          const arc=hypot(u,t)-.53-.126*Math.atan2(t,u)
          scroll=fade(.26,.05,abs(arc))*fade(1.1,.65,abs(t))
        } else if(cuff) {
          const front=tag.startsWith('bracerF'), dz=z-(front?.338:-.397)
          edge=abs(.94*(y-.123)-.341*dz-.046)/.046
          scroll=fade(.25,.06,abs(edge-.15*cos(6*Math.atan2(x-(front?.25:.23),dz))))
        } else {
          edge=fade(.094,.116,abs(y-1.031))*fade(.148,.119,abs(y-1.031))
          scroll=fade(.21,.01,abs(sin(4*Math.atan2(x,z+.077))))*fade(1.156,1.18,y)
        }
        const glint=.5+.5*cos(7*Math.atan2(n[0],n[2])+.9+brush)
        c=mix([129,69,25],[255,208,111],.406+.295*glint+.189*n[1]+brush*.2)
        c=mix(c,[100,48,23],max(fade(.47,.66,edge),.82*scroll))
        c=mix(c,[255,197,98],fade(.68,.87,edge)*(.66+.29*glint))
        metallic=.68
        roughness=.32
      } else if(tag==='glass') {
        const u=cos(3*Math.atan2(x,z+.077)), v=(h-1.031)/.096
        const pane=fade(1,.76,hypot(u,v*.79))
        const core=fade(1.12,.73,hypot((u+.1*sin(v*6))/(.52-.375*v),(v+.21)/.76))
        c=mix(mix([33,127,129],[143,231,211],pane),[255,187,49],core)
        emission=mix([.023,.127*pane,.109*pane],[.49,.223,.026],core)
        roughness=.22
      } else if(tag==='flame'||tag.startsWith('ear')) {
        const ear=tag!=='flame'
        const t=ear?hypot(x-.17,y-1.336,z-.438):.66*(y-.124)+.47*(z+.114)
        const vein=sin(133*(y-.47*x)+52*z+brush)
        const tip=fade(.063,.141,t+.018*vein+.046*brush)
        const gold=ear?max(fade(.342,.435,t),fade(.36,.82,n[1])*fade(.059,.143,t)):0
        const blue=mix([7,111,129],aqua,fade(.056,.302,t+.041*vein+.031*n[1]))
        c=mix(c,mix(blue,[202,255,234],fade(.259,.48,t+.04*vein)*.69),tip)
        c=mix(c,[245,182,77],gold)
        const glow=tip*(1-gold)*(ear?.071:.149)
        emission=[.024*glow,glow,.87*glow]
        roughness=.39
      } else if(tag==='head') {
        const jaw=lip(x)
        c=mix(c,cream,fade(jaw+.006,jaw-.004,h+.21*max(0,.58-z))*fade(.372,.527,z))
        const high=fade(1.391,1.511,h)
        const stripe=min(x-.026*high,abs(x-.047-.054*high)-.021*high+.019*fade(1.45,1.4,h))
        c=mix(c,red,fade(.008,-.005,stripe)*fade(1.39,1.467,h)*fade(.45,.53,z))
        if(z>.55) {
          const smile=min(abs(y-jaw)+max(0,x-.159),hypot(x-.159,y-1.251)-.002)
          c=mix(c,ink,fade(.006,.0016,smile)*fade(.612,.653,z))
          c=mix(c,ink,fade(1.26,.58,nostril(x,y))*fade(.76,.8,z))
          const blush=hypot((x-.182)/.037,(h-1.283)/.018)
          c=mix(c,cream,fade(.96,.49,blush)*fade(.577,.64,z))
          const {u,v,r,lid}=orbit(x,y,z)
          c=mix(c,[142,44,29],.51*fade(1.52,.91,r))
          c=mix(c,[255,157,91],.72*fade(1,.62,r)*fade(.03,.36,lid))
          const eye=max(r-1,lid)
          if(eye<.32) {
            const iris=hypot((u+.086)/.77,(v+.076)/.912)
            const pupil=hypot((u+.105)/.421,(v+.004)/.652)
            let gold=mix([137,51,16],[255,185,54],fade(.36,-.65,v))
            gold=mix(gold,ink,fade(.8,1,iris))
            gold=mix(gold,[255,222,153],fade(.99,1.1,iris))
            gold=mix(gold,[29,16,26],fade(1.09,.91,pupil))
            gold=mix(gold,ink,max(fade(-.14,.006,lid),fade(.86,1,r)))
            const dx=Math.sign(X)*u
            const flash=max(fade(.212,.103,hypot(dx+.234,v-.213)),fade(.147,.058,hypot(dx-.295,v+.382)))
            c=mix(c,mix(gold,[255,255,248],flash),fade(.119,.006,eye))
            c=mix(c,ink,fade(.154,.044,abs(lid))*fade(1.2,.91,r))
            const gleam=fade(1,.64,iris)*fade(.91,1.12,pupil)
            roughness=.26
            emission=[.5*flash+.099*gleam,.48*flash+.041*gleam,.43*flash]
          }
        }
      } else if(tag==='spines'||tag==='tailFin') {
        c=mix([33,27,52],[84,82,122],fade(-.5,1,n[1]+.14*brush))
        roughness=.41
      } else {
        const scale=cos(99*x+86*z+brush*2)+cos(103*h+1.2*cos(50*x+43*z))
        c=mix(c,red,.25*fade(-.86,-1.66,scale))
        c=mix(c,[255,173,104],.2*fade(.65,1.62,scale))
        let rune=1
        if(tag==='tail') {
          const t=plume.along(X,y,z)
          const top=n[1]*cos(t*3.24)+n[2]*sin(-t*3.24)
          c=mix(c,cream,fade(-.46,-.74,top)*fade(.65,.41,t))
          rune=abs(top-.22-.17*sin(49*t))*.139+.3*max(0,t-.41)+.55*max(0,.099-t)
        } else {
          const bib=fade(.117,.098,x+.03*brush)*fade(.43,.554,z)
          const belly=fade(.523,.484,h+.28*x-.087*z)
          const plate=abs(sin(PI*(y*12.1-z*2.51-5.2*x+.021*brush)))
          const ivory=mix(cream,[159,93,59],.6*fade(.31,.023,plate))
          c=mix(c,ivory,max(bib,belly*fade(.187,.133,x)*fade(.29,.39,y)))
          if(z>.505) {
            rune=line(x,h,[.042,.554,.059,.596,.121,.636,.109,.599,.068,.57,.045,.504])
          } else if(y>.933) {
            rune=min(abs(y-1.01-.91*abs(z-.429)),abs(y-1.089-.91*abs(z-.429)))
              +max(0,abs(z-.429)-.048)+max(0,.127-x)
          } else if(x>.199) {
            rune=min(line(z,h,[.35,.724,.397,.645,.316,.545,.254,.616,.304,.663,.333,.626]),
              line(z,h,[-.285,.442,-.288,.504,-.369,.59,-.303,.661,-.24,.587,-.294,.536,-.319,.57]),
              line(z,h,[.14,.549,.104,.608,.146,.667]),line(z,h,[.075,.549,.039,.608,.081,.667]))
          }
          if(leg) {
            const front=tag.startsWith('legF')
            const scales=abs(sin(62*(z+1.16*y))*sin(62*(z-1.16*y)))
            const patch=fade(.088,.047,hypot(z-.338,h-.321))*fade(.27,.308,x)
            c=mix(c,[157,51,35],patch*fade(.17,.027,scales)*.58)
            const toe=hypot(x-(front?.25:.23),z-(front?.359:-.367))
            c=mix(c,[43,32,57],fade(.135,.155,toe+.021*brush)*fade(.1,.06,y))
          }
        }
        const glow=fade(.015,.004,rune+.006*brush)
        c=mix(c,[25,106,117],.81*fade(.023,.012,rune))
        c=mix(c,[129,245,232],glow)
        emission=[.014*glow,.149*glow,.155*glow]
      }
      const light=ao*(.836+.34*brush+.052*wash-.048*n[1])*(.88+.12*fade(0,.075,y))
      return {color:c.map(a=>max(0,min(1,a*light/255))**2.2),normal:n,roughness,metallic,emission}
    }
    const bounds={min:[-.884,-.043,-1.137],max:[.512,1.79,.89]}, resolution=.0144
    let mesh
    if(options) {
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(.018-y,sdf(x,y,z))
        return d<0?min(d,-.0002):max(d,.0002)
      },{bounds,resolution,method:'tetrahedra',maxCells:2000000}))
      const target=options.targetTriangles??15000
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM({points:raw.points,triangles:raw.faces},
        {target,minNormal:.18,maxPairs:6400000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Pharosoul simplification failed: '+status)
      mesh=K.model.fromSculpt(S,{name:'Pharosoul',bounds,resolution,fur:false,
        topology:{points,faces:triangles,closed:true}})
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.85,0],dist:4.6,pitch:.11,yaw:.48}})
    const owners={collar:'body',lantern:'body',glass:'body',saddle:'body',spines:'body',tailFin:'tail',flame:'tail'}
    const owner=tag=>owners[tag]??tag.replace('bracer','leg')
    for(const name in parts) parts[name].ids=tags.of(...Object.keys(tags).filter(t=>owner(t)===name))
    function pose(t,dt,pup) {
      const a=t*2*PI/4, rise=.009*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      for(const name of ['legFL','legFR','legBL','legBR']) pup.pose[name]={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.3*sin(a-.4),2.8*sin(a),1.2*cos(a)]}
      pup.pose.tail={rot:[2*cos(a),5*sin(a),1.6*cos(a)]}
      pup.pose.earL={rot:[2*sin(2*a-.4),0,3*sin(2*a)]}
      pup.pose.earR={rot:[2*sin(2*a-.7),0,-3*sin(2*a-.4)]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    finish(mesh,{sdf},sampleSurface,()=>0)
    mesh.partTags=mesh.partTags.map(owner)
    const clips=[{name:'Idle',duration:4,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||!model.animations[0]?.frames.length) throw new Error('Missing Pharosoul rig')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,16)
    mesh.points.forEach(([,y],i)=>{
      if(y<.09) {
        if(!mesh.partTags[i].startsWith('leg')) throw new Error('Low tail clearance')
        skin[i]=weights[i]
      }
    })
    if(model.joints.length!==9 || skin.some(row=>abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6 ||
      row.some(([i,w])=>i<0 || i>=9 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Pharosoul skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'pharosoul',name:'Pharosoul',seed:89,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
