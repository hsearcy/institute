const {portrait,fade,mix} = require('./starter-finish')
const eyes=portrait(.159,.921,.071,.089,[170,88,21])
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const { sin, cos, abs, hypot, pow } = Math
  function build(seed, exportOptions) {
    const B = makeBuilder(seed)
    const S = K.sculpt(makeSculpt(B))
    const tags = K.deform.tags(S)
    const coat = { r:[1,2,3,4] }
    const ball = (tag,p,r,k=.05) => S.ball(p,r,coat,{tag,k,res:.028})
    const sweep = (tag,pts,r,end,k=.035) => S.tube(pts,r,end,coat,{tag,k,res:.028})
    const parts = {}
    const weightZones = []
    function joint(name,pivot,parent,radius) {
      parts[name] = {pivot,parent,slices:1}
      if (parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.4,0])
    joint('head',[0,.72,.07],'body',.19)
    joint('tail',[0,.31,-.21],'body',.14)
    ball('body',[0,.39,0],[.284,.304,.25])
    ball('body',[0,.605,.026],[.222,.239,.204])
    sweep('body',[[0,.646,.211],[0,.536,.292],[.01,.425,.34],[-.016,.363,.333]],.137,.031,.027)
    ball('head',[0,.895,.09],[.367,.303,.303])
    ball('head',[0,.773,.297],[.224,.125,.185])
    ball('head',[0,.803,.481],[.048,.034,.031],.006)
    for(const s of [-1,1]){
      const side=s>0?'L':'R', ear='ear'+side
      joint(ear,[s*.218,1.055,.05],'head',.124)
      const shell=S.tube([[s*.216,1.06,.05],[s*.323,1.31,.02]],.148,.051,coat,{hold:true})
      const hollow=S.tube([[s*.226,1.102,.172],[s*.313,1.278,.074]],.086,.024,coat,{hold:true})
      S.join('cut',shell,[hollow],{tag:ear,k:.027,r:.012,res:.032})
      sweep(ear,[[s*.307,1.26,.023],[s*.346,1.35,.01],[s*.334,1.416,-.02]],.068,.009)
      sweep(ear,[[s*.324,1.26,.016],[s*.413,1.355,0]],.044,.008)
      ball('head',[s*.248,.815,.236],[.146,.122,.138])
      sweep('head',[[s*.21,.84,.15],[s*.36,.866,.122],[s*.468,.956,.052]],.119,.009)
      sweep('head',[[s*.244,.794,.14],[s*.414,.733,.043]],.097,.01)
      sweep('head',[[s*.085,1.02,.338],[s*.17,1.032,.321],[s*.242,.998,.281]],.026,.019,.038)
      sweep('body',[[s*.056,.614,.265],[s*.087,.535,.332],[s*.126,.46,.349],[s*.14,.431,.326]],.077,.026,.019)
      sweep('body',[[s*.098,.63,.222],[s*.15,.563,.292],[s*.204,.526,.276]],.086,.024,.023)
      const arm='arm'+side, leg='leg'+side
      joint(arm,[s*.209,.592,.07],'body',.13)
      joint(leg,[s*.164,.303,0],'body',.16)
      const lift=s>0?.046:-.038, wrist=.454+lift
      sweep(arm,[[s*.21,.592,.069],[s*.324,.415,.147]],.086,.064,.018)
      sweep(arm,[[s*.324,.415,.147],[s*.293,wrist,.308]],.071,.039,.012)
      ball(arm,[s*.279,wrist,.345],[.082,.047,.052],.01)
      sweep(leg,[[s*.204,.33,-.024],[s*.244,.239,.115]],.136,.105,.03)
      sweep(leg,[[s*.244,.239,.115],[s*.235,.151,.027],[s*.234,.081,.018]],.093,.078,.025)
      ball(leg,[s*.234,.069,.102],[.114,.067,.145],.014)
      for(const i of [-1,0,1]){
        const dy=i*(s>0?-.022:.014)
        sweep(arm,[[s*(.279+i*.052),wrist+dy,.354],
          [s*(.26+i*.077),wrist+dy+.006,.414-.018*abs(i)],
          [s*(.255+i*.083),wrist+dy-.016,.448-.024*abs(i)]],.035,.031,.009)
        sweep(leg,[[s*.234+i*.068,.068,.17],[s*.234+i*.098,.055,.296-.031*abs(i)]],.049,.045,.009)
      }
    }
    // Sweep the root behind the hip, then turn the blade out to the side.
    sweep('tail',[[.131,.287,-.151],[.21,.253,-.161],[.287,.236,-.138],[.389,.259,-.098],[.515,.331,-.069]],.05,.058,.044)
    const corners=[[.393,.357],[.66,.498],[.488,.599],[.963,1.101],
      [.72,.64],[.882,.512],[.446,.283]]
    // Round each turn with a short quadratic arc. Keep the tip narrow.
    const outline=[]
    corners.forEach(([x,y],i)=>{
      const inset=j=>{
        const [a,b]=corners[(i+j+corners.length)%corners.length]
        const t=(i===3?.016:.032)/hypot(a-x,b-y)
        return [(a-x)*t,(b-y)*t]
      }
      const [ax,ay]=inset(-1), [bx,by]=inset(1)
      for(const t of [0,.25,.5,.75,1])
        outline.push([x+ax*(1-t)**2+bx*t*t,y+ay*(1-t)**2+by*t*t])
    })
    const blade=S.box([.75,.696,-.023],[.34,.46,.15],coat,{tag:'tail',k:.009,res:.024})
    blade.sd=(X,y,Z)=>{
      const x=X-.073,z=Z-.069
      if(x<.34 || z>.083 || z<-.25) return Math.max(.34-x,z-.083,-.25-z)+.034
      let inside=false,d=1
      for(let i=0;i<outline.length;i++){
        const [a,b]=outline[i], [c,e]=outline[(i+1)%outline.length]
        const u=c-a,v=e-b
        if((b>y)!==(e>y) && x<a+(y-b)*u/v) inside=!inside
        const t=Math.max(0,Math.min(1,((x-a)*u+(y-b)*v)/(u*u+v*v)))
        d=Math.min(d,hypot(x-a-t*u,y-b-t*v))
      }
      const edge=inside?-d:d
      const depth=abs(z+.14-.103*fade(.42,.8,x))-.042+.027*fade(.69,1.12,y)
      const r=.022-.012*fade(.79,1.1,y)
      return hypot(Math.max(0,edge+r),Math.max(0,depth+r))+Math.min(0,Math.max(edge,depth)+r)-r
    }

    function sampleSurface([X,y,z],n,ao){
      const x=abs(X), part=mesh.tagAt([X,y,z]), tail=part==='tail'
      const flow=tail?y-.89*x:x+.04*sin(y*9+z*5)-.29*Math.max(0,y-1.05)
      const wash=B.n3(X*6,y*5,z*6)-.5
      const stroke=B.n3(flow*17+wash*.6,y*4,z*7)-.5
      const brush=.14*wash+.14*(fade(-.23,.23,stroke)-.5)
      const h=y+brush*.14
      let c=mix([132,56,20],[197,113,25],fade(.18,.76,h))
      let glow=0
      const slate=[38,33,47], cream=[192,158,110]
      if(tail){
        const charge=h+.16*(x-.5)+brush*.35
        c=mix([91,40,26],[196,103,19],fade(.25,.78,charge))
        c=mix(c,[207,157,57],fade(.76,1.22,charge))
        glow=.075*fade(.82,1.23,charge)
      }else{
        if(part==='body' || (part.startsWith('leg') && z<0 && y>.21)){
          // Measure around the back so the bands narrow as they reach the flanks.
          const angle=Math.atan2(x,-z)
          const reach=1.22+.28*fade(.36,.53,y)
          const taper=fade(reach,.39,angle)
          const line=y+.058*(1-cos(2.45*angle))+.009*(1-cos(5*angle))+.013*brush
          const stripe=Math.min(abs(line-.305),abs(line-.443),abs(line-.581))
          c=mix(c,[83,33,23],fade(.029*taper+.009,.029*taper-.009,stripe)*fade(reach,reach-.24,angle))
          const bib=fade(.15,.222,z-.46*x+.12*brush)*fade(.17,.32,h)*fade(.24,.19,x)
          const layer=fade(.255,.369,z)+.16*n[1]+.09*stroke
          c=mix(c,mix([178,111,44],[216,183,129],fade(-.18,1,layer)),bib)
        }
        const paw=part.startsWith('arm')?fade(.174,.374,z+.035*brush):
          part.startsWith('leg')?fade(.245,.061,y-.12*z+.04*brush):0
        c=mix(c,slate,paw)
        if(y>.67){
          c=mix([166,76,16],[195,119,26],fade(.68,1.07,h))
          c=mix(c,cream,fade(.827,.78,h-.136*x)*fade(.112,.26,z))
          const blush=hypot((x-.279)/.098,(y-.809-.33*(x-.27)+brush*.16)/.058)
          c=mix(c,[177,53,31],fade(1.42,.21,blush)*.82*fade(.21,.31,z))
          const spark=abs(x-.284)+.68*abs(y-.814-.27*(x-.284))
          const fleck=hypot(x-.323,y-.838)
          const mark=Math.max(fade(.023,.013,spark),fade(.01,.006,fleck))*fade(.246,.313,z)
          c=mix(c,[231,173,75],mark)
          glow=.12*mark
          const brow=fade(.065,.008,abs(h-1.015+.29*(x-.16)))*fade(.045,.144,x)
          const chin=fade(.762,.665,h)
          c=mix(c,[112,53,19],(.58*brow+.59*chin)*fade(.2,.31,z))
          const blaze=fade(.04,.006,abs(x-.6*(y-1.025))+.21*brush)*fade(.966,1.034,y)
          c=mix(c,cream,.47*blaze*fade(.21,.29,z))
          const smile=abs(y-.733-5.2*x*x)
          c=mix(c,[53,24,32],Math.max(fade(.014,.005,smile)*fade(.087,.071,x)*fade(.394,.428,z),fade(.477,.492,z)*fade(.77,.786,y)))
          const ear=fade(1.06,1.15,y)*fade(.13,.19,x)
          const hollow=fade(.096,.054,abs(x-.235-.48*(y-1.12))+.28*(y-1.12))
          c=mix(c,[149,62,54],ear*hollow*fade(.01,.078,z))
          c=mix(c,slate,fade(1.176,1.318,h+.24*(x-.3)+.029*sin(flow*103)+.043*stroke))
          if(z>.245){
            c=c.map(a=>a*(1-eyes.shadow(x,y)))
            const e=eyes.paint(X,y,n)
            if(e) return e
          }
        }
      }
      const color=c.map(a=>pow(Math.min(1,a*ao*(.81+brush-.09*Math.max(0,n[1]))/255),2.2))
      return {color,normal:n,metallic:0,roughness:.8,emission:[glow,.4*glow,.052*glow]}
    }
    const bounds={min:[-.55,-.1,-.72],max:[1.142,1.54,.58]}
    // Keep narrow edges clear of grid corners during simplification.
    const sdf=S.modelSource().field.sdf
    const topology=exportOptions && K.model.fromSdf((...p)=>{
      const d=sdf(...p)
      return d<0?Math.min(d,-.00025):Math.max(d,.00025)
    },{bounds,resolution:.024})
    const mesh=exportOptions && K.model.fromSculpt(S,{name:'Voltkit',fur:false,bounds,topology,simplifyTopology:true,
      targetTriangles:exportOptions.targetTriangles??9500})
    S.bake()
    const W=B.finish({cam:{target:[0,.71,0],dist:4,pitch:.13,yaw:.5}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const phase=t*Math.PI*2/2.4
      pup.pose.head={rot:[2*sin(phase),3*cos(phase),1.5*sin(phase)]}
      pup.pose.tail={rot:[4*sin(phase),10*cos(phase),0]}
      pup.pose.earL={rot:[0,0,-13*pow(.5+.5*sin(phase),28)]}
      pup.pose.earR={rot:[0,0,9*pow(.5+.5*sin(phase-.4),24)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    mesh.points=mesh.points.map(([x,y,z])=>[x,y<.024?0:y,z+eyes.depth(x,y)*fade(.23,.3,z)])
    mesh.sampleSurface=(p,n)=>{
      const open=h=>fade(0,h,sdf(...p.map((a,i)=>a+h*n[i])))
      return sampleSurface(p,n,.68+.18*open(.053)+.14*open(.13))
    }
    const clips=[{name:'Idle',duration:2.4,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Ink Studio adds cell bones even for rigid parts and only applies weightZones in fromCreature.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      return {...joint,parent:joint.parent===null?null:anchors.indexOf(joint.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    model.meshes[0].weights=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(model.joints.length!==9 || model.meshes[0].weights.some(row=>row.some(([i])=>i<0)))
      throw new Error('Incomplete Voltkit skin')
    return model
  }
  return {id:'voltkit',name:'Voltkit',seed:22,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
