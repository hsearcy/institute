const {fade,mix,strokes}=require('./starter-finish')
const guardianEye=require('./guardian-eye')
const {abs,min,max,sign,sin,cos,hypot,atan2,PI}=Math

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
  if(size<.98*points.length) throw new Error('Disconnected Mothwick part ('+(size/points.length).toFixed(3)+')')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const {V}=K, resolution=.017
  const bounds={min:[-.86,-.04,-.56],max:[.86,1.32,.42]}
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.42,0])
    joint('head',[0,.60,.06],.14)
    joint('wingL',[.145,.50,-.08],.11)
    joint('wingR',[-.145,.50,-.08],.11)
    joint('tail',[0,.28,-.18],.11)
    joint('legL',[.115,.24,.02],.085)
    joint('legR',[-.115,.24,.02],.085)

    const coat={r:[1,2,3,4]}
    const ball=(tag,tone,p,r,grp)=>Object.assign(S.ball(p,r,coat,{tag,res:.02,...grp}),{tone})
    const sweep=(tag,tone,path,r,end,grp)=>Object.assign(S.tube(path,r,end,coat,{tag,res:.018,...grp}),{tone})

    function vane(tag,tone,rows,across=[1,0,0],kind='plume') {
      const start=rows[0].slice(0,3), tip=rows.at(-1).slice(0,3)
      const axis=V.norm(V.sub(tip,start)), normal=V.norm(V.cross(axis,across)), side=V.cross(normal,axis)
      const mid=V.lerp(start,tip,.5)
      const radius=max(...rows.map(r=>V.dist(r,mid)+max(r[3],r[4])))+.02
      const solid=ball(tag,tone,mid,radius)
      const stations=rows.map(r=>V.dot(V.sub(r,start),axis)), length=stations.at(-1)
      if(stations.some((v,i)=>i && v<=stations[i-1])) throw new Error('Reversed '+kind+' station')
      solid.kind=kind
      solid.axis=axis
      solid.tip=tip
      solid.sd=(x,y,z,paint=false)=>{
        const d=(x-start[0])*axis[0]+(y-start[1])*axis[1]+(z-start[2])*axis[2]
        const cap=max(-d,d-length)
        if(!paint && cap>.04) return cap
        let i=1
        while(i<stations.length-1 && d>stations[i]) i++
        const a=rows[i-1], b=rows[i], f=max(0,min(1,(d-stations[i-1])/(stations[i]-stations[i-1])))
        const dx=x-a[0]-f*(b[0]-a[0]), dy=y-a[1]-f*(b[1]-a[1]), dz=z-a[2]-f*(b[2]-a[2])
        const w=a[3]+f*(b[3]-a[3]), h=a[4]+f*(b[4]-a[4])
        const u=dx*side[0]+dy*side[1]+dz*side[2], v=dx*normal[0]+dy*normal[1]+dz*normal[2]
        if(paint) return {u,v,w,h,t:d/length,remaining:length-d}
        return max(cap,abs(u)+.35*w/h*abs(v)-w,abs(v)+.48*h/w*abs(u)-h)
      }
      return solid
    }

    // Custom double-sided velvet silk-moth wing SDF with exact (u, v) surface coordinates
    // for crisp painting of eyespots, veins, dots, and cream scalloped outer margins!
    function mothWing(tag,s,kind) {
      const isFore=kind==='forewing'
      // Wing root & swept plane basis (swept gracefully back ~22 deg)
      const root=isFore?[.13,.54,-.07]:[.12,.43,-.09]
      const spanLen=isFore?.68:.46
      const dirX=isFore?.89:.80, dirY=isFore?.40:-.50, dirZ=isFore?-.24:-.29
      const dLen=hypot(dirX,dirY,dirZ)
      const ax=[dirX/dLen,dirY/dLen,dirZ/dLen]
      // Across vector lies in the wing plane, perpendicular to span axis
      const upRef=isFore?[-.22,.92,.28]:[.38,.86,-.28]
      const normRaw=V.cross(ax,upRef)
      const nrm=V.norm(normRaw)
      const acr=V.cross(nrm,ax)

      const center=[s*(root[0]+ax[0]*spanLen*.52),root[1]+ax[1]*spanLen*.52,root[2]+ax[2]*spanLen*.52]
      const solid=ball(tag,kind,center,spanLen*.72)
      solid.wingKind=kind
      solid.coords=solid.sd=(X,Y,Z,paint=false)=>{
        const px=s*X-root[0], py=Y-root[1], pz=Z-root[2]
        // u in [0, 1] along wing span from root to tip; v across wing chord
        const u=(px*ax[0]+py*ax[1]+pz*ax[2])/spanLen
        const vRaw=(px*acr[0]+py*acr[1]+pz*acr[2])
        const wRaw=(px*nrm[0]+py*nrm[1]+pz*nrm[2])

        // Gently arch the wing surface so it looks organic & plush rather than a flat board
        const arch=isFore?.032*sin(min(1,max(0,u))*PI):-.02*sin(min(1,max(0,u))*PI)
        const dPlane=wRaw-arch

        // Upper & lower chord edges as smooth functions of normalized span u
        const uc=min(1,max(0,u))
        let topEdge, botEdge
        if(isFore) {
          // Broad graceful silk-moth forewing: high sweeping leading edge, scalloped rounded outer edge
          topEdge=.06+.21*sin(powClamped(uc,.72)*PI*.88)+.04*uc*(1-uc)
          botEdge=-(.07+.18*sin(powClamped(uc,.85)*PI*.94)+.02*sin(uc*PI*5))
          // Round the outer wing tip smoothly near u -> 1
          const tipPinch=fade(.82,1.0,uc)
          topEdge*=(1-.65*tipPinch)
          botEdge*=(1-.65*tipPinch)
        } else {
          // Hindwing with luna-moth teardrop contour & graceful swallowtail lobe!
          topEdge=.08+.12*sin(powClamped(uc,.75)*PI*.92)
          // Elongated outer-lower swallowtail lobe near u ~ 0.85..1.02
          const tailLobe=.115*Math.exp(-(((uc-.86)/.15)**2))
          botEdge=-(.06+.13*sin(powClamped(uc,.72)*PI*.95)+tailLobe)
          const tipPinch=fade(.88,1.02,uc)
          topEdge*=(1-.7*tipPinch)
          botEdge*=(1-.45*tipPinch)
        }

        const midV=(topEdge+botEdge)*.5
        const halfV=max(.015,(topEdge-botEdge)*.5)
        const vNorm=(vRaw-midV)/halfV

        // Radial outline distance in (u, v) wing plane
        const dU=max(-u*spanLen,(u-1.02)*spanLen)
        const dV=max(vRaw-topEdge,botEdge-vRaw)
        const edgeDist=max(dU,dV)

        // Gentle soft scalloped contour along the outer border
        const scallop=.007*sin(vNorm*PI*3.2)*fade(.58,.92,uc)
        const d2d=edgeDist-scallop

        if(paint) return {u:uc,v:vNorm,d2d,topEdge,botEdge,vRaw}

        // Wing thickness: thicker near root & leading edge, tapering cleanly toward margins
        const thick=.024-.007*uc+.006*fade(.4,1,vNorm)
        // Smooth rounded edge bevel so mesh stays clean and solid under tetrahedra meshing
        const outside=hypot(max(0,d2d),max(0,abs(dPlane)-thick))
        const inside=min(0,max(d2d,abs(dPlane)-thick))
        return outside+inside
      }
      return solid
    }
    const powClamped=(x,p)=>Math.pow(max(0,min(1,x)),p)

    const bodyGrp=S.grp(.03), headGrp=S.grp(.025), ruffGrp=S.grp(.028)

    // Plush plum-indigo silk moth torso, abdomen & cute segmented tail
    ball('body','plum',[0,.42,0],[.195,.215,.185],bodyGrp)
    ball('body','plum',[0,.30,-.03],[.185,.165,.18],bodyGrp)
    // Tapered curved moth abdomen / tail extending backward
    sweep('tail','plum',[[0,.31,-.10],[0,.265,-.23],[0,.245,-.335],[0,.265,-.385]],t=>.115-.078*t,0)
    // Solid brass/gold lantern hook & bail connecting tail tip cleanly to the glowing wicker lantern orb
    sweep('tail','wicker',[[0,.26,-.355],[0,.215,-.365],[0,.175,-.365]],.026,.024)
    ball('tail','lantern',[0,.115,-.365],[.088,.085,.088])
    // Subtle dark cap & base finial on lantern
    ball('tail','wicker',[0,.192,-.365],[.036,.02,.036])
    ball('tail','wicker',[0,.032,-.365],[.028,.018,.028])

    // Big adorable round plush plum-indigo head with cute tiny crown fur tuft
    ball('head','plum',[0,.735,.065],[.228,.196,.198],headGrp)
    ball('head','plum',[0,.675,.155],[.175,.122,.125],headGrp)
    // Cute fuzzy head crown tuft
    vane('head','plum',[[0,.91,.07,.045,.034],[.015,.965,.06,.038,.028],[.03,1.01,.045,.012,.011]],[0,0,1],'tuft')
    vane('head','plum',[[-.02,.905,.09,.036,.028],[-.045,.95,.08,.028,.024],[-.065,.985,.07,.011,.010]],[0,0,1],'tuft')

    // Thick fluffy cream-ivory neck ruff wrapping all the way around neck, dipping into cozy V on chest & upper back!
    const ruff=ball('body','ruff',[0,.545,.02],.32,ruffGrp)
    ruff.sd=(x,y,z)=>{
      const frontDip=-.085*fade(.08,.24,z)*fade(.18,0,abs(x))
      const backDip=-.055*fade(-.06,-.20,z)*fade(.16,0,abs(x))
      const v=y-(.548+frontDip+backDip)
      const rx=.228, rz=.208
      const ang=atan2(x,z)
      const fluff=.016*sin(ang*10)+.01*cos(ang*16+2.1)
      const r=hypot(x/rx,z/rz)-1
      return hypot(r*.21,v*.92)-.078-fluff
    }
    // Extra fluffy sculpted cream chest & back V-tufts
    vane('body','ruff',[[0,.55,.17,.085,.046],[0,.465,.235,.076,.042],[0,.385,.215,.016,.014]],[1,0,0],'tuft')
    vane('body','ruff',[[0,.58,-.12,.078,.044],[0,.48,-.19,.068,.038],[0,.39,-.18,.015,.014]],[1,0,0],'tuft')

    // Symmetric features (left & right)
    for(const s of [1,-1]) {
      const p=(x,y,z)=>[s*x,y,z]
      const wing=s>0?'wingL':'wingR', leg=s>0?'legL':'legR'
      const plume=(tag,tone,rows,across=[1,0,0],kind='plume')=>vane(tag,tone,
        rows.map(([x,...rest])=>[s*x,...rest]),p(...across),kind)

      // Fluffy cheek ruff tufts around the lower face
      ball('body','ruff',p(.145,.52,.135),[.092,.082,.084],ruffGrp)
      ball('body','ruff',p(.18,.535,.02),[.088,.078,.085],ruffGrp)
      ball('body','ruff',p(.12,.545,-.11),[.086,.082,.084],ruffGrp)

      // Big expressive convex orbital cheeks for Mothwick's large glossy golden eyes
      ball('head','plum',p(.108,.725,.215),[.078,.076,.056],headGrp)

      // Lush feathery golden-amber plumed antennae curving gracefully up and curling inward at top!
      const antPts=[
        p(.075,.89,.085),
        p(.145,.985,.075),
        p(.225,1.085,.055),
        p(.265,1.185,.038),
        p(.235,1.255,.035),
        p(.175,1.265,.045),
        p(.155,1.225,.055)
      ]
      sweep('head','antenna',antPts,t=>.022-.008*t,0)
      // Broad lush golden feather-plume vane sweeping along the mid-shaft of each antenna
      plume('head','antenna',[
        [.082,.90,.084,.026,.016],
        [.155,1.00,.072,.058,.020],
        [.235,1.11,.050,.064,.020],
        [.262,1.195,.038,.038,.016],
        [.235,1.245,.036,.012,.010]
      ],[0,0,1],'plume')
      // Soft overlapping feather tips along outer edge of the plume for rich silhouette
      for(let i=0;i<3;i++) {
        const f=.24+i*.22
        const bx=.08+f*.185, by=.91+f*.295, bz=.082-f*.042
        plume('head','antenna',[
          [bx,by,bz,.026,.016],
          [bx+.042,by+.035,bz-.005,.032,.016],
          [bx+.075,by+.062,bz-.01,.010,.009]
        ],[0,0,1],'plume')
      }

      // Four sweeping velvet moth wings (forewing + hindwing per side)
      mothWing(wing,s,'forewing')
      mothWing(wing,s,'hindwing')

      // Cute tiny plum-indigo front paws tucked softly against the chest
      sweep('body','plum',[p(.115,.41,.13),p(.095,.34,.195),p(.075,.285,.205)],.042,.030)
      // Cute plump stubby hind legs & soft moth feet
      ball(leg,'plum',p(.118,.26,.01),[.068,.082,.072])
      sweep(leg,'plum',[p(.118,.235,.015),p(.122,.145,.035),p(.115,.085,.042)],.048,.032)
    }

    const field=S.modelSource().field
    function sampleSurface([X,y,z],n) {
      const x=abs(X), s=sign(X)||1
      const solid=field.renderSurface(X,y,z).body
      const {tone}=solid
      const warp=B.n3(X*8,y*8,z*8)-.5
      const fuzz=B.n3(X*38,y*38,z*38)-.5
      let brush=strokes(B,x+.12*z+.02*warp,y,z)*.52
      let c=[84,60,100], roughness=.82, emission=[0,0,0]

      if(tone==='lantern') {
        // Warm glowing golden wicker lantern orb with bold dark woven bronze-wicker diamond lattice!
        const lx=X, ly=y-.115, lz=z+.365
        const ang=atan2(lx,lz)
        const lat=ly/.088
        const rib1=abs(sin(ang*3.5+lat*3.0))
        const rib2=abs(sin(ang*3.5-lat*3.0))
        const ribV=abs(sin(ang*4))
        const cage=max(fade(.28,.08,rib1),fade(.28,.08,rib2),fade(.22,.06,ribV),fade(.16,.04,abs(lat)))
        const innerGlow=1-cage*.88
        c=mix([68,36,14],[255,222,102],innerGlow)
        c=mix(c,[255,250,210],fade(.45,1,innerGlow)*fade(.75,0,abs(lat)))
        const em=innerGlow*1.05
        return {
          color:c.map(v=>min(1,max(0,v/255))**2.2),
          normal:n,roughness:.24+.55*cage,metallic:0,
          emission:[1.1*em,.72*em,.16*em]
        }
      }

      if(tone==='wicker') {
        c=mix([72,44,24],[158,108,52],.5+.4*n[1]+.2*fuzz)
        roughness=.55
      } else if(tone==='forewing'||tone==='hindwing') {
        const info=solid.coords(X,y,z,true)
        const {u,v,d2d}=info
        const isFore=tone==='forewing'

        // Deep emerald-teal base transitioning to midnight-teal outer field
        const midTeal=[24,72,82], emerald=[46,134,106], deepEdge=[24,42,58]
        const cream=[244,232,196], plumBorder=[56,38,70]
        c=mix(emerald,midTeal,fade(.25,.78,u))
        c=mix(c,deepEdge,fade(.72,.92,u)*.55)

        // Delicate radiating dark velvet wing veins
        const veinWave=abs(sin((v*4.8-u*1.1+.15*warp)*PI))
        const vein=fade(.12,.02,veinWave)*fade(.08,.22,u)*fade(.92,.72,u)
        c=mix(c,[16,38,44],vein*.62)

        // Thick plum-indigo plush leading edge along the top of the forewing
        if(isFore) {
          const lead=fade(.76,.94,v)*fade(.94,.1,u)
          c=mix(c,plumBorder,lead*.92)
        }

        // Cream-ivory scalloped outer wing border!
        const outerMargin=fade(-.068,-.042,d2d)*fade(.38,.65,u)
        const trimLine=fade(.014,.003,abs(d2d+.055))*fade(.42,.68,u)
        c=mix(c,cream,outerMargin)
        c=mix(c,[42,32,52],trimLine*.75)

        // Sub-marginal golden accent dots inside the midnight-teal band
        const dotBand=abs(d2d+.095)
        const dotWave=abs(sin(v*PI*4.5))
        const smallDot=fade(.022,.008,dotBand)*fade(.45,.12,dotWave)*fade(.48,.72,u)*fade(.78,.2,abs(v))
        c=mix(c,[238,186,82],smallDot*.85)

        // Iconic golden lantern-flame eyespot on each wing!
        const ex=isFore?.64:.58, ey=isFore?.22:-.08
        const rx=isFore?.155:.165, ry=isFore?.32:.34
        const du=(u-ex)/rx, dv=(v-ey)/ry
        // Slight flame teardrop distortion
        const er=hypot(du,dv*(1-.18*du))
        const darkRing=fade(1.12,.85,er)
        const goldRing=fade(.82,.52,er)
        const flameCore=fade(.48,.12,hypot(du-.15,dv+.08))
        c=mix(c,[34,24,42],darkRing)
        c=mix(c,[224,132,32],goldRing)
        c=mix(c,[255,236,138],flameCore)
        // Soft luminous lantern-flame glow on the eyespot cores!
        const spotGlow=flameCore*.52+goldRing*.12
        emission=[.88*spotGlow,.56*spotGlow,.12*spotGlow]
        roughness=.78
      } else if(tone==='plum') {
        // Soft plush plum-indigo silk moth fur
        c=mix([54,38,68],[112,84,134],fade(-.55,.75,n[1]+.24*fuzz+.15*warp))
        // Subtle segmented horizontal bands on the back of the abdomen/tail
        if(solid.tag==='tail' || (y<.42 && z<-.08)) {
          const band=abs(sin(y*34+z*22))
          c=mix(c,[36,24,48],fade(.22,.04,band)*.45)
        }
        // Cute face details on head front: big glossy golden eyes, tiny dark nose, cute 'w' smile!
        if(solid.tag==='head' && z>.14) {
          const ex=(x-.108)/.068, ey=(y-.725)/.070
          const eye=guardianEye(s*ex,ey,[198,108,16],[255,214,68],fade,mix,false)
          if(eye) return {...eye,normal:n,emission:eye.emission.map(v=>v*1.4)}
          // Soft dark lash rim around each eye
          const er=hypot(ex,ey)
          c=mix(c,[28,18,36],fade(1.22,.96,er)*.85)
          // Tiny cute nose dot + sweet happy 'w' smile curving UP at outer corners!
          const nose=hypot(X/.015,(y-.678)/.010)
          c=mix(c,[32,20,38],fade(1.2,.4,nose))
          const smileY=.648+.012*fade(0,.048,abs(abs(X)-.022))
          const smile=fade(.008,.002,abs(y-smileY))*fade(.058,.042,x)*fade(.672,.645,y)
          c=mix(c,[28,18,36],smile*.9)
          // Subtle warm cheek blush
          const blush=hypot((x-.152)/.042,(y-.672)/.028)
          c=mix(c,[168,94,138],fade(1.1,.2,blush)*.45)
        }
        // Subtle warm golden rim light near tail lantern
        const lanD=hypot(X,y-.115,z+.365)
        const bounce=fade(.17,.085,lanD)
        c=mix(c,[255,188,78],bounce*.38)
        emission=[.26*bounce,.15*bounce,.03*bounce]
        roughness=.86
      } else if(tone==='ruff') {
        // Fluffy plush cream-ivory neck ruff with warm beige shadow crevices
        const strand=.5+.5*cos(64*x+48*y+9*warp)
        c=mix([194,172,134],[252,244,218],fade(-.45,.75,n[1]+.2*strand+.18*fuzz))
        roughness=.9
      } else if(tone==='antenna') {
        // Feathery golden-amber plumed antennae with delicate dark barb grooves!
        const barb=abs(sin((y*52-x*24)*PI))
        c=mix([178,100,22],[255,214,92],fade(-.4,.75,n[1]+.25*fade(.88,1.24,y)+.18*fuzz))
        c=mix(c,[128,66,18],fade(.22,.04,barb)*.38)
        roughness=.68
      }

      const d=field.sdf(X,y,z)
      const occ=r=>fade(.92,.06,(field.sdf(X+r*n[0],y+r*n[1],z+r*n[2])-d)/r)
      const ao=(1-.20*occ(.024)-.16*occ(.068))*(.84+.16*fade(0,.04,y))
      const val=(.86+.09*n[1]+brush)*ao
      return {
        color:c.map(v=>min(1,max(0,v*val/255))**2.2),
        normal:n,roughness,metallic:0,emission
      }
    }

    let mesh
    if(options) {
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=field.sdf(x,y,z)
        return d<0?min(d,-.0002):max(d,.0002)
      },{bounds,resolution,method:'tetrahedra',maxCells:900000}))
      const reduced=K.procedural.geometry.simplifyQEM({points:raw.points,triangles:raw.faces},
        {target:options.targetTriangles??9000,minNormal:.18,maxPairs:6200000})
      if(reduced.status!=='ok') throw new Error('Mothwick simplification failed '+reduced.status)
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Mothwick',bounds,resolution,topology,fur:false})
      mesh.sampleSurface=sampleSurface
      const neighbors=mesh.points.map(()=>new Set())
      for(const f of mesh.faces) for(const i of f) for(const j of f) if(i!==j) neighbors[i].add(j)
      mesh.points=mesh.points.map((p,i)=>{
        const avg=[0,0,0]
        for(const j of neighbors[i]) for(let k=0;k<3;k++) avg[k]+=mesh.points[j][k]/neighbors[i].size
        return V.lerp(p,avg,.16)
      })
      mesh.points=mesh.points.map(([x,y,z])=>[x,max(0,y),z])
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.56,0],dist:3.3,pitch:.12,yaw:.35}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3
      pup.pose.head={rot:[2*sin(a),5*sin(a),3*cos(a)]}
      pup.pose.wingL={rot:[0,12*sin(a*2),4*cos(a*2)]}
      pup.pose.wingR={rot:[0,-12*sin(a*2),-4*cos(a*2)]}
      pup.pose.tail={rot:[6*sin(a),3*cos(a),0]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:3,pose}]})
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(model.joints.length!==7 || skin.some(row=>!row.length ||
      row.some(([i,w])=>i<0 || i>=7 || !Number.isFinite(w) || w<0) ||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Incomplete Mothwick skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'mothwick',name:'Mothwick',seed:83,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
