const guardianEye=require('./guardian-eye')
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
    const ball = (tag,p,r,k=.05) => S.ball(p,r,coat,{tag,k,res:.029})
    const sweep = (tag,pts,r,end,k=.035) => S.tube(pts,r,end,coat,{tag,k,res:.029})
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
    sweep('body',[[0,.75,.442],[0,.602,.519],[.015,.465,.548],[-.012,.341,.49]],.148,.018)
    for(const s of [-1,1]){
      sweep('body',[[s*.076,.732,.467],[s*.129,.611,.517],[s*.161,.504,.524],[s*.13,.439+.032*s,.482]],.099,.016,.014)
      sweep('body',[[s*.04,.76,.495],[s*.066,.667,.578],[s*.088,.536+.041*s,.603]],.081,.018,.012)
    }
    ball('head',[0,1.023,.388],[.285,.257,.244],.063)
    sweep('head',[[0,.964,.498],[0,.941,.648],[0,.931,.746]],.151,.078,.057)
    ball('head',[0,.977,.665],[.093,.061,.119],.038)
    const nose=S.ball([0,.949,.806],[.072,.051,.053],coat,{hold:true})
    const nostrils=[-1,1].map(s=>S.ball([s*.039,.948,.854],[.019,.014,.02],coat,{hold:true}))
    S.join('cut',nose,nostrils,{tag:'head',k:.016,r:.006,res:.029})
    for (const s of [-1,1]) {
      const side = s>0?'L':'R'
      const ear = 'ear'+side
      joint(ear,[s*.18,1.12,.32],'head',.19)
      const tip = [s*.337,1.547,.298]
      const shell=S.tube([[s*.187,1.182,.344],[s*.257,1.34,.316],tip],.125,.014,coat,{hold:true})
      const hollow=S.tube([[s*.204,1.22,.454],[s*.282,1.39,.389]],.094,.043,coat,{hold:true})
      const notch=S.ball([s*.355,s>0?1.358:1.288,.33],.037,coat,{hold:true})
      S.join('cut',shell,[hollow,notch],{tag:ear,k:.033,r:.012,res:.029})
      sweep(ear,[[s*.083,1.189,.437],[s*.206,1.369,.396],tip],.043,.016,.018)
      sweep(ear,[[s*.303,1.157,.389],[s*.337,1.303,.366],[s*.32,1.349,.359],tip],.05,.016,.018)
      sweep('head',[[s*.075,1.092,.61],[s*.175,1.141,.555],[s*.243,1.113,.474]],.039,.027,.025)
      ball('head',[s*.052,.911,.693],[.068,.056,.087],.024)
      sweep('head',[[s*.14,.95,.472],[s*.262,.945,.415],[s*.35,.974,.338],[s*.403,1.037,.26]],.118,.014,.026)
      sweep('head',[[s*.137,.909,.461],[s*.25,.879,.398],[s*.338,.883,.318],[s*.389,.922,.254]],.093,.013,.015)
      sweep('head',[[s*.147,.887,.413],[s*.249,.838,.34],[s*.329,.81,.237]],.081,.016,.014)
      sweep('body',[[s*.12,.761,.398],[s*.236,.625,.426],[s*.28,.515,.434]],.102,.012)
      const front='legF'+side, back='legB'+side
      joint(front,[s*.2,.44,.32],'body',.29)
      joint(back,[s*.21,.46,-.34],'body',.3)
      ball(front,[s*.177,.563,.258],[.12,.224,.155],.062)
      sweep(front,[[s*.18,.463,.276],[s*.19,.309,.282],[s*.202,.176,.311]],.097,.052)
      sweep(front,[[s*.202,.18,.31],[s*.202,.109,.36]],.054,.07,.019)
      ball(back,[s*.165,.516,-.302],[.147,.244,.183],.062)
      sweep(back,[[s*.19,.401,-.23],[s*.211,.237,-.452]],.112,.071)
      sweep(back,[[s*.211,.237,-.452],[s*.21,.105,-.379]],.069,.052)
      for(const [tag,x,z] of [[front,s*.202,.357],[back,s*.21,-.36]]) {
        ball(tag,[x,.079,z],[.102,.079,.112],.028)
        for(const i of [-1,0,1])
          ball(tag,[x+i*.071,.058,z+.12-.019*abs(i)],[.045,.058,.072],.006)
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
      // Bend strokes along the flame, the cheek fan and the hanging ruff.
      const warp=B.n3(X*5,y*4,z*5)-.5
      const bibFlow=fade(.27,.47,z)*fade(.98,.8,y)
      const vertical=tail?1:Math.max(bibFlow,fade(.46,.29,y),fade(1.12,1.22,y))
      const u=tail?z+.11*cos(y*7)+.06*sin(X*9):y+.12*cos(4*z)-.34*x
      const v=X+.034*sin(y*7+z*3)+warp*.025-Math.sign(X)*.41*Math.max(0,y-1.17)
      const across=tail?u:u*(1-vertical)+(z+.07*sin(6*y))*vertical
      const along=z*(1-vertical)+y*vertical
      const dab=B.n3(across*16,v*17,along*3.6)-.5
      const grain=B.n3(across*38,v*34,along*5)-.5
      const stroke=sin(61*across+31*v+3*warp+2*sin(7*along))*fade(1.24,1.13,y) + (tail ? .8*sin(23*u+42*v) : 0)
      const brush=dab*.21+grain*.079+warp*.11+.046*stroke
      const h=y+brush*.15
      let c=mix([131,54,32],[186,83,41],fade(.34,.92,h))
      const mantle=fade(.64,.86,h)*fade(.41,.06,z)*fade(-.58,-.4,z)
      c=mix(c,[156,68,37],mantle*.54)
      let glow=0, roughness=.79+grain*.12
      if(tail) {
        const heat=h+.115*sin(v*27+u*19)+.13*dab
        c=mix(c,mix([115,41,29],[206,68,24],fade(.48,1,heat)),fade(-.56,-.79,z))
        c=mix(c,[234,109,24],fade(.83,1.25,heat))
        c=mix(c,[247,161,51],fade(1.12,1.41,heat))
        glow=fade(.94,1.36,heat)
        roughness-=.18*glow
      } else {
        const bib=fade(.375,.454,z+.1*(y-.55)-x*.36+brush*.29)*fade(.31,.53,y)
        const cheek=fade(.035,-.014,h-.917-.34*x+.13*(z-.54))
        c=mix(c,[211,174,127],Math.max(bib*fade(.95,.83,y),cheek*fade(.12,.35,z)*fade(.69,.87,y)))
        c=mix(c,[59,45,43],fade(.38,.19,h+.043*sin(z*17+x*15)))
        if(y<.16) {
          const toe=abs(x-(z>0?.202:.21))
          const pad=fade(.148,.058,y)*fade(.06,.122,z-(z>0?.357:-.36))
          c=mix(c,[125,83,58],pad*.64)
          c=mix(c,[39,29,29],pad*fade(.016,.004,abs(toe-.034)))
          c=mix(c,[36,27,27],fade(.046,.01,y))
        }
        if(head) {
          const dx=(x-.137)/.062,dy=(y-1.038-.1*(x-.137))/.066
          if(z>.51){
            const eye=guardianEye(Math.sign(X)*dx,dy,[179,63,15],[238,153,38],fade,mix,true)
            if(eye) return eye
          }
          const face=fade(0.44,.51,z)
          c=mix(c,[65,32,28],face*fade(1.36,1,hypot(dx,dy))*(.29+.71*fade(-.62,.22,dy)))
          const brow=hypot((x-.135)/.055,(h-1.134+.12*(x-.135))/.022)
          c=mix(c,[246,175,87],fade(1.31,.46,brow)*face*.8)
          const lip=fade(.011,.003,abs(y-.865-.19*(z-.648)))*fade(.618,.68,z)*fade(.766,.714,z)
          c=mix(c,[61,34,29],lip)
          const nose=fade(.777,.796,z)
          c=mix(c,[39,26,28],nose)
          const pit=hypot((x-.038)/.019,(y-.948)/.014)
          c=mix(c,[9,5,10],nose*fade(1.35,.46,pit))
          roughness+=nose*(.44-roughness)
          const ear=fade(1.14,1.24,y)*fade(.102,.18,x)
          const cavity=fade(.107,.069,abs(x-.21-(y-1.22)*.44)+.29*(y-1.22)+brush*.04)
          c=mix(c,[83,42,36],ear*Math.max(fade(1.37,1.5,h),cavity*fade(.29,.37,z)))
        }
        const shadow=fade(.22,.51,z)*fade(.62,.86,y)*fade(.96,.84,y)
        const crease=fade(.055,.006,abs(x-.093-.18*(.65-y)))*fade(.43,.51,z)*fade(.39,.54,y)*fade(.77,.65,y)
        const overlap=fade(.054,0,abs(y-.55-.12*sin(13*x)))*bibFlow*fade(.62,.53,z)
        c=mix(c,[83,37,21],.49*crease+.31*overlap)
        c=c.map(a=>a*(1-.58*shadow-.21*fade(.48,.29,y)-.29*fade(.11,0,y)))
      }
      const light=(1+brush)*(.81+.046*n[1])
      const color=c.map(a=>pow(Math.min(1,a*light/255),2.2))
      const relief=grain*.018*(1-glow)
      return {color, normal:K.V.norm([n[0]+relief,n[1]-relief,n[2]+relief*.5]),
        roughness,metallic:0,emission:[.36*glow,.075*glow,.008*glow]}
    }

    const mesh=exportOptions && K.model.fromSculpt(S,{name:'Emberfox',fur:false,resolution:.029,
      targetTriangles:exportOptions.targetTriangles??13000,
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
