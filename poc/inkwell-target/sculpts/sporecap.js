module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const { sin, cos, PI, abs, hypot, exp, floor } = Math
  const tau = 2 * PI
  const clamp = x => Math.max(0, Math.min(1,x))
  function fade(a,b,x) {
    const t = clamp((x-a)/(b-a))
    return t*t*(3-2*t)
  }
  const mix = (a,b,t) => a.map((v,i) => v+(b[i]-v)*t)
  const hash = (x,y) => {
    const v = sin(x*127.1+y*311.7)*43758.5453
    return v-floor(v)
  }
  function noise(x,y) {
    const i=floor(x), j=floor(y), u=x-i, v=y-j
    return (1-v)*((1-u)*hash(i,j)+u*hash(i+1,j)) +
      v*((1-u)*hash(i,j+1)+u*hash(i+1,j+1))-.5
  }
  function finish(rgb,n,a,stroke,roughness) {
    return {color:rgb.map(c=>clamp(c/255)**2.2), metallic:0, roughness,
      normal:K.V.norm([n[0]+stroke*cos(a),n[1],n[2]-stroke*sin(a)])}
  }
  const clefts = [-2.68,-1.52,-.56,.47,1.65,2.46]
  function split(a) {
    return Math.max(...clefts.map(t=>exp(-((a-t)**2)/.00185)))
  }
  function wave(a) {
    return .039*cos(3*a+.18)+.016*sin(5*a-.8)+.009*cos(9*a)+.098*cos(a)+.019
  }
  // Profile runs from the crown down around the rolled lip and back along the gills.
  const profile = [[0,1.65],[.13,1.641],[.24,1.61],[.33,1.562],[.43,1.47],
    [.54,1.335],[.63,1.25],[.76,1.16],[.825,1.103],[.85,1.06],
    [.853,1.035],[.84,1.015],[.785,.997],[.69,1.002],[.5,1.023],[.29,1.096],[0,1.1]]
  function crown([r,y],a,i) {
    const t=r/.85, cut=split(a)*fade(.62,.86,r)
    const pleat=cos(36*a)
    const radius=r+t*t*(.024*sin(5*a)+.013*cos(7*a+.4)+.005*sin(15*a))-.136*cut
    const h=y+wave(a)*t*t+.075*cut+(i>=12?.023*pleat*fade(.29,.55,r):0)
    return [radius*sin(a)-.052*(1-t),h,radius*cos(a)]
  }
  function paintCap([x,y,z],n,band) {
    const r=hypot(x,z), a=Math.atan2(x,z), t=r/.85
    const h=y-wave(a)*t*t-.083*split(a)*fade(.58,.8,r)
    const u=a+.016*sin(16*h+5*a), v=y-r
    const grain=noise(u*105,v*6), brush=noise(u*35,v*4)
    const light=grain*23+brush*36+noise(x*9+z*4,y*10)*35+noise(u*213,v*24)*13
    const ridge=cos(36*a)
    let rgb
    if(band>=11) {
      rgb=mix([48,23,19],[121,70,43],(.5-.5*ridge)*fade(.27,.74,r))
    } else {
      rgb=mix([109,48,30],[166,89,42],.53+.26*cos(4*a+5*y)+.2*sin(y*22)+.19*noise(u*8,y*7))
      const spot=noise(x*22+noise(x*30,z*30)*.2,z*22)
      const dabs=fade(.24,.32,spot+grain*.11)
      const specks=fade(.24,.35,noise(x*43,z*43)+spot*.43)
      const fleck=Math.max(dabs,specks*.72)*fade(1.15,1.3,h)
      rgb=mix(rgb,[197,142,83],fleck*.88)
      rgb=mix(rgb,[214,143,67],fade(1.066,1.04,h)*fade(1.008,1.025,h))
      rgb=mix(rgb,[68,29,20],fade(.03,.85,split(a))*fade(1.21,1.055,h))
    }
    return finish(rgb.map(c=>c+light*(band>=11?.35:1)),n,a,band>=11?.21*sin(36*a):grain*.17,.56+grain*.15)
  }
  function stalk([x,y,z],n) {
    const d=abs(x), a=Math.atan2(x,z)
    const u=a+.044*sin(18*y+3*a)+.03*sin(27*y-a)
    const fiber=noise(u*63,y*6), broad=noise(u*21,y*4)
    const streak=fiber*24+broad*37+noise(u*142,y*15)*13
    const shadow=fade(.51,.796,y+.091*broad)
    const socket=hypot(d-.129,y-.827,z-.286)
    const earth=Math.max(fade(.13,.035,y)*fade(.06,.24,z),fade(.34,.175,y)*fade(.30,.37,d))
    let rgb=mix([180,155,125],[118,63,35],earth)
    rgb=mix(rgb,[55,30,29],shadow)
    rgb=mix(rgb,[183,87,28],.39*exp(-((socket/.067)**2)))
    const ao=1-.35*fade(.39,.22,y)*fade(.09,.19,y)-.25*fade(.38,.24,d)*fade(.29,.14,z)*fade(.65,.47,y)
    return finish(rgb.map(c=>c*ao+streak*(1-.85*shadow)),n,a,fiber*.17,.785+fiber*.12)
  }
  function build(seed,options) {
    const B=makeBuilder(seed), S=K.sculpt(makeSculpt(B)), tags=K.deform.tags(S)
    const parts={body:[0,.35,0],cap:[0,1.02,0]}
    const solid=tag=>({tag,g:1,k:.042,res:.036})
    const ball=(p,r,tag='body')=>S.ball(p,r,[1,2,3],solid(tag))
    ball([0,.431,.027],[.302,.232,.3])
    ball([0,.661,0],[.271,.37,.262])
    ball([0,.888,0],[.331,.302,.31])
    for(const s of [-1,1]) {
      const side=s>0?'L':'R', leg='leg'+side, arm='arm'+side
      parts[arm]=[s*.34,.72,.02]
      parts[leg]=[s*.18,.32,0]
      const p=(x,y,z)=>[s*x,y,z]
      const tube=(tag,path,r,h)=>S.tube(path,r,h,[1,2,3],solid(tag))
      tube(leg,[p(.17,.327,0),p(.21,.185,.016),p(.21,.087,0)],.112,.09)
      ball(p(.21,.199,.081),[.056,.058,.048],leg)
      ball(p(.212,.073,.071),[.133,.094,.176],leg)
      for(let j=-1;j<=1;j++)
        ball(p(.212+.093*j,.05,.235-.03*j*j),[.044,.068,.09],leg)
      tube(arm,[p(.232,.682,0),p(.307,.578,.014),p(.417,.491,.035)],.086,.064)
      tube(arm,[p(.417,.491,.035),p(.428,.346,.115)],.063,.075)
      ball(p(.428,.325,.129),[.076,.086,.078],arm)
      for(let j=-1;j<=1;j++)
        tube(arm,[p(.428+.055*j,.311,.145),p(.428+.076*j,.161+.033*j*j,.178-.039*j)],.032,.029)
      tube(arm,[p(.378,.331,.159),p(.312,.289,.211)],.039,.026)
    }
    const mesh=options && K.model.fromSculpt(S,{name:'Sporecap',fur:false,resolution:.036,
      bounds:{min:[-.59,-.1,-.42],max:[.59,1.3,.45]},
      targetTriangles:Math.max(500,(options.targetTriangles??9000)-4768)})
    S.ball([0,1.31,0],[.84,.34,.84],[4,5,6],{tag:'cap',res:.06})
    S.bake()
    const world=B.finish({cam:{target:[0,.82,0],dist:4,pitch:.14,yaw:.35}})
    function pose(t,dt,pup) {
      const b=sin(t*tau/2.4)
      pup.pose.body={pos:[0,.013*b,0]}
      pup.pose.cap={rot:[1.7*b,0,1.2*cos(t*tau/2.4)]}
      for(const s of ['L','R']) {
        pup.pose['arm'+s]={rot:[2*b,0,(s==='L'?3:-3)*b]}
        pup.pose['leg'+s]={pos:[0,-.013*b,0]}
      }
    }
    const puppet=K.puppet(world,{parts:Object.fromEntries(Object.entries(parts).map(([tag,pivot])=>
      [tag,{ids:tags[tag],pivot,...(tag!=='body'&&{parent:'body'})}])),pose})
    if(!mesh) return world
    mesh.points=mesh.points.map(p=>p.slice())
    mesh.faces=mesh.faces.slice()
    mesh.points.forEach((p,i)=>{p[1]=Math.max(0,p[1]); if(p[1]>.992) mesh.partTags[i]='cap'})
    const {faces,points,partTags,faceMaterials}=mesh
    const bands=[]
    function lathe(rows,count,point,tag) {
      let prev
      rows.forEach((row,i)=>{
        const ring=Array.from({length:i===0||i===rows.length-1?1:count},(_,j)=>{
          partTags.push(tag)
          return points.push(point(row,tau*j/count,i))-1
        })
        function triangle(a,b,c) {
          bands[faces.length]=i-1
          faces.push([a,b,c])
          faceMaterials.push(0)
        }
        if(prev) for(let j=0;j<count;j++) {
          const k=(j+1)%count
          if(ring.length>1) triangle(prev[j]??prev[0],ring[j],ring[k])
          if(prev.length>1) triangle(prev[j],ring[k]??ring[0],prev[k])
        }
        prev=ring
      })
    }
    const capStart=faces.length
    lathe(profile,144,crown,'cap')
    const eyeStart=faces.length
    for(const s of [-1,1]) lathe(Array.from({length:9},(_,i)=>PI*i/8),16,
      (b,a)=>[s*.129+.032*sin(b)*sin(a),.827+.052*cos(b),.282+.027*sin(b)*cos(a)],'body')
    mesh.sampleSurface=(p,n,f)=>f>=eyeStart?
      {color:[.89,.65,.06],normal:n,roughness:.5,metallic:0,emission:[1.6,1.35,.55]}:
      f>=capStart?paintCap(p,n,bands[f]):stalk(p,n)
    const weightZones=Object.keys(parts).slice(1).map(b=>({a:'body',b,center:parts[b],radius:b==='cap'?.34:.19}))
    const model=K.model.fromPuppet(mesh,puppet,{clips:[{name:'Idle',duration:2.4,pose}],weightZones})
    // Ink Studio adds deform cells and only applies weightZones automatically to creatures.
    const anchors=puppet.order.map(name=>model.joints.findIndex(j=>j.name===name))
    model.joints=anchors.map(i=>model.joints[i])
    for(const clip of model.animations) for(const frame of clip.frames)
      frame.matrices=anchors.map(i=>frame.matrices[i])
    const weights=partTags.map(tag=>[[puppet.order.indexOf(tag),1]])
    model.meshes[0].weights=K.procedural.geometry.modelSkin.blend(mesh,weights,weightZones,7)
    return model
  }
  return {id:'sporecap',name:'Sporecap',seed:11,build:seed=>build(seed),model:(seed,options={})=>build(seed,options)}
}
