import {routes,main,mapPoint,at,clamp,TAU} from './course.js';
import {canvas} from './art.js';
export function formatTime(s){let ms=Math.floor(Math.max(0,s)*1000);return String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');}
function face(){
 const p=canvas(100,111);const ellipse=(x,y,a,b,r,col)=>{p.fillStyle=col;p.beginPath();p.ellipse(x,y,a,b,r,0,TAU);p.fill();};
 p.shadowColor='#151025';p.shadowBlur=4;p.shadowOffsetY=2;
 let gr=p.createRadialGradient(38,35,2,51,60,52);gr.addColorStop(0,'#b990cd');gr.addColorStop(.56,'#8762a3');gr.addColorStop(1,'#4b3c64');
 ellipse(45,63,32,42,-.16,gr);p.shadowBlur=0;p.shadowOffsetY=0;
 for(let j=0;j<3;j++){p.fillStyle=['#79548f','#926aa7','#a579b9'][j];p.beginPath();p.moveTo(26+j*8,36);p.quadraticCurveTo(14+j*3,25,18+j*6,8+j*3);p.quadraticCurveTo(36+j*6,16,43+j*5,34);p.fill();}
 ellipse(60,48,15,19,-.13,'#d3d5d3');ellipse(45,47,17,21,-.19,'#fffdf3');ellipse(66,48,7,10,0,'#332d3b');ellipse(51,47,8,11,0,'#332d3b');ellipse(53,43,3.1,3.2,0,'white');ellipse(68,44,2.4,2.5,0,'white');
 p.fillStyle='#bc6c24';p.beginPath();p.moveTo(50,61);p.quadraticCurveTo(63,51,83,59);p.quadraticCurveTo(76,80,56,72);p.fill();p.fillStyle='#ffbf3f';p.beginPath();p.moveTo(49,60);p.quadraticCurveTo(64,50,86,58);p.quadraticCurveTo(71,68,53,67);p.fill();return p.canvas;
}
const portrait=face(), mapPaths=routes.map(r=>{const path=new Path2D();r.samples.forEach((s,i)=>{const [x,y]=mapPoint(s.x,s.z);if(i===0)path.moveTo(x,y);else path.lineTo(x,y);});return path;});
const cvs=document.querySelector('#hud'),c=cvs.getContext('2d');let W,H,S,pixel;
export function resizeHud(){W=innerWidth;H=innerHeight;pixel=Math.min(devicePixelRatio,1.75);cvs.width=W*pixel;cvs.height=H*pixel;S=Math.min(W/1120,H/720);}
function flag(x,y,s=1){c.save();c.translate(x,y);c.scale(s,s);c.fillStyle='#20212b';c.fillRect(0,0,2.2,33);for(let i=0;i<4;i++)for(let j=0;j<3;j++){const X=2+i*5.7,Y=j*5.5+Math.sin(i*1.7)*1.7;c.fillStyle=(i+j)%2?'#15151b':'#fffdf4';c.beginPath();c.moveTo(X,Y);c.lineTo(X+5.8,Y+Math.sin((i+1)*1.7)*1.7-Math.sin(i*1.7)*1.7);c.lineTo(X+5.8,Y+5.7+Math.sin((i+1)*1.7)*1.7-Math.sin(i*1.7)*1.7);c.lineTo(X,Y+5.7);c.fill();}c.restore();}
function text(t,x,y,font,col,align='center'){c.font=font;c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;c.fillText(t,x,y);}
function wedge(x,y,inner,outer,a,b,fill){if(b<=a)return;c.fillStyle=fill;c.beginPath();c.arc(x,y,outer,a,b);c.arc(x,y,inner,b,a,true);c.closePath();c.fill();}
function gauge(w,h,s){
 const x=w-113,y=h-116,a=130*Math.PI/180,range=208*Math.PI/180,fill=clamp(Math.abs(s.speed)/55,0,1),segments=10;
 for(let j=0;j<segments;j++){const a1=a+j*range/segments+.012,a2=a+(j+1)*range/segments-.012;
   wedge(x,y,64,128,a1,a2,'rgba(35,28,18,.24)');
   const end=Math.min(a2,a+range*fill);if(end>a1){const grad=c.createRadialGradient(x,y,61,x,y,130);grad.addColorStop(0,'hsl('+(55-j*5.7)+' 100% 56%)');grad.addColorStop(1,'hsl('+(53-j*5.7)+' 100% 49%)');wedge(x,y,64,128,a1,end,grad);}
 }
 const na=.08,nb=2.08;wedge(x,y,66,85,na,nb,'rgba(27,29,24,.36)');wedge(x,y,66,85,nb-(nb-na)*s.nitro,nb,s.boost>0?'#8df5ff':'#1687d1');
 c.save();c.shadowColor='#362c2880';c.shadowBlur=3;c.shadowOffsetY=2;text(String(s.position),x,y+1,'900 51px Race, Arial','#fffdf4');c.restore();
}
export function drawHUD(s,stats){
 c.setTransform(pixel*S,0,0,pixel*S,0,0);const w=W/S,h=H/S;c.clearRect(0,0,w,h);
 const dbgWidth=Math.min(w*.43,429);let dx=(w-dbgWidth)*.5;const bg=c.createLinearGradient(dx,0,dx+dbgWidth,0);bg.addColorStop(0,'rgba(109,61,153,.34)');bg.addColorStop(1,'rgba(109,58,159,.24)');c.fillStyle=bg;c.fillRect(dx,0,dbgWidth,24);
 text('FPS: '+stats.min+'/'+stats.fps+'/'+stats.max+' – '+Math.round(stats.tri/1000)+' Tsd. Dreiecke, Ping: '+stats.ping+' ms',dx+3,10,'14px Arial','#f0e8fa','left');
 c.save();c.translate(0,h-720);c.lineWidth=2.65;c.lineCap='round';c.lineJoin='round';c.strokeStyle='rgba(23,21,27,.26)';for(const path of mapPaths){c.lineWidth=4.5;c.stroke(path);}c.strokeStyle='rgba(243,229,218,.70)';for(const path of mapPaths){c.lineWidth=2.5;c.stroke(path);}
 const grid=at(5),[gx,gy]=mapPoint(grid.x,grid.z);c.strokeStyle='#d0473e';c.lineWidth=3.2;c.beginPath();c.moveTo(gx-2,gy+2);c.lineTo(gx+2,gy-2);c.stroke();
 const [mx,my]=mapPoint(s.x,s.z);c.drawImage(portrait,mx-8,my-10,16,20);c.restore();
 if(s.phase!=='grid'){
  c.drawImage(portrait,12,9,43,53);c.save();c.shadowColor='#283547a0';c.shadowBlur=3;c.shadowOffsetY=2;text(formatTime(s.time),w-14,35,'900 28px Race, Arial','#fffef3','right');text(s.lap+'  '+s.laps,w-50,106,'900 26px Race, Arial','#fffef4','right');c.restore();flag(w-33,88);
  c.save();c.translate(w/2,82);c.rotate(clamp(s.arrow,-1.12,1.12));const gr=c.createLinearGradient(0,-36,0,37);gr.addColorStop(0,'#f63d0d');gr.addColorStop(.47,'#ffb311');gr.addColorStop(.78,'#fff224');gr.addColorStop(1,'#fffbd2');c.fillStyle=gr;c.strokeStyle='rgba(42,25,29,.91)';c.lineWidth=2.7;c.lineJoin='round';c.beginPath();c.moveTo(0,-35);c.lineTo(49,38);c.lineTo(0,4);c.lineTo(-49,38);c.closePath();c.stroke();c.fill();c.restore();
  gauge(w,h,s);
 }
 if(s.phase==='grid'||s.time<.96){const label=s.phase==='grid'?(s.count>1.17?'Auf die Plätze!':'Fertig?'):'Los!';text(label,w/2,h*.397+1,'bold 36px Arial','#503620');text(label,w/2,h*.397,'bold 36px Arial','#ffbf19');}
 if(s.musicActive&&s.musicAge<8.8&&s.phase==='running'&&s.moved){c.save();c.globalAlpha=clamp((8.8-s.musicAge)*2,0,1);c.shadowBlur=3;c.shadowColor='#1a1718';text('♫',w/2-90,h-40,'bold 56px Arial','#ffa117');text('„Valley“',w/2+29,h-52,'20px Arial','#fffef8');text('von DJ Helium',w/2+29,h-23,'20px Arial','#fffef8');c.restore();}
 if(s.noticeTime>0){c.save();c.globalAlpha=Math.min(1,s.noticeTime*2);c.shadowColor='#291b17';c.shadowBlur=4;text(s.notice,w/2,h*.30,'900 23px Race, Arial',s.noticeColor||'#ffdd6c');c.restore();}
}
