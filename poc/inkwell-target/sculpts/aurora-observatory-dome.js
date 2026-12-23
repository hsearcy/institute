// Frostspire Peaks. The eight bays line up with the points of the compass.
const {shipyard}=require('./dock-shack')
const {PI,sin,cos,tan,atan2,hypot,abs,min,max,round}=Math
const id='aurora-observatory-dome', name='Aurora Observatory Dome'

module.exports=kit=>{
  function build(seed,options){
    const {face,sweep,post,cast,finish,range,circle,tau,sides,hash,clamp,mix,N}=shipyard(kit,seed,{
      stone:[176,198,214], slate:[86,108,128], joint:[37,53,77], snow:[238,250,251],
      brass:[212,152,66], gilt:[250,208,112], bronze:[132,86,42], zodiac:[212,152,66],
      dial:[24,62,90], ice:[142,232,245], aurora:[64,246,230]
    },{joint:.2,dial:2.1,zodiac:1.65,aurora:1.8,slate:.84,bronze:.7,ice:1.12})
    const bay=PI/4, foot=2.09, wall=foot*cos(bay/2)
    const stud=(tag,x,y,z,r,d)=>cast(tag,circle(x,y,r,5),z,d,{round:true})
    // Tilt the entire circle about X so the ecliptic stays on the vault.
    function ring(tag,Y,profile,count,tilt=0,side,offset=0){
      sweep(tag,range(count,i=>{
        const a=-tau*i/count
        return profile.map(([r,h])=>[r*sin(a),Y+(h+offset)*cos(tilt)-r*cos(a)*sin(tilt),
          r*cos(a)*cos(tilt)+(h+offset)*sin(tilt)])
      }),{loop:true,side})
    }
    const band=(tag,Y,R,w,h,count,tilt,offset)=>ring(tag,Y,
      [[R+w,-h],[R+w,h],[R-w,h],[R-w,-h]],count,tilt,j=>j===0?tag:j===2?'bronze':'gilt',offset)

    face(bay/2)
    post('joint',0,0,[[.021,2.83],[.31,2.83],[.34,2.45],[.664,2.45]],8)
    for(let i=0;i<8;i++){
      face((i+.5)*bay)
      for(const tier of [0,1]){
        const y=tier?.34:0,R=tier?2.34:2.695
        const cuts=tier?[-1,-.48,.48,1]:[-1,0,1]
        for(let k=1;k<cuts.length;k++){
          const chip=.024*hash(37*i+7*k+tier)
          sweep(tier?'stone':'slate',[[0,.066],[.067,0],[.291,.006],[.364,.074]].map(([h,b])=>{
            const gap=.012+(h>.3?chip:0)
            return [[R-b,cuts[k-1],1],[R-b,cuts[k],-1],[1.48,cuts[k],-1],[1.48,cuts[k-1],1]]
              .map(([r,t,s])=>[r*t*tan(bay/2)+s*gap,y+h,r])
          }))
        }
      }
      {
        const x=(i%2?1:-1)*(.64+.16*hash(i))
        sweep('snow',[[.325,.37,.19],[.397,.32,.145],[.44+.07*hash(i+23),.16,.071]]
          .map(([y,w,d])=>range(6,j=>[x+w*sin(tau*j/6),y,2.396+d*cos(tau*j/6)])),{round:true})
      }
      face(i*bay)
      sweep('brass',[[.323,.15],[.412,.209],[.595,.183],[.708,.112]].map(([y,w])=>
        [[-w,-w*.4],[0,0],[w,-w*.4],[w,-.21],[-w,-.21]].map(([x,z])=>[x,y,2.587+z])))
      stud('gilt',0,.503,2.588,.098,.103)

      // Flared feet, tapered shafts and bell capitals.
      post('slate',0,foot,[[.68,.326],[.78,.331],[.903,.262],[1.024,.221]],6)
      post('stone',0,foot,[[.959,.207],[1.214,.165],[2.061,.137],[2.29,.231],[2.379,.259]],6)
      for(const [y,r] of [[.928,.267],[2.201,.261]])
        post('brass',0,foot,[[y,r],[y+.116,r-.035]],6)
      post('slate',0,foot,[[2.337,.247],[2.52,.181],[3.087,.302]],6)

      // The outer curve closes above the pointed opening. Gold lines the soffit.
      face((i+.5)*bay)
      const curve=[[.65,2.313,.914,2.33],[.618,2.485,.84,2.74],[.537,2.656,.798,3.073],
        [.243,2.891,.366,3.092],[0,3.027,0,3.22]]
      sweep('stone',range(9,k=>{
        const [x,y,X,Y]=curve[4-abs(k-4)],s=k<4?-1:1
        return [[0,-.134],[1,-.134],[1,.134],[.27,.134],[.24,.154],[0,.154]]
          .map(([t,z])=>[s*(x+(X-x)*t),y+(Y-y)*t,wall+z])
      }),{side:j=>j<3?'stone':j===5?'brass':'gilt'})
      cast('brass',[[0,2.85],[.169,3.136],[0,3.36],[-.169,3.136]],wall+.172,.232)
      stud('aurora',0,3.119,wall+.292,.093,.067)
      for(const s of sides)stud('gilt',s*.512,3.166,wall+.214,.082,.107)
    }
    face(0)
    ring('slate',0,[[2.222,3.035],[2.319,3.093],[2.291,3.253],[2.37,3.31],
      [2.321,3.389],[1.893,3.389],[1.814,3.27],[1.814,3.089],[1.907,3.035]],8,0,
      j=>['brass','slate','brass','gilt','stone','brass','slate','bronze','stone'][j])

    // The ice vault and the two inner meridians share a common polar axis.
    const spring=3.32
    for(let i=0;i<8;i++){
      face(i*bay)
      sweep('ice',range(11,k=>{
        const a=1.476*(10-k)/10,w=.123-.053*sin(a)**4
        return [[-w,0],[-.59*w,.092],[.59*w,.092],[w,0],[0,-.115]].map(([x,v])=>
          [x,spring+(2.084-v)*sin(a),(2.084-v)*cos(a)])
      }),{side:j=>j===1?'brass':'ice'})
      post('brass',0,2.084,[[3.348,.187],[3.571,.141]],6)
      if(i%2===0){
        face((i+.5)*bay)
        sweep('brass',range(11,k=>{
          const a=1.52*k/10
          return [[-.044,2.058],[.044,2.058],[.044,1.981],[-.044,1.981]]
            .map(([x,r])=>[x,spring+r*sin(a),r*cos(a)])
        }))
      }
    }
    face(-1.02)
    band('zodiac',spring,1.924,.078,.122,48,.345,.996)
    face(0)
    band('brass',spring+1.842,1.042,.06,.052,32,0)

    // Floor rose and the small armillary with a crystal on its polar spindle.
    post('brass',0,0,[[.648,1.705],[.711,1.705],[.741,1.644]],32,['joint','dial'])
    post('slate',0,0,[[.733,.481],[.81,.463],[.895,.325],[1.07,.219],[1.213,.327]],12)
    post('brass',0,0,[[.83,.417],[.909,.392],[.946,.292]],12)
    post('gilt',0,0,[[1.162,.291],[1.235,.369],[1.312,.191]],12)
    const orb=1.862
    for(const a of [0,PI/2]){
      face(a)
      band('brass',orb,.593,.038,.039,24,PI/2)
    }
    face(-1.04)
    band('gilt',orb,.617,.04,.061,24,.438)
    face(0)
    post('bronze',0,0,[[1.24,.054],[2.509,.054]],8)
    post('aurora',0,0,[[1.427,.049],[1.805,.248],[1.938,.218],[2.284,.046]],8)

    post('brass',0,0,[[5.198,.187],[5.276,.434],[5.412,.46],[5.491,.284],[5.612,.347]],16)
    post('gilt',0,0,[[5.322,.468],[5.386,.486],[5.429,.437]],16)
    for(let i=0;i<8;i++){
      face(i*bay)
      const L=i%2?.546:.751
      sweep('gilt',[[5.457,.089,.218,.123],[5.621,.114,.334,.145],
        [5.704,.073,L-.134,.096],[5.909,.009,L,.012]].map(([y,w,z,d])=>
        [[-w,0],[0,d],[w,0],[0,-d]].map(([x,v])=>[x,y,z+v])))
    }
    face(0)
    band('brass',5.673,.412,.037,.038,24,0)
    sweep('aurora',[[5.474,.119],[5.854,.36],[6.041,.293],[6.741,.009]]
      .map(([y,r])=>range(8,j=>[r*sin(j*bay),y,r*cos(j*bay)])))

    return finish(id,name,options,(m,{tag,x,y,z,n,edge,variation,wash,dab,grain,a,w,b,h})=>{
      const r=hypot(x,z),theta=atan2(x,z),lip=clamp(1-edge*26)
      const stroke=N(7*x,32*y+16*z-11*x,8*z+wash)
      function metal(t){
        const dent=clamp((N(24*x,27*y,24*z)+.31*grain-.18)*6)
        m.rgb=mix(mix([132,86,42],[212,152,66],2*t),[250,208,112],2*t-1)
        m.metallic=.61
        m.roughness=.366+.084*grain+.04*dent
        m.light=.714+.17*lip+.19*wash+.15*stroke+.11*dab+.076*n[1]-.22*dent
        m.du+=.22*dent
        m.dv+=.16*stroke
      }
      function gem(t){
        t=clamp(t)
        m.rgb=mix([16,174,197],[184,255,251],t)
        m.emission=[.012+.32*t*t,.29+.57*t,.24+.55*t]
        m.light=.54
        m.roughness=.19
      }
      if(tag==='stone'||tag==='slate'||tag==='snow'){
        const tint=(tag==='slate'?.08:.68)+.38*wash+.31*variation+.13*n[1]
        m.rgb=mix([70,93,123],[185,211,227],tint)
        const snow=tag==='snow'?1:n[1]>.55?clamp(n[1]+wash+.37*dab):0
        m.rgb=mix(m.rgb,[242,251,255],snow)
        m.light=.773+.17*stroke+.17*wash+.12*lip+.1*grain+.071*snow
        if(y>1&&y<2.23&&tag==='stone'){
          const u=r*abs(sin(theta-round(theta/bay)*bay))
          const d=u+.107*abs(y-1.64)
          if(d<.081){
            if(d>.052)metal(.71)
            else m.rgb=[29,94,132]
          }
        }
        if(y<.71)m.light*=.58+.42*clamp(11*min(y,abs(y-.352)))
        m.du+=.18*dab
        m.dv+=.19*stroke
      }else if(tag==='dial'){
        const i=round(theta/bay),u=theta-i*bay,L=i%2?1.067:1.447
        const ray=(L-r*cos(u))*.234/(L-.48)-r*abs(sin(u))
        if(ray>-.04)metal(ray<0?.99:u>0?.72:.18)
        if(abs(r-1.213)<.025||r>1.54||r>1.34&&abs(sin(theta*32))<.32)metal(.8)
        if(ray>0&&r*abs(sin(u))<.033||abs(r-.804)<.022)gem(.51)
      }else if(tag==='aurora'){
        const tip=clamp((y-6.13)*1.74)
        gem(.31+.29*cos(theta*4)+.24*lip+.21*wash+.62*tip*tip)
      }else if(tag==='ice'){
        const t=clamp(.36+.39*n[1]+.31*lip+.29*wash+.21*sin(16*y+theta*8))
        m.rgb=mix([47,154,206],[188,251,255],t)
        m.roughness=.23
        m.light=.81+.09*stroke
        m.emission=[.034*t,.22*t,.24*t]
      }else if(tag==='zodiac'){
        const u=abs(b/h*16-round(b/h*16)),v=abs(a/w-.5)
        if(min(u+.34*v,v+.48*u)<.128&&u+v<.398)gem(.72)
        else metal(v>.34?.96:.43)
      }else if(tag!=='joint')metal(tag==='gilt'?.96:tag==='bronze'?.08:.57)
    })
  }
  return {id,name,seed:83,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
