const {fade,mix}=require('./starter-finish')
const guardianEye=require('./guardian-eye')
const {abs,min,max,hypot,sin,cos,PI,sign}=Math

// A single tetrahedron can catch on the far side of a point. Keep only the
// connected hull and fail if the discarded samples could be a whole part.
function connectedSurface({points,faces}) {
  const parent=points.map((_,i)=>i)
  function root(i) {
    while(parent[i]!==i) {
      parent[i]=parent[parent[i]]
      i=parent[i]
    }
    return i
  }
  for(const [a,b,c] of faces) {
    parent[root(b)]=root(a)
    parent[root(c)]=root(a)
  }
  const counts=new Map()
  for(let i=0;i<points.length;i++) counts.set(root(i),(counts.get(root(i))||0)+1)
  const [main,count]=[...counts].sort((a,b)=>b[1]-a[1])[0]
  if(count<points.length*.99) throw new Error('Disconnected Glaivewing part')
  const hull=[], ids=points.map((p,i)=>root(i)===main?hull.push(p)-1:-1)
  const triangles=faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i]))
  // For this closed triangular hull, Euler's formula reduces to V - F/2 = 2.
  if(hull.length-triangles.length/2!==2) throw new Error('Hole in Glaivewing surface')
  return {points:hull,faces:triangles,closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const resolution=.022, bounds={min:[-.704,-.066,-.616],max:[.704,1.826,.616]}
  const {V}=K
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const coat={r:[1,2,3,4]}, parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.854,0])
    joint('head',[0,1.326,.065],.082)
    for(const s of [1,-1]) joint(s>0?'wingL':'wingR',[s*.066,1.19,-.161],.079)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.153,1.165,.018],.088)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.108,.786,-.027],.106)

    const ball=(tag,p,r)=>S.ball(p,r,coat,{tag,res:resolution})
    function link(tag,a,b,r,end) {
      S.tube([a,b],r,end,coat,{tag,res:resolution})
    }

    // Piecewise linear sections form a folded shell. Each row gives the
    // station, centre across the two other axes and the two half widths.
    // Z sections run from the back toward the face.
    function shell(tag,s,finish,rows,alongZ=false,tilt=0,corner=.33,chevron=0) {
      const start=rows[0][0], end=rows.at(-1)[0]
      const center=[s*rows[1][1],(start+end)/2,rows[1][2]]
      const size=[0,(end-start)/2,0]
      for(const [,a,b,w,h] of rows) {
        size[0]=max(size[0],abs(s*a-center[0])+w)
        size[2]=max(size[2],abs(b-center[2])+h+abs(tilt)*w)
      }
      const orient=([x,y,z])=>alongZ?[x,z,y]:[x,y,z]
      const solid=ball(tag,orient(center),orient(size))
      solid.br=hypot(...size)+abs(chevron)*size[0]
      const section=(X,Y,Z,paint=false)=>{
        const t=alongZ?Z:Y-chevron*abs(X)
        if(!paint && (t<start-.04 || t>end+.04)) return max(start-t,t-end)
        let i=1
        while(i<rows.length-1 && t>rows[i][0]) i++
        const a=rows[i-1], b=rows[i], f=max(0,min(1,(t-a[0])/(b[0]-a[0])))
        const dx=s*X-a[1]-f*(b[1]-a[1])
        const dz=(alongZ?Y:Z)-a[2]-f*(b[2]-a[2])-tilt*dx
        const w=a[3]+f*(b[3]-a[3]), h=a[4]+f*(b[4]-a[4])
        const u=dx/w, v=dz/h
        if(paint) return {u,v,t:(t-start)/(end-start),dx,dz:dz+tilt*dx,w,h}
        const rim=max(abs(u)+corner*abs(v),abs(v)+corner*abs(u),.76*(abs(u)+abs(v)))
        return max(start-t,t-end,(rim-1)*min(w,h))
      }
      solid.sd=section
      solid.finish=finish
      solid.coords=section
    }


    // A folded membrane with independently stepped leading and trailing
    // edges. Gauge is measured normal to the wing, even at the outer notch.
    function wing(tag,s,tip,upper) {
      const base=[.066,1.19,-.165], span=V.sub(tip,base), length=V.len(span)
      const axis=V.norm(span), normal=V.norm(V.cross(axis,upper?[-.6,1,0]:[1,.25,0]))
      const chord=V.cross(normal,axis), mid=V.lerp(base,tip,.5)
      const solid=ball(tag,[s*mid[0],mid[1],mid[2]],length*.56)
      const outline=upper?
        [[0,.03,.036],[.32,.075,.078],[.37,.103,.085],[.56,.115,.146],
          [.59,.117,.066],[.71,.108,.079],[.88,.057,.03],[1,.019,.019]]:
        [[0,.031,.034],[.29,.098,.073],[.48,.121,.091],[.52,.054,.093],
          [.63,.088,.091],[.83,.058,.057],[1,.02,.02]]
      solid.finish='wing'
      solid.coords=solid.sd=(X,y,z,paint=false)=>{
        const p=[s*X-base[0],y-base[1],z-base[2]], t=V.dot(p,axis)/length
        if(!paint && (t<-.08 || t>1.08)) return max(-t,t-1)*length
        let i=1
        while(i<outline.length-1 && t>outline[i][0]) i++
        const a=outline[i-1], b=outline[i], f=max(0,min(1,(t-a[0])/(b[0]-a[0])))
        const u=V.dot(p,chord), lead=a[1]+f*(b[1]-a[1]), trail=a[2]+f*(b[2]-a[2])
        const v=V.dot(p,normal)+.21*abs(u)-.093*t*(1-t)
        if(paint) return {t,u,lead,trail,length,offset:V.sub(p,V.mul(span,t))}
        const thickness=.024+.011*fade(.042,.01,lead-u)
        return max(-t*length,(t-1)*length,u-lead,-u-trail,abs(v)-thickness)
      }
    }

    // Inner and outer arcs in front elevation. The bevel sweeps forward
    // in profile. Four teeth have a short return and a long sloping face.
    function glaive(tag,s) {
      const arc=[[.173,.379,.45,.364],[.257,.451,.511,.405],[.327,.476,.548,.419],
        [.396,.487,.572,.418],
        [.506,.479,.591,.363],[.627,.449,.576,.307],[.735,.402,.535,.241],
        [.841,.357,.46,.154],[.913,.334,.418,.096]]
      const solid=ball(tag,[s*.46,.548,.287],[.23,.39,.27])
      solid.finish='glaive'
      solid.coords=solid.sd=(X,y,z,paint=false)=>{
        let i=1
        while(i<arc.length-1 && y>arc[i][0]) i++
        const a=arc[i-1], b=arc[i], f=max(0,min(1,(y-a[0])/(b[0]-a[0])))
        const inner=a[1]+f*(b[1]-a[1]), outer=a[2]+f*(b[2]-a[2])
        const dx=s*X-(inner+outer)*.5, dz=z-a[3]-f*(b[3]-a[3])
        const w=(outer-inner)*.5, u=dx/w, v=dz-1.02*dx
        const phase=(y-.352)/.099, ramp=phase-Math.floor(phase)
        const tooth=fade(.344,.406,y)*fade(.742,.699,y)*min(ramp/.74,(1-ramp)/.26)
        if(paint) return {u,v,dx,dz,tooth,ramp,t:(y-.173)/.74}
        const reach=inner-.068*tooth
        return max(.173-y,y-.913,reach-s*X,s*X-outer,
          abs(v)-.056+.022*min(1,abs(u-.08)),abs(v)-.025-.81*min(s*X-reach,outer-s*X))
      }
    }

    // The breastplate folds up on either side of a deep central keel.
    link('body',[0,.777,-.043],[0,1.136,.015],.071,.087)
    ball('body',[0,1.139,.008],[.142,.136,.109])
    link('body',[0,1.19,.01],[0,1.387,.089],.074,.057)
    ball('body',[0,.775,-.044],[.14,.111,.114])
    const sternum=(finish,rows)=>shell('body',1,finish,rows,false,0,.36,.67)
    sternum('tail',[[.412,0,-.194,.017,.019],[.601,0,-.138,.102,.092],
      [.714,0,-.106,.128,.112],[.811,0,-.044,.082,.082]])
    for(let i=0;i<3;i++) {
      const y=.927+i*.076, r=.068+i*.039, z=.095+.035*i
      sternum(i===2?'breast':'steel',[[y,0,z,.017,.023],[y+.044,0,z-.047,r,.08],
        [y+.103,0,z-.095,r*.86,.066]])
    }
    sternum('jade',[[1.143,0,.164,.012,.024],[1.179,0,.103,.098,.079],
      [1.221,0,.025,.082,.066]])
    sternum('steel',[[1.019,0,-.103,.016,.016],[1.122,0,-.071,.107,.102],
      [1.213,0,-.041,.072,.057]])
    for(let i=0;i<3;i++) {
      const y=.603+i*.104
      sternum(i===1?'inset':'steel',[[y,0,.061,.015,.018],[y+.076,0,.018,.106,.095],
        [y+.129,0,-.021,.085,.069]])
    }

    // A recessed eye band between the beak and the brow. The central
    // silver ridge carries on up the emerald crown.
    ball('head',[0,1.449,.057],[.131,.11,.116])
    shell('head',1,'mask',[[1.282,0,.233,.016,.022],[1.362,0,.152,.097,.121],
      [1.45,0,.102,.14,.153],[1.513,0,.068,.097,.122],[1.564,0,.027,.055,.066]])
    shell('head',1,'jade',[[1.402,0,.128,.074,.087],[1.516,0,.096,.109,.119],
      [1.602,0,-.018,.043,.099],[1.63,0,-.061,.018,.027]])
    shell('head',1,'crest',[[1.365,0,.267,.018,.023],[1.477,0,.211,.047,.064],
      [1.559,0,.13,.032,.062],[1.645,0,-.008,.016,.032]])
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', arm='arm'+side, leg='leg'+side, fan='wing'+side
      const p=(x,y,z)=>[s*x,y,z]
      const plate=(tag,finish,rows,tilt=0)=>shell(tag,s,finish,rows,false,tilt)
      shell('head',s,'horn',[[-.323,.093,1.739,.024,.025],[-.208,.171,1.698,.029,.03],
        [-.098,.199,1.636,.033,.038],[.003,.193,1.566,.04,.047],
        [.099,.146,1.508,.041,.043],[.208,.075,1.447,.046,.035],[.277,.012,1.378,.016,.022]],true,.43)
      shell('head',s,'cheek',[[-.176,.149,1.464,.017,.021],[-.052,.131,1.416,.032,.046],
        [.038,.113,1.398,.037,.05],[.167,.073,1.356,.036,.038],[.251,.027,1.327,.019,.018]],true,.43)
      plate('head','jade',[[1.431,.102,.025,.054,.08],[1.507,.117,.018,.056,.079],
        [1.567,.096,-.064,.019,.024]])
      ball('body',p(.066,1.174,-.119),[.056,.083,.092])
      wing(fan,s,[.526,1.541,-.496],true)
      wing(fan,s,[.266,.531,-.432],false)

      // Overlapping shoulder scales, elbow barb and a flared steel cuff.
      link(arm,p(.141,1.17,.019),p(.286,.978,-.032),.053,.037)
      ball(arm,p(.279,.987,-.027),[.052,.061,.049])
      link(arm,p(.284,.974,-.029),p(.403,.824,.151),.046,.067)
      plate(arm,'inset',[[1.098,.271,.013,.019,.039],[1.164,.184,.018,.107,.105],
        [1.251,.147,-.034,.051,.059]],-.18)
      plate(arm,'pauldron',[[1.154,.136,.093,.046,.054],[1.223,.204,.051,.128,.113],
        [1.271,.194,.007,.078,.091],[1.328,.214,-.071,.019,.023]],-.21)
      plate(arm,'steel',[[.872,.331,.05,.052,.078],[.954,.296,.013,.069,.072],
        [1.055,.247,-.039,.02,.03]],-.31)
      plate(arm,'inset',[[.768,.33,.147,.021,.028],[.857,.393,.122,.094,.122],
        [.951,.359,.067,.093,.105],[1.102,.356,.021,.021,.025]],-.24)
      plate(arm,'cuff',[[.673,.577,.254,.017,.025],[.811,.455,.174,.105,.091],
        [.892,.419,.156,.077,.079],[1.008,.352,.143,.019,.021]],.4)
      glaive(arm,s)

      // Spikes above the knees and ankles echo the shoulder ridges.
      link(leg,p(.108,.784,-.031),p(.193,.526,.114),.081,.056)
      plate(leg,'inset',[[.516,.192,.131,.022,.039],[.642,.173,.086,.082,.121],
        [.759,.163,.017,.083,.125],[.917,.138,-.034,.017,.026]],-.32)
      plate(leg,'steel',[[.609,.235,.072,.017,.028],[.758,.197,.025,.072,.117],
        [.865,.188,-.035,.022,.039]],-.49)
      ball(leg,p(.193,.492,.104),[.061,.076,.073])
      link(leg,p(.194,.488,.105),p(.239,.366,-.072),.047,.045)
      link(leg,p(.239,.366,-.072),p(.274,.124,.014),.044,.04)
      plate(leg,'greave',[[.23,.25,.012,.039,.057],[.366,.245,-.033,.084,.116],
        [.422,.235,-.009,.09,.111],[.552,.284,-.069,.016,.027]],-.23)
      plate(leg,'steel',[[.289,.239,.067,.018,.034],[.393,.221,.046,.076,.093],
        [.492,.133,.041,.015,.025]],-.22)
      plate(leg,'steel',[[.141,.27,.046,.068,.074],[.209,.26,.028,.061,.081],
        [.291,.234,.029,.016,.032]])
      link(leg,p(.271,.156,.012),p(.288,.062,.048),.042,.052)
      ball(leg,p(.287,.054,.044),[.083,.062,.093])
      for(const i of [-1,0,1]) {
        const x=.289+.074*i,z=.151-.063*abs(i)
        link(leg,p(.287+.039*i,.055,.046),p(x,.053,z),.043,.04)
        shell(leg,s,'claw',[[z-.015,x,.058,.032,.031],[z+.023,x+.013*i,.065,.034,.038],
          [z+.068,x+.035*i,.045,.026,.032],[z+.094,x+.051*i,.011,.015,.02]],true)
      }
    }

    const field=S.modelSource().field
    const ink=[23,19,29], silver=[187,185,185], ivory=[255,239,207], mint=[208,255,212]
    function sampleSurface([X,y,z],n) {
      const x=abs(X), solid=field.renderSurface(X,y,z).body, kind=solid.finish
      const warp=B.n3(x*6,y*7,z*6)-.5, flow=x+.19*y-.29*z+.017*warp
      const brush=.106*(B.n3(flow*36,y*11,z*24)-.5)+.055*warp+
        .056*(B.n3(flow*96,y*28,z*61)-.5)+.026*cos(326*flow+6*warp)
      const up=n[1], side=n[0]*sign(X), front=n[2]
      const {u,v,t,dx,lead,trail,length,ramp,tooth}=solid.coords?.(X,y,z,true)??{}
      let emission=[0,0,0], roughness=.30, metallic=.55, light=.93+.085*up+brush
      const steel=mix([60,57,70],silver,fade(-.71,.59,.5*up-.47*side+.26*front+.11*warp))
      const jade=mix([5,29,24],[23,117,70],fade(-.57,.76,.45*up-.46*side+.12*front+.19*warp))
      let c=steel
      if(kind==='wing') {
        const edge=min(lead-u,trail+u), spar=lead-u
        const branch=t*length-1.14*abs(u)-.23*u
        const pitch=.112, seam=abs(branch-pitch*Math.round(branch/pitch))
        const vein=max(fade(.008,.001,abs(u)),fade(.011,.002,edge),
          fade(.007,.001,seam)*fade(.05,.14,t)*fade(.97,.82,t))
        c=mix([6,52,39],[91,197,108],fade(.04,.97,t-.24*u/.112+.14*warp))
        c=mix(c,mint,vein*.92)
        emission=[.006+.054*vein,.029+.077*vein,.014+.06*vein]
        light=1+brush*.7+.047*up
        metallic=.09
        if(spar<.032 && t<.95) {
          metallic=.55
          emission=[0,0,0]
          c=mix(steel,silver,max(fade(.015,.003,spar),fade(.021,.028,spar)))
          light*=.63+.36*fade(.032,.025,spar)
        }
      } else if(kind==='glaive') {
        const fold=u+.08+.24*tooth
        c=mix([65,60,72],[162,154,154],fade(-1.12,.09,fold))
        c=mix(c,silver,.89*fade(.095,0,abs(ramp-.72+.27*(u+1)))*fade(.06,.65,-u)*fade(.32,.42,t))
        c=mix(c,mix([192,160,132],ivory,fade(.06,.86,u)),fade(-.05,.04,fold))
        c=mix(c,ivory,max(fade(.104,.01,abs(fold)),fade(.26,.05,t),fade(.82,.96,u)))
        light=.843+.023*up+brush*.63-.29*fade(.728,.98,t)
      } else if(kind==='claw') {
        c=mix([159,130,112],ivory,fade(-.63,.39,up-.38*u))
        c=mix(c,ivory,fade(.009,0,abs(dx)))
      } else if(kind) {
        const ridge=fade(.008,.001,abs(dx)), rim=fade(.74,.94,abs(u))
        const facet=fade(-.047,.051,u)
        c=mix(steel,[60,58,69],.32*facet)
        c=mix(c,[236,232,227],.76*max(ridge,rim))
        // Dark reflected strip below the rolled edge of each plate.
        const band=t-.56+.17*abs(u)
        light*=(.66+.23*fade(.015,.34,t))*(1-.27*fade(.21,.015,abs(band)))
        if(kind==='horn'||kind==='crest'||kind==='cheek') light*=.93+.2*fade(.58,.94,abs(v))
        if(kind==='jade'||kind==='tail'||kind==='inset'||kind==='greave') {
          const cut=t-(kind==='greave'?.16:.18)-.38*abs(u)
          const edge=kind==='inset'||kind==='greave'?min(cut,.74-abs(u),.82-t):1
          const green=mix(jade,[127,218,152],.49*max(ridge,rim))
          c=mix(c,green,fade(-.013,.034,edge))
          c=mix(c,silver,.7*fade(.052,.014,abs(edge+.064)))
          light*=.54+.46*fade(.008,.091,abs(edge))
          if(edge>0) { roughness=.22; metallic=.29 }
          if(kind==='tail') {
            const step=t*4.7, band=step-Math.floor(step)
            light*=.52+.48*fade(.96,.44,band)
            c=mix(c,steel,fade(.76,.24,band)*fade(.08,.31,t))
          }
        }
        if(kind==='pauldron'||kind==='cuff'||kind==='breast') {
          const line=kind==='breast'?t-.23:t-.49+.28*abs(u)
          light*=.42+.58*fade(-.1,.016,line)
          c=mix(c,silver,fade(.071,.006,abs(line-.036)))
          if(kind==='cuff' && line>.15 && abs(u)<.69) c=jade
          if(kind==='cuff') light*=.89
          if(kind==='pauldron') {
            const sweep=t-.47+.26*abs(u)
            c=mix(c,[46,42,54],.72*fade(.045,0,abs(sweep)))
            c=mix(c,silver,fade(.068,0,abs(sweep-.067)))
          }
        }
        if(kind==='mask'||kind==='cheek'||kind==='crest'||kind==='horn') {
          const a=.76*(x-.067)-.65*(z-.217)
          const b=y-1.403-.52*a
          if(z>.125 && y>1.291 && y<1.505) {
            const lid=b-.014-.11*a
            const iris=guardianEye(sign(X)*a/.07,b/.029,[255,19,4],[255,177,7],fade,mix)
            if(iris && lid<0) return {...iris,normal:n,emission:iris.emission.map((e,i)=>e*[6,1.45,1][i])}
            const socket=hypot(a/.079,b/.038)
            c=mix(c,ink,fade(1.29,.93,socket)*fade(.015,.004,lid))
            c=mix(c,silver,fade(.01,.002,abs(lid-.013))*fade(.104,.05,abs(a)))
            light*=.68+.32*fade(.013,.042,abs(x))
          }
        }
        if(solid.tag.startsWith('leg') && y<.45 && y>.31 && z>.037) {
          const gem=abs(x-.223-.11*(y-.37))/.042+abs(y-.384)/.063
          c=mix(c,ink,fade(1.23,1.04,gem))
          c=mix(c,mix(jade,[43,177,101],.5*fade(.85,.03,gem)),fade(1,.8,gem))
        }
      } else {
        const segment=abs(sin(47*(y-.54*x-.22*z)))
        c=mix([28,24,34],[78,72,79],fade(-.65,.83,up-.34*side+brush))
        c=mix(c,ink,.72*fade(.34,.045,segment))
        roughness=.45
        metallic=.24
      }
      return {color:c.map(v=>max(0,min(1,v*light/255))**2.2),roughness,metallic,emission,normal:n}
    }

    let mesh
    if(options) {
      const topology=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=field.sdf(x,y,z)
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra'}))
      mesh=K.model.fromSculpt(S,{name:'Glaivewing',bounds,resolution,topology,fur:false,
        simplifyTopology:true,targetTriangles:options.targetTriangles??15000})
      mesh.sampleSurface=sampleSurface
      // Sample robust sections first. Taper the extremities only after
      // simplification so the sampling grid cannot punch through them.
      const neighbors=mesh.points.map(()=>new Set())
      for(const f of mesh.faces) for(const i of f) for(const j of f) if(i!==j) neighbors[i].add(j)
      function smooth(amount) {
        return mesh.points.map((p,i)=>{
          const adjacent=neighbors[i]
          const mean=[0,0,0]
          for(const j of adjacent) for(let k=0;k<3;k++) mean[k]+=mesh.points[j][k]/adjacent.size
          return V.lerp(p,mean,amount(p))
        })
      }
      mesh.points=smooth(p=>p[2]<-.19?.42:.29)
      mesh.points=mesh.points.map(([x,y,z])=>{
        const s=sign(x), solid=field.renderSurface(x,y,z).body
        const {t,dx,dz,offset,u,v,ramp}=solid.coords?.(x,y,z,true)??{}
        if(solid.finish==='glaive') {
          const taper=1-.95*fade(.24,0,t)
          // Restore the tooth crests after decimation without narrowing the spine.
          const tip=fade(-.86,-1.83,u)*fade(.19,.3,t)*fade(.81,.72,t)
          const tooth=.022*tip
          return [x-s*(dx*(1-taper)+tooth),y-.016*(1-taper)-.53*tooth+.059*(.74-ramp)*tip,z-dz*(1-taper)-tooth-.71*v*tip]
        }
        if((solid.finish==='inset' && solid.tag.startsWith('arm') && y<1.14) || solid.finish==='greave' || solid.finish==='cuff') {
          const peak=fade(.71,1,t)
          return [x-s*dx*.86*peak,y+.017*peak,z-dz*.79*peak]
        }
        if(solid.finish==='horn'||solid.finish==='cheek') {
          const taper=.97*Math.exp(-max(0,t)*12)
          return [x-s*dx*taper,y-dz*taper,z-.038*taper]
        }
        if(solid.finish==='pauldron') {
          const peak=fade(.69,1,t)*fade(.105,.176,abs(x)), point=fade(.04,.125,dx)
          return [x+s*(.022*point-dx*peak*.84),y+.021*peak-.021*point,z-.76*dz*peak]
        }
        if(solid.finish==='mask' && y<1.341) {
          const tip=fade(1.341,1.281,y)
          return [x*(1-.8*tip),y-.012*tip,z+.018*tip]
        }
        if(solid.finish==='wing') {
          const taper=.965*fade(.81,1,t)
          return [x-s*offset[0]*taper,y-offset[1]*taper,z-offset[2]*taper]
        }
        if(solid.finish==='claw') {
          const taper=fade(.48,1,t)*.73
          return [x-s*dx*taper,y-dz*taper-.005*taper,z+.018*taper]
        }
        return [x,y,z]
      })
      // Relax the transitions between the plates without rounding the teeth.
      for(let pass=0;pass<2;pass++) mesh.points=smooth(([x,y,z])=>
        y<.12 || (y>1.23 && y<1.3) ? .55 : .27)
      // A shared floor for the pads and a separate contact for each point.
      // Keep the top and bottom of each tapered claw apart on the plane.
      const toes=new Map()
      const toe=x=>sign(x)*(abs(x)<.21 ? 1 : abs(x)>.35 ? 3 : 2)
      for(const [x,y,z] of mesh.points) if(y<.05 && z>.17) {
        const k=toe(x)
        toes.set(k,min(toes.get(k)??Infinity,y))
      }
      if(toes.size!==6) throw new Error('Missing Glaivewing talon')
      mesh.points=mesh.points.map(([x,y,z])=>{
        if(y>.06) return [x,y,z]
        const depth=z>.17 ? toes.get(toe(x)) : .01
        return [x,max(0,y-depth*fade(.06,.022,y)),z]
      })
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.87,0],dist:4,pitch:.11,yaw:.4}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3
      pup.pose.head={rot:[2*sin(a),5*sin(a),cos(a)]}
      for(const s of [1,-1]) {
        const side=s>0?'L':'R'
        pup.pose['wing'+side]={rot:[3*sin(2*a),s*4*cos(a),s*6*sin(a*2)]}
        pup.pose['arm'+side]={rot:[2*s*cos(a),0,s*2*sin(a)]}
      }
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Keep the anchor tracks in the same order as the skin indices.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const joint=model.joints[i]
      return {...joint,parent:joint.parent===null?null:anchors.indexOf(joint.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    model.meshes[0].weights=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(model.joints.length!==8 || model.meshes[0].weights.some(row=>
      !row.length || row.some(([i,w])=>i<0 || i>=8 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Glaivewing skin')
    return model
  }
  return {id:'glaivewing',name:'Glaivewing',seed:97,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
