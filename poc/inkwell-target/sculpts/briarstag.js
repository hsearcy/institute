const guardianEye=require('./guardian-eye')
const guardian=require('../guardian')
module.exports=kit=>guardian(kit,{
  name:'Briarstag',seed:83,tetrahedra:true,res:.028,resolution:.0273,triangles:13000,
  carve(d,x,y,z){
    if(y>.1)return d
    const front=z>0
    const split=Math.abs(Math.abs(x)-(front ? .191 : .193))
    return Math.max(d,Math.min(.015-split,.081-y,z-(front ? .396 : -.391)))
  },
  bounds:{min:[-.9,-.09,-.97],max:[.9,2.25,1.13]}
},({joint,ball,sweep,B,paint,mix,fade})=>{
  const {abs,hypot,sin,cos}=Math
  joint('body',[0,.828,0])
  joint('head',[0,1.263,.494],.209)
  joint('tail',[0,.94,-.585],.12)
  ball('body',[0,.867,-.059],[.218,.229,.578])
  ball('body',[0,.857,.259],[.254,.313,.309],.09)
  ball('body',[0,.872,-.407],[.232,.252,.283],.055)
  sweep('body',[[0,.917,.254],[0,1.152,.357],[0,1.348,.524]],.239,.138,.078)
  sweep('body',[[0,1.18,.501],[0,.957,.587],[0,.734,.62],[0,.548,.544]],.146,.018)
  sweep('tail',[[0,.956,-.561],[0,.988,-.741],[0,1.102,-.853]],t=>.014+.098*sin(.88+t*2.24),0)
  ball('head',[0,1.396,.578],[.212,.209,.238])
  sweep('head',[[0,1.396,.658],[0,1.362,.788],[0,1.324,.903]],.17,.098,.044)
  ball('head',[0,1.345,.951],[.095,.065,.057],.015)
  const vinePath=[]
  // Round the bends without moving the roots or bud sockets.
  function curve(path){
    const out=[path[0]]
    for(let i=1;i<path.length;i++)
      for(const t of [.24,.76])out.push(mix(path[i-1],path[i],t))
    return [...out,path.at(-1)]
  }
  const buds=[[.748,2.031,.295],[.428,2.121,.546],[.226,1.977,.643],[.788,1.865,.61]]
  for(const s of [-1,1]){
    const branch=(points,r,end,k)=>sweep('head',curve(points).map(([x,y,z])=>[s*x,y,z]),r,end,k)
    branch([[.071,1.495,.79],[.159,1.504,.706],[.214,1.493,.596]],.027,.017)
    branch([[.123,1.455,.478],[.304,1.517,.417],[.482,1.647,.384]],t=>.014+.082*sin(.81+2.32*t),0)
    branch([[.126,1.324,.563],[.221,1.301,.465],[.28,1.353,.391]],.074,.014)
    branch([[.097,1.516,.526],[.184,1.678,.499],[.411,1.779,.474],[.607,1.857,.413],buds[0]],.069,.021)
    branch([[.266,1.719,.497],[.386,1.909,.504],[.369,2.034,.514],buds[1]],.052,.021)
    branch([[.371,1.882,.502],[.267,1.899,.581],buds[2]],.034,.023)
    branch([[.511,1.821,.435],[.648,1.79,.523],buds[3]],.038,.024)
    for(const [x,y,z] of buds) ball('head',[s*x,y,z],[.065,.103,.064],.006).sd=(X,Y,Z)=>{
      const u=s*X-x-.28*(Y-y), v=Y-y, w=Z-z
      const radius=Math.max(abs(u),.5*abs(u)+.866*abs(w))
      return Math.max(radius-.048,radius+.76*v-.074,radius-.61*v-.052)
    }
    // A vine coils along the beam before turning into a free spiral.
    const vine=[]
    for(let i=0;i<=22;i++){
      const t=i/22,a=t*10.6,r=.065-.015*t
      vine.push([.145+.34*t,1.666+.143*t+r*cos(a),.507-.049*t+r*sin(a)])
    }
    vine.push([.505,1.666,.52],[.557,1.612,.546],[.641,1.629,.548],[.674,1.694,.54],[.636,1.73,.527],[.598,1.699,.526])
    branch(vine,t=>.035-.014*t+.004*sin(16*t),0,.006)
    if(s>0)vinePath.push(...curve(vine))
    sweep('body',[[s*.089,1.287,.421],[s*.151,1.07,.321],[s*.178,.882,.259]],.084,.118,.066)
    for(let i=0;i<3;i++){
      const y=1.209-.142*i,z=.517+.041*i
      sweep('body',[[s*.045,y,z],[s*.082,y-.123,z+.081],[s*(.136-.05*i),y-.29,z+.116]],.081,.013,.009)
    }
    for(let i=0;i<3;i++)
      sweep('body',[[s*.071,1.206-i*.122,.445],[s*.149,1.067-i*.125,.515],[s*(.23-i*.018),.977-i*.15,.483]],.101,.013,.018)
    sweep('body',[[s*.103,1.099,.498],[s*.177,.923,.533],[s*.268,.785,.514]],.083,.015,.013)
    sweep('body',[[s*.081,.972,.539],[s*.147,.794,.568],[s*.184,.629,.525]],.077,.018,.012)
    const side=s>0?'L':'R', front='legF'+side,back='legB'+side
    joint(front,[s*.174,.714,.289],.218)
    joint(back,[s*.166,.751,-.389],.229)
    ball(front,[s*.171,.808,.279],[.116,.243,.157])
    sweep(front,[[s*.175,.734,.29],[s*.189,.434,.288],[s*.191,.161,.333]],.095,.052)
    ball(front,[s*.189,.421,.299],[.077,.087,.081],.014)
    ball(back,[s*.156,.806,-.414],[.141,.261,.188])
    sweep(back,curve([[s*.166,.718,-.395],[s*.184,.584,-.284],[s*.194,.344,-.512]]),.13,.066)
    ball(back,[s*.194,.344,-.512],[.071,.082,.076])
    sweep(back,[[s*.194,.344,-.512],[s*.193,.157,-.454]],.061,.051)
    for(const [tag,x,z] of [[front,s*.191,.333],[back,s*.193,-.454]]){
      ball(tag,[x,.165,z],[.065,.071,.071],.023)
      sweep(tag,[[x,.146,z],[x,.091,z+.034]],.056,.072,.018)
      ball(tag,[x,.103,z+.033],[.076,.042,.08],.012)
      for(const toe of [-1,1])
        ball(tag,[x+.037*toe,.046,z+.062],[.048,.064,.099],.005)
    }
  }

  function sampleSurface([X,y,z],n){
    const x=abs(X), warp=B.n3(X*7,y*7,z*7)-.5
    const u=x+.025*sin(y*10+z*7)+warp*.019
    const grain=B.n3(u*93,y*21,z*76)-.5
    const dab=B.n3(u*32,y*14,z*28)
    const brush=.15*(dab-.5)+.05*grain+.1*warp
    const h=y+brush*.18
    let c=mix([44,39,68],[72,93,121],fade(.57,1.18,h))
    let glow=0,rough=.82,gold=0,ao=1
    if((y>1.58 && x>.47 && z>.46) || y>1.62 || (x>.49 && y>1.56) || (y>1.51 && x<.242 && z<.61)){
      let distance=1
      for(let i=0;i<vinePath.length;i++){
        const [a,b,d]=vinePath[i]
        distance=Math.min(distance,hypot(x-a,y-b,z-d))
      }
      const vine=fade(.048,.035,distance)
      c=mix([78,42,34],[192,127,58],fade(1.524,2.083,h)+.12*n[1])
      c=mix(c,mix([13,68,56],[41,153,88],.54+.42*n[1]),vine)
      ao=1-.54*fade(.089,.038,distance)*(1-vine)
      rough-=.24*vine
      for(const [bx,by,bz] of buds){
        const v=y-by, u=x-bx-.28*v, w=z-bz
        const d=hypot(u,.56*v,w)
        if(d>.084) continue
        const facet=cos(6*Math.atan2(w,u))
        const edge=fade(-.4,-.96,facet)
        glow=fade(.083,.061,d)*fade(-.082,-.046,v)
        gold=glow*Math.min(1,fade(.01,.089,v)+.35*edge)
        rough=.19
        ao=.83+.25*edge+.11*sin(3*Math.atan2(w,u))
      }
    }else if(y>1.242 && z>.276){
      const ear=fade(.18,.26,x)*fade(1.394,1.499,y)
      c=mix(c,[161,117,68],ear)
      c=mix(c,[46,36,55],ear*fade(.072,.032,abs(y-1.52-.62*(x-.314))+brush*.09)*fade(.427,.47,z))
      const dx=(.71*(x-.147)-.71*(z-.754))/.084,dy=(y-1.42-.16*(x-.137))/.072
      if(z>.61){
        const eye=guardianEye(Math.sign(X)*dx,dy,[22,72,100],[85,206,177],fade,mix)
        if(eye) return eye
      }
      const face=fade(0.54,.61,z)
      c=mix(c,[141,156,164],face*fade(1.95,.87,hypot(dx,dy+.38)))
      c=mix(c,[44,36,61],face*fade(1.26,1,hypot(dx,dy-.13)))
      const spots=Math.min(hypot(x-.162,y-1.351),1.35*hypot(x-.183,y-1.363))
      c=mix(c,[222,183,116],face*fade(.015,.007,spots))
      c=mix(c,[197,149,80],face*fade(.018,.003,abs(y-1.501-.15*(x-.118)+2*(x-.14)**2))*fade(.034,.078,x))
      const rune=abs(x+.64*abs(y-1.519)-.039)
      glow=Math.max(glow,face*fade(.015,.002,rune)*fade(.085,.046,x))
      c=mix(c,[240,225,191],fade(1.33,1.266,h)*fade(.58,.8,z))
      const nose=fade(.947,.973,z)
      c=mix(c,mix([40,32,47],[9,8,16],fade(.021,.007,hypot(x-.054,(y-1.35-.35*(x-.054))*1.45))),nose)
      rough-=.51*nose
    }else{
      const shoulder=fade(.23,.065,hypot(z-.256,(h-.952)*.78))*fade(.109,.205,x)
      c=mix(c,[157,112,61],shoulder)
      const bib=fade(.346,.478,z-.26*x+.22*brush)*fade(.531,.79,h)
      c=mix(c,mix([74,117,79],[182,164,125],fade(.209,.068,x+brush*.26)),bib)
      // Drape the strokes in nested arcs across the overlapping tufts.
      const flow=y+(.068+.025*sin(y*15))*cos(18*x+2.4*y-2)+.042*warp
      const fringe=fade(.046,.004,abs(flow-.16*Math.round(flow/.16)))
      const stroke=B.n3(51*x+4*sin(6*y),9*y,23*z)-.5
      const wisps=B.n3(93*x+7*sin(6*y)+warp,14*y,31*z)
      c=mix(c,[150,166,87],bib*fade(.068,.193,x)*fade(.46,.77,wisps+.31*stroke))
      ao+=bib*(.22*stroke-.09*fringe+.12*(wisps-.5))
      ao-=bib*(.35*fade(1.04,1.257,y)+.18*fade(.21,.018,n[1]))
      if(z<.169 && y>.754){
        for(let i=0;i<3;i++){
          const v=z+i*.062+.024*sin(21*z+i*3)
          const dz=v-.147*Math.round(v/.147)
          const d=hypot(dz/.038,(y-.858-.085*i+.057*cos(z*7)-.32*dz+.006*brush)/.016)
          c=mix(c,[190,178,153],fade(1.45,.49,d)*fade(.064,.166,x))
        }
        c=mix(c,[250,232,185],fade(-.68,-.792,z))
      }
      c=mix(c,[36,32,52],fade(.634,.218,h))
      c=mix(c,[200,151,79],fade(.013,.004,abs(y-.113-.018*(z-(z>0?.33:-.45)))))
      const hoof=fade(.11,.098,y)
      const split=abs(x-.192)
      c=mix(c,mix([16,13,26],[58,46,61],fade(.006,.047,split)),hoof)
      rough-=.44*hoof
    }
    c=mix(c,mix([20,140,156],[222,198,129],gold),glow)
    return paint(c,n,ao*(1+brush)-1,grain,[glow*(.018+.27*gold),glow*.16,glow*(.165-.14*gold)],rough)
  }
  function pose(t,dt,pup){
    const a=t*Math.PI*2/3
    pup.pose.head={rot:[2*sin(a),5*cos(a),sin(a)]}
    pup.pose.tail={rot:[5*sin(a*2),9*cos(a*2),0]}
  }
  return {sampleSurface,pose}
})
