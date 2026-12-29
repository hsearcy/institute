const { fade, mix, strokes, finish } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI } = Math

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
  if(size<points.length*.99) throw new Error('Disconnected Miragedon part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const coat={r:[1,2,3,4]}, res=.029
    const ball=(tag,p,r,k=.03)=>S.ball(p,r,coat,{tag,k,res})
    const sweep=(tag,p,r,end,k=.02)=>S.tube(p,r,end,coat,{tag,k,res})
    const parts={}, weightZones=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.61,0])
    joint('head',[0,1.292,.452],'body',.227)
    joint('tail',[0,.537,-.49],'body',.209)
    for(const s of [1,-1]) joint(s>0?'earL':'earR',[s*.21,1.442,.48],'head',.116)
    for(const s of [1,-1]) joint(s>0?'legFL':'legFR',[s*.236,.775,.235],'body',.18)
    for(const s of [1,-1]) joint(s>0?'legBL':'legBR',[s*.184,.563,-.312],'body',.195)

    ball('body',[0,.59,-.053],[.313,.274,.552],.055)
    ball('body',[0,.691,.236],[.327,.354,.342],.098)
    sweep('body',[[0,.704,.269],[0,.847,.374],[0,1.057,.415],[0,1.331,.458]],
      t=>.304-.11*t-.033*sin(PI*t),0,.098)
    ball('head',[0,1.485,.525],[.246,.216,.252],.071)
    ball('head',[0,1.423,.657],[.228,.139,.205],.052)
    sweep('head',[[0,1.491,.651],[0,1.405,.888]],.134,.092,.051)
    ball('head',[0,1.391,.838],[.156,.092,.146],.034)
    ball('head',[0,1.323,.768],[.193,.084,.202],.026)
    ball('head',[0,1.315,.871],[.138,.071,.097],.028)

    const claws=[], horns=[], guards=[], scales=[]
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', ear='ear'+side, front='legF'+side, back='legB'+side
      ball('head',[s*.131,1.495,.666],[.096,.085,.109],.029)
      ball('head',[s*.166,1.565,.611],[.076,.058,.104],.025)
      ball('head',[s*.179,1.402,.617],[.077,.093,.148],.03)
      sweep('head',[[s*.057,1.492,.785],[s*.107,1.551,.76],[s*.174,1.596,.707],
        [s*.215,1.629,.636],[s*.237,1.679,.575]],.042,.012,.02)
      horns.push(sweep('head',[[s*.144,1.595,.501],[s*.203,1.673,.41],[s*.258,1.716,.323],
        [s*.273,1.752,.277],[s*.259,1.806,.239],[s*.244,1.88,.207]],
        t=>.009+.068*(1-t**1.45),0,.025))
      for(const [h,x,y,z] of [[1.516,.316,1.615,.365],[1.441,.335,1.47,.34],
        [1.388,.3,1.347,.359],[1.338,.251,1.278,.42]]) {
        sweep(ear,[[s*.165,h,.55],[s*(x-.081),h,.481],[s*x,y,z]],t=>.009+.066*(1-t*t),0,.013)
      }

      ball('body',[s*.232,.778,.02],[.093,.122,.166],.055)
      ball(front,[s*.298,.76,.219],[.16,.182,.175],.042)
      sweep(front,[[s*.29,.734,.237],[s*.352,.633,.174],[s*.403,.462,.132]],.128,.096,.048)
      sweep(front,[[s*.404,.47,.131],[s*.408,.348,.223],[s*.348,.134,.34]],.117,.095,.028)
      ball(front,[s*.402,.362,.216],[.122,.144,.126],.029)
      for(let i=0;i<3;i++) {
        guards.push(sweep(front,[[s*(.4-.017*i),.349-.067*i,.269+.05*i],
          [s*(.487-.018*i),.37-.069*i,.24+.055*i],[s*(.583-.02*i),.56-.083*i,.079+.037*i]],.07,.009,.008))
      }
      sweep(back,[[s*.148,.541,-.343],[s*.244,.474,-.31],[s*.292,.335,-.202]],.176,.124,.048)
      ball(back,[s*.22,.519,-.336],[.185,.196,.184],.037)
      ball(back,[s*.198,.431,-.183],[.099,.089,.121],.056)
      guards.push(sweep(back,[[s*.347,.196,-.377],[s*.395,.215,-.409],
        [s*.439,.297,-.465]],.066,.009,.012))
      sweep(back,[[s*.294,.334,-.199],[s*.31,.209,-.397],[s*.303,.102,-.394]],.108,.078,.028)
      for(const [tag,x,z,angle] of [[front,.344,.366,.086],[back,.305,-.378,.29]]) {
        ball(tag,[s*x,.076,z],[.112,.086,.111],.03)
        for(const i of [-1.5,-.5,.5,1.5]) {
          const a=angle+.638*i, l=.257-.039*abs(i)
          const toe=(d,h)=>[s*(x+d*sin(a)),h,z+d*cos(a)]
          sweep(tag,[toe(.034,.061),toe(.116,.053),toe(l-.057,.046)],.045,.034,.009)
          claws.push(sweep(tag,[toe(l-.069,.046),toe(l-.035,.041),toe(l,.012)],.031,.009,.006))
        }
      }
      for(const [tag,x,y,z] of [[front,.298,.76,.219],[back,.222,.517,-.328]]) {
        for(const [a,h,r] of [[.14,.078,.057],[.78,.058,.049],[-.45,.066,.045],
          [.31,-.01,.055],[-.28,-.025,.044],[.74,-.033,.032],[.17,-.085,.034]]) {
          const d=(tag===front?.15:.171)-h*h*2.7
          scales.push(ball(tag,[s*(x+d*cos(a)),y+h,z+d*sin(a)],[.42*r,.92*r,1.16*r],.016))
        }
      }
    }

    // Sweep the club out beyond the right haunch, then hook it up and forward.
    const coil=[[0,.542,-.34],[0,.492,-.551]]
    for(let i=1;i<=26;i++) {
      const t=i/26, a=t*3.35
      coil.push([-.331*(1-cos(a)),.492-.185*sin(PI*t)+.086*t**4,-.551-.383*sin(a)-.246*t])
    }
    const tail=sweep('tail',coil,t=>.166-.099*t+.013*sin(PI*t),0,.059)
    ball('tail',coil.at(-1),[.085,.108,.099],.03)

    // Shingled shields wrap over the nape and saddle. The outer corners turn down.
    const plates=[]
    function shield(tag,y,z,ny,nz,w,l,bend) {
      const plate=S.box([0,y,z],[w+.02,l+bend,l+bend],coat,{tag,k:.024,res})
      plate.sd=(X,Y,Z)=>{
        const u=abs(X)/w, v=((Y-y)*nz-(Z-z)*ny)/l
        const top=(Y-y)*ny+(Z-z)*nz+bend*u*u
        const rim=max(u-.96,abs(v+.29*u)-.87,.72*u+.56*abs(v+.2*u)-.94)
        return max(l*rim,abs(top+.035+.018*v)-.071)+.007*(u+abs(v))-.007
      }
      plates.push(plate)
    }
    for(const [y,z,w] of [[1.487,.287,.205],[1.37,.267,.204],[1.255,.239,.195],
      [1.142,.212,.188],[1.035,.173,.178]]) shield(y>1.3?'head':'body',y,z,.23,-.973,w,.091,.105)
    for(const [y,z,w] of [[.995,.067,.337],[.915,-.075,.312],[.846,-.207,.28],
      [.774,-.366,.241],[.708,-.49,.177]]) shield('body',y,z,.913,-.408,w,.126,.113)

    const V=K.V
    // Lay each tail scute across the local tangent, with its rear edge lifted.
    for(let i=3;i<=24;i+=3) {
      const p=coil[i], tangent=V.norm(V.sub(coil[i+1],coil[i-1]))
      const side=V.norm(V.cross(tangent,[0,1,0])), up=V.cross(side,tangent)
      const r=.167-.099*i/27+.013*sin(PI*i/27)
      const cap=S.box(V.mad(p,up,r*.88),[r,r,r],coat,{tag:'tail',k:.01,res})
      cap.sd=(x,y,z)=>{
        const q=[x-p[0],y-p[1],z-p[2]]
        const u=abs(V.dot(side,q)), v=V.dot(tangent,q)
        return max(u-.674*r,abs(v+.43*u)-.074,abs(V.dot(up,q)-.9*r+.52*u-.19*v)-.04)
      }
      plates.push(cap)
    }
    const bare=S.modelSource().field.sdf, jewels=[]
    // Hexagonal crystal with a narrow foot, bevels and a long six facet termination.
    function spire(tag,base,tip,w) {
      const n=V.norm(V.sub(tip,base)), length=V.dist(tip,base)
      const v=V.norm(V.cross(n,[1,0,0])), u=V.cross(v,n)
      const p=V.mad(base,n,length*.5), span=length*.5+w+.02
      const gem=S.box(p,[span,span,span],coat,{tag,k:.013,res})
      function local(x,y,z,paint) {
        const a=x-base[0], b=y-base[1], c=z-base[2]
        const t=(a*n[0]+b*n[1]+c*n[2])/length
        const r=a*u[0]+b*u[1]+c*u[2], s=a*v[0]+b*v[1]+c*v[2]
        const flat=max(abs(r),abs(r)*.5+abs(s)*.866)
        const bevel=max(abs(s),abs(s)*.5+abs(r)*.866)
        const radius=w*min(.69+.64*t,2.05*(1-t))
        const d=max(-t*length,max(flat,bevel*.912)-radius)-.004
        return paint?{r,s,t,d,w,radius}:d
      }
      gem.sd=(x,y,z)=>local(x,y,z,false)
      jewels.push({p,span,local})
    }
    function mount(tag,origin,axis,w,length) {
      const n=V.norm(axis)
      let p=origin
      for(let i=0;i<10;i++) p=V.mad(p,n,-bare(...p))
      spire(tag,V.mad(p,n,-.038),V.mad(p,n,length),w)
    }
    mount('head',[0,1.57,.555],[0,1,-.34],.045,.084)
    mount('head',[0,1.562,.671],[0,.93,.55],.035,.068)
    mount('head',[0,1.519,.742],[0,.72,.82],.021,.034)
    for(const [y,z,w,len] of [[1.512,.39,.064,.169],[1.359,.36,.055,.141],
      [1.219,.34,.044,.118],[1.095,.311,.037,.091]])
      mount(y>1.3?'head':'body',[0,y,z],[0,.32,-1],w,len)
    for(const [y,z,w,l] of [[.882,.099,.088,.384],[.798,-.09,.066,.24],[.726,-.239,.044,.15],[.641,-.374,.033,.089],[.57,-.496,.026,.069]])
      mount('body',[0,y,z],[0,.796,-.604],w,l)
    for(const s of [1,-1]) for(const [y,z,w,l] of [[.852,.099,.067,.29],[.79,-.061,.054,.193],[.706,-.207,.039,.134]])
      mount('body',[s*.177,y,z],[s*.57,.68,-.46],w,l)
    for(let i=3;i<=21;i+=3) {
      const tangent=V.norm(V.sub(coil[i+1],coil[i-1])), w=.036-.00067*i
      const up=V.cross(V.cross(tangent,[0,1,0]),tangent)
      mount('tail',coil[i],V.mad(up,tangent,.39),w,1.63*w)
    }
    for(const [x,y,z,w] of [[-.688,.835,-.491,.076],[-.823,.696,-.594,.053],[-.523,.691,-.6,.041],
      [-.69,.776,-.849,.052],[-.735,.49,-.498,.042]])
      spire('tail',coil.at(-1),[x,y,z],w)

    const base=S.modelSource().field
    function ventral(x,y,z) {
      const throat=fade(.31,.45,z)
      const seam=cos(PI*18*(throat*(y-.42*x)+(1-throat)*(z-.23*x)))
      const bib=max(fade(.55,.51,y-.27*z+.59*x),fade(.306,.35,z-1.24*x)*fade(1.376,1.206,y))
      return {bib,seam}
    }
    const field={sdf(X,y,z) {
      const d=base.sdf(X,y,z), x=abs(X)
      if(x>.254 || z<-.38 || y<.246 || y>1.29) return d
      const {bib,seam}=ventral(x,y,z)
      const mask=bib*fade(.254,.19,x)*fade(-.38,-.25,z)*fade(.246,.348,y)*fade(1.29,1.204,y)
      return d+.007*mask*(fade(.03,.98,seam)-.61)
    }}
    const nostril=(x,y)=>hypot((abs(x)-.055)/.013,(y-1.411-.74*(abs(x)-.055))/.014)
    function eye(x,y,z) {
      const u=(Math.atan2(abs(x)-.131,z-.666)-.601)/.895
      const v=(y-1.503)/.052-.42*u
      const edge=max(hypot(u,v)-1,v-.526+.355*u*u,(z-.798)*44)
      return {u,v,edge}
    }
    function depth(x,y,z) {
      if(z>.909) return -.016*fade(.909,.948,z)*fade(1.65,.19,nostril(x,y))
      if(y<1.403 || y>1.632 || z<.605) return 0
      const {edge}=eye(x,y,z)
      return (.013*fade(.04,-.84,edge)-.01*fade(.52,0,abs(edge)))*fade(.605,.654,z)
    }
    let mesh
    if(options) {
      const bounds={min:[-.853,-.034,-1.191],max:[.6,1.942,1.037]}, resolution=.0191
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(.008-y,field.sdf(x,y,z))
        return d<0?min(-.0002,d):max(.0002,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:950000}))
      const target=options.targetTriangles??15000
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.32,maxPairs:5500000})
      if(status!=='ok' || triangles.length!==target) throw new Error('Miragedon reduction failed: '+status)
      // Each directed edge must occur once with a matching reverse edge.
      const edges=new Set()
      for(const face of triangles) for(let i=0;i<3;i++)
        edges.add(face[i]*points.length+face[(i+1)%3])
      if(edges.size!==3*target || triangles.some(f=>f.some((a,i)=>
        !edges.has(f[(i+1)%3]*points.length+a)))) throw new Error('Open or nonmanifold Miragedon')
      mesh=K.model.fromSculpt(S,{name:'Miragedon',fur:false,bounds,resolution,
        topology:{points,faces:triangles,closed:true}})
      finish(mesh,field,sampleSurface,depth)
    }

    const cream=[245,232,204], ink=[68,34,22], rust=[165,80,41]
    function sampleSurface(p,n,ao) {
      const [X,y,z]=p, x=abs(X), tag=mesh.tagAt(p)
      const wash=B.n3(X*9,y*9,z*7)-.5
      const brush=strokes(B,x+.015*wash,y+.4*z,z+.3*x)
      const h=y+.011*brush+.006*wash
      let c=mix([187,107,49],[223,159,68],fade(-.84,.54,n[1]+.12*wash))
      let roughness=.7, emission=[0,0,0]
      function paint(light=1) {
        return {color:c.map(v=>min(1,max(0,v*light/255))**2.2),normal:n,metallic:0,roughness,emission}
      }
      let gem
      for(const {p:q,span,local} of jewels) {
        if(abs(y-q[1])>span || abs(X-q[0])>span || abs(z-q[2])>span) continue
        const g=local(X,y,z,true)
        if(g.d<(gem?.d??.007)) gem=g
      }
      if(gem) {
        const {r,s,t,d,radius}=gem
        const facet=.31+.29*fade(-.004,.004,r)+.22*fade(-.004,.004,s)+.15*fade(-.003,.003,abs(s)-abs(r)*.577)
        const shoulder=fade(.464,.535,t)
        const ridge=min(abs(abs(s)-.577*abs(r)),abs(r))
        const glint=max(fade(.006,.001,abs(ridge)),fade(.053,.009,abs(t-.507)))
        const shade=facet*.74+.36*shoulder+.17*brush
        c=mix([0,66,76],[63,224,232],shade)
        c=mix(c,[213,255,250],.52*glint*fade(.004,.022,radius))
        c=mix(c,[12,71,72],fade(.001,.007,d))
        const glow=fade(.006,-.005,d)
        emission=[.01*glow,.063*glow*shade,.064*glow*shade]
        roughness=.23
        return paint(.85*ao)
      }
      const spots=B.n3(x*26,y*28,z*26)
      c=mix(c,[161,79,33],.31*fade(.65,.79,spots))
      c=mix(c,[255,225,157],.38*fade(.296,.155,spots))
      const stone=mix([101,65,40],[185,143,93],fade(-.8,.86,n[1]+.31*wash))
      if(tag==='tail') {
        const t=tail.along(X,y,z)
        const stripe=cos(PI*(t*19+.256+.126*wash+.19*brush))
        c=mix(c,rust,.91*fade(.36,.61,stripe))
        c=mix(c,cream,fade(-.53,-.64,n[1])*fade(.88,.56,t))
        c=mix(c,stone,fade(.879,.983,t))
      } else if(tag==='head' && z>.546) {
        const {u,v,edge}=eye(X,y,z)
        c=mix(c,[136,52,23],.91*fade(.72,.03,edge)*fade(.588,.67,z))
        c=mix(c,[255,217,130],.73*fade(.34,.059,abs(v-1.22+.29*u*u))*fade(1.2,.77,abs(u)))
        if(edge<.16 && z>.613) {
          const socket=c, lid=fade(.142,.008,edge)
          const gaze=u+.21-.21*max(0,u+.05)
          const iris=hypot(gaze/.713,(v+.104)/.903)
          const pupil=hypot(gaze/(.234-.066*abs(v)),(v+.087)/.724)
          c=mix([5,51,50],[42,181,158],fade(.26,-.59,v))
          c=mix(c,[165,253,212],fade(.48,.88,iris)*fade(-.09,-.72,v))
          c=mix(c,[16,63,53],fade(.85,1,iris))
          c=mix(c,[246,219,164],fade(1,1.08,iris))
          c=mix(c,[16,19,21],fade(1.06,.9,pupil))
          c=mix(c,[42,21,14],fade(-.123,.001,edge+.075*fade(-.4,.23,v)))
          const du=Math.sign(X)*gaze
          const flash=max(fade(.205,.125,hypot(du+.215,v-.049)),fade(.14,.065,hypot(du-.235,v+.457)))
          c=mix(c,[255,255,255],flash)
          const sheen=.063*fade(.91,.69,iris)*fade(.8,1,pupil)
          emission=[.32*flash,.32*flash+sheen,.32*flash+.82*sheen]
          c=mix(socket,c,lid)
          roughness=.7-.46*lid
          return paint()
        }
        const q=x+.52*(.984-z)
        const lip=1.348-.012*sin(19*q)+.037*fade(.175,.34,q)-.006*fade(.36,.399,q)
        c=mix(c,cream,fade(lip+.004,lip-.012,h)*fade(.538,.605,z))
        c=mix(c,ink,fade(.411,.339,q)*fade(.009,.002,abs(y-lip)))
        const pit=nostril(x,y)
        c=mix(c,ink,fade(1.25,.51,pit)*fade(.912,.957,z))
        const stripe=h-1.406-.21*(.75-z)-.005*sin(52*z)
        c=mix(c,rust,.79*fade(.03,.013,abs(stripe))*fade(.143,.223,x)*fade(.74,.635,z))
        for(const [a,b,r] of [[.179,1.395,.01],[.204,1.407,.012],[.225,1.38,.01],[.222,1.391,.007]])
          c=mix(c,[255,227,157],.89*fade(1.25,.68,hypot(x-a,y-b)/r))
      } else if(tag.startsWith('ear')) {
        c=mix(stone,[239,175,99],fade(.366,.514,z))
      } else if(tag==='body' || tag==='head') {
        const {bib,seam}=ventral(x,h,z)
        const reach=fade(.516,.69,h-.32*z+.14*x)*fade(.21,.13,z)
        const wave=z+.23*x+.021*sin(28*h)+.023*wash+.03*brush
        c=mix(c,rust,.93*reach*fade(.21,.522,cos(PI*(wave*16-.3))))
        c=mix(c,mix(cream,[190,143,90],.33*fade(-.42,.93,seam)),bib)
        c=mix(c,[112,70,40],.59*bib*fade(.905,.998,seam))
      } else {
        if(tag.startsWith('legB')) {
          const stripe=cos(PI*21*(h-.056*sin(17*z)+.018*wash))
          const taper=fade(-.145,-.29,z)*fade(.298,.424,y)*fade(.66,.56,y)
          c=mix(c,rust,.91*taper*fade(.82-.74*taper,.99-.43*taper,stripe))
        }
        for(const scale of scales) {
          const d=scale.sd(...p)
          c=mix(c,ink,.73*fade(.014,.002,d))
          c=mix(c,mix(rust,[227,127,68],fade(-.55,.68,n[1])),fade(.005,-.003,d))
        }
        if(y<.58) for(const g of guards) {
          const d=g.sd(...p)
          c=mix(c,ink,.84*fade(.019,.005,d))
          c=mix(c,stone,fade(.009,.001,d))
        }
        if(y<.115) for(const claw of claws) {
          const d=claw.sd(...p)
          c=mix(c,ink,fade(.013,.006,d))
          c=mix(c,mix([79,49,36],[177,133,94],fade(-.7,1,n[1])),fade(.007,.001,d))
        }
      }
      if(y>1.503) for(const horn of horns) {
        const t=horn.along(...p), ring=cos(PI*(13*t+.13*wash))
        const color=mix(stone,[239,191,127],.22*fade(.01,.936,t))
        c=mix(c,mix(color,ink,.43*fade(.64,.993,ring)),fade(.012,.001,horn.sd(...p)))
      }
      if((tag==='tail' || y>.48) && z<.52) for(const plate of plates) {
        const d=plate.sd(...p)
        c=mix(c,ink,.89*fade(.017,.003,d))
        const cap=mix(stone,rust,.77*fade(.89,1.013,y)*fade(.159,.123,x))
        c=mix(c,cap,fade(.008,-.001,d))
      }
      return paint(ao*(.802-.04*n[1]+.36*brush+.085*wash))
    }

    S.bake()
    const world=B.finish({cam:{target:[0,.94,-.08],dist:5,pitch:.12,yaw:.63}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*2*PI/3.6
      pup.pose.head={rot:[1.4*sin(a),1.9*sin(a),.45*sin(2*a)]}
      pup.pose.tail={rot:[1.3*sin(a),3*sin(a),1.1*sin(2*a)]}
      pup.pose.earL={rot:[0,0,4*(.5+.5*sin(a))**16]}
      pup.pose.earR={rot:[0,0,-4*(.5+.5*sin(a-.43))**16]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const clips=[{name:'Idle',duration:3.6,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Strip cell bones and use the same anchor order for parents, keys and skin.
    const order=Object.keys(parts)
    const anchors=order.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.some(i=>i<0)) throw new Error('Missing Miragedon joint')
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[order.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    model.meshes[0].weights=skin
    if(model.joints.length!==9 || skin.some(row=>!row.length ||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6 ||
      row.some(([i,w])=>i<0 || i>=9 || !Number.isFinite(w) || w<0)))
      throw new Error('Incomplete Miragedon skin')
    return model
  }
  return {id:'miragedon',name:'Miragedon',seed:47,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
