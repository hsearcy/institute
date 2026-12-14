const {fade,mix}=require('../sculpt-finish')
const {sin,cos,PI,abs,min,max,floor}=Math
const clamp=t=>min(1,max(0,t))

module.exports=({makeBuilder,makeSculpt,KIT:K})=>{
  const {V}=K
  const name='Silver Birch'
  // Centre, spread and warmth of each spray, from the low forks to the leader.
  const crowns=[
    [[-1.26,3.09,.38],[.82,.60,.7],.09],
    [[1.25,2.88,-.37],[.74,.565,.71],-.08],
    [[-.48,4.24,-1.17],[.86,.74,.78],-.16],
    [[1.35,4.13,.05],[.78,.62,.80],-.05],
    [[-1.16,4.58,.2],[.92,.69,.84],.06],
    [[.65,4.32,.91],[.655,.47,.64],.04],
    [[.99,5.05,-.38],[.78,.65,.76],.06],
    [[-.13,5.64,.04],[1.015,.73,.93],.14]
  ]

  function build(seed,options){
    const B=makeBuilder(seed,[0x776351,0xd5c3a2,0xfff6db,0x78762e,0xc2bd43,0xffed73])
    const S=K.sculpt(makeSculpt(B)), {rr,n3}=B
    function limb(path,r,end){
      S.tube(path,r,end,[0,1,2],{g:1,k:.085,res:.047})
    }
    limb([[0,0,0],[.01,.38,.02],[-.036,1.2,.035],[.01,1.82,-.02]],.253,.15)
    limb([[.01,1.82,-.02],[-.08,2.47,-.04],[-.14,3.1,.02],[-.06,3.69,0],
      [.03,4.38,-.035],[-.04,4.92,.02],[-.26,5.64,.1]],.15,.059)
    for(let i=0;i<6;i++){
      const a=i*PI/3+.28,r=rr(.35,.46)
      limb([[0,.62,0],[.23*sin(a),.16,.23*cos(a)],[r*sin(a+.12),-.025,r*cos(a+.12)]],.126,.078)
    }
    limb([[-.02,1.81,0],[.38,2.13,-.12],[.62,2.35,-.23],[.99,3.01,-.44]],.1,.052)
    limb([[.59,2.32,-.23],[1.11,2.48,-.22],[1.46,2.9,-.31]],.067,.049)
    limb([[-.06,2.05,0],[-.5,2.4,.09],[-1.03,2.58,.26],[-1.45,3.15,.42]],.1,.052)
    limb([[-.54,2.42,.1],[-.79,2.81,.39],[-.87,3.11,.6]],.072,.048)
    limb([[-.11,2.73,0],[-.26,3.15,-.54],[-.63,3.97,-1.03]],.091,.053)
    limb([[-.13,2.85,0],[.32,3.37,.04],[.87,3.65,.02],[1.25,4.1,.12]],.094,.051)
    limb([[.32,3.37,.04],[.63,4.13,-.26],[.88,5.1,-.57]],.087,.053)
    limb([[-.11,3.06,0],[-.47,3.58,.09],[-.84,3.82,.12],[-1.15,4.56,.13]],.095,.054)
    limb([[-.82,3.82,.12],[-1.21,3.92,-.09],[-1.54,4.48,-.18]],.073,.049)
    limb([[-.08,3.45,.02],[.21,3.82,.64],[.65,4.35,.93]],.083,.053)
    limb([[0,4.53,0],[.29,4.92,.04],[.37,5.62,.23]],.076,.05)

    crowns.forEach(([center,radii],i)=>{
      const sprig=(x,y,z,w,h,d,ax)=>{
        const p=[x,y,z].map((v,j)=>center[j]+v*radii[j])
        const r=[w,h,d].map((v,j)=>v*radii[j])
        S.ball(p,r,[3,4,5],{tag:i+1,g:2,k:.113,res:.075,ax})
      }
      sprig(0,0,0,.8,.83,.8)
      for(const [count,reach,lift,size] of [[15,.77,-.245,.201],[11,.709,.215,.244],[7,.49,.575,.251]]){
        for(let j=0;j<count;j++){
          const a=i+2*PI*j/count+lift+rr(-.11,.11), r=size*rr(.86,1.12)
          const lean=.43-.52*lift
          const up=V.norm([-lean*sin(a),1,-lean*cos(a)]), side=[cos(a),0,-sin(a)]
          sprig(reach*sin(a),lift+rr(-.195,.155),reach*cos(a),r,(1.89-.43*lift)*r,r,[side,up,V.cross(side,up)])
        }
      }
    })
    if(!options){
      S.bake()
      return B.finish({cam:{target:[0,3.2,0],dist:13.8,pitch:.12,yaw:.35}})
    }
    const {sdf}=S.modelSource().field, resolution=.07
    // Keep the narrow forks clear of grid corners during simplification.
    const topology=K.model.fromSdf((x,y,z)=>{
      const d=max(-y,sdf(x,y,z))
      return d<0?min(d,-.0005):max(d,.0005)
    },{resolution,method:'tetrahedra',bounds:{min:[-2.36,-.14,-2.24],max:[2.36,6.84,2.2]}})
    const {points,triangles}=K.procedural.geometry.simplifyQEM({points:topology.points,triangles:topology.faces},
      {target:options.targetTriangles??5500,maxPairs:4400000,minNormal:.18})
    const mesh=K.model.fromSculpt(S,{name,fur:false,topology:{points,faces:triangles,closed:true}})
    mesh.points=mesh.points.map(([x,y,z])=>[x,y<.012?0:y,z])

    // Paint overlapping oval leaves in the local tangent plane of each crown.
    const leaves=Array.from({length:182},(_,i)=>{
      const axis=B.fib(i,182), side=V.norm(V.cross([0,1,0],axis)), down=V.cross(side,axis)
      const tilt=rr(-1.34,1.34)
      const along=V.add(V.mul(down,cos(tilt)),V.mul(side,sin(tilt)))
      return {axis,along,across:V.cross(axis,along),length:rr(.19,.285),width:rr(.092,.138),tone:rr(-.14,.24)}
    })
    mesh.sampleSurface=([x,y,z],n)=>{
      const i=mesh.tagAt([x,y,z])-1
      const grain=n3(45*x,52*y,45*z)-.5
      let rgb,roughness
      if(i>=0){
        const [center,radii,warmth]=crowns[i]
        const local=[x,y,z].map((v,j)=>(v-center[j])/radii[j])
        const dir=V.norm(local)
        n=V.norm(mix(n,dir,.55))
        const light=.29+.38*local[1]+warmth+.4*(V.len(local)-.9)+.2*(n3(x*4,y*5,z*4)-.5)
        let tone=light-.13
        for(const leaf of leaves){
          if(V.dot(dir,leaf.axis)<.94) continue
          const u=V.dot(dir,leaf.across)/leaf.width, v=V.dot(dir,leaf.along)/leaf.length
          const edge=1-u*u-v*v
          if(edge<-.09) continue
          tone=light+leaf.tone+.12*edge-.08*v-.055*fade(.13,-.08,edge)
          n=V.norm(V.mad(V.mad(n,leaf.across,.32*u),leaf.along,.18*v))
          break
        }
        tone+=.06*grain
        rgb=mix([71,72,28],[140,139,45],clamp(tone*1.65))
        rgb=mix(rgb,[192,181,76],clamp((tone-.54)*2.1))
        roughness=.76
      } else {
        const fiber=n3(24*x,2*y,24*z)-.5
        const row=floor(y*6.5), a=row*2.4, t=x*cos(a)+z*sin(a)
        const h=y*6.5-row-.46+.19*sin(row*37)+.18*sin(4*t+row)+.07*grain
        const trunk=fade(.44,.19,Math.hypot(x,z))
        const tip=clamp((t-.009+.061*sin(81*row))*6.5)
        const mark=trunk*tip+(1-trunk)*clamp(3.6*(n3(6*x,row,6*z)-.48))
        const cut=abs(h)-mark*(.15+.095*cos(row*7))
        const ink=fade(.055,-.03,cut)*fade(0,.29,mark)
        rgb=mix([114,91,71],[218,202,172],clamp(.7+.76*fiber+.15*grain-.49*fade(.62,0,y)))
        const dash=fade(.042,.008,abs(h+.27))*fade(.07,.025,abs(t-.14))
        rgb=mix(rgb,[74,54,39],max(.64*dash,ink))
        const shade=.99-.26*fade(2.2,4.2,y)-.14*fade(.41,0,y)-.07*(1-trunk)
        rgb=rgb.map(c=>c*shade)
        n=V.norm([n[0]+.14*fiber,n[1]-.38*Math.sign(h)*ink,n[2]-.11*fiber])
        roughness=.86
      }
      return {color:rgb.map(v=>(v/255)**2.2),metallic:0,roughness:roughness+.065*grain,normal:n}
    }
    return mesh
  }
  return {id:'birch-tree',name,seed:53,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
