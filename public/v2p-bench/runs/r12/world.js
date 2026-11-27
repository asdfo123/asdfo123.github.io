import * as T from '../../_shared/three.module.js'

export function rng(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function canvasTexture(size, paint, color = true) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  paint(canvas.getContext('2d'), size)
  const texture = new T.CanvasTexture(canvas)
  if (color) texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

const { sin, cos, exp, PI } = Math
const range = (random, min, max) => min + (max - min) * random()
const mound = (x, z, a, b, width, length) => exp(-(((x - a) / width) ** 2 + ((z - b) / length) ** 2))
export function surface(x, z) {
  const base = 0.14 * sin(x * .54 + z * .26) + .11 * cos(z * .63 - x * .39)
  const wind = .055 * sin(x * 1.8 + z * .92) + .04 * cos(z * 2.1 + x * .48)
  const rough = (.018 * sin(x * 4.4 - z * 1.1) + .015 * cos(z * 4.8 + x * 2.4)) * (0.5 + .5 * sin(x * .5 + z * .9))
  const bowl = -.29 * mound(x,z,.12,1.5,1.19,1.9) + .32 * mound(x,z,1.32,2.55,.79,1.3)
  const bank = .22*mound(x,z,-.77,2.7,.66,1.27) + .24*mound(x,z,2.28,3,1.07,.96)
  const ripples = .095*sin(x*8+z*4.5)*mound(x,z,1.7,2.7,1.34,1.15)
  return base + wind + rough + bowl + bank + ripples + .37 * mound(x,z,-3.7,-7.5,4.8,3.7) + .40 * mound(x,z,10,-12,5,8) + .28 * mound(x,z,-2.5,4.8,2.4,1.1)
}

function granularTexture(kind, seed) {
  return canvasTexture(256, (ctx, size) => {
    const data = ctx.createImageData(size, size), pixels = data.data, random = rng(seed)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size * 2 * PI, v = y / size * 2 * PI
        const fleck = 12 * (random() - .5), r = sin(3 * u + sin(4 * v)) * cos(3 * v - sin(3 * u))
        const bark = sin(u * 24 + 2 * sin(v * 2) + 2 * cos(u * 3 - v * 2)) * cos(u * 13 + sin(v * 3))
        const stone = sin(4 * u + 5 * v + 2 * sin(5 * u)) * cos(3 * v - sin(9 * u))
        let color
        if (kind === 'snow') color = [212, 222, 234].map(n => n + fleck + r * 4)
        if (kind === 'bump') color = Array(3).fill(137 + fleck * 3 + 12 * r + 9 * cos(17 * u + 13 * v))
        if (kind === 'rough') color = Array(3).fill(219 + 12 * r + fleck * 2)
        if (kind === 'bark') color = [69, 60, 53].map(n => n + bark * 28 + r * 15 + fleck)
        if (kind === 'stone') color = [113, 119, 118].map(n => n + 24 * stone + 13 * r + fleck * 1.7)
        const i = (x + y * size) * 4
        pixels.set([...color, 255], i)
      }
    }
    ctx.putImageData(data, 0, 0)
  }, !['rough', 'bump'].includes(kind))
}

