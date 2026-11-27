import * as T from '../../_shared/three.module.js'
import { canvasTexture, rng } from './world.js'

const V=(x,y,z)=>new T.Vector3(x,y,z)
const {PI,sin,cos}=Math
const qAxis=V(0,-1,0)
const temp=V(0,0,0)

function textile(kind){
  return canvasTexture(128,(ctx,size)=>{
    const random=rng(kind==='scale'?272:563)
    ctx.fillStyle=kind==='scale'?'#8c7760':'#68574a'
    ctx.fillRect(0,0,size,size)
    for(let i=0;i<1500;i++){
      const shade=random()>.49?'rgba(226,197,140,.13)':'rgba(18,16,17,.17)'
      ctx.fillStyle=shade
      ctx.fillRect(random()*size,random()*size,random()*3+1,random()*2+1)
    }
    if(kind!=='scale')return
    for(let y=-3;y<size+8;y+=9){
      for(let x=-7;x<size+13;x+=12){
        const u=x+(Math.floor(y/9)%2)*6
        ctx.beginPath()
        ctx.moveTo(u,y)
        ctx.quadraticCurveTo(u+5,y+10,u+12,y)
        ctx.strokeStyle='#554b40'
        ctx.lineWidth=1.4
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(u+2,y)
        ctx.quadraticCurveTo(u+6,y+6,u+10,y)
        ctx.strokeStyle='#aa956e'
        ctx.lineWidth=.8
        ctx.stroke()
      }
    }
  })
}

