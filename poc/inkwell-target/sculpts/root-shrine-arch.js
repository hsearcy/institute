const {fade,mix}=require('../sculpt-finish')
const {PI,sin,cos,abs,hypot,min,max,atan2,floor}=Math
const tau=2*PI, clamp=t=>min(1,max(0,t))
const rows=(n,fn)=>Array.from({length:n},(_,i)=>fn(i,i/(n-1)))

module.exports=({makeBuilder,KIT:K})=>{
  const id='root-shrine-arch', name='Mossveil Hollow Root Shrine', V=K.V
  function model(seed,{targetTriangles=8500}={}) {
    const B=makeBuilder(seed), noise=(x,y,z)=>B.n3(x,y,z)-.5
    const points=[],faces=[],uvs=[],paint=[]
    // The UV seam follows a strand all the way around the arch.
    function sweep(count,[left,top,w,h],levels,point,shade) {
      const uv=(j,t)=>[(left+5+(w-10)*j/count)/1024,(top+5+(h-10)*t)/1024]
      let prev
      levels.forEach((v,i)=>{
        const pole=!i || i===levels.length-1
        const row=rows(pole?1:count,j=>points.push(point(j*tau/count,i,v))-1)
        if(prev) for(let j=0;j<count;j++) {
          const k=(j+1)%count, last=levels[i-1]
          function tri(a,b,c,u,s,t,from,to) {
            faces.push([a,b,c])
            uvs.push([uv(u,from),uv(s,from),uv(t,to)])
            const edge=V.sub(points[b],points[a]), d=V.sub(points[c],points[a])
            const along=V.mul(edge,1/V.dot(edge,edge)), axis=V.mad(d,along,-V.dot(edge,d))
            const across=V.mul(axis,1/V.dot(axis,axis)), scale=tau/count
            paint.push({shade,from,along:V.mul(across,to-from),a:u*scale,
              angle:V.mul(V.mad(V.mul(along,s-u),across,t-u-(s-u)*V.dot(d,along)),scale)})
          }
          if(prev.length>1) tri(prev[j],prev[k],row[j]??row[0],j,j+1,pole?j+.5:j,last,v)
          if(!pole) tri(row[k],row[j],prev[k]??prev[0],j+1,j,i===1?j+.5:j+1,v,last)
        }
        prev=row
      })
    }
    function finish(rgb,n,light=1,emission,roughness=.88) {
      return {color:rgb.map(c=>clamp(c*light/255)**2.2),normal:n,roughness,metallic:0,emission}
    }
    function moss([x,y,z],n,rgb,amount) {
      const wash=noise(4*x,5*y,4*z), tuft=noise(22*x,26*y,21*z), fleck=noise(63*x,57*y,62*z)
      const tone=clamp(.39+.29*n[1]+.59*wash+.62*tuft+.32*fleck)
      const velvet=mix([6,56,43],[72,163,70],tone)
      return mix(rgb,mix(velvet,[159,207,86],.6*fade(.19,.39,tuft+.52*fleck)),amount)
    }
    function granite(p,n) {
      const [x,y,z]=p, wash=noise(2*x,3*y,2*z), grain=noise(44*x,43*y,41*z)
      const vein=noise(3*x,16*y+2*wash,4*z)
      return mix([44,54,67],[186,177,142],clamp(.46+.21*n[1]+.53*wash+.35*grain+.28*vein))
    }

    // Weathered double courses, with chips and moss spilling over the upper lip.
    for(const side of [-1,1]) {
      const courses=[[0,0],[0,1.07],[.1,1.16],[.33,1.13],[.41,1.04],[.44,.94],
        [.5,1.05],[.75,1.02],[.84,1.07],[.96,1],[1.025,.75],[1.01,0]]
      sweep(24,[690,side<0?0:164,334,164],[0,.06,.14,.33,.39,.44,.51,.68,.74,.83,.92,1],(a,i)=>{
        const [h,r]=courses[i], s=sin(a), c=cos(a)
        const chip=.04*sin(5*a)+.028*cos(9*a)-.09*max(0,cos(7*a+1.2))**8
        const d=r*(1+chip)/(s**4+c**4)**.25
        return [side*(3.05+s*d),h*(1+.052*r*sin(4*a+side)+.035*r*cos(9*a)),side*d*c]
      },(p,n,v,a)=>{
        const [x,y,z]=p, dab=noise(x*9,y*8,z*9)
        const hem=.69+.093*sin(6*a)+.082*sin(11*a)+.23*dab
        const cover=fade(hem-.05,hem+.05,y)
        const lip=fade(.045,.01,abs(v-.44))
        const light=(.6+.4*fade(0,.27,y))*(1-.46*lip)*(1-.33*fade(.86,1,v))
        const notch=abs(abs(sin(8*a))+7*abs(y-.216)-.64)
        const carve=1-.45*fade(.23,.051,notch)+.17*fade(.13,0,abs(notch-.24))
        return finish(moss(p,n,granite(p,n),cover),n,light*carve)
      })
    }

    // Braid three buttress roots about a bent spine on each bank.
    const spine=[[3.08,.53,.02],[2.92,1.42,.01],[3.06,2.26,-.09],[3.01,3.17,0],
      [2.67,4.11,.08],[2.02,4.81,-.04],[1.13,5.34,0],[.17,5.78,0]]
    function curve(t) {
      const last=spine.length-1, u=clamp(t)*last, j=min(last-1,floor(u)), f=u-j
      const a=spine[max(0,j-1)], b=spine[j], c=spine[j+1], d=spine[min(last,j+2)]
      return b.map((x,i)=>x+.5*f*(c[i]-a[i]+f*(2*a[i]-5*x+4*c[i]-d[i]+f*(3*(x-c[i])+d[i]-a[i]))))
    }
    function frame(tangent) {
      const axis=V.norm(tangent), right=V.norm(V.cross(axis,[0,0,1]))
      return [right,V.cross(right,axis)]
    }
    function limb(path,count,box,key) {
      const rings=path.map(([p,r],i)=>{
        const [u,v]=frame(V.sub(path[min(i+1,path.length-1)][0],path[max(i-1,0)][0]))
        return a=>{
          const d=r*(1+.095*cos(5*a+key+.3*i)+.057*sin(3*a-.47*i))
          return V.mad(V.mad(p,u,d*sin(a)),v,d*cos(a))
        }
      })
      sweep(count,box,rows(path.length,(_,t)=>t),(a,i)=>rings[i](a),(p,n,t,a)=>{
        const [x,y,z]=p, wash=noise(2*x,2*y,2*z), dab=noise(14*x,11*y,14*z)
        const u=a+.12*sin(13*t+key+2*a)+.067*cos(29*t-3*a)+.09*wash
        const groove=8*u+key+1.1*sin(3*u+7*t), fiber=noise(15*sin(u),t*9,15*cos(u))
        const cut=fade(-.65,-.98,cos(groove))
        const tone=clamp(.52+.17*cos(groove)+.85*fiber+.27*wash+.16*n[1]+.075*sin(key))
        let bark=mix([67,23,23],[182,86,44],tone)
        const knot=hypot(2.5*sin((a-key-1.27)*.5),13*(t-.29-.048*key))+.16*wash
        const burl=mix([52,18,20],[191,90,43],(.46+.28*cos(20*knot)+.36*fiber)*fade(.12,.4,knot))
        bark=mix(bark,burl,fade(1.1,.66,knot))
        const collar=1.29+.13*sin(5*a)+.29*wash+.18*dab
        const patch=fade(.36,.72,n[1]+.62*wash+.42*dab)*fade(2.7,4,y)
        bark=moss(p,n,bark,max(patch,fade(collar+.045,collar-.045,y)))
        let light=(1-.34*cut+.16*dab)*(.55+.45*fade(.83,1.27,y))*(.65+.35*fade(.44,.99,abs(x)))
        for(const [cx,cy,cz,r] of caps) {
          if(abs(cy-y)>r) continue
          const d=hypot(x-cx,1.82*(y-cy+.24*r),z-cz)/r
          light*=1-.56*fade(1.46,.5,d)
          bark=mix(bark,[35,165,134],.28*fade(1.35,.65,d))
        }
        return finish(bark,V.norm([n[0]+.16*fiber,n[1]+.09*dab,n[2]+.1*sin(groove)]),light,undefined,.94)
      })
    }
    for(const side of [-1,1]) {
      for(let j=0;j<3;j++) {
        const key=tau*j/3+side*.41
        const path=rows(32,(i,t)=>{
          const [x,y,z]=curve(t), [u,v]=frame(V.sub(curve(t+.01),curve(t-.01)))
          const a=key+8.6*t+.41*sin(10*t+key), foot=fade(.23,0,t)
          const offset=.354+.064*foot+.04*cos(13*t+key)
          const center=V.mad(V.mad([x,y,z],u,offset*sin(a)),v,offset*cos(a))
          center[0]*=side
          const radius=(.432+.089*foot-.08*t+.058*sin(17*t+key)+.029*cos(38*t))*(.63+.37*fade(0,.089,t))
          return [center,i===0||i===31?0:radius]
        })
        limb(path,12,[(j+(side>0?3:0))*115,0,115,688],key)
      }
      const spur=[[2.87,3.24,0,0],[3.15,3.52,0,.39],[3.36,3.79,.04,.36],[3.58,3.98,.09,.31],
        [3.86,4.13,.1,.246],[4.05,4.37,.07,.18],[4.06,4.54,.02,.126],[3.99,4.71,0,.09],[4.03,4.94,-.06,0]]
      limb(spur.map(([x,y,z,r],i)=>[[side*x,y+(side<0?.045*i:0),z],r]),8,[690+(side>0?85:0),328,85,360],side)
    }

    // Young leaves unfurl around the crooks.
    for(const side of [-1,1]) for(let j=0;j<5;j++) {
      const dir=(j-2)*.61, length=j===4?.476:.54+.14*cos(4*j+side)
      sweep(4,[980+(side>0?22:0),688+j*66,22,66],[0,.36,.69,1],(a,i,t)=>{
        const w=[0,.143,.103,0][i]*sin(a)*side, u=length*t
        return [side*(4.01+u*sin(dir)+w*cos(dir)),4.76+(side<0?.33:0)+u*cos(dir)-w*sin(dir)+.107*sin(PI*t),
          -.02+.235*sin(5*j)*t+.046*cos(a)*sin(PI*t)]
      },(p,n,t,a)=>finish(mix([12,73,49],[144,185,61],clamp(.1+.71*t+.16*cos(2*a))),n))
    }

    // A double faced seal with a luminous sprout, forked roots and diamond bud.
    const cy=5.78
    const seal=[[0,-.79],[.56,-.79],[.64,-.85],[.72,-.85],[.78,-.76],[.89,-.72],
      [.96,-.59],[.91,0],[.96,.59],[.89,.72],[.78,.76],[.72,.85],[.64,.85],[.56,.79],[0,.79]]
    sweep(32,[0,688,510,336],[0,.18,.21,.24,.27,.31,.35,.5,.65,.69,.73,.76,.79,.82,1],(a,i)=>{
      const [r,z]=seal[i], d=r*(1+.04*cos(8*a)+.11*cos(a)**8)
      return [d*sin(a),cy-d*cos(a),z]
    },(p,n)=>{
      const [x,y,z]=p, u=abs(x), v=y-cy, a=atan2(x,v), r=hypot(x,v)/(1+.04*cos(8*a)+.11*cos(a)**8)
      const grain=noise(x*16,y*16,z*16)
      let rgb=granite(p,n), emission
      if(r<.62) {
        const line=(ax,ay,bx,by)=>{
          const dx=bx-ax, dy=by-ay, t=clamp(((u-ax)*dx+(v-ay)*dy)/(dx*dx+dy*dy))
          return hypot(u-ax-t*dx,v-ay-t*dy)
        }
        const d=min(line(0,-.36,0,.13),line(0,-.14,.245,-.32),line(0,-.06,.29,.135),
          line(.29,.135,.29,.245),line(0,.13,.128,.285),line(.128,.285,0,.46),
          hypot(u-.405,v+.094)-.012,abs(r-.526)+.02)
        const rune=fade(.05,.021,d), glow=fade(.119,.018,d)
        rgb=mix([21,58,58],[64,112,93],clamp(.44+grain+.32*v))
        rgb=mix(rgb,[6,26,40],fade(.075,.047,d))
        rgb=mix(rgb,[84,255,195],rune)
        emission=[.058,.96,.51].map(e=>e*(.19*glow+.81*rune))
      } else {
        const edge=abs(r-.686+.006*grain), trim=fade(.044,.026,edge)
        rgb=mix(rgb,[40,42,38],fade(.075,.042,edge))
        rgb=mix(rgb,[218,160,69],trim*(.84+.27*grain))
        rgb=moss(p,n,rgb,fade(.79,.89,r)*fade(-.31,.25,v+.46*grain))
      }
      return finish(rgb,n,1+.17*grain,emission,.69)
    })

    // Groups of bracket fungi grow out of the burls on both faces.
    const caps=[[-3.46,2.02,.49,.4],[-3.17,1.77,.64,.3],[-3.57,1.54,.57,.24],
      [2.78,2.9,.59,.38],[2.45,2.64,.41,.284],[2.81,2.46,.57,.21],
      [-2.59,3.44,-.46,.36],[-2.81,3.16,-.61,.265],[3.46,1.93,-.51,.36],[3.25,1.72,-.62,.26],
      [3.8,4.28,.23,.26],[3.99,4.48,.16,.18]]
    caps.forEach(([x,y,z,r],j)=>{
      sweep(10,[860+j%3*54,328+floor(j/3)*90,54,90],[0,.23,.41,.58,.81,1],(a,i)=>{
        const d=r*[0,.72,1,.98,.68,0][i]*(1+.07*sin(3*a+j))
        return [x+d*sin(a),y+r*[-.38,-.21,-.04,.133,.344,.49][i]+d*.083*cos(3*a),z+d*.82*cos(a)]
      },(p,n,t,a)=>{
        const band=t+.032*cos(4*a), rim=fade(.19,.05,abs(band-.48))
        const spot=fade(.11,.036,hypot(t-.79,.19*sin(3*a+j)))
        const glow=.085+.66*rim+.27*fade(.38,.16,t)*cos(8*a)**2+.64*spot
        const rgb=mix([10,94,114],[87,255,219],glow+.11*sin(36*band))
        return finish(rgb,n,.78+.22*fade(.14,.37,t),[.037*glow+.32*spot,.75*glow,.62*glow],.42)
      })
    })

    // Drooping leafy runners on the inner and outer shoulders.
    const vines=[[-3.84,4.42,.08,1.63],[-1.63,4.95,.17,1.88],[-1.26,5.28,-.19,1.04],
      [3.86,4.18,.1,1.13],[1.72,4.84,-.07,1.78],[1.22,5.27,.23,1.39]]
    vines.forEach(([x,y,z,h],j)=>{
      const stem=t=>[x+.084*sin(t*7+j)+.041*cos(t*13),y-h*t,z+.097*sin(t*5)]
      const green=(p,n,t,a)=>finish(mix([8,60,43],[140,189,57],clamp(.22+.62*t+.18*n[1]+.12*cos(2*a+j))),n)
      sweep(5,[510+45*j,688,45,336],rows(12,(_,t)=>t),(a,i,t)=>{
        const r=!i||i===11?0:.056-.034*t
        return V.add(stem(t),[-r*sin(a),0,r*cos(a)])
      },green)
      for(let k=0;k<6;k++) {
        const p=stem(.19+.146*k), sign=k%2?1:-1, size=.88+.24*cos(j+4*k)
        sweep(3,[780+33*j,688+k*56,33,56],[0,.34,.59,1],(a,i,t)=>{
          const w=i===1||i===2?.117*size:0
          return V.add(p,[size*sign*.22*t-w*sin(a),-size*.32*t*t,w*.55*cos(a)+.12*t*cos(3*k+j)])
        },green)
      }
    })
    if(faces.length>targetTriangles || min(...points.map(p=>p[1]))!==0 ||
      faces.some(f=>![-1,1].some(s=>f.every(i=>s*points[i][0]>1.6)) && f.some(i=>points[i][1]<2.6)))
      throw Error('Check arch budget, grounding or passage: '+faces.length+' triangles')
    function sampleSurface(p,n,f) {
      const {shade,from,along,a,angle}=paint[f], d=V.sub(p,points[faces[f][0]])
      return shade(p,n,from+V.dot(along,d),a+V.dot(angle,d))
    }
    return {name,points,faces,uvs,closed:true,bakeUVs:true,sampleSurface}
  }
  function build(seed) {
    const {points,faces,sampleSurface}=model(seed)
    const mesh=K.sceneMeshes.create({id,positions:points.flat(),indices:faces.flat(),
      uvs:points.flatMap(()=>[0,0]),materials:[{id,color:0xffffff}],
      cornerTints:faces.flatMap((row,f)=>row.flatMap(i=>sampleSurface(points[i],[0,1,0],f).color.map(c=>c**(1/2.2))))})
    return makeBuilder(seed).finish({meshes:[mesh],cam:{target:[0,3.4,0],dist:20,pitch:.14,yaw:.32}})
  }
  return {id,name,seed:37,build,model}
}
