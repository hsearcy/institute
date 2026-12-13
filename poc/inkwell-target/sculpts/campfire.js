const meadow=require('./meadow')
module.exports=kit=>{
  const {sin,cos,abs,hypot,PI,max,atan2}=Math
  function build(seed,options){
    const {B,S,sweep,loft,oval,finish,mix,clamp}=meadow(kit,seed)
    S.ball([0,.08,0],[.54,.09,.54],[1,2,3])
    loft('ash',36,[[0,.51],[.07,.568],[.139,.479],[.165,.24]],([x,y,z])=>[x,y*(.89+.24*B.n3(x*12,4,z*12)),z])
    const round=t=>Math.sign(t)*abs(t)**.72
    for(let i=0;i<9;i++){
      const a=i*2*PI/9+.05, h=.211+.036*cos(3.6*i)
      sweep({stone:i},16,[[0,.86],[.19,.99],[.55,1],[.83,.92],[.97,.7],[1,.37]],([v,r],t)=>{
        const u=.215*round(sin(t))*r*(1+.11*cos(t))
        const d=.651+.19*round(cos(t))*r+.013*sin(i+t*3)
        return [d*sin(a)+u*cos(a),v*(h+.023*sin(2*t+i)),d*cos(a)-u*sin(a)]
      })
      for(let j=0;j<2;j++){
        const t=a+.15*j
        oval('coal',[.38*sin(t),.147,.38*cos(t)],[.069,.036+.018*cos(i),.063],8,4)
      }
    }
    // Two split billets on each tier leave a hollow around the ember.
    for(let i=0;i<4;i++){
      const a=.74+(i>>1)*PI/2, offset=(i%2?1:-1)*.182, level=i<2?.195:.316
      const log={a,offset,level}
      sweep(log,14,[[-.458,.77],[-.442,1],[-.24,1],[.015,.91],[.26,1],[.432,1],[.451,.77]],([l,r],t)=>{
        const d=offset+.098*r*cos(t)*(1+.085*cos(t*5))
        const y=level+.079*r*max(-.66,sin(t))+.065*l
        return [l*sin(a)+d*cos(a),y,l*cos(a)-d*sin(a)]
      })
    }
    for(let i=0;i<5;i++){
      const a=i*PI/2+.3, r=i===4?.14:.071, d=i===4?0:.133
      loft('crystal',7,[[.226,r*.58],[.379,r],[i===4?.574:.481+.036*cos(i),.88*r],[i===4?.707:.587+.052*cos(i),.006]],
        ([x,y,z],t)=>[x+(d||-.026)*sin(a)*y*2.96,y+.012*cos(t*3),z+d*cos(a)*y*2.96])
    }
    return finish('Healing campfire',options,(tag,[x,y,z],n,w,b,g)=>{
      const r=hypot(x,z), heat=clamp(1.4-r*2+.38*b)
      let c,ao=1,e
      if(tag==='crystal'){
        const t=clamp((y-.351)*2.9+.3*b+.21*n[0])
        c=mix([231,47,7],[255,232,89],t)
        e=[.79+t,.045+.71*t*t,.006+.17*t**4]
      }else if(tag==='ash'||tag==='coal'){
        const fire=clamp(.21+heat*.57+b*1.7+w+.29*g)
        c=mix([55,33,33],[250,88,16],fire)
        e=[fire,.23*fire**3,.008*fire]
      }else if(tag.stone!==undefined){
        const light=clamp(y*3.1+.19*sin(tag.stone*7)+.26*n[1]+w+.31*b)
        c=mix([56,51,57],[163,152,123],light)
        const moss=clamp((w+.43*b+.23*g+.37*n[1]+.25*sin(tag.stone*5)-.23)*6)
        c=mix(c,mix([51,69,38],[122,141,58],light*.82+b),moss)
        c=mix(c,[245,93,31],clamp((.63-r)*5)*.75)
        ao=.57+.43*clamp(y*8)
      }else{
        const {a,offset,level}=tag
        const l=x*sin(a)+z*cos(a), u=x*cos(a)-z*sin(a)-offset,v=y-level-.065*l
        const angle=atan2(v,u), grain=B.n3(cos(angle)*9,sin(angle)*9,l*5)
        c=mix([47,22,19],[144,67,29],grain+.33*w)
        if(abs(l)>.437){
          const rings=hypot(u+.01,v)+.006*w
          c=mix([140,66,31],[232,152,70],.58+.32*sin(331*rings)+.27*b)
          if(rings>.071||abs(sin(3*angle))<.095&&rings>.032)c=[77,35,24]
        }
        c=mix(c,[242,69,11],heat*.31)
        const ember=heat**4*(.06+.46*clamp(6*grain-4))
        e=[ember,.093*ember,0]
        ao=.72+.28*clamp(y*4-.42)
      }
      return [c,e,ao]
    })
  }
  return {id:'campfire',name:'Healing campfire',seed:72,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
