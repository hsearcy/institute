const { fade, mix, strokes, portrait, finish } = require('./starter-finish')
const { abs, min, max, hypot, sin, cos, PI, atan2, sqrt } = Math

// A sliver at the tip of a tentacle can straddle a single tetrahedron.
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
  if(size<.99*points.length) throw new Error('Detached Krakenveil part')
  const kept=[], ids=points.map((p,i)=>root(i)===main?kept.push(p)-1:-1)
  return {points:kept,triangles:faces.filter(f=>ids[f[0]]>=0).map(f=>f.map(i=>ids[i]))}
}

const tau=2*PI
const pearl=[198,176,210], ink=[30,26,54], plum=[66,39,85], cyan=[62,229,247], gold=[237,179,61]
const eyes=portrait(.078,1.22,.047,.031,gold)
const smile=(x,y)=>min(max(abs(y-1.143-2.84*x*x-.039*x)-.0043,abs(x)-.074),
  hypot(abs(x)-.074,y-1.159-.039*x)-.006)
function depth(x,y,z) {
  const front=fade(.112,.167,z)*fade(1.29,1.265,y)*fade(1.079,1.119,y)
  return front*(1.56*eyes.depth(x,y-.36*(abs(x)-.078))-.003*fade(.007,-.002,smile(x,y)))
}

// Project both catchlights from the same side. The lid slopes across the iris.
function gaze(X,y,z) {
  const u=(abs(X)-.078)/.047,v=(y-1.22)/.031
  const r=hypot(u,v-.54*u), lid=.39+.68*u-.13*u*u
  const edge=max(r,1+v-lid)
  const pupil=hypot((u+.105)/.335,(v+.032)/.73)
  let c=mix([164,62,15],gold,fade(.59,-.19,v))
  c=mix(c,[255,249,147],fade(-.26,-.95,v))
  c=mix(c,[24,12,36],fade(1.16,.84,pupil))
  c=mix(c,[21,11,35],fade(.74,.98,edge))
  const dx=Math.sign(X)*(u+.105)
  const flash=max(fade(.19,.107,hypot(dx+.155,(v-.029)*.74)),fade(.114,.04,hypot(dx-.28,(v+.445)*.74)))
  return {c:mix(c,[255,255,255],flash),mask:fade(1.25,1,edge)*fade(.11,.159,z),
    light:.27*fade(1,.75,edge)*fade(.72,1.11,pupil)+.6*flash}
}

// Distance to a tapering brush stroke in the plane of the enamel.
function line(u,v,path) {
  let d=1
  for(let i=1;i<path.length;i++) {
    const [a,b,r]=path[i-1], [x,y,s]=path[i], dx=x-a,dy=y-b
    const t=max(0,min(1,((u-a)*dx+(v-b)*dy)/(dx*dx+dy*dy)))
    d=min(d,hypot(u-a-t*dx,v-b-t*dy)-r-t*(s-r))
  }
  return d
}
function spiral(u,v,r) {
  const a=atan2(v,u)+PI
  const d=hypot(u,v)
  return min(abs(d-r*(1-.113*a))-.0065, max(abs(d-r*(.29-.113*a))-.005,(a-1.8)*r))
}

