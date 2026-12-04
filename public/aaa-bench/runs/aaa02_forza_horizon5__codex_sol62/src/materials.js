import * as T from '../../../_shared/three.module.js';
import {seeded} from './course.js';

export function canvasTexture(w, h, draw, color = true) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  draw(ctx, w, h);
  const texture = new T.CanvasTexture(canvas);
  if (color) texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
function repeating(texture) {
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  return texture;
}
export function surface(terrain = false) {
  const n = 256;
  const random = seeded(terrain ? 191 : 824);
  const grain = new Uint8ClampedArray(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const drift = 3 * Math.sin(x * Math.PI * 4 / n) * Math.cos(y * Math.PI * 6 / n) +
      2.5 * Math.sin((x + y) * Math.PI * 8 / n);
    grain[y * n + x] = 128 + drift + (random() - .5) * (terrain ? 46 : 42) + (random() < .045 ? -23 : 0);
  }
  const color = repeating(canvasTexture(n, n, ctx => {
    const data = ctx.createImageData(n, n);
    for (let i = 0; i < grain.length; i++) {
      const g = (grain[i] - 128) * (terrain ? 1.16 : .87);
      const base = terrain ? [201, 175, 137] : [103, 96, 87];
      for (let j = 0; j < 3; j++) data.data[i * 4 + j] = base[j] + g;
      data.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(data, 0, 0);
    const count = terrain ? 2100 : 720;
    for (let i = 0; i < count; i++) {
      const x = random() * n, y = random() * n;
      const r = random() ** 4 * (terrain ? 2.8 : 1.1) + .27;
      ctx.fillStyle = random() < .5 ? 'rgba(55,41,28,.26)' : 'rgba(255,236,196,.26)';
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.7, r, random() * 6.28, 0, 6.28);
      ctx.fill();
    }
  }));
  const normalMap = repeating(canvasTexture(n, n, ctx => {
    const data = ctx.createImageData(n, n);
    const sample = (x, y) => grain[((y + n) % n) * n + (x + n) % n];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      data.data[i] = 128 + (sample(x - 1, y) - sample(x + 1, y)) * 1.4;
      data.data[i + 1] = 128 + (sample(x, y + 1) - sample(x, y - 1)) * 1.4;
      data.data[i + 2] = 248;
      data.data[i + 3] = 255;
    }
    ctx.putImageData(data, 0, 0);
  }, false));
  const roughnessMap = repeating(canvasTexture(n, n, ctx => {
    const data = ctx.createImageData(n, n);
    for (let i = 0; i < grain.length; i++) {
      data.data[i * 4] = data.data[i * 4 + 1] = data.data[i * 4 + 2] = 225 + (grain[i] - 128) * .46;
      data.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(data, 0, 0);
  }, false));
  return new T.MeshStandardMaterial({
    map: color, roughnessMap, normalMap, roughness: 1,
    normalScale: new T.Vector2(terrain ? .36 : .24, terrain ? .36 : .24), vertexColors: true,
  });
}
export function shadowStamp() {
  return canvasTexture(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 3, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(44,30,19,.78)');
    g.addColorStop(.54, 'rgba(44,30,19,.55)');
    g.addColorStop(1, 'rgba(44,30,19,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
}
export function sky(scene, renderer) {
  const dome = new T.Mesh(new T.SphereGeometry(2100, 40, 24), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: {sun: {value: new T.Vector3(-.52, .66, -.54).normalize()}},
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 sun;
      varying vec3 vPos;
      float hash(vec2 p) {
        vec3 f = fract(vec3(p.xyx) * .1031);
        f += dot(f, f.yzx + 33.33);
        return fract((f.x + f.y) * f.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
      }
      float fb(vec2 p) {
        mat2 m = mat2(.79,-.60,.60,.79);
        return .51*noise(p)+.25*noise(m*p*2.09)+.128*noise(p*4.19)+.069*noise(m*p*8.45)+.034*noise(p*17.1);
      }
      float cloud(vec2 p) {
        float n = fb(p);
        return smoothstep(.52,.69,n+.036*fb(p*3.9));
      }
      void main() {
        vec3 d = normalize(vPos);
        float h = max(d.y, 0.0);
        vec3 color = mix(vec3(.51,.70,.90), vec3(.025,.155,.39), pow(clamp(h*2.74,0.,1.),.54));
        float reach = dot(d, sun);
        color += vec3(.29,.19,.07)*pow(max(reach,0.),13.);
        color += vec3(1.,.81,.51)*smoothstep(.9982,.9998,reach);
        if(d.y > -.02) {
          vec2 p = d.xz * (2.15 / (h+.21)) + vec2(13.5, 5.2);
          float c = cloud(p);
          float edge = cloud(p+vec2(.11,.16));
          float bands = smoothstep(.019,.107,h) * (1.-smoothstep(.66,.94,h));
          vec3 white = mix(vec3(.58,.67,.79),vec3(1.1,1.08,1.01),clamp(.82+c*.43-edge*.51,0.,1.));
          color = mix(color,white,c*bands*.94);
        }
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  }));
  dome.frustumCulled = false;
  const skyScene = new T.Scene();
  skyScene.add(dome);
  const backdrop = new T.WebGLCubeRenderTarget(512, {
    type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter,
  });
  new T.CubeCamera(.1, 2200, backdrop).update(renderer, skyScene);
  scene.background = backdrop.texture;
  dome.geometry.dispose(); dome.material.dispose();
  const reflection = canvasTexture(512, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#7ca9e4'); g.addColorStop(.39, '#a9cef2');
    g.addColorStop(.483, '#f2f5f2'); g.addColorStop(.52, '#b1a388');
    g.addColorStop(.86, '#68584b'); g.addColorStop(1, '#332b28');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const rng = seeded(530);
    for (let i = 0; i < 26; i++) {
      const x = rng() * w, y = 32 + rng() * 79, r = 8 + rng() * 38;
      const halo = ctx.createRadialGradient(x, y, 1, x, y, r);
      halo.addColorStop(0, 'rgba(255,249,228,.75)');
      halo.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = halo; ctx.fillRect(x-r, y-r, r*2, r*2);
    }
  });
  reflection.mapping = T.EquirectangularReflectionMapping;
  const pmrem = new T.PMREMGenerator(renderer);
  const environment = pmrem.fromEquirectangular(reflection);
  pmrem.dispose(); reflection.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = .48;
}
