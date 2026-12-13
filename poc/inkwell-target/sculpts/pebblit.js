const {eye,fade,mix,finish} = require('../sculpt-finish.js')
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
    joint('body',[0,.43,0])
    joint('head',[0,.682,.129],'body',.19)
    joint('tail',[0,.273,-.289],'body',.16)
    ball('body',[0,.439,.01],[.344,.344,.321])
    // The ridge falls to a point in the middle. Side scales overlap the carapace.
    const plates=[]
    function scale(tag,x,y,z,w,h,d,slope,tilt){
      const block=S.box([x,y,z],[w,h,d],coat,{tag,k:.011,res:.028,reach:.12})
      block.sd=(px,py,pz)=>{
        const X=px-x,Y=py-y,Z=pz-z
        const a=abs(X), v=Y-slope*(a-w*.48)-tilt*X
        const lateral=a-w-.18*v+(tag==='tail'?-.26*Z:0), vertical=abs(v)-h
        const depth=abs(Z+.29*v)-d+.16*a
        const bevel=Math.min(w,h,d)*.24
        return Math.max(lateral,vertical,depth,(lateral+depth+.43*w)*.707,
          (vertical+depth+bevel)*.707,(lateral+vertical+.47*h)*.707,
          (lateral+vertical+depth+.76*h)*.577)
      }
      plates.push(block)
    }
    // Offset the central shields so the upper lips overhang the flanks.
    for(const [y,w,h,d,slope,tilt] of [
      [.321,.191,.119,.172,.36,-.12],
      [.524,.268,.133,.222,.51,.08],
      [.762,.219,.147,.243,.29,-.055]
    ]){
      scale('body',0,y,-.254,w,h,d,slope,tilt)
      for(const s of [-1,1]) scale('body',s*(w+.057),y+.04,-.149,.141,h,.202,.08,-s*.49)
    }
    for(const y of [.294,.427,.555]) ball('body',[0,y,.157],[.247,.13,.182-abs(.427-y)*.29],.014)
    ball('head',[0,.803,.183],[.357,.275,.312],.025)
    ball('head',[0,.738,.382],[.198,.124,.159],.039)
    ball('head',[0,.764,.537],[.054,.034,.033],.008)
    ball('head',[0,.963,.157],[.354,.158,.299],.016)
    for(const s of [-1,1]){
      sweep('head',[[0,.962,.449],[s*.17,.988,.393],[s*.316,.931,.256]],.044,.054,.018)
      S.ball([s*.231,.929,.391],[.023,.03,.039],coat,{neg:true,res:.028,k:.005})
      ball('body',[s*.189,.729,-.092],[.062,.058,.057],.014)
      ball('head',[s*.284,.774,.255],[.088,.109,.151],.014)
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side
      joint(arm,[s*.324,.587,.049],'body',.141)
      joint(leg,[s*.212,.286,0],'body',.162)
      sweep(arm,[[s*.304,.585,.056],[s*.452,.406,.119]],.078,.066,.011)
      scale(arm,s*.371,.561,.058,.117,.062,.112,.05,-s*.52)
      scale(arm,s*.458,.439,.114,.069,.062,.074,.04,-s*.27)
      sweep(arm,[[s*.46,.406,.119],[s*.384,.344,.365]],.07,.057,.012)
      scale(arm,s*.429,.378,.231,.114,.075,.087,.11,-s*.23)
      ball(arm,[s*.367,.339,.389],[.119,.066,.065],.01)
      sweep(leg,[[s*.21,.283,-.027],[s*.244,.117,.051]],.145,.109,.015)
      ball(leg,[s*.243,.078,.112],[.164,.083,.184],.019)
      for(const i of [-1,0,1]){
        sweep(leg,[[s*.248+i*.089,.074,.191],[s*.248+i*.107,.044,.311-.028*abs(i)]],.065,.045,.006)
        const root=[s*.367+i*.089,.334,.445-.018*abs(i)]
        sweep(arm,[[s*.367+i*.068,.345,.378],root],.049,.037,.007)
        sweep(arm,[root,[s*.363+i*.098,.318,.488-.018*abs(i)],[s*.357+i*.107,.267,.523-.026*abs(i)]],.031,.012,.005)
      }
    }
    sweep('tail',[[0,.287,-.273],[.174,.149,-.82]],.121,.047,.017)
    scale('tail',.06,.238,-.513,.14,.09,.141,.31,-.19)
    scale('tail',.117,.187,-.677,.108,.069,.107,.29,-.18)
    scale('tail',.178,.146,-.839,.069,.055,.093,.19,-.18)
    const crystals=[
      [[0,.881,-.109],[.024,1.28,-.155],.108],
      [[.132,.859,-.129],[.261,1.218,-.171],.093],
      [[-.132,.859,-.129],[-.248,1.19,-.163],.092],
      [[.236,.759,-.166],[.439,1.082,-.188],.084],
      [[-.236,.759,-.166],[-.438,1.097,-.182],.084]
    ]
    const V=K.V, N=B.n3, {max,min,PI}=Math, clamp=t=>max(0,min(1,t))
    if(!exportOptions) for(const [a,b,r] of crystals) sweep('body',[a,b],r,.01)
    const bounds={min:[-.641,-.101,-1.015],max:[.642,1.231,.693]}
    // Keep narrow edges clear of grid corners during simplification.
    // Measure the bezel in the tangent plane of the sloping brow.
    const bezel=(x,y,z)=>abs(x)+.66*abs(.8*(y-1.024)-.6*(z-.436))
    const base=S.modelSource().field.sdf
    const sdf=(x,y,z)=>{
      const d=base(x,y,z)
      if(z<.32 || y<.91) return d
      const r=bezel(x,y,z)
      const gem=.034*fade(.049,0,r)
      const lip=.012*fade(.019,0,abs(r-.064))
      return d-(gem+lip)*fade(.32,.38,z)
    }
    const topology=exportOptions && K.model.fromSdf((...p)=>{
      const d=sdf(...p)
      return d<0?Math.min(d,-.00025):Math.max(d,.00025)
    },{bounds,resolution:.024})
    const mesh=exportOptions && K.model.fromSculpt(S,{name:'Pebblit',fur:false,bounds,topology,simplifyTopology:true,
      targetTriangles:(exportOptions.targetTriangles??9500)-180})
    const facets=[]
    if(mesh){
      mesh.points=mesh.points.map(p=>p.slice())
      mesh.faces=mesh.faces.slice()
      const {points,faces,faceMaterials,partTags}=mesh
      crystals.forEach(([a,b,r],i)=>{
        const axis=V.norm(V.sub(b,a)), u=V.norm(V.cross(axis,[0,0,1])), v=V.cross(axis,u)
        const at=t=>V.lerp(a,b,t)
        const vertex=p=>{partTags.push('body');return points.push(p)-1}
        let prev=[vertex(a)]
        for(const [height,width] of [[.02,.71],[.3,.96],[.78,1],[1,0]]) {
          const ring=width?Array.from({length:6},(_,j)=>{
            const angle=i*1.74+j*PI/3
            const t=height+(height===.78?.06*cos(angle*2+i):0)
            return vertex(V.mad(V.mad(at(t),u,r*width*cos(angle)),v,r*width*sin(angle)))
          }):[vertex(b)]
          for(let j=0;j<6;j++) {
            const k=(j+1)%6
            function tri(...ids) {
              const [p,q,s]=ids.map(id=>points[id])
              const normal=V.norm(V.cross(V.sub(q,p),V.sub(s,p)))
              facets[faces.length]={normal,a,axis,length:V.dist(a,b),u,v,r,angle:i*1.74+(j+.5)*PI/3,shade:.5+.5*cos(j*2.65+i)}
              faces.push(ids)
              faceMaterials.push(0)
            }
            if(prev.length>1) tri(prev[j],prev[k],ring[k]??ring[0])
            if(ring.length>1) tri(prev[j]??prev[0],ring[k],ring[j])
          }
          prev=ring
        }
      })
    }
    function sampleSurface(p,n,f){
      const [x,y,z]=p, facet=facets[f]
      let rgb, emission, roughness=.88
      if(facet) {
        const {normal,a,axis,length,u,v,r,angle,shade}=facet
        n=normal
        const d=V.sub([x,y,z],a), t=V.dot(d,axis)/length
        const side=abs(V.dot(d,v)*cos(angle)-V.dot(d,u)*sin(angle))/r
        const edge=fade(.425,.48,side)*fade(.27,.69,t)
        const core=fade(.36,.87,t)
        rgb=mix([16,10,49],[126,65,171],core*(.38+.62*shade))
        rgb=mix(rgb,[197,159,227],clamp((t-.77)*2.25+.85*edge+.22*shade*core))
        const e=.084*core*(.36+.64*shade)+edge*.09
        emission=[e*.62,e*.24,e]
        roughness=.16
      } else {
        const a=abs(x), wash=N(x*6,y*7,z*6)
        const dab=N(x*6,(y+.32*abs(x)-.18*z)*21,z*9)
        const brush=.19*(wash-.5)+.24*(fade(.33,.69,dab)-.5)
        const h=y+.065*brush
        const sand=[173,132,92], dark=[26,21,39]
        rgb=mix([39,39,60],[86,111,132],clamp(.25+n[1]*.32+y*.54+brush))
        emission=[0,0,0]
        let paint=brush
        if(z>.04 && a<.383 && (y>.63 || (z>.36 && a<.239 && y>.57))){
          const face=fade(.28,.379,z)
          const line=y-.928-.28*min(a,.156)+.39*max(0,a-.156)
          const cap=fade(-.025,.007,line)
          rgb=mix([63,46,71],rgb,cap)
          rgb=mix(rgb,sand,fade(.807,.702,h+.17*a)*face)
          rgb=mix(rgb,dark,max(fade(.532,.55,z),fade(.014,.005,abs(y-.701-3.6*a*a))*fade(.103,.082,a)*fade(.462,.5,z)))
          const rim=fade(.022,.004,abs(line-.012))*face
          rgb=mix(rgb,[129,152,161],rim*.74)
          rgb=mix(rgb,dark,.59*fade(-.1,-.022,line)*fade(.009,-.016,line))
          const diamond=bezel(x,y,z)
          const setting=face*fade(.92,.96,y)
          rgb=mix(rgb,[111,137,151],fade(.079,.066,diamond)*setting)
          rgb=mix(rgb,[44,36,64],fade(.065,.056,diamond)*setting)
          const jewel=fade(.049,.044,diamond)*setting
          const facetLight=fade(.006,-.005,y-1.029+.37*x)
          rgb=mix(rgb,mix([114,66,159],[191,132,215],facetLight),jewel)
          emission=[.065*jewel,.018*jewel,.084*jewel]
          const fleck=min(hypot(a-.256,y-.763),hypot(a-.289,y-.787)*1.5)
          rgb=mix(rgb,[184,109,111],fade(.022,.012,fleck)*face)
          if(z>.346){
            const e=eye((x-Math.sign(x)*.163)/.075,(y-.852)/.087,[62,29,87],[137,73,163],rgb,n)
            if(e) return e
          }
        }else{
          let first=1,second=1,nearest
          for(const plate of plates){
            const d=plate.sd(x,y,z)
            if(d<first){second=first;first=d;nearest=plate}
            else second=min(second,d)
          }
          if(first<.017){
            // Sample the cut plane, retaining a narrow transition at each arris.
            const sd=nearest.sd, b=.005
            const plane=V.norm([sd(x+b,y,z)-sd(x-b,y,z),sd(x,y+b,z)-sd(x,y-b,z),sd(x,y,z+b)-sd(x,y,z-b)])
            n=V.norm(V.lerp(n,plane,.81))
            const seam=fade(.048,.003,second-first)
            const value=clamp(.45+.44*n[1]-.22*n[0]+.11*n[2]+brush*.38)
            rgb=mix([31,32,56],[100,134,155],value)
            const moss=fade(.086,.022,second-first)*fade(.31,.71,wash+.32*dab)
            rgb=mix(rgb,[72,105,78],.78*moss)
            rgb=mix(rgb,[17,23,34],.96*seam)
            rgb=mix(rgb,[173,175,129],moss*fade(.72,.87,N(x*64,y*49,z*53))*.36)
            paint*=.34
          }else{
            const belly=fade(.146,.26,z-.35*a)*fade(.275,.182,a)*fade(.118,.207,h)
            roughness=.88-.16*belly
            const ochre=mix([123,69,43],[186,134,76],fade(-.67,.65,n[1]))
            rgb=mix(rgb,ochre,belly)
            paint*=1-.89*belly
            const root=z+.021*min(1,abs(a-.367)/.085)
            const hand=fade(.21,.264,a)*fade(.505,.43,y)*fade(.205,.273,y)
            rgb=mix(rgb,[66,53,72],hand*fade(.33,.399,root))
            rgb=mix(rgb,dark,hand*fade(.02,.003,abs(root-.464)))
            const claws=max(fade(.465,.478,root)*hand,fade(.276,.334,z)*fade(.147,.108,y))
            rgb=mix(rgb,sand,claws)
            rgb=mix(rgb,dark,fade(.092,0,y)*.42)
          }
        }
        rgb=rgb.map(c=>c*(.94+paint-.08*max(0,n[1])))
      }
      return {color:rgb.map(c=>pow(clamp(c/255),2.2)),normal:n,metallic:0,roughness,emission}
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.55,0],dist:4,pitch:.13,yaw:.5}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const phase=t*Math.PI*2/2.4
      pup.pose.head={rot:[2*sin(phase),3*cos(phase),1.5*sin(phase)]}
      pup.pose.tail={rot:[4*sin(phase),10*cos(phase),0]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    finish(mesh,S,sampleSurface,.163,.852,.345)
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
    if(model.joints.length!==7 || model.meshes[0].weights.some(row=>row.some(([i])=>i<0)))
      throw new Error('Incomplete Pebblit skin')
    return model
  }
  return {id:'pebblit',name:'Pebblit',seed:22,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
