// Captain Mara's compass, Leaning Lighthouse courtyard. The inlay is flush with the paving.
const {PI,sin,cos,atan2,hypot,abs,min,max,floor,round}=Math
const tau=2*PI, id='coastal-compass-dais', name="Captain Mara's Sanctum Compass Dais"
const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const clamp=t=>max(0,min(1,t))
const mix=(a,b,t)=>a.map((c,i)=>c+(b[i]-c)*clamp(t))
const hash=i=>{const t=sin(i*127.1+71)*43758.5453;return t-floor(t)}

module.exports=({KIT:K,makeBuilder,makeSculpt})=>{
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B))
    S.box([0,.175,0],[4.4,.175,4.4],{r:[1,2,3]})
    const points=[],faces=[],uvs=[],regions=[]
    const point=(a,r,y,x=0,z=0)=>points.push([x+r*sin(a),y,z+r*cos(a)])-1
    const plan=i=>[512+106*points[i][0],478+106*points[i][2]]
    function tri(tag,ids,uv=ids.map(plan)){
      faces.push(ids)
      uvs.push(uv.map(([u,v])=>[u/1024,v/1024]))
      regions.push(tag)
    }
    function strip(tag,outer,inner,chart){
      outer.forEach((v,i)=>{
        const j=(i+1)%outer.length
        const [a,b,c,d]=[v,outer[j],inner[j],inner[i]]
        const [A,B,C,D]=chart?chart(i):[a,b,c,d].map(plan)
        tri(tag,[a,b,d],[A,B,D])
        tri(tag,[b,c,d],[B,C,D])
      })
    }
    function bottom(row,x,z,u,v){
      const center=point(0,0,points[row[0]][1],x,z)
      const uv=i=>[u+10*sin(tau*i/row.length),v+10*cos(tau*i/row.length)]
      row.forEach((p,i)=>tri('base',[row[(i+1)%row.length],p,center],[uv(i+1),uv(i),[u,v]]))
    }

    // Six samples across each coping slab. Sink both shoulders at the mortar joints.
    const top=point(0,0,.35)
    const angle=i=>(floor(i/6)+[0,.065,.29,.5,.71,.935][i%6]-.5)*tau/32
    let row=range(192,i=>point(angle(i),3.58,.35))
    row.forEach((p,i)=>tri('deck',[p,row[(i+1)%192],top]))
    for(const [r,y] of [[3.64,.325],[3.70,.384],[3.78,.396],[4.24,.396],[4.33,.367],[4.4,.279],
      [4.4,.145],[4.35,.117],[4.31,.088],[4.33,.047],[4.28,0]]){
      const next=range(192,i=>{
        const joint=i%6===0, chip=hash(i+round(137*r)), lift=hash(floor(i/6))-.5
        const inset=joint?.041:0
        const R=r-(r>=4.31?inset:r>=3.7&&r<4.3?.022*chip:0)
        const Y=y+(r>3.64&&y>=.279?(joint?-.057:.019*lift+.017*(chip-.5)):0)
        return point(angle(i),R,Y)
      })
      if(y>=.279) strip('rim',next,row)
      else strip('wall',next,row,i=>{
        const uv=(j,k)=>[6+10.5*(i%96+j),956+34*floor(i/96)+28*(.279-k)/.279]
        const prev=y===.145?.279:points[row[i]][1]
        return [uv(0,y),uv(1,y),uv(1,prev),uv(0,prev)]
      })
      row=next
    }
    bottom(row,0,0,206,28)

    // Turned harbor bollards, with a flared brass head above the rope wraps.
    const profile=[[.355,.263],[.414,.305,'bronze'],[.45,.305,'gold'],[.483,.267,'gold'],
      [.486,.218,'bronze'],[.523,.187,'teal'],[.594,.18,'teal'],[.605,.207,'rope'],
      [.643,.208,'rope'],[.657,.19,'rope'],[.672,.207,'rope'],[.711,.207,'rope'],
      [.724,.182,'rope'],[.757,.176,'teal'],[.788,.256,'bronze'],[.856,.263,'gold'],
      [.89,.228,'gold'],[.893,.19,'bronze']]
    for(let k=0;k<4;k++){
      const a=(k+.5)*PI/2,x=4*sin(a),z=4*cos(a)
      const U=8+848*(k%2),W=8+785*floor(k/2)
      let prev
      profile.forEach(([y,r,kind],j)=>{
        const ring=range(20,i=>point(i*tau/20,r,y,x,z))
        if(j===0) bottom(ring,x,z,U+116,W+119)
        else strip({kind,x,z},prev,ring,i=>{
          const uv=(s,t)=>[U+8*(i+s),W+5*(j+t)]
          return [uv(0,0),uv(1,0),uv(1,1),uv(0,1)]
        })
        prev=ring
      })
      const center=point(0,0,.905,x,z)
      const uv=i=>[U+37+30*sin(i*tau/20),W+123+30*cos(i*tau/20)]
      prev.forEach((p,i)=>tri({kind:'cap',x,z},[p,prev[(i+1)%20],center],[uv(i),uv(i+1),[U+37,W+123]]))
    }
    if(!options) return B.finish({meshes:[K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),
      uvs:points.flatMap(()=>[0,0]),materials:[{id:'sandstone',color:0xdfbc8c}]})]})
    if(faces.length>options.targetTriangles || points.some(([x,y,z])=>y<0||hypot(x,z)>4.400001))
      throw Error('Check dais bounds and triangle count')
    const mesh=K.model.fromSculpt(S,{name,topology:{points,faces},targetTriangles:options.targetTriangles,fur:false})
    Object.assign(mesh,{uvs,bakeUVs:true,smooth:false,closed:true})
    mesh.sampleSurface=(p,n,f)=>paint(B,K.V,regions[f],p,n)
    return mesh
  }
  return {id,name,seed:73,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}