export function makeWarrior(){
  const gold=new T.MeshStandardMaterial({color:0xa07a43,roughness:.48,metalness:.48})
  const trim=new T.MeshStandardMaterial({color:0xd6a35e,roughness:.4,metalness:.38})
  const armorMap=textile('scale'), clothMap=textile('cloth')
  const scale=new T.MeshStandardMaterial({color:0xa18352,map:armorMap,bumpMap:armorMap,bumpScale:.023,roughness:.72,metalness:.26,side:T.DoubleSide})
  const iron=new T.MeshStandardMaterial({color:0x54504a,metalness:.38,roughness:.58})
  const tunic=new T.MeshStandardMaterial({color:0x4d4534,map:clothMap,roughness:.95,side:T.DoubleSide})
  const leather=new T.MeshStandardMaterial({color:0x332723,map:clothMap,roughness:.84})
  const glove=new T.MeshStandardMaterial({color:0x4b392b,roughness:.85})
  const skin=new T.MeshStandardMaterial({color:0x8c5c46,roughness:.96})
  const beard=new T.MeshStandardMaterial({color:0x342921,roughness:1})
  const eye=new T.MeshStandardMaterial({color:0x2d211b,roughness:.76})
  const featherMat=new T.MeshStandardMaterial({color:0x785d3f,side:T.DoubleSide,vertexColors:true,roughness:.89})
  const all=[gold,trim,scale,iron,tunic,leather,glove,skin,beard,eye,featherMat]
  for(const mat of all)mat.emissive=new T.Color(0xff9d36)

  const sphere=new T.SphereGeometry(1,14,10)
  const root=new T.Group(), hips=new T.Group(), torso=new T.Group(), helmet=new T.Group()
  root.add(hips)
  hips.position.y=.82
  hips.add(torso)
  torso.add(helmet)
  helmet.position.y=.84

  function mesh(parent,geo,material,x=0,y=0,z=0){
    const item=new T.Mesh(geo,material)
    item.position.set(x,y,z)
    item.castShadow=true
    parent.add(item)
    return item
  }
  function ellipsoid(parent,material,x,y,z,a,b,c){
    const item=mesh(parent,sphere,material,x,y,z)
    item.scale.set(a,b,c)
    return item
  }
  function pipe(parent,material,points,radius=.015,segments=16){
    return mesh(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points),segments,radius,5,false),material)
  }
  function cylinder(parent,material,top,bottom,len,x,y,z,sides=10){
    return mesh(parent,new T.CylinderGeometry(top,bottom,len,sides),material,x,y,z)
  }

  const chestProfile=[V(.195,0,0),V(.209,.14,0),V(.255,.30,0),V(.283,.47,0),V(.242,.59,0),V(.15,.65,0)]
  const vest=mesh(torso,new T.LatheGeometry(chestProfile.map(p=>new T.Vector2(p.x,p.y)),18),scale)
  vest.scale.z=.66
  const waist=cylinder(torso,tunic,.19,.205,.18,0,.06,0,16)
  waist.scale.z=.72
  for(const y of [.075,.126,.183]){
    const belt=cylinder(torso,y===.126?leather:gold,.220,.219,.026,0,y,0,18)
    belt.scale.z=.74
  }
  const clasp=ellipsoid(torso,trim,0,.136,.168,.069,.037,.017)
  clasp.rotation.z=.11
  ellipsoid(torso,iron,0,.137,.184,.035,.019,.006)
  const collar=cylinder(torso,leather,.135,.159,.094,0,.662,0)
  collar.scale.z=.83
  const neck=cylinder(torso,skin,.091,.105,.14,0,.728,0)
  neck.scale.z=.75
  for(const side of [-1,1]){
    pipe(torso,gold,[V(-side*.153,.628,.10),V(-side*.089,.494,.164),V(side*.008,.385,.181),V(side*.116,.298,.144),V(side*.198,.259,.091)],.023)
    pipe(torso,trim,[V(-side*.161,.64,.103),V(-side*.094,.51,.174),V(side*.005,.401,.19),V(side*.11,.318,.16),V(side*.195,.28,.106)],.008)
    pipe(torso,iron,[V(-side*.14,.618,-.103),V(-side*.04,.45,-.175),V(side*.10,.34,-.14),V(side*.207,.29,-.067)],.018)
    for(let i=0;i<4;i++)ellipsoid(torso,gold,side*(.15+i*.021),.39+i*.034,.142-i*.012,.012,.013,.007)
  }

  function skirt(angle,halfWidth,len,span){
    const data=[],uv=[],index=[],rows=10,cols=9
    function point(u,v){
      const w=angle+(u-.5)*halfWidth*2, fold=cos(u*PI*4)*v*.026
      const rad=.209+v*span+fold
      const bottom=Math.pow(Math.abs(u-.5)*2,2)*.062*v**5
      return V(sin(w)*rad,-len*v+bottom,cos(w)*rad*.78)
    }
    for(let row=0;row<=rows;row++){
      for(let col=0;col<=cols;col++){
        const u=col/cols,v=row/rows,p=point(u,v)
        data.push(p.x,p.y,p.z)
        uv.push(u,1-v)
        const i=row*(cols+1)+col
        if(row && col)index.push(i,i-1,i-cols-2,i,i-cols-2,i-cols-1)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(data,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(index)
    geo.computeVertexNormals()
    const panel=new T.Group()
    hips.add(panel)
    mesh(panel,geo,scale)
    const edging=[]
    for(let i=0;i<=rows;i++)edging.push(point(.05,i/rows))
    for(let i=1;i<=cols;i++)edging.push(point(.05+i/cols*.90,1))
    for(let i=rows-1;i>=0;i--)edging.push(point(.95,i/rows))
    pipe(panel,gold,edging,.011,26)
    const inlay=[]
    for(let i=0;i<5;i++)inlay.push(point(.20,.48+i*.10))
    inlay.push(point(.50,.938))
    for(let i=4;i>=0;i--)inlay.push(point(.8,.48+i*.10))
    pipe(panel,trim,inlay,.004,21)
    return panel
  }
  const skirts=Array.from({length:7},(_,i)=>skirt((i+.5)/7*PI*2,.417,i===3?.64:.59+(i%2)*.045,.119+(i%3)*.018))
  const lowerTunic=cylinder(hips,tunic,.20,.326,.53,0,-.285,0,14)
  lowerTunic.scale.z=.78

  const legs=[]
  for(const side of [-1,1]){
    const leg=new T.Group()
    const shoe=new T.Group()
    hips.add(leg)
    leg.add(shoe)
    leg.position.set(side*.137,-.02,0)
    const thigh=ellipsoid(leg,tunic,0,-.202,0,.122,.26,.116)
    thigh.rotation.z=side*.10
    shoe.position.y=-.38
    const shin=cylinder(shoe,leather,.093,.074,.37,0,-.17,.012)
    shin.scale.z=.88
    ellipsoid(shoe,iron,0,-.11,.05,.088,.17,.046)
    ellipsoid(shoe,gold,0,-.105,.084,.054,.126,.017)
    for(const y of [-.094,-.269,-.315]){
      const strap=cylinder(shoe,gold,.090,.091,.018,0,y,.01)
      strap.scale.z=.93
    }
    ellipsoid(shoe,leather,0,-.358,.067,.084,.068,.146)
    ellipsoid(shoe,iron,0,-.394,.078,.084,.02,.146)
    legs.push({leg,shoe})
  }

  ellipsoid(helmet,skin,0,-.032,.027,.124,.156,.113)
  ellipsoid(helmet,beard,0,-.105,.063,.109,.078,.086)
  ellipsoid(helmet,skin,0,-.087,.101,.063,.055,.050)
  ellipsoid(helmet,leather,0,.035,-.026,.142,.144,.119)
  ellipsoid(helmet,iron,0,.081,-.016,.133,.134,.116)
  for(const side of [-1,1]){
    ellipsoid(helmet,beard,side*.108,-.035,.035,.035,.101,.069)
    ellipsoid(helmet,skin,side*.116,-.024,.026,.025,.048,.041)
    ellipsoid(helmet,beard,side*.057,-.014,.114,.041,.018,.022).rotation.z=side*.22
    ellipsoid(helmet,eye,side*.054,-.031,.124,.025,.008,.016)
    pipe(helmet,gold,[V(side*.005,.096,.121),V(side*.068,.073,.107),V(side*.121,.04,.072),V(side*.133,-.018,.017),V(side*.107,-.072,-.063)],.014,13)
  }
  ellipsoid(helmet,skin,0,-.053,.129,.025,.035,.037)
  ellipsoid(helmet,beard,0,-.114,.138,.032,.008,.005)
  const jewel=ellipsoid(helmet,gold,0,.123,.087,.065,.080,.049)
  jewel.rotation.x=.17
  ellipsoid(helmet,iron,0,.129,.126,.020,.038,.012)
  ellipsoid(helmet,trim,0,.182,.034,.063,.068,.054)

  const plumes=[]
  for(const side of [-1,1]){
    const mount=new T.Group()
    helmet.add(mount)
    mount.position.set(side*.036,.18,.01)
    const feather=new T.CubicBezierCurve3(V(0,0,0),V(side*.24,1.12,-.018),V(side*.75,1.05,-.11),V(side*.81,-.072,-.18))
    const positions=[],colors=[],index=[],uv=[]
    const a=new T.Color('#463321'),b=new T.Color('#9c8765'),c=new T.Color('#272620')
    for(let k=0;k<=68;k++){
      const t=k/68,p=feather.getPoint(t),d=feather.getTangent(t)
      const w=(.057*Math.pow(sin(PI*t),.66)+.018*(1-t))*(1-t*.70)
      const lateral=V(-d.y,d.x, .24*cos(t*8)).normalize()
      for(const s of [-1,0,1]){
        const f=p.clone().addScaledVector(lateral,w*s*.5*(s===0?1:.87+.13*cos(k*4)))
        f.z+=s===0?.009:0
        positions.push(f.x,f.y,f.z)
        uv.push((s+1)*.5,t)
        const col=a.clone().lerp(b,.38+.28*cos(t*47)+.21*sin(t*9)).lerp(c,t*.54).multiplyScalar(s===0?1.34:1)
        colors.push(col.r,col.g,col.b)
      }
      const i=k*3
      if(k) index.push(i-3,i-2,i,i-2,i+1,i,i-2,i-1,i+1,i-1,i+2,i+1)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.setIndex(index)
    geo.computeVertexNormals()
    mesh(mount,geo,featherMat)
    pipe(mount,trim,feather.getPoints(20).slice(0,7),.008,10)
    plumes.push(mount)
  }

  const sash=new T.Group()
  hips.add(sash)
  sash.position.set(.21,.056,-.113)
  const ribbons=[]
  for(let s=0;s<2;s++){
    const positions=[],uv=[],idx=[]
    for(let i=0;i<=19;i++){
      for(const side of [-1,1]){
        positions.push(0,0,0)
        uv.push(side===1?1:0,i/19)
      }
      if(i)idx.push(i*2-2,i*2,i*2-1,i*2-1,i*2,i*2+1)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(idx)
    const tie=mesh(sash,geo,s===0?tunic:scale)
    tie.frustumCulled=false
    ribbons.push(geo)
  }

  const arms=[]
  for(const side of [-1,1]){
    const pauldron=new T.Group(), upper=new T.Group(), fore=new T.Group(), hand=new T.Group()
    torso.add(pauldron,upper,fore,hand)
    pauldron.position.set(side*.259,.524,.004)
    pauldron.rotation.z=side*.37
    for(let i=0;i<4;i++){
      const plate=ellipsoid(pauldron,i===0?gold:scale,side*(.028+i*.010),.073-i*.043,.005,.124-i*.007,.099-i*.013,.138-i*.01)
      plate.rotation.z=side*(.32-i*.15)
      pipe(pauldron,trim,[V(-side*.064,.073-i*.044,.110-i*.01),V(side*.046,.084-i*.044,.142-i*.01),V(side*.123,.115-i*.047,.068-i*.007),V(side*.101,.133-i*.045,-.051+i*.005)],.010,12)
    }
    ellipsoid(upper,tunic,0,-.143,0,.099,.197,.095)
    for(let i=0;i<3;i++)cylinder(upper,iron,.088,.093,.042,0,-.097-i*.051,0)
    ellipsoid(fore,leather,0,-.117,0,.075,.146,.076)
    ellipsoid(fore,gold,0,-.111,.034,.077,.119,.054)
    ellipsoid(fore,scale,0,-.121,.064,.056,.085,.032)
    for(const y of [-.032,-.196])cylinder(fore,trim,.080,.079,.025,0,y,0)
    ellipsoid(hand,glove,0,-.035,0,.062,.081,.064)
    for(let i=0;i<3;i++)ellipsoid(hand,skin,-.032+i*.027,-.034,.046,.013,.042,.017)
    arms.push({side,upper,fore,hand})
  }

  const staff=new T.Group(), tip=new T.Object3D()
  torso.add(staff)
  cylinder(staff,leather,.030,.027,2.46,0,0,0,11)
  cylinder(staff,iron,.036,.036,.245,0,.013,0,11)
  for(const side of [-1,1]){
    cylinder(staff,gold,.045,.044,.33,0,side*1.129,0,10)
    for(let i=0;i<7;i++){
      const ring=cylinder(staff,i%2===0?trim:iron,.049-i*.001,.047-i*.001,.024,0,side*(1.278-i*.044),0)
      ring.rotation.z=.06
    }
    ellipsoid(staff,gold,0,side*1.30,0,.045,.049,.046)
  }
  staff.add(tip)
  tip.position.y=1.32

  function pose(time,gait,pace,action,elapsed,aura){
    const swing=sin(gait)
    let bend=0,staffTilt=.98,staffPitch=-.14,staffTwist=.07
    let sx=-.286,sy=.282,sz=.16
    if(action==='kindle'){
      const lift=Math.min(elapsed*5,1)
      staffTilt=.98-1.46*lift
      staffPitch=-.20-.19*lift
      sy+=.23*lift
      sz+=.10*lift
    }
    if(action==='sweep'){
      const spin=T.MathUtils.smoothstep(elapsed,.08,.66)
      bend=.15*sin(spin*PI)
      staffTilt=1.35+.25*sin(spin*PI)
      staffTwist=spin*PI*2+.28
      sx=-.31+.20*sin(spin*PI*2)
      sy=.21+.19*sin(spin*PI)
      sz=.23
    }
    if(action==='focus'||action==='summon'){
      const lift=sin(T.MathUtils.clamp(elapsed*1.7,0,1)*PI*.5)
      staffTilt=1.09-.17*lift
      staffPitch=-.23+.25*lift
      sy=.258+.095*lift
      sz=.21
    }
    hips.position.y=.816+Math.abs(swing)*.037*pace+.012*sin(time*2.9)-bend*.32
    torso.rotation.set(.045+pace*.12+bend,.055*sin(gait)*pace,-.033*sin(gait)*pace+bend*.30)
    helmet.rotation.set(.032*sin(time*1.25),.10*sin(time*.6)+.08*pace*swing,.024*cos(time*1.58))
    for(let i=0;i<legs.length;i++){
      const {leg,shoe}=legs[i], phase=i===0?swing:-swing
      leg.rotation.set(phase*.57*pace,0,(i===0?1:-1)*(.072+bend*.31))
      shoe.rotation.x=-Math.max(0,-phase)*pace*.69
    }
    for(let i=0;i<plumes.length;i++){
      plumes[i].rotation.set(.075*sin(time*2.4+i)+pace*.31,.075*cos(time*1.84+i)+bend,.083*sin(time*2.7+i*.87)+pace*.09)
    }
    for(let i=0;i<skirts.length;i++){
      const panel=skirts[i]
      panel.rotation.x=cos(i/7*2*PI)*(.15*pace+.10*swing*pace)+bend*.11
      panel.rotation.z=sin(i/7*2*PI)*(.10*pace+.06*swing*pace)
    }
    for(let r=0;r<ribbons.length;r++){
      const geo=ribbons[r],pos=geo.getAttribute('position')
      for(let i=0;i<=19;i++){
        const t=i/19,len=t*(r===0?1:.74),width=.027*(1-t)**.77
        const x=len*(.97+.16*sin(time*2.9+t*5+r))
        const z=-len*(.47+pace*.39)+.12*sin(time*3-t*4+r)*t
        const y=-len*.42+.165*sin(time*3.5-t*7+r)*t+pace*len*.24-.09*sin(t*PI)
        pos.setXYZ(i*2,x,y-width,z)
        pos.setXYZ(i*2+1,x,y+width,z+.012)
      }
      pos.needsUpdate=true
      geo.computeVertexNormals()
    }

    sx+=.034*pace*swing
    sy+=.022*sin(time*3)
    staff.position.set(sx,sy,sz)
    staff.rotation.set(staffPitch,staffTwist,staffTilt,'YXZ')
    for(const arm of arms){
      const {side,upper,fore,hand}=arm
      const shoulder=V(side*.247,.516,.018)
      const target=side<0?V(sx,sy,sz):V(.24,.17+Math.abs(swing)*pace*.05,.15+.11*swing*pace+sin(time*2.5)*.025)
      if(side>0 && (action==='focus'||action==='summon'))target.lerp(V(.055,.479,.299),Math.min(elapsed*2.3,1))
      const elbow=shoulder.clone().lerp(target,.55).add(V(side*.101,-.075,-.055))
      upper.position.copy(shoulder)
      upper.quaternion.setFromUnitVectors(qAxis,temp.subVectors(elbow,shoulder).normalize())
      upper.scale.y=shoulder.distanceTo(elbow)/.29
      fore.position.copy(elbow)
      fore.quaternion.setFromUnitVectors(qAxis,temp.subVectors(target,elbow).normalize())
      fore.scale.y=elbow.distanceTo(target)/.23
      hand.position.copy(target)
      hand.quaternion.copy(fore.quaternion)
    }
    for(let i=0;i<all.length;i++)all[i].emissiveIntensity=aura*(i===3||i===4?.38:i===1||i===0?1.48:.77)
    return bend
  }
  return {root,tip,pose}
}
