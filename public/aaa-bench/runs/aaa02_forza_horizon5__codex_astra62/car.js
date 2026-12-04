import * as T from '../../_shared/three.module.js';
import { V, standard, matte, mesh, box, rod, surface, canvasTex, bake } from './art.js';
const two = { side: T.DoubleSide };
const carbonMap = canvasTex(128, 128, (c) => {
  c.fillStyle = '#9ba1a7';
  c.fillRect(0, 0, 128, 128);
  for (let x = -128; x < 256; x += 5) {
    for (let y = 0; y < 128; y += 4) {
      c.fillStyle = (x + y) % 3 ? '#92999f' : '#a3a7ab';
      c.fillRect(x - (y % 8), y, 3, 2);
    }
  }
});
carbonMap.wrapS = carbonMap.wrapT = T.RepeatWrapping;
carbonMap.repeat.set(4, 4);
const carbon = standard(0x60666c, 0.295, 0.49, { ...two, map: carbonMap }),
  rubber = standard(0x151619, 0.87, 0, two),
  dark = standard(0x23262a, 0.33, 0.65, two),
  silver = standard(0xc0c9c6, 0.23, 0.87, two),
  chrome = standard(0xe0e5de, 0.18, 0.94, two),
  glass = standard(0x39424a, 0.16, 0.56, { ...two, envMapIntensity: 1.24 }),
  trim = standard(0x12151a, 0.37, 0.36, two),
  black = standard(0x080b0d, 0.81, 0.1, two),
  lip = standard(0xf2a733, 0.35, 0.42, two);
