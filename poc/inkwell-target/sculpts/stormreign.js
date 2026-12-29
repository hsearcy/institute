const { fade, mix, strokes, finish } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, atan2, PI } = Math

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
  if(size<points.length*.99) throw new Error('Disconnected Stormreign part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,faces:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i])),closed:true}
}
module.exports = ({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[]
    function joint(name,pivot,radius) {
      const parent=name==='body'?undefined:'body'
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.64,0])
    joint('head',[0,1.367,.096],.18)
    joint('tail',[0,.641,-.111],.125)
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.296,1.151,0],.16)
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.131,.584,0],.158)

    const mat=kind=>({r:[1,2,3,4],kind})
    const ball=(tag,kind,p,r,g)=>S.ball(p,r,mat(kind),{tag,res:.019,...g})
    const sweep=(tag,kind,path,r,end,g)=>S.tube(path,r,end,mat(kind),{tag,res:.019,...g})
    const bevel=(a,b,k=.009)=>max(a,b,.7071*(a+b+k))
    // Signed distance to the blade outline, also used for the gauntlet relief.
    function profile(points) {
      const sides=points.map(([x,y],i)=>{
        const [u,v]=points[(i+1)%points.length], dx=u-x, dy=v-y
        return {x,y,dx,dy,len:dx*dx+dy*dy}
      })
      return (u,v)=>{
        let d=1,inside=false
        for(const {x,y,dx,dy,len} of sides) {
          const a=u-x,b=v-y,t=min(1,max(0,(a*dx+b*dy)/len))
          d=min(d,(a-t*dx)**2+(b-t*dy)**2)
          if((b>0)!==(b>dy)&&a<b*dx/dy) inside=!inside
        }
        return (inside?-1:1)*Math.sqrt(d)
      }
    }

    const torso=S.grp(.069)
    ball('body','fur',[0,.662,-.015],[.2,.153,.143],torso)
    ball('body','fur',[0,.823,.005],[.202,.264,.159],torso)
    ball('body','fur',[0,1.042,-.008],[.3,.218,.198],torso)
    sweep('body','fur',[[0,1.139,0],[0,1.404,.085]],.171,.132,torso)
    sweep('body','fur',[[0,1.267,.116],[0,1.166,.181],[0,1.066,.21],[0,.977,.185]],.104,.014,torso)
    for(const s of [1,-1]) {
      sweep('body','fur',[[s*.103,1.216,.121],[s*.09,1.124,.184],[s*.075,1.057,.195],[s*.046,1.004,.181]],.079,.01,torso)
      sweep('body','fur',[[s*.193,1.152,.098],[s*.152,1.098,.161],[s*.101,1.037,.183]],.064,.011,torso)
    }
    // Blend the tips separately so the broad torso blend preserves their edges.
    const bib=S.grp(.023)
    sweep('body','fur',[[0,1.16,.183],[0,1.087,.227],[0,1.02,.24],[0,.948,.213]],.071,.009,bib)
    for(const s of [1,-1])
      sweep('body','fur',[[s*.087,1.157,.167],[s*.073,1.095,.222],[s*.059,1.045,.239],[s*.044,.994,.222]],.058,.009,bib)
    const bank=S.grp(.026)
    ball('body','cloud',[0,1.254,-.144],[.212,.124,.127],bank)
    sweep('body','cloud',[[0,1.274,-.196],[0,1.188,-.222],[0,1.092,-.174]],.106,.016,bank)

    const skull=S.grp(.026)
    ball('head','face',[0,1.527,.096],[.192,.174,.167],skull)
    ball('head','face',[0,1.491,.166],[.168,.119,.114],skull)
    ball('head','chin',[0,1.398,.241],[.086,.058,.077])
    sweep('head','face',[[0,1.54,.242],[0,1.471,.305]],.049,.04)
    ball('head','nose',[0,1.47,.337],[.042,.026,.023])
    for(const s of [1,-1]) {
      const ear=S.grp(.019)
      sweep('head','ear',[[s*.127,1.614,.071],[s*.179,1.702,.052],[s*.208,1.78,.026]],.083,.028,ear)
      sweep('head','ear',[[s*.195,1.739,.039],[s*.222,1.82,.012],[s*.224,1.87,-.01]],.036,.008,ear)
      sweep('head','ear',[[s*.206,1.754,.039],[s*.253,1.828,.008]],.026,.006,ear)
      sweep('head','jaw',[[s*.089,1.458,.18],[s*.153,1.432,.135],[s*.188,1.35,.077]],.079,.006)
      sweep('head','face',[[s*.12,1.507,.133],[s*.172,1.518,.096],[s*.226,1.483,.023]],.065,.009)
      ball('head','muzzle',[s*.042,1.442,.279],[.059,.044,.066])
      sweep('head','brow',[[s*.029,1.547,.262],[s*.088,1.584,.238],[s*.136,1.603,.187],[s*.163,1.649,.132]],.023,.007)

      // Leave a channel for the throat between the two rolling cloud banks.
      const clouds=S.grp(.022)
      for(const [x,y,z,r] of [[.161,1.268,-.141,.116],[.266,1.283,-.093,.092],
        [.328,1.251,.003,.08],[.277,1.24,.09,.089],[.208,1.177,.162,.084]])
        ball('body','cloud',[s*x,y,z],r,clouds)
      sweep('body','cloud',[[s*.284,1.226,.012],[s*.376,1.219,.004],[s*.414,1.244,-.018],[s*.442,1.312,-.043]],.073,.008,clouds)
      sweep('body','cloud',[[s*.239,1.263,-.082],[s*.311,1.35,-.104],[s*.335,1.412,-.128],[s*.376,1.432,-.136]],.068,.008,clouds)
      for(const [x,y,z,r] of [[.204,1.174,.228,.064],[.16,1.255,-.236,-.075],[.291,1.251,.152,.051]]) {
        const curl=[]
        for(let i=0;i<=14;i++) {
          const a=1.1+i*.46, radius=abs(r)*(1-i*.061)
          curl.push([s*(x+radius*cos(a)),y+radius*sin(a),z+r*i*.02])
        }
        sweep('body','curl',curl,.031,.016)
      }
    }

    const bolt=profile([[.014,.09],[-.05,.009],[-.008,.009],[-.039,-.086],[.052,.02],[.011,.02],[.054,.09]])
    function bracer(x,y,z) {
      const u=x-.468+.067*(y-.763), v=y-.763, w=z-.077
      const h=.898*v-.44*w, f=.898*w+.44*v
      const a=.8*u-.6*f, b=.6*u+.8*f
      const edge=min(h+.112-.21*abs(a),.098-h+.079*fade(.087,0,abs(a))*fade(0,.065,b))
      const d=bolt(a,h-.012)
      const width=.094+.12*h+.013*fade(.036,.016,edge)+.017*fade(.008,-.004,d)*fade(.03,.06,b)
      return {d,edge,b,sd:bevel(hypot(u,f)-width,-edge,.013)}
    }
    function boot(x,y,z) {
      const u=x-.265+.22*(y-.2), h=y-.21,w=z+.024
      const v=.932*h+.362*w, f=.932*w-.362*h
      const edge=min(.098-v,v+.078)
      return {edge,sd:bevel(hypot(u,f)-.091-.014*fade(.036,.015,edge),-edge,.012)}
    }
    function knee(x,y,z) {
      const u=x-.235-.24*(z-.14),v=y-.348
      const edge=.093-.76*abs(u)-.69*abs(v)
      return {edge,sd:bevel(max(-edge,abs(u)-.076),abs(z-.147+.25*abs(u))-.042-.32*edge,.014)}
    }

    for(const s of [1,-1]) {
      const side=s>0?'L':'R',arm='arm'+side,leg='leg'+side
      const upper=S.grp(.027)
      ball(arm,'arm',[s*.295,1.132,-.005],[.124,.13,.137],upper)
      sweep(arm,'arm',[[s*.326,1.102,.002],[s*.438,.893,.003]],.103,.079,upper)
      ball(arm,'arm',[s*.356,1.018,.053],[.087,.116,.078],upper)
      sweep(arm,'arm',[[s*.433,.912,.004],[s*.476,.64,.145]],.078,.063,upper)
      ball(arm,'cuff',[s*.47,.762,.08],.25).sd=(x,y,z)=>bracer(s*x,y,z).sd
      ball(arm,'paw',[s*.477,.593,.173],[.088,.089,.081])
      sweep(arm,'paw',[[s*.429,.597,.196],[s*.39,.546,.234],[s*.411,.502,.249]],.043,.024)
      for(let i=-1;i<=1;i++) {
        const x=.489+i*.047,z=.212-.023*i
        sweep(arm,'paw',[[s*x,.552,z],[s*(x-.01),.486+.01*i,z+.014],[s*(x-.042),.47+.01*i,z]],.033,.025)
        ball(arm,'stud',[s*(x+.012),.538,z+.028],[.02,.023,.018])
        sweep(arm,'claw',[[s*(x-.033),.474+i*.009,z],[s*(x-.084),.434+i*.01,z-.016]],.022,.006)
      }
      const thigh=S.grp(.041)
      sweep(leg,'leg',[[s*.137,.606,-.028],[s*.222,.382,.073]],.132,.099,thigh)
      ball(leg,'leg',[s*.195,.494,.043],[.126,.165,.133],thigh)
      sweep(leg,'paw',[[s*.222,.365,.069],[s*.273,.142,-.054],[s*.287,.069,.023]],.097,.075)
      ball(leg,'boot',[s*.26,.209,-.024],.2).sd=(x,y,z)=>boot(s*x,y,z).sd
      ball(leg,'knee',[s*.232,.348,.141],.163).sd=(x,y,z)=>knee(s*x,y,z).sd
      ball(leg,'paw',[s*.289,.061,.07],[.116,.084,.146])
      for(let i=-1;i<=1;i++) {
        const x=.308+i*.073, z=.204-.03*abs(i)-.018*i
        sweep(leg,'paw',[[s*(x-.02),.06,.084],[s*x,.046,z]],.056,.049)
        sweep(leg,'claw',[[s*x,.048,z+.017],[s*(x+.011),.012,z+.089]],.026,.006)
      }
    }

    sweep('tail','stem',[[0,.642,-.093],[.012,.495,-.227],[.057,.386,-.331],[.144,.312,-.443],
      [.251,.29,-.537],[.361,.312,-.594],[.461,.36,-.656]],.062,.078)
    const outline=profile([[.414,.32],[.619,.421],[.57,.58],[.665,.524],[.721,.746],
      [.535,.98],[.634,1.231],[.913,1.439],[.789,1.216],[.753,1.037],[.919,.811],
      [.827,.596],[.864,.507],[.779,.409],[.866,.366],[.651,.292],[.492,.267]])
    function blade(x,y,z) {
      const u=.8*x-.6*(z+.31),v=.6*x+.8*(z+.31)
      const edge=-outline(u,y),depth=.035-.019*fade(1.22,1.44,y)
      return {edge,u,sd:bevel(-edge,abs(v)-depth-.41*edge,.017)}
    }
    ball('tail','blade',[.54,.881,-.73],.715).sd=(x,y,z)=>blade(x,y,z).sd

    // Tilt the lid more sharply than the iris. The fur dips around the cornea.
    function orbit(x,y) {
      const u=abs(x)-.081, v=y-1.525
      return max(hypot(u/.049,(v-.36*u)/.032),(v-.49*u+.017)/.032)
    }
    function depth(x,y,z) {
      if(z<.18||y<1.41||y>1.64) return 0
      const r=orbit(x,y)
      return fade(.18,.238,z)*(.013*fade(1.12,0,r)-.006*fade(.57,0,abs(r-1.04)))
    }
    let mesh,field
    if(options) {
      field=S.modelSource().field
      const bounds={min:[-.63,-.045,-.962],max:[.846,1.913,.433]}, resolution=.016
      const raw=connectedSurface(K.model.fromSdf((x,y,z)=>{
        const d=max(field.sdf(x,y,z),-y)
        return d<0?min(-.00014,d):max(.00014,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:1500000}))
      const target=options.targetTriangles??15000
      const {points,triangles,status}=K.procedural.geometry.simplifyQEM(
        {points:raw.points,triangles:raw.faces},{target,minNormal:.18,maxPairs:8000000})
      if(status!=='ok'||triangles.length!==target) throw new Error('Stormreign reduction failed: '+status)
      const topology=connectedSurface({points,faces:triangles})
      const edges=new Map()
      for(const f of triangles) for(let i=0;i<3;i++) {
        const a=f[i], b=f[(i+1)%3], key=min(a,b)*points.length+max(a,b)
        edges.set(key,(edges.get(key)||0)+1)
      }
      if(topology.faces.length!==target||points.length-edges.size+target!==2||[...edges.values()].some(n=>n!==2))
        throw new Error('Invalid Stormreign mesh topology')
      mesh=K.model.fromSculpt(S,{name:'Stormreign',fur:false,bounds,resolution,topology})
      finish(mesh,field,sampleSurface,depth)
    }

    function sampleSurface([X,y,z],n,ao) {
      const x=abs(X), {material:{kind}}=field.surfaceAt(X,y,z-depth(X,y,z))
      const brush=strokes(B,x+.23*z+.033*sin(9*y),y-.46*x,z+.24*y)
      const h=y+.042*brush
      const light=fade(-.92,.82,n[1]+.21*n[2]+brush)
      const ramp=(a,b)=>mix(a,b,light)
      const amber=ramp([148,63,21],[238,148,48]), cream=ramp([175,119,75],[252,232,191])
      const dark=ramp([27,22,24],[64,50,48]), ink=[38,23,25]
      const gold=ramp([159,87,20],[255,206,79])
      let c=amber, metallic=0,roughness=.74,emission=[0,0,0], shade=1
      function trim(edge) {
        metallic=.49
        roughness=.31
        c=mix(dark,ink,fade(.01,.002,abs(edge-.026)))
        c=mix(c,gold,fade(.025,.018,edge))
        c=mix(c,[255,237,149],fade(.006,.001,abs(edge-.011)))
      }
      if(kind==='fur') {
        const a=atan2(x,-z), t=h+.122*min(1,a*.64)+.018*sin(4*a)-.02*fade(1.31,1.8,a)
        const stripe=min(abs(t-.89),abs(t-1.018),abs(t-1.144))
        const band=.031*fade(2.61,.18,a)-stripe
        const spine=.096*fade(.713,.933,h)-a
        c=mix(c,dark,max(fade(-.009,.009,band)*fade(2.44,1.94,a),fade(-.04,.04,spine)*fade(.67,.83,h)))
        const width=.117+.103*fade(.82,1.082,h)-.069*fade(.715,.518,h)+.011*sin(49*y)+.07*brush
          -.146*fade(1.14,1.37,h)
        const feather=.026+.054*fade(1.1,1.29,h)
        const ivory=fade(-feather,feather,width-x)*fade(.015,.096,z)
        c=mix(c,cream,ivory)
        const locks=fade(.93,1.06,h-.6*x)*fade(1.32,1.16,h)*ivory
        shade+=locks*(.045*cos(98*x-32*y+brush*3)+.24*brush)
      }
      if(kind==='leg'||kind==='arm') {
        const arm=kind==='arm'
        const a=atan2(z-(arm?0:.054),x-(arm?.324:.18))
        const line=h+.048*abs(a-.15)-.027*fade(.38,.85,abs(a))
        const stripe=arm?min(abs(line-1.164+.023*abs(a-.38)),abs(line-1.023)):min(abs(line-.574),abs(line-.476))
        const band=.024*fade(2.03,.28,abs(a))-stripe
        c=mix(c,dark,fade(-.009,.009,band)*fade(1.99,1.53,abs(a)))
        if(arm) {
          const inner=min(z-.041,.335+.47*(1.095-h)-x,1.082-.51*abs(x-.31)-h)
          c=mix(c,cream,fade(-.022,.021,inner))
          c=mix(c,dark,fade(.827,.779,h))
        }
      }
      if(kind==='cloud'||kind==='curl') {
        c=cream
        if(kind==='curl') shade=1.06
        if(kind==='cloud'&&z<-.247&&x<.117) {
          const arc=hypot(X+.014,y-1.267)-.046-.012*atan2(y-1.267,X+.014)
          shade*=1-.25*fade(.014,.002,abs(arc))
        }
        const [cx,cy,cz,r]=z<0?[.16,1.255,-.19,.075]:x>.26?[.291,1.251,.113,.051]:[.204,1.174,.19,.064]
        if((z-cz)*cz>0) {
          const a=atan2(y-cy,x-cx)
          const d=hypot(y-cy,x-cx)/r-.13*(1.1-a)
          shade*=1-.43*fade(.2,0,min(abs(d-.56),abs(d+.26)))*fade(1.21,.69,hypot(y-cy,x-cx)/r)
        }
      }
      if(kind==='paw'||kind==='stem') c=dark
      if(kind==='stem') c=mix(dark,gold,fade(.252,.406,X-.032*sin(62*y+8*z)+.06*brush))
      if(kind==='paw'&&y<.35) {
        const band=abs(z-.089+2.6*(x-.29)**2)
        const strap=fade(.021,.012,band)*fade(.04,.076,y)*fade(.208,.154,y)
        c=mix(c,gold,strap)
        metallic=.47*strap
        roughness-=.42*strap
        shade*=1-.41*fade(.12,.172,z)*fade(.009,.002,abs(abs(x-.308)-.036))
      }
      if(kind==='paw'&&y>.4) {
        const band=fade(.014,.006,abs(y-.568+.28*(x-.48)))
        c=mix(c,gold,band)
        metallic=.47*band
        roughness-=.42*band
        const finger=x-.489+.22*(.551-y)
        shade*=1-.5*fade(.546,.512,y)*fade(.19,.222,z)*fade(.009,.002,abs(abs(finger)-.024))
      }
      if(kind==='stud') trim(0)
      if(kind==='claw') {c=ink;roughness=.32}
      if(kind==='boot') trim(boot(x,y,z).edge)
      if(kind==='knee') {
        trim(knee(x,y,z).edge)
        shade*=1+.28*fade(.15,.169,z)*fade(.31,.341,y-.63*abs(x-.238))
      }
      if(kind==='cuff') {
        const {d,edge,b}=bracer(x,y,z)
        trim(edge)
        const relief=fade(.034,.059,b)*fade(.004,-.003,d)
        c=mix(c,ink,fade(.034,.059,b)*fade(.009,.003,d))
        c=mix(c,[255,207,66],relief)
        emission=[.14*relief,.065*relief,.004*relief]
        const rail=abs(.8*(x-.468)-.6*(z-.077+.46*(y-.763)))
        c=mix(c,gold,fade(.012,.032,b)*fade(.012,.005,abs(rail-.076-.085*(y-.76))))
      }
      if(kind==='blade') {
        const {edge,u}=blade(X,y,z)
        const ridge=y<.8?.803+.36*(y-.8):y<1.014?.803-.77*(y-.8):
          y<1.218?.638+.34*(y-1.014):.707+.93*(y-1.218)
        const facet=fade(-.009,.009,(u-ridge)*(1-2*fade(.791,.81,y)*fade(1.023,1.005,y)))
        c=mix([255,206,70],[204,126,23],facet)
        c=mix(c,[255,235,143],max(fade(.022,.01,edge),fade(.011,.003,abs(u-ridge))))
        roughness=.31
        metallic=.46
        emission=[.05,.022,.001]
      }
      if(kind==='ear') {
        const u=x-.155-.47*(y-1.659)
        const hollow=fade(.042,.027,abs(u)+.32*(h-1.658))*fade(.05,.077,z)
        c=mix(c,mix([151,66,49],[239,174,121],fade(.078,.15,z)),hollow)
        c=mix(c,dark,fade(1.701,1.738,h-.18*(x-.144)-.009*sin(144*x)))
      }
      if(kind==='chin'||kind==='muzzle') {
        const lip=abs(y-1.416-.009*fade(0,.038,x)+.006*fade(.036,.064,x))
        const mouth=max(fade(.008,.002,lip)*fade(.075,.06,x),fade(.008,.002,x)*fade(1.412,1.424,y))
        c=mix(cream,ink,mouth*fade(.296,.316,z))
      }
      if(kind==='nose') c=mix([59,27,24],[115,53,35],fade(1.47,1.485,y))
      if(kind==='brow') c=gold
      if(kind==='face'||kind==='jaw') {
        const crest=min(x,abs(x-.052+.36*(y-1.642)))
        const temples=abs(h-1.532+.69*(x-.12))
        c=mix(c,dark,fade(-.007,.007,.021*fade(1.585,1.677,h)-crest)*fade(1.57,1.62,h))
        c=mix(c,cream,fade(1.487,1.457,h-.067*x)*fade(.057,.112,z))
        c=mix(c,dark,fade(.03,.012,temples)*fade(.102,.13,x))
        const spark=abs(x-.144)+.67*abs(y-1.477-.34*(x-.144))
        const mark=fade(.026,.015,spark)*fade(.148,.185,z)
        c=mix(c,[121,224,255],mark)
        emission=[mark*(.04+.54*fade(.022,.003,spark)),.56*mark,mark]
        const rim=orbit(x,y)
        if(rim<1.67&&z>.18) {
          const u=x-.077,v=y-1.525
          const r=hypot(u/.034,v/.032)
          const iris=fade(1.09,.91,r)*fade(.45,.61,r)
          const eye=fade(1.02,.86,rim)
          const glint=max(fade(.011,.005,hypot(Math.sign(X)*u+.009,v-.007)),
            fade(.007,.002,hypot(Math.sign(X)*u-.013,v+.014)))
          let enamel=mix([255,219,69],[175,65,11],fade(-.02,.018,v))
          enamel=mix(enamel,[24,13,22],fade(.61,.45,r))
          enamel=mix(enamel,cream,fade(.91,1.09,r))
          c=mix(c,[75,33,18],fade(1.67,1.11,rim)*.66)
          c=mix(c,ink,fade(1.31,1.13,rim))
          c=mix(c,mix(enamel,[255,255,255],glint),eye)
          roughness+=eye*(.26-roughness)
          emission=emission.map((a,i)=>a+eye*(iris*[.21,.085,.002][i]+.73*glint))
        }
      }
      shade*=ao*(.77+.42*brush)
      return {color:c.map(a=>min(1,a*shade/255)**2.2),normal:n,metallic,roughness,emission}
    }

    S.bake()
    const W=B.finish({cam:{target:[0,.9,0],dist:4.2,pitch:.11,yaw:.37}})
    for(const name in parts) parts[name].ids=tags[name]
    const duration=3.6
    function pose(t,dt,pup) {
      const a=t*2*PI/duration, rise=.015*sin(a)+.003*sin(2*a-.35)
      const sway=.011*sin(a-.62)
      pup.pose.body={pos:[sway,rise,0]}
      for(const side of ['L','R']) pup.pose['leg'+side]={pos:[-sway,-rise,0]}
      pup.pose.head={rot:[1.9*sin(a-.6),3.4*cos(a),.9*sin(a)]}
      pup.pose.tail={rot:[4*sin(a+.7),15*sin(a),4*cos(a)]}
      pup.pose.armL={rot:[-3.5+3*sin(a-.8),-4,2.5+1.9*sin(a)]}
      pup.pose.armR={rot:[-7+2*cos(a),6,-2.5-1.9*sin(a)]}
    }
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    const names=['body','head','tail','armL','armR','legL','legR']
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    if(anchors.includes(-1)||!model.animations[0]?.frames.length) throw new Error('Incomplete Stormreign rig')
    model.joints=anchors.map((i,j)=>({...model.joints[i],parent:j===0?null:0}))
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,8)
    if(mesh.points.some(([,y],i)=>y<.08&&!mesh.partTags[i].startsWith('leg')))
      throw new Error('Stormreign limb clearance')
    const soles=new Set()
    for(const [i,[x,y]] of mesh.points.entries()) if(y===0) {
      const leg=x>0?'legL':'legR'
      if(mesh.partTags[i]!==leg) throw new Error('Invalid boot tag')
      soles.add(leg)
      skin[i]=[[names.indexOf(leg),1]]
    }
    if(soles.size!==2||model.joints.length!==7||skin.some(row=>!row.length||
      row.some(([i,w])=>!names[i]||w<0||!Number.isFinite(w))||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-5)) throw new Error('Invalid Stormreign skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'stormreign',name:'Stormreign',seed:149,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