// Work in the sheet's front elevation, 250 pixels per world unit.
function tricorneFold(u,v) {
  const t=u/81
  const outer=50*fade(12,63,u)-10*fade(62,82,u)
  const inner=16-.015*(v-20)**2-5*fade(32,48,v)
  const edge=max(.79*(outer-v),.86*(inner-u),-v)
  const hem=71-10*fade(0,22,u)+5*fade(31,56,u)-23*t**6
  const front=59*sqrt(max(.026,1-t*t))-10-.085*u+.21*(v-57)
  const thick=7-1.5*fade(24,0,v)-2*fade(57,82,u)
  return {edge,hem,front,thick}
}
function brimHeight(u,w) {
  return 63+4*fade(17,40,u)-20*(u/81)**5-23*fade(19,64,-w)-11*fade(-6,39,w)
}
function tricorne(X,y,z) {
  const u=250*abs(X), v=250*(1.53-y), w=250*z
  const {edge,hem,front,thick}=tricorneFold(u,v)
  const seam=(a,b,k)=>min(a,b)-max(0,k-abs(a-b))**2/(4*k)
  const cut=max(edge,v-hem,u-81)
  // Thicken the inside of each fold until it meets the crown.
  const lining=24*fade(9,42,v)*fade(79,48,u)
  const wall=.78*(max(w-front,front-w-lining)-thick)
  const fold=-seam(-cut,-wall,3.6)
  const t=u/81, q=(w+6+.1*u)/59
  const brim=20*(hypot(t,q,(v-brimHeight(u,w))/16)-1)
  const crown=31*(hypot(u/45,(v-46)/27,(w+7)/47)-1)
  return .004*seam(seam(brim,crown,7),fold,5)
}
function tricorneScroll(u,v) {
  const x=u-30, y=v-39, r=hypot(x,y)
  const a=atan2(x,y), t=a<-.3 ? a+tau : a
  const curl=abs(r-9+1.05*t)-1.85+.55*fade(4,6,t)
  const tip=hypot(x+.74,y-2.58)-1.3
  const s=max(0,min(1,(30-u)/17))
  const stem=hypot(u-30+17*s,(v-48-10*s*s*s)/(1+s*s))-1.9+.95*s*s
  return min(curl,tip,stem,hypot(u-21,(v-24)*.75)-1.6,
    hypot(u-43,v-47)-2.6,hypot(u-51,v-52)-1.8,hypot(u-58,v-55)-1.2)
}

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={},coat={r:[1,2,3,4]},res=.019
    const joint=(name,pivot)=>parts[name]={pivot,parent:name==='body'?undefined:'body',slices:1}
    const ball=(tag,p,r,k=.023)=>S.ball(p,r,coat,{tag,k,res})
    const tube=(tag,path,r,tip,k=.018)=>S.tube(path,r,tip,coat,{tag,k,res})
    joint('body',[0,.585,0])
    joint('head',[0,1.093,.034])
    joint('tail',[0,.568,-.088])
    for(const s of [1,-1]) joint(s>0?'armL':'armR',[s*.244,.956,0])
    for(const s of [1,-1]) joint(s>0?'legL':'legR',[s*.109,.55,0])

    ball('body',[0,.586,0],[.168,.125,.13])
    ball('body',[0,.721,.003],[.159,.22,.124],.065)
    ball('body',[0,.9,0],[.238,.178,.148],.068)
    ball('body',[0,1.047,0],[.112,.135,.104],.05)
    ball('body',[0,.746,.092],[.118,.223,.052],.035)
    for(const [y,w] of [[.615,.098],[.707,.116],[.798,.14]])
      ball('body',[0,y,.094],[w,.085,.052],.024)
    ball('head',[0,1.237,.04],[.159,.157,.144])
    ball('head',[0,1.16,.096],[.132,.077,.115],.032)
    ball('head',[0,1.126,.118],[.093,.05,.078],.023)
    ball('head',[0,1.323,-.018],[.199,.143,.18],.026)

    // A pitched mantle flares behind the cheeks, then rolls over the clavicles.
    ball('body',[0,1.125,-.023],[.183,.116,.123],.032)
    ball('body',[0,1.063,-.115],[.206,.144,.083],.034)
    const cups=[]
    let shoulderRim
    for(const s of [1,-1]) {
      const side=s>0?'L':'R', arm='arm'+side,leg='leg'+side
      const p=(x,y,z)=>[s*x,y,z]
      const sweep=(tag,path,...r)=>tube(tag,path.map(q=>p(...q)),...r)
      ball('head',p(.087,1.17,.124),[.054,.048,.069])
      ball('head',p(.077,1.22,.134),[.062,.059,.054])
      sweep('head',[[.026,1.236,.183],[.069,1.258,.178],[.108,1.278,.156],[.14,1.283,.114]],.015,.012,.01)
      ball('body',p(.095,.927,.086),[.114,.079,.079],.029)
      sweep('body',[[.078,.851,.106],[.157,.892,.087],[.212,.966,.024]],.046,.06,.026)
      sweep('body',[[.086,.777,-.072],[.123,.914,-.093],[.224,.979,-.04]],.047,.059,.036)
      ball('body',p(.134,1.137,-.017),[.072,.084,.106],.032)
      sweep('body',[[.075,1.144,-.127],[.157,1.137,-.086],[.222,1.122,-.009]],.065,.026,.033)
      ball('body',p(.155,1.075,-.008),[.062,.086,.109],.032)
      sweep('body',[[.169,1.125,-.062],[.155,1.063,.055],[.112,.978,.124]],.062,.033,.026)
      sweep('body',[[0,1.191,-.159],[.094,1.18,-.144],[.17,1.16,-.093],[.236,1.128,-.006],
        [.183,1.096,.052],[.145,1.048,.099],[.109,.968,.144]],.017,.015,.016)

      sweep(arm,[[.236,.955,0],[.294,.878,.004],[.355,.738,-.027]],.094,.065,.038)
      ball(arm,p(.298,.839,.031),[.075,.103,.068],.028)
      sweep(arm,[[.353,.758,-.025],[.37,.678,.015],[.363,.559,.086]],.074,.055,.035)
      ball(arm,p(.372,.679,.024),[.082,.103,.078],.028)
      for(let j=0;j<2;j++) {
        const h=.557+j*.069, z=.088-j*.042
        sweep(arm,[[.326,h,z+.036],[.37,h+.015,z+.053],[.422,h+.038,z+.033],
          [.449,h+.062,z-.016],[.443,h+.074,z-.067]],.014,.021,.009)
        sweep(arm,[[.418,h+.036,z],[.451,h+.071,z-.03],[.463,h+.107,z-.055],
          [.455,h+.14+j*.047,z-.077]],.041,.011,.014)
      }
      ball(arm,p(.364,.507,.11),[.069,.082,.082])
      sweep(arm,[[.341,.527,.145],[.301,.492,.157],[.287,.449,.169],[.295,.425,.18]],.039,.014,.011)
      for(const i of [-1,0,1]) {
        const z=.116+i*.055,h=.348+.026*abs(i)
        sweep(arm,[[.375,.488,z],[.393,.423+.012*abs(i),z+i*.01],
          [.38,h+.023,z+.012*i],[.341,h,z+.018*i]],.032,.017,.009)
      }

      // Knee forwards, hock behind the heel, then a broad weight bearing fan.
      sweep(leg,[[.106,.55,0],[.158,.437,.041],[.181,.335,.065]],.098,.072,.038)
      ball(leg,p(.154,.459,.029),[.093,.126,.105],.023)
      sweep(leg,[[.18,.341,.062],[.175,.214,-.047],[.188,.113,-.013]],.075,.055,.024)
      ball(leg,p(.178,.263,-.013),[.074,.097,.073])
      ball(leg,p(.192,.065,.026),[.081,.07,.108])
      ball(leg,p(.211,.043,.11),[.113,.049,.084],.018)
      sweep(leg,[[.206,.067,-.012],[.248,.043,-.056],[.276,.029,-.066]],.041,.018)
      for(const i of [-1,0,1]) {
        const x=.213+.089*i,z=.236-.039*abs(i)
        sweep(leg,[[.194+i*.028,.087,.041],[x,.041,z-.057],[x+.01,.037,z]],.045,.036,.015)
        sweep(leg,[[x+.007,.047,z-.014],[x+.016,.04,z+.012],[x+.023,.025,z+.036]],.028,.014,.011)
      }

      function curl(path,radius,tip,pads) {
        const {sd}=sweep(arm,path,t=>radius-(radius-tip)*t*t,0,.013)
        for(const [x,y,z,r] of pads) {
          const d=(u,v,w)=>sd(s*u,v,w), h=.002
          const normal=K.V.norm([d(x+h,y,z)-d(x-h,y,z),d(x,y+h,z)-d(x,y-h,z),d(x,y,z+h)-d(x,y,z-h)])
          const center=[x,y,z].map((q,i)=>q-normal[i]*(d(x,y,z)+.4*r))
          ball(arm,p(...center),r,.003)
          if(s>0) cups.push([...center,r,...normal])
        }
      }
      curl([[.224,.967,0],[.318,.93,.014],[.389,.92,.021],[.445,.934,.03],
        [.482,.945,.037],[.516,.936,.042],[.538,.913,.046],[.545,.878,.047]],.052,.012,
        [[.327,.879,.062,.016],[.367,.872,.071,.017],[.407,.877,.073,.016],[.444,.896,.068,.015],
          [.478,.918,.067,.013],[.514,.914,.067,.011]])
      curl([[.232,1.015,.008],[.307,1.003,.022],[.361,1.012,.031],[.395,1.041,.036],
        [.402,1.081,.041],[.389,1.124,.041],[.392,1.158,.04],[.412,1.178,.039]],.056,.011,
        [[.354,.966,.077,.016],[.398,.982,.076,.017],[.431,1.018,.071,.017],
          [.446,1.058,.066,.016],[.437,1.101,.066,.014],[.423,1.136,.061,.012]])
      ball(arm,p(.231,.995,0),[.115,.097,.141],.023)
      const rim=sweep(arm,[[.139,.974,.095],[.186,.944,.111],[.238,.932,.104],[.289,.947,.092],
        [.334,.986,.055],[.338,1.006,0],[.316,.968,-.083],[.233,.932,-.104],[.158,.956,-.082]],.016,.017,.015)
      if(s>0) shoulderRim=rim.sd
    }

    const spine=[[0,.577,-.078],[-.009,.531,-.193],[-.031,.447,-.287],[-.064,.339,-.367],
      [-.105,.245,-.445],[-.165,.176,-.503],[-.23,.133,-.551],[-.307,.12,-.594],
      [-.397,.138,-.654],[-.49,.17,-.721],[-.558,.166,-.781],[-.61,.127,-.819]]
    tube('tail',spine,t=>.103-.072*t-.021*t**5,0,.03)
    for(let i=1;i<7;i++) {
      const [x,y,z]=spine[i], r=.098-.008*i
      tube('tail',[[x,y,z],[x-.009,y+.63*r,z-.72*r],[x-.023,y+r,z-1.22*r]],.046,.009,.019)
    }
    // Fold the blade either side of the last sweep of the spine.
    for(const dy of [-.5,.5,-1,1]) {
      const path=spine.slice(7).map(([x,y,z],i)=>[x,y+dy*[0,.046,.074,.047,0][i],z])
      tube('tail',path,.038,.011,.018)
    }

    S.solid([0,1.35,0],.401,(x,y,z)=>tricorne(x,y+1.35,z),(step,f)=>{
      for(let x=-.33;x<.33;x+=step) for(let y=-.16;y<.2;y+=step)
        for(let z=-.28;z<.25;z+=step) if(abs(tricorne(x,y+1.35,z))<step) f(x,y,z)
    },coat,{tag:'head',res,k:.009})

    let mesh
    function sampleSurface([X,y,z],n,ao) {
      const x=abs(X), tag=mesh.tagAt([X,y,z]), out=n[0]*Math.sign(X)
      const brush=strokes(B,X+.032*sin(11*y+z*4),y,z)+.42*strokes(B,2*X,3*y,2*z)
      const h=y+.018*brush
      let c=mix(plum,[111,76,133],.3+.27*n[1]+.26*n[2]), glow=0, trim=0, roughness=.52, light=0
      if(tag==='head') {
        c=mix(ink,[97,75,127],fade(1.33,1.12,h))
        const cheek=fade(1.194,1.18,h-.014*sin(29*x))*fade(.04,.109,z)
        c=mix(c,pearl,cheek)
        const face=fade(.116,.162,z)
        c=mix(c,[221,154,192],.42*face*fade(.043,.009,hypot(x-.104,y-1.166)))
        c=mix(c,ink,face*fade(.003,-.002,smile(X,y)))
        const gazeY=y-.36*(x-.078)
        c=mix(c,[19,11,31],face*eyes.shadow(x,gazeY)*2.9)
        const e=gaze(X,y,z)
        c=mix(c,e.c,e.mask)
        light=e.light*e.mask
        roughness-=.275*e.mask
        glow=face*fade(.003,-.002,line(x,y,[[.031,1.232,.002],[.066,1.259,.006],[.106,1.273,.004],[.127,1.274,.001]]))
        const hood=fade(.012,.002,tricorne(x,y,z))
        const u=250*x,v=250*(1.53-y),w=250*z
        const {edge,hem,front,thick}=tricorneFold(u,v)
        const panel=fade(3,0,max(edge,v-hem,abs(w-front)-thick-1))
        const side=fade(8,-6,w)*fade(34,53,u)*hood
        const rise=v-brimHeight(u,w)
        let enamel=mix(ink,[99,66,123],fade(76,20,v+12*brush))
        enamel=mix(enamel,[51,42,87],.68*max(side,panel))
        enamel=mix(enamel,[146,99,157],.44*panel*fade(3,0,abs(v-hem+1.6)))
        trim=max(panel*fade(-4,-1.4,edge),side*fade(2.3,.6,abs(rise+7)))
        const faceInk=panel*fade(-1,3,w-front)*fade(-2,-5,edge)
        const d=tricorneScroll(u,v), a=(w+33)/250,b=(v-55+6*fade(37,57,-w))/250
        const wave=min(spiral(a,b,.024),line(a,b,[[-.024,0,.006],[-.035,.012,.005],[-.052,.015,.002]]),
          hypot(a-.044,b)-.007,hypot(a-.068,b+.006)-.005)
        glow=max(glow,faceInk*fade(.82,-.72,d),side*fade(.003,-.003,wave))
        c=mix(c,mix(enamel,[27,175,218],.45*max(faceInk*fade(5,0,d),side*fade(.018,0,wave))),hood)
        roughness-=.06*hood
      } else if(tag==='body') {
        const breast=fade(.084,.123,z+.02*fade(.83,.968,y)-.13*x+.018*brush)*fade(.52,.591,h)
        const arc=h-.72*x*x+.018*sin(29*x)
        const seam=min(abs(arc-.864),abs(arc-.763),abs(arc-.675))
        const ridge=fade(.033,0,x)*fade(.71,.913,y)
        let shell=mix([104,77,127],[181,157,191],.17+.34*fade(.54,.94,h)+.39*n[2]+.16*n[1])
        shell=mix(shell,[82,57,105],.34*max(ridge,fade(.019,.002,seam)))
        c=mix(c,shell,breast)
        roughness+=.06*breast
        c=mix(c,ink,.42*fade(.021,0,x)*fade(-.078,-.122,z))
        const collar=fade(.937,.964,y)*max(fade(-.057,-.102,z),fade(.091,.116,x)*fade(.165,.129,z))
        c=mix(c,[54,42,87],collar)
        const border=fade(.014,.006,abs(y-.942-.46*x))*fade(-.092,-.124,z)
        const crest=fade(.013,.005,abs(y-1.166+.72*x*x))*fade(.018,-.005,z)
        trim=max(crest,border)
        const curl=spiral(x-.072,1.026-y,.038)
        const stem=line(x,y,[[.034,1.026,.007],[.039,1.049,.007],[.071,1.092,.007],[.079,1.111,.006],[.066,1.14,.005],[.049,1.145,.002]])
        glow=fade(.003,-.003,min(curl,stem,hypot(x-.114,y-1.113)-.01))*fade(-.089,-.135,z)
      } else if(tag==='tail') {
        // The back faces of the dorsal spikes also have downward normals.
        const belly=fade(.648,.595,y-.86*z)*fade(.465,.262,x)
        c=mix(c,[169,144,186],belly*fade(-.19,-.55,n[1]+.37*n[2]+brush*.3))
        const blade=fade(.307,.54,x)
        c=mix(c,[153,102,158],blade*(.35+.5*fade(.09,.63,abs(n[1]))))
        c=mix(c,ink,.55*blade*fade(.012,.002,abs(y-.119-.047*sin(12*(x-.339)))))
      } else if(tag.startsWith('leg')) {
        const thigh=fade(.301,.449,h)
        c=mix(c,[172,144,186],.65*thigh*fade(-.23,-.81,out)*fade(-.04,.086,z))
        c=mix(c,ink,.59*fade(.265,.139,h))
        c=mix(c,[41,22,55],fade(.189,.219,z+.04*abs(x-.223)/.095))
        const scale=min(hypot(x-.193,.65*(y-.49))-.011,hypot(x-.213,.71*(y-.447))-.01,
          hypot(x-.183,y-.43)-.006,hypot(x-.222,y-.481)-.005,hypot(x-.217,y-.404)-.006)
        glow=.38*fade(.004,-.003,scale)*fade(.018,.082,z)
      } else {
        const inner=fade(.767,.823,h)*fade(.925,.876,h)*fade(.029,.079,z-.73*(x-.3))
        c=mix(c,mix([97,70,119],[165,141,182],.24+.52*n[2]-.23*out),inner)
        roughness+=.06*inner
        c=mix(c,ink,.5*fade(.471,.355,h))
        const cuff=y-.45*(x-.361)+.23*(z-.086)
        glow=.78*fade(.015,.006,min(abs(cuff-.586),abs(cuff-.645)))*fade(.308,.366,x)*fade(.51,.57,y)
        c=mix(c,ink,fade(.52,.6,h)*fade(.77,.69,h)*.48)
        const mantle=fade(.889,.949,y)*fade(.367,.301,x)
        c=mix(c,[52,43,86],mantle)
        trim=fade(.011,.001,shoulderRim(x,y,z))
        const rune=min(spiral(x-.237,y-.991,.037),line(x,y,[[.2,.991,.007],[.209,1.024,.006],[.235,1.048,.006],[.262,1.05,.003]]))
        glow=max(glow,fade(.004,-.003,rune)*fade(.041,.086,abs(z)))
        const tentacle=fade(.285,.353,x)*fade(.841,.902,y)
        c=mix(c,[197,153,196],tentacle*fade(.52,.77,.65*abs(n[2])-.83*n[1]+.58*out))
        if(tentacle>0) for(const [u,v,w,r,i,j,k] of cups) {
          const d=hypot(x-u,y-v,z-w)/r
          if(d>1.6) continue
          const axial=((x-u)*i+(y-v)*j+(z-w)*k)/r
          const radius=sqrt(max(0,d*d-axial*axial))
          c=mix(c,[108,52,109],fade(1.2,.84,radius))
          c=mix(c,[247,202,228],fade(.89,.65,radius))
          c=mix(c,[139,79,136],fade(.54,.23,radius))
        }
      }
      // Carry the lapel over the shoulder join even where the raised rim sinks into the mantle.
      if(tag!=='head' && y>.93 && x<.26) {
        const lapel=line(x,y,[[.24,1.126,.01],[.183,1.096,.01],[.145,1.048,.009],
          [.119,.997,.008],[.109,.96,.006],[.14,.974,.008],[.186,.944,.009]])
        const front=fade(-.028,-.005,z)
        trim=max(trim,fade(.004,-.003,lapel)*front)
        c=mix(c,ink,.6*fade(.011,.003,lapel)*front)
      }
      const glint=tag==='head' ? .58+.26*n[1] : .65+.24*n[1]
      c=mix(c,mix([152,85,29],gold,glint+.09*abs(n[2])),trim)
      const wash=(.97+.48*brush+.043*n[1])*(.33+.67*ao)
      c=mix(c.map(q=>q*wash),cyan,glow)
      return {color:c.map(q=>min(1,q/255)**2.2),normal:n,roughness:roughness+(.3-roughness)*trim,
        metallic:.5*trim,emission:[light+.01*glow,.67*light+.29*glow,.09*light+.36*glow]}
    }

    if(options) {
      const field=S.modelSource().field
      const bounds={min:[-.645,-.012,-.851],max:[.591,1.569,.312]},resolution=.01355
      const raw=K.model.fromSdf((x,y,z)=>{
        const d=max(.0178-y,field.sdf(x,y,z))
        return d<0?min(-.00015,d):max(.00015,d)
      },{bounds,resolution,method:'tetrahedra',maxCells:950000})
      const target=options.targetTriangles??15000
      const reduced=K.procedural.geometry.simplifyQEM(connectedSurface(raw),
        {target,maxPairs:5000000,minNormal:.18})
      if(reduced.status!=='ok' || reduced.triangles.length!==target)
        throw new Error('Krakenveil reduction: '+reduced.status+' '+reduced.triangles.length)
      const edges=new Set(), count=reduced.points.length
      for(const [a,b,c] of reduced.triangles) {
        edges.add(a*count+b)
        edges.add(b*count+c)
        edges.add(c*count+a)
      }
      if(edges.size!==3*target || reduced.triangles.some(([a,b,c])=>
        !edges.has(b*count+a) || !edges.has(c*count+b) || !edges.has(a*count+c)))
        throw new Error('Open or nonmanifold Krakenveil surface')
      const topology={points:reduced.points,faces:reduced.triangles,closed:true}
      mesh=K.model.fromSculpt(S,{name:'Krakenveil',fur:false,resolution,bounds,topology})
      finish(mesh,field,sampleSurface,depth)
    }
    S.bake()
    const world=B.finish({cam:{target:[0,.765,0],dist:3.92,pitch:.08,yaw:.35}})
    for(const name in parts) parts[name].ids=tags[name]
    function pose(t,dt,pup) {
      const a=t*tau/3.6, rise=.007*sin(a)
      pup.pose.body={pos:[0,rise,0]}
      pup.pose.legL={pos:[0,-rise,0]}
      pup.pose.legR={pos:[0,-rise,0]}
      pup.pose.head={rot:[1.7*sin(a-.45),3*cos(a),.8*sin(a)]}
      pup.pose.armL={rot:[2*sin(a),0,2.6*cos(a)]}
      pup.pose.armR={rot:[2*sin(a+.5),0,-2.6*cos(a+.2)]}
      pup.pose.tail={rot:[3*cos(a),9*sin(a),2*sin(a)]}
    }
    const puppet=K.puppet(world,{parts,pose})
    if(!mesh) return world
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:3.6,pose}]})
    const names=['body','head','tail','armL','armR','legL','legR']
    const anchors=names.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>{
      const j=model.joints[i]
      return {...j,parent:j.parent===null?null:anchors.indexOf(j.parent)}
    })
    for(const frame of model.animations[0].frames) frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=mesh.partTags.map(tag=>[[names.indexOf(tag),1]])
    const zones=names.slice(1).map(b=>({a:'body',b,center:parts[b].pivot,radius:.16}))
    const skin=K.procedural.geometry.modelSkin.blend(mesh,weights,zones,6)
    if(model.joints.length!==7 || skin.some(row=>!row.length || row.length>4 ||
      row.some(([i,w])=>i<0 || i>=7 || w<0 || !Number.isFinite(w)) ||
      abs(row.reduce((sum,[,w])=>sum+w,0)-1)>1e-6)) throw new Error('Incomplete Krakenveil skin')
    model.meshes[0].weights=skin
    return model
  }
  return {id:'krakenveil',name:'Krakenveil',seed:45,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
