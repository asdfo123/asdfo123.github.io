import * as T from '../../_shared/three.module.js';
import {rng,TAU,clamp,mix} from './course.js';
export function canvas(w,h=w){const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d',{willReadFrequently:true});}
export function texture(ctx,wrap=false){const t=new T.CanvasTexture(ctx.canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=wrap?3:1;if(wrap)t.wrapS=t.wrapT=T.RepeatWrapping;return t;}
const fract=x=>x-Math.floor(x);
const hash=(x,y)=>fract(Math.sin(x*127.1+y*311.7)*43758.5453123);
function noise(x,y,n) {
  const i=Math.floor(x),j=Math.floor(y);let f=fract(x),g=fract(y);f=f*f*(3-2*f);g=g*g*(3-2*g);
  return mix(mix(hash(i%n,j%n),hash((i+1)%n,j%n),f),mix(hash(i%n,(j+1)%n),hash((i+1)%n,(j+1)%n),f),g);
}
export function groundTexture(kind) {
  const c=canvas(512),im=c.createImageData(512,512),rand=rng(kind==='grass'?67:749);
  const base={road:[145,91,47],grass:[103,136,49],floor:[116,95,59],rock:[142,135,112],plank:[126,94,58],stone:[183,173,151],bark:[105,89,66]}[kind];
  const wood=kind==='plank'||kind==='bark';
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){
    let u=x/512,v=y/512;
    const a=noise(u*8,v*8,8),b=noise(u*32,v*32,32),g=noise(u*96,v*96,96);
    let n=(a-.5)*.34+(b-.5)*.25+(g-.5)*.24+(rand()-.5)*.24;
    if(wood)n+=.11*Math.sin(125*u+Math.sin(v*12)*2+8*a)+.13*(noise(u*128,v*8,128)-.5);
    if(kind==='bark')n+=.17*Math.sin(u*254+a*9+g*3);
    for(let k=0;k<3;k++)im.data[(y*512+x)*4+k]=base[k]*(1+n)+(k===1&&kind==='grass'?(g-.5)*12:0);
    im.data[(y*512+x)*4+3]=255;
  }
  c.putImageData(im,0,0);
  const specks=kind==='grass'?18000:kind==='floor'?7200:kind==='road'?3800:900;
  for(let i=0;i<specks;i++){
    const x=rand()*512,y=rand()*512,s=rand()**3;
    if(kind==='grass'){c.strokeStyle=rand()>.5?'rgba(181,177,64,.45)':'rgba(35,63,20,.4)';c.lineWidth=.4+s*1.2;c.beginPath();c.moveTo(x,y);c.lineTo(x+1+s*5,y-1-s*5);c.stroke();}
    else if(kind==='floor'){c.save();c.translate(x,y);c.rotate(rand()*6);c.fillStyle=['#8d693e','#c69143','#594937','#a18b54','#c0a477'][Math.floor(rand()*5)];c.globalAlpha=.65;c.beginPath();c.ellipse(0,0,1+s*6,.5+s*2.6,0,0,TAU);c.fill();c.restore();}
    else {let w=.4+s*(kind==='road'?3.4:2.2);c.fillStyle='rgba(43,36,27,.32)';c.fillRect(x,y,w,w*.59);c.fillStyle='rgba(236,207,158,.42)';c.fillRect(x,y-.5,w*.8,w*.26);}
  }
  if(kind==='plank'){for(let j=0;j<8;j++){const x=j*64;c.fillStyle='#443629';c.fillRect(x,0,2,512);c.fillStyle='#a58c63';c.fillRect(x+2,0,1,512);}}
  if(kind==='stone'){for(let j=0;j<6;j++){let y=j*512/6;c.fillStyle='rgba(77,73,60,.5)';c.fillRect(0,y,512,1.8);for(let k=0;k<3;k++)c.fillRect((k*170+(j%2)*85)%512,y,1.5,86);}}
  return texture(c,true);
}
function line(c,x,y,X,Y,width,col){c.strokeStyle=col;c.lineWidth=width;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();}
function leaf(c,x,y,r,col,tilt){c.fillStyle=col;c.beginPath();c.ellipse(x,y,r,r*.42,tilt,0,TAU);c.fill();}
const rgb=(r,g,b)=>'rgb('+Math.round(r)+','+Math.round(g)+','+Math.round(b)+')';
export function treeTexture(type,seed) {
  const c=canvas(384,640),rand=rng(seed),cx=191,bottom=638;
  if(type==='fir') {
    const top=24,base=521;
    c.fillStyle='#4d4335';c.beginPath();c.moveTo(cx-6,bottom);c.lineTo(cx,top);c.lineTo(cx+7,bottom);c.fill();
    for(let row=0;row<38;row++){
      const q=1-row/38, y=top+q*(base-top), radius=3+160*q**.84*(.72+.26*rand());
      for(let j=0;j<8;j++) {
        const a=j*2.4+rand()*.7+row*1.45,l=radius*(.74+.35*rand()),dx=Math.cos(a)*l,dy=(.12+Math.sin(a)*.25)*l;
        const endX=cx+dx, endY=y+dy-(.01+rand()*.13)*l, light=.62+.22*Math.cos(a+2.6)+rand()*.29;
        line(c,cx,y-5,endX,endY,1.2+q*2.5,'#393c2a');
        for(let k=0;k<19;k++){
          const t=k/18,x=cx+dx*t,Y=y+dy*t-7*t*t;
          const droop=(.12+.12*rand())*l*(.9-.59*t);
          const w=(3+q*11)*(1-.45*t),dx2=dx*.12+(rand()-.5)*9;
          c.fillStyle=rgb(31*light+(1-q)*9,63*light+(1-q)*10,43*light);
          c.beginPath();c.moveTo(x-w,Y-3);c.lineTo(x+dx2*.5,Y+droop*.62);c.lineTo(x+dx2-3,Y+droop);c.lineTo(x+w*.5,Y+droop*.48);c.lineTo(x+w,Y+1);c.fill();
          for(let m=0;m<4;m++){let v=rand(),br=light*(.88+rand()*.45);line(c,x+v*dx2+(rand()-.5)*w,Y+v* droop,x+dx2+rand()*5-2,Y+droop+rand()*4,1, rgb(43*br,76*br,50*br));}
        }
      }
    }
  } else {
    const palette={gold:[143,129,45],rust:[164,74,30],green:[69,99,42],lime:[108,124,42]}[type];
    const limbs=[],clusters=[];
    function grow(x,y,z,L,az,el,w,depth){
      const X=x+Math.cos(az)*Math.cos(el)*L,Y=y+Math.sin(el)*L,Z=z+Math.sin(az)*Math.cos(el)*L;
      limbs.push({x,y,z,X,Y,Z,w});
      if(depth<=1)clusters.push({x:X,y:Y,z:Z,rad:13+rand()*17});
      if(depth===0)return;
      const count=depth===4?4:3;
      for(let j=0;j<count;j++){
        const a=az+(j-(count-1)/2)*1.42+(rand()-.5)*.88;
        grow(X,Y,Z,L*(.57+rand()*.23),a,.26+rand()*.98,w*.55,depth-1);
      }
    }
    limbs.push({x:0,y:0,z:0,X:-5,Y:124,Z:0,w:17});
    for(let j=0;j<6;j++)grow(-5,103+14*j,0,78+rand()*44,j*2.39,.48+rand()*.61,9+rand()*4,4);
    const minX=Math.min(...clusters.map(p=>p.x-p.rad)),maxX=Math.max(...clusters.map(p=>p.x+p.rad));
    const maxY=Math.max(...clusters.map(p=>p.y+p.rad)),sx=360/(maxX-minX),sy=619/maxY;
    const X=x=>12+(x-minX)*sx,Y=y=>638-y*sy;
    for(const q of limbs.sort((a,b)=>a.z-b.z)){
      line(c,X(q.x),Y(q.y),X(q.X),Y(q.Y),q.w*sx,'#4a4034');
      line(c,X(q.x-q.w*.21),Y(q.y),X(q.X-q.w*.2),Y(q.Y),q.w*sx*.21,'#83745b');
    }
    clusters.sort((a,b)=>a.z-b.z);
    const minZ=clusters[0].z,maxZ=clusters[clusters.length-1].z;
    for(const q of clusters){
      const depth=(q.z-minZ)/(maxZ-minZ);
      const brightness=.47+.39*depth+.22*(q.y/maxY)+.15*(1-(q.x-minX)/(maxX-minX))+rand()*.12;
      for(let m=0;m<68;m++){
        let a=rand()*TAU,rad=Math.sqrt(rand())*q.rad,dx=Math.cos(a)*rad,dy=Math.sin(a)*rad*.85;
        let tone=brightness*(.75+.30*rand()+(dy-dx)/q.rad*.18);
        leaf(c,X(q.x+dx),Y(q.y+dy),1.25+rand()*3.0,rgb(palette[0]*tone,palette[1]*tone,palette[2]*tone),rand()*3);
      }
    }
  }
  return texture(c);
}
export function tuftTexture(flowers) {
  const c=canvas(128,96),r=rng(flowers?119:884);
  for(let i=0;i<120;i++){
    let x=64+(r()-.5)*62,Y=96-(12+r()**.6*(flowers?50:67)),xx=x+(x-64)*.85+(r()-.5)*18;
    const k=.65+r()*.65;c.fillStyle=rgb(91*k,121*k,47*k);
    c.beginPath();c.moveTo(x-1.8,96);c.quadraticCurveTo(x,60,xx,Y);c.quadraticCurveTo(x+3,65,x+1.5,96);c.fill();
    if(flowers&&i%6===0){for(let j=0;j<5;j++)leaf(c,xx+Math.cos(j*1.26)*2.8,Y+Math.sin(j*1.26)*2.5,2.9,i%4?'#adb1ed':'#f1dfae',j*1.26);c.fillStyle='#ffcd48';c.fillRect(xx-1,Y-1,2,2);}
  }
  return texture(c);
}
export function glow(){const c=canvas(64),g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.22,'rgba(255,249,221,.86)');g.addColorStop(.62,'rgba(255,255,255,.20)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,64,64);return texture(c);}