const tyreMap = canvasTex(128, 128, (c) => {
  c.fillStyle = '#414146';
  c.fillRect(0, 0, 128, 128);
  c.strokeStyle = '#242529';
  c.lineWidth = 3;
  for (let y = 0; y < 155; y += 12) {
    c.beginPath();
    c.moveTo(0, y - 7);
    c.lineTo(40, y + 2);
    c.lineTo(65, y - 2);
    c.lineTo(88, y + 1);
    c.lineTo(128, y - 7);
    c.stroke();
  }
});
tyreMap.wrapS = tyreMap.wrapT = T.RepeatWrapping;
tyreMap.repeat.set(1, 5);
const tire = standard(0x5b5b5f, 0.88, 0.02, { map: tyreMap });
const wheelCache = new Map();
function wheel(isHero) {
  if (wheelCache.has(isHero)) return wheelCache.get(isHero).clone();
  const w = new T.Group();
  function cyl(x, r, h, mat, seg = 28) {
    const c = mesh(new T.CylinderGeometry(r, r, h, seg), mat, w, x, 0, 0);
    c.rotation.z = Math.PI / 2;
    return c;
  }
  if (!isHero) {
    cyl(0, 0.352, 0.25, rubber, 20);
    for (const sign of [-1, 1]) {
      cyl(sign * 0.136, 0.235, 0.031, dark, 18);
      for (let j = 0; j < 6; j++) {
        const a = (j * Math.PI) / 3;
        rod(
          w,
          silver,
          V(sign * 0.154, 0.035 * Math.cos(a), 0.035 * Math.sin(a)),
          V(sign * 0.154, 0.207 * Math.cos(a + 0.13), 0.207 * Math.sin(a + 0.13)),
          0.016,
          0.025,
          4,
        );
      }
      cyl(sign * 0.157, 0.047, 0.01, silver, 8);
    }
    bake(w);
    wheelCache.set(isHero, w);
    return w.clone();
  }
  cyl(0, 0.352, 0.265, tire);
  for (const sign of [-1, 1]) {
    const x = sign * 0.13;
    let ring = mesh(new T.TorusGeometry(0.297, 0.042, 8, 32), rubber, w, x, 0, 0);
    ring.rotation.y = Math.PI / 2;
    cyl(x, 0.258, 0.019, dark);
    cyl(sign * 0.148, 0.207, 0.008, silver);
    cyl(sign * 0.154, 0.182, 0.01, trim);
    if (isHero) box(w, lip, sign * 0.161, 0.02, -0.143, 0.035, 0.13, 0.045);
    for (let n = 0; n < 9; n++) {
      const a = (n * Math.PI * 2) / 9;
      for (const k of [-1, 1]) {
        const ax = sign * 0.171;
        rod(
          w,
          silver,
          V(ax, Math.cos(a) * 0.054, Math.sin(a) * 0.054),
          V(ax, Math.cos(a + 0.115 * k) * 0.246, Math.sin(a + 0.115 * k) * 0.246),
          0.011,
          0.016,
          4,
        );
      }
    }
    ring = mesh(new T.TorusGeometry(0.248, 0.012, 5, 32), chrome, w, sign * 0.17, 0, 0);
    ring.rotation.y = Math.PI / 2;
    cyl(sign * 0.177, 0.056, 0.012, silver, 14);
    cyl(sign * 0.186, 0.033, 0.009, trim, 12);
  }
  bake(w);
  wheelCache.set(isHero, w);
  return w.clone();
}
function decalTexture(w, h, fn) {
  return new T.MeshBasicMaterial({
    map: canvasTex(w, h, fn),
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
}
const plates = new Map();
function plate(num) {
  if (!plates.has(num))
    plates.set(
      num,
      decalTexture(256, 78, (c) => {
        c.fillStyle = '#271e19';
        c.fillRect(0, 0, 256, 78);
        c.fillStyle = '#eeb22e';
        c.fillRect(3, 3, 250, 72);
        c.fillStyle = '#191d26';
        c.fillRect(5, 5, 22, 68);
        c.fillStyle = '#fff';
        c.font = 'bold 14px sans-serif';
        c.fillText('MX', 6, 48);
        c.fillStyle = '#242320';
        c.textAlign = 'center';
        c.font = 'bold 13px sans-serif';
        c.fillText('SONORA', 143, 17);
        c.font = 'bold 43px monospace';
        c.fillText(num, 142, 60);
      }),
    );
  return plates.get(num);
}
const spoilerLogo = decalTexture(512, 72, (c) => {
  c.fillStyle = '#dfdcd2';
  c.font = 'italic bold 36px sans-serif';
  c.textAlign = 'center';
  c.fillText('S O L S T I C E', 256, 46);
});
const rearBadge = decalTexture(512, 72, (c) => {
  c.textAlign = 'center';
  c.fillStyle = '#262c31';
  c.font = 'italic bold 38px sans-serif';
  c.fillText('S O L S T I C E', 256, 42);
  c.fillStyle = '#9b5e23';
  c.font = 'bold 14px sans-serif';
  c.fillText('C O M P E T I C I Ó N', 256, 67);
});
const sponsor = decalTexture(768, 264, (c) => {
  c.fillStyle = '#131b20';
  c.fillRect(20, 20, 192, 218);
  c.fillStyle = '#fbc247';
  c.fillRect(20, 20, 192, 36);
  c.fillStyle = '#171e25';
  c.font = 'bold 23px sans-serif';
  c.fillText('COSTA SERIES', 31, 48);
  c.fillStyle = '#f9f8ef';
  c.font = 'italic bold 141px sans-serif';
  c.fillText('07', 26, 190);
  c.font = 'bold 17px sans-serif';
  c.fillText('SONORA / MEX', 33, 222);
  c.fillStyle = '#292e31';
  c.font = 'italic bold 54px sans-serif';
  c.fillText('SOLSTICE', 240, 170);
  c.font = 'bold 19px sans-serif';
  c.fillText('P E R F O R M A N C E   D I V I S I O N', 250, 199);
});
const numBadge = decalTexture(124, 84, (c) => {
  c.fillStyle = '#222833';
  c.beginPath();
  c.moveTo(24, 3);
  c.lineTo(124, 3);
  c.lineTo(102, 81);
  c.lineTo(2, 81);
  c.fill();
  c.fillStyle = 'white';
  c.font = 'italic bold 72px sans-serif';
  c.fillText('07', 16, 70);
});
function label(root, mat, x, y, z, w, h, ry = 0, rx = 0) {
  let m = mesh(new T.PlaneGeometry(w, h), mat, root, x, y, z);
  m.rotation.set(rx, ry, 0, 'YXZ');
  m.castShadow = false;
  return m;
}
function curveLine(p, points, m, r = 0.012) {
  for (let i = 1; i < points.length; i++) rod(p, m, V(...points[i - 1]), V(...points[i]), r, r, 6);
}
// Section lofts preserve the rounded shoulders, inset glasshouse and overhangs of a GT coupe.
export function createCar({ color = 0xf0eee8, hero = false, number = 1 } = {}) {
  const root = new T.Group(),
    body = new T.Group(),
    fixed = new T.Group();
  root.add(body);
  body.add(fixed);
  const paint = standard(color, 0.245, 0.32, { ...two, envMapIntensity: 1.08 });
  const deck = hero ? carbon : paint;
  const sections = [
    [-2.29, 0.8, 0.34, 0.62, 0.66],
    [-2.19, 0.94, 0.28, 0.7, 0.73],
    [-1.88, 1.0, 0.27, 0.79, 0.82],
    [-1.46, 1.035, 0.26, 0.87, 0.88],
    [-1.04, 0.99, 0.25, 0.88, 0.89],
    [-0.54, 0.98, 0.24, 0.91, 0.92],
    [0.25, 0.982, 0.24, 0.91, 0.935],
    [0.88, 1.012, 0.25, 0.905, 0.925],
    [1.42, 1.065, 0.27, 0.94, 0.975],
    [1.84, 1.055, 0.3, 0.9, 0.94],
    [2.12, 0.995, 0.32, 0.827, 0.89],
    [2.245, 0.91, 0.37, 0.76, 0.82],
  ];
  const top = sections.map(([z, w, bot, edge, mid]) => [
    [-w, edge - 0.055, z],
    [-w * 0.92, edge + 0.012, z],
    [-w * 0.65, mid, z],
    [0, mid + 0.012, z],
    [w * 0.65, mid, z],
    [w * 0.92, edge + 0.012, z],
    [w, edge - 0.055, z],
  ]);
  surface(fixed, paint, hero ? top.slice(0, 9) : top);
  if (hero) {
    const rear = top.slice(8);
    surface(
      fixed,
      paint,
      rear.map((row) => row.slice(0, 2)),
    );
    surface(
      fixed,
      paint,
      rear.map((row) => row.slice(-2)),
    );
  }
  for (const sign of [-1, 1]) {
    const sideRows = [];
    for (let j = 0; j <= 72; j++) {
      let z = -2.29 + (4.535 * j) / 72;
      let i = 1;
      while (i < sections.length - 1 && sections[i][0] < z) i++;
      const l = sections[i - 1],
        r = sections[i],
        t = (z - l[0]) / (r[0] - l[0]),
        w = l[1] + (r[1] - l[1]) * t,
        edge = l[3] + (r[3] - l[3]) * t;
      let bottom = l[2] + (r[2] - l[2]) * t;
      for (const wz of [-1.405, 1.388]) {
        let q = z - wz;
        if (Math.abs(q) < 0.406) bottom = Math.max(bottom, 0.357 + Math.sqrt(0.406 * 0.406 - q * q));
      }
      sideRows.push([
        [sign * w, edge - 0.056, z],
        [sign * (w + 0.002), Math.max(bottom + 0.024, edge - 0.13), z],
        [sign * (w - 0.009), bottom + 0.019, z],
        [sign * (w - 0.047), bottom, z],
      ]);
    }
    surface(fixed, paint, sideRows);
  }
  // Close the deck and bumper returns around the rounded rear corners.
  const deckEnd = top[top.length - 1];
  const faceTop = [
    [-0.91, 0.76, 2.242],
    [-0.84, 0.783, 2.252],
    [-0.56, 0.81, 2.268],
    [0, 0.82, 2.272],
    [0.56, 0.81, 2.268],
    [0.84, 0.783, 2.252],
    [0.91, 0.76, 2.242],
  ];
  surface(fixed, hero ? carbon : paint, [deckEnd.slice(1, -1), faceTop.slice(1, -1)]);
  surface(fixed, paint, [deckEnd.slice(0, 2), faceTop.slice(0, 2)]);
  surface(fixed, paint, [deckEnd.slice(-2), faceTop.slice(-2)]);
  for (const sign of [-1, 1]) {
    surface(fixed, paint, [
      [
        [sign * 0.91, 0.76, 2.242],
        [sign * 0.973, 0.775, 2.131],
        [sign * 1.027, 0.831, 1.995],
      ],
      [
        [sign * 0.944, 0.52, 2.19],
        [sign * 0.972, 0.525, 2.11],
        [sign * 1.005, 0.538, 1.996],
      ],
      [
        [sign * 0.88, 0.335, 2.16],
        [sign * 0.964, 0.34, 2.07],
        [sign * 0.994, 0.35, 1.973],
      ],
    ]);
  }
  surface(fixed, paint, [
    [
      [-0.91, 0.76, 2.242],
      [-0.56, 0.81, 2.268],
      [0, 0.82, 2.272],
      [0.56, 0.81, 2.268],
      [0.91, 0.76, 2.242],
    ],
    [
      [-0.944, 0.52, 2.19],
      [-0.57, 0.53, 2.282],
      [0, 0.53, 2.302],
      [0.57, 0.53, 2.282],
      [0.944, 0.52, 2.19],
    ],
    [
      [-0.88, 0.335, 2.16],
      [-0.57, 0.315, 2.214],
      [0, 0.326, 2.228],
      [0.57, 0.315, 2.214],
      [0.88, 0.335, 2.16],
    ],
  ]);
  surface(fixed, carbon, [
    [
      [-0.987, 0.48, 2.155],
      [-0.6, 0.458, 2.276],
      [0, 0.416, 2.305],
      [0.6, 0.458, 2.276],
      [0.987, 0.48, 2.155],
    ],
    [
      [-0.934, 0.275, 2.155],
      [-0.6, 0.226, 2.285],
      [0, 0.198, 2.307],
      [0.6, 0.226, 2.285],
      [0.934, 0.275, 2.155],
    ],
  ]);
  for (let i = -3; i <= 3; i++) {
    let m = box(fixed, trim, i * 0.14, 0.245, 2.277, 0.026, 0.13, 0.159);
    m.rotation.x = -0.13;
  }
  surface(fixed, trim, [
    [
      [-0.94, 0.32, 2.18],
      [-0.49, 0.339, 2.28],
      [0, 0.321, 2.309],
      [0.49, 0.339, 2.28],
      [0.94, 0.32, 2.18],
    ],
    [
      [-0.87, 0.255, 2.23],
      [-0.49, 0.266, 2.322],
      [0, 0.241, 2.33],
      [0.49, 0.266, 2.322],
      [0.87, 0.255, 2.23],
    ],
  ]);

  surface(fixed, trim, [
    [
      [-0.82, 0.69, -2.28],
      [0, 0.672, -2.308],
      [0.82, 0.69, -2.28],
    ],
    [
      [-0.91, 0.34, -2.214],
      [0, 0.316, -2.31],
      [0.91, 0.34, -2.214],
    ],
  ]);
  const cabin = [
    [-1.08, 0.89, 0.895, 0.91],
    [-0.84, 0.84, 0.998, 1.044],
    [-0.36, 0.728, 1.31, 1.398],
    [-0.205, 0.722, 1.357, 1.44],
    [0.22, 0.734, 1.368, 1.452],
    [0.48, 0.742, 1.35, 1.428],
    [0.66, 0.754, 1.296, 1.38],
    [1.08, 0.837, 1.065, 1.132],
    [1.39, 0.876, 0.945, 0.994],
  ];
  const cabrows = cabin.map(([z, w, e, m]) => [
    [-w, e, z],
    [-w * 0.85, e + (m - e) * 0.6, z],
    [0, m, z],
    [w * 0.85, e + (m - e) * 0.6, z],
    [w, e, z],
  ]);
  surface(fixed, glass, cabrows.slice(0, 3));
  surface(fixed, deck, cabrows.slice(2, 7));
  surface(fixed, glass, cabrows.slice(6));
  for (let sign of [-1, 1]) {
    surface(
      fixed,
      glass,
      cabin.map(([z, w, e, m]) => [
        [sign * w, e, z],
        [sign * (0.902 + 0.014 * Math.cos(z)), 0.929, z],
      ]),
    );
    curveLine(
      fixed,
      cabin.map(([z, w, e]) => [sign * w, e + 0.008, z]),
      deck,
      0.027,
    );
    curveLine(
      fixed,
      [
        [-0.01 + sign * 0.91, 0.923, -1.07],
        [sign * 0.922, 0.934, 0.24],
        [sign * 0.902, 0.95, 1.35],
      ],
      chrome,
      0.012,
    );
    curveLine(
      fixed,
      [
        [sign * 0.907, 0.932, 0.35],
        [sign * 0.737, 1.364, 0.32],
      ],
      trim,
      0.046,
    );
    curveLine(
      fixed,
      [
        [sign * 0.91, 0.93, 0.83],
        [sign * 0.76, 1.292, 0.67],
      ],
      trim,
      0.022,
    );
    surface(fixed, deck, [
      [
        [sign * 0.75, 1.33, 0.6],
        [sign * 0.78, 1.29, 0.67],
      ],
      [
        [sign * 0.9, 0.947, 1.4],
        [sign * 0.98, 0.928, 1.55],
      ],
    ]);
    const mx = sign * 1.04;
    rod(fixed, trim, V(sign * 0.9, 0.95, -0.67), V(mx, 1.025, -0.7), 0.027, 0.046);
    const mir = mesh(new T.SphereGeometry(1, 12, 8), deck, fixed, mx, 1.033, -0.7);
    mir.scale.set(0.132, 0.071, 0.14);
    box(fixed, dark, sign * 0.982, 0.804, 0.31, 0.018, 0.028, 0.145);
    box(fixed, carbon, sign * 0.982, 0.277, 0.025, 0.095, 0.073, 1.86);
    curveLine(
      fixed,
      [
        [sign * 0.993, 0.849, -0.76],
        [sign * 0.99, 0.46, -0.69],
        [sign * 0.982, 0.36, -0.55],
        [sign * 0.985, 0.362, 0.5],
        [sign * 0.995, 0.55, 0.75],
        [sign * 0.999, 0.858, 0.83],
      ],
      trim,
      0.006,
    );
    if (hero) {
      label(fixed, sponsor, sign * 0.992, 0.624, -0.17, 1.05, 0.36, (sign * Math.PI) / 2);
      for (let j = 0; j < 3; j++) {
        const zz = 0.73 + j * 0.126;
        surface(fixed, j === 0 ? lip : carbon, [
          [
            [sign * 1.01, 0.81, zz + 0.15],
            [sign * 1.011, 0.81, zz + 0.23],
          ],
          [
            [sign * 1.008, 0.37, zz - 0.18],
            [sign * 1.009, 0.37, zz - 0.1],
          ],
        ]);
      }
    }
  }
  if (hero) {
    surface(
      fixed,
      carbon,
      top.slice(8).map((row) => row.slice(1, -1)),
    );
  }
  // Faired arches and the surrounding body surface hide the inner half of each tire.
  const wheels = [];
  for (const z of [-1.405, 1.388])
    for (const sign of [-1, 1]) {
      const w = wheel(hero);
      w.position.set(sign * 0.938, 0.36, z);
      root.add(w);
      wheels.push(w);
      const arch = [];
      for (let i = 0; i <= 18; i++) {
        const a = (i * Math.PI) / 18,
          r = 0.398;
        arch.push([
          [sign * 1.077, 0.357 + r * Math.sin(a), z + r * Math.cos(a)],
          [sign * 1.055, 0.357 + (r + 0.032) * Math.sin(a), z + (r + 0.032) * Math.cos(a)],
          [sign * 0.998, 0.358 + (r + 0.055) * Math.sin(a), z + (r + 0.055) * Math.cos(a)],
        ]);
      }
      surface(fixed, paint, arch);
    }
  if (hero) {
    // A transverse lip and subtle panel gaps give the deck lid its own stamped profile.
    for (const sign of [-1, 1]) {
      curveLine(
        fixed,
        [
          [sign * 0.86, 0.932, 1.47],
          [sign * 0.82, 0.942, 1.73],
          [sign * 0.82, 0.914, 1.97],
          [sign * 0.786, 0.855, 2.15],
        ],
        trim,
        0.0048,
      );
    }
  }
  if (hero) {
    for (const sign of [-1, 1])
      surface(fixed, paint, [
        [
          [sign * 0.84, 1.07, 1.08],
          [sign * 0.937, 0.98, 1.08],
          [sign * 1.011, 0.925, 1.08],
        ],
        [
          [sign * 0.853, 0.988, 1.42],
          [sign * 0.97, 0.979, 1.42],
          [sign * 1.061, 0.904, 1.42],
        ],
        [
          [sign * 0.875, 0.947, 1.82],
          [sign * 0.98, 0.933, 1.82],
          [sign * 1.054, 0.864, 1.82],
        ],
        [
          [sign * 0.837, 0.895, 2.1],
          [sign * 0.925, 0.871, 2.1],
          [sign * 0.991, 0.801, 2.1],
        ],
        [
          [sign * 0.797, 0.823, 2.244],
          [sign * 0.852, 0.808, 2.235],
          [sign * 0.909, 0.763, 2.24],
        ],
      ]);
  }
  // Rear window seals and metallic trim separate the glasshouse from the deck and roof.
  const windowEdge = standard(0x59616a, 0.31, 0.55, two);
  curveLine(
    fixed,
    [
      [-0.86, 0.953, 1.393],
      [-0.72, 0.974, 1.395],
      [0, 1.001, 1.397],
      [0.72, 0.974, 1.395],
      [0.86, 0.953, 1.393],
    ],
    windowEdge,
    0.012,
  );
  for (const sign of [-1, 1]) {
    curveLine(
      fixed,
      [
        [sign * 0.749, 1.298, 0.66],
        [sign * 0.84, 1.066, 1.08],
        [sign * 0.878, 0.951, 1.387],
      ],
      windowEdge,
      0.014,
    );
    surface(fixed, paint, [
      [
        [sign * 0.827, 1.07, 1.085],
        [sign * 0.902, 1.003, 1.093],
      ],
      [
        [sign * 0.88, 0.952, 1.39],
        [sign * 1.009, 0.942, 1.47],
      ],
    ]);
  }
  const brake = standard(0xb81527, 0.25, 0.25, { ...two, emissive: 0xff132b, emissiveIntensity: 1.27 }),
    lampShell = standard(0x3c1023, 0.18, 0.44, two);
  for (let sign of [-1, 1]) {
    let lamp = [
      [0.19, 0.752, 2.281],
      [0.49, 0.755, 2.279],
      [0.77, 0.79, 2.264],
      [0.955, 0.822, 2.172],
      [1.02, 0.839, 1.96],
      [1.035, 0.853, 1.82],
    ];
    const ribbon = (points, height, mat) =>
      surface(
        fixed,
        mat,
        points.map(([x, y, z]) => [
          [sign * x, y + height / 2, z],
          [sign * x, y - height / 2, z + 0.003],
        ]),
      );
    ribbon(lamp, 0.084, lampShell);
    ribbon(
      lamp.map(([x, y, z]) => [x, y + 0.01, z + 0.014]),
      0.02,
      brake,
    );
    ribbon(
      lamp.slice(1).map(([x, y, z]) => [x, y - 0.022, z + 0.008]),
      0.012,
      brake,
    );
    const tube = standard(0xfa313e, 0.22, 0.08, {
      ...two,
      emissive: 0xe71620,
      emissiveIntensity: 1.05,
    });
    curveLine(
      fixed,
      lamp.slice(0, 5).map(([x, y, z]) => [sign * x, y + 0.009, z + 0.018]),
      tube,
      0.009,
    );
    const head = standard(0xf1f9ff, 0.15, 0.25, { ...two, emissive: 0xcde9ff, emissiveIntensity: 0.8 });
    ribbon(
      [
        [0.53, 0.659, -2.29],
        [0.8, 0.7, -2.269],
        [0.959, 0.741, -2.06],
      ],
      0.042,
      head,
    );
    for (let j = 0; j < 2; j++) {
      let x = sign * (0.69 + 0.145 * j);
      rod(fixed, chrome, V(x, 0.303, 2.183), V(x, 0.323, 2.312), 0.052, 0.057, 16);
      rod(fixed, black, V(x, 0.323, 2.311), V(x, 0.323, 2.316), 0.044, 0.045, 16);
    }
  }
  // Recessed plate surround, bumper reflectors and aero cut-outs catch the low sun.
  const plateBack = standard(0x232831, 0.51, 0.28, two);
  surface(fixed, paint, [
    [
      [-0.38, 0.569, 2.291],
      [0, 0.59, 2.316],
      [0.38, 0.569, 2.291],
    ],
    [
      [-0.32, 0.536, 2.307],
      [0, 0.553, 2.336],
      [0.32, 0.536, 2.307],
    ],
  ]);
  surface(fixed, plateBack, [
    [
      [-0.32, 0.524, 2.301],
      [0, 0.548, 2.319],
      [0.32, 0.524, 2.301],
    ],
    [
      [-0.39, 0.403, 2.288],
      [0, 0.392, 2.306],
      [0.39, 0.403, 2.288],
    ],
  ]);
  for (const sign of [-1, 1]) {
    surface(fixed, trim, [
      [
        [sign * 0.72, 0.495, 2.274],
        [sign * 0.917, 0.546, 2.207],
      ],
      [
        [sign * 0.72, 0.462, 2.273],
        [sign * 0.917, 0.504, 2.208],
      ],
    ]);
    surface(fixed, brake, [
      [
        [sign * 0.76, 0.496, 2.275],
        [sign * 0.889, 0.529, 2.226],
      ],
      [
        [sign * 0.76, 0.487, 2.277],
        [sign * 0.889, 0.514, 2.229],
      ],
    ]);
  }
  label(fixed, plate(hero ? 'CST 007' : 'SOL 0' + number), 0, 0.47, 2.327, 0.45, 0.126);
  label(fixed, rearBadge, 0, 0.631, 2.318, 0.51, 0.077);
  const badge = mesh(new T.SphereGeometry(1, 14, 8), silver, fixed, 0, 0.723, 2.292);
  badge.scale.set(0.056, 0.033, 0.016);
  const defrost = standard(0x333031, 0.77, 0.05, two);
  for (let k = 0; k < 7; k++) {
    const f = (k + 1) / 9,
      z = 0.735 + f * 0.53,
      y = 1.335 - f * 0.28;
    curveLine(
      fixed,
      [
        [-0.69, y - 0.026, z],
        [0, y + 0.038, z],
        [0.69, y - 0.026, z],
      ],
      defrost,
      0.0014,
    );
  }

  if (hero) label(fixed, numBadge, 0.722, 0.566, 2.258, 0.166, 0.115, 0.045);
  for (const x of [-0.685, 0.685]) {
    let post = box(fixed, trim, x, 1.052, 1.846, 0.052, 0.247, 0.125);
    post.rotation.x = -0.23;
  }
  surface(fixed, carbon, [
    [
      [-1.098, 1.172, 1.764],
      [-0.79, 1.163, 1.815],
      [0, 1.158, 1.845],
      [0.79, 1.163, 1.815],
      [1.098, 1.172, 1.764],
    ],
    [
      [-1.107, 1.18, 1.963],
      [-0.8, 1.177, 2.021],
      [0, 1.173, 2.049],
      [0.8, 1.177, 2.021],
      [1.107, 1.18, 1.963],
    ],
    [
      [-1.1, 1.155, 1.963],
      [-0.8, 1.15, 2.021],
      [0, 1.146, 2.049],
      [0.8, 1.15, 2.021],
      [1.1, 1.155, 1.963],
    ],
  ]);
  if (hero) label(fixed, spoilerLogo, 0, 1.166, 2.053, 0.54, 0.058);
  for (const x of [-1.1, 1.1]) box(fixed, carbon, x, 1.176, 1.863, 0.033, 0.077, 0.237);
  box(fixed, brake, 0, 1.039, 1.25, 0.33, 0.019, 0.027);
  if (!hero) {
    const sedan = number % 3 === 0;
    if (sedan) {
      for (const sign of [-1, 1]) {
        curveLine(
          fixed,
          [
            [sign * 0.914, 0.94, -0.04],
            [sign * 0.736, 1.375, -0.11],
          ],
          trim,
          0.033,
        );
        curveLine(
          fixed,
          [
            [sign * 0.995, 0.846, 0.063],
            [sign * 0.98, 0.4, 0.08],
            [sign * 0.983, 0.326, 0.084],
          ],
          trim,
          0.005,
        );
        box(fixed, chrome, sign * 0.992, 0.797, 0.682, 0.018, 0.026, 0.126);
      }
    }
    const sizes = sedan
      ? [0.99, 1.075, 1.07]
      : number % 3 === 1
        ? [1.014, 0.94, 1.013]
        : [0.97, 0.96, 0.956];
    root.scale.set(...sizes);
  }
  if (!hero) {
    for (const w of wheels) fixed.add(w);
    wheels.length = 0;
  }
  bake(fixed);
  return {
    root,
    body,
    wheels,
    brake,
    update(speed, steer, braking, spin, slip) {
      wheels.forEach((w, i) => {
        w.rotation.order = 'YXZ';
        w.rotation.y = i < 2 ? -steer * 0.26 : 0;
        w.rotation.x = -spin;
      });
      brake.emissiveIntensity = braking ? 4 : 1.2;
      body.rotation.z = slip;
      body.rotation.x = braking ? -0.011 : Math.min(0.013, speed * 0.00035);
    },
  };
}
