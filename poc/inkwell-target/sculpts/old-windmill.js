const { workshop } = require('./town-cottage.js')
const { PI, sin, cos, abs, hypot, min, max, atan2 } = Math

module.exports = kit => {
  const id='old-windmill', name='The Old Windmill'
  function build(seed,options) {
    const {face,box,cast,sweep,beam,hoop,N,finish,range,rect,square,circle,sides,hash,clamp,mix}=workshop(kit,seed,{
      lime:[242,213,166],bed:[85,78,57],stone:[156,153,132],ashlar:[184,174,143],
      tile:[197,78,46],edge:[141,53,32],light:[255,187,69],iron:[67,64,68],
      linen:[216,170,109],rope:[151,101,54],stave:[168,97,54],shutter:[141,83,47]
    },{dark:.25,bed:.22,lime:1.17,stone:1.44,ashlar:1.53,tile:1.82,edge:.64,
      light:2.1,plank:1.6,linen:1.35,stave:1.55,iron:.86,shutter:1.4})

    const tau=2*PI, wall=y=>2.72-.098*y
    const polar=(a,y,r)=>[r*sin(a),y,r*cos(a)]
    function turn(tag,count,profile,side,ends=['dark','dark']) {
      sweep(tag,profile.map(([y,r])=>range(count,j=>polar(j*tau/count,y,r))),side,ends)
    }
    const pin=(x,y,z,r=.065,tag='iron')=>cast(tag,circle(x,y,r,6),z,.056)
    turn('lime',32,[[0,wall(0)],[7.99,wall(7.99)]],undefined,['bed','dark'])

    // Stagger the joints and let the upper courses break through the limewash in patches.
    function block(tag,outline,back,front,key,lean=0) {
      const center=outline.reduce(([x,y],[u,v])=>[x+u/4,y+v/4],[0,0])
      const q=outline.map(([x,y],i)=>[x+.051*(hash(key+i)-.5),y===0?0:y+.043*(hash(key-i)-.5)])
      if(tag==='stone' && center[1]<3 && hash(key+12)<.69) {
        const i=hash(key+18)<.5?2:3
        q.splice(i,1,mix(q[i],q[i-1],.21),mix(q[i],q[(i+1)%4],.19))
      }
      sweep(tag,[[back,0],[front-.075,0],[front,1]].map(([z,cut])=>
        q.map(([x,y],i)=>{
          const c=cut*(.067+.034*hash(key+7*i))
          const X=x+Math.sign(center[0]-x)*c, Y=y+Math.sign(center[1]-y)*c
          return [X,Y,z-lean*(Y-center[1])]
        })),(_,i)=>i===1?'bed':tag,['bed',tag])
    }
    const courses=[0,.54,1.06,1.53,1.99,2.42]
    for(let i=0;i<5;i++) {
      const b=courses[i], h=courses[i+1]-b, y=b+h/2, r=wall(y), count=19-i%2
      const start=Math.asin(1.16/r)
      let a=start
      for(let j=0;j<count;j++) {
        const k=100*i+j, t=j===count-1?tau-start:start+(tau-2*start)*(j+(.78+.44*(i%2))+.22*hash(k))/count
        if(i<3 || (i===3?sin(j*1.5)+hash(k)>.04:hash(k)>.78)) {
          face((a+t)/2)
          block('stone',rect(0,y,2*(r+.075)*Math.tan((t-a)/2)-.016,i?h-.008:h),r-.15,r+.096+.064*hash(k+55),k,.098)
        }
        a=t
      }
    }
    for(const [a,y] of [[-.41,3.94],[-.56,4.27],[.16,5.78],[.89,3.9],[1.88,5.77],
      [2.85,5.77],[2.96,5.44],[4.3,5.76],[5.35,5.76]]) {
      face(a)
      block('stone',rect(0,y,.56,.32),wall(y)-.15,wall(y)+.063,y*573,.098)
    }

    // Bent knees follow the taper of the tower. The gallery is carried on radial brackets.
    for(const [y,r,h] of [[3.49,2.61,.42],[6.28,2.32,.396],[7.89,2.82,.27]]) {
      turn('oak',24,[[y-h/2,r-.054],[y-h/2+.055,r],[y+h/2-.05,r],[y+h/2,r-.044]],
        (_,i)=>i===2?'oak':'trim')
    }
    function upright(angle,base,top,width,depth,offset=0) {
      face(angle)
      sweep('oak',[base,top].map(y=>square(0,y,wall(y)+offset,width,depth)))
    }
    for(let i=0;i<6;i++) {
      const a=i*PI/3
      upright(a+PI/6,1.52,3.45,.31,.33,.044)
      for(const s of sides) {
        sweep('oak',range(5,j=>{
          const t=j*PI/8, y=2.29+.99*sin(t)
          return rect(0,0,.174,.19).map(([u,v])=>
            polar((s*.88*(1-cos(t))+u*cos(t))/wall(y),y-s*u*sin(t),wall(y)+.033-v))
        }))
      }
      pin(0,3.48,2.619,.081)
      upright(a,3.55,6.23,.255,.278)
      pin(0,6.27,2.325,.081)
      if(i===0 || i===5) continue
      sweep('oak',range(6,j=>{
        const y=3.56+.91*j/5
        return rect(0,0,.239,.19).map(([u,v])=>polar(j*PI/15,y+u,wall(y)+.026+v))
      }))
    }
    for(let i=0;i<12;i++) {
      upright(i*PI/6,6.37,7.87,.218,.255,.03)
      sweep('oak',range(5,j=>{
        const a=j*PI/8
        return rect(0,0,.19,.18).map(([x,z])=>
          [x,6.62+1.16*sin(a)+z*sin(a),2.13+.605*(1-cos(a))-z*cos(a)])
      }))
    }

    face(0)
    function arch(tag,b,y,r,z,d) {
      cast(tag,[[-r,b],[r,b],...range(11,i=>[r*cos(PI*i/10),y+r*sin(PI*i/10)])],z,d)
    }
    arch('dark',0,1.66,1.151,2.656,.228)
    arch('plank',.015,1.66,.789,2.749,.085)
    for(const s of sides) for(let i=0;i<4;i++)
      block('ashlar',rect(.994*s,.206+i*.415,.413,.412),2.181,2.926+.03*hash(s*i),33+s*i)
    for(let i=0;i<7;i++) {
      const point=(j,r)=>[r*cos(j*PI/7),1.66+r*sin(j*PI/7)]
      const r=i===3?1.29:1.215, d=i===3?.745:.798
      block('ashlar',[point(i,d),point(i,r),point(i+1,r),point(i+1,d)],2.13,i===3?3.012:2.93,87+i)
    }
    for(const y of [.57,1.672]) {
      box('iron',-.221,y,2.824,1.2,.178,.08)
      cast('iron',[[.225,0],[.399,-.147],[.563,0],[.399,.147]]
        .map(([x,v])=>[x,y+v]),2.832,.08)
      for(const x of [-.62,-.199,.388]) pin(x,y,2.875,.039,'bronze')
    }
    pin(.49,1.22,2.837,.13)
    pin(.49,1.217,2.899,.063,'brass')
    hoop('iron',.49,1.087,2.924,.134,.062,.072,10)

    const windows=[]
    for(let j=0;j<5;j++) {
      const a=(j+.5)*PI/3, b=4.063+.113*j, y=b+.741, z=wall(b)
      windows.push({a,b})
      face(a)
      arch('oak',b-.06,y,.434,z-.021,.31)
      arch('light',b,y,.303,z+.136,.03)
      box('oak',0,b+.504,z+.176,.071,1.067,.079)
      box('oak',0,b+.479,z+.17,.65,.073,.085)
      box('trim',0,b-.069,z+.089,.974,.17,.411)
      sweep('trim',range(9,i=>rect(.414,0,.152,.219)
        .map(([r,d])=>[r*cos(i*PI/8),y+r*sin(i*PI/8),z+.096-d])))
    }

    // The windshaft stays coaxial with the separate rotor after WorldGlbLoader centers the bounds.
    face(0)
    for(const s of sides) {
      box('oak',.407*s,7.073,2.317,.271,1.431,.697)
      sweep('trim',[[6.372,2.23],[6.803,3.318]].map(([y,z])=>square(.34*s,y,z,.208,.414)))
      pin(.412*s,6.623,2.676,.084)
    }
    const axle=(tag,z,Z,r,n=16)=>cast(tag,circle(0,7,r,n),(z+Z)/2,Z-z)
    axle('dark',1.87,2.96,.661)
    axle('trim',2.53,3.919,.515,12)
    axle('iron',2.86,3.121,.596)
    axle('iron',3.741,3.999,.598)
    axle('bronze',3.965,4.028,.542)
    axle('iron',3.96,4.391,.209)
    axle('iron',4.302,4.438,.478)
    axle('bronze',4.424,4.479,.268,12)
    axle('iron',4.45,4.52,.185,8)
    for(let i=0;i<8;i++) pin(.376*cos(i*PI/4),7+.376*sin(i*PI/4),4.451,.048,'brass')

    // Overlapping clay courses with a flared skirt, irregular toes and a rolled drip edge.
    const roof=t=>.294+1.831*t+.85*t*t*t, level=t=>11.447-3.418*t
    turn('dark',16,range(5,i=>[level(1-i/4)-.105,roof(1-i/4)-.086]))
    const counts=[30,27,24,21,18,15,12,9]
    for(let i=0;i<counts.length;i++) {
      const count=counts[i], t=1-i/8, T=t-.15
      for(let j=0;j<count;j++) {
        const k=i*113+j, toe=.062*(hash(k)-.5), R=roof(t)+.054*hash(k+31)
        face((j+.49*(i%2))*tau/count)
        sweep('tile',sides.map(s=>{
          const y=level(t)+toe+.03*(hash(k+s)-.5)
          return [[level(T),roof(T)+.027],[y+.064,R],[y+.009,R+.009],[y-.079,R-.063],[level(T)-.118,roof(T)-.066]]
            .map(([Y,r])=>polar(s*(PI/count-.003),Y,r))
        }),j=>j===0?'tile':j===3?'dark':'edge',['edge','edge'])
      }
    }
    face(0)
    turn('iron',12,[[11.359,.389],[11.439,.412],[11.511,.329],[11.8,.043]],undefined,['dark','iron'])

    // Loft loading door, hoist beam and pitched canopy at the back of the mill.
    face(PI)
    cast('lime',[[-.617,8.409],[.617,8.409],[.617,9.498],[0,10.147],[-.617,9.498]],1.905,1.65)
    box('shutter',0,9.041,2.744,1.118,1.062,.105)
    box('trim',0,8.547,2.771,1.417,.177,.354)
    box('oak',0,9.487,2.739,1.217,.158,.211)
    box('trim',0,8.36,2.77,.356,.316,1.62)
    beam('oak',0,7.375,0,8.35,2.183,.255,.25)
    for(const s of sides) {
      box('oak',s*.545,9.018,2.764,.153,1.035,.218)
      beam('oak',0,10.127,s*.851,9.341,2.031,.198,1.964)
      beam('trim',0,10.11,s*.825,9.325,3.004,.111,.12)
      for(let j=0;j<4;j++) {
        const z=1.631+.429*j
        for(let i=0;i<2;i++) beam('tile',s*.417*i,10.274-.387*i,s*(.417*i+.506),9.841-.387*i,z,.136,.432)
      }
      pin(.38*s,8.82,2.808,.047)
    }
    cast('edge',circle(0,10.242,.142,8),2.252,1.825)

    face(0)
    const bx=2.662,bz=1.633
    function barrel(tag,profile) {
      sweep(tag,profile.map(([y,r])=>range(12,j=>[bx+r*sin(j*PI/6),y,bz+r*cos(j*PI/6)])))
    }
    barrel('stave',[[0,.458],[.321,.566],[.746,.613],[1.125,.579],[1.46,.491],[1.46,.422],[1.395,.412]])
    for(const [y,r] of [[.321,.58],[1.141,.594]])
      barrel('iron',[[y-.074,r],[y+.074,r+.004]])

    // Balance the left sack against the barrel so the loader keeps the shaft at X = 0.
    const sacks=[[-1.81,2.565,1.13,.19],[1.773,2.446,1.06,-.197],[-2.7121,1.733,1.082,-.14]]
    for(const [x,z,h,lean] of sacks) {
      const bag=(tag,profile)=>sweep(tag,profile.map(([y,r])=>range(9,j=>{
        const a=j*tau/9, w=h*r*(1+.059*sin(4*a+y*3))
        return [x+lean*y+w*sin(a),h*y+(y>1.08?.033*sin(4*a+x):0),z+.861*w*cos(a)]
      })))
      bag('linen',[[0,.408],[.16,.481],[.61,.393],[.761,.316],[.937,.136],[1.084,.246],[1.035,.119]])
      bag('rope',[[.891,.203],[.974,.194]])
      for(const s of sides) beam('rope',x+lean,h*.947,x+lean+s*.138,h*.807,z+.171,.051,.058)
    }

    for(const [x,z,w,h] of [[-.39,3.078,.754,.397],[.403,3.103,.76,.437],[-.758,3.416,.55,.311],[.023,3.521,.86,.39],[.777,3.451,.567,.309]]) {
      sweep('stone',[[0,0],[.092,.126]].map(([y,c])=>square(x,y,z,w-c,h-c)))
    }

    return finish(id,name,options,(m,{tag,x,y,z,n,a,b,w,h,D,edge,key,variation,wash,dab,grain,stroke})=>{
      const r=hypot(x,z), angle=atan2(x,z)
      if(tag==='tile'||tag==='edge') {
        const hue=hash(key*17)
        m.rgb=mix([143,47,33],[197,89,54],hue)
        const toe=clamp(1-(w-a)*13), joint=clamp(1-D*16)
        m.light=.956+.23*wash+.138*stroke+.12*dab+.07*grain
        if(tag==='tile') {
          m.light*=(.37+.63*clamp((a-.052)*4.36))*(1-.58*joint+.148*toe)
          m.dv+=.32*joint*(b<h/2?-1:1)
        } else m.light*=.58+.31*n[1]
      } else if(tag==='lime') {
        const stain=N(x*3,y*1.41,z*3)+.41*dab+.17*grain
        m.rgb=mix([166,112,72],[240,216,178],.696+.44*stain+.46*wash)
        const band=min(abs(y-3.49)-.209,abs(y-6.28)-.196,7.75-y)
        const post=abs(sin(angle*(y>6.28?6:3)+(y<3.49?PI/2:0)))*.733
        let dist=min(band,post-.13)
        if(y<3.49 && z>0) dist=min(dist,hypot(x,max(0,y-1.66))-1.205)
        if(y>3.49&&y<6.28) for(const win of windows) {
          const dx=2*r*sin((angle-win.a)/2)
          dist=min(dist,hypot(dx,max(0,y-win.b-.74),min(0,y-win.b))-.426)
        }
        if(y<7.99) {
          m.ao=(.51+.49*clamp(dist*2.84))*(1-.45*clamp((y-6.818)*1.1))
          if(y<2.65) m.rgb=mix(m.rgb,[103,95,68],clamp((1.639-y+.39*wash+.17*dab)*4))
        }
      } else if(tag==='ashlar'||tag==='stone') {
        const arch=tag==='ashlar'
        m.rgb=mix([84,88,86],arch?[195,182,148]:[167,161,133],.535+.62*variation+.36*wash)
        const moss=N(x*4,y*2.9,z*4)+.5*dab+.23*grain+.39*clamp(1-y*.537)+.16*clamp(1-edge*12)
        m.rgb=mix(m.rgb,mix([63,75,29],[143,146,49],.45+dab+.48*stroke),clamp((moss-.327)*5))
        const wear=clamp(1-abs(edge-.043+.023*grain)*21)
        m.light=(.97+.15*stroke+.22*dab+.128*grain+.117*wear)*(min(w,h)<.18?.72+.24*n[1]:1)
        m.dv+=.26*dab
      } else if(tag==='light') {
        const hot=clamp(.99-.66*hypot(a/w-.5,b/h-.5)+.13*dab)*(.39+.61*clamp(edge*10))
        m.rgb=mix([221,94,20],[255,221,115],hot)
        m.emission=[1.53,.62,.099].map(c=>c*hot)
        m.roughness=.34
      } else if(tag==='iron') {
        const radial=hypot(x,y-7)
        const lip=z>4.3?clamp(1-abs(radial-.445)*29):clamp(1-edge*31)
        m.light*=.92+.41*lip+.18*n[1]+.26*stroke
        if(z>4.3 && radial<.305) m.light*=.78
      } else if(tag==='oak'||tag==='trim') {
        const d=min(abs(y-3.49)-.2,abs(y-6.28)-.2,7.765-y)
        if(d>0 && y<7.77) m.ao=.68+.32*clamp(d*4)
        if(y>6.5 && y<7.65 && z>3) m.ao=.58+.42*clamp(min(z-3.12,3.74-z)*5)
      } else if(tag==='plank'||tag==='shutter'||tag==='stave') {
        const barrel=tag==='stave', door=tag==='plank'
        const u=barrel?atan2(x-bx,z-bz)*9:(x+.004*wash)*PI/(door?.224:.24)
        const d=abs(sin(u))
        m.light*=(1-.72*clamp(1-d*3.5)+.16*clamp(1-abs(d-.414)*5))*(.79+.22*N(u*3,y,3)+.18*wash+.097*sin(u*11+wash*3))
        if(door) {
          m.ao=.48+.52*clamp((.793-hypot(x,max(0,y-1.66)))*5)
          if(x<.465) m.ao*=.42+.58*clamp((min(abs(y-.57),abs(y-1.672))-.067)*8)
        }
        if(barrel) m.ao=.51+.49*clamp((min(abs(y-.321),abs(y-1.141))-.058)*9)
        m.du+=.44*clamp(1-d*2.5)
      } else if(tag==='linen') {
        const [X,Z,H,L]=sacks.find(([X,Z])=>hypot(x-X,z-Z)<.724)
        const u=atan2(x-X-L*y/H,z-Z), v=y/H
        const fold=sin(u*8+v+wash)*clamp((v-.45)*2)
        m.light=.839+.19*wash+.13*dab+.131*grain+.18*fold
        const seam=hypot((u-.197)*.41,v-.49)
        if(abs(seam-.181)<.018 && sin(atan2(v-.49,u*.41-.081)*13)>-.19) m.light*=.57
        m.du+=.23*fold
      }
    })
  }
  return {id,name,seed:73,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