function setAttributes(geo, name, values, size) {
  geo.setAttribute(name, new T.Float32BufferAttribute(values, size))
}
class Batch {
  constructor() {
    this.positions = []
    this.uvs = []
    this.colors = []
  }
  triangle(a, b, c, color, uv = [0, 0, 1, 0, 1, 1]) {
    this.positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
    this.uvs.push(...uv)
    for (let i = 0; i < 3; i++) this.colors.push(color.r, color.g, color.b)
  }
  quad(a, b, c, d, color, uv = [0,0,1,0,1,1,0,1]) {
    this.triangle(a,b,c,color,uv.slice(0,6))
    this.triangle(a,c,d,color,[uv[0],uv[1],uv[4],uv[5],uv[6],uv[7]])
  }
  mesh(material, parent) {
    const geo = new T.BufferGeometry()
    setAttributes(geo, 'position', this.positions, 3)
    setAttributes(geo, 'uv', this.uvs, 2)
    setAttributes(geo, 'color', this.colors, 3)
    geo.computeVertexNormals()
    const mesh = new T.Mesh(geo, material)
    parent.add(mesh)
    return mesh
  }
}
const V = (x,y,z) => new T.Vector3(x,y,z)
const axes = direction => {
  const tangent = V(0, 1, 0).cross(direction)
  if (tangent.lengthSq() < 0.00001) tangent.set(1, 0, 0)
  tangent.normalize()
  const normal = direction.clone().cross(tangent).normalize()
  return [tangent, normal]
}
function wood(batch, start, end, r1, r2, tint, sides = 6, snow = false) {
  const [right, up] = axes(end.clone().sub(start).normalize())
  for (let j = 0; j < sides; j++) {
    const a = j / sides * 2*PI, b = (j + 1) / sides * 2*PI
    const aa = right.clone().multiplyScalar(cos(a)).addScaledVector(up,sin(a))
    const bb = right.clone().multiplyScalar(cos(b)).addScaledVector(up,sin(b))
    const color = tint.clone().multiplyScalar(.79 + .27 * sin(a) ** 2)
    batch.quad(start.clone().addScaledVector(aa,r1),start.clone().addScaledVector(bb,r1),end.clone().addScaledVector(bb,r2),end.clone().addScaledVector(aa,r2),color,[j/sides,0,(j+1)/sides,0,(j+1)/sides,1,j/sides,1])
    if (snow && aa.y > .29 && bb.y > .29) {
      snow.quad(start.clone().addScaledVector(aa,r1*1.09),start.clone().addScaledVector(bb,r1*1.09),end.clone().addScaledVector(bb,r2*1.16),end.clone().addScaledVector(aa,r2*1.16),new T.Color('#a3b3c4'))
    }
  }
}

function needleTexture() {
  return canvasTexture(512, (ctx, size) => {
    const random = rng(557), green = ['#3a4b47','#44564f','#4c5d55','#586861','#273a37','#677672']
    const frost = ['#c2ccd0','#a6b7c2','#d3dce0','#879aa8','#adc0c9','#728892']
    ctx.lineCap = 'round'
    function stroke(x,y,x2,y2,width,color) {
      ctx.beginPath()
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.moveTo(x,y)
      ctx.lineTo(x2,y2)
      ctx.stroke()
    }
    function twig(x,y,dx,dy,span) {
      stroke(x,y,x+dx,y+dy,4,'#565751')
      for (let n = 0; n < 74; n++) {
        const t = random(), side = random() > .5 ? 1 : -1, d = range(random,6,span) * (1 - t * .64)
        const a = x + dx*t, b = y + dy*t
        stroke(a,b,a+range(random,5,21)+abs(dy)*.006*d, b+side*d,range(random,.7,2.6),green[Math.floor(random()*green.length)])
      }
      for (let n = 0; n < 47; n++) {
        const t = random(), a = x + dx*t + range(random,-8,8), b = y + dy*t + range(random,-span*.29,span*.17)
        const stretch = range(random,2,13) * (1-t*.4)
        ctx.fillStyle = frost[Math.floor(random()*frost.length)]
        ctx.beginPath()
        ctx.ellipse(a,b,stretch,range(random,1,5.8),-.14,0,2*PI)
        ctx.fill()
      }
    }
    const abs = Math.abs
    stroke(0,263,size-7,253,8,'#585755')
    for (let j = 0; j < 17; j++) {
      const t = (j+1)/19, x = t*size*.86, y = 258+sin(t*4)*11
      const length = (sin(t*PI)*135 + 36) * (1-.46*t)
      for (const side of [-1,1]) {
        const dy = side * length * range(random,.63,1.15)
        const dx = (1-t) * range(random,38,97) + 24
        twig(x,y,dx,dy,range(random,17,39))
        twig(x+dx*.54,y+dy*.54,dx*.63,-dy*.24,range(random,10,25))
      }
    }
    twig(370,252,130,-7,30)
  })
}

