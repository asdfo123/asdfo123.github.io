import * as T from '../../_shared/three.module.js';
import {TAU, clamp, mix, smooth, random, group, mesh, ellipsoid, line, extruded, surface, mergeMeshes} from './materials.js';

function turnedBody(profile, seed = 3, sides = 30, corrugation = .027, opening = 0) {
  const points = profile.map(([y,x,z,c = 0]) => new T.Vector4(y,x,z,c));
  const rand = random(seed);
  const variation = Array.from({length:sides}, () => (rand() - .5) * 2);
  const p = [], uv = [], idx = [];
  const length = points.length;
  for (let j = 0; j < length; j++) {
    const {x:y, y:rx, z:rz, w:offset} = points[j];
    for (let i = 0; i <= sides; i++) {
      const a = opening * .5 + i / sides * (TAU - opening);
      const fold = 1 + Math.cos(a * 9 + j * .2) * corrugation + variation[i % sides] * corrugation * .45;
      p.push(Math.sin(a) * rx * fold, y + Math.sin(a * 4 + j * .1) * corrugation, offset + Math.cos(a) * rz * fold);
      uv.push(i / sides, j / (length - 1));
      if (j && i) {
        const b = j * (sides + 1) + i, a = b - sides - 1;
        idx.push(a-1,a,b-1,a,b,b-1);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function foldedPanel(w, h, sides = 14, ragged = .11) {
  const p = [], uv = [], idx = [];
  for (let j = 0; j <= 12; j++) for (let i = 0; i <= sides; i++) {
    const t = j / 12, s = (i / sides - .5) * 2;
    const end = Math.pow(t,6) * (Math.sin(i * 1.8) * .58 + Math.cos(i * .91) * .42) * ragged;
    p.push(s * w * (.35 + .22 * t), -t * h + end,
      t * .115 + Math.cos(s * 10 + t * 1.8) * w * (.045 + .04 * t) - s * s * w * .16);
    uv.push(i / sides, t);
    if (i && j) {
      const k = j * (sides + 1) + i, a = k - sides - 1;
      idx.push(a-1,a,k,a-1,k,k-1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function cylinder(parent, material, x,y,z, top, bottom, length, sides = 14) {
  return mesh(parent, new T.CylinderGeometry(top,bottom,length,sides), material,x,y,z);
}

function torus(parent, material, x,y,z, major, minor, rx = 0, ry = 0) {
  const o=mesh(parent,new T.TorusGeometry(major,minor,7,25),material,x,y,z);
  o.rotation.set(rx,ry,0);
  return o;
}

function cuff(parent, material, y, radius, width, z = 0) {
  cylinder(parent,material,0,y,z,radius,radius * .95,width,14);
}

function litMetal(color, emissive = '#000000', intensity = 0) {
  return new T.MeshStandardMaterial({color, emissive, emissiveIntensity:intensity, metalness:.37, roughness:.38});
}

function pilgrim(scene) {
  const indigo = surface('cloth', ['#1a2232','#29384d','#45526b','#67788b'], {side:T.DoubleSide, seed:5});
  const canvas = surface('cloth', ['#333531','#606457','#aaa68d','#c5bfa3'], {side:T.DoubleSide, seed:24});
  const leather = surface('bark', ['#231a18','#413125','#634a36'], {seed:41, bump:.47});
  const red = surface('cloth', ['#362019','#643725','#97513a','#ba704f'], {side:T.DoubleSide, seed:81});
  const brass = surface('stone', ['#593923','#977348','#c39b5c','#e7ba73'], {metalness:.61, roughness:.49, seed:19});
  const bone = surface('stone', ['#3b3832','#7a796c','#adae9b'], {seed:78, bump:.38});
  const dark = new T.MeshStandardMaterial({color:'#1b2329',roughness:.65});
  const grip = new T.MeshStandardMaterial({color:'#493427',roughness:.91});
  const eye = litMetal('#d1ab65','#ffb84d',.37);
  const root = group(scene), rig = group(root);
  const hip = group(rig,0,.87,0);
  const coat = group(hip,0,.105,0);
  mesh(coat, turnedBody([[-.09,.295,.225],[.015,.28,.22],[.14,.29,.213],[.28,.333,.226],
    [.43,.369,.22],[.52,.301,.177],[.56,.18,.13],[.575,.08,.09]],18,26,.025), indigo);
  ellipsoid(coat,dark,0,.565,0,.156,.087,.139);
  cuff(coat,red,.055,.322,.14);
  cuff(coat,leather,.076,.336,.045);
  torus(coat,brass,.026,.073,-.303,.069,.016);
  const skirts = [];
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6 + .21;
    const flap = group(hip,Math.sin(a) * .234,.09,Math.cos(a) * .19);
    flap.rotation.y = a;
    const material = i === 2 || i === 4 ? red : indigo;
    mesh(flap,foldedPanel(.39,i % 3 === 0 ? .444 : .54,11,.055),material);
    line(flap,canvas,[[-.13,-.105,.018],[-.17,-.31,.045],[-.197,-.46,.052]],.012,4);
    skirts.push(flap);
  }

  line(coat,leather,[[-.295,.475,-.133],[-.16,.388,-.215],[.021,.241,-.244],[.208,.088,-.225]],.042,7);
  line(coat,red,[[.275,.499,-.147],[.127,.389,-.217],[-.025,.278,-.253],[-.236,.109,-.198]],.033,6);
  const crest=mesh(coat,extruded([[0,.113],[.094,.039],[.069,-.069],[0,-.109],[-.069,-.069],[-.094,.039]],.018,.009),brass,0,.319,-.276);
  crest.rotation.y = Math.PI;
  torus(coat,dark,0,.317,-.299,.052,.009);
  const bottle = group(coat,-.254,.091,-.228);
  bottle.rotation.set(-.32,.38,.47);
  ellipsoid(bottle,red,0,0,-.03,.111,.131,.104);
  ellipsoid(bottle,red,0,.124,-.025,.065,.087,.067);
  cuff(bottle,brass,.161,.052,.055,-.026);
  torus(bottle,leather,0,.064,-.026,.079,.012,Math.PI/2);
  const knot=group(coat,.255,.061,-.16);
  mesh(knot,foldedPanel(.185,.39,9,.07),red,0,0,-.06).rotation.y=Math.PI;

  const head = group(coat,0,.649,.015);
  ellipsoid(head,dark,0,.058,-.025,.169,.219,.154);
  const hood = mesh(head,turnedBody([[.022,.163,.145,-.021],[.064,.181,.168,-.025],[.14,.187,.175,-.037],
    [.226,.151,.142,-.06],[.308,.085,.091,-.11],[.351,.01,.021,-.147]],32,26,.022),indigo);
  hood.rotation.x = .12;
  const mask = mesh(head,extruded([[0,.261],[.127,.204],[.152,.138],[.105,.048],[.051,-.02],[0,-.06],
    [-.052,-.02],[-.111,.051],[-.154,.14],[-.118,.212]],.051,.022),bone,0,0,.10);
  mask.rotation.x = -.10;
  for (const side of [-1,1]) {
    const eyelid = ellipsoid(head,dark,.068 * side,.137,.166,.058,.025,.012);
    eyelid.rotation.z=side * .23;
    const ember=ellipsoid(head,eye,.063 * side,.134,.18,.031,.008,.006);
    ember.rotation.z=side * .23;
    line(head,brass,[[side*.14,.198,.15],[side*.087,.212,.177],[0,.254,.15]],.012,5);
    const ear = mesh(head,new T.ConeGeometry(.068,.18,5),bone,side*.144,.232,.037);
    ear.rotation.z=-side*.38;
  }
  const snout = mesh(head,extruded([[0,.14],[.048,.002],[.018,-.024],[-.014,-.023],[-.045,.009]],.033,.012),bone,0,.05,.154);
  snout.rotation.x=.09;
  line(head,canvas,[[-.103,.12,-.152],[0,.096,-.2],[.123,.129,-.152]],.02,5);

  function arm(side) {
    const shoulder=group(coat,side*.328,.454,.015), elbow=group(shoulder,0,-.355,0);
    ellipsoid(shoulder,indigo,0,-.08,.002,.176,.22,.163);
    ellipsoid(shoulder,indigo,0,-.256,0,.126,.17,.114);
    mesh(shoulder,extruded([[-.16,.028],[-.104,.123],[.074,.14],[.162,.079],[.114,-.062],[-.065,-.081]],.026,.022),
      leather,side*.037,-.01,-.151).rotation.y=Math.PI;
    line(shoulder,brass,[[-.153,.012,-.204],[-.072,.078,-.196],[.037,.083,-.197],[.119,.022,-.21]],.015,5);
    ellipsoid(elbow,canvas,0,-.094,.01,.097,.213,.087);
    cuff(elbow,leather,-.173,.102,.14);
    for(let i=0;i<3;i++) cuff(elbow,brass,-.12-.046*i,.104,.013);
    ellipsoid(elbow,leather,0,-.257,.013,.077,.099,.08);
    const hand = group(elbow,0,-.253,.018);
    return {shoulder,elbow,hand};
  }
  const right = arm(1), left = arm(-1);
  const weapon = group(right.hand,.019,-.032,.004);
  const shaft = cylinder(weapon,leather,0,0,0,.034,.043,2.56,11);
  for (let i = 0; i < 13; i++) cuff(weapon,grip,-.31 + i * .039,.047,.022);
  for (const side of [-1,1]) {
    const cap = cylinder(weapon,brass,0,side*1.188,0,.048,.048,.204,12);
    const rings = [1.06,1.10,1.24,1.278];
    for (const y of rings) cuff(weapon,brass,side*y,.059,.026);
    const gem = ellipsoid(weapon,eye,0,side*1.303,0,.035,.022,.035);
    cap.castShadow = shaft.castShadow = gem.castShadow = true;
  }
  const tip = group(weapon,0,1.31,0), heel = group(weapon,0,-1.31,0);

  function leg(side) {
    const upper = group(hip,side*.154,-.05,.008);
    ellipsoid(upper,indigo,0,-.168,0,.151,.224,.149);
    const shin = group(upper,0,-.365,.014);
    ellipsoid(shin,canvas,0,-.145,0,.101,.197,.103);
    for(let i=0;i<6;i++) {
      const wrap = torus(shin, i % 3 ? canvas : leather,0,-.055 - i *.044,.002,.101 - i*.005,.012,Math.PI/2);
      wrap.rotation.y = i % 2 ? .2 : -.26;
    }
    ellipsoid(shin,leather,0,-.303,.076,.103,.081,.177);
    ellipsoid(shin,dark,0,-.339,.094,.106,.042,.163);
    return {upper,shin};
  }
  return {root, rig, hip, coat, head, skirts, knot, right, left, weapon, tip, heel, legs:[leg(-1),leg(1)]};
}

function warden(scene) {
  const jade = surface('jade',['#1b2929','#354f50','#5d7772','#8a9a8b'], {metalness:.16, roughness:.75, bump:.76});
  const darkJade = surface('jade',['#182527','#2d4245','#496161'], {seed:26, roughness:.82});
  const paleJade = surface('jade',['#304747','#63817c','#91a69a'], {seed:98, metalness:.21, roughness:.67});
  const silk = surface('cloth',['#32191a','#5f322b','#914c3b','#a7664c'], {side:T.DoubleSide,seed:37});
  const hem = surface('cloth',['#302822','#625242','#928066'], {side:T.DoubleSide,seed:77});
  const trouser = surface('cloth',['#1d2728','#303d3e','#515c57'], {side:T.DoubleSide,seed:46});
  const tarnish = surface('stone',['#4c3a21','#8e703e','#c4a363','#dfbd79'], {seed:61, metalness:.45, roughness:.58});
  const shadow = new T.MeshStandardMaterial({color:'#102124',roughness:.89});
  const cord = new T.MeshStandardMaterial({color:'#6e563b',roughness:.96});
  const glow = litMetal('#eed384','#ffab47',.77);
  const root=group(scene), rig=group(root);
  const hip=group(rig,0,1.55,0);
  const body=group(hip,0,.04,.02);
  mesh(body,turnedBody([[-.25,.56,.43],[-.14,.86,.61],[.21,1.03,.71,.10],[.58,1.12,.79,.17],
    [.91,1.12,.74,.05],[1.25,1.11,.66,-.03],[1.52,.94,.58,-.04],[1.67,.56,.45,-.035],[1.73,.24,.23,0]],
    37,40,.035), darkJade);
  ellipsoid(body,jade,0,.34,.4,.945,.72,.55);
  ellipsoid(body,jade,0,1.25,.2,.954,.48,.505);
  line(body,paleJade,[[-.45,.56,.879],[-.274,.504,.948],[0,.475,.95],[.31,.50,.936],[.57,.62,.827]],.024,5);
  for (let i = 0; i < 4; i++) {
    const o = ellipsoid(body,paleJade,-.27+i*.171,.29 - i*.055,.907 + Math.sin(i * .7)*.025,.039,.073,.018);
    o.rotation.z=-.42;
  }
  ellipsoid(body,shadow,0,.409,.953,.081,.051,.018);

  mesh(body,turnedBody([[.87,1.14,.67,-.17],[1.14,1.25,.69,-.12],[1.45,1.171,.69,-.11],
    [1.62,.99,.58,-.09],[1.73,.58,.47,-.06],[1.78,.42,.35,-.066]],55,30,.041,1.91),silk);
  const tails=[];
  for(let i=0;i<7;i++) {
    const a = (i - 3) * .46 + Math.PI;
    const flap=group(body,Math.sin(a)*.93,1.24,Math.cos(a)*.59);
    flap.rotation.y=a;
    mesh(flap,foldedPanel(.84,1.97 - Math.abs(i - 3)*.11,15,.23),silk);
    const stripe=mesh(flap,foldedPanel(.093,1.58,5,.13),hem,.30,-.12,.048);
    stripe.rotation.z=-.028;
    tails.push(flap);
  }
  for(const side of [-1,1]) {
    const front = group(body,side*.787,1.58,.487);
    const fold = mesh(front,foldedPanel(.51,1.75,17,.16),silk);
    fold.rotation.set(-.14,side*.37,side*.185);
    line(front,hem,[[side*.102,0,.016],[side*.121,-.38,.098],[side*.142,-.83,.151],
      [side*.20,-1.39,.18],[side*.27,-1.66,.17]],.026,5);
  }
  const waist=mesh(body,turnedBody([[-.11,.842,.584,.026],[.0,.923,.662,.037],[.17,.97,.703,.065],[.28,.953,.685,.083]],18,34,.033),hem);
  waist.rotation.z=.08;
  for (let i=0;i<3;i++) {
    const y = -.015+i*.077;
    line(body,cord,[[-.90,y*.91,.275],[-.61,y+.021,.629],[0,y,.762],[.59,y-.056,.641],[.91,y-.084,.245]],.032,7);
  }
  const knot = ellipsoid(body,silk,.491,.062,.658,.133,.15,.093);
  knot.rotation.z=.37;
  mesh(body,foldedPanel(.45,1.38,13,.22),silk,.461,.055,.7).rotation.z=.108;
  const talisman = mesh(body,extruded([[-.102,.153],[.097,.155],[.116,-.05],[.009,-.171],[-.095,-.068]],.027,.026),
    tarnish,.394,-.191,.822);
  talisman.rotation.z=-.17;
  line(body,shadow,[[.36,-.097,.88],[.423,-.142,.881],[.37,-.196,.881],[.428,-.237,.877]],.014,5);
  for (let i = 0; i < 17; i++) {
    const a = (i/16-.5) * 3.05;
    ellipsoid(body, i % 4 === 1 ? tarnish : shadow,Math.sin(a)*.69,1.27 + .294*Math.abs(a),.22 + Math.cos(a)*.431,
      .099 + .018 * Math.cos(i),.093,.098);
  }

  const head=group(body,0,1.616,.027);
  ellipsoid(head,darkJade,0,.02,-.02,.465,.398,.436);
  const skullProfile = [
    [-.15,.18,.22,.09],[-.05,.50,.46,.11],[.11,.67,.61,.135],[.27,.785,.727,.11],
    [.48,.887,.782,.068],[.73,.955,.812,.017],[.98,.997,.848,-.039],[1.21,.965,.832,-.094],
    [1.42,.895,.776,-.135],[1.62,.755,.651,-.14],[1.787,.56,.489,-.155],[1.876,.33,.299,-.172],
    [1.917,.055,.06,-.183],[1.928,.009,.014,-.187]
  ];
  mesh(head,turnedBody(skullProfile,223,45,.018),jade);
  const face = group(head,0,0,.006);
  for (const side of [-1,1]) {
    const scale = pts => pts.map(([x,y])=>[x*side,y]);
    ellipsoid(face,darkJade,.886*side,.536,-.042,.212,.399,.187).rotation.z=-side*.22;
    ellipsoid(face,paleJade,.963*side,.551,.073,.143,.293,.092).rotation.z=-side*.17;
    const loop = torus(face,tarnish,1.005*side,.329,.105,.122,.026,.10,side*.42);
    loop.scale.y=1.32;
    const brow=mesh(face,extruded(scale([[.093,1.004],[.207,1.115],[.454,1.167],[.666,1.113],[.812,.997],
      [.728,.941],[.506,.99],[.30,.97],[.183,.865]]),.125,.061),paleJade,0,0,.633);
    brow.rotation.y = side*.16;
    const eyeSocket=ellipsoid(face,shadow,side*.408,.932,.746,.243,.096,.051);
    eyeSocket.rotation.z=side*.14;
    const eyeShape=ellipsoid(face,glow,side*.416,.933,.793,.125,.033,.024);
    eyeShape.rotation.z=side*.13;
    ellipsoid(face,shadow,side*.403,.934,.819,.024,.035,.009);
    const cheek = mesh(face,extruded(scale([[.245,.753],[.466,.815],[.686,.818],[.795,.738],[.77,.572],
      [.604,.513],[.501,.542],[.304,.602]]),.105,.055),paleJade,0,0,.622);
    cheek.rotation.y=side*.225;
    const jowl = ellipsoid(face,jade,side*.426,.384,.612,.301,.271,.251);
    jowl.rotation.z=side*.24;
    line(face,shadow,[[side*.21,.464,.862],[side*.442,.455,.85],[side*.593,.405,.816],[side*.638,.312,.751]],.037,6);
    line(face,tarnish,[[side*.82,1.260,.433],[side*.719,1.318,.559],[side*.726,1.506,.305],
      [side*.571,1.652,.323],[side*.566,1.746,.194]],.026,5);
    line(face,tarnish,[[side*.696,1.396,.427],[side*.504,1.401,.549],[side*.428,1.289,.652],
      [side*.348,1.32,.688]],.019,5);
    line(face,shadow,[[side*.106,1.834,.224],[side*.143,1.746,.361],[side*.18,1.653,.468],
      [side*.137,1.539,.547],[side*.222,1.435,.616]],.014,5);
    const slab = mesh(face,extruded(scale([[.378,1.57],[.545,1.745],[.70,1.91],[.852,1.89],[.888,1.755],
      [.811,1.57],[.723,1.445]]),.29,.061),darkJade,0,0,-.5);
    slab.rotation.set(-.12,side*.13,side*.05);
    line(face,tarnish,[[side*.727,1.798,-.14],[side*.753,1.66,-.14],[side*.672,1.563,-.13]],.023,5);
  }

  mesh(face,extruded([[0,.983],[.128,.879],[.154,.729],[.205,.656],[.125,.573],[-.118,.573],[-.196,.658],[-.122,.872]],
    .14,.042),jade,0,0,.742);
  ellipsoid(face,shadow,0,.61,.903,.146,.039,.022);
  const mouth = ellipsoid(face,shadow,0,.317,.805,.381,.112,.046);
  mouth.rotation.z=.035;
  line(face,paleJade,[[-.346,.245,.803],[-.218,.209,.89],[0,.197,.92],[.242,.233,.866],[.36,.299,.817]],.049,7);
  for(const x of [-.239,-.137,-.032,.084,.188]) {
    const bite = mesh(face,new T.BoxGeometry(.07,.073,.064),paleJade,x,.34+Math.cos(x*3)*.013,.849);
    bite.rotation.z = x * .32;
  }
  line(face,shadow,[[-.23,.124,.777],[0,.098,.814],[.244,.148,.766]],.019,5);
  const jewel = mesh(face,extruded([[0,.184],[.105,.064],[.087,-.084],[0,-.147],[-.088,-.079],[-.102,.063]],.024,.017),
    tarnish,0,1.347,.69);
  jewel.rotation.x=-.36;
  const inset = ellipsoid(face,shadow,0,1.352,.752,.047,.08,.017);
  inset.rotation.x=-.31;
  line(face,glow,[[0,1.437,.742],[-.014,1.377,.77],[.016,1.324,.782],[0,1.267,.798]],.014,5);
  line(face,tarnish,[[0,1.51,.611],[.104,1.572,.567],[.073,1.682,.471],[.179,1.793,.263],
    [.136,1.853,.163]],.024,5);

  function arm(side) {
    const shoulder=group(body,side*.979,1.405,.018);
    ellipsoid(shoulder,silk,side*.105,-.335,-.04,.452,.729,.452).rotation.z=side*.15;
    ellipsoid(shoulder,silk,side*.144,-.746,.015,.363,.399,.388);
    for(let i=0;i<4;i++) {
      const k = (i-1.5)*.143;
      line(shoulder,i%2 ? hem : silk,[[k,-.47,.405],[k+.023,-.685,.398],[k+.037,-.934,.315]],.027,5);
    }
    const elbow = group(shoulder,side*.083,-.989,.023);
    ellipsoid(elbow,darkJade,0,-.293,.018,.287,.469,.302);
    ellipsoid(elbow,jade,side*.084,-.253,.166,.196,.37,.206);
    const band = cylinder(elbow,hem,0,-.411,.016,.281,.274,.173,14);
    band.rotation.z=.045;
    for(let n=0;n<3;n++) cuff(elbow,cord,-.367-n*.041,.279,.022,.015);
    const hand = group(elbow,0,-.673,.022);
    ellipsoid(hand,jade,0,-.14,.012,.309,.334,.222);
    ellipsoid(hand,paleJade,0,-.163,.107,.254,.236,.139);
    for(let i=0;i<4;i++) {
      const x = (i-1.5)*.145;
      const digit=group(hand,x,-.31,.019);
      digit.rotation.z=(i-1.5)*.11;
      ellipsoid(digit,jade,0,-.122,0,.079,.191,.093);
      ellipsoid(digit,paleJade,.002,-.218,.055,.066,.079,.046);
      cuff(digit,darkJade,-.107,.077,.018);
    }
    const thumb=ellipsoid(hand,jade,-side*.257,-.164,.094,.128,.221,.129);
    thumb.rotation.z=-side*.42;
    return {shoulder,elbow,hand};
  }
  function leg(side) {
    const upper=group(hip,side*.522,-.15,.04);
    ellipsoid(upper,trouser,0,-.336,0,.446,.636,.45);
    const shin=group(upper,0,-.735,.026);
    ellipsoid(shin,darkJade,0,-.206,0,.309,.374,.299);
    ellipsoid(shin,jade,0,-.438,.224,.363,.209,.446);
    for(let i=0;i<4;i++) {
      const x=(i-1.5)*.146;
      ellipsoid(shin,paleJade,x,-.481,.501-Math.abs(x)*.2,.095,.112,.159);
    }
    cuff(shin,cord,-.099,.303,.084);
    return {upper,shin};
  }
  return {root,rig,hip,body,head,tails,right:arm(1),left:arm(-1),legs:[leg(-1),leg(1)],glow};
}

export function makeActors(scene) {
  const hero = pilgrim(scene), boss = warden(scene);
  function batchActor(actor, pivots) {
    actor.root.updateMatrixWorld(true);
    const batches = new Map();
    actor.root.traverse(object => {
      if (!object.isMesh) return;
      let pivot = object.parent;
      while (!pivots.has(pivot)) pivot = pivot.parent;
      if (!batches.has(pivot)) batches.set(pivot, new Map());
      const materials = batches.get(pivot);
      if (!materials.has(object.material)) materials.set(object.material, []);
      materials.get(object.material).push(object);
    });
    for (const [pivot, materials] of batches) for (const [material, pieces] of materials) {
      if (pieces.length === 1) {
        pieces[0].castShadow = false;
      } else mergeMeshes(pieces, pivot, material);
    }
  }
  for (const actor of [hero, boss]) {
    batchActor(actor, new Set([
      actor.root, actor.rig, actor.hip, actor.head, actor.weapon, actor.coat ?? actor.body, actor.knot,
      ...(actor.skirts ?? actor.tails),
      actor.left.shoulder, actor.left.elbow, actor.right.shoulder, actor.right.elbow,
      ...actor.legs.flatMap(({upper,shin})=>[upper,shin])
    ]));
  }
  return {hero,boss};
}

function poses(frames, q) {
  let i = 1;
  while (i < frames.length - 1 && frames[i][0] < q) i++;
  const a = frames[i-1], b = frames[i];
  const t = smooth(a[0], b[0], q);
  return a.slice(1).map((x,j) => mix(x,b[j+1],t));
}

const swingFrames = [
  [[0,.3,-.27,.24,-.83,.48],[.26,-.71,1.26,-.10,1.14,-.28],[.54,-1.29,-1.51,.92,-1.29,-.93],[.78,-.91,-.58,.44,-1.83,-.61],[1,.3,-.27,.24,-.83,.48]],
  [[0,-.34,-.53,.40,-1.2,-.35],[.23,-.67,-1.54,1.01,-1.29,-.91],[.54,-1.16,1.37,-.44,1.57,.43],[.78,-.54,.99,-.36,1.2,.31],[1,.3,-.27,.24,-.83,.48]],
  [[0,.3,-.27,.24,-.83,.48],[.31,-2.26,.19,-.22,1.16,.57],[.59,-.62,-.93,.80,-.31,-1.32],[.8,-.26,-.52,.61,-.66,-1.27],[1,.3,-.27,.24,-.83,.48]],
  [[0,.3,-.27,.24,-.83,.48],[.33,-2.65,-.35,.03,1.72,.59],[.58,-2.79,.27,.21,1.18,-.6],[.72,-.70,-.42,.62,-1.47,-1.05],[1,.3,-.27,.24,-.83,.48]]
];

export function poseHero(h, state, time) {
  const phase=state.gait;
  const moving=clamp(state.speed / 5);
  const {kind,q = 0,combo = 0} = state.action ?? {};
  h.rig.rotation.set(0,0,0);
  h.rig.position.set(0,0,0);
  h.rig.scale.set(1,1,1);
  h.hip.position.y=.87 + Math.sin(phase * 2) * moving * .04 + Math.sin(time * 2.45) * .011;
  h.hip.rotation.set(.085+.075*moving,-.12*(1-moving),-.035-Math.cos(phase)*moving*.05);
  h.coat.rotation.set(.075+.067*moving,.13*(1-moving)+Math.sin(phase)*moving*.15,0);
  h.head.rotation.set(-.16 + moving * .071,-.11*(1-moving)-Math.sin(phase)*moving*.092,0);
  h.right.shoulder.rotation.set(.21,-.4,.33);
  h.right.elbow.rotation.set(-.83,0,0);
  h.left.shoulder.rotation.set(-.34+Math.cos(phase)*moving*.57,.09,-.36);
  h.left.elbow.rotation.set(-.6 - moving*.43,0,0);
  h.weapon.rotation.set(.36,0,.89);
  h.knot.rotation.x = Math.sin(phase)*moving*.25;
  for(let i=0;i<2;i++) {
    const {upper,shin}=h.legs[i], a=phase+i*Math.PI;
    upper.rotation.set(Math.sin(a)*.71*moving + (i === 0 ? -.18 : .15)*(1-moving),0,i ? .12 : -.13);
    shin.rotation.x=Math.max(0,Math.cos(a+.64))*.91*moving+.14;
  }
  h.skirts.forEach((flap,i)=>{
    flap.rotation.x=.12+moving*(.21+Math.cos(phase+i)*.29);
    flap.rotation.z=Math.sin(time*2.43+i)*.045;
  });
  if(kind === 'light' || kind === 'heavy') {
    const heavy = kind === 'heavy';
    const [x,y,z,elbow,staff] = poses(swingFrames[heavy ? 3 : combo],q);
    h.right.shoulder.rotation.set(x,y,z);
    h.right.elbow.rotation.x=elbow;
    h.weapon.rotation.set(staff,0,heavy ? .43 + Math.sin(q*TAU)*.63 : .88 - Math.sin(q*TAU)*.43);
    h.left.shoulder.rotation.set(-.54-Math.sin(q*Math.PI)*1.34,-y*.55,-.30);
    h.left.elbow.rotation.x=-.79;
    h.coat.rotation.y=y*.47;
    h.coat.rotation.x=heavy ? -.17 + smooth(.55,.8,q)*.55 : .11;
    h.hip.position.y-=Math.sin(q*Math.PI)*.11;
    h.legs[0].upper.rotation.x=-.38*Math.sin(q*Math.PI);
    h.legs[1].upper.rotation.x=.34*Math.sin(q*Math.PI);
  }
  if(kind === 'dodge') {
    h.hip.position.y=.89;
    h.rig.rotation.x=TAU*smooth(.02,.97,q);
    const tuck=Math.sin(q*Math.PI);
    h.rig.scale.y=1-tuck*.20;
    h.rig.position.y=-tuck*.14;
    h.hip.rotation.x=-.3;
    h.legs.forEach(({upper,shin})=>{
      upper.rotation.x=-Math.sin(q*Math.PI)*1.27;
      shin.rotation.x=Math.sin(q*Math.PI)*1.32;
    });
    h.right.shoulder.rotation.x=-.91;
    h.left.shoulder.rotation.x=-1.16;
    h.weapon.rotation.set(.14,0,1.36);
    h.rig.position.y+=.866*(1-Math.cos(h.rig.rotation.x));
    h.rig.position.z=-.79*Math.sin(h.rig.rotation.x);
  }
  if(kind === 'bind' || kind === 'heal') {
    const reach=Math.sin(q*Math.PI);
    h.left.shoulder.rotation.set(-2.1*reach,-.11,-.33);
    h.left.elbow.rotation.x=(kind === 'heal' ? -1.8 : -.18)*reach;
    h.coat.rotation.y=reach*.28;
    h.head.rotation.x = kind === 'heal' ? -reach*.31 : -.23*reach;
  }
  if(kind === 'hurt') {
    h.rig.rotation.x=-.24*Math.sin(q*Math.PI);
    h.left.shoulder.rotation.z=-.75;
  }
  if(state.dead) {
    h.rig.rotation.z=mix(0,1.49,smooth(0,.63,state.endTime));
    h.rig.position.y=.1 * smooth(0,.5,state.endTime);
  }
}

export function poseBoss(b, state, time) {
  const gait=state.gait, move=clamp(state.speed/3.5), sine=Math.sin(gait)*move;
  const {mode,moveName,q,phase} = state;
  b.rig.position.y=0; b.rig.rotation.set(0,0,0);
  b.hip.position.y=1.55-Math.abs(Math.sin(gait))*move*.10+Math.sin(time*1.9)*.039;
  b.hip.rotation.set(.14+.06*move,-.08*(1-move),.041-sine*.051);
  b.body.rotation.set(.115+.05*move,-.16*(1-move)+sine*.092,-.064*(1-move));
  b.head.rotation.set(-.02+Math.sin(time*1.51)*.054,.18*(1-move)-sine*.075,-.051+Math.sin(time*.9)*.075);
  b.left.shoulder.rotation.set(-.13-sine*.32,.065,-.29);
  b.right.shoulder.rotation.set(-.37+sine*.32,-.075,.29);
  b.right.elbow.rotation.x=-.19;
  b.left.elbow.rotation.x=-.19;
  b.legs.forEach(({upper,shin},i)=>{
    const a=gait + i*Math.PI;
    upper.rotation.set(Math.sin(a)*move*.49,.035*(i ? 1 : -1),i ? .10 : -.10);
    shin.rotation.x=.09 + Math.max(0,Math.cos(a+.32))*move*.61;
  });
  b.tails.forEach((tail,i)=>{
    tail.rotation.x=.17+Math.sin(time*1.96+i*.68)*.071+move*.2;
    tail.rotation.z=sine*.07;
  });
  const focus=mode==='windup' ? smooth(0,1,q) : mode==='strike' ? 1 : mode==='recover' ? 1-smooth(0,1,q) : 0;
  let strike=mode==='strike' ? smooth(0,.56,q) : mode==='recover' ? 1 : 0;
  if (moveName==='echo' && mode==='strike') {
    strike=q<=.26 ? smooth(0,.25,q) : q<=.56 ? 1-smooth(.29,.56,q) : smooth(.57,.80,q);
  }
  if(focus > 0) {
    if(moveName==='slam' || moveName==='echo') {
      b.right.shoulder.rotation.set(mix(-2.9,-.46,strike)*focus,.21,.61*focus+.21);
      b.left.shoulder.rotation.set(mix(-2.7,-.49,strike)*focus,-.21,-.61*focus-.21);
      b.right.elbow.rotation.x=-mix(.48,.04,strike)*focus;
      b.left.elbow.rotation.x=b.right.elbow.rotation.x;
      b.body.rotation.x=mix(-.24,.54,strike)*focus;
      b.head.rotation.x=mix(-.33,.32,strike)*focus;
      b.hip.position.y+=mix(.20,-.42,strike)*focus;
    } else if(moveName==='sweep' || moveName==='reverse') {
      const dir=moveName==='sweep' ? 1 : -1;
      b.body.rotation.y=mix(-1.17,1.33,strike)*dir*focus;
      b.body.rotation.x=.18*focus;
      b.hip.position.y-=.24*focus;
      const arm=dir===1 ? b.right : b.left;
      arm.shoulder.rotation.set(-1.29*focus,mix(-.81,.31,strike)*dir*focus,dir*1.46*focus);
      arm.elbow.rotation.x=-.44+.37*strike;
      b.head.rotation.y=-b.body.rotation.y*.67;
    } else {
      b.hip.position.y-=.22*focus;
      b.body.rotation.x=mix(-.29,.32,strike)*focus;
      b.head.rotation.z=-.14*focus;
      b.right.shoulder.rotation.set(mix(-2.56,-1.28,strike)*focus,-.29,.51);
      b.left.shoulder.rotation.set(mix(-1.48,-1.29,strike)*focus,.28,-.47);
      b.right.elbow.rotation.x=-.71*(1-strike);
      b.left.elbow.rotation.x=-1.17*(1-strike);
    }
  }
  if(mode==='stunned') {
    b.hip.position.y-=.28;
    b.body.rotation.x=.32;
    b.head.rotation.z=.11+Math.sin(time*13)*.025;
    b.left.shoulder.rotation.z=-.43;
    b.right.shoulder.rotation.z=.43;
  }
  if(state.hit>0) b.head.rotation.x-=Math.sin(state.hit*Math.PI)*.22;
  b.glow.emissiveIntensity=(phase===2?1.14:.63)+(mode==='windup'?focus*.94:0);
  if(state.dead) {
    b.rig.rotation.x=-1.61*smooth(.06,1.25,state.endTime);
    b.rig.position.y=.68*smooth(.18,1.20,state.endTime);
    b.body.rotation.z=.31*smooth(.13,1.15,state.endTime);
    b.glow.emissiveIntensity*=1-smooth(.2,1.8,state.endTime);
  }
}
