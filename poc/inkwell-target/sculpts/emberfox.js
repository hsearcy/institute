module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const { sin, cos, abs, hypot, pow } = Math
  function fade(a,b,x) {
    const t = Math.max(0,Math.min(1,(x-a)/(b-a)))
    return t*t*(3-2*t)
  }
  const mix = (a,b,t) => a.map((v,i)=>v+(b[i]-v)*t)

  function build(seed, exportOptions) {
    const B = makeBuilder(seed)
    const S = K.sculpt(makeSculpt(B))
    const tags = K.deform.tags(S)
    const coat = { r:[1,2,3,4] }
    const ball = (tag,p,r,k=.05) => S.ball(p,r,coat,{tag,k,res:.04})
    const sweep = (tag,pts,r,end,k=.035) => S.tube(pts,r,end,coat,{tag,k,res:.04})
    const parts = {}
    const weightZones = []
    function joint(name,pivot,parent,radius) {
      parts[name] = {pivot,parent,slices:1}
      if (parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.52,0])
    joint('head',[0,.86,.36],'body',.37)
    joint('tail',[0,.58,-.45],'body',.27)
    ball('body',[0,.634,-.04],[.218,.213,.533])
    ball('body',[0,.589,.246],[.245,.275,.268],.095)
    ball('body',[0,.62,-.342],[.227,.225,.241],.08)
    sweep('body',[[0,.63,.26],[0,.91,.36]],.237,.194,.09)
    sweep('body',[[0,.762,.448],[0,.596,.511],[0,.386,.50]],.153,.019)
    for(const s of [-1,1]) sweep('body',[[s*.069,.74,.483],[s*.126,.613,.505],[s*.15,.466,.524]],.098,.014,.02)
    ball('head',[0,1.023,.388],[.285,.257,.244],.063)
    sweep('head',[[0,.97,.493],[0,.928,.711]],.155,.072,.055)
    ball('head',[0,.945,.778],[.069,.046,.044],.009)
    for (const s of [-1,1]) {
      const side = s>0?'L':'R'
      const ear = 'ear'+side
      joint(ear,[s*.18,1.12,.32],'head',.19)
      const tip = [s*.337,1.547,.298]
      const shell=S.tube([[s*.187,1.182,.344],[s*.257,1.34,.316],tip],.125,.014,coat,{hold:true})
      const hollow=S.tube([[s*.204,1.22,.454],[s*.282,1.39,.389]],.094,.043,coat,{hold:true})
      const notch=S.ball([s*.355,s>0?1.358:1.288,.33],.037,coat,{hold:true})
      S.join('cut',shell,[hollow,notch],{tag:ear,k:.033,r:.012,res:.035})
      sweep(ear,[[s*.083,1.189,.437],[s*.206,1.369,.396],tip],.043,.016,.018)
      sweep(ear,[[s*.303,1.157,.389],[s*.337,1.303,.366],[s*.32,1.349,.359],tip],.05,.016,.018)
      sweep('head',[[s*.075,1.092,.61],[s*.175,1.141,.555],[s*.243,1.113,.474]],.039,.027,.025)
      sweep('head',[[s*.148,.963,.443],[s*.282,.942,.387],[s*.41,1.022,.254]],.123,.012)
      sweep('head',[[s*.166,.919,.421],[s*.263,.858,.36],[s*.364,.823,.219]],.105,.014)
      sweep('body',[[s*.12,.761,.398],[s*.236,.625,.426],[s*.28,.515,.434]],.102,.012)
      const front='legF'+side, back='legB'+side
      joint(front,[s*.2,.44,.32],'body',.29)
      joint(back,[s*.21,.46,-.34],'body',.3)
      ball(front,[s*.177,.563,.258],[.12,.224,.155],.062)
      sweep(front,[[s*.18,.463,.276],[s*.192,.3,.291],[s*.202,.12,.337]],.094,.058)
      ball(back,[s*.165,.535,-.312],[.147,.244,.183],.062)
      sweep(back,[[s*.19,.43,-.253],[s*.211,.244,-.437]],.117,.067)
      sweep(back,[[s*.211,.244,-.437],[s*.21,.105,-.379]],.067,.057)
      for(const [tag,x,z] of [[front,s*.202,.357],[back,s*.21,-.36]]) {
        ball(tag,[x,.079,z],[.096,.078,.102],.028)
        for(const i of [-1,0,1])
          ball(tag,[x+i*.067,.055,z+.117-.022*abs(i)],[.042,.054,.066],.008)
      }
    }
    sweep('tail',[[0,.606,-.45],[.055,.494,-.7],[.132,.537,-.88],[.178,.716,-1.008],[.183,.92,-1.006]],
      t=>.104+.124*sin(t*2.29),0,.05)
    sweep('tail',[[.18,.89,-1.011],[.15,1.093,-.987],[.085,1.29,-.834],[.04,1.38,-.837],[.032,1.493,-.922]],.214,.012)
    sweep('tail',[[.123,.797,-1.078],[.235,1.02,-1.181],[.29,1.213,-1.12],[.267,1.343,-1.162]],.138,.012)
    sweep('tail',[[.111,.792,-.923],[.25,.97,-.787],[.314,1.09,-.774],[.334,1.225,-.659]],.128,.014)
    sweep('tail',[[.125,.848,-1.042],[-.039,1.049,-1.104],[-.118,1.24,-1.015]],.121,.013)

    function sampleSurface([X,y,z],n) {
      const x=abs(X), tail=z<-.565, head=y>.72 && z>.1
      // Stretch layered noise along each lock, with a slower wave for the brush path.
      const warp=B.n3(X*7,y*7,z*7)-.5
      const chest=fade(.29,.51,z)*fade(.97,.78,y)
      const faceFlow=fade(.9,1.02,y)*fade(.1,.29,z)
      const u=(tail?z-.29*y:y+.16*z+(.48*x-.58*z)*faceFlow)+warp*.023
      const v=x+.022*sin(y*12+z*7)+warp*.016
      const w=tail||y<.39?y:z+(y-z)*chest
      const dab=B.n3(u*38,v*35,w*8)
      const grain=B.n3(u*92,v*87,w*13)-.5
      const brush=(dab-.5)*.195+grain*.175+warp*.133
      const h=y+brush*.15
      let c=mix([131,54,32],[207,109,52],fade(.34,.92,h))
      const mantle=fade(.64,.86,h)*fade(.41,.06,z)*fade(-.58,-.4,z)
      c=mix(c,[156,68,37],mantle*.54)
      let glow=0, roughness=.79+grain*.12
      if(tail) {
        const heat=h+.055*sin(x*25+z*16+y*8)
        c=mix(c,mix([115,41,29],[206,68,24],fade(.48,1,heat)),fade(-.56,-.79,z))
        c=mix(c,[255,179,47],fade(.86,1.22,heat))
        c=mix(c,[255,241,166],fade(1.12,1.41,heat))
        glow=fade(.94,1.36,heat)
        roughness-=.44*glow
      } else {
        const bib=fade(.375,.454,z+.1*(y-.55)-x*.36+brush*.29)*fade(.31,.53,y)
        const cheek=fade(.035,-.014,h-.892-.34*x+.13*(z-.54))
        c=mix(c,[248,218,166],Math.max(bib*fade(.95,.83,y),cheek*fade(.12,.35,z)*fade(.69,.87,y)))
        c=mix(c,[59,45,43],fade(.38,.19,h+.043*sin(z*17+x*15)))
        if(y<.16) {
          const toe=abs(x-(z>0?.202:.21))
          const pad=fade(.148,.058,y)*fade(.06,.122,z-(z>0?.357:-.36))
          c=mix(c,[125,83,58],pad*.64)
          c=mix(c,[39,29,29],pad*fade(.016,.004,abs(toe-.034)))
          c=mix(c,[36,27,27],fade(.046,.01,y))
        }
        if(head) {
          const eye=hypot((x-.143)/.042,(y-1.036-.34*(x-.143))/.029)
          const face=fade(.48,.555,z)
          c=mix(c,[53,29,30],fade(3.5,1.15,eye+brush)*face)
          c=mix(c,[255,139,34],fade(1.58,.82,eye)*face)
          glow=fade(1.08,.77,eye)*face
          c=mix(c,[255,236,122],glow)
          const brow=hypot((x-.14)/.049,(h-1.134-.34*(x-.14))/.021)
          c=mix(c,[246,175,87],fade(1.31,.46,brow)*face*.8)
          const lip=fade(.018,.004,abs(y-.874-.3*(z-.648)))*fade(.592,.67,z)
          c=mix(c,[61,34,29],lip)
          const nose=fade(.735,.756,z)
          c=mix(c,[39,26,28],nose)
          roughness+=nose*(.25-roughness)
          const ear=fade(1.14,1.24,y)*fade(.102,.18,x)
          const cavity=fade(.107,.069,abs(x-.21-(y-1.22)*.44)+.29*(y-1.22)+brush*.04)
          c=mix(c,[83,42,36],ear*Math.max(fade(1.37,1.5,h),cavity*fade(.29,.37,z)))
        }
        const shadow=fade(.22,.51,z)*fade(.62,.86,y)*fade(.96,.84,y)
        c=c.map(a=>a*(1-.56*shadow-.2*fade(.48,.29,y)-.24*fade(.11,0,y)))
      }
      const flecks=fade(.71,.86,dab)*fade(.51,.73,y)*fade(1.27,1.16,y)*
        (tail?.28:Math.max(fade(1.12,1.2,y),fade(.3,.08,z)))
      c=mix(c,[255,190,113],flecks*.42*(1-glow))
      const light=(1+brush)*(.843+.117*n[1])
      const color=c.map(a=>pow(Math.min(1,a*light/255),2.2))
      const relief=grain*.09*(1-glow)
      return {color, normal:K.V.norm([n[0]+relief,n[1]-relief,n[2]+relief*.5]),
        roughness,metallic:0,emission:[1.8*glow,.85*glow,.18*glow]}
    }

    const mesh=exportOptions && K.model.fromSculpt(S,{name:'Emberfox',fur:false,resolution:.036,
      targetTriangles:exportOptions.targetTriangles??9500,
      bounds:{min:[-.51,-.1,-1.4],max:[.55,1.67,.94]}})
    S.bake()
    const W=B.finish({cam:{target:[0,.77,-.16],dist:4,pitch:.13,yaw:.5}})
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
    mesh.sampleSurface=sampleSurface
    mesh.points=mesh.points.map(([x,y,z])=>[x,y<.022?0:y,z])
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
      throw new Error('Incomplete Emberfox skin')
    return model
  }
  return {id:'emberfox',name:'Emberfox',seed:22,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