export function makeWorld(scene, economy) {
  const random = rng(4686)
  const rockMap = granularTexture('stone', 258)
  const barkMap = granularTexture('bark', 196)
  const map = granularTexture('snow', 826), bumpMap = granularTexture('bump', 587), roughnessMap = granularTexture('rough', 916)
  for (const texture of [map,bumpMap,roughnessMap]) {
    texture.wrapS = texture.wrapT = T.RepeatWrapping
    texture.repeat.set(48,48)
  }
  const earth = new T.PlaneGeometry(118,118,148,148)
  earth.rotateX(-PI*.5)
  const pos = earth.getAttribute('position')
  const colors = [], tint = new T.Color()
  const patch = (x,z) => {
    const drift = sin(x*.49 + z * .69) * cos(z*.51 - x*.71) + .4*cos(x*1.57-z*1.28)
    const stripe = .53+.47*sin((z+x*.39)*5.7+sin(x*3)*.36)
    const sun = (.48 * mound(x,z,6.4,-4,3.0,2.2) + .25 * mound(x,z,8,-10,5,1.8) + .18 * mound(x,z,8.6,.5,2.7,1.1)) * stripe
    const shade = .20 * mound(x,z,-6,-6,6,14) + .14 * mound(x,z,1,-6.4,4,2.5) + .19 * mound(x,z,.08,1.06,.53,.46)
    return .66 + .11*drift + sun - shade
  }
  for (let i=0;i<pos.count;i++) {
    const u=pos.getX(i)/59,v=pos.getZ(i)/59
    const x=59*(u*.46+u**3*.54), z=59*(v*.46+v**3*.54), light=patch(x,z)
    pos.setXYZ(i,x,surface(x,z),z)
    earth.attributes.uv.setXY(i,x/118+.5,.5-z/118)
    tint.setRGB(light*.77,light*.88,light, T.LinearSRGBColorSpace)
    colors.push(tint.r,tint.g,tint.b)
  }
  earth.computeVertexNormals()
  setAttributes(earth,'color',colors,3)
  const groundMat=economy?new T.MeshLambertMaterial({vertexColors:true,map}):new T.MeshStandardMaterial({vertexColors:true,map,bumpMap,bumpScale:.046,roughnessMap,roughness:.93})
  const ground = new T.Mesh(earth,groundMat)
  ground.receiveShadow = true
  scene.add(ground)

  const bark = new Batch(), snowyWood = new Batch(), needles = new Batch(), grass = new Batch()
  const obstacles = []
  const needleMap = needleTexture()
  function fan(origin, end, width, roll, tint) {
    const direction = end.clone().sub(origin).normalize()
    const [right, up] = axes(direction)
    right.applyAxisAngle(direction,roll)
    const lateral = right.multiplyScalar(width * .39)
    const front = origin.clone().addScaledVector(direction, -.08)
    const bulge = up.multiplyScalar(width*.07)
    const tip=lateral.clone().multiplyScalar(.52)
    needles.quad(front.clone().sub(lateral),end.clone().sub(tip).add(bulge),end.clone().add(tip).add(bulge),front.add(lateral),tint,[0,0,1,0,1,1,0,1])
  }
  function pine(x,z,height,lean,detailed = true) {
    const base = V(x,surface(x,z) - .1,z), radius = height*range(random,.023,.029)
    const top = V(x+lean,height+base.y,z+.4*lean)
    const color = new T.Color().setScalar(range(random,.72,1.15))
    const snowColor = new T.Color('#afc0ca')
    const joints = [base,V(x-lean*.13,base.y+height*.21,z),V(x+lean*.34,base.y+height*.58,z+lean*.18),top]
    wood(bark,joints[0],joints[1],radius*1.21,radius*.84,color,8)
    wood(bark,joints[1],joints[2],radius*.84,radius*.51,color,8)
    wood(bark,joints[2],joints[3],radius*.51,.016,color,7)
    if (detailed) {
      for (let k=0;k<4;k++) {
        const a=range(random,0,2*PI), rx = x+cos(a)*radius*range(random,2.6,4.4), rz=z+sin(a)*radius*range(random,2.6,4.4)
        wood(bark,base.clone().add(V(0,.29,0)),V(rx,surface(rx,rz)+.026,rz),radius*.56,.02,color,5,snowyWood)
      }
      obstacles.push({x,z,r:radius*.79})
    }
    const levels = detailed ? 9 : 6
    for(let layer=0;layer<levels;layer++){
      const level = .21 + layer / levels * .76
      const count = detailed ? 5 : 3
      const angle = layer * 2.4 + random()
      for(let j=0;j<count;j++){
        const a = angle+j*2*PI/count+range(random,-.31,.31)
        const length = height * (.07 + .29*(1-level)**.88) * range(random,.68,1.34)
        const o = V(x+lean*level**2,base.y+height*level+range(random,-.22,.22),z+.4*lean*level)
        const mid=V(o.x+cos(a)*length*.53,o.y-length*range(random,.08,.36),o.z+sin(a)*length*.53)
        const end=V(o.x+cos(a)*length,o.y-length*range(random,.07,.34),o.z+sin(a)*length)
        if(detailed){
          wood(bark,o,mid,radius*(1-level)*.31,radius*.065,color,5)
          wood(bark,mid,end,radius*.065,.006,color,5,snowyWood)
        }
        const branchColor = snowColor.clone().multiplyScalar(range(random,.46,1.05))
        fan(o.clone().lerp(mid,.12),end,length*range(random,.81,1.20),range(random,-.68,.68),branchColor)
        if (detailed) {
          for(const s of [-1,1]){
            const fork=o.clone().lerp(mid,.42)
            const reach=length*range(random,.63,.91)
            const target = V(fork.x+cos(a+s*.66)*reach, end.y-length*.12,fork.z+sin(a+s*.66)*reach)
            fan(fork,target,length*.57,range(random,-1.05,1.05),branchColor)
          }
          if (layer < levels-2 && random() > .66) {
            const fork = mid.clone().lerp(end,.36)
            fan(fork, end.clone().add(V(cos(a)*.4,-length*.53,sin(a)*.4)),length*.42,range(random,-.6,.6),branchColor)
          }
        }
      }
    }
  }

  const placed = [
    [-6.7,-4.8,12,-.75],[-4.8,-9.3,13,.4],[2.8,-8.2,14,2.1],[5.4,-11,12,-.44],
    [8.8,-6.7,12,.48],[-10,-1.8,14,-.9],[-10.8,-9,11,.2],[.1,-12.5,11,-.7],
    [-2.3,-8.3,6.8,-.65],[-.04,-6.8,5.3,.44],[1.28,-5.2,4.5,.33],[10.8,.2,12,-.3],
    [-7.4,3.4,12,1.3],[11.1,5.7,13,-1.6],[-1.3,-16,14,-.3],[9.55,-10.4,6.6,.3]
  ]
  for (const shape of placed) pine(...shape)
  for(let i=0;i<113;i++){
    const x = range(random,-51,51), z = range(random,-52,29)
    if (z>-13 && Math.abs(x)<10.4) continue
    const detailed = Math.hypot(x,z*.74)<17
    pine(x,z,range(random,4.8,14.8),range(random,-.93,.93),detailed)
  }

  function deadBranch(points,width){
    const tint=new T.Color('#837e78')
    for(let i=1;i<points.length;i++){
      const start=points[i-1],end=points[i], radius=width*(1-(i-1)/points.length)
      wood(bark,start,end,radius,radius*.57,tint,6,snowyWood)
      if(i===1)continue
      const bend=end.clone().add(V(range(random,-.34,.30),range(random,-.38,-.16),range(random,-.38,.14)))
      wood(bark,start.clone().lerp(end,.42),bend,radius*.54,.007,tint,5)
      wood(bark,bend,bend.clone().add(V(range(random,-.19,.25),-.26,.08)),.010,.002,tint,4)
    }
  }
  deadBranch([V(-7.1,7.5,-4.8),V(-4.5,6.64,-4.61),V(-2.73,6.00,-4.38),V(-1.57,5.23,-4.08),V(-1.1,4.71,-3.74)],.18)
  deadBranch([V(3.55,6.92,-8.02),V(2.91,5.77,-6.3),V(2.31,4.87,-5.9),V(1.72,4.33,-5.12),V(1.43,4.16,-4.72)],.12)
  deadBranch([V(5.72,9.13,-11.04),V(3.2,7.45,-9.52),V(1.73,7,-8.40),V(.81,6.02,-8.25),V(.72,5.24,-7.92)],.15)

  const stoneMaterial = new T.MeshStandardMaterial({map:rockMap, bumpMap:economy?null:rockMap,bumpScale:.19,roughness:.91,vertexColors:true})
  function boulder(x,z,a,b,c,turn,sink=0) {
    const geo = new T.IcosahedronGeometry(1,3), pos = geo.getAttribute('position'), colors = []
    const stone = new T.Color('#4a555d'), snowy = new T.Color('#d4e0e7')
    for (let i=0;i<pos.count;i++){
      const u=pos.getX(i),v=pos.getY(i),w=pos.getZ(i)
      const noise=sin(u*13+v*5)*cos(w*11-v*3)*.067 + cos(u*6 - w*5 + v*3)*.094
      const line = sin(u*6+w*8)-sin(w*11+u*12)*.45
      const layer=.051*sin(v*24+w*6)
      pos.setXYZ(i,u*a*(1+noise+layer),v*b*(1+noise+layer)+u*b*.34,w*c*(1+noise+layer))
      const ice = T.MathUtils.smoothstep(v+line*.22+noise*2,.56,.93)*.85
      const color=stone.clone().lerp(snowy,ice).multiplyScalar(.82+.42*line*line)
      colors.push(color.r,color.g,color.b)
    }
    setAttributes(geo,'color',colors,3)
    geo.computeVertexNormals()
    const normals=geo.attributes.normal,normal=V(0,0,0),radial=V(0,0,0)
    for(let i=0;i<pos.count;i++){
      normal.fromBufferAttribute(normals,i)
      radial.set(pos.getX(i)/(a*a),pos.getY(i)/(b*b),pos.getZ(i)/(c*c)).normalize()
      normal.lerp(radial,.53).normalize()
      normals.setXYZ(i,normal.x,normal.y,normal.z)
    }
    const rock = new T.Mesh(geo,stoneMaterial)
    rock.rotation.y=turn
    rock.position.set(x,surface(x,z)+b*.30-sink,z)
    rock.castShadow=true
    rock.receiveShadow=true
    scene.add(rock)
    obstacles.push({x,z,r:Math.min(a,c)*.74})
  }
  boulder(-3.72,-6.96,2.42,1.38,1.03,.12)
  boulder(-4.58,-7.78,1.56,1.31,1.20,-.53)
  boulder(-5.41,-6.15,.92,.42,.7,.3)
  boulder(7.25,-9.9,1.33,.46,.71,.45)
  boulder(3.96,-9.54,.92,.52,.54,.1)
  for(let i=0;i<25;i++){
    const x=range(random,-23,24), z=range(random,-32,9)
    if (Math.abs(x)<3.6 && z>-4) continue
    boulder(x,z,range(random,.13,.55),range(random,.13,.46),range(random,.17,.77),random()*PI,.14)
  }
  function log(a,b,r){
    a[1]+=surface(a[0],a[2])
    b[1]+=surface(b[0],b[2])
    const start=V(...a),end=V(...b), mid=start.clone().lerp(end,.48).add(V(0,.12,.20))
    const color = new T.Color('#a1a3ad')
    wood(bark,start,mid,r,r*.83,color,9,snowyWood)
    wood(bark,mid,end,r*.83,r*.31,color,9,snowyWood)
    wood(bark,mid,mid.clone().add(V(.55,.24,.48)),r*.57,.017,color,5,snowyWood)
    wood(bark,start.clone().lerp(mid,.5),start.clone().lerp(mid,.5).add(V(-.41,.34,.34)),r*.42,.013,color,5,snowyWood)
  }
  log([-5.7,.2,-5.85],[-2.55,.35,-6.15],.18)
  log([-12,.22,-4.4],[-6.4,.16,-8.3],.31)
  log([5.6,.09,-13.93],[10.9,.16,-15.7],.23)

  function tuft(x,z,size) {
    const color=new T.Color(random()>.4?'#666963':'#878276')
    for(let j=0;j<range(random,8,17);j++){
      const a=range(random,0,2*PI), r=range(random,.01,.25)*size
      const u=x+cos(a)*r, w=z+sin(a)*r, y=surface(u,w)-.024
      const h=range(random,.11,.45)*size, spread=range(random,.06,.29)*size
      const start=V(u,y,w), mid=V(u+cos(a)*spread*.4,y+h*.68,w+sin(a)*spread*.4), end=V(u+cos(a)*spread,y+h,w+sin(a)*spread)
      const width=range(random,.007,.017)*size, right=V(-sin(a)*width,0,cos(a)*width)
      grass.quad(start.clone().sub(right),start.clone().add(right),mid.clone().addScaledVector(right,.5),mid.clone().addScaledVector(right,-.5),color)
      grass.triangle(mid.clone().addScaledVector(right,-.5),mid.clone().addScaledVector(right,.5),end,color)
      if (j%6===0) wood(bark,start,mid,width*.55,width*.21,color,3)
    }
  }
  for(let i=0;i<335;i++){
    const x=range(random,-34,35), z=range(random,-25,15)
    if(Math.hypot(x,z-1.2)<2.35 || (z>-5.5 && z<0 && x>2.1 && x<5 && random()>.4)) continue
    tuft(x,z,range(random,.38,1.04))
  }
  for (const [x,z,s] of [[-4.7,2.5,1.17],[-4.38,2.45,.82],[2.8,-1.7,.85],[3.19,-1.87,.7],[4,-1.3,.9],[-2.7,-2.5,.66],[-3.28,-2.25,.95],[4.93,1.6,1],[4.3,1.3,.79],[-4.7,-.7,.73],[5.35,-3.2,1.0]]) tuft(x,z,s)

  function scrub(x,z,h) {
    const o = V(x,surface(x,z)-.04,z)
    for (let j=0;j<7;j++) {
      const a=range(random,0,2*PI), r=h*range(random,.27,.81), rise=range(random,.35,1.2)*h
      const start=o.clone().add(V(range(random,-.15,.15),0,range(random,-.15,.15)))
      const fork=start.clone().add(V(cos(a)*r*.38,rise*.53,sin(a)*r*.38))
      const end=start.clone().add(V(cos(a)*r,rise,sin(a)*r))
      wood(bark,start,fork,.024*h,.011*h,new T.Color('#acb2ad'),4)
      wood(bark,fork,end,.011*h,.003,new T.Color('#858c90'),4,snowyWood)
      const shaderTint=new T.Color(random()>.45?'#9dadaf':'#768e9e')
      fan(fork,end.clone().add(V(cos(a)*.27,.075,sin(a)*.27)),h*.54,range(random,-1.3,1.3),shaderTint)
      const side=end.clone().lerp(fork,.25).add(V(cos(a+.95)*h*.45,.09,sin(a+.95)*h*.45))
      fan(fork,side,h*.43,range(random,-1,1),shaderTint)
    }
  }
  for(let i=0;i<83;i++){
    const x=range(random,-26,25), z=range(random,-30,6)
    if(Math.abs(x)<5 && z>-3.6) continue
    scrub(x,z,range(random,.24,.98))
  }
  for(const [x,z,h] of [[-2.2,-4.35,1.25],[-1.4,-4.97,1.25],[-.72,-4.65,1.32],[.46,-4.92,1.48],[1.26,-5.7,1.35],[2.36,-4.6,.83],[-3.15,-4.68,.92],[-4.4,-4.28,.68],[4.7,-6.7,1.1],[-5.4,-3.3,.81]]) scrub(x,z,h)

  bark.mesh(new T.MeshStandardMaterial({map:barkMap,bumpMap:barkMap,bumpScale:.16,roughness:.96,vertexColors:true}),scene)
  snowyWood.mesh(new T.MeshStandardMaterial({vertexColors:true,roughness:.9,side:T.DoubleSide}),scene)
  grass.mesh(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1}),scene)
  const crowns = needles.mesh(new T.MeshBasicMaterial({map:needleMap,alphaTest:.43,vertexColors:true,side:T.DoubleSide,color:0xa0b0bd}),scene)
  crowns.frustumCulled = false
  crowns.renderOrder=1

  const footprint = canvasTexture(64,(ctx,s)=>{
    const grad=ctx.createRadialGradient(32,32,3,32,32,30)
    grad.addColorStop(0,'rgba(30,41,57,.75)')
    grad.addColorStop(.48,'rgba(38,48,63,.50)')
    grad.addColorStop(.68,'rgba(163,183,197,.42)')
    grad.addColorStop(1,'rgba(163,183,197,0)')
    ctx.fillStyle=grad
    ctx.fillRect(0,0,s,s)
  })
  const footprintMat=new T.MeshBasicMaterial({map:footprint,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,opacity:.81})
  const printGeo=new T.PlaneGeometry(.225,.42)
  printGeo.rotateX(-PI*.5)
  const prints=Array.from({length:112},()=>{
    const mesh=new T.Mesh(printGeo,footprintMat)
    mesh.visible=false
    scene.add(mesh)
    return mesh
  })
  let cursor=0
  function step(x,z,angle,side){
    const px=x+cos(angle)*side*.145, pz=z-sin(angle)*side*.145
    const mesh=prints[cursor++%prints.length]
    mesh.position.set(px,surface(px,pz)+.023,pz)
    mesh.rotation.set((surface(px,pz-.16)-surface(px,pz+.16))/.32,angle,(surface(px+.13,pz)-surface(px-.13,pz))/.26,'YXZ')
    mesh.visible=true
  }
  function resetPrints(){
    for(const print of prints)print.visible=false
    cursor=0
    for(let i=0;i<8;i++){
      const x=-1.7+i*.21, z=5.6-i*.51
      step(x,z,-.39,i%2===0?1:-1)
    }
  }
  return {obstacles,step,resetPrints}
}