function paint(B,V,tag,[x,y,z],n){
  const kind=tag.kind||tag
  const dx=x-(tag.x||0), dz=z-(tag.z||0), r=hypot(dx,dz), a=atan2(dx,dz)
  const N=(u,v,w)=>B.n3(u,v,w)-.5
  const wash=N(3*x,4*y,3*z),dab=N(11*x,14*y,11*z),grain=N(53*x,55*y,53*z)
  const stroke=N(6*x+4*z,34*y+29*z-13*x,8*z+wash)
  let color=[61,49,46],roughness=.84+.12*grain,metallic=0,emission,relief=.14
  let light=1+.17*wash+.17*dab+.14*stroke+.12*grain
  function gold(t){
    const dent=clamp((N(24*x,26*y,24*z)+.36*grain-.19)*6)
    t+=.15*dab+.07*grain-.135*dent
    color=mix(mix([113,49,21],[238,149,39],1.65*t),[255,239,148],(t-.57)*2.38)
    metallic=.49
    roughness=.36+.16*grain+.1*dent
    emission=[.084,.039,.004].map(v=>v*clamp(t))
    relief=.18+.31*dent
  }
  function glass(t,glint){
    color=mix(mix([3,40,69],[0,184,182],t*1.65),[140,255,223],(t-.62)*2.6)
    color=mix(color,[242,255,249],glint)
    emission=[.01,.36,.29].map(v=>v*clamp(t)+.42*glint)
    metallic=0
    roughness=.18
    relief=.03
  }
  const bearing=a-round(a*2/PI)*PI/2
  if(kind==='deck'&&r<2.26){
    const i=round(a*4/PI),b=a-i*PI/4,L=i%2?1.57:2.08
    const side=r*sin(b),edge=(L-r*cos(b))*.296/(L-.715)-abs(side)
    color=mix([9,23,43],[18,89,100],.08+.37*r+.63*wash)
    light*=1-.23*clamp(1-abs(r-1.91)*9)-.33*clamp(1+edge*7)
    const tick=r*abs(sin(a*48))/48,major=r*abs(sin(a*12))/12
    if(r>2.22) color=[66,42,30]
    else if(r>2.125||abs(r-1.91)<.026||abs(r-1.18)<.022) gold(.7+.14*cos(6*a)+.1*sin(83*r))
    else if(r>1.91&&(major<.027||tick<.012&&r>2.01)) gold(.89)
    if(edge>-.047){
      light=1+.11*dab+.12*grain-.3*clamp((.59-r)*6)
      gold(edge<0?-.1:edge<.03||abs(side)<.021*(L-r)?1:
        (side>0?.84:.29)+.12*cos(5*r)-.22*clamp(1-abs(edge-.065)*65))
    }
    if(r<.436){
      light=1+.09*wash
      gold(abs(r-.31)<.022||r>.405?-.12:.68+.24*sin(5*a)+.11*cos(60*r))
      if(r<.29){
        const facet=cos(floor(a*4/PI)*2.3)
        glass(.4+.21*facet+.45*clamp(1-r*4)+.17*sin(27*r),clamp(1-20*hypot(x+.1,z+.115)))
      }
    }
  }else if(kind==='deck'||kind==='rim'||kind==='wall'){
    const row=r<3.07?0:r<3.64?1:2, count=[20,28,32][row]
    const u=a*count/tau+(row===1?.5:0),index=round(u)
    const tone=hash((index+count)%count+row*51)
    const joint=(.5-abs(u-index))*r*tau/count
    const edge=min(joint,abs(r-3.07),abs(r-3.64),abs(r-2.26))+.027*dab+.012*grain
    const chip=clamp((dab+.61*grain+.31*wash-.22)*7)
    const seam=clamp(1-(edge-.051*chip)*24),salt=clamp(1-abs(edge-.066+.034*stroke)*21)
    color=mix([124,87,63],[218,184,135],.18+.66*tone+.31*wash)
    if(row===2) color=mix([83,76,75],[190,152,111],.24+.66*tone+.28*wash)
    color=mix(color,[244,213,155],salt*(.46+.26*dab)+.21*chip)
    light*=(1-.65*seam)*(.36+.64*clamp(y*3))*(1-.24*clamp(1-edge*6))
    relief+=.23*seam+.14*chip
    // A wave runs along the inner edge of the coping, broken at each joint.
    if(abs(r-3.53)<.108){
      const lip=abs(r-3.53),wave=r-3.53-.039*sin(28*a+sin(28*a))
      light=(.82+.18*tone+.28*wash)*(1-.68*clamp(1-joint*22))
      color=lip>.09?[61,46,37]:[23,72,79]
      if(lip<.09&&lip>.066) gold(.6+.13*sin(9*a))
      if(abs(wave)<.018) color=[103,182,160]
    }
    if(row===2){
      light*=.37+.63*clamp((hypot(abs(x)-Math.SQRT2*2,abs(z)-Math.SQRT2*2)-.28)*5)
      if(kind==='wall'&&y<.144) color=mix([45,43,49],[125,85,50],clamp(1-abs(y-.06)*19))
      if(r>4.24&&kind==='rim') light+=.22*clamp(1-abs(r-4.29+.05*dab)*20)
    }
    const across=r*sin(bearing),along=r*cos(bearing)-2.665
    const d=abs(across)+.94*abs(along)
    if(d<.37){
      light=.98+.13*wash
      gold(d>.328||d<.276?-.12:.72+.21*sin(15*a+9*along))
      if(d<.246){
        const facet=(across>0?.14:-.14)+(along>0?.14:-.05)
        const flash=clamp(1-abs(across+.56*along+.094)*49)
        glass(.43+facet+.29*clamp(1-d*6)+.19*cos(d*29),.65*flash)
      }
    }else light*=1-.42*clamp(1-(d-.37)*10)
  }else if(kind==='gold'||kind==='bronze') gold(kind==='gold'?.51+.22*cos(4*a)+.09*n[1]:.12)
  else if(kind==='teal') color=[24,94,101]
  else if(kind==='rope'){
    const twist=sin(24*a+67*y)
    color=[204,157,94]
    light*=.81+.22*twist+.17*n[1]
  }else if(kind==='cap'){
    gold(.57+.24*sin(a*3)+.18*cos(36*r))
    if(r<.153) color=[19,69,77]
    if(max(abs(dx),abs(dz))+2.6*min(abs(dx),abs(dz))<.14) gold(.92)
  }
  return {color:color.map(c=>clamp(c*light/255)**2.2),metallic,roughness,emission,
    normal:V.norm(V.add(n,[relief*dab,relief*stroke,relief*grain]))}
}
