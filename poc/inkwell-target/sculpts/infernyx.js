const {fade,mix} = require('../sculpt-finish')
const {abs,min,max,hypot,sin,cos,sign,PI} = Math
const dot = ([a,b,c],x,y,z) => a*x+b*y+c*z
const forward=[0,0,1], up=[0,1,0], side=[1,0,0]
const bounds={min:[-.56,-.059,-1.385],max:[.56,1.76,1.06]}

// Discard isolated tetrahedra at sharp ends before reducing the surface.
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
  const torso=points.findIndex(([x,y,z])=>abs(x)<.25 && y>.6 && y<.96 && abs(z)<.25)
  if(torso<0) throw new Error('Missing Infernyx torso')
  const main=root(torso)
  const kept=[]
  const index=points.map((p,i)=>root(i)===main ? kept.push(p)-1 : -1)
  if(kept.length<points.length*.99) throw new Error('Detached Infernyx part')
  return {points:kept,triangles:faces.filter(f=>index[f[0]]>=0).map(f=>f.map(i=>index[i]))}
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={}, weightZones=[], solids=[], tips=[]
    function joint(name,pivot,parent,radius) {
      parts[name]={pivot,parent,slices:1}
      if(parent) weightZones.push({a:parent,b:name,center:pivot,radius})
    }
    joint('body',[0,.74,0])
    joint('head',[0,1.12,.48],'body',.29)
    joint('tail',[0,.776,-.516],'body',.19)
    for(const s of [1,-1]) joint(s>0?'earL':'earR',[s*.146,1.27,.56],'head',.108)
    for(const s of [1,-1]) joint(s>0?'legFL':'legFR',[s*.217,.721,.323],'body',.285)
    for(const s of [1,-1]) joint(s>0?'legBL':'legBR',[s*.194,.686,-.327],'body',.27)

    const coat={r:[1,2,3,4]}
    function add(shape,kind,local) {
      solids.push({shape,kind,local})
      return shape
    }
    const ball=(tag,p,r,kind='coat',g)=>add(S.ball(p,r,coat,{tag,g,k:.054,res:.036}),kind)
    const tube=(tag,path,r,end,kind='coat',g)=>add(S.tube(path,r,end,coat,{tag,g,k:.04,res:.034}),kind)

    // A folded lock of fur or stone. The bend offsets the broad section
    // from the root-to-tip line. Paint follows the same ridge on both faces.
    function lock(tag,kind,a,b,normal,width,depth,bend=[0,0,0]) {
      const axis=K.V.sub(b,a), len=hypot(...axis), v=K.V.norm(axis)
      const u=K.V.norm(K.V.cross(v,normal)), w=K.V.cross(u,v)
      const du=dot(u,...bend), dw=dot(w,...bend)
      const radius=hypot(.5*len,width+abs(du),depth+abs(dw))
      function sample(X,Y,Z,paint) {
        const x=X-a[0], y=Y-a[1], z=Z-a[2]
        const t=dot(v,x,y,z)/len, arch=max(0,min(2.1*t,1.91*(1-t)))
        const across=(dot(u,x,y,z)-arch*du)/width, h=(dot(w,x,y,z)-arch*dw)/depth
        const r=min(.56+1.31*t,1.08-.28*t,1.69*(1-t))
        if(paint) return {t,across,h,r}
        return max(-t*len,(t-1)*len,(abs(across)-r)*width,
          (max(h,-1.24*h)+.58*abs(across)-r)*depth)
      }
      const shape=S.ball(mix(a,b,.5),radius,coat,{tag,res:.039})
      shape.sd=sample
      add(shape,kind,p=>sample(...p,true))
    }

    // A high breastbone and a tucked waist between the shoulder and hip.
    const trunk=ball('body',[0,.716,.128],[.248,.254,.413]).g
    ball('body',[0,.745,-.153],[.194,.162,.365],'coat',trunk)
    ball('body',[0,.721,-.36],[.228,.204,.238],'coat',trunk)
    ball('body',[0,.729,.351],[.265,.309,.237],'coat',trunk)
    tube('body',[[0,.78,.35],[0,.961,.387],[0,1.183,.465]],.248,.206,'wine',trunk)
    ball('body',[0,1.103,.321],[.288,.269,.283],'wine')
    lock('body','wine',[0,.912,.504],[0,.372,.477],forward,.202,.12,[0,0,.03])
    lock('body','cream',[0,1.02,.53],[0,.533,.583],forward,.153,.123,[0,0,.043])
    lock('body','cream',[0,1.08,.596],[0,.741,.678],forward,.099,.071,[0,0,.026])
    lock('body','red',[0,1.237,.323],[0,.929,-.052],[0,1,-1],.142,.117,[0,.053,-.072])
    lock('body','red',[0,1.332,.398],[0,1.217,-.086],up,.136,.108,[0,.036,0])
    lock('body','gold',[0,1.352,.461],[0,1.526,.035],up,.092,.077,[0,-.036,0])

    // The muzzle has two lip pads, a shorter lower jaw and a bevelled nose.
    const skull=ball('head',[0,1.204,.581],[.214,.201,.205],'face').g
    ball('head',[0,1.141,.736],[.112,.085,.139],'face',skull)
    ball('head',[0,1.019,.771],[.086,.048,.091],'chin')
    ball('head',[0,1.053,.79],[.096,.049,.099],'lip')
    const nose=ball('head',[0,1.112,.89],[.053,.037,.037],'nose')
    nose.sd=(X,y,z)=>max(abs(X)-.049-.44*(y-1.112),abs(y-1.112)-.034,
      abs(z-.89)+.31*abs(X)+.33*abs(y-1.112)-.043)
    lock('head','fire',[0,1.214,.73],[0,1.702,.302],[0,1,1],.084,.096,[0,.053,.055])
    lock('head','light',[0,1.166,.777],[0,1.545,.593],[0,1,1],.056,.052,[0,.018,.043])

    for(const s of [1,-1]) {
      const suffix=s>0?'L':'R', ear='ear'+suffix, front='legF'+suffix, back='legB'+suffix
      const mirror=([x,y,z])=>[s*x,y,z]
      const blade=(tag,kind,a,b,n,w,d,bend)=>lock(tag,kind,mirror(a),mirror(b),mirror(n),w,d,bend&&mirror(bend))
      const mane=(kind,a,b,w,d,bend)=>blade('body',kind,a,b,[1,.1,.23],w,d,bend)
      const mass=(tag,p,r,kind,g)=>ball(tag,mirror(p),r,kind,g)
      const sweep=(tag,path,r,end,kind,g)=>tube(tag,path.map(mirror),r,end,kind,g)

      mass('head',[.051,1.092,.819],[.066,.056,.072],'muzzle')
      sweep('head',[[.061,1.069,.859],[.065,1.014,.87],[.063,.961,.849]],.027,.008,'ivory')
      blade('head','cream',[.097,1.118,.702],[.211,.929,.626],[.5,0,1],.079,.069,[.021,0,.024])
      blade('head','cream',[.098,1.12,.722],[.345,1.035,.403],[.58,.18,1],.079,.071,[.023,.024,.026])
      blade('head','cream',[.107,1.152,.72],[.339,1.285,.412],[.6,.24,1],.066,.064,[.03,-.022,.025])
      blade('head','red',[.087,1.143,.741],[.248,1.217,.58],[.5,.1,1],.038,.048,[.021,-.012,.021])
      blade('head','brow',[.023,1.165,.785],[.218,1.389,.532],[.56,.34,1],.068,.066,[.005,.009,.035])
      blade('head','gold',[.031,1.182,.813],[.16,1.343,.666],[.56,.34,1],.036,.039,[.01,.004,.029])
      blade(ear,'ear',[.117,1.236,.569],[.226,1.638,.369],[.52,.42,1],.08,.074,[.029,0,.024])
      blade('head','ember',[.045,1.241,.703],[.124,1.571,.469],[.7,.43,1],.049,.062,[.033,-.018,.021])
      blade('head','fire',[.052,1.295,.642],[.134,1.62,.155],[.54,1,.7],.077,.085,[.021,.046,.029])
      blade('head','gold',[.088,1.264,.485],[.325,1.508,.159],[.65,1,0],.084,.076,[.038,-.014,0])

      // Alternating long and short tiers leave shadow pockets under each fan.
      mane('wine',[.132,.986,.426],[.478,.789,.055],.13,.117,[.04,.051,0])
      mane('red',[.141,1.136,.432],[.458,1.13,-.054],.12,.117,[.054,-.043,0])
      mane('red',[.116,1.263,.457],[.405,1.386,.018],.124,.115,[.049,.017,0])
      mane('wine',[.083,1.301,.398],[.228,1.484,-.071],.099,.103,[.024,-.033,0])
      mane('gold',[.134,1.237,.303],[.34,1.265,-.062],.081,.076,[.052,-.036,0])
      mane('red',[.128,1.118,.286],[.279,1.006,-.123],.118,.116,[.064,-.018,0])
      mane('wine',[.182,1.186,.409],[.412,1.217,.136],.081,.098,[.05,.034,0])
      blade('body','red',[.108,1.026,.492],[.27,.631,.438],[.69,0,1],.109,.117,[.047,.012,.046])
      blade('body','cream',[.102,1.044,.561],[.204,.734,.587],[.43,0,1],.084,.084,[.026,0,.054])
      blade('body','cream',[.151,1.024,.501],[.356,.925,.306],[.74,0,1],.088,.082,[.026,-.031,.04])

      const shoulder=mass(front,[.213,.719,.343],[.146,.224,.165]).g
      mass(front,[.242,.645,.372],[.127,.159,.136],'coat',shoulder)
      sweep(front,[[.239,.64,.323],[.267,.487,.305],[.302,.233,.468]],.121,.078,'coat',shoulder)
      const hip=mass(back,[.175,.615,-.328],[.166,.245,.201]).g
      mass(back,[.19,.555,-.262],[.131,.147,.136],'coat',hip)
      sweep(back,[[.187,.538,-.275],[.222,.409,-.456],[.236,.333,-.535]],.12,.078,'coat',hip)
      sweep(back,[[.236,.368,-.53],[.24,.186,-.49],[.24,.107,-.44]],.082,.068,'rock')
      for(let i=0;i<2;i++) {
        blade(front,'cream',[.262,.438-i*.064,.311],[.356,.679-i*.115,.053-i*.014],side,.07,.067,[.021,-.024,0])
        blade(back,'cream',[.201,.483-i*.083,-.417],[.271,.698-i*.14,-.701-i*.014],side,.074,.063,[0,-.038,0])
      }

      // Broad vambraces with a raised centre keel, side wings and ankle plates.
      sweep(front,[[.27,.431,.348],[.302,.249,.469],[.307,.128,.509]],.122,.083,'rock')
      blade(front,'vent',[.306,.161,.598],[.269,.574,.405],[.12,.38,1],.104,.084,[0,.015,.032])
      blade(front,'rock',[.307,.204,.501],[.488,.525,.198],side,.107,.081,[.028,0,0])
      blade(front,'rock',[.282,.261,.425],[.401,.649,.238],[1,.1,.43],.098,.083,[.028,0,.018])
      blade(front,'rock',[.259,.204,.482],[.136,.493,.323],[-1,0,.3],.093,.069)
      blade(front,'rock',[.303,.204,.509],[.472,.508,.469],[.6,.14,1],.066,.069,[.018,0,.026])
      blade(front,'rock',[.27,.227,.522],[.181,.477,.486],[-.5,.14,1],.059,.062,[-.009,0,.029])
      blade(back,'rock',[.239,.139,-.434],[.309,.486,-.682],side,.094,.082,[.013,0,0])
      blade(back,'rock',[.232,.132,-.403],[.267,.365,-.456],forward,.071,.067)
      for(const [tag,x,z,k] of [[front,.306,.544,1],[back,.24,-.406,.85]]) {
        mass(tag,[x,.087,z],[.143*k,.114*k,.151*k],'rock')
        blade(tag,'rock',[x,.212,z-.036],[x,.102,z+.134*k],[0,1,1],.099*k,.063)
        for(const i of [-1,0,1]) {
          const tx=x+i*.087*k, tz=z+(.102-.021*abs(i))*k
          mass(tag,[tx,.061,tz],[.051*k,.084,.082*k],'toe')
          const nail=mass(tag,[tx,.042,tz+.078*k],.114,'claw')
          nail.sd=(X,y,Z)=>{
            const t=(Z-tz)/k, u=abs(s*X-tx-i*.065*t)/k
            return max(.024-t,u-min(.039,.39*(.157-t)),y+.79*u-.112+.61*max(0,t-.046),-.017-y,t-.156)
          }
        }
      }
      tail(s,mirror,sweep,blade)
    }

    function tail(s,mirror,sweep,blade) {
      // Stagger the two stems in depth to keep the fork visible in profile.
      const dz=s*.164-.058, dy=s*.022
      const path=[[.012,.757,-.479],[.027,.743,-.602],[.086,.743,-.701+dz*.4],[.14,.767,-.798+dz*.74],
        [.192,.833,-.883+dz],[.224,.919,-.905+dz],[.218,1.015,-.864+dz],[.186,1.13,-.807+dz]]
      sweep('tail',path,.053,.045,'stem')
      const sections=[
        [.218,.979,-.878,.049,.051],[.19,1.106,-.793,.092,.082],
        [.202,1.236,-.731,.122,.115],[.244,1.379,-.811,.134,.129],
        [.29,1.481,-.906,.091,.106],[.334,1.591,-.983,.048,.068],[.317,1.695,-.946,0,0]
      ]
      function section(X,Y,Z,paint) {
        const y=Y-dy
        let i=1
        while(i<sections.length-1 && sections[i][1]<y) i++
        const [a,b,c,d,e]=sections[i-1], [f,g,h,j,k]=sections[i]
        const t=(y-b)/(g-b)
        const x=s*X-a-(f-a)*t, z=Z-dz-c-(h-c)*t
        const w=d+(j-d)*t, r=e+(k-e)*t
        if(paint) return {t:(y-.98)/.7,across:x/max(w,.024),h:z/max(r,.024)}
        return max(.979-y,y-1.695,abs(x)-w,abs(z)-r,abs(x)*.78+abs(z)*.74-.807*(r+w)*.82)
      }
      tips.push({s,dy,dz,end:sections.at(-1)})
      const flame=S.ball(mirror([.257,1.33+dy,-.876+dz]),.407,coat,{tag:'tail',res:.035})
      flame.sd=section
      add(flame,'plume',p=>section(...p,true))
      const flick=(kind,a,b,n,w,d,bend)=>{
        const offset=([x,y,z])=>[x,y+dy,z+dz]
        blade('tail',kind,offset(a),offset(b),n,w,d,bend)
      }
      flick('ember',[.221,1.076,-.832],[.427,1.485,-.874],side,.089,.073,[.035,0,.059])
      flick('ember',[.163,1.102,-.817],[.135,1.579,-.838],forward,.062,.073,[-.051,0,.052])
      flick('ember',[.222,1.126,-.803],[.285,1.455,-1.097],[0,.3,-1],.095,.067,[0,.036,.014])
      flick('ember',[.206,1.164,-.738],[.245,1.548,-.738],side,.066,.07,[.025,0,.089])
      flick('fire',[.243,1.121,-.788],[.352,1.58,-.966],side,.077,.081,[.076,0,.005])
      flick('fire',[.193,1.089,-.826],[.247,1.49,-.997],[0,0,-1],.071,.069,[-.024,0,-.047])
    }

    // Bolt-shaped black markings taper as they wrap down the ribcage and thighs.
    const stripes=[
      [[.453,.936],[.411,.84],[.32,.78],[.33,.749],[.232,.64]],
      [[.547,.811],[.475,.722],[.402,.692],[.424,.669],[.311,.531]],
      [[.18,.997],[.127,.895],[.059,.86],[.081,.83],[-.012,.716]],
      [[.004,.975],[-.048,.87],[-.116,.82],[-.097,.79],[-.161,.664]],
      [[-.169,.964],[-.219,.878],[-.304,.828],[-.286,.802],[-.396,.74]],
      [[-.527,.664],[-.418,.682],[-.335,.642],[-.289,.683],[-.23,.544]],
      [[-.494,.535],[-.392,.552],[-.353,.508],[-.31,.54],[-.282,.423]]
    ]
    function tiger(y,z) {
      let edge=1
      for(const line of stripes) {
        for(let i=1;i<line.length;i++) {
          const [a,b]=line[i-1], [c,d]=line[i]
          const u=c-a, v=d-b, t=min(1,max(0,((z-a)*u+(y-b)*v)/(u*u+v*v)))
          const width=.036*min(1,(i-1+t)*.85+.34,(5-i-t)*.86)
          edge=min(edge,hypot(z-a-t*u,y-b-t*v)-width)
        }
      }
      return fade(.004,-.004,edge)
    }

    function sampleSurface([X,y,z],n) {
      const x=abs(X)
      let first=Infinity, second=Infinity, owner
      for(const part of solids) {
        const {bc,br,sd}=part.shape
        if((X-bc[0])**2+(y-bc[1])**2+(z-bc[2])**2>(br+.063)**2) continue
        const d=sd(X,y,z)
        if(d<first) {second=first; first=d; owner=part}
        else if(d<second) second=d
      }
      const {kind,local}=owner
      const warp=B.n3(x*9,y*7,z*8)-.5
      const u=x+.048*sin(y*9+z*4)+.014*warp
      const grain=B.n3(u*95,y*18,z*72)-.5
      const stroke=B.n3(27*u,9*y,23*z)-.5
      const seam=fade(.041,.002,second-first)
      let light=.91+.087*n[1]+.187*stroke+.08*grain+.127*warp-.195*seam
      let c, emission=[0,0,0], roughness=.77, metallic=0
      function heat(value,strength) {
        const t=min(1,max(0,value))
        c=mix([146,22,18],[252,69,14],fade(.02,.46,t))
        c=mix(c,[255,170,17],fade(.36,.72,t))
        c=mix(c,[255,251,145],fade(.68,1,t))
        emission=[strength*t**1.48,strength*.73*t**3,strength*.21*t**5]
        light=.94+.1*stroke+.08*n[1]-.11*seam
        roughness=.49
      }
      if(local) {
        const {t,across,h,r=1}=local([X,y,z])
        const a=abs(across), ridge=fade(.14,.009,a), edge=fade(.66,.99,a/max(.16,r))
        const streak=B.n3(across*9+warp,t*2,z*7)-.5
        light+=.124*ridge+.134*streak+.095*sign(X*across)-.141*edge-.16*seam
        if(kind==='fire'||kind==='light'||kind==='ember'||kind==='plume') {
          const wave=sin(12*t+across*5)
          const centre=kind==='plume'?min(abs(across+.21*wave),abs(h-.2*wave)):abs(across+.12*wave)
          let temp=.91-.52*centre+.08*streak+.07*sin(8*across+t*5)
          if(kind==='light') temp+=.062
          if(z>0) temp-=.29*fade(.46,1,t)+.14*fade(.64,.96,a)
          if(kind==='ember') temp-=.49+.14*fade(.4,.9,t)
          if(kind==='plume') temp-=.64*fade(.38,.03,t)+.66*fade(.62,1,t)
          heat(temp,.47)
          light+=ridge*.09-.12*edge
        } else if(kind==='cream'||kind==='gold') {
          c=mix([145,81,46],kind==='gold'?[255,173,49]:[238,193,141],fade(-.23,.72,.55*h+.59*t))
          c=mix(c,[255,243,196],.17*ridge+.11*fade(.41,.73,t))
          if(kind==='gold' && z>.65) {
            const line=fade(.77,.32,a+.22*t)
            c=mix([132,27,25],[255,206,119],line)
          }
        } else if(kind==='wine'||kind==='red'||kind==='brow') {
          c=mix([78,13,25],kind==='red'?[188,39,34]:[139,27,32],fade(-.32,.83,.52*h+.72*t))
          c=mix(c,[253,96,42],.2*ridge+.11*fade(.65,.92,t))
        } else {
          c=mix([19,14,24],[69,54,67],fade(-.34,1,.54*h+.58*t))
          roughness=.41
          metallic=.25
          c=mix(c,[152,115,112],.24*ridge+.13*edge)
          if(kind==='ear') {
            const inner=fade(.42,.83,h)*fade(.59,.38,a)*fade(.68,.46,t)
            c=mix(c,[150,75,50],inner)
          }
          if(kind==='vent') {
            const rim=abs(across-.34*sign(X)*sin(t*PI))/.289+abs(t-.346)/.242
            if(rim<1.13) heat(1-.48*rim,1)
          }
        }
      } else if(kind==='claw') {
        const tx=abs(x-(z>0?.306:.24))/(z>0?1:.85)
        heat(.868-.52*abs(tx-.092*Math.round(tx/.092))/.044-.25*fade(.052,.098,y),.68)
      } else if(kind==='rock'||kind==='toe'||kind==='stem') {
        c=mix([22,15,24],[61,47,56],fade(-.68,.95,n[1]+.26*stroke))
        if(kind==='stem') {
          const streak=fade(.68,.98,sin(32*y+8*x+5*z))*.27
          c=mix(c,[201,43,20],max(streak,fade(.835,1.114,y+.057*stroke)))
        }
        roughness=.49
        metallic=.13
      } else if(kind==='chin'||kind==='ivory') {
        c=kind==='ivory'?[255,242,205]:[211,159,111]
        roughness=.5
      } else if(kind==='lip'||kind==='nose') {
        c=kind==='nose'?mix([30,20,27],[96,73,76],fade(.04,.77,n[1])):[48,13,20]
        roughness=.36
      } else if(kind==='wine') c=[105,21,29]
      else if(kind==='face'||kind==='muzzle') {
        c=mix([144,26,20],[223,79,31],fade(1.28,1.085,y))
        c=mix(c,[255,188,112],fade(1.09,1.052,y)*.78)
        const lip=abs(y-1.052-.16*x)
        c=mix(c,[47,19,23],fade(.013,.004,lip)*fade(.769,.841,z))
      } else {
        c=mix([139,42,23],[217,74,25],fade(.318,.815,y+.063*stroke))
        c=mix(c,[244,185,133],fade(.034,-.014,y-.529+.31*x-.1*cos(z*8))*fade(-.5,-.21,z))
        if(y<.36 && z<-.35) c=[47,34,42]
        c=mix(c,[37,22,33],tiger(y+.003*grain,z+.04*max(0,.24-x)))
        if(z>.406 && x>.16) {
          const v=y+.62*(x-.3)+.53*abs(x-.281)
          const slash=fade(.034,.021,abs(v-.618))*fade(.19,.325,x)
          c=mix(c,[40,22,29],slash)
        }
        light*=.62+.38*fade(.08,.26,x)
      }

      // Project each iris onto the sloping socket, with a straight upper lid.
      if(z>.659 && y>1.087 && y<1.28 && x<.206) {
        const dx=(.85*(x-.111)-.52*(z-.756))/.064
        const dy=(y-1.164-.028*dx)/.038
        const d=max(hypot(dx,dy),dy+.56)
        const pupil=hypot(dx/.222,(dy+.19)/.74)
        const glint=fade(.225,.08,hypot(dx*sign(X)+.24,dy+.031))
        if(d<1.01) {
          const iris=fade(1,.83,d)*fade(.81,1.19,pupil)
          c=mix([30,10,16],mix([255,105,0],[255,244,60],fade(.45,-.64,dy)),iris)
          c=mix(c,[255,255,220],glint)
          light=1
          emission=[.69*iris+.28*glint,.31*iris+.27*glint,.015*iris+.25*glint]
          roughness=.21
        } else c=mix(c,[35,10,13],fade(1.64,1.17,d))
      }
      const color=c.map(a=>min(1,max(0,a*light/255))**2.2)
      return {color,roughness,metallic,emission,normal:n}
    }

    function pose(t,dt,pup) {
      const a=t*2*PI/3
      pup.pose.head={rot:[1.85*sin(a),2.55*sin(a),.74*sin(2*a)]}
      pup.pose.tail={rot:[3.8*sin(a*2),7*sin(a),1.7*sin(2*a)]}
      pup.pose.earL={rot:[0,0,-8*(.5-.5*cos(a))**26]}
      pup.pose.earR={rot:[0,0,6*(.5-.5*cos(a-.41))**28]}
    }

    let mesh
    if(options) {
      const resolution=.0226
      const {sdf}=S.modelSource().field
      const field=(x,y,z)=>{
        const d=max(.009-y,sdf(x,y,z))
        return d<0?min(-.0012,d):max(.0012,d)
      }
      const raw=K.model.fromSdf(field,{bounds,resolution,method:'tetrahedra',maxCells:1200000})
      const reduced=K.procedural.geometry.simplifyQEM(connectedSurface(raw),{
        target:options.targetTriangles??15000,minNormal:.18,maxPairs:4000000})
      if(reduced.status!=='ok') throw new Error('Infernyx reduction failed: '+reduced.status)
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Infernyx',fur:false,resolution,bounds,topology})
      mesh.sampleSurface=sampleSurface
      // Keep a flat contact patch on each toe after the edge collapses.
      // Narrow the last flame section where the sampling grid rounds its tip.
      mesh.points=mesh.points.map(([x,y,z])=>{
        if(y<.116) return [x,max(0,(y-.016)*.116/.1),z]
        if(z<-.5 && y>1.5) {
          const {s,dy,dz,end}=tips.find(tip=>tip.s*x>0)
          const taper=.87*fade(1.542,1.68,y-dy)
          x+=(s*end[0]-x)*taper
          z+=(end[2]+dz-z)*taper
        }
        return [x,y,z]
      })
      // Sharper planes on the fur and armor, softer transitions over muscle.
      mesh.cornerNormals=mesh.faces.map(face=>{
        const [a,b,c]=face.map(i=>mesh.points[i])
        const normal=K.V.norm(K.V.cross(K.V.sub(b,a),K.V.sub(c,a)))
        return face.map(i=>{
          const [x,y,z]=mesh.points[i]
          const hard=y<.43 || (y>1.01 && (z<.59 || abs(x)>.19))
          const smooth=reduced.normals[i]
          return hard && dot(normal,...smooth)<.922 ? K.V.norm(mix(smooth,normal,.58)) : smooth
        })
      })
    }
    S.bake()
    const W=B.finish({cam:{target:[0,.84,-.09],dist:4.5,pitch:.12,yaw:.65}})
    for(const name in parts) parts[name].ids=tags[name]
    const puppet=K.puppet(W,{parts,pose})
    if(!mesh) return W
    const clips=[{name:'Idle',duration:3,pose}]
    const model=K.model.fromPuppet(mesh,puppet,{clips,weightZones})
    // Retain only part anchors in the bind hierarchy and sampled animation.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const rigid=mesh.partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    const weights=K.procedural.geometry.modelSkin.blend(mesh,rigid,weightZones,8)
    if(model.joints.length!==9 || weights.some(row=>!row.length || row.some(([i,w])=>
      !Number.isInteger(i)||i<0||i>=9||!Number.isFinite(w)||w<0))) throw new Error('Invalid Infernyx skin')
    model.meshes[0].weights=weights
    return model
  }
  return {id:'infernyx',name:'Infernyx',seed:173,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
