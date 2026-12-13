const guardianEye=require('./guardian-eye')
const guardian=require('../guardian')
module.exports=kit=>guardian(kit,{
  name:'Puffowl',seed:47,resolution:.0283,res:.0283,triangles:13000,
  bounds:{min:[-.79,-.08,-.72],max:[.79,1.34,.62]}
},({joint,ball,sweep,B,paint,mix,fade})=>{
  const {abs,sin,cos,hypot}=Math
  joint('body',[0,.45,0])
  joint('head',[0,.715,.056],.26)
  joint('wingL',[.315,.618,0],.18)
  joint('wingR',[-.315,.618,0],.18)
  joint('tail',[0,.33,-.25],.15)
  joint('legL',[.15,.214,.036],.13)
  joint('legR',[-.15,.214,.036],.13)
  ball('body',[0,.458,-.018],[.364,.36,.326])
  ball('head',[0,.864,.052],[.435,.292,.349])
  for(const s of [-1,1]){
    ball('head',[s*.16,.842,.306],[.211,.209,.118],.06)
    // Follow the convex face around each eye, stopping at the bridge.
    const rim=Array.from({length:23},(_,i)=>{
      const a=-2.46+i*4.92/22
      return [s*(.16+.164*cos(a)),.856+.17*sin(a),.366-.029*cos(a)]
    })
    sweep('head',rim,.037,.043,.034)
    sweep('head',[[0,.989,.37],[s*.084,1.026,.373],[s*.175,1.059,.345],[s*.327,1.027,.242],[s*.404,1.048,.145]],.061,.018,.054)
    sweep('head',[[s*.29,1.014,.087],[s*.347,1.094,.049],[s*.391,1.154,.026]],.064,.019,.016)
    sweep('head',[[s*.289,.992,-.029],[s*.413,1.021,-.12],[s*.454,1.076,-.204]],.067,.019,.015)
    sweep('head',[[s*.227,1.035,.045],[s*.372,1.14,-.062],[s*.442,1.247,-.219]],t=>.014+.068*sin(.75+t*2.39),0)
    sweep('head',[[s*.307,.986,.047],[s*.449,1.066,-.018],[s*.53,1.129,-.145]],.079,.012)
    sweep('head',[[s*.27,.812,.18],[s*.382,.776,.113],[s*.469,.82,.032]],.104,.014)
    const wing=s>0?'wingL':'wingR', leg=s>0?'legL':'legR'
    sweep(wing,[[s*.317,.606,0],[s*.448,.524,-.014],[s*.534,.442,-.074]],.116,.094)
    for(let i=0;i<4;i++){
      const z=.132-i*.09
      const tip=.457+i*.078
      sweep(wing,[[s*.411,.531,z],[s*(.46+i*.048),.412,z-.04],[s*(tip+.016),.313+i*.03,z-.109],[s*tip,.186+i*.039,z-.204]],t=>.019+.056*sin(.97+t*2.17),0,.009)
      sweep(wing,[[s*.396,.592,z],[s*(.494+i*.031),.487,z-.004],[s*(.487+i*.052),.356+.022*i,z-.066]],.071,.023,.01)
    }
    for(let i=0;i<3;i++){
      const x=.054+i*.098
      const z=-.309+.017*i*i
      sweep('body',[[s*x,.61,z+.059],[s*x,.512,z],[s*(x+.029),.393+.03*i,z+.005]],.083,.023,.014)
    }
    ball(leg,[s*.15,.191,.012],[.122,.129,.132])
    ball(leg,[s*.15,.079,.07],[.107,.078,.114])
    for(const i of [-1,0,1]){
      const x=s*.15+i*.078,z=.208-.021*abs(i)
      sweep(leg,[[s*.15+i*.048,.075,.112],[x,.064,z]],.053,.043,.012)
      sweep(leg,[[x,.069,z],[x+i*.009,.058,z+.039],[x+i*.016,.019,z+.071]],.037,.016,.006)
    }
  }
  for(let i=-2;i<=2;i++)
    sweep('tail',[[.046*i,.337,-.202],[.086*i,.28,-.4],[.112*i,.325,-.582+.044*abs(i)]],.086,.037,.012)
  for(let i=-2;i<=2;i++){
    const x=i*.097,z=.29-i*i*.013
    sweep('body',[[x,.562,z-.036],[x,.478,z],[x*1.14,.404+.015*abs(i)+.013*cos(3*i),z+.016]],.079,.032,.027)
  }
  ball('head',[0,.753,.446],[.045,.04,.053],.012)
  sweep('head',[[0,.859,.405],[0,.835,.472],[0,.798,.511],[0,.748,.507],[0,.734,.499]],.061,.014,.014)

  function sampleSurface([X,y,z],n){
    const x=abs(X),warp=B.n3(X*5,y*4,z*5)-.5
    const wing=x>.347 && y<.716
    const u=x+.038*sin(y*6+z*5)+.015*warp+(wing?.42*y:0)
    const v=z+(wing?-.58*y:.044*sin(y*8+x*4))
    const grain=B.n3(u*38,y*6,v*32)-.5
    const brush=.044*cos(67*u+28*v+3*warp)+.179*(B.n3(u*17,y*4,v*14)-.5)+.061*grain+.095*warp
    const h=y+brush*.13
    let c=mix([116,52,32],[181,103,42],fade(.16,1.06,h))
    let rough=.81
    if(wing||z<-.377){
      const band=cos((h-.32*x+.12*z+.025*cos(48*v))*34)
      c=mix([92,39,29],[183,93,33],fade(-.82,.67,band)*.44+.46*fade(.18,.54,h))
      c=mix(c,[218,150,65],fade(.67,1,band)*.58)
      // Trace the seams between adjacent shafts toward the trailing edge.
      if(wing){
        const drop=fade(.546,.214,y)
        const shaft=(.132-z-.175*drop)/.09
        const seam=fade(.24,.03,abs(shaft-Math.floor(shaft)-.5))
        c=mix(c,[66,29,23],seam*.53*fade(.54,.344,y))
      }
      const fold=fade(.55,.378,x)*fade(.29,.53,y)
      c=c.map(a=>a*(1-.25*fold-.24*fade(.55,.69,y)))
    }else if(y<.65){
      const bib=fade(.08,.21,z-.38*x+brush*.21)
      c=mix(c,[208,170,124],bib)
      // Stagger the rows and turn each crescent up at its ends.
      for(let i=0;i<4;i++){
        const pitch=.101+.009*sin(i*4)
        const dx=x-(i%2)*pitch*.5+.009*warp
        const t=(dx/pitch-Math.round(dx/pitch))*2
        const row=.239+.087*i+.42*x*x+.028*t*t+.009*sin(31*x+i)
        const arc=fade(1,.4,abs(t))*fade(.024,.005,abs(y+.003*warp-row))
        const back=fade(-.165,-.28,z)
        c=mix(c,[107,47,28],arc*(bib*.65+back*.54))
        c=mix(c,[219,139,64],back*fade(.034,0,abs(h-row-.034))*.44)
      }
      c=mix(c,[201,114,37],fade(.173,.103,h))
      c=mix(c,[48,38,42],fade(.203,.238,z)*fade(.127,.081,y))
      const chin=fade(.443,.625,y)*fade(-.3,.22,z)
      const underwing=fade(.196,.337,x)*fade(.3,.52,y)
      c=c.map(a=>a*(1-.45*chin-.28*underwing-.29*fade(.274,.134,y)-.35*fade(.061,0,y)))
    }else{
      const disc=hypot((x-.16)/.166,(y-.856)/.174)
      const face=fade(.19,.308,z)
      c=mix(c,[85,39,26],face*fade(1.39,1.18,disc))
      c=mix(c,[213,176,131],face*fade(1.22,1.05,disc))
      c=mix(c,[142,85,52],face*fade(.18,.02,abs(disc-.82))*.43)
      const dx=(x-.162)/.101,dy=(y-.868)/.116
      if(z>.31){
        const eye=guardianEye(Math.sign(X)*dx,dy,[169,81,22],[244,185,65],fade,mix,true)
        if(eye) return eye
      }
      c=mix(c,[63,35,35],face*fade(1.45,.95,hypot(dx,dy))*(.28+.72*fade(-.63,.25,dy)))
      const bill=fade(.408,.439,z)*fade(.077,.049,x)*fade(.906,.869,y)
      c=mix(c,mix([42,26,32],[71,43,32],fade(.794,.857,y)),bill)
      const lower=fade(.791,.756,y)*fade(.505,.474,z)
      c=mix(c,[91,46,27],bill*lower)
      rough-=bill*.32
      const leaf=fade(.312,.36,x+.69*(h-1.076)-.45*z)*fade(.953,1.045,y)
      c=mix(c,mix([63,85,46],[142,162,76],fade(1.01,1.24,h+.075*n[1])),leaf)
      const mantle=fade(-.095,-.228,z)*fade(1.117,.93,y)
      const arc=cos(49*x+1.3*sin(y*9))
      c=mix(c,[103,47,28],mantle*.38*fade(.028,.002,abs(y-.82-.026*arc)))
      c=mix(c,[227,145,67],mantle*.38*fade(.04,0,abs(y-.872-.026*arc)))
      const root=fade(.32,.38,x)*fade(1.144,1.048,y)
      c=c.map(a=>a*(1-.32*root*leaf-.19*face*fade(.05,0,abs(y-.965-.24*x))))
    }
    return paint(c,n,brush-.047,grain*.21,[0,0,0],rough)
  }
  function pose(t,dt,pup){
    const a=t*Math.PI*2/3
    pup.pose.head={rot:[2*sin(a),6*sin(a),5*cos(a)]}
    pup.pose.wingL={rot:[0,0,6+6*sin(a*2)]}
    pup.pose.wingR={rot:[0,0,-6-6*sin(a*2)]}
    pup.pose.tail={rot:[6*cos(a),0,0]}
  }
  return {sampleSurface,pose}
})
