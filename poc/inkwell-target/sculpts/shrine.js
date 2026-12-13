const meadow=require('./meadow')
module.exports=kit=>{
  const {PI,sin,cos,atan2,hypot,abs,max,min}=Math
  function build(seed,options){
    const {B,S,loft,sweep,stem,oval,finish,mix,clamp}=meadow(kit,seed)
    S.ball([0,.13,0],[1.24,.14,1.24],[1,2,3])
    const square=t=>Math.sign(t)*abs(t)**.36
    const chip=([x,y,z],a)=>[x+.018*sin(13*z+5*y),max(0,y+.016*sin(7*a)*min(1,y*7)),z+.017*cos(x*14+y)]
    loft('step',48,[[0,1.246],[.039,1.289],[.117,1.285],[.165,1.236],[.17,1.12]],chip)
    loft('step',48,[[.14,1.081],[.179,1.119],[.258,1.113],[.302,1.07],[.31,.977]],chip)
    loft('altar',32,[[.277,.504],[.335,.542],[.37,.531],[.416,.438],[.471,.435],[.512,.508],[.572,.516],[.615,.464]],
      ([x,y,z])=>[x,y,z+.083])
    // The stones run along a semicircle. Narrow end rings bevel each joint.
    const base=.802, radius=.88, back=-.426
    for(let i=0;i<9;i++){
      const key=i===4
      const width=key?.225:.151+.018*cos(i*5)
      const depth=key?.254:.173+.012*sin(i*4)
      sweep({i,width},16,[[.004,.84],[.092,1],[.5,1.025],[.908,1],[.996,.84]],([t,f],a)=>{
        const angle=(i+t)*PI/9
        const r=radius+width*f*square(sin(a))+.01*sin(5*a+i+3*t)
        return [r*cos(angle),base+r*sin(angle),back+depth*f*square(cos(a))]
      })
    }
    for(const s of [-1,1]){
      const column=(rows)=>sweep('pier',12,rows,([y,r],a)=>[s*radius+r*square(sin(a)),y,back+r*square(cos(a))])
      column([[.154,.174],[.21,.213],[.36,.211],[.409,.166],[.421,.145]])
      column([[.39,.138],[.433,.169],[.683,.157],[.712,.143]])
      column([[.689,.168],[.72,.203],[.787,.211],[.813,.153]])
      for(let j=0;j<2;j++){
        const vine=[]
        for(let i=0;i<8;i++){
          const t=i/7,a=(.179+.047*j)*(1-t)*PI
          const x=s*((1.015-j*.235)*cos(a)+.052*sin(i*1.6+j))
          const y=base+1.04*sin(a)-(.41+.18*j+.114*s)*t
          const z=back+.192+.061*sin(t*PI)
          vine.push([x,y,z,.026-.014*t])
          if(i%2===0||i===7)continue
          for(const side of [-1,1]){
            const u=.085*side
            stem('leaf',6,[[x,y,z,.012],[x+u,y-.063,z+.03,.067,.022],[x+1.44*u,y-.163,z+.044,.006]])
          }
        }
        stem('vine',6,vine)
      }
      for(let i=0;i<4;i++){
        const a=.28+i*.174
        oval('moss',[s*1.008*cos(a),base+1.014*sin(a),back+.031],[.121,.095,.196],8,4)
      }
    }
    function paint(tag,[x,y,z],n,w,b,g){
      const r=hypot(x,z), angle=atan2(x,z)
      const stain=B.n3(6*x,4*y,7*z)-.5
      let tone=.42+.44*n[1]+.43*w+.36*stain+.19*b
      let ao=.69+.31*clamp(y*3),teal=0,gold=0,shade=0
      if(tag==='leaf'||tag==='moss'||tag==='vine'){
        const green=tag==='vine'?[57,71,33]:mix([34,70,42],[125,151,61],tone+.6*b+.12)
        return [green,undefined,.91+.1*sin(y*21)]
      }
      if(tag==='step'){
        const top=y>.169, line=abs(sin(angle*(top?6:8)+(top?.68:0)+.033*b))
        shade=clamp((.093-line)*12)*clamp((r-.49)*4)
        ao*=(.65+.35*clamp((r-(top?.5:1.107))*10))*(.64+.36*clamp(min(abs(y-.16),abs(y-.012))*18))
        if(top&&y>.286&&abs(r-.776)<.016)teal=.48
      }else if(tag==='altar'){
        const d=hypot(x,z-.083),a=atan2(x,z-.083)
        ao*=.7+.29*clamp(abs(y-.45)*17)
        if(y>.594){
          ao*=.78
          gold=abs(d-.391)<.012||d<.062?1:0
          teal=d>.09&&d<.34&&abs(sin(a*6))<.72-abs(d-.22)*5?1:0
        }else{
          gold=abs(y-.492)<.012?1:0
          teal=abs(y-.543)+.046*abs(sin(8*a))<.026?1:0
        }
      }else if(tag==='pier'){
        ao*=.68+.32*clamp(min(abs(y-.405),abs(y-.7))*12)
        gold=abs(y-.737)<.011?1:0
      }else{
        const {i,width}=tag
        const a=atan2(y-base,x)-(i+.5)*PI/9
        const v=hypot(x,y-base)-radius,u=a*radius
        const edge=min(width-abs(v),.154-abs(u))
        shade=.61*clamp((.043-edge)*25)
        tone+=.15*cos(5*i)
        if(abs(z-back)>.135){
          if(i===4){
            const d=hypot(u,v)
            shade=max(shade,.8*clamp((.139-d)*41))
            gold=d<.064||abs(d-.086)<.011?1:0
            teal=d>.106&&d<.158&&abs(sin(4*atan2(u,v)))<.39?1:0
          }else{
            const q=v+u*.39
            const leaf=abs(q)+.51*abs(u)
            shade=max(shade,.85*clamp((.086-leaf)*48))
            teal=abs(leaf-.055)<.013||abs(q)<.008&&abs(u)<.094?1:0
            gold=abs(v+.109)<.009?1:0
          }
        }
      }
      let c=mix([62,65,76],[155,148,128],tone)
      const moss=clamp((.18*n[1]+w+.44*stain+.31*b+.24*g-.19)*6)
      c=mix(c,mix([51,74,38],[111,130,59],tone+b),moss*(tag==='altar'?.23:1))
      c=mix(c,[44,156,133],teal)
      c=mix(c,[248,172,64],gold)
      return [c,[.028*teal+.43*gold,.27*teal+.183*gold,.209*teal+.021*gold],ao*(1-.63*shade)]
    }
    return finish('Meadow shrine',options,paint)
  }
  return {id:'shrine',name:'Meadow shrine',seed:49,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
